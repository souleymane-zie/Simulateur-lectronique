import { describe, expect, it } from 'vitest';
import { partModels } from '../../parts/models';
import { sensorLabel } from './sensorLabel';

const label = (type: string, inputs = {}, state: unknown = { powered: true }, running = true) =>
  sensorLabel(partModels[type], { props: {}, inputs, state, running });

describe('étiquettes des capteurs en 3D', () => {
  const sensors = Object.values(partModels).filter((m) => m.category === 'sensor');

  it.each(sensors.map((m) => m.type))('« %s » a une étiquette lisible', (type) => {
    const text = label(type)!.text;
    expect(text).toMatch(/\S/);
    expect(text).not.toMatch(/NaN|undefined/);
    expect(text.length).toBeLessThan(28);
  });

  it('affiche valeurs, unités et précision du schéma', () => {
    expect(label('dht22', { temperature: -3.25, humidity: 55 })!.text).toBe('-3.3 °C · 55.0 %');
    expect(label('hc-sr04', { distance: 42 })!.text).toBe('42 cm');
    expect(label('mpu6050', { roll: 30, pitch: -10 })!.text).toBe('X 30° · Y -10°');
  });

  it('signale une détection et un capteur non alimenté', () => {
    expect(label('pir', { motion: true }, { powered: true, motion: true })).toEqual({
      text: 'Mouvement',
      tone: 'active',
    });
    expect(label('dht22', {}, { powered: false })).toEqual({ text: 'Non alimenté', tone: 'warn' });
  });

  it("n'affiche rien à l'arrêt ni sur les autres composants", () => {
    expect(label('dht22', {}, undefined, false)).toBeNull();
    expect(label('led')).toBeNull();
  });
});
