// Memory replay (记忆回放): when a killer's memories come back, they walk through that night again,
// scene by scene, in sepia. The rooms are staged as they were (who stood where, what was on the
// table); the player's own part is played by them (walk to the glowing spot, press E), the other
// conspirators' parts are watched (the camera cuts to them). game.js runs it (runReplay).
//
// A scene: { room, time, place, at: [x, z, ry] (where you stand), cast: [[npc, x, z, ry, line, y?]],
//   props: [{ id, clue?, prop?, x?, z?, ry?, onTop?, hidden? }], steps: [...] }
// steps:
//   { k: 'go', x, z, y?, label, reach? }           a glowing spot: walk there and press E
//   { k: 'talk', who, lines: [[n|p|x, text]] }      a conversation (n = `who`, p = you, x = narration)
//   { k: 'say', lines: [text] }                     narration only
//   { k: 'cam', from: [x,y,z], to: [x,y,z] } / { k: 'cam' }   cut the camera to a close-up / back
//   { k: 'dark', lines: [text], sfx? }              the screen goes black, the lines are read over it
//   { k: 'flash' }                                   a camera flash
//   { k: 'show' | 'hide', id }                      a prop (by id) or a cast member (by npc key)
//   { k: 'sfx', g, vol? }                            a sound (sfx group, or a synth name with synth: true)
//   { k: 'choose', opts: [text], then?: [[n|p|x, text]] (said after any choice), who }
import { T } from '../i18n.js';

const ZHE = 'npc_bartender', CARLOS = 'npc_mariachi', PRIYA = 'npc_saree', HAMID = 'npc_elder', IAN = 'npc_piper',
  MARCO = 'npc_chef', ELLA = 'npc_wine', ARTHUR = 'npc_business', EDWARD = 'npc_captain';
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z); // ry that looks from (x, z) toward (tx, tz)

