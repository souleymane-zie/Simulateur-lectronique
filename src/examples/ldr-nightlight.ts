import { esp32, example, w } from './helpers';

export default example(
  'ldr-nightlight',
  'Veilleuse automatique (photorésistance)',
  'débutant',
  'Une LDR en pont diviseur (GPIO35) mesure la lumière ; la LED (GPIO4) s’allume quand il fait sombre.',
  [
    esp32(),
    { id: 'ldr1', type: 'photoresistor', x: 130, y: 420 },
    { id: 'r10k', type: 'resistor', x: 40, y: 242, rotation: 90, props: { resistance: 10000 } },
    { id: 'r1', type: 'resistor', x: 300, y: 265 },
    { id: 'led1', type: 'led', x: 410, y: 200, props: { color: 'white' } },
  ],
  [
    w('ldr1:1', 'esp:D35', 'orange', [
      [145, 510],
      [60, 510],
      [60, 185],
    ]),
    w('ldr1:2', 'esp:3V3', 'red', [
      [155, 500],
      [250, 500],
      [250, 335],
    ]),
    w('r10k:1', 'esp:D35', 'orange', [[80, 185]]),
    w('r10k:2', 'esp:GND.1', 'black', [[80, 320]]),
    w('esp:D4', 'r1:1'),
    w('r1:2', 'led1:A'),
    w('led1:C', 'esp:GND.2', 'black'),
  ],
  `
const int LDR_PIN = 35;
const int LED_PIN = 4;
const int THRESHOLD = 1500;  // en dessous : il fait sombre

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  int light = analogRead(LDR_PIN);
  bool dark = light < THRESHOLD;
  digitalWrite(LED_PIN, dark ? HIGH : LOW);
  Serial.print("Lumière : ");
  Serial.print(light);
  Serial.println(dark ? "  (nuit -> LED allumée)" : "  (jour)");
  delay(500);
}
`,
);
