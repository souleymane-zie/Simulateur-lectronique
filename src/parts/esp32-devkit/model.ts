import type { PartModel, PinDef } from '../types';

/** ESP32 DevKit V1 (30 broches). Les GPIO sont pilotées par le Simulator, pas par `stamp`. */

const PITCH = 15;
const TOP = 45;

const LEFT: [string, number | undefined, string?][] = [
  ['EN', undefined],
  ['VP', 36, 'VP (GPIO36)'],
  ['VN', 39, 'VN (GPIO39)'],
  ['D34', 34],
  ['D35', 35],
  ['D32', 32],
  ['D33', 33],
  ['D25', 25],
  ['D26', 26],
  ['D27', 27],
  ['D14', 14],
  ['D12', 12],
  ['D13', 13],
  ['GND.1', undefined, 'GND'],
  ['VIN', undefined, 'VIN (5V)'],
];
const RIGHT: [string, number | undefined, string?][] = [
  ['D23', 23],
  ['D22', 22],
  ['TX0', 1, 'TX0 (GPIO1)'],
  ['RX0', 3, 'RX0 (GPIO3)'],
  ['D21', 21],
  ['D19', 19],
  ['D18', 18],
  ['D5', 5],
  ['TX2', 17, 'TX2 (GPIO17)'],
  ['RX2', 16, 'RX2 (GPIO16)'],
  ['D4', 4],
  ['D2', 2],
  ['D15', 15],
  ['GND.2', undefined, 'GND'],
  ['3V3', undefined, '3V3'],
];

const NETS: Record<string, PinDef['net']> = { 'GND.1': 'GND', 'GND.2': 'GND', VIN: '5V', '3V3': '3V3' };

const toPins = (list: typeof LEFT, x: number): PinDef[] =>
  list.map(([name, gpio, label], i) => ({
    name,
    x,
    y: TOP + i * PITCH,
    label: label ?? (gpio !== undefined ? `${name} (GPIO${gpio})` : name),
    gpio,
    net: NETS[name],
  }));

export const esp32DevkitModel: PartModel<
  Record<string, never>,
  Record<string, never>,
  void,
  { builtinLed: number }
> = {
  type: 'esp32-devkit',
  label: 'ESP32 DevKit V1',
  category: 'board',
  description: 'Carte ESP32 30 broches, LED intégrée sur GPIO2, alimentée par USB (VIN = 5 V, 3V3).',
  width: 140,
  height: 290,
  pins: [...toPins(LEFT, 10), ...toPins(RIGHT, 130)],
  board: { mcu: 'esp32' },
  defaultProps: {},
  read(ctx) {
    // LED bleue intégrée reliée à GPIO2 via une résistance.
    const v = ctx.voltage('D2');
    return { builtinLed: Math.max(0, Math.min(1, (v - 1.6) / 1.5)) };
  },
};
