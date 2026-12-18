import type { PartModel } from '../types';

/** Rapport AOUT / VCC en fonction de la concentration (ppm) — courbe simplifiée. */
export const mq2Ratio = (ppm: number) => Math.min(0.95, 0.08 + 0.87 * Math.sqrt(Math.max(0, ppm) / 10000));

export interface Mq2State {
  ppm: number;
  alarm: boolean;
  powered: boolean;
}

export const mq2Model: PartModel<{ threshold: number }, { ppm: number }, void, Mq2State> = {
  type: 'mq2',
  label: 'Capteur de gaz MQ-2',
  category: 'sensor',
  description:
    'Gaz inflammables / fumée. AOUT : tension croissante avec la concentration. DOUT : LOW au-dessus du seuil (LED rouge).',
  width: 70,
  height: 85,
  pins: [
    { name: 'VCC', x: 20, y: 85 },
    { name: 'GND', x: 30, y: 85 },
    { name: 'DOUT', x: 40, y: 85 },
    { name: 'AOUT', x: 50, y: 85 },
  ],
  defaultProps: { threshold: 1000 },
  propsSchema: [
    { key: 'threshold', label: 'Seuil de DOUT', type: 'number', min: 100, step: 100, unit: 'ppm' },
  ],
  defaultInputs: { ppm: 200 },
  inputsSchema: [
    { key: 'ppm', label: 'Concentration', type: 'number', min: 0, max: 10000, step: 10, unit: 'ppm' },
  ],
  stamp(ctx, props, inputs) {
    const ratio = mq2Ratio(inputs.ppm);
    ctx.resistor('VCC', 'AOUT', 10000 * (1 - ratio));
    ctx.resistor('AOUT', 'GND', 10000 * ratio);
    // Comparateur du module : sortie active à l'état bas.
    ctx.resistor('DOUT', inputs.ppm >= Number(props.threshold) ? 'GND' : 'VCC', 200);
  },
  read(ctx, _h, props, inputs) {
    const powered = ctx.voltage('VCC') - ctx.voltage('GND') > 2.5;
    return { ppm: inputs.ppm, alarm: powered && inputs.ppm >= Number(props.threshold), powered };
  },
};
