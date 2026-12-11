// Sound effects and ambience.
//  • Samples: LibTV Seed Audio foley / stingers / ambience loops (generated for this game), Kenney CC0 for the rest
//    (assets/audio/sfx + assets/audio/amb, listed in sfx_manifest.js) —
//    each play picks a random variant with ±5 % pitch so repeats never sound
//    identical.
//  • Synthesised in Web Audio (no files): sea waves, wind, rain, thunder,
//    fountain / bath water, bridge hum and sonar, the galley (extractor hum +
//    random pots, plates and knives), the theatre clock, the whirlpool, the
//    kraken, the power cut, a ship's horn, a cork, a mermaid's humming.
// Browsers start audio only after a click or key press; everything waits
// for the first one. Volume: 音效 slider beside the music slider.
import { SFX_FILES, AMB_FILES } from './sfx_manifest.js';
import { T } from './i18n.js';

const DIR = 'assets/audio/sfx/';
const KEY = 'dreamship.sfx';
let ac = null, out = null, sfxBus = null, ambBus = null, noiseBuf = null;
const buffers = new Map(), loading = new Map();
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
let volume = saved.volume ?? 0.8, muted = !!saved.muted;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ volume, muted })); } catch { /* private mode */ } };
const lastPlayed = new Map();

function ensure() {
  if (ac) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ac = new AC();
  out = ac.createGain(); out.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.connect(out);
  ambBus = ac.createGain(); ambBus.gain.value = 0.7; ambBus.connect(out);
  applyVolume();
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}
const applyVolume = () => { if (out) out.gain.setTargetAtTime(muted ? 0 : volume, ac.currentTime, 0.05); };

function load(group, n) {
  const k = `${group}_${n}`;
  if (buffers.has(k)) return Promise.resolve(buffers.get(k));
  if (!loading.has(k)) loading.set(k, fetch(DIR + k + '.mp3').then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((buf) => { buffers.set(k, buf); return buf; }).catch(() => null));
  return loading.get(k);
}

// play a sample group: { vol, rate, pan, delay, jitter, dur (play only the first dur seconds) }
export function play(group, o = {}) {
  if (!ac || !SFX_FILES[group]) return;
  const now = performance.now();
  if (now - (lastPlayed.get(group) || 0) < (o.gap ?? 60)) return; // the same sound twice within a moment would just double it
  lastPlayed.set(group, now);
  const n = Math.floor(Math.random() * SFX_FILES[group]);
  load(group, n).then((buf) => {
    if (!buf) return;
    const s = ac.createBufferSource(); s.buffer = buf;
    s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (o.jitter ?? 0.05));
    const g = ac.createGain(); g.gain.value = o.vol ?? 1;
    const at = ac.currentTime + (o.delay || 0);
    if (o.dur) { g.gain.setValueAtTime(o.vol ?? 1, at + Math.max(0, o.dur - 0.25)); g.gain.linearRampToValueAtTime(0, at + o.dur); }   // only the first o.dur seconds
    let node = g;
    if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); node = p; }
    s.connect(g); node.connect(o.bus || sfxBus);
    s.start(at, 0, o.dur || undefined);
  });
}

// hold a recorded sample going (e.g. pouring): starts at `offset`, loops between loopStart and
// loopEnd while held, fades out on stop(). Returns { stop() }.
export function playLoop(group, o = {}) {
  if (!ac || !SFX_FILES[group]) return { stop() {} };
  let src = null, g = null, dead = false;
  load(group, 0).then((buf) => {
    if (!buf || dead) return;
    src = ac.createBufferSource(); src.buffer = buf;
    src.loop = true; src.loopStart = o.loopStart ?? 0; src.loopEnd = Math.min(buf.duration, o.loopEnd ?? buf.duration);
    g = ac.createGain(); g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(o.vol ?? 1, ac.currentTime + 0.04);
    src.connect(g); g.connect(sfxBus); src.start(0, o.offset || 0);
  });
  return {
    stop() {
      dead = true; if (!src) return;
      const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.18);
      src.stop(t + 0.2);
    },
  };
}

// ---------- synthesised building blocks ----------
const noise = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); return s; };
const filt = (type, f, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const gain = (v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; };
const lfo = (rate, depth, target, offset) => { const o = ac.createOscillator(); o.frequency.value = rate; const g = gain(depth); o.connect(g); g.connect(target); if (offset != null) target.value = offset; o.start(); return o; };
function env(g, t, a, peak, d) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }

