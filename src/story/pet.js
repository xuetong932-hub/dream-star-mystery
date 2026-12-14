// The detective pet (探案助手 · 小珍珠): a chibi mermaid detective who floats in a corner of the
// screen. She holds every tool that used to sit on the HUD: double-click her and the tools open
// in a ring around her. Drag her anywhere (she swims there); click her and she reacts; leave her
// alone long enough and she falls asleep. Twelve poses, drawn with Gemini, live in assets/ui/pet/.
//
// createPet({ items, idleLines }) → { setVisible, open, close, ringOpen, react, say, el }
//   items(): [{ id, icon, title, key, text, n, pose, line, f }] — what the ring shows right now
//   idleLines(): strings she may mutter when nothing is happening
import { T } from '../i18n.js';
import { ctx, tone, noise, plop, swoosh, clink, R } from '../minigames/foley.js';

const POSES = ['idle', 'wave', 'think', 'magnify', 'surprise', 'sleep', 'swim', 'write', 'present', 'cheer', 'watch', 'worry'];
const SRC = (p) => `assets/ui/pet/${p}.png`;
const POS_KEY = 'dreamship.pet.pos.v1';
for (const p of POSES) { const im = new Image(); im.src = SRC(p); }   // preload: poses swap instantly

// ---------- sound: everything is synthesised, so it follows the 音效 slider ----------
const sfx = (fn) => { try { const A = ctx(); if (A) fn(A.ac.currentTime); } catch { /* audio not started yet */ } };
const S = {
  bubble: () => sfx((t) => plop(t, R(520, 900), 0.12)),
  talk: () => sfx((t) => { for (let i = 0; i < 3; i++) tone(t + i * 0.07, 0.06, { f: R(880, 1250), f2: R(900, 1400), type: 'triangle', vol: 0.045 }); }),
  open: () => sfx((t) => { swoosh(t, 0.35, 400, 2600, 0.12); [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(t + i * 0.05, 0.5, { f, vol: 0.09 }); tone(t + i * 0.05, 0.3, { f: f * 2, vol: 0.025 }); }); }),
  close: () => sfx((t) => { swoosh(t, 0.25, 2200, 500, 0.1); tone(t, 0.18, { f: 784, f2: 392, vol: 0.06 }); }),
  hover: (i) => sfx((t) => tone(t, 0.09, { f: 1047 * Math.pow(2, i / 12 * 2), type: 'triangle', vol: 0.04 })),
  pick: () => sfx((t) => { clink(t, 2400, 0.12); plop(t + 0.03, 600, 0.16); }),
  grab: () => sfx((t) => { swoosh(t, 0.22, 600, 1800, 0.1); plop(t, 420, 0.12); }),
  drop: () => sfx((t) => { plop(t, 300, 0.2); noise(t + 0.02, 0.25, { type: 'highpass', f: 2500, vol: 0.05 }); for (let i = 0; i < 3; i++) plop(t + 0.08 + i * 0.06, R(700, 1100), 0.06); }),
  pop: () => sfx((t) => { tone(t, 0.12, { f: 660, f2: 990, vol: 0.08 }); }),
  cheer: () => sfx((t) => [784, 988, 1175, 1568].forEach((f, i) => tone(t + i * 0.06, 0.25, { f, type: 'triangle', vol: 0.06 }))),
  worry: () => sfx((t) => { tone(t, 0.18, { f: 520, f2: 440, type: 'triangle', vol: 0.06 }); tone(t + 0.2, 0.25, { f: 440, f2: 330, type: 'triangle', vol: 0.06 }); }),
  sleep: () => sfx((t) => tone(t, 0.9, { f: 330, f2: 220, vol: 0.05, a: 0.2 })),
  wake: () => sfx((t) => tone(t, 0.25, { f: 440, f2: 1100, type: 'triangle', vol: 0.07 })),
};

