import { pinKey, type PinRef, type Project } from './types';
import type { PartModel } from '../../parts/types';

/**
 * Construit la netlist : regroupe les broches reliées (fils, connexions internes
 * des composants, rails d'alimentation globaux) en « nets » numérotés.
 *
 * Le net de masse (GND) reçoit l'indice GROUND (-1) pour le solveur.
 */

export const GLOBAL_NETS = ['GND', '3V3', '5V'] as const;
export type GlobalNet = (typeof GLOBAL_NETS)[number];

class UnionFind {
  private parent = new Map<string, string>();
  find(x: string): string {
    if (!this.parent.has(x)) this.parent.set(x, x);
    let root = x;
    while (this.parent.get(root) !== root) root = this.parent.get(root)!;
    // Compression de chemin.
    let cur = x;
    while (this.parent.get(cur) !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
  keys() {
    return [...this.parent.keys()];
  }
}

export interface Netlist {
  /** Nombre de nets hors masse (taille de la matrice du solveur). */
  nodeCount: number;
  /** Clé de broche "part:pin" → indice de nœud (GROUND = -1). */
  nodeOf: Map<string, number>;
  /** Indice de nœud d'un rail global (GROUND pour GND). */
  globalNode: Record<GlobalNet, number>;
  /** Broches appartenant à chaque nœud (utile pour trouver des périphériques sur un net). */
  pinsOfNode: Map<number, PinRef[]>;
}

const globalKey = (net: GlobalNet) => `$${net}`;

export function buildNetlist(project: Project, models: Record<string, PartModel>): Netlist {
  const uf = new UnionFind();
  for (const net of GLOBAL_NETS) uf.find(globalKey(net));

  for (const part of project.parts) {
    const model = models[part.type];
    if (!model) continue;
    for (const pin of model.pins) {
      const key = pinKey({ part: part.id, pin: pin.name });
      uf.find(key);
      if (pin.net) uf.union(key, globalKey(pin.net));
    }
    for (const group of model.internalConnections ?? []) {
      for (let i = 1; i < group.length; i++) {
        uf.union(pinKey({ part: part.id, pin: group[0] }), pinKey({ part: part.id, pin: group[i] }));
      }
    }
  }
  for (const wire of project.wires) uf.union(pinKey(wire.from), pinKey(wire.to));

  const gndRoot = uf.find(globalKey('GND'));
  const rootIndex = new Map<string, number>();
  let nodeCount = 0;
  const nodeOf = new Map<string, number>();
  for (const key of uf.keys()) {
    const root = uf.find(key);
    let idx: number;
    if (root === gndRoot) idx = -1;
    else if (rootIndex.has(root)) idx = rootIndex.get(root)!;
    else {
      idx = nodeCount++;
      rootIndex.set(root, idx);
    }
    nodeOf.set(key, idx);
  }

  const pinsOfNode = new Map<number, PinRef[]>();
  for (const [key, idx] of nodeOf) {
    if (key.startsWith('$')) continue;
    const sep = key.indexOf(':');
    const ref = { part: key.slice(0, sep), pin: key.slice(sep + 1) };
    if (!pinsOfNode.has(idx)) pinsOfNode.set(idx, []);
    pinsOfNode.get(idx)!.push(ref);
  }

  return {
    nodeCount,
    nodeOf,
    globalNode: {
      GND: -1,
      '3V3': nodeOf.get(globalKey('3V3'))!,
      '5V': nodeOf.get(globalKey('5V'))!,
    },
    pinsOfNode,
  };
}
