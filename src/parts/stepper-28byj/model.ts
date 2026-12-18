import type { PartModel } from '../types';

export interface StepperState {
  /** Angle de l'arbre de sortie, en degrés (cumulé, peut dépasser 360). */
  angle: number;
  /** Bobines A..D alimentées (LED du ULN2003). */
  coils: boolean[];
  powered: boolean;
  /** Séquence incohérente (ordre des broches faux) : le moteur vibre sur place. */
  vibrating: boolean;
}

/** Angle (degrés) du champ magnétique pour un ensemble de bobines alimentées, ou null si aucun champ. */
export function fieldAngle(coils: boolean[]): number | null {
  let x = 0;
  let y = 0;
  coils.forEach((on, k) => {
    if (!on) return;
    x += Math.cos((k * Math.PI) / 2);
    y += Math.sin((k * Math.PI) / 2);
  });
  if (Math.hypot(x, y) < 0.1) return null;
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/** Écart angulaire ramené dans ]−180, 180]. */
const wrap = (d: number) => {
  const r = ((((d + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r;
};

const IN = ['IN1', 'IN2', 'IN3', 'IN4'];

/**
 * Moteur pas à pas unipolaire 28BYJ-48 (réducteur 1:64) avec sa carte ULN2003.
 * Le modèle suit le champ magnétique créé par les bobines : chaque changement de
 * 90° du champ = un pas entier (45° = un demi-pas). Un saut de 180° est ambigu :
 * le rotor ne tourne pas (il vibre), comme avec un mauvais ordre de broches.
 */
export const stepper28byjModel: PartModel<
  { stepsPerRevolution: number },
  Record<string, never>,
  void,
  StepperState
> = {
  type: 'stepper-28byj',
  label: 'Moteur pas à pas 28BYJ-48',
  category: 'output',
  description:
    'Moteur pas à pas 5 V (2048 pas/tour) et sa carte ULN2003. Bibliothèques Stepper ou AccelStepper, broches dans l’ordre IN1, IN3, IN2, IN4.',
  width: 170,
  height: 90,
  pins: [
    { name: 'IN1', x: 0, y: 15 },
    { name: 'IN2', x: 0, y: 27 },
    { name: 'IN3', x: 0, y: 39 },
    { name: 'IN4', x: 0, y: 51 },
    { name: 'VCC', x: 0, y: 67, label: 'VCC (5 V)' },
    { name: 'GND', x: 0, y: 79 },
  ],
  defaultProps: { stepsPerRevolution: 2048 },
  propsSchema: [
    { key: 'stepsPerRevolution', label: 'Pas entiers par tour', type: 'number', min: 4, max: 10000, step: 1 },
  ],
  stamp(ctx) {
    ctx.resistor('VCC', 'GND', 60);
    for (const pin of IN) ctx.resistor(pin, 'GND', 10000);
  },
  read(ctx, _h, props, _i, memory) {
    const powered = ctx.voltage('VCC') - ctx.voltage('GND') >= 4;
    const coils = IN.map((p) => ctx.voltage(p) - ctx.voltage('GND') > 1.5);
    const field = powered ? fieldAngle(coils) : null;
    memory.position ??= 0;
    // Au repos, le rotor est aligné sur la première phase (bobines A+B) des bibliothèques.
    if (powered && memory.field === undefined && !memory.started) memory.field = 45;
    memory.started = true;
    if (field !== null && typeof memory.field === 'number') {
      const delta = wrap(field - memory.field);
      if (Math.abs(delta) > 135) memory.vibrating = true;
      else if (delta !== 0) {
        memory.position += delta / 90;
        memory.vibrating = false;
      }
    }
    if (field !== null) memory.field = field;
    else if (!powered) memory.field = undefined;
    const angle = (memory.position * 360) / (Number(props.stepsPerRevolution) || 2048);
    return {
      angle: Math.round(angle * 100) / 100,
      coils: powered ? coils : [false, false, false, false],
      powered,
      vibrating: !!memory.vibrating,
    };
  },
};
