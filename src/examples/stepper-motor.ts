import { esp32, example, w } from './helpers';

export default example(
  'stepper-motor',
  'Moteur pas à pas 28BYJ-48',
  'intermédiaire',
  'Un moteur 28BYJ-48 piloté par sa carte ULN2003 (IN1..IN4 = GPIO19, 18, 5, 17) et alimenté en 5 V par VIN. Bibliothèque Stepper : un tour, puis un demi-tour en arrière.',
  [esp32(), { id: 'motor', type: 'stepper-28byj', x: 300, y: 185 }],
  [
    w('motor:IN1', 'esp:D19', 'blue'),
    w('motor:IN2', 'esp:D18', 'magenta'),
    w('motor:IN3', 'esp:D5', 'yellow'),
    w('motor:IN4', 'esp:TX2', 'orange'),
    w('motor:VCC', 'esp:VIN', 'red', [
      [270, 252],
      [270, 390],
      [85, 390],
      [85, 335],
    ]),
    w('motor:GND', 'esp:GND.2', 'black', [
      [280, 264],
      [280, 320],
    ]),
  ],
  `
#include <Stepper.h>

// 28BYJ-48 : 32 pas × réducteur 1:64 = 2048 pas par tour.
const int STEPS_PER_REV = 2048;

// Attention à l'ordre des broches : IN1, IN3, IN2, IN4.
Stepper motor(STEPS_PER_REV, 19, 5, 18, 17);

void setup() {
  Serial.begin(115200);
  motor.setSpeed(12);   // tr/min (15 au maximum pour ce moteur)
}

void loop() {
  Serial.println("Un tour dans le sens horaire");
  motor.step(STEPS_PER_REV);
  delay(500);
  Serial.println("Un demi-tour dans l'autre sens");
  motor.step(-STEPS_PER_REV / 2);
  delay(500);
}
`,
);
