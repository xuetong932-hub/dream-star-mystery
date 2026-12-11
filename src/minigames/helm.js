// 观景驾驶台 · 驾驶梦幻号 (free-explore mode only; opened at the helm on the bridge).
// A top-down sea chart with the ship in the middle and a brass dashboard along the bottom:
// engine telegraph (7 orders), wheel, bow thruster, horn; speed / compass / rudder / radar.
// Big-ship handling (after Cruise Ship Handling): the engine takes time to answer, the ship
// takes longer still, the rudder needs water flowing past it, the bow thruster only bites at
// low speed. Two modes: 自由航行 (find 8 landmarks, pick the weather) and 船长训练 (6 lessons
// with Captain Edward, 1–3 stars each). Art: 小游戏/工具/cut_helm.py → assets/minigame/helm/.
import { T } from '../i18n.js';
import { play } from '../sfx.js';
import { ctx as fctx, au, R, noise, tone, thud, clack, loopBase, bed } from './foley.js';

const A = 'assets/minigame/helm/';
const P = 'assets/portraits/';
const COIN_KEY = 'dreamship.bar.coins.v1', BEST_KEY = 'dreamship.helm.best.v1', LOG_KEY = 'dreamship.helm.log.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const D2R = Math.PI / 180;
const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// ---------- the ship (world units ≈ metres) ----------
const SHIP = { L: 300, B: 98 };
const KN = 0.75;                                    // shown knots per world unit / second
const TELE = [
  { n: T('全速后退', 'Full Astern'), s: T('全', 'F'), v: -16 },
  { n: T('半速后退', 'Half Astern'), s: T('半', 'H'), v: -10 },
  { n: T('微速后退', 'Slow Astern'), s: T('微', 'S'), v: -5 },
  { n: T('停车', 'Stop'), s: T('停', '0'), v: 0 },
  { n: T('微速前进', 'Slow Ahead'), s: T('微', 'S'), v: 8 },
  { n: T('半速前进', 'Half Ahead'), s: T('半', 'H'), v: 22 },
  { n: T('全速前进', 'Full Ahead'), s: T('全', 'F'), v: 42 },
];
// hull outline points (right, forward) for collisions
const HULL = [[0, 150], [-30, 118], [30, 118], [-49, 60], [49, 60], [-49, 0], [49, 0], [-49, -70], [49, -70], [-42, -138], [42, -138], [0, -150]];

// ---------- the world ----------
const MAPS = [
  { id: 'port', img: 'port.jpg', mask: 'port_mask.png', x: 0, y: 0, s: 2, w: 1024, h: 1024 },
  { id: 'bay', img: 'bay.jpg', mask: 'bay_mask.png', x: 4200, y: -3600, s: 3, w: 1408, h: 768 },
];
const bayP = (ix, iy) => [4200 + ix * 3, -3600 + iy * 3];
const BOUNDS = { x0: -3000, y0: -6500, x1: 11500, y1: 6000 };
const BERTH = { x: 445, y: 751, w: 158, h: 350 };   // the painted box on port.jpg (183–262 × 288–463, ×2)
const LIGHTHOUSE = { x: 1640, y: 1580 };            // breakwater light on port.jpg (820, 790)
const MEMO = bayP(780, 470);
const PROPS = [   // static sea marks drawn on every chart; r = collision radius (0 = none)
  { k: 'm_lighthouse', x: 3300, y: -1300, size: 300, r: 115 },
  { k: 'm_island', x: 1100, y: -3500, size: 900, r: 330 },
  { k: 'm_island', x: 9800, y: 3600, size: 700, r: 255 },
  { k: 'm_island', x: -1600, y: 3400, size: 600, r: 215 },
  { k: 'm_reef', x: -300, y: 2550, size: 420, r: 150 },
  { k: 'm_reef', x: 150, y: 2920, size: 320, r: 115 },
  { k: 'm_reef', x: -720, y: 3000, size: 300, r: 105 },
  { k: 'm_reef', x: -150, y: 2180, size: 260, r: 90 },
  { k: 'm_memorial', x: MEMO[0], y: MEMO[1], size: 80, r: 0 },
];
// the harbour entrance buoys (red on the port hand coming in, IALA A)
const PORT_BUOYS = [{ k: 'r', x: 2150, y: 1330 }, { k: 'g', x: 2150, y: 720 }, { k: 'r', x: 1760, y: 1260 }, { k: 'g', x: 1790, y: 780 }];
const MARKS = [
  { id: 'lighthouse', n: T('孤岛灯塔', 'Lonely Lighthouse'), x: 3300, y: -1300, r: 700, hint: T('港口东北方的小岛上', 'on an islet northeast of port') },
  { id: 'dolphins', n: T('海豚群', 'Dolphin Pod'), dyn: 'dolphins', r: 650, hint: T('港口东南方的海面', 'the sea southeast of port') },
  { id: 'whale', n: T('座头鲸', 'Humpback Whale'), dyn: 'whale', r: 800, hint: T('港口西北方的深海', 'deep water northwest of port') },
  { id: 'island', n: T('椰子岛', 'Coconut Island'), x: 1100, y: -3500, r: 950, hint: T('正北方很远的地方', 'far to the north') },
  { id: 'reef', n: T('黑礁群', 'Black Reefs'), x: -250, y: 2600, r: 800, hint: T('港口西南方，小心触礁', 'southwest of port — mind the rocks') },
  { id: 'village', n: T('礁湾渔村', 'Reef Bay Village'), x: bayP(360, 330)[0], y: bayP(360, 330)[1], r: 1100, hint: T('美人鱼礁湾的西岸', 'the west shore of Mermaid Reef Bay') },
  { id: 'sail', n: T('帆船赛', 'Regatta'), x: 9000, y: 2200, r: 900, hint: T('东边很远的开阔海面', 'open water far to the east') },
  { id: 'flower', n: T('晨星号纪念浮标', 'Morning Star Memorial'), x: MEMO[0], y: MEMO[1], r: 520, hint: T('美人鱼礁湾的航道旁', 'beside the channel in Mermaid Reef Bay') },
];

// ---------- missions ----------
const GATES = [0, -200, -320, -120, 160, 300, 100].map((dy, i) => ({ x: 3100 + i * 650, y: 1000 + dy }));
const MISSIONS = [
  { id: 'm1', n: T('出港', 'Leaving Port'), goalTxt: T('驶出港口，开到黄色终点浮标', 'Leave the harbour and reach the yellow finish buoy'),
    start: { x: BERTH.x, y: BERTH.y, h: 0 }, goal: { x: 2550, y: 1000, r: 230 }, par: [98, 150],
    say: [T('欢迎来到驾驶台！今天先学出港。', 'Welcome to the bridge! First lesson: leaving port.'),
      T('按 W 把车钟推到「微速前进」。大船很重，要过一会儿才会动，别急。', 'Press W to ring Slow Ahead. A big ship is heavy — give it a moment.'),
      T('一直开到码头尽头再按 D 往右打舵——大船转弯时船尾会往外甩，太早转会刮到码头。然后从防波堤中间出去，开到黄色浮标。', 'Run up past the end of the pier before putting the helm to starboard (D) — a big ship’s stern swings out as she turns, so turning early scrapes the pier. Then out between the breakwaters to the yellow buoy.')],
    hints: [{ if: (g) => g.t > 9 && g.ship.tele === 3, say: T('车钟还在停车档呢，按 W 推到微速前进。', "The telegraph is still on Stop — W for Slow Ahead.") },
      { if: (g) => g.ship.x < 2048 && g.ship.u > 15, say: T('港内要慢！半速以下就够了。', 'Easy inside the harbour! Half ahead at most.') },
      { if: (g) => Math.abs(g.ship.rud) < 3 && g.ship.y < 120 && g.ship.x < 700, say: T('过了码头尽头，现在按 D 往右转。舵要有速度才转得动。', 'Past the pier head — now D to turn to starboard. The rudder needs speed to bite.') },
      { if: (g) => g.bumps > 0, say: T('刮到码头了。转弯时船尾会往外甩，离码头远一点再转。', 'We scraped the pier. The stern swings out in a turn — get clear before you turn.') }] },
  { id: 'm2', n: T('走航道', 'The Channel'), goalTxt: T('从每一对红绿浮标中间穿过去', 'Pass between every red and green pair'),
    start: { x: 2500, y: 1000, h: 90 }, gates: true, goal: { x: 7950, y: 1000, r: 230 }, par: [162, 247],
    say: [T('这是航道浮标：红色在左、绿色在右，从每一对中间穿过去。', 'Channel buoys: red to port, green to starboard — go between each pair.'),
      T('舵要提前打——船头转起来比你想的慢，回舵也要提前。按 R 可以一下回正。', 'Put the helm over early — she turns slower than you think, and ease it off early too. R centres the wheel.')],
    hints: [{ if: (g) => g.missed > 0, say: T('漏掉一对了。下一对早点转。', 'Missed one. Start the next turn earlier.') }] },
  { id: 'm3', n: T('让路', 'Give Way'), goalTxt: T('穿过繁忙水道，不要撞到其他船', 'Cross the busy lanes without hitting anyone'),
    start: { x: 3000, y: 3000, h: 90 }, goal: { x: 7400, y: 3000, r: 240 }, par: [150, 221], traffic: true,
    say: [T('前面是繁忙水道，货船、渡轮、渔船都会横穿过来。', 'Busy lanes ahead — freighters, ferries and fishing boats cross here.'),
      T('看不准就减速，等它过去。让路不丢人，撞上才丢人。空格是汽笛，可以提醒他们。', "If in doubt, slow down and let them pass. Giving way is no shame — hitting them is. Space sounds the horn.")],
    hints: [{ if: (g) => g.hits > 0, say: T('撞上了！下次离近了先倒车减速（S）。', 'Collision! Next time, go astern (S) to slow down before it gets close.') }] },
  { id: 'm4', n: T('夜航', 'Night Approach'), goalTxt: T('跟着灯光进港，开到港池里的黄色浮标', 'Follow the lights into port, to the yellow buoy in the basin'),
    start: { x: 3600, y: 1150, h: 270 }, goal: { x: 1300, y: 950, r: 200 }, par: [104, 156], weather: 'night',
    say: [T('夜里只看得见灯。白色转动的光是防波堤灯塔，一红一绿闪的是港口入口的浮标。', 'At night you only see lights. The sweeping white one is the breakwater light; the red and green flashers mark the entrance.'),
      T('从红绿灯中间进港。灯塔在左边，别靠太近。', 'Go in between the red and green. The lighthouse is to port — keep clear of it.')],
    hints: [{ if: (g) => g.bumps > 0, say: T('碰到防波堤了，慢一点，看准两盏灯的中间。', 'You touched the breakwater. Slower, and aim between the two lights.') }] },
  { id: 'm5', n: T('风暴过礁湾', 'Storm in the Bay'), goalTxt: T('顶着侧风穿过美人鱼礁湾的深水航道', 'Run the deep channel through Mermaid Reef Bay in a crosswind'),
    start: { x: bayP(600, 850)[0], y: bayP(600, 850)[1], h: 4 }, goal: { x: bayP(1000, 300)[0], y: bayP(1000, 300)[1], r: 220 }, par: [162, 247], weather: 'storm', wind: [0.9, 0.15],
    say: [T('风暴来了，西风会把船往右推，船头要往左多偏一点来抵消。', 'Storm coming. The westerly pushes us to starboard — hold the bow a little to port to counter it.'),
      T('只走深蓝色的航道。浅色的地方是浅滩和暗礁，会搁浅！', 'Stay in the dark blue channel. The pale water is shallows and reef — we will run aground!')],
    hints: [{ if: (g) => g.ground > 0, say: T('擦到浅滩了！减速，回到深色的航道里。', 'We touched the shallows! Slow down and get back into the dark channel.') }],
    memo: T('……二十年前，晨星号就沉在这片礁湾。今天先把船平平安安开过去吧。', '…Twenty years ago the Morning Star went down in this bay. Let us just get her through safely today.') },
  { id: 'm6', n: T('靠港', 'Berthing'), goalTxt: T('停进码头边的白线框：低于 1 节、船身摆正、停稳 3 秒', 'Stop inside the white box: under 1 knot, straight, hold for 3 s'),
    start: { x: 2700, y: 960, h: 270 }, dock: true, par: [124, 208],
    say: [T('最后一课：靠港。把船停进码头边的白线框里。', 'Last lesson: berthing. Put her inside the white box by the pier.'),
      T('离泊位还很远就要停车滑行；靠近以后用侧推器（Q / E）把船头摆正。', 'Stop engines well before the berth and let her glide; near it, use the bow thruster (Q / E) to straighten up.'),
      T('速度低于 1 节、船身和码头平行，停稳 3 秒就成功了。', 'Under 1 knot, parallel to the pier, hold for 3 seconds and you have done it.')],
    hints: [{ if: (g) => dist(g.ship.x, g.ship.y, BERTH.x, BERTH.y) < 700 && g.ship.u * KN > 4, say: T('太快了！倒车（S）刹一下，大船停不下来。', 'Too fast! Go astern (S) — she will not stop by herself.') },
      { if: (g) => dist(g.ship.x, g.ship.y, BERTH.x, BERTH.y) < 420 && Math.abs(g.ship.u * KN) < 2.5, say: T('好，现在用 Q / E 侧推把船头摆正。', 'Good — now Q / E on the bow thruster to line her up.') }] },
];
const FREE_SAY = [T('今天海况不错，梦幻号交给你了。', 'Fine sea today. The Dreamship is yours.'),
  T('航海日志里有 8 个地标，开过去看看，每找到一个就盖一个章。', 'There are 8 landmarks in the log book — sail to each one to stamp it.'),
  T('出港慢一点——大船可停不下来。', 'Easy out of port — a big ship does not stop in a hurry.')];
