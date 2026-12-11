// Pointing out the lie (指证台词): a witness's statement split into a few sentences on a clipboard.
// Pick the sentence that is false, pick the clue that proves it, press 「谎言指证」.
// LIES[key] = [[sentence, [clue ids that break it] ], …] — an empty list = that sentence is true.
// Every clue that breaks a sentence is one of that witness's breakers (see game.js), so a right call
// always gets the valid testimony.
import { T, EN } from '../i18n.js';
import { cluePhoto } from './deduce.js';

const L = (zh, en, breaks = [], ch = 0) => [EN ? en : zh, breaks, ch]; // ch = only said from that chapter on
export const LIES = {
  npc_bartender: [
    L('我整晚都站在吧台后面。', 'I stood behind the bar all night.', ['ledger', 'ticket']),
    L('客人一直在点单，我忙得脚不沾地。', 'People kept ordering; I was rushed off my feet.', ['ledger']),
    L('船东的夜宵我碰都没碰过，那是厨房的事。', 'I never touched the owner\'s supper — that\'s the galley\'s job.', ['ticket', 'tray']),
    L('酒廊里什么都没少，我每晚都清点一遍。', 'Nothing in the lounge has gone missing; I check every night.', ['string']),
  ],
  npc_saree: [
    L('断电前后，我一直泡在 SPA 的温泉里。', 'Before and after the blackout I was soaking in the spa.', ['petals', 'keycard']),
    L('船东的套房？我从没去过。', 'The owner\'s suite? I\'ve never been there.', ['petals', 'keycard']),
    L('SPA 里的东西，我从来不带出去。', 'I never take anything out of the spa.', ['keycard', 'tray']),
  ],
  npc_mariachi: [
    L('断电前，我在酒廊连弹了一个小时。', 'Before the blackout I played in the lounge for a whole hour.'),
    L('所有人都看见了我，我是全场的焦点。', 'Everyone saw me — every eye in the room was on me.'),
    L('我弹琴的时候酒廊一切照常，吧台那边一直忙个不停。', 'While I played the lounge was business as usual — the bar never stopped.', ['ledger']),
  ],
  npc_piper: [
    L('我九点整准时上台开演。', 'I went on stage at nine sharp.', ['clock', 'score']),
    L('开演时间是早就定好的，从来没改过。', 'The curtain time was fixed long ago and never changed.', ['score']),
    L('全场观众都能为我作证。', 'The whole audience can vouch for me.'),
  ],
  npc_elder: [
    L('21:10，我在餐厅窗边拍夜景。', 'At 21:10 I was at the restaurant window taking night shots.'),
    L('照片里站在套房窗前的，就是船东本人。', 'The man at the suite window in my photo is the owner himself.', ['photo', 'ama']),
    L('我相机上的时间准得很，断电就是九点整。', 'My camera\'s clock is spot on — the blackout was at nine sharp.', ['log']),
  ],
  npc_wine: [
    L('我整晚都在酒廊喝酒。', 'I was drinking in the lounge all night.'),
    L('船东的套房，我一步都没踏进去过。', 'I never set foot in the owner\'s suite.', ['safe']),
    L('保险箱的密码？我怎么会知道。', 'The safe\'s code? How would I know that?', ['safe']),
  ],
  npc_chef: [
    L('我和船东合作了十年，关系好得很。', 'The owner and I worked together for ten years and got on very well.', ['letter']),
    L('那份夜宵是我亲手送上去的，没经过任何人的手。', 'I took that supper up myself — it never passed through anyone else\'s hands.', ['ticket']),
    L('我做的汤绝对没问题。', 'There was nothing wrong with my soup.'),
  ],
  npc_captain: [
    L('断电的时候我一直在驾驶台，副手可以作证。', 'I was on the bridge throughout the blackout — my first officer can vouch for it.'),
    L('风暴那晚，我一整夜都没离开驾驶台。', 'On the night of the storm I never left the bridge.', ['tornlog', 'cocoa'], 5),
    L('亚瑟先生是自己失足掉下去的，我离那儿远着呢。', 'Mr Arthur lost his footing; I was nowhere near.', ['body2', 'cocoa'], 5),
    L('二十年前的事早就结案了，跟这艘船没有关系。', 'What happened twenty years ago was settled long ago; it has nothing to do with this ship.', ['manuscript'], 5),
  ],
};

