import * as THREE from 'three';
import type { PartInstance } from '../../core/circuit/types';
import { LED_COLORS, type LedColor } from '../../parts/led/model';
import { resistorBands } from '../../parts/resistor/view';
import type { PartModel } from '../../parts/types';
import { drawPartTexture, stateKey, textureScale, type ViewInput } from './partTexture';

/**
 * Modèles 3D des composants. Deux approches :
 *  - générique : la vue SVG du composant (identique au plan 2D, mise à jour en
 *    direct) sert de texture à une plaque découpée selon sa transparence, posée
 *    à plat (modules, cartes) ou debout (composants vus de face : DHT22, LDR…) ;
 *  - dédiée : LED, LED RVB, résistance et buzzer sont modélisés en volume.
 * Des volumes complémentaires (blindage de l'ESP32, moteurs, transducteurs…)
 * donnent du relief aux modules.
 * Unités : 1 unité = 1 unité du plan 2D (≈ 0,2 mm). X → X, Y du plan → Z.
 */

export interface PartObject {
  root: THREE.Group;
  /** Hauteur à laquelle se branche le connecteur d'un fil sur cette broche. */
  pinBase(pin: string): number;
  update(input: ViewInput): void;
  /** Objets cliquables pendant la simulation (bouton poussoir). */
  pickables: THREE.Object3D[];
  dispose(): void;
}

export interface BuildContext {
  anisotropy: number;
}

type Extra =
  /** Bloc dont le dessus reprend la texture (blindage, moteur…). */
  | {
      type: 'block';
      x: number;
      y: number;
      w: number;
      h: number;
      height: number;
      color: string;
      metal?: boolean;
    }
  /** Cylindre dont le dessus reprend la texture (transducteur, moteur rond). */
  | { type: 'disc'; cx: number; cy: number; r: number; height: number; color: string; metal?: boolean }
  /** Capuchon de bouton poussoir (s'enfonce quand on appuie). */
  | { type: 'button'; cx: number; cy: number; r: number };

type Spec =
  | { kind: 'flat'; thickness: number; extras?: Extra[]; headers?: boolean }
  | { kind: 'standing'; depth: number }
  | { kind: 'led' }
  | { kind: 'rgb-led' }
  | { kind: 'resistor' }
  | { kind: 'buzzer' };

const SPECS: Record<string, Spec> = {
  'esp32-devkit': {
    kind: 'flat',
    thickness: 8,
    extras: [
      { type: 'block', x: 41, y: 34, w: 58, h: 78, height: 7, color: '#c4c8ce', metal: true },
      { type: 'block', x: 56, y: 276, w: 28, h: 20, height: 9, color: '#b8bcc2', metal: true },
    ],
  },
  pushbutton: {
    kind: 'flat',
    thickness: 14,
    headers: false,
    extras: [{ type: 'button', cx: 25, cy: 25, r: 10 }],
  },
  servo: { kind: 'flat', thickness: 45, headers: false },
  'hc-sr04': {
    kind: 'flat',
    thickness: 8,
    extras: [
      { type: 'disc', cx: 28, cy: 26, r: 20, height: 45, color: '#c7ccd3', metal: true },
      { type: 'disc', cx: 92, cy: 26, r: 20, height: 45, color: '#c7ccd3', metal: true },
    ],
  },
  'stepper-28byj': {
    kind: 'flat',
    thickness: 8,
    extras: [{ type: 'disc', cx: 125, cy: 50, r: 36, height: 70, color: '#b9bec5', metal: true }],
  },
  'dc-motor': {
    kind: 'flat',
    thickness: 8,
    extras: [{ type: 'block', x: 52, y: 18, w: 40, h: 34, height: 34, color: '#9ea4ad', metal: true }],
  },
  potentiometer: { kind: 'standing', depth: 22 },
  dht22: { kind: 'standing', depth: 16 },
  photoresistor: { kind: 'standing', depth: 5 },
  ds18b20: { kind: 'standing', depth: 12 },
  led: { kind: 'led' },
  'rgb-led': { kind: 'rgb-led' },
  resistor: { kind: 'resistor' },
  buzzer: { kind: 'buzzer' },
};

const DEFAULT_SPEC: Spec = { kind: 'flat', thickness: 8 };

/** Hauteur du connecteur Dupont au bout des fils. */
export const HOUSING_HEIGHT = 22;

const metalMat = (color: string, roughness = 0.35) =>
  new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness });
const plasticMat = (color: string, roughness = 0.6) =>
  new THREE.MeshStandardMaterial({ color, metalness: 0, roughness });

