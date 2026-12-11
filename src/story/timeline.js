// The timeline board (时间线, T): what everyone did on the two murder nights, one row per person.
// Top lane of a row = what they SAY (their statement, once you have heard it);
// bottom lane = what the CLUES show. A statement a clue breaks is struck through in red and
// stamped 「自相矛盾！」 the first time you see it. Times people only "remember" (the theatre
// clock runs 15 min fast, the blackout was really at 20:52) are drawn dashed: click one when you
// hold the clue that proves it wrong and it slides to the real time.
// Remembered in S.flags: 'tl:fix:<id>' = a time put right, 'tl:x:<id>' = a contradiction already stamped.
import { T, EN } from '../i18n.js';
import { stampOn } from './stamp.js';

const hm = (h, m = 0) => h * 60 + m;
// seg: id, lane 'say' | 'clue', a / b (minutes; b = a for a moment; a = null → time unknown),
// need: clue id or [ids] (all of them), unless: clue id that hides it, s: short label, text: full text,
// breaks: clue ids that prove a statement false, fix: { need, a, b, why } = click to put the time right,
// alt: { when: seg id that was fixed, a, b } = moves along with that fix.
const NIGHTS = [
  {
    id: 'n1', ch: 3, t0: hm(20, 20), t1: hm(21, 20),
    tab: T('🌀 断电那晚', '🌀 The blackout night'), sub: T('第二天 20:20 – 21:20 · 船东维克多遇害', 'Day 2, 20:20 – 21:20 · Victor, the owner, is murdered'),
    rows: [
      { who: 'ship', segs: [
        { id: 'blackout', lane: 'clue', a: hm(21), b: hm(21, 1.5), s: T('断电', 'Blackout'), text: T('全船断电九十秒——大家都记得是「九点整」。', 'The whole ship goes dark for ninety seconds — everyone remembers it as "nine o\'clock".'),
          fix: { need: 'log', a: hm(20, 52), b: hm(20, 53.5), why: T('航海日志：20:52 进入漩涡海峡，按规程切换备用电源。真正的断电比大家记得的早了八分钟。', 'The ship\'s log: into Whirlpool Strait and over to backup power at 20:52. The real blackout was eight minutes earlier than everyone remembers.') } },
        { id: 'ama', lane: 'clue', need: 'ama', a: hm(20, 56), b: hm(21), alt: { when: 'blackout', a: hm(20, 48), b: hm(20, 52) }, s: T('走廊里的人', 'Man in the hall'), text: T('停电前不久，阿玛看见一个穿睡袍的人从走廊跑过——脚上是工作鞋，不是拖鞋。', 'Shortly before the blackout Ama saw a man in a robe run down the corridor — in work shoes, not slippers.') },
        { id: 'clock', lane: 'clue', need: 'clock', a: null, s: T('大钟快 15 分', 'Clock 15 min fast'), text: T('剧院大钟比标准时间快了整整 15 分钟，调节旋钮上有新鲜指纹。', 'The theatre clock runs a full 15 minutes fast, with a fresh fingerprint on the adjusting knob.') },
      ] },
      { who: 'victor', segs: [
        { id: 'v_tray', lane: 'clue', need: 'ticket', a: hm(20, 42), b: hm(20, 44), s: T('夜宵送到', 'Supper arrives'), text: T('20:42 夜宵和一杯红酒被端进套房——取餐人是阿哲。', '20:42: the supper and a glass of wine are carried into the suite — collected by Zhe.') },
        { id: 'v_drug', lane: 'clue', need: 'tray', a: hm(20, 45), b: hm(20, 52), s: T('被药倒', 'Drugged'), text: T('他喝下那杯红酒，杯底留着一圈白色药粉；身上没有挣扎的痕迹——他是先被药倒的。', 'He drank the wine, which left white powder in the glass; no sign of a struggle — he was drugged first.') },
        { id: 'v_neck', lane: 'clue', need: 'neck', a: hm(21), b: hm(21, 1.5), alt: { when: 'blackout', a: hm(20, 52), b: hm(20, 53.5) }, s: T('被勒死', 'Strangled'), text: T('就在断电的九十秒黑暗里，有人用一根金属弦勒死了他——勒痕四周有淤血，那时他还活着。', 'In the ninety seconds of darkness someone strangled him with a metal string — the bruising shows he was still alive.') },
        { id: 'v_found', lane: 'clue', a: hm(21, 1.5), b: hm(21, 2.5), alt: { when: 'blackout', a: hm(20, 53.5), b: hm(20, 54.5) }, s: T('发现遗体', 'Found'), text: T('灯一亮，套房里传出尖叫：维克多倒在床上。', 'The lights come back and a scream rings out from the suite: Victor lies on the bed.') },
        { id: 'v_bath', lane: 'clue', need: 'bath', a: null, s: T('热水', 'Hot bath'), text: T('浴缸放满滚烫的热水，房间更热——尸体降温变慢，死亡时间会被推算得更晚。', 'A scalding bath kept the room hot — the body cools more slowly, so the death will be put later than it was.') },
      ] },
      { who: 'npc_bartender', segs: [
        { id: 'zhe_say', lane: 'say', a: hm(20, 20), b: hm(21, 20), s: T('整晚在吧台', 'At the bar all night'), text: T('我整晚都在吧台，一步都没离开过。', 'I was at the bar all night and never left it once.'), breaks: ['ledger', 'ticket'] },
        { id: 'zhe_ledger', lane: 'clue', need: 'ledger', a: hm(20, 40), b: hm(21), s: T('吧台没卖酒', 'No sales'), text: T('账本记到 20:40，下一笔是 21:00——二十分钟一杯酒也没卖。', 'The ledger stops at 20:40 and resumes at 21:00 — twenty minutes without a single drink sold.') },
        { id: 'zhe_ticket', lane: 'clue', need: 'ticket', a: hm(20, 42), b: hm(20, 42), s: T('取走夜宵', 'Takes the tray'), text: T('20:42 他去厨房取走船东的夜宵，另配一杯酒廊出的红酒。', '20:42: he collects the owner\'s supper from the galley, with a glass of wine from the lounge.') },
      ] },
      { who: 'npc_mariachi', segs: [
        { id: 'car_say', lane: 'say', a: hm(20), b: hm(21), alt: { when: 'blackout', a: hm(19, 52), b: hm(20, 52) }, s: T('连弹一小时', 'Played an hour'), text: T('断电前我在酒廊连弹了一个小时，所有人都看见了我。', 'Before the blackout I played in the lounge for a whole hour, and everyone saw me.') },
        { id: 'car_ledger', lane: 'clue', need: 'ledger', a: hm(20, 40), b: hm(21), s: T('全场在听他', 'All eyes on him'), text: T('他弹琴时酒廊坐满了人——吧台空了二十分钟，却没人注意到。', 'While he played the lounge was full — and no one noticed the bar standing empty for twenty minutes.') },
      ] },
      { who: 'npc_piper', segs: [
        { id: 'ian_say', lane: 'say', a: hm(21), b: hm(21, 15), s: T('九点整开演', 'On stage at nine'), text: T('我九点整准时在台上开演，全场观众都能作证。', 'I started on stage at nine sharp, and the whole audience can vouch for me.'), breaks: ['clock', 'score'],
          fix: { need: 'clock', a: hm(20, 45), b: hm(21), why: T('剧院大钟快了 15 分钟：他说的「九点整」，标准时间其实是 20:45。', 'The theatre clock is 15 minutes fast: his "nine sharp" was really 20:45.') } },
        { id: 'ian_score', lane: 'clue', need: 'score', a: hm(20, 45), b: hm(20, 45), s: T('乐谱改成 20:45', 'Score says 20:45'), text: T('乐谱上的开演时间「21:00」被他自己涂掉，改成了「20:45」。', 'On his score the curtain time "21:00" is crossed out in his own hand and changed to "20:45".') },
      ] },
      { who: 'npc_saree', segs: [
        { id: 'pri_say', lane: 'say', a: hm(20, 20), b: hm(21, 20), s: T('一直在 SPA', 'In the spa'), text: T('断电前后我一直在 SPA 泡温泉，从没离开过。', 'Before and after the blackout I was soaking in the spa and never left it.'), breaks: ['keycard', 'petals'] },
        { id: 'pri_card', lane: 'clue', need: 'keycard', a: null, s: T('万能房卡', 'Master keycard'), text: T('她的精油包里有一张万能房卡，磁条上有新鲜刮痕——今晚刚用过。', 'A master keycard in her oil pouch, its stripe freshly scuffed — used tonight.') },
        { id: 'pri_petal', lane: 'clue', need: 'petals', a: null, s: T('套房里的花瓣', 'Petals in the suite'), text: T('SPA 的玫瑰花瓣落在船东套房的地毯上——有人从 SPA 直接去过那里。', 'Rose petals from the spa on the owner\'s rug — someone came straight from the spa.') },
      ] },
      { who: 'npc_elder', segs: [
        { id: 'ham_say', lane: 'say', a: hm(21, 10), b: hm(21, 10), s: T('21:10 他还活着', 'Alive at 21:10'), text: T('21:10 我拍到船东站在套房窗前——那时他还活着。', 'At 21:10 I photographed the owner standing at his suite window — he was still alive then.'), breaks: ['photo', 'ama', 'log'] },
        { id: 'ham_photo', lane: 'clue', need: 'photo', a: hm(21, 10), b: hm(21, 10), s: T('右手戴表', 'Watch on the right'), text: T('照片里窗边那人把表戴在右手——维克多一向戴在左手。窗边的不是他。', 'The figure at the window wears his watch on the right wrist — Victor always wore it on the left. It isn\'t him.') },
      ] },
      { who: 'npc_wine', segs: [
        { id: 'ella_say', lane: 'say', a: hm(20, 20), b: hm(21, 20), s: T('整晚在酒廊', 'In the lounge'), text: T('我整晚都在酒廊喝酒，从没进过套房。', 'I was drinking in the lounge all night and never set foot in the suite.'), breaks: ['safe', 'pearl'] },
        { id: 'ella_pearl', lane: 'clue', need: 'pearl', a: hm(21), b: hm(21, 1.5), alt: { when: 'blackout', a: hm(20, 52), b: hm(20, 53.5) }, s: T('偷走珍珠', 'Takes the pearl'), text: T('断电时她用密码打开保险箱，拿走了珍珠——「可我进去的时候，他已经不动了。」', 'In the blackout she opened the safe with the code and took the pearl — "but when I went in, he was already still."') },
        { id: 'ella_safe', lane: 'clue', need: 'safe', a: null, s: T('没被撬的保险箱', 'Safe not forced'), text: T('保险箱开着，锁没被撬——开锁的人知道密码。', 'The safe stands open, lock unforced — whoever opened it knew the code.') },
      ] },
      { who: 'npc_chef', segs: [
        { id: 'marco_say', lane: 'say', a: hm(20, 30), b: hm(20, 30), s: T('亲手送上去', 'Took it up himself'), text: T('那份夜宵是我亲手做、亲手送上去的，路上没经过任何人的手。（送餐单写着 20:30）', 'I made that supper myself and took it up myself — it never passed through anyone else\'s hands. (The slip says 20:30.)'), breaks: ['ticket'] },
        { id: 'marco_sample', lane: 'clue', need: 'sample', a: hm(20, 30), b: hm(20, 30), s: T('浓汤是干净的', 'Soup was clean'), text: T('20:30 那份海鲜浓汤的留样完好，验毒试纸没变色——汤离开厨房时是干净的。', 'The sample of the 20:30 chowder is intact and the test strip didn\'t change — the soup left the galley clean.') },
        { id: 'marco_ticket', lane: 'clue', need: 'ticket', a: hm(20, 42), b: hm(20, 42), s: T('托盘交给阿哲', 'Tray goes to Zhe'), text: T('登记簿：20:42 取餐人是阿哲——托盘不是他送上去的。', 'The logbook: collected at 20:42 by Zhe — he never took the tray up.') },
        { id: 'marco_letter', lane: 'clue', need: 'letter', a: null, s: T('解雇信', 'Dismissal'), text: T('船东要在首航后开除他——他有动机，但动机不等于凶手。', 'The owner meant to sack him after the voyage — a motive, but a motive is not a murder.') },
      ] },
      { who: 'npc_captain', segs: [
        { id: 'cap_say1', lane: 'say', a: hm(20, 20), b: hm(21, 20), s: T('在驾驶台', 'On the bridge'), text: T('断电的时候我一直在驾驶台，副手可以作证。', 'I was on the bridge throughout the blackout — my first officer can vouch for it.') },
      ] },
    ],
  },
  {
    id: 'n2', ch: 5, t0: hm(23, 30), t1: hm(24, 30),
    tab: T('⛈ 风暴那晚', '⛈ The storm night'), sub: T('第四天 23:30 – 0:30 · 旅行作家亚瑟坠落', 'Day 4, 23:30 – 0:30 · Arthur, the travel writer, falls'),
    rows: [
      { who: 'npc_business', segs: [
        { id: 'art_cocoa', lane: 'clue', need: 'cocoa', a: hm(23, 50), b: hm(23, 52), s: T('喝热可可', 'Cocoa'), text: T('23:50 马可当面给他冲了热可可。他很清醒，说「今晚约了人谈事，谈完这趟就能交差了」。', '23:50: Marco makes him cocoa in front of him. Wide awake, he says he\'s "meeting someone tonight — after that the job\'s done".') },
        { id: 'art_found', lane: 'clue', a: hm(24, 20), b: hm(24, 22), s: T('发现遗体', 'Found'), text: T('0:20 剧院里「咚」的一声闷响，伊恩在大钟旁发现了他。', '0:20: a dull thud in the theatre, and Ian finds him by the clock.') },
        { id: 'art_body', lane: 'clue', need: 'body2', a: null, s: T('攥着纽扣', 'A button'), text: T('他是清醒着从包厢坠落的，手里攥着一颗船长制服的金纽扣。', 'He fell from the box wide awake, clutching a gold button from a captain\'s uniform.') },
        { id: 'art_ms', lane: 'clue', need: 'manuscript', a: null, s: T('今晚找爱德华', 'Meeting Edward'), text: T('手稿最后一行：「格雷死了，旧案压不住了。今晚找爱德华谈。」', 'The manuscript\'s last line: "Gray is dead; the old case won\'t stay buried. Talk to Edward tonight."') },
      ] },
      { who: 'npc_captain', segs: [
        { id: 'cap_say2', lane: 'say', a: hm(23, 30), b: hm(24, 30), s: T('没离开驾驶台', 'Never left the bridge'), text: T('风暴那晚我也没离开驾驶台。', 'I never left the bridge on the night of the storm either.'), breaks: ['body2', 'tornlog', 'cocoa'] },
        { id: 'cap_stairs', lane: 'clue', need: 'cocoa', a: hm(23, 53), b: hm(23, 53), s: T('楼梯口', 'On the stairs'), text: T('马可从包厢下楼时，在楼梯口和船长擦肩而过。', 'Coming down from the box, Marco passed the captain on the stairs.') },
        { id: 'cap_log', lane: 'clue', need: 'tornlog', a: hm(24, 10), b: hm(24, 10), s: T('0:10 离开驾驶台', 'Leaves at 0:10'), text: T('被撕掉的日志页边上还留着半行：「0:10 船长离开驾驶台巡视」。', 'The edge of the torn log page still reads: "0:10 captain leaves the bridge on rounds".') },
      ] },
      { who: 'npc_chef', segs: [
        { id: 'marco_cocoa', lane: 'clue', need: 'cocoa', a: hm(23, 50), b: hm(23, 53), s: T('送热可可', 'Takes cocoa up'), text: T('23:50 他把热可可送到亚瑟的包厢，当面冲好。', '23:50: he takes cocoa up to Arthur\'s box and makes it in front of him.') },
      ] },
      { who: 'npc_piper', segs: [
        { id: 'ian_found', lane: 'clue', a: hm(24, 20), b: hm(24, 20), s: T('听见闷响', 'Hears a thud'), text: T('他在后台排练，听见「咚」的一声，壮着胆子摸黑过去，第一个发现了亚瑟。', 'Rehearsing backstage, he hears a thud, creeps over in the dark and is the first to find Arthur.') },
      ] },
    ],
  },
];

