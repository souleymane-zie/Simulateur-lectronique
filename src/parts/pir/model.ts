import type { PartModel } from '../types';

export const pirModel: PartModel<
  Record<string, never>,
  { motion: boolean },
  void,
  { motion: boolean; powered: boolean }
> = {
  type: 'pir',
  label: 'Détecteur de mouvement PIR',
  category: 'sensor',
  description:
    'Capteur infrarouge passif HC-SR501 : OUT passe à HIGH (3,3 V) quand un mouvement est détecté.',
  width: 60,
  height: 75,
  pins: [
    { name: 'VCC', x: 20, y: 75 },
    { name: 'OUT', x: 30, y: 75 },
    { name: 'GND', x: 40, y: 75 },
  ],
  defaultProps: {},
  defaultInputs: { motion: false },
  inputsSchema: [{ key: 'motion', label: 'Mouvement détecté', type: 'boolean' }],
  stamp(ctx, _p, inputs) {
    ctx.resistor('VCC', 'GND', 20000);
    // Sortie 3,3 V régulée en interne : modélisée par un pont entre VCC et GND.
    ctx.resistor('OUT', inputs.motion ? 'VCC' : 'GND', 200);
  },
  read(ctx, _h, _p, inputs) {
    const powered = ctx.voltage('VCC') - ctx.voltage('GND') > 2.5;
    return { motion: inputs.motion && powered, powered };
  },
};
