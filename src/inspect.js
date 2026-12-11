// Ship detail view: click the ship to fly the camera in, orbit it, jump to
// preset angles, read labelled hotspots, open the interior cutaway and the
// luxury suite.
import * as THREE from 'three';
import { spawn } from './models.js';
import { buildInterior } from './interior.js';
import { ROOM_FOR } from './rooms.js';
import { T, EN } from './i18n.js';

// Hotspots as fractions of the ship's bounding box:
// fx -0.5 (stern) .. 0.5 (bow), fy 0 (keel) .. 1 (top), fz -0.5 (port/back) .. 0.5 (starboard/camera side)
const EXTERIOR = [
  { id: 'bowpool', name: T('船头星空泳池', 'Bow Starlight Pool'), fx: 0.36, fy: 0.42, fz: 0.0, desc: T('船头的环形泳池，四周是日光躺椅，航行时可以迎着海风畅游。', 'A round pool at the bow ringed with sun loungers — swim into the sea breeze as you sail.') },
  { id: 'bridge', name: T('观景驾驶台', 'Bridge'), fx: 0.2, fy: 0.72, fz: 0.45, desc: T('游轮的指挥中心，两侧伸出的观景翼可以俯瞰整片海面。', "The ship's command centre; its wings look out over the whole sea.") },
  { id: 'skypool', name: T('顶层无边泳池', 'Top-Deck Infinity Pool'), fx: -0.02, fy: 0.8, fz: 0.0, desc: T('位于最高层甲板的无边泳池，配有玻璃观景台与泳池酒吧。', 'An infinity pool on the highest deck, with a glass viewing deck and a pool bar.') },
  { id: 'radar', name: T('导航雷达球', 'Radar Dome'), fx: 0.1, fy: 0.95, fz: 0.15, desc: T('白色雷达罩里是卫星导航与气象雷达，全天候守护航行安全。', 'Satellite navigation and weather radar inside the white dome keep the voyage safe around the clock.') },
  { id: 'funnel', name: T('金色烟囱', 'Golden Funnel'), fx: -0.28, fy: 0.97, fz: 0.0, desc: T('流线型烟囱带有金色航线标志，是这艘船最醒目的轮廓。', "The streamlined funnel with the cruise line's gold emblem — the ship's most striking silhouette.") },
  { id: 'boats', name: T('金色救生艇', 'Golden Lifeboats'), fx: 0.02, fy: 0.42, fz: 0.5, desc: T('一排封闭式金色救生艇，每艘可容纳 150 人。', 'A row of enclosed golden lifeboats, each holding 150 people.') },
  { id: 'suite', name: T('海景阳台套房', 'Sea-View Balcony Suite'), fx: -0.14, fy: 0.6, fz: 0.5, desc: T('带私人阳台的顶级套房，点击下方按钮进入参观。', 'A top suite with a private balcony. Click the button below to step inside.'), suite: true },
  { id: 'stern', name: T('船尾日光甲板', 'Stern Sun Deck'), fx: -0.45, fy: 0.55, fz: 0.0, desc: T('层层退台的船尾甲板，傍晚是观赏日落的最佳位置。', 'Terraced decks at the stern — the best spot for watching the sunset.') },
  { id: 'prop', name: T('推进螺旋桨', 'Propellers'), fx: -0.47, fy: 0.03, fz: 0.0, desc: T('水线以下的双螺旋桨与舵，推动游轮以 23 节航速前进。', 'Twin propellers and rudder below the waterline drive the ship at 23 knots.') },
];
const VIEWS = {
  orbit: { dir: [0.75, 0.45, 1.0], dist: 1.25 },
  front: { dir: [1, 0.12, 0.0001], dist: 0.95 },
  side: { dir: [0.0001, 0.12, 1], dist: 1.05 },
  top: { dir: [0.0001, 1, 0.05], dist: 1.25 },
  stern: { dir: [-1, 0.25, 0.35], dist: 1.0 },
  cutaway: { dir: [0.08, 0.1, 1], dist: 0.72 },
  suite: { dir: [0.8, 0.7, 1], dist: 1.6 },
};

export class Inspector {
  constructor({ camera, controls, scene, ship, shipModel, onToggle }) {
    Object.assign(this, { camera, controls, scene, ship, shipModel, onToggle });
    this.active = false;
    this.mode = 'exterior';
    this.fly = null;
    this.ui = document.getElementById('inspect');
    this.labels = document.getElementById('labels');
    this.card = document.getElementById('card');
    this.box = new THREE.Box3();
    this.cutaway = null;
    this.suite = null;
    this.idle = 0;
    this.buildUI();
  }

