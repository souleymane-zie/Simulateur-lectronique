import type { PartModel } from '../types';

export const resistorModel: PartModel<{ resistance: number }> = {
  type: 'resistor',
  label: 'Résistance',
  category: 'passive',
  description: 'Résistance (Ω). 220 Ω est un bon choix pour une LED en 3,3 V.',
  width: 80,
  height: 20,
  pins: [
    { name: '1', x: 0, y: 10 },
    { name: '2', x: 80, y: 10 },
  ],
  defaultProps: { resistance: 220 },
  propsSchema: [{ key: 'resistance', label: 'Résistance', type: 'number', min: 1, step: 1, unit: 'Ω' }],
  stamp(ctx, props) {
    ctx.resistor('1', '2', Number(props.resistance) || 1);
  },
};