// The clipboard. ctx: { key, name, clues: [{ id, name, text }], overlay, el, play }.
// Resolves to { line, id } (an accusation), 'show' (just show them a clue the old way) or null.
export function openPinpoint({ key, name, ch, clues, overlay, el, play }) {
  return new Promise((done) => {
    const { ov, close } = overlay('pp-ov');
    const finish = (v) => { close(); done(v); };
    ov._close = () => finish(null); // Esc
    ov._backdrop = () => finish(null);
    let line = -1, id = null;
    const c = el('div', 'st-card pp');
    c.innerHTML = `<div class="clip"><div class="ring"></div>
        <div class="who"><img src="assets/portraits/${key}.png"><div><small>${T('证人', 'Witness')}</small><b>${name}</b></div></div>
        <h3>${T('哪句是谎话？', 'Which line is a lie?')}</h3><div class="hl"></div>
        <div class="lines">${LIES[key].map(([s, , c], i) => (c > ch ? '' : `<div class="ln" data-i="${i}"><i>${i + 1}</i>${s}</div>`)).join('')}</div>
        <div class="pick">${T('选择证据：', 'Evidence: ')}<b>—</b></div>
        <div class="btns"><button class="st-b go" data-go disabled>${T('⚖ 谎言指证', '⚖ Point out the lie')}</button><button class="st-b" data-show>${T('只是给 ta 看看证物', 'Just show them a clue')}</button><button class="st-b" data-x>${T('算了', 'Never mind')}</button></div></div>
      <div class="ev"><div class="k">${T('物证 · 点一张选中', 'Evidence · click to pick')}</div><div class="cards">${clues.map((q) => `<div class="cd" data-id="${q.id}">${cluePhoto(q.id)}<b>${q.name}</b></div>`).join('') || `<div class="none">${T('还没有线索。', 'No clues yet.')}</div>`}</div>
        <div class="peek idle"></div>
        <div class="tip">${T('先点口供里你认为是谎话的那一句，再选能推翻它的证据。指错了会浪费时间。', 'Click the sentence you think is a lie, then the clue that disproves it. A wrong call costs time.')}</div></div>`;
    ov.append(c);
    const go = c.querySelector('[data-go]');
    // the clue's words show under the photos (hover / picked), so the cards stay pictures
    const peek = c.querySelector('.peek');
    const idle = () => { peek.className = 'peek idle'; peek.textContent = T('把鼠标移到照片上，这里会显示线索内容。', 'Hover over a photo to read the clue here.'); };
    const show = (cid) => { const q = clues.find((x) => x.id === cid); peek.className = 'peek'; peek.innerHTML = `<b>${q.name}</b>${q.text.replace(/<[^>]+>/g, '')}`; };
    idle();
    c.querySelectorAll('.cd').forEach((e) => { e.onmouseenter = () => show(e.dataset.id); e.onmouseleave = () => (id ? show(id) : idle()); });
    const upd = () => { go.disabled = line < 0 || !id; c.querySelector('.pick b').textContent = id ? clues.find((q) => q.id === id).name : '—'; };
    c.querySelectorAll('.ln').forEach((e) => { e.onclick = () => { line = +e.dataset.i; play('pin', { vol: 0.45 }); c.querySelectorAll('.ln').forEach((q) => q.classList.toggle('on', q === e)); upd(); }; });
    c.querySelectorAll('.cd').forEach((e) => { e.onclick = () => { id = e.dataset.id; show(id); play('pageFlip', { vol: 0.4 }); c.querySelectorAll('.cd').forEach((q) => q.classList.toggle('on', q === e)); upd(); }; });
    go.onclick = () => finish({ line, id });
    c.querySelector('[data-show]').onclick = () => finish('show');
    c.querySelector('[data-x]').onclick = () => finish(null);
  });
}

// was this the lie, and does this clue break it?
export const judge = (key, line, id) => { const l = LIES[key]?.[line]; if (!l) return 'none'; if (!l[1].length) return 'true'; return l[1].includes(id) ? 'hit' : 'weak'; };

