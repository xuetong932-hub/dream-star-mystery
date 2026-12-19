// 手机横屏：触屏设备上加虚拟摇杆、横屏提示、点一下进全屏，并把键盘说明藏起来。
// 电脑上调试可在网址后加 ?touch=1 强制打开。
import { T } from './i18n.js';

export const isTouch = /[?&]touch=1/.test(location.search)
  || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);

const CSS = `
html.touch #help, html.touch #roomhud .keys { display: none !important; }
html.touch canvas { touch-action: none; }
html.touch body { overscroll-behavior: none; }
html.touch #roomhud button { font-size: 15px; min-height: 44px; padding: 8px 18px; }
html.touch #act-btn { min-height: 44px; font-size: 16px !important; padding: 10px 22px !important; }
#pad { position: fixed; bottom: 26px; z-index: 35; display: none; user-select: none; -webkit-user-select: none; }
html.ctl-right #pad { right: max(26px, env(safe-area-inset-right)); }
html.ctl-left #pad { left: max(26px, env(safe-area-inset-left)); }
body.in-room #pad { display: block; }
#joy, #dpad { width: 136px; height: 136px; touch-action: none; position: relative; }
html.ctl-dpad #joy, html.ctl-joy #dpad { display: none; }
#joy { border-radius: 50%; background: rgba(255,255,255,.12); border: 2px solid rgba(255,255,255,.35); box-sizing: border-box; }
#joy i { position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%;
  background: rgba(255, 231, 176, .85); box-shadow: 0 3px 10px rgba(0,0,0,.35); pointer-events: none; }
#joy.run i { background: #f2b544; }
#dpad b { position: absolute; width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; pointer-events: none;
  border-radius: 10px; background: rgba(20,14,34,.6); border: 1.5px solid rgba(255,231,176,.55); color: #ffe7b0; font-size: 18px; }
#dpad b.on { background: rgba(242,181,68,.9); color: #2a1a00; }
#dpad .u { left: 45px; top: 0; } #dpad .d { left: 45px; bottom: 0; } #dpad .l { left: 0; top: 45px; } #dpad .r { right: 0; top: 45px; }
#pad .run, #pad .cfg { position: absolute; width: 40px; height: 40px; border-radius: 50%; padding: 0; font-size: 18px; cursor: pointer;
  background: rgba(20,14,34,.75); border: 1.5px solid rgba(227,181,82,.8); color: #ffe7b0; }
#pad .cfg { top: -50px; }
#pad .run { bottom: 0; }
html.ctl-right #pad .cfg, html.ctl-right #pad .run { left: -50px; }
html.ctl-left #pad .cfg, html.ctl-left #pad .run { right: -50px; }
html.ctl-joy #pad .run { display: none; }
#pad .run.on { background: #f2b544; color: #2a1a00; }
#ctl-menu { position: absolute; bottom: 150px; width: 230px; padding: 12px 14px; border-radius: 14px; display: none;
  background: rgba(20,14,34,.94); border: 1px solid rgba(227,181,82,.7); color: #f6ecd8; font: 14px system-ui, sans-serif; box-shadow: 0 8px 24px rgba(0,0,0,.45); }
html.ctl-right #ctl-menu { right: 0; } html.ctl-left #ctl-menu { left: 0; }
#ctl-menu.open { display: block; }
#ctl-menu div { margin: 4px 0 6px; opacity: .8; }
#ctl-menu p { display: flex; gap: 6px; margin: 0 0 8px; }
#ctl-menu button { flex: 1; padding: 9px 0; border-radius: 8px; border: 1px solid rgba(227,181,82,.6); background: transparent; color: #ffe7b0; font: 600 14px system-ui, sans-serif; }
#ctl-menu button.on { background: #e3b552; color: #2a1a00; }
#rotate-tip { position: fixed; inset: 0; z-index: 9999; display: none; align-items: center; justify-content: center; flex-direction: column;
  gap: 14px; background: #0b1a2c; color: #ffe7b0; font: 600 18px system-ui, sans-serif; text-align: center; }
#rotate-tip span { font-size: 54px; animation: rt 1.6s ease-in-out infinite; }
@keyframes rt { 0%, 30% { transform: rotate(0); } 60%, 100% { transform: rotate(-90deg); } }
@media (orientation: portrait) { html.touch:not(.skip-rotate) #rotate-tip { display: flex; } }
#rotate-tip small { max-width: 300px; font: 400 14px/1.6 system-ui, sans-serif; color: #c9d6e6; padding: 0 20px; }
#rotate-tip button { margin-top: 6px; padding: 10px 22px; border-radius: 999px; border: 1px solid #e3b552; background: transparent;
  color: #ffe7b0; font: 600 15px system-ui, sans-serif; }
`;

