import type { Clock } from '../../sim/clock';
import { ESP32, ESP32_CONSTANTS } from '../esp32/esp32';
import type { McuHost } from '../host';
import { SERVO_MAX_US, SERVO_MIN_US } from '../../../parts/servo/model';
import { transpile } from './transpiler';

/**
 * Runtime Arduino : fournit l'API (pinMode, digitalWrite, Serial, Servo…) au
 * sketch transpilé et l'exécute (setup puis loop en boucle).
 *
 * Pour ajouter une fonction ou une bibliothèque : l'ajouter dans `createApi`
 * (et dans LIBRARY_CLASSES du transpileur pour une classe), documenter dans
 * docs/SKETCH_LANGUAGE.md, et tester dans runtime.test.ts.
 */

export class SketchStopped extends Error {
  constructor() {
    super('stopped');
  }
}

export interface RuntimeIO {
  serialWrite(text: string): void;
}

const fmtNumber = (value: number, arg?: number) => {
  if (arg === undefined) return Number.isInteger(value) ? String(value) : value.toFixed(2);
  if ([2, 8, 16].includes(arg) && Number.isInteger(value)) return (value >>> 0).toString(arg).toUpperCase();
  if (arg === 10) return String(Math.trunc(value));
  return value.toFixed(arg);
};

function format(value: unknown, arg?: number): string {
  if (typeof value === 'number') return fmtNumber(value, arg);
  if (typeof value === 'boolean') return value ? '1' : '0';
  return String(value);
}

/** printf minimal : %d %i %u %f %.Nf %s %c %x %X %%. */
export function printf(fmt: string, ...args: unknown[]): string {
  let i = 0;
  return fmt.replace(
    /%([-0]?)(\d*)(?:\.(\d+))?(l{0,2})([diufsScxX%])/g,
    (_m, flag, width, prec, _l, conv) => {
      if (conv === '%') return '%';
      const v = args[i++];
      let s: string;
      switch (conv) {
        case 'd':
        case 'i':
        case 'u':
          s = String(Math.trunc(Number(v)));
          break;
        case 'f':
          s = Number(v).toFixed(prec !== undefined ? Number(prec) : 6);
          break;
        case 'x':
          s = (Number(v) >>> 0).toString(16);
          break;
        case 'X':
          s = (Number(v) >>> 0).toString(16).toUpperCase();
          break;
        case 'c':
          s = typeof v === 'number' ? String.fromCharCode(v) : String(v);
          break;
        default:
          s = String(v);
      }
      const w = Number(width || 0);
      if (s.length < w) s = flag === '-' ? s.padEnd(w) : s.padStart(w, flag === '0' ? '0' : ' ');
      return s;
    },
  );
}

export class SketchRunner {
  private running = false;
  private serialIn = '';
  private pendingIsr: (() => unknown)[] = [];

  constructor(
    private readonly host: McuHost,
    private readonly clock: Clock,
    private readonly io: RuntimeIO,
  ) {}

  /** Texte envoyé depuis le moniteur série. */
  serialInput(text: string) {
    this.serialIn += text;
  }

  stop() {
    this.running = false;
  }

  /** Compile le sketch ; lève une erreur lisible si le code est invalide. */
  compile(source: string) {
    const { code } = transpile(source);
    const api = this.createApi();
    const names = Object.keys(api);
    let factory: (...args: unknown[]) => { setup?: () => Promise<void>; loop?: () => Promise<void> };
    try {
      factory = new Function(...names, `"use strict";\n{\n${code}\n}`) as typeof factory;
    } catch (e) {
      throw new Error(`Erreur de compilation : ${(e as Error).message}`, { cause: e });
    }
    return () => factory(...names.map((n) => api[n]));
  }

