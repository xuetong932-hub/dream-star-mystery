// 《竖琴弦上的血》 — the mystery mode. Owns the case state (profession,
// chapter, clues, statements), places the clue props in the rooms, runs the
// conversations, moves the voyage on chapter by chapter and draws the story UI:
// title, profession pick, chapter cards, objectives, notebook, accusation, endings.
import * as THREE from 'three';
import { hooks } from './hooks.js';
import { CAST, CONSPIRATORS, SUSPECTS, WITNESSES, PROFESSIONS, CHAPTERS, CLUES, TALK, DIARY, MEMORY, ENDINGS, EPILOGUE, VOYAGE_START } from './data.js';
import { buildProp, sparkle, inspectView } from './props.js';
import { PROFILE, pickTalk } from './dialogue.js';
import { VICTOR, ABSENT, relationMap, REL_CSS } from './relations.js';
import { T, EN, LANG, setLang } from '../i18n.js';
import { play, synth } from '../sfx.js';
import { runTour, tourOpen, tourSeen, tourReset, tourMark, artReady, TOUR_CSS } from './tour.js';
import { createPet, PET_CSS } from './pet.js';
import { narrate, stopNarrate, narrating, narratePref, setNarratePref } from './narrate.js';
import { speak, murmur, stop as stopVoice } from '../voice.js';
import { COVER, OWN_CASE, EXPOSED, SUS_MAX, COVER_ENDINGS, COVER_EPILOGUE, DID, CRIME, SEARCH } from './cover.js';
import { BOTTLE_INITIAL, AUTO_CLUES } from './roles_extra.js';
import { playComic, COMIC_CSS, CARD_ART } from './comics.js';
import { OBSERVE, OBSERVE_CSS } from './observe.js';
import { DECO_CSS } from './ui_deco.js';
import { DEDUCTIONS, DEDUCE_CSS, ASK, cluePhoto } from './deduce.js';
import { openTimeline, TL_CSS } from './timeline.js';
import { stampAt, stampOn, STAMP_CSS } from './stamp.js';
import { LIES, openPinpoint, judge, LIES_CSS } from './lies.js';
import { ROLE_STORY, SUMMARY_CSS } from './summary.js';
import { openBar, barOpen } from '../minigames/bar.js';
import { openKitchen, kitchenOpen } from '../minigames/kitchen.js';
import { openHarp, harpOpen } from '../minigames/harp.js';
import { openWaiter, waiterOpen } from '../minigames/waiter.js';
import { openSpa, spaOpen } from '../minigames/spa.js';
import { openTidy, tidyOpen } from '../minigames/tidy.js';
import { openSafe, safeOpen } from '../minigames/safe.js';
import { openPiano, pianoOpen } from '../minigames/piano.js';
import { openHelm, helmOpen } from '../minigames/helm.js';
import { openSneak, sneakOpen, sneakOn, sneakUnlocked, sneakReady, playUnlock, setSneakOn, SNEAK_ROOMS, LEVELS as SNEAK_LEVELS } from '../minigames/sneak.js';
import { SUITES } from '../suites.js';
import { addNpc } from '../rooms_lux.js';
import { replayScenes, REPLAY_TEXT, REPLAY_CSS } from './replay.js';
import { openAct, actOpen, closeAct, MEMORY_ACTS_CSS } from './memory_acts.js';
// what each clue sounds like when you pick it up / look it over
const PROP_SFX = { tray: [['plate', 0.7], ['glass', 0.5, 0.12]], safe: [['safe', 0.9]], book: [['bookOpen', 0.8]], deliverybook: [['bookOpen', 0.8]], papers: [['pageFlip', 0.8]], tornlog: [['pageFlip', 0.8]], letter: [['pageFlip', 0.7], ['cloth', 0.4]], card: [['pageFlip', 0.6]], stand: [['pageFlip', 0.7]], lectern: [['bookOpen', 0.8]], plaque: [['metal', 0.6]], photo: [['glass', 0.4]], harp: [['pluck', 0.9]], oilbag: [['leather', 0.8]], samplecab: [['latch', 0.6], ['glass', 0.5, 0.2]], bottle: [['glass', 0.7], ['cork']], tub: [['pour']], petals: [['cloth', 0.4]], clock: [['tick', 0.9], ['tick', 0.7, 1]], body: [['cloth', 0.6]], body2: [['cloth', 0.6]] };
const propSound = (prop) => (PROP_SFX[prop] || [['scratch', 0.4]]).forEach(([g, vol, delay]) => (g === 'cork' || g === 'pour' ? synth(g) : play(g, { vol, delay, gap: 0 })));

const SAVE_KEY = 'dreamship.mystery.v1';
const INTRUDER = 'intruder';
const MASTERMIND = 'npc_bartender'; // case one is solved by naming the one who planned it: Zhe
let S = null;        // the case in progress
let api = null;      // { goRoom(id), setShipX(x), setWeather(k), inRoom() }
const UI = {};
const open = new Set(); // panels currently open (freeze the player)
let sparkles = new Map();
let propOf = new Map(); // clue id → its prop group in the current room

// ---------- state ----------
// the ~15-minute quick run (S.quick) keeps its own save, so it never touches the full case
const QUICK_KEY = 'dreamship.mystery.quick.v1';
const keyOf = (s) => (s?.quick ? QUICK_KEY : SAVE_KEY);
const save = () => { if (S) localStorage.setItem(keyOf(S), JSON.stringify(S)); };
const loadSave = (key = SAVE_KEY) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const have = (id) => S.clues.includes(id);
const prof = () => PROFESSIONS[S.prof];
const self = () => prof().npc;
const nameOf = (k) => (k === self() ? T(`${CAST[k].name}（你）`, `${CAST[k].name} (you)`) : CAST[k].name);
const avail = (c) => c.ch <= S.ch && (!c.until || S.ch <= c.until);
// A statement (口供) only becomes a valid testimony (有效证词) once you present
// a clue that contradicts it. Presented clues are remembered in S.flags.
const breakers = (k) => { const t = TALK[k]; if (!t?.testimony) return []; return [...new Set([...t.testimony.contradicts, ...Object.keys(t.confront || {})])].filter((id) => id !== 'memorial'); };
const valid = (k) => breakers(k).some((id) => S.flags[`conf:${k}:${id}`]);
// You are one of the passengers? Then texts that name you say 「你」 instead.
const persp = (t) => {
  const n = S && self() ? CAST[self()].name : null;
  if (!n || !t) return t;
  if (!EN) return t.split(n).join('你');
  // English: "Zhe's ledger" → "your ledger", "Zhe was" → "you were"; capitalise at sentence starts
  return t.replace(new RegExp(`\\b${n}'s\\b`, 'g'), 'your').replace(new RegExp(`\\b${n}\\b`, 'g'), 'you')
    .replace(/\byou was\b/g, 'you were').replace(/\byou is\b/g, 'you are').replace(/\byou has\b/g, 'you have')
    .replace(/(^|[.!?…]\s+|["“(:]\s*)(you|your)\b/g, (m, a, w) => a + w[0].toUpperCase() + w.slice(1));
};
// extra lines a clue gets for some roles (the plan in the bottle is signed by you)
const ROLE_EXTRA = { bottle: Object.fromEntries(Object.entries(BOTTLE_INITIAL).map(([p, c]) => [p, T(`其中的「${c}」——是你自己。`, `The "${c}" among them — is you.`)])) };
// ---------- playing a killer: covering up (see cover.js) ----------
const COV = () => (S ? COVER[S.prof] : null);
const covering = () => !!COV() && S.ch >= COV().since;            // your memories are back
// ---------- the room search (cover.js SEARCH): tidy your cabin before the searchers come ----------
const SRX = () => (S ? SEARCH[S.prof] || null : null);
const searchAt = (sr) => { const [h, m] = sr.at[1].split(':').map(Number); return (sr.at[0] - 1) * 1440 + h * 60 + m; };
const searched = () => !!S?.flags.search;                        // you cleaned up, or the searchers have been
const searchFound = () => S?.flags.search?.left || [];          // the evidence they found
const searchItem = (id) => SRX()?.items.find((it) => it.id === id);
// the search time has come (or the chapter is over) and you never went: everything in the cabin is found
function checkSearch() {
  const sr = SRX(); if (!sr || !hooks.active || searched() || S.ch < sr.ch) return;
  if (S.ch === sr.ch) S.flags.searchSeen = 1;
  else if (!S.flags.searchSeen) return;                          // a save from before the search existed: never warned, never searched
  if (S.ch > sr.ch || (S.clock ?? 0) >= searchAt(sr)) {
    S.flags.search = { left: sr.items.map((it) => it.id), missed: 1 }; save();
    toast(T(`${sr.at[1]}，搜查的人来过你的房间，搜出了 ${sr.items.length} 件证物。嫌疑 +${sr.items.length}`, `At ${sr.at[1]} the searchers went through your cabin and found ${sr.items.length} pieces of evidence. Suspicion +${sr.items.length}`));
  }
}
function openSearch() {
  const sr = SRX(); checkSearch();
  if (!sr || searched()) { toast(T('房间已经搜查过了。', 'Your cabin has already been searched.')); return; }
  const su = SUITES[sr.suite];
  openTidy({ owner: su.npc, room: su.name, search: { items: sr.items, limit: 180, at: sr.at[1], onEnd: (left) => {
    S.flags.search = { left }; spend(30); save();
    if (left.length) susToast(left.length); else toast(T('证物都处理掉了，搜查的人什么也找不到。', 'The evidence is gone — the searchers will find nothing.'));
    refreshHud();
  } } });
}
const tampered = (id) => !!S?.flags[`tamper:${id}`];
const swayed = (k) => !!S?.flags[`sway:${k}`];
// Tampering has a deadline: each piece of evidence can be doctored only until a set time in the chapter
// it becomes yours to hide (staggered, so you have to choose an order). After that someone else has
// already seen it, and it stays as it is.
const activeCh = (id) => Math.max(COV().since, CLUES[id].ch);
function deadline(id) {
  const c = COV(), a = activeCh(id);
  const same = Object.keys(c.evidence).filter((e) => activeCh(e) === a);
  return chapterClock(a) + 50 + 35 * same.indexOf(id);
}
const lost = (id) => !!COV()?.evidence[id] && !tampered(id) && (S.ch > activeCh(id) || (S.clock ?? 0) > deadline(id));
// what still points at you: untouched evidence (once its chapter has come) + witnesses not talked round + clumsy answers
function traces() {
  const c = COV(); if (!c) return [];
  const out = [];
  for (const id of Object.keys(c.evidence)) if (CLUES[id].ch <= S.ch && !tampered(id)) out.push(CLUES[id].name);
  for (const k of Object.keys(c.witnesses)) if (!swayed(k)) out.push(T(`${CAST[k].name}的记忆`, `what ${CAST[k].name} remembers`));
  for (const id of searchFound()) { const it = searchItem(id); if (it) out.push(T(`房间里搜出的${it.n}`, `${it.n} (found in your cabin)`)); }
  return out;
}
// Friends speak up for you: everyone whose trust (好感) reaches ALLY hearts takes your side at the final
// vote — their vote is cancelled ("免除一票") and your suspicion drops by one, for at most MAX_ALLIES people.
const ALLY = 2, MAX_ALLIES = 2;
const KIDS = new Set(['npc_kimono', 'npc_egypt', 'npc_africa', 'npc_qipao']);
// four ordinary passengers who also have a say at the vote on the ice (art from the waiter game)
const PAX = {
  pax_1: { name: T('草帽小姐', 'Sun-hat Lady') }, pax_2: { name: T('老绅士', 'Old Gentleman') },
  pax_4: { name: T('珍珠夫人', 'Pearl Lady') }, pax_5: { name: T('夏威夷大叔', 'Aloha Dad') },
};
const SHE = new Set(['npc_saree', 'npc_wine', 'pax_1', 'pax_4']);   // for 他/她 and he/she in the vote
const he = (k, en = 'he') => T(SHE.has(k) ? '她' : '他', SHE.has(k) ? { he: 'she', him: 'her', He: 'She' }[en] : en);
const vName = (k) => CAST[k]?.name || PAX[k]?.name || k;
const CREW = () => Object.keys(NPC_ROOM).filter((k) => k !== self() && k !== 'npc_business' && !KIDS.has(k));   // the adults on board (Arthur is dead by the end)
const VOTERS = () => [...CREW(), ...Object.keys(PAX)];
const allies = () => CREW().filter((k) => (S.trust?.[k] || 0) >= ALLY);
const pardons = () => (COV() ? Math.min(MAX_ALLIES, allies().length) : 0);
const rawSuspicion = () => (COV() ? traces().length + (S.flags.susTalk || 0) + (S.flags.sneak || 0) + (S.flags.acts || 0) : 0);   // sneak: the stealth level in your memory (−1 unseen, +1 per witness)
const suspicion = () => Math.max(0, rawSuspicion() - pardons());
const clueText = (id) => (tampered(id) && COV()?.evidence[id] ? COV().evidence[id].done : persp(CLUES[id].text) + (ROLE_EXTRA[id]?.[S.prof] ? '<br><b>' + ROLE_EXTRA[id][S.prof] + '</b>' : ''));
const susShift = (d) => { S.flags.susTalk = Math.max(0, (S.flags.susTalk || 0) + d); };
const susToast = (d) => toast(d < 0 ? T(`嫌疑 ${d}（现在 ${suspicion()}）`, `Suspicion ${d} (now ${suspicion()})`) : T(`嫌疑 +${d}（现在 ${suspicion()}）`, `Suspicion +${d} (now ${suspicion()})`));
// chapter 1: meet two grown-ups, in the dome restaurant or anywhere else on board.
// The children only wave at you in chapter 1 (talking to them was never needed).
const kidCh1 = (k) => !!(hooks.active && S?.ch === 1 && KIDS.has(k));
const need1 = () => (S?.quick ? 1 : 2);
const talkedIn = (ch) => new Set(Object.keys(S.talked).filter((k) => k.startsWith(ch + ':')).map((k) => k.split(':')[1]));
const met1 = () => [...talkedIn(1)].filter((k) => !KIDS.has(k)).length;

function linesFor(key) {
  const t = TALK[key]; if (!t) return ['……'];
  let best = null;
  for (let c = 1; c <= S.ch; c++) if (t[c]) best = t[c];
  return best || ['……'];
}

// ---------- the ship's clock ----------
// S.clock = minutes since 00:00 on day 1 of the voyage. It runs while you play
// (1 game minute every 2 real seconds) and each look / talk takes a few minutes.
const WEEK = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateTxt = (c) => (EN ? `${c.week}, ${MON[c.month - 1]} ${c.date}` : `${c.month}月${c.date}日 ${c.week}`);
const chapterClock = (n) => { const C = CHAPTERS[n]; const [hh, mm] = C.time.split(':').map(Number); return (C.day - 1) * 1440 + hh * 60 + mm; };
function clockParts(min = S.clock) {
  const day = Math.floor(min / 1440) + 1, m = Math.floor(min % 1440);
  const d = new Date(Date.parse(VOYAGE_START + 'T00:00:00Z') + (day - 1) * 864e5);
  const hh = Math.floor(m / 60), mm = m % 60;
  return { day, month: d.getUTCMonth() + 1, date: d.getUTCDate(), week: WEEK[d.getUTCDay()], hh, mm, hm: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` };
}
const spend = (minutes) => { if (S) { S.clock = (S.clock ?? chapterClock(S.ch)) + minutes; drawClock(); checkSearch(); } };
function drawClock() {
  if (!UI.clock) return;
  document.body.classList.toggle('story-on', !!(hooks.active && S));
  if (!hooks.active || !S) { UI.clock.style.display = 'none'; return; }
  S.clock ??= chapterClock(S.ch);
  const c = clockParts();
  const icon = c.hh >= 6 && c.hh < 17 ? '☀️' : c.hh >= 17 && c.hh < 19 ? '🌇' : '🌙';
  UI.clock.style.display = 'grid';
  // the chapter sits beside the time: its name (click for the briefing) and how many objectives are done
  const obj = objectives(), od = obj.filter((o) => o.d).length;
  const go = [chapterDone() && ['next', T('▶ 进入下一章', '▶ Next chapter')], S.ch === 7 && ['accuse', T('⚖ 发起指认', '⚖ Accuse')]].filter(Boolean);
  const h = `<div class="tm"><span class="ic">${icon}</span><span class="hm">${c.hm}</span><span class="dt">${T(`航行第 ${c.day} 天`, `Voyage day ${c.day}`)}<br>${dateTxt(c)}</span></div>`
    + `<div class="chp" title="${T('点击查看本章说明', 'Click for the chapter briefing')}"><b>${CHAPTERS[S.ch].title}</b><em title="${T('本章目标', 'Chapter objectives')}">${od}/${obj.length}</em></div>`
    + susHTML() + (go.length ? `<div class="st-btns">${go.map(([k, t]) => `<button class="st-b go" data-go="${k}">${t}</button>`).join('')}</div>` : '');
  if (UI.clock._h === h) return;            // redrawn every second: only touch the page when something changed
  UI.clock._h = h; UI.clock.innerHTML = h;
  UI.clock.querySelector('.chp').onclick = () => { if (!open.size) brief(); };
  UI.clock.querySelector('[data-go=next]')?.addEventListener('click', nextChapter);
  UI.clock.querySelector('[data-go=accuse]')?.addEventListener('click', accuse);
  placeHud();
}
function susHTML() {
  if (!covering()) return '';
  const v = suspicion(), pd = pardons();
  return `<div class="st-sus ${v < EXPOSED ? 'ok' : ''}">${T('嫌疑', 'Suspicion')} <b>${'●'.repeat(Math.min(v, SUS_MAX))}${'○'.repeat(Math.max(0, SUS_MAX - v))}</b> ${v}/${SUS_MAX} · ${v < EXPOSED ? T('暂时安全', 'safe for now') : T(`到 ${EXPOSED} 会被识破`, `found out at ${EXPOSED}`)}${pd ? T(` · 💛 好感免除 ${pd}`, ` · 💛 ${pd} pardoned`) : ''}</div>`;
}
// the tool column hangs just under the clock box, whatever its height
function placeHud() {
  if (!UI.hud || !UI.clock) return;
  const r = UI.clock.getBoundingClientRect();
  if (r.height) UI.hud.style.top = Math.round(r.bottom + 10) + 'px';
}

// ---------- objectives ----------
const CH4_CLUES = ['string', 'ledger', 'clock', 'score', 'photo', 'ama', 'log', 'keycard', 'pearl', 'sample', 'ticket', 'letter'];
const CH3_CLUES = ['neck', 'bath', 'petals', 'safe', 'tray'];
const CH5_CLUES = ['body2', 'manuscript', 'cocoa', 'tornlog', 'memorial'];
const Q_TESTI = () => (S?.quick ? 2 : 5), Q_CLUES = () => (S?.quick ? 3 : 6);   // chapter four, quick run vs full
function objectives() {
  const o = [];
  const c = S.ch;
  if (c === 1) {
    o.push({ t: T('阅读船东的欢迎卡（穹顶餐厅）', 'Read the owner\'s welcome card (Dome Restaurant)'), d: have('welcome') });
    const n = met1(), k = need1(); o.push({ t: T(`与乘客交谈（${Math.min(n, k)}/${k}）`, `Talk to passengers (${Math.min(n, k)}/${k})`), d: n >= k });
  } else if (c === 2) {
    o.push({ t: T('查看晨星号的竖琴（星光酒廊）', 'Look at the Morning Star\'s harp (Starlight Lounge)'), d: have('harp') });
    o.push({ t: S.prof === 'captain' ? T('回忆晨星号的往事（已知）', 'Remember the Morning Star (known)') : T('听船长讲晨星号的故事（观景驾驶台）', 'Hear the captain tell the Morning Star\'s story (Bridge)'), d: have('legend') });
  } else if (c === 3) {
    const got = CH3_CLUES.filter(have).length, all = CH3_CLUES.length;   // one line with a count, not one line per clue
    o.push({ t: T(`船东套房里的疑点（${got}/${all}）`, `Odd things in the owner's suite (${got}/${all})`), d: got >= all });
  } else if (c === 4) {
    const need = WITNESSES.filter((k) => k !== self());
    const got = need.filter(valid).length, want = Math.min(Q_TESTI(), need.length);
    o.push({ t: T(`取得有效证词（${Math.min(got, want)}/${want}）`, `Valid testimonies (${Math.min(got, want)}/${want})`), d: got >= want });
    const cl = CH4_CLUES.filter(have).length;
    o.push({ t: T(`收集线索（${Math.min(cl, Q_CLUES())}/${Q_CLUES()}）`, `Clues collected (${Math.min(cl, Q_CLUES())}/${Q_CLUES()})`), d: cl >= Q_CLUES() });
  } else if (c === 5) {
    for (const id of CH5_CLUES) o.push({ t: have(id) ? CLUES[id].name : (EN ? { body2: 'By the theatre clock', manuscript: 'Pages scattered in the theatre', cocoa: 'Ask head chef Marco (Ship\'s Galley)', tornlog: 'The chart table on the bridge', memorial: 'The marble pedestal by the bow pool' } : { body2: '剧院大钟旁', manuscript: '剧院里散落的纸页', cocoa: '问问主厨马可（船上厨房）', tornlog: '驾驶台的海图桌', memorial: '船头泳池的大理石基座' })[id], d: have(id) });
  } else if (c === 6) {
    o.push({ t: T('找到美人鱼送来的东西（船头泳池）', 'Find what the mermaid brought (Bow Pool)'), d: have('bottle') });
    if (S.prof !== 'captain') o.push({ t: T('把漂流瓶的事告诉船长（观景驾驶台）', 'Tell the captain about the bottle (Bridge)'), d: !!S.flags.warned });
  } else if (c === 7) {
    o.push({ t: T('发起指认', 'Make your accusation'), d: false });
  }
  // the room search: not needed to finish the chapter, but leave it and the searchers find everything
  const sr = SRX();
  if (sr && c === sr.ch && covering()) {
    const n = searchFound().length;
    o.push({ opt: true, d: searched(), t: !searched() ? T(`⏰ ${sr.at[1]} 前回到${SUITES[sr.suite].name}清理房间（${sr.items.length} 件证物）`, `⏰ Clean up ${SUITES[sr.suite].name} before ${sr.at[1]} (${sr.items.length} pieces of evidence)`)
      : n ? T(`房间被搜查：搜出 ${n} 件证物`, `Cabin searched: ${n} piece${n > 1 ? 's' : ''} of evidence found`) : T('搜查前清理好了房间', 'Cabin cleaned before the search') });
  }
  return o;
}
// ---------- hints ----------
// One hint is earned for every chapter you finish. A hint points at the next
// unfinished step; asking again about the same step is free.
const ROOM_NAME = EN ? { suite_owner: 'Owner\'s Suite', dining: 'Dome Restaurant', theater: 'Grand Theatre', lounge: 'Starlight Lounge', spa: 'SPA', bridge: 'Bridge', pool: 'Bow Pool', suite: 'Sea-View Suite', kitchen: 'Ship\'s Galley' }
  : { suite_owner: '船东套房', dining: '穹顶餐厅', theater: '海洋大剧院', lounge: '星光酒廊', spa: 'SPA 水疗', bridge: '观景驾驶台', pool: '船头泳池', suite: '海景套房', kitchen: '船上厨房' };
const NPC_ROOM = { npc_captain: 'bridge', npc_piper: 'theater', npc_kimono: 'theater', npc_egypt: 'theater', npc_bartender: 'lounge', npc_wine: 'lounge', npc_mariachi: 'lounge', npc_business: 'dining', npc_elder: 'dining', npc_africa: 'dining', npc_qipao: 'dining', npc_saree: 'spa', npc_chef: 'kitchen' };
const WHERE_EN = {
  welcome: 'a glinting card on a table near the restaurant entrance', harp: 'the golden harp beside the lounge piano', neck: 'the big bed in the suite', bath: 'beside the suite\'s bath', petals: 'the rug in the middle of the suite', safe: 'the safe against the suite wall',
  string: 'the golden harp in the lounge — look again, closely', ledger: 'on the lounge bar', clock: 'the big clock at front left of the theatre stage', score: 'the music stand at front right of the theatre stage', photo: 'a table by the restaurant window',
  log: 'the lectern beside the helm on the bridge', keycard: 'the essential-oil pouch in the spa', body2: 'on the floor beside the theatre clock', manuscript: 'on the floor at front right of the theatre stage steps', tornlog: 'the tilted chart table in the corner of the bridge',
  memorial: 'the marble pedestal by the bow pool', bottle: 'the edge of the bow pool',
  tray: 'the bedside table to the left of the suite\'s bed', sample: 'the glass-door sample fridge by the galley\'s back wall', ticket: 'the logbook on the low counter beside the copper-pan shelf in the galley', letter: 'the crumpled paper on the galley\'s prep island',
};
const WHERE_ZH = {
  welcome: '餐厅入口附近的餐桌上，有一张闪着光的卡片', harp: '酒廊钢琴旁那架金色竖琴', neck: '套房的大床上', bath: '套房浴缸边', petals: '套房中央的地毯上', safe: '套房墙边的保险箱',
  string: '酒廊的金色竖琴——再仔细看一次', ledger: '酒廊的吧台上', clock: '剧院舞台左前方的大钟', score: '剧院舞台右前方的谱架', photo: '餐厅靠窗的一张餐桌',
  log: '驾驶台舵台旁的讲台', keycard: 'SPA 水疗里的精油包', body2: '剧院大钟旁边的地上', manuscript: '剧院舞台台阶右前方的地上', tornlog: '驾驶台角落那张倾斜的海图桌',
  memorial: '船头泳池边的大理石基座', bottle: '船头泳池的池边',
  tray: '套房大床左边的床头柜上', sample: '厨房后墙边那台玻璃门的留样柜', ticket: '厨房铜锅架旁边那张矮柜台上的登记簿', letter: '厨房中岛台上那团皱巴巴的纸',
};
const WHERE = EN ? WHERE_EN : WHERE_ZH;
const who = (k) => T(`${CAST[k].role}${CAST[k].name}（${ROOM_NAME[NPC_ROOM[k]]}）`, `${CAST[k].name} (${CAST[k].role.toLowerCase()}, ${ROOM_NAME[NPC_ROOM[k]]})`);

// Everything still missing in this chapter, each with where to go. Only what
// is NOT done yet is listed.
function missing() {
  const c = S.ch, out = [];
  const clue = (id) => {
    const C = CLUES[id];
    if (id === 'pearl') return { id, text: T(`和${who('npc_wine')}交谈时，出示「空空的保险箱」，看看她的反应。`, `When you talk to ${who('npc_wine')}, show her "The Empty Safe" and watch her reaction.`) };
    if (C.byTalk) return { id, text: T(`和${who(C.byTalk)}聊一聊——他/她会告诉你「${C.name}」。`, `Have a chat with ${who(C.byTalk)} — they will give you "${C.name}".`) };
    return { id, text: T(`「${ROOM_NAME[C.room]}」：${WHERE[id] || '闪光的物品'}，靠近按 E 调查。`, `${ROOM_NAME[C.room]}: ${WHERE[id] || 'the glinting object'} — go close and press E.`) };
  };
  if (c === 1) {
    if (!have('welcome')) out.push(clue('welcome'));
    const n = met1(), k = need1();
    if (n < k) {
      const done = talkedIn(1), left = Object.keys(NPC_ROOM).filter((x) => x !== self() && !done.has(x) && !KIDS.has(x) && hooks.npcVisible(x));
      left.sort((x, y) => (NPC_ROOM[y] === 'dining') - (NPC_ROOM[x] === 'dining'));
      out.push({ id: 'talk1', text: T(`还要再和 ${k - n} 位乘客交谈，可以找：${left.slice(0, 4).map(who).join('、')}。`, `Talk to ${k - n} more passenger${k - n > 1 ? 's' : ''}. Try: ${left.slice(0, 4).map(who).join(', ')}.`) });
    }
  } else if (c === 2) {
    if (!have('harp')) out.push(clue('harp'));
    if (!have('legend')) out.push({ id: 'legend', text: T(`和${who('npc_captain')}交谈，听他讲晨星号的往事。`, `Talk to ${who('npc_captain')} and hear the story of the Morning Star.`) });
  } else if (c === 3 || c === 5) {
    for (const id of c === 3 ? CH3_CLUES : CH5_CLUES) if (!have(id)) out.push(clue(id));
  } else if (c === 4) {
    const need = WITNESSES.filter((k) => k !== self()), want = Math.min(Q_TESTI(), need.length);
    const left = need.filter((k) => !valid(k)), lack = want - (need.length - left.length);
    if (lack > 0) {
      out.push({ id: 'tm', text: T(`还差 ${lack} 份有效证词。口供只是他们的说法——要在对话里「出示证据」，拿出与说法矛盾的线索，才算有效证词：`, `${lack} more valid testimon${lack > 1 ? 'ies' : 'y'} needed. A statement is only their side of it — "present evidence" in the conversation, a clue that contradicts what they said, to make it a valid testimony:`) });
      for (const k of left) {
        const all = breakers(k).filter((id) => CLUES[id] && avail(CLUES[id])), got = all.filter(have), need = all.filter((id) => !have(id));
        const where = (id) => { const C = CLUES[id]; return id === 'pearl' ? T(`给${CAST.npc_wine.name}看「空空的保险箱」`, `show ${CAST.npc_wine.name} "The Empty Safe"`) : C.byTalk ? T(`和${who(C.byTalk)}聊天时得到`, `from a chat with ${who(C.byTalk)}`) : `${ROOM_NAME[C.room]} · ${WHERE[id] || T('闪光的物品', 'the glinting object')}`; };
        const breakTxt = need.length ? T(`能推翻它的线索：${need.slice(0, 2).map((id) => `「${CLUES[id].name}」（${where(id)}）`).join('、')}。`, `Clues that break it: ${need.slice(0, 2).map((id) => `"${CLUES[id].name}" (${where(id)})`).join(', ')}.`) : '';
        const said = S.testimonies.includes(k) ? T(`口供是「${persp(TALK[k].testimony.text)}」`, `their statement: "${persp(TALK[k].testimony.text)}"`) : '';
        out.push({ id: 'tm:' + k, text: !S.testimonies.includes(k) ? T(`${who(k)}：还没听过他/她的口供，先去交谈。${breakTxt}`, `${who(k)}: you haven't heard their statement yet — go and talk first. ${breakTxt}`)
          : got.length ? T(`${who(k)}：${said}——试试出示「${CLUES[got[0]].name}」。`, `${who(k)}: ${said} — try presenting "${CLUES[got[0]].name}".`) : T(`${who(k)}：${said}——${breakTxt || '先去找更多线索。'}`, `${who(k)}: ${said}. ${breakTxt || 'Find more clues first.'}`) });
      }
    }
    const lackC = Q_CLUES() - CH4_CLUES.filter(have).length;
    if (lackC > 0) { const ids = CH4_CLUES.filter((x) => !have(x)); out.push({ id: 'cl', text: T(`还差 ${lackC} 条线索，可以去这些地方找：`, `${lackC} more clue${lackC > 1 ? 's' : ''} needed. Try these places:`) }); for (const id of ids.slice(0, Math.max(lackC + 1, 3))) out.push(clue(id)); }
  } else if (c === 6) {
    if (!have('bottle')) out.push(clue('bottle'));
    if (S.prof !== 'captain' && !S.flags.warned) out.push({ id: 'warn', text: T(`回到观景驾驶台，把漂流瓶的事告诉${who('npc_captain')}。`, `Go back to the bridge and tell ${who('npc_captain')} about the message bottle.`) });
  } else if (c === 7 && OWN_CASE[S.prof]) {
    const own = OWN_CASE[S.prof];
    out.push({ id: 'accuse', text: own === 1
      ? T('最后一步：发起指认。案件一全船投票，票数最多的人会被带走——别让你的同伴、也别让你自己票数最多，投票前可以私下说服几个人；案件二要说对：想想亚瑟是被谁推下包厢的。', 'One last step: the showdown. Case one goes to a vote of everyone on board, and the most votes is taken away — don\'t let a partner or yourself come out on top; you can have a quiet word with a few people first. Case two must be right: think about who pushed Arthur from the box.')
      : T('最后一步：发起指认。案件一要说对：把合谋杀害船东的人一个不落地找出来；案件二全船投票，票数最多的人会被带走——别让那个人是你，投票前可以私下说服几个人。', 'One last step: the showdown. Case one must be right: name every one of the people who killed the owner together. Case two goes to a vote of everyone on board, and the most votes is taken away — don\'t let it be you; you can have a quiet word with a few people first.') });
  } else if (c === 7) {
    const self5 = CONSPIRATORS.includes(self()) ? T('别忘了——记忆已经告诉了你，你自己也是其中之一。', 'Don\'t forget — your memories have told you: you are one of them yourself. ') : '';
    out.push({ id: 'accuse', text: self5 + T('还差最后一步：发起指认。打开线索本的「证词」页，凡是证词被线索推翻的人，都和船东之死脱不了干系——凶手不止一个。可也别被一时的嫌疑带偏：汤的留样是干净的，下药的不是做汤的人。再比一比两位死者：一个先被药倒再被勒死，一个清醒着从包厢坠落——这是两桩不同的案子。至于二十年前的晨星号，想想当年谁掌管救生艇。', 'One last step: make your accusation. Open the "Testimony" tab of your notebook — everyone whose statement was broken by a clue had a hand in the owner\'s death. There is more than one killer. But don\'t be led astray by a passing suspicion: the chowder sample was clean, so whoever drugged him was not the one who made the soup. Compare the two victims, too: one was drugged and then strangled, the other fell from a box wide awake — these are two different cases. As for the Morning Star twenty years ago, think about who was in charge of the lifeboats.') });
  }
  if (covering() && SRX() && S.ch === SRX().ch && !searched()) {
    const sr = SRX();
    out.push({ id: 'search', text: T(`${sr.who}在 ${sr.at[1]} 之前去「${SUITES[sr.suite].name}」，走到书桌前按 E：3 分钟内把 ${sr.items.length} 件发红光的证物拖到舷窗扔进海里，再把房间收拾好。没扔掉的证物每件嫌疑 +1。`, `${sr.who} Before ${sr.at[1]}, go to ${SUITES[sr.suite].name} and press E at the desk: in 3 minutes, drag the ${sr.items.length} red-glowing pieces of evidence to the porthole, then tidy up. Each piece left behind: suspicion +1.`) });
  }
  if (covering()) {
    const cv = COV(), sus = suspicion();
    const ev = Object.keys(cv.evidence).filter((id) => CLUES[id].ch <= S.ch && !tampered(id)), wit = Object.keys(cv.witnesses).filter((k) => !swayed(k));
    if (ev.length || wit.length) {
      out.push({ id: 'cover', text: T(`（掩藏自己）现在的嫌疑是 ${sus}，到 ${EXPOSED} 就会在指认时被识破。还能处理的破绽：`, `(Covering up) Your suspicion is ${sus}; at ${EXPOSED} you will be found out at the showdown. Traces you can still deal with:`) });
      for (const id of ev) { const C = CLUES[id]; out.push({ id: 'cv:' + id, text: C.room ? T(`「${C.name}」：在「${ROOM_NAME[C.room]}」调查它时（调查过的就再看一次），可以动手脚——${cv.evidence[id].act}。`, `"${C.name}": examine it in ${ROOM_NAME[C.room]} (again, if you already have) and you can tamper with it — ${cv.evidence[id].act}.`) : T(`「${C.name}」：${cv.evidence[id].act}。`, `"${C.name}": ${cv.evidence[id].act}.`) }); }
      for (const k of wit) out.push({ id: 'cw:' + k, text: T(`${who(k)}：${cv.witnesses[k].why}——找他/她谈谈，让他/她改口。`, `${who(k)}: ${cv.witnesses[k].why} — talk to them and get them to change their story.`) });
    }
  }
  return out;
}
function useHint() {
  if (!S) return;
  play('hint', { vol: 0.7 });
  S.hints ??= 0; S.hintSeen ??= {};
  const left = missing();
  if (!left.length) {
    card({ kicker: `💡 ${T('提示', 'Hint')} · ${CHAPTERS[S.ch].title}`, title: T('本章已完成', 'Chapter complete'), body: [allDone() ? T('马上会自动进入下一章。', 'The next chapter starts in a moment.') : T('点击任务面板里的「▶ 进入下一章」继续。', 'Click "▶ Next chapter" in the task panel to go on.')], note: T('（不消耗提示次数）', '(No hint used.)'), button: T('知道了', 'Got it') });
    return;
  }
  const old = S.hintSeen[S.ch], seen = new Set(Array.isArray(old) ? old : old ? [String(old).split(':')[0]] : []);
  const isNew = left.some((x) => !seen.has(x.id));
  if (isNew) {
    if (S.hints <= 0) { toast(T('暂无提示次数 —— 每完成一章可获得 1 次提示', 'No hints left — you earn 1 hint for each chapter you finish')); return; }
    S.hints -= 1; left.forEach((x) => seen.add(x.id)); S.hintSeen[S.ch] = [...seen]; save(); refreshHud();
  }
  card({ kicker: `💡 ${T('提示', 'Hint')} · ${CHAPTERS[S.ch].title}`, title: T('还没完成的部分', 'Still to do'), body: left.map((x) => (/[：:]$/.test(x.text) ? `<b>${x.text}</b>` : `· ${x.text}`)), note: isNew ? T(`剩余提示：${S.hints} 次`, `Hints left: ${S.hints}`) : T('（这条提示看过了，不消耗次数）', '(You have seen this hint — no hint used.)'), button: T('知道了', 'Got it') });
}

const chapterDone = () => S.ch < 7 && objectives().every((x) => x.d || x.opt);

// ---------- hooks into the rooms ----------
function wireHooks() {
  hooks.playerBody = () => (hooks.active && S ? self() : null); // play as your role's passenger
  hooks.chapter = () => (hooks.active && S ? S.ch : 0);
  hooks.titleOpen = () => !!UI.title;
  hooks.replay = () => RP.on;
  hooks.npcVisible = (key) => {
    if (RP.on) return false;                                // the replay places its own cast
    if (!hooks.active || !S) return true;
    if (key === self()) return false;                       // you are this person
    if (key === 'npc_business' && S.ch >= 5) return false;  // the writer is dead
    return true;
  };
  hooks.lineFor = (key) => {
    if (RP.on) return null;
    if (!(hooks.active && S) && key === 'npc_bartender') // free exploring: Zhe lets you behind the bar
      return `${T('想不想自己调一杯？吧台借你用。', 'Fancy mixing one yourself? The bar is yours.')}<br><span style="opacity:.65;font-size:12px">${T('按 E 一起调酒', 'Press E to mix drinks')}</span>`;
    if (!(hooks.active && S) && key === 'npc_chef') // …and Marco lends you his kitchen
      return `${T('Ciao！想下厨吗？围裙给你。', 'Ciao! Fancy cooking? Here is an apron.')}<br><span style="opacity:.65;font-size:12px">${T('按 E 一起下厨', 'Press E to cook')}</span>`;
    if (kidCh1(key)) return linesFor(key)[0];               // chapter 1: the children only wave
    if (!hooks.active || !S || !TALK[key]) return null;
    const first = (pickTalk(key, S.ch, S.prof) || []).find((x) => x.k === 'n');
    return `${first ? first.t : linesFor(key)[0]}<br><span style="opacity:.65;font-size:12px">${T('按 E 交谈', 'Press E to talk')}</span>`;
  };
  hooks.memory = () => (RP.on && RP.scene ? `${RP.scene.time} · ${RP.scene.place}` : hooks.active && S ? MEMORY[S.prof]?.[S.ch] || '' : '');
  hooks.modal = () => open.size > 0 || barOpen() || kitchenOpen() || harpOpen() || waiterOpen() || spaOpen() || tidyOpen() || safeOpen() || pianoOpen() || helmOpen() || sneakOpen() || actOpen() || tourOpen() || !!pet?.ringOpen();
  hooks.game = () => (kitchenOpen() ? 'kitchen' : null);   // minigames with their own BGM (music.js)
  hooks.silent = () => pianoOpen() || harpOpen();   // the instruments play over silence
  hooks.seatAct = (tag) => (tag === 'piano' ? { label: T('🎹 弹钢琴', '🎹 Play the piano'), onUse: () => openPiano() } : null);
  hooks.freeAct = (key) => (key === 'npc_bartender' ? T('🍸 一起调酒  (E)', '🍸 Mix drinks  (E)') : key === 'npc_chef' ? T('👨‍🍳 一起下厨  (E)', '👨‍🍳 Cook  (E)') : null);
  hooks.canTalk = (key) => !kidCh1(key);
  hooks.onTalk = (key) => {
    if (RP.on || kidCh1(key)) return;
    if (!(hooks.active && S) && key === 'npc_bartender') return openBar();
    if (!(hooks.active && S) && key === 'npc_chef') return openKitchen();
    talk(key);
  };
  hooks.decorate = decorate;
}

// free exploring, plus the sneak levels in their rooms once 潜行回忆 is switched on
async function freeDecorate(roomId, g, ctx) {
  const res = await freeDecorateBase(roomId, g, ctx);
  const lv = sneakReady() ? SNEAK_ROOMS[roomId] : null;
  if (!lv) return res;
  const at = { suite_owner: [-2.6, 3.6], dining: [5.4, 10.8], theater: [-6.2, -1.4] }[roomId] || [0, 0];
  const item = { anchor: new THREE.Vector3(at[0], 1.0, at[1]), reach: 2.0, label: T(`🎭 潜行回忆：${lv.map((id) => SNEAK_LEVELS[id].who).join(' / ')}`, `🎭 Sneak · That Night: ${lv.map((id) => SNEAK_LEVELS[id].who).join(' / ')}`), onUse: () => openSneak({ only: lv }) };
  return res ? { ...res, items: [...(res.items || []), item] } : { items: [item] };
}
// free exploring: the Morning Star's harp stands in the lounge and can be played
async function freeDecorateBase(roomId, g, ctx) {
  if (roomId === 'dining') {      // the welcome card by the entrance → the waiter minigame
    const [x, , z] = CLUES.welcome.pos;
    g.updateMatrixWorld(true);
    const rc = new THREE.Raycaster(new THREE.Vector3(x, 3.2, z), new THREE.Vector3(0, -1, 0));
    rc.camera = new THREE.PerspectiveCamera();
    const y = rc.intersectObject(g, true).find((h) => h.object.isMesh && !h.object.isSkinnedMesh)?.point.y ?? 0;
    const { group } = await buildProp(CLUES.welcome.prop, { id: 'welcome', tampered: false, minutes: () => 1260 });
    group.position.set(x, y, z);
    g.add(group);
    return { items: [{ anchor: new THREE.Vector3(x, y + 0.5, z), reach: 2.0, label: T('🍽 当一回服务生', '🍽 Wait tables'), onUse: () => openWaiter() }], tick: group.userData.tick || null };
  }
  if (roomId === 'bridge') {      // the helm console → the ship-driving minigame
    return { items: [{ anchor: new THREE.Vector3(0, 1.1, -3.3), reach: 2.2, label: T('🧭 驾驶梦幻号', '🧭 Steer the Dreamship'), onUse: () => openHelm() }] };
  }
  if (roomId === 'spa') {         // the right-hand canopy massage bed → the facial minigame
    return { items: [{ anchor: new THREE.Vector3(-4.4, 1.0, -3.3), reach: 2.2, label: T('💆 做一次面部护理', '💆 Give a facial'), onUse: () => openSpa() }] };
  }
  if (roomId === 'suite' || SUITES[roomId]) {   // every suite: the writing desk → the tidy-up minigame
    const S = SUITES[roomId];
    const items = [{ anchor: new THREE.Vector3(0.5, 1.0, 3.5), reach: 1.8, label: T('🧺 整理房间', '🧺 Tidy up'), onUse: () => openTidy({ owner: S?.npc || null, room: S?.name }) }];
    if (roomId === 'suite_owner') {   // the owner's wall safe → the safe-cracking minigame
      const c = CLUES.safe, [x, , z] = c.pos;
      const prop = await buildProp(c.prop, { id: 'safe', tampered: false, minutes: () => 1260 });
      if (prop?.group) { prop.group.position.set(x, 0, z); prop.group.rotation.y = c.ry; g.add(prop.group); }
      items.push({ anchor: new THREE.Vector3(x, 0.8, z), reach: 1.8, label: T('🔐 打开保险箱', '🔐 Crack the safe'), onUse: () => openSafe() });
    }
    return { items };
  }
  if (roomId !== 'lounge') return null;
  const c = CLUES.harp, [x, , z] = c.pos;
  const { group, solid } = await buildProp(c.prop, { id: 'harp', tampered: false, minutes: () => 1260 });
  group.position.set(x, 0, z); group.rotation.y = c.ry;
  g.add(group);
  if (solid) ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - solid[0] / 2, 0, z - solid[1] / 2), new THREE.Vector3(x + solid[0] / 2, 1, z + solid[1] / 2)));
  group.updateMatrixWorld(true);
  const top = new THREE.Box3().setFromObject(group).max.y;
  return { items: [{ anchor: new THREE.Vector3(x, Math.max(0.3, top - 0.4), z), reach: c.reach || 1.8, label: T('🎵 弹竖琴', '🎵 Play the harp'), onUse: () => openHarp() }],
    tick: group.userData.tick || null };
}

