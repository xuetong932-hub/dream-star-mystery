import { T, EN } from './i18n.js';
import { sneakReady as sneakOk, openSneak, SNEAK_ROOMS, LEVELS } from './minigames/sneak.js';
// Deck map of the Dream Star: a flat top-down plan of the ship (bow on the
// left, stern on the right) with a marker for every walk-in room. Zoom with
// the wheel or the +/− buttons, drag to pan, click a room to go there.
// Opened with the 🗺 button in the room HUD or the M key; Esc or a click
// outside the map closes it.

const IMG = 'assets/ui/ship_map.webp', IW = 2000, IH = 540;
// room markers, in map-image pixels
const SPOTS = [
  { id: 'bridge', name: T('观景驾驶台', 'Bridge'), icon: '⚓', x: 330, y: 245 },
  { id: 'pool', name: T('船头泳池', 'Bow Pool'), icon: '🏊', x: 628, y: 222 },
  { id: 'lounge', name: T('星光酒廊', 'Starlight Lounge'), icon: '🍸', x: 790, y: 222 },
  { id: 'dining', name: T('穹顶餐厅', 'Dome Restaurant'), icon: '🍽', x: 1005, y: 222 },
  { id: 'kitchen', name: T('船上厨房', "Ship's Galley"), icon: '👨‍🍳', x: 1150, y: 312 },
  { id: 'theater', name: T('海洋大剧院', 'Grand Theatre'), icon: '🎭', x: 1318, y: 205 },
  { id: 'spa', name: T('SPA 水疗', 'SPA'), icon: '💆', x: 1565, y: 312 },
  // cabins (shown one by one when zoomed in; zoomed out they gather into 客舱区)
  { id: 'suite', name: T('你的海景套房', 'Your Sea-View Suite'), icon: '🛏', x: 1500, y: 110, cabin: true },
  { id: 'suite_ella', name: T('艾拉的套房', "Ella's Suite"), icon: '💍', x: 1600, y: 110, cabin: true },
  { id: 'suite_owner', name: T('船东套房', "Owner's Suite"), icon: '👑', x: 1700, y: 110, cabin: true },
  { id: 'suite_zhe', name: T('阿哲的套房', "Zhe's Suite"), icon: '🍹', x: 1540, y: 205, cabin: true },
  { id: 'suite_carlos', name: T('卡洛斯的套房', "Carlos's Suite"), icon: '🎸', x: 1630, y: 205, cabin: true },
  { id: 'suite_priya', name: T('普丽娅的套房', "Priya's Suite"), icon: '🪷', x: 1712, y: 300, cabin: true },
  { id: 'suite_ian', name: T('伊恩的套房', "Ian's Suite"), icon: '🎵', x: 1490, y: 392, cabin: true },
  { id: 'suite_hamid', name: T('哈米德的套房', "Hamid's Suite"), icon: '📷', x: 1580, y: 392, cabin: true },
  { id: 'suite_arthur', name: T('亚瑟的套房', "Arthur's Suite"), icon: '📖', x: 1670, y: 392, cabin: true },
  { id: 'cabin_captain', name: T('船长室', "Captain's Cabin"), icon: '🧭', x: 436, y: 222 },
];
const CLUSTER = { x: 1600, y: 250 }; // where 客舱区 sits when zoomed out
// the minigames, by room — shown on the map in free exploring only (story mode keeps the map plain)
const G = {
  bar: ['🍸', T('调酒', 'Mix drinks')], harp: ['🎵', T('竖琴', 'Harp')], piano: ['🎹', T('钢琴', 'Piano')],
  kitchen: ['👨‍🍳', T('下厨', 'Cook')], waiter: ['🍽', T('服务生', 'Wait tables')], helm: ['🧭', T('驾驶游轮', 'Steer the ship')],
  spa: ['💆', T('面部护理', 'Facial')], tidy: ['🧺', T('整理房间', 'Tidy up')], safe: ['🔐', T('保险箱', 'Safe')],
};
const GAMES = { lounge: ['bar', 'harp', 'piano'], kitchen: ['kitchen'], dining: ['waiter'], bridge: ['helm'], spa: ['spa'], suite_owner: ['tidy', 'safe'] };
const gamesAt = (id, cabin) => GAMES[id] || (cabin ? ['tidy'] : []);
// the sneak levels (🎭), once switched on after an ending
const sneakTag = (id) => (SNEAK_ROOMS[id] ? `<u class="gm sk" title="${T('潜行回忆', 'Sneak · That Night')}"><em>🎭<span>${SNEAK_ROOMS[id].map((k) => LEVELS[k].who).join(' / ')}</span></em></u>` : '');
const sneakReady = () => sneakOk();
const gameTags = (list) => (list.length ? `<u class="gm" title="${list.map((k) => G[k][1]).join(' · ')}">${list.map((k) => `<em>${G[k][0]}<span>${G[k][1]}</span></em>`).join('')}</u>` : '');

