// Playing one of the killers: hiding your own case.
// The bartender and the musician are two of the five who killed Victor (case one); the captain
// pushed Arthur from the theatre box (case two). Once their memories come back (chapter `since`),
// a suspicion meter appears. Suspicion = every piece of evidence still pointing at you
// + every witness who still remembers what they saw + every clumsy answer under questioning.
// You lower it by tampering with the evidence (inspect the clue again: "✋ Tamper"), by talking
// the witness round, and by answering well when someone probes you.
// At the accusation a killer never names themselves: you win by keeping your own case hidden
// (an intruder / an accident), naming the other case's killer correctly, and staying under EXPOSED.
import { T } from '../i18n.js';

export const EXPOSED = 3;   // suspicion at or above this: someone points at you at the showdown
export const SUS_MAX = 6;   // how many pips the meter shows

// which case each killer role belongs to: 1 = Victor (the five), 2 = Arthur (the captain)
export const OWN_CASE = { bartender: 1, musician: 1, saree: 1, elder: 1, captain: 2 };

// evidence you can tamper with: clue id → what you do / what the clue says afterwards
// witnesses you can talk round: npc → { act (your line), then (their answer), done (what they now say) }
// probes: npc → someone who questions you; one good answer, the rest raise suspicion
export const COVER = {
  bartender: {
    since: 5,
    evidence: {
      ledger: { act: T('在 20:40 到 21:00 的空白处补上三笔酒单', 'Fill the 20:40–21:00 gap with three made-up orders'),
        done: T('账本记到 20:40，接着是 20:47、20:52、20:58 三笔酒单，再到 21:00——一切看起来都很正常。（那三笔是你补写的。）', 'The ledger runs to 20:40, then three orders at 20:47, 20:52 and 20:58, then 21:00 — nothing looks wrong. (You wrote those three yourself.)') },
      ticket: { act: T('把「取餐人：阿哲」涂掉，改成「服务生 林」', 'Scratch out "Collected by: Zhe" and write "waiter Lin"'),
        done: T('「20:42 船东套房夜宵 · 海鲜浓汤 ×1 —— 取餐人：服务生 林」。（原来的名字被你涂掉了。）', '"20:42 Owner\'s Suite late supper · Seafood chowder ×1 — Collected by: waiter Lin". (You scratched out the real name.)') },
      string: { act: T('从琴房的备用盒里拿一根新的 G 弦，装回竖琴上', 'Take a spare G string from the music room and fit it on the harp'),
        done: T('晨星号的竖琴四十七根弦一根不少。只有一根 G 弦比别的更亮一些。（是你刚装上去的。）', 'The Morning Star\'s harp has all forty-seven strings. One G string is a little brighter than the rest. (You have just fitted it.)') },
      memorial: { act: T('把那张悼念会合影从基座上取下来，塞进口袋', 'Take the old memorial photograph off the pedestal and pocket it'),
        done: T('基座上只剩一块晨星号救生艇的铜铭牌。旁边原本放照片的地方空着。（合影在你的口袋里。）', 'Only the Morning Star\'s brass lifeboat plate is left on the pedestal; the spot where a photo stood is empty. (The photo is in your pocket.)') },
      bottle: { act: T('撕掉计划书末尾那一行缩写', 'Tear the line of initials off the bottom of the plan'),
        done: T('瓶子里是一张没寄出去的计划书：「一，维克多——断电九十秒。二，爱德华——冰川海域，录下他的供词；不说，就让他『意外落水』。」最后一行被撕掉了。', 'Inside the bottle, an unsent plan: "One, Victor — ninety seconds of darkness. Two, Edward — the glacier waters: get his confession on tape; if he won\'t talk, an \'accidental fall\'." The last line has been torn off.') },
    },
    witnesses: {
      npc_chef: { why: T('马可知道那晚的夜宵托盘是你端走的', 'Marco knows you carried the supper tray that night'),
        act: T('马可，托盘的事……就当是你自己送上去的吧。让船公司知道你叫别人代送船东的夜宵，你这份工作就保不住了。', 'Marco, the tray… let\'s say you took it up yourself. If the company hears you let someone else carry the owner\'s supper, that\'s your job gone.'),
        then: [T('……（他擦了擦额头的汗）你说得对。是我自己送的，我什么都没看见。', '…(He wipes his forehead.) You\'re right. I took it up myself. I didn\'t see a thing.')],
        done: T('马可改口了：夜宵是他自己送上去的。', 'Marco has changed his story: he took the supper up himself.') },
    },
    probes: {
      npc_captain: { q: [T('阿哲，断电那九十秒你在哪里？有人说吧台后面空了一阵。', 'Zhe, where were you during those ninety seconds? Someone says the bar was empty for a while.')],
        good: T('在后面库房换酒桶。换下来的空桶还在那儿，您可以去看。', 'In the back store changing a keg. The empty one is still there, go and look.'),
        goodThen: [T('……库房。好，我记下了。', '…The store. All right, I\'ve noted it.')],
        bad: [T('我……一直在吧台。', 'I… was at the bar the whole time.'), T('我记不太清了。', 'I can\'t really remember.')],
        badThen: [T('（他看了你很久）账本可不是这么写的。', '(He looks at you for a long time.) That\'s not what the ledger says.')] },
      npc_wine: { q: [T('阿哲……停电前，我好像看见你端着托盘往套房那边走。', 'Zhe… just before the lights went out, I think I saw you carrying a tray toward the suites.')],
        good: T('是帮厨房送了趟夜宵，放下就回来了。您看，我这不是一直在给您倒酒吗？', 'I took a supper up for the galley, set it down and came straight back. I\'ve been pouring your wine all night, haven\'t I?'),
        goodThen: [T('……也是。那杯桃红酒确实是你倒的。', '…True. You did pour me that rosé.')],
        bad: [T('您喝多了，看错了吧。', 'You\'ve had a few — you must have seen wrong.')],
        badThen: [T('（她放下酒杯，脸色一沉）我喝没喝多，我自己清楚。', '(She puts her glass down, unsmiling.) I know perfectly well how much I\'ve had.')] },
    },
  },
  musician: {
    since: 5,
    evidence: {
      memorial: { act: T('把那张悼念会合影从基座上取下来，藏进披巾里', 'Take the old memorial photograph off the pedestal and hide it in your scarf'),
        done: T('基座上只剩一块晨星号救生艇的铜铭牌。旁边原本放照片的地方空着。（合影藏在你的披巾里。）', 'Only the Morning Star\'s brass lifeboat plate is left on the pedestal; the spot where a photo stood is empty. (The photo is hidden in your scarf.)') },
      bottle: { act: T('撕掉计划书末尾那一行缩写', 'Tear the line of initials off the bottom of the plan'),
        done: T('瓶子里是一张没寄出去的计划书：「一，维克多——断电九十秒。二，爱德华——冰川海域，录下他的供词；不说，就让他『意外落水』。」最后一行被撕掉了。', 'Inside the bottle, an unsent plan: "One, Victor — ninety seconds of darkness. Two, Edward — the glacier waters: get his confession on tape; if he won\'t talk, an \'accidental fall\'." The last line has been torn off.') },
      score: { act: T('趁后台没人，把乐谱上的「20:45」改回「21:00」', 'While backstage is empty, change "20:45" on the score back to "21:00"'),
        done: T('伊恩的演出乐谱上写着开演时间「21:00」。纸面有一点起毛。（是你改回去的——伊恩的不在场证明，也是你们五个人的。）', 'Ian\'s score says the show starts at "21:00". The paper is a little scuffed there. (You changed it back — Ian\'s alibi is all five of yours.)') },
    },
    witnesses: {
      npc_wine: { why: T('艾拉坐在台下，看见你一边唱一边盯着空了的吧台', 'Ella sat right in front and saw you watching the empty bar as you sang'),
        act: T('艾拉小姐，那晚您点的那首歌，我唱错了一句词，您听出来了吗？……您看，您那时候已经有点醉了。', 'Miss Ella, I sang a line of your song wrong that night — did you notice? …You see, you\'d had a few by then.'),
        then: [T('……是吗？我只记得那首歌很好听。别的……真的记不清了。', '…Did you? I only remember it was lovely. The rest… I really can\'t remember.')],
        done: T('艾拉说那晚她喝多了，什么都记不清。', 'Ella says she\'d had too much that night and remembers nothing.') },
    },
    probes: {
      npc_captain: { q: [T('卡洛斯，那晚你一口气弹了一个小时，一首都没停。像是在拖时间。', 'Carlos, you played for a whole hour that night without a break. As if you were playing for time.')],
        good: T('首航夜啊，船长！客人点歌点个不停，我哪好意思停下来？', 'It was the maiden voyage, Captain! The requests kept coming — how could I stop?'),
        goodThen: [T('……也对。那晚酒廊确实很热闹。', '…Fair enough. The lounge was packed that night.')],
        bad: [T('我……就是想弹。', 'I… just felt like playing.')],
        badThen: [T('（他眯起眼睛）想弹到手指出血？', '(His eyes narrow.) Until your fingers bled?')] },
      npc_chef: { q: [T('卡洛斯，你在台上看得最清楚——那晚阿哲离开过吧台吗？', 'Carlos, you had the best view from the stage — did Zhe ever leave the bar that night?')],
        good: T('我唱歌的时候都闭着眼睛，马可，哪看得见吧台。', 'I sing with my eyes shut, Marco. I couldn\'t see the bar.'),
        goodThen: [T('哈，也是，你唱起来就跟睡着了一样。', 'Ha, true — you sing like you\'re asleep.')],
        bad: [T('他……他一步都没离开过。', 'He… he never left once.')],
        badThen: [T('（他皱起眉）可托盘明明是……算了。', '(He frowns.) But the tray was… never mind.')] },
    },
  },
  saree: {
    since: 5,
    evidence: {
      keycard: { act: T('把精油包里的万能房卡扔进温泉的排水口', 'Drop the master key card from your oil bag down the hot spring\'s drain'),
        done: T('普丽娅的精油包里只有几瓶精油和一条毛巾。（那张万能房卡已经被冲进了排水口。）', 'Priya\'s oil bag holds only a few bottles of oil and a towel. (The master key card has gone down the drain.)') },
      petals: { act: T('趁没人，把地毯上的玫瑰花瓣一片片捡干净', 'While no one is looking, pick every rose petal off the carpet'),
        done: T('地毯上干干净净，什么都没有。（花瓣被你捡走，倒进了 SPA 的花篮。）', 'The carpet is spotless. (You picked up the petals and tipped them into the SPA\'s flower basket.)') },
      memorial: { act: T('把那张悼念会合影从基座上取下来，藏进纱丽里', 'Take the old memorial photograph off the pedestal and hide it in your sari'),
        done: T('基座上只剩一块晨星号救生艇的铜铭牌。旁边原本放照片的地方空着。（合影藏在你的纱丽里。）', 'Only the Morning Star\'s brass lifeboat plate is left on the pedestal; the spot where a photo stood is empty. (The photo is hidden in your sari.)') },
      bottle: { act: T('撕掉计划书末尾那一行缩写', 'Tear the line of initials off the bottom of the plan'),
        done: T('瓶子里是一张没寄出去的计划书：「一，维克多——断电九十秒。二，爱德华——冰川海域，录下他的供词；不说，就让他『意外落水』。」最后一行被撕掉了。', 'Inside the bottle, an unsent plan: "One, Victor — ninety seconds of darkness. Two, Edward — the glacier waters: get his confession on tape; if he won\'t talk, an \'accidental fall\'." The last line has been torn off.') },
    },
    witnesses: {
      npc_wine: { why: T('艾拉在走廊撞见过你提着精油包往套房去', 'Ella ran into you in the corridor, carrying your oil bag toward the suites'),
        act: T('艾拉小姐，那晚在走廊碰见我？我是去给隔壁客人做精油按摩的——您要是喜欢，明天也给您做一次。', 'Miss Ella, you saw me in the corridor that night? I was going to give the guest next door an oil massage — I\'d be glad to give you one tomorrow.'),
        then: [T('真的？那太好了！……嗯，我就说嘛，你怎么会去维克多那儿。', 'Really? How lovely! …Well, I knew you wouldn\'t have been going to Victor\'s.')],
        done: T('艾拉说那晚普丽娅是去给隔壁客人做按摩的。', 'Ella says Priya was on her way to give the guest next door a massage.') },
    },
    probes: {
      npc_captain: { q: [T('普丽娅女士，断电前后您真的一直在泡温泉？SPA 的值班员说，池子里那时没有人。', 'Ms Priya, were you really in the hot spring all through the blackout? The SPA attendant says the pool was empty then.')],
        good: T('我在里面的蒸汽房。值班员只看温泉池，从来不进蒸汽房。', 'I was in the steam room at the back. The attendant only watches the pool; he never goes into the steam room.'),
        goodThen: [T('……蒸汽房。好，我去问问。', '…The steam room. All right, I\'ll ask.')],
        bad: [T('我……一直在池子里。', 'I… was in the pool the whole time.'), T('您在怀疑我？', 'Are you suspecting me?')],
        badThen: [T('（他看着你手腕上的金镯，没有说话）', '(He looks at the bangle on your wrist and says nothing.)')] },
      npc_chef: { q: [T('普丽娅女士，您身上的玫瑰味……船东套房的地毯上，也全是这个味道。', 'Ms Priya, that rose scent of yours… the carpet in the owner\'s suite smells of it too.')],
        good: T('SPA 每天撒两篮玫瑰，整层甲板都是这个味道，马可。您的厨房闻起来不也是番茄味吗？', 'The SPA scatters two baskets of roses a day — the whole deck smells of them, Marco. Doesn\'t your galley smell of tomatoes?'),
        goodThen: [T('哈，那倒是。连我的帽子都是番茄味。', 'Ha, that\'s true. Even my hat smells of tomatoes.')],
        bad: [T('我没去过套房。', 'I\'ve never been to the suite.')],
        badThen: [T('（他皱了皱眉）……我又没说您去过。', '(He frowns.) …I didn\'t say you had.')] },
    },
  },
  elder: {
    since: 5,
    evidence: {
      photo: { act: T('把这张照片抽走，换上一张拍糊了的', 'Swap this photo for one that came out blurred'),
        done: T('照片时间 21:10，套房窗边有一个模糊的人影，看不清脸，也看不清手。（清楚的那张在你的口袋里。）', 'The photo, timed 21:10, shows a blurred figure at the suite window — no face, no hands to be seen. (The sharp one is in your pocket.)') },
      memorial: { act: T('把那张悼念会合影从基座上取下来，夹进相机包', 'Take the old memorial photograph off the pedestal and slip it into your camera bag'),
        done: T('基座上只剩一块晨星号救生艇的铜铭牌。旁边原本放照片的地方空着。（合影在你的相机包里。）', 'Only the Morning Star\'s brass lifeboat plate is left on the pedestal; the spot where a photo stood is empty. (The photo is in your camera bag.)') },
      bottle: { act: T('撕掉计划书末尾那一行缩写', 'Tear the line of initials off the bottom of the plan'),
        done: T('瓶子里是一张没寄出去的计划书：「一，维克多——断电九十秒。二，爱德华——冰川海域，录下他的供词；不说，就让他『意外落水』。」最后一行被撕掉了。', 'Inside the bottle, an unsent plan: "One, Victor — ninety seconds of darkness. Two, Edward — the glacier waters: get his confession on tape; if he won\'t talk, an \'accidental fall\'." The last line has been torn off.') },
    },
    witnesses: {
      npc_africa: { why: T('阿玛看见了穿睡袍、穿工作鞋的人', 'Ama saw the man in the dressing gown and work shoes'),
        act: T('阿玛，你看见的那个人呀，是爷爷故事里的幽灵船长。幽灵船长最怕别人说起他——我们保密，好不好？', 'Ama, the man you saw — that was the ghost captain from Grandpa\'s story. The ghost captain hates being talked about. Let\'s keep it our secret, all right?'),
        then: [T('……幽灵船长？好！我谁都不说！', '…The ghost captain? All right! I won\'t tell anyone!')],
        done: T('阿玛说她看见的是「幽灵船长」，还答应了保密。', 'Ama says what she saw was "the ghost captain", and has promised to keep it secret.') },
    },
    probes: {
      npc_captain: { q: [T('哈米德先生，您那张 21:10 的照片——窗前那个人，把手表戴在右手上。', 'Mr Hamid, your 21:10 photograph — the man at the window wears his watch on his right wrist.')],
        good: T('老了，冲洗的时候把底片放反了，整张左右颠倒。您看，连窗框上的花纹都反了。', 'I\'m getting old — I printed the negative the wrong way round, so the whole picture is flipped. Look, even the pattern on the window frame is reversed.'),
        goodThen: [T('……底片放反了。原来如此。', '…The negative was reversed. I see.')],
        bad: [T('也许船东先生那天换了只手。', 'Perhaps the owner switched wrists that day.'), T('我不记得了。', 'I don\'t remember.')],
        badThen: [T('（他眯起眼睛）一个人戴了三十年表，会突然换手？', '(His eyes narrow.) A man who wore his watch for thirty years switches wrists all of a sudden?')] },
      npc_wine: { q: [T('哈米德爷爷，那天晚上您在套房外面拍什么呢？我看见您的闪光灯了。', 'Grandpa Hamid, what were you photographing outside the suites that night? I saw your flash.')],
        good: T('拍月亮。礁湾的月亮，二十年都没变过。给你看看？', 'The moon. The moon over the reef hasn\'t changed in twenty years. Shall I show you?'),
        goodThen: [T('真的好圆……爷爷，你拍得真好看。', 'It\'s so round… Grandpa, it\'s beautiful.')],
        bad: [T('你看错了，我那时在餐厅。', 'You\'re mistaken — I was in the restaurant.')],
        badThen: [T('（她歪着头看你）可我明明看见了呀。', '(She tilts her head.) But I really did see it.')] },
    },
  },
  captain: {
    since: 6,
    evidence: {
      body2: { act: T('趁没人注意，从亚瑟的指缝里取走那颗金纽扣', 'While no one is looking, take the gold button from between Arthur\'s fingers'),
        done: T('亚瑟从高处的包厢坠落，摔在剧院大钟旁边。他的手是空的，指甲缝里嵌着包厢栏杆上的红漆。（纽扣已经缝回你的袖口。）', 'Arthur fell from a high box and lies by the theatre clock. His hand is empty; there is red paint from the box railing under his nails. (The button is back on your cuff.)') },
      tornlog: { act: T('补写一页「0:10 例行巡视甲板」，粘回日志里', 'Write a new page — "0:10 Routine deck patrol" — and paste it into the log'),
        done: T('暴风雨那晚的日志写着：「0:10 例行巡视甲板。0:40 风浪 7 级。」这一页的纸色比别的页新一点。（是你补写的。）', 'The log for the night of the storm reads: "0:10 Routine deck patrol. 0:40 Sea state 7." The page is a shade newer than the rest. (You wrote it.)') },
      manuscript: { act: T('把手稿最后几页揉成一团，扔进海里', 'Screw up the last pages of the manuscript and throw them into the sea'),
        done: T('亚瑟的手稿被雨水泡透了，最后几页不见了，只剩一些关于美人鱼礁湾的旅行笔记。（那几页已经沉进了海里。）', 'Arthur\'s manuscript is soaked through and its last pages are gone; only travel notes about Mermaid Reef Bay are left. (Those pages are at the bottom of the sea.)') },
    },
    witnesses: {
      npc_chef: { why: T('马可在楼梯口和你擦肩而过', 'Marco passed you on the stairs'),
        act: T('马可，那晚你在楼梯口碰到的，是值班的水手长。记清楚了吗？', 'Marco, the man you passed on the stairs that night was the bosun on watch. Is that clear?'),
        then: [T('……是，是水手长。我记错了，船长。', '…Yes, the bosun. I was mistaken, Captain.'), T('（他攥着围裙，不敢抬头。）', '(He grips his apron and doesn\'t look up.)')],
        done: T('马可改口说：楼梯口碰到的是值班的水手长。', 'Marco now says the man on the stairs was the bosun on watch.') },
    },
    probes: {
      npc_elder: { q: [T('船长，风暴那晚我在剧院楼梯拍到一个穿制服的人影……您那时在哪儿？', 'Captain, on the night of the storm I photographed a figure in uniform on the theatre stairs… where were you?')],
        good: T('那是我派去查剧院漏水的水手长。照片拍得不错，能给我一张吗？', 'That was the bosun — I sent him to check a leak in the theatre. Nice photo; may I have a copy?'),
        goodThen: [T('……水手长。好，我洗出来给您。', '…The bosun. Very well, I\'ll print you one.')],
        bad: [T('你拍错了，那时我在驾驶台。', 'You\'re mistaken. I was on the bridge.'), T('把照片交给我。', 'Give me that photograph.')],
        badThen: [T('（他把相机抱在怀里，往后退了一步）', '(He clutches the camera and takes a step back.)')] },
      npc_bartender: { q: [T('船长，亚瑟先生生前在酒廊打听了很多您当年的事。他找过您吗？', 'Captain, Mr Arthur asked a lot of questions about your past in the lounge. Did he come to see you?')],
        good: T('他问过航线，说要写游记。我忙着值班，没空陪他聊。', 'He asked about the route for his travel book. I was on watch and had no time to chat.'),
        goodThen: [T('……这样啊。', '…I see.')],
        bad: [T('他那本胡说八道的书，我一个字都不信。', 'I don\'t believe a word of that nonsense he was writing.')],
        badThen: [T('（他擦杯子的手停了一下）原来您看过他的书？', '(His hands pause on the glass.) So you\'ve read his book?')] },
    },
  },
};

