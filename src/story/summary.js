// The end-of-case roll (结案总结): after the ending comic and the ending card, a credits-style
// page scrolls up by itself: your results, the character biography (人物小传) of the role you
// played — who they are, what drove them — their inner monologue, and the perfect run, chapter by
// chapter. The texts per role live here; game.js fills in what you actually did.
import { EN } from '../i18n.js';

const ZH = {
  tourist: {
    bio: ['二十年前，你的父亲是晨星号海难的调查员。他在报告里写下「救生艇的锁扣被人为锁死」，第二个月就被调离了岗位，那份报告从此再没被人提起。',
      '父亲去世前，把一叠泛黄的笔记交给了你。笔记最后一页写着四十七个名字。',
      '当一封署名「维克多·格雷」的首航邀请函送到你手里时，你在背面认出了父亲的字迹。你登上梦幻号，不为度假，只为替那四十七个人，把这艘船看清楚。'],
    mono: ['我以为我是来找一个凶手的。', '可这艘船上的每个人，都背着一艘沉船。有人复仇，有人赎罪，有人只是想活下去。', '父亲，我看清了。真相不只一个——但它们终于都浮出了水面。'],
  },
  bartender: {
    bio: ['阿哲，二十八岁，星光酒廊的调酒师。他记得每位客人的口味，擦杯子时总会哼一段竖琴曲。',
      '他是晨星号竖琴乐师的儿子。沉船那年他八岁，在码头等了一整夜，等来的只有一份「意外」的判决。后来他才知道，船东维克多为了骗保，把珍珠「美人鱼之泪」藏进 3 号救生艇，又下令把那艘艇锁死。',
      '十八岁那年，哈米德给他看了那张被法庭判为「伪造」的照片。之后十年，他一个个找回当年悼念会上的人：唯一的幸存者伊恩、失去未婚妻的卡洛斯、失去姐姐的普丽娅。梦幻号首航经过礁湾那天，正好是沉船二十周年，也是申请重审晨星号案前的最后一程——只要维克多死了，保险案就必须重开。复仇的计划是他一笔一笔写下的：拆下父亲竖琴的 G 弦，把药下进送上楼的红酒，穿上船东的睡袍站在窗前。'],
    mono: ['那根弦，是父亲教我弹的第一根弦。', '我以为拉紧它的时候，我会觉得解脱。可灯亮起来的那一刻，我只想起码头上那个等船的孩子。', '我替父亲讨回了公道吗？还是只是变成了另一个，让别人在码头上等一整夜的人？'],
  },
  captain: {
    bio: ['爱德华，五十二岁，梦幻号船长。二十年没出过一次事故，也从不在美人鱼礁湾停船。',
      '晨星号沉没时，他是船上的二副。听证会上，他照着船东的意思作了伪证：救生艇的释放装置「意外失灵」。这句谎话换来了他的前程，也换来了二十年的失眠。',
      '首航途中，保险调查员亚瑟查到了当年的伪证。维克多一死，替他压了二十年的旧案再也压不住，亚瑟逼他二选一：出庭作证，或者到港就把手稿交给警方。风暴夜，两人在剧院包厢里争执，船长把他推下了栏杆。他不知道的是，漂流瓶里的复仇计划，下一个名字就是他。'],
    mono: ['二十年来，我每天都把船开得一丝不苟，好像这样就能把那一晚的海抹平。', '亚瑟抓住我袖口的时候，我看见的不是他，是四十七张脸。', '我推下去的，是一个人，还是我最后一点不敢承认的良心？'],
  },
  musician: {
    bio: ['卡洛斯，四十三岁，来自墨西哥瓜达拉哈拉的驻唱乐手。热情、爱开玩笑，可每弹到同一首慢歌就会走神。',
      '他的未婚妻玛丽亚坐晨星号来和他结婚，婚礼原定在船到港的那一天。他在码头捧着花等了一夜，等来的是遇难名单。他把她的照片缝进了彩色披巾，二十年没有拆开过。上诉被驳回三次之后，阿哲来找他，他答应了。',
      '在复仇计划里，他的任务只有一个：断电前后一首接一首地弹，一刻都不停，让满座的客人听不见、也看不见，吧台后面少了一个人。'],
    mono: ['那一晚我弹得比任何时候都好。', '每一个音符都在替阿哲遮掩，每一首情歌都是写给玛丽亚的。', '如果她还在，她会原谅我吗？还是会像当年一样，按住我的手说：「卡洛斯，够了。」'],
  },
  chef: {
    bio: ['马可，三十八岁，来自那不勒斯的主厨。嗓门大、脾气急，嘴上抱怨个不停，却总给晚归的船员留一碗热汤。',
      '船东早就写好了解雇信：首航一结束，他和他「寒酸的菜单」都得下船。船东的夜宵出自他手，所有人都以为他有最充分的理由下毒。',
      '可那碗汤离开厨房时是干净的，托盘也不是他端上去的。风暴夜，他还在楼梯口和船长擦肩而过——他是整艘船上最可疑、也最清白的人。'],
    mono: ['我这辈子只会做一件事：让人吃饱。', '他们看我的眼神，好像我手里拿的不是汤勺，是刀。', '我不喜欢那个船东。可我从来没想过让任何人死在我做的菜旁边。'],
  },
  wine: {
    bio: ['艾拉，二十四岁，来自维也纳，船东维克多的未婚妻。活泼、爱炫耀、酒量惊人，说谎时会一直转手上的戒指。',
      '她欠下了一大笔赌债。那颗名叫「美人鱼之泪」的珍珠，是她唯一的出路。断电的九十秒里，她用维克多告诉过她的密码打开了保险箱。',
      '可她推开门的时候，维克多已经不动了。她是窃贼，不是凶手——而她必须在别人把两件事混为一谈之前，找出真正的凶手。'],
    mono: ['我拿走珍珠的时候，手一直在抖。', '他躺在那里，我却只想着自己能不能还清债。', '我不是好人。可至少这一次，我想做一件对的事：说出我看见的一切。'],
  },
  saree: {
    bio: ['普丽娅，三十四岁，来自孟买的芳疗师。说话轻声细语，从不发火，手腕上戴着一只旧金镯。',
      '那只金镯是姐姐的遗物。姐姐是晨星号上的护士，在最后一刻把救生衣让给了一个孩子，自己没能回来。那艘船上本来有足够的救生艇——只是被锁住了。',
      '在复仇计划里，她从事务长那里偷来万能房卡，断电前打开了船东套房的门。地毯上那几片玫瑰花瓣，是她从 SPA 带过去的。'],
    mono: ['姐姐把救生衣让给了别人。她这一生都在救人。', '而我，用她教我的那双手，打开了一扇通往死亡的门。', '金镯还是暖的。我不知道她会为我骄傲，还是会转过身去。'],
  },
  elder: {
    bio: ['哈米德，六十八岁，来自迪拜的退休新闻摄影师。慈祥幽默，最爱给孩子们讲故事，胸前永远挂着那台老相机。',
      '二十年前，他在码头拍下了救生艇被锁死的照片。法庭判定照片是伪造的，他的职业生涯也就此结束。是他把那张照片给十八岁的阿哲看的——五个人的复仇，就是从那天开始的。',
      '这一次，他和阿哲一起摆拍了一张「21:10 船东站在窗前」的照片——穿睡袍的是阿哲，手表戴反了。为了让真相被看见，他亲手伪造了一张谎言。'],
    mono: ['我拍了一辈子真相，没有人相信。', '这一次我拍了一张假照片，所有人都信了。', '按下快门的那一刻我才明白：我恨的从来不是那个法庭，是这个只肯相信谎言的世界。'],
  },
};

