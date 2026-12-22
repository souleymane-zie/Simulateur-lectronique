import * as THREE from 'three';
import type { PartModel } from '../../parts/types';
import { drawPartTexture, stateKey, textureScale, type ViewInput } from './partTexture';

/** Briques communes aux modèles 3D des composants (matériaux, texture vivante…). */

/** Point de branchement d'un fil sur une broche, dans le repère du composant. */
export interface Connector {
  x: number;
  y: number;
  z: number;
  /** Sortie du fil : verticale (barrette sur la carte) ou horizontale, vers `out`. */
  up: boolean;
  out: { x: number; z: number };
  /** Fil dénudé vissé directement (bornier), sans connecteur Dupont. */
  bare?: boolean;
}

export interface PartObject {
  root: THREE.Group;
  /** Branchement d'une broche (repère local, avant rotation du composant). */
  connector(pin: string): Connector;
  update(input: ViewInput): void;
  /** Animation continue (hélice…), appelée à chaque image ; `dt` en secondes. */
  tick?(dt: number): void;
  /** Objets cliquables pendant la simulation (bouton poussoir). */
  pickables: THREE.Object3D[];
  dispose(): void;
}

export interface BuildContext {
  anisotropy: number;
}

/** Longueur du connecteur Dupont au bout des fils. */
export const HOUSING_LENGTH = 22;
/** Hauteur de l'axe d'un connecteur Dupont couché sur la table. */
export const LYING_Y = 5;

export const metalMat = (color: string, roughness = 0.35) =>
  new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness });
export const plasticMat = (color: string, roughness = 0.6) =>
  new THREE.MeshStandardMaterial({ color, metalness: 0, roughness });

/** Libère géométries, matériaux et textures d'un sous-arbre. */
export function disposeTree(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture && !v.userData.shared) textures.add(v);
      m.dispose();
    }
    if (mesh.customDepthMaterial) mesh.customDepthMaterial.dispose();
  });
  textures.forEach((t) => t.dispose());
}

/** Texture vivante d'un composant : redessinée quand son état change (au plus ~20 fois/s). */
export class LiveTexture {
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
    /** Couleur sous le dessin : pas de zones transparentes (noires) sur les volumes. */
    private readonly background: string,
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

  /** Texture adressée en unités du plan (u = x, v = hauteur − y), pour les formes extrudées. */
  planar() {
    const t = this.texture.clone();
    t.repeat.set(1 / this.model.width, 1 / this.model.height);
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
      await drawPartTexture(this.canvas, this.model, input, this.background);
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

/**
 * Pattes d'un composant debout : elles descendent du boîtier puis se coudent à
 * l'horizontale vers les broches, où s'enfichent les connecteurs couchés.
 */
export function bentLegs(xs: number[], zBody: number, zPin: number, height: number) {
  const g = new THREE.Group();
  const mat = metalMat('#c0c4c8', 0.3);
  for (const x of xs) {
    const path = new THREE.CurvePath<THREE.Vector3>();
    const v = (y: number, z: number) => new THREE.Vector3(x, y, z);
    path.add(new THREE.LineCurve3(v(height, zBody), v(LYING_Y + 4, zBody)));
    path.add(
      new THREE.QuadraticBezierCurve3(v(LYING_Y + 4, zBody), v(LYING_Y, zBody), v(LYING_Y, zBody + 4)),
    );
    path.add(new THREE.LineCurve3(v(LYING_Y, zBody + 4), v(LYING_Y, zPin + 5)));
    const leg = new THREE.Mesh(new THREE.TubeGeometry(path, 32, 0.9, 8, false), mat);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}

/** Branchement couché, vers l'avant (bas du plan) : composants à pattes coudées. */
export const frontConnector =
  (model: PartModel) =>
  (name: string): Connector => {
    const pin = model.pins.find((p) => p.name === name) ?? model.pins[0];
    return {
      x: pin.x - model.width / 2,
      y: LYING_Y,
      z: pin.y - model.height / 2,
      up: false,
      out: { x: 0, z: 1 },
    };
  };

let haloTexture: THREE.CanvasTexture | undefined;

/**
 * Halo lumineux teinté autour d'une source : contrairement au « bloom », il
 * garde la couleur de la LED et reste visible sur un fond clair.
 */
export function makeHalo(size: number) {
  if (!haloTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, alpha] of [
      [0, 0.85],
      [0.25, 0.45],
      [0.55, 0.13],
      [1, 0],
    ])
      grad.addColorStop(at, `rgba(255,255,255,${alpha})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    haloTexture = new THREE.CanvasTexture(canvas);
    haloTexture.userData.shared = true;
  }
  const mat = new THREE.SpriteMaterial({
    map: haloTexture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(size);
  sprite.raycast = () => {};
  sprite.visible = false;
  return {
    sprite,
    set(color: THREE.ColorRepresentation, level: number) {
      mat.color.set(color);
      mat.opacity = Math.min(1, level);
      sprite.visible = level > 0.01;
    },
  };
}

/** Étiquette imprimée (texture canvas) pour le dessus d'un boîtier. */
export function labelTexture(lines: string[], bg: string, fg: string, w = 256, h = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((line, i) => {
    g.font = `${i === 0 ? 'bold ' : ''}${i === 0 ? 30 : 22}px system-ui, sans-serif`;
    g.fillText(line, w / 2, (h * (i + 1)) / (lines.length + 1));
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
