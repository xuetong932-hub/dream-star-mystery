// One cabin for every grown-up on board (the children share their parents'):
// all use the sea-view suite layout and get their owner's portrait over the
// desk, a nameplate, their own rug and a few belongings. The ship owner's
// suite is where the first murder happens (the story puts the scene there).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { T, EN } from './i18n.js';

export const SUITES = {
  suite_owner: { npc: null, who: T('维克多', 'Victor'), name: T('船东套房', "Owner's Suite"), rug: 0x6a1420, frame: 0xe8b84a, portrait: null, things: 'owner' },
  suite_arthur: { npc: 'npc_business', who: T('亚瑟', 'Arthur'), name: T('亚瑟的套房', "Arthur's Suite"), rug: 0x2c3e66, frame: 0x3a2a1a, things: 'writer' },
  suite_zhe: { npc: 'npc_bartender', who: T('阿哲', 'Zhe'), name: T('阿哲的套房', "Zhe's Suite"), rug: 0x5a1a2a, frame: 0xc9a24a, things: 'bartender' },
  suite_priya: { npc: 'npc_saree', who: T('普丽娅', 'Priya'), name: T('普丽娅的套房', "Priya's Suite"), rug: 0x7a2a4a, frame: 0xd9b46a, things: 'spa' },
  suite_carlos: { npc: 'npc_mariachi', who: T('卡洛斯', 'Carlos'), name: T('卡洛斯的套房', "Carlos's Suite"), rug: 0x1f4a3a, frame: 0x8a5a2a, things: 'musician' },
  suite_ian: { npc: 'npc_piper', who: T('伊恩', 'Ian'), name: T('伊恩的套房', "Ian's Suite"), rug: 0x1d4a2a, frame: 0x5a3a22, things: 'piper' },
  suite_hamid: { npc: 'npc_elder', who: T('哈米德', 'Hamid'), name: T('哈米德的套房', "Hamid's Suite"), rug: 0x6a4a1a, frame: 0x2a1a10, things: 'photographer' },
  suite_ella: { npc: 'npc_wine', who: T('艾拉', 'Ella'), name: T('艾拉的套房', "Ella's Suite"), rug: 0xc07a8a, frame: 0xf0d8a0, things: 'ella' },
  cabin_captain: { npc: 'npc_captain', who: T('爱德华', 'Edward'), name: T('船长室', "Captain's Cabin"), rug: 0x15284a, frame: 0xe8b84a, things: 'captain' },
};

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
const GOLD = M(0xe8b84a, { metalness: 0.85, roughness: 0.25 });
const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const loader = new GLTFLoader(), cache = {};
async function model(name, height) {
  try {
    const gl = await (cache[name] ??= loader.loadAsync(`assets/models/${name}.glb`));
    const o = gl.scene.clone(true), w = new THREE.Group(); w.add(o);
    let b = new THREE.Box3().setFromObject(w); const k = height / (b.max.y - b.min.y); o.scale.multiplyScalar(k);
    b = new THREE.Box3().setFromObject(w); o.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    return w;
  } catch { return null; }
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// the suite layout's desk is at (0.5, 0.75, 3.9) against the back wall (z 4.5)
const DESK = { x: 0.5, y: 0.76, z: 3.9 };

export async function decorateSuite(id, g) {
  const S = SUITES[id]; if (!S) return;
  // the owner's suite: no lamp on the nightstand left of the bed, so the supper tray on it can be seen.
  // The lamp is part of the nightstand mesh: drop every triangle above the tabletop (at 0.5 of the
  // model's 0.98 height) on a copy of that one nightstand's geometry; every other nightstand keeps its lamp.
  if (id === 'suite_owner') g.traverse((o) => {
    if (o.userData.nightstand !== -1) return;
    o.traverse((m) => {
      if (!m.isMesh) return;
      const geo = m.geometry.clone(); geo.computeBoundingBox();
      const bb = geo.boundingBox, cut = bb.min.y + (bb.max.y - bb.min.y) * (0.5005 / 0.98);
      const pos = geo.attributes.position, idx = geo.index ? geo.index.array : [...Array(pos.count).keys()], keep = [];
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t], b = idx[t + 1], c = idx[t + 2];
        if (pos.getY(a) > cut && pos.getY(b) > cut && pos.getY(c) > cut) continue;
        if (Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) > cut + (bb.max.y - bb.min.y) * 0.004) continue; // the lamp base standing on the top
        keep.push(a, b, c);
      }
      geo.setIndex(keep); m.geometry = geo;
    });
  });
  // the owner's rug over the standard blue one
  g.add(mesh(new THREE.BoxGeometry(4.5, 0.022, 3.2), M(S.rug, { roughness: 0.9 }), 0.5, 0.012, 0.3));
  // portrait over the desk, with a brass nameplate
  const frame = mesh(new THREE.BoxGeometry(1.0, 1.25, 0.06), M(S.frame, { metalness: 0.5, roughness: 0.35 }), DESK.x, 2.05, 4.44); g.add(frame);
  if (S.npc) {
    const tex = await new THREE.TextureLoader().loadAsync(`assets/portraits/${S.npc}.png`).catch(() => null);
    if (tex) { tex.colorSpace = THREE.SRGBColorSpace; const p = mesh(new THREE.PlaneGeometry(0.86, 1.1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: 0xe8e0d0 }), DESK.x, 2.05, 4.405); p.rotation.y = Math.PI; g.add(p); }
  } else {
    // the owner never sat for a portrait: an oil painting of the Morning Star instead
    const p = mesh(new THREE.PlaneGeometry(0.86, 1.1), new THREE.MeshBasicMaterial({ color: 0xffffff, map: canvasTex(256, 320, (x, w, h) => {
      const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#f0b070'); sky.addColorStop(0.55, '#c86a50'); sky.addColorStop(0.56, '#2a4a6a'); sky.addColorStop(1, '#14283c'); x.fillStyle = sky; x.fillRect(0, 0, w, h);
      x.fillStyle = '#f4ece0'; x.beginPath(); x.moveTo(40, 178); x.lineTo(216, 178); x.lineTo(196, 204); x.lineTo(56, 204); x.fill();
      x.fillRect(80, 150, 90, 28); x.fillStyle = '#c84a3a'; x.fillRect(150, 128, 16, 24);
      x.fillStyle = '#3a2410'; x.font = 'italic bold 20px serif'; x.textAlign = 'center'; x.fillText('Morning Star', w / 2, 290);
    }) }), DESK.x, 2.05, 4.405); p.rotation.y = Math.PI; g.add(p);
  }
  const plate = mesh(new THREE.PlaneGeometry(0.62, 0.13), new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.3, map: canvasTex(320, 68, (x, w, h) => { x.fillStyle = '#c9a24a'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a2410'; x.font = 'bold 34px "Microsoft YaHei", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(EN ? S.who : S.name.split(' · ').pop().replace('的套房', ''), w / 2, h / 2 + 2); }) }), DESK.x, 1.32, 4.405);
  plate.rotation.y = Math.PI; g.add(plate);
  await THINGS[S.things]?.(g);
}

