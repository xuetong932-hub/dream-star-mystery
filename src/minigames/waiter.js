// 金色穹顶餐厅 · 服务生小游戏 (free-explore mode only; opened at the dining room's welcome card).
// You are the waiter: seat guests from the door, take their orders, pick the food up at
// Marco's kitchen pass and the drinks at Zhe's bar, carry them (two hands) to the right
// table, collect the bill and clear the table. Played night by night (7 nights, upgrade
// shop, streak bonus) like the galley and the bar. Every guest group has a patience bar that
// drains while it waits on you; empty → they leave angry.
// Art is cut by 小游戏/工具/cut_waiter.py into assets/minigame/waiter/.
import { T } from '../i18n.js';
import { play } from '../sfx.js';

const A = 'assets/minigame/waiter/';
const P = 'assets/portraits/';
const WW = 1600, WH = 873;                       // world = bg.jpg pixels
const COIN_KEY = 'dreamship.bar.coins.v1', BEST_KEY = 'dreamship.waiter.best.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- layout (world px) ----------
const TABLES = [[545, 360], [745, 360], [945, 360], [545, 550], [745, 550], [945, 550]].map(([x, y], i) => ({ i, n: i + 1, x, y, sx: x + 80, sy: y + 26 }));
const SPOT = { door: [700, 735], kitchen: [470, 535], bar: [1185, 575] };
const KSLOT = [[262, 478], [318, 440], [374, 402], [430, 364]];   // on the pass counter
const BSLOT = [[1120, 470], [1180, 482], [1240, 494], [1300, 506]]; // on the bar counter
const QUEUE = [[668, 832], [778, 832], [888, 832], [998, 832]];   // between the two railings (bg.jpg's entrance is widened in cut_waiter.py)
const SPEED = 390;

// ---------- menu ----------
const DISH = {
  sushi:   { n: T('寿司拼盘', 'Sushi Platter'), p: 26, t: 9 },
  pancake: { n: T('松饼塔', 'Pancake Stack'), p: 16, t: 7 },
  cake:    { n: T('草莓蛋糕', 'Strawberry Cake'), p: 14, t: 5 },
  toast:   { n: T('牛油果吐司', 'Avocado Toast'), p: 12, t: 6 },
  steak:   { n: T('香煎牛排', 'Steak'), p: 30, t: 11 },
  pasta:   { n: T('鲜虾意面', 'Shrimp Pasta'), p: 22, t: 9 },
  salad:   { n: T('田园沙拉', 'Garden Salad'), p: 12, t: 5 },
  soup:    { n: T('番茄浓汤', 'Tomato Soup'), p: 10, t: 6 },
  lobster: { n: T('芝士龙虾', 'Lobster'), p: 38, t: 12 },
};
const DRINK = {
  blue:      { n: T('蓝色珊瑚礁', 'Blue Reef'), p: 14, t: 4 },
  martini:   { n: T('樱桃马天尼', 'Cherry Martini'), p: 15, t: 4 },
  mojito:    { n: T('莫吉托', 'Mojito'), p: 13, t: 4 },
  sunrise:   { n: T('龙舌兰日出', 'Sunrise'), p: 13, t: 4 },
  wine:      { n: T('红酒', 'Red Wine'), p: 16, t: 2.5 },
  champagne: { n: T('香槟', 'Champagne'), p: 18, t: 2.5 },
  shake:     { n: T('草莓奶昔', 'Strawberry Shake'), p: 10, t: 5 },
  latte:     { n: T('拿铁', 'Latte'), p: 8, t: 3.5 },
  lemonade:  { n: T('柠檬水', 'Lemonade'), p: 8, t: 3 },
};
const itemImg = (it) => `${A}${it.kind === 'dish' ? 'd_' : 'k_'}${it.f}.png`;
const itemInfo = (it) => (it.kind === 'dish' ? DISH : DRINK)[it.f];

// ---------- guests ----------
// story characters (have chibi + angry portraits) and repeatable passengers
const CAST = [
  { k: 'npc_business', n: T('亚瑟', 'Arthur'), story: true },
  { k: 'npc_elder', n: T('哈米德', 'Hamid'), story: true },
  { k: 'npc_mariachi', n: T('卡洛斯', 'Carlos'), story: true },
  { k: 'npc_piper', n: T('伊恩', 'Ian'), story: true },
  { k: 'npc_saree', n: T('普丽娅', 'Priya'), story: true },
  { k: 'npc_wine', n: T('艾拉', 'Ella'), story: true },
  ...[T('草帽小姐', 'Sun-hat Lady'), T('老绅士', 'Old Gentleman'), T('耳机少年', 'Headphone Kid'), T('珍珠夫人', 'Pearl Lady'), T('夏威夷大叔', 'Aloha Dad'),
    T('小莉莉', 'Little Lily'), T('帆船先生', 'Sailing Guy'), T('织毯奶奶', 'Granny'), T('西装青年', 'Young Suit')].map((n, i) => ({ k: `pax_${i + 1}`, n })),
];
const face = (c, angry) => (c.story ? `${P}${c.k}_${angry ? 'angry' : 'chibi'}.png` : `${A}${c.k}${angry ? '_angry' : ''}.png`);

// Seven nights like the galley and the bar: each one busier (faster-draining
// patience, groups closer together, longer service, more tables open). Reach
// the takings goal to unlock the next. Upgrades come from the shared wallet.
const NIGHT_KEY = 'dreamship.waiter.night.v1', NBEST_KEY = 'dreamship.waiter.nightbest.v1', UPG_KEY = 'dreamship.waiter.upgrades.v1';
const NIGHTS = [
  { n: T('启航之夜', 'Sailing Night'),    drain: 0.8,  gap: [10, 14], shift: 150, tables: 4, goal: 160 },
  { n: T('海风之夜', 'Sea Breeze Night'), drain: 0.9,  gap: [9, 13],  shift: 165, tables: 5, goal: 220 },
  { n: T('爵士之夜', 'Jazz Night'),       drain: 1.0,  gap: [8, 12],  shift: 180, tables: 6, goal: 280 },
  { n: T('满月之夜', 'Full Moon Night'),  drain: 1.1,  gap: [7.5, 11], shift: 180, tables: 6, goal: 330 },
  { n: T('化装舞会', 'Masquerade'),       drain: 1.2,  gap: [7, 10],  shift: 190, tables: 6, goal: 380 },
  { n: T('船长晚宴', "Captain's Gala"),   drain: 1.32, gap: [6.5, 9.5], shift: 200, tables: 6, goal: 430 },
  { n: T('告别之夜', 'Farewell Night'),   drain: 1.45, gap: [6, 9],   shift: 210, tables: 6, goal: 500 },
];
const UPG = {
  bread: { n: T('餐前面包篮', 'Bread Baskets'), ic: '🥖', cost: [40, 80, 140], d: (l) => T(`客人耐心掉得慢 ${10 * l}%`, `Patience drains ${10 * l}% slower`) },
  shoes: { n: T('软底皮鞋', 'Soft-Soled Shoes'), ic: '👞', cost: [50, 100, 160], d: (l) => T(`走路快 ${12 * l}%`, `Walk ${12 * l}% faster`) },
  bell:  { n: T('传菜铃', 'Service Bell'),       ic: '🔔', cost: [60, 120],      d: (l) => T(`出餐、调酒快 ${15 * l}%`, `Food and drinks ${15 * l}% faster`) },
  tray:  { n: T('大号托盘', 'Big Tray'),         ic: '🍽', cost: [150],          d: () => T('一次能拿 3 份餐', 'Carry 3 plates at once') },
};
const upg = () => ({ bread: 0, shoes: 0, bell: 0, tray: 0, ...lsGet(UPG_KEY, {}) });
const nightOpen = () => Math.max(1, Math.min(NIGHTS.length, lsGet(NIGHT_KEY, 1)));
// patience drain per second while the group waits on you
const DRAIN = { queue: 2.4, order: 3.0, food: 1.6, bill: 3.4 };

