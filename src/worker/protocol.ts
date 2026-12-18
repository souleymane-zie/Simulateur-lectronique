import type { Project } from '../core/circuit/types';
import type { Diagnostic } from '../core/mcu/host';
import type { SimSnapshot } from '../core/sim/Simulator';

/** Messages UI → worker. */
export type ToWorker =
  | { type: 'start'; project: Project }
  | { type: 'input'; partId: string; key: string; value: unknown }
  | { type: 'serial'; text: string };

/** Messages worker → UI. */
export type FromWorker =
  | { type: 'snapshot'; snapshot: SimSnapshot; serial: string }
  | { type: 'diagnostic'; diagnostic: Diagnostic }
  | { type: 'error'; message: string }
  | { type: 'ended' };