async function decorate(roomId, g, ctx) {
  if (RP.on && RP.scene) return replayDecorate(roomId, g, ctx);
  if (!hooks.active || !S) return freeDecorate(roomId, g, ctx);
  sparkles = new Map(); propOf = new Map();
  if (roomId === 'suite_owner' && S.ch >= 3) ctx.seats = (ctx.seats || []).filter((s) => s.kind !== 'lie'); // the bed is a crime scene
  const items = [], ticks = [];
  g.updateMatrixWorld(true);
  const rc = new THREE.Raycaster();
  rc.camera = new THREE.PerspectiveCamera(); // sprites need a camera to be raycast
  const surfaceHit = (x, z) => {
    rc.set(new THREE.Vector3(x, 3.2, z), new THREE.Vector3(0, -1, 0));
    return rc.intersectObject(g, true).find((h) => h.object.isMesh && !h.object.isSkinnedMesh) || null;
  };
  const surface = (x, z) => surfaceHit(x, z)?.point.y ?? 0;
  const here = Object.entries(CLUES).filter(([, c]) => c.room === roomId && c.pos && avail(c));
  const built = await Promise.all(here.map(([id, c]) => buildProp(c.prop, { id, tampered: tampered(id), minutes: () => (S ? Math.floor(S.clock) % 1440 : 1260) })));
  for (const [n, [id, c]] of here.entries()) {
    const [x, y, z] = c.pos;
    const { group, solid } = built[n];
    group.position.x = x; group.position.z = z;
    if (c.ry != null) group.rotation.y = c.ry;
    if (y) group.position.y = y;
    else if (c.onTop) {
      // sit on whatever is below (bar, bed, chart table) and follow its tilt
      const h = surfaceHit(x, z);
      if (h) {
        group.position.y = h.point.y + 0.005;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        if (n.y < 0) n.negate();
        if (c.tilt && n.y < 0.985) group.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      }
    }
    g.add(group);
    propOf.set(id, group);
    if (group.userData.tick) ticks.push(group.userData.tick);
    if (solid) ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - solid[0] / 2, 0, z - solid[1] / 2), new THREE.Vector3(x + solid[0] / 2, 1, z + solid[1] / 2)));
    group.updateMatrixWorld(true);
    const top = new THREE.Box3().setFromObject(group).max.y;
    const anchor = new THREE.Vector3(x, Math.max(0.3, top - 0.4), z);
    items.push({ anchor, reach: c.reach || 1.7, label: T(`🔍 调查：${c.name}`, `🔍 Examine: ${c.name}`), onUse: () => inspect(id) });
    if (!have(id)) {
      const sp = sparkle(); sp.position.set(x, top + 0.35, z); g.add(sp); sparkles.set(id, sp);
    }
  }
  // your own cabin, before the search: the desk opens the tidy-up against the clock
  const sr = SRX();
  if (sr && roomId === sr.suite && covering() && S.ch === sr.ch && !searched()) items.push({ anchor: new THREE.Vector3(0.5, 1.0, 3.5), reach: 1.8, label: T('🧺 搜查前清理房间', '🧺 Clean up before the search'), onUse: openSearch });
  return {
    items,
    tick: (t) => {
      for (const f of ticks) f(t);
      for (const sp of sparkles.values()) { const k = 0.35 + Math.sin(t * 4) * 0.08; sp.scale.setScalar(k); sp.material.opacity = 0.7 + Math.sin(t * 4) * 0.3; }
    },
  };
}

// ---------- memory replay (replay.js): walk through that night again, in sepia ----------
const RP = { on: false, scene: null, props: new Map(), cast: new Map(), ui: null, skip: false, wake: null };
hooks._rp = RP; // for testing
const BODY_H = { npc_captain: 1.82, npc_bartender: 1.8, npc_mariachi: 1.92, npc_chef: 1.98, npc_wine: 1.7, npc_saree: 1.65, npc_elder: 1.74, npc_piper: 1.95, npc_business: 1.8 };
const rpMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const rpDay = (sc) => (S.prof === 'captain' ? (rpMin(sc.time) >= 12 * 60 ? 3 : 4) : 2);
const rpWait = (ms) => new Promise((r) => { const id = setTimeout(r, ms); RP.wake = () => { clearTimeout(id); r(); }; });

// the room as it was at that moment: its props, the people in it, and a glowing spot for each thing you do
async function replayDecorate(roomId, g, ctx) {
  const sc = RP.scene;
  if (roomId === 'suite_owner') ctx.seats = (ctx.seats || []).filter((s) => s.kind !== 'lie');
  g.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(); rc.camera = new THREE.PerspectiveCamera();
  const hit = (x, z) => { rc.set(new THREE.Vector3(x, 3.2, z), new THREE.Vector3(0, -1, 0)); return rc.intersectObject(g, true).find((h) => h.object.isMesh && !h.object.isSkinnedMesh) || null; };
  RP.props = new Map(); RP.cast = new Map();
  const ticks = [];
  for (const p of sc.props) {
    const c = p.clue ? CLUES[p.clue] : null;
    const [x, y, z] = p.x != null ? [p.x, 0, p.z] : c.pos;
    const { group, solid } = await buildProp(p.prop || c.prop, { id: p.clue || p.id, tampered: false, minutes: () => rpMin(sc.time) });
    group.position.x = x; group.position.z = z;
    const ry = p.ry ?? c?.ry; if (ry != null) group.rotation.y = ry;
    if (y) group.position.y = y;
    else if (p.onTop ?? c?.onTop) { const h = hit(x, z); if (h) group.position.y = h.point.y + 0.005; }
    g.add(group);
    if (p.hidden) group.visible = false;
    if (group.userData.tick) ticks.push(group.userData.tick);
    if (solid && !p.hidden) ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - solid[0] / 2, 0, z - solid[1] / 2), new THREE.Vector3(x + solid[0] / 2, 1, z + solid[1] / 2)));
    RP.props.set(p.id, group);
  }
  await Promise.all(sc.cast.map(async ([key, x, z, ry, line, y = 0]) => {
    const o = await addNpc(g, ctx, key, { height: BODY_H[key] || 1.75, x, z, y, ry, title: `${CAST[key].role} · ${CAST[key].name}`, line, reach: 0, force: true, collide: !y });
    if (o) RP.cast.set(key, o);
  }));
  const items = [], sparks = [];
  for (const st of sc.steps) {
    if (st.k !== 'go') continue;
    st._item = { anchor: new THREE.Vector3(st.x, st.y ?? 1, st.z), reach: 0, label: `✨ ${st.label}`, onUse: () => {} };
    st._sp = sparkle(); st._sp.position.set(st.x, (st.y ?? 1) + 0.5, st.z); st._sp.visible = false; g.add(st._sp);
    items.push(st._item); sparks.push(st._sp);
  }
  return { items, tick: (t) => { for (const f of ticks) f(t); for (const sp of sparks) { const k = 0.35 + Math.sin(t * 4) * 0.08; sp.scale.setScalar(k); sp.material.opacity = 0.7 + Math.sin(t * 4) * 0.3; } } };
}

function rpTitle(big, small, ms = 1600) {
  const d = el('div', 'rp-title', `${big ? `<div class="t">${big}</div>` : ''}${small ? `<div class="p">${small}</div>` : ''}`);
  document.body.append(d);
  return new Promise((res) => requestAnimationFrame(() => { d.classList.add('on'); setTimeout(() => { d.classList.remove('on'); setTimeout(() => { d.remove(); res(); }, 700); }, ms); }));
}
// ---- the feel of remembering ----
const rpAbs = (sc) => (rpDay(sc) - 1) * 1440 + rpMin(sc.time);
const rpClock = (min) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${T(`第 ${Math.floor(min / 1440) + 1} 天`, `Day ${Math.floor(min / 1440) + 1}`)}  ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// rings pulling inward, a clock running backwards and the hour counting back to that night (fwd: back to now)
function rpRewind(from, to, fwd = false) {
  const d = el('div', 'rp-rewind' + (fwd ? ' fwd' : ''), `<div class="ring"></div><div class="ring"></div><div class="ring"></div><div class="ring"></div>
    <div class="clock">${Array.from({ length: 12 }, (_, i) => `<s style="transform:rotate(${i * 30}deg)"></s>`).join('')}<i class="h"></i><i class="m"></i><b></b></div>
    <div class="tm"></div><div class="cap">${fwd ? T('回 到 现 在', 'BACK TO NOW') : T('回 到 那 一 晚', 'BACK TO THAT NIGHT')}</div>`);
  document.body.append(d);
  document.body.classList.add(fwd ? 'rp-back' : 'rp-warp');
  synth(fwd ? 'chime' : 'rewind');
  const tm = d.querySelector('.tm'), dur = 2600, t0 = performance.now();
  return new Promise((res) => {
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) ** 3;
      tm.textContent = rpClock(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(tick);
      else {
        const f = el('div', 'rp-flash'); document.body.append(f); setTimeout(() => f.remove(), 800);
        d.classList.remove('on');
        setTimeout(() => { d.remove(); document.body.classList.remove('rp-warp', 'rp-back'); res(); }, 600);
      }
    };
    requestAnimationFrame(() => { d.classList.add('on'); requestAnimationFrame(tick); });
  });
}
// between scenes: wash out into light, show the hour, load the next room behind it, come back into focus
async function rpShift(sc, load) {
  const d = el('div', 'rp-shift', `<div class="t">${sc.time}</div><div class="p">${T(`第 ${rpDay(sc)} 天`, `Day ${rpDay(sc)}`)} · ${sc.place}</div>`);
  document.body.append(d); document.body.classList.add('rp-haze');
  await new Promise((r) => requestAnimationFrame(() => { d.classList.add('on'); r(); }));
  await rpWait(900);
  await load();
  await rpWait(700);
  d.classList.remove('on'); document.body.classList.remove('rp-haze');
  await rpWait(800); d.remove();
}
// film grain (made once), dust motes and a light leak over the memory
let rpGrainUrl = null;
function rpAtmos() {
  if (!rpGrainUrl) {
    const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), im = x.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    x.putImageData(im, 0, 0); rpGrainUrl = c.toDataURL();
  }
  const g = el('div', 'rp-grain'); g.style.backgroundImage = `url(${rpGrainUrl})`;
  const dust = el('div', 'rp-dust', Array.from({ length: 18 }, () => { const s = 2 + Math.random() * 3; return `<span style="left:${Math.random() * 100}%;width:${s}px;height:${s}px;--dx:${(Math.random() - 0.5) * 160}px;animation-duration:${12 + Math.random() * 14}s;animation-delay:-${Math.random() * 20}s"></span>`; }).join(''));
  return [el('div', 'rp-soft'), g, dust, el('div', 'rp-leak')];
}
function rpGoal(txt) { const gl = RP.ui?.querySelector('.rp-goal'); if (!gl) return; gl.style.display = txt ? 'block' : 'none'; gl.textContent = txt ? `🎯 ${txt}` : ''; }
function rpTag(sc) {
  const tg = RP.ui?.querySelector('.rp-tag');
  if (tg) tg.innerHTML = `<b>● REC</b>${T('记忆回放', 'MEMORY')} · ${T(`第 ${rpDay(sc)} 天`, `Day ${rpDay(sc)}`)} ${sc.time} · ${sc.place}`;
}
async function rpLines(who, lines) {   // lines: [[n|p|x, text]]
  vnOpen(who);
  VN.el.classList.toggle('rp-x', lines.every(([k]) => k === 'x')); // narration alone: no portraits
  for (const [k, t] of lines) { if (RP.skip) break; await say(k, t); }
  vnClose(); VN.el.classList.remove('rp-x');
}
// the screen goes black and the lines are read over it (a click moves on)
function rpDark(lines, sfx) {
  const b = el('div', 'rp-black', `${lines.map((t) => `<p>${t}</p>`).join('')}<small>${T('点击继续', 'Click to continue')}</small>`);
  document.body.append(b); open.add(b);
  if (sfx) synth(sfx);
  const ps = [...b.querySelectorAll('p')];
  return new Promise((res) => {
    let i = -1, timer = 0;
    const next = () => {
      clearTimeout(timer);
      if (RP.skip || ++i >= ps.length) { b.classList.remove('on'); setTimeout(() => { b.remove(); open.delete(b); res(); }, 900); return; }
      ps[i].classList.add('on');
      timer = setTimeout(next, 1800 + ps[i].textContent.length * 70);
    };
    RP.wake = () => { i = ps.length; next(); };
    b.onclick = next;
    requestAnimationFrame(() => { b.classList.add('on'); timer = setTimeout(next, 900); });
  });
}
async function rpStep(st) {
  const V = (a) => new THREE.Vector3(...a);
  switch (st.k) {
    case 'say': return rpLines(self() || 'npc_bartender', st.lines.filter(Boolean).map((t) => ['x', t]));
    case 'talk': return rpLines(st.who, st.lines);
    case 'choose': {
      vnOpen(st.who);
      const i = await choose(st.opts);
      await say('p', st.opts[i]);
      for (const [k, t] of st.then || []) { if (RP.skip) break; await say(k, t); }
      return vnClose();
    }
    case 'go': {
      if (!st._item) return;
      st._item.reach = st.reach || 1.7; st._sp.visible = true;
      rpGoal(st.label);
      await new Promise((res) => { st._item.onUse = res; RP.wake = res; });
      st._item.reach = 0; st._sp.visible = false; rpGoal('');
      return;
    }
    case 'cam': hooks.focus(st.from ? { pos: V(st.from), look: V(st.to) } : null); return rpWait(st.from ? 700 : 300);
    case 'dark': return rpDark(st.lines.filter(Boolean), st.sfx);
    case 'flash': { const f = el('div', 'rp-flash'); document.body.append(f); setTimeout(() => f.remove(), 800); return rpWait(500); }
    case 'show': case 'hide': {
      const o = RP.props.get(st.id) || RP.cast.get(st.id);
      if (o) { o.visible = st.k === 'show'; if (st.k === 'hide' && RP.cast.get(st.id) === o) o.position.set(999, 0, 999); }
      return;
    }
    case 'sfx': if (st.synth) synth(st.g); else play(st.g, { vol: st.vol ?? 0.7 }); return;
    case 'sneak': {   // the stealth level: only the first time counts (unseen −1, each witness +1, at most +2)
      const key = `sneak:${st.level}`, first = S.flags[key] === undefined;
      const seen = await new Promise((res) => openSneak({ level: st.level, story: { practice: !first, onEnd: res } }));
      if (first && !RP.skip) { const d = seen === 0 ? -1 : Math.min(2, seen); S.flags[key] = seen; S.flags.sneak = (S.flags.sneak || 0) + d; save(); refreshHud(); susToast(d); }
      return;
    }
    case 'act': {     // a close-up of something the killers really did (memory_acts.js): yours you do, a partner's you watch
      const key = `act:${st.id}`, first = S.flags[key] === undefined;
      const out = await openAct(st.id, { auto: !!st.auto, pose: S.flags.pose });
      if (out.pose) { S.flags.pose = out.pose; save(); }
      if (!st.auto && first && !RP.skip && out.result !== 'skip') {
        const d = out.result === 'clean' ? -1 : out.result === 'slip' ? 1 : 0;
        S.flags[key] = out.result; S.flags.acts = (S.flags.acts || 0) + d; save(); refreshHud(); if (d) susToast(d);
      }
      return;
    }
  }
}
function rpSkip() {
  RP.skip = true;
  closeAct();
  if (VN.busy) { const r = VN.resolve; if (VN.choosing) VN.pick?.(0); vnClose(); r?.(); }
  RP.wake?.();
}
// then: what happens after (back to the story); returns false if this role has nothing to replay
async function runReplay(then) {
  const scenes = replayScenes(S.prof);
  if (!scenes) { then(); return; }
  RP.on = true; RP.skip = false;
  document.body.classList.add('rp-on');
  const now = S.clock ?? rpAbs(scenes[0]) + 600;
  await rpRewind(now, rpAbs(scenes[0]));
  RP.ui = el('div', 'rp-ui', `<div class="rp-vig"></div><div class="rp-bar"><div class="rp-tag"></div><div class="rp-goal"></div></div>`);
  RP.ui.prepend(...rpAtmos());
  const skip = el('button', 'rp-skip', T('跳过回放 ⏭', 'Skip replay ⏭')); skip.onclick = rpSkip; RP.ui.append(skip);
  document.body.append(RP.ui);
  await rpTitle(T('记忆回放', 'Memory replay'), REPLAY_TEXT.open, 2600);
  for (const sc of scenes) {
    if (RP.skip) break;
    RP.scene = sc; rpTag(sc);
    await rpShift(sc, async () => { await api.goRoom(sc.room, true); api.placePlayer?.(...sc.at); });
    for (const st of sc.steps) { if (RP.skip) break; await rpStep(st); }
    hooks.focus(null);
  }
  hooks.focus(null);
  if (!RP.skip) await rpTitle('', REPLAY_TEXT.close, 2600);
  RP.ui.remove();   // the memory lifts (the game's own HUD stays hidden until we are back to now)
  await rpRewind(rpAbs(RP.scene || scenes[0]), now, true);
  S.flags.replayed = 1; save();
  RP.on = false; RP.scene = null; RP.wake = null;
  RP.ui = null;
  document.body.classList.remove('rp-on');
  then();
}

// ---------- actions ----------
function record(id) {
  const fresh = !have(id);
  spend(fresh ? 4 : 1);
  if (fresh) { play('clue', { vol: 0.8, delay: 0.15 }); S.clues.push(id); save(); const sp = sparkles.get(id); if (sp) sp.visible = false; }
  return fresh;
}
// Close-up inspection: the camera turns to face the prop, the suspicious
// spots glow, and clicking one reveals what is wrong with it. The clue is
// recorded once every spot has been found.
// After tampering, swap the prop for its tampered version right away, in the same spot,
// so you see what you changed (the empty photo frame, the filled-in ledger, ...).
async function swapProp(id) {
  const old = propOf.get(id), c = CLUES[id];
  if (!old?.parent) return;
  const nu = await buildProp(c.prop, { id, tampered: true, minutes: () => (S ? Math.floor(S.clock) % 1440 : 1260) });
  const grp = nu?.group; if (!grp || !old.parent) return;
  grp.position.copy(old.position); grp.quaternion.copy(old.quaternion); grp.scale.copy(old.scale);
  old.parent.add(grp); old.removeFromParent(); propOf.set(id, grp);
  return grp;
}

function inspect(id) {
  const c = CLUES[id], group = propOf.get(id), view = group && inspectView(group);
  if (view) for (const m of view.marks) m.label = persp(m.label);
  propSound(c.prop);
  if (view?.items) return inspectBag(id, c, group, view);
  if (!view) { const fresh = record(id); card({ kicker: fresh ? T('新线索', 'New clue') : T('线索（已记录）', 'Clue (already noted)'), title: c.name, body: [clueText(id)], note: fresh ? T(`已收入线索本（按 J 查看） · 记录于 第 ${clockParts().day} 天 ${clockParts().hm}`, `Added to your notebook (press J) · noted on day ${clockParts().day} at ${clockParts().hm}`) : '' }, () => afterProgress()); return; }
  const known = have(id);
  const ui = el('div', 'st-insp');
  ui.innerHTML = `<div class="hd"><span>${T('🔍 调查：', '🔍 Examining: ')}${c.name}</span><button class="st-b x">${T('返回（Esc）', 'Back (Esc)')}</button></div><div class="ft"><div class="tx"></div></div>
    <div class="st-chk"><div class="ttl">${T('调查记录', 'Case notes')}</div><div class="obj">${c.name}</div><ol></ol><div class="pg"></div></div>`;
  document.body.append(ui); open.add(ui);
  const tx = ui.querySelector('.tx'), chk = ui.querySelector('.st-chk');
  hooks.focus({ pos: view.eye, look: view.at });
  const found = new Set(known ? view.marks.map((_, i) => i) : []);
  const pins = view.marks.map((m, i) => {
    const b = el('button', 'st-pin', '<i></i>'); b.title = m.label; ui.append(b);
    const sp = sparkle(); sp.position.copy(m.p); group.parent.add(sp); sp.userData.k = i;
    b.dataset.sfx = '1'; b.onclick = () => { if (!found.has(i)) play('pin', { vol: 0.8 }); found.add(i); show(i); };
    return { b, sp, m };
  });
  const show = (i) => {
    pins.forEach((p, j) => p.b.classList.toggle('ok', found.has(j)));
    const all = found.size === pins.length;
    // the parchment checklist: what you have spotted so far, and how much is left
    chk.querySelector('ol').innerHTML = view.marks.map((m, j) => found.has(j)
      ? `<li class="ok${j === i ? ' cur' : ''}" data-j="${j}">${m.label}</li>` : `<li>${T('？？？', '???')}</li>`).join('');
    chk.querySelectorAll('li.ok').forEach((li) => { li.onclick = () => show(+li.dataset.j); });
    chk.querySelector('.pg').innerHTML = all ? `<span class="done">${T('✔ 调查完毕', '✔ Examined')}</span>` : T(`已发现 ${found.size} / ${pins.length}`, `Found ${found.size} / ${pins.length}`);
    chk.classList.toggle('all', all);
    let h = i != null ? `<div class="fd">✦ ${view.marks[i].label}</div>` : '';
    if (all) {
      const fresh = !known && record(id);
      h += `<div class="cl"><b>${fresh ? T('新线索', 'New clue') : T('线索', 'Clue')}${T('：', ': ')}${c.name}</b><br>${clueText(id)}${fresh ? `<div class="n">${T(`已收入线索本（按 J 查看） · 记录于 第 ${clockParts().day} 天 ${clockParts().hm}`, `Added to your notebook (press J) · noted on day ${clockParts().day} at ${clockParts().hm}`)}</div>` : ''}</div>`;
      // you are the killer and this points at you: tamper with it
      if (covering() && COV().evidence[id] && lost(id)) h += lostNote(id);
      else if (covering() && COV().evidence[id] && !tampered(id)) h += `<button class="st-b go tamper">✋ ${T('动手脚', 'Tamper')}${T('：', ': ')}${COV().evidence[id].act}</button><div class="n">⏰ ${T(`要在 ${clockParts(deadline(id)).hm} 之前动手，过时就会被别人发现。`, `Do it before ${clockParts(deadline(id)).hm}, or someone else will have seen it.`)}</div>`;
      else if (covering() && tampered(id)) h += `<div class="n">${T('（这件证据你已经动过手脚了。）', '(You have already tampered with this.)')}</div>`;
      refreshHud();
    } else h += `<div class="hint">${T(`仔细观察——点击发光的可疑之处（${found.size}/${pins.length}）`, `Look closely — click the glowing suspicious spots (${found.size}/${pins.length})`)}</div>`;
    tx.innerHTML = h;
    const tb = tx.querySelector('.tamper');
    if (tb) tb.onclick = () => {
      S.flags[`tamper:${id}`] = 1; spend(10); play('pageFlip', { vol: 0.8 }); save();
      susToast(-1); show(i); refreshHud();
      swapProp(id).then((grp) => {          // the marks now describe what you changed
        const nv = grp && inspectView(grp); if (!nv) return;
        nv.marks.forEach((m, j) => { if (view.marks[j]) { view.marks[j].label = persp(m.label); pins[j].b.title = view.marks[j].label; } });
        show(i);
      });
    };
  };
  show(null);
  let raf = 0;
  const loop = () => {
    const t = performance.now() / 1000;
    for (const p of pins) {
      const q = hooks.project(p.sp.getWorldPosition(new THREE.Vector3()));
      p.b.style.display = q.behind ? 'none' : 'block';
      p.b.style.left = q.x + 'px'; p.b.style.top = q.y + 'px';
      p.sp.scale.setScalar(0.12 + Math.sin(t * 5 + p.sp.userData.k) * 0.03); p.sp.visible = !found.has(p.sp.userData.k);
    }
    raf = requestAnimationFrame(loop);
  };
  loop();
  const close = () => {
    cancelAnimationFrame(raf);
    pins.forEach((p) => p.sp.removeFromParent());
    ui.remove(); open.delete(ui); hooks.focus(null); afterProgress();
    // the bottle's plan: show what really happened on the Morning Star (once)
    if (id === 'bottle' && have('bottle') && !S.flags.mstar) { S.flags.mstar = 1; save(); playComic('morningstar'); }
  };
  ui._close = close; // Esc (handled in initStory) closes it
  // a click on empty space (the scene, not a pin or a panel) closes it too
  let downXY = null;
  const onDown = (e) => { downXY = e.target.tagName === 'CANVAS' ? [e.clientX, e.clientY] : null; };
  const onUp = (e) => { if (downXY && e.target.tagName === 'CANVAS' && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) < 6 && [...open].at(-1) === ui) ui._close(); downXY = null; };
  addEventListener('pointerdown', onDown, true); addEventListener('pointerup', onUp, true);
  const close0 = close;
  ui._close = () => { removeEventListener('pointerdown', onDown, true); removeEventListener('pointerup', onUp, true); close0(); };
  ui.querySelector('.x').onclick = ui._close;
}

