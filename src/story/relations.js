// The notebook's 「人物」 extras: the shipowner's own sheet, the people the
// story only mentions, and the relationship map. The map opens once you have
// met everyone on board; each link appears only when you have found what
// reveals it, so the map never tells you more than your notebook does.
import { CAST } from './data.js';
import { T, EN } from '../i18n.js';

export const VICTOR = EN ? {
  name: 'Victor Grey', role: 'Shipowner', age: '58', from: 'Southampton, England',
  look: 'a wine-red velvet dressing gown, brown hair slicked back, a gold watch on his left wrist', trait: 'Shrewd, fussy and lavish; likes to collect other people\'s sorrows — that Morning Star harp, for one',
  likes: 'antiques, the "Mermaid\'s Tear" pearl, being thanked',
  secret: 'Twenty years ago the Morning Star belonged to his company, Grey Lines. With the company near bankruptcy he insured the old ship — and the pearl aboard her, the Mermaid\'s Tear — for far more than they were worth, and hid the pearl in lifeboat 3 to fake its loss. When the storm came he ordered the bosun to lock that boat so the pearl would not be found. She sank with 47 dead; the insurance money saved the company — the company that built the Dream Star. The pearl has been in his safe ever since.',
} : {
  name: '维克多·格雷', role: '船东', age: '58 岁', from: '英国南安普敦',
  look: '酒红丝绒睡袍、棕发背头，左手腕一块金表', trait: '精明挑剔、出手阔绰，喜欢收藏别人的伤心事——比如那架晨星号的竖琴',
  likes: '古董、珍珠「美人鱼之泪」、被人感激',
  secret: '二十年前，晨星号属于他的格雷航运。公司快破产时，他给这艘老船和船上的珍珠「美人鱼之泪」投了远高于实价的保险，再把珍珠偷偷藏进 3 号救生艇，想假装它随船遗失。风暴来时，为了不让珍珠露馅，他命令水手长锁死了那艘救生艇。船沉了，47 人遇难，保险金让公司起死回生——梦幻号就是这家公司造的；那颗珍珠，一直锁在他的保险箱里。',
};

// people who are not on board but matter to the case (shown once the secret that names them is known)
export const ABSENT = [
  { name: T('玛丽亚', 'Maria'), of: 'npc_mariachi', text: T('卡洛斯的未婚妻，晨星号上的乘客。婚礼原定在船到港的那一天。', 'Carlos\'s fiancée, a passenger on the Morning Star. The wedding was set for the day the ship reached port.') },
  { name: T('阿哲的父亲', 'Zhe\'s father'), of: 'npc_bartender', text: T('晨星号的竖琴乐师。沉船那晚，他在甲板上弹琴安抚乘客，一直弹到最后一刻。那架竖琴后来从沉船里打捞上来，被维克多买下，就摆在酒廊里。', 'The Morning Star\'s harpist. The night she sank, he played on deck to calm the passengers, to the very last moment. The harp was later raised from the wreck and bought by Victor — it stands in the lounge.') },
  { name: T('伊恩的父亲', 'Ian\'s father'), of: 'npc_piper', text: T('晨星号的水手长。开航前奉船东之命锁死了救生艇；沉船时又拿着扳手一把一把去撬，撬开一道缝把伊恩推了出去，自己没能回来。听证会把沉船的罪名推给了他「保养不善」。', 'The Morning Star\'s bosun. Before she sailed he locked the lifeboats on the owner\'s orders; as she sank he went back with a spanner, prised open one gap, pushed Ian through it and never came back himself. The hearing blamed the wreck on his "poor maintenance".') },
  { name: T('普丽娅的姐姐', 'Priya\'s sister'), of: 'npc_saree', text: T('晨星号上的护士，把最后一件救生衣让给了一个孩子，自己没能回来。普丽娅手上的金镯是她的遗物。', 'A nurse on the Morning Star who gave the last life jacket to a child and never came home. The gold bangle on Priya\'s wrist was hers.') },
  { name: T('你的父亲', 'Your father'), of: 'tourist', text: T('二十年前晨星号海难的调查员。他留给你的邀请函背面写着：「请替晨星号的四十七人，看清这艘船。」', 'The investigator of the Morning Star disaster twenty years ago. On the back of the invitation he left you: "See this ship clearly, for the forty-seven of the Morning Star."') },
];

