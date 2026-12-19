// Background music: one track per scene (Mureka, see 音频素材/音频索引.md).
// Two <audio> players crossfade between tracks, and a track crossfades into
// its own beginning a few seconds before it ends, so the full 2–3 minute
// pieces loop smoothly. Browsers only allow sound after a click or key press,
// so playback starts on the first one. The track is chosen twice a second
// from where the player is (title, loading screen, voyage, which room) and
// the story chapter (crime-scene, testimony, kraken and showdown variants).
import { T } from './i18n.js';

const DIR = 'assets/audio/bgm/';
const FILE = {
  title: 'M01_title', voyage: 'M02_voyage', storm: 'M03_storm', loader: 'M04_loader',
  lounge: 'M05_lounge', loungeCase: 'M06_lounge_investigation', dining: 'M07_dining', theater: 'M08_theatre',
  spa: 'M09_spa', pool: 'M10_pool', bridge: 'M11_bridge', suite: 'M12_suite',
  kitchen: 'M19_kitchen', cooking: 'M20_cooking', crime: 'M14_crime_scene', stormScene: 'M15_storm_scene', testimony: 'M16_testimony', kraken: 'M17_kraken', showdown: 'M18_showdown',
};
const ROOM_TRACK = { lounge: 'lounge', dining: 'dining', theater: 'theater', spa: 'spa', pool: 'pool', bridge: 'bridge', kitchen: 'kitchen' };
const STORMY = new Set(['storm', 'rain', 'night', 'fog']);
const FADE = 1.5, LOOP_XFADE = 4; // seconds
const KEY = 'dreamship.music';

// Which track fits right now. ctx: { title, loading, inRoom, room, weather, story, ch, silent, game }
export function pickTrack(c) {
  if (c.silent) return null;   // a minigame that makes its own music (the piano): no BGM under it
  if (c.game === 'kitchen') return 'cooking'; // the cooking minigame has its own upbeat tune (Pixabay)
  if (c.title) return 'title';
  if (c.loading) return 'loader';
  // free exploring is the relaxed side of the game: the breezy guitar-and-marimba tune by day,
  // the mermaid harp lullaby at night or in bad weather (the orchestral voyage/storm themes are the story's)
  if (!c.inRoom && !c.story) return STORMY.has(c.weather) ? 'loader' : 'pool';
  if (!c.inRoom) return STORMY.has(c.weather) ? 'storm' : 'voyage';
  const room = c.room || 'suite';
  if (c.story) {
    if (c.ch === 7) return 'showdown';
    if (c.ch === 6) return 'kraken';
    if (c.ch >= 3 && c.ch <= 5) {
      if (room === 'kitchen') return 'kitchen'; // the galley keeps its own tune (Pixabay, see 音频索引.md)
      if (room === 'lounge') return 'loungeCase';
      if (room === 'suite_owner' && c.ch === 3) return 'crime';
      if (room === 'theater' && c.ch === 5) return 'stormScene';
      return 'testimony';
    }
  }
  if (room in ROOM_TRACK) return ROOM_TRACK[room];
  return 'suite'; // every cabin and suite
}

