import * as THREE from 'three';
import type { PartInstance } from '../../core/circuit/types';
import { LED_COLORS, type LedColor } from '../../parts/led/model';
import { resistorBands } from '../../parts/resistor/view';
import type { PartModel } from '../../parts/types';
import {
  bentLegs,
  disposeTree,
  frontConnector,
  labelTexture,
  LYING_Y,
  makeHalo,
  metalMat,
  plasticMat,
  type BuildContext,
  type PartObject,
} from './common3d';
import { buildModule, type ModuleApi, type ModuleSpec } from './modules3d';
import type { ViewInput } from './partTexture';
import { SENSOR_BUILDERS } from './sensors3d';

/**
 * Modèles 3D des composants. Trois familles :
 *  - modules sur circuit imprimé (`MODULES`, construits par modules3d.ts) ;
 *  - capteurs debout (sensors3d.ts) ;
 *  - composants modélisés ici : LED, résistance, buzzer, servo, potentiomètre.
 * Unités : 1 unité = 1 unité du plan 2D (10 unités = 2,54 mm). X → X, Y du plan → Z.
 */

const field = (name: string) => (input: ViewInput) =>
  Number((input.state as Record<string, unknown> | undefined)?.[name] ?? 0);

/** Fil souple entre deux points d'un même module (nappe du moteur…). */
function softWire(root: THREE.Group, color: string, pts: THREE.Vector3[], radius = 1.1) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8, false), plasticMat(color, 0.5));
  wire.castShadow = true;
  root.add(wire);
}

const shadowed = <T extends THREE.Mesh>(m: T): T => {
  m.castShadow = m.receiveShadow = true;
  return m;
};

/** Moteur pas à pas 28BYJ-48 à côté de sa carte ; l'axe tourne avec la simulation. */
function extendStepper({ root, local, top }: ModuleApi) {
  const steel = metalMat('#b9bec5', 0.35);
  const height = 46;
  const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(36, 36, height, 56), steel));
  body.position.copy(local(125, 50, height / 2));
  const sticker = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 14),
    new THREE.MeshStandardMaterial({
      map: labelTexture(['28BYJ-48', '5 V DC'], '#b9bec5', '#22304f', 272, 112),
      metalness: 0.2,
      roughness: 0.5,
    }),
  );
  sticker.rotation.x = -Math.PI / 2;
  sticker.position.copy(local(125, 66, height + 0.1));
  // Pattes de fixation percées, au ras du dessus.
  const ears = shadowed(new THREE.Mesh(new THREE.BoxGeometry(84, 2.5, 14), steel));
  ears.position.copy(local(125, 50, height - 1.3));
  for (const x of [83, 167]) {
    const ear = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 2.5, 24), steel));
    ear.position.copy(local(x, 50, height - 1.3));
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 2.7, 20), plasticMat('#23272e', 0.9));
    hole.position.copy(ear.position);
    root.add(ear, hole);
  }
  // Sortie du câble (capot bleu) et nappe cinq fils jusqu'au connecteur blanc.
  const cover = shadowed(new THREE.Mesh(new THREE.BoxGeometry(12, 30, 30), plasticMat('#3f68c8', 0.5)));
  cover.position.copy(local(88, 50, 18));
  root.add(body, sticker, ears, cover);
  ['#2196f3', '#e91e63', '#ffeb3b', '#ff9800', '#f44336'].forEach((c, i) => {
    const y = 60 + i * 4;
    softWire(root, c, [
      local(56, y, top + 5),
      local(66, y, top + 6),
      local(74, 52 + i * 2.6, 9),
      local(84, 45 + i * 2.4, 14),
    ]);
  });
  // Axe excentré à deux méplats, avec un repère pour suivre la rotation.
  const brass = metalMat('#e2b33c', 0.3);
  const boss = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 4, 32), steel));
  boss.position.copy(local(125, 36, height + 2));
  const shaft = new THREE.Group();
  shaft.position.copy(local(125, 36, height + 4));
  const rod = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 8, 24), brass));
  rod.position.y = 4;
  const flat = shadowed(new THREE.Mesh(new THREE.BoxGeometry(5.5, 12, 9), brass));
  flat.position.y = 14;
  const flag = shadowed(new THREE.Mesh(new THREE.BoxGeometry(4, 2.5, 26), plasticMat('#e53935', 0.5)));
  flag.position.set(0, 19, -9);
  shaft.add(rod, flat, flag);
  root.add(boss, shaft);
  return {
    update(input: ViewInput) {
      shaft.rotation.y = (-field('angle')(input) * Math.PI) / 180;
    },
  };
}

