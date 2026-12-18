import type { PartModel } from '../types';

export interface Ds18b20State {
  temperature: number;
  powered: boolean;
}

/**
 * Capteur de température numérique 1-Wire (boîtier TO-92). Simulé au niveau
 * bibliothèque (OneWire + DallasTemperature) : le bus DQ doit être tiré à 3V3
 * par une résistance de 4,7 kΩ, sinon les capteurs ne répondent pas.
 */
export const ds18b20Model: PartModel<Record<string, never>, { temperature: number }, void, Ds18b20State> = {
  type: 'ds18b20',
  label: 'Thermomètre DS18B20',
  category: 'sensor',
  description:
    'Capteur de température numérique 1-Wire (−55 à 125 °C, 9 à 12 bits). Résistance de 4,7 kΩ entre DQ et 3V3. Bibliothèques OneWire + DallasTemperature.',
  width: 30,
  height: 60,
  pins: [
    { name: 'GND', x: 5, y: 60 },
    { name: 'DQ', x: 15, y: 60, label: 'DQ (données 1-Wire)' },
    { name: 'VDD', x: 25, y: 60 },
  ],
  defaultProps: {},
  defaultInputs: { temperature: 22 },
  inputsSchema: [
    { key: 'temperature', label: 'Température', type: 'number', min: -55, max: 125, step: 0.5, unit: '°C' },
  ],
  stamp(ctx) {
    ctx.resistor('VDD', 'GND', 100000);
  },
  read(ctx, _h, _p, inputs) {
    return { temperature: inputs.temperature, powered: ctx.voltage('VDD') - ctx.voltage('GND') >= 3 };
  },
};
