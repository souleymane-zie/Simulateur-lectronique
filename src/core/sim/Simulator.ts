import { buildNetlist, type Netlist } from '../circuit/netlist';
import { solveCircuit, type Element } from '../circuit/solver';
import { pinKey, type PartInstance, type Project } from '../circuit/types';
import { ESP32 } from '../mcu/esp32/esp32';
import type { Diagnostic, InterruptMode, McuHost, Peripheral, PinMode } from '../mcu/host';
import type { PartModel, PinSignal, ReadContext, StampContext } from '../../parts/types';

/**
 * Le Simulator relie le microcontrôleur (état des GPIO) au circuit :
 *  1. construit la netlist à partir du projet ;
 *  2. à chaque changement (GPIO, entrée utilisateur), « stampe » les éléments
 *     électriques de chaque composant + les GPIO, puis résout le circuit ;
 *  3. calcule l'état visuel de chaque composant (`read`).
 *
 * Il ne dépend ni de React ni du DOM : il tourne dans le worker et dans les tests.
 */

interface GpioState {
  mode: PinMode;
  level: 0 | 1;
  pwm?: { frequency: number; duty: number };
}

interface Interrupt {
  mode: InterruptMode;
  handler: () => void;
  last: 0 | 1;
}

export interface SimSnapshot {
  time: number;
  parts: Record<string, unknown>;
}

/** Nombre d'échantillons de phase utilisés pour moyenner un signal PWM. */
const PWM_PHASES = 16;

export class Simulator implements McuHost {
  readonly netlist: Netlist;
  private readonly instances: PartInstance[];
  private readonly board?: PartInstance;
  private readonly gpioPin = new Map<number, string>();
  private readonly gpio = new Map<number, GpioState>();
  private readonly inputs = new Map<string, Record<string, any>>();
  private readonly memory = new Map<string, Record<string, any>>();
  private readonly interrupts = new Map<number, Interrupt>();
  private partStates: Record<string, unknown> = {};
  private voltages = new Float64Array(0);
  private currents = new Float64Array(0);
  private handles = new Map<string, unknown>();
  private resolveRequested = false;
  private dirty = true;
  private warned = new Set<string>();

  constructor(
    project: Project,
    private readonly models: Record<string, PartModel>,
    private readonly hooks: { now: () => number; onDiagnostic?: (d: Diagnostic) => void } = { now: () => 0 },
  ) {
    this.netlist = buildNetlist(project, models);
    this.instances = project.parts.filter((p) => {
      if (models[p.type]) return true;
      this.diagnostic({ level: 'error', message: `Composant inconnu : ${p.type}`, partId: p.id });
      return false;
    });
    const boards = this.instances.filter((p) => models[p.type].board);
    this.board = boards[0];
    if (boards.length > 1)
      this.diagnostic({ level: 'warning', message: 'Une seule carte est simulée pour le moment.' });
    if (this.board) {
      for (const pin of models[this.board.type].pins)
        if (pin.gpio !== undefined) this.gpioPin.set(pin.gpio, pin.name);
    }
    for (const p of this.instances) {
      this.inputs.set(p.id, { ...(models[p.type].defaultInputs ?? {}) });
      this.memory.set(p.id, {});
    }
  }

  get hasBoard() {
    return !!this.board;
  }

  // ---------------------------------------------------------------- entrées UI

  setInput(partId: string, key: string, value: unknown) {
    const inputs = this.inputs.get(partId);
    if (!inputs) return;
    inputs[key] = value;
    this.dirty = true;
    this.refresh();
  }

  snapshot(): SimSnapshot {
    this.refresh();
    // Les bibliothèques (écrans, NeoPixel…) modifient `memory` sans toucher au circuit :
    // on recalcule toujours les états visuels.
    this.computeStates();
    if (this.resolveRequested) {
      this.dirty = true;
      this.refresh();
    }
    return { time: this.hooks.now(), parts: this.partStates };
  }

  /** Tension d'une broche de n'importe quel composant (utile aux tests). */
  voltageAt(partId: string, pin: string): number {
    this.refresh();
    return this.nodeVoltage(this.netlist.nodeOf.get(pinKey({ part: partId, pin })));
  }

  // ---------------------------------------------------------------- McuHost

  pinMode(gpio: number, mode: PinMode) {
    if (!this.checkGpio(gpio)) return;
    if (ESP32.inputOnly.has(gpio) && mode !== 'input') {
      this.warnOnce(`GPIO${gpio} est en entrée seule (pas de sortie ni de pull-up/pull-down interne).`);
      if (mode === 'output') return;
      mode = 'input';
    }
    const st = this.state(gpio);
    st.mode = mode;
    st.pwm = undefined;
    this.dirty = true;
  }

