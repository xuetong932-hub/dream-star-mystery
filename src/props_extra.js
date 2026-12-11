// New props for the endless voyage: whirlpools, anchor, sunken city,
// bottles, flying fish, penguins, tentacles, sparkles, lighthouse beams.
import * as THREE from 'three';
import { U } from './ocean.js';
import { fishGeometry } from './props.js';

const cache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...opts }));
  return cache.get(key);
}

// ---------- whirlpool ----------
const WHIRL_MAT = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: U.uTime, uLight: U.uLight },
  vertexShader: /* glsl */ `
    varying vec3 vL;
    void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uTime, uLight; varying vec3 vL;
    void main(){
      float r = length(vL.xz);
      float a = atan(vL.z, vL.x);
      float sw = sin(a * 4.0 + log(r + 0.15) * 9.0 - uTime * 3.5);
      vec3 deep = vec3(0.02, 0.18, 0.38);
      vec3 water = vec3(0.12, 0.55, 0.8);
      vec3 col = mix(deep, water, smoothstep(0.0, 1.0, r));
      col = mix(col, vec3(0.92, 0.98, 1.0), smoothstep(0.55, 0.95, sw) * (0.35 + 0.65 * r));
      col *= max(uLight, 0.35);
      float alpha = smoothstep(1.0, 0.82, r) * 0.92;
      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
export function makeWhirlpool(radius) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    pts.push(new THREE.Vector2(Math.max(k, 0.01), -Math.pow(1 - k, 2.4)));
  }
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), WHIRL_MAT);
  m.scale.set(radius, radius * 0.7, radius);
  m.renderOrder = 5;
  g.add(m);
  // Swirling vortex column under the surface, visible through the cutaway.
  const col = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.75, radius * 0.08, 14, 32, 8, true), VORTEX_MAT);
  col.position.y = -7 - radius * 0.3;
  col.renderOrder = 4;
  g.add(col);
  return g;
}
const VORTEX_MAT = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: U.uTime, uLight: U.uLight },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float uTime, uLight; varying vec2 vUv;
    void main(){
      float s = sin(vUv.x * 6.2831 * 5.0 + vUv.y * 14.0 - uTime * 6.0);
      float band = smoothstep(0.2, 0.9, s);
      vec3 col = mix(vec3(0.1, 0.45, 0.75), vec3(0.85, 0.97, 1.0), band) * max(uLight, 0.4);
      float a = band * 0.55 * smoothstep(0.0, 0.5, vUv.y);
      gl_FragColor = vec4(col, a);
    }`,
});

// ---------- anchor ----------
export function makeAnchor() {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.8, roughness: 0.45 });
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 10), iron);
  g.add(shank);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.09, 8, 18), iron);
  ring.position.y = 1.8;
  g.add(ring);
  const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 8), iron);
  stock.rotation.z = Math.PI / 2;
  stock.position.y = 1.2;
  g.add(stock);
  const arms = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.16, 8, 20, Math.PI), iron);
  arms.rotation.z = Math.PI;
  arms.position.y = -0.5;
  g.add(arms);
  for (const s of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4), iron);
    fluke.position.set(s * 1.1, -0.35, 0);
    g.add(fluke);
  }
  return g;
}

// ---------- sunken city ----------
const MARBLE = mat(0xd9d2c3, { roughness: 0.9 });
const MARBLE_DARK = mat(0xa9a090, { roughness: 0.95 });
export function makeColumn(r, height, broken = false) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 2.2), MARBLE_DARK);
  base.position.y = 0.3;
  g.add(base);
  const h = broken ? height * (0.35 + r() * 0.4) : height;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, h, 12), MARBLE);
  shaft.position.y = 0.6 + h / 2;
  g.add(shaft);
  if (!broken) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 2.0), MARBLE_DARK);
    cap.position.y = 0.6 + h + 0.25;
    g.add(cap);
  }
  g.rotation.z = broken ? (r() - 0.5) * 0.3 : 0;
  return g;
}
export function makeArch(width = 8, height = 7) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, height, 1.4), MARBLE);
    leg.position.set((s * width) / 2, height / 2, 0);
    g.add(leg);
  }
  const top = new THREE.Mesh(new THREE.TorusGeometry(width / 2, 0.7, 6, 16, Math.PI), MARBLE);
  top.position.y = height;
  g.add(top);
  return g;
}
export function makeStatueHead() {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), MARBLE);
  head.scale.set(0.85, 1.1, 0.95);
  g.add(head);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 4), MARBLE);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, 2.1);
  g.add(nose);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 1.2, 8, 1, true),
    mat(0xd4af37, { metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
  crown.position.y = 2.2;
  g.add(crown);
  g.rotation.set(0.4, 0.6, 0.3);
  return g;
}
const CRYSTAL_COLORS = [0x7af0ff, 0xc08bff, 0x7dffb0];
export function makeCrystal(r) {
  const color = CRYSTAL_COLORS[Math.floor(r() * 3)];
  const geo = new THREE.OctahedronGeometry(0.8 + r() * 0.8, 0);
  geo.scale(0.6, 1.8, 0.6);
  const m = new THREE.Mesh(geo, mat(color, { emissive: color, emissiveIntensity: 0.9, roughness: 0.2 }));
  m.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
  return m;
}
export function makeChest() {
  const g = new THREE.Group();
  const wood = mat(0x7a4a22);
  const gold = mat(0xf2c14e, { metalness: 0.7, roughness: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.4 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.4), wood);
  box.position.y = 0.6;
  g.add(box);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.2, 10, 1, false, 0, Math.PI), wood);
  lid.rotation.set(-1.1, 0, Math.PI / 2);
  lid.position.set(0, 1.2, -0.7);
  g.add(lid);
  const coins = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  coins.scale.set(1.0, 0.35, 0.6);
  coins.position.y = 1.15;
  g.add(coins);
  return g;
}

