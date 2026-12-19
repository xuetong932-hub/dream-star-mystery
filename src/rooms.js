// Walkable interior rooms. Entering a room swaps the whole picture for a
// separate indoor scene at human scale (1 unit = 1 m) with a third-person
// character and follow camera.
import * as THREE from 'three';
import { loadCharacter, ADULT, ZHE, CARLOS, CHEF, ELLA, PRIYA, HAMID } from './character.js';
import { buildTheater, buildLounge, roomModel, place, loadPlants, addPlant } from './rooms_lux.js';
import { buildDining, buildSpa } from './rooms_lux2.js';
import { buildBridge, buildPool } from './rooms_deck.js';
import { buildKitchen } from './rooms_kitchen.js';
import { hooks } from './story/hooks.js';
import { SUITES, decorateSuite } from './suites.js';
import { T, EN } from './i18n.js';
import * as sfx from './sfx.js';
const SIDE = 1.2; // seated camera: how far round to the side (radians, ~70°)

const cache = new Map();
function M(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));
  return cache.get(k);
}
const MAT = {
  wood: M(0xa8703c, { roughness: 0.55 }),
  woodDark: M(0x6b4423, { roughness: 0.6 }),
  marble: M(0xf1ece2, { roughness: 0.35 }),
  wall: M(0xf4e9d6),
  wallPanel: M(0xe6cfa4),
  gold: M(0xe3b552, { metalness: 0.75, roughness: 0.3 }),
  cream: M(0xf6ecd8),
  white: M(0xffffff),
  pillow: M(0xead19a),
  blueRug: M(0x2f5f9e),
  redRug: M(0x8f2232),
  red: M(0xa81f2c),
  seat: M(0x8e1b25),
  water: M(0x39c6ea, { emissive: 0x1a8fb8, emissiveIntensity: 0.6, roughness: 0.05, transparent: true, opacity: 0.85 }),
  tile: M(0xdff2f6, { roughness: 0.3 }),
  plant: M(0x3f9b4b),
  pot: M(0xc9b28a),
  black: M(0x1d2026, { roughness: 0.4 }),
  glass: M(0xbfe8ff, { transparent: true, opacity: 0.25, roughness: 0.05 }),
  lamp: M(0xfff3cf, { emissive: 0xffd27a, emissiveIntensity: 2 }),
  stage: M(0x5a3a22),
};

function box(w, h, d, mat, x, y, z, collide) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.userData.collide = collide;
  return m;
}
function cyl(rt, rb, h, mat, x, y, z, seg = 24, collide) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.userData.collide = collide;
  return m;
}

// A painted ocean view behind the windows.
function oceanBackdrop(w, h, night = false) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNight: { value: night ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uNight; varying vec2 vUv;
      void main(){
        float hz = 0.42;
        vec3 skyTop = mix(vec3(0.25,0.55,0.9), vec3(0.02,0.04,0.15), uNight);
        vec3 skyLow = mix(vec3(0.8,0.92,1.0), vec3(0.1,0.18,0.35), uNight);
        vec3 col = mix(skyLow, skyTop, smoothstep(hz, 1.0, vUv.y));
        if (vUv.y < hz) {
          float d = (hz - vUv.y) / hz;
          col = mix(mix(vec3(0.25,0.7,0.85), vec3(0.04,0.1,0.25), uNight), mix(vec3(0.05,0.35,0.6), vec3(0.01,0.03,0.1), uNight), d);
          col += 0.08 * sin(vUv.x * 80.0 + uTime * 1.5 + d * 40.0) * (1.0 - d);
        }
        float star = step(0.998, fract(sin(dot(floor(vUv * 300.0), vec2(12.9, 78.2))) * 43758.5)) * uNight * step(hz, vUv.y);
        col += star;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.userData.backdrop = mat;
  return m;
}

// Basic shell: floor, walls with a window wall on -z, ceiling, lights.
function shell(g, w, d, h, { floor = MAT.wood, wall = MAT.wall, night = false, windows = true } = {}) {
  g.add(box(w, 0.2, d, floor, 0, -0.1, 0));
  g.add(box(w, 0.2, d, MAT.cream, 0, h + 0.1, 0));
  // side + back walls (+z is where the camera starts, keep it low so it never blocks the view)
  g.add(box(0.3, h, d, wall, -w / 2, h / 2, 0));
  g.add(box(0.3, h, d, wall, w / 2, h / 2, 0));
  g.add(box(w, 1.0, 0.3, wall, 0, 0.5, d / 2));
  if (windows) {
    // window wall: low wall + mullions + ocean behind glass
    g.add(box(w, 0.9, 0.3, wall, 0, 0.45, -d / 2));
    g.add(box(w, 0.4, 0.3, wall, 0, h - 0.2, -d / 2));
    const n = Math.max(2, Math.round(w / 3));
    for (let i = 0; i <= n; i++) g.add(box(0.15, h, 0.32, MAT.gold, -w / 2 + (i * w) / n, h / 2, -d / 2));
    const bd = oceanBackdrop(w * 3, h * 3, night);
    bd.position.set(0, h * 0.6, -d / 2 - 12);
    g.add(bd);
    g.userData.backdrop = bd.userData.backdrop;
  } else {
    g.add(box(w, h, 0.3, wall, 0, h / 2, -d / 2));
  }
  // gold trim
  g.add(box(w, 0.08, 0.05, MAT.gold, 0, h - 0.5, -d / 2 + 0.2));
  // lights
  g.add(new THREE.HemisphereLight(0xfff1dd, 0x6b4a2a, 1.1));
  const key = new THREE.DirectionalLight(0xfff0d8, 1.4);
  key.position.set(-3, h + 4, -6);
  g.add(key);
  for (const [x, z] of [[-w / 4, -d / 4], [w / 4, -d / 4], [-w / 4, d / 4], [w / 4, d / 4]]) {
    const p = new THREE.PointLight(0xffd59a, 6, Math.max(w, d) * 0.9, 1.6);
    p.position.set(x, h - 0.4, z);
    g.add(p);
  }
  g.userData.bounds = { x: w / 2 - 0.5, z: d / 2 - 0.5 };
}

function chandelier(g, x, y, z, s = 1) {
  g.add(cyl(0.02, 0.02, 0.8 * s, MAT.gold, x, y - 0.4 * s, z, 6));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5 * s, 0.04, 8, 24), MAT.gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, y - 0.85 * s, z);
  g.add(ring);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 8, 6), MAT.lamp);
    b.position.set(x + Math.cos(a) * 0.5 * s, y - 0.78 * s, z + Math.sin(a) * 0.5 * s);
    g.add(b);
  }
}
function plant(g, x, z, h = 1.4) {
  g.add(cyl(0.25, 0.2, 0.45, MAT.pot, x, 0.22, z, 12, true));
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18, h * 0.7, 6), MAT.plant);
    leaf.position.set(x + Math.cos(i * 1.3) * 0.12, 0.45 + h * 0.35, z + Math.sin(i * 1.3) * 0.12);
    leaf.rotation.set(Math.cos(i * 1.3) * 0.35, 0, Math.sin(i * 1.3) * 0.35);
    g.add(leaf);
  }
}
function sofa(g, x, z, len = 2.2, rot = 0, mat = MAT.cream) {
  const s = new THREE.Group();
  s.add(box(len, 0.45, 0.9, mat, 0, 0.22, 0));
  s.add(box(len, 0.5, 0.2, mat, 0, 0.7, -0.35));
  s.add(box(0.2, 0.35, 0.9, mat, -len / 2, 0.55, 0));
  s.add(box(0.2, 0.35, 0.9, mat, len / 2, 0.55, 0));
  for (let i = 0; i < 2; i++) s.add(box(0.45, 0.35, 0.15, MAT.pillow, -len / 4 + i * len / 2, 0.65, -0.2));
  s.position.set(x, 0, z);
  s.rotation.y = rot;
  s.userData.collide = true;
  g.add(s);
}
function roundTable(g, x, z, r = 0.6, chairs = 4) {
  g.add(cyl(r, r, 0.06, MAT.marble, x, 0.75, z, 24, true));
  g.add(cyl(0.06, 0.15, 0.72, MAT.gold, x, 0.36, z, 8));
  for (let i = 0; i < chairs; i++) {
    const a = (i / chairs) * Math.PI * 2;
    const cx = x + Math.cos(a) * (r + 0.4), cz = z + Math.sin(a) * (r + 0.4);
    const c = new THREE.Group();
    c.add(box(0.45, 0.06, 0.45, MAT.red, 0, 0.45, 0));
    c.add(box(0.45, 0.5, 0.06, MAT.gold, 0, 0.72, -0.2));
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) c.add(cyl(0.025, 0.025, 0.45, MAT.gold, lx, 0.22, lz, 6));
    c.position.set(cx, 0, cz);
    c.rotation.y = -a - Math.PI / 2;
    g.add(c);
  }
}