/** Moteur à courant continu couché sur son support, hélice face au vide. */
function extendDcMotor({ root, local, top }: ModuleApi) {
  const axisY = 32;
  const r = 17;
  const can = new THREE.CylinderGeometry(r, r, 40, 40);
  can.rotateZ(Math.PI / 2);
  const motor = shadowed(new THREE.Mesh(can, metalMat('#a9afb8', 0.35)));
  motor.position.copy(local(72, 35, axisY));
  const cap = new THREE.CylinderGeometry(r - 1, r - 1, 5, 40);
  cap.rotateZ(Math.PI / 2);
  const back = shadowed(new THREE.Mesh(cap, plasticMat('#f0f0ec', 0.6)));
  back.position.copy(local(50, 35, axisY));
  const cradle = shadowed(new THREE.Mesh(new THREE.BoxGeometry(30, 20, 30), plasticMat('#2f3540', 0.7)));
  cradle.position.copy(local(72, 35, 10));
  const rod = new THREE.CylinderGeometry(1.8, 1.8, 18, 16);
  rod.rotateZ(Math.PI / 2);
  const shaft = shadowed(new THREE.Mesh(rod, metalMat('#d5d8dc', 0.25)));
  shaft.position.copy(local(100, 35, axisY));
  root.add(motor, back, cradle, shaft);
  softWire(root, '#d32f2f', [local(36, 30, top + 3), local(42, 29, 16), local(47, 30, axisY + 6)]);
  softWire(root, '#1c1f26', [local(36, 40, top + 3), local(42, 41, 14), local(47, 40, axisY - 6)]);

  const propeller = new THREE.Group();
  propeller.position.copy(local(108, 35, axisY));
  const nose = new THREE.SphereGeometry(4.5, 20, 14);
  nose.scale(1.3, 1, 1);
  propeller.add(shadowed(new THREE.Mesh(nose, plasticMat('#2b2f36', 0.4))));
  const plastic = plasticMat('#2aa7e0', 0.35);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.x = (i * Math.PI * 2) / 3;
    const bladeGeo = new THREE.SphereGeometry(1, 24, 14);
    bladeGeo.scale(0.9, 13, 5.5);
    const blade = shadowed(new THREE.Mesh(bladeGeo, plastic));
    blade.position.y = 15;
    blade.rotation.y = 0.5; // pas de l'hélice
    arm.add(blade);
    propeller.add(arm);
  }
  root.add(propeller);
  let rpm = 0;
  return {
    update(input: ViewInput) {
      rpm = input.running ? field('rpm')(input) : 0;
    },
    tick(dt: number) {
      // Vitesse affichée bornée : au-delà, l'œil ne verrait plus le sens de rotation.
      const shown = Math.sign(rpm) * Math.min(150, Math.abs(rpm));
      propeller.rotation.x += (shown / 60) * Math.PI * 2 * dt;
    },
  };
}

