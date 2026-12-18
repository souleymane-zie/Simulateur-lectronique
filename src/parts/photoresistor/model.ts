import type { PartModel } from '../types';

/** Résistance d'une LDR type GL5528 en fonction de l'éclairement (lux). */
export function ldrResistance(lux: number): number {
  const r10 = 15000;
  const gamma = 0.7;
  return Math.min(1e6, r10 * Math.pow(Math.max(lux, 0.01) / 10, -gamma));
}

export const photoresistorModel: PartModel<Record<string, never>, { lux: number }, void, { lux: number }> = {
  type: 'photoresistor',
  label: 'Photorésistance (LDR)',
  category: 'sensor',
  description:
    'Résistance variable selon la lumière. À utiliser en pont diviseur avec une résistance de 10 kΩ.',
  width: 40,
  height: 60,
  pins: [
    { name: '1', x: 15, y: 60 },
    { name: '2', x: 25, y: 60 },
  ],
  defaultProps: {},
  defaultInputs: { lux: 300 },
  inputsSchema: [
    { key: 'lux', label: 'Éclairement', type: 'number', min: 0, max: 2000, step: 1, unit: 'lux' },
  ],
  stamp(ctx, _p, inputs) {
    ctx.resistor('1', '2', ldrResistance(inputs.lux));
  },
  read(_ctx, _h, _p, inputs) {
    return { lux: inputs.lux };
  },
};
