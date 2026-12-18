import { esp32, example, w } from './helpers';

export default example(
  'ultrasonic-parking',
  'Radar de recul (HC-SR04)',
  'intermédiaire',
  'Le capteur ultrason mesure la distance (TRIG = GPIO26, ECHO = GPIO25) ; le buzzer bipe de plus en plus vite quand un obstacle approche (< 50 cm).',
  [esp32(), { id: 'sonar', type: 'hc-sr04', x: 100, y: 420 }, { id: 'bz1', type: 'buzzer', x: 330, y: 140 }],
  [
    w('sonar:VCC', 'esp:VIN', 'red', [
      [145, 500],
      [85, 500],
      [85, 335],
    ]),
    w('sonar:TRIG', 'esp:D26', 'orange', [
      [155, 510],
      [70, 510],
      [70, 245],
    ]),
    w('sonar:ECHO', 'esp:D25', 'yellow', [
      [165, 520],
      [55, 520],
      [55, 230],
    ]),
    w('sonar:GND', 'esp:GND.2', 'black', [
      [175, 500],
      [255, 500],
      [255, 320],
    ]),
    w('bz1:+', 'esp:D18', 'red'),
    w('bz1:-', 'esp:GND.2', 'black'),
  ],
  `
const int TRIG = 26;
const int ECHO = 25;
const int BUZZER = 18;

float readDistanceCm() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);       // impulsion de 10 µs
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long duration = pulseIn(ECHO, HIGH, 30000);
  return duration * 0.0343 / 2;   // aller-retour à 343 m/s
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
}

void loop() {
  float d = readDistanceCm();
  Serial.printf("Distance : %.1f cm\\n", d);
  if (d > 0 && d < 50) {
    tone(BUZZER, 1000);
    delay(60);
    noTone(BUZZER);
    delay(d * 8);                  // plus l'obstacle est proche, plus les bips sont rapides
  } else {
    delay(200);
  }
}
`,
);
