// Weather & time-of-day: blends sky, light, fog, waves and particle effects.
import * as THREE from 'three';
import { U, env } from './ocean.js';
import { CLOUD_MAT } from './props.js';
import { BEAM_U } from './props_extra.js';
import { T, EN } from './i18n.js';

const C = (h) => new THREE.Color(h);
const SUN_DAY = new THREE.Vector3(-0.35, 0.62, 0.7).normalize();
const SUN_LOW = new THREE.Vector3(-0.75, 0.13, 0.65).normalize();
const MOON = new THREE.Vector3(0.35, 0.55, 0.6).normalize();

export const WEATHERS = {
  sunny:   { name: T('☀️ 晴天', '☀️ Sunny'),   zenith: C('#2b7fd8'), horizon: C('#cdeeff'), sunColor: C('#fff6e5'), sun: 2.4, hemi: 1.1, envI: 0.7, fog: C('#cdeeff'), fogNear: 260, fogFar: 1100, amp: 1.0, light: 1.0, glow: 1, cloud: C('#ffffff'), cloudA: 1, rain: 0, snow: 0, storm: 0, stars: 0, aurora: 0, rainbow: 0, dark: 0, sunDir: SUN_DAY, exposure: 1.05 },
  cloudy:  { name: T('⛅ 多云', '⛅ Cloudy'),   zenith: C('#5f86b0'), horizon: C('#c9d6e0'), sunColor: C('#eef2f6'), sun: 1.3, hemi: 1.0, envI: 0.5, fog: C('#c9d6e0'), fogNear: 200, fogFar: 900, amp: 1.3, light: 0.85, glow: 0.3, cloud: C('#d5dbe2'), cloudA: 1, rain: 0, snow: 0, storm: 0, stars: 0, aurora: 0, rainbow: 0, dark: 0.1, sunDir: SUN_DAY, exposure: 1.0 },
  rain:    { name: T('🌧️ 小雨', '🌧️ Light rain'),   zenith: C('#4d6680'), horizon: C('#9fb0bf'), sunColor: C('#d0d8e0'), sun: 0.6, hemi: 0.8, envI: 0.35, fog: C('#9fb0bf'), fogNear: 110, fogFar: 600, amp: 1.7, light: 0.7, glow: 0, cloud: C('#8e9aa6'), cloudA: 1, rain: 0.6, snow: 0, storm: 0, stars: 0, aurora: 0, rainbow: 0, dark: 0.35, sunDir: SUN_DAY, exposure: 1.0 },
  storm:   { name: T('⛈️ 暴风雨', '⛈️ Storm'), zenith: C('#1c2634'), horizon: C('#47566a'), sunColor: C('#a9b4c2'), sun: 0.25, hemi: 0.55, envI: 0.2, fog: C('#47566a'), fogNear: 60, fogFar: 380, amp: 2.7, light: 0.45, glow: 0, cloud: C('#4b5560'), cloudA: 1, rain: 1, snow: 0, storm: 1, stars: 0, aurora: 0, rainbow: 0, dark: 0.8, sunDir: SUN_DAY, exposure: 1.0 },
  fog:     { name: T('🌫️ 大雾', '🌫️ Fog'),   zenith: C('#b8c6d0'), horizon: C('#dfe6ea'), sunColor: C('#f0f0f0'), sun: 0.9, hemi: 1.0, envI: 0.5, fog: C('#dfe6ea'), fogNear: 15, fogFar: 210, amp: 0.8, light: 0.85, glow: 0.2, cloud: C('#e8edf0'), cloudA: 0.6, rain: 0, snow: 0, storm: 0, stars: 0, aurora: 0, rainbow: 0, dark: 0.45, sunDir: SUN_DAY, exposure: 1.0 },
  snow:    { name: T('❄️ 飘雪', '❄️ Snow'),   zenith: C('#8fa8c2'), horizon: C('#e3ecf3'), sunColor: C('#e8f0ff'), sun: 1.0, hemi: 1.1, envI: 0.5, fog: C('#e3ecf3'), fogNear: 90, fogFar: 520, amp: 1.1, light: 0.9, glow: 0.2, cloud: C('#eef2f6'), cloudA: 1, rain: 0, snow: 1, storm: 0, stars: 0, aurora: 0, rainbow: 0, dark: 0.2, sunDir: SUN_DAY, exposure: 1.0 },
  sunset:  { name: T('🌇 黄昏', '🌇 Sunset'),   zenith: C('#3b4f8c'), horizon: C('#ffb27a'), sunColor: C('#ffb070'), sun: 1.8, hemi: 0.75, envI: 0.45, fog: C('#f2b48a'), fogNear: 200, fogFar: 900, amp: 1.0, light: 0.82, glow: 1.4, cloud: C('#ffc9a3'), cloudA: 1, rain: 0, snow: 0, storm: 0, stars: 0.15, aurora: 0, rainbow: 0, dark: 0.35, sunDir: SUN_LOW, exposure: 1.0 },
  night:   { name: T('🌙 星夜', '🌙 Starry night'),   zenith: C('#040a1c'), horizon: C('#132a4d'), sunColor: C('#9fb8ff'), sun: 0.35, hemi: 0.35, envI: 0.12, fog: C('#0e1d36'), fogNear: 140, fogFar: 750, amp: 1.0, light: 0.38, glow: 0.4, cloud: C('#27324b'), cloudA: 0.8, rain: 0, snow: 0, storm: 0, stars: 1, aurora: 1, rainbow: 0, dark: 1, sunDir: MOON, exposure: 1.1 },
  rainbow: { name: T('🌈 雨后彩虹', '🌈 Rainbow'), zenith: C('#3a8ad8'), horizon: C('#d6f1ff'), sunColor: C('#fff6e5'), sun: 2.2, hemi: 1.1, envI: 0.7, fog: C('#d6f1ff'), fogNear: 240, fogFar: 1000, amp: 1.2, light: 1.0, glow: 1, cloud: C('#f5f8fb'), cloudA: 1, rain: 0, snow: 0, storm: 0, stars: 0, aurora: 0, rainbow: 1, dark: 0, sunDir: SUN_DAY, exposure: 1.05 },
};
export const CYCLE = ['sunny', 'cloudy', 'rain', 'storm', 'rainbow', 'fog', 'sunset', 'night', 'snow'];

