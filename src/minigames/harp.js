// 晨星号的竖琴 · 竖琴小游戏 (free-explore mode only; opened at the harp in the Starlight Lounge).
// Two modes: 自由弹奏 (play anything, record it as a disc on the shelf) and
// 跟谱演奏 (notes fall onto the strings; hit them in time). 21 strings, three
// octaves of C major on the keyboard rows Z–M / A–J / Q–U. The plucks are
// synthesised (Karplus–Strong) — no audio files. Art: assets/minigame/harp/
// (cut by 小游戏/工具/cut_harp.py, which also prints HARP_STRINGS).
import { T } from '../i18n.js';
import { play, audioOut } from '../sfx.js';

const A = 'assets/minigame/harp/';
const HW = 837, HH = 932;              // harp.png size; the SVG overlay uses the same units
// [x, top, bottom] of each string as fractions of harp.png, low C3 (by the pillar) → high B5
const HARP_STRINGS = [[0.4229, 0.1974, 0.8208], [0.4455, 0.2124, 0.7918], [0.468, 0.2275, 0.7629], [0.4905, 0.2446, 0.7296], [0.513, 0.2564, 0.7017], [0.5355, 0.2672, 0.6749], [0.5581, 0.2758, 0.6448], [0.5806, 0.2811, 0.6159], [0.6031, 0.2843, 0.5858], [0.6256, 0.2854, 0.5569], [0.6481, 0.2833, 0.5268], [0.6707, 0.28, 0.4989], [0.6932, 0.2736, 0.47], [0.7157, 0.2629, 0.441], [0.7382, 0.2521, 0.4109], [0.7608, 0.2393, 0.382], [0.7833, 0.2242, 0.3509], [0.8058, 0.2103, 0.324], [0.8283, 0.1964, 0.294], [0.8508, 0.1856, 0.2661], [0.8734, 0.1781, 0.2328]];
const STR = HARP_STRINGS.map(([x, a, b], i) => ({ i, x: x * HW, y0: a * HH, y1: b * HH, yj: (a + (b - a) * 0.6) * HH }));
const GAP = STR[1].x - STR[0].x;
const KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU'];
const KEY_OF = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const LETTER = KEYS.map((k) => k.slice(3));
const SOLF = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
const NAMES = 'CDEFGAB';
const freq = (i) => 440 * 2 ** ((48 + Math.floor(i / 7) * 12 + [0, 2, 4, 5, 7, 9, 11][i % 7] - 69) / 12);
const strIndex = (name) => NAMES.indexOf(name[0]) + (+name[1] - 3) * 7;   // 'E4' → 9
// harp convention: C strings red, F strings blue
const strColor = (i) => (i % 7 === 0 ? '#e0605a' : i % 7 === 3 ? '#5b7fd0' : '#f6e7c4');

const COIN_KEY = 'dreamship.bar.coins.v1', REC_KEY = 'dreamship.harp.records.v1', BEST_KEY = 'dreamship.harp.best.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };

// ---------- songs (all public domain) ----------
// melody: "Note:beats" (default 1 beat); bass: chord roots every `step` beats from `at`, auto-played softly
const SONGS = [
  { id: 'twinkle', n: T('小星星', 'Twinkle, Twinkle'), bpm: 100, disc: 'pink',
    mel: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2',
    bass: { step: 2, at: 0, r: 'C C F C F C G C C F C G C F C G C C F C F C G C' } },
  { id: 'joy', n: T('欢乐颂', 'Ode to Joy'), bpm: 108, disc: 'gold',
    mel: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2 D4 D4 E4 C4 D4 E4:.5 F4:.5 E4 C4 D4 E4:.5 F4:.5 E4 D4 C4 D4 G3:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2',
    bass: { step: 2, at: 0, r: 'C C G G C C G G C C G G C C G C G C G C G C C G C C G G C C G C' } },
  { id: 'bday', n: T('生日快乐', 'Happy Birthday'), bpm: 96, disc: 'aqua',
    mel: 'G4:.75 G4:.25 A4 G4 C5 B4:2 G4:.75 G4:.25 A4 G4 D5 C5:2 G4:.75 G4:.25 G5 E5 C5 B4 A4:2 F5:.75 F5:.25 E5 C5 D5 C5:2',
    bass: { step: 3, at: 1, r: 'C G G C C F G C' } },
  { id: 'canon', n: T('卡农', 'Canon'), bpm: 72, disc: 'gold',
    mel: 'E5:2 D5:2 C5:2 B4:2 A4:2 G4:2 A4:2 B4:2 C5:2 B4:2 A4:2 G4:2 F4:2 E4:2 F4:2 G4:2 C5:.5 E5:.5 G5:.5 E5:.5 B4:.5 D5:.5 G5:.5 D5:.5 A4:.5 C5:.5 E5:.5 C5:.5 G4:.5 B4:.5 E5:.5 B4:.5 A4:.5 C5:.5 F5:.5 C5:.5 G4:.5 C5:.5 E5:.5 C5:.5 A4:.5 C5:.5 F5:.5 C5:.5 B4:.5 D5:.5 G5:.5 D5:.5 C5:4',
    bass: { step: 2, at: 0, r: 'C G A E F C F G C G A E F C F G C G A E F C F G C' } },
  { id: 'green', n: T('绿袖子', 'Greensleeves'), bpm: 92, disc: 'pink',
    mel: 'A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G4:.5 A4 B4:2 G4 E4:2 A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G4:1.5 F4:.5 G4 A4:3',
    bass: { step: 3, at: 1, r: 'A C G E A A G E A C G E A G A' } },
  { id: 'scarb', n: T('斯卡布罗集市', 'Scarborough Fair'), bpm: 96, disc: 'aqua',
    mel: 'D4:2 D4 A4:2 A4 E4:1.5 F4:.5 E4 D4:3 A4 C5:2 D5:2 C5 A4 B4 G4 A4:3 D5:2 D5 D5:2 C5 A4 A4 G4 F4 E4 C4 D4:2 A4 G4:2 F4 E4 D4 C4 D4:3',
    bass: { step: 3, at: 0, r: 'D D C D F F G D D D D C D G C D' } },
];
const SONG = Object.fromEntries(SONGS.map((s) => [s.id, s]));
function chart(song) {
  const spb = 60 / song.bpm, notes = []; let beat = 0;
  for (const tok of song.mel.split(/\s+/)) {
    const [nm, len] = tok.split(':'); const b = len ? +len : 1;
    if (nm !== 'R') notes.push({ t: beat * spb, s: strIndex(nm) });
    beat += b;
  }
  const bass = song.bass.r.split(/\s+/).map((r, k) => ({ t: (song.bass.at + k * song.bass.step) * spb, s: NAMES.indexOf(r) }));
  return { notes, bass, len: beat * spb };
}
const DIFF = {
  easy: { n: T('简单', 'Easy'), fall: 2.3, perfect: 0.07, good: 0.17 },
  normal: { n: T('普通', 'Normal'), fall: 1.55, perfect: 0.055, good: 0.13 },
};

