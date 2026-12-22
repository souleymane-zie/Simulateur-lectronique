# Feuille de route

Chaque tâche a un identifiant, une taille indicative (S ≤ ½ jour, M ≤ 2 jours, L > 2 jours), les
fichiers concernés et des critères d'acceptation. Les tâches d'un même lot sont **indépendantes**
sauf mention contraire : plusieurs agents peuvent travailler en parallèle.

**Règle** : une tâche = une branche = une PR. Cochez la case dans la PR qui la termine. `[~]` = partiellement fait.

## Lot 0 — Socle (fait)

- [x] Solveur DC (R, sources, diodes), netlist, rails d'alimentation
- [x] Simulator ESP32 : GPIO, pull-up/down, ADC 12 bits, PWM moyenné, interruptions
- [x] Transpileur Arduino C++ → JS asynchrone + runtime (Serial, LEDC, tone, Servo, DHT)
- [x] Worker de simulation, horloges temps réel / virtuelle
- [x] Éditeur : palette, glisser-déposer, fils avec coudes, rotation, zoom, inspecteur
- [x] 10 composants, 10 exemples testés, moniteur série bidirectionnel, son des buzzers
- [x] CI (typecheck, lint, tests, build)

## Lot 0b — Modules IoT (fait)

- [x] Afficheurs : OLED SSD1306, LCD 16×2 I2C, TM1637, anneau NeoPixel
- [x] Capteurs : HC-SR04, PIR, humidité du sol, gaz MQ-2, BMP280
- [x] Actionneurs : relais, moteur DC + pont en H
- [x] Bibliothèques : Wire, Adafruit_SSD1306/GFX, LiquidCrystal_I2C, TM1637Display, Adafruit_NeoPixel, Adafruit_BMP280, pulseIn
- [x] 8 exemples IoT testés

## Lot 1 — Expérience d'édition

- [ ] **E1 (M) Éditeur de code CodeMirror 6** — coloration C++, autocomplétion de l'API
      Arduino, marqueurs d'erreur à la ligne. `editor/CodeEditor.tsx`. Critère : erreurs de
      compilation affichées sur la bonne ligne.
- [ ] **E2 (S) Annuler / Rétablir** (Ctrl+Z / Ctrl+Y) sur les modifications du circuit.
      `editor/store.ts` (historique de `project`). Critère : test unitaire du store.
- [ ] **E3 (M) Déplacer les coudes d'un fil** et insérer un coude sur un segment existant.
      `editor/Canvas.tsx`, `geometry.ts`.
- [ ] **E4 (S) Copier / coller / dupliquer** des composants (Ctrl+C/V/D), sélection multiple
      au rectangle.
- [ ] **E5 (S) Partage par URL** : projet compressé dans le hash (`#p=...`), bouton
      « Copier le lien ». Critère : ouverture d'un lien restaure le projet.
- [ ] **E6 (M) Plaque d'essai (breadboard)** : composant `breadboard` avec
      `internalConnections` par rangée + accrochage des pattes aux trous.
- [ ] **E7 (S) Mise en évidence du net** au survol d'une broche (toutes les broches reliées).
- [ ] **E8 (M) Routage des fils amélioré** (éviter les composants, A* sur grille).
- [x] **E9 (S) Mode sombre/clair** — fait (bouton ☀️/🌙, mémorisé) ; reste : interface
      responsive (tablette).
- [x] **E10 (L) Vue 3D réaliste** (three.js, chargée à la demande) : composants texturés par
      leur vue SVG en direct, LED lumineuses, fils et connecteurs Dupont, ombres.
- [x] **E11 (M) Vue 3D : modèles dédiés** dans `editor/scene3d/parts3d.ts` (`MODULES`) — fait :
      servo (palonnier animé), potentiomètre (bouton réglable à la souris), relais (boîtier,
      bornier, voyant), capteurs (`sensors3d.ts` : DHT22, DS18B20 TO-92, photorésistance
      surélevés sur leurs pattes ; dôme de Fresnel du PIR qui rougit à la détection, MQ-2 avec
      capot grillagé et voyants, puces des BMP280 / MPU6050 / sonde de sol) ; écrans en relief rétroéclairés, moteurs et anneau WS2812 en volume, fils qui contournent les
      composants (`wiring3d.ts`), étiquettes de valeurs
      au-dessus des capteurs pendant la simulation (`sensorLabel.ts`).

## Lot 2 — Composants

Suivre `docs/ADDING_A_PART.md` ; chaque composant avec un exemple et un test.

- [ ] **P1 (S) Interrupteur à glissière** et **interrupteur DIP**.
- [ ] **P2 (M) Afficheur 7 segments** (1 digit cathode/anode commune), puis 4 digits.
- [ ] **P3 (M) Barre de LEDs / bargraph 10 segments**.
- [x] **P4 (L) Écran OLED SSD1306 I2C** (128×64) : classe `Adafruit_SSD1306` +
      `Adafruit_GFX` minimale (texte, pixels, lignes, rectangles), rendu canvas. Nécessite R1.
