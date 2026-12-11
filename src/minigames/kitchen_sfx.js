// 海景厨房的拟音：全部在 Web Audio 里现场合成（不用音频文件，不花 LibTV 积分）。
// One-shots: KS.fx('pop'), loops: const h = KS.loop('sizzle'); h.set(0..1); h.stop().
// Everything goes through the shared SFX bus, so the 音效 slider and mute apply.

import { ctx, au, R, noise, tone, thud, plop, click, clack, clink, swoosh, loopBase, bed } from './foley.js';

// ---------- one-shot effects ----------
const FX = {
  // toaster
  lever(t) { clack(t, 520, 0.35); click(t + 0.05, 2200, 0.2); clink(t + 0.07, 1500, 0.06); for (let i = 0; i < 3; i++) click(t + 0.1 + i * 0.03, 4000, 0.07); },
  pop(t) {   // spring "boing", metal clank, then the little ding
    tone(t, 0.18, { f: 260, f2: 1300, type: 'triangle', vol: 0.18 });
    clack(t, 700, 0.35); clink(t + 0.01, 1900, 0.12);
    tone(t + 0.12, 1.1, { f: 2093, vol: 0.12 }); tone(t + 0.12, 0.7, { f: 4186, vol: 0.03 });
  },
  // pancakes
  flip(t) { swoosh(t, 0.22, 400, 1800, 0.2); thud(t + 0.2, 110, 0.4, 0.12); noise(t + 0.2, 0.5, { type: 'highpass', f: 3000, vol: 0.2, a: 0.01 }); },
  plateCake(t) { thud(t, 120, 0.35, 0.12); noise(t, 0.08, { type: 'lowpass', f: 1500, vol: 0.12 }); },
  // sauces
  squirt(t) {   // squeeze bottle: a sputtering squirt then a few drips
    const g = noise(t, 0.45, { f: 1100, f2: 500, q: 1.4, vol: 0.5, a: 0.02 });
    for (let i = 0; i < 9; i++) { const k = t + i * 0.045; g.gain.setValueAtTime(R(0.15, 0.55), k); }
    for (let i = 0; i < 3; i++) plop(t + 0.5 + i * R(0.12, 0.2), R(700, 1000), 0.2);
  },
  shake(t) {    // sugar shaker: three shakes of tiny grains
    for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) click(t + s * 0.17 + R(0, 0.09), R(4500, 8000), R(0.14, 0.28));
  },
  spreadPick(t) { clink(t, 3200, 0.1); },
  wipe(t) { swoosh(t, 0.35, 900, 3000, 0.2, 'highpass'); },
  // cake
  sponge(t) { thud(t, 95, 0.4, 0.2); noise(t, 0.12, { type: 'lowpass', f: 600, vol: 0.15, a: 0.01 }); },
  frost(t) {    // palette knife smoothing cream round the cake
    swoosh(t, 0.55, 300, 900, 0.6, 'lowpass'); swoosh(t + 0.45, 0.5, 900, 300, 0.5, 'lowpass');
    noise(t + 0.1, 0.8, { f: 2200, q: 2, vol: 0.12, a: 0.2 });
  },
  pipe(t) {     // piping bag: a squelchy squeeze for each rosette
    for (let i = 0; i < 4; i++) {
      const k = t + i * 0.22, g = noise(k, 0.17, { type: 'lowpass', f: 380, f2: 650, q: 4, vol: 0.6, a: 0.03 });
      for (let j = 1; j < 6; j++) g.gain.setValueAtTime(R(0.2, 0.6), k + j * 0.025);
      noise(k + 0.15, 0.04, { f: 2500, q: 2, vol: 0.06 });
    }
  },
  cream(t) { noise(t, 0.35, { type: 'highpass', f: 2500, f2: 5000, vol: 0.18, a: 0.01 }); thud(t + 0.05, 200, 0.12, 0.1); },
  // sushi
  pat(t) { thud(t, 170, 0.28, 0.08); noise(t, 0.05, { type: 'lowpass', f: 1200, vol: 0.12 }); thud(t + 0.14, 160, 0.25, 0.08); },
  fish(t) { plop(t, 260, 0.26); noise(t, 0.08, { type: 'lowpass', f: 2200, vol: 0.14 }); },
  wasabi(t) { noise(t, 0.2, { type: 'lowpass', f: 500, f2: 900, q: 3, vol: 0.5, a: 0.02 }); plop(t + 0.22, 420, 0.15); },
  mat(t) {      // rolling the bamboo mat: slats clacking faster and faster, then a firm squeeze
    let k = t; for (let i = 0; i < 12; i++) { clack(k, R(1300, 1700), 0.13); k += 0.12 - i * 0.006; }
    noise(k, 0.25, { type: 'lowpass', f: 700, vol: 0.22, a: 0.05 });
  },
  chop(t) { thud(t, 210, 0.2, 0.07); clack(t, 900, 0.13); noise(t + 0.01, 0.06, { type: 'highpass', f: 5000, vol: 0.07 }); },
  // toppings
  fruit(t) { plop(t, R(330, 450), 0.3); },
  egg(t) { plop(t, 220, 0.3); noise(t, 0.1, { type: 'lowpass', f: 1800, vol: 0.18 }); },
  flop(t) { swoosh(t, 0.12, 600, 1500, 0.12); thud(t + 0.1, 150, 0.25, 0.08); },
  soft(t) { thud(t, 160, 0.25, 0.09); },
  scoop(t) { thud(t, 90, 0.42, 0.18); plop(t + 0.03, 200, 0.12); },
  leaf(t) { swoosh(t, 0.2, 3000, 6000, 0.05, 'highpass'); },
  chips(t) { for (let i = 0; i < 6; i++) clack(t + R(0, 0.18), R(1800, 2600), 0.08); },
  crisp(t) { clack(t, R(1500, 2000), 0.22); click(t + 0.01, 5000, 0.08); },
  candle(t) { clack(t, 1200, 0.2); noise(t + 0.02, 0.1, { type: 'lowpass', f: 900, vol: 0.12 }); },
  plaque(t) { clack(t, 1700, 0.24); clack(t + 0.03, 1300, 0.12); },
  tap(t) { thud(t, 200, 0.16, 0.06); },
  remove(t) { swoosh(t, 0.15, 1500, 600, 0.1); },
};
// which sound each topping makes when it lands
const TOP_FX = {
  strawberry: 'fruit', bb: 'fruit', avocado: 'fruit', kiwi: 'fruit', mango: 'fruit', raspberry: 'fruit', cstraw: 'fruit', cherry: 'fruit', blueberries: 'fruit',
  egg: 'egg', cheese: 'flop', ham: 'flop', butter: 'soft', cream: 'cream', rosette: 'cream', ice_cream: 'scoop',
  mint: 'leaf', gold_leaf: 'leaf', choc_chips: 'chips',
  macaron: 'crisp', meringue: 'crisp', heart: 'crisp', flower: 'crisp', choc_shard: 'crisp', wafer: 'crisp',
  candle: 'candle', plaque: 'plaque',
};
export function fx(name, delay = 0) { if (!ctx() || !FX[name]) return; FX[name](au().ac.currentTime + 0.01 + delay); }
export const topFx = (k) => fx(TOP_FX[k] || 'soft');