// ---------- case one: the night of the blackout (day 2, 20:38 – 21:10) ----------
// me = the role you play: bartender (Zhe), musician (Carlos), saree (Priya), elder (Hamid)
function nightOfVictor(me) {
  const mine = (r) => r === me;
  const scenes = [];
  const elsewhere = {   // where you were while the others did their part (a line in front of their scenes)
    musician: T('那时你在台上，一首接一首地弹。这一段，你没有亲眼看见——可计划里的每一步，你都背得出来。', 'You were on stage then, playing song after song. You did not see this part with your own eyes — but you knew every step of the plan by heart.'),
    saree: T('那时你还在 SPA，口袋里揣着那张偷来的房卡。这一段你没有亲眼看见，可计划里的每一步，你都背得出来。', 'You were still at the SPA then, the stolen key card in your pocket. You did not see this part yourself, but you knew every step of the plan by heart.'),
    elder: T('那时你坐在餐厅的窗边，相机就放在手边。这一段你没有亲眼看见，可计划里的每一步，你都背得出来。', 'You were sitting by the restaurant window then, the camera at your elbow. You did not see this part yourself, but you knew every step of the plan by heart.'),
    bartender: '',
  };

  // 20:38 — the lounge: Zhe takes the G string from the harp; Carlos starts to play
  scenes.push({
    room: 'lounge', time: '20:38', place: T('星光酒廊', 'Starlight Lounge'),
    at: mine('bartender') ? [-2.6, 5.4, face(-2.6, 5.4, -5.2, 2.6)] : mine('musician') ? [-2.0, -4.6, Math.PI] : [3.0, 6.2, face(3, 6.2, -3, -2)],
    cast: [
      !mine('musician') && [CARLOS, -2.0, -7.3, Math.atan2(2.0, 7.3), T('（他正在调弦）', '(He is tuning up.)')],
      !mine('bartender') && [ZHE, -4.3, 3.4, face(-4.3, 3.4, -5.2, 2.6), T('……', '…')],
      [ELLA, 4.0, 4.0, Math.atan2(-4, -4), T('再来一首！', 'Another one!')],
    ],
    props: [{ id: 'harp', clue: 'harp' }],
    steps: mine('bartender') ? [
      { k: 'say', lines: [T('20:38。酒廊里坐满了人，卡洛斯在台上调弦。没有人看吧台。', '20:38. The lounge is full, Carlos is tuning up on stage. No one is watching the bar.')] },
      { k: 'go', x: -5.2, z: 2.6, y: 1.2, reach: 1.9, label: T('拆下竖琴的第三十二根弦——G 弦', 'Take the thirty-second string off the harp — the G') },
      { k: 'sfx', g: 'pluck', vol: 0.6 },
      { k: 'say', lines: [T('那是父亲教你弹的第一根弦。你把它绕成一小圈，放进马甲口袋。', 'It was the first string your father taught you to play. You coil it small and slip it into your waistcoat pocket.')] },
      { k: 'cam', from: [-0.6, 2.2, -3.4], to: [-2.0, 1.4, -7.3] },
      { k: 'say', lines: [T('台上，卡洛斯拨响了第一首歌。他看了你一眼，然后再也没有往吧台这边看。', 'On stage, Carlos strikes up the first song. He glances at you once, and never looks toward the bar again.')] },
      { k: 'cam' },
    ] : mine('musician') ? [
      { k: 'say', lines: [T('20:38。酒廊里坐满了人。你的吉他已经调好了音。', '20:38. The lounge is full. Your guitar is already in tune.')] },
      { k: 'go', x: -2.0, z: -6.9, y: 1.0, reach: 1.6, label: T('走上台，拨响第一首歌', 'Step up on stage and strike up the first song') },
      { k: 'sfx', g: 'pluck', vol: 0.5 },
      { k: 'say', lines: [T('第一首。第二首。第三首。你一刻都不能停——要让所有人都看着你，听着你。', 'The first song. The second. The third. You cannot stop for a moment — everyone has to be watching you, listening to you.')] },
      { k: 'cam', from: [-1.6, 2.3, 6.0], to: [-4.8, 1.2, 2.9] },
      { k: 'say', lines: [T('台下，阿哲走到那架竖琴旁边，拆下了一根弦。你没有看他——你不能看他。', 'Below the stage, Zhe goes to the harp and takes off a string. You do not look at him — you must not.')] },
      { k: 'cam' },
    ] : [
      { k: 'say', lines: [elsewhere[me]] },
      { k: 'cam', from: [-1.6, 2.3, 6.0], to: [-4.8, 1.2, 2.9] },
      { k: 'say', lines: [T('20:38。阿哲走到晨星号的竖琴旁边，拆下了第三十二根弦——G 弦。那是他父亲教他弹的第一根弦。', '20:38. Zhe goes to the Morning Star\'s harp and takes off the thirty-second string — the G. It was the first string his father taught him.')] },
      { k: 'cam', from: [-0.6, 2.2, -3.4], to: [-2.0, 1.4, -7.3] },
      { k: 'say', lines: [T('台上，卡洛斯拨响了第一首歌。从这一刻起，他一个小时都不会停。', 'On stage, Carlos strikes up the first song. From now on he will not stop for an hour.')] },
      { k: 'cam' },
    ],
  });

  // 20:40 — the theatre: Ian sets the clock fifteen minutes fast (watched by everyone)
  scenes.push({
    room: 'theater', time: '20:40', place: T('海洋大剧院', 'Ocean Grand Theatre'),
    at: [-1.2, -2.4, face(-1.2, -2.4, -5, -7)],
    cast: [[IAN, -4.3, -6.1, face(-4.3, -6.1, -5.0, -7.0), T('……十五分钟。', '…Fifteen minutes.')]],
    props: [{ id: 'clock', clue: 'clock' }, { id: 'score', clue: 'score' }],
    steps: [
      { k: 'cam', from: [-1.4, 2.2, -3.2], to: [-4.8, 1.5, -6.8] },
      { k: 'talk', who: IAN, lines: [
        ['x', T('20:40。空荡荡的剧院里，伊恩打开落地大钟的玻璃门，把指针往前拨了整整十五分钟。', '20:40. In the empty theatre Ian opens the glass door of the grandfather clock and moves the hands on a full fifteen minutes.')],
        ['n', T('十五分钟。等大家从剧院出来，都会记得——断电的时候，演出早就开始了。', 'Fifteen minutes. When everyone comes out of the theatre, they will all remember — the show had long started when the lights went out.')],
        ['x', T('他又在自己的乐谱上，把开演时间「21:00」划掉，改成了「20:45」。', 'Then, on his own score, he crosses out the curtain time "21:00" and writes "20:45".')],
      ] },
      { k: 'cam' },
    ],
  });

  // 20:42 — the galley: Zhe collects the owner's supper and the wine
  scenes.push({
    room: 'kitchen', time: '20:42', place: T('船上厨房', "Ship's Galley"),
    at: mine('bartender') ? [-3.0, 4.4, face(-3, 4.4, -5.5, 3)] : [-1.0, 4.6, face(-1, 4.6, -5, 2.6)],
    cast: [
      [MARCO, -3.7, 1.7, face(-3.7, 1.7, -5.5, 2.8), T('船东的夜宵，海鲜浓汤，二十年没变过。', 'The owner\'s supper. Seafood chowder, twenty years running.')],
      !mine('bartender') && [ZHE, -4.6, 3.6, face(-4.6, 3.6, -5.5, 3.0), T('……', '…')],
    ],
    props: [{ id: 'ticket', clue: 'ticket' }, { id: 'tray', prop: 'tray', x: -5.5, z: 2.6, onTop: true }],
    steps: mine('bartender') ? [
      { k: 'go', x: -5.5, z: 3.0, y: 1.0, reach: 1.9, label: T('在送餐登记簿上签下名字', 'Sign your name in the room-service log') },
      { k: 'sfx', g: 'pageFlip', vol: 0.7 },
      { k: 'talk', who: MARCO, lines: [
        ['n', T('你？船东的夜宵一向是我们厨房送上去的。', 'You? The owner\'s supper always goes up from the galley.')],
        ['p', T('他点了一杯红酒配汤，酒廊出的。我顺路一起端上去。', 'He wants a glass of red with it, from the lounge. I\'ll take both up together.')],
        ['n', T('……行吧，签个字。汤要是凉了，可别怪到我头上。', '…Fine, sign for it. If the soup goes cold, don\'t blame me.')],
      ] },
      { k: 'go', x: -5.5, z: 2.6, y: 1.0, reach: 1.7, label: T('端起托盘', 'Pick up the tray') },
      { k: 'sfx', g: 'plate', vol: 0.7 }, { k: 'hide', id: 'tray' },
      { k: 'dark', lines: [T('走廊拐角，一个人也没有。', 'Round the corner of the corridor, no one.'), T('你拧开那只小瓶，把安眠药倒进了红酒里。', 'You unscrew the little bottle and pour the sleeping draught into the wine.'), T('20:45，你敲开船东套房的门。维克多在浴室里讲电话，头也没回：「放床头。」', '20:45. You knock at the owner\'s suite. Victor is on the phone in the bathroom and does not turn round: "Put it by the bed."')], sfx: 'pour' },
    ] : [
      { k: 'say', lines: [elsewhere[me]] },
      { k: 'cam', from: [-2.2, 2.2, 4.8], to: [-4.6, 1.3, 2.6] },
      { k: 'talk', who: MARCO, lines: [
        ['x', T('20:42。阿哲走进厨房，在送餐登记簿上签下自己的名字。', '20:42. Zhe walks into the galley and signs his name in the room-service log.')],
        ['n', T('你？船东的夜宵一向是我们厨房送上去的。', 'You? The owner\'s supper always goes up from the galley.')],
        ['x', T('阿哲：「他点了一杯红酒配汤，酒廊出的。我顺路一起端上去。」', 'Zhe: "He wants a glass of red with it, from the lounge. I\'ll take both up together."')],
        ['n', T('……行吧，签个字。', '…Fine, sign for it.')],
      ] },
      { k: 'hide', id: 'tray' }, { k: 'hide', id: ZHE }, { k: 'sfx', g: 'plate', vol: 0.6 },
      { k: 'say', lines: [T('他端着托盘出了门。走廊拐角，安眠药倒进了那杯红酒。', 'He carries the tray out. Round the corner of the corridor, the sleeping draught goes into the wine.')] },
      { k: 'cam' },
    ],
  });

  // 20:50 — the owner's suite: Priya opens the door with the stolen key card
  scenes.push({
    room: 'suite_owner', time: '20:50', place: T('船东套房', "Owner's Suite"),
    at: mine('saree') ? [-1.6, 3.0, face(-1.6, 3, 2.9, -0.7)] : [-3.6, 0.4, face(-3.6, 0.4, 2.9, -0.7)],
    cast: [!mine('saree') && [PRIYA, -1.4, 2.8, face(-1.4, 2.8, 2.9, -0.7), T('……', '…')]],
    props: [{ id: 'victor', prop: 'body', clue: 'neck' }, { id: 'tray', clue: 'tray' }, { id: 'petals', clue: 'petals', hidden: true }],
    steps: mine('saree') ? [
      { k: 'sneak', level: 'priya' },
      { k: 'say', lines: [T('20:50。你用那张偷来的万能房卡刷开了套房的门。锁「咔」地一响——你屏住了呼吸。', '20:50. You open the suite with the stolen master key card. The lock clicks — you hold your breath.')] },
      { k: 'sfx', g: 'latch', vol: 0.8 },
      { k: 'go', x: 1.15, z: -1.85, y: 0.9, reach: 1.9, label: T('看一眼床头柜上的酒杯', 'Look at the wine glass on the nightstand') },
      { k: 'say', lines: [T('酒杯空了。维克多仰面躺在床上，睡得很沉。', 'The glass is empty. Victor lies on his back on the bed, deeply asleep.')] },
      { k: 'go', x: -2.6, z: 3.6, y: 1.0, reach: 1.6, label: T('把门虚掩着，留给阿哲', 'Leave the door on the latch for Zhe') },
      { k: 'sfx', g: 'doorClose', vol: 0.4 }, { k: 'show', id: 'petals' },
      { k: 'say', lines: [T('你转身走了。鞋底沾着的玫瑰花瓣，落了几片在地毯上——你没有发现。', 'You turn and go. A few rose petals from the soles of your shoes fall on the carpet — you never notice.')] },
    ] : [
      { k: 'say', lines: [elsewhere[me] || T('你在走廊尽头等着。', 'You wait at the end of the corridor.')] },
      { k: 'cam', from: [-3.4, 2.0, 1.4], to: [-1.4, 1.1, 2.8] },
      { k: 'sfx', g: 'latch', vol: 0.8 },
      { k: 'say', lines: [T('20:50。普丽娅用偷来的万能房卡刷开了套房的门。床头的酒杯空了，维克多已经睡熟。', '20:50. Priya opens the suite with the stolen master key card. The glass by the bed is empty; Victor is fast asleep.'),
        T('她把门虚掩着，留给阿哲。鞋底的玫瑰花瓣，落了几片在地毯上。', 'She leaves the door on the latch for Zhe. A few rose petals from her shoes fall on the carpet.')] },
      { k: 'hide', id: PRIYA }, { k: 'show', id: 'petals' },
      { k: 'cam' },
    ],
  });

  // 20:52 — the blackout: ninety seconds (Zhe's; everyone else hears it from where they were)
  const darkWhere = {
    musician: T('酒廊里，灯一下子全灭了。有人尖叫，有人笑。你没有停——你在黑暗里接着弹。', 'In the lounge every light goes out at once. Someone screams, someone laughs. You do not stop — you play on in the dark.'),
    saree: T('你已经回到 SPA 的蒸汽房里。灯灭的那一刻，你闭上了眼睛，开始数数。', 'You are back in the SPA steam room. As the lights die you close your eyes and start to count.'),
    elder: T('餐厅的穹顶一下子黑了。你握紧了相机，等着灯再亮起来。', 'The restaurant dome goes dark all at once. You grip your camera and wait for the lights.'),
  };
  scenes.push({
    room: 'suite_owner', time: '20:52', place: T('船东套房', "Owner's Suite"),
    at: mine('bartender') ? [-1.8, 3.2, face(-1.8, 3.2, 2.9, -0.7)] : [-3.6, 0.4, face(-3.6, 0.4, 2.9, -0.7)],
    cast: [],
    props: [{ id: 'victor', prop: 'body', clue: 'neck' }, { id: 'tray', clue: 'tray' }, { id: 'petals', clue: 'petals' }, { id: 'tub', clue: 'bath' }],
    steps: mine('bartender') ? [
      { k: 'dark', sfx: 'powerCut', lines: [T('20:52，船体猛地一斜——梦幻号驶进了漩涡海峡。和广播里说的一样，主电路切到备用电源，灯灭了。', '20:52. The hull lurches as the Dream Star enters Whirlpool Strait. Just as the announcement said, the main circuit switches to backup power. The lights go out.'),
        T('黑暗里，你听得见自己的心跳，听得见远处酒廊里卡洛斯还在弹琴。', 'In the dark you can hear your own heart, and far off in the lounge, Carlos still playing.'),
        T('九十秒。你从酒廊后门溜了出去。', 'Ninety seconds. You slip out through the lounge back door.')] },
      { k: 'sneak', level: 'zhe' },
      { k: 'say', lines: [T('门虚掩着，和计划里一模一样。维克多睡得很沉。', 'The door is on the latch, just as planned. Victor is fast asleep.')] },
      { k: 'go', x: 1.7, z: 0.2, y: 0.9, reach: 1.6, label: T('走到床边，掏出那根 G 弦', 'Go to the bed and take out the G string') },
      { k: 'dark', lines: [T('……', '…'), T('灯亮起来的时候，一切都已经结束了。', 'When the lights come back, it is all over.')] },
      { k: 'go', x: 4.2, z: 2.9, y: 0.7, reach: 1.8, label: T('把浴缸的热水开到最大', 'Turn the bath\'s hot tap all the way') },
      { k: 'sfx', g: 'pour', synth: true },
      { k: 'say', lines: [T('滚烫的水会让他凉得慢一些。所有人都会以为，他死得比实际更晚。', 'Scalding water will slow his cooling. Everyone will think he died later than he did.')] },
    ] : [
      { k: 'dark', sfx: 'powerCut', lines: [darkWhere[me],
        T('20:52，梦幻号驶进漩涡海峡，主电路按规程切到备用电源，全船熄灯。九十秒里，阿哲走进了虚掩的套房，用那根 G 弦——', '20:52. The Dream Star enters Whirlpool Strait; by regulation the main circuit switches to backup power and every light on board goes out. In those ninety seconds Zhe walks into the suite through the door left on the latch, and with the G string —'),
        T('……', '…'),
        T('灯亮起来的时候，浴缸里的热水已经开到了最大。', 'When the lights come back, the bath\'s hot tap is running full.')] },
    ],
  });

  // 21:10 — the photo: Zhe at the window in Victor's dressing gown, Hamid's flash from the restaurant
  if (mine('bartender')) scenes.push({
    room: 'suite_owner', time: '21:10', place: T('船东套房', "Owner's Suite"),
    at: [-1.0, 1.6, Math.PI],
    cast: [],
    props: [{ id: 'victor', prop: 'body', clue: 'neck' }, { id: 'tray', clue: 'tray' }, { id: 'petals', clue: 'petals' }, { id: 'tub', clue: 'bath' }],
    steps: [
      { k: 'say', lines: [T('维克多的睡袍挂在门后。你穿上它，又把他的手表扣在手腕上。', 'Victor\'s dressing gown hangs behind the door. You put it on, and buckle his watch round your wrist.')] },
      { k: 'go', x: 0.0, z: -3.4, y: 1.3, reach: 1.6, label: T('穿着船东的睡袍，站到窗前', 'Stand at the window in the owner\'s gown') },
      { k: 'flash' }, { k: 'sfx', g: 'metalClick', vol: 0.8 },
      { k: 'say', lines: [T('对面餐厅的穹顶下，一盏闪光灯亮了一下。是哈米德。', 'Across in the restaurant, under the dome, a flash goes off once. Hamid.'),
        T('你把手表戴在了右手——和你自己平时一样。你忘了，维克多一向戴在左手。', 'You wore the watch on your right wrist — the way you always do. You forgot that Victor always wore his on the left.')] },
    ],
  });
  else scenes.push({
    room: 'dining', time: '21:10', place: T('金色穹顶餐厅', 'Golden Dome Restaurant'),
    at: mine('elder') ? [5.4, 10.8, face(5.4, 10.8, 7.1, 9.1)] : [4.2, 11.4, face(4.2, 11.4, 7.4, 8.6)],
    cast: [!mine('elder') && [HAMID, 7.4, 8.6, Math.PI / 4, T('……就是现在。', '…Now.')]],
    props: [{ id: 'photo', clue: 'photo' }],
    steps: mine('elder') ? [
      { k: 'sneak', level: 'hamid' },
      { k: 'say', lines: [T('21:10。灯早就亮了，餐厅里又热闹起来。你在窗边坐定，对面就是船东套房的窗户。', '21:10. The lights have long been back and the restaurant is lively again. You settle by the window; across the way is the owner\'s suite.'),
        T('窗帘拉开了。一个穿睡袍的人站在窗前——是阿哲。', 'The curtain is drawn back. A man in a dressing gown stands at the window — Zhe.')] },
      { k: 'go', x: 7.1, z: 9.1, y: 1.1, reach: 1.7, label: T('举起相机，对准套房的窗户', 'Raise your camera at the suite window') },
      { k: 'flash' }, { k: 'sfx', g: 'metalClick', vol: 0.8 },
      { k: 'say', lines: [T('21:10。照片里的「维克多」，还活着。', '21:10. In the photograph, "Victor" is still alive.'),
        T('二十年前，他们说你拍下的锁死的救生艇是伪造的。这一次，你拍的照片真的是假的。', 'Twenty years ago they said your photograph of the locked lifeboats was a fake. This time, your photograph really is one.')] },
    ] : [
      { k: 'say', lines: [elsewhere[me]] },
      { k: 'cam', from: [5.0, 2.2, 11.6], to: [7.4, 1.5, 8.6] },
      { k: 'flash' }, { k: 'sfx', g: 'metalClick', vol: 0.8 },
      { k: 'say', lines: [T('21:10。哈米德举起相机，拍下了站在套房窗前、穿着睡袍的「维克多」——那是阿哲。', '21:10. Hamid raises his camera and photographs "Victor" at the suite window in his dressing gown — Zhe.'),
        T('从这一刻起，船上所有人都会以为，维克多那时还活着。', 'From now on, everyone on board will believe Victor was still alive then.')] },
      { k: 'cam' },
    ],
  });
  return scenes;
}