// node layout on a 760 × 720 board
const POS = {
  victor: [380, 330], npc_wine: [120, 115], npc_captain: [100, 335], npc_business: [140, 565], npc_chef: [380, 92],
  npc_bartender: [620, 122], npc_saree: [705, 222], npc_mariachi: [590, 330], npc_piper: [700, 435], npc_elder: [600, 545],
  npc_africa: [220, 665], npc_qipao: [300, 665], npc_kimono: [380, 665], npc_egypt: [460, 665],
};
const HULL = { x: 520, y: 52, w: 232, h: 560 };
const KIDS = ['npc_africa', 'npc_qipao', 'npc_kimono', 'npc_egypt'];
// [a, b, label, when(ctx)] — the latest matching label for a pair wins
const LINKS = [
  ['victor', 'npc_wine', T('未婚夫妻', 'Engaged'), () => true],
  ['victor', 'npc_wine', T('偷走了他的珍珠', 'Stole his pearl'), (c) => c.have('pearl')],
  ['victor', 'npc_captain', T('船东与船长', 'Owner & captain'), () => true],
  ['victor', 'npc_captain', T('听证会上替他作伪证', 'Lied for him at the hearing'), (c) => c.have('manuscript')],
  ['victor', 'npc_chef', T('雇主', 'Employer'), () => true],
  ['victor', 'npc_chef', T('写好了解雇信', 'Wrote him a dismissal letter'), (c) => c.have('letter')],
  ['victor', 'npc_business', T('他在查船东的旧账', 'Digging into the owner\'s past'), (c) => c.ch >= 5, { t: 0.4 }],
  ['npc_captain', 'npc_business', T('亚瑟在查他的伪证', 'Investigating his perjury'), (c) => c.have('manuscript')],
  ['npc_chef', 'npc_business', T('送去最后一杯热可可', 'Brought his last cocoa'), (c) => c.have('cocoa'), { t: 0.84 }],
  ['npc_piper', 'npc_business', T('第一个发现遗体', 'Found the body'), (c) => c.ch >= 5, { t: 0.62 }],
  ['npc_chef', 'npc_bartender', T('托盘被他端走', 'Took the tray up'), (c) => c.have('ticket')],
  ['npc_bartender', 'npc_mariachi', T('弹琴替他打掩护', 'Covered for him'), (c) => c.have('ledger')],
  ['victor', 'npc_elder', T('照片里「戴错手的表」', 'Watch on the wrong wrist'), (c) => c.have('photo'), { t: 0.45 }],
  ['victor', 'npc_saree', T('万能房卡进出套房', 'Master key to his suite'), (c) => c.have('keycard'), { t: 0.42 }],
  ['npc_kimono', 'npc_piper', T('看见他盯着大钟', 'Saw him watch the clock'), (c) => c.ch >= 4, { t: 0.3 }],
  ['npc_egypt', 'npc_captain', T('看见他走向包厢', 'Saw him head for the boxes'), (c) => c.ch >= 5, { t: 0.33 }],
  ['npc_africa', 'npc_bartender', T('看见「穿工作鞋的睡袍人」', 'The gown in work shoes'), (c) => c.have('ama') && c.ch >= 7, { t: 0.22 }],
  ['npc_africa', 'npc_qipao', T('好朋友', 'Best friends'), () => true, { dy: -36 }],
];

// who you have to have talked to before the map opens
export function toMeet(S, self) {
  const met = new Set(Object.keys(S.talked || {}).map((k) => k.split(':')[1]));
  return Object.keys(CAST).filter((k) => k !== self && !met.has(k));
}

