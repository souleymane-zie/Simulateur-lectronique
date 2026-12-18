import { createBmp280 } from './bmp280';
import type { LibContext } from './context';
import { createLcd } from './lcd';
import { createNeoPixel, NEOPIXEL_CONSTANTS } from './neopixel';
import { createSsd1306, SSD1306_CONSTANTS } from './ssd1306';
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
];

/** Bibliothèques « modules » (une par fichier) exposées aux sketchs. */
export function createLibraries(ctx: LibContext): Record<string, unknown> {
  return {
    ...SSD1306_CONSTANTS,
    ...NEOPIXEL_CONSTANTS,
    Wire: createWire(ctx),
    Adafruit_SSD1306: createSsd1306(ctx),
    LiquidCrystal_I2C: createLcd(ctx),
    TM1637Display: createTm1637(ctx),
    Adafruit_NeoPixel: createNeoPixel(ctx),
    Adafruit_BMP280: createBmp280(ctx),
  };
}
