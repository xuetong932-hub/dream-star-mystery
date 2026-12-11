// Procedural cutaway interior for the cruise ship: the hull is sliced along
// its centre line and six decks of rooms are built inside the far half,
// following the reference cutaway art (engine room → cabins → spa → theatre
// → domed restaurant → lounge & suites).
import * as THREE from 'three';
import { T, EN } from './i18n.js';

const cache = new Map();
function M(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));
  return cache.get(k);
}
const MAT = {
  slab: M(0xf7f4ee, { roughness: 0.5 }),
  wood: M(0xb07a45, { emissive: 0x3a2008, emissiveIntensity: 0.35 }),
  carpet: M(0x8a2f3a, { emissive: 0x2a0508, emissiveIntensity: 0.4 }),
  carpetBlue: M(0x2b4d8a, { emissive: 0x08142a, emissiveIntensity: 0.4 }),
  wall: M(0xd9a86a, { emissive: 0x7a4a14, emissiveIntensity: 0.55 }),
  divider: M(0xf3e6cf, { emissive: 0x4a3410, emissiveIntensity: 0.3 }),
  gold: M(0xe0b450, { metalness: 0.7, roughness: 0.3, emissive: 0x6b4a10, emissiveIntensity: 0.5 }),
  sofa: M(0xf5ead6),
  bed: M(0xffffff),
  pillow: M(0xe9c98d),
  glass: M(0x9fdcf5, { transparent: true, opacity: 0.45, roughness: 0.1 }),
  water: M(0x36c5e8, { emissive: 0x1a8fb8, emissiveIntensity: 0.9, roughness: 0.1 }),
  steel: M(0x6c7580, { metalness: 0.8, roughness: 0.35 }),
  steelDark: M(0x3d444c, { metalness: 0.7, roughness: 0.5 }),
  red: M(0xb3202a, { emissive: 0x400808, emissiveIntensity: 0.5 }),
  seat: M(0x8e1b25),
  lamp: M(0xfff1c4, { emissive: 0xffd27a, emissiveIntensity: 2.2 }),
  ceiling: M(0xfff4dc, { emissive: 0xffc870, emissiveIntensity: 0.6 }),
  plant: M(0x3f9b4b),
  black: M(0x1c1f24),
};

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function ball(r, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, mat, x, y, z, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}

