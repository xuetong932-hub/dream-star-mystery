// First-meeting observation (初见观察): before you first talk to a suspect, their portrait fills
// the screen and you study three details through the magnifier, then make one deduction.
// A right deduction earns a point of trust and a line in the People tab of the notebook.
// OBSERVE[key] = { spots: [[label, x%, y%, what you notice], …], q, opts: [..], right, why }
import { EN } from '../i18n.js';

const ZH = {
  npc_bartender: {
    spots: [['马甲刺绣', 38, 50, '金色的卷草纹绣得很细，凑近看，每一卷都弯成竖琴琴头的形状——是特意定做的。'],
      ['嘴角', 50, 27, '他嘴角带着笑，嘴唇却在轻轻动——在无声地哼一段曲子，不是酒廊的爵士，是很老的竖琴曲。'],
      ['衬衫袖子', 35, 76, '长袖一直放到手腕，袖口扣得死紧——他时不时往下拉一拉，像在遮住手腕上的什么。']],
    q: '他和音乐是什么关系？', opts: ['只是爱听爵士', '从小就弹过竖琴', '酒廊乐队的替补'], right: 1,
    why: '竖琴纹的马甲，随口就能哼出的竖琴曲——竖琴是他从小就熟悉的东西，而且有人教过他。' },
  npc_saree: {
    spots: [['眉心', 49, 19, '眉心一点朱红。她的呼吸又慢又匀，像在数着节拍——做理疗的人都习惯这样放慢节奏。'],
      ['纱丽的肩头', 64, 58, '丝面上有一层淡淡的油光，凑近还能闻到檀香混着薰衣草精油的味道。'],
      ['手臂', 18, 84, '手臂线条结实，小臂的肌肉很匀称——这是一双常年替人按摩的手臂。']],
    q: '她以前是做什么的？', opts: ['舞蹈演员', '珠宝商', '芳疗师'], right: 2,
    why: '呼吸的节奏、精油的气味、按摩练出的手臂——她做过很多年芳疗。' },
  npc_mariachi: {
    spots: [['彩色披巾', 52, 73, '披巾在胸口这一段微微鼓起，针脚也比别处新——里面像是缝进了什么扁平的东西。'],
      ['胸前的银坠', 35, 74, '外套上别着一枚小银坠，被摸得发亮。他说话时总下意识去碰它，像在碰一枚戒指。'],
      ['吉他', 87, 38, '琴颈的指板被按出了一道道凹痕，这把吉他陪了他很多年。']],
    q: '披巾里最可能缝着什么？', opts: ['一张照片', '一叠现金', '一页乐谱'], right: 0,
    why: '扁平、贴身、舍不得离身，再加上那枚总被摩挲的银坠——那是某个人的照片。' },
  npc_piper: {
    spots: [['眉头', 41, 21, '他的眉头一直微微皱着，眼睛时不时往旁边瞟——在留意船身的每一次晃动。'],
      ['攥紧的手', 48, 86, '握着吹管的手指节发白。船一晃，他攥得更紧了。'],
      ['袖口的银绣', 84, 81, '袖口用银线绣着一个水手结——那是船员人家才会用的纹样。']],
    q: '他为什么离栏杆那么远？', opts: ['他晕船', '他怕水', '他怕冷'], right: 1,
    why: '盯着船身晃动的眼神、攥得发白的手、水手结的纹样——他出身船员人家，却怕水。那背后一定有一场他没能忘掉的海难。' },
  npc_elder: {
    spots: [['眼角', 35, 21, '他眼角的皱纹一边深一边浅——习惯眯起一只眼睛，那是常年贴着取景器留下的。'],
      ['交叉的背带', 42, 69, '两条皮背带交叉斜挎在胸前，磨得发亮——跑现场的人这样背，人挤人时相机也不会被撞掉。'],
      ['老相机', 68, 92, '一台胶片机，机身的漆磨掉了好几块，镜头修补过——用了至少三十年。']],
    q: '他退休前是做什么的？', opts: ['婚礼摄影师', '新闻摄影师', '风景画家'], right: 1,
    why: '眯一只眼的皱纹、防挤的背法、用了几十年的胶片机——他是跑现场的新闻摄影师。' },
  npc_wine: {
    spots: [['发饰', 68, 20, '发间的星形发饰闪闪发亮——凑近了看，是玻璃仿钻。'],
      ['笑容', 50, 34, '她笑得很灿烂，眼里却没有笑意——目光不时往旁边瞟，像在留意有没有人在看她。'],
      ['腰间的花边', 50, 85, '腰带上的十字绣针脚有些歪，线头也没藏好——是自己连夜缝上去的，不是买来的。']],
    q: '她最可能在担心什么？', opts: ['婚礼的细节', '晕船', '钱'], right: 2,
    why: '仿钻的发饰、自己缝的花边、怕被人看穿的笑——她手头很紧，而且很怕被人看出来。' },
  npc_captain: {
    spots: [['视线', 52, 18, '他的目光很沉，没有看你，而是越过你的肩膀，落在远处的海图上。'],
      ['名牌', 65, 48, '胸前的名牌擦得锃亮，连边角都摆得一丝不差。'],
      ['袖口的金纽扣', 65, 66, '袖口那颗金纽扣比别的纽扣亮得多——被手指摸了太多次。']],
    q: '他在回避什么？', opts: ['船东的脾气', '礁湾的旧事', '明天的天气'], right: 1,
    why: '一个从不出差错的船长，却总在摸同一颗纽扣、不敢看人——礁湾那里有他不愿想起的事。' },
  npc_business: {
    spots: [['圆框眼镜', 48, 26, '镜片很厚，鼻托压出了深深的印子——这是个常年伏案读旧档案的人。'],
      ['西装左襟', 30, 66, '西装料子很好，左襟内侧却鼓起方方正正的一块——揣着一本厚厚的笔记本，翻开过一次，满页日期、船名和人名。'],
      ['胸前口袋', 72, 72, '手帕叠得方方正正，里面夹着一张折起来的旧纸——纸边印着海图的格线。']],
    q: '他上船的真正目的是什么？', opts: ['写一本游记', '调查一件旧事', '谈一笔生意'], right: 1,
    why: '伏案读档案的眼镜、记满船名人名的笔记本、口袋里的旧海图——他不是来看风景的，是来翻旧账的。' },
  npc_chef: {
    spots: [['笑容', 50, 50, '他咧着嘴笑得很热情，腮帮子却咬得紧紧的——这笑是硬挤出来的。'],
      ['肩章', 80, 66, '肩章的金杠有点歪，像是被他自己一把扯过，又随手按了回去。'],
      ['船徽', 70, 80, '厨师服上绣着船东公司的徽章，有一角的金线被指甲抠松了。']],
    q: '他对船东是什么态度？', opts: ['心怀不满', '十分崇拜', '素不相识'], right: 0,
    why: '硬挤出来的笑、被扯歪的肩章、抠松的船徽——这位主厨对船东憋着一肚子火。' },
};

