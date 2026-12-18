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
];

export const partModels: Record<string, PartModel> = Object.fromEntries(list.map((m) => [m.type, m]));
