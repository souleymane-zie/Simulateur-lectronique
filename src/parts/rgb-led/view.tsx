import type { PartViewProps } from '../viewTypes';
import type { RgbLedState } from './model';

export function RgbLedView({ state }: PartViewProps<object, RgbLedState>) {
  const r = state?.r ?? 0;
  const g = state?.g ?? 0;
  const b = state?.b ?? 0;
  const max = Math.max(r, g, b);
  const mix = max > 0 ? `rgb(${(r / max) * 255}, ${(g / max) * 255}, ${(b / max) * 255})` : '#ddd';
  return (
    <g>
      {[10, 20, 30, 40].map((x) => (
        <line key={x} x1={x} y1={x === 20 ? 50 : 52} x2={x} y2={80} stroke="#999" strokeWidth={2} />
      ))}
      {max > 0 && <circle cx={25} cy={26} r={26} fill={mix} opacity={0.5 * max} filter="url(#glow)" />}
      <path
        d="M9 50 V26 A16 16 0 0 1 41 26 V50 Z"
        fill={max > 0 ? mix : '#f4f4f4'}
        opacity={0.45 + 0.55 * max}
        stroke="#00000044"
      />
      <rect x={7} y={47} width={36} height={4} rx={1} fill="#eee" stroke="#00000044" />
      <text x={10} y={60} fontSize={6} fill="#888" textAnchor="middle">
        R
      </text>
      <text x={30} y={60} fontSize={6} fill="#888" textAnchor="middle">
        G
      </text>
      <text x={40} y={60} fontSize={6} fill="#888" textAnchor="middle">
        B
      </text>
      {state?.overcurrent && (
        <text x={44} y={8} fontSize={12} fill="#ff4d4f">
          ⚠
        </text>
      )}
    </g>
  );
}
