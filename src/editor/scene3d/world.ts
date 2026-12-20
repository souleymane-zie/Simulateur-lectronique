import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Project } from '../../core/circuit/types';
import { partModels } from '../../parts/models';
import { projectBounds, routeWire } from '../geometry';
import type { Theme } from '../store';
import { wireColor } from '../wireColors';
import type { ViewInput } from './partTexture';
import { disposeTree, HOUSING_HEIGHT, type PartObject } from './common3d';
import { buildPart } from './parts3d';

/** Ce que la vue 3D lit de l'éditeur à chaque instantané de simulation. */
export interface SimView {
  simParts: Record<string, unknown>;
  liveInputs: Record<string, Record<string, unknown>>;
  running: boolean;
}

export type CameraPreset = 'iso' | 'top' | 'front';

const THEMES: Record<
  Theme,
  { background: string; table: string; grid: string; sky: string; ground: string }
> = {
  dark: { background: '#171b22', table: '#232933', grid: '#313947', sky: '#dfe6ff', ground: '#1a1d24' },
  light: { background: '#eef1f5', table: '#dfe3e9', grid: '#cdd3dc', sky: '#ffffff', ground: '#b9c0ca' },
};

/** Texture de tapis d'atelier : quadrillage tous les 20 unités, comme le plan 2D. */
function matTexture(theme: Theme) {
  const { table, grid } = THEMES[theme];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  g.fillStyle = table;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = grid;
  for (let i = 0; i <= 256; i += 32) {
    g.lineWidth = i % 128 === 0 ? 2.5 : 1;
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * Scène three.js de la vue 3D : table, composants, fils (avec connecteurs
 * Dupont), éclairage, ombres et halo des LED. Reconstruite quand le projet
 * change ; mise à jour à chaque instantané de simulation.
 */
export class World {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(35, 1, 1, 30000);
  private readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.2);
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.9);
  private readonly content = new THREE.Group();
  private table?: THREE.Mesh;
  private objects = new Map<string, PartObject>();
  private project?: Project;
  private sim: SimView = { simParts: {}, liveInputs: {}, running: false };
  private theme: Theme;
  private frame = 0;
  private readonly resize: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private pressed?: { partId: string; key: string };
  /** Réglage en cours d'une entrée continue (bouton de potentiomètre) par glissement vertical. */
  private dragging?: { partId: string; key: string; y0: number; v0: number };
  private center = new THREE.Vector3();
  private radius = 500;

  constructor(
    private readonly container: HTMLElement,
    theme: Theme,
    private readonly setInput: (partId: string, key: string, value: unknown) => void,
    /** Clic (sans glisser) sur un composant, ou sur le vide (`null`). */
    private readonly onSelect: (partId: string | null) => void = () => {},
  ) {
    this.theme = theme;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.6;
    this.sun.shadow.radius = 4;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.content);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.screenSpacePanning = true;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Seuil élevé : seules les sources très lumineuses (LED allumées) produisent un halo.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.45, 2.2);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
    this.resize = new ResizeObserver(() => this.onResize());
    this.resize.observe(container);
    this.applyTheme();
    this.onResize();
    this.loop();
  }

  setTheme(theme: Theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    this.applyTheme();
  }

  private applyTheme() {
    const t = THEMES[this.theme];
    const bg = new THREE.Color(t.background);
    this.scene.background = bg;
    this.scene.fog = new THREE.Fog(bg, this.radius * 8, this.radius * 18);
    this.hemi.color.set(t.sky);
    this.hemi.groundColor.set(t.ground);
    if (this.table) {
      (this.table.material as THREE.MeshStandardMaterial).map?.dispose();
      this.setTableTexture();
    }
  }

  private setTableTexture() {
    if (!this.table) return;
    const tex = matTexture(this.theme);
    const size = (this.table.geometry as THREE.PlaneGeometry).parameters.width;
    tex.repeat.set(size / 160, size / 160);
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const mat = this.table.material as THREE.MeshStandardMaterial;
    mat.map = tex;
    mat.needsUpdate = true;
  }

  /** (Re)construit toute la scène à partir du projet. */
  build(project: Project, sim: SimView) {
    this.project = project;
    this.sim = sim;
    for (const obj of this.objects.values()) obj.dispose();
    this.objects.clear();
    disposeTree(this.content);
    this.content.clear();

    const ctx = { anisotropy: this.renderer.capabilities.getMaxAnisotropy() };
    for (const part of project.parts) {
      const model = partModels[part.type];
      if (!model) continue;
      const obj = buildPart(part, model, ctx);
      this.objects.set(part.id, obj);
      this.content.add(obj.root);
    }
    this.buildWires(project);

    // Table et cadrage.
    const b = projectBounds(project);
    this.center.set(b.x + b.width / 2, 0, b.y + b.height / 2);
    this.radius = Math.max(250, Math.hypot(b.width, b.height) / 2);
    const size = this.radius * 12;
    this.table = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }),
    );
    this.table.rotation.x = -Math.PI / 2;
    this.table.position.set(this.center.x, -0.2, this.center.z);
    this.table.receiveShadow = true;
    this.content.add(this.table);
    this.setTableTexture();

    const shadow = this.sun.shadow.camera;
    shadow.left = shadow.bottom = -this.radius * 1.4;
    shadow.right = shadow.top = this.radius * 1.4;
    shadow.near = 1;
    shadow.far = this.radius * 8;
    shadow.updateProjectionMatrix();
    this.sun.position
      .copy(this.center)
      .add(new THREE.Vector3(-0.6, 1.6, 0.9).multiplyScalar(this.radius * 2));
    this.sun.target.position.copy(this.center);
    this.applyTheme();
    this.update(sim);
  }

  private buildWires(project: Project) {
    const housingMat = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.55 });
    const housingGeo = new THREE.BoxGeometry(9, HOUSING_HEIGHT, 9);
    housingGeo.translate(0, HOUSING_HEIGHT / 2, 0);
    for (const wire of project.wires) {
      const route = routeWire(project, wire.from, wire.to, wire.points);
      if (!route || route.length < 2) continue;
      const a = route[0];
      const b = route[route.length - 1];
      const baseA = this.objects.get(wire.from.part)?.pinBase(wire.from.pin) ?? 0;
      const baseB = this.objects.get(wire.to.part)?.pinBase(wire.to.pin) ?? 0;
      const topA = baseA + HOUSING_HEIGHT;
      const topB = baseB + HOUSING_HEIGHT;
      const cruise = Math.max(topA, topB) + 16;
      const pts = [new THREE.Vector3(a.x, topA, a.y), new THREE.Vector3(a.x, topA + 10, a.y)];
      for (const p of route.slice(1, -1)) pts.push(new THREE.Vector3(p.x, cruise, p.y));
      pts.push(new THREE.Vector3(b.x, topB + 10, b.y), new THREE.Vector3(b.x, topB, b.y));
      const clean = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 0.5);
      const curve = new THREE.CatmullRomCurve3(clean, false, 'centripetal');
      const segments = Math.min(400, Math.max(24, Math.round(curve.getLength() / 5)));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, segments, 2.3, 10, false),
        new THREE.MeshStandardMaterial({ color: wireColor(wire.color), roughness: 0.42 }),
      );
      tube.castShadow = true;
      this.content.add(tube);
      for (const [p, base] of [
        [a, baseA],
        [b, baseB],
      ] as const) {
        const housing = new THREE.Mesh(housingGeo, housingMat);
        housing.position.set(p.x, base, p.y);
        housing.castShadow = true;
        this.content.add(housing);
      }
    }
  }

  /** Applique un instantané de simulation (états visuels, entrées). */
  update(sim: SimView) {
    this.sim = sim;
    if (!this.project) return;
    for (const part of this.project.parts) {
      const model = partModels[part.type];
      const obj = this.objects.get(part.id);
      if (!model || !obj) continue;
      const input: ViewInput = {
        props: { ...model.defaultProps, ...(part.props ?? {}) },
        state: sim.simParts[part.id],
        inputs: sim.liveInputs[part.id] ?? model.defaultInputs ?? {},
        running: sim.running,
      };
      obj.update(input);
    }
  }

  /** Place la caméra : vue 3/4, de dessus ou de face. */
  view(preset: CameraPreset) {
    const dist = (this.radius / Math.tan((this.camera.fov * Math.PI) / 360)) * 1.0;
    const dir =
      preset === 'top'
        ? new THREE.Vector3(0, 1, 0.001)
        : preset === 'front'
          ? new THREE.Vector3(0, 0.35, 1)
          : new THREE.Vector3(-0.35, 1, 0.85);
    this.camera.position.copy(this.center).add(dir.normalize().multiplyScalar(dist));
    this.controls.target.copy(this.center);
    this.controls.update();
  }

  private onResize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Position du dernier appui, pour distinguer un clic d'une rotation de la caméra. */
  private downAt?: { x: number; y: number };

  private aim(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
  }

  /** Composant sous le pointeur (le groupe de chaque composant porte `userData.partId`). */
  private partAt(e: PointerEvent): string | null {
    this.aim(e);
    const roots = [...this.objects.values()].map((o) => o.root);
    for (const hit of this.raycaster.intersectObjects(roots, true)) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        const id = (o.userData as { partId?: string }).partId;
        if (id && this.objects.has(id)) return id;
      }
    }
    return null;
  }

  private readonly onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.downAt = { x: e.clientX, y: e.clientY };
    if (!this.sim.running) return;
    this.aim(e);
    const pickables = [...this.objects.values()].flatMap((o) => o.pickables);
    const hit = this.raycaster.intersectObjects(pickables, false)[0];
    const data = hit?.object.userData as
      { partId?: string; pressInput?: string; dragInput?: string } | undefined;
    if (!data?.partId) return;
    if (data.dragInput) {
      const part = this.project?.parts.find((p) => p.id === data.partId);
      const defaults = (part && partModels[part.type]?.defaultInputs) ?? {};
      const current = this.sim.liveInputs[data.partId]?.[data.dragInput] ?? defaults[data.dragInput];
      this.controls.enabled = false;
      this.dragging = { partId: data.partId, key: data.dragInput, y0: e.clientY, v0: Number(current ?? 0.5) };
      return;
    }
    if (!data.pressInput) return;
    this.controls.enabled = false;
    this.pressed = { partId: data.partId, key: data.pressInput };
    this.setInput(data.partId, data.pressInput, true);
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    const d = this.dragging;
    if (!d) return;
    // 150 px de glissement = toute la course, comme dans le plan 2D.
    const v = Math.min(1, Math.max(0, d.v0 + (d.y0 - e.clientY) / 150));
    this.setInput(d.partId, d.key, Math.round(v * 1000) / 1000);
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    const down = this.downAt;
    this.downAt = undefined;
    if (
      down &&
      e.target === this.renderer.domElement &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5
    ) {
      this.onSelect(this.partAt(e));
    }
    if (this.dragging) {
      this.dragging = undefined;
      this.controls.enabled = true;
    }
    if (!this.pressed) return;
    this.setInput(this.pressed.partId, this.pressed.key, false);
    this.pressed = undefined;
    this.controls.enabled = true;
  };

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    this.controls.update();
    this.composer.render();
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    for (const obj of this.objects.values()) obj.dispose();
    disposeTree(this.content);
    this.controls.dispose();
    this.composer.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
