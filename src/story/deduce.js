// The deduction board (推理板): your clues pinned to a corkboard. Pick two that belong together
// and a red string joins them — a deduction (推论). Every three deductions earn a hint.
// DEDUCTIONS: [id, clueA, clueB, title, text]. A slot shows up once both clues can exist this chapter.
import { EN } from '../i18n.js';

const ZH = [
  ['grudge', 'welcome', 'legend', '欢迎卡上的恨意', '船东在欢迎卡上赞颂「晨星号的荣光」，可晨星号沉没时 47 人遇难、救生艇失灵——署名旁那道指甲划痕，是有人压不住的恨。'],
  ['weapon', 'neck', 'string', '凶器是一根琴弦', '勒痕上的螺旋压纹，和竖琴上被拆走的 G 弦对得上——凶器就是晨星号竖琴的第三十二根弦。'],
  ['wine', 'tray', 'sample', '药下在红酒里', '浓汤的留样是干净的，红酒杯底却有一圈白色药粉——药下在那杯红酒里，不在汤里。'],
  ['carrier', 'tray', 'ticket', '端托盘上楼的人', '送餐单写着主厨，登记簿却说取餐人是阿哲，红酒也是酒廊出的——端着那杯酒上楼的，是调酒师。'],
  ['gap', 'ledger', 'ticket', '吧台空出的二十分钟', '账本在 20:40 到 21:00 之间一杯酒也没卖，正好是阿哲去厨房取夜宵、送上楼的时间。'],
  ['blackout', 'log', 'clock', '被拨快的大钟', '真正的断电在 20:52，可剧院大钟快了 15 分钟，所有人都记成了「九点整」——有人故意拨快了钟，好让大家记错时间。'],
  ['show', 'clock', 'score', '提前开场的演出', '乐谱上的开演时间被伊恩改成 20:45，按快了 15 分钟的大钟看，正好是「九点开场」——演出和大钟一起，把全场的注意力钉在了舞台上。'],
  ['double', 'photo', 'ama', '穿睡袍的另有其人', '21:10 窗边那人把表戴在右手，阿玛看到的「船东」脚上又是工作鞋——穿着睡袍的，是假扮维克多的人。'],
  ['latetime', 'bath', 'photo', '被推迟的死亡时间', '滚烫的热水让尸体降温变慢，窗边又有人假扮船东「还活着」——凶手想让大家以为维克多死得更晚。'],
  ['spa', 'petals', 'keycard', '从 SPA 来的访客', 'SPA 的玫瑰花瓣落在套房地毯上，普丽娅的精油包里有一张今晚刚用过的万能房卡——她进过船东的房间。'],
  ['pearl', 'safe', 'pearl', '偷珍珠的不是凶手', '保险箱是艾拉用密码打开的，可她进去时维克多已经不动了——偷珍珠和杀人是两回事。'],
  ['chef', 'letter', 'sample', '有动机不等于凶手', '解雇信给了马可杀人的动机，可他做的汤是干净的——动机不等于凶手。'],
  ['twocases', 'body2', 'cocoa', '两桩不同的命案', '亚瑟清醒着坠楼，热可可是当面冲好的——他没被下药，和维克多的死法完全不同，这是另一个凶手。'],
  ['button', 'body2', 'tornlog', '船长离开驾驶台的时候', '亚瑟手里攥着船长制服的纽扣，日志里「0:10 船长离开驾驶台」的那一页又被撕掉了——船长有作案的时间，还想把它抹掉。'],
  ['motive2', 'manuscript', 'legend', '亚瑟握着的把柄', '亚瑟查到船长就是当年作伪证的二副。维克多一死，旧案要重开，亚瑟逼他出庭作证，否则到港就报警——船长被逼到了墙角。'],
  ['five', 'memorial', 'bottle', '五个缩写，五个人', '悼念照上的五个人——阿哲、普丽娅、卡洛斯、伊恩、哈米德——正好对上计划书落款的 Z、P、C、I、H。他们都在晨星号上失去了亲人或一切；二十年的上诉全被驳回，申请重审的最后期限，又在这次航程结束那天。只有维克多死了，保险案才会重开，晨星号才会重新被摆上法庭。法律给不了的，他们决定自己来给。'],
];

