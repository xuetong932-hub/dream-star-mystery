// SPA 水疗 · 面部护理小游戏 (free-explore mode only; opened beside the canopy massage bed in the spa).
// An ASMR-style facial: a guest lies on the bed (big front close-up) and you work through the
// steps with the tools on the tray — hot towel, foam cleanser, rinse, blackheads & spots, cotton
// pads, tweezers, clay mask + cucumber slices, sponge, jade roller, cream — then hand them the
// mirror. Every grown-up on board can be a guest, each with their own kind of mess.
// Art is cut by 小游戏/工具/cut_spa.py into assets/minigame/spa/ (face_<k>.png + skin_<k>.png mask).
import { T } from '../i18n.js';
import { play } from '../sfx.js';

const A = 'assets/minigame/spa/';
const P = 'assets/portraits/';
const N = 640;                                    // face canvas size (face_<k>.png is 640x640)
const COIN_KEY = 'dreamship.bar.coins.v1', BEST_KEY = 'dreamship.spa.best.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
const rnd = (a, b) => a + Math.random() * (b - a);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- guests ----------
// grime: colour of the mess on their face; bh/pim/hairs: how many blackheads, spots, stray hairs
const CAST = {
  bartender: { n: T('阿哲', 'Zhe'), por: 'npc_bartender_chibi', grime: [[120, 90, 60]], hair: '#1b1b1b', bh: 6, pim: 1, hairs: 3,
    why: T('站了一晚上吧台，脸上全是油光。', 'A whole night behind the bar — his face is all shine.'),
    end: T('哇，好清爽！明天的特调请你喝。', 'So fresh! Tomorrow\'s special is on me.') },
  saree: { n: T('普丽娅', 'Priya'), por: 'npc_saree_chibi', grime: [[110, 80, 60]], hair: '#2a1a10', bh: 3, pim: 2, hairs: 2,
    why: T('温泉泡久了，额头冒了两颗小痘。', 'Too long in the hot spring — two little spots on her forehead.'),
    end: T('这才是我要的 SPA，手法比他们的技师还好。', 'Now that is a proper spa. Better hands than their therapists.') },
  piper: { n: T('伊恩', 'Ian'), por: 'npc_piper_chibi', grime: [[120, 100, 70]], hair: '#b8652a', bh: 4, pim: 1, hairs: 3, crumbs: 6,
    why: T('胡子里还卡着早餐的面包屑……', 'There are still breakfast crumbs in his beard…'),
    end: T('胡子都香香的！今晚给你吹一曲。', 'Even my beard smells lovely! A tune for you tonight.') },
  elder: { n: T('哈米德', 'Hamid'), por: 'npc_elder_chibi', grime: [[215, 205, 185], [150, 130, 105]], hair: '#e6e6e6', bh: 3, pim: 0, hairs: 4,
    why: T('甲板上拍了一天照片，海风吹得脸上起了干皮。', 'A day of photos on deck — the sea wind left his skin flaky.'),
    end: T('年轻了十岁！我得给自己拍一张。', 'Ten years younger! I must take a photo of myself.') },
  mariachi: { n: T('卡洛斯', 'Carlos'), por: 'npc_mariachi_chibi', grime: [[95, 70, 50]], hair: '#151515', bh: 5, pim: 1, hairs: 2,
    why: T('连演了三场，满头大汗，毛孔都堵了。', 'Three shows in a row — sweaty, and his pores are clogged.'),
    end: T('¡Qué bien! 感觉嗓子都亮了。', '¡Qué bien! Even my voice feels brighter.') },
  wine: { n: T('艾拉', 'Ella'), por: 'npc_wine_chibi', grime: [[85, 80, 100]], hair: '#b89868', bh: 2, pim: 2, hairs: 2, smudge: true,
    why: T('哭花了的睫毛膏还留在眼下……', 'Smudged mascara still under her eyes…'),
    end: T('谢谢你……好久没有这么放松了。', 'Thank you… I have not felt this calm in ages.') },
  business: { n: T('亚瑟', 'Arthur'), por: 'npc_business_chibi', grime: [[110, 95, 80]], hair: '#5a4a3a', bh: 4, pim: 1, hairs: 3, ink: true, glasses: true,
    why: T('写稿写到睡着，脸上蹭了一道钢笔水。', 'Fell asleep writing — there is fountain-pen ink on his cheek.'),
    end: T('这段经历我一定写进游记里。', 'This is going straight into my travel book.') },
  chef: { n: T('马可', 'Marco'), por: 'npc_chef_chibi', grime: [[245, 240, 230]], hair: '#6a3a20', bh: 3, pim: 1, hairs: 2, sauce: true,
    why: T('刚从厨房出来，脸上还有面粉和番茄酱。', 'Straight from the galley — flour and tomato sauce on his face.'),
    end: T('Perfetto! 比刚出炉的面包还要光滑。', 'Perfetto! Smoother than fresh bread.') },
  captain: { n: T('爱德华', 'Edward'), por: 'npc_captain', grime: [[170, 160, 145]], hair: '#8a8a8a', bh: 5, pim: 0, hairs: 3,
    why: T('驾驶台上吹了一天海风，脸上结了一层盐。', 'A day of sea wind on the bridge — his face is crusted with salt.'),
    end: T('舒服！比风平浪静还舒服。', 'Splendid! Better than a flat calm sea.') },
};
const KEYS = Object.keys(CAST);
const EYES = [[253, 298], [387, 298]];
const CHIN_Y = 470;                               // skin below this (the neck) does not count for coverage

