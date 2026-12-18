import type { Project } from '../core/circuit/types';
import type { FromWorker, ToWorker } from '../worker/protocol';

/** Pilote le worker de simulation depuis le thread principal. */
export class SimClient {
  private worker?: Worker;

  start(project: Project, onMessage: (msg: FromWorker) => void) {
    this.stop();
    this.worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent<FromWorker>) => onMessage(ev.data);
    this.worker.onerror = (ev) => onMessage({ type: 'error', message: ev.message || 'Erreur du worker' });
    this.send({ type: 'start', project });
  }

  stop() {
    this.worker?.terminate();
    this.worker = undefined;
  }

  send(msg: ToWorker) {
    this.worker?.postMessage(msg);
  }
}
