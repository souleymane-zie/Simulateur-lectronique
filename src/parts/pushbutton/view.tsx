import type { PartViewProps } from '../viewTypes';

export function PushbuttonView({
  props,
  inputs,
  running,
  setInput,
}: PartViewProps<{ color: string }, unknown, { pressed: boolean }>) {
  const pressed = !!inputs?.pressed;
  const press = (v: boolean) => running && setInput('pressed', v);
  return (
    <g
      style={{ cursor: running ? 'pointer' : undefined }}
      onPointerDown={(e) => {
        if (!running) return;
        e.stopPropagation();
        press(true);
      }}
      onPointerUp={() => press(false)}
      onPointerLeave={() => pressed && press(false)}
    >
      <line x1={0} y1={25} x2={8} y2={25} stroke="#999" strokeWidth={2} />
      <line x1={42} y1={25} x2={50} y2={25} stroke="#999" strokeWidth={2} />
      <rect x={8} y={8} width={34} height={34} rx={3} fill="#2b2b2b" stroke="#111" />
      {[11, 39].map((x) =>
        [11, 39].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.5} fill="#666" />),
      )}
      <circle
        cx={25}
        cy={25}
        r={pressed ? 10 : 11.5}
        fill={props.color}
        stroke="#00000066"
        strokeWidth={pressed ? 3 : 1}
      />
    </g>
  );
}
