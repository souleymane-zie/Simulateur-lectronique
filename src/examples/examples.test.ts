import { describe, expect, it } from 'vitest';
import { partModels } from '../parts/models';
import { startProject } from '../test/harness';
import { examples } from './index';
import type { LedState } from '../parts/led/model';

const byId = (id: string) => examples.find((e) => e.id === id)!.project;

describe('tous les exemples', () => {
  for (const ex of examples) {
    it(`${ex.id} : structure valide et exécution sans erreur`, async () => {
      const ids = new Set(ex.project.parts.map((p) => p.id));
      expect(ids.size).toBe(ex.project.parts.length);
      for (const part of ex.project.parts) expect(partModels[part.type], part.type).toBeDefined();
      for (const wire of ex.project.wires) {
        for (const end of [wire.from, wire.to]) {
          const part = ex.project.parts.find((p) => p.id === end.part);
          expect(part, `${wire.id}: part ${end.part}`).toBeDefined();
          expect(
            partModels[part!.type].pins.some((p) => p.name === end.pin),
            `${wire.id}: broche ${end.part}:${end.pin}`,
          ).toBe(true);
        }
      }
      const h = startProject(ex.project);
      await h.runFor(3000);
      expect(h.diagnostics.filter((d) => d.level !== 'info')).toEqual([]);
      await h.stop();
    });
  }
});

describe('comportement des exemples', () => {
  it('blink fait clignoter la LED', async () => {
    const h = startProject(byId('blink'));
    await h.runFor(250);
    expect(h.state<LedState>('led1').brightness).toBeGreaterThan(0.5);
    expect(h.state<LedState>('led1').overcurrent).toBe(false);
    expect(h.state('esp').builtinLed).toBe(0);
    await h.runFor(500);
    expect(h.state<LedState>('led1').brightness).toBe(0);
    expect(h.state('esp').builtinLed).toBeGreaterThan(0.5);
    await h.stop();
  });

  it('button-led : la LED suit le bouton', async () => {
    const h = startProject(byId('button-led'));
    await h.runFor(50);
    expect(h.state<LedState>('led1').brightness).toBe(0);
    h.sim.setInput('btn1', 'pressed', true);
    await h.runFor(50);
    expect(h.state<LedState>('led1').brightness).toBeGreaterThan(0.5);
    expect(h.serial).toContain('Bouton appuyé');
    await h.stop();
  });

  it('pot-dimmer : la luminosité dépend du potentiomètre', async () => {
    const h = startProject(byId('pot-dimmer'));
    h.sim.setInput('pot1', 'position', 0.2);
    await h.runFor(300);
    const low = h.state<LedState>('led1').brightness;
    h.sim.setInput('pot1', 'position', 1);
    await h.runFor(300);
    const high = h.state<LedState>('led1').brightness;
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(low);
    expect(h.serial).toMatch(/ADC = 4095/);
    await h.stop();
  });

  it('servo-pot : le servo suit le potentiomètre', async () => {
    const h = startProject(byId('servo-pot'));
    h.sim.setInput('pot1', 'position', 0);
    await h.runFor(100);
    expect(h.state('servo1').angle).toBeCloseTo(0, 0);
    h.sim.setInput('pot1', 'position', 1);
    await h.runFor(100);
    expect(h.state('servo1').angle).toBeCloseTo(180, 0);
    await h.stop();
  });

  it('dht22-monitor : affiche les mesures', async () => {
    const h = startProject(byId('dht22-monitor'));
    h.sim.setInput('dht1', 'temperature', 31.5);
    await h.runFor(100);
    expect(h.serial).toContain('Température : 31.5 °C');
    expect(h.serial).toContain('Il fait chaud');
    await h.stop();
  });

  it('buzzer-melody : joue des notes', async () => {
    const h = startProject(byId('buzzer-melody'));
    await h.runFor(100);
    expect(h.state('bz1').frequency).toBe(262);
    await h.stop();
  });

  it('ldr-nightlight : LED allumée dans le noir', async () => {
    const h = startProject(byId('ldr-nightlight'));
    h.sim.setInput('ldr1', 'lux', 1000);
    await h.runFor(600);
    expect(h.state<LedState>('led1').brightness).toBe(0);
    h.sim.setInput('ldr1', 'lux', 1);
    await h.runFor(600);
    expect(h.state<LedState>('led1').brightness).toBeGreaterThan(0.3);
    await h.stop();
  });

  it('interrupt-counter : compte les appuis', async () => {
    const h = startProject(byId('interrupt-counter'));
    await h.runFor(20);
    for (let i = 0; i < 3; i++) {
      h.sim.setInput('btn1', 'pressed', true);
      await h.runFor(30);
      h.sim.setInput('btn1', 'pressed', false);
      await h.runFor(30);
    }
    expect(h.serial).toContain('Appuis : 3');
    await h.stop();
  });

  it('rgb-rainbow : la LED RVB change de couleur', async () => {
    const h = startProject(byId('rgb-rainbow'));
    await h.runFor(30);
    const a = h.state('rgb1');
    expect(a.r).toBeGreaterThan(0.5);
    await h.runFor(1500);
    const b = h.state('rgb1');
    expect(b.g).toBeGreaterThan(0.3);
    await h.stop();
  });
});