// ---------- surface & sea life ----------
export function makeBottle() {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0x6fd39a, transparent: true, opacity: 0.55, roughness: 0.1 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 10), glass);
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.6, 8), glass);
  neck.rotation.z = -Math.PI / 2;
  neck.position.x = 0.85;
  g.add(neck);
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 6), mat(0xb08355));
  cork.rotation.z = Math.PI / 2;
  cork.position.x = 1.2;
  g.add(cork);
  const note = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 8), mat(0xf5ecd0));
  note.rotation.z = Math.PI / 2;
  g.add(note);
  return g;
}

export function makeFlyingFish() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(fishGeometry(), mat(0x5fa8ff, { flatShading: false }));
  body.rotation.y = Math.PI / 2; // geometry faces +z; make it face +x
  body.scale.setScalar(1.3);
  g.add(body);
  const wingM = mat(0xbfe6ff, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, flatShading: false });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.9, 8, 0, Math.PI / 2), wingM);
    w.rotation.set(-Math.PI / 2, 0, s > 0 ? Math.PI / 2 : Math.PI);
    w.position.set(0.15, 0.05, 0);
    g.add(w);
  }
  return g;
}

export function makePenguin() {
  const g = new THREE.Group();
  const black = mat(0x1e2430, { flatShading: false });
  const white = mat(0xf7f7f7, { flatShading: false });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), black);
  body.scale.set(1, 1.5, 0.9);
  body.position.y = 0.75;
  g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), white);
  belly.scale.set(0.9, 1.35, 0.7);
  belly.position.set(0, 0.7, 0.18);
  g.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), black);
  head.position.y = 1.55;
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 6), mat(0xff9f1c));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.5, 0.35);
  g.add(beak);
  return g;
}

// A tentacle of nested segments so it can curl when animated.
export function makeTentacle(length = 10, color = 0x9b3a8c) {
  const skin = mat(color, { flatShading: false, roughness: 0.5 });
  const sucker = mat(0xffa463, { flatShading: false });
  const root = new THREE.Group();
  const segs = [];
  let parent = root;
  const n = 10;
  for (let i = 0; i < n; i++) {
    const r0 = 0.9 * (1 - i / n) + 0.12;
    const r1 = 0.9 * (1 - (i + 1) / n) + 0.1;
    const h = length / n;
    const seg = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8), skin);
    m.position.y = h / 2;
    seg.add(m);
    const s = new THREE.Mesh(new THREE.SphereGeometry(r0 * 0.35, 6, 4), sucker);
    s.position.set(r0 * 0.8, h * 0.3, 0);
    seg.add(s);
    if (i > 0) seg.position.y = h;
    parent.add(seg);
    segs.push(seg);
    parent = seg;
  }
  root.userData.segs = segs;
  return root;
}

// ---------- sparkles & beams ----------
const SPARKLE_MAT = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: U.uTime },
  vertexShader: /* glsl */ `
    attribute float aSeed; uniform float uTime; varying float vA;
    void main(){ vec3 p = position; p.y += sin(uTime * 0.8 + aSeed * 6.0) * 0.4;
      vA = pow(0.5 + 0.5 * sin(uTime * 3.0 + aSeed * 40.0), 4.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = 220.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);
      float star = max(0.0, 1.0 - d * 2.0) + max(0.0, 0.08 - abs(c.x) * abs(c.y) * 40.0);
      gl_FragColor = vec4(vec3(1.0, 0.95, 0.7), star * vA); }`,
});
export function makeSparkles(r, count, radius, height) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = r() * radius;
    pos.set([Math.cos(a) * d, r() * height, Math.sin(a) * d], i * 3);
    seed[i] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(geo, SPARKLE_MAT);
  p.renderOrder = 6;
  return p;
}

export const BEAM_U = { uAlpha: { value: 0 } };
const BEAM_MAT = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: BEAM_U,
  vertexShader: 'varying float vX; void main(){ vX = position.x / 70.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform float uAlpha; varying float vX; void main(){ gl_FragColor = vec4(1.0, 0.92, 0.6, (1.0 - vX) * 0.35 * uAlpha); }',
});
export function makeBeam() {
  const geo = new THREE.ConeGeometry(6, 70, 24, 1, true);
  geo.translate(0, -35, 0);
  geo.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(geo, BEAM_MAT);
  m.renderOrder = 7;
  return m;
}
