import { glyph } from './font5x7';
import { Printer } from './print';

/**
 * Sous-ensemble d'Adafruit_GFX pour écrans monochromes : tampon 1 octet/pixel,
 * primitives de dessin et texte (police 5×7, taille ×N).
 */
export class MonoGfx extends Printer {
  protected buffer: Uint8Array;
  private cursorX = 0;
  private cursorY = 0;
  private textSize = 1;
  private textColor = 1;
  private textBg = -1;
  private wrap = true;

  constructor(
    protected readonly w: number,
    protected readonly h: number,
  ) {
    super();
    this.buffer = new Uint8Array(w * h);
  }

  width() {
    return this.w;
  }
  height() {
    return this.h;
  }
  getCursorX() {
    return this.cursorX;
  }
  getCursorY() {
    return this.cursorY;
  }
  setRotation() {}
  cp437() {}

  drawPixel(x: number, y: number, color: number) {
    x = Math.trunc(x);
    y = Math.trunc(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.buffer[i] = color === 2 ? this.buffer[i] ^ 1 : color ? 1 : 0; // 2 = INVERSE
  }
  getPixel(x: number, y: number) {
    return this.buffer[Math.trunc(y) * this.w + Math.trunc(x)] ?? 0;
  }
  fillScreen(color: number) {
    this.buffer.fill(color ? 1 : 0);
  }
  drawFastHLine(x: number, y: number, len: number, color: number) {
    for (let i = 0; i < len; i++) this.drawPixel(x + i, y, color);
  }
  drawFastVLine(x: number, y: number, len: number, color: number) {
    for (let i = 0; i < len; i++) this.drawPixel(x, y + i, color);
  }
  drawLine(x0: number, y0: number, x1: number, y1: number, color: number) {
    x0 = Math.trunc(x0);
    y0 = Math.trunc(y0);
    x1 = Math.trunc(x1);
    y1 = Math.trunc(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.drawPixel(x0, y0, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }
  drawRect(x: number, y: number, w: number, h: number, color: number) {
    this.drawFastHLine(x, y, w, color);
    this.drawFastHLine(x, y + h - 1, w, color);
    this.drawFastVLine(x, y, h, color);
    this.drawFastVLine(x + w - 1, y, h, color);
  }
  fillRect(x: number, y: number, w: number, h: number, color: number) {
    for (let j = 0; j < h; j++) this.drawFastHLine(x, y + j, w, color);
  }
  drawRoundRect(x: number, y: number, w: number, h: number, _r: number, color: number) {
    this.drawRect(x, y, w, h, color);
  }
  fillRoundRect(x: number, y: number, w: number, h: number, _r: number, color: number) {
    this.fillRect(x, y, w, h, color);
  }
  drawCircle(cx: number, cy: number, r: number, color: number) {
    let x = r;
    let y = 0;
    let err = 1 - r;
    while (x >= y) {
      for (const [a, b] of [
        [x, y],
        [y, x],
        [-y, x],
        [-x, y],
        [-x, -y],
        [-y, -x],
        [y, -x],
        [x, -y],
      ])
        this.drawPixel(cx + a, cy + b, color);
      y++;
      if (err < 0) err += 2 * y + 1;
      else {
        x--;
        err += 2 * (y - x) + 1;
      }
    }
  }
  fillCircle(cx: number, cy: number, r: number, color: number) {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      this.drawFastHLine(cx - half, cy + y, 2 * half + 1, color);
    }
  }
  drawTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, color: number) {
    this.drawLine(x0, y0, x1, y1, color);
    this.drawLine(x1, y1, x2, y2, color);
    this.drawLine(x2, y2, x0, y0, color);
  }

  setCursor(x: number, y: number) {
    this.cursorX = Math.trunc(x);
    this.cursorY = Math.trunc(y);
  }
  setTextSize(size: number) {
    this.textSize = Math.max(1, Math.trunc(size));
  }
  setTextColor(color: number, bg?: number) {
    this.textColor = color;
    this.textBg = bg ?? -1;
  }
  setTextWrap(wrap: boolean) {
    this.wrap = !!wrap;
  }

  drawChar(x: number, y: number, ch: string, color: number, bg: number, size: number) {
    const cols = glyph(ch);
    for (let i = 0; i < 6; i++) {
      const bits = i < 5 ? cols[i] : 0;
      for (let j = 0; j < 8; j++) {
        const on = (bits >> j) & 1;
        if (!on && bg < 0) continue;
        this.fillRect(x + i * size, y + j * size, size, size, on ? color : bg);
      }
    }
  }

  protected writeText(text: string) {
    for (const ch of text) {
      if (ch === '\n') {
        this.cursorX = 0;
        this.cursorY += 8 * this.textSize;
        continue;
      }
      if (ch === '\r') continue;
      if (this.wrap && this.cursorX + 6 * this.textSize > this.w) {
        this.cursorX = 0;
        this.cursorY += 8 * this.textSize;
      }
      this.drawChar(this.cursorX, this.cursorY, ch, this.textColor, this.textBg, this.textSize);
      this.cursorX += 6 * this.textSize;
    }
  }

  /** Tampon compacté (1 bit/pixel, ligne par ligne) pour l'envoyer à l'interface. */
  protected packed(): Uint8Array {
    const out = new Uint8Array(Math.ceil((this.w * this.h) / 8));
    for (let i = 0; i < this.buffer.length; i++) if (this.buffer[i]) out[i >> 3] |= 1 << (i & 7);
    return out;
  }
}
