# Ajouter un composant

Exemple : un **afficheur 7 segments à cathode commune** (`seven-segment`).

## 1. Le modèle — `src/parts/seven-segment/model.ts`

Pur TypeScript (pas de React, pas de DOM). Il décrit la géométrie, les broches, les propriétés,
et le comportement électrique.

```ts
import { ledBrightness } from '../led/model';
import type { PartModel } from '../types';

const SEGMENTS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'] as const;

export const sevenSegmentModel: PartModel<
  { color: string },
  Record<string, never>,
  number[],
  { on: number[] }
> = {
  type: 'seven-segment',
  label: 'Afficheur 7 segments',
  category: 'output',
  description: 'Afficheur à cathode commune (COM à la masse).',
  width: 60,
  height: 100,
  pins: [...SEGMENTS.map((name, i) => ({ name, x: 5 + i * 7, y: 100 })), { name: 'COM', x: 55, y: 100 }],
  defaultProps: { color: 'red' },
  propsSchema: [
    { key: 'color', label: 'Couleur', type: 'select', options: [{ value: 'red', label: 'rouge' }] },
  ],
  // Appelé à chaque résolution : déclarer les éléments électriques.
  stamp(ctx) {
    return SEGMENTS.map((s) => ctx.diode(s, 'COM', 1.8, 15));
  },
  // Après résolution : calculer l'état visuel (sérialisable).
  read(ctx, diodes) {
    return { on: diodes.map((d) => ledBrightness(ctx.current(d))) };
  },
};
```

Points d'attention :

- **Coordonnées** : repère local du composant non tourné, broches sur le bord (le test du
  registre vérifie qu'elles sont dans la boîte `width × height`). La direction de sortie des
  fils est déduite du bord le plus proche.
- **`stamp`** : `ctx.resistor(a, b, ohms)`, `ctx.diode(anode, cathode, vf, ron)`,
  `ctx.source(pin, volts, ohms)`. Un interrupteur ouvert = ne rien stamper.
- **`read`** : `ctx.voltage(pin)`, `ctx.current(element)`, `ctx.signal(pin)` (PWM/tone sur le
  net). `memory` est un objet persistant par instance (ex. dernier angle d'un servo).
- **Entrées interactives** (bouton, capteur…) : `defaultInputs` + `inputsSchema`. Elles
  apparaissent dans le panneau « Contrôles » pendant la simulation.
- **Périphérique « intelligent »** (capteur numérique, écran I2C…) : pas besoin de simuler le
  protocole bit à bit. Écrivez une bibliothèque dans `src/core/mcu/arduino/libs/<nom>.ts`
  (modèle : `bmp280.ts` pour un capteur, `ssd1306.ts` pour un écran), enregistrez-la dans
  `libs/index.ts`. Elle trouve le composant avec `findI2c(ctx, 'type', adresse)` ou
  `host.findPeripheral(gpio, 'type', 'PIN')`, lit ses `inputs` et écrit l'affichage dans
  `peripheral.memory`, que `read()` renvoie à la vue.
- **Rétroaction** (l'élément stampé dépend d'une tension, ex. relais) : `stamp` reçoit aussi
  `memory` ; dans `read`, mettez `memory` à jour puis appelez `ctx.requestResolve()`.
- **Conventions de broches** : `VCC`/`GND` pour l'alimentation (`isPowered()` s'en sert), `SDA`/
  `SCL` pour l'I2C, et une prop `address` (select, ex. `'0x3C'`) pour les modules I2C — ou une
  broche `AD0` déclarée dans `PIN_SELECTED_ADDRESS` (`libs/context.ts`), comme le MPU6050.
- **Bibliothèque bloquante** (une méthode qui « attend », ex. `step()`) : rendez-la `async`,
  utilisez `ctx.sleep(ms)` et ajoutez son nom à `ASYNC_METHODS` dans `transpiler.ts`.
- **Pilotage par les broches** (moteur pas à pas) : la bibliothèque écrit les GPIO et appelle
  `host.poll()` à chaque pas ; le `read()` du composant déduit le mouvement des tensions.

## 2. La vue — `src/parts/seven-segment/view.tsx`

Composant React qui dessine en SVG dans le repère local (0..width × 0..height). Les broches
(cercles dorés) sont dessinées par le Canvas : dessinez seulement les pattes jusqu'à elles.

```tsx
import type { PartViewProps } from '../viewTypes';

export function SevenSegmentView({ state }: PartViewProps<{ color: string }, { on: number[] }>) {
  // state est undefined quand la simulation est arrêtée
  return <g>{/* … */}</g>;
}
```

Pour une interaction directe (clic, molette), utilisez `running` et `setInput(key, value)` et
appelez `e.stopPropagation()` (voir `pushbutton/view.tsx`, `potentiometer/view.tsx`).

## 3. Les registres

- `src/parts/models.ts` : ajouter `sevenSegmentModel` à la liste.
- `src/parts/views.ts` : ajouter `'seven-segment': SevenSegmentView`.

`src/parts/registry.test.ts` échoue si l'un des deux manque.

**Vue 3D** : le composant y apparaît automatiquement sur une plaque par défaut. Pour un rendu
fidèle, ajoutez une entrée à `MODULES` dans `src/editor/scene3d/parts3d.ts` : `board` (contour
de la plaque dans le plan), `color`, `pins` (type de barrette) et `extras` (puces, écran,
voyants…). Un composant qui n'est pas un module a son propre constructeur (`BUILDERS`, ou
`SENSOR_BUILDERS` pour un capteur debout) ; il renvoie un `connector(broche)` qui dit où et
dans quel sens se branche le fil. Tout capteur (`category: 'sensor'`) doit avoir un modèle 3D :
`parts3d.test.ts` le vérifie. Laissez environ 60 unités entre deux broches reliées qui se font
face : chaque connecteur en occupe 22.

## 4. Les tests et un exemple

- Test de comportement avec le banc d'essai :

```ts
const h = startProject(monProjet);
await h.runFor(500);
expect(h.state('seg1').on[0]).toBeGreaterThan(0.5);
```

- Idéalement, un exemple dans `src/examples/` qui utilise le composant.
- Mettre à jour le tableau des composants dans `README.md`.

## 5. Vérification

`npm run check`, puis vérification visuelle avec `npm run dev`.
