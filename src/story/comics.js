// Motion comics (有声漫画): an opening after you draw your role, and an ending after the final vote.
// Every panel is a 2D illustration animated by LibTV (assets/comics/<id>.mp4, poster <id>.jpg),
// read by a narrator (assets/audio/comic/<lang>/<id>.mp3) with a subtitle, over its own music.
// The last panel of an ending is your role card: your character's 2D portrait and their own last line.
// See 漫画/漫画剧本.md for the prompts and the LibTV node of every image and clip.
import { T } from '../i18n.js';
import { play as sfxPlay } from '../sfx.js';

// a panel keeps both languages: Chinese players see the Chinese line with the English one in small type beneath
// extra (films only): grade — colour look ('night' | 'grey' | 'warm'); amb — an ambience loop from assets/audio/amb
// (null stops it); shots — [[at, scale, x%, y%]] hard cuts to a closer framing of the same clip at that fraction of
// it (a "camera" punching in); sfx — [[name, at, vol]] sound effects at that fraction of the panel
const P = (id, zh, en, extra) => ({ id, text: T(zh, en), zh, en, ...extra });
// a black time card ("二十年前") and the title card that closes the opening
const TC = (zh, en, extra) => ({ id: 'tc', time: true, zh, en, dur: 1800, ...extra });

