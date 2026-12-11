// Procedural props for the mystery: the body under a sheet, a steaming bath,
// rose petals, an open safe, the Morning Star harp, ledgers, the theatre
// clock, a music stand, photographs, a memorial plaque, a message bottle…
// Each builder returns { group, solid?: [w, d] } (solid = footprint to collide with).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildClue } from './cluemodels.js';

// Tripo models for the clues (assets/models/clue_<name>.glb), scaled so that
// fit = { height | width | depth } in metres, standing on y = 0, centred in x/z.
const loader = new GLTFLoader();
const glb = {};
export async function clueModel(name, fit, rotY = 0) {
  let gl;
  try { gl = await (glb[name] ??= loader.loadAsync(`assets/models/clue_${name}.glb`)); } catch { return null; }
  const o = gl.scene.clone(true);
  o.rotation.y = rotY;
  const wrap = new THREE.Group(); wrap.add(o);
  let b = new THREE.Box3().setFromObject(wrap), sz = b.getSize(new THREE.Vector3());
  const k = fit.height ? fit.height / sz.y : fit.width ? fit.width / sz.x : fit.depth / sz.z;
  o.scale.multiplyScalar(k);
  b = new THREE.Box3().setFromObject(wrap);
  o.position.x -= (b.min.x + b.max.x) / 2; o.position.z -= (b.min.z + b.max.z) / 2; o.position.y -= b.min.y;
  o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return wrap;
}

const cache = {};
const M = (color, o = {}) => (cache[color + JSON.stringify(o)] ??= new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }));
const GOLD = () => M(0xe8b84a, { metalness: 0.85, roughness: 0.25 });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const paperMat = (lines, tint = '#f4ecd8') => new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(256, 320, (x, w, h) => {
  x.fillStyle = tint; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(60,40,30,0.55)'; x.lineWidth = 2;
  for (let i = 0; i < lines; i++) { const y = 34 + i * 22; x.beginPath(); x.moveTo(24, y); x.lineTo(24 + 200 * (0.55 + ((i * 37) % 45) / 100), y); x.stroke(); }
}) });