// ---------- loops ----------
// each returns { set(v), stop() }; v = intensity 0..1
const LOOPS = {
  // the pan: a hiss that grows as it cooks, with fat crackles popping on top
  sizzle: () => loopBase((g, st) => {
    const hiss = bed(g, st, 'highpass', 2800, 0.5, 0.05), body = bed(g, st, 'bandpass', 6500, 0.8, 0.04);
    st.onSet = (v) => { const t = au().ac.currentTime; hiss.v.gain.setTargetAtTime(0.04 + v * 0.12, t, 0.2); body.v.gain.setTargetAtTime(0.03 + v * 0.08, t, 0.2); };
    st.onSet(0.3);
    st.timer = setInterval(() => {
      if (!st.alive) return;
      const n = Math.random() < 0.3 + st.v * 0.6 ? 1 + Math.floor(st.v * 3) : 0, t = au().ac.currentTime;
      for (let i = 0; i < n; i++) noise(t + R(0, 0.06), R(0.008, 0.02), { f: R(2500, 7000), q: 2, vol: R(0.05, 0.18) * (0.5 + st.v), a: 0.001, out: g });
    }, 45);
  }),
  // batter pouring from the jug into the pan
  pour: () => loopBase((g, st) => {
    const x = bed(g, st, 'lowpass', 520, 2, 0.3);
    const lfo = au().ac.createOscillator(); lfo.frequency.value = 5.5; const lg = au().ac.createGain(); lg.gain.value = 160; lfo.connect(lg); lg.connect(x.b.frequency); lfo.start(); st.parts.push(lfo);
    st.timer = setInterval(() => { if (st.alive && Math.random() < 0.35) plop(au().ac.currentTime, R(180, 320), 0.1); }, 110);
    bed(g, st, 'highpass', 3500, 0.5, 0.025);   // the pan already hot under it
  }),
  // the toaster: a quiet element hum and the odd tick as it heats
  toaster: () => loopBase((g, st) => {
    const { ac } = A;
    for (const [f, v] of [[100, 0.07], [200, 0.025]]) { const o = ac.createOscillator(); o.frequency.value = f; const og = ac.createGain(); og.gain.value = v; o.connect(og); og.connect(g); o.start(); st.parts.push(o); }
    bed(g, st, 'bandpass', 900, 0.7, 0.05);
    st.timer = setInterval(() => { if (st.alive && Math.random() < 0.12 + st.v * 0.3) click(ac.currentTime, R(2500, 6000), R(0.08, 0.16) * (0.6 + st.v)); }, 90);
  }),
  // squeezing rice in your hands: soft sticky squelches
  rice: () => loopBase((g, st) => {
    const x = bed(g, st, 'lowpass', 420, 3, 0.0001);
    st.timer = setInterval(() => {
      if (!st.alive) return; const t = au().ac.currentTime;
      x.v.gain.setValueAtTime(0.0001, t); x.v.gain.exponentialRampToValueAtTime(0.65, t + 0.08); x.v.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      if (Math.random() < 0.6) click(t + 0.15, R(1200, 2200), 0.12);
    }, 330);
  }),
  // a knife spreading across bread: louder the faster you move (set() on every move)
  spread: () => loopBase((g, st) => {
    const x = bed(g, st, 'bandpass', 2300, 1.4, 0.0001), lo = bed(g, st, 'lowpass', 500, 1, 0.0001);
    st.onSet = (v) => { const t = au().ac.currentTime; x.v.gain.cancelScheduledValues(t); x.v.gain.setTargetAtTime(0.02 + v * 0.16, t, 0.03); x.v.gain.setTargetAtTime(0.0001, t + 0.09, 0.08); x.b.frequency.setTargetAtTime(1800 + v * 1500, t, 0.05); lo.v.gain.setTargetAtTime(v * 0.1, t, 0.03); lo.v.gain.setTargetAtTime(0.0001, t + 0.09, 0.08); };
  }),
};
export function loop(name) { return LOOPS[name] ? LOOPS[name]() : { set() {}, stop() {} }; }
