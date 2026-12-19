// 星光酒廊 · 调酒小游戏 (free-explore mode only; opened at Zhe's bar).
// Two modes: 自由调制 (make something pretty, save it to an album) and
// 接单营业 (guests order named drinks; scored on ratio, method, glass, ice,
// garnish and time; played night by night with an upgrade shop and combo
// bonus, like the galley). Glasses and liquids are drawn in SVG; bottles and
// garnishes are the cut sprites in assets/minigame/.
import { T, EN } from '../i18n.js';
import { play, playLoop } from '../sfx.js';
import * as BS from './bar_sfx.js';   // synthesised bar foley: ice, pouring, shaking

const A = 'assets/minigame/';
const ML = 30;                       // one "part" in a recipe
const RATE = 42;                     // ml per second while pouring
const ORDER_RATE = 30;               // slower when guests are waiting, so the gold zone is hittable

// ---------- ingredients ----------
// dens: 3 sinks (syrups), 2.5 liqueur, 1 mixes with everything else
const ING = {
  gin:     { n: T('金酒', 'Gin'), img: 'bottles/gin', c: '#cfe8ff', s: 0.12, d: 1, alc: 1 },
  vodka:   { n: T('伏特加', 'Vodka'), img: 'bottles/vodka', c: '#d9ebff', s: 0.1, d: 1, alc: 1 },
  rum:     { n: T('朗姆酒', 'Rum'), img: 'bottles/rum', c: '#e3a64a', s: 0.55, d: 1, alc: 1 },
  tequila: { n: T('龙舌兰', 'Tequila'), img: 'bottles/tequila', c: '#f2cf6e', s: 0.4, d: 1, alc: 1 },
  whiskey: { n: T('威士忌', 'Whiskey'), img: 'bottles/whiskey', c: '#c26a1c', s: 0.8, d: 1, alc: 1 },
  cura:    { n: T('蓝橙力娇酒', 'Blue Curaçao'), img: 'bottles/curacao', c: '#1784ff', s: 1, d: 2.5, alc: 1 },
  oj:      { n: T('橙汁', 'Orange Juice'), img: 'bottles/orange_juice', c: '#ff9f1a', s: 1, d: 1 },
  cran:    { n: T('蔓越莓汁', 'Cranberry'), img: 'bottles/cranberry', c: '#d81e46', s: 1, d: 1 },
  lemon:   { n: T('柠檬汁', 'Lemon Juice'), img: 'bar_tools/lemon_lime', c: '#f6e66e', s: 0.55, d: 1 },
  lime:    { n: T('青柠汁', 'Lime Cordial'), img: 'bottles/lime_syrup', c: '#9fd83c', s: 0.75, d: 1 },
  honey:   { n: T('蜂蜜糖浆', 'Honey Syrup'), img: 'bar_tools/honey_jar', c: '#f0ad25', s: 0.9, d: 3 },
  gren:    { n: T('红石榴糖浆', 'Grenadine'), img: 'bottles/grenadine', c: '#c40f2c', s: 1, d: 3 },
  soda:    { n: T('苏打水', 'Soda Water'), img: 'bottles/soda', c: '#c9e9ff', s: 0.05, d: 1, fizz: 1 },
};
const SPIRITS = ['gin', 'vodka', 'rum', 'tequila', 'whiskey', 'cura'];
const MIXERS = ['oj', 'cran', 'lemon', 'lime', 'honey', 'gren', 'soda'];

const GARN = {
  lemon:     { n: T('柠檬片', 'Lemon'), img: 'garnish/lemon', at: 'rim' },
  lime:      { n: T('青柠角', 'Lime'), img: 'garnish/lime', at: 'rim' },
  orange:    { n: T('橙片', 'Orange'), img: 'garnish/orange', at: 'rim' },
  pineapple: { n: T('菠萝角', 'Pineapple'), img: 'garnish/pineapple', at: 'rim' },
  cherry:    { n: T('樱桃', 'Cherry'), img: 'garnish/cherry', at: 'top' },
  mint:      { n: T('薄荷', 'Mint'), img: 'garnish/mint', at: 'crown' },
  umbrella:  { n: T('小纸伞', 'Umbrella'), img: 'garnish/umbrella', at: 'stick' },
  olive:     { n: T('橄榄签', 'Olives'), img: 'bar_tools/olive_pick', at: 'pick' },
};

// ---------- glasses ----------
// Sprites cut from 小游戏/原图/glasses.webp (小游戏/工具/cut_glasses.py). Everything below is
// measured in that 1376×768 sheet and mapped into the drink SVG (viewBox 0 -40 200 300,
// glass foot at y=246): rim/bot = liquid range, L/R = inner wall at the rim, bl/br = at the
// bottom, ry = how round the rim ellipse is, by = how far the curved floor dips.
const GS = 206 / 639;                        // sheet px → SVG units (the highball is 206 tall)
function mkGlass(o) {
  const X = (px) => 100 + (px - o.cx) * GS, Y = (py) => 246 - (710 - py) * GS;
  const g = { n: o.n, cap: o.cap, cone: o.cone, img: o.img,
    rim: Y(o.rim), bot: Y(o.bot), L: X(o.L), R: X(o.R), bl: X(o.bl), br: X(o.br), ry: o.ry * GS, by: o.by * GS,
    box: { x: X(o.box[0]), y: Y(o.box[1]), w: (o.box[2] - o.box[0]) * GS, h: (o.box[3] - o.box[1]) * GS } };
  g.in = `M${g.L} ${g.rim - g.ry} L${g.L} ${g.rim} L${g.bl} ${g.bot} Q100 ${g.bot + 2 * g.by} ${g.br} ${g.bot} L${g.R} ${g.rim} L${g.R} ${g.rim - g.ry} Z`;
  return g;
}
const GLASS = {
  highball: mkGlass({ n: T('高球杯', 'Highball'), cap: 300, img: 'highball', cx: 276.5, box: [135, 71, 418, 710],
    rim: 99, bot: 603, L: 149, R: 404, bl: 162, br: 383, ry: 24, by: 20 }),
  rocks: mkGlass({ n: T('古典杯', 'Rocks'), cap: 220, img: 'rocks', cx: 688, box: [526, 294, 850, 710],
    rim: 326, bot: 595, L: 541, R: 835, bl: 547, br: 829, ry: 27, by: 22 }),
  martini: mkGlass({ n: T('马天尼杯', 'Martini'), cap: 160, img: 'martini', cone: 1, cx: 1103.5, box: [904, 105, 1303, 710],
    rim: 137, bot: 378, L: 916, R: 1291, bl: 1103.5, br: 1103.5, ry: 28, by: 0 }),
};
// the glass sprite: drawn fully behind the drink and faintly in front, so the drink's colour stays strong
const glassImg = (g, op) => `<image href="${A}glasses/${g.img}.png" x="${g.box.x}" y="${g.box.y}" width="${g.box.w}" height="${g.box.h}" opacity="${op}" preserveAspectRatio="none"/>`;
// inner half-width of a glass at height y (straight, tapered or cone)
const halfAt = (g, y) => { const t = Math.max(0, Math.min(1, (y - g.rim) / (g.bot - g.rim))); return ((g.R - g.L) * (1 - t) + (g.br - g.bl) * t) / 2; };

// ---------- recipes ----------
const RECIPES = [
  { id: 'sunrise', n: T('龙舌兰日出', 'Tequila Sunrise'), parts: { tequila: 2, oj: 4, gren: 1 }, glass: 'highball', ice: 1, shake: 0, garn: ['orange', 'cherry'], price: 16,
    tip: T('先倒龙舌兰和橙汁，最后沿杯壁加红石榴糖浆，让它沉到杯底，像日出。', 'Tequila and orange first, grenadine last so it sinks — a sunrise.') },
  { id: 'mojito', n: T('莫吉托', 'Mojito'), parts: { rum: 2, lime: 1, honey: 1, soda: 3 }, glass: 'highball', ice: 1, shake: 0, garn: ['mint', 'lime'], price: 15,
    tip: T('朗姆、青柠、蜂蜜，再用苏打水补满，薄荷不能少。', 'Rum, lime, honey, top with soda. Never forget the mint.') },
  { id: 'lagoon', n: T('蓝色珊瑚礁', 'Blue Lagoon'), parts: { vodka: 2, cura: 1, lemon: 1, soda: 2 }, glass: 'highball', ice: 1, shake: 0, garn: ['lemon', 'umbrella'], price: 16,
    tip: T('伏特加配蓝橙，柠檬提鲜，苏打水让它像海一样透亮。', 'Vodka and curaçao, lemon to brighten, soda to make it sea-clear.') },
  { id: 'cosmo', n: T('大都会', 'Cosmopolitan'), parts: { vodka: 2, cran: 2, lime: 1 }, glass: 'martini', ice: 0, shake: 1, garn: ['orange'], price: 18,
    tip: T('一定要摇！倒进马天尼杯，不加冰。', 'Shake it! Strain into a martini glass, no ice.') },
  { id: 'sour', n: T('威士忌酸', 'Whiskey Sour'), parts: { whiskey: 2, lemon: 1, honey: 1 }, glass: 'rocks', ice: 1, shake: 1, garn: ['cherry', 'orange'], price: 17,
    tip: T('摇匀后倒进古典杯加冰，酸甜要平衡。', 'Shake, pour over ice in a rocks glass. Balance sweet and sour.') },
  { id: 'gt', n: T('金汤力', 'Gin & Tonic'), parts: { gin: 1, soda: 3 }, glass: 'highball', ice: 1, shake: 0, garn: ['lime'], price: 12,
    tip: T('最简单也最考验分寸：一份金酒，三份气泡水。', 'Simplest and most exacting: one gin, three soda.') },
  { id: 'marg', n: T('玛格丽特', 'Margarita'), parts: { tequila: 2, lime: 1, honey: 1 }, glass: 'martini', ice: 0, shake: 1, salt: 1, garn: ['lime'], price: 18,
    tip: T('杯口沾一圈盐，摇匀，不加冰。', 'Salt the rim, shake, no ice.') },
  { id: 'starlight', n: T('深海星光', 'Deep-Sea Starlight'), parts: { gin: 2, cura: 1, lemon: 1, soda: 2 }, glass: 'highball', ice: 1, shake: 0, garn: ['cherry', 'umbrella'], price: 20,
    tip: T('阿哲的招牌：蓝色沉在杯底，越往上越透明，像从海底看星星。', "Zhe's signature: blue at the bottom fading clear, like stars seen from the seabed.") },
  { id: 'sunset', n: T('日落橙光', 'Sunset Glow'), parts: { oj: 3, gren: 1, soda: 2 }, glass: 'highball', ice: 1, shake: 0, garn: ['orange', 'cherry'], price: 12, na: 1,
    tip: T('无酒精：橙汁加苏打水，红石榴糖浆沉底。', 'Alcohol-free: orange and soda, grenadine sinking to the bottom.') },
  { id: 'virgin', n: T('无酒精莫吉托', 'Virgin Mojito'), parts: { lime: 1, honey: 1, soda: 4 }, glass: 'highball', ice: 1, shake: 0, garn: ['mint', 'lime'], price: 11, na: 1,
    tip: T('无酒精：青柠、蜂蜜、苏打水，加薄荷。', 'Alcohol-free: lime, honey, soda and mint.') },
  { id: 'berry', n: T('莓果气泡', 'Berry Fizz'), parts: { cran: 2, lemon: 1, soda: 3 }, glass: 'highball', ice: 1, shake: 0, garn: ['lemon', 'cherry'], price: 11, na: 1,
    tip: T('无酒精：蔓越莓汁、柠檬汁，再用苏打水补满。', 'Alcohol-free: cranberry, lemon, topped with soda.') },
];
const R = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