const WEATHER = { day: T('☀️ 晴天', '☀️ Clear'), dusk: T('🌇 黄昏', '🌇 Dusk'), night: T('🌙 夜晚', '🌙 Night'), storm: T('⛈ 风暴', '⛈ Storm') };

// ---------- styles ----------
const CSS = `
#mg-hm{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f5e6c4;user-select:none;background:#0b2230;overflow:hidden;--ins:min(118px,10.6vw)}
#mg-hm *{box-sizing:border-box}
#mg-hm button{font-family:inherit;cursor:pointer}
#mg-hm canvas.sea{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
#mg-hm .hm-top{position:absolute;left:0;right:0;top:0;height:52px;display:flex;align-items:center;gap:10px;padding:0 14px;background:linear-gradient(180deg,rgba(6,20,32,.92),rgba(6,20,32,.6));border-bottom:1px solid rgba(227,181,82,.45);z-index:5}
#mg-hm .hm-title{font-size:18px;letter-spacing:2px;color:#e3b552;font-weight:bold;white-space:nowrap}
#mg-hm .hm-sp{flex:1}
#mg-hm .hm-chip{background:rgba(0,0,0,.35);border:1px solid rgba(227,181,82,.6);border-radius:16px;padding:4px 11px;font-size:14px;white-space:nowrap}
#mg-hm .hm-chip b{color:#ffe08a}
#mg-hm .hm-btn{background:linear-gradient(180deg,#1f4a60,#123345);color:#f5e6c4;border:1px solid #e3b552;border-radius:8px;padding:6px 12px;font-size:14px;transition:transform .1s,filter .1s;white-space:nowrap}
#mg-hm .hm-btn:hover{filter:brightness(1.2)}#mg-hm .hm-btn:active{transform:scale(.96)}
#mg-hm .hm-btn.gold{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05;font-weight:bold}
#mg-hm .hm-btn.on{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05}
#mg-hm .hm-x{width:34px;height:34px;border-radius:50%;padding:0;font-size:17px;background:rgba(0,0,0,.3)}
#mg-hm .hm-wx{display:flex;gap:4px}
#mg-hm .hm-wx button{padding:4px 8px;font-size:13px}
/* mission panel */
#mg-hm .hm-mis{position:absolute;left:12px;top:62px;z-index:4;background:rgba(6,20,32,.78);border:1px solid rgba(227,181,82,.55);border-radius:12px;padding:8px 12px;max-width:min(360px,46vw);font-size:13px;line-height:1.6}
#mg-hm .hm-mis h4{margin:0 0 2px;color:#ffe08a;font-size:15px}
#mg-hm .hm-mis .row{display:flex;gap:12px;flex-wrap:wrap;color:#d8e8ee}
#mg-hm .hm-dock{margin-top:4px;height:7px;border-radius:4px;background:rgba(255,255,255,.15);overflow:hidden;display:none}
#mg-hm .hm-dock i{display:block;height:100%;width:0;background:#7ed87a}
#mg-hm .hm-ok{color:#7ed87a}#mg-hm .hm-no{color:#ff9b8a}
/* captain */
#mg-hm .hm-cap{position:absolute;left:12px;bottom:calc(var(--ins) * 1.5 + 34px);z-index:4;display:flex;align-items:flex-end;gap:8px;max-width:min(520px,70vw);pointer-events:none;transition:opacity .4s}
#mg-hm .hm-cap img{height:86px;filter:drop-shadow(0 3px 5px rgba(0,0,0,.5))}
#mg-hm .hm-cap div{background:#fdf6e3;color:#2e2412;border-radius:12px;padding:8px 12px;font-size:14px;line-height:1.55;box-shadow:0 4px 14px rgba(0,0,0,.4);border:2px solid #c9952d}
#mg-hm .hm-cap b{color:#8a5a12}
/* dashboard */
#mg-hm .hm-dash{position:absolute;left:0;right:0;bottom:0;height:calc(var(--ins) * 1.5 + 22px);padding-bottom:20px !important;z-index:4;display:flex;align-items:center;justify-content:center;gap:calc(var(--ins) * .1);padding:0 8px;
  background:linear-gradient(180deg,rgba(52,32,18,.0),rgba(52,32,18,.88) 14%,#2b190d);border-top:2px solid rgba(227,181,82,.7);box-shadow:0 -6px 18px rgba(0,0,0,.35)}
#mg-hm .ins{position:relative;width:var(--ins);height:var(--ins);flex:none}
#mg-hm .ins>img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;pointer-events:none}
#mg-hm .ins .cap{position:absolute;left:50%;top:calc(100% + 1px);transform:translateX(-50%);font-size:11px;color:#e9d6ad;white-space:nowrap;text-shadow:0 1px 2px #000}
#mg-hm .ins .rd{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:bold 15px/1.1 "Consolas","Microsoft YaHei",monospace;color:#ffe08a;text-align:center;pointer-events:none;text-shadow:0 1px 3px #000}
#mg-hm .ins .rd small{display:block;font:11px "Microsoft YaHei";color:#d8c9a6}
#mg-hm .needle{position:absolute;left:50%;top:50%;width:3px;height:40%;margin-left:-1.5px;background:linear-gradient(#ff6b4a,#c23a1e);border-radius:2px;transform-origin:50% 100%;translate:0 -100%;box-shadow:0 0 3px rgba(0,0,0,.6);pointer-events:none}
#mg-hm .hub{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#e3b552;box-shadow:0 1px 3px #000;pointer-events:none}
#mg-hm .tele{width:calc(var(--ins) * 1.3);height:calc(var(--ins) * 1.3);cursor:pointer}
#mg-hm .tele .hand{position:absolute;left:50%;top:50%;width:26%;height:auto;transform-origin:50% 86%;translate:-50% -86%;top:52%;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}
#mg-hm .tele .lb{position:absolute;font-size:12px;font-weight:bold;transform:translate(-50%,-50%);padding:0 2px;border-radius:4px;color:#d8c9a6;text-shadow:0 1px 2px #000;cursor:pointer;white-space:nowrap}
#mg-hm .tele .lb.on{background:#ffe08a;color:#2a1b05;text-shadow:none}
#mg-hm .tele .lb.ah{color:#9fe0a5}#mg-hm .tele .lb.as{color:#ff9b85}
#mg-hm .tele .lb.on.ah{background:#9fe0a5;color:#0d2a12}#mg-hm .tele .lb.on.as{background:#ff9b85;color:#3a0d05}
#mg-hm .wheel{width:calc(var(--ins) * 1.25);height:calc(var(--ins) * 1.25);cursor:grab}
#mg-hm .wheel>img{transition:none}
#mg-hm .rud .needle{top:88%;height:62%}
#mg-hm .rud .hub{top:88%}
#mg-hm .rud{height:calc(var(--ins) * .62)}
#mg-hm .cmp .lub{position:absolute;left:50%;top:-2px;margin-left:-7px;border:7px solid transparent;border-top:12px solid #ff6b4a;border-bottom:0;pointer-events:none}
#mg-hm .rad canvas{position:absolute;left:12%;top:12%;width:76%;height:76%;border-radius:50%;pointer-events:none}
#mg-hm .thr{height:calc(var(--ins) * .56);width:calc(var(--ins) * 1.05)}
#mg-hm .thr button{position:absolute;top:8%;width:42%;height:84%;border-radius:50%;background:transparent;border:0}
#mg-hm .thr button.l{left:5%}#mg-hm .thr button.r{right:5%}
#mg-hm .thr button.on{background:radial-gradient(rgba(255,255,255,.45),transparent 70%)}
#mg-hm .horn{cursor:pointer}
#mg-hm .horn:active>img{transform:scale(.94)}
#mg-hm .keys{position:absolute;right:10px;top:62px;z-index:4;font-size:12px;color:#cfe3ea;background:rgba(6,20,32,.6);border-radius:10px;padding:6px 10px;line-height:1.7}
#mg-hm .keys b{display:inline-block;min-width:18px;text-align:center;border:1px solid rgba(255,255,255,.4);border-radius:4px;padding:0 3px;margin-right:2px;color:#ffe08a;font-weight:normal}
/* pop-ups */
#mg-hm .hm-pop{position:absolute;inset:0;background:rgba(3,12,18,.62);display:flex;align-items:center;justify-content:center;z-index:9}
#mg-hm .hm-card{background:linear-gradient(180deg,#123345,#0b2230);border:2px solid #e3b552;border-radius:16px;padding:18px 22px;max-width:min(760px,94vw);max-height:90vh;overflow:auto;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.6)}
#mg-hm .hm-card h3{margin:4px 0 8px;color:#ffe08a;font-size:20px;letter-spacing:2px}
#mg-hm .hm-card p{margin:6px 0;line-height:1.6;color:#dde9ee;font-size:14px}
#mg-hm .modes{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin:10px 0}
#mg-hm .mode{width:min(300px,42vw);background:rgba(0,0,0,.25);border:1px solid rgba(227,181,82,.55);border-radius:12px;padding:12px;text-align:left}
#mg-hm .mode h4{margin:0 0 6px;color:#ffe08a;font-size:16px}
#mg-hm .mode p{font-size:13px}
#mg-hm .lv{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}
#mg-hm .lv button{text-align:left;padding:6px 9px;font-size:13px}
#mg-hm .lv button[disabled]{opacity:.45;cursor:not-allowed}
#mg-hm .stars{font-size:34px;letter-spacing:6px;margin:6px 0}
#mg-hm .log{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0}
#mg-hm .log div{background:#f4ead2;border-radius:12px;padding:8px 6px;color:#3b2a14;font-size:13px;line-height:1.35}
#mg-hm .log img{width:74px;height:74px;object-fit:contain;display:block;margin:0 auto 4px}
#mg-hm .log .no img{filter:grayscale(1) opacity(.25)}
#mg-hm .log small{color:#7a6545;font-size:11px}
#mg-hm .toast{position:absolute;left:50%;top:64px;transform:translateX(-50%);background:rgba(6,20,32,.92);border:1px solid #e3b552;border-radius:20px;padding:7px 16px;font-size:15px;z-index:8;animation:hmT 2.2s forwards;white-space:nowrap}
@keyframes hmT{0%{opacity:0;transform:translate(-50%,-8px)}10%,80%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
#mg-hm .stamp{position:absolute;left:50%;top:40%;width:190px;transform:translate(-50%,-50%);z-index:8;animation:hmS 2.6s forwards;pointer-events:none;filter:drop-shadow(0 6px 12px rgba(0,0,0,.5))}
@keyframes hmS{0%{opacity:0;transform:translate(-50%,-50%) scale(2.2) rotate(-18deg)}14%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-8deg)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(.9) rotate(-8deg)}}
`;

