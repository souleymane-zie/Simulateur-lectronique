import * as THREE from 'three';
import type { PartInstance } from '../../core/circuit/types';
import type { PartModel } from '../../parts/types';
import {
  disposeTree,
  LiveTexture,
  LYING_Y,
  makeHalo,
  metalMat,
  plasticMat,
  type BuildContext,
  type PartObject,
} from './common3d';
import type { ViewInput } from './partTexture';

/**
 * Modules sur circuit imprimé : une vraie plaque extrudée dont le dessus reprend
 * la vue SVG 2D (en direct), des volumes par-dessus (`extras`) et une barrette.
 * Seul ce qui est dessiné sur la plaque est repris : les broches et les textes
 * du plan 2D situés autour sont remplacés par des connecteurs en volume.
 */

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Extra =
  /** Bloc dont le dessus reprend la texture (puce, blindage…), sauf si `plain`. */
  | ({ type: 'block'; height: number; color: string; metal?: boolean; plain?: boolean } & Rect)
  /** Écran en relief : dalle brillante, image rétroéclairée. */
  | ({ type: 'screen'; height: number; glow: number } & Rect)
  /** Cylindre dont le dessus reprend la texture (transducteur…), sauf si `plain`. */
  | {
      type: 'disc';
      cx: number;
      cy: number;
      r: number;
      height: number;
      color: string;
      metal?: boolean;
      plain?: boolean;
    }
  /** Capot cylindrique en toile métallique (capteur de gaz). */
  | { type: 'mesh'; cx: number; cy: number; r: number; height: number; base: number }
  /** Capuchon de bouton poussoir (s'enfonce quand on appuie). */
  | { type: 'button'; cx: number; cy: number; r: number }
  /** Voyant (LED CMS) ; `level` : luminosité de 0 à 1. */
  | { type: 'indicator'; cx: number; cy: number; color: string; level: (input: ViewInput) => number }
  /** Dôme à facettes (lentille de Fresnel du PIR) sur une embase carrée. */
  | { type: 'dome'; cx: number; cy: number; r: number; side: number; level: (input: ViewInput) => number };

export interface ModuleSpec {
  thickness: number;
  /** Contour de la plaque dans le plan : rectangle arrondi, disque ou polygone. */
  board: (Rect & { r: number }) | { cx: number; cy: number; r: number } | { points: [number, number][] };
  color: string;
  /** Dessus uni : le dessin 2D ferait double emploi avec les volumes. */
  plain?: boolean;
  /**
   * Barrette : `edge` coudée au bord de la plaque (fils couchés), `top` droite
   * (ESP32), `legs` simples pattes au ras de la table.
   */
  pins: 'edge' | 'top' | 'legs';
  /** Broches d'un bornier à vis (fil nu, sans connecteur). */
  terminals?: string[];
  extras?: Extra[];
  /** Volumes propres à un module ; renvoie sa mise à jour et son animation. */
  extend?: (api: ModuleApi) => { update?(input: ViewInput): void; tick?(dt: number): void };
}

export interface ModuleApi {
  root: THREE.Group;
  part: PartInstance;
  model: PartModel;
  /** Position dans le repère du composant d'un point (x, y) du plan. */
  local(x: number, y: number, height?: number): THREE.Vector3;
  /** Hauteur du dessus de la plaque. */
  top: number;
}

/** Bord du composant le plus proche d'une broche (avant rotation). */
function outward(model: PartModel, x: number, y: number) {
  return [
    { v: x, x: -1, z: 0 },
    { v: model.width - x, x: 1, z: 0 },
    { v: y, x: 0, z: -1 },
    { v: model.height - y, x: 0, z: 1 },
  ].sort((a, b) => a.v - b.v)[0];
}

/** Contour de la plaque ; y est retourné (v = hauteur − y) pour coller à la texture. */
function outline(board: ModuleSpec['board'], h: number) {
  const s = new THREE.Shape();
  if ('points' in board) {
    board.points.forEach(([x, y], i) => (i ? s.lineTo(x, h - y) : s.moveTo(x, h - y)));
  } else if ('cx' in board) {
    s.absarc(board.cx, h - board.cy, board.r, 0, Math.PI * 2, false);
  } else {
    const { x, w, r } = board;
    const y = h - board.y - board.h;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + board.h - r);
    s.absarc(x + w - r, y + board.h - r, r, 0, Math.PI / 2, false);
    s.lineTo(x + r, y + board.h);
    s.absarc(x + r, y + board.h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  }
  return s;
}

