import { create } from 'zustand';
import type { PartInstance, PinRef, Point, Project, Rotation, Wire } from '../core/circuit/types';
import type { Diagnostic } from '../core/mcu/host';
import { examples } from '../examples';
import { partModels } from '../parts/models';
import { BuzzerAudio } from './audio';
import { SimClient } from './simClient';

/**
 * État global de l'éditeur (zustand). Toute modification du projet passe par
 * les actions ci-dessous ; les composants React ne modifient jamais `project`
 * directement.
 */

export type Selection = { kind: 'part' | 'wire'; id: string } | null;
export type Theme = 'dark' | 'light';
export type ViewMode = '2d' | '3d';

export interface EditorState {
  project: Project;
  selection: Selection;
  /** Fil en cours de tracé. */
  pendingWire: { from: PinRef; points: Point[] } | null;
  view: { x: number; y: number; zoom: number };
  /** Incrémenté à chaque chargement de projet : le Canvas recadre la vue. */
  projectEpoch: number;

  running: boolean;
  /** États visuels des composants reçus du worker. */
  simParts: Record<string, any>;
  /** Entrées utilisateur pendant la simulation (miroir de celles du worker). */
  liveInputs: Record<string, Record<string, unknown>>;
  serial: string;
  diagnostics: Diagnostic[];
  simTime: number;
  muted: boolean;
  /** Thème de l'interface (mémorisé dans le navigateur). */
  theme: Theme;
  /** Plan de travail 2D (édition) ou vue 3D réaliste. */
  viewMode: ViewMode;

  loadProject(project: Project): void;
  setCode(code: string): void;
  setName(name: string): void;
  addPart(type: string, x: number, y: number): string;
  movePart(id: string, x: number, y: number): void;
  rotateSelected(): void;
  updatePartProps(id: string, props: Record<string, unknown>): void;
  deleteSelected(): void;
  select(selection: Selection): void;
  startWire(from: PinRef): void;
  addWirePoint(p: Point): void;
  completeWire(to: PinRef): void;
  cancelWire(): void;
  updateWire(id: string, patch: Partial<Wire>): void;
  setView(view: EditorState['view']): void;

  start(): void;
  stop(): void;
  setInput(partId: string, key: string, value: unknown): void;
  sendSerial(text: string): void;
  clearSerial(): void;
  toggleMute(): void;
  toggleTheme(): void;
  setViewMode(mode: ViewMode): void;
}

const STORAGE_KEY = 'simulateur-electronique:project';
const PREFS_KEY = 'simulateur-electronique:prefs';

interface Prefs {
  theme: Theme;
  viewMode: ViewMode;
}

function loadPrefs(): Prefs {
  const fallback: Prefs = {
    theme:
      typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark',
    viewMode: '2d',
  };
  try {
    return { ...fallback, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>) };
  } catch {
    return fallback;
  }
}

function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* stockage indisponible */
  }
}

/** Applique le thème à la page (variables CSS sous `:root[data-theme]`). */
export function applyTheme(theme: Theme) {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme;
}

const prefs = loadPrefs();
applyTheme(prefs.theme);
const SERIAL_MAX = 20000;
const sim = new SimClient();
const audio = new BuzzerAudio();

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

function initialProject(): Project {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as Project;
  } catch {
    /* stockage indisponible */
  }
  return clone(examples[0].project);
}

