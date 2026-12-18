import type { PartModel } from '../types';

export interface RelayState {
  on: boolean;
  powered: boolean;
}

/**
 * Module relais 1 canal. La bobine dépend de la tension sur IN, qui n'est connue
 * qu'après résolution : `read` met à jour `memory.on` et redemande une résolution
 * pour que `stamp` ferme le bon contact (COM–NO ou COM–NC).
 */
export const relayModel: PartModel<{ trigger: 'high' | 'low' }, Record<string, never>, void, RelayState> = {
  type: 'relay',
  label: 'Module relais',
  category: 'output',
  description:
    'Relais 1 canal (5 V, VCC → VIN). IN pilote la bobine ; contacts COM, NO (ouvert au repos) et NC (fermé au repos).',
  width: 110,
  height: 70,
  pins: [
    { name: 'VCC', x: 0, y: 20 },
    { name: 'GND', x: 0, y: 35 },
    { name: 'IN', x: 0, y: 50 },
    { name: 'NO', x: 110, y: 20 },
    { name: 'COM', x: 110, y: 35 },
    { name: 'NC', x: 110, y: 50 },
  ],
  defaultProps: { trigger: 'high' },
  propsSchema: [
    {
      key: 'trigger',
      label: 'Déclenchement',
      type: 'select',
      options: [
        { value: 'high', label: 'niveau haut (H)' },
        { value: 'low', label: 'niveau bas (L)' },
      ],
    },
  ],
  stamp(ctx, _p, _i, memory) {
    ctx.resistor('VCC', 'GND', 70); // bobine + LED
    ctx.resistor('IN', 'GND', 10000); // entrée de l'optocoupleur
    ctx.resistor('COM', memory.on ? 'NO' : 'NC', 0.05);
  },
  read(ctx, _h, props, _i, memory) {
    const powered = ctx.voltage('VCC') - ctx.voltage('GND') > 3;
    const level = ctx.voltage('IN') - ctx.voltage('GND') > 1.5;
    const on = powered && (props.trigger === 'low' ? !level : level);
    if (on !== !!memory.on) {
      memory.on = on;
      ctx.requestResolve();
    }
    return { on, powered };
  },
};
