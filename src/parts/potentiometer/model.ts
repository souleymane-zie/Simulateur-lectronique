import type { PartModel } from '../types';

export const potentiometerModel: PartModel<
  { resistance: number },
  { position: number },
  void,
  { position: number }
> = {
  type: 'potentiometer',
  label: 'Potentiomètre',
  category: 'input',
  description:
    'Potentiomètre rotatif : GND et VCC aux extrémités, SIG = curseur. Molette ou glissière pour tourner.',
  width: 60,
  height: 70,
  pins: [
    { name: 'GND', x: 15, y: 70 },
    { name: 'SIG', x: 30, y: 70 },
    { name: 'VCC', x: 45, y: 70 },
  ],
  defaultProps: { resistance: 10000 },
  propsSchema: [
    { key: 'resistance', label: 'Résistance totale', type: 'number', min: 100, step: 100, unit: 'Ω' },
  ],
  defaultInputs: { position: 0.5 },
  inputsSchema: [{ key: 'position', label: 'Position', type: 'number', min: 0, max: 1, step: 0.01 }],
  stamp(ctx, props, inputs) {
    const r = Number(props.resistance) || 10000;
    const p = Math.min(1, Math.max(0, inputs.position));
    ctx.resistor('GND', 'SIG', Math.max(0.1, p * r));
    ctx.resistor('SIG', 'VCC', Math.max(0.1, (1 - p) * r));
  },
  read(_ctx, _h, _p, inputs) {
    return { position: inputs.position };
  },
};
