import { useEffect, useRef, useState } from 'react';
import type { PartViewProps } from '../viewTypes';
import type { DcMotorState } from './model';

/** Angle animé (degrés) pour une vitesse en tr/min ; la vitesse affichée est plafonnée pour rester lisible. */
function useSpin(rpm: number) {
  const [angle, setAngle] = useState(0);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!rpm) {
      last.current = null;
      return;
    }
    let raf = 0;
    const visual = Math.sign(rpm) * Math.min(Math.abs(rpm), 90);
    const tick = (t: number) => {
      if (last.current !== null) {
        const dt = (t - last.current) / 1000;
        setAngle((a) => (a + visual * 6 * dt) % 360);
      }
      last.current = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rpm]);
  return angle;
}

export function DcMotorView({ state }: PartViewProps<{ maxRpm: number }, DcMotorState>) {
  const rpm = state?.rpm ?? 0;
  const angle = useSpin(rpm);
  return (
    <g>
      {/* Pont en H */}
      <rect x={4} y={6} width={36} height={58} rx={2} fill="#b71c1c" stroke="#7f0000" />
      <rect x={14} y={24} width={16} height={22} fill="#222" />
      <text x={22} y={56} fontSize={5} fill="#fff" textAnchor="middle">
        L9110S
      </text>
      {['VCC', 'GND', 'IA', 'IB'].map((n, i) => (
        <text key={n} x={6} y={17 + i * 13} fontSize={4.5} fill="#ffd7d7">
          {n}
        </text>
      ))}
      <line x1={40} y1={30} x2={52} y2={30} stroke="#d32f2f" strokeWidth={2} />
      <line x1={40} y1={40} x2={52} y2={40} stroke="#222" strokeWidth={2} />
      {/* Moteur + hélice */}
      <rect x={52} y={18} width={40} height={34} rx={6} fill="#9ea4ad" stroke="#6d737c" />
      <rect x={92} y={32} width={6} height={6} fill="#777" />
      <g transform={`rotate(${angle} 108 35)`}>
        {[0, 120, 240].map((a) => (
          <ellipse
            key={a}
            cx={108}
            cy={22}
            rx={5}
            ry={13}
            fill="#4fc3f7"
            opacity={0.85}
            transform={`rotate(${a} 108 35)`}
          />
        ))}
        <circle cx={108} cy={35} r={4} fill="#333" />
      </g>
      {state && (
        <text x={72} y={64} fontSize={7} fill={rpm ? '#4fc3f7' : '#888'} textAnchor="middle">
          {Math.round(rpm)} tr/min
        </text>
      )}
    </g>
  );
}
