import type { PartViewProps } from '../viewTypes';

export function PirView({ state }: PartViewProps<object, { motion: boolean; powered: boolean }>) {
  const motion = !!state?.motion;
  return (
    <g>
      {[20, 30, 40].map((x) => (
        <line key={x} x1={x} y1={58} x2={x} y2={75} stroke="#999" strokeWidth={2} />
      ))}
      <rect x={2} y={22} width={56} height={38} rx={2} fill="#1b6e3a" stroke="#0f4424" />
      <path d="M8 40 A22 26 0 0 1 52 40 Z" fill="#f4f4f0" stroke="#bbb" />
      {[16, 24, 32, 40].map((y) => (
        <path
          key={y}
          d={`M${30 - (40 - y) * 0.7 - 6} ${y} h${(40 - y) * 1.4 + 12}`}
          stroke="#ddd"
          strokeWidth={0.8}
        />
      ))}
      {motion && <circle cx={30} cy={28} r={20} fill="#ff5252" opacity={0.35} filter="url(#glow)" />}
      <text x={30} y={55} fontSize={5.5} fill="#d9f5e4" textAnchor="middle">
        VCC OUT GND
      </text>
    </g>
  );
}