export function relationMap(S, { self, have, nameOf }) {
  const left = toMeet(S, self).filter((k) => !(k === 'npc_business' && S.ch >= 5)); // the writer can no longer be met
  if (left.length) {
    return `<div class="st-entry"><b>${T('🔒 人物关系图', '🔒 Relationship map')}</b><br>${T('先认识船上的每一个人，关系图才会展开。还没交谈过的人：', 'Get to know everyone on board and the map will open. People you have not talked to yet:')}</div>
      <div class="rel-left">${left.map((k) => `<span><img src="assets/portraits/${k}.png">${CAST[k].name}<small>${CAST[k].role}</small></span>`).join('')}</div>`;
  }
  const c = { have, ch: S.ch };
  const pair = new Map();
  for (const [a, b, label, when, o] of LINKS) if (when(c)) pair.set(a + '|' + b, { a, b, label, o });
  const five = have('memorial') || S.ch >= 5;
  const plot = have('bottle');
  let svg = '';
  if (five) {
    const { x, y, w, h } = HULL;
    svg += line([x, POS.victor[1]], POS.victor, '', plot ? 'plot' : '');
    svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="34" class="rel-hull${plot ? ' plot' : ''}"/>
      <text x="${x + w / 2}" y="${y + h + 22}" class="rel-hull-t" text-anchor="middle">${plot ? T('合谋组 · 晨星号遇难者的亲人', 'The five · Morning Star families') : T('晨星号遇难者的亲人', 'Families of the Morning Star dead')}</text>${plot ? `<text x="${x + w / 2}" y="${y + h + 40}" class="rel-hull-s" text-anchor="middle">${T('漂流瓶里的计划：断电九十秒', 'The bottle\'s plan: 90 seconds of dark')}</text>` : ''}`;
  }
  for (const { a, b, label, o } of pair.values()) svg += line(POS[a], POS[b], label, '', o);
  const node = (k) => {
    const [x, y] = POS[k], r = KIDS.includes(k) ? 22 : k === 'victor' ? 38 : 30;
    const nm = k === 'victor' ? T('维克多', 'Victor') : nameOf(k);
    const dead = k === 'victor' || (k === 'npc_business' && S.ch >= 5);
    const sub = k === 'victor' ? T('船东 · 已遇害', 'Owner · murdered') : (dead ? T('旅行作家 · 已遇害', 'Writer · murdered') : CAST[k].role);
    const me = k === self;
    return `<g class="rel-n${me ? ' me' : ''}${dead ? ' dead' : ''}"><clipPath id="rc-${k}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>
      <circle cx="${x}" cy="${y}" r="${r + 3}" class="ring"/><image href="assets/portraits/${k === 'victor' ? 'victor' : k}.png" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2.5}" clip-path="url(#rc-${k})" preserveAspectRatio="xMidYMin slice"/>
      <text x="${x}" y="${y + r + 15}" text-anchor="middle" class="nm">${nm}</text>${KIDS.includes(k) ? '' : `<text x="${x}" y="${y + r + 29}" text-anchor="middle" class="sub">${sub}</text>`}</g>`;
  };
  svg += Object.keys(POS).map(node).join('');
  const total = LINKS.length + 1, found = pair.size + (five ? 1 : 0);
  return `<div class="st-entry rel-wrap"><b>${T('人物关系图', 'Relationship map')}</b> <small>${T('（已发现的关系会随线索增加）', '(more links appear as you find clues)')}</small>
    <svg viewBox="0 0 760 720" class="rel-svg">${svg}</svg>
    <small>${self ? T('金色圆圈是你自己。', 'The gold ring is you. ') : ''}${T('划掉的名字已经遇害。继续查案，还会发现更多关系。', 'Crossed-out names have been murdered. Keep investigating to find more connections.')}</small></div>`;
}

// t = where along the line the label sits (from the first person), dy = shift it down
function line([x1, y1], [x2, y2], label, cls, { t = 0.5, dy = 0 } = {}) {
  const mx = x1 + (x2 - x1) * t, my = y1 + (y2 - y1) * t + dy, w = EN ? label.length * 6.3 + 16 : label.length * 12 + 14;
  return `<g class="rel-e ${cls}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>${label ? `
    <rect x="${mx - w / 2}" y="${my - 11}" width="${w}" height="20" rx="10"/><text x="${mx}" y="${my + 4}" text-anchor="middle">${label}</text>` : ''}</g>`;
}

export const REL_CSS = `
.rel-svg{width:100%;height:auto;display:block;margin:8px 0}
.rel-e line{stroke:#e3b552;stroke-opacity:.55;stroke-width:2}
.rel-e rect{fill:rgba(28,18,44,.92);stroke:#e3b552;stroke-opacity:.5}
.rel-e text{fill:#ffe7b0;font-size:12px}
.rel-e.plot line{stroke:#ff6a7a;stroke-opacity:.8;stroke-dasharray:6 4}.rel-e.plot rect{stroke:#ff6a7a}.rel-e.plot text{fill:#ffb3bd}
.rel-hull{fill:rgba(227,181,82,.07);stroke:#e3b552;stroke-opacity:.5;stroke-dasharray:5 5}.rel-hull.plot{fill:rgba(255,90,110,.08);stroke:#ff6a7a}
.rel-hull-t{fill:#ffd98a;font-size:14px;font-weight:700}.rel-hull-s{fill:#ffb3bd;font-size:12px}
.rel-n .ring{fill:#1c1430;stroke:#e3b552;stroke-width:2}.rel-n.me .ring{stroke:#ffd36a;stroke-width:5}
.rel-n .nm{fill:#fff3d6;font-size:13px;font-weight:700}.rel-n .sub{fill:#d8c8a8;font-size:11px}
.rel-n.dead .nm{text-decoration:line-through;fill:#c9b8b8}.rel-n.dead image{filter:grayscale(1)}
.rel-left{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}.rel-left span{display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:999px;background:rgba(255,255,255,.06);font-size:13px}
.rel-left img{width:28px;height:28px;border-radius:50%;object-fit:cover;object-position:top}.rel-left small{opacity:.6;margin-left:4px}
`;