// ---------- styles ----------
const CSS = `
#mg-wt{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f5e6c4;user-select:none;background:#120d0a;overflow:hidden}
#mg-wt *{box-sizing:border-box}
#mg-wt button{font-family:inherit;cursor:pointer}
#mg-wt .wt-top{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:14px;padding:0 18px;background:linear-gradient(180deg,rgba(30,18,10,.95),rgba(30,18,10,.7));border-bottom:1px solid rgba(227,181,82,.45);z-index:5}
#mg-wt .wt-title{font-size:19px;letter-spacing:3px;color:#e3b552;font-weight:bold}
#mg-wt .wt-sp{flex:1}
#mg-wt .wt-chip{background:rgba(0,0,0,.35);border:1px solid rgba(227,181,82,.6);border-radius:16px;padding:4px 12px;font-size:15px;white-space:nowrap}
#mg-wt .wt-chip b{color:#ffe08a}
#mg-wt .wt-btn{background:linear-gradient(180deg,#5a3a22,#3b2414);color:#f5e6c4;border:1px solid #e3b552;border-radius:8px;padding:8px 16px;font-size:15px;transition:transform .1s,filter .1s}
#mg-wt .wt-btn:hover{filter:brightness(1.18)}#mg-wt .wt-btn:active{transform:scale(.96)}
#mg-wt .wt-btn.gold{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05;font-weight:bold}
#mg-wt .wt-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px;background:rgba(0,0,0,.3)}
#mg-wt .wt-stage{position:absolute;left:0;right:0;top:54px;bottom:0;overflow:hidden}
#mg-wt .wt-stage{cursor:grab}
#mg-wt .cam{position:absolute;right:14px;bottom:14px;display:flex;flex-direction:column;gap:6px;z-index:6}
#mg-wt .cam button{width:38px;height:38px;border-radius:50%;background:rgba(30,18,10,.85);border:1px solid #e3b552;color:#ffe08a;font-size:18px;line-height:1}
#mg-wt .cam button:hover{filter:brightness(1.25)}
#mg-wt .wt-world{position:absolute;left:0;top:0;width:${WW}px;height:${WH}px;transform-origin:0 0;background:url(${A}bg.jpg?v=2) 0 0/100% 100%}
#mg-wt .ent{position:absolute;left:0;top:0;pointer-events:none}
#mg-wt .ent.hit{pointer-events:auto;cursor:pointer}
#mg-wt .tbl{width:130px;height:113px}
#mg-wt .tbl .top{position:absolute;left:0;top:0;width:130px;height:113px;transition:filter .15s}
#mg-wt .tbl:hover .top,#mg-wt .tbl.sel .top{filter:drop-shadow(0 0 8px #ffe08a) drop-shadow(0 0 3px #ffe08a)}
#mg-wt .tbl .num{position:absolute;left:54px;top:80px;width:22px;height:22px;font-size:12px!important;line-height:18px!important;border-radius:50%;background:#3b2414;border:2px solid #e3b552;color:#ffe08a;font:bold 14px/22px sans-serif;text-align:center}
#mg-wt .tbl .g{position:absolute;height:58px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.35))}
#mg-wt .tbl .food{position:absolute;width:34px;height:34px;object-fit:contain;object-position:50% 100%;top:20px}
#mg-wt .bub{position:absolute;left:50%;bottom:132px;transform:translateX(-50%);background:#fffaf0;border:2px solid #c9952d;border-radius:14px;padding:4px 7px;display:flex;gap:4px;align-items:center;box-shadow:0 3px 8px rgba(0,0,0,.35);white-space:nowrap;color:#3b2414;font-size:14px;font-weight:bold}
#mg-wt .bub::after{content:"";position:absolute;left:50%;bottom:-9px;margin-left:-7px;border:7px solid transparent;border-top-color:#c9952d;border-bottom:0}
#mg-wt .bub img{height:28px}
#mg-wt .tbl:hover .bub,#mg-wt .tbl:hover .g{filter:drop-shadow(0 0 5px #ffe08a)}
#mg-wt .tbl:hover .bub{border-color:#ffe08a}
#mg-wt .bub img.ok{opacity:.35}
#mg-wt .bub.pulse{animation:wtPulse 1s infinite}
@keyframes wtPulse{50%{transform:translateX(-50%) scale(1.12)}}
#mg-wt .pat{position:absolute;left:50%;transform:translateX(-50%);bottom:120px;width:72px;height:7px;border-radius:5px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.5);overflow:hidden}
#mg-wt .pat i{display:block;height:100%;border-radius:4px}
#mg-wt .prog{position:absolute;left:50%;top:-6px;transform:translateX(-50%);width:44px;height:44px}
#mg-wt .q{width:64px;height:80px}
#mg-wt .q img{position:absolute;left:0;bottom:0;width:62px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.4))}
#mg-wt .q img+img{left:24px;bottom:-4px}
#mg-wt .q .pat{bottom:auto;top:-12px;width:60px}
#mg-wt .q.sel img{filter:drop-shadow(0 0 6px #ffe08a) drop-shadow(0 0 2px #ffe08a)}
#mg-wt .q .nm{position:absolute;left:50%;transform:translateX(-50%);top:-34px;font-size:12px;background:rgba(0,0,0,.55);padding:1px 6px;border-radius:8px;white-space:nowrap}
#mg-wt .slot{width:64px;height:64px}
#mg-wt .slot img.it{position:absolute;left:3px;top:3px;width:58px;height:58px;object-fit:contain;filter:drop-shadow(0 3px 3px rgba(0,0,0,.4))}
#mg-wt .slot .tag{position:absolute;right:-6px;top:-6px;width:22px;height:22px;border-radius:50%;background:#c9952d;color:#2a1b05;font:bold 13px/22px sans-serif;text-align:center;border:1px solid #fff4d0}
#mg-wt .slot.ready{animation:wtBob 1s ease-in-out infinite}
@keyframes wtBob{50%{margin-top:-5px}}
#mg-wt .staff{height:118px;filter:drop-shadow(0 4px 6px rgba(0,0,0,.4))}
#mg-wt .wtr{width:110px;height:125px}
#mg-wt .wtr img.body{position:absolute;left:50%;bottom:0;height:105px;transform:translateX(-50%);filter:drop-shadow(0 4px 4px rgba(0,0,0,.4))}
#mg-wt .wtr img.body.flip{transform:translateX(-50%) scaleX(-1)}
#mg-wt .hands{position:absolute;left:50%;bottom:104px;transform:translateX(-50%);display:flex;gap:2px}
#mg-wt .hands div{position:relative;width:34px;height:34px}
#mg-wt .hands img{width:34px;height:34px;object-fit:contain}
#mg-wt .hands b{position:absolute;right:-4px;top:-4px;width:18px;height:18px;border-radius:50%;background:#c9952d;color:#2a1b05;font:bold 11px/18px sans-serif;text-align:center}
#mg-wt .act{position:absolute;left:50%;bottom:108px;transform:translateX(-50%);width:50px;height:8px;border-radius:4px;background:rgba(0,0,0,.5);overflow:hidden}
#mg-wt .act i{display:block;height:100%;background:#9fe0a5}
#mg-wt .mark{width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;background:rgba(255,224,138,.92);color:#3b2414;font:bold 13px/24px sans-serif;text-align:center;box-shadow:0 2px 5px rgba(0,0,0,.4);z-index:2000}
#mg-wt .float{position:absolute;font-weight:bold;font-size:22px;color:#ffe08a;paint-order:stroke;-webkit-text-stroke:4px #3b2414;animation:wtFloat 1.2s forwards;pointer-events:none;z-index:3000;white-space:nowrap}
#mg-wt .float.bad{color:#ff9a8a}
@keyframes wtFloat{to{transform:translateY(-60px);opacity:0}}
#mg-wt .tip{position:absolute;left:50%;top:64px;transform:translateX(-50%);background:rgba(30,18,10,.85);border:1px solid rgba(227,181,82,.5);border-radius:18px;padding:6px 16px;font-size:14px;z-index:4;pointer-events:none;white-space:nowrap}
#mg-wt .wt-pop{position:absolute;inset:0;background:rgba(10,6,3,.55);display:flex;align-items:center;justify-content:center;z-index:10}
#mg-wt .wt-card{background:linear-gradient(180deg,#3d2717,#24160c);border:1px solid #e3b552;border-radius:16px;padding:22px 26px;max-width:min(620px,92vw);text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.6)}
#mg-wt .wt-card h3{margin:6px 0 8px;color:#e3b552;font-size:22px;letter-spacing:2px}
#mg-wt .wt-card p{margin:6px 0;line-height:1.7;font-size:15px}
#mg-wt .wt-card .steps{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0;text-align:center;font-size:13px}
#mg-wt .wt-card .steps div{background:rgba(255,255,255,.05);border:1px solid rgba(227,181,82,.3);border-radius:10px;padding:8px 4px}
#mg-wt .wt-card .steps img{height:46px;display:block;margin:0 auto 4px}
#mg-wt .chips{display:flex;gap:8px;justify-content:center;margin:10px 0}
#mg-wt .chip{background:rgba(0,0,0,.3);border:1px solid rgba(227,181,82,.5);color:#f5e6c4;border-radius:14px;padding:5px 14px;font-size:14px}
#mg-wt .chip.on{background:#e3b552;color:#2a1b05;font-weight:bold}
#mg-wt .wt-nights{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0 6px}
#mg-wt .wt-nights button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 6px;border-radius:12px;border:1px solid rgba(227,181,82,.6);background:rgba(255,255,255,.05);color:#f5e6c4;transition:background .12s,transform .12s}
#mg-wt .wt-nights button:hover:not(:disabled){background:rgba(227,181,82,.15);transform:translateY(-2px)}
#mg-wt .wt-nights button.ok{background:rgba(227,181,82,.18);border-color:#e3b552}
#mg-wt .wt-nights button:disabled{opacity:.45;cursor:default;filter:grayscale(.6)}
#mg-wt .wt-nights b{font-size:15px;color:#e3b552}
#mg-wt .wt-nights i{font-style:normal;font-size:13px}
#mg-wt .wt-nights small{font-size:11.5px;color:#cbb88f}
#mg-wt .wt-utag{display:inline-block;background:rgba(227,181,82,.15);border:1px solid rgba(227,181,82,.4);border-radius:4px;padding:0 6px;margin:2px 4px 0 0;font-size:12.5px}
#mg-wt .wt-shoplist{display:flex;flex-direction:column;gap:8px;margin-top:10px;text-align:left}
#mg-wt .wt-upg{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.05);border:1px solid rgba(227,181,82,.4);border-radius:12px;padding:8px 12px}
#mg-wt .wt-upg>div{flex:1;min-width:0}
#mg-wt .wt-upg .ic{font-size:28px}
#mg-wt .wt-upg small{color:#e3b552;font-weight:bold}
#mg-wt .wt-upg .d{font-size:12.5px;color:#d9c8a2;margin-top:2px}
#mg-wt .wt-upg .max{font-size:13px;color:#9fe0a5;font-weight:bold}
#mg-wt .wt-btn:disabled{opacity:.45;cursor:default}
#mg-wt .wt-goal{font-size:16px;border-radius:10px;padding:8px 12px;margin:8px auto;max-width:420px}
#mg-wt .wt-goal.ok{background:rgba(120,200,130,.15);color:#9fe0a5}
#mg-wt .wt-goal.no{background:rgba(220,110,80,.15);color:#f2a58a}
#mg-wt .stars{font-size:34px;letter-spacing:6px}
#mg-wt .stars .off{filter:grayscale(1);opacity:.3}
#mg-wt .toast{position:absolute;left:50%;top:106px;transform:translateX(-50%);background:rgba(30,18,10,.92);border:1px solid #e3b552;border-radius:10px;padding:8px 18px;z-index:12;font-size:15px;pointer-events:none}
`;

