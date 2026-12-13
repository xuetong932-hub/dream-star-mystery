// 星光酒廊的钢琴 · 钢琴小游戏 (free-explore mode only; sit at the lounge piano and press F).
// Same idea as the harp: 自由弹奏 (play anything — mouse or two keyboard rows, Space is the sustain
// pedal — and record it as a disc) and 跟谱演奏 (bars fall onto the keys; press as each one lands).
// 32 keys, C3–G5. The piano voice is synthesised (additive partials + hammer noise) — no audio files.
// Art: assets/minigame/piano/ (cut by 小游戏/工具/cut_piano.py); discs, gramophone from the harp's set.
import { T } from '../i18n.js';
import { play, audioOut } from '../sfx.js';

const A = 'assets/minigame/piano/', H = 'assets/minigame/harp/', P = 'assets/portraits/';
const LO = 48, HI = 79;                                   // C3 … G5
const BLACK = new Set([1, 3, 6, 8, 10]);
const isBlack = (m) => BLACK.has(m % 12);
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SOLF = { 0: 'do', 2: 're', 4: 'mi', 5: 'fa', 7: 'sol', 9: 'la', 11: 'si' };
const midiOf = (nm) => { const m = /^([A-G]#?)(\d)$/.exec(nm); return NAMES.indexOf(m[1]) + (+m[2] + 1) * 12; };   // 'C4' → 60
const freq = (m) => 440 * 2 ** ((m - 69) / 12);
// two rows of the computer keyboard; C4–E4 sit on both rows
const KEYMAP = {
  KeyZ: 48, KeyS: 49, KeyX: 50, KeyD: 51, KeyC: 52, KeyV: 53, KeyG: 54, KeyB: 55, KeyH: 56, KeyN: 57, KeyJ: 58, KeyM: 59,
  Comma: 60, KeyL: 61, Period: 62, Semicolon: 63, Slash: 64,
  KeyQ: 60, Digit2: 61, KeyW: 62, Digit3: 63, KeyE: 64, KeyR: 65, Digit5: 66, KeyT: 67, Digit6: 68, KeyY: 69, Digit7: 70, KeyU: 71,
  KeyI: 72, Digit9: 73, KeyO: 74, Digit0: 75, KeyP: 76, BracketLeft: 77, Equal: 78, BracketRight: 79,
};
const SHOW = { Comma: ',', Period: '.', Slash: '/', Semicolon: ';', BracketLeft: '[', BracketRight: ']', Equal: '=' };
const LABEL = {};                                         // midi → the key shown on it (the upper row wins for C4–E4)
for (const [code, m] of Object.entries(KEYMAP)) LABEL[m] = SHOW[code] || code.replace(/^Key|^Digit/, '');   // the upper row comes last, so it wins

const COIN_KEY = 'dreamship.bar.coins.v1', REC_KEY = 'dreamship.piano.records.v1', BEST_KEY = 'dreamship.piano.best.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };

// ---------- songs (all public domain) ----------
// mel: "Note:beats" (default 1), "R" = rest, "A3+C4" = notes together. bass: soft left hand, either
// { step, at, r: 'C G …' } (roots in octave 3 every `step` beats) or { at: '8:A3 14:E3 …' } (beat:note).
const SONGS = [
  { id: 'twinkle', n: T('小星星', 'Twinkle, Twinkle'), lv: 1, bpm: 100,
    mel: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2',
    bass: { step: 2, at: 0, r: 'C C F C F C G C C F C G C F C G C C F C F C G C' } },
  { id: 'joy', n: T('欢乐颂', 'Ode to Joy'), lv: 1, bpm: 108,
    mel: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2 D4 D4 E4 C4 D4 E4:.5 F4:.5 E4 C4 D4 E4:.5 F4:.5 E4 D4 C4 D4 G3:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2',
    bass: { step: 2, at: 0, r: 'C C G G C C G G C C G G C C G C G C G C G C C G C C G G C C G C' } },
  { id: 'elise', n: T('致爱丽丝', 'Für Elise'), lv: 2, bpm: 150,
    mel: 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 G#4 B4 C5:2 R E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 C5 B4 A4:3',
    bass: { at: '8:A3 14:E3 20:A3 32:A3 38:E3 44:A3' } },
  { id: 'canon', n: T('卡农', 'Canon in D'), lv: 2, bpm: 72,
    mel: 'E5:2 D5:2 C5:2 B4:2 A4:2 G4:2 A4:2 B4:2 C5:2 B4:2 A4:2 G4:2 F4:2 E4:2 F4:2 G4:2 C5:.5 E5:.5 G5:.5 E5:.5 B4:.5 D5:.5 G5:.5 D5:.5 A4:.5 C5:.5 E5:.5 C5:.5 G4:.5 B4:.5 E5:.5 B4:.5 A4:.5 C5:.5 F5:.5 C5:.5 G4:.5 C5:.5 E5:.5 C5:.5 A4:.5 C5:.5 F5:.5 C5:.5 B4:.5 D5:.5 G5:.5 D5:.5 C5:4',
    bass: { step: 2, at: 0, r: 'C G A E F C F G C G A E F C F G C G A E F C F G C' } },
  { id: 'minuet', n: T('G 大调小步舞曲', 'Minuet in G'), lv: 2, bpm: 112,
    mel: 'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 F#4 G4:.5 A4:.5 B4:.5 G4:.5 A4:3',
    bass: { step: 3, at: 0, r: 'G G C G A G D D' } },
  { id: 'gnossi', n: T('裸体歌舞 第一号', 'Gymnopédie No. 1'), lv: 1, bpm: 76,
    mel: 'F#4 A4 G4 F#4 C#4 B3 C#4 D4 A3 F#3:3 F#4 A4 G4 F#4 C#4 B3 C#4 D4 A3 C#4:3 F#4:3 E4:3 D4:3 C#4:3 B3:3 C#4:1.5 D4:1.5 E4:3 A3:3 E4:3 F#4:6',
    bass: { step: 3, at: 0, r: 'G D G D G D G D G D G D G D G D G D G' } },
  { id: 'turkish', n: T('土耳其进行曲', 'Rondo alla Turca'), lv: 3, bpm: 100,
    mel: 'B3:.25 A3:.25 G#3:.25 A3:.25 C4:2 D4:.25 C4:.25 B3:.25 C4:.25 E4:2 F4:.25 E4:.25 D#4:.25 E4:.25 B4:.25 A4:.25 G#4:.25 A4:.25 B4:.25 A4:.25 G#4:.25 A4:.25 C5:2 A4:.5 C5:.5 B4:.5 A4:.5 G4:.5 A4:.5 B4:.5 A4:.5 G4:.5 A4:.5 B4:.5 A4:.5 G4:.5 F#4:.5 E4:2',
    bass: { step: 2, at: 1, r: 'A A A A A E A E A E' } },
  { id: 'jingle', n: T('铃儿响叮当', 'Jingle Bells'), lv: 1, bpm: 126,
    mel: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 G4 G4 F4 D4 C4:4',
    bass: { step: 2, at: 0, r: 'C C C C C C C C F F C C G G G G C C C C C C C C F F C C G G C C' } },
  { id: 'moon', n: T('月光奏鸣曲', 'Moonlight Sonata'), lv: 3, bpm: 56,
    mel: [
      'G#3 C#4 E4 '.repeat(4), 'A3 C#4 E4 '.repeat(2), 'A3 D4 F#4 '.repeat(2), 'G#3 C4 F#4 G#3 C#4 E4 G#3 C#4 D#4 F#3 C4 D#4 ', 'E3 G#3 C#4 '.repeat(4),
      'G#3+G#4 C#4 E4 G#3 C#4 E4 G#3+G#4 C#4 E4 G#3 C#4 E4 ', 'A3+A4 C#4 E4 A3 C#4 E4 A3+F#4 D4 F#4 A3 D4 F#4 ',
    ].join('').trim().split(/\s+/).map((n) => n + ':.3333').join(' ') + ' G#3+C#4+E4:4',
    bass: { at: '' } },
];
const SONG = Object.fromEntries(SONGS.map((s) => [s.id, s]));
function chart(song, tempo = 1) {
  const spb = 60 / (song.bpm * tempo), notes = []; let beat = 0;
  for (const tok of song.mel.split(/\s+/)) {
    const [nm, len] = tok.split(':'); const b = len ? +len : 1;
    if (nm !== 'R') for (const p of nm.split('+')) notes.push({ t: beat * spb, m: midiOf(p), d: b * spb });
    beat += b;
  }
  const B = song.bass;
  const bass = B.step ? B.r.split(/\s+/).map((r, k) => ({ t: (B.at + k * B.step) * spb, m: midiOf(r + '3'), d: B.step * spb }))
    : B.at.split(/\s+/).filter(Boolean).map((x) => { const [b, nm] = x.split(':'); return { t: +b * spb, m: midiOf(nm), d: 2 * spb }; });
  return { notes, bass, len: beat * spb };
}
const DIFF = {
  easy: { n: T('简单', 'Easy'), fall: 2.4, perfect: 0.07, good: 0.17 },
  normal: { n: T('普通', 'Normal'), fall: 1.6, perfect: 0.055, good: 0.13 },
};

// ---------- sound: additive piano partials + a little hammer noise + room reverb ----------
let snd = null;
const bufs = new Map(), voices = new Map();
function sound() {
  if (snd) return snd;
  const o = audioOut(); if (!o) return null;
  const { ac, bus } = o;
  const dry = ac.createGain(); dry.gain.value = 0.9; dry.connect(bus);
  const rev = ac.createConvolver(), wet = ac.createGain(); wet.gain.value = 0.26;
  const len = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
  rev.buffer = ir; rev.connect(wet); wet.connect(bus);
  snd = { ac, dry, rev };
  return snd;
}
function pianoBuf(ac, m) {
  if (bufs.has(m)) return bufs.get(m);
  const sr = ac.sampleRate, f = freq(m), hi = (m - LO) / (HI - LO);
  const tau = 2.6 - 1.8 * hi;                              // decay of the fundamental (s)
  const len = Math.floor(sr * Math.min(4.5, tau * 2.4)), buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const B = 0.00035, NP = Math.max(4, Math.min(12, Math.floor(5000 / f)));
  for (let n = 1; n <= NP; n++) {
    const fn = n * f * Math.sqrt(1 + B * n * n);
    if (fn > sr / 2.2) break;
    const amp = (n === 1 ? 1 : 0.9 / n ** 1.15) * (n === 2 ? 1.25 : 1), tn = tau / (1 + 0.55 * (n - 1));
    for (const det of n <= 3 ? [-0.0006, 0.0006] : [0]) {   // the strings of one note beat slightly against each other
      const w = 2 * Math.PI * fn * (1 + det) / sr, k = Math.exp(-1 / (tn * sr)), a0 = amp / (n <= 3 ? 2 : 1);
      let a = a0, ph = Math.random() * 6.28;
      for (let i = 0; i < len; i++) { d[i] += a * Math.sin(ph); ph += w; a *= k; }
    }
  }
  const atk = Math.floor(sr * 0.004);
  for (let i = 0; i < atk; i++) d[i] *= i / atk;
  let lp = 0; const hn = Math.floor(sr * 0.02);              // hammer thump
  for (let i = 0; i < hn; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.25; d[i] += lp * 0.25 * (1 - i / hn); }
  let mx = 0; for (let i = 0; i < Math.min(len, 4000); i++) mx = Math.max(mx, Math.abs(d[i]));
  const g = 0.7 / (mx || 1); for (let i = 0; i < len; i++) d[i] *= g;
  const fade = Math.floor(sr * 0.08); for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
  bufs.set(m, buf);
  return buf;
}
function warm() {   // build the voices a few at a time so the first notes do not stutter
  const s = sound(); if (!s) return;
  let m = 60; const order = []; for (let k = 0; k <= HI - LO; k++) { order.push(m); m = m + (k % 2 ? -k - 1 : k + 1); }
  const todo = order.filter((x) => x >= LO && x <= HI);
  const step = () => { if (!root) return; for (let k = 0; k < 3 && todo.length; k++) pianoBuf(s.ac, todo.shift()); if (todo.length) setTimeout(step, 30); };
  step();
}
function noteOn(m, vol = 0.6) {
  const s = sound(); if (!s) return;
  noteOff(m, true);
  const src = s.ac.createBufferSource(); src.buffer = pianoBuf(s.ac, m);
  const g = s.ac.createGain(); g.gain.value = vol;
  const pan = s.ac.createStereoPanner(); pan.pan.value = (m - 64) / 40;
  src.connect(g); g.connect(pan); pan.connect(s.dry); pan.connect(s.rev);
  src.start();
  voices.set(m, { src, g, held: true });
}
function noteOff(m, now = false) {
  const v = voices.get(m); if (!v || !snd) return;
  v.held = false;
  if (st?.pedal && !now) return;                            // the sustain pedal keeps it ringing
  const t = snd.ac.currentTime, r = now ? 0.04 : 0.28;
  v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + r);
  v.src.stop(t + r + 0.02);
  voices.delete(m);
}
function pedal(on) {
  st.pedal = on;
  root?.querySelector('[data-pedal]')?.classList.toggle('on', on);
  if (!on) for (const [m, v] of [...voices]) if (!v.held) noteOff(m);
}

// ---------- styles ----------
const CSS = `
#mg-pn .pn-chip.mem{color:#ff8a7a;letter-spacing:.08em}#mg-pn .memline{font-family:'Songti SC','Noto Serif SC',serif;font-size:16px;line-height:1.7;color:#f6ecd8}
#mg-pn{position:fixed;inset:0;z-index:80;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f7e8c8;user-select:none;overflow:hidden;background:#140c1e url(${A}bg.jpg) no-repeat}
#mg-pn *{box-sizing:border-box}
#mg-pn button{font-family:inherit;cursor:pointer}
#mg-pn .glass{background:rgba(20,12,34,.42);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2);border:1px solid rgba(240,199,102,.45);box-shadow:0 6px 22px rgba(0,0,0,.3)}
#mg-pn .pn-top{position:absolute;left:12px;right:12px;top:10px;height:50px;display:flex;align-items:center;gap:10px;padding:0 10px 0 16px;border-radius:25px;z-index:6}
#mg-pn .pn-title{font-size:18px;letter-spacing:3px;color:#f0c766;font-weight:bold;white-space:nowrap}
#mg-pn .pn-sp{flex:1}
#mg-pn .pn-chip{background:rgba(0,0,0,.3);border:1px solid rgba(240,199,102,.55);border-radius:16px;padding:4px 12px;font-size:14.5px;white-space:nowrap;display:inline-flex;align-items:center;gap:5px}
#mg-pn .pn-chip b{color:#f0c766}
#mg-pn .pn-chip.on{background:#f0c766;color:#2a1b05}
#mg-pn .pn-btn{background:linear-gradient(180deg,rgba(70,40,90,.85),rgba(40,22,58,.85));color:#f7e8c8;border:1px solid #f0c766;border-radius:10px;padding:7px 14px;font-size:14.5px;transition:transform .1s,filter .1s;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
#mg-pn .pn-btn:hover{filter:brightness(1.2)}#mg-pn .pn-btn:active{transform:scale(.96)}
#mg-pn .pn-btn.gold{background:linear-gradient(180deg,#f0c766,#c9952d);color:#2a1b05;font-weight:bold}
#mg-pn .pn-btn img{height:24px}
#mg-pn .pn-x{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px;justify-content:center}
#mg-pn canvas.fall{position:absolute;left:0;top:0;pointer-events:none;z-index:2}
#mg-pn .kb{position:absolute;left:0;right:0;bottom:0;z-index:3;background:linear-gradient(180deg,#1b1420,#07050a 14%,#120c16);border-top:2px solid #c9952d;box-shadow:0 -10px 30px rgba(0,0,0,.45)}
#mg-pn .kb .felt{position:absolute;left:0;right:0;top:0;height:7px;background:linear-gradient(180deg,#6d1424,#3a0a14)}
#mg-pn .kb .keys{position:absolute;top:7px;bottom:10px;touch-action:none}
#mg-pn .kb .cheek{position:absolute;top:0;bottom:0;background:linear-gradient(90deg,#0c080f,#241a28 50%,#0c080f)}
#mg-pn .kb .deco{position:absolute;bottom:100%;pointer-events:none;filter:drop-shadow(0 6px 8px rgba(0,0,0,.5))}
#mg-pn .w,#mg-pn .b{position:absolute;top:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;cursor:pointer;transition:transform .05s}
#mg-pn .w{height:100%;background:linear-gradient(180deg,#e9e3d6,#fffdf7 12%,#f4efe4 88%,#d8d0bf);border:1px solid #6b5f4c;border-top:none;border-radius:0 0 7px 7px;box-shadow:inset 0 -6px 0 rgba(0,0,0,.08);padding-bottom:9px;color:#6a5a44}
#mg-pn .b{height:62%;z-index:2;background:linear-gradient(180deg,#000,#2a2430 80%,#3c3542);border:1px solid #000;border-top:none;border-radius:0 0 5px 5px;box-shadow:0 4px 6px rgba(0,0,0,.5),inset 0 -5px 0 rgba(255,255,255,.08);padding-bottom:7px;color:#bfb3c8}
#mg-pn .w b,#mg-pn .b b{font-size:15px;line-height:1.1}
#mg-pn .w small,#mg-pn .b small{font-size:10.5px;opacity:.75}
#mg-pn .w.c small{color:#c0392b;opacity:1;font-weight:bold}
#mg-pn .w.on{background:linear-gradient(180deg,#e9c46a,#fbe7a8 30%,#f0c766);transform:translateY(2px)}
#mg-pn .b.on{background:linear-gradient(180deg,#5a3a10,#c9952d);transform:translateY(2px)}
#mg-pn .w.auto{background:linear-gradient(180deg,#e9e3d6,#efe3ff 40%,#d9c8f5)}
#mg-pn .b.auto{background:linear-gradient(180deg,#000,#5a4a7a)}
#mg-pn.nolbl .w b,#mg-pn.nolbl .b b,#mg-pn.nolbl .w small,#mg-pn.nolbl .b small{display:none}
#mg-pn .pn-pop{position:absolute;inset:0;background:rgba(8,4,16,.5);display:flex;align-items:center;justify-content:center;z-index:9;animation:pnFade .2s}
@keyframes pnFade{from{opacity:0}}
#mg-pn .pn-card{background:linear-gradient(180deg,rgba(44,24,62,.96),rgba(22,12,34,.96));border:1.5px solid #f0c766;border-radius:16px;padding:20px 24px;min-width:340px;max-width:min(760px,94vw);max-height:86vh;overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.6);text-align:center}
#mg-pn .pn-card h3{margin:0 0 6px;color:#f0c766;font-size:22px;letter-spacing:2px}
#mg-pn .pn-card p{margin:6px 0;line-height:1.6}
#mg-pn .mode2{display:flex;gap:16px;justify-content:center;margin:16px 0 8px;flex-wrap:wrap}
#mg-pn .mode2 button{width:240px;padding:14px;border-radius:12px;border:1.5px solid #f0c766;background:rgba(255,255,255,.05);color:#f7e8c8;text-align:left;display:flex;gap:10px;align-items:center}
#mg-pn .mode2 button:hover{background:rgba(240,199,102,.15)}
#mg-pn .mode2 img{width:56px;height:56px;object-fit:contain;flex:none}
#mg-pn .mode2 b{display:block;font-size:18px;color:#f0c766;margin-bottom:3px}
#mg-pn .mode2 span{font-size:12.5px;line-height:1.5;color:#e2d2b4}
#mg-pn .songs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px 0}
#mg-pn .song{background:rgba(255,255,255,.05);border:1px solid rgba(240,199,102,.35);border-radius:12px;padding:10px 8px;color:#f7e8c8;display:flex;flex-direction:column;align-items:center;gap:4px;transition:transform .12s,background .12s}
#mg-pn .song:hover{transform:translateY(-3px);background:rgba(240,199,102,.14)}
#mg-pn .song img{height:64px;object-fit:contain}
#mg-pn .song b{font-size:14.5px}
#mg-pn .song small{font-size:12px;color:#cdbb95}
#mg-pn .chips{display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}
#mg-pn .chip{background:rgba(0,0,0,.3);border:1px solid rgba(240,199,102,.5);color:#f7e8c8;border-radius:18px;padding:4px 14px;font-size:13.5px;display:inline-flex;align-items:center;gap:5px}
#mg-pn .chip img{height:20px}
#mg-pn .chip.on{background:#f0c766;color:#2a1b05;font-weight:bold}
#mg-pn .list{display:flex;flex-direction:column;gap:6px;text-align:left;margin-top:8px}
#mg-pn .item{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.05);border:1px solid rgba(240,199,102,.25);border-radius:10px;padding:6px 8px}
#mg-pn .item img.disc{width:42px;height:42px}
#mg-pn .item img.disc.spin{animation:pnSpin 2s linear infinite}
@keyframes pnSpin{to{transform:rotate(360deg)}}
#mg-pn .item .tx{flex:1;min-width:0}
#mg-pn .item .tx b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mg-pn .item .tx small{color:#cdbb95;font-size:12px}
#mg-pn .item .pn-btn{padding:4px 10px;font-size:13px}
#mg-pn .pn-hud{display:flex;gap:8px;align-items:center}
#mg-pn .pn-hud span{font-size:13px;color:#d8c8a8}
#mg-pn .pn-hud b{font-size:18px;color:#f7e8c8;margin-left:3px}
#mg-pn .prog{width:160px;height:6px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden}
#mg-pn .prog i{display:block;height:100%;background:linear-gradient(90deg,#f0c766,#fff1c9)}
#mg-pn .stars{font-size:34px;letter-spacing:6px;margin:4px 0}
#mg-pn .stars .off{filter:grayscale(1) brightness(.5)}
#mg-pn input.nm{background:rgba(0,0,0,.35);border:1px solid #f0c766;border-radius:6px;color:#f7e8c8;padding:7px 10px;font-size:15px;width:240px;font-family:inherit;text-align:center}
#mg-pn .toast{position:absolute;left:50%;top:72px;transform:translateX(-50%);border-radius:20px;padding:7px 18px;z-index:8;font-size:14px;animation:pnFade .2s;pointer-events:none}
#mg-pn .count{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:90px;font-weight:bold;color:#fff1c9;text-shadow:0 4px 18px rgba(0,0,0,.7);pointer-events:none;z-index:5}
#mg-pn .jt{position:absolute;z-index:5;transform:translate(-50%,-100%);font-size:22px;font-weight:bold;pointer-events:none;text-shadow:0 2px 0 #1a0f22,0 0 8px rgba(0,0,0,.6);animation:pnJt .7s ease-out forwards}
@keyframes pnJt{0%{opacity:0;margin-top:8px}20%{opacity:1}100%{opacity:0;margin-top:-30px}}
#mg-pn .fly{position:absolute;z-index:5;pointer-events:none;animation:pnFly 1.2s ease-out forwards}
@keyframes pnFly{0%{opacity:0;transform:translate(-50%,0) scale(.6)}15%{opacity:1}100%{opacity:0;transform:translate(-50%,-120px) scale(1)}}
#mg-pn .throw{position:absolute;z-index:10;pointer-events:none;animation:pnThrow 1s cubic-bezier(.3,.6,.4,1) forwards}
@keyframes pnThrow{0%{transform:translate(-40vw,30vh) rotate(-60deg);opacity:0}20%{opacity:1}100%{transform:translate(0,0) rotate(8deg)}}
@media (max-width:900px){#mg-pn .w b,#mg-pn .b b{font-size:11px}#mg-pn .w small,#mg-pn .b small{display:none}#mg-pn .pn-title{font-size:14px;letter-spacing:1px}#mg-pn .songs{grid-template-columns:repeat(2,1fr)}#mg-pn .prog{width:70px}}
`;

// ---------- state ----------
let root = null, st = null, raf = 0;
export const pianoOpen = () => !!root;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));
const fmt = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// opts.memory: Carlos's memory (凶手回忆, 20:38). Straight to the score list, no way out but to play one
// piece; when it ends, onDone({ stars, miss, notes }) and the piano closes. No coins, no records.
export function openPiano(opts = {}) {
  if (root) return;
  let css = document.getElementById('mg-pn-css');
  if (!css) { css = el('style'); css.id = 'mg-pn-css'; document.head.append(css); }
  css.textContent = CSS;
  root = el('div'); root.id = 'mg-pn';
  document.body.append(root);
  st = { mode: null, coins: lsGet(COIN_KEY, 0), timers: [], rec: null, playing: null, game: null, diff: 'easy', tempo: 1, pedal: false, down: new Set(), lbl: true, mem: opts.memory || null };
  if (st.mem) { root.classList.add('mem'); root.style.zIndex = 90; }
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKeyUp, true);
  addEventListener('resize', layout);
  sound(); warm();
  play('pageFlip', { vol: 0.4 });
  if (st.mem) songMenu(); else menu();
  const loop = (now) => { if (!root) return; frame(now); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
}
function closePiano() {
  if (!root) return;
  stopAll();
  for (const m of [...voices.keys()]) noteOff(m, true);
  removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true); removeEventListener('resize', layout);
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
    const pop = root.querySelector('.pn-pop[data-esc]');
    if (st.mem) { if (st.game && !st.game.done) songMenu(); return; }
    if (pop) pop.remove(); else if (st.mode) menu(); else closePiano();
    return;
  }
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && st.mode) pedal(true); return; }
  const m = KEYMAP[e.code];
  if (m == null || !st.mode) return;
  e.preventDefault(); e.stopPropagation();
  if (e.repeat || st.down.has(e.code)) return;
  st.down.add(e.code);
  press(m, { user: true });
}
function onKeyUp(e) {
  if (!root) return;
  if (e.code === 'Space') { pedal(false); return; }
  const m = KEYMAP[e.code]; if (m == null) return;
  st.down.delete(e.code);
  release(m, { user: true });
}
function toast(msg) { root.querySelector('.toast')?.remove(); const t = el('div', 'toast glass', msg); root.append(t); setTimeout(() => t.remove(), 1600); }

