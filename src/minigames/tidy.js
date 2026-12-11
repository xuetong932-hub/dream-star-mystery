// 套房整理 · 收纳清洁小游戏 (free-explore mode only; opened at the desk of any suite / cabin).
// A front "dollhouse" view of a cabin in a mess: drag every belonging back to its outlined spot,
// drop litter in the bin and dirty clothes in the basket, then clean — cloth for dust, spray +
// brush for rug stains, vacuum for crumbs, squeegee for smeared glass, feather duster for cobwebs.
// Each owner's cabin has one keepsake of theirs lying about; they come back to a spotless room.
// Story mode also opens it as "the search" (opts.search): playing a killer, you have 3 minutes to tidy
// your own cabin and throw every piece of evidence out of the porthole before the searchers come.
// Art is cut by 小游戏/工具/cut_tidy.py into assets/minigame/tidy/.
import { T } from '../i18n.js';
import { play } from '../sfx.js';

const A = 'assets/minigame/tidy/';
const P = 'assets/portraits/';
const WW = 1600, WH = 899;                         // world = bg.jpg pixels
const HR = 0.5;                                    // dirt canvases are half resolution
const COIN_KEY = 'dreamship.bar.coins.v1', BEST_KEY = 'dreamship.tidy.best.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- where everything belongs: [x centre, y of the surface it stands on, height] ----------
const SLOTS = {
  dress:    { at: [335, 440, 175], n: T('连衣裙', 'Dress') },
  shirt:    { at: [335, 482, 50], n: T('衬衫', 'Shirt') },
  shoes:    { at: [335, 588, 46], n: T('皮鞋', 'Shoes') },
  bag:      { at: [445, 178, 60], n: T('旅行包', 'Travel bag') },
  books:    { at: [585, 268, 56], n: T('书', 'Books') },
  clock:    { at: [585, 360, 72], n: T('闹钟', 'Alarm clock') },
  plant:    { at: [585, 455, 72], n: T('盆栽', 'Plant') },
  perfume:  { at: [585, 535, 60], n: T('香水', 'Perfume') },
  lamp:     { at: [142, 684, 96], n: T('台灯', 'Lamp') },
  cup:      { at: [1150, 650, 40], n: T('咖啡杯', 'Coffee cup') },
  pillow:   { at: [1105, 612, 72], n: T('抱枕', 'Cushion') },
  scarf:    { at: [1232, 402, 70], n: T('丝巾', 'Scarf') },
  hat:      { at: [1302, 352, 56], n: T('草帽', 'Sun hat') },
  umbrella: { at: [622, 692, 132], n: T('雨伞', 'Umbrella') },
  sneakers: { at: [470, 862, 50], n: T('运动鞋', 'Sneakers') },
};
const KEEP_AT = [848, 516, 76];                    // the owner's keepsake goes on the desk
const BIN = { x: 676, y: 652, r: 85 };
const PORT = { x: 910, y: 345, r: 95 };               // the round porthole above the desk: evidence goes out here             // the little bin under the desk (in the art)
const BASKET = { at: [300, 872, 90] };              // laundry basket on the floor (sprite)
// where the mess lies about: floor strips, the bed, the sofa seats
const LITTER = [[200, 560, 805, 870], [600, 1290, 745, 865], [1300, 1500, 800, 860], [220, 540, 610, 640], [960, 1180, 600, 615], [1230, 1480, 640, 655]];
// dirt
const DUST = [[30, 182, 662, 688], [650, 876, 498, 520], [1000, 1176, 634, 660], [535, 636, 252, 268], [535, 636, 440, 455], [254, 498, 168, 182]];
const RUG = [640, 1250, 740, 835];
const GLASS = [{ x: 910, y: 345, rx: 80, ry: 82 }, { x: 132, y: 295, rx: 34, ry: 80 }, { x: 1450, y: 350, rx: 20, ry: 112 }];
const WEBS = [[60, 70, 1, 1], [1540, 70, -1, 1], [250, 160, 1, 1], [1325, 160, -1, 1]];

const OWNERS = {
  npc_bartender: { k: 'k_bartender', n: T('阿哲', 'Zhe'), por: 'npc_bartender_chibi', item: T('调酒壶', 'cocktail shaker'),
    end: T('哇，比我的吧台还干净！调酒壶也找回来了。', 'Cleaner than my bar! And you found my shaker.') },
  npc_saree: { k: 'k_saree', n: T('普丽娅', 'Priya'), por: 'npc_saree_chibi', item: T('精油木盒', 'oil box'),
    end: T('房间里全是香气……我的精油盒也在呢，谢谢你。', 'The room smells lovely… and my oil box is safe. Thank you.') },
  npc_piper: { k: 'k_piper', n: T('伊恩', 'Ian'), por: 'npc_piper_chibi', item: T('风笛', 'bagpipes'),
    end: T('我的风笛！还以为被我坐坏了。', 'My pipes! I thought I had sat on them.') },
  npc_elder: { k: 'k_elder', n: T('哈米德', 'Hamid'), por: 'npc_elder_chibi', item: T('相机', 'camera'),
    end: T('这么整洁，我要给房间拍张照留念。', 'So tidy — I must take a photo of it.') },
  npc_mariachi: { k: 'k_mariachi', n: T('卡洛斯', 'Carlos'), por: 'npc_mariachi_chibi', item: T('宽檐帽', 'sombrero'),
    end: T('¡Gracias! 帽子放得端端正正，今晚演出就戴它。', '¡Gracias! My sombrero, neat as can be — I\'ll wear it tonight.') },
  npc_wine: { k: 'k_wine', n: T('艾拉', 'Ella'), por: 'npc_wine_chibi', item: T('红酒', 'wine'),
    end: T('谢谢……干干净净的房间，让人心里也轻松了。', 'Thank you… a clean room makes the heart feel lighter.') },
  npc_business: { k: 'k_business', n: T('亚瑟', 'Arthur'), por: 'npc_business_chibi', item: T('笔记本', 'notebook'),
    end: T('我的手稿！差点以为丢了，这下能接着写了。', 'My manuscript! I thought it was lost — now I can keep writing.') },
  npc_chef: { k: 'k_chef', n: T('马可', 'Marco'), por: 'npc_chef_chibi', item: T('厨师帽', 'chef\'s hat'),
    end: T('Perfetto! 比我的厨房还要整齐。', 'Perfetto! Tidier than my galley.') },
  npc_captain: { k: 'k_captain', n: T('爱德华', 'Edward'), por: 'npc_captain', item: T('船长帽', 'captain\'s cap'),
    end: T('井井有条，像一艘好船该有的样子。', 'Shipshape — just as a good ship should be.') },
};
const TRASH = ['t_paper', 't_banana', 't_candy', 't_apple', 't_juice', 't_receipt', 't_peanuts', 't_bottle'];
const TOOLS = {
  hand: { n: T('手', 'Hand'), icon: '✋' },
  cloth: { n: T('抹布', 'Cloth'), r: 30, kind: 'dust' },
  spray: { n: T('清洁剂', 'Spray'), r: 34, kind: 'stain' },
  brush: { n: T('刷子', 'Brush'), r: 30, kind: 'stain' },
  vacuum: { n: T('吸尘器', 'Vacuum'), r: 34, kind: 'crumbs' },
  squeegee: { n: T('玻璃刮', 'Squeegee'), r: 30, kind: 'smudge' },
  duster: { n: T('掸子', 'Duster'), r: 40, kind: 'web' },
};
const KINDS = {
  dust: { n: T('擦灰尘', 'Dust'), tool: 'cloth' },
  stain: { n: T('地毯污渍', 'Rug stains'), tool: 'spray' },
  crumbs: { n: T('吸碎屑', 'Crumbs'), tool: 'vacuum' },
  smudge: { n: T('擦玻璃', 'Glass'), tool: 'squeegee' },
  web: { n: T('蜘蛛网', 'Cobwebs'), tool: 'duster' },
};
const DIFF = {
  relax: { n: T('悠闲整理', 'Relaxed'), items: 9, trash: 4 },
  rush: { n: T('限时打扫', 'Against the clock'), items: 12, trash: 6 },
};

