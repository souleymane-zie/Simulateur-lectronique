import { esp32, example, w } from './helpers';

export default example(
  'interrupt-counter',
  'Compteur d’appuis (interruption)',
  'avancé',
  'attachInterrupt() compte les appuis sur un bouton (GPIO13) ; la LED intégrée change d’état à chaque appui.',
  [esp32(), { id: 'btn1', type: 'pushbutton', x: 0, y: 400, props: { color: 'green' } }],
  [w('btn1:2', 'esp:D13', 'green'), w('btn1:1', 'esp:GND.1', 'black')],
  `
const int BUTTON_PIN = 13;
volatile int presses = 0;
int shown = 0;

void onPress() {
  presses++;
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_BUILTIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(BUTTON_PIN), onPress, FALLING);
  Serial.println("Appuyez sur le bouton...");
}

void loop() {
  if (presses != shown) {
    shown = presses;
    digitalWrite(LED_BUILTIN, shown % 2);
    Serial.printf("Appuis : %d\\n", shown);
  }
  delay(10);
}
`,
);
