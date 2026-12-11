// 小游戏里的音量按钮：每个小游戏的 ✕ 旁边加一个 🔊，点开就是大厅那组音量条（小游戏里只显示音乐和音效，人声那条藏起来）。
// 用的是同一个 #music-ctl 面板（只是把它临时提到小游戏上面），所以两边的设置永远一致。
import { T } from '../i18n.js';

const css = document.createElement('style');
css.textContent = `
#music-ctl.in-mg{z-index:95;top:62px;right:14px;bottom:auto;flex-wrap:wrap;width:max-content;max-width:calc(100vw - 28px);box-shadow:0 8px 24px rgba(0,0,0,.45)}
#music-ctl.mg-hidden{display:none}
#music-ctl.in-mg [data-ch=voice]{display:none !important}
.mg-vol-btn{font-size:17px !important;line-height:1}
.mg-vol-btn.on{outline:2px solid #e3b552;outline-offset:1px}`;
document.head.append(css);

const overlay = () => document.querySelector('body > [id^="mg-"]');
let open = false;

function setOpen(v) {
  open = v;
  const ctl = document.getElementById('music-ctl');
  if (ctl) { ctl.classList.toggle('in-mg', v); ctl.classList.toggle('mg-hidden', !v && !!overlay()); }
  document.querySelectorAll('.mg-vol-btn').forEach((b) => b.classList.toggle('on', v));
}

// put the 🔊 button just left of the minigame's ✕ (the top bar is re-rendered often, so keep re-adding it)
function addButton() {
  const ov = overlay();
  const ctl = document.getElementById('music-ctl');
  if (!ov) { if (open) setOpen(false); ctl?.classList.remove('mg-hidden'); return; }
  if (!open) ctl?.classList.add('mg-hidden');           // the lobby panel stays out of the way under the game
  const x = ov.querySelector('[data-a="close"]');
  if (!x || x.previousElementSibling?.classList.contains('mg-vol-btn')) return;
  const b = document.createElement('button');
  b.className = [...x.classList].filter((c) => !/-x$/.test(c)).join(' ') + ' mg-vol-btn' + (open ? ' on' : '');
  b.title = T('音量', 'Volume'); b.textContent = '🔊';
  b.onclick = (e) => { e.stopPropagation(); setOpen(!open); };
  x.before(b);
}

new MutationObserver(addButton).observe(document.body, { childList: true, subtree: true });
// click anywhere else in the game closes the panel
addEventListener('pointerdown', (e) => {
  if (open && !e.target.closest?.('#music-ctl, .mg-vol-btn')) setOpen(false);
}, true);