// ---------- styles ----------
const CSS = `
#mg-td{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#3b2a1a;user-select:none;overflow:hidden;background:#1d2236}
#mg-td *{box-sizing:border-box}
#mg-td button{font-family:inherit;cursor:pointer}
#mg-td .td-left{display:flex;flex-direction:column;gap:5px;min-width:0;justify-self:start}
#mg-td .td-tools{display:flex;gap:6px;justify-self:center}
#mg-td .td-right{display:flex;align-items:center;gap:8px;justify-self:end}
#mg-td .td-title{font-size:16px;letter-spacing:2px;color:#2c3e66;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

#mg-td .td-chip{background:rgba(255,255,255,.7);border:1px solid rgba(217,180,106,.8);border-radius:16px;padding:4px 12px;font-size:15px;white-space:nowrap}
#mg-td .td-chip b{color:#b8862a}
#mg-td .td-btn{background:linear-gradient(180deg,#fff,#f5ead4);color:#3b2a1a;border:1px solid #c9a24a;border-radius:10px;padding:8px 16px;font-size:15px;transition:transform .1s,filter .1s}
#mg-td .td-btn:hover{filter:brightness(1.04)}#mg-td .td-btn:active{transform:scale(.96)}
#mg-td .td-btn.gold{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05;font-weight:bold}
#mg-td .td-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px}
#mg-td .td-stage{position:absolute;left:0;right:0;top:0;bottom:var(--tray,88px);overflow:hidden}
#mg-td::before{content:'';position:absolute;inset:-40px;background:url(${A}bg.jpg) center/cover;filter:blur(24px) brightness(.75)}

#mg-td .td-world{position:absolute;left:0;top:0;width:${WW}px;height:${WH}px;transform-origin:0 0;background:url(${A}bg.jpg) 0 0/100% 100%}
#mg-td .td-world canvas{position:absolute;left:0;top:0;width:${WW}px;height:${WH}px;pointer-events:none}
#mg-td .it{position:absolute;left:0;top:0;transform-origin:50% 100%;filter:drop-shadow(0 4px 4px rgba(0,0,0,.3));touch-action:none}
#mg-td .it.free{cursor:grab}
#mg-td .it.free:hover{filter:drop-shadow(0 0 6px #fff6c8) drop-shadow(0 0 3px #ffd86a)}
#mg-td .it.drag{cursor:grabbing;filter:drop-shadow(0 12px 10px rgba(0,0,0,.35))}
#mg-td .it.home{pointer-events:none}
#mg-td .ghost{position:absolute;left:0;top:0;pointer-events:none;opacity:.5;filter:brightness(0) invert(1) drop-shadow(0 0 4px #ffd86a) drop-shadow(0 0 2px #ffd86a);animation:tdPulse 1s ease-in-out infinite}
@keyframes tdPulse{50%{opacity:.25}}
#mg-td .it.ev{filter:drop-shadow(0 0 6px #ff3b2f) drop-shadow(0 0 3px #ff7a5a);animation:tdEv 1.1s ease-in-out infinite}
@keyframes tdEv{50%{filter:drop-shadow(0 0 12px #ff3b2f) drop-shadow(0 0 5px #ffb08a)}}
#mg-td .td-chip.low{background:#ffdcd6;border-color:#d9482f;color:#a3200c;font-weight:bold;animation:tdPulse .8s ease-in-out infinite}
#mg-td .drop{position:absolute;border:3px dashed rgba(255,216,106,.95);border-radius:50%;pointer-events:none;animation:tdPulse 1s ease-in-out infinite}
#mg-td .td-tray{position:absolute;left:0;right:0;bottom:0;height:var(--tray,88px);display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:14px;padding:0 16px;z-index:5;background:rgba(255,252,244,.4);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border-top:1px solid rgba(255,255,255,.6);box-shadow:0 -4px 18px rgba(20,25,50,.15)}
#mg-td .tool{width:64px;height:64px;border-radius:14px;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;color:#3b2a1a;transition:transform .12s,background .12s;position:relative;text-shadow:0 1px 0 rgba(255,255,255,.7)}
#mg-td .tool img{max-width:48px;max-height:40px;object-fit:contain;pointer-events:none}
#mg-td .tool .ic{font-size:26px;line-height:40px}
#mg-td .tool:hover{transform:translateY(-3px)}
#mg-td .tool.on{background:rgba(255,236,180,.85);border-color:#c9952d;box-shadow:inset 0 0 0 2px #c9952d}
#mg-td .tool.ok::after{content:"✓";position:absolute;right:4px;top:2px;color:#4a9a50;font-weight:bold}
#mg-td .td-list{display:flex;gap:4px;flex-wrap:wrap;max-height:48px;overflow:hidden;font-size:12px;pointer-events:none;min-width:0}
#mg-td .td-list div{background:rgba(255,255,255,.55);border-radius:10px;padding:2px 8px;white-space:nowrap}
#mg-td .td-list div.ok{background:rgba(120,190,120,.35)}

#mg-td .tag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);background:rgba(30,35,60,.78);color:#fff;font-size:20px;padding:3px 12px;border-radius:12px;white-space:nowrap;pointer-events:none;z-index:2100}
#mg-td .td-list .ok{color:#2f7a3a}
#mg-td .td-cur{position:fixed;left:0;top:0;pointer-events:none;z-index:90;filter:drop-shadow(0 6px 6px rgba(0,0,0,.35))}
#mg-td .td-pop{position:absolute;inset:0;background:rgba(10,14,30,.55);display:flex;align-items:center;justify-content:center;z-index:10}
#mg-td .td-pop.end{align-items:flex-end;padding-bottom:100px;background:rgba(10,14,30,.15)}
#mg-td .td-card{background:linear-gradient(180deg,#fffaf0,#f5ead4);border:1px solid #c9a24a;border-radius:18px;padding:22px 26px;max-width:min(640px,94vw);text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.5)}
#mg-td .td-card h3{margin:4px 0 8px;color:#2c3e66;font-size:22px;letter-spacing:2px}
#mg-td .td-card p{margin:6px 0;line-height:1.7;font-size:15px}
#mg-td .td-card .steps{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0;font-size:13px}
#mg-td .td-card .steps div{background:#fff;border:1px solid #eadbb8;border-radius:10px;padding:8px 4px}
#mg-td .td-card .steps img{height:42px;display:block;margin:0 auto 4px;object-fit:contain;max-width:70px}
#mg-td .chips{display:flex;gap:8px;justify-content:center;margin:10px 0}
#mg-td .chip{background:#fff;border:1px solid #d9b46a;color:#3b2a1a;border-radius:14px;padding:5px 14px;font-size:14px}
#mg-td .chip.on{background:#2c3e66;color:#fff;font-weight:bold}
#mg-td .stars{font-size:32px;letter-spacing:6px}
#mg-td .stars .off{filter:grayscale(1);opacity:.3}
#mg-td .toast{position:absolute;left:50%;top:16px;transform:translateX(-50%);background:rgba(255,250,240,.97);border:1px solid #c9a24a;border-radius:12px;padding:8px 18px;z-index:12;font-size:15px;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,.25)}
@media (max-width:1100px){#mg-td .td-list{max-height:22px}}
@media (max-width:900px){#mg-td{--tray:66px}#mg-td .td-tray{gap:6px;padding:0 8px}#mg-td .tool{width:46px;height:52px;font-size:9.5px}#mg-td .tool img{max-width:34px;max-height:28px}#mg-td .tool .ic{font-size:20px;line-height:28px}#mg-td .td-list{display:none}#mg-td .td-title{font-size:13px;letter-spacing:0}#mg-td .td-chip{font-size:12px;padding:3px 8px}}
`;