/** Toile métallique : mailles sombres sur fil clair. */
function meshTexture(repeatX: number, repeatY: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#c9cdd3';
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#4a4f57';
  g.fillRect(5, 5, 22, 22);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

const shadowed = <T extends THREE.Mesh>(m: T): T => {
  m.castShadow = m.receiveShadow = true;
  return m;
};

export function buildModule(
  part: PartInstance,
  model: PartModel,
  spec: ModuleSpec,
  ctx: BuildContext,
): PartObject {
  const root = new THREE.Group();
  const live = new LiveTexture(model, ctx, spec.color);
  const { width: w, height: h } = model;
  const t = spec.thickness;
  const local = (x: number, y: number, height = 0) => new THREE.Vector3(x - w / 2, height, y - h / 2);
  const pickables: THREE.Object3D[] = [];
  const updates: ((input: ViewInput) => void)[] = [];

  // Plaque : dessus = vue 2D, tranche de la couleur du vernis.
  const geo = new THREE.ExtrudeGeometry(outline(spec.board, h), {
    depth: t,
    bevelEnabled: false,
    curveSegments: 32,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(-w / 2, 0, h / 2);
  const edge = plasticMat(`#${new THREE.Color(spec.color).multiplyScalar(0.7).getHexString()}`, 0.7);
  const face = spec.plain
    ? plasticMat(spec.color, 0.55)
    : new THREE.MeshStandardMaterial({ map: live.planar(), roughness: 0.55 });
  root.add(shadowed(new THREE.Mesh(geo, [face, edge])));

  const box = (r: Rect, height: number, mats: THREE.Material | THREE.Material[]) => {
    const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(r.w, height, r.h), mats));
    m.position.copy(local(r.x + r.w / 2, r.y + r.h / 2, t + height / 2));
    root.add(m);
  };

  for (const extra of spec.extras ?? []) {
    if (extra.type === 'block') {
      const side = extra.metal ? metalMat(extra.color) : plasticMat(extra.color);
      if (extra.plain) {
        box(extra, extra.height, side);
        continue;
      }
      const top = new THREE.MeshStandardMaterial({
        map: live.crop(extra.x, extra.y, extra.w, extra.h),
        metalness: extra.metal ? 0.5 : 0,
        roughness: 0.45,
      });
      box(extra, extra.height, [side, side, top, side, side, side]);
    } else if (extra.type === 'screen') {
      const image = live.crop(extra.x, extra.y, extra.w, extra.h);
      const glass = new THREE.MeshPhysicalMaterial({
        map: image,
        emissiveMap: image,
        emissive: '#ffffff',
        emissiveIntensity: extra.glow,
        roughness: 0.35,
        clearcoat: 0.6,
        clearcoatRoughness: 0.15,
      });
      const side = plasticMat('#15171a', 0.5);
      box(extra, extra.height, [side, side, glass, side, side, side]);
    } else if (extra.type === 'disc') {
      const side = extra.metal ? metalMat(extra.color, 0.3) : plasticMat(extra.color);
      const top = extra.plain
        ? side
        : new THREE.MeshStandardMaterial({
            map: live.crop(extra.cx - extra.r, extra.cy - extra.r, extra.r * 2, extra.r * 2),
            roughness: 0.5,
          });
      const cylGeo = new THREE.CylinderGeometry(extra.r, extra.r, extra.height, 48);
      if (!extra.plain) cylGeo.rotateY(Math.PI / 2); // aligne le disque supérieur sur la texture
      const cyl = shadowed(new THREE.Mesh(cylGeo, [side, top, side]));
      cyl.position.copy(local(extra.cx, extra.cy, t + extra.height / 2));
      root.add(cyl);
    } else if (extra.type === 'mesh') {
      const r = extra.r;
      const wall = new THREE.MeshStandardMaterial({
        map: meshTexture(40, 10),
        metalness: 0.5,
        roughness: 0.45,
      });
      const lid = new THREE.MeshStandardMaterial({
        map: meshTexture(12, 12),
        metalness: 0.5,
        roughness: 0.45,
      });
      const cap = shadowed(
        new THREE.Mesh(new THREE.CylinderGeometry(r, r, extra.height, 48), [wall, lid, wall]),
      );
      cap.position.copy(local(extra.cx, extra.cy, t + extra.base + extra.height / 2));
      const steel = metalMat('#c3c7cd', 0.3);
      for (const y of [0, extra.height]) {
        const ring = shadowed(new THREE.Mesh(new THREE.TorusGeometry(r, 1.3, 10, 48), steel));
        ring.rotation.x = Math.PI / 2;
        ring.position.copy(local(extra.cx, extra.cy, t + extra.base + y));
        root.add(ring);
      }
      root.add(cap);
    } else if (extra.type === 'dome') {
      const lens = new THREE.MeshPhysicalMaterial({
        color: '#eeeee6',
        roughness: 0.5,
        emissive: '#ff3a2a',
        emissiveIntensity: 0,
        flatShading: true,
      });
      const frame = shadowed(
        new THREE.Mesh(new THREE.BoxGeometry(extra.side, 4, extra.side), plasticMat('#e8e8e0', 0.6)),
      );
      frame.position.copy(local(extra.cx, extra.cy, t + 2));
      // Peu de segments : les facettes évoquent la lentille de Fresnel.
      const dome = shadowed(
        new THREE.Mesh(new THREE.SphereGeometry(extra.r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), lens),
      );
      dome.position.copy(local(extra.cx, extra.cy, t + 4));
      updates.push((input) => (lens.emissiveIntensity = 0.6 * extra.level(input)));
      root.add(frame, dome);
    } else if (extra.type === 'indicator') {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(extra.color).multiplyScalar(0.3),
        emissive: extra.color,
        emissiveIntensity: 0,
        roughness: 0.3,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(6, 2.5, 4), mat);
      led.position.copy(local(extra.cx, extra.cy, t + 1.25));
      const halo = makeHalo(24);
      halo.sprite.position.copy(local(extra.cx, extra.cy, t + 4));
      updates.push((input) => {
        const v = extra.level(input);
        mat.emissiveIntensity = 1.3 * v;
        halo.set(extra.color, 0.8 * v);
      });
      root.add(led, halo.sprite);
    } else {
      const color = String((part.props?.color as string | undefined) ?? model.defaultProps.color ?? '#d33');
      const cap = shadowed(
        new THREE.Mesh(new THREE.CylinderGeometry(extra.r, extra.r, 9, 32), plasticMat(color, 0.4)),
      );
      cap.position.copy(local(extra.cx, extra.cy, t + 4));
      cap.userData = { partId: part.id, pressInput: 'pressed' };
      pickables.push(cap);
      root.add(cap);
      updates.push((input) => (cap.position.y = t + (input.inputs.pressed ? 0.5 : 4)));
    }
  }

  // Barrette de connexion : embase noire et picots dorés.
  const gold = metalMat('#d4af37', 0.25);
  const steel = metalMat('#c0c4c8', 0.3);
  const black = plasticMat('#141414');
  const terminals = new Set(spec.terminals);
  const pinY = spec.pins === 'legs' ? LYING_Y : t + 4;
  // Bord réel de la plaque : les broches dessinées au-delà en dépassent.
  geo.computeBoundingBox();
  const bounds = geo.boundingBox!;
  for (const pin of model.pins) {
    if (terminals.has(pin.name)) continue;
    const p = local(pin.x, pin.y);
    if (spec.pins === 'top') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 13), black);
      base.position.set(p.x, t + 2.5, p.z);
      const needle = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.2, 14, 2.2), gold));
      needle.position.set(p.x, t + 10, p.z);
      root.add(base, needle);
      continue;
    }
    const o = outward(model, pin.x, pin.y);
    const border = o.x ? (o.x > 0 ? bounds.max.x : bounds.min.x) : o.z > 0 ? bounds.max.z : bounds.min.z;
    const along = (d: number) =>
      o.x ? new THREE.Vector3(border + o.x * d, pinY, p.z) : new THREE.Vector3(p.x, pinY, border + o.z * d);
    const reach = Math.abs((o.x ? p.x : p.z) - border) + 7;
    const size = (len: number, width: number, height: number) =>
      o.x ? new THREE.BoxGeometry(len, height, width) : new THREE.BoxGeometry(width, height, len);
    const isLeg = spec.pins === 'legs';
    const needle = shadowed(
      new THREE.Mesh(size(reach + 4, isLeg ? 4 : 2.2, isLeg ? 1 : 2.2), isLeg ? steel : gold),
    );
    needle.position.copy(along((reach - 4) / 2));
    root.add(needle);
    if (!isLeg) {
      const base = shadowed(new THREE.Mesh(size(5, 10, 7), black));
      base.position.copy(along(-1.5));
      root.add(base);
    }
  }

  const extension = spec.extend?.({ root, part, model, local, top: t });
  return {
    root,
    pickables,
    connector(name) {
      const pin = model.pins.find((p) => p.name === name) ?? model.pins[0];
      const { x, z } = local(pin.x, pin.y);
      const o = outward(model, pin.x, pin.y);
      const up = spec.pins === 'top';
      return {
        x,
        z,
        y: up ? t + 5 : terminals.has(name) ? t + 7 : pinY,
        up,
        out: { x: o.x, z: o.z },
        bare: terminals.has(name),
      };
    },
    update(input) {
      live.update(input);
      for (const u of updates) u(input);
      extension?.update?.(input);
    },
    tick: extension?.tick,
    dispose() {
      live.dispose();
      disposeTree(root);
    },
  };
}
