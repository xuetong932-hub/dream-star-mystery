// Grand dining hall (glass dome) and SPA rebuilt from the reference art.
import * as THREE from 'three';
import { addFountainWater } from './fountain_water.js';
import { roomModel, place, M, GOLD, CREAM, LAMP, nightSea, loadPlants, addPlant, addNpc } from './rooms_lux.js';
import { T, EN } from './i18n.js';

const passVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';

// ---------------- grand dining hall ----------------
export async function buildDining(g, ctx) {
  const [fountain, table, chair, chand, plants] = await Promise.all([roomModel('fountain'), roomModel('banquettable'), roomModel('diningchair'), roomModel('chandelier'), loadPlants()]);
  const R = 16, HB = 6.2; // hall radius, balcony height

  // marble mosaic floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vP; void main(){
      float r = length(vP), a = atan(vP.y, vP.x);
      vec3 cream = vec3(0.93,0.88,0.80), sand = vec3(0.82,0.72,0.58), brown = vec3(0.45,0.32,0.22), gold = vec3(0.86,0.68,0.35);
      float star = abs(sin(a * 8.0)) * 1.4 + 3.0;
      vec3 col = mix(cream, sand, step(r, star));
      col = mix(col, brown, smoothstep(0.08, 0.0, abs(r - star)));
      col = mix(col, gold, smoothstep(0.06, 0.0, abs(r - 6.4)) + smoothstep(0.06, 0.0, abs(r - 11.5)));
      vec2 t = fract(vP / 2.2) - 0.5; float d = abs(t.x) + abs(t.y);
      col = mix(col, sand * 0.95, step(r, 11.4) * step(6.5, r) * smoothstep(0.42, 0.40, d) * 0.6);
      col *= 0.93 + 0.07 * sin(vP.x * 3.1 + sin(vP.y * 2.3) * 2.0);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);

  // cream wall, tall arched windows onto the night sea, pilasters & sconces
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, HB, 96, 1, true), M(0xf1e6d0, { side: THREE.BackSide, roughness: 0.5 }));
  wall.position.y = HB / 2;
  g.add(wall);
  const sea = nightSea();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const x = Math.cos(a) * (R - 0.05), z = Math.sin(a) * (R - 0.05);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.6), sea);
    win.position.set(x, 2.6, z); win.lookAt(0, 2.6, 0); g.add(win);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.09, 8, 24, Math.PI), GOLD);
    arch.position.set(x * 0.996, 4.9, z * 0.996); arch.lookAt(0, 4.9, 0); g.add(arch);
    for (const s of [-1, 1]) {
      const side = new THREE.Vector3(-z, 0, x).normalize().multiplyScalar(1.3 * s);
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.6, 0.16), GOLD);
      jamb.position.set(x * 0.996 + side.x, 2.6, z * 0.996 + side.z); g.add(jamb);
    }
    const a2 = a + Math.PI / 12;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, HB, 0.5), CREAM);
    pil.position.set(Math.cos(a2) * (R - 0.25), HB / 2, Math.sin(a2) * (R - 0.25)); pil.lookAt(0, HB / 2, 0); g.add(pil);
    const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), LAMP);
    sconce.position.set(Math.cos(a2) * (R - 0.6), 3.4, Math.sin(a2) * (R - 0.6)); g.add(sconce);
  }

  // balcony ring with gilded edges and wrought-iron railing
  const bal = new THREE.Mesh(new THREE.RingGeometry(R - 4.2, R, 96), CREAM);
  bal.rotation.x = Math.PI / 2; bal.position.y = HB; g.add(bal);
  const balTop = new THREE.Mesh(new THREE.RingGeometry(R - 4.2, R, 96), CREAM);
  balTop.rotation.x = -Math.PI / 2; balTop.position.y = HB + 0.35; g.add(balTop);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(R - 4.2, R - 4.2, 0.45, 96, 1, true), M(0xeadcc2, { side: THREE.DoubleSide }));
  lip.position.y = HB + 0.17; g.add(lip);
  for (const y of [HB - 0.03, HB + 0.38]) {
    const b = new THREE.Mesh(new THREE.TorusGeometry(R - 4.2, 0.05, 6, 120), GOLD);
    b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b);
  }
  const iron = new THREE.Mesh(new THREE.CylinderGeometry(R - 4.25, R - 4.25, 1.1, 160, 1, true), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    vertexShader: passVS,
    fragmentShader: /* glsl */ `varying vec2 vUv; void main(){
      vec2 c = fract(vec2(vUv.x * 160.0, vUv.y * 2.2)) - 0.5;
      float scroll = abs(length(c) - 0.3);
      float rails = min(abs(vUv.y - 0.03), abs(vUv.y - 0.97));
      float m = step(scroll, 0.05) + step(abs(c.x), 0.03) + step(rails, 0.03);
      if (m < 0.5) discard;
      gl_FragColor = vec4(vec3(0.12, 0.1, 0.09) + step(rails, 0.03) * vec3(0.6, 0.45, 0.15), 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  iron.position.y = HB + 0.35 + 0.55; g.add(iron);

  // upper wall and the glass dome with gilded ribs and a starry night sky
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 3.5, 96, 1, true), M(0xeee3cc, { side: THREE.BackSide }));
  upper.position.y = HB + 1.75; g.add(upper);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `varying vec3 vP; void main(){
      float lat = asin(clamp(vP.y, -1.0, 1.0)), lon = atan(vP.z, vP.x);
      vec3 col = mix(vec3(0.12,0.2,0.45), vec3(0.03,0.06,0.2), vP.y);
      col += step(0.996, fract(sin(dot(floor(vec2(lon, lat) * 140.0), vec2(12.9, 78.2))) * 43758.5)) * 0.9;
      float rib = smoothstep(0.035, 0.0, abs(fract(lon / 6.2832 * 12.0) - 0.5) - 0.465);
      float ring = smoothstep(0.03, 0.0, abs(fract(lat / 1.5708 * 5.0) - 0.5) - 0.47);
      float pane = smoothstep(0.02, 0.0, abs(fract(lon / 6.2832 * 48.0) - 0.5) - 0.48) * step(vP.y, 0.85);
      col = mix(col, vec3(0.12,0.12,0.14), pane * 0.8);
      col = mix(col, vec3(0.92,0.80,0.55), max(rib, ring));
      col = mix(col, vec3(0.95,0.82,0.5), smoothstep(0.93, 0.95, vP.y));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  dome.scale.y = 0.75;
  dome.position.y = HB + 3.5;
  g.add(dome);

  // crystal chandelier, central fountain, banquet tables with chairs
  if (chand) g.add(place(chand, { height: 5.5, y: HB + 3.5 + R * 0.75 - 6.4 }));
  if (fountain) {
    g.add(place(fountain, { width: 6.5 }));
    // running water (levels measured on the placed model: three bowls + the basin)
    const flow = addFountainWater(g, {
      crown: 5.12, // tip of the finial
      tiers: [{ y: 4.43, r: 0.4 }, { y: 3.52, r: 0.66 }, { y: 2.4, r: 1.1 }],
      pool: { y: 0.9, r0: 0.48, r1: 1.76 },
    });
    const prev = g.userData.anim;
    g.userData.anim = (t) => { prev?.(t); flow(t); };
    ctx.colliders.push(new THREE.Box3(new THREE.Vector3(-3.1, 0, -3.1), new THREE.Vector3(3.1, 2, 3.1)));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 8.8, z = Math.sin(a) * 8.8;
    if (table) g.add(place(table, { width: 2.1, x, z }));
    ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 1.1, 0, z - 1.1), new THREE.Vector3(x + 1.1, 1, z + 1.1)));
    (ctx.camBlock ||= []).push(new THREE.Box3(new THREE.Vector3(x - 1.3, 0, z - 1.3), new THREE.Vector3(x + 1.3, 1.6, z + 1.3)));
    if (chair) {
      for (let k = 0; k < 4; k++) {
        const b = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const cx = x + Math.cos(b) * 1.55, cz = z + Math.sin(b) * 1.55;
        const ch = place(chair, { height: 1.15, x: cx, z: cz, rotY: Math.atan2(x - cx, z - cz) });
        g.add(ch);
        (ctx.seats ||= []).push({ obj: ch, kind: 'sit' });
      }
    }
  }

  g.add(new THREE.HemisphereLight(0xfff0dc, 0x6a5240, 1.5));
  const cl = new THREE.PointLight(0xffe2a8, 90, 30, 1.3);
  cl.position.set(0, 10, 0);
  g.add(cl);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.PointLight(0xffd59a, 18, 14, 1.6);
    p.position.set(Math.cos(a) * 11, 4.5, Math.sin(a) * 11);
    g.add(p);
  }
  g.userData.backdrop = sea;
  ctx.circle = R - 1.2;
  // guests: a travel writer greets you at the entrance, an elder photographs
  // the sea by the windows, two girls play by the fountain
  await Promise.all([
    addNpc(g, ctx, 'npc_business', { height: 1.8, x: 0, z: 8.8, ry: 0, title: T('旅行作家 · 亚瑟', 'Travel Writer · Arthur'), line: T('您好！我在为这趟环球航线写游记，正在规划下一个停靠港呢。', "Hello! I'm writing a travelogue of this voyage — just planning our next port of call.") }),
    addNpc(g, ctx, 'npc_elder', { height: 1.74, x: 8.9, z: 8.9, ry: Math.PI / 4, title: T('摄影爱好者 · 哈米德爷爷', 'Photographer · Grandpa Hamid'), line: T('这片海上的晚霞真美，我得多拍几张带回去给孙子们看。', 'The sunset over this sea is beautiful. I must take a few more for my grandchildren.') }),
    addNpc(g, ctx, 'npc_africa', { height: 1.1, x: -4.8, z: -0.6, ry: 0, title: T('小旅客 · 阿玛', 'Young Traveller · Ama'), line: T('我们在比赛，看谁先找到喷泉里的金币！', "We're racing to see who finds the gold coin in the fountain first!") }),
    addNpc(g, ctx, 'npc_qipao', { height: 1.1, x: -4.8, z: 0.7, ry: Math.PI, title: T('小旅客 · 小满', 'Young Traveller · Xiaoman'), line: T('你也来对着喷泉许个愿吧～', 'Come and make a wish at the fountain too~') }),
  ]);
  // potted plants round the wall, between the window arches
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) > 0.97 && Math.cos(a) > -0.3 && Math.sin(a) > 0) continue; // keep the entrance clear
    addPlant(g, ctx, plants, Math.cos(a) * (R - 1.6), Math.sin(a) * (R - 1.6), { kind: ['palm', 'birdparadise', 'moneytree'][i % 3], scale: 1.3 });
  }
  ctx.camLimit = (q) => Math.hypot(q.x, q.z) < R - 4.5 ? q.y < 14 : q.y < HB - 0.4;
  ctx.spawn = [0, 0, 12.5];
}

