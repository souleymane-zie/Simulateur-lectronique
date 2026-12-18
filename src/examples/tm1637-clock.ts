import { esp32, example, w } from './helpers';

export default example(
  'tm1637-clock',
  'Chronomètre sur afficheur TM1637',
  'débutant',
  'Un afficheur 4 chiffres TM1637 (CLK = GPIO32, DIO = GPIO33) affiche le temps écoulé MM:SS avec deux-points clignotants.',
  [esp32(), { id: 'disp', type: 'tm1637', x: -120, y: 180 }],
  [
    w('disp:CLK', 'esp:D32', 'yellow'),
    w('disp:DIO', 'esp:D33', 'green'),
    w('disp:VCC', 'esp:VIN', 'red', [[30, 335]]),
    w('disp:GND', 'esp:GND.1', 'black', [[22, 320]]),
  ],
  `
#include <TM1637Display.h>

#define CLK 32
#define DIO 33

TM1637Display display(CLK, DIO);

void setup() {
  Serial.begin(115200);
  display.setBrightness(5);
  display.clear();
}

void loop() {
  unsigned long seconds = millis() / 1000;
  int minutes = (seconds / 60) % 60;
  int secs = seconds % 60;
  int halfSeconds = millis() / 500;
  bool colon = halfSeconds % 2 == 0;

  // 0b01000000 : allume les deux-points entre les chiffres 2 et 3.
  display.showNumberDecEx(minutes * 100 + secs, colon ? 0b01000000 : 0, true);
  delay(100);
}
`,
);
