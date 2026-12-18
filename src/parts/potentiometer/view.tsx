import { useRef } from 'react';
import type { PartViewProps } from '../viewTypes';

export function PotentiometerView({
  inputs,
  running,
  setInput,
}: PartViewProps<unknown, unknown, { position: number }>) {
  const pos = inputs?.position ?? 0.5;
  const drag = useRef<{ y: number; pos: number } | null>(null);
  const set = (v: number) => setInput('position', Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000);
  return (
    <g
      style={{ cursor: running ? 'ns-resize' : undefined }}
      onWheel={(e) => {
        if (!running) return;
        e.stopPropagation();
        set(pos - Math.sign(e.deltaY) * 0.02);
      }}
      onPointerDown={(e) => {
        if (!running) return;
        e.stopPropagation();
        (e.target as Element).setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, pos };
      }}
      onPointerMove={(e) => drag.current && set(drag.current.pos + (drag.current.y - e.clientY) / 150)}
      onPointerUp={() => (drag.current = null)}
    >
      {[15, 30, 45].map((x) => (
        <line key={x} x1={x} y1={48} x2={x} y2={70} stroke="#999" strokeWidth={2} />
      ))}
      <rect x={4} y={2} width={52} height={50} rx={6} fill="#2563b0" stroke="#163d6e" />
      <circle cx={30} cy={27} r={17} fill="#d8d8d8" stroke="#888" />
      <g transform={`rotate(${-135 + pos * 270} 30 27)`}>
        <rect x={28.5} y={12} width={3} height={12} rx={1} fill="#333" />
      </g>
      <text x={15} y={64} fontSize={5} fill="#666" textAnchor="middle">
        GND
      </text>
      <text x={30} y={64} fontSize={5} fill="#666" textAnchor="middle">
        SIG
      </text>
      <text x={45} y={64} fontSize={5} fill="#666" textAnchor="middle">
        VCC
      </text>
    </g>
  );
}