// box: the ship model's bounding box in ship-local coordinates.
export function buildInterior(b) {
  const g = new THREE.Group();
  const L = b.max.x - b.min.x;
  const H = b.max.y - b.min.y;
  const W = b.max.z - b.min.z;
  const zb = -W * 0.36;           // back wall (inside the far hull side)
  const zc = 0;                   // the cut plane
  const depth = zc - zb;
  const zm = (zb + zc) / 2;
  const y0 = b.min.y + H * 0.06;  // lowest floor
  const decks = 6;
  const dh = (H * 0.62) / decks;
  const hot = [];

  const deckSpan = (k) => {
    // hull tapers toward bow (+x) and stern; upper decks are shorter
    const x0 = b.min.x + L * (0.07 + k * 0.012);
    const x1 = b.max.x - L * (0.2 + k * 0.035);
    return [x0, x1];
  };

  for (let k = 0; k < decks; k++) {
    const y = y0 + k * dh;
    const [x0, x1] = deckSpan(k);
    const len = x1 - x0;
    // floor slab (white cut edge) + back wall
    g.add(box(len, 0.18, depth, MAT.slab, (x0 + x1) / 2, y, zm));
    g.add(box(len, dh, 0.12, MAT.wall, (x0 + x1) / 2, y + dh / 2, zb));
    // ceiling light strip
    g.add(box(len * 0.96, 0.05, 0.12, MAT.lamp, (x0 + x1) / 2, y + dh - 0.12, zb + 0.3));
    g.add(box(len, 0.06, depth, MAT.ceiling, (x0 + x1) / 2, y + dh - 0.04, zm));
  }

  // Divide a deck into rooms and furnish them.
  const room = (k, fx0, fx1) => {
    const [x0, x1] = deckSpan(k);
    const a = x0 + (x1 - x0) * fx0, c = x0 + (x1 - x0) * fx1;
    const y = y0 + k * dh;
    g.add(box(0.12, dh, depth, MAT.divider, a, y + dh / 2, zm));
    return { a, c, y, cx: (a + c) / 2, w: c - a };
  };
  const label = (name, desc, r, dy = 0.6, extra = {}) => hot.push({ name, desc, pos: new THREE.Vector3(r.cx, r.y + dh * dy, zm), ...extra });

  // Deck 0: engine room.
  {
    const r = room(0, 0.0, 0.62);
    g.add(box(r.w, 0.02, depth * 0.98, MAT.steelDark, r.cx, r.y + 0.1, zm));
    for (let i = 0; i < 3; i++) {
      const ex = r.a + r.w * (0.2 + i * 0.28);
      const e = cyl(dh * 0.28, dh * 0.28, r.w * 0.2, MAT.steel, ex, r.y + dh * 0.38, zm, 18);
      e.rotation.z = Math.PI / 2;
      g.add(e);
      g.add(cyl(0.08, 0.08, dh * 0.6, MAT.gold, ex, r.y + dh * 0.7, zm - 0.2));
    }
    const shaft = cyl(0.12, 0.12, r.a - b.min.x + 0.5, MAT.steel, (b.min.x + r.a) / 2, r.y + dh * 0.3, zm);
    shaft.rotation.z = Math.PI / 2;
    g.add(shaft);
    label(T('引擎室', 'Engine Room'), T('三台柴电混合动力引擎，驱动船尾的双螺旋桨。', 'Three diesel-electric hybrid engines drive the twin propellers at the stern.'), r, 0.7);
    const r2 = room(0, 0.62, 1.0);
    for (let i = 0; i < 4; i++) g.add(box(r2.w * 0.18, dh * 0.5, depth * 0.5, MAT.steelDark, r2.a + r2.w * (0.15 + i * 0.23), r2.y + dh * 0.26, zb + depth * 0.3));
    label(T('补给仓库', 'Supply Hold'), T('储存食材与航行物资，可支撑 14 天远洋航行。', 'Food and supplies for 14 days on the open ocean.'), r2, 0.7);
  }

  // Deck 1: cabins.
  {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const r = room(1, i / n, (i + 1) / n);
      g.add(box(r.w * 0.96, 0.03, depth * 0.96, MAT.carpetBlue, r.cx, r.y + 0.1, zm));
      g.add(box(r.w * 0.55, dh * 0.18, depth * 0.55, MAT.bed, r.cx, r.y + dh * 0.18, zb + depth * 0.32));
      g.add(box(r.w * 0.55, dh * 0.08, 0.15, MAT.pillow, r.cx, r.y + dh * 0.3, zb + 0.15));
      const porthole = cyl(dh * 0.12, dh * 0.12, 0.04, MAT.lamp, r.cx, r.y + dh * 0.62, zb + 0.08, 14);
      porthole.rotation.x = Math.PI / 2;
      g.add(porthole);
    }
    hot.push({ name: T('标准海景客舱', 'Sea-View Cabins'), desc: T('一排排带圆形舷窗的客舱，每间都有大床和独立卫浴。', 'Rows of cabins with round portholes, each with a big bed and its own bathroom.'), pos: new THREE.Vector3((deckSpan(1)[0] + deckSpan(1)[1]) / 2, y0 + dh * 1.6, zm), suite: true });
  }

  // Deck 2: spa + indoor pool, then cabins.
  {
    const r = room(2, 0.0, 0.45);
    g.add(box(r.w * 0.96, 0.03, depth * 0.96, MAT.wood, r.cx, r.y + 0.1, zm));
    g.add(box(r.w * 0.6, dh * 0.12, depth * 0.6, MAT.water, r.cx, r.y + dh * 0.12, zm));
    g.add(box(r.w * 0.64, dh * 0.08, depth * 0.66, MAT.gold, r.cx, r.y + dh * 0.04, zm));
    for (let i = 0; i < 4; i++) g.add(box(r.w * 0.08, dh * 0.08, depth * 0.25, MAT.sofa, r.a + r.w * (0.1 + i * 0.27), r.y + dh * 0.1, zb + 0.3));
    for (let i = 0; i < 3; i++) g.add(cyl(0.2, 0.25, dh * 0.5, MAT.plant, r.a + r.w * (0.05 + i * 0.45), r.y + dh * 0.25, zb + 0.25, 8));
    label(T('SPA 水疗中心', 'SPA & Wellness'), T('室内恒温泳池、桑拿房与海景按摩室。', 'A heated indoor pool, saunas and sea-view massage rooms.'), r);
    const r2 = room(2, 0.45, 1.0);
    for (let i = 0; i < 4; i++) {
      const s = room(2, 0.45 + i * 0.1375, 0.45 + (i + 1) * 0.1375);
      g.add(box(s.w * 0.96, 0.03, depth * 0.96, MAT.carpetBlue, s.cx, s.y + 0.1, zm));
      g.add(box(s.w * 0.6, dh * 0.18, depth * 0.55, MAT.bed, s.cx, s.y + dh * 0.18, zb + depth * 0.32));
    }
    label(T('阳台客舱', 'Balcony Cabins'), T('带私人阳台的中层客舱。', 'Mid-deck cabins with private balconies.'), r2, 0.5);
  }

  // Deck 3: two-storey theatre.
  {
    const r = room(3, 0.08, 0.62);
    g.add(box(r.w * 0.96, 0.03, depth * 0.96, MAT.carpet, r.cx, r.y + 0.1, zm));
    g.add(box(r.w * 0.18, dh * 0.2, depth * 0.9, MAT.wood, r.a + r.w * 0.1, r.y + dh * 0.1, zm));
    g.add(box(0.1, dh * 0.85, depth * 0.9, MAT.red, r.a + 0.15, r.y + dh * 0.45, zm));
    for (let row = 0; row < 5; row++) {
      const sx = r.a + r.w * (0.32 + row * 0.13);
      g.add(box(r.w * 0.06, dh * (0.1 + row * 0.07), depth * 0.85, MAT.seat, sx, r.y + dh * (0.05 + row * 0.035), zm));
    }
    for (let i = 0; i < 3; i++) g.add(ball(0.18, MAT.lamp, r.a + r.w * (0.3 + i * 0.25), r.y + dh * 0.88, zm));
    label(T('海洋大剧院', 'Ocean Grand Theatre'), T('每晚上演原创海洋主题歌舞秀，可容纳 1,200 人。', 'An original ocean-themed song-and-dance show every night, seating 1,200.'), r);
    const r2 = room(3, 0.62, 1.0);
    g.add(box(r2.w * 0.96, 0.03, depth * 0.96, MAT.wood, r2.cx, r2.y + 0.1, zm));
    for (let i = 0; i < 3; i++) g.add(box(r2.w * 0.2, dh * 0.45, depth * 0.3, MAT.glass, r2.a + r2.w * (0.18 + i * 0.32), r2.y + dh * 0.3, zb + 0.4));
    label(T('免税精品街', 'Duty-Free Arcade'), T('珠宝、香水与纪念品商店。', 'Jewellery, perfume and souvenir shops.'), r2);
  }
  {
    const [x0] = deckSpan(0);
    room(3, 0.0, 0.08);
    void x0;
  }

  // Deck 4: domed grand restaurant.
  {
    const r = room(4, 0.15, 0.75);
    g.add(box(r.w * 0.96, 0.03, depth * 0.96, MAT.carpet, r.cx, r.y + 0.1, zm));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r.w * 0.28, 24, 12, Math.PI, Math.PI, 0, Math.PI / 2), MAT.gold);
    dome.material = MAT.gold;
    dome.scale.set(1, dh * 1.1 / (r.w * 0.28), depth / (r.w * 0.28) * 0.9);
    dome.position.set(r.cx, r.y + dh * 0.95, zm + depth * 0.45);
    g.add(dome);
    for (let i = 0; i < 4; i++) {
      const tx = r.a + r.w * (0.14 + i * 0.24);
      g.add(cyl(dh * 0.16, dh * 0.16, 0.06, MAT.wall, tx, r.y + dh * 0.28, zm, 18));
      g.add(cyl(0.05, 0.05, dh * 0.25, MAT.gold, tx, r.y + dh * 0.14, zm, 6));
      for (const s of [-1, 1]) g.add(box(dh * 0.1, dh * 0.2, dh * 0.1, MAT.sofa, tx + s * dh * 0.25, r.y + dh * 0.14, zm));
      g.add(ball(0.15, MAT.lamp, tx, r.y + dh * 0.75, zm));
    }
    label(T('金色穹顶餐厅', 'Golden Dome Restaurant'), T('挑高的穹顶主餐厅，可同时招待 800 位客人享用环球美食。', 'The soaring domed main restaurant, serving world cuisine to 800 guests at once.'), r, 0.5);
    const r2 = room(4, 0.0, 0.15);
    g.add(box(r2.w * 0.9, dh * 0.35, depth * 0.3, MAT.wood, r2.cx, r2.y + dh * 0.18, zb + 0.4));
    label(T('甜品吧', 'Dessert Bar'), T('现做冰淇淋与法式甜点。', 'Fresh ice cream and French pastries.'), r2, 0.55);
    room(4, 0.75, 1.0);
  }

  // Deck 5: lounge bar + owner's suite.
  {
    const r = room(5, 0.0, 0.5);
    g.add(box(r.w * 0.96, 0.03, depth * 0.96, MAT.wood, r.cx, r.y + 0.1, zm));
    const bar = new THREE.Mesh(new THREE.TorusGeometry(r.w * 0.18, 0.18, 8, 24, Math.PI), MAT.gold);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(r.cx, r.y + dh * 0.3, zm);
    g.add(bar);
    for (let i = 0; i < 5; i++) g.add(box(dh * 0.12, dh * 0.2, dh * 0.12, MAT.sofa, r.a + r.w * (0.1 + i * 0.2), r.y + dh * 0.12, zb + 0.35));
    label(T('星光酒廊', 'Starlight Lounge'), T('环形吧台与现场钢琴，夜晚可以透过落地窗看星空。', 'A round bar and live piano; at night the tall windows fill with stars.'), r, 0.55);
    const r2 = room(5, 0.5, 1.0);
    g.add(box(r2.w * 0.96, 0.03, depth * 0.96, MAT.carpet, r2.cx, r2.y + 0.1, zm));
    g.add(box(r2.w * 0.3, dh * 0.2, depth * 0.55, MAT.bed, r2.a + r2.w * 0.3, r2.y + dh * 0.18, zb + depth * 0.32));
    g.add(box(r2.w * 0.3, dh * 0.3, 0.1, MAT.gold, r2.a + r2.w * 0.3, r2.y + dh * 0.35, zb + 0.08));
    g.add(cyl(dh * 0.2, dh * 0.2, 0.06, MAT.gold, r2.a + r2.w * 0.72, r2.y + dh * 0.3, zm, 18));
    label(T('船东套房', "Owner's Suite"), T('最高层的顶级套房，私人管家 24 小时服务。点击进入参观。', 'The finest suite on the top deck, with a 24-hour private butler. Click to step inside.'), r2, 0.55, { suite: true });
  }

  g.traverse((o) => { if (o.isMesh) o.geometry.userData.shared = false; });
  return { group: g, hotspots: hot };
}
