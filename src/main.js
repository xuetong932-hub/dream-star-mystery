import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BIOMES, CHUNK, biomeAt, chunkOf, routeDepth, seafloorHeight } from './terrain.js';
import { createSky, createWater, createWake, createSmoke, waveHeight, WATER_CELL } from './ocean.js';
import * as P from './props.js';
import { makeAnchor } from './props_extra.js';
import { loadModels } from './models.js';
import { World } from './world.js';
import { Weather, WEATHERS, CYCLE } from './weather.js';
import { Inspector } from './inspect.js';
import { RoomScene } from './rooms.js';
import { loadCharacter } from './character.js';
import { T, EN } from './i18n.js';
import { isTouch, initTouch } from './touch.js';

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1 : 1.5));   // 手机画质：像素比压到 1
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcdeeff, 260, 1100);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 6000);

const sky = createSky();
scene.add(sky);
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(createSky(100));
scene.environment = pmrem.fromScene(envScene, 0, 0.1, 500).texture;

const hemi = new THREE.HemisphereLight(0xe6f6ff, 0x2a6f99, 1.1);
const sun = new THREE.DirectionalLight(0xfff6e5, 2.4);
scene.add(hemi, sun);

const water = createWater();
const wake = createWake();
const smoke = createSmoke();
scene.add(water, wake.points, smoke.points);

const world = new World(scene);

// ---------- ship ----------
const ship = new THREE.Group();
scene.add(ship);
const shipLight = new THREE.PointLight(0xffd9a0, 0, 60, 1.5);
shipLight.position.set(0, 9, 6);
ship.add(shipLight);
const SHIP_LENGTH = 34;
let shipX = 10;
let shipSpeed = 7;
let paused = false;

const weather = new Weather({ scene, renderer, sunLight: sun, hemiLight: hemi, shipLight });

// Clouds drift around the camera and wrap.
const cloudRng = P.rng(42);
const clouds = [];
for (let i = 0; i < 46; i++) {
  const c = P.makeCloud(cloudRng);
  c.position.set(-300 + cloudRng() * 1200, 38 + cloudRng() * 32, -60 - cloudRng() * 200);
  c.scale.setScalar(0.9 + cloudRng() * 0.9);
  c.userData.speed = 0.5 + cloudRng();
  scene.add(c);
  clouds.push(c);
}

// Seagulls circling the ship.
const gulls = [];
for (let i = 0; i < 22; i++) {
  const g = P.makeSeagull();
  g.scale.setScalar(1.1 + Math.random() * 0.7);
  scene.add(g);
  gulls.push({ g, rad: 8 + Math.random() * 26, h: 14 + Math.random() * 20, speed: 0.25 + Math.random() * 0.35, phase: Math.random() * 6, off: -10 + Math.random() * 50, z: -30 + Math.random() * 40 });
}

// Anchor + chain.
const anchor = makeAnchor();
anchor.scale.setScalar(2.4);
anchor.visible = false;
scene.add(anchor);
// Chain: a thin cylinder stretched between the bow and the anchor ring.
const chainGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 6);
chainGeo.translate(0, -0.5, 0);
const chain = new THREE.Mesh(chainGeo, new THREE.MeshStandardMaterial({ color: 0x6b6f75, metalness: 0.7, roughness: 0.4 }));
chain.visible = false;
scene.add(chain);

