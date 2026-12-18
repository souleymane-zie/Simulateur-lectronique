import { useRef } from 'react';
import { useEditor } from './store';

/** Éditeur de code minimal (textarea + numéros de ligne). Voir ROADMAP : passer à CodeMirror. */
export function CodeEditor() {
  const code = useEditor((s) => s.project.code);
  const running = useEditor((s) => s.running);
  const setCode = useEditor((s) => s.setCode);
  const gutter = useRef<HTMLDivElement>(null);
  const lines = code.split('\n').length;

  return (
    <div className="code-editor">
      <div className="panel-title">
        sketch.ino{' '}
        {running && <span className="muted">— modifications appliquées au prochain démarrage</span>}
      </div>
      <div className="code-body">
        <div className="gutter" ref={gutter}>
          {Array.from({ length: lines }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          spellCheck={false}
          value={code}
          onScroll={(e) => {
            if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
          }}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Tab') return;
            e.preventDefault();
            const t = e.currentTarget;
            const { selectionStart: s, selectionEnd: end } = t;
            setCode(code.slice(0, s) + '  ' + code.slice(end));
            requestAnimationFrame(() => t.setSelectionRange(s + 2, s + 2));
          }}
        />
      </div>
    </div>
  );
}
