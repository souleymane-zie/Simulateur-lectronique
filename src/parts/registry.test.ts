import { describe, expect, it } from 'vitest';
import { partModels } from './models';
import { partViews } from './views';

describe('registre des composants', () => {
  it('chaque modèle a une vue et inversement', () => {
    expect(Object.keys(partViews).sort()).toEqual(Object.keys(partModels).sort());
  });

  for (const model of Object.values(partModels)) {
    it(`${model.type} : définition cohérente`, () => {
      const names = model.pins.map((p) => p.name);
      expect(new Set(names).size, 'noms de broches uniques').toBe(names.length);
      for (const pin of model.pins) {
        expect(pin.x).toBeGreaterThanOrEqual(0);
        expect(pin.x).toBeLessThanOrEqual(model.width);
        expect(pin.y).toBeGreaterThanOrEqual(0);
        expect(pin.y).toBeLessThanOrEqual(model.height);
      }
      for (const group of model.internalConnections ?? []) for (const n of group) expect(names).toContain(n);
      for (const f of model.propsSchema ?? []) expect(model.defaultProps).toHaveProperty(f.key);
      for (const f of model.inputsSchema ?? []) expect(model.defaultInputs).toHaveProperty(f.key);
    });
  }
});