// ---------- assets ----------
const IMG = {};
const im = (k) => IMG[k] || (IMG[k] = Object.assign(new Image(), { src: A + k + '.png' }));
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
let ready = null;
function loadWorld() {
  if (ready) return ready;
  ready = Promise.all(MAPS.map(async (m) => {
    const [pic, mk] = await Promise.all([loadImg(A + m.img), loadImg(A + m.mask)]);
    // feathered copy of the chart so its edges melt into the open sea
    const c = document.createElement('canvas'); c.width = m.w; c.height = m.h;
    const g = c.getContext('2d'); if (pic) g.drawImage(pic, 0, 0, m.w, m.h);
    const f = document.createElement('canvas'); f.width = m.w; f.height = m.h; const fg = f.getContext('2d');
    const F = 46; fg.filter = `blur(${F * 0.6}px)`; fg.fillStyle = '#fff'; fg.fillRect(F, F, m.w - 2 * F, m.h - 2 * F);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(f, 0, 0);
    m.canvas = c;
    if (mk) {
      const k = document.createElement('canvas'); k.width = mk.width; k.height = mk.height; const kg = k.getContext('2d'); kg.drawImage(mk, 0, 0);
      const d = kg.getImageData(0, 0, mk.width, mk.height).data; m.gw = mk.width; m.gh = mk.height; m.grid = new Uint8Array(mk.width * mk.height);
      for (let i = 0; i < m.grid.length; i++) m.grid[i] = d[i * 4] < 64 ? 0 : d[i * 4] < 192 ? 1 : 2;
      m.cell = 8 * m.s;
    }
  }));
  for (const k of ['b_dream', 'b_tug', 'b_sail', 'b_fish', 'b_yacht', 'b_cargo', 'b_ferry', 'b_rescue', 'b_pilot', 'm_buoy_r', 'm_buoy_g', 'm_lighthouse', 'm_island', 'm_reef', 'm_dolphins', 'm_whale', 'm_memorial', 'm_finish']) im(k);
  return ready;
}
// 0 = land / rock, 1 = shallows, 2 = navigable
function seaAt(x, y) {
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return 0;
  for (const m of MAPS) {
    if (!m.grid || x < m.x || y < m.y || x >= m.x + m.w * m.s || y >= m.y + m.h * m.s) continue;
    return m.grid[Math.floor((y - m.y) / m.cell) * m.gw + Math.floor((x - m.x) / m.cell)];
  }
  return 2;
}

// ---------- sound ----------
const SND = {
  bell() {     // the telegraph answering: ding-ding
    if (!fctx()) return; const t = au().ac.currentTime + 0.01;
    clack(t, 700, 0.3);
    for (const k of [0.05, 0.26]) { tone(t + k, 0.9, { f: 1568, vol: 0.16 }); tone(t + k, 0.5, { f: 3951, vol: 0.04 }); tone(t + k, 0.7, { f: 2349, vol: 0.05 }); }
  },
  horn(long = 1.6) {
    if (!fctx()) return; const { ac, bus } = au(); const t = ac.currentTime + 0.01;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.2); g.gain.setValueAtTime(0.3, t + long); g.gain.exponentialRampToValueAtTime(0.0001, t + long + 0.6);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = 1.6; lp.connect(g); g.connect(bus);
    for (const f of [92, 138, 185]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.96, t); o.frequency.linearRampToValueAtTime(f, t + 0.3); o.connect(lp); o.start(t); o.stop(t + long + 0.7); }
  },
  bump(hard) {
    if (!fctx()) return; const t = au().ac.currentTime + 0.01;
    thud(t, 70, hard ? 0.8 : 0.5, 0.5); noise(t, 0.6, { type: 'lowpass', f: 380, vol: hard ? 0.45 : 0.3, a: 0.01 }); clack(t + 0.02, 420, 0.25);
    noise(t + 0.05, 0.7, { f: 900, f2: 500, q: 6, vol: 0.06, a: 0.1 });     // the hull groaning
  },
  scrape() { if (!fctx()) return; const t = au().ac.currentTime + 0.01; noise(t, 0.9, { type: 'lowpass', f: 300, f2: 160, q: 2, vol: 0.4, a: 0.05 }); noise(t, 0.8, { f: 1800, q: 1, vol: 0.06, a: 0.1 }); },
  gate() { if (!fctx()) return; const t = au().ac.currentTime + 0.01; tone(t, 0.5, { f: 1319, vol: 0.12 }); tone(t + 0.09, 0.6, { f: 1976, vol: 0.1 }); },
  stamp() { if (!fctx()) return; const t = au().ac.currentTime + 0.25; thud(t, 120, 0.5, 0.18); clack(t, 900, 0.2); [1047, 1319, 1568, 2093].forEach((f, i) => tone(t + 0.2 + i * 0.1, 0.6, { f, vol: 0.1 })); },
  win() { if (!fctx()) return; const t = au().ac.currentTime + 0.01; [784, 988, 1175, 1568].forEach((f, i) => tone(t + i * 0.13, 0.8, { f, vol: 0.13 })); },
};
// engine: a low diesel throb that rises with the telegraph; water: the hull rushing through the sea
function engineLoop() {
  return loopBase((g, st) => {
    const { ac } = au();
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; const og = ac.createGain(); og.gain.value = 0.06; lp.connect(og); og.connect(g);
    const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 32; const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 48;
    o1.connect(lp); o2.connect(lp); o1.start(); o2.start(); st.parts.push(o1, o2);
    const am = ac.createOscillator(); am.frequency.value = 6; const ag = ac.createGain(); ag.gain.value = 0.02; am.connect(ag); ag.connect(og.gain); am.start(); st.parts.push(am);
    const rum = bed(g, st, 'lowpass', 160, 0.8, 0.05);
    st.onSet = (v) => { const t = ac.currentTime; o1.frequency.setTargetAtTime(32 + v * 26, t, 0.6); o2.frequency.setTargetAtTime(48 + v * 39, t, 0.6); am.frequency.setTargetAtTime(6 + v * 7, t, 0.6);
      og.gain.setTargetAtTime(0.05 + v * 0.1, t, 0.4); rum.v.gain.setTargetAtTime(0.04 + v * 0.12, t, 0.4); };
    st.onSet(0);
  });
}
function waterLoop() {
  return loopBase((g, st) => {
    const { ac } = au();
    const a = bed(g, st, 'bandpass', 600, 0.7, 0.0001), b = bed(g, st, 'highpass', 3000, 0.5, 0.0001);
    st.onSet = (v) => { const t = ac.currentTime; a.v.gain.setTargetAtTime(v * 0.16, t, 0.5); b.v.gain.setTargetAtTime(v * 0.035, t, 0.5); a.b.frequency.setTargetAtTime(450 + v * 500, t, 0.5); };
  });
}
function thrusterLoop() { return loopBase((g, st) => { bed(g, st, 'bandpass', 260, 1.2, 0.22); bed(g, st, 'lowpass', 120, 0.8, 0.18); }); }
function windLoop() {
  return loopBase((g, st) => {
    const { ac } = au(); const w = bed(g, st, 'bandpass', 520, 1.4, 0.12);
    const l = ac.createOscillator(); l.frequency.value = 0.17; const lg = ac.createGain(); lg.gain.value = 260; l.connect(lg); lg.connect(w.b.frequency); l.start(); st.parts.push(l);
    bed(g, st, 'highpass', 5000, 0.5, 0.025);                  // rain hiss
  });
}

// ---------- state ----------
let root = null, st = null, raf = 0, cv = null, cx = null, dark = null, dcx = null;
export const helmOpen = () => !!root;
export const _helmState = () => st;   // for tests

export function openHelm() {
  if (root) return;
  if (!document.getElementById('mg-hm-css')) { const s = el('style'); s.id = 'mg-hm-css'; s.textContent = CSS; document.head.append(s); }
  root = el('div'); root.id = 'mg-hm';
  document.body.append(root);
  st = { coins: lsGet(COIN_KEY, 0), g: null, weather: 'day', keys: {}, view: { x: BERTH.x, y: BERTH.y, z: 0.42 } };
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKeyUp, true);
  play('doorOpen', { vol: 0.3 });
  loadWorld().then(() => { if (root) menu(); });
  root.innerHTML = `<div class="hm-pop"><div class="hm-card"><p>${T('正在展开海图……', 'Unrolling the chart…')}</p></div></div>`;
}
function closeHelm() {
  if (!root) return;
  stopRun();
  removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true); removeEventListener('resize', onResize);
  const r = root;
  setTimeout(() => { r.remove(); root = null; st = null; }, 0);
}
function stopRun() {
  cancelAnimationFrame(raf); raf = 0;
  const g = st?.g; if (!g) return;
  for (const k of ['eng', 'wat', 'thr', 'wind']) { g.snd[k]?.stop(); g.snd[k] = null; }
}
const KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract']);
function onKey(e) {
  if (!root) return;
  if (e.code === 'Escape') {
    e.stopPropagation();
    const pop = root.querySelector('.hm-pop[data-esc]');
    if (pop) { pop.remove(); if (st.g) st.g.paused = false; return; }
    if (st.g && !st.g.over) pauseMenu(); else closeHelm();
    return;
  }
  const g = st.g; if (!g || g.paused || g.over || !KEYS.has(e.code)) return;
  e.preventDefault(); e.stopPropagation();
  st.keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyW' || e.code === 'ArrowUp') setTele(g.ship.tele + 1);
  if (e.code === 'KeyS' || e.code === 'ArrowDown') setTele(g.ship.tele - 1);
  if (e.code === 'KeyR') g.ship.rudT = 0;
  if (e.code === 'Space') blowHorn();
  if (e.code === 'Equal' || e.code === 'NumpadAdd') zoom(1.25);
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoom(0.8);
}
function onKeyUp(e) { if (st) st.keys[e.code] = false; }
const onResize = () => sizeCanvas();
function toast(msg) { root.querySelector('.toast')?.remove(); const t = el('div', 'toast', msg); root.append(t); setTimeout(() => t.remove(), 2200); }
function addCoins(n) { st.coins += n; lsSet(COIN_KEY, st.coins); root.querySelectorAll('[data-coins]').forEach((b) => { b.textContent = st.coins; }); }