const B = {
  // the dead man under a white sheet, lying on the bed
  body(o) {  // y = bed top + sheet
    const g = new THREE.Group();
    const sheet = M(0xf2f0ec, { roughness: 0.95 });
    const torso = mesh(new THREE.CapsuleGeometry(0.28, 1.15, 6, 14), sheet); torso.rotation.x = Math.PI / 2; torso.scale.set(1.25, 1, 0.7); g.add(torso);
    const head = mesh(new THREE.SphereGeometry(0.2, 16, 12), sheet, 0, 0.02, -0.95); head.scale.set(1, 0.8, 1); g.add(head);
    const drape = mesh(new THREE.BoxGeometry(1.1, 0.02, 2.2), sheet, 0, -0.12, 0.05); g.add(drape);
    const hand = mesh(new THREE.CapsuleGeometry(0.04, 0.16, 4, 8), M(0xd8b9a0), 0.55, -0.1, -0.1); hand.rotation.z = Math.PI / 2; g.add(hand);
    g.position.y = o.y ?? 1.0;
    return { group: g };
  },
  // sheet-covered body by the orchestra pit, with a chalk outline
  body2() {
    const g = new THREE.Group();
    const chalk = new THREE.Mesh(new THREE.RingGeometry(0.9, 0.95, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
    chalk.rotation.x = -Math.PI / 2; chalk.scale.set(0.7, 1.3, 1); chalk.position.y = 0.012; g.add(chalk);
    const sheet = M(0xf2f0ec, { roughness: 0.95 });
    const torso = mesh(new THREE.CapsuleGeometry(0.26, 1.1, 6, 14), sheet, 0, 0.22, 0); torso.rotation.x = Math.PI / 2; torso.scale.set(1.25, 1, 0.65); g.add(torso);
    const head = mesh(new THREE.SphereGeometry(0.19, 16, 12), sheet, 0, 0.2, -0.92); g.add(head);
    const btn = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 16), GOLD(), 0.5, 0.02, 0.6); g.add(btn);
    return { group: g, solid: [1.0, 2.0] };
  },
  // bathtub full of steaming water
  tub() {
    const g = new THREE.Group();
    const white = M(0xf6f6f4, { roughness: 0.25 });
    g.add(box(1.7, 0.6, 0.85, white, 0, 0.3, 0));
    const water = mesh(new THREE.PlaneGeometry(1.5, 0.65), M(0x9fd8e8, { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 }), 0, 0.58, 0); water.rotation.x = -Math.PI / 2; g.add(water);
    for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 10), GOLD(), s * 0.75, 0.75, -0.3));
    const steamMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false });
    const steam = [];
    for (let i = 0; i < 10; i++) { const sp = new THREE.Sprite(steamMat); sp.userData.ph = i / 10; g.add(sp); steam.push(sp); }
    g.userData.tick = (t) => steam.forEach((sp, i) => { const k = (t * 0.25 + sp.userData.ph) % 1; sp.position.set(Math.sin(i * 2.1 + t) * 0.5, 0.6 + k * 1.8, Math.cos(i * 1.3) * 0.2); sp.scale.setScalar(0.4 + k * 1.2); });
    return { group: g, solid: [1.7, 0.85] };
  },
  petals() {
    const g = new THREE.Group();
    const mat = M(0xc81e3c, { side: THREE.DoubleSide });
    for (let i = 0; i < 14; i++) {
      const p = mesh(new THREE.CircleGeometry(0.06, 6), mat, Math.sin(i * 2.7) * 0.5, 0.015, Math.cos(i * 1.9) * 0.45 + i * 0.03);
      p.rotation.set(-Math.PI / 2, 0, i); g.add(p);
    }
    return { group: g };
  },
  // wall safe with its door hanging open
  safe() {
    const g = new THREE.Group();
    const steel = M(0x3a3e46, { metalness: 0.7, roughness: 0.35 });
    g.add(box(0.7, 0.8, 0.6, steel, 0, 0.4, 0));
    g.add(box(0.56, 0.62, 0.02, M(0x15171b), 0.0, 0.42, 0.301));
    const door = box(0.62, 0.7, 0.05, steel, 0.31, 0.42, 0.6); door.rotation.y = -1.2; door.position.set(0.42, 0.42, 0.55); g.add(door);
    g.add(mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 20), GOLD(), 0.5, 0.45, 0.72));
    g.rotation.y = Math.PI / 2;
    return { group: g, solid: [0.7, 0.7] };
  },
  // the Morning Star harp on a pedestal with a brass plaque
  harp() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.5, 24), M(0x2a1a12, { roughness: 0.4 }), 0, 0.25, 0));
    const gold = GOLD();
    const tube = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), 32, r, 8), gold);
    const h = new THREE.Group();
    h.add(tube([[0, 0], [-0.1, 0.7], [0.0, 1.4], [0.15, 1.8]], 0.045));
    h.add(tube([[0.15, 1.8], [0.5, 1.7], [0.7, 1.3], [0.95, 1.1], [1.05, 1.05]], 0.04));
    h.add(tube([[0, 0], [0.5, 0.42], [1.05, 1.05]], 0.07));
    const neck = new THREE.CatmullRomCurve3([[0.15, 1.8], [0.5, 1.7], [0.7, 1.3], [0.95, 1.1], [1.05, 1.05]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const strMat = M(0xfff0c8, { metalness: 0.6, roughness: 0.3 });
    for (let i = 0; i < 12; i++) {
      const f = (i + 0.5) / 12, top = neck.getPoint(f), bot = new THREE.Vector3(f * 1.05, f * 1.05, 0);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, top.distanceTo(bot), 4), strMat);
      st.position.copy(top).add(bot).multiplyScalar(0.5);
      st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize());
      h.add(st);
    }
    h.position.set(-0.45, 0.5, 0); g.add(h);
    const plaque = mesh(new THREE.PlaneGeometry(0.4, 0.12), new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.3, map: canvasTex(256, 80, (x, w, hh) => { x.fillStyle = '#c9a24a'; x.fillRect(0, 0, w, hh); x.fillStyle = '#3a2410'; x.font = 'bold 26px serif'; x.textAlign = 'center'; x.fillText('MORNING STAR', w / 2, 48); }) }), 0, 0.3, 0.505);
    g.add(plaque);
    return { group: g, solid: [1.0, 1.0] };
  },
  // a ledger lying open (on the bar — y is found by the caller)
  book() {
    const g = new THREE.Group();
    g.add(box(0.36, 0.05, 0.26, M(0x5a2a1a), 0, 0.025, 0));
    const pages = mesh(new THREE.PlaneGeometry(0.34, 0.24), paperMat(8), 0, 0.052, 0); pages.rotation.x = -Math.PI / 2; g.add(pages);
    return { group: g };
  },
  // the logbook on a small lectern
  lectern() {
    const g = new THREE.Group();
    const wood = M(0x6b4423, { roughness: 0.5 });
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.0, 10), wood, 0, 0.5, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.05, 16), wood, 0, 0.025, 0));
    const top = box(0.5, 0.04, 0.38, wood, 0, 1.05, 0); top.rotation.x = -0.4; g.add(top);
    const pages = mesh(new THREE.PlaneGeometry(0.42, 0.3), paperMat(9), 0, 1.08, 0.01); pages.rotation.x = -Math.PI / 2 - 0.4; pages.rotation.order = 'XYZ'; g.add(pages);
    return { group: g, solid: [0.5, 0.5] };
  },
  // a torn logbook lying on the chart table (y found by the caller)
  tornlog() {
    const g = new THREE.Group();
    g.add(box(0.34, 0.05, 0.26, M(0x1c2a44), 0, 0.025, 0));
    const pages = mesh(new THREE.PlaneGeometry(0.32, 0.24), paperMat(6, '#efe6cf'), 0, 0.052, 0); pages.rotation.x = -Math.PI / 2; g.add(pages);
    const stub = box(0.02, 0.01, 0.24, M(0xefe6cf), 0.17, 0.06, 0); g.add(stub);
    return { group: g };
  },
  // tall theatre clock with its face showing 9:00 (it runs fast)
  clock() {
    const g = new THREE.Group();
    const wood = M(0x4a2416, { roughness: 0.45 });
    g.add(box(0.62, 2.2, 0.4, wood, 0, 1.1, 0));
    g.add(box(0.7, 0.12, 0.46, GOLD(), 0, 2.26, 0));
    const face = mesh(new THREE.CircleGeometry(0.24, 32), new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(256, 256, (x, w) => {
      x.fillStyle = '#f6efdc'; x.beginPath(); x.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#2a1a10'; x.font = 'bold 26px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; x.fillText(['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][i - 1], w / 2 + Math.cos(a) * 98, w / 2 + Math.sin(a) * 98); }
      x.strokeStyle = '#2a1a10'; x.lineCap = 'round';
      x.lineWidth = 8; x.beginPath(); x.moveTo(w / 2, w / 2); x.lineTo(w / 2 - 60, w / 2); x.stroke();    // hour → 9
      x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, w / 2); x.lineTo(w / 2, w / 2 - 90); x.stroke();    // minute → 12
    }) }), 0, 1.85, 0.205);
    g.add(face);
    g.add(box(0.3, 0.7, 0.02, M(0x1a0e08, { transparent: true, opacity: 0.6 }), 0, 0.9, 0.205));
    const pend = mesh(new THREE.CircleGeometry(0.08, 20), GOLD(), 0, 0.75, 0.215); g.add(pend);
    g.userData.tick = (t) => { pend.position.x = Math.sin(t * 2.6) * 0.08; };
    return { group: g, solid: [0.7, 0.5] };
  },
  // a music stand with Ian's score
  stand() {
    const g = new THREE.Group();
    const metal = M(0x222222, { metalness: 0.6, roughness: 0.4 });
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), metal, 0, 0.6, 0));
    const sheet = mesh(new THREE.PlaneGeometry(0.5, 0.38), paperMat(10), 0, 1.25, 0.02); sheet.rotation.x = -0.35; g.add(sheet);
    g.add(box(0.52, 0.03, 0.06, metal, 0, 1.06, 0.07));
    return { group: g, solid: [0.4, 0.4] };
  },
  // a small table with photo prints
  photo() {
    const g = new THREE.Group();
    const wood = M(0xf2e8d4, { roughness: 0.4 });
    g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24), wood, 0, 0.72, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 10), GOLD(), 0, 0.36, 0));
    const pic = new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(200, 150, (x, w, h) => {
      x.fillStyle = '#20283a'; x.fillRect(0, 0, w, h); x.fillStyle = '#e9c88a'; x.fillRect(60, 30, 80, 90);
      x.fillStyle = '#3a2a40'; x.beginPath(); x.ellipse(100, 70, 16, 18, 0, 0, Math.PI * 2); x.fill(); x.fillRect(84, 86, 32, 34);
      x.fillStyle = '#fff'; x.font = '14px monospace'; x.fillText('21:10', 8, 142);
    }) });
    for (let i = 0; i < 3; i++) { const p = mesh(new THREE.PlaneGeometry(0.2, 0.15), pic, -0.15 + i * 0.13, 0.745 + i * 0.002, Math.sin(i) * 0.08); p.rotation.set(-Math.PI / 2, 0, i * 0.4 - 0.3); g.add(p); }
    return { group: g, solid: [0.8, 0.8] };
  },
  // the welcome card on a brass easel
  card() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), GOLD(), 0, 0.55, 0));
    const card = mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(256, 180, (x, w, h) => {
      x.fillStyle = '#fbf5e6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a24a'; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#3a2410'; x.font = 'bold 24px serif'; x.textAlign = 'center'; x.fillText('WELCOME ABOARD', w / 2, 70); x.font = 'italic 20px serif'; x.fillText('— V. Grey', w / 2, 120);
    }) }), 0, 1.2, 0.02);
    card.rotation.x = -0.2; g.add(card);
    return { group: g, solid: [0.3, 0.3] };
  },
  // Priya's essential-oil bag on a side table
  oilbag() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 20), M(0x5a3a24), 0, 0.6, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 10), M(0x3a2414), 0, 0.3, 0));
    g.add(box(0.32, 0.18, 0.16, M(0xb0306a, { roughness: 0.7 }), 0, 0.71, 0));
    g.add(box(0.12, 0.004, 0.08, M(0xeeeeee), 0.12, 0.81, 0.02));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), M(0x7a4a18, { transparent: true, opacity: 0.8 }), -0.2 + i * 0.06, 0.68, 0.15));
    return { group: g, solid: [0.7, 0.7] };
  },
  // memorial: brass lifeboat plaque + an old group photo on the pedestal
  plaque() {
    const g = new THREE.Group();
    const plate = mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.3, map: canvasTex(320, 120, (x, w, h) => {
      x.fillStyle = '#b8893a'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a2410'; x.font = 'bold 30px serif'; x.textAlign = 'center';
      x.fillText('MORNING STAR', w / 2, 52); x.font = '22px serif'; x.fillText('LIFEBOAT No.3', w / 2, 92);
    }) }), 0, 0.84, 0.82);
    g.add(plate);
    const frame = box(0.42, 0.32, 0.03, M(0x2a1a10), 0.0, 1.0, 0); frame.rotation.x = -0.25; g.add(frame);
    const pic = mesh(new THREE.PlaneGeometry(0.36, 0.26), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(240, 170, (x, w, h) => {
      x.fillStyle = '#c9b48a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i++) { x.fillStyle = '#5a4630'; x.beginPath(); x.arc(40 + i * 40, 70, 13, 0, Math.PI * 2); x.fill(); x.fillRect(28 + i * 40, 84, 24, 60); }
    }) }), 0, 1.0, 0.017);
    pic.rotation.x = -0.25; g.add(pic);
    return { group: g };
  },
  // the message bottle the mermaid pushed onto the deck
  bottle() {
    const g = new THREE.Group();
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fe0c8, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.7 });
    const b = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.32, 16), glass, 0, 0.09, 0); b.rotation.z = Math.PI / 2; g.add(b);
    const neck = mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.12, 12), glass, 0.21, 0.09, 0); neck.rotation.z = Math.PI / 2; g.add(neck);
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), M(0x8a5a30), 0.29, 0.09, 0).rotateZ(Math.PI / 2));
    const scroll = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12), M(0xf0e2c0), 0, 0.09, 0); scroll.rotation.z = Math.PI / 2; g.add(scroll);
    const wet = mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshStandardMaterial({ color: 0x6a8aa0, roughness: 0.05, transparent: true, opacity: 0.35 }), 0, 0.006, 0); wet.rotation.x = -Math.PI / 2; g.add(wet);
    return { group: g };
  },
  // wet manuscript pages scattered on the floor
  papers() {
    const g = new THREE.Group();
    const mat = paperMat(9, '#e6dcc4');
    for (let i = 0; i < 6; i++) { const p = mesh(new THREE.PlaneGeometry(0.22, 0.3), mat, Math.sin(i * 2.3) * 0.4, 0.012 + i * 0.001, Math.cos(i * 1.7) * 0.3); p.rotation.set(-Math.PI / 2, 0, i * 0.9); g.add(p); }
    return { group: g };
  },
};