/** Libère géométries, matériaux et textures d'un sous-arbre. */
export function disposeTree(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) textures.add(v);
      m.dispose();
    }
    if (mesh.customDepthMaterial) mesh.customDepthMaterial.dispose();
  });
  textures.forEach((t) => t.dispose());
}

/** Texture vivante d'un composant : redessinée quand son état change (au plus ~20 fois/s). */
class LiveTexture {
  readonly canvas = document.createElement('canvas');
  readonly texture: THREE.CanvasTexture;
  private readonly clones: THREE.Texture[] = [];
  private lastKey = '';
  private pending: ViewInput | null = null;
  private busy = false;
  private disposed = false;

  constructor(
    private readonly model: PartModel,
    ctx: BuildContext,
  ) {
    const s = textureScale(model);
    this.canvas.width = Math.round(model.width * s);
    this.canvas.height = Math.round(model.height * s);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = ctx.anisotropy;
  }

  /** Copie de la texture limitée à une zone du composant (pour le dessus d'un volume). */
  crop(x: number, y: number, w: number, h: number) {
    const t = this.texture.clone();
    t.repeat.set(w / this.model.width, h / this.model.height);
    t.offset.set(x / this.model.width, 1 - (y + h) / this.model.height);
    this.clones.push(t);
    return t;
  }

  update(input: ViewInput) {
    const key = stateKey(input);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.pending = input;
    void this.pump();
  }

  private async pump() {
    if (this.busy || !this.pending || this.disposed) return;
    this.busy = true;
    const input = this.pending;
    this.pending = null;
    try {
      await drawPartTexture(this.canvas, this.model, input);
      if (this.disposed) return;
      this.texture.needsUpdate = true;
      for (const c of this.clones) c.needsUpdate = true;
    } catch {
      /* image SVG non décodable : on garde la précédente */
    }
    await new Promise((r) => setTimeout(r, 50));
    this.busy = false;
    void this.pump();
  }

  dispose() {
    this.disposed = true;
  }
}

/** Empilement de plans découpés (alphaTest) : donne une épaisseur à un dessin. */
function layeredCutout(
  texture: THREE.Texture,
  w: number,
  h: number,
  thickness: number,
  standing: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, h);
  if (standing) geo.translate(0, h / 2, 0);
  else geo.rotateX(-Math.PI / 2);
  const face = new THREE.MeshStandardMaterial({
    map: texture,
    alphaTest: 0.5,
    roughness: 0.55,
    metalness: 0.05,
  });
  const side = new THREE.MeshStandardMaterial({
    map: texture,
    alphaTest: 0.5,
    roughness: 0.8,
    color: 0x6f6f6f,
    side: standing ? THREE.DoubleSide : THREE.FrontSide,
  });
  const n = Math.max(2, Math.ceil(thickness / 0.9));
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const mesh = new THREE.Mesh(geo, last ? face : side);
    const t = (thickness * (i + 1)) / n;
    if (standing) mesh.position.z = t - thickness / 2;
    else mesh.position.y = t;
    if (last) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: texture,
        alphaTest: 0.5,
      });
    }
    group.add(mesh);
  }
  return group;
}

