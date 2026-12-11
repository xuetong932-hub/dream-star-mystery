// Detailed rooms rebuilt from the reference art: the opera-style theatre and
// the round "Starlight" lounge. Hero props are Tripo3D models.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hooks } from './story/hooks.js';
import { T, EN } from './i18n.js';

const loader = new GLTFLoader();
const models = {};
export function roomModel(name) {
  models[name] ??= loader.loadAsync(`assets/models/${name}.glb`).then((g) => {
    g.scene.traverse((o) => { if (o.isMesh) o.geometry.userData.shared = true; });
    return g.scene;
  }).catch((e) => { console.warn('[rooms] missing model', name, e); return null; });
  return models[name];
}

// Potted plants (Tripo3D, from the reference sheet): palm, braided money
// tree, bird of paradise and bonsai, mixed freely around the ship.
const PLANTS = [['palm', 1.9], ['moneytree', 1.75], ['birdparadise', 1.6], ['bonsai', 1.0]];
export async function loadPlants() {
  const ms = await Promise.all(PLANTS.map(([n]) => roomModel(n)));
  return PLANTS.map(([n, h], i) => ms[i] && { name: n, h, src: ms[i] }).filter(Boolean);
}
let plantSeq = 0;
export function addPlant(g, ctx, plants, x, z, { kind, scale = 1, y = 0, rotY } = {}) {
  if (!plants?.length) return null;
  const p = (kind && plants.find((q) => q.name === kind)) || plants[plantSeq++ % plants.length];
  const o = place(p.src, { height: p.h * scale, x, y, z, rotY: rotY ?? (x * 7.3 + z * 3.1) % (Math.PI * 2) });
  g.add(o);
  const b = new THREE.Box3().setFromObject(o);
  const r = Math.min(0.45, (b.max.x - b.min.x) * 0.3) * 1;
  ctx?.colliders?.push(new THREE.Box3(new THREE.Vector3(x - r, 0, z - r), new THREE.Vector3(x + r, 1, z + r)));
  return o;
}

// Passenger / crew NPCs (Tripo3D figures from the character sheets). They
// breathe, turn to face the player when close and say a line (rooms.js).
export async function addNpc(g, ctx, name, { height, x, z, y = 0, ry = 0, title, line, reach = 2.6, collide = true, force = false }) {
  if (!force && !hooks.npcVisible(name)) return null; // the story hides the character you play, and the dead
  const src = await roomModel(name);
  if (!src) return null;
  const o = place(src, { height, x, y, z, rotY: ry });
  g.add(o);
  (ctx.npcs ||= []).push({ key: name, obj: o, ry, title, line, h: height, reach, phase: Math.random() * 6 });
  if (collide) ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.32, y, z - 0.32), new THREE.Vector3(x + 0.32, y + 1, z + 0.32)));
  return o;
}
// Height of the walkable surface of `obj` at (x, z), by casting a ray down.
export function surfaceY(obj, x, z, top = 20) {
  obj.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(new THREE.Vector3(x, top, z), new THREE.Vector3(0, -1, 0));
  const hit = rc.intersectObject(obj, true)[0];
  return hit ? hit.point.y : 0;
}

// Clone a model, scale it to a height or footprint width, and set it on the floor.
export function place(src, { height, width, x = 0, y = 0, z = 0, rotY = 0 }) {
  const inner = src.clone(true);
  const wrap = new THREE.Group();
  wrap.add(inner);
  let b = new THREE.Box3().setFromObject(inner);
  const s = b.getSize(new THREE.Vector3());
  const k = height ? height / s.y : width / Math.max(s.x, s.z);
  inner.scale.setScalar(k);
  b = new THREE.Box3().setFromObject(inner);
  const c = b.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -b.min.y, -c.z);
  wrap.position.set(x, y, z);
  wrap.rotation.y = rotY;
  return wrap;
}