// ---------- state ----------
let root = null, st = null, raf = 0;
export const tidyOpen = () => !!root;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const img = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const IMG = {};
const SRC = {};                                     // sprites drawn in code (evidence placeholders) — data URLs
const loadImg = async (k) => (IMG[k] ||= await img(`${A}${k}.png`));

// opts: { owner: 'npc_piper' | null, room: '伊恩的套房',
//         search?: { items: [{ id, n, e }], limit: seconds, at: '02:00', onEnd(left ids) } }
export function openTidy(opts = {}) {
  if (root) return;
  let css = document.getElementById('mg-td-css');
  if (!css) { css = el('style'); css.id = 'mg-td-css'; document.head.append(css); }
  css.textContent = CSS;
  root = el('div'); root.id = 'mg-td';
  document.body.append(root);
  st = { coins: lsGet(COIN_KEY, 0), diff: 'relax', g: null, owner: OWNERS[opts.owner] ? opts.owner : null, room: opts.room || T('海景套房', 'Sea-view suite'), search: opts.search || null };
  addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  play('doorOpen', { vol: 0.4 });
  [...Object.keys(SLOTS), ...TRASH, 'laundry', 'basket', 'cloth', 'spray', 'brush', 'vacuum', 'squeegee', 'duster', 'gloves', ...Object.values(OWNERS).map((o) => o.k)].forEach(loadImg);
  if (st.search) { st.diff = 'search'; Promise.all(st.search.items.map(evImg)).then(() => root && searchIntro()); } else menu();
}
// a piece of evidence: its own art (ev_<id>.png) if there is one, else its emoji on a little card
async function evImg(it) {
  const k = 'ev_' + it.id;
  if (IMG[k]) return;
  const im = await img(`${A}${k}.png`);
  if (im) { IMG[k] = im; return; }
  const c = cv(150, 150), x = c.getContext('2d');
  x.fillStyle = 'rgba(255,246,232,.96)'; x.strokeStyle = '#8a2a1a'; x.lineWidth = 5;
  x.beginPath(); x.roundRect(8, 8, 134, 134, 22); x.fill(); x.stroke();
  x.font = '86px "Segoe UI Emoji","Apple Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(it.e || '❓', 75, 82);
  SRC[k] = c.toDataURL(); IMG[k] = await img(SRC[k]);
}
function searchIntro() {
  const S = st.search;
  root.innerHTML = topbar() + `<div class="td-stage"><div class="td-world"></div></div>
    <div class="td-pop"><div class="td-card">
      <h3>${T(`${S.at} 有人要来搜查`, `The search comes at ${S.at}`)}</h3>
      <p>${T(`房间里还留着 <b>${S.items.length} 件证物</b>（发红光的东西）。把它们拖到<b>舷窗</b>扔进海里——别丢垃圾桶，搜查的人会翻。<br>再把东西归位、垃圾和脏衣服收好。限时 <b>${Math.round(S.limit / 60)} 分钟</b>，只有一次机会。`, `<b>${S.items.length} pieces of evidence</b> are still in the cabin (the things glowing red). Drag them to the <b>porthole</b> and into the sea — not the bin, the searchers will go through it.<br>Then put things away and deal with the litter and laundry. You have <b>${Math.round(S.limit / 60)} minutes</b>, and only one try.`)}</p>
      <div class="steps">${S.items.map((it) => `<div><img src="${SRC['ev_' + it.id] || `${A}ev_${it.id}.png`}">${it.n}</div>`).join('')}</div>
      <button class="td-btn gold" data-a="start" style="font-size:17px;padding:10px 30px">${T('开始清理', 'Start')}</button>
    </div></div>`;
  root.querySelector('[data-a=close]').onclick = closeTidy;
  root.querySelector('[data-a=start]').onclick = start;
  fit();
}
const onResize = () => fit();
function closeTidy() {
  if (!root) return;
  // leaving the search after it started counts as running out of time
  if (st?.search && st.g && !st.searchDone) searchEnd(false, true);
  cancelAnimationFrame(raf);
  removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize);
  const r = root;
  setTimeout(() => { r.remove(); root = null; st = null; }, 0);
}
function onKey(e) {
  if (e.code !== 'Escape') return;
  e.stopPropagation();
  const pop = root.querySelector('.td-pop[data-esc]');
  if (pop) { pop.remove(); if (st.g) { st.g.paused = false; st.g.last = performance.now(); } return; }
  if (st.g && !st.g.over && st.g.tool !== 'hand') { selectTool('hand'); return; }
  if (st.g && !st.g.over) pauseMenu(); else closeTidy();
}
function toast(msg) { root.querySelector('.toast')?.remove(); const t = el('div', 'toast', msg); root.append(t); setTimeout(() => t.remove(), 1700); }
function topbar() {
  return `<div class="td-tray"><div class="td-left"><span class="td-title">🧺 ${st.room}</span><div class="td-list"></div></div>
    <div class="td-tools"></div>
    <div class="td-right"><span class="td-chip" data-hud="time" style="display:none"></span>
    <span class="td-chip">🪙 <b data-coins>${st.coins}</b></span>
    <button class="td-btn td-x" data-a="close" title="Esc">✕</button></div></div>`;
}

