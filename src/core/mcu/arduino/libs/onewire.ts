import type { Peripheral } from '../../host';
import type { LibContext } from './context';

/** Le DS18B20 est alimenté par VDD (pas de mode parasite simulé). */
const isPowered = (p: Peripheral) => p.voltage('VDD') - p.voltage('GND') >= 3;

export const DALLAS_CONSTANTS = {
  DEVICE_DISCONNECTED_C: -127,
  DEVICE_DISCONNECTED_F: -196.6,
};

/** Durée de conversion du DS18B20 (ms) selon la résolution (9 à 12 bits). */
const CONVERSION_MS: Record<number, number> = { 9: 94, 10: 188, 11: 375, 12: 750 };

/**
 * `OneWire` : bus 1-Wire sur une broche. Simulé au niveau bibliothèque : il sert
 * de support à `DallasTemperature`, qui trouve les capteurs reliés à la broche.
 */
export function createOneWire(ctx: LibContext) {
  return class OneWire {
    readonly pin: number;
    constructor(pin: number) {
      this.pin = Number(pin);
      ctx.host.pinMode(this.pin, 'input');
    }
    /** Remise à zéro du bus : 1 si au moins un capteur répond (impulsion de présence). */
    reset() {
      return sensorsOn(ctx, this.pin).length ? 1 : 0;
    }
  };
}

/** Capteurs DS18B20 alimentés sur la broche, si le bus est correctement tiré au niveau haut. */
function sensorsOn(ctx: LibContext, pin: number, warn?: { pullup: boolean }): Peripheral[] {
  const found = ctx.host.findPeripherals(pin, 'DQ').filter((p) => p.type === 'ds18b20' && isPowered(p));
  if (!found.length) return [];
  // Le bus 1-Wire est à drain ouvert : sans résistance de tirage (4,7 kΩ vers 3V3), il reste bas.
  if (ctx.host.analogVoltage(pin) < 2.5) {
    if (warn && !warn.pullup) {
      warn.pullup = true;
      ctx.host.diagnostic({
        level: 'warning',
        message: `Bus 1-Wire (GPIO${pin}) sans résistance de tirage : ajoutez 4,7 kΩ entre DQ et 3V3.`,
      });
    }
    return [];
  }
  return found;
}

/** `DallasTemperature` : capteurs de température DS18B20 sur un bus `OneWire`. */
export function createDallasTemperature(ctx: LibContext) {
  return class DallasTemperature {
    private readonly bus?: { pin: number };
    private devices: Peripheral[] = [];
    /** Valeurs mémorisées lors de la dernière conversion (85 °C = valeur à la mise sous tension). */
    private latched: number[] = [];
    private resolution = 12;
    private waitForConversion = true;
    private readonly warned = { pullup: false };

    constructor(bus?: { pin: number }) {
      this.bus = bus;
    }

    begin() {
      this.scan();
      if (!this.devices.length && this.bus) {
        const present = ctx.host.findPeripherals(this.bus.pin, 'DQ').some((p) => p.type === 'ds18b20');
        if (!present) {
          ctx.host.diagnostic({
            level: 'warning',
            message: `Aucun DS18B20 sur le bus 1-Wire (GPIO${this.bus.pin}) : vérifiez DQ et l'alimentation.`,
          });
        }
      }
      this.latched = this.devices.map(() => 85);
    }

    private scan() {
      this.devices = this.bus ? sensorsOn(ctx, this.bus.pin, this.warned) : [];
    }

    getDeviceCount() {
      return this.devices.length;
    }
    getDS18Count() {
      return this.devices.length;
    }
    isParasitePowerMode() {
      return false;
    }
    setResolution(a: unknown, b?: number) {
      const bits = Number(b ?? a);
      if (bits >= 9 && bits <= 12) this.resolution = Math.round(bits);
    }
    getResolution() {
      return this.resolution;
    }
    setWaitForConversion(wait: unknown) {
      this.waitForConversion = !!wait;
    }
    isConversionComplete() {
      return true;
    }
    millisToWaitForConversion() {
      return CONVERSION_MS[this.resolution];
    }

    /** Lance une conversion sur tous les capteurs (bloque ~750 ms en 12 bits, comme la vraie bibliothèque). */
    async requestTemperatures() {
      this.scan();
      const step = 0.5 / 2 ** (this.resolution - 9);
      this.latched = this.devices.map((d) => {
        const t = Math.min(125, Math.max(-55, Number(d.inputs.temperature)));
        return Math.round(t / step) * step;
      });
      if (this.waitForConversion && this.devices.length) await ctx.sleep(CONVERSION_MS[this.resolution]);
      return true;
    }

    getTempCByIndex(index: number) {
      const i = Number(index);
      if (!this.devices[i] || !isPowered(this.devices[i])) return DALLAS_CONSTANTS.DEVICE_DISCONNECTED_C;
      return this.latched[i] ?? 85;
    }
    getTempFByIndex(index: number) {
      const c = this.getTempCByIndex(index);
      return c === DALLAS_CONSTANTS.DEVICE_DISCONNECTED_C
        ? DALLAS_CONSTANTS.DEVICE_DISCONNECTED_F
        : c * 1.8 + 32;
    }
    static toFahrenheit(c: number) {
      return c * 1.8 + 32;
    }
    static toCelsius(f: number) {
      return (f - 32) / 1.8;
    }
  };
}
