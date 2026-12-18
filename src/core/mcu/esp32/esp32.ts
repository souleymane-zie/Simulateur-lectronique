/** Caractéristiques électriques et brochage logique de l'ESP32 (WROOM-32). */

export const ESP32 = {
  name: 'ESP32',
  vcc: 3.3,
  /** Résistance de sortie équivalente d'une GPIO (≈ drive strength 20 mA). */
  outputResistance: 30,
  /** Pull-up / pull-down internes (~45 kΩ). */
  pullResistance: 45000,
  /** Seuil de lecture numérique (V). */
  inputThreshold: 1.65,
  adcBits: 12,
  /** GPIO en entrée seule (pas de sortie, pas de pull-up/down). */
  inputOnly: new Set([34, 35, 36, 39]),
  /** GPIO disposant d'un ADC. */
  adcPins: new Set([0, 2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 39]),
  /** Broches utilisées par l'UART0 (moniteur série). */
  uart0: new Set([1, 3]),
} as const;

/** Constantes exposées aux sketchs en plus de l'API Arduino standard. */
export const ESP32_CONSTANTS: Record<string, number> = {
  LED_BUILTIN: 2,
  A0: 36,
  A3: 39,
  A4: 32,
  A5: 33,
  A6: 34,
  A7: 35,
  A10: 4,
  A11: 0,
  A12: 2,
  A13: 15,
  A14: 13,
  A15: 12,
  A16: 14,
  A17: 27,
  A18: 25,
  A19: 26,
  T0: 4,
  T1: 0,
  T2: 2,
  T3: 15,
  T4: 13,
  T5: 12,
  T6: 14,
  T7: 27,
  T8: 33,
  T9: 32,
  DAC1: 25,
  DAC2: 26,
};