const CSS = `
#shipmap{position:fixed;inset:0;z-index:65;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(4,12,28,.86);font-family:"Microsoft YaHei",system-ui,sans-serif;color:#f6ecd8}
#shipmap.on{display:flex}
#shipmap .hd{display:flex;align-items:center;gap:14px;width:min(1200px,94vw)}
#shipmap .hd h2{margin:0;font-size:20px;color:#ffd98a;letter-spacing:2px;flex:1}
#shipmap .hd button,#shipmap .tools button{font:inherit;font-size:14px;color:#f6ecd8;background:rgba(28,18,44,.9);border:1px solid #e3b552;border-radius:10px;padding:6px 14px;cursor:pointer}
#shipmap .hd button:hover,#shipmap .tools button:hover{background:#e3b552;color:#2a1a00}
#shipmap .vp{position:relative;width:min(1200px,94vw);height:max(260px,min(62vh,calc(min(1200px,94vw) * 0.42)));overflow:hidden;border-radius:16px;border:2px solid rgba(227,181,82,.8);background:#0d2a55;cursor:grab;touch-action:none;box-shadow:0 18px 50px rgba(0,0,0,.5)}
#shipmap .vp.drag{cursor:grabbing}
#shipmap .stage{position:absolute;left:0;top:0;width:${IW}px;height:${IH}px;transform-origin:0 0}
#shipmap .stage img{width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none;pointer-events:none}
#shipmap .pin{position:absolute;transform:translate(-50%,-50%) scale(var(--inv,1));display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer}
#shipmap .pin i{font-style:normal;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;font-size:20px;background:rgba(20,30,60,.88);border:2px solid #ffd98a;box-shadow:0 0 0 3px rgba(0,0,0,.35),0 4px 12px rgba(0,0,0,.5)}
#shipmap .pin b{font-size:13px;white-space:nowrap;padding:2px 8px;border-radius:8px;background:rgba(20,14,34,.85);color:#ffe7b0}
#shipmap .pin:hover i{background:#e3b552;transform:scale(1.12)}
#shipmap .pin.here i{background:#e3b552;animation:smpulse 1.3s ease-in-out infinite}
#shipmap .pin.here b::after{content:'${T(' · 你在这里', ' · You are here')}';color:#9ff0b8}
@keyframes smpulse{0%,100%{box-shadow:0 0 0 3px rgba(0,0,0,.35),0 0 0 0 rgba(255,217,138,.8)}50%{box-shadow:0 0 0 3px rgba(0,0,0,.35),0 0 0 12px rgba(255,217,138,0)}}
#shipmap .end{position:absolute;top:10px;z-index:2;font-weight:700;font-size:15px;color:#ffd98a;background:rgba(10,20,44,.88);border:1px solid #e3b552;padding:5px 12px;border-radius:999px;white-space:nowrap;pointer-events:none}
#shipmap .end.bow{left:10px}#shipmap .end.stern{right:10px}
#shipmap .stage.far .pin b{display:none}
#shipmap .pin.cabin i{width:32px;height:32px;font-size:16px;background:rgba(40,24,60,.9)}
#shipmap .stage.far .pin.cabin{display:none}
#shipmap .stage:not(.far) .pin.cluster{display:none}
#shipmap .stage.far .pin.cluster b{display:block}
#shipmap .stage.far .pin.cabin.here{display:flex}
#shipmap .stage.mid .pin.cabin b{display:none}
#shipmap .stage.mid .pin.cabin:hover b,#shipmap .stage.mid .pin.cabin.here b{display:block}
#shipmap .pin:hover{z-index:5}
#shipmap .stage.far .pin:hover b{display:block;position:absolute;top:44px}
#shipmap .pin u.gm{display:none;text-decoration:none;gap:3px;padding:2px 6px;border-radius:999px;background:rgba(72,30,96,.92);border:1px solid #ff9fd6;box-shadow:0 2px 8px rgba(0,0,0,.45)}
#shipmap.free .pin u.gm{display:flex}
#shipmap .pin u.gm.sk{display:none;background:rgba(30,40,90,.92);border-color:#8fc8ff}#shipmap .pin u.gm.sk em{color:#d6ebff}
#shipmap.free.sneak .pin u.gm.sk{display:flex}
#shipmap .sk-btn{display:none}#shipmap.free.sneak .sk-btn{display:inline-block}
#shipmap .pin u.gm em{font-style:normal;font-size:13px;display:flex;align-items:center;gap:3px;color:#ffe0f2}
#shipmap .pin u.gm em span{font-size:12px}
#shipmap .stage.far .pin u.gm em span,#shipmap .stage.mid .pin.cabin u.gm em span{display:none}
#shipmap .legend{display:none;font-size:13px;color:#ffc4e6}
#shipmap.free .legend{display:inline}
#shipmap .tools{display:flex;gap:8px;align-items:center;width:min(1200px,94vw)}
#shipmap .tools span{flex:1;font-size:13px;opacity:.75}
@media (max-width:760px){#shipmap .pin i{width:32px;height:32px;font-size:16px}#shipmap .end{font-size:12px;padding:3px 8px}}
`;

