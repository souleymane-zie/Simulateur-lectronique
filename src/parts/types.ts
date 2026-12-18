import type { GlobalNet } from '../core/circuit/netlist';

/**
 * Contrat d'un composant. Chaque composant vit dans `src/parts/<type>/` avec :
 *  - `model.ts` : données + comportement électrique. PUR (pas de React, pas de DOM) :
 *    il est chargé dans le Web Worker de simulation et dans les tests Node.
 *  - `view.tsx` : rendu SVG React (thread principal uniquement).
 * Voir docs/ADDING_A_PART.md.
 */

export interface PinDef {
  /** Nom unique de la broche dans le composant (utilisé dans les fils et le code). */
  name: string;
  /** Position relative au coin haut-gauche du composant non tourné. */
  x: number;
  y: number;
  /** Libellé affiché au survol (par défaut `name`). */
  label?: string;
  /** Broche reliée en permanence à un rail global (GND, 3V3, 5V). */
  net?: GlobalNet;
  /** Pour les cartes : numéro de GPIO du microcontrôleur. */
  gpio?: number;
}

export type FieldSchema =
  | { key: string; label: string; type: 'number'; min?: number; max?: number; step?: number; unit?: string }
  | { key: string; label: string; type: 'select'; options: { value: string; label: string }[] }
  | { key: string; label: string; type: 'boolean' };

/** Référence opaque vers un élément électrique créé pendant `stamp`. */
export type ElementRef = number;

export interface StampContext {
  /** Résistance entre deux broches du composant. */
  resistor(pinA: string, pinB: string, ohms: number): ElementRef;
  /** Diode (LED…) de l'anode vers la cathode. `vf` = tension de seuil, `ron` = résistance à l'état passant. */
  diode(anode: string, cathode: string, vf: number, ron: number): ElementRef;
  /** Source de tension (Thévenin) entre une broche et la masse. */
  source(pin: string, volts: number, ohms: number): ElementRef;
}

/** Signal numérique imposé par le microcontrôleur sur le net d'une broche (PWM, tone, Servo). */
export interface PinSignal {
  gpio: number;
  /** Fréquence en Hz (0 = niveau continu). */
  frequency: number;
  /** Rapport cyclique 0..1 (pour un niveau continu : 0 ou 1). */
  duty: number;
}

export interface ReadContext {
  /** Tension (moyennée sur une période PWM) d'une broche, en volts. */
  voltage(pin: string): number;
  /** Courant moyen dans un élément créé par `stamp`, en ampères. */
  current(el: ElementRef): number;
  /** Signal numérique présent sur le net de la broche, s'il est piloté par une GPIO. */
  signal(pin: string): PinSignal | undefined;
  /**
   * Demande une nouvelle résolution du circuit : à appeler quand `read` a modifié
   * `memory` d'une façon qui change ce que `stamp` déclare (ex. bobine d'un relais).
   */
  requestResolve(): void;
}

export type PartCategory = 'board' | 'output' | 'input' | 'passive' | 'sensor';

export interface PartModel<
  P extends Record<string, any> = Record<string, any>,
  I extends Record<string, any> = Record<string, any>,
  H = any,
  S = any,
> {
  type: string;
  label: string;
  category: PartCategory;
  description: string;
  /** Dimensions de la boîte englobante (non tournée), en unités du plan de travail. */
  width: number;
  height: number;
  pins: PinDef[];
  /** Groupes de broches reliées en interne (ex. deux broches GND d'une carte). */
  internalConnections?: string[][];
  /** Propriétés statiques modifiables dans le panneau « Propriétés ». */
  defaultProps: P;
  propsSchema?: FieldSchema[];
  /** Entrées modifiables par l'utilisateur pendant la simulation (bouton, potentiomètre, capteur…). */
  defaultInputs?: I;
  inputsSchema?: FieldSchema[];
  /** Présent uniquement pour les cartes microcontrôleur. */
  board?: { mcu: 'esp32' };
  /** Déclare les éléments électriques du composant. Appelé à chaque résolution du circuit. */
  stamp?(ctx: StampContext, props: P, inputs: I, memory: Record<string, any>): H;
  /**
   * Calcule l'état visuel du composant après résolution (luminosité d'une LED,
   * angle d'un servo…). `memory` est un objet persistant propre à l'instance.
   * Le résultat doit être sérialisable (il traverse postMessage).
   */
  read?(ctx: ReadContext, handles: H, props: P, inputs: I, memory: Record<string, any>): S;
}
