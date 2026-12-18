import type { LibContext } from './context';

const clamp8 = (v: number) => Math.max(0, Math.min(255, Math.trunc(v)));

/** Adafruit_NeoPixel : LEDs adressables WS2812. Les couleurs sont publiées à `show()`. */
export function createNeoPixel(ctx: LibContext) {
  return class Adafruit_NeoPixel {
    private pixels: number[];
    private bright = 255;

    constructor(
      private n: number = 0,
      private pin: number = -1,
      _type = 0,
    ) {
      this.pixels = Array(Math.max(0, Math.trunc(n))).fill(0);
    }

    static Color(r: number, g: number, b: number) {
      return ((clamp8(r) << 16) | (clamp8(g) << 8) | clamp8(b)) >>> 0;
    }
    /** Teinte 0–65535, saturation et valeur 0–255 (comme la bibliothèque Adafruit). */
    static ColorHSV(hue = 0, sat = 255, val = 255) {
      const h = (((Math.trunc(hue) % 65536) + 65536) % 65536) / 65536;
      const s = clamp8(sat) / 255;
      const v = clamp8(val) / 255;
      const i = Math.floor(h * 6);
      const f = h * 6 - i;
      const p = v * (1 - s);
      const q = v * (1 - f * s);
      const t = v * (1 - (1 - f) * s);
      const [r, g, b] = [
        [v, t, p],
        [q, v, p],
        [p, v, t],
        [p, q, v],
        [t, p, v],
        [v, p, q],
      ][i % 6];
      return Adafruit_NeoPixel.Color(r * 255, g * 255, b * 255);
    }
    static gamma32(c: number) {
      return c;
    }
    Color(r: number, g: number, b: number) {
      return Adafruit_NeoPixel.Color(r, g, b);
    }
    ColorHSV(h?: number, s?: number, v?: number) {
      return Adafruit_NeoPixel.ColorHSV(h, s, v);
    }
    gamma32(c: number) {
      return c;
    }
    begin() {}
    setPin(pin: number) {
      this.pin = pin;
    }
    updateLength(n: number) {
      this.n = n;
      this.pixels = Array(n).fill(0);
    }
    numPixels() {
      return this.n;
    }
    setBrightness(b: number) {
      this.bright = clamp8(b);
    }
    getBrightness() {
      return this.bright;
    }
    setPixelColor(i: number, r: number, g?: number, b?: number) {
      i = Math.trunc(i);
      if (i < 0 || i >= this.n) return;
      this.pixels[i] = g === undefined ? r >>> 0 : Adafruit_NeoPixel.Color(r, g, b ?? 0);
    }
    getPixelColor(i: number) {
      return this.pixels[Math.trunc(i)] ?? 0;
    }
    fill(color = 0, first = 0, count = 0) {
      const end = count > 0 ? Math.min(this.n, first + count) : this.n;
      for (let i = first; i < end; i++) this.pixels[i] = color >>> 0;
    }
    clear() {
      this.pixels.fill(0);
    }
    show() {
      const strip = ctx.host.findPeripheral(this.pin, 'neopixel-ring', 'DIN');
      if (!strip || strip.voltage('VCC') - strip.voltage('GND') < 2.5) return;
      const k = this.bright / 255;
      strip.memory.pixels = this.pixels.map((c) => {
        const r = ((c >> 16) & 0xff) * k;
        const g = ((c >> 8) & 0xff) * k;
        const b = (c & 0xff) * k;
        return ((clamp8(r) << 16) | (clamp8(g) << 8) | clamp8(b)) >>> 0;
      });
    }
    canShow() {
      return true;
    }
  };
}

export const NEOPIXEL_CONSTANTS = {
  NEO_GRB: 0x52,
  NEO_RGB: 0x06,
  NEO_RGBW: 0x1b,
  NEO_GRBW: 0xd2,
  NEO_KHZ800: 0x0000,
  NEO_KHZ400: 0x0100,
};
