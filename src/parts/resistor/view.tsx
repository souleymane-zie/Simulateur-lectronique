import type { PartViewProps } from '../viewTypes';

const BAND_COLORS = ['#000', '#8b4513', '#e00', '#ff8c00', '#ff0', '#0a0', '#00f', '#8a2be2', '#888', '#fff'];

/** Couleurs des 3 premiers anneaux (2 chiffres significatifs + multiplicateur). */
export function resistorBands(ohms: number): string[] {
  if (!(ohms > 0)) return ['#000', '#000', '#000'];
  let exp = Math.floor(Math.log10(ohms)) - 1;
  let digits = Math.round(ohms / Math.pow(10, exp));
  if (digits >= 100) {
    digits = Math.round(digits / 10);
    exp++;
  }
  const mult = BAND_COLORS[Math.max(0, Math.min(9, exp))];
  return [BAND_COLORS[Math.floor(digits / 10) % 10], BAND_COLORS[digits % 10], mult];
}

export function formatOhms(ohms: number): string {
  if (ohms >= 1e6) return `${+(ohms / 1e6).toFixed(2)} MΩ`;
  if (ohms >= 1e3) return `${+(ohms / 1e3).toFixed(2)} kΩ`;
  return `${ohms} Ω`;
}

export function ResistorView({ props }: PartViewProps<{ resistance: number }>) {
  const bands = resistorBands(Number(props.resistance));
  return (
    <g>
      <line x1={0} y1={10} x2={80} y2={10} stroke="#999" strokeWidth={2} />
      <rect x={18} y={3} width={44} height={14} rx={5} fill="#d9c49b" stroke="#a8936a" />
      {bands.map((c, i) => (
        <rect key={i} x={25 + i * 7} y={3} width={4} height={14} fill={c} />
      ))}
      <rect x={53} y={3} width={4} height={14} fill="#c8a830" />
      <title>{formatOhms(Number(props.resistance))}</title>
    </g>
  );
}