export function initTouch(rooms) {
  if (!isTouch) return;
  document.documentElement.classList.add('touch');
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  const tip = document.createElement('div'); tip.id = 'rotate-tip';
  // 微信等内置浏览器常常不跟着手机转，给出办法，也允许先竖着玩，不会卡死在这页
  const inApp = /MicroMessenger|QQ\/|Weibo|DingTalk/i.test(navigator.userAgent);
  const help = inApp
    ? T('转了没反应？点右上角「···」，选「在浏览器打开」，再横过来玩', 'Not rotating? Tap “···” at the top right and open in your browser')
    : T('转了没反应？下拉控制中心，关掉「竖屏锁定」/ 打开「自动旋转」', 'Not rotating? Turn off portrait lock / turn on auto-rotate');
  tip.innerHTML = `<span>📱</span><div>${T('请把手机横过来玩', 'Please turn your phone sideways')}</div>`
    + `<small>${help}</small><button type="button">${T('先竖着看看', 'Continue in portrait')}</button>`;
  tip.querySelector('button').addEventListener('click', () => document.documentElement.classList.add('skip-rotate'));
  document.body.appendChild(tip);

  // 第一次点屏幕：进全屏并锁横屏（安卓 Chrome 支持；iPhone 不支持就算了）
  const goFull = () => {
    removeEventListener('pointerup', goFull, true);
    const el = document.documentElement;
    const p = el.requestFullscreen?.({ navigationUI: 'hide' });
    p?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  };
  if (!/[?&]touch=1/.test(location.search)) addEventListener('pointerup', goFull, true);

  // 移动操控：圆形摇杆 或 上下左右方向键，放左手或右手，玩家自己选（存在本机）
  const CFG_KEY = 'dreamship.touch.controls.v1';
  let cfg = { style: 'joy', side: 'right' };
  try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem(CFG_KEY) || '{}') }; } catch {}
  const html = document.documentElement;
  const pad = document.createElement('div'); pad.id = 'pad';
  pad.innerHTML = `<div id="joy"><i></i></div>
    <div id="dpad"><b class="u">▲</b><b class="d">▼</b><b class="l">◀</b><b class="r">▶</b></div>
    <button type="button" class="run" title="${T('奔跑', 'Run')}">🏃</button>
    <button type="button" class="cfg" title="${T('操控设置', 'Controls')}">⚙</button>
    <div id="ctl-menu">
      <div>${T('操控方式', 'Control style')}</div><p data-k="style"><button data-v="joy">${T('圆形摇杆', 'Joystick')}</button><button data-v="dpad">${T('方向键', 'D-pad')}</button></p>
      <div>${T('放在哪只手', 'Which hand')}</div><p data-k="side"><button data-v="left">${T('左手', 'Left')}</button><button data-v="right">${T('右手', 'Right')}</button></p>
    </div>`;
  document.body.appendChild(pad);
  const menu = pad.querySelector('#ctl-menu');
  const apply = () => {
    html.classList.toggle('ctl-joy', cfg.style === 'joy'); html.classList.toggle('ctl-dpad', cfg.style === 'dpad');
    html.classList.toggle('ctl-left', cfg.side === 'left'); html.classList.toggle('ctl-right', cfg.side !== 'left');
    menu.querySelectorAll('p').forEach((p) => p.querySelectorAll('button').forEach((b) => b.classList.toggle('on', cfg[p.dataset.k] === b.dataset.v)));
  };
  apply();
  // 设置面板里的点击不能漏到场景里（否则会转视角 / 开屏幕）
  ['pointerdown', 'click'].forEach((ev) => pad.addEventListener(ev, (e) => e.stopPropagation()));
  pad.querySelector('.cfg').addEventListener('click', () => menu.classList.toggle('open'));
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    cfg[b.parentElement.dataset.k] = b.dataset.v;
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); apply();
  });
  addEventListener('pointerdown', (e) => { if (menu.classList.contains('open') && !e.target.closest?.('#pad')) menu.classList.remove('open'); }, true);

  rooms.joy = { f: 0, s: 0, run: false };
  const runBtn = pad.querySelector('.run');
  let runOn = false;   // 方向键模式下的奔跑开关
  runBtn.addEventListener('click', () => { runOn = !runOn; runBtn.classList.toggle('on', runOn); if (cfg.style === 'dpad') rooms.joy.run = runOn && rooms.joy.f > 0; });

  // 两种操控共用：按住、拖动、松开（只认按下的那根手指）
  const R = 52;
  const bindStick = (el, read, reset) => {
    let id = null;
    const end = (e) => { if (e.pointerId !== id) return; id = null; reset(); Object.assign(rooms.joy, { f: 0, s: 0, run: false }); };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); menu.classList.remove('open');
      id = e.pointerId; try { el.setPointerCapture(id); } catch {} read(e);
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) { e.stopPropagation(); read(e); } });
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  const offset = (el, e) => { const r = el.getBoundingClientRect(); return [e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)]; };

  // 圆形摇杆：上下 = 前进后退，左右 = 转身，推到底 = 跑
  const joy = pad.querySelector('#joy'), knob = joy.querySelector('i');
  bindStick(joy, (e) => {
    let [dx, dy] = offset(joy, e);
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const x = dx / R, y = -dy / R, m = Math.min(1, d / R);
    rooms.joy.f = y > 0.3 ? 1 : y < -0.3 ? -1 : 0;
    rooms.joy.s = Math.abs(x) > 0.2 ? x : 0;
    rooms.joy.run = rooms.joy.f > 0 && m > 0.92;
    joy.classList.toggle('run', rooms.joy.run);
  }, () => { knob.style.transform = ''; joy.classList.remove('run'); });

  // 方向键：按哪个方向就往哪走，手指在键上滑动可以换方向（斜着按 = 边走边转），🏃 打开就跑
  const dpad = pad.querySelector('#dpad'), keys = {};
  dpad.querySelectorAll('b').forEach((b) => (keys[b.className] = b));
  const light = (f, s) => { keys.u.classList.toggle('on', f > 0); keys.d.classList.toggle('on', f < 0); keys.l.classList.toggle('on', s < 0); keys.r.classList.toggle('on', s > 0); };
  bindStick(dpad, (e) => {
    const [dx, dy] = offset(dpad, e), dead = 16;
    const f = dy < -dead ? 1 : dy > dead ? -1 : 0, s = dx > dead ? 1 : dx < -dead ? -1 : 0;
    rooms.joy.f = f; rooms.joy.s = s; rooms.joy.run = runOn && f > 0;
    light(f, s);
  }, () => light(0, 0));
}
