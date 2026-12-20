import * as THREE from 'three';
import type { PartInstance } from '../../core/circuit/types';
import type { PartModel } from '../../parts/types';
import {
  disposeTree,
  HOUSING_HEIGHT,
  legs,
  LiveTexture,
  plasticMat,
  type BuildContext,
  type PartObject,
} from './common3d';

/**
 * Modèles 3D dédiés des capteurs « debout » (vus de face dans le plan 2D) :
 * DHT22, DS18B20 et photorésistance. La face avant reprend la vue SVG du
 * composant (texture vivante : valeurs affichées, halo de lumière…) ; le
 * boîtier, les pattes et le relief sont modélisés en volume.
 * Repère : la rangée de broches (bas du dessin) est à z = h/2, le haut du
 * dessin (y = 0) est à la hauteur h.
 * Comme un vrai capteur enfiché sur des câbles Dupont, le boîtier est surélevé
 * sur ses pattes au-dessus des connecteurs, pour que les fils (qui montent
 * verticalement depuis chaque connecteur) passent dessous.
 */

/** Hauteur libre sous le boîtier : connecteur + montée du fil + marge. */
const CLEARANCE = HOUSING_HEIGHT + 16 + 6;

type SensorBuilder = (part: PartInstance, model: PartModel, ctx: BuildContext) => PartObject;

/** Assemble l'objet final : texture vivante mise à jour, libération complète. */
function finish(root: THREE.Group, live: LiveTexture): PartObject {
  return {
    root,
    pickables: [],
    pinBase: () => 0,
    update: (input) => live.update(input),
    dispose() {
      live.dispose();
      disposeTree(root);
    },
  };
}

const pinXs = (model: PartModel) => model.pins.map((p) => p.x - model.width / 2);

/**
 * Pose le boîtier `body` (modélisé au ras de la table, base à la hauteur
 * `bottom`) sur des pattes assez longues pour dégager les fils.
 */
function mount(root: THREE.Group, body: THREE.Group, model: PartModel, bottom: number) {
  const lift = Math.max(0, CLEARANCE - bottom);
  body.position.y = lift;
  root.add(body, legs(pinXs(model), model.height / 2, bottom + lift + 3));
}

/** DHT22 : boîtier blanc ajouré (grille en relief), quatre pattes. */
const buildDht22: SensorBuilder = (_part, model, ctx) => {
  const root = new THREE.Group();
  const live = new LiveTexture(model, ctx);
  const { width: w, height: h } = model;
  const z0 = h / 2;
  const bodyTop = 0; // y du dessin
  const bodyBottom = 72;
  const bodyH = bodyBottom - bodyTop;
  const depth = 15;
  const face = live.crop(4, bodyTop, 52, bodyH);
  const front = new THREE.MeshStandardMaterial({
    map: face,
    // Les ouïes, plus sombres que le boîtier, paraissent creusées.
    bumpMap: face,
    bumpScale: 3,
    roughness: 0.7,
  });
  const shell = plasticMat('#e9f1f3', 0.7);
  const body = new THREE.Mesh(new THREE.BoxGeometry(52, bodyH, depth), [
    shell,
    shell,
    shell,
    shell,
    front,
    shell,
  ]);
  body.position.set(30 - w / 2, h - bodyTop - bodyH / 2, z0);
  // Semelle plus sombre d'où sortent les pattes.
  const base = new THREE.Mesh(new THREE.BoxGeometry(50, 3, depth - 2), plasticMat('#c9d4d8', 0.8));
  base.position.set(body.position.x, h - bodyBottom - 1, z0);
  for (const m of [body, base]) m.castShadow = m.receiveShadow = true;
  mount(root, new THREE.Group().add(body, base), model, h - bodyBottom - 2.5);
  return finish(root, live);
};

/** DS18B20 en boîtier TO-92 : demi-cylindre noir, face plate marquée vers l'avant. */
const buildDs18b20: SensorBuilder = (_part, model, ctx) => {
  const root = new THREE.Group();
  const live = new LiveTexture(model, ctx);
  const { width: w, height: h } = model;
  const z0 = h / 2;
  const bodyTop = 0;
  const bodyBottom = 30;
  const bodyH = bodyBottom - bodyTop;
  const r = 12;
  // Profil en « D » vu de dessus : face plate en z = 0, arrondi vers l'arrière.
  const profile = new THREE.Shape();
  profile.moveTo(-r, 0);
  profile.lineTo(r, 0);
  profile.absarc(0, 0, r, 0, Math.PI, false);
  const geo = new THREE.ExtrudeGeometry(profile, { depth: bodyH, bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(geo, plasticMat('#1d1f23', 0.45));
  const cx = 15 - w / 2;
  const frontZ = z0 + 4;
  body.position.set(cx, h - bodyBottom, frontZ);
  body.castShadow = body.receiveShadow = true;

  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(24, bodyH),
    new THREE.MeshStandardMaterial({
      map: live.crop(3, bodyTop, 24, bodyH),
      alphaTest: 0.5,
      roughness: 0.4,
    }),
  );
  label.position.set(cx, h - bodyTop - bodyH / 2, frontZ + 0.05);
  mount(root, new THREE.Group().add(body, label), model, h - bodyBottom);
  return finish(root, live);
};

/** Photorésistance : pastille céramique et piste de sulfure de cadmium sous vernis. */
const buildPhotoresistor: SensorBuilder = (_part, model, ctx) => {
  const root = new THREE.Group();
  const live = new LiveTexture(model, ctx);
  const { width: w, height: h } = model;
  const z0 = h / 2;
  const cx = 20 - w / 2;
  const cy = h - 18; // hauteur du centre de la pastille
  const r = 14;

  const discGeo = new THREE.CylinderGeometry(r, r, 4, 48);
  discGeo.rotateX(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, plasticMat('#e7cf9f', 0.55));
  disc.position.set(cx, cy, z0);
  disc.castShadow = true;
  // Face sensible, vernie : reprend la piste et le halo de lumière de la vue 2D.
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(r - 0.5, 48),
    new THREE.MeshPhysicalMaterial({
      map: live.crop(20 - r, 18 - r, 2 * r, 2 * r),
      roughness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    }),
  );
  face.position.set(cx, cy, z0 + 2.05);
  mount(root, new THREE.Group().add(disc, face), model, cy - r);
  return finish(root, live);
};

export const SENSOR_BUILDERS: Record<string, SensorBuilder> = {
  dht22: buildDht22,
  ds18b20: buildDs18b20,
  photoresistor: buildPhotoresistor,
};