// ---------- sound: Karplus–Strong plucked string + a little room reverb ----------
let snd = null;
const bufs = new Map();
function sound() {
  if (snd) return snd;
  const o = audioOut(); if (!o) return null;
  const { ac, bus } = o;
  const dry = ac.createGain(); dry.gain.value = 0.85; dry.connect(bus);
  const rev = ac.createConvolver(), wet = ac.createGain(); wet.gain.value = 0.32;
  const len = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  rev.buffer = ir; rev.connect(wet); wet.connect(bus);
  snd = { ac, dry, rev };
  return snd;
}
function pluckBuf(ac, f) {
  const k = Math.round(f);
  if (bufs.has(k)) return bufs.get(k);
  const sr = ac.sampleRate, len = Math.floor(sr * (f < 200 ? 3.4 : f < 400 ? 2.8 : 2.2)), N = Math.max(2, Math.round(sr / f - 0.5));
  const buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
  for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
  for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) ring[i] = (ring[i] + ring[(i + 1) % N]) / 2;   // softer, rounder attack
  const fb = f < 200 ? 0.9985 : f < 400 ? 0.997 : 0.995;
  for (let i = 0, p = 0; i < len; i++) { const a = ring[p], b = ring[(p + 1) % N]; d[i] = a; ring[p] = fb * 0.5 * (a + b); p = (p + 1) % N; }
  let m = 0; for (let i = 0; i < Math.min(len, 3000); i++) m = Math.max(m, Math.abs(d[i]));
  const g = 0.8 / (m || 1); for (let i = 0; i < len; i++) d[i] *= g;
  const fade = Math.floor(sr * 0.05); for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
  bufs.set(k, buf);
  return buf;
}
function tone(i, vol = 0.55) {
  const s = sound(); if (!s) return;
  const src = s.ac.createBufferSource(); src.buffer = pluckBuf(s.ac, freq(i));
  const g = s.ac.createGain(); g.gain.value = vol * (i < 7 ? 1.1 : i < 14 ? 0.9 : 0.75);
  const pan = s.ac.createStereoPanner(); pan.pan.value = (i - 10) / 24;
  src.connect(g); g.connect(pan); pan.connect(s.dry); pan.connect(s.rev);
  src.start();
}

