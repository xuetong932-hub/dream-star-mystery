// 小珍珠 reads the chapter openings aloud: the story card (背景 + 目标) and, once you know what you
// did, the part of the briefing about covering your tracks (what to deal with, and before when).
// The audio is made ahead of time with free Microsoft Edge neural voices (zh: 晓伊 XiaoyiNeural,
// en: Sonia en-GB) by tools/pet_voice.py; pet_lines.js maps each sentence to its file. A sentence
// with no file is skipped. Volume follows the 人声 (voice) slider; music is ducked while she reads.
import { LANG } from '../i18n.js';
import { norm, voiceLevel, duckMusic, stop as stopVoice } from '../voice.js';
import { PET_LINES } from './pet_lines.js';

const KEY = 'dreamship.pet.narrate';           // 'on' | 'off' (unset: not asked yet)
export const narratePref = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const setNarratePref = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } };

const table = new Map(Object.entries(PET_LINES[LANG] || {}).map(([t, f]) => [norm(t), f]));
export const lineFile = (text) => table.get(norm(text));

let queue = [], player = null, hooks = {}, timer = 0;
export const narrating = () => !!player || queue.length > 0;
// read these sentences one after another; onStart / onEnd let the pet change pose
export function narrate(lines, h = {}) {
  stopNarrate();
  queue = lines.map(lineFile).filter(Boolean);
  if (!queue.length) return false;
  hooks = h; stopVoice(); hooks.onStart?.(); next();
  return true;
}
function next() {
  const f = queue.shift();
  if (!f) { finish(); return; }
  player = new Audio(`assets/audio/pet/${LANG}/${f}.mp3`);
  player.volume = Math.min(1, voiceLevel());
  player.onended = () => { player = null; timer = setTimeout(next, 260); };
  player.onerror = () => { player = null; next(); };
  player.ontimeupdate = () => { if (player) player.volume = Math.min(1, voiceLevel()); };   // the slider works mid-sentence
  player.play().then(() => duckMusic(true)).catch(() => { player = null; finish(); });
}
function finish() { const h = hooks; queue = []; hooks = {}; duckMusic(false); h.onEnd?.(); }
export function stopNarrate() {
  clearTimeout(timer);
  if (player) { player.onended = player.onerror = null; player.pause(); player = null; }
  if (queue.length || hooks.onEnd) finish();
}