// endings for a killer who plays it out (shown instead of the detective endings)
export const COVER_ENDINGS = {
  hidden: { title: T('完美隐藏 · 无人知晓', 'Perfectly Hidden · No One Knows'),
    case1: T('你说出了另一桩案子的凶手，却把船东之死推给了「一名早已跳海逃走的潜入者」。没有人追问。', 'You named the killer in the other case, and laid the owner\'s death on "an intruder who has long since jumped overboard". No one asked any more questions.'),
    vote: (who) => T(`冰川上，票数最多的是${who}。${who}被带走的时候，一直在喊冤。你说出了另一桩案子的凶手，没有人再追问船东之死。`, `On the ice, the most votes went to ${who}. ${who} protested all the way as they were led off. You named the killer in the other case, and no one asked about the owner's death again.`),
    vote2: (who) => T(`你指认了合谋杀害船东的主谋阿哲。亚瑟的案子交给全船表决，票数最多的是${who}——${who}被带走的时候，你正站在人群最前面，整了整袖口。`, `You named Zhe, the mastermind behind the owner's murder. Arthur's case went to a vote of the whole ship, and the most votes went to ${who} — as ${who} was led away, you stood at the front of the crowd and straightened your cuff.`),
    case2: T('你指认了主谋阿哲，又在报告里写下：「作家亚瑟于风暴之夜失足坠落。」没有人怀疑这句话。', 'You named Zhe as the mastermind, and wrote in your report: "Arthur the writer fell to his death on the night of the storm." No one doubted it.') },
  exposed: { title: T('真相反噬 · 无处可藏', 'The Truth Strikes Back · Nowhere to Hide'),
    text: T('你以为自己藏得很好。可就在冰川上，有人当众说出了你留下的破绽——一条接一条。所有人的目光，都转向了你。', 'You thought you had hidden it well. But there on the ice, someone laid out the traces you left behind — one after another. Every eye turned to you.') },
};
export const COVER_EPILOGUE = {
  bartender: { hidden: T('你回到吧台，把那根 G 弦藏进了酒柜最深处。竖琴还在，父亲的仇报了，没有人知道。', 'You went back to the bar and hid the G string at the back of the cabinet. The harp is still there, your father is avenged, and no one knows.'),
    exposed: T('你被带走的时候，回头看了一眼那架竖琴。', 'As they led you away, you looked back once at the harp.') },
  musician: { hidden: T('那晚你在酒廊弹了一首新歌，送给照片里的人。台下没有一个人知道它在讲什么。', 'That night you played a new song in the lounge for the girl in the photo. No one listening knew what it was about.'),
    exposed: T('你把吉他放在证物台上：「最后一首歌，我是为她唱的。」', 'You set your guitar on the evidence table: "The last song was for her."') },
  saree: { hidden: T('你回到 SPA，往温泉里撒下最后一把玫瑰。水面平静，像什么都没有发生过。', 'You went back to the SPA and scattered the last handful of roses on the water. The surface was calm, as if nothing had ever happened.'),
    exposed: T('你摘下那只金镯，放在桌上：「这是我姐姐的。」', 'You took off the gold bangle and laid it on the table: "This was my sister\'s."') },
  elder: { hidden: T('你把那卷底片沉进了冰川的海水里。这一次，没有人会说你的照片是假的。', 'You sank the roll of film in the glacier water. This time, no one will call your photograph a fake.'),
    exposed: T('你把相机交了出去：「里面那张，确实是假的。」', 'You handed over the camera: "That one is indeed a fake."') },
  captain: { hidden: T('你在冰川上岸，制服上的每一颗纽扣都扣得整整齐齐。二十年的秘密，又沉回了海底。', 'You came ashore at the glacier with every button on your uniform done up. A twenty-year secret sank back to the bottom of the sea.'),
    exposed: T('你摘下船长帽，交给了大副。这艘船，你开不到港了。', 'You took off your cap and handed it to the first officer. You would not be bringing this ship into port.') },
};