// ---------------- SPA ----------------
export async function buildSpa(g, ctx) {
  const [bed, lounger, plants] = await Promise.all([roomModel('canopybed'), roomModel('lounger'), loadPlants()]);
  const W = 22, D = 18, H = 9;
  const stone = M(0x3a3632, { roughness: 0.35 });
  const woodDark = M(0x4a3020, { roughness: 0.5 });
  const marbleP = M(0xcfc6b8, { roughness: 0.3 });
  const glow = M(0xffe2b0, { emissive: 0xffc27a, emissiveIntensity: 2.0 });
  const iron = M(0x222222);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };

  // stone floor, dark wood ceiling & slatted wall with a cove light
  box(W, 0.2, D, stone, 0, -0.1, 0);
  box(W, 0.2, D, woodDark, 0, H + 0.1, 0);
  box(0.3, H, D, woodDark, -W / 2, H / 2, 0);
  box(W, 1.2, 0.3, woodDark, 0, 0.6, D / 2);
  for (let i = 0; i < 26; i++) box(0.08, H - 1.5, 0.12, M(0x6b4a30), -W / 2 + 0.2, (H - 1.5) / 2 + 1.2, -D / 2 + 0.6 + i * 0.65);
  box(0.06, 0.06, D, glow, -W / 2 + 0.35, H - 0.4, 0);

  // floor-to-ceiling glass onto a night tropical garden
  const garden = new THREE.ShaderMaterial({
    vertexShader: passVS,
    fragmentShader: /* glsl */ `varying vec2 vUv; void main(){
      vec3 col = mix(vec3(0.05,0.12,0.16), vec3(0.08,0.16,0.28), vUv.y);
      float palm = 0.0;
      for (int i = 0; i < 6; i++) {
        float fi = float(i); float x = fract(fi * 0.37 + 0.1);
        float top = 0.62 + fract(fi * 0.53) * 0.15;
        float trunk = step(abs(vUv.x - x - (vUv.y - 0.2) * 0.05), 0.006) * step(vUv.y, top);
        vec2 c = vUv - vec2(x + 0.02, top);
        float leaf = step(length(c * vec2(1.0, 2.5)), 0.07) * step(0.3, abs(sin(atan(c.y, c.x) * 5.0)));
        palm = max(palm, max(trunk, leaf));
      }
      col = mix(col, vec3(0.02,0.05,0.05), palm);
      col += vec3(0.9,0.7,0.4) * smoothstep(0.02, 0.0, abs(vUv.y - 0.12)) * 0.3;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), garden);
  back.position.set(0, H / 2, -D / 2); g.add(back);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(D, H), garden);
  right.position.set(W / 2, H / 2, 0); right.rotation.y = -Math.PI / 2; g.add(right);
  for (let i = 0; i <= 6; i++) box(0.18, H, 0.18, iron, -W / 2 + (i * W) / 6, H / 2, -D / 2 + 0.1);
  for (let i = 0; i <= 5; i++) box(0.18, H, 0.18, iron, W / 2 - 0.1, H / 2, -D / 2 + (i * D) / 5);
  box(W, 0.18, 0.2, iron, 0, 4.6, -D / 2 + 0.1);

  // marble pillars with vertical light strips; wood screen above the treatment area
  for (const [x, z] of [[-2.5, -3.5], [9.6, -3.5], [-2.5, 3.5]]) {
    box(1.1, H, 1.1, marbleP, x, H / 2, z);
    (ctx.camBlock ||= []).push(new THREE.Box3(new THREE.Vector3(x - 0.75, 0, z - 0.75), new THREE.Vector3(x + 0.75, H, z + 0.75)));
    box(0.06, H * 0.5, 0.06, glow, x + 0.56, H * 0.5, z);
  }
  box(8, 3.2, 0.3, woodDark, -6.5, H - 1.8, -1.5);
  for (let i = 0; i < 30; i++) box(0.06, 3.0, 0.08, glow, -10.3 + i * 0.26, H - 1.8, -1.32);

  // heated pool with caustics and drifting steam
  const poolX = 3.8, poolZ = -1.5, PW = 9, PD = 6;
  box(PW + 1.2, 0.25, PD + 1.2, M(0x2c2a28, { roughness: 0.3 }), poolX, 0.02, poolZ);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: passVS,
    fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; void main(){
      vec2 p = vUv * vec2(9.0, 6.0);
      float c = pow(1.0 - abs(sin(p.x * 2.1 + sin(p.y * 1.7 + uTime) * 1.3) * sin(p.y * 2.3 + sin(p.x * 1.5 - uTime * 0.8) * 1.3)), 6.0);
      vec3 col = mix(vec3(0.25,0.62,0.68), vec3(0.45,0.82,0.85), c);
      col += vec3(1.0,0.85,0.6) * smoothstep(0.08, 0.0, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y))) * 0.35;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(PW, PD), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(poolX, 0.16, poolZ); g.add(water);
  ctx.colliders.push(new THREE.Box3(new THREE.Vector3(poolX - PW / 2 - 0.2, 0, poolZ - PD / 2 - 0.2), new THREE.Vector3(poolX + PW / 2 + 0.2, 1, poolZ + PD / 2 + 0.2)));
  const steamMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false });
  const steam = [];
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Sprite(steamMat);
    s.userData = { x: poolX + (Math.random() - 0.5) * PW, z: poolZ + (Math.random() - 0.5) * PD, ph: Math.random() };
    g.add(s);
    steam.push(s);
  }
  g.userData.anim = (t) => {
    waterMat.uniforms.uTime.value = t;
    for (const s of steam) {
      const k = (t * 0.12 + s.userData.ph) % 1;
      s.position.set(s.userData.x + Math.sin(t + s.userData.ph * 9) * 0.3, 0.3 + k * 3.2, s.userData.z);
      s.scale.setScalar(1 + k * 2.5);
    }
  };

  // rose petals around the pool and floor
  const petal = M(0xd8324a, { side: THREE.DoubleSide });
  const petalGeo = new THREE.CircleGeometry(0.07, 6);
  for (let i = 0; i < 90; i++) {
    const p = new THREE.Mesh(petalGeo, petal);
    p.rotation.set(-Math.PI / 2, 0, Math.random() * 3);
    const edge = Math.random() < 0.6;
    const x = edge ? poolX + (Math.random() < 0.5 ? -1 : 1) * (PW / 2 + 0.3 + Math.random() * 0.6) : -6 + Math.random() * 12;
    const z = edge ? poolZ + (Math.random() - 0.5) * PD : 2 + Math.random() * 4;
    p.position.set(x, 0.17, z);
    g.add(p);
  }

  // canopy massage beds (Tripo) on a raised deck; loungers (Tripo)
  box(9, 0.3, 6, M(0x5a3a24), -6.5, 0.15, -4.5);
  if (bed) {
    const postM = M(0x3a2414, { roughness: 0.4 });
    const sheer = new THREE.MeshStandardMaterial({ color: 0xfff4e4, transparent: true, opacity: 0.38, side: THREE.DoubleSide, roughness: 0.9, depthWrite: false });
    for (const x of [-8.6, -4.4]) {
      const bo = place(bed, { width: 2.2, x, y: 0.3, z: -4.6 });
      g.add(bo);
      (ctx.seats ||= []).push({ obj: bo, kind: 'lie', yf: 0.9 });
      // canopy: four dark-wood posts, gold-capped rails, draped sheer curtains
      const cw = 3.6, cd = 3.4, ch = 3.0, y0 = 0.3, z0 = -4.6;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, ch, 10), postM);
        post.position.set(x + sx * cw / 2, y0 + ch / 2, z0 + sz * cd / 2); g.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), GOLD);
        cap.position.set(x + sx * cw / 2, y0 + ch + 0.06, z0 + sz * cd / 2); g.add(cap);
      }
      for (const sz of [-1, 1]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.1, 0.1), postM);
        r.position.set(x, y0 + ch, z0 + sz * cd / 2); g.add(r);
      }
      for (const sx of [-1, 1]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, cd), postM);
        r.position.set(x + sx * cw / 2, y0 + ch, z0); g.add(r);
      }
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd), sheer);
      roof.rotation.x = -Math.PI / 2; roof.position.set(x, y0 + ch - 0.02, z0); g.add(roof);
      // gathered curtains at each post (wavy cylinders), open at the front
      const drape = (w) => {
        const geo = new THREE.PlaneGeometry(w, ch - 0.1, 24, 1);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) / w + 0.5, v = (p.getY(i) + (ch - 0.1) / 2) / (ch - 0.1);
          p.setZ(i, Math.sin(u * Math.PI * 10) * 0.06 + (1 - v) * 0.12 * Math.sin(u * Math.PI));
        }
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, sheer);
      };
      const back = drape(cw); back.position.set(x, y0 + ch / 2, z0 - cd / 2); g.add(back);
      for (const sx of [-1, 1]) {
        const side = drape(cd * 0.8); side.rotation.y = Math.PI / 2;
        side.position.set(x + sx * cw / 2, y0 + ch / 2, z0 - cd * 0.1); g.add(side);
        const tie = drape(0.5); tie.position.set(x + sx * (cw / 2 - 0.25), y0 + ch / 2, z0 + cd / 2); g.add(tie);
      }
      // solid parts only: the bed itself, the posts and the closed sides /
      // back curtains; the front stays open so you can walk in beside the bed
      const bb = new THREE.Box3().setFromObject(bo);
      bb.expandByScalar(-0.05); bb.min.y = 0;
      ctx.colliders.push(bb);
      const wall = (x0, z0_, x1, z1) => ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0_), new THREE.Vector3(x1, 2, z1)));
      wall(x - cw / 2 - 0.1, z0 - cd / 2 - 0.1, x + cw / 2 + 0.1, z0 - cd / 2 + 0.05);             // back
      for (const sx of [-1, 1]) {
        wall(x + sx * cw / 2 - 0.06, z0 - cd / 2, x + sx * cw / 2 + 0.06, z0 + cd * 0.3);           // side curtains
        wall(x + sx * cw / 2 - 0.1, z0 + cd / 2 - 0.1, x + sx * cw / 2 + 0.1, z0 + cd / 2 + 0.1);   // front posts
      }
    }
  }
  if (lounger) {
    for (const [x, z, ry] of [[-7.5, 3.2, 0.6], [-4.5, 4.4, 0.6], [6.5, 4.5, -0.2], [9.2, 4.5, -0.2]]) {
      const lo = place(lounger, { width: 2.2, x, z, rotY: ry });
      g.add(lo);
      (ctx.seats ||= []).push({ obj: lo, kind: 'recline', yf: 0.42, axis: 'x', spots: [[0, -0.68], [0, 0.68]] }); // model = two chaises + table
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 1, 0, z - 1), new THREE.Vector3(x + 1, 1, z + 1)));
    }
  }

  // potted plants (Tripo3D: palm / money tree / bird of paradise / bonsai) and glowing lanterns
  for (const [x, z, kind] of [[-10, 2, 'palm'], [-10.3, -7.6, 'birdparadise'], [10, 6.5, 'palm'], [10, -7.5, 'moneytree'], [0.2, -7.6, 'bonsai'], [-1.2, 6.8, 'birdparadise']]) addPlant(g, ctx, plants, x, z, { kind });
  for (const [x, z] of [[-1.2, 0.8], [8.8, 2.2], [-1.2, -4.4], [9.2, -5.4], [-10.3, 6.5]]) {
    box(0.35, 0.6, 0.35, M(0x3a2a1c), x, 0.3, z);
    box(0.25, 0.4, 0.25, glow, x, 0.35, z);
  }

  g.add(new THREE.HemisphereLight(0xffe6c8, 0x2a2018, 0.9));
  const pl = new THREE.PointLight(0x8fe8ff, 25, 14, 1.4);
  pl.position.set(poolX, 1.5, poolZ);
  g.add(pl);
  for (const [x, z] of [[-6.5, -4.5], [-6, 3], [6, 4], [0, -6]]) {
    const p = new THREE.PointLight(0xffc98a, 22, 14, 1.5);
    p.position.set(x, 4.5, z);
    g.add(p);
  }
  g.userData.bounds = { x: W / 2 - 0.6, z: D / 2 - 0.6 };
  ctx.spawn = [0, 0, 6.8];
  await addNpc(g, ctx, 'npc_saree', { height: 1.65, x: 5.6, z: 2.7, ry: Math.PI, title: T('SPA 常客 · 普丽娅', 'SPA Regular · Priya'), line: T('泡完温泉再做个精油按摩，整个人都轻飘飘的～', "A hot soak, then an oil massage — I feel like I'm floating~") });
  ctx.camLimit = (q) => q.y < H - 0.5;
  ctx.floorAt = (x, z) => (x > -11 && x < -2 && z > -7.5 && z < -1.5 ? 0.3 : 0);
}
