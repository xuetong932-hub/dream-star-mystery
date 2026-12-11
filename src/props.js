import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seafloorHeight } from './terrain.js';
import { U } from './ocean.js';

// ---------- helpers ----------
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = THREE.MathUtils.lerp;

function pnoise(x, y, z, s) {
  return Math.sin(x * 1.7 + s) * Math.cos(y * 2.3 + s * 1.3) * Math.sin(z * 1.9 + s * 0.7)
       + 0.5 * Math.sin(x * 3.1 + y * 2.7 + z * 3.7 + s * 2.1);
}

function displace(geo, amp, freq, seed, center = new THREE.Vector3()) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    n.copy(v).sub(center).normalize();
    v.addScaledVector(n, pnoise(v.x * freq, v.y * freq, v.z * freq, seed) * amp);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...opts }));
  }
  return matCache.get(key);
}

export const M = {
  rock: mat(0x5a606a, { roughness: 0.95 }),
  darkRock: mat(0x34383f, { roughness: 0.95 }),
  sand: mat(0xf3dca3, { roughness: 1 }),
  grass: mat(0x3fae4a),
  grassDark: mat(0x2b8a3c),
  trunk: mat(0x8d6b45),
  leaf: mat(0x2fa552, { side: THREE.DoubleSide }),
  ice: mat(0xeaf8ff, { roughness: 0.3, emissive: 0x5fb6e6, emissiveIntensity: 0.12 }),
  iceDeep: mat(0x9fdcf5, { roughness: 0.2, emissive: 0x2f8fd0, emissiveIntensity: 0.15 }),
  wood: mat(0x9b7046),
  woodDark: mat(0x6f4f31),
  white: mat(0xf6f6f6, { flatShading: false }),
  red: mat(0xd8473a, { flatShading: false }),
  coconut: mat(0x6b4a2b),
};

// Merge every static mesh under `root` into one mesh per material to cut draw calls.
export function batchStatic(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    }
    g.applyMatrix4(o.matrixWorld);
    const key = o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, geos: [] });
    buckets.get(key).geos.push(g);
  });
  const out = new THREE.Group();
  for (const { material, geos } of buckets.values()) {
    out.add(new THREE.Mesh(mergeGeometries(geos), material));
  }
  return out;
}

// ---------- trees & islands ----------
let leafGeo = null;
function palmLeafGeometry() {
  if (leafGeo) return leafGeo;
  const g = new THREE.PlaneGeometry(3.4, 0.9, 8, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(1.7, 0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const k = x / 3.4;
    p.setZ(i, p.getZ(i) * (1 - k * 0.85) * (k < 0.08 ? k / 0.08 : 1));
    p.setY(i, -0.16 * x * x + 0.35 * x * (1 - k));
  }
  g.computeVertexNormals();
  leafGeo = g;
  return g;
}

export function makePalm(r, height = 6) {
  const g = new THREE.Group();
  const lean = (r() - 0.5) * 0.9;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.6, height * 0.35, 0),
    new THREE.Vector3(lean * 1.6, height * 0.75, 0.1),
    new THREE.Vector3(lean * 2.4, height, 0),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.22, 6), M.trunk));
  const top = curve.getPoint(1);
  const lg = palmLeafGeometry();
  const n = 7 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const l = new THREE.Mesh(lg, i % 2 ? M.leaf : M.grassDark);
    l.position.copy(top);
    l.rotation.set(0, (i / n) * Math.PI * 2 + r() * 0.4, 0);
    l.rotateZ(0.15 + r() * 0.35);
    l.scale.setScalar(0.85 + r() * 0.35);
    g.add(l);
  }
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), M.coconut);
    c.position.copy(top).add(new THREE.Vector3(Math.cos(i * 2.1) * 0.25, -0.25, Math.sin(i * 2.1) * 0.25));
    g.add(c);
  }
  g.rotation.y = r() * Math.PI * 2;
  return g;
}

