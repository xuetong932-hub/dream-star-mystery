// Live displays for the navigation bridge. They read the real voyage state
// (ship position, speed, weather, upcoming biomes) and show radar contacts,
// the route chart, sonar, data and hazard alerts for what lies ahead:
// icebergs, mermaids, whales, the kraken, whirlpools, reefs...
import * as THREE from 'three';
import { BIOMES, biomeOf, chunkOf, CHUNK, hash, routeDepth } from './terrain.js';
import { T, EN } from './i18n.js';

const ZOOM_TITLE = EN ? { radar: '📡 Radar · targets within 500 m', chart: '🗺️ Electronic chart · route ahead', alert: '⚠️ Navigation alert', data: '📊 Ship status', sonar: '🔊 Multibeam sonar', ticker: '📰 Voyage broadcast' }
  : { radar: '📡 雷达 · 前方 500 米目标', chart: '🗺️ 电子海图 · 航线前瞻', alert: '⚠️ 航行警报', data: '📊 航行数据', sonar: '🔊 多波束声呐', ticker: '📰 航行广播' };

// What each sea area means for the bridge crew.
export const HAZ = {
  harbor:     { icon: '⚓', label: T('码头', 'Harbour'), col: '#9fd3ff', level: 0, n: 1, msg: T('航道畅通', 'channel clear') },
  tropical:   { icon: '🏝', label: T('岛屿', 'Island'), col: '#7be08a', level: 0, n: 2, msg: T('风景如画，可在甲板观光', 'picture-perfect scenery — enjoy it from the deck') },
  reef:       { icon: '🪸', label: T('浅滩', 'Shoal'), col: '#ffb36b', level: 1, n: 3, msg: T('水浅礁多，注意水深', 'shallow water and reefs — watch the depth') },
  rocks:      { icon: '🪨', label: T('暗礁', 'Rocks'), col: '#ffcf4d', level: 2, n: 5, msg: T('暗礁密布，请减速避礁', 'hidden rocks everywhere — slow down and steer clear') },
  mermaid:    { icon: '🧜', label: T('美人鱼', 'Mermaid'), col: '#ff8fd0', level: 1, n: 2, msg: T('发现美人鱼，请勿鸣笛惊扰', 'mermaids sighted — no horns, please') },
  whirlpool:  { icon: '🌀', label: T('漩涡', 'Whirlpool'), col: '#8fa6ff', level: 2, n: 2, msg: T('海面有漩涡，小心被卷入', 'whirlpools on the surface — mind you are not pulled in') },
  lighthouse: { icon: '🗼', label: T('灯塔', 'Lighthouse'), col: '#ffe98a', level: 0, n: 1, msg: T('请按灯标航行', 'follow the beacon') },
  trench:     { icon: '🐋', label: T('鲸鱼', 'Whales'), col: '#6fd6ff', level: 1, n: 3, msg: T('声呐探测到鲸鱼群，注意避让', 'sonar shows a pod of whales — give way') },
  ruins:      { icon: '🏛', label: T('遗迹', 'Ruins'), col: '#d6b4ff', level: 1, n: 1, msg: T('声呐发现海底沉没古城', 'sonar finds a sunken city on the sea bed') },
  kraken:     { icon: '🐙', label: T('海怪', 'Kraken'), col: '#ff4d4d', level: 3, n: 1, msg: T('海怪出没，全员一级戒备', 'kraken sighted — all hands on red alert') },
  glacier:    { icon: '🧊', label: T('冰山', 'Iceberg'), col: '#bff4ff', level: 2, n: 4, msg: T('浮冰密集，注意冰山，减速航行', 'thick pack ice and icebergs — slow ahead') },
};
const LEVEL_COL = ['#2fe07a', '#4fc3ff', '#ffb020', '#ff3b3b'];
const LEVEL_TXT = EN ? ['Normal', 'Notice', 'Caution', 'Alarm'] : ['正常', '提示', '注意', '警报'];