export const COMICS = {
  // pace: the narration speed (pitch kept); clipRate: the clips' own speed — the opening moves a little quicker
  // movie: a finished 3D film (assets/film/<movie>_<lang>.mp4, picture, music, voice and subtitles in one file,
  // made by 开场3D/trailer.py); the panels below are only the fallback if it cannot play
  opening: { movie: 'opening', music: 'comic_opening', film: true, pace: 1.1, clipRate: 1.15, panels: [
    TC('二十年前', 'Twenty years ago', { amb: 'rain', sfx: [['thunder', 0.3, 0.7]] }),
    P('op1', '二十年前，一个风暴夜。客轮晨星号，沉入了大海。', 'Twenty years ago, on a night of storms, the liner Morning Star went down.',
      { grade: 'night', shots: [[0, 1, 50, 50], [0.5, 1.55, 32, 45]], sfx: [['thunder', 0.12, 0.8]] }),
    P('op2', '三号救生艇的锁扣被人锁死。四十七个人，再也没有回来。', 'The release gear of lifeboat number three had been locked. Forty-seven people never came home.',
      { grade: 'night', shots: [[0, 2, 48, 62], [0.3, 1, 50, 50]], sfx: [['latch', 0.06, 1]] }),   // close on the padlock, then wide: the life jackets
    P('op3', '法庭说那是一场意外。可活下来的人，谁都没有忘记。', 'The court called it an accident. But not one of the survivors ever forgot.',
      { grade: 'grey', amb: 'sea', shots: [[0, 1, 50, 50], [0.5, 1.6, 30, 58]], sfx: [['gavel', 0.03, 0.7]] }),
    TC('二十年后', 'Twenty years later', { amb: null, dur: 1600, sfx: [['pageFlip', 0.4, 0.8]] }),
    P('op4', '二十年后，你收到了一封烫金的邀请函。', 'Twenty years later, a gold-edged invitation arrives in your hands.',
      { grade: 'warm', amb: 'rain', ambVol: 0.4, shots: [[0, 1, 50, 50], [0.5, 1.8, 54, 52]], sfx: [['pageFlip', 0.1, 0.6]] }),
    P('op5', '梦幻号首航，无尽海洋航线。署名：船东，维克多。', 'The maiden voyage of the Dream Star, on the Endless Ocean route. Signed: Victor, the owner.',
      { grade: 'warm', amb: 'sea', shots: [[0, 1, 50, 50], [0.55, 1.7, 62, 74]] }),
    P('op6', '港口里，乘客们一个接一个，走上了舷梯。', 'At the harbour, one by one, the passengers climb the gangway.',
      { grade: 'warm', shots: [[0, 1, 50, 50], [0.5, 1.6, 48, 62]], sfx: [['horn', 0.08, 0.6]] }),
    P('op7', '船东举起香槟：欢迎各位，登上梦幻号。', 'The owner raises his champagne: welcome, all of you, aboard the Dream Star.',
      { grade: 'warm', amb: null, shots: [[0, 1, 50, 50], [0.45, 1.7, 52, 30]], sfx: [['glass', 0.72, 0.8]] }),
    P('op8', '每个人都带着一个秘密登船。而你，也是其中之一。', 'Everyone came aboard with a secret. And you are one of them.',
      { grade: 'night', amb: 'sea', shots: [[0, 1, 50, 50], [0.5, 1.45, 32, 70]] }),
    { id: 'title', title: true, dur: 3800 },
  ] },
  // why you could not remember who you were: the mermaid's song. Played just before the 记忆苏醒 card
  // (chapter 5; chapter 6 for the captain). Stills only (assets/comics/mm*.jpg, from Dola AI).
  siren: { movie: 'siren', music: 'comic_siren', film: true, panels: [
    P('mm1', '登船那晚，梦幻号驶出港口。漆黑的海面上，忽然飘来一阵歌声。', 'On the night we sailed, the Dream Star left the harbour. Across the black water, a song came drifting.'),
    P('mm2', '礁石上，一条美人鱼在唱歌。晨星号沉没的那片海，她守了整整二十年。', 'On a rock, a mermaid was singing. She has kept watch over the sea where the Morning Star went down for twenty years.'),
    P('mm3', '听见歌声的人，一个接一个睡着了。', 'One by one, everyone who heard the song fell asleep.'),
    P('mm4', '醒来时，关于自己是谁的那一部分，被歌声留在了海上。', 'When they woke, the part of them that knew who they were had been left out on the sea.'),
    P('mm5', '她不要复仇，她要真相：每个人都得用自己的眼睛，重新看清这艘船。', 'She did not want revenge. She wanted the truth: everyone had to see this ship again, with their own eyes.'),
    P('mm6', '今夜，歌声再一次响起。被带走的记忆，一片一片，回到了你身上。', 'Tonight the song rises again, and the memories it took come back to you, piece by piece.'),
    { id: 'card', text: T('歌声停了。你想起了自己是谁。', 'The song stops. You remember who you are.'), card: true },
  ] },
  // what really happened on the Morning Star, and why the five had to act on this voyage.
  // Played once, when you close the bottle close-up in chapter 6. Stills only (assets/comics/mt*.jpg, from Dola AI).
  morningstar: { music: 'comic_opening', film: true, panels: [
    P('mt1', '二十年前，维克多给珍珠「美人鱼之泪」投了天价保险，又把它偷偷藏进了三号救生艇。', 'Twenty years ago, Victor insured his pearl, the Mermaid’s Tear, for a fortune — then hid it in lifeboat number three.'),
    P('mt2', '风暴来时，只要放下那艘艇，珍珠就会露馅。他命令水手长：锁死它。', 'When the storm came, lowering that boat would give the pearl away. He gave the bosun an order: lock it.'),
    P('mt3', '四十七个人，被挡在了锁住的救生艇前。', 'Forty-seven people were left standing before a locked lifeboat.'),
    P('mt4', '听证会上，二副爱德华照船东的意思作了伪证。罪名，落到了水手长头上。', 'At the hearing, the second officer, Edward, lied under oath as the owner wished. The blame fell on the bosun.'),
    P('mt5', '保险公司赔了钱。而那颗「沉入海底」的珍珠，一直锁在他自己的保险箱里。', 'The insurers paid. And the pearl that "went down with the ship" sat in his own safe all along.'),
    P('mt6', '上诉三次，三次驳回。重审的最后期限，就在这次航程结束那天——只有维克多死了，这个案子才会重新被翻开。', 'Three appeals, three refusals. The last day for a retrial is the day this voyage ends — only Victor’s death would force the case open again.'),
    P('mt7', '对爱德华，他们要的不是命，是一份当着录音机说出的供词。「意外落水」，只是逼他开口的筹码。', 'From Edward they wanted not his life but a confession, spoken into a tape recorder. The "accidental fall" was only there to make him talk.'),
  ] },
  // you were one of the killers, and no one found you out
  hidden: { movie: 'hidden', music: 'comic_success', film: true, panels: [
    P('hd1', '冰川上的表决结束了。没有一根手指，指向你。', 'The vote on the ice is over. Not one finger points at you.'),
    P('hd2', '报告上写着：一场意外，或是一个早已逃走的人。', 'The report says: an accident, or someone long since fled.'),
    P('hd3', '只有你知道，这一切，是从二十年前开始的。', 'Only you know that all of this began twenty years ago.'),
    P('hd4', '你把最后一件证据，攥在了掌心。', 'You close your hand around the last piece of evidence.'),
    P('hd5', '船驶出冰川，海面平静得，像什么都没有发生过。', 'The ship sails out of the ice, the sea as calm as if nothing ever happened.'),
    { id: 'card', text: T('真相沉回了海底。只有你知道。', 'The truth sinks back to the bottom of the sea. Only you know.'), card: true },
  ] },
  // you were one of the killers, and they found you out
  exposed: { movie: 'exposed', music: 'comic_fail', film: true, panels: [
    P('ex1', '冰川上，有人站了出来，指向了你。', 'On the ice, someone steps forward and points at you.'),
    P('ex2', '你留下的破绽，被一件一件摆上了桌。', 'The traces you left are laid on the table, one by one.'),
    P('ex3', '所有人的目光，都转向了你。', 'Every eye turns to you.'),
    P('ex4', '被带走的时候，你回头看了一眼大海。', 'As they lead you away, you look back once at the sea.'),
    P('ex5', '二十年前的名字，终于被重新念起。', 'The names from twenty years ago are spoken aloud at last.'),
    { id: 'card', text: T('藏了二十年的秘密，在冰川上浮出了水面。', 'A secret kept for twenty years rises to the surface on the ice.'), card: true },
  ] },
  // you investigated, and named the killers
  solved: { movie: 'solved', music: 'comic_success', film: true, panels: [
    P('sv1', '冰川上，你摊开了线索本。', 'On the ice, you open your notebook.'),
    P('sv2', '五个人，一场复仇。断电的九十秒，是他们写好的剧本。', 'Five people, one revenge. The ninety seconds of darkness were a script they had written.'),
    P('sv3', '船长摘下帽子：二十年前的伪证，和风暴夜的那一推。', 'The captain takes off his cap: the false testimony twenty years ago, and the push on the night of the storm.'),
    P('sv4', '被锁死的救生艇，终于有了名字。', 'The locked lifeboat finally has a name.'),
    P('sv5', '你把那张悼念照，放回了基座上。', 'You set the memorial photograph back on its pedestal.'),
    { id: 'card', text: T('四十七个人，终于被看清。', 'Forty-seven people, seen clearly at last.'), card: true },
  ] },
  // you investigated, and named the wrong people
  lost: { movie: 'lost', music: 'comic_fail', film: true, panels: [
    P('ls1', '你指错了人。', 'You named the wrong people.'),
    P('ls2', '被带走的人回头看你；真正的凶手，低下了头。', 'The one led away looks back at you; the real killer lowers their head.'),
    P('ls3', '漂流瓶里的计划，还在继续。', 'The plan in the bottle goes on.'),
    P('ls4', '风把邀请函，吹进了海里。', 'The wind carries the invitation into the sea.'),
    P('ls5', '梦幻号驶进了浓雾。', 'The Dream Star sails into the fog.'),
    { id: 'card', text: T('这一次，没有人看清这艘船。', 'This time, no one saw the ship clearly.'), card: true },
  ] },
};

