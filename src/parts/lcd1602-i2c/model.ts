import type { PartModel } from '../types';

export interface LcdState {
  lines: string[];
  backlight: boolean;
  on: boolean;
  powered: boolean;
}

export const lcd1602Model: PartModel<{ address: string }, Record<string, never>, void, LcdState> = {
  type: 'lcd1602-i2c',
  label: 'Écran LCD 16×2 (I2C)',
  category: 'output',
  description:
    'Écran LCD 16 caractères × 2 lignes avec adaptateur I2C. Bibliothèque LiquidCrystal_I2C. Alimentation 5 V (VIN).',
  width: 220,
  height: 80,
  pins: [
    { name: 'GND', x: 0, y: 25 },
    { name: 'VCC', x: 0, y: 35 },
    { name: 'SDA', x: 0, y: 45 },
    { name: 'SCL', x: 0, y: 55 },
  ],
  defaultProps: { address: '0x27' },
  propsSchema: [
    {
      key: 'address',
      label: 'Adresse I2C',
      type: 'select',
      options: [
        { value: '0x27', label: '0x27' },
        { value: '0x3F', label: '0x3F' },
      ],
    },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 5000);
  },
  read(ctx, _h, _p, _i, memory) {
    return {
      lines: memory.lines ?? ['', ''],
      backlight: !!memory.backlight,
      on: memory.on ?? true,
      powered: ctx.voltage('VCC') - ctx.voltage('GND') > 2.5,
    };
  },
};
