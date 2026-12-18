import type { PartModel } from '../types';

export interface Bmp280Inputs {
  temperature: number;
  /** hPa */
  pressure: number;
}

export const bmp280Model: PartModel<
  { address: string },
  Bmp280Inputs,
  void,
  Bmp280Inputs & { powered: boolean }
> = {
  type: 'bmp280',
  label: 'Baromètre BMP280',
  category: 'sensor',
  description: 'Capteur de pression atmosphérique et de température I2C. Bibliothèque Adafruit_BMP280.',
  width: 60,
  height: 55,
  pins: [
    { name: 'VCC', x: 15, y: 55 },
    { name: 'GND', x: 25, y: 55 },
    { name: 'SCL', x: 35, y: 55 },
    { name: 'SDA', x: 45, y: 55 },
  ],
  defaultProps: { address: '0x76' },
  propsSchema: [
    {
      key: 'address',
      label: 'Adresse I2C',
      type: 'select',
      options: [
        { value: '0x76', label: '0x76' },
        { value: '0x77', label: '0x77' },
      ],
    },
  ],
  defaultInputs: { temperature: 22, pressure: 1013 },
  inputsSchema: [
    { key: 'temperature', label: 'Température', type: 'number', min: -40, max: 85, step: 0.1, unit: '°C' },
    { key: 'pressure', label: 'Pression', type: 'number', min: 300, max: 1100, step: 0.5, unit: 'hPa' },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 50000);
  },
  read(ctx, _h, _p, inputs) {
    return { ...inputs, powered: ctx.voltage('VCC') - ctx.voltage('GND') > 2.5 };
  },
};
