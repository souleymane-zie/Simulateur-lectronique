import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PartModel } from '../../parts/types';
import { partViews } from '../../parts/views';

/**
 * Rend la vue SVG d'un composant (la même que dans le plan 2D) dans un canvas,
 * pour servir de texture à la vue 3D. La vue est rendue avec l'état courant de
 * la simulation : écrans, LED et aiguilles se mettent à jour en 3D aussi.
 */

export interface ViewInput {
  props: Record<string, unknown>;
  state: unknown;
  inputs: Record<string, unknown>;
  running: boolean;
}

/** Mêmes définitions que le plan 2D (filtre de halo des LED). */
const DEFS =
  '<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%">' +
  '<feGaussianBlur stdDeviation="6"/></filter></defs>';

const noop = () => {};

export function partSvg(model: PartModel, input: ViewInput): string {
  const View = partViews[model.type];
  const body = View
    ? renderToStaticMarkup(
        createElement(View, {
          id: model.type,
          props: input.props,
          state: input.state,
          inputs: input.inputs,
          running: input.running,
          setInput: noop,
        }),
      )
    : '';
  const { width: w, height: h } = model;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
    `width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="system-ui, sans-serif">` +
    `${DEFS}${body}</svg>`
  );
}

/** Résolution de la texture : ~4 pixels par unité, plafonnée à 2048. */
export function textureScale(model: PartModel) {
  return Math.min(4, 2048 / Math.max(model.width, model.height));
}

export async function drawPartTexture(
  canvas: HTMLCanvasElement,
  model: PartModel,
  input: ViewInput,
  background?: string,
) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(partSvg(model, input))}`;
  await img.decode();
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
}

/** Clé compacte d'un état (les tableaux typés, ex. image d'un écran, sont résumés). */
export function stateKey(input: ViewInput): string {
  return JSON.stringify([input.state, input.inputs, input.running, input.props], (_k, v: unknown) => {
    if (ArrayBuffer.isView(v)) {
      const bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
      let hash = 0;
      for (let i = 0; i < bytes.length; i++) hash = (hash * 31 + bytes[i]) | 0;
      return `#${bytes.length}:${hash}`;
    }
    return v;
  });
}
