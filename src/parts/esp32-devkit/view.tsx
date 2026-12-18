import type { PartViewProps } from '../viewTypes';
import { esp32DevkitModel } from './model';

export function Esp32DevkitView({ state, running }: PartViewProps<object, { builtinLed: number }>) {
  const led = state?.builtinLed ?? 0;
  return (
    <g>
      <rect x={0} y={0} width={140} height={290} rx={6} fill="#20242c" stroke="#0d0f13" />
      {/* Module ESP-WROOM-32 */}
      <rect x={36} y={6} width={68} height={112} rx={2} fill="#b9bdc4" stroke="#8a8f97" />
      <path d="M42 12 h8 v10 h8 v-10 h8 v10 h8 v-10 h8 v10 h8" fill="none" stroke="#6d737c" strokeWidth={2} />
      <rect x={41} y={34} width={58} height={78} rx={2} fill="#d7dade" stroke="#9aa0a8" />
      <text x={70} y={64} fontSize={7} textAnchor="middle" fill="#444" fontFamily="monospace">
        ESP32
      </text>
      <text x={70} y={74} fontSize={5} textAnchor="middle" fill="#666" fontFamily="monospace">
        WROOM-32
      </text>
      {/* Étiquettes des broches */}
      {esp32DevkitModel.pins.map((p) => (
        <text
          key={p.name}
          x={p.x < 70 ? p.x + 8 : p.x - 8}
          y={p.y + 2.5}
          fontSize={7}
          fill="#e8e8e8"
          textAnchor={p.x < 70 ? 'start' : 'end'}
          fontFamily="monospace"
        >
          {p.name.replace(/\.\d$/, '')}
        </text>
      ))}
      {/* LED d'alimentation et LED intégrée (GPIO2) */}
      <rect x={56} y={248} width={6} height={4} fill={running ? '#ff3030' : '#5a1a1a'} />
      <rect
        x={78}
        y={248}
        width={6}
        height={4}
        fill={led > 0 ? '#3090ff' : '#1a2a4a'}
        opacity={0.4 + 0.6 * led}
      />
      {led > 0 && <circle cx={81} cy={250} r={7} fill="#3090ff" opacity={0.35 * led} />}
      <text x={81} y={260} fontSize={5} fill="#aaa" textAnchor="middle">
        D2
      </text>
      {/* Boutons EN / BOOT et port USB */}
      <rect x={16} y={258} width={12} height={9} rx={1} fill="#ccc" />
      <rect x={112} y={258} width={12} height={9} rx={1} fill="#ccc" />
      <rect x={52} y={272} width={36} height={18} rx={2} fill="#9da3ab" stroke="#6d737c" />
    </g>
  );
}
