import { findI2c, hex, type LibContext } from './context';
import { Printer } from './print';
import type { Peripheral } from '../../host';

/** Caractères spéciaux du jeu de caractères HD44780 (ROM A00). */
const ROM: Record<number, string> = { 0xdf: '°', 0x7e: '→', 0x7f: '←', 0xe4: 'µ' };

/** LiquidCrystal_I2C : écran LCD HD44780 avec adaptateur I2C (PCF8574). */
export function createLcd(ctx: LibContext) {
  return class LiquidCrystal_I2C extends Printer {
    private device?: Peripheral;
    private lines: string[][];
    private col = 0;
    private row = 0;
    private light = false;
    private on = true;

    constructor(
      private address: number = 0x27,
      private cols: number = 16,
      private rows: number = 2,
    ) {
      super();
      this.lines = Array.from({ length: rows }, () => Array(cols).fill(' '));
    }

    private attach() {
      this.device = findI2c(ctx, 'lcd1602-i2c', Number(this.address));
      if (!this.device) {
        ctx.host.diagnostic({
          level: 'warning',
          message: `LCD I2C introuvable à l'adresse ${hex(Number(this.address))} (SDA=GPIO${ctx.i2c.sda}, SCL=GPIO${ctx.i2c.scl}, alimentation ?).`,
        });
      }
      this.publish();
    }
    init() {
      this.attach();
    }
    begin() {
      this.attach();
    }
    private publish() {
      if (!this.device) return;
      const m = this.device.memory;
      m.lines = this.lines.map((l) => l.join(''));
      m.backlight = this.light;
      m.on = this.on;
    }
    clear() {
      this.lines.forEach((l) => l.fill(' '));
      this.col = 0;
      this.row = 0;
      this.publish();
    }
    home() {
      this.col = 0;
      this.row = 0;
    }
    setCursor(col: number, row: number) {
      this.col = Math.trunc(col);
      this.row = Math.min(this.rows - 1, Math.max(0, Math.trunc(row)));
    }
    backlight() {
      this.light = true;
      this.publish();
    }
    noBacklight() {
      this.light = false;
      this.publish();
    }
    display() {
      this.on = true;
      this.publish();
    }
    noDisplay() {
      this.on = false;
      this.publish();
    }
    cursor() {}
    noCursor() {}
    blink() {}
    noBlink() {}
    createChar() {}
    scrollDisplayLeft() {}
    scrollDisplayRight() {}
    override write(value: unknown) {
      this.writeText(typeof value === 'number' ? (ROM[value] ?? String.fromCharCode(value)) : String(value));
    }
    protected writeText(text: string) {
      for (const ch of text) {
        if (ch === '\n' || ch === '\r') continue; // le HD44780 n'interprète pas les retours ligne
        if (this.col >= 0 && this.col < this.cols) this.lines[this.row][this.col] = ch;
        this.col++;
      }
      this.publish();
    }
  };
}
