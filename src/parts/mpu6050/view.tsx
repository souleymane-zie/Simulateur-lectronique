import type { PartViewProps } from '../viewTypes';
import type { Mpu6050Inputs, Mpu6050State } from './model';

const LABELS = ['VCC', 'GND', 'SCL', 'SDA', 'XDA', 'XCL', 'AD0', 'INT'];

export function Mpu6050View({ inputs, running }: PartViewProps<object, Mpu6050State, Mpu6050Inputs>) {
  // Petit niveau à bulle : la bulle se déplace avec l'inclinaison.
  const bx = 70 + Math.max(-1, Math.min(1, inputs.roll / 45)) * 9;
  const by = 21 + Math.max(-1, Math.min(1, inputs.pitch / 45)) * 9;
  return (
    <g>
      {LABELS.map((_, i) => (
        <line key={i} x1={10 + i * 10} y1={44} x2={10 + i * 10} y2={55} stroke="#999" strokeWidth={2} />
      ))}
      <rect x={2} y={2} width={86} height={44} rx={3} fill="#1565c0" stroke="#0d3c7a" />
      <rect x={26} y={12} width={16} height={16} rx={1} fill="#222" />
      <circle cx={29} cy={15} r={1} fill="#666" />
      <text x={34} y={34} fontSize={5} fill="#e3f0ff" textAnchor="middle">
        MPU-6050
      </text>
      {/* Axes imprimés sur la carte */}
      <g stroke="#e3f0ff" strokeWidth={0.8} fill="#e3f0ff" fontSize={4}>
        <line x1={8} y1={22} x2={18} y2={22} />
        <line x1={8} y1={22} x2={8} y2={12} />
        <text x={19} y={23.5} stroke="none">
          X
        </text>
        <text x={6.5} y={10} stroke="none">
          Y
        </text>
      </g>
      <circle cx={70} cy={21} r={13} fill="#0d3c7a" stroke="#90caf9" strokeWidth={0.6} />
      <circle cx={70} cy={21} r={4} fill="none" stroke="#90caf9" strokeWidth={0.4} />
      {running && <circle cx={bx} cy={by} r={3.2} fill="#b9f6ca" opacity={0.9} />}
      {LABELS.map((l, i) => (
        <text key={l} x={10 + i * 10} y={42} fontSize={3.4} fill="#e3f0ff" textAnchor="middle">
          {l}
        </text>
      ))}
      {running && (
        <text x={45} y={-3} fontSize={6.5} fill="#90caf9" textAnchor="middle">
          X {inputs.roll}° · Y {inputs.pitch}°
        </text>
      )}
    </g>
  );
}
