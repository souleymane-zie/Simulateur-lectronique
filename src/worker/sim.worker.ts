/// <reference lib="webworker" />
import { SketchRunner } from '../core/mcu/arduino/runtime';
import { RealtimeClock } from '../core/sim/clock';
import { Simulator } from '../core/sim/Simulator';
import { partModels } from '../parts/models';
import type { FromWorker, ToWorker } from './protocol';

/**
 * Worker de simulation : héberge le Simulator et le SketchRunner hors du thread
 * de l'interface. Arrêter la simulation = `worker.terminate()` côté UI.
 */

const post = (msg: FromWorker) => self.postMessage(msg);

let sim: Simulator | undefined;
let runner: SketchRunner | undefined;
let serialBuffer = '';
const SNAPSHOT_INTERVAL_MS = 33;

function flush() {
  if (!sim) return;
  post({ type: 'snapshot', snapshot: sim.snapshot(), serial: serialBuffer });
  serialBuffer = '';
}

self.onmessage = (ev: MessageEvent<ToWorker>) => {
  const msg = ev.data;
  switch (msg.type) {
    case 'start': {
      const clock = new RealtimeClock();
      sim = new Simulator(msg.project, partModels, {
        now: () => clock.now(),
        onDiagnostic: (diagnostic) => post({ type: 'diagnostic', diagnostic }),
      });
      if (!sim.hasBoard) {
        post({
          type: 'diagnostic',
          diagnostic: { level: 'info', message: 'Aucune carte : seul le circuit est simulé.' },
        });
      }
      runner = new SketchRunner(sim, clock, { serialWrite: (t) => (serialBuffer += t) });
      setInterval(flush, SNAPSHOT_INTERVAL_MS);
      const code = sim.hasBoard ? msg.project.code : '';
      runner
        .run(code)
        .then(() => {
          flush();
          post({ type: 'ended' });
        })
        .catch((e: unknown) => {
          flush();
          post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
        });
      break;
    }
    case 'input':
      sim?.setInput(msg.partId, msg.key, msg.value);
      flush();
      break;
    case 'serial':
      runner?.serialInput(msg.text);
      break;
  }
};