function buildGeneric(
  part: PartInstance,
  model: PartModel,
  spec: Extract<Spec, { kind: 'flat' | 'standing' }>,
  ctx: BuildContext,
): PartObject {
  const root = new THREE.Group();
  const live = new LiveTexture(model, ctx);
  const { width: w, height: h } = model;
  const local = (x: number, y: number) => new THREE.Vector3(x - w / 2, 0, y - h / 2);
  const pickables: THREE.Object3D[] = [];
  let pressCap: THREE.Mesh | undefined;
  let capTop = 0;

  if (spec.kind === 'standing') {
    const cut = layeredCutout(live.texture, w, h, spec.depth, true);
    cut.position.z = h / 2; // la rangée de broches (bas du dessin) touche la table
    root.add(cut);
  } else {
    const t = spec.thickness;
    root.add(layeredCutout(live.texture, w, h, t, false));
    for (const extra of spec.extras ?? []) {
      if (extra.type === 'block') {
        const side = extra.metal ? metalMat(extra.color) : plasticMat(extra.color);
        const top = new THREE.MeshStandardMaterial({
          map: live.crop(extra.x, extra.y, extra.w, extra.h),
          metalness: extra.metal ? 0.6 : 0,
          roughness: 0.45,
        });
        const box = new THREE.Mesh(new THREE.BoxGeometry(extra.w, extra.height, extra.h), [
          side,
          side,
          top,
          side,
          side,
          side,
        ]);
        box.position.copy(local(extra.x + extra.w / 2, extra.y + extra.h / 2));
        box.position.y = t + extra.height / 2;
        box.castShadow = box.receiveShadow = true;
        root.add(box);
      } else if (extra.type === 'disc') {
        const side = extra.metal ? metalMat(extra.color, 0.3) : plasticMat(extra.color);
        const top = new THREE.MeshStandardMaterial({
          map: live.crop(extra.cx - extra.r, extra.cy - extra.r, extra.r * 2, extra.r * 2),
          roughness: 0.5,
        });
        const geo = new THREE.CylinderGeometry(extra.r, extra.r, extra.height, 48);
        geo.rotateY(Math.PI / 2); // aligne les UV du disque supérieur sur la texture
        const cyl = new THREE.Mesh(geo, [side, top, side]);
        cyl.position.copy(local(extra.cx, extra.cy));
        cyl.position.y = t + extra.height / 2;
        cyl.castShadow = cyl.receiveShadow = true;
        root.add(cyl);
      } else {
        const color = String((part.props?.color as string | undefined) ?? model.defaultProps.color ?? '#d33');
        pressCap = new THREE.Mesh(
          new THREE.CylinderGeometry(extra.r, extra.r, 6, 32),
          plasticMat(color, 0.35),
        );
        pressCap.position.copy(local(extra.cx, extra.cy));
        capTop = t + 3;
        pressCap.position.y = capTop + 3;
        pressCap.castShadow = true;
        pressCap.userData = { partId: part.id, pressInput: 'pressed' };
        pickables.push(pressCap);
        root.add(pressCap);
      }
    }
    // Picots dorés + embase noire (barrette de connexion).
    if (spec.headers !== false) {
      const gold = metalMat('#d4af37', 0.25);
      const black = plasticMat('#141414');
      const pinGeo = new THREE.BoxGeometry(2.2, 12, 2.2);
      const baseGeo = new THREE.BoxGeometry(7, 5, 7);
      for (const pin of model.pins) {
        const p = local(pin.x, pin.y);
        const base = new THREE.Mesh(baseGeo, black);
        base.position.set(p.x, t + 2.5, p.z);
        const needle = new THREE.Mesh(pinGeo, gold);
        needle.position.set(p.x, t + 6, p.z);
        needle.castShadow = true;
        root.add(base, needle);
      }
    }
  }

  return {
    root,
    pickables,
    pinBase: () => (spec.kind === 'flat' ? spec.thickness + (spec.headers === false ? 0 : 5) : 0),
    update(input) {
      live.update(input);
      if (pressCap) pressCap.position.y = capTop + (input.inputs.pressed ? 0.5 : 3);
    },
    dispose() {
      live.dispose();
      disposeTree(root);
    },
  };
}

/** Pattes métalliques verticales, du sol jusqu'à `height`. */
function legs(xs: number[], z: number, height: number) {
  const g = new THREE.Group();
  const mat = metalMat('#c0c4c8', 0.3);
  const geo = new THREE.CylinderGeometry(0.9, 0.9, height, 8);
  for (const x of xs) {
    const leg = new THREE.Mesh(geo, mat);
    leg.position.set(x, height / 2, z);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}

/** LED 5 mm (ou LED RVB) debout sur ses pattes, avec lumière et halo. */
function buildLed(part: PartInstance, model: PartModel, rgb: boolean): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const cx = model.pins.reduce((s, p) => s + p.x, 0) / model.pins.length - w / 2;
  const cz = model.pins[0].y - h / 2;
  const legsH = 38;
  root.add(
    legs(
      model.pins.map((p) => p.x - w / 2),
      cz,
      legsH,
    ),
  );
  const r = rgb ? 15 : 12.5;
  const base = rgb
    ? new THREE.Color('#f2f2f2')
    : new THREE.Color(LED_COLORS[(part.props?.color as LedColor) ?? 'red']?.hex ?? '#ff2020');
  const mat = new THREE.MeshPhysicalMaterial({
    color: base.clone().multiplyScalar(rgb ? 1 : 0.75),
    emissive: base,
    emissiveIntensity: 0,
    roughness: 0.18,
    clearcoat: 1,
    transparent: true,
    opacity: 0.9,
  });
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(r + 1.5, r + 1.5, 3, 32), mat);
  flange.position.set(cx, legsH + 1.5, cz);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 16, 32), mat);
  body.position.set(cx, legsH + 3 + 8, cz);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  dome.position.set(cx, legsH + 19, cz);
  for (const m of [flange, body, dome]) m.castShadow = true;
  const light = new THREE.PointLight(base, 0, 0, 2);
  light.position.set(cx, legsH + 22, cz);
  root.add(flange, body, dome, light);

  return {
    root,
    pickables: [],
    pinBase: () => 0,
    update({ state }) {
      let level: number;
      if (rgb) {
        const s = state as { r: number; g: number; b: number } | undefined;
        const max = s ? Math.max(s.r, s.g, s.b) : 0;
        level = max;
        if (s && max > 0) {
          const c = new THREE.Color(s.r / max, s.g / max, s.b / max);
          mat.emissive.copy(c);
          light.color.copy(c);
        }
      } else {
        level = (state as { brightness?: number } | undefined)?.brightness ?? 0;
      }
      mat.emissiveIntensity = level * 6;
      light.intensity = level * 5000;
    },
    dispose: () => disposeTree(root),
  };
}

