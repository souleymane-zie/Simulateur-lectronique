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

describe('transpileur : méthodes bloquantes et déclarations multiples', () => {
  it('attend step()/requestTemperatures() et crée plusieurs objets', () => {
    const out = transpile(
      'sensors_event_t a, g, t;\nvoid loop() { motor.step(10); sensors.requestTemperatures(); }',
    ).code;
    expect(out).toContain(
      'let a = new sensors_event_t(), g = new sensors_event_t(), t = new sensors_event_t();',
    );
    expect(out).toContain('await motor.step(10)');
    expect(out).toContain('await sensors.requestTemperatures()');
  });
});

const ds18b20 = (pullup = true) =>
  project(
    [
      { id: 't1', type: 'ds18b20', x: 0, y: 0 },
      { id: 't2', type: 'ds18b20', x: 0, y: 0 },
      ...(pullup ? [{ id: 'r', type: 'resistor', x: 0, y: 0, props: { resistance: 4700 } }] : []),
    ],
    [
      ['t1:DQ', 'esp:D4'],
      ['t1:VDD', 'esp:3V3'],
      ['t1:GND', 'esp:GND.2'],
      ['t2:DQ', 'esp:D4'],
      ['t2:VDD', 'esp:3V3'],
      ['t2:GND', 'esp:GND.2'],
      ...(pullup
        ? ([
            ['r:1', 'esp:D4'],
            ['r:2', 'esp:3V3'],
          ] as [string, string][])
        : []),
    ],
    `#include <OneWire.h>
    #include <DallasTemperature.h>
    OneWire oneWire(4);
    DallasTemperature sensors(&oneWire);
    void setup() {
      delay(1);
      sensors.begin();
      Serial.printf("n=%d avant=%.1f\\n", sensors.getDeviceCount(), sensors.getTempCByIndex(0));
      sensors.setResolution(9);
      unsigned long t0 = millis();
      sensors.requestTemperatures();
      Serial.printf("dt=%lu %.2f %.2f %.1f\\n", millis() - t0, sensors.getTempCByIndex(0), sensors.getTempCByIndex(1), sensors.getTempCByIndex(2));
    }
    void loop() { delay(1000); }`,
  );

describe('OneWire + DallasTemperature (DS18B20)', () => {
  it('lit plusieurs capteurs, quantifie selon la résolution et attend la conversion', async () => {
    const h = startProject(ds18b20());
    h.sim.setInput('t1', 'temperature', 21.3);
    h.sim.setInput('t2', 'temperature', -4.8);
    await h.runFor(200);
    expect(h.serial).toBe('n=2 avant=85.0\ndt=94 21.50 -5.00 -127.0\n');
    expect(h.diagnostics).toEqual([]);
    await h.stop();
  });

  it('ne répond pas sans résistance de tirage', async () => {
    const h = startProject(ds18b20(false));
    await h.runFor(10);
    expect(h.serial).toMatch(/^n=0 avant=-127\.0/);
    expect(h.diagnostics[0].message).toMatch(/4,7 kΩ/);
    await h.stop();
  });
});

const stepperProject = (code: string, order = ['D19', 'D18', 'D5', 'TX2']) =>
  project(
    [{ id: 'm', type: 'stepper-28byj', x: 0, y: 0 }],
    [
      ['m:IN1', `esp:${order[0]}`],
      ['m:IN2', `esp:${order[1]}`],
      ['m:IN3', `esp:${order[2]}`],
      ['m:IN4', `esp:${order[3]}`],
      ['m:VCC', 'esp:VIN'],
      ['m:GND', 'esp:GND.1'],
    ],
    code,
  );

