// Scene-switch loading screen — a looping 3D scene: the Tripo3D mermaid sits
// on her sea rock playing a golden harp while a rough sunset sea heaves and
// breaks around her. Schools of Tripo3D tropical fish circle the rock (some
// leap out of the water), glowing music notes rise from the harp and gulls
// wheel overhead. Only the caption is HTML.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { T, EN } from './i18n.js';

const TAU = Math.PI * 2;
let el, gl, cap, raf = 0, t0 = 0, last = 0, shownAt = 0, title = '', memo = '';
let S = null; // the three.js scene bundle

// ---------- public API ----------
export function showLoader(name = '', memory = '') {
  ensure();
  title = name; memo = memory;
  shownAt = performance.now();
  if (!raf) { t0 = last = performance.now(); raf = requestAnimationFrame(loop); }
  el.style.opacity = 1;
}
export function setLoaderTitle(name) { title = name; }
// how long the loading screen has been up (0 when hidden) — the music uses it
export const loaderShownFor = () => (el && el.style.opacity === '1' ? performance.now() - shownAt : 0);
// resolves once the animation has been visible at least `min` ms, then fades it out
export async function hideLoader(min = 1500) {
  if (!el) return;
  const wait = min - (performance.now() - shownAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  el.style.opacity = 0;
  await new Promise((r) => setTimeout(r, 360));
  if (el.style.opacity === '0') { cancelAnimationFrame(raf); raf = 0; }
}

function ensure() {
  if (el) return;
  el = document.createElement('div');
  el.id = 'loader';
  Object.assign(el.style, { position: 'fixed', inset: '0', zIndex: 60, opacity: 0, transition: 'opacity .35s', pointerEvents: 'none', background: '#1a1030' });
  gl = document.createElement('canvas');
  Object.assign(gl.style, { width: '100%', height: '100%', display: 'block' });
  cap = document.createElement('div');
  Object.assign(cap.style, {
    position: 'absolute', left: '50%', bottom: '6%', transform: 'translateX(-50%)', color: '#fff6e6', textAlign: 'center',
    font: '600 18px "Microsoft YaHei", system-ui, sans-serif', textShadow: '0 2px 10px rgba(20,10,50,.9)', whiteSpace: 'nowrap',
  });
  el.append(gl, cap);
  document.body.appendChild(el);
  S = build();
}

function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  render(t, dt);
  const dots = '.'.repeat(1 + (Math.floor(t * 2.5) % 3));
  cap.innerHTML = `${T('🧜‍♀️ 小美人鱼正在为你弹奏竖琴', '🧜‍♀️ The little mermaid is playing her harp for you')}${dots}<br><span style="font-size:15px;opacity:.85">${T(`正在前往「${title || '船舱'}」`, `Heading to “${title || 'the cabins'}”`)}</span>${memo ? `<br><i style="font-size:15px;color:#ffb3c8;opacity:${0.55 + 0.45 * Math.sin(t * 2.2)}">${memo}</i>` : ''}`;
}

// ---------- scene ----------
const WAVES = [ // direction (x,z), wavelength, steepness
  [1.0, 0.25, 20, 0.27], [0.7, -0.6, 12, 0.24], [-0.4, 1.0, 8, 0.2], [0.2, 0.9, 5, 0.17], [-0.9, -0.3, 3.1, 0.14],
];
const waveGLSL = /* glsl */ `
  uniform float uTime;
  vec3 gerstner(vec3 p, out vec3 n) {
    vec3 pos = p; vec3 tx = vec3(1.0, 0.0, 0.0), tz = vec3(0.0, 0.0, 1.0);
    ${WAVES.map(([dx, dz, L, st]) => `{
      vec2 d = normalize(vec2(${dx.toFixed(2)}, ${dz.toFixed(2)})); float k = 6.2832 / ${L.toFixed(1)};
      float c = sqrt(9.8 / k); float a = ${st.toFixed(2)} / k;
      float f = k * (dot(d, p.xz) - c * uTime);
      pos.x += d.x * a * cos(f); pos.z += d.y * a * cos(f); pos.y += a * sin(f);
      tx += vec3(-d.x * d.x * ${st.toFixed(2)} * sin(f), d.x * ${st.toFixed(2)} * cos(f), -d.x * d.y * ${st.toFixed(2)} * sin(f));
      tz += vec3(-d.x * d.y * ${st.toFixed(2)} * sin(f), d.y * ${st.toFixed(2)} * cos(f), -d.y * d.y * ${st.toFixed(2)} * sin(f));
    }`).join('\n')}
    n = normalize(cross(tz, tx));
    return pos;
  }`;
