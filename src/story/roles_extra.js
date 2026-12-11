// Four more passengers you can play: Marco the chef and Ella the fiancée (innocent of murder —
// they investigate), Priya and Hamid (two of the five who killed Victor — their goal is to hide).
// Merged into PROFESSIONS / DIARY / MEMORY / EPILOGUE (data.js) and ROLE_DIALOGUE (dialogue.js).
// Text is written in both languages here; B(zh, en) picks the one in use.
import { EN } from '../i18n.js';

const B = (zh, en) => (EN ? en : zh);
const N = (zh, en) => ({ k: 'n', t: B(zh, en) });
const X = (zh, en) => ({ k: 'x', t: B(zh, en) });
const C = (...opts) => ({ k: 'c', opts });
const O = (zh, en, then = [], fx = {}) => ({ t: B(zh, en), then, ...fx });

// ---------- the roles ----------
export const PROFESSIONS_X = {
  chef: {
    name: B('主厨 · 马可', 'Head chef · Marco'), npc: 'npc_chef', role: 'suspect', roleName: B('最可疑的清白人', 'The innocent everyone suspects'),
    pitch: B('梦幻号的主厨，嗓门大、脾气急。今晚六百份晚餐都出自你手——包括船东的那份夜宵。你口袋里有一封还没拆开的信。', 'Head chef of the Dream Star — loud and quick-tempered. Six hundred dinners leave your galley tonight, the owner\'s late supper among them. There is an unopened letter in your pocket.'),
    reveal: [B('你终于拆开了那封信：船东要在首航结束后解雇你。全船都会知道你有杀他的理由。', 'You finally open the letter: the owner was going to dismiss you when the voyage ended. Everyone will know you had a reason to kill him.'),
      B('可那份夜宵出厨房时是干净的，托盘也不是你端上去的。你没有杀人——你得在别人指认你之前，找出真正的凶手。', 'But the supper was clean when it left your galley, and you were not the one who carried the tray. You killed no one — and you must find the real killers before someone names you.')],
  },
  wine: {
    name: B('船东的未婚妻 · 艾拉', 'The owner\'s fiancée · Ella'), npc: 'npc_wine', role: 'thief', roleName: B('窃贼 · 但不是凶手', 'A thief — but not a killer'),
    pitch: B('维克多·格雷的未婚妻，金色卷发，手里永远有一杯桃红酒。你总是转着手上的订婚戒指——尤其是在说谎的时候。', 'Victor Grey\'s fiancée, golden curls, a glass of rosé always in hand. You keep turning your engagement ring — especially when you lie.'),
    reveal: [B('断电那九十秒，你用维克多告诉过你的密码打开了保险箱，拿走了「美人鱼之泪」。你欠了太多赌债。', 'In those ninety seconds of darkness you opened the safe with the code Victor once told you and took the Mermaid\'s Tear. You owe too much to the wrong people.'),
      B('可你进去的时候，他已经不动了。偷珍珠的是你，杀他的不是你——你得查出是谁。', 'But when you went in, he was already still. You took the pearl; you did not kill him — and you need to find out who did.')],
  },
  saree: {
    name: B('SPA 常客 · 普丽娅', 'SPA regular · Priya'), npc: 'npc_saree', role: 'accomplice', roleName: B('共犯（记忆封存）', 'Accomplice (memories sealed)'),
    pitch: B('孟买来的芳疗师，酒红金边纱丽，手腕上一只旧金镯。你说话轻声细语，可最近总梦见冰冷的海水。', 'An aromatherapist from Mumbai in a wine-red, gold-bordered sari, an old gold bangle on her wrist. You speak softly, yet lately you keep dreaming of cold sea water.'),
    reveal: [B('你想起来了。精油包里那张万能房卡，是你从事务长那里偷来的。', 'You remember now. The master key card in your oil bag — you stole it from the purser.'),
      B('断电前，你用它打开了船东套房的门，脚上还沾着 SPA 的玫瑰花瓣。你的姐姐死在晨星号上，把最后一件救生衣让给了别人。', 'Before the lights went out you opened the owner\'s suite with it, rose petals from the SPA still on your feet. Your sister died on the Morning Star, after giving the last life jacket to someone else.')],
  },
  elder: {
    name: B('摄影爱好者 · 哈米德', 'Photographer · Hamid'), npc: 'npc_elder', role: 'accomplice', roleName: B('共犯（记忆封存）', 'Accomplice (memories sealed)'),
    pitch: B('迪拜来的退休新闻摄影师，拄着手杖，胸前挂着一台老相机。孩子们都爱听你讲故事——可你最近总想不起昨晚拍过什么。', 'A retired news photographer from Dubai, leaning on a cane, an old camera on his chest. The children love your stories — but lately you can\'t remember what you photographed the night before.'),
    reveal: [B('你想起来了。那张「21:10 船东站在窗前」的照片，是你和阿哲一起摆拍的——穿睡袍的是他，手表戴反了。', 'You remember now. The photo of "the owner at his window at 21:10" was staged by you and Zhe — he wore the dressing gown, with the watch on the wrong wrist.'),
      B('二十年前，你拍下了救生艇被锁死的照片，法庭说那是伪造的。这一次，你亲手伪造了一张。', 'Twenty years ago you photographed the lifeboats chained shut, and the court called it a fake. This time you faked one yourself.')],
  },
};
// your initial on the plan in the message bottle (chapter 6)
export const BOTTLE_INITIAL = { bartender: 'Z', saree: 'P', musician: 'C', piper: 'I', elder: 'H' };
// clues you simply know when you play this person (chapter → ids); you can't talk to yourself
export const AUTO_CLUES = { chef: { 5: ['cocoa'] }, wine: { 4: ['pearl'] } };

