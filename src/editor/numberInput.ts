/** Lit un nombre saisi (accepte la virgule décimale) ; `undefined` si incomplet (« - », « 1, »…). */
export function parseNumber(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  return Number(t);
}

/** Ramène une valeur dans les limites d'un champ. */
export const clamp = (v: number, min?: number, max?: number) =>
  Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