// ---------- styles ----------
const CSS = `
#mg-harp{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f5e6c4;user-select:none;
  background:#0c1a22 url(assets/minigame/harp_stage.jpg) center/cover no-repeat;overflow:hidden}
#mg-harp::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,16,22,.45),rgba(6,16,22,.1) 35%,rgba(6,16,22,.55));pointer-events:none}
#mg-harp *{box-sizing:border-box}
#mg-harp button{font-family:inherit;cursor:pointer}
#mg-harp .hp-top{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:14px;padding:0 18px;background:linear-gradient(180deg,rgba(8,22,30,.92),rgba(8,22,30,.55));border-bottom:1px solid rgba(227,181,82,.45);z-index:4}
#mg-harp .hp-title{font-size:19px;letter-spacing:3px;color:#e3b552;font-weight:bold}
#mg-harp .hp-sp{flex:1}
#mg-harp .hp-coin{background:rgba(0,0,0,.35);border:1px solid rgba(227,181,82,.6);border-radius:16px;padding:4px 12px;font-size:15px}
#mg-harp .hp-btn{background:linear-gradient(180deg,#24414f,#173039);color:#f5e6c4;border:1px solid #e3b552;border-radius:8px;padding:8px 16px;font-size:15px;transition:transform .1s,filter .1s;display:inline-flex;align-items:center;gap:6px}
#mg-harp .hp-btn:hover{filter:brightness(1.18)}#mg-harp .hp-btn:active{transform:scale(.96)}
#mg-harp .hp-btn.gold{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05;font-weight:bold}
#mg-harp .hp-btn.ghost{background:rgba(0,0,0,.3)}
#mg-harp .hp-btn img{height:22px}
#mg-harp .hp-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px;justify-content:center}
#mg-harp .hp-main{position:absolute;left:0;right:0;top:54px;bottom:0;display:grid;grid-template-columns:1fr minmax(320px,30%);gap:12px;padding:10px 16px 12px;z-index:2}
#mg-harp .hp-stage{position:relative;display:flex;align-items:flex-end;justify-content:center;min-height:0}
#mg-harp .hp-harp{position:relative;height:100%;max-height:100%;aspect-ratio:${HW}/${HH}}
#mg-harp .hp-harp>img{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 10px 18px rgba(0,0,0,.55));pointer-events:none}
#mg-harp .hp-harp>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;touch-action:none;cursor:pointer}
#mg-harp .hp-glow{filter:blur(3px)}
#mg-harp .hp-float{animation:hpFloat 1.1s ease-out forwards;transform-box:fill-box;transform-origin:center}
@keyframes hpFloat{0%{opacity:0;transform:translateY(0) scale(.6)}15%{opacity:1}100%{opacity:0;transform:translateY(-90px) scale(1.05)}}
#mg-harp .hp-burst{animation:hpBurst .5s ease-out forwards;transform-box:fill-box;transform-origin:center}
@keyframes hpBurst{0%{opacity:1;transform:scale(.4)}100%{opacity:0;transform:scale(1.5)}}
#mg-harp .hp-jt{font-size:22px;font-weight:bold;paint-order:stroke;stroke:#0b1a22;stroke-width:5px;animation:hpJt .7s ease-out forwards}
@keyframes hpJt{0%{opacity:0;transform:translateY(6px)}20%{opacity:1}100%{opacity:0;transform:translateY(-26px)}}
#mg-harp .hp-note text{font-size:25px;font-weight:bold;fill:#2a1b05;text-anchor:middle;dominant-baseline:central;pointer-events:none}
#mg-harp .hp-note.miss{transition:opacity .3s;opacity:0}
#mg-harp .hp-side{background:rgba(6,18,25,.8);border:1px solid rgba(227,181,82,.4);border-radius:12px;padding:12px 14px;overflow:auto;min-height:0;backdrop-filter:blur(3px);display:flex;flex-direction:column;gap:10px}
#mg-harp .hp-side>*{flex-shrink:0}
#mg-harp .hp-side h5{margin:2px 0 0;font-size:14px;color:#e3b552;letter-spacing:2px;font-weight:normal;display:flex;align-items:center;gap:6px}
#mg-harp .hp-side h5 img{height:26px}
#mg-harp .hp-side h5 small{margin-left:auto;color:#bfae8a;letter-spacing:0;font-size:12px}
#mg-harp .hp-hint{font-size:12.5px;color:#cdbb95;line-height:1.55;margin:0}
#mg-harp .hp-kb{display:flex;flex-direction:column;gap:4px}
#mg-harp .hp-kb .row{display:grid;grid-template-columns:44px repeat(7,1fr);gap:4px;align-items:center}
#mg-harp .hp-kb .lbl{font-size:12px;color:#bfae8a}
#mg-harp .hp-kb .k{background:rgba(255,255,255,.06);border:1px solid rgba(227,181,82,.28);border-radius:6px;text-align:center;padding:3px 0 2px;line-height:1.15;transition:background .08s}
#mg-harp .hp-kb .k b{display:block;font-size:14px;color:#f5e6c4}
#mg-harp .hp-kb .k span{font-size:10.5px;color:#bfae8a}
#mg-harp .hp-kb .k.c{border-color:rgba(224,96,90,.7)}#mg-harp .hp-kb .k.f{border-color:rgba(91,127,208,.8)}
#mg-harp .hp-kb .k.on{background:#e3b552}#mg-harp .hp-kb .k.on b,#mg-harp .hp-kb .k.on span{color:#2a1b05}
#mg-harp .hp-recbar{display:flex;align-items:center;gap:10px}
#mg-harp .hp-recbar .tm{font-variant-numeric:tabular-nums;color:#ff9a8a;font-size:14px}
#mg-harp .hp-list{display:flex;flex-direction:column;gap:6px}
#mg-harp .hp-item{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.05);border:1px solid rgba(227,181,82,.25);border-radius:10px;padding:6px 8px}
#mg-harp .hp-item img.disc{width:42px;height:42px}
#mg-harp .hp-item img.disc.spin{animation:hpSpin 2s linear infinite}
@keyframes hpSpin{to{transform:rotate(360deg)}}
#mg-harp .hp-item .tx{flex:1;min-width:0}
#mg-harp .hp-item .tx b{display:block;color:#f5e6c4;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mg-harp .hp-item .tx small{color:#bfae8a;font-size:12px}
#mg-harp .hp-item .hp-btn{padding:4px 10px;font-size:13px}
#mg-harp .chips{display:flex;gap:6px}
#mg-harp .chip{background:rgba(6,20,28,.72);border:1px solid rgba(227,181,82,.45);color:#f5e6c4;border-radius:18px;padding:4px 14px;font-size:13.5px}
#mg-harp .chip.on{background:#e3b552;color:#2a1b05;border-color:#e3b552;font-weight:bold}
#mg-harp .hp-hud{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#mg-harp .hp-hud div{background:rgba(255,255,255,.05);border:1px solid rgba(227,181,82,.25);border-radius:8px;padding:6px 8px;font-size:12px;color:#bfae8a}
#mg-harp .hp-hud b{display:block;font-size:20px;color:#f5e6c4}
@media (max-width:820px){#mg-harp .hp-main{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto}#mg-harp .hp-side{max-height:38vh}}
#mg-harp .prog{height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}
#mg-harp .prog i{display:block;height:100%;background:linear-gradient(90deg,#e3b552,#f6e7c4)}
#mg-harp .hp-pop{position:absolute;inset:0;background:rgba(3,10,14,.55);display:flex;align-items:center;justify-content:center;z-index:6;animation:hpFade .2s}
@keyframes hpFade{from{opacity:0}}
#mg-harp .hp-card{background:linear-gradient(180deg,#132a35,#0c1d25);border:1.5px solid #e3b552;border-radius:14px;padding:22px 26px;min-width:340px;max-width:min(680px,92vw);max-height:86vh;overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.6);text-align:center}
#mg-harp .hp-card h3{margin:0 0 6px;color:#e3b552;font-size:22px;letter-spacing:2px}
#mg-harp .hp-card p{margin:6px 0;line-height:1.6}
#mg-harp .stars{font-size:34px;letter-spacing:6px;margin:4px 0}
#mg-harp .stars .off{filter:grayscale(1) brightness(.5)}
#mg-harp .mode2{display:flex;gap:16px;justify-content:center;margin:16px 0 8px;flex-wrap:wrap}
#mg-harp .mode2 button{width:230px;padding:14px;border-radius:12px;border:1.5px solid #e3b552;background:rgba(255,255,255,.05);color:#f5e6c4;text-align:left;display:flex;gap:10px;align-items:center}
#mg-harp .mode2 button:hover{background:rgba(227,181,82,.15)}
#mg-harp .mode2 img{width:54px;height:54px;object-fit:contain;flex:none}
#mg-harp .mode2 b{display:block;font-size:18px;color:#e3b552;margin-bottom:3px}
#mg-harp .mode2 span{font-size:12.5px;line-height:1.5;color:#d9c9a5}
#mg-harp input.nm{background:rgba(0,0,0,.35);border:1px solid #e3b552;border-radius:6px;color:#f5e6c4;padding:7px 10px;font-size:15px;width:240px;font-family:inherit;text-align:center}
#mg-harp .hp-toast{position:absolute;left:50%;top:70px;transform:translateX(-50%);background:rgba(8,22,30,.92);border:1px solid #e3b552;border-radius:20px;padding:7px 18px;z-index:7;font-size:14px;animation:hpFade .2s;pointer-events:none}
#mg-harp .hp-count{position:absolute;left:0;right:0;top:38%;text-align:center;font-size:90px;font-weight:bold;color:#f6e7c4;text-shadow:0 4px 18px rgba(0,0,0,.7);pointer-events:none;z-index:3}
`;