  digitalWrite(gpio: number, level: 0 | 1) {
    if (!this.checkGpio(gpio)) return;
    const st = this.state(gpio);
    if (st.mode !== 'output') {
      // Comme sur un vrai ESP32, écrire sur une entrée ne fait rien d'électrique.
      this.warnOnce(`digitalWrite(${gpio}) sans pinMode(${gpio}, OUTPUT).`);
    }
    st.level = level;
    st.pwm = undefined;
    this.dirty = true;
  }

  digitalRead(gpio: number): 0 | 1 {
    if (!this.checkGpio(gpio)) return 0;
    return this.analogVoltage(gpio) > ESP32.inputThreshold ? 1 : 0;
  }

  analogVoltage(gpio: number): number {
    this.refresh();
    const pin = this.gpioPin.get(gpio);
    if (!pin || !this.board) return 0;
    return this.nodeVoltage(this.netlist.nodeOf.get(pinKey({ part: this.board.id, pin })));
  }

  setPwm(gpio: number, frequency: number, duty: number) {
    if (!this.checkGpio(gpio)) return;
    if (ESP32.inputOnly.has(gpio)) {
      this.warnOnce(`GPIO${gpio} ne peut pas générer de PWM (entrée seule).`);
      return;
    }
    const st = this.state(gpio);
    st.mode = 'output';
    st.pwm = frequency > 0 ? { frequency, duty: Math.min(1, Math.max(0, duty)) } : undefined;
    if (!st.pwm) st.level = 0;
    this.dirty = true;
  }

  findPeripheral(gpio: number, type: string, pin: string): Peripheral | undefined {
    return this.findPeripherals(gpio, pin).find((p) => p.type === type);
  }

  findPeripherals(gpio: number, pin: string): Peripheral[] {
    const boardPin = this.gpioPin.get(gpio);
    if (!boardPin || !this.board) return [];
    const node = this.netlist.nodeOf.get(pinKey({ part: this.board.id, pin: boardPin }));
    if (node === undefined) return [];
    const result: Peripheral[] = [];
    for (const ref of this.netlist.pinsOfNode.get(node) ?? []) {
      if (ref.pin !== pin || ref.part === this.board.id) continue;
      const inst = this.instances.find((p) => p.id === ref.part);
      if (!inst) continue;
      result.push({
        id: inst.id,
        type: inst.type,
        props: this.propsOf(inst),
        inputs: this.inputs.get(inst.id)!,
        memory: this.memory.get(inst.id)!,
        voltage: (p) => this.voltageAt(inst.id, p),
      });
    }
    return result;
  }

  attachInterrupt(gpio: number, mode: InterruptMode, handler: () => void) {
    this.interrupts.set(gpio, { mode, handler, last: this.digitalRead(gpio) });
  }

  detachInterrupt(gpio: number) {
    this.interrupts.delete(gpio);
  }

  poll() {
    this.refresh();
  }

  diagnostic(d: Diagnostic) {
    this.hooks.onDiagnostic?.(d);
  }

  // ---------------------------------------------------------------- interne

  private warnOnce(message: string) {
    if (this.warned.has(message)) return;
    this.warned.add(message);
    this.diagnostic({ level: 'warning', message });
  }

  private checkGpio(gpio: number) {
    if (this.gpioPin.has(gpio)) return true;
    if (!this.board) return false;
    if (ESP32.uart0.has(gpio)) this.warnOnce(`GPIO${gpio} est réservée au port série (UART0).`);
    else this.warnOnce(`GPIO${gpio} n'existe pas sur cette carte.`);
    return false;
  }

  private state(gpio: number): GpioState {
    let st = this.gpio.get(gpio);
    if (!st) {
      st = { mode: 'input', level: 0 };
      this.gpio.set(gpio, st);
    }
    return st;
  }

  private propsOf(inst: PartInstance) {
    return { ...this.models[inst.type].defaultProps, ...(inst.props ?? {}) };
  }

  private nodeVoltage(node: number | undefined) {
    if (node === undefined || node < 0) return 0;
    return this.voltages[node] ?? 0;
  }

  private refresh() {
    if (!this.dirty) return;
    this.dirty = false;
    this.solve();
    this.checkInterrupts();
  }

  /** Résout le circuit puis calcule les états ; recommence si un composant le demande (relais…). */
  private solve() {
    for (let i = 0; i < 5; i++) {
      this.solveElectrical();
      this.computeStates();
      if (!this.resolveRequested) break;
    }
  }

