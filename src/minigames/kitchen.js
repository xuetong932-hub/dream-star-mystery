// 海景厨房 · 下厨小游戏 (free-explore mode only; opened at Marco's counter).
// Four dishes, each built up layer by layer: 吐司 (toast it, spread, top,
// drizzle), 松饼 (pour, flip, stack, syrup), 蛋糕 (sponges, frosting, piping,
// decorations, a plaque), 寿司 (press rice, top it, roll maki).
// Two modes like the bar: 自由创作 (make it pretty, keep it in an album) and
// 接单营业 (guests order a dish; scored per dish). The order mode runs night by
// night (7 nights, each busier: more guests, less patience, bigger orders; hit
// the night's takings goal to unlock the next) with a shop of upgrades bought
// from the shared wallet, and a combo bonus for back-to-back good plates. Sprites come from
// assets/minigame/; plates, frosting, pancakes, sauces and meters are drawn
// in SVG/canvas. Coins are shared with the bar.
import { T } from '../i18n.js';
import { play } from '../sfx.js';
import * as KS from './kitchen_sfx.js';   // synthesised cooking foley

const A = 'assets/minigame/';
const COIN_KEY = 'dreamship.bar.coins.v1';                 // one wallet for the whole ship
const ALBUM_KEY = 'dreamship.kitchen.album.v1', BEST_KEY = 'dreamship.kitchen.best.v1', DISH_KEY = 'dreamship.kitchen.dishes.v1';
const NIGHT_KEY = 'dreamship.kitchen.night.v1', NBEST_KEY = 'dreamship.kitchen.nightbest.v1', UPG_KEY = 'dreamship.kitchen.upgrades.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const pickN = (a, n) => a.slice().sort(() => Math.random() - 0.5).slice(0, n);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------- ingredients ----------
const EGG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 90"><defs><radialGradient id="y" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffe27a"/><stop offset=".6" stop-color="#ffb21c"/><stop offset="1" stop-color="#f08a00"/></radialGradient><radialGradient id="w" cx=".45" cy=".4" r=".7"><stop offset=".6" stop-color="#fffdf7"/><stop offset="1" stop-color="#f1e6cf"/></radialGradient></defs><path d="M50 6C70 4 92 16 94 38C97 60 82 84 56 86C30 89 6 76 5 52C4 28 26 8 50 6Z" fill="url(#w)" stroke="#e4d4b2" stroke-width="1.5"/><circle cx="52" cy="44" r="19" fill="url(#y)"/><ellipse cx="46" cy="37" rx="6" ry="4" fill="#fff" opacity=".75"/></svg>');

// w = width in % of the stage on a toast; each dish scales it (DISH.sc)
const TOP = {
  strawberry: { n: T('草莓片', 'Strawberry'), img: 'toast/strawberry', w: 20 },
  bb:         { n: T('蓝莓香蕉', 'Blueberry & banana'), img: 'toast/blueberry_banana', w: 22 },
  avocado:    { n: T('牛油果', 'Avocado'), img: 'toast/avocado_slices', w: 24 },
  egg:        { n: T('煎蛋', 'Fried egg'), src: EGG, w: 30 },
  cheese:     { n: T('芝士片', 'Cheese'), img: 'toast/cheese', w: 30 },
  ham:        { n: T('火腿', 'Ham'), img: 'toast/ham', w: 28 },
  butter:     { n: T('黄油块', 'Butter'), img: 'pancake/butter', w: 14 },
  cream:      { n: T('奶油', 'Whipped cream'), img: 'pancake/cream', w: 19 },
  ice_cream:  { n: T('冰淇淋球', 'Ice cream'), img: 'pancake/ice_cream', w: 21 },
  kiwi:       { n: T('猕猴桃', 'Kiwi'), img: 'pancake/kiwi', w: 18 },
  mango:      { n: T('芒果丁', 'Mango'), img: 'pancake/mango', w: 18 },
  mint:       { n: T('薄荷叶', 'Mint'), img: 'pancake/mint', w: 13 },
  raspberry:  { n: T('树莓', 'Raspberries'), img: 'pancake/raspberry', w: 16 },
  choc_chips: { n: T('巧克力豆', 'Choc chips'), img: 'pancake/choc_chips', w: 16 },
  cstraw:     { n: T('草莓', 'Strawberry'), img: 'cake/strawberry', w: 22 },
  cherry:     { n: T('樱桃', 'Cherry'), img: 'cake/cherry', w: 18 },
  macaron:    { n: T('马卡龙', 'Macaron'), img: 'cake/macaron', w: 24 },
  rosette:    { n: T('奶油花', 'Cream rosette'), img: 'cake/rosette', w: 22 },
  candle:     { n: T('蜡烛', 'Candle'), img: 'cake/candle', w: 13 },
  blueberries:{ n: T('蓝莓', 'Blueberries'), img: 'cake_decor/blueberries', w: 20 },
  choc_shard: { n: T('巧克力片', 'Choc shard'), img: 'cake_decor/choc_shard', w: 22 },
  gold_leaf:  { n: T('金箔', 'Gold leaf'), img: 'cake_decor/gold_leaf', w: 20 },
  heart:      { n: T('爱心糖', 'Candy heart'), img: 'cake_decor/heart', w: 19 },
  meringue:   { n: T('蛋白糖', 'Meringue'), img: 'cake_decor/meringue', w: 20 },
  flower:     { n: T('糖花', 'Sugar flower'), img: 'cake_decor/sugar_flower', w: 22 },
  wafer:      { n: T('蛋卷', 'Wafer roll'), img: 'cake_decor/wafer', w: 24 },
  plaque:     { n: T('字牌', 'Plaque'), img: 'cake_decor/plaque', w: 40 },
  // sushi pieces
  rice:       { n: T('饭团', 'Rice ball'), img: 'sushi/rice', w: 17 },
  salmon:     { n: T('三文鱼', 'Salmon'), img: 'sushi/salmon', w: 19 },
  tuna:       { n: T('金枪鱼', 'Tuna'), img: 'sushi/tuna', w: 19 },
  shrimp:     { n: T('甜虾', 'Shrimp'), img: 'sushi/shrimp', w: 19 },
  eel:        { n: T('鳗鱼', 'Eel'), img: 'sushi/eel', w: 19 },
  tamago:     { n: T('玉子烧', 'Tamago'), img: 'sushi/tamago', w: 18 },
  maki:       { n: T('寿司卷', 'Maki'), img: 'sushi/maki', w: 18 },
  wasabi:     { n: T('芥末姜片', 'Wasabi & ginger'), img: 'sushi/wasabi_ginger', w: 18 },
};
const FISH = ['salmon', 'tuna', 'shrimp', 'eel', 'tamago'];
const SPREAD = {
  butter: { n: T('黄油', 'Butter'), c: '#f6d66b', hi: '#fff2b8' },
  jam:    { n: T('草莓酱', 'Strawberry jam'), c: '#c51f37', hi: '#ff7a8a' },
  choc:   { n: T('巧克力酱', 'Chocolate'), c: '#5b2c17', hi: '#9a5a36' },
  peanut: { n: T('花生酱', 'Peanut butter'), c: '#c98a43', hi: '#e8b878' },
};
const DRIZ = {
  honey: { n: T('蜂蜜', 'Honey'), c: '#f0a91f' },
  maple: { n: T('枫糖浆', 'Maple syrup'), c: '#9c4a14' },
  choc:  { n: T('巧克力酱', 'Chocolate'), c: '#4a2410' },
  berry: { n: T('莓果酱', 'Berry sauce'), c: '#b0173a' },
};
const FROST = {
  white:  { n: T('奶白', 'Vanilla white'), c: '#fbf6ec', d: '#e7dcc6' },
  pink:   { n: T('草莓粉', 'Strawberry pink'), c: '#f7bccb', d: '#e391a6' },
  choc:   { n: T('巧克力', 'Chocolate'), c: '#7b4a2d', d: '#5a321c' },
  matcha: { n: T('抹茶绿', 'Matcha'), c: '#bcd68e', d: '#93b464' },
  blue:   { n: T('海盐蓝', 'Sea-salt blue'), c: '#a9d8f0', d: '#7cb8da' },
  violet: { n: T('薰衣草紫', 'Lavender'), c: '#cfbbea', d: '#a993cf' },
};
const SPONGE = {
  vanilla: { n: T('香草', 'Vanilla'), img: 'cake/sponge_vanilla' },
  choc:    { n: T('巧克力', 'Chocolate'), img: 'cake/sponge_choc' },
  matcha:  { n: T('抹茶', 'Matcha'), img: 'cake/sponge_matcha' },
};

const DISH = {
  toast:   { n: T('吐司', 'Toast'), icon: 'toast/bread_toasted', sc: 1.25, anchor: 50, price: 14, pat: 100,
    tops: ['strawberry', 'bb', 'avocado', 'egg', 'cheese', 'ham', 'kiwi', 'raspberry', 'mint', 'choc_chips', 'cream'] },
  pancake: { n: T('松饼', 'Pancakes'), icon: 'pancake/pancake_stack', sc: 0.95, anchor: 78, price: 16, pat: 130,
    tops: ['butter', 'cream', 'ice_cream', 'strawberry', 'bb', 'raspberry', 'kiwi', 'mango', 'mint', 'choc_chips'] },
  cake:    { n: T('蛋糕', 'Cake'), icon: 'cake/sponge_vanilla', sc: 0.66, anchor: 86, price: 22, pat: 150,
    tops: ['cstraw', 'cherry', 'raspberry', 'blueberries', 'kiwi', 'macaron', 'rosette', 'meringue', 'flower', 'heart', 'choc_shard', 'wafer', 'gold_leaf', 'mint', 'candle', 'plaque'] },
  sushi:   { n: T('寿司', 'Sushi'), icon: 'sushi/salmon', sc: 1, anchor: 80, price: 20, pat: 130, tops: [] },
};
const DISHES = Object.keys(DISH);

// ---------- guests ----------
const GUESTS = [
  { k: 'npc_wine', n: T('艾拉', 'Ella'), likes: ['cake', 'toast'], hi: T('想吃点甜的，最好拍照也好看！', 'Something sweet — and pretty enough to photograph!'), ok: T('太可爱了，舍不得吃！', 'Too cute to eat!'), bad: T('嗯……和我想的不太一样。', 'Hm… not what I pictured.') },
  { k: 'npc_elder', n: T('哈米德爷爷', 'Grandpa Hamid'), likes: ['pancake', 'sushi'], hi: T('年轻人，给老头子做点软和的。', 'Something soft for an old man, young one.'), ok: T('好手艺，和我太太做的一样香。', "Fine work — as good as my wife's."), bad: T('哎，这个有点不对劲。', 'Ah, something is off here.') },
  { k: 'npc_saree', n: T('普丽娅', 'Priya'), likes: ['toast', 'sushi'], hi: T('做完瑜伽，想吃清爽一点的。', 'After yoga I want something light.'), ok: T('哇，又健康又好看！', 'Healthy and beautiful!'), bad: T('唔，好像少了点什么。', 'Hmm, something is missing.') },
  { k: 'npc_mariachi', n: T('卡洛斯', 'Carlos'), likes: ['pancake', 'cake'], hi: T('¡Hola! 乐队排练完饿坏了！', "¡Hola! The band rehearsal made me starving!"), ok: T('¡Delicioso! 我要为你写首歌！', "¡Delicioso! I'll write you a song!"), bad: T('Ay… 不太对呀，朋友。', 'Ay… not quite, amigo.') },
  { k: 'npc_piper', n: T('伊恩', 'Ian'), likes: ['toast', 'pancake'], hi: T('来点扎实的，我一会儿还要吹风笛。', 'Something hearty — I have piping to do.'), ok: T('好！吃饱了有力气！', 'Grand! Now I have the puff for it!'), bad: T('这……不是我点的那份吧？', "That's… not what I ordered, is it?") },
  { k: 'npc_business', n: T('亚瑟', 'Arthur'), likes: ['sushi', 'cake'], hi: T('专栏需要一道「值得写」的菜。', 'My column needs a dish worth writing about.'), ok: T('这道值得一整段。', 'This deserves a whole paragraph.'), bad: T('我只能写「中规中矩」了。', "I'll have to call it 'serviceable'.") },
  { k: 'npc_bartender', n: T('阿哲', 'Zhe'), likes: ['sushi', 'toast'], hi: T('换我来当客人啦。吧台忙了一晚上，饿了。', "My turn to be the guest. A whole night at the bar — I'm starving."), ok: T('比我调的酒还漂亮。', 'Prettier than my cocktails.'), bad: T('嗯……要不要再看看订单？', 'Hm… maybe check the ticket again?') },
];

// ---------- doneness ----------
const BROWN = [[0, [248, 230, 176]], [0.4, [239, 198, 115]], [0.62, [217, 150, 60]], [0.8, [168, 95, 34]], [1, [74, 42, 18]]];
function brown(v) {
  v = clamp(v);
  for (let i = 1; i < BROWN.length; i++) if (v <= BROWN[i][0]) {
    const [a, ca] = BROWN[i - 1], [b, cb] = BROWN[i], t = (v - a) / (b - a);
    return `rgb(${ca.map((x, j) => Math.round(x + (cb[j] - x) * t)).join(',')})`;
  }
  return 'rgb(74,42,18)';
}
const GOLD = [0.5, 0.78];
const cookQ = (v) => (v == null ? 0 : v < GOLD[0] ? clamp(1 - (GOLD[0] - v) * 2.5) : v > GOLD[1] ? clamp(1 - (v - GOLD[1]) * 4) : 1);
const cookWord = (v) => (v == null ? T('没烤', 'untoasted') : v < 0.3 ? T('还是生的', 'raw') : v < GOLD[0] ? T('火候不够', 'underdone') : v <= GOLD[1] ? T('金黄', 'golden') : v < 0.92 ? T('有点焦', 'a bit dark') : T('烤焦了', 'burnt'));
const RICE = [0.42, 0.7];
const riceQ = (v) => (v < RICE[0] ? clamp(1 - (RICE[0] - v) * 3) : v > RICE[1] ? clamp(1 - (v - RICE[1]) * 3) : 1);

// ---------- dish state ----------
const fresh = (dish) => ({ dish, seed: (Math.random() * 1e9) | 0, items: [], toast: null, spread: null, drizzle: null, sugar: 0,
  cakes: [], syrup: null, layers: [], frost: null, pipe: null, text: '', wasabi: 0 });

// geometry (stage = 100×100)
const TOAST_BOX = { x: 17, y: 19, w: 66, h: 66 };
const PC = { y0: 70, step: 8.4, th: 7.6, rx: 35, ry: 10.5 };
const stackTop = (d) => { const n = d.cakes.length, s = n ? d.cakes[n - 1].s : 0.9; return { cy: PC.y0 - Math.max(0, n - 1) * PC.step, rx: PC.rx * s, ry: PC.ry * s }; };
const CAKE_H = 12;
const cakeTopY = (d) => (d.frost ? 79 - d.layers.length * CAKE_H - 3 : 79 - Math.max(1, d.layers.length) * CAKE_H + 2);
function area(d) {
  if (d.dish === 'toast') return { cx: 50, cy: 52, rx: 20, ry: 20 };
  if (d.dish === 'pancake') { if (!d.cakes.length) return { cx: 50, cy: 77, rx: 24, ry: 5 }; const t = stackTop(d); return { cx: 50, cy: t.cy, rx: t.rx * 0.7, ry: t.ry * 0.6 }; }
  if (d.dish === 'cake') return d.layers.length ? { cx: 50, cy: cakeTopY(d), rx: 18, ry: 4.5 } : { cx: 50, cy: 80, rx: 28, ry: 5 };
  return { cx: 50, cy: 70, rx: 30, ry: 10 };
}
// where the i-th of n toppings sits in an order picture (same ring for picture and plate)
const ringPos = (a, i, n) => { const t = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2, q = n === 1 ? 0 : 0.55; return { x: a.cx + Math.cos(t) * a.rx * q, y: a.cy + Math.sin(t) * a.ry * q }; };
const SLOTS = [[27, 63], [41, 63], [55, 63], [69, 63], [31, 78], [45, 78], [59, 78], [73, 78]];

// ---------- render ----------
const imgSrc = (k) => TOP[k].src || A + TOP[k].img + '.png';
function itemHTML(d, it, i, live) {
  const D = DISH[d.dish], w = TOP[it.k].w * D.sc * (it.z || 1);
  const style = `left:${it.x}%;top:${it.y}%;width:${w}%;transform:translate(-50%,-${D.anchor}%) rotate(${it.r || 0}deg);z-index:${d.dish === 'toast' ? 10 + i : 10 + Math.round(it.y * 2)}`;
  let inner = `<img src="${imgSrc(it.k)}" draggable="false">`;
  if (it.k === 'tamago') inner = `<img src="${A}sushi/rice.png" style="top:34%;height:66%" draggable="false"><img src="${A}sushi/tamago.png" style="top:6%;height:56%" draggable="false"><i class="band"></i>`;
  if (it.k === 'plaque' && d.text) inner += `<span class="plq" style="font-size:${w * 0.09}cqw">${esc(d.text)}</span>`;
  if (it.k === 'candle') inner += '<i class="flame"></i>';
  return `<div class="it${live ? ' live' : ''}${it.pending ? ' pend' : ''}" data-i="${i}" style="${style}">${inner}</div>`;
}
const esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));

