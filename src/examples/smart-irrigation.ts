import { esp32, example, w } from './helpers';

export default example(
  'smart-irrigation',
  'Arrosage automatique',
  'intermédiaire',
  'Un capteur d’humidité du sol (GPIO34) déclenche une pompe (moteur DC + pont en H, GPIO18/19) quand la terre est sèche. Réglez l’humidité dans « Contrôles ».',
  [
    esp32(),
    { id: 'soil', type: 'soil-moisture', x: 120, y: 400, rotation: 180 },
    { id: 'pump', type: 'dc-motor', x: 330, y: 170 },
  ],
  [
    w('soil:AOUT', 'esp:D34', 'orange', [
      [135, 545],
      [65, 545],
      [65, 170],
    ]),
    w('soil:VCC', 'esp:3V3', 'red', [
      [145, 545],
      [255, 545],
      [255, 335],
    ]),
    w('soil:GND', 'esp:GND.1', 'black', [
      [155, 555],
      [262, 555],
      [262, 380],
      [80, 380],
      [80, 320],
    ]),
    w('pump:IA', 'esp:D18', 'orange'),
    w('pump:IB', 'esp:D19', 'yellow'),
    w('pump:VCC', 'esp:VIN', 'red', [
      [300, 185],
      [300, 395],
      [90, 395],
      [90, 335],
    ]),
    w('pump:GND', 'esp:GND.2', 'black', [
      [290, 198],
      [290, 320],
    ]),
  ],
  `
const int SOIL_PIN = 34;
const int PUMP_IA = 18;   // PWM : vitesse
const int PUMP_IB = 19;   // LOW : sens « pompage »

// Valeurs ADC du capteur capacitif : plus la terre est humide, plus la valeur est basse.
const int ADC_DRY = 3480;
const int ADC_WET = 1430;
const int START_BELOW = 30;   // % d'humidité : démarrage de la pompe
const int STOP_ABOVE = 60;    // % d'humidité : arrêt

bool pumping = false;

void setup() {
  Serial.begin(115200);
  pinMode(PUMP_IB, OUTPUT);
  digitalWrite(PUMP_IB, LOW);
  analogWrite(PUMP_IA, 0);
}

void loop() {
  int raw = analogRead(SOIL_PIN);
  int moisture = constrain(map(raw, ADC_DRY, ADC_WET, 0, 100), 0, 100);

  if (!pumping && moisture < START_BELOW) {
    pumping = true;
    Serial.println("Sol sec : pompe ON");
  } else if (pumping && moisture > STOP_ABOVE) {
    pumping = false;
    Serial.println("Sol humide : pompe OFF");
  }
  analogWrite(PUMP_IA, pumping ? 200 : 0);

  Serial.printf("Humidité du sol : %d %% (ADC %d)\\n", moisture, raw);
  delay(1000);
}
`,
);