// ---------- tools & steps ----------
const TOOLS = {
  towel: { n: T('热毛巾', 'Hot towel'), hot: [0.5, 0.5] },
  cleanser: { n: T('洗面奶', 'Cleanser'), brush: 34 },
  spray: { n: T('喷雾', 'Water spray'), brush: 42 },
  extractor: { n: T('粉刺针', 'Extractor'), hot: [0.03, 0.97] },
  pads: { n: T('化妆棉', 'Cotton pads'), brush: 28 },
  tweezers: { n: T('镊子', 'Tweezers'), hot: [0.04, 0.9] },
  clay: { n: T('泥膜', 'Clay mask'), brush: 38 },
  cucumber: { n: T('黄瓜片', 'Cucumber'), hot: [0.5, 0.5] },
  sponge: { n: T('海绵', 'Sponge'), brush: 44 },
  roller: { n: T('玉石滚轮', 'Jade roller'), brush: 30 },
  cream: { n: T('面霜', 'Cream'), brush: 32 },
  glasses: { n: T('眼镜', 'Glasses'), hot: [0.5, 0.5] },
  mirror: { n: T('镜子', 'Mirror'), hot: [0.5, 0.5] },
};
const STEPS = [
  { k: 'towel', n: T('热毛巾敷脸', 'Hot towel'), tip: T('把热毛巾按在脸上，按住不放', 'Press the hot towel on the face and hold') },
  { k: 'cleanser', n: T('洗面奶起泡', 'Foam cleanse'), tip: T('在脸上来回涂抹，揉出满脸泡泡', 'Rub it all over the face into a rich foam') },
  { k: 'spray', n: T('喷水冲洗', 'Rinse'), tip: T('把泡泡和脏东西都冲干净', 'Rinse away all the foam and grime') },
  { k: 'extractor', n: T('清黑头和痘痘', 'Pores & spots'), tip: T('点黑头把它挤出来；痘痘要按住一会儿', 'Tap blackheads to clear them; hold on spots a moment') },
  { k: 'pads', n: T('棉片擦拭', 'Cotton pad'), tip: T('擦掉挤完留下的红印', 'Wipe away the red marks') },
  { k: 'tweezers', n: T('拔掉杂毛', 'Tweeze'), tip: T('夹住杂毛，往外一拉', 'Grab a stray hair and pull it away') },
  { k: 'clay', n: T('敷泥膜', 'Clay mask'), tip: T('把整张脸刷满泥膜', 'Brush the clay over the whole face') },
  { k: 'cucumber', n: T('黄瓜片敷眼', 'Cucumber'), tip: T('点一下放一片黄瓜，想放几片都行；两只眼睛都要盖住，然后等泥膜变干', 'Tap to lay a cucumber slice — as many as you like; cover both eyes, then let the mask dry') },
  { k: 'sponge', n: T('洗掉泥膜', 'Remove mask'), tip: T('用海绵把干掉的泥膜擦掉', 'Sponge off the dried clay') },
  { k: 'roller', n: T('玉石滚轮按摩', 'Jade roller'), tip: T('在脸上来回滚动按摩', 'Roll it back and forth over the face') },
  { k: 'cream', n: T('涂面霜', 'Moisturise'), tip: T('把面霜均匀抹开', 'Smooth the cream all over') },
  { k: 'glasses', n: T('戴回眼镜', 'Glasses on'), tip: T('把眼镜给亚瑟戴回去', 'Put Arthur\'s glasses back on'), only: 'glasses' },
  { k: 'mirror', n: T('照照镜子', 'The mirror'), tip: T('点镜子，让客人看看效果', 'Tap the mirror to show them') },
];
const stepsFor = (c) => STEPS.filter((s) => !s.only || c[s.only]);
// little things the guest says while you work
const SAY = {
  towel: [T('啊……好暖和', 'Ahh… so warm'), T('好舒服～', 'Lovely~')],
  cleanser: [T('泡泡好软', 'So soft and bubbly'), T('嗯～香香的', 'Mm, smells nice')],
  spray: [T('凉凉的！', 'Cool!'), T('哈哈，好痒', 'Haha, it tickles')],
  pop: [T('嘶——', 'Ssst—'), T('轻、轻一点……', 'G-gently…'), T('出来了吗？', 'Did it come out?')],
  pluck: [T('哎哟！', 'Ouch!'), T('嘶……', 'Ssst…')],
  clay: [T('凉丝丝的', 'Nice and cool'), T('别让我笑，会裂开', 'Don\'t make me laugh — it\'ll crack')],
  roller: [T('嗯……要睡着了', 'Mm… nearly asleep'), T('就是这里～', 'Right there~')],
  cream: [T('好滋润', 'So smooth'), T('像在云里', 'Like lying on a cloud')],
};

// ---------- styles ----------
const CSS = `
#mg-spa{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#5a3a3a;user-select:none;overflow:hidden;background:#2a1a1a}
#mg-spa *{box-sizing:border-box}
#mg-spa button{font-family:inherit;cursor:pointer}
#mg-spa .sp-bg{position:absolute;inset:-12px;background:url(${A}bg.jpg) center/cover;filter:blur(3px) brightness(.72)}
#mg-spa .sp-top{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:12px;padding:0 18px;background:linear-gradient(180deg,rgba(255,244,240,.96),rgba(255,236,232,.88));border-bottom:1px solid #e8b4b0;z-index:5}
#mg-spa .sp-title{font-size:19px;letter-spacing:3px;color:#c0706e;font-weight:bold}
#mg-spa .sp-sp{flex:1}
#mg-spa .sp-chip{background:#fff;border:1px solid #e8b4b0;border-radius:16px;padding:4px 12px;font-size:15px;white-space:nowrap}
#mg-spa .sp-chip b{color:#c0706e}
#mg-spa .sp-btn{background:linear-gradient(180deg,#fff,#fbe9e6);color:#7a4a48;border:1px solid #d99a96;border-radius:10px;padding:8px 16px;font-size:15px;transition:transform .1s,filter .1s}
#mg-spa .sp-btn:hover{filter:brightness(1.05)}#mg-spa .sp-btn:active{transform:scale(.96)}
#mg-spa .sp-btn.gold{background:linear-gradient(180deg,#f2b8b0,#d98a86);color:#fff;font-weight:bold;border-color:#c0706e}
#mg-spa .sp-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px}
#mg-spa .sp-main{position:absolute;left:0;right:0;top:54px;bottom:0;display:flex;align-items:center;justify-content:center;gap:22px;padding:14px}
#mg-spa .sp-col{display:flex;flex-direction:column;align-items:center;gap:10px}
#mg-spa .sp-step{background:rgba(255,248,245,.95);border:1px solid #e8b4b0;border-radius:16px;padding:6px 16px;font-size:15px;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.25);min-width:320px}
#mg-spa .sp-step b{color:#c0706e}
#mg-spa .sp-step .pb{height:6px;border-radius:3px;background:#f4dcd8;margin-top:5px;overflow:hidden}
#mg-spa .sp-step .pb i{display:block;height:100%;background:linear-gradient(90deg,#f2b8b0,#d98a86);transition:width .2s}
#mg-spa .sp-face{position:relative;border-radius:28px;overflow:hidden;background:radial-gradient(circle at 50% 40%,#fffaf6,#f6e2dc);box-shadow:0 14px 40px rgba(0,0,0,.45),inset 0 0 0 4px rgba(255,255,255,.6)}
#mg-spa .sp-face img.face,#mg-spa .sp-face canvas{position:absolute;left:0;top:0;width:100%;height:100%}
#mg-spa .sp-face img.face{transition:filter .8s}
#mg-spa .sp-face img.face.open{opacity:0;transition:opacity .7s,filter .8s}
#mg-spa .sp-face.awake img.face.open{opacity:1}
#mg-spa .sp-face.glow img.face{filter:brightness(1.07) saturate(1.08)}
#mg-spa .sp-face canvas{touch-action:none}
#mg-spa .sp-say{position:absolute;right:16px;top:16px;max-width:52%;background:#fff;border:2px solid #e8b4b0;border-radius:16px;padding:6px 12px;font-size:15px;box-shadow:0 3px 10px rgba(0,0,0,.2);animation:spPop .25s;pointer-events:none}
@keyframes spPop{from{transform:scale(.6);opacity:0}}
#mg-spa .sp-tray{width:236px;background:rgba(255,248,245,.94);border:1px solid #e8b4b0;border-radius:20px;padding:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;box-shadow:0 8px 24px rgba(0,0,0,.3)}
#mg-spa .sp-tray h4{grid-column:1/-1;margin:0 0 2px;font-size:14px;color:#c0706e;text-align:center;letter-spacing:2px}
#mg-spa .tool{position:relative;height:74px;border-radius:14px;border:1px solid transparent;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px;font-size:11px;color:#8a5a58;transition:transform .12s,opacity .2s}
#mg-spa .tool img{max-width:54px;max-height:48px;object-fit:contain;pointer-events:none}
#mg-spa .tool:hover{transform:translateY(-2px)}
#mg-spa .tool.dim{opacity:.45}
#mg-spa .tool.next{border-color:#d98a86;box-shadow:0 0 0 3px rgba(217,138,134,.35);animation:spBob 1s ease-in-out infinite}
#mg-spa .tool.on{background:#fbe1dd;border-color:#c0706e;box-shadow:inset 0 0 0 2px #c0706e;animation:none}
@keyframes spBob{50%{transform:translateY(-4px)}}
#mg-spa .sp-cur{position:fixed;left:0;top:0;pointer-events:none;z-index:90;filter:drop-shadow(0 6px 6px rgba(0,0,0,.35))}
#mg-spa .sp-pop{position:absolute;inset:0;background:rgba(40,20,20,.5);display:flex;align-items:center;justify-content:center;z-index:10}
#mg-spa .sp-card{background:linear-gradient(180deg,#fffaf7,#fbe9e6);border:1px solid #e8b4b0;border-radius:20px;padding:22px 26px;max-width:min(680px,94vw);max-height:92vh;overflow:auto;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.5)}
#mg-spa .sp-pop.end{align-items:flex-end;padding-bottom:2vh;background:rgba(40,20,20,.12)}
#mg-spa .sp-pop.end .sp-card{padding:12px 22px;display:grid;grid-template-columns:auto 1fr;column-gap:16px;align-items:center;text-align:left}
#mg-spa .sp-pop.end .sp-card>img{grid-row:1/span 9;height:110px!important}
#mg-spa .sp-pop.end .sp-card h3{margin:0}#mg-spa .sp-pop.end .sp-card p{margin:2px 0}
#mg-spa .sp-pop.end .sp-card>div{justify-content:flex-start!important;margin-top:6px!important}
#mg-spa .sp-card h3{margin:4px 0 8px;color:#c0706e;font-size:22px;letter-spacing:2px}
#mg-spa .sp-card p{margin:6px 0;line-height:1.7;font-size:15px}
#mg-spa .guests{display:grid;grid-template-columns:repeat(9,1fr);gap:6px;margin:12px 0}
#mg-spa .guest{background:#fff;border:1px solid #f0d0cc;border-radius:12px;padding:4px 2px;font-size:12px;color:#7a4a48}
#mg-spa .guest img{width:100%;height:62px;object-fit:contain;object-position:50% 0}
#mg-spa .guest.on{border-color:#c0706e;box-shadow:0 0 0 2px #e8b4b0;background:#fdecea}
#mg-spa .guest.done{position:relative}
#mg-spa .guest.done::after{content:"✨";position:absolute;right:2px;top:0}
#mg-spa .chips{display:flex;gap:8px;justify-content:center;margin:10px 0}
#mg-spa .chip{background:#fff;border:1px solid #e8b4b0;color:#7a4a48;border-radius:14px;padding:5px 14px;font-size:14px}
#mg-spa .chip.on{background:#d98a86;color:#fff;font-weight:bold}
#mg-spa .stars{font-size:32px;letter-spacing:6px}
#mg-spa .stars .off{filter:grayscale(1);opacity:.3}
#mg-spa .toast{position:absolute;left:50%;top:66px;transform:translateX(-50%);background:rgba(255,250,248,.97);border:1px solid #d98a86;border-radius:12px;padding:8px 18px;z-index:12;font-size:15px;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,.25)}
@media (max-width:820px){#mg-spa .sp-main{flex-direction:column;gap:10px}#mg-spa .sp-tray{width:auto;grid-template-columns:repeat(7,1fr)}#mg-spa .sp-tray h4{display:none}#mg-spa .tool{height:60px}#mg-spa .sp-step{min-width:0}#mg-spa .guests{grid-template-columns:repeat(5,1fr)}}
`;

