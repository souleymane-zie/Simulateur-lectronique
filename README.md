# ⚡ SimuLab — Simulateur électronique pour microcontrôleurs

Application web pour **concevoir et simuler des circuits à microcontrôleur directement dans le
navigateur**, inspirée de [Wokwi](https://wokwi.com) et de Tinkercad Circuits. On commence par
l'**ESP32** : placez des composants, reliez-les par des fils, écrivez votre sketch Arduino et
lancez la simulation.

![Capture : station météo DHT22 en simulation](docs/screenshot.png)

## Démarrage

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + lint + tests
```

Node 20 ou plus récent est requis.

## Déploiement (Vercel)

Le fichier `vercel.json` configure le build (Vite → `dist/`). Sur [vercel.com](https://vercel.com) :
**Add New… → Project → importer ce dépôt GitHub → Deploy**. Chaque push sur `main` est alors
déployé en production, et chaque pull request obtient une URL de prévisualisation.

## Fonctionnalités

- **ESP32 DevKit V1** (30 broches) : GPIO, pull-up/pull-down internes, ADC 12 bits, PWM
  (`analogWrite`, LEDC), `tone`, interruptions, LED intégrée, moniteur série bidirectionnel.
- **Simulation électrique réaliste** : solveur de circuit (loi d'Ohm, diodes), une LED sans
  résistance déclenche un avertissement de surintensité, ponts diviseurs, pull-ups…
- **Sketchs Arduino** (sous-ensemble du C++) avec les bibliothèques `Servo`, `DHT`, `Wire` (I2C),
  `Adafruit_SSD1306`/GFX, `LiquidCrystal_I2C`, `TM1637Display`, `Adafruit_NeoPixel`, `Adafruit_BMP280`,
  `OneWire` + `DallasTemperature`, `Stepper`, `AccelStepper`, `Adafruit_MPU6050`.
- **Éditeur visuel** : glisser-déposer, fils colorés avec coudes, rotation, zoom, inspecteur
  de propriétés, contrôles interactifs pendant la simulation (bouton, potentiomètre, capteurs :
  cliquez un capteur, puis réglez sa valeur au curseur ou au clavier — valeurs négatives et
  virgule décimale acceptées).
- **Vue 3D réaliste** (bouton **2D / 3D**) : le montage sur une table d'atelier, LED qui
  éclairent, écrans animés, capteurs, servo, potentiomètre et relais modélisés en volume,
  fils Dupont, ombres ; rotation et zoom à la souris, clic sur un
  composant pour afficher ses contrôles, valeurs affichées au-dessus des capteurs.
- **Mode clair / sombre** (bouton ☀️/🌙), mémorisé dans le navigateur.
- **Sauvegarde automatique**, import / export JSON.

## Composants disponibles

| Composant              | Type            | Interaction pendant la simulation    |
| ---------------------- | --------------- | ------------------------------------ |
| ESP32 DevKit V1        | `esp32-devkit`  | —                                    |
| LED (6 couleurs)       | `led`           | —                                    |
| LED RVB                | `rgb-led`       | —                                    |
| Résistance             | `resistor`      | —                                    |
| Bouton poussoir        | `pushbutton`    | clic maintenu                        |
| Potentiomètre          | `potentiometer` | molette / glisser vertical / curseur |
| Buzzer passif          | `buzzer`        | son réel (WebAudio)                  |
| Servomoteur SG90       | `servo`         | —                                    |
| DHT22 (temp./humidité) | `dht22`         | curseurs température et humidité     |
| Photorésistance (LDR)  | `photoresistor` | curseur d'éclairement                |
| Écran OLED SSD1306 I2C | `ssd1306`       | —                                    |
| Écran LCD 16×2 I2C     | `lcd1602-i2c`   | —                                    |
| Afficheur TM1637       | `tm1637`        | —                                    |
| Anneau NeoPixel WS2812 | `neopixel-ring` | —                                    |
| Ultrason HC-SR04       | `hc-sr04`       | curseur de distance                  |
| Détecteur PIR          | `pir`           | case « mouvement détecté »           |
| Humidité du sol        | `soil-moisture` | curseur d'humidité                   |
| Gaz MQ-2               | `mq2`           | curseur de concentration (ppm)       |
| Baromètre BMP280 I2C   | `bmp280`        | curseurs température et pression     |
| Module relais          | `relay`         | —                                    |
| Moteur DC + pont en H  | `dc-motor`      | —                                    |
| Thermomètre DS18B20    | `ds18b20`       | curseur de température               |
| Pas à pas 28BYJ-48     | `stepper-28byj` | —                                    |
| MPU6050 (accél./gyro)  | `mpu6050`       | inclinaison, rotation, température   |

## Exemples prêts à l'emploi

Menu **📚 Exemples** : Blink · Bouton et LED · Variateur PWM au potentiomètre · Feu tricolore ·
Veilleuse automatique (LDR) · Servomoteur piloté · Station météo DHT22 · Mélodie au buzzer ·
Arc-en-ciel LED RVB (LEDC) · Compteur d'appuis par interruption.

Exemples **IoT** : Station météo sur OLED · Baromètre BMP280 sur LCD I2C · Chronomètre TM1637 ·
Anneau NeoPixel · Radar de recul HC-SR04 · Éclairage automatique PIR + relais · Arrosage
automatique (humidité du sol + pompe) · Détecteur de gaz MQ-2 · Thermomètre 1-Wire DS18B20 ·
Moteur pas à pas 28BYJ-48 · Niveau à bulle MPU6050 + OLED.

## Documentation

| Document                                           | Contenu                                      |
| -------------------------------------------------- | -------------------------------------------- |
| [AGENTS.md](AGENTS.md)                             | Guide de contribution (agents IA et humains) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)       | Fonctionnement interne du simulateur         |
| [docs/ADDING_A_PART.md](docs/ADDING_A_PART.md)     | Ajouter un composant pas à pas               |
| [docs/SKETCH_LANGUAGE.md](docs/SKETCH_LANGUAGE.md) | Sous-ensemble Arduino/C++ supporté           |
| [docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md)   | Format JSON des projets                      |
| [docs/ROADMAP.md](docs/ROADMAP.md)                 | Tâches à réaliser, par lots                  |
| [docs/DECISIONS.md](docs/DECISIONS.md)             | Décisions d'architecture                     |

## Limites actuelles

Le sketch est transpilé en JavaScript (pas de compilation réelle pour l'ESP32), le solveur est
en courant continu (pas de condensateurs) et une seule carte est simulée par projet. Voir la
[feuille de route](docs/ROADMAP.md) pour la suite.
