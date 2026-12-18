import type { PartViewProps } from '../viewTypes';
import type { ServoState } from './model';

export function ServoView({ state }: PartViewProps<object, ServoState>) {
  const angle = state?.angle ?? 90;
  return (
    <g>
      <line x1={0} y1={20} x2={14} y2={20} stroke="#6b3b16" strokeWidth={3} />
      <line x1={0} y1={30} x2={14} y2={30} stroke="#d32f2f" strokeWidth={3} />
      <line x1={0} y1={40} x2={14} y2={40} stroke="#f59e0b" strokeWidth={3} />
      <rect x={14} y={8} width={76} height={44} rx={3} fill="#1f5fbf" stroke="#123a75" />
      <rect x={6} y={22} width={8} height={16} fill="#1f5fbf" />
      <rect x={90} y={22} width={14} height={16} rx={2} fill="#1f5fbf" stroke="#123a75" />
      <circle cx={68} cy={30} r={14} fill="#174a94" />
      <g transform={`rotate(${angle - 90} 68 30)`}>
        <path d="M64 30 L66 2 Q68 -2 70 2 L72 30 Z" fill="#f5f5f5" stroke="#aaa" />
        <circle cx={68} cy={30} r={6} fill="#f5f5f5" stroke="#aaa" />
      </g>
      <text x={30} y={48} fontSize={8} fill="#cfe0ff">
        {state ? `${Math.round(angle)}°` : 'SG90'}
      </text>
      {state && !state.powered && (
        <text x={20} y={6} fontSize={8} fill="#ff4d4f">
          non alimenté
        </text>
      )}
    </g>
  );
}
