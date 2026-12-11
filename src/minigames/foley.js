// 拟音工具：在 Web Audio 里现场合成音效的小积木（厨房、调酒小游戏共用）。
// Everything goes through the shared SFX bus, so the 音效 slider and mute apply.
import { audioOut } from '../sfx.js';

let A = null, NB = null;
export function ctx() {
  if (A) return A;
  const o = audioOut(); if (!o) return null;
  A = o;
  NB = o.ac.createBuffer(1, o.ac.sampleRate * 2, o.ac.sampleRate);
  const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return A;
}
export const R = (a, b) => a + Math.random() * (b - a);

// ---------- building blocks ----------
export function noise(t, dur, { type = 'bandpass', f = 1000, f2, q = 1, vol = 0.3, a = 0.005, out } = {}) {
  const { ac, bus } = A;
  const s = ac.createBufferSource(); s.buffer = NB; s.loop = true;
  const b = ac.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q;
  if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(out || bus);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  return g;
}
export function tone(t, dur, { f = 440, f2, type = 'sine', vol = 0.3, a = 0.003, out } = {}) {
  const { ac, bus } = A;
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out || bus); o.start(t); o.stop(t + dur + 0.05);
}
// small sound atoms
export const thud = (t, f = 140, vol = 0.45, dur = 0.14) => { tone(t, dur, { f, f2: f * 0.45, vol }); noise(t, 0.05, { type: 'lowpass', f: 900, vol: vol * 0.35 }); };
export const plop = (t, f = 380, vol = 0.32) => { tone(t, 0.07, { f, f2: f * 2.6, vol, a: 0.002 }); noise(t, 0.04, { f: 1800, q: 2, vol: vol * 0.25 }); };
export const click = (t, f = 3500, vol = 0.18) => noise(t, 0.018, { f, q: 3, vol, a: 0.001 });
export const clack = (t, f = 1100, vol = 0.28) => { tone(t, 0.05, { f, f2: f * 0.8, type: 'triangle', vol, a: 0.001 }); noise(t, 0.03, { f: f * 2, q: 4, vol: vol * 0.6, a: 0.001 }); };
export const clink = (t, f = 2600, vol = 0.12) => { for (const m of [1, 2.76, 5.4]) tone(t, 0.35 / m + 0.05, { f: f * m, vol: vol / m, a: 0.001 }); };
export const swoosh = (t, dur = 0.3, f = 500, f2 = 2200, vol = 0.22, type = 'bandpass') => noise(t, dur, { type, f, f2, q: 0.9, vol, a: dur * 0.4 });
export const au = () => A;

export function loopBase(build) {
  if (!ctx()) return { set() {}, stop() {} };
  const { ac, bus } = A;
  const g = ac.createGain(); g.gain.value = 0.0001; g.connect(bus);
  const st = { v: 0, alive: true, parts: [] };
  build(g, st);
  g.gain.setTargetAtTime(1, ac.currentTime, 0.08);
  return {
    set(v) { st.v = Math.max(0, Math.min(1.2, v)); st.onSet?.(st.v); },
    stop() {
      if (!st.alive) return; st.alive = false;
      g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.12);
      setTimeout(() => { st.parts.forEach((p) => { try { p.stop?.(); } catch { /* done */ } }); clearInterval(st.timer); g.disconnect(); }, 800);
    },
  };
}
export function bed(g, st, type, f, q, vol) {   // a filtered-noise bed that keeps running
  const { ac } = A;
  const s = ac.createBufferSource(); s.buffer = NB; s.loop = true;
  const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
  const v = ac.createGain(); v.gain.value = vol;
  s.connect(b); b.connect(v); v.connect(g); s.start(0, Math.random() * 1.5); st.parts.push(s);
  return { b, v };
}