/** Anneau WS2812 : chaque LED est un petit boîtier émetteur à la couleur simulée. */
function extendNeoPixel({ root, local, part, model, top }: ModuleApi) {
  const n = Number(part.props?.count ?? model.defaultProps.count) || 12;
  const leds = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const at = local(55 + Math.cos(a) * 41.5, 52 + Math.sin(a) * 41.5, top + 1.5);
    const mat = new THREE.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.4 });
    const led = shadowed(new THREE.Mesh(new THREE.BoxGeometry(9.5, 3, 9.5), mat));
    led.position.copy(at);
    led.rotation.y = -a;
    const halo = makeHalo(34);
    halo.sprite.position.copy(at).setY(top + 5);
    root.add(led, halo.sprite);
    return { mat, halo };
  });
  return {
    update(input: ViewInput) {
      const pixels = (input.state as { pixels?: number[] } | undefined)?.pixels ?? [];
      leds.forEach(({ mat, halo }, i) => {
        const c = new THREE.Color().setHex(pixels[i] ?? 0);
        const max = Math.max(c.r, c.g, c.b);
        if (max > 0) c.multiplyScalar(1 / max);
        // L'œil perçoit une WS2812 comme vive même à faible consigne.
        const level = max > 0 ? 0.35 + 0.65 * Math.sqrt(max) : 0;
        mat.color.set(level ? '#555555' : '#e8e8e8');
        mat.emissive.copy(c);
        mat.emissiveIntensity = level;
        halo.set(c, 0.75 * level);
      });
    },
  };
}

const coil = (i: number) => (input: ViewInput) =>
  (input.state as { coils?: boolean[] } | undefined)?.coils?.[i] ? 1 : 0;