const EN_ = {
  npc_bartender: {
    spots: [['Vest embroidery', 38, 50, 'Fine gold scrollwork — up close, every curl is shaped like the head of a harp. Made to order.'],
      ['His lips', 50, 27, 'He is smiling, but his lips are moving — humming under his breath. Not lounge jazz: an old harp piece.'],
      ['Shirt sleeve', 35, 76, 'Sleeves down to the wrist, cuffs buttoned tight — he keeps tugging them down as if hiding something on his wrist.']],
    q: 'What is his tie to music?', opts: ['He just likes jazz', 'He played the harp as a child', 'He stands in for the band'], right: 1,
    why: 'Harp heads on his vest, a harp tune always on his lips — he grew up around a harp, and someone taught him.' },
  npc_saree: {
    spots: [['Between her brows', 49, 19, 'A dot of red. Her breathing is slow and even, as if counting a rhythm — the habit of someone who calms people for a living.'],
      ['Sari shoulder', 64, 58, 'A faint sheen of oil on the silk, and up close, sandalwood and lavender oil.'],
      ['Her arms', 18, 84, 'Firm arms, evenly muscled forearms — arms that have massaged people for years.']],
    q: 'What did she do before?', opts: ['Dancer', 'Jeweller', 'Aromatherapist'], right: 2,
    why: 'The steady breathing, the scent of oils, arms built by massage — years of aromatherapy.' },
  npc_mariachi: {
    spots: [['The shawl', 52, 73, 'Over his chest the shawl bulges slightly, and the stitching there is newer — something flat is sewn inside.'],
      ['Silver charm', 35, 74, 'A small silver charm pinned to his jacket, rubbed bright. He touches it without thinking, the way you would a ring.'],
      ['Guitar', 87, 38, 'The fretboard is worn into grooves — this guitar has been with him for years.']],
    q: 'What is most likely sewn into the shawl?', opts: ['A photograph', 'A roll of cash', 'A page of music'], right: 0,
    why: 'Flat, kept close, never left behind — and a charm he keeps touching like a ring. Someone\'s photograph.' },
  npc_piper: {
    spots: [['His brow', 41, 21, 'His brow stays slightly knotted, his eyes flicking aside — he is tracking every roll of the ship.'],
      ['His grip', 48, 86, 'His knuckles are white on the chanter. When the ship rolls, he grips harder.'],
      ['Silver cuff', 84, 81, 'A sailor\'s knot embroidered in silver on his cuff — a pattern seafaring families use.']],
    q: 'Why does he keep away from the rail?', opts: ['He gets seasick', 'He is afraid of the water', 'He feels the cold'], right: 1,
    why: 'Eyes on every roll, white knuckles, a sailor\'s knot — he comes from a seafaring family yet fears the water. There is a wreck behind that he cannot forget.' },
  npc_elder: {
    spots: [['Corners of his eyes', 35, 21, 'The wrinkles are deeper on one side — he is used to squinting one eye, from years pressed to a viewfinder.'],
      ['Crossed straps', 42, 69, 'Two leather straps worn crosswise, rubbed shiny — the way people who shoot in crowds carry a camera so it can\'t be knocked off.'],
      ['Old camera', 68, 92, 'A film camera, paint worn through in places, the lens mended — thirty years old at least.']],
    q: 'What was his job before he retired?', opts: ['Wedding photographer', 'Press photographer', 'Landscape painter'], right: 1,
    why: 'The one-eyed squint, the crowd-proof straps, a camera decades old — a news photographer.' },
  npc_wine: {
    spots: [['Hair clip', 68, 20, 'The star in her hair sparkles — up close, it is paste.'],
      ['Her smile', 50, 34, 'A dazzling smile, but her eyes don\'t join in — they keep flicking aside to check whether anyone is watching her.'],
      ['The waistband', 50, 85, 'The cross-stitch on her waistband is a little crooked, the thread ends not hidden — sewn on herself overnight, not bought.']],
    q: 'What is she most likely worried about?', opts: ['Wedding details', 'Seasickness', 'Money'], right: 2,
    why: 'Paste jewels, home-sewn trim, a smile that checks who\'s looking — she is short of money and afraid it shows.' },
  npc_captain: {
    spots: [['His gaze', 52, 18, 'His gaze is heavy; he doesn\'t look at you but past your shoulder, at the chart.'],
      ['Name badge', 65, 48, 'His name badge is polished bright, set perfectly straight.'],
      ['Cuff button', 65, 66, 'The gold button on his cuff is far brighter than the others — touched too many times.']],
    q: 'What is he avoiding?', opts: ['The owner\'s temper', 'What happened at the cove', 'Tomorrow\'s weather'], right: 1,
    why: 'A captain who never slips, yet keeps rubbing the same button and won\'t meet your eye — something at the cove he won\'t think about.' },
  npc_business: {
    spots: [['Round glasses', 48, 26, 'Thick lenses, deep marks on his nose — a man who spends his life bent over old files.'],
      ['Left lapel', 30, 66, 'A fine suit, but a square bulge sits inside the left lapel — a thick notebook. He opened it once: pages of dates, ship names and people’s names.'],
      ['Breast pocket', 72, 72, 'The handkerchief is folded around a piece of old paper — its edge printed with a chart\'s grid lines.']],
    q: 'Why is he really on board?', opts: ['To write a travel book', 'To dig into something old', 'To close a business deal'], right: 1,
    why: 'Glasses worn down by old files, a notebook full of ships and names, an old chart in his pocket — he isn\'t here for the view; he\'s reopening an old case.' },
  npc_chef: {
    spots: [['His smile', 50, 50, 'He is grinning broadly, but his jaw is clenched tight — the smile is forced.'],
      ['Epaulette', 80, 66, 'The gold bars on his epaulette sit crooked, as if yanked at and pushed back in place.'],
      ['Ship crest', 70, 80, 'The owner\'s company crest on his jacket — one corner of the gold thread picked loose by a fingernail.']],
    q: 'How does he feel about the owner?', opts: ['Resentful', 'Admiring', 'Doesn\'t know him'], right: 0,
    why: 'The forced smile, the yanked epaulette, the picked-at crest — the chef is holding in a lot of anger at the owner.' },
};