function topbar(g) {
  const free = g?.mode === 'free';
  return `<div class="hm-top"><span class="hm-title">✦ ${T('观景驾驶台 · 驾驶梦幻号', 'The Bridge · Steer the Dreamship')} ✦</span>
    ${g ? `<span class="hm-chip">${free ? T('自由航行', 'Free Sail') : `${T('船长训练', 'Training')} · ${g.m.n}`}</span>` : ''}
    <span class="hm-sp"></span>
    ${g && !free ? `<button class="hm-btn" data-a="retry">↺ ${T('重来', 'Restart')}</button>` : ''}
    <span class="hm-chip">🪙 <b data-coins>${st.coins}</b></span>
    ${g ? `<button class="hm-btn" data-a="menu">${T('换模式', 'Modes')}</button>` : ''}
    <button class="hm-btn hm-x" data-a="close" title="Esc">✕</button></div>`;
}

// ---------- menu ----------
function menu() {
  stopRun(); st.g = null;
  const best = lsGet(BEST_KEY, {}), log = lsGet(LOG_KEY, []);
  const open = (i) => i === 0 || best[MISSIONS[i - 1].id];
  root.innerHTML = `<canvas class="sea"></canvas>` + topbar(null) + `<div class="hm-pop"><div class="hm-card">
      <div style="display:flex;gap:14px;align-items:center;text-align:left">
        <img src="${P}npc_captain.png" style="height:120px;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))">
        <div><h3 style="text-align:left">${T('掌舵梦幻号', 'Take the Helm')}</h3>
        <p>${T('爱德华船长把舵轮交给你。大船很重：车钟推下去要过一会儿才加速，停车以后还要滑行很远，舵也要有速度才转得动。', 'Captain Edward hands you the wheel. A big ship is heavy: she takes a while to answer the telegraph, glides a long way after Stop, and the rudder only bites with speed.')}</p></div>
      </div>
      <div class="modes">
        <div class="mode"><h4>🌊 ${T('自由航行', 'Free Sail')}</h4>
          <p>${T('没有时间限制，随便开。找到 8 个地标盖进航海日志，还能切换晴天、黄昏、夜晚和风暴。', 'No clock. Find 8 landmarks for your log book, and switch between clear, dusk, night and storm.')}</p>
          <p>📔 ${T('已找到', 'Found')} <b style="color:#ffe08a">${log.length} / ${MARKS.length}</b></p>
          <button class="hm-btn gold" data-a="free" style="width:100%;font-size:16px">${T('出港自由航行', 'Cast off')}</button></div>
        <div class="mode"><h4>🎖 ${T('船长训练', 'Captain Training')}</h4>
          <p>${T('6 堂课，爱德华船长当教练。按用时、碰撞次数和精度给 1~3 星。', 'Six lessons with Captain Edward, 1–3 stars for time, bumps and precision.')}</p>
          <div class="lv">${MISSIONS.map((m, i) => `<button class="hm-btn" data-m="${i}" ${open(i) ? '' : 'disabled'}>${i + 1}. ${m.n} ${best[m.id] ? '⭐'.repeat(best[m.id]) : open(i) ? '' : '🔒'}</button>`).join('')}</div></div>
      </div>
      <p style="font-size:12px;color:#a9c4cf">${T('W/S 车钟 · A/D 舵轮 · R 回舵 · Q/E 船头侧推 · 空格 汽笛 · 滚轮或 +/- 缩放 · Esc 暂停', 'W/S telegraph · A/D wheel · R centre · Q/E bow thruster · Space horn · wheel or +/- zoom · Esc pause')}</p>
    </div></div>`;
  wireTop();
  root.querySelector('[data-a=free]').onclick = () => start('free');
  root.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => start(+b.dataset.m));
  sizeCanvas();
  // a slow drift over the harbour behind the menu
  const idle = () => { if (!root || st.g) return; st.view.x += 2; drawWorld(null, performance.now() / 1000); raf = requestAnimationFrame(idle); };
  st.view = { x: 900, y: 900, z: 0.3 }; idle();
}
function wireTop() {
  root.querySelector('[data-a=close]').onclick = closeHelm;
  root.querySelector('[data-a=menu]')?.addEventListener('click', menu);
  root.querySelector('[data-a=retry]')?.addEventListener('click', () => start(MISSIONS.indexOf(st.g.m)));
  root.querySelector('[data-a=log]')?.addEventListener('click', showLog);
  root.querySelectorAll('[data-wx]').forEach((b) => b.onclick = () => setWeather(b.dataset.wx));
}
function sizeCanvas() {
  cv = root?.querySelector('canvas.sea'); if (!cv) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
  cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!dark) { dark = document.createElement('canvas'); dcx = dark.getContext('2d'); }
  dark.width = cv.clientWidth; dark.height = cv.clientHeight;
}

