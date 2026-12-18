import { esp32, example, w } from './helpers';

export default example(
  'pot-dimmer',
  'Variateur de LED (potentiomètre + PWM)',
  'débutant',
  'Le potentiomètre (GPIO34, ADC) règle la luminosité d’une LED en PWM (GPIO4). Tournez le bouton avec la molette.',
  [
    esp32(),
    { id: 'pot1', type: 'potentiometer', x: 110, y: 420 },
    { id: 'r1', type: 'resistor', x: 300, y: 265 },
    { id: 'led1', type: 'led', x: 410, y: 200, props: { color: 'yellow' } },
  ],
  [
    w('pot1:GND', 'esp:GND.1', 'black', [
      [125, 505],
      [80, 505],
      [80, 320],
    ]),
    w('pot1:VCC', 'esp:3V3', 'red', [
      [155, 505],
      [250, 505],
      [250, 335],
    ]),
    w('pot1:SIG', 'esp:D34', 'orange', [
      [140, 515],
      [65, 515],
      [65, 170],
    ]),
    w('esp:D4', 'r1:1'),
    w('r1:2', 'led1:A'),
    w('led1:C', 'esp:GND.2', 'black'),
  ],
  `
const int POT_PIN = 34;   // entrée analogique (ADC 12 bits : 0..4095)
const int LED_PIN = 4;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(POT_PIN);
  int brightness = map(raw, 0, 4095, 0, 255);
  analogWrite(LED_PIN, brightness);
  Serial.printf("ADC = %4d  ->  PWM = %3d\\n", raw, brightness);
  delay(200);
}
`,
);
