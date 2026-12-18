import { describe, expect, it } from 'vitest';
import { partModels } from '../../parts/models';
import { partSvg, stateKey, textureScale } from './partTexture';

describe('textures de la vue 3D', () => {
  it.each(Object.keys(partModels))('rend la vue SVG autonome de « %s »', (type) => {
    const model = partModels[type];
    const svg = partSvg(model, {
      props: { ...model.defaultProps },
      state: undefined,
      inputs: { ...(model.defaultInputs ?? {}) },
      running: false,
    });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    expect(svg).toContain(`viewBox="0 0 ${model.width} ${model.height}"`);
    expect(svg).toContain('<filter id="glow"');
    expect(svg.length).toBeGreaterThan(200);
    expect(model.width * textureScale(model)).toBeLessThanOrEqual(2048);
  });

  it("résume les images d'écran dans la clé d'état", () => {
    const frame = new Uint8Array(1024).fill(7);
    const base = { props: {}, inputs: {}, running: true };
    const a = stateKey({ ...base, state: { frame } });
    expect(a.length).toBeLessThan(120);
    frame[10] = 8;
    expect(stateKey({ ...base, state: { frame } })).not.toBe(a);
    expect(stateKey({ ...base, state: { brightness: 1 } })).not.toBe(
      stateKey({ ...base, state: { brightness: 0 } }),
    );
  });
});
