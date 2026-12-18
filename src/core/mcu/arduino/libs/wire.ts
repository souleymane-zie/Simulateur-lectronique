import { i2cAddress, i2cDevices, type LibContext } from './context';

/**
 * Objet `Wire` (I2C). Les modules sont simulés au niveau bibliothèque ; `Wire`
 * sert à choisir les broches du bus et permet un « scanner I2C ».
 */
export function createWire(ctx: LibContext) {
  let target = -1;
  return {
    begin(sda?: number, scl?: number) {
      if (sda !== undefined && sda >= 0) ctx.i2c.sda = sda;
      if (scl !== undefined && scl >= 0) ctx.i2c.scl = scl;
      return true;
    },
    setClock() {},
    beginTransmission(address: number) {
      target = Number(address);
    },
    write() {
      return 1;
    },
    /** 0 = un module a répondu à l'adresse, 2 = pas de réponse (NACK). */
    endTransmission() {
      return i2cDevices(ctx).some((p) => i2cAddress(p) === target) ? 0 : 2;
    },
    requestFrom() {
      return 0;
    },
    available() {
      return 0;
    },
    read() {
      return -1;
    },
  };
}
