# AGENTS.md — Guide pour les agents IA (et les humains)

Ce fichier est la **source de vérité** pour toute personne ou agent qui travaille sur ce dépôt.
Lisez-le en entier avant de modifier le code. `CLAUDE.md` ne fait que l'importer.

## Le projet en une phrase

**SimuLab** est un simulateur web de microcontrôleurs (ESP32 en premier) façon Wokwi / Tinkercad
Circuits : on place des composants, on les relie par des fils, on écrit un sketch Arduino, et on
simule le tout dans le navigateur.

## Commandes

| Commande            | Rôle                                                        |
| ------------------- | ----------------------------------------------------------- |
| `npm install`       | Installer les dépendances (Node ≥ 20, voir `.nvmrc`)        |
| `npm run dev`       | Serveur de développement Vite (http://localhost:5173)       |
| `npm test`          | Tests unitaires et d'intégration (Vitest, Node, ~2 s)       |
| `npm run typecheck` | Vérification TypeScript stricte                             |
| `npm run lint`      | ESLint                                                      |
| `npm run format`    | Prettier (à lancer avant de committer)                      |
| `npm run check`     | typecheck + lint + test — **doit passer avant tout commit** |
| `npm run build`     | Build de production dans `dist/`                            |

## Architecture (résumé — détails dans `docs/ARCHITECTURE.md`)

```
src/
├── core/                    # Moteur de simulation — PUR TypeScript, sans React ni DOM
│   ├── circuit/             #   types du projet, netlist (union-find), solveur DC (analyse nodale)
│   ├── mcu/                 #   microcontrôleur
│   │   ├── host.ts          #     interface McuHost : seul pont entre le code MCU et le circuit
│   │   ├── esp32/           #     caractéristiques de l'ESP32 (GPIO, ADC, constantes)
│   │   └── arduino/         #     transpileur C++→JS + runtime de l'API Arduino
│   │       └── libs/        #       bibliothèques de modules (OLED, LCD, NeoPixel, BMP280, Wire…)
│   └── sim/                 #   Simulator (relie GPIO ↔ circuit) et horloges (temps réel / virtuel)
├── parts/                   # Un dossier par composant : model.ts (pur) + view.tsx (SVG React)
│   ├── models.ts            #   registre des modèles (chargé par le worker)
│   └── views.ts             #   registre des vues (thread principal)
├── examples/                # Projets prêts à l'emploi (un fichier par exemple)
├── worker/                  # Web Worker qui héberge la simulation + protocole de messages
├── editor/                  # Interface : store zustand, Canvas SVG, panneaux
│   └── scene3d/             #   vue 3D (three.js, chargée à la demande)
└── test/harness.ts          # Banc d'essai : exécute un projet en temps virtuel dans les tests
```

Flux d'exécution : UI → `SimClient` → **Worker** (`Simulator` + `SketchRunner`) → snapshots (~30 i/s) → UI.

## Règles d'or

1. **`src/core/` et `src/parts/*/model.ts` restent purs** : aucun import de React, du DOM, de
   `window` ou de `document`. Ils tournent dans le worker et dans les tests Node.
2. **Le runtime Arduino ne parle au circuit que via `McuHost`** (`src/core/mcu/host.ts`). Cela
   permettra de brancher plus tard un vrai émulateur de CPU sans toucher au reste.
3. **Tout nouveau comportement est testé.** Utilisez `startProject()` de `src/test/harness.ts`
   pour des tests d'intégration rapides en temps virtuel (voir `src/examples/examples.test.ts`).
4. **Chaque exemple doit passer `examples.test.ts`** (structure valide + 3 s de simulation sans
   avertissement). Ajoutez un test de comportement pour tout nouvel exemple.
5. **Langue** : interface, docs et commentaires en **français** ; identifiants de code en anglais.
6. **Pas de dépendance lourde sans justification** (noter la décision dans `docs/DECISIONS.md`).
7. **Petits commits ciblés**, message au format `type(portée): description`
   (ex. `feat(parts): ajoute l'afficheur 7 segments`, `fix(transpiler): gère les casts`).
8. Ne modifiez pas le format de projet (`Project`, `version: 1`) sans migration — voir
   `docs/PROJECT_FORMAT.md`.

## Recettes fréquentes

- **Ajouter un composant** → `docs/ADDING_A_PART.md` (modèle, vue, registres, test).
- **Ajouter une fonction Arduino** → `src/core/mcu/arduino/runtime.ts` (`createApi`), tester
  dans `runtime.test.ts`.
- **Ajouter une bibliothèque de module** (écran, capteur…) → un fichier dans
  `src/core/mcu/arduino/libs/`, l'enregistrer dans `libs/index.ts` (`LIBRARY_CLASSES` et
  `createLibraries`), tester dans `libs/libs.test.ts`. Documenter dans
  `docs/SKETCH_LANGUAGE.md`.
- **Ajouter un exemple** → nouveau fichier dans `src/examples/`, l'enregistrer dans
  `src/examples/index.ts`, ajouter un test de comportement dans `examples.test.ts`.
- **Corriger une construction C++ non supportée** → `src/core/mcu/arduino/transpiler.ts` +
  cas de test dans `transpiler.test.ts`.

## Vérifier visuellement

Chromium + Playwright sont disponibles dans l'environnement cloud. Lancez `npm run dev`, puis un
script Playwright qui charge un exemple (`select` de la barre d'outils), clique sur
`button.run` et prend une capture. Les broches sont des `circle.pin` dont le `<title>` vaut
`"<partId> · <libellé>"`.

## Où trouver du travail

`docs/ROADMAP.md` liste les tâches par lot avec des critères d'acceptation. Prenez une tâche,
indiquez-la dans votre PR, cochez-la quand elle est fusionnée. Les décisions d'architecture
importantes vont dans `docs/DECISIONS.md`.

## Limites connues (à garder en tête)

- Le code n'est **pas compilé** pour Xtensa : il est transpilé en JavaScript (sous-ensemble du
  C++ Arduino, voir `docs/SKETCH_LANGUAGE.md`). Une émulation réelle est prévue (ROADMAP, lot 4).
- Le solveur est **DC** (pas de condensateurs/inductances, pas de transitoires). Le PWM est
  moyenné sur 16 phases.
- Une seule carte microcontrôleur simulée par projet.
- Les protocoles (1-Wire du DHT, I2C, SPI) sont simulés au niveau bibliothèque, pas bit à bit.