// ---------- guests ----------
const GUESTS = [
  { k: 'npc_wine', n: T('艾拉', 'Ella'), likes: ['cosmo', 'sunrise', 'berry'], hi: T('来一杯漂亮的吧，今晚的海风好舒服。', "Something pretty, please. The sea breeze is lovely tonight."), ok: T('真好看，谢谢你。', 'Gorgeous, thank you.'), bad: T('嗯……和我想的不太一样。', "Hm… not quite what I pictured.") },
  { k: 'npc_elder', n: T('哈米德爷爷', 'Grandpa Hamid'), likes: ['sour', 'virgin', 'sunset'], hi: T('年轻人，给老头子来一杯，别太烈。', "Young one, a drink for an old man. Not too strong."), ok: T('好手艺！我年轻时也这么讲究。', 'Fine work! I was just as particular in my day.'), bad: T('哎，味道有点怪啊。', 'Ah, it tastes a little odd.') },
  { k: 'npc_saree', n: T('普丽娅', 'Priya'), likes: ['lagoon', 'starlight', 'berry'], hi: T('做完 SPA 好想喝点清爽的！', 'After the spa I want something refreshing!'), ok: T('哇，像宝石一样！', 'Wow, like a jewel!'), bad: T('唔，好像少了点什么。', 'Hmm, something is missing.') },
  { k: 'npc_mariachi', n: T('卡洛斯', 'Carlos'), likes: ['marg', 'sunrise', 'mojito'], hi: T('¡Hola! 来点有家乡味道的！', "¡Hola! Something that tastes like home!"), ok: T('¡Perfecto! 我要为你弹一曲！', "¡Perfecto! I'll play you a song!"), bad: T('Ay… 不太对呀，朋友。', 'Ay… not quite, amigo.') },
  { k: 'npc_piper', n: T('伊恩', 'Ian'), likes: ['sour', 'gt', 'mojito'], hi: T('刚吹完风笛，嗓子干得冒烟。', 'Just finished piping — my throat is parched.'), ok: T('好！这杯够劲！', 'Grand! That hits the spot!'), bad: T('这……不是我点的那杯吧？', "That's… not what I ordered, is it?") },
  { k: 'npc_business', n: T('亚瑟', 'Arthur'), likes: ['gt', 'cosmo', 'starlight'], hi: T('我在写一篇酒廊专栏，给我调一杯值得写进去的。', "I'm writing a column on the lounge. Make me something worth writing about."), ok: T('这杯值得一整段。', 'This one deserves a whole paragraph.'), bad: T('我只能写「中规中矩」了。', "I'll have to call it 'serviceable'.") },
  { k: 'npc_chef', n: T('马可', 'Marco'), likes: ['mojito', 'sunset', 'lagoon'], hi: T('厨房忙完了！给我来一杯犒劳一下。', 'Kitchen is done! Pour me a reward.'), ok: T('Bellissimo！和我的浓汤一样完美。', 'Bellissimo! As perfect as my chowder.'), bad: T('火候……哦不，比例不太对。', 'The heat — no, the ratio is off.') },
];

const COIN_KEY = 'dreamship.bar.coins.v1', ALBUM_KEY = 'dreamship.bar.album.v1', BEST_KEY = 'dreamship.bar.best.v1', NA_KEY = 'dreamship.bar.na.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };

// ---------- colour helpers ----------
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function mixColor(items) {          // [{id, ml}] → {c, op}
  let w = 0, ml = 0; const acc = [0, 0, 0];
  for (const it of items) {
    const g = ING[it.id], k = it.ml * (0.08 + g.s);
    hex(g.c).forEach((v, i) => { acc[i] += v * k; }); w += k; ml += it.ml;
  }
  if (!w) return { c: '#ffffff', op: 0 };
  const str = items.reduce((s, it) => s + it.ml * ING[it.id].s, 0) / ml;
  return { c: toHex(acc.map((v) => v / w)), op: 0.42 + 0.53 * Math.min(1, str * 1.15) };
}

// ---------- the drink ----------
const fresh = () => ({ glass: 'highball', items: [], ice: 0, garn: [], salt: 0, shook: 0, spill: 0 });
const total = (d) => d.items.reduce((s, it) => s + it.ml, 0);
function addLiquid(d, id, ml) {
  const cap = GLASS[d.glass].cap, room = cap - total(d);
  if (room <= 0) { d.spill = 1; return false; }
  const take = Math.min(ml, room);
  const last = d.items[d.items.length - 1];
  if (last && last.id === id && !last.mixed) last.ml += take; else d.items.push({ id, ml: take });
  if (take < ml) d.spill = 1;
  return take === ml;
}
// bands from the bottom up: heavy syrups sink, everything else (and anything shaken) mixes
function bands(d) {
  const by = new Map();
  for (const it of d.items) {
    const k = it.mixed ? 1 : ING[it.id].d;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(it);
  }
  return [...by.entries()].sort((a, b) => b[0] - a[0]).map(([, items]) => ({ ml: items.reduce((s, x) => s + x.ml, 0), ...mixColor(items) }));
}

// liquid surface height for a fill fraction
function levelY(g, frac) {
  const f = Math.max(0, Math.min(1, frac));
  const h = g.bot - g.rim;
  return g.bot - h * (g.cone ? Math.cbrt(f) : f) * 0.97;
}

let uid = 0;
// Render a drink to an SVG string. opts.stream = {c} draws a pour stream.
function drinkSVG(d, opts = {}) {
  const g = GLASS[d.glass], id = 'mg' + (++uid);
  const tot = total(d), frac = tot / g.cap, top = levelY(g, frac);
  const bs = bands(d);
  let liquid = '', stops = '';
  if (tot > 0) {
    // gradient stops, bottom → top, with soft blend zones between bands
    let acc = 0; const pts = [];
    for (const b of bs) { const y0 = levelY(g, acc / g.cap); acc += b.ml; const y1 = levelY(g, acc / g.cap); pts.push({ y0, y1, ...b }); }
    const span = g.bot - top || 1, pos = (y) => ((g.bot - y) / span);
    const blend = d.shook && bs.length === 1 ? 0 : 0.15;
    pts.forEach((p, i) => {
      const a = Math.max(0, pos(p.y0) + (i ? blend : 0)), b = Math.min(1, pos(p.y1) - (i < pts.length - 1 ? blend : 0));
      stops += `<stop offset="${(a * 100).toFixed(1)}%" stop-color="${p.c}" stop-opacity="${p.op.toFixed(2)}"/><stop offset="${(Math.max(a, b) * 100).toFixed(1)}%" stop-color="${p.c}" stop-opacity="${p.op.toFixed(2)}"/>`;
    });
    liquid = `<rect x="0" y="${top}" width="200" height="${g.bot - top + 2 * g.by + 2}" fill="url(#${id}l)"/>
      <ellipse cx="100" cy="${top}" rx="${halfAt(g, top)}" ry="${halfAt(g, top) * g.ry / ((g.R - g.L) / 2)}" fill="#fff" opacity=".35" stroke="#fff" stroke-opacity=".6" stroke-width="1"/>`;
    if (d.shook && bs.length === 1) liquid += `<rect x="0" y="${top}" width="200" height="${Math.min(9, g.bot - top)}" fill="#fff8ec" opacity=".55"/>`;
    if (d.items.some((it) => ING[it.id].fizz)) {
      for (let i = 0; i < 9; i++) {
        const x = g.L + 14 + ((i * 37) % (g.R - g.L - 28)), dl = (i * 0.37) % 2.4;
        liquid += `<circle class="mg-fz" cx="${x}" cy="${g.bot - 6}" r="${1.6 + (i % 3) * 0.7}" fill="#fff" opacity=".7" style="animation-delay:-${dl}s;--rise:${-(g.bot - top - 10)}px"/>`;
      }
    }
  }
  let ice = '';
  if (d.ice && !g.cone) {
    const n = d.glass === 'rocks' ? 2 : 3, sz = d.glass === 'rocks' ? 40 : 36;
    for (let i = 0; i < n; i++) {
      const floatY = tot > 0 ? Math.max(g.rim + 6, top - sz * 0.35) + i * (sz * 0.72) : g.bot - sz - i * (sz * 0.8);
      const x = 100 - sz / 2 + (i % 2 ? 12 : -12) + (d.glass === 'rocks' ? (i ? 22 : -22) : 0);
      const y = Math.min(g.bot - sz - 1, floatY);
      const w = sz * 1.18, k = [3, 6, 8][i] || 1;   // the cut ice sprites (assets/minigame/ice)
      ice += `<image href="${A}ice/ice_${k}.png" x="${x - (w - sz) / 2}" y="${y - (w - sz) / 2}" width="${w}" height="${w}" opacity=".85" preserveAspectRatio="xMidYMid meet" transform="rotate(${i % 2 ? 9 : -7} ${x + sz / 2} ${y + sz / 2})"/>`;
    }
  }
  const stream = opts.stream ? `<rect x="${(g.L + g.R) / 2 + 18}" y="-30" width="6" height="${top + 30 - (tot ? 0 : -2)}" rx="3" fill="${opts.stream}" opacity=".85" class="mg-stream"/>` : '';
  // garnishes
  let gar = '';
  const rimR = g.R - 6, gy = g.rim;
  for (const k of d.garn) {
    const G = GARN[k], img = (x, y, w, rot = 0) => `<image href="${A + G.img}.png" x="${x}" y="${y}" width="${w}" height="${w}" transform="rotate(${rot} ${x + w / 2} ${y + w / 2})" preserveAspectRatio="xMidYMid meet"/>`;
    if (G.at === 'rim') gar += img(rimR - 26, gy - 34, 62, k === 'lime' ? -20 : 12);
    else if (G.at === 'top') gar += img(100 - 22, (tot ? top : g.bot) - 30, 44, -8);
    else if (G.at === 'crown') gar += img(g.L + 10, gy - 40, 66, -10);
    else if (G.at === 'stick') gar += img(g.L - 22, gy - 80, 86, -18);
    else if (G.at === 'pick') gar += img(100 - 40, gy - 40, 92, 28);
  }
  const salt = d.salt ? `<ellipse cx="100" cy="${g.rim}" rx="${(g.R - g.L) / 2 + 2}" ry="${g.ry}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="2 3" stroke-linecap="round" opacity=".95"/>` : '';
  return `<svg viewBox="0 -40 200 300" class="mg-glass" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="${id}c"><path d="${g.in}"/></clipPath>
      <linearGradient id="${id}l" gradientUnits="userSpaceOnUse" x1="0" y1="${g.bot}" x2="0" y2="${top}">${stops}</linearGradient>
      <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".18" stop-color="#fff" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <ellipse cx="100" cy="250" rx="70" ry="7" fill="#000" opacity=".28"/>
    ${stream}
    ${glassImg(g, 1)}
    <g clip-path="url(#${id}c)">${liquid}${ice}</g>
    ${glassImg(g, 0.5)}
    ${salt}${gar}
  </svg>`;
}

