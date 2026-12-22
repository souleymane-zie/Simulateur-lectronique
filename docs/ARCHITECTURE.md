# Architecture

## Vue d'ensemble

```
┌──────────────────────── Thread principal (React) ────────────────────────┐
│  Toolbar · Palette · Inspector · Canvas (SVG) · CodeEditor · SerialMonitor │
│                         │  store zustand (editor/store.ts)                │
│                         ▼                                                 │
│                    SimClient ── postMessage ──┐        ▲ snapshots 30 i/s │
└───────────────────────────────────────────────┼────────┼──────────────────┘
                                                ▼        │
┌──────────────────────────── Web Worker (worker/sim.worker.ts) ───────────┐
│   SketchRunner (runtime Arduino)  ◄── McuHost ──►  Simulator             │
│     └ sketch transpilé (async JS)                    ├ Netlist            │
│                                                       ├ stamp() des parts  │
│                                                       ├ solveCircuit()     │
│                                                       └ read() des parts   │
└──────────────────────────────────────────────────────────────────────────┘
```

Arrêter la simulation = `worker.terminate()`. Une boucle infinie dans le sketch ne peut donc
jamais geler l'interface.

## 1. Le projet (`core/circuit/types.ts`)

Un `Project` contient des `PartInstance` (type, position, rotation, props), des `Wire`
(broche → broche, coudes optionnels) et le code du sketch. Voir `PROJECT_FORMAT.md`.

## 2. La netlist (`core/circuit/netlist.ts`)

Union-find sur les clés `"partId:pin"`. Sont fusionnées :

- les deux extrémités de chaque fil ;
- les `internalConnections` d'un modèle (broches reliées en interne) ;
- les broches ayant un `net` global (`GND`, `3V3`, `5V`) avec le rail correspondant.

Chaque groupe devient un nœud numéroté ; le groupe de GND devient le nœud de référence `-1`.

## 3. Le solveur (`core/circuit/solver.ts`)

Analyse nodale en continu (DC). Trois éléments suffisent pour l'instant :

| Élément | Modèle                                                   | Usage                      |
| ------- | -------------------------------------------------------- | -------------------------- |
| `R`     | résistance                                               | résistances, boutons, LDR… |
| `S`     | source de Thévenin vers la masse (V + R série) → Norton  | GPIO, pull-ups, rails      |
| `D`     | diode linéaire par morceaux (bloquée / Vf + Ron), itérée | LED                        |

Une conductance `GMIN` vers la masse sur chaque nœud évite les matrices singulières (nœuds
flottants). L'état des diodes est itéré jusqu'à stabilité (≤ 30 itérations). Élimination de
Gauss avec pivot partiel : largement suffisant pour quelques dizaines de nœuds.

**PWM** : si une GPIO fait du PWM, le circuit est résolu sur 16 phases et les tensions/courants
sont moyennés. Une LED en PWM 50 % reçoit donc la moitié du courant moyen. La fréquence est
transmise aux composants via `ReadContext.signal()` (servo, buzzer).

## 4. Le Simulator (`core/sim/Simulator.ts`)

- Garde l'état des GPIO (mode, niveau, PWM) et les entrées utilisateur des composants.
- Implémente `McuHost` : `pinMode`, `digitalWrite`, `digitalRead`, `analogVoltage`, `setPwm`,
  `findPeripheral`, `attachInterrupt`…
- Résolution **paresseuse** : une modification marque le circuit « sale », il est recalculé à la
  prochaine lecture (digitalRead, snapshot, point de préemption).
- Après chaque résolution : appelle `read()` de chaque composant (état visuel) et détecte les
  fronts pour les interruptions.
- Émet des `Diagnostic` (ex. « GPIO34 est en entrée seule », surintensité…).

## 5. Le microcontrôleur (`core/mcu/`)

### Transpileur (`arduino/transpiler.ts`)

Transformations textuelles d'un sous-ensemble de C++ Arduino vers du JavaScript asynchrone :
masquage des chaînes/commentaires, types → `let/const`, fonctions → `async function`, `await`
devant les appels utilisateur et `delay`, `await __yield()` au début de chaque boucle,
tableaux, `#define`, casts, littéraux caractère… Voir `SKETCH_LANGUAGE.md`.

### Runtime (`arduino/runtime.ts`)

`SketchRunner` compile le code transpilé avec `new Function(...api)` puis exécute `setup()` et
`loop()` en boucle. L'API (constantes, `Serial`, `Servo`, `DHT`, LEDC…) est construite dans
`createApi()`. Les ISR d'interruption sont mises en file et exécutées aux points de préemption.

### Bibliothèques de modules (`arduino/libs/`)