// A container clue (Priya's oil pouch): "Open" makes everything inside fly out and line up in
// the air; click each thing to bring it forward and read what it is for. The key item is the clue.
function inspectBag(id, c, group, view) {
  const known = have(id), items = view.items, F = view.focus;
  const ui = el('div', 'st-insp');
  ui.innerHTML = `<div class="hd"><span>${T('🔍 调查：', '🔍 Examining: ')}${c.name}</span><button class="st-b x">${T('返回（Esc）', 'Back (Esc)')}</button></div><div class="ft"><div class="tx"></div></div>`;
  document.body.append(ui); open.add(ui);
  const tx = ui.querySelector('.tx');
  hooks.focus({ pos: view.eye, look: view.at });
  const seen = new Set(); let opened = false, t0 = 0, pick = -1, gotKey = known;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const pins = items.map((it, i) => {
    const b = el('button', 'st-pin', '<i></i>'); b.style.display = 'none'; ui.append(b);
    b.dataset.sfx = '1'; b.onclick = () => choose(i);
    return b;
  });
  const done = () => `<div class="n">${T(`已查看 ${seen.size}/${items.length} 件物品`, `Looked at ${seen.size}/${items.length} items`)}</div>`;
  const clueBlock = (fresh) => {
    let h = `<div class="cl"><b>${fresh ? T('新线索', 'New clue') : T('线索', 'Clue')}${T('：', ': ')}${c.name}</b><br>${clueText(id)}${fresh ? `<div class="n">${T(`已收入线索本（按 J 查看） · 记录于 第 ${clockParts().day} 天 ${clockParts().hm}`, `Added to your notebook (press J) · noted on day ${clockParts().day} at ${clockParts().hm}`)}</div>` : ''}</div>`;
    if (covering() && COV().evidence[id] && lost(id)) h += lostNote(id);
    else if (covering() && COV().evidence[id] && !tampered(id)) h += `<button class="st-b go tamper">✋ ${T('动手脚', 'Tamper')}${T('：', ': ')}${COV().evidence[id].act}</button><div class="n">⏰ ${T(`要在 ${clockParts(deadline(id)).hm} 之前动手，过时就会被别人发现。`, `Do it before ${clockParts(deadline(id)).hm}, or someone else will have seen it.`)}</div>`;
    else if (covering() && tampered(id)) h += `<div class="n">${T('（这件证据你已经动过手脚了。）', '(You have already tampered with this.)')}</div>`;
    return h;
  };
  const render = (fresh = false) => {
    if (!opened) {
      tx.innerHTML = `<div class="hint">${T('一只鼓鼓的精油包，拉链没拉严。打开看看里面装了什么？', 'A bulging oil pouch, its zip not quite closed. Open it and see what is inside?')}</div><button class="st-b go openbag">👜 ${T('打开', 'Open it')}</button>`;
      tx.querySelector('.openbag').onclick = openBag; return;
    }
    let h = '';
    if (pick >= 0) h += `<div class="fd">✦ ${persp(items[pick].name)}</div>${persp(items[pick].label)}`;
    else h += `<div class="hint">${T('点击每一件物品，看看它是做什么用的。', 'Click each item to see what it is for.')}</div>`;
    if (pick >= 0 && items[pick].key) h += clueBlock(fresh);
    else if (gotKey) h += `<div class="n">✔ ${T('已找到线索：', 'Clue found: ')}${c.name}</div>`;
    tx.innerHTML = h + done();
    const tb = tx.querySelector('.tamper');
    if (tb) tb.onclick = () => { S.flags[`tamper:${id}`] = 1; spend(10); play('pageFlip', { vol: 0.8 }); save(); susToast(-1); render(); refreshHud(); swapProp(id); };
  };
  function openBag() {
    opened = true; t0 = performance.now() / 1000; play('click', { vol: 0.8 });
    items.forEach((it, i) => { it.obj.visible = true; it.obj.scale.setScalar(0.3); setTimeout(() => play('pin', { vol: 0.55, rate: 0.9 + i * 0.08 }), 150 + i * 160); });
    render();
  }
  function choose(i) {
    pick = pick === i ? -1 : i;
    if (pick < 0) { render(); return; }
    if (!seen.has(i)) play('pin', { vol: 0.8 });
    seen.add(i);
    let fresh = false;
    if (items[i].key && !gotKey) { fresh = record(id); gotKey = true; refreshHud(); }
    pins.forEach((b, j) => b.classList.toggle('ok', seen.has(j)));
    render(fresh);
  }
  render();
  const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  let raf = 0;
  const loop = () => {
    const t = performance.now() / 1000;
    items.forEach((it, i) => {
      const o = it.obj;
      if (!opened) return;
      const e = Math.min(1, Math.max(0, (t - t0 - 0.15 - i * 0.16) / 0.75)), k = ease(e);
      const slot = V(it.slot); slot.y += Math.sin(t * 1.6 + i) * 0.006;           // gently bobbing in the air
      if (e < 1) {                                                                // flying out of the pouch in an arc
        o.position.lerpVectors(V(it.home), slot, k); o.position.y += Math.sin(Math.PI * e) * 0.16;
        o.scale.setScalar(0.4 + 1.2 * k); o.rotation.y = (1 - k) * 4;
      } else {
        const tgt = pick === i ? V(F) : slot, sc = pick === i ? 2.3 : 1.6;
        o.position.lerp(tgt, 0.15); o.scale.setScalar(o.scale.x + (sc - o.scale.x) * 0.15);
        o.rotation.y += ((pick === i ? Math.sin(t * 1.2) * 0.45 : 0) - o.rotation.y) * 0.12;   // the picked one faces you and sways gently (flat cards stay readable)
      }
      const b = pins[i];
      if (e < 1 || pick === i) { b.style.display = 'none'; return; }
      const q = hooks.project(o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.085, 0)));
      b.style.display = q.behind ? 'none' : 'block'; b.style.left = q.x + 'px'; b.style.top = q.y + 'px';
    });
    raf = requestAnimationFrame(loop);
  };
  loop();
  let downXY = null;
  const onDown = (e) => { downXY = e.target.tagName === 'CANVAS' ? [e.clientX, e.clientY] : null; };
  const onUp = (e) => { if (downXY && e.target.tagName === 'CANVAS' && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) < 6 && [...open].at(-1) === ui) ui._close(); downXY = null; };
  addEventListener('pointerdown', onDown, true); addEventListener('pointerup', onUp, true);
  ui._close = () => {
    removeEventListener('pointerdown', onDown, true); removeEventListener('pointerup', onUp, true);
    cancelAnimationFrame(raf);
    items.forEach((it) => { it.obj.visible = false; it.obj.position.set(...it.home); it.obj.scale.setScalar(1); it.obj.rotation.set(0, 0, 0); });   // back in the pouch
    ui.remove(); open.delete(ui); hooks.focus(null); afterProgress();
  };
  ui.querySelector('.x').onclick = ui._close;
}

// ---------- visual-novel conversation ----------
const VN = { el: null, busy: false, resolve: null, typing: false, full: '', timer: 0, key: null, choosing: false };
const playerName = () => (S.prof === 'tourist' ? T('你', 'You') : CAST[self()].name);
const trustOf = (k) => S.trust?.[k] || 0;

function vnBuild() {
  const v = el('div', 'vn');
  v.innerHTML = `<img class="vn-pt vn-npc" alt=""><img class="vn-pt vn-me" alt=""><div class="vn-choices"></div>
    <div class="vn-box"><div class="vn-name"><span class="vn-who"></span><span class="vn-heart"></span></div><div class="vn-text"></div><div class="vn-next">▼</div></div>`;
  v.querySelector('.vn-box').addEventListener('click', vnAdvance);
  document.body.append(v);
  VN.el = v;
}
function vnOpen(key) {
  if (!VN.el) vnBuild();
  VN.key = key; VN.busy = true;
  VN.el.querySelector('.vn-npc').src = `assets/portraits/${key}.png`;
  VN.el.querySelector('.vn-me').src = `assets/portraits/${self() || 'sailor'}.png`;
  VN.el.classList.add('on'); open.add(VN.el); document.body.classList.add('vn-on');
}
// a rubber stamp slammed onto the top right of the dialogue box (see stamp.js)
function vnStamp(text, opts = {}) {
  const box = VN.el?.querySelector('.vn-box'); if (!box) return;
  const r = box.getBoundingClientRect();
  stampAt(null, r.right - Math.min(190, r.width * 0.24), r.top + 2, text, { mid: !opts.grey, ...opts });
  if (!opts.grey) { box.classList.remove('rb-shake'); void box.offsetWidth; box.classList.add('rb-shake'); }
}
function vnClose() { stopVoice(); VN.el.classList.remove('on'); open.delete(VN.el); document.body.classList.remove('vn-on'); VN.busy = false; VN.resolve = null; }
function vnHearts() {
  const n = trustOf(VN.key);
  VN.el.querySelector('.vn-heart').textContent = n > 0 ? '♥'.repeat(Math.min(n, 5)) : '♡';
}
function say(who, text, voiceText = text) { // voiceText: the line as recorded (before 「你」 substitution)
  const v = VN.el;
  v.dataset.who = who;
  v.querySelector('.vn-who').textContent = who === 'n' ? CAST[VN.key].name : who === 'p' ? playerName() : '';
  v.querySelector('.vn-heart').style.display = who === 'n' ? '' : 'none';
  vnHearts();
  const box = v.querySelector('.vn-text');
  VN.full = text; VN.typing = true; box.textContent = '';
  let i = 0;
  clearInterval(VN.timer);
  const voiced = who === 'n' ? speak(VN.key, voiceText) : (stopVoice(), false); // recorded line, else a murmur while it types
  VN.timer = setInterval(() => { i += 1; box.textContent = VN.full.slice(0, i); if (who === 'n' && !voiced) murmur(VN.key); if (i >= VN.full.length) { clearInterval(VN.timer); VN.typing = false; } }, 26);
  return new Promise((res) => { VN.resolve = res; });
}
function vnAdvance() {
  if (!VN.busy || VN.choosing) return;
  if (VN.typing) { clearInterval(VN.timer); VN.el.querySelector('.vn-text').textContent = VN.full; VN.typing = false; return; }
  const r = VN.resolve; VN.resolve = null; r?.();
}
// timeout (seconds): a countdown bar runs above the options; when it runs out the promise gives -1
function choose(opts, cls = '', timeout = 0) {
  const box = VN.el.querySelector('.vn-choices');
  box.innerHTML = ''; box.className = 'vn-choices ' + cls;
  VN.choosing = true; VN.el.classList.add('choosing');
  return new Promise((res) => {
    let tick = 0;
    VN.pick = (i) => { clearInterval(tick); box.innerHTML = ''; VN.choosing = false; VN.el.classList.remove('choosing'); VN.pick = null; res(i); };
    if (timeout > 0) {
      const t = el('div', 'vn-timer', `<span class="n">${timeout}</span><i><b style="animation-duration:${timeout}s"></b></i>`);
      box.append(t);
      const end = performance.now() + timeout * 1000, n = t.querySelector('.n');
      tick = setInterval(() => {
        const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
        if (n.textContent !== String(left)) { n.textContent = left; if (left <= 3 && left > 0) { t.classList.add('hurry'); play('click', { vol: 0.35 }); } }
        if (performance.now() >= end && VN.pick) VN.pick(-1);
      }, 100);
    }
    opts.forEach((t, i) => { const b = el('button', 'vn-opt', `<b>${i + 1}</b>${t}`); b.onclick = () => VN.pick(i); box.append(b); });
  });
}
async function run(steps) {
  for (const st of steps) {
    if (st.k === 'n' || st.k === 'p' || st.k === 'x') await say(st.k, st.t);
    else if (st.k === 't') { if (trustOf(VN.key) >= st.n) await run(st.then); }
    else if (st.k === 'c') {
      const i = await choose(st.opts.map((o) => o.t));
      const o = st.opts[i];
      await say('p', o.t);
      if (o.trust) { if (o.trust > 0) play('trust', { vol: 0.7 }); S.trust[VN.key] = trustOf(VN.key) + o.trust; vnHearts(); toast(T(`${CAST[VN.key].name} 的好感 ${o.trust > 0 ? '+' : ''}${o.trust} ♥`, `${CAST[VN.key].name}'s trust ${o.trust > 0 ? '+' : ''}${o.trust} ♥`)); }
      await run(o.then);
    }
  }
}

async function talk(key) {
  if (!S || !CAST[key] || VN.busy) return;
  S.trust ||= {};
  const met = Object.keys(S.talked).some((k) => k.endsWith(':' + key)); // talked to them in an earlier chapter
  S.talked[`${S.ch}:${key}`] = 1;
  // the first time you meet a suspect: look them over before you speak
  if (OBSERVE[key] && key !== self() && !met && !S.flags[`obs:${key}`]) await observe(key);
  vnOpen(key);
  const script = pickTalk(key, S.ch, S.prof) || linesFor(key).map((t) => ({ k: 'n', t }));
  // you are the killer: they have a question for you first (once)
  if (covering() && COV().probes[key] && !S.flags[`probe:${key}`]) await runProbe(key);
  await run(script);
  const t = TALK[key] || {};
  if (t.testimony && S.ch >= 3 && !S.testimonies.includes(key)) {
    S.testimonies.push(key);
    await say('x', T(`✦ 已记录${CAST[key].name}的口供：「${persp(t.testimony.text)}」`, `✦ ${CAST[key].name}'s statement noted: "${persp(t.testimony.text)}"`));
    if (!valid(key)) await say('x', T('口供只是一面之词——「出示证据」拿出与它矛盾的线索，才能取得有效证词。', 'A statement is only their word — "present evidence" that contradicts it to get a valid testimony.'));
  }
  for (const [id, c] of Object.entries(CLUES)) if (c.byTalk === key && avail(c) && !have(id)) {
    S.clues.push(id); await say('x', T(`✦ 获得线索：${c.name} —— ${persp(c.text)}`, `✦ New clue: ${c.name} — ${persp(c.text)}`));
  }
  if (key === 'npc_captain' && S.ch === 6 && have('bottle') && !S.flags.warned) {
    S.flags.warned = 1;
    const mine = tampered('bottle') ? null : BOTTLE_INITIAL[S.prof]; // you tore the initials off: no need to own up
    if (mine) {
      // you are one of the five who signed it
      await say('p', T('船长……美人鱼送来了一个漂流瓶。里面的计划上，写着你的名字。', 'Captain… a mermaid brought a message bottle. The plan inside has your name on it.'));
      await say('n', T('……（他接过纸条，脸色一下子变得惨白）冰川海域。供词……或者意外落水。', '…(He takes the paper and goes deathly pale.) The glacier waters. A confession… or an accidental fall overboard.'));
      await say('n', T(`落款里的这个「${mine}」……`, `This "${mine}" among the initials…`));
      await say('x', T('他抬起头，看着你。', 'He looks up at you.'));
      await say('p', T('……是我。可我不想再看着任何人死了。', '…It\'s me. But I don\'t want to watch anyone else die.'));
      await say('n', T('原来二十年了，你们一直都记得。', 'So for twenty years, you all remembered.'));
      await say('n', T(`……谢谢你告诉我，${CAST[self()].name}。`, `…Thank you for telling me, ${CAST[self()].name}.`));
    } else {
      await say('p', T('船长，美人鱼送来了一个漂流瓶……里面的计划上，写着你的名字。', 'Captain, a mermaid brought a message bottle… the plan inside has your name on it.'));
      await say('n', T('……（他接过纸条，脸色一下子变得惨白）', '…(He takes the paper and goes deathly pale.)'));
      await say('n', T('冰川海域。要我的供词，不然就让我意外落水。', 'The glacier waters. My confession — or an accidental fall overboard.')); await say('n', T('原来二十年了，他们一直都记得。', 'So for twenty years, they remembered.'));
    }
  }
  // you are the killer and this person saw something: talk them round
  const wit = covering() && COV().witnesses[key];
  if (wit && !swayed(key)) {
    const i = await choose([`✋ ${wit.act}`, T('（什么都不说）', '(Say nothing)')]);
    if (i === 0) {
      await say('p', wit.act);
      for (const l of wit.then) await say('n', l);
      S.flags[`sway:${key}`] = 1; S.trust[key] = trustOf(key) + 1; vnHearts(); susToast(-1);
    }
  }
  save(); refreshHud();
  // what else you can do before leaving: present evidence, or say goodbye
  // chapters 1-2 are only getting to know everyone: statements (口供) start
  // in chapter 3, so there is no evidence to show before then
  for (; S.ch > 2;) {
    // only clues you have found and not yet shown to this person
    const ev = S.clues.filter((id) => !S.flags[`conf:${key}:${id}`] && !S.flags[`miss:${key}:${id}`]);
    // a statement not yet broken: the evidence goes onto the clipboard (指证台词, lies.js)
    const canPoint = t.testimony && !valid(key) && key !== self() && (LIES[key] || []).some(([, b, c]) => b.length && c <= S.ch);
    if (!ev.length && !canPoint) break;
    const i = await choose([T('🔎 出示证据', '🔎 Present evidence'), T('👋 结束对话', '👋 End conversation')]);
    if (i === 1) break;
    if (canPoint) {
      const r = await openPinpoint({ key, name: CAST[key].name, ch: S.ch, clues: S.clues.map((id) => ({ id, name: CLUES[id].name, text: clueText(id).replace(/<[^>]+>/g, '') })), overlay, el, play });
      if (!r) continue;
      if (r !== 'show') { await pointLie(key, t, r); save(); refreshHud(); continue; }
      if (!ev.length) { await say('x', T('✦ 能给 ta 看的证物都已经看过了。', '✦ You have already shown them everything you could.')); continue; }
    }
    const j = await choose([...ev.map((id) => CLUES[id].name), T('算了', 'Never mind')], 'evi');
    if (j === ev.length) continue;
    const id = ev[j];
    await say('p', T(`你看看这个——${CLUES[id].name}。`, `Take a look at this — ${CLUES[id].name}.`));
    if (!t.confront?.[id]) {
      // the wrong clue: nothing gained, and it costs a little time
      const brush = EN ? ['What has that got to do with me?', '(A glance, a shake of the head.) I don\'t see what you\'re getting at.', 'Have you brought the wrong thing?', 'That… I\'ve nothing to say about that.'] : ['这跟我有什么关系？', '（看了一眼，摇摇头）我不明白你想说什么。', '你是不是拿错东西了？', '这个……我没什么可说的。'];
      vnStamp(T('毫无关系', 'NO MATCH'), { grey: true });
      await say('n', brush[(id.length + key.length) % brush.length]);
      if (t.testimony && S.ch >= 3 && !valid(key)) await say('x', T('✦ 这条线索没能动摇对方的说法——没有获得有效证词。', '✦ That clue didn\'t shake their story — no valid testimony.'));
      play('wrong', { vol: 0.6 }); S.flags[`miss:${key}:${id}`] = 1; spend(3); save();
      continue;
    }
    const was = valid(key);
    play('evidence', { vol: 0.9 });
    vnStamp(t.testimony?.contradicts.includes(id) ? T('自相矛盾！', 'CONTRADICTION!') : T('有隐情！', 'HIDING SOMETHING!'));
    for (const line of t.confront[id]) await say('n', persp(line), line);
    S.flags[`conf:${key}:${id}`] = 1;
    if (t.testimony && S.ch >= 3 && !was && valid(key)) {
      if (!S.testimonies.includes(key)) S.testimonies.push(key);
      play('broken', { vol: 0.9 });
      stampAt(null, innerWidth / 2, innerHeight * 0.4, T('彻底击破！', 'BROKEN!'), { big: true, hold: 2400 });
      await say('x', T(`✦ 口供被突破！已取得${CAST[key].name}的有效证词。`, `✦ Statement broken! You have ${CAST[key].name}'s valid testimony.`));
    }
    if (key === 'npc_wine' && id === 'safe' && !have('pearl')) { S.clues.push('pearl'); await say('x', T(`✦ 获得线索：${CLUES.pearl.name} —— ${CLUES.pearl.text}`, `✦ New clue: ${CLUES.pearl.name} — ${CLUES.pearl.text}`)); }
    save(); refreshHud();
  }
  spend(6);
  vnClose();
  afterProgress();
}

// 指证台词: you named one sentence of the statement as a lie and put a clue against it
async function pointLie(key, t, { line, id }) {
  const said = LIES[key][line][0], res = judge(key, line, id);
  await say('p', T(`「${said}」——这句不对。你看看这个：${CLUES[id].name}。`, `"${said}" — that isn't true. Look at this: ${CLUES[id].name}.`));
  if (res !== 'hit') {
    vnStamp(res === 'true' ? T('实话', 'TRUE') : T('毫无关系', 'NO MATCH'), { grey: true });
    play('wrong', { vol: 0.6 });
    if (res === 'true') { await say('n', T('这句可是实话。不信，你去问问别人。', 'That part is true. Ask anyone.')); await say('x', T('✦ 这一句是真的——谎话藏在别的地方。', '✦ That sentence is true — the lie is somewhere else.')); }
    else { await say('n', T('这能说明什么？跟我刚才那句话对不上。', 'And what does that prove? It has nothing to do with what I said.')); await say('x', T('✦ 这件证物推翻不了这一句。换一件，或者换一句。', '✦ That clue can\'t break this sentence. Try another clue, or another sentence.')); }
    spend(3);
    return;
  }
  const was = valid(key);
  play('evidence', { vol: 0.9 });
  vnStamp(T('自相矛盾！', 'CONTRADICTION!'));
  const lines = t.confront?.[id] || [T('（对方沉默了很久）……好吧，那句话不是真的。', '(A long silence.) …All right. That wasn\'t true.')];
  for (const ln of lines) await say('n', persp(ln), ln);
  S.flags[`conf:${key}:${id}`] = 1; S.flags[`lie:${key}`] = 1;
  if (!was && valid(key)) {
    if (!S.testimonies.includes(key)) S.testimonies.push(key);
    play('broken', { vol: 0.9 });
    stampAt(null, innerWidth / 2, innerHeight * 0.4, T('彻底击破！', 'BROKEN!'), { big: true, hold: 2400 });
    await say('x', T(`✦ 当面指证成功！已取得${CAST[key].name}的有效证词。`, `✦ Lie exposed! You have ${CAST[key].name}'s valid testimony.`));
  }
  if (key === 'npc_wine' && id === 'safe' && !have('pearl')) { S.clues.push('pearl'); await say('x', T(`✦ 获得线索：${CLUES.pearl.name} —— ${CLUES.pearl.text}`, `✦ New clue: ${CLUES.pearl.name} — ${CLUES.pearl.text}`)); }
}

// The current objective, pinned top right: the first thing on this chapter's list not yet done.
let lastGoal = '';
function drawGoal() {
  if (!UI.goal) return;
  const o = objectives().find((x) => !x.d);
  const done = !o && chapterDone();
  const txt = o ? o.t : done ? T('本章目标已完成 · 可以进入下一章', 'Chapter done · on to the next one') : '';
  UI.goal.style.display = txt ? '' : 'none';
  if (!txt) return;
  placeGoal();
  UI.goal.className = done ? 'done' : '';
  UI.goal.innerHTML = `<span class="k">${T('当前目标', 'CURRENT OBJECTIVE')}</span><span class="t">${done ? '✔' : '🎯'} ${txt}</span>`;
  UI.goal.title = T('点击查看本章说明', 'Click for the chapter briefing');
  if (lastGoal && lastGoal !== txt) { UI.goal.classList.remove('pop'); void UI.goal.offsetWidth; UI.goal.classList.add('pop'); }
  lastGoal = txt;
}

// in a room it sits under the map / leave buttons, on deck in the top right corner
function placeGoal() {
  const go = document.body.classList.contains('in-room') && document.querySelector('#roomhud .go');
  const r = go && go.getBoundingClientRect();
  UI.goal.style.top = r && r.height ? Math.round(r.bottom + 10) + 'px' : '';
}


