import type { Peripheral } from '../../host';
import { findI2c, hex, type LibContext } from './context';

const G = 9.80665;
const DEG = Math.PI / 180;

export const MPU6050_CONSTANTS = {
  MPU6050_RANGE_2_G: 0,
  MPU6050_RANGE_4_G: 1,
  MPU6050_RANGE_8_G: 2,
  MPU6050_RANGE_16_G: 3,
  MPU6050_RANGE_250_DEG: 0,
  MPU6050_RANGE_500_DEG: 1,
  MPU6050_RANGE_1000_DEG: 2,
  MPU6050_RANGE_2000_DEG: 3,
  MPU6050_BAND_260_HZ: 0,
  MPU6050_BAND_184_HZ: 1,
  MPU6050_BAND_94_HZ: 2,
  MPU6050_BAND_44_HZ: 3,
  MPU6050_BAND_21_HZ: 4,
  MPU6050_BAND_10_HZ: 5,
  MPU6050_BAND_5_HZ: 6,
  MPU6050_I2CADDR_DEFAULT: 0x68,
};

const vec = () => ({ x: 0, y: 0, z: 0 });

/** Structure d'évènement capteur (Adafruit Unified Sensor). */
export class SensorsEvent {
  acceleration = vec();
  gyro = vec();
  magnetic = vec();
  temperature = 0;
  timestamp = 0;
}

/** Accélération (m/s²) due à la gravité pour une inclinaison donnée (roulis, tangage en degrés). */
export function gravityVector(rollDeg: number, pitchDeg: number) {
  const r = rollDeg * DEG;
  const p = pitchDeg * DEG;
  return { x: -G * Math.sin(p), y: G * Math.cos(p) * Math.sin(r), z: G * Math.cos(p) * Math.cos(r) };
}

const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));

/** Adafruit_MPU6050 : accéléromètre + gyroscope + thermomètre (I2C, 0x68 ou 0x69 selon AD0). */
export function createMpu6050(ctx: LibContext) {
  return class Adafruit_MPU6050 {
    private device?: Peripheral;
    private address = 0x68;
    private accelRange = 0;
    private gyroRange = 0;
    private band = 0;

    begin(address = 0x68) {
      this.address = Number(address);
      this.device = findI2c(ctx, 'mpu6050', this.address);
      if (!this.device) {
        ctx.host.diagnostic({
          level: 'warning',
          message: `MPU6050 introuvable à l'adresse ${hex(this.address)} (SDA=GPIO${ctx.i2c.sda}, SCL=GPIO${ctx.i2c.scl}, AD0, alimentation ?).`,
        });
      }
      return !!this.device;
    }
    setAccelerometerRange(r: number) {
      this.accelRange = Number(r) & 3;
    }
    getAccelerometerRange() {
      return this.accelRange;
    }
    setGyroRange(r: number) {
      this.gyroRange = Number(r) & 3;
    }
    getGyroRange() {
      return this.gyroRange;
    }
    setFilterBandwidth(b: number) {
      this.band = Number(b);
    }
    getFilterBandwidth() {
      return this.band;
    }
    setSampleRateDivisor() {}
    enableSleep() {}
    enableCycle() {}

    /** Remplit les trois structures (accélération en m/s², gyro en rad/s, température en °C). */
    getEvent(a?: SensorsEvent, g?: SensorsEvent, temp?: SensorsEvent) {
      const d = this.device && findI2c(ctx, 'mpu6050', this.address);
      if (!d) return false;
      const i = d.inputs;
      const grav = gravityVector(Number(i.roll), Number(i.pitch));
      const aLim = 2 ** (this.accelRange + 1) * G;
      const gLim = 250 * 2 ** this.gyroRange * DEG;
      const now = Math.floor(ctx.clock.now());
      if (a) {
        a.acceleration = { x: clamp(grav.x, aLim), y: clamp(grav.y, aLim), z: clamp(grav.z, aLim) };
        a.timestamp = now;
      }
      if (g) {
        g.gyro = {
          x: clamp(Number(i.gx) * DEG, gLim),
          y: clamp(Number(i.gy) * DEG, gLim),
          z: clamp(Number(i.gz) * DEG, gLim),
        };
        g.timestamp = now;
      }
      if (temp) {
        temp.temperature = Math.round(Number(i.temperature) * 100) / 100;
        temp.timestamp = now;
      }
      return true;
    }
  };
}
