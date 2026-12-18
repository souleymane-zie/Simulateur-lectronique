import type { PartModel } from '../types';

/**
 * Capteur ultrason. Le runtime simule l'écho : `pulseIn(ECHO, HIGH)` renvoie la
 * durée correspondant à `distance` (aller-retour à 343 m/s).
 */
export const hcSr04Model: PartModel<
  Record<string, never>,
  { distance: number },
  void,
  { distance: number }
> = {
  type: 'hc-sr04',
  label: 'Capteur ultrason HC-SR04',
  category: 'sensor',
  description:
    'Mesure de distance 2–400 cm. TRIG : impulsion de 10 µs, ECHO : durée lue avec pulseIn(). Alimentation 5 V (VIN).',
  width: 120,
  height: 65,
  pins: [
    { name: 'VCC', x: 45, y: 65 },
    { name: 'TRIG', x: 55, y: 65 },
    { name: 'ECHO', x: 65, y: 65 },
    { name: 'GND', x: 75, y: 65 },
  ],
  defaultProps: {},
  defaultInputs: { distance: 100 },
  inputsSchema: [
    { key: 'distance', label: 'Distance', type: 'number', min: 2, max: 400, step: 1, unit: 'cm' },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 10000);
    ctx.resistor('ECHO', 'GND', 1e6);
  },
  read(_ctx, _h, _p, inputs) {
    return { distance: inputs.distance };
  },
};