// ---------- layout: the painted piano's keyboard line sits under the real keyboard ----------
// bg.jpg is 1600×899 (from a 2000×1124 original): its fallboard edge is at 72% of the height
function layout() {
  if (!root) return;
  const W = innerWidth, Hh = innerHeight;
  const kbH = Math.round(Math.max(150, Math.min(260, Hh * 0.27)));
  const line = 0.72 * 899;
  const s = Math.max(W / 1600, (Hh - kbH) / line);
  const ox = (W - 1600 * s) / 2, oy = Hh - kbH - line * s;
  root.style.backgroundSize = `${(1600 * s).toFixed(0)}px auto`;
  root.style.backgroundPosition = `${ox.toFixed(0)}px ${oy.toFixed(0)}px`;
  const kb = root.querySelector('.kb'); if (!kb) return;
  kb.style.height = kbH + 'px';
  const cheek = Math.max(28, Math.round(W * 0.035)), keys = kb.querySelector('.keys');
  keys.style.left = cheek + 'px'; keys.style.right = cheek + 'px';
  kb.querySelector('.cheek.l').style.width = cheek + 'px'; kb.querySelector('.cheek.r').style.width = cheek + 'px';
  const kw = W - cheek * 2, nw = [...Array(HI - LO + 1)].filter((_, k) => !isBlack(LO + k)).length, ww = kw / nw, bw = ww * 0.6;
  st.keys = {};
  let wi = 0;
  for (let m = LO; m <= HI; m++) {
    const e = keys.querySelector(`[data-m="${m}"]`);
    let x, w;
    if (isBlack(m)) { x = wi * ww - bw / 2; w = bw; } else { x = wi * ww; w = ww; wi++; }
    e.style.left = x.toFixed(1) + 'px'; e.style.width = w.toFixed(1) + 'px';
    st.keys[m] = { x: cheek + x, w };
  }
  const deco = kb.querySelectorAll('.deco');
  deco[0].style.height = Math.round(kbH * 0.55) + 'px'; deco[0].style.left = '2px';
  deco[1].style.height = Math.round(kbH * 0.38) + 'px'; deco[1].style.right = '0px';
  const cv = root.querySelector('canvas.fall');
  st.fallH = Hh - kbH + 7;                                  // the bars land on the top of the keys
  if (cv) { const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = st.fallH * dpr; cv.style.width = W + 'px'; cv.style.height = st.fallH + 'px'; cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
}
function topbar(title, extra = '') {
  return `<div class="pn-top glass"><span class="pn-title">🎹 ${title}</span>${extra}<span class="pn-sp"></span>
    ${st.mode ? `<span class="pn-chip" data-pedal title="Space">${T('踏板', 'Pedal')} ␣</span><button class="pn-btn" data-a="lbl">${st.lbl ? T('隐藏键位', 'Hide keys') : T('显示键位', 'Show keys')}</button>` : ''}
    ${st.mem ? `<span class="pn-chip mem">● ${T('记忆', 'MEMORY')} · 20:38</span>` : `<span class="pn-chip">🪙 <b data-coins>${st.coins}</b></span>
    ${st.mode ? `<button class="pn-btn" data-a="menu">${T('换模式', 'Modes')}</button>` : ''}
    <button class="pn-btn pn-x" data-a="close" title="Esc">✕</button>`}</div>`;
}
function kbHTML() {
  let h = '';
  for (let m = LO; m <= HI; m++) {
    const b = isBlack(m), pc = m % 12;
    h += `<div class="${b ? 'b' : 'w'}${pc === 0 ? ' c' : ''}" data-m="${m}"><b>${LABEL[m] || ''}</b>${b ? '' : `<small>${pc === 0 ? 'C' + (Math.floor(m / 12) - 1) : SOLF[pc]}</small>`}</div>`;
  }
  return `<canvas class="fall"></canvas><div class="kb"><div class="felt"></div><div class="cheek l"><img class="deco" src="${A}candles.png"></div><div class="keys">${h}</div><div class="cheek r" style="right:0"><img class="deco" src="${A}rose.png"></div></div>`;
}
function shell(title, extra) {
  root.innerHTML = topbar(title, extra) + kbHTML();
  root.classList.toggle('nolbl', !st.lbl);
  root.querySelector('[data-a=close]')?.addEventListener('click', () => closePiano());
  root.querySelector('[data-a=menu]')?.addEventListener('click', () => menu());
  root.querySelector('[data-a=lbl]')?.addEventListener('click', (e) => { st.lbl = !st.lbl; root.classList.toggle('nolbl', !st.lbl); e.currentTarget.textContent = st.lbl ? T('隐藏键位', 'Hide keys') : T('显示键位', 'Show keys'); });
  root.querySelector('[data-pedal]')?.addEventListener('pointerdown', () => pedal(!st.pedal));
  wireKeys();
  layout();
}
function wireKeys() {
  const keys = root.querySelector('.keys');
  let held = false, cur = null;
  const at = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-m]'); return t ? +t.dataset.m : null; };
  keys.addEventListener('pointerdown', (e) => {
    if (!st.mode || e.button !== 0) return;
    e.preventDefault(); try { keys.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    held = true; cur = at(e);
    if (cur != null) press(cur, { user: true });
  });
  keys.addEventListener('pointermove', (e) => {
    if (!held) return;
    const m = at(e); if (m === cur) return;
    if (cur != null) release(cur, { user: true });
    cur = m; if (m != null) press(m, { user: true, vol: 0.5 });          // slide along the keys for a glissando
  });
  const up = () => { if (cur != null) release(cur, { user: true }); held = false; cur = null; };
  keys.addEventListener('pointerup', up); keys.addEventListener('pointercancel', up);
}
function keyEl(m) { return root?.querySelector(`.keys [data-m="${m}"]`); }
function press(m, { user = false, auto = false, vol } = {}) {
  noteOn(m, vol ?? (auto ? 0.28 : 0.6));
  const e = keyEl(m); if (e) { e.classList.add(auto ? 'auto' : 'on'); }
  if (!user) return;
  if (st.rec) st.rec.ev.push([Math.round(performance.now() - st.rec.t0), m, 0]);
  if (st.mode === 'free') floatNote(m);
  if (st.game) judgeHit(m);
}
function release(m, { user = false, auto = false } = {}) {
  noteOff(m);
  const e = keyEl(m); if (e) e.classList.remove(auto ? 'auto' : 'on');
  if (user && st.rec) { for (let i = st.rec.ev.length - 1; i >= 0; i--) { const ev = st.rec.ev[i]; if (ev[1] === m && !ev[2]) { ev[2] = Math.max(60, Math.round(performance.now() - st.rec.t0 - ev[0])); break; } } }
}
function floatNote(m) {
  const k = st.keys?.[m]; if (!k) return;
  const f = el('img', 'fly'); f.src = `${H}note_${1 + Math.floor(Math.random() * 6)}.png`;
  Object.assign(f.style, { left: (k.x + k.w / 2) + 'px', top: (st.fallH - 70) + 'px', width: '40px' });
  root.append(f); setTimeout(() => f.remove(), 1250);
  if (root.querySelectorAll('.fly').length > 30) root.querySelector('.fly').remove();
}

// ---------- mode menu ----------
function menu() {
  stopAll();
  st.mode = null;
  shell(T('星光酒廊的钢琴', 'The Starlight Lounge Piano'));
  const pop = el('div', 'pn-pop'); pop.style.background = 'rgba(8,4,16,.3)';
  pop.innerHTML = `<div class="pn-card">
      <div style="display:flex;gap:16px;align-items:center;text-align:left">
        <img src="${P}npc_mariachi_chibi.png" style="height:130px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5))">
        <div><h3 style="text-align:left">${T('卡洛斯', 'Carlos')}</h3>
        <p>${T('¡Hola! 今晚的钢琴归你啦。<br>随便弹弹，还是跟着谱子来一首？我在旁边给你打拍子！', '¡Hola! The piano is yours tonight.<br>Play freely, or follow a score? I\'ll keep the beat for you!')}</p></div>
      </div>
      <div class="mode2">
        <button data-m="free"><img src="${A}mic.png"><div><b>${T('自由弹奏', 'Free Play')}</b><span>${T('鼠标点琴键或用键盘两排弹，空格是延音踏板。弹好的曲子可以录成唱片。', 'Click the keys or use two keyboard rows; Space is the sustain pedal. Record your tune as a disc.')}</span></div></button>
        <button data-m="song"><img src="${A}sheet.png"><div><b>${T('跟谱演奏', 'Play a Score')}</b><span>${T('彩色音符条落下来，碰到琴键的一刻按下去。', 'Coloured bars fall down — press each key as its bar lands.')}</span></div></button>
      </div></div>`;
  root.append(pop);
  pop.querySelector('[data-m=free]').onclick = () => startFree();
  pop.querySelector('[data-m=song]').onclick = () => songMenu();
  pop.addEventListener('click', (e) => { if (e.target === pop) closePiano(); });
}

// ---------- free play ----------
function startFree() {
  stopAll();
  st.mode = 'free';
  shell(T('自由弹奏', 'Free Play'), `<button class="pn-btn" data-a="rec"><img src="${A}mic.png">${T('录制', 'Record')}</button><button class="pn-btn" data-a="shelf"><img src="${H}gramophone.png">${T('唱片架', 'Records')}</button>`);
  root.querySelector('[data-a=rec]').onclick = () => (st.rec ? stopRec() : startRec());
  root.querySelector('[data-a=shelf]').onclick = shelf;
}
function startRec() {
  stopPlayback();
  st.rec = { t0: performance.now(), ev: [] };
  play('click', { vol: 0.5 });
  const b = root.querySelector('[data-a=rec]'); b.classList.add('gold'); b.innerHTML = `⏹ ${T('停止', 'Stop')} <span data-rectime>0:00</span>`;
}
function stopRec() {
  const r = st.rec; st.rec = null;
  const b = root.querySelector('[data-a=rec]'); if (b) { b.classList.remove('gold'); b.innerHTML = `<img src="${A}mic.png">${T('录制', 'Record')}`; }
  if (!r || !r.ev.length) { toast(T('什么都没弹，没有录下来', 'Nothing played — nothing recorded')); return; }
  for (const ev of r.ev) if (!ev[2]) ev[2] = 400;
  const list = lsGet(REC_KEY, []);
  const disc = ['gold', 'pink', 'aqua'][list.length % 3], len = Math.max(...r.ev.map((e) => e[0] + e[2])) + 600;
  const pop = el('div', 'pn-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="pn-card"><img src="${H}disc_${disc}.png" style="width:120px">
    <h3>${T('录好了！', 'Recorded!')}</h3><p>${fmt(len)} · ${r.ev.length} ${T('个音', 'notes')}</p>
    <p>${T('给这张唱片起个名字：', 'Name this disc:')}<br><input class="nm" maxlength="16" value="${T('钢琴小品', 'Piano Piece')} No.${list.length + 1}"></p>
    <div style="margin-top:12px;display:flex;gap:10px;justify-content:center"><button class="pn-btn gold" data-a="keep">${T('放上唱片架', 'Put on the shelf')}</button><button class="pn-btn" data-a="drop">${T('不要了', 'Discard')}</button></div></div>`;
  root.append(pop);
  pop.querySelector('[data-a=keep]').onclick = () => {
    if (list.length >= 20) list.pop();
    list.unshift({ name: pop.querySelector('.nm').value.trim() || T('钢琴小品', 'Piano Piece'), ev: r.ev, len, disc, at: Date.now() });
    lsSet(REC_KEY, list); pop.remove(); play('pageFlip', { vol: 0.5 }); toast(T('放上唱片架了', 'On the shelf'));
  };
  pop.querySelector('[data-a=drop]').onclick = () => pop.remove();
}
function shelf() {
  root.querySelector('.pn-pop')?.remove();
  const recs = lsGet(REC_KEY, []);
  const pop = el('div', 'pn-pop'); pop.dataset.esc = '1';
  pop.innerHTML = `<div class="pn-card" style="min-width:min(460px,92vw)"><h3><img src="${H}gramophone.png" style="height:40px;vertical-align:middle"> ${T('唱片架', 'Record Shelf')} <small style="font-size:13px;color:#cdbb95">${recs.length}/20</small></h3>
    <div class="list">${recs.length ? recs.map((r, k) => `<div class="item"><img class="disc${st.playing?.k === k ? ' spin' : ''}" src="${H}disc_${r.disc}.png">
        <div class="tx"><b>${esc(r.name)}</b><small>${fmt(r.len)} · ${r.ev.length} ${T('个音', 'notes')}</small></div>
        <button class="pn-btn" data-play="${k}">${st.playing?.k === k ? '⏹' : '▶'}</button><button class="pn-btn" data-del="${k}">✕</button></div>`).join('')
      : `<p style="color:#cdbb95">${T('还没有唱片。点「录制」，弹完再点「停止」。', 'No discs yet. Press Record, play, then Stop.')}</p>`}</div>
    <button class="pn-btn" data-a="x" style="margin-top:12px">${T('关上', 'Close')}</button></div>`;
  root.append(pop);
  pop.querySelector('[data-a=x]').onclick = () => pop.remove();
  pop.addEventListener('click', (e) => { if (e.target === pop) pop.remove(); });
  pop.querySelectorAll('[data-play]').forEach((b) => b.onclick = () => { const k = +b.dataset.play; if (st.playing?.k === k) stopPlayback(); else playback(k); shelf(); });
  pop.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { const list = lsGet(REC_KEY, []); stopPlayback(); list.splice(+b.dataset.del, 1); lsSet(REC_KEY, list); shelf(); });
}
function playback(k) {
  stopPlayback();
  const r = lsGet(REC_KEY, [])[k]; if (!r) return;
  st.playing = { k };
  for (const [t, m, d] of r.ev) {
    st.timers.push(setTimeout(() => { if (root && st.playing?.k === k) { press(m); floatNote(m); } }, t));
    st.timers.push(setTimeout(() => { if (root && st.playing?.k === k) release(m); }, t + d));
  }
  st.timers.push(setTimeout(() => { if (root && st.playing?.k === k) { st.playing = null; if (root.querySelector('.pn-pop .list')) shelf(); } }, r.len + 400));
}
function stopPlayback() {
  st.timers.forEach(clearTimeout); st.timers = []; st.playing = null;
  root?.querySelectorAll('.keys .on').forEach((e) => { e.classList.remove('on'); noteOff(+e.dataset.m); });
}

// ---------- play a score ----------
function songMenu() {
  stopAll();
  st.mode = 'song';
  shell(T('跟谱演奏', 'Play a Score'));
  const best = lsGet(BEST_KEY, {});
  const pop = el('div', 'pn-pop'); pop.style.background = 'rgba(8,4,16,.3)';
  pop.innerHTML = `<div class="pn-card">${st.mem ? `<p class="memline">${T('20:38。酒廊里坐满了人。阿哲在吧台后面等着——<br>你要让所有人的眼睛都看着台上，一刻也不能停。', '20:38. The lounge is full. Zhe is waiting behind the bar —<br>every eye in the room has to stay on the stage. You cannot stop for a moment.')}</p>` : ''}<h3><img src="${A}sheet.png" style="height:38px;vertical-align:middle"> ${st.mem ? T('弹哪一首？', 'Which piece?') : T('选一首曲子', 'Pick a piece')}</h3>
    <div class="chips">${Object.entries(DIFF).map(([k, d]) => `<button class="chip${st.diff === k ? ' on' : ''}" data-d="${k}">${d.n}</button>`).join('')}
      <span style="width:10px"></span>${[[0.75, T('慢速', 'Slow')], [1, T('原速', 'Normal')]].map(([v, n]) => `<button class="chip${st.tempo === v ? ' on' : ''}" data-t="${v}"><img src="${A}metronome.png">${n}</button>`).join('')}</div>
    <div class="songs">${SONGS.map((s) => { const b = best[`${s.id}:${st.diff}:${st.tempo}`]; const c = chart(s, st.tempo);
      return `<button class="song" data-song="${s.id}"><img src="${A}song_${s.id}.png"><b>${s.n}</b><small>${'♪'.repeat(s.lv)} · ${c.notes.length} ${T('个音', 'notes')} · ${fmt(c.len * 1000)}</small><small>${b ? `${'⭐'.repeat(b.stars) || '—'} ${b.score}` : '&nbsp;'}</small></button>`; }).join('')}</div>
    <p style="font-size:12.5px;color:#cdbb95">${T('♪ 越多越难。紫色亮起的键是卡洛斯帮你弹的伴奏。', 'More ♪ = harder. Keys lit purple are Carlos playing along.')}</p></div>`;
  root.append(pop);
  pop.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { st.diff = b.dataset.d; songMenu(); });
  pop.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { st.tempo = +b.dataset.t; songMenu(); });
  pop.querySelectorAll('[data-song]').forEach((b) => b.onclick = () => { pop.remove(); startSong(b.dataset.song); });
  if (!st.mem) pop.addEventListener('click', (e) => { if (e.target === pop) menu(); });
}
function startSong(id) {
  const song = SONG[id], c = chart(song, st.tempo), D = DIFF[st.diff];
  const lead = D.fall + 1.2;
  shell(song.n, `<div class="pn-hud"><span>${T('分数', 'Score')}<b data-h="score">0</b></span><span>${T('连击', 'Combo')}<b data-h="combo">0</b></span><div class="prog"><i data-prog style="width:0"></i></div><button class="pn-btn" data-a="quit">${T('退出这首', 'Quit')}</button></div>`);
  st.mode = 'song';
  root.querySelector('[data-a=quit]').onclick = () => songMenu();
  st.game = { song, D, notes: c.notes.map((n) => ({ ...n, t: n.t + lead })), bass: c.bass.map((n) => ({ ...n, t: n.t + lead })), end: c.len + lead + 1.2,
    t0: performance.now(), score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, done: false, hud: '' };
  const cnt = el('div', 'count', '3'); root.append(cnt);
  [1, 2].forEach((k) => st.timers.push(setTimeout(() => { cnt.textContent = String(3 - k); }, k * 400)));
  st.timers.push(setTimeout(() => cnt.remove(), 1200));
  play('bell', { vol: 0.4 });
}
function frame(now) {
  if (st.rec) { const t = root.querySelector('[data-rectime]'); if (t) t.textContent = fmt(now - st.rec.t0); if (now - st.rec.t0 > 180000) stopRec(); }
  const cv = root.querySelector('canvas.fall'); if (!cv) return;
  const x = cv.getContext('2d'), W = innerWidth, FH = st.fallH;
  x.clearRect(0, 0, W, FH);
  if (st.game) gameFrame(now, x, FH);
}
function gameFrame(now, x, FH) {
  const g = st.game, D = g.D;
  if (root.querySelector('.pn-pop')) { g.t0 += now - (g.pause || now); g.pause = now; }   // paused behind a popup
  else g.pause = now;
  const t = (now - g.t0) / 1000, pps = (FH - 60) / D.fall;
  for (const b of g.bass) {
    if (!b.on && t >= b.t) { b.on = true; press(b.m, { auto: true }); }
    if (b.on && !b.off && t >= b.t + b.d * 0.9) { b.off = true; release(b.m, { auto: true }); }
  }
  // the landing line
  const gr = x.createLinearGradient(0, FH - 18, 0, FH); gr.addColorStop(0, 'rgba(255,225,150,0)'); gr.addColorStop(1, 'rgba(255,225,150,.55)');
  x.fillStyle = gr; x.fillRect(0, FH - 18, innerWidth, 18);
  for (const n of g.notes) {
    if (n.hit && n.hitAt < t - 0.25) continue;
    const ahead = n.t - t;
    if (ahead > D.fall + 0.3) break;
    const k = st.keys[n.m]; if (!k) continue;
    if (!n.hit && !n.missed && -ahead > D.good) { n.missed = true; g.miss++; g.combo = 0; judgeText(n.m, 'Miss', '#ff9a8a'); }
    const yb = FH - ahead * pps, h = Math.max(18, n.d * pps * 0.85), y = yb - h;
    if (y > FH) continue;
    const blk = isBlack(n.m), pad = blk ? 1 : 3, bx = k.x + pad, bw = k.w - pad * 2;
    let a = 1; if (n.missed) a = 0.25; else if (n.hit) a = Math.max(0, 1 - (t - n.hitAt) / 0.25);
    x.globalAlpha = a;
    const c1 = blk ? '#d77bd8' : '#f6cf6e', c2 = blk ? '#8d3fb0' : '#e08a3c';
    const lg = x.createLinearGradient(0, y, 0, yb); lg.addColorStop(0, c1); lg.addColorStop(1, c2);
    x.fillStyle = lg; x.shadowColor = blk ? 'rgba(215,123,216,.8)' : 'rgba(246,207,110,.8)'; x.shadowBlur = n.hit ? 24 : 10;
    roundRect(x, bx, y, bw, Math.min(h, FH - y + 4), 6); x.fill();
    x.shadowBlur = 0;
    if (st.lbl && h > 22 && yb > 30) { x.fillStyle = 'rgba(40,20,10,.85)'; x.font = `bold ${Math.min(18, bw * 0.55)}px sans-serif`; x.textAlign = 'center'; x.fillText(LABEL[n.m] || '', bx + bw / 2, Math.min(yb, FH) - 7); }
    x.globalAlpha = 1;
  }
  const hud = `${g.score}|${g.combo}`;
  if (hud !== g.hud) { g.hud = hud; for (const k of ['score', 'combo']) { const e = root.querySelector(`[data-h="${k}"]`); if (e) e.textContent = g[k]; } }
  const pr = root.querySelector('[data-prog]'); if (pr) pr.style.width = Math.min(100, (t / g.end) * 100) + '%';
  if (!g.done && t > g.end && g.notes.every((n) => n.hit || n.missed)) { g.done = true; finishSong(); }
}
function roundRect(x, a, b, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function judgeHit(m) {
  const g = st.game, t = (performance.now() - g.t0) / 1000;
  let best = null;
  for (const n of g.notes) {
    if (n.hit || n.missed || n.m !== m) continue;
    const d = Math.abs(t - n.t);
    if (d <= g.D.good && (!best || d < best.d)) best = { n, d };
    if (n.t - t > g.D.good) break;
  }
  if (!best) return;
  const { n, d } = best;
  n.hit = true; n.hitAt = t;
  const perfect = d <= g.D.perfect;
  g.combo++; g.maxCombo = Math.max(g.maxCombo, g.combo);
  if (perfect) { g.perfect++; g.score += 100 + Math.min(50, g.combo * 2); } else { g.good++; g.score += 60 + Math.min(30, g.combo); }
  judgeText(m, perfect ? 'Perfect' : 'Good', perfect ? '#ffe27a' : '#9fe0ff');
  if (g.combo % 10 === 0) { toast(`🎵 ${g.combo} Combo!`); play('pluck', { vol: 0.25 }); }
}
function judgeText(m, txt, color) {
  const k = st.keys?.[m]; if (!k) return;
  const e = el('div', 'jt', txt); e.style.color = color;
  Object.assign(e.style, { left: (k.x + k.w / 2) + 'px', top: (st.fallH - 24) + 'px' });
  root.append(e); setTimeout(() => e.remove(), 720);
}
function finishSong() {
  const g = st.game, n = g.notes.length;
  const acc = (g.perfect + g.good * 0.6) / n;
  const stars = acc >= 0.9 && g.miss <= 2 ? 3 : acc >= 0.75 ? 2 : acc >= 0.5 ? 1 : 0;
  if (st.mem) return memoryEnd(g, stars);
  const coins = stars ? Math.round((n * acc * 0.3 + stars * 4) * (st.tempo < 1 ? 0.7 : 1)) : 0;
  st.coins += coins; lsSet(COIN_KEY, st.coins);
  const cEl = root.querySelector('[data-coins]'); if (cEl) cEl.textContent = st.coins;
  const best = lsGet(BEST_KEY, {}), key = `${g.song.id}:${st.diff}:${st.tempo}`, rec = !best[key] || g.score > best[key].score;
  if (rec) { best[key] = { score: g.score, stars }; lsSet(BEST_KEY, best); }
  play(stars === 3 ? 'spinWin' : stars ? 'bell' : 'wrong', { vol: 0.5 });
  if (stars === 3) {   // someone in the lounge throws a bouquet onto the piano
    const b = el('img', 'throw'); b.src = `${A}bouquet.png`;
    Object.assign(b.style, { right: '14%', bottom: (innerHeight - st.fallH + 20) + 'px', height: '120px' });
    root.append(b); setTimeout(() => b.remove(), 4000);
  }
  const say = stars === 3 ? T('¡Bravo! 整个酒廊都安静下来听你弹……掌声送给你！', '¡Bravo! The whole lounge went quiet to listen… a round of applause!')
    : stars === 2 ? T('好听！再熟练一点就能上台演出了。', 'Lovely! A little more practice and you could play on stage.')
    : stars === 1 ? T('旋律出来了！节奏再跟紧一点。', 'The melody is there! Stay closer to the beat.') : T('别急，先试试「简单」和「慢速」。', 'No rush — try Easy and Slow first.');
  setTimeout(() => {
    if (!root || st.game !== g) return;
    const pop = el('div', 'pn-pop'); pop.dataset.esc = '1';
    pop.innerHTML = `<div class="pn-card"><div style="display:flex;justify-content:center;gap:18px;align-items:flex-end"><img src="${A}trophy.png" style="height:96px">${coins ? `<img src="${A}tipjar.png" style="height:70px">` : ''}</div>
      <h3>${g.song.n}</h3><div class="stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
      <p style="font-size:20px">${T('分数', 'Score')} <b style="color:#f0c766">${g.score}</b> ${rec ? `<span style="color:#9fe0a5;font-size:14px">${T('新纪录！', 'New best!')}</span>` : ''}</p>
      <p>Perfect ${g.perfect} · Good ${g.good} · Miss ${g.miss} · ${T('最大连击', 'Best combo')} ${g.maxCombo}</p>
      <p>${T('小费罐里多了', 'Tips:')} <b style="color:#f0c766">🪙 ${coins}</b></p>
      <div style="display:flex;gap:12px;align-items:center;justify-content:center;text-align:left"><img src="${P}npc_mariachi_chibi.png" style="height:70px"><p><b style="color:#f0c766">${T('卡洛斯', 'Carlos')}：</b>${say}</p></div>
      <div style="margin-top:12px;display:flex;gap:10px;justify-content:center"><button class="pn-btn gold" data-a="again">${T('再弹一次', 'Play again')}</button><button class="pn-btn" data-a="list">${T('选别的曲子', 'Other pieces')}</button></div></div>`;
    root.append(pop);
    pop.querySelector('[data-a=again]').onclick = () => { pop.remove(); startSong(g.song.id); };
    pop.querySelector('[data-a=list]').onclick = () => { pop.remove(); songMenu(); };
  }, stars === 3 ? 1100 : 300);
}

function memoryEnd(g, stars) {
  play(stars >= 2 ? 'bell' : 'wrong', { vol: 0.5 });
  const say = stars === 3 ? T('一曲终了，掌声雷动。整整一个小时，没有一个人往吧台那边看。', 'The piece ends to a roar of applause. For a whole hour, not one person looks toward the bar.')
    : stars === 2 ? T('弹得不坏。偶尔有人低头喝酒，但没人往吧台那边看。', 'Not bad. Now and then someone looks down at their drink — but no one looks at the bar.')
    : T('错音一个接一个。台下有几位客人转过头去，看了一眼空着的吧台。', 'Wrong note after wrong note. A few guests turn and glance at the empty bar.');
  setTimeout(() => {
    if (!root || st.game !== g) return;
    const pop = el('div', 'pn-pop');
    pop.innerHTML = `<div class="pn-card"><h3>${g.song.n}</h3><div class="stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
      <p>Perfect ${g.perfect} · Good ${g.good} · Miss ${g.miss}</p><p class="memline">${say}</p>
      <div style="margin-top:12px;display:flex;justify-content:center"><button class="pn-btn gold" data-a="on">${T('继续回忆', 'Go on remembering')}</button></div></div>`;
    root.append(pop);
    pop.querySelector('[data-a=on]').onclick = () => { const done = st.mem.onDone, out = { stars, miss: g.miss, notes: g.notes.length }; closePiano(); done?.(out); };
  }, 600);
}
export const closePianoNow = () => closePiano();

// for testing in the console
export const _piano = { SONGS, chart, press, release, judgeHit, midiOf, KEYMAP, LABEL, get st() { return st; } };
