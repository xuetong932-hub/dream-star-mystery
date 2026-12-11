// One look for every story panel, taken from the cover key art: 1920s ocean-liner Art Deco.
// Midnight-navy lacquer, a double gold frame (hairline + inner ring), stepped gold corners,
// square-ish corners instead of pills, and brush-script (楷体) gold headings.
// Loaded last, so it restyles the panels defined in game.js / comics.js / observe.js.
const NAVY = 'linear-gradient(180deg,rgba(16,22,40,.97),rgba(7,10,20,.97))';
const RING = 'inset 0 0 0 3px rgba(7,10,20,.95),inset 0 0 0 4px rgba(227,181,82,.42)';
const HEAD = '"KaiTi","STKaiti","Songti SC",Georgia,serif';
// stepped Art Deco corner (two nested L-shapes), drawn as a background on ::before
const CORNER = (r) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26'><g transform='rotate(${r} 13 13)'><path d='M1 25V1h24M6 25V6h19' fill='none' stroke='#e3b552' stroke-width='1.6'/><rect x='10' y='10' width='4' height='4' transform='rotate(45 12 12)' fill='#f0c468'/></g></svg>`)}")`;
// top-left, top-right, bottom-left, bottom-right
const CORNERS = `background-image:${CORNER(0)},${CORNER(90)},${CORNER(270)},${CORNER(180)};background-repeat:no-repeat;background-size:22px;background-position:left top,right top,left bottom,right bottom`;

