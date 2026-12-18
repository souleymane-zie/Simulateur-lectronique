import type { PartInstance, PinRef, Point, Project } from '../core/circuit/types';
import type { PartModel } from '../parts/types';
import { partModels } from '../parts/models';

/** Position absolue d'une broche, en tenant compte de la rotation (autour du centre du composant). */
export function pinPosition(part: PartInstance, model: PartModel, pinName: string): Point | undefined {
  const pin = model.pins.find((p) => p.name === pinName);
  if (!pin) return undefined;
  return rotatePoint(part, model, pin.x, pin.y);
}

export function rotatePoint(part: PartInstance, model: PartModel, px: number, py: number): Point {
  const cx = model.width / 2;
  const cy = model.height / 2;
  const rad = ((part.rotation ?? 0) * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: part.x + cx + dx * Math.cos(rad) - dy * Math.sin(rad),
    y: part.y + cy + dx * Math.sin(rad) + dy * Math.cos(rad),
  };
}

export function pinRefPosition(project: Project, ref: PinRef): Point | undefined {
  const part = project.parts.find((p) => p.id === ref.part);
  const model = part && partModels[part.type];
  return part && model ? pinPosition(part, model, ref.pin) : undefined;
}

/** Direction de sortie d'une broche : vers le bord le plus proche du composant (puis rotation). */
export function pinDirection(part: PartInstance, model: PartModel, pinName: string): Point {
  const pin = model.pins.find((p) => p.name === pinName);
  if (!pin) return { x: 0, y: 1 };
  const d = [
    { v: pin.x, dir: { x: -1, y: 0 } },
    { v: model.width - pin.x, dir: { x: 1, y: 0 } },
    { v: pin.y, dir: { x: 0, y: -1 } },
    { v: model.height - pin.y, dir: { x: 0, y: 1 } },
  ].sort((a, b) => a.v - b.v)[0].dir;
  const rad = ((part.rotation ?? 0) * Math.PI) / 180;
  return {
    x: Math.round(d.x * Math.cos(rad) - d.y * Math.sin(rad)),
    y: Math.round(d.x * Math.sin(rad) + d.y * Math.cos(rad)),
  };
}

const STUB = 12;

/**
 * Tracé orthogonal d'un fil sans coudes définis : sortie perpendiculaire de
 * chaque broche puis un « Z ». Avec des coudes (`points`), on les relie tels quels.
 */
export function routeWire(
  project: Project,
  from: PinRef,
  to: PinRef,
  points: Point[] = [],
): Point[] | undefined {
  const ends = [from, to].map((ref) => {
    const part = project.parts.find((p) => p.id === ref.part);
    const model = part && partModels[part.type];
    const pos = part && model && pinPosition(part, model, ref.pin);
    if (!pos) return undefined;
    const dir = pinDirection(part, model, ref.pin);
    return { pos, stub: { x: pos.x + dir.x * STUB, y: pos.y + dir.y * STUB }, horizontal: dir.x !== 0 };
  });
  const [a, b] = ends;
  if (!a || !b) return undefined;
  if (points.length) return [a.pos, a.stub, ...points, b.stub, b.pos];
  // Sorties perpendiculaires : un seul coude (« L »).
  if (a.horizontal !== b.horizontal) {
    const corner = a.horizontal ? { x: b.stub.x, y: a.stub.y } : { x: a.stub.x, y: b.stub.y };
    return [a.pos, a.stub, corner, b.stub, b.pos];
  }
  const mid: Point[] = a.horizontal
    ? [
        { x: (a.stub.x + b.stub.x) / 2, y: a.stub.y },
        { x: (a.stub.x + b.stub.x) / 2, y: b.stub.y },
      ]
    : [
        { x: a.stub.x, y: (a.stub.y + b.stub.y) / 2 },
        { x: b.stub.x, y: (a.stub.y + b.stub.y) / 2 },
      ];
  return [a.pos, a.stub, ...mid, b.stub, b.pos];
}

/** Boîte englobante de tous les composants. */
export function projectBounds(project: Project) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const part of project.parts) {
    const model = partModels[part.type];
    if (!model) continue;
    const rotated = (part.rotation ?? 0) % 180 !== 0;
    const w = rotated ? model.height : model.width;
    const h = rotated ? model.width : model.height;
    const cx = part.x + model.width / 2;
    const cy = part.y + model.height / 2;
    minX = Math.min(minX, cx - w / 2);
    minY = Math.min(minY, cy - h / 2);
    maxX = Math.max(maxX, cx + w / 2);
    maxY = Math.max(maxY, cy + h / 2);
  }
  for (const wire of project.wires) {
    for (const pt of wire.points ?? []) {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
    }
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 400, height: 300 };
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