const MODULES: Record<string, ModuleSpec> = {
  'esp32-devkit': {
    thickness: 6,
    board: { x: 0, y: 0, w: 140, h: 290, r: 6 },
    color: '#20242c',
    pins: 'top',
    extras: [
      { type: 'block', x: 41, y: 34, w: 58, h: 78, height: 9, color: '#c4c8ce', metal: true },
      { type: 'block', x: 55, y: 270, w: 30, h: 22, height: 11, color: '#b8bcc2', metal: true, plain: true },
      // Boutons EN et BOOT.
      { type: 'block', x: 34, y: 268, w: 12, h: 11, height: 4, color: '#c9ccd1', metal: true, plain: true },
      { type: 'block', x: 94, y: 268, w: 12, h: 11, height: 4, color: '#c9ccd1', metal: true, plain: true },
      { type: 'disc', cx: 40, cy: 273.5, r: 3, height: 6, color: '#22252b', plain: true },
      { type: 'disc', cx: 100, cy: 273.5, r: 3, height: 6, color: '#22252b', plain: true },
      // Régulateur et convertisseur USB-série.
      { type: 'block', x: 52, y: 140, w: 14, h: 18, height: 5, color: '#17191d', plain: true },
      { type: 'block', x: 60, y: 200, w: 22, h: 22, height: 3, color: '#17191d', plain: true },
      { type: 'indicator', cx: 59, cy: 250, color: '#ff3030', level: (i) => (i.running ? 1 : 0) },
      { type: 'indicator', cx: 81, cy: 250, color: '#3090ff', level: field('builtinLed') },
    ],
  },
  pushbutton: {
    thickness: 14,
    board: { x: 8, y: 8, w: 34, h: 34, r: 3 },
    color: '#2b2b2b',
    pins: 'legs',
    extras: [{ type: 'button', cx: 25, cy: 25, r: 10.5 }],
  },
  relay: {
    thickness: 6,
    board: { x: 4, y: 2, w: 102, h: 66, r: 3 },
    color: '#1f5fbf',
    pins: 'edge',
    terminals: ['NO', 'COM', 'NC'],
    extras: [
      // Relais : le dessus reprend la texture (marquage, « ON / OFF » en direct).
      { type: 'block', x: 31, y: 10, w: 41, h: 42, height: 38, color: '#2b6fd6' },
      // Bornier à vis (NO / COM / NC).
      { type: 'block', x: 86, y: 12, w: 18, h: 46, height: 24, color: '#2e9d4f' },
      { type: 'indicator', cx: 20, cy: 62, color: '#ff3030', level: field('on') },
    ],
  },
  'hc-sr04': {
    thickness: 6,
    board: { x: 0, y: 4, w: 120, h: 48, r: 3 },
    color: '#1f5fbf',
    pins: 'edge',
    extras: [
      { type: 'disc', cx: 28, cy: 26, r: 20, height: 32, color: '#c7ccd3', metal: true },
      { type: 'disc', cx: 92, cy: 26, r: 20, height: 32, color: '#c7ccd3', metal: true },
      { type: 'block', x: 52, y: 20, w: 16, h: 7, height: 6, color: '#c9ccd1', metal: true, plain: true },
    ],
  },
  'stepper-28byj': {
    thickness: 6,
    board: { x: 2, y: 4, w: 62, h: 82, r: 3 },
    color: '#1e7b3c',
    pins: 'edge',
    extras: [
      { type: 'block', x: 24, y: 14, w: 14, h: 34, height: 6, color: '#1c1c1c', plain: true },
      { type: 'block', x: 48, y: 56, w: 12, h: 24, height: 9, color: '#f2f2ee', plain: true },
      ...[0, 1, 2, 3].map((i) => ({
        type: 'indicator' as const,
        cx: 50,
        cy: 16 + i * 10,
        color: '#ff3b30',
        level: coil(i),
      })),
    ],
    extend: extendStepper,
  },
  'dc-motor': {
    thickness: 6,
    board: { x: 4, y: 6, w: 36, h: 58, r: 2 },
    color: '#b71c1c',
    pins: 'edge',
    extras: [{ type: 'block', x: 16, y: 24, w: 14, h: 22, height: 5, color: '#1c1c1c', plain: true }],
    extend: extendDcMotor,
  },
  ssd1306: {
    thickness: 5,
    board: { x: 0, y: 4, w: 110, h: 81, r: 4 },
    color: '#1d3f8a',
    pins: 'edge',
    extras: [{ type: 'screen', x: 5, y: 19, w: 100, h: 56, height: 4, glow: 0.8 }],
  },
  'lcd1602-i2c': {
    thickness: 6,
    board: { x: 6, y: 0, w: 214, h: 80, r: 4 },
    color: '#0f6b3a',
    pins: 'edge',
    extras: [{ type: 'screen', x: 30, y: 10, w: 182, h: 60, height: 13, glow: 0.35 }],
  },
  tm1637: {
    thickness: 6,
    board: { x: 0, y: 0, w: 124, h: 55, r: 3 },
    color: '#1e4d8f',
    pins: 'edge',
    extras: [{ type: 'screen', x: 6, y: 6, w: 102, h: 43, height: 14, glow: 0.8 }],
  },
  'neopixel-ring': {
    thickness: 5,
    board: { cx: 55, cy: 52, r: 50 },
    color: '#1b1b1b',
    plain: true,
    pins: 'legs',
    extend: extendNeoPixel,
  },
  pir: {
    thickness: 6,
    board: { x: 2, y: 22, w: 56, h: 38, r: 2 },
    color: '#1b6e3a',
    plain: true,
    pins: 'edge',
    extras: [{ type: 'dome', cx: 30, cy: 38, r: 14.5, side: 31, level: field('motion') }],
  },
  mq2: {
    thickness: 6,
    board: { x: 2, y: 8, w: 66, h: 64, r: 3 },
    color: '#1f5fbf',
    pins: 'edge',
    extras: [
      // Socle en bakélite puis capot en toile métallique.
      { type: 'disc', cx: 35, cy: 36, r: 22, height: 7, color: '#8a5a2b', plain: true },
      { type: 'mesh', cx: 35, cy: 36, r: 18, height: 20, base: 7 },
      { type: 'indicator', cx: 10, cy: 64, color: '#30d158', level: field('powered') },
      { type: 'indicator', cx: 60, cy: 64, color: '#ff3030', level: field('alarm') },
    ],
  },
  bmp280: {
    thickness: 5,
    board: { x: 2, y: 2, w: 56, h: 42, r: 3 },
    color: '#6a1b9a',
    pins: 'edge',
    extras: [{ type: 'block', x: 22, y: 12, w: 14, h: 12, height: 3.5, color: '#c9ccd1', metal: true }],
  },
  mpu6050: {
    thickness: 5,
    board: { x: 2, y: 2, w: 86, h: 44, r: 3 },
    color: '#1565c0',
    pins: 'edge',
    extras: [{ type: 'block', x: 26, y: 12, w: 16, h: 16, height: 3, color: '#1c1c1c' }],
  },
  'soil-moisture': {
    thickness: 5,
    board: {
      points: [
        [2, 4],
        [2, 110],
        [20, 130],
        [38, 110],
        [38, 4],
      ],
    },
    color: '#1a1a1a',
    pins: 'edge',
    extras: [{ type: 'block', x: 6, y: 14, w: 28, h: 14, height: 4, color: '#2a2a2a' }],
  },
};

