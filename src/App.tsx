import { Canvas } from './editor/Canvas';
import { CodeEditor } from './editor/CodeEditor';
import { Inspector } from './editor/Inspector';
import { Palette } from './editor/Palette';
import { SerialMonitor } from './editor/SerialMonitor';
import { Toolbar } from './editor/Toolbar';

export default function App() {
  return (
    <div className="app">
      <Toolbar />
      <main>
        <aside className="left">
          <Palette />
          <Inspector />
        </aside>
        <section className="center">
          <Canvas />
        </section>
        <aside className="right">
          <CodeEditor />
          <SerialMonitor />
        </aside>
      </main>
    </div>
  );
}
