import { useMemo } from 'react';
import type { PartViewProps } from '../viewTypes';
import type { Ssd1306State } from './model';

/** Convertit l'image 1 bit/pixel en data URL (pixels bleu clair sur fond noir). */
function frameToUrl(frame: Uint8Array, w: number, h: number, inverted: boolean): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const on = (((frame[i >> 3] >> (i & 7)) & 1) ^ (inverted ? 1 : 0)) === 1;
    img.data.set(on ? [150, 225, 255, 255] : [8, 12, 18, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function Ssd1306View({ state }: PartViewProps<{ address: string }, Ssd1306State>) {
  const [w, h] = state?.size ?? [128, 64];
  const url = useMemo(
    () => (state?.frame && state.powered ? frameToUrl(state.frame, w, h, state.inverted) : ''),
    [state?.frame, state?.powered, state?.inverted, w, h],
  );
  return (
    <g>
      <rect x={0} y={4} width={110} height={81} rx={4} fill="#1d3f8a" stroke="#0f2552" />
      {['GND', 'VCC', 'SCL', 'SDA'].map((n, i) => (
        <text key={n} x={32 + i * 15} y={14} fontSize={5} fill="#cfe0ff" textAnchor="middle">
          {n}
        </text>
      ))}
      <rect x={5} y={19} width={100} height={56} fill="#05070a" stroke="#333" />
      {url ? (
        <image
          href={url}
          x={7}
          y={22}
          width={96}
          height={(96 * h) / w}
          style={{ imageRendering: 'pixelated' }}
        />
      ) : null}
    </g>
  );
}