/** Composant inconnu de cette table : plaque unie aux dimensions du plan. */
const defaultModule = (model: PartModel): ModuleSpec => ({
  thickness: 6,
  board: { x: 4, y: 4, w: model.width - 8, h: model.height - 8, r: 3 },
  color: '#2f3a4a',
  pins: 'edge',
});

/** LED 5 mm (ou LED RVB) debout sur ses pattes coudées, avec lumière et halo. */
function buildLed(part: PartInstance, model: PartModel, rgb: boolean): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const xs = model.pins.map((p) => p.x - w / 2);
  const cx = xs.reduce((s, x) => s + x, 0) / xs.length;
  const zPin = model.pins[0].y - h / 2;
  const cz = zPin - 20;
  const stand = 20;
  root.add(bentLegs(xs, cz, zPin, stand + 8));
  const r = rgb ? 17 : 12.5;
  const base = rgb
    ? new THREE.Color('#f2f2f2')
    : new THREE.Color(LED_COLORS[(part.props?.color as LedColor) ?? 'red']?.hex ?? '#ff2020');
  const mat = new THREE.MeshPhysicalMaterial({
    color: base,
    emissive: base,
    emissiveIntensity: 0,
    roughness: 0.15,
    clearcoat: 1,
    transparent: true,
    opacity: 0.82,
  });
  // Un seul profil de révolution (collerette, cylindre, dôme) : aucune couture visible.
  const profile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(r + 1.8, 0),
    new THREE.Vector2(r + 1.8, 3),
    new THREE.Vector2(r, 3.2),
    new THREE.Vector2(r, 17),
  ];
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    profile.push(new THREE.Vector2(Math.max(0.01, r * Math.cos(a)), 17 + r * Math.sin(a)));
  }
  const lens = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), mat);
  lens.position.set(cx, stand, cz);
  lens.castShadow = true;
  // Électrodes et réflecteur visibles à travers la résine.
  const steel = metalMat('#d0d3d8', 0.3);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 2.2, 6, 20), steel);
  cup.position.set(cx - 2, stand + 13, cz);
  const post = new THREE.Mesh(new THREE.BoxGeometry(2, 12, 2), steel);
  post.position.set(cx + 5, stand + 8, cz);
  const light = new THREE.PointLight(base, 0, 260, 2);
  light.position.set(cx, stand + 40, cz);
  const halo = makeHalo(r * 9);
  halo.sprite.position.set(cx, stand + 16, cz);
  root.add(cup, post, lens, light, halo.sprite);

  const lit = new THREE.Color();
  return {
    root,
    pickables: [],
    connector: frontConnector(model),
    update({ state }) {
      let level: number;
      lit.copy(base);
      if (rgb) {
        const s = state as { r: number; g: number; b: number } | undefined;
        level = s ? Math.max(s.r, s.g, s.b) : 0;
        if (s && level > 0) lit.setRGB(s.r / level, s.g / level, s.b / level);
        mat.color.copy(level > 0 ? lit : base);
      } else {
        level = (state as { brightness?: number } | undefined)?.brightness ?? 0;
      }
      mat.emissive.copy(lit);
      mat.emissiveIntensity = level * 0.9;
      mat.opacity = 0.82 + 0.16 * level;
      light.color.copy(lit);
      light.intensity = level * 1500;
      halo.set(lit, level * 0.8);
    },
    dispose: () => disposeTree(root),
  };
}

