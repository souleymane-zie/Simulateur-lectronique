import type { PartViewProps } from '../viewTypes';
import type { BuzzerState } from './model';

export function BuzzerView({ state }: PartViewProps<object, BuzzerState>) {
  const freq = state?.frequency ?? 0;
  return (
    <g>
      <line x1={20} y1={45} x2={20} y2={70} stroke="#999" strokeWidth={2} />
      <line x1={30} y1={45} x2={30} y2={70} stroke="#999" strokeWidth={2} />
      <circle cx={25} cy={24} r={22} fill="#1d1d1d" stroke="#000" />
      <circle cx={25} cy={24} r={4} fill="#000" stroke="#444" />
      <text x={36} y={14} fontSize={9} fill="#aaa">
        +
      </text>
      {freq > 0 && (
        <g stroke="#4fc3f7" fill="none" strokeWidth={2}>
          <path d="M50 12 Q56 24 50 36" />
          <path d="M55 6 Q64 24 55 42" opacity={0.6} />
          <text x={25} y={-4} fontSize={8} fill="#4fc3f7" stroke="none" textAnchor="middle">
            {Math.round(freq)} Hz
          </text>
        </g>
      )}
    </g>
  );
}
