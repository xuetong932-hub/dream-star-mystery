// Clue props built from the Tripo models (assets/models/clue_*.glb), with the
// tell-tale details painted or modelled on top (clock hands, ledger entries,
// the ligature mark, the captain's button…) and a close-up for each:
//   g.userData.view = { eye, at, marks: [[x, y, z, label], ...] }  (local frame)
// The player looks from the prop's +z side unless a view says otherwise.
import * as THREE from 'three';
import { clueModel } from './props.js';
import { T, EN, HAND_FONT } from '../i18n.js';

const cache = {};
const M = (color, o = {}) => (cache[color + JSON.stringify(o)] ??= new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }));
const GOLD = () => M(0xe8b84a, { metalness: 0.85, roughness: 0.25 });
const HAND = HAND_FONT; // KaiTi for Chinese, a handwriting face for English

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// ruled paper background
function paper(x, w, h, tint = '#f6eedb', lines = true) {
  x.fillStyle = tint; x.fillRect(0, 0, w, h);
  if (!lines) return;
  x.strokeStyle = 'rgba(80,110,150,0.25)'; x.lineWidth = 2;
  for (let y = 70; y < h - 20; y += 44) { x.beginPath(); x.moveTo(20, y); x.lineTo(w - 20, y); x.stroke(); }
}

// ray against the model (built at the origin, so local == world here)
const rc = new THREE.Raycaster(); rc.camera = new THREE.PerspectiveCamera();
function hit(model, o, d) {
  model.updateMatrixWorld(true);
  rc.set(new THREE.Vector3(...o), new THREE.Vector3(...d).normalize());
  const h = rc.intersectObject(model, true)[0];
  if (!h) return null;
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
  if (n.dot(rc.ray.direction) > 0) n.negate();
  return { p: h.point, n };
}
let bodyCache = null; // Victor's body (see body())
const topAt = (model, x, z, from = 5) => hit(model, [x, from, z], [0, -1, 0]);
const frontAt = (model, x, y, from = 5) => hit(model, [x, y, from], [0, 0, -1]);
// a flat sheet stuck onto a surface hit, its text "up" pointing along `up`
// With `model` given, the sheet is pushed out along its normal until it clears
// every bump of the model under its footprint (curled pages, frames…).
function sheet(map, w, h, at, up = new THREE.Vector3(0, 0, -1), lift = 0.004, model = null) {
  // unlit, so the writing stays legible under any room lighting
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: 0xd9d2c2, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  const n = at.n.clone(), u = up.clone().addScaledVector(n, -up.dot(n)).normalize(), r = new THREE.Vector3().crossVectors(u, n);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, n));
  let out = 0;
  if (model) {
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const o = at.p.clone().addScaledVector(r, (i / 2) * w * 0.5).addScaledVector(u, (j / 2) * h * 0.5).addScaledVector(n, 2);
      const t = hit(model, V(o), V(n.clone().negate()));
      if (t) out = Math.max(out, t.p.clone().sub(at.p).dot(n));
    }
  }
  m.position.copy(at.p).addScaledVector(n, out + lift);
  return m;
}
// a point on a sheet given as fractions of its canvas (u right, v down), in the prop's frame
function onSheet(sh, u, v, lift = 0.012) {
  const { width: w, height: h } = sh.geometry.parameters;
  sh.updateMatrix();
  return V(new THREE.Vector3((u - 0.5) * w, (0.5 - v) * h, lift).applyMatrix4(sh.matrix));
}
const put = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const box3 = (o) => new THREE.Box3().setFromObject(o);
// Open clue books built by 3D模型/logbook_gen.html, one model per language with the writing
// on the pages: cover 0.47 m wide, pages 0.205 × 0.28 m starting 6 mm from the spine,
// rows of writing at canvas y = 212 + 88 i on an 800 × 1040 page.
const bookModel = (name, width = 0.46) => clueModel(`${name}_${EN ? 'en' : 'zh'}`, { width });
// a point beside written row i (fractional rows allowed) of page `side` (−1 left, +1 right);
// `at` is where across the page (0 = spine, 1 = outer edge). Lines start at the outer edge of a left page
// and run toward the spine, so by default the marker goes where no writing is: past the right page's outer
// edge, or on the spine next to the left page.
function bookRow(m, side, i, at = side > 0 ? 1.02 : -0.03) {
  const b = box3(m), k = (b.max.x - b.min.x) / 0.47;
  const x = side * (0.006 + at * 0.205) * k, z = (-0.14 + (194 + 88 * i) / 1040 * 0.28) * k;
  const t = topAt(m, x, z); return [x, (t ? t.p.y : b.max.y) + 0.004, z];
}
const V = (v) => [v.x, v.y, v.z];