function uniqueId(project: Project, prefix: string) {
  const ids = new Set([...project.parts.map((p) => p.id), ...project.wires.map((w) => w.id)]);
  let n = 1;
  while (ids.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

const samePin = (a: PinRef, b: PinRef) => a.part === b.part && a.pin === b.pin;

export const useEditor = create<EditorState>((set, get) => {
  /** Applique une modification au projet (interdite pendant la simulation). */
  const edit = (fn: (p: Project) => void) => {
    if (get().running) return;
    const project = clone(get().project);
    fn(project);
    set({ project });
  };

  return {
    project: initialProject(),
    selection: null,
    pendingWire: null,
    view: { x: 40, y: 20, zoom: 1 },
    projectEpoch: 0,
    running: false,
    simParts: {},
    liveInputs: {},
    serial: '',
    diagnostics: [],
    simTime: 0,
    muted: false,
    theme: prefs.theme,
    viewMode: prefs.viewMode,

    loadProject(project) {
      get().stop();
      set({
        project: clone(project),
        selection: null,
        pendingWire: null,
        serial: '',
        diagnostics: [],
        projectEpoch: get().projectEpoch + 1,
      });
    },
    setCode(code) {
      set({ project: { ...get().project, code } });
    },
    setName(name) {
      set({ project: { ...get().project, name } });
    },
    addPart(type, x, y) {
      const prefix = type.replace(/-.*/, '').replace(/[^a-z]/g, '');
      const id = uniqueId(get().project, prefix);
      edit((p) => p.parts.push({ id, type, x: Math.round(x), y: Math.round(y) }));
      set({ selection: { kind: 'part', id } });
      return id;
    },
    movePart(id, x, y) {
      if (get().running) return;
      const project = get().project;
      set({
        project: {
          ...project,
          parts: project.parts.map((p) => (p.id === id ? { ...p, x: Math.round(x), y: Math.round(y) } : p)),
        },
      });
    },
    rotateSelected() {
      const sel = get().selection;
      if (sel?.kind !== 'part') return;
      edit((p) => {
        const part = p.parts.find((x) => x.id === sel.id);
        if (part) part.rotation = (((part.rotation ?? 0) + 90) % 360) as Rotation;
      });
    },
    updatePartProps(id, props) {
      edit((p) => {
        const part = p.parts.find((x) => x.id === id);
        if (part) part.props = { ...(part.props ?? {}), ...props };
      });
    },
    deleteSelected() {
      const sel = get().selection;
      if (!sel) return;
      edit((p) => {
        if (sel.kind === 'part') {
          p.parts = p.parts.filter((x: PartInstance) => x.id !== sel.id);
          p.wires = p.wires.filter((w) => w.from.part !== sel.id && w.to.part !== sel.id);
        } else {
          p.wires = p.wires.filter((w) => w.id !== sel.id);
        }
      });
      set({ selection: null });
    },
    select(selection) {
      set({ selection });
    },
    startWire(from) {
      if (get().running) return;
      set({ pendingWire: { from, points: [] }, selection: null });
    },
    addWirePoint(pt) {
      const pw = get().pendingWire;
      if (pw)
        set({ pendingWire: { ...pw, points: [...pw.points, { x: Math.round(pt.x), y: Math.round(pt.y) }] } });
    },
    completeWire(to) {
      const pw = get().pendingWire;
      if (!pw) return;
      if (samePin(pw.from, to)) return set({ pendingWire: null });
      const exists = get().project.wires.some(
        (w) =>
          (samePin(w.from, pw.from) && samePin(w.to, to)) || (samePin(w.from, to) && samePin(w.to, pw.from)),
      );
      if (!exists) {
        const id = uniqueId(get().project, 'w');
        edit((p) => p.wires.push({ id, from: pw.from, to, color: 'green', points: pw.points }));
        set({ selection: { kind: 'wire', id } });
      }
      set({ pendingWire: null });
    },
    cancelWire() {
      set({ pendingWire: null });
    },
    updateWire(id, patch) {
      edit((p) => {
        const i = p.wires.findIndex((w) => w.id === id);
        if (i >= 0) p.wires[i] = { ...p.wires[i], ...patch };
      });
    },
    setView(view) {
      set({ view });
    },

    start() {
      const { project } = get();
      audio.resume();
      const liveInputs: EditorState['liveInputs'] = {};
      for (const part of project.parts) {
        const inputs = partModels[part.type]?.defaultInputs;
        if (inputs) liveInputs[part.id] = { ...inputs };
      }
      set({
        running: true,
        serial: '',
        diagnostics: [],
        simParts: {},
        liveInputs,
        pendingWire: null,
        simTime: 0,
      });
      sim.start(project, (msg) => {
        switch (msg.type) {
          case 'snapshot': {
            const serial = (get().serial + msg.serial).slice(-SERIAL_MAX);
            set({ simParts: msg.snapshot.parts, serial, simTime: msg.snapshot.time });
            const freqs: Record<string, number> = {};
            for (const part of get().project.parts) {
              if (part.type === 'buzzer')
                freqs[part.id] =
                  (msg.snapshot.parts[part.id] as { frequency?: number } | undefined)?.frequency ?? 0;
            }
            audio.update(freqs);
            break;
          }
          case 'diagnostic':
            set({ diagnostics: [...get().diagnostics, msg.diagnostic] });
            break;
          case 'error':
            set({ diagnostics: [...get().diagnostics, { level: 'error', message: msg.message }] });
            get().stop();
            break;
          case 'ended':
            break;
        }
      });
    },
    stop() {
      sim.stop();
      audio.stopAll();
      set({ running: false, simParts: {} });
    },
    setInput(partId, key, value) {
      const liveInputs = { ...get().liveInputs, [partId]: { ...get().liveInputs[partId], [key]: value } };
      set({ liveInputs });
      sim.send({ type: 'input', partId, key, value });
    },
    sendSerial(text) {
      sim.send({ type: 'serial', text });
    },
    clearSerial() {
      set({ serial: '' });
    },
    toggleTheme() {
      const theme: Theme = get().theme === 'dark' ? 'light' : 'dark';
      applyTheme(theme);
      set({ theme });
      savePrefs({ theme, viewMode: get().viewMode });
    },

    setViewMode(viewMode) {
      set({ viewMode, pendingWire: null });
      savePrefs({ theme: get().theme, viewMode });
    },

    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.muted) audio.stopAll();
      set({ muted: audio.muted });
    },
  };
});

// Sauvegarde automatique du projet.
let saveTimer: ReturnType<typeof setTimeout> | undefined;
useEditor.subscribe((state, prev) => {
  if (state.project === prev.project) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.project));
    } catch {
      /* quota dépassé, navigation privée… */
    }
  }, 300);
});