// ---------- state ----------
let root = null, st = null, raf = 0;
export const spaOpen = () => !!root;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const img = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const cv = (w = N, h = N) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const IMG = {};
const loadImg = async (k) => (IMG[k] ||= await img(`${A}${k}.png`));

export function openSpa() {
  if (root) return;
  let css = document.getElementById('mg-spa-css');
  if (!css) { css = el('style'); css.id = 'mg-spa-css'; document.head.append(css); }
  css.textContent = CSS;                                          // refreshed each time (picks up edits)
  root = el('div'); root.id = 'mg-spa';
  document.body.append(root);
  st = { coins: lsGet(COIN_KEY, 0), mode: 'relax', pick: 'bartender', g: null, done: lsGet('dreamship.spa.done.v1', []) };
  addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  play('bell', { vol: 0.35 });
  ['towel', 'cleanser', 'spray', 'extractor', 'pads', 'tweezers', 'clay', 'cucumber', 'sponge', 'roller', 'cream', 'glasses', 'mirror', 'towel2', 'cucumber1', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `cuc_${i}`)].forEach(loadImg);
  menu();
}
const onResize = () => layout();
function closeSpa() {
  if (!root) return;
  cancelAnimationFrame(raf);
  removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize);
  const r = root;
  setTimeout(() => { r.remove(); root = null; st = null; }, 0);
}
function onKey(e) {
  if (e.code !== 'Escape') return;
  e.stopPropagation();
  const pop = root.querySelector('.sp-pop[data-esc]');
  if (pop) { pop.remove(); if (st.g) st.g.paused = false; return; }
  if (st.g?.tool && !st.g.over) { selectTool(null); return; }
  if (st.g && !st.g.over) pauseMenu(); else closeSpa();
}
function toast(msg) { root.querySelector('.toast')?.remove(); const t = el('div', 'toast', msg); root.append(t); setTimeout(() => t.remove(), 1800); }

function topbar() {
  return `<div class="sp-top"><span class="sp-title">✿ ${T('SPA 水疗 · 面部护理', 'SPA · Facial')} ✿</span><span class="sp-sp"></span>
    <span class="sp-chip" data-hud="who" style="display:none"></span><span class="sp-chip" data-hud="time" style="display:none"></span>
    <span class="sp-chip">🪙 <b data-coins>${st.coins}</b></span>
    <button class="sp-btn sp-x" data-a="close" title="Esc">✕</button></div>`;
}

// ---------- menu ----------
function menu() {
  cancelAnimationFrame(raf);
  st.g = null;
  const best = lsGet(BEST_KEY, null);
  const relax = st.mode === 'relax';
  root.innerHTML = `<div class="sp-bg"></div>` + topbar() + `<div class="sp-pop"><div class="sp-card">
      <h3>${T('今天由你来做护理', 'You are the therapist today')}</h3>
      <p>${T('客人躺好啦。用右边托盘里的工具，一步一步把脸清理干净：<br>热敷 → 洁面 → 冲洗 → 清黑头 → 拔杂毛 → 泥膜 → 按摩 → 面霜 → 照镜子。', 'Your guest is lying down. Use the tools on the tray, one step at a time:<br>hot towel → cleanse → rinse → pores → tweeze → clay mask → massage → cream → mirror.')}</p>
      <div class="chips"><button class="chip${relax ? ' on' : ''}" data-m="relax">${T('悠闲护理', 'Relaxed')}</button><button class="chip${relax ? '' : ' on'}" data-m="rush">${T('预约营业', 'Bookings')}${best ? ` · ${'⭐'.repeat(best.stars)}` : ''}</button></div>
      <p style="font-size:13px;color:#9a6a68">${relax ? T('挑一位客人，慢慢做，没有时间限制。', 'Pick a guest and take your time — no clock.') : T('连着接待 3 位预约的客人，做得越快、越干净，星星越多。', 'Three booked guests in a row — the quicker and cleaner, the more stars.')}</p>
      ${relax ? `<div class="guests">${KEYS.map((k) => `<button class="guest${st.pick === k ? ' on' : ''}${st.done.includes(k) ? ' done' : ''}" data-k="${k}"><img src="${P}${CAST[k].por}.png">${CAST[k].n}</button>`).join('')}</div>
        <p style="font-size:14px"><b style="color:#c0706e">${CAST[st.pick].n}</b>：${CAST[st.pick].why}</p>` : ''}
      <button class="sp-btn gold" data-a="start" style="font-size:17px;padding:10px 30px;margin-top:6px">${relax ? T('开始护理', 'Begin') : T('开始营业', 'Open up')}</button>
    </div></div>`;
  root.querySelector('[data-a=close]').onclick = closeSpa;
  root.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { st.mode = b.dataset.m; menu(); });
  root.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { st.pick = b.dataset.k; play('select', { vol: 0.4 }); menu(); });
  root.querySelector('[data-a=start]').onclick = () => {
    const queue = relax ? [st.pick] : shuffle(KEYS.slice()).slice(0, 3);
    st.run = { queue, i: 0, results: [], rush: !relax };
    startGuest();
  };
  const mp = root.querySelector('.sp-pop'); mp.addEventListener('click', (e) => { if (e.target === mp) closeSpa(); });
}