// One merged geometry + material from a model, for instancing.
function instanceSource(src, height) {
  const meshes = [];
  src.updateMatrixWorld(true);
  src.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const m = meshes[0];
  const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  const k = height / (b.max.y - b.min.y);
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  geo.scale(k, k, k);
  geo.computeBoundingBox();
  return { geo, mat: m.material };
}

const cache = new Map();
export function M(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts }));
  return cache.get(k);
}
export const GOLD = M(0xe2b04a, { metalness: 0.8, roughness: 0.28 });
export const CREAM = M(0xf4ead8, { roughness: 0.5 });
export const LAMP = M(0xfff1c8, { emissive: 0xffd27a, emissiveIntensity: 2.2 });

export function nightSea() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv;
      void main(){
        float hz = 0.45;
        vec3 col = mix(vec3(0.12,0.18,0.32), vec3(0.03,0.05,0.14), smoothstep(hz, 1.0, vUv.y));
        if (vUv.y < hz) { float d = (hz - vUv.y) / hz; col = mix(vec3(0.08,0.15,0.28), vec3(0.01,0.03,0.08), d);
          col += vec3(0.5,0.45,0.3) * pow(max(0.0, sin(vUv.x * 60.0 + uTime + d * 30.0)), 12.0) * (1.0 - d) * 0.5; }
        col += step(0.997, fract(sin(dot(floor(vUv * 260.0), vec2(12.9, 78.2))) * 43758.5)) * step(hz, vUv.y) * 0.8;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// ---------------- theatre ----------------
export async function buildTheater(g, ctx) {
  const [stage, chand, seat] = await Promise.all([roomModel('stage'), roomModel('chandelier'), roomModel('seat')]);
  const RX = 13, RZ = 15, H = 13;
  const red = M(0x7e1424, { roughness: 0.8 });
  const redFloor = M(0x8a1a2a, { roughness: 0.9 });
  // floor (ellipse)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), redFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(RX, RZ, 1);
  g.add(floor);
  // walls: red lower band, cream & gold upper, as elliptical cylinders
  const wall = (y0, h, mat) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, h, 64, 1, true), mat);
    w.material.side = THREE.BackSide;
    w.scale.set(RX, 1, RZ);
    w.position.y = y0 + h / 2;
    g.add(w);
  };
  wall(0, 4, M(0x7e1424, { roughness: 0.8, side: THREE.BackSide }));
  wall(4, H - 4, M(0xf1e6d2, { roughness: 0.5, side: THREE.BackSide }));
  // painted ceiling dome with a gold ring
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `varying vec3 vP; void main(){
      float r = length(vP.xz);
      vec3 sky = mix(vec3(0.62,0.72,0.82), vec3(0.85,0.78,0.6), smoothstep(0.0, 0.55, r));
      float ring = smoothstep(0.02, 0.0, abs(r - 0.58)) + smoothstep(0.015, 0.0, abs(r - 0.72));
      float orn = 0.5 + 0.5 * sin(atan(vP.z, vP.x) * 24.0);
      vec3 col = mix(sky, vec3(0.95,0.88,0.72), smoothstep(0.55, 0.62, r));
      col = mix(col, vec3(0.9,0.68,0.25), clamp(ring + smoothstep(0.75, 0.8, r) * orn * 0.6, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  dome.scale.set(RX, 3.5, RZ);
  dome.position.y = H;
  g.add(dome);

  // two tiers of balconies around the back and sides (not over the stage)
  const tier = (y, depth) => {
    const pts = [new THREE.Vector2(1 - depth, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1.3), new THREE.Vector2(1 - depth, 1.3)];
    const ring = new THREE.Mesh(new THREE.LatheGeometry(pts, 64, Math.PI * 0.62, Math.PI * 1.76), CREAM);
    ring.scale.set(RX, 1, RZ);
    ring.position.y = y;
    g.add(ring);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1 - depth, 0.012, 6, 96, Math.PI * 1.76), GOLD);
    rail.rotation.set(Math.PI / 2, 0, Math.PI * 0.62 - Math.PI / 2);
    rail.scale.set(RX, RZ, 1);
    rail.position.y = y + 1.35;
    g.add(rail);
    const front = new THREE.Mesh(new THREE.CylinderGeometry(1 - depth, 1 - depth, 1.3, 96, 1, true, Math.PI * 0.62 + Math.PI / 2, Math.PI * 1.76), M(0xf3e7cf, { side: THREE.DoubleSide, roughness: 0.45 }));
    front.scale.set(RX, 1, RZ);
    front.position.y = y + 0.65;
    g.add(front);
    // gilded bands on the balcony front
    for (const dy of [0.08, 0.65, 1.22]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(1 - depth + 0.002, dy === 0.65 ? 0.006 : 0.01, 6, 96, Math.PI * 1.76), GOLD);
      band.rotation.set(Math.PI / 2, 0, Math.PI * 0.62 - Math.PI / 2);
      band.scale.set(RX, RZ, 1);
      band.position.y = y + dy;
      g.add(band);
    }
    // a band of seats on the tier
    return y;
  };
  tier(4.6, 0.18);
  tier(8.4, 0.15);
  // columns with gold capitals + wall sconces
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * 0.62 + (i / 13) * Math.PI * 1.76 + Math.PI / 2;
    const x = Math.cos(a) * RX * 0.97, z = -Math.sin(a) * RZ * 0.97;
    if (z < -RZ * 0.55) continue;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, H - 1, 16), CREAM);
    col.position.set(x, (H - 1) / 2, z);
    g.add(col);
    for (const yy of [4.4, 8.2, H - 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.38, 0.4, 16), GOLD);
      cap.position.set(x, yy, z);
      g.add(cap);
    }
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), LAMP);
    sc.position.set(x * 0.95, 3.2, z * 0.95);
    g.add(sc);
  }
  // proscenium frame & stage (Tripo model)
  if (stage) {
    const st = place(stage, { width: 13, x: 0, z: -RZ + 2.6 });
    st.userData.isStage = true;
    g.add(st);
    // Cut the model's own stairs: the two side staircases at the front corners
    // (|x| > 5.25, z > -11.3, under 0.9 m) and the low curved lip at their feet.
    st.updateMatrixWorld(true);
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
    st.traverse((o) => {
      if (!o.isMesh || o.geometry.userData.stairCut) return;
      const geo = o.geometry, P = geo.attributes.position;
      const idx = geo.index ? geo.index.array : Array.from({ length: P.count }, (_, i) => i);
      const keep = [];
      for (let t = 0; t < idx.length; t += 3) {
        va.fromBufferAttribute(P, idx[t]).applyMatrix4(o.matrixWorld);
        vb.fromBufferAttribute(P, idx[t + 1]).applyMatrix4(o.matrixWorld);
        vc.fromBufferAttribute(P, idx[t + 2]).applyMatrix4(o.matrixWorld);
        const cx = (va.x + vb.x + vc.x) / 3, cy = (va.y + vb.y + vc.y) / 3, cz = (va.z + vb.z + vc.z) / 3;
        if (cz > -9.38 && cy < 0.55 && Math.abs(cx) > 3.4) continue;      // curved lip
        if (cz > -11.3 && cy < 0.9 && Math.abs(cx) > 5.25) continue;       // side stairs
        keep.push(idx[t], idx[t + 1], idx[t + 2]);
      }
      geo.setIndex(keep);
      geo.userData.stairCut = true; // the geometry is shared by clones: cut once
    });
    const b = new THREE.Box3().setFromObject(st);
    st.updateMatrixWorld(true);
    // Curved steps wrapping the stage front, amphitheatre style. The stage front
    // edge is (measured) a half-ellipse round (0, ZC) with semi-axes A0 x B0;
    // each step is that ellipse grown by one tread, a little lower.
    const ZC = -12.5, A0 = 6.07, B0 = 2.85, TREAD = 0.55, STEPS = [0.78, 0.58, 0.39, 0.19];
    const STEP = M(0x7a2a2e, { roughness: 0.75 }), NOSE = GOLD;
    const ell = (k) => ({ a: A0 + k * TREAD, b: B0 + k * TREAD });
    STEPS.forEach((h, i) => {
      const { a, b: bb } = ell(i + 1);
      const shape = new THREE.Shape();
      const n = 64;
      for (let j = 0; j <= n; j++) { const th = -Math.PI / 2 + (j / n) * Math.PI; const x = a * Math.sin(th), z = ZC + bb * Math.cos(th); j ? shape.lineTo(x, -z) : shape.moveTo(x, -z); }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 1 });
      const m = new THREE.Mesh(geo, STEP); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m);
      // gold nosing along the front edge of each tread
      const pts = []; for (let j = 0; j <= n; j++) { const th = -Math.PI / 2 + (j / n) * Math.PI; pts.push(new THREE.Vector3((a - 0.02) * Math.sin(th), h + 0.012, ZC + (bb - 0.02) * Math.cos(th))); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.018, 6), NOSE));
    });
    const TOP = 1.0;
    // floor height: the stage deck (ray-cast once per 0.25 m cell and cached),
    // the curved steps, else the theatre floor. RoomScene refuses any move
    // that would climb more than a step, so the stage edge blocks by itself.
    const rc = new THREE.Raycaster(); rc.camera = new THREE.PerspectiveCamera();
    const cache = new Map(), down = new THREE.Vector3(0, -1, 0);
    const deck = (x, z) => {
      const cx = Math.round(x * 4), cz = Math.round(z * 4), k = cx * 1000 + cz;
      if (!cache.has(k)) {
        rc.set(new THREE.Vector3(cx / 4, 3, cz / 4), down);
        const hit = rc.intersectObject(st, true)[0];
        cache.set(k, hit && hit.point.y > 0.6 ? hit.point.y : TOP);
      }
      return cache.get(k);
    };
    const inside = (x, z, k) => { const { a, b: bb } = ell(k); return (x / a) ** 2 + ((z - ZC) / bb) ** 2 <= 1; };
    ctx.floorAt = (x, z) => {
      const onDeck = z <= b.max.z && z >= b.min.z && Math.abs(x) <= 6.5 && (z < ZC || inside(x, z, 0));
      if (onDeck) return deck(x, z);
      if (z >= ZC) for (let k = 1; k <= STEPS.length; k++) if (inside(x, z, k)) return STEPS[k - 1];
      return 0;
    };
    ctx.maxClimb = 0.35;
  }
  // crystal chandelier (Tripo model)
  if (chand) {
    const ch = place(chand, { height: 4.2, x: 0, y: H - 4.6, z: 0 });
    g.add(ch);
    const glow = new THREE.PointLight(0xffe2a8, 60, 30, 1.4);
    glow.position.set(0, H - 3, 0);
    g.add(glow);
  }
  // seats in curved rows facing the stage
  if (seat) {
    const { geo, mat } = instanceSource(seat, 1.05);
    const sw = (geo.boundingBox.max.x - geo.boundingBox.min.x) * 1.05;
    const center = new THREE.Vector3(0, 0, -RZ + 2);
    const places = [];
    for (let row = 0; row < 7; row++) {
      const R = 9 + row * 1.25;
      const half = Math.min(1.05, 0.55 + row * 0.08);
      const n = Math.floor((2 * half * R) / sw);
      for (let i = 0; i < n; i++) {
        const a = -half + (i + 0.5) * (2 * half) / n;
        if (Math.abs(a) < 0.09) continue; // centre aisle
        const x = center.x + Math.sin(a) * R, z = center.z + Math.cos(a) * R;
        if ((x / RX) ** 2 + (z / RZ) ** 2 > 0.82) continue;
        places.push([x, z, Math.atan2(center.x - x, center.z - z)]);
      }
    }
    ctx.seats = places.map(([x, z, ry]) => ({ kind: 'sit', x, z, y: 0.45, ry }));
    const inst = new THREE.InstancedMesh(geo, mat, places.length);
    const d = new THREE.Object3D();
    places.forEach(([x, z, ry], i) => {
      d.position.set(x, 0, z); d.rotation.set(0, ry, 0); d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.3, 0, z - 0.3), new THREE.Vector3(x + 0.3, 1, z + 0.3)));
    });
    g.add(inst);
  }
  // lights
  g.add(new THREE.HemisphereLight(0xfff2de, 0x7a3a30, 1.7));
  for (let i = 0; i < 5; i++) {
    const sl = new THREE.SpotLight(0xffe0a0, 80, 40, 0.3, 0.5, 1.2);
    sl.position.set(-8 + i * 4, 11, 4);
    sl.target.position.set(-3 + i * 1.5, 1.5, -RZ + 3);
    g.add(sl, sl.target);
  }
  for (const [x, z] of [[-7, 4], [7, 4], [0, 9]]) {
    const p = new THREE.PointLight(0xffd59a, 25, 22, 1.5);
    p.position.set(x, 6, z);
    g.add(p);
  }
  ctx.ellipse = { rx: RX - 1.2, rz: RZ - 1.2 };
  ctx.spawn = [0, 0, RZ - 4.5];
  {
    const st = g.children.find((o) => o.userData.isStage);
    const sz = -RZ + 4.2;
    await Promise.all([
      addNpc(g, ctx, 'npc_piper', { height: 1.95, x: 0, z: sz, y: st ? surfaceY(st, 0, sz, 3) : 1, ry: 0, title: T('风笛手 · 伊恩', 'Piper · Ian'), line: T('风笛声一响，今晚的演出就要开始啦！', "When the pipes start, tonight's show begins!"), reach: 6, collide: false }),
      addNpc(g, ctx, 'npc_kimono', { height: 1.2, x: -1.6, z: -6.2, ry: 0.15, title: T('小观众 · 樱', 'Young Audience · Sakura'), line: T('演出马上开始了，我们早点来占个好位置！', "The show's about to start — we came early for good seats!") }),
      addNpc(g, ctx, 'npc_egypt', { height: 1.2, x: 1.6, z: -6.2, ry: -0.15, title: T('小观众 · 娜菲', 'Young Audience · Nafi'), line: T('听说今晚有苏格兰风笛表演，好期待！', "I heard there's a Scottish bagpipe show tonight. I can't wait!") }),
    ]);
  }
  ctx.camLimit = (q) => q.y < H - 1;
}

// ---------------- lounge ----------------
// The Tripo bar model has a stray bent rail sticking out of its front between two stools
// (about 112°–162° round, just outside the counter, below 0.7 m): drop those triangles.
function dropBarRail(root) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((m) => {
    if (!m.isMesh || !m.geometry.index) return;
    const geo = m.geometry, p = geo.attributes.position, ix = geo.index.array;
    const inRail = (i) => {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      // the counter is a slight ellipse (6.04 x 6.4 m): its front wall sits inside rn 0.96,
      // the rail (post at ~125°, bar running round to ~158°) outside it, above the plinth
      const rn = Math.hypot(v.x / 3.02, v.z / 3.2), a = Math.atan2(v.z, v.x) * 180 / Math.PI;
      if (a < 112 || a > 162 || v.y > 0.7) return false;
      if (v.y > 0.5 && v.y < 0.7 && rn > 0.89 && a < 152) return true;   // where the bar hugs the counter
      if (v.y < 0.045) return rn > 0.965 && a > 118 && a < 134;          // the post's foot on the floor
      return rn > 0.965;
    };
    const flag = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) flag[i] = inRail(i) ? 1 : 0;
    const keep = [];
    for (let t = 0; t < ix.length; t += 3) if (!(flag[ix[t]] || flag[ix[t + 1]] || flag[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    if (keep.length < ix.length) { m.geometry = geo.clone(); m.geometry.setIndex(keep); }
  });
}

export async function buildLounge(g, ctx) {
  const [bar, stool, piano, sofaM, bench, ctable, plants] = await Promise.all([roomModel('bar'), roomModel('stool'), roomModel('piano'), roomModel('sofa'), roomModel('bench'), roomModel('coffeetable'), loadPlants()]);
  const R = 12, H = 6.2;
  ctx.seats = [];
  const wood = M(0x4a2c1a, { roughness: 0.45 });
  const marble = M(0x1b1b1f, { roughness: 0.15, metalness: 0.1 });
  const leather = M(0xc9a27a, { roughness: 0.55 });
  // floors: dark wood outer, black marble ring around the bar
  const f1 = new THREE.Mesh(new THREE.CircleGeometry(R, 64), wood);
  f1.rotation.x = -Math.PI / 2;
  g.add(f1);
  const f2 = new THREE.Mesh(new THREE.RingGeometry(3.4, 6.2, 64), marble);
  f2.rotation.x = -Math.PI / 2;
  f2.position.y = 0.01;
  g.add(f2);
  // curved wood-panel wall
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 64, 1, true), M(0x5a3620, { side: THREE.BackSide, roughness: 0.5 }));
  wall.position.y = H / 2;
  g.add(wall);
  // portholes with the night sea
  const sea = nightSea();
  // the view is an ellipse just inside the gold frame (the frame's tube is centred on 1.05 × 1.45)
  const winGeo = new THREE.CircleGeometry(1.0, 72);
  // a faint glass sheen over it: a soft diagonal highlight, brighter towards the upper left
  const sheen = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 256, 256);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.05)');
    gr.addColorStop(0.42, 'rgba(255,255,255,0.14)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const rim = x.createRadialGradient(128, 128, 96, 128, 128, 128);   // darker towards the edge, like a deep porthole
    rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(0,10,25,0.45)');
    x.fillStyle = rim; x.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  })();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * (R - 0.05), z = Math.sin(a) * (R - 0.05);
    const win = new THREE.Mesh(winGeo, sea);
    win.scale.set(1.02, 1.41, 1);
    win.position.set(x, 2.4, z);
    win.lookAt(0, 2.4, 0);
    g.add(win);
    const glassFx = new THREE.Mesh(winGeo, sheen);
    glassFx.scale.set(1.02, 1.41, 1);
    glassFx.position.set(x * 0.997, 2.4, z * 0.997);
    glassFx.lookAt(0, 2.4, 0);
    g.add(glassFx);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 40), GOLD);
    frame.scale.set(1.05, 1.45, 1);
    frame.position.set(x * 0.995, 2.4, z * 0.995);
    frame.lookAt(0, 2.4, 0);
    g.add(frame);
    const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8), LAMP);
    const a2 = a + Math.PI / 10;
    sconce.position.set(Math.cos(a2) * (R - 0.15), 2.6, Math.sin(a2) * (R - 0.15));
    g.add(sconce);
  }
  // ceiling with concentric glowing rings, upper balcony with glass rail
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 64), M(0xe9dfcf, { side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  g.add(ceil);
  for (const [r, y] of [[2.2, H - 0.05], [4.0, H - 0.3], [6.2, H - 0.6]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08, 8, 80), LAMP);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.3, r + 0.3, 0.4, 64, 1, true), M(0xf1e8da, { side: THREE.DoubleSide }));
    band.position.y = y - 0.15;
    g.add(band);
  }
  const balcony = new THREE.Mesh(new THREE.RingGeometry(R - 2.4, R, 64), CREAM);
  balcony.rotation.x = Math.PI / 2;
  balcony.position.y = 4.2;
  g.add(balcony);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(R - 2.4, R - 2.4, 1.0, 64, 1, true), M(0xcfe8ff, { transparent: true, opacity: 0.25, side: THREE.DoubleSide, roughness: 0.05 }));
  glass.position.y = 4.7;
  g.add(glass);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(R - 2.4, 0.05, 6, 96), GOLD);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 5.2;
  g.add(rail);
  // round bar (Tripo model) in the centre
  if (bar) {
    const b = place(bar, { width: 6.4 });
    g.add(b);
    dropBarRail(b);
    // round, like the counter: a square box kept the player 2.4 m from the ledger at 45° on the bar
    const bc = new THREE.Box3(new THREE.Vector3(-3.1, 0, -3.1), new THREE.Vector3(3.1, 2, 3.1));
    bc.round = { x: 0, z: 0, r: 3.1 };
    ctx.colliders.push(bc);
  }
  // bar stools (Tripo model) around the bar
  if (stool) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const x = Math.cos(a) * 3.9, z = Math.sin(a) * 3.9;
      const st = place(stool, { height: 1.15, x, z, rotY: Math.atan2(-x, -z) + Math.PI });
      g.add(st);
      ctx.seats.push({ obj: st, kind: 'sit', yf: 0.74, faceOff: Math.PI }); // the cushion top (measured 0.85 m of 1.15)
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.3, 0, z - 0.3), new THREE.Vector3(x + 0.3, 1, z + 0.3)));
    }
  }
  // grand piano (Tripo model) by the windows
  if (piano) {
    const p = place(piano, { width: 2.9, x: -7.2, z: -4.8, rotY: 0.9 });
    g.add(p);
    // The model's long axis is its local x; the wide, flat end with the
    // black-and-white keys is at local -x (the curved tail is at +x).
    // Collide with a chain of small boxes along that axis rather than one
    // big axis-aligned box, so the area in front of the keys stays free.
    const ax = new THREE.Vector3(Math.cos(0.9), 0, -Math.sin(0.9)); // local +x in world
    for (const s of [-1.05, -0.35, 0.35, 1.05]) {
      const cx = -7.2 + ax.x * s, cz = -4.8 + ax.z * s, hw = s < 0 ? 0.75 : 0.6;
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(cx - hw, 0, cz - hw), new THREE.Vector3(cx + hw, 1.5, cz + hw)));
    }
    // tufted leather piano bench at the keyboard, parallel to the keys
    if (bench) {
      const bx = -7.2 - ax.x * 2.0, bz = -4.8 - ax.z * 2.0;
      const be = place(bench, { width: 0.95, x: bx, z: bz, rotY: 0.9 + Math.PI / 2 });
      g.add(be);
      ctx.seats.push({ obj: be, kind: 'sit', yf: 0.95, tag: 'piano' }); // seated facing the keys (+x of the piano)
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(bx - 0.35, 0, bz - 0.35), new THREE.Vector3(bx + 0.35, 0.6, bz + 0.35)));
    }
  }
  // lounge seating: cream sofas & armchairs with small marble tables and candles
  const sofa = (x, z, ry, len = 2.2) => {
    if (sofaM) {
      const so = place(sofaM, { width: 3.0, x, z, rotY: ry });
      g.add(so);
      ctx.colliders.push(new THREE.Box3().setFromObject(so));
      ctx.seats.push({ obj: so, kind: 'sit', yf: 0.38, spots: [[-0.7, 0.1], [0.7, 0.1]] });
      return;
    }
    const s = new THREE.Group();
    const add = (w, h, d, mx, my, mz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), leather); m.position.set(mx, my, mz); s.add(m); };
    add(len, 0.45, 0.9, 0, 0.25, 0); add(len, 0.55, 0.22, 0, 0.75, -0.36); add(0.22, 0.35, 0.9, -len / 2, 0.55, 0); add(0.22, 0.35, 0.9, len / 2, 0.55, 0);
    s.position.set(x, 0, z); s.rotation.y = ry;
    g.add(s);
    ctx.colliders.push(new THREE.Box3().setFromObject(s));
  };
  const table = (x, z) => {
    if (ctable) {
      g.add(place(ctable, { width: 1.3, x, z }));
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.65, 0, z - 0.65), new THREE.Vector3(x + 0.65, 0.7, z + 0.65)));
      return;
    }
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 24), M(0xf2efe8, { roughness: 0.2 }));
    t.position.set(x, 0.6, z); g.add(t);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 0.6, 8), GOLD); leg.position.set(x, 0.3, z); g.add(leg);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), LAMP); candle.position.set(x, 0.7, z); g.add(candle);
    ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.45, 0, z - 0.45), new THREE.Vector3(x + 0.45, 0.7, z + 0.45)));
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2; // leaves the +z entrance (where you spawn) clear
    const x = Math.cos(a) * 8.6, z = Math.sin(a) * 8.6;
    if (Math.hypot(x + 7.2, z + 4.8) < 3) continue; // leave room for the piano
    sofa(x, z, Math.atan2(-x, -z));
    table(Math.cos(a) * 7.1, Math.sin(a) * 7.1);
  }
  // bartender behind the round bar, a guest with rosé, a mariachi strolling by the piano
  await Promise.all([
    addNpc(g, ctx, 'npc_bartender', { height: 1.8, x: 0, z: 1.75, y: 0.55, ry: 0, title: T('调酒师 · 阿哲', 'Bartender · Zhe'), line: T('欢迎来到星光酒廊！要不要尝尝我的招牌特调「深海星光」？', 'Welcome to the Starlight Lounge! Care to try my signature “Deep-Sea Starlight”?'), reach: 3.4, collide: false }),
    addNpc(g, ctx, 'npc_wine', { height: 1.7, x: 4.0, z: 4.0, ry: Math.atan2(-4, -4), title: T('旅客 · 艾拉', 'Passenger · Ella'), line: T('一杯桃红葡萄酒，配上满窗的海上星空，刚刚好～', 'A glass of rosé and a window full of stars over the sea — just perfect~') }),
    addNpc(g, ctx, 'npc_mariachi', { height: 1.92, x: -2.0, z: -7.3, ry: Math.atan2(2.0, 7.3), title: T('街头乐手 · 卡洛斯', 'Musician · Carlos'), line: T('¡Hola, amigo! 来一首墨西哥小夜曲怎么样？', '¡Hola, amigo! How about a Mexican serenade?') }),
  ]);
  // potted plants between the sofa groups (not by the entrance or the piano)
  for (const [deg, kind] of [[30, 'palm'], [150, 'birdparadise'], [270, 'moneytree'], [330, 'bonsai']]) {
    const a = (deg * Math.PI) / 180;
    addPlant(g, ctx, plants, Math.cos(a) * 10.4, Math.sin(a) * 10.4, { kind, scale: kind === 'bonsai' ? 1.1 : 1 });
  }
  // warm lighting
  g.add(new THREE.HemisphereLight(0xffe8cc, 0x3a2414, 0.9));
  const barGlow = new THREE.PointLight(0xffc874, 40, 16, 1.4);
  barGlow.position.set(0, 4, 0);
  g.add(barGlow);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.PointLight(0xffd59a, 14, 12, 1.6);
    p.position.set(Math.cos(a) * 7, 3.6, Math.sin(a) * 7);
    g.add(p);
  }
  g.userData.backdrop = sea;
  ctx.circle = R - 1.1;
  ctx.camLimit = (q) => q.y < H - 0.4 && !(Math.hypot(q.x, q.z) < 3.3 && q.y < 4.8);
  ctx.spawn = [0, 0, 8.6];
}