// Upcoming sea areas: [{ biome, start, dist }]
export function lookahead(x, range = 1500) {
  const out = [];
  for (let c = chunkOf(x); c * CHUNK < x + range; c++) {
    const b = biomeOf(c), start = c * CHUNK;
    if (out.length && out[out.length - 1].biome === b) continue;
    out.push({ biome: b, start, dist: Math.max(0, start - x) });
  }
  return out;
}
// Deterministic contacts (icebergs, whales...) for chunks around the ship.
function contacts(x, t) {
  const list = [];
  for (let c = chunkOf(x) - 1; c <= chunkOf(x + 600); c++) {
    const b = biomeOf(c), h = HAZ[b];
    for (let i = 0; i < h.n; i++) {
      let along = c * CHUNK + hash(c * 17.3 + i * 5.1) * CHUNK;
      let lat = (hash(c * 31.7 + i * 2.3) - 0.5) * 320;
      if (b === 'trench' || b === 'mermaid') { lat += Math.sin(t * 0.35 + i * 2) * 18; along += Math.cos(t * 0.25 + i) * 10; }
      if (Math.abs(lat) < 25) lat = 25 * Math.sign(lat || 1) + lat; // the ship's lane stays clear-ish
      list.push({ b, h, along, lat, dx: along - x });
    }
  }
  return list;
}
// The most pressing thing ahead (highest level, nearest first).
export function nextHazard(x) {
  const la = lookahead(x, 1400);
  const cur = la[0];
  const ahead = la.slice(1).filter((a) => HAZ[a.biome].level >= 1);
  return { cur, next: ahead[0] || la[1] || cur, list: la };
}

export class BridgeDisplays {
  constructor(nav) {
    this.nav = nav || (() => ({ x: 600, speed: 14, weather: T('☀️ 晴天', '☀️ Sunny'), state: 'sail' }));
    this.c = {}; this.tex = {};
    for (const [k, w, h] of [['radar', 512, 512], ['chart', 512, 320], ['alert', 512, 320], ['data', 512, 320], ['sonar', 512, 320], ['ticker', 2048, 96]]) {
      // drawn at 2x so the screens stay sharp when opened full-screen
      const S = k === 'ticker' ? 1 : 2;
      const cv = document.createElement('canvas'); cv.width = w * S; cv.height = h * S;
      cv.getContext('2d').setTransform(S, 0, 0, S, 0, 0);
      this.c[k] = cv;
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      this.tex[k] = t;
    }
    this.acc = 1; this.tickX = 0;
    this.update(0, 1);
  }
  mat(k) {
    const m = new THREE.MeshBasicMaterial({ map: this.tex[k], toneMapped: false });
    m.userData.screen = k;
    return m;
  }