export function makeRock(r, size, { dark = false, tall = 1 } = {}) {
  const geo = displace(new THREE.DodecahedronGeometry(size, 1), size * 0.22, 1.2 / size, r() * 100);
  geo.scale(1, tall, 0.9);
  const m = new THREE.Mesh(geo, dark ? M.darkRock : M.rock);
  m.rotation.y = r() * Math.PI;
  return m;
}

// A rock that rises from the sea bed and pokes out of the water.
export function makeSeaStack(r, x, z, { top = 3, radius = 3, dark = true } = {}) {
  const g = new THREE.Group();
  const floor = seafloorHeight(x, z);
  const h = top - floor;
  const geo = new THREE.CylinderGeometry(radius * 0.45, radius, h, 8, 8);
  displace(geo, radius * 0.25, 0.35, r() * 50, new THREE.Vector3(0, 0, 0));
  const body = new THREE.Mesh(geo, dark ? M.darkRock : M.rock);
  body.position.y = floor + h / 2;
  g.add(body);
  const cap = makeRock(r, radius * 0.6, { dark, tall: 1.3 });
  cap.position.y = top;
  g.add(cap);
  g.position.set(x, 0, z);
  return g;
}

// Low, wide reef mound for corals to grow on.
export function makeReefMound(r, radius, height) {
  const geo = new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.scale(1, height / radius, 0.8);
  displace(geo, radius * 0.12, 0.5, r() * 20);
  const m = new THREE.Mesh(geo, mat(0x8f8a6e, { roughness: 1 }));
  m.userData = { radius, height };
  return m;
}

export function makeIsland(r, x, z, { radius = 10, hill = 4, palms = 4, rocks = 5 } = {}) {
  const g = new THREE.Group();
  const floor = seafloorHeight(x, z);
  // Underwater rocky root, visible through the cutaway.
  const rootH = -0.4 - floor;
  const rootGeo = new THREE.CylinderGeometry(radius * 0.9, radius * 1.35, rootH, 14, 6);
  displace(rootGeo, radius * 0.15, 0.25, r() * 40);
  const root = new THREE.Mesh(rootGeo, M.rock);
  root.position.y = floor + rootH / 2;
  g.add(root);
  // Beach.
  const beach = new THREE.Mesh(displace(new THREE.CylinderGeometry(radius, radius * 1.08, 1.4, 28, 1), 0.35, 0.4, r() * 9), M.sand);
  beach.position.y = 0.0;
  g.add(beach);
  // Grass hill.
  const hr = radius * 0.72;
  const hillGeo = new THREE.SphereGeometry(hr, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  hillGeo.scale(1, hill / hr, 1);
  displace(hillGeo, hr * 0.08, 0.5, r() * 30);
  const hillMesh = new THREE.Mesh(hillGeo, M.grass);
  hillMesh.position.y = 0.6;
  g.add(hillMesh);
  const surface = (d) => 0.6 + hill * Math.sqrt(Math.max(0, 1 - (d / hr) ** 2));
  for (let i = 0; i < palms; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * hr * 0.85;
    const p = makePalm(r, 5 + r() * 3);
    p.position.set(Math.cos(a) * d, surface(d) - 0.2, Math.sin(a) * d);
    g.add(p);
  }
  for (let i = 0; i < rocks; i++) {
    const a = r() * Math.PI * 2;
    const rk = makeRock(r, 0.8 + r() * 1.6);
    rk.position.set(Math.cos(a) * radius * (0.95 + r() * 0.25), 0.3, Math.sin(a) * radius * (0.95 + r() * 0.25));
    g.add(rk);
  }
  g.position.set(x, 0, z);
  g.userData.surface = surface;
  return g;
}

export function makeLighthouse() {
  const g = new THREE.Group();
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const r0 = lerp(1.6, 1.0, i / bands);
    const r1 = lerp(1.6, 1.0, (i + 1) / bands);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1.6, 20), i % 2 ? M.red : M.white);
    seg.position.y = 0.8 + i * 1.6;
    g.add(seg);
  }
  const top = bands * 1.6;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.25, 20), M.woodDark);
  deck.position.y = top + 0.1;
  g.add(deck);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 16),
    new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd34d, emissiveIntensity: 1.6 }));
  lamp.position.y = top + 0.9;
  g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.2, 16), M.red);
  cap.position.y = top + 2.1;
  g.add(cap);
  return g;
}