// ---------- a guest ----------
async function startGuest() {
  cancelAnimationFrame(raf);
  const key = st.run.queue[st.run.i], c = CAST[key];
  const [faceI, skinI, openI] = await Promise.all([img(`${A}face_${key}.png`), img(`${A}skin_${key}.png`), img(`${A}face_${key}_open.png`)]);
  if (!root) return;
  const steps = stepsFor(c);
  const g = st.g = {
    key, c, steps, si: 0, t: 0, tool: null, paused: false, over: false, last: performance.now(),
    L: { grime: cv(), foam: cv(), marks: cv(), clay: cv(), cream: cv() }, tmp: cv(), tmp2: cv(),
    skin: null, faceA: null, skinI, faceI, openI,
    bh: [], pim: [], hairs: [], crumbs: [], cukes: [], parts: [],
    towel: 0, towelOn: false, dry: 0, rolled: 0, creamT: 0, glasses: false, finale: 0, prog: 0,
    hold: null, ptr: null, grimeStart: 1, sayT: 0, cov: {},
  };
  // pixel masks for sampling
  const sc = cv(), sx = sc.getContext('2d', { willReadFrequently: true });
  sx.drawImage(skinI, 0, 0, N, N); g.skin = sx.getImageData(0, 0, N, N).data;
  sx.clearRect(0, 0, N, N); sx.drawImage(faceI, 0, 0, N, N); g.faceA = sx.getImageData(0, 0, N, N).data;
  // coverage grid (80x80) of the face skin above the neck
  g.grid = cv(80, 80); g.gx = g.grid.getContext('2d', { willReadFrequently: true });
  g.skinCells = []; for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) { const X = x * 8 + 4, Y = y * 8 + 4; if (Y < CHIN_Y && skinAt(g, X, Y) > 200) g.skinCells.push(y * 80 + x); }
  dirty(g);
  g.grimeStart = Math.max(0.01, cov(g, 'grime'));
  buildScene();
  say(c.why, 3.2);
  g.last = performance.now();
  raf = requestAnimationFrame(loop);
}
const skinAt = (g, x, y) => { x |= 0; y |= 0; return x < 0 || y < 0 || x >= N || y >= N ? 0 : g.skin[(y * N + x) * 4 + 3]; };
const faceAt = (g, x, y) => { x |= 0; y |= 0; return x < 0 || y < 0 || x >= N || y >= N ? 0 : g.faceA[(y * N + x) * 4 + 3]; };
function spot(g, x0, x1, y0, y1, ok, tries = 60) {
  for (let i = 0; i < tries; i++) { const x = rnd(x0, x1), y = rnd(y0, y1); if (ok(x, y)) return [x, y]; }
  return null;
}
const nearEye = (x, y) => EYES.some(([ex, ey]) => Math.hypot((x - ex) * 0.8, y - ey) < 34);
// the mess: grime blobs, blackheads, spots, stray hairs, crumbs
function dirty(g) {
  const c = g.c, x = g.L.grime.getContext('2d');
  const onSkin = (X, Y) => skinAt(g, X, Y) > 230 && !nearEye(X, Y);
  for (let i = 0; i < 26; i++) {
    const p = spot(g, 170, 470, 150, CHIN_Y, onSkin); if (!p) continue;
    const r = rnd(26, 58), col = c.grime[i % c.grime.length], a = c.grime[0][0] > 200 ? rnd(0.45, 0.7) : rnd(0.28, 0.42);
    const gr = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    x.fillStyle = gr; x.beginPath(); x.arc(p[0], p[1], r, 0, 7); x.fill();
  }
  // flaky / salty skin: little light specks
  if (c.grime[0][0] > 160) for (let i = 0; i < 90; i++) { const p = spot(g, 180, 460, 160, CHIN_Y, onSkin); if (p) { x.fillStyle = `rgba(255,252,245,${rnd(0.5, 0.9)})`; x.beginPath(); x.ellipse(p[0], p[1], rnd(1.5, 3.5), rnd(1, 2.2), rnd(0, 3), 0, 7); x.fill(); } }
  if (c.ink) { x.strokeStyle = 'rgba(40,60,130,.75)'; x.lineCap = 'round'; x.lineWidth = 9; x.beginPath(); x.moveTo(372, 362); x.quadraticCurveTo(402, 350, 425, 378); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(380, 382); x.lineTo(410, 392); x.stroke(); }
  if (c.sauce) for (const [sx, sy, r] of [[230, 380, 13], [395, 420, 9], [300, 215, 8]]) { x.fillStyle = 'rgba(200,40,30,.8)'; x.beginPath(); x.ellipse(sx, sy, r, r * 0.8, 0.4, 0, 7); x.fill(); }
  if (c.smudge) for (const [ex, ey] of EYES) { const gr = x.createRadialGradient(ex, ey + 22, 2, ex, ey + 22, 34); gr.addColorStop(0, 'rgba(40,35,50,.55)'); gr.addColorStop(1, 'rgba(40,35,50,0)'); x.fillStyle = gr; x.beginPath(); x.ellipse(ex, ey + 22, 36, 20, 0, 0, 7); x.fill(); }
  for (let i = 0; i < c.bh; i++) {
    const p = i < c.bh * 0.6 ? spot(g, 288, 352, 320, 390, onSkin) : spot(g, 260, 380, 180, 230, onSkin) || spot(g, 285, 355, 430, 465, onSkin);
    if (p && !g.bh.some((b) => Math.hypot(b.x - p[0], b.y - p[1]) < 14)) g.bh.push({ x: p[0], y: p[1], r: rnd(2.6, 3.8), done: 0 });
  }
  const areas = [[255, 385, 175, 225], [205, 255, 340, 400], [385, 435, 340, 400], [290, 350, 432, 466]];
  for (let i = 0; i < c.pim; i++) {
    const p = spot(g, ...areas[(i + (c.ink ? 1 : 0)) % areas.length], onSkin);
    if (p) g.pim.push({ x: p[0], y: p[1], hold: 0, done: 0 });
  }
  for (let i = 0; i < c.hairs; i++) {
    const side = i % 2 ? 1 : -1, bx = 320 + side * rnd(55, 95), by = rnd(236, 262) - (i > 1 ? rnd(40, 60) : 0);
    g.hairs.push({ x: bx, y: by, a: -Math.PI / 2 + side * rnd(0.3, 0.9) + rnd(-0.2, 0.2), len: rnd(13, 20), col: c.hair, grab: null, done: 0 });
  }
  for (let i = 0; c.crumbs && i < c.crumbs; i++) {
    const p = spot(g, 270, 370, 425, 485, (X, Y) => faceAt(g, X, Y) > 240, 120);   // in the beard (it counts as skin in his mask)
    if (p) g.crumbs.push({ x: p[0], y: p[1], r: rnd(4, 7), rot: rnd(0, 3), done: 0 });
  }
}
// fraction of face skin covered by a layer (alpha > 40)
function cov(g, k) {
  g.gx.clearRect(0, 0, 80, 80); g.gx.drawImage(g.L[k], 0, 0, 80, 80);
  const d = g.gx.getImageData(0, 0, 80, 80).data; let n = 0;
  for (const i of g.skinCells) if (d[i * 4 + 3] > 40) n++;
  return n / Math.max(1, g.skinCells.length);
}