// ---------- state ----------
let root = null, st = null, raf = 0;
export const waiterOpen = () => !!root;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const setH = (e, h) => { if (e.__h !== h) { e.__h = h; e.innerHTML = h; } };
const pos = (e, x, y, z) => { const k = `${x | 0},${y | 0},${z | 0}`; if (e.__p !== k) { e.__p = k; e.style.transform = `translate(${x}px,${y}px)`; if (z != null) e.style.zIndex = z | 0; } };
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const bar = (P, I, p) => {      // patience bar: style-only updates
  const on = p != null; if (P.__on !== on) { P.__on = on; P.style.display = on ? '' : 'none'; }
  if (on) { const w = Math.max(0, p).toFixed(0) + '%'; if (I.style.width !== w) { I.style.width = w; I.style.background = patColor(p); } }
};
const patColor = (p) => (p > 60 ? '#7ed87a' : p > 30 ? '#f2c14e' : '#ef6a5a');

export function openWaiter() {
  if (root) return;
  if (!document.getElementById('mg-wt-css')) { const s = el('style'); s.id = 'mg-wt-css'; s.textContent = CSS; document.head.append(s); }
  root = el('div'); root.id = 'mg-wt';
  document.body.append(root);
  st = { coins: lsGet(COIN_KEY, 0), g: null };
  addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  play('bell', { vol: 0.4 });
  menu();
}
const onResize = () => fit(true);
function closeWaiter() {
  if (!root) return;
  cancelAnimationFrame(raf);
  removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize);
  const r = root;
  setTimeout(() => { r.remove(); root = null; st = null; }, 0);
}
function onKey(e) {
  if (e.code !== 'Escape') return;
  e.stopPropagation();
  const pop = [...root.querySelectorAll('.wt-pop[data-esc]')].pop();   // the topmost one (the shop sits over the result card)
  if (pop) { pop.remove(); if (st.g) st.g.paused = false; return; }
  if (st.g && !st.g.over) pauseMenu(); else closeWaiter();
}
function toast(msg) { root.querySelector('.toast')?.remove(); const t = el('div', 'toast', msg); root.append(t); setTimeout(() => t.remove(), 1700); }

function topbar() {
  return `<div class="wt-top"><span class="wt-title">✦ ${T('穹顶餐厅 · 服务生', 'Dome Restaurant · Waiter')} ✦</span><span class="wt-sp"></span>
    <span class="wt-chip" data-hud="time" style="display:none"></span><span class="wt-chip" data-hud="inc" style="display:none"></span><span class="wt-chip" data-hud="cnt" style="display:none"></span>
    <span class="wt-chip">🪙 <b data-coins>${st.coins}</b></span>
    <button class="wt-btn wt-x" data-a="close" title="Esc">✕</button></div>`;
}