Une bibliothèque par fichier (`ssd1306.ts`, `lcd.ts`, `tm1637.ts`, `neopixel.ts`, `bmp280.ts`,
`wire.ts`…), enregistrée dans `libs/index.ts` (`LIBRARY_CLASSES` + `createLibraries`). Elles
reçoivent un `LibContext` (`host`, `clock`, broches du bus I2C) et retrouvent le composant relié
avec `host.findPeripheral(s)`. Les modules « intelligents » ne sont pas simulés bit à bit :

- **entrée** : la bibliothèque lit `peripheral.inputs` (ex. pression du BMP280) ;
- **sortie** : la bibliothèque écrit dans `peripheral.memory` (image de l'OLED, texte du LCD,
  couleurs des NeoPixel) ; `model.read()` renvoie ces données dans l'état, la vue les dessine.

`Simulator.snapshot()` recalcule toujours les états (même sans changement électrique) pour que
ces écritures apparaissent.

### Horloges (`sim/clock.ts`)

- `RealtimeClock` : `delay()` = `setTimeout`, `millis()` = temps réel ; `yield()` rend la main
  toutes les ~8 ms.
- `VirtualClock` : file d'événements ; `runUntil(ms)` avance le temps. Utilisée par les tests
  (`src/test/harness.ts`) : 3 s de simulation s'exécutent en quelques millisecondes.

## 6. Les composants (`parts/`)

Voir `ADDING_A_PART.md`. Contrat : `PartModel` (données, `stamp`, `read`) et `PartView` (SVG).

**Composants à rétroaction** (relais) : l'état de la bobine dépend d'une tension qui n'est connue
qu'après résolution. `read()` met à jour `memory` et appelle `ctx.requestResolve()` ; le
Simulator relance alors `stamp` + résolution (5 fois au plus).
Les entrées interactives (`inputsSchema`) sont pilotées soit directement sur le dessin (clic,
molette), soit par le panneau « Contrôles » de l'inspecteur.

## 7. L'interface (`editor/`)

- `store.ts` : état unique zustand (projet, sélection, fil en cours, vue, état de simulation).
  Sauvegarde automatique dans `localStorage`.
- `Canvas.tsx` : SVG avec zoom/déplacement, glisser-déposer depuis la palette, tracé de fils
  (`geometry.ts` : positions des broches avec rotation et routage orthogonal).
- `audio.ts` : son des buzzers via WebAudio.
- Thème clair / sombre : variables CSS sous `:root[data-theme]` (`styles.css`), choix mémorisé
  dans `localStorage` avec le mode de vue (`theme`, `viewMode` dans le store).
- `scene3d/` : **vue 3D réaliste** (three.js), chargée à la demande (`React.lazy`) pour ne pas
  alourdir le chargement initial.
  - `partTexture.ts` rend la vue SVG de chaque composant (la même qu'en 2D) dans un canvas ;
    redessinée quand l'état de simulation change, elle sert de texture (écrans, LED, aiguilles
    sont donc à jour en 3D sans code spécifique).
  - `modules3d.ts` : modules sur circuit imprimé. Plaque extrudée dont le dessus reprend la
    vue 2D, volumes (`extras` : bloc, écran rétroéclairé, cylindre, dôme, voyant…) et barrette.
  - `parts3d.ts` : table `MODULES` des modules et composants modélisés à la main (LED,
    résistance, buzzer, servo, potentiomètre, moteurs, anneau WS2812).
  - `sensors3d.ts` : capteurs debout (DHT22, DS18B20, photorésistance) sur pattes coudées.
  - `common3d.ts` : briques partagées (matériaux, texture vivante, pattes, halo, `Connector`).
  - `wiring3d.ts` : tracé des fils, **calcul pur et testé**. Câblage orthogonal : segments
    parallèles aux axes et angles droits, trouvés par un A* qui contourne les composants et
    écarte les fils parallèles ; un croisement se fait par un petit pont vertical. Le tracé 3D
    est indépendant du tracé 2D ; il passe au voisinage des coudes ajoutés par l'utilisateur.
  - `sensorLabel.ts` : texte des étiquettes affichées au-dessus des capteurs (généré depuis
    `inputsSchema`) ; `world.ts` les place en HTML par-dessus la scène.
  - `world.ts` : scène (table, éclairage, ombres), connecteurs Dupont, cadrage, interactions.

## Évolutions prévues de l'architecture

- Remplacer/compléter le transpileur par une **émulation réelle** (binaire compilé par
  `arduino-cli` côté serveur, exécuté par un émulateur Xtensa/RISC-V en WebAssembly) en
  implémentant la même interface `McuHost`.
- Ajouter des éléments dynamiques au solveur (condensateur, inductance) avec un pas de temps.
- Bus numériques (I2C, SPI, UART) au niveau des nets pour les écrans et capteurs.
