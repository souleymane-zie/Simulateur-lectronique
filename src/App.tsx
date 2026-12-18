import { lazy, Suspense } from 'react';
import { Canvas } from './editor/Canvas';
import { CodeEditor } from './editor/CodeEditor';
import { Inspector } from './editor/Inspector';
import { Palette } from './editor/Palette';
import { SerialMonitor } from './editor/SerialMonitor';
import { useEditor } from './editor/store';
import { Toolbar } from './editor/Toolbar';

/** Vue 3D chargée à la demande (three.js n'alourdit pas le chargement initial). */
const Scene3D = lazy(() => import('./editor/scene3d/Scene3D'));

export default function App() {
  const viewMode = useEditor((s) => s.viewMode);
  return (
    <div className="app">
      <Toolbar />
      <main>
        <aside className="left">
          <Palette />
          <Inspector />
        </aside>
        <section className="center">
          {viewMode === '3d' ? (
            <Suspense fallback={<div className="scene3d-loading">Chargement de la vue 3D…</div>}>
              <Scene3D />
            </Suspense>
          ) : (
            <Canvas />
          )}
        </section>
        <aside className="right">
          <CodeEditor />
          <SerialMonitor />
        </aside>
      </main>
    </div>
  );
}