export function makePier(length = 16) {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.35, 3.2), M.wood);
  deck.position.y = 1.4;
  g.add(deck);
  for (let i = 0; i <= length; i += 2) {
    for (const z of [-1.4, 1.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 18, 6), M.woodDark);
      post.position.set(i - length / 2, 1.4 - 9, z);
      g.add(post);
    }
  }
  for (const z of [-1.5, 1.5]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.12, 0.12), M.woodDark);
    rail.position.set(0, 2.4, z);
    g.add(rail);
  }
  return g;
}

// ---------- ice & mountains ----------
export function makeIceberg(r, size, { tabular = false } = {}) {
  const geo = new THREE.IcosahedronGeometry(size, 2);
  displace(geo, size * 0.28, 1.6 / size, r() * 70);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i);
    if (tabular && y > size * 0.35) y = size * 0.35 + (y - size * 0.35) * 0.12;
    if (y < 0) y *= 2.2; // most of the ice sits underwater
    p.setY(i, y);
  }
  geo.computeVertexNormals();
  geo.scale(1.35, 1, 1);
  const m = new THREE.Mesh(geo, M.ice);
  m.rotation.y = r() * Math.PI;
  return m;
}

export function makeIceFloe(r, size) {
  const geo = displace(new THREE.CylinderGeometry(size, size * 0.9, 0.7, 7, 1), size * 0.15, 0.6, r() * 20);
  return new THREE.Mesh(geo, M.ice);
}

const MOUNTAIN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
export function makeMountain(r, height, width, { snowLine = 0.55, green = false } = {}) {
  const geo = new THREE.ConeGeometry(width, height, 10, 8);
  geo.translate(0, height / 2, 0);
  displace(geo, width * 0.12, 3 / width, r() * 30, new THREE.Vector3(0, height * 0.3, 0));
  const g2 = geo.toNonIndexed();
  const p = g2.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const snow = new THREE.Color('#ffffff');
  const rock = new THREE.Color(green ? '#4f8f5a' : '#7c93ad');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const k = y / height;
    c.copy(k > snowLine + (Math.sin(p.getX(i) * 0.3) * 0.06) ? snow : rock);
    for (let j = 0; j < 3; j++) c.toArray(colors, (i + j) * 3);
  }
  g2.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g2.computeVertexNormals();
  return new THREE.Mesh(g2, MOUNTAIN_MAT);
}

export const CLOUD_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xdfefff, emissiveIntensity: 0.35, transparent: true });
export function makeCloud(r) {
  const g = new THREE.Group();
  const m = CLOUD_MAT;
  const n = 6 + Math.floor(r() * 6);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(2 + r() * 3.5, 12, 8), m);
    s.position.set((r() - 0.5) * 16, r() * 3, (r() - 0.5) * 6);
    s.scale.y = 0.7;
    g.add(s);
  }
  return g;
}

// ---------- underwater life ----------
const CORAL_COLORS = [0xff6f91, 0xff9f43, 0xb06bff, 0xffd93d, 0x2fd6c2, 0xff5e5e, 0xf78fb3, 0x6c8cff];

