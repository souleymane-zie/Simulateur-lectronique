import { describe, expect, it } from 'vitest';
import { partModels } from '../../parts/models';
import { has3dModel } from './parts3d';

describe('modèles 3D', () => {
  const sensors = Object.values(partModels).filter((m) => m.category === 'sensor');

  it.each(sensors.map((m) => m.type))('le capteur « %s » a un modèle 3D dédié', (type) => {
    expect(has3dModel(type)).toBe(true);
  });
});