  /** Exécute setup() puis loop() indéfiniment (jusqu'à stop()). */
  async run(source: string) {
    const instantiate = this.compile(source);
    this.running = true;
    try {
      const { setup, loop } = instantiate();
      if (setup) await setup();
      while (this.running) {
        if (loop) await loop();
        else await this.clock.sleep(1000);
        await this.yieldPoint();
      }
    } catch (e) {
      if (e instanceof SketchStopped) return;
      throw e;
    } finally {
      this.running = false;
    }
  }

  private async yieldPoint() {
    if (!this.running) throw new SketchStopped();
    this.host.poll();
    while (this.pendingIsr.length) await this.pendingIsr.shift()!();
    await this.clock.yield();
    if (!this.running) throw new SketchStopped();
  }

  private async sleep(ms: number) {
    if (!this.running) throw new SketchStopped();
    if (ms > 0) await this.clock.sleep(ms);
    await this.yieldPoint();
  }

  // ------------------------------------------------------------------ API

  private createApi(): Record<string, unknown> {
    const host = this.host;
    const clock = this.clock;
    const io = this.io;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- les classes Servo/DHT internes ont leur propre `this`
    const self = this;
    const toLevel = (v: unknown): 0 | 1 => (v ? 1 : 0);

    const ledcPins = new Map<number, { frequency: number; resolution: number }>();
    const ledcChannels = new Map<number, { frequency: number; resolution: number; pins: number[] }>();
    const tone = (pin: number, frequency: number, duration?: number) => {
      host.setPwm(pin, frequency, 0.5);
      if (duration) void clock.sleep(duration).then(() => host.setPwm(pin, 0, 0));
    };

    const readSerial = () => {
      if (!self.serialIn.length) return -1;
      const c = self.serialIn.charCodeAt(0);
      self.serialIn = self.serialIn.slice(1);
      return c;
    };

    const Serial = {
      begin: () => undefined,
      end: () => undefined,
      print: (v: unknown = '', arg?: number) => io.serialWrite(format(v, arg)),
      println: (v: unknown = '', arg?: number) => io.serialWrite(format(v, arg) + '\r\n'),
      printf: (fmt: string, ...args: unknown[]) => io.serialWrite(printf(fmt, ...args)),
      write: (v: unknown) => io.serialWrite(typeof v === 'number' ? String.fromCharCode(v) : String(v)),
      available: () => self.serialIn.length,
      read: readSerial,
      peek: () => (self.serialIn.length ? self.serialIn.charCodeAt(0) : -1),
      readString: () => {
        const s = self.serialIn;
        self.serialIn = '';
        return s;
      },
      readStringUntil: (term: number | string) => {
        const t = typeof term === 'number' ? String.fromCharCode(term) : term;
        const idx = self.serialIn.indexOf(t);
        const s = idx < 0 ? self.serialIn : self.serialIn.slice(0, idx);
        self.serialIn = idx < 0 ? '' : self.serialIn.slice(idx + 1);
        return s;
      },
      parseInt: () => {
        const m = self.serialIn.match(/^\D*(-?\d+)/);
        if (!m) return 0;
        self.serialIn = self.serialIn.slice(m[0].length);
        return Number(m[1]);
      },
      parseFloat: () => {
        const m = self.serialIn.match(/^[^\d-]*(-?\d+(?:\.\d+)?)/);
        if (!m) return 0;
        self.serialIn = self.serialIn.slice(m[0].length);
        return Number(m[1]);
      },
      flush: () => undefined,
      setTimeout: () => undefined,
    };

    class Servo {
      private pin = -1;
      private min = SERVO_MIN_US;
      private max = SERVO_MAX_US;
      private angle = 90;
      attach(pin: number, min = SERVO_MIN_US, max = SERVO_MAX_US) {
        this.pin = pin;
        this.min = min;
        this.max = max;
        return 1;
      }
      attached() {
        return this.pin >= 0;
      }
      detach() {
        if (this.pin >= 0) host.setPwm(this.pin, 0, 0);
        this.pin = -1;
      }
      setPeriodHertz() {}
      write(value: number) {
        // Comme la bibliothèque Arduino : une valeur ≥ 544 est une largeur d'impulsion.
        if (value >= this.min) return this.writeMicroseconds(value);
        this.angle = Math.max(0, Math.min(180, value));
        this.writeMicroseconds(this.min + (this.angle / 180) * (this.max - this.min));
      }
      writeMicroseconds(us: number) {
        if (this.pin < 0) return;
        host.setPwm(this.pin, 50, us / 20000);
      }
      read() {
        return Math.round(this.angle);
      }
    }

    class DHT {
      constructor(
        private pin: number,
        private type: number = 22,
      ) {}
      begin() {}
      private sensor() {
        const p = host.findPeripheral(this.pin, 'dht22', 'SDA');
        if (!p) return undefined;
        if (p.voltage('VCC') - p.voltage('GND') < 3) return undefined;
        return p.inputs as { temperature: number; humidity: number };
      }
      readTemperature(fahrenheit = false) {
        const s = this.sensor();
        if (!s) return NaN;
        const c = this.type === 11 ? Math.round(s.temperature) : Math.round(s.temperature * 10) / 10;
        return fahrenheit ? c * 1.8 + 32 : c;
      }
      readHumidity() {
        const s = this.sensor();
        if (!s) return NaN;
        return this.type === 11 ? Math.round(s.humidity) : Math.round(s.humidity * 10) / 10;
      }
      computeHeatIndex(t: number, h: number, isF = true) {
        const f = isF ? t : t * 1.8 + 32;
        const hi = 0.5 * (f + 61 + (f - 68) * 1.2 + h * 0.094);
        return isF ? hi : (hi - 32) / 1.8;
      }
    }

    let seed = 1;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x80000000;
    };

