import { esp32, example, w } from './helpers';

export default example(
  'gas-alarm',
  'Détecteur de gaz (MQ-2)',
  'intermédiaire',
  'Le MQ-2 mesure la concentration de gaz (AOUT = GPIO32, DOUT = GPIO33). Au-delà du seuil : LED rouge et sirène. Augmentez « Concentration » dans « Contrôles ».',
  [
    esp32(),
    { id: 'gas', type: 'mq2', x: 110, y: 420 },
    { id: 'bz1', type: 'buzzer', x: 330, y: 120 },
    { id: 'r1', type: 'resistor', x: 300, y: 265 },
    { id: 'led1', type: 'led', x: 410, y: 200, props: { color: 'red' } },
  ],
  [
    w('gas:VCC', 'esp:VIN', 'red', [
      [130, 522],
      [85, 522],
      [85, 335],
    ]),
    w('gas:GND', 'esp:GND.1', 'black', [
      [140, 530],
      [75, 530],
      [75, 320],
    ]),
    w('gas:DOUT', 'esp:D33', 'green', [
      [150, 538],
      [65, 538],
      [65, 215],
    ]),
    w('gas:AOUT', 'esp:D32', 'orange', [
      [160, 546],
      [55, 546],
      [55, 200],
    ]),
    w('bz1:+', 'esp:D19', 'red'),
    w('bz1:-', 'esp:GND.2', 'black'),
    w('esp:D4', 'r1:1'),
    w('r1:2', 'led1:A'),
    w('led1:C', 'esp:GND.2', 'black'),
  ],
  `
// Le MQ-2 est alimenté en 5 V (chauffage). En pratique, ajoutez un pont diviseur
// sur AOUT pour ne pas dépasser 3,3 V sur l'entrée de l'ESP32.
const int GAS_AOUT = 32;
const int GAS_DOUT = 33;
const int BUZZER = 19;
const int LED = 4;
const int ALERT_LEVEL = 2000;   // seuil sur la valeur ADC (0..4095)

void setup() {
  Serial.begin(115200);
  pinMode(GAS_DOUT, INPUT);
  pinMode(LED, OUTPUT);
  Serial.println("Préchauffage du capteur MQ-2...");
  delay(1000);
}

void loop() {
  int level = analogRead(GAS_AOUT);
  bool overThreshold = digitalRead(GAS_DOUT) == LOW;   // DOUT est actif à l'état bas
  bool alarm = level > ALERT_LEVEL || overThreshold;

  Serial.printf("Gaz : %4d  DOUT : %s\\n", level, overThreshold ? "ALERTE" : "ok");
  if (alarm) {
    digitalWrite(LED, HIGH);
    tone(BUZZER, 2000);
    delay(150);
    digitalWrite(LED, LOW);
    tone(BUZZER, 1500);
    delay(150);
  } else {
    digitalWrite(LED, LOW);
    noTone(BUZZER);
    delay(500);
  }
}
`,
);
