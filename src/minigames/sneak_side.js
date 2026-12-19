// 潜行回忆 · 横版（2.5D 侧视）。一条长长的船舱走道，你只能左右走：
//  • A/D 移动，按住 Shift 蹲下慢走（安静、矮家具后面别人看不到你），E 躲进布草车 / 门洞。
//  • 目击者有视野锥（手电光、烛光、手机光）和听觉范围（地上的圈）；你正常走路会发出脚步声，
//    走进他们的听觉范围，他们会转身过来查看。
//  • 被看清（头上的「？」满了）→ 对方喊一声追过来。躲好、让他跟丢 = 不算；被他走到跟前 = 被看到一次。
// 场景、人物全部用本游戏自己的游轮房间贴图和 3D 模型；工作人员没有模型，用深色剪影。
// sneak.js 负责选关、开场卡片、结算；这里只管一局的画面和规则，结束时调用 ctx.finish(g, timeUp)。
import * as THREE from 'three';
import { loadCharacter, ZHE, ADULT, ELLA, PRIYA, HAMID } from '../character.js';
import { roomModel, place } from '../rooms_lux.js';
import { T } from '../i18n.js';
import { play, synth } from '../sfx.js';
import { ctx as foley, tone, noise as fnoise } from './foley.js';

// the little ones (Ama, Nafi…): big head, short legs; arms ride with the body
const CHILD = {
  hip: 0.36, spine: 0.44, chest: 0.54, neck: 0.64, head: 0.68,
  noArms: true, shoulder: 0.62, elbow: 0.5, hand: 0.4, armX: 0.17, armBand: [0, 0],
  legX: 0.06, knee: 0.19, ankle: 0.04, legTop: 0.34, legMaxX: 0.13, stride: 0.8,
  cz: 0.0,
};
const RIGS = { ZHE, ADULT, ELLA, PRIYA, HAMID, CHILD };
const BODY = {   // file, height, rig
  zhe: ['zhe_adult', 1.8, 'ZHE'],
  priya: ['npc_saree', 1.65, 'PRIYA'],
  hamid: ['npc_elder', 1.74, 'HAMID'],
  npc_africa: ['npc_africa', 1.12, 'CHILD'],
  captain: ['npc_captain', 1.82, 'ADULT'],
  npc_kimono: ['npc_kimono', 1.15, 'CHILD'],
  npc_egypt: ['npc_egypt', 1.18, 'CHILD'],
  npc_piper: ['npc_piper', 1.95, 'ADULT'],
  npc_business: ['npc_business', 1.8, 'ADULT'],
  npc_wine: ['npc_wine', 1.7, 'ELLA'],
};
const A = 'assets/minigame/sneak/';
const WALK = 2.1, CREEP = 0.95, CHASE = 2.55, LANE_W = 0.55, LANE_P = 0, BEHIND = -0.75, WALL_Z = -1.9;

// characters are cached between runs (each needs its own instance: key#n)
const bodies = new Map();
function body(key, n, sil, hh) {
  const k = `${key}#${n}${sil ? 's' : ''}${hh || ''}`;
  if (!bodies.has(k)) {
    const [file, h0, rig] = BODY[key], h = hh || h0;
    bodies.set(k, loadCharacter(`assets/models/${file}.glb`, h, RIGS[rig]).then((c) => {
      c.obj.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        if (sil && o.isSkinnedMesh) o.material = new THREE.MeshStandardMaterial({ color: 0x161925, roughness: 0.8, metalness: 0.1 });
      });
      return c;
    }).catch((e) => { console.warn('[sneak] body', key, e); return null; }));
  }
  return bodies.get(k);
}
const tex = new Map();
function texture(src, rx = 1, ry = 1) {
  const k = `${src}|${rx}|${ry}`;
  if (!tex.has(k)) {
    const t = new THREE.TextureLoader().load(src);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
    tex.set(k, t);
  }
  return tex.get(k);
}
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });

// a crouch on top of the walk cycle: thighs forward, knees bent, hips down so the feet stay on the floor
const _ax = new THREE.Vector3();
function crouchPose(c, k) {
  if (k < 0.002) return;
  const B = c.b, R = c.rig, h = c.height;
  const th = (R.hip - R.knee) * h, sh = (R.knee - R.ankle) * h, a = 1.0 * k, b = 1.75 * k;
  for (const s of [1, -1]) {
    const L = B.leg[s], lr = R.legRest?.[s];
    L.up.rotation.x -= a;
    if (lr && lr[1]) _ax.set(Math.cos(lr[1]), 0, Math.sin(lr[1])); else _ax.set(1, 0, 0);
    L.kn.rotateOnAxis(_ax, b); L.an.rotateOnAxis(_ax, a - b);
  }
  B.hips.position.y -= th * (1 - Math.cos(a)) + sh * (1 - Math.cos(b - a));
  if (B.skirt) { B.skirt.rotation.x -= a; B.skirtKn.rotation.x += b; }
  B.spine.rotation.x += 0.45 * k; B.head.rotation.x -= 0.35 * k;
}

// ---------- props (all on the corridor; x = centre) ----------
// kind: low (crouch behind it to hide) · tall (stand behind it to hide) · in (E: climb in) · alcove (E: step into the doorway)
const PROP = {
  cart: { w: 1.3, h: 1.05, kind: 'in', label: T('布草车', 'linen cart') },
  pillar: { w: 0.75, h: 3.2, kind: 'tall' },
  sofa: { w: 2.1, h: 0.85, kind: 'low' },
  palm: { w: 1.0, h: 1.9, kind: 'tall' },
  alcove: { w: 1.3, h: 2.4, kind: 'alcove', label: T('门洞', 'doorway') },
  plant: { w: 1.0, h: 1.8, kind: 'tall' },              // model: birdparadise / moneytree / palm
  pedestal: { w: 0.9, h: 1.05, kind: 'low' },           // the marble pedestal (clue_plaque)
  cabinet: { w: 1.1, h: 2.1, kind: 'tall' },             // a glass display cabinet (drawn in code)
  table: { w: 1.9, h: 0.95, kind: 'in', label: T('桌布下面', 'under the tablecloth') },   // a banquet table: crouch behind it, or E to get under the cloth
  fountain: { w: 2.8, h: 2.3, kind: 'tall' },
  seats: { w: 2.3, h: 1.0, kind: 'low' },                // a row of theatre seats
  clock: { w: 0.9, h: 2.3, kind: 'tall' },               // the theatre's grandfather clock
};