- [x] **P5 (L) LCD 16×2 I2C** (`LiquidCrystal_I2C`). Nécessite R1.
- [x] **P6 (M) Capteur ultrason HC-SR04** (`pulseIn` sur ECHO, distance réglable). Nécessite R3.
- [x] **P7 (S) Capteur PIR (HC-SR501)** : sortie numérique, bouton « mouvement ».
- [x] **P8 (M) Bande NeoPixel WS2812** (`Adafruit_NeoPixel`), rendu des couleurs.
- [x] **P9 (S) Relais 1 canal** avec LED d'état et contact simulé (COM/NO/NC).
- [x] **P10 (M) Moteur DC + driver L298N / pont en H**, vitesse selon PWM.
- [ ] **P11 (S) Joystick analogique** (2 axes + bouton).
- [ ] **P12 (M) Clavier matriciel 4×4** (`Keypad`) — nécessite une simulation des
      connexions ligne/colonne (interrupteurs dans `stamp`).
- [ ] **P13 (S) Capteur de température analogique (LM35 / thermistance NTC)**.
- [x] **P14 (M) Capteur DS18B20** (OneWire + DallasTemperature).
- [x] **P15 (M) Moteur pas à pas 28BYJ-48 + ULN2003** (`Stepper`, `AccelStepper`).
- [x] **P16 (M) Accéléromètre/gyroscope MPU6050** (I2C, `Adafruit_MPU6050`).
- [ ] **P17 (S) Capteur de pluie / niveau d'eau** (analogique + DOUT), **capteur de flamme**.
- [ ] **P18 (M) Lecteur RFID RC522** (SPI) — nécessite un bus SPI.
- [ ] **P19 (M) Écran TFT ILI9341** (SPI, `Adafruit_ILI9341`).

## Lot 3 — Runtime / langage

- [~] **R1 (M) Bibliothèque `Wire` (I2C) au niveau bus** — fait : choix des broches, scanner, modules au niveau bibliothèque ; reste : échanges octet par octet : `Wire.begin(sda, scl)`,
  `beginTransmission/write/endTransmission/requestFrom/read`, routage vers les composants
  I2C reliés à SDA/SCL via `findPeripheral` et un registre d'adresses.
- [ ] **R2 (M) Méthodes de `String`** : envelopper les chaînes dans une classe `ArduinoString`
      (`length()`, `toInt()`, `substring`, `indexOf`, `equals`, `concat`…).
- [~] **R3 (S) `pulseIn`, `shiftOut`, `shiftIn`** — fait : `pulseIn` (HC-SR04)
- [ ] **R4 (M) Classes et structs utilisateur** dans le transpileur.
- [ ] **R5 (S) Arithmétique entière fidèle** : troncature des affectations entières,
      débordement des `byte`/`int16_t`.
- [ ] **R6 (M) FreeRTOS minimal** : `xTaskCreate`, `vTaskDelay` (tâches = coroutines).
- [ ] **R7 (S) `EEPROM` / `Preferences`** persistés dans le projet.
- [ ] **R8 (M) WiFi simulé** : `WiFi.begin` réussit, `WiFi.localIP()`, et requêtes HTTP
      via `fetch` du navigateur (avec garde-fous).
- [ ] **R9 (S) Vitesse de simulation** réglable (pause, ×0.5, ×2) dans `RealtimeClock`.

## Lot 4 — Fidélité de l'émulation (long terme)

- [ ] **X1 (L) Étude** : compilation réelle avec `arduino-cli` (service serveur) + émulation
      Xtensa en WebAssembly (fork QEMU d'Espressif) ou ESP32-C3 (RISC-V, plus simple à émuler).
      Livrable : document de décision dans `DECISIONS.md`.
- [ ] **X2 (L) Implémentation** d'un `McuHost` alimenté par l'émulateur, interchangeable avec
      le runtime transpilé.
- [ ] **X3 (L) Autres cartes** : Arduino Uno (AVR8 — émulateur existant `avr8js`),
      Raspberry Pi Pico (RP2040), ESP32-C3.
- [ ] **X4 (M) Solveur transitoire** : condensateurs, inductances, pas de temps (circuits RC,
      anti-rebond matériel).

## Lot 5 — Produit

- [x] **D1 (S) Déploiement** sur Vercel (`vercel.json`, intégration GitHub).
- [ ] **D2 (M) Tests de bout en bout Playwright** (charger chaque exemple, simuler, capture).
- [ ] **D3 (M) Internationalisation** (fr par défaut, en).
- [ ] **D4 (L) Comptes et sauvegarde en ligne des projets**.
- [ ] **D5 (M) Tutoriels guidés** pas à pas dans l'interface.
