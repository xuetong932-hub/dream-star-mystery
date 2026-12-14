// The guided tour (新手引导): the screen dims, one part of the interface is cut out of the dark with
// a pulsing gold frame, and a small guide card next to it says what that part is for.
// Mystery mode is led by "Inky", a leather casebook with a brass monocle; free exploring by "Gull",
// a seagull in a sailor cap. Their pictures are assets/ui/guide_mystery.png / guide_free.png
// (prompts in 设计/新手引导与图标_提示词.md); until those exist the card shows an emoji.
//
// runTour(id, steps, { guide }) → Promise. A step: { at, title, text, key, icon }.
//   at: a CSS selector or () => element; missing or hidden → the step is skipped. No `at` → centred.
// The steps seen are kept in localStorage, so each tour plays once; tourReset() clears them.
import { T } from '../i18n.js';
import { play } from '../sfx.js';

const KEY = 'dreamship.tour.v1';
const seen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
export const tourSeen = (id) => !!seen()[id];
export const tourMark = (id) => { try { localStorage.setItem(KEY, JSON.stringify({ ...seen(), [id]: 1 })); } catch { /* private mode */ } };
export const tourReset = (ids) => { try { const s = seen(); for (const id of ids) delete s[id]; localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };

let cur = null;
export const tourOpen = () => !!cur;

// pictures that are not drawn yet fall back to an emoji; probe each one once
const ready = new Map();
export function artReady(src, onReady) {
  if (!ready.has(src)) {
    ready.set(src, false);
    const im = new Image();
    im.onload = () => { ready.set(src, true); onReady?.(); };
    im.src = src;
  }
  return ready.get(src);
}

const GUIDES = {
  mystery: { img: 'assets/ui/guide_mystery.png', emoji: '📔', name: () => T('探案手记', 'Inky the Casebook') },
  free: { img: 'assets/ui/guide_free.png', emoji: '🐦', name: () => T('小海鸥', 'Gull') },
};
for (const g of Object.values(GUIDES)) artReady(g.img);   // load the portraits early, before any tour opens

const find = (at) => {
  const e = typeof at === 'function' ? at() : document.querySelector(at);
  if (!e) return null;
  const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
  return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' ? e : null;
};

export function runTour(id, steps, { guide = 'mystery', onDone } = {}) {
  if (cur) return Promise.resolve();
  const list = steps.filter((s) => !s.at || find(s.at));
  if (!list.length) return Promise.resolve();
  const G = GUIDES[guide];
  return new Promise((done) => {
    const root = document.createElement('div');
    root.className = `tr tr-${guide}`;
    root.innerHTML = `<div class="tr-hole"></div><div class="tr-card"><div class="tr-who"><span class="tr-av">${artReady(G.img) ? `<img src="${G.img}" alt="">` : G.emoji}</span><b>${G.name()}</b><span class="tr-n"></span></div>
      <h3></h3><p></p><div class="tr-dots"></div>
      <div class="tr-row"><button class="tr-skip">${T('跳过引导', 'Skip tour')}</button><span></span><button class="tr-prev">${T('上一步', 'Back')}</button><button class="tr-next"></button></div></div>`;
    document.body.append(root);
    const hole = root.querySelector('.tr-hole'), card = root.querySelector('.tr-card');
    let i = 0;
    const show = () => {
      const s = list[i], e = s.at && find(s.at);
      card.querySelector('.tr-n').textContent = `${i + 1} / ${list.length}`;
      card.querySelector('.tr-av').innerHTML = artReady(G.img) ? `<img src="${G.img}" alt="">` : G.emoji;
      card.querySelector('h3').innerHTML = `${s.icon ? `<span class="tr-ic">${s.icon}</span>` : ''}${s.title}${s.key ? ` <kbd>${s.key}</kbd>` : ''}`;
      card.querySelector('p').innerHTML = s.text;
      card.querySelector('.tr-dots').innerHTML = list.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'd' : ''}"></i>`).join('');
      card.querySelector('.tr-prev').hidden = i === 0;
      card.querySelector('.tr-next').textContent = i === list.length - 1 ? (s.last || T('开始吧！', "Let's go!")) : T('下一步', 'Next');
      place(e, s.side);
      card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    };
    const place = (e, want) => {
      const W = innerWidth, H = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, M = 14;
      if (!e) {   // centred: the whole screen dims, the card sits in the middle
        Object.assign(hole.style, { left: W / 2 + 'px', top: H / 2 + 'px', width: '0px', height: '0px' });
        hole.classList.add('none');
        card.style.left = (W - cw) / 2 + 'px'; card.style.top = (H - ch) / 2 + 'px'; card.dataset.side = 'c';
        return;
      }
      hole.classList.remove('none');
      const r = e.getBoundingClientRect(), P = 8;
      const x = r.left - P, y = r.top - P, w = r.width + P * 2, h = r.height + P * 2;
      Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      // the side with the most room: right, left, below, above
      const room = { r: W - (x + w), l: x, b: H - (y + h), t: y };
      const fits = { r: room.r >= cw + M * 2, l: room.l >= cw + M * 2, b: room.b >= ch + M * 2, t: room.t >= ch + M * 2 };
      let side = want && fits[want] ? want : room.r >= cw + M * 2 ? 'r' : room.l >= cw + M * 2 ? 'l' : room.b >= ch + M * 2 ? 'b' : 't';
      let cx, cy;
      if (side === 'r') { cx = x + w + M; cy = y + h / 2 - ch / 2; }
      else if (side === 'l') { cx = x - M - cw; cy = y + h / 2 - ch / 2; }
      else if (side === 'b') { cx = x + w / 2 - cw / 2; cy = y + h + M; }
      else { cx = x + w / 2 - cw / 2; cy = y - M - ch; }
      card.style.left = Math.max(M, Math.min(W - cw - M, cx)) + 'px';
      card.style.top = Math.max(M, Math.min(H - ch - M, cy)) + 'px';
      card.dataset.side = side;
    };
    const go = (d) => {
      if (i + d >= list.length) return end(true);
      i = Math.max(0, i + d); play('pageFlip', { vol: 0.35 }); show();
    };
    const end = (all) => {
      tourMark(id); cur = null;
      removeEventListener('keydown', key, true); removeEventListener('resize', re);
      root.classList.remove('on'); setTimeout(() => root.remove(), 300);
      play(all ? 'select' : 'click', { vol: 0.5 });
      onDone?.(); done();
    };
    const key = (e) => {   // the tour holds the keyboard: nothing behind it reacts
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.repeat) return;
      if (['ArrowRight', 'Enter', 'Space', 'KeyE'].includes(e.code)) go(1);
      else if (e.code === 'ArrowLeft') go(-1);
      else if (e.code === 'Escape') end(false);
    };
    const re = () => show();
    root.querySelector('.tr-next').onclick = () => go(1);
    root.querySelector('.tr-prev').onclick = () => go(-1);
    root.querySelector('.tr-skip').onclick = () => end(false);
    hole.onclick = () => go(1);
    root.addEventListener('pointerdown', (e) => e.stopPropagation());
    root.addEventListener('wheel', (e) => { e.stopPropagation(); e.preventDefault(); }, { passive: false });
    addEventListener('keydown', key, true); addEventListener('resize', re);
    cur = root;
    play('pageFlip', { vol: 0.5 });
    requestAnimationFrame(() => { root.classList.add('on'); show(); });
  });
}

