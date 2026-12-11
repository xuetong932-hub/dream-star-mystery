// 船东的保险箱 · 开保险箱小游戏.
// Free mode: opened at the wall safe in the Owner's Suite. Story mode: only Ella (role "wine"),
// as the "back to that night" flashback after her memories return — the 90-second blackout.
// Two locks, one behind the other (after real dial safes and The Room's puzzle boxes):
//  1. 转盘密码锁 — three numbers, turned ↻ ↺ ↻. Listen: when the dial passes the right number in the
//     right direction the wheel pack gives a deep "clunk" (and the stethoscope meter jumps). Stop
//     there and reverse to set that wheel; on the last number pull the handle.
//  2. 潮汐封印 — Victor's own inner door: a round engraving cut into three rings. Turning a ring
//     drags the next ring inward along with it; put the picture back together.
// Then take the pearl. Two modes: 自由开锁 (lights on, best time) and 断电 90 秒 (dark, a phone's
// light, 90 seconds). Art (optional, placeholders are drawn in code): assets/minigame/safe/.
import { T } from '../i18n.js';
import { play } from '../sfx.js';
import { ctx as fctx, au, noise, tone, thud, clack, click, clink, swoosh } from './foley.js';

const A = 'assets/minigame/safe/';
const COIN_KEY = 'dreamship.bar.coins.v1', BEST_KEY = 'dreamship.safe.best.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const mod = (n, m) => ((n % m) + m) % m;
const near = (v, c, tol) => Math.min(mod(v - c, 100), mod(c - v, 100)) <= tol;
const DIRS = [-1, 1, -1];               // -1 = clockwise (numbers fall), +1 = counter-clockwise
const STORY_CODE = [24, 7, 61];
const DARK_TIME = 90;

// art that may or may not exist yet: load it once, remember whether it did
const art = {};
function img(name) {
  if (art[name] !== undefined) return Promise.resolve(art[name]);
  return new Promise((res) => { const i = new Image(); i.onload = () => res(art[name] = i); i.onerror = () => res(art[name] = null); i.src = A + name; });
}

// ---------- sound ----------
const S = {
  tick() { if (!fctx()) return; click(au().ac.currentTime, 3000 + Math.random() * 600, 0.07); },
  clunk() { if (!fctx()) return; const t = au().ac.currentTime; thud(t, 170, 0.42, 0.16); clack(t + 0.01, 620, 0.16); },
  set() { if (!fctx()) return; const t = au().ac.currentTime; clack(t, 900, 0.3); thud(t + 0.03, 120, 0.4); tone(t + 0.05, 0.25, { f: 880, vol: 0.05 }); },
  slip() { if (!fctx()) return; const t = au().ac.currentTime; swoosh(t, 0.25, 2400, 600, 0.12); clack(t + 0.2, 500, 0.15); },
  rattle() { if (!fctx()) return; const t = au().ac.currentTime; for (let i = 0; i < 3; i++) clack(t + i * 0.07, 380 + i * 40, 0.25); },
  open() { if (!fctx()) return; const t = au().ac.currentTime; thud(t, 90, 0.55, 0.3); clack(t + 0.08, 700, 0.3); swoosh(t + 0.25, 0.6, 300, 1200, 0.12); },
  ring() { if (!fctx()) return; const t = au().ac.currentTime; clack(t, 1300, 0.18); noise(t, 0.18, { f: 2400, q: 6, vol: 0.05 }); },
  seal() { if (!fctx()) return; const t = au().ac.currentTime; for (const [k, f] of [[0, 660], [1, 880], [2, 1320]]) tone(t + k * 0.12, 0.6, { f, vol: 0.08 }); },
  pearl() { if (!fctx()) return; clink(au().ac.currentTime, 2400, 0.14); },
};

