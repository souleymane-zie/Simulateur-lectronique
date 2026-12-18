import type { PartModel } from '../types';

/** Largeurs d'impulsion (µs) correspondant à 0° et 180° — identiques à la bibliothèque Servo du runtime. */
export const SERVO_MIN_US = 544;
export const SERVO_MAX_US = 2400;

export interface ServoState {
  angle: number;
  powered: boolean;
}

export const servoModel: PartModel<Record<string, never>, Record<string, never>, void, ServoState> = {
  type: 'servo',
  label: 'Servomoteur',
  category: 'output',
  description: 'Servomoteur 180° (type SG90). Signal PWM 50 Hz, alimentation 5 V conseillée (VIN).',
  width: 110,
  height: 60,
  pins: [
    { name: 'GND', x: 0, y: 20 },
    { name: 'V+', x: 0, y: 30 },
    { name: 'PWM', x: 0, y: 40 },
  ],
  defaultProps: {},
  stamp(ctx) {
    ctx.resistor('V+', 'GND', 500);
  },
  read(ctx, _h, _p, _i, memory) {
    const powered = ctx.voltage('V+') - ctx.voltage('GND') > 3;
    const sig = ctx.signal('PWM');
    if (powered && sig && sig.frequency >= 40 && sig.frequency <= 400 && sig.duty > 0) {
      const pulseUs = (sig.duty / sig.frequency) * 1e6;
      const angle = ((pulseUs - SERVO_MIN_US) / (SERVO_MAX_US - SERVO_MIN_US)) * 180;
      memory.angle = Math.max(0, Math.min(180, angle));
    }
    return { angle: memory.angle ?? 90, powered };
  },
};
