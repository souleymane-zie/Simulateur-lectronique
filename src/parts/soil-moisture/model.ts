import type { PartModel } from '../types';

/** Rapport AOUT / VCC d'un capteur capacitif : sec ≈ 0,85, dans l'eau ≈ 0,35. */
export const soilRatio = (moisture: number) => 0.85 - 0.5 * Math.min(1, Math.max(0, moisture / 100));

export const soilMoistureModel: PartModel<
  Record<string, never>,
  { moisture: number },
  void,
  { moisture: number }
> = {
  type: 'soil-moisture',
  label: 'Capteur d’humidité du sol',
  category: 'sensor',
  description: 'Sonde capacitive v1.2 : tension analogique (AOUT) plus BASSE quand le sol est humide.',
  width: 40,
  height: 130,
  pins: [
    { name: 'GND', x: 10, y: 0 },
    { name: 'VCC', x: 20, y: 0 },
    { name: 'AOUT', x: 30, y: 0 },
  ],
  defaultProps: {},
  defaultInputs: { moisture: 40 },
  inputsSchema: [
    { key: 'moisture', label: 'Humidité du sol', type: 'number', min: 0, max: 100, step: 1, unit: '%' },
  ],
  stamp(ctx, _p, inputs) {
    const ratio = soilRatio(inputs.moisture);
    const total = 10000;
    ctx.resistor('VCC', 'AOUT', total * (1 - ratio));
    ctx.resistor('AOUT', 'GND', total * ratio);
  },
  read(_ctx, _h, _p, inputs) {
    return { moisture: inputs.moisture };
  },
};
