import type { PartViewProps } from '../viewTypes';
import type { StepperState } from './model';

const LABELS = ['IN1', 'IN2', 'IN3', 'IN4', '+5V', 'GND'];
const PIN_Y = [15, 27, 39, 51, 67, 79];

export function StepperView({ state }: PartViewProps<{ stepsPerRevolution: number }, StepperState>) {
  const angle = state?.angle ?? 0;
  const coils = state?.coils ?? [false, false, false, false];
  return (
    <g>
      {/* Carte ULN2003 */}
      <rect x={2} y={4} width={62} height={82} rx={3} fill="#1e7b3c" stroke="#0f4d23" />
      {LABELS.map((l, i) => (
        <text key={l} x={6} y={PIN_Y[i] + 1.8} fontSize={4.5} fill="#e5f5e9">
          {l}
        </text>
      ))}
      <rect x={24} y={14} width={14} height={34} rx={1} fill="#222" />
      <text x={31} y={54} fontSize={4} fill="#e5f5e9" textAnchor="middle">
        ULN2003
      </text>
      {['A', 'B', 'C', 'D'].map((l, i) => (
        <g key={l}>
          <circle
            cx={50}
            cy={16 + i * 10}
            r={3}
            fill={coils[i] ? '#ff3b30' : '#5a1a17'}
            stroke="#300"
            strokeWidth={0.5}
          />
          {coils[i] && <circle cx={50} cy={16 + i * 10} r={6} fill="#ff3b30" opacity={0.3} />}
          <text x={57} y={17.6 + i * 10} fontSize={4.5} fill="#e5f5e9">
            {l}
          </text>
        </g>
      ))}
      {/* Nappe vers le moteur */}
      {['#2196f3', '#e91e63', '#ffeb3b', '#ff9800', '#f44336'].map((c, i) => (
        <line key={c} x1={64} y1={60 + i * 2.5} x2={84} y2={60 + i * 2.5} stroke={c} strokeWidth={1.6} />
      ))}
      {/* Moteur 28BYJ-48 */}
      <rect x={82} y={6} width={86} height={14} rx={3} fill="#a7adb5" stroke="#6d737c" />
      <circle cx={84} cy={13} r={4} fill="#c4c9cf" stroke="#6d737c" />
      <circle cx={166} cy={13} r={4} fill="#c4c9cf" stroke="#6d737c" />
      <circle cx={125} cy={50} r={36} fill="#b9bec5" stroke="#6d737c" strokeWidth={1.5} />
      <circle cx={125} cy={50} r={30} fill="#3f68c8" stroke="#2a4a94" />
      <circle cx={125} cy={36} r={9} fill="#c9cdd2" stroke="#7d838c" />
      <g transform={`rotate(${angle} 125 36)`}>
        <rect
          x={121}
          y={33.5}
          width={8}
          height={5}
          rx={1}
          fill="#e2b33c"
          stroke="#8d6d17"
          strokeWidth={0.6}
        />
        <line x1={125} y1={36} x2={125} y2={22} stroke="#e2b33c" strokeWidth={2.5} strokeLinecap="round" />
      </g>
      <text x={125} y={66} fontSize={5.5} fill="#dde6ff" textAnchor="middle">
        28BYJ-48 5V
      </text>
      {state && (
        <text x={125} y={-3} fontSize={7} fill={state.vibrating ? '#ff8a65' : '#4fc3f7'} textAnchor="middle">
          {state.vibrating ? 'vibre : ordre des broches ?' : `${(((angle % 360) + 360) % 360).toFixed(0)}°`}
        </text>
      )}
    </g>
  );
}
