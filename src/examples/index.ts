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
import oledWeather from './oled-weather';
import lcdBarometer from './lcd-barometer';
import tm1637Clock from './tm1637-clock';
import neopixelRing from './neopixel-ring';
import ultrasonicParking from './ultrasonic-parking';
import pirLight from './pir-light';
import smartIrrigation from './smart-irrigation';
import gasAlarm from './gas-alarm';
import ds18b20Thermometer from './ds18b20-thermometer';
import stepperMotor from './stepper-motor';
import mpu6050Level from './mpu6050-level';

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
  oledWeather,
  lcdBarometer,
  tm1637Clock,
  neopixelRing,
  ultrasonicParking,
  pirLight,
  smartIrrigation,
  gasAlarm,
  ds18b20Thermometer,
  stepperMotor,
  mpu6050Level,
];