// which 2D portrait stands on your role card (漫画立绘)
export const CARD_ART = { bartender: 'zhe', saree: 'priya', musician: 'carlos', elder: 'hamid', captain: 'captain', chef: 'marco', wine: 'ella', tourist: 'tourist' };

// ---------- the player ----------
// playComic('opening' | 'hidden' | 'exposed' | 'solved' | 'lost', { card: { art, name, line, epi } }) → Promise
// Panels play one after another: the clip (or its still, gently drifting, if the clip is missing),
// the narration and the subtitle; a panel lasts as long as the clip or the narration, whichever is longer.
// Click / Space / → goes to the next panel at once; "Skip" (or Esc) ends the comic.
// A comic marked film: true plays as one short film: panels dissolve into each other with no pause,
// no page dots or "click to continue", and clicks do nothing — only Skip / Esc end it early.
const LANG_DIR = T('zh', 'en');
const settings = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
export function playComic(kind, opts = {}) {
  const C0 = COMICS[kind];
  if (!C0) return Promise.resolve();
  // a finished 3D film plays instead of the panels; a role card that ends the comic still follows it
  if (C0.movie && !opts.panels) {
    return playMovie(C0.movie).then((ok) => {
      if (!ok) return playComic(kind, { ...opts, panels: true });
      const rest = [...(opts.extra || []), ...C0.panels.filter((p) => p.card)];         // the text pages, then the role card
      return rest.length ? playComic(kind, { ...opts, extra: [], panels: rest }) : undefined;
    });
  }
  // opts.extra: text-only panels ({ note, kicker, text }) told after the second panel — no art or voice needed
  const C1 = Array.isArray(opts.panels) ? { ...C0, panels: opts.panels } : C0;               // only these panels (the card after a film)
  const C = opts.extra?.length ? { ...C1, panels: [...C1.panels.slice(0, 2), ...opts.extra, ...C1.panels.slice(2)] } : C1;
  return new Promise((done) => {
    const mus = settings('dreamship.music', {}), voi = settings('dreamship.voice', {}), fx = settings('dreamship.sfx', {});
    const musicVol = mus.muted ? 0 : (mus.volume ?? 0.6) * 0.8, voiceVol = voi.muted ? 0 : (voi.volume ?? 1);
    const ambVol = fx.muted ? 0 : (fx.volume ?? 0.8) * 0.55;
    if (window.__music) window.__music.duck = 0;                                           // the game's own music steps aside
    const bgm = new Audio(`assets/audio/bgm/${C.music}.mp3`); bgm.loop = true; bgm.volume = 0; bgm.play().catch(() => {});
    let fadeT = setInterval(() => { bgm.volume = Math.min(musicVol, bgm.volume + 0.04); if (bgm.volume >= musicVol) clearInterval(fadeT); }, 80);
    // films are shown as cinema: 2.39:1 black bars, film grain, a colour grade, bilingual subtitles in the lower bar
    const o = document.createElement('div'); o.className = 'st-comic' + (C.film ? ' film' : '');
    o.innerHTML = `<div class="stage"><div class="bar t"></div><div class="bar b"></div><div class="grain"></div><div class="sub"></div></div>
      <div class="dots">${C.panels.map(() => '<i></i>').join('')}</div>
      <button class="skip">${T('跳过 ⏭', 'Skip ⏭')}</button><div class="tap">${T('点击画面继续', 'Click to continue')}</div>`;
    document.body.append(o);
    setTimeout(() => o.classList.add('on'), 30);
    const stage = o.querySelector('.stage'), sub = o.querySelector('.sub'), dots = [...o.querySelectorAll('.dots i')];
    const under = o.querySelector('.bar.t');                                                // frames go beneath the bars, grain and subtitle
    let frame = null;
    let i = -1, voice = null, ended = false, gen = 0;
    let timers = [];
    // every timer belongs to the panel that set it; moving on cancels them all, and any callback
    // that still slips through checks its panel number (gen) first. (Before, panel 1's 9-second
    // safety timer fired during panel 2 and skipped it after a flash, cutting off its narration.)
    const later = (f, ms) => { const g = gen; timers.push(setTimeout(() => { if (g === gen && !ended) f(); }, ms)); };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
    const GAP = C.film ? 0 : 2000; // a pause after each page before the next one turns by itself (films flow straight on)
    const stopVoice = () => { if (voice) { voice.onended = null; voice.pause(); voice = null; } };
    // ambience under the film (rain, the sea): one loop at a time, cross-faded when a panel asks for another
    const ambs = new Map();
    const fadeTo = (a, v, then) => {
      clearInterval(a.__f);
      a.__f = setInterval(() => { const d = v - a.volume; if (Math.abs(d) < 0.03) { a.volume = v; clearInterval(a.__f); then?.(); } else a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(d) * 0.03)); }, 50);
    };
    const setAmb = (name, vol = 1) => {
      ambs.forEach((a, k) => { if (k !== name) fadeTo(a, 0, () => a.pause()); });
      if (!name) return;
      let a = ambs.get(name);
      if (!a) { a = new Audio(`assets/audio/amb/${name}.mp3`); a.loop = true; a.volume = 0; ambs.set(name, a); }
      a.play().catch(() => {}); fadeTo(a, ambVol * vol);
    };
    // the narration files carry about 1.3 s of silence before the words and 1.7 s after them; films skip both
    // (measured once per file, in the background, while the earlier panels play)
    const trims = {};
    const measure = (src) => fetch(src).then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 8000, 8000).decodeAudioData(b)).then((buf) => {
      const d = buf.getChannelData(0), sr = buf.sampleRate; let a = 0, z = d.length - 1;
      while (a < d.length && Math.abs(d[a]) < 0.02) a++;
      while (z > a && Math.abs(d[z]) < 0.02) z--;
      if (z > a) trims[src] = { from: Math.max(0, a / sr - 0.12), to: Math.min(buf.duration, z / sr + 0.25) };
    }).catch(() => {});
    if (C.film) C.panels.forEach((p) => { if (!p.time && !p.title && !p.note && !p.card) measure(`assets/audio/comic/${LANG_DIR}/${p.id}.mp3`); });
    const pace = C.pace || 1;
    const say = (src, then, onLen) => {                                                     // one narration clip; then() when it ends (or fails)
      stopVoice(); const a = new Audio(src); a.volume = voiceVol; a.playbackRate = a.defaultPlaybackRate = pace; voice = a; const g = gen;
      const tr = C.film ? trims[src] : null;
      a.onloadedmetadata = () => {
        if (tr) a.currentTime = tr.from;
        if (onLen && g === gen && isFinite(a.duration)) onLen(((tr ? tr.to : a.duration) - (tr ? tr.from : 0)) / pace);
      };
      const fin = () => { if (voice === a && g === gen) { voice = null; if (tr) a.pause(); then(); } };
      a.onended = fin; a.onerror = fin;
      if (tr) a.ontimeupdate = () => { if (a.currentTime >= tr.to) fin(); };
      // if the browser refuses to start the voice, don't rush past the line: give it reading time
      a.play().catch(() => later(fin, 4500));
    };
    // the subtitle: Chinese with the English beneath in small type (an English game shows English only)
    const subtitle = (p) => (p.zh && LANG_DIR === 'zh' && C.film ? `${p.zh}<small>${p.en}</small>` : p.text || '');
    // the panel's own clock (0 → 1 through its clip, or through its set length) drives its camera cuts and sounds
    const direct = (p, clock, cam) => {
      const shots = p.shots || [], sfx = p.sfx || [], g = gen;
      let si = 0, fi = 0;
      const tick = () => {
        if (g !== gen || ended) return;
        const f = clock();
        if (f != null) {
          while (si < shots.length && f >= shots[si][0]) {
            const [, s, x, y] = shots[si++];
            if (cam) { cam.style.transformOrigin = `${x}% ${y}%`; cam.style.transform = `scale(${s})`; }
          }
          while (fi < sfx.length && f >= sfx[fi][1]) { const [n, , v] = sfx[fi++]; sfxPlay(n, { vol: v ?? 1, gap: 0, jitter: 0 }); }
        }
        if (si < shots.length || fi < sfx.length) requestAnimationFrame(tick);
      };
      tick();
    };
    const show = (n) => {
      gen += 1; clearTimers(); stopVoice();
      i = n; if (i >= C.panels.length) return finish();
      dots.forEach((d, j) => d.classList.toggle('on', j <= i));
      const p = C.panels[i];
      // the black bars close in for the film and open again for a card or a page of text
      o.classList.toggle('lb', !!C.film && !p.card && !p.note);
      if ('amb' in p) setAmb(p.amb, p.ambVol ?? 1);
      // each panel gets its own layer that fades in over the last one (a dissolve, never a black gap)
      const old = frame; frame = document.createElement('div');
      frame.className = 'frame' + (C.film ? ` g-${p.grade || 'film'}` : ''); stage.insertBefore(frame, under);
      if (old) setTimeout(() => old.remove(), 900);
      sub.classList.remove('in');
      let clipDone = false, voiceDone = false, going = false;
      const here = i;
      const maybeNext = () => { if (clipDone && voiceDone && !going) { going = true; later(() => show(here + 1), GAP); } };
      const t0 = performance.now();
      const timed = (ms) => () => Math.min(1, (performance.now() - t0) / ms);
      if (p.time || p.title) {                                                              // a black time card, or the game's title
        frame.innerHTML = p.title
          ? `<div class="ttl" style="--d:${p.dur}ms"><h1>${T('梦幻号 · 海上谜案', 'Dream Star')}</h1><small>${T('DREAM STAR · MYSTERY AT SEA', 'MYSTERY AT SEA')}</small></div>`
          : `<div class="tcard" style="--d:${p.dur}ms"><p>${T(p.zh, p.en)}</p>${LANG_DIR === 'zh' ? `<small>${p.en}</small>` : ''}</div>`;
        sub.innerHTML = '';
        voiceDone = true;
        direct(p, timed(p.dur), null);
        later(() => { clipDone = true; maybeNext(); }, p.dur);
      } else if (p.note) {                                                                  // a text-only panel: a title and a paragraph, given time to be read
        frame.innerHTML = `<div class="note"><small>${p.kicker || ''}</small><p>${p.text}</p></div>`;
        sub.innerHTML = '';
        voiceDone = true;
        later(() => { clipDone = true; maybeNext(); }, Math.min(12000, 5000 + p.text.replace(/<[^>]+>/g, '').length * (LANG_DIR === 'en' ? 45 : 110)));
      } else if (p.card) {                                                                  // your role card: 2D portrait + your own last line
        const c = opts.card || {};
        frame.innerHTML = `<div class="card"><img src="assets/comics/card_${c.art || 'tourist'}.png" alt=""><div class="ct"><small>${c.name || ''}</small><p>${c.line || ''}</p><b>${p.text}</b></div></div>`;
        sub.innerHTML = '';
        later(() => { clipDone = true; maybeNext(); }, 6000);
        const last = () => say(`assets/audio/comic/${LANG_DIR}/${p.id === 'card' ? kind : p.id}_card.mp3`, () => { voiceDone = true; maybeNext(); });
        if (c.epi) say(`assets/audio/comic/${LANG_DIR}/epi_${c.epi}.mp3`, last); else last();
      } else {
        // the clip sits in a "camera" box: a shot change scales the box (a hard cut to a closer framing)
        frame.innerHTML = `<div class="cam"><video src="assets/comics/${p.id}.mp4" poster="assets/comics/${p.id}.jpg" muted playsinline autoplay></video></div>`;
        const cam = frame.querySelector('.cam');
        const v = frame.querySelector('video'), g = gen;
        const clipRate = C.clipRate || 1; v.playbackRate = v.defaultPlaybackRate = clipRate;
        let still = 0;                                                                      // set when the clip failed and its still stands in
        v.onended = () => { if (g !== gen) return; clipDone = true; maybeNext(); };
        // films: hand over to the next clip a moment before this one ends, so the dissolve
        // starts while it is still moving (no frozen last frame between scenes)
        if (C.film) v.ontimeupdate = () => { if (g === gen && v.duration && v.currentTime >= v.duration - 0.4 * v.playbackRate) { clipDone = true; maybeNext(); } };
        v.onerror = () => { if (g !== gen) return; still = performance.now(); cam.innerHTML = `<img class="kb" src="assets/comics/${p.id}.jpg" alt="">`; later(() => { clipDone = true; maybeNext(); }, 5500); };
        later(() => { clipDone = true; maybeNext(); }, C.film ? 12000 : 9000);                // never wait on a stalled clip
        direct(p, () => (still ? Math.min(1, (performance.now() - still) / 5500) : (v.duration ? v.currentTime / v.duration : null)), cam);
        sub.innerHTML = subtitle(p);
        // films: a line longer than its clip slows the clip a little (never below 0.65×) so both end together
        const fit = C.film ? (len) => { const vd = v.duration || 6; if (len > vd / clipRate) v.playbackRate = Math.max(0.65, vd / (len + 0.2)); } : null;
        say(`assets/audio/comic/${LANG_DIR}/${p.id}.mp3`, () => { voiceDone = true; maybeNext(); }, fit);
      }
      void frame.offsetWidth; frame.classList.add('in');
      if (sub.innerHTML) setTimeout(() => sub.classList.add('in'), 250);
    };
    const finish = () => {
      if (ended) return; ended = true;
      gen += 1; clearTimers(); stopVoice(); clearInterval(fadeT);
      removeEventListener('keydown', onKey, true);
      setAmb(null);
      fadeT = setInterval(() => { bgm.volume = Math.max(0, bgm.volume - 0.05); if (bgm.volume <= 0) { clearInterval(fadeT); bgm.pause(); } }, 60);
      o.classList.remove('on', 'lb');
      setTimeout(() => { o.remove(); if (window.__music) window.__music.duck = 1; done(); }, 500);
    };
    const onKey = (e) => {
      if (e.code === 'Escape') { finish(); e.stopImmediatePropagation(); e.preventDefault(); }
      else if (!C.film && ['Space', 'Enter', 'ArrowRight', 'KeyE'].includes(e.code)) { show(i + 1); e.stopImmediatePropagation(); e.preventDefault(); }
    };
    addEventListener('keydown', onKey, true);
    o.querySelector('.skip').onclick = (e) => { e.stopPropagation(); finish(); };
    if (!C.film) o.onclick = () => show(i + 1);
    show(0);
  });
}

