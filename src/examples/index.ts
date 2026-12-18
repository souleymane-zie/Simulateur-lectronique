import type { Example } from './helpers';
import blink from './blink';
import buttonLed from './button-led';
import potDimmer from './pot-dimmer';
import trafficLight from './traffic-light';
import ldrNightlight from './ldr-nightlight';
import servoPot from './servo-sweep';
import dht22Monitor from './dht22-monitor';
import buzzerMelody from './buzzer-melody';
import rgbRainbow from './rgb-rainbow';
import interruptCounter from './interrupt-counter';

export type { Example } from './helpers';

/** Exemples proposés dans l'interface (ordre d'affichage). Testés par examples.test.ts. */
export const examples: Example[] = [
  blink,
  buttonLed,
  potDimmer,
  trafficLight,
  ldrNightlight,
  servoPot,
  dht22Monitor,
  buzzerMelody,
  rgbRainbow,
  interruptCounter,
];
