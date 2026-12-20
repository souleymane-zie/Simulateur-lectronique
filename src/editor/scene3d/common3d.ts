import * as THREE from 'three';
import type { PartModel } from '../../parts/types';
import { drawPartTexture, stateKey, textureScale, type ViewInput } from './partTexture';

/** Briques communes aux modèles 3D des composants (matériaux, texture vivante…). */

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

/** Hauteur du connecteur Dupont au bout des fils. */
export const HOUSING_HEIGHT = 22;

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
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) textures.add(v);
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

/** Pattes métalliques verticales, du sol jusqu'à `height`. */
export function legs(xs: number[], z: number, height: number) {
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