function drizzleSVG(d, color, a, kind) {
  const r = rng(d.seed + (kind === 'sugar' ? 7 : kind === 'sprink' ? 13 : 3));
  if (kind === 'sugar' || kind === 'sprink') {
    let s = '';
    const cols = ['#ff6b8a', '#ffd23f', '#59c3f0', '#7ed957', '#b388ff', '#fff'];
    for (let i = 0; i < (kind === 'sugar' ? 140 : 46); i++) {
      const t = r() * Math.PI * 2, q = Math.sqrt(r()), x = a.cx + Math.cos(t) * a.rx * q * 1.08, y = a.cy + Math.sin(t) * a.ry * q * 1.08;
      s += kind === 'sugar' ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.25 + r() * 0.35).toFixed(2)}" fill="#fff" opacity="${(0.6 + r() * 0.4).toFixed(2)}"/>`
        : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="1.9" height=".6" rx=".3" fill="${cols[i % cols.length]}" transform="rotate(${(r() * 180) | 0} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    return s;
  }
  // zig-zag drizzle across the area
  let p = '', n = 9;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = a.cy - a.ry + t * a.ry * 2, half = Math.sqrt(Math.max(0, 1 - ((y - a.cy) / a.ry) ** 2)) * a.rx;
    const x = i % 2 ? a.cx + half * (0.75 + r() * 0.25) : a.cx - half * (0.75 + r() * 0.25);
    p += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return `<path d="${p}" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".92"/>
    <path d="${p}" fill="none" stroke="#fff" stroke-width=".4" stroke-linecap="round" opacity=".45" transform="translate(-.3 -.4)"/>`;
}

function pancakeSVG(c, cy) {
  const rx = PC.rx * c.s, ry = PC.ry * c.s, th = PC.th, top = brown(c.a), side = brown(Math.max(c.a ?? 0, c.b ?? 0) * 0.85 + 0.08);
  return `<g><path d="M${50 - rx} ${cy} L${50 - rx} ${cy + th} A${rx} ${ry} 0 0 0 ${50 + rx} ${cy + th} L${50 + rx} ${cy} Z" fill="${side}" stroke="rgba(90,45,10,.55)" stroke-width=".9"/>
    <path d="M${50 - rx} ${cy + th * 0.55} A${rx} ${ry} 0 0 0 ${50 + rx} ${cy + th * 0.55}" fill="none" stroke="#fff3cf" stroke-width="1.1" opacity=".55"/>
    <ellipse cx="50" cy="${cy}" rx="${rx}" ry="${ry}" fill="${top}"/>
    <ellipse cx="50" cy="${cy}" rx="${rx * 0.86}" ry="${ry * 0.8}" fill="#fff" opacity=".1"/>
    <ellipse cx="${50 - rx * 0.3}" cy="${cy - ry * 0.35}" rx="${rx * 0.28}" ry="${ry * 0.2}" fill="#fff" opacity=".22"/></g>`;
}
function syrupSVG(d) {
  if (!d.syrup || !d.cakes.length) return '';
  const t = stackTop(d), c = DRIZ[d.syrup].c, r = rng(d.seed + 5);
  let s = `<ellipse cx="50" cy="${t.cy}" rx="${t.rx * 0.62}" ry="${t.ry * 0.58}" fill="${c}" opacity=".9"/>
    <ellipse cx="${50 - t.rx * 0.18}" cy="${t.cy - t.ry * 0.2}" rx="${t.rx * 0.2}" ry="${t.ry * 0.14}" fill="#fff" opacity=".35"/>`;
  for (let i = 0; i < 5; i++) {
    const ang = Math.PI * (0.18 + i * 0.16 + r() * 0.06), x = 50 + Math.cos(ang) * t.rx * 0.98, y = t.cy + Math.sin(ang) * t.ry * 0.98, len = 3 + r() * (d.cakes.length * 5);
    s += `<path d="M${(x - 1.3).toFixed(1)} ${(y - 1.5).toFixed(1)} L${(x - 1.1).toFixed(1)} ${(y + len).toFixed(1)} Q${x.toFixed(1)} ${(y + len + 2.2).toFixed(1)} ${(x + 1.1).toFixed(1)} ${(y + len).toFixed(1)} L${(x + 1.3).toFixed(1)} ${(y - 1.5).toFixed(1)} Z" fill="${c}" opacity=".92"/>`;
  }
  return s;
}