export const LIES_CSS = `
.pp-ov{z-index:90}
.st-card.pp{width:min(1000px,95vw);max-height:90vh!important;display:flex;gap:18px;padding:20px!important;background:linear-gradient(180deg,#2e2014,#1c130b)!important;border:1px solid #6b4a26!important;overflow:hidden!important}
.pp .clip{position:relative;flex:1.15;min-width:0;overflow:auto;background-color:#f6eedb;color:#2b1d0c;border-radius:6px;padding:34px 22px 18px;box-shadow:0 8px 22px rgba(0,0,0,.5),inset 0 0 30px rgba(140,100,40,.18);
  background-image:repeating-linear-gradient(180deg,transparent 0 29px,rgba(80,110,160,.13) 29px 30px),linear-gradient(180deg,#fbf6ea,#efe4c8)}
.pp .ring{position:absolute;top:-12px;left:50%;width:120px;height:30px;margin-left:-60px;border-radius:6px 6px 10px 10px;background:linear-gradient(180deg,#d8d0c0,#8a8070);box-shadow:0 3px 6px rgba(0,0,0,.45)}
.pp .who{display:flex;gap:12px;align-items:center}
.pp .who img{width:66px;height:80px;object-fit:cover;object-position:top;border:4px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);transform:rotate(-3deg);background:#cbb894}
.pp .who small{display:block;color:#8a6a40;font-size:12px}.pp .who b{font-size:20px}
.pp h3{margin:14px 0 2px;font:bold 22px "STKaiti","KaiTi",serif;color:#2b1d0c}
.pp .hl{height:6px;width:150px;background:#2b1d0c;border-radius:3px;margin-bottom:10px}
.pp .ln{position:relative;cursor:pointer;margin:7px 0;padding:9px 12px 9px 36px;background:#fffdf6;border-radius:4px;font:15px/1.5 "KaiTi","STKaiti",serif;box-shadow:0 1px 3px rgba(0,0,0,.18);transition:background .15s,transform .15s}
.pp .ln i{position:absolute;left:10px;top:9px;font:bold 13px monospace;color:#9a7a4a;font-style:normal}
.pp .ln:hover{transform:translateX(3px)}
.pp .ln.on{background:#ffe14d;box-shadow:0 0 0 2px #2b1d0c}
.pp .pick{margin:12px 0 10px;font-size:14px;color:#5a4026}.pp .pick b{color:#b3241a}
.pp .btns{display:flex;gap:8px;flex-wrap:wrap}
.pp .btns .st-b[disabled]{opacity:.45;cursor:not-allowed}
.pp .ev{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;color:#e8d5b0}
.pp .ev .k{color:#e3b552;font-size:13px;letter-spacing:.08em}
.pp .cards{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:12px;align-content:start;padding:4px}
.pp .cd{position:relative;cursor:pointer;background:#fbf7ee;color:#2b1d0c;padding:6px 6px 5px;text-align:center;font:13px/1.3 "KaiTi","STKaiti",serif;box-shadow:0 3px 8px rgba(0,0,0,.45);transition:transform .12s}
.pp .cd:nth-child(3n){transform:rotate(-1.5deg)}.pp .cd:nth-child(3n+1){transform:rotate(1deg)}
.pp .cd .ph{position:relative;aspect-ratio:1;overflow:hidden;background:radial-gradient(circle at 50% 45%,#d9c39a,#8f7148)}
.pp .cd .ph .emo{position:absolute;inset:0;display:grid;place-items:center;font-size:38px}
.pp .cd .ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:sepia(.12)}
.pp .cd b{display:block;font-size:13px;color:#3a2410;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp .cd:hover{transform:rotate(0) translateY(-2px) scale(1.04);z-index:1}.pp .cd.on{transform:rotate(0) scale(1.05);box-shadow:0 0 0 3px #b3241a,0 4px 10px rgba(0,0,0,.5);z-index:1}
.pp .peek{min-height:62px;padding:8px 11px;background:#f6ecd2;color:#3a2a14;border-radius:2px;font:13px/1.5 "KaiTi","STKaiti",serif;box-shadow:0 3px 8px rgba(0,0,0,.35)}
.pp .peek b{display:block;color:#7a2e10;font-size:14.5px;margin-bottom:1px}
.pp .peek.idle{background:rgba(246,236,210,.07);color:#a89a7c;box-shadow:none;border:1px dashed rgba(201,162,78,.35)}
.pp .ev .tip{font-size:12.5px;color:#c9b28a}
.pp .none{color:#c9b28a}
@media (max-width:760px){.st-card.pp{flex-direction:column;overflow:auto!important}}
`;
