import type { PartViewProps } from '../viewTypes';
import type { NeoPixelState } from './model';

const hex = (c: number) => `#${(c >>> 0).toString(16).padStart(6, '0').slice(-6)}`;

export function NeoPixelRingView({ props, state }: PartViewProps<{ count: string }, NeoPixelState>) {
  const n = Number(props.count) || 12;
  const pixels = state?.pixels ?? [];
  const cx = 55;
  const cy = 52;
  return (
    <g>
      <line x1={40} y1={100} x2={40} y2={120} stroke="#999" strokeWidth={2} />
      <line x1={55} y1={100} x2={55} y2={120} stroke="#999" strokeWidth={2} />
      <line x1={70} y1={100} x2={70} y2={120} stroke="#999" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={50} fill="#1b1b1b" stroke="#000" />
      <circle cx={cx} cy={cy} r={33} fill="#171b22" />
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * 41.5;
        const y = cy + Math.sin(a) * 41.5;
        const raw = pixels[i] ?? 0;
        const max = Math.max((raw >> 16) & 0xff, (raw >> 8) & 0xff, raw & 0xff);
        // Une LED WS2812 reste éclatante même à faible luminosité : on affiche la teinte
        // à pleine intensité et on module seulement le halo.
        const k = max ? 255 / max : 0;
        const c = max
          ? (Math.round(((raw >> 16) & 0xff) * k) << 16) |
            (Math.round(((raw >> 8) & 0xff) * k) << 8) |
            Math.round((raw & 0xff) * k)
          : 0;
        const lum = Math.sqrt(max / 255);
        return (
          <g key={i}>
            {lum > 0 && <circle cx={x} cy={y} r={9} fill={hex(c)} opacity={0.5 * lum} filter="url(#glow)" />}
            <rect
              x={x - 4.5}
              y={y - 4.5}
              width={9}
              height={9}
              rx={1.5}
              fill={lum > 0 ? hex(c) : '#f2f2f2'}
              stroke="#888"
              strokeWidth={0.5}
            />
          </g>
        );
      })}
      <text x={cx} y={cy + 3} fontSize={7} fill="#777" textAnchor="middle">
        WS2812
      </text>
    </g>
  );
}
