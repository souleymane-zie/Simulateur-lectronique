/** Formatage commun à Serial, aux écrans, etc. (équivalent de la classe Arduino `Print`). */

const fmtNumber = (value: number, arg?: number) => {
  if (arg === undefined) return Number.isInteger(value) ? String(value) : value.toFixed(2);
  if ([2, 8, 16].includes(arg) && Number.isInteger(value)) return (value >>> 0).toString(arg).toUpperCase();
  if (arg === 10) return String(Math.trunc(value));
  return value.toFixed(arg);
};

/** Équivalent de `print(value[, base|décimales])`. */
export function format(value: unknown, arg?: number): string {
  if (typeof value === 'number') return fmtNumber(value, arg);
  if (typeof value === 'boolean') return value ? '1' : '0';
  return String(value);
}

/** printf minimal : %d %i %u %f %.Nf %s %c %x %X %%. */
export function printf(fmt: string, ...args: unknown[]): string {
  let i = 0;
  return fmt.replace(
    /%([-0]?)(\d*)(?:\.(\d+))?(l{0,2})([diufsScxX%])/g,
    (_m, flag, width, prec, _l, conv) => {
      if (conv === '%') return '%';
      const v = args[i++];
      let s: string;
      switch (conv) {
        case 'd':
        case 'i':
        case 'u':
          s = String(Math.trunc(Number(v)));
          break;
        case 'f':
          s = Number(v).toFixed(prec !== undefined ? Number(prec) : 6);
          break;
        case 'x':
          s = (Number(v) >>> 0).toString(16);
          break;
        case 'X':
          s = (Number(v) >>> 0).toString(16).toUpperCase();
          break;
        case 'c':
          s = typeof v === 'number' ? String.fromCharCode(v) : String(v);
          break;
        default:
          s = String(v);
      }
      const w = Number(width || 0);
      if (s.length < w) s = flag === '-' ? s.padEnd(w) : s.padStart(w, flag === '0' ? '0' : ' ');
      return s;
    },
  );
}

/**
 * Classe de base « Print » : une sous-classe implémente `writeText` et hérite de
 * print / println / printf / write, comme en Arduino.
 */
export abstract class Printer {
  protected abstract writeText(text: string): void;
  print(value: unknown = '', arg?: number) {
    this.writeText(format(value, arg));
  }
  println(value: unknown = '', arg?: number) {
    this.writeText(format(value, arg) + '\n');
  }
  printf(fmt: string, ...args: unknown[]) {
    this.writeText(printf(fmt, ...args));
  }
  write(value: unknown) {
    this.writeText(typeof value === 'number' ? String.fromCharCode(value) : String(value));
  }
}
