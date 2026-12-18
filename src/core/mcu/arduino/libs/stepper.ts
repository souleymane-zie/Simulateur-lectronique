import type { LibContext } from './context';

/**
 * Moteurs pas à pas : `Stepper` (bibliothèque Arduino) et `AccelStepper`.
 * Comme les vraies bibliothèques, elles ne font que piloter les broches des
 * bobines ; c'est le modèle du moteur (`stepper-28byj`) qui déduit la rotation
 * de la séquence des bobines alimentées. Un mauvais ordre de broches fait donc
 * vibrer le moteur, comme en vrai.
 */

/** Séquences (broche 1..4) : pas entier à deux bobines et demi-pas. */
const FULL_STEP = [
  [1, 0, 1, 0],
  [0, 1, 1, 0],
  [0, 1, 0, 1],
  [1, 0, 0, 1],
];
const HALF_STEP = [
  [1, 0, 0, 0],
  [1, 0, 1, 0],
  [0, 0, 1, 0],
  [0, 1, 1, 0],
  [0, 1, 0, 0],
  [0, 1, 0, 1],
  [0, 0, 0, 1],
  [1, 0, 0, 1],
];

/** Pilote 4 fils commun aux deux bibliothèques. */
class CoilDriver {
  constructor(
    private readonly ctx: LibContext,
    readonly pins: number[],
  ) {
    for (const p of pins) ctx.host.pinMode(p, 'output');
  }
  /** Applique la phase `index` de la séquence puis résout le circuit (le moteur « voit » chaque pas). */
  apply(sequence: number[][], index: number) {
    const levels = sequence[((index % sequence.length) + sequence.length) % sequence.length];
    this.pins.forEach((p, i) => this.ctx.host.digitalWrite(p, levels[i] as 0 | 1));
    this.ctx.host.poll();
  }
  release() {
    for (const p of this.pins) this.ctx.host.digitalWrite(p, 0);
    this.ctx.host.poll();
  }
}

/** Au-delà de cette avance sur l'horloge (ms), une boucle de pas rend la main. */
const SLICE_MS = 10;

export function createStepper(ctx: LibContext) {
  return class Stepper {
    private readonly driver: CoilDriver;
    private readonly stepsPerRevolution: number;
    private stepDelayMs = 0;
    private phase = 0;

    constructor(steps: number, p1: number, p2: number, p3?: number, p4?: number) {
      this.stepsPerRevolution = Number(steps) || 2048;
      if (p3 === undefined || p4 === undefined) {
        throw new Error('Stepper : seul le câblage 4 fils est simulé (Stepper(pas, in1, in2, in3, in4)).');
      }
      this.driver = new CoilDriver(ctx, [p1, p2, p3, p4].map(Number));
    }

    /** Vitesse en tours par minute. */
    setSpeed(rpm: number) {
      this.stepDelayMs = rpm > 0 ? 60000 / (this.stepsPerRevolution * Number(rpm)) : 0;
    }

    /** Fait `n` pas (négatif = sens inverse). Bloquant, comme la vraie bibliothèque. */
    async step(n: number) {
      const count = Math.trunc(Number(n));
      const dir = Math.sign(count);
      let due = ctx.clock.now();
      for (let i = 0; i < Math.abs(count); i++) {
        this.phase += dir;
        this.driver.apply(FULL_STEP, this.phase);
        due += this.stepDelayMs;
        if (due - ctx.clock.now() >= SLICE_MS) await ctx.sleep(due - ctx.clock.now());
      }
      if (due > ctx.clock.now()) await ctx.sleep(due - ctx.clock.now());
    }

    version() {
      return 5;
    }
  };
}

