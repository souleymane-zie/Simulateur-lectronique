/**
 * Tracé des fils de la vue 3D (calcul pur, sans three.js ni DOM).
 *
 * Contrairement au plan 2D, un fil ne peut pas traverser un composant : chaque
 * fil cherche son chemin sur la table (A* sur une grille) en contournant les
 * composants, les connecteurs et, si possible, les autres fils. Il est ensuite
 * lissé, puis drapé : posé sur la table, il enjambe les fils déjà placés.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Encombrement au sol d'un objet, et sa hauteur. */
export interface Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  top: number;
}

/** Extrémité d'un fil : point de sortie du connecteur et direction de sortie. */
export interface WireEnd {
  at: Vec3;
  /** Direction de sortie dans le plan de la table (unitaire). */
  out: { x: number; z: number };
  /** Vrai si le connecteur est vertical (le fil sort vers le haut). */
  up: boolean;
}

export interface WireRequest {
  from: WireEnd;
  to: WireEnd;
  /** Coudes imposés par l'utilisateur dans le plan 2D. */
  via?: { x: number; z: number }[];
}

type P2 = { x: number; z: number };

export const WIRE_RADIUS = 2.2;
const CELL = 10;
/** Distance minimale souhaitée entre un fil et un composant. */
const CLEAR = 6;
/** Pas d'échantillonnage du fil lissé. */
const STEP = 6;
/** Pente maximale d'un fil qui monte ou descend. */
const SLOPE = 0.4;
const HOP = WIRE_RADIUS * 2 + 2;

const DIRS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
] as const;

/** File de priorité minimale (tas binaire). */
class Heap {
  private readonly keys: number[] = [];
  private readonly vals: number[] = [];
  get size() {
    return this.keys.length;
  }
  push(key: number, val: number) {
    const { keys, vals } = this;
    let i = keys.length;
    keys.push(key);
    vals.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      keys[i] = keys[p];
      vals[i] = vals[p];
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
  }
  pop(): number {
    const { keys, vals } = this;
    const out = vals[0];
    const key = keys.pop()!;
    const val = vals.pop()!;
    const n = keys.length;
    if (n === 0) return out;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && keys[c + 1] < keys[c]) c++;
      if (keys[c] >= key) break;
      keys[i] = keys[c];
      vals[i] = vals[c];
      i = c;
    }
    keys[i] = key;
    vals[i] = val;
    return out;
  }
}

const inside = (o: Obstacle, p: P2, margin: number) =>
  p.x > o.minX - margin && p.x < o.maxX + margin && p.z > o.minZ - margin && p.z < o.maxZ + margin;

export class WireRouter {
  private readonly x0: number;
  private readonly z0: number;
  private readonly nx: number;
  private readonly nz: number;
  /** Surcoût de passage par cellule (composants, fils déjà posés). */
  private readonly cost: Float32Array;
  /** Hauteur des fils déjà posés, sur une grille fine. */
  private readonly laid = new Map<string, number>();

