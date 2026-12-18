import { LED_MAX_CURRENT, ledBrightness } from '../led/model';
import type { PartModel } from '../types';

const CHANNELS = [
  { pin: 'R', vf: 1.8 },
  { pin: 'G', vf: 2.2 },
  { pin: 'B', vf: 2.8 },
] as const;

export interface RgbLedState {
  r: number;
  g: number;
  b: number;
  overcurrent: boolean;
}

export const rgbLedModel: PartModel<
  { common: 'cathode' | 'anode' },
  Record<string, never>,
  number[],
  RgbLedState
> = {
  type: 'rgb-led',
  label: 'LED RVB',
  category: 'output',
  description: 'LED tricolore à cathode commune (COM à la masse) ou anode commune (COM au +).',
  width: 50,
  height: 80,
  pins: [
    { name: 'R', x: 10, y: 80, label: 'Rouge' },
    { name: 'COM', x: 20, y: 80, label: 'Commune' },
    { name: 'G', x: 30, y: 80, label: 'Vert' },
    { name: 'B', x: 40, y: 80, label: 'Bleu' },
  ],
  defaultProps: { common: 'cathode' },
  propsSchema: [
    {
      key: 'common',
      label: 'Broche commune',
      type: 'select',
      options: [
        { value: 'cathode', label: 'Cathode commune' },
        { value: 'anode', label: 'Anode commune' },
      ],
    },
  ],
  stamp(ctx, props) {
    return CHANNELS.map(({ pin, vf }) =>
      props.common === 'anode' ? ctx.diode('COM', pin, vf, 15) : ctx.diode(pin, 'COM', vf, 15),
    );
  },
  read(ctx, diodes) {
    const currents = diodes.map((d) => ctx.current(d));
    const [r, g, b] = currents.map(ledBrightness);
    return { r, g, b, overcurrent: currents.some((c) => c > LED_MAX_CURRENT) };
  },
};