// a finished film: one video with its own sound and subtitles. Resolves true when it played (or was skipped),
// false if it could not load, so the caller can fall back to the panels.
function playMovie(name) {
  return new Promise((done) => {
    const mus = settings('dreamship.music', {}), voi = settings('dreamship.voice', {});
    const vol = Math.max(mus.muted ? 0 : (mus.volume ?? 0.6) / 0.6, voi.muted ? 0 : (voi.volume ?? 1));
    if (window.__music) window.__music.duck = 0;
    const o = document.createElement('div'); o.className = 'st-comic film movie';
    o.innerHTML = `<div class="stage"><video src="assets/film/${name}_${LANG_DIR}.mp4" playsinline preload="auto"></video></div>
      <button class="skip">${T('跳过 ⏭', 'Skip ⏭')}</button>`;
    document.body.append(o);
    const v = o.querySelector('video'); v.volume = Math.min(1, vol);
    let ended = false, started = false;
    const finish = (ok) => {
      if (ended) return; ended = true;
      removeEventListener('keydown', onKey, true); clearTimeout(stall);
      const fade = setInterval(() => { v.volume = Math.max(0, v.volume - 0.08); if (v.volume <= 0) { clearInterval(fade); v.pause(); } }, 40);
      o.classList.remove('on');
      setTimeout(() => { o.remove(); if (window.__music) window.__music.duck = 1; done(ok); }, 500);
    };
    const onKey = (e) => { if (e.code === 'Escape') { finish(true); e.stopImmediatePropagation(); e.preventDefault(); } };
    addEventListener('keydown', onKey, true);
    o.querySelector('.skip').onclick = (e) => { e.stopPropagation(); finish(true); };
    v.onended = () => finish(true);
    v.onerror = () => finish(started);
    const stall = setTimeout(() => { if (!started) finish(false); }, 15000);   // never hang on a video that will not load
    v.onplaying = () => { started = true; clearTimeout(stall); };
    setTimeout(() => o.classList.add('on'), 30);
    // browsers may refuse sound without a recent click: then play muted rather than not at all
    v.play().catch(() => { v.muted = true; v.play().catch(() => finish(false)); });
  });
}

