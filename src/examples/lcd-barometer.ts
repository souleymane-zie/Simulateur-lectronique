import { esp32, example, w } from './helpers';

export default example(
  'lcd-barometer',
  'Baromètre BMP280 sur écran LCD I2C',
  'intermédiaire',
  'Deux modules sur le même bus I2C : un BMP280 (pression, température) et un écran LCD 16×2. Modifiez la pression dans « Contrôles ».',
  [
    esp32(),
    { id: 'lcd1', type: 'lcd1602-i2c', x: 320, y: 30 },
    { id: 'bmp1', type: 'bmp280', x: 330, y: 200 },
  ],
  [
    w('lcd1:SDA', 'esp:D21', 'blue'),
    w('lcd1:SCL', 'esp:D22', 'yellow'),
    w('lcd1:VCC', 'esp:VIN', 'red', [
      [290, 65],
      [290, 395],
      [85, 395],
      [85, 335],
    ]),
    w('lcd1:GND', 'esp:GND.2', 'black', [
      [280, 55],
      [280, 320],
    ]),
    w('bmp1:SDA', 'esp:D21', 'blue', [[375, 185]]),
    w('bmp1:SCL', 'esp:D22', 'yellow', [
      [365, 280],
      [310, 280],
      [310, 150],
      [255, 150],
      [255, 140],
    ]),
    w('bmp1:VCC', 'esp:3V3', 'red'),
    w('bmp1:GND', 'esp:GND.2', 'black'),
  ],
  `
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Adafruit_BMP280.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
Adafruit_BMP280 bmp;

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  if (!bmp.begin(0x76)) {
    lcd.print("BMP280 absent !");
    while (true) delay(1000);
  }
  lcd.setCursor(0, 0);
  lcd.print("Barometre IoT");
  delay(1000);
}

void loop() {
  float t = bmp.readTemperature();
  float p = bmp.readPressure() / 100.0;   // Pa -> hPa
  float alt = bmp.readAltitude(1013.25);

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("T: ");
  lcd.print(t, 1);
  lcd.write(223);                          // symbole degré
  lcd.print("C");
  lcd.setCursor(0, 1);
  lcd.print("P: ");
  lcd.print(p, 0);
  lcd.print(" hPa");

  Serial.printf("T = %.1f C  P = %.1f hPa  Altitude = %.0f m\\n", t, p, alt);
  delay(1000);
}
`,
);
