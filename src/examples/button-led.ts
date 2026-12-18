import { esp32, example, w } from './helpers';

export default example(
  'button-led',
  'Bouton et LED',
  'débutant',
  'Un bouton (GPIO15, pull-up interne) allume une LED (GPIO4). Cliquez sur le bouton pendant la simulation.',
  [
    esp32(),
    { id: 'btn1', type: 'pushbutton', x: 300, y: 330, props: { color: 'blue' } },
    { id: 'r1', type: 'resistor', x: 300, y: 265 },
    { id: 'led1', type: 'led', x: 410, y: 200, props: { color: 'green' } },
  ],
  [
    w('esp:D15', 'btn1:1', 'blue'),
    w('btn1:2', 'esp:GND.2', 'black'),
    w('esp:D4', 'r1:1'),
    w('r1:2', 'led1:A'),
    w('led1:C', 'esp:GND.2', 'black'),
  ],
  `
// Le bouton relie GPIO15 à la masse : avec INPUT_PULLUP, appuyé = LOW.
const int BUTTON_PIN = 15;
const int LED_PIN = 4;
int lastState = HIGH;

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  int state = digitalRead(BUTTON_PIN);
  digitalWrite(LED_PIN, state == LOW ? HIGH : LOW);
  if (state != lastState) {
    Serial.println(state == LOW ? "Bouton appuyé" : "Bouton relâché");
    lastState = state;
  }
  delay(10);
}
`,
);
