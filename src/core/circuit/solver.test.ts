import { describe, expect, it } from 'vitest';
import { GROUND, solveCircuit } from './solver';

describe('solveCircuit', () => {
  it('résout un pont diviseur', () => {
    // 3.3 V → 10k → nœud 1 → 10k → GND
    const res = solveCircuit(2, [
      { kind: 'S', a: 0, volts: 3.3, ohms: 0.01 },
      { kind: 'R', a: 0, b: 1, ohms: 10000 },
      { kind: 'R', a: 1, b: GROUND, ohms: 10000 },
    ]);
    expect(res.voltages[1]).toBeCloseTo(1.65, 2);
    expect(res.currents[1]).toBeCloseTo(1.65e-4, 6);
  });

  it('calcule le courant dans une LED avec résistance', () => {
    const res = solveCircuit(2, [
      { kind: 'S', a: 0, volts: 3.3, ohms: 0 },
      { kind: 'R', a: 0, b: 1, ohms: 220 },
      { kind: 'D', a: 1, c: GROUND, vf: 1.8, ron: 0 + 1e-3 },
    ]);
    expect(res.diodeOn[2]).toBe(true);
    expect(res.currents[2]).toBeCloseTo(1.5 / 220, 4);
  });

  it('bloque une diode en inverse', () => {
    const res = solveCircuit(1, [
      { kind: 'S', a: 0, volts: 3.3, ohms: 10 },
      { kind: 'D', a: GROUND, c: 0, vf: 1.8, ron: 10 },
    ]);
    expect(res.diodeOn[1]).toBe(false);
    expect(Math.abs(res.currents[1])).toBeLessThan(1e-6);
  });

  it('gère un nœud flottant sans planter', () => {
    const res = solveCircuit(3, [{ kind: 'R', a: 0, b: 1, ohms: 100 }]);
    expect(Number.isFinite(res.voltages[2])).toBe(true);
  });
});
