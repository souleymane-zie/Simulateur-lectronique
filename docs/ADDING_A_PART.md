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
  protocole bit à bit. La bibliothèque côté runtime appelle
  `host.findPeripheral(gpio, 'type', 'PIN')` pour trouver le composant relié et lire ses
  `inputs` (voir la classe `DHT` dans `runtime.ts`).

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