function cakeSVG(d) {
  const n = d.layers.length, F = FROST[d.frost];
  if (!n || !F) return '';
  const top = 79 - n * CAKE_H - 3, rx = 25, ry = 7, id = 'kf' + d.seed;
  let s = `<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${F.d}"/><stop offset=".3" stop-color="${F.c}"/><stop offset=".55" stop-color="${F.c}"/><stop offset="1" stop-color="${F.d}"/></linearGradient></defs>
    <path d="M${50 - rx} ${top} L${50 - rx} 79 A${rx} ${ry} 0 0 0 ${50 + rx} 79 L${50 + rx} ${top} Z" fill="url(#${id})"/>
    <ellipse cx="50" cy="${top}" rx="${rx}" ry="${ry}" fill="${F.c}"/>
    <ellipse cx="44" cy="${top - 1.5}" rx="9" ry="2" fill="#fff" opacity=".35"/>`;
  if (d.pipe) {
    const P = FROST[d.pipe];
    const dots = (cy, k0, k1, m) => { let o = ''; for (let i = 0; i <= m; i++) { const a = Math.PI * (k0 + (k1 - k0) * i / m), x = 50 + Math.cos(a) * rx, y = cy + Math.sin(a) * ry; o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.3" fill="${P.c}" stroke="${P.d}" stroke-width=".5"/><circle cx="${(x - 0.6).toFixed(1)}" cy="${(y - 0.7).toFixed(1)}" r=".7" fill="#fff" opacity=".6"/>`; } return o; };
    s += dots(top, 1, 2, 12).replace(/r="2.3"/g, 'r="1.9"') + dots(top, 0, 1, 14) + dots(79, 0, 1, 16);
  }
  return s;
}

// base (below the spread) and top (items + sauces) layers; returns {base, top}
function dishLayers(d) {
  let base = '', top = '', svgTop = '';
  if (d.dish === 'toast') {
    base = `<svg class="kt-svg" viewBox="0 0 100 100"><circle cx="50" cy="54" r="45" fill="#000" opacity=".18" transform="translate(1.5 2)"/><circle cx="50" cy="53" r="45" fill="#fbfaf6"/><circle cx="50" cy="53" r="45" fill="none" stroke="#d9d2c3" stroke-width="1"/><circle cx="50" cy="53" r="34" fill="none" stroke="#ebe5d8" stroke-width="1.2"/><circle cx="50" cy="53" r="44" fill="none" stroke="#c9a54a" stroke-width=".6" opacity=".7"/></svg>`;
    if (d.toast !== undefined && d.breadIn) {
      const v = d.toast, raw = v == null || v < 0.3;
      const f = raw ? '' : v < GOLD[0] ? 'brightness(1.16) saturate(.62)' : v <= GOLD[1] ? '' : v < 0.92 ? 'brightness(.74) saturate(1.1)' : 'brightness(.42) contrast(1.25) saturate(.55)';
      if (d.spreadFill) base += `<img class="kt-bread" src="${A}toast/bread_toasted.png" style="left:${TOAST_BOX.x}%;top:${TOAST_BOX.y}%;width:${TOAST_BOX.w}%;height:${TOAST_BOX.h}%" draggable="false"><div class="kt-sfill" style="left:${TOAST_BOX.x}%;top:${TOAST_BOX.y - 2}%;width:${TOAST_BOX.w}%;height:${TOAST_BOX.h}%;background:radial-gradient(circle at 35% 30%,${SPREAD[d.spreadFill].hi},${SPREAD[d.spreadFill].c} 55%)"></div>`;
      else base += `<img class="kt-bread" src="${A}toast/${raw ? 'bread_raw' : 'bread_toasted'}.png" style="left:${TOAST_BOX.x}%;top:${TOAST_BOX.y}%;width:${TOAST_BOX.w}%;height:${TOAST_BOX.h}%;filter:${f} drop-shadow(0 1.2cqw 1.2cqw rgba(0,0,0,.25))" draggable="false">`;
    }
    const a = area(d);
    if (d.drizzle) svgTop += drizzleSVG(d, DRIZ[d.drizzle].c, a, 'line');
    if (d.sugar === 1) svgTop += drizzleSVG(d, '', a, 'sugar');
    if (d.sugar === 2) svgTop += drizzleSVG(d, '', a, 'sprink');
  } else if (d.dish === 'pancake') {
    let s = `<ellipse cx="50" cy="81" rx="44" ry="12" fill="#000" opacity=".2"/><ellipse cx="50" cy="79" rx="44" ry="12" fill="#fbfaf6"/><ellipse cx="50" cy="79" rx="33" ry="8.6" fill="none" stroke="#e9e2d2" stroke-width="1"/><ellipse cx="50" cy="79" rx="43.5" ry="11.6" fill="none" stroke="#c9a54a" stroke-width=".6" opacity=".7"/>`;
    d.cakes.forEach((c, i) => { s += pancakeSVG(c, PC.y0 - i * PC.step); });
    s += syrupSVG(d);
    base = `<svg class="kt-svg" viewBox="0 0 100 100">${s}</svg>`;
  } else if (d.dish === 'cake') {
    let s = `<ellipse cx="50" cy="94" rx="15" ry="3.2" fill="#000" opacity=".2"/><path d="M45 82 L43 93 L57 93 L55 82 Z" fill="#e9dcc0"/><ellipse cx="50" cy="93" rx="11" ry="2.5" fill="#d9c7a0"/>
      <ellipse cx="50" cy="81.5" rx="38" ry="9.5" fill="#d9c7a0"/><ellipse cx="50" cy="80" rx="38" ry="9.5" fill="#fbf7ee"/><ellipse cx="50" cy="80" rx="37" ry="9" fill="none" stroke="#c9a54a" stroke-width=".6"/>`;
    base = `<svg class="kt-svg" viewBox="0 0 100 100">${s}${cakeSVG(d)}</svg>`;
    if (!d.frost) d.layers.forEach((k, i) => {
      const w = 52, h = w * 0.85, yb = 84 - i * CAKE_H;
      base += `<img class="kt-sponge" src="${A + SPONGE[k].img}.png" style="left:${50 - w / 2}%;top:${yb - h}%;width:${w}%;height:${h}%" draggable="false">`;
    });
  } else {
    base = d.geta   // order pictures: a small wooden sushi stand instead of the big board
      ? `<svg class="kt-svg" viewBox="0 0 100 100"><ellipse cx="50" cy="86" rx="40" ry="4" fill="#000" opacity=".2"/><rect x="16" y="76" width="7" height="9" rx="1.5" fill="#9a6431"/><rect x="77" y="76" width="7" height="9" rx="1.5" fill="#9a6431"/><rect x="8" y="64" width="84" height="14" rx="3" fill="#d9a35c"/><rect x="8" y="64" width="84" height="4" rx="2" fill="#efc787"/><path d="M14 72 H86 M14 75 H86" stroke="#c48a45" stroke-width=".6" opacity=".6"/></svg>`
      : `<img class="kt-board" src="${A}kitchen_tools/board.png" style="left:3%;top:30%;width:94%" draggable="false">`;
  }
  if (svgTop) top += `<svg class="kt-svg" viewBox="0 0 100 100" style="z-index:900">${svgTop}</svg>`;
  return { base, top };
}
function itemsHTML(d, live) { return d.items.map((it, i) => itemHTML(d, it, i, live)).join(''); }
// a complete static picture (album, result cards)
function dishHTML(d) {
  const L = dishLayers(d);
  const sp = d.spread?.url ? `<img class="kt-spread" src="${d.spread.url}" style="left:${TOAST_BOX.x}%;top:${TOAST_BOX.y}%;width:${TOAST_BOX.w}%;height:${TOAST_BOX.h}%">` : '';
  return `<div class="kt-pic">${L.base}${sp}${itemsHTML(d, false)}${L.top}</div>`;
}

// ---------- scoring ----------
function topsMatch(have, want) {
  const set = new Set(have), hit = want.filter((k) => set.has(k)).length, extra = [...set].filter((k) => !want.includes(k)).length;
  return { s: want.length ? clamp(hit / want.length - 0.15 * extra) : clamp(1 - 0.15 * extra), miss: want.filter((k) => !set.has(k)), extra: [...set].filter((k) => !want.includes(k)) };
}
const nameList = (ks) => ks.map((k) => TOP[k].n).join(T('、', ', '));
function judge(d, o) {
  const notes = []; let s = 0;
  const tm = topsMatch(d.items.filter((it) => !it.pending).map((it) => it.k), o.tops || []);
  const topNotes = () => { if (tm.miss.length) notes.push(T('少了', 'Missing ') + nameList(tm.miss)); if (tm.extra.length) notes.push(T('多放了', 'Extra: ') + nameList(tm.extra)); };
  if (o.dish === 'toast') {
    const q = d.breadIn ? cookQ(d.toast) : 0;
    let sp = 1;
    if (o.spread) sp = d.spread?.k === o.spread ? (d.spread.cov > 0.45 ? 1 : 0.5) : 0;
    else if (d.spread?.cov > 0.05) sp = 0.4;
    const dz = (d.drizzle || null) === (o.drizzle || null) ? 1 : 0;
    s = 0.3 * q + 0.2 * sp + 0.35 * tm.s + 0.15 * dz;
    if (!d.breadIn) notes.push(T('盘子里还没有面包', 'No bread on the plate'));
    else if (q < 0.9) notes.push(T('面包', 'The bread is ') + cookWord(d.toast));
    if (sp < 1) notes.push(o.spread ? (d.spread?.k === o.spread ? T(`${SPREAD[o.spread].n}没抹匀`, `Spread the ${SPREAD[o.spread].n} further`) : T(`要抹${SPREAD[o.spread].n}`, `Needs ${SPREAD[o.spread].n}`)) : T('这份不用抹酱', 'No spread on this one'));
    topNotes();
    if (!dz) notes.push(o.drizzle ? T(`要淋${DRIZ[o.drizzle].n}`, `Drizzle ${DRIZ[o.drizzle].n}`) : T('这份不用淋酱', 'No drizzle on this one'));
  } else if (o.dish === 'pancake') {
    const n = d.cakes.length, cnt = clamp(1 - Math.abs(n - o.n) * 0.4), q = n ? d.cakes.reduce((a, c) => a + (cookQ(c.a) + cookQ(c.b)) / 2, 0) / n : 0;
    const sy = (d.syrup || null) === (o.syrup || null) ? 1 : 0;
    s = 0.25 * cnt + 0.25 * q + 0.35 * tm.s + 0.15 * sy;
    if (n !== o.n) notes.push(T(`要叠 ${o.n} 片，你做了 ${n} 片`, `Wanted ${o.n} pancakes, you made ${n}`));
    if (n && q < 0.85) notes.push(T('有的煎得不够金黄', 'Some are not golden'));
    topNotes();
    if (!sy) notes.push(o.syrup ? T(`要淋${DRIZ[o.syrup].n}`, `Pour ${DRIZ[o.syrup].n}`) : T('这份不用淋酱', 'No syrup on this one'));
  } else if (o.dish === 'cake') {
    const want = o.layers.slice(), have = d.layers.slice(); let same = 0;
    for (const k of have) { const j = want.indexOf(k); if (j >= 0) { same++; want.splice(j, 1); } }
    const ly = clamp(same / o.layers.length - 0.25 * Math.max(0, have.length - o.layers.length));
    const fr = d.frost === o.frost ? 1 : d.frost ? 0.3 : 0, pp = !!d.pipe === !!o.pipe ? 1 : 0;
    const tx = o.text ? (d.text && d.items.some((it) => it.k === 'plaque') ? 1 : 0) : 1;
    s = 0.2 * ly + 0.2 * fr + 0.1 * pp + (o.text ? 0.3 * tm.s + 0.2 * tx : 0.5 * tm.s);
    if (ly < 1) notes.push(T('蛋糕胚要：', 'Sponges: ') + o.layers.map((k) => SPONGE[k].n).join(' + '));
    if (fr < 1) notes.push(T(`奶油要${FROST[o.frost].n}`, `Frosting should be ${FROST[o.frost].n}`));
    if (!pp) notes.push(o.pipe ? T('忘了裱花边', 'Forgot the piped border') : T('这个不用裱花边', 'No piped border'));
    topNotes();
    if (!tx) notes.push(T(`要放字牌，写「${o.text}」`, `Add a plaque saying "${o.text}"`));
  } else {
    const have = {}; d.items.filter((it) => !it.pending && it.k !== 'wasabi').forEach((it) => { have[it.k] = (have[it.k] || 0) + 1; });
    const ks = new Set([...Object.keys(have), ...Object.keys(o.pieces)]); let diff = 0, want = 0;
    for (const k of ks) { diff += Math.abs((have[k] || 0) - (o.pieces[k] || 0)); want += o.pieces[k] || 0; }
    const cnt = clamp(1 - diff / want), pcs = d.items.filter((it) => it.q != null && !it.pending), q = pcs.length ? pcs.reduce((a, it) => a + it.q, 0) / pcs.length : 0;
    const ws = !!d.wasabi === !!o.wasabi ? 1 : 0;
    s = 0.6 * cnt + 0.25 * q + 0.15 * ws;
    for (const k of ks) { const h = have[k] || 0, w = o.pieces[k] || 0; if (h < w) notes.push(T(`${TOP[k].n}少了 ${w - h} 个`, `${w - h} ${TOP[k].n} short`)); else if (h > w) notes.push(T(`${TOP[k].n}多了 ${h - w} 个`, `${h - w} extra ${TOP[k].n}`)); }
    if (pcs.length && q < 0.8) notes.push(T('饭团捏得大小不太对', 'Rice balls are the wrong size'));
    if (!ws) notes.push(o.wasabi ? T('忘了芥末和姜片', 'Forgot wasabi & ginger') : T('这份不要芥末', 'No wasabi on this one'));
  }
  s = clamp(s);
  return { s, stars: s >= 0.88 ? 3 : s >= 0.7 ? 2 : s >= 0.48 ? 1 : 0, notes };
}
function beauty(d) {
  const kinds = new Set(d.items.map((it) => it.k)).size, D = d.dish;
  let s = 0;
  if (D === 'toast') s = (d.breadIn ? 0.25 * cookQ(d.toast) : 0) + 0.2 * clamp((d.spread?.cov || 0) / 0.6) + 0.35 * Math.min(4, kinds) / 4 + (d.drizzle || d.sugar ? 0.1 : 0) + (d.items.length >= 4 ? 0.1 : 0);
  else if (D === 'pancake') { const n = d.cakes.length; s = 0.25 * Math.min(3, n) / 3 + (n ? 0.2 * d.cakes.reduce((a, c) => a + (cookQ(c.a) + cookQ(c.b)) / 2, 0) / n : 0) + 0.35 * Math.min(4, kinds) / 4 + (d.syrup ? 0.1 : 0) + (d.items.length >= 4 ? 0.1 : 0); }
  else if (D === 'cake') s = 0.15 * Math.min(3, d.layers.length) / 3 + (d.frost ? 0.2 : 0) + (d.pipe ? 0.1 : 0) + 0.35 * Math.min(4, kinds) / 4 + (d.text && d.items.some((it) => it.k === 'plaque') ? 0.1 : 0) + (d.items.length >= 5 ? 0.1 : 0);
  else { const pcs = d.items.filter((it) => it.q != null); s = 0.35 * Math.min(6, pcs.length) / 6 + 0.3 * Math.min(4, kinds) / 4 + (pcs.length ? 0.2 * pcs.reduce((a, it) => a + it.q, 0) / pcs.length : 0) + (d.wasabi ? 0.15 : 0); }
  return clamp(s);
}
function makeOrder(dish, maxN = 4) { // 1–maxN things the guest asks for, on top of the base dish
  const D = DISH[dish], n = 1 + Math.floor(Math.random() * maxN);
  let left = n;
  const take = (p) => (left > 0 && Math.random() < p ? (left--, true) : false);
  if (dish === 'toast') {
    const spread = take(0.45) ? pick(Object.keys(SPREAD)) : null, drizzle = take(0.35) ? pick(['honey', 'maple', 'choc']) : null;
    return { dish, spread, drizzle, tops: pickN(D.tops, left) };
  }
  if (dish === 'pancake') { const syrup = take(0.5) ? pick(Object.keys(DRIZ)) : null; return { dish, n: pick([1, 2, 2, 3]), syrup, tops: pickN(D.tops, left) }; }
  if (dish === 'cake') {
    const pipe = take(0.35), text = take(0.25) ? pick([T('生日快乐', 'Happy Bday'), T('一路顺风', 'Bon Voyage'), 'Love']) : '';
    return { dish, layers: Array.from({ length: pick([1, 2, 2]) }, () => pick(Object.keys(SPONGE))), frost: pick(Object.keys(FROST)), pipe, text,
      tops: pickN(D.tops.filter((k) => k !== 'plaque'), left) };
  }
  const wasabi = n >= 2 && take(0.3), pieces = {};
  while (left > 0) { const k = pick([...FISH, 'maki']); pieces[k] = (pieces[k] || 0) + (k === 'maki' ? 2 : 1); left--; }
  return { dish, pieces, wasabi };
}
function orderTags(o) {
  const tag = (s) => `<span class="tag">${s}</span>`;
  if (o.dish === 'toast') return [tag(T('🍞 金黄吐司', '🍞 Golden toast')), o.spread ? tag(SPREAD[o.spread].n) : '', ...o.tops.map((k) => tag(TOP[k].n)), o.drizzle ? tag(T('淋', '') + DRIZ[o.drizzle].n) : ''].join('');
  if (o.dish === 'pancake') return [tag(T(`🥞 ${o.n} 片金黄松饼`, `🥞 ${o.n} golden pancakes`)), ...o.tops.map((k) => tag(TOP[k].n)), o.syrup ? tag(T('淋', '') + DRIZ[o.syrup].n) : ''].join('');
  if (o.dish === 'cake') return [tag('🎂 ' + o.layers.map((k) => SPONGE[k].n).join(' + ')), tag(FROST[o.frost].n + T('奶油', ' frosting')), o.pipe ? tag(T('裱花边', 'Piped border')) : '', ...o.tops.map((k) => tag(TOP[k].n)), o.text ? tag(T('字牌「', 'Plaque "') + o.text + T('」', '"')) : ''].join('');
  return [...Object.entries(o.pieces).map(([k, v]) => tag(`${TOP[k].n} ×${v}`)), o.wasabi ? tag(T('芥末姜片', 'Wasabi & ginger')) : ''].join('');
}

// ---------- UI ----------
const CSS = `
#mg-kit{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#4a2f14;user-select:none;
  background:#3a2414 url(${A}bg_kitchen.jpg) center 40%/cover no-repeat;overflow:hidden}
#mg-kit::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(40,22,8,.25),rgba(40,22,8,.05) 40%,rgba(40,22,8,.35));pointer-events:none}
#mg-kit *{box-sizing:border-box}
#mg-kit .k-top{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:14px;padding:0 18px;
  background:linear-gradient(180deg,rgba(255,249,236,.97),rgba(255,244,222,.88));border-bottom:2px solid #d9a441;z-index:3;box-shadow:0 3px 12px rgba(60,30,0,.2)}
#mg-kit .k-title{font-size:19px;letter-spacing:3px;color:#a5621a;font-weight:bold}
#mg-kit .k-sp{flex:1}
#mg-kit .k-coin{background:#fff;border:1px solid #d9a441;border-radius:16px;padding:4px 12px;font-size:15px}
#mg-kit button{font-family:inherit;cursor:pointer}
#mg-kit .k-btn{background:linear-gradient(180deg,#fffaf0,#f3e3c3);color:#5a3812;border:1.5px solid #c98d2e;border-radius:9px;padding:8px 16px;font-size:15px;transition:transform .1s,filter .1s;box-shadow:0 2px 0 #c98d2e}
#mg-kit .k-btn:hover{filter:brightness(1.05)}#mg-kit .k-btn:active{transform:translateY(2px);box-shadow:none}
#mg-kit .k-btn.gold{background:linear-gradient(180deg,#ffcf5c,#f0a32a);color:#4a2500;font-weight:bold;border-color:#c47a12;box-shadow:0 2px 0 #a8650c}
#mg-kit .k-btn.big{font-size:18px;padding:10px 26px}
#mg-kit .k-btn:disabled{opacity:.45;cursor:default}
#mg-kit .k-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px}
#mg-kit .k-main{position:absolute;left:0;right:0;top:54px;bottom:0;display:grid;grid-template-columns:minmax(220px,23%) 1fr minmax(320px,33%);gap:10px;padding:12px 16px 14px;z-index:2}
#mg-kit .k-left{display:flex;flex-direction:column;gap:10px;min-height:0}
#mg-kit .k-guest{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
#mg-kit .k-guest img.pt{max-height:100%;max-width:100%;object-fit:contain;filter:drop-shadow(0 8px 14px rgba(0,0,0,.4));animation:ktIn .5s ease-out}
#mg-kit .k-guest.leave img.pt{animation:ktOut .5s ease-in forwards}
@keyframes ktIn{from{transform:translateX(-60px);opacity:0}to{transform:none;opacity:1}}
@keyframes ktOut{to{transform:translateX(-80px);opacity:0}}
#mg-kit .k-say{position:absolute;top:4px;left:4px;right:4px;background:#fffdf6;color:#3a2a12;border:1.5px solid #e5c37d;border-radius:12px;padding:9px 12px;font-size:14px;line-height:1.5;box-shadow:0 4px 14px rgba(60,30,0,.25);z-index:1}
#mg-kit .k-say b{color:#a5621a}
#mg-kit .k-ticket{background:#fffaf0;color:#3a2a12;border-radius:6px;padding:10px 12px 12px;box-shadow:0 6px 18px rgba(60,30,0,.35);position:relative;font-size:13.5px;line-height:1.55;
  background-image:repeating-linear-gradient(0deg,transparent 0 21px,rgba(160,120,40,.12) 21px 22px)}
#mg-kit .k-ticket::before{content:"";position:absolute;left:0;right:0;top:-6px;height:6px;background:radial-gradient(circle at 5px 6px,transparent 4px,#fffaf0 4.5px) 0 0/10px 6px repeat-x}
#mg-kit .k-ticket h4{margin:0 0 4px;font-size:17px;color:#a5410a;display:flex;justify-content:space-between;align-items:baseline}
#mg-kit .k-ticket h4 small{font-size:12px;color:#9a6b12}
#mg-kit .tag{display:inline-block;background:#f6e5bd;border-radius:4px;padding:0 6px;margin:2px 4px 0 0;font-size:12.5px;color:#4a2f14}
#mg-kit .k-time{height:6px;border-radius:3px;background:rgba(0,0,0,.12);margin-top:8px;overflow:hidden}
#mg-kit .k-time i{display:block;height:100%;background:linear-gradient(90deg,#d94b3a,#e8b33c,#56b26b);transition:width .25s linear}
#mg-kit .k-mid{display:flex;flex-direction:column;align-items:center;min-height:0;position:relative}
#mg-kit .k-dishes{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
#mg-kit .chip{background:rgba(255,250,238,.92);border:1.5px solid #d9a441;color:#5a3812;border-radius:18px;padding:5px 12px;font-size:13.5px;display:inline-flex;align-items:center;gap:5px}
#mg-kit .chip img{height:20px}
#mg-kit .chip.on{background:#f0a32a;color:#3a1d00;border-color:#c47a12;font-weight:bold}
#mg-kit .chip:disabled{opacity:.5;cursor:default}
#mg-kit .k-stage{position:relative;height:min(60vh,520px);max-width:100%;aspect-ratio:1;margin:auto 0 0;container-type:inline-size}
#mg-kit .k-stage::before{content:"";position:absolute;inset:4% -6% -2%;background:radial-gradient(closest-side,rgba(255,240,205,.55),rgba(255,240,205,.2) 65%,transparent);pointer-events:none}
#mg-kit .kt-pic,#mg-kit .k-layer{position:absolute;inset:0;container-type:inline-size}
#mg-kit .kt-sfill{position:absolute;transform:scale(.8);opacity:.92;-webkit-mask:url(${A}toast/bread_toasted.png) center/contain no-repeat;mask:url(${A}toast/bread_toasted.png) center/contain no-repeat;pointer-events:none}
#mg-kit .kt-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
#mg-kit .kt-bread,#mg-kit .kt-sponge,#mg-kit .kt-spread,#mg-kit .kt-board{position:absolute;object-fit:contain;pointer-events:none}
#mg-kit .kt-sponge{filter:drop-shadow(0 .6cqw .8cqw rgba(0,0,0,.2))}
#mg-kit .kt-board{filter:drop-shadow(0 1.4cqw 1.6cqw rgba(0,0,0,.3))}
#mg-kit canvas.kt-spread{position:absolute;z-index:5;opacity:.9}
#mg-kit .k-stage.paint canvas.kt-spread{cursor:crosshair}
#mg-kit .k-stage.paint .it{pointer-events:none}
#mg-kit .it{position:absolute;aspect-ratio:1;pointer-events:none}
#mg-kit .it.live{pointer-events:auto;cursor:grab;touch-action:none}
#mg-kit .it.live:hover{filter:drop-shadow(0 0 .6cqw #fff8)}
#mg-kit .it.drag{cursor:grabbing;filter:drop-shadow(0 2cqw 1.4cqw rgba(0,0,0,.35));z-index:999!important}
#mg-kit .it.pend{animation:ktPulse 1s ease-in-out infinite alternate}
@keyframes ktPulse{to{filter:drop-shadow(0 0 1.2cqw #ffd66b)}}
#mg-kit .it img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 .5cqw .6cqw rgba(0,0,0,.25))}
#mg-kit .it .band{position:absolute;left:41%;width:18%;top:12%;height:62%;background:linear-gradient(90deg,#1d2a1a,#2f3f27,#1d2a1a);border-radius:2px}
#mg-kit .it .plq{position:absolute;left:14%;right:14%;top:30%;bottom:30%;display:flex;align-items:center;justify-content:center;color:#6b3a14;font-weight:bold;font-family:"STKaiti","KaiTi",cursive;text-align:center;line-height:1;white-space:nowrap;overflow:hidden}
#mg-kit .it .flame{position:absolute;left:50%;top:0;width:22%;height:16%;transform:translateX(-50%);background:radial-gradient(ellipse at 50% 70%,#fff6b0,#ffb52e 50%,transparent 72%);animation:ktFlick .18s ease-in-out infinite alternate;border-radius:50%}
@keyframes ktFlick{to{transform:translateX(-50%) scale(1.15,.9)}}
#mg-kit .k-cook{position:absolute;inset:0;z-index:950;display:none}
#mg-kit .k-stage.cooking .k-cook{display:block}
#mg-kit .k-stage.cooking .k-layer{filter:blur(2px) brightness(.85);opacity:.5}
#mg-kit .k-cook img{position:absolute;object-fit:contain;pointer-events:none}
#mg-kit .k-glow{position:absolute;border-radius:40%;background:radial-gradient(closest-side,#ff7a1a,transparent);mix-blend-mode:screen;pointer-events:none}
#mg-kit .k-tbread{transition:top .35s cubic-bezier(.3,1.6,.6,1)}
#mg-kit .k-mbar{position:absolute;left:12%;right:12%;bottom:3%;height:26px;border-radius:13px;background:rgba(60,30,8,.75);border:2px solid #fff3d6;overflow:hidden}
#mg-kit .k-mbar .zone{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(45deg,#ffd35a,#ffd35a 6px,#f6c23e 6px,#f6c23e 12px);opacity:.85}
#mg-kit .k-mbar .burn{position:absolute;top:0;bottom:0;right:0;background:rgba(200,40,20,.55)}
#mg-kit .k-mbar i{position:absolute;top:-2px;bottom:-2px;width:5px;margin-left:-2.5px;background:#fff;box-shadow:0 0 6px #fff;border-radius:3px}
#mg-kit .k-mbar span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;text-shadow:0 1px 2px #000;font-weight:bold}
#mg-kit .k-mat{animation:ktRoll 1.2s ease-in-out}
@keyframes ktRoll{0%{transform:scaleY(1)}50%{transform:scaleY(.35) translateY(30%)}100%{transform:scaleY(.25) translateY(60%);opacity:.4}}
#mg-kit .k-hint{position:absolute;left:50%;bottom:-2px;transform:translateX(-50%);font-size:13px;color:#fff;text-shadow:0 1px 3px #000,0 0 8px #000;white-space:nowrap;pointer-events:none;z-index:960}
#mg-kit .k-acts{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;justify-content:center;min-height:42px}
#mg-kit .k-right{background:rgba(255,250,238,.93);border:1.5px solid #d9a441;border-radius:12px;padding:10px 12px;overflow:auto;min-height:0;box-shadow:0 6px 18px rgba(60,30,0,.25)}
#mg-kit .k-right h5{margin:8px 2px 6px;font-size:13.5px;color:#a5621a;letter-spacing:1px;display:flex;justify-content:space-between;align-items:baseline}
#mg-kit .k-right h5 small{color:#9a7a4a;letter-spacing:0;font-weight:normal;font-size:12px}
#mg-kit .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:6px}
#mg-kit .card{position:relative;background:#fff;border:1.5px solid #ecd6a4;border-radius:10px;padding:4px 2px 3px;text-align:center;cursor:pointer;touch-action:none;transition:background .12s,transform .12s}
#mg-kit .card:hover{background:#fff4dc;border-color:#d9a441}
#mg-kit .card.on{background:#ffe3a6;border-color:#e0952a}
#mg-kit .card.hold{transform:scale(.94);background:#ffd98a}
#mg-kit .card.off{opacity:.4}
#mg-kit .card img{height:50px;width:100%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))}
#mg-kit .card .sw{height:50px;display:flex;align-items:center;justify-content:center;font-size:28px;pointer-events:none}
#mg-kit .card .dot{display:inline-block;width:34px;height:34px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1.5px #d7b980,0 2px 4px rgba(0,0,0,.2);margin:8px 0}
#mg-kit .card div{font-size:12px;line-height:1.25;color:#5a3812;pointer-events:none}
#mg-kit .k-note{font-size:12px;color:#8a6a3a;margin:2px 2px 6px;line-height:1.5}
#mg-kit .k-pop{position:absolute;inset:0;background:rgba(40,20,4,.45);display:flex;align-items:center;justify-content:center;z-index:5;animation:ktFade .2s}
@keyframes ktFade{from{opacity:0}}
#mg-kit .k-card{background:linear-gradient(180deg,#fffdf6,#fff4dc);border:2px solid #d9a441;border-radius:16px;padding:22px 26px;min-width:340px;max-width:min(720px,92vw);max-height:86vh;overflow:auto;box-shadow:0 18px 50px rgba(40,20,0,.45);text-align:center}
#mg-kit .k-card h3{margin:0 0 6px;color:#a5621a;font-size:22px;letter-spacing:2px}
#mg-kit .k-card p{margin:6px 0;line-height:1.6}
#mg-kit .stars{font-size:34px;letter-spacing:6px;margin:6px 0}
#mg-kit .stars .off{filter:grayscale(1) brightness(.8);opacity:.5}
#mg-kit .notes{font-size:13.5px;color:#b5452a}
#mg-kit .mode2{display:flex;gap:16px;justify-content:center;margin:16px 0 8px;flex-wrap:wrap}
#mg-kit .mode2 button{width:230px;padding:16px 14px;border-radius:12px;border:2px solid #d9a441;background:#fff;color:#4a2f14;text-align:left}
#mg-kit .mode2 button:hover{background:#fff4dc}
#mg-kit .mode2 b{display:block;font-size:18px;color:#a5621a;margin-bottom:4px}
#mg-kit .mode2 span{font-size:13px;line-height:1.5;color:#6a5030}
#mg-kit .k-nights{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0 6px}
#mg-kit .k-nights button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 6px;border-radius:12px;border:2px solid #e5c37d;background:#fff;color:#4a2f14;cursor:pointer;transition:background .12s,transform .12s}
#mg-kit .k-nights button:hover:not(:disabled){background:#fff4dc;border-color:#d9a441;transform:translateY(-2px)}
#mg-kit .k-nights button.ok{background:linear-gradient(180deg,#fffbea,#fbecc0);border-color:#d9a441}
#mg-kit .k-nights button:disabled{opacity:.5;cursor:default;filter:grayscale(.6)}
#mg-kit .k-nights b{font-size:15px;color:#a5621a}
#mg-kit .k-nights i{font-style:normal;font-size:13px}
#mg-kit .k-nights small{font-size:11.5px;color:#8a6a3a}
#mg-kit .k-shoplist{display:flex;flex-direction:column;gap:8px;margin-top:10px;text-align:left}
#mg-kit .k-upg{display:flex;align-items:center;gap:12px;background:#fff;border:1.5px solid #ecd6a4;border-radius:12px;padding:8px 12px}
#mg-kit .k-upg>div{flex:1;min-width:0}
#mg-kit .k-upg .ic{font-size:28px}
#mg-kit .k-upg small{color:#a5621a;font-weight:bold}
#mg-kit .k-upg .d{font-size:12.5px;color:#6a5030;margin-top:2px}
#mg-kit .k-upg .max{font-size:13px;color:#3f9a4c;font-weight:bold}
#mg-kit .k-btn:disabled{opacity:.55;cursor:default;transform:none}
#mg-kit .goal-ok{color:#2f8a3e;font-weight:bold}
#mg-kit .combo{color:#d4561a;font-weight:bold;font-style:normal}
#mg-kit .k-goal{font-size:16px;border-radius:10px;padding:8px 12px;margin:8px auto;max-width:420px}
#mg-kit .k-goal.ok{background:#e6f5df;color:#2f6e2a}
#mg-kit .k-goal.no{background:#fbe6dc;color:#9a3a1a}
#mg-kit .dish4{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:14px 0 6px}
#mg-kit .dish4 button{border:2px solid #e5c37d;background:#fff;border-radius:14px;padding:10px 6px;color:#4a2f14;font-size:16px;font-weight:bold}
#mg-kit .dish4 button:hover{background:#fff4dc;border-color:#d9a441}
#mg-kit .dish4 img{display:block;width:100%;height:84px;object-fit:contain;margin-bottom:4px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.2))}
#mg-kit .dish4 small{display:block;font-weight:normal;font-size:12px;color:#8a6a3a;margin-top:2px}
#mg-kit .tog{display:inline-flex;align-items:center;gap:5px;font-size:13.5px;cursor:pointer;margin:2px 6px}
#mg-kit .tog input{width:15px;height:15px;accent-color:#e0952a}
#mg-kit .book{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;text-align:left;margin-top:10px}
#mg-kit .book .it2{background:#fff;border:1.5px solid #ecd6a4;border-radius:10px;padding:8px}
#mg-kit .book .th{position:relative;width:100%;aspect-ratio:1;background:radial-gradient(closest-side,#fff7e6,#f6e6c4);border-radius:8px;overflow:hidden}
#mg-kit .book b{color:#a5621a;font-size:14px;display:block;margin-top:4px}
#mg-kit .book p{margin:2px 0;font-size:12px;color:#6a5030}
#mg-kit input.nm,#mg-kit input.txt{background:#fff;border:1.5px solid #d9a441;border-radius:6px;color:#4a2f14;padding:6px 10px;font-size:15px;font-family:inherit;text-align:center}
#mg-kit input.nm{width:240px}#mg-kit input.txt{width:100%}
#mg-kit .k-stat{background:rgba(255,250,238,.92);border:1.5px solid #d9a441;border-radius:16px;padding:4px 12px;font-size:13px;text-align:center}
#mg-kit .k-counter{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0}
#mg-kit .k-seat{position:relative;flex:1;min-height:0;display:flex;gap:6px;background:rgba(255,250,238,.95);border:2px solid #e5c37d;border-radius:12px;padding:6px 8px 14px;cursor:pointer;box-shadow:0 4px 12px rgba(60,30,0,.25);animation:ktIn .4s ease-out;transition:border-color .2s,box-shadow .2s}
#mg-kit .k-seat.empty{background:rgba(255,250,238,.3);border-style:dashed;cursor:default;align-items:center;justify-content:center;color:#fff;text-shadow:0 1px 3px #000;font-size:13px;box-shadow:none;animation:none}
#mg-kit .k-seat.pick{border-color:#2fa34a;box-shadow:0 0 0 3px #7be08f,0 4px 12px rgba(60,30,0,.25)}
#mg-kit .k-seat.hurry{border-color:#e0582a}
#mg-kit .k-seat.hurry .k-time i{animation:ktBlink .5s infinite alternate}
@keyframes ktBlink{to{opacity:.35}}
#mg-kit .k-seat .who{width:36%;position:relative;display:flex;flex-direction:column;align-items:center;min-height:0}
#mg-kit .k-seat .who img{flex:1;min-height:0;max-width:100%;object-fit:contain;object-position:bottom;filter:drop-shadow(0 4px 6px rgba(0,0,0,.3));transition:filter .3s}
#mg-kit .k-seat .who b{font-size:12.5px;color:#7a4a12}
#mg-kit .k-seat .mood{position:absolute;right:-6px;top:-2px;font-size:24px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
#mg-kit .k-seat .want{flex:1;min-width:0;display:flex;flex-direction:column;background:#fff;border:1.5px solid #f0dcae;border-radius:12px;padding:3px;position:relative}
#mg-kit .k-seat .want::before{content:"";position:absolute;left:-8px;top:40%;border:7px solid transparent;border-right-color:#f0dcae;border-left:0}
#mg-kit .k-seat .pic{position:relative;flex:1;min-height:0;aspect-ratio:1;max-width:100%;margin:0 auto;background:radial-gradient(closest-side,#fff7e6,#fff 90%)}
#mg-kit .k-seat .pic.sushi .kt-pic{transform:translateY(-8%)}
#mg-kit .k-seat .pic.cake .kt-pic,#mg-kit .k-seat .pic.pancake .kt-pic{transform:scale(1.15) translateY(-6%)}
#mg-kit .k-seat .pic{overflow:hidden}
#mg-kit .k-seat .req{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;padding:1px 0}
#mg-kit .ri{position:relative;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px}
#mg-kit .ri img{max-width:100%;max-height:100%;object-fit:contain}
#mg-kit .ri i{width:17px;height:17px;border-radius:5px;border:1.5px solid #fff;box-shadow:0 0 0 1px #d7b980}
#mg-kit .ri em{position:absolute;right:-5px;bottom:-4px;font-style:normal;font-size:11px;font-weight:bold;color:#a5410a;background:#fff;border-radius:6px;padding:0 2px;line-height:1.2}
#mg-kit .ri.tx{width:auto;font-size:11px;background:#f6e5bd;border-radius:4px;padding:0 4px;height:20px;align-self:center}
#mg-kit .k-seat .k-time{position:absolute;left:8px;right:8px;bottom:4px;margin:0}
#mg-kit .k-seat.angry{animation:ktShake .1s 8;background:#ffe2d8;border-color:#d94b3a}
#mg-kit .k-seat.angry .who img{filter:drop-shadow(0 0 6px rgba(220,40,20,.6))}
@keyframes ktShake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
#mg-kit .k-seat.out{animation:ktOut .5s ease-in forwards}
#mg-kit .k-seat .fb{position:absolute;left:36%;right:6px;top:6px;bottom:6px;border-radius:10px;background:rgba(255,253,246,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;font-size:12.5px;padding:6px;line-height:1.35;animation:ktFade .2s}
#mg-kit .k-seat .fb .st{font-size:20px;letter-spacing:2px}
#mg-kit .k-seat .fb small{color:#b5452a;font-size:11.5px}
#mg-kit .k-seat .fb .off{filter:grayscale(1);opacity:.4}
#mg-kit .k-seat.angry .fb{background:rgba(255,226,216,.97);color:#a52a12}
#mg-kit .k-seat .fume{position:absolute;left:4px;top:-10px;font-size:28px;animation:ktFume .4s ease-in-out infinite alternate}
@keyframes ktFume{to{transform:translateY(-4px) scale(1.2)}}
#mg-kit .k-toast{position:absolute;left:50%;top:70px;transform:translateX(-50%);background:#fffaf0;border:1.5px solid #d9a441;border-radius:20px;padding:7px 18px;z-index:6;font-size:14px;animation:ktFade .2s;pointer-events:none;box-shadow:0 4px 12px rgba(60,30,0,.25)}
`;

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let root = null, st = null;
export const kitchenOpen = () => !!root;

export function openKitchen() {
  if (root) return;
  if (!document.getElementById('mg-kit-css')) { const s = el('style'); s.id = 'mg-kit-css'; s.textContent = CSS; document.head.append(s); }
  root = el('div'); root.id = 'mg-kit';
  document.body.append(root);
  st = { mode: null, d: null, coins: lsGet(COIN_KEY, 0), timers: [], cook: null, tool: null, pick: lsGet(DISH_KEY, DISHES.slice()) };
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKeyUp, true);
  play('plate', { vol: 0.5 });
  menu();
}
function closeKitchen() {
  if (!root) return;
  stopCook(); clearTimers();
  removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true);
  const r = root;
  setTimeout(() => { r.remove(); root = null; st = null; }, 0); // let other Esc listeners still see the modal this tick
}
function onKey(e) {
  if (e.code === 'Escape') {
    e.stopPropagation();
    const pop = root.querySelector('.k-pop[data-esc]');
    if (pop) pop.remove(); else if (st.cook) stopCook(true); else if (st.mode) menu(); else closeKitchen();
  } else if (e.code === 'Space' && st.cook && !e.repeat && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); e.stopPropagation(); cookAction(); }
}
function onKeyUp() { /* holds are pointer-driven */ }
function clearTimers() { st?.timers.forEach((t) => clearInterval(t)); if (st) st.timers = []; }
function toast(msg) { root.querySelector('.k-toast')?.remove(); const t = el('div', 'k-toast', msg); root.append(t); setTimeout(() => t.remove(), 1700); }
function topbar(title) {
  return `<div class="k-top"><span class="k-title">✦ ${title} ✦</span><span class="k-sp"></span>
    <span class="k-coin">🪙 <b data-coins>${st.coins}</b></span>
    ${st.mode ? `<button class="k-btn" data-a="menu">${T('换模式', 'Modes')}</button>` : ''}
    <button class="k-btn k-x" data-a="close" title="Esc">✕</button></div>`;
}
function wireTop() {
  root.querySelector('[data-a=close]').onclick = () => { play('click', { vol: 0.45 }); closeKitchen(); };
  const m = root.querySelector('[data-a=menu]'); if (m) m.onclick = () => { play('click', { vol: 0.45 }); menu(); };
}

