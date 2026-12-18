import type { JSX } from 'react';

/** Props reçues par la vue SVG d'un composant (dessinée dans son repère local 0..width × 0..height). */
export interface PartViewProps<P = any, S = any, I = any> {
  id: string;
  props: P;
  /** État calculé par `model.read` pendant la simulation (undefined à l'arrêt). */
  state: S | undefined;
  /** Entrées utilisateur courantes (bouton appuyé, position du potentiomètre…). */
  inputs: I;
  running: boolean;
  setInput(key: string, value: unknown): void;
}

export type PartView = (props: PartViewProps) => JSX.Element;
