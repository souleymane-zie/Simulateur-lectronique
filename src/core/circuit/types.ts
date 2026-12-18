/**
 * Format d'un projet (circuit + code). C'est ce qui est sauvegardé (localStorage,
 * export JSON) et ce que les exemples décrivent. Voir docs/PROJECT_FORMAT.md.
 */

export type Rotation = 0 | 90 | 180 | 270;

/** Une instance de composant placée sur le plan de travail. */
export interface PartInstance {
  /** Identifiant unique dans le projet (ex. "led1"). */
  id: string;
  /** Type de composant, clé du registre des parts (ex. "led"). */
  type: string;
  x: number;
  y: number;
  rotation?: Rotation;
  /** Propriétés statiques (couleur, résistance...). Fusionnées avec `defaultProps`. */
  props?: Record<string, unknown>;
}

/** Référence vers une broche d'un composant. */
export interface PinRef {
  part: string;
  pin: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface Wire {
  id: string;
  from: PinRef;
  to: PinRef;
  color?: string;
  /** Points intermédiaires (coudes) en coordonnées du plan de travail. */
  points?: Point[];
}

export interface Project {
  version: 1;
  name: string;
  description?: string;
  parts: PartInstance[];
  wires: Wire[];
  /** Sketch Arduino (sous-ensemble de C++, voir docs/SKETCH_LANGUAGE.md). */
  code: string;
}

export const pinKey = (ref: PinRef): string => `${ref.part}:${ref.pin}`;