// ---------- menus ----------
function menu() {
  clearTimers(); stopCook();
  st.mode = null; st.d = null; st.tool = null;
  root.innerHTML = topbar(T('海景厨房 · 下厨', 'Galley · Cooking')) + `
    <div class="k-pop" style="background:rgba(40,20,4,.2)"><div class="k-card">
      <div style="display:flex;gap:16px;align-items:center;text-align:left">
        <img src="assets/portraits/npc_chef_chibi.png" style="height:130px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35))">
        <div><h3 style="text-align:left">${T('主厨马可', 'Chef Marco')}</h3>
        <p>${T('Ciao！想进厨房露一手？围裙给你。<br>是自己随便做着玩，还是帮我接客人的单？', 'Ciao! Want to show off in my kitchen? Here is an apron.<br>Cook whatever you like, or help me with the orders?')}</p></div>
      </div>
      <div class="mode2">
        <button data-m="free"><b>🎨 ${T('自由创作', 'Free Cooking')}</b><span>${T('不限时、食材随便用，做一份最好看的，拍照收进相册。', 'No timer, any ingredients. Make the prettiest plate and keep a photo in your album.')}</span></button>
        <button data-m="order"><b>🧾 ${T('接单营业', 'Take Orders')}</b><span>${T('客人陆续来点菜，各有倒计时，照着成品图做。一晚比一晚忙，赚够目标解锁下一晚，金币可以买升级。', 'Guests drop in, each with a countdown — cook what they picture. Every night is busier; hit the goal to unlock the next and spend coins on upgrades.')}</span></button>
      </div>
      <div style="font-size:13.5px">${T('营业时做哪些菜：', 'Dishes on the menu: ')}${DISHES.map((k) => `<label class="tog"><input type="checkbox" data-pk="${k}" ${st.pick.includes(k) ? 'checked' : ''}>${DISH[k].n}</label>`).join('')}</div>
      <p style="font-size:12.5px;color:#8a6a3a;margin-top:10px">${T('最佳营业纪录', 'Best shift')}：🪙 ${lsGet(BEST_KEY, 0)} · ${T('相册', 'Album')} ${lsGet(ALBUM_KEY, []).length} · <a href="#" data-a="album" style="color:#a5621a">${T('打开相册', 'Open album')}</a></p>
    </div></div>`;
  wireTop();
  root.querySelectorAll('[data-pk]').forEach((c) => c.onchange = () => {
    st.pick = DISHES.filter((k) => root.querySelector(`[data-pk=${k}]`).checked);
    if (!st.pick.length) { c.checked = true; st.pick = [c.dataset.pk]; }
    lsSet(DISH_KEY, st.pick);
  });
  root.querySelector('[data-a=album]').onclick = (e) => { e.preventDefault(); play('pageFlip', { vol: 0.5 }); album(); };
  root.querySelector('[data-m=free]').onclick = () => { play('click', { vol: 0.45 }); chooseDish(); };
  root.querySelector('[data-m=order]').onclick = () => { play('click', { vol: 0.45 }); nights(); };
  const mp = root.querySelector('.k-pop'); mp.addEventListener('click', (e) => { if (e.target === mp) closeKitchen(); });   // tap outside the card to leave
}
function chooseDish() {
  const pop = el('div', 'k-pop'); pop.dataset.esc = '1';
  const sub = { toast: T('烤面包、抹酱、摆配料', 'Toast, spread, top'), pancake: T('倒面糊、翻面、叠起来', 'Pour, flip, stack'), cake: T('叠蛋糕胚、抹奶油、装饰', 'Stack, frost, decorate'), sushi: T('捏饭团、放鱼生、卷寿司', 'Press, top, roll') };
  pop.innerHTML = `<div class="k-card"><h3>${T('今天做什么？', 'What shall we make?')}</h3>
    <div class="dish4">${DISHES.map((k) => `<button data-dish="${k}"><img src="${A + DISH[k].icon}.png">${DISH[k].n}<small>${sub[k]}</small></button>`).join('')}</div></div>`;
  root.append(pop);
  pop.querySelectorAll('[data-dish]').forEach((b) => b.onclick = () => { play('select', { vol: 0.5 }); pop.remove(); startFree(b.dataset.dish); });
}