const EN_ = [
  ['grudge', 'welcome', 'legend', 'Hatred on the welcome card', 'The owner\'s card praises "the glory of the Morning Star" — a ship that sank with 47 dead and lifeboats that failed. The nail-gouge beside his signature is someone\'s hatred breaking through.'],
  ['weapon', 'neck', 'string', 'The weapon was a harp string', 'The spiral pattern in the ligature mark matches the G string taken from the harp — the weapon was the 32nd string of the Morning Star\'s harp.'],
  ['wine', 'tray', 'sample', 'The drug was in the wine', 'The chowder sample is clean, but the wine glass has white powder at the bottom — the drug was in the wine, not the soup.'],
  ['carrier', 'tray', 'ticket', 'Who carried the tray up', 'The delivery slip names the chef, but the logbook says Zhe collected it, and the wine came from the lounge — the bartender carried that glass upstairs.'],
  ['gap', 'ledger', 'ticket', 'Twenty empty minutes at the bar', 'The ledger shows no drinks sold from 20:40 to 21:00 — exactly when Zhe went to the galley for the supper tray and took it up.'],
  ['blackout', 'log', 'clock', 'The clock was set fast', 'The real blackout was at 20:52, but the theatre clock runs 15 minutes fast, so everyone remembers "nine o\'clock" — someone set it forward so the times would be misremembered.'],
  ['show', 'clock', 'score', 'The show started early', 'Ian changed the curtain time to 20:45 — which the fast clock showed as nine o\'clock. The show and the clock together kept every eye on the stage.'],
  ['double', 'photo', 'ama', 'Someone else in the robe', 'The figure at the window at 21:10 wears his watch on the right wrist, and the "owner" Ama saw wore work shoes — the man in the robe was pretending to be Victor.'],
  ['latetime', 'bath', 'photo', 'A death made to look later', 'Scalding water slows the body\'s cooling, and someone posed as the owner "still alive" at the window — the killers wanted Victor to seem to have died later.'],
  ['spa', 'petals', 'keycard', 'A visitor from the spa', 'Spa rose petals on the suite rug, and a master keycard in Priya\'s oil pouch used just tonight — she was in the owner\'s room.'],
  ['pearl', 'safe', 'pearl', 'The thief is not the killer', 'Ella opened the safe with the code — but when she went in, Victor was already still. Stealing the pearl and killing him are two different things.'],
  ['chef', 'letter', 'sample', 'A motive is not a murder', 'The dismissal letter gives Marco a motive, but his soup was clean — a motive doesn\'t make a killer.'],
  ['twocases', 'body2', 'cocoa', 'Two different murders', 'Arthur fell wide awake, his cocoa made in front of him — he wasn\'t drugged. Nothing like Victor\'s death: a different killer.'],
  ['button', 'body2', 'tornlog', 'The captain\'s missing minutes', 'Arthur clutched a button from the captain\'s uniform, and the log page saying "0:10 captain leaves the bridge" was torn out — the captain had the time, and tried to erase it.'],
  ['motive2', 'manuscript', 'legend', 'What Arthur had on him', 'Arthur found out the captain was the second mate who lied at the hearing. With Victor dead the old case would reopen, and Arthur told him to testify or face the police at the next port — the captain was cornered.'],
  ['five', 'memorial', 'bottle', 'Five initials, five people', 'The five people in the memorial photo — Zhe, Priya, Carlos, Ian and Hamid — match the initials Z, P, C, I, H on the plan. Each lost family, or everything, on the Morning Star; twenty years of appeals were turned down, and the last day to reopen the case is the day this voyage ends. Only Victor\'s death would force the insurance case open and put the Morning Star back before a court. What the law would not give them, they decided to take.'],
];

export const DEDUCTIONS = (EN ? EN_ : ZH).map(([id, a, b, title, text]) => ({ id, a, b, title, text }));

