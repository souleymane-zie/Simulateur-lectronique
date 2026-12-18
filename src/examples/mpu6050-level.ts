import { esp32, example, w } from './helpers';

export default example(
  'mpu6050-level',
  'Niveau à bulle MPU6050 + OLED',
  'avancé',
  'L’accéléromètre MPU6050 et l’écran OLED partagent le bus I2C (SDA = GPIO21, SCL = GPIO22). Inclinez le capteur avec « Roulis » et « Tangage » dans « Contrôles ».',
  [esp32(), { id: 'oled', type: 'ssd1306', x: 300, y: 40 }, { id: 'imu', type: 'mpu6050', x: 320, y: 230 }],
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
    w('imu:VCC', 'esp:3V3', 'red'),
    w('imu:GND', 'esp:GND.2', 'black'),
    w('imu:SCL', 'esp:D22', 'yellow', [
      [350, 305],
      [290, 305],
      [290, 140],
    ]),
    w('imu:SDA', 'esp:D21', 'blue', [
      [360, 298],
      [300, 298],
      [300, 185],
    ]),
  ],
  `
#include <Wire.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_SSD1306.h>

Adafruit_MPU6050 mpu;
Adafruit_SSD1306 display(128, 64, &Wire, -1);

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  if (!mpu.begin()) {                       // adresse 0x68 (AD0 au niveau bas)
    Serial.println("MPU6050 absent !");
    while (true) delay(1000);
  }
  mpu.setAccelerometerRange(MPU6050_RANGE_2_G);
  mpu.setGyroRange(MPU6050_RANGE_250_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
}

void loop() {
  sensors_event_t a, g, temp;
  mpu.getEvent(&a, &g, &temp);

  // Inclinaison calculée à partir de la gravité (m/s²).
  float ax = a.acceleration.x, ay = a.acceleration.y, az = a.acceleration.z;
  float roll = atan2(ay, az) * 180.0 / PI;
  float pitch = atan2(-ax, sqrt(ay * ay + az * az)) * 180.0 / PI;

  display.clearDisplay();
  display.drawCircle(32, 32, 28, SSD1306_WHITE);
  display.drawCircle(32, 32, 7, SSD1306_WHITE);
  int bx = 32 + constrain(roll, -45, 45) * 21 / 45;
  int by = 32 + constrain(pitch, -45, 45) * 21 / 45;
  display.fillCircle(bx, by, 5, SSD1306_WHITE);

  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(70, 8);
  display.print("X ");
  display.print(roll, 0);
  display.setCursor(70, 22);
  display.print("Y ");
  display.print(pitch, 0);
  display.setCursor(70, 40);
  display.print(temp.temperature, 1);
  display.print(" C");
  bool flat = abs(roll) < 2 && abs(pitch) < 2;
  display.setCursor(70, 54);
  display.print(flat ? "A PLAT" : "");
  display.display();

  Serial.printf("Roulis : %.1f  Tangage : %.1f  Gyro Z : %.2f rad/s\\n", roll, pitch, g.gyro.z);
  delay(100);
}
`,
);
