import type { PartModel } from '../types';

export interface Mpu6050Inputs {
  /** Roulis (rotation autour de X), en degrés. */
  roll: number;
  /** Tangage (rotation autour de Y), en degrés. */
  pitch: number;
  /** Vitesses angulaires, en °/s. */
  gx: number;
  gy: number;
  gz: number;
  temperature: number;
}

export interface Mpu6050State extends Mpu6050Inputs {
  powered: boolean;
  address: number;
}

/** Module GY-521 : accéléromètre + gyroscope 3 axes MPU6050 (I2C). AD0 choisit l'adresse. */
export const mpu6050Model: PartModel<Record<string, never>, Mpu6050Inputs, void, Mpu6050State> = {
  type: 'mpu6050',
  label: 'Accéléromètre MPU6050',
  category: 'sensor',
  description:
    'Accéléromètre et gyroscope 3 axes (module GY-521), I2C : 0x68, ou 0x69 si AD0 est relié à 3V3. Bibliothèque Adafruit_MPU6050.',
  width: 90,
  height: 55,
  pins: [
    { name: 'VCC', x: 10, y: 55 },
    { name: 'GND', x: 20, y: 55 },
    { name: 'SCL', x: 30, y: 55 },
    { name: 'SDA', x: 40, y: 55 },
    { name: 'XDA', x: 50, y: 55, label: 'XDA (I2C auxiliaire)' },
    { name: 'XCL', x: 60, y: 55, label: 'XCL (I2C auxiliaire)' },
    { name: 'AD0', x: 70, y: 55, label: 'AD0 (adresse : bas 0x68, haut 0x69)' },
    { name: 'INT', x: 80, y: 55 },
  ],
  defaultProps: {},
  defaultInputs: { roll: 0, pitch: 0, gx: 0, gy: 0, gz: 0, temperature: 24 },
  inputsSchema: [
    { key: 'roll', label: 'Roulis (X)', type: 'number', min: -180, max: 180, step: 1, unit: '°' },
    { key: 'pitch', label: 'Tangage (Y)', type: 'number', min: -90, max: 90, step: 1, unit: '°' },
    { key: 'gx', label: 'Rotation X', type: 'number', min: -500, max: 500, step: 5, unit: '°/s' },
    { key: 'gy', label: 'Rotation Y', type: 'number', min: -500, max: 500, step: 5, unit: '°/s' },
    { key: 'gz', label: 'Rotation Z', type: 'number', min: -500, max: 500, step: 5, unit: '°/s' },
    { key: 'temperature', label: 'Température', type: 'number', min: -40, max: 85, step: 0.5, unit: '°C' },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 50000);
    // Résistance de rappel de AD0 sur la carte GY-521.
    ctx.resistor('AD0', 'GND', 4700);
  },
  read(ctx, _h, _p, inputs) {
    return {
      ...inputs,
      powered: ctx.voltage('VCC') - ctx.voltage('GND') > 2.5,
      address: ctx.voltage('AD0') > 1.65 ? 0x69 : 0x68,
    };
  },
};