// ---------- workbench ----------
function bench(leftHTML) {
  const d = st.d, free = st.mode === 'free';
  root.innerHTML = topbar(free ? T('自由创作', 'Free Cooking') : T('接单营业', 'Taking Orders')) + `
    <div class="k-main">
      <div class="k-left">${leftHTML}</div>
      <div class="k-mid">
        <div class="k-dishes">${DISHES.map((k) => `<button class="chip${k === d.dish ? ' on' : ''}" data-dish="${k}"><img src="${A + DISH[k].icon}.png">${DISH[k].n}</button>`).join('')}</div>
        <div class="k-stage" data-stage>
          <div class="k-layer" data-base></div>
          <div class="k-layer" data-items style="z-index:6"></div>
          <div class="k-cook" data-cook></div>
          <div class="k-hint" data-hint></div>
        </div>
        <div class="k-acts" data-acts></div>
      </div>
      <div class="k-right" data-panel></div>
    </div>`;
  wireTop();
  root.querySelectorAll('[data-dish]').forEach((b) => b.onclick = () => {
    if (b.dataset.dish === st.d.dish || st.cook) return;
    const swap = () => {
      play('select', { vol: 0.5 });
      if (free) return startFree(b.dataset.dish);
      st.d = fresh(b.dataset.dish); st.tool = null; if (st.shift) st.shift.pick = false; bench(counterHTML()); st.shift.seats.forEach((_, i) => renderSeat(i));
    };
    if (st.d.items.length || st.d.breadIn || st.d.cakes.length || st.d.layers.length) confirmPop(T('换一道菜会清空现在这份，确定吗？', 'Switching dish clears this plate. Sure?'), swap); else swap();
  });
  const stage = root.querySelector('[data-stage]');
  stage.addEventListener('pointerdown', onStageDown);
  stage.addEventListener('dblclick', onStageDbl);
  stage.addEventListener('wheel', onStageWheel, { passive: false });
  st.canvas = null;
  if (d.dish === 'toast') setupSpread();
  panel(); draw();
  if (st.mode === 'order' && st.shift) st.shift.seats.forEach((_, i) => renderSeat(i));
}
function confirmPop(msg, yes) {
  const pop = el('div', 'k-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="k-card"><p>${msg}</p><div style="display:flex;gap:10px;justify-content:center;margin-top:12px"><button class="k-btn gold" data-y>${T('确定', 'Yes')}</button><button class="k-btn" data-n>${T('取消', 'Cancel')}</button></div></div>`;
  root.append(pop);
  pop.querySelector('[data-y]').onclick = () => { pop.remove(); yes(); };
  pop.querySelector('[data-n]').onclick = () => pop.remove();
}

function draw() {
  if (!root || !st.d) return;
  const d = st.d, L = dishLayers(d);
  root.querySelector('[data-base]').innerHTML = L.base;
  root.querySelector('[data-items]').innerHTML = itemsHTML(d, true) + L.top;
  if (st.canvas) { st.canvas.style.display = d.breadIn ? '' : 'none'; if (d.breadIn && st.maskSrc !== breadSrc(d)) setupMask(breadSrc(d)); }
  const hint = root.querySelector('[data-hint]');
  hint.textContent = st.cook ? '' : hintText(d);
  const acts = root.querySelector('[data-acts]');
  if (!st.cook) {
    acts.__html = null; acts.innerHTML = `<button class="k-btn" data-a="undo">↩ ${T('撤销', 'Undo')}</button><button class="k-btn" data-a="reset">🗑 ${T('重来', 'Start over')}</button>
      <button class="k-btn gold" data-a="done">${st.mode === 'free' ? T('📸 完成', '📸 Done') : T('🛎 上菜', '🛎 Serve')}</button>`;
    acts.querySelector('[data-a=undo]').onclick = undo;
    acts.querySelector('[data-a=reset]').onclick = () => confirmPop(T('清空这一份重新做？', 'Clear the plate and start over?'), () => { const k = d.dish; st.d = fresh(k); st.tool = null; play('pot', { vol: 0.4 }); bench(leftNow()); });
    acts.querySelector('[data-a=done]').onclick = () => (st.mode === 'free' ? finishFree() : serve());
  }
  root.querySelectorAll('[data-top]').forEach((c) => c.classList.toggle('on', d.items.some((it) => it.k === c.dataset.top)));
}
function hintText(d) {
  if (d.dish === 'toast') return !d.breadIn ? T('先把面包放进烤面包机', 'Start by toasting the bread') : st.tool ? T('在面包上按住拖动来抹酱', 'Drag on the bread to spread') : T('拖动配料可以挪位置，双击拿掉，滚轮旋转', 'Drag toppings to move, double-click to remove, wheel to rotate');
  if (d.dish === 'pancake') return !d.cakes.length ? T('按住「倒面糊」开始煎第一片', 'Hold "Pour batter" for the first pancake') : T('拖动配料可以挪位置，双击拿掉', 'Drag toppings to move, double-click to remove');
  if (d.dish === 'cake') return !d.layers.length ? T('先选一块蛋糕胚放上蛋糕台', 'Put a sponge on the stand first') : !d.frost ? T('叠好蛋糕胚，再抹奶油', 'Stack sponges, then frost') : T('摆上装饰，拖动可以挪位置', 'Add decorations; drag to move');
  return d.items.some((it) => it.pending) ? T('给饭团选一样鱼生', 'Choose a topping for the rice') : T('按住「捏饭团」，或者卷一条寿司卷', 'Hold "Press rice", or roll a maki');
}
function leftNow() { return st.mode === 'free' ? freeLeft() : counterHTML(); }

// ---------- right panel per dish ----------
const topCard = (k) => `<div class="card" data-top="${k}"><img src="${imgSrc(k)}"><div>${TOP[k].n}</div></div>`;
function panel() {
  const d = st.d, p = root.querySelector('[data-panel]'), D = DISH[d.dish];
  let h = '';
  if (d.dish === 'toast') {
    h = `<h5>① ${T('烤面包', 'Toast')}<small>${T('在金黄区按「弹起」或空格', 'pop it in the golden zone (Space)')}</small></h5>
      <div class="grid"><div class="card" data-act="toast"><img src="${A}kitchen_tools/toaster.png"><div>${T('放进烤面包机', 'Into the toaster')}</div></div>
      <div class="card" data-act="rawbread"><img src="${A}toast/bread_raw.png"><div>${T('不烤，直接用', 'Use it untoasted')}</div></div></div>
      <h5>② ${T('抹酱', 'Spread')}<small>${T('选一种，在面包上拖动', 'pick, then drag on bread')}</small></h5>
      <div class="grid">${Object.entries(SPREAD).map(([k, s]) => `<div class="card" data-spread="${k}"><span class="dot" style="background:radial-gradient(circle at 35% 30%,${s.hi},${s.c} 60%)"></span><div>${s.n}</div></div>`).join('')}
        <div class="card" data-act="wipe"><div class="sw">🧽</div><div>${T('擦掉', 'Wipe')}</div></div></div>
      <h5>③ ${T('配料', 'Toppings')}<small>${T('点一下放上去', 'tap to add')}</small></h5>
      <div class="grid">${D.tops.map(topCard).join('')}</div>
      <h5>④ ${T('淋酱 / 撒粉', 'Drizzle & dust')}</h5>
      <div class="grid">${['honey', 'maple', 'choc'].map((k) => `<div class="card" data-driz="${k}"><span class="dot" style="background:${DRIZ[k].c}"></span><div>${DRIZ[k].n}</div></div>`).join('')}
        <div class="card" data-sugar="1"><div class="sw">❄️</div><div>${T('糖粉', 'Icing sugar')}</div></div><div class="card" data-sugar="2"><div class="sw">🌈</div><div>${T('彩色糖针', 'Sprinkles')}</div></div></div>`;
  } else if (d.dish === 'pancake') {
    h = `<h5>① ${T('煎松饼', 'Cook')}<small>${T('最多叠 4 片', 'up to 4')}</small></h5>
      <div class="grid"><div class="card" data-hold="pour"><img src="${A}kitchen_tools/pan.png"><div>${T('按住倒面糊', 'Hold to pour batter')}</div></div></div>
      <p class="k-note">${T('按住越久松饼越大。松开后开始煎：冒泡变金黄时按「翻面」，另一面也金黄了就「出锅」。空格也可以。', 'Hold longer for a bigger pancake. Release to cook: flip when golden, then take it out when the other side is golden too. Space works too.')}</p>
      <h5>② ${T('配料', 'Toppings')}<small>${T('点一下放到最上面', 'tap to add on top')}</small></h5>
      <div class="grid">${D.tops.map(topCard).join('')}</div>
      <h5>③ ${T('淋酱', 'Syrup')}<small>${T('再点一次取消', 'tap again to remove')}</small></h5>
      <div class="grid">${Object.entries(DRIZ).map(([k, z]) => `<div class="card" data-syrup="${k}"><span class="dot" style="background:${z.c}"></span><div>${z.n}</div></div>`).join('')}</div>`;
  } else if (d.dish === 'cake') {
    h = `<h5>① ${T('蛋糕胚', 'Sponges')}<small>${T('最多 3 层，要在抹奶油之前', 'up to 3, before frosting')}</small></h5>
      <div class="grid">${Object.entries(SPONGE).map(([k, s]) => `<div class="card" data-sponge="${k}"><img src="${A + s.img}.png"><div>${s.n}</div></div>`).join('')}</div>
      <h5>② ${T('抹奶油', 'Frosting')}</h5>
      <div class="grid">${Object.entries(FROST).map(([k, f]) => `<div class="card" data-frost="${k}"><span class="dot" style="background:radial-gradient(circle at 35% 30%,#fff,${f.c} 55%,${f.d})"></span><div>${f.n}</div></div>`).join('')}</div>
      <h5>③ ${T('裱花边', 'Piped border')}<small>${T('再点一次取消', 'tap again to remove')}</small></h5>
      <div class="grid">${Object.entries(FROST).map(([k, f]) => `<div class="card" data-pipe="${k}"><span class="dot" style="background:radial-gradient(circle,${f.c} 30%,${f.d} 31%,${f.c} 45%,${f.d} 46%,${f.c} 60%)"></span><div>${f.n}</div></div>`).join('')}</div>
      <h5>④ ${T('装饰', 'Decorations')}<small>${T('点一下放上去', 'tap to add')}</small></h5>
      <div class="grid">${D.tops.map(topCard).join('')}</div>
      <h5>⑤ ${T('字牌上写什么', 'Plaque text')}</h5>
      <input class="txt" data-text maxlength="8" placeholder="${T('例如：生日快乐', 'e.g. Happy Birthday')}" value="${esc(d.text)}">`;
  } else {
    h = `<h5>① ${T('捏饭团', 'Press rice')}<small>${T('松手时落在金黄区刚好', 'release in the golden zone')}</small></h5>
      <div class="grid"><div class="card" data-hold="rice"><img src="${A}sushi/rice.png"><div>${T('按住捏饭团', 'Hold to press rice')}</div></div>
        <div class="card" data-act="maki"><img src="${A}kitchen_tools/sushi_mat.png"><div>${T('卷寿司卷（2 块）', 'Roll maki (2 pcs)')}</div></div></div>
      <h5>② ${T('放鱼生', 'Topping')}<small>${T('给刚捏好的饭团', 'for the fresh rice ball')}</small></h5>
      <div class="grid">${FISH.map((k) => `<div class="card" data-fish="${k}"><img src="${A + RAW[k]}.png"><div>${TOP[k].n}</div></div>`).join('')}</div>
      <h5>③ ${T('配菜', 'On the side')}</h5>
      <div class="grid"><div class="card" data-act="wasabi"><img src="${A}sushi/wasabi_ginger.png"><div>${TOP.wasabi.n}</div></div></div>
      <p class="k-note">${T('最多 8 块。拖动可以重新摆盘，双击拿掉。', 'Up to 8 pieces. Drag to arrange, double-click to remove.')}</p>`;
  }
  p.innerHTML = h;
  wirePanel(p);
  syncPanel();
}
function syncPanel() {
  const d = st.d, p = root.querySelector('[data-panel]');
  if (!p) return;
  p.querySelectorAll('[data-spread]').forEach((c) => { c.classList.toggle('on', st.tool === c.dataset.spread); c.classList.toggle('off', !d.breadIn); });
  p.querySelectorAll('[data-driz]').forEach((c) => c.classList.toggle('on', d.drizzle === c.dataset.driz));
  p.querySelectorAll('[data-sugar]').forEach((c) => c.classList.toggle('on', d.sugar === +c.dataset.sugar));
  p.querySelectorAll('[data-syrup]').forEach((c) => c.classList.toggle('on', d.syrup === c.dataset.syrup));
  p.querySelectorAll('[data-sponge]').forEach((c) => c.classList.toggle('off', !!d.frost || d.layers.length >= 3));
  p.querySelectorAll('[data-frost]').forEach((c) => { c.classList.toggle('on', d.frost === c.dataset.frost); c.classList.toggle('off', !d.layers.length); });
  p.querySelectorAll('[data-pipe]').forEach((c) => { c.classList.toggle('on', d.pipe === c.dataset.pipe); c.classList.toggle('off', !d.frost); });
  p.querySelectorAll('[data-fish]').forEach((c) => c.classList.toggle('off', !d.items.some((it) => it.pending)));
  p.querySelector('[data-act=wasabi]')?.classList.toggle('on', !!d.wasabi);
  root.querySelector('[data-stage]')?.classList.toggle('paint', !!st.tool);
}
function wirePanel(p) {
  const d = st.d;
  p.querySelectorAll('[data-top]').forEach((c) => c.onclick = () => addTop(c.dataset.top));
  p.querySelector('[data-act=toast]')?.addEventListener('click', () => startCook('toast'));
  p.querySelector('[data-act=rawbread]')?.addEventListener('click', () => { d.breadIn = true; d.toast = null; play('plate', { vol: 0.5 }); after(); });
  p.querySelectorAll('[data-spread]').forEach((c) => c.onclick = () => {
    if (!d.breadIn) { toast(T('先准备好面包', 'Get the bread ready first')); return; }
    st.tool = st.tool === c.dataset.spread ? null : c.dataset.spread; KS.fx(st.tool ? 'spreadPick' : 'remove'); syncPanel(); draw();
  });
  p.querySelector('[data-act=wipe]')?.addEventListener('click', () => { clearSpread(); KS.fx('wipe'); after(); });
  p.querySelectorAll('[data-driz]').forEach((c) => c.onclick = () => { if (!d.breadIn) return toast(T('先准备好面包', 'Get the bread ready first')); d.drizzle = d.drizzle === c.dataset.driz ? null : c.dataset.driz; d.seed++; KS.fx(d.drizzle ? 'squirt' : 'remove'); after(); });
  p.querySelectorAll('[data-sugar]').forEach((c) => c.onclick = () => { if (!d.breadIn) return toast(T('先准备好面包', 'Get the bread ready first')); d.sugar = d.sugar === +c.dataset.sugar ? 0 : +c.dataset.sugar; KS.fx(d.sugar ? 'shake' : 'remove'); after(); });
  p.querySelectorAll('[data-syrup]').forEach((c) => c.onclick = () => { if (!d.cakes.length) return toast(T('先煎一片松饼', 'Cook a pancake first')); d.syrup = d.syrup === c.dataset.syrup ? null : c.dataset.syrup; d.seed++; KS.fx(d.syrup ? 'squirt' : 'remove'); after(); });
  p.querySelectorAll('[data-sponge]').forEach((c) => c.onclick = () => {
    if (d.frost) return toast(T('已经抹了奶油，不能再加蛋糕胚', 'Already frosted — no more sponges'));
    if (d.layers.length >= 3) return toast(T('最多 3 层', 'Three layers at most'));
    d.layers.push(c.dataset.sponge); liftItems(); KS.fx('sponge'); after();
  });
  p.querySelectorAll('[data-frost]').forEach((c) => c.onclick = () => {
    if (!d.layers.length) return toast(T('先放蛋糕胚', 'Add a sponge first'));
    d.frost = c.dataset.frost; liftItems(); KS.fx('frost'); after();
  });
  p.querySelectorAll('[data-pipe]').forEach((c) => c.onclick = () => { if (!d.frost) return toast(T('先抹奶油', 'Frost it first')); d.pipe = d.pipe === c.dataset.pipe ? null : c.dataset.pipe; KS.fx(d.pipe ? 'pipe' : 'remove'); after(); });
  p.querySelector('[data-text]')?.addEventListener('input', (e) => { d.text = e.target.value.trim(); draw(); });
  p.querySelectorAll('[data-hold]').forEach((c) => c.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (st.cook) return;
    if (c.dataset.hold === 'pour' && d.cakes.length >= 4) return toast(T('盘子叠满了', 'The plate is full'));
    if (c.dataset.hold === 'rice') {
      if (d.items.some((it) => it.pending)) return toast(T('先给刚才的饭团放鱼生', 'Top the last rice ball first'));
      if (pieceCount() >= 8) return toast(T('砧板摆满了', 'The board is full'));
    }
    c.classList.add('hold');
    const up = () => { c.classList.remove('hold'); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); releaseHold(); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    startCook(c.dataset.hold);
  }));
  p.querySelectorAll('[data-fish]').forEach((c) => c.onclick = () => {
    const it = d.items.find((x) => x.pending);
    if (!it) return toast(T('先捏一个饭团', 'Press a rice ball first'));
    it.k = c.dataset.fish; delete it.pending; const sp = sushiSpot(d, it.k, it); if (sp) moveTo(d, it, sp); KS.fx('fish'); after();
  });
  p.querySelector('[data-act=maki]')?.addEventListener('click', () => {
    if (st.cook) return;
    if (pieceCount() + 2 > 8) return toast(T('砧板摆满了', 'The board is full'));
    startCook('maki');
  });
  p.querySelector('[data-act=wasabi]')?.addEventListener('click', () => {
    d.wasabi = d.wasabi ? 0 : 1;
    const i = d.items.findIndex((it) => it.k === 'wasabi');
    if (d.wasabi && i < 0) { const w = { k: 'wasabi', x: 84, y: 68, r: 0 }; d.items.push(w); const sp = sushiSpot(d, 'wasabi', w); if (sp) moveTo(d, w, sp); } else if (!d.wasabi && i >= 0) d.items.splice(i, 1);
    KS.fx(d.wasabi ? 'wasabi' : 'remove'); after();
  });
}
const pieceCount = () => st.d.items.filter((it) => it.k !== 'wasabi').length;
function after() { syncPanel(); draw(); }

