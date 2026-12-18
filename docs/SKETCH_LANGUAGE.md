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

| Bibliothèque               | Classe  | Méthodes                                                                                   |
| -------------------------- | ------- | ------------------------------------------------------------------------------------------ |
| `ESP32Servo.h` / `Servo.h` | `Servo` | `attach(pin[, min, max])`, `write(angle)`, `writeMicroseconds`, `read`, `detach`           |
| `DHT.h`                    | `DHT`   | `DHT dht(pin, DHT22)`, `begin`, `readTemperature([F])`, `readHumidity`, `computeHeatIndex` |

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
- WiFi, Bluetooth, FreeRTOS (`xTaskCreate`), système de fichiers, EEPROM, I2C (`Wire`), SPI.

Ces points sont suivis dans `docs/ROADMAP.md`.
