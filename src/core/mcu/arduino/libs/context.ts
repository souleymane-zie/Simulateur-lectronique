import type { Clock } from '../../../sim/clock';
import type { McuHost, Peripheral } from '../../host';

/** Ce qu'une bibliothèque Arduino simulée peut utiliser. */
export interface LibContext {
  host: McuHost;
  clock: Clock;
  /** Broches du bus I2C (`Wire.begin(sda, scl)`, par défaut 21/22 sur ESP32). */
  i2c: { sda: number; scl: number };
}

/** Alimentation correcte d'un module (VCC − GND). */
export const isPowered = (p: Peripheral, min = 2.5) => p.voltage('VCC') - p.voltage('GND') >= min;

/** Adresse I2C d'un module (prop `address`, ex. "0x3C"). */
export const i2cAddress = (p: Peripheral) => Number(p.props.address);

/** Modules alimentés présents sur le bus I2C (SDA et SCL tous deux reliés). */
export function i2cDevices(ctx: LibContext): Peripheral[] {
  const scl = new Set(ctx.host.findPeripherals(ctx.i2c.scl, 'SCL').map((p) => p.id));
  return ctx.host.findPeripherals(ctx.i2c.sda, 'SDA').filter((p) => scl.has(p.id) && isPowered(p));
}

/** Cherche un module I2C d'un type donné (et d'une adresse donnée si précisée). */
export function findI2c(ctx: LibContext, type: string, address?: number): Peripheral | undefined {
  return i2cDevices(ctx).find((p) => p.type === type && (address === undefined || i2cAddress(p) === address));
}

export const hex = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, '0')}`;