// one-shot synth sounds
const SYNTH = {
  rewind() { // going back into a memory: a swelling reversed whoosh, a clock ticking faster and faster, a soft shimmer at the end
    const t = ac.currentTime, n = noise(), f = filt('bandpass', 300, 1.5), g = gain();
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + 2.5);
    n.connect(f); f.connect(g); g.connect(sfxBus); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 2.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8); n.start(t); n.stop(t + 2.9);
    let dt = 0.32;
    for (let k = t + 0.1; k < t + 2.5; k += dt, dt = Math.max(0.045, dt * 0.84)) {
      const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = 2400; const tf = filt('highpass', 1800), tg = gain();
      o.connect(tf); tf.connect(tg); tg.connect(sfxBus); env(tg, k, 0.002, 0.06, 0.03); o.start(k); o.stop(k + 0.05);
    }
    SYNTH.chime(t + 2.55);
  },
  chime(at) { // a soft bell-like shimmer (also: coming back to now)
    const t = at ?? ac.currentTime;
    [880, 1318.5, 1760, 2637].forEach((f0, i) => {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f0; const g = gain();
      o.connect(g); g.connect(sfxBus); env(g, t + i * 0.07, 0.01, 0.14 / (i + 1), 1.8); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 2);
    });
  },
  thunder() {
    const t = ac.currentTime, n = noise(), f = filt('lowpass', 900), g = gain();
    f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(120, t + 3);
    n.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.05, 0.9, 3.2); n.start(t); n.stop(t + 3.5);
  },
  powerCut() { // a heavy relay clunk, then every machine on board winding down to silence
    const t = ac.currentTime;
    play('metalClick', { vol: 1, rate: 0.6 }); play('tin', { vol: 0.7, rate: 0.5, delay: 0.03 });
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(25, t + 2.4);
    const f = filt('lowpass', 500), g = gain(); o.connect(f); f.connect(g); g.connect(sfxBus);
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); o.start(t); o.stop(t + 2.7);
  },
  kraken() { // a huge growl from the deep and a wet slap of a tentacle
    const t = ac.currentTime;
    for (const [f0, det] of [[48, 0], [51, 7], [72, -5]]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 0.7, t + 3.2); o.detune.value = det;
      const f = filt('lowpass', 260, 4), g = gain(); lfo(7, 40, f.frequency); o.connect(f); f.connect(g); g.connect(sfxBus);
      env(g, t, 0.6, 0.35, 2.8); o.start(t); o.stop(t + 3.6);
    }
    const n = noise(), nf = filt('bandpass', 400, 0.8), ng = gain(); n.connect(nf); nf.connect(ng); ng.connect(sfxBus); env(ng, t + 2.2, 0.02, 0.6, 0.7); n.start(t); n.stop(t + 3.4);
  },
  horn() { // two low notes of a ship's horn
    const t = ac.currentTime;
    for (const f0 of [110, 138.6]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f0;
      const f = filt('lowpass', 700), g = gain(); o.connect(f); f.connect(g); g.connect(sfxBus);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.3); g.gain.setValueAtTime(0.12, t + 1.8); g.gain.linearRampToValueAtTime(0.0001, t + 2.4);
      o.start(t); o.stop(t + 2.5);
    }
  },
  chain() { // the anchor chain running out through the hawsepipe
    for (let i = 0; i < 14; i++) play(i % 3 ? 'metal' : 'tin', { vol: 0.35 + Math.random() * 0.3, rate: 0.7 + Math.random() * 0.2, delay: i * 0.11, gap: 0 });
  },
  cork() {
    const t = ac.currentTime, o = ac.createOscillator(), g = gain();
    o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(240, t + 0.08); o.connect(g); g.connect(sfxBus);
    env(g, t, 0.005, 0.5, 0.12); o.start(t); o.stop(t + 0.2);
  },
  pour() { // running water into a bath
    const t = ac.currentTime, n = noise(), f = filt('bandpass', 1200, 0.6), g = gain();
    lfo(9, 300, f.frequency); n.connect(f); f.connect(g); g.connect(sfxBus);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 2.2); n.start(t); n.stop(t + 2.3);
  },
  hum() { // a mermaid humming far off: a soft sine voice with vibrato
    const t = ac.currentTime, notes = [440, 523, 494, 392, 440];
    const o = ac.createOscillator(); o.type = 'sine'; const g = gain(); const f = filt('lowpass', 1800);
    lfo(5.5, 6, o.frequency); notes.forEach((n, i) => o.frequency.setTargetAtTime(n, t + i * 0.7, 0.08));
    o.connect(f); f.connect(g); g.connect(sfxBus);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.08, t + 0.5); g.gain.setValueAtTime(0.08, t + 3.2); g.gain.linearRampToValueAtTime(0.0001, t + 3.8);
    o.start(t); o.stop(t + 4);
  },
};
// a recorded take (thunder, kraken, horn…) wins over the synthesised fallback
export function synth(name) { if (!ac) return; if (SFX_FILES[name]) play(name, { vol: 1, gap: 0, jitter: 0.02 }); else if (SYNTH[name]) SYNTH[name](); }