  constructor(
    private readonly obstacles: Obstacle[],
    points: P2[],
  ) {
    const xs = [...obstacles.flatMap((o) => [o.minX, o.maxX]), ...points.map((p) => p.x)];
    const zs = [...obstacles.flatMap((o) => [o.minZ, o.maxZ]), ...points.map((p) => p.z)];
    const margin = 120;
    this.x0 = Math.min(...xs) - margin;
    this.z0 = Math.min(...zs) - margin;
    this.nx = Math.ceil((Math.max(...xs) + margin - this.x0) / CELL) + 1;
    this.nz = Math.ceil((Math.max(...zs) + margin - this.z0) / CELL) + 1;
    this.cost = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) {
        const p = this.center(i, j);
        if (obstacles.some((o) => inside(o, p, 0))) this.cost[j * this.nx + i] = 40;
        else if (obstacles.some((o) => inside(o, p, CLEAR))) this.cost[j * this.nx + i] = 6;
      }
  }

  private center(i: number, j: number): P2 {
    return { x: this.x0 + i * CELL, z: this.z0 + j * CELL };
  }

  private cell(p: P2): [number, number] {
    const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.round(v)));
    return [clamp((p.x - this.x0) / CELL, this.nx), clamp((p.z - this.z0) / CELL, this.nz)];
  }

  /** Chemin de moindre coût entre deux points (A*, 8 directions, virages pénalisés). */
  private search(a: P2, b: P2, leave?: P2, arrive?: P2): P2[] {
    const along = (d: number, v: P2) =>
      (DIRS[d][0] * v.x + DIRS[d][1] * v.z) / Math.hypot(DIRS[d][0], DIRS[d][1]);
    const { nx, nz } = this;
    const [ai, aj] = this.cell(a);
    const [bi, bj] = this.cell(b);
    const n = nx * nz * 8;
    const best = new Float32Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const heap = new Heap();
    const h = (i: number, j: number) => {
      const dx = Math.abs(i - bi);
      const dz = Math.abs(j - bj);
      return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
    };
    for (let d = 0; d < 8; d++) {
      const s = (aj * nx + ai) * 8 + d;
      const align = leave ? along(d, leave) : 1;
      if (align < -0.1) continue; // jamais de demi-tour à la sortie du connecteur
      best[s] = (1 - align) * 3;
      heap.push(best[s] + h(ai, aj), s);
    }
    let end = -1;
    const closed = new Uint8Array(n);
    while (heap.size) {
      const s = heap.pop();
      if (closed[s]) continue;
      closed[s] = 1;
      const c = s >> 3;
      const d = s & 7;
      const i = c % nx;
      const j = (c - i) / nx;
      // Arrivée : de face ou de côté, jamais en revenant par l'arrière du connecteur.
      if (i === bi && j === bj && (!arrive || along(d, arrive) < 0.1)) {
        end = s;
        break;
      }
      for (const turn of [0, 1, -1, 2, -2]) {
        const nd = (d + turn + 8) % 8;
        const ni = i + DIRS[nd][0];
        const nj = j + DIRS[nd][1];
        if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
        const nc = nj * nx + ni;
        const step = nd % 2 ? 1.414 : 1;
        const g = best[s] + step * (1 + this.cost[nc]) + turn * turn * 0.9;
        const ns = nc * 8 + nd;
        if (g < best[ns]) {
          best[ns] = g;
          prev[ns] = s;
          heap.push(g + h(ni, nj), ns);
        }
      }
    }
    const cells: P2[] = [];
    for (let s = end; s >= 0; s = prev[s]) {
      const c = s >> 3;
      const i = c % nx;
      cells.push(this.center(i, (c - i) / nx));
    }
    cells.reverse();
    // Les extrémités exactes remplacent les centres de cellule.
    return [a, ...cells.slice(1, -1), b];
  }

  /** Trace un fil et le mémorise pour que les suivants l'évitent ou l'enjambent. */
  route({ from, to, via = [] }: WireRequest): Vec3[] {
    // Connecteurs presque bout à bout : une simple courbe, pas de détour.
    const gap = dist(from.at, to.at);
    if (gap < 36 && !via.length) return this.lay(shortcut(from, to, gap), from, to);
    const stub = (e: WireEnd): P2 => {
      const d = e.up ? 20 : 17;
      return { x: e.at.x + e.out.x * d, z: e.at.z + e.out.z * d };
    };
    const a = stub(from);
    const b = stub(to);
    const stops = [a, ...via, b];
    const plan: P2[] = [{ x: from.at.x, z: from.at.z }];
    for (let k = 1; k < stops.length; k++) {
      const leg = this.search(
        stops[k - 1],
        stops[k],
        k === 1 ? from.out : undefined,
        k === stops.length - 1 ? to.out : undefined,
      );
      plan.push(...(k === 1 ? leg : leg.slice(1)));
    }
    plan.push({ x: to.at.x, z: to.at.z });
    for (const p of plan) {
      const [i, j] = this.cell(p);
      this.cost[j * this.nx + i] += 1.5;
    }

    const flat = soften(resample(smooth(simplify(plan), 3), STEP), 40, this.obstacles);
    return this.lay(flat, from, to);
  }

  private lay(flat: P2[], from: WireEnd, to: WireEnd): Vec3[] {
    const path = this.drape(flat, from, to);
    for (const p of resample3(path, 3)) this.stamp(p);
    return path;
  }

  private stamp(p: Vec3) {
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${Math.round(p.x / 4) + dx},${Math.round(p.z / 4) + dz}`;
        this.laid.set(key, Math.max(this.laid.get(key) ?? 0, p.y));
      }
  }

  /** Donne sa hauteur au fil : sur la table, par-dessus ce qu'il croise. */
  private drape(flat: P2[], from: WireEnd, to: WireEnd): Vec3[] {
    const n = flat.length;
    const s = [0];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + dist(flat[i - 1], flat[i]));
    const total = s[n - 1];
    const startY = from.at.y + (from.up ? 7 : 0);
    const endY = to.at.y + (to.up ? 7 : 0);
    const need = flat.map((p, i) => {
      let y = WIRE_RADIUS;
      const wire = this.laid.get(`${Math.round(p.x / 4)},${Math.round(p.z / 4)}`);
      if (wire !== undefined) y = Math.max(y, wire + HOP);
      // Au ras de ses propres connecteurs, le fil ignore les encombrements.
      if (s[i] > 14 && total - s[i] > 14)
        for (const o of this.obstacles) if (inside(o, p, WIRE_RADIUS)) y = Math.max(y, o.top + HOP);
      return y;
    });
    need[0] = Math.max(need[0], startY);
    need[n - 1] = Math.max(need[n - 1], endY);
    let y = need.map((_, i) => {
      let v = 0;
      for (let k = 0; k < n; k++) v = Math.max(v, need[k] - SLOPE * Math.abs(s[i] - s[k]));
      return v;
    });
    // Au départ d'un connecteur le fil part de sa hauteur, sans saut brusque.
    const limit = (v: number, i: number) => Math.min(v, startY + 1.5 * s[i], endY + 1.5 * (total - s[i]));
    y = y.map(limit);
    y = y.map((v, i) => (i === 0 || i === n - 1 ? v : (y[i - 1] + 2 * v + y[i + 1]) / 4));
    const pts = flat.map((p, i) => ({ x: p.x, y: y[i], z: p.z }));
    if (from.up) pts.unshift({ ...from.at });
    if (to.up) pts.push({ ...to.at });
    return pts;
  }
}

const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);

/** Courbe d'Hermite entre deux extrémités proches, dans l'axe des connecteurs. */
function shortcut(from: WireEnd, to: WireEnd, gap: number): P2[] {
  const n = 8;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const [t2, t3] = [t * t, t * t * t];
    const a = 2 * t3 - 3 * t2 + 1;
    const b = 1 - a;
    const u = (t3 - 2 * t2 + t) * gap;
    const v = (t2 - t3) * gap;
    return {
      x: a * from.at.x + b * to.at.x + u * from.out.x + v * to.out.x,
      z: a * from.at.z + b * to.at.z + u * from.out.z + v * to.out.z,
    };
  });
}

/** Retire les points confondus ou alignés. */
function simplify(pts: P2[]): P2[] {
  const out: P2[] = [];
  for (const p of pts) {
    if (out.length && dist(out[out.length - 1], p) < 0.5) continue;
    while (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const cross = (b.x - a.x) * (p.z - b.z) - (b.z - a.z) * (p.x - b.x);
      const dot = (b.x - a.x) * (p.x - b.x) + (b.z - a.z) * (p.z - b.z);
      if (Math.abs(cross) > 0.01 || dot < 0) break;
      out.pop();
    }
    out.push(p);
  }
  return out;
}

/** Arrondit les angles (Chaikin), sans jamais déborder du tracé d'origine. */
function smooth(pts: P2[], iterations: number): P2[] {
  let cur = pts;
  for (let k = 0; k < iterations; k++) {
    const next = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i];
      const b = cur[i + 1];
      next.push(
        { x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 },
        { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 },
      );
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

/** Assouplit les virages (diffusion) ; les extrémités restent dans l'axe du connecteur. */
function soften(pts: P2[], iterations: number, obstacles: Obstacle[]): P2[] {
  let cur = pts;
  for (let it = 0; it < iterations; it++)
    cur = cur.map((p, i) => {
      // Lissage progressif : presque nul au connecteur, complet à une dizaine de points.
      const rank = Math.min(i, cur.length - 1 - i);
      if (rank < 2 || it >= (rank - 1) * 3) return p;
      const [a, b] = [cur[i - 1], cur[i + 1]];
      const q = { x: (a.x + 2 * p.x + b.x) / 4, z: (a.z + 2 * p.z + b.z) / 4 };
      // Ne coupe pas le virage à travers un composant.
      return obstacles.some((o) => inside(o, q, CLEAR / 2) && !inside(o, p, CLEAR / 2)) ? p : q;
    });
  return cur;
}

function resample3(pts: Vec3[], step: number): Vec3[] {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}

/** Points régulièrement espacés le long du tracé (extrémités conservées). */
function resample(pts: P2[], step: number): P2[] {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + dist(pts[i - 1], pts[i]));
  const total = s[s.length - 1];
  const n = Math.max(2, Math.round(total / step));
  const out: P2[] = [];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    const at = (total * i) / n;
    while (k < pts.length - 2 && s[k + 1] < at) k++;
    const t = s[k + 1] > s[k] ? (at - s[k]) / (s[k + 1] - s[k]) : 0;
    out.push({
      x: pts[k].x + (pts[k + 1].x - pts[k].x) * t,
      z: pts[k].z + (pts[k + 1].z - pts[k].z) * t,
    });
  }
  return out;
}