// ---------- HUD ----------
const $ = (id) => document.getElementById(id);
// the static HUD in index.html is written in Chinese; swap it for English
if (EN) {
  document.title = 'Dream Voyage · Endless Ocean';
  const set = (sel, html) => { const e = document.querySelector(sel); if (e) e.innerHTML = html; };
  set('#title', '<h1>Dream Voyage · Endless Ocean</h1><p>The endless cruise of a luxury liner</p>');
  set('#zone', 'Departure Harbour');
  set('#status', '<span id="weather">☀️ Sunny</span><br /><span id="dist">Distance 0 m</span>');
  set('#help', '<b>←</b><b>→</b> slow down / speed up &nbsp; <b>Space</b> pause &nbsp; <b>Wheel</b> zoom<br /><b>X</b> drop / raise anchor &nbsp; <b>W</b> change weather &nbsp; <b>1</b>~<b>9</b> pick weather<br /><b>C</b> camera: <span id="mode">Follow camera</span> &nbsp; <b>Click the ship</b> for details');
  set('#tip', 'Click to see the ship up close');
  set('#card .enter', 'Step inside →'); set('#card .close', 'Close');
  set('#inspect h2', 'Dream Star');
  set('#inspect dl', '<dt>Length</dt><dd>340 m</dd><dt>Decks</dt><dd>18</dd><dt>Guests</dt><dd>5,200</dd><dt>Crew</dt><dd>1,800</dd><dt>Speed</dt><dd>23 kn</dd><dt>Pools</dt><dd>4</dd><dt>Restaurants</dt><dd>12</dd><dt>Suites</dt><dd>380</dd>');
  const views = { orbit: 'Orbit', front: 'Bow', side: 'Side', top: 'Top deck', stern: 'Stern', cutaway: 'Cutaway', suite: 'Step aboard →' };
  document.querySelectorAll('#inspect [data-view]').forEach((b) => { b.textContent = views[b.dataset.view] || b.textContent; });
  set('#exit-inspect', '← Back to sailing (Esc)');
  set('#inspect .hint', 'Drag to rotate · wheel to zoom · click a gold marker to learn more');
  set('#open-map', '🗺 Deck map (M)'); set('#exit-room', '← Back to the ship (Esc)');
  set('#roomhud .keys', '<b>W</b><b>S</b> forward / back &nbsp; <b>A</b><b>D</b> turn &nbsp; <b>Shift</b> run<br />Drag the mouse to look around &nbsp; <b>Wheel</b> zoom');
  set('#loading', 'Loading the ship…');
}
const zoneEl = $('zone'), weatherEl = $('weather'), distEl = $('dist'), alertEl = $('alert');
let alertTimer = 0;
function alert(msg, secs = 3.5) {
  alertEl.textContent = msg;
  alertEl.classList.add('show');
  alertTimer = secs;
}
weather.onChange = (name) => { weatherEl.textContent = name; };

const BIOME_MSG = {
  tropical: T('🏝️ 驶入热带群岛', '🏝️ Entering the tropical isles'), reef: T('🐬 海豚正在伴航！', '🐬 Dolphins are swimming alongside!'), rocks: T('🪨 礁石迷阵，小心航行', '🪨 A maze of rocks — sail carefully'),
  mermaid: T('🧜 美人鱼在礁石上向你招手', '🧜 A mermaid waves at you from the rocks'), whirlpool: T('🌀 前方漩涡海峡，当心被卷入！', '🌀 Whirlpool strait ahead — mind you are not dragged in!'),
  lighthouse: T('🗼 灯塔为你指引航向', '🗼 The lighthouse guides your way'), trench: T('🐋 深海海沟——鲸鱼出没', '🐋 Deep-sea trench — whales about'),
  ruins: T('🏛️ 发现沉没的古城遗迹', '🏛️ The ruins of a sunken city!'), kraken: T('🐙 海怪巢穴！小心触手', "🐙 The kraken's lair! Watch the tentacles"), glacier: T('🧊 进入冰川海域', '🧊 Entering glacier waters'),
};