// ---------- menu ----------
function menu() {
  cancelAnimationFrame(raf);
  st.g = null;
  const best = lsGet(BEST_KEY, null), o = OWNERS[st.owner];
  root.innerHTML = topbar() + `<div class="td-stage"><div class="td-world"></div></div>
    <div class="td-pop"><div class="td-card">
      <h3>${o ? T(`${o.n}的房间乱成一团`, `${o.n}'s cabin is a mess`) : T('房间乱成一团', 'The cabin is a mess')}</h3>
      <p>${o ? T(`趁${o.n}回来之前，把房间收拾干净吧！${o.n}的${o.item}也不知道丢哪儿了。`, `Tidy up before ${o.n} gets back! The ${o.item} has gone missing somewhere, too.`) : T('客人回来之前，把房间收拾干净吧！', 'Tidy up before the guest gets back!')}</p>
      <div class="steps">
        <div><img src="${A}books.png">${T('把东西拖回<br>发光的轮廓', 'Drag things back to<br>their glowing outline')}</div>
        <div><img src="${A}t_banana.png">${T('垃圾丢进垃圾桶，<br>脏衣服丢进洗衣篮', 'Litter in the bin,<br>laundry in the basket')}</div>
        <div><img src="${A}cloth.png">${T('抹布擦灰，<br>掸子扫蜘蛛网', 'Cloth for dust,<br>duster for cobwebs')}</div>
        <div><img src="${A}spray.png">${T('地毯污渍先喷清洁剂，<br>再用刷子刷', 'Spray rug stains,<br>then scrub them')}</div>
        <div><img src="${A}vacuum.png">${T('吸尘器吸掉<br>地上和床上的碎屑', 'Vacuum the crumbs<br>off floor and bed')}</div>
        <div><img src="${A}squeegee.png">${T('玻璃刮把舷窗<br>和窗户刮干净', 'Squeegee the porthole<br>and windows')}</div>
      </div>
      <div class="chips">${Object.entries(DIFF).map(([k, d]) => `<button class="chip${st.diff === k ? ' on' : ''}" data-d="${k}">${d.n}${k === 'rush' && best ? ` · ${'⭐'.repeat(best.stars)}` : ''}</button>`).join('')}</div>
      <button class="td-btn gold" data-a="start" style="font-size:17px;padding:10px 30px">${T('开始整理', 'Start tidying')}</button>
    </div></div>`;
  root.querySelector('[data-a=close]').onclick = closeTidy;
  root.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { st.diff = b.dataset.d; menu(); });
  root.querySelector('[data-a=start]').onclick = start;
  const mp = root.querySelector('.td-pop'); mp.addEventListener('click', (e) => { if (e.target === mp) closeTidy(); });
  fit();
}

// ---------- camera: the room always fits the stage ----------
function fit() {
  const stage = root?.querySelector('.td-stage'), w = root?.querySelector('.td-world'); if (!stage || !w) return;
  // fill the screen: scale past "contain" by up to 10% (crops at most ~5% off a side) so there are no bars on most screens
  const r = stage.getBoundingClientRect(), s = Math.min(Math.max(r.width / WW, r.height / WH), Math.min(r.width / WW, r.height / WH) * 1.1);
  // the floor (basket, shoes, litter) always shows: if the room is taller than the stage, only the ceiling is cut, under the top bar
  const ox = (r.width - WW * s) / 2, oy = Math.min(r.height - WH * s, (r.height - WH * s) / 2);
  w.style.transform = `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px) scale(${s.toFixed(4)})`;
  if (st) st.view = { s, ox, oy, r };
}
const toWorld = (e) => { const v = st.view; return [(e.clientX - v.r.left - v.ox) / v.s, (e.clientY - v.r.top - v.oy) / v.s]; };

// ---------- a round ----------
function start() {
  cancelAnimationFrame(raf);
  const D = st.search ? { items: 8, trash: 4 } : DIFF[st.diff];
  const g = st.g = { t: 0, paused: false, over: false, tool: 'hand', last: performance.now(), items: [], parts: [], L: {}, base: {}, done: {}, drag: null };
  root.innerHTML = topbar() + `<div class="td-stage"><div class="td-world"><canvas></canvas></div></div>
    <img class="td-cur" style="display:none">`;
  root.querySelector('[data-a=close]').onclick = () => (st.g && !st.g.over ? pauseMenu() : closeTidy());
  root.querySelector('.td-tools').innerHTML = Object.entries(TOOLS).filter(([k]) => !st.search || k === 'hand').map(([k, t]) => `<button class="tool" data-t="${k}">${t.icon ? `<span class="ic">${t.icon}</span>` : `<img src="${A}${k}.png">`}${t.n}</button>`).join('');
  if (st.diff === 'rush' || st.search) root.querySelector('[data-hud=time]').style.display = '';
  root.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => selectTool(b.dataset.t));
  g.world = root.querySelector('.td-world'); g.cvs = g.world.querySelector('canvas');
  g.cvs.width = WW * HR; g.cvs.height = WH * HR; g.ctx = g.cvs.getContext('2d');
  g.cur = root.querySelector('.td-cur');
  fit();
  // the laundry basket stands on the floor
  g.basket = sprite('basket', ...BASKET.at, 'home'); g.world.append(g.basket.el);
  // belongings, the keepsake, litter, laundry — scattered
  const names = shuffle(Object.keys(SLOTS)).slice(0, D.items);
  for (const k of names) addItem({ k, kind: 'item', home: SLOTS[k].at, n: SLOTS[k].n });
  const o = OWNERS[st.owner];
  if (o) addItem({ k: o.k, kind: 'item', home: KEEP_AT, n: o.item, keep: true });
  for (const k of shuffle(TRASH.slice()).slice(0, D.trash)) addItem({ k, kind: 'trash', h: 58, n: T('垃圾', 'Litter') });
  for (let i = 0; i < (st.diff === 'rush' ? 2 : 1); i++) addItem({ k: 'laundry', kind: 'laundry', h: 74, n: T('脏衣服', 'Laundry') });
  if (st.search) for (const it of st.search.items) { addItem({ k: 'ev_' + it.id, kind: 'evidence', h: 70, n: it.n, ev: it.id }); g.items.at(-1).el.classList.add('ev'); }
  makeDirt();
  if (st.search) { for (const k of Object.keys(KINDS)) { g.done[k] = true; g.L[k].getContext('2d').clearRect(0, 0, WW, WH); } g.dirty = true; }   // no scrubbing against the clock
  wire();
  selectTool('hand');
  listUI();
  raf = requestAnimationFrame(loop);
}
function sprite(k, x, y, h, cls = 'free') {
  const e = el('img', `it ${cls}`); e.src = SRC[k] || `${A}${k}.png`; e.draggable = false;
  const o = { k, el: e, x, y, h, rot: 0 };
  const size = () => { const im = IMG[k]; const w = im ? h * im.width / im.height : h; o.w = w; e.style.width = w + 'px'; e.style.height = h + 'px'; place(o); };
  if (IMG[k]) size(); else loadImg(k).then(size);
  o.size = size;
  return o;
}
function place(o) {
  o.el.style.transform = `translate(${(o.x - (o.w || o.h) / 2).toFixed(1)}px,${(o.y - o.h).toFixed(1)}px) rotate(${o.rot.toFixed(1)}deg)`;
  o.el.style.zIndex = o.drag ? 1900 : Math.round(o.y) + (o.kind === 'evidence' && !o.placed ? 1000 : 0);   // evidence is never buried under the mess
}
function addItem(it) {
  const g = st.g, [x0, x1, y0, y1] = pick(LITTER);
  const h = it.home ? it.home[2] : it.h;
  const o = Object.assign(sprite(it.k, rnd(x0, x1), rnd(y0, y1), h), it, { rot: rnd(-28, 28), placed: false });
  if (it.k === 'dress' || it.k === 'umbrella') { o.rot = rnd(70, 90) * (Math.random() < 0.5 ? -1 : 1); o.y = Math.min(o.y, 860); }   // long things lie down
  o.el.dataset.i = g.items.length;
  g.items.push(o); g.world.append(o.el); place(o);
}

// ---------- dirt (half-resolution canvases, one per kind) ----------
function makeDirt() {
  const g = st.g;
  for (const k of [...Object.keys(KINDS), 'foam']) { g.L[k] = cv(WW * HR, WH * HR); }
  const X = (k) => g.L[k].getContext('2d');
  // dust: a grey film with specks on the furniture tops
  let x = X('dust'); x.scale(HR, HR);
  for (const [x0, x1, y0, y1] of shuffle(DUST.slice()).slice(0, st.diff === 'rush' ? 5 : 4)) {
    x.fillStyle = 'rgba(140,130,118,.42)'; x.fillRect(x0, y0 - 6, x1 - x0, y1 - y0 + 6);
    for (let i = 0; i < (x1 - x0) * 0.8; i++) { x.fillStyle = `rgba(110,100,90,${rnd(0.3, 0.7)})`; x.beginPath(); x.arc(rnd(x0, x1), rnd(y0 - 6, y1), rnd(0.8, 2.2), 0, 7); x.fill(); }
  }
  // rug stains: overlapping brown blobs
  x = X('stain'); x.scale(HR, HR);
  for (let s = 0; s < (st.diff === 'rush' ? 3 : 2); s++) {
    const cx = rnd(RUG[0] + 60, RUG[1] - 60), cy = rnd(RUG[2] + 15, RUG[3] - 15), col = pick(['120,78,40', '150,40,60', '90,70,50']);
    for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(${col},${rnd(0.35, 0.55)})`; x.beginPath(); x.ellipse(cx + rnd(-30, 30), cy + rnd(-10, 10), rnd(18, 40), rnd(8, 16), 0, 0, 7); x.fill(); }
  }
  // crumbs on the floor, the bed and the sofa
  x = X('crumbs'); x.scale(HR, HR);
  for (const [x0, x1, y0, y1] of [pick(LITTER.slice(0, 3)), LITTER[3], pick(LITTER.slice(4))]) {
    const cx = rnd(x0 + 30, x1 - 30), cy = rnd(y0, y1);
    for (let i = 0; i < 40; i++) { x.fillStyle = pick(['#c8964e', '#a87434', '#e0b878', '#8a5a2a']); x.beginPath(); x.arc(cx + rnd(-40, 40), cy + rnd(-8, 8), rnd(1.4, 3.2), 0, 7); x.fill(); }
  }
  // smeared glass: greasy swirls and fingerprints
  x = X('smudge'); x.scale(HR, HR);
  for (const gl of GLASS) {
    x.save(); x.beginPath(); x.ellipse(gl.x, gl.y, gl.rx, gl.ry, 0, 0, 7); x.clip();
    for (let i = 0; i < 7; i++) { x.strokeStyle = `rgba(255,255,255,${rnd(0.35, 0.6)})`; x.lineWidth = rnd(6, 14); x.beginPath(); x.arc(gl.x + rnd(-gl.rx, gl.rx) * 0.5, gl.y + rnd(-gl.ry, gl.ry) * 0.5, rnd(10, 40), rnd(0, 3), rnd(3, 6)); x.stroke(); }
    for (let i = 0; i < 4; i++) { const fx = gl.x + rnd(-gl.rx, gl.rx) * 0.6, fy = gl.y + rnd(-gl.ry, gl.ry) * 0.6; x.strokeStyle = 'rgba(230,225,215,.7)'; x.lineWidth = 1.2; for (let r = 3; r < 12; r += 2.5) { x.beginPath(); x.ellipse(fx, fy, r, r * 1.3, 0.3, 0, 7); x.stroke(); } }
    x.fillStyle = 'rgba(240,235,225,.22)'; x.fill(); x.fillRect(gl.x - gl.rx, gl.y - gl.ry, gl.rx * 2, gl.ry * 2); x.restore();
  }
  // cobwebs in the corners
  x = X('web'); x.scale(HR, HR);
  for (const [wx, wy, sx, sy] of shuffle(WEBS.slice()).slice(0, 3)) {
    x.strokeStyle = 'rgba(245,245,245,.9)'; x.lineWidth = 1.6;
    const R = rnd(60, 85);
    for (let a = 0; a <= 6; a++) { const t = a / 6 * Math.PI / 2; x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + Math.cos(t) * R * sx, wy + Math.sin(t) * R * sy); x.stroke(); }
    for (let r = 12; r < R; r += 11) { x.beginPath(); for (let a = 0; a <= 6; a++) { const t = a / 6 * Math.PI / 2, rr = r * (a % 2 ? 0.9 : 1); x.lineTo(wx + Math.cos(t) * rr * sx, wy + Math.sin(t) * rr * sy); } x.stroke(); }
  }
  for (const k of Object.keys(KINDS)) X(k).setTransform(1, 0, 0, 1, 0, 0);   // erase() works in canvas px
  g.small = cv(200, 112); g.sx = g.small.getContext('2d', { willReadFrequently: true });
  for (const k of Object.keys(KINDS)) g.base[k] = Math.max(1, amount(k));
  g.dirty = true;
}
function amount(k) {
  const g = st.g; g.sx.clearRect(0, 0, 200, 112); g.sx.drawImage(g.L[k], 0, 0, 200, 112);
  const d = g.sx.getImageData(0, 0, 200, 112).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 30) n++;
  return n;
}
function erase(k, x, y, r) {
  const c = st.g.L[k].getContext('2d');
  c.save(); c.globalCompositeOperation = 'destination-out';
  const gr = c.createRadialGradient(x * HR, y * HR, r * HR * 0.3, x * HR, y * HR, r * HR); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.beginPath(); c.arc(x * HR, y * HR, r * HR, 0, 7); c.fill(); c.restore();
  st.g.dirty = true;
}
function foamDab(x, y, r) {
  const c = st.g.L.foam.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const a = rnd(0, 7), d = rnd(0, r * 0.8), bx = (x + Math.cos(a) * d) * HR, by = (y + Math.sin(a) * d * 0.5) * HR, br = rnd(2, r * 0.25) * HR;
    c.fillStyle = 'rgba(255,255,255,.9)'; c.strokeStyle = 'rgba(170,200,230,.9)'; c.lineWidth = 1;
    c.beginPath(); c.arc(bx, by, br, 0, 7); c.fill(); c.stroke();
  }
  st.g.dirty = true;
}
const foamAt = (x, y) => { const c = st.g.L.foam.getContext('2d', { willReadFrequently: true }); return c.getImageData(Math.round(x * HR), Math.round(y * HR), 1, 1).data[3]; };