// the places this level lets you hide in with E, for the help text: 布草车、门洞…
export function hideLabels(S) {
  const seen = [];
  for (const p of S.props) { const d = { ...PROP[p.k], ...p }; if ((d.kind === 'in' || d.kind === 'alcove') && !seen.includes(d.label)) seen.push(d.label); }
  return seen.join(T('、', ' / '));
}

export function startSide(root, L, id, ctx) {
  const S = L.side, len = S.len, DIR = Math.sign(S.goal[0] - S.start) || 1;   // which way the goal lies
  root.innerHTML = `<div class="bar"><span class="tt">${L.icon} ${L.title}</span><span class="sp"></span>
      ${ctx.practice ? `<span class="chip prac">${T('练习', 'Practice')}</span>` : ''}
      ${S.stamina ? `<span class="chip sta" data-sta title="${T('体力', 'Stamina')}">${T('🫁 体力', '🫁 Breath')} <b><i></i></b></span>` : ''}<span class="chip" data-t></span><span class="chip" data-seen></span>${ctx.free ? `<button data-x title="${T('返回（Esc）', 'Back (Esc)')}">✕</button>` : ''}</div>
    <div class="sv"><canvas class="main"></canvas><div class="vig"></div><div class="bolt"></div><div class="marks"></div><div class="load">${T('正在走进那一晚……', 'Stepping into that night…')}</div></div>
    <div class="help">${T(`A / D 或 ← / → 移动 · 按住 Shift 蹲下慢走：更安静，矮家具后面别人看不到你 · E 躲进${hideLabels(S)} · 被发现后赶快躲好，让对方跟丢` + (S.swipe ? (S.goalClock ? ' · 到大钟前按住 E 拨快十五分钟（会咔哒响）' : ' · 到门口按住 E 刷卡') : '') + (S.wait ? ` · 到拍照位站定，等到 ${S.waitAt}` : '') + (S.storm ? ' · 窗外一闪就要打闪电了：闪电亮的时候，谁都看得很远' : '') + (S.stamina ? ' · 上了年纪：走一段要歇一歇，站着不动就能回气' : ''),
      `A / D or ← / → to move · hold Shift to crouch: quieter, and low furniture hides you · E to hide (${hideLabels(S)}) · if someone spots you, hide quickly and let them lose you` + (S.swipe ? (S.goalClock ? ' · at the clock, hold E to set it fifteen minutes fast (it clicks)' : ' · at the door, hold E to swipe the card') : '') + (S.wait ? ` · at your spot, stand still until ${S.waitAt}` : '') + (S.storm ? ' · a flicker in the windows means lightning is coming: while it flashes, everyone sees far' : '') + (S.stamina ? ' · he is old: after a while he must rest — stand still to get your breath back' : ''))}</div>`;
  root.querySelector('[data-x]')?.addEventListener('click', () => ctx.back());
  const bolt = root.querySelector('.bolt'), wrap = root.querySelector('.sv'), cv = root.querySelector('canvas.main'), marks = root.querySelector('.marks'), vig = root.querySelector('.vig');

  // ---------- renderer & scene ----------
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const dark = !!L.dark, AMB = S.amb ?? (dark ? 0.8 : 1.15);
  scene.background = new THREE.Color(0x05060c);
  scene.fog = new THREE.FogExp2(0x05060c, dark ? 0.045 : 0.03);
  const cam = new THREE.PerspectiveCamera(30, 2, 0.1, 80);
  const fit = () => {
    const w = Math.min(1200, innerWidth * 0.96), h = Math.min(innerHeight * 0.74, w * 0.5);
    wrap.style.width = `${w}px`; wrap.style.height = `${h}px`;
    renderer.setSize(w, h, false); cv.style.width = `${w}px`; cv.style.height = `${h}px`;
    cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  fit(); addEventListener('resize', fit);

  // light: a blackout — a little moonlight, the emergency glow of the goal door, the witnesses' own lights
  const amb = new THREE.HemisphereLight(dark ? 0x5a6a9a : 0xb8a8a0, 0x1a1220, AMB); scene.add(amb);
  const moon = new THREE.DirectionalLight(0x8aa6e0, 0.7); moon.position.set(-4, 6, 8); scene.add(moon);
  const self = new THREE.PointLight(0x9fb4ff, 1.2, 3.2, 2); scene.add(self);   // just enough to see yourself
  const boltLight = new THREE.DirectionalLight(0xdfe8ff, 0); boltLight.position.set(-3, 5, 6); scene.add(boltLight);   // lightning

  // floor (the corridor carpet from the top-down art), back wall (mahogany wainscot + dark wallpaper), ceiling
  const X0 = -6, XL = len + 12;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(XL, 8), M(0xffffff, { map: texture(A + (S.floor || L.floor), XL / 9, 8 / 5.6), roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(X0 + XL / 2, 0, 1); floor.receiveShadow = true; scene.add(floor);
  const wains = new THREE.Mesh(new THREE.PlaneGeometry(XL, 1.05), M(0xffffff, { map: texture(A + 'wall.jpg', XL / 1.4, 1), roughness: 0.55 }));
  wains.position.set(X0 + XL / 2, 0.525, WALL_Z); wains.receiveShadow = true; scene.add(wains);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(XL, 2.3), M(S.paper ?? 0x40345a, { roughness: 0.9 }));
  paper.position.set(X0 + XL / 2, 1.05 + 1.15, WALL_Z); paper.receiveShadow = true; scene.add(paper);
  const gold = M(0xc9a14a, { metalness: 0.8, roughness: 0.3 });
  for (const y of [1.06, 3.1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(XL, 0.05, 0.05), gold); t.position.set(X0 + XL / 2, y, WALL_Z + 0.03); scene.add(t); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(XL, 8), M(0x0c0a12)); ceil.rotation.x = Math.PI / 2; ceil.position.set(X0 + XL / 2, 3.3, 1); scene.add(ceil);
  for (const x of [X0 + 0.01, X0 + XL - 0.01]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.3), M(0x0a0910)); e.position.set(x, 1.65, 1); e.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(e); }

  // portholes with moonlight, and the wall sconces (dark until the power comes back)
  const moonGlass = M(0x9fc0ff, { emissive: 0x7c9ee8, emissiveIntensity: 0.9 });
  for (let x = 2.5; x < len; x += 6.5) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(0.32, 32), moonGlass); p.position.set(x, 1.95, WALL_Z + 0.02); scene.add(p);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 10, 32), gold); r.position.copy(p.position); scene.add(r);
  }
  const sconceMat = M(0xffe2a0, { emissive: 0xffc768, emissiveIntensity: 0 }), sconces = [];
  for (let x = 5.75; x < len; x += 6.5) {
    if (S.window && Math.abs(x - S.goal[0]) < 1.6) continue;   // not on the big window
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), sconceMat); s.position.set(x, 2.25, WALL_Z + 0.16); scene.add(s);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.2, 10), gold); b.position.set(x, 2.1, WALL_Z + 0.1); scene.add(b);
    sconces.push(s);
    if (!dark && sconces.length % 2) { const l = new THREE.PointLight(0xffc98a, 5, 7, 2); l.position.set(x, 2.1, WALL_Z + 0.6); scene.add(l); }
  }

  // foreground: dark drapes / pillars right in front of the camera drift past
  const fgMat = new THREE.MeshBasicMaterial({ color: 0x020205 });
  for (let x = 9; x < len + 4; x += 11) {
    if (Math.abs(x - S.goal[0]) < 3 || Math.abs(x - S.start) < 3) continue;   // never over the start or the goal
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6, 0.3), fgMat); f.position.set(x, 2, 4.2); scene.add(f);
  }

  // ---------- level props ----------
  const covers = [], spots = [];
  const loads = [];
  const addModel = (name, opt, after) => loads.push(roomModel(name).then((src) => { if (!src) return; const o = place(src, opt); o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); scene.add(o); after?.(o); }));
  for (const p of S.props) {
    const d = { ...PROP[p.k], ...p };
    if (d.kind !== 'alcove') covers.push(d);
    if (d.kind === 'in' || d.kind === 'alcove') spots.push(d);
    if (p.k === 'pillar') {
      const g = new THREE.Group();
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.0, 20), M(0x3a2d26, { roughness: 0.5 }));
      sh.position.y = 1.65; g.add(sh);
      for (const y of [0.08, 3.22]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.75), gold); c.position.y = y; g.add(c); }
      g.position.set(p.x, 0, -0.1); g.traverse((m) => { m.castShadow = m.receiveShadow = true; }); scene.add(g);
    } else if (p.k === 'cart') {
      const g = new THREE.Group(), wood = M(0x5a3a22), cloth = M(0xe8e2d6, { roughness: 1 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.7), wood); base.position.y = 0.2; g.add(base);
      for (const [x, z] of [[-0.6, -0.33], [0.6, -0.33], [-0.6, 0.33], [0.6, 0.33]]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9), gold); post.position.set(x, 0.62, z); g.add(post); const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 14), M(0x111111)); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.09, z); g.add(wh); }
      const bag = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.66), cloth); bag.position.y = 0.62; g.add(bag);
      const heap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10), cloth); heap.scale.set(1.3, 0.35, 0.7); heap.position.set(0.1, 1.05, 0); g.add(heap);
      g.position.set(p.x, 0, -0.75); g.traverse((m) => { m.castShadow = m.receiveShadow = true; }); scene.add(g);
    } else if (p.k === 'sofa') addModel('sofa', { height: 0.85, x: p.x, z: -0.05, rotY: 0 });
    else if (p.k === 'palm') addModel('palm', { height: 1.9, x: p.x, z: -0.2 });
    else if (p.k === 'plant') addModel(p.model || 'birdparadise', { height: d.h, x: p.x, z: -0.2 });
    else if (p.k === 'table') {
      addModel('banquettable', { width: 1.9, x: p.x, z: -0.75 });
      addModel('diningchair', { height: 1.1, x: p.x - 1.25, z: -0.75, rotY: Math.PI / 2 });
      addModel('diningchair', { height: 1.1, x: p.x + 1.25, z: -0.75, rotY: -Math.PI / 2 });
    }
    else if (p.k === 'seats') for (const dx of [-0.75, 0, 0.75]) addModel('seat', { height: 1.0, x: p.x + dx, z: -0.1 });
    else if (p.k === 'clock') addModel('clue_clock', { height: d.h, x: p.x, z: -0.3 });
    else if (p.k === 'fountain') addModel('fountain', { height: d.h, x: p.x, z: -0.5 });
    else if (p.k === 'pedestal') addModel('clue_plaque', { height: d.h, x: p.x, z: -0.1 });
    else if (p.k === 'cabinet') {
      const g = new THREE.Group(), wood = M(0x4a2e1c, { roughness: 0.45 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.5, 0.5), wood); body.position.y = 0.25; g.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.5), wood); top.position.y = 2.06; g.add(top);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.5, 0.46), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25 })); glass.position.y = 1.27; g.add(glass);
      for (const sx of [-0.5, 0.5]) for (const sz of [-0.22, 0.22]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.55, 0.04), gold); f.position.set(sx, 1.27, sz); g.add(f); }
      for (const [y, c] of [[0.75, 0xe8c9a0], [1.25, 0x9ad0c8], [1.7, 0xf0b0c8]]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 0.42), gold); sh.position.y = y - 0.08; g.add(sh); for (let i = -1; i <= 1; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 12), M(c, { roughness: 0.2 })); b.position.set(i * 0.28, y + 0.03, 0); g.add(b); } }
      g.position.set(p.x, 0, -0.15); g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); scene.add(g);
    }
    else if (p.k === 'alcove') {
      const rec = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.45, 0.05), M(0x07060a)); rec.position.set(p.x, 1.225, WALL_Z + 0.01); scene.add(rec);
      for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.35), gold); j.position.set(p.x + s * 0.71, 1.25, WALL_Z + 0.15); scene.add(j); }
      if (S.alcoveDoor === 'curtain') for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.4, 0.08), M(0x7a1420, { roughness: 0.85 })); c.position.set(p.x + s * 0.42, 1.2, WALL_Z + 0.3); scene.add(c); }
      else addModel(S.alcoveDoor || 'door_suite', { height: 2.3, x: p.x, z: WALL_Z - 0.55 });
    }
  }
  for (const x of S.chandeliers || []) {
    addModel('chandelier', { height: 1.1, x, y: 2.15, z: -0.2 });
    const l = new THREE.PointLight(0xffe2a8, 7, 8, 2); l.position.set(x, 2.3, 0.3); scene.add(l);
  }
  if (S.backdrop) {   // the stage: red curtains along the back wall, a gold valance, the boards in front
    const [a, b] = S.backdrop, red = M(0x6e1018, { roughness: 0.85 });
    for (let x = a; x < b; x += 0.5) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.9, 0.12), red); c.position.set(x + 0.25, 1.75, WALL_Z + 0.1 + (Math.round(x * 2) % 2) * 0.06); scene.add(c); }
    const val = new THREE.Mesh(new THREE.BoxGeometry(b - a + 0.3, 0.35, 0.2), gold); val.position.set((a + b) / 2, 3.05, WALL_Z + 0.25); scene.add(val);
    const boards = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.35, 1.0), M(0x3a2416, { roughness: 0.6 })); boards.position.set((a + b) / 2, 0.175, WALL_Z + 0.6); boards.receiveShadow = true; scene.add(boards);
  }
  if (S.stairs) {   // up to the boxes: wooden steps climbing to the right, a dim lamp at the top
    const wood = M(0x4a2c1a, { roughness: 0.6 }), x0 = S.goal[0] - 0.3;
    for (let i = 0; i < 9; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2 * (i + 1), 1.1), wood); st.position.set(x0 + i * 0.34, 0.1 * (i + 1), -1.2); st.castShadow = st.receiveShadow = true; scene.add(st); }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 0.05), gold); rail.position.set(x0 + 1.4, 1.55, -0.62); rail.rotation.z = Math.atan2(1.8, 3.06); scene.add(rail);
    const lamp = new THREE.PointLight(0xffc070, 2.5, 5, 2); lamp.position.set(x0 + 2.6, 2.6, -1.0); scene.add(lamp);
  }
  if (S.window) {   // the big window: across the dark gap, the owner's suite window glowing
    const wx = S.goal[0], fr = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.9, 0.08), gold); fr.position.set(wx, 1.75, WALL_Z + 0.02); scene.add(fr);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.7), new THREE.MeshBasicMaterial({ color: 0x0c1428 })); sky.position.set(wx, 1.75, WALL_Z + 0.07); scene.add(sky);
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.48), new THREE.MeshBasicMaterial({ color: 0xffd27a })); lit.position.set(wx + 0.35, 1.8, WALL_Z + 0.08); scene.add(lit);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.3, 0.1), M(0x6a1420, { roughness: 0.8 })); c.position.set(wx + s * 1.3, 1.7, WALL_Z + 0.12); scene.add(c); }
  }
  // the start (the lounge back door) and the goal (the owner's door, left on the latch: a warm line of light)
  if (S.startDoor !== false) addModel(S.startDoor || 'door_lounge', { height: 2.5, x: S.start - 0.2 * DIR, z: WALL_Z - 0.05 });
  if (S.goalClock) addModel('clue_clock', { height: 2.4, x: S.goal[0], z: WALL_Z + 0.45 });
  else if (!S.window && !S.stairs) addModel('door_suite', { height: 2.3, x: S.goal[0], z: WALL_Z + 0.08 });
  const crack = S.swipe || S.window || S.stairs || S.goalClock ? null : new THREE.Mesh(new THREE.PlaneGeometry(0.06, 2.1), new THREE.MeshBasicMaterial({ color: 0xffc66a })); if (crack) { crack.position.set(S.goal[0] + 0.48, 1.08, WALL_Z + 0.35); scene.add(crack); }
  const goalLight = new THREE.PointLight(0xffb45a, S.swipe || S.window ? 0.8 : 2.4, 4, 2); goalLight.position.set(S.goal[0] + 0.4, 1.2, WALL_Z + 0.6); scene.add(goalLight);

  // ---------- you ----------
  const P = { x: S.start, z: LANE_P, face: DIR, crouch: 0, crouching: false, hideIn: null, cover: null, stepD: 0, ch: null, speed: 0 };
  const stepRings = [];
  const ringGeo = new THREE.RingGeometry(0.94, 1, 48);
  const stepRing = (x, z, r, col, life = 0.7) => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); m.scale.setScalar(0.2); scene.add(m);
    stepRings.push({ m, r, t: 0, life });
  };

  // ---------- witnesses ----------
  const coneGeo = new THREE.ConeGeometry(1, 1, 28, 1, true); coneGeo.translate(0, -0.5, 0); coneGeo.rotateZ(Math.PI / 2);   // apex at 0, opening toward +x (turned round for −x)
  const wit = S.wit.map((d, i) => {
    const w = { ...d, speed: d.speed ?? 1.0, i, x: d.at ?? d.path[0], z: 0.55, face: d.face ?? (d.path.length > 1 ? Math.sign(d.path[1] - d.path[0]) : -1), base: d.face ?? -1,
      st: 'patrol', pi: d.path.length > 1 ? 1 : 0, dir: 1, pause: 0, alert: 0, saw: false, timer: 0, lastX: 0, lost: 0, hearCD: 0, stepD: 0, turnT: 0, ch: null, look: 0 };
    w.coneMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    w.cone = new THREE.Mesh(coneGeo, w.coneMat); scene.add(w.cone);
    w.ear = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.18, depthWrite: false }));
    w.ear.rotation.x = -Math.PI / 2; w.ear.position.y = 0.015; w.ear.scale.setScalar(w.hear); scene.add(w.ear);
    if (d.light === 'torch') {
      w.lamp = new THREE.SpotLight(0xfff0cc, 45, d.range + 1.5, 0.36, 0.45, 1.6); w.lamp.castShadow = true; w.lamp.shadow.mapSize.set(1024, 1024); w.lamp.shadow.bias = -0.002;
    } else if (d.light === 'phone') {
      w.lamp = new THREE.SpotLight(0xcfe4ff, 14, d.range + 1, 0.55, 0.7, 1.8);
    } else if (d.light === 'eyes') {
      w.lamp = null;   // no lamp: the corridor is lit, the cone is just where they look
    } else {
      w.lamp = new THREE.PointLight(0xffb060, 3.2, d.range + 1.2, 2);
      w.flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a })); scene.add(w.flame);
    }
    if (w.lamp) { scene.add(w.lamp); if (w.lamp.target) scene.add(w.lamp.target); }
    const m = document.createElement('div'); m.className = 'wm'; m.innerHTML = `<i></i><span>${d.name}</span>`; marks.append(m); w.mark = m;
    return w;
  });
  const goalMark = document.createElement('div'); goalMark.className = 'wm goal'; goalMark.innerHTML = `<span>⭐ ${S.goal[1]}</span>`; marks.append(goalMark);
  const tip = document.createElement('div'); tip.className = 'tip'; marks.append(tip);

  // ---------- load, then go ----------
  const g = { id, L, t: 0, done: false, seen: 0, lightsOn: false, wit, ready: false, P };
  let dead = false;
  const counts = {};
  Promise.all([
    body(S.player || 'zhe', 0, false).then((c) => { P.ch = c; }),
    ...wit.map((w) => { const n = counts[w.body] = (counts[w.body] ?? -1) + 1; return body(w.body, n, w.sil, w.h).then((c) => { w.ch = c; }); }),
    ...loads,
  ]).then(() => {
    if (dead) return;
    if (P.ch) scene.add(P.ch.obj);
    for (const w of wit) if (w.ch) scene.add(w.ch.obj);
    root.querySelector('.load')?.remove();
    g.ready = true;
    synth('powerCut');
  });

  // ---------- rules ----------
  const coverAt = (x) => covers.find((c) => Math.abs(x - c.x) < c.w / 2 - 0.05) || null;
  const spotNear = (x) => spots.find((s) => Math.abs(x - s.x) < s.w / 2 + 0.25) || null;
  function canSee(w) {
    if (P.hideIn) return false;
    const dx = P.x - w.x, adx = Math.abs(dx);
    if (adx < 0.6) return true;                                   // right beside you
    if (Math.sign(dx) !== w.face) return false;
    if (adx > (g.lightsOn ? 30 : g.bolt ? Math.max(w.range, S.boltRange || 9) : w.range)) return false;
    if (P.cover && adx > 1.0 && (P.cover.kind === 'tall' || (P.crouching && P.cover.kind !== 'alcove'))) return false;
    const lo = Math.min(P.x, w.x), hi = Math.max(P.x, w.x);
    for (const c of covers) {
      if (c === P.cover || c.x - c.w / 2 < lo || c.x + c.w / 2 > hi) continue;
      if (c.kind === 'tall' || (P.crouching && c.h > 0.8)) return false;
    }
    return true;
  }
  // how far a witness's cone reaches before something tall stops it
  function reach(w) {
    let r = w.range;
    for (const c of covers) {
      if (c.kind !== 'tall') continue;
      const d = (c.x - w.x) * w.face - c.w / 2;
      if (d > 0 && d < r) r = d + 0.15;
    }
    return r;
  }
  const say = (w, text, ms = 1600) => { w.say = text; w.sayT = ms / 1000; };
  function walkTo(w, tx, sp, dt) {
    const d = tx - w.x;
    if (Math.abs(d) < 0.05) return true;
    w.face = Math.sign(d);
    const v = Math.min(Math.abs(d), sp * dt); w.x += Math.sign(d) * v; w.moved = v / dt;
    return Math.abs(tx - w.x) < 0.05;
  }
  function stepWit(w, dt) {
    w.moved = 0; w.hearCD -= dt; w.sayT = (w.sayT || 0) - dt;
    if (w.st === 'patrol') {
      if (w.path.length === 1) {
        w.x += (w.path[0] - w.x) * Math.min(1, dt * 3);
        if (w.turn) {   // looks one way for turn[0] s, the other way for turn[1] s
          w.turnT += dt;
          const away = w.face !== w.base;
          if (!away && w.turnT > w.turn[0]) { w.face = -w.base; w.turnT = 0; }
          else if (away && w.turnT > w.turn[1]) { w.face = w.base; w.turnT = 0; }
        } else w.face = w.base;
      } else if (w.pause > 0) {
        w.pause -= dt;
        if (w.look && w.pause < w.wait * 0.55 && w.pause > w.wait * 0.15) w.face = -w.dirFace; else w.face = w.dirFace ?? w.face;
      } else {
        const tx = w.path[w.pi];
        w.dirFace = Math.sign(tx - w.x) || w.face;
        if (walkTo(w, tx, w.speed, dt)) { w.pause = w.wait; w.dirFace = w.face; w.pi = w.pi === 0 ? 1 : 0; }
      }
    } else if (w.st === 'check') {   // heard something: go and look
      if (w.timer > 0 || walkTo(w, w.lastX, w.speed * 1.25, dt)) {
        if (w.timer <= 0) w.timer = 2.4;
        w.timer -= dt; w.look += dt;
        if (w.look > 0.8) { w.face = -w.face; w.look = 0; }
        if (w.timer <= 0) { w.st = 'return'; say(w, T('……没人。', '…No one.')); }
      }
    } else if (w.st === 'return') {
      const home = w.path.length === 1 ? w.path[0] : Math.max(Math.min(w.x, Math.max(...w.path)), Math.min(...w.path));
      if (walkTo(w, home, w.speed, dt)) { w.st = 'patrol'; w.pause = 0.4; if (w.path.length === 1) { w.face = w.base; w.turnT = 0; } }
    } else if (w.st === 'chase') {
      if (canSee(w)) { w.lastX = P.x; w.lost = 0; } else w.lost += dt;
      const arrived = walkTo(w, w.lastX, CHASE, dt);
      if (Math.abs(P.x - w.x) < 0.75 && !P.hideIn) { caught(w); return; }
      if (w.lost > 2.6 || (arrived && w.lost > 1.2)) {
        w.st = 'check'; w.timer = 1.8; w.alert = 0.35; say(w, T('……是我眼花了吗？', '…Was I seeing things?'));
      }
    } else if (w.st === 'stare') {
      w.timer -= dt; w.face = Math.sign(P.x - w.x) || w.face;
      if (w.timer <= 0) w.st = 'return';
    }
    if (w.saw || w.st === 'chase' || w.st === 'stare' || g.done) return;
    // eyes
    if (canSee(w)) {
      const adx = Math.abs(P.x - w.x);
      const rr = g.bolt ? Math.max(w.range, S.boltRange || 9) : w.range;   // lightning: they see far, and fast
      w.alert += dt / 0.6 * Math.max(0.35, 1.5 - adx / rr) * (P.crouching ? 0.5 : 1);
      if (w.alert >= 1) {
        w.alert = 1; w.st = 'chase'; w.lastX = P.x; w.lost = 0;
        say(w, T('谁在那儿？！', 'Who\'s there?!')); play('wrong', { vol: 0.35 }); ctx.flash(T(`${w.name}发现了你——快躲起来！`, `${w.name} spotted you — hide!`), 'warn');
      }
    } else w.alert = Math.max(0, w.alert - dt * 0.45);
    // ears
    if (P.noisy && w.hearCD <= 0 && Math.abs(P.x - w.x) < w.hear && w.st !== 'check') {
      w.hearCD = 1.2; w.st = 'check'; w.lastX = P.x; w.timer = 0; w.look = 0; w.alert = Math.min(0.9, w.alert + 0.25);
      say(w, T('嗯？什么声音？', 'Hm? What was that?'));
    }
  }
  function caught(w) {
    w.saw = true; w.st = 'stare'; w.timer = 1.6; w.alert = 0; g.seen += 1;
    play('wrong', { vol: 0.7 }); say(w, T('……是你？', '…You?'));
    ctx.flash(T(`${w.name} 看到了你！`, `${w.name} saw you!`));
    shake = 0.5;
  }

  // ---------- input ----------
  let ePressed = false;
  const onE = (e) => { if (e.code === 'KeyE' || e.code === 'Space') { ePressed = true; e.preventDefault(); } };
  addEventListener('keydown', onE, true);

  // ---------- audio: heartbeat ----------
  let beatT = 0;
  function heartbeat(tension, dt) {
    if (tension < 0.15 || !foley()) { beatT = 0; return; }
    beatT -= dt;
    if (beatT > 0) return;
    beatT = 1.05 - 0.6 * tension;
    const a = foley(); if (!a) return;
    const t0 = a.ac.currentTime, v = 0.25 + 0.4 * tension;
    tone(t0, 0.13, { f: 62, f2: 38, vol: v }); tone(t0 + 0.2, 0.11, { f: 55, f2: 36, vol: v * 0.7 });
    fnoise(t0, 0.05, { type: 'lowpass', f: 180, vol: v * 0.3 });
  }

  function flashWhite() {
    const f = document.createElement('div');
    f.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:.95;pointer-events:none;transition:opacity 1.1s ease-out';
    wrap.append(f); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.opacity = '0'; })); setTimeout(() => f.remove(), 1300);
  }

  // ---------- frame ----------
  let camX = P.x, camZ = 9.2, shake = 0, tension = 0;
  const v3 = new THREE.Vector3();
  function project(x, y, z, el) {
    v3.set(x, y, z).project(cam);
    const hid = v3.z > 1;
    el.style.left = `${(v3.x * 0.5 + 0.5) * 100}%`; el.style.top = `${(-v3.y * 0.5 + 0.5) * 100}%`; el.style.display = hid ? 'none' : '';
  }
  function update(dt, now) {
    const tt = now;
    if (!g.ready) { renderer.render(scene, cam); return; }
    const k = ctx.keys;
    if (!g.done) {
      g.t += dt;
      // you
      const want = ((k.has('KeyD') || k.has('ArrowRight')) ? 1 : 0) - ((k.has('KeyA') || k.has('ArrowLeft')) ? 1 : 0);
      P.crouching = k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyS') || k.has('ArrowDown') || k.has('KeyC');
      const spot = spotNear(P.x);
      if (ePressed) {
        if (P.hideIn) { P.hideIn = null; play('cloth', { vol: 0.4 }); }
        else if (spot) { P.hideIn = spot; P.x += (spot.x - P.x) * 0.6; play('cloth', { vol: 0.5 }); }
      }
      ePressed = false;
      P.speed = 0; P.noisy = !!P.clickNoise; P.clickNoise = false;   // a click from last frame (the clock) is heard now
      // an old man's legs (Hamid): walking uses up breath, standing still gets it back; run out and he has to stop
      const ST = S.stamina;
      if (ST) {
        if (P.sta == null) P.sta = 1;
        if (P.restT > 0) { P.restT -= dt; if (P.restT <= 0) P.sta = Math.max(P.sta, 0.35); }
      }
      const resting = ST && P.restT > 0;
      if (!resting && !P.hideIn && want && !(S.swipe && k.has('KeyE') && Math.abs(P.x - S.goal[0]) < 0.7)) {
        const sp = (P.crouching ? CREEP : WALK) * (ST && P.sta < 0.3 ? 0.7 : 1);   // tired: slower
        P.face = want; const nx = Math.max(0.4, Math.min(len - 0.4, P.x + want * sp * dt)); P.speed = Math.abs(nx - P.x) / dt; P.x = nx;
        P.stepD += P.speed * dt;
        if (P.stepD > (P.crouching ? 0.55 : 0.72)) {
          P.stepD = 0;
          play(S.step || 'stepCarpet', { vol: P.crouching ? 0.1 : 0.45, gap: 0 });
          if (!P.crouching) { P.noisy = true; stepRing(P.x, P.z, 1.6, 0x9fd0ff); } else stepRing(P.x, P.z, 0.5, 0x9fd0ff, 0.5);
        }
      }
      if (ST) {
        if (P.speed > 0) P.sta -= dt * (P.crouching ? ST.crouch : ST.walk);   // bending low is harder on his knees than walking
        else P.sta = Math.min(1, P.sta + dt * (P.hideIn ? ST.regen * 1.4 : ST.regen));
        if (P.sta <= 0 && !(P.restT > 0)) {
          P.sta = 0; P.restT = ST.rest;
          ctx.flash(T('哈米德走不动了，得停下来喘口气……', 'Hamid has to stop and catch his breath…'), 'warn');
          if (foley()) { const a = foley(), t0 = a.ac.currentTime; for (let i = 0; i < 3; i++) fnoise(t0 + i * 0.9, 0.55, { type: 'bandpass', f: 900, q: 0.8, vol: 0.12, a: 0.2 }); }   // heavy breathing
        }
        const bar = root.querySelector('[data-sta]');
        if (bar) { bar.querySelector('i').style.width = `${Math.round(P.sta * 100)}%`; bar.classList.toggle('low', P.sta < 0.3 || P.restT > 0); }
      }
      P.cover = P.hideIn ? null : coverAt(P.x);
      // the storm: a flicker in the windows, then a second later lightning lights the whole room
      if (S.storm) {
        g.ltT = (g.ltT ?? 7) - dt;
        if (g.ltT <= 1.1 && !g.warned) { g.warned = true; g.flick = 0.18; }
        if (g.ltT <= 0) { g.bolt = 0.45; g.ltT = 8 + Math.random() * 6; g.warned = false; g.thunder = 0.9; }
      }
      if (g.bolt > 0) g.bolt = Math.max(0, g.bolt - dt);
      if (g.flick > 0) g.flick = Math.max(0, g.flick - dt);
      if (g.thunder > 0 && (g.thunder -= dt) <= 0) synth('thunder');
      // witnesses
      for (const w of wit) stepWit(w, dt);
      // the lights come back
      if (L.limit && g.t >= L.limit && !g.lightsOn) { g.lightsOn = true; g.seen += 1; play('wrong', { vol: 0.7 }); ctx.finish(g, true); }
      else if (S.wait) {   // stand at the spot (crouching is fine) until the moment comes
        const at = !P.hideIn && Math.abs(P.x - S.goal[0]) < 0.8;
        if (at && !P.speed) {
          P.waitT = (P.waitT || 0) + dt;
          if (P.waitT >= S.wait) { flashWhite(); play('click', { vol: 0.8 }); ctx.finish(g, false); }
        } else if (!at) P.waitT = 0;
      }
      else if (S.swipe) {   // hold E at the door to swipe the card (and you have to stand there while you do)
        const at = !P.hideIn && Math.abs(P.x - S.goal[0]) < 0.7;
        if (at && k.has('KeyE')) {
          if (!P.swipe) play('metalClick', { vol: 0.5 });
          P.swipe = (P.swipe || 0) + dt;
          if (S.swipeNoise && (P.clickT = (P.clickT || 0) - dt) <= 0) {   // the clock's works click as the hands go round: people nearby can hear it
            P.clickT = 0.55; P.clickNoise = true; play('tick', { vol: 0.5, gap: 0 }); stepRing(P.x, P.z, 1.8, 0xffd27a);
          }
          if (P.swipe >= S.swipe) { if (S.goalClock) { play('bell', { vol: 0.5 }); } else { play('click', { vol: 0.7 }); play('latch', { vol: 0.6, delay: 0.15 }); } ctx.finish(g, false); }
        } else P.swipe = Math.max(0, (P.swipe || 0) - dt * 2);
      }
      else if (!P.hideIn && (P.x - S.goal[0]) * DIR >= -0.35) { play('doorOpen', { vol: 0.6 }); ctx.finish(g, false); }
      ctx.hud();
    }
    // ---- you, drawn ----
    const tz = P.hideIn ? (P.hideIn.kind === 'alcove' ? WALL_Z + 0.25 : -0.75) : P.cover ? BEHIND : LANE_P;
    P.z += (tz - P.z) * Math.min(1, dt * 7);
    P.crouch += ((P.hideIn?.kind === 'in' ? 1.15 : P.crouching ? 1 : P.restT > 0 ? 0.3 : 0) - P.crouch) * Math.min(1, dt * 9);
    if (P.ch) {
      const o = P.ch.obj;
      o.position.set(P.x, P.hideIn?.kind === 'in' ? -0.35 * P.crouch : 0, P.z);
      const ry = P.hideIn?.kind === 'alcove' ? 0 : S.goalClock && P.swipe > 0 ? -Math.PI * 0.85 : P.face > 0 ? Math.PI / 2 : -Math.PI / 2;   // turning the hands: face the clock
      o.rotation.y += (ry - o.rotation.y) * Math.min(1, dt * 10);
      P.ch.animate(dt, tt, P.speed);
      crouchPose(P.ch, Math.min(1, P.crouch));
    }
    self.position.set(P.x + 0.4, 1.6, P.z + 1.4);
    // ---- witnesses, drawn ----
    tension = 0;
    for (const w of wit) {
      const o = w.ch?.obj;
      if (o) {
        o.position.set(w.x, 0, w.z);
        const ry = w.face > 0 ? Math.PI / 2 : -Math.PI / 2;
        o.rotation.y += (ry - o.rotation.y) * Math.min(1, dt * 6);
        w.ch.animate(dt, tt + w.i, w.moved || 0);
      }
      // footsteps you can hear coming closer
      w.stepD += (w.moved || 0) * dt;
      if (w.stepD > 0.75) { w.stepD = 0; const d = Math.abs(w.x - P.x); if (d < 9) play(S.step || 'stepCarpet', { vol: 0.32 * (1 - d / 9), gap: 0, pan: Math.max(-1, Math.min(1, (w.x - P.x) / 6)) }); }
      const eyes = w.light === 'eyes';
      const hand = new THREE.Vector3(w.x + w.face * (eyes ? 0.12 : 0.32), eyes ? (w.h || 1.75) * 0.9 : 1.25, w.z + 0.15);
      const r = reach(w);
      if (w.lamp) w.lamp.position.copy(hand);
      if (w.lamp?.target) { w.lamp.target.position.set(w.x + w.face * 5, w.light === 'torch' ? 0.2 : 0.9, w.z); }
      if (w.flame) w.flame.position.set(hand.x, hand.y + 0.08 + Math.sin(tt * 13 + w.i) * 0.01, hand.z);
      if (w.lamp && !w.lamp.isSpotLight) w.lamp.intensity = 3.2 * (0.9 + Math.sin(tt * 11 + w.i) * 0.08 + Math.sin(tt * 23) * 0.04);
      w.cone.position.copy(hand);
      const half = w.light === 'torch' ? 0.42 : w.light === 'phone' ? 0.5 : eyes ? 0.38 : 0.62;
      w.cone.scale.set(r, Math.tan(half) * r, Math.tan(half) * r * 0.6);
      w.cone.rotation.set(0, w.face > 0 ? 0 : Math.PI, w.light === 'torch' ? -0.12 : eyes ? -0.2 : 0);
      const a = w.saw ? 0 : w.st === 'chase' ? 1 : w.alert;
      w.coneMat.color.setRGB(1, 0.85 - 0.6 * a, 0.55 - 0.45 * a);
      w.coneMat.opacity = (w.saw ? 0.03 : 0.065 + 0.13 * a) * (eyes ? 0.55 : 1);
      w.ear.position.x = w.x; w.ear.position.z = w.z; w.ear.material.opacity = w.saw ? 0.04 : 0.1 + (Math.abs(P.x - w.x) < w.hear ? 0.18 : 0);
      tension = Math.max(tension, a);
      // the marker over their head
      project(w.x, 2.25, w.z, w.mark);
      const i = w.mark.querySelector('i');
      if (w.saw) { i.className = 'saw'; i.textContent = '👁'; i.style.removeProperty('--p'); }
      else if (w.st === 'chase') { i.className = 'bang'; i.textContent = '!'; }
      else if (w.alert > 0.02 || w.st === 'check') { i.className = 'q'; i.textContent = '?'; i.style.setProperty('--p', `${Math.round(w.alert * 100)}%`); }
      else { i.className = ''; i.textContent = ''; }
      w.mark.querySelector('span').textContent = w.sayT > 0 ? `「${w.say}」` : w.name;
      w.mark.classList.toggle('talk', w.sayT > 0);
      w.mark.style.opacity = Math.abs(w.x - camX) < 9 ? '1' : '0';
    }
    // rings
    for (let j = stepRings.length - 1; j >= 0; j--) {
      const s = stepRings[j]; s.t += dt; const q = s.t / s.life;
      s.m.scale.setScalar(0.2 + s.r * q); s.m.material.opacity = 0.45 * (1 - q);
      if (q >= 1) { scene.remove(s.m); s.m.material.dispose(); stepRings.splice(j, 1); }
    }
    // goal & tip
    project(S.goal[0], 2.75, WALL_Z + 0.4, goalMark);
    const sp = !g.done && spotNear(P.x);
    if (P.hideIn) { tip.textContent = T(`E 从${P.hideIn.label}里出来`, `E to come out of the ${P.hideIn.label}`); project(P.x, 2.3, P.z, tip); tip.style.display = ''; }
    else if (P.restT > 0 && !g.done) { tip.textContent = T(`喘口气… ${Math.ceil(P.restT)}`, `Catching his breath… ${Math.ceil(P.restT)}`); project(P.x, 2.3, P.z, tip); tip.style.display = ''; }
    else if (S.wait && !g.done && !P.hideIn && Math.abs(P.x - S.goal[0]) < 0.8) { tip.textContent = P.speed ? T('站定别动……', 'Stand still…') : T(`等待 ${S.waitAt}… ${Math.max(0, Math.ceil(S.wait - (P.waitT || 0)))}`, `Waiting for ${S.waitAt}… ${Math.max(0, Math.ceil(S.wait - (P.waitT || 0)))}`); project(P.x, 2.3, P.z, tip); }
    else if (S.swipe && !g.done && Math.abs(P.x - S.goal[0]) < 0.7) { const pc = Math.min(100, Math.round((P.swipe || 0) / S.swipe * 100)), clk = S.goalClock;
      tip.innerHTML = P.swipe > 0 ? (clk ? T(`拨钟中… ${Math.round(pc * 0.15)} / 15 分`, `Turning… ${Math.round(pc * 0.15)} / 15 min`) : T(`刷卡中… ${pc}%`, `Swiping… ${pc}%`)) : (clk ? T('按住 E 拨钟', 'Hold E to turn the hands') : T('按住 E 刷卡', 'Hold E to swipe the card')); project(P.x, 2.3, P.z, tip); }
    else if (sp) { tip.textContent = T(`E 躲进${sp.label}`, `E to hide in the ${sp.label}`); project(P.x, 2.3, P.z, tip); }
    else tip.style.display = 'none';
    // power: the last ten seconds the sconces flicker; then the lights come on
    const left = L.limit ? L.limit - g.t : 99;
    sconceMat.emissiveIntensity = !dark || g.lightsOn ? 2.5 : left < 10 ? (Math.random() < 0.08 + (10 - left) * 0.02 ? 1.2 : 0) : 0;
    amb.intensity += ((g.lightsOn ? 2.6 : AMB) - amb.intensity) * Math.min(1, dt * 4);
    let flashK = 0;
    if (g.bolt > 0) { flashK = g.bolt > 0.3 || (g.bolt > 0.12 && g.bolt < 0.2) ? 1 : 0.35; amb.intensity = AMB + 4 * flashK; moonGlass.emissiveIntensity = 6 * flashK; }
    else if (g.flick > 0) { flashK = 0.15; amb.intensity = AMB + 1.2; moonGlass.emissiveIntensity = 3; }
    else moonGlass.emissiveIntensity = 0.9;
    boltLight.intensity = 5 * flashK;
    bolt.style.opacity = String(0.32 * flashK);
    // ---- camera: low, following, leaning in when someone is onto you ----
    const lead = P.face * 1.3;
    camX += (P.x + lead - camX) * Math.min(1, dt * 2.2);
    camZ += ((9.2 - 2.0 * tension) - camZ) * Math.min(1, dt * 1.5);
    shake = Math.max(0, shake - dt);
    const sx = shake * Math.sin(tt * 47) * 0.08, sy = shake * Math.cos(tt * 41) * 0.06;
    cam.position.set(camX + sx, 1.75 + sy - 0.25 * tension, camZ);
    cam.lookAt(camX, 1.05, 0);
    cam.rotateZ(Math.sin(tt * 0.6) * (S.storm ? 0.018 : 0.006) + tension * 0.035 * Math.sin(tt * 0.9));   // a storm: the whole ship rolls
    vig.style.opacity = String(0.55 + 0.45 * tension);
    vig.style.setProperty('--red', String(tension));
    heartbeat(tension, dt);
    renderer.render(scene, cam);
  }

  function dispose() {
    dead = true;
    removeEventListener('resize', fit); removeEventListener('keydown', onE, true);
    for (const w of wit) w.ch && scene.remove(w.ch.obj);
    P.ch && scene.remove(P.ch.obj);
    renderer.dispose(); renderer.forceContextLoss?.();
  }
  return { g, update, dispose };
}

