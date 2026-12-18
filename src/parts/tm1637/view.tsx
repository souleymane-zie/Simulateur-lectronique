import type { PartViewProps } from '../viewTypes';
import type { Tm1637State } from './model';

const COLORS: Record<string, string> = {
  red: '#ff3030',
  green: '#30ff60',
  blue: '#4090ff',
  white: '#ffffff',
};

/** Segments A–G d'un chiffre de 18×32 (polygones). */
const SEGMENTS = [
  'M3 1 h12 l-2 3 h-8 z', // A
  'M17 2 v13 l-3 -2 v-9 z', // B
  'M17 17 v13 l-3 -2 v-9 z', // C
  'M3 31 h12 l-2 -3 h-8 z', // D
  'M1 17 v13 l3 -2 v-9 z', // E
  'M1 2 v13 l3 -2 v-9 z', // F
  'M3 16 l2 -1.5 h8 l2 1.5 l-2 1.5 h-8 z', // G
];

export function Tm1637View({ props, state }: PartViewProps<{ color: string }, Tm1637State>) {
  const color = COLORS[props.color] ?? COLORS.red;
  const segs = state?.on ? state.segments : [0, 0, 0, 0];
  const opacity = 0.45 + ((state?.brightness ?? 7) / 7) * 0.55;
  return (
    <g>
      <rect x={0} y={0} width={124} height={55} rx={3} fill="#1e4d8f" stroke="#12315c" />
      <rect x={6} y={6} width={102} height={43} rx={2} fill="#111" />
      {segs.map((bits, d) => (
        <g key={d} transform={`translate(${12 + d * 24 + (d > 1 ? 6 : 0)} 11) skewX(-6)`}>
          {SEGMENTS.map((path, s) => (
            <path
              key={s}
              d={path}
              fill={bits & (1 << s) ? color : '#2a1414'}
              opacity={bits & (1 << s) ? opacity : 1}
            />
          ))}
        </g>
      ))}
      {/* deux-points (bit 7 du 2e chiffre) */}
      {[20, 32].map((y) => (
        <circle key={y} cx={60} cy={y} r={1.8} fill={segs[1] & 0x80 ? color : '#2a1414'} />
      ))}
      {['CLK', 'DIO', 'VCC', 'GND'].map((n, i) => (
        <text key={n} x={112} y={14 + i * 10} fontSize={5} fill="#cfe0ff">
          {n}
        </text>
      ))}
    </g>
  );
}