// ---------- scoring ----------
function judge(d, r) {
  const tot = total(d) || 1, want = Object.values(r.parts).reduce((a, b) => a + b, 0);
  const have = {}; d.items.forEach((it) => { have[it.id] = (have[it.id] || 0) + it.ml; });
  const ids = new Set([...Object.keys(have), ...Object.keys(r.parts)]);
  let diff = 0, worst = null;
  for (const k of ids) {
    const a = (have[k] || 0) / tot, t = (r.parts[k] || 0) / want, e = a - t;
    diff += Math.abs(e);
    if (!worst || Math.abs(e) > Math.abs(worst.e)) worst = { k, e, extra: !r.parts[k], missing: !have[k] };
  }
  const ratio = Math.max(0, 1 - diff * 0.75);
  const target = want * ML, vol = Math.max(0, 1 - Math.abs(tot - target) / target);
  const method = (!!d.shook === !!r.shake) ? 1 : 0, glass = d.glass === r.glass ? 1 : 0;
  const ice = (!!d.ice === !!r.ice) ? 1 : 0;
  const hit = r.garn.filter((k) => d.garn.includes(k)).length, extra = d.garn.filter((k) => !r.garn.includes(k)).length;
  let garn = Math.max(0, hit / r.garn.length - 0.2 * extra);
  if (r.salt && !d.salt) garn *= 0.5;
  let s = 0.45 * ratio + 0.1 * vol + 0.12 * method + 0.12 * glass + 0.08 * ice + 0.13 * garn - (d.spill ? 0.12 : 0);
  s = Math.max(0, Math.min(1, s));
  const notes = [];
  if (worst && Math.abs(worst.e) > 0.06) notes.push(worst.extra ? T(`不该加${ING[worst.k].n}`, `No ${ING[worst.k].n} in this one`) : worst.missing ? T(`少了${ING[worst.k].n}`, `Missing ${ING[worst.k].n}`) : worst.e > 0 ? T(`${ING[worst.k].n}多了`, `Too much ${ING[worst.k].n}`) : T(`${ING[worst.k].n}少了`, `Not enough ${ING[worst.k].n}`));
  if (vol < 0.65) notes.push(tot < target ? T('分量太少', 'Too little') : T('倒太满了', 'Too much'));
  if (!glass) notes.push(T(`应该用${GLASS[r.glass].n}`, `Should be a ${GLASS[r.glass].n} glass`));
  if (!method) notes.push(r.shake ? T('这杯需要摇匀', 'This one needs shaking') : T('这杯不用摇', 'This one is not shaken'));
  if (!ice) notes.push(r.ice ? T('忘了加冰', 'Forgot the ice') : T('这杯不加冰', 'No ice in this one'));
  if (hit < r.garn.length) notes.push(T('装饰不对', 'Garnish not right'));
  if (r.salt && !d.salt) notes.push(T('杯口要沾盐', 'Salt the rim'));
  if (d.spill) notes.push(T('洒出来了', 'Spilled'));
  const stars = s >= 0.88 ? 3 : s >= 0.7 ? 2 : s >= 0.48 ? 1 : 0;
  return { s, stars, notes, ratio };
}
// which known recipe does a free-made drink match (for the recipe book)
function recognise(d) {
  let best = null;
  for (const r of RECIPES) { const j = judge(d, r); if (j.ratio > 0.86 && (!best || j.s > best.j.s)) best = { r, j }; }
  return best && best.j.s > 0.7 ? best.r : null;
}
function beauty(d) {
  const bs = bands(d), tot = total(d), g = GLASS[d.glass];
  let s = 0;
  s += Math.min(1, tot / (g.cap * 0.7)) * 0.3;
  s += Math.min(2, bs.length - 1) * 0.15;
  s += Math.min(3, d.garn.length) * 0.1;
  s += d.ice && !g.cone ? 0.05 : 0;
  s += bs.some((b) => b.op > 0.6) ? 0.1 : 0;
  s += d.salt ? 0.03 : 0;
  return Math.max(0, Math.min(1, s - (d.spill ? 0.1 : 0)));
}

// ---------- pour sound: a real recording (Mixkit), looped while the bottle is held ----------
// with ice in the glass the take has cubes knocking about in it
let pourH = null;
function pourSound(on) {
  if (on) {
    pourH?.stop();
    pourH = st?.d?.ice ? playLoop('barPourIce', { vol: 0.75, loopStart: 0.6, loopEnd: 3.2 }) : playLoop('barPour', { vol: 1, loopStart: 0.8, loopEnd: 4.0 });
  } else if (pourH) { pourH.stop(); pourH = null; }
}