// ---------- menu ----------
function menu() {
  cancelAnimationFrame(raf);
  st.g = null;
  root.innerHTML = topbar() + `<div class="wt-stage"><div class="wt-world"></div></div>
    <div class="wt-pop"><div class="wt-card">
      <div style="display:flex;gap:16px;align-items:center;text-align:left">
        <img src="${A}w_bow.png" style="height:130px">
        <div><h3 style="text-align:left">${T('今晚你来当服务生', "You're on the floor tonight")}</h3>
        <p>${T('马可在厨房出菜，阿哲在吧台调酒。<br>客人从门口进来，剩下的就交给你了！', 'Marco runs the kitchen, Zhe runs the bar.<br>Guests come in at the door — the rest is up to you!')}</p></div>
      </div>
      <div class="steps">
        <div><img src="${A}w_idle.png">${T('① 点门口的客人，<br>再点空桌带位', '① Click guests at the door,<br>then a free table')}</div>
        <div><img src="${A}w_write.png">${T('② 客人举起菜单时<br>去点单', '② Take the order when<br>they raise the menu')}</div>
        <div><img src="${A}w_tray.png">${T('③ 去出餐口 / 吧台取餐，<br>送到对应桌号', '③ Pick up at the pass / bar,<br>serve the right table')}</div>
        <div><img src="${A}bill.png">${T('④ 客人吃完<br>去结账', '④ Collect the bill<br>after the meal')}</div>
        <div><img src="${A}w_plates.png">${T('⑤ 收拾桌子，<br>才能接下一桌', '⑤ Clear the table<br>for the next guests')}</div>
        <div><img src="${A}coins.png">${T('⑥ 客人越满意，<br>小费越多', '⑥ Happier guests<br>tip more')}</div>
      </div>
      <p style="font-size:13px;color:#d9c8a2">${T('可以连续点好几个目标，服务生会按顺序去做；两只手最多拿 2 份餐。客人头上的条是耐心，等太久会生气离开。', 'Click several targets in a row and the waiter does them in order; two hands = two plates. The bar over each group is patience — wait too long and they storm off.')}</p>
      <p style="font-size:13px;color:#d9c8a2">${T('一共七晚，一晚比一晚忙。营业额达到目标就解锁下一晚，金币可以买升级；连续几桌都满意离开有连单奖励。', 'Seven nights, each busier. Reach the takings goal to unlock the next, spend coins on upgrades, and earn a streak bonus for happy tables in a row.')}</p>
      <button class="wt-btn gold" data-a="start" style="font-size:17px;padding:10px 30px">${T('选一晚开始营业 →', 'Pick a night →')}</button>
    </div></div>`;
  root.querySelector('[data-a=close]').onclick = closeWaiter;
  root.querySelector('[data-a=start]').onclick = () => { play('click', { vol: 0.45 }); nights(); };
  const mp = root.querySelector('.wt-pop'); mp.addEventListener('click', (e) => { if (e.target === mp) closeWaiter(); });
  fit();
}
// ---------- camera: wheel / buttons zoom, drag to pan ----------
function fit(keep) {
  const stage = root?.querySelector('.wt-stage'), w = root?.querySelector('.wt-world'); if (!stage || !w) return;
  const r = stage.getBoundingClientRect(), base = Math.min(r.width / WW, r.height / WH);
  const v = st.view || (st.view = { z: 1, cx: WW / 2, cy: WH / 2 });     // z = zoom over "whole room"; (cx, cy) = world point at the centre
  if (!keep) { v.z = 1; v.cx = WW / 2; v.cy = WH / 2; }
  const s = base * v.z;
  // keep the room covering the stage when zoomed in; centre it when it is smaller
  const hw = r.width / 2 / s, hh = r.height / 2 / s;
  v.cx = WW <= 2 * hw ? WW / 2 : Math.min(WW - hw, Math.max(hw, v.cx));
  v.cy = WH <= 2 * hh ? WH / 2 : Math.min(WH - hh, Math.max(hh, v.cy));
  w.style.transform = `translate(${(r.width / 2 - v.cx * s).toFixed(1)}px,${(r.height / 2 - v.cy * s).toFixed(1)}px) scale(${s.toFixed(4)})`;
  v.s = s; v.r = r;
}
function zoomAt(f, mx, my) {
  const v = st.view; if (!v?.r) return;
  const z = Math.min(2.6, Math.max(1, v.z * f)); if (z === v.z) return;
  // keep the world point under the cursor fixed
  const wx = v.cx + (mx - v.r.width / 2) / v.s, wy = v.cy + (my - v.r.height / 2) / v.s;
  const s2 = v.s / v.z * z;
  v.z = z; v.cx = wx - (mx - v.r.width / 2) / s2; v.cy = wy - (my - v.r.height / 2) / s2;
  fit(true);
}
function wireCamera() {
  const stage = root.querySelector('.wt-stage');
  stage.addEventListener('wheel', (e) => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  let drag = null;
  stage.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, cx: st.view.cx, cy: st.view.cy, moved: false, id: e.pointerId }; });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) { drag.moved = true; stage.setPointerCapture(drag.id); stage.style.cursor = 'grabbing'; }
    st.view.cx = drag.cx - dx / st.view.s; st.view.cy = drag.cy - dy / st.view.s; fit(true);
  });
  const end = () => { if (drag?.moved) { stage.style.cursor = ''; stage.__dragged = performance.now(); } drag = null; };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  // a drag must not also click the table / dish under the pointer
  stage.addEventListener('click', (e) => { if (performance.now() - (stage.__dragged || 0) < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
  const cam = el('div', 'cam', `<button data-z="in" title="${T('放大（滚轮）', 'Zoom in (wheel)')}">＋</button><button data-z="out" title="${T('缩小', 'Zoom out')}">－</button><button data-z="fit" title="${T('看全景', 'Whole room')}">⟲</button>`);
  root.append(cam);
  cam.onclick = (e) => { const z = e.target.dataset?.z; if (!z) return; const r = stage.getBoundingClientRect();
    if (z === 'fit') fit(false); else zoomAt(z === 'in' ? 1.25 : 0.8, r.width / 2, r.height / 2); };
}

// ---------- nights & shop ----------
function nights() {
  cancelAnimationFrame(raf);
  st.g = null;
  const open = nightOpen(), best = lsGet(NBEST_KEY, {}), u = upg();
  root.innerHTML = topbar() + `<div class="wt-stage"><div class="wt-world"></div></div>
    <div class="wt-pop"><div class="wt-card">
      <h3>🌙 ${T('七晚航程', 'A Seven-Night Voyage')}</h3>
      <p style="font-size:13.5px;color:#d9c8a2">${T('一晚比一晚忙：客人来得更密、更没耐心，营业时间更长，开的桌子更多。营业额达到目标，就解锁下一晚。', 'Each night is busier: guests come faster with less patience, service runs longer and more tables open. Reach the takings goal to unlock the next.')}</p>
      <div class="wt-nights">${NIGHTS.map((N, i) => {
        const k = i + 1, lock = k > open, b = best[k] || 0, ok = b >= N.goal;
        return `<button data-night="${k}" ${lock ? 'disabled' : ''} class="${ok ? 'ok' : ''}">
          <b>${lock ? '🔒' : ok ? '🏅' : '🌙'} ${T(`第 ${k} 晚`, `Night ${k}`)}</b><i>${N.n}</i>
          <small>${T(`${N.tables} 张桌 · 目标`, `${N.tables} tables · goal`)} ${N.goal}</small>
          <small>${lock ? T('未解锁', 'Locked') : T('最佳', 'Best') + ' ' + b}</small></button>`;
      }).join('')}</div>
      <p style="font-size:13px;margin:6px 0 0">${T('已有升级', 'Upgrades')}：${Object.entries(UPG).map(([k, U]) => `<span class="wt-utag" title="${U.n}">${U.ic} ${u[k]}/${U.cost.length}</span>`).join('')}</p>
      <div style="margin-top:12px;display:flex;gap:10px;justify-content:center">
        <button class="wt-btn gold" data-a="shop">🛒 ${T('升级商店', 'Upgrade Shop')}</button>
        <button class="wt-btn" data-a="back">${T('返回', 'Back')}</button></div>
    </div></div>`;
  root.querySelector('[data-a=close]').onclick = closeWaiter;
  root.querySelectorAll('[data-night]').forEach((b) => b.onclick = () => { play('click', { vol: 0.45 }); startShift(+b.dataset.night); });
  root.querySelector('[data-a=shop]').onclick = () => { play('pageFlip', { vol: 0.5 }); shop(nights); };
  root.querySelector('[data-a=back]').onclick = () => { play('click', { vol: 0.45 }); menu(); };
  fit();
}
// the upgrade shop (a popup over whatever screen opened it; back() redraws that screen)
function shop(back) {
  root.querySelector('.wt-shop')?.remove();
  const u = upg(), pop = el('div', 'wt-pop wt-shop'); pop.dataset.esc = '1'; pop.style.zIndex = 11;
  pop.innerHTML = `<div class="wt-card"><h3>🛒 ${T('升级商店', 'Upgrade Shop')}</h3>
    <p style="font-size:13px;color:#d9c8a2">${T('金币和厨房、酒廊共用。买下的升级只在服务生营业里生效。', 'Coins are shared with the galley and the bar. Upgrades only work on the restaurant floor.')}</p>
    <div class="wt-shoplist">${Object.entries(UPG).map(([k, U]) => {
      const l = u[k], max = l >= U.cost.length, price = U.cost[l];
      return `<div class="wt-upg"><span class="ic">${U.ic}</span><div><b>${U.n}</b> <small>Lv ${l}/${U.cost.length}</small>
        <div class="d">${l ? U.d(l) : T('还没有', 'Not owned yet')}${max ? '' : ` → <b>${U.d(l + 1)}</b>`}</div></div>
        ${max ? `<span class="max">${T('已满级', 'Maxed')}</span>` : `<button class="wt-btn ${st.coins >= price ? 'gold' : ''}" data-buy="${k}" ${st.coins >= price ? '' : 'disabled'}>🪙 ${price}</button>`}</div>`;
    }).join('')}</div>
    <button class="wt-btn" data-a="close-shop" style="margin-top:12px">${T('关闭', 'Close')}</button></div>`;
  root.append(pop);
  const done = () => { pop.remove(); back?.(); };
  pop.querySelector('[data-a=close-shop]').onclick = () => { play('click', { vol: 0.45 }); done(); };
  pop.addEventListener('click', (e) => { if (e.target === pop) done(); });
  pop.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => {
    const k = b.dataset.buy, U = UPG[k], uu = upg(), price = U.cost[uu[k]];
    st.coins = lsGet(COIN_KEY, 0);
    if (price == null || st.coins < price) return toast(T('金币不够', 'Not enough coins'));
    st.coins -= price; lsSet(COIN_KEY, st.coins); uu[k]++; lsSet(UPG_KEY, uu);
    play('spinWin', { vol: 0.45 });
    const cn = root.querySelector('[data-coins]'); if (cn) cn.textContent = st.coins;
    toast(`${U.ic} ${U.n} Lv ${uu[k]}`);
    shop(back);
  });
}

// ---------- shift ----------
function startShift(night = 1) {
  const N = NIGHTS[night - 1], u = upg();
  const D = { drain: N.drain * (1 - 0.1 * u.bread), gap: N.gap, shift: N.shift };
  root.innerHTML = topbar() + `<div class="wt-stage"><div class="wt-world" data-w></div></div><div class="tip" data-tip></div>`;
  st.view = null;
  root.querySelector('[data-a=close]').onclick = () => pauseMenu();
  root.querySelectorAll('[data-hud]').forEach((e) => e.style.display = '');
  const w = root.querySelector('[data-w]');
  const g = st.g = { D, N, night, t: 0, next: 1, queue: [], tables: TABLES.slice(0, N.tables).map((t) => ({ ...t, s: 'free', grp: null, el: null })), items: [], hands: [],
    wt: { x: SPOT.door[0], y: SPOT.door[1] + 40, face: 1 }, jobs: [], cur: null, sel: null, inc: 0, tips: 0, served: 0, angry: 0, uid: 0, over: false, paused: false, last: performance.now(),
    combo: 0, bestCombo: 0, bonus: 0, speed: SPEED * (1 + 0.12 * u.shoes), cook: 1 + 0.15 * u.bell, handsMax: u.tray ? 3 : 2 };
  // staff behind the counters
  const marco = el('img', 'ent staff'); marco.src = `${P}npc_chef_chibi.png`; w.append(marco); pos(marco, 250, 268, 300);
  const zhe = el('img', 'ent staff'); zhe.src = `${P}npc_bartender_chibi.png`; w.append(zhe); pos(zhe, 1215, 330, 300);
  // tables
  for (const t of g.tables) {
    t.el = el('div', 'ent hit tbl', '<div class="L"></div><div class="B"></div><div class="pat" style="display:none"><i></i></div>'); w.append(t.el);
    t.L = t.el.querySelector('.L'); t.B = t.el.querySelector('.B'); t.P = t.el.querySelector('.pat'); t.Pi = t.P.firstChild;
    pos(t.el, t.x - 65, t.y - 56, t.y + 50);
    t.el.onclick = (e) => { e.stopPropagation(); clickTable(t); };
  }
  // counter slots
  g.kslots = KSLOT.map(([x, y], i) => { const e = el('div', 'ent hit slot'); w.append(e); pos(e, x - 32, y - 40, 400 + i); e.onclick = () => clickSlot('dish', i); return { x, y, e }; });
  g.bslots = BSLOT.map(([x, y], i) => { const e = el('div', 'ent hit slot'); w.append(e); pos(e, x - 32, y - 40, 400 + i); e.onclick = () => clickSlot('drink', i); return { x, y, e }; });
  g.wEl = el('div', 'ent wtr'); w.append(g.wEl);
  g.marks = el('div'); w.append(g.marks);
  g.fx = el('div'); w.append(g.fx);
  play('bell', { vol: 0.5 });
  fit();
  wireCamera();
  g.last = performance.now();
  const loop = (now) => { if (!root || st.g !== g) return; const dt = Math.min(0.1, (now - g.last) / 1000); g.last = now; if (!g.paused && !g.over) tick(dt); draw(); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
}

function newGroup() {
  const g = st.g, present = new Set();
  g.queue.forEach((q) => q.who.forEach((c) => present.add(c.k)));
  g.tables.forEach((t) => t.grp?.who.forEach((c) => present.add(c.k)));
  const pool = CAST.filter((c) => !present.has(c.k));
  const n = Math.random() < 0.45 ? 1 : 2;
  const who = [];
  for (let i = 0; i < n && pool.length; i++) who.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const grp = { id: ++g.uid, who, p: 100, s: 'queue', t: 0, el: null };
  grp.el = el('div', 'ent hit q', who.map((c) => `<img src="${face(c)}">`).join('') + '<div class="pat"><i></i></div>'); grp.el.title = who.map((c) => c.n).join(' & ');
  grp.P = grp.el.querySelector('.pat'); grp.Pi = grp.P.firstChild; root.querySelector('[data-w]').append(grp.el);
  grp.el.onclick = (e) => { e.stopPropagation(); g.sel = g.sel === grp ? null : grp; play('click', { vol: 0.4 }); };
  g.queue.push(grp);
  play('bell', { vol: 0.3 });
}

function tick(dt) {
  const g = st.g, D = g.D;
  g.t += dt;
  // arrivals
  if (g.t < D.shift && g.t >= g.next) {
    if (g.queue.length < QUEUE.length) newGroup();
    g.next = g.t + rnd(...D.gap);
  }
  // queue patience
  for (const q of [...g.queue]) {
    if (g.jobs.some((j) => j.grp === q) || g.cur?.grp === q) continue;    // being seated
    q.p -= DRAIN.queue * D.drain * dt;
    if (q.p <= 0) leaveAngry(q, null);
  }
  // tables
  for (const t of g.tables) {
    const q = t.grp; if (!q) continue;
    q.t -= dt;
    if (q.s === 'menu' && q.t <= 0) { q.s = 'order'; play('click', { vol: 0.3 }); }
    else if (q.s === 'eat' && q.t <= 0) { q.s = 'bill'; play('click', { vol: 0.3 }); }
    const busy = g.cur?.t === t && g.cur.phase === 'do';
    if (!busy && DRAIN[q.s]) {
      q.p -= DRAIN[q.s] * D.drain * dt;
      if (q.p <= 0) leaveAngry(q, t);
    }
  }
  // kitchen & bar
  for (const it of g.items) if (it.s === 'cook') { it.t += dt; if (it.t >= it.dur) { it.s = 'ready'; play(it.kind === 'dish' ? 'plate' : 'glass', { vol: 0.35 }); } }
  for (const kind of ['dish', 'drink']) {       // start waiting tickets when a slot frees up
    const slots = kind === 'dish' ? g.kslots : g.bslots;
    for (const it of g.items) if (it.kind === kind && it.s === 'wait') {
      const free = slots.findIndex((_, i) => !g.items.some((o) => o.kind === kind && o.slot === i && (o.s === 'cook' || o.s === 'ready')));
      if (free < 0) break;
      it.slot = free; it.s = 'cook'; it.t = 0;
    }
  }
  walk(dt);
  // end of shift
  if (g.t >= D.shift && !g.queue.length && g.tables.every((t) => !t.grp)) finish();
  else if (g.t >= D.shift + 75) finish();
}

// ---------- clicks → jobs ----------
function addJob(j) {
  const g = st.g;
  if (g.jobs.length >= 6) { toast(T('事情排太多啦，先做完手上的', 'Too many jobs queued — finish some first')); return; }
  g.jobs.push(j); play('click', { vol: 0.35 });
}
function clickTable(t) {
  const g = st.g; if (g.over || g.paused) return;
  const q = t.grp;
  if (!q && t.s === 'free') {
    const grp = g.sel && g.queue.includes(g.sel) ? g.sel : g.queue.find((x) => !g.jobs.some((j) => j.grp === x) && g.cur?.grp !== x);
    if (!grp) { toast(T('门口还没有客人', 'Nobody is waiting at the door')); return; }
    if (g.jobs.some((j) => j.t === t && j.type === 'seat') || g.cur?.t === t && g.cur.type === 'seat') return;
    g.sel = null;
    addJob({ type: 'seat', t, grp, phase: 'door' });
    return;
  }
  if (t.s === 'dirty') return addJob({ type: 'clear', t });
  if (!q) return;
  if (q.s === 'order') return addJob({ type: 'order', t });
  if (q.s === 'food') return addJob({ type: 'serve', t });
  if (q.s === 'bill') return addJob({ type: 'bill', t });
  toast(q.s === 'menu' ? T('客人还在看菜单', 'Still reading the menu') : T('客人正在用餐', 'They are eating'));
}
function clickSlot(kind, i) {
  const g = st.g; if (g.over || g.paused) return;
  const it = g.items.find((o) => o.kind === kind && o.slot === i && (o.s === 'cook' || o.s === 'ready'));
  if (!it) return;
  if (it.s === 'cook') { toast(kind === 'dish' ? T('马可还在做，稍等一下', 'Marco is still cooking') : T('阿哲还在调，稍等一下', 'Zhe is still mixing')); return; }
  if (g.jobs.some((j) => j.it === it)) return;
  addJob({ type: 'pick', it });
}

// ---------- the waiter ----------
function jobSpot(j) {
  if (j.type === 'seat' && j.phase === 'door') return SPOT.door;
  if (j.type === 'pick') return j.it.kind === 'dish' ? SPOT.kitchen : SPOT.bar;
  return [j.t.sx, j.t.sy];
}
const DUR = { seat: 0.5, order: 1.4, serve: 0.6, bill: 0.8, clear: 1.3, pick: 0.35 };
function walk(dt) {
  const g = st.g, w = g.wt;
  if (!g.cur) {
    g.cur = g.jobs.shift() || null;
    if (!g.cur) { w.moving = false; return; }
    g.cur.phase = g.cur.phase === 'door' ? 'door' : 'go'; g.cur.k = 0;
  }
  const j = g.cur;
  if (j.phase === 'door' || j.phase === 'go') {
    const [tx, ty] = jobSpot(j), dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
    const step = g.speed * dt;   // 软底皮鞋 upgrade
    w.moving = d > 2;
    if (Math.abs(dx) > 4) w.face = dx > 0 ? 1 : -1;
    w.up = dy < -Math.abs(dx) * 0.6;
    if (d <= step) { w.x = tx; w.y = ty; w.moving = false; arrive(j); }
    else { w.x += dx / d * step; w.y += dy / d * step; }
    // a group being led follows the waiter
    if (j.type === 'seat' && j.phase === 'go') { j.grp.fx = w.x - 40 * w.face; j.grp.fy = w.y - 10; }
    return;
  }
  if (j.phase === 'do') {
    j.k += dt;
    if (j.k >= j.dur) { g.cur = null; done(j); }
  }
}
function arrive(j) {
  const g = st.g;
  if (j.type === 'seat' && j.phase === 'door') {
    if (!g.queue.includes(j.grp)) { g.cur = null; return; }               // they left meanwhile
    if (j.t.s !== 'free' || j.t.grp) { toast(T(`${j.t.n} 号桌已经有人了`, `Table ${j.t.n} is taken`)); g.cur = null; return; }
    j.t.s = 'reserved';
    g.queue.splice(g.queue.indexOf(j.grp), 1); j.grp.s = 'led';
    play('click', { vol: 0.3 });
    j.phase = 'go'; return;
  }
  // validity checks at arrival
  const q = j.t?.grp;
  if (j.type === 'order' && q?.s !== 'order') { g.cur = null; return; }
  if (j.type === 'bill' && q?.s !== 'bill') { g.cur = null; return; }
  if (j.type === 'clear' && j.t.s !== 'dirty') { g.cur = null; return; }
  if (j.type === 'serve') {
    const mine = g.hands.filter((it) => it.table === j.t && q?.s === 'food');
    if (!mine.length) { toast(g.hands.length ? T(`手里的餐不是 ${j.t.n} 号桌的`, `Nothing in hand for table ${j.t.n}`) : T('手里没有餐', 'Your hands are empty')); g.cur = null; return; }
  }
  if (j.type === 'pick') {
    if (j.it.s !== 'ready') { g.cur = null; return; }
    if (g.hands.length >= g.handsMax) { toast(T('手上拿满了，先去送餐', 'Your hands are full — serve first')); g.cur = null; return; }
  }
  j.phase = 'do'; j.k = 0; j.dur = DUR[j.type];
}
function done(j) {
  const g = st.g, t = j.t, q = t?.grp;
  switch (j.type) {
    case 'seat': {
      t.grp = j.grp; t.s = 'busy'; j.grp.s = 'menu'; j.grp.t = rnd(3, 5); j.grp.p = Math.min(100, j.grp.p + 10);
      j.grp.el.remove(); j.grp.el = null; delete j.grp.fx;
      play('cloth', { vol: 0.35 });
      break;
    }
    case 'order': {
      q.s = 'food'; q.p = Math.min(100, q.p + 12);
      q.want = q.who.map(() => {
        const kind = Math.random() < 0.6 ? 'dish' : 'drink', f = pick(Object.keys(kind === 'dish' ? DISH : DRINK));
        const it = { id: ++g.uid, kind, f, table: t, s: 'wait', slot: -1, t: 0, dur: (kind === 'dish' ? DISH : DRINK)[f].t * rnd(0.9, 1.15) / g.cook };
        g.items.push(it); return it;
      });
      play('pageFlip', { vol: 0.4 });
      floatText(t.x, t.y - 100, T('点好了！', 'Ordered!'));
      break;
    }
    case 'pick': {
      j.it.s = 'held'; j.it.slot = -1; g.hands.push(j.it); play('plate', { vol: 0.35 }); break;
    }
    case 'serve': {
      for (const it of g.hands.filter((o) => o.table === t)) {
        it.s = 'served'; g.hands.splice(g.hands.indexOf(it), 1); q.p = Math.min(100, q.p + 15);
      }
      play('plate', { vol: 0.45 });
      if (q.want.every((it) => it.s === 'served')) { q.s = 'eat'; q.t = rnd(6, 8); }
      break;
    }
    case 'bill': {
      const sum = q.want.reduce((s, it) => s + itemInfo(it).p, 0), tip = Math.round(sum * (0.1 + 0.4 * Math.max(0, q.p) / 100));
      // tables that leave happy one after another build a streak: +5 per table after the first, up to +25
      g.combo++; g.bestCombo = Math.max(g.bestCombo, g.combo);
      const bonus = Math.min(25, (g.combo - 1) * 5);
      g.inc += sum + tip + bonus; g.tips += tip; g.bonus += bonus; g.served++;
      floatText(t.x, t.y - 100, `+${sum + tip + bonus} 🪙${tip ? ` (${T('小费', 'tip')} ${tip})` : ''}${bonus ? ` 🔥+${bonus}` : ''}`);
      play('spinWin', { vol: 0.35 });
      g.items = g.items.filter((it) => it.table !== t);
      t.grp = null; t.s = 'dirty';
      break;
    }
    case 'clear': { t.s = 'free'; play('plate', { vol: 0.4 }); break; }
  }
}
function leaveAngry(q, t) {
  const g = st.g;
  g.angry++; g.combo = 0;
  const x = t ? t.x : (q.el ? parseFloat(q.el.__p) + 50 : 800), y = t ? t.y - 90 : 600;
  floatText(x, y, T('哼，不等了！', "That's it, we're leaving!"), true);
  // show the angry faces for a moment
  const e = el('div', 'ent q'); e.innerHTML = q.who.map((c) => `<img src="${face(c, true)}">`).join('');
  root.querySelector('[data-w]').append(e); pos(e, x - 32, y + 10, 2500); e.style.transition = 'opacity .9s 0.6s'; e.style.height = '80px'; requestAnimationFrame(() => { e.style.opacity = 0; }); setTimeout(() => e.remove(), 1600);
  play('wrong', { vol: 0.4 });
  if (t) {
    for (const it of g.items.filter((o) => o.table === t)) {
      if (it.s === 'held') g.hands.splice(g.hands.indexOf(it), 1);
    }
    if (g.items.some((o) => o.table === t && o.s === 'held')) toast(T('客人走了，手里的餐作废', 'They left — the food in hand is wasted'));
    g.items = g.items.filter((o) => o.table !== t);
    t.grp = null; t.s = q.s === 'menu' || q.s === 'order' ? 'free' : 'dirty';
    g.jobs = g.jobs.filter((j) => j.t !== t || j.type === 'clear');
  } else {
    g.queue.splice(g.queue.indexOf(q), 1); q.el?.remove();
    g.jobs = g.jobs.filter((j) => j.grp !== q);
    if (g.sel === q) g.sel = null;
  }
}
function floatText(x, y, s, bad) {
  const e = el('div', 'float' + (bad ? ' bad' : ''), s); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.transform = 'translateX(-50%)';
  st.g.fx.append(e); setTimeout(() => e.remove(), 1250);
}

// ---------- drawing ----------
function ring(f) {
  const r = 18, c = 2 * Math.PI * r;
  return `<svg class="prog" viewBox="0 0 44 44"><circle cx="22" cy="22" r="${r}" fill="rgba(0,0,0,.45)" stroke="rgba(255,255,255,.25)" stroke-width="5"/>
    <circle cx="22" cy="22" r="${r}" fill="none" stroke="#ffe08a" stroke-width="5" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 22 22)" stroke-linecap="round"/></svg>`;
}
function draw() {
  const g = st.g; if (!g) return;
  const now = performance.now() / 1000;
  // HUD
  const left = Math.max(0, g.D.shift - g.t);
  setH(root.querySelector('[data-hud=time]'), g.t < g.D.shift ? `🌙 ${g.night} · ⏱ <b>${fmt(left)}</b>` : `⏱ <b>${T('打烊中', 'Closing')}</b>`);
  setH(root.querySelector('[data-hud=inc]'), `${T('营业额', 'Takings')} <b>${g.inc}</b>/${g.N.goal}`);
  setH(root.querySelector('[data-hud=cnt]'), `😊 <b>${g.served}</b> · 😠 <b>${g.angry}</b>${g.combo >= 2 ? ` · 🔥×${g.combo}` : ''}`);
  // queue
  g.queue.forEach((q, i) => {
    if (!q.el) return;
    const led = g.cur?.grp === q && g.cur.phase === 'go';
    const [x, y] = q.fx != null ? [q.fx, q.fy] : QUEUE[i];
    pos(q.el, x - 32, y - 80, y);
    q.el.classList.toggle('sel', g.sel === q);
    bar(q.P, q.Pi, led ? null : q.p);
  });
  // a group being led (already out of the queue)
  if (g.cur?.type === 'seat' && g.cur.phase === 'go' && g.cur.grp.el) {
    const q = g.cur.grp; pos(q.el, q.fx - 32, q.fy - 80, q.fy); bar(q.P, q.Pi, null);
  }
  // tables
  for (const t of g.tables) {
    const q = t.grp;
    let h = '', b = '';
    h += `<img class="top" src="${A}${t.s === 'dirty' ? 'table_dirty' : 'table'}.png">`;
    if (q) h += `<img class="g" src="${face(q.who[0])}" style="left:72px;top:-16px">`;     // back-right chair, its body tucked behind the far edge of the table
    if (q?.who[1]) h += `<img class="g" src="${face(q.who[1])}" style="left:-4px;top:38px">`;   // front-left chair
    if (q?.want) q.want.forEach((it, k) => { if (it.s === 'served') h += `<img class="food" src="${itemImg(it)}" style="left:${(q.want.length === 1 ? 48 : 30 + k * 36)}px">`; });
    h += `<div class="num">${t.n}</div>`;
    if (q) {
      if (q.s === 'menu') b = `<div class="bub"><img src="${A}menu.png" style="height:28px">…</div>`;
      else if (q.s === 'order') b = `<div class="bub pulse"><img src="${A}menu.png" style="height:30px">${T('点单！', 'Order!')}</div>`;
      else if (q.s === 'food') b = `<div class="bub">${q.want.map((it) => `<img src="${itemImg(it)}" class="${it.s === 'served' ? 'ok' : ''}">`).join('')}</div>`;
      else if (q.s === 'eat') b = `<div class="bub">😋</div>`;
      else if (q.s === 'bill') b = `<div class="bub pulse"><img src="${A}bill.png" style="height:30px">${T('结账', 'Bill')}</div>`;
    } else if (t.s === 'dirty') b = `<div class="bub"><img src="${A}plates_dirty.png" style="height:28px">${T('待收拾', 'Clear me')}</div>`;
    // only rewrite a layer when it really changes, so the element under the mouse survives until the click lands
    setH(t.L, h); setH(t.B, b);
    bar(t.P, t.Pi, q && DRAIN[q.s] ? q.p : null);
  }
  // counter slots
  for (const [kind, slots] of [['dish', g.kslots], ['drink', g.bslots]]) slots.forEach((sl, i) => {
    const it = g.items.find((o) => o.kind === kind && o.slot === i && (o.s === 'cook' || o.s === 'ready'));
    sl.e.classList.toggle('ready', it?.s === 'ready');
    if (!it) { setH(sl.e, ''); return; }
    if (it.s === 'cook') setH(sl.e, `<img class="it" src="${kind === 'dish' ? A + 'cloche.png' : itemImg(it)}" style="${kind === 'drink' ? 'opacity:.45;filter:grayscale(.6)' : ''}">${ring(Math.min(1, it.t / it.dur)).replace('class="prog"', 'class="prog" style="top:10px"')}<div class="tag">${it.table.n}</div>`);
    else setH(sl.e, `<img class="it" src="${itemImg(it)}"><div class="tag">${it.table.n}</div>`);
  });
  // waiter
  const w = g.wt, j = g.cur;
  let pose = 'w_idle', flip = false;
  if (j?.phase === 'do') pose = { order: 'w_write', clear: 'w_plates', bill: 'w_coin', seat: 'w_bow', serve: 'w_tray', pick: 'w_tray' }[j.type];
  else if (w.moving) { pose = g.hands.length ? 'w_tray' : w.up ? 'w_back' : 'w_walk_r'; flip = w.face < 0 && pose !== 'w_back'; }
  else if (g.hands.length) pose = 'w_tray';
  const bob = w.moving ? Math.abs(Math.sin(now * 10)) * -5 : 0;
  pos(g.wEl, w.x - 55, w.y - 125 + bob, w.y + 2);
  let wh = `<img class="body${flip ? ' flip' : ''}" src="${A}${pose}.png">`;
  if (g.hands.length) wh += `<div class="hands">${g.hands.map((it) => `<div><img src="${itemImg(it)}"><b>${it.table.n}</b></div>`).join('')}</div>`;
  else if (j?.phase === 'do') wh += `<div class="act"><i style="width:${Math.min(100, j.k / j.dur * 100).toFixed(0)}%"></i></div>`;
  setH(g.wEl, wh);
  // queued job markers
  const jobs = [g.cur, ...g.jobs].filter(Boolean);
  setH(g.marks, jobs.map((jb, k) => { const [x, y] = jb.type === 'seat' && jb.phase === 'door' ? [jb.t.x, jb.t.y - 20] : jb.type === 'pick' ? [jb.it.kind === 'dish' ? g.kslots[jb.it.slot]?.x ?? SPOT.kitchen[0] : g.bslots[jb.it.slot]?.x ?? SPOT.bar[0], (jb.it.kind === 'dish' ? g.kslots[jb.it.slot]?.y ?? SPOT.kitchen[1] : g.bslots[jb.it.slot]?.y ?? SPOT.bar[1]) - 40] : [jb.t.x + 50, jb.t.y - 50];
    return `<div class="ent mark" style="transform:translate(${x}px,${y}px)">${k + 1}</div>`; }).join(''));
  // hint
  const tip = root.querySelector('[data-tip]');
  setH(tip, g.sel ? T('再点一张空桌，把客人带过去', 'Now click a free table to seat them')
    : g.hands.length ? T('点盘子上标着的桌号，把餐送过去', 'Click the table whose number is on the plate')
    : g.items.some((it) => it.s === 'ready') ? T('出餐口 / 吧台有餐好了，点它去取', 'Food is ready at the pass / bar — click it')
    : g.queue.length ? T('点门口的客人（或直接点空桌）带位', 'Click guests at the door (or a free table) to seat them')
    : T('客人举手、举账单、留下脏盘子时都要你过去', 'Go over when guests raise the menu, the bill, or leave dirty plates'));
}

// ---------- pause & result ----------
function pauseMenu() {
  const g = st.g; if (!g || root.querySelector('.wt-pop')) return;
  g.paused = true;
  const pop = el('div', 'wt-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="wt-card"><h3>${T('暂停', 'Paused')}</h3><p>${T('营业额', 'Takings')} ${g.inc} · 😊 ${g.served} · 😠 ${g.angry}</p>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:12px"><button class="wt-btn gold" data-a="go">${T('继续营业', 'Resume')}</button><button class="wt-btn" data-a="menu">${T('提前打烊', 'Close early')}</button><button class="wt-btn" data-a="quit">${T('离开', 'Leave')}</button></div></div>`;
  root.append(pop);
  const resume = () => { pop.remove(); g.paused = false; g.last = performance.now(); };
  pop.querySelector('[data-a=go]').onclick = resume;
  pop.querySelector('[data-a=menu]').onclick = () => { pop.remove(); g.paused = false; finish(); };
  pop.querySelector('[data-a=quit]').onclick = closeWaiter;
  pop.addEventListener('click', (e) => { if (e.target === pop) resume(); });
}
function finish() {
  const g = st.g; if (g.over) return;
  g.over = true;
  const k = g.night, goal = g.N.goal, pass = g.inc >= goal, last = k >= NIGHTS.length;
  const stars = g.inc >= goal * 1.6 ? 3 : g.inc >= goal * 1.3 ? 2 : pass ? 1 : 0;
  const coins = Math.round(g.inc / 8);
  st.coins += coins; lsSet(COIN_KEY, st.coins);
  const cEl = root.querySelector('[data-coins]'); if (cEl) cEl.textContent = st.coins;
  const nb = lsGet(NBEST_KEY, {}), rec = g.inc > (nb[k] || 0);
  if (rec) { nb[k] = g.inc; lsSet(NBEST_KEY, nb); }
  const unlocked = pass && !last && nightOpen() <= k;
  if (unlocked) lsSet(NIGHT_KEY, k + 1);
  play(pass ? 'spinWin' : 'wrong', { vol: 0.5 });
  const say = pass && last ? T('七晚都撑下来了！穹顶餐厅的领班位置给你留着。', 'All seven nights! The head-waiter post is yours.')
    : stars === 3 ? T('今晚的服务没得挑！客人都说下次还来。', 'Flawless service tonight — everyone wants to come back!')
    : stars === 2 ? T('忙而不乱，干得漂亮。', 'Busy but smooth. Nicely done.')
    : pass ? T('目标达成！下次手脚再快一点。', 'Goal made! A bit quicker next time.')
    : g.angry ? T('差一点。可以连续点好几个目标让服务生排着做，也看看升级商店。', 'Close. Queue up several jobs in a row — and try the upgrade shop.')
    : T('客人都满意，就是营业额还不够。连续几桌满意有连单奖励。', 'Happy guests, just not enough takings. Happy tables in a row earn a streak bonus.');
  const pop = el('div', 'wt-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="wt-card"><img src="${A}${pass ? 'w_coin' : 'w_bow'}.png" style="height:110px">
    <h3>🌙 ${T(`第 ${k} 晚 · ${g.N.n} 打烊`, `Night ${k} · ${g.N.n} — Closed`)}</h3><div class="stars">${[0, 1, 2].map((n) => `<span class="${n < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
    <p class="wt-goal ${pass ? 'ok' : 'no'}">${pass ? T('🏅 达成目标', '🏅 Goal made') : T('✗ 没达到目标', '✗ Goal missed')}：${T('营业额', 'Takings')} ${g.inc} / ${goal}
      ${unlocked ? `<br><b>${T(`解锁第 ${k + 1} 晚「${NIGHTS[k].n}」！`, `Night ${k + 1} “${NIGHTS[k].n}” unlocked!`)}</b>` : ''}</p>
    <p>${T('其中小费', 'Tips')} ${g.tips} · ${T('连单奖励', 'Streak bonus')} ${g.bonus} · ${T('最高连单', 'Best streak')} ${g.bestCombo}${rec ? ` · <span style="color:#9fe0a5">${T('新纪录！', 'New best!')}</span>` : ''}</p>
    <p>😊 ${T('满意离开', 'happy')} ${g.served} · 😠 ${T('生气离开', 'angry')} ${g.angry} · ${T('获得', 'Earned')} <b style="color:#ffe08a">🪙 ${coins}</b></p>
    <p><b style="color:#e3b552">${T('马可', 'Marco')}：</b>${say}</p>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:12px;flex-wrap:wrap">
      ${pass && !last ? `<button class="wt-btn gold" data-a="next">${T('下一晚 →', 'Next night →')}</button>` : ''}
      <button class="wt-btn ${pass && !last ? '' : 'gold'}" data-a="again">${T('再来这一晚', 'Replay this night')}</button>
      <button class="wt-btn" data-a="shop">🛒 ${T('升级商店', 'Shop')}</button>
      <button class="wt-btn" data-a="nights">${T('选别的晚上', 'Pick a night')}</button></div></div>`;
  root.append(pop);
  pop.querySelector('[data-a=next]')?.addEventListener('click', () => { pop.remove(); startShift(k + 1); });
  pop.querySelector('[data-a=again]').onclick = () => { pop.remove(); startShift(k); };
  pop.querySelector('[data-a=shop]').onclick = () => { play('pageFlip', { vol: 0.5 }); shop(); };
  pop.querySelector('[data-a=nights]').onclick = () => { pop.remove(); nights(); };
}

// for testing in the console
export const _waiter = { get st() { return st; }, TABLES, KSLOT, BSLOT, QUEUE, SPOT, NIGHTS, UPG, newGroup, tick, startShift, finish, nights, shop };
