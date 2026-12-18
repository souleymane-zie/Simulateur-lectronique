import { partModels } from '../parts/models';
import type { PartCategory } from '../parts/types';
import { PALETTE_MIME } from './Canvas';
import { useEditor } from './store';

const CATEGORIES: [PartCategory, string][] = [
  ['board', 'Cartes'],
  ['output', 'Sorties'],
  ['input', 'Entrées'],
  ['sensor', 'Capteurs'],
  ['passive', 'Passifs'],
];

export function Palette() {
  const running = useEditor((s) => s.running);
  const addPart = (type: string) => {
    const { view, addPart: add } = useEditor.getState();
    add(type, (300 - view.x) / view.zoom, (200 - view.y) / view.zoom);
  };
  return (
    <div className="palette">
      <h3>Composants</h3>
      {CATEGORIES.map(([cat, label]) => {
        const models = Object.values(partModels).filter((m) => m.category === cat);
        if (!models.length) return null;
        return (
          <div key={cat}>
            <h4>{label}</h4>
            {models.map((m) => (
              <button
                key={m.type}
                className="palette-item"
                disabled={running}
                draggable={!running}
                title={m.description}
                onDragStart={(e) => e.dataTransfer.setData(PALETTE_MIME, m.type)}
                onClick={() => addPart(m.type)}
              >
                {m.label}
              </button>
            ))}
          </div>
        );
      })}
      <p className="hint">
        Glissez un composant sur le plan. Cliquez une broche puis une autre pour tracer un fil (clics
        intermédiaires = coudes, Échap = annuler). <kbd>R</kbd> pivote, <kbd>Suppr</kbd> efface.
      </p>
    </div>
  );
}