// A hover / focus card for an icon: name, shortcut, one line on what it does.
let tip = null;
export function iconTip(btn, { title, key, text }) {
  const showTip = () => {
    if (!tip) { tip = document.createElement('div'); tip.className = 'tr-tip'; document.body.append(tip); }
    tip.innerHTML = `<b>${title}</b>${key ? `<kbd>${key}</kbd>` : ''}<span>${text}</span>`;
    const r = btn.getBoundingClientRect();
    // beside the icon column: to the right, vertically centred on the icon
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, r.right + 14) + 'px';
    tip.style.top = Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, r.top + r.height / 2 - tip.offsetHeight / 2)) + 'px';
    tip.classList.add('on');
  };
  const hide = () => tip?.classList.remove('on');
  btn.addEventListener('pointerenter', showTip); btn.addEventListener('focus', showTip);
  btn.addEventListener('pointerleave', hide); btn.addEventListener('blur', hide); btn.addEventListener('click', hide);
}
export const hideIconTip = () => tip?.classList.remove('on');

const NAVY = 'linear-gradient(180deg,rgba(16,22,40,.97),rgba(7,10,20,.97))';
export const TOUR_CSS = `
.tr{position:fixed;inset:0;z-index:300;opacity:0;transition:opacity .3s;font-family:"Microsoft YaHei","PingFang SC",system-ui,sans-serif}
.tr.on{opacity:1}
.tr-hole{position:fixed;border-radius:10px;box-shadow:0 0 0 9999px rgba(4,6,14,.74);outline:2px solid #ffd36a;outline-offset:2px;transition:left .35s,top .35s,width .35s,height .35s;cursor:pointer;animation:trPulse 1.6s ease-in-out infinite}
.tr-hole.none{outline:none;animation:none;box-shadow:0 0 0 9999px rgba(4,6,14,.8)}
@keyframes trPulse{50%{outline-color:rgba(255,211,106,.35);outline-offset:7px}}
.tr-card{position:fixed;width:min(330px,86vw);box-sizing:border-box;padding:16px 18px 14px;border-radius:4px;background:${NAVY};border:1.5px solid #c9a24e;
  box-shadow:0 0 0 4px rgba(10,14,26,.9),0 0 0 5px rgba(201,162,78,.45),0 18px 50px rgba(0,0,0,.6);color:#f6ecd8;transition:left .35s,top .35s}
.tr-card.in{animation:trIn .35s ease-out}
@keyframes trIn{from{opacity:0;transform:translateY(8px)}}
.tr-free .tr-card{background:linear-gradient(180deg,#fffaf0,#f3e6c8);color:#3a2a14;border-color:#e0a84a;box-shadow:0 0 0 4px rgba(255,255,255,.8),0 18px 50px rgba(0,0,0,.45);border-radius:14px}
.tr-who{display:flex;align-items:center;gap:9px;margin-bottom:8px;font-size:13px;color:#c9a24e;letter-spacing:.06em}
.tr-free .tr-who{color:#b07020}
.tr-av{width:58px;height:58px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:26px;background:rgba(201,162,78,.16);border:1.5px solid #c9a24e;overflow:hidden;margin-top:-30px;box-shadow:0 4px 12px rgba(0,0,0,.4)}
.tr-av img{width:100%;height:100%;object-fit:cover}
.tr-n{margin-left:auto;opacity:.7;font-size:12px}
.tr-card h3{margin:0 0 6px;font-size:18px;color:#ffe2a0;font-family:"Songti SC","Noto Serif SC",Georgia,serif;display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.tr-free .tr-card h3{color:#7a4510}
.tr-ic{font-size:20px;display:inline-flex}.tr-ic img{width:30px;height:30px}
.tr kbd,.tr-tip kbd{font:12px/1 Consolas,monospace;padding:3px 6px;border-radius:4px;background:rgba(255,211,106,.16);border:1px solid rgba(255,211,106,.5);color:#ffd36a}
.tr-free kbd{background:#fff;border-color:#e0a84a;color:#a0601a}
.tr-card p{margin:0 0 10px;font-size:14.5px;line-height:1.7}
.tr-dots{display:flex;gap:5px;margin-bottom:10px}.tr-dots i{width:6px;height:6px;border-radius:50%;background:rgba(201,162,78,.3)}.tr-dots i.d{background:rgba(201,162,78,.65)}.tr-dots i.on{background:#ffd36a;width:16px;border-radius:3px}
.tr-row{display:flex;align-items:center;gap:8px}.tr-row span{flex:1}
.tr-row button{font:inherit;font-size:13.5px;padding:6px 13px;border-radius:4px;cursor:pointer;border:1px solid #c9a24e;background:transparent;color:inherit}
.tr-row .tr-skip{border:none;opacity:.6;padding:6px 2px}.tr-row .tr-skip:hover{opacity:1}
.tr-row .tr-next{background:linear-gradient(#f0cf7a,#c9a24e);color:#2a1a08;border:none;font-weight:700}
.tr-row button[hidden]{display:none}
.tr-tip{position:fixed;z-index:250;max-width:260px;padding:9px 12px;border-radius:4px;background:${NAVY};border:1px solid #c9a24e;color:#f6ecd8;font:13px/1.55 "Microsoft YaHei",system-ui,sans-serif;
  box-shadow:0 10px 28px rgba(0,0,0,.55);pointer-events:none;opacity:0;transform:translateX(-4px);transition:opacity .15s,transform .15s}
.tr-tip.on{opacity:1;transform:none}
.tr-tip b{color:#ffe2a0;font-size:14px;margin-right:6px}.tr-tip span{display:block;margin-top:4px;opacity:.88}
`;