// CPU copy of the same waves (for floating things / spray at the rock)
function waveY(x, z, t) {
  let y = 0;
  for (const [dx, dz, L, st] of WAVES) {
    const l = Math.hypot(dx, dz), d0 = dx / l, d1 = dz / l, k = TAU / L, c = Math.sqrt(9.8 / k), a = st / k;
    y += a * Math.sin(k * (d0 * x + d1 * z - c * t));
  }
  return y;
}

function build() {
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe9a28a, 60, 190);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
  const sunDir = new THREE.Vector3(0.55, 0.13, -1).normalize();

  // sunset sky with drifting clouds and early stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uSun: { value: sunDir } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform float uTime; uniform vec3 uSun;
      void main(){
        vec3 d = normalize(vDir); float y = max(d.y, -0.02);
        vec3 col = mix(vec3(1.0,0.72,0.5), vec3(0.55,0.28,0.55), smoothstep(0.0, 0.25, y));
        col = mix(col, vec3(0.12,0.08,0.3), smoothstep(0.2, 0.7, y));
        vec2 p = d.xz / (y + 0.15) * 1.8;
        float n = sin(p.x * 1.1 + uTime * 0.05) * sin(p.y * 1.6) + sin(p.x * 2.7 + p.y * 1.3 - uTime * 0.04) * 0.5;
        float cl = smoothstep(0.3, 1.3, n) * smoothstep(0.02, 0.3, y);
        col = mix(col, mix(vec3(1.0,0.62,0.55), vec3(0.42,0.3,0.55), smoothstep(0.05, 0.4, y)), cl * 0.75);
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0,0.85,0.6) * (pow(s, 1500.0) * 8.0 + pow(s, 16.0) * 0.55);
        float st = step(0.9975, fract(sin(dot(floor(d.xz / (y + 0.3) * 160.0), vec2(12.9898,78.233))) * 43758.5453));
        col += st * smoothstep(0.35, 0.8, y) * (0.6 + 0.4 * sin(uTime * 3.0 + d.x * 90.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);

  // rough sea — Gerstner waves, fresnel sky reflection, sun glitter, crest foam
  const seaMat = new THREE.ShaderMaterial({
    transparent: true, fog: true,
    uniforms: { uTime: { value: 0 }, uSun: { value: sunDir }, ...THREE.UniformsLib.fog },
    vertexShader: /* glsl */ `
      ${waveGLSL}
      varying vec3 vN; varying vec3 vW; varying float vH;
      #include <fog_pars_vertex>
      void main(){
        vec3 n; vec3 p = gerstner(position, n);
        vN = n; vH = p.y; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; uniform float uTime; varying vec3 vN; varying vec3 vW; varying float vH;
      #include <fog_pars_fragment>
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float fr = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 deep = vec3(0.01, 0.07, 0.18), shallow = vec3(0.03, 0.27, 0.4);
        vec3 col = mix(deep, shallow, clamp(vH * 0.28 + 0.35, 0.0, 1.0));
        col *= 0.65 + 0.6 * max(dot(n, normalize(uSun + vec3(0.0, 0.6, 0.0))), 0.0);
        col = mix(col, vec3(0.85, 0.5, 0.55), fr * 0.45);
        vec3 r = reflect(-v, n); float sp = pow(max(dot(r, uSun), 0.0), 160.0);
        col += vec3(1.0, 0.8, 0.55) * sp * 2.5;
        float streak = 0.5 + 0.5 * sin(vW.x * 2.3 + vW.z * 1.7 + uTime * 1.5) * sin(vW.z * 3.1 - uTime);
        float foam = smoothstep(1.05, 1.6, vH) * streak + smoothstep(1.45, 1.8, vH) * 0.6;
        col = mix(col, vec3(0.92, 0.95, 0.97), clamp(foam, 0.0, 0.9));
        gl_FragColor = vec4(col, 0.96);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 260, 320, 320).rotateX(-Math.PI / 2), seaMat);
  sea.renderOrder = 2;
  scene.add(sea);

  scene.add(new THREE.HemisphereLight(0xffd2e0, 0x24304a, 1.4));
  const sun = new THREE.DirectionalLight(0xffbe8a, 2.6); sun.position.copy(sunDir).multiplyScalar(40); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xff8acb, 1.4); rim.position.set(-20, 15, -25); scene.add(rim);
  const front = new THREE.DirectionalLight(0xfff0e0, 0.9); front.position.set(5, 8, 20); scene.add(front);

  const world = new THREE.Group(); scene.add(world);
  const S = { renderer, scene, camera, sky, seaMat, world, fishSchools: [], notes: [], spray: [], gulls: [] };

  // the Tripo mermaid (sitting on her rock, playing the harp)
  const loader = new GLTFLoader();
  loader.loadAsync('assets/models/mermaid_harp.glb').then((g) => {
    const m = g.scene;
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = 6.2 / size.y;
    m.scale.setScalar(k);
    m.position.set(-c.x * k, -box.min.y * k - 0.7, -c.z * k); // rock base sits in the water
    const holder = new THREE.Group(); holder.add(m); holder.rotation.y = -0.45; // harp turned toward the camera
    world.add(holder);
    S.mermaid = holder;
    S.harpAt = new THREE.Vector3(-size.x * k * 0.12, 6.2 * 0.6 - 0.7, size.z * k * 0.3);
  }).catch(() => {});

  // the Tripo fish (four species, split into separate files) → circling schools
  Promise.all([1, 2, 3, 4].map((i) => loader.loadAsync(`assets/models/fish_${i}.glb`).catch(() => null))).then((fs) => {
    fs.forEach((g, i) => {
      if (!g) return;
      let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
      g.scene.updateMatrixWorld(true);
      const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      // bounds from the vertices actually used (the split files share one vertex buffer)
      const b = new THREE.Box3(), pa = geo.attributes.position, ix = geo.index.array, vv = new THREE.Vector3();
      for (let j = 0; j < ix.length; j++) b.expandByPoint(vv.fromBufferAttribute(pa, ix[j]));
      const sz = b.getSize(new THREE.Vector3()), cc = b.getCenter(new THREE.Vector3());
      geo.translate(-cc.x, -cc.y, -cc.z);
      const L = Math.max(sz.x, sz.z);
      geo.scale(0.75 / L, 0.75 / L, 0.75 / L);
      if (sz.z > sz.x) geo.rotateY(Math.PI / 2); // make the body run along x
      const n = 9;
      const inst = new THREE.InstancedMesh(geo, mesh.material, n);
      inst.frustumCulled = false;
      world.add(inst);
      S.fishSchools.push({ inst, n, r: 4.2 + i * 1.3, y: -0.4 - (i % 2) * 0.5, speed: (0.28 + i * 0.05) * (i % 2 ? -1 : 1), ph: i * 1.6, leap: i === 0 || i === 2 });
    });
  });

  // glowing music-note sprites
  const noteTex = ['♪', '♫', '♩', '♬'].map((g, i) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.font = '96px "Segoe UI Symbol", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = '#fff'; x.shadowBlur = 18; x.fillStyle = ['#ffe27a', '#ff9ad5', '#9fe6ff', '#c9a7ff'][i]; x.fillText(g, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  for (let i = 0; i < 22; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex[i % 4], transparent: true, depthWrite: false, fog: false }));
    sp.userData = { ph: i / 22, sway: Math.random() * TAU, dx: 0.5 + Math.random() * 1.5 };
    world.add(sp); S.notes.push(sp);
  }
  // sea spray around the rock
  const dot = document.createElement('canvas'); dot.width = dot.height = 64;
  { const x = dot.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(240,250,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
  const sprayMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.85, depthWrite: false });
  for (let i = 0; i < 60; i++) { const sp = new THREE.Sprite(sprayMat); sp.visible = false; sp.userData = { life: 0 }; world.add(sp); S.spray.push(sp); }
  // gulls: little flapping V shapes
  const gullMat = new THREE.MeshBasicMaterial({ color: 0x2a1c30, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.16).translate(s * 0.45, 0, 0), gullMat);
      w.userData.s = s; g.add(w);
    }
    g.userData = { r: 8.5 + i * 2.6, h: 7 + (i % 3) * 1.6, sp: 0.16 + i * 0.02, ph: i * 1.1 };
    world.add(g); S.gulls.push(g);
  }
  // …replaced by the Tripo seagull (from assets/refs/seagull_ref.webp) once it loads.
  // The model stands upright with its wings spread; it is tipped forward to fly
  // level, and the wings flap in the vertex shader: everything outboard of the
  // shoulders turns about the shoulder, bending a little more toward the tips.
  loader.loadAsync('assets/models/seagull.glb').then((gl) => {
    let mesh = null; gl.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    if (!mesh) return;
    gl.scene.updateMatrixWorld(true);
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geo.computeBoundingBox();
    let b = geo.boundingBox, c = b.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -c.z);
    const span = b.max.x - b.min.x, k = 2.4 / span;
    geo.scale(k, k, k);
    geo.rotateX(Math.PI / 2); // head forward (+z), belly down, feet trailing
    const S0 = 0.15, S1 = 0.65;  // shoulder / mid-wing, out from the centre (span 2.4)
    for (const g of S.gulls) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xf6f5f1, roughness: 0.55, metalness: 0, fog: false }); // clean white, like the reference
      const uFlap = { value: 0 };
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uFlap = uFlap;
        sh.vertexShader = 'uniform float uFlap;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float ax = abs(transformed.x);
          if (ax > ${S0.toFixed(3)}) {
            float d = ax - ${S0.toFixed(3)}, sg = sign(transformed.x);
            float th = uFlap * smoothstep(0.0, 0.06, d) * (1.0 + 0.5 * smoothstep(0.0, ${S1.toFixed(3)}, d));
            float nx = d * cos(th) - transformed.y * sin(th);
            float ny = d * sin(th) + transformed.y * cos(th);
            transformed.x = sg * (${S0.toFixed(3)} + nx); transformed.y = ny;
          }`);
      };
      mat.customProgramCacheKey = () => 'gull-flap';
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
      for (const w of g.children) w.visible = false;
      g.add(m); g.userData.flap = uFlap;
    }
  }).catch(() => {});
  return S;
}