const EN_ = {
  tourist: {
    bio: ['Twenty years ago your father investigated the wreck of the Morning Star. He wrote that the lifeboat release had been locked on purpose; a month later he was transferred, and his report was never mentioned again.',
      'Before he died he gave you a stack of yellowed notes. The last page holds forty-seven names.',
      'When a maiden-voyage invitation signed "Victor Grey" reached you, you recognised your father\'s handwriting on the back. You came aboard the Dream Star not for a holiday but to see this ship clearly, for those forty-seven.'],
    mono: ['I thought I had come to find one killer.', 'But everyone on this ship carries a wreck of their own. Some want revenge, some want forgiveness, some only want to survive.', 'Father, I see it now. The truth was never just one thing — but at last all of it has come to the surface.'],
  },
  bartender: {
    bio: ['Zhe, 28, bartender of the Starlight Lounge. He remembers every guest\'s drink and hums a harp tune as he polishes the glasses.',
      'He is the son of the Morning Star\'s harpist. He was eight when she sank; he waited all night at the pier and was given only a verdict of "accident". Later he learned the owner, Victor, had hidden his insured pearl, the Mermaid\'s Tear, in lifeboat 3 to fake its loss, and ordered that boat locked so it would not be found.',
      'At eighteen Hamid showed him the photo the court had called a fake. Over the next ten years he found the people from that first memorial one by one: Ian, the only survivor; Carlos, who lost his fiancée; Priya, who lost her sister. The Dream Star\'s maiden voyage passes the reef on the twentieth anniversary of the wreck — the last voyage before the deadline to reopen the Morning Star case — and with Victor dead, the insurance case would have to be reopened. He wrote the plan line by line: the G string from his father\'s harp, the drug in the wine carried upstairs, the owner\'s dressing gown at the window.'],
    mono: ['That string was the first one my father taught me to play.', 'I thought pulling it tight would set me free. But when the lights came back, all I could think of was the boy on the pier, waiting for a ship.', 'Did I win my father justice? Or did I just become someone else who leaves a child waiting all night on a pier?'],
  },
  captain: {
    bio: ['Edward, 52, captain of the Dream Star. Twenty years without a single accident — and he never stops at Mermaid Cove.',
      'When the Morning Star sank he was her second mate. At the hearing he lied as the owner wanted: the lifeboat release had "failed by accident". The lie bought him his career, and twenty years of sleepless nights.',
      'On this voyage the insurance investigator Arthur uncovered the perjury. With Victor dead, the case he had kept buried for twenty years could not stay buried, and Arthur gave the captain a choice: testify, or the manuscript goes to the police when we dock. On the night of the storm they argued in the theatre box, and the captain pushed him over the rail. He did not know that the plan in the bottle had his name next.'],
    mono: ['For twenty years I have sailed with perfect care, as if that could smooth the sea of that one night.', 'When Arthur grabbed my cuff, it was not his face I saw. It was forty-seven.', 'What did I push over that rail — a man, or the last of the conscience I never dared to face?'],
  },
  musician: {
    bio: ['Carlos, 43, a singer and guitarist from Guadalajara. Warm and full of jokes, yet he drifts away whenever he plays one particular slow song.',
      'His fiancée María was sailing on the Morning Star to marry him the day the ship came in. He waited all night on the pier with flowers, and got a list of the dead. He sewed her photograph into his serape and has not unpicked it in twenty years. After three appeals were turned down, Zhe came to him, and he said yes.',
      'In the plan he had one job: before and after the blackout, play song after song without stopping, so a packed lounge would neither hear nor see that someone was missing from behind the bar.'],
    mono: ['I played better that night than I ever have.', 'Every note was covering for Zhe; every love song was for María.', 'If she were here, would she forgive me? Or would she put her hand on mine, as she used to, and say: "Carlos, that\'s enough."'],
  },
  chef: {
    bio: ['Marco, 38, head chef from Naples. Loud, quick-tempered, always grumbling — and always keeping a bowl of hot soup for the crew who come off shift late.',
      'The owner had already written his dismissal: when the voyage ended, he and his "shabby menu" were off the ship. The owner\'s late supper came from his galley, and everyone assumed he had the best reason of all to poison it.',
      'But the soup was clean when it left the galley, and he never carried the tray. On the night of the storm he even passed the captain on the stairs. He was the most suspicious man aboard, and the most innocent.'],
    mono: ['I only know how to do one thing in this life: feed people.', 'They looked at me as if I held a knife, not a ladle.', 'I didn\'t like the owner. But I never wanted anyone to die beside a plate I had made.'],
  },
  wine: {
    bio: ['Ella, 24, from Vienna, engaged to the owner, Victor. Lively, showy, and able to drink anyone under the table — she twists her ring whenever she lies.',
      'She owes a fortune in gambling debts. The pearl called the Mermaid\'s Tear was her only way out. In the ninety seconds of darkness she opened the safe with the code Victor had told her.',
      'But when she went in, Victor was already still. She is a thief, not a killer — and she has to find the real killers before anyone confuses the two.'],
    mono: ['My hands never stopped shaking when I took the pearl.', 'He was lying there, and all I could think about was whether I could pay my debts.', 'I\'m not a good person. But this once, I want to do one right thing: tell them everything I saw.'],
  },
  saree: {
    bio: ['Priya, 34, an aromatherapist from Mumbai. She speaks softly, never loses her temper, and wears an old gold bangle on her wrist.',
      'The bangle was her sister\'s. Her sister was a nurse on the Morning Star who gave her life jacket to a child at the last moment and never came home. There were enough lifeboats on that ship — they were only locked.',
      'In the plan she stole the purser\'s master key card and opened the owner\'s suite before the blackout. The rose petals on the rug came from the spa, on her feet.'],
    mono: ['My sister gave her life jacket away. She spent her whole life saving people.', 'And I, with the hands she taught me to use, opened a door to a death.', 'The bangle is still warm. I don\'t know if she would be proud of me, or turn away.'],
  },
  elder: {
    bio: ['Hamid, 68, a retired news photographer from Dubai. Kind and funny, he loves telling the children stories, the old camera always on his chest.',
      'Twenty years ago he photographed the lifeboats chained shut at the pier. The court ruled the photo a fake, and his career ended there. It was he who showed that photo to Zhe at eighteen — the revenge of the five began that day.',
      'This time he and Zhe staged the photo of "the owner at his window at 21:10" — it was Zhe in the dressing gown, the watch on the wrong wrist. To make the truth be seen, he forged a lie with his own hands.'],
    mono: ['I photographed the truth all my life, and no one believed me.', 'This time I took a false picture, and everyone believed it.', 'Only as the shutter clicked did I understand: it was never the court I hated. It was a world that will only believe a lie.'],
  },
};

