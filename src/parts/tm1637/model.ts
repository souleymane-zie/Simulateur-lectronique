import type { PartModel } from '../types';

export interface Tm1637State {
  /** 4 octets de segments (bit 0 = A … bit 6 = G, bit 7 = deux-points). */
  segments: number[];
  brightness: number;
  on: boolean;
  powered: boolean;
}

export const tm1637Model: PartModel<{ color: string }, Record<string, never>, void, Tm1637State> = {
  type: 'tm1637',
  label: 'Afficheur 4 chiffres TM1637',
  category: 'output',
  description:
    'Afficheur 7 segments 4 chiffres avec deux-points (horloge). 2 fils : CLK et DIO. Bibliothèque TM1637Display.',
  width: 130,
  height: 55,
  pins: [
    { name: 'CLK', x: 130, y: 12 },
    { name: 'DIO', x: 130, y: 22 },
    { name: 'VCC', x: 130, y: 32 },
    { name: 'GND', x: 130, y: 42 },
  ],
  defaultProps: { color: 'red' },
  propsSchema: [
    {
      key: 'color',
      label: 'Couleur',
      type: 'select',
      options: ['red', 'green', 'blue', 'white'].map((c) => ({ value: c, label: c })),
    },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 10000);
  },
  read(ctx, _h, _p, _i, memory) {
    const powered = ctx.voltage('VCC') - ctx.voltage('GND') > 2.5;
    return {
      segments: powered ? (memory.segments ?? [0, 0, 0, 0]) : [0, 0, 0, 0],
      brightness: memory.brightness ?? 7,
      on: memory.on ?? true,
      powered,
    };
  },
};
