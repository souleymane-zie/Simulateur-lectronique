import { esp32, example, w } from './helpers';

export default example(
  'rgb-rainbow',
  'Arc-en-ciel sur LED RVB (LEDC)',
  'intermédiaire',
  'Une LED RVB à cathode commune pilotée en PWM avec l’API LEDC de l’ESP32 (ledcAttach / ledcWrite).',
  [
    esp32(),
    { id: 'rgb1', type: 'rgb-led', x: 440, y: 120 },
    { id: 'rr', type: 'resistor', x: 300, y: 220 },
    { id: 'rg', type: 'resistor', x: 300, y: 250 },
    { id: 'rb', type: 'resistor', x: 300, y: 280 },
  ],
  [
    w('esp:D21', 'rr:1', 'red'),
    w('esp:D19', 'rg:1', 'green'),
    w('esp:D18', 'rb:1', 'blue'),
    w('rr:2', 'rgb1:R', 'red'),
    w('rg:2', 'rgb1:G', 'green'),
    w('rb:2', 'rgb1:B', 'blue'),
    w('rgb1:COM', 'esp:GND.2', 'black'),
  ],
  `
const int PIN_R = 21;
const int PIN_G = 19;
const int PIN_B = 18;

void setColor(int r, int g, int b) {
  ledcWrite(PIN_R, r);
  ledcWrite(PIN_G, g);
  ledcWrite(PIN_B, b);
}

void setup() {
  ledcAttach(PIN_R, 5000, 8);
  ledcAttach(PIN_G, 5000, 8);
  ledcAttach(PIN_B, 5000, 8);
}

void loop() {
  for (int hue = 0; hue < 360; hue += 2) {
    float h = hue / 60.0;
    float x = 1 - abs(fmod(h, 2) - 1);
    float r = 0, g = 0, b = 0;
    if (h < 1)      { r = 1; g = x; }
    else if (h < 2) { r = x; g = 1; }
    else if (h < 3) { g = 1; b = x; }
    else if (h < 4) { g = x; b = 1; }
    else if (h < 5) { r = x; b = 1; }
    else            { r = 1; b = x; }
    setColor(r * 255, g * 255, b * 255);
    delay(20);
  }
}
`,
);
