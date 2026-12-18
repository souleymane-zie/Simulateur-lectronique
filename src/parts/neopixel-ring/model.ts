import type { PartModel } from '../types';

export interface NeoPixelState {
  /** Couleurs 0xRRGGBB après luminosité, publiées par Adafruit_NeoPixel.show(). */
  pixels: number[];
}

export const neopixelRingModel: PartModel<{ count: string }, Record<string, never>, void, NeoPixelState> = {
  type: 'neopixel-ring',
  label: 'Anneau NeoPixel (WS2812)',
  category: 'output',
  description:
    'Anneau de LEDs RVB adressables WS2812B. Bibliothèque Adafruit_NeoPixel. Alimentation 5 V conseillée.',
  width: 110,
  height: 120,
  pins: [
    { name: 'DIN', x: 40, y: 120 },
    { name: 'VCC', x: 55, y: 120 },
    { name: 'GND', x: 70, y: 120 },
  ],
  defaultProps: { count: '12' },
  propsSchema: [
    {
      key: 'count',
      label: 'Nombre de LEDs',
      type: 'select',
      options: ['8', '12', '16', '24'].map((c) => ({ value: c, label: c })),
    },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 5000);
  },
  read(ctx, _h, _p, _i, memory) {
    const powered = ctx.voltage('VCC') - ctx.voltage('GND') > 2.5;
    return { pixels: powered ? (memory.pixels ?? []) : [] };
  },
};