// ---------- ship events: whirlpool trap & anchoring ----------
const ev = { state: 'sail', t: 0, data: null };
function startWhirl(w) {
  w.used = true;
  ev.state = 'whirl'; ev.t = 0; ev.data = { cx: w.x, startX: shipX, speed: shipSpeed };
  alert(T('🌀 游轮被卷入漩涡！', '🌀 The ship is caught in the whirlpool!'), 4);
}
function startAnchor(reason) {
  ev.state = 'anchor'; ev.t = 0; if (reason === 'manual') sfxSynth('chain'); // a breakdown happens on its own: no sound
  ev.data = { reason, phase: 'stop', speed: Math.max(shipSpeed, 5), hold: reason === 'manual' };
  alert(reason === 'manual' ? T('⚓ 抛锚停船', '⚓ Dropping anchor') : T('⚠️ 引擎故障！紧急抛锚维修中…', '⚠️ Engine failure! Emergency anchor for repairs…'), 4);
}
function raiseAnchor() {
  if (ev.state === 'anchor' && ev.data.phase !== 'raise') { ev.data.phase = 'raise'; ev.t = 0; ev.data.hold = false; sfxSynth('chain'); alert(T('⚓ 起锚，继续航行！', '⚓ Anchor up — sailing on!'), 2.5); }
}

function updateEvents(dt, t) {
  ev.t += dt;
  if (ev.state === 'sail') {
    const w = world.whirlpoolAt(shipX);
    if (w) startWhirl(w);
    return { yaw: 0, sink: 0 };
  }
  if (ev.state === 'whirl') {
    const D = 5;
    const p = Math.min(ev.t / D, 1);
    const e = p * p * (3 - 2 * p);
    shipX = THREE.MathUtils.lerp(ev.data.startX, ev.data.cx + 6, e);
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 6;
      wake.spawn(ev.data.cx + Math.cos(a) * r, 0, Math.sin(a) * r, -Math.sin(a) * 6, Math.cos(a) * 6);
    }
    if (p >= 1) { ev.state = 'sail'; shipSpeed = Math.max(ev.data.speed, 13); alert(T('💨 冲出漩涡，加速前进！', '💨 Out of the whirlpool — full speed ahead!'), 2.5); }
    return { yaw: e * Math.PI * 4, sink: Math.sin(p * Math.PI) * 1.6 };
  }
  if (ev.state === 'anchor') {
    const d = ev.data;
    const bowX = shipX + SHIP_LENGTH / 2 - 4, bowZ = 3.6;
    const deck = waveHeight(shipX, 0, t) * 0.55 + 4.5;
    const floor = seafloorHeight(bowX, bowZ) + 3.6;
    let ay = deck;
    if (d.phase === 'stop') {
      shipSpeed = Math.max(0, d.speed * (1 - ev.t / 1.2));
      if (ev.t > 1.2) { d.phase = 'drop'; ev.t = 0; }
    } else if (d.phase === 'drop') {
      shipSpeed = 0;
      ay = THREE.MathUtils.lerp(deck, floor, Math.min(ev.t / 2.2, 1) ** 2);
      if (ev.t > 2.2) { d.phase = 'hold'; ev.t = 0; }
    } else if (d.phase === 'hold') {
      shipSpeed = 0;
      ay = floor;
      if (d.reason === 'breakdown' && Math.random() < 0.5) smoke.spawn(shipX - 3, 14, 0);
      if (!d.hold && ev.t > 4.5) { d.phase = 'raise'; ev.t = 0; alert(T('🔧 修好了！起锚继续航行', '🔧 Fixed! Anchor up, sailing on'), 2.5); }
    } else if (d.phase === 'raise') {
      ay = THREE.MathUtils.lerp(floor, deck, Math.min(ev.t / 2.2, 1));
      if (ev.t > 2.2) { ev.state = 'sail'; shipSpeed = d.speed; }
    }
    const ax = bowX, az = bowZ;
    anchor.position.set(ax, ay, az);
    anchor.rotation.z = Math.sin(t * 1.5) * 0.1;
    chain.position.set(ax, deck, az);
    chain.scale.set(1, Math.max(0.1, deck - (ay + 4.3)), 1);
    return { yaw: 0, sink: 0 };
  }
  return { yaw: 0, sink: 0 };
}