function buildScene() {
  const g = st.g;
  root.innerHTML = `<div class="sp-bg"></div>` + topbar() + `<div class="sp-main">
      <div class="sp-col"><div class="sp-step"></div><div class="sp-face"><img class="face" src="${A}face_${g.key}.png">${g.openI ? `<img class="face open" src="${A}face_${g.key}_open.png">` : ''}<canvas width="${N}" height="${N}"></canvas></div></div>
      <div class="sp-tray"><h4>${T('护理托盘', 'Tool tray')}</h4>${Object.keys(TOOLS).filter((k) => k !== 'glasses' || g.c.glasses)
        .map((k) => `<button class="tool" data-t="${k}"><img src="${A}${k}.png">${TOOLS[k].n}</button>`).join('')}</div>
    </div><img class="sp-cur" style="display:none">`;
  root.querySelector('[data-a=close]').onclick = () => (st.g && !st.g.over ? pauseMenu() : closeSpa());
  const who = root.querySelector('[data-hud=who]'); who.style.display = ''; who.innerHTML = `💆 <b>${g.c.n}</b>${st.run.rush ? ` · ${st.run.i + 1}/${st.run.queue.length}` : ''}`;
  if (st.run.rush) root.querySelector('[data-hud=time]').style.display = '';
  root.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => selectTool(g.tool === b.dataset.t ? null : b.dataset.t));
  g.face = root.querySelector('.sp-face'); g.cvs = g.face.querySelector('canvas'); g.ctx = g.cvs.getContext('2d');
  g.cur = root.querySelector('.sp-cur');
  wirePointer();
  layout();
  stepUI();
}
function layout() {
  const g = st?.g; if (!g?.face) return;
  const narrow = innerWidth <= 820;
  const S = Math.max(260, Math.min(innerHeight - 54 - (narrow ? 230 : 90), innerWidth - (narrow ? 28 : 300)));
  g.face.style.width = g.face.style.height = S + 'px';
}
function selectTool(k) {
  const g = st.g; if (!g || g.over) return;
  const cur = g.steps[g.si];
  if (k && cur && k !== cur.k) { toast(T(`现在先做「${cur.n}」，用${TOOLS[cur.k].n}`, `First: “${cur.n}” — use the ${TOOLS[cur.k].n}`)); play('wrong', { vol: 0.25 }); return; }
  g.tool = k; g.hold = null;
  root.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === k));
  if (k) { play('select', { vol: 0.4 }); g.cur.src = `${A}${k}.png`; } else g.cur.style.display = 'none';
  g.cvs.style.cursor = k ? 'none' : 'default';
}
function stepUI() {
  const g = st.g, s = g.steps[g.si], box = root.querySelector('.sp-step'); if (!box) return;
  if (!s) { box.innerHTML = `✨ <b>${T('护理完成', 'All done')}</b>`; return; }
  let tip = s.tip;
  if (s.k === 'tweezers' && g.crumbs.length) tip += T('；再把胡子里的面包屑夹出来', '; then pick the crumbs out of the beard');
  if (s.k === 'cucumber' && eyesCovered(g) === 2) tip = T('闭目养神中……等泥膜变干', 'Resting… wait for the mask to dry');
  box.innerHTML = `${T('第', 'Step ')}${g.si + 1}/${g.steps.length}${T(' 步', '')} · <b>${s.n}</b> — ${tip}<div class="pb"><i style="width:${Math.round(g.prog * 100)}%"></i></div>`;
  g.pbI = box.querySelector('.pb i');
  root.querySelectorAll('[data-t]').forEach((b) => { b.classList.toggle('next', b.dataset.t === s.k && g.tool !== s.k); b.classList.toggle('dim', b.dataset.t !== s.k); });
}
function say(text, dur = 1.8) {
  const g = st.g; if (!g?.face) return;
  g.face.querySelector('.sp-say')?.remove();
  const b = el('div', 'sp-say', text); g.face.append(b);
  clearTimeout(g.sayTo); g.sayTo = setTimeout(() => b.remove(), dur * 1000);
}
function chat(k, p = 0.25) { const g = st.g; if (g.sayT > 0 || Math.random() > p) return; g.sayT = 4; const a = SAY[k]; say(a[Math.floor(Math.random() * a.length)]); }

// ---------- pointer ----------
function wirePointer() {
  const g = st.g, c = g.cvs;
  const toF = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N]; };
  const moveCur = (e) => {
    if (!g.tool) return;
    const t = TOOLS[g.tool], im = IMG[g.tool], r = c.getBoundingClientRect();
    const w = (g.tool === 'glasses' ? 300 : g.tool === 'cucumber' ? 120 : 150) * r.width / N * (t.brush ? 0.8 : 1);
    const h = im ? w * im.height / im.width : w;
    const [hx, hy] = t.hot || [0.15, 0.1];        // brushes: the tool sits below-right of the brush circle
    const ox = t.brush ? -t.brush * r.width / N * 0.3 : -hx * w, oy = t.brush ? -t.brush * r.width / N * 0.3 : -hy * h;
    Object.assign(g.cur.style, { display: '', width: w + 'px', transform: `translate(${e.clientX + ox}px,${e.clientY + oy}px)` });
  };
  c.addEventListener('pointerenter', moveCur);
  c.addEventListener('pointerleave', () => { if (!g.ptr) g.cur.style.display = 'none'; g.over_ = false; });
  c.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || g.paused || g.over) return;
    if (!g.tool) { const s = g.steps[g.si]; if (s) toast(T(`先在托盘里拿起「${TOOLS[s.k].n}」`, `Pick up the ${TOOLS[s.k].n} from the tray first`)); return; }
    try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const [x, y] = toF(e); g.ptr = { x, y, px: x, py: y, down: true }; g.hover = [x, y];
    down(x, y); moveCur(e);
  });
  c.addEventListener('pointermove', (e) => {
    moveCur(e);
    const [x, y] = toF(e); g.hover = [x, y];
    if (!g.ptr || g.paused || g.over) return;
    g.ptr.px = g.ptr.x; g.ptr.py = g.ptr.y; g.ptr.x = x; g.ptr.y = y;
    drag(g.ptr.px, g.ptr.py, x, y);
  });
  const end = () => { if (!g.ptr) return; up(); g.ptr = null; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}
