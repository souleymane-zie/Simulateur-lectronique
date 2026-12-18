import { esp32, example, w } from './helpers';

export default example(
  'neopixel-ring',
  'Anneau NeoPixel arc-en-ciel',
  'débutant',
  'Un anneau de 12 LEDs WS2812 (DIN = GPIO5) affiche un arc-en-ciel tournant avec la bibliothèque Adafruit_NeoPixel.',
  [esp32(), { id: 'ring', type: 'neopixel-ring', x: 320, y: 90 }],
  [
    w('ring:DIN', 'esp:D5', 'green'),
    w('ring:VCC', 'esp:VIN', 'red', [
      [375, 395],
      [85, 395],
      [85, 335],
    ]),
    w('ring:GND', 'esp:GND.2', 'black'),
  ],
  `
#include <Adafruit_NeoPixel.h>

#define PIN 5
#define NUM_LEDS 12

Adafruit_NeoPixel ring(NUM_LEDS, PIN, NEO_GRB + NEO_KHZ800);
long firstHue = 0;

void setup() {
  ring.begin();
  ring.setBrightness(80);
}

void loop() {
  for (int i = 0; i < ring.numPixels(); i++) {
    int hue = firstHue + (i * 65536L / ring.numPixels());
    ring.setPixelColor(i, ring.gamma32(ring.ColorHSV(hue)));
  }
  ring.show();
  firstHue += 1024;
  if (firstHue >= 65536) firstHue = 0;
  delay(20);
}
`,
);
