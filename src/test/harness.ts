import { SketchRunner } from '../core/mcu/arduino/runtime';
import type { Diagnostic } from '../core/mcu/host';
import { VirtualClock } from '../core/sim/clock';
import { Simulator } from '../core/sim/Simulator';
import type { Project } from '../core/circuit/types';
import { partModels } from '../parts/models';

/**
 * Banc d'essai pour les tests : exécute un projet en temps virtuel.
 *
 *   const h = startProject(project);
 *   await h.runFor(1000);           // 1 s simulée
 *   h.state('led1')                 // état visuel d'un composant
 */
export function startProject(project: Project) {
  const clock = new VirtualClock();
  const diagnostics: Diagnostic[] = [];
  let serial = '';
  const sim = new Simulator(project, partModels, {
    now: () => clock.now(),
    onDiagnostic: (d) => diagnostics.push(d),
  });
  const runner = new SketchRunner(sim, clock, { serialWrite: (t) => (serial += t) });
  let error: unknown;
  const done = runner.run(project.code).catch((e) => (error = e));
  return {
    sim,
    clock,
    runner,
    diagnostics,
    get serial() {
      return serial;
    },
    get error() {
      return error;
    },
    async runFor(ms: number) {
      await clock.runUntil(clock.now() + ms);
      if (error) throw error;
    },
    state<T = any>(partId: string): T {
      return sim.snapshot().parts[partId] as T;
    },
    async stop() {
      runner.stop();
      await clock.runUntil(clock.now() + 1);
      await Promise.race([done, Promise.resolve()]);
    },
  };
}