/** Texture des anneaux de couleur d'une résistance (le long de l'axe). */
function bandTexture(ohms: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#d8c39a';
  g.fillRect(0, 0, 8, 128);
  const bands = [...resistorBands(ohms), '#c9a227'];
  const at = [14, 34, 54, 100];
  bands.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(0, 128 - at[i] - 10, 8, 10);
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Résistance axiale couchée entre ses deux broches. */
function buildResistor(part: PartInstance, model: PartModel): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const ohms = Number(part.props?.resistance ?? model.defaultProps.resistance);
  const z = model.pins[0].y - h / 2;
  const half = (model.pins[1].x - model.pins[0].x) / 2;
  const y = 12;
  const bodyLen = 30;
  const bodyMat = new THREE.MeshStandardMaterial({ map: bandTexture(ohms), roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, bodyLen, 24), bodyMat);
  body.rotation.z = -Math.PI / 2;
  body.position.set(0, y, z);
  const capMat = plasticMat('#d8c39a', 0.55);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(6.4, 20, 12), capMat);
    cap.scale.set(0.75, 1, 1);
    cap.position.set((s * bodyLen) / 2, y, z);
    cap.castShadow = true;
    root.add(cap);
  }
  body.castShadow = true;
  root.add(body);
  const wire = metalMat('#c0c4c8', 0.3);
  for (const s of [-1, 1]) {
    const hor = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, half - bodyLen / 2, 8), wire);
    hor.rotation.z = Math.PI / 2;
    hor.position.set((s * (half + bodyLen / 2)) / 2, y, z);
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, y, 8), wire);
    vert.position.set(s * half, y / 2, z);
    hor.castShadow = vert.castShadow = true;
    root.add(hor, vert);
  }
  root.position.x = (model.pins[0].x + model.pins[1].x) / 2 - w / 2;
  return { root, pickables: [], pinBase: () => 0, update() {}, dispose: () => disposeTree(root) };
}

/** Buzzer : cylindre noir posé sur la table, pattes repliées vers ses broches. */
function buildBuzzer(model: PartModel): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const cz = 24 - h / 2;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 30, 48), plasticMat('#1b1b1b', 0.75));
  body.position.set(0, 17, cz);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1, 24), plasticMat('#050505', 0.9));
  hole.position.set(0, 32.2, cz);
  body.castShadow = true;
  root.add(body, hole);
  const wire = metalMat('#c0c4c8', 0.3);
  for (const pin of model.pins) {
    const x = pin.x - w / 2;
    const len = pin.y - h / 2 - cz;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, len), wire);
    leg.position.set(x, 0.8, cz + len / 2);
    root.add(leg);
  }
  return { root, pickables: [], pinBase: () => 0, update() {}, dispose: () => disposeTree(root) };
}

export function buildPart(part: PartInstance, model: PartModel, ctx: BuildContext): PartObject {
  const spec = SPECS[part.type] ?? DEFAULT_SPEC;
  let obj: PartObject;
  if (spec.kind === 'led' || spec.kind === 'rgb-led') obj = buildLed(part, model, spec.kind === 'rgb-led');
  else if (spec.kind === 'resistor') obj = buildResistor(part, model);
  else if (spec.kind === 'buzzer') obj = buildBuzzer(model);
  else obj = buildGeneric(part, model, spec, ctx);
  // Le groupe est centré sur le composant et tourne comme dans le plan 2D.
  const pivot = new THREE.Group();
  pivot.position.set(part.x + model.width / 2, 0, part.y + model.height / 2);
  pivot.rotation.y = (-(part.rotation ?? 0) * Math.PI) / 180;
  pivot.add(obj.root);
  return { ...obj, root: pivot };
}
