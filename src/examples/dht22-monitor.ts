import { esp32, example, w } from './helpers';

export default example(
  'dht22-monitor',
  'Station météo DHT22',
  'intermédiaire',
  'Lecture de la température et de l’humidité d’un DHT22 (GPIO15) toutes les 2 s. Modifiez les valeurs dans « Contrôles ».',
  [esp32(), { id: 'dht1', type: 'dht22', x: 330, y: 230 }],
  [w('dht1:VCC', 'esp:3V3', 'red'), w('dht1:SDA', 'esp:D15', 'green'), w('dht1:GND', 'esp:GND.2', 'black')],
  `
#include <DHT.h>

#define DHTPIN 15
#define DHTTYPE DHT22

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  dht.begin();
  Serial.println("Station météo DHT22");
}

void loop() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  if (isnan(h) || isnan(t)) {
    Serial.println("Erreur de lecture du DHT22 !");
  } else {
    Serial.printf("Température : %.1f °C   Humidité : %.1f %%\\n", t, h);
    if (t > 30) Serial.println("  -> Il fait chaud !");
  }
  delay(2000);
}
`,
);
