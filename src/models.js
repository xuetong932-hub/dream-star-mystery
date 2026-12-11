// Loads the characters generated in Tripo3D and hands out lightweight clones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rigTemplate } from './mermaid.js';

const DEFS = {
  // size = target height (axis 'y') or length (axis 'x') in world units
  mermaid: { url: 'assets/models/mermaid.glb', size: 8, axis: 'y' },
  kraken: { url: 'assets/models/kraken.glb', size: 24, axis: 'y' },
  pirate: { url: 'assets/models/pirate.glb', size: 22, axis: 'y' },
  mermaidNpc: { url: 'assets/models/mermaid_npc.glb', size: 7, axis: 'y', rig: true },
  suite: { url: 'assets/models/suite.glb', size: 16, axis: 'x' },
};

export const MODELS = {};

function normalize(scene, def) {
  const inner = new THREE.Group();
  inner.add(scene);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  scene.position.set(-center.x, -box.min.y, -center.z);
  inner.scale.setScalar(def.size / (def.axis === 'y' ? size.y : Math.max(size.x, size.z)));
  scene.traverse((o) => {
    if (o.isMesh) {
      o.geometry.userData.shared = true;
      if (o.material) o.material.envMapIntensity = 0.8;
    }
  });
  const wrap = new THREE.Group();
  wrap.add(inner);
  return wrap;
}

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  let done = 0;
  const keys = Object.keys(DEFS);
  await Promise.all(keys.map(async (k) => {
    try {
      const g = await loader.loadAsync(DEFS[k].url);
      MODELS[k] = normalize(g.scene, DEFS[k]);
      if (DEFS[k].rig) rigTemplate(MODELS[k]);
    } catch (e) {
      console.warn(`[models] could not load ${k}`, e);
    }
    onProgress?.(++done / keys.length);
  }));
}

export function spawn(name) {
  return MODELS[name] ? MODELS[name].clone(true) : null;
}
