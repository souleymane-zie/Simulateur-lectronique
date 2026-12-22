import { describe, expect, it } from 'vitest';
import { WIRE_RADIUS, WireRouter, type Obstacle, type Vec3, type WireEnd } from './wiring3d';

const end = (x: number, z: number, ox: number, oz: number): WireEnd => ({
  at: { x, y: 5, z },
  out: { x: ox, z: oz },
  up: false,
});

const minGap = (a: Vec3[], b: Vec3[]) =>
  Math.min(...a.flatMap((p) => b.map((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z))));

describe('tracé des fils 3D', () => {
  it('contourne un composant placé entre les deux broches', () => {
    const box: Obstacle = { minX: 80, maxX: 160, minZ: -50, maxZ: 50, top: 60 };
    const from = end(0, 0, 1, 0);
    const to = end(240, 0, -1, 0);
    const path = new WireRouter([box], [{ from, to }]).route({ from, to });
    expect(path[0]).toEqual(from.at);
    expect(path[path.length - 1]).toMatchObject({ x: 240, z: 0 });
    for (const p of path)
      expect(p.x > box.minX && p.x < box.maxX && p.z > box.minZ && p.z < box.maxZ).toBe(false);
  });

  it('enjambe un fil déjà posé au lieu de le traverser', () => {
    const a = { from: end(0, 0, 1, 0), to: end(240, 0, -1, 0) };
    const b = { from: end(120, -120, 0, 1), to: end(120, 120, 0, -1) };
    const router = new WireRouter([], [a, b]);
    const first = router.route(a);
    const second = router.route(b);
    expect(Math.max(...second.map((p) => p.y))).toBeGreaterThan(WIRE_RADIUS * 3);
    expect(minGap(first, second)).toBeGreaterThan(WIRE_RADIUS * 1.8);
  });

  it('ne fait pas de virage en épingle et reste au-dessus de la table', () => {
    const from = end(0, 0, -1, 0); // sort à l'opposé de sa destination
    const to = end(200, 40, 0, 1);
    const path = new WireRouter([], [{ from, to }]).route({ from, to });
    for (let i = 1; i < path.length - 1; i++) {
      const [a, b, c] = [path[i - 1], path[i], path[i + 1]];
      const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) + (b.z - a.z) * (c.z - b.z);
      expect(dot).toBeGreaterThan(0);
      expect(b.y).toBeGreaterThanOrEqual(WIRE_RADIUS - 0.01);
    }
  });

  it('trace des segments droits, parallèles aux axes, reliés par des angles droits', () => {
    const flat = (e: WireEnd): WireEnd => ({ ...e, at: { ...e.at, y: WIRE_RADIUS } });
    const from = flat(end(3, 7, 1, 0));
    const to = flat(end(211, 148, 0, -1));
    const path = new WireRouter([], [{ from, to }]).route({ from, to });
    const oblique = path.slice(1).filter((p, i) => {
      const d = [p.x - path[i].x, p.y - path[i].y, p.z - path[i].z].map(Math.abs).sort((a, b) => a - b);
      return d[1] > 0.5;
    });
    // Un seul angle : seuls les quelques points de son arrondi sont obliques.
    expect(oblique.length).toBeLessThanOrEqual(5);
  });

  it('écarte deux fils parallèles et deux fils partageant une broche', () => {
    const a = { from: end(0, 0, 1, 0), to: end(200, 100, -1, 0) };
    const b = { from: end(0, 10, 1, 0), to: end(200, 110, -1, 0) };
    const c = { from: { ...end(0, 0, 1, 0), level: 1 }, to: end(200, 60, -1, 0) };
    const router = new WireRouter([], [a, b, c]);
    const [pa, pb, pc] = [router.route(a), router.route(b), router.route(c)];
    expect(minGap(pa, pb)).toBeGreaterThan(WIRE_RADIUS * 1.8);
    expect(minGap(pa.slice(4), pc.slice(4))).toBeGreaterThan(WIRE_RADIUS * 1.8);
  });

  it('relie sans détour deux connecteurs presque bout à bout', () => {
    const from = end(0, 0, 1, 0);
    const to = end(14, 4, -1, 0);
    const path = new WireRouter([], [{ from, to }]).route({ from, to });
    for (const p of path) expect(p.x >= -0.01 && p.x <= 14.01).toBe(true);
  });

  it('passe au voisinage des coudes définis dans le plan 2D', () => {
    const from = end(0, 0, 1, 0);
    const to = end(200, 0, -1, 0);
    const via = [{ x: 100, z: 100 }];
    const path = new WireRouter([], [{ from, to, via }]).route({ from, to, via });
    expect(Math.min(...path.map((p) => Math.hypot(p.x - 100, p.z - 100)))).toBeLessThan(22);
  });
});