  // Full-screen view of one display; it keeps updating live. Click, Esc or
  // the close button returns to the bridge.
  zoom(k) {
    if (this.zoomEl || !this.c[k]) return;
    const src = this.c[k];
    const el = document.createElement('div');
    el.id = 'screen-zoom';
    el.innerHTML = `<div class="sz-bar"><span>${ZOOM_TITLE[k] || ''}</span><button class="sz-x">${T('✕ 关闭 (Esc)', '✕ Close (Esc)')}</button></div><canvas></canvas><div class="sz-tip">${T('点击任意处返回驾驶台', 'Click anywhere to return to the bridge')}</div>`;
    Object.assign(el.style, { position: 'fixed', inset: '0', zIndex: 60, background: 'rgba(2,8,16,0.94)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out', fontFamily: '"Microsoft YaHei", sans-serif' });
    const bar = el.querySelector('.sz-bar');
    Object.assign(bar.style, { position: 'absolute', top: '0', left: '0', right: '0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 18px', color: '#7fd4ff', fontSize: '18px', fontWeight: 'bold', letterSpacing: '1px' });
    Object.assign(el.querySelector('.sz-x').style, { background: '#0c2236', color: '#cfeaff', border: '1px solid #2f6a96', borderRadius: '6px', padding: '6px 14px', fontSize: '14px', cursor: 'pointer' });
    Object.assign(el.querySelector('.sz-tip').style, { position: 'absolute', bottom: '12px', color: '#5f8fb0', fontSize: '13px' });
    const cv = el.querySelector('canvas'), cx = cv.getContext('2d');
    Object.assign(cv.style, { border: '2px solid #1f4a6e', borderRadius: '6px', boxShadow: '0 0 40px rgba(60,180,255,0.25)' });
    const fit = () => {
      const r = src.width / src.height, mw = innerWidth * 0.94, mh = innerHeight - 110;
      const w = Math.min(mw, mh * r), h = w / r, d = devicePixelRatio || 1;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    };
    fit();
    let raf = 0;
    const draw = () => { cx.imageSmoothingQuality = 'high'; cx.drawImage(src, 0, 0, cv.width, cv.height); raf = requestAnimationFrame(draw); };
    draw();
    const close = () => {
      cancelAnimationFrame(raf); el.remove(); this.zoomEl = null;
      removeEventListener('keydown', key, true); removeEventListener('resize', fit);
    };
    // swallow keys while open so Esc doesn't also leave the room
    const key = (e) => { e.stopImmediatePropagation(); if (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'Space') close(); };
    addEventListener('keydown', key, true);
    addEventListener('resize', fit);
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', close);
    document.body.appendChild(el);
    this.zoomEl = el;
  }

  update(t, dt) {
    this.tickX += dt * 140;
    this.acc += dt;
    this.drawTicker(t);
    this.tex.ticker.needsUpdate = true;
    if (this.acc < 0.08) return; // ~12 fps for the screens
    this.acc = 0;
    const n = this.nav();
    this.state = n;
    this.hz = nextHazard(n.x);
    this.drawRadar(t, n); this.drawChart(n); this.drawAlert(t, n); this.drawData(n); this.drawSonar(t, n);
    for (const k of ['radar', 'chart', 'alert', 'data', 'sonar']) this.tex[k].needsUpdate = true;
  }

  // a line for the captain based on what is ahead
  captainLine() {
    const n = this.state || this.nav(), hz = this.hz || nextHazard(n.x);
    const h = HAZ[hz.next.biome], cur = HAZ[hz.cur.biome];
    if (n.state === 'whirl') return T('抓稳了！我们正被漩涡卷住，引擎全速——马上冲出去！', "Hold on! We're caught in the whirlpool — engines at full, we'll break out any moment!");
    if (n.state === 'anchor') return T('主机检修中，我们暂时抛锚，请大家稍安勿躁。', "The main engine is under repair, so we're at anchor for now. Please bear with us.");
    if (hz.next.dist < 5 && HAZ[hz.next.biome].level >= 2) return T(`我们正在驶入${BIOMES[hz.next.biome].name}——${HAZ[hz.next.biome].msg}！请留意雷达屏上的目标。`, `We're entering ${BIOMES[hz.next.biome].name} — ${HAZ[hz.next.biome].msg}! Keep an eye on the radar.`);
    if (cur.level >= 2) return T(`我们正在穿越${BIOMES[hz.cur.biome].name}——${cur.msg}！请留意雷达屏上的目标。`, `We're crossing ${BIOMES[hz.cur.biome].name} — ${cur.msg}! Keep an eye on the radar.`);
    const d = Math.round(hz.next.dist), name = BIOMES[hz.next.biome].name, kn = (n.speed * 1.2).toFixed(1);
    if (h.level >= 3) return T(`注意！前方 ${d} 米就是${name}，雷达上那个红色大目标就是海怪！全员一级戒备，请抓稳扶好！`, `Attention! ${name} is ${d} m ahead — that big red blip on the radar is the kraken! Red alert, everyone hold on tight!`);
    if (h.level >= 2) return T(`前方 ${d} 米进入${name}。${h.msg}——我已下令把航速降到 ${kn} 节以下。`, `${name} in ${d} m: ${h.msg} — I've ordered us below ${kn} knots.`);
    return T(`前方 ${d} 米是${name}：${h.msg}。目前航速 ${kn} 节，一切尽在掌握。`, `${name} is ${d} m ahead: ${h.msg}. We're making ${kn} knots — all under control.`);
  }