// keep toppings sitting on the (new) top surface when the cake grows
function liftItems() {
  const d = st.d, a = area(d);
  d.items.forEach((it) => { it.y = a.cy + (it.dy || 0); });
}
function addTop(k) {
  const d = st.d;
  if (d.dish === 'toast' && !d.breadIn) return toast(T('先准备好面包', 'Get the bread ready first'));
  if (d.dish === 'pancake' && !d.cakes.length) return toast(T('先煎一片松饼', 'Cook a pancake first'));
  if (d.dish === 'cake' && !d.layers.length) return toast(T('先放蛋糕胚', 'Add a sponge first'));
  if (d.items.length >= 24) return toast(T('放不下啦', 'No more room'));
  // best of a few random spots: the one furthest from what is already there
  const a = area(d); let best = null;
  for (let n = 0; n < 10; n++) {
    const t = Math.random() * Math.PI * 2, q = Math.sqrt(Math.random()) * 0.85, x = a.cx + Math.cos(t) * a.rx * q, y = a.cy + Math.sin(t) * a.ry * q;
    const gap = d.items.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, (o.y - y) * (a.rx / Math.max(1, a.ry)))), 999);
    if (!best || gap > best.gap) best = { x, y, gap };
  }
  const it = { k, x: best.x, y: best.y, r: d.dish === 'toast' ? Math.round(Math.random() * 60 - 30) : Math.round(Math.random() * 16 - 8) };
  const spot = orderSpot(d, k, a);
  if (spot) { it.x = spot.x; it.y = spot.y; it.r = 0; }
  if (k === 'plaque') { it.x = 50; it.y = a.cy + a.ry * 0.2; it.r = 0; if (!d.text) toast(T('在右边下方写上字牌的内容', 'Type the plaque text at the bottom right')); }
  if (k === 'candle') it.r = 0;
  it.dy = it.y - a.cy;
  d.items.push(it);
  KS.topFx(k);
  draw();
}
// order mode: the most impatient guest who wants this topping on this dish decides where it goes
function orderSpot(d, k, a) {
  if (st.mode !== 'order' || !st.shift) return null;
  const want = st.shift.seats.filter((c) => c && !c.gone && c.o.dish === d.dish && (c.o.tops || []).includes(k)).sort((x, y) => x.left - y.left)[0];
  if (!want) return null;
  const tops = want.o.tops, have = d.items.filter((it) => it.k === k).length;
  let i = -1; for (let n = 0, j = 0; j < tops.length; j++) if (tops[j] === k && n++ === have) { i = j; break; }
  if (i < 0) return null;                        // already has as many as the guest asked for
  return ringPos(a, i, tops.length);
}
function undo() {
  const d = st.d;
  if (st.cook) return;
  if (d.items.length) { const it = d.items.pop(); if (it.k === 'wasabi') d.wasabi = 0; }
  else if (d.dish === 'toast' && (d.drizzle || d.sugar)) { d.drizzle = null; d.sugar = 0; }
  else if (d.dish === 'toast' && d.spread) clearSpread();
  else if (d.dish === 'pancake' && d.syrup) d.syrup = null;
  else if (d.dish === 'pancake' && d.cakes.length) d.cakes.pop();
  else if (d.dish === 'cake' && d.pipe) d.pipe = null;
  else if (d.dish === 'cake' && d.frost) d.frost = null;
  else if (d.dish === 'cake' && d.layers.length) d.layers.pop();
  else if (d.dish === 'toast' && d.breadIn) { d.breadIn = false; d.toast = null; }
  else return;
  play('click', { vol: 0.4 }); after();
}

// ---------- drag / remove / rotate placed items ----------
function onStageDown(e) {
  const d = st.d;
  if (st.cook) return;
  if (st.tool && d.dish === 'toast') return paintStart(e);
  const n = e.target.closest('.it.live'); if (!n) return;
  e.preventDefault();
  const i = +n.dataset.i, it = d.items[i], stage = root.querySelector('[data-stage]'), R = stage.getBoundingClientRect();
  const ox = it.x - ((e.clientX - R.left) / R.width) * 100, oy = it.y - ((e.clientY - R.top) / R.height) * 100;
  n.classList.add('drag'); n.setPointerCapture(e.pointerId);
  let moved = false;
  const mv = (ev) => {
    moved = true;
    it.x = ((ev.clientX - R.left) / R.width) * 100 + ox; it.y = ((ev.clientY - R.top) / R.height) * 100 + oy;
    n.style.left = it.x + '%'; n.style.top = it.y + '%';
  };
  const up = () => {
    n.removeEventListener('pointermove', mv); n.removeEventListener('pointerup', up); n.removeEventListener('pointercancel', up);
    if (!moved) { draw(); return; }
    if (it.x < -2 || it.x > 102 || it.y < -2 || it.y > 104) { d.items.splice(i, 1); if (it.k === 'wasabi') d.wasabi = 0; if (it.pending) toast(T('饭团拿掉了', 'Rice ball removed')); else toast(T('拿掉了', 'Removed')); KS.fx('remove'); }
    else { it.dy = it.y - area(d).cy; KS.fx('tap'); }
    after();
  };
  n.addEventListener('pointermove', mv); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
}
function onStageDbl(e) {
  const n = e.target.closest('.it.live'); if (!n || st.cook) return;
  const it = st.d.items.splice(+n.dataset.i, 1)[0];
  if (it?.k === 'wasabi') st.d.wasabi = 0;
  KS.fx('remove'); after();
}
function onStageWheel(e) {
  const n = e.target.closest('.it.live'); if (!n || st.cook) return;
  e.preventDefault();
  const it = st.d.items[+n.dataset.i]; it.r = ((it.r || 0) + (e.deltaY > 0 ? 12 : -12)) % 360;
  n.style.transform = n.style.transform.replace(/rotate\([^)]*\)/, `rotate(${it.r}deg)`);
}

// ---------- spreading (toast) ----------
const CW = 320;
function setupSpread() {
  const stage = root.querySelector('[data-stage]'), c = el('canvas', 'kt-spread');
  c.width = c.height = CW;
  Object.assign(c.style, { left: TOAST_BOX.x + '%', top: TOAST_BOX.y + '%', width: TOAST_BOX.w + '%', height: TOAST_BOX.h + '%' });
  stage.insertBefore(c, stage.querySelector('[data-items]'));
  st.canvas = c;
  const ctx = c.getContext('2d');
  if (st.d.spread?.url) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, CW, CW); im.src = st.d.spread.url; }
  st.maskSrc = null;
}
const breadSrc = (d) => A + 'toast/' + (d.toast == null || d.toast < 0.3 ? 'bread_raw' : 'bread_toasted') + '.png';
// mask = the shape of the bread on the plate, shrunk a little to keep the crust clean
function setupMask(src) {
  st.maskSrc = src; st.mask = null;
  const m = document.createElement('canvas'); m.width = m.height = CW;
  const im = new Image();
  im.onload = () => {
    if (!st || st.maskSrc !== src) return;
    const s = Math.min(CW / im.width, CW / im.height), w = im.width * s, h = im.height * s, k = 0.84;
    m.getContext('2d').drawImage(im, (CW - w * k) / 2, (CW - h * k) / 2 - 3, w * k, h * k);
    st.mask = m;
    const md = m.getContext('2d').getImageData(0, 0, CW, CW).data; let n = 0; for (let i = 3; i < md.length; i += 16) if (md[i] > 128) n++;
    st.maskN = n;
    const ctx = st.canvas?.getContext('2d');
    if (ctx) { ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(m, 0, 0); ctx.globalCompositeOperation = 'source-over'; }
  };
  im.src = src;
}
function paintStart(e) {
  const d = st.d, c = st.canvas;
  if (!c || !st.mask || !d.breadIn) return;
  e.preventDefault();
  const ctx = c.getContext('2d'), S = SPREAD[st.tool];
  const R = c.getBoundingClientRect();
  const dab = (ev) => {
    const x = ((ev.clientX - R.left) / R.width) * CW, y = ((ev.clientY - R.top) / R.height) * CW;
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, 20);
    g.addColorStop(0, S.hi); g.addColorStop(0.45, S.c); g.addColorStop(1, S.c + '00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(st.mask, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };
  dab(e);
  const stage = root.querySelector('[data-stage]');
  stage.setPointerCapture(e.pointerId);
  const knife = KS.loop('spread'); let lx = e.clientX, ly = e.clientY, lt = performance.now();
  const mv = (ev) => {
    dab(ev);
    const now = performance.now(), sp = Math.hypot(ev.clientX - lx, ev.clientY - ly) / Math.max(8, now - lt);   // px per ms
    lx = ev.clientX; ly = ev.clientY; lt = now; knife.set(Math.min(1, sp / 1.2));
  };
  const up = () => {
    knife.stop();
    stage.removeEventListener('pointermove', mv); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up);
    const px = ctx.getImageData(0, 0, CW, CW).data; let n = 0; for (let i = 3; i < px.length; i += 16) if (px[i] > 90) n++;
    d.spread = { k: st.tool, cov: clamp(n / (st.maskN || 1)), url: c.toDataURL('image/webp', 0.8) };
    after();
  };
  stage.addEventListener('pointermove', mv); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
}
function clearSpread() { st.d.spread = null; st.canvas?.getContext('2d').clearRect(0, 0, CW, CW); }

// ---------- cooking: toaster, pan, rice, maki ----------
// st.cook = { kind, phase, v, ... } — ticks at 25 fps, drawn in the [data-cook] overlay
function startCook(kind) {
  const d = st.d;
  if (st.cook) return;
  if (kind === 'toast' && d.breadIn) return toast(T('盘子里已经有面包了，先撤销或重来', 'There is already bread — undo or start over'));
  st.tool = null; syncPanel();
  st.cook = { kind, phase: kind === 'pour' ? 'pour' : kind === 'rice' ? 'press' : kind === 'maki' ? 'roll' : 'cook', v: 0, s: 0.55, t0: performance.now() };
  root.querySelector('[data-stage]').classList.add('cooking');
  if (kind === 'toast') { KS.fx('lever'); st.cook.snd = KS.loop('toaster'); }
  if (kind === 'pour') st.cook.snd = KS.loop('pour');
  if (kind === 'rice') st.cook.snd = KS.loop('rice');
  if (kind === 'maki') KS.fx('mat');
  let last = performance.now();
  const tick = setInterval(() => {
    if (!root || !st.cook) return clearInterval(tick);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000) * (st.mode === 'order' ? 1 + 0.15 * upg().fire : 1); last = now;   // 大火力 upgrade
    const c = st.cook;
    if (c.phase === 'pour') c.s = Math.min(1.08, c.s + dt * 0.32);
    else if (c.phase === 'press') c.v = Math.min(1, c.v + dt * 0.42);
    else if (c.phase === 'roll') { if (now - c.t0 > 1250) return finishMaki(); }
    else if (c.phase === 'cook' || c.phase === 'a' || c.phase === 'b') {
      c.v = Math.min(1.05, c.v + dt / (kind === 'toast' ? 6 : 4.6));
      if (c.v >= 1.05 && kind === 'toast') return cookAction();
      c.snd?.set(kind === 'toast' ? c.v : 0.25 + c.v * 0.75);   // hotter as it browns
    }
    drawCook();
  }, 40);
  st.cook.tick = tick;
  drawCook(); draw();
}
function releaseHold() {
  const c = st.cook; if (!c) return;
  if (c.phase === 'pour') { c.phase = 'a'; c.v = 0; c.snd?.stop(); c.snd = KS.loop('sizzle'); drawCook(); }
  else if (c.phase === 'press') finishRice();
}
function cookAction() {          // the gold button / Space
  const c = st.cook, d = st.d; if (!c) return;
  if (c.kind === 'toast') {
    d.toast = c.v; d.breadIn = true; c.snd?.stop(); c.snd = null; KS.fx('pop');
    c.phase = 'pop'; drawCook();
    setTimeout(() => { stopCook(); toast(T('面包', 'Bread: ') + cookWord(d.toast)); }, 650);
  } else if (c.kind === 'pour') {
    if (c.phase === 'a') { c.a = c.v; c.v = 0; c.phase = 'b'; KS.fx('flip'); c.flip = performance.now(); drawCook(); }
    else if (c.phase === 'b') {
      d.cakes.push({ s: c.s, a: c.a, b: c.v }); KS.fx('plateCake');
      liftPancakeItems();
      const msg = T('松饼', 'Pancake: ') + cookWord((c.a + c.v) / 2);
      stopCook(); toast(msg);
    }
  }
}
function liftPancakeItems() { const d = st.d, a = area(d); d.items.forEach((it) => { it.y = a.cy + clamp(it.dy || 0, -a.ry, a.ry); }); }
function finishRice() {
  const d = st.d, c = st.cook, q = riceQ(c.v);
  const slot = SLOTS.find(([x, y]) => !d.items.some((it) => Math.abs(it.x - x) < 6 && Math.abs(it.y - y) < 6)) || [50, 62];
  const rice = { k: 'rice', x: slot[0], y: slot[1], r: 0, q, z: 0.8 + clamp(c.v) * 0.45, pending: true };
  d.items.push(rice);
  const sp = sushiSpot(d, null, rice); if (sp) moveTo(d, rice, sp);
  KS.fx('pat');
  stopCook();
  toast(q >= 0.9 ? T('饭团大小刚好！', 'Perfect rice ball!') : c.v < RICE[0] ? T('饭团捏小了', 'A bit small') : T('饭团捏大了', 'A bit big'));
}
function finishMaki() {
  const d = st.d;
  for (let n = 0; n < 2; n++) {
    const slot = SLOTS.find(([x, y]) => !d.items.some((it) => Math.abs(it.x - x) < 6 && Math.abs(it.y - y) < 6)) || [50, 62];
    const mk = { k: 'maki', x: slot[0], y: slot[1], r: n ? 8 : -6, q: 1 };
    d.items.push(mk);
    const sp = sushiSpot(d, 'maki', mk); if (sp) moveTo(d, mk, sp);
  }
  KS.fx('chop'); KS.fx('chop', 0.2);
  stopCook();
}
function stopCook(cancel) {
  const c = st?.cook; if (!c) return;
  clearInterval(c.tick); c.snd?.stop(); st.cook = null;
  if (!root) return;
  root.querySelector('[data-stage]')?.classList.remove('cooking');
  const ck = root.querySelector('[data-cook]'); if (ck) ck.innerHTML = '';
  if (cancel) toast(T('取消了', 'Cancelled'));
  after();
}
function meter(v, zone, label, burn) {
  return `<div class="k-mbar"><div class="zone" style="left:${zone[0] * 100}%;width:${(zone[1] - zone[0]) * 100}%"></div>${burn ? `<div class="burn" style="width:${(1 - burn) * 100}%"></div>` : ''}<i style="left:${clamp(v) * 100}%"></i><span>${label}</span></div>`;
}
function drawCook() {
  const c = st.cook, ck = root?.querySelector('[data-cook]'); if (!c || !ck) return;
  let h = '';
  const acts = root.querySelector('[data-acts]');
  if (c.kind === 'toast') {
    const pop = c.phase === 'pop';
    h = `<img class="k-tbread" src="${A}toast/bread_raw.png" style="left:33%;width:34%;top:${pop ? 3 : 19}%;filter:${pop ? '' : `sepia(${c.v * 0.8}) brightness(${1 - c.v * 0.35})`}">
      <div class="k-glow" style="left:30%;top:36%;width:40%;height:14%;opacity:${pop ? 0 : 0.25 + c.v * 0.7}"></div>
      <img src="${A}kitchen_tools/toaster.png" style="left:24%;top:30%;width:52%;height:58%">
      ${meter(c.v, GOLD, cookWord(c.v), 0.92)}`;
    acts.__want = `<button class="k-btn gold big" data-a="cook" ${pop ? 'disabled' : ''}>⏏ ${T('弹起！', 'Pop!')}  <small>(Space)</small></button>`;
  } else if (c.kind === 'pour') {
    const rx = 23 * c.s, ry = 15 * c.s, cx = 44, cy = 56;
    const topV = c.phase === 'b' ? c.a : c.phase === 'a' ? 0.05 + c.v * 0.12 : 0.02;
    const flipping = c.flip && performance.now() - c.flip < 350;
    let bub = '';
    if (c.phase === 'a') { const r = rng(7); const nb = Math.floor(c.v * 26); for (let i = 0; i < nb; i++) { const t = r() * 6.28, q = Math.sqrt(r()) * 0.82; bub += `<circle cx="${(cx + Math.cos(t) * rx * q).toFixed(1)}" cy="${(cy + Math.sin(t) * ry * q).toFixed(1)}" r="${(0.5 + r() * 0.9).toFixed(2)}" fill="none" stroke="#c99a52" stroke-width=".35" opacity=".8"/>`; } }
    h = `<img src="${A}kitchen_tools/pan.png" style="left:4%;top:24%;width:92%">
      <svg class="kt-svg" viewBox="0 0 100 100" style="${flipping ? 'transform:scaleY(.2);transition:transform .17s' : 'transition:transform .17s'}">
        ${c.phase !== 'pour' || c.s > 0.56 ? `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${brown(topV)}" stroke="${brown(Math.max(topV, (c.phase === 'a' ? c.v : c.v) * 0.9))}" stroke-width="1.6"/>${bub}` : ''}
        ${c.phase === 'pour' ? `<path d="M${cx + 2} 0 L${cx + 2} ${cy} " stroke="#f6e2a8" stroke-width="3" stroke-linecap="round"/>` : ''}
      </svg>
      ${c.phase === 'pour' ? `<div class="k-mbar"><span>${T('面糊', 'Batter')} ${Math.round(c.s * 100)}%</span></div>` : meter(c.v, GOLD, (c.phase === 'a' ? T('第一面：', 'Side 1: ') : T('第二面：', 'Side 2: ')) + cookWord(c.v), 0.92)}`;
    acts.__want = c.phase === 'pour' ? `<span style="color:#fff;text-shadow:0 1px 3px #000">${T('松开就开始煎', 'Release to start cooking')}</span>`
      : `<button class="k-btn gold big" data-a="cook">${c.phase === 'a' ? T('🔄 翻面', '🔄 Flip') : T('🍽 出锅', '🍽 Plate it')} <small>(Space)</small></button>`;
  } else if (c.kind === 'rice') {
    const z = 0.5 + c.v * 0.9;
    h = `<img src="${A}sushi/rice.png" style="left:${50 - 22 * z}%;top:${48 - 16 * z}%;width:${44 * z}%">
      ${meter(c.v, RICE, c.v < RICE[0] ? T('再捏大一点', 'Bigger…') : c.v <= RICE[1] ? T('刚好！松手', 'Perfect — let go!') : T('太大了', 'Too big'))}`;
    acts.__want = `<span style="color:#fff;text-shadow:0 1px 3px #000">${T('在金黄区松手', 'Let go in the golden zone')}</span>`;
  } else if (c.kind === 'maki') {
    h = `<img class="k-mat" src="${A}kitchen_tools/sushi_mat.png" style="left:16%;top:22%;width:68%">
      <img src="${A}sushi/nori.png" style="left:26%;top:34%;width:48%;opacity:.0">`;
    acts.__want = `<span style="color:#fff;text-shadow:0 1px 3px #000">${T('卷起来……', 'Rolling…')}</span>`;
  }
  ck.innerHTML = h;
  // only rebuild the action button when it actually changes; re-creating it every tick
  // swaps the element between mousedown and mouseup, so the click never lands
  const want = acts.__want; acts.__want = undefined;
  if (want !== undefined && want !== acts.__html) {
    acts.innerHTML = want; acts.__html = want;
    acts.querySelector('[data-a=cook]')?.addEventListener('click', cookAction);
  }
}

// ---------- free mode ----------
function freeLeft() {
  return `<div class="k-guest">
      <div class="k-say"><b>${T('马可', 'Marco')}：</b><span data-tip>${freeTip(st.d.dish)}</span></div>
      <img class="pt" src="assets/portraits/npc_chef_chibi.png" style="max-height:72%"></div>
    <div style="display:flex;gap:8px;justify-content:center"><button class="k-btn" data-a="album2">${T('相册', 'Album')}</button></div>`;
}
function freeTip(k) {
  return {
    toast: T('面包烤到金黄最香。抹酱时多拖几下，抹满整片更好看。', 'Golden toast tastes best. Spread right to the edges for the prettiest slice.'),
    pancake: T('看到表面冒小泡、颜色金黄就翻面。叠三片最上镜！', 'Flip when it bubbles and turns golden. Three in a stack looks best on camera!'),
    cake: T('先叠蛋糕胚再抹奶油。颜色别太多，两三种最协调。', 'Stack first, then frost. Two or three colours look the most elegant.'),
    sushi: T('饭团别捏太大，一口一个刚好。最后配上芥末和姜片。', 'Keep the rice bite-sized. Finish with wasabi and ginger.'),
  }[k];
}
function startFree(dish) {
  st.mode = 'free'; st.d = fresh(dish); st.tool = null;
  bench(freeLeft());
  root.querySelector('[data-a=album2]').onclick = () => { play('pageFlip', { vol: 0.5 }); album(); };
}
function finishFree() {
  const d = st.d;
  if (st.cook) return;
  const empty = d.dish === 'toast' ? !d.breadIn : d.dish === 'pancake' ? !d.cakes.length : d.dish === 'cake' ? !d.layers.length : !pieceCount();
  if (empty) return toast(T('盘子还是空的', 'The plate is still empty'));
  d.items.forEach((it) => { if (it.pending) delete it.pending; });
  const b = beauty(d), stars = b >= 0.75 ? 3 : b >= 0.5 ? 2 : 1;
  const say = stars === 3 ? T('Bellissimo！这份可以直接上船长的餐桌。', 'Bellissimo! This could go straight to the captain\'s table.') : stars === 2 ? T('不错！再多一两样配料，颜色会更丰富。', 'Nice! One or two more toppings would add colour.') : T('能吃！不过摆盘还可以再花点心思。', 'Edible! The plating could use more love.');
  const list = lsGet(ALBUM_KEY, []);
  const name = T(`我的${DISH[d.dish].n} No.${list.length + 1}`, `My ${DISH[d.dish].n} No.${list.length + 1}`);
  play(stars === 3 ? 'spinWin' : 'bell', { vol: 0.5, dur: 1.5 });
  const pop = el('div', 'k-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="k-card">
    <div style="display:flex;gap:18px;align-items:center;text-align:left">
      <div style="position:relative;width:230px;aspect-ratio:1;flex:none;background:radial-gradient(closest-side,#fff7e6,#f6e6c4);border-radius:12px">${dishHTML(d)}</div>
      <div><h3 style="text-align:left">📸 ${T('完成！', 'Done!')}</h3>
      <div class="stars">${[0, 1, 2].map((i) => `<span class="${i < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
      <p><b style="color:#a5621a">${T('马可', 'Marco')}：</b>${say}</p>
      <p style="margin-top:12px">${T('给它起个名字：', 'Name it:')}<br><input class="nm" maxlength="16" value="${esc(name)}"></p></div></div>
    <div style="margin-top:14px;display:flex;gap:10px;justify-content:center">
      <button class="k-btn gold" data-a="keep">${T('收进相册', 'Save to album')}</button>
      <button class="k-btn" data-a="again">${T('再做一份', 'Make another')}</button>
      <button class="k-btn" data-a="cont">${T('继续装饰', 'Keep decorating')}</button></div></div>`;
  root.append(pop);
  pop.querySelector('[data-a=keep]').onclick = () => {
    const nm = pop.querySelector('.nm').value.trim() || name;
    list.unshift({ name: nm, d: JSON.parse(JSON.stringify(d)), stars, at: Date.now() });
    let ok = lsSet(ALBUM_KEY, list.slice(0, 24));
    while (!ok && list.length > 1) { list.pop(); ok = lsSet(ALBUM_KEY, list.slice(0, 24)); }
    play('pageFlip', { vol: 0.5 }); pop.remove(); toast(ok ? T('已收进相册', 'Saved to the album') : T('相册存不下了', 'Album is full'));
    startFree(d.dish);
  };
  pop.querySelector('[data-a=again]').onclick = () => { pop.remove(); startFree(d.dish); };
  pop.querySelector('[data-a=cont]').onclick = () => pop.remove();
}
function album() {
  const list = lsGet(ALBUM_KEY, []);
  const pop = el('div', 'k-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="k-card" style="max-width:880px"><h3>${T('我的料理相册', 'My Cooking Album')}</h3>
    ${list.length ? `<div class="book">${list.map((a, i) => `<div class="it2"><div class="th">${dishHTML(a.d)}</div><b>${esc(a.name)}</b>
      <p>${'⭐'.repeat(a.stars)} · ${DISH[a.d.dish].n} · ${new Date(a.at).toLocaleDateString()}</p>
      <p><button class="k-btn" style="padding:2px 10px;font-size:12px;box-shadow:none" data-del="${i}">${T('删除', 'Delete')}</button></p></div>`).join('')}</div>`
    : `<p style="opacity:.75">${T('还没有作品，先去做一份吧。', 'Nothing yet. Go cook something!')}</p>`}
    <button class="k-btn" style="margin-top:14px" data-a="x">${T('合上', 'Close')}</button></div>`;
  root.append(pop);
  pop.querySelector('[data-a=x]').onclick = () => pop.remove();
  pop.addEventListener('click', (e) => { if (e.target === pop) pop.remove(); });   // tap outside the card to close
  pop.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { list.splice(+b.dataset.del, 1); lsSet(ALBUM_KEY, list); pop.remove(); album(); });
}

