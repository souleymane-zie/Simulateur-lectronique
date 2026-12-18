import { esp32, example, w } from './helpers';

export default example(
  'oled-weather',
  'Station météo sur écran OLED',
  'intermédiaire',
  'Un DHT22 (GPIO15) mesure température et humidité, affichées sur un écran OLED SSD1306 en I2C (SDA = GPIO21, SCL = GPIO22).',
  [esp32(), { id: 'oled', type: 'ssd1306', x: 300, y: 40 }, { id: 'dht1', type: 'dht22', x: 330, y: 230 }],
  [
    w('oled:SCL', 'esp:D22', 'yellow'),
    w('oled:SDA', 'esp:D21', 'blue'),
    w('oled:VCC', 'esp:3V3', 'red', [
      [347, 20],
      [460, 20],
      [460, 345],
      [255, 345],
      [255, 335],
    ]),
    w('oled:GND', 'esp:GND.2', 'black', [
      [332, 12],
      [470, 12],
      [470, 355],
      [262, 355],
      [262, 320],
    ]),
    w('dht1:VCC', 'esp:3V3', 'red'),
    w('dht1:SDA', 'esp:D15', 'green'),
    w('dht1:GND', 'esp:GND.2', 'black'),
  ],
  `
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
DHT dht(15, DHT22);

void setup() {
  Serial.begin(115200);
  dht.begin();
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("Écran SSD1306 introuvable !");
    for (;;);
  }
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(12, 28);
  display.println("Station meteo IoT");
  display.display();
  delay(1000);
}

void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();

  display.clearDisplay();
  display.drawRect(0, 0, 128, 64, SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(6, 5);
  display.print("Meteo ESP32");
  display.drawFastHLine(0, 16, 128, SSD1306_WHITE);

  display.setTextSize(2);
  display.setCursor(8, 22);
  display.print(t, 1);
  display.print(" C");
  display.setCursor(8, 43);
  display.print(h, 0);
  display.print(" %");
  display.display();

  Serial.printf("T = %.1f C, H = %.0f %%\\n", t, h);
  delay(2000);
}
`,
);