export const SIDE_CSS = `
#mg-sneak .sv{position:relative;border-radius:14px;overflow:hidden;border:2px solid rgba(227,181,82,.7);box-shadow:0 18px 50px rgba(0,0,0,.6);background:#05060c}
#mg-sneak .sv canvas.main{border:0;border-radius:0;box-shadow:none}
#mg-sneak .sv .vig{position:absolute;inset:0;pointer-events:none;--red:0;background:radial-gradient(ellipse at 50% 55%,rgba(0,0,0,0) 45%,rgba(calc(10 + 150 * var(--red)),0,0,.85) 100%);opacity:.55}
#mg-sneak .sv .bolt{position:absolute;inset:0;pointer-events:none;background:#e8f0ff;opacity:0;mix-blend-mode:screen}
#mg-sneak .chip.sta{display:flex;align-items:center;gap:6px}#mg-sneak .chip.sta b{display:block;width:70px;height:8px;border-radius:4px;background:rgba(255,255,255,.15);overflow:hidden}#mg-sneak .chip.sta i{display:block;height:100%;width:100%;background:#8fe0a8;transition:width .15s}
#mg-sneak .chip.sta.low{border-color:#ff9f86}#mg-sneak .chip.sta.low i{background:#ff9f86}
#mg-sneak .sv .load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:16px;letter-spacing:.2em;color:#e3b552;background:#05060c}
#mg-sneak .marks{position:absolute;inset:0;pointer-events:none}
#mg-sneak .wm{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:3px;transition:opacity .4s;white-space:nowrap}
#mg-sneak .wm span{font-size:12px;padding:1px 8px;border-radius:999px;background:rgba(10,8,20,.6);color:#e9dcc0;opacity:.8}
#mg-sneak .wm.talk span{opacity:1;color:#fff;background:rgba(40,16,16,.85);border:1px solid #ff9f86;font-size:13px}
#mg-sneak .wm.goal span{color:#ffe7a8;border:1px solid rgba(255,211,106,.7);font-weight:700}
#mg-sneak .wm i{font-style:normal;display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;font-weight:900;font-size:17px;color:#fff}
#mg-sneak .wm i:empty{display:none}
#mg-sneak .wm i.q{background:conic-gradient(#ffb347 var(--p,0%),rgba(0,0,0,.65) 0)}
#mg-sneak .wm i.bang{background:#d8322a;animation:svBang .5s ease-in-out infinite alternate;box-shadow:0 0 14px #ff5a4a}
#mg-sneak .wm i.saw{background:rgba(0,0,0,.6);font-size:14px}
#mg-sneak .tip{position:absolute;transform:translate(-50%,-100%);font-size:13px;padding:3px 10px;border-radius:8px;background:rgba(227,181,82,.92);color:#2a1a00;font-weight:700;white-space:nowrap}
@keyframes svBang{to{transform:scale(1.18)}}
`;

// for testing
export const _side = { BODY, PROP };
