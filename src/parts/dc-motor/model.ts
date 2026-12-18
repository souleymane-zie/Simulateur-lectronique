import type { PartModel, PinSignal } from '../types';

export interface DcMotorState {
  /** Vitesse en tr/min, signée (négatif = sens inverse). */
  rpm: number;
  powered: boolean;
}

/** Commande effective (0..1) d'une entrée : rapport cyclique PWM ou niveau logique. */
function drive(signal: PinSignal | undefined, volts: number) {
  if (signal) return signal.frequency > 0 ? signal.duty : signal.duty ? 1 : 0;
  return volts > 1.65 ? 1 : 0;
}

/**
 * Moteur DC avec son pont en H (type L9110S) : IA/IB fixent le sens, un PWM sur
 * l'une des deux règle la vitesse.
 */
export const dcMotorModel: PartModel<{ maxRpm: number }, Record<string, never>, void, DcMotorState> = {
  type: 'dc-motor',
  label: 'Moteur DC + pont en H',
  category: 'output',
  description:
    'Moteur à courant continu piloté par un pont en H (L9110S). IA=PWM, IB=LOW : avant ; IA=LOW, IB=PWM : arrière.',
  width: 130,
  height: 70,
  pins: [
    { name: 'VCC', x: 0, y: 15 },
    { name: 'GND', x: 0, y: 28 },
    { name: 'IA', x: 0, y: 41 },
    { name: 'IB', x: 0, y: 54 },
  ],
  defaultProps: { maxRpm: 200 },
  propsSchema: [
    { key: 'maxRpm', label: 'Vitesse max', type: 'number', min: 10, max: 2000, step: 10, unit: 'tr/min' },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 50);
    ctx.resistor('IA', 'GND', 20000);
    ctx.resistor('IB', 'GND', 20000);
  },
  read(ctx, _h, props) {
    const powered = ctx.voltage('VCC') - ctx.voltage('GND') > 2.5;
    const a = drive(ctx.signal('IA'), ctx.voltage('IA'));
    const b = drive(ctx.signal('IB'), ctx.voltage('IB'));
    const rpm = powered ? (a - b) * Number(props.maxRpm) : 0;
    return { rpm: Math.round(rpm * 10) / 10, powered };
  },
};