export async function buildProp(kind, opts = {}) {
  // the Tripo-model version (with a close-up view); the procedural one if the model is missing
  return (await buildClue(kind, opts)) || (B[kind] || B.papers)(opts);
}

// The close-up for a clue prop: where the camera stands, what it looks at,
// and the suspicious spots — all stored in the prop's local frame as
// g.userData.view = { eye:[x,y,z], at:[x,y,z], marks:[[x,y,z,'label'], ...] }.
export function inspectView(group) {
  const v = group.userData.view;
  if (!v) return null;
  group.updateMatrixWorld(true);
  const w = (a) => new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(group.matrixWorld);
  return { eye: w(v.eye), at: w(v.at), marks: v.marks.map((m) => ({ p: w(m), label: typeof m[3] === 'function' ? m[3]() : m[3] })), items: v.items, focus: v.focus };
}

// pulsing golden sparkle that marks a clue you have not looked at yet
let sparkleTex = null;
export function sparkle() {
  sparkleTex ??= canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.25, 'rgba(255,214,110,0.8)'); g.addColorStop(1, 'rgba(255,200,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.strokeStyle = 'rgba(255,240,190,0.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 4); x.lineTo(32, 60); x.moveTo(4, 32); x.lineTo(60, 32); x.stroke();
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, transparent: true, depthWrite: false, depthTest: false }));
  s.renderOrder = 10;
  return s;
}