// ---------- UI ----------
const CSS = `
#mg-bar{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f5e6c4;user-select:none;
  background:#0c1a22 url(${A}bg_bar.jpg) center 30%/cover no-repeat;overflow:hidden}
#mg-bar::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,16,22,.35),rgba(6,16,22,.15) 40%,rgba(6,16,22,.72) 78%,rgba(6,16,22,.9));pointer-events:none}
#mg-bar *{box-sizing:border-box}
#mg-bar .mg-top{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:14px;padding:0 18px;
  background:linear-gradient(180deg,rgba(8,22,30,.92),rgba(8,22,30,.55));border-bottom:1px solid rgba(227,181,82,.45);z-index:3}
#mg-bar .mg-title{font-size:19px;letter-spacing:3px;color:#e3b552;font-weight:bold}
#mg-bar .mg-sp{flex:1}
#mg-bar .mg-coin{background:rgba(0,0,0,.35);border:1px solid rgba(227,181,82,.6);border-radius:16px;padding:4px 12px;font-size:15px}
#mg-bar button{font-family:inherit;cursor:pointer}
#mg-bar .mg-btn{background:linear-gradient(180deg,#24414f,#173039);color:#f5e6c4;border:1px solid #e3b552;border-radius:8px;padding:8px 16px;font-size:15px;transition:transform .1s,filter .1s}
#mg-bar .mg-btn:hover{filter:brightness(1.18)}#mg-bar .mg-btn:active{transform:scale(.96)}
#mg-bar .mg-btn.gold{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05;font-weight:bold}
#mg-bar .mg-btn.ghost{background:rgba(0,0,0,.3)}
#mg-bar .mg-btn:disabled{opacity:.4;cursor:default}
#mg-bar .mg-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px}
#mg-bar .mg-main{position:absolute;left:0;right:0;top:54px;bottom:0;display:grid;grid-template-columns:minmax(220px,24%) 1fr minmax(320px,34%);gap:10px;padding:12px 16px 14px;z-index:2}
#mg-bar .mg-main.order{grid-template-columns:minmax(340px,33%) 1fr minmax(300px,30%)}
#mg-bar .mg-left{display:flex;flex-direction:column;gap:10px;min-height:0}
#mg-bar .mg-guest{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
#mg-bar .mg-guest img.pt{max-height:100%;max-width:100%;object-fit:contain;filter:drop-shadow(0 8px 14px rgba(0,0,0,.5));animation:mgIn .5s ease-out}
#mg-bar .mg-guest.leave img.pt{animation:mgOut .5s ease-in forwards}
@keyframes mgIn{from{transform:translateX(-60px);opacity:0}to{transform:none;opacity:1}}
@keyframes mgOut{to{transform:translateX(-80px);opacity:0}}
#mg-bar .mg-say{position:absolute;top:4px;left:4px;right:4px;background:#fdf6e3;color:#3a2a12;border-radius:12px;padding:9px 12px;font-size:14px;line-height:1.5;box-shadow:0 4px 14px rgba(0,0,0,.35);z-index:1}
#mg-bar .mg-say b{color:#9a6b12}
#mg-bar .mg-ticket{background:#fbf3df;color:#3a2a12;border-radius:6px;padding:10px 12px 12px;box-shadow:0 6px 18px rgba(0,0,0,.45);position:relative;font-size:13.5px;line-height:1.55;
  background-image:repeating-linear-gradient(0deg,transparent 0 21px,rgba(160,120,40,.12) 21px 22px)}
#mg-bar .mg-ticket::before{content:"";position:absolute;left:0;right:0;top:-6px;height:6px;background:radial-gradient(circle at 5px 6px,transparent 4px,#fbf3df 4.5px) 0 0/10px 6px repeat-x}
#mg-bar .mg-ticket h4{margin:0 0 4px;font-size:17px;color:#7a3e0a;display:flex;justify-content:space-between;align-items:baseline}
#mg-bar .mg-ticket h4 small{font-size:12px;color:#9a6b12}
#mg-bar .mg-ticket .row{display:flex;justify-content:space-between}
#mg-bar .mg-ticket .tag{display:inline-block;background:#efe0bb;border-radius:4px;padding:0 6px;margin:2px 4px 0 0;font-size:12.5px}
#mg-bar .mg-time{height:6px;border-radius:3px;background:rgba(0,0,0,.18);margin-top:8px;overflow:hidden}
#mg-bar .mg-time i{display:block;height:100%;background:linear-gradient(90deg,#d94b3a,#e8b33c,#56b26b);transition:width .25s linear}
#mg-bar .mg-mid{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:0;position:relative}
#mg-bar .mg-glasses{display:flex;gap:6px;margin-bottom:auto;margin-top:2px;flex-wrap:wrap;justify-content:center}
#mg-bar .chip{background:rgba(6,20,28,.72);border:1px solid rgba(227,181,82,.45);color:#f5e6c4;border-radius:18px;padding:5px 12px;font-size:13.5px}
#mg-bar .chip.on{background:#e3b552;color:#2a1b05;border-color:#e3b552;font-weight:bold}
#mg-bar .mg-stage{position:relative;height:min(58vh,470px);aspect-ratio:200/300;margin-top:8px}
#mg-bar .mg-stage .mg-glass{width:100%;height:100%;overflow:visible;position:relative}
#mg-bar .mg-stage::before{content:"";position:absolute;left:-30%;right:-30%;top:5%;bottom:-4%;background:radial-gradient(closest-side,rgba(4,12,18,.78),rgba(4,12,18,.45) 60%,transparent);pointer-events:none}
#mg-bar .mg-stage.shaking .mg-glass{opacity:0}
#mg-bar .mg-shaker{position:absolute;left:50%;top:40%;width:46%;transform:translate(-50%,-50%);display:none;filter:drop-shadow(0 8px 10px rgba(0,0,0,.5))}
#mg-bar .mg-stage.shaking .mg-shaker{display:block;animation:mgShake .16s ease-in-out infinite alternate}
@keyframes mgShake{from{transform:translate(-62%,-56%) rotate(-24deg)}to{transform:translate(-38%,-44%) rotate(20deg)}}
#mg-bar .mg-pourb{position:absolute;width:30%;right:7%;top:-17%;transform-origin:30% 20%;transform:rotate(-122deg);pointer-events:none;filter:drop-shadow(0 6px 8px rgba(0,0,0,.45));display:none}
#mg-bar .mg-stage.pouring .mg-pourb{display:block}
#mg-bar .mg-stream{animation:mgStream .25s linear infinite}
@keyframes mgStream{0%{opacity:.75}50%{opacity:.95}100%{opacity:.75}}
#mg-bar .mg-fz{animation:mgFz 2.4s linear infinite}
@keyframes mgFz{from{transform:translateY(0);opacity:.0}10%{opacity:.75}to{transform:translateY(var(--rise));opacity:0}}
#mg-bar .mg-meter{margin-top:4px;font-size:13px;color:#f5e6c4;text-align:center;min-height:38px;max-width:96%;text-shadow:0 1px 3px #000}
#mg-bar .mg-meter span{display:inline-block;margin:0 5px;white-space:nowrap}
#mg-bar .mg-meter i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:4px;vertical-align:-1px;border:1px solid rgba(255,255,255,.6)}
#mg-bar .mg-acts{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;justify-content:center}
#mg-bar .mg-right{background:rgba(6,18,25,.78);border:1px solid rgba(227,181,82,.4);border-radius:12px;padding:10px 12px;overflow:auto;min-height:0;backdrop-filter:blur(3px)}
#mg-bar .mg-right h5{margin:6px 2px 6px;font-size:13px;color:#e3b552;letter-spacing:2px;font-weight:normal;display:flex;justify-content:space-between}
#mg-bar .mg-right h5 small{color:#bfae8a;letter-spacing:0}
#mg-bar .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:6px}
#mg-bar .card{position:relative;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(227,181,82,.25);border-radius:9px;padding:4px 2px 3px;text-align:center;cursor:pointer;touch-action:none;transition:background .12s,transform .12s}
#mg-bar .card:hover{background:rgba(227,181,82,.16)}
#mg-bar .card.on{background:rgba(227,181,82,.32);border-color:#e3b552}
#mg-bar .card.hold{transform:scale(.94);background:rgba(227,181,82,.4)}
#mg-bar .card img{height:58px;width:100%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 3px 4px rgba(0,0,0,.45))}
#mg-bar .card div{font-size:12px;line-height:1.25;color:#f1e3c0;pointer-events:none}
#mg-bar .mg-hint{font-size:12px;color:#bfae8a;margin:2px 2px 4px}
#mg-bar .mg-pop{position:absolute;inset:0;background:rgba(3,10,14,.6);display:flex;align-items:center;justify-content:center;z-index:5;animation:mgFade .2s}
@keyframes mgFade{from{opacity:0}}
#mg-bar .mg-card{background:linear-gradient(180deg,#132a35,#0c1d25);border:1.5px solid #e3b552;border-radius:14px;padding:22px 26px;min-width:340px;max-width:min(680px,92vw);max-height:86vh;overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.6);text-align:center}
#mg-bar .mg-card h3{margin:0 0 6px;color:#e3b552;font-size:22px;letter-spacing:2px}
#mg-bar .mg-card p{margin:6px 0;line-height:1.6}
#mg-bar .stars{font-size:34px;letter-spacing:6px;margin:6px 0}
#mg-bar .stars .off{filter:grayscale(1) brightness(.5)}
#mg-bar .notes{font-size:13.5px;color:#f0b9a6}
#mg-bar .mode2{display:flex;gap:16px;justify-content:center;margin:16px 0 8px;flex-wrap:wrap}
#mg-bar .mode2 button{width:220px;padding:16px 14px;border-radius:12px;border:1.5px solid #e3b552;background:rgba(255,255,255,.05);color:#f5e6c4;text-align:left}
#mg-bar .mode2 button:hover{background:rgba(227,181,82,.15)}
#mg-bar .mode2 b{display:block;font-size:18px;color:#e3b552;margin-bottom:4px}
#mg-bar .mode2 span{font-size:13px;line-height:1.5;color:#d9c9a5}
#mg-bar .mg-nights{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0 6px}
#mg-bar .mg-nights button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 6px;border-radius:12px;border:1.5px solid rgba(227,181,82,.6);background:rgba(255,255,255,.05);color:#f5e6c4;cursor:pointer;transition:background .12s,transform .12s}
#mg-bar .mg-nights button:hover:not(:disabled){background:rgba(227,181,82,.15);transform:translateY(-2px)}
#mg-bar .mg-nights button.ok{background:rgba(227,181,82,.18);border-color:#e3b552}
#mg-bar .mg-nights button:disabled{opacity:.45;cursor:default;filter:grayscale(.6)}
#mg-bar .mg-nights b{font-size:15px;color:#e3b552}
#mg-bar .mg-nights i{font-style:normal;font-size:13px}
#mg-bar .mg-nights small{font-size:11.5px;color:#bfae8a}
#mg-bar .mg-utag{display:inline-block;background:rgba(227,181,82,.15);border:1px solid rgba(227,181,82,.4);border-radius:4px;padding:0 6px;margin:2px 4px 0 0;font-size:12.5px}
#mg-bar .mg-shoplist{display:flex;flex-direction:column;gap:8px;margin-top:10px;text-align:left}
#mg-bar .mg-upg{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.05);border:1px solid rgba(227,181,82,.4);border-radius:12px;padding:8px 12px}
#mg-bar .mg-upg>div{flex:1;min-width:0}
#mg-bar .mg-upg .ic{font-size:28px}
#mg-bar .mg-upg small{color:#e3b552;font-weight:bold}
#mg-bar .mg-upg .d{font-size:12.5px;color:#d9c9a5;margin-top:2px}
#mg-bar .mg-upg .max{font-size:13px;color:#9fe0a5;font-weight:bold}
#mg-bar .goal-ok{color:#9fe0a5;font-weight:bold}
#mg-bar .combo{color:#ffb35c;font-weight:bold;font-style:normal}
#mg-bar .mg-goal{font-size:16px;border-radius:10px;padding:8px 12px;margin:8px auto;max-width:420px}
#mg-bar .mg-goal.ok{background:rgba(120,200,130,.15);color:#9fe0a5}
#mg-bar .mg-goal.no{background:rgba(220,110,80,.15);color:#f2a58a}
#mg-bar .tog{display:inline-flex;align-items:center;gap:8px;font-size:14px;cursor:pointer;margin-top:6px}
#mg-bar .tog input{width:16px;height:16px;accent-color:#e3b552}
#mg-bar .book{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;text-align:left;margin-top:10px}
#mg-bar .book .it{background:rgba(255,255,255,.05);border:1px solid rgba(227,181,82,.3);border-radius:10px;padding:8px 10px;display:flex;gap:8px;align-items:flex-start}
#mg-bar .book .it .gl{width:58px;flex:none;height:86px}
#mg-bar .book .it b{color:#e3b552;font-size:15px}
#mg-bar .book .it .lk{opacity:.45}
#mg-bar .book .it p{margin:2px 0;font-size:12.5px;line-height:1.45;color:#d9c9a5}
#mg-bar .mg-zhe{position:relative;flex:1;min-height:0;display:flex;align-items:flex-end;justify-content:center}
#mg-bar .mg-zhe img{max-height:100%;max-width:100%;object-fit:contain;filter:drop-shadow(0 8px 14px rgba(0,0,0,.5))}
#mg-bar input.nm{background:rgba(0,0,0,.35);border:1px solid #e3b552;border-radius:6px;color:#f5e6c4;padding:7px 10px;font-size:15px;width:240px;font-family:inherit;text-align:center}
#mg-bar .mg-toast{position:absolute;left:50%;top:70px;transform:translateX(-50%);background:rgba(8,22,30,.92);border:1px solid #e3b552;border-radius:20px;padding:7px 18px;z-index:6;font-size:14px;animation:mgFade .2s;pointer-events:none}
#mg-bar .mg-seats{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px}
#mg-bar .mg-seat{position:relative;flex:1;min-height:0;background:#fbf3df;color:#3a2a12;border-radius:10px;padding:6px 8px 7px;display:grid;grid-template-columns:64px 1fr;grid-template-rows:minmax(0,1fr) auto;gap:3px 7px;box-shadow:0 6px 16px rgba(0,0,0,.4);cursor:pointer;border:2px solid transparent;transition:transform .35s,opacity .35s,border-color .15s}
#mg-bar .mg-seat:hover{border-color:#e3b552}
#mg-bar .mg-seat.empty{background:rgba(6,18,25,.45);border:1.5px dashed rgba(227,181,82,.4);color:#bfae8a;display:flex;align-items:center;justify-content:center;cursor:default;box-shadow:none;font-size:13px}
#mg-bar .mg-seat .who{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:0}
#mg-bar .mg-seat .who img{max-height:calc(100% - 17px);max-width:100%;object-fit:contain;animation:mgIn .45s ease-out}
#mg-bar .mg-seat .who img.tint{filter:sepia(.6) saturate(2.4) hue-rotate(-30deg) brightness(.92)}
#mg-bar .mg-seat .who b{font-size:12px;color:#7a3e0a;white-space:nowrap}
#mg-bar .mg-seat .want{display:flex;gap:7px;min-height:0}
#mg-bar .mg-seat .pic{height:100%;max-width:45%;aspect-ratio:200/300;flex:none;background:radial-gradient(closest-side,#24485a,#0f222b);border-radius:8px;padding:2px}
#mg-bar .mg-seat .pic svg{width:100%;height:100%;overflow:visible}
#mg-bar .mg-seat .info{display:flex;flex-direction:column;gap:4px;min-width:0;min-height:0;flex:1;overflow:hidden}
#mg-bar .mg-seat h6{margin:0;font-size:14.5px;color:#7a3e0a;display:flex;justify-content:space-between;gap:4px}
#mg-bar .mg-seat .info small{font-size:12px;color:#9a6b12}
#mg-bar .mg-seat .ics{display:flex;flex-wrap:wrap;gap:4px}
#mg-bar .mg-seat .ri{position:relative;width:34px;height:34px;background:#efe0bb;border-radius:7px;display:inline-flex;align-items:center;justify-content:center}
#mg-bar .mg-seat .ri.ml{width:46px;height:52px;flex-direction:column;justify-content:flex-start;padding-top:3px}
#mg-bar .mg-seat .ri img{max-width:30px;max-height:30px;object-fit:contain}
#mg-bar .mg-seat .ri.ml img{max-width:40px;max-height:34px}
#mg-bar .mg-seat .ri em{position:absolute;left:0;right:0;bottom:1px;text-align:center;font-size:11px;font-style:normal;font-weight:bold;color:#7a3e0a;line-height:14px}
#mg-bar .mg-pbar{position:relative;width:min(400px,28vw);height:26px;margin:6px auto 2px;border-radius:13px;background:rgba(10,24,32,.85);border:2px solid #f5e6c4;overflow:hidden}
#mg-bar .mg-pbar .zone{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(45deg,#ffd35a,#ffd35a 6px,#f6c23e 6px,#f6c23e 12px);opacity:.85}
#mg-bar .mg-pbar .over{position:absolute;top:0;bottom:0;right:0;background:rgba(200,40,20,.5)}
#mg-bar .mg-pbar i{position:absolute;top:-2px;bottom:-2px;width:5px;margin-left:-2.5px;background:#fff;box-shadow:0 0 6px #fff;border-radius:3px}
#mg-bar .mg-pbar span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:6px;color:#fff;font-size:13px;text-shadow:0 1px 2px #000;font-weight:bold;white-space:nowrap}
#mg-bar .mg-pbar span small{font-weight:normal;opacity:.85}
#mg-bar .mg-pbar.ok{border-color:#ffd35a;box-shadow:0 0 10px rgba(255,211,90,.7)}
#mg-bar .mg-seat .mg-time{grid-column:1/3;margin-top:2px}
#mg-bar .mg-seat .fb{position:absolute;inset:0;background:rgba(251,243,223,.96);border-radius:9px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;text-align:center;font-size:13.5px;padding:8px 8px 8px 74px}
#mg-bar .mg-seat .fb .st{font-size:22px;letter-spacing:2px}
#mg-bar .mg-seat .fb small{font-size:12px;color:#9a5b2a}
#mg-bar .mg-seat.angry{animation:mgShk .1s 8;background:#ffe2d8;border-color:#d94b3a}
#mg-bar .mg-seat.angry .fb{background:rgba(255,226,216,.97);color:#a52a12}
#mg-bar .mg-seat .fb ~ .fume, #mg-bar .mg-seat .fume{position:absolute;left:46px;top:2px;font-size:22px;z-index:1}
#mg-bar .mg-seat .who{position:relative;z-index:1}
#mg-bar .mg-seat.out{opacity:0;transform:translateX(-40px)}
@keyframes mgShk{0%,100%{transform:translateX(0)}50%{transform:translateX(-4px)}}
#mg-bar .mg-stat{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12.5px;background:rgba(6,18,25,.72);border:1px solid rgba(227,181,82,.35);border-radius:8px;padding:4px 4px 4px 10px}
#mg-bar .mg-stat .mg-btn{padding:4px 10px;font-size:13px}
`;

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const parts = (r) => Object.entries(r.parts).map(([k, v]) => `<span class="tag">${ING[k].n} ${v * ML}ml</span>`).join('');
const garnText = (r) => r.garn.map((k) => GARN[k].n).join(T('、', ', ')) + (r.salt ? T('、盐边', ', salt rim') : '');

