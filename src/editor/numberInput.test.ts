import { describe, expect, it } from 'vitest';
import { clamp, parseNumber } from './numberInput';

describe('saisie des valeurs numériques', () => {
  it('lit les nombres complets, négatifs et à virgule', () => {
    expect(parseNumber('-12.5')).toBe(-12.5);
    expect(parseNumber('12,5')).toBe(12.5);
    expect(parseNumber(' 1013 ')).toBe(1013);
    expect(parseNumber('.5')).toBe(0.5);
    expect(parseNumber('3.')).toBe(3);
  });

  it('ignore les saisies incomplètes ou invalides', () => {
    for (const t of ['', '-', '+', ',', 'abc', '1e', '--1', '1.2.3']) expect(parseNumber(t)).toBeUndefined();
  });

  it('ramène dans les limites', () => {
    expect(clamp(200, -55, 125)).toBe(125);
    expect(clamp(-80, -55, 125)).toBe(-55);
    expect(clamp(7)).toBe(7);
  });
});