const B = {
  // the theatre's grandfather clock — its hands run 15 minutes ahead
  async clock(o) {
    const m = await clueModel('clock', { height: 2.4 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), H = b.max.y;
    const fy = H * 0.69, face = frontAt(m, 0, fy);
    const R = H * 0.085, z = (face ? face.p.z : b.max.z) + 0.012;
    const dial = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ roughness: 0.5, map: tex(512, 512, (x, w) => {
      const c = w / 2;
      x.fillStyle = '#f7f0dd'; x.beginPath(); x.arc(c, c, c, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#b8893a'; x.lineWidth = 14; x.beginPath(); x.arc(c, c, c - 8, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#2a1a10'; x.font = 'bold 50px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const RN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; x.fillText(RN[i], c + Math.cos(a) * 190, c + Math.sin(a) * 190); }
      for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; x.fillRect(c + Math.cos(a) * 236 - 2, c + Math.sin(a) * 236 - 2, 4, 4); }
    }) }));
    dial.position.set(0, fy, z); g.add(dial);
    const hand = (len, wid, col) => { const p = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.004), M(col, { metalness: 0.5, roughness: 0.35 })); s.position.y = len / 2 - len * 0.12; p.add(s); p.position.set(0, fy, z + 0.006); g.add(p); return p; };
    const hh = hand(R * 0.55, R * 0.09, 0x1a120c), mh = hand(R * 0.82, R * 0.06, 0x1a120c);
    g.add(put(new THREE.Mesh(new THREE.CircleGeometry(R * 0.07, 16), GOLD()), 0, fy, z + 0.012));
    // a fresh fingerprint on the regulator knob behind the pendulum door
    const ky = H * 0.33, kf = frontAt(m, 0, ky), kz = (kf ? kf.p.z : b.max.z) + 0.008;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20), GOLD()); knob.rotation.x = Math.PI / 2; knob.position.set(0.09, ky, kz + 0.01); g.add(knob);
    const print = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), new THREE.MeshBasicMaterial({ transparent: true, map: tex(128, 128, (x) => {
      x.strokeStyle = 'rgba(120,70,40,0.85)'; x.lineWidth = 3;
      for (let r = 8; r < 60; r += 7) { x.beginPath(); x.ellipse(64, 64, r * 0.8, r, 0.3, 0.2, Math.PI * 2 - 0.4); x.stroke(); }
    }) }));
    print.position.set(0.09, ky, kz + 0.026); g.add(print);
    const now = () => ((o.minutes?.() ?? 21 * 60) + 15) % 1440;
    let last = -1;
    g.userData.tick = () => {
      const t = now(); if (t === last) return; last = t;
      mh.rotation.z = -((t % 60) / 60) * Math.PI * 2;
      hh.rotation.z = -(((t / 60) % 12) / 12) * Math.PI * 2;
    };
    g.userData.tick();
    const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    g.userData.view = {
      at: [0, H * 0.5, 0], eye: [0, H * 0.56, 2.7],
      marks: [
        [0, fy, z + 0.02, () => T(`钟面显示 ${fmt(now())}——而你的怀表才 ${fmt((now() + 1425) % 1440)}。这座钟整整快了 15 分钟。`, `The clock face says ${fmt(now())} — but your pocket watch says only ${fmt((now() + 1425) % 1440)}. This clock is a full 15 minutes fast.`)],
        [0.09, ky, kz + 0.04, T('钟摆后面的调节旋钮上，留着一枚新鲜的指纹——有人刚刚拨过它。', 'On the adjusting knob behind the pendulum there is a fresh fingerprint — someone turned it recently.')],
      ],
    };
    return { group: g, solid: [0.7, 0.5] };
  },

  // Victor on his bed: lying on his back, a thin spiral ligature mark on the neck
  // Built once and cloned afterwards (the replay stages the suite twice); fitting the collar patch to
  // the high-poly model is the slow part, so it samples a coarse grid once and smooths it.
  async body() {
    if (bodyCache) { const c = await bodyCache; return c && { group: c.group.clone(true) }; }
    bodyCache = B._body();
    const c = await bodyCache; return c && { group: c.group.clone(true) };
  },
  async _body() {
    const m = await clueModel('body', { height: 1.8 }); if (!m) return null;
    m.rotation.x = -Math.PI / 2; // standing → on his back, head toward -z
    const g = new THREE.Group(); g.add(m);
    let b = box3(m); m.position.y -= b.min.y; m.position.z -= (b.min.z + b.max.z) / 2;
    b = box3(m);
    const L = b.max.z - b.min.z, nz = b.min.z + L * 0.19;
    const top = topAt(m, 0, nz), ny = top ? top.p.y : b.max.y * 0.7;
    // The robe's collar hides the throat, so the collar is opened: a patch that
    // follows the body's surface, bare skin in a V from the throat down to the
    // chest, the robe's edges either side, the ligature and its bruising on it.
    const z0 = b.min.z + L * 0.172, z1 = b.min.z + L * 0.31, hw = 0.13;
    const skin = tex(512, 640, (x, w, h) => {
      const vT = 0.0, cx = w / 2;
      // bare skin
      const grd = x.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#d9a382'); grd.addColorStop(0.5, '#e8b896'); grd.addColorStop(1, '#dfa987');
      x.fillStyle = grd; x.beginPath(); x.moveTo(w * 0.1, vT); x.lineTo(w * 0.9, vT); x.lineTo(w * 0.62, h * 0.62); x.lineTo(cx, h * 0.97); x.lineTo(w * 0.38, h * 0.62); x.closePath(); x.fill();
      // shadow under the jaw
      const sh = x.createLinearGradient(0, 0, 0, h * 0.12); sh.addColorStop(0, 'rgba(90,40,30,0.55)'); sh.addColorStop(1, 'rgba(90,40,30,0)'); x.fillStyle = sh; x.fillRect(0, 0, w, h * 0.12);
      // bruising around the ligature
      x.save(); x.filter = 'blur(10px)'; x.fillStyle = 'rgba(100,20,80,0.9)'; x.beginPath(); x.ellipse(cx, h * 0.3, w * 0.36, h * 0.06, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(150,30,40,0.45)'; x.beginPath(); x.ellipse(cx + w * 0.12, h * 0.31, w * 0.13, h * 0.04, 0.2, 0, Math.PI * 2); x.fill(); x.restore();
      // the ligature: a thin deep groove with the spiral imprint of a wound string
      x.strokeStyle = '#3a0208'; x.lineWidth = 22; x.lineCap = 'round';
      x.beginPath(); x.moveTo(w * 0.14, h * 0.315); x.quadraticCurveTo(cx, h * 0.285, w * 0.86, h * 0.315); x.stroke();
      x.strokeStyle = 'rgba(255,190,180,0.85)'; x.lineWidth = 3;
      for (let i = 0; i <= 40; i++) { const t = i / 40, px = w * (0.14 + 0.72 * t), py = h * (0.315 - 0.06 * t * (1 - t)); x.beginPath(); x.moveTo(px - 5, py - 6); x.lineTo(px + 5, py + 6); x.stroke(); }
      // the robe's edges, turned back: dark red silk with a gold piping
      for (const sgn of [-1, 1]) {
        const ex = (f) => cx + sgn * w * f;
        x.fillStyle = '#7a1420'; x.beginPath(); x.moveTo(ex(0.4), 0); x.lineTo(ex(0.5), 0); x.lineTo(ex(0.5), h); x.lineTo(cx, h); x.lineTo(ex(0.12), h * 0.62); x.closePath(); x.fill();
        x.strokeStyle = '#e3b552'; x.lineWidth = 7; x.beginPath(); x.moveTo(ex(0.4), 0); x.lineTo(ex(0.12), h * 0.62); x.lineTo(cx, h * 0.97); x.stroke();
      }
    });
    const NX = 16, NZ = 20;
    const geo = new THREE.PlaneGeometry(hw * 2, z1 - z0, NX, NZ); geo.rotateX(-Math.PI / 2); // lies flat, +v toward the head
    const pos = geo.attributes.position;
    // one ray per vertex, then the highest of each vertex and its neighbours, so no fold of the robe pokes through
    const raw = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) { const t = topAt(m, pos.getX(i), (z0 + z1) / 2 + pos.getZ(i), 3); raw[i] = t ? t.p.y : -1; }
    for (let i = 0; i < pos.count; i++) {
      const ix = i % (NX + 1), iz = Math.floor(i / (NX + 1));
      let y = -1;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const jx = ix + dx, jz = iz + dz; if (jx < 0 || jx > NX || jz < 0 || jz > NZ) continue;
        y = Math.max(y, raw[jz * (NX + 1) + jx]);
      }
      pos.setXYZ(i, pos.getX(i), (y > 0 ? y : ny) + 0.01, (z0 + z1) / 2 + pos.getZ(i));
    }
    geo.computeVertexNormals();
    const patch = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: skin, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2 }));
    g.add(patch);
    const zl = z0 + (z1 - z0) * 0.3, yAt = (px, pz) => { let y = ny; for (const d of [0, 0.012, -0.012]) { const t = topAt(m, px + d, pz, 3); if (t) y = Math.max(y, t.p.y); } return y + 0.015; }, yl = yAt(-0.03, zl), yb = yAt(0.06, zl + 0.012);
    g.userData.view = {
      at: [0, yl - 0.01, zl + 0.03], eye: [0.05, yl + 0.38, zl + 0.24],
      marks: [[-0.03, yl, zl, T('颈间一道极细、极深的勒痕，边缘带着螺旋形的压纹——不是绳子，是一根金属弦。', 'A very thin, very deep mark around the throat, with a spiral imprint along its edges — not a rope, but a metal string.')], [0.06, yb, zl + 0.012, T('勒痕四周有新鲜的淤血：被勒住的时候，他还活着——药没有要他的命，这根弦才是死因。', 'Fresh bruising all around the mark: he was still alive when it was pulled tight — the drug did not kill him; the string did.')]],
    };
    return { group: g };
  },

  // Arthur below the boxes, a gold button caught between his fingers
  async body2() {
    const m = await clueModel('body2', { depth: 1.8 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m);
    // the outstretched hand = the vertex farthest out in x
    let hand = null, far = 0;
    m.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.x) > far) { far = Math.abs(v.x); hand = v.clone(); } }
    });
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 24), new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.2, color: 0xffd36a, map: tex(128, 128, (x) => {
      x.fillStyle = '#e8b84a'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#7a5214'; x.lineWidth = 6;
      x.beginPath(); x.moveTo(64, 26); x.lineTo(64, 100); x.moveTo(42, 46); x.lineTo(86, 46); x.stroke();
      x.beginPath(); x.arc(64, 82, 22, 0.2, Math.PI - 0.2); x.stroke();
      x.lineWidth = 4; x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.stroke();
    }) }));
    const hx = hand.x - Math.sign(hand.x) * 0.05;
    const ht = topAt(m, hx, hand.z), hy = ht ? ht.p.y : hand.y;
    btn.position.set(hx, hy + 0.006, hand.z); g.add(btn);
    const chalk = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.03, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
    chalk.rotation.x = -Math.PI / 2; chalk.scale.set((b.max.x - b.min.x) / 1.6 + 0.2, 1.15, 1); chalk.position.y = 0.012; g.add(chalk);
    g.userData.view = {
      at: [hx * 0.6, 0.1, hand.z], eye: [hx * 0.6 + Math.sign(hx) * 0.5, 1.2, hand.z + 0.9],
      marks: [[hx, hy + 0.02, hand.z, T('他的指缝里死死夹着一颗金色纽扣——刻着锚和桂冠，是船长制服上的纽扣。', 'Clenched between his fingers is a gold button engraved with an anchor and laurels — a button from a captain\'s uniform.')]],
    };
    return { group: g, solid: [b.max.x - b.min.x, b.max.z - b.min.z] };
  },

  async tub() {
    const m = await clueModel('tub', { depth: 1.7 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), H = b.max.y;
    // tallest point = the faucet
    let tap = null;
    m.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i += 5) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (!tap || v.y > tap.y) tap = v.clone(); } });
    const steamMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false });
    const steam = [];
    for (let i = 0; i < 12; i++) { const sp = new THREE.Sprite(steamMat); sp.userData.ph = i / 12; g.add(sp); steam.push(sp); }
    g.userData.tick = (t) => steam.forEach((sp, i) => { const k = (t * 0.25 + sp.userData.ph) % 1; sp.position.set(Math.cos(i * 1.3) * 0.2, H * 0.8 + k * 1.6, Math.sin(i * 2.1 + t) * 0.6); sp.scale.setScalar(0.35 + k * 1.1); });
    const water = topAt(m, 0, 0);
    g.userData.view = {
      at: [0, H * 0.7, 0], eye: [1.4, H + 0.9, 0.9],
      marks: [
        [tap.x, tap.y, tap.z, T('热水龙头被拧到了最大，一直开着。', 'The hot tap has been turned on full, and left running.')],
        [0, water ? water.p.y + 0.02 : H * 0.8, 0.2, T('浴缸里是滚烫的热水，蒸汽一直漫到床边——房间比外面热了好几度，尸体的体温会降得更慢。', 'The bath is full of scalding water and the steam reaches the bed — the room is several degrees warmer, so the body will cool more slowly.')],
      ],
    };
    return { group: g, solid: [b.max.x - b.min.x, b.max.z - b.min.z] };
  },

  async petals() {
    const m = await clueModel('petals', { width: 0.9 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m);
    g.userData.view = { at: [0, 0, 0], eye: [0, 1.25, 0.85], marks: [[0, b.max.y + 0.01, 0, T('几片新鲜的红玫瑰花瓣——和 SPA 泳池边撒的是同一种。有人从 SPA 直接来过这里。', 'A few fresh red rose petals — the same kind scattered around the spa pool. Someone came here straight from the spa.')]] };
    return { group: g };
  },

  // the open safe; its door hangs open on an empty shelf
  async safe() {
    const m = await clueModel('safe', { height: 0.95 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), H = b.max.y;
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 24), M(0x4a1030, { roughness: 0.9 }));
    const front = frontAt(m, 0, H * 0.45);
    const cz = (front ? front.p.z : b.max.z) - 0.2, cx = b.min.x + (b.max.x - b.min.x) * 0.32;
    // the shelf inside, on the side the open door does not hide
    const shelf = topAt(m, cx, cz, H * 0.6), sy = shelf ? shelf.p.y : H * 0.3;
    cushion.position.set(cx, sy + 0.015, cz); g.add(cushion);
    const dent = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 20), M(0x2a0818)); dent.rotation.x = Math.PI / 2; dent.position.set(cx, sy + 0.032, cz); g.add(dent);
    g.userData.view = {
      at: [0, H * 0.45, 0], eye: [-0.35, H * 0.8, 1.45],
      marks: [
        [cx, sy + 0.05, cz, T('珍珠「美人鱼之泪」的丝绒托垫还在，上面空空如也。', 'The velvet cushion of the "Mermaid\'s Tear" pearl is still here — and empty.')],
        [b.max.x * 0.5, H * 0.55, b.max.z, T('锁芯和门框完好无损，没有一点撬痕——开锁的人知道密码。', 'The lock and the frame are undamaged, not a scratch — whoever opened it knew the code.')],
      ],
    };
    return { group: g, solid: [b.max.x - b.min.x, b.max.z - b.min.z] };
  },

  // the Morning Star harp on a low plinth; from chapter 4 one string is gone
  async harp(o) {
    const m = await clueModel('harp', { height: 1.75 }, Math.PI / 2); if (!m) return null;
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.3, 32), M(0x2a1a12, { roughness: 0.4 })); plinth.position.y = 0.15; g.add(plinth);
    m.position.y += 0.3; g.add(m);
    const b = box3(m), cy = (b.min.y + b.max.y) / 2;
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.12), new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.3, map: tex(512, 140, (x, w, h) => { x.fillStyle = '#c9a24a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7a5a20'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = '#3a2410'; x.font = 'bold 40px serif'; x.textAlign = 'center'; x.fillText('MORNING STAR', w / 2, 62); x.font = '28px serif'; x.fillText(T('晨星号乐师遗物 · 维克多珍藏', 'Musician\'s relic · Coll. V. Grey'), w / 2, 108); }) }));
    plaque.position.set(0, 0.17, 0.6); plaque.rotation.x = -0.15; g.add(plaque);
    const cut = o.id === 'string';
    const sx = (b.min.x + b.max.x) / 2 + (b.max.x - b.min.x) * 0.1, sy = cy + 0.05, sz = (b.min.z + b.max.z) / 2;
    if (cut) {
      // the cut ends of the missing G string, curled at the neck and the soundboard
      const curl = (y, dir) => { const c = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.002, 6, 16, Math.PI * 1.4), M(0xfff0c8, { metalness: 0.8, roughness: 0.2 })); c.position.set(sx, y, sz); c.rotation.z = dir; g.add(c); };
      const y0 = cy - 0.32, y1 = cy + 0.4;
      curl(y1, 0.4); curl(y0, 3.5);
      // where the string should be: a glowing dashed ghost of it
      const gm = new THREE.MeshBasicMaterial({ color: 0xff7a50, transparent: true, opacity: 0.8, depthTest: false });
      for (let y = y0; y < y1 - 0.02; y += 0.06) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.035, 6), gm); d.position.set(sx, y + 0.0175, sz + 0.01); d.renderOrder = 5; g.add(d); }
    }
    g.userData.view = {
      at: [0, cy - 0.15, 0], eye: [0.1, cy + 0.1, 3.1],
      marks: cut
        ? [[sx, sy, sz, T('第三十二根——G 弦——不见了。上下两端的断口整整齐齐，是用工具拆下来的，而不是断的。', 'The thirty-second string — the G string — is gone. Both ends are cut clean: it was taken off with a tool, not snapped.')], [0, 0.18, 0.62, T('铭牌：「晨星号乐师遗物 · 船东维克多珍藏」。', 'The plaque: "Relic of the Morning Star’s musician · From the collection of shipowner Victor".')]]
        : [[sx, sy, sz, T('四十七根琴弦，一根不少，擦得一尘不染——有人一直很爱护它。', 'Forty-seven strings, not one missing, polished spotless — someone has always loved it dearly.')], [0, 0.18, 0.62, T('铭牌：「晨星号乐师遗物 · 船东维克多珍藏」。', 'The plaque: "Relic of the Morning Star’s musician · From the collection of shipowner Victor".')]],
    };
    return { group: g, solid: [1.1, 1.1] };
  },

  // Zhe's ledger, open on the bar (writing on its pages: clue_barledger_zh / _en)
  async book(o = {}) {
    const m = await bookModel(o.tampered ? 'barledger_t' : 'barledger'); // _t: the gap filled in by the bartender if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m);
    g.userData.view = {
      at: [0, b.max.y, 0], eye: [0, b.max.y + 0.55, 0.42],
      marks: [
        [...bookRow(m, -1, 4), T('左页最后一笔记在 20:40……', 'The last entry on the left page is at 20:40…')],
        o.tampered ? [...bookRow(m, 1, 0), T('……右页从 20:47 接着记了三笔。那三行是你补写的，墨水偏蓝，和别的行不太一样。', '…the right page carries on at 20:47 with three entries. You wrote those three lines yourself; the ink is a little bluer than the rest.')] :
        [...bookRow(m, 1, 0), T('……右页第一笔就是 21:00。中间整整二十分钟一杯酒也没卖出去——可那时卡洛斯正在弹琴，酒廊里坐满了人。', '…and the first entry on the right page is 21:00. Twenty whole minutes without a single drink sold — yet Carlos was playing and the lounge was packed.')],
      ],
    };
    return { group: g };
  },

  // the bridge logbook on its lectern: the written book (clue_shiplog_zh / _en) lies on the
  // lectern's sloping top, over the blank book that is part of the lectern model
  async lectern() {
    const m = await clueModel('lectern', { height: 1.2 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), W = b.max.x - b.min.x, D = b.max.z - b.min.z;
    const bk = await bookModel('shiplog', W * 0.8);
    const marks = [[3, '「20:52 进入漩涡海峡，按规程切断主电路，转备用电源。20:53:30 恢复供电。」', '"20:52 Entered Whirlpool Strait; main circuit cut to backup power per regulations. 20:53:30 Power restored."'],
      [5, '真正的断电时间是 20:52——比大家记得的「九点整」早了八分钟。', 'The real blackout was at 20:52 — eight minutes earlier than the "nine o\'clock" everyone remembers.']];
    const L = topAt(m, -W * 0.2, 0.02), R = topAt(m, W * 0.2, 0.02);
    if (bk && L && R) {
      const pts = marks.map(([i]) => new THREE.Vector3(...bookRow(bk, -1, i)));   // in the book's own frame
      // lay it on the slope: tilt to the surface normal, then lift it just clear of anything under it
      const hp = (x, z) => { const t = topAt(m, x, z); return t ? t.p.clone() : null; };
      const lb = hp(-W * 0.2, -0.06), lf = hp(-W * 0.2, 0.1), rb = hp(W * 0.2, -0.06), rf = hp(W * 0.2, 0.1);
      const n = (lb && lf && rb && rf) ? lf.clone().add(rf).sub(lb).sub(rb).cross(rb.clone().add(rf).sub(lb).sub(lf)).normalize() : L.n.clone().add(R.n).normalize(); // plane through four hits
      if (n.y < 0) n.negate();
      const c = L.p.clone().add(R.p).multiplyScalar(0.5);
      let lift = 0;
      for (const fx of [-0.36, -0.2, 0, 0.2, 0.36]) for (const fz of [-0.3, -0.12, 0.05, 0.2, 0.3]) {
        const t = topAt(m, fx * W, c.z + fz * D); if (t) lift = Math.max(lift, t.p.clone().sub(c).dot(n));
      }
      bk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      bk.position.copy(c).addScaledVector(n, lift + 0.003);
      g.add(bk); bk.updateMatrix();
      marks.forEach((mk, j) => { mk.p = pts[j].applyMatrix4(bk.matrix); });
    }
    g.userData.view = {
      at: [0, b.max.y - 0.08, 0], eye: [0, b.max.y + 0.6, 0.95],
      marks: marks.map(([, zh, en], j) => [...(marks[j].p ? marks[j].p.toArray() : [-W * 0.2, b.max.y, 0]), T(zh, en)]),
    };
    return { group: g, solid: [0.6, 0.5] };
  },

  // Ian's score on a music stand: the start time has been changed
  async stand() {
    const m = await clueModel('stand', { height: 1.35 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), sy = b.max.y - (b.max.y - b.min.y) * 0.16;
    const f = frontAt(m, 0, sy);
    const score = tex(512, 400, (x, w, h) => {
      // no paper of its own: only the ink, so it reads as written on the open book's pages
      x.fillStyle = '#1a0e06'; x.font = `bold 36px ${HAND}`; x.fillText(T('《晨星挽歌》风笛独奏', 'Lament for the Morning Star'), 24, 46);
      x.font = `28px ${HAND}`; x.fillText(T('开演：', 'Start:'), 24, 92);
      x.fillText('21:00', 110, 92); x.strokeStyle = '#2a1a10'; x.lineWidth = 6; x.beginPath(); x.moveTo(104, 84); x.lineTo(186, 84); x.moveTo(104, 76); x.lineTo(186, 90); x.stroke();
      x.fillStyle = '#9a1010'; x.font = `bold 30px ${HAND}`; x.fillText('20:45', 200, 92);
      x.strokeStyle = '#2a1a10'; x.lineWidth = 1.5;
      for (let s = 0; s < 4; s++) for (let l = 0; l < 5; l++) { const y = 130 + s * 64 + l * 9; x.beginPath(); x.moveTo(24, y); x.lineTo(w - 24, y); x.stroke(); }
      for (let i = 0; i < 40; i++) { x.fillStyle = '#2a1a10'; x.beginPath(); x.ellipse(40 + (i % 10) * 46, 134 + Math.floor(i / 10) * 64 + ((i * 7) % 5) * 4.5, 6, 4.5, -0.3, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#2a1a10'; x.font = `italic 24px ${HAND}`; x.fillText('—— I. MacLeod', w - 200, h - 18);
    });
    const at = f || { p: new THREE.Vector3(0, sy, b.max.z), n: new THREE.Vector3(0, 0, 1) };
    const W = b.max.x - b.min.x;
    const txt = [T('开演时间「21:00」被涂掉，改成了「20:45」。', 'The start time "21:00" has been crossed out and changed to "20:45".'),
      T('改动的笔迹，和右下角伊恩的签名一模一样——是他自己改的。', 'The correction is in exactly the same hand as Ian\'s signature at the bottom right — he changed it himself.')];
    // the written score book (3D模型/logbook_gen.html ?book=score) laid open on the stand's sloping desk,
    // so the writing is on its pages (not a sheet floating over them)
    const bk = await bookModel('score', W * 0.7);
    let marks;
    // the stand's own open book: four downward hits on it give the plane of its pages
    const D = b.max.z - b.min.z, cz = (b.min.z + b.max.z) / 2;
    const hp = (x, z) => { const t = topAt(m, x, z); return t && t.p.y > b.max.y - (b.max.y - b.min.y) * 0.45 ? t.p.clone() : null; };
    const lb = hp(-W * 0.2, cz - D * 0.12), lf = hp(-W * 0.2, cz + D * 0.12), rb = hp(W * 0.2, cz - D * 0.12), rf = hp(W * 0.2, cz + D * 0.12);
    if (bk && lb && lf && rb && rf) {
      const pts = [new THREE.Vector3(...bookRow(bk, -1, 0)), new THREE.Vector3(...bookRow(bk, 1, 5))]; // page margins, in the book's own frame
      const n = lf.clone().add(rf).sub(lb).sub(rb).cross(rb.clone().add(rf).sub(lb).sub(lf)).normalize();
      if (n.y < 0) n.negate();
      const c = lb.clone().add(lf).add(rb).add(rf).multiplyScalar(0.25);
      // slide it down the slope so it covers the middle of the stand's pages
      const down = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize();
      c.addScaledVector(down, W * 0.13);
      // lift it just clear of the highest point of the stand's book under it
      let lift = 0;
      for (const fx of [-0.3, -0.15, 0, 0.15, 0.3]) for (const fz of [-0.15, -0.07, 0, 0.07, 0.15]) {
        const t = hp(fx * W, c.z + fz * D); if (t) lift = Math.max(lift, t.sub(c).dot(n));
      }
      bk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      bk.position.copy(c).addScaledVector(n, lift + 0.002);
      g.add(bk); bk.updateMatrix();
      marks = pts.map((p, j) => [...p.applyMatrix4(bk.matrix).toArray(), txt[j]]);
    } else {
      const sh = sheet(score, W * 0.62, W * 0.48, at, new THREE.Vector3(0, 1, 0), 0.006, m); g.add(sh);
      marks = [[...onSheet(sh, 0.4, 0.21), txt[0]], [...onSheet(sh, 0.84, 0.94), txt[1]]];
    }
    g.userData.view = { at: [0, sy, 0], eye: [0, sy + 0.15, 0.95], marks };
    return { group: g, solid: [0.5, 0.5] };
  },

  // Hamid's photo in a silver frame on a side table
  async photo() {
    const m = await clueModel('photo', { height: 0.34 }); if (!m) return null;
    const g = new THREE.Group();
    const wood = M(0xf2e8d4, { roughness: 0.4 });
    g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 28), wood), 0, 0.72, 0));
    g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 10), GOLD()), 0, 0.36, 0));
    m.position.y += 0.74; g.add(m);
    const b = box3(m), fy = (b.min.y + b.max.y) / 2 + 0.01, f = frontAt(m, 0, fy);
    // the photo (Dola AI, assets/textures/hamid_photo.jpg, mirrored so the watch is on his RIGHT wrist);
    // the 21:10 date imprint is printed here so it is always legible. If the picture is missing, the old
    // hand-drawn version (480 × 600 units) is drawn instead.
    const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'assets/textures/hamid_photo.jpg'; });
    const pic = tex(960, 1200, (x, w, h) => {
      if (img) {
        x.drawImage(img, 0, 0, w, h);
        x.font = 'bold 64px "Courier New", monospace'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
        x.shadowColor = 'rgba(255,120,20,0.85)'; x.shadowBlur = 14; x.fillStyle = '#ff9a2a';
        x.fillText('21:10', w - 110, h - 110); x.shadowBlur = 0;
        return;
      }
      x.scale(w / 480, h / 600);
      // night shot of the owner's suite window, from the dining terrace
      const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#141c3c'); sky.addColorStop(1, '#2c3360'); x.fillStyle = sky; x.fillRect(0, 0, w, h);
      x.fillStyle = '#4a4f68'; x.fillRect(0, 0, w, 40); x.fillRect(0, h - 90, w, 90);
      x.fillStyle = '#ffd98a'; x.fillRect(70, 70, 340, 420); // lit window
      x.fillStyle = '#8a6a3a'; x.fillRect(236, 70, 8, 420); x.fillRect(70, 250, 340, 8);
      x.fillStyle = '#b8343c'; x.beginPath(); x.moveTo(150, 490); x.quadraticCurveTo(160, 270, 240, 262); x.quadraticCurveTo(320, 270, 330, 490); x.fill(); // red robe
      x.fillStyle = '#e0a882'; x.beginPath(); x.ellipse(240, 200, 46, 56, 0, 0, Math.PI * 2); x.fill(); // head
      x.fillStyle = '#3a2418'; x.beginPath(); x.ellipse(240, 162, 48, 24, 0, Math.PI, 0); x.fill(); // hair
      // his RIGHT arm (viewer's left) raised to the curtain, a gold watch on the wrist
      x.strokeStyle = '#b8343c'; x.lineWidth = 34; x.lineCap = 'round'; x.beginPath(); x.moveTo(178, 300); x.lineTo(118, 200); x.stroke();
      x.fillStyle = '#e0a882'; x.beginPath(); x.arc(110, 180, 18, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffd040'; x.fillRect(102, 196, 30, 16); x.strokeStyle = '#7a5214'; x.lineWidth = 3; x.strokeRect(102, 196, 30, 16);
      x.strokeStyle = '#b8343c'; x.lineWidth = 30; x.beginPath(); x.moveTo(302, 300); x.lineTo(318, 420); x.stroke(); // left arm, bare wrist
      x.fillStyle = '#e0a882'; x.beginPath(); x.arc(320, 432, 15, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffb030'; x.font = 'bold 36px monospace'; x.fillText('21:10', w - 136, h - 30);
    });
    // face the viewer squarely, centred in the frame (the frame's carving skews the hit normal)
    const at = { p: new THREE.Vector3(0, fy, f ? f.p.z : b.max.z), n: new THREE.Vector3(0, 0, 1) };
    const pw = (b.max.x - b.min.x) * 0.5;
    const sh = sheet(pic, pw, pw * 1.25, at, new THREE.Vector3(0, 1, 0), 0.004, m); g.add(sh);
    g.userData.view = {
      at: [0, fy, 0], eye: [0, fy + 0.08, 0.6],
      marks: [
        [...(img ? onSheet(sh, 0.785, 0.89) : onSheet(sh, 410 / 480, 558 / 600)), T('照片右下角的时间：21:10。', 'The time in the corner of the photo: 21:10.')],
        [...(img ? onSheet(sh, 0.387, 0.361) : onSheet(sh, 117 / 480, 204 / 600)), T('窗边穿睡袍的人，把手表戴在右手——可维克多一向把表戴在左手。', 'The figure at the window in a dressing gown wears his watch on his right wrist — but Victor always wore his on the left.')],
      ],
    };
    return { group: g, solid: [0.8, 0.8] };
  },

  // the welcome card on a brass easel
  async card() {
    const m = await clueModel('card', { height: 1.45 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), cy = b.max.y - (b.max.y - b.min.y) * 0.3, f = frontAt(m, 0, cy);
    const W = (b.max.x - b.min.x) * 0.82;
    const t = tex(640, 440, (x, w, h) => {
      x.fillStyle = '#fbf5e6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a24a'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28);
      x.fillStyle = '#3a2410'; x.textAlign = 'center'; x.font = 'bold 44px serif'; x.fillText(T('欢迎登上梦幻号', 'Welcome Aboard'), w / 2, 110);
      x.font = `${EN ? 27 : 32}px ${HAND}`; x.fillText(T('愿晨星号的荣光，在这艘船上延续。', 'May the Morning Star\'s glory live on.'), w / 2, 200);
      x.font = `italic 36px ${HAND}`; x.fillText(T('—— 维克多 · 格雷', '— Victor Grey'), w / 2 + 60, 320);
      x.strokeStyle = 'rgba(90,40,20,0.85)'; x.lineWidth = 4; x.beginPath(); x.moveTo(250, 352); x.bezierCurveTo(330, 300, 420, 360, 560, 292); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(252, 356); x.bezierCurveTo(332, 304, 422, 364, 560, 297); x.stroke();
    });
    const at = f || { p: new THREE.Vector3(0, cy, b.max.z), n: new THREE.Vector3(0, 0, 1) };
    const sh = sheet(t, W, W * 0.69, at, new THREE.Vector3(0, 1, 0), 0.006, m); g.add(sh);
    g.userData.view = {
      at: [0, cy - 0.05, 0], eye: [0, cy + 0.05, 1.75],
      marks: [
        [...onSheet(sh, 0.5, 200 / 440), T('「欢迎登上梦幻号。愿晨星号的荣光，在这艘船上延续。——维克多·格雷」', '"Welcome aboard the Dream Star. May the glory of the Morning Star live on in this ship. — Victor Grey"')],
        [...onSheet(sh, 420 / 640, 330 / 440), T('署名旁边，有人用指甲在卡纸上狠狠划了一道深痕。', 'Beside the signature, someone has gouged a deep line into the card with a fingernail.')],
      ],
    };
    return { group: g, solid: [0.4, 0.4] };
  },

  // Priya's spa pouch on a side table. It opens: everything inside flies out and lines up in
  // the air, and you look at each thing in turn — the crew master keycard at the bottom is the clue.
  // (view.items: the pieces, hidden inside the pouch until it opens; see inspectBag in game.js)
  async oilbag() {
    const m = await clueModel('oilbag', { width: 0.36 }); if (!m) return null;
    const g = new THREE.Group();
    g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 24), M(0x5a3a24)), 0, 0.6, 0));
    g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 10), M(0x3a2414)), 0, 0.3, 0));
    m.position.y += 0.62; g.add(m);
    const top = new THREE.Box3().setFromObject(m).max.y;   // the real top, handle included
    const label = (w, h, draw) => new THREE.MeshStandardMaterial({ roughness: 0.5, map: tex(w, h, draw) });
    // 1 · a bottle of lavender oil
    const oil = new THREE.Group();
    oil.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 18), new THREE.MeshStandardMaterial({ color: 0x8a4a12, roughness: 0.15, transparent: true, opacity: 0.88 })));
    oil.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.032, 18, 1, true), label(128, 64, (x, w, h) => { x.fillStyle = '#efe6f6'; x.fillRect(0, 0, w, h); x.fillStyle = '#6a4a9a'; x.font = 'bold 20px serif'; x.fillText('LAVENDER', 10, 38); })), 0, -0.005, 0));
    oil.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.022, 12), M(0x222222, { roughness: 0.4 })), 0, 0.046, 0));
    oil.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), M(0x1a1a1a, { roughness: 0.6 })), 0, 0.062, 0));
    // 2 · a rolled spa towel
    const towel = new THREE.Group();
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 20), label(256, 64, (x, w, h) => { x.fillStyle = '#fbf8f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#c9a46a'; x.fillRect(0, 10, w, 6); x.fillRect(0, 48, w, 6); }));
    roll.rotation.z = Math.PI / 2; towel.add(roll);
    // 3 · a jasmine hairpin
    const pin = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.11, 8), M(0xc9a03a, { metalness: 0.7, roughness: 0.3 }));
    stick.rotation.z = Math.PI / 2.6; stick.position.set(-0.03, -0.022, -0.004); pin.add(stick);   // the flower is the pin's centre, facing you
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; const pt = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 6), M(0xfffdf4, { roughness: 0.5 })); pt.scale.set(0.75, 1.5, 0.4); pt.position.set(Math.cos(a) * 0.014, Math.sin(a) * 0.014, 0); pt.rotation.z = a - Math.PI / 2; pin.add(pt); }
    pin.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), M(0xf2c84a)), 0, 0, 0.004));
    // 4 · the spa's price card with oil recipes
    const menu = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.002), label(160, 224, (x, w, h) => {
      x.fillStyle = '#f7f1e3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b08a4a'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#5a3a1a'; x.font = 'bold 20px serif'; x.fillText('DREAM SPA', 22, 40); x.font = '14px serif';
      ['Lavender  ·  60′', 'Jasmine  ·  90′', 'Sandalwood  ·  45′', 'Rose  ·  60′'].forEach((t, i) => x.fillText(t, 18, 80 + i * 30));
    }));
    // 5 · the crew master keycard (the clue)
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.054, 0.002), label(256, 160, (x, w, h) => {
      x.fillStyle = '#f2f4f8'; x.fillRect(0, 0, w, h); x.fillStyle = '#1c3a70'; x.fillRect(0, 0, w, 40); x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('DREAM · CREW MASTER', 12, 28);
      x.fillStyle = '#222'; x.fillRect(0, 96, w, 30); x.strokeStyle = '#ccc'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(30 + i * 22, 94); x.lineTo(40 + i * 22, 128); x.stroke(); }
    }));
    const items = [
      [oil, T('薰衣草精油', 'Lavender oil'), T('一小瓶薰衣草精油，SPA 按摩时用的。瓶子还是满的。', 'A small bottle of lavender oil for spa massages. It is still full.')],
      [towel, T('卷好的小毛巾', 'A rolled towel'), T('SPA 统一配发的小毛巾，卷得整整齐齐，带着淡淡的檀香味。', 'One of the spa\'s hand towels, neatly rolled, with a faint smell of sandalwood.')],
      [pin, T('茉莉花发簪', 'A jasmine hairpin'), T('一枚别着白色茉莉花的金发簪——普莉娅总戴着它。', 'A gold hairpin with white jasmine flowers — Priya always wears it.')],
      [menu, T('SPA 价目卡', 'The spa price card'), T('SPA 的价目卡，背面写着几种精油的调配比例。', 'The spa\'s price card, with blending ratios for a few oils on the back.')],
      [card, T('万能房卡', 'A master keycard'), T('精油包最底下压着一张船员用的万能房卡——磁条上有新鲜的刮痕，今晚刚刚用过。', 'At the very bottom of the pouch is a crew master keycard — the magnetic strip has fresh scratches. It was used tonight.'), true],
    ].map(([obj, name, label, key], i) => {
      obj.visible = false; obj.position.set(0, top - 0.2, 0); g.add(obj);
      const k = i - 2;
      return { obj, name, label, key: !!key, slot: [k * 0.11, top + 0.17 + (k === 0 ? 0.025 : 0), 0.16 - Math.abs(k) * 0.03], home: [0, top - 0.2, 0] };
    });
    g.userData.view = {
      at: [0, top + 0.1, 0.1], eye: [0, top + 0.34, 1.0],
      focus: [0, top + 0.36, 0.45],   // where a picked item floats up to, turning, for a close look
      marks: [], items,
    };
    return { group: g, solid: [0.72, 0.72] };
  },

  // memorial: the room's marble pedestal (same Tripo model, 0.85 m) gets the
  // lifeboat's engraved brass plate and an old group photo. The prop sits on
  // its top (onTop), so here the pedestal spans y = -0.85 … 0.
  async plaque(o = {}) {
    const m = await clueModel('plaque', { height: 0.85 }); if (!m) return null;
    const g = new THREE.Group();
    const b = box3(m), H = b.max.y, py = H * 0.55, f = frontAt(m, 0, py);
    const W = (b.max.x - b.min.x) * 0.5;
    const plate = tex(512, 300, (x, w, h) => {
      x.fillStyle = '#b8893a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6a4a14'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#3a2410'; x.textAlign = 'center'; x.font = 'bold 54px serif'; x.fillText('MORNING STAR', w / 2, 92);
      x.font = '38px serif'; x.fillText('LIFEBOAT No.3', w / 2, 150); x.font = '30px serif'; x.fillText('2006 · 47 SOULS', w / 2, 206); x.fillText(T('晨星号 · 永志不忘', 'NEVER FORGOTTEN'), w / 2, 256);
    });
    const at = { p: new THREE.Vector3(0, py, f ? f.p.z : b.max.z), n: new THREE.Vector3(0, 0, 1) };
    const sh = sheet(plate, W, W * 0.59, at, new THREE.Vector3(0, 1, 0), 0.006, m);
    sh.position.y -= H; g.add(sh);
    // the framed group photo standing on top: the memorial photo (LibTV, assets/textures/memorial_photo.jpg)
    // with the names written in the white border. Once the killer has taken it (tampered), the frame is
    // empty: only the backing board, with an unfaded patch where the photo stood.
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.03), M(0x2a1a10)); frame.position.set(0, 0.19, -0.02); frame.rotation.x = -0.18; g.add(frame);
    const img = o.tampered ? null : await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'assets/textures/memorial_photo.jpg'; });
    const who = EN ? 'Zhe · Priya · Carlos · Ian · Hamid  (from left)' : '阿哲 · 普丽娅 · 卡洛斯 · 伊恩 · 哈米德（左起）';
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.3), new THREE.MeshBasicMaterial({ color: 0xe8e0d0, map: tex(600, 500, (x, w, h) => {
      if (o.tampered) {   // the empty frame
        x.fillStyle = '#2e2218'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#4a3a2a'; x.fillRect(16, 16, w - 32, h - 32);                                   // the brighter, unfaded patch
        x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3; x.strokeRect(16, 16, w - 32, h - 32);
        x.fillStyle = 'rgba(200,180,140,0.18)'; for (let i = 0; i < 4; i++) x.fillRect([20, w - 44][i % 2], [20, h - 44][i >> 1], 24, 24);   // corner marks of the photo mounts
        return;
      }
      x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h);
      if (img) { x.filter = 'sepia(0.35) contrast(0.95)'; x.drawImage(img, 16, 16, w - 32, (w - 32) * 0.75); x.filter = 'none'; }
      x.fillStyle = 'rgba(120,90,40,0.12)'; x.fillRect(0, 0, w, h);                                       // yellowed
      x.fillStyle = '#3a2a18'; x.textAlign = 'center'; x.font = `bold 24px ${HAND}`;
      x.fillText(who, w / 2, h - 40); x.font = `20px ${HAND}`; x.fillText(T('晨星号悼念会', 'Morning Star memorial'), w / 2, h - 12);
    }) }));
    photo.position.set(0, 0.19, -0.004); photo.rotation.x = -0.18; g.add(photo);
    g.userData.view = {
      at: [0, -0.12, 0], eye: [0, 0.08, 1.3],
      marks: [
        [...onSheet(sh, 0.94, 0.5), T('基座上嵌着晨星号 3 号救生艇的铜铭牌——当年释放装置「意外失灵」的那艘。', 'Set into the pedestal is the brass plate of the Morning Star\'s lifeboat No. 3 — the one whose release gear "failed by accident".')],
        o.tampered ? [0.2, 0.355, -0.04, T('相框空了，背板上只留下一块没褪色的长方形——照片已经被你拿走了。', 'The frame is empty; only an unfaded rectangle is left on the backing board — you have taken the photo.')]
            : [0.2, 0.355, -0.04, T('沉船后第一年的悼念会合影，五个人手里各拿一枝白百合：阿哲、普丽娅、卡洛斯、少年伊恩，和中年的哈米德。', 'The first memorial after the wreck: five people, each holding a white lily — Zhe, Priya, Carlos, the boy Ian, and a middle-aged Hamid.')],
      ],
    };
    return { group: g };
  },

  // the mermaid's bottle on the wet deck, its letter unrolled beside it
  async bottle() {
    const m = await clueModel('bottle', { width: 0.45 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const wet = new THREE.Mesh(new THREE.CircleGeometry(0.7, 28), new THREE.MeshStandardMaterial({ color: 0x6a8aa0, roughness: 0.05, transparent: true, opacity: 0.35 })); wet.rotation.x = -Math.PI / 2; wet.position.y = 0.006; g.add(wet);
    const letter = tex(480, 600, (x, w, h) => {
      paper(x, w, h, '#efe2c0', false); x.fillStyle = '#2a1a10'; x.font = `bold 34px ${HAND}`; x.fillText(T('计划', 'The Plan'), 30, 60);
      x.font = `${EN ? 27 : 30}px ${HAND}`; if (EN) { x.fillText('One. Victor —', 30, 140); x.fillText('   90 seconds of dark.', 30, 190); x.fillText('Two. Edward —', 30, 270); x.fillText('   glacier waters:', 30, 320); x.fillText('   a confession on tape,', 30, 370); x.fillText('   or a fall.', 30, 420); } else { x.fillText('一，维克多——', 30, 140); x.fillText('　　断电九十秒。', 30, 190); x.fillText('二，爱德华——', 30, 270); x.fillText('　　冰川海域，录下供词；', 30, 320); x.fillText('　　不说，就「意外落水」。', 30, 370); }
      x.font = `italic 34px ${HAND}`; x.fillText('Z · P · C · I · H', 140, 520);
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.4), new THREE.MeshBasicMaterial({ map: letter, color: 0xe6dcc8 }));
    pl.rotation.set(-Math.PI / 2, 0, 0.12); pl.position.set(0.05, 0.012, 0.34); g.add(pl);
    g.userData.view = {
      at: [0.04, 0.02, 0.24], eye: [0.05, 0.66, 0.66],
      marks: [
        [...onSheet(pl, 0.93, 0.35), T('瓶里是一张没寄出去的计划书：「一，维克多——断电九十秒。二，爱德华——冰川海域，录下他的供词；不说，就让他『意外落水』。」', 'Inside is a plan that was never sent: "One, Victor — ninety seconds of darkness. Two, Edward — the glacier waters: get his confession on tape; if he won\'t talk, an \'accidental fall\'."')],
        [...onSheet(pl, 0.93, 0.86), T('落款是五个缩写：Z、P、C、I、H。', 'It is signed with five initials: Z, P, C, I, H.')],
      ],
    };
    return { group: g };
  },

  // Arthur's soaked manuscript, scattered by the pit
  async papers() {
    const m = await clueModel('papers', { width: 0.9 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), t = topAt(m, 0, 0);
    const pg = tex(480, 620, (x, w, h) => {
      paper(x, w, h, '#e8dec4'); x.fillStyle = 'rgba(60,80,110,0.25)'; x.beginPath(); x.ellipse(330, 420, 160, 120, 0.4, 0, Math.PI * 2); x.fill(); // water stain
      x.fillStyle = '#1c2a44'; x.font = 'bold 26px serif'; x.fillText(T('海神保险公司 · 理赔调查', 'NEPTUNE INSURANCE · Claims'), 24, 46);
      x.font = `28px ${HAND}`; (EN ? ['Investigator: Arthur Baker', 'Re: Morning Star sinking', '…lifeboat release gear', 'deliberately locked…', 'False witness at hearing:'] : ['调查员：亚瑟·贝克', '案由：晨星号沉没理赔', '……救生艇释放装置被', '人为锁死……', '听证会上的伪证者：']).forEach((s, i) => x.fillText(s, 24, 106 + i * 44));
      x.fillStyle = '#8a1010'; x.font = `bold 30px ${HAND}`; x.fillText(T('时任二副，爱德华。', '2nd officer, EDWARD.'), 24, 348);
    });
    const at = t || { p: new THREE.Vector3(0, b.max.y, 0), n: new THREE.Vector3(0, 1, 0) };
    at.n.set(0, 1, 0);
    const top = sheet(pg, 0.3, 0.39, at, new THREE.Vector3(0, 0, -1), 0.01, m); top.rotateZ(0.15); g.add(top);
    g.userData.view = {
      at: [0, at.p.y, 0], eye: [0, at.p.y + 0.8, 0.5],
      marks: [
        [...onSheet(top, 0.92, 40 / 620), T('抬头：海神保险公司 · 理赔调查——亚瑟根本不是作家，而是保险公司的调查员。', 'The letterhead: Neptune Insurance · Claims Investigation — Arthur was no writer at all, but an insurance investigator.')],
        [...onSheet(top, 0.92, 340 / 620), T('最后一行：「晨星号听证会上的伪证者：时任二副，爱德华。」下面新补了一句：「格雷死了，旧案压不住了。今晚找爱德华谈——要么作证，要么到港报警。」', 'The last line: "The false witness at the Morning Star hearing: the then second officer, Edward." Below, freshly added: "Grey is dead — the old case can\'t stay buried. See Edward tonight: testify, or the police when we dock."')],
      ],
    };
    return { group: g };
  },

  // the logbook on the chart table, one page torn out (clue_tornbook_zh / _en: the left page is
  // gone, leaving a ragged stub along the spine with half a line on it)
  async tornlog(o = {}) {
    const m = await bookModel(o.tampered ? 'tornbook_t' : 'tornbook', 0.42); // _t: the captain's rewritten page if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m);
    g.userData.view = {
      at: [0, b.max.y, 0], eye: [0, b.max.y + 0.45, 0.32],
      marks: o.tampered ? [
        [...bookRow(m, -1, 1, -0.03), T('这一页写着「0:10 例行巡视甲板」——是你补写后粘回去的。', 'This page says "0:10 Routine deck patrol" — you wrote it and pasted it back in.')],
        [...bookRow(m, -1, 3, -0.03), T('纸色比别的页新一点，不仔细看看不出来。', 'The paper is a shade newer than the rest; you would have to look closely to notice.')],
      ] : [
        [...bookRow(m, -1, 0.5, 0.24), T('暴风雨那晚的一页被整齐地撕掉了，只剩一道毛边。', 'The page for the night of the storm has been torn out neatly; only a ragged edge is left.')],
        [...bookRow(m, -1, 3.5, 0.24), T('毛边上还留着半行字：「0:10 船长离开驾驶台巡——」', 'Half a line is left on the edge: "0:10 Captain leaves the bri—"')],
      ],
    };
    return { group: g };
  },

  // Victor's late-night tray on the bedside table: chowder half eaten, an empty wine glass
  async tray() {
    const m = await clueModel('tray', { width: 0.52 }); if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), W = b.max.x - b.min.x, D = b.max.z - b.min.z, top = b.max.y;
    // the order slip tucked under the tray's back corner, beside the wine glass (at the front it hid
    // behind the clue text panel at the bottom of the screen)
    const slip = tex(360, 240, (x, w, h) => { paper(x, w, h, '#fbf7ec', false); x.fillStyle = '#2a2a2a'; x.font = 'bold 30px sans-serif'; x.fillText(T('梦幻号 · 客房送餐', 'Room Service'), 22, 46);
      x.font = `28px ${HAND}`; x.fillText(T('20:30  船东套房', '20:30 Owner\'s Suite'), 22, 102); x.fillText(T('海鲜浓汤 ×1', 'Seafood chowder ×1'), 22, 148); x.fillText(T('主厨：马可', 'Chef: Marco'), 22, 194); });
    const SX = W * 0.4, SZ = D * 0.06;
    const floor = topAt(m, SX, SZ);                                                   // lying on the tray, right of the glass
    const at = { p: new THREE.Vector3(SX, (floor ? floor.p.y : b.min.y + 0.02) + 0.001, SZ), n: new THREE.Vector3(0, 1, 0) };
    const sh = sheet(slip, 0.15, 0.1, at, new THREE.Vector3(0, 0, -1), 0.002); sh.rotateZ(0.55); g.add(sh);
    // a ring of white powder at the bottom of the wine glass
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.008, 0.02, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(W * 0.28, b.min.y + 0.02, -D * 0.22); g.add(ring);
    g.userData.view = {
      at: [0, top * 0.45, 0], eye: [0, top + 0.5, 0.48],
      marks: [
        [-W * 0.1, top * 0.6, 0, T('海鲜浓汤只喝了一半，勺子还搁在碗里。', 'The seafood chowder is only half eaten; the spoon is still resting in the bowl.')],
        [W * 0.28, top * 0.7, -D * 0.22, T('红酒杯已经空了，杯底残留着一圈白色细粉，闻起来微微发苦。', 'The wine glass is empty, with a ring of fine white powder at the bottom that smells faintly bitter.')],
        [SX + 0.05, at.p.y + 0.01, SZ + 0.03, T('送餐单：「20:30 船东套房 · 海鲜浓汤 · 主厨马可」。', 'The order slip: "20:30 Owner\'s Suite · Seafood chowder · Head chef Marco".')],
      ],
    };
    return { group: g };
  },

  // the galley's sample fridge: a portion of every dish is kept for 48 hours
  async samplecab() {
    const m = await clueModel('sample', { height: 2.05 }); if (!m) return null; // as tall as the kitchen's big fridge
    const g = new THREE.Group(); g.add(m);
    const b = box3(m), H = b.max.y - b.min.y, W = b.max.x - b.min.x;
    const lab = tex(420, 260, (x, w, h) => { paper(x, w, h, '#fffdf4', false); x.strokeStyle = '#2a6f99'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#1c2a44'; x.font = 'bold 34px sans-serif'; x.fillText(T('留样 · 48 小时', 'SAMPLE · 48 h'), 24, 56); x.font = `30px ${HAND}`;
      x.fillText('12/02  20:30', 24, 112); x.fillText(T('海鲜浓汤（船东套房）', 'Chowder (Owner\'s Suite)'), 24, 160);
      x.fillStyle = '#2f9e4a'; x.fillRect(24, 190, 150, 34); x.fillStyle = '#ffffff'; x.font = 'bold 24px sans-serif'; x.fillText(T('试纸：阴性', 'TEST: NEG.'), 34, 216); });
    // a sticker on the glass door, in front of everything inside
    const f = { p: new THREE.Vector3(0, b.min.y + H * 0.6, b.max.z), n: new THREE.Vector3(0, 0, 1) };
    const sh = sheet(lab, W * 0.55, W * 0.34, f, new THREE.Vector3(0, 1, 0), 0.008); g.add(sh);
    g.userData.view = {
      at: [0, b.min.y + H * 0.6, 0], eye: [0, b.min.y + H * 0.64, b.max.z + 1.15],
      marks: [
        [...onSheet(sh, 0.45, 0.5), T('标签：「12/02 20:30 · 海鲜浓汤（船东套房）」——就是维克多那晚的夜宵。', 'The label: "12/02 20:30 · Seafood chowder (Owner\'s Suite)" — Victor\'s late supper that night.')],
        [...onSheet(sh, 0.25, 0.8), T('验毒试纸是阴性。汤离开厨房的时候是干净的——药，下在了别的东西里。', 'The poison test strip is negative. The soup was clean when it left the kitchen — the drug was in something else.')],
      ],
    };
    return { group: g, solid: [W, b.max.z - b.min.z] };
  },

  // the room-service log lying open on the low counter beside the pan shelf
  // (writing on its pages: clue_logbook_zh / _en)
  async deliverybook(o = {}) {
    const m = await bookModel(o.tampered ? 'logbook_t' : 'logbook'); // _t: the name scratched out if (!m) return null;
    const g = new THREE.Group(); g.add(m);
    const b = box3(m);
    g.userData.view = {
      at: [0, b.max.y, 0], eye: [0, b.max.y + 0.55, 0.42],
      marks: [
        [...bookRow(m, 1, 0), T('「20:42 船东套房夜宵 · 海鲜浓汤 ×1」——下单十二分钟后才有人来取。', '"20:42 Owner\'s Suite late supper · Seafood chowder ×1" — collected twelve minutes after it was ordered.')],
        o.tampered ? [...bookRow(m, 1, 2), T('取餐人那一栏被涂黑了，旁边写着「服务生 林」——是你改的。', 'The "collected by" name is blacked out, with "waiter Lin" written beside it — your doing.')] :
        [...bookRow(m, 1, 2), T('取餐人签名：阿哲。旁边还注着「另配红酒一杯，酒廊出」——托盘是调酒师亲手端走的。', 'Signed for by: Zhe. Next to it: "plus one glass of red wine, from the lounge" — the bartender carried the tray himself.')],
      ],
    };
    return { group: g };
  },

  // a crumpled letter stuffed under a cloth on the prep island
  async letter() {
    const g = new THREE.Group();
    const t = tex(480, 600, (x, w, h) => { paper(x, w, h, '#f7f2e4', false); x.fillStyle = '#2a1a10';
      x.font = 'bold 30px serif'; x.fillText(T('致 主厨 马可：', 'To Marco, head chef:'), 30, 70); x.font = `28px ${HAND}`;
      (EN ? ['When the voyage ends,', 'you and your miserable', 'menu can get off my', 'ship.', '                 — V. G.'] : ['首航结束后，', '你和你寒酸的菜单', '都可以下船了。', '', '                 —— V. G.']).forEach((s, i) => x.fillText(s, 40, 150 + i * 56));
      x.strokeStyle = 'rgba(80,60,30,0.25)'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(Math.random() * w, 0); x.lineTo(Math.random() * w, h); x.stroke(); } });
    const geo = new THREE.PlaneGeometry(0.26, 0.32, 16, 20); const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const px = pos.getX(i), py = pos.getY(i); pos.setZ(i, 0.012 * Math.sin(px * 61 + py * 23) * Math.cos(py * 47) + 0.02 * (Math.abs(px) / 0.13) ** 2); }
    geo.computeVertexNormals();
    const p = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, color: 0xd9d2c2, side: THREE.DoubleSide }));
    p.rotation.x = -Math.PI / 2; p.position.y = 0.012; g.add(p);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), M(0xe8e2d4, { roughness: 0.95 })); cloth.position.set(0.12, 0.02, -0.14); cloth.rotation.y = 0.4; g.add(cloth);
    g.userData.view = {
      at: [0, 0.02, 0], eye: [0, 0.5, 0.3],
      marks: [
        [-0.02, 0.03, -0.06, T('「致 主厨 马可：首航结束后，你和你寒酸的菜单都可以下船了。」', '"To Marco, head chef: when the maiden voyage is over, you and your miserable menu can get off my ship."')],
        [0.06, 0.03, 0.09, T('落款「V. G.」——维克多·格雷。信被揉成一团藏在抹布下面：马可有动机。', 'Signed "V. G." — Victor Grey. The letter was screwed up and hidden under a cloth: Marco had a motive.')],
      ],
    };
    return { group: g };
  },
};

export async function buildClue(kind, opts = {}) {
  const f = B[kind];
  if (!f) return null;
  try { return await f(opts); } catch (e) { console.warn('[clue]', kind, e); return null; }
}