// ---------- styles ----------
const CSS = `
#mg-safe{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f3e4c4;user-select:none;overflow:hidden;
  background:radial-gradient(ellipse at 40% 40%,#3a2a22,#140c0a 75%)}
#mg-safe.bgimg{background:#140c0a var(--bg) center/cover no-repeat}
#mg-safe *{box-sizing:border-box}
#mg-safe button{font-family:inherit;cursor:pointer}
#mg-safe .sf-top{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:14px;padding:0 18px;background:linear-gradient(180deg,rgba(20,10,8,.94),rgba(20,10,8,.6));border-bottom:1px solid rgba(214,170,90,.45);z-index:6}
#mg-safe .sf-title{font-size:19px;letter-spacing:3px;color:#d6aa5a;font-weight:bold}
#mg-safe .sf-sp{flex:1}
#mg-safe .sf-chip{background:rgba(0,0,0,.4);border:1px solid rgba(214,170,90,.6);border-radius:16px;padding:4px 12px;font-size:15px}
#mg-safe .sf-chip.low{color:#ff8a7a;border-color:#ff8a7a;animation:sfBlink 1s infinite}
@keyframes sfBlink{50%{opacity:.5}}
#mg-safe .sf-btn{background:linear-gradient(180deg,#4a3326,#2c1d15);color:#f3e4c4;border:1px solid #d6aa5a;border-radius:8px;padding:8px 16px;font-size:15px;transition:transform .1s,filter .1s}
#mg-safe .sf-btn:hover{filter:brightness(1.2)}#mg-safe .sf-btn:active{transform:scale(.96)}
#mg-safe .sf-btn.gold{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05;font-weight:bold}
#mg-safe .sf-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px}
#mg-safe .sf-menu{position:absolute;inset:54px 0 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px}
#mg-safe .sf-menu h2{margin:0;font-size:30px;letter-spacing:6px;color:#f0d08a;text-shadow:0 2px 10px #000}
#mg-safe .sf-menu p.lead{margin:0;max-width:640px;text-align:center;line-height:1.8;opacity:.9}
#mg-safe .sf-cards{display:flex;gap:22px;flex-wrap:wrap;justify-content:center}
#mg-safe .sf-card{width:290px;background:rgba(24,14,10,.86);border:1px solid rgba(214,170,90,.55);border-radius:14px;padding:18px;text-align:left;color:inherit;font-size:14px;line-height:1.7;transition:transform .15s,border-color .15s}
#mg-safe .sf-card:hover{transform:translateY(-4px);border-color:#f0c766}
#mg-safe .sf-card b{display:block;font-size:19px;color:#f0c766;margin-bottom:6px}
#mg-safe .sf-card i{font-style:normal;opacity:.7;font-size:13px}
#mg-safe .sf-main{position:absolute;inset:54px 0 0 0;display:grid;grid-template-columns:1fr minmax(300px,28%);gap:14px;padding:14px 18px}
#mg-safe .sf-stage{position:relative;display:flex;align-items:center;justify-content:center;min-height:0}
#mg-safe .sf-door{position:relative;width:min(74vh,54vw);aspect-ratio:1;border-radius:18px;
  background:linear-gradient(145deg,#4c5a52,#26302b 60%,#1a211d);box-shadow:inset 0 0 0 10px #2b3530,inset 0 0 0 12px #8a7448,inset 0 0 60px rgba(0,0,0,.6),0 18px 40px rgba(0,0,0,.7)}
#mg-safe .sf-door.img{background:var(--door) center/contain no-repeat;box-shadow:none;filter:drop-shadow(0 18px 30px rgba(0,0,0,.7))}
#mg-safe .sf-door.img .sf-dial{left:27%;top:25.3%;width:44%}
#mg-safe .sf-door.img .sf-handle{left:72.5%;right:auto;top:39.5%;width:15%}
#mg-safe .sf-door.img .sf-lamps{top:74%}
#mg-safe .sf-door .bolt{position:absolute;width:5%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f3d98a,#8a6a2a);box-shadow:0 2px 3px #000}
#mg-safe .sf-door.img .bolt{display:none}
#mg-safe .sf-lamps{position:absolute;left:50%;top:7%;transform:translateX(-50%);display:flex;gap:14px}
#mg-safe .sf-lamps span{width:18px;height:18px;border-radius:50%;background:#2a1a14;border:2px solid #8a7448;box-shadow:inset 0 2px 4px #000;transition:all .2s}
#mg-safe .sf-lamps span.on{background:radial-gradient(circle,#fff2a8,#f0b030);box-shadow:0 0 12px #f0c040}
#mg-safe .sf-dial{position:absolute;left:19%;top:19%;width:62%;aspect-ratio:1;touch-action:none;cursor:grab}
#mg-safe .sf-dial:active{cursor:grabbing}
#mg-safe .sf-dial svg{width:100%;height:100%;overflow:visible}
#mg-safe .sf-handle{position:absolute;right:3.5%;top:40%;width:14%;aspect-ratio:1;border:none;background:none;padding:0;transition:transform .35s}
#mg-safe .sf-handle svg{width:100%;height:100%;overflow:visible}
#mg-safe .sf-handle.pull{transform:rotate(55deg)}
#mg-safe .sf-handle:hover{filter:brightness(1.25)}
#mg-safe .sf-dark{position:absolute;inset:0;pointer-events:none;z-index:3;
  background:radial-gradient(circle calc(var(--r,130) * 1px) at var(--x,50%) var(--y,50%),rgba(255,240,200,.05) 0,rgba(0,0,0,.35) 60%,rgba(2,2,4,.975) 100%)}
#mg-safe .sf-side{background:rgba(22,12,9,.86);border:1px solid rgba(214,170,90,.4);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:12px;overflow:auto;min-height:0;z-index:4}
#mg-safe .sf-side h5{margin:0;font-size:14px;color:#d6aa5a;letter-spacing:2px;font-weight:normal}
#mg-safe .sf-read{font-size:44px;text-align:center;color:#f7e7b8;font-family:Consolas,monospace;letter-spacing:4px;text-shadow:0 0 12px rgba(240,200,100,.4)}
#mg-safe .sf-read small{display:block;font-size:13px;letter-spacing:1px;color:#c8b48a;font-family:inherit}
#mg-safe canvas.sf-meter{width:100%;height:84px;background:#0c0705;border:1px solid rgba(214,170,90,.35);border-radius:8px}
#mg-safe .sf-step{font-size:14px;line-height:1.75}
#mg-safe .sf-step div{opacity:.45;padding:2px 0}
#mg-safe .sf-step div.cur{opacity:1;color:#ffe29a}
#mg-safe .sf-step div.ok{opacity:.8;color:#9fe0a5}
#mg-safe .sf-memo{font-size:13px;line-height:1.7;background:rgba(255,240,210,.07);border-left:3px solid #c24a6a;padding:8px 10px;border-radius:4px}
#mg-safe .sf-keys{font-size:12px;opacity:.65;line-height:1.7}
#mg-safe .sf-msg{position:absolute;left:50%;bottom:6%;transform:translateX(-50%);background:rgba(0,0,0,.75);border:1px solid rgba(214,170,90,.5);padding:8px 18px;border-radius:20px;font-size:15px;z-index:5;opacity:0;transition:opacity .25s;pointer-events:none;white-space:nowrap}
#mg-safe .sf-msg.on{opacity:1}
#mg-safe canvas.sf-seal{width:min(70vh,52vw);aspect-ratio:1;cursor:pointer;filter:drop-shadow(0 14px 30px rgba(0,0,0,.7))}
#mg-safe .sf-inside{position:relative;width:min(74vh,54vw);aspect-ratio:1;border-radius:18px;background:radial-gradient(ellipse at 50% 70%,#5a1424,#2a0a12 70%);box-shadow:inset 0 0 0 14px #26302b,inset 0 0 80px #000}
#mg-safe .sf-inside.img{background:var(--in) center/100% 100% no-repeat;box-shadow:none;aspect-ratio:917/819;filter:drop-shadow(0 18px 30px rgba(0,0,0,.7))}
#mg-safe .sf-inside.img .sf-pearl{width:10%}
#mg-safe .sf-cush{position:absolute;left:30%;top:52%;width:40%;height:18%;border-radius:50%;background:radial-gradient(ellipse at 50% 35%,#a8263e,#5a0e1e);box-shadow:0 10px 20px rgba(0,0,0,.6)}
#mg-safe .sf-inside.img .sf-cush{display:none}
#mg-safe .sf-pearl{position:absolute;left:var(--px,50%);top:var(--py,50%);width:15%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;cursor:grab;touch-action:none;z-index:2;
  background:radial-gradient(circle at 35% 30%,#fff 0,#f4eef8 18%,#d8d0e8 55%,#9a90b8 100%);box-shadow:0 0 30px 8px rgba(220,230,255,.55),0 0 80px 20px rgba(160,200,255,.25);animation:sfGlow 2.4s ease-in-out infinite}
#mg-safe .sf-pearl.img{background:var(--pearl) center/contain no-repeat;box-shadow:none;border-radius:0;filter:drop-shadow(0 0 22px rgba(220,230,255,.7))}
@keyframes sfGlow{50%{filter:brightness(1.15) drop-shadow(0 0 28px rgba(220,230,255,.8))}}
#mg-safe .sf-bag{position:absolute;right:3%;bottom:10%;width:min(19vh,14vw);aspect-ratio:1;z-index:4;display:flex;align-items:center;justify-content:center;font-size:64px;border:2px dashed rgba(255,190,210,.6);border-radius:16px;background:rgba(80,20,40,.35);transition:transform .15s}
#mg-safe .sf-bag.hot{transform:scale(1.1);border-color:#ffd0e0}
#mg-safe .sf-bag img{width:90%}
#mg-safe .sf-pop{position:absolute;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:9}
#mg-safe .sf-pcard{min-width:360px;max-width:520px;background:linear-gradient(180deg,#2c1a14,#180e0a);border:1px solid #d6aa5a;border-radius:14px;padding:22px 26px;text-align:center;line-height:1.75}
#mg-safe .sf-pcard h3{margin:0 0 8px;color:#f0c766;font-size:22px;letter-spacing:2px}
#mg-safe .sf-pcard .row{margin-top:14px;display:flex;gap:10px;justify-content:center}
#mg-safe.shake .sf-door{animation:sfShake .3s}
@keyframes sfShake{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
`;