// The case roll (结案总结): after the ending, a credits-style page scrolls up by itself — your results,
// the biography of the role you played and what drove them, their inner monologue, and the perfect run
// chapter by chapter (✔ = you did it). Wheel / drag scrolls by hand (the roll pauses), Esc or the button leaves.
function caseRoll(kind, title, then) {
  const R = ROLE_STORY[S.prof] || ROLE_STORY.tourist;
  const good = ['law', 'poirot', 'hidden'].includes(kind);
  const li = (ok, t) => `<li class="${ok ? 'ok' : 'miss'}">${t}</li>`;
  const where = (id) => { const C = CLUES[id];
    if (id === 'pearl') return T(`给${CAST.npc_wine.name}看「空空的保险箱」`, `show ${CAST.npc_wine.name} "The Empty Safe"`);
    if (C.byTalk) return T(`和${CAST[C.byTalk].name}交谈`, `talk to ${CAST[C.byTalk].name}`);
    return `${ROOM_NAME[C.room]} · ${WHERE[id] || T('闪光的物品', 'the glinting object')}`; };
  const clue = (id) => li(have(id), `<b style="display:inline;font:inherit;color:inherit">${CLUES[id].name}</b> — <small style="opacity:.75">${where(id)}</small>`);
  const ch = (n, items) => `<div class="ch"><b>${CHAPTERS[n].title}</b><ul>${items.join('')}</ul></div>`;
  const met = OBSERVE ? Object.keys(OBSERVE).filter((k) => k !== self()) : [];
  const obsOk = met.filter((k) => S.flags[`obs:${k}`] === 'ok').length;
  const wit = WITNESSES.filter((k) => k !== self()), want = Math.min(5, wit.length), got = wit.filter(valid).length;
  const allClues = Object.keys(CLUES), found = allClues.filter(have).length;
  const ded = (S.deduce || []).length;
  const own = OWN_CASE[S.prof];
  const epi = own ? (kind === 'fail' ? EPILOGUE[S.prof]?.fail : COVER_EPILOGUE[S.prof]?.[kind]) : EPILOGUE[S.prof]?.[kind];
  const pf = self() ? PROFILE[self()] : null;
  // the perfect run
  const guide = [
    ch(1, [clue('welcome'), li(met1() >= need1(), T(`和 ${need1()} 位乘客交谈`, `Talk to ${need1()} passengers`)),
      li(obsOk === met.length, T(`初见时仔细观察每位嫌疑人，推断全部正确（${obsOk}/${met.length}）`, `Study every suspect at first meeting and read them all right (${obsOk}/${met.length})`))]),
    ch(2, [clue('harp'), clue('legend')]),
    ch(3, CH3_CLUES.map(clue)),
    ch(4, [...CH4_CLUES.map(clue), li(got >= want, T(`出示与口供矛盾的证据，取得有效证词（${got}/${want}）`, `Present evidence that contradicts their statements: valid testimonies (${got}/${want})`))]),
    ch(5, CH5_CLUES.map(clue)),
    ch(6, [clue('bottle'), ...(S.prof !== 'captain' ? [li(!!S.flags.warned, T('把漂流瓶的事告诉船长', 'Tell the captain about the message bottle'))] : [])]),
    ch(7, [li(good, own === 1 ? T('案件一的投票里，让票数最多的人落在你们五个之外（销毁证据能让乘客不再盯着你们，私下说服同伴统一投票）；案件二指认船长。', 'Case one: make sure the most votes land on someone outside the five (destroyed evidence keeps the passengers off you; a quiet word gets your partners voting together). Case two: name the captain.')
      : own === 2 ? T('案件一指认主谋阿哲；案件二的投票里，让票数最多的人不是你（处理掉纽扣、日志、手稿，劝住马可：嫌疑越低，改投你的人越少；好感 2♥ 以上的人还能私下劝）。', 'Case one: name the mastermind, Zhe. Case two: make sure the most votes don\'t land on you (deal with the button, the log and the manuscript and talk Marco round: the lower your suspicion, the fewer turn to you, and anyone with 2♥ trust can be talked round).')
      : T('案件一指认主谋阿哲——五个人一起动的手，计划是他定的（汤是干净的，马可是清白的；艾拉只偷了珍珠）；案件二指认船长——亚瑟是清醒着被推下包厢的。', 'Case one: name the mastermind, Zhe — five did it together, but the plan was his (the soup was clean, so Marco is innocent; Ella only took the pearl). Case two: name the captain — Arthur was pushed from the box wide awake.'))]),
    `<div class="ch"><b>${T('推理板', 'Deduction board')}</b><ul>${li(ded >= DEDUCTIONS.length, T(`把全部 ${DEDUCTIONS.length} 条推论连起来（${ded}/${DEDUCTIONS.length}）`, `String together all ${DEDUCTIONS.length} deductions (${ded}/${DEDUCTIONS.length})`))}</ul></div>`,
  ];
  if (COV()) {
    const cv = COV();
    guide.push(`<div class="ch"><b>${T('掩藏自己', 'Covering your tracks')}</b><ul>${[
      ...Object.keys(cv.evidence).map((id) => li(tampered(id), T(`「${CLUES[id].name}」：${cv.evidence[id].act}（在截止时间之前）`, `"${CLUES[id].name}": ${cv.evidence[id].act} (before the deadline)`))),
      ...Object.keys(cv.witnesses).filter((k) => k !== self()).map((k) => li(swayed(k), T(`找${CAST[k].name}谈谈，让他/她改口：${cv.witnesses[k].act}`, `Talk ${CAST[k].name} round: ${cv.witnesses[k].act}`))),
      ...Object.keys(cv.probes).filter((k) => k !== self()).map((k) => li(!!S.flags[`probeok:${k}`], T(`被${CAST[k].name}盘问时，给出那个站得住的回答`, `When ${CAST[k].name} questions you, give the answer that holds up`))),
      li(allies().length >= MAX_ALLIES, T(`和 ${MAX_ALLIES} 位乘客把好感提到 ${ALLY} 以上，投票时他们会帮你免除票数（${allies().length}/${MAX_ALLIES}）`, `Raise ${MAX_ALLIES} passengers' trust to ${ALLY}+ so they cancel votes at the showdown (${allies().length}/${MAX_ALLIES})`)),
    ].join('')}</ul></div>`);
  }
  const stats = [[`${found}/${allClues.length}`, T('线索', 'Clues')], [`${got}/${want}`, T('有效证词', 'Valid testimonies')], [`${ded}/${DEDUCTIONS.length}`, T('推论', 'Deductions')], [`${obsOk}/${met.length}`, T('初见推断', 'First reads')], [`${Object.keys(LIES).filter((k) => S.flags[`lie:${k}`]).length}/${Object.keys(LIES).filter((k) => k !== self()).length}`, T('当面指证', 'Lies exposed')], [`${DEDUCTIONS.filter((d) => S.flags[`ask:${d.id}`] === 'ok').length}/${DEDUCTIONS.length}`, T('追问一次答对', 'Follow-ups first try')],
    ...(COV() ? [[`${suspicion()}/${SUS_MAX}`, T('最终嫌疑', 'Final suspicion')]] : [])];
  // what you named at the showdown (the course of your case, in one line)
  const pickName = (k) => (k === INTRUDER ? T('潜入者所为', 'an intruder') : k === 'accident' ? T('失足坠落', 'he fell') : CAST[k] ? nameOf(k) : k);
  const acc = S.accused ? T(`你的指认：案件一 ${S.accused.c1.map(pickName).join('、') || '—'}；案件二 ${pickName(S.accused.c2)}`, `Your accusation: case one — ${S.accused.c1.map(pickName).join(', ') || '—'}; case two — ${pickName(S.accused.c2)}`) : '';
  const html = `
    <div class="k">${T('结案', 'CASE CLOSED')}</div><h1>${title}</h1><div class="rule"></div>
    <p style="font-size:14px;color:#c9b48a">${new Date().toLocaleString(EN ? 'en-GB' : 'zh-CN', { dateStyle: 'medium', timeStyle: 'short' })}${acc ? `<br>${acc}` : ''}</p>
    <div class="stats">${stats.map(([v, t]) => `<div class="stat"><b>${v}</b><span>${t}</span></div>`).join('')}</div>
    <div class="k">${T('人物小传', 'CHARACTER')}</div><h2>${prof().name}</h2><div class="rule"></div>
    <div class="who"><img src="assets/comics/card_${CARD_ART[S.prof] || 'tourist'}.png" alt=""><div><b>${prof().roleName}</b><small>${pf ? `${pf.age} · ${pf.from}<br>${pf.look}` : prof().pitch}</small></div></div>
    ${R.bio.map((t) => `<p style="text-align:left">${t}</p>`).join('')}
    <div class="k">${T('内心独白', 'INNER MONOLOGUE')}</div><div class="rule"></div>
    <div class="mono">${R.mono.map((t) => `<p>${t}</p>`).join('')}${epi ? `<p>${epi}</p>` : ''}</div>
    <div class="k">${T('完美通关指南', 'THE PERFECT RUN')}</div><h2>${T('每一章，最好这样做', 'What each chapter asked of you')}</h2><div class="rule"></div>
    <p style="font-size:14px;color:#c9b48a">${T('✔ 是你这一局做到了的', '✔ marks what you did this time')}</p>
    ${guide.join('')}
    <div class="end">${T('— 梦幻号 · 海上谜案 —', '— Dream Star · Mystery at Sea —')}</div>`;
  saveArchive({ prof: S.prof, name: prof().name, art: CARD_ART[S.prof] || 'tourist', kind, good, title, at: Date.now(), stats, html });
  rollView(html, then, T('回到标题', 'Back to title'));
}

// ---------- the character archive (人物档案): every finished case, kept on the title screen ----------
const ARCHIVE_KEY = 'dreamship.archive.v1';
const loadArchive = () => { try { return JSON.parse(localStorage.getItem(ARCHIVE_KEY) || '[]'); } catch { return []; } };
function saveArchive(e) {
  const list = [e, ...loadArchive()].slice(0, 24);   // newest first, the last 24 cases
  try { localStorage.setItem(ARCHIVE_KEY, JSON.stringify(list)); } catch { /* storage full: keep playing */ }
}
function archivePanel() {
  const list = loadArchive();
  const { ov, close } = overlay('');
  ov._close = close; ov._backdrop = close;   // Esc / a click outside just closes it (no case may be running)
  const c = el('div', 'st-card st-arch');
  const date = (t) => new Date(t).toLocaleString(EN ? 'en-GB' : 'zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
  c.innerHTML = `<div class="k">${T('人物档案', 'Character archive')}</div><h2>${T('你走过的每一段航程', 'Every voyage you have made')}</h2>
    <div class="grid">${list.map((e, i) => `<div class="ar ${e.good ? 'ok' : 'no'}" data-i="${i}"><img src="assets/comics/card_${e.art}.png" alt=""><div><b>${e.name}</b><span class="t">${e.good ? '✔' : '✘'} ${e.title}</span><small>${date(e.at)}</small><small>${(e.stats || []).map(([v, t]) => `${t} ${v}`).join(' · ')}</small></div></div>`).join('')}</div>
    <div class="row"></div>`;
  ov.append(c);
  c.querySelectorAll('.ar').forEach((a) => { a.onclick = () => rollView(list[+a.dataset.i].html, null, T('返回档案', 'Back to archive'), false); });
  const b = el('button', 'st-b go', T('关闭', 'Close')); b.onclick = close; c.querySelector('.row').append(b);
}

// the scrolling summary page itself: a fresh case rolls by on its own; one reopened from the archive
// starts at the top and waits for you to scroll
function rollView(html, then, button, auto = true) {
  const o = el('div', 'st-roll' + (auto ? '' : ' still'));
  o.innerHTML = `<div class="sc"><div class="col">${html}</div></div><div class="bar"><button class="st-b go">${button}</button></div><div class="hint">${auto ? T('滚轮可以手动翻看 · Esc 离开', 'Scroll to read at your own pace · Esc to leave') : T('滚轮翻看 · Esc 返回', 'Scroll to read · Esc to go back')}</div>`;
  document.body.append(o); open.add(o);
  setTimeout(() => o.classList.add('on'), 30);
  const sc = o.querySelector('.sc');
  let pauseUntil = 0, last = performance.now(), alive = true, acc = 0;
  const SPEED = 34; // px per second
  // a plain timer, not requestAnimationFrame (which the browser pauses for a page in the background)
  const tick = setInterval(() => {
    if (!alive) { clearInterval(tick); return; }
    const t = performance.now(), dt = Math.min(0.25, (t - last) / 1000); last = t;
    if (t > pauseUntil) { acc += SPEED * dt; if (acc >= 1) { sc.scrollTop += Math.floor(acc); acc -= Math.floor(acc); } }
  }, 16);
  if (!auto) pauseUntil = Infinity;
  const hold = () => { if (auto) pauseUntil = performance.now() + 4000; };
  sc.addEventListener('wheel', hold, { passive: true }); sc.addEventListener('pointerdown', hold); sc.addEventListener('touchstart', hold, { passive: true });
  const close = () => { if (!alive) return; alive = false; o.classList.remove('on'); setTimeout(() => { o.remove(); open.delete(o); then?.(); }, 500); };
  o._close = close;
  o.querySelector('.bar button').onclick = close;
}

// The deduction board (推理板, K): pick two clue cards that belong together; a right pair is
// strung together in red and becomes a deduction. Every third deduction earns a hint.
function board() {
  if (!S) return;
  S.deduce ||= [];
  const { ov, close } = overlay('', true);
  play('click', { vol: 0.45 });
  const c = el('div', 'st-card st-board');
  const ids = S.clues.filter((id) => CLUES[id]);
  const slots = DEDUCTIONS.filter((d) => CLUES[d.a]?.ch <= S.ch && CLUES[d.b]?.ch <= S.ch);
  c.innerHTML = `<div class="cork">${ids.length ? `<svg class="strings"></svg><div class="grid">${ids.map((id) => `<div class="cc" data-id="${id}">${cluePhoto(id)}<b>${CLUES[id].name}</b></div>`).join('')}</div>` : `<div class="empty">${T('还没有线索可以钉上来。', 'No clues to pin up yet.')}</div>`}</div>
    <div class="side"><div class="k">${T('推理板', 'Deduction board')}</div><h2>${T('把线索连起来', 'Connect the clues')}</h2>
    <div class="tip">${T('选两张有关联的线索卡，连上红线就能得出推论。每得出 3 条推论，奖励 1 次提示。', 'Pick two clue cards that belong together to string them into a deduction. Every 3 deductions earn a hint.')}</div>
    <div class="peek idle"></div><div class="list"></div><div class="msg"></div><div class="row"></div></div>`;
  ov.append(c);
  // the clue's words show here (on hover / when picked) so the cards themselves stay pictures
  const peek = c.querySelector('.peek');
  const idlePeek = () => { peek.className = 'peek idle'; peek.textContent = T('把鼠标移到照片上，这里会显示线索内容。', 'Hover over a photo to read the clue here.'); };
  const showPeek = (id) => { peek.className = 'peek'; peek.innerHTML = `<b>${CLUES[id].name}</b>${clueText(id).replace(/<[^>]+>/g, '')}`; };
  idlePeek();
  const list = c.querySelector('.list'), msg = c.querySelector('.msg'), svg = c.querySelector('svg.strings'), grid = c.querySelector('.grid');
  const b = el('button', 'st-b go', T('关闭', 'Close')); b.onclick = close; c.querySelector('.row').append(b);
  // the follow-up question (追问) under each deduction: answer it to get the next step
  const tried = new Set();
  const askHtml = (id) => {
    const a = ASK[id]; if (!a) return '';
    const [q, opts, nx] = a;
    if (S.flags[`askd:${id}`]) return `<div class="ask"><span class="q">❓ ${persp(q)}</span><br><span class="a">✔ ${persp(opts[0])}</span><span class="nx">➜ ${T('下一步：', 'Next: ')}${persp(nx)}</span></div>`;
    const rot = [...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 3; // the right answer isn't always first
    const order = [0, 1, 2].map((i) => (i + rot) % 3);
    return `<div class="ask"><span class="q">❓ ${T('追问：', 'Follow-up: ')}${persp(q)}</span><div class="opts">${order.map((o) => `<button data-o="${o}" class="${tried.has(id + ':' + o) ? 'no' : ''}">${persp(opts[o])}</button>`).join('')}</div></div>`;
  };
  const drawList = (fresh) => {
    list.innerHTML = slots.map((d) => S.deduce.includes(d.id)
      ? `<div class="dd${d.id === fresh ? ' new' : ''}" data-d="${d.id}"><b>${d.title}</b>${persp(d.text)}${askHtml(d.id)}</div>`
      : `<div class="dd lock"><b>？？？</b>${have(d.a) && have(d.b) ? T('需要的线索都在板上了——找出是哪两张。', 'The clues it needs are on the board — find which two.') : T('还缺线索，继续调查。', 'A clue is still missing — keep investigating.')}</div>`).join('')
      || `<div class="dd lock">${T('这一章还没有可以推理的线索组合。', 'Nothing to deduce yet this chapter.')}</div>`;
    const got = slots.filter((d) => S.deduce.includes(d.id)).length;
    c.querySelector('.side h2').textContent = T(`把线索连起来（${got}/${slots.length}）`, `Connect the clues (${got}/${slots.length})`);
  };
  // the red strings between pinned cards of each deduction found
  const drawStrings = () => {
    if (!svg) return;
    const g = grid.getBoundingClientRect();
    svg.setAttribute('width', grid.scrollWidth); svg.setAttribute('height', grid.scrollHeight);
    svg.style.left = grid.offsetLeft + 'px'; svg.style.top = grid.offsetTop + 'px';
    const pin = (id) => { const e = grid.querySelector(`.cc[data-id="${id}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left - g.left + r.width / 2, r.top - g.top + 11]; };
    svg.innerHTML = DEDUCTIONS.filter((d) => S.deduce.includes(d.id)).map((d) => {
      const p = pin(d.a), q = pin(d.b); if (!p || !q) return '';
      const mx = (p[0] + q[0]) / 2, my = Math.max(p[1], q[1]) + 30; // a little slack in the string
      return `<path d="M${p[0]} ${p[1]} Q${mx} ${my} ${q[0]} ${q[1]}" stroke="#b3241a" stroke-width="2.5" fill="none" stroke-linecap="round" style="filter:drop-shadow(0 2px 1px rgba(0,0,0,.45))"/>`;
    }).join('');
  };
  let sel = null;
  c.querySelectorAll('.cc').forEach((card) => {
    card.onmouseenter = () => showPeek(card.dataset.id);
    card.onmouseleave = () => (sel ? showPeek(sel.dataset.id) : idlePeek());
    card.onclick = () => {
      const id = card.dataset.id;
      if (!sel) { sel = card; card.classList.add('sel'); play('pin', { vol: 0.5 }); msg.textContent = ''; return; }
      if (sel === card) { card.classList.remove('sel'); sel = null; return; }
      const a = sel.dataset.id; sel.classList.remove('sel');
      const d = DEDUCTIONS.find((x) => (x.a === a && x.b === id) || (x.a === id && x.b === a));
      const first = sel; sel = null;
      if (!d) { msg.className = 'msg'; msg.textContent = T('这两条线索之间，看不出什么联系。', 'You can\'t see a link between these two.'); play('wrong', { vol: 0.4 }); stampOn(card, T('对不上', 'NO LINK'), { grey: true, hold: 1200, sound: false }, c.querySelector('.cork')); [first, card].forEach((x) => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); }); return; }
      if (S.deduce.includes(d.id)) { msg.className = 'msg ok'; msg.textContent = T(`已经推出过了：「${d.title}」`, `Already deduced: "${d.title}"`); return; }
      S.deduce.push(d.id); play('evidence', { vol: 0.8 });
      let extra = '';
      if (S.deduce.length % 3 === 0) { S.hints = (S.hints ?? 0) + 1; extra = T(' · 奖励 1 次提示 💡', ' · +1 hint 💡'); }
      msg.className = 'msg ok'; msg.textContent = T(`✦ 新推论：「${d.title}」`, `✦ New deduction: "${d.title}"`) + extra;
      save(); refreshHud(); drawList(d.id); drawStrings();
      { // the stamp lands on the middle of the new red string
        const cork = c.querySelector('.cork'), k = cork.getBoundingClientRect(), r1 = first.getBoundingClientRect(), r2 = card.getBoundingClientRect();
        const mx = (r1.left + r1.right + r2.left + r2.right) / 4 - k.left + cork.scrollLeft, my = (r1.top + r1.bottom + r2.top + r2.bottom) / 4 - k.top + cork.scrollTop;
        setTimeout(() => ov.isConnected && stampAt(cork, mx, my, T('发现蹊跷！', 'SOMETHING\'S OFF!')), 150);
      }
      list.querySelector('.dd.new')?.scrollIntoView({ block: 'nearest' });
    };
  });
  list.addEventListener('click', (e) => {
    const bt = e.target.closest('.ask button'); if (!bt || bt.classList.contains('no')) return;
    const dd = bt.closest('.dd'), id = dd.dataset.d, o = +bt.dataset.o;
    if (o !== 0) {
      if (!S.flags[`ask:${id}`]) { S.flags[`ask:${id}`] = 'miss'; save(); }
      tried.add(id + ':' + o); bt.classList.add('no'); play('wrong', { vol: 0.4 });
      msg.className = 'msg'; msg.textContent = T('不对，再想想。', 'Not quite — think again.');
      stampOn(bt, T('不对', 'NO'), { grey: true, hold: 900, sound: false }, list);
      return;
    }
    if (!S.flags[`ask:${id}`]) S.flags[`ask:${id}`] = 'ok';
    S.flags[`askd:${id}`] = 1; save();
    play('trust', { vol: 0.6 });
    msg.className = 'msg ok'; msg.textContent = T('✦ 想通了——下一步写在推论下面。', '✦ Got it — the next step is written under the deduction.');
    drawList();
    stampOn(list.querySelector(`.dd[data-d="${id}"] .ask`), T('推理正确！', 'CORRECT!'), {}, list);
  });
  drawList(); requestAnimationFrame(drawStrings); setTimeout(drawStrings, 300);
  const onResize = () => { if (!ov.isConnected) removeEventListener('resize', onResize); else drawStrings(); };
  addEventListener('resize', onResize);
  c.querySelector('.cork').addEventListener('scroll', drawStrings);
}

// The timeline board (时间线, T) — see timeline.js
function timeline() {
  if (!S) return;
  if (S.ch < 3) { toast(T('案发之后才能整理时间线', 'The timeline opens once a crime has happened')); return; }
  openTimeline({ S, have, valid, nameOf, roleOf: (k) => CAST[k].role, clueName: (id) => CLUES[id].name, persp, play, save, overlay, el });
}

// Detective vision (侦探视野, V): the room drains to sepia and every clue here shows a gold tag —
// examined ✔, not yet ✦, or (when you are covering up) still to tamper with ✋. V again or 6 s ends it.
let VIS = null;
function vision() {
  if (VIS) { VIS.end(); return; }
  if (!document.body.classList.contains('in-room')) { toast(T('侦探视野只能在船舱里使用', 'Detective vision works inside the rooms')); return; }
  const cv = document.querySelector('canvas');
  const box = el('div', 'st-vis'); document.body.append(box);
  const tags = [...propOf.entries()].map(([id, g]) => {
    const top = new THREE.Box3().setFromObject(g).max.y;
    const st = covering() && COV().evidence[id] && !tampered(id) && !lost(id) ? 'tamper' : have(id) ? 'done' : 'new';
    const icon = { done: '✔', new: '✦', tamper: '✋' }[st];
    const t = el('div', 'st-vtag ' + st, `<i>${icon}</i>${CLUES[id].name}`); box.append(t);
    return { t, p: new THREE.Vector3(g.position.x, top + 0.25, g.position.z), g };
  });
  const left = tags.filter((x) => !x.t.classList.contains('done')).length;
  box.append(el('div', 'st-vhead', tags.length ? T(`👁 侦探视野 · 这里有 ${tags.length} 处线索，${left ? `${left} 处还没查清` : '都已查清'}`, `👁 Detective vision · ${tags.length} clue${tags.length > 1 ? 's' : ''} here, ${left ? `${left} still to check` : 'all checked'}`) : T('👁 侦探视野 · 这个房间没有可调查的东西', '👁 Detective vision · nothing to examine in this room')));
  play('pin', { vol: 0.8 });
  if (cv) { cv.style.transition = 'filter .4s'; cv.style.filter = 'sepia(.55) saturate(.45) brightness(.62) contrast(1.1)'; }
  setTimeout(() => box.classList.add('on'), 20);
  let raf = 0, alive = true;
  const loop = () => {
    for (const x of tags) {
      const q = hooks.project(x.g.parent ? x.g.parent.localToWorld(x.p.clone()) : x.p);
      x.t.style.display = q.behind ? 'none' : ''; x.t.style.left = q.x + 'px'; x.t.style.top = q.y + 'px';
    }
    if (alive) raf = requestAnimationFrame(loop);
  };
  loop();
  const timer = setTimeout(() => VIS?.end(), 6000);
  VIS = { end: () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); if (cv) cv.style.filter = ''; box.classList.remove('on'); setTimeout(() => box.remove(), 400); VIS = null; } };
}

// First meeting (初见观察): the portrait fills the screen and the mouse becomes a magnifier.
// The three details are hidden: hold the lens over one (or click on it) and it is noted.
// Then make one deduction. Right = +1 trust and a profile line in the notebook.
function observe(key) {
  const o = OBSERVE[key];
  VN.busy = true;
  return new Promise((done) => {
    const v = el('div', 'obs');
    v.innerHTML = `<button class="obs-skip">${T('跳过观察', 'Skip')}</button><div class="obs-pic"><img src="assets/portraits/${key}.png" alt=""></div>
      <div class="obs-side"><div class="k">${T('初见 · 观察', 'FIRST MEETING · OBSERVE')}</div><h2>${CAST[key].name}</h2>
      <div class="hint">${T(`这个人身上有 <b>${o.spots.length} 处</b>可疑的细节。用放大镜慢慢找——镜片的金边亮起来，说明细节就在附近；停一下就会记下来。`, `This person has <b>${o.spots.length} telling details</b>. Sweep the magnifier slowly — when the lens's gold rim lights up, a detail is close; hold still and it gets noted.`)} <b class="obs-n">0/${o.spots.length}</b></div>
      <div class="obs-tip"></div><div class="obs-notes">${o.spots.map(() => `<div class="obs-note empty"><b>🔍 ？？？</b>${T('还没发现', 'Not found yet')}</div>`).join('')}</div></div>`;
    document.body.append(v); open.add(v);
    setTimeout(() => v.classList.add('on'), 30);
    play('pageFlip', { vol: 0.5 });
    const notes = v.querySelector('.obs-notes'), side = v.querySelector('.obs-side');
    let seen = 0;
    const finish = (res) => {
      if (res != null) S.flags[`obs:${key}`] = res; else S.flags[`obs:${key}`] ||= 'skip';
      save(); v.classList.remove('on'); setTimeout(() => { v.remove(); open.delete(v); VN.busy = false; done(); }, 300);
    };
    v.querySelector('.obs-skip').onclick = () => finish(null);
    // the magnifier: a lens that follows the pointer over the portrait, 2.3× zoom
    const pic = v.querySelector('.obs-pic'), src = `assets/portraits/${key}.png`, Z = 2.3;
    const lens = el('div', 'obs-lens', '<div class="obs-glass"></div><div class="obs-ring"></div><div class="obs-tag"></div>'); pic.append(lens);
    const glass = lens.querySelector('.obs-glass'), ring = lens.querySelector('.obs-ring'), tag = lens.querySelector('.obs-tag');
    glass.style.backgroundImage = `url(${src})`;
    const found = new Set(); let px = -1, py = -1, dwellK = -1, dwellT = 0, raf = 0, asking = false, lastFind = performance.now(), stuck = 0;
    const tip = v.querySelector('.obs-tip');
    // a detail counts as soon as it shows anywhere inside the glass: the glass shows the picture within
    // (lens radius / zoom) px of the pointer, so that is the catch radius; a bit wider makes the rim glow
    const hitR = () => lens.offsetWidth / 2 / Z;
    let NEAR = 2;   // the rim glows within NEAR × the catch radius; it widens if you are stuck
    const spotAt = () => { // the closest unfound detail and its distance (px on the picture)
      const r = pic.getBoundingClientRect(); let best = -1, bd = 1e9;
      o.spots.forEach(([, x, y], i) => { if (found.has(i)) return; const d = Math.hypot(px - x / 100 * r.width, py - y / 100 * r.height); if (d < bd) { bd = d; best = i; } });
      return [best, bd];
    };
    const discover = (i) => {
      const [label, , , text] = o.spots[i]; found.add(i); dwellK = -1;
      play('clue', { vol: 0.55 });
      const slot = notes.querySelector('.obs-note.empty'); slot.className = 'obs-note'; slot.innerHTML = `<b>🔍 ${label}</b>${text}`;
      lastFind = performance.now(); tip.innerHTML = '';
      const mk = el('div', 'obs-mark'); mk.style.left = o.spots[i][1] + '%'; mk.style.top = o.spots[i][2] + '%'; pic.append(mk);
      tag.textContent = label; lens.classList.remove('got'); void lens.offsetWidth; lens.classList.add('got');
      v.querySelector('.obs-n').textContent = `${found.size}/${o.spots.length}`;
      if (found.size === o.spots.length) { early.remove(); setTimeout(() => startAsk(), 600); }
      else { early.textContent = T(`已经有想法了？现在就推断（已找到 ${found.size}/${o.spots.length}）`, `Got an idea? Deduce now (${found.size}/${o.spots.length} found)`); early.hidden = false; }
    };
    // you need not find them all: after the first one you may make your deduction at any time
    const early = el('button', 'obs-early'); early.hidden = true; early.onclick = () => startAsk();
    side.insertBefore(early, notes.nextSibling);
    const startAsk = () => {
      if (asking) return; asking = true; early.remove(); lens.classList.add('off'); tip.innerHTML = '';
      notes.querySelectorAll('.obs-note.empty').forEach((n) => n.remove());
      ask();
    };
    const tick = (now) => {
      if (!v.isConnected) return;
      raf = requestAnimationFrame(tick);
      // stuck for a while: say what the glow means, then let it reach further (never where the detail is)
      const idle = now - lastFind;
      if (!asking && stuck === 0 && idle > 12000) { stuck = 1; NEAR = 3; tip.innerHTML = T('💡 不着急。慢慢扫过脸、手、衣服和随身的东西——镜片的金边一亮，就在那附近小幅挪动。', '💡 No rush. Sweep slowly over the face, the hands, the clothes and whatever they carry — when the gold rim lights up, make small moves around there.'); }
      if (!asking && stuck === 1 && idle > 25000) { stuck = 2; NEAR = 4.2; tip.innerHTML = T(`💡 金边现在离得更远也会亮了。${found.size ? '也可以不找全，直接点下面的「现在就推断」。' : ''}`, `💡 The rim now lights up from further away.${found.size ? ' You can also stop here and press "Deduce now" below.' : ''}`); }
      if (px < 0 || asking || found.size === o.spots.length) { ring.style.setProperty('--p', 0); return; }
      const [i, d] = spotAt(), HIT = hitR();
      lens.classList.toggle('warm', d < HIT * NEAR); lens.classList.toggle('hot', d < HIT);
      if (d < HIT) { if (dwellK !== i) { dwellK = i; dwellT = now; } const p = Math.min(1, (now - dwellT) / 650); ring.style.setProperty('--p', p); if (p >= 1) discover(i); }
      else { dwellK = -1; ring.style.setProperty('--p', 0); }
    };
    raf = requestAnimationFrame(tick);
    const move = (e) => {
      const r = pic.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top;
      if (px < 0 || py < 0 || px > r.width || py > r.height) { lens.classList.add('out'); px = -1; return; }
      lens.classList.remove('out');
      lens.style.left = px + 'px'; lens.style.top = py + 'px';
      const L = lens.offsetWidth / 2;
      glass.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`;
      glass.style.backgroundPosition = `${L - px * Z}px ${L - py * Z}px`;
    };
    pic.addEventListener('pointermove', move); pic.addEventListener('pointerdown', (e) => { if (asking) return; move(e); const [i, d] = spotAt(); if (i >= 0 && d < hitR()) discover(i); });
    pic.addEventListener('pointerleave', () => { px = -1; lens.classList.add('out'); });
    lens.classList.add('out');
    const ask = () => {
      const q = el('div', 'obs-q', `<p>🕵 ${o.q}</p>`);
      o.opts.forEach((t, i) => {
        const b = el('button', '', t);
        b.onclick = () => {
          q.querySelectorAll('button').forEach((x) => { x.disabled = true; });
          notes.classList.add('fold');   // the three notes shrink to their titles so the answer and the button fit without scrolling
          const ok = i === o.right;
          b.classList.add(ok ? 'ok' : 'no'); if (!ok) q.querySelectorAll('button')[o.right].classList.add('ok');
          if (ok) { play('trust', { vol: 0.7 }); S.trust ||= {}; S.trust[key] = trustOf(key) + 1; } else play('wrong', { vol: 0.5 });
          q.append(el('div', 'obs-res', (ok ? T('✔ 推断正确。', '✔ Well read. ') : T('✘ 推断有误。', '✘ Not quite. ')) + o.why + (ok ? T(`<br><small>${CAST[key].name} 的好感 +1 ♥ · 已记入线索本「人物」</small>`, `<br><small>${CAST[key].name}'s trust +1 ♥ · noted in the notebook (People)</small>`) : '')));
          const go = el('button', 'st-b go obs-go', T('上前搭话', 'Go and talk')); go.onclick = () => finish(ok ? 'ok' : 'no');
          q.append(go); setTimeout(() => { side.scrollTo({ top: side.scrollHeight, behavior: 'smooth' }); go.focus({ preventScroll: true }); }, 50);   // long English text pushed it below the screen
        };
        q.append(b);
      });
      side.append(q); setTimeout(() => q.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 400);
    };
  });
}

// someone questions you: one good answer, the rest raise suspicion — and so does running out of time
const PROBE_SECONDS = 12;
async function runProbe(key) {
  const probe = COV().probes[key];
  S.flags[`probe:${key}`] = 1;
  for (const q of probe.q) await say('n', q);
  const opts = [probe.good, ...probe.bad], order = opts.map((_, i) => i);
  if ((key.length + S.ch) % 2) order.reverse();               // the good answer is not always first
  // no time to think it over: when the countdown runs out, the silence counts against you
  const ix = await choose(order.map((i) => opts[i]), '', PROBE_SECONDS);
  if (ix < 0) {
    await say('x', T('你张了张嘴，却一个字也没说出来。', 'You open your mouth, but not a word comes out.'));
    await say('n', T('……不说话，就是心里有鬼。', '…Silence says more than any answer.'));
    susShift(1); susToast(1); save(); refreshHud(); return;
  }
  const pick = order[ix];
  await say('p', opts[pick]);
  if (pick === 0) { S.flags[`probeok:${key}`] = 1; for (const l of probe.goodThen) await say('n', l); S.trust ||= {}; S.trust[key] = trustOf(key) + 1; play('trust', { vol: 0.7 }); toast(T(`你圆过去了。${CAST[key].name} 的好感 +1 ♥`, `You talked your way out of it. ${CAST[key].name}'s trust +1 ♥`)); }
  else { for (const l of probe.badThen) await say('n', l); susShift(1); susToast(1); }
  save(); refreshHud();
}
// ...and they do not wait for you to come to them: at set times in the chapter, one of them walks up
hooks._end = (prof, c1, c2) => { if (prof) S.prof = prof; evaluate(c1, c2); }; // for testing
hooks._vote = (prof) => { if (prof) S.prof = prof; const { ov, close } = overlay('', true); const c = el('div', 'st-card st-acc'); ov.append(c); voteBoard(c, close); }; // for testing
hooks._ambush = (k) => ambush(k || pendingProbes()[0] || Object.keys(COV()?.probes || {})[0]); // for testing
const pendingProbes = () => (covering() ? Object.keys(COV().probes).filter((k) => k !== self() && !S.flags[`probe:${k}`]) : []);
async function ambush(key) {
  if (VN.busy) return;
  vnOpen(key);
  await say('x', T(`${CAST[key].role}${CAST[key].name}快步朝你走了过来，压低了声音。`, `${CAST[key].name}, the ${CAST[key].role.toLowerCase()}, walks straight up to you and lowers their voice.`));
  await runProbe(key);
  spend(4); vnClose(); afterProgress();
}
// every couple of seconds: warn before a deadline, give up evidence whose time has run out,
// and send someone over to question you
function coverTick() {
  if (!covering() || open.size || VN.busy) return;
  const c = COV();
  for (const id of Object.keys(c.evidence)) {
    if (activeCh(id) !== S.ch || tampered(id)) continue;
    const left = deadline(id) - S.clock, where = placeOf(id), at = clockParts(deadline(id)).hm;
    if (lost(id) && !S.flags[`lost:${id}`]) {
      S.flags[`lost:${id}`] = 1; save(); refreshHud(); play('wrong', { vol: 0.6 });
      toast(T(`⏰ 来不及了——「${CLUES[id].name}」已经被别人发现，再也没法动手脚了。`, `⏰ Too late — someone else has found "${CLUES[id].name}". You can no longer tamper with it.`));
      return;
    }
    if (left > 0 && left <= 10 && !S.flags[`warn:${id}`]) {
      S.flags[`warn:${id}`] = 1;
      toast(T(`⏰ 还剩 ${Math.ceil(left)} 分钟：${at} 前去${where}处理「${CLUES[id].name}」`, `⏰ ${Math.ceil(left)} minutes left: deal with "${CLUES[id].name}" (${where}) before ${at}`));
      return;
    }
  }
  const p = pendingProbes(), done = Object.keys(c.probes).length - p.length;
  if (p.length && api.inRoom() && S.clock >= chapterClock(S.ch) + 25 + 40 * done && !S.flags[`amb:${S.ch}:${done}`]) { S.flags[`amb:${S.ch}:${done}`] = 1; ambush(p[0]); }
}
const placeOf = (id) => (WHERE[id] || ROOM_NAME[CLUES[id].room]).split('——')[0].split(' — ')[0];
const lostNote = (id) => `<div class="n lost">⏰ ${T(`来不及了——期限是 ${clockParts(deadline(id)).hm}，已经有人看过它了，没法再动手脚。`, `Too late — the deadline was ${clockParts(deadline(id)).hm}. Someone has already seen it; you can no longer tamper with it.`)}</div>`;