export function createPet({ items, idleLines, clickLines, onClick }) {
  const root = document.createElement('div');
  root.className = 'pt';
  root.innerHTML = `<div class="pt-glow"></div><div class="pt-body" title="${T('双击打开工具环 · 拖动可以移动', 'Double-click to open her ring · drag to move')}"><div class="pt-flip"><img class="pt-img" alt="" draggable="false"></div></div><div class="pt-say"></div>`;
  document.body.append(root);
  const body = root.querySelector('.pt-body'), flip = root.querySelector('.pt-flip'), img = root.querySelector('.pt-img'), bubble = root.querySelector('.pt-say');
  const K = () => (innerHeight < 700 ? 0.33 : 0.4);          // on-screen px per source px
  let dragging = false, pose = '', poseT = 0, visible = false, asleep = false, ring = null, lastAct = performance.now(), sayT = 0;

  // ---------- position (the centre of her body), kept between visits ----------
  // until she has been dragged somewhere she sits bottom-right (worked out on every resize: the
  // window may have no size yet when the game loads)
  let saved = (() => { try { return JSON.parse(localStorage.getItem(POS_KEY)); } catch { return null; } })();
  const pos = { x: 0, y: 0 };
  const place = () => {
    const want = saved || { x: innerWidth - 120, y: innerHeight - 210 };
    if (!dragging) { pos.x = want.x; pos.y = want.y; }
    pos.x = Math.max(60, Math.min(innerWidth - 60, pos.x)); pos.y = Math.max(90, Math.min(innerHeight - 70, pos.y));
    root.style.left = pos.x + 'px'; root.style.top = pos.y + 'px';
  };
  addEventListener('resize', place); place();

  // ---------- poses ----------
  const setPose = (p, ms = 0) => {
    clearTimeout(poseT);
    if (p !== pose) {
      pose = p; img.src = SRC(p);
      img.onload = () => { img.style.width = img.naturalWidth * K() + 'px'; };
      if (img.complete) img.style.width = img.naturalWidth * K() + 'px';
      body.classList.remove('pop'); void body.offsetWidth; body.classList.add('pop');
    }
    root.dataset.pose = p;
    if (ms) poseT = setTimeout(() => setPose(asleep ? 'sleep' : 'idle'), ms);
  };
  setPose('idle');

  // ---------- speech bubble ----------
  // keep the bubble inside the window when she sits near an edge
  const fit = () => {
    bubble.style.marginLeft = '0px';
    const r = bubble.getBoundingClientRect(), w = r.width / 0.9 + 12;   // measured mid-pop at 0.9 scale
    const cx = r.left + r.width / 2, L = cx - w / 2, R = cx + w / 2;
    const dx = R > innerWidth ? innerWidth - R : L < 0 ? -L : 0;
    bubble.style.marginLeft = dx + 'px'; bubble.style.setProperty('--ax', -dx + 'px');   // the tail still points at her
  };
  const say = (text, ms = 2600) => {
    if (!text || bubble.classList.contains('asking')) return;
    bubble.innerHTML = text; bubble.classList.remove('on'); void bubble.offsetWidth; bubble.classList.add('on'); fit();
    S.talk(); clearTimeout(sayT); sayT = setTimeout(() => bubble.classList.remove('on'), ms);
  };

  // ---------- particles: bubbles, sparkles, zzz ----------
  const fx = (cls, txt = '', n = 1, spread = 40) => {
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.className = 'pt-fx ' + cls; p.textContent = txt;
      p.style.left = R(-spread, spread) + 'px'; p.style.top = R(-30, 10) + 'px';
      p.style.setProperty('--dx', R(-30, 30) + 'px'); p.style.setProperty('--s', R(0.6, 1.2));
      p.style.animationDelay = i * 60 + 'ms';
      root.append(p); setTimeout(() => p.remove(), 2200 + i * 60);
    }
  };
  const burst = () => fx('star', '✦', 7, 60);

  // ---------- reactions ----------
  const react = (p, line, ms = 2400) => {
    if (asleep) wake(false);
    setPose(p, ms); if (line) say(line, ms + 400);
    if (p === 'cheer' || p === 'present') { burst(); S.cheer(); }
    else if (p === 'worry') { fx('drop', '💧', 1, 30); S.worry(); }
    else if (p === 'surprise') { fx('bang', '!', 1, 10); S.pop(); }
    else S.pop();
  };
  const sleep = () => {
    if (asleep || ring) return;
    asleep = true; setPose('sleep'); S.sleep(); bubble.classList.remove('on');
    root.classList.add('zz');
  };
  const wake = (show = true) => {
    if (!asleep) return;
    asleep = false; root.classList.remove('zz'); S.wake();
    if (show) { setPose('surprise', 1500); say(T('哇！我、我没睡着！一直在盯着线索呢！', "Wha— I wasn't asleep! I was watching for clues!"), 2200); }
  };

  // ---------- pointer: click, double-click, drag ----------
  let down = null, clickT = 0, clicks = 0;
  body.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    down = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, lx: e.clientX };
    try { body.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
  });
  body.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!dragging && Math.hypot(dx, dy) > 6) {
      dragging = true; lastAct = performance.now(); if (asleep) wake(false);
      close(true); setPose('swim'); root.classList.add('drag'); S.grab();
    }
    if (dragging) {
      pos.x = down.px + dx; pos.y = down.py + dy; place();
      const vx = e.clientX - down.lx; down.lx = e.clientX;
      if (Math.abs(vx) > 1.5) flip.classList.toggle('left', vx < 0);   // she faces where she swims
      if (Math.random() < 0.18) { fx('bub', '', 1, 26); if (Math.random() < 0.3) S.bubble(); }
    }
  });
  const up = () => {
    if (!down) return;
    down = null;
    if (dragging) {
      dragging = false; root.classList.remove('drag'); flip.classList.remove('left');
      saved = { x: pos.x, y: pos.y };
      try { localStorage.setItem(POS_KEY, JSON.stringify(saved)); } catch { /* private mode */ }
      S.drop(); fx('bub', '', 4, 30); body.classList.remove('land'); void body.offsetWidth; body.classList.add('land');
      setPose('idle');
      return;
    }
    // a click: wait a moment to see whether a second one makes it a double-click
    lastAct = performance.now();
    if (++clicks === 2) { clearTimeout(clickT); clicks = 0; if (asleep) wake(false); ring ? close() : open(); return; }
    clickT = setTimeout(() => {
      clicks = 0;
      if (onClick?.()) return;
      if (asleep) { wake(); return; }
      if (ring) return;
      const pick = clickLines?.() || [
        ['wave', T('嗨～双击我，探案工具都在我这儿！', 'Hi! Double-click me — all your tools are right here!')],
        ['think', T('嗯……这艘船上，到底谁在说谎呢？', 'Hmm… who on this ship is lying?')],
        ['magnify', T('让我仔细瞧瞧……', 'Let me take a closer look…')],
        ['surprise', T('哇！别突然戳我啦！', "Eek! Don't poke me like that!")],
      ];
      const [p, l] = pick[Math.floor(Math.random() * pick.length)];
      react(p, l);
    }, 260);
  };
  body.addEventListener('pointerup', up); body.addEventListener('pointercancel', up);
  body.addEventListener('pointerenter', () => { if (!dragging && !asleep) body.classList.add('hov'); });
  body.addEventListener('pointerleave', () => body.classList.remove('hov'));

  // ---------- the ring of tools ----------
  function open() {
    if (ring || !visible) return;
    const list = items(); if (!list.length) return;
    lastAct = performance.now();
    const n = list.length, RAD = Math.max(112, Math.min(150, 34 + n * 15));
    // keep the whole ring on screen, even if she sits in a corner
    const cx = Math.max(RAD + 50, Math.min(innerWidth - RAD - 50, pos.x)), cy = Math.max(RAD + 50, Math.min(innerHeight - RAD - 50, pos.y - 20));
    ring = document.createElement('div'); ring.className = 'pt-ring';
    ring.innerHTML = `<div class="pt-rbg" style="left:${cx}px;top:${cy}px;width:${RAD * 2 + 120}px;height:${RAD * 2 + 120}px"></div>
      <svg class="pt-rline" style="left:${cx - RAD - 30}px;top:${cy - RAD - 30}px" width="${RAD * 2 + 60}" height="${RAD * 2 + 60}"><circle cx="${RAD + 30}" cy="${RAD + 30}" r="${RAD}" /><circle class="b" cx="${RAD + 30}" cy="${RAD + 30}" r="${RAD + 18}" /></svg>
      <div class="pt-rtip"></div>`;
    const tip = ring.querySelector('.pt-rtip');
    list.forEach((it, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      const b = document.createElement('button');
      b.className = 'pt-ri' + (it.dim ? ' dim' : '');
      b.style.left = cx + 'px'; b.style.top = cy + 'px';
      b.style.setProperty('--tx', Math.cos(a) * RAD + 'px'); b.style.setProperty('--ty', Math.sin(a) * RAD + 'px');
      b.style.transitionDelay = i * 45 + 'ms';
      b.innerHTML = `<span class="ic">${it.icon}</span>${it.n != null ? `<em>${it.n}</em>` : ''}<span class="lb">${it.title}</span>`;
      b.setAttribute('aria-label', it.title);
      b.onpointerenter = () => {
        S.hover(i);
        tip.innerHTML = `<b>${it.title}</b>${it.key ? `<kbd>${it.key}</kbd>` : ''}<span>${it.text}</span>`;
        // beside the ring, never on it: left of it if there is room, else right, else above
        const iy = cy + Math.sin(a) * RAD, L = cx - RAD - 64 - 260, Rt = cx + RAD + 64;
        let x, y = iy - 40;
        if (L >= 8) x = L; else if (Rt + 260 <= innerWidth - 8) x = Rt; else { x = cx - 130; y = cy - RAD - 64 - 100; }
        tip.style.left = Math.max(8, Math.min(innerWidth - 268, x)) + 'px';
        tip.style.top = Math.max(8, Math.min(innerHeight - 110, y)) + 'px';
        tip.classList.add('on');
        if (!asleep) setPose(it.pose || 'think');
      };
      b.onpointerleave = () => tip.classList.remove('on');
      b.onclick = (e) => {
        e.stopPropagation();
        S.pick(); b.classList.add('chosen');
        react(it.pose || 'idle', it.line, 2200);
        setTimeout(() => { close(true); it.f(); }, 380);
      };
      ring.append(b);
    });
    ring.addEventListener('pointerdown', (e) => { if (e.target === ring || e.target.classList.contains('pt-rbg')) { e.stopPropagation(); close(); } });
    document.body.append(ring);
    root.classList.add('ringed');
    root.style.left = cx + 'px'; root.style.top = cy + 22 + 'px';   // she swims into the middle of her ring
    if (Math.abs(cx - pos.x) + Math.abs(cy + 22 - pos.y) > 30) { flip.classList.toggle('left', cx < pos.x); setTimeout(() => flip.classList.remove('left'), 420); }
    requestAnimationFrame(() => ring.classList.add('on'));
    setPose('present'); burst(); S.open();
    bubble.classList.remove('on');           // a bubble would sit on the top tool; the tooltips do the talking
    addEventListener('keydown', esc, true);
  }
  function close(quiet = false) {
    if (!ring) return;
    const r = ring; ring = null;
    r.classList.remove('on'); r.classList.add('off');
    root.classList.remove('ringed');
    root.classList.add('back'); place(); setTimeout(() => root.classList.remove('back'), 450);   // and back to where she was
    setTimeout(() => r.remove(), 380);
    removeEventListener('keydown', esc, true);
    if (!quiet) { S.close(); setPose('idle'); }
  }
  const esc = (e) => { if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); } };

  // ---------- idle life: little actions now and then, sleep when left alone ----------
  setInterval(() => {
    if (!visible || ring || dragging) return;
    const idle = performance.now() - lastAct;
    if (idle > 75000) { sleep(); return; }
    if (asleep) { if (Math.random() < 0.5) fx('zzz', 'z', 1, 14); return; }
    if (Math.random() < 0.35) fx('bub', '', 1, 30);
    if (pose === 'idle' && Math.random() < 0.09) {
      const p = ['think', 'magnify', 'watch', 'write', 'wave'][Math.floor(Math.random() * 5)];
      const lines = idleLines();
      setPose(p, 2600);
      if (Math.random() < 0.55 && lines.length) say(lines[Math.floor(Math.random() * lines.length)], 3200);
    }
  }, 1000);

  // a question with answer buttons in her bubble; it stays until answered
  const ask = (text, opts) => {
    lastAct = performance.now(); if (asleep) wake(false);
    setPose('present');
    clearTimeout(sayT);
    bubble.innerHTML = `${text}<div class="pt-ask">${opts.map((o, i) => `<button data-i="${i}">${o.label}</button>`).join('')}</div>`;
    bubble.classList.remove('on'); void bubble.offsetWidth; bubble.classList.add('on', 'asking'); fit();
    S.talk(); fx('star', '✦', 3, 40);
    bubble.querySelectorAll('button').forEach((b) => {
      b.onpointerdown = (e) => e.stopPropagation();
      b.onclick = (e) => { e.stopPropagation(); bubble.classList.remove('asking', 'on'); S.pick(); opts[+b.dataset.i].f(); };
    });
  };
  // reading the chapter opening aloud: notebook pose, little sound waves, above the card
  let readT = 0;
  const setReading = (on) => {
    root.classList.toggle('reading', on); clearInterval(readT);
    if (on) {
      lastAct = performance.now(); if (asleep) wake(false);
      setPose('write');
      bubble.classList.remove('on');
      readT = setInterval(() => fx('note', Math.random() < 0.5 ? '♪' : '♫', 1, 20), 900);
    } else setPose('idle');
  };

  return {
    el: root, ask, setReading,
    setVisible(v) {
      if (v === visible) return;
      visible = v; root.classList.toggle("on", v); if (v) place();
      if (!v) { close(true); bubble.classList.remove('on'); }
      else if (bubble.classList.contains('asking')) { bubble.classList.add('on'); fit(); }   // the question waits for you
    },
    open, close: () => close(), ringOpen: () => !!ring,
    react, say,
    poke: () => { lastAct = performance.now(); if (asleep) wake(false); },
  };
}

