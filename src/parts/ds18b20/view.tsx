import type { PartViewProps } from '../viewTypes';
import type { Ds18b20State } from './model';

export function Ds18b20View({
  inputs,
  running,
}: PartViewProps<object, Ds18b20State, { temperature: number }>) {
  return (
    <g>
      {[5, 15, 25].map((x) => (
        <line key={x} x1={x} y1={30} x2={x} y2={60} stroke="#b0b4ba" strokeWidth={2} />
      ))}
      {/* Boîtier TO-92 : face plate vers l'avant */}
      <path d="M3 30 L3 8 A12 12 0 0 1 27 8 L27 30 Z" fill="#1d1f23" stroke="#000" />
      <rect x={3} y={8} width={24} height={22} fill="#26292e" />
      <text x={15} y={17} fontSize={4.2} fill="#cfd3d8" textAnchor="middle">
        DS18
      </text>
      <text x={15} y={23} fontSize={4.2} fill="#cfd3d8" textAnchor="middle">
        B20
      </text>
      <text x={15} y={45} fontSize={3.6} fill="#888" textAnchor="middle">
        G DQ V
      </text>
      {running && (
        <text x={15} y={-4} fontSize={7} fill="#ff8a65" textAnchor="middle">
          {inputs.temperature.toFixed(1)}°C
        </text>
      )}
    </g>
  );
}