  frame(x, title, w, h) {
    x.fillStyle = '#04101c'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#0c2236'; x.fillRect(0, 0, w, 34);
    x.fillStyle = '#7fd4ff'; x.font = 'bold 20px "Microsoft YaHei", sans-serif'; x.textBaseline = 'middle';
    x.fillText(title, 12, 17);
    x.strokeStyle = '#1f4a6e'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2);
  }

  drawRadar(t, n) {
    const cv = this.c.radar, x = cv.getContext('2d'), W = 512, cx = 256, cy = 330, R = 300, RANGE = 500, s = R / RANGE;
    x.fillStyle = '#021208'; x.fillRect(0, 0, W, W);
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#031d0e'; x.fillRect(0, 0, W, W);
    x.strokeStyle = 'rgba(60,255,140,0.35)'; x.lineWidth = 1.5;
    for (let r = 100; r <= RANGE; r += 100) { x.beginPath(); x.arc(cx, cy, r * s, 0, Math.PI * 2); x.stroke(); }
    for (let a = 0; a < 12; a++) { const q = (a / 12) * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(q) * R, cy + Math.sin(q) * R); x.stroke(); }
    // sweep
    const sw = (t * 1.6) % (Math.PI * 2);
    const g = x.createConicGradient(sw - Math.PI / 2 - 0.6, cx, cy);
    g.addColorStop(0, 'rgba(60,255,140,0)'); g.addColorStop(0.095, 'rgba(60,255,140,0.45)'); g.addColorStop(0.1, 'rgba(60,255,140,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
    // biome bands ahead (faint), then contacts
    for (const a of lookahead(n.x, RANGE + 100)) {
      const y0 = cy - (a.start - n.x) * s;
      x.fillStyle = HAZ[a.biome].col + '18'; x.fillRect(0, y0 - CHUNK * s, W, CHUNK * s);
    }
    x.font = '22px "Segoe UI Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const k of contacts(n.x, t)) {
      if (k.dx < -150 || k.dx > RANGE) continue;
      const px = cx + k.lat * s, py = cy - k.dx * s;
      const ang = Math.atan2(py - cy, px - cx) + Math.PI / 2;
      const since = ((sw - ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const glow = 0.35 + 0.65 * Math.max(0, 1 - since / 3);
      x.globalAlpha = glow;
      x.fillStyle = k.h.col; x.beginPath(); x.arc(px, py, k.b === 'kraken' ? 14 : k.b === 'glacier' ? 9 : 6, 0, Math.PI * 2); x.fill();
      x.globalAlpha = Math.min(1, glow + 0.2);
      x.fillText(k.h.icon, px, py - 18);
      if (k.h.level >= 2 && k.dx > 0 && k.dx < 260) { x.strokeStyle = LEVEL_COL[k.h.level]; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 20 + Math.sin(t * 6) * 4, 0, Math.PI * 2); x.stroke(); }
    }
    x.globalAlpha = 1;
    // own ship
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(cx, cy - 14); x.lineTo(cx - 8, cy + 10); x.lineTo(cx + 8, cy + 10); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.6)'; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(cx, cy - 14); x.lineTo(cx, cy - R); x.stroke(); x.setLineDash([]);
    x.restore();
    x.fillStyle = '#3cff8c'; x.font = 'bold 18px monospace'; x.textAlign = 'left'; x.textBaseline = 'top';
    x.fillText('RADAR  X-BAND  500m', 12, 10);
    x.fillText(`HDG 090°  ${(n.speed * 1.2).toFixed(1)} kn`, 12, 34);
    x.textAlign = 'right';
    const near = contacts(n.x, t).filter((k) => k.dx > 0 && k.dx < RANGE).sort((a, b) => a.dx - b.dx)[0];
    if (near) { x.fillStyle = near.h.col; x.fillText(T(`最近目标 ${near.h.label} ${Math.round(near.dx)}m`, `Nearest: ${near.h.label} ${Math.round(near.dx)}m`), 500, 10); }
  }

  drawChart(n) {
    const cv = this.c.chart, x = cv.getContext('2d'), W = 512, H = 320;
    this.frame(x, T('电子海图 · 航线前瞻 1.2 km', 'Electronic chart · 1.2 km ahead'), W, H);
    const x0 = 40, span = 1200, sx = (W - 60) / span, y = 190;
    x.fillStyle = '#123b5c'; x.fillRect(0, 34, W, H - 34);
    const la = lookahead(n.x - 150, span + 150);
    for (const a of la) {
      const ax = x0 + (a.start - n.x) * sx, bw = CHUNK * sx;
      x.fillStyle = HAZ[a.biome].col + '55'; x.fillRect(ax, 70, Math.max(bw, 2), 200);
    }
    // merge consecutive identical biomes for labels
    const seen = new Set();
    x.font = 'bold 15px "Microsoft YaHei", sans-serif'; x.textAlign = 'left'; x.textBaseline = 'top';
    for (const a of lookahead(n.x, span)) {
      const ax = Math.max(x0, x0 + (a.start - n.x) * sx);
      if (seen.has(a.start) || ax > W - 60) continue; seen.add(a.start);
      x.fillStyle = '#ffffff'; x.fillText(`${HAZ[a.biome].icon}${HAZ[a.biome].label}`, ax + 3, 76 + (seen.size % 2) * 24);
      x.fillStyle = '#cfe8ff'; x.font = '13px monospace'; x.fillText(a.dist ? `${Math.round(a.dist)}m` : T('当前', 'now'), ax + 3, 246); x.font = 'bold 15px "Microsoft YaHei", sans-serif';
    }
    // route line and ship
    x.strokeStyle = '#ff6a3c'; x.lineWidth = 3; x.setLineDash([10, 6]); x.beginPath(); x.moveTo(x0, y); x.lineTo(W - 10, y); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(x0 + 14, y); x.lineTo(x0 - 6, y - 9); x.lineTo(x0 - 6, y + 9); x.closePath(); x.fill();
    x.fillStyle = '#9fd3ff'; x.font = '14px monospace'; x.fillText(T(`本船 ${Math.floor(n.x)} m`, `Own ship ${Math.floor(n.x)} m`), 8, 290);
  }

  drawAlert(t, n) {
    const cv = this.c.alert, x = cv.getContext('2d'), W = 512, H = 320;
    const hz = this.hz, cur = HAZ[hz.cur.biome], nx = HAZ[hz.next.biome];
    let level = Math.max(cur.level, hz.next.dist < 260 ? nx.level : Math.min(nx.level, 1));
    if (n.state === 'whirl') level = 3;
    if (n.state === 'anchor') level = Math.max(level, 2);
    this.frame(x, T('航行警报 NAVIGATION ALERT', 'NAVIGATION ALERT'), W, H);
    const blink = level >= 2 && Math.sin(t * 7) > 0;
    x.fillStyle = blink ? LEVEL_COL[level] : '#0c2236'; x.fillRect(12, 44, W - 24, 58);
    x.fillStyle = blink ? '#000000' : LEVEL_COL[level];
    x.font = 'bold 30px "Microsoft YaHei", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(`${level >= 3 ? '🚨' : level >= 2 ? '⚠' : 'ℹ'} ${T('警戒等级：', 'Alert level: ')}${LEVEL_TXT[level]}`, W / 2, 74);
    x.textAlign = 'left'; x.font = 'bold 22px "Microsoft YaHei", sans-serif';
    let msg;
    if (n.state === 'whirl') msg = T('🌀 本船已被漩涡卷入！全速脱离中', '🌀 Caught in a whirlpool! Breaking out at full speed');
    else if (n.state === 'anchor') msg = T('⚓ 主机检修，本船抛锚中', '⚓ Engine repairs — at anchor');
    else msg = `${cur.icon} ${T('当前海域：', 'Now in: ')}${BIOMES[hz.cur.biome].name}`;
    x.fillStyle = '#ffffff'; x.fillText(msg, 18, 128);
    x.fillStyle = cur.level >= 2 ? LEVEL_COL[cur.level] : '#9fd3ff'; x.font = '18px "Microsoft YaHei", sans-serif'; x.fillText(cur.msg, 18, 158);
    x.fillStyle = '#24425e'; x.fillRect(12, 178, W - 24, 2);
    const eta = n.speed > 0.5 ? T(`${Math.round(hz.next.dist / n.speed)} 秒`, `${Math.round(hz.next.dist / n.speed)} s`) : '—';
    x.fillStyle = LEVEL_COL[nx.level]; x.font = 'bold 22px "Microsoft YaHei", sans-serif';
    x.fillText(T(`前方 ${Math.round(hz.next.dist)} m：${nx.icon} ${BIOMES[hz.next.biome].name}`, `${Math.round(hz.next.dist)} m ahead: ${nx.icon} ${BIOMES[hz.next.biome].name}`), 18, 204);
    x.fillStyle = '#cfe8ff'; x.font = '18px "Microsoft YaHei", sans-serif';
    x.fillText(T(`${nx.msg}  · 预计 ${eta} 后抵达`, `${nx.msg}  · ETA ${eta}`), 18, 234);
    // little queue of the following areas
    x.font = '16px "Microsoft YaHei", sans-serif';
    hz.list.slice(1, 5).forEach((a, i) => { x.fillStyle = HAZ[a.biome].col; x.fillText(`${HAZ[a.biome].icon} ${BIOMES[a.biome].name} ${Math.round(a.dist)}m`, 18 + (i % 2) * 245, 266 + Math.floor(i / 2) * 24); });
  }

  drawData(n) {
    const cv = this.c.data, x = cv.getContext('2d'), W = 512, H = 320;
    this.frame(x, T('航行数据 SHIP STATUS', 'SHIP STATUS'), W, H);
    const depth = -routeDepth(n.x) * 20;
    const wind = { sunny: 8, cloudy: 14, rain: 19, storm: 42, fog: 5, snow: 16, sunset: 9, night: 7, rainbow: 10 }[n.wkey] ?? 10;
    const rows = [
      [T('航向 HDG', 'HDG'), T('090.0° 正东', '090.0° E'), '#2fe07a'], [T('航速 SPD', 'SPD'), T(`${(n.speed * 1.2).toFixed(1)} 节`, `${(n.speed * 1.2).toFixed(1)} kn`), '#2fe07a'],
      [T('航程 DIST', 'DIST'), `${Math.floor(n.x).toLocaleString()} m`, '#4fc3ff'], [T('水深 DEPTH', 'DEPTH'), `${Math.round(depth)} m`, depth < 200 ? '#ffb020' : '#4fc3ff'],
      [T('天气 WX', 'WX'), n.weather || '—', '#ffd34d'], [T('风速 WIND', 'WIND'), T(`${wind} 节`, `${wind} kn`), wind > 30 ? '#ff3b3b' : '#ffd34d'],
      [T('主机 ENGINE', 'ENGINE'), n.state === 'anchor' ? T('检修 ⚠', 'REPAIR ⚠') : T('正常 ✓', 'OK ✓'), n.state === 'anchor' ? '#ff3b3b' : '#2fe07a'], [T('自动舵 AUTO', 'AUTOPILOT'), n.state === 'sail' ? 'ON' : 'MANUAL', '#ff8fd0'],
    ];
    x.textBaseline = 'middle';
    rows.forEach(([k, v, col], i) => {
      const cx = 16 + (i % 2) * 248, cy = 62 + Math.floor(i / 2) * 64;
      x.fillStyle = '#0c2236'; x.fillRect(cx, cy - 24, 236, 56);
      x.fillStyle = '#7fa8c8'; x.font = '15px "Microsoft YaHei", sans-serif'; x.textAlign = 'left'; x.fillText(k, cx + 8, cy - 8);
      x.fillStyle = col; x.font = 'bold 22px "Microsoft YaHei", monospace'; x.fillText(v, cx + 8, cy + 16);
    });
  }

  drawSonar(t, n) {
    const cv = this.c.sonar, x = cv.getContext('2d'), W = 512, H = 320;
    this.frame(x, T('多波束声呐 · 前方海底剖面', 'Multibeam sonar · sea-bed profile ahead'), W, H);
    const span = 600, sx = W / span, top = 70, sy = 4.2;
    x.fillStyle = '#062038'; x.fillRect(0, top, W, H - top);
    x.fillStyle = '#4fc3ff'; x.fillRect(0, top, W, 2);
    x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= 128; i++) { const d = (i / 128) * span; x.lineTo(d * sx, top + -routeDepth(n.x + d) * sy); }
    x.lineTo(W, H); x.closePath();
    const g = x.createLinearGradient(0, top, 0, H); g.addColorStop(0, '#c98a3a'); g.addColorStop(1, '#4a2a10');
    x.fillStyle = g; x.fill();
    x.font = '22px "Segoe UI Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const k of contacts(n.x, t)) {
      if (k.dx < 0 || k.dx > span) continue;
      const px = k.dx * sx, floor = top + -routeDepth(k.along) * sy;
      let py = top - 10;
      if (k.b === 'trench') py = top + 40 + Math.sin(t + k.lat) * 10;
      else if (k.b === 'kraken') py = floor - 26;
      else if (k.b === 'ruins' || k.b === 'reef' || k.b === 'rocks') py = floor - 14;
      else if (k.b === 'mermaid') py = top + 14;
      x.fillText(k.h.icon, px, py);
    }
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(6, top - 4); x.lineTo(26, top - 4); x.lineTo(22, top + 4); x.lineTo(10, top + 4); x.closePath(); x.fill();
    x.fillStyle = '#9fd3ff'; x.font = '14px monospace'; x.textAlign = 'left';
    for (let d = 0; d <= span; d += 100) x.fillText(`${d}m`, d * sx + 2, H - 10);
  }

  drawTicker(t) {
    const cv = this.c.ticker, x = cv.getContext('2d'), W = 2048, H = 96;
    x.fillStyle = '#050505'; x.fillRect(0, 0, W, H);
    const n = this.state || this.nav(), hz = this.hz || nextHazard(n.x);
    const nx = HAZ[hz.next.biome], cur = HAZ[hz.cur.biome];
    const col = LEVEL_COL[Math.max(cur.level, nx.level)];
    const text = EN ? `  ${cur.icon} Now in: ${BIOMES[hz.cur.biome].name} · ${cur.msg}     ▶ ${Math.round(hz.next.dist)} m ahead: ${nx.icon} ${BIOMES[hz.next.biome].name} · ${nx.msg}     ${n.weather || ''} · ${(n.speed * 1.2).toFixed(1)} kn     `
      : `  ${cur.icon} 当前海域：${BIOMES[hz.cur.biome].name} · ${cur.msg}     ▶ 前方 ${Math.round(hz.next.dist)} 米：${nx.icon} ${BIOMES[hz.next.biome].name} · ${nx.msg}     ${n.weather || ''} · 航速 ${(n.speed * 1.2).toFixed(1)} 节     `;
    x.font = 'bold 58px "Microsoft YaHei", sans-serif'; x.textBaseline = 'middle';
    const tw = x.measureText(text).width;
    const off = -(this.tickX % tw);
    x.fillStyle = col;
    for (let p = off; p < W; p += tw) x.fillText(text, p, H / 2 + 2);
    // LED dot mask
    x.fillStyle = 'rgba(0,0,0,0.35)';
    for (let yy = 0; yy < H; yy += 4) x.fillRect(0, yy, W, 1);
  }
}