export function initShipMap({ goRoom, currentRoom, hooks }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const el = document.createElement('div'); el.id = 'shipmap';
  el.innerHTML = `<div class="hd"><h2>${T('🗺 梦幻号 · 甲板地图', '🗺 Dream Star · Deck Map')}</h2><button class="x">${T('关闭（Esc）', 'Close (Esc)')}</button></div>
    <div class="vp"><div class="end bow">${T('◀ 船头 BOW', '◀ BOW')}</div><div class="end stern">${T('船尾 STERN ▶', 'STERN ▶')}</div><div class="stage"><img src="${IMG}" alt="">
      ${SPOTS.map((s) => `<div class="pin${s.cabin ? ' cabin' : ''}" data-id="${s.id}" style="left:${s.x}px;top:${s.y}px"><i>${s.icon}</i><b>${s.name}</b>${gameTags(gamesAt(s.id, s.cabin))}${sneakTag(s.id)}</div>`).join('')}
      <div class="pin cluster" data-cluster="1" style="left:${CLUSTER.x}px;top:${CLUSTER.y}px"><i>🛏</i><b>${T('客舱区 · 放大查看各人套房', 'Cabins · zoom in to see each suite')}</b>${gameTags(['tidy', 'safe'])}${sneakTag('suite_owner')}</div>
    </div></div>
    <div class="tools"><span>${T('滚轮 / + − 缩放 · 拖动平移 · 点击房间前往', 'Wheel / + − to zoom · drag to pan · click a room to go there')} <b class="legend">${T('· 粉色标签 = 可以玩的小游戏', '· pink tags = minigames to play')}</b></span><button class="sk-btn">${T('🎭 潜行回忆', '🎭 Sneak · That Night')}</button><button data-z="1.25">+</button><button data-z="0.8">−</button><button class="reset">${T('⟲ 复位', '⟲ Reset')}</button></div>`;
  document.body.append(el);
  const vp = el.querySelector('.vp'), stage = el.querySelector('.stage');
  let s = 1, tx = 0, ty = 0, fit = 1, open = false;

  const clamp = () => {
    const W = vp.clientWidth, H = vp.clientHeight, w = IW * s, h = IH * s;
    tx = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, tx));
    ty = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, ty));
  };
  const apply = () => { clamp(); stage.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; stage.style.setProperty('--inv', String(1 / s)); stage.classList.toggle('far', s < fit * 1.9); stage.classList.toggle('mid', s < fit * 4.2); }; // pins and labels keep their screen size
  const zoomAt = (k, cx, cy) => {
    const ns = Math.min(fit * 5, Math.max(fit, s * k));
    tx = cx - ((cx - tx) * ns) / s; ty = cy - ((cy - ty) * ns) / s; s = ns; apply();
  };
  const reset = () => { fit = vp.clientWidth / IW; s = fit; tx = 0; ty = 0; apply(); };

  vp.addEventListener('wheel', (e) => { e.preventDefault(); const r = vp.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  let drag = null, moved = 0;
  vp.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; moved = 0; vp.classList.add('drag'); try { vp.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } });
  vp.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); tx += dx; ty += dy; drag = [e.clientX, e.clientY]; apply(); });
  vp.addEventListener('pointerup', (e) => {
    vp.classList.remove('drag'); drag = null;
    if (moved > 6) return; // that was a pan, not a click
    const pin = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.classList?.contains('pin'));
    if (pin?.dataset.cluster) { const r = vp.getBoundingClientRect(); zoomAt((fit * 4.4) / s, e.clientX - r.left, e.clientY - r.top); return; }
    if (pin) go(pin.dataset.id);
  });
  el.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => zoomAt(+b.dataset.z, vp.clientWidth / 2, vp.clientHeight / 2)));
  el.querySelector('.reset').addEventListener('click', reset);
  el.querySelector('.sk-btn').addEventListener('click', () => { show(false); openSneak(); });
  el.querySelector('.x').addEventListener('click', () => show(false));
  el.addEventListener('click', (e) => { if (e.target === el) show(false); }); // outside the map
  addEventListener('resize', () => { if (open) reset(); });

  const go = (id) => { show(false); if (id !== currentRoom()) goRoom(id); };
  function show(on) {
    open = on; el.classList.toggle('on', on);
    if (!on) return;
    el.classList.toggle('free', !hooks.active);   // minigame tags: free exploring only
    el.classList.toggle('sneak', sneakReady());
    const cur = currentRoom();
    el.querySelectorAll('.pin').forEach((p) => p.classList.toggle('here', p.dataset.id === cur));
    reset();
    // start a little zoomed in on where you are
    const here = SPOTS.find((p) => p.id === cur);
    if (here) { zoomAt(1.6, here.x * s + tx, here.y * s + ty); }
  }
  // while the map is open the game ignores the keyboard; Esc closes the map only
  const prevModal = hooks.modal;
  hooks.modal = () => open || prevModal();
  addEventListener('keydown', (e) => {
    if (open && e.code === 'Escape') { e.stopImmediatePropagation(); show(false); return; }
    if (e.code === 'KeyM' && !e.repeat && !open && !prevModal() && !hooks.replay()) show(true);
  }, true);
  return { show };
}