const NAVY = 'linear-gradient(180deg,rgba(16,22,40,.96),rgba(7,10,20,.96))';
export const PET_CSS = `
.pt{position:fixed;z-index:44;width:0;height:0;pointer-events:none;opacity:0;transition:opacity .35s}
.pt.on{opacity:1}
.pt.ringed{z-index:201}.pt.reading{z-index:120}
.pt.reading .pt-body{animation-duration:2.4s;filter:drop-shadow(0 0 12px rgba(140,230,255,.7))}
.pt-fx.note{color:#bfe8ff;font:700 18px/1 Georgia,serif;text-shadow:0 0 6px #4aa8d8;animation:ptZ 2s ease-out forwards;left:-40px!important;top:-60px!important}
.pt-say.asking{pointer-events:auto;max-width:240px}
.pt-ask{display:flex;gap:8px;margin-top:8px;justify-content:center}
.pt-ask button{flex:1;padding:6px 10px;border-radius:9px;border:2px solid #7fd3e8;background:#e9f9ff;color:#1d4a63;font:600 13px/1.2 "Microsoft YaHei",system-ui,sans-serif;cursor:pointer;transition:transform .15s,background .15s}
.pt-ask button:first-child{background:#7fd3e8;color:#fff;border-color:#5bbfd8}
.pt-ask button:hover{transform:translateY(-2px) scale(1.04)}.pt.ringed,.pt.back{transition:opacity .35s,left .42s cubic-bezier(.3,1.2,.5,1),top .42s cubic-bezier(.3,1.2,.5,1)}
.pt.on .pt-body{pointer-events:auto}
.pt-body{position:absolute;left:-70px;top:-80px;width:140px;height:150px;cursor:grab;touch-action:none;animation:ptFloat 3.4s ease-in-out infinite;transform-origin:50% 90%}
.pt.drag .pt-body{cursor:grabbing;animation:none;transform:rotate(-4deg)}
.pt-body.hov{filter:drop-shadow(0 0 10px rgba(140,230,255,.75))}
.pt-flip{position:absolute;inset:0;transition:transform .25s}.pt-flip.left{transform:scaleX(-1)}
.pt-img{position:absolute;left:50%;bottom:0;transform:translateX(-50%);max-width:none;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 6px 10px rgba(0,20,40,.45))}
.pt-body.pop .pt-img{animation:ptPop .38s cubic-bezier(.3,1.6,.5,1)}
.pt-body.land{animation:ptLand .5s cubic-bezier(.3,1.6,.5,1),ptFloat 3.4s ease-in-out .5s infinite}
.pt[data-pose=sleep] .pt-body{animation-duration:5.5s}
.pt-glow{position:absolute;left:-46px;top:62px;width:92px;height:18px;border-radius:50%;background:radial-gradient(closest-side,rgba(120,220,255,.45),rgba(120,220,255,0));animation:ptShadow 3.4s ease-in-out infinite}
@keyframes ptFloat{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-9px) rotate(1.5deg)}}
@keyframes ptShadow{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(.8);opacity:.55}}
@keyframes ptPop{0%{transform:translateX(-50%) scale(.86,1.1)}45%{transform:translateX(-50%) scale(1.08,.94)}100%{transform:translateX(-50%) scale(1)}}
@keyframes ptLand{0%{transform:translateY(-14px) scale(.92,1.08)}50%{transform:translateY(3px) scale(1.08,.92)}100%{transform:none}}
.pt-say{position:absolute;bottom:78px;left:50%;transform:translate(-50%,6px) scale(.9);width:max-content;max-width:220px;padding:8px 13px;border-radius:14px;background:#fffaf0;color:#2a2440;border:2px solid #7fd3e8;
  font:13.5px/1.5 "Microsoft YaHei","PingFang SC",system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,30,60,.35);opacity:0;transition:opacity .2s,transform .25s cubic-bezier(.3,1.6,.5,1);pointer-events:none}
.pt-say::after{content:'';position:absolute;left:calc(50% + var(--ax, 0px));bottom:-8px;margin-left:-7px;border:7px solid transparent;border-top-color:#7fd3e8;border-bottom:0}
.pt-say.on{opacity:1;transform:translate(-50%,0) scale(1)}
.pt.ringed .pt-say{bottom:96px}
.pt-fx{position:absolute;pointer-events:none;font-style:normal}
.pt-fx.bub{width:9px;height:9px;border-radius:50%;border:1.5px solid rgba(200,245,255,.9);background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.9),rgba(140,220,255,.15) 60%);animation:ptBub 2s ease-out forwards}
.pt-fx.star{color:#ffe17a;font-size:16px;text-shadow:0 0 8px #ffd36a;animation:ptStar 1.1s ease-out forwards}
.pt-fx.zzz{color:#bfe8ff;font:700 16px/1 Georgia,serif;text-shadow:0 0 6px #4aa8d8;animation:ptZ 2.2s ease-out forwards;left:30px!important;top:-50px!important}
.pt-fx.drop{font-size:18px;animation:ptStar 1.2s ease-out forwards;top:-60px!important}
.pt-fx.bang{color:#ff6a5a;font:900 26px/1 Georgia,serif;animation:ptBang .9s ease-out forwards;left:20px!important;top:-70px!important}
@keyframes ptBub{0%{transform:translate(0,0) scale(var(--s));opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),-110px) scale(var(--s));opacity:0}}
@keyframes ptStar{0%{transform:translate(0,0) scale(.3) rotate(0);opacity:1}100%{transform:translate(calc(var(--dx)*2.4),-70px) scale(var(--s)) rotate(160deg);opacity:0}}
@keyframes ptZ{0%{transform:translate(0,0) scale(.6);opacity:0}20%{opacity:1}100%{transform:translate(24px,-50px) scale(1.3);opacity:0}}
@keyframes ptBang{0%{transform:scale(.2);opacity:0}30%{transform:scale(1.3);opacity:1}100%{transform:scale(1) translateY(-14px);opacity:0}}
.pt-ring{position:fixed;inset:0;z-index:200}
.pt-rbg{position:fixed;transform:translate(-50%,-50%) scale(.3);border-radius:50%;background:radial-gradient(closest-side,rgba(10,20,44,.78),rgba(10,20,44,.55) 70%,rgba(10,20,44,0));opacity:0;transition:opacity .3s,transform .4s cubic-bezier(.3,1.3,.5,1)}
.pt-ring.on .pt-rbg{opacity:1;transform:translate(-50%,-50%) scale(1)}
.pt-rline{position:fixed;overflow:visible;opacity:0;transition:opacity .4s .1s;animation:ptSpin 24s linear infinite;pointer-events:none}
.pt-ring.on .pt-rline{opacity:1}
.pt-rline circle{fill:none;stroke:#c9a24e;stroke-width:1.5;stroke-dasharray:4 7;opacity:.8}
.pt-rline circle.b{stroke:#7fd3e8;stroke-dasharray:1 12;stroke-width:3;stroke-linecap:round;opacity:.7}
@keyframes ptSpin{to{transform:rotate(360deg)}}
.pt-ri{position:fixed;width:60px;height:60px;margin:-30px 0 0 -30px;padding:0;border:none;border-radius:50%;background:none;cursor:pointer;transform:translate(0,0) scale(.2);opacity:0;
  transition:transform .42s cubic-bezier(.3,1.55,.5,1),opacity .25s;z-index:2}
.pt-ring.on .pt-ri{transform:translate(var(--tx),var(--ty)) scale(1);opacity:1}
.pt-ring.off .pt-ri{transition-delay:0s!important;transition-duration:.25s;transform:translate(0,0) scale(.2);opacity:0}
.pt-ring.off .pt-rbg,.pt-ring.off .pt-rline{opacity:0;transition-duration:.25s}
.pt-ri .ic{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;font-size:26px;color:#ffd56e;background:radial-gradient(circle at 50% 32%,#46598a,#1c2748 62%,#111833);
  box-shadow:0 0 0 2px #e2bd63,0 0 0 4px rgba(255,214,110,.22),0 0 16px rgba(255,205,100,.35),0 6px 14px rgba(0,0,0,.5);transition:transform .2s,box-shadow .2s,filter .2s}
.pt-ri .ic{overflow:hidden}
.pt-ri .ic img{width:100%;height:100%;border-radius:50%;transform:scale(1.2);filter:brightness(1.38) contrast(1.08) saturate(1.2)}
.pt-ri .ic svg{width:62%;height:62%;filter:drop-shadow(0 0 3px rgba(255,200,90,.7))}
.pt-ri:hover .ic,.pt-ri:focus-visible .ic{transform:scale(1.18);box-shadow:0 0 0 2px #fff0b8,0 0 0 5px rgba(255,214,110,.35),0 0 26px rgba(255,211,106,.9)}
.pt-ri:hover .ic img{filter:brightness(1.55) contrast(1.08) saturate(1.25)}
.pt-ri.dim .ic{filter:grayscale(.55) brightness(.9)}
.pt-ri.chosen .ic{animation:ptChosen .4s ease-out}
@keyframes ptChosen{50%{transform:scale(1.4);box-shadow:0 0 0 3px #fff,0 0 30px #ffd36a}}
.pt-ri em{position:absolute;right:-4px;top:-4px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#c9483a;color:#fff;font:700 11px/18px system-ui,sans-serif;font-style:normal;text-align:center;box-shadow:0 0 0 2px #0b1022}
.pt-ri .lb{position:absolute;left:50%;top:65px;transform:translateX(-50%);white-space:nowrap;font:600 12.5px/1.2 "Microsoft YaHei",system-ui,sans-serif;color:#fff1c4;text-shadow:0 1px 3px #000,0 0 6px #000,0 0 10px #000}
.pt-rtip{position:fixed;z-index:3;width:260px;box-sizing:border-box;padding:9px 12px;border-radius:4px;background:${NAVY};border:1px solid #c9a24e;color:#f6ecd8;font:13px/1.55 "Microsoft YaHei",system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.55);pointer-events:none;opacity:0;transition:opacity .15s}
.pt-rtip.on{opacity:1}
.pt-rtip b{color:#ffe2a0;font-size:14px;margin-right:6px}.pt-rtip span{display:block;margin-top:4px;opacity:.88}
.pt-rtip kbd{font:12px/1 Consolas,monospace;padding:2px 6px;border-radius:4px;background:rgba(255,211,106,.16);border:1px solid rgba(255,211,106,.5);color:#ffd36a}
`;
