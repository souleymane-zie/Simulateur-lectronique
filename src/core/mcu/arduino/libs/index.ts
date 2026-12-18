import { createBmp280 } from './bmp280';
import type { LibContext } from './context';
import { createLcd } from './lcd';
import { createMpu6050, MPU6050_CONSTANTS, SensorsEvent } from './mpu6050';
import { createNeoPixel, NEOPIXEL_CONSTANTS } from './neopixel';
import { createDallasTemperature, createOneWire, DALLAS_CONSTANTS } from './onewire';
import { createSsd1306, SSD1306_CONSTANTS } from './ssd1306';
import { createAccelStepper, createStepper } from './stepper';
import { createTm1637 } from './tm1637';
import { createWire } from './wire';

export type { LibContext } from './context';

/**
 * Classes de bibliothèques instanciables dans un sketch (`Servo s;`, `DHT dht(4, DHT22);`…).
 * Le transpileur s'en sert pour reconnaître les déclarations d'objets.
 */
export const LIBRARY_CLASSES = [
  'Servo',
  'DHT',
  'Adafruit_SSD1306',
  'LiquidCrystal_I2C',
  'TM1637Display',
  'Adafruit_NeoPixel',
  'Adafruit_BMP280',
  'OneWire',
  'DallasTemperature',
  'Stepper',
  'AccelStepper',
  'Adafruit_MPU6050',
  'sensors_event_t',
];

/** Bibliothèques « modules » (une par fichier) exposées aux sketchs. */
export function createLibraries(ctx: LibContext): Record<string, unknown> {
  return {
    ...SSD1306_CONSTANTS,
    ...NEOPIXEL_CONSTANTS,
    ...DALLAS_CONSTANTS,
    ...MPU6050_CONSTANTS,
    Wire: createWire(ctx),
    Adafruit_SSD1306: createSsd1306(ctx),
    LiquidCrystal_I2C: createLcd(ctx),
    TM1637Display: createTm1637(ctx),
    Adafruit_NeoPixel: createNeoPixel(ctx),
    Adafruit_BMP280: createBmp280(ctx),
    OneWire: createOneWire(ctx),
    DallasTemperature: createDallasTemperature(ctx),
    Stepper: createStepper(ctx),
    AccelStepper: createAccelStepper(ctx),
    Adafruit_MPU6050: createMpu6050(ctx),
    sensors_event_t: SensorsEvent,
  };
}