    const api: Record<string, unknown> = {
      ...ESP32_CONSTANTS,
      HIGH: 1,
      LOW: 0,
      INPUT: 'input',
      OUTPUT: 'output',
      INPUT_PULLUP: 'input_pullup',
      INPUT_PULLDOWN: 'input_pulldown',
      RISING: 'rising',
      FALLING: 'falling',
      CHANGE: 'change',
      DEC: 10,
      HEX: 16,
      OCT: 8,
      BIN: 2,
      PI: Math.PI,
      HALF_PI: Math.PI / 2,
      TWO_PI: Math.PI * 2,
      DEG_TO_RAD: Math.PI / 180,
      RAD_TO_DEG: 180 / Math.PI,
      DHT11: 11,
      DHT22: 22,
      DHT21: 21,

      pinMode: (pin: number, mode: string) => host.pinMode(pin, mode as never),
      digitalWrite: (pin: number, v: unknown) => host.digitalWrite(pin, toLevel(v)),
      digitalRead: (pin: number) => host.digitalRead(pin),
      analogRead: (pin: number) => {
        if (!ESP32.adcPins.has(pin)) {
          host.diagnostic({ level: 'warning', message: `analogRead(${pin}) : cette broche n'a pas d'ADC.` });
          return 0;
        }
        const max = (1 << ESP32.adcBits) - 1;
        return Math.round(Math.max(0, Math.min(1, host.analogVoltage(pin) / ESP32.vcc)) * max);
      },
      analogReadMilliVolts: (pin: number) => Math.round(host.analogVoltage(pin) * 1000),
      analogReadResolution: () => undefined,
      analogSetAttenuation: () => undefined,
      analogWrite: (pin: number, value: number) => host.setPwm(pin, 1000, Math.trunc(value) / 255),
      dacWrite: (pin: number, value: number) => host.setPwm(pin, 1e6, Math.trunc(value) / 255),

      // LEDC — API ESP32 core 3.x (par broche) et 2.x (par canal).
      ledcAttach: (pin: number, frequency: number, resolution: number) => {
        ledcPins.set(pin, { frequency, resolution });
        return true;
      },
      ledcSetup: (channel: number, frequency: number, resolution: number) => {
        ledcChannels.set(channel, { frequency, resolution, pins: [] });
        return frequency;
      },
      ledcAttachPin: (pin: number, channel: number) => ledcChannels.get(channel)?.pins.push(pin),
      ledcWrite: (pinOrChannel: number, duty: number) => {
        const ch = ledcChannels.get(pinOrChannel);
        const targets = ch ? ch.pins.map((p) => ({ pin: p, cfg: ch })) : [];
        const cfg = ledcPins.get(pinOrChannel);
        if (!ch && cfg) targets.push({ pin: pinOrChannel, cfg: { ...cfg, pins: [] } });
        for (const t of targets)
          host.setPwm(t.pin, t.cfg.frequency, Math.trunc(duty) / (1 << t.cfg.resolution));
      },
      ledcWriteTone: (pin: number, frequency: number) => host.setPwm(pin, frequency, 0.5),
      ledcDetach: (pin: number) => host.setPwm(pin, 0, 0),
      tone,
      noTone: (pin: number) => host.setPwm(pin, 0, 0),

      attachInterrupt: (pin: number, isr: () => unknown, mode: string) =>
        host.attachInterrupt(pin, mode as never, () => self.pendingIsr.push(isr)),
      detachInterrupt: (pin: number) => host.detachInterrupt(pin),
      digitalPinToInterrupt: (pin: number) => pin,
      interrupts: () => undefined,
      noInterrupts: () => undefined,

      millis: () => Math.floor(clock.now()),
      micros: () => Math.floor(clock.now() * 1000),
      delay: (ms: number) => self.sleep(Number(ms) || 0),
      delayMicroseconds: (us: number) => self.sleep((Number(us) || 0) / 1000),
      __yield: () => self.yieldPoint(),

      map: (x: number, inMin: number, inMax: number, outMin: number, outMax: number) =>
        Math.trunc(((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin),
      constrain: (x: number, a: number, b: number) => Math.min(Math.max(x, a), b),
      min: Math.min,
      max: Math.max,
      abs: Math.abs,
      sq: (x: number) => x * x,
      sqrt: Math.sqrt,
      pow: Math.pow,
      sin: Math.sin,
      cos: Math.cos,
      tan: Math.tan,
      atan2: Math.atan2,
      exp: Math.exp,
      log: Math.log,
      log10: Math.log10,
      floor: Math.floor,
      ceil: Math.ceil,
      round: Math.round,
      fabs: Math.abs,
      fmod: (a: number, b: number) => a % b,
      isnan: Number.isNaN,
      isinf: (x: number) => !Number.isFinite(x) && !Number.isNaN(x),
      random: (a: number, b?: number) => {
        const [lo, hi] = b === undefined ? [0, a] : [a, b];
        return lo + Math.floor(rand() * (hi - lo));
      },
      randomSeed: (s: number) => {
        seed = Math.trunc(s) || 1;
      },
      bitRead: (v: number, b: number) => (v >> b) & 1,
      bitSet: (v: number, b: number) => v | (1 << b),
      bitClear: (v: number, b: number) => v & ~(1 << b),
      bitWrite: (v: number, b: number, x: number) => (x ? v | (1 << b) : v & ~(1 << b)),
      bit: (b: number) => 1 << b,
      lowByte: (v: number) => v & 0xff,
      highByte: (v: number) => (v >> 8) & 0xff,
      String: (v: unknown = '', arg?: number) => format(v, arg),
      __trunc: (v: unknown) => Math.trunc(Number(v)),
      __array: (...sizes: number[]): unknown => {
        const make = (d: number): unknown[] =>
          Array.from({ length: sizes[d] }, () => (d + 1 < sizes.length ? make(d + 1) : 0));
        return make(0);
      },

      Serial,
      Servo,
      DHT,
    };
    return api;
  }
}
