import type { PartViewProps } from '../viewTypes';
import { LED_COLORS, type LedColor, type LedState } from './model';

export function LedDome({
  color,
  brightness,
  overcurrent,
}: {
  color: string;
  brightness: number;
  overcurrent?: boolean;
}) {
  return (
    <g>
      {brightness > 0 && (
        <circle cx={20} cy={22} r={22} fill={color} opacity={0.45 * brightness} filter="url(#glow)" />
      )}
      <path
        d="M7 40 V22 A13 13 0 0 1 33 22 V40 Z"
        fill={color}
        opacity={0.35 + 0.65 * brightness}
        stroke="#00000055"
      />
      <rect x={5} y={38} width={30} height={4} rx={1} fill={color} opacity={0.6} stroke="#00000055" />
      <ellipse cx={14} cy={18} rx={3} ry={6} fill="#fff" opacity={0.45} />
      {overcurrent && (
        <text x={36} y={8} fontSize={12} fill="#ff4d4f">
          ⚠<title>Courant trop élevé : ajoutez une résistance !</title>
        </text>
      )}
    </g>
  );
}

export function LedView({ props, state }: PartViewProps<{ color: LedColor }, LedState>) {
  const color = LED_COLORS[props.color]?.hex ?? '#f00';
  return (
    <g>
      <line x1={15} y1={42} x2={15} y2={70} stroke="#999" strokeWidth={2} />
      <path d="M25 42 V52 L25 70" stroke="#999" strokeWidth={2} fill="none" />
      <LedDome color={color} brightness={state?.brightness ?? 0} overcurrent={state?.overcurrent} />
    </g>
  );
}
