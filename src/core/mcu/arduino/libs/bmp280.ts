import { findI2c, hex, type LibContext } from './context';
import type { Peripheral } from '../../host';

/** Adafruit_BMP280 : température et pression (I2C). */
export function createBmp280(ctx: LibContext) {
  return class Adafruit_BMP280 {
    private device?: Peripheral;

    begin(address = 0x77) {
      this.device = findI2c(ctx, 'bmp280', Number(address));
      if (!this.device) {
        ctx.host.diagnostic({
          level: 'warning',
          message: `BMP280 introuvable à l'adresse ${hex(Number(address))} (SDA=GPIO${ctx.i2c.sda}, SCL=GPIO${ctx.i2c.scl}, alimentation ?).`,
        });
      }
      return !!this.device;
    }
    setSampling() {}
    /** °C */
    readTemperature() {
      return this.device ? Math.round(Number(this.device.inputs.temperature) * 100) / 100 : NaN;
    }
    /** Pa */
    readPressure() {
      return this.device ? Number(this.device.inputs.pressure) * 100 : NaN;
    }
    /** Altitude (m) estimée à partir de la pression au niveau de la mer (hPa). */
    readAltitude(seaLevelhPa = 1013.25) {
      const p = this.readPressure() / 100;
      return 44330 * (1 - Math.pow(p / seaLevelhPa, 0.1903));
    }
  };
}
