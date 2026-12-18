import type { PartViewProps } from '../viewTypes';

export function SoilMoistureView({ inputs, running }: PartViewProps<object, unknown, { moisture: number }>) {
  const m = inputs?.moisture ?? 40;
  return (
    <g>
      <path d="M2 4 H38 V110 L20 130 L2 110 Z" fill="#1a1a1a" stroke="#000" />
      {running && <path d="M2 70 H38 V110 L20 130 L2 110 Z" fill="#3d7bd9" opacity={(m / 100) * 0.6} />}
      <rect x={6} y={10} width={28} height={18} rx={1} fill="#2a2a2a" />
      <text x={20} y={21} fontSize={5} fill="#bbb" textAnchor="middle">
        GND VCC AO
      </text>
      {/* Jauge d'humidité (lisible quelle que soit la rotation) */}
      <rect x={16} y={36} width={8} height={50} rx={2} fill="#333" />
      {running && (
        <rect x={16} y={36 + 50 * (1 - m / 100)} width={8} height={50 * (m / 100)} rx={2} fill="#4f9dff" />
      )}
    </g>
  );
}
