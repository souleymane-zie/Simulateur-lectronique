import { useState } from 'react';
import { partModels } from '../parts/models';
import { clamp, parseNumber } from './numberInput';
import type { FieldSchema } from '../parts/types';
import { WIRE_COLORS } from './wireColors';
import { useEditor } from './store';

/**
 * Champ numérique saisi au clavier. Le texte en cours est gardé localement : une
 * saisie incomplète (« - », champ vide) n'est jamais envoyée, et une valeur hors
 * limites n'est appliquée (ramenée dans les limites) qu'en validant (Entrée ou
 * sortie du champ).
 */
function NumberInput({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const n = draft === null ? undefined : parseNumber(draft);
    if (n !== undefined && n !== value) onChange(clamp(n, min, max));
    setDraft(null);
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      className="number-input"
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = parseNumber(e.target.value);
        if (n !== undefined && n === clamp(n, min, max)) onChange(n);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
}

function Field({
  field,
  value,
  onChange,
}: {
  field: FieldSchema;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  switch (field.type) {
    case 'select':
      return (
        <select value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case 'boolean':
      return <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
    case 'number': {
      const slider = field.min !== undefined && field.max !== undefined;
      return (
        <span className="number-field">
          {slider && (
            <input
              type="range"
              min={field.min}
              max={field.max}
              step={field.step ?? 'any'}
              value={Number(value)}
              onChange={(e) => onChange(Number(e.target.value))}
            />
          )}
          <NumberInput value={Number(value)} min={field.min} max={field.max} onChange={onChange} />
          {field.unit && <small>{field.unit}</small>}
        </span>
      );
    }
  }
}

export function Inspector() {
  const selection = useEditor((s) => s.selection);
  const project = useEditor((s) => s.project);
  const running = useEditor((s) => s.running);
  const liveInputs = useEditor((s) => s.liveInputs);
  const { updatePartProps, setInput, deleteSelected, rotateSelected, updateWire } = useEditor.getState();

  if (!selection) return null;

  if (selection.kind === 'wire') {
    const wire = project.wires.find((w) => w.id === selection.id);
    if (!wire) return null;
    return (
      <div className="inspector">
        <h3>Fil</h3>
        <p className="muted">
          {wire.from.part}:{wire.from.pin} → {wire.to.part}:{wire.to.pin}
        </p>
        <div className="colors">
          {Object.entries(WIRE_COLORS).map(([name, hex]) => (
            <button
              key={name}
              className={`swatch ${wire.color === name ? 'active' : ''}`}
              style={{ background: hex }}
              title={name}
              disabled={running}
              onClick={() => updateWire(wire.id, { color: name })}
            />
          ))}
        </div>
        {!running && <button onClick={deleteSelected}>Supprimer le fil</button>}
      </div>
    );
  }

  const part = project.parts.find((p) => p.id === selection.id);
  const model = part && partModels[part.type];
  if (!part || !model) return null;
  const props = { ...model.defaultProps, ...(part.props ?? {}) };
  const inputs = liveInputs[part.id] ?? model.defaultInputs ?? {};

  return (
    <div className="inspector">
      <h3>
        {model.label} <span className="muted">#{part.id}</span>
      </h3>
      <p className="muted">{model.description}</p>
      {model.propsSchema?.map((f) => (
        <label key={f.key}>
          <span>{f.label}</span>
          {running ? (
            <span>{String(props[f.key])}</span>
          ) : (
            <Field
              field={f}
              value={props[f.key]}
              onChange={(v) => updatePartProps(part.id, { [f.key]: v })}
            />
          )}
        </label>
      ))}
      {running && model.inputsSchema && (
        <>
          <h4>Contrôles</h4>
          {model.inputsSchema.map((f) => (
            <label key={f.key}>
              <span>{f.label}</span>
              <Field field={f} value={inputs[f.key]} onChange={(v) => setInput(part.id, f.key, v)} />
            </label>
          ))}
        </>
      )}
      {!running && model.inputsSchema && (
        <p className="hint">Les contrôles apparaissent pendant la simulation.</p>
      )}
      {!running && (
        <div className="row">
          <button onClick={rotateSelected}>↻ Pivoter</button>
          <button onClick={deleteSelected}>Supprimer</button>
        </div>
      )}
    </div>
  );
}
