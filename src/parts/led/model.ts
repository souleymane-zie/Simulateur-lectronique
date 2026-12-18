import type { PartModel } from '../types';

export const LED_COLORS = {
  red: { vf: 1.8, hex: '#ff2020' },
  orange: { vf: 2.0, hex: '#ff8a00' },
  yellow: { vf: 2.0, hex: '#ffe020' },
  green: { vf: 2.2, hex: '#20e040' },
  blue: { vf: 2.8, hex: '#2070ff' },
  white: { vf: 2.9, hex: '#ffffff' },
} as const;
export type LedColor = keyof typeof LED_COLORS;

/** Courant au-delà duquel on signale une surintensité (LED 5 mm standard : 20 mA nominal). */
export const LED_MAX_CURRENT = 0.025;

/** Luminosité perçue (0..1) en fonction du courant. */
export function ledBrightness(amps: number): number {
  if (amps < 5e-5) return 0;
  return Math.min(1, Math.sqrt(amps / 0.008));
}

export interface LedState {
  brightness: number;
  current: number;
  overcurrent: boolean;
}

export const ledModel: PartModel<{ color: LedColor }, Record<string, never>, number, LedState> = {
  type: 'led',
  label: 'LED',
  category: 'output',
  description:
    'Diode électroluminescente 5 mm. Anode (A, patte longue) vers le +, cathode (C) vers la masse.',
  width: 40,
  height: 70,
  pins: [
    { name: 'A', x: 25, y: 70, label: 'Anode (+)' },
    { name: 'C', x: 15, y: 70, label: 'Cathode (−)' },
  ],
  defaultProps: { color: 'red' },
  propsSchema: [
    {
      key: 'color',
      label: 'Couleur',
      type: 'select',
      options: Object.keys(LED_COLORS).map((c) => ({ value: c, label: c })),
    },
  ],
  stamp(ctx, props) {
    const vf = LED_COLORS[props.color]?.vf ?? 2;
    return ctx.diode('A', 'C', vf, 15);
  },
  read(ctx, diode) {
    const current = ctx.current(diode);
    return { brightness: ledBrightness(current), current, overcurrent: current > LED_MAX_CURRENT };
  },
};
