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
    const path = new WireRouter([box], [from.at, to.at]).route({ from, to });
    expect(path[0]).toEqual(from.at);
    expect(path[path.length - 1]).toMatchObject({ x: 240, z: 0 });
    for (const p of path)
      expect(p.x > box.minX && p.x < box.maxX && p.z > box.minZ && p.z < box.maxZ).toBe(false);
  });

  it('enjambe un fil déjà posé au lieu de le traverser', () => {
    const a = { from: end(0, 0, 1, 0), to: end(240, 0, -1, 0) };
    const b = { from: end(120, -120, 0, 1), to: end(120, 120, 0, -1) };
    const router = new WireRouter([], [a.from.at, a.to.at, b.from.at, b.to.at]);
    const first = router.route(a);
    const second = router.route(b);
    expect(Math.max(...second.map((p) => p.y))).toBeGreaterThan(WIRE_RADIUS * 3);
    expect(minGap(first, second)).toBeGreaterThan(WIRE_RADIUS * 1.8);
  });

  it('ne fait pas de virage en épingle et reste au-dessus de la table', () => {
    const from = end(0, 0, -1, 0); // sort à l'opposé de sa destination
    const to = end(200, 40, 0, 1);
    const path = new WireRouter([], [from.at, to.at]).route({ from, to });
    for (let i = 1; i < path.length - 1; i++) {
      const [a, b, c] = [path[i - 1], path[i], path[i + 1]];
      const u = [b.x - a.x, b.z - a.z];
      const v = [c.x - b.x, c.z - b.z];
      const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
      expect(cos).toBeGreaterThan(0);
      expect(b.y).toBeGreaterThanOrEqual(WIRE_RADIUS - 0.01);
    }
  });

  it('relie sans détour deux connecteurs presque bout à bout', () => {
    const from = end(0, 0, 1, 0);
    const to = end(14, 4, -1, 0);
    const path = new WireRouter([], [from.at, to.at]).route({ from, to });
    for (const p of path) expect(p.x >= -0.01 && p.x <= 14.01).toBe(true);
  });

  it('passe au voisinage des coudes définis dans le plan 2D', () => {
    const from = end(0, 0, 1, 0);
    const to = end(200, 0, -1, 0);
    const via = [{ x: 100, z: 100 }];
    const path = new WireRouter([], [from.at, to.at, ...via]).route({ from, to, via });
    expect(Math.min(...path.map((p) => Math.hypot(p.x - 100, p.z - 100)))).toBeLessThan(30);
  });
});
