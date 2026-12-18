import type { PartInstance, Point, Project, Wire } from '../core/circuit/types';

/**
 * Raccourci pour écrire un fil : w('esp:D4', 'r1:1', 'green').
 * `points` (optionnel) : coudes [x, y] pour contrôler le tracé.
 */
export function w(from: string, to: string, color = 'green', points?: [number, number][]): Wire {
  const [fp, fpin] = from.split(':');
  const [tp, tpin] = to.split(':');
  const wire: Wire = {
    id: `w-${from}-${to}`,
    from: { part: fp, pin: fpin },
    to: { part: tp, pin: tpin },
    color,
  };
  if (points) wire.points = points.map(([x, y]): Point => ({ x, y }));
  return wire;
}

export const esp32 = (x = 100, y = 80): PartInstance => ({ id: 'esp', type: 'esp32-devkit', x, y });

export interface Example {
  id: string;
  title: string;
  /** Niveau indicatif pour l'interface. */
  level: 'débutant' | 'intermédiaire' | 'avancé';
  project: Project;
}

export function example(
  id: string,
  title: string,
  level: Example['level'],
  description: string,
  parts: PartInstance[],
  wires: Wire[],
  code: string,
): Example {
  return {
    id,
    title,
    level,
    project: { version: 1, name: title, description, parts, wires, code: code.trimStart() },
  };
}