// ---------- seats & beds ----------
// Builders push entries into ctx.seats; each becomes a spot the player can
// sit or lie on.  Entries either reference a placed model (obj) whose box
// gives the seat height / bed length, or give explicit coordinates.
const LABEL = { sit: T('🪑 坐下', '🪑 Sit down'), lie: T('🛏 躺下', '🛏 Lie down'), recline: T('🛋 躺下休息', '🛋 Lie back') };
// The body for each playable passenger: model file, height (as tall as the NPC
// is in its room) and rig. The bartender and the musician use dedicated
// "player" models with free hands; extra() adds props such as a slung guitar.
const BODIES = {
  npc_captain: { file: 'npc_captain', h: 1.82, rig: ADULT },
  npc_bartender: { file: 'zhe_adult', h: 1.8, rig: ZHE },          // adult proportions like the captain
  npc_mariachi: { file: 'carlos_adult', h: 1.92, rig: CARLOS },     // adult proportions; guitar on his back is part of the model
  npc_chef: { file: 'npc_chef', h: 1.98, rig: CHEF },               // height includes the toque
  npc_wine: { file: 'npc_wine', h: 1.7, rig: ELLA },
  npc_saree: { file: 'npc_saree', h: 1.65, rig: PRIYA },
  npc_elder: { file: 'npc_elder', h: 1.74, rig: HAMID },
};

// ---------- doors between the rooms ----------
// The rooms are linked in a loop, like walking the ship's corridors:
// suite → lounge → dining → theatre → SPA → pool deck → bridge → suite.
// Each room has ONE door (a themed Tripo model with a sign over it), leading
// on to the next room.
const DOOR_RING = ['suite', 'lounge', 'dining', 'kitchen', 'theater', 'spa', 'pool', 'bridge'];
const DOOR_SPOTS = {
  // x, z of the door on the back wall; curved: the door turns to face the room
  // centre; existing: the room already has this door model (the bridge)
  suite: { model: 'door_suite', at: [-2.8, 4.42] },
  lounge: { model: 'door_lounge', at: [-2.6, 11.66], curved: true },
  dining: { model: 'door_dining', at: [-2.2, 15.84], curved: true, fill: 'arch' }, // the model is only the gilded arch
  kitchen: { model: 'door_kitchen', at: [-3.2, 6.42] },
  theater: { model: 'door_theater', at: [-2.6, 14.66], curved: true },
  spa: { model: 'door_spa', at: [-3.0, 8.92] },
  pool: { model: 'door_pool', at: [-3.5, 11.95] },
  bridge: { model: 'door', at: [5.6, 4.88, 'existing'] },
};
for (const id of Object.keys(SUITES)) DOOR_SPOTS[id] = { model: 'door_suite', at: [-2.8, 4.42], to: 'lounge' };
const doorSign = (text) => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(28,18,44,0.88)'; x.beginPath(); x.roundRect(6, 6, 500, 116, 26); x.fill();
  x.strokeStyle = '#e3b552'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#ffe2a0'; x.font = 'bold 52px "Microsoft YaHei", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  sp.scale.set(1.6, 0.4, 1);
  return sp;
};
// a panel set just behind a door model that is only a frame
function doorFill(kind, b) {
  const W = b.max.x - b.min.x, H = b.max.y - b.min.y, z = 0.05; // just in front of the wall the door is set into
  if (kind === 'frosted') {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.84, H * 0.86), new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.3, transparent: true, opacity: 0.72 }));
    m.position.set(0, H * 0.48, z); return m;
  }
  // arched cream double door with gold handles inside the gilded arch
  const g = new THREE.Group(), w = W * 0.62, r = w / 2, straight = H * 0.86 - r;
  const shape = new THREE.Shape(); shape.moveTo(-r, 0); shape.lineTo(-r, straight); shape.absarc(0, straight, r, Math.PI, 0, true); shape.lineTo(r, 0); shape.closePath();
  const panel = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), new THREE.MeshStandardMaterial({ color: 0xe6cfa2, roughness: 0.45 }));
  panel.position.z = z; g.add(panel);
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8b84a, metalness: 0.85, roughness: 0.25 });
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, straight + r * 0.9, 0.02), gold); seam.position.set(0, (straight + r * 0.9) / 2, z + 0.02); g.add(seam);
  for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 10), gold); h.position.set(sx * 0.09, H * 0.42, z + 0.05); g.add(h); }
  return g;
}