// ---------- controls ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enabled = false;
controls.enableDamping = true;
let freeCam = false;
const keys = {};
addEventListener('keydown', (e) => {
  if (inRoom || hooks.modal()) return; // room controls (or a story panel) own the keyboard
  keys[e.code] = true;
  if (e.code === 'Space') { paused = !paused; e.preventDefault(); }
  if (e.code === 'KeyC' && !inspecting) {
    freeCam = !freeCam;
    controls.enabled = freeCam;
    if (freeCam) controls.target.copy(ship.position).add(new THREE.Vector3(0, 2, 0));
    $('mode').textContent = freeCam ? T('自由视角', 'Free camera') : T('跟随视角', 'Follow camera');
  }
  if (e.code === 'KeyW') weather.next(true);
  if (e.code === 'KeyX') {
    if (ev.state === 'sail') startAnchor('manual');
    else if (ev.state === 'anchor') raiseAnchor();
  }
  if (/^Digit[1-9]$/.test(e.code)) weather.set(CYCLE[Number(e.code.slice(5)) - 1]);
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const CAM = { lead: 18, y: 1, ty: -6, z: 86 };
const ZOOM = { min: 0.28, max: 2.0 };
let zoom = 1, zoomGoal = 1;
renderer.domElement.addEventListener('wheel', (e) => {
  if (freeCam || inspecting) return;
  e.preventDefault();
  zoomGoal = THREE.MathUtils.clamp(zoomGoal * Math.exp(e.deltaY * 0.0012), ZOOM.min, ZOOM.max);
}, { passive: false });

const camTarget = new THREE.Vector3(shipX + CAM.lead, CAM.ty, 0);
const camPos = new THREE.Vector3(shipX + CAM.lead - 6, CAM.y, CAM.z);
function updateCamera(dt) {
  if (inspecting) { inspector.update(dt, shipDelta); return; }
  if (freeCam) { controls.update(); return; }
  zoom += (zoomGoal - zoom) * (1 - Math.exp(-dt * 6));
  const deep = Math.min(0, routeDepth(shipX + CAM.lead) + 16) * 0.3;
  const wideTarget = new THREE.Vector3(shipX + CAM.lead, CAM.ty + deep, 0);
  const widePos = new THREE.Vector3(shipX + CAM.lead - 6, CAM.y + deep * 0.6, CAM.z - deep * 0.8);
  const goalTarget = new THREE.Vector3(shipX + 3, 4, 0).lerp(wideTarget, THREE.MathUtils.smoothstep(zoom, ZOOM.min, 1));
  goalTarget.y += Math.max(0, zoom - 1) * 9;
  const goalPos = widePos.sub(wideTarget).multiplyScalar(zoom).add(goalTarget);
  const k = 1 - Math.exp(-dt * 2.5);
  camTarget.lerp(goalTarget, k);
  camPos.lerp(goalPos, k);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
}

// ---------- per-frame ----------
let lastChunk = chunkOf(shipX);
let lastBiome = '';
let wakeAcc = 0;

function updateShip(dt, t) {
  if (ev.state === 'sail' && !inspecting) {
    if (keys.ArrowRight || keys.KeyD) shipSpeed = Math.min(shipSpeed + dt * 8, 24);
    if (keys.ArrowLeft || keys.KeyA) shipSpeed = Math.max(shipSpeed - dt * 8, 0);
    if (!paused) shipX += shipSpeed * dt;
  }
  const fx = inspecting ? { yaw: 0, sink: 0 } : updateEvents(dt, t);
  const h = waveHeight(shipX, 0, t);
  const front = waveHeight(shipX + 12, 0, t), back = waveHeight(shipX - 12, 0, t);
  ship.position.set(shipX, h * 0.55 - fx.sink, 0);
  ship.rotation.set(Math.sin(t * 0.6) * 0.012 * (1 + weather.cur.storm * 4), fx.yaw, Math.atan2(front - back, 24) * 0.6);

  anchor.visible = chain.visible = ev.state === 'anchor';

  wakeAcc += dt * (12 + shipSpeed * 3);
  while (ev.state === 'sail' && !paused && !inspecting && shipSpeed > 0.5 && wakeAcc > 1) {
    wakeAcc -= 1;
    const side = Math.random() > 0.5 ? 1 : -1;
    wake.spawn(shipX - SHIP_LENGTH / 2 + Math.random() * 2, 0, side * (2.5 + Math.random() * 1.5), -shipSpeed * 0.2, side * (0.8 + Math.random()));
    if (Math.random() < 0.35) wake.spawn(shipX + SHIP_LENGTH / 2 - 2, 0, side * 2.6, 0, side * 2.2);
  }
  if (wakeAcc > 5) wakeAcc = 0;

  // Entering a new chunk: biome banner + chance of engine trouble.
  const c = chunkOf(shipX);
  const biome = biomeAt(shipX);
  if (biome !== lastBiome) {
    lastBiome = biome;
    zoneEl.textContent = BIOMES[biome].name;
    zoneEl.classList.remove('pop');
    void zoneEl.offsetWidth;
    zoneEl.classList.add('pop');
    if (BIOME_MSG[biome]) alert(BIOME_MSG[biome]);
  }
  if (c !== lastChunk) {
    lastChunk = c;
    if (c > 1 && ev.state === 'sail' && biome !== 'whirlpool' && Math.random() < 0.15) setTimeout(() => ev.state === 'sail' && startAnchor('breakdown'), 2500);
  }
  distEl.textContent = T(`航程 ${Math.max(0, Math.floor(shipX)).toLocaleString()} 米`, `Distance ${Math.max(0, Math.floor(shipX)).toLocaleString()} m`);
}

function updateSkyStuff(dt, t) {
  const cx = camera.position.x;
  for (const c of clouds) {
    c.position.x += dt * c.userData.speed * (1 + weather.cur.storm * 4);
    if (c.position.x < cx - 520) c.position.x += 1240;
    if (c.position.x > cx + 720) c.position.x -= 1240;
  }
  for (const s of gulls) {
    const a = t * s.speed + s.phase;
    const pos = (aa) => new THREE.Vector3(shipX + s.off + Math.cos(aa) * s.rad, s.h + Math.sin(aa * 1.7) * 2, s.z + Math.sin(aa) * s.rad * 0.5);
    s.g.position.copy(pos(a));
    s.g.lookAt(pos(a + 0.05));
    s.g.rotateZ(Math.sin(a) * 0.3);
    const flap = Math.sin(t * 7 + s.phase) * 0.6;
    s.g.userData.wingL.rotation.z = flap;
    s.g.userData.wingR.rotation.z = -flap;
    s.g.visible = weather.cur.storm < 0.6;
  }
}

// ---------- ship detail view ----------
let inspecting = false;
let inspector = null;
const shipDelta = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tipEl = $('tip');
function hitShip(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObject(ship, true).length > 0;
}
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; inspector?.poke(); });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || !inspector) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = null;
  if (moved < 6 && inspecting && !inRoom && !inspector.blocked) {
    // a click on empty space closes the open card first, then leaves the ship view
    if (inspector.card.classList.contains('show')) inspector.card.classList.remove('show');
    else if (!hitShip(e)) inspector.exit();
    return;
  }
  if (moved < 6 && !inspecting && hitShip(e)) inspector.enter();
});
let hoverTick = 0;
renderer.domElement.addEventListener('pointermove', (e) => {
  if (inspecting || !inspector || performance.now() - hoverTick < 60) return;
  hoverTick = performance.now();
  const over = hitShip(e);
  renderer.domElement.style.cursor = over ? 'pointer' : '';
  tipEl.classList.toggle('show', over);
  tipEl.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 12}px)`;
});

// ---------- walk-in rooms ----------
import { showLoader, hideLoader, loaderShownFor } from './loader.js';
import { hooks } from './story/hooks.js';
import { initStory } from './story/game.js';
import { initShipMap } from './shipmap.js';
import { initMusic } from './music.js';
import './minigames/mg_volume.js';   // 小游戏里的音量按钮
import { initSfx, synth as sfxSynth, play as sfxPlay } from './sfx.js';
const ROOM_LABEL = EN ? { suite: 'Sea-View Suite', dining: 'Dome Restaurant', theater: 'Grand Theatre', spa: 'SPA', lounge: 'Starlight Lounge', bridge: 'Bridge', pool: 'Bow Pool', kitchen: "Ship's Galley" }
  : { suite: '海景套房', dining: '穹顶餐厅', theater: '海洋大剧院', spa: 'SPA 水疗', lounge: '星光酒廊', bridge: '观景驾驶台', pool: '船头泳池', kitchen: '船上厨房' };
import { SUITES } from './suites.js';
for (const [id, S] of Object.entries(SUITES)) ROOM_LABEL[id] = S.name;
const roomLabel = (id) => ROOM_LABEL[id || 'suite'] || T('船舱', 'Cabins');
let rooms = null;
let inRoom = false;
const fadeEl = $('fade');
const fade = (on) => new Promise((res) => { fadeEl.classList.toggle('on', on); setTimeout(res, 450); });
async function enterRoom(id) {
  if (!rooms || inRoom) return;
  await fade(true);
  showLoader(roomLabel(id), hooks.memory());
  const name = await rooms.enter(id || 'suite');
  inRoom = true;
  inspector.blocked = true;
  document.body.classList.add('in-room');
  $('room-name').textContent = name;
  await hideLoader();
  await fade(false);
}
async function exitRoom() {
  if (!inRoom) return;
  await fade(true);
  showLoader(T('游轮航线', 'the voyage'));
  rooms.exit();
  inRoom = false;
  inspector.blocked = false;
  document.body.classList.remove('in-room');
  await hideLoader(1200);
  await fade(false);
}
// go to a room (or back out to the voyage with id = null); force = reload the same room
async function goRoom(id, force = false) {
  if (!rooms) return;
  if (id == null) { if (inRoom) await exitRoom(); return; }
  if (!inRoom) return enterRoom(id);
  if (id === rooms.current && !force) return;
  await fade(true);
  showLoader(roomLabel(id), hooks.memory());
  $('room-name').textContent = await rooms.enter(id);
  await hideLoader();
  await fade(false);
}

$('exit-room').addEventListener('click', exitRoom);
addEventListener('keydown', (e) => { if (e.code === 'Escape' && inRoom && !hooks.modal() && !hooks.replay()) exitRoom(); });

const clock = new THREE.Clock();
let t = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;
  if (inRoom) {
    // the voyage carries on while you are on the bridge, so its screens stay live
    if (rooms.current === 'bridge' && ev.state === 'sail' && !paused) shipX += shipSpeed * dt;
    rooms.update(dt, t);
    renderer.render(rooms.scene, rooms.camera);
    requestAnimationFrame(frame);
    return;
  }
  P_U.uTime.value = t;
  const prevShip = ship.position.clone();
  updateShip(dt, t);
  shipDelta.subVectors(ship.position, prevShip);
  world.shipX = shipX;
  world.update(camera.position.x, t, dt);
  weather.update(dt, t, camera.position.x, biomeAt(shipX));
  wake.update(dt, t);
  smoke.update(dt);
  updateSkyStuff(dt, t);
  updateCamera(dt);
  water.position.x = Math.round(camera.position.x / WATER_CELL) * WATER_CELL;
  sky.position.copy(camera.position);
  if (alertTimer > 0) { alertTimer -= dt; if (alertTimer <= 0) alertEl.classList.remove('show'); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- boot ----------
import { U as P_U } from './ocean.js';
const loadingEl = $('loading');
(async () => {
  // Only the ship and the sailor are needed for the first screen; they load side by side.
  // The sea creatures and the suite diorama (~9 MB) load afterwards, in the background.
  loadingEl.textContent = T('游轮装载中…', 'Loading the ship…');
  const sailorP = loadCharacter('assets/models/sailor.glb', 1.35);
  const gltf = await new GLTFLoader().loadAsync('assets/luxury_cruise_ship_lowpoly.glb');
  const model = gltf.scene;
  const inner = new THREE.Group();
  inner.add(model);
  let box = new THREE.Box3().setFromObject(inner);
  let size = box.getSize(new THREE.Vector3());
  if (size.z > size.x) model.rotation.y = Math.PI / 2;
  box = new THREE.Box3().setFromObject(inner);
  size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  inner.scale.setScalar(SHIP_LENGTH / size.x);
  inner.position.y = -1.4;
  ship.add(inner);
  inspector = new Inspector({
    camera, controls, scene, ship, shipModel: inner,
    onToggle: (on) => {
      inspecting = on;
      tipEl.classList.remove('show');
      document.body.classList.toggle('inspecting', on);
      if (!on) { freeCam = false; controls.enabled = false; $('mode').textContent = T('跟随视角', 'Follow camera'); camPos.copy(camera.position); camTarget.copy(controls.target); }
    },
  });
  inspector.onEnterRoom = enterRoom;
  loadingEl.textContent = T('小人装载中…', 'Loading your sailor…');
  const player = await sailorP;
  rooms = new RoomScene(renderer, player);
  initTouch(rooms);
  rooms.onDoor = (id) => goRoom(id); // walking through a door switches rooms
  window.__music = initMusic(() => ({
    title: hooks.titleOpen(), loading: loaderShownFor() > 2500, // short door-to-door loads keep the current music
    inRoom, room: inRoom ? rooms.current : null, weather: weather.key, story: hooks.active, ch: hooks.chapter(), silent: hooks.silent(), game: hooks.game(),
  }));
  window.__sfx = initSfx(() => {
    const room = inRoom ? rooms.current : null, p = rooms.char?.obj?.position;
    return { inRoom, room, weather: weather.key, ev: ev.state, story: hooks.active, ch: hooks.chapter(),
      clockDist: room === 'theater' && hooks.active && hooks.chapter() >= 4 && p ? Math.hypot(p.x + 5, p.z + 7) : null };
  });
  initStory({ goRoom, placePlayer: (x, z, ry) => rooms.placeAt(x, z, ry), setShipX: (x) => { shipX = x; }, setWeather: (k) => weather.set(k), inRoom: () => inRoom, roomId: () => (inRoom ? rooms.current : null) });
  // the deck map replaces the room list (set up after the story so it can wrap hooks.modal)
  const shipMap = initShipMap({ goRoom, currentRoom: () => (inRoom ? rooms.current : null), hooks });
  $('open-map').addEventListener('click', () => { $('open-map').dataset.sfx = '1'; sfxPlay('click', { vol: 0.8 }); shipMap.show(true); });
  rooms.nav = () => ({ x: shipX, speed: shipSpeed, weather: WEATHERS[weather.key].name, wkey: weather.key, state: ev.state });
  camera.position.copy(camPos);
  world.update(shipX + CAM.lead, 0, 0, true);
  weatherEl.textContent = WEATHERS[weather.key].name;
  loadingEl.remove();
  frame();
  // creatures spawn in sea chunks built after this finishes (spawn() returns null until then)
  setTimeout(() => loadModels(), 1500);
})();

window.__scene = {
  setShipX: (x) => { shipX = x; }, setPaused: (p) => { paused = p; }, weather, world, camera, controls,
  anchor: () => startAnchor('breakdown'), get state() { return ev.state; },
  room: (id) => { inspector.enter(); return enterRoom(id); }, get rooms() { return rooms; },
};