// ---------- ambience loops (each returns { level(v), stop() }) ----------
function loopNode(build) {
  const g = gain(0); g.connect(ambBus);
  const parts = build(g) || [];
  return {
    level(v) { g.gain.setTargetAtTime(v, ac.currentTime, 0.6); },
    stop() { g.gain.setTargetAtTime(0, ac.currentTime, 0.4); setTimeout(() => { parts.forEach((p) => { try { p.stop?.(); p.disconnect?.(); } catch { /* done */ } }); g.disconnect(); }, 2000); },
  };
}
// recorded ambience loops (assets/audio/amb/<file>.mp3) for some of the loops below
const AMB_SAMPLE = { waves: 'sea', rain: 'rain', kitchen: 'kitchen', hum: 'bridge' };
const ambBufs = new Map();
function sampleLoop(file) {
  return loopNode((g) => {
    let src = null, dead = false;
    if (!ambBufs.has(file)) ambBufs.set(file, fetch(`assets/audio/amb/${file}.mp3`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).catch(() => null));
    ambBufs.get(file).then((buf) => { if (!buf || dead) return; src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(g); src.start(0, Math.random() * buf.duration); });
    return [{ stop: () => { dead = true; src?.stop(); } }];
  });
}
const AMB = {
  waves: () => loopNode((g) => { const n = noise(), f = filt('lowpass', 500), a = gain(0.6); lfo(0.12, 0.45, a.gain, 0.55); lfo(0.07, 200, f.frequency, 520); n.connect(f); f.connect(a); a.connect(g); n.start(); return [n]; }),
  wind: () => loopNode((g) => { const n = noise(), f = filt('bandpass', 600, 1.2), a = gain(0.5); lfo(0.17, 350, f.frequency, 650); lfo(0.09, 0.3, a.gain, 0.45); n.connect(f); f.connect(a); a.connect(g); n.start(); return [n]; }),
  rain: () => loopNode((g) => { const n = noise(), f = filt('highpass', 1800), a = gain(0.35); n.connect(f); f.connect(a); a.connect(g); n.start(); return [n]; }),
  water: () => loopNode((g) => { const n = noise(), f = filt('bandpass', 1500, 0.5), a = gain(0.4); lfo(3.1, 0.12, a.gain, 0.4); lfo(0.5, 400, f.frequency, 1500); n.connect(f); f.connect(a); a.connect(g); n.start(); return [n]; }),
  hum: () => loopNode((g) => {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.frequency.value = 60; o2.frequency.value = 120; const a = gain(0.18);
    o1.connect(a); o2.connect(a); a.connect(g); o1.start(); o2.start();
    const ping = setInterval(() => { const t = ac.currentTime, o = ac.createOscillator(), pg = gain(); o.frequency.value = 1320; o.connect(pg); pg.connect(g); env(pg, t, 0.01, 0.15, 1.4); o.start(t); o.stop(t + 1.5); }, 4200);
    return [o1, o2, { stop: () => clearInterval(ping) }];
  }),
  kitchen: () => loopNode((g) => {
    const n = noise(), f = filt('lowpass', 380), a = gain(0.5), h = ac.createOscillator(); h.frequency.value = 118; const ha = gain(0.05);
    n.connect(f); f.connect(a); a.connect(g); h.connect(ha); ha.connect(g); n.start(); h.start();
    let alive = true;
    const clatter = () => { if (!alive) return; const k = ['pot', 'plate', 'knife', 'glass', 'pot', 'plate'][Math.floor(Math.random() * 6)]; play(k, { vol: 0.25 + Math.random() * 0.25, pan: Math.random() * 1.4 - 0.7, bus: g, gap: 0 }); setTimeout(clatter, 500 + Math.random() * 2200); };
    setTimeout(clatter, 400);
    return [n, h, { stop: () => { alive = false; } }];
  }),
  clock: () => loopNode((g) => {
    let alive = true, tock = false;
    const tick = () => { if (!alive) return; play('tick', { vol: tock ? 0.7 : 1, rate: tock ? 0.8 : 1, bus: g, gap: 0, jitter: 0.01 }); tock = !tock; setTimeout(tick, 1000); };
    tick();
    return [{ stop: () => { alive = false; } }];
  }),
  whirlpool: () => loopNode((g) => { const n = noise(), f = filt('lowpass', 300, 2), a = gain(0.8); lfo(0.6, 160, f.frequency, 320); n.connect(f); f.connect(a); a.connect(g); n.start(); return [n]; }),
};