// The follow-up question (追问) under each deduction: what it means, and where to look next.
// [question, [right answer, wrong, wrong], next step]. Answering shows the next step; a first-try
// right answer is remembered in S.flags['ask:<id>'] = 'ok' ('miss' after a wrong pick).
const ASK_ZH = {
  grudge: ['谁会恨船东，恨到在欢迎卡上划下一道痕？', ['和晨星号沉船有牵连的人', '嫌菜单寒酸的乘客', '想要那颗珍珠的人'], '去驾驶台听船长讲晨星号的往事，再留意谁一提到晨星号就变了脸色。'],
  weapon: ['能悄悄拆下竖琴琴弦的，最可能是谁？', ['每天守在酒廊里的人', '一直在厨房忙的主厨', '在 SPA 泡温泉的客人'], '问问酒廊里的人今晚谁靠近过竖琴，再翻翻吧台账本。'],
  wine: ['那杯红酒是从哪里来的？', ['星光酒廊', '厨房，跟着浓汤一起出的', '船东自己房间里的酒柜'], '去厨房翻送餐登记簿：托盘到底是谁端走的？'],
  carrier: ['调酒师为什么要亲自端托盘上楼？', ['好在那杯酒里动手脚', '顺路帮厨房一个忙', '船东点名要他送'], '看吧台账本：他离开吧台的时候，酒廊里是谁吸引了所有人的目光？'],
  gap: ['吧台空了二十分钟却没人发现，是谁引开了大家的视线？', ['台上弹琴的卡洛斯', '窗边拍照的哈米德', '角落喝酒的艾拉'], '卡洛斯说自己「连弹了一个小时」——当面指证他关于吧台的那句话。'],
  blackout: ['谁最有机会去拨剧院的大钟？', ['在剧院演出的伊恩', '驾驶台上的船长', '厨房里的马可'], '去剧院看伊恩的乐谱——开演时间是不是也被动过？'],
  show: ['把开演时间和大钟一起改掉，是为了什么？', ['让断电那一刻全场都盯着舞台', '让演出早点结束好去休息', '配合船长调整的航线'], '大家都在看舞台，那套房那边呢？去看哈米德 21:10 拍的照片。'],
  double: ['有人假扮船东站在窗前，是想让大家相信什么？', ['船东 21:10 还活着', '船东去了 SPA', '船东已经悄悄下船'], '要把死亡时间往后推，光靠一张照片还不够——回套房看看那缸热水。'],
  latetime: ['死亡时间被推迟以后，谁的不在场证明就变得「完美」了？', ['断电时声称在别处的那几个人', '21:10 以后才回房的客人', '整晚在甲板上玩的小旅客'], '打开时间线，看看谁在 20:52 前后说了谎。'],
  spa: ['普丽娅拿着万能房卡进了套房，她最可能是去做什么？', ['替同伴打开套房的门', '给船东送助眠的精油', '偷保险箱里的珍珠'], '她不是一个人在行动——把她和阿哲、伊恩、哈米德的时间线放在一起看。'],
  pearl: ['艾拉进去时船东已经不动了，这说明什么？', ['凶手在断电那几十秒里已经得手', '船东其实只是睡着了', '艾拉在撒谎，人就是她杀的'], '艾拉不是凶手，可她进门的时间很关键——在时间线里核对断电那九十秒。'],
  chef: ['马可不是凶手，为什么还要撒谎说夜宵是自己送的？', ['怕违反规矩丢了工作', '想替阿哲打掩护', '他其实往汤里下了毒'], '他的谎掩护了真正端托盘的人——拿着登记簿，回去问阿哲那杯红酒。'],
  twocases: ['亚瑟是清醒着坠落的，这次的凶手更可能是什么人？', ['能让他放心见面、靠得很近的人', '提前给他下了药的人', '一个偷偷上船的陌生人'], '亚瑟说「今晚约了人谈事」——去剧院看他湿透的手稿，他约的是谁？'],
  button: ['船长撕掉日志的那一页，想藏住什么？', ['他 0:10 离开过驾驶台', '船偏离了航线', '风暴弄坏了仪器'], '他为什么非要见亚瑟？翻一翻亚瑟的手稿，再去船头泳池看晨星号的悼念照。'],
  motive2: ['亚瑟逼船长出庭作证，船长最怕失去什么？', ['藏了二十年的伪证真相和名声', '船上的金币和薪水', '和艾拉的婚约'], '纽扣、撕掉的日志、手稿都齐了。终章指认时，案件二要说对人。'],
  five: ['这五个人为什么要自己动手？', ['法律给不了公道，重审期限又快到了', '为了瓜分那颗珍珠', '船东欠了他们的工钱'], '案件一的凶手不止一个，但计划出自一个人——指认时，找出那个主谋。'],
};
const ASK_EN = {
  grudge: ['Who could hate the owner enough to gouge his welcome card?', ['Someone tied to the Morning Star wreck', 'A passenger who found the menu shabby', 'Someone after the pearl'], 'Hear the captain\'s story of the Morning Star on the bridge, and watch whose face changes when it comes up.'],
  weapon: ['Who could most easily take a string off the harp unseen?', ['Someone who is in the lounge every day', 'The chef, busy in the galley', 'A guest soaking in the spa'], 'Ask the people in the lounge who went near the harp tonight, and look through the bar ledger.'],
  wine: ['Where did that glass of wine come from?', ['The Starlight Lounge', 'The galley, with the chowder', 'The owner\'s own drinks cabinet'], 'Check the delivery logbook in the galley: who really carried the tray?'],
  carrier: ['Why would the bartender carry the tray up himself?', ['To tamper with the wine', 'As a favour to the galley', 'The owner asked for him by name'], 'Look at the bar ledger: while he was away, who had every eye in the lounge?'],
  gap: ['The bar stood empty for twenty minutes and nobody noticed. Who drew the eyes away?', ['Carlos, playing on stage', 'Hamid, taking photos by the window', 'Ella, drinking in the corner'], 'Carlos says he "played for a whole hour" — point out the lie in what he says about the bar.'],
  blackout: ['Who had the best chance to set the theatre clock?', ['Ian, performing in the theatre', 'The captain on the bridge', 'Marco in the galley'], 'Look at Ian\'s score in the theatre — was the curtain time changed too?'],
  show: ['Why change both the curtain time and the clock?', ['So every eye was on the stage when the lights went out', 'To finish the show early and rest', 'To match the captain\'s new course'], 'Everyone was watching the stage — and the suite? Look at Hamid\'s 21:10 photo.'],
  double: ['Someone posed as the owner at the window. What were we meant to believe?', ['That he was alive at 21:10', 'That he had gone to the spa', 'That he had quietly left the ship'], 'A photo alone can\'t push the death later — go back to the suite and look at that bath.'],
  latetime: ['With the death pushed later, whose alibis suddenly look perfect?', ['The ones who say they were elsewhere in the blackout', 'Guests who only got back after 21:10', 'The children playing on deck'], 'Open the timeline and see who lied about the minutes around 20:52.'],
  spa: ['Priya went into the suite with a master keycard. Most likely to do what?', ['Open the door for someone else', 'Bring the owner a sleep oil', 'Steal the pearl from the safe'], 'She wasn\'t acting alone — lay her timeline beside Zhe\'s, Ian\'s and Hamid\'s.'],
  pearl: ['Victor was already still when Ella went in. What does that tell you?', ['The killer had struck within the blackout', 'He was only asleep', 'Ella is lying — she killed him'], 'Ella isn\'t the killer, but when she went in matters — check those ninety seconds on the timeline.'],
  chef: ['Marco isn\'t the killer. Why lie that he took the supper up himself?', ['He was afraid of losing his job', 'To cover for Zhe', 'He did poison the soup'], 'His lie hid the one who really carried the tray — take the logbook back to Zhe and ask about the wine.'],
  twocases: ['Arthur fell wide awake. Who is the killer more likely to be?', ['Someone he trusted enough to meet up close', 'Someone who drugged him first', 'A stowaway he didn\'t know'], 'Arthur said he was "meeting someone tonight" — read his soaked manuscript in the theatre. Who?'],
  button: ['What was the captain hiding when he tore out that log page?', ['That he left the bridge at 0:10', 'That the ship went off course', 'That the storm broke the instruments'], 'Why did he need to see Arthur? Read Arthur\'s manuscript, and look at the Morning Star memorial by the bow pool.'],
  motive2: ['Arthur wanted the captain to testify. What did the captain fear losing most?', ['The truth about his false testimony, and his name', 'His pay', 'His engagement to Ella'], 'The button, the torn log, the manuscript — it\'s all there. At the showdown, get case two right.'],
  five: ['Why did these five take matters into their own hands?', ['The law gave them no justice, and the last day for a retrial was close', 'To share out the pearl', 'The owner owed them wages'], 'Case one has more than one killer, but the plan was one person’s — at the showdown, name the mastermind.'],
};
export const ASK = EN ? ASK_EN : ASK_ZH;

