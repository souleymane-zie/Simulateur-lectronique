import type { PartViewProps } from '../viewTypes';

export function HcSr04View({
  inputs,
  running,
}: PartViewProps<object, { distance: number }, { distance: number }>) {
  return (
    <g>
      {[45, 55, 65, 75].map((x) => (
        <line key={x} x1={x} y1={50} x2={x} y2={65} stroke="#999" strokeWidth={2} />
      ))}
      <rect x={0} y={4} width={120} height={48} rx={3} fill="#1f5fbf" stroke="#123a75" />
      {[28, 92].map((x) => (
        <g key={x}>
          <circle cx={x} cy={26} r={20} fill="#c7ccd3" stroke="#8a9099" />
          <circle cx={x} cy={26} r={14} fill="#3a3f47" />
          <circle cx={x} cy={26} r={11} fill="none" stroke="#555" strokeDasharray="1.5 1.5" />
        </g>
      ))}
      <text x={60} y={47} fontSize={5.5} fill="#e5eeff" textAnchor="middle">
        VCC TRIG ECHO GND
      </text>
      <text x={60} y={13} fontSize={6} fill="#e5eeff" textAnchor="middle">
        HC-SR04
      </text>
      {running && (
        <text x={60} y={-4} fontSize={8} fill="#4fc3f7" textAnchor="middle">
          {Math.round(inputs.distance)} cm
        </text>
      )}
    </g>
  );
}