// ---------- case two: the night of the storm (day 3 → 4, 23:30 – 1:30), the captain ----------
function nightOfArthur() {
  return [
    { room: 'bridge', time: '23:30', place: T('观景驾驶台', 'Bridge'),
      at: [-0.4, 0.2, 0],
      cast: [[ARTHUR, -0.2, 2.4, Math.PI, T('船长，我们该谈谈了。', 'Captain, we should talk.')]],
      props: [{ id: 'log', clue: 'log' }],
      steps: [
        { k: 'say', lines: [T('23:30。风暴越来越大。驾驶台的门开了——是那个自称作家的亚瑟。', '23:30. The storm is building. The bridge door opens — Arthur, the man who calls himself a writer.')] },
        { k: 'go', x: -0.2, z: 2.4, y: 1.5, reach: 1.8, label: T('听他要说什么', 'Hear what he has to say') },
        { k: 'talk', who: ARTHUR, lines: [
          ['n', T('二十年前，晨星号的听证会。时任二副，爱德华。', 'Twenty years ago, the Morning Star hearing. The second officer at the time: Edward.')],
          ['n', T('我不是作家，船长。我是海神保险的调查员。', 'I\'m not a writer, Captain. I\'m an investigator for Neptune Insurance.')],
          ['n', T('格雷死了，那桩旧案再也压不住了。我给你两条路：出庭作证，指认格雷航运当年锁死了救生艇——', 'Grey is dead, and that old case can\'t stay buried now. You have two roads: testify that Grey Shipping locked the lifeboats —')],
          ['n', T('要么，一靠岸，我就把手稿交给警方，上面写着你的名字。', 'or, the moment we dock, my manuscript goes to the police, with your name in it.')],
        ] },
        { k: 'choose', who: ARTHUR, opts: [T('……给我一点时间。', '…Give me some time.'), T('你没有证据。', 'You have no proof.')],
          then: [['n', T('证据都在手稿里。我在剧院的包厢等你的答复——就今晚。', 'The proof is all in the manuscript. I\'ll wait for your answer in the theatre box — tonight.')]] },
        { k: 'hide', id: ARTHUR }, { k: 'sfx', g: 'doorClose', vol: 0.5 },
      ] },
    { room: 'theater', time: '23:50', place: T('海洋大剧院', 'Ocean Grand Theatre'),
      at: [0, 8.5, Math.PI],
      cast: [[MARCO, -6.2, -1.4, face(-6.2, -1.4, 0, 8), T('船长？这么晚还巡视？', 'Captain? On your rounds this late?')]],
      props: [{ id: 'clock', clue: 'clock' }],
      steps: [
        { k: 'say', lines: [T('23:50。你还没想好要说什么，脚已经走到了剧院。', '23:50. You have not decided what to say, but your feet have brought you to the theatre.')] },
        { k: 'go', x: -6.2, z: -1.4, y: 1.5, reach: 2.0, label: T('走向通往包厢的楼梯', 'Head for the stairs to the boxes') },
        { k: 'talk', who: MARCO, lines: [
          ['n', T('船长？这么晚还巡视？亚瑟先生刚喝完我冲的热可可，精神好得很，还在上面写东西呢。', 'Captain? On your rounds this late? Mr Arthur has just finished the hot chocolate I made him — wide awake, still up there writing.')],
          ['p', T('……例行巡视。', '…Routine rounds.')],
          ['x', T('有人看见你了。你转身回了驾驶台。', 'Someone has seen you. You turn and go back to the bridge.')],
        ] },
      ] },
    { room: 'bridge', time: '0:10', place: T('观景驾驶台', 'Bridge'),
      at: [-0.4, 1.6, Math.PI],
      cast: [],
      props: [{ id: 'log', clue: 'log' }],
      steps: [
        { k: 'say', lines: [T('0:10。二十分钟过去了。亚瑟的话，一个字一个字地在你脑子里转。', '0:10. Twenty minutes have passed. Arthur\'s words go round and round in your head, one by one.')] },
        { k: 'go', x: 1.5, z: -2.3, y: 1.1, reach: 1.9, label: T('对大副说「我去巡视」，离开驾驶台', 'Tell the first officer "I\'m doing my rounds" and leave the bridge') },
        { k: 'sfx', g: 'pageFlip', vol: 0.6 },
        { k: 'say', lines: [T('大副照规矩在航海日志上记下一行：「0:10 船长离开驾驶台巡视。」', 'By the book, the first officer writes a line in the log: "0:10 captain leaves the bridge on rounds."')] },
      ] },
    { room: 'theater', time: '0:15', place: T('海洋大剧院 · 包厢', 'Ocean Grand Theatre · the boxes'),
      at: [-6.0, 0.6, face(-6, 0.6, -10.4, -3)],
      cast: [[ARTHUR, -11.3, -3.0, face(-11.3, -3, 0, 0), T('你来了。', 'You came.'), 5.9]],
      props: [{ id: 'clock', clue: 'clock' }],
      steps: [
        { k: 'sneak', level: 'captain' },
        { k: 'go', x: -8.6, z: -1.4, y: 1.2, reach: 1.8, label: T('上楼，去包厢', 'Go up to the box') },
        { k: 'cam', from: [-8.3, 7.7, -0.7], to: [-11.3, 6.8, -3.0] },
        { k: 'talk', who: ARTHUR, lines: [['n', T('你来了。想好了吗，船长？', 'You came. Have you decided, Captain?')]] },
        { k: 'choose', who: ARTHUR, opts: [T('把手稿给我。', 'Give me the manuscript.'), T('二十年了……放过我吧。', 'Twenty years… let me be.')],
          then: [['n', T('四十七个人。那天晚上，没有人放过他们。', 'Forty-seven people. That night, no one let them be.')]] },
        { k: 'dark', sfx: 'thunder', lines: [T('你伸手去抢那叠手稿。他往后退，背抵上了包厢的栏杆——', 'You reach for the manuscript. He steps back, and his back meets the rail of the box —'),
          T('他抓住了你的袖口。金纽扣崩开的声音，比窗外的风暴还响。', 'He catches your cuff. The gold button snaps off louder than the storm outside.'),
          T('然后，是「咚」的一声。', 'Then, a dull thud.')] },
        { k: 'hide', id: ARTHUR }, { k: 'cam' },
        { k: 'say', lines: [T('包厢里只剩下你一个人。袖口上，少了一颗纽扣。', 'You are alone in the box. A button is missing from your cuff.')] },
      ] },
    { room: 'bridge', time: '1:30', place: T('观景驾驶台', 'Bridge'),
      at: [-0.4, 1.6, Math.PI],
      cast: [],
      props: [{ id: 'log', clue: 'log' }],
      steps: [
        { k: 'say', lines: [T('1:30。大副去吃夜宵了，驾驶台上只有你和风暴。', '1:30. The first officer has gone for something to eat; there is only you and the storm on the bridge.')] },
        { k: 'go', x: 1.5, z: -2.3, y: 1.1, reach: 1.9, label: T('撕下写着「0:10 船长离开驾驶台」的那一页', 'Tear out the page that says "0:10 captain leaves the bridge"') },
        { k: 'sfx', g: 'scratch', vol: 0.8 },
        { k: 'say', lines: [T('你把那一页对折，再对折，放进制服的内袋。', 'You fold the page in half, and in half again, and put it in the inside pocket of your uniform.'),
          T('可撕口边上，还留着半行字。你没有发现。', 'But half a line is still left on the torn edge. You never notice.')] },
      ] },
  ];
}

