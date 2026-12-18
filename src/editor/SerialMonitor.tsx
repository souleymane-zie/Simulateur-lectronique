import { useEffect, useRef, useState } from 'react';
import { useEditor } from './store';

export function SerialMonitor() {
  const serial = useEditor((s) => s.serial);
  const diagnostics = useEditor((s) => s.diagnostics);
  const running = useEditor((s) => s.running);
  const { sendSerial, clearSerial } = useEditor.getState();
  const [input, setInput] = useState('');
  const outRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const el = outRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [serial]);

  return (
    <div className="serial">
      <div className="panel-title">
        Moniteur série <span className="muted">115200 bauds</span>
        <span className="spacer" />
        <button className="small" onClick={clearSerial}>
          Effacer
        </button>
      </div>
      {diagnostics.length > 0 && (
        <ul className="diagnostics">
          {diagnostics.map((d, i) => (
            <li key={i} className={d.level}>
              {d.level === 'error' ? '⛔' : d.level === 'warning' ? '⚠️' : 'ℹ️'} {d.message}
            </li>
          ))}
        </ul>
      )}
      <pre ref={outRef}>{serial || (running ? '' : 'Cliquez sur ▶ Simuler pour démarrer.')}</pre>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendSerial(input + '\n');
          setInput('');
        }}
      >
        <input
          value={input}
          disabled={!running}
          placeholder="Envoyer au microcontrôleur…"
          onChange={(e) => setInput(e.target.value)}
        />
        <button disabled={!running}>Envoyer</button>
      </form>
    </div>
  );
}