export function makeCoral(r) {
  const g = new THREE.Group();
  const color = CORAL_COLORS[Math.floor(r() * CORAL_COLORS.length)];
  const m = mat(color, { roughness: 0.7 });
  const type = r();
  if (type < 0.35) { // branching
    const n = 5 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
      const len = 1 + r() * 2.2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, len, 5), m);
      b.geometry.translate(0, len / 2, 0);
      b.rotation.set((r() - 0.5) * 1.1, r() * Math.PI, (r() - 0.5) * 1.1);
      g.add(b);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 4), m);
      tip.position.set(0, len, 0).applyEuler(b.rotation);
      g.add(tip);
    }
  } else if (type < 0.6) { // brain coral
    const rad = 0.8 + r() * 1.0;
    const geo = displace(new THREE.SphereGeometry(rad, 14, 10), rad * 0.12, 3, r() * 10);
    geo.scale(1, 0.7, 1);
    g.add(new THREE.Mesh(geo, m));
  } else if (type < 0.8) { // sea fan
    const geo = new THREE.CircleGeometry(1.4 + r(), 14, 0, Math.PI);
    const fan = new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide, roughness: 0.9 }));
    fan.rotation.y = r() * Math.PI;
    g.add(fan);
  } else { // tube coral
    const n = 4 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      const h = 0.8 + r() * 2;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, h, 8, 1, true), mat(color, { side: THREE.DoubleSide }));
      t.position.set((r() - 0.5) * 1.4, h / 2, (r() - 0.5) * 1.4);
      g.add(t);
    }
  }
  g.scale.setScalar(0.8 + r() * 0.9);
  return g;
}

export function makeSeaweed(r) {
  const h = 3 + r() * 5;
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3(Math.sin(i * 1.3 + r() * 3) * 0.4, (i / 6) * h, 0));
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.12, 4), mat(r() > 0.5 ? 0x2e9e5b : 0x5fbf3f));
  return m;
}

export function fishGeometry() {
  const body = new THREE.SphereGeometry(0.5, 8, 6);
  body.scale(1, 0.55, 0.28);
  const tail = new THREE.ConeGeometry(0.32, 0.5, 4);
  tail.rotateZ(-Math.PI / 2);
  tail.scale(1, 1, 0.3);
  tail.translate(-0.62, 0, 0);
  const g = mergeGeometries([body, tail]);
  g.rotateY(-Math.PI / 2); // face +z for lookAt
  return g;
}

const FISH_COLORS = [0xffd23f, 0xff8c42, 0x3fa7ff, 0xff5d8f, 0x7ae582, 0xffffff, 0xa06cd5, 0x23d5e6];

export function makeFishSchools(r, schools) {
  const total = schools.reduce((s, sc) => s + sc.count, 0);
  const mesh = new THREE.InstancedMesh(fishGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.5 }), total);
  const fish = [];
  const c = new THREE.Color();
  let k = 0;
  for (const sc of schools) {
    const color = FISH_COLORS[Math.floor(r() * FISH_COLORS.length)];
    for (let i = 0; i < sc.count; i++) {
      fish.push({
        sc, phase: r() * Math.PI * 2, rOff: (r() - 0.5) * sc.radius * 0.5,
        yOff: (r() - 0.5) * 3, zOff: (r() - 0.5) * 4, scale: sc.size * (0.7 + r() * 0.6),
      });
      c.setHex(r() < 0.85 ? color : FISH_COLORS[Math.floor(r() * FISH_COLORS.length)]);
      mesh.setColorAt(k++, c);
    }
  }
  const dummy = new THREE.Object3D();
  const pos = (f, t) => {
    const a = f.phase + t * f.sc.speed;
    const R = f.sc.radius + f.rOff;
    return new THREE.Vector3(
      f.sc.x + Math.cos(a) * R,
      f.sc.y + f.yOff + Math.sin(a * 2 + f.phase) * 0.6,
      f.sc.z + f.zOff + Math.sin(a) * R * 0.35,
    );
  };
  mesh.frustumCulled = false;
  return {
    mesh,
    update(t) {
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i];
        dummy.position.copy(pos(f, t));
        dummy.lookAt(pos(f, t + 0.05));
        dummy.scale.setScalar(f.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function makeWhale({ color = 0x2b5aa8, belly = 0xd7e6f5, scale = 1 } = {}) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const bellyM = new THREE.MeshStandardMaterial({ color: belly, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), skin);
  body.scale.set(6, 1.6, 1.8);
  g.add(body);
  const under = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), bellyM);
  under.scale.set(5.2, 1.1, 1.55);
  under.position.set(0.6, -0.55, 0);
  g.add(under);
  const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 12), skin);
  stalk.rotation.z = Math.PI / 2;
  stalk.position.x = -6.8;
  g.add(stalk);
  const fluke = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin);
  fluke.scale.set(0.9, 0.18, 2.6);
  fluke.position.x = -8.8;
  g.add(fluke);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), skin);
    fin.scale.set(1.6, 0.15, 0.5);
    fin.position.set(2, -0.8, s * 1.7);
    fin.rotation.set(s * 0.5, s * 0.6, -0.4);
    g.add(fin);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    eye.position.set(4.3, -0.15, s * 1.15);
    g.add(eye);
  }
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 6), skin);
  dorsal.position.set(-2.8, 1.5, 0);
  dorsal.rotation.z = -0.5;
  g.add(dorsal);
  g.scale.setScalar(scale);
  g.userData.fluke = fluke;
  return g;
}

