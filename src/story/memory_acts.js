// 凶手回忆 · 动手情景 (memory acts): inside a killer's memory replay, every thing the killers really
// did is played in its own close-up panel. Your own act you do with your hands (drag, turn, time it);
// a partner's act plays by itself in the same panel while you watch.
// openAct(id, { auto }) → Promise of the result: 'clean' (steady hands: suspicion −1 the first time),
// 'ok' (no score), 'slip' (a visible mistake: +1) or 'skip'. game.js turns that into suspicion.
// Design: 设计/凶手回忆情景_设计.md · art: assets/minigame/memory/
import { T } from '../i18n.js';
import { play } from '../sfx.js';
import { openPiano, closePianoNow } from '../minigames/piano.js';
import { ctx as fCtx, noise as fNoise, tone as fTone, thud as fThud } from '../minigames/foley.js';

const A = 'assets/minigame/memory/';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let cur = null;                  // the panel that is open
export const actOpen = () => !!cur;
export const closeAct = () => cur?.finish('skip');

// ---------- the panel ----------
function panel({ time, place }) {
  const ov = el('div', 'ma');
  ov.innerHTML = `<div class="ma-box"><div class="ma-tag"><b>● ${T('记忆', 'MEMORY')}</b> ${time} · ${place}</div><div class="ma-cap"><p></p><i></i></div></div>`;
  document.body.append(ov);
  requestAnimationFrame(() => ov.classList.add('on'));
  const box = ov.querySelector('.ma-box'), capP = ov.querySelector('.ma-cap p'), hintI = ov.querySelector('.ma-cap i');
  let alive = true, finish;
  const done = new Promise((res) => { finish = (r) => { if (!alive) return; alive = false; cur = null; ov.classList.remove('on'); setTimeout(() => ov.remove(), 500); res(r); }; });
  const P = {
    ov, box, done, finish,
    get alive() { return alive; },
    tag(time, place) { box.querySelector('.ma-tag').innerHTML = `<b>● ${T('记忆', 'MEMORY')}</b> ${time} · ${place}`; },
    cap(t) { capP.innerHTML = t || ''; capP.classList.remove('in'); void capP.offsetWidth; capP.classList.add('in'); },
    hint(t) { hintI.textContent = t ? `🎯 ${t}` : ''; },
    wait: (ms) => sleep(ms),
    // place an element on the 16:9 stage: x, y, w in % of the stage (y = top unless bottom given)
    add(node, { x = 0, y, bottom, w, h, z = 2, cls } = {}) {
      Object.assign(node.style, { left: x + '%', width: w != null ? w + '%' : '', height: h != null ? h + '%' : '', zIndex: z });
      if (bottom != null) node.style.bottom = bottom + '%'; else node.style.top = (y ?? 0) + '%';
      if (cls) node.classList.add(...cls.split(' '));
      box.append(node); return node;
    },
    img(name, o) { const i = el('img', 'ma-it'); i.src = A + name; i.draggable = false; return P.add(i, o); },
    // a click on the caption (or the button) moves on
    next(label = T('继续', 'Continue')) {
      const b = el('button', 'ma-btn', label); box.append(b);
      return new Promise((res) => { b.onclick = () => { b.remove(); play('click', { vol: 0.5 }); res(); }; if (P.auto) setTimeout(() => b.onclick?.(), 2600); });
    },
    flash() { const f = el('div', 'ma-flash'); box.append(f); setTimeout(() => f.remove(), 800); play('metalClick', { vol: 0.8 }); },
    // drag an item onto a target element; resolves when it lands. Auto mode: it moves by itself.
    drag(item, target, { pad = 0 } = {}) {
      item.classList.add('ma-drag');
      const tgt = target; tgt.classList.add('ma-tgt');
      return new Promise((res) => {
        const land = () => { item.classList.remove('ma-drag', 'held'); tgt.classList.remove('ma-tgt'); item.onpointerdown = null; res(); };
        if (P.auto) {
          setTimeout(() => {
            const a = item.getBoundingClientRect(), b = tgt.getBoundingClientRect();
            item.style.transition = 'transform 1.1s ease-in-out';
            item.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.6)`;
            setTimeout(land, 1150);
          }, 700);
          return;
        }
        item.onpointerdown = (e) => {
          e.preventDefault(); item.setPointerCapture(e.pointerId); item.classList.add('held'); item.style.transition = 'none';
          const sx = e.clientX, sy = e.clientY;
          item.onpointermove = (m) => { P.moved = performance.now(); item.style.transform = `translate(${m.clientX - sx}px, ${m.clientY - sy}px) scale(1.04)`; };
          item.onpointerup = (u) => {
            item.onpointermove = item.onpointerup = null; item.classList.remove('held');
            const b = tgt.getBoundingClientRect();
            const hit = u.clientX > b.left - pad && u.clientX < b.right + pad && u.clientY > b.top - pad && u.clientY < b.bottom + pad;
            if (hit) land();
            else { item.style.transition = 'transform .35s'; item.style.transform = ''; play('select', { vol: 0.3 }); }
          };
        };
      });
    },
  };
  return P;
}

// ---------- the pose and the photograph (shared by Zhe's and Hamid's acts) ----------
const POSES = {
  wine: { img: 'zhe_pose_wine.png', name: T('举着红酒杯望海', 'A glass of red, looking out to sea') },
  curtain: { img: 'zhe_pose_curtain.png', name: T('一手拉开窗帘', 'Holding the curtain aside') },
  phone: { img: 'zhe_pose_phone.png', name: T('侧身打电话', 'Turned away, on the phone') },
};
const WIN = { x: 50.6, y: 44.3, w: 16.0, h: 15.9 };        // the lit suite window in window_view_bg.jpg (% of the picture)
// the view from the restaurant: the picture plus a tiny "Victor" in the lit window
function windowWorld(pose) {
  const w = el('div', 'ma-world');
  w.innerHTML = `<img class="ma-bgimg" src="${A}window_view_bg.jpg" draggable="false"><div class="ma-win" style="left:${WIN.x}%;top:${WIN.y}%;width:${WIN.w}%;height:${WIN.h}%"><img src="${A + POSES[pose].img}" draggable="false"></div>`;
  return w;
}
// the print that comes out of it: the window, close, with the date stamp in the corner
function printPhoto(P, pose, hm) {
  const ph = P.add(el('div', 'ma-photo'), { x: 30, y: 9, w: 40, z: 6 });
  ph.innerHTML = `<img class="fr" src="${A}photo_frame.png" draggable="false"><div class="in"></div><b class="stamp">'26 12 02&nbsp; ${hm}</b>`;
  const view = windowWorld(pose); view.classList.add('zoom'); ph.querySelector('.in').append(view);
  return ph;
}

// ---------- 9 · the dressing gown and the watch, then the pose at the window (Zhe) ----------
async function actGown(P) {
  const bg = P.add(el('div', 'ma-bg suite-lit'), { x: 0, y: 0, w: 100, h: 100, z: 0 });
  bg.style.backgroundImage = `url(${A}suite_dark_bg.jpg)`;
  const fig = P.add(el('div', 'ma-fig'), { x: 22, bottom: 3, w: 20, h: 84, z: 3 });
  fig.innerHTML = `<div class="a"><img src="${A}zhe_vest.png" draggable="false"></div><img class="b" src="${A}zhe_gown_base.png" draggable="false">`;
  const gown = P.img('gown.png', { x: 70, y: 6, h: 74, z: 4, cls: 'hang' });
  const watch = P.img('watch.png', { x: 52, y: 62, w: 10, z: 5 });
  P.cap(T('21:05。灯早就亮了。维克多的睡袍挂在门后，他的金表放在床头柜上。', '21:05. The lights have long been back. Victor\'s dressing gown hangs behind the door; his gold watch lies on the nightstand.'));
  P.hint(T('把手表拖到阿哲的手腕上', 'Drag the watch onto Zhe\'s wrist'));
  await P.drag(watch, fig, { pad: 30 });
  play('metalClick', { vol: 0.5 });
  watch.remove();
  const onWrist = el('img', 'ma-wrist'); onWrist.src = A + 'watch.png'; fig.querySelector('.a').append(onWrist);
  P.cap(T('你把表扣在了右手——和你自己平时一样，想都没想。', 'You buckle it on your right wrist — the way you always do, without a thought.'));
  P.hint(T('把睡袍拖到他身上', 'Drag the gown onto him'));
  await P.drag(gown, fig, { pad: 30 });
  play('cloth', { vol: 0.8 });
  gown.classList.add('gone'); onWrist.remove(); fig.classList.add('dressed');
  P.cap(T('睡袍很大，袖口一直盖到手背。镜子里的人，背影和维克多有七分像。', 'The gown is big on you; the cuffs come down over your hands. From behind, the man in the mirror could almost be Victor.'));
  // the pose: pick one; the camera across the way will keep it
  P.hint(T('选一个姿势——对面餐厅的相机会拍下它', 'Choose a pose — the camera across the way will keep it'));
  let pose = 'curtain';
  const pick = P.add(el('div', 'ma-poses'), { x: 52, y: 14, w: 44, z: 6 });
  pick.innerHTML = Object.entries(POSES).map(([k, p]) => `<button data-p="${k}"><img src="${A + p.img}" draggable="false"><span>${p.name}</span></button>`).join('');
  const show = (k) => { pose = k; fig.querySelector('.b').src = A + POSES[k].img; pick.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === k)); play('cloth', { vol: 0.4 }); };
  pick.querySelectorAll('button').forEach((b) => (b.onclick = () => show(b.dataset.p)));
  if (P.auto) { await P.wait(900); show('wine'); await P.wait(900); show('curtain'); }
  await P.next(T('就这样，站到窗前', 'That\'s it — to the window'));
  pick.remove();
  // across the way: Hamid's flash
  P.box.classList.add('fade'); await P.wait(600);
  [bg, fig].forEach((n) => n.remove());
  const world = P.add(windowWorld(pose), { x: 0, y: 0, w: 100, h: 100, z: 1 });
  P.tag('21:10', T('从金色穹顶餐厅望过去', 'Seen from the Golden Dome Restaurant'));
  P.box.classList.remove('fade');
  P.hint('');
  P.cap(T('21:10。对面金色穹顶的餐厅里，有人举起了相机。', '21:10. In the golden-domed restaurant across the way, someone raises a camera.'));
  await P.wait(2200);
  P.flash(); await P.wait(900);
  world.classList.add('dim');
  printPhoto(P, pose, '21:10');
  P.cap(T('照片里的「维克多」，还活着。<br><small>你把手表戴在了右手——维克多一向戴在左手。你没有想起来。</small>', 'In the photograph, "Victor" is still alive.<br><small>You wore the watch on your right wrist — Victor always wore his on the left. It never crossed your mind.</small>'));
  await P.next();
  return { result: 'ok', pose };
}

// ---------- 10 · 21:10, the shutter (Hamid) ----------
async function actPhoto(P, { pose = 'curtain' } = {}) {
  const stage = P.add(el('div', 'ma-cam'), { x: 0, y: 0, w: 100, h: 100, z: 1 });
  const world = windowWorld(pose); stage.append(world);
  const vf = P.img('viewfinder.jpg', { x: 0, y: 0, w: 100, h: 100, z: 4, cls: 'vf' });
  const hud = P.add(el('div', 'ma-camhud'), { x: 25, y: 4, w: 50, z: 8 });
  hud.innerHTML = `<b class="clk">21:09:40</b><label>${T('对焦', 'Focus')} <input type="range" min="0" max="100" value="12"></label><button class="ma-btn shut">📷 ${T('快门（空格）', 'Shutter (Space)')}</button>`;
  const focusIn = hud.querySelector('input'), clk = hud.querySelector('.clk'), shut = hud.querySelector('.shut');
  P.cap(T('21:09。灯早就亮了，餐厅里又热闹起来。你在窗边坐定，对面就是船东套房的窗户。', '21:09. The lights have long been back and the restaurant is lively again. You settle by the window; across the way is the owner\'s suite.'));
  P.hint(T('拖动画面对准亮着的窗户 → 调好对焦 → 21:10 整按下快门', 'Drag the view onto the lit window → set the focus → press the shutter at exactly 21:10'));
  // the view: a zoomed picture you pan by dragging; focus blurs it; the clock runs
  const Z = 2.6, target = 63;
  let px = -18, py = 10, sec = 40, shot = null;
  const aim = () => {                               // how far the window's centre is from the middle of the frame (in % of the stage)
    const cx = (WIN.x + WIN.w / 2 - 50) * Z + px, cy = (WIN.y + WIN.h / 2 - 50) * Z + py;
    return Math.hypot(cx, cy);
  };
  const draw = () => {
    world.style.transform = `translate(${px}%, ${py}%) scale(${Z})`;
    world.style.filter = `blur(${(Math.abs(+focusIn.value - target) / 9).toFixed(2)}px)`;
    clk.textContent = `21:${sec >= 60 ? '10' : '09'}:${String(sec % 60).padStart(2, '0')}`;
    clk.classList.toggle('now', sec >= 60 && sec < 65);
  };
  // start so the window sits off to one side
  px = -((WIN.x + WIN.w / 2 - 50) * Z) - 22; py = -((WIN.y + WIN.h / 2 - 50) * Z) + 12; draw();
  stage.onpointerdown = (e) => {
    if (P.auto) return;
    stage.setPointerCapture(e.pointerId);
    const r = stage.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, ox = px, oy = py;
    stage.onpointermove = (m) => { px = ox + ((m.clientX - sx) / r.width) * 100; py = oy + ((m.clientY - sy) / r.height) * 100; draw(); };
    stage.onpointerup = () => { stage.onpointermove = stage.onpointerup = null; };
  };
  focusIn.oninput = draw;
  const press = () => { if (shot == null && P.alive) { shot = sec; } };
  shut.onclick = press;
  const key = (e) => { if (e.code === 'Space') { e.preventDefault(); press(); } };
  addEventListener('keydown', key);
  if (P.auto) {                                       // the memory plays itself: aim, focus, wait for 21:10
    focusIn.disabled = true; shut.disabled = true;
    const goX = -((WIN.x + WIN.w / 2 - 50) * Z), goY = -((WIN.y + WIN.h / 2 - 50) * Z), fx0 = px, fy0 = py;
    (async () => { for (let i = 1; i <= 30; i++) { if (!P.alive) return; px = fx0 + (goX - fx0) * i / 30; py = fy0 + (goY - fy0) * i / 30; focusIn.value = 12 + (target - 12) * i / 30; draw(); await sleep(50); } })();
  }
  // the clock: from 21:09:40, one second a second (a memory replay hurries it along)
  while (shot == null && P.alive) {
    await sleep(P.auto ? 250 : 1000); sec += 1; play('tick', { vol: 0.15 }); draw();
    if (P.auto && sec === 60) shot = sec;
    if (sec >= 75) shot = sec;                         // too late: your finger goes down anyway
  }
  removeEventListener('keydown', key);
  if (!P.alive) return { result: 'skip' };
  const onTime = shot >= 60 && shot < 65, onWin = aim() < 9, sharp = Math.abs(+focusIn.value - target) <= 9;
  P.flash(); hud.remove(); vf.remove(); P.hint('');
  await P.wait(700);
  const hm = shot >= 60 ? '21:10' : '21:09';
  world.classList.add('dim');
  printPhoto(P, pose, hm);
  const good = onTime && onWin && sharp;
  const why = !onTime ? (shot < 60 ? T('快门按早了——照片上的时间是 21:09，不是计划里的 21:10。', 'You pressed too early — the stamp says 21:09, not the 21:10 of the plan.') : T('你慢了一拍——照片晚了好几秒，窗前的人已经开始转身。', 'You were a beat late — seconds late, and the figure at the window had begun to turn.'))
    : !onWin ? T('窗户偏到了画面边上，「维克多」只拍到半个。', 'The window is off at the edge of the frame — only half of "Victor" made it in.')
    : !sharp ? T('焦没对准，窗前的人糊成一团——谁都能说那不是维克多。', 'Out of focus: the figure is a blur — anyone could say it wasn\'t Victor.') : '';
  P.cap(good ? T('21:10。照片里的「维克多」，还活着。<br><small>二十年前，他们说你拍下的锁死的救生艇是伪造的。这一次，你拍的照片真的是假的。</small>', '21:10. In the photograph, "Victor" is still alive.<br><small>Twenty years ago they said your picture of the locked lifeboats was a fake. This time, your picture really is one.</small>')
    : `${why}<br><small>${T('照片还是能用——可它经不起细看。', 'The photo will still do — but it won\'t bear a close look.')}</small>`);
  await P.next();
  return { result: P.auto ? 'ok' : good ? 'clean' : 'slip' };
}

// ---------- shared bits for the hands-on acts ----------
const R = (a, b) => a + Math.random() * (b - a);
const fx = (fn) => { const a = fCtx(); if (a) try { fn(a.ac.currentTime); } catch (e) { /* no audio */ } };
const heart = (vol = 0.55) => fx((t) => { fThud(t, 62, vol, 0.13); fThud(t + 0.19, 54, vol * 0.7, 0.13); });
const rip = (vol = 0.22, dur = 0.1) => fx((t) => fNoise(t, dur, { type: 'highpass', f: R(1800, 3200), vol, a: 0.002 }));
const gush = (vol = 0.16) => fx((t) => fNoise(t, 0.45, { f: R(600, 1300), q: 0.5, vol, a: 0.08 }));
const sand = (vol = 0.08) => fx((t) => fNoise(t, 0.12, { type: 'highpass', f: 5200, vol, a: 0.01 }));
const bgImg = (P, name, cls = '') => { const b = P.add(el('div', 'ma-bg ' + cls), { x: 0, y: 0, w: 100, h: 100, z: 0 }); b.style.backgroundImage = `url(${A}${name})`; return b; };
const mid = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
// mistakes → result: none = clean (−1), up to okMax = ok, more = slip (+1). A partner's act never counts.
const grade = (P, n, okMax = 1) => ({ result: P.auto ? 'ok' : n === 0 ? 'clean' : n <= okMax ? 'ok' : 'slip' });
// listen for keys while the panel is up
const keys = (P, down, up) => {
  const d = (e) => { if (P.alive) down?.(e); }, u = (e) => { if (P.alive) up?.(e); };
  addEventListener('keydown', d); if (up) addEventListener('keyup', u);
  const off = () => { removeEventListener('keydown', d); removeEventListener('keyup', u); };
  P.done.then(off); return off;
};

// turn something by dragging round a centre (`around`, default the node itself): resolves once the turn adds
// up to `need` degrees in direction `dir` (1 = clockwise, −1 = anticlockwise). Turning back takes it off again.
function spin(P, node, { around = node, need = 360, dir = 1, onTurn = () => {}, autoMs = 2400 } = {}) {
  node.classList.add('ma-spin');
  return new Promise((res) => {
    let deg = 0;
    const end = () => { node.classList.remove('ma-spin'); node.onpointerdown = node.onpointermove = node.onpointerup = null; onTurn(need); res(); };
    if (P.auto) { (async () => { await sleep(600); const n = Math.ceil(autoMs / 40); for (let i = 1; i <= n && P.alive; i++) { onTurn(need * i / n); await sleep(40); } end(); })(); return; }
    node.onpointerdown = (e) => {
      e.preventDefault(); node.setPointerCapture(e.pointerId);
      const c = mid(around); let last = Math.atan2(e.clientY - c.y, e.clientX - c.x);
      node.onpointermove = (m) => {
        const a = Math.atan2(m.clientY - c.y, m.clientX - c.x);
        let d = ((a - last) * 180) / Math.PI; last = a;
        if (d > 180) d -= 360; if (d < -180) d += 360;
        P.moved = performance.now();
        deg = Math.max(0, deg + d * dir); onTurn(deg);
        if (deg >= need) end();
      };
      node.onpointerup = () => { node.onpointermove = node.onpointerup = null; };
    };
  });
}

// someone who may look your way: a warning, then a look. Moving your hands while they look = seen once.
function watcher(P, { warn, look, seenLine, every = [2600, 4400], dur = 1800 }) {
  if (P.auto) return { seen: 0, stop() {} };
  const eye = P.add(el('div', 'ma-eye'), { x: 52, y: 3, w: 45, z: 9 });
  let on = true, looking = false, caught = false, seen = 0;
  (async () => {
    await sleep(2200);
    while (on && P.alive) {
      eye.className = 'ma-eye'; await sleep(R(...every)); if (!on) break;
      eye.className = 'ma-eye warn'; eye.textContent = warn; await sleep(1000); if (!on) break;
      eye.className = 'ma-eye look'; eye.textContent = look; looking = true; caught = false;
      await sleep(dur); looking = false;
    }
  })();
  const iv = setInterval(() => {
    if (!looking || caught || performance.now() - (P.moved || 0) > 120) return;
    caught = true; seen++; eye.textContent = seenLine; play('wrong', { vol: 0.45 });
    P.box.classList.remove('caught'); void P.box.offsetWidth; P.box.classList.add('caught');
  }, 60);
  return { get seen() { return seen; }, stop() { on = false; looking = false; clearInterval(iv); eye.remove(); } };
}

// ---------- 1 · 20:38, the G string (Zhe) ----------
const HARP = ['E', 'F', 'G', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'A'];   // the strings in view, low → high: C red, F dark blue
const HX = (i) => 330 + i * 94, HTOP = (x) => 170 + 40 * ((x - 800) / 600) ** 2, HBOT = (x) => 860 - (x - 330) * 0.2;
async function actGstring(P) {
  bgImg(P, 'harp_bg.jpg', 'blurbg');
  const G = 9;                                                           // the G above the red C
  const hp = P.add(el('div', 'ma-svgwrap'), { x: 0, y: 0, w: 100, h: 100, z: 2 });
  const neck = []; for (let x = 250; x <= 1350; x += 50) neck.push(`${x},${HTOP(x) - 18}`);
  hp.innerHTML = `<svg class="ma-svg" viewBox="0 0 1600 900"><defs><linearGradient id="maGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dc8a"/><stop offset=".5" stop-color="#b8862f"/><stop offset="1" stop-color="#6e4b17"/></linearGradient></defs>
    <polyline points="${neck.join(' ')}" fill="none" stroke="url(#maGold)" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="280" y1="872" x2="1320" y2="664" stroke="#5b3516" stroke-width="44" stroke-linecap="round"/><line x1="280" y1="872" x2="1320" y2="664" stroke="url(#maGold)" stroke-width="10" stroke-linecap="round" opacity=".7"/>
    ${HARP.map((n, i) => { const x = HX(i), t = HTOP(x), b = HBOT(x), c = n === 'C' ? '#d8402e' : n === 'F' ? '#3b54b8' : '#ecd38f';
      return `<g class="ma-str" data-i="${i}"><path class="vis" d="M${x} ${t} Q${x} ${(t + b) / 2} ${x} ${b}" stroke="${c}" stroke-width="${(6 - i * 0.3).toFixed(1)}" fill="none" stroke-linecap="round"/><path class="hit" d="M${x} ${t} L${x} ${b}" stroke="transparent" stroke-width="46"/><circle cx="${x}" cy="${t}" r="12" fill="#d9b25a" stroke="#5b3a12" stroke-width="3"/></g>`; }).join('')}
  </svg>`;
  const strs = [...hp.querySelectorAll('.ma-str')];
  const bend = (i, k) => { const x = HX(i), t = HTOP(x), b = HBOT(x); strs[i].querySelector('.vis').setAttribute('d', `M${x} ${t} Q${x + k} ${(t + b) / 2} ${x} ${b}`); };
  const pluck = (i) => { const v = strs[i].querySelector('.vis'); v.classList.remove('twang'); void v.getBoundingClientRect(); v.classList.add('twang'); play('pluck', { vol: 0.55, rate: 0.7 + i * 0.07, gap: 0 }); };
  P.cap(T('20:38。卡洛斯拨响了第一首歌，全场都看着台上。晨星号的那架竖琴，就立在吧台旁边。', '20:38. Carlos strikes up the first song and every eye goes to the stage. The Morning Star\'s harp stands right beside the bar.'));
  P.hint(T('第 32 根是 G 弦——红色的是 C，从它往右数：C、D、E、F（蓝）、G', 'The 32nd string is the G — the red one is C; count right from it: C, D, E, F (blue), G'));
  // 1) find the string
  let wrong = 0;
  await new Promise((res) => {
    if (P.auto) { setTimeout(() => { pluck(G); res(); }, 1500); return; }
    strs.forEach((g, i) => (g.querySelector('.hit').onclick = () => {
      pluck(i);
      if (i === G) { strs.forEach((s) => (s.querySelector('.hit').onclick = null)); res(); return; }
      wrong++; P.cap(i < 5 ? T('那根在 C 的左边——要往上数，往右。弦「嗡」地响了一声，台下有人回头看了一眼。', 'That one is left of the C — count up, to the right. The string hums; someone in the crowd glances round.')
        : T('「嗡——」不是这根。台下有人回头看了一眼。', '"Hmmm—" Not that one. Someone in the crowd glances round.'));
    }));
  });
  strs[G].classList.add('pick');
  P.cap(T('第三十二根，G 弦。那是父亲教你弹的第一根弦。', 'The thirty-second, the G. The first string your father ever taught you to play.'));
  // 2) loosen it with the tuning key; Ella keeps glancing at the bar
  const ella = watcher(P, { warn: T('艾拉好像要往吧台这边看了……', 'Ella looks about to glance at the bar…'), look: T('👁 艾拉在看吧台——别动！', '👁 Ella is looking at the bar — freeze!'), seenLine: T('✋ 艾拉看见你的手在动了', '✋ Ella saw your hands move') });
  const kx = (HX(G) / 1600) * 100, ky = (HTOP(HX(G)) / 900) * 100;
  const key = P.img('tuning_key.png', { x: kx - 4, y: ky - 6.6, w: 8, z: 5 });
  P.hint(T('按住调音扳手，绕着弦栓转一圈半，把弦拧松（艾拉看过来时手别动）', 'Hold the tuning key and turn it round the pin one and a half times to slacken the string (keep still while Ella looks)'));
  let lastTick = 0;
  await spin(P, key, { need: 540, dir: -1, autoMs: 2600, onTurn: (d) => {
    key.style.transform = `rotate(${-d}deg)`; bend(G, (d / 540) * 70);
    if (d - lastTick > 45) { lastTick = d; play('tick', { vol: 0.3, rate: 0.8 + (1 - d / 540) * 0.4, gap: 0 }); }
  } });
  // 3) out comes the string, coiled; into the waistcoat pocket
  key.classList.add('gone'); strs[G].classList.add('out'); play('pluck', { vol: 0.35, rate: 0.5 });
  await P.wait(500);
  const coil = P.img('gstring_coil.png', { x: 42, y: 30, w: 15, z: 6 });
  const pocket = P.add(el('div', 'ma-pocket', T('马甲口袋', 'Waistcoat pocket')), { x: 5, y: 58, w: 17, h: 26, z: 4 });
  P.hint(T('把绕好的琴弦拖进马甲口袋', 'Drag the coiled string into your waistcoat pocket'));
  await P.drag(coil, pocket, { pad: 20 });
  play('cloth', { vol: 0.6 }); coil.remove(); pocket.classList.add('full');
  ella.stop(); P.hint('');
  const seen = ella.seen;
  P.cap(T('你把它绕成一小圈，放进了马甲口袋。整架竖琴上，只少了一根弦——没人会注意到。', 'You coil it small and slip it into your waistcoat pocket. One string missing from the whole harp — no one will notice.')
    + (seen || wrong ? `<br><small>${T('……可艾拉看见过你站在竖琴边上。她会记得的。', '…But Ella saw you by the harp. She will remember.')}</small>` : ''));
  await P.next();
  return grade(P, seen + wrong);
}

// ---------- 2 · 20:38, one song after another (Carlos): a real round of the lounge piano game ----------
// The piano opens in its memory mode (straight to the score list, one piece, no way out). Stars → how many
// heads turned toward the bar: 3 = clean, 2 = ok, fewer = slip.
async function actCarlos(P) {
  bgImg(P, 'stage_pov_bg.jpg');
  P.cap(T('20:38。酒廊里坐满了人。你在台上坐到钢琴前。<br><small>阿哲在吧台后面等着——你要让所有人都看着台上。</small>', '20:38. The lounge is full. On stage, you sit down at the piano.<br><small>Zhe is waiting behind the bar — every eye has to be on you.</small>'));
  if (P.auto) { await P.next(); return { result: 'ok' }; }
  await P.next(T('开始弹', 'Start playing'));
  P.done.then(() => closePianoNow());
  const out = await new Promise((res) => openPiano({ memory: { onDone: res } }));
  if (!P.alive) return { result: 'skip' };
  P.cap(out.stars === 3 ? T('一首接一首。整整一个小时，没有一个人往吧台那边看。', 'One song after another. For a whole hour, not one person looks toward the bar.')
    : out.stars === 2 ? T('一首接一首。偶尔有人低头看手机——但没有人往吧台那边看。', 'One song after another. Now and then someone checks a phone — but no one looks at the bar.')
    : T(`你错了 ${out.miss} 个音。有几位客人转过头去，看了一眼空着的吧台。`, `You missed ${out.miss} notes. A few guests turned and glanced at the empty bar.`));
  await P.next();
  return grade(P, out.stars === 3 ? 0 : out.stars === 2 ? 1 : 2);
}

// ---------- 3 · 20:40, fifteen minutes fast (Ian — always seen from outside) ----------
const DIAL = { x: 49.8, y: 44.8 };
async function actClock(P) {
  bgImg(P, 'clock_face_bg.jpg');
  const hand = (name, h, z) => { const w = P.add(el('div', 'ma-hand'), { x: DIAL.x - 3, y: DIAL.y - h * 0.9, w: 6, h, z }); w.innerHTML = `<img src="${A + name}" draggable="false">`; return w; };
  const hh = hand('hand_hour.png', 17, 3), mm = hand('hand_minute.png', 27, 4);
  const real = P.add(el('div', 'ma-badge'), { x: 72, y: 4, w: 25, z: 8 });
  real.innerHTML = `${T('真实时间', 'Real time')} <b>20:40</b>`;
  const set = (m) => { mm.style.transform = `rotate(${m * 6}deg)`; hh.style.transform = `rotate(${240 + m * 0.5}deg)`; };
  set(40);
  P.cap(T('20:40。空荡荡的剧院。伊恩打开落地大钟的玻璃门，手指搭上了分针。', '20:40. The empty theatre. Ian opens the glass door of the grandfather clock and lays a finger on the minute hand.'));
  await P.wait(P.auto ? 1800 : 2400);
  const turn = async (a, b) => { for (let m = a; m <= b && P.alive; m += 0.25) { set(m); if (m % 1 === 0) play('tick', { vol: 0.35, gap: 0 }); await sleep(55); } };
  await turn(40, 48);
  // footsteps in the corridor: hands off
  P.cap(T('走廊里有脚步声。伊恩的手停在钟面上，一动不动……', 'Footsteps in the corridor. Ian\'s hand stops on the dial and does not move…'));
  for (let i = 0; i < 4 && P.alive; i++) { play('stepWood', { vol: 0.5 - i * 0.08, gap: 0 }); await sleep(420); }
  await P.wait(900);
  P.cap(T('脚步声走远了。', 'The footsteps fade away.'));
  await P.wait(900);
  await turn(48, 55);
  play('latch', { vol: 0.4 });
  P.cap(T('20:55。快了整整十五分钟。<br><small>等大家从剧院出来，都会记得——断电的时候，演出早就开始了。</small>', '20:55 — a full fifteen minutes fast.<br><small>When everyone comes out of the theatre they will all remember: the show had long started when the lights went out.</small>'));
  await P.next();
  return { result: 'ok' };
}

// ---------- 4 · 20:42, the signature (Zhe) ----------
const SIG = 'M20 34 L86 30 L24 86 L96 82 M112 14 C110 45 108 70 110 88 M110 62 C120 44 142 44 142 62 L144 88 M162 66 L198 64 C199 44 162 42 162 66 C162 88 188 92 204 80 M28 100 C110 106 190 102 282 92';
async function actSign(P) {
  bgImg(P, 'kitchen_log_bg.jpg');
  const pg = P.add(el('div', 'ma-ledger'), { x: 51, y: 15, w: 27, h: 66, z: 2 });
  const row = (a, b, c, d) => `<div class="r"><span>${a}</span><span>${b}</span><span>${c}</span><span class="s">${d}</span></div>`;
  pg.innerHTML = `<div class="r h"><span>${T('时间', 'Time')}</span><span>${T('房间', 'Room')}</span><span>${T('菜品', 'Order')}</span><span>${T('签名', 'Signed')}</span></div>`
    + row('18:30', '7012', T('牛排', 'Steak'), 'Marco') + row('19:15', '2108', T('水果拼盘', 'Fruit plate'), 'Lin') + row('20:05', '5150', T('热可可', 'Cocoa'), 'Marco')
    + row('20:42', T('船东套房', "Owner's"), T('海鲜浓汤＋红酒', 'Chowder + red'), '↓')
    + `<div class="ma-sig"><span>${T('经手人签名', 'Carried by')}</span><svg viewBox="0 0 300 110"><path class="g" d="${SIG}"/><path class="ink" d="${SIG}"/></svg></div>`;
  const sig = pg.querySelector('.ma-sig');
  const ink = sig.querySelector('.ink'), L = ink.getTotalLength();
  ink.style.strokeDasharray = `${L} ${L}`; ink.style.strokeDashoffset = L;
  const N = 140, pts = Array.from({ length: N + 1 }, (_, i) => ink.getPointAtLength((L * i) / N));
  const pen = P.img('pen.png', { x: 82, y: 40, w: 7, z: 6, cls: 'nopt pen' });
  const patience = P.add(el('div', 'ma-meter'), { x: 66, y: 4, w: 30, z: 8 });
  patience.innerHTML = `<span>${T('马可在旁边看着', 'Marco is watching')}</span><div><i style="width:100%"></i></div>`;
  P.cap(T('20:42。马可：「船东的夜宵一向是我们厨房送上去的……行吧，签个字。」', '20:42. Marco: "The owner\'s supper always goes up from the galley… Fine, sign for it."'));
  P.hint(T('按住鼠标，沿着虚线写下你的名字——别磨蹭', 'Hold the mouse and trace your name along the dotted line — don\'t dawdle'));
  let idx = 0, wobble = 0, t0 = 0, lastWob = 0, nagged = false;            // the clock starts with the first stroke
  const toScreen = (p) => { const m = sig.querySelector('svg').getScreenCTM(); return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f }; };
  const draw = () => { ink.style.strokeDashoffset = L - (L * idx) / N; };
  const placePen = (x, y) => { const r = P.box.getBoundingClientRect(); pen.style.left = ((x - r.left) / r.width) * 100 + '%'; pen.style.top = ((y - r.top) / r.height) * 100 - 12 + '%'; };
  const timer = setInterval(() => {
    if (!t0) return;
    const s = (performance.now() - t0) / 1000;
    patience.querySelector('i').style.width = Math.max(0, 100 - (s / 10) * 100) + '%';
    if (s > 6 && !nagged) { nagged = true; P.cap(T('马可：「签个字要这么久？汤都要凉了。」', 'Marco: "Takes you this long to sign? The soup\'s going cold."')); }
  }, 100);
  await new Promise((res) => {
    if (P.auto) { (async () => { await sleep(800); t0 = performance.now(); while (idx < N && P.alive) { idx += 2; const p = toScreen(pts[Math.min(idx, N)]); placePen(p.x, p.y); draw(); await sleep(30); } res(); })(); return; }
    const pad = P.add(el('div', 'ma-pad'), { x: 0, y: 0, w: 100, h: 100, z: 5 });
    pad.onpointerdown = (e) => {
      e.preventDefault(); pad.setPointerCapture(e.pointerId); placePen(e.clientX, e.clientY); t0 ||= performance.now();
      pad.onpointermove = (m) => {
        placePen(m.clientX, m.clientY);
        const thr = Math.max(16, sig.querySelector('svg').getBoundingClientRect().width * 0.065);
        for (let k = 0; k < 8 && idx < N; k++) { const p = toScreen(pts[idx + 1]); if (Math.hypot(p.x - m.clientX, p.y - m.clientY) < thr) idx++; else break; }
        const p = toScreen(pts[idx]);
        if (Math.hypot(p.x - m.clientX, p.y - m.clientY) > thr * 3.2 && performance.now() - lastWob > 500) { lastWob = performance.now(); wobble++; }
        if (idx % 6 === 0) play('scratch', { vol: 0.12, gap: 90 });
        draw();
        if (idx >= N) { pad.remove(); res(); }
      };
      pad.onpointerup = () => { pad.onpointermove = pad.onpointerup = null; };
    };
  });
  clearInterval(timer);
  if (!P.alive) return { result: 'skip' };
  const secs = (performance.now() - t0) / 1000;
  pen.classList.add('gone'); play('pageFlip', { vol: 0.5 }); P.hint('');
  P.cap(T('你签下了自己的名字。马可看都没再看一眼。<br><small>这一行字，以后会被人翻出来。</small>', 'You sign your own name. Marco doesn\'t give it a second look.<br><small>Someone will turn this line up later.</small>'));
  await P.next();
  return grade(P, (secs > 6 ? 1 : 0) + (secs > 10 ? 1 : 0) + (wobble > 3 ? 1 : 0));
}

// ---------- 5 · 20:43, the wine (Zhe) ----------
async function actWine(P) {
  bgImg(P, 'corridor_tray_bg.jpg', 'blurbg');
  const glass = P.img('wine_glass_top.png', { x: 36, y: 18, w: 24, z: 3 });
  const powder = P.add(el('div', 'ma-powder'), { x: 41, y: 27, w: 14, h: 25, z: 4 });
  powder.style.background = Array.from({ length: 34 }, () => `radial-gradient(circle at ${R(14, 86).toFixed(0)}% ${R(14, 86).toFixed(0)}%, rgba(250,246,238,.9) 0 ${R(0.8, 2.6).toFixed(1)}px, transparent ${R(3, 4.5).toFixed(1)}px)`).join(',') + ',radial-gradient(circle, rgba(240,235,225,.5), rgba(240,235,225,.12) 62%, transparent 70%)';
  let vial = P.img('vial_closed.png', { x: 74, y: 32, h: 36, z: 5 });
  let mist = 0;
  P.cap(T('20:43。走廊拐角，一个人也没有。托盘上，汤还冒着热气，旁边是那杯红酒。', '20:43. Round the corner of the corridor, no one. On the tray, the soup still steams beside the glass of red.'));
  // a) unscrew the cap
  P.hint(T('绕着小药瓶转圈，拧开瓶盖', 'Circle round the little vial to unscrew the cap'));
  await spin(P, vial, { need: 300, dir: -1, autoMs: 1600, onTurn: (d) => { vial.style.transform = `rotate(${Math.sin(d / 20) * 6}deg)`; } });
  play('metal', { vol: 0.35 });
  const open = P.img('vial_open.png', { x: 71, y: 32, h: 36, z: 5 }); vial.remove(); vial = open;
  // b) over the glass, and pour just enough
  P.hint(T('把药瓶拖到酒杯上方', 'Drag the vial over the glass'));
  await P.drag(vial, glass, { pad: 10 });
  Object.assign(vial.style, { left: '50%', top: '6%', transition: 'transform .4s', transform: 'rotate(-115deg)' });
  const gauge = P.add(el('div', 'ma-gauge'), { x: 26, y: 18, w: 2.4, h: 46, z: 6 });
  gauge.innerHTML = `<i></i><b>${T('刚好', 'Just so')}</b>`;
  P.hint(T('按住鼠标（或空格）倒药，停在「刚好」那一格', 'Hold the mouse (or Space) to pour; stop in the "just so" band'));
  let lvl = 0;
  const LO = 55, HI = 72;
  await new Promise((res) => {
    let down = false, last = performance.now();
    const step = () => {
      if (!P.alive) return res();
      const now = performance.now(), dt = now - last; last = now;
      if (down) { lvl = Math.min(100, lvl + dt * 0.024); if (Math.random() < 0.35) sand(); }
      gauge.querySelector('i').style.height = lvl + '%'; powder.style.opacity = (lvl / 100) * 0.95;
      vial.classList.toggle('pour', down);
      if (!down && lvl >= LO) return res();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (P.auto) { setTimeout(() => (down = true), 600); const iv = setInterval(() => { if (lvl >= 63) { down = false; clearInterval(iv); } }, 30); return; }
    const pad = P.add(el('div', 'ma-pad'), { x: 0, y: 0, w: 100, h: 100, z: 7 });
    pad.onpointerdown = (e) => { e.preventDefault(); down = true; };
    pad.onpointerup = pad.onpointerleave = () => { if (down) { down = false; if (lvl < LO) P.cap(T('还不够——再倒一点。', 'Not enough — a little more.')); } };
    const off = keys(P, (e) => { if (e.code === 'Space') { e.preventDefault(); down = true; } }, (e) => { if (e.code === 'Space') { down = false; if (lvl < LO) P.cap(T('还不够——再倒一点。', 'Not enough — a little more.')); } });
    P.done.then(off);
    const watchEnd = setInterval(() => { if (!down && lvl >= LO) { clearInterval(watchEnd); pad.remove(); off(); } }, 50);
  });
  if (!P.alive) return { result: 'skip' };
  if (lvl > HI) { mist++; P.cap(T('倒多了。酒会发苦——但愿他喝不出来。', 'Too much. The wine will taste bitter — let\'s hope he doesn\'t notice.')); }
  else P.cap(T('刚好。', 'Just so.'));
  vial.style.transform = 'rotate(0deg)';
  // c) footsteps: the vial goes back in your pocket, quick
  await P.wait(1200);
  play('stepCarpet', { vol: 0.55 }); await P.wait(350); play('stepCarpet', { vol: 0.7, gap: 0 });
  P.cap(T('拐角那边有脚步声！', 'Footsteps round the corner!'));
  const hideB = P.add(el('button', 'ma-btn quick', T('藏起药瓶！', 'Hide the vial!')), { x: 70, y: 70, z: 9 });
  hideB.style.right = 'auto'; hideB.style.bottom = 'auto';
  const hid = await new Promise((res) => { hideB.onclick = () => res(true); setTimeout(() => res(false), 1700); if (P.auto) setTimeout(() => res(true), 700); });
  hideB.remove(); vial.classList.add('gone'); play('cloth', { vol: 0.5 });
  if (!hid) { mist++; play('wrong', { vol: 0.4 }); P.cap(T('一个服务生从拐角探出头，看了你一眼——你手里的小瓶子，他看见了没有？', 'A steward looks round the corner and glances at you — did he see the little bottle in your hand?')); }
  else P.cap(T('你把瓶子塞回口袋。一个服务生从拐角走过，冲你点了点头。', 'You slip the bottle back into your pocket. A steward walks past the corner and nods to you.'));
  await P.wait(1500);
  // d) stir until the powder is gone
  const stir = P.add(el('div', 'ma-stir'), { x: 39, y: 14, w: 18, h: 56, z: 6 });
  stir.innerHTML = `<img src="${A}bar_spoon.png" draggable="false">`;
  P.hint(T('绕着酒杯画圈搅拌，直到粉末全化开', 'Stir round the glass until the powder is gone'));
  P.cap(T('杯底还浮着一层白色的粉末。', 'A film of white powder still floats in the glass.'));
  const base = +powder.style.opacity || 0.6; let lastC = 0;
  await spin(P, stir, { around: glass, need: 1080, autoMs: 2600, onTurn: (d) => {
    stir.style.transform = `rotate(${d}deg)`; powder.style.opacity = base * (1 - d / 1080);
    if (d - lastC > 160) { lastC = d; play('glass', { vol: 0.12, gap: 0 }); }
  } });
  stir.classList.add('gone'); P.hint('');
  P.cap(T('粉末化得一点都看不见了。你把餐巾重新叠好，端起托盘，往船东套房走去。', 'Not a trace of the powder left. You refold the napkin, lift the tray and head for the owner\'s suite.'));
  await P.next();
  return grade(P, mist);
}

// ---------- 6 · 20:50, the master key card (Priya) ----------
async function actKeycard(P) {
  bgImg(P, 'door_lock_bg.jpg');
  const led = P.add(el('div', 'ma-led'), { x: 31.7, y: 60.2, w: 1.1, z: 3 });
  const slot = P.add(el('div', 'ma-slot'), { x: 29.6, y: 62, w: 5.4, h: 16, z: 2 });
  const hand = P.img('priya_hand.png', { x: 56, y: 40, w: 22, z: 5 });
  P.cap(T('20:50。走廊里没有人。你从纱丽的褶子里摸出那张偷来的万能房卡。', '20:50. No one in the corridor. From a fold of your sari you take out the stolen master key card.'));
  P.hint(T('把房卡拖到门锁上', 'Drag the key card to the lock'));
  await P.drag(hand, slot, { pad: 40 });
  hand.classList.add('gone');
  const card = P.add(el('div', 'ma-card'), { x: 30.9, y: 46, w: 2.8, h: 17, z: 5 });
  P.hint(T('按住房卡往下一刷——要匀速，太快太慢都会亮红灯', 'Hold the card and swipe it down — evenly: too fast or too slow and the light goes red'));
  let fails = 0;
  for (;;) {
    const dt = await new Promise((res) => {
      if (P.auto) { setTimeout(() => { card.style.transition = 'top .5s linear'; card.style.top = '62%'; setTimeout(() => res(500), 520); }, 600); return; }
      card.onpointerdown = (e) => {
        e.preventDefault(); card.setPointerCapture(e.pointerId);
        const r = P.box.getBoundingClientRect(); let tA = 0;
        card.style.transition = 'none';
        card.onpointermove = (m) => {
          const y = Math.max(46, Math.min(62, ((m.clientY - r.top) / r.height) * 100 - 8));
          card.style.top = y + '%';
          if (!tA && y > 49) tA = performance.now();
          if (y >= 61.5) { card.onpointermove = card.onpointerup = null; res(performance.now() - (tA || performance.now())); }
        };
        card.onpointerup = () => { card.onpointermove = card.onpointerup = null; card.style.transition = 'top .3s'; card.style.top = '46%'; };
      };
    });
    if (!P.alive) return { result: 'skip' };
    const ok = (dt > 160 && dt < 1100) || fails >= 3;
    led.className = 'ma-led ' + (ok ? 'go' : 'no');
    if (ok) break;
    fails++; play('wrong', { vol: 0.35 });
    P.cap(dt <= 160 ? T('「嘀嘀」——红灯。刷得太快了，锁没读到卡。', '"Beep-beep" — red. Too fast; the lock didn\'t read it.') : T('「嘀嘀」——红灯。刷得太慢了。', '"Beep-beep" — red. Too slow.'));
    await P.wait(700); led.className = 'ma-led'; card.style.transition = 'top .3s'; card.style.top = '46%'; await P.wait(320);
  }
  play('latch', { vol: 0.8 }); card.classList.add('gone'); P.hint('');
  P.cap(T('「嘀」——绿灯。锁「咔」地一响，你屏住了呼吸。', '"Beep" — green. The lock clicks, and you hold your breath.')
    + (fails ? `<br><small>${T(`红灯响了 ${fails} 次。走廊尽头，有一扇门开了条缝。`, `The red light beeped ${fails} time(s). At the end of the corridor, a door opened a crack.`)}</small>` : ''));
  await P.next(T('推门进去', 'Go in'));
  return grade(P, fails);
}

// ---------- 6b · leaving the door on the latch; the petals (Priya) ----------
async function actLatch(P) {
  bgImg(P, 'door_lock_bg.jpg');
  const bolt = P.add(el('div', 'ma-slot'), { x: 27.5, y: 49, w: 7, h: 9, z: 2 });
  const towel = P.img('towel_folded.png', { x: 58, y: 44, w: 13, z: 5 });
  P.cap(T('该走了。可门不能关死——阿哲还要进来。', 'Time to go. But the door must not lock — Zhe still has to get in.'));
  P.hint(T('把 SPA 小毛巾塞到门舌上', 'Wedge the little SPA towel over the latch'));
  await P.drag(towel, bolt, { pad: 30 });
  play('cloth', { vol: 0.6 });
  towel.style.transition = 'all .4s'; Object.assign(towel.style, { left: '27.6%', top: '47.5%', width: '6.6%', transform: 'rotate(-8deg)' });
  await P.wait(500); play('doorClose', { vol: 0.25 });
  P.hint('');
  P.cap(T('门轻轻合上——锁舌被毛巾垫着，没有扣死。', 'The door swings softly to — the towel holds the latch, and it doesn\'t lock.'));
  await P.wait(1600);
  P.img('petals.png', { x: 46, y: 78, w: 9, z: 4, cls: 'fall' });
  P.cap(T('你转身走了。鞋底沾着的玫瑰花瓣，落了几片在地毯上——<br><small>你没有发现。</small>', 'You turn and go. A few rose petals from the soles of your shoes fall on the carpet —<br><small>you never notice.</small>'));
  await P.next();
  return { result: 'ok' };
}

// ---------- 7 · 20:52, ninety seconds in the dark (Zhe) — shown only by hands, a silhouette and a heartbeat ----------
async function actString(P) {
  bgImg(P, 'suite_dark_bg.jpg', 'dark');
  const black = P.add(el('div', 'ma-black'), { x: 0, y: 0, w: 100, h: 100, z: 6 });
  const left = P.add(el('div', 'ma-badge'), { x: 72, y: 4, w: 25, z: 8 });
  let secs = 90; const showT = () => (left.innerHTML = `${T('黑暗还剩', 'Dark for')} <b>${Math.max(0, Math.round(secs))}</b> ${T('秒', 's')}`); showT();
  let beatGap = 900, beating = true;
  (async () => { while (beating && P.alive) { heart(0.5); await sleep(beatGap); } })();
  const clock = setInterval(() => { secs -= 0.5; showT(); }, 500);
  P.done.then(() => { beating = false; clearInterval(clock); });
  P.cap(T('20:52。全船一片漆黑。门虚掩着，和计划里一模一样。', '20:52. The whole ship is pitch dark. The door is on the latch, just as planned.'));
  // a) the string round both hands, twice
  const coil = P.img('gstring_coil.png', { x: 42, y: 26, w: 15, z: 4 });
  P.hint(T('绕着琴弦画两圈，把它缠在两只手上', 'Circle round the string twice to wind it round both hands'));
  await spin(P, coil, { need: 720, autoMs: 2400, onTurn: (d) => { coil.style.transform = `rotate(${d}deg) scale(${1 - d / 2400})`; } });
  coil.classList.add('gone');
  const hands = P.img('string_hands.jpg', { x: 0, y: 0, w: 100, h: 100, z: 5, cls: 'flat screen' });
  play('pluck', { vol: 0.25, rate: 0.5 });
  P.cap(T('琴弦在你的拳头上绕了两圈，勒得指节发白。', 'The string goes twice round your fists, tight enough to whiten your knuckles.'));
  await P.wait(1200);
  // b) to the bed
  hands.style.transition = 'opacity .6s, transform .8s'; hands.style.opacity = 0.22;
  const spot = P.add(el('div', 'ma-spot'), { x: 60, y: 30, w: 32, h: 42, z: 7 });
  P.hint(T('走到床边（点击床的剪影）', 'Go to the bed (click its silhouette)'));
  await new Promise((res) => { spot.onclick = res; if (P.auto) setTimeout(res, 1200); });
  spot.remove(); beatGap = 650; hands.style.opacity = 1;
  P.cap(T('他睡得很沉。', 'He is fast asleep.'));
  await P.wait(1200);
  // c) hold — and do not let go
  P.hint(T('按住鼠标（或空格），不要松开', 'Hold the mouse (or Space) down — and do not let go'));
  let prog = 0, down = false, slips = 0, wasDown = false;
  if (!P.auto) {
    const pad = P.add(el('div', 'ma-pad'), { x: 0, y: 0, w: 100, h: 100, z: 9 });
    pad.onpointerdown = (e) => { e.preventDefault(); down = true; };
    pad.onpointerup = pad.onpointerleave = () => { down = false; };
    keys(P, (e) => { if (e.code === 'Space') { e.preventDefault(); down = true; } }, (e) => { if (e.code === 'Space') down = false; });
    P.done.then(() => pad.remove());
  } else setTimeout(() => (down = true), 500);
  let last = performance.now();
  while (P.alive && prog < 1) {
    await new Promise((r) => requestAnimationFrame(r));
    const now = performance.now(), dt = now - last; last = now;
    if (down) prog = Math.min(1, prog + dt / 6500);
    else if (wasDown && prog > 0) { slips++; prog = Math.max(0, prog - 0.15); play('pluck', { vol: 0.3, rate: 0.4 }); P.cap(T('你的手松了一下——', 'Your grip slackens for a moment —')); }
    wasDown = down;
    beatGap = 650 - prog * 330;
    black.style.opacity = prog;
    hands.style.transform = `scale(${1.08 + prog * 0.06}) translate(${Math.sin(now / 37) * prog * 0.4}%, 0)`;
  }
  beating = false; clearInterval(clock);
  if (!P.alive) return { result: 'skip' };
  document.querySelector('.ma-pad')?.remove();
  black.style.opacity = 1; P.hint(''); left.remove();
  P.cap('……');
  await P.wait(2200);
  P.cap(T('九十秒还没有过完。', 'The ninety seconds are not yet over.'));
  await P.next();
  return grade(P, slips);
}

// ---------- 8 · 20:53, the hot tap (Zhe) ----------
async function actBath(P) {
  bgImg(P, 'bath_bg.jpg', 'dimmer');
  const th = P.add(el('div', 'ma-therm'), { x: 46.5, y: 12, w: 3.4, h: 40, z: 6 });
  th.innerHTML = `<svg viewBox="0 0 40 300" preserveAspectRatio="none"><rect x="6" y="4" width="28" height="292" rx="14" fill="#6b4a1c" stroke="#e3b552" stroke-width="3"/>
    <rect x="15" y="22" width="10" height="230" rx="5" fill="#f3efe6" opacity=".9"/><rect x="15" y="22" width="10" height="60" rx="5" fill="#ff8a6a" opacity=".35"/>
    ${Array.from({ length: 9 }, (_, i) => `<line x1="27" x2="32" y1="${40 + i * 24}" y2="${40 + i * 24}" stroke="#e3b552" stroke-width="2"/>`).join('')}
    <rect class="hg" x="16.5" y="240" width="7" height="12" fill="#d8402e"/><circle cx="20" cy="266" r="13" fill="#d8402e" stroke="#e3b552" stroke-width="3"/></svg>`;
  const hg = th.querySelector('.hg');
  const steam = P.img('steam.jpg', { x: 0, y: 0, w: 100, h: 100, z: 5, cls: 'flat screen steam' });
  const fog = P.add(el('div', 'ma-fog'), { x: 72, y: 12.5, w: 20.5, h: 62, z: 4 });
  const inset = P.add(el('div', 'ma-inset'), { x: 4, y: 36, w: 22, z: 6 });
  inset.innerHTML = `<svg viewBox="-100 -100 200 200"><circle r="96" fill="#1c140c" stroke="#e3b552" stroke-width="4"/><g class="tap">
    ${[0, 90, 180, 270].map((a) => `<g transform="rotate(${a})"><rect x="-11" y="-84" width="22" height="70" rx="10" fill="#c9973f" stroke="#6b4a1c" stroke-width="3"/><circle cy="-80" r="15" fill="#e0b25a" stroke="#6b4a1c" stroke-width="3"/></g>`).join('')}
    <circle r="34" fill="#d9a948" stroke="#6b4a1c" stroke-width="4"/><circle r="24" fill="#c0392b" stroke="#f3e3c3" stroke-width="3"/><circle r="8" cx="-7" cy="-8" fill="#fff" opacity=".35"/></g>
    <path d="M-70 78 A106 106 0 0 1 -96 20" fill="none" stroke="#ffd27a" stroke-width="5" marker-end="url(#maArr)"/><defs><marker id="maArr" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="#ffd27a"/></marker></defs></svg>`;
  const tap = inset.querySelector('.tap');
  P.cap(T('20:53。浴室里只亮着一盏应急灯。浴缸上方，是黄铜的热水阀。', '20:53. Only an emergency lamp lights the bathroom. Above the tub, the brass hot tap.'));
  P.hint(T('按住热水阀，逆时针拧到底', 'Hold the hot tap and turn it anticlockwise all the way'));
  let t0 = 0, lastG = 0;
  await spin(P, inset, { need: 720, dir: -1, autoMs: 3000, onTurn: (d) => {
    if (!t0) t0 = performance.now();
    const k = d / 720;
    tap.setAttribute('transform', `rotate(${-d})`);
    hg.setAttribute('y', 240 - k * 214); hg.setAttribute('height', 12 + k * 214);
    steam.style.opacity = k * 0.5; fog.style.opacity = k * 0.5;
    if (performance.now() - lastG > 260) { lastG = performance.now(); gush(0.06 + k * 0.16); }
  } });
  const secs = (performance.now() - t0) / 1000;
  inset.classList.add('gone'); P.hint('');
  P.cap(T('热水哗哗地灌进浴缸。温度计一路升进了红色。', 'Scalding water thunders into the tub. The thermometer climbs into the red.'));
  for (let i = 0; i < 14 && P.alive; i++) { gush(0.2); steam.style.opacity = 0.5 + i * 0.03; fog.style.opacity = 0.5 + i * 0.025; await sleep(220); }
  P.cap(T('镜子很快起了雾。<br><small>滚烫的水会让他凉得慢一些——所有人都会以为，他死得比实际更晚。</small>', 'The mirror soon fogs over.<br><small>Scalding water will slow his cooling — everyone will think he died later than he did.</small>'));
  await P.next();
  return grade(P, secs > 7 ? 1 : 0);
}

// ---------- 11a · 0:15, the struggle in the box (the captain) ----------
async function actTug(P) {
  bgImg(P, 'box_storm_bg.jpg');
  const flashL = P.add(el('div', 'ma-lightning'), { x: 0, y: 0, w: 100, h: 100, z: 1 });
  const hands = P.img('tug_hands.png', { x: 22, y: 30, w: 56, z: 4, cls: 'nopt' });
  const bar = P.add(el('div', 'ma-tug'), { x: 25, y: 8, w: 50, z: 8 });
  bar.innerHTML = `<span>${T('你', 'You')}</span><div><i></i><b></b></div><span>${T('亚瑟', 'Arthur')}</span>`;
  const btns = P.add(el('div', 'ma-ad'), { x: 36, y: 74, w: 28, z: 8 });
  btns.innerHTML = '<button data-k="A">A</button><button data-k="D">D</button>';
  P.cap(T('0:15。包厢里。「把手稿给我。」你伸手去抢——他死死攥着不放。', '0:15. In the box. "Give me the manuscript." You reach for it — he will not let go.'));
  P.hint(T('交替按 A、D（或交替点两个按钮）把手稿抢过来', 'Press A and D in turn (or tap the two buttons in turn) to wrench the manuscript away'));
  let pos = 50, lastK = '', popped = false, t0 = performance.now(), storm = true;
  (async () => { while (storm && P.alive) { await sleep(R(2200, 3800)); flashL.classList.remove('on'); void flashL.offsetWidth; flashL.classList.add('on'); play('thunder', { vol: 0.45, gap: 0 }); } })();
  const press = (k) => { if (k === lastK) { pos -= 1; return; } lastK = k; pos += 2.3; play('cloth', { vol: 0.25, gap: 30 }); btns.querySelector(`[data-k="${k}"]`)?.classList.add('hit'); setTimeout(() => btns.querySelector(`[data-k="${k}"]`)?.classList.remove('hit'), 90); };
  keys(P, (e) => { if (e.repeat) return; if (e.code === 'KeyA' || e.code === 'ArrowLeft') press('A'); if (e.code === 'KeyD' || e.code === 'ArrowRight') press('D'); });
  btns.querySelectorAll('button').forEach((b) => (b.onpointerdown = (e) => { e.preventDefault(); press(b.dataset.k); }));
  let autoT = 0, last = performance.now();
  while (P.alive && pos < 100) {
    await new Promise((r) => requestAnimationFrame(r));
    const now = performance.now(), dt = now - last; last = now;
    pos = Math.max(15, pos - dt * 0.0105);
    if (P.auto && now - autoT > 140) { autoT = now; press(lastK === 'A' ? 'D' : 'A'); }
    bar.querySelector('i').style.width = pos + '%'; bar.querySelector('b').style.left = pos + '%';
    hands.style.transform = `translateX(${-(pos - 50) * 0.25}%) rotate(${Math.sin(now / 60) * 1.2}deg)`;
    if (!popped && pos >= 76) {
      popped = true;
      P.img('cuff_button.png', { x: 30, y: 50, w: 3.2, z: 6, cls: 'popoff' });
      play('pin', { vol: 0.7 }); setTimeout(() => play('drop', { vol: 0.4 }), 700);
      P.cap(T('他抓住了你的袖口——金纽扣「崩」地一声飞了出去，滚进了地毯缝里。', 'He grabs your cuff — the gold button snaps off with a ping and rolls into a seam of the carpet.'));
    }
  }
  storm = false;
  if (!P.alive) return { result: 'skip' };
  const secs = (performance.now() - t0) / 1000;
  btns.remove(); bar.remove(); P.hint('');
  P.cap(T('手稿被你一把夺了过来。他往后一仰，背抵上了包厢的栏杆——', 'You wrench the manuscript free. He reels back, and his back meets the rail of the box —'));
  await P.wait(1400);
  const black = P.add(el('div', 'ma-black'), { x: 0, y: 0, w: 100, h: 100, z: 6 }); black.style.opacity = 1;
  play('thunder', { vol: 0.7, gap: 0 });
  await P.wait(900);
  fx((t) => fThud(t, 55, 0.8, 0.35));
  P.cap(T('然后，是「咚」的一声。', 'Then, a dull thud.'));
  await P.next();
  return grade(P, secs > 9 ? (secs > 16 ? 2 : 1) : 0);
}

// ---------- 11b · 1:30, tearing out the page (the captain) ----------
async function actTear(P) {
  bgImg(P, 'log_bg.jpg');
  const LINES = [['23:30', T('风 9 级，航向 087，航速 14 节', 'Wind force 9, heading 087, 14 knots')], ['23:50', T('大副接班', 'First officer takes the watch')],
    ['0:10', T('船长离开驾驶台巡视', 'Captain leaves the bridge on rounds')], ['0:40', T('船长回到驾驶台', 'Captain returns to the bridge')], ['1:10', T('风暴加剧，降速至 10 节', 'Storm worsening; speed down to 10 knots')]];
  const page = P.add(el('div', 'ma-logpage'), { x: 50.6, y: 33.5, w: 23.6, h: 51, z: 3 });
  page.innerHTML = LINES.map(([a, b]) => `<p><b>${a}</b> ${b}</p>`).join('');
  const stub = P.add(el('div', 'ma-logpage stub'), { x: 50.6, y: 33.5, w: 2.6, h: 51, z: 2 });
  stub.innerHTML = page.innerHTML;
  const tear = P.add(el('div', 'ma-tearline'), { x: 53.0, y: 33.5, w: 0.5, h: 0, z: 5 });
  const grip = P.add(el('div', 'ma-grip'), { x: 52.0, y: 31.5, w: 2.4, z: 6 });
  P.cap(T('1:30。大副去吃夜宵了，驾驶台上只有你和风暴。日志上，第三行写着：「0:10 船长离开驾驶台巡视」。', '1:30. The first officer has gone for something to eat; just you and the storm. On the log, line three reads: "0:10 Captain leaves the bridge on rounds".'));
  P.hint(T('按住撕口，沿着装订线慢慢往下撕——撕得越慢越干净', 'Hold the tear and pull it slowly down along the binding — the slower, the cleaner'));
  let prog = 0, messy = 0;
  await new Promise((res) => {
    const setP = (p) => { prog = p; tear.style.height = p * 51 + '%'; grip.style.top = 31.5 + p * 51 + '%'; page.style.transform = `rotate(${p * 2.5}deg)`; };
    if (P.auto) { (async () => { for (let i = 0; i <= 60 && P.alive; i++) { setP(i / 60); rip(0.12); await sleep(50); } res(); })(); return; }
    grip.onpointerdown = (e) => {
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      const r = P.box.getBoundingClientRect(); let hist = [[performance.now(), prog]], lastRip = 0, lastMess = 0;
      grip.onpointermove = (m) => {
        const p = Math.max(prog, Math.min(1, (((m.clientY - r.top) / r.height) * 100 - 33.5) / 51));
        if (p <= prog) return;
        const now = performance.now(); hist.push([now, p]); hist = hist.filter(([t]) => now - t < 150);
        const fast = p - hist[0][1] > 0.16;
        if (now - lastRip > 45) { lastRip = now; rip(fast ? 0.4 : 0.1, fast ? 0.18 : 0.08); }
        if (fast && now - lastMess > 700) { lastMess = now; messy++; tear.classList.add('jag'); P.cap(T('「嘶啦——」撕得太快，口子歪了，声音大得吓人。', '"Rrrip—" Too fast: the tear goes crooked, and the sound is frighteningly loud.')); }
        setP(p);
        if (p >= 1) { grip.onpointermove = grip.onpointerup = null; res(); }
      };
      grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; };
    };
  });
  if (!P.alive) return { result: 'skip' };
  grip.remove(); tear.remove(); play('pageFlip', { vol: 0.6 });
  page.classList.add('free'); page.style.transform = 'translate(18%, -6%) rotate(7deg)';
  P.hint(T('点两下：对折，再对折', 'Click twice: fold it in half, then in half again'));
  P.cap(T('那一页落在你手里。', 'The page comes away in your hand.'));
  for (const f of ['fold1', 'fold2']) {
    await new Promise((res) => { page.onclick = res; if (P.auto) setTimeout(res, 900); });
    page.classList.add(f); play('pageFlip', { vol: 0.5, gap: 0 });
  }
  page.onclick = null; await P.wait(500); page.classList.add('gone'); play('cloth', { vol: 0.5 });
  P.hint('');
  P.cap(T('你把那一页对折，再对折，放进制服的内袋。<br><small>可撕口边上，还留着半行字——你没有发现。</small>', 'You fold the page in half, then in half again, and put it in your inside pocket.<br><small>But half a line is still left on the torn edge — you never notice.</small>'));
  await P.next();
  return grade(P, messy, 2);
}

const ACTS = {
  gstring: { time: '20:38', place: T('星光酒廊', 'Starlight Lounge'), run: actGstring },
  carlos: { time: '20:38', place: T('星光酒廊 · 舞台', 'Starlight Lounge · the stage'), run: actCarlos },
  clock: { time: '20:40', place: T('海洋大剧院', 'Ocean Grand Theatre'), run: actClock },
  sign: { time: '20:42', place: T('船上厨房', "Ship's Galley"), run: actSign },
  wine: { time: '20:43', place: T('走廊拐角', 'A corner of the corridor'), run: actWine },
  keycard: { time: '20:50', place: T('船东套房门外', "Outside the Owner's Suite"), run: actKeycard },
  latch: { time: '20:51', place: T('船东套房门口', "The Owner's Suite door"), run: actLatch },
  string: { time: '20:52', place: T('船东套房 · 停电', "Owner's Suite · blackout"), run: actString },
  bath: { time: '20:53', place: T('船东套房 · 浴室', "Owner's Suite · bathroom"), run: actBath },
  gown: { time: '21:05', place: T('船东套房', "Owner's Suite"), run: actGown },
  photo: { time: '21:10', place: T('金色穹顶餐厅', 'Golden Dome Restaurant'), run: actPhoto },
  tug: { time: '0:15', place: T('海洋大剧院 · 包厢', 'Ocean Grand Theatre · the box'), run: actTug },
  tear: { time: '1:30', place: T('观景驾驶台', 'Bridge'), run: actTear },
};
export const ACT_IDS = Object.keys(ACTS);

export async function openAct(id, { auto = false, pose } = {}) {
  const a = ACTS[id];
  if (!a || cur) return { result: 'skip' };
  const P = panel(a); P.auto = auto; cur = P;
  if (auto) P.ov.classList.add('auto');
  let out;
  try { out = await Promise.race([a.run(P, { pose }), P.done.then(() => ({ result: 'skip' }))]); }
  catch (e) { console.error(e); out = { result: 'skip' }; }
  P.finish(out.result);
  return out;
}

export const MEMORY_ACTS_CSS = `
.ma{position:fixed;inset:0;z-index:85;background:#000;opacity:0;transition:opacity .5s;user-select:none}
.ma.on{opacity:1}
.ma-box{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(100vw,177.78vh);aspect-ratio:16/9;overflow:hidden;background:#0b0806;filter:sepia(.22) saturate(.92);transition:opacity .6s}
.ma-box.fade{opacity:0}
.ma-box::after{content:'';position:absolute;inset:0;pointer-events:none;z-index:7;box-shadow:inset 0 0 18vmin rgba(0,0,0,.85)}
.ma-tag{position:absolute;left:2%;top:3%;z-index:8;font:600 13px/1 system-ui;color:#f3e3c3;letter-spacing:.08em;text-shadow:0 1px 3px #000}
.ma-tag b{color:#ff5a4a;margin-right:8px;animation:maBlink 1.4s infinite}
.ma.auto .ma-tag::after{content:'  ${T('· 你在回想同伙做的事', '· remembering what a partner did')}';opacity:.7;font-weight:400}
@keyframes maBlink{50%{opacity:.25}}
.ma-cap{position:absolute;left:0;right:0;bottom:0;z-index:8;padding:5% 8% 3%;background:linear-gradient(transparent,rgba(0,0,0,.82) 45%);color:#f6ecd8;text-align:center;pointer-events:none}
.ma-cap p{margin:0 0 6px;font:500 clamp(14px,1.6vw,20px)/1.6 'Songti SC','Noto Serif SC',serif;opacity:0}
.ma-cap p.in{animation:maIn .7s forwards}.ma-cap p small{font-size:.8em;opacity:.8}
.ma-cap i{font:normal 600 clamp(12px,1.1vw,14px)/1.4 system-ui;color:#ffd27a}
@keyframes maIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.ma-it,.ma-fig,.ma-bg,.ma-poses,.ma-photo,.ma-world,.ma-cam,.ma-camhud{position:absolute}
.ma-it{object-fit:contain;filter:drop-shadow(0 8px 14px rgba(0,0,0,.6))}
.ma-it.hang{height:74%;width:auto}
.ma-it.gone{opacity:0;transform:scale(.8)!important;transition:all .5s}
.ma-drag{cursor:grab;touch-action:none}.ma-drag.held{cursor:grabbing;z-index:9!important}
.ma-drag:not(.held){animation:maGlow 1.6s infinite}
@keyframes maGlow{50%{filter:drop-shadow(0 0 14px rgba(255,210,122,.9)) drop-shadow(0 8px 14px rgba(0,0,0,.6))}}
.ma-tgt{outline:2px dashed rgba(255,210,122,.55);outline-offset:6px;border-radius:12px}
.ma-bg{background-size:cover;background-position:center}
.ma-bg.suite-lit{filter:brightness(2.6) contrast(.85) sepia(.5) blur(1.5px)}
.ma-fig>img,.ma-fig>.a{position:absolute;bottom:0;left:50%;height:100%;transform:translateX(-50%);transition:opacity .7s;filter:drop-shadow(0 10px 18px rgba(0,0,0,.6))}
.ma-fig>.a{aspect-ratio:272/567}.ma-fig>.a>img:not(.ma-wrist){width:100%;height:100%;display:block}
.ma-fig .b{opacity:0}.ma-fig.dressed .a{opacity:0}.ma-fig.dressed .b{opacity:1}
.ma-fig .ma-wrist{position:absolute;left:3%;top:43%;width:15%;transform:rotate(-75deg);filter:drop-shadow(0 2px 4px rgba(0,0,0,.6));animation:maIn .4s}
.ma-poses{display:flex;gap:10px}
.ma-poses button{flex:1;background:rgba(20,14,10,.78);border:1px solid rgba(227,181,82,.4);border-radius:10px;padding:8px 6px;color:#f6ecd8;cursor:pointer;font:13px/1.3 system-ui;transition:all .2s}
.ma-poses button:hover{border-color:#e3b552}.ma-poses button.on{background:rgba(227,181,82,.25);border-color:#ffd27a;box-shadow:0 0 14px rgba(255,210,122,.4)}
.ma-poses img{display:block;height:16vh;max-height:180px;margin:0 auto 6px}
.ma-btn{position:absolute;right:4%;bottom:8%;z-index:9;padding:10px 22px;border-radius:999px;border:1px solid #e3b552;background:linear-gradient(#e9c36a,#b8862f);color:#2a1a08;font:700 15px/1 system-ui;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.ma-btn:hover{filter:brightness(1.1)}.ma-btn:disabled{opacity:.5;cursor:default}
.ma-flash{position:absolute;inset:0;z-index:10;background:#fff;pointer-events:none;animation:rpFlash .7s ease-out forwards}
.ma-world{inset:0;transform-origin:50% 50%;transition:filter .2s}
.ma-world.dim{filter:brightness(.35) blur(2px)!important;transition:filter 1s}
.ma-world .ma-bgimg{position:absolute;inset:0;width:100%;height:100%}
.ma-win{position:absolute;overflow:hidden;background:radial-gradient(circle at 50% 60%,rgba(255,214,140,.25),transparent 70%)}
.ma-win img{position:absolute;left:50%;bottom:-150%;height:260%;transform:translateX(-50%);filter:brightness(.92) sepia(.3) drop-shadow(0 0 6px rgba(255,200,120,.4))}
.ma-cam{overflow:hidden;cursor:grab;touch-action:none}.ma-cam:active{cursor:grabbing}
.ma-cam .ma-world{transition:none}
.ma-it.vf{mix-blend-mode:multiply;pointer-events:none;filter:none;object-fit:cover}
.ma-camhud{background:rgba(0,0,0,.55);border:1px solid rgba(227,181,82,.35);border-radius:999px;padding:8px 16px;display:flex;align-items:center;gap:14px;justify-content:center;flex-wrap:wrap;color:#f6ecd8;font:13px system-ui}
.ma-camhud .clk{font:700 20px/1 ui-monospace,Consolas,monospace;color:#ff9a3c;text-shadow:0 0 8px rgba(255,140,40,.6);letter-spacing:.05em}
.ma-camhud .clk.now{color:#7dff9a;text-shadow:0 0 10px rgba(80,255,140,.8)}
.ma-camhud input{vertical-align:middle;accent-color:#e3b552;width:110px}
.ma-camhud .ma-btn{position:static}
.ma-photo{aspect-ratio:1152/864;transform:rotate(-2deg);animation:maPrint 1s ease-out;filter:drop-shadow(0 14px 24px rgba(0,0,0,.7))}
.ma-photo .fr{position:absolute;inset:0;width:100%;height:100%}
.ma-photo .in{position:absolute;left:5.2%;top:6.4%;width:89.6%;height:87%;overflow:hidden;filter:sepia(.55) contrast(1.1) brightness(1.05)}
.ma-photo .in .ma-world{transform-origin:${WIN.x + WIN.w / 2}% ${WIN.y + WIN.h / 2}%;transform:translate(${50 - (WIN.x + WIN.w / 2)}%,${50 - (WIN.y + WIN.h / 2)}%) scale(4.2)}
.ma-photo .stamp{position:absolute;right:9%;bottom:10%;font:700 clamp(11px,1.2vw,16px)/1 ui-monospace,Consolas,monospace;color:#ff8a2a;text-shadow:0 0 4px rgba(255,120,30,.8)}
@keyframes maPrint{from{opacity:0;transform:translateY(30px) rotate(4deg) scale(.9)}to{opacity:1;transform:rotate(-2deg)}}

.ma-box>*{position:absolute}
.ma-box .gone{opacity:0!important;pointer-events:none!important;transition:opacity .5s!important}
.ma-bg.blurbg{filter:blur(4px) brightness(.5)}.ma-bg.dark{filter:brightness(.85)}.ma-bg.dimmer{filter:brightness(.9)}
.ma-svgwrap .ma-svg{width:100%;height:100%;display:block}
.ma-str .hit{cursor:pointer}.ma-str .vis{transform-box:fill-box;transform-origin:center}
.ma-str .vis.twang{animation:maTwang .45s}
@keyframes maTwang{20%{transform:translateX(6px)}40%{transform:translateX(-5px)}60%{transform:translateX(3px)}80%{transform:translateX(-1px)}}
.ma-str.pick .vis{filter:drop-shadow(0 0 8px #ffd27a)}.ma-str.out{opacity:0;transition:opacity .6s}
.ma-it.nopt,.ma-it.flat{pointer-events:none}.ma-it.flat{filter:none;object-fit:cover}.ma-it.screen{mix-blend-mode:screen}
.ma-it.steam{opacity:0;animation:maDrift 9s ease-in-out infinite alternate}
@keyframes maDrift{to{translate:0 -3%;scale:1.06}}
.ma-it.fall{animation:maFall 1.6s ease-in both}
@keyframes maFall{from{opacity:0;transform:translateY(-140%) rotate(-30deg)}to{opacity:1;transform:none}}
.ma-it.popoff{animation:maPop 1s cubic-bezier(.3,.6,.5,1) forwards}
@keyframes maPop{0%{transform:none}35%{transform:translate(-140%,-300%) rotate(200deg)}100%{transform:translate(-300%,900%) rotate(560deg)}}
.ma-it.pour{animation:maShake .12s infinite}@keyframes maShake{50%{translate:0 3px}}
.ma-spin{cursor:grab;touch-action:none;animation:maGlow 1.6s infinite}
.ma-eye{text-align:right;font:700 clamp(13px,1.4vw,18px)/1.4 system-ui;color:#ffd27a;text-shadow:0 1px 4px #000;opacity:0;transition:opacity .3s;pointer-events:none}
.ma-eye.warn{opacity:1}.ma-eye.look{opacity:1;color:#ff6b5a;font-size:clamp(15px,1.7vw,22px)}
.ma-box.caught::before{content:'';position:absolute;inset:0;z-index:9;pointer-events:none;box-shadow:inset 0 0 0 8px rgba(255,60,40,.85);animation:maFade .7s forwards}
@keyframes maFade{to{opacity:0}}
.ma-pocket{border-radius:16px;background:linear-gradient(#6b1a24,#2a0a0f);border:2px solid #c9a24c;box-shadow:inset 0 10px 20px rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px;box-sizing:border-box;color:#e9cf8e;font:600 13px system-ui}
.ma-pocket.full{box-shadow:inset 0 10px 20px rgba(0,0,0,.6),0 0 18px rgba(255,210,122,.6)}
.ma-meter{color:#f6ecd8;font:600 13px system-ui;text-shadow:0 1px 3px #000}
.ma-meter div{height:10px;margin-top:5px;border-radius:6px;background:rgba(0,0,0,.55);border:1px solid rgba(227,181,82,.5);overflow:hidden}
.ma-meter i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#e3b552,#ffd27a);transition:width .15s}
.ma-meter.low i{background:linear-gradient(90deg,#c0392b,#ff6b5a)}
.ma-pop{text-align:right;color:#ffb09a;font:700 15px system-ui;text-shadow:0 1px 3px #000;opacity:0;pointer-events:none}
.ma-pop.on{animation:maPopT 1.2s}@keyframes maPopT{15%,75%{opacity:1}100%{opacity:0}}
.ma-lane{background:linear-gradient(90deg,rgba(0,0,0,.7),rgba(0,0,0,.3));border:1px solid rgba(227,181,82,.45);border-radius:999px;overflow:hidden}
.ma-lane .ring{position:absolute;left:10%;top:50%;width:0;height:0}
.ma-lane .ring::before{content:'';position:absolute;left:-28px;top:-28px;width:56px;height:56px;box-sizing:border-box;border-radius:50%;border:3px solid #ffd27a;box-shadow:0 0 12px rgba(255,210,122,.6)}
.ma-lane .ring.flash::before{animation:maRing .25s}@keyframes maRing{from{transform:scale(1.35);background:rgba(255,210,122,.45)}}
.ma-lane .nt{position:absolute;top:50%;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff3c4,#e3b552 60%,#8a5a14);box-shadow:0 0 10px rgba(255,210,122,.7)}
.ma-lane .nt.hit{transform:scale(1.8);opacity:0;transition:all .25s}.ma-lane .nt.miss{background:#7a2a22;opacity:.5}
.ma-hand{transform-origin:50% 90%}.ma-hand img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(2px 4px 3px rgba(0,0,0,.6))}
.ma-badge{text-align:right;color:#f6ecd8;font:600 13px system-ui;text-shadow:0 1px 3px #000}
.ma-badge b{font:700 20px ui-monospace,Consolas,monospace;color:#ff9a3c;margin:0 4px}
.ma-ledger{display:flex;flex-direction:column;gap:3%;padding:3% 2%;box-sizing:border-box;font:clamp(10px,1.05vw,14px)/1.2 'Segoe Script','Bradley Hand','STKaiti','KaiTi',cursive;color:#2b3a6b;transform:rotate(-.6deg)}
.ma-ledger .r{display:grid;grid-template-columns:.9fr 1fr 1.5fr 1fr;gap:4px;border-bottom:1px solid rgba(80,60,30,.25);padding-bottom:4px}
.ma-ledger .h{font:700 clamp(9px,.9vw,12px) system-ui;color:#6b4a1c}
.ma-sig{position:relative;margin-top:2%;font:600 clamp(9px,.85vw,12px) system-ui;color:#6b4a1c}
.ma-sig svg{display:block;width:100%;height:auto;overflow:visible}
.ma-sig .g{fill:none;stroke:rgba(40,40,60,.45);stroke-width:3;stroke-dasharray:4 7}
.ma-sig .ink{fill:none;stroke:#1d2a5a;stroke-width:6;stroke-linecap:round;stroke-linejoin:round}
.ma-pad{cursor:crosshair;touch-action:none}
.ma-powder{border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.8) 0 2px,transparent 3px) 0 0/13px 13px,radial-gradient(circle,rgba(240,235,225,.7),rgba(240,235,225,.2) 68%,transparent 72%);opacity:0;pointer-events:none}
.ma-gauge{border-radius:8px;background:rgba(0,0,0,.6);border:1px solid #e3b552}
.ma-gauge i{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#f3efe6,#bfb8a8);border-radius:6px}
.ma-gauge::before{content:'';position:absolute;left:-4px;right:-4px;bottom:55%;height:17%;border:2px solid #7dff9a;border-radius:4px;box-shadow:0 0 8px rgba(125,255,154,.5)}
.ma-gauge b{position:absolute;right:140%;bottom:60%;white-space:nowrap;color:#7dff9a;font:700 12px system-ui;text-shadow:0 1px 2px #000}
.ma-stir img{position:absolute;left:40%;top:0;width:78%;transform:rotate(12deg);filter:drop-shadow(0 6px 10px rgba(0,0,0,.6));pointer-events:none}
.ma-btn.quick{background:linear-gradient(#ff8a6a,#c0392b);color:#fff;border-color:#ffb09a;animation:maBlink .5s infinite}
.ma-led{aspect-ratio:1;border-radius:50%;background:#3a2a1a;box-shadow:inset 0 0 3px #000;transition:all .15s}
.ma-led.go{background:#5dff7a;box-shadow:0 0 14px #5dff7a}.ma-led.no{background:#ff4a3a;box-shadow:0 0 14px #ff4a3a}
.ma-slot{border-radius:6px}
.ma-card{border-radius:5px;background:linear-gradient(90deg,#1a1a1a 0 20%,#fbfbf8 20%);box-shadow:0 4px 10px rgba(0,0,0,.6);cursor:grab;touch-action:none;animation:maGlow 1.6s infinite}
.ma-card::after{content:'';position:absolute;left:34%;right:12%;top:18%;bottom:18%;background:repeating-linear-gradient(165deg,transparent 0 6px,rgba(212,170,70,.65) 6px 8px)}
.ma-spot{cursor:pointer;border-radius:40%;background:radial-gradient(ellipse,rgba(180,200,255,.22),transparent 72%);box-shadow:0 0 30px rgba(180,200,255,.18);animation:maBlink 1.8s infinite}
.ma-black{background:#000;opacity:0;pointer-events:none}
.ma-therm svg{width:100%;height:100%;display:block;filter:drop-shadow(0 4px 8px rgba(0,0,0,.6))}
.ma-fog{background:radial-gradient(ellipse at 50% 45%,rgba(228,234,238,.7),rgba(228,234,238,.45) 70%,rgba(228,234,238,.15));backdrop-filter:blur(5px);opacity:0;pointer-events:none;border-radius:10px;filter:blur(3px)}
.ma-inset{aspect-ratio:1;border-radius:50%;box-shadow:0 0 0 4px rgba(0,0,0,.4),0 10px 30px rgba(0,0,0,.7)}.ma-inset svg{width:100%;height:100%;display:block}
.ma-lightning{background:#dfe8ff;opacity:0;pointer-events:none;mix-blend-mode:screen}
.ma-lightning.on{animation:maLt .7s}@keyframes maLt{10%{opacity:.55}20%{opacity:.1}30%{opacity:.4}100%{opacity:0}}
.ma-tug{display:flex;align-items:center;gap:10px;color:#f6ecd8;font:700 14px system-ui;text-shadow:0 1px 3px #000}
.ma-tug div{flex:1;height:14px;border-radius:8px;background:rgba(0,0,0,.6);border:1px solid #e3b552;position:relative;overflow:hidden}
.ma-tug i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#1f3a7a,#4a7ad8)}
.ma-tug b{position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;background:#ffd27a}
.ma-ad{display:flex;gap:16%;justify-content:center}
.ma-ad button{width:64px;height:64px;border-radius:14px;border:2px solid #e3b552;background:rgba(20,14,10,.8);color:#ffd27a;font:800 24px system-ui;cursor:pointer;touch-action:none}
.ma-ad button.hit{background:#e3b552;color:#2a1a08}
.ma-logpage{background:#efe4c8 repeating-linear-gradient(transparent 0 calc(10% - 1px),rgba(90,110,150,.35) calc(10% - 1px) 10%);padding:3% 0 0 1%;box-sizing:border-box;overflow:hidden;font:clamp(9px,1vw,13px)/1 'Segoe Script','STKaiti','KaiTi',cursive;color:#23305e;transform-origin:0 50%;transition:transform .6s}
.ma-logpage:not(.stub){box-shadow:0 2px 8px rgba(0,0,0,.35)}
.ma-logpage::before{content:'';position:absolute;left:11%;top:0;bottom:0;border-left:2px dashed rgba(120,60,30,.45)}
.ma-logpage.stub::before{display:none}
.ma-logpage p{margin:0;height:10%;display:flex;align-items:center;white-space:nowrap;gap:.6em}
.ma-logpage.free{z-index:6!important;cursor:pointer;clip-path:inset(0 0 0 11%)}.ma-logpage.free::before{display:none}
.ma-logpage.fold1{transform:translate(18%,-6%) rotate(7deg) scaleX(.5)!important}
.ma-logpage.fold2{transform:translate(18%,-6%) rotate(7deg) scale(.5,.5)!important}
.ma-tearline{background:repeating-linear-gradient(transparent 0 4px,rgba(60,40,20,.85) 4px 8px)}
.ma-tearline.jag{background:repeating-linear-gradient(170deg,#5a3a1a 0 3px,transparent 3px 7px);width:.9%!important}
.ma-grip{aspect-ratio:1;border-radius:50%;background:radial-gradient(#ffd27a,#b8862f);box-shadow:0 0 12px rgba(255,210,122,.8);cursor:grab;touch-action:none;animation:maGlow 1.6s infinite}
`;
