import type { PartModel } from '../types';

export const pushbuttonModel: PartModel<{ color: string }, { pressed: boolean }, void, { pressed: boolean }> =
  {
    type: 'pushbutton',
    label: 'Bouton poussoir',
    category: 'input',
    description:
      'Bouton momentané : relie les broches 1 et 2 tant qu’il est appuyé. Cliquez dessus pendant la simulation.',
    width: 50,
    height: 50,
    pins: [
      { name: '1', x: 0, y: 25 },
      { name: '2', x: 50, y: 25 },
    ],
    defaultProps: { color: 'red' },
    propsSchema: [
      {
        key: 'color',
        label: 'Couleur',
        type: 'select',
        options: ['red', 'green', 'blue', 'yellow', 'black', 'white'].map((c) => ({ value: c, label: c })),
      },
    ],
    defaultInputs: { pressed: false },
    inputsSchema: [{ key: 'pressed', label: 'Appuyé', type: 'boolean' }],
    stamp(ctx, _props, inputs) {
      if (inputs.pressed) ctx.resistor('1', '2', 0.05);
    },
    read(_ctx, _h, _p, inputs) {
      return { pressed: inputs.pressed };
    },
  };