// ---------- input ----------
function selectTool(k) {
  const g = st.g; if (!g) return;
  g.tool = k;
  root.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === k));
  root.querySelector('.td-world').style.cursor = k === 'hand' ? 'default' : 'none';
  if (k !== 'hand') { g.cur.src = `${A}${k}.png`; play('select', { vol: 0.35 }); } else g.cur.style.display = 'none';
  g.items.forEach((o) => { if (!o.placed) o.el.style.pointerEvents = k === 'hand' ? '' : 'none'; });
}
function wire() {
  const g = st.g, stage = root.querySelector('.td-stage');
  const moveCur = (e) => {
    if (g.tool === 'hand') return;
    const w = 90;
    Object.assign(g.cur.style, { display: '', width: w + 'px', transform: `translate(${e.clientX - w * 0.25}px,${e.clientY - w * 0.3}px)` });
  };
  stage.addEventListener('pointerleave', () => { g.cur.style.display = 'none'; hideTag(); });
  // name tag over whatever the hand hovers, so small things are easy to tell apart
  stage.addEventListener('pointerover', (e) => {
    const i = e.target.dataset?.i; if (i == null || g.tool !== 'hand' || g.drag) return;
    const o = g.items[+i]; if (o.placed) return;
    if (!g.tag) { g.tag = el('div', 'tag'); g.world.append(g.tag); }
    g.tag.textContent = o.n; g.tag.style.display = '';
    g.tag.style.left = o.x + 'px'; g.tag.style.top = (o.y - o.h - 8) + 'px';
  });
  stage.addEventListener('pointerout', (e) => { if (e.target.dataset?.i != null) hideTag(); });
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || g.paused || g.over) return;
    const [x, y] = toWorld(e);
    if (g.tool === 'hand') {
      const i = e.target.dataset?.i; if (i == null) return;
      const o = g.items[+i]; if (o.placed) return;
      try { stage.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      grab(o, x, y); hideTag(); root.classList.add('busy');
    } else {
      try { stage.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      g.ptr = [x, y]; useTool(x, y, x, y); root.classList.add('busy');
    }
  });
  stage.addEventListener('pointermove', (e) => {
    moveCur(e);
    if (g.paused || g.over) return;
    const [x, y] = toWorld(e);
    if (g.drag) dragTo(x, y);
    else if (g.ptr) { useTool(g.ptr[0], g.ptr[1], x, y); g.ptr = [x, y]; }
  });
  const end = (e) => { if (g.drag) { const [x, y] = toWorld(e); drop(x, y); } g.ptr = null; root?.classList.remove('busy'); };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
}
function hideTag() { const t = st?.g?.tag; if (t) t.style.display = 'none'; }
function grab(o, x, y) {
  const g = st.g;
  g.drag = { o, dx: o.x - x, dy: o.y - y };
  o.drag = true; o.el.classList.add('drag'); o.rot = 0; place(o);
  play('cloth', { vol: 0.3 });
  // show where it goes
  if (o.kind === 'item') { const [hx, hy, hh] = o.home; g.ghost = sprite(o.k, hx, hy, hh, 'ghost'); g.ghost.el.className = 'ghost'; g.world.append(g.ghost.el); }
  else { const t = o.kind === 'evidence' ? PORT : o.kind === 'trash' ? BIN : { x: BASKET.at[0], y: BASKET.at[1] - 40, r: 80 }; g.ghost = { el: el('div', 'drop') }; Object.assign(g.ghost.el.style, { left: t.x - t.r + 'px', top: t.y - t.r + 'px', width: t.r * 2 + 'px', height: t.r * 2 + 'px' }); g.world.append(g.ghost.el); }
}
function dragTo(x, y) { const d = st.g.drag; d.o.x = x + d.dx; d.o.y = y + d.dy; place(d.o); }
function drop(x, y) {
  const g = st.g, { o } = g.drag; g.drag = null;
  g.ghost?.el.remove(); g.ghost = null;
  o.drag = false; o.el.classList.remove('drag');
  const cx = o.x, cy = o.y - o.h / 2;
  if (o.kind === 'item') {
    const [hx, hy, hh] = o.home;
    if (Math.hypot(cx - hx, cy - (hy - hh / 2)) < Math.max(60, hh * 0.7)) {
      o.x = hx; o.y = hy; o.rot = 0; o.placed = true; o.el.classList.remove('free'); o.el.classList.add('home'); place(o);
      sparkle(hx, hy - hh / 2, 8); play('metalClick', { vol: 0.4 }); if (o.keep) toast(T(`找到了${o.n}！`, `Found the ${o.n}!`));
    } else { o.rot = rnd(-8, 8); place(o); play('drop', { vol: 0.25 }); }
  } else if (o.kind === 'evidence') {
    if (Math.hypot(cx - PORT.x, cy - PORT.y) < PORT.r + 25) {
      o.placed = true; o.el.classList.remove('ev'); o.el.style.transition = 'transform .45s ease-in, opacity .45s';
      o.x = PORT.x; o.y = PORT.y + 20; o.rot = 160; place(o); o.el.style.opacity = '0';
      setTimeout(() => o.el.remove(), 480); play('drop', { vol: 0.5 }); sparkle(PORT.x, PORT.y, 6);
      toast(T(`${o.n}沉进了海里`, `${o.n} — gone into the sea`));
    } else {
      if (Math.hypot(cx - BIN.x, cy - BIN.y) < BIN.r + 20) toast(T('垃圾桶会被翻出来的——扔出舷窗！', 'They will go through the bin — out of the porthole!'));
      else toast(T('证物要拖到舷窗，扔进海里', 'Drag evidence to the porthole'));
      o.rot = rnd(-10, 10); place(o); play('drop', { vol: 0.25 });
    }
  } else {
    const t = o.kind === 'trash' ? BIN : { x: BASKET.at[0], y: BASKET.at[1] - 40, r: 80 };
    const other = o.kind === 'trash' ? { x: BASKET.at[0], y: BASKET.at[1] - 40, r: 80 } : BIN;
    if (Math.hypot(cx - t.x, cy - t.y) < t.r + 20) {
      o.placed = true; o.el.style.transition = 'transform .3s ease-in, opacity .3s'; o.x = t.x; o.y = t.y + 10; place(o); o.el.style.opacity = '0';
      setTimeout(() => o.el.remove(), 320); play(o.kind === 'trash' ? 'tin' : 'cloth', { vol: 0.4 }); sparkle(t.x, t.y - 20, 5);
    } else {
      if (Math.hypot(cx - other.x, cy - other.y) < other.r + 20) toast(o.kind === 'trash' ? T('垃圾要丢进书桌下面的垃圾桶', 'Litter goes in the bin under the desk') : T('脏衣服放进洗衣篮', 'Laundry goes in the basket'));
      o.rot = rnd(-10, 10); place(o); play('drop', { vol: 0.25 });
    }
  }
  listUI();
}
function useTool(x0, y0, x1, y1) {
  const g = st.g, t = TOOLS[g.tool], r = t.r;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * 0.35)));
  for (let i = 1; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    if (g.tool === 'spray') { if (x > RUG[0] - 30 && x < RUG[1] + 30 && y > RUG[2] - 20 && y < RUG[3] + 20) foamDab(x, y, r); }
    else if (g.tool === 'brush') { if (foamAt(x, y) > 30) { erase('stain', x, y, r); erase('foam', x, y, r * 0.8); } else if (!g.brushWarn && amount('stain') > 0) { g.brushWarn = 1; toast(T('先喷清洁剂，再用刷子刷', 'Spray first, then scrub')); } }
    else erase(t.kind, x, y, r);
  }
  if (g.tool === 'cloth' || g.tool === 'duster') { if (Math.random() < 0.3) g.parts.push({ kind: 'puff', x: x1 + rnd(-10, 10), y: y1, vy: -20, life: 1, decay: 1.6 }); play('cloth', { vol: 0.15, gap: 280 }); }
  if (g.tool === 'spray') { g.parts.push({ kind: 'mist', x: x1, y: y1, vy: 10, life: 1, decay: 2 }); play('pour', { vol: 0.2, gap: 400 }); }
  if (g.tool === 'brush') play('scratch', { vol: 0.2, gap: 260 });
  if (g.tool === 'vacuum') play('scratch', { vol: 0.12, gap: 400 });
  if (g.tool === 'squeegee') play('scratch', { vol: 0.1, gap: 400 });
  g.check = 0;
}
function sparkle(x, y, n) { for (let i = 0; i < n; i++) st.g.parts.push({ kind: 'spark', x: x + rnd(-30, 30), y: y + rnd(-25, 25), vy: -rnd(10, 30), life: 1, decay: rnd(0.9, 1.4), r: rnd(6, 11) }); }

