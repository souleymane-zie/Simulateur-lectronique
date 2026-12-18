import type { PartModel } from '../types';

export interface Dht22Inputs {
  temperature: number;
  humidity: number;
}

/**
 * Capteur de température/humidité. Le protocole 1-fil n'est pas simulé bit à bit :
 * la classe `DHT` du runtime interroge directement le composant relié à la broche
 * (voir core/mcu/arduino/runtime.ts → findPeripheral).
 */
export const dht22Model: PartModel<
  Record<string, never>,
  Dht22Inputs,
  void,
  Dht22Inputs & { powered: boolean }
> = {
  type: 'dht22',
  label: 'DHT22',
  category: 'sensor',
  description:
    'Capteur de température et d’humidité (bibliothèque DHT). Broches : VCC, SDA (données), NC, GND.',
  width: 60,
  height: 90,
  pins: [
    { name: 'VCC', x: 15, y: 90 },
    { name: 'SDA', x: 25, y: 90 },
    { name: 'NC', x: 35, y: 90 },
    { name: 'GND', x: 45, y: 90 },
  ],
  defaultProps: {},
  defaultInputs: { temperature: 24, humidity: 40 },
  inputsSchema: [
    { key: 'temperature', label: 'Température', type: 'number', min: -40, max: 80, step: 0.1, unit: '°C' },
    { key: 'humidity', label: 'Humidité', type: 'number', min: 0, max: 100, step: 0.1, unit: '%' },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 100000);
  },
  read(ctx, _h, _p, inputs) {
    return { ...inputs, powered: ctx.voltage('VCC') - ctx.voltage('GND') > 3 };
  },
};