const NUM_KEYS = ['sun', 'hemi', 'envI', 'fogNear', 'fogFar', 'amp', 'light', 'glow', 'cloudA', 'rain', 'snow', 'storm', 'stars', 'aurora', 'rainbow', 'dark', 'exposure'];
const COL_KEYS = ['zenith', 'horizon', 'sunColor', 'fog', 'cloud'];

function cloneState(w) {
  const s = {};
  for (const k of NUM_KEYS) s[k] = w[k];
  for (const k of COL_KEYS) s[k] = w[k].clone();
  s.sunDir = w.sunDir.clone();
  return s;
}

// ---------- particle layers ----------
function makeRain(count = 3000) {
  const pos = new Float32Array(count * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xcfe3f5, transparent: true, opacity: 0 });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 8;
  const seed = [];
  for (let i = 0; i < count; i++) seed.push([Math.random() * 360 - 160, Math.random() * 70, Math.random() * 120 - 70]);
  return {
    obj: lines,
    update(dt, cx, amount, wind) {
      mat.opacity = amount * 0.55;
      lines.visible = amount > 0.01;
      if (!lines.visible) return;
      const n = Math.floor(count * Math.min(1, amount + 0.2));
      for (let i = 0; i < count; i++) {
        const s = seed[i];
        s[1] -= dt * 55;
        s[0] -= dt * wind;
        if (s[1] < -1) { s[1] += 70; s[0] = Math.random() * 360 - 160; }
        const x = cx + ((s[0] % 360) + 360) % 360 - 160;
        const vis = i < n ? 1 : 0;
        pos.set([x, s[1] * vis - 50 * (1 - vis), s[2], x + wind * 0.03, s[1] * vis + 1.6 - 50 * (1 - vis), s[2]], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

function makeSnow(count = 2500) {
  const pos = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, transparent: true, opacity: 0, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const seed = [];
  for (let i = 0; i < count; i++) seed.push([Math.random() * 360 - 160, Math.random() * 60, Math.random() * 110 - 50, Math.random() * 6]);
  return {
    obj: pts,
    update(dt, cx, amount, t) {
      mat.opacity = amount * 0.9;
      pts.visible = amount > 0.01;
      if (!pts.visible) return;
      for (let i = 0; i < count; i++) {
        const s = seed[i];
        s[1] -= dt * 4;
        if (s[1] < -1) s[1] += 60;
        pos.set([cx + ((s[0] % 360) + 360) % 360 - 160 + Math.sin(t + s[3]) * 1.5, s[1], s[2] + Math.cos(t * 0.7 + s[3])], i * 3);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

function makeStars(count = 1600) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 0.9 + 0.08, Math.random() * 2 - 1).normalize().multiplyScalar(3000);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -9;
  return { obj: pts, mat };
}

function makeAurora() {
  const g = new THREE.Group();
  const u = { uTime: U.uTime, uAlpha: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: u,
    vertexShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv;
      void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * 0.01 + uTime * 0.3) * 60.0; p.y += sin(p.x * 0.02 + uTime * 0.5) * 10.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAlpha; varying vec2 vUv;
      void main(){ float band = pow(sin(vUv.x * 40.0 + uTime * 0.8 + sin(vUv.x * 9.0) * 2.0) * 0.5 + 0.5, 3.0);
        vec3 col = mix(vec3(0.2, 1.0, 0.6), vec3(0.7, 0.3, 1.0), vUv.y);
        float a = (1.0 - vUv.y) * smoothstep(0.0, 0.25, vUv.y) * (0.4 + 0.6 * band) * uAlpha;
        gl_FragColor = vec4(col, a * 0.7); }`,
  });
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 160, 120, 1), mat);
    m.position.set(i * 200 - 200, 230 + i * 30, -900 - i * 120);
    g.add(m);
  }
  g.renderOrder = -8;
  return { obj: g, u };
}

function makeRainbow() {
  const u = { uAlpha: { value: 0 } };
  const geo = new THREE.RingGeometry(380, 440, 96, 1, 0, Math.PI);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: u,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uAlpha; varying vec2 vP;
      vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main(){ float t = (length(vP) - 380.0) / 60.0;
        float edge = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t);
        float foot = smoothstep(0.0, 120.0, vP.y);
        gl_FragColor = vec4(hue(0.8 - t * 0.8), edge * foot * 0.5 * uAlpha); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -7;
  return { obj: m, u };
}

// Glowing plankton that appears underwater at night.
function makeBioGlow(count = 700) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([Math.random() * 400 - 150, -1 - Math.random() * 30, Math.random() * 40 - 18], i * 3);
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const u = { uTime: U.uTime, uAlpha: { value: 0 }, uCamX: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: /* glsl */ `attribute float aSeed; uniform float uTime, uCamX; varying float vA;
      void main(){ vec3 p = position; p.x = uCamX - 150.0 + mod(p.x - uCamX + 150.0, 400.0); p.y += sin(uTime * 0.5 + aSeed * 20.0) * 0.8;
        vA = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 2.0 + aSeed * 50.0), 3.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = 180.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uAlpha; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        gl_FragColor = vec4(0.3, 1.0, 0.95, (1.0 - d * 2.0) * vA * uAlpha); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  return { obj: pts, u };
}

// ---------- the controller ----------
export class Weather {
  constructor({ scene, renderer, sunLight, hemiLight, shipLight }) {
    Object.assign(this, { scene, renderer, sunLight, hemiLight, shipLight });
    this.key = 'sunny';
    this.cur = cloneState(WEATHERS.sunny);
    this.timer = 0;
    this.duration = 40;
    this.auto = true;
    this.rain = makeRain();
    this.snow = makeSnow();
    this.stars = makeStars();
    this.aurora = makeAurora();
    this.rainbow = makeRainbow();
    this.bio = makeBioGlow();
    this.flash = 0;
    this.nextBolt = 3;
    this.bolt = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf0f6ff, transparent: true, opacity: 0, fog: false }));
    this.bolt.frustumCulled = false;
    scene.add(this.rain.obj, this.snow.obj, this.stars.obj, this.aurora.obj, this.rainbow.obj, this.bio.obj, this.bolt);
    this.onChange = null;
  }

  set(key) {
    if (!WEATHERS[key]) return;
    this.key = key;
    this.timer = 0;
    this.onChange?.(WEATHERS[key].name);
  }

  next(manual = false) {
    if (manual) {
      this.set(CYCLE[(CYCLE.indexOf(this.key) + 1) % CYCLE.length]);
      return;
    }
    // Natural-ish transitions: rain tends to clear into a rainbow, etc.
    const r = Math.random();
    const map = {
      sunny: r < 0.5 ? 'cloudy' : r < 0.75 ? 'sunset' : 'fog',
      cloudy: r < 0.55 ? 'rain' : 'sunny',
      rain: r < 0.45 ? 'storm' : 'rainbow',
      storm: r < 0.6 ? 'rain' : 'rainbow',
      rainbow: 'sunny',
      fog: r < 0.5 ? 'sunny' : 'cloudy',
      sunset: 'night',
      night: r < 0.6 ? 'sunny' : 'fog',
      snow: r < 0.5 ? 'cloudy' : 'sunny',
    };
    this.set(map[this.key]);
  }

  update(dt, t, camX, biome) {
    this.timer += dt;
    if (this.auto && this.timer > this.duration) {
      if (biome === 'glacier' && this.key !== 'snow' && Math.random() < 0.6) this.set('snow');
      else this.next();
    }
    const target = WEATHERS[this.key];
    const k = 1 - Math.exp(-dt * 0.6);
    const c = this.cur;
    for (const key of NUM_KEYS) c[key] += (target[key] - c[key]) * k;
    for (const key of COL_KEYS) c[key].lerp(target[key], k);
    c.sunDir.lerp(target.sunDir, k).normalize();

    // Lightning.
    this.flash = Math.max(0, this.flash - dt * 4);
    if (c.storm > 0.5) {
      this.nextBolt -= dt;
      if (this.nextBolt < 0) {
        this.nextBolt = 2 + Math.random() * 5;
        this.flash = 1;
        const pts = [];
        let x = camX + Math.random() * 300 - 100, y = 140;
        const z = -80 - Math.random() * 150;
        while (y > 0) { pts.push(new THREE.Vector3(x, y, z)); x += (Math.random() - 0.5) * 18; y -= 8 + Math.random() * 10; }
        pts.push(new THREE.Vector3(x, 0, z));
        this.bolt.geometry.dispose();
        this.bolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
      }
    }
    this.bolt.material.opacity = this.flash > 0.6 ? 1 : 0;

    // Apply to the scene.
    U.uZenith.value.copy(c.zenith);
    U.uHorizon.value.copy(c.horizon);
    U.uSky.value.copy(c.horizon).lerp(c.zenith, 0.25);
    U.uFog.value.copy(c.fog);
    U.uFogNear.value = c.fogNear;
    U.uFogFar.value = c.fogFar;
    U.uSun.value.copy(c.sunDir);
    U.uSunGlow.value = c.glow;
    U.uLight.value = c.light + this.flash * 0.4;
    U.uFlash.value = this.flash * 0.6;
    U.uAmp.value = c.amp;
    env.amp = c.amp;
    this.scene.fog.color.copy(c.fog);
    this.scene.fog.near = c.fogNear;
    this.scene.fog.far = c.fogFar;
    this.scene.environmentIntensity = c.envI;
    this.sunLight.color.copy(c.sunColor);
    this.sunLight.intensity = c.sun;
    this.sunLight.position.copy(c.sunDir).multiplyScalar(100);
    this.hemiLight.intensity = c.hemi + this.flash * 1.5;
    this.renderer.toneMappingExposure = c.exposure;
    CLOUD_MAT.color.copy(c.cloud);
    CLOUD_MAT.emissive.copy(c.cloud).multiplyScalar(0.35);
    CLOUD_MAT.opacity = c.cloudA;
    this.shipLight.intensity = c.dark * 60;
    BEAM_U.uAlpha.value = THREE.MathUtils.smoothstep(c.dark, 0.25, 0.8);

    this.rain.update(dt, camX, c.rain, 8 + c.storm * 30);
    this.snow.update(dt, camX, c.snow, t);
    this.stars.mat.opacity = c.stars;
    this.stars.obj.position.set(camX, 0, 0);
    this.stars.obj.visible = c.stars > 0.01;
    this.aurora.u.uAlpha.value = c.aurora;
    this.aurora.obj.visible = c.aurora > 0.01;
    this.aurora.obj.position.x = camX;
    this.rainbow.u.uAlpha.value = c.rainbow;
    this.rainbow.obj.visible = c.rainbow > 0.01;
    this.rainbow.obj.position.set(camX + 60, -250, -700);
    this.bio.u.uAlpha.value = c.dark;
    this.bio.obj.visible = c.dark > 0.05;
    this.bio.u.uCamX.value = camX;
  }
}