let root = null, st = null, raf = 0;
export const safeOpen = () => !!root;

// opts.story: { onEnd(ok) } — Ella's flashback (dark, 90 s, her remembered code)
export function openSafe(opts = {}) {
  if (root) return;
  if (!document.getElementById('mg-safe-css')) { const s = el('style'); s.id = 'mg-safe-css'; s.textContent = CSS; document.head.append(s); }
  root = el('div'); root.id = 'mg-safe';
  document.body.append(root);
  st = { story: opts.story || null, coins: lsGet(COIN_KEY, 0), mode: null, timers: [] };
  img('bg.jpg').then((i) => { if (i && root) { root.classList.add('bgimg'); root.style.setProperty('--bg', `url(${A}bg.jpg)`); } });
  addEventListener('keydown', onKey, true);
  if (st.story) start('dark'); else menu();
  const loop = (now) => { if (!root) return; frame(now); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
}
function closeSafe(ok = false) {
  if (!root) return;
  st.timers.forEach(clearTimeout);
  removeEventListener('keydown', onKey, true);
  removeEventListener('pointermove', onLight, true);
  cancelAnimationFrame(raf);
  const r = root, story = st.story;
  root = null; st = null;
  setTimeout(() => r.remove(), 0);
  story?.onEnd?.(ok);
}
const later = (ms, f) => st.timers.push(setTimeout(() => root && f(), ms));

function top(title) {
  const free = !st.story;
  return `<div class="sf-top"><span class="sf-title">${title}</span><span class="sf-sp"></span>
    <span class="sf-chip" data-time style="display:none"></span>
    ${free ? `<span class="sf-chip">🪙 <span data-coins>${st.coins}</span></span>` : ''}
    <button class="sf-btn sf-x" data-close title="${T('离开（Esc）', 'Leave (Esc)')}">✕</button></div>`;
}
function wireTop() { root.querySelector('[data-close]').onclick = () => escape(); }

// ---------- menu ----------
function menu() {
  st.mode = null; st.g = null;
  st.timers.forEach(clearTimeout); st.timers = [];
  removeEventListener('pointermove', onLight, true);
  const best = lsGet(BEST_KEY, {});
  const fmt = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '—');
  root.innerHTML = top(T('🔐 船东的保险箱', '🔐 The Owner\'s Safe')) + `<div class="sf-menu">
    <h2>${T('船东的保险箱', 'THE OWNER\'S SAFE')}</h2>
    <p class="lead">${T('墙里嵌着一只老式转盘保险箱，门后还有维克多亲手设计的「潮汐封印」。<br>转动转盘，仔细听——转到对的数字，里面会「咚」地响一声。', 'A vintage dial safe set into the wall, and behind its door Victor\'s own "Tide Seal".<br>Turn the dial and listen — at the right number the wheels inside give a soft "clunk".')}</p>
    <div class="sf-cards">
      <button class="sf-card" data-m="free"><b>🔓 ${T('自由开锁', 'Open it at leisure')}</b>${T('灯亮着，不限时间。密码每次都不一样，只能靠听。', 'Lights on, no clock. A new code every time — you have to listen for it.')}<br><i>${T('最快纪录', 'Best time')}：${fmt(best.free)} · ${T('成功 +15 🪙', 'Success +15 🪙')}</i></button>
      <button class="sf-card" data-m="dark"><b>🌑 ${T('断电 90 秒', 'Ninety seconds of dark')}</b>${T('全船断电，只有手机一点光。90 秒内打开两道锁，拿到珍珠。', 'The ship\'s power is out; all you have is a phone\'s glow. Open both locks and take the pearl in 90 seconds.')}<br><i>${T('最快纪录', 'Best time')}：${fmt(best.dark)} · ${T('成功 +30 🪙', 'Success +30 🪙')}</i></button>
    </div></div>`;
  wireTop();
  root.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => start(b.dataset.m); });
}