function buildDoors(id, g, ctx, use) {
  const spot = DOOR_SPOTS[id];
  if (!spot) return [];
  const i = DOOR_RING.indexOf(id), n = DOOR_RING.length;
  const out = [];
  {
    const to = spot.to || DOOR_RING[(i + 1) % n];
    const [x, z, existing] = spot.at;
    const ry = spot.curved ? Math.atan2(-x, -z) : Math.PI;              // the way the door faces (into the room)
    const inward = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const name = ROOMS[to].name;
    if (!existing) {
      const holder = new THREE.Group(); holder.position.set(x, 0, z); holder.rotation.y = ry; g.add(holder);
      roomModel(spot.model).then((m) => {
        if (!m) { holder.add(box(1.3, 2.4, 0.12, new THREE.MeshStandardMaterial({ color: 0x5a3a22 }), 0, 1.2, 0)); return; }
        const dm = place(m, { height: 2.5 });
        dm.updateMatrixWorld(true);
        const local = new THREE.Box3().setFromObject(dm); // measured before parenting = door-local
        holder.add(dm);
        if (spot.fill) holder.add(doorFill(spot.fill, local));
      });
    }
    const sign = doorSign(T(`通往 ${name}`, `To ${name}`));
    sign.position.set(x + inward.x * 0.25, 2.85, z + inward.z * 0.25); g.add(sign);
    const anchor = new THREE.Vector3(x + inward.x * 0.6, 1.3, z + inward.z * 0.6);
    out.push({
      to, stand: new THREE.Vector3(x + inward.x * 1.5, 0, z + inward.z * 1.5), face: ry,
      item: { anchor, reach: 2.1, label: T(`🚪 前往：${name}`, `🚪 Go to: ${name}`), onUse: () => use(to) },
    });
  }
  return out;
}

