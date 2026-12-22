/**
 * Tracé des fils de la vue 3D (calcul pur, sans three.js ni DOM).
 *
 * Câblage orthogonal : chaque fil est une suite de segments droits parallèles
 * aux axes de la table, reliés par des angles droits. Il cherche son chemin
 * (A* sur une grille) en contournant les composants et en gardant ses distances
 * avec les fils parallèles ; quand il en croise un, il l'enjambe par un petit
 * pont vertical. Seul le rayon de courbure de la gaine adoucit les angles.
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
  /** Direction de sortie dans le plan de la table (ramenée à l'axe le plus proche). */
  out: { x: number; z: number };
  /** Vrai si le connecteur est vertical (le fil sort vers le haut). */
  up: boolean;
  /** Rang du fil sur sa broche : les suivants sortent au-dessus du premier. */
  level?: number;
}

export interface WireRequest {
  from: WireEnd;
  to: WireEnd;
  /** Coudes imposés par l'utilisateur dans le plan 2D. */
  via?: P2[];
}

type P2 = { x: number; z: number };

export const WIRE_RADIUS = 2.2;
const CELL = 10;
/** Distance minimale souhaitée entre un fil et un composant. */
const CLEAR = 6;
/** Distance minimale souhaitée entre deux fils parallèles. */
const SPACING = 7;
/** Surépaisseur pour enjamber un fil. */
const HOP = WIRE_RADIUS * 2 + 2;
/** Écart de hauteur entre deux fils qui partagent une broche. */
const LEVEL = WIRE_RADIUS * 2 + 0.4;
/** Rayon de courbure des angles. */
const BEND = 5;
/** Distance à laquelle un fil est considéré comme passant par un coude imposé. */
const VIA = 20;
/** Coût d'un angle, en longueur de fil équivalente. */
const TURN = 25;

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

/** Direction (index de `DIRS`) la plus proche d'un vecteur. */
const dirOf = (v: P2) => (Math.abs(v.x) >= Math.abs(v.z) ? (v.x >= 0 ? 0 : 2) : v.z >= 0 ? 1 : 3);

/** Longueur droite imposée à la sortie du connecteur. */
const stubLength = (e: WireEnd) => (e.up ? 20 : 12) + (e.level ?? 0) * SPACING;

const along = (e: WireEnd, d: number): P2 => {
  const [dx, dz] = DIRS[dirOf(e.out)];
  return { x: e.at.x + dx * d, z: e.at.z + dz * d };
};

const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);
const dist3 = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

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

/** Rectangle couvert par un segment, élargi de `margin`. */
const around = (a: P2, b: P2, margin: number): Obstacle => ({
  minX: Math.min(a.x, b.x) - margin,
  maxX: Math.max(a.x, b.x) + margin,
  minZ: Math.min(a.z, b.z) - margin,
  maxZ: Math.max(a.z, b.z) + margin,
  top: 0,
});