// ---------- progress ----------
function listUI() {
  const g = st.g, box = root?.querySelector('.td-list'); if (!box) return;
  const cnt = (f) => g.items.filter(f), items = cnt((o) => o.kind === 'item'), trash = cnt((o) => o.kind === 'trash'), laundry = cnt((o) => o.kind === 'laundry');
  const row = (ok, txt) => `<div class="${ok ? 'ok' : ''}">${ok ? '✓ ' : ''}${txt}</div>`;
  const okN = (a) => a.filter((o) => o.placed).length;
  const evid = cnt((o) => o.kind === 'evidence');
  let h = (evid.length ? row(okN(evid) === evid.length, `🔴 ${T('证物', 'Evidence')} ${okN(evid)}/${evid.length}`) : '')
    + row(okN(items) === items.length, `${T('归位', 'Put away')} ${okN(items)}/${items.length}`)
    + row(okN(trash) === trash.length, `${T('垃圾', 'Litter')} ${okN(trash)}/${trash.length}`)
    + row(okN(laundry) === laundry.length, `${T('衣服', 'Laundry')} ${okN(laundry)}/${laundry.length}`);
  if (!st.search) for (const [k, d] of Object.entries(KINDS)) h += row(g.done[k], d.n);
  if (box.__h !== h) { box.__h = h; box.innerHTML = h; }
  root.querySelectorAll('[data-t]').forEach((b) => { const k = TOOLS[b.dataset.t].kind; b.classList.toggle('ok', !!(k && g.done[k] && (b.dataset.t !== 'spray' || g.done.stain))); });
  const all = items.every((o) => o.placed) && trash.every((o) => o.placed) && laundry.every((o) => o.placed) && evid.every((o) => o.placed) && Object.keys(KINDS).every((k) => g.done[k]);
  if (all && !g.over) finish();
}
function checkDirt() {
  const g = st.g; let ch = false;
  for (const k of Object.keys(KINDS)) {
    if (g.done[k]) continue;
    if (amount(k) / g.base[k] < 0.06) {
      g.done[k] = true; ch = true;
      g.L[k].getContext('2d').clearRect(0, 0, WW, WH); if (k === 'stain') g.L.foam.getContext('2d').clearRect(0, 0, WW, WH);
      g.dirty = true; play('bell', { vol: 0.3 }); toast(`✨ ${KINDS[k].n} ${T('完成', 'done')}`);
    }
  }
  if (ch) listUI();
}

