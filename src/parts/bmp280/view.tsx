import type { PartViewProps } from '../viewTypes';
import type { Bmp280Inputs } from './model';

export function Bmp280View({ inputs, running }: PartViewProps<{ address: string }, unknown, Bmp280Inputs>) {
  return (
    <g>
      {[15, 25, 35, 45].map((x) => (
        <line key={x} x1={x} y1={42} x2={x} y2={55} stroke="#999" strokeWidth={2} />
      ))}
      <rect x={2} y={2} width={56} height={42} rx={3} fill="#6a1b9a" stroke="#3f0f5c" />
      <rect x={22} y={12} width={14} height={12} rx={1} fill="#c9ccd1" stroke="#888" />
      <circle cx={33} cy={15} r={1} fill="#333" />
      <text x={30} y={34} fontSize={6} fill="#f3e5ff" textAnchor="middle">
        BMP280
      </text>
      <text x={30} y={41} fontSize={4.5} fill="#e0c8f0" textAnchor="middle">
        VCC GND SCL SDA
      </text>
      {running && (
        <text x={30} y={-3} fontSize={7} fill="#ce93d8" textAnchor="middle">
          {inputs.temperature.toFixed(1)}°C {Math.round(inputs.pressure)} hPa
        </text>
      )}
    </g>
  );
}