// ---------- a run: dial → seal → pearl ----------
function randCode() {
  for (;;) {
    const c = [0, 0, 0].map(() => 5 + Math.floor(Math.random() * 90));
    if (near(c[0], 0, 8) || near(c[0], c[1], 12) || near(c[1], c[2], 12) || near(c[0], c[2], 6)) continue;
    return c;
  }
}
function start(mode) {
  st.mode = mode;
  const dark = mode === 'dark';
  st.g = { code: st.story ? STORY_CODE : randCode(), stage: 0, pos: 0, dir: 0, ext: 0, phase: 'dial', t0: performance.now(), limit: dark ? DARK_TIME : 0, dark, over: false, level: 0, wave: new Float32Array(140), ang: 0 };
  dialView();
}
function elapsed() { return (performance.now() - st.g.t0) / 1000; }

function dialView() {
  const g = st.g;
  root.innerHTML = top(st.story ? T('🎞 那一晚 · 断电的九十秒', '🎞 That night · ninety seconds of dark') : g.dark ? T('🌑 断电 90 秒', '🌑 Ninety seconds of dark') : T('🔓 自由开锁', '🔓 Open it at leisure')) + `<div class="sf-main">
    <div class="sf-stage"><div class="sf-door">
      ${[[6, 6], [89, 6], [6, 89], [89, 89]].map(([x, y]) => `<i class="bolt" style="left:${x}%;top:${y}%"></i>`).join('')}
      <div class="sf-lamps"><span></span><span></span><span></span></div>
      <div class="sf-dial">${dialSvg()}</div>
      <button class="sf-handle" title="${T('拉把手（空格）', 'Pull the handle (Space)')}">${handleSvg()}</button>
    </div>${g.dark ? '<div class="sf-dark"></div>' : ''}<div class="sf-msg"></div></div>
    <div class="sf-side">
      <div><h5>${T('转盘读数', 'Dial')}</h5><div class="sf-read"><span data-read>00</span><small data-dirtxt></small></div></div>
      <div><h5>🩺 ${T('听诊器', 'Stethoscope')}</h5><canvas class="sf-meter" width="280" height="84"></canvas></div>
      <div class="sf-step" data-steps></div>
      ${st.story ? `<div class="sf-memo">${T('维克多说过：「第一个数是你的生日，<b>24</b>；第二个是我们认识的那个月，<b>7</b>；最后一个……是我的幸运数字。」<br>最后一个，你从来没记住。只能靠听。', 'Victor told you once: "The first number is your birthday, <b>24</b>; the second, the month we met, <b>7</b>; the last… my lucky number."<br>You never remembered the last one. You\'ll have to listen.')}</div>` : ''}
      <div class="sf-keys">${T('拖动转盘旋转，或用 ← →（按住 Shift 一次 5 格）、滚轮。<br>空格 / 点把手：拉开。', 'Drag the dial to turn it, or use ← → (Shift = 5 at a time) or the wheel.<br>Space / click the handle: pull.')}</div>
    </div></div>`;
  wireTop();
  img('door.png').then((i) => { const d = root?.querySelector('.sf-door'); if (i && d) { d.classList.add('img'); d.style.setProperty('--door', `url(${A}door.png)`); } });
  img('handle.png').then((i) => { const h = root?.querySelector('.sf-handle'); if (i && h) h.innerHTML = `<img src="${A}handle.png" style="width:100%;height:100%;object-fit:contain">`; });
  const dial = root.querySelector('.sf-dial');
  let last = null;
  const angAt = (e) => { const r = dial.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
  dial.onpointerdown = (e) => { dial.setPointerCapture(e.pointerId); last = angAt(e); };
  dial.onpointermove = (e) => {
    if (last == null) return;
    const a = angAt(e); let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360; last = a;
    turn(-d / 3.6);
  };
  dial.onpointerup = dial.onpointercancel = () => { last = null; };
  dial.onwheel = (e) => { e.preventDefault(); turn(e.deltaY > 0 ? -1 : 1); };
  root.querySelector('.sf-handle').onclick = pull;
  if (g.dark) { addEventListener('pointermove', onLight, true); onLight({ clientX: innerWidth * 0.4, clientY: innerHeight * 0.5 }); }
  drawSteps(); drawDial();
}
function onLight(e) {
  const d = root?.querySelector('.sf-dark'); if (!d) return;
  const r = d.getBoundingClientRect();
  d.style.setProperty('--x', `${e.clientX - r.left}px`); d.style.setProperty('--y', `${e.clientY - r.top}px`);
  d.style.setProperty('--r', Math.round(Math.min(r.width, r.height) * 0.2));
}

function dialSvg() {
  let ticks = '';
  for (let n = 0; n < 100; n++) {
    const a = n * 3.6, big = n % 10 === 0, mid = n % 5 === 0;
    ticks += `<line x1="0" y1="${-92}" x2="0" y2="${big ? -80 : mid ? -84 : -87}" stroke="#f3e4c4" stroke-width="${big ? 1.6 : 0.8}" transform="rotate(${a})"/>`;
    if (big) ticks += `<text x="0" y="-68" transform="rotate(${a})" fill="#f3e4c4" font-size="9" text-anchor="middle" dominant-baseline="central" font-family="Georgia,serif">${n}</text>`;
  }
  return `<svg viewBox="-100 -100 200 200">
    <defs><radialGradient id="sfdg" cx="40%" cy="35%"><stop offset="0" stop-color="#5a5f62"/><stop offset=".7" stop-color="#25292b"/><stop offset="1" stop-color="#121415"/></radialGradient>
    <radialGradient id="sfkg" cx="40%" cy="35%"><stop offset="0" stop-color="#e8d49a"/><stop offset="1" stop-color="#7a5a22"/></radialGradient></defs>
    <circle r="99" fill="#8a7448"/><circle r="96" fill="#1a1c1d"/>
    <g data-face><circle r="94" fill="url(#sfdg)"/>${ticks}
      <circle r="52" fill="url(#sfkg)" stroke="#5a4218" stroke-width="2"/>
      ${Array.from({ length: 24 }, (_, i) => `<rect x="-2" y="-52" width="4" height="7" fill="#6a4a18" transform="rotate(${i * 15})"/>`).join('')}
      <circle r="30" fill="#c9a45a" stroke="#7a5a22" stroke-width="1.5"/><circle r="6" fill="#7a5a22"/></g>
    <path d="M0 -99 L-6 -110 L6 -110 Z" fill="#f0c766" stroke="#5a4218"/>
  </svg>`;
}
function handleSvg() {
  return `<svg viewBox="-50 -50 100 100"><g stroke="#5a4218" stroke-width="2">
    ${[0, 120, 240].map((a) => `<g transform="rotate(${a})"><rect x="-5" y="-46" width="10" height="40" rx="4" fill="#c9a45a"/><circle cy="-44" r="8" fill="#e8d49a"/></g>`).join('')}
    <circle r="14" fill="#b08a40"/></g></svg>`;
}
const value = () => mod(Math.round(st.g.pos), 100);
function drawDial() {
  const g = st.g, face = root.querySelector('[data-face]'); if (!face) return;
  face.setAttribute('transform', `rotate(${(-g.pos * 3.6).toFixed(2)})`);
  root.querySelector('[data-read]').textContent = String(value()).padStart(2, '0');
  const d = g.dir < 0 ? T('↻ 顺时针', '↻ clockwise') : g.dir > 0 ? T('↺ 逆时针', '↺ counter-clockwise') : '';
  root.querySelector('[data-dirtxt]').textContent = d;
  root.querySelectorAll('.sf-lamps span').forEach((s, i) => s.classList.toggle('on', i < g.stage));
}
function drawSteps() {
  const g = st.g, box = root.querySelector('[data-steps]'); if (!box) return;
  const L = [
    T('① 顺时针 ↻ 转，听到「咚」就停在那一格，然后反过来转。', '① Turn ↻ clockwise. At the "clunk", stop on that number and reverse.'),
    T('② 逆时针 ↺ 转，再找一声「咚」，停下，再反过来。', '② Turn ↺ counter-clockwise to the next "clunk", stop, and reverse.'),
    T('③ 顺时针 ↻ 转到最后一声「咚」，停住，拉把手。', '③ Turn ↻ clockwise to the last "clunk", stop, and pull the handle.'),
  ];
  box.innerHTML = `<h5>${T('步骤', 'Steps')}</h5>` + L.map((t, i) => `<div class="${i < g.stage ? 'ok' : i === g.stage ? 'cur' : ''}">${i < g.stage ? '✔ ' : ''}${t}</div>`).join('');
}
function msg(t, ms = 1600) {
  const m = root?.querySelector('.sf-msg'); if (!m) return;
  m.textContent = t; m.classList.add('on');
  clearTimeout(m._t); m._t = setTimeout(() => m.classList.remove('on'), ms);
}

// the dial moved by dn numbers (+ = counter-clockwise, numbers rise)
function turn(dn) {
  const g = st.g; if (!g || g.phase !== 'dial' || g.over || !dn) return;
  const from = g.pos, to = from + dn, s = Math.sign(dn);
  // every number that passes under the index
  const a = Math.round(from), b = Math.round(to);
  for (let k = a; k !== b; k += s) {
    const v = mod(k + s, 100);
    S.tick(); g.level = Math.max(g.level, 0.18);
    if (g.stage < 3 && s === DIRS[g.stage] && v === g.code[g.stage]) { S.clunk(); g.level = 1; }
  }
  g.pos = to;
  // direction changes (with a little slack so a shaky hand doesn't count as a reversal)
  if (g.dir === 0 || s === g.dir) { g.dir = s; g.ext = to; }
  else if (Math.abs(to - g.ext) >= 0.6) { reversed(mod(Math.round(g.ext), 100), g.dir); g.dir = s; g.ext = to; }
  drawDial();
}
function reversed(at, was) {
  const g = st.g;
  if (g.stage < 2 && was === DIRS[g.stage] && near(at, g.code[g.stage], 1)) {
    g.stage++; S.set(); msg(T(`咔哒——第 ${g.stage} 个齿轮到位了。`, `Click — wheel ${g.stage} is set.`));
    drawSteps();
  } else if (g.stage > 0) {
    g.stage = 0; S.slip(); msg(T('齿轮滑脱了……从第一个数重新来。', 'The wheels slipped… start again from the first number.'));
    drawSteps();
  }
}
function pull() {
  const g = st.g; if (!g || g.phase !== 'dial' || g.over) return;
  const h = root.querySelector('.sf-handle');
  if (g.stage === 2 && g.dir !== DIRS[1] && near(value(), g.code[2], 1)) {
    g.stage = 3; drawDial(); h.classList.add('pull'); S.open();
    msg(T('门开了！里面还有一道锁……', 'It opens! There\'s another lock inside…'), 2000);
    later(1300, sealView);
    return;
  }
  S.rattle(); h.classList.add('pull'); later(260, () => h.classList.remove('pull'));
  root.classList.add('shake'); later(320, () => root.classList.remove('shake'));
  if (g.stage > 0) { g.stage = 0; drawSteps(); drawDial(); }
  msg(T('把手纹丝不动。', 'The handle won\'t budge.'));
}

// ---------- the Tide Seal: three rings, each drags its inner neighbour ----------
const RINGS = [[0.28, 0.52], [0.52, 0.76], [0.76, 1.0]];   // inner, middle, outer (fractions of the radius)
const LINK = [[0], [1, 0], [2, 1]];                          // turning a ring also turns these
function sealView() {
  const g = st.g; g.phase = 'seal';
  g.rot = [0, 0, 0]; g.show = [0, 0, 0];
  let n = 0;
  for (;;) {                                // scramble with legal moves so it is always solvable
    const i = Math.floor(Math.random() * 3); for (const j of LINK[i]) g.rot[j] = mod(g.rot[j] - 1, 8);
    if (++n >= 7 && g.rot.every((r) => r !== 0)) break;
  }
  g.show = g.rot.slice();
  g.moves = 0;
  const stage = root.querySelector('.sf-stage');
  stage.innerHTML = `<canvas class="sf-seal" width="640" height="640"></canvas>${g.dark ? '<div class="sf-dark"></div>' : ''}<div class="sf-msg"></div>`;
  const side = root.querySelector('.sf-side');
  side.innerHTML = `<div><h5>🌊 ${T('潮汐封印', 'The Tide Seal')}</h5></div>
    <div class="sf-step"><div class="cur">${T('维克多亲手做的内门：一幅铜刻被切成了三圈。', 'Victor\'s own inner door: one brass engraving cut into three rings.')}</div>
    <div class="cur">${T('点一圈 → 它顺时针转一格，并<b>带着里面那一圈</b>一起转。', 'Click a ring → it turns one notch clockwise, <b>dragging the ring inside it</b> along.')}</div>
    <div class="cur">${T('右键（或按住 Shift 点）→ 逆时针。', 'Right-click (or Shift-click) → counter-clockwise.')}</div>
    <div class="cur">${T('把图案拼回原样，封印就会松开。', 'Put the picture back together and the seal lets go.')}</div></div>
    ${st.story ? `<div class="sf-memo">${T('提示：先对外圈，再对中圈，最后对最里面那一圈。', 'Tip: line up the outer ring first, then the middle, then the innermost.')}</div>` : ''}
    <div class="sf-keys" data-moves>${T('已转动', 'Turns')}：0</div>`;
  const cv = stage.querySelector('canvas');
  const hit = (e) => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    const d = Math.hypot(x, y) / 0.47;
    return RINGS.findIndex(([a, b]) => d >= a && d < b);
  };
  cv.onclick = (e) => spin(hit(e), e.shiftKey ? -1 : 1);
  cv.oncontextmenu = (e) => { e.preventDefault(); spin(hit(e), -1); };
  img('seal.png').then(() => {});
  if (g.dark) onLight({ clientX: innerWidth * 0.4, clientY: innerHeight * 0.5 });
}
function spin(i, s) {
  const g = st.g; if (i < 0 || g.phase !== 'seal' || g.over) return;
  for (const j of LINK[i]) g.rot[j] = mod(g.rot[j] + s, 8);
  g.moves++; S.ring();
  const m = root.querySelector('[data-moves]'); if (m) m.textContent = `${T('已转动', 'Turns')}：${g.moves}`;
  if (g.rot.every((r) => r === 0)) {
    g.phase = 'sealdone'; later(500, () => { S.seal(); msg(T('封印松开了。', 'The seal lets go.'), 1600); });
    later(1700, pearlView);
  }
}
function drawSeal(c, size) {
  const R = size * 0.47, cx = size / 2, cy = size / 2, g = st.g;
  c.clearRect(0, 0, size, size);
  const src = art['seal.png'];
  const paint = (rot) => {          // the whole engraving, turned by rot notches
    c.save(); c.translate(cx, cy); c.rotate(rot * Math.PI / 4);
    if (src) c.drawImage(src, -R, -R, R * 2, R * 2);
    else placeholderSeal(c, R);
    c.restore();
  };
  // fixed centre
  c.save(); c.beginPath(); c.arc(cx, cy, R * RINGS[0][0], 0, Math.PI * 2); c.clip(); paint(0); c.restore();
  RINGS.forEach(([a, b], i) => {
    g.show[i] += (g.rot[i] - g.show[i]) * 0.25;
    c.save(); c.beginPath(); c.arc(cx, cy, R * b, 0, Math.PI * 2); c.arc(cx, cy, R * a, 0, Math.PI * 2, true); c.clip('evenodd');
    paint(g.show[i]); c.restore();
    c.beginPath(); c.arc(cx, cy, R * a, 0, Math.PI * 2); c.strokeStyle = 'rgba(30,18,6,.9)'; c.lineWidth = 4; c.stroke();
  });
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.strokeStyle = '#3a2810'; c.lineWidth = 8; c.stroke();
  // notch pointers on the frame
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 - Math.PI / 2; c.beginPath(); c.arc(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12), k ? 3 : 6, 0, Math.PI * 2); c.fillStyle = k ? '#8a7448' : '#f0c766'; c.fill(); }
}
// stand-in art until seal.png arrives: a brass disc with a mermaid, waves and a star
function placeholderSeal(c, R) {
  const gr = c.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
  gr.addColorStop(0, '#f1d58e'); gr.addColorStop(0.6, '#c79a46'); gr.addColorStop(1, '#7a5520');
  c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(70,40,10,.55)'; c.lineWidth = 3;
  for (let k = 0; k < 6; k++) { c.beginPath(); for (let x = -R; x <= R; x += 6) { const y = R * (0.5 - k * 0.12) + Math.sin(x / 22 + k) * 8; x === -R ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
  c.font = `${R * 1.15}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.globalAlpha = 0.92; c.fillText('🧜‍♀️', 0, R * 0.05); c.globalAlpha = 1;
  c.font = `${R * 0.3}px "Segoe UI Emoji",sans-serif`; c.fillText('⭐', 0, -R * 0.84); c.fillText('🐚', R * 0.62, R * 0.62); c.fillText('🌙', -R * 0.66, -R * 0.5);
}

// ---------- the pearl ----------
function pearlView() {
  const g = st.g; g.phase = 'pearl';
  const stage = root.querySelector('.sf-stage');
  stage.innerHTML = `<div class="sf-inside"><div class="sf-cush"></div><div class="sf-pearl"></div>
    </div><div class="sf-bag">${art['bag.png'] ? `<img src="${A}bag.png">` : '👜'}</div>${g.dark ? '<div class="sf-dark"></div>' : ''}<div class="sf-msg"></div>`;
  img('inside.png').then((i) => { const d = root?.querySelector('.sf-inside'); if (i && d) { d.classList.add('img'); d.style.setProperty('--in', `url(${A}inside.png)`); d.style.setProperty('--px', '44%'); d.style.setProperty('--py', '64%'); } });
  img('pearl.png').then((i) => { const d = root?.querySelector('.sf-pearl'); if (i && d) { d.classList.add('img'); d.style.setProperty('--pearl', `url(${A}pearl.png)`); } });
  img('bag.png').then((i) => { const d = root?.querySelector('.sf-bag'); if (i && d) d.innerHTML = `<img src="${A}bag.png">`; });
  root.querySelector('.sf-side').innerHTML = `<div><h5>🦪 ${T('美人鱼之泪', 'The Mermaid\'s Tear')}</h5></div>
    <div class="sf-step"><div class="cur">${st.story ? T('把珍珠拖进你的手袋。快——灯随时会亮。', 'Drag the pearl into your handbag. Quickly — the lights could come back any second.') : T('把珍珠拖进手袋。', 'Drag the pearl into the handbag.')}</div></div>`;
  S.pearl(); if (g.dark) onLight({ clientX: innerWidth * 0.4, clientY: innerHeight * 0.5 });
  const p = stage.querySelector('.sf-pearl'), bag = stage.querySelector('.sf-bag'), box = stage.querySelector('.sf-inside');
  let drag = null;
  p.onpointerdown = (e) => { p.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; };
  p.onpointermove = (e) => {
    if (!drag) return;
    const r = box.getBoundingClientRect();
    p.style.left = `${((e.clientX - r.left) / r.width) * 100}%`; p.style.top = `${((e.clientY - r.top) / r.height) * 100}%`;
    const b = bag.getBoundingClientRect(); bag.classList.toggle('hot', e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom);
  };
  p.onpointerup = () => {
    if (!drag) return; drag = null;
    if (bag.classList.contains('hot')) { p.remove(); bag.classList.remove('hot'); S.pearl(); finish(true); }
    else { p.style.left = ''; p.style.top = ''; }
  };
}

// ---------- the end of a run ----------
function finish(ok) {
  const g = st.g; if (g.over) return; g.over = true;
  const t = elapsed();
  removeEventListener('pointermove', onLight, true);
  const pop = el('div', 'sf-pop');
  if (st.story) {
    pop.innerHTML = ok
      ? `<div class="sf-pcard"><h3>${T('珍珠在你的手袋里了', 'The pearl is in your handbag')}</h3><p>${T('你轻轻合上保险箱的门。<br>卧室那边一点声音都没有——维克多躺在床上，一动不动。<br>你没敢走近，转身就走。几秒钟后，灯亮了。', 'You ease the safe door shut.<br>Not a sound from the bedroom — Victor lies on the bed, quite still.<br>You don\'t dare go closer. You turn and leave. Seconds later the lights come on.')}</p><div class="row"><button class="sf-btn gold" data-a="go">${T('继续', 'Continue')}</button></div></div>`
      : `<div class="sf-pcard"><h3>${T('灯……要亮了', 'The lights… any second now')}</h3><p>${T('记忆在这里模糊了一下。<br>那天晚上你确实打开了它——再回想一次。', 'The memory blurs here.<br>You did open it that night — try remembering it again.')}</p><div class="row"><button class="sf-btn gold" data-a="again">${T('再回想一次', 'Remember it again')}</button><button class="sf-btn" data-a="skip">${T('跳过', 'Skip')}</button></div></div>`;
  } else {
    let coins = 0, rec = false;
    if (ok) {
      coins = g.dark ? 30 : 15; st.coins += coins; lsSet(COIN_KEY, st.coins);
      const best = lsGet(BEST_KEY, {}), k = g.dark ? 'dark' : 'free';
      if (!best[k] || t < best[k]) { best[k] = t; lsSet(BEST_KEY, best); rec = true; }
    }
    const tt = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    pop.innerHTML = `<div class="sf-pcard"><h3>${ok ? T('🦪 打开了！', '🦪 Cracked it!') : T('💡 灯亮了', '💡 The lights are back')}</h3>
      <p>${ok ? T(`用时 <b>${tt}</b>`, `Time <b>${tt}</b>`) + (rec ? ` <span style="color:#9fe0a5">${T('新纪录！', 'New best!')}</span>` : '') + `<br>${T('获得', 'Earned')} <b style="color:#f0c766">🪙 ${coins}</b>` : T('走廊里传来脚步声……这次没来得及。', 'Footsteps in the corridor… not this time.')}</p>
      <p style="opacity:.75;font-size:13px">${T('这次的密码是', 'The code was')} ${g.code.join(' - ')}</p>
      <div class="row"><button class="sf-btn gold" data-a="again">${T('再来一次', 'Again')}</button><button class="sf-btn" data-a="menu">${T('返回', 'Back')}</button></div></div>`;
    const c = root.querySelector('[data-coins]'); if (c) c.textContent = st.coins;
  }
  root.append(pop);
  play(ok ? 'bell' : 'wrong', { vol: 0.5 });
  const on = (a, f) => { const b = pop.querySelector(`[data-a=${a}]`); if (b) b.onclick = f; };
  on('go', () => closeSafe(true));
  on('skip', () => closeSafe(false));
  on('again', () => { pop.remove(); start(st.mode); });
  on('menu', () => { pop.remove(); menu(); });
}

// ---------- each frame: the clock, the stethoscope, the seal ----------
function frame() {
  const g = st?.g; if (!g) return;
  const tEl = root.querySelector('[data-time]');
  if (tEl) {
    const t = elapsed();
    if (g.limit) {
      const left = Math.max(0, g.limit - t);
      tEl.style.display = ''; tEl.textContent = `⏱ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
      tEl.classList.toggle('low', left <= 20);
      if (!g.over && left <= 0) finish(false);
    } else if (!g.over) { tEl.style.display = ''; tEl.textContent = `⏱ ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; }
  }
  const mc = root.querySelector('canvas.sf-meter');
  if (mc) {
    const c = mc.getContext('2d'), w = mc.width, h = mc.height, wv = g.wave;
    wv.copyWithin(0, 1); wv[wv.length - 1] = g.level * (0.75 + Math.random() * 0.25); g.level *= 0.8;
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(214,170,90,.18)'; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    c.beginPath();
    for (let i = 0; i < wv.length; i++) { const x = (i / (wv.length - 1)) * w, a = wv[i] * h * 0.46 * (i % 2 ? 1 : -1); i ? c.lineTo(x, h / 2 + a) : c.moveTo(x, h / 2 + a); }
    const hot = Math.max(...wv.slice(-20)) > 0.6;
    c.strokeStyle = hot ? '#ffd27a' : '#7fd0a8'; c.lineWidth = hot ? 2.2 : 1.4; c.stroke();
  }
  const sc = root.querySelector('canvas.sf-seal');
  if (sc && (g.phase === 'seal' || g.phase === 'sealdone')) drawSeal(sc.getContext('2d'), sc.width);
}

// ---------- keys ----------
function escape() {
  const pop = root.querySelector('.sf-pop');
  if (pop && !st.g?.over) { pop.remove(); return; }
  if (st.story) {
    if (pop) return;
    const p = el('div', 'sf-pop');
    p.innerHTML = `<div class="sf-pcard"><h3>${T('离开这段回忆？', 'Leave this memory?')}</h3><p>${T('跳过的话，剧情照常继续。', 'If you skip it, the story carries on as normal.')}</p><div class="row"><button class="sf-btn gold" data-a="stay">${T('继续回想', 'Keep remembering')}</button><button class="sf-btn" data-a="skip">${T('跳过', 'Skip')}</button></div></div>`;
    root.append(p);
    p.querySelector('[data-a=stay]').onclick = () => p.remove();
    p.querySelector('[data-a=skip]').onclick = () => closeSafe(false);
    return;
  }
  if (pop) { pop.remove(); menu(); return; }
  if (st.mode) menu(); else closeSafe();
}
function onKey(e) {
  if (!root) return;
  if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); escape(); return; }
  const g = st.g; if (!g || g.phase !== 'dial' || root.querySelector('.sf-pop')) return;
  const n = e.shiftKey ? 5 : 1;
  if (e.code === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); turn(n); }
  else if (e.code === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); turn(-n); }
  else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); pull(); }
}

// for testing in the console
export const _safe = { get st() { return st; }, turn, pull, spin, finish };