// ---------- a run ----------
function makeBoats(mode) {
  const B = [];
  const add = (k, L, o) => B.push({ k, L, x: 0, y: 0, h: 0, spd: 6, i: 0, wait: 0, ...o });
  if (mode === 'free') {
    for (let i = 0; i < 4; i++) add('b_sail', 52, { orbit: { cx: 9000, cy: 2200, rx: 620, ry: 360, w: 0.05 + i * 0.006, a: i * 1.5 } });
    add('b_yacht', 70, { orbit: { cx: 1100, cy: -3500, rx: 820, ry: 820, w: -0.018, a: 1 } });
    add('b_ferry', 160, { path: [[2500, 1700], [9000, -500]], spd: 9, pp: true });
    add('b_cargo', 340, { path: [[-2600, -320], [11200, -320]], spd: 8, pp: true });
    add('b_fish', 50, { path: [[5000, -800], [6300, -400], [6100, 300], [5200, 200]], spd: 4 });
    add('b_tug', 60, { path: [[2350, 650], [2700, 1350]], spd: 4, pp: true });
    add('b_rescue', 40, { orbit: { cx: 3300, cy: -1300, rx: 420, ry: 300, w: 0.045, a: 0 } });
    add('b_pilot', 45, { path: [[2600, 1900], [3600, 2600], [2400, 2800]], spd: 7 });
  }
  if (mode === 'traffic') {
    [['b_cargo', 340, 4000, 6, 0], ['b_ferry', 160, 4750, 9, 0.6], ['b_fish', 50, 5400, 5, 0.2], ['b_yacht', 70, 6100, 12, 0.8], ['b_tug', 60, 6750, 6, 0.4]].forEach(([k, L, x, spd, ph], i) => {
      const y0 = 2100, y1 = 3900, dn = i % 2 === 0;
      add(k, L, { path: dn ? [[x, y0], [x, y1]] : [[x, y1], [x, y0]], spd, pp: true, ph });
    });
  }
  for (const b of B) {     // place them
    if (b.orbit) { orbitPos(b, 0); continue; }
    const [a, c] = [b.path[0], b.path[1]], f = b.ph || 0;
    b.x = lerp(a[0], c[0], f); b.y = lerp(a[1], c[1], f); b.i = 1; b.h = Math.atan2(c[0] - a[0], -(c[1] - a[1]));
  }
  return B;
}
function orbitPos(b, dt) {
  const o = b.orbit; o.a += o.w * dt;
  const nx = o.cx + Math.cos(o.a) * o.rx, ny = o.cy + Math.sin(o.a) * o.ry;
  if (dt) b.h = Math.atan2(nx - b.x, -(ny - b.y));
  b.x = nx; b.y = ny;
}
function start(which) {
  stopRun();
  const free = which === 'free', m = free ? null : MISSIONS[which];
  const s0 = free ? { x: BERTH.x, y: BERTH.y, h: 0 } : m.start;
  const g = st.g = {
    mode: free ? 'free' : 'mis', m, t: 0, bumps: 0, hits: 0, ground: 0, missed: 0, gateI: 0, said: new Set(), hold: 0, over: false, paused: false,
    weather: free ? st.weather : m.weather || 'day', windV: m?.wind || null,
    ship: { x: s0.x, y: s0.y, h: s0.h * D2R, u: 0, v: 0, r: 0, rud: 0, rudT: 0, tele: 3, e: 0, thr: 0 },
    boats: makeBoats(free ? 'free' : m.traffic ? 'traffic' : null),
    buoys: [], wake: [], spray: [], lastBump: -9, shallow: false, memoT: -1, flash: 0, lightning: 0,
    snd: {}, capQ: [], capT: 0, log: lsGet(LOG_KEY, []),
  };
  if (free || m.id === 'm4' || m.id === 'm1' || m.id === 'm6') for (const b of PORT_BUOYS) g.buoys.push({ ...b });
  if (m?.gates) GATES.forEach((q, i) => { g.buoys.push({ k: 'r', x: q.x, y: q.y - 140, gate: i }, { k: 'g', x: q.x, y: q.y + 140, gate: i }); });
  if (m?.goal) g.buoys.push({ k: 'f', x: m.goal.x, y: m.goal.y, goal: true });
  if (free && g.weather === 'storm') g.windV = [R(-1.2, 1.2), R(-1.2, 1.2)];
  st.view = { x: g.ship.x, y: g.ship.y, z: free ? 0.42 : m.id === 'm2' || m.id === 'm3' ? 0.3 : 0.42 };
  layout();
  for (const s of (free ? FREE_SAY : m.say)) say(s);
  g.snd.eng = engineLoop(); g.snd.wat = waterLoop();
  if (g.weather === 'storm') g.snd.wind = windLoop();
  let last = performance.now();
  const loop = (now) => {
    if (!root || st.g !== g) return;
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;   // the first frame's stamp can be older than `last`
    for (let k = 0; k < (st.ts || 1) && !g.paused && !g.over; k++) step(g, dt);   // st.ts: fast-forward for tests
    drawWorld(g, now / 1000); drawDash(g);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
function setWeather(w) {
  const g = st.g; if (!g || g.mode !== 'free') return;
  st.weather = g.weather = w;
  g.windV = w === 'storm' ? [R(-1.3, 1.3), R(-1.3, 1.3)] : null;
  if (w === 'storm' && !g.snd.wind) g.snd.wind = windLoop();
  if (w !== 'storm' && g.snd.wind) { g.snd.wind.stop(); g.snd.wind = null; }
  root.querySelectorAll('[data-wx]').forEach((b) => b.classList.toggle('on', b.dataset.wx === w));
}

function layout() {
  const g = st.g;
  root.innerHTML = `<canvas class="sea"></canvas>` + topbar(g) + `
    <div class="hm-mis">${g.mode === 'free' ? `<h4>🌊 ${T('自由航行', 'Free Sail')}</h4><div class="row"><button class="hm-btn" data-a="log" style="padding:3px 9px;font-size:13px">📔 ${T('航海日志', 'Log Book')} <b data-found>${g.log.length}</b> / ${MARKS.length}</button><span data-near></span></div>
      <div class="hm-wx" style="margin-top:6px">${Object.entries(WEATHER).map(([k, n]) => `<button class="hm-btn${g.weather === k ? ' on' : ''}" data-wx="${k}">${n}</button>`).join('')}</div>`
      : `<h4>${MISSIONS.indexOf(g.m) + 1}. ${g.m.n}</h4><div>${g.m.goalTxt}</div><div class="row"><span>⏱ <b data-time>0:00</b></span><span>💥 <b data-bumps>0</b></span>${g.m.gates ? `<span>🚩 <b data-gates>0</b> / ${GATES.length}</span>` : ''}${g.m.id === 'm5' ? `<span>⚓ ${T('搁浅', 'Aground')} <b data-ground>0</b></span>` : ''}</div><div class="hm-dock"><i></i></div>`}</div>
    <div class="keys"><b>W</b><b>S</b><b>↑</b><b>↓</b>${T('车钟', 'telegraph')} &nbsp;<b>A</b><b>D</b>${T('舵', 'rudder')} &nbsp;<b>R</b>${T('回舵', 'centre')}<br><b>Q</b><b>E</b>${T('侧推', 'thruster')} &nbsp;<b>␣</b>${T('汽笛', 'horn')} &nbsp;<b>±</b>${T('缩放', 'zoom')}</div>
    <div class="hm-cap" style="opacity:0"><img src="${P}npc_captain.png"><div></div></div>
    <div class="hm-dash">
      <div class="ins tele" data-tele><img src="${A}tele_dial.png">${TELE.map((t, i) => { const a = (i - 3) * 27 * D2R, r = 40; return `<span class="lb ${i < 3 ? 'as' : i > 3 ? 'ah' : ''}" data-t="${i}" style="left:${50 + Math.sin(a) * r}%;top:${52 - Math.cos(a) * r}%">${t.s}</span>`; }).join('')}<img class="hand" src="${A}tele_handle.png"><span class="cap" data-telen></span></div>
      <div class="ins wheel" data-wheel><img src="${A}wheel.png"><span class="cap" data-rudn></span></div>
      <div class="ins rud"><img src="${A}rudder.png"><i class="needle"></i><i class="hub"></i><span class="cap">${T('舵角', 'Rudder')}</span></div>
      <div class="ins spd"><img src="${A}speed.png"><i class="needle"></i><i class="hub"></i><span class="rd" style="top:72%"><span data-kn>0.0</span><small>${T('节', 'kn')}</small></span><span class="cap">${T('航速', 'Speed')}</span></div>
      <div class="ins cmp"><img class="rose" src="${A}compass.png"><i class="lub"></i><span class="cap" data-hdg>000°</span></div>
      <div class="ins rad"><img src="${A}radar.png"><canvas width="160" height="160"></canvas><span class="cap">${T('雷达', 'Radar')}</span></div>
      <div class="ins thr"><img src="${A}thrusters.png"><button class="l" data-thr="-1" title="Q"></button><button class="r" data-thr="1" title="E"></button><span class="cap">${T('船头侧推 Q / E', 'Bow thruster Q / E')}</span></div>
      <div class="ins horn" data-horn><img src="${A}horn.png"><span class="cap">${T('汽笛 空格', 'Horn ␣')}</span></div>
    </div>`;
  wireTop();
  sizeCanvas();
  addEventListener('resize', onResize);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 0.89); }, { passive: false });
  // telegraph: click a label, or drag round the dial
  const tele = root.querySelector('[data-tele]');
  const teleAt = (e) => { const r = tele.getBoundingClientRect(); const a = Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height * 0.52))) / D2R; setTele(Math.round(a / 27) + 3); };
  tele.addEventListener('pointerdown', (e) => { if (e.target.dataset.t) { setTele(+e.target.dataset.t); return; } tele.setPointerCapture(e.pointerId); teleAt(e); const mv = (ev) => teleAt(ev); tele.addEventListener('pointermove', mv); tele.addEventListener('pointerup', () => tele.removeEventListener('pointermove', mv), { once: true }); });
  // wheel: drag it round (the wheel turns 4× the rudder angle)
  const wh = root.querySelector('[data-wheel]');
  wh.addEventListener('pointerdown', (e) => {
    wh.setPointerCapture(e.pointerId); wh.style.cursor = 'grabbing';
    const r = wh.getBoundingClientRect(), c = [r.left + r.width / 2, r.top + r.height / 2];
    let a0 = Math.atan2(e.clientY - c[1], e.clientX - c[0]);
    const mv = (ev) => { const a = Math.atan2(ev.clientY - c[1], ev.clientX - c[0]); const s = st.g.ship; s.rudT = clamp(s.rudT + wrapPi(a - a0) / D2R / 4, -35, 35); a0 = a; };
    wh.addEventListener('pointermove', mv);
    wh.addEventListener('pointerup', () => { wh.removeEventListener('pointermove', mv); wh.style.cursor = ''; }, { once: true });
  });
  wh.addEventListener('dblclick', () => { st.g.ship.rudT = 0; });
  root.querySelectorAll('[data-thr]').forEach((b) => {
    const on = (v) => (e) => { e.preventDefault(); st.keys['thr' + b.dataset.thr] = v; };
    b.addEventListener('pointerdown', on(true)); b.addEventListener('pointerup', on(false)); b.addEventListener('pointerleave', on(false));
  });
  root.querySelector('[data-horn]').addEventListener('pointerdown', blowHorn);
}
function zoom(f) { if (st.view) st.view.z = clamp(st.view.z * f, 0.1, 1.4); }
function setTele(i) {
  const s = st.g.ship; i = clamp(i, 0, 6); if (i === s.tele) return;
  s.tele = i; SND.bell();
}
function blowHorn() {
  const g = st.g; if (!g || g.over) return;
  if (g.hornT && g.t - g.hornT < 1.2) return;
  g.hornT = g.t; SND.horn();
  // boats nearby hold back a moment
  for (const b of g.boats) if (dist(b.x, b.y, g.ship.x, g.ship.y) < 900 && !b.orbit) b.wait = Math.max(b.wait, 3);
  if (g.memoT >= 0 && g.t - g.memoT < 45 && !g.said.has('memoThanks')) { g.said.add('memoThanks'); setTimeout(() => say(T('……谢谢你。', '…Thank you.')), 2200); }
}

// ---------- captain speech ----------
function say(text, now) { const g = st.g; if (!g) return; if (now) { g.capQ = [text]; g.capT = 0; } else g.capQ.push(text); }   // now: cut in front of the small talk
function capTick(g, dt) {
  const box = root.querySelector('.hm-cap'); if (!box) return;
  g.capT -= dt;
  if (g.capT <= 0) {
    const nx = g.capQ.shift();
    if (nx) { box.querySelector('div').innerHTML = `<b>${T('爱德华船长', 'Captain Edward')}：</b>${nx}`; box.style.opacity = 1; g.capT = 2.2 + nx.length * (nx.length > 60 ? 0.035 : 0.12); }
    else if (box.style.opacity !== '0') box.style.opacity = 0;
  }
}

