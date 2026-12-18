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
};