// ---------- state ----------
let root = null, st = null, raf = 0;
export const harpOpen = () => !!root;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));
const fmt = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function openHarp() {
  if (root) return;
  if (!document.getElementById('mg-harp-css')) { const s = el('style'); s.id = 'mg-harp-css'; s.textContent = CSS; document.head.append(s); }
  root = el('div'); root.id = 'mg-harp';
  document.body.append(root);
  st = { mode: null, coins: lsGet(COIN_KEY, 0), amp: new Float32Array(21), ph: new Float32Array(21), timers: [], rec: null, playing: null, game: null, diff: 'easy' };
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKeyUp, true);
  sound();
  menu();
  const loop = (now) => { if (!root) return; frame(now); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
}
function closeHarp() {
  if (!root) return;
  stopAll();
  removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true);
  cancelAnimationFrame(raf);
  const r = root;
  setTimeout(() => { r.remove(); root = null; st = null; }, 0);
}
function stopAll() {
  st.timers.forEach(clearTimeout); st.timers = [];
  st.rec = null; st.playing = null; st.game = null;
}
function onKey(e) {
  if (e.code === 'Escape') {
    e.stopPropagation();
    const pop = root.querySelector('.hp-pop[data-esc]');
    if (pop) pop.remove(); else if (st.mode) menu(); else closeHarp();
    return;
  }
  if (document.activeElement?.tagName === 'INPUT') return;
  const i = KEY_OF[e.code];
  if (i == null || !st.mode) return;
  e.preventDefault(); e.stopPropagation();
  if (e.repeat) return;
  pluck(i, { user: true });
  root.querySelector(`.hp-kb [data-k="${i}"]`)?.classList.add('on');
}
function onKeyUp(e) { const i = KEY_OF[e.code]; if (i != null) root?.querySelector(`.hp-kb [data-k="${i}"]`)?.classList.remove('on'); }
function toast(msg) { root.querySelector('.hp-toast')?.remove(); const t = el('div', 'hp-toast', msg); root.append(t); setTimeout(() => t.remove(), 1600); }
function topbar(title) {
  return `<div class="hp-top"><span class="hp-title">✦ ${title} ✦</span><span class="hp-sp"></span>
    <span class="hp-coin">🪙 <b data-coins>${st.coins}</b></span>
    ${st.mode ? `<button class="hp-btn ghost" data-a="menu">${T('换模式', 'Modes')}</button>` : ''}
    <button class="hp-btn hp-x ghost" data-a="close" title="Esc">✕</button></div>`;
}
function wireTop() {
  root.querySelector('[data-a=close]').onclick = () => closeHarp();
  const m = root.querySelector('[data-a=menu]'); if (m) m.onclick = () => menu();
}

// ---------- mode menu ----------
function menu() {
  stopAll();
  st.mode = null;
  root.innerHTML = topbar(T('晨星号的竖琴', "The Morning Star's Harp")) + stageHTML() + `
    <div class="hp-pop" style="background:rgba(3,10,14,.35)"><div class="hp-card">
      <div style="display:flex;gap:16px;align-items:center;text-align:left">
        <img src="assets/portraits/npc_bartender_chibi.png" style="height:130px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5))">
        <div><h3 style="text-align:left">${T('阿哲', 'Zhe')}</h3>
        <p>${T('这架竖琴是晨星号的乐师留下的，音色还和当年一样。<br>想自己随便弹弹，还是跟着曲谱练一首？', 'This harp belonged to the Morning Star\'s musician — it still sounds the way it did.<br>Play whatever you like, or follow a score?')}</p></div>
      </div>
      <div class="mode2">
        <button data-m="free"><img src="${A}rec.png"><div><b>${T('自由弹奏', 'Free Play')}</b><span>${T('键盘三排是低、中、高音，也能用鼠标划过琴弦。弹好的曲子可以录成唱片。', 'Three keyboard rows = low, middle, high. Or sweep the strings with the mouse. Record your tune as a disc.')}</span></div></button>
        <button data-m="song"><img src="${A}score.png"><div><b>${T('跟谱演奏', 'Play a Score')}</b><span>${T('音符沿着琴弦落下来，落到光点上时按对应的键。', 'Notes fall down the strings — press the key as each reaches the glowing line.')}</span></div></button>
      </div>
    </div></div>`;
  wireTop(); wireStage();
  root.querySelector('[data-m=free]').onclick = () => startFree();
  root.querySelector('[data-m=song]').onclick = () => songMenu();
  const mp = root.querySelector('.hp-pop'); mp.addEventListener('click', (e) => { if (e.target === mp) closeHarp(); });   // tap outside the card to leave
}

