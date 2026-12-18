import { esp32, example, w } from './helpers';

export default example(
  'servo-pot',
  'Servomoteur piloté par potentiomètre',
  'intermédiaire',
  'Le servo (GPIO18, alimenté en 5 V par VIN) suit la position du potentiomètre (GPIO34).',
  [
    esp32(),
    { id: 'servo1', type: 'servo', x: 320, y: 180 },
    { id: 'pot1', type: 'potentiometer', x: 110, y: 420 },
  ],
  [
    w('servo1:GND', 'esp:GND.2', 'black'),
    w('servo1:V+', 'esp:VIN', 'red', [
      [300, 210],
      [300, 390],
      [85, 390],
      [85, 335],
    ]),
    w('servo1:PWM', 'esp:D18', 'orange'),
    w('pot1:GND', 'esp:GND.1', 'black', [
      [125, 505],
      [75, 505],
      [75, 320],
    ]),
    w('pot1:VCC', 'esp:3V3', 'red', [
      [155, 505],
      [250, 505],
      [250, 335],
    ]),
    w('pot1:SIG', 'esp:D34', 'blue', [
      [140, 515],
      [65, 515],
      [65, 170],
    ]),
  ],
  `
#include <ESP32Servo.h>

Servo servo;
const int POT_PIN = 34;
int lastAngle = -1;

void setup() {
  Serial.begin(115200);
  servo.attach(18);
}

void loop() {
  int angle = map(analogRead(POT_PIN), 0, 4095, 0, 180);
  servo.write(angle);
  if (angle != lastAngle) {
    Serial.print("Angle : ");
    Serial.println(angle);
    lastAngle = angle;
  }
  delay(20);
}
`,
);