  // ---------- UI ----------
  buildUI() {
    this.ui.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => (b.dataset.view === 'suite' ? this.onEnterRoom?.('suite') : this.setView(b.dataset.view))));
    this.ui.querySelector('#exit-inspect').addEventListener('click', () => this.exit());
    this.card.querySelector('.close').addEventListener('click', () => this.card.classList.remove('show'));
    this.card.querySelector('.enter').addEventListener('click', () => { this.card.classList.remove('show'); this.onEnterRoom?.(this.cardRoom); });
    this.hot = [];
    for (const h of EXTERIOR) this.addHot(h, 'exterior');
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.active && !this.blocked) this.exit(); });
  }

  addHot(h, group) {
    const el = document.createElement('div');
    el.className = 'hot';
    el.innerHTML = `<i></i><span>${h.name}</span>`;
    el.addEventListener('click', (e) => { e.stopPropagation(); this.showCard(h); });
    this.labels.appendChild(el);
    this.hot.push({ h, el, group, p: new THREE.Vector3() });
  }

  // Ship model bounds in ship-local coordinates.
  localBox() {
    const rot = this.ship.rotation.clone();
    const pos = this.ship.position.clone();
    this.ship.rotation.set(0, 0, 0);
    this.ship.position.set(0, 0, 0);
    this.ship.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(this.shipModel);
    this.ship.rotation.copy(rot);
    this.ship.position.copy(pos);
    this.ship.updateMatrixWorld(true);
    return b;
  }

  // Slice the hull along its centre line and show the decks inside.
  setCut(on) {
    if (on && !this.interior) {
      const built = buildInterior(this.localBox());
      this.interior = built.group;
      for (const h of built.hotspots) this.addHot(h, 'cutaway');
      this.plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.02);
    }
    if (this.interior) {
      if (on && !this.interior.parent) this.ship.add(this.interior);
      if (!on && this.interior.parent) this.ship.remove(this.interior);
    }
    this.shipModel.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.userData.side === undefined) {
          m.userData.side = m.side;
          // Inner faces of the cut hull render as a warm, darker interior shell.
          m.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
              '#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.55, 0.42, 0.3), 0.6) * 0.75;');
          };
        }
        m.clippingPlanes = on ? [this.plane] : null;
        m.side = on ? THREE.DoubleSide : m.userData.side;
        m.needsUpdate = true;
      }
    });
  }

  showCard(h) {
    this.card.querySelector('h3').textContent = h.name;
    this.card.querySelector('p').textContent = h.desc;
    this.cardRoom = ROOM_FOR[h.id] || ROOM_FOR[h.name] || (h.suite ? 'suite' : null);
    this.card.querySelector('.enter').style.display = this.cardRoom ? '' : 'none';
    this.card.classList.add('show');
  }

  // ---------- enter / exit ----------
  enter() {
    if (this.active) return;
    this.active = true;
    this.saved = { pos: this.camera.position.clone(), target: new THREE.Vector3() };
    this.camera.getWorldDirection(this.saved.target);
    this.saved.target.multiplyScalar(60).add(this.camera.position);
    this.controls.enabled = true;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 140;
    this.ui.classList.add('show');
    this.labels.classList.add('show');
    this.onToggle?.(true);
    this.setView('orbit');
  }

  exit() {
    if (!this.active) return;
    this.setMode('exterior');
    this.card.classList.remove('show');
    this.ui.classList.remove('show');
    this.labels.classList.remove('show');
    this.controls.enabled = false;
    this.active = false;
    this.onToggle?.(false);
  }

  setMode(mode) {
    this.mode = mode;
    this.shipModel.visible = mode !== 'suite';
    this.setCut(mode === 'cutaway');
    if (mode === 'suite' && !this.suite) {
      this.suite = spawn('suite');
      if (this.suite) {
        this.suite.rotation.y = Math.PI / 2; // open side of the diorama faces the camera
        this.fitTo(this.suite, 'max', 16);
      }
    }
    for (const [obj, m] of [[this.suite, 'suite']]) {
      if (!obj) continue;
      if (mode === m && !obj.parent) this.ship.add(obj);
      if (mode !== m && obj.parent) obj.parent.remove(obj);
    }
    this.ui.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === this.view));
  }

  shipLength() {
    this.box.setFromObject(this.shipModel);
    return this.box.max.x - this.box.min.x;
  }

  // Scale a model to a size and seat it where the ship's hull sits.
  fitTo(obj, axis, size) {
    const b = new THREE.Box3().setFromObject(obj);
    const s = b.getSize(new THREE.Vector3());
    if (s.z > s.x && axis === 'x') obj.rotation.y = Math.PI / 2;
    const b2 = new THREE.Box3().setFromObject(obj);
    const s2 = b2.getSize(new THREE.Vector3());
    const len = axis === 'x' ? s2.x : Math.max(s2.x, s2.y, s2.z);
    obj.scale.multiplyScalar(size / len);
    const b3 = new THREE.Box3().setFromObject(obj);
    const c = b3.getCenter(new THREE.Vector3());
    obj.position.x -= c.x;
    obj.position.z -= c.z;
    obj.position.y += (axis === 'x' ? -1.4 : 1.5) - b3.min.y;
  }

  focusBox() {
    const target = this.mode === 'suite' ? this.suite : this.shipModel;
    this.ship.updateMatrixWorld(true);
    this.box.setFromObject(target || this.shipModel);
    return this.box;
  }

  setView(name) {
    this.view = name;
    this.setMode(name === 'cutaway' ? 'cutaway' : name === 'suite' ? 'suite' : 'exterior');
    const b = this.focusBox();
    const center = b.getCenter(new THREE.Vector3());
    const size = b.getSize(new THREE.Vector3());
    const v = VIEWS[name];
    const radius = Math.max(size.x, size.y, size.z);
    const dir = new THREE.Vector3(...v.dir).normalize();
    const to = center.clone().addScaledVector(dir, radius * v.dist);
    // Nudge the framing left so the info panel on the right doesn't cover the ship.
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir);
    if (right.lengthSq() > 1e-4) {
      right.normalize().multiplyScalar(radius * v.dist * 0.09);
      to.add(right);
      center.add(right);
    }
    this.flyTo(to, center);
    this.card.classList.remove('show');
  }

  flyTo(pos, target, dur = 1.3) {
    this.fly = {
      t: 0, dur,
      p0: this.camera.position.clone(), p1: pos.clone(),
      t0: this.controls.target.clone(), t1: target.clone(),
    };
    if (!this.active) this.fly.t0.copy(this.saved?.target ?? target);
    this.idle = 0;
  }

  // ---------- per frame ----------
  update(dt, shipDelta) {
    if (!this.active) return;
    // Keep the camera riding along with the (bobbing) ship.
    if (shipDelta) {
      this.camera.position.add(shipDelta);
      this.controls.target.add(shipDelta);
      if (this.fly) { this.fly.p1.add(shipDelta); this.fly.t1.add(shipDelta); this.fly.p0.add(shipDelta); this.fly.t0.add(shipDelta); }
    }
    if (this.fly) {
      this.fly.t += dt;
      const k = Math.min(this.fly.t / this.fly.dur, 1);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.camera.position.lerpVectors(this.fly.p0, this.fly.p1, e);
      this.controls.target.lerpVectors(this.fly.t0, this.fly.t1, e);
      if (k >= 1) this.fly = null;
    } else {
      this.idle += dt;
      // Slow auto-orbit in the overview after a few idle seconds.
      if (this.view === 'orbit' && this.idle > 4) {
        const off = this.camera.position.clone().sub(this.controls.target);
        off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.12);
        this.camera.position.copy(this.controls.target).add(off);
      }
    }
    this.controls.update();
    this.updateLabels();
  }

  poke() { this.idle = 0; }

  updateLabels() {
    const w = innerWidth, h = innerHeight;
    const group = this.mode;
    const target = this.shipModel;
    this.box.setFromObject(target);
    const b = this.box;
    const size = b.getSize(new THREE.Vector3());
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    for (const o of this.hot) {
      const show = this.active && !this.fly && o.group === group && target;
      if (!show) { o.el.style.display = 'none'; continue; }
      if (o.h.pos) o.p.copy(o.h.pos).applyMatrix4(this.ship.matrixWorld);
      else o.p.set(
        b.min.x + (o.h.fx + 0.5) * size.x,
        b.min.y + o.h.fy * size.y,
        b.min.z + (o.h.fz + 0.5) * size.z,
      );
      const toP = o.p.clone().sub(this.camera.position);
      if (toP.dot(camDir) < 0) { o.el.style.display = 'none'; continue; }
      const s = o.p.clone().project(this.camera);
      o.el.style.display = '';
      o.el.style.transform = `translate(${(s.x * 0.5 + 0.5) * w}px, ${(-s.y * 0.5 + 0.5) * h}px)`;
    }
  }
}
