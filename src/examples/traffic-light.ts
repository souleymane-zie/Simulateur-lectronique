import { esp32, example, w } from './helpers';

export default example(
  'traffic-light',
  'Feu tricolore',
  'débutant',
  'Trois LEDs (rouge GPIO25, orange GPIO26, verte GPIO27) simulent un feu de circulation.',
  [
    esp32(300, 80),
    { id: 'led_grn', type: 'led', x: 20, y: 20, props: { color: 'green' } },
    { id: 'led_yel', type: 'led', x: 90, y: 20, props: { color: 'orange' } },
    { id: 'led_red', type: 'led', x: 160, y: 20, props: { color: 'red' } },
    { id: 'r_grn', type: 'resistor', x: 5, y: 185, rotation: 90 },
    { id: 'r_yel', type: 'resistor', x: 75, y: 185, rotation: 90 },
    { id: 'r_red', type: 'resistor', x: 145, y: 185, rotation: 90 },
  ],
  [
    w('led_grn:A', 'r_grn:1', 'green'),
    w('led_yel:A', 'r_yel:1', 'orange'),
    w('led_red:A', 'r_red:1', 'red'),
    w('r_red:2', 'esp:D25', 'red', [[185, 285]]),
    w('r_yel:2', 'esp:D26', 'orange', [[115, 300]]),
    w('r_grn:2', 'esp:D27', 'green', [[45, 315]]),
    w('led_grn:C', 'esp:GND.1', 'black', [[35, 350]]),
    w('led_yel:C', 'esp:GND.1', 'black', [[105, 350]]),
    w('led_red:C', 'esp:GND.1', 'black', [[175, 350]]),
  ],
  `
#define RED 25
#define YELLOW 26
#define GREEN 27

void setLights(int r, int y, int g) {
  digitalWrite(RED, r);
  digitalWrite(YELLOW, y);
  digitalWrite(GREEN, g);
}

void setup() {
  Serial.begin(115200);
  pinMode(RED, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(GREEN, OUTPUT);
}

void loop() {
  Serial.println("VERT");
  setLights(LOW, LOW, HIGH);
  delay(3000);
  Serial.println("ORANGE");
  setLights(LOW, HIGH, LOW);
  delay(1000);
  Serial.println("ROUGE");
  setLights(HIGH, LOW, LOW);
  delay(3000);
}
`,
);