export const ROLE_STORY = EN ? EN_ : ZH;

export const SUMMARY_CSS = `
.st-roll{position:fixed;inset:0;z-index:125;background:radial-gradient(ellipse at 50% 30%,#141c34,#04060d 75%);color:#efe5cc;font-family:"Microsoft YaHei",system-ui,sans-serif;opacity:0;transition:opacity .6s}
.st-roll.on{opacity:1}
.st-roll .sc{position:absolute;inset:0;overflow-y:auto;scrollbar-width:none}.st-roll .sc::-webkit-scrollbar{display:none}
.st-roll .col{width:min(760px,90vw);margin:0 auto;padding:100vh 0 60vh;text-align:center}
.st-roll::before,.st-roll::after{content:'';position:absolute;left:0;right:0;height:18vh;z-index:2;pointer-events:none}
.st-roll::before{top:0;background:linear-gradient(#04060d,transparent)}.st-roll::after{bottom:0;background:linear-gradient(transparent,#04060d)}
.st-roll h1{font-family:"KaiTi","STKaiti",Georgia,serif;font-size:44px;letter-spacing:.12em;margin:0 0 6px;background:linear-gradient(180deg,#fff4c8,#f3cd70 45%,#c48c34 60%,#f0c468);-webkit-background-clip:text;background-clip:text;color:transparent}
.st-roll .k{font-size:13px;letter-spacing:.4em;color:#c9a24e;margin:70px 0 10px}
.st-roll h2{font-family:"KaiTi","STKaiti",Georgia,serif;font-size:30px;color:#f3cd70;margin:0 0 18px;letter-spacing:.08em}
.st-roll .rule{width:240px;height:9px;margin:0 auto 22px;background:linear-gradient(90deg,transparent,#c9a24e 30%,#c9a24e 45%,transparent 45%,transparent 55%,#c9a24e 55%,#c9a24e 70%,transparent) center/100% 1.5px no-repeat}
.st-roll p{font-size:17px;line-height:1.95;margin:0 0 16px}
.st-roll .who{display:flex;gap:28px;align-items:center;text-align:left;margin:0 0 20px}
.st-roll .who img{width:170px;flex:none;filter:drop-shadow(0 10px 24px rgba(0,0,0,.6))}
.st-roll .who b{display:block;font-family:"KaiTi","STKaiti",serif;font-size:26px;color:#ffe2a0}.st-roll .who small{display:block;color:#c9b48a;margin:4px 0 0;font-size:14px;line-height:1.6}
.st-roll .mono p{font-family:"KaiTi","STKaiti",Georgia,serif;font-size:21px;font-style:italic;color:#f6ecd8}
.st-roll .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:10px 0 0}
.st-roll .stat{border:1.5px solid #c9a24e;border-radius:3px;padding:12px 8px;background:rgba(16,22,40,.7);box-shadow:inset 0 0 0 3px rgba(7,10,20,.9),inset 0 0 0 4px rgba(227,181,82,.35)}
.st-roll .stat b{display:block;font-size:26px;color:#ffe2a0}.st-roll .stat span{font-size:13px;color:#c9b48a}
.st-roll .ch{text-align:left;margin:0 0 22px;padding:14px 18px;border-left:2px solid #c9a24e;background:rgba(255,255,255,.03)}
.st-roll .ch b{display:block;font-family:"KaiTi","STKaiti",serif;font-size:19px;color:#f3cd70;margin-bottom:6px}
.st-roll .ch li{list-style:none;margin:4px 0;padding-left:26px;position:relative;font-size:15.5px;line-height:1.6}
.st-roll .ch li::before{content:'○';position:absolute;left:2px;color:#8c8270}
.st-roll .ch li.ok::before{content:'✔';color:#7fd08a}.st-roll .ch li.ok{color:#d8e8d0}
.st-roll .ch li.miss{color:#d9c79e}
.st-roll .end{margin-top:80px;font-family:"KaiTi","STKaiti",serif;font-size:24px;color:#c9a24e;letter-spacing:.3em}
.st-roll .bar{position:absolute;right:18px;top:14px;z-index:3;display:flex;gap:8px}
.st-roll .hint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:3;font-size:12px;color:rgba(255,255,255,.4)}
@media (max-width:640px){.st-roll .who{flex-direction:column;text-align:center}.st-roll h1{font-size:32px}}
`;
