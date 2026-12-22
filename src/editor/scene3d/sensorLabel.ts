import type { PartModel } from '../../parts/types';
import type { ViewInput } from './partTexture';

/** Texte affiché au-dessus d'un capteur dans la vue 3D (calcul pur, sans DOM). */
export interface SensorLabel {
  text: string;
  /** `warn` : capteur non alimenté ; `active` : détection en cours (PIR, alarme gaz). */
  tone: 'normal' | 'active' | 'warn';
}

/** Capteurs dont l'étiquette ne reprend pas simplement toutes les entrées du schéma. */
const CUSTOM: Record<string, (inputs: Record<string, unknown>) => string> = {
  pir: (i) => (i.motion ? 'Mouvement' : 'Aucun mouvement'),
  // Six grandeurs : l'inclinaison suffit, le reste est dans le panneau de gauche.
  mpu6050: (i) => `X ${Math.round(Number(i.roll))}° · Y ${Math.round(Number(i.pitch))}°`,
};

const decimals = (step = 1) => (String(step).split('.')[1] ?? '').length;

/** Étiquette d'un composant, ou `null` s'il n'en a pas (pas un capteur, simulation arrêtée). */
export function sensorLabel(model: PartModel, input: ViewInput): SensorLabel | null {
  if (model.category !== 'sensor' || !input.running) return null;
  const state = input.state as { powered?: boolean; motion?: boolean; alarm?: boolean } | undefined;
  if (state?.powered === false) return { text: 'Non alimenté', tone: 'warn' };
  const inputs = { ...model.defaultInputs, ...input.inputs };
  const text =
    CUSTOM[model.type]?.(inputs) ??
    (model.inputsSchema ?? [])
      .filter((f) => f.type === 'number')
      .map((f) => `${Number(inputs[f.key]).toFixed(decimals(f.step))} ${f.unit ?? ''}`.trim())
      .join(' · ');
  if (!text) return null;
  return { text, tone: state?.motion || state?.alarm ? 'active' : 'normal' };
}