/** Texture des anneaux de couleur d'une résistance (le long de l'axe). */
function bandTexture(ohms: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#d8c39a';
  g.fillRect(0, 0, 8, 128);
  const bands = [...resistorBands(ohms), '#c9a227'];
  const at = [14, 34, 54, 100];
  bands.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(0, 128 - at[i] - 10, 8, 10);
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Résistance axiale couchée, pattes droites dans l'axe des connecteurs. */
function buildResistor(part: PartInstance, model: PartModel): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const ohms = Number(part.props?.resistance ?? model.defaultProps.resistance);
  const [a, b] = model.pins.map((p) => p.x - w / 2);
  const mid = (a + b) / 2;
  const z = model.pins[0].y - h / 2;
  const y = 6.5;
  const bodyLen = 30;
  const bodyMat = new THREE.MeshStandardMaterial({ map: bandTexture(ohms), roughness: 0.55 });
  const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, bodyLen, 24), bodyMat));
  body.rotation.z = -Math.PI / 2;
  body.position.set(mid, y, z);
  const capMat = plasticMat('#d8c39a', 0.55);
  for (const s of [-1, 1]) {
    const cap = shadowed(new THREE.Mesh(new THREE.SphereGeometry(6.4, 20, 12), capMat));
    cap.scale.set(0.75, 1, 1);
    cap.position.set(mid + (s * bodyLen) / 2, y, z);
    root.add(cap);
  }
  const lead = shadowed(
    new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, Math.abs(b - a) + 10, 8), metalMat('#c0c4c8', 0.3)),
  );
  lead.rotation.z = Math.PI / 2;
  lead.position.set(mid, y, z);
  root.add(body, lead);
  return {
    root,
    pickables: [],
    connector: (name) => {
      const x = (model.pins.find((p) => p.name === name) ?? model.pins[0]).x - w / 2;
      return { x, y, z, up: false, out: { x: x < mid ? -1 : 1, z: 0 } };
    },
    update() {},
    dispose: () => disposeTree(root),
  };
}

/** Buzzer : cylindre noir posé sur la table, pattes repliées vers ses broches. */
function buildBuzzer(model: PartModel): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const cz = 24 - h / 2;
  const body = shadowed(
    new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 32, 48), plasticMat('#1b1b1b', 0.6)),
  );
  body.position.set(0, 18, cz);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(20.5, 1.5, 10, 48), plasticMat('#262626', 0.5));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 34, cz);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1, 24), plasticMat('#000000', 1));
  hole.position.set(0, 34, cz);
  const plus = new THREE.Group();
  const white = plasticMat('#d8d8d8', 0.6);
  plus.add(
    new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 1.6), white),
    new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 7), white),
  );
  plus.position.set(11, 34.2, cz + 7);
  root.add(body, rim, hole, plus);
  const wire = metalMat('#c0c4c8', 0.3);
  for (const pin of model.pins) {
    const len = pin.y - h / 2 - cz + 5;
    const leg = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, len), wire));
    leg.position.set(pin.x - w / 2, LYING_Y, cz + len / 2);
    root.add(leg);
  }
  return {
    root,
    pickables: [],
    connector: frontConnector(model),
    update() {},
    dispose: () => disposeTree(root),
  };
}

/**
 * Servomoteur SG90 : boîtier bleu avec pattes de fixation, bossage et palonnier
 * blanc qui tourne selon l'angle simulé ; son câble trois fils se termine par
 * une prise noire où s'enfichent les fils du montage.
 */
