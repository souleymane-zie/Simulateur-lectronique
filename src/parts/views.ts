import type { PartView } from './viewTypes';
import { Esp32DevkitView } from './esp32-devkit/view';
import { LedView } from './led/view';
import { RgbLedView } from './rgb-led/view';
import { ResistorView } from './resistor/view';
import { PushbuttonView } from './pushbutton/view';
import { PotentiometerView } from './potentiometer/view';
import { BuzzerView } from './buzzer/view';
import { ServoView } from './servo/view';
import { Dht22View } from './dht22/view';
import { PhotoresistorView } from './photoresistor/view';

import { Ssd1306View } from './ssd1306/view';
import { Lcd1602View } from './lcd1602-i2c/view';
import { Tm1637View } from './tm1637/view';
import { NeoPixelRingView } from './neopixel-ring/view';
import { HcSr04View } from './hc-sr04/view';
import { PirView } from './pir/view';
import { SoilMoistureView } from './soil-moisture/view';
import { Mq2View } from './mq2/view';
import { Bmp280View } from './bmp280/view';
import { RelayView } from './relay/view';
import { DcMotorView } from './dc-motor/view';
import { Ds18b20View } from './ds18b20/view';
import { StepperView } from './stepper-28byj/view';
import { Mpu6050View } from './mpu6050/view';

/** Registre des vues SVG (thread principal). Clés identiques à `models.ts`. */
export const partViews: Record<string, PartView> = {
  'esp32-devkit': Esp32DevkitView,
  led: LedView,
  'rgb-led': RgbLedView,
  resistor: ResistorView,
  pushbutton: PushbuttonView,
  potentiometer: PotentiometerView,
  buzzer: BuzzerView,
  servo: ServoView,
  dht22: Dht22View,
  photoresistor: PhotoresistorView,
  ssd1306: Ssd1306View,
  'lcd1602-i2c': Lcd1602View,
  tm1637: Tm1637View,
  'neopixel-ring': NeoPixelRingView,
  'hc-sr04': HcSr04View,
  pir: PirView,
  'soil-moisture': SoilMoistureView,
  mq2: Mq2View,
  bmp280: Bmp280View,
  relay: RelayView,
  'dc-motor': DcMotorView,
  ds18b20: Ds18b20View,
  'stepper-28byj': StepperView,
  mpu6050: Mpu6050View,
};