// ---------- order mode: a counter with up to 3 guests at once ----------
// Guests drift in one by one, each with a picture of the finished dish they
// want (1–4 things on it) and their own countdown. Run out and they storm off.
// Seven nights, each busier: guests, seats, patience factor, gap between
// arrivals (s), most extras per order, and the takings goal that unlocks the next.
const NIGHTS = [
  { n: T('启航之夜', 'Sailing Night'),    guests: 5,  seats: 2, pat: 1.3,  gap: [9, 13], maxN: 2, goal: 60 },
  { n: T('海风之夜', 'Sea Breeze Night'), guests: 6,  seats: 2, pat: 1.18, gap: [8, 12], maxN: 3, goal: 85 },
  { n: T('爵士之夜', 'Jazz Night'),       guests: 7,  seats: 3, pat: 1.08, gap: [7, 11], maxN: 3, goal: 115 },
  { n: T('满月之夜', 'Full Moon Night'),  guests: 8,  seats: 3, pat: 1.0,  gap: [6, 10], maxN: 4, goal: 145 },
  { n: T('化装舞会', 'Masquerade'),       guests: 9,  seats: 3, pat: 0.92, gap: [5, 9],  maxN: 4, goal: 175 },
  { n: T('船长晚宴', "Captain's Gala"),   guests: 10, seats: 3, pat: 0.85, gap: [4.5, 8], maxN: 4, goal: 205 },
  { n: T('告别之夜', 'Farewell Night'),   guests: 12, seats: 3, pat: 0.78, gap: [4, 7],  maxN: 4, goal: 250 },
];
// Upgrades, bought between nights from the shared wallet. cost[i] = price of level i+1.
const UPG = {
  choc:  { n: T('晚安巧克力', 'Goodnight Chocolates'), ic: '🍫', cost: [40, 80, 140], d: (l) => T(`客人耐心 +${12 * l}%`, `Guest patience +${12 * l}%`) },
  jar:   { n: T('水晶小费罐', 'Crystal Tip Jar'),      ic: '🫙', cost: [50, 100, 160], d: (l) => T(`小费 +${10 * l}%`, `Tips +${10 * l}%`) },
  fire:  { n: T('大火力炉头', 'High-Heat Burners'),    ic: '🔥', cost: [60, 120],      d: (l) => T(`烤、煎、捏饭快 ${15 * l}%`, `Toast, fry and press ${15 * l}% faster`) },
  marco: { n: T('马可的点心', "Marco's Amuse-Bouche"), ic: '🧁', cost: [90, 160],      d: (l) => T(`每晚 ${l} 次：快走的客人多等 15 秒`, `${l}× a night: a guest about to leave waits 15 s more`) },
};
const upg = () => ({ choc: 0, jar: 0, fire: 0, marco: 0, ...lsGet(UPG_KEY, {}) });
const nightOpen = () => clamp(lsGet(NIGHT_KEY, 1), 1, NIGHTS.length);
const PAT = { toast: 75, pancake: 90, cake: 100, sushi: 80 };
const RAW = { salmon: 'sushi_raw/salmon', tuna: 'sushi_raw/tuna', shrimp: 'sushi_raw/shrimp', eel: 'sushi_raw/eel', tamago: 'sushi_raw/tamago' };