function buildServo(model: PartModel): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const local = (x: number, y: number) => new THREE.Vector3(x - w / 2, 0, y - h / 2);
  const blue = plasticMat('#1f5fbf', 0.4);
  const front = new THREE.MeshStandardMaterial({
    map: labelTexture(['SG90', 'Micro servo 9 g'], '#1f5fbf', '#dce8ff', 256, 192),
    roughness: 0.4,
  });
  const bodyH = 62;
  const body = shadowed(
    new THREE.Mesh(new THREE.BoxGeometry(68, bodyH, 40), [blue, blue, blue, blue, front, blue]),
  );
  body.position.copy(local(60, 30)).setY(bodyH / 2);
  // Pattes de fixation percées de chaque côté.
  const ears = shadowed(new THREE.Mesh(new THREE.BoxGeometry(96, 4, 36), blue));
  ears.position.copy(local(60, 30)).setY(44);
  for (const x of [18.5, 101.5]) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 4.3, 20), plasticMat('#0d2a57', 0.9));
    hole.position.copy(local(x, 30)).setY(44);
    root.add(hole);
  }
  // Bossage et cannelure de l'axe de sortie.
  const axis = local(76, 30);
  const boss = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 7, 40), blue));
  boss.position.set(axis.x, bodyH + 3.5, axis.z);
  const spline = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 5, 16), plasticMat('#f2f2f2', 0.5));
  spline.position.set(axis.x, bodyH + 8, axis.z);
  root.add(body, ears, boss, spline);

  // Palonnier : bras effilé extrudé, orienté vers −Z (« haut » du plan) à 90°.
  const shape = new THREE.Shape();
  shape.moveTo(-5.5, 0);
  shape.lineTo(-2.5, 30);
  shape.absarc(0, 30, 2.5, Math.PI, 0, true);
  shape.lineTo(5.5, 0);
  shape.absarc(0, 0, 5.5, 0, Math.PI, true);
  const hub = new THREE.Shape();
  hub.absarc(0, 0, 7, 0, Math.PI * 2, false);
  const hornGeo = new THREE.ExtrudeGeometry([shape, hub], {
    depth: 2.5,
    bevelEnabled: false,
    curveSegments: 16,
  });
  hornGeo.rotateX(-Math.PI / 2);
  const horn = new THREE.Mesh(hornGeo, plasticMat('#f5f5f5', 0.45));
  horn.castShadow = true;
  const hornPivot = new THREE.Group();
  hornPivot.position.set(axis.x, bodyH + 10.5, axis.z);
  hornPivot.add(horn);
  root.add(hornPivot);

  // Câble trois fils (marron, rouge, orange) jusqu'à la prise.
  const colors: Record<string, string> = { GND: '#6b3b16', 'V+': '#d32f2f', PWM: '#f59e0b' };
  const plug = shadowed(new THREE.Mesh(new THREE.BoxGeometry(10, 8, 30), plasticMat('#161616', 0.55)));
  plug.position.copy(local(7, 30)).setY(LYING_Y);
  root.add(plug);
  const gold = metalMat('#d4af37', 0.25);
  for (const pin of model.pins) {
    const end = local(pin.x, pin.y);
    const z = axis.z + (pin.y - 30) * 0.35;
    softWire(
      root,
      colors[pin.name] ?? '#888888',
      [
        new THREE.Vector3(local(10, 0).x, LYING_Y, end.z),
        new THREE.Vector3(local(18, 0).x, LYING_Y + 1, end.z),
        new THREE.Vector3(local(28, 0).x, 12, z),
      ],
      1.6,
    );
    const needle = new THREE.Mesh(new THREE.BoxGeometry(12, 2, 2), gold);
    needle.position.set(end.x - 1, LYING_Y, end.z);
    root.add(needle);
  }

  return {
    root,
    pickables: [],
    connector(name) {
      const pin = model.pins.find((p) => p.name === name) ?? model.pins[0];
      const p = local(pin.x, pin.y);
      return { x: p.x, y: LYING_Y, z: p.z, up: false, out: { x: -1, z: 0 } };
    },
    update({ state }) {
      const angle = (state as { angle?: number } | undefined)?.angle ?? 90;
      // Même convention que la vue 2D : 90° = bras vers le haut du plan.
      hornPivot.rotation.y = (-(angle - 90) * Math.PI) / 180;
    },
    dispose: () => disposeTree(root),
  };
}