function render(t, dt) {
  const { renderer, scene, camera } = S;
  const d = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  renderer.setPixelRatio(d); renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  // gently drifting camera; frame the mermaid a little left of centre on wide screens
  const wide = Math.min(1.6, W / H);
  camera.position.set(Math.sin(t * 0.1) * 1.5 + 2.5 * (wide - 0.8), 4.6 + Math.sin(t * 0.23) * 0.3, 21 + (1 - Math.min(1, wide)) * 9);
  camera.lookAt(1.4 * (wide - 0.8), 2.2, 0);
  S.sky.material.uniforms.uTime.value = t;
  S.seaMat.uniforms.uTime.value = t;

  // mermaid: a slow rock with the swell
  if (S.mermaid) {
    S.mermaid.position.y = waveY(0, 0, t) * 0.12;
    S.mermaid.rotation.z = Math.sin(t * 0.7) * 0.015;
  }
  // fish schools circling the rock just below the surface; some leap out in arcs
  const o = new THREE.Object3D();
  for (const s of S.fishSchools) {
    for (let i = 0; i < s.n; i++) {
      const a = t * s.speed + s.ph + (i / s.n) * 1.6;
      const rr = s.r + Math.sin(i * 2.3) * 0.6;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      let y = s.y + Math.sin(t * 2 + i) * 0.12 + waveY(x, z, t) * 0.5;
      if (s.leap) {
        const cyc = (t * 0.45 + i * 0.37) % 3.0;
        if (cyc < 0.8) y += Math.sin((cyc / 0.8) * Math.PI) * 1.8;
      }
      o.position.set(x, y, z);
      o.rotation.set(0, -a + (s.speed > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(t * 9 + i) * 0.15, 0); // nose (-x) along the swim direction, tail wiggle
      o.updateMatrix();
      s.inst.setMatrixAt(i, o.matrix);
    }
    s.inst.instanceMatrix.needsUpdate = true;
  }
  // music notes drifting up and away from the harp
  const hp = S.harpAt || new THREE.Vector3(0.8, 2.6, 0.8);
  for (const sp of S.notes) {
    const u = sp.userData, k = (t * 0.16 + u.ph) % 1;
    sp.visible = !!S.mermaid;
    sp.position.set(hp.x + (k * 3.2 * u.dx) * (u.ph > 0.5 ? 1 : -0.7) + Math.sin(t * 2 + u.sway) * 0.35, hp.y + k * 4.2, hp.z + Math.cos(t * 1.5 + u.sway) * 0.3);
    sp.scale.setScalar(0.85 + k * 0.5);
    sp.material.opacity = Math.min(1, k * 6) * Math.min(1, (1 - k) * 2.5);
  }
  // spray: bursts where the swell slams into the rock
  if (Math.random() < 0.6) {
    const sp = S.spray.find((p) => p.userData.life <= 0);
    if (sp) {
      const a = Math.random() * TAU, rr = 2.6 + Math.random() * 0.6, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      sp.position.set(x, waveY(x, z, t) + 0.1, z);
      sp.userData = { life: 1, vx: Math.cos(a) * (0.8 + Math.random()), vy: 2 + Math.random() * 2.5, vz: Math.sin(a) * (0.8 + Math.random()) };
      sp.visible = true;
    }
  }
  for (const sp of S.spray) {
    const u = sp.userData; if (u.life <= 0) continue;
    u.life -= dt * 0.9; u.vy -= 6 * dt;
    sp.position.x += u.vx * dt; sp.position.y += u.vy * dt; sp.position.z += u.vz * dt;
    sp.scale.setScalar(0.25 + (1 - u.life) * 0.5);
    if (u.life <= 0) sp.visible = false;
  }
  // gulls
  for (const g of S.gulls) {
    const u = g.userData, a = t * u.sp + u.ph;
    g.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * 0.7 + u.ph) * 0.8, Math.sin(a) * u.r - 6);
    g.rotation.y = -a;
    const f = Math.sin(t * 7 + u.ph) * 0.5;
    if (u.flap) { u.flap.value = f * 0.85; g.rotation.z = -0.25; } // the Tripo gull, banking into the turn
    else for (const w of g.children) w.rotation.z = w.userData.s * f;
  }
  renderer.render(scene, camera);
}