let root = null, st = null;
export const barOpen = () => !!root;

export function openBar() {
  if (root) return;
  if (!document.getElementById('mg-bar-css')) { const s = el('style'); s.id = 'mg-bar-css'; s.textContent = CSS; document.head.append(s); }
  root = el('div'); root.id = 'mg-bar';
  document.body.append(root);
  st = { mode: null, d: fresh(), coins: lsGet(COIN_KEY, 0), na: lsGet(NA_KEY, false), timers: [] };
  root.addEventListener('pointerup', stopPour); root.addEventListener('pointerleave', stopPour);
  addEventListener('keydown', onKey, true);
  play('glass', { vol: 0.5 });
  menu();
}

function closeBar() {
  if (!root) return;
  stopPour(); clearTimers();
  removeEventListener('keydown', onKey, true);
  const r = root;
  setTimeout(() => { r.remove(); root = null; st = null; }, 0); // let other Esc listeners still see the modal this tick
}
function onKey(e) {
  if (e.code === 'Escape') {
    e.stopPropagation();
    const pop = root.querySelector('.mg-pop[data-esc]');
    if (pop) pop.remove(); else if (st.mode) menu(); else closeBar();
  }
}
function clearTimers() { st?.timers.forEach((t) => clearInterval(t)); if (st) st.timers = []; }
function toast(msg) { root.querySelector('.mg-toast')?.remove(); const t = el('div', 'mg-toast', msg); root.append(t); setTimeout(() => t.remove(), 1600); }
function topbar(title) {
  return `<div class="mg-top"><span class="mg-title">✦ ${title} ✦</span><span class="mg-sp"></span>
    <span class="mg-coin">🪙 <b data-coins>${st.coins}</b></span>
    ${st.mode ? `<button class="mg-btn ghost" data-a="menu">${T('换模式', 'Modes')}</button>` : ''}
    <button class="mg-btn mg-x ghost" data-a="close" title="Esc">✕</button></div>`;
}
function wireTop() {
  root.querySelector('[data-a=close]').onclick = () => { play('click', { vol: 0.45 }); closeBar(); };
  const m = root.querySelector('[data-a=menu]'); if (m) m.onclick = () => { play('click', { vol: 0.45 }); menu(); };
}

// ---------- mode menu ----------
function menu() {
  clearTimers(); stopPour();
  st.mode = null; st.d = fresh();
  root.innerHTML = topbar(T('星光酒廊 · 调酒', 'Starlight Lounge · Mixology')) + `
    <div class="mg-pop" style="background:rgba(3,10,14,.35)"><div class="mg-card">
      <div style="display:flex;gap:16px;align-items:center;text-align:left">
        <img src="assets/portraits/npc_bartender_chibi.png" style="height:130px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5))">
        <div><h3 style="text-align:left">${T('阿哲', 'Zhe')}</h3>
        <p>${T('今晚想当一回调酒师？吧台交给你了。<br>自己随便调着玩，还是帮我招呼客人？', 'Want to tend bar tonight? The counter is yours.<br>Play around on your own, or help me serve the guests?')}</p></div>
      </div>
      <div class="mode2">
        <button data-m="free"><b>🎨 ${T('自由调制', 'Free Mixing')}</b><span>${T('不限时、不限材料，调一杯最好看的酒，收进作品集。', 'No timer, any ingredients. Make the prettiest drink and keep it in your album.')}</span></button>
        <button data-m="order"><b>🧾 ${T('接单营业', 'Take Orders')}</b><span>${T('照着客人想要的成品调酒，点客人上酒。一晚比一晚忙，赚够目标解锁下一晚，金币可以买升级。', 'Mix the drink each guest pictures, then tap them to serve. Every night is busier; hit the goal to unlock the next and spend coins on upgrades.')}</span></button>
      </div>
      <label class="tog"><input type="checkbox" data-na ${st.na ? 'checked' : ''}> ${T('无酒精模式（客人只点无酒精饮品）', 'Alcohol-free (guests only order mocktails)')}</label>
      <p style="font-size:12.5px;color:#bfae8a;margin-top:10px">${T('最佳营业纪录', 'Best shift')}：🪙 ${lsGet(BEST_KEY, 0)} · ${T('作品集', 'Album')} ${lsGet(ALBUM_KEY, []).length}</p>
    </div></div>`;
  wireTop();
  root.querySelector('[data-na]').onchange = (e) => { st.na = e.target.checked; lsSet(NA_KEY, st.na); };
  root.querySelector('[data-m=free]').onclick = () => { play('click', { vol: 0.45 }); startFree(); };
  root.querySelector('[data-m=order]').onclick = () => { play('click', { vol: 0.45 }); nights(); };
  const mp = root.querySelector('.mg-pop'); mp.addEventListener('click', (e) => { if (e.target === mp) closeBar(); });   // tap outside the card to leave
}

// ---------- the workbench (shared by both modes) ----------
function bench(leftHTML) {
  root.innerHTML = topbar(st.mode === 'free' ? T('自由调制', 'Free Mixing') : T('接单营业', 'Taking Orders')) + `
    <div class="mg-main${st.mode === 'order' ? ' order' : ''}">
      <div class="mg-left">${leftHTML}</div>
      <div class="mg-mid">
        <div class="mg-glasses">${Object.entries(GLASS).map(([k, g]) => `<button class="chip" data-gl="${k}">${g.n}</button>`).join('')}</div>
        <div class="mg-stage"><div data-svg style="width:100%;height:100%"></div>
          <img class="mg-shaker" src="${A}garnish/shaker.png"><img class="mg-pourb" src=""></div>
        <div class="mg-meter" data-meter></div>
        <div class="mg-acts">
          <button class="mg-btn" data-a="shake">🍸 ${T('摇匀', 'Shake')}</button>
          <button class="mg-btn" data-a="dump">🗑 ${T('倒掉重来', 'Start over')}</button>
          <button class="mg-btn gold" data-a="serve">${st.mode === 'free' ? T('✨ 完成', '✨ Done') : T('🛎 上酒', '🛎 Serve')}</button>
        </div>
      </div>
      <div class="mg-right">
        <h5>${T('烈酒与利口酒', 'Spirits & liqueur')}<small>${T('按住倒酒', 'hold to pour')}</small></h5>
        <div class="grid" data-g="spirit">${SPIRITS.map(card).join('')}</div>
        <h5>${T('果汁、糖浆与气泡水', 'Juice, syrup & soda')}</h5>
        <div class="grid" data-g="mixer">${MIXERS.map(card).join('')}</div>
        <h5>${T('冰与杯口', 'Ice & rim')}</h5>
        <div class="grid"><div class="card" data-ice><img src="${A}ice/ice_1.png"><div>${T('冰块', 'Ice')}</div></div>
          <div class="card" data-salt><div style="height:58px;display:flex;align-items:center;justify-content:center;font-size:30px">🧂</div><div>${T('盐边', 'Salt rim')}</div></div></div>
        <h5>${T('装饰', 'Garnish')}<small>${T('点一下放上/取下，最多 3 个', 'tap to add/remove, max 3')}</small></h5>
        <div class="grid">${Object.entries(GARN).map(([k, g]) => `<div class="card" data-garn="${k}"><img src="${A + g.img}.png"><div>${g.n}</div></div>`).join('')}</div>
      </div>
    </div>`;
  wireTop();
  root.querySelectorAll('[data-gl]').forEach((b) => b.onclick = () => {
    if (st.shaking) return;
    if (total(st.d) > 0 && b.dataset.gl !== st.d.glass) { toast(T('杯里还有酒，先倒掉再换杯', 'Empty the glass before switching')); return; }
    st.d.glass = b.dataset.gl; if (GLASS[st.d.glass].cone) st.d.ice = 0; play('select', { vol: 0.5 }); draw();
  });
  root.querySelectorAll('[data-ing]').forEach((c) => c.addEventListener('pointerdown', (e) => { e.preventDefault(); startPour(c.dataset.ing, c); }));
  root.querySelector('[data-ice]').onclick = () => {
    if (GLASS[st.d.glass].cone) { toast(T('马天尼杯不加冰', 'No ice in a martini glass')); return; }
    st.d.ice = st.d.ice ? 0 : 1; if (st.d.ice) play('barIce', { vol: 1, gap: 400 }); else BS.fx('iceOut'); draw();
  };
  root.querySelector('[data-salt]').onclick = () => { st.d.salt = st.d.salt ? 0 : 1; if (st.d.salt) BS.fx('salt'); else play('click', { vol: 0.4 }); draw(); };
  root.querySelectorAll('[data-garn]').forEach((c) => c.onclick = () => {
    const k = c.dataset.garn, i = st.d.garn.indexOf(k);
    if (i >= 0) st.d.garn.splice(i, 1);
    else if (st.d.garn.length >= 3) { toast(T('最多放 3 个装饰', 'Up to 3 garnishes')); return; }
    else st.d.garn.push(k);
    if (i < 0) BS.fx('garnish'); else play('click', { vol: 0.4 }); draw();
  });
  root.querySelector('[data-a=shake]').onclick = shake;
  root.querySelector('[data-a=dump]').onclick = () => { if (st.shaking) return; const g = st.d.glass; if (total(st.d)) BS.fx('dump', 0, !!st.d.ice); else play('click', { vol: 0.4 }); st.d = fresh(); st.lastIng = null; st.d.glass = g; draw(); };
  root.querySelector('[data-a=serve]').onclick = () => { if (st.shaking || st.pour) return; if (total(st.d)) BS.fx('serve'); st.mode === 'free' ? finishFree() : serve(); };
  draw();
}
function card(id) { const g = ING[id]; return `<div class="card" data-ing="${id}"><img src="${A + g.img}.png"><div>${g.n}</div></div>`; }

