import type { PartViewProps } from '../viewTypes';
import type { LcdState } from './model';

const COLS = 16;

export function Lcd1602View({ state }: PartViewProps<{ address: string }, LcdState>) {
  const active = !!state?.powered;
  const lit = active && state!.backlight;
  const lines = active && state!.on ? state!.lines : ['', ''];
  return (
    <g>
      <rect x={6} y={0} width={214} height={80} rx={4} fill="#0f6b3a" stroke="#0a4527" />
      <rect x={0} y={18} width={14} height={44} fill="#1b1b1b" />
      {['GND', 'VCC', 'SDA', 'SCL'].map((n, i) => (
        <text key={n} x={16} y={27 + i * 10} fontSize={5} fill="#d9f5e4">
          {n}
        </text>
      ))}
      <rect x={30} y={10} width={182} height={60} rx={3} fill="#1a1a1a" />
      <rect x={36} y={16} width={170} height={48} fill={lit ? '#7ec850' : '#3c5a2a'} />
      {[0, 1].map((row) =>
        Array.from({ length: COLS }, (_, c) => (
          <g key={`${row}-${c}`}>
            <rect
              x={38 + c * 10.5}
              y={20 + row * 21}
              width={9.5}
              height={17}
              fill={lit ? '#6fb844' : '#36522a'}
            />
            <text
              x={42.75 + c * 10.5}
              y={33.5 + row * 21}
              fontSize={13}
              fontFamily="monospace"
              textAnchor="middle"
              fill="#10240a"
            >
              {(lines[row] ?? '')[c] ?? ''}
            </text>
          </g>
        )),
      )}
    </g>
  );
}
