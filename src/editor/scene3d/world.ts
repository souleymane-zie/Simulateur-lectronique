import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { PinRef, Project } from '../../core/circuit/types';
import { partModels } from '../../parts/models';
import type { Theme } from '../store';
import { wireColor } from '../wireColors';
import type { ViewInput } from './partTexture';
import { disposeTree, HOUSING_LENGTH, type PartObject } from './common3d';
import { buildPart } from './parts3d';
import { sensorLabel, type SensorLabel } from './sensorLabel';
import { WIRE_RADIUS, WireRouter, type Obstacle, type WireEnd } from './wiring3d';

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
  dark: { background: '#262c36', table: '#3d4552', grid: '#4f5968', sky: '#dfe6ff', ground: '#1a1d24' },
  light: { background: '#eef1f5', table: '#d3d8df', grid: '#c0c7d1', sky: '#ffffff', ground: '#b9c0ca' },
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

/** Boîte englobante des seuls maillages (sans lumières ni halos). */
function solidBox(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) box.union(new THREE.Box3().setFromObject(o));
  });
  return box;
}

function footprint(root: THREE.Object3D): Obstacle {
  const { min, max } = solidBox(root);
  return { minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z, top: max.y };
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
  private readonly sun = new THREE.DirectionalLight(0xfff6ea, 2.6);
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.35);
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
  private bounds = new THREE.Box3();
  /** Boîtes englobantes des composants et connecteurs (cadrage). */
  private boxes: THREE.Box3[] = [];
  /** Étiquettes HTML des valeurs des capteurs, replacées à chaque image. */
  private readonly labelLayer = document.createElement('div');
  private labels = new Map<string, { el: HTMLElement; anchor: THREE.Vector3 }>();
  private lastFrame = 0;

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
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    // Avant les boutons de vue dans le DOM : ceux-ci restent au-dessus des étiquettes.
    this.labelLayer.className = 'scene3d-labels';
    container.prepend(this.renderer.domElement, this.labelLayer);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.6;
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.content);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.screenSpacePanning = true;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Léger éclat des reflets les plus vifs ; le halo des LED est un voile teinté (makeHalo).
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.3, 1.6);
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
    this.labels.clear();
    this.labelLayer.replaceChildren();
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
    this.bounds = project.parts.length
      ? solidBox(this.content)
      : new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(400, 40, 300));
    this.boxes = this.content.children.map(solidBox).filter((b) => !b.isEmpty());
    if (!this.boxes.length) this.boxes = [this.bounds];
    const size3 = this.bounds.getSize(new THREE.Vector3());
    this.bounds.getCenter(this.center).setY(0);
    this.radius = Math.max(250, Math.hypot(size3.x, size3.z) / 2);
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

  /**
   * Fils et connecteurs. Chaque fil part de sa broche dans l'axe du connecteur,
   * contourne les composants et enjambe les fils déjà posés (voir wiring3d.ts).
   */
  private buildWires(project: Project) {
    this.content.updateMatrixWorld(true);
    const parts = new Map(project.parts.map((p) => [p.id, p]));
    const obstacles = [...this.objects.values()].map((o) => footprint(o.root));
    const housingMat = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.5 });
    const housingGeo = new THREE.BoxGeometry(9, 9, HOUSING_LENGTH);
    const windowMat = new THREE.MeshStandardMaterial({ color: '#8d9197', metalness: 0.7, roughness: 0.4 });
    const windowGeo = new THREE.BoxGeometry(3, 0.4, 5);
    /** Nombre de fils déjà branchés sur chaque broche (un seul connecteur, fils superposés). */
    const used = new Map<string, number>();

    const plug = (ref: PinRef): WireEnd | undefined => {
      const obj = this.objects.get(ref.part);
      const part = parts.get(ref.part);
      if (!obj || !part || !partModels[part.type]?.pins.some((p) => p.name === ref.pin)) return undefined;
      const c = obj.connector(ref.pin);
      const base = obj.root.localToWorld(new THREE.Vector3(c.x, c.y, c.z));
      const out = new THREE.Vector3(c.out.x, 0, c.out.z).transformDirection(obj.root.matrixWorld);
      const axis = c.up ? new THREE.Vector3(0, 1, 0) : out;
      const key = `${ref.part}.${ref.pin}`;
      const nth = used.get(key) ?? 0;
      used.set(key, nth + 1);
      const length = c.bare ? 0 : HOUSING_LENGTH;
      if (nth === 0 && !c.bare) {
        const housing = new THREE.Group();
        const shell = new THREE.Mesh(housingGeo, housingMat);
        shell.castShadow = shell.receiveShadow = true;
        // Languette métallique visible dans la fenêtre du connecteur.
        const latch = new THREE.Mesh(windowGeo, windowMat);
        latch.position.set(0, 4.5, -3);
        housing.add(shell, latch);
        housing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
        housing.position.copy(base).addScaledVector(axis, length / 2);
        this.content.add(housing);
        housing.updateMatrixWorld(true);
        if (!c.up) obstacles.push(footprint(housing));
      }
      const at = base.addScaledVector(axis, length - 0.5);
      return { at: { x: at.x, y: at.y, z: at.z }, out: { x: out.x, z: out.z }, up: c.up, level: nth };
    };

    const requests = project.wires.flatMap((wire) => {
      const from = plug(wire.from);
      const to = plug(wire.to);
      if (!from || !to) return [];
      const via = wire.points?.map((p) => ({ x: p.x, z: p.y }));
      const span = Math.hypot(from.at.x - to.at.x, from.at.z - to.at.z);
      return [{ color: wire.color, span, request: { from, to, via } }];
    });
    if (!requests.length) return;
    // Les fils courts d'abord : ils restent directs, les longs les contournent.
    requests.sort((a, b) => a.span - b.span);
    const router = new WireRouter(
      obstacles,
      requests.map((r) => r.request),
    );
    for (const { color, request } of requests) {
      const path = router.route(request).map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
      curve.arcLengthDivisions = path.length * 2; // angles nets, même sur un long fil
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, path.length, WIRE_RADIUS, 10, false),
        new THREE.MeshStandardMaterial({ color: wireColor(color), roughness: 0.45 }),
      );
      tube.castShadow = tube.receiveShadow = true;
      this.content.add(tube);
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
      this.updateLabel(part.id, obj, sensorLabel(model, input));
    }
  }

  private updateLabel(id: string, obj: PartObject, label: SensorLabel | null) {
    let entry = this.labels.get(id);
    if (!label) {
      if (entry) entry.el.hidden = true;
      return;
    }
    if (!entry) {
      const box = solidBox(obj.root);
      const anchor = box.getCenter(new THREE.Vector3()).setY(box.max.y + 18);
      entry = { el: document.createElement('div'), anchor };
      this.labelLayer.append(entry.el);
      this.labels.set(id, entry);
    }
    const { el } = entry;
    el.hidden = false;
    el.className = `sensor-label ${label.tone}`;
    if (el.textContent !== label.text) el.textContent = label.text;
  }

  /** Projette les étiquettes à l'écran, au-dessus de leur capteur. */
  private placeLabels() {
    const { clientWidth: w, clientHeight: h } = this.container;
    for (const { el, anchor } of this.labels.values()) {
      if (el.hidden) continue;
      const p = anchor.clone().project(this.camera);
      el.style.visibility = p.z < 1 ? 'visible' : 'hidden';
      const x = (((p.x + 1) / 2) * w).toFixed(1);
      const y = (((1 - p.y) / 2) * h).toFixed(1);
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
  }

  /** Place la caméra (3/4, dessus ou face) en cadrant tout le montage, fils compris. */
  view(preset: CameraPreset) {
    const dir =
      preset === 'top'
        ? new THREE.Vector3(0, 1, 0.001)
        : preset === 'front'
          ? new THREE.Vector3(0, 0.35, 1)
          : new THREE.Vector3(-0.35, 1, 0.85);
    dir.normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    const up = dir.clone().cross(right);
    // Coins de chaque objet plutôt que de l'ensemble : cadrage au plus juste.
    const corners = this.boxes.flatMap(({ min, max }) =>
      [min.x, max.x].flatMap((x) =>
        [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))),
      ),
    );
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    // Bandeau d'aide en bas de la vue : le montage est cadré dans l'espace restant.
    const footer = Math.min(0.3, 56 / Math.max(1, this.container.clientHeight));
    const tanV = tan * 0.9 * (1 - footer);
    const tanH = tan * 0.88 * this.camera.aspect;
    const target = this.bounds.getCenter(new THREE.Vector3());
    let dist = 1;
    // Recentre la projection (la perspective grossit l'avant), puis ajuste la distance.
    for (let i = 0; i < 6; i++) {
      const pts = corners.map((c) => {
        const v = c.clone().sub(target);
        return { x: v.dot(right), y: v.dot(up), z: v.dot(dir) };
      });
      dist = Math.max(...pts.map((p) => Math.max(Math.abs(p.x) / tanH, Math.abs(p.y) / tanV) + p.z));
      const sx = pts.map((p) => p.x / (dist - p.z));
      const sy = pts.map((p) => p.y / (dist - p.z));
      target.addScaledVector(right, ((Math.min(...sx) + Math.max(...sx)) / 2) * dist);
      target.addScaledVector(up, ((Math.min(...sy) + Math.max(...sy)) / 2) * dist);
    }
    dist = Math.max(dist, 260);
    target.addScaledVector(up, -footer * tan * dist);
    this.camera.position.copy(target).addScaledVector(dir, dist);
    this.controls.target.copy(target);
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
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    for (const o of this.objects.values()) o.tick?.(dt);
    this.controls.update();
    this.composer.render();
    this.placeLabels();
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
    this.labelLayer.remove();
  }
}