function draw(stream) {
  if (!root) return;
  const d = st.d;
  root.querySelector('[data-svg]').innerHTML = drinkSVG(d, { stream });
  root.querySelectorAll('[data-gl]').forEach((b) => b.classList.toggle('on', b.dataset.gl === d.glass));
  root.querySelector('[data-ice]').classList.toggle('on', !!d.ice);
  root.querySelector('[data-salt]').classList.toggle('on', !!d.salt);
  root.querySelectorAll('[data-garn]').forEach((c) => c.classList.toggle('on', d.garn.includes(c.dataset.garn)));
  const sum = {}; d.items.forEach((it) => { sum[it.id] = (sum[it.id] || 0) + it.ml; });
  const tot = total(d), cap = GLASS[d.glass].cap;
  root.querySelector('[data-meter]').innerHTML = pourBar(sum) + (tot
    ? Object.entries(sum).map(([k, v]) => `<span><i style="background:${ING[k].c}"></i>${ING[k].n} ${Math.round(v)}ml</span>`).join('') + `<br><span style="opacity:.75">${T('合计', 'Total')} ${Math.round(tot)} / ${cap}ml${d.shook ? T(' · 已摇匀', ' · shaken') : ''}</span>`
    : `<span style="opacity:.7">${T('选好杯子，按住右边的瓶子倒酒', 'Pick a glass, then hold a bottle on the right to pour')}</span>`);
}
// order mode: a toaster-style bar for the bottle being poured, aimed at the guest who wants it
function pourTarget(id) {
  const live = st.mode === 'order' && st.shift ? st.shift.seats.filter((c) => c && !c.gone && c.r.parts[id]) : [];
  if (!live.length) return null;
  const poured = new Set(st.d.items.map((x) => x.id));
  const fit = (c) => [...poured].reduce((n, k) => n + (c.r.parts[k] ? 1 : -1), 0) + (st.d.glass === c.r.glass ? 0.5 : 0);
  const c = live.sort((a, b) => fit(b) - fit(a) || a.left - b.left)[0];
  return { ml: c.r.parts[id] * ML, g: c.g.n };
}
const pourZone = (ml) => { const w = Math.max(6, ml * 0.15); return [ml - w, ml + w]; };
function pourBar(sum) {
  const id = st.lastIng; if (!id) return '';
  const t = pourTarget(id), have = sum[id] || 0;
  if (!t) return st.mode === 'order' ? `<div class="mg-pbar over-all"><div class="over" style="width:100%"></div><span>${ING[id].n} ${Math.round(have)}ml · ${T('客人都没点这个', 'Nobody ordered this')}</span></div>` : '';
  const max = t.ml * 1.5, [lo, hi] = pourZone(t.ml);
  const word = have < lo ? T('还差一点', 'More…') : have <= hi ? T('刚好！松手', 'Perfect — let go!') : T('倒多了', 'Too much');
  return `<div class="mg-pbar${have >= lo && have <= hi ? ' ok' : ''}"><div class="zone" style="left:${lo / max * 100}%;width:${(hi - lo) / max * 100}%"></div>
    <div class="over" style="width:${(1 - hi / max) * 100}%"></div><i style="left:${Math.min(100, have / max * 100)}%"></i>
    <span>${ING[id].n} ${Math.round(have)} / ${t.ml}ml · ${word}<small>${T('给', 'for ')}${t.g}</small></span></div>`;
}

// ---------- pouring ----------
function startPour(id, cardEl) {
  if (st.pour || st.shaking) return;
  if (total(st.d) >= GLASS[st.d.glass].cap) { toast(T('杯子满了', 'The glass is full')); return; }
  const stage = root.querySelector('.mg-stage');
  const b = stage.querySelector('.mg-pourb'); b.src = A + ING[id].img + '.png';
  stage.classList.add('pouring'); cardEl.classList.add('hold');
  st.lastIng = id;
  pourSound(true);
  let last = performance.now();
  st.pour = { id, cardEl, t: setInterval(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    const ok = addLiquid(st.d, id, (st.mode === 'order' ? ORDER_RATE * speed() : RATE) * dt);   // 快速酒嘴 upgrade
    draw(ING[id].c);
    if (!ok) { stopPour(); toast(T('满了！洒出来一点', 'Full! A little spilled')); play('drop', { vol: 0.4 }); }
  }, 40) };
}
function stopPour() {
  if (!st?.pour) return;
  clearInterval(st.pour.t); st.pour.cardEl.classList.remove('hold');
  root?.querySelector('.mg-stage')?.classList.remove('pouring');
  st.pour = null; pourSound(false); draw();
}

function shake() {
  if (st.shaking || st.pour) return;
  if (!total(st.d)) { toast(T('先倒点酒再摇', 'Pour something first')); return; }
  st.shaking = true;
  const stage = root.querySelector('.mg-stage'); stage.classList.add('shaking');
  play('barShake', { vol: 0.9, gap: 0, jitter: 0.02 });   // a real shaker take (Pixabay), ~1.7 s
  setTimeout(() => {
    if (!root) return;
    stage.classList.remove('shaking');
    st.d.items.forEach((it) => { it.mixed = true; });
    st.d.shook = 1; st.shaking = false;
    BS.fx('strain'); draw();
  }, Math.round(1600 / speed()));
}

