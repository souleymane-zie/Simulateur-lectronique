# Langage des sketchs supporté

Le sketch est écrit en **C++ Arduino** puis **transpilé en JavaScript** (il n'est pas compilé
pour l'ESP32). Le sous-ensemble ci-dessous couvre la grande majorité des sketchs débutants et
intermédiaires. Implémentation : `src/core/mcu/arduino/transpiler.ts` et `runtime.ts`.

## Syntaxe supportée

- Fonctions : `void setup()`, `void loop()`, fonctions utilisateur avec paramètres (valeurs par
  défaut incluses) et valeur de retour. Les prototypes sont ignorés.
- Types : `int long short byte word bool boolean char float double String size_t auto`,
  `uint8_t … int64_t`, qualificatifs `const static volatile unsigned signed`, pointeurs `char*`.
- Variables globales et locales, non initialisées → `0` / `false` / `""`.
- Tableaux 1D et 2D : `int t[] = {1, 2};`, `int buf[8];`, `int m[2][3];`,
  `sizeof(t) / sizeof(t[0])`.
- `#define NOM valeur`, `#define F(x) (expr)` ; `#include` ignorés (les bibliothèques
  supportées sont intégrées).
- Contrôle : `if/else`, `for`, `while`, `do…while`, `switch`, `break`, `continue`, ternaire.
- Littéraux : `1000UL`, `1.5f`, `0xFF`, `0b1010`, `'a'` (converti en code numérique, sauf dans
  `Serial.print('x')`).
- Casts : `(int)x`, `int(x)`, `(float)x`. Division entière : `int x = a / b;` est tronquée.

## API Arduino

| Domaine       | Fonctions                                                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GPIO          | `pinMode`, `digitalWrite`, `digitalRead` (`INPUT`, `OUTPUT`, `INPUT_PULLUP`, `INPUT_PULLDOWN`)                                                     |
| Analogique    | `analogRead` (12 bits, 0–4095), `analogReadMilliVolts`, `analogWrite` (8 bits, 1 kHz), `dacWrite`                                                  |
| LEDC (ESP32)  | core 3.x : `ledcAttach`, `ledcWrite(pin, duty)`, `ledcWriteTone`, `ledcDetach` ; core 2.x : `ledcSetup`, `ledcAttachPin`, `ledcWrite(canal, duty)` |
| Son           | `tone(pin, freq[, durée])`, `noTone`                                                                                                               |
| Temps         | `delay`, `delayMicroseconds`, `millis`, `micros`, `yield`                                                                                          |
| Interruptions | `attachInterrupt(digitalPinToInterrupt(p), isr, RISING/FALLING/CHANGE)`, `detachInterrupt`                                                         |
| Série         | `Serial.begin/print/println/printf/write/available/read/peek/readString/readStringUntil/parseInt/parseFloat`                                       |
| Maths         | `map`, `constrain`, `min`, `max`, `abs`, `sq`, `sqrt`, `pow`, `sin`, `cos`, `tan`, `atan2`, `fmod`, `random`, `randomSeed`, `isnan`, `bitRead`…    |
| Constantes    | `HIGH LOW LED_BUILTIN(2) PI A0… T0… DAC1 DAC2 DEC HEX BIN`                                                                                         |

## Bibliothèques

| Bibliothèque                            | Classe                         | Méthodes                                                                                                                                                                                                                                         |
| --------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ESP32Servo.h` / `Servo.h`              | `Servo`                        | `attach(pin[, min, max])`, `write(angle)`, `writeMicroseconds`, `read`, `detach`                                                                                                                                                                 |
| `DHT.h`                                 | `DHT`                          | `DHT dht(pin, DHT22)`, `begin`, `readTemperature([F])`, `readHumidity`, `computeHeatIndex`                                                                                                                                                       |
| `Wire.h`                                | objet `Wire`                   | `begin([sda, scl])` (21/22 par défaut), `beginTransmission`, `endTransmission` (scanner I2C)                                                                                                                                                     |
| `Adafruit_SSD1306.h` + `Adafruit_GFX.h` | `Adafruit_SSD1306`             | `begin(SSD1306_SWITCHCAPVCC, 0x3C)`, `clearDisplay`, `display`, `drawPixel`, `drawLine`, `drawRect`, `fillRect`, `drawCircle`, `fillCircle`, `drawTriangle`, `setCursor`, `setTextSize`, `setTextColor`, `print/println/printf`, `invertDisplay` |
| `LiquidCrystal_I2C.h`                   | `LiquidCrystal_I2C`            | `LiquidCrystal_I2C lcd(0x27, 16, 2)`, `init/begin`, `backlight`, `noBacklight`, `clear`, `home`, `setCursor`, `print`, `write(223)` (°), `display/noDisplay`                                                                                     |
| `TM1637Display.h`                       | `TM1637Display`                | `TM1637Display d(CLK, DIO)`, `setBrightness`, `showNumberDec`, `showNumberDecEx` (deux-points `0b01000000`), `setSegments`, `encodeDigit`, `clear`                                                                                               |
| `Adafruit_NeoPixel.h`                   | `Adafruit_NeoPixel`            | `Adafruit_NeoPixel s(n, pin, NEO_GRB + NEO_KHZ800)`, `begin`, `show`, `setPixelColor`, `Color`, `ColorHSV`, `gamma32`, `fill`, `clear`, `setBrightness`, `numPixels`                                                                             |
| `Adafruit_BMP280.h`                     | `Adafruit_BMP280`              | `begin(0x76)`, `readTemperature`, `readPressure` (Pa), `readAltitude(hPa)`, `setSampling`                                                                                                                                                        |
| `OneWire.h` + `DallasTemperature.h`     | `OneWire`, `DallasTemperature` | `OneWire ow(pin)`, `DallasTemperature s(&ow)`, `begin`, `getDeviceCount`, `setResolution(9..12)`, `setWaitForConversion`, `requestTemperatures` (bloque 94 à 750 ms), `getTempCByIndex`, `getTempFByIndex`, `DEVICE_DISCONNECTED_C`              |
| `Stepper.h`                             | `Stepper`                      | `Stepper m(2048, IN1, IN3, IN2, IN4)`, `setSpeed(tr/min)`, `step(n)` (bloquant)                                                                                                                                                                  |
| `AccelStepper.h`                        | `AccelStepper`                 | `AccelStepper m(AccelStepper::FULL4WIRE ou HALF4WIRE, IN1, IN3, IN2, IN4)`, `setMaxSpeed`, `setAcceleration`, `setSpeed`, `moveTo`, `move`, `run`, `runSpeed`, `runToPosition`, `distanceToGo`, `currentPosition`, `stop`, `disableOutputs`      |
| `Adafruit_MPU6050.h`                    | `Adafruit_MPU6050`             | `begin([0x68])`, `setAccelerometerRange`, `setGyroRange`, `setFilterBandwidth`, `getEvent(&a, &g, &temp)` avec `sensors_event_t` (`a.acceleration.x` en m/s², `g.gyro.z` en rad/s, `temp.temperature`)                                           |

Les modules I2C sont trouvés s'ils sont **alimentés** (VCC/GND) et reliés à SDA **et** SCL du bus
choisi avec `Wire.begin`, à l'adresse réglée dans leurs propriétés. Sinon `begin()` renvoie
`false` et un avertissement explique pourquoi. L'adresse du MPU6050 dépend de sa broche AD0
(0x68 au niveau bas, 0x69 reliée à 3V3).

Le bus **1-Wire** du DS18B20 doit être tiré à 3V3 par une résistance (4,7 kΩ) : sans elle, les
capteurs ne répondent pas. Plusieurs DS18B20 peuvent partager la même broche (`ByIndex`).

Les bibliothèques **pas à pas** ne font que piloter les broches, comme les vraies : le modèle du
moteur suit les bobines alimentées. Avec un mauvais ordre de broches, il vibre sans tourner.
Les méthodes bloquantes (`step`, `runToPosition`, `requestTemperatures`) sont attendues
automatiquement par le transpileur (`ASYNC_METHODS`).

`pulseIn(pin, HIGH[, timeout])` simule l'écho d'un capteur **HC-SR04** dont la broche ECHO est
reliée à `pin` (durée = aller-retour à 343 m/s) ; sans capteur, il attend le délai et renvoie 0.

## Spécificités ESP32 simulées

- GPIO 34, 35, 36 (VP), 39 (VN) : **entrée seule**, pas de pull-up/pull-down (avertissement).
- GPIO 1 et 3 réservées à l'UART0 (moniteur série).
- `analogRead` uniquement sur les broches ADC (avertissement sinon).
- Sortie GPIO : 3,3 V avec ~30 Ω de résistance interne → une LED sans résistance déclenche
  l'avertissement de surintensité.

## Non supporté (pour l'instant)

- Classes / structs utilisateur, templates, pointeurs et références (sauf `char*` chaînes),
  `static` local (se comporte comme une variable locale normale).
- Méthodes de `String` (`s.length()`, `s.toInt()`…) : les chaînes sont des chaînes JavaScript
  (`s.length` sans parenthèses fonctionne).
- Division entière lors d'une **affectation** (`x = a / b;` hors déclaration) : non tronquée.
- Débordements d'entiers (`byte` > 255…).
- WiFi, Bluetooth, FreeRTOS (`xTaskCreate`), système de fichiers, EEPROM, SPI.
- Échanges I2C octet par octet (`Wire.write/read` vers un module) : les modules sont simulés au
  niveau bibliothèque.

Ces points sont suivis dans `docs/ROADMAP.md`.
