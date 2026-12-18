import type { PartViewProps } from '../viewTypes';

export function PhotoresistorView({ inputs, running }: PartViewProps<object, unknown, { lux: number }>) {
  const lux = inputs?.lux ?? 300;
  return (
    <g>
      <line x1={15} y1={34} x2={15} y2={60} stroke="#999" strokeWidth={2} />
      <line x1={25} y1={34} x2={25} y2={60} stroke="#999" strokeWidth={2} />
      {running && <circle cx={20} cy={18} r={18} fill="#fff59d" opacity={Math.min(0.8, lux / 1500)} />}
      <circle cx={20} cy={18} r={14} fill="#f2d7a6" stroke="#b08850" />
      <path d="M10 12 H28 V15 H12 V18 H28 V21 H12 V24 H30" fill="none" stroke="#c0392b" strokeWidth={1.4} />
      {running && (
        <text x={20} y={-3} fontSize={7} textAnchor="middle" fill="#b08850">
          {Math.round(lux)} lux
        </text>
      )}
    </g>
  );
}
