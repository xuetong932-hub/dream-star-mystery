// A red rubber stamp slammed onto the screen (「自相矛盾！」「彻底击破！」「发现蹊跷！」) — the punchy
// feedback for catching a lie or joining two clues. stampAt(parent, x, y, text):
// parent = a positioned element and x / y are px inside it (its scroll included), or
// parent = null and x / y are viewport px. grey = the soft "no match" stamp, big = the knockout one.
import { play } from '../sfx.js';

export function stampAt(parent, x, y, text, { grey = false, big = false, mid = false, hold = 2600, sound = true } = {}) {
  const st = document.createElement('div');
  st.className = 'rb-stamp' + (grey ? ' grey' : '') + (big ? ' big' : '') + (mid ? ' mid' : '') + (parent ? '' : ' fixed');
  st.textContent = text;
  st.style.setProperty('--rot', `${(grey ? 6 : -12) + (Math.random() * 6 - 3)}deg`);
  st.style.left = x + 'px'; st.style.top = y + 'px';
  (parent || document.body).append(st);
  if (sound) play(grey ? 'pin' : 'gavel', { vol: grey ? 0.4 : big ? 0.8 : 0.6, gap: 0 });
  // a little shake of whatever got stamped
  if (!grey && parent) { parent.classList.remove('rb-shake'); void parent.offsetWidth; parent.classList.add('rb-shake'); }
  setTimeout(() => st.classList.add('out'), hold); setTimeout(() => st.remove(), hold + 700);
  return st;
}

// stamp onto an element's middle (parent = the scrolling box it sits in, or the viewport)
export function stampOn(target, text, opts = {}, parent = null) {
  if (!target?.isConnected) return null;
  const r = target.getBoundingClientRect();
  if (!parent) return stampAt(null, r.left + r.width / 2, r.top + r.height / 2, text, opts);
  const p = parent.getBoundingClientRect();
  return stampAt(parent, r.left - p.left + parent.scrollLeft + r.width / 2, r.top - p.top + parent.scrollTop + r.height / 2, text, opts);
}

export const STAMP_CSS = `
.rb-stamp{position:absolute;z-index:6;transform:translate(-50%,-50%) rotate(var(--rot,-12deg));padding:4px 16px;border:4px solid #c0281a;border-radius:6px;color:#c0281a;background:rgba(255,245,235,.85);
  font:900 26px/1.1 "STKaiti","KaiTi","Microsoft YaHei",sans-serif;letter-spacing:.06em;white-space:nowrap;pointer-events:none;box-shadow:0 0 0 2px rgba(255,255,255,.6) inset,0 6px 18px rgba(0,0,0,.35);
  animation:rbstamp .32s cubic-bezier(.3,1.6,.5,1) both}
.rb-stamp.fixed{position:fixed;z-index:200}
.rb-stamp.mid{font-size:32px;padding:5px 18px;border-width:5px}
.rb-stamp.big{font-size:40px;padding:6px 22px;border-width:6px}
.rb-stamp.grey{border-color:#7a7068;color:#6a6058;background:rgba(240,236,230,.85);font-size:20px;border-style:dashed}
.rb-stamp.out{transition:opacity .6s;opacity:0}
@keyframes rbstamp{0%{transform:translate(-50%,-50%) rotate(var(--rot,-12deg)) scale(2.6);opacity:0}100%{transform:translate(-50%,-50%) rotate(var(--rot,-12deg)) scale(1);opacity:1}}
.rb-shake{animation:rbshake .28s .12s}
@keyframes rbshake{25%{translate:3px 1px}50%{translate:-3px -1px}75%{translate:2px 0}}
`;