export const DIARY_X = {
  chef: {
    1: B('六百份晚餐，一份不差。船东的夜宵八点半出锅——他连句谢谢都不会说。', 'Six hundred dinners, not one wrong. The owner\'s supper goes out at half past eight — he won\'t even say thank you.'),
    3: B('他死了。所有人都在看我：夜宵是我做的。可托盘根本不是我端上去的。', 'He\'s dead. Everyone is looking at me: I made the supper. But I never carried that tray.'),
    5: B('楼梯口那个人……是船长。我该不该说出来？', 'The man on the stairs… was the captain. Should I say so?'),
  },
  wine: {
    1: B('维克多说首航结束就办婚礼。他以为我爱的是他。', 'Victor says we marry when the voyage ends. He thinks it\'s him I love.'),
    3: B('珍珠在我的手包里，他死在浴缸边。我什么都不能说。', 'The pearl is in my handbag; he is dead by the bath. I can\'t say a word.'),
    5: B('我不是好人，可我也不是凶手。我要知道是谁。', 'I\'m not a good person, but I\'m not a killer. I need to know who it was.'),
  },
  saree: {
    1: B('温泉 41 度，一度不差。我为什么会数得这么清楚？', 'The spring is at 41 degrees, exactly. Why do I count so carefully?'),
    3: B('我的脚底有玫瑰花瓣的印子，可我整晚都在泡温泉。是吗？', 'There are rose-petal marks on my soles, yet I was in the hot spring all night. Wasn\'t I?'),
    5: B('我想起来了。姐姐，这一次我没有让给任何人。', 'I remember. Sister, this time I gave way to no one.'),
  },
  elder: {
    1: B('孩子们问我美人鱼礁湾有没有幽灵船。我说有，它叫晨星号。', 'The children asked whether there\'s a ghost ship in Mermaid Reef Bay. I said yes — it\'s called the Morning Star.'),
    3: B('相机里有一张我不记得拍过的照片。21:10，套房窗前。', 'There\'s a photo in my camera I don\'t remember taking. 21:10, the suite window.'),
    5: B('我想起来了。二十年前他们说我造假，这一次，我真的造了一次假。', 'I remember. Twenty years ago they said I faked a photograph. This time I really did.'),
  },
};
export const MEMORY_X = {
  saree: { 3: B('……房卡很凉，门锁「咔」地一声开了……', '…the key card is cold; the lock clicks open…'), 4: B('……玫瑰花瓣粘在脚底，一路落到地毯上……', '…rose petals stick to your soles and fall all the way across the carpet…') },
  elder: { 3: B('……快门声很轻，窗前那个人把手表戴在右手……', '…the shutter is quiet; the man at the window wears his watch on the right…'), 4: B('……底片上的时间，是你亲手写的……', '…the time on the negative is in your own hand…') },
};
export const EPILOGUE_X = {
  chef: { law: B('你回到厨房，给晚归的船员们煮了一锅热汤。解雇信被你扔进了灶膛。', 'You went back to the galley and made a pot of hot soup for the crew coming off watch. The dismissal letter went into the stove.'),
    poirot: B('你什么都没多说，只是在那五个人的餐盘里，各多放了一块甜点。', 'You said nothing more — only put an extra dessert on each of those five plates.'),
    fail: B('第二天，有人在你的灶台边找到了一瓶安眠药。不是你的，可没人信。', 'The next day someone found a bottle of sleeping pills by your stove. It wasn\'t yours, but no one believed you.') },
  wine: { law: B('你把珍珠交了出来。赌债还在，可你第一次觉得自己干干净净。', 'You handed the pearl over. The debts are still there, but for the first time you feel clean.'),
    poirot: B('你把珍珠留在了泳池边，五个人里，有一个人捡起了它。', 'You left the pearl by the pool. One of the five picked it up.'),
    fail: B('靠岸那天，你的手包被翻了出来。偷珍珠的人，成了所有人眼里的凶手。', 'The day you came ashore, your handbag was searched. The woman who stole the pearl became, to everyone, the killer.') },
  saree: { law: B('你把万能房卡放在桌上：「我姐姐叫阿莎。请把她的名字也刻上去。」', 'You laid the master key on the table: "My sister\'s name was Asha. Please carve hers too."'),
    poirot: B('你回到 SPA，往温泉里撒下最后一把玫瑰。', 'You went back to the SPA and scattered the last handful of roses on the water.'),
    fail: B('你在温泉边坐到天亮，水一点一点凉了下去。', 'You sat by the spring until dawn while the water slowly went cold.') },
  elder: { law: B('你把那卷底片交给了法庭——这一次，是真的。', 'You gave the roll of film to the court — and this time it was real.'),
    poirot: B('你替那五个人拍了一张合影，然后把相机送给了阿玛。', 'You took a photograph of the five of you, then gave your camera to Ama.'),
    fail: B('你对着冰川按下最后一次快门，镜头里什么都没有。', 'You pressed the shutter one last time at the glacier. There was nothing in the frame.') },
};

