import type { LibContext } from './context';
import { isPowered } from './context';
import type { Peripheral } from '../../host';

/** Segments des chiffres 0–9 et A–F (bit 0 = segment A … bit 6 = G, bit 7 = deux-points/point). */
export const DIGIT_SEGMENTS = [
  0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71,
];
const MINUS = 0x40;

/** TM1637Display : afficheur 4 chiffres à 2 fils (CLK, DIO). */
export function createTm1637(ctx: LibContext) {
  return class TM1637Display {
    private segments = [0, 0, 0, 0];
    private brightness = 7;
    private on = true;

    constructor(
      private clk: number,
      private dio: number,
    ) {}

    private device(): Peripheral | undefined {
      const clk = new Set(ctx.host.findPeripherals(this.clk, 'CLK').map((p) => p.id));
      return ctx.host.findPeripherals(this.dio, 'DIO').find((p) => clk.has(p.id) && p.type === 'tm1637');
    }
    private publish() {
      const d = this.device();
      if (!d || !isPowered(d)) return;
      d.memory.segments = [...this.segments];
      d.memory.brightness = this.brightness;
      d.memory.on = this.on;
    }
    setBrightness(b: number, on = true) {
      this.brightness = Math.max(0, Math.min(7, Math.trunc(b)));
      this.on = !!on;
      this.publish();
    }
    setSegments(segs: number[], length = 4, pos = 0) {
      for (let i = 0; i < length && pos + i < 4; i++) this.segments[pos + i] = segs[i] ?? 0;
      this.publish();
    }
    clear() {
      this.segments = [0, 0, 0, 0];
      this.publish();
    }
    encodeDigit(d: number) {
      return DIGIT_SEGMENTS[Math.trunc(d) & 0x0f];
    }
    showNumberDec(num: number, leadingZero = false, length = 4, pos = 0) {
      this.showNumberDecEx(num, 0, leadingZero, length, pos);
    }
    showNumberDecEx(num: number, dots = 0, leadingZero = false, length = 4, pos = 0) {
      num = Math.trunc(num);
      const negative = num < 0;
      let n = Math.abs(num);
      const digits: number[] = Array(length).fill(0);
      for (let i = length - 1; i >= 0; i--) {
        const d = n % 10;
        const blank = !leadingZero && n === 0 && i < length - 1;
        digits[i] = blank ? 0 : DIGIT_SEGMENTS[d];
        n = Math.floor(n / 10);
      }
      if (negative) {
        const first = digits.findIndex((d) => d !== 0);
        digits[Math.max(0, first - 1)] = MINUS;
      }
      // dots : bit 7 = 1er chiffre … ; 0b01000000 = deux-points au centre.
      for (let i = 0; i < length; i++) if (dots & (0x80 >> i)) digits[i] |= 0x80;
      this.setSegments(digits, length, pos);
    }
  };
}