export function makeDolphin() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x7d93ad, roughness: 0.4 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xe6eef6, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), skin);
  body.scale.set(2.2, 0.55, 0.55);
  g.add(body);
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), belly);
  b2.scale.set(1.8, 0.38, 0.45);
  b2.position.set(0.2, -0.2, 0);
  g.add(b2);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.8, 8), skin);
  beak.rotation.z = -Math.PI / 2;
  beak.position.x = 2.4;
  g.add(beak);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 5), skin);
  fin.position.set(-0.2, 0.65, 0);
  fin.rotation.z = -0.4;
  g.add(fin);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), skin);
  tail.scale.set(0.35, 0.08, 0.8);
  tail.position.x = -2.3;
  g.add(tail);
  return g;
}

export function makeTurtle() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat(0x6b8e3a));
  shell.scale.set(1.2, 0.45, 1);
  g.add(shell);
  const skin = mat(0xb5c47a);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), skin);
  head.position.set(1.35, 0.05, 0);
  g.add(head);
  const flippers = [];
  for (const [x, z] of [[0.6, 1], [0.6, -1], [-0.8, 0.8], [-0.8, -0.8]]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), skin);
    f.scale.set(0.55, 0.08, 0.3);
    f.position.set(x, -0.05, z);
    g.add(f);
    flippers.push(f);
  }
  g.userData.flippers = flippers;
  return g;
}

export function makeJellyfish(r) {
  const g = new THREE.Group();
  const color = r() > 0.5 ? 0xff8fd1 : 0xc49bff;
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, transparent: true, opacity: 0.75, roughness: 0.2 });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
  g.add(bell);
  const lm = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const pts = [];
    for (let j = 0; j <= 8; j++) pts.push(new THREE.Vector3(Math.cos(a) * 0.6 + Math.sin(j + i) * 0.12, -j * 0.45, Math.sin(a) * 0.6));
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lm));
  }
  return g;
}

export function makeSeagull() {
  const g = new THREE.Group();
  const white = mat(0xffffff, { flatShading: false });
  const grey = mat(0x9aa3ad);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), white);
  body.scale.set(0.22, 0.2, 0.7);
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), white);
  head.position.set(0, 0.08, 0.65);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), mat(0xffb020));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.06, 0.88);
  g.add(beak);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.25); shape.lineTo(1.6, 0.05); shape.lineTo(1.7, -0.15); shape.lineTo(0, -0.25);
  const wingGeo = new THREE.ShapeGeometry(shape);
  wingGeo.rotateX(-Math.PI / 2);
  const wingM = new THREE.MeshStandardMaterial({ color: 0xf0f2f5, side: THREE.DoubleSide, roughness: 0.8 });
  const wingL = new THREE.Mesh(wingGeo, wingM);
  const wingR = new THREE.Mesh(wingGeo, wingM);
  wingR.scale.x = -1;
  g.add(wingL, wingR);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 4), grey);
  tip.rotation.x = -Math.PI / 2;
  tip.position.z = -0.75;
  g.add(tip);
  g.userData = { wingL, wingR };
  return g;
}