// what you did, told to you in the chapter briefing once your memories are back
export const DID = {
  bartender: T('你是那五个人的主谋。那根 G 弦是你从父亲的竖琴上拆下来的；20:42 你亲手从厨房端走船东的夜宵，红酒里下了安眠药；断电的九十秒里，你穿着船东的睡袍站在他身后。那二十分钟里，吧台一杯酒都没卖出去。',
    'You planned it all, for the five of you. You took the G string from your father\'s harp; at 20:42 you carried the owner\'s supper from the galley yourself, with a sleeping draught in the wine; in the ninety seconds of darkness you stood behind him in his own dressing gown. For those twenty minutes the bar sold nothing.'),
  musician: T('你是那五个人之一。那一晚你一首接一首地弹了一个小时，一刻都没停——为的就是让所有人听不见吧台后面少了一个人。照片里的女孩是你的未婚妻，她死在晨星号上。',
    'You are one of the five. That night you played for an hour without stopping, so that no one would notice the bar was one person short. The girl in the photo was your fiancée; she died on the Morning Star.'),
  saree: T('你是那五个人之一。你从事务长那里偷了一张万能房卡，断电前用它打开了船东套房的门，脚上还沾着 SPA 的玫瑰花瓣。你的姐姐把最后一件救生衣让给了别人，死在晨星号上。',
    'You are one of the five. You stole a master key card from the purser and used it to open the owner\'s suite before the blackout, rose petals from the SPA still on your feet. Your sister gave the last life jacket to someone else and died on the Morning Star.'),
  elder: T('你是那五个人之一。那张「21:10 船东站在窗前」的照片，是你和阿哲一起摆拍的——穿睡袍的是阿哲，手表戴反了。二十年前你拍下了被锁死的救生艇，法庭却说你的照片是伪造的。',
    'You are one of the five. The photo of "the owner at his window at 21:10" was staged by you and Zhe — Zhe wore the dressing gown, with the watch on the wrong wrist. Twenty years ago you photographed the locked lifeboat, and the court called your photo a fake.'),
  captain: T('暴风雨那晚，是你把作家亚瑟从剧院包厢的栏杆推了下去——他在书里查到了你二十年前的事。航海日志撕掉的那一页，一直在你制服的内袋里；他的指缝里，还攥着你袖口的一颗金纽扣。',
    'On the night of the storm you pushed Arthur the writer over the rail of a theatre box — his book had found out what you did twenty years ago. The page torn from the ship\'s log is still in your inside pocket, and his fingers were still clutching a gold button from your cuff.'),
};

