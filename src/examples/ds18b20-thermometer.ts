import { esp32, example, w } from './helpers';

export default example(
  'ds18b20-thermometer',
  'Thermomètre 1-Wire DS18B20',
  'intermédiaire',
  'Un DS18B20 sur le bus 1-Wire (GPIO4, résistance de tirage 4,7 kΩ vers 3V3). La LED intégrée (GPIO2) s’allume au-dessus de 30 °C. Modifiez la température dans « Contrôles ».',
  [
    esp32(),
    { id: 'temp', type: 'ds18b20', x: 330, y: 380 },
    { id: 'r1', type: 'resistor', x: 260, y: 295, rotation: 90, props: { resistance: 4700 } },
  ],
  [
    w('r1:1', 'esp:D4', 'yellow'),
    w('r1:2', 'esp:3V3', 'red'),
    w('temp:GND', 'esp:GND.2', 'black', [
      [335, 452],
      [250, 452],
      [250, 320],
    ]),
    w('temp:VDD', 'esp:3V3', 'red', [
      [355, 470],
      [240, 470],
      [240, 335],
    ]),
    w('temp:DQ', 'r1:1', 'yellow', [
      [345, 461],
      [380, 461],
      [380, 253],
      [300, 253],
    ]),
  ],
  `
#include <OneWire.h>
#include <DallasTemperature.h>

const int ONE_WIRE_BUS = 4;     // DQ, avec 4,7 kΩ vers 3V3
const int LED_ALARM = LED_BUILTIN;   // GPIO2
const float ALARM_TEMP = 30.0;

OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature sensors(&oneWire);

void setup() {
  Serial.begin(115200);
  pinMode(LED_ALARM, OUTPUT);
  sensors.begin();
  Serial.printf("%d capteur(s) DS18B20 trouvé(s)\\n", sensors.getDeviceCount());
  sensors.setResolution(12);    // 0,0625 °C, conversion de 750 ms
}

void loop() {
  sensors.requestTemperatures();          // bloque pendant la conversion
  float t = sensors.getTempCByIndex(0);
  if (t == DEVICE_DISCONNECTED_C) {
    Serial.println("Capteur débranché !");
    delay(1000);
    return;
  }
  Serial.printf("Température : %.2f °C\\n", t);
  digitalWrite(LED_ALARM, t > ALARM_TEMP ? HIGH : LOW);
  delay(250);
}
`,
);
