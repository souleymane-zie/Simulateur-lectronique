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
- **Sketchs Arduino** (sous-ensemble du C++) avec les bibliothèques `Servo` et `DHT`.
- **Éditeur visuel** : glisser-déposer, fils colorés avec coudes, rotation, zoom, inspecteur
  de propriétés, contrôles interactifs pendant la simulation (bouton, potentiomètre, capteurs).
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

## Exemples prêts à l'emploi

Menu **📚 Exemples** : Blink · Bouton et LED · Variateur PWM au potentiomètre · Feu tricolore ·
Veilleuse automatique (LDR) · Servomoteur piloté · Station météo DHT22 · Mélodie au buzzer ·
Arc-en-ciel LED RVB (LEDC) · Compteur d'appuis par interruption.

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