export function replayScenes(prof) {
  const scenes = prof === 'captain' ? nightOfArthur() : ['bartender', 'musician', 'saree', 'elder'].includes(prof) ? nightOfVictor(prof) : null;
  if (scenes) for (const s of scenes) s.cast = s.cast.filter(Boolean);
  return scenes;
}

// the opening and closing lines
export const REPLAY_TEXT = {
  open: T('记忆一点点浮上来。你闭上眼睛——那一晚，又回来了。', 'The memories surface one by one. You close your eyes — and that night comes back.'),
  close: T('你睁开眼睛。手心全是汗。那一晚做过的事，一件一件，全都想起来了。', 'You open your eyes. Your palms are wet. Everything you did that night, every step of it, has come back.'),
};

export const REPLAY_CSS = `
body.rp-on canvas:not(#mg-sneak canvas){filter:sepia(.62) saturate(.7) contrast(1.06) brightness(.93);transition:filter .9s ease}
body.rp-on.rp-haze canvas:not(#mg-sneak canvas){filter:sepia(.8) saturate(.5) brightness(1.45) blur(14px)}
body.rp-warp canvas:not(#mg-sneak canvas){animation:rpWarp 2.8s ease-in forwards}
body.rp-back canvas:not(#mg-sneak canvas){animation:rpBack 2.4s ease-out forwards}
@keyframes rpWarp{0%{filter:none}35%{filter:saturate(.6) blur(2px) brightness(1.05)}75%{filter:sepia(.7) saturate(.4) blur(9px) brightness(1.5)}100%{filter:sepia(.8) blur(16px) brightness(2.2)}}
@keyframes rpBack{0%{filter:sepia(.8) blur(16px) brightness(2.2)}100%{filter:none}}
/* the rewind: rings pull inward, a clock runs backwards, the hour counts back to that night */
.rp-rewind{position:fixed;inset:0;z-index:62;pointer-events:none;background:radial-gradient(circle at 50% 50%,rgba(38,22,6,.78) 0,rgba(38,22,6,.5) 22%,rgba(38,22,6,0) 48%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:"Microsoft YaHei",system-ui,serif;color:#ffe9c0;opacity:0;transition:opacity .6s}
.rp-rewind.on{opacity:1}
.rp-rewind .ring{position:absolute;left:50%;top:50%;width:160vmax;height:160vmax;margin:-80vmax 0 0 -80vmax;border-radius:50%;border:2px solid rgba(255,226,170,.35);box-shadow:0 0 40px rgba(255,210,140,.25) inset;animation:rpRing 1.4s linear infinite;opacity:0}
.rp-rewind .ring:nth-child(2){animation-delay:.35s}.rp-rewind .ring:nth-child(3){animation-delay:.7s}.rp-rewind .ring:nth-child(4){animation-delay:1.05s}
.rp-rewind.fwd .ring{animation-name:rpRingOut}
@keyframes rpRing{0%{transform:scale(1);opacity:0}20%{opacity:.9}100%{transform:scale(.02);opacity:0}}
@keyframes rpRingOut{0%{transform:scale(.02);opacity:0}20%{opacity:.9}100%{transform:scale(1);opacity:0}}
.rp-rewind .clock{position:relative;width:170px;height:170px;border-radius:50%;border:3px solid rgba(255,226,170,.85);background:radial-gradient(circle,rgba(60,36,10,.55),rgba(20,12,4,.2));box-shadow:0 0 50px rgba(255,200,120,.45)}
.rp-rewind .clock i{position:absolute;left:50%;top:50%;width:4px;margin-left:-2px;border-radius:2px;background:#ffe9c0;transform-origin:50% 100%}
.rp-rewind .clock .h{height:46px;margin-top:-46px;animation:rpHand 2.6s linear infinite reverse}
.rp-rewind .clock .m{height:68px;margin-top:-68px;width:3px;margin-left:-1.5px;animation:rpHand .45s linear infinite reverse}
.rp-rewind.fwd .clock i{animation-direction:normal}
.rp-rewind .clock b{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px;border-radius:50%;background:#e3b552}
.rp-rewind .clock s{position:absolute;left:50%;top:6px;width:2px;height:10px;margin-left:-1px;background:rgba(255,233,192,.8);transform-origin:50% 79px}
@keyframes rpHand{to{transform:rotate(360deg)}}
.rp-rewind .tm{margin-top:22px;font-size:34px;letter-spacing:.14em;text-shadow:0 0 6px rgba(40,22,4,.95),0 0 18px rgba(255,200,120,.6);font-variant-numeric:tabular-nums}
.rp-rewind .cap{margin-top:6px;font-size:14px;letter-spacing:.5em;opacity:.75}
/* inside the memory: grain, soft edges, drifting dust, a light leak now and then */
.rp-soft{position:fixed;inset:0;pointer-events:none;z-index:39;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);-webkit-mask-image:radial-gradient(ellipse at center,transparent 50%,#000 92%);mask-image:radial-gradient(ellipse at center,transparent 50%,#000 92%)}
.rp-grain{position:fixed;inset:-50%;pointer-events:none;z-index:41;opacity:.13;mix-blend-mode:overlay;animation:rpGrain .5s steps(4) infinite}
@keyframes rpGrain{0%{transform:translate(0,0)}25%{transform:translate(-7%,4%)}50%{transform:translate(5%,-6%)}75%{transform:translate(-3%,-2%)}100%{transform:translate(6%,5%)}}
.rp-dust{position:fixed;inset:0;pointer-events:none;z-index:41;overflow:hidden}
.rp-dust span{position:absolute;bottom:-10px;border-radius:50%;background:rgba(255,232,190,.75);box-shadow:0 0 8px rgba(255,220,160,.8);animation:rpDust linear infinite}
@keyframes rpDust{0%{transform:translate(0,0);opacity:0}15%{opacity:.8}85%{opacity:.6}100%{transform:translate(var(--dx),-105vh);opacity:0}}
.rp-leak{position:fixed;inset:0;pointer-events:none;z-index:41;background:radial-gradient(ellipse at 8% 20%,rgba(255,170,90,.38),transparent 45%),radial-gradient(ellipse at 95% 85%,rgba(255,120,80,.22),transparent 40%);mix-blend-mode:screen;animation:rpLeak 9s ease-in-out infinite}
@keyframes rpLeak{0%,100%{opacity:.15}45%{opacity:.75}60%{opacity:.35}}
.rp-vig{animation:rpIn 1.2s ease-out,rpBreath 6s ease-in-out 1.2s infinite}
@keyframes rpBreath{50%{opacity:.8}}
/* between scenes: the picture washes out into light, the hour floats up, and the next moment comes into focus */
.rp-shift{position:fixed;inset:0;z-index:59;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:radial-gradient(circle,rgba(255,236,200,.55),rgba(120,80,30,.35) 70%);color:#5a3a12;font-family:"Microsoft YaHei",system-ui,serif;opacity:0;transition:opacity .8s}
.rp-shift.on{opacity:1}
.rp-shift .t{font-size:46px;letter-spacing:.14em;color:#fff4dc;text-shadow:0 0 22px rgba(120,70,10,.8),0 2px 0 rgba(90,50,10,.6);transform:scale(1.15);filter:blur(6px);transition:all 1s ease-out}
.rp-shift .p{font-size:16px;letter-spacing:.35em;color:#fff0d0;text-shadow:0 0 12px rgba(90,50,10,.9);opacity:0;transition:opacity .8s .3s}
.rp-shift.on .t{transform:none;filter:none}.rp-shift.on .p{opacity:1}
body.rp-on #room-name,body.rp-on #st-hud,body.rp-on #st-goal,body.rp-on #st-clock,body.rp-on #st-mode,body.rp-on #exit-room,body.rp-on #roomhud .go,body.rp-on #open-map{display:none!important}
.vn.rp-x .vn-pt{display:none}
.rp-vig{position:fixed;inset:0;pointer-events:none;z-index:40;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 52%,rgba(30,18,6,.62) 100%);animation:rpIn 1.2s ease-out}
.rp-vig::after{content:'';position:absolute;inset:0;opacity:.07;background:repeating-linear-gradient(0deg,#000 0 1px,transparent 1px 3px)}
@keyframes rpIn{from{opacity:0}to{opacity:1}}
.rp-bar{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:46;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;font-family:"Microsoft YaHei",system-ui,sans-serif}
.rp-tag{padding:6px 16px;border:1px solid rgba(235,200,140,.7);background:rgba(40,26,10,.72);color:#f3dcb0;letter-spacing:.25em;font-size:13px;border-radius:3px}
.rp-tag b{color:#ff9a7a;letter-spacing:.1em;margin-right:8px;animation:rpRec 1.4s steps(1) infinite}
@keyframes rpRec{50%{opacity:.2}}
.rp-goal{padding:7px 16px;background:rgba(20,14,6,.78);color:#ffe7b8;font-size:15px;border-radius:3px;border-left:3px solid #e3b552;display:none}
.rp-skip{position:fixed;right:18px;top:14px;z-index:46;font:13px "Microsoft YaHei",system-ui,sans-serif;color:#f3dcb0;background:rgba(40,26,10,.7);border:1px solid rgba(235,200,140,.5);padding:6px 14px;border-radius:3px;cursor:pointer}
.rp-skip:hover{background:rgba(80,52,20,.85)}
.rp-black{position:fixed;inset:0;z-index:60;background:#000;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:18px;opacity:0;transition:opacity .9s;cursor:pointer;padding:0 12vw;text-align:center}
.rp-black.on{opacity:1}
.rp-black p{color:#e8dcc4;font:italic 20px/1.8 "Microsoft YaHei",system-ui,serif;margin:0;opacity:0;transition:opacity .8s}
.rp-black p.on{opacity:1}
.rp-black small{position:absolute;bottom:28px;color:rgba(232,220,196,.45);font-size:12px}
.rp-flash{position:fixed;inset:0;z-index:61;background:#fff;pointer-events:none;animation:rpFlash .7s ease-out forwards}
@keyframes rpFlash{from{opacity:.95}to{opacity:0}}
.rp-title{position:fixed;inset:0;z-index:59;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;background:rgba(10,6,2,.92);color:#f3dcb0;font-family:"Microsoft YaHei",system-ui,serif;opacity:0;transition:opacity .7s;pointer-events:none}
.rp-title.on{opacity:1}
.rp-title .t{font-size:44px;letter-spacing:.12em;color:#ffe2a0}
.rp-title .p{font-size:16px;letter-spacing:.3em;opacity:.8}
`;
