import { esp32, example, w } from './helpers';

export default example(
  'pir-light',
  'Éclairage automatique (PIR + relais)',
  'intermédiaire',
  'Un détecteur PIR (GPIO27) commande un relais (GPIO18) qui allume une lampe pendant 5 s après le dernier mouvement. Cochez « Mouvement détecté ».',
  [
    esp32(),
    { id: 'pir1', type: 'pir', x: 110, y: 420 },
    { id: 'relay1', type: 'relay', x: 320, y: 170 },
    { id: 'rlamp', type: 'resistor', x: 460, y: 180 },
    { id: 'lamp', type: 'led', x: 560, y: 100, props: { color: 'yellow' } },
  ],
  [
    w('pir1:VCC', 'esp:VIN', 'red', [
      [130, 512],
      [85, 512],
      [85, 335],
    ]),
    w('pir1:OUT', 'esp:D27', 'green', [
      [140, 522],
      [75, 522],
      [75, 260],
    ]),
    w('pir1:GND', 'esp:GND.2', 'black', [
      [150, 512],
      [262, 512],
      [262, 320],
    ]),
    w('relay1:IN', 'esp:D18', 'orange', [
      [290, 220],
      [290, 215],
    ]),
    w('relay1:VCC', 'esp:3V3', 'red', [
      [300, 190],
      [300, 335],
    ]),
    w('relay1:GND', 'esp:GND.2', 'black', [
      [280, 205],
      [280, 320],
    ]),
    w('relay1:COM', 'esp:3V3', 'red', [
      [440, 205],
      [440, 345],
      [255, 345],
      [255, 335],
    ]),
    w('relay1:NO', 'rlamp:1', 'yellow'),
    w('rlamp:2', 'lamp:A', 'yellow'),
    w('lamp:C', 'esp:GND.2', 'black', [
      [575, 360],
      [270, 360],
      [270, 320],
    ]),
  ],
  `
const int PIR_PIN = 27;
const int RELAY_PIN = 18;
const unsigned long LIGHT_MS = 5000;

unsigned long lastMotion = 0;
bool lightOn = false;

void setup() {
  Serial.begin(115200);
  pinMode(PIR_PIN, INPUT);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);
  Serial.println("Éclairage automatique prêt");
}

void loop() {
  if (digitalRead(PIR_PIN) == HIGH) {
    lastMotion = millis();
    if (!lightOn) {
      lightOn = true;
      digitalWrite(RELAY_PIN, HIGH);
      Serial.println("Mouvement détecté : lumière ON");
    }
  }
  if (lightOn && millis() - lastMotion > LIGHT_MS) {
    lightOn = false;
    digitalWrite(RELAY_PIN, LOW);
    Serial.println("Plus de mouvement : lumière OFF");
  }
  delay(50);
}
`,
);