function resolveSeats(list, h, sitDrop = 0.29) {
  const out = [];
  const V = () => new THREE.Vector3();
  const rot = (v, a) => new THREE.Vector3(v.x * Math.cos(a) + v.z * Math.sin(a), v.y, -v.x * Math.sin(a) + v.z * Math.cos(a));
  for (const s of list || []) {
    let ry = s.ry ?? 0;
    if (s.obj) {
      const o = s.obj;
      ry = o.rotation.y;
      o.rotation.y = 0; o.updateMatrixWorld(true);
      const lb = new THREE.Box3().setFromObject(o);
      o.rotation.y = ry; o.updateMatrixWorld(true);
      const size = lb.getSize(V());
      const lc = lb.getCenter(V()).sub(o.position);
      const top = lb.min.y + size.y * (s.yf ?? 0.42);
      if (s.kind === 'sit') {
        // A sofa whose long side runs along z (some models are turned): put the spots along z, and face
        // the side without the backrest (the lower one) — otherwise you sit in the air beside it.
        let swap = false, face = 0;
        if (s.spots && size.z > size.x * 1.2) {
          o.rotation.y = 0; o.updateMatrixWorld(true);
          const hAt = (x) => { const rc = new THREE.Raycaster(new THREE.Vector3(o.position.x + lc.x + x, lb.max.y + 1, o.position.z + lc.z), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObject(o, true)[0]; return h ? h.point.y : -1; };
          const hp = hAt(size.x * 0.3), hn = hAt(-size.x * 0.3);
          o.rotation.y = ry; o.updateMatrixWorld(true);
          swap = true; face = hp < hn ? Math.PI / 2 : -Math.PI / 2;   // front = the lower side
        }
        for (const [sx, sz] of s.spots || [[0, 0]]) {
          const off = swap ? new THREE.Vector3(Math.sign(face) * Math.abs(sz), 0, sx) : new THREE.Vector3(sx, 0, sz);
          const p = o.position.clone().add(rot(new THREE.Vector3(lc.x + off.x, 0, lc.z + off.z), ry));
          out.push(Object.assign(makeSit(p.x, p.z, top, ry + (swap ? face : 0) + (s.faceOff || 0), sitDrop), s.tag ? { tag: s.tag } : {}));
        }
        continue;
      }
      const alongZ = s.axis ? s.axis === 'z' : size.z >= size.x;
      const hl = alongZ ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(-1, 0, 0);
      if (s.flip) hl.negate();
      for (const [sx, sz] of s.spots || [[0, 0]]) {
        const center = o.position.clone().add(rot(new THREE.Vector3(lc.x + sx, 0, lc.z + sz), ry));
        out.push(makeLie(s.kind, center, rot(hl, ry), top, h));
      }
    } else if (s.kind === 'sit') {
      out.push(Object.assign(makeSit(s.x, s.z, s.y, ry, sitDrop), s.tag ? { tag: s.tag } : {}));
    } else {
      out.push(makeLie(s.kind, new THREE.Vector3(s.x, 0, s.z), new THREE.Vector3(s.head[0], 0, s.head[1]).normalize(), s.y, h));
    }
  }
  return out;
}
// sitDrop: how far below the cushion the body's origin (its feet) goes — the hip joint height
// minus the depth of the seat of the trousers / dress under it, so the bottom rests on the cushion
function makeSit(x, z, y, ry, sitDrop = 0.29) {
  const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  const pos = new THREE.Vector3(x, y - sitDrop, z).addScaledVector(fwd, -0.06);
  return { kind: 'sit', pos, ry, rx: 0, anchor: new THREE.Vector3(x, y, z), reach: 1.3 };
}
function makeLie(kind, center, hd, top, h) {
  const pos = center.clone().addScaledVector(hd, -h / 2);
  pos.y = top + 0.1;
  const ry = Math.atan2(-hd.x, -hd.z);
  return { kind, pos, ry, rx: -Math.PI / 2, hd, anchor: new THREE.Vector3(center.x, top, center.z), reach: 2.3 };
}

// ---------- room presets ----------
const ROOMS = {
  suite: {
    name: T('海景阳台套房', 'Sea-View Balcony Suite'), w: 11, d: 9, h: 3.4,
    async build(g, ctx) {
      shell(g, 11, 9, 3.4, { floor: MAT.marble });
      ctx.seats = [];
      g.add(box(4.5, 0.02, 3.2, MAT.blueRug, 0.5, 0.01, 0.3));
      const [sofaM, tableM, bedM, nsM, plants] = await Promise.all([roomModel('sofa'), roomModel('coffeetable'), roomModel('bed'), roomModel('nightstand'), loadPlants()]);
      // tufted velvet king bed with gilded frame (Tripo3D, from the reference)
      const BX = 2.9, BZ = -0.9;
      if (bedM) {
        const bo = place(bedM, { width: 2.7, x: BX, z: BZ });
        g.add(bo);
        const bb = new THREE.Box3().setFromObject(bo); bb.min.y = 0; bb.expandByScalar(-0.05);
        ctx.colliders.push(bb);
        ctx.seats.push({ obj: bo, kind: 'lie', yf: 0.36, axis: 'z' });
        // black-marble nightstands with brass lamps either side
        if (nsM) for (const s of [-1, 1]) {
          const ns = place(nsM, { height: 1.25, x: 0, z: bb.min.z + 0.45 });
          const w = new THREE.Box3().setFromObject(ns); const hw = (w.max.x - w.min.x) / 2;
          ns.position.x = s > 0 ? bb.max.x + hw + 0.08 : bb.min.x - hw - 0.08;
          g.add(ns);
          ns.userData.collide = true; ns.userData.nightstand = s; // −1 = the one left of the bed (the owner's supper tray stands there)
          const lamp = new THREE.PointLight(0xffd9a0, 0.8, 4, 2);
          lamp.position.set(ns.position.x, 1.15, ns.position.z);
          g.add(lamp);
        }
      }
      // luxury tufted sofa + marble coffee table (Tripo3D models)
      if (sofaM) { const so = place(sofaM, { width: 3.4, x: -2.6, z: -2.2 }); so.userData.collide = true; g.add(so); ctx.seats.push({ obj: so, kind: 'sit', yf: 0.38, spots: [[-0.8, 0.1], [0.8, 0.1]] }); }
      if (tableM) { const ct = place(tableM, { width: 1.6, x: -2.6, z: -0.2 }); ct.userData.collide = true; g.add(ct); }
      // desk, plants
      g.add(box(1.6, 0.75, 0.6, MAT.wood, 0.5, 0.38, 3.9, true));
      addPlant(g, ctx, plants, -4.9, -3.8, { kind: 'palm' }); addPlant(g, ctx, plants, 4.9, -3.8, { kind: 'birdparadise' });
      addPlant(g, ctx, plants, 0.6, -3.9, { kind: 'bonsai' }); addPlant(g, ctx, plants, -0.9, 3.9, { kind: 'moneytree' });
      chandelier(g, -2.6, 3.4, -1.0);
      chandelier(g, 2.9, 3.4, -0.4, 0.8);
    },
    spawn: [0, 0, 2.5],
  },
  dining: {
    name: T('金色穹顶餐厅', 'Golden Dome Restaurant'), w: 32, d: 32, h: 16,
    build: (g, ctx) => buildDining(g, ctx),
    spawn: [0, 0, 12.5],
  },
  kitchen: {
    name: T('船上厨房', "Ship's Galley"), w: 12, d: 13, h: 3.8,
    build: (g, ctx) => buildKitchen(g, ctx),
    spawn: [0, 0, 4.6],
  },
  theater: {
    name: T('海洋大剧院', 'Ocean Grand Theatre'), w: 26, d: 30, h: 13,
    build: (g, ctx) => buildTheater(g, ctx),
    spawn: [0, 0, 10.5],
  },
  spa: {
    name: T('SPA 水疗中心', 'SPA & Wellness'), w: 22, d: 18, h: 9,
    build: (g, ctx) => buildSpa(g, ctx),
    spawn: [0, 0, 6.8],
  },
  lounge: {
    name: T('星光酒廊', 'Starlight Lounge'), w: 24, d: 24, h: 6.2,
    build: (g, ctx) => buildLounge(g, ctx),
    spawn: [0, 0, 6.6],
  },
  bridge: {
    name: T('观景驾驶台', 'Bridge'), w: 16, d: 10, h: 3.4,
    build: (g, ctx) => buildBridge(g, ctx),
    spawn: [0, 0, 3.2],
  },
  pool: {
    name: T('船头日落泳池', 'Bow Sunset Pool'), w: 28, d: 24, h: 6,
    build: (g, ctx) => buildPool(g, ctx),
    spawn: [0, 0, 8.6],
  },
};

// a cabin for every grown-up on board: the suite layout + its owner's things
for (const [id, S] of Object.entries(SUITES)) {
  ROOMS[id] = {
    name: S.name, w: 11, d: 9, h: 3.4, suiteOf: S.who,
    async build(g, ctx) { await ROOMS.suite.build(g, ctx); await decorateSuite(id, g, ctx); },
    spawn: [0, 0, 2.5],
  };
}

// Which hotspot opens which room.
export const ROOM_FOR = {
  suite: 'suite', cabins: 'suite', '船东套房': 'suite_owner', '标准海景客舱': 'suite', '阳台客舱': 'suite',
  '金色穹顶餐厅': 'dining', '海洋大剧院': 'theater', 'SPA 水疗中心': 'spa', '星光酒廊': 'lounge', '甜品吧': 'dining', '船上厨房': 'kitchen', kitchen: 'kitchen',
  bridge: 'bridge', bowpool: 'pool', skypool: 'pool', '观景驾驶台': 'bridge', '船头星空泳池': 'pool', '顶层无边泳池': 'pool',
  // the English names of the same hotspots
  "Owner's Suite": 'suite_owner', 'Sea-View Cabins': 'suite', 'Balcony Cabins': 'suite', 'Golden Dome Restaurant': 'dining', 'Ocean Grand Theatre': 'theater',
  'SPA & Wellness': 'spa', 'Starlight Lounge': 'lounge', 'Dessert Bar': 'dining', Bridge: 'bridge', 'Bow Starlight Pool': 'pool', 'Top-Deck Infinity Pool': 'pool', 'Sea-View Balcony Suite': 'suite',
};

export class RoomScene {
  constructor(renderer, character) {
    // close-up camera + screen projection for the story's clue inspection
    hooks.focus = (f) => { this.focusCam = f || null; if (this.char?.obj) this.char.obj.visible = !f; if (!f) this.snap = false; };
    hooks.project = (v) => { const q = v.clone().project(this.camera), r = this.renderer.domElement.getBoundingClientRect(); return { x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height, behind: q.z > 1 }; };
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1410);
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 200);
    this.char = character;
    // the body you walk around in: the sailor boy, or — when your story role is
    // one of the passengers — that NPC's own model (loaded once, then reused)
    this.bodies = { sailor: character };
    this.bodyKey = 'sailor';
    this.active = false;
    this.room = null;
    this.yaw = Math.PI;      // camera orbit around the character
    this.pitch = 0.32;
    this.dist = 4.2;
    this.look = 0;       // mouse-drag look offset from straight behind
    this.turnV = 0;
    this.dragging = false;
    this.keys = {};
    this.colliders = [];
    this.seats = [];
    this.posed = null;   // the seat the character is using
    this.tw = null;      // sit-down / stand-up tween
    const btn = document.createElement('button');
    btn.id = 'act-btn';
    Object.assign(btn.style, {
      position: 'fixed', zIndex: 40, display: 'none', transform: 'translate(-50%, -100%)',
      padding: '8px 18px', borderRadius: '999px', border: '1px solid #e3b552',
      background: 'rgba(40, 26, 12, 0.78)', color: '#ffe7b0', font: '600 15px system-ui, sans-serif',
      cursor: 'pointer', backdropFilter: 'blur(4px)', boxShadow: '0 4px 14px rgba(0,0,0,.35)', whiteSpace: 'nowrap',
    });
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', (e) => { e.stopPropagation(); this.act(); });
    document.body.appendChild(btn);
    this.btn = btn;
    // a second button while sitting on a seat that offers something (the lounge piano → the piano minigame)
    const btn2 = btn.cloneNode();
    btn2.style.background = 'rgba(70, 40, 90, 0.85)';
    btn2.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn2.addEventListener('click', (e) => { e.stopPropagation(); this.seatUse(); });
    document.body.appendChild(btn2);
    this.btn2 = btn2;
    const bub = document.createElement('div');
    bub.id = 'npc-bubble';
    Object.assign(bub.style, {
      position: 'fixed', zIndex: 39, display: 'none', transform: 'translate(-50%, -100%)', maxWidth: '260px',
      padding: '8px 14px 10px', borderRadius: '14px', background: 'rgba(255, 250, 240, 0.95)', color: '#3a2a18',
      font: '14px/1.45 system-ui, sans-serif', boxShadow: '0 6px 18px rgba(0,0,0,.3)', pointerEvents: 'none',
      border: '1px solid #e3b552',
    });
    document.body.appendChild(bub);
    this.bubble = bub;
    this.npcs = [];
    this.bindInput();
  }

  bindInput() {
    addEventListener('keydown', (e) => { if (this.active && !hooks.modal()) { if (e.code === 'KeyE' && !e.repeat) this.act(); if (e.code === 'KeyF' && !e.repeat) this.seatUse(); this.keys[e.code] = true; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); } });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    const el = this.renderer.domElement;
    let drag = null;
    let down = null;
    let dragId = null;   // 只跟随按下的那根手指，另一根手指在摇杆上时不影响视角
    el.addEventListener('pointerdown', (e) => { if (this.active && dragId == null) { dragId = e.pointerId; drag = [e.clientX, e.clientY]; down = [e.clientX, e.clientY]; this.dragging = true; } });
    const up = (e) => { if (e.pointerId !== dragId) return; dragId = null; drag = null; this.dragging = false; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // a click (not a drag) on a live screen opens it full-screen
    el.addEventListener('pointerup', (e) => {
      if (!this.active || !down || hooks.modal()) return;
      const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
      if (moved > 6) return;
      const k = this.screenAt(e);
      if (k) this.room.userData.hud.zoom(k);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.active || drag) return;
      el.style.cursor = this.screenAt(e) ? 'zoom-in' : '';
    });
    addEventListener('pointermove', (e) => {
      if (!this.active || !drag || e.pointerId !== dragId) return;
      this.look -= (e.clientX - drag[0]) * 0.006;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - drag[1]) * 0.004, 0.05, 1.2);
      drag = [e.clientX, e.clientY];
    });
    el.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      this.dist = THREE.MathUtils.clamp(this.dist * Math.exp(e.deltaY * 0.001), 1.6, 12);
    }, { passive: false });
    addEventListener('resize', () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); });
  }

  async enter(id) {
    const def = ROOMS[id] || ROOMS.suite;
    if (this.room) this.scene.remove(this.room);
    const g = new THREE.Group();
    const ctx = { colliders: [], nav: this.nav };
    await def.build(g, ctx);
    let deco = {};
    try { deco = (await hooks.decorate(id, g, ctx)) || {}; } catch (e) { console.error('[story] decorate failed', e); }
    this.doors = buildDoors(id, g, ctx, (to) => this.useDoor(to));
    this.clues = [...this.doors.map((d) => d.item), ...(deco.items || [])];
    this.storyTick = deco.tick || null;
    this.shape = ctx.ellipse ? { rx: ctx.ellipse.rx, rz: ctx.ellipse.rz } : ctx.circle ? { rx: ctx.circle, rz: ctx.circle } : null;
    if (ctx.spawn) def.spawn = ctx.spawn;
    this.camLimit = ctx.camLimit || null;
    this.camBlock = ctx.camBlock || null;
    this.floorAt = ctx.floorAt || null;
    this.maxClimb = ctx.maxClimb || null; // refuse moves that climb more than this (stage edges, steps)
    this.room = g;
    this.screens = null;
    this.scene.add(g);
    // Collect solid furniture footprints (xz boxes).
    this.colliders = [...ctx.colliders];
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.userData.collide) return;
      const b = new THREE.Box3().setFromObject(o);
      this.colliders.push(b);
    });
    this.bounds = g.userData.bounds || { x: def.w / 2 - 0.5, z: def.d / 2 - 0.5 };
    await this.useBody(hooks.playerBody() || 'sailor');
    this.resetPose();
    // the sailor boy was tuned at 0.29; adult bodies drop by their own hip height
    const hipY = (this.char.rig?.hip ?? 0) * this.char.height;
    this.seats = resolveSeats(ctx.seats, this.char.height, Math.max(0.29, hipY - 0.08));
    this.npcs = ctx.npcs || [];
    this.name = def.name;
    this.current = id;
    this.yaw = 0;
    this.look = 0;
    this.turnV = 0;
    this.pitch = 0.3;
    this.dist = Math.min(4.2, def.d * 0.3);
    // Start far enough from the back wall that the follow camera fits behind.
    const sz = Math.min(def.spawn[2], def.d / 2 - 1.0 - this.dist);
    this.char.obj.position.set(def.spawn[0], 0, sz);
    this.char.obj.rotation.y = Math.PI;
    this.arriveFrom = null; // (each room has a single door, so you arrive at the usual spot)
    this.scene.add(this.char.obj);
    this.snap = true;
    this.active = true;
    this.keys = {};
    return def.name;
  }

  // put the player at (x, z) facing ry (the story's memory replay stages each scene)
  placeAt(x, z, ry = Math.PI) {
    if (!this.char) return;
    this.char.obj.position.set(x, 0, z);
    this.char.obj.rotation.y = ry;
    this.yaw = ry - Math.PI;
    this.snap = true;
  }

  async useBody(key) {
    if (key === this.bodyKey) return;
    if (!(key in this.bodies)) {
      const b = BODIES[key] || { file: key, h: 1.75, rig: ADULT };
      this.bodies[key] = await loadCharacter(`assets/models/${b.file}.glb`, b.h, b.rig).catch((e) => { console.warn('[body]', key, e); return null; });
      if (this.bodies[key] && b.extra) await b.extra(this.bodies[key]).catch((e) => console.warn('[body extra]', key, e));
    }
    const c = this.bodies[key];
    if (!c) return;
    this.scene.remove(this.char.obj);
    this.char = c;
    this.bodyKey = key;
  }

  // walk through a door: remember where we came from, then let main switch rooms
  useDoor(to) {
    if (!this.onDoor || this.busyDoor) return;
    this.busyDoor = true;
    this.arriveFrom = this.current;
    sfx.door(this.current);
    Promise.resolve(this.onDoor(to)).finally(() => { this.busyDoor = false; sfx.doorClose(); });
  }

  exit() {
    this.active = false;
    this.keys = {};
    hooks.focus(null);
    this.resetPose();
  }

  resetPose() {
    const o = this.char.obj;
    this.posed = null; this.tw = null; this.near = null;
    this.char.setPose(null); this.char.poseW = 0; this.char.shownPose = null;
    o.rotation.order = 'YXZ'; o.rotation.x = 0; o.position.y = 0;
    if (o.children[1]) o.children[1].visible = true;
    this.btn.style.display = 'none'; if (this.btn2) this.btn2.style.display = 'none';
    if (this.bubble) this.bubble.style.display = 'none';
  }

  // free exploring: what the seat you are sitting on offers ({label, onUse}), if anything
  seatAction() {
    const tag = this.posed?.seat?.tag;
    return tag && !this.tw && !hooks.active ? hooks.seatAct(tag) : null;
  }
  seatUse() {
    if (!this.active || hooks.modal()) return;
    this.seatAction()?.onUse();
  }

  // Click / E: use the nearby seat, or get up again.
  act() {
    if (!this.active || this.tw || hooks.modal()) return;
    if (!this.posed && this.near && this.nearKind === 'clue') { this.near.onUse(); return; }
    if (!this.posed && this.near && this.nearKind === 'npc') { hooks.onTalk(this.near.key, this.near.title); return; }
    const o = this.char.obj;
    const from = { pos: o.position.clone(), ry: o.rotation.y, rx: o.rotation.x };
    if (this.posed) {
      this.tw = { a: from, b: { pos: this.posed.stand.clone(), ry: o.rotation.y, rx: 0 }, t: 0, dur: 0.55, leave: true };
      sfx.play('cloth', { vol: 0.6 });
      this.char.setPose(null);
      return;
    }
    const seat = this.near;
    if (!seat) return;
    this.posed = { seat, stand: o.position.clone(), view: { dist: this.dist, pitch: this.pitch } };
    // seated view: farther out and a little higher (a close-up of the back of the head is too busy);
    // the wheel and mouse drag still adjust it, follow() swings it round to the side
    if (seat.kind === 'sit') { this.dist = Math.max(this.dist, 4.2); this.pitch = Math.max(this.pitch, 0.42); }
    this.tw = { a: from, b: { pos: seat.pos.clone(), ry: seat.ry, rx: seat.rx }, t: 0, dur: 0.6 };
    this.char.setPose(seat.kind);
    sfx.play('cloth', { vol: 0.7 }); if (seat.kind !== 'sit') sfx.play('creak', { vol: 0.25, delay: 0.2 });
    this.look = 0;
    if (o.children[1]) o.children[1].visible = false;
  }

  // which zoomable screen (if any) is under the pointer
  screenAt(e) {
    const hud = this.room?.userData.hud;
    if (!hud?.zoom) return null;
    if (!this.screens) {
      this.screens = [];
      this.room.traverse((o) => { if (o.isMesh && o.material?.userData?.screen) this.screens.push(o); });
    }
    if (!this.screens.length) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray = this.ray || new THREE.Raycaster();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.screens, false)[0];
    return hit && hit.distance < 20 ? hit.object.material.userData.screen : null;
  }

  collide(p, r = 0.3) {
    if (this.shape) {
      const e = (p.x / this.shape.rx) ** 2 + (p.z / this.shape.rz) ** 2;
      if (e > 1) { p.x /= Math.sqrt(e); p.z /= Math.sqrt(e); }
    }
    p.x = THREE.MathUtils.clamp(p.x, -this.bounds.x, this.bounds.x);
    p.z = THREE.MathUtils.clamp(p.z, -this.bounds.z, this.bounds.z);
    const y = p.y || 0;
    for (const b of this.colliders) {
      if (b.min.y > y + 1.2) continue; // overhead things don't block walking
      // things you stand on top of don't block; "step" boxes (stage, stairs)
      // can also be climbed from up to 0.3 m below.
      if (b.max.y <= y + (b.step ? 0.3 : 0.05)) continue;
      if (b.round) {                   // round things (the lounge bar): push straight out from the centre
        const dx = p.x - b.round.x, dz = p.z - b.round.z, d = Math.hypot(dx, dz), R = b.round.r + r;
        if (d < R) { const k = d > 1e-4 ? R / d : 0; p.x = b.round.x + (k ? dx * k : R); p.z = b.round.z + dz * k; }
        continue;
      }
      const minX = b.min.x - r, maxX = b.max.x + r, minZ = b.min.z - r, maxZ = b.max.z + r;
      if (p.x > minX && p.x < maxX && p.z > minZ && p.z < maxZ) {
        const dx = Math.min(p.x - minX, maxX - p.x), dz = Math.min(p.z - minZ, maxZ - p.z);
        if (dx < dz) p.x = p.x - minX < maxX - p.x ? minX : maxX;
        else p.z = p.z - minZ < maxZ - p.z ? minZ : maxZ;
      }
    }
  }

  update(dt, t) {
    if (!this.active) return;
    const k = hooks.modal() ? {} : this.keys;
    this.storyTick?.(t);
    let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    let s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let run = k.ShiftLeft || k.ShiftRight;
    const j = !hooks.modal() && this.joy;   // 手机虚拟摇杆（touch.js）
    if (j && (j.f || j.s)) { f = j.f; s = j.s; run = run || j.run; }
    const o = this.char.obj;
    if (this.posed || this.tw) { this.updatePosed(dt, t, f || s); return; }
    // A / D turn the character; W / S walk along the way it faces.
    this.turnV += ((-s * (run ? 2.6 : 2.2)) - this.turnV) * Math.min(1, dt * 12);
    o.rotation.y += this.turnV * dt;
    const move = new THREE.Vector3();
    if (f) {
      const fwd = new THREE.Vector3(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y));
      move.addScaledVector(fwd, f > 0 ? (run ? 5 : 2.4) : -1.4);
    }
    const p = o.position.clone().addScaledVector(move, dt);
    this.collide(p);
    if (this.floorAt && this.maxClimb) {
      // too high a step up: slide along the edge if one axis is fine, else stay
      const y0 = o.position.y, ok = (x, z) => this.floorAt(x, z) - y0 <= this.maxClimb;
      if (!ok(p.x, p.z)) {
        if (ok(p.x, o.position.z)) p.z = o.position.z;
        else if (ok(o.position.x, p.z)) p.x = o.position.x;
        else p.copy(o.position);
      }
    }
    const speed = p.distanceTo(o.position) / Math.max(dt, 1e-3);
    // footsteps: one per stride of walked distance
    this.stride = (this.stride || 0) + p.distanceTo(o.position);
    if (this.stride > (run ? 0.95 : 0.62)) { this.stride = 0; sfx.step(this.current, run); }
    o.position.copy(p);
    o.position.y = this.floorAt ? this.floorAt(p.x, p.z) : 0;
    // the camera swings round behind the character as it turns; a mouse
    // drag looks around, and that offset eases back once you move again.
    if ((f || s) && !this.dragging) this.look *= Math.exp(-dt * 2.5);
    this.yaw = o.rotation.y + Math.PI + this.look;
    this.char.animate(dt, t, Math.max(speed, Math.abs(this.turnV) * 0.6));
    this.findSeat();
    this.updateNpcs(dt, t);
    this.follow(dt, t, o.position.clone().add(new THREE.Vector3(0, this.char.height * 0.8, 0)));
  }

  // NPCs breathe and sway; the nearest one in reach turns to the player and talks.
  updateNpcs(dt, t) {
    const p = this.char.obj.position;
    let best = null, bd = Infinity;
    for (const n of this.npcs) {
      const o = n.obj;
      const d = Math.hypot(o.position.x - p.x, o.position.z - p.z);
      if (d < n.reach && d < bd) { bd = d; best = n; }
      const target = d < n.reach + 0.6 ? Math.atan2(p.x - o.position.x, p.z - o.position.z) : n.ry;
      let dr = target - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      o.rotation.y += dr * Math.min(1, dt * 3);
      o.scale.y = 1 + Math.sin(t * 1.8 + n.phase) * 0.008;
      o.rotation.z = Math.sin(t * 0.7 + n.phase) * 0.012;
    }
    if (best) {
      const v = best.obj.position.clone().add(new THREE.Vector3(0, best.h + 0.3, 0)).project(this.camera);
      if (v.z < 1) {
        const r = this.renderer.domElement.getBoundingClientRect();
        this.bubble.style.left = `${Math.min(r.right - 140, Math.max(r.left + 140, r.left + (v.x * 0.5 + 0.5) * r.width))}px`;
        this.bubble.style.top = `${Math.max(r.top + 150, r.top + (-v.y * 0.5 + 0.5) * r.height)}px`;
        const line = hooks.lineFor(best.key) ?? (typeof best.line === 'function' ? best.line() : best.line);
        const html = `<b style="color:#a0721e">${best.title}</b><br>${line}`;
        if (this.bubble.innerHTML !== html) this.bubble.innerHTML = html;
        this.bubble.style.display = 'block';
        return;
      }
    }
    this.bubble.style.display = 'none';
  }

  // nearest seat / bed in reach, shown as a clickable prompt above it
  findSeat() {
    const p = this.char.obj.position;
    let best = null, bd = Infinity, kind = null;
    const consider = (k, a, reach, obj, bias = 0) => {
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      if (d < reach && d - bias < bd) { bd = d - bias; best = obj; kind = k; }
    };
    const noDoors = hooks.replay();
    for (const c of this.clues || []) if (!(noDoors && this.doors?.some((d) => d.item === c))) consider('clue', c.anchor, c.reach, c, 0.6);
    for (const n of this.npcs) if (hooks.active ? hooks.canTalk(n.key) : hooks.freeAct(n.key)) consider('npc', n.obj.position, Math.min(n.reach, 2.6), n, 0.3);
    if (!best) for (const s of this.seats) consider('seat', s.anchor, s.reach, s); // clues and people come before seats
    this.near = best; this.nearKind = kind;
    if (!best) { this.btn.style.display = 'none'; return; }
    if (kind === 'clue') this.showBtn(best.anchor.clone().add(new THREE.Vector3(0, 0.7, 0)), best.label + '  (E)');
    else if (kind === 'npc') this.showBtn(best.obj.position.clone().add(new THREE.Vector3(0, best.h * 0.55, 0)), (!hooks.active && hooks.freeAct(best.key)) || T(`💬 交谈：${best.title.split('·').pop().trim()}  (E)`, `💬 Talk: ${best.title.split('·').pop().trim()}  (E)`));
    else this.showBtn(best.anchor.clone().add(new THREE.Vector3(0, 0.75, 0)), LABEL[best.kind] + '  (E)');
  }

  showBtn(world, text) {
    const v = world.clone().project(this.camera);
    if (v.z > 1) { this.btn.style.display = 'none'; return; }
    const r = this.renderer.domElement.getBoundingClientRect();
    this.btn.style.left = `${r.left + (v.x * 0.5 + 0.5) * r.width}px`;
    this.btn.style.top = `${r.top + (-v.y * 0.5 + 0.5) * r.height}px`;
    if (this.btn.textContent !== text) this.btn.textContent = text;
    this.btn.style.display = 'block';
  }

  updatePosed(dt, t, moving) {
    this.storyTick?.(t);
    const o = this.char.obj;
    if (moving && !this.tw && this.posed) this.act(); // any move key gets up
    if (this.tw) {
      const w = this.tw;
      w.t = Math.min(1, w.t + dt / w.dur);
      const e = w.t * w.t * (3 - 2 * w.t);
      o.position.lerpVectors(w.a.pos, w.b.pos, e);
      let d = w.b.ry - w.a.ry; d = Math.atan2(Math.sin(d), Math.cos(d));
      o.rotation.y = w.a.ry + d * e;
      o.rotation.x = w.a.rx + (w.b.rx - w.a.rx) * e;
      if (w.t >= 1) {
        this.tw = null;
        if (w.leave) {
          const v = this.posed?.view; if (v) { this.dist = v.dist; this.pitch = v.pitch; } // back to the walking view
          this.posed = null; o.rotation.x = 0; if (o.children[1]) o.children[1].visible = true;
        }
      }
    }
    this.char.animate(dt, t, 0);
    if (!this.dragging) this.look *= Math.exp(-dt * 0.5);
    this.yaw = o.rotation.y + Math.PI + this.look;
    const seat = this.posed?.seat;
    let head;
    if (seat && seat.kind !== 'sit') {
      const k = Math.min(1, Math.abs(o.rotation.x) / (Math.PI / 2));
      head = o.position.clone().addScaledVector(seat.hd, this.char.height * 0.45 * k).add(new THREE.Vector3(0, this.char.height * 0.8 * (1 - k) + 0.35 * k, 0));
    } else head = o.position.clone().add(new THREE.Vector3(0, this.char.height * 0.8, 0));
    this.updateNpcs(dt, t);
    if (this.posed && !this.tw) this.showBtn(head.clone().add(new THREE.Vector3(0, 0.55, 0)), T('⬆ 站起来  (E)', '⬆ Stand up  (E)'));
    else this.btn.style.display = 'none';
    const sa = this.seatAction();
    if (sa && this.btn.style.display !== 'none') {
      this.btn2.textContent = sa.label + '  (F)';
      this.btn2.style.left = this.btn.style.left;
      this.btn2.style.top = `${parseFloat(this.btn.style.top) - 46}px`;
      this.btn2.style.display = 'block';
    } else this.btn2.style.display = 'none';
    this.follow(dt, t, head);
  }

  // Follow camera: orbit around the focus point (the character's head).
  follow(dt, t, head) {
    // close-up inspection: the story asks the camera to frame a clue
    if (this.focusCam) {
      const f = this.focusCam, k = this.snap ? 1 : 1 - Math.exp(-dt * 5);
      this.camera.position.lerp(f.pos, k);
      this.focusLook = (this.focusLook || head.clone()).lerp(f.look, k);
      this.camera.lookAt(this.focusLook);
      this.snap = false;
      this.room.userData.anim?.(t);
      return;
    }
    this.focusLook = null;
    const offAt = (yaw) => new THREE.Vector3(Math.sin(yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(yaw) * Math.cos(this.pitch)).multiplyScalar(this.dist);
    // sitting on a chair: look from the side (about 70° round) instead of straight behind,
    // on whichever side has more open room — the chair back no longer pushes the camera into the head
    const seated = this.posed && !this.tw?.leave && this.posed.seat.kind === 'sit';
    if (seated && this.posed.side == null) this.posed.side = this.reach(head, offAt(this.yaw + SIDE)) >= this.reach(head, offAt(this.yaw - SIDE)) ? SIDE : -SIDE;
    this.sideYaw = (this.sideYaw || 0) + ((seated ? this.posed.side : 0) - (this.sideYaw || 0)) * (1 - Math.exp(-dt * 4));
    const off = offAt(this.yaw + this.sideYaw);
    const lo = this.reach(head, off);
    const camP = head.clone().addScaledVector(off, Math.max(lo, 0.08));
    if (this.snap) { this.camera.position.copy(camP); this.snap = false; }
    else this.camera.position.lerp(camP, 1 - Math.exp(-dt * 10));
    this.camera.lookAt(head);
    if (this.room.userData.backdrop?.uniforms?.uTime) this.room.userData.backdrop.uniforms.uTime.value = t;
    this.room.userData.anim?.(t);
  }

  // how far out along off (0..1) the camera can sit before it hits a wall, ceiling or blocker
  reach(head, off) {
    // keep the camera inside the room: pull it in along the view ray
    // until it sits in open air (walls, balconies, ceilings).
    // a blocker the head is already inside (a dining table's box reaches the seated diner) is ignored,
    // or every camera spot would fail and the camera would sit on the back of the head
    const blocks = this.camBlock?.filter((bx) => !bx.containsPoint(head));
    const ok = (q) => {
      if (Math.abs(q.x) > this.bounds.x + 0.3 || Math.abs(q.z) > this.bounds.z + 0.3) return false;
      if (q.y < 0.4) return false;
      if (this.shape && (q.x / (this.shape.rx + 0.6)) ** 2 + (q.z / (this.shape.rz + 0.6)) ** 2 > 1) return false;
      if (this.camLimit && !this.camLimit(q)) return false;
      if (blocks) for (const b of blocks) if (b.containsPoint(q)) return false;
      return true;
    };
    // march outward from the head; stop just before the first obstacle
    let lo = 1;
    const N = 24;
    for (let i = 1; i <= N; i++) {
      if (!ok(head.clone().addScaledVector(off, i / N))) {
        let a = (i - 1) / N, b = i / N;
        for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (ok(head.clone().addScaledVector(off, m))) a = m; else b = m; }
        lo = a * 0.95;
        break;
      }
    }
    return lo;
  }
}
