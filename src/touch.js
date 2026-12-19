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
#joy { position: fixed; left: max(28px, env(safe-area-inset-left)); bottom: 28px; width: 132px; height: 132px; z-index: 35;
  border-radius: 50%; background: rgba(255,255,255,.12); border: 2px solid rgba(255,255,255,.35);
  display: none; touch-action: none; user-select: none; -webkit-user-select: none; }
body.in-room #joy { display: block; }
#joy i { position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%;
  background: rgba(255, 231, 176, .85); box-shadow: 0 3px 10px rgba(0,0,0,.35); pointer-events: none; }
#joy.run i { background: #f2b544; }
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

  // 虚拟摇杆：上下 = 前进后退，左右 = 转身，推到底 = 跑
  const joy = document.createElement('div'); joy.id = 'joy';
  const knob = document.createElement('i'); joy.appendChild(knob);
  document.body.appendChild(joy);
  rooms.joy = { f: 0, s: 0, run: false };
  let id = null;
  const R = 52;
  const set = (e) => {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const x = dx / R, y = -dy / R, m = Math.min(1, d / R);
    rooms.joy.f = y > 0.3 ? 1 : y < -0.3 ? -1 : 0;
    rooms.joy.s = Math.abs(x) > 0.2 ? x : 0;
    rooms.joy.run = rooms.joy.f > 0 && m > 0.92;
    joy.classList.toggle('run', rooms.joy.run);
  };
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; knob.style.transform = ''; joy.classList.remove('run');
    Object.assign(rooms.joy, { f: 0, s: 0, run: false });
  };
  joy.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault();
    id = e.pointerId; try { joy.setPointerCapture(id); } catch {} set(e);
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === id) { e.stopPropagation(); set(e); } });
  joy.addEventListener('pointerup', end);
  joy.addEventListener('pointercancel', end);
}
