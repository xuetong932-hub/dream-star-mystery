// Character voices in conversations.
//  • B tier: recorded key lines (LibTV · MiniMax speech-2.8-hd), listed in
//    voice_manifest.js by the exact line text, per language. While a recorded
//    line plays the music is turned down.
//  • A tier: every other line gets a soft "talking" murmur while the text
//    types out: short synthesised syllables, pitched per character (captain
//    low, children high, Carlos quick). Free, no files.
// Volume: 人声 slider beside the music and SFX sliders.
import { VOICE_LINES } from './voice_manifest.js';
import { LANG, T } from './i18n.js';

const KEY = 'dreamship.voice';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
let volume = saved.volume ?? 1, muted = !!saved.muted;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ volume, muted })); } catch { /* private mode */ } };
const level = () => (muted ? 0 : volume);

// the line as written in the game, minus stage directions in brackets
export const norm = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/（[^）]*）|\([^)]*\)/g, '').replace(/\s+/g, '').trim();
const table = (() => { const m = new Map(); for (const [t, f] of Object.entries(VOICE_LINES[LANG] || {})) m.set(norm(t), f); return m; })();
export const hasLine = (text) => table.has(norm(text));

// A-tier talking sound: base pitch (Hz), syllable rate, waveform
const TALK = {
  npc_captain: [95, 1, 'triangle'], npc_bartender: [130, 1, 'triangle'], npc_mariachi: [150, 1.3, 'triangle'], npc_piper: [110, 0.8, 'triangle'],
  npc_elder: [105, 0.8, 'sine'], npc_business: [140, 1.1, 'triangle'], npc_chef: [135, 1.3, 'square'],
  npc_saree: [220, 0.8, 'sine'], npc_wine: [290, 1.3, 'sine'],
  npc_africa: [420, 1.3, 'sine'], npc_qipao: [400, 0.9, 'sine'], npc_kimono: [430, 1.1, 'sine'], npc_egypt: [410, 1, 'sine'],
};
let ac = null, out = null;
const ensure = () => { if (ac) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ac = new AC(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); return true; };
addEventListener('pointerdown', () => { if (ensure() && ac.state === 'suspended') ac.resume(); }, true);

function syllable(key) {
  if (!ac || !level()) return;
  const [f0, , wave] = TALK[key] || [160, 1, 'triangle'];
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
  o.type = wave; o.frequency.setValueAtTime(f0 * (0.9 + Math.random() * 0.25), t); o.frequency.linearRampToValueAtTime(f0 * (0.85 + Math.random() * 0.2), t + 0.07);
  f.type = 'lowpass'; f.frequency.value = Math.min(2400, f0 * 6);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * level(), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1);
}

let player = null;
const duck = (on) => { if (window.__music) window.__music.duck = on ? 0.4 : 1; };
// for the pet's narration (story/narrate.js): same 人声 slider, same music ducking
export const voiceLevel = () => level();
export const duckMusic = (on) => duck(on);
export function stop() { if (player) { player.pause(); player.onended = null; player = null; } duck(false); }

// Called when a character's line starts. Returns true when a recorded line
// plays (then the caller skips the murmur).
export function speak(key, text) {
  stop();
  const f = table.get(norm(text));
  if (!f || !level()) return false;
  player = new Audio(`assets/audio/voice/${LANG}/${f}.mp3`);
  player.volume = Math.min(1, level());
  player.onended = () => { player = null; duck(false); };
  player.play().then(() => duck(true)).catch(() => { player = null; });
  return true;
}
// one murmur syllable per few typed characters
let n = 0;
export function murmur(key) {
  const rate = (TALK[key] || [0, 1])[1];
  n += 1; if (n % Math.max(2, Math.round(3 / rate)) === 0) syllable(key);
}

// 人声 slider beside the music / SFX sliders
(function addSlider() {
  const box = document.getElementById('music-ctl'); if (!box) return setTimeout(addSlider, 300);
  const wrap = document.createElement('span'); wrap.style.display = 'contents';
  wrap.dataset.ch = 'voice';
  wrap.innerHTML = `<button title="${T('人声静音 / 取消', 'Mute / unmute voices')}" data-sfx="1"></button><span>${T('人声', 'Voice')}</span><input type="range" min="0" max="100" step="1">`;
  box.append(wrap);
  const btn = wrap.querySelector('button'), sl = wrap.querySelector('input');
  const draw = () => { btn.textContent = muted || volume === 0 ? '🔇' : '🗣'; sl.value = String(Math.round(volume * 100)); };
  btn.onclick = () => { muted = !muted; store(); if (player) player.volume = level(); draw(); };
  sl.oninput = () => { volume = sl.value / 100; muted = false; store(); if (player) player.volume = level(); draw(); };
  draw();
})();
