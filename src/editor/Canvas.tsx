import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { PartInstance, Point } from '../core/circuit/types';
import { partModels } from '../parts/models';
import { partViews } from '../parts/views';
import { pinPosition, pinRefPosition, projectBounds, routeWire } from './geometry';
import { useEditor } from './store';
import { wireColor } from './wireColors';

/**
 * Plan de travail SVG : affichage des composants et des fils, déplacement,
 * tracé des fils (clic sur une broche → clics intermédiaires → clic sur une
 * autre broche), zoom (molette) et déplacement de la vue (glisser le fond).
 */

export const PALETTE_MIME = 'application/x-simulateur-part';
const GRID = 5;
const snap = (v: number) => Math.round(v / GRID) * GRID;

type Drag =
  | { kind: 'part'; id: string; dx: number; dy: number; moved: boolean }
  | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean };

export function Canvas() {
  const svgRef = useRef<SVGSVGElement>(null);
  const project = useEditor((s) => s.project);
  const view = useEditor((s) => s.view);
  const selection = useEditor((s) => s.selection);
  const pendingWire = useEditor((s) => s.pendingWire);
  const running = useEditor((s) => s.running);
  const simParts = useEditor((s) => s.simParts);
  const liveInputs = useEditor((s) => s.liveInputs);
  const actions = useEditor.getState();
  const [cursor, setCursor] = useState<Point>({ x: 0, y: 0 });
  const [hoverPin, setHoverPin] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const projectEpoch = useEditor((s) => s.projectEpoch);

  const fitView = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const { project: p, setView } = useEditor.getState();
    const b = projectBounds(p);
    const rect = svg.getBoundingClientRect();
    const margin = 60;
    const zoom = Math.min(
      2,
      Math.max(0.3, Math.min((rect.width - margin * 2) / b.width, (rect.height - margin * 2) / b.height)),
    );
    setView({
      zoom,
      x: rect.width / 2 - (b.x + b.width / 2) * zoom,
      y: rect.height / 2 - (b.y + b.height / 2) * zoom,
    });
  };

  // Recadrage au chargement d'un projet.
  useEffect(fitView, [projectEpoch]);

  const zoomBy = (factor: number) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const zoom = Math.min(3, Math.max(0.3, view.zoom * factor));
    const mx = rect.width / 2;
    const my = rect.height / 2;
    actions.setView({
      zoom,
      x: mx - ((mx - view.x) * zoom) / view.zoom,
      y: my - ((my - view.y) * zoom) / view.zoom,
    });
  };

  const toWorld = (clientX: number, clientY: number): Point => {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: (clientX - rect.left - view.x) / view.zoom, y: (clientY - rect.top - view.y) / view.zoom };
  };

  // Raccourcis clavier.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select')) return;
      const s = useEditor.getState();
      if (e.key === 'Escape') s.cancelWire();
      if (e.key === 'Delete' || e.key === 'Backspace') s.deleteSelected();
      if (e.key === 'r' || e.key === 'R') s.rotateSelected();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Zoom à la molette (listener non passif pour empêcher le défilement de la page).
  useEffect(() => {
    const svg = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { view: v, setView } = useEditor.getState();
      const rect = svg.getBoundingClientRect();
      const zoom = Math.min(3, Math.max(0.3, v.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      setView({ zoom, x: mx - ((mx - v.x) * zoom) / v.zoom, y: my - ((my - v.y) * zoom) / v.zoom });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const onBackgroundDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    if (pendingWire) {
      const p = toWorld(e.clientX, e.clientY);
      actions.addWirePoint({ x: snap(p.x), y: snap(p.y) });
      return;
    }
    drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const onPartDown = (e: ReactPointerEvent, part: PartInstance) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    actions.select({ kind: 'part', id: part.id });
    if (running || pendingWire) return;
    const p = toWorld(e.clientX, e.clientY);
    drag.current = { kind: 'part', id: part.id, dx: p.x - part.x, dy: p.y - part.y, moved: false };
    svgRef.current!.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const p = toWorld(e.clientX, e.clientY);
    setCursor(p);
    const d = drag.current;
    if (!d) return;
    d.moved = true;
    if (d.kind === 'part') actions.movePart(d.id, snap(p.x - d.dx), snap(p.y - d.dy));
    else actions.setView({ ...view, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy });
  };

  const onPointerUp = () => {
    const d = drag.current;
    if (d?.kind === 'pan' && !d.moved) actions.select(null);
    drag.current = null;
  };

  const onDrop = (e: React.DragEvent) => {
    const type = e.dataTransfer.getData(PALETTE_MIME);
    const model = partModels[type];
    if (!model) return;
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    actions.addPart(type, snap(p.x - model.width / 2), snap(p.y - model.height / 2));
  };

  const wirePath = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');

  return (
    <>
      <svg
        ref={svgRef}
        className={`canvas ${pendingWire ? 'wiring' : ''}`}
        onPointerDown={onBackgroundDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      >
        <defs>
          <pattern id="grid" width={20} height={20} patternUnits="userSpaceOnUse">
            <circle cx={1} cy={1} r={0.8} className="grid-dot" />
          </pattern>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
          <rect x={-5000} y={-5000} width={10000} height={10000} fill="url(#grid)" />

          {project.parts.map((part) => {
            const model = partModels[part.type];
            const View = partViews[part.type];
            if (!model || !View) return null;
            const selected = selection?.kind === 'part' && selection.id === part.id;
            return (
              <g
                key={part.id}
                transform={`translate(${part.x} ${part.y}) rotate(${part.rotation ?? 0} ${model.width / 2} ${model.height / 2})`}
                onPointerDown={(e) => onPartDown(e, part)}
                // Pendant la simulation, un clic sélectionne aussi les composants qui gèrent
                // eux-mêmes la souris (potentiomètre, bouton) : leurs contrôles s'affichent.
                onPointerDownCapture={() => running && actions.select({ kind: 'part', id: part.id })}
                className="part"
              >
                {selected && (
                  <rect
                    x={-4}
                    y={-4}
                    width={model.width + 8}
                    height={model.height + 8}
                    className="selection-box"
                    rx={4}
                  />
                )}
                <View
                  id={part.id}
                  props={{ ...model.defaultProps, ...(part.props ?? {}) }}
                  state={simParts[part.id]}
                  inputs={liveInputs[part.id] ?? model.defaultInputs ?? {}}
                  running={running}
                  setInput={(key, value) => actions.setInput(part.id, key, value)}
                />
              </g>
            );
          })}

          {project.wires.map((wire) => {
            const route = routeWire(project, wire.from, wire.to, wire.points);
            if (!route) return null;
            const selected = selection?.kind === 'wire' && selection.id === wire.id;
            const d = wirePath(route);
            return (
              <g key={wire.id} className="wire">
                <path
                  d={d}
                  className="wire-hit"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    actions.select({ kind: 'wire', id: wire.id });
                  }}
                />
                {selected && <path d={d} className="wire-selected" />}
                <path d={d} className="wire-casing" />
                <path d={d} stroke={wireColor(wire.color)} className="wire-line" />
              </g>
            );
          })}

          {pendingWire &&
            (() => {
              const a = pinRefPosition(project, pendingWire.from);
              if (!a) return null;
              return <path d={wirePath([a, ...pendingWire.points, cursor])} className="wire-pending" />;
            })()}

          {/* Broches (au-dessus de tout pour être cliquables). */}
          {project.parts.map((part) => {
            const model = partModels[part.type];
            if (!model) return null;
            return model.pins.map((pin) => {
              const pos = pinPosition(part, model, pin.name)!;
              const key = `${part.id}:${pin.name}`;
              return (
                <circle
                  key={key}
                  cx={pos.x}
                  cy={pos.y}
                  r={hoverPin === key ? 4.5 : 3}
                  className={`pin ${running ? 'pin-running' : ''}`}
                  onPointerEnter={() => setHoverPin(key)}
                  onPointerLeave={() => setHoverPin(null)}
                  onPointerDown={(e) => {
                    if (running) return;
                    e.stopPropagation();
                    const ref = { part: part.id, pin: pin.name };
                    if (pendingWire) actions.completeWire(ref);
                    else actions.startWire(ref);
                  }}
                >
                  <title>{`${part.id} · ${pin.label ?? pin.name}`}</title>
                </circle>
              );
            });
          })}
        </g>
      </svg>
      <div className="zoom-controls">
        <button onClick={() => zoomBy(1.2)} title="Zoom avant">
          +
        </button>
        <button onClick={() => zoomBy(1 / 1.2)} title="Zoom arrière">
          −
        </button>
        <button onClick={fitView} title="Ajuster à l'écran">
          ⤢
        </button>
      </div>
    </>
  );
}