  private solveElectrical() {
    const { netlist } = this;
    const elements: Element[] = [];
    /** Pour chaque source PWM : indice de l'élément et rapport cyclique. */
    const pwmSources: { index: number; duty: number; high: number }[] = [];
    const node = (partId: string, pin: string) => {
      const n = netlist.nodeOf.get(pinKey({ part: partId, pin }));
      if (n === undefined) throw new Error(`Broche inconnue ${partId}:${pin}`);
      return n;
    };

    const handles = new Map<string, unknown>();
    for (const inst of this.instances) {
      const model = this.models[inst.type];
      if (!model.stamp) continue;
      const ctx: StampContext = {
        resistor: (a, b, ohms) =>
          elements.push({ kind: 'R', a: node(inst.id, a), b: node(inst.id, b), ohms }) - 1,
        diode: (a, c, vf, ron) =>
          elements.push({ kind: 'D', a: node(inst.id, a), c: node(inst.id, c), vf, ron }) - 1,
        source: (pin, volts, ohms) => elements.push({ kind: 'S', a: node(inst.id, pin), volts, ohms }) - 1,
      };
      handles.set(
        inst.id,
        model.stamp(ctx, this.propsOf(inst), this.inputs.get(inst.id)!, this.memory.get(inst.id)!),
      );
    }

    if (this.board) {
      // Alimentation USB : rails 3V3 et 5V.
      elements.push({ kind: 'S', a: netlist.globalNode['3V3'], volts: ESP32.vcc, ohms: 0.05 });
      elements.push({ kind: 'S', a: netlist.globalNode['5V'], volts: 5, ohms: 0.05 });
      for (const [gpio, st] of this.gpio) {
        const pin = this.gpioPin.get(gpio);
        if (!pin) continue;
        const a = node(this.board.id, pin);
        if (st.mode === 'output') {
          const index =
            elements.push({ kind: 'S', a, volts: st.level ? ESP32.vcc : 0, ohms: ESP32.outputResistance }) -
            1;
          if (st.pwm && st.pwm.duty > 0 && st.pwm.duty < 1)
            pwmSources.push({ index, duty: st.pwm.duty, high: ESP32.vcc });
          else if (st.pwm) (elements[index] as { volts: number }).volts = st.pwm.duty >= 1 ? ESP32.vcc : 0;
        } else if (st.mode === 'input_pullup') {
          elements.push({ kind: 'S', a, volts: ESP32.vcc, ohms: ESP32.pullResistance });
        } else if (st.mode === 'input_pulldown') {
          elements.push({ kind: 'S', a, volts: 0, ohms: ESP32.pullResistance });
        }
      }
    }

    // Moyenne sur les phases PWM (1 seule phase sans PWM).
    const phases = pwmSources.length ? PWM_PHASES : 1;
    const voltages = new Float64Array(netlist.nodeCount);
    const currents = new Float64Array(elements.length);
    for (let k = 0; k < phases; k++) {
      const phase = (k + 0.5) / phases;
      for (const s of pwmSources)
        (elements[s.index] as { volts: number }).volts = phase < s.duty ? s.high : 0;
      const res = solveCircuit(netlist.nodeCount, elements);
      for (let i = 0; i < voltages.length; i++) voltages[i] += res.voltages[i] / phases;
      for (let i = 0; i < currents.length; i++) currents[i] += res.currents[i] / phases;
    }
    this.voltages = voltages;
    this.currents = currents;
    this.handles = handles;
  }

  private computeStates() {
    const { netlist, currents } = this;
    this.resolveRequested = false;
    const states: Record<string, unknown> = {};
    for (const inst of this.instances) {
      const model = this.models[inst.type];
      if (!model.read) continue;
      const ctx: ReadContext = {
        voltage: (pin) => this.nodeVoltage(netlist.nodeOf.get(pinKey({ part: inst.id, pin }))),
        current: (el) => currents[el] ?? 0,
        signal: (pin) => this.signalOn(netlist.nodeOf.get(pinKey({ part: inst.id, pin }))),
        requestResolve: () => (this.resolveRequested = true),
      };
      states[inst.id] = model.read(
        ctx,
        this.handles.get(inst.id),
        this.propsOf(inst),
        this.inputs.get(inst.id)!,
        this.memory.get(inst.id)!,
      );
    }
    this.partStates = states;
  }

  private signalOn(node: number | undefined): PinSignal | undefined {
    if (node === undefined || !this.board) return undefined;
    for (const [gpio, st] of this.gpio) {
      if (st.mode !== 'output') continue;
      const pin = this.gpioPin.get(gpio);
      if (!pin || this.netlist.nodeOf.get(pinKey({ part: this.board.id, pin })) !== node) continue;
      return st.pwm ? { gpio, ...st.pwm } : { gpio, frequency: 0, duty: st.level };
    }
    return undefined;
  }

  private checkInterrupts() {
    for (const [gpio, it] of this.interrupts) {
      const pin = this.gpioPin.get(gpio);
      if (!pin || !this.board) continue;
      const v = this.nodeVoltage(this.netlist.nodeOf.get(pinKey({ part: this.board.id, pin })));
      const level: 0 | 1 = v > ESP32.inputThreshold ? 1 : 0;
      if (level === it.last) continue;
      const fire = it.mode === 'change' || (it.mode === 'rising' ? level === 1 : level === 0);
      it.last = level;
      if (fire) it.handler();
    }
  }
}