export function createAccelStepper(ctx: LibContext) {
  return class AccelStepper {
    static readonly DRIVER = 1;
    static readonly FULL2WIRE = 2;
    static readonly FULL4WIRE = 4;
    static readonly HALF4WIRE = 8;

    private readonly driver: CoilDriver;
    private readonly sequence: number[][];
    private pos = 0;
    private target = 0;
    /** Vitesse courante, en pas/s (signée). */
    private speedV = 0;
    private maxSpeedV = 1;
    private accel = 0;
    private lastStep = 0;

    constructor(mode = 4, p1 = 2, p2 = 3, p3 = 4, p4 = 5) {
      const m = Number(mode);
      if (m !== 4 && m !== 8) {
        throw new Error('AccelStepper : seuls FULL4WIRE et HALF4WIRE sont simulés.');
      }
      this.sequence = m === 8 ? HALF_STEP : FULL_STEP;
      this.driver = new CoilDriver(ctx, [p1, p2, p3, p4].map(Number));
    }

    setMaxSpeed(v: number) {
      this.maxSpeedV = Math.abs(Number(v)) || 1;
      this.computeNewSpeed();
    }
    maxSpeed() {
      return this.maxSpeedV;
    }
    setAcceleration(a: number) {
      this.accel = Math.abs(Number(a));
      this.computeNewSpeed();
    }
    setSpeed(v: number) {
      const s = Number(v);
      this.speedV = Math.sign(s) * Math.min(Math.abs(s), this.maxSpeedV);
    }
    speed() {
      return this.speedV;
    }
    moveTo(p: number) {
      this.target = Math.trunc(Number(p));
      this.computeNewSpeed();
    }
    move(d: number) {
      this.moveTo(this.pos + Math.trunc(Number(d)));
    }
    distanceToGo() {
      return this.target - this.pos;
    }
    targetPosition() {
      return this.target;
    }
    currentPosition() {
      return this.pos;
    }
    setCurrentPosition(p: number) {
      this.pos = this.target = Math.trunc(Number(p));
      this.speedV = 0;
    }
    isRunning() {
      return this.speedV !== 0 || this.target !== this.pos;
    }
    /** Arrêt au plus vite en respectant la décélération. */
    stop() {
      if (this.speedV === 0) return;
      const stopSteps = this.accel > 0 ? Math.ceil((this.speedV * this.speedV) / (2 * this.accel)) : 0;
      this.moveTo(this.pos + Math.sign(this.speedV) * stopSteps);
    }
    disableOutputs() {
      this.driver.release();
    }
    enableOutputs() {
      this.driver.apply(this.sequence, this.pos);
    }

    /** Fait un pas si l'intervalle à la vitesse courante est écoulé (vitesse constante). */
    runSpeed() {
      if (this.speedV === 0) return false;
      const now = ctx.clock.now();
      const interval = 1000 / Math.abs(this.speedV);
      // Rattrapage limité : après une longue pause, on ne « saute » pas de pas.
      if (now - this.lastStep > 50 + interval) this.lastStep = now - interval;
      if (now - this.lastStep < interval) return false;
      this.lastStep += interval;
      this.pos += Math.sign(this.speedV);
      this.driver.apply(this.sequence, this.pos);
      return true;
    }

    /** Un pas au plus, avec accélération ; à appeler aussi souvent que possible. */
    run() {
      if (this.runSpeed()) this.computeNewSpeed();
      return this.isRunning();
    }

    /** Va jusqu'à la cible (bloquant). */
    async runToPosition() {
      while (this.run()) {
        if (this.speedV === 0) continue;
        const wait = this.lastStep + 1000 / Math.abs(this.speedV) - ctx.clock.now();
        if (wait > 0) await ctx.sleep(Math.max(wait, 1));
      }
    }
    async runToNewPosition(p: number) {
      this.moveTo(p);
      await this.runToPosition();
    }

    /** Profil trapézoïdal simplifié : on accélère, puis on freine pour s'arrêter pile sur la cible. */
    private computeNewSpeed() {
      const d = this.target - this.pos;
      const v = Math.abs(this.speedV);
      if (this.accel <= 0) {
        this.speedV = d === 0 ? 0 : Math.sign(d) * this.maxSpeedV;
        return;
      }
      const stopSteps = (v * v) / (2 * this.accel);
      if (d === 0 && stopSteps <= 1) {
        this.speedV = 0;
        return;
      }
      const dir = Math.sign(this.speedV) || Math.sign(d);
      if (v === 0) {
        if (this.lastStep < ctx.clock.now() - 1000) this.lastStep = ctx.clock.now();
        this.speedV = Math.sign(d) * Math.min(this.maxSpeedV, Math.sqrt(2 * this.accel));
        return;
      }
      const braking = Math.sign(d) !== dir || stopSteps >= Math.abs(d);
      const nv = braking
        ? Math.sqrt(Math.max(v * v - 2 * this.accel, 0))
        : Math.min(this.maxSpeedV, Math.sqrt(v * v + 2 * this.accel));
      this.speedV = nv === 0 && d !== 0 ? Math.sign(d) * Math.sqrt(2 * this.accel) : dir * nv;
    }
  };
}