// ---------- physics ----------
function hullPts(x, y, h) {
  const fs = Math.sin(h), fc = -Math.cos(h), rs = Math.cos(h), rc = Math.sin(h);
  return HULL.map(([r, f]) => [x + fs * f + rs * r, y + fc * f + rc * r]);
}
function hitTest(g, x, y, h) {
  let shallow = false;
  const pts = hullPts(x, y, h);
  for (const [px, py] of pts) {
    const s = seaAt(px, py);
    if (s === 0) return { kind: 'land', px, py };
    if (s === 1) shallow = true;
    for (const p of PROPS) if (p.r && (px - p.x) ** 2 + (py - p.y) ** 2 < p.r * p.r) return { kind: 'land', px, py };
    for (const b of g.buoys) if ((px - b.x) ** 2 + (py - b.y) ** 2 < 26 * 26) return { kind: 'buoy', b, px, py };
    for (const b of g.boats) {
      const fx = Math.sin(b.h), fy = -Math.cos(b.h), rr = Math.max(16, b.L * 0.2);
      for (const k of [-0.28, 0, 0.28]) if ((px - b.x - fx * b.L * k) ** 2 + (py - b.y - fy * b.L * k) ** 2 < rr * rr) return { kind: 'boat', b, px, py };
    }
  }
  return { kind: null, shallow };
}
// distance from a point to the Dreamship's centre line (stern to bow) minus her half-beam
function shipGap(s, x, y) {
  const fx = Math.sin(s.h), fy = -Math.cos(s.h), t = clamp((x - s.x) * fx + (y - s.y) * fy, -130, 130);
  return Math.hypot(x - s.x - fx * t, y - s.y - fy * t) - 49;
}
function step(g, dt) {
  g.t += dt;
  const s = g.ship, K = st.keys;
  // controls
  const steer = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
  if (steer) s.rudT = clamp(s.rudT + steer * 40 * dt, -35, 35);
  s.rud += clamp(s.rudT - s.rud, -14 * dt, 14 * dt);
  const thr = (K.KeyE || K.thr1 ? 1 : 0) - (K.KeyQ || K['thr-1'] ? 1 : 0);
  if (thr !== s.thr) { s.thr = thr; if (thr && !g.snd.thr) g.snd.thr = thrusterLoop(); if (!thr && g.snd.thr) { g.snd.thr.stop(); g.snd.thr = null; } }
  root.querySelectorAll('[data-thr]').forEach((b) => b.classList.toggle('on', +b.dataset.thr === thr));
  // engine answers the telegraph over a few seconds, the ship over many
  const want = TELE[s.tele].v / 42;
  s.e += clamp(want - s.e, -0.7 * dt, 0.7 * dt);
  const tgt = s.e * 42;
  // 12-08: quicker to answer than before (was 15 s / 26 s / 10 s) so the voyage doesn't drag
  const tau = Math.abs(tgt) < 0.01 ? 12 : Math.sign(tgt) !== Math.sign(s.u) && Math.abs(s.u) > 0.3 ? 5 : 6;
  s.u += (tgt - s.u) / tau * dt;
  // rudder: needs water flowing past it (speed + propeller wash)
  const flow = s.u >= 0 ? s.u + Math.max(0, s.e) * 5 : s.u * 0.5;
  let rT = (s.rud / 35) * flow * 0.0042;
  const eff = clamp(1 - Math.abs(s.u) / 11, 0, 1);
  rT += thr * 0.036 * eff;
  s.r += (rT - s.r) / 4 * dt;
  const vT = thr * 1.4 * eff - s.r * s.u * 0.5;          // the thruster shoves the bow sideways; turning skids the stern out
  s.v += (vT - s.v) / 5 * dt;
  if (g.shallow) s.u *= 1 - 1.4 * dt;
  // wind + current
  let wx = 0, wy = 0;
  if (g.windV) { const gust = 1 + 0.4 * Math.sin(g.t * 0.7) + 0.2 * Math.sin(g.t * 2.3); wx = g.windV[0] * gust; wy = g.windV[1] * gust; }
  const nh = s.h + s.r * dt;
  const fx = Math.sin(nh), fy = -Math.cos(nh), rx = Math.cos(nh), ry = Math.sin(nh);
  const nx = s.x + (fx * s.u + rx * s.v + wx) * dt, ny = s.y + (fy * s.u + ry * s.v + wy) * dt;
  const hit = hitTest(g, nx, ny, nh);
  if (hit.kind === 'buoy') {      // a buoy is shoved aside (and counted), the ship keeps going
    const b = hit.b, ax = b.x - hit.px, ay = b.y - hit.py, ad = Math.hypot(ax, ay) || 1;
    b.x += ax / ad * 30 + (b.x - s.x) / 400; b.y += ay / ad * 30 + (b.y - s.y) / 400; s.u *= 0.9;
    if (g.t - g.lastBump > 1.2) { g.lastBump = g.t; g.bumps++; SND.bump(false); g.shake = 0.3; if (g.mode === 'free') toast(T('💥 碰到浮标了', '💥 Hit a buoy')); }
    hit.kind = null;
  }
  if (hit.kind) {
    const impact = Math.hypot(s.u, s.v) + Math.abs(s.r) * 100;
    s.u *= -0.25; s.v *= -0.25; s.r *= 0.2;
    // bounce a little away from what we hit, so we never stay wedged (or pinned by a storm)
    const ax = s.x - hit.px, ay = s.y - hit.py, ad = Math.hypot(ax, ay) || 1, push = 2.5 + Math.hypot(wx, wy) * dt * 2;
    const tx = s.x + ax / ad * push, ty = s.y + ay / ad * push;
    if (!hitTest(g, tx, ty, s.h).kind) { s.x = tx; s.y = ty; }
    if (impact > 0.7 && g.t - g.lastBump > 1.2) {
      g.lastBump = g.t; g.shake = 0.5;
      const boat = hit.kind === 'boat';
      if (boat) { g.hits++; hit.b.wait = 4; } else g.bumps++;
      SND.bump(boat || impact > 5);
      if (g.mode === 'free') toast(boat ? T('💥 撞到别的船了！', '💥 Collision!') : hit.kind === 'buoy' ? T('💥 碰到浮标了', '💥 Hit a buoy') : T('💥 擦碰！慢一点', '💥 Bump! Easy now'));
    }
  } else {
    s.x = nx; s.y = ny; s.h = nh;
    if (hit.shallow && !g.shallow) { g.ground++; SND.scrape(); toast(T('⚓ 水太浅，擦到浅滩了！', '⚓ Too shallow — we scraped the bottom!')); }
    g.shallow = hit.shallow;
  }
  // traffic
  for (const b of g.boats) {
    if (b.wait > 0) { b.wait -= dt; continue; }
    if (b.orbit) { orbitPos(b, dt); continue; }
    const p = b.path[b.i], dx = p[0] - b.x, dy = p[1] - b.y, d = Math.hypot(dx, dy);
    if (d < b.spd * 3 + 20) {
      if (b.pp) { b.dir = b.i === b.path.length - 1 ? -1 : b.i === 0 ? 1 : b.dir || 1; b.i += b.dir; }
      else b.i = (b.i + 1) % b.path.length;
      continue;
    }
    const want2 = Math.atan2(dx, -dy); b.h += clamp(wrapPi(want2 - b.h), -0.5 * dt, 0.5 * dt);
    const ahead = Math.abs(wrapPi(want2 - b.h)) < 0.6 ? 1 : 0.35;
    const bx = b.x + Math.sin(b.h) * b.spd * ahead * dt, by = b.y - Math.cos(b.h) * b.spd * ahead * dt;
    // they keep clear of the Dreamship: stop rather than run into her
    const bowX = bx + Math.sin(b.h) * b.L * 0.45, bowY = by - Math.cos(b.h) * b.L * 0.45;
    if (shipGap(s, bowX, bowY) < Math.max(16, b.L * 0.2) + 60) { b.wait = 1.5; continue; }
    b.x = bx; b.y = by;
    if (Math.random() < dt * 4) g.wake.push({ x: b.x - Math.sin(b.h) * b.L * 0.45, y: b.y + Math.cos(b.h) * b.L * 0.45, t: 0, s: b.L / 300 });
  }
  // wake
  g.wakeT = (g.wakeT || 0) - dt;
  if (g.wakeT < 0 && Math.abs(s.u) > 1.2) {
    g.wakeT = 0.06;
    const sx = s.x - Math.sin(s.h) * SHIP.L * 0.48 * Math.sign(s.u), sy = s.y + Math.cos(s.h) * SHIP.L * 0.48 * Math.sign(s.u);
    g.wake.push({ x: sx + R(-12, 12), y: sy + R(-12, 12), t: 0, s: 1 });
    if (s.u > 5) for (const k of [-1, 1]) g.wake.push({ x: s.x + Math.sin(s.h) * 140 + Math.cos(s.h) * 30 * k, y: s.y - Math.cos(s.h) * 140 + Math.sin(s.h) * 30 * k, t: 0, s: 0.5, bow: k });
  }
  if (s.thr && Math.random() < dt * 20) g.wake.push({ x: s.x + Math.sin(s.h) * 120 - Math.cos(s.h) * 50 * s.thr, y: s.y - Math.cos(s.h) * 120 - Math.sin(s.h) * 50 * s.thr, t: 0, s: 0.6 });
  for (const w of g.wake) w.t += dt;
  g.wake = g.wake.filter((w) => w.t < 7).slice(-420);
  // sound
  g.snd.eng?.set(Math.abs(s.e)); g.snd.wat?.set(Math.min(1, Math.abs(s.u) / 36));
  if (g.weather === 'storm') { g.lightning -= dt; if (g.lightning < 0) { g.lightning = R(6, 14); g.flash = 0.35; setTimeout(() => { if (fctx()) { const t = au().ac.currentTime; noise(t, 2.2, { type: 'lowpass', f: 260, f2: 90, q: 0.8, vol: 0.5, a: 0.04 }); } }, R(300, 1200)); } }
  g.flash = Math.max(0, g.flash - dt); g.shake = Math.max(0, (g.shake || 0) - dt);
  // rules
  if (g.mode === 'free') freeRules(g); else missionRules(g, dt);
  capTick(g, dt);
}
function freeRules(g) {
  const s = g.ship;
  let near = '';
  for (const mk of MARKS) {
    const p = markPos(g, mk), d = dist(s.x, s.y, p.x, p.y);
    if (d < mk.r * 1.8 && !g.log.includes(mk.id)) near = `🔍 ${T('附近有', 'Nearby:')} ${mk.n}`;
    if (d < mk.r && !g.log.includes(mk.id)) {
      g.log.push(mk.id); lsSet(LOG_KEY, g.log); addCoins(30);
      stampFx(`s_${mk.id}`); toast(`📔 ${T('发现', 'Found')} ${mk.n}！🪙 +30`);
      const f = root.querySelector('[data-found]'); if (f) f.textContent = g.log.length;
      if (mk.id === 'flower') { g.memoT = g.t; say(T('（船长摘下帽子）二十年前，晨星号就是在这片礁湾沉下去的。每次路过，我都会拉一声长笛。', '(The captain takes off his cap) Twenty years ago the Morning Star went down in this bay. Every time I pass, I sound one long blast.'), true); }
      if (mk.id === 'whale') say(T('看，座头鲸！慢一点，别惊着它。', 'Look — a humpback! Ease off, do not startle her.'), true);
      if (mk.id === 'sail') say(T('帆船赛！帆船有优先权，离远点。', 'A regatta! Sail has right of way — give them room.'), true);
      if (g.log.length === MARKS.length) { addCoins(100); setTimeout(() => { stampFx('s_wheel'); say(T('8 个地标全找到了！你已经是个真正的航海家了。', 'All eight landmarks! You are a real navigator now.')); toast(`🏅 ${T('航海家', 'Navigator')} 🪙 +100`); }, 2800); }
    }
  }
  const n = root.querySelector('[data-near]'); if (n && n.textContent !== near) n.textContent = near;
}
function markPos(g, mk) {
  if (mk.dyn === 'dolphins') return dolphinPos(g.t);
  if (mk.dyn === 'whale') return whalePos(g.t);
  return mk;
}
const dolphinPos = (t) => ({ x: 2700 + Math.cos(t * 0.12) * 380, y: 3000 + Math.sin(t * 0.12) * 260, h: t * 0.12 + Math.PI });
const WHALE_PATH = [[-1200, -2600], [-300, -2200], [-600, -1300], [-1700, -1500]];
function whalePos(t) {
  const per = 140, k = (((t % per) + per) % per) / per * WHALE_PATH.length, i = Math.floor(k), f = k - i;
  const a = WHALE_PATH[i], b = WHALE_PATH[(i + 1) % WHALE_PATH.length];
  return { x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), h: Math.atan2(b[0] - a[0], -(b[1] - a[1])) };
}
function stampFx(k) { const i = el('img', 'stamp'); i.src = `${A}${k}.png`; root.append(i); SND.stamp(); setTimeout(() => i.remove(), 2700); }

