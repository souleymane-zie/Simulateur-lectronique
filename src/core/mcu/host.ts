/**
 * Interface entre le code du microcontrôleur (runtime Arduino) et le monde
 * électrique (Simulator). Le runtime ne connaît QUE cette interface, ce qui
 * permettra de la remplacer plus tard par un vrai émulateur de CPU.
 */

export type PinMode = 'input' | 'output' | 'input_pullup' | 'input_pulldown';
export type InterruptMode = 'rising' | 'falling' | 'change';

export interface Peripheral {
  id: string;
  type: string;
  props: Record<string, any>;
  inputs: Record<string, any>;
  /**
   * Mémoire persistante du composant, partagée avec `model.read()` : une
   * bibliothèque (écran, NeoPixel…) y écrit, la vue l'affiche via l'état.
   */
  memory: Record<string, any>;
  /** Tension d'une broche du périphérique. */
  voltage(pin: string): number;
}

export interface Diagnostic {
  level: 'info' | 'warning' | 'error';
  message: string;
  partId?: string;
}

export interface McuHost {
  pinMode(gpio: number, mode: PinMode): void;
  digitalWrite(gpio: number, level: 0 | 1): void;
  digitalRead(gpio: number): 0 | 1;
  /** Tension présente sur la broche (V). */
  analogVoltage(gpio: number): number;
  /** Signal périodique (PWM, tone, servo). `duty` 0..1. frequency 0 = arrêt. */
  setPwm(gpio: number, frequency: number, duty: number): void;
  /** Cherche un composant de type `type` dont la broche `pin` est reliée à la GPIO. */
  findPeripheral(gpio: number, type: string, pin: string): Peripheral | undefined;
  /** Tous les composants dont la broche `pin` est reliée à la GPIO (ex. tous les SDA d'un bus I2C). */
  findPeripherals(gpio: number, pin: string): Peripheral[];
  attachInterrupt(gpio: number, mode: InterruptMode, handler: () => void): void;
  detachInterrupt(gpio: number): void;
  /** Recalcule le circuit si nécessaire (appelé aux points de préemption). */
  poll(): void;
  diagnostic(d: Diagnostic): void;
}