describe('Moteurs pas à pas (28BYJ-48)', () => {
  it('Stepper : un demi-tour dans le temps attendu, puis retour', async () => {
    const h = startProject(
      stepperProject(
        `#include <Stepper.h>
        Stepper motor(2048, 19, 5, 18, 17);   // IN1, IN3, IN2, IN4
        void setup() {
          motor.setSpeed(10);
          motor.step(1024);
          Serial.println(millis());
          motor.step(-512);
        }
        void loop() { delay(1000); }`,
      ),
    );
    await h.runFor(3010);
    expect(Math.abs(Number(h.serial.trim()) - 3000)).toBeLessThan(5);
    expect(Math.abs(h.state<{ angle: number }>('m').angle - 180)).toBeLessThan(1);
    await h.runFor(2000);
    expect(h.state<{ angle: number }>('m').angle).toBeCloseTo(90, 0);
    await h.stop();
  });

  it('vibre sans tourner si les broches sont dans le mauvais ordre', async () => {
    const h = startProject(
      stepperProject(
        `#include <Stepper.h>
        Stepper motor(2048, 19, 18, 5, 17);   // IN1, IN2, IN3, IN4 : mauvais ordre
        void setup() { motor.setSpeed(10); motor.step(400); }
        void loop() { delay(1000); }`,
      ),
    );
    await h.runFor(2000);
    const s = h.state<{ angle: number; vibrating: boolean }>('m');
    expect(s.vibrating).toBe(true);
    expect(Math.abs(s.angle)).toBeLessThan(5);
    await h.stop();
  });

  it('AccelStepper : accélère, freine et s’arrête pile sur la cible (demi-pas)', async () => {
    const h = startProject(
      stepperProject(
        `#include <AccelStepper.h>
        AccelStepper motor(AccelStepper::HALF4WIRE, 19, 5, 18, 17);
        void setup() {
          motor.setMaxSpeed(1000);
          motor.setAcceleration(4000);
          motor.moveTo(1024);   // 1024 demi-pas = un quart de tour
        }
        void loop() {
          motor.run();
          if (motor.distanceToGo() == 0) { Serial.println(millis()); motor.moveTo(motor.currentPosition()); delay(100000); }
        }`,
      ),
    );
    await h.runFor(1000);
    expect(h.serial).toBe('');
    await h.runFor(500);
    // Théorie : 0,25 s d'accélération, 0,77 s à 1000 pas/s, 0,25 s de freinage ≈ 1,27 s.
    const t = Number(h.serial.trim());
    expect(t).toBeGreaterThan(1150);
    expect(t).toBeLessThan(1400);
    expect(h.state<{ angle: number }>('m').angle).toBeCloseTo(90, 0);
    await h.stop();
  }, 20000);

  it('ne tourne pas sans alimentation 5 V', async () => {
    const p = stepperProject(
      `#include <Stepper.h>
      Stepper motor(2048, 19, 5, 18, 17);
      void setup() { motor.setSpeed(10); motor.step(512); }
      void loop() { delay(1000); }`,
    );
    p.wires = p.wires.filter((w) => w.from.pin !== 'VCC');
    const h = startProject(p);
    await h.runFor(4000);
    expect(h.state<{ angle: number }>('m').angle).toBe(0);
    await h.stop();
  });
});

describe('Adafruit_MPU6050', () => {
  const mpu = (ad0High = false) =>
    project(
      [{ id: 'imu', type: 'mpu6050', x: 0, y: 0 }],
      [...i2cWires('imu'), ...(ad0High ? ([['imu:AD0', 'esp:3V3']] as [string, string][]) : [])],
      `#include <Adafruit_MPU6050.h>
      Adafruit_MPU6050 mpu;
      void setup() {
        Serial.print(mpu.begin(0x69));
        Serial.print(mpu.begin(0x68));
        Serial.println();
      }
      void loop() {
        sensors_event_t a, g, temp;
        mpu.getEvent(&a, &g, &temp);
        Serial.printf("%.2f %.2f %.2f | %.3f | %.1f\\n", a.acceleration.x, a.acceleration.y, a.acceleration.z, g.gyro.z, temp.temperature);
        delay(1000);
      }`,
    );

  it("calcule la gravité selon l'inclinaison et lit le gyroscope", async () => {
    const h = startProject(mpu());
    h.sim.setInput('imu', 'roll', 30);
    h.sim.setInput('imu', 'gz', 90);
    await h.runFor(10);
    const lines = h.serial.replace(/\r/g, '').split('\n');
    expect(lines[0]).toBe('01');
    expect(lines[1]).toBe('0.00 4.90 8.49 | 1.571 | 24.0');
    await h.stop();
  });

  it("change d'adresse quand AD0 est au niveau haut", async () => {
    const h = startProject(mpu(true));
    await h.runFor(10);
    expect(h.serial.replace(/\r/g, '').split('\n')[0]).toBe('10');
    await h.stop();
  });
});