/**
 * Potentiomètre rotatif posé à plat comme dans le plan 2D : axe vers le haut,
 * trois cosses vers l'avant. Le bouton suit la position ; pendant la simulation
 * on le règle en le faisant glisser verticalement.
 */
function buildPotentiometer(part: PartInstance, model: PartModel): PartObject {
  const root = new THREE.Group();
  const { width: w, height: h } = model;
  const cx = 30 - w / 2;
  const cz = 27 - h / 2;
  const bodyH = 18;
  const steel = metalMat('#b8bcc2', 0.35);
  const board = shadowed(new THREE.Mesh(new THREE.BoxGeometry(50, 5, 48), plasticMat('#2563b0', 0.45)));
  board.position.set(cx, 4.5, cz);
  const can = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(23, 23, bodyH - 5, 48), steel));
  can.position.set(cx, 7 + (bodyH - 5) / 2, cz);
  const bushing = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 8, 24), steel));
  bushing.position.set(cx, bodyH + 5, cz);
  // Bouton moleté (noir) avec repère blanc.
  const knob = new THREE.Group();
  knob.position.set(cx, bodyH + 7, cz);
  const cap = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(14, 15.5, 17, 40), plasticMat('#222', 0.5)));
  cap.position.y = 8.5;
  const ridgeMat = plasticMat('#2c2c2c', 0.55);
  const ridge = new THREE.BoxGeometry(1.4, 14, 1.6);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const m = new THREE.Mesh(ridge, ridgeMat);
    m.position.set(Math.cos(a) * 14.9, 7.5, Math.sin(a) * 14.9);
    m.rotation.y = -a;
    knob.add(m);
  }
  const mark = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 11), plasticMat('#f5f5f5', 0.4));
  mark.position.set(0, 17.2, -7.5);
  knob.add(cap, mark);
  cap.userData = { partId: part.id, dragInput: 'position' };
  root.add(board, can, bushing, knob);
  for (const pin of model.pins) {
    const z0 = cz + 20;
    const len = pin.y - h / 2 + 5 - z0;
    const lug = shadowed(new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, len), steel));
    lug.position.set(pin.x - w / 2, LYING_Y, z0 + len / 2);
    root.add(lug);
  }

  return {
    root,
    pickables: [cap],
    connector: frontConnector(model),
    update({ inputs }) {
      const pos = Number(inputs.position ?? 0.5);
      // Comme en 2D : −135° (minimum) à +135° (maximum), sens horaire vu de dessus.
      knob.rotation.y = (-(-135 + pos * 270) * Math.PI) / 180;
    },
    dispose: () => disposeTree(root),
  };
}

type Builder = (part: PartInstance, model: PartModel, ctx: BuildContext) => PartObject;

const BUILDERS: Record<string, Builder> = {
  ...SENSOR_BUILDERS,
  led: (part, model) => buildLed(part, model, false),
  'rgb-led': (part, model) => buildLed(part, model, true),
  resistor: buildResistor,
  buzzer: (_part, model) => buildBuzzer(model),
  servo: (_part, model) => buildServo(model),
  potentiometer: buildPotentiometer,
};

/** Vrai si le composant a un modèle 3D dédié (et pas seulement la plaque par défaut). */
export function has3dModel(type: string): boolean {
  return type in BUILDERS || type in MODULES;
}

export function buildPart(part: PartInstance, model: PartModel, ctx: BuildContext): PartObject {
  const builder = BUILDERS[part.type];
  const obj = builder
    ? builder(part, model, ctx)
    : buildModule(part, model, MODULES[part.type] ?? defaultModule(model), ctx);
  // Le groupe est centré sur le composant et tourne comme dans le plan 2D.
  const pivot = new THREE.Group();
  pivot.position.set(part.x + model.width / 2, 0, part.y + model.height / 2);
  pivot.rotation.y = (-(part.rotation ?? 0) * Math.PI) / 180;
  pivot.add(obj.root);
  pivot.userData = { partId: part.id };
  return { ...obj, root: pivot };
}
