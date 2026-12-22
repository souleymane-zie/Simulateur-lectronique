import * as THREE from 'three';
import type { PartInstance } from '../../core/circuit/types';
import type { PartModel } from '../../parts/types';
import {
  bentLegs,
  disposeTree,
  frontConnector,
  labelTexture,
  LiveTexture,
  plasticMat,
  type BuildContext,
  type PartObject,
} from './common3d';

/**
 * Modèles 3D dédiés des capteurs « debout » (vus de face dans le plan 2D) :
 * DHT22, DS18B20 et photorésistance. Le boîtier se dresse derrière la rangée de
 * broches ; ses pattes se coudent vers l'avant, où se branchent les connecteurs
 * couchés : aucun fil ne passe devant ou à travers le boîtier.
 */

type SensorBuilder = (part: PartInstance, model: PartModel, ctx: BuildContext) => PartObject;

/** Hauteur du bas du boîtier au-dessus de la table. */
const STAND = 14;

/** Pose le boîtier sur ses pattes coudées et assemble l'objet final. */
function finish(
  body: THREE.Object3D[],
  model: PartModel,
  zBody: number,
  legTop: number,
  live?: LiveTexture,
): PartObject {
  const root = new THREE.Group();
  const xs = model.pins.map((p) => p.x - model.width / 2);
  root.add(...body, bentLegs(xs, zBody, model.pins[0].y - model.height / 2, legTop));
  return {
    root,
    pickables: [],
    connector: frontConnector(model),
    update: (input) => live?.update(input),
    dispose() {
      live?.dispose();
      disposeTree(root);
    },
  };
}

/** DHT22 : boîtier blanc ajouré (grille en relief), quatre pattes. */
const buildDht22: SensorBuilder = (_part, model, ctx) => {
  const live = new LiveTexture(model, ctx, '#e8f4f8');
  const bodyH = 72;
  const depth = 22;
  const z = model.height / 2 - 26;
  const face = live.crop(4, 0, 52, bodyH);
  const front = new THREE.MeshStandardMaterial({
    map: face,
    // Les ouïes, plus sombres que le boîtier, paraissent creusées.
    bumpMap: face,
    bumpScale: 3,
    roughness: 0.7,
  });
  const shell = plasticMat('#e3ecef', 0.7);
  const body = new THREE.Mesh(new THREE.BoxGeometry(52, bodyH, depth), [
    shell,
    shell,
    shell,
    shell,
    front,
    shell,
  ]);
  body.position.set(0, STAND + bodyH / 2, z);
  body.castShadow = body.receiveShadow = true;
  return finish([body], model, z, STAND + 1, live);
};

/** DS18B20 en boîtier TO-92 : demi-cylindre noir, face plate marquée vers l'avant. */
const buildDs18b20: SensorBuilder = (_part, model) => {
  const bodyH = 27;
  const r = 13;
  const z = model.height / 2 - 18;
  // Profil en « D » vu de dessus : face plate en z = 0, arrondi vers l'arrière.
  const profile = new THREE.Shape();
  profile.moveTo(-r, 0);
  profile.lineTo(r, 0);
  profile.absarc(0, 0, r, 0, Math.PI, false);
  const geo = new THREE.ExtrudeGeometry(profile, { depth: bodyH, bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(geo, plasticMat('#1d1f23', 0.45));
  body.position.set(0, STAND, z + 4);
  body.castShadow = body.receiveShadow = true;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 16),
    new THREE.MeshStandardMaterial({
      map: labelTexture(['DS18B20', '1-Wire'], '#1d1f23', '#cfd3d8', 176, 128),
      roughness: 0.45,
    }),
  );
  label.position.set(0, STAND + bodyH / 2, z + 4.08);
  return finish([body, label], model, z, STAND + 1);
};

/** Photorésistance : pastille céramique et piste de sulfure de cadmium sous vernis. */
const buildPhotoresistor: SensorBuilder = (_part, model, ctx) => {
  const live = new LiveTexture(model, ctx, '#f2d7a6');
  const r = 14;
  const z = model.height / 2 - 16;
  const cy = STAND + r;
  const discGeo = new THREE.CylinderGeometry(r, r, 5, 48);
  discGeo.rotateX(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, plasticMat('#e7cf9f', 0.55));
  disc.position.set(0, cy, z);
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
  face.position.set(0, cy, z + 2.55);
  return finish([disc, face], model, z, STAND + 3, live);
};

export const SENSOR_BUILDERS: Record<string, SensorBuilder> = {
  dht22: buildDht22,
  ds18b20: buildDs18b20,
  photoresistor: buildPhotoresistor,
};
