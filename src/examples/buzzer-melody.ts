import { esp32, example, w } from './helpers';

export default example(
  'buzzer-melody',
  'Mélodie au buzzer',
  'intermédiaire',
  'Un buzzer passif (GPIO19) joue une mélodie avec tone(). Activez le son de votre navigateur !',
  [esp32(), { id: 'bz1', type: 'buzzer', x: 330, y: 160 }],
  [w('bz1:+', 'esp:D19', 'red'), w('bz1:-', 'esp:GND.2', 'black')],
  `
const int BUZZER = 19;

// Frère Jacques
int melody[] = { 262, 294, 330, 262, 262, 294, 330, 262, 330, 349, 392, 330, 349, 392 };
int durations[] = { 400, 400, 400, 400, 400, 400, 400, 400, 400, 400, 800, 400, 400, 800 };

void setup() {
  Serial.begin(115200);
}

void loop() {
  int count = sizeof(melody) / sizeof(melody[0]);
  for (int i = 0; i < count; i++) {
    Serial.printf("Note %d : %d Hz\\n", i + 1, melody[i]);
    tone(BUZZER, melody[i]);
    delay(durations[i] * 0.9);
    noTone(BUZZER);
    delay(durations[i] * 0.1);
  }
  delay(1500);
}
`,
);