// Clue cards on the board are pinned photos. Pictures live in assets/clues/<id>.jpg (prompts:
// 线索图/推理板线索照片_提示词.md); until a picture arrives the card shows an emoji on sepia.
const CLUE_EMOJI = {
  welcome: '💌', harp: '🎼', legend: '🚢', neck: '🧣', tray: '🍷', bath: '🛁', petals: '🌹', safe: '🔐', string: '🪕',
  ledger: '📒', clock: '🕰️', score: '🎶', photo: '📷', ama: '🏃', log: '📘', sample: '🧪', ticket: '🧾', letter: '✉️',
  keycard: '💳', pearl: '🦪', body2: '🎖️', cocoa: '☕', manuscript: '📜', tornlog: '📄', memorial: '🕯️', bottle: '🍾',
};
const CLUE_SRC = { photo: 'assets/textures/hamid_photo.jpg', memorial: 'assets/textures/memorial_photo.jpg' };
export function cluePhoto(id) {
  const src = CLUE_SRC[id] || `assets/clues/${id}.jpg`;
  return `<div class="ph"><span class="emo">${CLUE_EMOJI[id] || '🔍'}</span><img src="${src}" alt="" loading="lazy" onerror="this.remove()"></div>`;
}

export const DEDUCE_CSS = `
.st-board{position:relative;width:min(1080px,96vw);height:min(680px,90vh);display:flex;gap:16px;padding:22px 24px 18px!important;max-height:none!important;overflow:hidden!important}
.st-board .cork{position:relative;flex:1;min-width:0;border-radius:3px;overflow:auto;padding:18px;
  background:radial-gradient(circle at 20% 30%,rgba(255,255,255,.06) 0 2px,transparent 3px) 0 0/22px 22px,radial-gradient(circle at 70% 60%,rgba(0,0,0,.12) 0 2px,transparent 3px) 0 0/17px 17px,linear-gradient(135deg,#8a5d34,#6e4526 60%,#5c391f);
  box-shadow:inset 0 0 0 6px #3a2412,inset 0 0 0 8px #c9a24e,inset 0 0 40px rgba(0,0,0,.5)}
.st-board .grid{position:relative;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:24px 20px;z-index:1}
.st-board svg.strings{position:absolute;left:0;top:0;pointer-events:none;z-index:2;overflow:visible}
.st-board .cc{position:relative;cursor:pointer;padding:16px 9px 8px;background:#fbf7ee;color:#2b1d0c;font:14px/1.3 "KaiTi","STKaiti",serif;text-align:center;
  box-shadow:0 6px 14px rgba(0,0,0,.45);transition:transform .15s,box-shadow .15s;user-select:none}
.st-board .cc:nth-child(3n){transform:rotate(-2deg)}.st-board .cc:nth-child(3n+1){transform:rotate(1.5deg)}.st-board .cc:nth-child(4n+2){transform:rotate(-.8deg)}
.st-board .cc::before{content:'';position:absolute;top:4px;left:50%;width:12px;height:12px;margin-left:-6px;border-radius:50%;z-index:2;background:radial-gradient(circle at 35% 35%,#e8e0d0,#8c8070);box-shadow:0 2px 3px rgba(0,0,0,.5)}
.st-board .cc .ph{position:relative;aspect-ratio:1;overflow:hidden;background:radial-gradient(circle at 50% 45%,#d9c39a,#8f7148);box-shadow:inset 0 0 18px rgba(40,20,0,.45)}
.st-board .cc .ph .emo{position:absolute;inset:0;display:grid;place-items:center;font-size:46px;filter:sepia(.35) drop-shadow(0 3px 4px rgba(0,0,0,.35))}
.st-board .cc .ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:sepia(.12) contrast(1.03)}
.st-board .cc b{display:block;font-size:15px;color:#3a2410;margin-top:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-board .cc:hover{transform:rotate(0) translateY(-3px) scale(1.04);box-shadow:0 10px 20px rgba(0,0,0,.5);z-index:3}
.st-board .cc.sel{transform:rotate(0) scale(1.06);box-shadow:0 0 0 3px #c0392b,0 10px 22px rgba(0,0,0,.55);z-index:3}
.st-board .cc.sel::before{background:radial-gradient(circle at 35% 35%,#ff8a7a,#a3221a)}
.st-board .cc.shake{animation:ccShake .4s}
.st-board .peek{margin:0 0 10px;padding:9px 12px;min-height:64px;background:#f6ecd2;color:#3a2a14;border-radius:2px;font:13px/1.55 "KaiTi","STKaiti",serif;box-shadow:0 4px 10px rgba(0,0,0,.35)}
.st-board .peek b{display:block;color:#7a2e10;font-size:15px;margin-bottom:2px}
.st-board .peek.idle{background:rgba(246,236,210,.08);color:#a89a7c;box-shadow:none;border:1px dashed rgba(201,162,78,.35)}
@keyframes ccShake{25%{translate:-5px 0}75%{translate:5px 0}}
.st-board .side{width:300px;flex:none;display:flex;flex-direction:column;min-height:0}
.st-board .side h2{margin:0 0 6px!important;font-size:24px!important}
.st-board .side .tip{font-size:13px;color:#d9c79e;margin-bottom:10px;line-height:1.5}
.st-board .list{position:relative;flex:1;overflow:auto;padding-right:4px}
.st-board .dd{margin:0 0 8px;padding:9px 12px;border-left:2px solid rgba(201,162,78,.5);background:rgba(255,255,255,.035);font-size:13px;line-height:1.55;color:#efe5cc}
.st-board .dd b{display:block;color:#f3cd70;font-size:14.5px;margin-bottom:2px;font-family:"KaiTi","STKaiti",serif}
.st-board .dd.lock{color:#8c8270;border-left-style:dashed}
.st-board .dd.new{animation:ddNew 1.2s ease-out;border-left-color:#c0392b}
@keyframes ddNew{0%{background:rgba(192,57,43,.45)}100%{background:rgba(255,255,255,.035)}}
.st-board .ask{margin-top:7px;padding-top:6px;border-top:1px dashed rgba(201,162,78,.35)}
.st-board .ask .q{color:#ffb3a0;font-weight:bold}
.st-board .ask .opts{display:flex;flex-direction:column;gap:4px;margin-top:5px}
.st-board .ask button{all:unset;cursor:pointer;padding:4px 9px;border-radius:3px;background:rgba(246,236,210,.1);border:1px solid rgba(201,162,78,.45);color:#f6ecd2;font-size:12.5px;line-height:1.4}
.st-board .ask button:hover{background:rgba(246,236,210,.2)}
.st-board .ask button.no{opacity:.45;text-decoration:line-through;cursor:default;animation:ccShake .4s}
.st-board .ask .a{color:#9be0a8}.st-board .ask .nx{display:block;margin-top:3px;color:#e3c27a}
.st-board .dd{position:relative}
.st-board .msg{min-height:22px;margin:8px 0 6px;font-size:13.5px;color:#ffb3a0}
.st-board .msg.ok{color:#9be0a8}
.st-board .row{display:flex;justify-content:flex-end;gap:8px}
.st-board .empty{color:#f6ecd2;font:16px "KaiTi",serif;text-align:center;margin-top:30%}
@media (max-width:760px){.st-board{flex-direction:column;height:92vh}.st-board .side{width:auto;height:40%}}
#st-goal{position:fixed;right:22px;top:112px;z-index:45;max-width:min(340px,40vw);padding:8px 16px 9px 14px;cursor:pointer;color:#f6ecd8;font:14px/1.45 "Microsoft YaHei",system-ui,sans-serif;
  background:linear-gradient(180deg,rgba(16,22,40,.9),rgba(7,10,20,.9));border:1.5px solid #c9a24e;border-radius:3px;box-shadow:inset 0 0 0 3px rgba(7,10,20,.95),inset 0 0 0 4px rgba(227,181,82,.42),0 8px 20px rgba(0,0,0,.4);transition:opacity .3s}
#st-goal .k{display:block;font-size:11.5px;letter-spacing:.3em;color:#c9a24e;margin-bottom:1px}
#st-goal .t{display:block;font-weight:700;color:#ffe2a0}
#st-goal.done .t{color:#9be0a8}
#st-goal.pop{animation:goalPop .9s}
@keyframes goalPop{30%{transform:scale(1.06);box-shadow:inset 0 0 0 3px rgba(7,10,20,.95),inset 0 0 0 4px rgba(255,211,106,.9),0 0 24px rgba(255,211,106,.6)}}
body:not(.in-room) #st-goal{top:18px}
body.vn-on #st-goal,body:has(.st-insp) #st-goal,body:has(.st-ov) #st-goal,body:has(.st-title) #st-goal{display:none}
@media (max-height:560px),(max-width:720px){#st-goal{right:6px;font-size:12px;padding:5px 10px}}
`;