const eyesCovered = (g) => EYES.filter(([ex, ey]) => g.cukes.some((c) => Math.hypot(c.x - ex, c.y - ey) < 40)).length;
const BR = (k) => TOOLS[k]?.brush || 30;
function dabs(x0, y0, x1, y1, r, fn) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / (r * 0.35)));
  for (let i = 1; i <= n; i++) fn(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
}
function erase(layer, x, y, r, s = 1) {
  const c = st.g.L[layer].getContext('2d');
  c.save(); c.globalCompositeOperation = 'destination-out';
  const gr = c.createRadialGradient(x, y, r * 0.3, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${s})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
}
function foamDab(x, y, r) {
  const c = st.g.L.foam.getContext('2d');
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x, y, r * 0.8, 0, 7); c.fill();
  for (let i = 0; i < 4; i++) {
    const a = rnd(0, 7), d = rnd(0, r * 0.8), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d, br = rnd(3, r * 0.32);
    c.fillStyle = 'rgba(255,255,255,.9)'; c.strokeStyle = 'rgba(190,205,225,.9)'; c.lineWidth = 1.4;
    c.beginPath(); c.arc(bx, by, br, 0, 7); c.fill(); c.stroke();
    c.fillStyle = 'rgba(210,235,255,.9)'; c.beginPath(); c.arc(bx - br * 0.35, by - br * 0.35, br * 0.25, 0, 7); c.fill();
  }
}
function paintDab(layer, x, y, r, col) {
  const c = st.g.L[layer].getContext('2d');
  const gr = c.createRadialGradient(x, y, r * 0.45, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
const part = (o) => st.g.parts.push({ life: 1, vx: 0, vy: 0, ...o });

function down(x, y) {
  const g = st.g, k = g.tool;
  if (k === 'towel') { g.towelOn = true; play('cloth', { vol: 0.5 }); chat('towel', 0.6); return; }
  if (k === 'extractor') {
    const b = g.bh.find((b) => !b.done && Math.hypot(b.x - x, b.y - y) < 20);
    if (b) { b.done = 1; popFx(b.x, b.y, '#3a2a20', 0.6); mark(b.x, b.y, 7, 0.28); play('click', { vol: 0.5 }); chat('pop', 0.15); return; }
    const p = g.pim.find((p) => !p.done && Math.hypot(p.x - x, p.y - y) < 24);
    if (p) { g.hold = p; return; }
    return;
  }
  if (k === 'tweezers') {
    const h = g.hairs.find((h) => !h.done && distSeg(x, y, h) < 16);
    if (h) { h.grab = [x, y]; g.hold = h; play('metalClick', { vol: 0.3 }); return; }
    const cr = g.crumbs.find((c) => !c.done && Math.hypot(c.x - x, c.y - y) < 18);
    if (cr) { cr.done = 1; part({ kind: 'crumb', x: cr.x, y: cr.y, vx: rnd(-60, 60), vy: -160, r: cr.r, decay: 1.2 }); play('tin', { vol: 0.25 }); }
    return;
  }
  if (k === 'cucumber') {
    // every tap lays one more slice wherever you tap on the face; both eyes must end up covered
    if (faceAt(g, x, y) < 200 || g.cukes.length >= 40) return;
    const before = eyesCovered(g);
    g.cukes.push({ x, y, rot: rnd(0, 6.28), s: rnd(0.92, 1.08), v: 1 + Math.floor(Math.random() * 9) });
    play('drop', { vol: 0.4 });
    if (before < 2 && eyesCovered(g) === 2) { say(T('嗯～冰冰凉凉', 'Mm~ nice and cool')); stepUI(); }
    return;
  }
  if (k === 'glasses') { if (Math.hypot(x - 320, y - 298) < 130) { g.glasses = true; play('glass', { vol: 0.4 }); } else toast(T('戴到眼睛的位置', 'Put them over the eyes')); return; }
  if (k === 'mirror') { finale(); return; }
  drag(x, y, x, y);
}
function drag(x0, y0, x1, y1) {
  const g = st.g, k = g.tool, r = BR(k);
  if (!k) return;
  if (k === 'cleanser') { dabs(x0, y0, x1, y1, r, (x, y) => { if (skinAt(g, x, y) > 60) foamDab(x, y, r); }); play('cloth', { vol: 0.18, gap: 260 }); chat('cleanser', 0.01); }
  else if (k === 'spray') {
    dabs(x0, y0, x1, y1, r, (x, y) => { erase('foam', x, y, r); erase('grime', x, y, r, 0.7); });
    for (let i = 0; i < 2; i++) part({ kind: 'drop', x: x1 + rnd(-r, r), y: y1 + rnd(-r, r), vy: rnd(60, 140), decay: rnd(1, 1.6) });
    chat('spray', 0.01);
  } else if (k === 'pads') { dabs(x0, y0, x1, y1, r, (x, y) => { erase('marks', x, y, r); erase('grime', x, y, r * 0.8, 0.5); }); play('cloth', { vol: 0.12, gap: 300 }); }
  else if (k === 'clay') { dabs(x0, y0, x1, y1, r, (x, y) => { if (skinAt(g, x, y) > 60) paintDab('clay', x, y, r, 'rgba(146,186,140,.95)'); }); play('cloth', { vol: 0.12, gap: 320 }); chat('clay', 0.008); }
  else if (k === 'sponge') {
    if (g.dry < 1) { if (!g.wetWarn) { g.wetWarn = 1; toast(T('泥膜还没干，再等一会儿', 'The mask is not dry yet')); } return; }
    dabs(x0, y0, x1, y1, r, (x, y) => erase('clay', x, y, r)); play('scratch', { vol: 0.15, gap: 300 });
  } else if (k === 'roller') {
    const d = Math.hypot(x1 - x0, y1 - y0); if (skinAt(g, x1, y1) > 60) g.rolled += d;
    if (d > 2) part({ kind: 'glow', x: x1, y: y1, decay: 1.5 }); play('scratch', { vol: 0.08, gap: 420 }); chat('roller', 0.006);
  } else if (k === 'cream') { dabs(x0, y0, x1, y1, r, (x, y) => { if (skinAt(g, x, y) > 60) paintDab('cream', x, y, r, 'rgba(255,250,242,.75)'); }); chat('cream', 0.006); }
  else if (k === 'tweezers' && g.hold?.grab) g.hold.grab = [x1, y1];
}
function up() {
  const g = st.g;
  g.towelOn = false;
  if (g.hold && g.tool === 'tweezers') {
    const h = g.hold;
    if (h.grab && Math.hypot(h.grab[0] - h.x, h.grab[1] - h.y) > 34) pluck(h); else h.grab = null;
  }
  if (g.hold && g.tool === 'extractor') g.hold.hold = 0;
  g.hold = null;
}
function pluck(h) {
  h.done = 1; h.grab = null;
  part({ kind: 'hair', x: h.x, y: h.y, a: h.a, len: h.len, col: h.col, vy: -120, vx: rnd(-40, 40), decay: 1.4 });
  play('pin', { vol: 0.3 }); chat('pluck', 0.4);
}
function distSeg(x, y, h) {
  const ex = h.x + Math.cos(h.a) * h.len, ey = h.y + Math.sin(h.a) * h.len;
  const dx = ex - h.x, dy = ey - h.y, t = Math.max(0, Math.min(1, ((x - h.x) * dx + (y - h.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (h.x + dx * t), y - (h.y + dy * t));
}
function mark(x, y, r, a) { paintDab('marks', x, y, r, `rgba(225,90,90,${a})`); }
function popFx(x, y, col, n = 1) { for (let i = 0; i < 6 * n; i++) part({ kind: 'dot', x, y, vx: rnd(-90, 90), vy: rnd(-120, 10), col, r: rnd(1.2, 2.6), decay: rnd(1.6, 2.6) }); }

// ---------- loop ----------
function loop(now) {
  const g = st?.g; if (!g || !root) return;
  const dt = Math.min(0.05, (now - g.last) / 1000); g.last = now;
  if (!g.paused) tick(dt);
  draw();
  raf = requestAnimationFrame(loop);
}
function tick(dt) {
  const g = st.g; if (g.over && !g.finale) return;
  if (!g.over) g.t += dt;
  g.sayT -= dt;
  if (g.towelOn) { g.towel = Math.min(1, g.towel + dt / 2.2); if (Math.random() < dt * 10) part({ kind: 'steam', x: rnd(220, 420), y: rnd(250, 380), vy: -rnd(25, 45), decay: 0.7 }); }
  if (g.hold && g.tool === 'extractor' && g.hold.hold != null) {
    const p = g.hold; p.hold += dt;
    if (p.hold > 0.55) { p.done = 1; g.hold = null; popFx(p.x, p.y, '#fff8e8', 1.2); mark(p.x, p.y, 13, 0.55); play('click', { vol: 0.6 }); chat('pop', 0.6); }
  }
  // clay dries once the face is covered
  if (g.maskDone && g.dry < 1) { g.dry = Math.min(1, g.dry + dt / 6); if (g.dry >= 1) { say(T('泥膜干了，脸绷得紧紧的', 'The mask is dry — so tight!')); stepUI(); } }
  if (g.creamDone) g.creamT = Math.min(1, g.creamT + dt / 2.2);
  for (const p of g.parts) { p.life -= dt * (p.decay || 1); p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'crumb' || p.kind === 'hair' || p.kind === 'dot') p.vy += 420 * dt; }
  g.parts = g.parts.filter((p) => p.life > 0);
  if (g.finale) { g.finale += dt; if (Math.random() < dt * 14) part({ kind: 'spark', x: rnd(180, 460), y: rnd(150, 470), decay: 1.1, r: rnd(5, 11) }); }
  // step progress (coverage is sampled a few times a second)
  g.covT = (g.covT || 0) - dt;
  if (g.covT <= 0 && !g.over) { g.covT = 0.2; checkStep(); }
  const tEl = root.querySelector('[data-hud=time]'); if (tEl && st.run.rush) { const s = Math.floor(g.t); if (tEl.__s !== s) { tEl.__s = s; tEl.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } }
}
function checkStep() {
  const g = st.g, s = g.steps[g.si]; if (!s) return;
  let p = 0;
  switch (s.k) {
    case 'towel': p = g.towel; break;
    case 'cleanser': p = cov(g, 'foam') / 0.7; break;
    case 'spray': { const f = cov(g, 'foam'), gr = cov(g, 'grime') / g.grimeStart; p = Math.min(1 - f / 0.6, 1 - gr) / 0.92; break; }
    case 'extractor': { const all = g.bh.length + g.pim.length; p = all ? (g.bh.filter((b) => b.done).length + g.pim.filter((q) => q.done).length) / all : 1; break; }
    case 'pads': { const m = cov(g, 'marks'); g.marksStart ||= Math.max(m, 0.001); p = m < 0.004 ? 1 : 1 - m / g.marksStart; break; }
    case 'tweezers': { const all = g.hairs.length + g.crumbs.length; p = all ? (g.hairs.filter((h) => h.done).length + g.crumbs.filter((c) => c.done).length) / all : 1; break; }
    case 'clay': p = cov(g, 'clay') / 0.78; if (p >= 1) g.maskDone = true; break;
    case 'cucumber': { const e = eyesCovered(g); p = e < 2 ? e * 0.25 : 0.5 + g.dry * 0.5; } if (!g.maskDone) g.maskDone = true; break;
    case 'sponge': g.clayStart ||= Math.max(0.01, cov(g, 'clay')); p = (1 - cov(g, 'clay') / g.clayStart) / 0.92; break;
    case 'roller': p = g.rolled / 2600; break;
    case 'cream': p = cov(g, 'cream') / 0.6; if (p >= 1) g.creamDone = true; p = g.creamDone ? 0.7 + g.creamT * 0.3 : p * 0.7; break;
    case 'glasses': p = g.glasses ? 1 : 0; break;
    case 'mirror': p = g.finale ? 1 : 0; break;
  }
  g.prog = Math.max(0, Math.min(1, p));
  if (g.pbI) g.pbI.style.width = Math.round(g.prog * 100) + '%';
  if (g.prog >= 1 && s.k !== 'mirror') nextStep();
}
function nextStep() {
  const g = st.g, s = g.steps[g.si];
  if (s.k === 'spray') { g.L.foam.getContext('2d').clearRect(0, 0, N, N); g.L.grime.getContext('2d').clearRect(0, 0, N, N); }
  if (s.k === 'sponge') { g.L.clay.getContext('2d').clearRect(0, 0, N, N); g.cukes = []; }
  if (s.k === 'cucumber') { /* the slices come off when the sponge step starts */ }
  if (s.k === 'pads') g.L.marks.getContext('2d').clearRect(0, 0, N, N);
  if (s.k === 'towel') { g.towelOn = false; g.L.grime.getContext('2d').globalAlpha = 1; }
  g.si++; g.prog = 0; g.hold = null;
  play('bell', { vol: 0.3 });
  for (let i = 0; i < 8; i++) part({ kind: 'spark', x: rnd(200, 440), y: rnd(170, 440), decay: 1.4, r: rnd(5, 10) });
  const n = g.steps[g.si];
  if (n?.k === 'sponge') g.cukes = [];
  if (n?.k === 'pads' && !g.pim.length && !g.bh.length) { g.si++; }
  selectTool(null);
  stepUI();
}

// ---------- drawing ----------
function draw() {
  const g = st.g, x = g.ctx; if (!x) return;
  x.clearRect(0, 0, N, N);
  // skin layer: spots under the grime, then grime / marks / clay / foam / cream, clipped to skin
  const t = g.tmp.getContext('2d');
  t.clearRect(0, 0, N, N);
  for (const b of g.bh) if (!b.done) { t.fillStyle = 'rgba(40,28,20,.85)'; t.beginPath(); t.arc(b.x, b.y, b.r, 0, 7); t.fill(); t.fillStyle = 'rgba(120,90,70,.35)'; t.beginPath(); t.arc(b.x, b.y, b.r * 1.9, 0, 7); t.fill(); }
  for (const p of g.pim) if (!p.done) {
    const sq = 1 + (p.hold || 0) * 0.5, gr = t.createRadialGradient(p.x, p.y, 1, p.x, p.y, 13 * sq);
    gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.28, 'rgba(250,200,180,1)'); gr.addColorStop(0.6, 'rgba(225,110,100,.85)'); gr.addColorStop(1, 'rgba(225,110,100,0)');
    t.fillStyle = gr; t.beginPath(); t.arc(p.x, p.y, 13 * sq, 0, 7); t.fill();
  }
  t.drawImage(g.L.grime, 0, 0);
  t.drawImage(g.L.marks, 0, 0);
  if (g.L.clay) {
    const t2 = g.tmp2.getContext('2d'); t2.clearRect(0, 0, N, N); t2.drawImage(g.L.clay, 0, 0);
    if (g.dry > 0) { t2.globalCompositeOperation = 'source-atop'; t2.fillStyle = `rgba(214,226,200,${g.dry * 0.75})`; t2.fillRect(0, 0, N, N); t2.globalCompositeOperation = 'source-over'; }
    t.drawImage(g.tmp2, 0, 0);
  }
  t.drawImage(g.L.foam, 0, 0);
  if (!g.creamDone || g.creamT < 1) { t.globalAlpha = 1 - g.creamT; t.drawImage(g.L.cream, 0, 0); t.globalAlpha = 1; }
  t.globalCompositeOperation = 'destination-in'; t.drawImage(g.skinI, 0, 0, N, N); t.globalCompositeOperation = 'source-over';
  x.drawImage(g.tmp, 0, 0);
  // stray hairs, crumbs
  x.lineCap = 'round';
  for (const h of g.hairs) if (!h.done) {
    const ex = h.x + Math.cos(h.a) * h.len, ey = h.y + Math.sin(h.a) * h.len;
    x.strokeStyle = h.col; x.lineWidth = 2.2; x.beginPath(); x.moveTo(h.x, h.y);
    if (h.grab) x.quadraticCurveTo((h.x + h.grab[0]) / 2, (h.y + h.grab[1]) / 2 - 6, h.grab[0], h.grab[1]); else x.quadraticCurveTo((h.x + ex) / 2 + 3, (h.y + ey) / 2, ex, ey);
    x.stroke();
  }
  for (const c of g.crumbs) if (!c.done) crumb(x, c.x, c.y, c.r, c.rot);
  // cucumbers, glasses, towel
  for (const c of g.cukes) {               // one of nine top-down slices (cuc_1..9, cut by cut_spa.py)
    const cu = IMG[`cuc_${c.v}`] || IMG.cucumber1; if (!cu) continue;
    const w = 84 * c.s, h = w * cu.height / cu.width;
    x.save(); x.translate(c.x, c.y); x.rotate(c.rot); x.drawImage(cu, -w / 2, -h / 2, w, h); x.restore();
  }
  if (g.glasses && IMG.glasses) { const w = 300, im = IMG.glasses; x.drawImage(im, 320 - w / 2, 298 - w * im.height / im.width / 2, w, w * im.height / im.width); }
  if (g.finale && IMG.mirror) {             // the hand mirror held up in front of them
    const im = IMG.mirror, w = 170, h = w * im.height / im.width, k = Math.min(1, g.finale * 3);
    x.save(); x.globalAlpha = k; x.translate(500, 470 + (1 - k) * 60); x.rotate(-0.35); x.drawImage(im, -w / 2, -h / 2, w, h); x.restore();
  }
  if (g.towelOn && IMG.towel2) { const im = IMG.towel2, w = 400; x.globalAlpha = 0.96; x.drawImage(im, 320 - w / 2, 320 - w * im.height / im.width / 2, w, w * im.height / im.width); x.globalAlpha = 1; }
  // hover hint for point tools
  if (g.hover && (g.tool === 'extractor' || g.tool === 'tweezers')) {
    const [hx, hy] = g.hover;
    const tgt = g.tool === 'extractor' ? [...g.bh, ...g.pim].find((b) => !b.done && Math.hypot(b.x - hx, b.y - hy) < 24) : (g.hairs.find((h) => !h.done && distSeg(hx, hy, h) < 16) || g.crumbs.find((c) => !c.done && Math.hypot(c.x - hx, c.y - hy) < 18));
    if (tgt) { x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.setLineDash([4, 4]); x.beginPath(); x.arc(tgt.x, tgt.y, 18, 0, 7); x.stroke(); x.setLineDash([]); }
  }
  if (g.hold?.hold != null && g.hold.hold > 0) { x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(g.hold.x, g.hold.y, 24, -Math.PI / 2, -Math.PI / 2 + g.hold.hold / 0.55 * Math.PI * 2); x.stroke(); }
  // brush ring
  if (g.hover && g.tool && TOOLS[g.tool].brush) { x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.5; x.beginPath(); x.arc(g.hover[0], g.hover[1], BR(g.tool), 0, 7); x.stroke(); }
  // particles
  for (const p of g.parts) {
    x.globalAlpha = Math.max(0, Math.min(1, p.life));
    if (p.kind === 'drop') { x.fillStyle = 'rgba(150,200,240,.9)'; x.beginPath(); x.ellipse(p.x, p.y, 2.5, 4, 0, 0, 7); x.fill(); }
    else if (p.kind === 'steam') { const r = 26 + (1 - p.life) * 30; const gr = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); }
    else if (p.kind === 'dot') { x.fillStyle = p.col; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
    else if (p.kind === 'crumb') crumb(x, p.x, p.y, p.r, p.life * 6);
    else if (p.kind === 'hair') { x.strokeStyle = p.col; x.lineWidth = 2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x + Math.cos(p.a) * p.len, p.y + Math.sin(p.a) * p.len); x.stroke(); }
    else if (p.kind === 'glow') { const gr = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 22); gr.addColorStop(0, 'rgba(255,230,230,.45)'); gr.addColorStop(1, 'rgba(255,230,230,0)'); x.fillStyle = gr; x.beginPath(); x.arc(p.x, p.y, 22, 0, 7); x.fill(); }
    else if (p.kind === 'spark') star(x, p.x, p.y, p.r * (0.6 + p.life * 0.4));
  }
  x.globalAlpha = 1;
}
function crumb(x, cx, cy, r, rot) {
  x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = '#d6a35a'; x.strokeStyle = '#a8742e'; x.lineWidth = 1;
  x.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, rr = r * (i % 2 ? 0.75 : 1); x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); x.stroke(); x.restore();
}
function star(x, cx, cy, r) {
  x.fillStyle = '#fff6d8'; x.beginPath();
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = i % 2 ? r * 0.28 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fill();
}

