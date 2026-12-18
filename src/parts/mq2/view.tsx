import type { PartViewProps } from '../viewTypes';
import type { Mq2State } from './model';

export function Mq2View({
  state,
  inputs,
  running,
}: PartViewProps<{ threshold: number }, Mq2State, { ppm: number }>) {
  return (
    <g>
      {[20, 30, 40, 50].map((x) => (
        <line key={x} x1={x} y1={70} x2={x} y2={85} stroke="#999" strokeWidth={2} />
      ))}
      <rect x={2} y={8} width={66} height={64} rx={3} fill="#1f5fbf" stroke="#123a75" />
      <circle cx={35} cy={36} r={22} fill="#b8bcc3" stroke="#7a8089" />
      <circle cx={35} cy={36} r={16} fill="#d7dade" stroke="#9aa0a8" strokeDasharray="1 1.5" />
      <circle cx={10} cy={64} r={3} fill={state?.powered ? '#ff3030' : '#552222'} />
      <circle cx={60} cy={64} r={3} fill={state?.alarm ? '#ff3030' : '#552222'} />
      {state?.alarm && <circle cx={60} cy={64} r={8} fill="#ff3030" opacity={0.4} filter="url(#glow)" />}
      <text x={35} y={68} fontSize={5} fill="#e5eeff" textAnchor="middle">
        MQ-2
      </text>
      {running && (
        <text x={35} y={2} fontSize={8} fill={state?.alarm ? '#ff6b6b' : '#9aa'} textAnchor="middle">
          {Math.round(inputs.ppm)} ppm
        </text>
      )}
    </g>
  );
}
