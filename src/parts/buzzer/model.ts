import type { PartModel } from '../types';

export interface BuzzerState {
  /** Fréquence jouée en Hz (0 = silence). */
  frequency: number;
}

export const buzzerModel: PartModel<Record<string, never>, Record<string, never>, void, BuzzerState> = {
  type: 'buzzer',
  label: 'Buzzer passif',
  category: 'output',
  description: 'Buzzer piézo passif : joue la fréquence du signal reçu (tone(), PWM). Broche − à la masse.',
  width: 50,
  height: 70,
  pins: [
    { name: '+', x: 30, y: 70 },
    { name: '-', x: 20, y: 70 },
  ],
  defaultProps: {},
  stamp(ctx) {
    ctx.resistor('+', '-', 1000);
  },
  read(ctx) {
    const sig = ctx.signal('+');
    const powered = Math.abs(ctx.voltage('-')) < 0.5;
    if (!sig || !powered || sig.frequency < 20 || sig.duty <= 0 || sig.duty >= 1) return { frequency: 0 };
    return { frequency: sig.frequency };
  },
};
