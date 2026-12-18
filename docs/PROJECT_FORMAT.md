# Format de projet (`version: 1`)

Un projet est un objet JSON (type `Project`, `src/core/circuit/types.ts`). C'est le format de
l'export/import, de la sauvegarde `localStorage` et des exemples.

```json
{
  "version": 1,
  "name": "Blink",
  "description": "Optionnel",
  "parts": [
    { "id": "esp", "type": "esp32-devkit", "x": 100, "y": 80 },
    { "id": "r1", "type": "resistor", "x": 300, "y": 265, "props": { "resistance": 220 } },
    { "id": "led1", "type": "led", "x": 410, "y": 200, "rotation": 90, "props": { "color": "red" } }
  ],
  "wires": [
    {
      "id": "w1",
      "from": { "part": "esp", "pin": "D4" },
      "to": { "part": "r1", "pin": "1" },
      "color": "green",
      "points": [{ "x": 280, "y": 275 }]
    }
  ],
  "code": "void setup() {}\nvoid loop() {}\n"
}
```

| Champ              | Description                                                           |
| ------------------ | --------------------------------------------------------------------- |
| `parts[].id`       | Unique dans le projet. Référencé par les fils.                        |
| `parts[].type`     | Clé de `src/parts/models.ts`.                                         |
| `parts[].x/y`      | Coin haut-gauche du composant non tourné (unités du plan de travail). |
| `parts[].rotation` | `0`, `90`, `180` ou `270` (autour du centre).                         |
| `parts[].props`    | Fusionné avec `defaultProps` du modèle.                               |
| `wires[].from/to`  | `{ part, pin }` ; `pin` = `PinDef.name` du modèle.                    |
| `wires[].color`    | Nom : `green red black blue orange yellow purple white`.              |
| `wires[].points`   | Coudes optionnels ; sinon routage orthogonal automatique.             |

## Noms des broches de l'ESP32 DevKit

Colonne gauche : `EN VP VN D34 D35 D32 D33 D25 D26 D27 D14 D12 D13 GND.1 VIN`
Colonne droite : `D23 D22 TX0 RX0 D21 D19 D18 D5 TX2 RX2 D4 D2 D15 GND.2 3V3`

## Évolution du format

Toute modification incompatible doit : incrémenter `version`, ajouter une fonction de
migration `vN → vN+1` appliquée au chargement (store + import), et un test de migration.