// ---------- chapter briefing ----------
// The goal card opens large in the middle of the screen over a blurred background, telling you what
// this chapter asks of you — and, if you are a killer, what you did, what points at you and by when
// you must deal with it. "Got it" shrinks it into the corner, where it stays as the goal panel
// (click the panel's title to open it again).
function brief() {
  if (!S || !hooks.active || [...open].some((e) => e.classList?.contains('st-brief'))) return;
  const C = CHAPTERS[S.ch];
  let h = `<div class="kick">${C.zone} · ${T('你是', 'You are:')} ${prof().name}</div><h2>${C.title}</h2>
    <div class="sec">${T('本章要做的事', 'This chapter')}</div><ul>${objectives().map((o) => `<li class="${o.d ? 'd' : ''}">${o.t}</li>`).join('')}</ul>`;
  if (covering()) {
    const c = COV(), v = suspicion();
    h += `<div class="sec red">${T('🩸 你做过的事', '🩸 What you did')}</div><p>${DID[S.prof] || ''}</p>`;
    const ev = Object.keys(c.evidence).filter((id) => activeCh(id) <= S.ch);
    const wit = Object.keys(c.witnesses).filter((k) => !swayed(k));
    if (ev.length || wit.length) {
      h += `<div class="sec red">${T('⚠ 对你不利的地方（每处嫌疑 +1）', '⚠ What points at you (each one: suspicion +1)')}</div><ul class="risk">`;
      for (const id of ev) h += tampered(id) ? `<li class="d">${CLUES[id].name} · ${T('已处理', 'dealt with')}</li>`
        : lost(id) ? `<li class="x">${CLUES[id].name} · ${T('来不及了，已被别人发现', 'too late — someone else has found it')}</li>`
        : `<li><b>⏰ ${clockParts(deadline(id)).hm} ${T('前', 'before')}</b> · ${placeOf(id)}${T('：', ': ')}${CLUES[id].name}<br><small>✋ ${c.evidence[id].act}</small></li>`;
      for (const k of wit) h += `<li><b>🗣 ${who(k)}</b><br><small>${c.witnesses[k].why}${T('——去找他/她谈谈，把话圆过去。', ' — go and talk them round.')}</small></li>`;
      h += '</ul>';
    }
    const sr = SRX();
    if (sr && S.ch >= sr.ch) {
      const found = searchFound().map((id) => searchItem(id)?.n).filter(Boolean);
      h += `<div class="sec red">${T('🧺 搜查房间', '🧺 The cabin search')}</div><p>${!searched()
        ? `${sr.who}<br><b>⏰ ${sr.at[1]} ${T('前', 'before')}</b>${T(`回到「${SUITES[sr.suite].name}」，在书桌前按 E。3 分钟内把 ${sr.items.length} 件证物扔出舷窗，再把房间收拾好。没扔掉的每件嫌疑 +1。`, ` — go to ${SUITES[sr.suite].name} and press E at the desk. In 3 minutes, throw the ${sr.items.length} pieces of evidence out of the porthole and tidy up. Each one left: suspicion +1.`)}`
        : found.length ? T(`搜查的人找到了：${found.join('、')}（嫌疑 +${found.length}）`, `The searchers found: ${found.join(', ')} (suspicion +${found.length})`) : T('搜查前，证物都已经沉进了海里。', 'Before the search, every piece of evidence went into the sea.')}</p>`;
    }
    const p = pendingProbes();
    if (p.length) h += `<div class="sec red">${T('👀 有人会主动来问你', '👀 People will come to question you')}</div><p>${T(`${p.map((k) => CAST[k].name).join('、')} 对你起了疑心，会主动来找你问话。挑一个巧妙的回答就能圆过去；答错了，嫌疑 +1。`, `${p.map((k) => CAST[k].name).join(', ')} have their doubts and will come to question you. A clever answer gets you out of it; a wrong one adds 1 suspicion.`)}</p>`;
    const al = allies();
    h += `<div class="sec gold">${T('💛 好感能救你', '💛 Friends can save you')}</div><p>${T(`好感达到 ${ALLY}♥ 的人，会在终章表决时站出来替你说话：免除一票，嫌疑 −1（最多 ${MAX_ALLIES} 人）。巧妙地回答盘问、说服证人，都能让对方的好感 +1。`, `Anyone whose trust reaches ${ALLY}♥ will speak up for you at the final vote: one vote cancelled and suspicion −1 (at most ${MAX_ALLIES} people). Answering questions cleverly and talking a witness round each win +1 trust.`)}<br>${al.length ? T(`现在站在你这边的：${al.map((k) => CAST[k].name).join('、')}`, `On your side now: ${al.map((k) => CAST[k].name).join(', ')}`) : T('现在还没有人站在你这边。', 'No one is on your side yet.')}</p>`;
    h += `<div class="sus">${T('现在的嫌疑', 'Suspicion now')} <b>${v}</b> · ${T(`到 ${EXPOSED} 就会在终章被当众识破`, `at ${EXPOSED} you will be exposed at the showdown`)}</div>`;
  }
  const o = el('div', 'st-brief');
  o.innerHTML = `<div class="bk"></div><div class="bc">${h}<button class="st-b go ok">${T('我明白了', 'Got it')}</button></div>`;
  document.body.append(o); open.add(o);
  setTimeout(() => o.classList.add('on'), 40);
  const rk = `${S.prof}:${S.ch}`;
  if (!coverRead.has(rk)) { coverRead.add(rk); const cl = coverLines(); if (cl.length) setTimeout(() => readAloud(cl), 500); }
  const close = () => {
    o._close = null;
    stopNarrate();
    if (narratePref() == null) setTimeout(askNarrate, 1600);   // the first time: 以后都由我来念吗？
    else setTimeout(exploreTip, 1600);
    refreshHud();
    const card = o.querySelector('.bc'), a = card.getBoundingClientRect(), b = (UI.clock.querySelector('.chp') || UI.clock).getBoundingClientRect();
    const sc = Math.max(0.15, b.width / a.width);                        // fly into the goal panel in the corner
    card.style.transformOrigin = '0 0';
    card.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${sc})`;
    card.style.opacity = '0.2'; o.classList.remove('on');
    setTimeout(() => { o.remove(); open.delete(o); UI.clock.classList.add('pop'); setTimeout(() => UI.clock.classList.remove('pop'), 500); afterProgress(); }, 520);
    play('click', { vol: 0.6 });
  };
  o._close = close;
  o.querySelector('.ok').onclick = close;
}

// Every goal of the chapter met (optional ones too) → the next chapter starts by itself.
// If only an optional goal is left (a cover-up you may still want to do), the button stays.
const allDone = () => S.ch < 7 && objectives().every((x) => x.d);
let autoNext = 0;
function afterProgress() {
  refreshHud();
  if (!chapterDone()) return;
  if (!allDone()) { toast(T('必做目标已完成 —— 可选目标做完会自动进入下一章，也可以点「进入下一章」', 'Required goals done — finish the optional one to move on automatically, or click "Next chapter"')); return; }
  if (autoNext) return;
  const ch = S.ch;
  toast(T('✔ 本章目标全部完成，即将进入下一章……', '✔ Chapter complete — moving on…'));
  const tryGo = () => {
    if (!S || S.ch !== ch || !chapterDone()) { autoNext = 0; return; }
    if (open.size || VN.busy || RP.on) { autoNext = setTimeout(tryGo, 500); return; } // wait until panels and talks are closed
    autoNext = 0; nextChapter();
  };
  autoNext = setTimeout(tryGo, 1600);
}

function nextChapter() {
  if (!chapterDone()) return;
  S.ch += 1; S.hints = (S.hints ?? S.ch - 2) + 1; save();
  play('bell', { vol: 0.7 });
  if (S.quick && (S.ch === 2 || S.ch === 5)) quickSkip(S.ch);
  else playChapter(S.ch);
  toast(T('💡 完成一章，获得 1 次提示', '💡 Chapter finished — you earned 1 hint'));
}

function playChapter(n) {
  const C = CHAPTERS[n];
  S.clock = chapterClock(n); drawClock();
  if (C.blackout) setTimeout(() => synth('powerCut'), 400); // the lights go out
  if (n === 6) setTimeout(() => synth('kraken'), 1200);
  if (n === 2 || n === 7) setTimeout(() => synth('horn'), 600);
  const cp = clockParts();
  setTimeout(() => readAloud(storyLines(n)), 700);   // 小珍珠 reads the opening (always the first time)
  card({ kicker: `${C.zone} · ${T(`航行第 ${cp.day} 天`, `Voyage day ${cp.day}`)} ${dateTxt(cp)} ${cp.hm}`, title: C.title, body: C.story, note: `${T('目标：', 'Goal: ')}${C.goal}`, cls: C.blackout ? 'blackout' : '', button: T('开始调查', 'Start investigating') }, () => {
    stopNarrate();
    api.setShipX(C.shipX);
    api.setWeather(C.weather);
    if (n === 2 && S.prof === 'captain' && !have('legend')) S.clues.push('legend');
    for (const [c, ids] of Object.entries(AUTO_CLUES[S.prof] || {})) if (+c <= n) for (const id of ids) if (!have(id)) S.clues.push(id);
    save();
    const reveal = (S.prof === 'captain' ? n === 6 : n === 5);
    const go = () => { refreshHud(); api.goRoom(C.room, true); setTimeout(brief, 900); };
    if (reveal) revealFlow(go);
    else go();
  });
}

// Quick run: chapter two, and chapters five and six, are told in a card instead of played.
// Their clues go straight into the notebook; after five and six comes the memory awakening.
const QUICK_SKIP = {
  2: { to: 3, chs: [2], clues: ['harp', 'legend'] },
  5: { to: 7, chs: [5, 6], clues: [...CH5_CLUES, 'bottle'] },
};
function quickSkip(n) {
  const q = QUICK_SKIP[n];
  for (const id of q.clues) if (CLUES[id] && !have(id)) S.clues.push(id);
  if (n === 5) S.flags.warned = true;
  S.ch = q.to; save();
  const body = q.chs.length > 1 ? q.chs.flatMap((c) => [`<b>${CHAPTERS[c].title}</b>`, ...CHAPTERS[c].story]) : CHAPTERS[n].story;
  card({ kicker: T('⚡ 快速体验 · 之后发生的事', '⚡ Quick play · What happened next'), title: q.chs.length > 1 ? T('风暴、第二具尸体，和海怪', 'A storm, a second body, and the kraken') : CHAPTERS[n].title,
    body: [...body, T(`<small>完整版里，这${q.chs.length > 1 ? '两章' : '一章'}由你亲手调查。相关线索已经记进你的线索本。</small>`, `<small>In the full game you investigate ${q.chs.length > 1 ? 'these chapters' : 'this chapter'} yourself. The clues are already in your notebook.</small>`)],
    button: T('继续', 'Continue') }, () => (n === 5 ? revealFlow(() => playChapter(q.to)) : playChapter(q.to)));
}
// After a case ends: back to the title (a quick run first shows what the full game holds).
function endCase() {
  const quick = !!S?.quick;
  localStorage.removeItem(keyOf(S)); S = null; hooks.active = false; refreshHud();
  if (quick) quickOutro(); else showTitle();
}
// A quick run never tells you whether you were right: no ending film, no ending card, no case
// summary (all of them give the truth away). The answer is kept for the full game.
function quickVerdict(picks) {
  play('gavel', { vol: 0.8 });
  card({ kicker: T('⚡ 快速体验 · 指认', '⚡ Quick play · Your accusation'), title: T('你的答案，先封存起来', 'Your answer is sealed — for now'),
    body: [T(`你指认了${picks.map(endName).join('、') || '——'}。`, `You named ${picks.map(endName).join(', ') || 'no one'}.`),
      T('冰川上一片安静。没有人点头，也没有人反驳。', 'The ice falls silent. No one nods, and no one argues.'),
      T('你说对了吗？凶手到底是谁、为什么动手——这艘船不会在这里告诉你。', 'Were you right? Who really did it, and why — the ship won\'t tell you here.')],
    button: T('继续', 'Continue') }, endCase);
}
function quickOutro() {
  card({ kicker: T('⚡ 快速体验结束', '⚡ End of quick play'), title: T('你只看到了游客眼里的真相', 'You only saw the truth through a passenger\'s eyes'),
    body: [T('这艘船上的每个人都有自己的秘密。换一个身份登船，同一个夜晚会变成完全不同的故事——', 'Everyone on this ship has a secret. Board as someone else and the same night becomes a completely different story —'),
      T('· <b>8 个可抽取的身份</b>：调酒师、船长、乐手……有人是凶手，有人是共犯，而他们一开始都不知道', '· <b>8 roles to draw</b>: the bartender, the captain, the musician… some are killers, some accomplices, and none of them knows it at first'),
      T('· <b>当你就是凶手</b>：篡改证据、说服证人、在冰川上的全船投票里活下来', '· <b>When the killer is you</b>: doctor the evidence, talk witnesses round, survive the vote on the ice'),
      T('· <b>第二桩命案</b>、风暴夜的大剧院、海怪巢穴里的漂流瓶', '· <b>A second murder</b>, the theatre on the night of the storm, the message bottle from the kraken\'s lair'),
      T('· <b>10 个船上小游戏</b>、3D 记忆回放、潜行回忆', '· <b>10 shipboard mini-games</b>, 3D memory replays, Sneak · That Night')],
    button: T('回到标题，抽一个新身份', 'Back to the title — draw a new role') }, showTitle);
}

// The memory awakening: the mermaid's song (a short comic), the hidden-role card with why and how,
// then back to that night (memory replay; Ella opens the safe again). Played at the reveal chapter
// and again whenever the player presses 「再次回忆」.
function revealFlow(after) {
  // a culprit also reads why they did it and how the night went (their own part highlighted)
  const cr = CRIME[S.prof];
  const crime = cr ? [`<b class="rv-h">${T('动机', 'Why')}</b>${persp(cr.motive)}`,
    `<b class="rv-h">${T('作案经过', 'How it went')}</b><span class="rv-tl">${cr.steps.map(([t, x, mine]) => `<span class="${mine ? 'me' : ''}"><i>${t}</i>${persp(x)}</span>`).join('')}</span>`] : [];
  const rp = !!replayScenes(S.prof);
  // first the mermaid's song lets go of your memories (a short illustrated comic), then the card
  playComic('siren', { card: { art: CARD_ART[S.prof] || 'tourist', name: prof().name, line: prof().reveal[0] } }).then(() => card({ kicker: T('记忆苏醒', 'Memories awaken'), title: T(`你的里身份：${prof().roleName}`, `Your hidden role: ${prof().roleName}`), body: [...prof().reveal, ...crime], cls: 'reveal rv', button: rp || S.prof === 'wine' ? T('🎞 回到那一晚', '🎞 Back to that night') : T('继续', 'Continue') }, rp ? () => runReplay(after) : S.prof === 'wine' ? () => openSafe({ story: { onEnd: after } }) : after));
}
const canRelive = () => S && (covering() || (S.prof === 'wine' && S.ch >= 5));
function relive() {
  if (!canRelive()) return;
  const back = api.roomId?.() || CHAPTERS[S.ch].room;
  revealFlow(() => { refreshHud(); api.goRoom(back, true); });
}

// ---------- your own case goes to a vote of everyone on board ----------
// Played as one of the five (case one) or as the captain (case two; every other role still names
// case two's killer the ordinary way). The one with the most votes is taken away: make sure it is
// none of your case's killers — for the five, none of the five (you included); for the captain, not you.
// Case one: Each passenger votes for whoever the evidence points at
// hardest (if it is strong enough), otherwise for their own grudge; each partner, panicking, has their
// own scapegoat in mind. You may have a quiet word with a few people first.
const ZHE = 'npc_bartender', IAN = 'npc_piper', CARLOS = 'npc_mariachi', PRIYA = 'npc_saree', HAMID = 'npc_elder';
const FIVE = [ZHE, PRIYA, CARLOS, IAN, HAMID];
const EVID = { ledger: [ZHE], ticket: [ZHE], string: [ZHE], ama: [ZHE], photo: [ZHE, HAMID], score: [IAN], clock: [IAN], keycard: [PRIYA], petals: [PRIYA], memorial: FIVE, bottle: FIVE };
const HERRING = { npc_chef: ['letter'], npc_wine: ['pearl'] };   // what makes an innocent look guilty
const PANIC = { [ZHE]: 'npc_chef', [IAN]: 'npc_chef', [CARLOS]: 'npc_captain', [PRIYA]: 'npc_wine', [HAMID]: 'npc_wine' }; // each partner's own scapegoat
const GRUDGE = { npc_wine: 'npc_chef', npc_chef: 'npc_wine', npc_captain: 'npc_chef' };
// Everyone outside the five makes up their mind from how suspicious you all look (your suspicion,
// the HUD meter): once it reaches their DOUBT level they vote for whoever the evidence points at
// hardest; below it they vote for their own suspect. Some are quick to believe, some need a lot.
const DOUBT = { npc_captain: 2, pax_5: 2, npc_chef: 3, pax_1: 3, npc_wine: 4, pax_2: 4, pax_4: 5 };
const PAX_SUSPECT = { pax_1: 'npc_chef', pax_2: 'npc_wine', pax_4: 'npc_wine', pax_5: 'npc_captain' };
// The children do not vote, but what they saw weighs on the grown-ups: each word adds to the
// evidence against that person.
const KID_WORD = {
  [ZHE]: [['npc_qipao', T('小满说，那个穿睡袍的叔叔差点撞到她。', 'Xiaoman says the man in the dressing gown nearly knocked her over.')]],
  [IAN]: [['npc_kimono', T('樱说，伊恩开演前一直盯着那座大钟看。', 'Sakura says Ian kept staring at the big clock before the show.')]],
};
const PANIC_AT = EXPOSED + 1;   // suspicion this high and a partner with no trust in you stops listening
const WHISPERS = 2;        // quiet words before the vote
const kidWords = (k) => KID_WORD[k] || [];
const pointsAt = (k) => Object.entries(EVID).filter(([id, who]) => who.includes(k) && !tampered(id)).map(([id]) => id);
const weight = (k) => pointsAt(k).length + kidWords(k).length + (HERRING[k]?.length || 0);
const cName = (k) => (k === self() ? T('你', 'you') : vName(k));
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);   // 'you' starting a sentence or a label
const panicking = (k) => partner(k) && suspicion() >= PANIC_AT && trustOf(k) < 1;
const PANIC_WHY = {
  npc_chef: T('马可有那封解雇信——他最有理由恨维克多。', 'Marco had that dismissal letter — he had every reason to hate Victor.'),
  npc_wine: T('艾拉偷了珍珠，保险箱的密码也只有她知道。', 'Ella stole the pearl, and she alone knew the safe code.'),
  npc_captain: T('断电的时候，船长说他在驾驶台——谁能证明？', 'The captain says he was on the bridge in the blackout — who can prove it?'),
};
// case two (you are the captain): the passengers vote for you once enough still points at you
// (evidence not dealt with, witnesses not talked round, clumsy answers); otherwise for their own suspect
const CASE2_SUSPECT = { npc_wine: 'npc_chef', npc_chef: 'npc_piper', npc_piper: 'npc_chef', [ZHE]: 'npc_chef', [CARLOS]: 'npc_chef', [PRIYA]: 'npc_piper', [HAMID]: 'npc_piper', pax_1: 'npc_chef', pax_2: 'npc_piper', pax_4: 'npc_chef', pax_5: 'npc_piper' };
const CASE2_WHY = {
  npc_chef: T('马可是最后一个见到亚瑟的人——那杯热可可是他亲手送上去的。', 'Marco was the last to see Arthur alive — he took that hot chocolate up himself.'),
  npc_piper: T('伊恩说他是「第一个发现」的人。可谁知道，是不是他自己推下去的？', 'Ian says he "found" him first. But who\'s to say he didn\'t push him?'),
};
const against2 = () => [...traces(), ...Array(S.flags.susTalk || 0).fill(T('笨拙的回答', 'a clumsy answer'))];
const voteCase = () => OWN_CASE[S.prof];          // 1 = the five's vote, 2 = the captain's
const mustNot = (k) => (voteCase() === 1 ? FIVE.includes(k) : k === self());   // taking this person exposes you
const partner = (k) => voteCase() === 1 && FIVE.includes(k) && k !== self();
// case two, vote by vote: each voter turns on you once your suspicion reaches their DOUBT2 level
const DOUBT2 = { [ZHE]: 2, pax_5: 2, npc_chef: 3, [PRIYA]: 3, pax_1: 3, npc_wine: 4, [HAMID]: 4, npc_piper: 5, [CARLOS]: 5, pax_2: 5, pax_4: 5 };
const KID_WORD2 = T('娜菲说，起风那会儿，她看到船长叔叔一个人往包厢那边走。', 'Nafi says that when the wind got up, she saw the captain walking off toward the boxes on his own.');
const voteWeight = (k) => (voteCase() === 1 ? weight(k) : k === self() ? against2().length + 1 : (CASE2_WHY[k] ? 1 : 0));
function leanOf(v, plan) {
  if (plan[v]) return plan[v];
  if (voteCase() === 2) {
    const ev = against2();
    if (suspicion() >= (DOUBT2[v] ?? EXPOSED)) return { to: self(), why: T(`矛头指向你：${ev.join('、') || '——'}。`, `It all points at you: ${ev.join(', ') || '—'}.`) + ` <i class="kid">${KID_WORD2}</i>` };
    return { to: CASE2_SUSPECT[v], why: T('还没到怀疑船长的地步。', 'Not ready to suspect the captain yet.') + ' ' + CASE2_WHY[CASE2_SUSPECT[v]] };
  }
  if (FIVE.includes(v)) return { to: PANIC[v], why: PANIC_WHY[PANIC[v]] };
  const own = GRUDGE[v] || PAX_SUSPECT[v];
  if (suspicion() >= (DOUBT[v] ?? 3)) {
    const top = FIVE.map((k) => [k, pointsAt(k), kidWords(k)]).sort((a, b) => (b[1].length + b[2].length) - (a[1].length + a[2].length))[0];
    if (top && top[1].length + top[2].length > 0) return { to: top[0], why: T(`证据指向${cName(top[0])}：${top[1].map((id) => CLUES[id].name).join('、') || '——'}。`, `The evidence points at ${cName(top[0])}: ${top[1].map((id) => CLUES[id].name).join(', ') || '—'}.`) + (top[2].length ? ` <i class="kid">${top[2].map((w) => w[1]).join(' ')}</i>` : '') };
  }
  return { to: own, why: T('证据还说服不了我。', 'The evidence doesn\'t convince me yet.') + ' ' + (PANIC_WHY[own] || '') };
}
function voteBoard(c, done, back) {
  const n = voteCase(), voters = VOTERS(), plan = {};
  const head = `<div class="k">${T('终章 · 冰川对质', 'Finale · Showdown on the Ice')} · ${T(`第 ${n} 案 / 共 2 案`, `Case ${n} of 2`)}</div>
      <h2>${n === 1 ? T('案件一：冰川上的表决', 'Case one: the vote on the ice') : T('案件二：谁杀了亚瑟？冰川上的表决', 'Case two: who killed Arthur? The vote on the ice')}</h2>`;
  let mine = null, left = WHISPERS;
  const cands = [...voters, self()];
  const pt = (k) => `<img src="${PAX[k] ? `assets/minigame/waiter/${k}` : `assets/portraits/${k}`}.png" alt="">`;
  const draw = () => {
    c.innerHTML = `${head}
      <p class="hint">${n === 1 ? T('所有人投票，<b>票数最多的人会被带走</b>。你知道真相：别让你的四个同伴、也别让你自己成为票数最多的那个。', 'Everyone votes, and <b>whoever gets the most votes is taken away</b>. You know the truth: don\'t let any of your four partners — or yourself — come out on top.')
        : T(`所有人投票，<b>票数最多的人会被带走</b>。亚瑟是你推下去的：别让票数最多的人是你。你的嫌疑现在是 <b>${suspicion()}</b>：每个人心里都有一条线，嫌疑越高，越多人会改投你；孩子们看到的事也算进证据里。`, `Everyone votes, and <b>whoever gets the most votes is taken away</b>. You pushed Arthur: don\'t come out on top. Your suspicion is <b>${suspicion()}</b>: each of them has their own limit, and the higher it is, the more of them turn to you. What the children saw counts as evidence too.`)}
        ${n === 1 ? T(`其他人会看你们有多可疑：你的嫌疑现在是 <b>${suspicion()}</b>，嫌疑越高，越多人会照证据投给你的同伴；孩子们看到的事也算进证据里。<br>投票前，你还能私下和 <b>${left}</b> 个人说句话：同伴会听你的，但嫌疑到 ${PANIC_AT} 时，跟你不熟的同伴会慌得不肯听；别的人，要好感 ${ALLY}♥ 以上才肯听。`, `Everyone else weighs how suspicious you all look: your suspicion is <b>${suspicion()}</b>, and the higher it is, the more of them follow the evidence to one of your partners. What the children saw counts as evidence too.<br>Before the vote you can have a quiet word with <b>${left}</b> more people: a partner listens, but at suspicion ${PANIC_AT} a partner who doesn't trust you panics and won't; anyone else only with ${ALLY}♥ trust or more.`)
        : T(`投票前，你还能私下和 <b>${left}</b> 个人说句话：要好感 ${ALLY}♥ 以上才肯听你的。`, `Before the vote you can have a quiet word with <b>${left}</b> more people: only those with ${ALLY}♥ trust or more will listen.`)}</p>
      <div class="sec">${T('① 你投给谁？', '① Who do you vote for?')}</div>
      <div class="st-vcands">${cands.filter((k) => k !== self() && !PAX[k]).map((k) => `<div class="st-vc ${mine === k ? 'sel' : ''}" data-k="${k}">${pt(k)}<b>${vName(k)}</b>${partner(k) ? `<small class="pal">${T('同伴', 'partner')}</small>` : ''}</div>`).join('')}</div>
      <div class="sec">${T('② 其他人现在打算投给谁', '② Who everyone else means to vote for')}</div>
      <div class="st-vls">${voters.map((v) => {
        const l = leanOf(v, plan), pal = partner(v), pax = !!PAX[v], can = mine && left > 0 && l.to !== mine && mine !== v && (pal ? !panicking(v) : trustOf(v) >= ALLY);
        const why = !mine ? T('先选好你要投的人', 'Choose your own vote first') : left <= 0 ? T('说服的机会用完了', 'No quiet words left') : l.to === mine ? T('已经和你投同一个人', 'Already voting with you') : mine === v ? '' : pal && panicking(v) ? T(`嫌疑太高（${suspicion()}），${he(v)}慌了，不肯听你的`, `Suspicion is too high (${suspicion()}): ${he(v, 'he')} has panicked and won't listen`) : pax ? T('你和这位乘客不熟，说不上话', 'You barely know this passenger') : !pal && trustOf(v) < ALLY ? T(`好感不足（${trustOf(v)}/${ALLY}♥），不会听你的`, `Not enough trust (${trustOf(v)}/${ALLY}♥)`) : '';
        return `<div class="st-vl ${pal ? 'pal' : ''} ${plan[v] ? 'moved' : ''}">${pt(v)}<div class="tx"><b>${vName(v)}${pal ? ` <small class="pal">${T('同伴', 'partner')}</small>` : pax ? ` <small class="paxt">${T('乘客', 'passenger')}</small>` : ` <small class="hearts">${'♥'.repeat(Math.min(trustOf(v), 5)) || '♡'}</small>`}</b>
          <span class="to">→ ${T('投给', 'votes for')} <b class="${mustNot(l.to) ? 'bad' : ''}">${cName(l.to)}</b></span><small>${l.why}</small></div>
          ${mine && mine !== v ? `<button class="st-b ${can ? '' : 'off'}" data-w="${v}" ${can ? '' : 'disabled'} title="${why}">${T(`🤫 劝他投${vName(mine)}`, `🤫 Ask for ${vName(mine)}`)}</button>` : ''}</div>`;
      }).join('')}</div>
      <div class="row"></div>`;
    c.querySelectorAll('.st-vc').forEach((x) => { x.dataset.sfx = '1'; x.onclick = () => { play('select', { vol: 0.7 }); mine = mine === x.dataset.k ? null : x.dataset.k; draw(); }; });
    c.querySelectorAll('[data-w]').forEach((b) => { b.dataset.sfx = '1'; b.onclick = () => {
      const v = b.dataset.w; left -= 1; play('trust', { vol: 0.6 });
      plan[v] = { to: mine, why: partner(v) ? T(`你低声交代过：「投${vName(mine)}。」${he(v)}点了点头。`, `You told ${he(v, 'him')} quietly: "Vote ${vName(mine)}." ${he(v, 'He')} nodded.`) : T(`你私下跟他说了几句，他决定相信你。`, 'You had a quiet word, and they decided to trust you.') };
      draw();
    }; });
    const row = c.querySelector('.row');
    const btn = (t, f, cls = '') => { const b = el('button', 'st-b ' + cls, t); b.onclick = f; row.append(b); };
    btn(T('📖 翻看线索本', '📖 Open notebook'), () => notebook(n === 1 ? 'test' : 'clues'));
    if (back) btn(T('← 回到案件一', '← Back to case one'), back);
    btn(T('开始投票', 'Start the vote'), () => { if (!mine) { toast(T('先选好你要投的人', 'Choose who you vote for first')); return; } reveal(); }, 'go');
  };
  // the votes, one at a time, with a running tally; the most votes is taken away
  const reveal = () => {
    const ballots = [[self(), mine], ...voters.map((v) => [v, leanOf(v, plan).to])];
    const tally = {}; for (const [, to] of ballots) tally[to] = (tally[to] || 0) + 1;
    const max = Math.max(...Object.values(tally)), top = Object.keys(tally).filter((k) => tally[k] === max);
    const taken = top.sort((a, b) => voteWeight(b) - voteWeight(a))[0];   // a tie: the one with more against them goes
    const tie = top.length > 1;
    const shown = Object.keys(tally).sort((a, b) => tally[b] - tally[a]);
    c.innerHTML = `${head}
      <div class="st-vrev"><div class="bal">${ballots.map(([v, to]) => `<div class="bl">${pt(v)}<span>${v === self() ? T('你', 'You') : vName(v)}</span><i>→</i>${pt(to)}<b class="${mustNot(to) ? 'bad' : ''}">${cap(cName(to))}</b></div>`).join('')}</div>
      <div class="bars">${shown.map((k) => `<div class="br" data-k="${k}">${pt(k)}<span>${cap(cName(k))}</span><div class="bar"><div class="fill ${mustNot(k) ? 'bad' : ''}"></div></div><b>0</b></div>`).join('')}</div></div>
      <div class="st-vres"></div><div class="row"></div>`;
    const bls = [...c.querySelectorAll('.bl')], count = {};
    bls.forEach((b, i) => setTimeout(() => {
      b.classList.add('in'); play('pin', { vol: 0.55 });
      const to = ballots[i][1]; count[to] = (count[to] || 0) + 1;
      const br = c.querySelector(`.br[data-k="${to}"]`); br.querySelector('b').textContent = count[to]; br.querySelector('.fill').style.width = `${(count[to] / ballots.length) * 100}%`;
    }, 500 + i * 650));
    setTimeout(() => {
      const bad = mustNot(taken), res = c.querySelector('.st-vres');
      c.querySelector(`.br[data-k="${taken}"]`).classList.add('taken');
      res.className = `st-vres in ${bad ? 'bad' : 'ok'}`;
      res.innerHTML = `${tie ? T(`平票（各 ${max} 票）——证据更多的那个人被带走了。<br>`, `A tie (${max} each) — the one with more evidence against them is taken.<br>`) : ''}${T(`<b>${cName(taken)}</b> 被带走了。`, `<b>${cap(cName(taken))}</b> ${taken === self() ? 'are' : 'is'} taken away.`)} ${
        taken === self() ? T('票数最多的是你自己。', 'The most votes were for you.') : bad ? T(`那是你的同伴。${he(taken)}被带走时回头看了你一眼。`, `That was your partner. As ${he(taken)} was led away, ${he(taken)} looked back at you.`) : n === 1 ? T('那不是你们五个人中的任何一个。', 'Not one of the five.') : T('没有人再看你一眼。', 'No one so much as glances at you.')}`;
      play(bad ? 'wrong' : 'gavel', { vol: 0.9 });
      const b = el('button', 'st-b go', n === 1 ? T('下一步：案件二 →', 'Next: case two →') : T('揭晓结局', 'See the ending')); b.onclick = () => done(taken); c.querySelector('.row').append(b);
    }, 700 + ballots.length * 650);
  };
  draw();
}

// What became of each case, told on the ending card and as a text panel in the ending film.
// The truth: case one was the five's plan with Zhe at its head; case two, the captain pushed Arthur.
const endName = (k) => (k === INTRUDER ? T('「潜入者」', '"an intruder"') : k === 'accident' ? T('「失足坠落」', '"a fall"') : CAST[k]?.name || k);
const C2_TRUTH = {
  right: T('案件二：爱德华在录音机前认了——二十年前那份伪证是他作的；风暴夜，亚瑟拿着手稿找到包厢，是他在栏杆边推了那一把。',
    'Case two: Edward confessed into the tape recorder — the false testimony twenty years ago was his, and on the night of the storm, when Arthur came to the box with his manuscript, it was Edward who pushed him over the rail.'),
  rightShort: T('船长认了：风暴夜包厢边的那一推，是他。', 'The captain confessed: the push at the box on the night of the storm was his.'),
  wrong: (k) => T(`案件二：你指认了${endName(k)}。可真正把亚瑟推下包厢的，是船长爱德华——他站在人群里，整了整帽檐。`,
    `Case two: you named ${endName(k)}. But the one who pushed Arthur from the box was Captain Edward — standing in the crowd, he straightened the brim of his cap.`),
  wrongShort: (k) => T(`你指认了${endName(k)}。真正推下亚瑟的船长，整了整帽檐。`, `You named ${endName(k)}. The captain, who really pushed Arthur, straightened his cap.`),
};
const C1_WRONG = (picks) => T(`案件一：你指认了${picks.map(endName).join('、') || '——'}。可船东之死，是阿哲定下的计划、五个人一起动的手。`,
  `Case one: you named ${picks.map(endName).join(', ') || 'no one'}. But the owner's death was Zhe's plan, carried out by all five.`);
function caseTwoEnding(own, kind, case1, case2, c1ok) {
  if (own === 2) {   // you are the captain: case two was settled by the vote on the ice
    if (case2 === self()) return { card: T('案件二：纽扣、撕掉的那一页、湿透的手稿，一件件摆在你面前。亚瑟那一推，再也藏不住了。', 'Case two: the button, the torn-out page, the sodden manuscript, laid out before you one by one. The push that killed Arthur could not be hidden any longer.'),
      short: T('票数最多的是你。亚瑟那一推，再也藏不住了。', 'The most votes were for you. The push that killed Arthur could not be hidden any longer.') };
    return { card: kind === 'fail' ? T(`案件二：票数最多的是${endName(case2)}，没有人看向你。`, `Case two: the most votes went to ${endName(case2)}, and no one looked at you.`) : '',
      short: T(`票数最多的是${endName(case2)}。被带走的不是你，真相还沉在海底。`, `The most votes went to ${endName(case2)}. It was not you they took; the truth stays at the bottom of the sea.`) };
  }
  const right = case2 === 'npc_captain';
  return { card: right ? C2_TRUTH.right : C2_TRUTH.wrong(case2), short: right ? C2_TRUTH.rightShort : C2_TRUTH.wrongShort(case2) };
}
const caseTwoPanel = (c) => (c.short ? [{ id: 'case2', note: true, kicker: T('案件二 · 亚瑟之死', "CASE TWO · ARTHUR'S DEATH"), text: c.short }] : []);

function evaluate(case1, case2) {
  S.accused = { c1: [...case1], c2: case2 };
  if (S.quick) { quickVerdict(case1); return; }
  const set = new Set(case1);
  const c1ok = set.size === 1 && set.has(MASTERMIND);   // case one: the mastermind, alone
  const own = OWN_CASE[S.prof];
  if (own) {
    // a killer wins by naming the other case right and keeping their own case buried
    const otherOk = own === 1 ? case2 === 'npc_captain' : c1ok;
    const buried = own === 1 ? !case1.some((k) => CONSPIRATORS.includes(k)) : case2 !== 'npc_captain';
    const left = traces(), sus = suspicion();
    const kind = !otherOk ? 'fail' : !buried ? 'exposed' : 'hidden';
    const taken = own === 1 ? case1[0] : case2;   // your own case was settled by the vote on the ice
    S.ending = kind; save();
    const c2 = caseTwoEnding(own, kind, case1, case2, c1ok);
    const body = kind === 'fail' ? [ENDINGS.fail.text[0], ...(own === 2 && !c1ok ? [C1_WRONG(case1)] : []), ...(c2.card ? [c2.card] : []), ...ENDINGS.fail.text.slice(1), EPILOGUE[S.prof].fail]
      : kind === 'hidden' ? [own === 1 ? COVER_ENDINGS.hidden.vote(CAST[taken].name) : COVER_ENDINGS.hidden.vote2(CAST[taken].name), COVER_EPILOGUE[S.prof].hidden]
      : [COVER_ENDINGS.exposed.text, !buried ? (taken === self() ? T('冰川上，票数最多的是你自己。', 'On the ice, the most votes were for you.') : taken && own === 1 ? T(`被带走的${CAST[taken].name}，当场把你们五个人都供了出来。`, `${CAST[taken].name}, led away, gave up all five of you on the spot.`) : T('你点出的同伴，当场把你也供了出来。', 'The partner you named gave you up on the spot.')) : T(`你留下的破绽：${left.join('、') || '一个又一个笨拙的回答'}。`, `The traces you left: ${left.join(', ') || 'one clumsy answer after another'}.`), ...(c2.card ? [c2.card] : []), COVER_EPILOGUE[S.prof].exposed];
    if (kind === 'hidden' && own === 1) body.splice(1, 0, c2.card);
    const ck = kind === 'hidden' ? 'hidden' : 'exposed';
    playComic(ck, { extra: caseTwoPanel(c2), card: { art: CARD_ART[S.prof], name: prof().name, line: COVER_EPILOGUE[S.prof][ck], epi: `${ck}_${S.prof}` } }).then(() =>
    card({ kicker: T('结局', 'Ending'), title: kind === 'fail' ? ENDINGS.fail.title : COVER_ENDINGS[kind].title, body, cls: kind === 'hidden' ? 'reveal' : 'blackout', button: T('结案总结', 'Case summary') }, () => caseRoll(kind, kind === 'fail' ? ENDINGS.fail.title : COVER_ENDINGS[kind].title, () => {
      endCase();
    })));
    return;
  }
  const law = c1ok && case2 === 'npc_captain';
  const poirot = set.size === 1 && set.has(INTRUDER) && case2 === 'npc_captain';
  const kind = law ? 'law' : poirot ? 'poirot' : 'fail';
  S.ending = kind; save();
  const E = ENDINGS[kind];
  const c2 = caseTwoEnding(0, kind, case1, case2, c1ok);
  const extra = kind === 'fail' ? [...(c1ok || poirot ? [] : [C1_WRONG([...case1])]), c2.card] : [c2.card];
  // the solved film already shows the captain's confession (sv3); the lost one gets a case-two panel
  playComic(kind === 'fail' ? 'lost' : 'solved', { extra: kind === 'fail' ? caseTwoPanel(c2) : [], card: { art: CARD_ART[S.prof] || 'tourist', name: prof().name, line: EPILOGUE[S.prof][kind], epi: `${kind}_${S.prof}` } }).then(() => card({ kicker: T('结局', 'Ending'), title: E.title, body: kind === 'fail' ? [E.text[0], ...extra, ...E.text.slice(1), EPILOGUE[S.prof][kind]] : [...E.text, ...extra, EPILOGUE[S.prof][kind]], cls: kind === 'fail' ? 'blackout' : 'reveal', button: T('结案总结', 'Case summary') }, () => caseRoll(kind, E.title, () => {
    endCase();
  })));
}

// ---------- UI ----------
const CSS = `
.st-insp{position:fixed;inset:0;z-index:85;pointer-events:none;font-family:"Microsoft YaHei",system-ui,sans-serif;color:#f6ecd8}
.st-insp .hd{position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;gap:14px;align-items:center;padding:8px 10px 8px 18px;border-radius:999px;background:rgba(18,14,30,.85);border:1px solid #e3b552;font-weight:700;font-size:16px;color:#ffd98a;pointer-events:auto;white-space:nowrap}
.st-insp .tamper{display:block;margin-top:10px;pointer-events:auto}
.st-spin{position:relative;width:min(900px,96vw);height:min(400px,58vh);perspective:1100px;overflow:hidden}
.st-spin .row{position:absolute;left:50%;top:54%;width:0;height:0;transform-style:preserve-3d}
.st-spin .ptr{position:absolute;left:50%;top:0;transform:translateX(-50%);width:0;height:0;border-left:16px solid transparent;border-right:16px solid transparent;border-top:24px solid #ffd36a;filter:drop-shadow(0 0 8px rgba(255,211,106,.8));z-index:300}
.st-sc{position:absolute;left:-95px;top:-118px;width:190px;height:236px;perspective:900px;transition:opacity .2s}
.st-sc .in{position:relative;width:100%;height:100%;transition:transform .7s cubic-bezier(.2,.8,.2,1);transform-style:preserve-3d}
.st-sc .fr,.st-sc .bk{position:absolute;inset:0;backface-visibility:hidden;border-radius:6px;overflow:hidden;box-shadow:0 10px 26px rgba(0,0,0,.55)}
.st-sc .fr{background:#f4f1ea;display:flex;flex-direction:column}
.st-sc .hd{display:flex;align-items:center;gap:6px;padding:6px 8px;height:30px}.st-sc .hd img{width:20px;height:20px;border-radius:50%;object-fit:cover;object-position:top}.st-sc .hd b{font-size:12px;color:#222}
.st-sc .ph{flex:1;background:linear-gradient(180deg,#3b2b55,#1a1228);overflow:hidden}.st-sc .ph img{width:100%;height:100%;object-fit:cover;object-position:top}
.st-sc .ft{height:24px;line-height:24px;padding:0 8px;font-size:11px;color:#555}
.st-sc.mid .fr{box-shadow:0 0 0 2px #ffd36a,0 12px 30px rgba(0,0,0,.6)}
.st-sc .bk{transform:rotateY(180deg);background:linear-gradient(180deg,#221a36,#15101f);border:1.5px solid rgba(227,181,82,.8);padding:12px;display:flex;flex-direction:column;text-align:left;color:#f6ecd8;overflow:auto}
.st-sc .bk b{font-size:18px;color:#ffe2a0}.st-sc .bk small{font-size:11px;color:#c8b48a;margin:2px 0 6px}
.st-sc .bk p{margin:0 0 6px;font-size:11.5px;line-height:1.55}.st-sc .bk p.lk{color:#bfae8b;font-size:11px}.st-sc .bk p.n{color:#e3b552;font-size:11px}
.st-sc .bk .st-b{margin-top:auto;font-size:12px}
.st-spin.done{overflow:visible}.st-spin.done .st-sc:not(.won){opacity:.12!important}
.st-sc.won{transition:transform .8s cubic-bezier(.2,.8,.2,1);transform:translateX(0) translateY(-18px) translateZ(120px) scale(1.3)!important;z-index:400!important}
.st-sc.won .in{transform:rotateY(180deg)}
.st-acc{width:min(1000px,95vw)!important}
.st-acc .sec{margin:12px 0 6px;font-weight:700;color:#ffe2a0;font-size:14.5px}.st-acc .hint b{color:#ffd36a}
.st-vcands{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px}
.st-vc{position:relative;cursor:pointer;text-align:center;padding:6px 4px;border-radius:10px;border:1.5px solid rgba(227,181,82,.35);background:#1d1530;transition:transform .15s,border-color .15s}
.st-vc:hover{transform:translateY(-2px);border-color:#ffd36a}.st-vc.sel{border-color:#ff7a5a;box-shadow:0 0 0 2px #ff7a5a,0 0 14px rgba(255,122,90,.45)}
.st-vc img,.st-vl img,.st-vrev img{width:46px;height:46px;border-radius:50%;object-fit:cover;object-position:top;background:#2a2040}
.st-vc b{display:block;font-size:12.5px;color:#ffe2a0}
small.pal{display:inline-block;font-size:10.5px;padding:0 6px;border-radius:999px;background:rgba(255,122,90,.18);color:#ff9f86;border:1px solid rgba(255,122,90,.45)}
.st-vls{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:8px}
.st-vl{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(227,181,82,.25)}
.st-vl.pal{border-color:rgba(255,122,90,.4)}.st-vl.moved{box-shadow:inset 3px 0 0 #9be0a8}
.st-vl .tx{flex:1;min-width:0;font-size:13px;line-height:1.45}.st-vl .tx>b{color:#ffe2a0}.st-vl .hearts{color:#ff6a8a;font-size:11px}.st-vl small.paxt{font-size:10.5px;padding:0 6px;border-radius:999px;background:rgba(140,190,255,.14);color:#a9cdfa;border:1px solid rgba(140,190,255,.35)}.st-vl i.kid{display:block;color:#ffd98a;font-style:normal}.st-vl i.kid::before{content:'🧒 '}
.st-vl .to{display:block}.st-vl .to b{color:#ffd36a}.st-vl .to b.bad,.st-vrev b.bad{color:#ff7a5a}.st-vl .tx>small{display:block;color:#bfae8b;font-size:11.5px}
.st-vl .st-b{flex:none;font-size:12px;padding:4px 10px}.st-vl .st-b.off{opacity:.35;cursor:not-allowed}
.st-vrev{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:8px}
.st-vrev .bal{display:flex;flex-direction:column;gap:5px}
.st-vrev .bl{display:flex;align-items:center;gap:8px;font-size:13.5px;opacity:0;transform:translateX(-12px);transition:all .35s}.st-vrev .bl.in{opacity:1;transform:none}
.st-vrev .bl img{width:30px;height:30px}.st-vrev .bl span{width:112px;flex:0 0 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#efe2c8}.st-vrev .bl i{color:#e3b552;font-style:normal}.st-vrev .bl b{color:#ffd36a}.st-vrev .bl b.bad{color:#ff7a5a}
.st-vrev .bars{display:flex;flex-direction:column;gap:8px}
.st-vrev .br{display:flex;align-items:center;gap:8px;font-size:13.5px;padding:4px 6px;border-radius:8px;transition:background .3s}
.st-vrev .br span{width:56px}.st-vrev .br>b{width:20px;text-align:right;color:#ffe2a0;font-size:16px}
.st-vrev .bar{flex:1;height:12px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}
.st-vrev .fill{height:100%;width:0;background:linear-gradient(90deg,#e3b552,#ffd36a);transition:width .45s cubic-bezier(.2,.8,.2,1)}.st-vrev .fill.bad{background:linear-gradient(90deg,#c2304a,#ff7a5a)}
.st-vrev .br.taken{background:rgba(255,122,90,.16);outline:1.5px solid #ff7a5a}
.st-vres{margin-top:14px;padding:12px 14px;border-radius:10px;font-size:15px;line-height:1.6;opacity:0;transition:opacity .5s}.st-vres.in{opacity:1}
.st-vres.ok{background:rgba(155,224,168,.12);border:1px solid rgba(155,224,168,.5)}.st-vres.bad{background:rgba(255,122,90,.12);border:1px solid rgba(255,122,90,.5)}.st-vres b{color:#ffd36a;font-size:17px}
@media (max-width:820px){.st-vrev{grid-template-columns:1fr}.st-vls{grid-template-columns:1fr}}
.st-acc .hint{font-size:13px;color:#d9c79e}
.st-pcs{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px;margin:8px 0 4px}
.st-pc{position:relative;border-radius:10px;border:1.5px solid rgba(227,181,82,.45);background:#1d1530;overflow:hidden;cursor:pointer;padding-bottom:6px;text-align:center;transition:transform .15s,border-color .15s}
.st-pc img{display:block;width:100%;aspect-ratio:11/20;height:auto;object-fit:cover;object-position:top;background:#fff}
.st-pc i{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:11/20;background:radial-gradient(ellipse at 50% 35%,#4a3a68,#160f22)}.st-pc i::after{content:'?';font:bold 64px serif;color:#e3b552;text-shadow:0 0 16px rgba(227,181,82,.6)}
.st-pc b{display:block;font-size:14px;color:#ffe2a0;margin-top:4px}.st-pc small{display:block;font-size:10.5px;color:#bfae8b;padding:0 5px;line-height:1.35}
.st-pc:hover{transform:translateY(-3px);border-color:#ffd36a}
.st-pc.sel{border-color:#ff7a5a;box-shadow:0 0 0 2px #ff7a5a,0 0 18px rgba(255,122,90,.5)}.st-pc.sel::after{content:'✔';position:absolute;top:6px;right:8px;font-size:18px;color:#ff7a5a;text-shadow:0 0 6px #000}
.st-spin-btns{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:6px;max-width:96vw}.st-b.big{font-size:18px;padding:10px 30px}
.st-sus{margin:6px 0 2px;font-size:13px;color:#ffb3a0}.st-sus b{letter-spacing:2px;color:#ff7a5a}.st-sus.ok b{color:#9be0a8}
.st-insp .ft{position:absolute;z-index:3;left:50%;bottom:22px;transform:translateX(-50%);width:min(680px,92vw);padding:14px 18px;border-radius:16px;background:rgba(18,14,30,.97);border:1px solid rgba(227,181,82,.7);box-shadow:0 10px 30px rgba(0,0,0,.45);pointer-events:auto;font-size:15px;line-height:1.65}
.st-insp .fd{color:#ffe7a8;font-weight:700;margin-bottom:6px}.st-insp .hint{opacity:.8}.st-insp .cl{border-top:1px dashed rgba(227,181,82,.5);padding-top:8px;margin-top:4px}.st-insp .cl b{color:#ffd98a}.st-insp .n{font-size:12px;opacity:.7;margin-top:4px}
.st-pin{position:fixed;z-index:1;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:3px solid #ffd36a;background:rgba(40,20,0,.35);cursor:zoom-in;pointer-events:auto;box-shadow:0 0 0 3px rgba(20,10,0,.75),0 0 22px 4px rgba(255,200,80,.95);animation:stpin 1.2s ease-in-out infinite}
.st-pin i{position:absolute;inset:11px;border-radius:50%;background:#ffcf5a;box-shadow:0 0 0 2px rgba(20,10,0,.7)}
.st-pin.ok{animation:none;border-color:#7dffa8;box-shadow:0 0 10px rgba(125,255,168,.7);background:rgba(125,255,168,.15)}.st-pin.ok i{background:#7dffa8}
@keyframes stpin{0%,100%{transform:scale(.85)}50%{transform:scale(1.1)}}
body:has(.st-insp) #act-btn,body:has(.st-insp) #npc-bubble,body:has(.st-insp) #st-hud,body:has(.st-insp) #st-clock,body:has(.st-insp) #st-mode,body:has(.st-insp) #roomhud{display:none!important}
#st-mode{position:fixed;left:16px;top:14px;z-index:47;display:flex;padding:4px;gap:4px;border-radius:999px;background:rgba(18,14,30,.85);border:1.5px solid #e3b552;box-shadow:0 6px 20px rgba(0,0,0,.4),0 0 14px rgba(227,181,82,.35)}#st-mode button{border:0;border-radius:999px;padding:7px 16px;font:700 14px "Microsoft YaHei",system-ui,sans-serif;color:#f6ecd8;background:transparent;cursor:pointer;opacity:.75}#st-mode button:hover{opacity:1;background:rgba(227,181,82,.18)}#st-mode button.on{background:linear-gradient(#ffd98a,#e3a83a);color:#3a2208;opacity:1;cursor:default}body.vn-on #st-mode{display:none}#title{top:64px!important}
#st-clock{position:fixed;left:16px;top:62px;z-index:46;display:none;align-items:center;gap:10px;padding:6px 14px 6px 10px;border-radius:14px;background:rgba(18,14,30,.82);border:1px solid rgba(227,181,82,.7);color:#f6ecd8;font-family:"Microsoft YaHei",system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.35)}#st-clock .ic{font-size:20px}#st-clock .hm{font:700 24px/1 ui-monospace,Consolas,monospace;color:#ffd98a;letter-spacing:1px}#st-clock .dt{font-size:11.5px;line-height:1.35;opacity:.85}#st-clock{grid-template-columns:auto auto;row-gap:6px;column-gap:12px;max-width:calc(100vw - 32px)}#st-clock .tm{display:flex;align-items:center;gap:10px}#st-clock.pop{animation:stpop .5s}
#st-clock .chp{display:flex;align-items:center;gap:8px;padding-left:12px;border-left:1px solid rgba(201,162,78,.45);cursor:pointer;font-family:'Songti SC','Noto Serif SC',Georgia,serif;font-size:15px;color:#ffe2a0;letter-spacing:.04em}#st-clock .chp:hover b{text-decoration:underline;text-underline-offset:4px}
#st-clock .chp em{font:12px/1 'Microsoft YaHei',sans-serif;font-style:normal;color:#ffd36a;padding:3px 7px;border-radius:999px;border:1px solid rgba(255,211,106,.5);letter-spacing:0}
#st-clock .st-sus,#st-clock .st-btns{grid-column:1/-1;margin:0}#st-clock .st-sus{font-size:12.5px}body.vn-on #st-clock{display:none!important}body.story-on #title{display:none!important}
#st-hud{position:fixed;left:16px;top:122px;z-index:45;width:290px;padding:14px 16px;border-radius:14px;background:rgba(18,14,30,.78);backdrop-filter:blur(6px);color:#f6ecd8;font:14px/1.5 "Microsoft YaHei",system-ui,sans-serif;border:1px solid rgba(227,181,82,.55);box-shadow:0 8px 24px rgba(0,0,0,.35);display:none}
#st-hud h3{margin:0 0 2px;font-size:16px;color:#ffd98a;cursor:pointer}#st-hud h3 .i{font-size:12px;opacity:.6}#st-hud.pop{animation:stpop .5s}@keyframes stpop{40%{transform:scale(1.04);box-shadow:0 0 0 3px rgba(255,211,106,.6)}}
.st-brief{position:fixed;inset:0;z-index:88;display:flex;align-items:center;justify-content:center;font-family:"Microsoft YaHei",system-ui,sans-serif;color:#f6ecd8}
.st-brief .bk{position:absolute;inset:0;background:rgba(10,8,20,.45);backdrop-filter:blur(0px);opacity:0;transition:opacity .45s,backdrop-filter .45s}
.st-brief.on .bk{opacity:1;backdrop-filter:blur(8px)}
.st-brief .bc{position:relative;width:min(620px,92vw);max-height:86vh;overflow:auto;padding:24px 28px 22px;border-radius:18px;background:rgba(18,14,30,.94);border:1.5px solid rgba(227,181,82,.75);box-shadow:0 20px 60px rgba(0,0,0,.55);transform:scale(.85);opacity:0;transition:transform .5s cubic-bezier(.2,.8,.2,1),opacity .45s;font-size:15px;line-height:1.65}
.st-brief.on .bc{transform:none;opacity:1}
.st-brief .kick{font-size:12.5px;color:#c8b48a}.st-brief h2{margin:2px 0 10px;font-size:24px;color:#ffd98a}
.st-brief .sec{margin:14px 0 4px;font-weight:700;color:#ffe2a0;font-size:14.5px}.st-brief .sec.red{color:#ff9f86}
.st-brief ul{list-style:none;margin:0;padding:0}.st-brief li{margin:5px 0;padding-left:22px;position:relative}.st-brief li:before{content:'○';position:absolute;left:2px;color:#e3b552}.st-brief li.d{opacity:.55;text-decoration:line-through}.st-brief li.d:before{content:'●'}
.st-brief ul.risk li:before{content:'!';color:#ff9f86;font-weight:700}.st-brief li.x{opacity:.6}.st-brief li.x:before{content:'✗'}.st-brief li small{color:#d9c79e;font-size:13px}
.st-brief p{margin:2px 0 6px;color:#efe2c8}.st-brief .sus{margin-top:12px;padding:8px 12px;border-radius:10px;background:rgba(255,122,90,.12);border:1px solid rgba(255,122,90,.4);font-size:13.5px}.st-brief .sus b{color:#ff9f86;font-size:16px}
.st-brief .ok{display:block;margin:16px auto 0;font-size:16px;padding:9px 34px}
.st-insp .n.lost{color:#ff9f86;opacity:1}
.st-brief .sec.gold{color:#ffd36a}
.st-votec{width:min(760px,94vw)!important}.st-votec .hint{font-size:13.5px;color:#d9c79e}
.st-votec .vts{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px;margin:12px 0}
.st-votec .vt{display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px 6px;border-radius:12px;background:#1d1530;border:1.5px solid rgba(227,181,82,.3);opacity:0;transform:translateY(10px) scale(.9);transition:all .35s cubic-bezier(.2,.8,.2,1)}
.st-votec .vt.in{opacity:1;transform:none}
.st-votec .vt img{width:58px;height:58px;border-radius:50%;object-fit:cover;object-position:top;background:#2a2040}
.st-votec .vt b{font-size:13.5px;color:#ffe2a0;margin-top:4px}.st-votec .vt small{font-size:11px;line-height:1.35;color:#bfae8b}
.st-votec .vt.against{border-color:#ff7a5a}.st-votec .vt.against small{color:#ff9f86}
.st-votec .vt.cancel{border-style:dashed;opacity:.55}.st-votec .vt.cancel.in{opacity:.6}.st-votec .vt.cancel small{text-decoration:line-through}
.st-votec .vt.friend{border-color:#ffd36a;box-shadow:0 0 14px rgba(255,211,106,.35)}.st-votec .vt.friend small{color:#ffd36a}
.st-votec .tally{opacity:0;transition:opacity .4s;padding:10px 14px;border-radius:10px;background:rgba(255,211,106,.1);border:1px solid rgba(255,211,106,.4);font-size:14.5px}.st-votec .tally.in{opacity:1}.st-votec .tally b{font-size:20px;color:#ffd36a}#st-hud .zone{font-size:12px;opacity:.7;margin-bottom:8px}
#st-hud{width:auto!important;max-width:none;padding:10px 9px!important}
#st-hud .st-od{margin-left:auto;font:12px/1 "Microsoft YaHei",sans-serif;color:#ffd36a;padding:3px 7px;border-radius:999px;border:1px solid rgba(255,211,106,.5);letter-spacing:0}
.st-icons{display:flex;flex-direction:column;gap:9px}@media (max-height:720px){.st-icons{gap:6px}.st-ib,.st-ib:has(img){width:40px;height:40px}.st-ib i{font-size:18px}}
.st-ib{position:relative;width:46px;height:46px;padding:0;border-radius:50%;cursor:pointer;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#24304e,#0b1022 75%);border:1.5px solid #c9a24e;box-shadow:0 0 0 3px rgba(10,14,26,.85),0 0 0 4px rgba(201,162,78,.35),0 4px 10px rgba(0,0,0,.5);transition:transform .15s,box-shadow .15s}
.st-ib:hover,.st-ib:focus-visible{transform:translateY(-2px) scale(1.06);box-shadow:0 0 0 3px rgba(10,14,26,.85),0 0 0 4px #ffd36a,0 0 16px rgba(255,211,106,.55);outline:none}
.st-ib:has(img){width:50px;height:50px;background:none;border:none;box-shadow:0 4px 10px rgba(0,0,0,.55)}.st-ib:has(img):hover,.st-ib:has(img):focus-visible{box-shadow:0 0 0 2px #ffd36a,0 0 18px rgba(255,211,106,.6)}
.st-ib i{font-style:normal;font-size:21px;line-height:1}.st-ib img{width:100%;height:100%;object-fit:contain;border-radius:50%}
.st-ib em{position:absolute;right:-5px;top:-5px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#c9483a;color:#fff;font:700 11px/18px system-ui,sans-serif;font-style:normal;text-align:center;box-shadow:0 0 0 2px #0b1022}
.st-ib.hint em{background:#d8a63a;color:#2a1a08}.st-ib.hint.none{opacity:.55}.st-ib.hint.none em{background:#555;color:#ddd}
#st-hud .st-btns:empty{display:none}#st-hud .st-btns{margin-top:10px}
#st-hud ul{list-style:none;margin:0 0 10px;padding:0}#st-hud li{margin:3px 0;padding-left:22px;position:relative}#st-hud li:before{content:'○';position:absolute;left:2px;color:#e3b552}#st-hud li.d{opacity:.6;text-decoration:line-through}#st-hud li.d:before{content:'●'}
.st-b.hint{border-color:#7fd4ff;background:rgba(127,212,255,.15);color:#d8f1ff}.st-b.hint.none{opacity:.55}
.st-btns{display:flex;flex-wrap:wrap;gap:6px}.st-b{pointer-events:auto;cursor:pointer;border:1px solid #e3b552;background:rgba(227,181,82,.15);color:#ffe7b0;border-radius:999px;padding:5px 12px;font:600 13px "Microsoft YaHei",sans-serif}.st-b:hover{background:rgba(227,181,82,.32)}.st-b.go{background:#e3b552;color:#2a1a08}.st-b.go:hover{background:#f2c86a}
.st-ov{position:fixed;inset:0;z-index:86;display:flex;align-items:center;justify-content:center;background:rgba(8,6,16,.72);backdrop-filter:blur(3px);font-family:"Microsoft YaHei",system-ui,sans-serif}
.st-card{width:min(560px,90vw);max-height:84vh;overflow:auto;padding:26px 30px;border-radius:18px;background:linear-gradient(180deg,#221a36,#15101f);color:#f6ecd8;border:1px solid rgba(227,181,82,.6);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.st-card .k{font-size:12px;letter-spacing:.2em;color:#e3b552;margin-bottom:6px}.st-card h2{margin:0 0 14px;font-size:24px;color:#ffe2a0}.st-card p{margin:0 0 12px;line-height:1.75;font-size:15px}.st-card .n{margin-top:14px;font-size:13px;color:#c9b8e8}
.st-card .row{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
.st-ov.blackout{background:#000;animation:st-flick 1.6s steps(1) 1}.st-ov.blackout .st-card{background:#0b0b10;border-color:#702020}@keyframes st-flick{0%{opacity:1}10%{opacity:.1}14%{opacity:1}22%{opacity:.2}26%{opacity:1}}
.st-ov.reveal .st-card{border-color:#c24a6a;background:linear-gradient(180deg,#2a1224,#140a14)}.st-ov.reveal h2{color:#ff9ab8}
.st-title{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(ellipse at 50% 30%,rgba(60,30,90,.85),rgba(6,6,16,.95));color:#f6ecd8;font-family:"Microsoft YaHei",system-ui,sans-serif;text-align:center}
.st-title.cover{justify-content:flex-end;gap:10px;padding-bottom:calc(64px + 3vh);background:#05070f url(assets/ui/cover.jpg) center/cover no-repeat}
.st-title.cover::before{content:'';position:absolute;left:0;right:0;bottom:0;height:34vh;background:linear-gradient(to top,rgba(4,6,14,.92),rgba(4,6,14,.55) 55%,rgba(4,6,14,0));pointer-events:none}
.st-title.cover>*{position:relative}
.st-title .sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.st-title.cover .sub{font-family:"KaiTi","STKaiti",serif;font-size:17px;letter-spacing:.06em;color:#f3dfb0;opacity:.95;margin:0 0 6px;text-shadow:0 2px 8px #000}
.st-title.cover .st-lang{position:absolute;top:16px;right:18px}
.cv-btns{display:flex;gap:16px;flex-wrap:wrap;justify-content:center}
.cv-btns .st-b.quick{background:linear-gradient(180deg,#ffe9a8,#f0b847);color:#3a2408;box-shadow:0 0 0 2px rgba(255,226,150,.5),0 0 22px rgba(255,200,90,.55);animation:qkGlow 2.4s ease-in-out infinite}
@keyframes qkGlow{50%{box-shadow:0 0 0 2px rgba(255,226,150,.8),0 0 34px rgba(255,200,90,.85)}}
.st-title.cover .st-b{min-width:0;padding:12px 30px;font-size:16px;letter-spacing:.08em;border-radius:4px;background:linear-gradient(180deg,rgba(28,20,40,.88),rgba(12,9,20,.92));color:#ffe2a0;border:1.5px solid #c9a24e;box-shadow:inset 0 0 0 3px rgba(12,9,20,.9),inset 0 0 0 4px rgba(227,181,82,.45),0 6px 18px rgba(0,0,0,.5);text-shadow:0 1px 4px #000;transition:transform .15s,box-shadow .15s}
.st-title.cover .st-b:hover{transform:translateY(-2px);box-shadow:inset 0 0 0 3px rgba(12,9,20,.9),inset 0 0 0 4px rgba(255,211,106,.8),0 0 22px rgba(227,181,82,.45)}
.st-title.cover .st-b.go{background:linear-gradient(180deg,#f3d58a,#c9973e);color:#2a1a08;text-shadow:none;border-color:#ffe2a0}
@media (min-aspect-ratio:16/9){.st-title.cover{background-position:center top}}
@media (max-height:520px){.st-title.cover{padding-bottom:calc(44px + 2vh);gap:6px}.st-title.cover::before{height:46vh}.st-title.cover .sub{font-size:14px;margin:0 0 2px}.cv-btns{gap:8px 10px}.st-title.cover .st-b{padding:8px 18px;font-size:14px}.st-title.cover .st-lang{top:8px;right:10px}}
.st-obs{margin-top:4px;font-size:13px;color:#e8c98a}
.st-ov.rv .st-card{width:min(640px,92vw)}
.st-roll.still .col{padding-top:14vh}
.st-arch{width:min(860px,94vw)!important}
.st-arch .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin:6px 0 4px}
.st-arch .ar{display:flex;gap:12px;align-items:center;padding:10px 12px;cursor:pointer;border:1.5px solid rgba(201,162,78,.55);border-radius:3px;background:rgba(255,255,255,.035);transition:transform .15s,border-color .15s}
.st-arch .ar:hover{transform:translateY(-2px);border-color:#ffd36a}
.st-arch .ar img{width:62px;height:96px;object-fit:contain;flex:none;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}
.st-arch .ar b{display:block;color:#f3cd70;font-size:15px}
.st-arch .ar .t{display:block;font-size:14px;margin:2px 0 4px;color:#f6ecd8}.st-arch .ar.ok .t{color:#9be0a8}.st-arch .ar.no .t{color:#ffb3a0}
.st-arch .ar small{display:block;font-size:11.5px;color:#bfae8b;line-height:1.5}
.st-card .rv-h{display:block;margin:6px 0 4px;font-family:"KaiTi","STKaiti",serif;font-size:17px;letter-spacing:.15em;color:#ffb3c8}
.st-card .rv-tl{display:block;border-left:2px solid rgba(255,154,184,.4);padding-left:12px}
.st-card .rv-tl span{display:block;margin:0 0 6px;font-size:14px;line-height:1.6;color:#d9c8d0}
.st-card .rv-tl span.me{color:#fff1d6}.st-card .rv-tl span.me i{color:#ffd36a}
.st-card .rv-tl i{display:inline-block;min-width:46px;font-style:normal;font-weight:700;color:#c99aa8}
.st-title h1{margin:0;font-size:40px;letter-spacing:.15em;color:#ffe2a0;text-shadow:0 4px 24px rgba(227,181,82,.5)}.st-title .sub{font-size:15px;opacity:.8;margin-bottom:18px}.st-title .st-b{font-size:16px;padding:10px 28px;min-width:220px}
.st-lang{display:flex;gap:8px;justify-content:center;margin:4px 0 10px}.st-lang button{font:inherit;font-size:13px;color:#f6ecd8;background:rgba(255,255,255,.06);border:1px solid rgba(227,181,82,.6);border-radius:999px;padding:4px 14px;cursor:pointer}.st-lang button.on{background:#e3b552;color:#2a1a00;font-weight:700}
.st-profs{display:grid;grid-template-columns:repeat(2,minmax(0,250px));gap:12px;margin-top:6px}.st-prof{cursor:pointer;text-align:left;padding:14px 16px;border-radius:12px;border:1px solid rgba(227,181,82,.45);background:rgba(255,255,255,.04);color:#f6ecd8}.st-prof:hover{background:rgba(227,181,82,.14)}.st-prof b{display:block;color:#ffd98a;font-size:16px;margin-bottom:4px}.st-prof span{font-size:12.5px;opacity:.8;line-height:1.55}
.st-tabs{display:flex;gap:6px;margin-bottom:12px}
.st-card.st-nb{width:min(1080px,90vw)}.st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:0 12px;align-items:start}.st-grid>p{grid-column:1/-1}.st-nb .rel-svg{max-height:62vh}.st-tab{cursor:pointer;padding:5px 12px;border-radius:999px;border:1px solid rgba(227,181,82,.4);font-size:13px}.st-tab.on{background:#e3b552;color:#2a1a08}
.st-entry{padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.05);margin-bottom:8px;font-size:14px;line-height:1.6}.st-entry b{color:#ffd98a}.st-bad{color:#ff7a7a;font-size:12.5px;margin-top:4px}
.st-pick{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px}.st-pick label{cursor:pointer;padding:5px 10px;border-radius:999px;border:1px solid rgba(227,181,82,.4);font-size:13px}.st-pick input{margin-right:4px;accent-color:#e3b552}
@media (max-height:560px),(max-width:720px){#title{top:44px!important}#st-mode{top:6px;left:6px;padding:3px}#st-mode button{padding:4px 10px;font-size:12px}#st-clock{top:42px;left:6px;padding:3px 10px 3px 7px;gap:7px}#st-clock .hm{font-size:17px}#st-clock .ic{font-size:15px}#st-clock .dt{font-size:10px}#st-hud{top:80px;left:6px;width:210px;padding:8px 10px;font-size:12px}#st-hud h3{font-size:13px}#st-hud .zone{display:none}#st-hud li{margin:1px 0;padding-left:16px}.st-b{padding:3px 9px;font-size:12px}.st-card{padding:16px 18px}.st-card h2{font-size:19px;margin-bottom:8px}.st-card p{font-size:13.5px;margin-bottom:8px}.st-title h1{font-size:26px}}
.vn{position:fixed;inset:0;z-index:72;pointer-events:none;display:none;font-family:"Microsoft YaHei",system-ui,sans-serif}.vn.on{display:block}
.vn:before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(10,6,20,.55));pointer-events:none}
.vn-pt{position:absolute;bottom:150px;height:min(56vh,480px);max-width:42vw;object-fit:contain;filter:drop-shadow(0 10px 24px rgba(0,0,0,.5));transition:filter .25s,opacity .25s,transform .25s}
.vn-npc{left:4vw}.vn-me{right:4vw;transform:scaleX(-1)}
.vn[data-who=n] .vn-me,.vn[data-who=x] .vn-me{filter:brightness(.45) drop-shadow(0 10px 24px rgba(0,0,0,.5));opacity:.75}
.vn[data-who=p] .vn-npc,.vn[data-who=x] .vn-npc{filter:brightness(.45) drop-shadow(0 10px 24px rgba(0,0,0,.5));opacity:.75}
.vn-box{pointer-events:auto;cursor:pointer;position:absolute;left:50%;bottom:22px;transform:translateX(-50%);width:min(980px,94vw);min-height:118px;padding:30px 30px 22px;border-radius:18px;background:linear-gradient(180deg,rgba(40,26,58,.94),rgba(20,12,32,.96));border:2px solid #e3b552;box-shadow:0 14px 40px rgba(0,0,0,.55),inset 0 0 0 4px rgba(227,181,82,.12);color:#fbf2df}
.vn-name{position:absolute;top:-19px;left:28px;padding:5px 18px;border-radius:999px;background:linear-gradient(180deg,#f2c86a,#d39a32);color:#2a1a08;font-weight:700;font-size:16px;box-shadow:0 4px 10px rgba(0,0,0,.35)}
.vn[data-who=p] .vn-name{left:auto;right:28px;background:linear-gradient(180deg,#9fd3ff,#5a9be0)}.vn[data-who=x] .vn-name{display:none}
.vn-heart{margin-left:8px;color:#c2304a;font-size:13px;letter-spacing:1px}
.vn-text{font-size:18px;line-height:1.75;min-height:62px;white-space:pre-wrap}.vn[data-who=x] .vn-text{font-style:italic;color:#d9c8f0}
.vn-next{position:absolute;right:22px;bottom:10px;color:#e3b552;animation:vn-b 1s infinite}.vn.choosing .vn-next{display:none}@keyframes vn-b{50%{transform:translateY(4px);opacity:.5}}
.vn-choices{pointer-events:auto;position:absolute;left:50%;bottom:205px;transform:translateX(-50%);display:flex;flex-direction:column;gap:10px;width:min(560px,88vw)}
.vn-timer{display:flex;align-items:center;gap:10px;padding:2px 4px;color:#ffe2a0;font:700 15px "Microsoft YaHei",sans-serif;text-shadow:0 2px 6px rgba(0,0,0,.8)}
.vn-timer .n{min-width:26px;text-align:center;font-size:20px}
.vn-timer i{flex:1;height:7px;border-radius:4px;background:rgba(0,0,0,.45);box-shadow:inset 0 0 0 1px rgba(227,181,82,.5);overflow:hidden}
.vn-timer i b{display:block;height:100%;background:linear-gradient(90deg,#e05a3a,#f3cd70);transform-origin:left;animation:vnTimer linear forwards}
.vn-timer.hurry{color:#ff7a5a}.vn-timer.hurry .n{animation:vnHurry .5s ease-in-out infinite alternate}
@keyframes vnTimer{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes vnHurry{to{transform:scale(1.25)}}
.vn-opt{cursor:pointer;text-align:left;padding:12px 18px;border-radius:12px;border:1.5px solid #e3b552;background:rgba(28,18,44,.92);color:#fbf2df;font:600 16px "Microsoft YaHei",sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.4);transition:background .15s,transform .15s}
.vn-choices.evi{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;width:min(860px,94vw);max-height:46vh;overflow-y:auto;padding:4px}.vn-choices.evi .vn-opt{padding:9px 12px;font-size:14px}.vn-choices.evi .vn-opt i{font-style:normal;opacity:.6;font-size:12px}.vn-choices.evi .vn-opt:hover{transform:none}
.st-ok{font-size:12px;color:#7dffa8;margin-left:4px}.st-wait{font-size:12px;color:#ffb27a;margin-left:4px}
.vn-opt:hover{background:rgba(227,181,82,.28);transform:translateX(6px)}.vn-opt b{display:inline-block;width:22px;height:22px;margin-right:10px;border-radius:50%;background:#e3b552;color:#2a1a08;text-align:center;line-height:22px;font-size:13px}
body.vn-on #act-btn,body.vn-on #npc-bubble,body.vn-on #st-hud,body.vn-on #roomhud{display:none!important}
.st-person{display:flex;gap:12px;align-items:flex-start}.st-person img{width:64px;height:80px;object-fit:cover;object-position:top;border-radius:10px;background:rgba(255,255,255,.06);flex:none}.st-person small{opacity:.72}
.st-hearts{color:#ff6a8a}.st-sec{margin-top:6px;color:#ffb3c8}.st-lock{margin-top:6px;opacity:.55}
@media (max-height:560px){.vn-pt{bottom:110px;height:52vh}.vn-box{min-height:80px;padding:22px 20px 14px}.vn-text{font-size:14.5px;min-height:40px}.vn-choices{bottom:118px}.vn-opt{padding:7px 12px;font-size:13.5px}}
.st-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:80;padding:10px 18px;border-radius:999px;background:rgba(227,181,82,.95);color:#2a1a08;font:600 14px "Microsoft YaHei",sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.4);transition:opacity .4s;opacity:0;pointer-events:none}
`;

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function overlay(cls = '', esc = false) {
  const ov = el('div', 'st-ov ' + cls); if (esc) ov.dataset.esc = '1'; document.body.appendChild(ov); open.add(ov);
  const close = () => { ov.remove(); open.delete(ov); };
  // a click on the dark area around the panel closes it (ov._backdrop says how)
  ov.addEventListener('click', (e) => { if (e.target === ov) (ov._backdrop || (esc ? () => { close(); afterProgress(); } : null))?.(); });
  return { ov, close };
}

function card({ kicker = '', title, body = [], note = '', cls = '', button = T('继续', 'Continue') }, then) {
  const { ov, close } = overlay(cls);
  const c = el('div', 'st-card', `<div class="k">${kicker}</div><h2>${title}</h2>${body.map((p) => `<p>${p}</p>`).join('')}${note ? `<div class="n">${note}</div>` : ''}`);
  const row = el('div', 'row'); const b = el('button', 'st-b go', button); row.append(b); c.append(row); ov.append(c);
  b.onclick = () => { close(); then?.(); };
  ov._backdrop = () => b.click(); // clicking outside the card = its button
  setTimeout(() => b.focus(), 50);
}

function notebook(tab = 'clues') {
  if (!S) return;
  const { ov, close } = overlay('', true);
  play('click', { vol: 0.45 }); // the ordinary button click (from the HUD button this is the same click, not a second one)
  const c = el('div', 'st-card st-nb'); // wide (CSS .st-nb): entries sit in two columns so there is less scrolling
  const tabs = EN ? { clues: 'Clues', test: 'Testimony', diary: 'My diary', cast: 'People', rel: 'Relationships' } : { clues: '线索', test: '证词', diary: '我的日记', cast: '人物', rel: '关系图' };
  const render = (t) => {
    let h = `<div class="k">${T('线索本', 'Notebook')} · ${CHAPTERS[S.ch].title} · ${T(`第 ${clockParts().day} 天`, `Day ${clockParts().day}`)} ${clockParts().hm}</div><div class="st-tabs">${Object.entries(tabs).map(([k, v]) => `<span class="st-tab ${k === t ? 'on' : ''}" data-t="${k}">${v}</span>`).join('')}</div>`;
    const head = h.length;
    if (t === 'clues') h += S.clues.length ? S.clues.map((id) => `<div class="st-entry"><b>${CLUES[id].name}</b><br>${clueText(id)}</div>`).join('') : T('<p>还没有线索。靠近闪光的物品按 E 调查。</p>', '<p>No clues yet. Go close to something glinting and press E.</p>');
    if (t === 'test') h += S.testimonies.length ? S.testimonies.map((k) => {
      const tm = TALK[k].testimony; const bad = tm.contradicts.filter(have);
      const tag = valid(k) ? `<span class="st-ok">${T('✔ 有效证词', '✔ Valid testimony')}</span>` : `<span class="st-wait">${T('口供 · 待用证据突破', 'Statement · break it with evidence')}</span>`;
      return `<div class="st-entry"><b>${nameOf(k)}</b> ${tag}<br>${T('「', '“')}${persp(tm.text)}${T('」', '”')}${bad.length ? `<div class="st-bad">${T('✗ 与线索矛盾：', '✗ Contradicted by: ')}${bad.map((id) => CLUES[id].name).join(T('、', ', '))}</div>` : ''}</div>`;
    }).join('') : T('<p>从第三章起，和在场者交谈会记录他们的口供；出示与口供矛盾的线索，才能取得有效证词。</p>', '<p>From chapter 3 on, talking to the people involved records their statements; present a clue that contradicts a statement to get a valid testimony.</p>');
    if (t === 'diary') { const d = DIARY[S.prof]; if (covering() && replayScenes(S.prof)) h += `<div class="st-entry" style="grid-column:1/-1"><button class="st-b go" data-rp>${T('🎞 重温那一晚（记忆回放）', '🎞 Relive that night (memory replay)')}</button></div>`; h += `<div class="st-entry"><b>${T('表身份：', 'Your role: ')}${prof().name}</b><br>${prof().pitch}</div>` + Object.keys(d).filter((k) => +k <= S.ch).map((k) => `<div class="st-entry"><b>${CHAPTERS[k].title}</b><br>${d[k]}</div>`).join(''); }
    const secretOpen = (k) => S.ch >= 5 || trustOf(k) >= 3;
    if (t === 'rel') h += relationMap(S, { self: self(), have, nameOf });
    if (t === 'cast') h += `<div class="st-entry st-person"><img src="assets/portraits/${self() || 'sailor'}.png"><div><b>${T('你', 'You')}</b> · ${prof().name}<br>${prof().pitch}</div></div>`
      + `<div class="st-entry st-person"><img src="assets/portraits/victor.png"><div><b>${VICTOR.name}</b> · ${VICTOR.role}${S.ch >= 3 ? T('（已遇害）', ' (murdered)') : ''}<br><small>${VICTOR.age} · ${VICTOR.from} · ${VICTOR.look}</small><br>${VICTOR.trait}<br><small>${T('喜欢：', 'Likes: ')}${VICTOR.likes}</small><div class="${S.ch >= 5 ? 'st-sec' : 'st-lock'}">${S.ch >= 5 ? '🔓 ' + VICTOR.secret : T('🔒 秘密：？？？（推进剧情解锁）', '🔒 Secret: ??? (unlocks as the story goes on)')}</div></div></div>`
      + Object.keys(PROFILE).filter((k) => k !== self()).map((k) => { const p = PROFILE[k], tr = trustOf(k), open2 = p.secret && secretOpen(k); return `<div class="st-entry st-person"><img src="assets/portraits/${k}.png"><div><b>${nameOf(k)}</b> · ${CAST[k].role}${k === 'npc_business' && S.ch >= 5 ? T('（已遇害）', ' (murdered)') : ''} <span class="st-hearts">${tr ? '♥'.repeat(Math.min(tr, 5)) : ''}</span><br><small>${p.age} · ${p.from} · ${p.look}</small><br>${p.trait}<br><small>${T('喜欢：', 'Likes: ')}${p.likes}</small>${S.flags[`obs:${k}`] === 'ok' ? `<div class="st-obs">🔍 ${T('初见侧写：', 'First read: ')}${OBSERVE[k].why}</div>` : ''}${p.secret ? `<div class="${open2 ? 'st-sec' : 'st-lock'}">${open2 ? '🔓 ' + p.secret : T('🔒 秘密：？？？（提高好感或推进剧情解锁）', '🔒 Secret: ??? (raise their trust or move the story on)')}</div>` : ''}</div></div>`; }).join('')
      + (() => { const ab = ABSENT.filter((a) => (a.of === 'tourist' ? S.prof === 'tourist' && S.ch >= 5 : a.of !== self() ? secretOpen(a.of) : S.ch >= 5)); return ab.length ? `<div class="st-entry"><b>${T('故事里提到的人', 'People mentioned in the story')}</b>${T('（不在船上）', ' (not on board)')}${ab.map((a) => `<div style="margin-top:6px"><b>${a.name}</b> — ${a.text}</div>`).join('')}</div>` : ''; })();
    if (t !== 'rel') h = h.slice(0, head) + '<div class="st-grid">' + h.slice(head) + '</div>';
    h += '<div class="row"></div>';
    c.innerHTML = h;
    c.querySelectorAll('.st-tab').forEach((x) => { x.dataset.sfx = '1'; x.onclick = () => { play('click', { vol: 0.45 }); render(x.dataset.t); }; });
    const b = el('button', 'st-b go', T('关闭', 'Close')); b.onclick = close; c.querySelector('.row').append(b);
    c.querySelector('[data-rp]')?.addEventListener('click', () => { close(); const back = api.roomId?.() || CHAPTERS[S.ch].room; runReplay(() => api.goRoom(back, true)); });
  };
  render(tab); ov.append(c);
}

// The showdown, one case at a time. Each person is a card you pick, one per case (case one:
// the mastermind). The notebook is a click away to sort out what you know. A killer never names
// themselves and gets a way to bury their own case (an intruder / an accident).
function accuse() {
  if (!S || S.ch < 7) return;
  const { ov, close } = overlay('', true);
  const own = OWN_CASE[S.prof];
  const c = el('div', 'st-card st-acc');
  const picks = { 1: new Set(), 2: null };
  const people = SUSPECTS.filter((k) => k !== self());
  const pc = (k, label, sub, img) => `<div class="st-pc" data-k="${k}">${img ? `<img src="${img}" alt="">` : '<i></i>'}<b>${label}</b><small>${sub}</small></div>`;
  const step = (n) => {
    if (own === 1 && n === 1) { voteBoard(c, (taken) => { picks[1] = new Set([taken]); play('pageFlip', { vol: 0.7 }); step(2); }); return; }
    if (own === 2 && n === 2) { voteBoard(c, (taken) => { close(); play('gavel', { vol: 1 }); evaluate([...picks[1]], taken); }, () => step(1)); return; } // only when you play the captain
    const note = own ? `<p class="n">${own === n
      ? T(`这一案的凶手里有你：不用指认自己。选「${n === 1 ? '潜入者所为' : '失足坠落'}」把它藏起来——${n === 1 ? '别点出任何一个同伴，他们会把你供出来。' : '别让任何人背锅也行。'}`, `You are one of this case's killers: you don't name yourself. Choose "${n === 1 ? 'an intruder' : 'he fell'}" to bury it${n === 1 ? ' — don\'t name any of your partners, or they will give you up.' : '.'}`)
      : T('这一案和你无关：要说对。', 'This case isn\'t yours: get it right.')}（${T('当前嫌疑', 'Suspicion now')} ${suspicion()}/${EXPOSED}）</p>` : '';
    const cards = people.filter((k) => n === 1 || k !== 'npc_business').map((k) => pc(k, CAST[k].name, CAST[k].role, `assets/fullbody/${k}.jpg`)).join('')
      + (n === 1 ? pc(INTRUDER, T('潜入者', 'An intruder'), T('对外宣称：一名潜入者所为，已跳海逃走', 'Announce: an intruder, who has jumped overboard'), '')
        : own === 2 ? pc('accident', T('失足坠落', 'He fell'), T('对外宣称：风浪太大，亚瑟失足坠落', 'Announce: the sea was rough and Arthur fell'), '') : '');
    c.innerHTML = `<div class="k">${T('终章 · 冰川对质', 'Finale · Showdown on the Ice')}${S.quick ? '' : ` · ${T(`第 ${n} 案 / 共 2 案`, `Case ${n} of 2`)}`}</div>
      <h2>${n === 1 ? (S.quick ? T('谁杀了船东维克多？', 'Who killed Victor, the owner?') : T('案件一：谁杀了船东维克多？', 'Case one: who killed Victor, the owner?')) : T('案件二：谁杀了作家亚瑟？', 'Case two: who killed Arthur, the writer?')}</h2>
      <p class="hint">${n === 1 ? T('只能选一个人：这场合谋的主谋。拿不准就翻翻线索本：「证词」页里被线索推翻的口供，「关系图」里谁和谁有关联。', 'Choose one person: the mastermind behind it. Not sure? Look through your notebook: the statements broken by clues on the "Testimony" tab, and who is linked to whom on the "Relationships" tab.') : T('只能选一个人。想想两位死者的不同：一个先被药倒再被勒死，一个清醒着从包厢坠落。', 'Choose one person. Think about how the two deaths differ: one was drugged then strangled, the other fell from a box wide awake.')}</p>
      ${note}<div class="st-pcs">${cards}</div><div class="row"></div>`;
    const sync = () => c.querySelectorAll('.st-pc').forEach((x) => x.classList.toggle('sel', n === 1 ? picks[1].has(x.dataset.k) : picks[2] === x.dataset.k));
    c.querySelectorAll('.st-pc').forEach((x) => { x.dataset.sfx = '1'; x.onclick = () => {
      const k = x.dataset.k; play('select', { vol: 0.7 });
      if (n === 2) picks[2] = picks[2] === k ? null : k;
      else { const on = picks[1].has(k); picks[1].clear(); if (!on) picks[1].add(k); } // one card for case one too
      sync();
    }; });
    sync();
    const row = c.querySelector('.row');
    const btn = (t, f, cls = '') => { const b = el('button', 'st-b ' + cls, t); b.onclick = f; row.append(b); };
    btn(T('📖 翻看线索本', '📖 Open notebook'), () => notebook(n === 1 ? 'test' : 'clues'));
    if (n === 1) {
      btn(T('再想想', 'Think again'), close);
      if (S.quick) btn(T('就是这个人', 'This is the one'), () => { if (!picks[1].size) { toast(T('为案件一选一个人', 'Choose one card for case one')); return; } close(); play('gavel', { vol: 1 }); evaluate([...picks[1]], 'npc_captain'); }, 'go');
      else btn(T('下一步：案件二 →', 'Next: case two →'), () => { if (!picks[1].size) { toast(T('为案件一选一个人', 'Choose one card for case one')); return; } play('pageFlip', { vol: 0.7 }); step(2); }, 'go');
    } else {
      if (own !== 1) btn(T('← 回到案件一', '← Back to case one'), () => step(1)); // the vote has been cast
      btn(T('就是他们', 'It was them'), () => { if (!picks[2]) { toast(T('为案件二选一个人', 'Choose one card for case two')); return; } close(); play('gavel', { vol: 1 }); evaluate([...picks[1]], picks[2]); }, 'go');
    }
  };
  step(1); ov.append(c);
}

function toast(msg) {
  UI.toast.textContent = msg; UI.toast.style.opacity = 1;
  clearTimeout(UI.toastT); UI.toastT = setTimeout(() => (UI.toast.style.opacity = 0), 2600);
}

function refreshHud() {
  drawClock();
  drawMode();
  if (!hooks.active || !S) { UI.hud.style.display = 'none'; if (UI.goal) UI.goal.style.display = 'none'; return; }
  checkSearch();
  drawGoal();
  const C = CHAPTERS[S.ch];
  if (S.hints == null) S.hints = S.ch - 1; // saves from before hints: credit the chapters already finished
  // clues you simply know as this person (also for a continued game, which skips the chapter card)
  for (const [c, ids] of Object.entries(AUTO_CLUES[S.prof] || {})) if (+c <= S.ch) for (const id of ids) if (!have(id)) { S.clues.push(id); save(); }
  UI.hud.style.display = 'none';            // the tools now live with the pet (双击小珍珠)
  petTick();
}

// The tools on the HUD, drawn as round badges; hover (or focus) for the name, key and what it does.
// Their pictures are assets/ui/icons/<id>.png (prompts in 设计/新手引导与图标_提示词.md); until a
// picture exists the badge shows the emoji.
const ICON = { notebook: '📒', vision: '👁', board: '🧩', timeline: '🕰', relive: '🎞', hint: '💡', menu: '☰', map: '🗺', guide: '❓', voice: '🎙' };
function iconArt(id) {
  const src = `assets/ui/icons/${id}.png`;
  return artReady(src, () => refreshHud()) ? `<img src="${src}" alt="">` : `<i>${ICON[id]}</i>`;
}
function hudTools() {
  const hints = S.hints ?? 0;
  return [
    { id: 'notebook', f: () => notebook(), n: S.clues.length, key: 'J', title: T('线索本', 'Notebook'),
      text: T('找到的线索、听到的证词、人物档案都记在这里。指证和推理时也从这里挑证据。', 'Every clue you find, every statement you hear and every profile. You pick your evidence from here too.') },
    { id: 'vision', f: vision, key: 'V', title: T('侦探视野', 'Detective vision'),
      text: T('在船舱里使用：房间褪成旧照片色，这里每一处线索都会亮出金色标签。', 'Use it inside a room: everything fades to sepia and every clue here shows a gold tag.') },
    { id: 'board', f: board, n: (S.deduce || []).length, key: 'K', title: T('推理板', 'Deduction board'),
      text: T('把两张相关的线索卡连在一起，得出一条推论。推论越多，真相越清楚。', 'Pin two clue cards that belong together to draw a deduction. The more you have, the clearer it gets.') },
    S.ch >= 3 && { id: 'timeline', f: timeline, key: 'T', title: T('时间线', 'Timeline'),
      text: T('案发两晚每个人的行踪。证词和线索对不上的地方会被标红——那就是有人在说谎。', 'Where everyone was on the two murder nights. Where a statement and a clue disagree it turns red — someone is lying.') },
    canRelive() && { id: 'relive', f: relive, title: T('再次回忆', 'Relive memories'),
      text: T('回到案发那一晚，重新经历你（和同伙）当时做过的每一件事。', 'Go back to that night and live through what you (and your accomplice) did, step by step.') },
    { id: 'hint', f: useHint, n: hints, cls: hints > 0 ? 'hint' : 'hint none', title: T('提示', 'Hint'),
      text: T('卡住了？告诉你本章还差哪几件事。每完成一章得到 1 次。', 'Stuck? Shows what is still left in this chapter. You earn 1 for every chapter you finish.') },
    document.body.classList.contains('in-room') && { id: 'map', f: () => document.getElementById('open-map')?.click(), key: 'M', title: T('船舱地图', 'Deck map'),
      text: T('整艘船的平面图。点一个舱室就能直接过去。', 'The whole ship on one page. Click a room to go straight there.') },
    { id: 'voice', f: () => { const on = narratePref() !== 'on'; setNarratePref(on ? 'on' : 'off'); setTimeout(() => petSpeak(on ? NARR.on() : NARR.off(), on ? 'cheer' : 'wave'), 420); },
      title: narratePref() === 'on' ? T('朗读：开', 'Reading: on') : T('朗读：关', 'Reading: off'),
      text: T('每章开头，由小珍珠念出故事背景、目标和你要处理的事。音量跟随「人声」。点一下切换开关。', 'At the start of each chapter Pearl reads out the story, the goal and what you must deal with. Volume follows the Voices slider. Click to switch.') },
    { id: 'guide', f: () => replayTour(), title: T('新手引导', 'Guided tour'),
      text: T('再看一遍探案引导：每样工具是做什么的。', 'Play the tour again: what each tool is for.') },
    { id: 'menu', f: () => showTitle(), title: T('菜单', 'Menu'),
      text: T('回到标题画面：继续、重新开始或切换到自由游览。进度会自动保存。', 'Back to the title screen: resume, start over or explore freely. Progress saves automatically.') },
  ].filter(Boolean);
}

// ---------- 小珍珠 reads the chapter openings (narrate.js; audio made by tools/pet_voice.py) ----------
const plain = (x) => String(x || '').replace(/<br\s*\/?>/gi, T('，', ', ')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
function storyLines(n) { const C = CHAPTERS[n]; return [C.title, ...C.story.map(plain), T('目标：', 'Goal: ') + plain(C.goal)]; }
const susLine = (v) => (v < EXPOSED ? T(`现在的嫌疑是 ${v}，到 ${EXPOSED} 就会在终章被当众识破。`, `Suspicion is ${v} now. At ${EXPOSED} you will be exposed at the showdown.`)
  : T(`现在的嫌疑已经是 ${v} 了——这样下去，终章会被当众识破。快想办法！`, `Suspicion is already ${v} — at this rate you will be exposed at the showdown. Do something, quickly!`));
// times as she says them: 01:10 → 1点10分 / 1:10 a.m.
const sayTime = (hm) => { const [h, m] = hm.split(':').map(Number); return T(`${h}点${m ? `${m}分` : '整'}`, `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`); };
// what the briefing says about covering your tracks; all = every line it could ever say (for making the audio)
function coverLines(all = false) {
  if (!covering()) return [];
  const c = COV(), out = [T('你做过的事。', 'What you did.'), plain(DID[S.prof])];
  const ev = Object.keys(c.evidence).filter((id) => activeCh(id) <= S.ch && (all || (!tampered(id) && !lost(id))));
  const wit = Object.keys(c.witnesses).filter((k) => all || !swayed(k));
  if (ev.length || wit.length) out.push(T('对你不利的地方，每漏掉一处，嫌疑加一。', 'What points at you. Each one you miss: suspicion plus one.'));
  for (const id of ev) {
    const hm = sayTime(clockParts(deadline(id)).hm);
    out.push(T(`${hm}之前，${placeOf(id)}：${CLUES[id].name}。${plain(c.evidence[id].act)}`, `Before ${hm}, ${placeOf(id)}: ${CLUES[id].name}. ${plain(c.evidence[id].act)}`));
  }
  for (const k of wit) out.push(T(`${who(k)}：${plain(c.witnesses[k].why)}——去找对方谈谈，把话圆过去。`, `${who(k)}: ${plain(c.witnesses[k].why)} — go and talk them round.`));
  const sr = SRX();
  if (sr && S.ch >= sr.ch && (all || !searched())) out.push(T(`${plain(sr.who)}${sayTime(sr.at[1])}之前，回到${SUITES[sr.suite].name}，在书桌前按 E，三分钟内把 ${sr.items.length} 件证物扔出舷窗。`,
    `${plain(sr.who)} Before ${sayTime(sr.at[1])}, go back to ${SUITES[sr.suite].name} and press E at the desk: three minutes to throw the ${sr.items.length} pieces of evidence out of the porthole.`));
  if (all || pendingProbes().length) out.push(T('有人对你起了疑心，会主动来找你问话。挑一个巧妙的回答就能圆过去。', 'Someone suspects you and will come to question you. A clever answer will smooth it over.'));
  out.push(T('好感能救你：好感够高的人，会在终章替你说话。', 'Friends can save you: people who like you enough will speak up for you at the showdown.'));
  if (!all) out.push(susLine(suspicion()));
  return out;
}
const NARR = {
  ask: () => T('以后每一章的开场，都由我来念给你听吗？', 'Shall I read every chapter opening to you from now on?'),
  yes: () => T('好嘞！以后每章开头，我都念给你听。', "Lovely! I'll read every chapter opening to you."),
  no: () => T('好的。想听的时候，双击我打开朗读就行。', 'All right. Double-click me and switch reading on whenever you like.'),
  on: () => T('朗读打开啦，下一章开始我来念。', "Reading's on — I'll start with the next chapter."),
  off: () => T('朗读关掉了。', 'Reading is off.'),
  tip: () => T('小提示：双击我，打开「地图」，船上哪里都能去逛。多和大家聊聊，回答得贴心又聪明，对方的好感就会上升。好感到三颗心，对方会把心里的秘密告诉你，记在线索本的「人物」页；关键时刻，好感高的人也会站在你这边。',
    'A tip: double-click me and open the Map — you can go anywhere on the ship. Chat with people; kind, clever answers raise their trust. At three hearts they tell you their secrets, kept on the People page of your notebook — and when it matters, the ones who like you take your side.'),
};
const coverRead = new Set();
// she reads when you said yes, or the very first time (before you have been asked)
function readAloud(lines, force = false) {
  const pref = narratePref();
  if (!force && pref === 'off') return;
  narrate(lines, { onStart: () => pet?.setReading(true), onEnd: () => pet?.setReading(false) });
}
const petSpeak = (line, pose = 'wave', ms = 2600) => { pet?.react(pose, line, ms); narrate([line]); };
// her questions wait for the first-time tour, a talk, or her own reading to finish
const petBusy = () => hooks.modal() || VN.busy || narrating() || !tourSeen('mystery');
function askNarrate() {
  if (!pet || narratePref() != null || !(hooks.active && S)) return;
  if (petBusy()) { setTimeout(askNarrate, 1500); return; }   // after the tour / a talk
  narrate([NARR.ask()]);
  pet.ask(NARR.ask(), [
    { label: T('好呀', 'Yes please'), f: () => { setNarratePref('on'); petSpeak(NARR.yes(), 'cheer'); setTimeout(exploreTip, 3600); } },
    { label: T('不用了', 'No thanks'), f: () => { setNarratePref('off'); petSpeak(NARR.no(), 'wave', 3200); setTimeout(exploreTip, 4200); } },
  ]);
}
// chapter 1, once: the map, exploring, and what trust (好感) is for
function exploreTip() {
  if (!pet || !(hooks.active && S) || S.ch !== 1 || S.flags.tipExplore || narratePref() == null) return;
  if (petBusy()) { setTimeout(exploreTip, 1500); return; }   // after the tour / a talk
  S.flags.tipExplore = 1; save();
  if (narratePref() === 'on') narrate([NARR.tip()]);
  pet.ask(NARR.tip().replace('三颗心', '3♥').replace('three hearts', '3♥'), [{ label: T('知道啦', 'Got it'), f: () => stopNarrate() }]);
}
// every sentence she may ever read, in the current language: tools/pet_voice.py turns these into audio
export function petScript() {
  const keep = S, out = new Set(Object.values(NARR).map((f) => f()));
  try {
    for (let n = 0; n < CHAPTERS.length; n++) if (CHAPTERS[n]) storyLines(n).forEach((x) => out.add(x));
    for (const prof of Object.keys(PROFESSIONS)) for (let ch = 1; ch < CHAPTERS.length; ch++) {
      if (!CHAPTERS[ch]) continue;
      S = { prof, ch, flags: {}, clues: [], testimonies: [], deduce: [], clock: 0 };
      coverLines(true).forEach((x) => out.add(x));
    }
    for (let v = 0; v <= SUS_MAX + 3; v++) out.add(susLine(v));
  } finally { S = keep; }
  return [...out].filter(Boolean);
}

// ---------- the pet (小珍珠): she holds the tools; see pet.js ----------
let pet = null, petSeen = null;
const PET_ACT = {
  notebook: ['write', T('翻开线索本～', 'Opening the notebook!')],
  vision: ['magnify', T('侦探视野，启动！', 'Detective vision — on!')],
  board: ['think', T('把线索连起来想想……', "Let's connect the dots…")],
  timeline: ['watch', T('那一晚的时间，一分一秒都不能放过。', 'Every minute of that night matters.')],
  relive: ['sleep', T('闭上眼睛，回到那一晚……', 'Close your eyes… back to that night…')],
  hint: ['present', T('给你一点小提示～', 'Here is a little hint!')],
  map: ['swim', T('想去哪儿？我带路！', 'Where to? Follow me!')],
  guide: ['wave', T('我再给你讲一遍～', "I'll show you again!")],
  voice: ['write', ''],
  menu: ['wave', T('要歇一会儿吗？', 'Taking a break?')],
};
// ring icons: the painted badge when it has loaded, else a bright gold line drawing (map and guide
// have no painting, and emoji such as ☰ or 👁 vanish on the navy badge)
const GOLD = (d) => `<svg viewBox="0 0 48 48" fill="none" stroke="#ffd56e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const PET_SVG = {
  notebook: GOLD('<path d="M13 8h20a3 3 0 0 1 3 3v29H16a3 3 0 0 1-3-3z"/><path d="M13 37a3 3 0 0 1 3-3h20"/><path d="M19 15h11M19 21h11M19 27h7"/>'),
  vision: GOLD('<path d="M5 24s7-11 19-11 19 11 19 11-7 11-19 11S5 24 5 24z"/><circle cx="24" cy="24" r="5.5"/><circle cx="24" cy="24" r="1.4" fill="#ffd56e"/>'),
  board: GOLD('<rect x="7" y="10" width="34" height="27" rx="2"/><circle cx="16" cy="18" r="2.2" fill="#ffd56e"/><circle cx="32" cy="27" r="2.2" fill="#ffd56e"/><path d="M16 18l16 9" stroke="#ff8a7a"/><path d="M12 31h8M28 16h7"/>'),
  timeline: GOLD('<circle cx="24" cy="26" r="14"/><path d="M24 18v8l6 4"/><path d="M20 8h8M24 8v4"/>'),
  relive: GOLD('<rect x="9" y="8" width="30" height="32" rx="2"/><path d="M15 8v32M33 8v32"/><path d="M9 15h6M9 22h6M9 29h6M33 15h6M33 22h6M33 29h6"/><path d="M21 19l7 5-7 5z" fill="#ffd56e"/>'),
  hint: GOLD('<path d="M17 30c-3-3-5-6-5-10a12 12 0 0 1 24 0c0 4-2 7-5 10v4H17z"/><path d="M19 39h10M21 43h6"/><path d="M24 20v6"/>'),
  menu: GOLD('<path d="M12 15h24M12 24h24M12 33h24"/>'),
  map: GOLD('<path d="M6 12l11-4 14 4 11-4v28l-11 4-14-4-11 4z"/><path d="M17 8v28M31 12v28"/><path d="M21 22l3 3 4-5" stroke="#ff8a7a"/>'),
  voice: GOLD('<rect x="18" y="6" width="12" height="22" rx="6"/><path d="M12 22a12 12 0 0 0 24 0"/><path d="M24 34v8M17 42h14"/>'),
  guide: GOLD('<circle cx="24" cy="24" r="17"/><path d="M19 19a5 5 0 1 1 7 4.6c-1.3.6-2 1.6-2 3V28"/><circle cx="24" cy="34" r="1.6" fill="#ffd56e"/>'),
};
const PAINTED = ['notebook', 'vision', 'board', 'timeline', 'relive', 'hint', 'menu'];
for (const id of PAINTED) artReady(`assets/ui/icons/${id}.png`);   // load them now, not on the first double-click
const petIcon = (id) => (PAINTED.includes(id) && artReady(`assets/ui/icons/${id}.png`) ? `<img src="assets/ui/icons/${id}.png" alt="">` : PET_SVG[id] || ICON[id]);
// free exploring: her ring holds every minigame on board; she takes you to its room and opens it
const FREE_GAMES = [
  { id: 'bar', room: 'lounge', f: () => openBar(), pose: 'present', title: T('调酒', 'Mix drinks'), where: T('星光酒廊 · 阿哲', 'Starlight Lounge · Zhe'),
    text: T('照着客人的口味调一杯鸡尾酒：倒酒、加冰、摇匀，别洒了。', "Mix a cocktail to each guest's taste: pour, ice, shake — don't spill."),
    svg: '<path d="M10 10h28L24 26z"/><path d="M24 26v12M16 40h16"/><path d="M30 6l-4 8" stroke="#ff8a7a"/><circle cx="31" cy="14" r="2.5" fill="#ff8a7a" stroke="#ff8a7a"/>' },
  { id: 'kitchen', room: 'kitchen', f: () => openKitchen(), pose: 'cheer', title: T('下厨', 'Cook'), where: T('船上厨房 · 马可', "Ship's Galley · Marco"),
    text: T('跟着主厨马可切菜、下锅、装盘，赶在客人等急之前上菜。', 'Chop, fry and plate with chef Marco before the guests get impatient.'),
    svg: '<path d="M15 22a7 7 0 0 1 3-13 8 8 0 0 1 12 0 7 7 0 0 1 3 13v6H15z"/><path d="M15 33h18v6H15z"/><path d="M21 22v6M27 22v6"/>' },
  { id: 'harp', room: 'lounge', f: () => openHarp(), pose: 'present', title: T('竖琴', 'Harp'), where: T('星光酒廊 · 晨星号的竖琴', "Starlight Lounge · the Morning Star's harp"),
    text: T('拨动琴弦，跟着光点弹出一首曲子。', 'Pluck the strings and follow the lights to play a tune.'),
    svg: '<path d="M12 41V9c10 0 22 9 24 26"/><path d="M12 41h24"/><path d="M18 13v28M24 16v25M30 22v19"/>' },
  { id: 'piano', room: 'lounge', f: () => openPiano(), pose: 'cheer', title: T('钢琴', 'Piano'), where: T('星光酒廊 · 三角钢琴', 'Starlight Lounge · grand piano'),
    text: T('音符落下时按对琴键，弹完一整首拿星星。', 'Hit the keys as the notes fall and earn stars for the whole song.'),
    svg: '<rect x="6" y="14" width="36" height="22" rx="2"/><path d="M12 14v22M18 14v22M24 14v22M30 14v22M36 14v22"/><path d="M15 14v12M21 14v12M33 14v12" stroke-width="4.5"/>' },
  { id: 'waiter', room: 'dining', f: () => openWaiter(), pose: 'present', title: T('服务生', 'Wait tables'), where: T('金色穹顶餐厅', 'Golden Dome Restaurant'),
    text: T('端着托盘穿梭在餐桌之间，把菜准确送到每位客人面前。', 'Carry your tray between the tables and bring every guest the right dish.'),
    svg: '<path d="M9 31a15 15 0 0 1 30 0z"/><path d="M6 35h36"/><path d="M24 12v4"/><circle cx="24" cy="10" r="2" fill="#ffd56e"/>' },
  { id: 'spa', room: 'spa', f: () => openSpa(), pose: 'wave', title: T('SPA 护理', 'Spa facial'), where: T('SPA 水疗中心', 'SPA & Wellness'),
    text: T('给客人做一次面部护理：清洁、敷面膜、按摩，动作要轻。', 'Give a guest a facial: cleanse, mask, massage — gently.'),
    svg: '<path d="M24 38c-6-4-8-10-8-16 4 1 7 4 8 8 1-4 4-7 8-8 0 6-2 12-8 16z"/><path d="M24 30c-2-6-2-12 0-18 2 6 2 12 0 18z"/><path d="M8 40h32"/>' },
  { id: 'tidy', room: 'suite', f: () => openTidy({ owner: null }), pose: 'write', title: T('整理套房', 'Tidy a suite'), where: T('海景阳台套房', 'Sea-View Balcony Suite'),
    text: T('把散落的东西放回原位，让套房恢复整洁。', 'Put everything back where it belongs and make the suite spotless.'),
    svg: '<path d="M10 22h28l-3 18H13z"/><path d="M8 22h32"/><path d="M17 22l5-12M31 22l-5-12"/><path d="M18 29v6M24 29v6M30 29v6"/>' },
  { id: 'safe', room: 'suite_owner', f: () => openSafe(), pose: 'magnify', title: T('开保险箱', 'Crack the safe'), where: T('船东套房', "Owner's Suite"),
    text: T('转动密码盘，听着咔哒声找出密码。', 'Turn the dial and listen for the clicks to find the code.'),
    svg: '<rect x="8" y="8" width="32" height="32" rx="3"/><circle cx="24" cy="24" r="8"/><path d="M24 16v3M24 29v3M16 24h3M29 24h3"/><path d="M24 24l4-4" stroke="#ff8a7a"/>' },
  { id: 'helm', room: 'bridge', f: () => openHelm(), pose: 'swim', title: T('驾驶游轮', 'Steer the ship'), where: T('观景驾驶台', 'Bridge'),
    text: T('握住舵轮驾驶梦幻号，绕开礁石和浮冰。', 'Take the wheel of the Dreamship and steer clear of rocks and ice.'),
    svg: '<circle cx="24" cy="24" r="12"/><circle cx="24" cy="24" r="3.5"/><path d="M24 6v8M24 34v8M6 24h8M34 24h8M11 11l6 6M31 31l6 6M37 11l-6 6M17 31l-6 6"/>' },
];
let petTrip = false;
async function freeGo(g) {
  if (petTrip) return;
  const here = api.roomId?.();
  if (here !== g.room) {
    petTrip = true;
    try { await api.goRoom(g.room); } finally { petTrip = false; }
    await new Promise((r) => setTimeout(r, 450));
  }
  if (!hooks.active && !hooks.modal()) g.f();
}
function freeItems() {
  const here = api.roomId?.();
  return FREE_GAMES.map((g) => ({
    id: g.id, icon: GOLD(g.svg), title: g.title, pose: g.pose,
    text: g.text + `<br><small>📍 ${g.where}${here === g.room ? T(' · 就在这里', ' · right here') : ''}</small>`,
    line: here === g.room ? T(`${g.title}，开始！`, `${g.title} — let's go!`) : T('跟我来！我带你过去～', "Follow me! I'll take you there!"),
    f: () => freeGo(g),
  }));
}
function petItems() {
  if (!(hooks.active && S)) return freeItems();
  return hudTools().map((t) => {
    const [pose, line] = PET_ACT[t.id] || ['idle', ''];
    const none = t.id === 'hint' && !(S.hints > 0);
    return { ...t, icon: petIcon(t.id), dim: none, pose: none ? 'worry' : pose, line: none ? T('提示用完啦……再完成一章就有了！', 'No hints left… finish a chapter for another!') : line };
  });
}
function petLines() {
  if (!(hooks.active && S)) return [
    T('双击我，船上的小游戏都在这儿！', 'Double-click me — every game on board is here!'),
    T('想去酒廊听竖琴吗？', 'Fancy the harp in the lounge?'),
    T('厨房的马可今天心情很好哦。', 'Marco in the galley is in a great mood today.'),
    T('驾驶台可以亲手开船！', 'On the bridge you can steer the ship yourself!'),
    T('按 W 可以换天气～', 'Press W to change the weather!'),
  ];
  const o = objectives().find((x) => !x.d);
  return [
    o ? T(`下一步：${o.t}`, `Next: ${o.t}`) : chapterDone() ? T('这一章搞定了！去下一章吧～', 'This chapter is done — on to the next!') : '',
    T(`线索本里已经有 ${S.clues.length} 条线索了。`, `${S.clues.length} clues in the notebook so far.`),
    T('双击我，工具都在这儿哦。', 'Double-click me — the tools are all here.'),
    T('凶手一定留下了什么……', 'The killer must have left something behind…'),
    T('每个人说的话，都可能藏着破绽。', 'Every statement might hide a crack.'),
    S.ch >= 3 ? T('证词对不上的地方，时间线会标红。', 'Where stories disagree, the timeline turns red.') : '',
  ].filter(Boolean);
}
function petHidden() {
  if (narrating() && hooks.active && S) return false;   // she is reading the card to you
  if (open.size || VN.busy || RP.on || UI.title || petTrip) return true;
  if (document.querySelector('.st-comic')) return true;   // comics fill the screen
  if (!(hooks.active && S) && document.body.classList.contains('inspecting')) return true;
  if (barOpen() || kitchenOpen() || harpOpen() || waiterOpen() || spaOpen() || tidyOpen() || safeOpen() || pianoOpen() || helmOpen() || sneakOpen() || actOpen()) return true;
  if (document.getElementById('fade')?.classList.contains('on')) return true;
  const ld = document.getElementById('loader'); if (ld && +getComputedStyle(ld).opacity > 0.05) return true;
  return false;
}
// shows or hides her, and reacts to what changed since last time (new clue, deduction, suspicion…)
function petTick() {
  if (!pet) return;
  const on = !petHidden();
  pet.setVisible(on);
  if (!(hooks.active && S)) { petSeen = null; return; }
  const now = { ch: S.ch, clues: S.clues.length, ded: (S.deduce || []).length, sus: covering() ? suspicion() : 0, done: chapterDone() };
  const was = petSeen;
  if (!was || was.ch !== now.ch) { petSeen = now; return; }   // new game or new chapter: start counting afresh
  if (!on) return;                                            // react once she is back on screen
  petSeen = now;
  if (now.sus > was.sus) pet.react('worry', T('糟了……有人开始怀疑你了。', "Uh-oh… someone's getting suspicious."), 3000);
  else if (now.ded > was.ded) pet.react('cheer', T('漂亮的推理！', 'Brilliant deduction!'), 2600);
  else if (now.done && !was.done) pet.react('present', T('这一章的目标都完成啦！', 'Every objective in this chapter — done!'), 3200);
  else if (now.clues > was.clues) pet.react(Math.random() < 0.5 ? 'surprise' : 'cheer', T(`新线索！现在一共 ${now.clues} 条。`, `A new clue! ${now.clues} in all.`), 2600);
}

function showTitle() {
  closeTitle();                             // the old one must leave `open` too, or the game thinks a panel is still up
  const t = el('div', 'st-title cover');
  const saved = loadSave();
  t.innerHTML = `<h1 class="sr">${T('梦幻号 · 海上谜案', 'Dream Star · Mystery at Sea')}</h1><div class="sub">${T('第一案《竖琴弦上的血》 —— 选择你的身份，却不知道你真正是谁', 'Case One: “Blood on the Harp String” — choose who you are, without knowing who you really are')}</div>`
    + `<div class="st-lang">${['zh', 'en'].map((l) => `<button data-lang="${l}" class="${LANG === l ? 'on' : ''}">${l === 'zh' ? '中文' : 'English'}</button>`).join('')}</div>`;
  t.querySelectorAll('[data-lang]').forEach((x) => (x.onclick = () => { if (x.dataset.lang !== LANG) setLang(x.dataset.lang); }));
  const row = el('div', 'cv-btns'); t.append(row);
  const add = (txt, f, cls = 'go') => { const b = el('button', 'st-b ' + cls, txt); b.onclick = f; row.append(b); return b; };
  if (S && hooks.active) add(T('继续游戏', 'Resume'), () => closeTitle());
  else if (saved && !saved.ending) add(T(`继续探案（${CHAPTERS[saved.ch].title}）`, `Continue (${CHAPTERS[saved.ch].title})`), () => { S = saved; hooks.active = true; closeTitle(); refreshHud(); api.goRoom(CHAPTERS[S.ch].room, true); setTimeout(brief, 900); });
  const qs = loadSave(QUICK_KEY);
  if (!(S && hooks.active) && qs && !qs.ending) add(T(`继续快速体验（${CHAPTERS[qs.ch].title}）`, `Continue quick play (${CHAPTERS[qs.ch].title})`), () => { S = qs; hooks.active = true; closeTitle(); refreshHud(); api.goRoom(CHAPTERS[S.ch].room, true); setTimeout(brief, 900); });
  else add(T('⚡ 快速体验（约 15 分钟）', '⚡ Quick play (about 15 min)'), () => pickProfession('tourist'), 'go quick');
  add(T('开始新的探案', 'New investigation'), () => pickProfession());
  add(T('自由游览游轮', 'Explore the ship freely'), () => { closeTitle(); toFree(); }, '');
  const arch = loadArchive();
  if (arch.length) add(T(`📜 人物档案（${arch.length}）`, `📜 Character archive (${arch.length})`), archivePanel, '');
  // 潜行回忆: hidden until the player has seen the truth; the first time back here after an ending, it is unlocked with a little show
  const sLabel = () => (sneakOn() ? T('🎭 潜行回忆：已开启', '🎭 Sneak · That Night: on') : T('🎭 潜行回忆：已关闭', '🎭 Sneak · That Night: off'));
  const sneakBtn = () => {
    const b = add(sLabel(), () => {
      setSneakOn(!sneakOn()); b.textContent = sLabel();
      toast(sneakOn() ? T('已开启：自由游览时，甲板地图上会标出关卡', 'On: in free exploring the deck map marks the levels') : T('已关闭潜行回忆', 'Sneak · That Night is off'));
    }, '');
    return b;
  };
  if (sneakUnlocked()) sneakBtn();
  document.body.appendChild(t); UI.title = t; open.add(t);
  if (!sneakUnlocked() && arch.length) setTimeout(() => playUnlock(() => { if (UI.title === t) { const b = sneakBtn(); b.classList.add('sk-new'); } }), 700);
}
// Leave the case (progress stays saved) and keep exploring where you are;
// the room is reloaded so clue props and story-only NPC changes go away.
function toFree() {
  if (S) save();
  const was = hooks.active, id = api.roomId?.();
  hooks.active = false; S = null; refreshHud();
  if (was && id) api.goRoom(id, true);
}
// The always-visible mode switch (top-left).
function drawMode() {
  const story = !!(hooks.active && S);
  UI.mode.innerHTML = `<button class="${story ? '' : 'on'}" data-m="free">${T('🚢 自由游览', '🚢 Explore')}</button><button class="${story ? 'on' : ''}" data-m="story">${T('🔍 剧情探案', '🔍 Mystery')}</button><button class="lang" data-m="lang" title="${T('Switch to English', '切换到中文')}">${T('EN', '中')}</button><button class="lang" data-m="help" title="${T('新手引导', 'Guided tour')}">?</button>`;
  UI.mode.querySelector('[data-m=free]').onclick = () => { if (story) toFree(); };
  UI.mode.querySelector('[data-m=story]').onclick = () => { if (!story) showTitle(); };
  UI.mode.querySelector('[data-m=lang]').onclick = () => setLang(EN ? 'zh' : 'en'); // 中文 ⇄ English (reloads; the save is shared)
  UI.mode.querySelector('[data-m=help]').onclick = () => { if (!tourOpen() && !open.size) replayTour(); };
}
// ---------- guided tours (新手引导) ----------
// Each plays once, the first time its part of the game is on screen with nothing else open; the ?
// on the mode switch plays the one for where you are again. See tour.js.
const hudStep = (id, extra = '') => {
  const t = S && hudTools().find((x) => x.id === id);
  return t && { at: '.pt.on .pt-body', side: 'l', icon: artReady(`assets/ui/icons/${id}.png`) ? `<img src="assets/ui/icons/${id}.png" alt="">` : ICON[id], title: t.title, key: t.key,
    text: t.text + T('<br><small>双击小珍珠，在工具环里找到它。</small>', '<br><small>Double-click Pearl to find it in her tool ring.</small>') + extra };
};
const petStep = () => ({ at: '.pt.on .pt-body', side: 'l', icon: '<img src="assets/ui/pet/wave.png" alt="" style="object-fit:contain">', title: T('探案助手 · 小珍珠', 'Your assistant · Pearl'),
  text: T('她帮你保管所有探案工具。<b>双击她</b>，工具会围成一圈弹出来：线索本、侦探视野、推理板、时间线、回忆、提示、地图……鼠标移上去看说明，点一下就用。<br><small>单击她会和你互动，按住可以把她拖到任何地方；太久不理她，她会睡着哦。快捷键 J / V / K / T 照样能用。</small>',
    'She keeps all your detective tools. <b>Double-click her</b> and they pop out in a ring: notebook, vision, deduction board, timeline, memories, hints, the map… hover for what each does, click to use it.<br><small>Click her to say hi, drag her anywhere; ignore her too long and she dozes off. Keys J / V / K / T still work.</small>') });
function mysterySteps() {
  return [
    { title: T('欢迎登船，侦探', 'Welcome aboard, detective'), icon: '🕵',
      text: T('我是你的探案手记。这艘船上藏着一桩命案——花一分钟，我带你认识手边的探案工具。<br><small>随时按 Esc 跳过，左上角的 ? 可以再看一遍。</small>', "I'm your casebook. There is a murder hidden on this ship — give me a minute to show you your tools.<br><small>Esc skips at any time; the ? at the top left plays this again.</small>") },
    { at: '#st-clock .chp', icon: '📜', title: T('本章说明', 'Chapter briefing'),
      text: T('点章节名，随时重看这一章要做的所有事。旁边的数字是已完成的目标。', 'Click the chapter name to see everything this chapter asks of you. The number beside it shows how many objectives are done.') },
    { at: '#st-goal', icon: '🎯', title: T('当前目标', 'Current objective'),
      text: T('不知道下一步做什么？看这里。目标完成后会自动换成下一个。', 'Not sure what to do next? Look here. It moves on by itself when you finish one.') },
    { at: '#st-clock .tm', icon: '🕰', title: T('船上时间', 'Ship time'),
      text: T('现在几点、航行到第几天。四处走动时时间在流逝，对话和翻看线索本时会暂停。', 'The hour and the day of the voyage. Time passes while you walk around and stops while you talk or read.') },
    covering() && { at: '#st-clock .st-sus', icon: '🩸', title: T('嫌疑', 'Suspicion'),
      text: T('你有不能说的秘密。证据被人发现、回答露了马脚，嫌疑都会上升——到上限就会在终章被当众识破。', 'You have a secret. Found evidence and careless answers raise it — reach the limit and you are exposed at the showdown.') },
    petStep(),
    { at: '#roomhud .keys', icon: '🎮', title: T('走动和环顾', 'Moving around'),
      text: T('W S 前进后退，A D 转身，按住 Shift 奔跑；拖动鼠标环顾四周。走近乘客或发光的物品，按 E 交谈、调查。', 'W S to walk, A D to turn, hold Shift to run; drag the mouse to look around. Walk up to a passenger or a glowing object and press E.') },
    { at: '#st-mode [data-m=help]', icon: '❓', title: T('想再看一遍？', 'Want to see this again?'), last: T('开始探案！', 'Start investigating!'),
      text: T('点这个问号，随时重看引导。现在，去和乘客们聊聊吧。', 'Click this question mark to replay the tour. Now go and talk to the passengers.') },
  ].filter(Boolean);
}
const freePetStep = () => ({ at: '.pt.on .pt-body', side: 'l', icon: '<img src="assets/ui/pet/wave.png" alt="" style="object-fit:contain">', title: T('小珍珠 · 你的向导', 'Pearl · your guide'),
  text: T('<b>双击她</b>，船上所有小游戏会围成一圈：调酒、下厨、竖琴、钢琴、服务生、SPA、整理套房、开保险箱、驾驶游轮。点一个，她就游在前面带你过去，直接开玩。<br><small>单击她会和你打招呼，按住可以拖到任何地方。</small>',
    '<b>Double-click her</b> and every game on board pops out in a ring: drinks, cooking, harp, piano, waiting tables, the spa, tidying, the safe and the ship’s wheel. Pick one and she swims ahead to take you there.<br><small>Click her to say hi; drag her anywhere.</small>') });
const freeSteps = () => [
  { title: T('嗨，欢迎来到梦幻之星号！', 'Hi, welcome to the Dream Star!'), icon: '🚢',
    text: T('我是小海鸥，船上的向导。自由游览没有任务，也没有时间限制——想去哪儿就去哪儿。', "I'm Gull, your guide. Free exploring has no tasks and no clock — go wherever you like.") },
  freePetStep(),
  { at: '#st-mode', icon: '🔀', title: T('模式切换', 'Modes'),
    text: T('「自由游览」和「剧情探案」随时切换；EN / 中 切换语言；? 再看一遍引导。', 'Switch between Explore and Mystery at any time; EN / 中 changes the language; ? replays this tour.') },
  { at: '#status', icon: '☀️', title: T('天气与航程', 'Weather and distance'), key: 'W',
    text: T('按 W 换一种天气，数字键 1~9 直接选：晴天、暴雨、极光……', 'Press W for new weather, or 1–9 to pick one: sunshine, storms, aurora…') },
  { at: '#help', icon: '⌨️', title: T('航行操作', 'Sailing controls'),
    text: T('← → 调船速，空格暂停，X 抛锚，C 切换视角，滚轮拉近拉远。', '← → for speed, Space to pause, X to drop anchor, C to change the camera, wheel to zoom.') },
  { icon: '👆', title: T('登上游轮', 'Go aboard'),
    text: T('点一下游轮看它的详细介绍，再点「走进船舱」就能上船逛。', 'Click the ship to read about it, then press “Step inside” to go aboard.') },
  { at: '#vol-btn', icon: '🔊', title: T('音量', 'Volume'), last: T('出发！', 'Off we go!'),
    text: T('点右上角的 🔊，音乐、音效、人声分开调，点小喇叭静音。', 'Tap 🔊 at the top right: music, sound effects and voices each have their own slider; click a speaker to mute.') },
];
const roomSteps = () => [
  { at: '#room-name', icon: '📍', title: T('你在这里', 'You are here'), text: T('当前所在的舱室。', 'The room you are in.') },
  !tourSeen('mystery') && { at: '#open-map', icon: '🗺', title: T('船舱地图', 'Deck map'), key: 'M', text: T('整艘船的平面图，点一个舱室就能过去。', 'The whole ship; click a room to go there.') },
  { at: '#exit-room', icon: '⛵', title: T('返回游轮', 'Back to the voyage'), key: 'Esc', text: T('回到海上，从外面看整艘船。', 'Back out to sea, to see the whole ship.') },
  !tourSeen('mystery') && { at: '#roomhud .keys', icon: '🎮', title: T('走动和环顾', 'Moving around'), text: T('W S 前进后退，A D 转身，按住 Shift 奔跑；拖动鼠标环顾四周。', 'W S to walk, A D to turn, hold Shift to run; drag the mouse to look around.') },
  { icon: '🎲', title: T('船上的小游戏', 'Games on board'), last: T('去逛逛！', 'Go explore!'),
    text: T('双击小珍珠可以直接挑一个小游戏。也可以自己走走：走近乘客按 E 打招呼。吧台的阿哲教你调酒，厨房的马可教你下厨，酒廊有钢琴和竖琴，还有 SPA、驾驶台……到处走走找找吧。', 'Double-click Pearl to pick a game straight away — or wander: walk up to someone and press E. Zhe at the bar teaches cocktails, Marco lets you cook, the lounge has a piano and a harp, and there is a spa, the bridge… go and find them.') },
].filter(Boolean);

let tourCalm = 0;
function screenBusy() {
  if (open.size || VN.busy || RP.on || hooks.modal?.() || document.hidden) return true;
  if (document.getElementById('fade')?.classList.contains('on')) return true;
  const ld = document.getElementById('loader'); if (ld && +getComputedStyle(ld).opacity > 0.05) return true;
  const lg = document.getElementById('loading'); if (lg && lg.offsetParent && +getComputedStyle(lg).opacity > 0.05) return true;
  return false;
}
function tourTick() {
  if (tourOpen() || screenBusy()) { tourCalm = 0; return; }
  if (++tourCalm < 2) return;               // wait for the screen to settle (cards often follow a moment later)
  const inRoom = document.body.classList.contains('in-room');
  if (hooks.active && S) {
    if (!inRoom) return;
    if (!tourSeen('mystery')) { runTour('mystery', mysterySteps(), { guide: 'mystery', onDone: toolsShown }); return; }
    // tools that unlock later get a one-step introduction the first time they appear
    for (const id of ['timeline', 'relive']) {
      const st = hudStep(id, T('<br><small>✨ 新工具解锁</small>', '<br><small>✨ New tool unlocked</small>'));
      if (st && !tourSeen('tool:' + id)) { pet?.react('cheer', T(`新工具：${st.title}！`, `New tool: ${st.title}!`)); runTour('tool:' + id, [st], { guide: 'mystery' }); return; }
    }
  } else if (!UI.title) {
    if (inRoom) { if (!tourSeen('room')) { runTour('room', roomSteps(), { guide: 'free' }); return; } }
    else if (!tourSeen('free') && !document.body.classList.contains('inspecting')) { runTour('free', freeSteps(), { guide: 'free', onDone: () => tourMark('pet:free') }); return; }
    if (tourSeen('free') && !tourSeen('pet:free') && document.querySelector('.pt.on')) runTour('pet:free', [freePetStep()], { guide: 'free' });
  }
}
// the full tour already introduced every tool on the HUD: don't announce those again later
function toolsShown() { for (const id of ['timeline', 'relive']) if (S && hudTools().some((x) => x.id === id)) tourMark('tool:' + id); }
function replayTour() {
  const inRoom = document.body.classList.contains('in-room');
  if (hooks.active && S) { if (inRoom) runTour('mystery', mysterySteps(), { guide: 'mystery', onDone: toolsShown }); else toast(T('进入船舱后才能看探案引导', 'The tour starts once you are inside the ship')); }
  else if (inRoom) { tourReset(['room']); runTour('room', roomSteps(), { guide: 'free' }); }
  else runTour('free', freeSteps(), { guide: 'free', onDone: () => tourMark('pet:free') });
}

function closeTitle() { if (UI.title) { open.delete(UI.title); UI.title.remove(); UI.title = null; } }

// The role draw: every role is a card on a curved, sliding row with a pointer above the middle.
// "Spin" sends the row spinning — a tick each time a card passes the pointer — and it slows to a
// stop on a random card: that is who you are. The card turns over and comes forward so you can
// read its back, then you board as that person. (Hidden roles stay hidden — that is the game.)
function pickProfession(forced = null) {   // forced: the quick run always lands on this role
  const t = UI.title;
  t.classList.remove('cover');
  const keys = Object.keys(PROFESSIONS), N = keys.length;
  t.innerHTML = T('<h1>抽取你的身份</h1><div class="sub">命运替你决定你是谁。按下「转动」，指针停在哪张卡片上，你就是那个人。</div>', '<h1>Draw your role</h1><div class="sub">Fate decides who you are. Press "Spin" — whoever the pointer stops on, that is you.</div>');
  const stage = el('div', 'st-spin');
  stage.innerHTML = '<div class="ptr"></div><div class="row"></div>';
  const row = stage.querySelector('.row');
  const cards = keys.map((k) => {
    const p = PROFESSIONS[k];
    const [role, nm] = p.name.includes(' · ') ? p.name.split(' · ') : [p.name, ''];
    const pf = p.npc ? PROFILE[p.npc] : null, img = `assets/portraits/${p.npc || 'sailor'}.png`;
    const c = el('div', 'st-sc', `<div class="in">
      <div class="fr"><div class="hd"><img src="${img}" alt=""><b>${nm || role}</b></div><div class="ph"><img src="${img}" alt=""></div><div class="ft">${nm ? role : T('普通乘客', 'A passenger')}</div></div>
      <div class="bk"><b>${nm || role}</b><small>${nm ? role : ''}${pf ? ` · ${pf.age} · ${pf.from}` : ''}</small><p>${p.pitch}</p>
        <p class="n">${T('你的里身份要在航程中自己发现。', 'Your hidden role is yours to discover during the voyage.')}</p></div></div>`);
    c.dataset.k = k; c.dataset.nm = nm || role;
    row.append(c);
    return c;
  });
  let pos = 0, spinning = false, raf = 0;
  const wrap = (o) => ((o % N) + N + N / 2) % N - N / 2;                 // −N/2 … N/2: the row loops round
  const place = () => cards.forEach((c, i) => {
    const o = wrap(i - pos), a = Math.abs(o);
    c.style.transform = `translateX(${o * 150}px) translateZ(${-a * 70}px) rotateY(${-o * 16}deg) translateY(${a * a * 6}px)`;
    c.style.opacity = a > 3.2 ? 0 : 1 - a * 0.16;
    c.style.zIndex = 100 - Math.round(a * 10);
    c.classList.toggle('mid', a < 0.5);
  });
  place();
  const btns = el('div', 'st-spin-btns');
  const go = el('button', 'st-b go big', T('🎲 转动', '🎲 Spin'));
  const back = el('button', 'st-b', T('返回', 'Back')); back.onclick = () => { cancelAnimationFrame(raf); showTitle(); };
  const redo = el('button', 'st-b', T('🎲 重新抽取', '🎲 Draw again')); redo.style.display = 'none';
  const spin = () => {
    if (spinning) return;
    spinning = true; go.disabled = true; redo.style.display = 'none';   // no sound on pressing spin, only the ticks
    const pick = forced ? keys.indexOf(forced) : Math.floor(Math.random() * N);
    const from = pos, dist = 3 * N + ((pick - from) % N + N) % N || 3 * N;  // three loops, then the pick
    const dur = 4200 + Math.random() * 900, t0 = performance.now();
    let last = Math.round(from);
    const ease = (x) => 1 - Math.pow(1 - x, 3.2);
    const step = (now) => {
      const x = Math.min(1, (now - t0) / dur);
      pos = from + dist * ease(x); place();
      const cur = Math.round(pos);
      if (cur !== last) { last = cur; play('spinTick', { vol: 0.6, gap: 25, rate: 1.04 - x * 0.08 }); }   // a music-box note per card past the pointer
      if (x < 1) { raf = requestAnimationFrame(step); return; }
      pos = Math.round(pos); place();
      const won = cards[((pos % N) + N) % N];
      setTimeout(() => {
        play('spinWin', { vol: 0.9 });
        stage.classList.add('done'); won.classList.add('won');            // the chosen card turns over and comes forward
        go.textContent = `${T('以这个身份登船：', 'Board as ')}${won.dataset.nm}`; go.disabled = false;
        go.onclick = () => startCase(won.dataset.k, !!forced);
        redo.style.display = forced ? 'none' : ''; spinning = false;
      }, 350);
    };
    raf = requestAnimationFrame(step);
  };
  go.onclick = spin;
  redo.onclick = () => {                                                  // turn the card back, then spin again
    stage.classList.remove('done'); cards.forEach((c) => c.classList.remove('won'));
    go.textContent = T('🎲 转动', '🎲 Spin'); go.onclick = spin;
    setTimeout(spin, 450);
  };
  btns.append(go, redo, back);
  t.append(stage, btns);
}

function startCase(k, quick = false) {
  S = { prof: k, ch: 1, clues: [], talked: {}, testimonies: [], flags: {}, trust: {}, clock: chapterClock(1) };
  if (quick) { S.quick = true; S.hints = 3; }   // a short run: a few hints up front
  hooks.active = true; save();
  closeTitle();
  playComic('opening').then(() => card({ kicker: T('你的表身份', 'Your role'), title: PROFESSIONS[k].name, body: [PROFESSIONS[k].pitch, T('你的里身份：<b>？？？</b> —— 它藏在这趟航程的某个角落。留意你的日记、你的口袋，和别人看你的眼神。', 'Your hidden role: <b>???</b> — it is hidden somewhere on this voyage. Watch your diary, your pockets, and the way people look at you.')], button: T('登船', 'Board the ship') }, () => playChapter(1)));
}

// ---------- entry ----------
export function initStory(a) {
  api = a;
  const st = el('style'); st.textContent = PET_CSS + CSS + REL_CSS + COMIC_CSS + OBSERVE_CSS + DECO_CSS + DEDUCE_CSS + SUMMARY_CSS + REPLAY_CSS + MEMORY_ACTS_CSS + TL_CSS + STAMP_CSS + LIES_CSS + TOUR_CSS; document.head.append(st);
  UI.hud = el('div'); UI.hud.id = 'st-hud'; document.body.append(UI.hud);
  UI.toast = el('div', 'st-toast'); document.body.append(UI.toast);
  UI.clock = el('div'); UI.clock.id = 'st-clock'; document.body.append(UI.clock);
  UI.mode = el('div'); UI.mode.id = 'st-mode'; document.body.append(UI.mode); drawMode();
  UI.goal = el('div'); UI.goal.id = 'st-goal'; UI.goal.style.display = 'none'; UI.goal.onclick = () => { if (S && !open.size) brief(); }; document.body.append(UI.goal);
  setInterval(tourTick, 1200);
  pet = createPet({ onClick: () => { if (narrating()) { stopNarrate(); return true; } return false; }, items: petItems, idleLines: petLines, clickLines: () => (hooks.active && S ? null : [
    ['wave', T('嗨～双击我，带你去玩小游戏！', "Hi! Double-click me and I'll take you to a game!")],
    ['cheer', T('今天的海风好舒服～', 'What a lovely sea breeze today!')],
    ['swim', T('这艘船我熟，想去哪儿都行！', 'I know this ship by heart — anywhere you like!')],
    ['surprise', T('哇！别突然戳我啦！', "Eek! Don't poke me like that!")],
  ]) });
  setInterval(petTick, 400);
  let ticks = 0;
  setInterval(() => {
    if (!hooks.active || !S || open.size || RP.on || document.hidden) return; // paused in menus, cards and conversations
    S.clock = (S.clock ?? chapterClock(S.ch)) + 0.5; drawClock();
    if (++ticks % 20 === 0) save();
    if (ticks % 2 === 0) coverTick();
    if (UI.goal?.style.display !== 'none') placeGoal();
  }, 1000);
  wireHooks();
  addEventListener('keydown', (e) => {
    if (VN.busy && open.has(VN.el) && [...open].at(-1) === VN.el) {
      if (['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) vnAdvance(); return; }
      const d = /^Digit([1-9])$/.exec(e.code); if (d && VN.pick) { const b = VN.el.querySelectorAll('.vn-opt')[d[1] - 1]; if (b) b.click(); e.stopImmediatePropagation(); return; }
    }
    if (e.code === 'KeyJ' && hooks.active && S && !open.size) { notebook(); e.preventDefault(); }
    else if (e.code === 'KeyK' && !e.repeat && hooks.active && S && !open.size) { board(); e.preventDefault(); }
    else if (e.code === 'KeyT' && !e.repeat && hooks.active && S && !open.size) { timeline(); e.preventDefault(); }
    else if (e.code === 'KeyV' && !e.repeat && hooks.active && S && !open.size) { vision(); e.preventDefault(); }
    else if (e.code === 'Escape' && open.size) {
      const top = [...open].at(-1);
      if (top._close) top._close();
      else if (top.dataset?.esc) { top.remove(); open.delete(top); afterProgress(); }
      e.stopImmediatePropagation();
    }
  }, true);
  showTitle();
}

// for checking the end-of-case roll on its own (127.0.0.1 test page)
export { caseRoll, playChapter };