// the finished dish a guest pictures
function ideal(o) {
  const d = fresh(o.dish); d.seed = 4242;
  const place = (ks) => {
    const a = area(d), n = ks.length;
    ks.forEach((k, i) => d.items.push({ k, ...ringPos(a, i, n), r: 0 }));
  };
  if (o.dish === 'toast') { d.breadIn = true; d.toast = 0.62; d.spreadFill = o.spread; d.drizzle = o.drizzle; place(o.tops); }
  else if (o.dish === 'pancake') { d.cakes = Array.from({ length: o.n }, () => ({ s: 0.9, a: 0.62, b: 0.62 })); d.syrup = o.syrup; place(o.tops); }
  else if (o.dish === 'cake') {
    d.layers = o.layers.slice(); d.frost = o.frost; d.pipe = o.pipe ? (o.frost === 'white' ? 'pink' : 'white') : null; d.text = o.text;
    place(o.tops); if (o.text) d.items.push({ k: 'plaque', x: 50, y: area(d).cy + 1, r: 0 });
  } else {
    d.geta = 1;
    sushiLayout(o).forEach((p) => d.items.push({ ...p, q: 1, r: 0 }));
  }
  return d;
}
// sushi picture layout: big and centred, in one or two rows. The plate uses the same spots.
function sushiLayout(o) {
  const ks = []; for (const [k, v] of Object.entries(o.pieces)) for (let i = 0; i < v; i++) ks.push(k);
  if (o.wasabi) ks.push('wasabi');
  const two = ks.length > 3, per = two ? Math.ceil(ks.length / 2) : ks.length, z = two ? 1.15 : 1.55;
  return ks.map((k, i) => {
    const row = Math.floor(i / per), m = Math.min(per, ks.length - row * per), j = i - row * per;
    return { k, x: 50 + (j - (m - 1) / 2) * (two ? 22 : 27), y: (two ? 67 : 73) + row * 10, z };
  });
}
// order mode: the free spot in the most impatient sushi guest's picture for key k
// (k = null → any nigiri spot, for a rice ball that has no fish yet)
function sushiSpot(d, k, self) {
  if (st.mode !== 'order' || !st.shift) return null;
  const wants = (o) => (k === 'wasabi' ? o.wasabi : k ? o.pieces[k] : Object.keys(o.pieces).some((x) => x !== 'maki'));
  const g = st.shift.seats.filter((c) => c && !c.gone && c.o.dish === 'sushi' && wants(c.o)).sort((x, y) => x.left - y.left)[0];
  if (!g) return null;
  const taken = (p) => d.items.some((it) => it !== self && !it.pending && it.k === p.k && Math.abs(it.x - p.x) < 4 && Math.abs(it.y - p.y) < 4);
  return sushiLayout(g.o).find((p) => (k ? p.k === k : p.k !== 'maki' && p.k !== 'wasabi') && !taken(p)) || null;
}
// put item it at spot p; whatever sat there moves to where it came from
function moveTo(d, it, p) {
  const o = d.items.find((x) => x !== it && Math.abs(x.x - p.x) < 4 && Math.abs(x.y - p.y) < 4);
  if (o) { o.x = it.x; o.y = it.y; }
  it.x = p.x; it.y = p.y; it.r = 0;
}
// small icons under the picture so the details are readable
function reqIcons(o) {
  const ic = (src, n = 1) => `<span class="ri"><img src="${src}">${n > 1 ? `<em>×${n}</em>` : ''}</span>`;
  const blob = (c) => `<span class="ri"><i style="background:${c}"></i></span>`;
  const zig = (c) => `<span class="ri"><svg viewBox="0 0 20 20" width="20" height="20"><path d="M3 5 L17 8 L3 11 L17 15" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  const tops = (ks) => { const c = {}; ks.forEach((k) => { c[k] = (c[k] || 0) + 1; }); return Object.entries(c).map(([k, n]) => ic(imgSrc(k), n)).join(''); };
  if (o.dish === 'toast') return (o.spread ? blob(SPREAD[o.spread].c) : '') + tops(o.tops) + (o.drizzle ? zig(DRIZ[o.drizzle].c) : '');
  if (o.dish === 'pancake') return ic(A + 'pancake/pancake_stack.png', o.n) + tops(o.tops) + (o.syrup ? zig(DRIZ[o.syrup].c) : '');
  if (o.dish === 'cake') return o.layers.map((k) => ic(A + SPONGE[k].img + '.png')).join('') + `<span class="ri"><i style="background:${FROST[o.frost].c};border-radius:50%"></i></span>`
    + (o.pipe ? `<span class="ri"><i style="background:radial-gradient(circle,#fff 30%,#e3c9a0 32%,#fff 48%,#e3c9a0 50%,#fff 66%);border-radius:50%"></i></span>` : '') + tops(o.tops) + (o.text ? `<span class="ri tx">「${esc(o.text)}」</span>` : '');
  return Object.entries(o.pieces).map(([k, n]) => ic(A + TOP[k].img + '.png', n)).join('') + (o.wasabi ? ic(A + TOP.wasabi.img + '.png') : '');
}

// pick a night: the unlocked ones can be (re)played, the rest show a lock
function nights() {
  clearTimers(); stopCook();
  st.mode = null; st.d = null; st.shift = null;
  const open = nightOpen(), best = lsGet(NBEST_KEY, {}), u = upg();
  root.innerHTML = topbar(T('接单营业 · 选一晚', 'Take Orders · Pick a Night')) + `
    <div class="k-pop" style="background:rgba(40,20,4,.2)"><div class="k-card">
      <h3>🌙 ${T('七晚航程', 'A Seven-Night Voyage')}</h3>
      <p style="font-size:13.5px;color:#6a5030">${T('一晚比一晚忙：客人更多、更急，点的东西更多。赚够当晚目标，就解锁下一晚。', 'Each night is busier: more guests, less patience, bigger orders. Earn the night’s goal to unlock the next.')}</p>
      <div class="k-nights">${NIGHTS.map((N, i) => {
        const k = i + 1, lock = k > open, b = best[k] || 0, ok = b >= N.goal;
        return `<button data-night="${k}" ${lock ? 'disabled' : ''} class="${ok ? 'ok' : ''}">
          <b>${lock ? '🔒' : ok ? '🏅' : '🌙'} ${T(`第 ${k} 晚`, `Night ${k}`)}</b><i>${N.n}</i>
          <small>${T(`客人 ${N.guests} · 目标`, `${N.guests} guests · goal`)} 🪙${N.goal}</small>
          <small>${lock ? T('未解锁', 'Locked') : T('最佳', 'Best') + ' 🪙' + b}</small></button>`;
      }).join('')}</div>
      <p style="font-size:13px;margin:6px 0 0">${T('已有升级', 'Upgrades')}：${Object.entries(UPG).map(([k, U]) => `<span class="tag" title="${U.n}">${U.ic} ${u[k]}/${U.cost.length}</span>`).join('')}</p>
      <div style="margin-top:12px;display:flex;gap:10px;justify-content:center">
        <button class="k-btn gold" data-a="shop">🛒 ${T('升级商店', 'Upgrade Shop')}</button>
        <button class="k-btn" data-a="back">${T('返回', 'Back')}</button></div>
    </div></div>`;
  wireTop();
  root.querySelectorAll('[data-night]').forEach((b) => b.onclick = () => { play('click', { vol: 0.45 }); startShift(+b.dataset.night); });
  root.querySelector('[data-a=shop]').onclick = () => { play('pageFlip', { vol: 0.5 }); shop(nights); };
  root.querySelector('[data-a=back]').onclick = () => { play('click', { vol: 0.45 }); menu(); };
}
// the upgrade shop (a popup over whatever screen opened it; back() redraws that screen)
function shop(back) {
  root.querySelector('.k-shop')?.remove();
  const u = upg(), pop = el('div', 'k-pop k-shop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="k-card"><h3>🛒 ${T('升级商店', 'Upgrade Shop')}</h3>
    <p style="font-size:13px;color:#6a5030">${T('金币和酒吧共用。买下的升级只在接单营业里生效。', 'Coins are shared with the bar. Upgrades only work when taking orders.')}</p>
    <div class="k-shoplist">${Object.entries(UPG).map(([k, U]) => {
      const l = u[k], max = l >= U.cost.length, price = U.cost[l];
      return `<div class="k-upg"><span class="ic">${U.ic}</span><div><b>${U.n}</b> <small>Lv ${l}/${U.cost.length}</small>
        <div class="d">${l ? U.d(l) : T('还没有', 'Not owned yet')}${max ? '' : ` → <b>${U.d(l + 1)}</b>`}</div></div>
        ${max ? `<span class="max">${T('已满级', 'Maxed')}</span>` : `<button class="k-btn ${st.coins >= price ? 'gold' : ''}" data-buy="${k}" ${st.coins >= price ? '' : 'disabled'}>🪙 ${price}</button>`}</div>`;
    }).join('')}</div>
    <button class="k-btn" data-a="close-shop" style="margin-top:12px">${T('关闭', 'Close')}</button></div>`;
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
function startShift(night = 1) {
  const N = NIGHTS[night - 1];
  st.mode = 'order';
  st.shift = { night, N, total: N.guests, next: 0, seats: Array(N.seats).fill(null), earned: 0, stars: 0, served: 0, angry: 0, log: [], wait: 0.6, pick: false, recent: [],
    combo: 0, bestCombo: 0, saves: upg().marco };
  st.d = fresh(st.pick[0]); st.tool = null;
  bench(counterHTML());
  st.timers.push(setInterval(shiftTick, 250));
}
function counterHTML() {
  const sh = st.shift;
  return `<div class="k-stat" data-stat>${statHTML()}</div><div class="k-counter">${sh.seats.map((_, i) => `<div class="k-seat" data-seat="${i}">${''}</div>`).join('')}</div>`;
}
function statHTML() {
  const sh = st.shift, ok = sh.earned >= sh.N.goal;
  return `<b>${T(`第 ${sh.night} 晚`, `Night ${sh.night}`)}</b> · ${T('客人', 'Guests')} ${Math.min(sh.next, sh.total)}/${sh.total} · ✅ ${sh.served} · 😡 ${sh.angry}`
    + ` · <span class="${ok ? 'goal-ok' : ''}">🪙 ${sh.earned}/${sh.N.goal}</span>${sh.combo >= 2 ? ` · <span class="combo">🔥 ${T('连击', 'Combo')} ×${sh.combo}</span>` : ''}${sh.saves ? ` · 🧁×${sh.saves}` : ''}`;
}
function renderSeat(i) {
  const n = root?.querySelector(`[data-seat="${i}"]`); if (!n) return;
  const c = st.shift.seats[i];
  n.className = 'k-seat'; n.onclick = null;
  if (!c) { n.classList.add('empty'); n.innerHTML = st.shift.next < st.shift.total ? T('等待客人…', 'Waiting for a guest…') : ''; return; }
  const f = c.left / c.pat;
  n.innerHTML = `<div class="who"><img src="assets/portraits/${c.g.k}_${c.angry ? 'angry' : 'chibi'}.png"><b>${c.g.n}</b><span class="mood" data-mood>${mood(c)}</span></div>
    <div class="want"><div class="pic ${c.o.dish}">${dishHTML(ideal(c.o))}</div><div class="req">${reqIcons(c.o)}</div></div>
    <div class="k-time"><i data-tm style="width:${f * 100}%"></i></div>
    ${c.fb ? `<div class="fb">${c.fb}</div>` : ''}${c.angry ? '<span class="fume">💢</span>' : ''}`;
  if (c.angry) n.classList.add('angry');
  if (c.out) n.classList.add('out');
  if (!c.gone && f < 0.3) n.classList.add('hurry');
  if (!c.gone && st.shift.pick && c.o.dish === st.d.dish) n.classList.add('pick');
  if (!c.gone) n.onclick = () => serveTo(i);
}
const mood = (c) => (c.angry ? '😡' : c.gone ? (c.happy ? '😍' : '😕') : c.left / c.pat > 0.6 ? '😊' : c.left / c.pat > 0.3 ? '😐' : '😠');
function shiftTick() {
  if (!root || st.mode !== 'order' || !st.shift || root.querySelector('.k-pop')) return;
  const sh = st.shift, dt = 0.25;
  sh.seats.forEach((c, i) => {
    if (!c || c.gone) return;
    const before = mood(c); c.left -= dt;
    const n = root.querySelector(`[data-seat="${i}"]`);
    n?.querySelector('[data-tm]')?.style.setProperty('width', Math.max(0, c.left / c.pat * 100) + '%');
    if (mood(c) !== before) { const m = n?.querySelector('[data-mood]'); if (m) m.textContent = mood(c); }
    n?.classList.toggle('hurry', c.left / c.pat < 0.3);
    if (c.left <= 0 && sh.saves > 0 && !c.saved) {     // 马可的点心: one reprieve per guest
      sh.saves--; c.saved = true; c.left = 15; c.pat = Math.max(c.pat, 15);
      play('plate', { vol: 0.45 });
      toast(T(`🧁 马可给${c.g.n}端上一份小点心，再等 15 秒`, `🧁 Marco brings ${c.g.n} a little treat — 15 s more`));
      updStat(); return;
    }
    if (c.left <= 0) { sh.combo = 0; leave(i, { angry: true, fb: `<div class="st">😡</div><b>${T('等太久了！不吃了！', 'Too slow! I\'m leaving!')}</b>` }); }
  });
  if (sh.next < sh.total) {
    sh.wait -= sh.seats.every((s) => !s) ? dt * 4 : dt;
    const free = sh.seats.findIndex((s) => !s);
    if (free >= 0 && sh.wait <= 0) { arrive(free); const [a, b] = sh.N.gap; sh.wait = a + Math.random() * (b - a); }
  } else if (sh.seats.every((s) => !s)) endShift();
}
function arrive(i) {
  const sh = st.shift;
  const busy = sh.seats.filter(Boolean).map((c) => c.g.k);
  const pool = GUESTS.filter((g) => !busy.includes(g.k) && !sh.recent.includes(g.k));
  const g = pick(pool.length ? pool : GUESTS.filter((g2) => !busy.includes(g2.k)));
  sh.recent = [g.k, ...sh.recent].slice(0, 3);
  const liked = g.likes.filter((k) => st.pick.includes(k));
  const dish = Math.random() < 0.7 && liked.length ? pick(liked) : pick(st.pick);
  const pat = Math.round(PAT[dish] * sh.N.pat * (1 + 0.12 * upg().choc));
  sh.seats[i] = { g, o: makeOrder(dish, sh.N.maxN), left: pat, pat };
  sh.next++;
  play('bell', { vol: 0.45, dur: 1.5 });
  renderSeat(i); updStat();
}
function updStat() { const s = root?.querySelector('[data-stat]'); if (s) s.innerHTML = statHTML(); }
// a guest is done (served or fed up): show the reaction, then walk off
function leave(i, { angry = false, happy = false, fb = '' }) {
  const sh = st.shift, c = sh.seats[i]; if (!c) return;
  c.gone = true; c.angry = angry; c.happy = happy; c.fb = fb;
  if (angry) { sh.angry++; sh.log.push({ g: c.g.n, r: DISH[c.o.dish].n, stars: 0, tip: 0, left: true }); play('wrong', { vol: 0.5 }); }
  renderSeat(i); updStat();
  setTimeout(() => { if (!root || st.shift !== sh) return; c.out = true; renderSeat(i); }, angry ? 1800 : 1500);
  setTimeout(() => { if (!root || st.shift !== sh) return; sh.seats[i] = null; renderSeat(i); }, angry ? 2300 : 2000);
}
const plateEmpty = (d) => (d.dish === 'toast' ? !d.breadIn : d.dish === 'pancake' ? !d.cakes.length : d.dish === 'cake' ? !d.layers.length : !pieceCount());
function serve() {           // the 🛎 button
  const sh = st.shift, d = st.d;
  if (st.cook) return;
  if (plateEmpty(d)) return toast(T('盘子还是空的', 'The plate is still empty'));
  const want = sh.seats.map((c, i) => (c && !c.gone && c.o.dish === d.dish ? i : -1)).filter((i) => i >= 0);
  if (!want.length) return toast(T(`现在没有客人点${DISH[d.dish].n}`, `Nobody is waiting for ${DISH[d.dish].n}`));
  if (want.length === 1) return serveTo(want[0]);
  sh.pick = !sh.pick; sh.seats.forEach((_, i) => renderSeat(i));
  if (sh.pick) toast(T('点一下要上菜的客人', 'Tap the guest to serve'));
}
function serveTo(i) {
  const sh = st.shift, c = sh.seats[i], d = st.d;
  if (!c || c.gone || st.cook) return;
  if (plateEmpty(d)) return toast(T(`${c.g.n}在等${DISH[c.o.dish].n}，先做好再上`, `${c.g.n} is waiting for ${DISH[c.o.dish].n}`));
  if (c.o.dish !== d.dish) return toast(T(`${c.g.n}点的是${DISH[c.o.dish].n}`, `${c.g.n} ordered ${DISH[c.o.dish].n}`));
  sh.pick = false;
  const j = judge(d, c.o), P = DISH[c.o.dish].price, fast = Math.max(0, c.left / c.pat);
  // back-to-back plates of 2+ stars build a combo: +2 coins per step after the first, up to +10
  sh.combo = j.stars >= 2 ? sh.combo + 1 : 0; sh.bestCombo = Math.max(sh.bestCombo, sh.combo);
  const bonus = Math.min(10, Math.max(0, sh.combo - 1) * 2);
  const tip = j.stars ? Math.round((P * (0.4 + 0.2 * j.stars) + (j.stars >= 2 ? fast * 8 : 0)) * (1 + 0.1 * upg().jar)) + bonus : 0;
  sh.earned += tip; sh.stars += j.stars; sh.served++;
  sh.log.push({ g: c.g.n, r: DISH[c.o.dish].n, stars: j.stars, tip });
  st.coins = lsGet(COIN_KEY, 0) + tip; lsSet(COIN_KEY, st.coins);
  const cn = root.querySelector('[data-coins]'); if (cn) cn.textContent = st.coins;
  play(j.stars === 3 ? 'spinWin' : j.stars ? 'bell' : 'wrong', { vol: 0.5, dur: 1.5 });
  const stars = [0, 1, 2].map((k) => `<span class="${k < j.stars ? '' : 'off'}">⭐</span>`).join('');
  leave(i, { angry: !j.stars, happy: j.stars >= 2,
    fb: `<div class="st">${stars}</div><b>${j.stars >= 2 ? c.g.ok : c.g.bad}</b>${j.notes.length ? `<small>${j.notes.slice(0, 2).join(T('；', '; '))}</small>` : ''}<span>🪙 ${tip}${bonus ? ` <em class="combo">🔥+${bonus}</em>` : ''}</span>` });
  // fresh plate of the same dish
  const k = d.dish; st.d = fresh(k); st.tool = null; if (k === 'toast') clearSpread();
  panel(); draw();
  sh.seats.forEach((_, n) => { if (n !== i) renderSeat(n); });
}
function endShift() {
  const sh = st.shift; clearTimers();
  const best = lsGet(BEST_KEY, 0);
  if (sh.earned > best) lsSet(BEST_KEY, sh.earned);
  const k = sh.night, nb = lsGet(NBEST_KEY, {}), rec = sh.earned > (nb[k] || 0);
  if (rec) { nb[k] = sh.earned; lsSet(NBEST_KEY, nb); }
  const pass = sh.earned >= sh.N.goal, last = k >= NIGHTS.length;
  const unlocked = pass && !last && nightOpen() <= k;
  if (unlocked) lsSet(NIGHT_KEY, k + 1);
  const avg = sh.stars / sh.total;
  const say = pass && last ? T('Bravissimo！七晚全部撑下来了，这间厨房以后有你一半。', 'Bravissimo! All seven nights — half this kitchen is yours now.')
    : pass && avg >= 2.4 && !sh.angry ? T('Fantastico！一个客人都没跑，要不要来当副厨？', 'Fantastico! Not one guest left — be my sous-chef?')
    : pass ? T('干得不错！今晚的目标达成了。', 'Good work! Tonight’s goal is made.')
    : sh.angry ? T('差一点。先挑最急的客人做，记得用升级商店。', 'Close. Serve the most impatient guest first — and try the upgrade shop.')
    : T('客人都满意，就是赚得还不够。连续做好几盘有连击加成。', 'Happy guests, just not enough takings. Good plates in a row build a combo bonus.');
  play(pass ? 'spinWin' : 'wrong', { vol: 0.5 });
  st.d = null; st.shift = null;
  root.innerHTML = topbar(T('打烊结算', 'Closing Time')) + `<div class="k-pop" style="background:rgba(40,20,4,.3)"><div class="k-card">
    <h3>🌙 ${T(`第 ${k} 晚 · ${sh.N.n} 结束`, `Night ${k} · ${sh.N.n} — Closed`)}</h3>
    <p class="k-goal ${pass ? 'ok' : 'no'}">${pass ? T('🏅 达成目标', '🏅 Goal made') : T('✗ 没达到目标', '✗ Goal missed')}：🪙 ${sh.earned} / ${sh.N.goal}
      ${unlocked ? `<br><b>${T(`解锁第 ${k + 1} 晚「${NIGHTS[k].n}」！`, `Night ${k + 1} “${NIGHTS[k].n}” unlocked!`)}</b>` : ''}</p>
    <p>${T('上菜', 'Served')} ${sh.served} · ${T('气走', 'Walked out')} ${sh.angry} · ${T('最高连击', 'Best combo')} ${sh.bestCombo}</p>
    <div style="text-align:left;margin:10px auto;max-width:420px">${sh.log.map((l) => `<div style="display:flex;justify-content:space-between;border-bottom:1px dashed #e5c37d;padding:4px 0"><span>${l.g} · ${l.r}</span><span>${l.left ? T('😡 走了', '😡 left') : ('⭐'.repeat(l.stars) || '—')} &nbsp;🪙${l.tip}</span></div>`).join('')}</div>
    <p style="font-size:18px">${T('本轮收入', 'Earned')}：<b style="color:#a5621a">🪙 ${sh.earned}</b> ${rec ? `<span style="color:#3f9a4c">${T('新纪录！', 'New record!')}</span>` : ''}</p>
    <p><b style="color:#a5621a">${T('马可', 'Marco')}：</b>${say}</p>
    <div style="margin-top:14px;display:flex;gap:10px;justify-content:center">
      ${pass && !last ? `<button class="k-btn gold" data-a="next">${T('下一晚 →', 'Next night →')}</button>` : ''}
      <button class="k-btn ${pass && !last ? '' : 'gold'}" data-a="again">${T('再来这一晚', 'Replay this night')}</button>
      <button class="k-btn" data-a="shop">🛒 ${T('升级商店', 'Shop')}</button>
      <button class="k-btn" data-a="menu2">${T('选别的晚上', 'Pick a night')}</button></div></div></div>`;
  st.mode = null;
  wireTop();
  root.querySelector('[data-a=next]')?.addEventListener('click', () => { play('click', { vol: 0.45 }); startShift(k + 1); });
  root.querySelector('[data-a=again]').onclick = () => { play('click', { vol: 0.45 }); startShift(k); };
  root.querySelector('[data-a=shop]').onclick = () => { play('pageFlip', { vol: 0.5 }); shop(); };
  root.querySelector('[data-a=menu2]').onclick = () => { play('click', { vol: 0.45 }); nights(); };
}

// for testing in the console
export const _kit = { TOP, DISH, NIGHTS, UPG, judge, beauty, makeOrder, dishHTML, ideal, reqIcons, startShift, endShift, nights, shop, get st() { return st; } };
