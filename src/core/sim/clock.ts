/**
 * Horloges de simulation.
 *  - RealtimeClock : temps réel (navigateur, worker).
 *  - VirtualClock  : temps virtuel piloté par `runUntil`, pour des tests rapides et déterministes.
 */

export interface Clock {
  /** Temps écoulé depuis le démarrage, en millisecondes. */
  now(): number;
  /** Attend `ms` millisecondes de temps simulé. */
  sleep(ms: number): Promise<void>;
  /** Point de préemption appelé dans les boucles (évite de geler la page / fait avancer le temps virtuel). */
  yield(): Promise<void> | void;
}

const macrotask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export class RealtimeClock implements Clock {
  private start = performance.now();
  private lastYield = performance.now();

  now() {
    return performance.now() - this.start;
  }

  sleep(ms: number) {
    this.lastYield = performance.now();
    return new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)));
  }

  yield() {
    if (performance.now() - this.lastYield > 8) {
      this.lastYield = performance.now();
      return macrotask();
    }
  }
}

export class VirtualClock implements Clock {
  private t = 0;
  private seq = 0;
  private queue: { at: number; seq: number; resolve: () => void }[] = [];
  private yields = 0;

  now() {
    return this.t;
  }

  sleep(ms: number) {
    return new Promise<void>((resolve) => {
      this.queue.push({ at: this.t + Math.max(0, ms), seq: this.seq++, resolve });
      this.queue.sort((a, b) => a.at - b.at || a.seq - b.seq);
    });
  }

  yield() {
    // Une itération de boucle « coûte » 10 µs de temps simulé.
    this.t += 0.01;
    if (++this.yields % 50 === 0) return this.sleep(0);
  }

  /** Fait avancer le temps jusqu'à `ms` en réveillant les tâches en attente dans l'ordre. */
  async runUntil(ms: number) {
    for (;;) {
      await macrotask();
      const next = this.queue[0];
      if (!next || next.at > ms) break;
      this.queue.shift();
      this.t = Math.max(this.t, next.at);
      next.resolve();
    }
    this.t = Math.max(this.t, ms);
  }
}
