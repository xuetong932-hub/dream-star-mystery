// 星光酒廊的拟音：冰块入杯、倒酒、摇酒，外加几个小细节（盐边、装饰、倒掉、上酒）。
// 全部在 Web Audio 里现场合成（不用音频文件，不花 LibTV 积分）。
// One-shots: BS.fx('ice'), loops: const h = BS.loop('pour', { ice }); h.set(fill 0..1); h.stop().
import { play } from '../sfx.js';
import { ctx, au, R, noise, tone, thud, plop, click, clack, swoosh, loopBase, bed } from './foley.js';

// a struck glass: a few inharmonic partials ringing down (a tumbler rings around 2–3 kHz)
function glass(t, f = 2400, vol = 0.12) {
  for (const [m, a, d] of [[1, 1, 0.55], [2.32, 0.5, 0.32], [4.25, 0.28, 0.18], [6.63, 0.14, 0.1]]) tone(t, d, { f: f * m, vol: vol * a, a: 0.001 });
}
// ice on ice / ice on glass: a hard, bright knock
const knock = (t, vol = 0.2) => { noise(t, 0.016, { f: R(1800, 3200), q: 2.5, vol, a: 0.001 }); tone(t, 0.03, { f: R(900, 1400), vol: vol * 0.4, a: 0.001 }); };
// the metal tin of the shaker: short, dense ring
function tin(t, f = 2000, vol = 0.12) {
  for (const [m, a, d] of [[1, 1, 0.12], [1.48, 0.7, 0.09], [2.1, 0.5, 0.07], [2.9, 0.35, 0.05]]) tone(t, d, { f: f * m, vol: vol * a, a: 0.001 });
}

const FX = {
  // cubes dropping into the glass: each one clinks the glass and knocks the others, then they settle
  ice(t) {
    let k = t;
    for (let i = 0; i < 4; i++) {
      glass(k, R(2100, 2900), R(0.09, 0.15) * (1 - i * 0.12));
      knock(k + 0.005, R(0.16, 0.26));
      if (i) thud(k, R(300, 420), 0.08, 0.05);
      k += R(0.07, 0.13);
    }
    for (let i = 0; i < 3; i++) { knock(k + i * R(0.05, 0.09), R(0.05, 0.1)); if (Math.random() < 0.6) glass(k + i * 0.07, R(2300, 3000), 0.04); }
  },
  iceOut(t) { swoosh(t, 0.18, 1200, 500, 0.1); for (let i = 0; i < 4; i++) knock(t + 0.05 + i * R(0.03, 0.06), R(0.08, 0.15)); },
  // rimming the glass with salt: a gritty rub going round
  salt(t) {
    const g = noise(t, 0.6, { f: 5000, q: 1.2, vol: 0.12, a: 0.08 });
    for (let i = 1; i < 8; i++) g.gain.setValueAtTime(R(0.04, 0.14), t + i * 0.07);
    for (let i = 0; i < 14; i++) click(t + R(0, 0.55), R(5000, 9000), R(0.04, 0.09));
  },
  // a garnish dropped on or into the drink
  garnish(t) { plop(t, R(380, 520), 0.22); glass(t + 0.01, R(2600, 3100), 0.035); },
  // tipping the drink away: a splash down the sink, ice rattling out last
  dump(t, ice) {
    noise(t, 0.7, { type: 'lowpass', f: 1400, f2: 500, q: 1.5, vol: 0.32, a: 0.05 });
    for (let i = 0; i < 4; i++) plop(t + 0.1 + i * R(0.1, 0.16), R(250, 450), 0.12);
    if (ice) for (let i = 0; i < 5; i++) knock(t + 0.45 + i * R(0.03, 0.06), R(0.08, 0.16));
  },
  // the finished glass slid across the bar and set down
  serve(t) { noise(t, 0.32, { type: 'bandpass', f: 500, f2: 900, q: 0.8, vol: 0.12, a: 0.1 }); thud(t + 0.3, 260, 0.22, 0.06); glass(t + 0.3, 2400, 0.06); },
  // the shaker: nine strokes of ice slamming the tin with the liquid sloshing, then cap off and strain
  shake(t) {
    for (let i = 0; i < 9; i++) {
      const k = t + i * 0.17 + R(-0.01, 0.01);
      noise(k, 0.13, { type: 'lowpass', f: 700, f2: 400, q: 1.2, vol: 0.18, a: 0.02 });       // slosh
      for (let j = 0; j < 3; j++) { tin(k + 0.03 + j * R(0.008, 0.02), R(1700, 2400), R(0.05, 0.1)); knock(k + 0.03 + j * 0.015, R(0.1, 0.2)); }
      noise(k + 0.03, 0.035, { f: 4200, q: 1.5, vol: 0.1, a: 0.002 });
    }
  },
  strain(t) {   // cap off, then a short strained pour into the glass
    clack(t, 1500, 0.1); tin(t, 2600, 0.04);
    play('barPour', { vol: 0.7, delay: 0.12, dur: 0.8, gap: 0 });   // the strained drink: the real pour recording
  },
};
export function fx(name, delay = 0, arg) { if (!ctx() || !FX[name]) return; FX[name](au().ac.currentTime + 0.01 + delay, arg); }

// pouring: a stream into a filling glass — the glass resonance rises as it fills, with bubbles,
// and the odd tinkle when there is ice in it. set(fill 0..1) while pouring.
export function loop(name, o = {}) {
  if (name !== 'pour') return { set() {}, stop() {} };
  return loopBase((g, st) => {
    const { ac } = au();
    const res = bed(g, st, 'bandpass', 700, 3.5, 0.34);          // the pitched "filling up" tone
    const body = bed(g, st, 'bandpass', 1100, 0.7, 0.15);         // the stream itself
    bed(g, st, 'highpass', 3500, 0.6, 0.03);                     // fine splash
    // the gurgle of the bottle neck: a wobble in the level
    const lfo = ac.createOscillator(); lfo.frequency.value = 7.5; const lg = ac.createGain(); lg.gain.value = 0.07; lfo.connect(lg); lg.connect(body.v.gain); lfo.start(); st.parts.push(lfo);
    st.onSet = (v) => { const t = ac.currentTime; res.b.frequency.setTargetAtTime(600 + v * 1100, t, 0.08); };
    st.onSet(o.fill || 0);
    st.timer = setInterval(() => {
      if (!st.alive) return; const t = ac.currentTime;
      if (Math.random() < 0.45) plop(t, R(500, 1300) * (1 + st.v * 0.4), R(0.04, 0.09));
      if (o.ice && Math.random() < 0.18) { knock(t + 0.02, R(0.04, 0.09)); if (Math.random() < 0.5) glass(t + 0.02, R(2400, 3000), 0.03); }
    }, 70);
  });
}