// ---------- the harp (shared) ----------
function stageHTML() {
  const strings = STR.map((s) => `<path data-glow="${s.i}" class="hp-glow" stroke="${strColor(s.i)}" stroke-width="7" fill="none" opacity="0" d="M${s.x} ${s.y0} L${s.x} ${s.y1}"/>
    <path data-s="${s.i}" stroke="${strColor(s.i)}" stroke-width="${(3 - s.i * 0.07).toFixed(2)}" stroke-linecap="round" fill="none" opacity=".92" d="M${s.x} ${s.y0} L${s.x} ${s.y1}"/>`).join('');
  return `<div class="hp-main"><div class="hp-stage"><div class="hp-harp"><img src="${A}harp.png">
      <svg viewBox="0 0 ${HW} ${HH}" data-svg>${strings}<g data-judge></g><g data-notes></g><g data-fx></g></svg></div></div>
    <div class="hp-side" data-side></div></div>`;
}
function wireStage() {
  const svg = root.querySelector('[data-svg]');
  let held = false, last = null;
  const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return p; };
  const hit = (p) => {
    const i = Math.round((p.x - STR[0].x) / GAP);
    if (i < 0 || i > 20) return null;
    const s = STR[i];
    return Math.abs(p.x - s.x) <= GAP * 0.55 && p.y >= s.y0 - 14 && p.y <= s.y1 + 14 ? i : null;
  };
  svg.addEventListener('pointerdown', (e) => {
    if (!st.mode) return;
    e.preventDefault(); svg.setPointerCapture(e.pointerId);
    held = true; last = hit(at(e));
    if (last != null) pluck(last, { user: true });
  });
  svg.addEventListener('pointermove', (e) => {
    if (!held) return;
    const i = hit(at(e));
    if (i == null || i === last) return;
    if (last != null) { const d = Math.sign(i - last); for (let k = last + d; k !== i; k += d) pluck(k, { user: true, soft: true }); }  // a sweep plays every string it crosses
    pluck(i, { user: true });
    last = i;
  });
  const up = () => { held = false; last = null; };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
}
function pluck(i, { user = false, soft = false, auto = false } = {}) {
  tone(i, auto ? 0.3 : soft ? 0.42 : 0.55);
  st.amp[i] = Math.max(st.amp[i], auto ? 0.5 : 1); st.ph[i] = 0;
  if (!user) return;
  if (st.rec) st.rec.ev.push([Math.round(performance.now() - st.rec.t0), i]);
  if (st.mode === 'free') floatNote(i);
  if (st.game) judgeHit(i);
}
function floatNote(i) {
  const s = STR[i], fx = root.querySelector('[data-fx]'); if (!fx) return;
  const k = 1 + Math.floor(i / 7), sz = 34;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', `translate(${s.x + (Math.random() * 16 - 8)} ${(s.y0 + s.y1) / 2})`);
  g.innerHTML = `<image class="hp-float" href="${A}note_${k}.png" x="${-sz / 2}" y="${-sz / 2}" width="${sz}" height="${sz}"/>`;
  fx.append(g); setTimeout(() => g.remove(), 1150);
  if (fx.childElementCount > 40) fx.firstElementChild.remove();
}
// every frame: vibrating strings, falling notes, playback
function frame(now) {
  const dt = Math.min(0.05, (now - (st.last || now)) / 1000); st.last = now;
  for (let i = 0; i < 21; i++) {
    if (st.amp[i] < 0.002) continue;
    st.amp[i] *= Math.exp(-dt * 3.2); st.ph[i] += dt;
    const s = STR[i], off = st.amp[i] * 4.5 * Math.sin(st.ph[i] * (70 - i));
    const path = root.querySelector(`[data-s="${i}"]`), glow = root.querySelector(`[data-glow="${i}"]`);
    if (!path) continue;
    const d = st.amp[i] < 0.002 ? `M${s.x} ${s.y0} L${s.x} ${s.y1}` : `M${s.x} ${s.y0} Q${s.x + off} ${(s.y0 + s.y1) / 2} ${s.x} ${s.y1}`;
    path.setAttribute('d', d); glow.setAttribute('d', d); glow.setAttribute('opacity', Math.min(0.9, st.amp[i]).toFixed(2));
  }
  if (st.rec) { const t = root.querySelector('[data-rectime]'); if (t) t.textContent = '● ' + fmt(now - st.rec.t0); if (now - st.rec.t0 > 180000) stopRec(); }
  if (st.game) gameFrame(now);
}