// ---------- free mode ----------
function startFree() {
  st.mode = 'free'; st.d = fresh();
  bench(`<div class="mg-guest" style="justify-content:flex-end">
      <div class="mg-say" data-tip><b>${T('阿哲', 'Zhe')}：</b>${T('糖浆比较重，会沉到杯底；想要渐变色，就最后再倒糖浆。摇过的酒会混成一种颜色。', 'Syrups are heavy and sink. Pour them last for a gradient. Shaking blends everything into one colour.')}</div>
      <img class="pt" src="assets/portraits/npc_bartender_chibi.png" style="max-height:72%"></div>
    <div style="display:flex;gap:8px;justify-content:center">
      <button class="mg-btn" data-a="book">${T('配方书', 'Recipes')}</button>
      <button class="mg-btn" data-a="album">${T('作品集', 'Album')}</button></div>`);
  root.querySelector('[data-a=book]').onclick = () => { play('pageFlip', { vol: 0.5 }); recipeBook(); };
  root.querySelector('[data-a=album]').onclick = () => { play('pageFlip', { vol: 0.5 }); album(); };
}
function finishFree() {
  const d = st.d;
  if (total(d) < 20) { toast(T('杯子还是空的', 'The glass is still empty')); return; }
  const b = beauty(d), known = recognise(d);
  const stars = b >= 0.75 ? 3 : b >= 0.5 ? 2 : 1;
  const say = stars === 3 ? T('漂亮！这杯可以放进酒单了。', 'Beautiful! This could go on the menu.') : stars === 2 ? T('不错，再加点装饰或者做出渐变会更好看。', 'Nice. A garnish or a gradient would make it shine.') : T('能喝！不过颜色和装饰还可以再花点心思。', 'Drinkable! Colour and garnish could use more love.');
  const albumList = lsGet(ALBUM_KEY, []);
  const name = known ? known.n : T(`我的特调 No.${albumList.length + 1}`, `My Creation No.${albumList.length + 1}`);
  if (known) { const seen = lsGet('dreamship.bar.book.v1', []); if (!seen.includes(known.id)) { seen.push(known.id); lsSet('dreamship.bar.book.v1', seen); } }
  play(stars === 3 ? 'spinWin' : 'bell', { vol: 0.5, dur: 1.5 });
  const pop = el('div', 'mg-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="mg-card">
    <div style="display:flex;gap:18px;align-items:center;text-align:left">
      <div style="width:150px;height:225px;flex:none">${drinkSVG(d)}</div>
      <div><h3 style="text-align:left">${known ? T('你调出了「', 'You made a ') + known.n + T('」！', '!') : T('完成！', 'Done!')}</h3>
      <div class="stars">${[0, 1, 2].map((i) => `<span class="${i < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
      <p><b style="color:#e3b552">${T('阿哲', 'Zhe')}：</b>${say}</p>
      <p style="margin-top:12px">${T('给它起个名字：', 'Name it:')}<br><input class="nm" maxlength="16" value="${name}"></p></div></div>
    <div style="margin-top:14px;display:flex;gap:10px;justify-content:center">
      <button class="mg-btn gold" data-a="keep">${T('收进作品集', 'Save to album')}</button>
      <button class="mg-btn" data-a="again">${T('再调一杯', 'Make another')}</button></div></div>`;
  root.append(pop);
  pop.querySelector('[data-a=keep]').onclick = () => {
    const nm = pop.querySelector('.nm').value.trim() || name;
    albumList.unshift({ name: nm, d: JSON.parse(JSON.stringify(d)), stars, at: Date.now() });
    lsSet(ALBUM_KEY, albumList.slice(0, 40));
    play('pageFlip', { vol: 0.5 }); pop.remove(); toast(T('已收进作品集', 'Saved to the album'));
    const g = st.d.glass; st.d = fresh(); st.d.glass = g; draw();
  };
  pop.querySelector('[data-a=again]').onclick = () => { pop.remove(); const g = st.d.glass; st.d = fresh(); st.d.glass = g; draw(); };
}
function recipeBook() {
  const seen = lsGet('dreamship.bar.book.v1', []);
  const pop = el('div', 'mg-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="mg-card" style="max-width:860px"><h3>${T('阿哲的配方书', "Zhe's Recipe Book")}</h3>
    <p style="font-size:13px;color:#bfae8a">${T('1 份 = 30ml。调出过的配方会打上 ✓。', '1 part = 30ml. Recipes you have made get a ✓.')}</p>
    <div class="book">${RECIPES.map((r) => {
      const d = { ...fresh(), glass: r.glass, ice: r.ice, garn: r.garn.slice(0, 2), salt: r.salt || 0, shook: r.shake, items: Object.entries(r.parts).map(([id, v]) => ({ id, ml: v * ML, mixed: !!r.shake })) };
      return `<div class="it"><div class="gl">${drinkSVG(d)}</div><div><b>${r.n}</b> ${seen.includes(r.id) ? '✓' : ''}${r.na ? ` <small style="color:#8fd18f">${T('无酒精', 'alcohol-free')}</small>` : ''}
        <p>${Object.entries(r.parts).map(([k, v]) => `${ING[k].n}×${v}`).join(' · ')}</p>
        <p>${GLASS[r.glass].n} · ${r.ice ? T('加冰', 'ice') : T('不加冰', 'no ice')} · ${r.shake ? T('摇匀', 'shaken') : T('直接注入', 'built')}</p>
        <p>${T('装饰', 'Garnish')}：${garnText(r)}</p><p style="color:#bfae8a">${r.tip}</p></div></div>`;
    }).join('')}</div>
    <button class="mg-btn" style="margin-top:14px" data-a="x">${T('合上', 'Close')}</button></div>`;
  root.append(pop);
  pop.querySelector('[data-a=x]').onclick = () => pop.remove();
  pop.addEventListener('click', (e) => { if (e.target === pop) pop.remove(); });   // tap outside the card to close
}
function album() {
  const list = lsGet(ALBUM_KEY, []);
  const pop = el('div', 'mg-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="mg-card" style="max-width:860px"><h3>${T('我的作品集', 'My Album')}</h3>
    ${list.length ? `<div class="book">${list.map((a, i) => `<div class="it"><div class="gl">${drinkSVG(a.d)}</div><div><b>${a.name.replace(/</g, '&lt;')}</b>
      <p>${'⭐'.repeat(a.stars)}</p><p>${new Date(a.at).toLocaleDateString()}</p>
      <p>${[...new Set(a.d.items.map((x) => ING[x.id].n))].join(' · ')}</p>
      <p><button class="mg-btn ghost" style="padding:3px 10px;font-size:12px" data-del="${i}">${T('删除', 'Delete')}</button></p></div></div>`).join('')}</div>`
    : `<p style="opacity:.75">${T('还没有作品，先去调一杯吧。', 'Nothing yet. Go mix something!')}</p>`}
    <button class="mg-btn" style="margin-top:14px" data-a="x">${T('合上', 'Close')}</button></div>`;
  root.append(pop);
  pop.querySelector('[data-a=x]').onclick = () => pop.remove();
  pop.addEventListener('click', (e) => { if (e.target === pop) pop.remove(); });   // tap outside the card to close
  pop.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { list.splice(+b.dataset.del, 1); lsSet(ALBUM_KEY, list); pop.remove(); album(); });
}

// ---------- order mode ----------
// Up to three guests at the counter, each with a picture of the finished drink
// and their own countdown. Run out and they storm off.
// The order mode runs night by night like the galley's: seven nights, each
// busier (more guests and seats, less patience, harder recipes); hit the
// takings goal to unlock the next. Upgrades come from the shared wallet.
const PATIENCE = 100;
const NIGHT_KEY = 'dreamship.bar.night.v1', NBEST_KEY = 'dreamship.bar.nightbest.v1', UPG_KEY = 'dreamship.bar.upgrades.v1';
// tier of each recipe: 0 = built in the glass, few parts; 1 = more parts / shaken; 2 = the fussy ones
const TIER = { gt: 0, sunset: 0, virgin: 0, berry: 0, sunrise: 0, mojito: 0, lagoon: 1, sour: 1, cosmo: 2, marg: 2, starlight: 2 };
const NIGHTS = [
  { n: T('启航之夜', 'Sailing Night'),    guests: 5,  seats: 2, pat: 1.3,  gap: [9, 14], tier: 0, goal: 55 },
  { n: T('海风之夜', 'Sea Breeze Night'), guests: 6,  seats: 2, pat: 1.18, gap: [8, 13], tier: 1, goal: 80 },
  { n: T('爵士之夜', 'Jazz Night'),       guests: 7,  seats: 3, pat: 1.08, gap: [7, 12], tier: 1, goal: 105 },
  { n: T('满月之夜', 'Full Moon Night'),  guests: 8,  seats: 3, pat: 1.0,  gap: [6, 11], tier: 2, goal: 135 },
  { n: T('化装舞会', 'Masquerade'),       guests: 9,  seats: 3, pat: 0.92, gap: [5, 10], tier: 2, goal: 165 },
  { n: T('船长晚宴', "Captain's Gala"),   guests: 10, seats: 3, pat: 0.85, gap: [4.5, 9], tier: 2, goal: 195 },
  { n: T('告别之夜', 'Farewell Night'),   guests: 12, seats: 3, pat: 0.78, gap: [4, 8],  tier: 2, goal: 240 },
];
const UPG = {
  snack: { n: T('吧台小食', 'Bar Snacks'),          ic: '🥜', cost: [40, 80, 140], d: (l) => T(`客人耐心 +${12 * l}%`, `Guest patience +${12 * l}%`) },
  jazz:  { n: T('驻场爵士乐', 'House Jazz Trio'),    ic: '🎷', cost: [50, 100, 160], d: (l) => T(`小费 +${10 * l}%`, `Tips +${10 * l}%`) },
  spout: { n: T('快速酒嘴', 'Speed Pourers'),       ic: '🍾', cost: [60, 120],      d: (l) => T(`倒酒、摇酒快 ${15 * l}%`, `Pour and shake ${15 * l}% faster`) },
  taste: { n: T('免费试饮杯', 'Free Tasting Glass'), ic: '🥂', cost: [90, 160],      d: (l) => T(`每晚 ${l} 次：快走的客人多等 15 秒`, `${l}× a night: a guest about to leave waits 15 s more`) },
};
const upg = () => ({ snack: 0, jazz: 0, spout: 0, taste: 0, ...lsGet(UPG_KEY, {}) });
const nightOpen = () => Math.max(1, Math.min(NIGHTS.length, lsGet(NIGHT_KEY, 1)));
const speed = () => (st?.mode === 'order' ? 1 + 0.15 * upg().spout : 1);
const ANGRY = new Set(['npc_wine', 'npc_elder', 'npc_saree', 'npc_mariachi', 'npc_piper', 'npc_business', 'npc_bartender']);
const idealDrink = (r) => ({ ...fresh(), glass: r.glass, ice: r.ice, garn: r.garn.slice(), salt: r.salt || 0, shook: r.shake,
  items: Object.entries(r.parts).map(([id, v]) => ({ id, ml: v * ML, mixed: !!r.shake })) });
function reqIcons(r) {
  const ic = (src, ml) => `<span class="ri${ml ? ' ml' : ''}"><img src="${src}">${ml ? `<em>${ml}ml</em>` : ''}</span>`;
  return Object.entries(r.parts).map(([k, v]) => ic(A + ING[k].img + '.png', v * ML)).join('')
    + (r.shake ? ic(A + 'garnish/shaker.png') : '')
    + r.garn.map((k) => ic(A + GARN[k].img + '.png')).join('')
    + (r.salt ? '<span class="ri" style="font-size:15px">🧂</span>' : '');
}
function pickRecipe(g) {
  const tier = st.shift?.N.tier ?? 2;
  const all = st.na ? RECIPES.filter((r) => r.na) : RECIPES;
  const easy = all.filter((r) => (TIER[r.id] ?? 0) <= tier), okList = easy.length ? easy : all;
  const liked = g.likes.map((id) => R[id]).filter((r) => okList.includes(r));
  const from = Math.random() < 0.75 && liked.length ? liked : okList;
  return from[Math.floor(Math.random() * from.length)] || okList[0];
}
// pick a night: the unlocked ones can be (re)played, the rest show a lock
function nights() {
  clearTimers(); stopPour();
  st.mode = null; st.shift = null; st.d = fresh();
  const open = nightOpen(), best = lsGet(NBEST_KEY, {}), u = upg();
  root.innerHTML = topbar(T('接单营业 · 选一晚', 'Take Orders · Pick a Night')) + `
    <div class="mg-pop" style="background:rgba(3,10,14,.35)"><div class="mg-card">
      <h3>🌙 ${T('七晚航程', 'A Seven-Night Voyage')}</h3>
      <p style="font-size:13.5px;color:#d9c9a5">${T('一晚比一晚忙：客人更多、更急，点的酒也更讲究。赚够当晚目标，就解锁下一晚。', 'Each night is busier: more guests, less patience, fussier drinks. Earn the night’s goal to unlock the next.')}</p>
      <div class="mg-nights">${NIGHTS.map((N, i) => {
        const k = i + 1, lock = k > open, b = best[k] || 0, ok = b >= N.goal;
        return `<button data-night="${k}" ${lock ? 'disabled' : ''} class="${ok ? 'ok' : ''}">
          <b>${lock ? '🔒' : ok ? '🏅' : '🌙'} ${T(`第 ${k} 晚`, `Night ${k}`)}</b><i>${N.n}</i>
          <small>${T(`客人 ${N.guests} · 目标`, `${N.guests} guests · goal`)} 🪙${N.goal}</small>
          <small>${lock ? T('未解锁', 'Locked') : T('最佳', 'Best') + ' 🪙' + b}</small></button>`;
      }).join('')}</div>
      <p style="font-size:13px;margin:6px 0 0">${T('已有升级', 'Upgrades')}：${Object.entries(UPG).map(([k, U]) => `<span class="mg-utag" title="${U.n}">${U.ic} ${u[k]}/${U.cost.length}</span>`).join('')}</p>
      <div style="margin-top:12px;display:flex;gap:10px;justify-content:center">
        <button class="mg-btn gold" data-a="shop">🛒 ${T('升级商店', 'Upgrade Shop')}</button>
        <button class="mg-btn" data-a="back">${T('返回', 'Back')}</button></div>
    </div></div>`;
  wireTop();
  root.querySelectorAll('[data-night]').forEach((b) => b.onclick = () => { play('click', { vol: 0.45 }); startShift(+b.dataset.night); });
  root.querySelector('[data-a=shop]').onclick = () => { play('pageFlip', { vol: 0.5 }); shop(nights); };
  root.querySelector('[data-a=back]').onclick = () => { play('click', { vol: 0.45 }); menu(); };
}
// the upgrade shop (a popup over whatever screen opened it; back() redraws that screen)
function shop(back) {
  root.querySelector('.mg-shop')?.remove();
  const u = upg(), pop = el('div', 'mg-pop mg-shop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="mg-card"><h3>🛒 ${T('升级商店', 'Upgrade Shop')}</h3>
    <p style="font-size:13px;color:#d9c9a5">${T('金币和厨房共用。买下的升级只在接单营业里生效。', 'Coins are shared with the galley. Upgrades only work when taking orders.')}</p>
    <div class="mg-shoplist">${Object.entries(UPG).map(([k, U]) => {
      const l = u[k], max = l >= U.cost.length, price = U.cost[l];
      return `<div class="mg-upg"><span class="ic">${U.ic}</span><div><b>${U.n}</b> <small>Lv ${l}/${U.cost.length}</small>
        <div class="d">${l ? U.d(l) : T('还没有', 'Not owned yet')}${max ? '' : ` → <b>${U.d(l + 1)}</b>`}</div></div>
        ${max ? `<span class="max">${T('已满级', 'Maxed')}</span>` : `<button class="mg-btn ${st.coins >= price ? 'gold' : ''}" data-buy="${k}" ${st.coins >= price ? '' : 'disabled'}>🪙 ${price}</button>`}</div>`;
    }).join('')}</div>
    <button class="mg-btn" data-a="close-shop" style="margin-top:12px">${T('关闭', 'Close')}</button></div>`;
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
  clearTimers(); stopPour();
  const N = NIGHTS[night - 1];
  st.mode = 'order'; st.d = fresh(); st.lastIng = null;
  st.shift = { night, N, total: N.guests, next: 0, seats: Array(N.seats).fill(null), earned: 0, stars: 0, served: 0, angry: 0, log: [], wait: 0.5, recent: [],
    combo: 0, bestCombo: 0, saves: upg().taste };
  bench(`<div class="mg-seats">${Array.from({ length: N.seats }, (_, i) => `<div class="mg-seat empty" data-seat="${i}"></div>`).join('')}</div>
    <div class="mg-stat"><span data-stat></span><button class="mg-btn ghost" data-a="book">${T('配方书', 'Recipes')}</button></div>`);
  root.querySelector('[data-a=book]').onclick = () => { play('pageFlip', { vol: 0.5 }); recipeBook(); };
  root.querySelectorAll('[data-seat]').forEach((n) => n.onclick = () => serveTo(+n.dataset.seat));
  for (let i = 0; i < N.seats; i++) renderSeat(i);
  statLine();
  st.timers.push(setInterval(shiftTick, 250));
}
function statLine() {
  const sh = st.shift, e = root?.querySelector('[data-stat]');
  if (e) e.innerHTML = `<b>${T(`第 ${sh.night} 晚`, `Night ${sh.night}`)}</b> · ${T('客人', 'Guests')} ${Math.min(sh.next, sh.total)}/${sh.total} · ✅ ${sh.served} · 😡 ${sh.angry}`
    + ` · <span class="${sh.earned >= sh.N.goal ? 'goal-ok' : ''}">🪙 ${sh.earned}/${sh.N.goal}</span>${sh.combo >= 2 ? ` · <span class="combo">🔥×${sh.combo}</span>` : ''}${sh.saves ? ` · 🥂×${sh.saves}` : ''}`;
}
const mood = (c) => (c.angry ? '😡' : c.gone ? (c.happy ? '😍' : '😕') : c.left / c.pat > 0.6 ? '😊' : c.left / c.pat > 0.3 ? '😐' : '😠');
function renderSeat(i) {
  const n = root?.querySelector(`[data-seat="${i}"]`); if (!n) return;
  const c = st.shift.seats[i];
  n.className = 'mg-seat';
  if (!c) { n.classList.add('empty'); n.innerHTML = `<span>${T('等待客人……', 'Waiting for a guest…')}</span>`; return; }
  const angryImg = c.angry && ANGRY.has(c.g.k);
  n.innerHTML = `<div class="who"><img class="${c.angry && !angryImg ? 'tint' : ''}" src="assets/portraits/${c.g.k}_${angryImg ? 'angry' : 'chibi'}.png"><b>${c.g.n}</b></div>
    <div class="want"><div class="pic">${drinkSVG(idealDrink(c.r))}</div>
      <div class="info"><h6><span>${c.r.n}</span><span data-mood>${mood(c)}</span></h6>
        <div class="ics">${reqIcons(c.r)}</div><small>🪙 ${c.r.price}</small></div></div>
    <div class="mg-time"><i data-time style="width:${Math.max(0, c.left / c.pat * 100)}%"></i></div>
    ${c.fb ? `<div class="fb">${c.fb}</div>` : ''}${c.angry ? '<span class="fume">💢</span>' : ''}`;
  if (c.angry) n.classList.add('angry');
  if (c.out) n.classList.add('out');
}
function shiftTick() {
  if (!root || st.mode !== 'order' || root.querySelector('.mg-pop')) return;
  const sh = st.shift;
  sh.seats.forEach((c, i) => {
    if (!c || c.gone) return;
    c.left -= 0.25;
    if (c.left <= 0 && sh.saves > 0 && !c.saved) {     // 免费试饮杯: one reprieve per guest
      sh.saves--; c.saved = true; c.left = 15;
      BS.fx('serve');
      toast(T(`🥂 给${c.g.n}递上一小杯试饮，再等 15 秒`, `🥂 A little tasting glass for ${c.g.n} — 15 s more`));
      statLine(); return;
    }
    if (c.left <= 0) { sh.combo = 0; return leave(i, { angry: true, fb: `<div class="st">😡</div><b>${T('等太久了！不喝了！', "Too slow! I'm leaving!")}</b>` }); }
    const n = root.querySelector(`[data-seat="${i}"]`);
    const bar = n?.querySelector('[data-time]'); if (bar) bar.style.width = Math.max(0, c.left / c.pat * 100) + '%';
    const m = n?.querySelector('[data-mood]'); if (m) m.textContent = mood(c);
  });
  if (sh.next < sh.total) {
    const free = sh.seats.findIndex((c) => !c);
    if (free >= 0) { sh.wait -= 0.25; if (sh.wait <= 0 || sh.seats.every((c) => !c)) { arrive(free); const [a, b] = sh.N.gap; sh.wait = a + Math.random() * (b - a); } }
  } else if (sh.seats.every((c) => !c)) endShift();
}
function arrive(i) {
  const sh = st.shift;
  const busy = sh.seats.filter(Boolean).map((c) => c.g.k);
  const pool = GUESTS.filter((g) => !busy.includes(g.k) && !sh.recent.includes(g.k));
  const g = (pool.length ? pool : GUESTS.filter((x) => !busy.includes(x.k)))[Math.floor(Math.random() * (pool.length || 1))] || GUESTS[0];
  sh.recent = [...sh.recent, g.k].slice(-3);
  const r = pickRecipe(g);
  const pat = Math.round(PATIENCE * sh.N.pat * (1 + 0.12 * upg().snack));
  sh.seats[i] = { g, r, pat, left: pat };
  sh.next++;
  renderSeat(i); statLine();
  play('bell', { vol: 0.45, dur: 1.5 });
}
function leave(i, { angry = false, happy = false, fb = '' }) {
  const sh = st.shift, c = sh.seats[i]; if (!c) return;
  c.gone = true; c.angry = angry; c.happy = happy; c.fb = fb;
  if (angry && !c.served) { sh.angry++; sh.log.push({ g: c.g.n, r: c.r.n, stars: 0, tip: 0 }); play('wrong', { vol: 0.5 }); }
  renderSeat(i); statLine();
  setTimeout(() => { if (!root || st.shift !== sh) return; c.out = true; renderSeat(i); }, angry ? 1800 : 1500);
  setTimeout(() => { if (!root || st.shift !== sh) return; sh.seats[i] = null; renderSeat(i); }, angry ? 2300 : 2000);
}
// 上酒: give it to the guest whose order it matches best
function serve() {
  if (total(st.d) < 20) { toast(T('杯子还是空的', 'The glass is still empty')); return; }
  const live = st.shift.seats.map((c, i) => (c && !c.gone ? i : -1)).filter((i) => i >= 0);
  if (!live.length) { toast(T('还没有客人', 'No guests yet')); return; }
  const best = live.map((i) => ({ i, s: judge(st.d, st.shift.seats[i].r).s })).sort((a, b) => b.s - a.s)[0];
  serveTo(best.i);
}
function serveTo(i) {
  const sh = st.shift, c = sh.seats[i];
  if (!c || c.gone || st.shaking || st.pour) return;
  if (total(st.d) < 20) { toast(T('先调好酒，再点客人上酒', 'Mix a drink first, then tap a guest')); return; }
  const j = judge(st.d, c.r);
  const fast = Math.max(0, c.left / c.pat);
  // back-to-back drinks of 2+ stars build a combo: +2 coins per step after the first, up to +10
  sh.combo = j.stars >= 2 ? sh.combo + 1 : 0; sh.bestCombo = Math.max(sh.bestCombo, sh.combo);
  const bonus = Math.min(10, Math.max(0, sh.combo - 1) * 2);
  const tip = j.stars ? Math.round((c.r.price * (0.4 + 0.2 * j.stars) + (j.stars >= 2 ? fast * 6 : 0)) * (1 + 0.1 * upg().jazz)) + bonus : 0;
  c.served = true;
  sh.earned += tip; sh.stars += j.stars; if (j.stars) sh.served++;
  sh.log.push({ g: c.g.n, r: c.r.n, stars: j.stars, tip });
  st.coins += tip; lsSet(COIN_KEY, st.coins);
  const cn = root.querySelector('[data-coins]'); if (cn) cn.textContent = st.coins;
  play(j.stars === 3 ? 'spinWin' : j.stars ? 'bell' : 'wrong', { vol: 0.5, dur: 1.5 });
  const line = j.stars >= 2 ? c.g.ok : c.g.bad;
  leave(i, { angry: !j.stars, happy: j.stars >= 2,
    fb: `<div class="st">${'⭐'.repeat(j.stars) || '💢'}</div><b>${line}</b>${j.notes.length ? `<small>${j.notes.slice(0, 2).join(T('；', '; '))}</small>` : ''}${tip ? `<small>🪙 +${tip}${bonus ? ` <em class="combo">🔥+${bonus}</em>` : ''}</small>` : ''}` });
  const g = st.d.glass; st.d = fresh(); st.d.glass = g; st.lastIng = null; draw();
}
function endShift() {
  clearTimers();
  const sh = st.shift, best = lsGet(BEST_KEY, 0);
  if (sh.earned > best) lsSet(BEST_KEY, sh.earned);
  const k = sh.night, nb = lsGet(NBEST_KEY, {}), rec = sh.earned > (nb[k] || 0);
  if (rec) { nb[k] = sh.earned; lsSet(NBEST_KEY, nb); }
  const pass = sh.earned >= sh.N.goal, last = k >= NIGHTS.length;
  const unlocked = pass && !last && nightOpen() <= k;
  if (unlocked) lsSet(NIGHT_KEY, k + 1);
  const avg = sh.stars / Math.max(1, sh.log.length);
  const say = pass && last ? T('七晚都撑下来了！这个吧台以后你随时可以来。', 'All seven nights! This bar is yours whenever you want it.')
    : pass && avg >= 2.6 ? T('今晚的酒廊全靠你了，要不要考虑来船上上班？', 'You carried the lounge tonight. Want a job aboard?')
    : pass ? T('干得不错！今晚的目标达成了。', 'Good work! Tonight’s goal is made.')
    : sh.angry ? T('差一点。先招呼最急的客人，记得看看升级商店。', 'Close. Serve the most impatient guest first — and try the upgrade shop.')
    : T('第一次站吧台都这样，多看看配方书。连续调好几杯有连击加成。', 'Everyone starts like this. Study the recipe book — good drinks in a row build a combo.');
  play(pass ? 'spinWin' : 'wrong', { vol: 0.5 });
  root.innerHTML = topbar(T('打烊结算', 'Closing Time')) + `<div class="mg-pop" style="background:rgba(3,10,14,.4)"><div class="mg-card">
    <h3>🌙 ${T(`第 ${k} 晚 · ${sh.N.n} 结束`, `Night ${k} · ${sh.N.n} — Closed`)}</h3>
    <p class="mg-goal ${pass ? 'ok' : 'no'}">${pass ? T('🏅 达成目标', '🏅 Goal made') : T('✗ 没达到目标', '✗ Goal missed')}：🪙 ${sh.earned} / ${sh.N.goal}
      ${unlocked ? `<br><b>${T(`解锁第 ${k + 1} 晚「${NIGHTS[k].n}」！`, `Night ${k + 1} “${NIGHTS[k].n}” unlocked!`)}</b>` : ''}</p>
    <p>${T('上酒', 'Served')} ${sh.served} · ${T('气走', 'Walked out')} ${sh.angry} · ${T('最高连击', 'Best combo')} ${sh.bestCombo}</p>
    <div style="text-align:left;margin:10px auto;max-width:420px">${sh.log.map((l) => `<div style="display:flex;justify-content:space-between;border-bottom:1px dashed rgba(227,181,82,.25);padding:4px 0"><span>${l.g} · ${l.r}</span><span>${'⭐'.repeat(l.stars) || '—'} &nbsp;🪙${l.tip}</span></div>`).join('')}</div>
    <p style="font-size:18px">${T('本轮收入', 'Earned')}：<b style="color:#e3b552">🪙 ${sh.earned}</b> ${rec ? `<span style="color:#9fe0a5">${T('新纪录！', 'New record!')}</span>` : ''}</p>
    <p><b style="color:#e3b552">${T('阿哲', 'Zhe')}：</b>${say}</p>
    <div style="margin-top:14px;display:flex;gap:10px;justify-content:center">
      ${pass && !last ? `<button class="mg-btn gold" data-a="next">${T('下一晚 →', 'Next night →')}</button>` : ''}
      <button class="mg-btn ${pass && !last ? '' : 'gold'}" data-a="again">${T('再来这一晚', 'Replay this night')}</button>
      <button class="mg-btn" data-a="shop">🛒 ${T('升级商店', 'Shop')}</button>
      <button class="mg-btn" data-a="menu2">${T('选别的晚上', 'Pick a night')}</button></div></div></div>`;
  st.mode = null; st.shift = null;
  wireTop();
  root.querySelector('[data-a=next]')?.addEventListener('click', () => { play('click', { vol: 0.45 }); startShift(k + 1); });
  root.querySelector('[data-a=again]').onclick = () => { play('click', { vol: 0.45 }); startShift(k); };
  root.querySelector('[data-a=shop]').onclick = () => { play('pageFlip', { vol: 0.5 }); shop(); };
  root.querySelector('[data-a=menu2]').onclick = () => { play('click', { vol: 0.45 }); nights(); };
}

// for testing in the console
export const _bar = { ING, RECIPES, GLASS, NIGHTS, UPG, judge, drinkSVG, idealDrink, startShift, nights, shop, get st() { return st; } };