// When your memories come back (chapter 5; the captain: chapter 6): why you did it, in a sentence or
// two, and the night step by step — short, with your own part marked. Shown on the 记忆苏醒 card.
// steps: [time, text, mine?]
const S5 = (zh, en) => T(zh, en);
const PLAN = (me) => [
  ['20:30', S5('船东点了夜宵。航线时刻表上，20:52 船驶进漩涡海峡；照航行规程，过海峡时主电路要切到备用电源，全船会黑九十秒——计划就定在这九十秒里。', 'The owner orders supper. The timetable puts the ship into Whirlpool Strait at 20:52, and by regulation the main circuit then switches to backup power, leaving the ship dark for ninety seconds — the plan lives in those ninety seconds.'), false],
  ['20:40', S5('伊恩把剧院大钟拨快十五分钟，开演改到 20:45；卡洛斯开始一首接一首地弹，酒廊里没人注意吧台。', 'Ian sets the theatre clock fifteen minutes fast and moves the curtain to 20:45; Carlos starts playing song after song, and no one in the lounge watches the bar.'), me === 'musician'],
  ['20:42', S5('阿哲去厨房取走船东的夜宵，配上一杯下了安眠药的红酒，送上楼。', 'Zhe collects the owner\'s supper from the galley, adds a glass of wine laced with a sleeping draught, and takes it up.'), me === 'bartender'],
  ['20:50', S5('普丽娅用偷来的万能房卡打开船东套房，鞋底带进了 SPA 的玫瑰花瓣。', 'Priya opens the owner\'s suite with a stolen master key card, SPA rose petals on her shoes.'), me === 'saree'],
  ['20:52', S5('灯灭了。阿哲用父亲竖琴上的 G 弦，勒死了昏睡的维克多；浴缸放满热水，让尸体降温变慢。', 'The lights go out. Zhe strangles the drugged Victor with the G string from his father\'s harp; the bath is run scalding hot so the body cools more slowly.'), me === 'bartender'],
  ['21:10', S5('阿哲穿着船东的睡袍站在窗前，哈米德从餐厅拍下这张照片——好让所有人以为维克多那时还活着。', 'Zhe stands at the window in the owner\'s dressing gown and Hamid photographs him from the restaurant — so everyone will think Victor was still alive then.'), me === 'elder' || me === 'bartender'],
];
export const CRIME = {
  bartender: {
    motive: T('你八岁那年，父亲——晨星号的竖琴乐师——在甲板上弹琴安抚乘客，一直弹到船沉下去。法庭说那是意外。十八岁那年，哈米德给你看了那张被判「伪造」的照片，你才知道真相：维克多给珍珠「美人鱼之泪」投了天价保险，把它藏进 3 号救生艇，想假装它随船遗失；风暴来时，为了不让珍珠露馅，他下令锁死了那艘艇。保险公司赔了钱，珍珠却一直躺在他的保险箱里。之后十年，你一个个找回当年悼念会上的人。梦幻号首航经过礁湾那天，正好是沉船二十周年；申请重审晨星号案的最后期限，也就在这次航程结束那天。只要维克多死了，保险案就必须重开——这是让晨星号重新上法庭的唯一办法。而维克多把父亲的竖琴摆在酒廊里，当成他的收藏。你写下了这份计划：让他死在父亲的琴弦下。', 'When you were eight your father, the Morning Star\'s harpist, played on deck to calm the passengers until the ship went down. The court called it an accident. At eighteen Hamid showed you the photo the court had called a fake, and you learned the truth: Victor had insured his pearl, the Mermaid\'s Tear, for a fortune and hidden it in lifeboat 3 to fake its loss at sea; when the storm came he had that boat locked so the pearl would not be found. The insurers paid, and the pearl has sat in his safe ever since. Over the next ten years you found the people from that first memorial, one by one. The Dream Star passes the reef on the twentieth anniversary of the wreck, and the last day to apply for a retrial of the Morning Star case is the day this voyage ends. If Victor dies, the insurance case must be reopened — the only way left to put the Morning Star back before a court. And Victor keeps your father\'s harp in his lounge, as part of his collection. You wrote this plan: he would die by your father\'s string.'),
    steps: PLAN('bartender'),
  },
  musician: {
    motive: T('你的未婚妻玛丽亚坐晨星号来和你结婚，婚礼定在船到港那天。你在码头捧着花等了一夜，等来的是遇难名单。家属们上诉了三次，三次被驳回。阿哲找到你，告诉你锁死救生艇的是谁，还告诉你：这次航行结束那天，就是申请重审的最后期限，过了这天，再没有法庭会受理晨星号的案子；可只要维克多一死，保险案就必须重开。你没有犹豫。', 'Your fiancée María was sailing on the Morning Star to marry you the day the ship came in. You waited all night on the pier with flowers, and got a list of the dead. The families appealed three times and were turned down three times. Then Zhe found you, told you who had locked the lifeboats, and told you this too: the day this voyage ends is the last day to apply for a retrial, and after it no court will ever hear the Morning Star case again — but if Victor dies, the insurance case has to be reopened. You did not hesitate.'),
    steps: PLAN('musician'),
  },
  saree: {
    motive: T('你十四岁那年，姐姐——晨星号上的护士——把最后一件救生衣让给了一个孩子，自己没能回来。那艘船上本来有足够的救生艇，只是被锁住了。你相信过法庭，可法庭说那是意外。二十年后阿哲来找你，你只问了一句：「锁救生艇的人，也会在那艘船上吗？」阿哲点了点头：「他会在。我们要的不只是他的命——是让法庭重新念出那四十七个名字。」', 'You were fourteen when your sister, a nurse on the Morning Star, gave the last life jacket to a child and never came home. There were enough lifeboats on that ship — they were only locked. You believed in the court, and the court called it an accident. Twenty years later Zhe came to you, and you asked only one thing: "Will the man who locked the lifeboats be on that ship?" Zhe nodded. "He will. We want more than his life — we want a court to read out those forty-seven names again."'),
    steps: PLAN('saree'),
  },
  elder: {
    motive: T('二十年前，你在码头拍下了被锁死的救生艇。法庭判定照片是伪造的，你丢了工作，也丢了名声。是你把那张照片给十八岁的阿哲看的——复仇的念头，就是从那天开始的。你走了二十年合法的路，没有一扇门为你打开。你的照片角落里，3 号救生艇的帆布下露出过一角丝绒盒——你一直知道，那艘艇为什么非锁不可。这一次，你决定用一张假照片换一个真相。', 'Twenty years ago you photographed the locked lifeboats at the pier. The court called the photo a fake; you lost your work and your name. It was you who showed that photo to Zhe when he was eighteen — the revenge began that day. For twenty years you tried every lawful door, and none opened. In the corner of your photo, a velvet box showed under the canvas of lifeboat 3 — you always knew why that boat had to stay locked. This time you decided to trade one false picture for the truth.'),
    steps: PLAN('elder'),
  },
  captain: {
    motive: T('二十年前，你是晨星号的二副，在听证会上照船东的意思作了伪证。你也知道当年 3 号救生艇里藏着什么——那颗「沉入海底」的珍珠，后来一直在维克多的保险箱里。这些年一直是维克多替你压着旧案；他一死，保险案必然重开。亚瑟——那个自称作家的保险调查员——当晚找上你：要么出庭作证，要么一靠岸，写着你名字的手稿就交给警方。', 'Twenty years ago you were the Morning Star\'s second mate and lied at the hearing as the owner wanted. You also knew what was hidden in lifeboat 3 — the pearl that "went down with the ship" and has sat in Victor\'s safe ever since. For years Victor kept the old case buried for you; with him dead, the insurance case was bound to reopen. That night Arthur — the "writer" who was really an insurance investigator — came to you: testify, or the moment we dock, the manuscript with your name in it goes to the police.'),
    steps: [
      ['23:50', S5('主厨马可把一杯热可可送到亚瑟的包厢，亚瑟清醒得很。马可下楼时，在楼梯口和你擦肩而过。', 'Marco brings Arthur a hot cocoa in his theatre box; Arthur is wide awake. On the way down, Marco passes you on the stairs.'), false],
      ['0:10', S5('你离开驾驶台，说是去「巡视」，去了剧院包厢找亚瑟摊牌。', 'You leave the bridge, saying you are "on rounds", and go to the theatre box to have it out with Arthur.'), true],
      [T('随后', 'Then'), S5('争执中，你把他推过了包厢栏杆。他抓住你的袖口，扯下了一颗金纽扣。', 'In the struggle you push him over the rail of the box. He grabs your cuff and tears off a gold button.'), true],
      ['1:30', S5('回到驾驶台，你撕下航海日志里写着「0:10 船长离开驾驶台」的那一页，藏进制服内袋。', 'Back on the bridge, you tear out the log page that says "0:10 captain leaves the bridge" and hide it in your inside pocket.'), true],
    ],
  },
};

