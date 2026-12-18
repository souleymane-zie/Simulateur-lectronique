import type { PartViewProps } from '../viewTypes';
import type { Dht22Inputs } from './model';

export function Dht22View({
  inputs,
  state,
}: PartViewProps<object, Dht22Inputs & { powered: boolean }, Dht22Inputs>) {
  return (
    <g>
      {[15, 25, 35, 45].map((x) => (
        <line key={x} x1={x} y1={70} x2={x} y2={90} stroke="#999" strokeWidth={2} />
      ))}
      <rect x={4} y={0} width={52} height={72} rx={4} fill="#e8f4f8" stroke="#9cc" />
      {Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 4 }, (_, c) => (
          <rect key={`${r}-${c}`} x={11 + c * 10} y={6 + r * 9} width={7} height={5} rx={1} fill="#b8d8e0" />
        )),
      )}
      <text x={30} y={56} fontSize={7} textAnchor="middle" fill="#456">
        DHT22
      </text>
      {state && (
        <text x={30} y={66} fontSize={6} textAnchor="middle" fill={state.powered ? '#0a6' : '#d33'}>
          {state.powered
            ? `${inputs.temperature.toFixed(1)}°C ${inputs.humidity.toFixed(0)}%`
            : 'non alimenté'}
        </text>
      )}
    </g>
  );
}
