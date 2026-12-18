import type { PartViewProps } from '../viewTypes';
import type { RelayState } from './model';

export function RelayView({ state }: PartViewProps<{ trigger: string }, RelayState>) {
  const on = !!state?.on;
  return (
    <g>
      <rect x={4} y={2} width={102} height={66} rx={3} fill="#1f5fbf" stroke="#123a75" />
      <rect x={30} y={10} width={48} height={42} rx={2} fill="#2b6fd6" stroke="#0e3d82" />
      <text x={54} y={28} fontSize={6} fill="#fff" textAnchor="middle">
        SRD-05VDC
      </text>
      <text x={54} y={38} fontSize={9} fontWeight="bold" fill={on ? '#ffeb3b' : '#bcd'} textAnchor="middle">
        {on ? 'ON' : 'OFF'}
      </text>
      <rect x={86} y={12} width={18} height={46} fill="#2e9d4f" stroke="#1d6b34" />
      {[20, 35, 50].map((y) => (
        <circle key={y} cx={95} cy={y} r={4} fill="#c9ccd1" stroke="#777" />
      ))}
      {['VCC', 'GND', 'IN'].map((n, i) => (
        <text key={n} x={8} y={22 + i * 15} fontSize={5.5} fill="#e5eeff">
          {n}
        </text>
      ))}
      {['NO', 'COM', 'NC'].map((n, i) => (
        <text key={n} x={83} y={22 + i * 15} fontSize={5} fill="#e5eeff" textAnchor="end">
          {n}
        </text>
      ))}
      <circle cx={20} cy={62} r={2.5} fill={on ? '#ff3030' : '#4a1c1c'} />
      {on && <circle cx={20} cy={62} r={6} fill="#ff3030" opacity={0.4} filter="url(#glow)" />}
    </g>
  );
}