/** Graduations d'un axe : pas régulier + coordonnées exactes des broches et des coudes. */
function ticks(min: number, max: number, exact: number[]): number[] {
  const all = [...exact];
  for (let v = min; v <= max; v += CELL) all.push(v);
  return [...new Set(all.map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b);
}

export class WireRouter {
  private readonly xs: number[];
  private readonly zs: number[];
  /** Surcoût de passage par nœud : composants, sorties des autres connecteurs. */
  private readonly cost: Float32Array;
  /** Fils déjà posés passant par chaque nœud, selon X (0) et selon Z (1). */
  private readonly busy: [Uint8Array, Uint8Array];
  /** Hauteur des fils déjà posés, sur une grille fine. */
  private readonly laid = new Map<string, number>();

  constructor(
    private readonly obstacles: Obstacle[],
    requests: WireRequest[],
  ) {
    const ends = requests.flatMap((r) => [r.from, r.to]);
    const points = [
      ...ends.flatMap((e) => [along(e, 0), along(e, stubLength(e))]),
      ...requests.flatMap((r) => r.via ?? []),
    ];
    const px = points.map((p) => p.x);
    const pz = points.map((p) => p.z);
    const margin = 120;
    const range = (v: number[]) => [Math.min(...v) - margin, Math.max(...v) + margin] as const;
    this.xs = ticks(...range([...px, ...obstacles.flatMap((o) => [o.minX, o.maxX])]), px);
    this.zs = ticks(...range([...pz, ...obstacles.flatMap((o) => [o.minZ, o.maxZ])]), pz);
    const n = this.xs.length * this.zs.length;
    this.cost = new Float32Array(n);
    this.busy = [new Uint8Array(n), new Uint8Array(n)];
    for (const o of obstacles) {
      this.eachNode(o, CLEAR, (k) => (this.cost[k] = Math.max(this.cost[k], 6)));
      this.eachNode(o, 0, (k) => (this.cost[k] = 40));
    }
    for (const e of ends) this.reserve(e, 1);
  }

  private eachNode(o: Obstacle, margin: number, visit: (node: number) => void) {
    const { xs, zs } = this;
    for (let j = 0; j < zs.length; j++) {
      if (zs[j] <= o.minZ - margin || zs[j] >= o.maxZ + margin) continue;
      for (let i = 0; i < xs.length; i++)
        if (xs[i] > o.minX - margin && xs[i] < o.maxX + margin) visit(j * xs.length + i);
    }
  }

  /** Réserve (ou libère) la sortie d'un connecteur : les autres fils passent plus loin. */
  private reserve(e: WireEnd, sign: 1 | -1) {
    const { x, z } = e.at;
    const exit = around({ x, z }, along(e, stubLength(e)), SPACING - 2);
    // La retombée d'un fil surélevé ne s'enjambe pas : on passe franchement au large.
    const drop = around(along(e, stubLength(e)), along(e, stubLength(e) + 5), SPACING - 2);
    this.eachNode(exit, 0, (k) => (this.cost[k] += sign * 30));
    if (e.up || e.level) this.eachNode(drop, 0, (k) => (this.cost[k] += sign * 30));
  }

  /** Indices du nœud le plus proche d'un point. */
  private node(p: P2): [number, number] {
    const nearest = (ticks: number[], v: number) => {
      let best = 0;
      for (let i = 1; i < ticks.length; i++) if (Math.abs(ticks[i] - v) < Math.abs(ticks[best] - v)) best = i;
      return best;
    };
    return [nearest(this.xs, p.x), nearest(this.zs, p.z)];
  }

  /**
   * Chemin orthogonal de moindre coût entre deux points (A*, angles pénalisés),
   * en passant à moins de `VIA` de chaque coude imposé, dans l'ordre.
   * `leave` : direction de départ, que le fil ne peut pas prendre à rebours ;
   * `avoid` : direction d'arrivée interdite (retour dans le connecteur).
   */
  private search(a: P2, b: P2, leave: number, avoid: number, via: P2[]): P2[] {
    const { xs, zs, cost, busy } = this;
    const nx = xs.length;
    const [ai, aj] = this.node(a);
    const [bi, bj] = this.node(b);
    // État : nœud × direction, répété pour chaque nombre de coudes déjà franchis.
    const layer = nx * zs.length * 4;
    const n = layer * (via.length + 1);
    const best = new Float32Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const heap = new Heap();
    const h = (i: number, j: number) => Math.abs(xs[i] - xs[bi]) + Math.abs(zs[j] - zs[bj]);
    const start = (aj * nx + ai) * 4 + leave;
    best[start] = 0;
    heap.push(h(ai, aj), start);
    let end = -1;
    while (heap.size) {
      const s = heap.pop();
      if (closed[s]) continue;
      closed[s] = 1;
      const passed = Math.floor(s / layer);
      const c = (s % layer) >> 2;
      const d = s & 3;
      const i = c % nx;
      const j = (c - i) / nx;
      if (i === bi && j === bj && d !== avoid && passed === via.length) {
        end = s;
        break;
      }
      for (const turn of [0, 1, 3]) {
        const nd = (d + turn) % 4;
        const ni = i + DIRS[nd][0];
        const nj = j + DIRS[nd][1];
        if (ni < 0 || nj < 0 || ni >= nx || nj >= zs.length) continue;
        const nc = nj * nx + ni;
        const length = Math.abs(xs[ni] - xs[i]) + Math.abs(zs[nj] - zs[j]);
        // Longer un fil coûte cher (ils se superposeraient) ; le croiser, un peu.
        const beside = busy[nd % 2][nc] * 8;
        const across = busy[1 - (nd % 2)][nc] * 1.5;
        const g = best[s] + length * (1 + cost[nc] + beside + across) + (turn ? TURN : 0);
        const next = via[passed];
        const reached = next && dist(next, { x: xs[ni], z: zs[nj] }) <= VIA;
        const ns = (passed + (reached ? 1 : 0)) * layer + nc * 4 + nd;
        if (g < best[ns]) {
          best[ns] = g;
          prev[ns] = s;
          heap.push(g + h(ni, nj), ns);
        }
      }
    }
    const path: P2[] = [];
    for (let s = end; s >= 0; s = prev[s]) {
      const c = (s % layer) >> 2;
      path.push({ x: xs[c % nx], z: zs[(c - (c % nx)) / nx] });
    }
    return path.reverse();
  }

  /** Trace un fil et le mémorise pour que les suivants l'évitent ou l'enjambent. */
  route(request: WireRequest): Vec3[] {
    const { from, to } = request;
    this.reserve(from, -1);
    this.reserve(to, -1);
    const plan = corners(this.plan(request));
    this.reserve(from, 1);
    this.reserve(to, 1);

    for (let k = 1; k < plan.length; k++) {
      const [a, b] = [plan[k - 1], plan[k]];
      const axis = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 0 : 1;
      this.eachNode(around(a, b, SPACING), 0, (c) => (this.busy[axis][c] = 1));
    }
    const path = resample(bend(this.raise(plan, from, to)), 3);
    for (const p of path) this.stamp(p);
    return path;
  }

  /** Tracé au sol, d'un connecteur à l'autre. */
  private plan({ from, to, via = [] }: WireRequest): P2[] {
    const [a, b] = [along(from, 0), along(to, 0)];
    const [df, dt] = [dirOf(from.out), dirOf(to.out)];
    const [dx, dz] = DIRS[df];
    const ahead = (b.x - a.x) * dx + (b.z - a.z) * dz;
    // Connecteurs face à face et trop proches pour leurs deux sorties : simple décalage.
    if (!via.length && (df + 2) % 4 === dt && ahead > 0 && ahead < stubLength(from) + stubLength(to)) {
      const mid = along(from, ahead / 2);
      return [a, mid, dx ? { x: mid.x, z: b.z } : { x: b.x, z: mid.z }, b];
    }
    const [start, end] = [along(from, stubLength(from)), along(to, stubLength(to))];
    // Un coude collé à un connecteur ou à un composant n'a pas de sens en volume.
    const free = via.filter(
      (p) => dist(p, a) > 50 && dist(p, b) > 50 && !this.obstacles.some((o) => inside(o, p, CLEAR)),
    );
    return [a, ...this.search(start, end, df, dt, free), b];
  }

  private stamp(p: Vec3) {
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${Math.round(p.x / 4) + dx},${Math.round(p.z / 4) + dz}`;
        this.laid.set(key, Math.max(this.laid.get(key) ?? 0, p.y));
      }
  }

  /** Donne sa hauteur au fil : posé sur la table, en pont par-dessus ce qu'il croise. */
  private raise(plan: P2[], from: WireEnd, to: WireEnd): Vec3[] {
    const flat = resample(
      plan.map((p) => ({ ...p, y: 0 })),
      2,
    );
    const s = [0];
    for (let i = 1; i < flat.length; i++) s.push(s[i - 1] + dist(flat[i - 1], flat[i]));
    const total = s[s.length - 1];

    /** Hauteur tenue sur toute la sortie du connecteur, s'il est surélevé. */
    const held = (e: WireEnd) => {
      const y = e.at.y + (e.up ? 6 : 0) + (e.level ?? 0) * LEVEL;
      return y > WIRE_RADIUS + 5 ? y : 0;
    };
    const [startY, endY] = [held(from), held(to)];
    const startLength = Math.min(stubLength(from), total / 2);
    const endLength = Math.min(stubLength(to), total / 2);
    const need = flat.map((p, i) => {
      const [before, after] = [s[i], total - s[i]];
      let y = WIRE_RADIUS;
      if (before <= startLength) y = Math.max(y, startY);
      if (after <= endLength) y = Math.max(y, endY);
      if (before < 6 || after < 6) return y;
      const wire = this.laid.get(`${Math.round(p.x / 4)},${Math.round(p.z / 4)}`);
      if (wire !== undefined) y = Math.max(y, wire + HOP);
      // Au ras de ses propres connecteurs, le fil ignore les encombrements.
      if (before > startLength + 2 && after > endLength + 2)
        for (const o of this.obstacles) if (inside(o, p, WIRE_RADIUS)) y = Math.max(y, o.top + HOP);
      return y;
    });
    // Élargit les ponts, et réunit ceux qui se suivent de trop près.
    const window = (v: number[], reach: number, pick: (...n: number[]) => number) =>
      v.map((_, i) => pick(...v.slice(Math.max(0, i - reach), i + reach + 1)));
    const y = window(window(need, 5, Math.max), 3, Math.min);

    // Raccord aux connecteurs : pente douce si l'écart est faible, marche sinon.
    const join = (i: number, away: number, e: WireEnd) => {
      if (e.up) return;
      if (Math.abs(y[i] - e.at.y) < 4) {
        if (away < 8) y[i] = e.at.y + ((y[i] - e.at.y) * away) / 8;
      } else if (away < 4) y[i] = e.at.y;
    };
    for (let i = 0; i < y.length; i++) {
      join(i, s[i], from);
      join(i, total - s[i], to);
    }
    const out: Vec3[] = from.up ? [{ ...from.at }] : [];
    flat.forEach((p, i) => {
      const last = y[i - 1] ?? y[i];
      if (Math.abs(y[i] - last) > 2) out.push({ x: p.x, y: last, z: p.z });
      out.push({ x: p.x, y: y[i], z: p.z });
    });
    if (to.up) out.push({ ...to.at });
    return out;
  }
}

/** Ne garde que les extrémités et les angles d'un tracé au sol. */
const corners = (pts: P2[]): P2[] => straighten(pts.map((p) => ({ ...p, y: 0 })));

/** Retire les points confondus ou alignés. */
function straighten(pts: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (const p of pts) {
    if (out.length && dist3(out[out.length - 1], p) < 0.01) continue;
    if (out.length >= 2 && cosine(out[out.length - 2], out[out.length - 1], p) > 0.99999) out.pop();
    out.push(p);
  }
  return out;
}

/** Cosinus de l'angle de déviation en `b`. */
function cosine(a: Vec3, b: Vec3, c: Vec3): number {
  const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) + (b.z - a.z) * (c.z - b.z);
  return dot / (dist3(a, b) * dist3(b, c));
}

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

/** Donne aux angles droits le petit rayon de courbure d'une gaine. */
function bend(raw: Vec3[]): Vec3[] {
  const pts = straighten(raw);
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    if (cosine(a, b, c) > 0.8) {
      out.push(b);
      continue;
    }
    const r = Math.min(BEND, dist3(a, b) / 2, dist3(b, c) / 2);
    const p = lerp(b, a, r / dist3(a, b));
    const q = lerp(b, c, r / dist3(b, c));
    for (let k = 0; k <= 5; k++) out.push(lerp(lerp(p, b, k / 5), lerp(b, q, k / 5), k / 5));
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Ajoute des points pour que deux voisins ne soient jamais à plus de `step`. */
function resample(pts: Vec3[], step: number): Vec3[] {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const length = dist3(pts[i - 1], pts[i]);
    if (length < 0.01) continue;
    const n = Math.ceil(length / step);
    for (let k = 1; k <= n; k++) out.push(lerp(pts[i - 1], pts[i], k / n));
  }
  return out;
}