const SHIP = { name: T('全船', 'Whole ship'), role: T('船上发生的事', 'What happened on board') };
const VIC = { name: T('维克多', 'Victor'), role: T('船东 · 死者', 'Owner · the victim') };
const fmt = (m) => { m = Math.round(m) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// ctx: { S, have, valid, nameOf, roleOf, persp, play, save, overlay, el }
export function openTimeline(ctx) {
  const { S, have, valid, nameOf, roleOf, persp, play, save, overlay, el } = ctx;
  S.flags ||= {};
  const nights = NIGHTS.filter((n) => S.ch >= n.ch);
  if (!nights.length) return false;
  const { ov, close } = overlay('', true);
  play('pageFlip', { vol: 0.5 });
  const c = el('div', 'st-card st-tl'); ov.append(c);
  let night = nights.at(-1), who = null;

  const needOk = (sg) => (!sg.need || [].concat(sg.need).every(have)) && !(sg.unless && have(sg.unless));
  const shown = (row, sg) => (sg.lane === 'say' ? S.testimonies.includes(row.who) : needOk(sg));
  const fixed = (id) => !!S.flags[`tl:fix:${id}`];
  const span = (sg) => (sg.fix && fixed(sg.id) ? [sg.fix.a, sg.fix.b] : sg.alt && fixed(sg.alt.when) ? [sg.alt.a, sg.alt.b] : [sg.a, sg.b]);
  const broken = (sg) => (sg.breaks || []).filter(have);
  const nm = (k) => (k === 'ship' ? SHIP.name : k === 'victor' ? VIC.name : nameOf(k));
  const pic = (k) => (k === 'ship' ? '' : `assets/portraits/${k === 'victor' ? 'victor' : k}.png`);
  // someone you could go and challenge: a clue breaks what they say, and you have not shown it to them yet
  const toPress = (row) => row.who.startsWith('npc_') && row.segs.some((sg) => sg.lane === 'say' && shown(row, sg) && broken(sg).length) && !valid(row.who);

  const render = (fresh = []) => {
    const n = night, W = n.t1 - n.t0;
    const x = (m) => ((Math.max(n.t0, Math.min(n.t1, m)) - n.t0) / W) * 100;
    const all = n.rows.flatMap((r) => r.segs.map((sg) => [r, sg]));
    const seen = all.filter(([r, sg]) => shown(r, sg)).length;
    const ticks = []; for (let m = n.t0; m <= n.t1; m += 10) ticks.push(m);
    const bo = n.rows[0].segs.find((s) => s.id === 'blackout');
    const band = bo ? (() => { const [a, b] = span(bo); return `<div class="band ${fixed('blackout') ? 'real' : ''}" style="left:${x(a)}%;width:${Math.max(0.8, x(b) - x(a))}%"></div>`; })() : '';
    // lay out one row: short spans become a dot + label; overlapping ones drop to a lane below
    const TPX = Math.max(280, c.clientWidth - 250 - 150 - 118 - 70), CH = EN ? 6.6 : 11.5;
    const layout = (r, segs) => {
      const lanes = { say: [], clue: [] }, out = [];
      for (const lane of ['say', 'clue']) for (const sg of segs.filter((q) => q.lane === lane).sort((p, q) => span(p)[0] - span(q)[0])) {
        const [a, b] = span(sg); const pre = !String(sg.s).includes(':') && b - a < 3 ? fmt(a) + ' ' : '';
        const label = (pre + persp(sg.s)).length * CH + (sg.fix && !fixed(sg.id) ? 18 : 0) + 12;
        const l = (x(a) / 100) * TPX, w = ((x(b) - x(a)) / 100) * TPX, pt = w < label;
        let L = l, R = pt ? l + label + 6 : l + w, right = false;
        if (pt && R > TPX) { right = true; R = l + 8; L = l - label; }
        let k = lanes[lane].findIndex((end) => end < L - 3); if (k < 0) { k = lanes[lane].length; lanes[lane].push(0); }
        lanes[lane][k] = R; out.push({ sg, a, b, pt, right, k, pre });
      }
      const ns = lanes.say.length;
      return { h: Math.max(48, (ns + lanes.clue.length) * 23 + 4), items: out.map((o) => ({ ...o, top: 1 + ((o.sg.lane === 'say' ? 0 : ns) + o.k) * 23 })) };
    };
    const segHtml = (r, { sg, a, b, pt, right, top, pre }) => {
      const bad = sg.lane === 'say' && broken(sg).length;
      const cls = ['sg', sg.lane, pt ? 'pt' : '', right ? 'r' : '', bad ? 'bad' : '', sg.fix && !fixed(sg.id) ? 'fixme' : '', fresh.includes(sg.id) ? 'slid' : ''].join(' ');
      const tip = `${fmt(a)}${a !== b ? '–' + fmt(b) : ''} ${persp(sg.fix && fixed(sg.id) ? sg.fix.why : sg.text)}`.replace(/"/g, '&quot;');
      const style = `top:${top}px;left:${x(a)}%` + (pt ? '' : `;width:${x(b) - x(a)}%`);
      const edge = sg.a < n.t0 && a < n.t0 ? '◂ ' : '';
      return `<div class="${cls}" data-id="${sg.id}" data-w="${r.who}" style="${style}" title="${tip}"><span>${edge}${pre}${persp(sg.s)}</span>${sg.fix && !fixed(sg.id) ? '<i>⟲</i>' : ''}</div>`;
    };
    const rowsHtml = n.rows.map((r) => {
      const vis = r.segs.filter((sg) => shown(r, sg));
      const timed = vis.filter((sg) => sg.a != null), loose = vis.filter((sg) => sg.a == null), lay = layout(r, timed);
      const face = r.who === 'ship' ? '<div class="face ship">🚢</div>' : `<img class="face" src="${pic(r.who)}">`;
      return `<div class="tr ${who === r.who ? 'on' : ''}" data-w="${r.who}">
        <div class="who">${face}${toPress(r) ? '<b class="q" title="' + T('有口供被线索推翻了——去向 ta 出示证据', 'A clue breaks their statement — go and show it to them') + '">?</b>' : ''}<div><b>${nm(r.who)}</b><small>${r.who === 'ship' ? SHIP.role : r.who === 'victor' ? VIC.role : roleOf(r.who)}</small></div></div>
        <div class="track" style="height:${lay.h}px">${timed.length ? lay.items.map((o) => segHtml(r, o)).join('') : '<em class="none">' + T('暂无记录', 'Nothing yet') + '</em>'}</div>
        <div class="loose">${loose.map((sg) => `<div class="sg clue chip" data-id="${sg.id}" data-w="${r.who}" title="${persp(sg.text).replace(/"/g, '&quot;')}"><span>${persp(sg.s)}</span></div>`).join('')}</div></div>`;
    }).join('');
    c.innerHTML = `<div class="head"><div class="k">${T('调查分析 · 时间线', 'Investigation · Timeline')}</div>
      <div class="tabs">${NIGHTS.map((m) => `<span class="tab ${m === n ? 'on' : ''} ${S.ch >= m.ch ? '' : 'lock'}" data-n="${m.id}">${S.ch >= m.ch ? m.tab : '🔒 ' + T('？？？', '???')}</span>`).join('')}</div>
      <div class="sub">${n.sub} · ${T(`已记下 ${seen}/${all.length} 条`, `${seen}/${all.length} entries noted`)}</div></div>
      <div class="body"><div class="side"></div>
      <div class="sheet"><div class="axis"><div class="who"></div><div class="track">${ticks.map((m) => `<span style="left:${x(m)}%">${fmt(m)}</span>`).join('')}</div><div class="loose">${T('时间不明', 'Time unknown')}</div></div>
      <div class="rows"><div class="grid"><div class="who"></div><div class="track">${ticks.map((m) => `<i style="left:${x(m)}%"></i>`).join('')}${band}</div><div class="loose"></div></div>${rowsHtml}</div>
      <div class="legend"><span class="say">${T('口供（本人的说法）', 'Statement (what they say)')}</span><span class="clue">${T('线索（查到的事实）', 'Clue (what you found)')}</span><span class="fixme">${T('⟲ 时间可能不对，点它校正', '⟲ This time may be wrong — click to correct')}</span><span class="bad">${T('被线索推翻', 'Broken by a clue')}</span></div>
      </div></div><div class="row"><span class="msg"></span></div>`;
    const b = el('button', 'st-b go', T('关闭', 'Close')); b.onclick = close; c.querySelector('.row').append(b);
    side();
    c.querySelectorAll('.tab').forEach((t) => { t.onclick = () => { const m = NIGHTS.find((q) => q.id === t.dataset.n); if (S.ch < m.ch) { msg(T('那一晚的事还没发生。', 'That night hasn\'t happened yet.')); return; } night = m; who = null; play('pageFlip', { vol: 0.4 }); render(); }; });
    c.querySelectorAll('.tr').forEach((r) => { r.onclick = () => { who = r.dataset.w; play('click', { vol: 0.35 }); c.querySelectorAll('.tr').forEach((q) => q.classList.toggle('on', q === r)); side(); }; });
    c.querySelectorAll('.sg').forEach((e) => { e.onclick = (ev) => { ev.stopPropagation(); clickSeg(e); }; });
    // stamp every contradiction you are seeing for the first time
    let k = 0;
    for (const [r, sg] of all) {
      if (sg.lane !== 'say' || !shown(r, sg) || !broken(sg).length || S.flags[`tl:x:${sg.id}`]) continue;
      S.flags[`tl:x:${sg.id}`] = 1;
      setTimeout(() => stamp(c.querySelector(`.sg[data-id="${sg.id}"]`), T('自相矛盾！', 'CONTRADICTION!')), 350 + k++ * 650);
    }
    if (k) save();
  };

  const findSeg = (id) => { for (const r of night.rows) for (const sg of r.segs) if (sg.id === id) return [r, sg]; return []; };
  const msg = (t, ok) => { const m = c.querySelector('.msg'); if (m) { m.className = 'msg' + (ok ? ' ok' : ''); m.textContent = t; } };
  const stamp = (target, text) => {
    if (!target || !ov.isConnected) return;
    target.closest('.tr')?.scrollIntoView({ block: 'nearest' });
    stampOn(target, text, {}, c.querySelector('.rows'));
  };

  function clickSeg(e) {
    const [r, sg] = findSeg(e.dataset.id); if (!sg) return;
    who = r.who; c.querySelectorAll('.tr').forEach((q) => q.classList.toggle('on', q.dataset.w === who));
    side(sg.id);
    if (sg.fix && !fixed(sg.id)) {
      if (!have(sg.fix.need)) { play('wrong', { vol: 0.35 }); msg(T('这个时间好像不太对……可还缺一条线索来证明。', 'This time looks off… but you need a clue to prove it.')); return; }
      S.flags[`tl:fix:${sg.id}`] = 1; save(); play('tick', { vol: 0.6 });
      const moved = [sg.id, ...night.rows.flatMap((q) => q.segs.filter((s) => s.alt?.when === sg.id).map((s) => s.id))];
      // slide what is on screen to the real time first, then redraw the sheet
      const X = (m) => ((Math.max(night.t0, Math.min(night.t1, m)) - night.t0) / (night.t1 - night.t0)) * 100;
      for (const id of moved) {
        const d = c.querySelector(`.sg[data-id="${id}"]`); if (!d) continue;
        const [a, b] = span(findSeg(id)[1]); d.style.left = X(a) + '%'; if (!d.classList.contains('pt')) d.style.width = (X(b) - X(a)) + '%';
        d.classList.remove('fixme'); d.querySelector('i')?.remove(); d.classList.add('slid');
      }
      if (sg.id === 'blackout') { const bd = c.querySelector('.band'); if (bd) { bd.style.left = X(sg.fix.a) + '%'; bd.classList.add('real'); } }
      side(sg.id); msg(persp(sg.fix.why), true);
      setTimeout(() => { if (!ov.isConnected) return; render(moved); side(sg.id); msg(persp(sg.fix.why), true); stamp(c.querySelector(`.sg[data-id="${sg.id}"]`), T('时间被改过！', 'TIME TAMPERED!')); }, 1000);
      return;
    }
    play('pin', { vol: 0.4 });
    msg('');
  }

  // the left page: who this is, what they say, what the clues say
  function side(focus) {
    const p = c.querySelector('.side'); if (!p) return;
    const r = night.rows.find((q) => q.who === who);
    if (!r) { p.innerHTML = `<div class="tip">${T('点一行，看这个人当晚的说法和线索。<br><br>上面一条是<b>口供</b>，下面一条是<b>线索</b>。两条对不上的地方，就是有人在撒谎。<br><br>带 ⟲ 的虚线时间是大家「记得」的时间——拿到能证明它不对的线索后，点它校正。', 'Click a row to see what that person says and what the clues say.<br><br>The top lane is their <b>statement</b>, the bottom lane the <b>clues</b>. Where the two don\'t match, someone is lying.<br><br>Dashed times with ⟲ are times people only "remember" — once you hold the clue that proves one wrong, click it to correct it.')}</div>`; return; }
    const vis = r.segs.filter((sg) => shown(r, sg));
    const say = vis.filter((sg) => sg.lane === 'say'), clue = vis.filter((sg) => sg.lane === 'clue');
    const line = (sg) => { const [a, b] = span(sg); const t = sg.a == null ? T('时间不明', 'time unknown') : fmt(a) + (a !== b ? '–' + fmt(b) : ''); return `<div class="ln ${sg.id === focus ? 'f' : ''}"><u>${t}</u>${persp(sg.fix && fixed(sg.id) ? sg.fix.why : sg.text)}</div>`; };
    const bad = say.flatMap(broken);
    const head = r.who === 'ship' ? '<div class="face ship">🚢</div>' : `<img class="face" src="${pic(r.who)}">`;
    p.innerHTML = `<div class="id">${head}<div><b>${nm(r.who)}</b><small>${r.who === 'ship' ? SHIP.role : r.who === 'victor' ? VIC.role : roleOf(r.who)}</small></div></div>`
      + (r.who.startsWith('npc_') ? `<h4>${T('口供', 'Statement')}</h4>${say.length ? say.map(line).join('') : `<div class="ln dim">${r.segs.some((s) => s.lane === 'say') ? T('还没录到 ta 的口供——去和 ta 谈谈。', 'No statement yet — go and talk to them.') : T('（这一晚 ta 没有留下口供）', '(No statement from them for this night.)')}</div>`}` : '')
      + `<h4>${T('线索', 'Clues')}</h4>${clue.length ? clue.map(line).join('') : `<div class="ln dim">${T('还没有线索。', 'No clues yet.')}</div>`}`
      + (bad.length ? `<div class="verdict ${valid(r.who) ? 'ok' : ''}">${valid(r.who) ? T('✔ 已经当面拆穿，取得有效证词。', '✔ Already broken face to face — a valid testimony.') : T(`✗ 口供和线索对不上（${[...new Set(bad)].map((id) => ctx.clueName(id)).join('、')}）——去找 ta，出示这些证据。`, `✗ The statement doesn't fit the clues (${[...new Set(bad)].map((id) => ctx.clueName(id)).join(', ')}) — go and show them the evidence.`)}</div>` : '');
    p.querySelector('.ln.f')?.scrollIntoView({ block: 'nearest' });
  }

  render();
  return true;
}

export const TL_CSS = `
.st-card.st-tl{width:min(1180px,97vw);height:min(720px,93vh);max-height:none!important;overflow:hidden!important;display:flex;flex-direction:column;gap:10px;padding:18px 20px 14px!important;
  background:linear-gradient(180deg,#3a2616,#24170d)!important;border:1px solid #6b4a26!important}
.st-tl .head .k{color:#e3b552;letter-spacing:.1em;font-size:13px}
.st-tl .tabs{display:flex;gap:8px;margin:8px 0 4px}
.st-tl .tab{cursor:pointer;padding:5px 14px;border-radius:4px 4px 0 0;background:#5a3d22;color:#e8d5b0;font-size:14px;border:1px solid #7a5530;border-bottom:none}
.st-tl .tab.on{background:#efe3c8;color:#3a2210;font-weight:bold}.st-tl .tab.lock{opacity:.5}
.st-tl .sub{color:#c9b28a;font-size:12.5px}
.st-tl .body{flex:1;min-height:0;display:flex;gap:12px}
.st-tl .side{width:250px;flex:none;overflow:auto;background:linear-gradient(180deg,#f3e8cf,#e4d3ac);color:#2e1f0e;border-radius:3px;padding:12px;font:13px/1.55 "KaiTi","STKaiti",serif;box-shadow:inset 0 0 30px rgba(120,80,30,.25)}
.st-tl .side .tip{color:#5a4026}.st-tl .side .id{display:flex;gap:10px;align-items:center;margin-bottom:6px}
.st-tl .side .id b{font-size:17px;display:block}.st-tl .side .id small{color:#7a5a36}
.st-tl .side h4{margin:10px 0 4px;padding:2px 8px;display:inline-block;background:#cfe3c4;color:#2e4a26;border-radius:2px;font-size:12px}
.st-tl .side .ln{background:#fffaf0;border-radius:3px;padding:5px 8px;margin:4px 0;box-shadow:0 1px 2px rgba(0,0,0,.15)}
.st-tl .side .ln u{text-decoration:none;font:bold 11px monospace;color:#8a2a1a;margin-right:6px}
.st-tl .side .ln.f{outline:2px solid #b3241a}.st-tl .side .ln.dim{color:#8a7458;background:transparent;box-shadow:none}
.st-tl .side .verdict{margin-top:10px;padding:7px 9px;border-left:3px solid #b3241a;background:rgba(179,36,26,.1);color:#7a1a10}
.st-tl .side .verdict.ok{border-color:#3a7a3a;background:rgba(58,122,58,.12);color:#2a5a2a}
.st-tl .face{width:40px;height:40px;border-radius:4px;object-fit:cover;object-position:top;background:#cbb894;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4);flex:none}
.st-tl .face.ship{display:flex;align-items:center;justify-content:center;font-size:22px;background:#2b4a5e}
.st-tl .sheet{flex:1;min-width:0;display:flex;flex-direction:column;background:#efe5cc;border-radius:3px;box-shadow:inset 0 0 40px rgba(110,70,20,.3);color:#2e1f0e;padding:8px 10px 6px}
.st-tl .axis,.st-tl .tr,.st-tl .grid{display:grid;grid-template-columns:150px 1fr 118px;gap:8px}
.st-tl .axis{border-bottom:2px solid #9a2a1a;padding-bottom:4px}
.st-tl .axis .track{position:relative;height:18px}
.st-tl .axis .track span{position:absolute;transform:translateX(-50%);font:bold 11px monospace;color:#9a2a1a}.st-tl .axis .track span:last-child{transform:translateX(-100%)}.st-tl .axis .track span:first-child{transform:none}
.st-tl .axis .loose{font-size:11px;color:#7a5a36;text-align:center}
.st-tl .rows{position:relative;flex:1;overflow:auto}
.st-tl .grid{position:absolute;inset:0;pointer-events:none}.st-tl .grid .track{position:relative}
.st-tl .grid i{position:absolute;top:0;bottom:0;border-left:1px dashed rgba(120,80,40,.25)}
.st-tl .band{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(135deg,rgba(60,60,60,.18) 0 6px,transparent 6px 12px);border-left:1px dashed #777;border-right:1px dashed #777;transition:left .9s cubic-bezier(.5,0,.2,1)}
.st-tl .band.real{background:rgba(20,10,10,.22);border-color:#5a1a10}
.st-tl .tr{position:relative;padding:6px 0;border-bottom:1px solid rgba(120,80,40,.2);cursor:pointer}
.st-tl .tr:hover,.st-tl .tr.on{background:rgba(227,181,82,.18)}
.st-tl .tr .who{display:flex;gap:8px;align-items:center;position:relative;font-size:13px}
.st-tl .tr .who b{display:block;font-size:13.5px}.st-tl .tr .who small{color:#7a5a36;font-size:11px}
.st-tl .tr .q{position:absolute;left:30px;top:-4px;width:17px;height:17px;border-radius:50%;background:#c0281a;color:#fff;font:bold 12px/17px sans-serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.5);animation:tlq 1.6s infinite}
@keyframes tlq{50%{transform:scale(1.2)}}
.st-tl .track{position:relative;min-height:48px}.st-tl .sg.pt.bad{background:none!important}
.st-tl .none{position:absolute;left:4px;top:15px;color:#b3241a;font-size:12px}
.st-tl .sg{position:absolute;height:20px;border-radius:3px;font-size:11.5px;line-height:20px;padding:0 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;box-sizing:border-box;min-width:8px;
  transition:left .9s cubic-bezier(.5,0,.2,1),width .9s cubic-bezier(.5,0,.2,1)}
.st-tl .sg span{pointer-events:none}
.st-tl .sg.say{background:#2f8f8a;color:#fff}
.st-tl .sg.clue{background:#5a3a1e;color:#f6dfa8}
.st-tl .sg.pt{width:auto!important;max-width:160px;transform:translateX(-5px);padding-left:12px;background:none!important;color:#3a2210;overflow:visible}
.st-tl .sg.pt::before{content:'';position:absolute;left:1px;top:5px;width:9px;height:9px;border-radius:50%;background:#5a3a1e;box-shadow:0 0 0 2px #efe5cc}
.st-tl .sg.pt.r{transform:translateX(calc(-100% + 5px));padding:0 12px 0 0}.st-tl .sg.pt.r::before{left:auto;right:1px}
.st-tl .sg.say.pt{color:#1f6e6a;font-weight:bold}.st-tl .sg.say.pt::before{background:#2f8f8a}
.st-tl .sg.bad{background:repeating-linear-gradient(135deg,#c9483a 0 5px,#b3241a 5px 10px);text-decoration:line-through;text-decoration-thickness:2px}
.st-tl .sg.bad.pt{color:#b3241a}.st-tl .sg.bad.pt::before{background:#b3241a}
.st-tl .sg.fixme{outline:2px dashed #b3241a;outline-offset:1px}
.st-tl .sg.fixme i{position:absolute;right:3px;top:0;font-style:normal;color:#ffd9a0}
.st-tl .sg.pt.fixme i{position:static;margin-left:4px;color:#b3241a}
.st-tl .sg.slid{animation:tlslid 1.2s}
@keyframes tlslid{0%,70%{box-shadow:0 0 0 3px #e3b552}100%{box-shadow:none}}
.st-tl .sg:hover{z-index:2;filter:brightness(1.12)}
.st-tl .loose{display:flex;flex-wrap:wrap;gap:3px;align-content:flex-start}
.st-tl .sg.chip{position:static;height:auto;line-height:1.35;padding:2px 6px;white-space:normal;font-size:11px;background:#e2cfa4;color:#4a3018;border:1px dashed #9a7a4a}
.st-tl .legend{display:flex;gap:14px;flex-wrap:wrap;font-size:11px;color:#5a4026;padding-top:5px;border-top:1px solid rgba(120,80,40,.25)}
.st-tl .legend span::before{content:'';display:inline-block;width:14px;height:9px;border-radius:2px;margin-right:4px;vertical-align:-1px}
.st-tl .legend .say::before{background:#2f8f8a}.st-tl .legend .clue::before{background:#5a3a1e}
.st-tl .legend .fixme::before{outline:2px dashed #b3241a;width:10px}.st-tl .legend .bad::before{background:#b3241a}
.st-tl>.row{display:flex;align-items:center;gap:10px;justify-content:flex-end}
.st-tl .msg{flex:1;color:#e8d5b0;font-size:13.5px}.st-tl .msg.ok{color:#ffd27a}
`;