// ---------- free play ----------
function kbHTML() {
  const row = (lbl, from) => `<div class="row"><span class="lbl">${lbl}</span>${[0, 1, 2, 3, 4, 5, 6].map((j) => { const i = from + j; return `<div class="k ${j === 0 ? 'c' : j === 3 ? 'f' : ''}" data-k="${i}"><b>${LETTER[i]}</b><span>${SOLF[j]}</span></div>`; }).join('')}</div>`;
  return `<div class="hp-kb">${row(T('高音', 'High'), 14)}${row(T('中音', 'Mid'), 7)}${row(T('低音', 'Low'), 0)}</div>`;
}
function startFree() {
  stopAll();
  st.mode = 'free';
  root.innerHTML = topbar(T('自由弹奏', 'Free Play')) + stageHTML();
  wireTop(); wireStage();
  sideFree();
}
function sideFree() {
  const side = root.querySelector('[data-side]'), recs = lsGet(REC_KEY, []);
  side.innerHTML = `<h5>${T('键盘', 'Keys')}<small>${T('红弦是 do，蓝弦是 fa', 'red = do, blue = fa')}</small></h5>
    ${kbHTML()}
    <p class="hp-hint">${T('按住鼠标从琴弦上划过去，可以弹出一串滑音。', 'Hold the mouse and sweep across the strings for a glissando.')}</p>
    <div class="hp-recbar">${st.rec
      ? `<button class="hp-btn gold" data-a="stop">⏹ ${T('停止录制', 'Stop')}</button><span class="tm" data-rectime>● 0:00</span>`
      : `<button class="hp-btn" data-a="rec"><img src="${A}rec.png">${T('录制', 'Record')}</button><span class="hp-hint">${T('录下你弹的曲子，做成唱片', 'Record your tune as a disc')}</span>`}</div>
    <h5><img src="${A}gramophone.png">${T('唱片架', 'Record Shelf')}<small>${recs.length}/20</small></h5>
    <div class="hp-list">${recs.length ? recs.map((r, k) => `<div class="hp-item"><img class="disc${st.playing?.k === k ? ' spin' : ''}" src="${A}disc_${r.disc}.png">
        <div class="tx"><b>${esc(r.name)}</b><small>${fmt(r.len)} · ${r.ev.length} ${T('个音', 'notes')}</small></div>
        <button class="hp-btn ghost" data-play="${k}">${st.playing?.k === k ? '⏹' : '▶'}</button><button class="hp-btn ghost" data-del="${k}">✕</button></div>`).join('')
      : `<p class="hp-hint">${T('还没有唱片。点「录制」，弹完再点「停止」。', 'No discs yet. Press Record, play, then Stop.')}</p>`}</div>`;
  side.querySelector('[data-a=rec]')?.addEventListener('click', () => { stopPlayback(); st.rec = { t0: performance.now(), ev: [] }; play('click', { vol: 0.5 }); sideFree(); });
  side.querySelector('[data-a=stop]')?.addEventListener('click', stopRec);
  side.querySelectorAll('[data-play]').forEach((b) => b.onclick = () => { const k = +b.dataset.play; if (st.playing?.k === k) stopPlayback(); else playback(k); sideFree(); });
  side.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { const list = lsGet(REC_KEY, []); stopPlayback(); list.splice(+b.dataset.del, 1); lsSet(REC_KEY, list); sideFree(); });
}
function stopRec() {
  const r = st.rec; st.rec = null;
  if (!r || !r.ev.length) { toast(T('什么都没弹，没有录下来', 'Nothing played — nothing recorded')); sideFree(); return; }
  const list = lsGet(REC_KEY, []);
  const pop = el('div', 'hp-pop'); pop.dataset.esc = '1';
  const disc = ['pink', 'gold', 'aqua'][list.length % 3];
  pop.innerHTML = `<div class="hp-card"><img src="${A}disc_${disc}.png" style="width:120px">
    <h3>${T('录好了！', 'Recorded!')}</h3><p>${fmt(r.ev[r.ev.length - 1][0] + 600)} · ${r.ev.length} ${T('个音', 'notes')}</p>
    <p>${T('给这张唱片起个名字：', 'Name this disc:')}<br><input class="nm" maxlength="16" value="${T('我的曲子', 'My Tune')} No.${list.length + 1}"></p>
    <div style="margin-top:12px;display:flex;gap:10px;justify-content:center"><button class="hp-btn gold" data-a="keep">${T('放上唱片架', 'Put on the shelf')}</button><button class="hp-btn" data-a="drop">${T('不要了', 'Discard')}</button></div></div>`;
  root.append(pop);
  pop.querySelector('[data-a=keep]').onclick = () => {
    if (list.length >= 20) list.pop();
    list.unshift({ name: pop.querySelector('.nm').value.trim() || T('我的曲子', 'My Tune'), ev: r.ev, len: r.ev[r.ev.length - 1][0] + 600, disc, at: Date.now() });
    lsSet(REC_KEY, list); pop.remove(); play('pageFlip', { vol: 0.5 }); toast(T('放上唱片架了', 'On the shelf')); sideFree();
  };
  pop.querySelector('[data-a=drop]').onclick = () => { pop.remove(); sideFree(); };
  sideFree();
}
function playback(k) {
  stopPlayback();
  const r = lsGet(REC_KEY, [])[k]; if (!r) return;
  st.playing = { k };
  for (const [t, i] of r.ev) st.timers.push(setTimeout(() => { if (root && st.playing?.k === k) { pluck(i); floatNote(i); } }, t));
  st.timers.push(setTimeout(() => { if (root && st.playing?.k === k) { st.playing = null; if (st.mode === 'free') sideFree(); } }, r.len + 400));
}
function stopPlayback() { st.timers.forEach(clearTimeout); st.timers = []; st.playing = null; }