// ---------- loop ----------
function loop(now) {
  const g = st?.g; if (!g || !root) return;
  const dt = Math.min(0.05, (now - g.last) / 1000); g.last = now;
  if (!g.paused) tick(dt);
  draw();
  raf = requestAnimationFrame(loop);
}
function tick(dt) {
  const g = st.g;
  if (!g.over) g.t += dt;
  for (const p of g.parts) { p.life -= dt * (p.decay || 1); p.y += (p.vy || 0) * dt; }
  g.parts = g.parts.filter((p) => p.life > 0);
  if (g.parts.length) g.dirty = true;
  g.check = (g.check ?? 0) - dt;
  if (g.check <= 0 && !g.over) { g.check = 0.3; checkDirt(); }
  if (st.search && !g.over) {
    const left = Math.max(0, st.search.limit - g.t), s = Math.ceil(left), tEl = root.querySelector('[data-hud=time]');
    if (tEl && tEl.__s !== s) { tEl.__s = s; tEl.textContent = `⏳ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; tEl.classList.toggle('low', s <= 30); if (s <= 10 && s > 0) play('tick', { vol: 0.35 }); }
    if (left <= 0) searchEnd(false);
    return;
  }
  const tEl = root.querySelector('[data-hud=time]'); if (tEl && st.diff === 'rush') { const s = Math.floor(g.t); if (tEl.__s !== s) { tEl.__s = s; tEl.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } }
}
function draw() {
  const g = st.g; if (!g.dirty) return; g.dirty = false;
  const x = g.ctx; x.clearRect(0, 0, WW * HR, WH * HR);
  for (const k of ['dust', 'stain', 'crumbs', 'smudge', 'web', 'foam']) x.drawImage(g.L[k], 0, 0);
  for (const p of g.parts) {
    x.globalAlpha = Math.max(0, Math.min(1, p.life));
    const px = p.x * HR, py = p.y * HR;
    if (p.kind === 'puff') { const r = (8 + (1 - p.life) * 14) * HR * 2; const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(160,150,140,.5)'); gr.addColorStop(1, 'rgba(160,150,140,0)'); x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
    else if (p.kind === 'mist') { x.fillStyle = 'rgba(200,230,255,.5)'; x.beginPath(); x.arc(px, py, 14 * HR * (2 - p.life), 0, 7); x.fill(); }
    else if (p.kind === 'spark') { const r = p.r * HR * (0.6 + p.life * 0.4); x.fillStyle = '#fff6c8'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = i % 2 ? r * 0.3 : r; x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } x.closePath(); x.fill(); }
  }
  x.globalAlpha = 1;
}

// ---------- the end ----------
function finish() {
  if (st.search) return searchEnd(true);
  const g = st.g; g.over = true; selectTool('hand');
  play('spinWin', { vol: 0.45 });
  for (let i = 0; i < 30; i++) sparkle(rnd(150, 1450), rnd(150, 800), 1);
  const rush = st.diff === 'rush';
  const stars = !rush ? 3 : g.t < 150 ? 3 : g.t < 220 ? 2 : 1;
  const coins = rush ? stars * 8 : 10;
  st.coins += coins; lsSet(COIN_KEY, st.coins);
  const cEl = root.querySelector('[data-coins]'); if (cEl) cEl.textContent = st.coins;
  let rec = false;
  if (rush) { const best = lsGet(BEST_KEY, null); rec = !best || g.t < best.t; if (rec) lsSet(BEST_KEY, { t: Math.round(g.t), stars }); }
  const o = OWNERS[st.owner];
  setTimeout(() => {
    if (st?.g !== g) return;
    const pop = el('div', 'td-pop end'); pop.dataset.esc = '1';
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    pop.innerHTML = `<div class="td-card" style="display:flex;gap:16px;align-items:center;text-align:left">
      ${o ? `<img src="${P}${o.por}.png" style="height:130px">` : `<img src="${A}gloves.png" style="height:90px">`}
      <div><h3 style="margin-top:0">${T('房间焕然一新！', 'Spotless!')}</h3>
      <p>${o ? `<b>${o.n}</b>：“${o.end}”` : T('客人回来一定会很开心。', 'The guest will be delighted.')}</p>
      ${rush ? `<div class="stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('')}</div><p>${T('用时', 'Time')} ${fmt(g.t)} ${rec ? `<span style="color:#4a9a50">${T('新纪录！', 'New best!')}</span>` : ''}</p>` : ''}
      <p>${T('获得', 'Earned')} <b style="color:#b8862a">🪙 ${coins}</b></p>
      <div style="display:flex;gap:10px;margin-top:8px"><button class="td-btn gold" data-a="again">${T('再收拾一次', 'Tidy again')}</button><button class="td-btn" data-a="menu">${T('返回', 'Back')}</button><button class="td-btn" data-a="quit">${T('离开', 'Leave')}</button></div></div></div>`;
    root.append(pop);
    pop.querySelector('[data-a=again]').onclick = () => { pop.remove(); start(); };
    pop.querySelector('[data-a=menu]').onclick = () => { pop.remove(); menu(); };
    pop.querySelector('[data-a=quit]').onclick = closeTidy;
  }, 1200);
}
// the search: done in time (ok) or not; tells the story which evidence is still in the cabin
function searchEnd(ok, leaving = false) {
  const g = st.g; if (!g || st.searchDone) return;
  st.searchDone = true; g.over = true; if (!leaving) selectTool('hand');
  const left = g.items.filter((o) => o.kind === 'evidence' && !o.placed);
  const ids = left.map((o) => o.ev);
  const cb = st.search.onEnd;
  setTimeout(() => cb?.(ids), 0);
  if (leaving) return;
  play(ok ? 'spinWin' : 'wrong', { vol: 0.5 });
  if (ok) for (let i = 0; i < 24; i++) sparkle(rnd(150, 1450), rnd(150, 800), 1);
  setTimeout(() => {
    if (st?.g !== g) return;
    const pop = el('div', 'td-pop end'); pop.dataset.esc = '1';
    pop.innerHTML = `<div class="td-card"><h3 style="margin-top:0">${ok ? T('赶上了！', 'Just in time!') : T('来不及了……', 'Out of time…')}</h3>
      <p>${ok ? T('房间收拾得干干净净，证物都沉进了海里。搜查的人什么都不会找到。', 'The cabin is spotless and the evidence is at the bottom of the sea. The searchers will find nothing.')
        : ids.length ? T(`还有 <b>${ids.length} 件证物</b>留在房间里：${left.map((o) => o.n).join('、')}。搜查的人会找到它们。`, `<b>${ids.length} piece${ids.length > 1 ? 's' : ''} of evidence</b> still in the cabin: ${left.map((o) => o.n).join(', ')}. The searchers will find ${ids.length > 1 ? 'them' : 'it'}.`)
        : T('证物都扔掉了，只是房间还乱着——搜查的人会起疑，可也找不到什么。', 'The evidence is gone, though the cabin is still a mess — the searchers will wonder, but find nothing.')}</p>
      <button class="td-btn gold" data-a="quit">${T('离开房间', 'Leave the cabin')}</button></div>`;
    root.append(pop);
    pop.querySelector('[data-a=quit]').onclick = closeTidy;
  }, 900);
}
function pauseMenu() {
  const g = st.g; if (!g || root.querySelector('.td-pop')) return;
  if (st.search) {   // the clock doesn't stop for the searchers
    const pop = el('div', 'td-pop'); pop.dataset.esc = '1';
    pop.innerHTML = `<div class="td-card"><h3>${T('现在离开？', 'Leave now?')}</h3><p>${T('时间不会停。现在离开，房间里剩下的证物都会被搜出来。', 'The clock keeps running. Leave now and whatever evidence is left will be found.')}</p>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:12px"><button class="td-btn gold" data-a="go">${T('继续清理', 'Keep going')}</button><button class="td-btn" data-a="quit">${T('离开', 'Leave')}</button></div></div>`;
    root.append(pop);
    pop.querySelector('[data-a=go]').onclick = () => pop.remove();
    pop.querySelector('[data-a=quit]').onclick = closeTidy;
    pop.addEventListener('click', (e) => { if (e.target === pop) pop.remove(); });
    return;
  }
  g.paused = true;
  const pop = el('div', 'td-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="td-card"><h3>${T('暂停', 'Paused')}</h3>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:12px"><button class="td-btn gold" data-a="go">${T('继续', 'Resume')}</button><button class="td-btn" data-a="menu">${T('重新开始', 'Restart')}</button><button class="td-btn" data-a="quit">${T('离开', 'Leave')}</button></div></div>`;
  root.append(pop);
  const resume = () => { pop.remove(); g.paused = false; g.last = performance.now(); };
  pop.querySelector('[data-a=go]').onclick = resume;
  pop.querySelector('[data-a=menu]').onclick = () => { pop.remove(); menu(); };
  pop.querySelector('[data-a=quit]').onclick = closeTidy;
  pop.addEventListener('click', (e) => { if (e.target === pop) resume(); });
}

// for tests
export const _tidy = { get st() { return st; }, SLOTS, KEEP_AT, BIN, BASKET, RUG, KINDS, grab, dragTo, drop, useTool, selectTool, checkDirt, amount, listUI };
