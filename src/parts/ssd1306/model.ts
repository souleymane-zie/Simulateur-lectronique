import type { PartModel } from '../types';

export interface Ssd1306State {
  /** Image compactée (1 bit/pixel, ligne par ligne) — publiée par Adafruit_SSD1306.display(). */
  frame?: Uint8Array;
  size: [number, number];
  inverted: boolean;
  powered: boolean;
}

export const ssd1306Model: PartModel<{ address: string }, Record<string, never>, void, Ssd1306State> = {
  type: 'ssd1306',
  label: 'Écran OLED SSD1306',
  category: 'output',
  description:
    'Écran OLED 0,96" 128×64 monochrome, I2C (SDA → GPIO21, SCL → GPIO22). Bibliothèque Adafruit_SSD1306.',
  width: 110,
  height: 85,
  pins: [
    { name: 'GND', x: 32, y: 0 },
    { name: 'VCC', x: 47, y: 0 },
    { name: 'SCL', x: 62, y: 0 },
    { name: 'SDA', x: 77, y: 0 },
  ],
  defaultProps: { address: '0x3C' },
  propsSchema: [
    {
      key: 'address',
      label: 'Adresse I2C',
      type: 'select',
      options: [
        { value: '0x3C', label: '0x3C' },
        { value: '0x3D', label: '0x3D' },
      ],
    },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 20000);
  },
  read(ctx, _h, _p, _i, memory) {
    return {
      frame: memory.frame,
      size: memory.size ?? [128, 64],
      inverted: !!memory.inverted,
      powered: ctx.voltage('VCC') - ctx.voltage('GND') > 2.5,
    };
  },
};