const MAG = `url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='34' height='34'><circle cx='13' cy='13' r='10' fill='rgba(255,240,200,.18)' stroke='#2a1a08' stroke-width='4'/><circle cx='13' cy='13' r='10' fill='none' stroke='#f0c468' stroke-width='2'/><path d='M21 21l10 10' stroke='#2a1a08' stroke-width='6' stroke-linecap='round'/><path d='M21 21l10 10' stroke='#c9973e' stroke-width='3.5' stroke-linecap='round'/></svg>")}") 13 13`;
export const DECO_CSS = `
/* ---------- panels ---------- */
.st-card,.st-brief .bc,.obs-side .obs-q,#st-hud,.st-insp .ft{border-radius:4px!important;background:${NAVY}!important;border:1.5px solid #c9a24e!important;box-shadow:${RING},0 20px 60px rgba(0,0,0,.6)!important}
.st-card{position:relative}
.st-card::before,.st-brief .bc::before,#st-hud::before,.st-insp .ft::before{content:'';position:absolute;inset:6px;pointer-events:none;${CORNERS}}
.st-card,.st-brief .bc{padding:30px 34px 24px!important}
.st-card>.k,.st-brief .kick{letter-spacing:.32em!important;color:#c9a24e!important;text-transform:uppercase;font-size:12px!important}
.st-card h2,.st-brief h2,.obs-side h2,#st-hud h3{font-family:${HEAD}!important;font-weight:700;letter-spacing:.06em;
  background:linear-gradient(180deg,#fff4c8 0%,#f3cd70 45%,#c48c34 60%,#f0c468 80%,#a8742a 100%);-webkit-background-clip:text;background-clip:text;color:transparent!important;text-shadow:none!important;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}
.st-card h2,.st-brief h2{font-size:28px!important;padding-bottom:12px;margin-bottom:14px!important;
  border-bottom:0;background-size:100% 100%;position:relative}
.st-card h2::after,.st-brief h2::after{content:'';position:absolute;left:0;right:0;bottom:0;height:9px;
  background:linear-gradient(90deg,transparent,#c9a24e 18%,#c9a24e 46%,transparent 46%,transparent 54%,#c9a24e 54%,#c9a24e 82%,transparent) center/100% 1.5px no-repeat,
  url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'><rect x='2' y='2' width='6' height='6' transform='rotate(45 5 5)' fill='#f0c468'/></svg>")}") center/9px no-repeat}
.st-card p{color:#efe5cc}
.st-ov{background:radial-gradient(ellipse at 50% 40%,rgba(14,20,40,.6),rgba(3,5,12,.88))!important;backdrop-filter:blur(5px)!important}

/* ---------- buttons ---------- */
.st-b{border-radius:3px!important;border:1.5px solid #c9a24e!important;background:linear-gradient(180deg,rgba(28,24,44,.9),rgba(10,10,20,.92))!important;color:#ffe2a0!important;letter-spacing:.06em;
  box-shadow:inset 0 0 0 2px rgba(7,10,20,.9),inset 0 0 0 3px rgba(227,181,82,.35)!important;transition:transform .12s,box-shadow .15s}
.st-b:hover{transform:translateY(-1px);box-shadow:inset 0 0 0 2px rgba(7,10,20,.9),inset 0 0 0 3px rgba(255,211,106,.8),0 0 16px rgba(227,181,82,.4)!important}
.st-b.go{background:linear-gradient(180deg,#f3d58a,#c9973e)!important;color:#2a1a08!important;border-color:#ffe2a0!important;box-shadow:inset 0 0 0 2px rgba(255,240,200,.35),0 4px 14px rgba(0,0,0,.4)!important}
.st-b.go:hover{box-shadow:inset 0 0 0 2px rgba(255,240,200,.6),0 0 18px rgba(255,211,106,.55)!important}
.st-b.hint{border-color:#7fb8d4!important;color:#d8f1ff!important}

/* ---------- notebook ---------- */
.st-tabs{border-bottom:1px solid rgba(201,162,78,.45);padding-bottom:0;gap:2px!important}
.st-tab{border-radius:3px 3px 0 0!important;border:1px solid rgba(201,162,78,.45)!important;border-bottom:0!important;background:rgba(255,255,255,.03);font-family:${HEAD};font-size:14.5px!important;padding:6px 16px!important}
.st-tab.on{background:linear-gradient(180deg,#f3d58a,#c9973e)!important;color:#2a1a08!important}
.st-entry{border-radius:2px!important;background:rgba(255,255,255,.035)!important;border-left:2px solid rgba(201,162,78,.65);padding-left:14px!important}
.st-entry b{color:#f3cd70!important}
.st-person img{border-radius:2px!important;outline:1px solid rgba(201,162,78,.6);outline-offset:2px}

/* ---------- HUD, clock, mode switch ---------- */
#st-hud{background:linear-gradient(180deg,rgba(16,22,40,.88),rgba(7,10,20,.88))!important;backdrop-filter:blur(6px)}
#st-hud h3{font-size:18px!important}
#st-clock,#st-mode{border-radius:3px!important;background:linear-gradient(180deg,rgba(16,22,40,.9),rgba(7,10,20,.9))!important;border:1.5px solid #c9a24e!important;box-shadow:${RING},0 6px 18px rgba(0,0,0,.4)!important}
#st-mode button{border-radius:2px!important}

/* ---------- dialogue ---------- */
.vn-box{border-radius:4px!important;background:${NAVY}!important;border:1.5px solid #c9a24e!important;box-shadow:${RING},0 14px 40px rgba(0,0,0,.6)!important}
.vn-box::before{content:'';position:absolute;inset:6px;pointer-events:none;${CORNERS};opacity:.85}
.vn-name{border-radius:2px!important;font-family:${HEAD};font-size:18px!important;letter-spacing:.08em;padding:5px 22px!important;
  background:linear-gradient(180deg,#f3d58a,#c9973e)!important;border:1px solid #ffe2a0;box-shadow:0 0 0 3px rgba(7,10,20,.9),0 0 0 4px rgba(227,181,82,.6),0 4px 10px rgba(0,0,0,.4)!important}
.vn[data-who=p] .vn-name{background:linear-gradient(180deg,#cfe3f5,#7fa6cc)!important;border-color:#e8f3ff}
.vn-text{color:#f6ecd8}
.vn-opt{border-radius:3px!important;border:1.5px solid #c9a24e!important;background:${NAVY}!important;box-shadow:${RING},0 6px 16px rgba(0,0,0,.45)!important}
.vn-opt:hover{background:linear-gradient(180deg,rgba(60,46,22,.95),rgba(26,20,10,.95))!important}
.vn-opt b{border-radius:2px!important;transform:rotate(45deg);width:20px!important;height:20px!important;line-height:20px!important}
.vn-opt b{display:inline-flex!important;align-items:center;justify-content:center}

/* ---------- small bits ---------- */
.st-toast{border-radius:3px!important;background:linear-gradient(180deg,#f3d58a,#c9973e)!important;border:1px solid #ffe2a0;box-shadow:0 0 0 3px rgba(7,10,20,.85),0 0 0 4px rgba(227,181,82,.6),0 8px 22px rgba(0,0,0,.45)!important}
.st-insp .hd{border-radius:3px!important;background:${NAVY}!important;border:1.5px solid #c9a24e!important;box-shadow:${RING}!important}
.st-pc,.st-votec .vt,.st-prof{border-radius:4px!important}
/* ---------- room HUD (index.html) ---------- */
#room-name{font-family:${HEAD}!important;letter-spacing:.18em!important;padding:6px 30px!important;border-radius:3px!important;background:${NAVY}!important;border:1.5px solid #c9a24e!important;box-shadow:${RING},0 8px 22px rgba(0,0,0,.45)!important;
  color:#f3cd70!important;text-shadow:0 2px 4px rgba(0,0,0,.7)!important}
#roomhud button{border-radius:3px!important;border:1.5px solid #c9a24e!important;background:${NAVY}!important;color:#ffe2a0!important;box-shadow:${RING}!important;font-weight:700}
#roomhud button:hover{box-shadow:inset 0 0 0 3px rgba(7,10,20,.95),inset 0 0 0 4px rgba(255,211,106,.85),0 0 14px rgba(227,181,82,.4)!important}
#roomhud #exit-room{background:linear-gradient(180deg,#f3d58a,#c9973e)!important;color:#2a1a08!important;border-color:#ffe2a0!important}
#roomhud .keys b{border-radius:2px!important;background:rgba(16,22,40,.85)!important;border:1px solid rgba(201,162,78,.7);color:#ffe2a0}

/* ---------- examining a clue: parchment checklist + magnifier ---------- */
body:has(.st-insp) canvas{cursor:${MAG},zoom-in!important}
.st-pin{cursor:${MAG},zoom-in!important}
.st-chk{position:absolute;right:22px;top:78px;width:250px;max-height:60vh;overflow:auto;pointer-events:auto;padding:16px 18px 14px;transform:rotate(1.2deg);
  background:radial-gradient(ellipse at 30% 20%,#f6ead0,#e8d6ac 70%,#d9c08a);color:#2b1d0c;font-family:${HEAD};
  border-radius:2px;box-shadow:0 10px 26px rgba(0,0,0,.5),inset 0 0 30px rgba(120,80,30,.35);animation:chkIn .4s ease-out}
.st-chk::before{content:'';position:absolute;top:-8px;left:50%;width:70px;height:18px;margin-left:-35px;background:rgba(240,226,190,.75);box-shadow:0 1px 3px rgba(0,0,0,.25);transform:rotate(-3deg)}
@keyframes chkIn{from{opacity:0;transform:rotate(4deg) translateY(-10px)}}
.st-chk .ttl{font-size:20px;font-weight:700;letter-spacing:.2em;text-align:center;color:#5a2e0c;border-bottom:1.5px double #8c5a24;padding-bottom:4px}
.st-chk .obj{text-align:center;font-size:13px;color:#7a5a30;margin:4px 0 8px}
.st-chk ol{margin:0;padding:0 0 0 22px;font-size:14.5px;line-height:1.5}
.st-chk li{margin:0 0 7px;color:#9a8460;letter-spacing:.1em}
.st-chk li.ok{color:#2b1d0c;letter-spacing:0;cursor:pointer;animation:chkInk .5s ease-out}
.st-chk li.ok::marker{color:#a0521c;font-weight:700}
.st-chk li.cur{background:linear-gradient(transparent 60%,rgba(240,196,104,.55) 60%)}
@keyframes chkInk{from{opacity:0;filter:blur(2px)}}
.st-chk .pg{text-align:right;font-size:13px;color:#7a5a30;border-top:1px dashed #a88a5a;padding-top:6px}
.st-chk .pg .done{color:#2f6a2a;font-weight:700}
.st-chk.all{box-shadow:0 10px 26px rgba(0,0,0,.5),inset 0 0 30px rgba(120,80,30,.35),0 0 0 2px rgba(47,106,42,.5)}
@media (max-width:900px){.st-chk{width:190px;right:8px;top:64px;padding:10px 12px;font-size:13px}.st-chk ol{font-size:12.5px}}

/* ---------- detective vision ---------- */
.st-vis{position:fixed;inset:0;z-index:48;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(ellipse at 50% 55%,transparent 45%,rgba(20,12,2,.55))}
.st-vis.on{opacity:1}
.st-vhead{position:absolute;left:50%;top:72px;transform:translateX(-50%);padding:6px 20px;font-family:${HEAD};font-size:16px;letter-spacing:.08em;color:#ffe2a0;background:${NAVY};border:1.5px solid #c9a24e;border-radius:3px;box-shadow:${RING};white-space:nowrap}
.st-vtag{position:absolute;transform:translate(-50%,-100%);display:flex;align-items:center;gap:6px;padding:4px 12px 4px 8px;white-space:nowrap;font:700 14px "Microsoft YaHei",sans-serif;color:#2a1a08;
  background:linear-gradient(180deg,#f3d58a,#c9973e);border:1px solid #ffe2a0;border-radius:2px;box-shadow:0 0 0 3px rgba(7,10,20,.8),0 0 18px rgba(255,211,106,.7);animation:vtag 1.4s ease-in-out infinite}
.st-vtag::after{content:'';position:absolute;left:50%;bottom:-9px;margin-left:-6px;border:6px solid transparent;border-top-color:#c9973e}
.st-vtag i{font-style:normal;display:inline-flex;width:18px;height:18px;align-items:center;justify-content:center;border-radius:50%;background:#2a1a08;color:#ffe2a0;font-size:11px}
.st-vtag.done{background:linear-gradient(180deg,#d8d0bc,#a89c80);box-shadow:0 0 0 3px rgba(7,10,20,.7);animation:none;opacity:.85}.st-vtag.done::after{border-top-color:#a89c80}
.st-vtag.tamper{background:linear-gradient(180deg,#ffb89a,#d0603a);border-color:#ffd8c8;box-shadow:0 0 0 3px rgba(7,10,20,.8),0 0 18px rgba(255,120,80,.7)}.st-vtag.tamper::after{border-top-color:#d0603a}
@keyframes vtag{50%{transform:translate(-50%,calc(-100% - 5px))}}

@media (max-width:900px){#roomhud .keys{bottom:62px!important}}
@media (max-height:560px),(max-width:720px){.st-card,.st-brief .bc{padding:18px 20px!important}.st-card h2,.st-brief h2{font-size:20px!important}}
`;
