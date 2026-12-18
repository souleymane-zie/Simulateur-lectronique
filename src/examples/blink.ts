import { esp32, example, w } from './helpers';

export default example(
  'blink',
  'Blink — faire clignoter une LED',
  'débutant',
  'Le « Hello World » de l’électronique : une LED externe sur GPIO4 et la LED intégrée (GPIO2) clignotent en alternance.',
  [
    esp32(),
    { id: 'r1', type: 'resistor', x: 300, y: 265, props: { resistance: 220 } },
    { id: 'led1', type: 'led', x: 410, y: 200, props: { color: 'red' } },
  ],
  [w('esp:D4', 'r1:1'), w('r1:2', 'led1:A'), w('led1:C', 'esp:GND.2', 'black')],
  `
// Blink : la LED externe (GPIO4) et la LED intégrée (GPIO2) clignotent en alternance.
const int LED_PIN = 4;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.println("Blink démarré !");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  digitalWrite(LED_BUILTIN, LOW);
  delay(500);
  digitalWrite(LED_PIN, LOW);
  digitalWrite(LED_BUILTIN, HIGH);
  delay(500);
}
`,
);