function missionRules(g, dt) {
  const m = g.m, s = g.ship;
  for (const [i, h] of (m.hints || []).entries()) if (!g.said.has('h' + i) && h.if(g)) { g.said.add('h' + i); say(h.say); }
  if (m.memo && !g.said.has('memo') && dist(s.x, s.y, MEMO[0], MEMO[1]) < 700) { g.said.add('memo'); say(m.memo, true); }
  // channel gates, in order
  if (m.gates && g.gateI < GATES.length) {
    const q = GATES[g.gateI];
    if (g.px != null && g.px < q.x && s.x >= q.x) {
      if (Math.abs(s.y - q.y) < 140) { SND.gate(); toast(`🚩 ${g.gateI + 1} / ${GATES.length}`); } else { g.missed++; toast(T('漏掉了这一对浮标', 'Missed that pair')); }
      g.gateI++;
    }
  }
  g.px = s.x;
  const set = (k, v) => { const e = root.querySelector(`[data-${k}]`); if (e && e.textContent !== String(v)) e.textContent = v; };
  set('time', fmt(g.t)); set('bumps', g.bumps + g.hits); set('gates', g.gateI - g.missed); set('ground', g.ground);
  // finish
  if (m.goal && dist(s.x, s.y, m.goal.x, m.goal.y) < m.goal.r && (!m.gates || g.gateI >= GATES.length)) return finish(g);
  if (m.dock) {
    const bar = root.querySelector('.hm-dock'); const ok = docked(g);
    bar.style.display = dist(s.x, s.y, BERTH.x, BERTH.y) < 600 ? 'block' : 'none';
    g.hold = ok ? g.hold + dt : Math.max(0, g.hold - dt * 2);
    bar.firstElementChild.style.width = Math.min(100, g.hold / 3 * 100) + '%';
    if (g.hold >= 3) return finish(g);
  }
}
function docked(g) {
  const s = g.ship;
  const inside = hullPts(s.x, s.y, s.h).every(([x, y]) => Math.abs(x - BERTH.x) < BERTH.w / 2 + 8 && Math.abs(y - BERTH.y) < BERTH.h / 2 + 8);
  const ang = Math.min(Math.abs(wrapPi(s.h)), Math.abs(wrapPi(s.h - Math.PI))) / D2R;
  g.angErr = ang;
  return inside && ang < 10 && Math.abs(s.u) * KN < 1 && Math.abs(s.v) * KN < 1;
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function finish(g) {
  g.over = true; setTele0(g);
  const m = g.m, bad = g.bumps + g.hits * 2 + g.missed + g.ground;
  let stars = 1;
  if (g.t <= m.par[1] && bad <= 2) stars = 2;
  if (g.t <= m.par[0] && bad === 0 && (!m.dock || g.angErr < 5)) stars = 3;
  const best = lsGet(BEST_KEY, {}), first = !best[m.id];
  if (!best[m.id] || best[m.id] < stars) { best[m.id] = stars; lsSet(BEST_KEY, best); }
  const coins = [0, 20, 35, 50][stars] + (first ? 20 : 0); addCoins(coins);
  SND.win();
  const i = MISSIONS.indexOf(m), next = MISSIONS[i + 1];
  const praise = stars === 3 ? T('漂亮！老水手也不过如此。', 'Beautiful. An old salt could not do better.') : stars === 2 ? T('不错，再稳一点就完美了。', 'Good — a little steadier and it is perfect.') : T('安全到达就好，多练几次。', 'Safe is what matters. Practise a bit more.');
  const pop = el('div', 'hm-pop', `<div class="hm-card">
      <h3>${i + 1}. ${m.n} · ${T('完成', 'Complete')}</h3>
      <div class="stars">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <p>⏱ ${fmt(g.t)} &nbsp; 💥 ${T('碰撞', 'Bumps')} ${g.bumps + g.hits}${m.gates ? ` &nbsp; 🚩 ${T('漏掉', 'Missed')} ${g.missed}` : ''}${m.id === 'm5' ? ` &nbsp; ⚓ ${T('搁浅', 'Aground')} ${g.ground}` : ''}${m.dock ? ` &nbsp; 📐 ${T('角度偏差', 'Angle off')} ${g.angErr.toFixed(1)}°` : ''}</p>
      <p>${T('三星要求', '3 stars')}：${T('用时', 'time')} ≤ ${fmt(m.par[0])}，${T('零失误', 'no mistakes')}${m.dock ? T('，角度偏差 < 5°', ', angle < 5°') : ''}</p>
      <div style="display:flex;gap:10px;align-items:center;justify-content:center;margin:8px 0"><img src="${P}npc_captain.png" style="height:70px"><p style="text-align:left"><b style="color:#ffe08a">${T('爱德华船长', 'Captain Edward')}：</b>${i === MISSIONS.length - 1 && stars >= 2 ? T('你已经能独立靠港了。以后梦幻号的舵，随时欢迎你来掌。', 'You can berth her on your own now. The Dreamship\'s wheel is yours whenever you like.') : praise}</p></div>
      <p>🪙 +${coins}${first ? T('（第一次完成 +20）', ' (first clear +20)') : ''}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        <button class="hm-btn" data-r="again">↺ ${T('再来一次', 'Again')}</button>
        ${next ? `<button class="hm-btn gold" data-r="next">${T('下一课', 'Next lesson')}：${next.n} →</button>` : ''}
        <button class="hm-btn" data-r="menu">${T('返回', 'Back')}</button></div></div>`);
  root.append(pop);
  pop.querySelector('[data-r=again]').onclick = () => start(i);
  pop.querySelector('[data-r=next]')?.addEventListener('click', () => start(i + 1));
  pop.querySelector('[data-r=menu]').onclick = menu;
}
function setTele0(g) { g.ship.tele = 3; g.snd.thr?.stop(); g.snd.thr = null; }
function pauseMenu() {
  const g = st.g; g.paused = true;
  const pop = el('div', 'hm-pop', `<div class="hm-card"><h3>${T('暂停', 'Paused')}</h3>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:10px">
      <button class="hm-btn gold" data-p="go">${T('继续', 'Resume')}</button>
      ${g.mode === 'mis' ? `<button class="hm-btn" data-p="retry">↺ ${T('重新开始', 'Restart')}</button>` : ''}
      <button class="hm-btn" data-p="menu">${T('换模式', 'Modes')}</button>
      <button class="hm-btn" data-p="quit">${T('离开驾驶台', 'Leave the bridge')}</button></div></div>`);
  pop.dataset.esc = '1'; root.append(pop);
  pop.querySelector('[data-p=go]').onclick = () => { pop.remove(); g.paused = false; };
  pop.querySelector('[data-p=retry]')?.addEventListener('click', () => start(MISSIONS.indexOf(g.m)));
  pop.querySelector('[data-p=menu]').onclick = menu;
  pop.querySelector('[data-p=quit]').onclick = closeHelm;
}
function showLog() {
  const g = st.g; g.paused = true;
  const log = lsGet(LOG_KEY, []);
  const pop = el('div', 'hm-pop', `<div class="hm-card"><h3>📔 ${T('航海日志', 'Log Book')}</h3>
    <p>${T('开到地标附近就会自动盖章。每个 🪙 30，全部找到再奖励 🪙 100。', 'Sail close to a landmark to stamp it. 🪙 30 each, 🪙 100 more for all eight.')}</p>
    <div class="log">${MARKS.map((mk) => { const ok = log.includes(mk.id); return `<div class="${ok ? '' : 'no'}"><img src="${A}s_${mk.id}.png"><b>${ok ? mk.n : '？？？'}</b><br><small>${mk.hint}</small></div>`; }).join('')}
      <div class="${log.length === MARKS.length ? '' : 'no'}"><img src="${A}s_wheel.png"><b>${T('航海家', 'Navigator')}</b><br><small>${T('8 个地标全部找到', 'all eight landmarks')}</small></div></div>
    <button class="hm-btn gold" data-p="go">${T('继续航行', 'Back to sea')}</button></div>`);
  pop.dataset.esc = '1'; root.append(pop);
  pop.querySelector('[data-p=go]').onclick = () => { pop.remove(); g.paused = false; };
}

// ---------- drawing ----------
function drawWorld(g, time) {
  if (!cx) return;
  const W = cv.clientWidth, H = cv.clientHeight;
  const dashH = root.querySelector('.hm-dash')?.offsetHeight || 0;
  const v = st.view;
  if (g) {   // camera: ahead of the ship, eased
    const s = g.ship, la = clamp(s.u, -16, 42) * 6;
    v.x = lerp(v.x, s.x + Math.sin(s.h) * la, Math.min(1, 2.5 * (1 / 60)));
    v.y = lerp(v.y, s.y - Math.cos(s.h) * la, Math.min(1, 2.5 * (1 / 60)));
  }
  const z = v.z, ox = W / 2 - v.x * z + (g?.shake ? R(-4, 4) * g.shake : 0), oy = (H - dashH) / 2 + 26 - v.y * z;
  const X = (x) => x * z + ox, Y = (y) => y * z + oy;
  const wx0 = -ox / z, wy0 = -oy / z, wx1 = (W - ox) / z, wy1 = (H - oy) / z;
  const weather = g?.weather || 'day';
  // open sea: turquoise near port, deeper further out, dark round the bay
  cx.fillStyle = '#2a7f9e'; cx.fillRect(0, 0, W, H);
  const rg = cx.createRadialGradient(X(1000), Y(1000), 900 * z, X(1000), Y(1000), 3600 * z); rg.addColorStop(0, '#3da7b2'); rg.addColorStop(1, 'rgba(61,167,178,0)');
  cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
  const bg = cx.createRadialGradient(X(6800), Y(-2400), 1200 * z, X(6800), Y(-2400), 4200 * z); bg.addColorStop(0, '#174c66'); bg.addColorStop(1, 'rgba(23,76,102,0)');
  cx.fillStyle = bg; cx.fillRect(0, 0, W, H);
  // little wave caps, drifting
  const cell = 240, big = weather === 'storm' ? 2 : 1;
  cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = Math.max(1, 2 * z * 2) * big;
  for (let gx = Math.floor(wx0 / cell) - 1; gx <= wx1 / cell + 1; gx++) for (let gy = Math.floor(wy0 / cell) - 1; gy <= wy1 / cell + 1; gy++) {
    const hsh = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453, f = hsh - Math.floor(hsh);
    const ph = (time * (0.25 + f * 0.2) + f * 10) % 1, a = Math.sin(ph * Math.PI);
    if (a < 0.05) continue;
    const x = (gx + f) * cell + time * 6 * big, y = (gy + ((f * 7) % 1)) * cell;
    cx.globalAlpha = a * (weather === 'storm' ? 0.7 : 0.45);
    cx.beginPath(); cx.arc(X(x), Y(y), 14 * z * big + 2, Math.PI * 1.15, Math.PI * 1.85); cx.stroke();
  }
  cx.globalAlpha = 1;
  // charts
  for (const m of MAPS) if (m.canvas && m.x < wx1 && m.x + m.w * m.s > wx0 && m.y < wy1 && m.y + m.h * m.s > wy0) cx.drawImage(m.canvas, X(m.x), Y(m.y), m.w * m.s * z, m.h * m.s * z);
  // berth highlight in the docking lesson
  if (g?.m?.dock) { cx.strokeStyle = g.hold > 0 ? '#7ed87a' : 'rgba(255,224,138,.9)'; cx.lineWidth = 3; cx.setLineDash([10, 8]); cx.strokeRect(X(BERTH.x - BERTH.w / 2), Y(BERTH.y - BERTH.h / 2), BERTH.w * z, BERTH.h * z); cx.setLineDash([]); }
  // wake
  if (g) for (const w of g.wake) {
    const k = w.t / 7, r = (7 + w.t * 10) * w.s;
    cx.globalAlpha = (1 - k) * (1 - k) * 0.3; cx.fillStyle = '#fff';
    cx.beginPath(); cx.arc(X(w.x), Y(w.y), r * z, 0, Math.PI * 2); cx.fill();
  }
  cx.globalAlpha = 1;
  // sea marks
  for (const p of PROPS) sprite(p.k, p.x, p.y, 0, p.size, X, Y, z);
  if (g) {
    for (const b of g.buoys) {
      const bob = Math.sin(time * 2 + b.x) * 0.06;
      if (b.k === 'f') sprite('m_finish', b.x, b.y, bob, 110, X, Y, z);
      else sprite(b.k === 'r' ? 'm_buoy_r' : 'm_buoy_g', b.x, b.y, bob, 70, X, Y, z);
      if (b.gate != null && b.gate === g.gateI && b.k === 'r') { cx.strokeStyle = 'rgba(255,224,138,.7)'; cx.setLineDash([8, 8]); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X(b.x), Y(b.y)); cx.lineTo(X(b.x), Y(b.y + 280)); cx.stroke(); cx.setLineDash([]); }
    }
    if (g.mode === 'free') {
      const d = dolphinPos(time), wh = whalePos(g.t);
      cx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 1.3); sprite('m_dolphins', d.x, d.y, time * 0.5, 230, X, Y, z); cx.globalAlpha = 1;
      sprite('m_whale', wh.x, wh.y, wh.h - Math.PI * 0.62, 320, X, Y, z);
    }
    for (const b of g.boats) sprite(b.k, b.x, b.y, b.h, b.L, X, Y, z);
    const s = g.ship;
    sprite('b_dream', s.x, s.y, s.h, SHIP.L, X, Y, z);
  }
  // weather
  if (weather === 'dusk') { cx.fillStyle = 'rgba(255,120,50,.16)'; cx.fillRect(0, 0, W, H); cx.fillStyle = 'rgba(40,10,60,.18)'; cx.fillRect(0, 0, W, H); }
  if (weather === 'night' || weather === 'dusk' || weather === 'storm') lights(g, weather, time, X, Y, z, W, H);
  if (weather === 'storm') {
    cx.strokeStyle = 'rgba(200,220,235,.35)'; cx.lineWidth = 1;
    const wv = g?.windV || [1, 0.3];
    cx.beginPath();
    for (let i = 0; i < 140; i++) { const x = Math.random() * W, y = Math.random() * H; cx.moveTo(x, y); cx.lineTo(x + wv[0] * 6, y + 16); }
    cx.stroke();
    if (g?.flash) { cx.fillStyle = `rgba(230,240,255,${g.flash * 1.6})`; cx.fillRect(0, 0, W, H); }
  }
  if (g) arrows(g, X, Y, W, H - dashH, z);
}
function sprite(k, x, y, h, len, X, Y, z) {
  const i = IMG[k]; if (!i?.complete || !i.naturalWidth) return;
  const sc = len / Math.max(i.naturalWidth, i.naturalHeight) * z, w = i.naturalWidth * sc, hh = i.naturalHeight * sc;
  const px = X(x), py = Y(y);
  if (px < -w - hh || py < -w - hh || px > cv.clientWidth + w + hh || py > cv.clientHeight + w + hh) return;
  cx.save(); cx.translate(px, py); if (h) cx.rotate(h); cx.drawImage(i, -w / 2, -hh / 2, w, hh); cx.restore();
}
// darkness with holes for the lights, then soft glows on top
function lights(g, weather, time, X, Y, z, W, H) {
  const lvl = weather === 'night' ? 0.86 : weather === 'storm' ? 0.5 : 0.28;
  dcx.globalCompositeOperation = 'source-over'; dcx.clearRect(0, 0, W, H);
  dcx.fillStyle = weather === 'storm' ? `rgba(18,26,38,${lvl})` : `rgba(4,10,30,${lvl})`; dcx.fillRect(0, 0, W, H);
  dcx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a = 1) => { const gr = dcx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); dcx.fillStyle = gr; dcx.beginPath(); dcx.arc(x, y, r, 0, Math.PI * 2); dcx.fill(); };
  const glows = [];
  if (g) {
    const s = g.ship;
    hole(X(s.x), Y(s.y), 330 * z, 0.95);
    hole(X(s.x + Math.sin(s.h) * 560), Y(s.y - Math.cos(s.h) * 560), 360 * z, 0.8);   // the searchlight ahead
    glows.push([s.x, s.y, 120, 'rgba(255,220,150,.25)']);
    for (const b of g.buoys) { const on = b.k === 'f' || Math.sin(time * 3 + b.x) > -0.2; if (on) { hole(X(b.x), Y(b.y), 150 * z, 0.9); glows.push([b.x, b.y, 70, b.k === 'r' ? 'rgba(255,60,50,.8)' : b.k === 'g' ? 'rgba(60,255,110,.8)' : 'rgba(255,220,90,.8)']); } }
    for (const b of g.boats) { hole(X(b.x), Y(b.y), (b.L + 60) * z, 0.7); glows.push([b.x, b.y, 26, 'rgba(255,240,200,.8)']); }
  }
  // harbour: pier lamps and the breakwater lighthouse with its sweeping beam
  for (let y = 160; y <= 1280; y += 140) { hole(X(330), Y(y), 130 * z, 0.75); glows.push([330, y, 26, 'rgba(255,210,120,.9)']); }
  hole(X(500), Y(1650), 420 * z, 0.6);                                                     // the town
  const lh = LIGHTHOUSE, ang = time * 0.9;
  hole(X(lh.x), Y(lh.y), 220 * z, 1); glows.push([lh.x, lh.y, 60, 'rgba(255,250,220,.95)']);
  dcx.save(); dcx.translate(X(lh.x), Y(lh.y)); dcx.rotate(ang);
  const bm = dcx.createLinearGradient(0, 0, 2400 * z, 0); bm.addColorStop(0, 'rgba(0,0,0,.9)'); bm.addColorStop(1, 'rgba(0,0,0,0)');
  dcx.fillStyle = bm; dcx.beginPath(); dcx.moveTo(0, 0); dcx.lineTo(2400 * z, -260 * z); dcx.lineTo(2400 * z, 260 * z); dcx.closePath(); dcx.fill(); dcx.restore();
  const il = { x: 3300, y: -1300 }; hole(X(il.x), Y(il.y), 300 * z, 1); glows.push([il.x, il.y, 50, 'rgba(255,250,220,.9)']);
  dcx.save(); dcx.translate(X(il.x), Y(il.y)); dcx.rotate(-ang * 0.8); dcx.fillStyle = bm; dcx.beginPath(); dcx.moveTo(0, 0); dcx.lineTo(2400 * z, -260 * z); dcx.lineTo(2400 * z, 260 * z); dcx.closePath(); dcx.fill(); dcx.restore();
  const [bx, by] = bayP(1060, 70); hole(X(bx), Y(by), 300 * z, 1); glows.push([bx, by, 50, 'rgba(255,250,220,.9)']);   // the bay's cliff light
  hole(X(MEMO[0]), Y(MEMO[1]), 140 * z, 0.8); glows.push([MEMO[0], MEMO[1], 30, 'rgba(255,255,240,.7)']);
  cx.drawImage(dark, 0, 0, W, H);
  cx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c] of glows) { const px = X(x), py = Y(y), rr = Math.max(6, r * z); const gr = cx.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
  cx.globalCompositeOperation = 'source-over';
}
// where to go: an arrow at the screen edge with the distance
function arrows(g, X, Y, W, H, z) {
  const tg = [];
  if (g.mode === 'mis') {
    const m = g.m;
    if (m.gates && g.gateI < GATES.length) tg.push([GATES[g.gateI].x, GATES[g.gateI].y, '🚩']);
    else if (m.goal) tg.push([m.goal.x, m.goal.y, '🏁']);
    if (m.dock) tg.push([BERTH.x, BERTH.y, '⚓']);
  }
  for (const [x, y, ic] of tg) {
    const px = X(x), py = Y(y);
    const d = dist(x, y, g.ship.x, g.ship.y);
    if (px > 40 && px < W - 40 && py > 70 && py < H - 20) { cx.font = 'bold 13px "Microsoft YaHei"'; cx.fillStyle = '#ffe08a'; cx.textAlign = 'center'; cx.fillText(`${ic} ${Math.round(d)} ${T('米', 'm')}`, px, py - 70 * z - 10); continue; }
    const cxp = W / 2, cyp = H / 2, a = Math.atan2(py - cyp, px - cxp);
    const ex = clamp(cxp + Math.cos(a) * 9999, 46, W - 46), ey = clamp(cyp + Math.sin(a) * 9999, 96, H - 30);
    const t = Math.min((Math.abs(Math.cos(a)) > 1e-3 ? ((Math.cos(a) > 0 ? W - 46 : 46) - cxp) / Math.cos(a) : 9999), (Math.abs(Math.sin(a)) > 1e-3 ? ((Math.sin(a) > 0 ? H - 30 : 96) - cyp) / Math.sin(a) : 9999));
    const qx = cxp + Math.cos(a) * t, qy = cyp + Math.sin(a) * t;
    cx.save(); cx.translate(qx || ex, qy || ey); cx.rotate(a);
    cx.fillStyle = 'rgba(255,224,138,.95)'; cx.beginPath(); cx.moveTo(16, 0); cx.lineTo(-8, -11); cx.lineTo(-3, 0); cx.lineTo(-8, 11); cx.closePath(); cx.fill(); cx.restore();
    cx.font = 'bold 12px "Microsoft YaHei"'; cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.fillText(`${ic} ${Math.round(d)}${T('米', 'm')}`, (qx || ex) - Math.cos(a) * 34, (qy || ey) - Math.sin(a) * 22 + 4);
  }
}
let radarT = 0;
function drawDash(g) {
  const s = g.ship, q = (sel) => root.querySelector(sel);
  q('.tele .hand').style.rotate = `${(s.tele - 3) * 27}deg`;
  root.querySelectorAll('.tele .lb').forEach((b) => b.classList.toggle('on', +b.dataset.t === s.tele));
  setTxt('[data-telen]', TELE[s.tele].n);
  q('.wheel>img').style.rotate = `${s.rud * 4}deg`;
  setTxt('[data-rudn]', Math.abs(s.rud) < 0.5 ? T('舵 正', 'Midships') : `${T('舵', 'Rudder')} ${Math.abs(s.rud).toFixed(0)}° ${s.rud > 0 ? T('右', 'stbd') : T('左', 'port')}`);
  q('.rud .needle').style.rotate = `${s.rud / 35 * 80}deg`;
  const kn = s.u * KN;
  q('.spd .needle').style.rotate = `${-135 + (clamp(kn, -12, 33) + 12) / 45 * 270}deg`;
  setTxt('[data-kn]', kn.toFixed(1));
  const hd = ((s.h / D2R) % 360 + 360) % 360;
  q('.cmp .rose').style.rotate = `${-hd}deg`;
  setTxt('[data-hdg]', `${T('航向', 'HDG')} ${String(Math.round(hd) % 360).padStart(3, '0')}°`);
  // radar: 2.5 km round the ship, north up
  radarT += 1;
  if (radarT % 3) return;
  const rc = q('.rad canvas'), r = rc.getContext('2d'), N = 160, RNG = 2600, k = N / 2 / RNG;
  r.clearRect(0, 0, N, N);
  r.fillStyle = 'rgba(120,255,140,.5)';
  for (let yy = -RNG; yy < RNG; yy += 110) for (let xx = -RNG; xx < RNG; xx += 110) {
    if (xx * xx + yy * yy > RNG * RNG) continue;
    if (seaAt(s.x + xx, s.y + yy) === 0) r.fillRect(N / 2 + xx * k - 1, N / 2 + yy * k - 1, 3, 3);
  }
  const blip = (x, y, c, sz = 3) => { const dx = (x - s.x) * k, dy = (y - s.y) * k; if (dx * dx + dy * dy > (N / 2) ** 2) return; r.fillStyle = c; r.beginPath(); r.arc(N / 2 + dx, N / 2 + dy, sz, 0, Math.PI * 2); r.fill(); };
  for (const p of PROPS) if (p.r) blip(p.x, p.y, 'rgba(120,255,140,.8)', Math.max(2, p.r * k));
  for (const b of g.buoys) blip(b.x, b.y, b.k === 'r' ? '#ff6b5a' : b.k === 'g' ? '#6bff8a' : '#ffe08a', 2.2);
  for (const b of g.boats) blip(b.x, b.y, '#fff3b0', 2.6);
  const sw = (performance.now() / 1000 * 1.6) % (Math.PI * 2);
  r.strokeStyle = 'rgba(140,255,160,.5)'; r.lineWidth = 2; r.beginPath(); r.moveTo(N / 2, N / 2); r.lineTo(N / 2 + Math.cos(sw) * N / 2, N / 2 + Math.sin(sw) * N / 2); r.stroke();
  r.save(); r.translate(N / 2, N / 2); r.rotate(s.h); r.fillStyle = '#ffe08a'; r.beginPath(); r.moveTo(0, -7); r.lineTo(4, 5); r.lineTo(-4, 5); r.closePath(); r.fill(); r.restore();
}
function setTxt(sel, t) { const e = root.querySelector(sel); if (e && e.textContent !== t) e.textContent = t; }