// ---------- play a score ----------
function songMenu() {
  stopAll();
  st.mode = 'song';
  root.innerHTML = topbar(T('跟谱演奏', 'Play a Score')) + stageHTML();
  wireTop(); wireStage();
  sideSongs();
}
function sideSongs() {
  const side = root.querySelector('[data-side]'), best = lsGet(BEST_KEY, {});
  side.innerHTML = `<h5><img src="${A}score.png">${T('曲谱', 'Scores')}<small>${T('音符落到光点时按键', 'press as notes reach the dots')}</small></h5>
    <div class="chips">${Object.entries(DIFF).map(([k, d]) => `<button class="chip${st.diff === k ? ' on' : ''}" data-d="${k}">${d.n}</button>`).join('')}</div>
    <div class="hp-list">${SONGS.map((s) => { const b = best[s.id + ':' + st.diff]; const c = chart(s);
      return `<div class="hp-item"><img class="disc" src="${A}disc_${s.disc}.png"><div class="tx"><b>${s.n}</b><small>${c.notes.length} ${T('个音', 'notes')} · ${fmt(c.len * 1000)}${b ? ` · ${'⭐'.repeat(b.stars)} ${b.score}` : ''}</small></div>
        <button class="hp-btn gold" data-song="${s.id}">${T('开始', 'Play')}</button></div>`; }).join('')}</div>
    <h5>${T('键盘', 'Keys')}</h5>${kbHTML()}`;
  side.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { st.diff = b.dataset.d; sideSongs(); });
  side.querySelectorAll('[data-song]').forEach((b) => b.onclick = () => startSong(b.dataset.song));
}
function startSong(id) {
  const song = SONG[id], c = chart(song), D = DIFF[st.diff];
  const lead = D.fall + 1.2;
  st.game = { song, D, notes: c.notes.map((n) => ({ ...n, t: n.t + lead })), bass: c.bass.map((n) => ({ ...n, t: n.t + lead })), end: c.len + lead + 1.2,
    t0: performance.now(), score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, done: false, hud: '' };
  // the judge line: a glowing curve through every string's hit point
  root.querySelector('[data-judge]').innerHTML = `<polyline points="${STR.map((s) => `${s.x},${s.yj}`).join(' ')}" fill="none" stroke="#ffe6a8" stroke-width="3" opacity=".55" class="hp-glow"/>
    ${STR.map((s) => `<circle cx="${s.x}" cy="${s.yj}" r="3.6" fill="#fff4d0" opacity=".9"/>`).join('')}`;
  root.querySelector('[data-notes]').innerHTML = '';
  const side = root.querySelector('[data-side]');
  side.innerHTML = `<h5><img src="${A}disc_${song.disc}.png">${song.n}<small>${D.n}</small></h5>
    <div class="prog"><i data-prog style="width:0"></i></div>
    <div class="hp-hud"><div>${T('分数', 'Score')}<b data-h="score">0</b></div><div>${T('连击', 'Combo')}<b data-h="combo">0</b></div>
      <div>Perfect<b data-h="perfect" style="color:#ffe27a">0</b></div><div>Good<b data-h="good" style="color:#9fe0ff">0</b></div>
      <div>Miss<b data-h="miss" style="color:#ff9a8a">0</b></div><div>${T('最大连击', 'Best combo')}<b data-h="maxCombo">0</b></div></div>
    <button class="hp-btn ghost" data-a="quit">${T('退出这首', 'Quit song')}</button>
    <h5>${T('键盘', 'Keys')}</h5>${kbHTML()}`;
  side.querySelector('[data-a=quit]').onclick = () => songMenu();
  // 3-2-1
  const cnt = el('div', 'hp-count', '3'); root.querySelector('.hp-stage').append(cnt);
  [1, 2].forEach((k) => st.timers.push(setTimeout(() => { cnt.textContent = String(3 - k); }, k * 400)));
  st.timers.push(setTimeout(() => cnt.remove(), 1200));
  play('bell', { vol: 0.4 });
}
function gameFrame(now) {
  const g = st.game, t = (now - g.t0) / 1000, D = g.D;
  if (root.querySelector('.hp-pop')) { g.t0 += now - (g.pause || now); g.pause = now; return; }   // paused behind a popup
  g.pause = now;
  const layer = root.querySelector('[data-notes]'); if (!layer) return;
  for (const b of g.bass) if (!b.done && t >= b.t) { b.done = true; pluck(b.s, { auto: true }); }
  for (const n of g.notes) {
    if (n.hit || n.missed) continue;
    const ahead = n.t - t;
    if (ahead > D.fall) break;
    if (!n.el) {
      const sz = 56, s = STR[n.s];
      n.el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      n.el.setAttribute('class', 'hp-note');
      n.el.innerHTML = `<image href="${A}note_${4 + Math.floor(n.s / 7)}.png" x="${-sz / 2}" y="${-sz / 2}" width="${sz}" height="${sz}"/><text>${LETTER[n.s]}</text>`;
      n.x = s.x; n.yj = s.yj;
      layer.append(n.el);
    }
    const p = 1 - ahead / D.fall, y = n.yj - 560 * (1 - p);
    n.el.setAttribute('transform', `translate(${n.x} ${y.toFixed(1)})`);
    n.el.setAttribute('opacity', Math.min(1, p / 0.2).toFixed(2));
    if (-ahead > D.good) { n.missed = true; g.miss++; g.combo = 0; n.el.classList.add('miss'); const e = n.el; setTimeout(() => e.remove(), 320); judgeText(n.s, 'Miss', '#ff9a8a'); }
  }
  const hud = `${g.score}|${g.combo}|${g.perfect}|${g.good}|${g.miss}`;
  if (hud !== g.hud) {
    g.hud = hud;
    for (const k of ['score', 'combo', 'perfect', 'good', 'miss', 'maxCombo']) { const e = root.querySelector(`[data-h="${k}"]`); if (e) e.textContent = g[k]; }
  }
  const pr = root.querySelector('[data-prog]'); if (pr) pr.style.width = Math.min(100, (t / g.end) * 100) + '%';
  if (!g.done && t > g.end && g.notes.every((n) => n.hit || n.missed)) { g.done = true; finishSong(); }
}
function judgeHit(i) {
  const g = st.game, t = (performance.now() - g.t0) / 1000;
  let best = null;
  for (const n of g.notes) {
    if (n.hit || n.missed || n.s !== i) continue;
    const d = Math.abs(t - n.t);
    if (d <= g.D.good && (!best || d < best.d)) best = { n, d };
    if (n.t - t > g.D.good) break;
  }
  if (!best) return;
  const { n, d } = best;
  n.hit = true; n.el?.remove();
  const perfect = d <= g.D.perfect;
  g.combo++; g.maxCombo = Math.max(g.maxCombo, g.combo);
  if (perfect) { g.perfect++; g.score += 100 + Math.min(50, g.combo * 2); } else { g.good++; g.score += 60 + Math.min(30, g.combo); }
  burst(i, perfect);
  judgeText(i, perfect ? 'Perfect' : 'Good', perfect ? '#ffe27a' : '#9fe0ff');
  if (g.combo > 0 && g.combo % 10 === 0) comboFlower(g.combo);
}
function burst(i, perfect) {
  const s = STR[i], fx = root.querySelector('[data-fx]'); if (!fx) return;
  const sz = perfect ? 96 : 76;
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  e.setAttribute('transform', `translate(${s.x} ${s.yj})`);
  e.innerHTML = `<image class="hp-burst" href="${A}note_${perfect ? 7 : 8}.png" x="${-sz / 2}" y="${-sz / 2}" width="${sz}" height="${sz}"/>`;
  fx.append(e); setTimeout(() => e.remove(), 520);
}
function judgeText(i, txt, color) {
  const s = STR[i], fx = root.querySelector('[data-fx]'); if (!fx) return;
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  e.setAttribute('transform', `translate(${s.x} ${s.yj - 30})`);
  e.innerHTML = `<text class="hp-jt" text-anchor="middle" fill="${color}">${txt}</text>`;
  fx.append(e); setTimeout(() => e.remove(), 720);
}
function comboFlower(n) {
  const fx = root.querySelector('[data-fx]'); if (!fx) return;
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  e.setAttribute('transform', `translate(${HW * 0.55} ${HH * 0.12})`);
  e.innerHTML = `<image class="hp-burst" href="${A}note_9.png" x="-60" y="-60" width="120" height="120"/><text class="hp-jt" text-anchor="middle" fill="#ffd6f0" y="8">${n} Combo!</text>`;
  fx.append(e); setTimeout(() => e.remove(), 720);
  play('pluck', { vol: 0.3 });
}
function finishSong() {
  const g = st.game, n = g.notes.length;
  const acc = (g.perfect + g.good * 0.6) / n;
  const stars = acc >= 0.9 && g.miss <= 1 ? 3 : acc >= 0.75 ? 2 : acc >= 0.5 ? 1 : 0;
  const coins = stars ? Math.round(n * acc * 0.35) + stars * 4 : 0;
  st.coins += coins; lsSet(COIN_KEY, st.coins);
  const cEl = root.querySelector('[data-coins]'); if (cEl) cEl.textContent = st.coins;
  const best = lsGet(BEST_KEY, {}), key = g.song.id + ':' + st.diff, rec = !best[key] || g.score > best[key].score;
  if (rec) { best[key] = { score: g.score, stars }; lsSet(BEST_KEY, best); }
  play(stars === 3 ? 'spinWin' : stars ? 'bell' : 'wrong', { vol: 0.5 });
  const say = stars === 3 ? T('和我记忆里的琴声一模一样……谢谢你。', 'Just like the harp I remember… thank you.') : stars === 2 ? T('弹得真好听，再熟一点就完美了。', 'Lovely. A little more practice and it\'s perfect.') : stars === 1 ? T('旋律出来了！节奏再跟紧一点。', 'The melody is there! Keep closer to the beat.') : T('别急，先选「简单」慢慢来。', 'No rush — try Easy first.');
  const pop = el('div', 'hp-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="hp-card"><img src="${A}trophy.png" style="width:96px">
    <h3>${g.song.n}</h3><div class="stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
    <p style="font-size:20px">${T('分数', 'Score')} <b style="color:#e3b552">${g.score}</b> ${rec ? `<span style="color:#9fe0a5;font-size:14px">${T('新纪录！', 'New best!')}</span>` : ''}</p>
    <p>Perfect ${g.perfect} · Good ${g.good} · Miss ${g.miss} · ${T('最大连击', 'Best combo')} ${g.maxCombo}</p>
    <p>${T('获得', 'Earned')} <b style="color:#e3b552">🪙 ${coins}</b></p>
    <p><b style="color:#e3b552">${T('阿哲', 'Zhe')}：</b>${say}</p>
    <div style="margin-top:12px;display:flex;gap:10px;justify-content:center"><button class="hp-btn gold" data-a="again">${T('再弹一次', 'Play again')}</button><button class="hp-btn" data-a="list">${T('选别的曲子', 'Other songs')}</button></div></div>`;
  root.append(pop);
  pop.querySelector('[data-a=again]').onclick = () => { pop.remove(); const id = g.song.id; songMenu(); startSong(id); };
  pop.querySelector('[data-a=list]').onclick = () => { pop.remove(); songMenu(); };
  pop.addEventListener('click', (e) => { if (e.target === pop) { pop.remove(); songMenu(); } });
}

// for testing in the console
export const _harp = { STR, SONGS, chart, pluck, get st() { return st; } };
