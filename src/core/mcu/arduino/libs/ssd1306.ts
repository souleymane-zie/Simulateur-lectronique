import { findI2c, hex, type LibContext } from './context';
import { MonoGfx } from './gfx';
import type { Peripheral } from '../../host';

/** Adafruit_SSD1306 : écran OLED monochrome I2C. L'image est publiée dans `memory.frame` à `display()`. */
export function createSsd1306(ctx: LibContext) {
  return class Adafruit_SSD1306 extends MonoGfx {
    private device?: Peripheral;
    private inverted = false;

    constructor(w = 128, h = 64) {
      super(Number(w) || 128, Number(h) || 64);
    }

    begin(_vcc = 2, address = 0x3c) {
      this.device = findI2c(ctx, 'ssd1306', Number(address));
      if (!this.device) {
        ctx.host.diagnostic({
          level: 'warning',
          message: `SSD1306 introuvable à l'adresse ${hex(Number(address))} (SDA=GPIO${ctx.i2c.sda}, SCL=GPIO${ctx.i2c.scl}, alimentation ?).`,
        });
        return false;
      }
      this.device.memory.size = [this.w, this.h];
      return true;
    }
    clearDisplay() {
      this.buffer.fill(0);
    }
    display() {
      if (!this.device) return;
      const m = this.device.memory;
      m.frame = this.packed();
      m.size = [this.w, this.h];
      m.inverted = this.inverted;
      m.version = (m.version ?? 0) + 1;
    }
    invertDisplay(i: boolean) {
      this.inverted = !!i;
      if (this.device) this.device.memory.inverted = this.inverted;
    }
    dim() {}
    ssd1306_command() {}
    startscrollright() {}
    startscrollleft() {}
    stopscroll() {}
  };
}

export const SSD1306_CONSTANTS = {
  SSD1306_SWITCHCAPVCC: 2,
  SSD1306_EXTERNALVCC: 1,
  SSD1306_WHITE: 1,
  SSD1306_BLACK: 0,
  SSD1306_INVERSE: 2,
  WHITE: 1,
  BLACK: 0,
  INVERSE: 2,
};