// ---------- the room search (搜查前清理房间) ----------
// Once your memories are back, someone is going to search your cabin at a set time. Go to your own
// suite's desk before then and tidy it in 3 minutes (the tidy-up minigame), throwing every piece of
// evidence out of the porthole. Whatever is still there when the searchers come is found: +1 suspicion each.
// ch = the chapter it happens in; at = [day, 'hh:mm'] of the search; e = placeholder emoji until the art exists
// (assets/minigame/tidy/ev_<id>.png).
const SEARCH5 = { ch: 5, at: [4, '02:00'],
  who: T('亚瑟死了，又是一条命。船长下令：天亮之前，船员要把每一间乘客套房都搜一遍。', 'Arthur is dead — another life. The captain has ordered the crew to search every passenger cabin before dawn.') };
export const SEARCH = {
  bartender: { ...SEARCH5, suite: 'suite_zhe', items: [
    { id: 'zstring', e: '🧵', n: T('卷起来的旧 G 弦', 'A coiled old G string'), d: T('一根卷好的旧 G 弦，弦上有一段暗色的痕迹——竖琴上少的就是这一根。', 'An old G string, coiled up, with a dark stain along one stretch — the very string missing from the harp.') },
    { id: 'zpills', e: '💊', n: T('安眠药空瓶', 'An empty sleeping-pill bottle'), d: T('一个空的安眠药瓶，标签被撕掉了一半。', 'An empty bottle of sleeping pills, its label half torn off.') },
    { id: 'zdraft', e: '📝', n: T('计划书的草稿', 'A draft of the plan'), d: T('揉皱的草稿：「断电 90 秒」「20:42 托盘」「21:10 窗前」，末尾是五个缩写——和漂流瓶里那份是同一个人的笔迹。', 'A crumpled draft: "90 seconds of dark", "20:42 tray", "21:10 window", five initials at the bottom — the same hand as the plan in the bottle.') },
  ] },
  saree: { ...SEARCH5, suite: 'suite_priya', items: [
    { id: 'pslipper', e: '🩴', n: T('沾着花瓣的 SPA 拖鞋', 'SPA slippers with petals'), d: T('一双 SPA 拖鞋，鞋底卡着几片压扁的玫瑰花瓣，和船东套房地毯上的一样。', 'A pair of SPA slippers with crushed rose petals stuck to the soles — the same as on the owner\'s carpet.') },
    { id: 'psleeve', e: '💳', n: T('事务长的房卡套', 'The purser\'s card sleeve'), d: T('印着「事务长办公室」的空卡套，里面的万能房卡不见了。', 'An empty card sleeve stamped "Purser\'s Office". The master key card is gone.') },
    { id: 'pbadge', e: '📛', n: T('姐姐的护士胸牌', 'Her sister\'s nurse badge'), d: T('晨星号的护士胸牌，背面贴着这次的航线时刻表，20:52「漩涡海峡」被红笔圈了出来，旁边用小字抄着航行规程：「过海峡时切换备用电源，熄灯约 90 秒」。', 'A Morning Star nurse\'s badge; on the back, this voyage\'s timetable, with 20:52 "Whirlpool Strait" circled in red and a line copied from the ship\'s regulations beside it: "Backup power switch-over in the strait — lights out c. 90 s."') },
  ] },
  musician: { ...SEARCH5, suite: 'suite_carlos', items: [
    { id: 'csetlist', e: '🎼', n: T('写着时间的歌单', 'A timed set list'), d: T('手写歌单，每首歌旁边都标着分钟数，20:40 到 21:00 那一段被框了起来，旁边写着「不能停」。', 'A handwritten set list, minutes marked by every song; 20:40 to 21:00 is boxed, with "DON\'T STOP" beside it.') },
    { id: 'cnote', e: '✉️', n: T('阿哲塞来的纸条', 'Zhe\'s note'), d: T('一张小纸条：「20:40 开始。别停，别看吧台。」', 'A scrap of paper: "Start at 20:40. Don\'t stop. Don\'t look at the bar."') },
    { id: 'cinvite', e: '💌', n: T('没寄出的婚礼请柬', 'An unsent wedding invitation'), d: T('新娘玛丽亚，婚礼定在晨星号到港那天。', 'The bride: Maria. The wedding: the day the Morning Star was due in port.') },
  ] },
  elder: { ...SEARCH5, suite: 'suite_hamid', items: [
    { id: 'hrejects', e: '🎞️', n: T('同一卷底片的废片', 'Rejects from the same roll'), d: T('几张试拍：穿睡袍的人转过了头——看得出是阿哲。', 'A few test shots: the man in the dressing gown has turned his head — it is Zhe.') },
    { id: 'hstamp', e: '🔢', n: T('印时间用的铜字', 'Brass date-stamp figures'), d: T('「2」「1」「1」「0」四个铜字，还沾着橙色的印油。', 'Four brass figures — 2, 1, 1, 0 — still wet with orange ink.') },
    { id: 'horiginal', e: '🖼️', n: T('二十年前那张照片的原件', 'The original photo from twenty years ago'), d: T('被锁死的 3 号救生艇，帆布下露出一角丝绒盒——就是当年被判「伪造」的那张。', 'Lifeboat 3, chained shut, a velvet box showing under the canvas — the photo the court called a fake.') },
  ] },
  captain: { ch: 6, at: [5, '07:30'], suite: 'cabin_captain',
    who: T('马可说风暴夜在剧院楼梯碰见过穿制服的人。艾拉代表船公司坚持：船长室也不能例外。大副会来搜查。', 'Marco says he passed a man in uniform on the theatre stairs that night. Ella, speaking for the company, insists the captain\'s cabin is no exception. The first officer will search it.'),
    items: [
      { id: 'ecoat', e: '🧥', n: T('湿透的制服外套', 'A soaked uniform jacket'), d: T('还没干透的制服外套，袖口蹭着包厢栏杆上的红漆——亚瑟的指甲缝里也是这种红漆。', 'A uniform jacket still damp, red paint from the box railing on the cuff — the same paint as under Arthur\'s nails.') },
      { id: 'enote', e: '📃', n: T('亚瑟塞进门缝的字条', 'Arthur\'s note under the door'), d: T('「要么出庭作证，要么一靠岸，手稿就交给警方。」', '"Testify, or the moment we dock, the manuscript goes to the police."') },
      { id: 'etestimony', e: '📜', n: T('听证会证词的副本', 'A copy of the hearing testimony'), d: T('二十年前的证词副本，有你的签名，旁边是维克多的批注：「照这个说。」', 'Your testimony from twenty years ago, signed, with Victor\'s note in the margin: "Say this."') },
    ] },
};
