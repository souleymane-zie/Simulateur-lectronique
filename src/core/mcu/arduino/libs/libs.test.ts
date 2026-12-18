import { describe, expect, it } from 'vitest';
import type { Project } from '../../../circuit/types';
import { startProject } from '../../../../test/harness';
import { transpile } from '../transpiler';
import { DIGIT_SEGMENTS } from './tm1637';

const esp = { id: 'esp', type: 'esp32-devkit', x: 0, y: 0 };
const project = (parts: Project['parts'], wires: [string, string][], code: string): Project => ({
  version: 1,
  name: 't',
  parts: [esp, ...parts],
  wires: wires.map(([a, b], i) => {
    const [ap, apin] = a.split(':');
    const [bp, bpin] = b.split(':');
    return { id: `w${i}`, from: { part: ap, pin: apin }, to: { part: bp, pin: bpin } };
  }),
  code,
});
const i2cWires = (id: string, vcc = '3V3'): [string, string][] => [
  [`${id}:SDA`, 'esp:D21'],
  [`${id}:SCL`, 'esp:D22'],
  [`${id}:VCC`, `esp:${vcc}`],
  [`${id}:GND`, 'esp:GND.2'],
];

describe('transpileur : syntaxe des bibliothèques', () => {
  it('gère &Wire et Classe::méthode', () => {
    const out = transpile(
      'Adafruit_SSD1306 d(128, 64, &Wire, -1);\nint c = Adafruit_NeoPixel::Color(1, 2, 3);',
    ).code;
    expect(out).toContain('let d = new Adafruit_SSD1306(128, 64, Wire, -1);');
    expect(out).toContain('Adafruit_NeoPixel.Color(1, 2, 3)');
  });
});

describe('Wire (scanner I2C)', () => {
  it('trouve les modules alimentés à leur adresse', async () => {
    const h = startProject(
      project(
        [
          { id: 'oled', type: 'ssd1306', x: 0, y: 0 },
          { id: 'bmp', type: 'bmp280', x: 0, y: 0, props: { address: '0x77' } },
        ],
        [...i2cWires('oled'), ...i2cWires('bmp')],
        `void setup() {
          Wire.begin();
          for (int a = 1; a < 127; a++) {
            Wire.beginTransmission(a);
            if (Wire.endTransmission() == 0) Serial.printf("0x%X ", a);
          }
        }
        void loop() { delay(1000); }`,
      ),
    );
    await h.runFor(10);
    expect(h.serial).toBe('0x3C 0x77 ');
    await h.stop();
  });

  it('ne voit pas un module non alimenté ou mal câblé', async () => {
    const h = startProject(
      project(
        [{ id: 'oled', type: 'ssd1306', x: 0, y: 0 }],
        [
          ['oled:SDA', 'esp:D21'],
          ['oled:SCL', 'esp:D22'],
        ],
        `void setup() { Serial.print(display.begin(SSD1306_SWITCHCAPVCC, 0x3C)); }
        Adafruit_SSD1306 display(128, 64, &Wire, -1);
        void loop() { delay(1000); }`,
      ),
    );
    await h.runFor(10);
    expect(h.serial).toBe('0');
    expect(h.diagnostics[0].message).toMatch(/SSD1306 introuvable/);
    await h.stop();
  });
});

describe('Adafruit_SSD1306 / GFX', () => {
  it('dessine pixels et texte dans l’image publiée', async () => {
    const h = startProject(
      project(
        [{ id: 'oled', type: 'ssd1306', x: 0, y: 0 }],
        i2cWires('oled'),
        `Adafruit_SSD1306 display(128, 64, &Wire, -1);
        void setup() {
          display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
          display.clearDisplay();
          display.drawPixel(0, 0, SSD1306_WHITE);
          display.setCursor(0, 8);
          display.setTextColor(SSD1306_WHITE);
          display.print("I");
          display.display();
        }
        void loop() { delay(1000); }`,
      ),
    );
    await h.runFor(10);
    const frame: Uint8Array = h.state('oled').frame;
    const px = (x: number, y: number) => (frame[(y * 128 + x) >> 3] >> ((y * 128 + x) & 7)) & 1;
    expect(px(0, 0)).toBe(1);
    expect(px(1, 0)).toBe(0);
    // 'I' = colonnes 00 41 7F 41 00 : barre verticale en x = 2, lignes 8..14
    for (let y = 8; y < 15; y++) expect(px(2, y)).toBe(1);
    expect(px(0, 12)).toBe(0);
    await h.stop();
  });
});

describe('TM1637Display', () => {
  it('affiche un nombre négatif et des zéros', async () => {
    const h = startProject(
      project(
        [{ id: 'd', type: 'tm1637', x: 0, y: 0 }],
        [
          ['d:CLK', 'esp:D18'],
          ['d:DIO', 'esp:D19'],
          ['d:VCC', 'esp:3V3'],
          ['d:GND', 'esp:GND.2'],
        ],
        `TM1637Display display(18, 19);
        void setup() { display.showNumberDec(-42); }
        void loop() { delay(1000); }`,
      ),
    );
    await h.runFor(10);
    expect(h.state('d').segments).toEqual([0, 0x40, DIGIT_SEGMENTS[4], DIGIT_SEGMENTS[2]]);
    await h.stop();
  });
});

describe('Adafruit_NeoPixel', () => {
  it('applique la luminosité', async () => {
    const h = startProject(
      project(
        [{ id: 'ring', type: 'neopixel-ring', x: 0, y: 0, props: { count: '8' } }],
        [
          ['ring:DIN', 'esp:D5'],
          ['ring:VCC', 'esp:VIN'],
          ['ring:GND', 'esp:GND.2'],
        ],
        `Adafruit_NeoPixel strip(8, 5, NEO_GRB + NEO_KHZ800);
        void setup() {
          strip.begin();
          strip.setBrightness(128);
          strip.setPixelColor(0, 255, 0, 0);
          strip.setPixelColor(1, strip.Color(0, 0, 200));
          strip.show();
        }
        void loop() { delay(1000); }`,
      ),
    );
    await h.runFor(10);
    const px: number[] = h.state('ring').pixels;
    expect(px[0]).toBe(0x800000);
    expect(px[1]).toBe(0x000064);
    await h.stop();
  });
});

describe('module relais', () => {
  it('bascule le contact COM–NO / COM–NC selon IN', async () => {
    const h = startProject(
      project(
        [{ id: 'rel', type: 'relay', x: 0, y: 0 }],
        [
          ['rel:VCC', 'esp:VIN'],
          ['rel:GND', 'esp:GND.2'],
          ['rel:IN', 'esp:D18'],
          ['rel:COM', 'esp:3V3'],
        ],
        `void setup() { pinMode(18, OUTPUT); }
        void loop() { digitalWrite(18, HIGH); delay(100); digitalWrite(18, LOW); delay(100); }`,
      ),
    );
    await h.runFor(50);
    expect(h.state('rel').on).toBe(true);
    expect(h.sim.voltageAt('rel', 'NO')).toBeCloseTo(3.3, 1);
    await h.runFor(100);
    expect(h.state('rel').on).toBe(false);
    expect(h.sim.voltageAt('rel', 'NC')).toBeCloseTo(3.3, 1);
    await h.stop();
  });
});
