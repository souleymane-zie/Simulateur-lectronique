import { useEffect, useRef } from 'react';
import { useEditor, type EditorState } from '../store';
import { World, type CameraPreset, type SimView } from './world';

const simView = (s: EditorState): SimView => ({
  simParts: s.simParts,
  liveInputs: s.liveInputs,
  running: s.running,
});

/**
 * Vue 3D réaliste du montage (chargée à la demande : three.js n'est téléchargé
 * que si l'utilisateur ouvre cette vue). Lecture seule pour le câblage ; les
 * boutons poussoirs restent cliquables pendant la simulation.
 */
export default function Scene3D() {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const project = useEditor((s) => s.project);
  const epoch = useEditor((s) => s.projectEpoch);
  const theme = useEditor((s) => s.theme);
  const framed = useRef<number | null>(null);

  useEffect(() => {
    const w = new World(
      host.current!,
      useEditor.getState().theme,
      (id, key, value) => useEditor.getState().setInput(id, key, value),
      // Un clic sur un composant le sélectionne : ses propriétés et, pendant la
      // simulation, ses contrôles (valeurs des capteurs) s'affichent à gauche.
      (id) => useEditor.getState().select(id ? { kind: 'part', id } : null),
    );
    world.current = w;
    const unsubscribe = useEditor.subscribe((s, prev) => {
      if (s.simParts !== prev.simParts || s.liveInputs !== prev.liveInputs || s.running !== prev.running) {
        w.update(simView(s));
      }
    });
    return () => {
      unsubscribe();
      w.dispose();
      world.current = null;
      framed.current = null;
    };
  }, []);

  useEffect(() => world.current?.setTheme(theme), [theme]);

  useEffect(() => {
    const w = world.current;
    if (!w) return;
    w.build(project, simView(useEditor.getState()));
    if (framed.current !== epoch) {
      framed.current = epoch;
      w.view('iso');
    }
  }, [project, epoch]);

  const view = (p: CameraPreset) => world.current?.view(p);
  return (
    <div className="scene3d" ref={host}>
      <div className="zoom-controls">
        <button onClick={() => view('iso')} title="Vue 3/4">
          ◢
        </button>
        <button onClick={() => view('top')} title="Vue de dessus">
          ⊤
        </button>
        <button onClick={() => view('front')} title="Vue de face">
          ▭
        </button>
      </div>
      <div className="scene3d-help">
        Clic : sélectionner (contrôles à gauche) · Glisser : tourner · Clic droit : déplacer · Molette : zoom
      </div>
    </div>
  );
}