export const COMIC_CSS = `
.st-comic.movie video{width:100%;height:100%;object-fit:contain;display:block;background:#000}
.st-comic{position:fixed;inset:0;z-index:120;background:#05040a;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .5s;font-family:"Microsoft YaHei",system-ui,sans-serif;cursor:pointer}
.st-comic.on{opacity:1}
.st-comic .stage{position:relative;width:min(100vw,177.8vh);aspect-ratio:16/9;overflow:hidden;background:#000}
.st-comic .frame{position:absolute;inset:0;opacity:0;transition:opacity .8s}.st-comic .frame.in{opacity:1}
.st-comic .sub{opacity:0;transition:opacity .4s}.st-comic .sub.in{opacity:1}
.st-comic.film{cursor:default}.st-comic.film .dots,.st-comic.film .tap{display:none}
.st-comic.film video{animation:none;transform:none}   /* the clips move on their own; a CSS zoom on top made them wobble */
.st-comic.film img.kb{animation:stkbf 14s linear forwards;will-change:transform;backface-visibility:hidden}@keyframes stkbf{from{transform:scale(1.02)}to{transform:scale(1.14) translate(-2%,-1.2%)}}
.st-comic video,.st-comic img.kb{width:100%;height:100%;object-fit:cover;display:block}
.st-comic img.kb{animation:stkb 7s ease-out forwards}@keyframes stkb{from{transform:scale(1.02)}to{transform:scale(1.1) translate(-1.5%,-1%)}}
.st-comic .sub{position:absolute;left:50%;bottom:5%;transform:translateX(-50%);max-width:86%;padding:8px 18px;border-radius:8px;background:rgba(0,0,0,.55);color:#fff;font-size:clamp(15px,2.3vw,24px);line-height:1.5;text-align:center;text-shadow:0 2px 6px #000;letter-spacing:.04em}
.st-comic .sub:empty{display:none}
.st-comic .note{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:0 14%;text-align:center;background:radial-gradient(ellipse at 50% 45%,#1d2a44,#070a14 72%)}
.st-comic .note small{font-size:15px;letter-spacing:.5em;color:#e3b552;text-indent:.5em}
.st-comic .note p{margin:0;font-size:clamp(17px,2.2vw,26px);line-height:1.75;color:#f4ead2;max-width:900px;animation:stcard 1s cubic-bezier(.2,.8,.2,1)}
.st-comic .card{position:absolute;inset:0;display:flex;align-items:center;gap:4%;padding:0 7%;background:radial-gradient(ellipse at 30% 40%,#2d2346,#0b0814 70%)}
.st-comic .card img{height:92%;filter:drop-shadow(0 10px 30px rgba(0,0,0,.6));animation:stcard 1s cubic-bezier(.2,.8,.2,1)}@keyframes stcard{from{transform:translateX(-30px);opacity:0}}
.st-comic .ct{flex:1;color:#f6ecd8;animation:stcard 1.2s .2s cubic-bezier(.2,.8,.2,1) both}.st-comic .ct small{display:block;font-size:clamp(13px,1.6vw,18px);color:#e3b552;letter-spacing:.2em;margin-bottom:10px}
.st-comic .ct p{font-size:clamp(16px,2.2vw,26px);line-height:1.7;margin:0 0 18px}.st-comic .ct b{font-size:clamp(15px,1.9vw,22px);color:#ffd98a;font-weight:600}
.st-comic .dots{position:absolute;top:18px;left:50%;transform:translateX(-50%);display:flex;gap:6px}.st-comic .dots i{width:22px;height:3px;border-radius:2px;background:rgba(255,255,255,.25)}.st-comic .dots i.on{background:#e3b552}
.st-comic .skip{position:absolute;top:12px;right:16px;padding:7px 16px;border-radius:999px;border:1px solid rgba(227,181,82,.7);background:rgba(18,14,30,.7);color:#ffe2a0;font:600 14px "Microsoft YaHei",sans-serif;cursor:pointer}
.st-comic .tap{position:absolute;right:18px;bottom:12px;font-size:12px;color:rgba(255,255,255,.4)}
/* ---- cinema look for films ---- */
.st-comic .cam{position:absolute;inset:0;overflow:hidden}
.st-comic .bar{position:absolute;left:0;right:0;height:0;background:#000;z-index:3;pointer-events:none;transition:height 1.1s cubic-bezier(.6,0,.2,1)}
.st-comic .bar.t{top:0}.st-comic .bar.b{bottom:0}
.st-comic.lb .bar{height:12.8%}   /* 16:9 → 2.39:1 */
.st-comic .grain{display:none}
.st-comic.film .grain{display:block;position:absolute;inset:-50%;z-index:2;pointer-events:none;opacity:.1;mix-blend-mode:overlay;animation:stgrain .6s steps(4) infinite;
  background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
@keyframes stgrain{0%{transform:translate(0,0)}25%{transform:translate(-5%,3%)}50%{transform:translate(4%,-4%)}75%{transform:translate(-2%,-5%)}}
.st-comic.film .stage::after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,transparent 52%,rgba(0,0,0,.6) 100%)}
.st-comic .sub{z-index:4}
.st-comic.film .sub{bottom:1.7%;max-width:80%;padding:0 12px;background:none;color:#f3ece0;font-size:clamp(14px,1.7vw,21px);line-height:1.45;letter-spacing:.06em;text-shadow:0 0 4px #000,0 1px 2px #000}
.st-comic.film .sub small{display:block;margin-top:3px;font-size:.64em;letter-spacing:.02em;color:rgba(240,232,215,.7)}
.st-comic.film:not(.lb) .sub{bottom:5%}
/* colour grades: cooler, darker, less saturated than the bright illustrations; teal shadows at night */
.st-comic .g-film .cam{filter:brightness(.92) contrast(1.08) saturate(.88)}
.st-comic .g-night .cam{filter:brightness(.8) contrast(1.16) saturate(.78)}
.st-comic .g-grey .cam{filter:brightness(.82) contrast(1.12) saturate(.32) sepia(.14)}
.st-comic .g-warm .cam{filter:brightness(.84) contrast(1.12) saturate(.9) sepia(.16)}
.st-comic .g-night .cam::after,.st-comic .g-warm .cam::after{content:"";position:absolute;inset:0;pointer-events:none;mix-blend-mode:soft-light}
.st-comic .g-night .cam::after{background:#06344c;opacity:.6}
.st-comic .g-warm .cam::after{background:linear-gradient(180deg,#0b2a3a,#6b3a10);opacity:.35}
/* time cards and the title */
.st-comic .tcard,.st-comic .ttl{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#000;color:#efe6d2;text-align:center}
.st-comic .tcard p{margin:0;font-size:clamp(16px,2vw,24px);font-weight:300;letter-spacing:.6em;text-indent:.6em;animation:sttc var(--d) ease both}
.st-comic .tcard small{margin-top:10px;font-size:clamp(10px,1vw,12px);letter-spacing:.45em;text-indent:.45em;text-transform:uppercase;color:rgba(239,230,210,.5);animation:sttc var(--d) .1s ease both}
@keyframes sttc{0%{opacity:0;transform:translateY(5px)}25%,72%{opacity:1;transform:none}100%{opacity:0}}
.st-comic .ttl{background:radial-gradient(ellipse at 50% 55%,#0d1a2a,#000 70%)}
.st-comic .ttl h1{margin:0;font:600 clamp(28px,4.4vw,58px) "Songti SC","STSong","SimSun",serif;letter-spacing:.18em;text-indent:.18em;color:transparent;background:linear-gradient(180deg,#fff3cf,#d9a748 60%,#8a6020);-webkit-background-clip:text;background-clip:text;filter:drop-shadow(0 0 18px rgba(227,181,82,.35));animation:stttl var(--d) ease both}
.st-comic .ttl small{margin-top:16px;font-size:clamp(11px,1.2vw,15px);letter-spacing:.6em;text-indent:.6em;color:rgba(227,200,140,.7);animation:stttl var(--d) .25s ease both}
@keyframes stttl{0%{opacity:0;transform:scale(.97)}30%,82%{opacity:1;transform:none}100%{opacity:0}}
`;