export const OBSERVE = EN ? EN_ : ZH;

export const OBSERVE_CSS = `
.obs{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;gap:4vw;background:radial-gradient(ellipse at 35% 50%,rgba(40,30,18,.55),rgba(4,6,14,.94) 70%);backdrop-filter:blur(6px);opacity:0;transition:opacity .35s}
.obs.on{opacity:1}
.obs-pic{position:relative;height:min(80vh,760px);aspect-ratio:409/520;flex:none}
.obs-pic img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 10px 30px rgba(0,0,0,.6))}
.obs-pic{cursor:none;touch-action:none}
.obs-lens{position:absolute;width:160px;height:160px;margin:-80px 0 0 -80px;pointer-events:none;z-index:3;transition:opacity .2s}
.obs-lens.out,.obs-lens.off{opacity:0}
.obs-lens::after{content:'';position:absolute;left:80%;top:80%;width:19px;height:78px;border-radius:9px;background:linear-gradient(90deg,#3a2414,#7a5030 45%,#3a2414);transform:rotate(-45deg);transform-origin:50% 0;box-shadow:0 6px 12px rgba(0,0,0,.5)}
.obs-glass{position:absolute;inset:0;border-radius:50%;background-repeat:no-repeat;background-color:#1a1410;box-shadow:inset 0 0 26px rgba(0,0,0,.55),inset 0 0 0 2px rgba(255,255,255,.25)}
.obs-glass::after{content:'';position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.28),transparent 32%)}
.obs-ring{--p:0;position:absolute;inset:-8px;border-radius:50%;background:conic-gradient(#ffd36a calc(var(--p)*360deg),rgba(0,0,0,0) 0);-webkit-mask:radial-gradient(circle,transparent 83px,#000 84px);mask:radial-gradient(circle,transparent 83px,#000 84px);
  box-shadow:0 0 0 7px #b88a3a,0 0 0 9px #4a3018,0 8px 24px rgba(0,0,0,.6)}
.obs-lens.warm .obs-ring{box-shadow:0 0 0 7px #d6a64a,0 0 0 9px #4a3018,0 0 22px rgba(255,211,106,.45)}
.obs-lens.hot .obs-ring{box-shadow:0 0 0 7px #ffd36a,0 0 0 9px #6a4818,0 0 30px rgba(255,211,106,.85)}
.obs-tag{position:absolute;left:50%;bottom:-34px;transform:translateX(-50%);white-space:nowrap;padding:3px 12px;border-radius:3px;background:#efe2c0;color:#5a2e0c;font:bold 15px "KaiTi","STKaiti",serif;box-shadow:0 3px 8px rgba(0,0,0,.5);opacity:0}
.obs-lens.got .obs-tag{animation:obsTag 1.6s}
@keyframes obsTag{0%{opacity:0;transform:translate(-50%,6px)}15%,75%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
.obs-mark{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid #ffd36a;background:rgba(255,211,106,.25);box-shadow:0 0 8px rgba(255,211,106,.7);pointer-events:none}
.obs-side .obs-n{color:#ffd36a;margin-left:6px}
.obs-side{width:min(440px,42vw);color:#f1e6cc;font-family:"KaiTi","STKaiti",Georgia,serif;box-sizing:border-box;max-height:calc(100vh - 40px);overflow-y:auto;overscroll-behavior:contain;padding:10px 12px 84px 0;scrollbar-width:thin;scrollbar-color:#c9a24e rgba(255,255,255,.08)}
.obs-side::-webkit-scrollbar{width:8px}.obs-side::-webkit-scrollbar-track{background:rgba(255,255,255,.06);border-radius:4px}.obs-side::-webkit-scrollbar-thumb{background:#c9a24e;border-radius:4px}
.obs-side .k{font-size:13px;letter-spacing:.3em;color:#c9a24e;margin-bottom:6px}
.obs-side h2{margin:0 0 4px;font-size:30px;color:#ffe2a0;text-shadow:0 2px 10px #000}
.obs-side .hint{font-size:14px;opacity:.75;margin-bottom:14px}
.obs-note{background:linear-gradient(180deg,#efe2c0,#e3d0a4);color:#2a1d0c;border-radius:3px;padding:12px 16px;margin:0 0 10px;box-shadow:0 4px 14px rgba(0,0,0,.45);font-size:16px;line-height:1.6;animation:obsIn .35s ease-out}
.obs-note b{color:#7a3d10;margin-right:6px}
.obs-note.empty{background:rgba(255,255,255,.06);color:#bba98a;border:1.5px dashed rgba(201,162,78,.45);box-shadow:none;font-size:14px}
.obs-note.empty b{color:#c9a24e}
.obs-side .hint b{color:#ffd36a}
.obs-tip{font-size:14px;line-height:1.6;color:#ffd36a;margin:-6px 0 12px;animation:obsIn .35s ease-out}.obs-tip:empty{display:none}
.obs-early{display:block;width:100%;margin:4px 0 10px;padding:10px 14px;font:inherit;font-size:16px;color:#2a1a08;background:linear-gradient(#f0cf7a,#c9a24e);border:none;border-radius:4px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.5);animation:obsIn .35s ease-out}
.obs-early:hover{filter:brightness(1.08)}.obs-early[hidden]{display:none}
@keyframes obsIn{from{opacity:0;transform:translateY(8px)}}
.obs-q{margin-top:16px;animation:obsIn .35s ease-out}
.obs-q p{font-size:18px;color:#ffe2a0;margin:0 0 10px}
.obs-q button{display:block;width:100%;text-align:left;margin:0 0 8px;padding:10px 14px;font:inherit;font-size:16px;color:#ffe2a0;background:rgba(18,13,26,.85);border:1.5px solid #c9a24e;border-radius:4px;cursor:pointer}
.obs-q button:hover{background:rgba(60,44,20,.9)}
.obs-q button.ok{background:#2f4a26;border-color:#9fd08a}
.obs-q button.no{background:#4a2222;border-color:#c46d6d;opacity:.8}
.obs-res{margin-top:10px;font-size:16px;line-height:1.6;animation:obsIn .35s ease-out}
.obs-go{margin-top:14px;position:sticky;bottom:8px;z-index:2;box-shadow:0 6px 18px rgba(0,0,0,.6)}
.obs-notes.fold .obs-note{font-size:0;line-height:0;padding:7px 14px;margin:0 0 6px;animation:none}
.obs-notes.fold .obs-note b{font-size:15px;line-height:1.4}
.obs-skip{position:absolute;top:16px;right:20px;background:none;border:1px solid rgba(255,255,255,.3);color:#ddd;padding:6px 14px;border-radius:4px;cursor:pointer;font:inherit}
@media (max-width:760px){.obs{flex-direction:column;gap:10px}.obs-pic{height:46vh}.obs-side{width:90vw;max-height:calc(54vh - 20px)}}
`;