// which loops at which level for where the player is
function wantAmbience(c) {
  // 2026-12-01: no background sound at all under the music — the player asked for silence except
  // the BGM and the sounds of their own actions. (The old per-room choices are kept below, unused.)
  return {};
  // eslint-disable-next-line no-unreachable
  const w = {};
  const stormy = c.weather === 'storm', wet = c.weather === 'rain' || stormy;
  if (!c.inRoom) {
    w.waves = 0.5; if (wet) w.rain = stormy ? 0.55 : 0.3;
    return w;
  }
  switch (c.room) {
    case 'kitchen': w.kitchen = 0.3; break; // under the galley's music now
    case 'bridge': w.hum = 0.45; break;
    case 'theater': if (c.clockDist != null) w.clock = Math.max(0, Math.min(1, 1.6 - c.clockDist / 6)) * 0.7; break;
    default: break;                                       // dining, lounge, spa, pool, cabins: music only
  }
  return w;
}

export function initSfx(getCtx) {
  const live = new Map();
  const update = () => {
    if (!ac) return;
    let c; try { c = getCtx(); } catch { return; }
    const want = wantAmbience(c);
    for (const [k, v] of Object.entries(want)) { if (!live.has(k)) live.set(k, AMB_FILES.includes(AMB_SAMPLE[k]) ? sampleLoop(AMB_SAMPLE[k]) : AMB[k]()); live.get(k).level(v); }
    for (const [k, n] of live) if (!(k in want)) { n.stop(); live.delete(k); }
    // (no random thunder / kraken any more: nothing plays unless the player did something)
  };
  setInterval(update, 500);
  const unlock = () => {
    if (!ensure()) return;
    if (ac.state === 'suspended') ac.resume();
    for (const g of ['click', 'select', 'doorOpen', 'doorClose', 'pageFlip']) load(g, 0);
    update();
  };
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);
  // a soft click for any button that has no sound of its own
  addEventListener('click', (e) => {
    const b = e.target.closest?.('button, .st-tab, .st-prof, .vn-opt');
    if (b && !b.dataset.sfx) play(b.classList.contains('vn-opt') ? 'select' : 'click', { vol: 0.45 });
  }, true);

  // 音效 slider beside the music one
  const addSlider = () => {
    const box = document.getElementById('music-ctl'); if (!box) return setTimeout(addSlider, 300);
    const wrap = document.createElement('span'); wrap.style.display = 'contents';
    wrap.innerHTML = `<button title="${T('音效静音 / 取消', 'Mute / unmute sound effects')}" data-sfx="1"></button><span>${T('音效', 'SFX')}</span><input type="range" min="0" max="100" step="1">`;
    box.append(wrap);
    const btn = wrap.querySelector('button'), sl = wrap.querySelector('input');
    const draw = () => { btn.textContent = muted || volume === 0 ? '🔇' : '🔊'; sl.value = String(Math.round(volume * 100)); };
    btn.onclick = () => { muted = !muted; store(); applyVolume(); draw(); };
    sl.oninput = () => { volume = sl.value / 100; muted = false; store(); applyVolume(); draw(); play('click', { vol: 0.6, gap: 120 }); };
    draw();
  };
  addSlider();
  return { play, synth, wantAmbience, get live() { return [...live.keys()]; } };
}

// footsteps: the floor each room is made of
const FLOOR = { lounge: 'stepWood', theater: 'stepCarpet', suite_owner: 'stepCarpet', dining: 'stepConcrete', kitchen: 'stepConcrete', spa: 'stepConcrete', pool: 'stepConcrete', bridge: 'stepConcrete' };
export function step() {}                                  // footsteps turned off
// the door you walk through
const METAL_DOOR = new Set(['kitchen', 'bridge', 'pool']);
export function door(from) { if (METAL_DOOR.has(from)) { play('latch', { vol: 0.8 }); play('doorOpen', { vol: 0.6, delay: 0.1 }); } else { play('doorOpen', { vol: 0.8 }); play('creak', { vol: 0.3, delay: 0.15 }); } }
export const doorClose = () => play('doorClose', { vol: 0.6 });

// for minigames that synthesise their own notes (the harp): the audio context and the SFX bus,
// so the 音效 slider and mute apply to them too
export const audioOut = () => (ensure() ? { ac, bus: sfxBus } : null);