// ---------- conversations as they go for these roles (same format as dialogue_roles.js) ----------
const kid = (zh, en, aZh, aEn, bZh, bEn, cZh, cEn) => [N(zh, en), C(O(aZh, aEn, [N(bZh, bEn)], { trust: 1 }), O(cZh, cEn, [N(B('嗯！', 'Mm-hm!'), B('嗯！', 'Mm-hm!'))]))];
export const ROLE_DIALOGUE_X = {
  // ======================= you are Marco, the chef =======================
  chef: {
    npc_captain: {
      1: [N('马可，今晚的晚宴辛苦了。船东的夜宵，记得八点半准时送。', 'Marco, thank you for tonight\'s dinner. Remember — the owner\'s supper goes up at half past eight sharp.'),
        C(O('放心，船长，一分钟都不会差。', 'Don\'t worry, Captain — not a minute late.', [N('我信你。这艘船上，准时的人不多。', 'I believe you. There aren\'t many punctual people aboard.')], { trust: 1 }),
          O('船东最近对厨房意见很大。', 'The owner has been very unhappy with the galley lately.', [N('……他对谁都有意见。做好你的事。', '…He\'s unhappy with everyone. Do your job.'), X('他转身看向窗外的海。', 'He turns to look out at the sea.')]))],
      3: [N('马可，夜宵是你做的，对吧？大家都在问。', 'Marco, you made the supper, didn\'t you? Everyone is asking.'),
        C(O('做是我做的，可托盘不是我端上去的。', 'I made it, yes — but I didn\'t carry the tray up.', [N('那是谁？', 'Then who did?'), X('你想起登记簿上的那个名字，没有说出口。', 'You think of the name in the delivery log and keep it to yourself.')]),
          O('汤是干净的，留样柜里有样品。', 'The soup was clean — there\'s a sample in the cabinet.', [N('好。我会让人去验。', 'Good. I\'ll have it tested.')], { trust: 1 }))],
      5: [N('……你昨晚给亚瑟送了可可？', '…You took Arthur some cocoa last night?'),
        C(O('下楼的时候，我在楼梯口碰见了您。', 'On my way down, I passed you on the stairs.', [N('（他的手停在帽檐上）我在巡视。', '(His hand stops at the brim of his cap.) I was on patrol.'), X('他没有看你。', 'He doesn\'t look at you.')]),
          O('是，他喝完还夸我。', 'Yes — he drank it and said it was good.', [N('……那就好。', '…Good.')]))],
    },
    npc_bartender: {
      1: [N('马可！今晚的牛排太棒了，客人们都往酒廊跑，说要再来一杯。', 'Marco! Tonight\'s steak was superb — the guests keep coming to the lounge for another round.'),
        C(O('那就给他们调点好的。', 'Then mix them something good.', [N('一杯「深海星光」，算我的。', 'A Deep-Sea Star — on me.')], { trust: 1 }), O('船东的红酒你准备好了吗？', 'Is the owner\'s red wine ready?', [N('……准备好了。八点四十，我顺路带过去。', '…It\'s ready. Twenty to nine — I\'ll take it on my way.'), X('他擦杯子的手慢了一拍。', 'His hands slow on the glass for a beat.')]))],
      4: [N('马可……那晚的托盘，谢谢你没跟别人说。', 'Marco… thank you for not telling anyone about the tray that night.'),
        C(O('阿哲，托盘是你端走的。你到底在里面待了多久？', 'Zhe, you took the tray. How long were you in there?', [N('……放下就走了。前后不到两分钟。', '…I set it down and left. Less than two minutes.'), X('他把左手藏到了吧台下面。', 'He hides his left hand under the bar.')]),
          O('我不会说的。', 'I won\'t tell.', [N('谢谢。', 'Thank you.')], { trust: 1 }))],
    },
    npc_saree: { 1: [N('主厨先生，SPA 的客人都说您的柠檬水是全船最好的。', 'Chef, the SPA guests say your lemonade is the best on the ship.'), C(O('那是西西里的柠檬。', 'Sicilian lemons.', [N('难怪。有阳光的味道。', 'No wonder. It tastes of sunshine.')], { trust: 1 }), O('您不常来餐厅吃饭。', 'You don\'t often come to the restaurant.', [N('我吃得很少。……人多的地方，我不太习惯。', 'I eat very little. …I\'m not used to crowds.')]))] },
    npc_mariachi: { 1: [N('¡Chef! 今晚的海鲜饭，我吃了三盘！', '¡Chef! I had three plates of tonight\'s paella!'), C(O('明天给你留一锅。', 'I\'ll save you a whole pan tomorrow.', [N('¡Gracias! 那我给你唱一首那不勒斯的歌。', '¡Gracias! Then I\'ll sing you a song from Naples.')], { trust: 1 }), O('今晚要唱到几点？', 'How late are you playing tonight?', [N('唱到所有人都睡着——或者唱到我手指流血。', 'Until everyone\'s asleep — or until my fingers bleed.'), X('他笑着，下意识按住了披巾。', 'He laughs and, without thinking, presses a hand to his scarf.')]))] },
    npc_piper: { 1: [N('主厨。九点整开演，我九点前要吃完。', 'Chef. The show is at nine sharp; I need to have eaten before nine.'), C(O('给你留个靠窗的位子。', 'I\'ll keep you a table by the window.', [N('……不要靠窗。看不见海最好。', '…Not by the window. Better if I can\'t see the sea.')]), O('你从来不迟到？', 'You\'re never late?', [N('从来不。', 'Never.')], { trust: 1 }))] },
    npc_elder: { 1: [N('马可，你的椰枣蛋糕甜得刚刚好，就像我在迪拜吃的一样。', 'Marco, your date cake is sweet in just the right way — like the ones I ate in Dubai.'), C(O('那是我为您特意做的。', 'I made it for you specially.', [N('哈哈，那我得给你拍张照。站好！', 'Ha! Then I must take your picture. Stand still!'), X('快门声响起。', 'The shutter clicks.')], { trust: 1 }), O('您的相机好老了。', 'Your camera is very old.', [N('老相机不会说谎。……至少，以前不会。', 'An old camera doesn\'t lie. …At least, it didn\'t used to.')]))] },
    npc_wine: { 1: [N('主厨！今晚的甜点太美了，维克多居然一口都没吃。', 'Chef! Tonight\'s dessert was beautiful, and Victor didn\'t eat a bite.'), C(O('船东先生不舒服吗？', 'Is the owner unwell?', [N('他说要在套房里等夜宵。……他总是让人等。', 'He said he\'d wait for his supper in the suite. …He always keeps people waiting.')]), O('再给您来一份？', 'Shall I bring you another?', [N('两份！反正是他买单。', 'Two! He\'s paying anyway.')], { trust: 1 }))] },
    npc_business: { 1: [N('主厨，我在写一本游记。能问问您这艘船的厨房是怎么运作的吗？', 'Chef, I\'m writing a travel book. May I ask how a ship\'s galley like this runs?'), C(O('欢迎来厨房看看。', 'Come and see the galley any time.', [N('太好了。顺便问一句，船东的夜宵也是您负责？', 'Excellent. By the way — the owner\'s supper is your job too?'), X('他在本子上记了一笔。', 'He makes a note.')], { trust: 1 }), O('厨房不对外开放。', 'The galley is staff only.', [N('当然，当然。', 'Of course, of course.')]))] },
    npc_africa: { 1: kid('主厨叔叔！你的帽子为什么这么高？', 'Mr Chef! Why is your hat so tall?', '因为里面藏着秘密菜谱。', 'Because there are secret recipes hidden inside.', '哇！我能看看吗？', 'Wow! Can I see?', '因为我是主厨。', 'Because I\'m the head chef.') },
    npc_qipao: { 1: kid('叔叔，我画了你的蛋糕，你看。', 'Mister, I drew your cake — look.', '画得比我做的还好看。', 'It\'s prettier than the real one.', '嘿嘿。我还画了美人鱼。', 'Hee hee. I drew a mermaid too.', '谢谢你，小满。', 'Thank you, Xiaoman.') },
    npc_kimono: { 1: kid('主厨叔叔，看完风笛表演还有团子吗？', 'Mr Chef, will there be dango after the bagpipe show?', '给你留三串。', 'I\'ll save you three sticks.', '要粉色的！', 'Pink ones!', '小孩子少吃甜的。', 'Not too many sweets for little ones.') },
    npc_egypt: { 1: kid('叔叔，厨房晚上有人吗？我睡不着的时候想去偷吃。', 'Mister, is anyone in the galley at night? When I can\'t sleep I want to sneak a snack.', '来找我，给你热杯牛奶。', 'Come and find me — I\'ll warm you some milk.', '真的？你最好了！', 'Really? You\'re the best!', '晚上别乱跑。', 'Don\'t wander about at night.') },
  },
  // ======================= you are Ella, the fiancée =======================
  wine: {
    npc_captain: {
      1: [N('格雷夫人——抱歉，还是该叫您艾拉小姐。船东先生今晚不太舒服，不来晚宴了。', 'Mrs Grey — forgive me, Miss Ella, still. The owner is unwell tonight and won\'t come to dinner.'),
        C(O('他总是这样，我习惯了。', 'He\'s always like this. I\'m used to it.', [N('……有什么需要，尽管吩咐船员。', '…If you need anything, just ask the crew.')]),
          O('船长，美人鱼礁湾真的那么美吗？', 'Captain, is Mermaid Reef Bay really so beautiful?', [N('美。也很危险。', 'Beautiful. And dangerous.'), X('他看向窗外，不再说话。', 'He looks out of the window and says no more.')], { trust: 1 }))],
      3: [N('艾拉小姐……请节哀。在靠岸之前，我会查清楚。', 'Miss Ella… I am so sorry. Before we reach port, I will find out what happened.'),
        C(O('谢谢您，船长。', 'Thank you, Captain.', [N('您断电的时候在哪里？……抱歉，每个人我都要问。', 'Where were you when the lights went out? …Forgive me, I must ask everyone.'), X('你转了转手上的戒指。', 'You turn the ring on your finger.')]),
          O('您断电的时候又在哪里？', 'And where were you when the lights went out?', [N('驾驶台。副手可以作证。', 'On the bridge. My first officer can confirm it.')]))],
    },
    npc_bartender: {
      1: [N('艾拉小姐，老样子？一杯桃红酒。', 'Miss Ella, the usual? A glass of rosé.'),
        C(O('今晚来两杯。', 'Two tonight.', [N('好。……船东先生的红酒，待会儿我也会送上去。', 'Of course. …I\'ll take the owner\'s red up later, too.')], { trust: 1 }), O('维克多今晚又不下来。', 'Victor isn\'t coming down again tonight.', [N('他让我八点四十把红酒送过去。', 'He asked me to bring his red wine up at twenty to nine.'), X('他擦杯子的动作停了一下。', 'His hands pause on the glass.')]))],
      3: [N('艾拉小姐……我很抱歉。', 'Miss Ella… I\'m so sorry.'),
        C(O('你那晚送红酒上去的时候，他还好吗？', 'When you took the wine up that night, was he all right?', [N('……我放下就走了，没看见他。', '…I set it down and left. I didn\'t see him.'), X('他的左手一直藏在吧台下面。', 'His left hand stays hidden under the bar.')]),
          O('再给我一杯。', 'Another glass.', [N('好。这杯算我的。', 'Of course. This one\'s on me.')], { trust: 1 }))],
    },
    npc_business: {
      1: [N('格雷先生的未婚妻？幸会。我在写游记，听说船东先生收藏了一颗很有名的珍珠？', 'Mr Grey\'s fiancée? A pleasure. I\'m writing a travel book — I hear the owner keeps a famous pearl?'),
        C(O('「美人鱼之泪」。他从不让人碰。', 'The Mermaid\'s Tear. He never lets anyone touch it.', [N('有意思。（他在本子上记了一笔）', 'Interesting. (He makes a note.)')]), O('您对珠宝也有兴趣？', 'You\'re interested in jewellery too?', [N('我对一切值钱的东西都有兴趣。尤其是它们的来历。', 'I\'m interested in anything valuable. Especially where it came from.')], { trust: 1 }))],
      3: [N('艾拉小姐，节哀。……保险箱空了，您知道吗？', 'Miss Ella, my condolences. …The safe is empty — did you know?'),
        C(O('我怎么会知道？', 'How would I know?', [N('（他盯着你转戒指的手）只是随口一问。', '(He watches your hand turning the ring.) Just asking.')]), O('也许是凶手拿走的。', 'Perhaps the killer took it.', [N('也许。也许不是同一个人。', 'Perhaps. Perhaps not the same person.')]))],
    },
    npc_chef: { 1: [N('艾拉小姐！今晚的甜点合口味吗？', 'Miss Ella! Did you enjoy tonight\'s dessert?'), C(O('太好吃了，我要了两份。', 'Delicious — I had two.', [N('哈！总算有人懂我的手艺。', 'Ha! At last, someone who appreciates my cooking.')], { trust: 1 }), O('维克多说你的菜太寒酸。', 'Victor says your menu is shabby.', [N('……他是这么说的？', '…Is that what he says?'), X('他攥紧了围裙。', 'He grips his apron.')]))] },
    npc_saree: { 1: [N('艾拉小姐，要不要来 SPA 放松一下？您看起来很累。', 'Miss Ella, would you like to relax in the SPA? You look tired.'), C(O('好啊，明天去。', 'Lovely — tomorrow.', [N('我给您留一池玫瑰。', 'I\'ll keep a rose bath for you.')], { trust: 1 }), O('我不累，我只是无聊。', 'I\'m not tired, just bored.', [N('无聊的人，才会一直转戒指。', 'Only bored people keep turning their rings.')]))] },
    npc_mariachi: { 1: [N('¡Señorita! 今晚想听什么？为您和船东先生唱一首。', '¡Señorita! What would you like tonight? A song for you and the owner.'), C(O('唱首热闹的。', 'Something lively.', [X('他弹起一首轻快的情歌，你跟着节拍转了个圈。', 'He strikes up a bright love song and you twirl to the beat.')], { trust: 1 }), O('唱首慢的吧。', 'Something slow.', [N('这首……我总是弹不完。', 'This one… I can never finish it.'), X('他弹到一半停了下来。', 'He stops halfway through.')]))] },
    npc_piper: { 1: [N('……格雷夫人。', '…Mrs Grey.'), C(O('还没结婚呢。', 'Not married yet.', [N('抱歉。', 'Apologies.')]), O('来看你的演出。', 'I\'ll come to your show.', [N('九点整。别迟到。', 'Nine sharp. Don\'t be late.')], { trust: 1 }))] },
    npc_elder: { 1: [N('艾拉小姐，让老头子给你拍一张吧。首航夜，又是新娘子。', 'Miss Ella, let an old man take your picture. A maiden voyage, and a bride-to-be.'), C(O('拍好看一点！', 'Make me look good!', [X('快门声响起。', 'The shutter clicks.'), N('镜头是不会说谎的——你笑得很好看。', 'The lens never lies — that\'s a lovely smile.')], { trust: 1 }), O('维克多不喜欢我拍照。', 'Victor doesn\'t like me being photographed.', [N('那这张，我们不告诉他。', 'Then this one, we won\'t tell him about.')]))] },
    npc_africa: { 1: kid('姐姐，你的戒指好亮！是真的钻石吗？', 'Miss, your ring is so shiny! Is it a real diamond?', '是真的，送你看一眼。', 'It\'s real — have a look.', '哇……比海还亮！', 'Wow… brighter than the sea!', '小孩子别乱摸。', 'Don\'t touch, little one.') },
    npc_qipao: { 1: kid('姐姐，我能画你吗？你像公主。', 'Miss, can I draw you? You look like a princess.', '画吧，画漂亮点。', 'Go on — make me pretty.', '嗯！我画你戴着皇冠。', 'Mm! I\'ll draw you in a crown.', '下次吧。', 'Another time.') },
    npc_kimono: { 1: kid('姐姐，你也去看风笛表演吗？', 'Miss, are you going to the bagpipe show too?', '去，跟你坐一起。', 'Yes — I\'ll sit with you.', '太好了！', 'Hooray!', '看情况。', 'Maybe.') },
    npc_egypt: { 1: kid('姐姐，你听过美人鱼的眼泪会变成珍珠吗？', 'Miss, did you know a mermaid\'s tears turn into pearls?', '听过，我还见过一颗。', 'I have — I\'ve even seen one.', '真的？在哪里？', 'Really? Where?', '那只是故事。', 'That\'s just a story.') },
  },
  // ======================= you are Priya =======================
  saree: {
    npc_bartender: {
      1: [N('普丽娅，今晚还是热柠檬水？', 'Priya — hot lemonade again tonight?'),
        C(O('加一片姜。', 'With a slice of ginger.', [N('好。（他压低声音）……今晚一切照旧。', 'Of course. (He lowers his voice.) …Everything as planned tonight.'), X('你不知道他说的「照旧」是什么意思，可你的心跳快了一拍。', 'You don\'t know what "as planned" means, yet your heart skips.')], { trust: 1 }),
          O('你今晚好像很紧张。', 'You seem tense tonight.', [N('首航嘛。大家都紧张。', 'Maiden voyage. Everyone\'s tense.')]))],
      3: [N('……你还好吗？', '…Are you all right?'),
        C(O('我的脚底有玫瑰花瓣的印子。', 'There are rose-petal marks on my soles.', [N('（他擦杯子的手停住了）SPA 到处都是花瓣。', '(His hands stop on the glass.) There are petals all over the SPA.'), X('他没有再看你。', 'He doesn\'t look at you again.')]),
          O('来杯热的。', 'Something warm.', [N('好。', 'Of course.')], { trust: 1 }))],
    },
    npc_captain: { 1: [N('普丽娅女士，SPA 的水温还满意吗？', 'Ms Priya, are you happy with the water in the SPA?'), C(O('41 度，一度不差。', '41 degrees — exactly.', [N('您比我们的轮机长还仔细。', 'You\'re more careful than our chief engineer.')], { trust: 1 }), O('您的船上，有过很多护士吧？', 'There must have been many nurses on your ships?', [N('……很多年前，有过。', '…Many years ago, yes.'), X('他避开了你手腕上的金镯。', 'His eyes avoid the bangle on your wrist.')]))] },
    npc_mariachi: { 1: [N('¡Hola, Priya! 今晚来听我唱歌吗？', '¡Hola, Priya! Coming to hear me sing tonight?'), C(O('唱那首慢的。', 'Sing the slow one.', [N('……那首，我们都会记得的。', '…That one, we\'ll all remember.'), X('他的笑容停了一瞬。', 'His smile falters for a moment.')], { trust: 1 }), O('我要早点睡。', 'I\'m turning in early.', [N('那就做个好梦。', 'Then sweet dreams.')]))] },
    npc_piper: { 1: [N('普丽娅。', 'Priya.'), C(O('你看起来没睡好。', 'You look as if you haven\'t slept.', [N('……水声太大了。', '…The water\'s too loud.')], { trust: 1 }), O('九点见。', 'See you at nine.', [N('九点整。', 'Nine sharp.')]))] },
    npc_elder: { 1: [N('普丽娅，你比照片上还瘦了。', 'Priya, you\'re thinner than in the photograph.'), C(O('什么照片？', 'What photograph?', [N('……老头子记错了。来，给你拍一张新的。', '…An old man misremembering. Come, let me take a new one.'), X('他举起相机的手有点抖。', 'His hands shake a little as he raises the camera.')]), O('您也瘦了。', 'So are you.', [N('二十年了，谁不瘦呢。', 'Twenty years — who wouldn\'t be?')], { trust: 1 }))] },
    npc_wine: { 1: [N('普丽娅！明天给我留一池玫瑰浴，好吗？', 'Priya! Save me a rose bath tomorrow, will you?'), C(O('给您留最好的那池。', 'The best pool, just for you.', [N('你最好了！维克多从来不陪我去。', 'You\'re a darling! Victor never comes with me.')], { trust: 1 }), O('船东先生不喜欢 SPA？', 'The owner doesn\'t like the SPA?', [N('他只喜欢他的保险箱。', 'He only likes his safe.')]))] },
    npc_chef: { 1: [N('普丽娅女士，您的热柠檬水，加姜，对吧？', 'Ms Priya — hot lemonade with ginger, yes?'), C(O('您记得真清楚。', 'You remember everything.', [N('客人的口味，我从不忘。', 'I never forget a guest\'s taste.')], { trust: 1 }), O('船东的夜宵也是您做？', 'Do you make the owner\'s supper too?', [N('海鲜浓汤，八点半出锅。他嫌这嫌那的。', 'Seafood chowder, out at half past eight. He complains about everything.')]))] },
    npc_business: { 1: [N('普丽娅女士？我在写游记。听说您姐姐以前也在船上工作？', 'Ms Priya? I\'m writing a travel book. I hear your sister once worked on ships too?'), C(O('您从哪里听说的？', 'Where did you hear that?', [N('（他合上笔记本）记者的习惯，抱歉。', '(He closes his notebook.) A reporter\'s habit — forgive me.')]), O('她是护士。', 'She was a nurse.', [N('哪艘船？', 'Which ship?'), C(O('晨星号。', 'The Morning Star.', [N('……晨星号。（他在笔记本上写了一笔）谢谢您。', '…The Morning Star. (He jots something down.) Thank you.')], { trust: 1 }), O('（不回答）', '(Say nothing)', [X('你没有回答。他也没有再问。', 'You don\'t answer. He doesn\'t ask again.')]))]))] },
    npc_africa: { 1: kid('普丽娅阿姨，你身上好香！', 'Auntie Priya, you smell lovely!', '是檀香，给你一点。', 'It\'s sandalwood — have a little.', '哇，我也香香的了！', 'Wow, now I smell lovely too!', '小孩子别乱跑。', 'Don\'t run about, little one.') },
    npc_qipao: { 1: kid('阿姨，你的金镯子好漂亮，我想画下来。', 'Auntie, your gold bangle is so pretty. I want to draw it.', '画吧，这是我姐姐的。', 'Go on — it was my sister\'s.', '那我画两个人。', 'Then I\'ll draw two people.', '下次吧。', 'Another time.') },
    npc_kimono: { 1: kid('阿姨，你也看风笛表演吗？', 'Auntie, are you watching the bagpipes too?', '看，伊恩吹得最好听。', 'Yes — Ian plays the best.', '嗯！我最喜欢他了。', 'Mm! He\'s my favourite.', '我要去泡温泉。', 'I\'m off to the hot spring.') },
    npc_egypt: { 1: kid('阿姨，温泉的水真的是冰川来的吗？', 'Auntie, does the spring water really come from a glacier?', '真的，很冷很冷的冰川。', 'Truly — a very, very cold glacier.', '那为什么是热的？', 'Then why is it hot?', '是宣传册写的。', 'That\'s what the brochure says.') },
  },
  // ======================= you are Hamid =======================
  elder: {
    npc_bartender: {
      1: [N('哈米德先生，椰枣配黑咖啡？', 'Mr Hamid — dates with black coffee?'),
        C(O('还是你懂我。', 'You know me well.', [N('（他俯身倒咖啡，声音很低）相机准备好了吗？', '(He leans in to pour, voice low.) Is the camera ready?'), X('你不知道他在问什么，可你的手摸到了胸前的相机。', 'You don\'t know what he means, yet your hand finds the camera on your chest.')], { trust: 1 }),
          O('今晚你很忙吧？', 'Busy night for you?', [N('首航夜，忙得脚不沾地。', 'Maiden voyage — run off my feet.')]))],
      3: [N('……那张照片，您洗出来了？', '…Have you developed that photo?'),
        C(O('21:10，套房窗前。', '21:10, at the suite window.', [N('（他擦杯子的手停住了）……拍得很好。', '(His hands stop on the glass.) …A fine shot.'), X('你看见他左手腕上的旧疤，戴着一块不属于他的表的压痕。', 'On his left wrist, beside the old scar, you see the mark of a watch that isn\'t his.')]),
          O('我记不清了。', 'I can\'t remember.', [N('那就别记了。', 'Then don\'t.')], { trust: 1 }))],
    },
    npc_africa: {
      1: [N('哈米德爷爷！再讲一个幽灵船的故事吧！', 'Grandpa Hamid! Tell another ghost-ship story!'),
        C(O('从前，有一艘船叫晨星号……', 'Once upon a time, there was a ship called the Morning Star…', [N('后来呢后来呢？', 'And then? And then?'), X('你讲到救生艇，忽然讲不下去了。', 'You reach the part about the lifeboats and can\'t go on.')], { trust: 1 }),
          O('今天爷爷累了。', 'Grandpa is tired today.', [N('那明天要讲两个！', 'Then two tomorrow!')]))],
      3: [N('爷爷……停电前我看见一个穿睡袍的叔叔跑过去，走得好快。', 'Grandpa… before the lights went out I saw a man in a dressing gown run past, really fast.'),
        C(O('也许是故事里的幽灵船长。', 'Perhaps it was the ghost captain from the story.', [N('真的吗？好吓人……', 'Really? That\'s scary…'), X('她抓紧了你的袖子。', 'She clutches your sleeve.')]), O('你看清他的脸了吗？', 'Did you see his face?', [N('没有……可他穿的是工作鞋，不是拖鞋。', 'No… but he was wearing work shoes, not slippers.')]))],
    },
    npc_captain: { 1: [N('哈米德先生，您又来拍礁湾了？', 'Mr Hamid, here to photograph the reef again?'), C(O('二十年前，我也在这里拍过。', 'Twenty years ago I photographed it here, too.', [N('……二十年前。', '…Twenty years ago.'), X('他的手按在了袖口的金纽扣上。', 'His hand goes to the gold button on his cuff.')]), O('船长，能给您拍一张吗？', 'Captain, may I take your picture?', [N('不必了。我不喜欢镜头。', 'No need. I don\'t care for cameras.')]))] },
    npc_saree: { 1: [N('哈米德先生，膝盖还疼吗？来 SPA 泡一泡吧。', 'Mr Hamid, are your knees still aching? Come and soak in the SPA.'), C(O('还是你心疼老头子。', 'You\'re kind to an old man.', [N('（她轻声说）我们都老了二十岁。', '(Softly.) We\'re all twenty years older.')], { trust: 1 }), O('我怕水。', 'I\'m afraid of water.', [N('……我也是。', '…So am I.')]))] },
    npc_mariachi: { 1: [N('¡Abuelo! 今晚给我拍张照吧，我要寄回家。', '¡Abuelo! Take my picture tonight — I\'ll send it home.'), C(O('站到灯下面。', 'Stand under the light.', [X('快门声响起。他笑得很灿烂，按着披巾的手却在发抖。', 'The shutter clicks. His smile is radiant, but the hand on his scarf is trembling.')], { trust: 1 }), O('寄给谁？', 'Who\'s it for?', [N('……给一个等我的人。', '…Someone who\'s waiting for me.')]))] },
    npc_piper: { 1: [N('哈米德先生。', 'Mr Hamid.'), C(O('伊恩，你长大了。', 'Ian, you\'ve grown up.', [N('……那年我十四岁。', '…I was fourteen.'), X('他转身去擦风笛，不再说话。', 'He turns away to polish his pipes and says nothing more.')], { trust: 1 }), O('九点整，我去看。', 'Nine sharp — I\'ll be there.', [N('准时。', 'Be on time.')]))] },
    npc_wine: { 1: [N('哈米德爷爷！给我和维克多拍张订婚照好不好？', 'Grandpa Hamid! Will you take an engagement photo of me and Victor?'), C(O('船东先生肯来吗？', 'Will the owner come?', [N('他？他只肯跟他的保险箱合影。', 'Him? He\'d only pose with his safe.')]), O('先给你拍一张。', 'Let me take one of you first.', [N('拍好看点！', 'Make me look good!')], { trust: 1 }))] },
    npc_chef: { 1: [N('哈米德先生，椰枣蛋糕，特意给您做的！', 'Mr Hamid — date cake, made just for you!'), C(O('马可，你是个好孩子。', 'Marco, you\'re a good lad.', [N('嘿，我都三十八了！', 'Hey, I\'m thirty-eight!')], { trust: 1 }), O('船东的夜宵也是你做？', 'Do you make the owner\'s supper too?', [N('海鲜浓汤。他说我的菜寒酸。', 'Seafood chowder. He says my cooking is shabby.')]))] },
    npc_business: { 1: [N('哈米德先生？久仰。二十年前那张救生艇的照片，是您拍的吧？', 'Mr Hamid? An honour. The lifeboat photo twenty years ago — that was yours, wasn\'t it?'), C(O('法庭说那是假的。', 'The court said it was fake.', [N('（他压低声音）我不这么认为。', '(Quietly.) I don\'t think so.')], { trust: 1 }), O('你认错人了。', 'You have the wrong man.', [N('也许吧。', 'Perhaps.'), X('他在本子上记了一笔。', 'He makes a note.')]))] },
    npc_qipao: { 1: kid('爷爷，我把你讲的美人鱼画下来了！', 'Grandpa, I drew the mermaid from your story!', '画得真好，爷爷给你拍下来。', 'Lovely — let me photograph it.', '嘿嘿，那我也是摄影家了。', 'Hee hee — now I\'m a photographer too.', '收好，别弄丢了。', 'Keep it safe.') },
    npc_kimono: { 1: kid('哈米德爷爷，九点的风笛表演，你坐我旁边好不好？', 'Grandpa Hamid, will you sit next to me at the nine o\'clock show?', '好，爷爷给你占位子。', 'Yes — I\'ll save you a seat.', '耶！', 'Yay!', '爷爷可能会迟到。', 'Grandpa might be late.') },
    npc_egypt: { 1: kid('爷爷，美人鱼礁湾真的有幽灵船吗？', 'Grandpa, is there really a ghost ship in Mermaid Reef Bay?', '有，它叫晨星号。', 'There is. It\'s called the Morning Star.', '我晚上要偷偷去看！', 'I\'m going to sneak out and see it tonight!', '那只是故事。', 'It\'s only a story.') },
  },
};