export function initMusic(getCtx) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  let volume = saved.volume ?? 0.6, muted = !!saved.muted, unlocked = false, current = undefined;
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ volume, muted })); } catch { /* private mode */ } };
  const players = [new Audio(), new Audio()].map((a) => { a.preload = 'auto'; a.loop = false; a.volume = 0; return a; });
  const api = { duck: 1 }; // turned down while a character speaks (voice.js)
  const target = () => (muted ? 0 : volume * api.duck);
  let active = players[0]; // the one fading in; the other fades out

  const startOn = (a, name, at = 0) => {
    const src = DIR + FILE[name] + '.mp3';
    if (!a.src.endsWith(src)) a.src = src;
    try { a.currentTime = at; } catch { /* not loaded yet */ }
    a.play().catch(() => {});
  };
  function switchTo(name) {
    if (name === current) return;
    current = name;
    if (!unlocked) return;
    if (name) { const other = players.find((a) => a !== active); startOn(other, name); active = other; }
  }
  // fades, and the self-crossfade near the end of a track
  let last = performance.now();
  function tick() {
    const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
    for (const a of players) {
      const g = a === active && current ? target() : 0;
      const step = (dt / FADE) * Math.max(volume, 0.05);
      a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(g - a.volume) * Math.min(Math.abs(g - a.volume), step)));
      if (g === 0 && a.volume === 0 && !a.paused) a.pause();          // silent: stop decoding
      else if (g > 0 && a.paused && unlocked && a.src) a.play().catch(() => {}); // unmuted again
    }
    if (unlocked && current && active.duration && active.currentTime > active.duration - LOOP_XFADE) {
      const other = players.find((a) => a !== active);
      startOn(other, current, 0); active = other; // the old one fades out under the new start
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  const choose = () => { try { switchTo(pickTrack(getCtx())); } catch { /* scene not ready yet */ } };
  setInterval(choose, 500);
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    const want = current; current = undefined; switchTo(want ?? pickTrack(getCtx()));
  };
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);

  // ---- 音量：右上角 🔊 按钮 + 点开的三条音量面板 ----
  const css = document.createElement('style');
  css.textContent = `
#vol-btn{position:fixed;top:14px;right:14px;z-index:79;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:rgba(20,14,34,.82);border:1px solid rgba(227,181,82,.8);color:#ffe2a0;font-size:19px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:0}
#vol-btn.on{background:#e3b552;color:#2a1a00}
#music-ctl{position:fixed;top:62px;right:14px;z-index:79;display:grid;grid-template-columns:auto auto 1fr;align-items:center;gap:12px 10px;padding:12px 16px;border-radius:14px;
  background:rgba(20,14,34,.92);border:1px solid rgba(227,181,82,.7);font:14px "Microsoft YaHei",system-ui,sans-serif;color:#f6ecd8;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#music-ctl:not(.open):not(.in-mg){display:none}
#music-ctl button{all:unset;cursor:pointer;font-size:18px;line-height:1}
#music-ctl input{width:130px;accent-color:#e3b552;cursor:pointer}
#music-ctl span{opacity:.85}
#status{right:70px !important}
#roomhud .go{right:70px !important}
.st-title.cover .st-lang{right:66px !important}`;
  document.head.append(css);
  const ctl = document.createElement('div'); ctl.id = 'music-ctl';
  ctl.innerHTML = `<button title="${T('静音 / 取消静音', 'Mute / unmute')}"></button><span>${T('音乐', 'Music')}</span><input type="range" min="0" max="100" step="1">`;
  document.body.append(ctl);
  // 右上角一个 🔊 按钮，点开才出现三条音量（音乐 / 音效 / 人声）
  const vb = document.createElement('button'); vb.id = 'vol-btn'; vb.type = 'button';
  vb.title = T('音量', 'Volume'); vb.textContent = '🔊';
  document.body.append(vb);
  const setOpen = (v) => { ctl.classList.toggle('open', v); vb.classList.toggle('on', v); };
  vb.addEventListener('click', (e) => { e.stopPropagation(); setOpen(!ctl.classList.contains('open')); });
  ['pointerdown', 'keydown'].forEach((ev) => vb.addEventListener(ev, (e) => e.stopPropagation()));
  addEventListener('pointerdown', (e) => { if (ctl.classList.contains('open') && !e.target.closest?.('#music-ctl, #vol-btn')) setOpen(false); }, true);
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && ctl.classList.contains('open')) { setOpen(false); e.stopImmediatePropagation(); } }, true);
  const btn = ctl.querySelector('button'), slider = ctl.querySelector('input');
  const draw = () => { btn.textContent = muted || volume === 0 ? '🔇' : '🎵'; slider.value = String(Math.round(volume * 100)); };
  btn.onclick = (e) => { e.stopPropagation(); muted = !muted; store(); draw(); };
  slider.oninput = (e) => { e.stopPropagation(); volume = slider.value / 100; muted = false; store(); draw(); };
  ['pointerdown', 'keydown', 'click'].forEach((ev) => ctl.addEventListener(ev, (e) => e.stopPropagation()));
  draw();
  choose();
  api.pickTrack = pickTrack; api.players = players;
  Object.defineProperty(api, 'track', { get: () => current });
  return api;
}