// ---------- the end of one guest ----------
function finale() {
  const g = st.g; if (g.over) return;
  selectTool(null);
  g.over = true; g.finale = 0.001; g.prog = 1; g.cukes = [];
  g.face.classList.add('glow');
  setTimeout(() => g.face.classList.add('awake'), 350);      // they open their eyes to look in the mirror
  play('spinWin', { vol: 0.45 });
  say(g.c.end, 4);
  if (!st.done.includes(g.key)) { st.done.push(g.key); lsSet('dreamship.spa.done.v1', st.done); }
  const stars = !st.run.rush ? 3 : g.t < 150 ? 3 : g.t < 220 ? 2 : 1;
  st.run.results.push({ key: g.key, t: g.t, stars });
  setTimeout(() => { if (st?.g === g) result(); }, 3600);
}
function result() {
  const g = st.g, run = st.run, last = run.i >= run.queue.length - 1;
  const coins = last ? (run.rush ? run.results.reduce((s, r) => s + r.stars * 6, 0) : 8) : 0;
  let stars = 0, rec = false;
  if (last) {
    st.coins += coins; lsSet(COIN_KEY, st.coins);
    const cEl = root.querySelector('[data-coins]'); if (cEl) cEl.textContent = st.coins;
    if (run.rush) {
      stars = Math.round(run.results.reduce((s, r) => s + r.stars, 0) / run.results.length);
      const total = run.results.reduce((s, r) => s + r.t, 0), best = lsGet(BEST_KEY, null);
      rec = !best || total < best.t; if (rec) lsSet(BEST_KEY, { t: Math.round(total), stars });
    }
  }
  const pop = el('div', 'sp-pop end'); pop.dataset.esc = '1';   // low on the screen: the smiling face stays visible
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  pop.innerHTML = `<div class="sp-card"><img src="${P}${g.c.por}.png" style="height:140px">
    <h3>${T(`${g.c.n}焕然一新！`, `${g.c.n} is glowing!`)}</h3><p>“${g.c.end}”</p>
    ${run.rush ? `<p>${T('用时', 'Time')} ${fmt(g.t)} · ${'⭐'.repeat(run.results.at(-1).stars)}</p>` : ''}
    ${last && run.rush ? `<p style="font-size:18px">${T('今天的预约全部完成', 'All bookings done')}</p><div class="stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('')}</div>${rec ? `<p style="color:#5aa060">${T('新纪录！', 'New best!')}</p>` : ''}` : ''}
    ${last ? `<p>${T('获得', 'Earned')} <b style="color:#c0706e">🪙 ${coins}</b></p>` : ''}
    <div style="display:flex;gap:10px;justify-content:center;margin-top:12px">${last
      ? `<button class="sp-btn gold" data-a="again">${run.rush ? T('再接一轮', 'Another round') : T('换一位客人', 'Next guest')}</button><button class="sp-btn" data-a="menu">${T('返回', 'Back')}</button>`
      : `<button class="sp-btn gold" data-a="next">${T('请下一位客人', 'Next guest please')}（${run.i + 2}/${run.queue.length}）</button>`}</div></div>`;
  root.append(pop);
  const q = (a) => pop.querySelector(`[data-a=${a}]`);
  if (q('next')) q('next').onclick = () => { pop.remove(); run.i++; startGuest(); };
  if (q('again')) q('again').onclick = () => {
    pop.remove();
    if (run.rush) { st.run = { queue: shuffle(KEYS.slice()).slice(0, 3), i: 0, results: [], rush: true }; startGuest(); }
    else { const i = KEYS.indexOf(g.key); st.pick = KEYS[(i + 1) % KEYS.length]; menu(); }
  };
  if (q('menu')) q('menu').onclick = () => { pop.remove(); menu(); };
}
function pauseMenu() {
  const g = st.g; if (!g || root.querySelector('.sp-pop')) return;
  g.paused = true;
  const pop = el('div', 'sp-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="sp-card"><h3>${T('暂停', 'Paused')}</h3><p>${g.c.n} · ${T('第', 'step ')}${g.si + 1}/${g.steps.length}${T(' 步', '')}</p>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:12px"><button class="sp-btn gold" data-a="go">${T('继续', 'Resume')}</button><button class="sp-btn" data-a="menu">${T('换客人', 'Change guest')}</button><button class="sp-btn" data-a="quit">${T('离开', 'Leave')}</button></div></div>`;
  root.append(pop);
  const resume = () => { pop.remove(); g.paused = false; g.last = performance.now(); };
  pop.querySelector('[data-a=go]').onclick = resume;
  pop.querySelector('[data-a=menu]').onclick = () => { pop.remove(); menu(); };
  pop.querySelector('[data-a=quit]').onclick = closeSpa;
  pop.addEventListener('click', (e) => { if (e.target === pop) resume(); });
}

// for tests
export const _spa = { get st() { return st; }, CAST, STEPS, EYES, tick, down, drag, up, selectTool, checkStep, cov };
