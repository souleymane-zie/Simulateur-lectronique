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

const litPixels = (frame?: Uint8Array) => {
  let n = 0;
  for (const byte of frame ?? []) for (let b = 0; b < 8; b++) n += (byte >> b) & 1;
  return n;
};

describe('exemples IoT', () => {
  it('oled-weather : l’écran OLED affiche les mesures', async () => {
    const h = startProject(byId('oled-weather'));
    await h.runFor(1200);
    const oled = h.state('oled');
    expect(oled.powered).toBe(true);
    expect(litPixels(oled.frame)).toBeGreaterThan(300);
    expect(h.serial).toContain('T = 24.0 C, H = 40 %');
    await h.stop();
  });

  it('lcd-barometer : le LCD affiche température et pression', async () => {
    const h = startProject(byId('lcd-barometer'));
    h.sim.setInput('bmp1', 'pressure', 990);
    await h.runFor(1500);
    const lcd = h.state('lcd1');
    expect(lcd.backlight).toBe(true);
    expect(lcd.lines[0]).toMatch(/^T: 22\.0°C/);
    expect(lcd.lines[1]).toMatch(/^P: 990 hPa/);
    expect(h.serial).toMatch(/Altitude = 19\d m/);
    await h.stop();
  });

  it('tm1637-clock : affiche MM:SS', async () => {
    const h = startProject(byId('tm1637-clock'));
    await h.runFor(65_200);
    const segs: number[] = h.state('disp').segments;
    expect(segs[0]).toBe(0x3f); // 0
    expect(segs[1] & 0x7f).toBe(0x06); // 1
    expect(segs[2]).toBe(0x3f); // 0
    expect(segs[3]).toBe(0x6d); // 5
    await h.stop();
  });

  it('neopixel-ring : les 12 LEDs affichent des couleurs différentes', async () => {
    const h = startProject(byId('neopixel-ring'));
    await h.runFor(200);
    const pixels: number[] = h.state('ring').pixels;
    expect(pixels).toHaveLength(12);
    expect(new Set(pixels).size).toBeGreaterThan(6);
    await h.stop();
  });

  it('ultrasonic-parking : mesure la distance et bipe près d’un obstacle', async () => {
    const h = startProject(byId('ultrasonic-parking'));
    await h.runFor(300);
    expect(h.serial).toContain('Distance : 100.0 cm');
    h.sim.setInput('sonar', 'distance', 20);
    let beeped = false;
    for (let i = 0; i < 40 && !beeped; i++) {
      await h.runFor(10);
      beeped = h.state('bz1').frequency === 1000;
    }
    expect(beeped).toBe(true);
    expect(h.serial).toContain('Distance : 20.0 cm');
    await h.stop();
  });

  it('pir-light : le relais allume la lampe pendant 5 s', async () => {
    const h = startProject(byId('pir-light'));
    await h.runFor(100);
    expect(h.state('relay1').on).toBe(false);
    expect(h.state<LedState>('lamp').brightness).toBe(0);
    h.sim.setInput('pir1', 'motion', true);
    await h.runFor(100);
    expect(h.state('relay1').on).toBe(true);
    expect(h.state<LedState>('lamp').brightness).toBeGreaterThan(0.5);
    h.sim.setInput('pir1', 'motion', false);
    await h.runFor(5200);
    expect(h.state('relay1').on).toBe(false);
    expect(h.state<LedState>('lamp').brightness).toBe(0);
    expect(h.serial).toContain('lumière OFF');
    await h.stop();
  });

  it('smart-irrigation : la pompe tourne quand le sol est sec', async () => {
    const h = startProject(byId('smart-irrigation'));
    await h.runFor(1100);
    expect(h.state('pump').rpm).toBe(0);
    h.sim.setInput('soil', 'moisture', 10);
    await h.runFor(1100);
    expect(h.state('pump').rpm).toBeGreaterThan(100);
    h.sim.setInput('soil', 'moisture', 80);
    await h.runFor(1100);
    expect(h.state('pump').rpm).toBe(0);
    expect(h.serial).toContain('pompe OFF');
    await h.stop();
  });

  it('gas-alarm : alarme au-delà du seuil', async () => {
    const h = startProject(byId('gas-alarm'));
    await h.runFor(1600);
    expect(h.state('bz1').frequency).toBe(0);
    h.sim.setInput('gas', 'ppm', 3000);
    await h.runFor(600);
    expect(h.state('gas').alarm).toBe(true);
    expect(h.serial).toContain('ALERTE');
    await h.stop();
  });

  it('ds18b20-thermometer : lit la température et allume la LED au-dessus de 30 °C', async () => {
    const h = startProject(byId('ds18b20-thermometer'));
    await h.runFor(1100);
    expect(h.serial).toContain('1 capteur(s) DS18B20');
    expect(h.serial).toContain('Température : 22.00 °C');
    expect(h.state('esp').builtinLed).toBe(0);
    h.sim.setInput('temp', 'temperature', 35.3);
    // La valeur est mémorisée au lancement de la conversion suivante (750 ms en 12 bits).
    await h.runFor(1800);
    expect(h.serial).toContain('Température : 35.31 °C');
    expect(h.state('esp').builtinLed).toBeGreaterThan(0.5);
    await h.stop();
  });

  it('stepper-motor : le moteur fait un demi-tour en 2,5 s à 12 tr/min', async () => {
    const h = startProject(byId('stepper-motor'));
    await h.runFor(2500);
    expect(h.state('motor').angle).toBeGreaterThan(177);
    expect(h.state('motor').angle).toBeLessThan(181);
    expect(h.serial).toContain('Un tour dans le sens horaire');
    await h.stop();
  });

  it('mpu6050-level : calcule l’inclinaison et dessine le niveau', async () => {
    const h = startProject(byId('mpu6050-level'));
    h.sim.setInput('imu', 'roll', 20);
    h.sim.setInput('imu', 'pitch', -10);
    await h.runFor(300);
    expect(h.serial).toContain('Roulis : 20.0  Tangage : -10.0');
    expect(litPixels(h.state('oled').frame)).toBeGreaterThan(150);
    await h.stop();
  });
});