// a few belongings on and around the desk
const onDesk = (o, dx = 0, dz = 0) => { o.position.set(DESK.x + dx, DESK.y, DESK.z + dz); return o; };
const THINGS = {
  async owner(g) {
    // gilded clock, cigar box and a decanter: the owner's things
    g.add(onDesk(mesh(new THREE.BoxGeometry(0.3, 0.1, 0.2), M(0x4a2414), 0, 0.05, 0), -0.45));
    g.add(onDesk(mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.26, 16), M(0xb06a30, { transparent: true, opacity: 0.7, roughness: 0.1 }), 0, 0.13, 0), 0.45));
    g.add(mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 32), GOLD, DESK.x, 2.85, 4.42));
  },
  async writer(g) {
    for (let i = 0; i < 4; i++) g.add(onDesk(mesh(new THREE.BoxGeometry(0.28, 0.05, 0.2), M([0x6a2a1a, 0x1c3a5a, 0x3a5a2a, 0x8a6a3a][i]), 0, 0.025 + i * 0.05, 0), -0.5));
    g.add(onDesk(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), M(0x222222, { metalness: 0.4 }), 0, 0.06, 0), 0.15)); // typewriter
    { const t = onDesk(mesh(new THREE.PlaneGeometry(0.5, 0.36), M(0xe8dcc0), 0, 0.006, 0), 0.55); t.rotation.x = -Math.PI / 2; g.add(t); }
  },
  async bartender(g) {
    const glass = M(0xbfe8f0, { transparent: true, opacity: 0.6, roughness: 0.05 });
    g.add(onDesk(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.24, 16), M(0xcccccc, { metalness: 0.9, roughness: 0.2 }), 0, 0.12, 0), -0.4)); // shaker
    for (let i = 0; i < 3; i++) g.add(onDesk(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 12), M([0x3a6a2a, 0x8a3a1a, 0x2a2a6a][i], { roughness: 0.15 }), 0, 0.16, 0), 0.2 + i * 0.13));
    g.add(onDesk(mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.1, 12), glass, 0, 0.05, 0), -0.15));
  },
  async spa(g) {
    for (let i = 0; i < 5; i++) { g.add(onDesk(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08 + (i % 2) * 0.05, 12), M(0xf4ece0), 0, 0.05, 0), -0.55 + i * 0.12, (i % 2) * 0.12)); g.add(onDesk(mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc060 }), 0, 0.14 + (i % 2) * 0.05, 0), -0.55 + i * 0.12, (i % 2) * 0.12)); }
    const bowl = onDesk(mesh(new THREE.SphereGeometry(0.14, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(0xd8c0a0), 0, 0.14, 0), 0.45); bowl.rotation.x = Math.PI; g.add(bowl);
    for (let i = 0; i < 9; i++) { const t = onDesk(mesh(new THREE.CircleGeometry(0.035, 6), M(0xc81e3c, { side: THREE.DoubleSide }), 0, 0.13, 0), 0.45 + Math.sin(i * 2) * 0.07, Math.cos(i * 2) * 0.07); t.rotation.x = -Math.PI / 2; g.add(t); }
  },
  async musician(g) {
    const gtr = await model('prop_guitar', 1.0);
    if (gtr) { gtr.position.set(DESK.x + 1.25, 0, 4.15); gtr.rotation.set(-0.12, Math.PI + 0.3, 0); g.add(gtr); }
    g.add(onDesk(mesh(new THREE.BoxGeometry(0.42, 0.02, 0.3), M(0xf0e6cc), 0, 0.01, 0), -0.3)); // song sheets
  },
  async piper(g) {
    // tartan travel rug over the desk chair corner and a bagpipe case
    g.add(mesh(new THREE.BoxGeometry(0.9, 0.36, 0.34), M(0x1a3a22), DESK.x + 1.3, 0.18, 4.1));
    g.add(onDesk(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), M(0xb8893a, { metalness: 0.6 }), 0, 0.15, 0), -0.4)); // whisky
  },
  async photographer(g) {
    const fr = await model('clue_photo', 0.32);
    if (fr) { fr.rotation.y = Math.PI; g.add(onDesk(fr, -0.35)); }
    g.add(onDesk(mesh(new THREE.BoxGeometry(0.18, 0.11, 0.08), M(0x1a1a1a), 0, 0.055, 0), 0.3)); // camera body
    { const t = onDesk(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 16), M(0x333333), 0, 0.06, 0), 0.3, -0.07); t.rotation.x = Math.PI / 2; g.add(t); }
  },
  async ella(g) {
    g.add(onDesk(mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 20), M(0xd8d8d8, { metalness: 0.9, roughness: 0.2 }), 0, 0.11, 0), -0.4)); // ice bucket
    g.add(onDesk(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.34, 12), M(0x1a3a1a, { roughness: 0.15 }), 0, 0.2, 0), -0.4));
    g.add(onDesk(mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), M(0xc07a8a), 0, 0.05, 0), 0.35)); // jewellery box
    g.add(onDesk(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16), GOLD, 0, 0.11, 0), 0.35));
  },
  async captain(g) {
    // brass telescope on a tripod and a sea chart on the desk
    const tri = new THREE.Group(); tri.position.set(DESK.x + 1.5, 0, 3.7);
    for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.25, 6), M(0x5a3a22), Math.sin(i * 2.1) * 0.18, 0.6, Math.cos(i * 2.1) * 0.18); l.rotation.set(Math.cos(i * 2.1) * 0.28, 0, -Math.sin(i * 2.1) * 0.28); tri.add(l); }
    const tube = mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.8, 16), GOLD, 0, 1.25, 0); tube.rotation.set(Math.PI / 2 - 0.3, 0, 0.4); tri.add(tube); g.add(tri);
    const chart = onDesk(mesh(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshStandardMaterial({ map: canvasTex(256, 164, (x, w, h) => { x.fillStyle = '#e8dcb8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6a8aa0'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, 20 + i * 26); x.bezierCurveTo(80, 10 + i * 26, 160, 40 + i * 26, w, 22 + i * 26); x.stroke(); } x.strokeStyle = '#a03020'; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(20, 140); x.lineTo(230, 30); x.stroke(); }) }), 0, 0.006, 0));
    chart.rotation.x = -Math.PI / 2; g.add(chart);
  },
};
