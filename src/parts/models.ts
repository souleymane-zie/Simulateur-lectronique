import type { PartModel } from './types';
import { esp32DevkitModel } from './esp32-devkit/model';
import { ledModel } from './led/model';
import { rgbLedModel } from './rgb-led/model';
import { resistorModel } from './resistor/model';
import { pushbuttonModel } from './pushbutton/model';
import { potentiometerModel } from './potentiometer/model';
import { buzzerModel } from './buzzer/model';
import { servoModel } from './servo/model';
import { dht22Model } from './dht22/model';
import { photoresistorModel } from './photoresistor/model';

import { ssd1306Model } from './ssd1306/model';
import { lcd1602Model } from './lcd1602-i2c/model';
import { tm1637Model } from './tm1637/model';
import { neopixelRingModel } from './neopixel-ring/model';
import { hcSr04Model } from './hc-sr04/model';
import { pirModel } from './pir/model';
import { soilMoistureModel } from './soil-moisture/model';
import { mq2Model } from './mq2/model';
import { bmp280Model } from './bmp280/model';
import { relayModel } from './relay/model';
import { dcMotorModel } from './dc-motor/model';
import { ds18b20Model } from './ds18b20/model';
import { stepper28byjModel } from './stepper-28byj/model';
import { mpu6050Model } from './mpu6050/model';

/**
 * Registre des modèles (worker-safe). Pour ajouter un composant, ajoutez-le ici
 * ET dans `views.ts`. Le test `registry.test.ts` vérifie la cohérence.
 */
const list: PartModel<any, any, any, any>[] = [
  esp32DevkitModel,
  ledModel,
  rgbLedModel,
  resistorModel,
  pushbuttonModel,
  potentiometerModel,
  buzzerModel,
  servoModel,
  dht22Model,
  photoresistorModel,
  ssd1306Model,
  lcd1602Model,
  tm1637Model,
  neopixelRingModel,
  hcSr04Model,
  pirModel,
  soilMoistureModel,
  mq2Model,
  bmp280Model,
  relayModel,
  dcMotorModel,
  ds18b20Model,
  stepper28byjModel,
  mpu6050Model,
];

export const partModels: Record<string, PartModel> = Object.fromEntries(list.map((m) => [m.type, m]));
