import { useRef } from 'react';
import type { Project } from '../core/circuit/types';
import { examples } from '../examples';
import { useEditor } from './store';

const EMPTY_PROJECT: Project = {
  version: 1,
  name: 'Nouveau projet',
  parts: [{ id: 'esp', type: 'esp32-devkit', x: 100, y: 80 }],
  wires: [],
  code: 'void setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  delay(1000);\n}\n',
};

export function Toolbar() {
  const running = useEditor((s) => s.running);
  const name = useEditor((s) => s.project.name);
  const simTime = useEditor((s) => s.simTime);
  const muted = useEditor((s) => s.muted);
  const theme = useEditor((s) => s.theme);
  const viewMode = useEditor((s) => s.viewMode);
  const { start, stop, loadProject, setName, toggleMute, toggleTheme, setViewMode } = useEditor.getState();
  const fileRef = useRef<HTMLInputElement>(null);

  const exportProject = () => {
    const project = useEditor.getState().project;
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.name.replace(/[^\w-]+/g, '_') || 'projet'}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importProject = async (file: File) => {
    try {
      const project = JSON.parse(await file.text()) as Project;
      if (project.version !== 1 || !Array.isArray(project.parts)) throw new Error('format inconnu');
      loadProject(project);
    } catch (e) {
      alert(`Impossible d'importer ce fichier : ${(e as Error).message}`);
    }
  };

  return (
    <header className="toolbar">
      <span className="logo">⚡ SimuLab</span>
      <input
        className="project-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        disabled={running}
      />
      <select
        value=""
        disabled={running}
        onChange={(e) => {
          const ex = examples.find((x) => x.id === e.target.value);
          if (ex) loadProject(ex.project);
        }}
      >
        <option value="">📚 Exemples…</option>
        {examples.map((ex) => (
          <option key={ex.id} value={ex.id}>
            {ex.title} ({ex.level})
          </option>
        ))}
      </select>
      <button
        disabled={running}
        onClick={() => confirm('Créer un nouveau projet ?') && loadProject(EMPTY_PROJECT)}
      >
        Nouveau
      </button>
      <button disabled={running} onClick={() => fileRef.current?.click()}>
        Importer
      </button>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importProject(f);
          e.target.value = '';
        }}
      />
      <button onClick={exportProject}>Exporter</button>
      <span className="spacer" />
      <div className="segmented" role="group" aria-label="Vue">
        <button
          className={viewMode === '2d' ? 'active' : ''}
          onClick={() => setViewMode('2d')}
          title="Plan de travail 2D (édition du montage)"
        >
          2D
        </button>
        <button
          className={viewMode === '3d' ? 'active' : ''}
          onClick={() => setViewMode('3d')}
          title="Vue 3D réaliste"
        >
          3D
        </button>
      </div>
      <button
        className="icon theme-toggle"
        title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
        onClick={toggleTheme}
      >
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
      {running && <span className="sim-time">⏱ {(simTime / 1000).toFixed(1)} s</span>}
      <button className="icon" title={muted ? 'Activer le son' : 'Couper le son'} onClick={toggleMute}>
        {muted ? '🔇' : '🔊'}
      </button>
      {running ? (
        <button className="stop" onClick={stop}>
          ■ Arrêter
        </button>
      ) : (
        <button className="run" onClick={start}>
          ▶ Simuler
        </button>
      )}
    </header>
  );
}
