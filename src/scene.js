// Reel -> sheet -> stack -> shirt board. One scene, driven by progress p (0..1).
// Every texture is drawn in code so the page also works from file://.
import * as THREE from 'three';
import env from './env.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

export const STAGE = '#3a0a16'; // mahogany: the desk the company photographs its boards on
export const FINALE = '#8f1a2f';

const SHEETS = 64, THICK = 0.018, WEB_Y = 1.45, WEB_W = 2.4, CUT_X = -1.6, STACK_X = -4.1, PALLET = 0.2;
const STACK_TOP = PALLET + SHEETS * THICK;

// progress, camera position, look-at target
const KEYS = [
  [0.00, [-0.5, 4.5, 12.2], [-0.1, 2.35, 0]],
  [0.09, [-0.4, 4.3, 11.8], [-0.1, 2.2, 0]],
  [0.24, [6.3, 3.1, 6.6], [2.7, 1.95, 0]],
  [0.31, [5.4, 3.5, 6.8], [2.2, 1.9, 0]],
  [0.46, [-3.6, 4.3, 5.8], [-1.7, 1.25, 0]],
  [0.53, [-4.4, 4.0, 6.0], [-2.3, 1.15, 0]],
  [0.66, [-7.6, 2.7, 5.2], [-4.1, 0.85, 0]],
  [0.75, [-6.9, 3.0, 5.6], [-4.1, 0.95, 0]],
  [0.90, [-4.1, 8.7, 6.2], [-4.1, 8.5, 0]],
  [1.00, [-4.1, 8.6, 5.7], [-4.1, 8.5, 0]],
];

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

function grainTexture() {
  const t = canvasTexture(256, (g, s) => {
    const im = g.createImageData(s, s);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = 190 + Math.random() * 65;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    g.strokeStyle = 'rgba(120,120,120,.35)';
    for (let i = 0; i < 160; i++) { // pulp fibres
      const x = Math.random() * s, y = Math.random() * s, a = Math.random() * 6.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Reel end: wound layers plus the chalk marks the factory writes on its own reels.
function reelEndTexture(marks) {
  const t = canvasTexture(1024, (g, s) => {
    const c = s / 2;
    g.fillStyle = '#d3d1cb'; g.fillRect(0, 0, s, s);
    for (let r = 70; r < c; r += 1.6) {
      const v = 168 + Math.random() * 60;
      g.strokeStyle = `rgba(${v},${v - 3},${v - 10},.75)`;
      g.lineWidth = 0.6 + Math.random() * 1.3;
      g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke();
    }
    if (marks) {
      g.fillStyle = 'rgba(110,18,38,.9)'; g.textAlign = 'center';
      g.save(); g.translate(c, c); g.rotate(-0.12);
      g.font = 'italic 600 92px "Segoe Print","Bradley Hand",cursive'; g.fillText('42" / 150', 0, -235);
      g.rotate(0.5); g.font = 'italic 700 130px "Segoe Print","Bradley Hand",cursive'; g.fillText('OK', 60, 330);
      g.restore();
    }
  });
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Outline traced from the company's shirt back board: body, sloped shoulders, collar tab.
function shirtPath(target) {
  const R = [[0.62, -1.08], [0.70, 0.56], [0.25, 0.72], [0.22, 0.80], [0.36, 0.92], [0.27, 1.08]];
  target.moveTo(-R[0][0], R[0][1]);
  R.forEach(([x, y]) => target.lineTo(x, y));
  [...R].reverse().forEach(([x, y]) => target.lineTo(-x, y));
  target.closePath();
  return target;
}

// Reflections baked by scripts/bake.mjs: unpacked here in a few ms instead of being rendered on the visitor's device.
async function studioLight() {
  const im = new Image(); im.src = env.src; await im.decode();
  const c = document.createElement('canvas'); c.width = env.w; c.height = env.h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const px = g.getImageData(0, 0, env.w, env.h).data, k = Math.log2(1 + env.max * 16) / 255;
  const lut = Uint16Array.from({ length: 256 }, (_, v) => THREE.DataUtils.toHalfFloat((2 ** (v * k) - 1) / 16));
  await pause();
  const faces = Array.from({ length: 6 }, () => ({ width: 256, height: 256, mipmaps: [] }));
  for (let lod = 0, top = 0; lod < 6; lod++) {
    const s = 256 >> lod;
    faces.forEach((f, n) => {
      const data = new Uint16Array(s * s * 4);
      if (lod > 1) for (let i = 0; i < data.length; i++) { // the two sharpest levels stay empty: no material here is that shiny
        const x = (i >> 2) % s, y = Math.floor((i >> 2) / s);
        data[i] = i % 4 === 3 ? 15360 : lut[px[((top + y) * env.w + n * s + x) * 4 + i % 4]]; // 15360 is 1.0
      }
      f.mipmaps.push({ width: s, height: s, data });
    });
    if (lod > 1) top += s;
  }
  const t = new THREE.CompressedCubeTexture(faces, THREE.RGBAFormat, THREE.HalfFloatType); // the one cube type that takes ready-made levels
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.LinearSRGBColorSpace;
  t.isPMREMTexture = true; t.needsUpdate = true;
  return t;
}

// let the browser answer taps and scrolls between the steps of building the scene
const pause = () => new Promise(r => setTimeout(r));

export async function createScene(canvas) {
  const light = await studioLight(); await pause();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = false; // checking makes the browser wait for every shader
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(STAGE, 11, 24);
  scene.environment = light;
  scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);

  const key = new THREE.DirectionalLight('#fffaf3', 2.5);
  key.position.set(3.5, 10, 6);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -5, near: 1, far: 26 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
  key.target.position.set(-0.8, 1, 0);
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#ffb79c', 1.2);
  rim.position.set(-8, 5, -6); scene.add(rim);

  await pause();
  const grain = grainTexture(); grain.repeat.set(3, 3);
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, ...o });
  const white = mat('#fbfbf8', { bumpMap: grain, bumpScale: 0.5 });
  const grey = mat('#a9a69d', { bumpMap: grain, bumpScale: 0.9 });
  const edge = mat('#bdb9ae');
  const kraft = mat('#b98852', { bumpMap: grain, bumpScale: 0.9 });
  const frame = mat('#e0982f', { roughness: 0.42, metalness: 0.12 }); // safety-amber machine enamel
  const iron = mat('#4a3f43', { roughness: 0.5, metalness: 0.55 });
  const steel = mat('#c8ccd3', { roughness: 0.24, metalness: 0.95 });
  const wood = mat('#c59b67', { roughness: 0.95 });

  const add = (geo, material, x = 0, y = 0, z = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const bar = (r, len, material, x, y, z = 0, parent = scene) => {
    const m = add(new THREE.CylinderGeometry(r, r, len, 40), material, x, y, z, parent);
    m.rotation.x = Math.PI / 2; return m;
  };
  const box = (w, h, d, material, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);

  const floorMat = new THREE.ShadowMaterial({ opacity: 0.5, color: '#120206' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // --- the reel -----------------------------------------------------------
  const RX = 3, RY = 1.95, R0 = 1.5;
  const reel = new THREE.Group(); reel.position.set(RX, RY, 0); scene.add(reel);
  const body = new THREE.Group(); reel.add(body);
  bar(R0, WEB_W, white, 0, 0, 0, body).geometry = new THREE.CylinderGeometry(R0, R0, WEB_W, 120, 1, true);
  const endGeo = new THREE.RingGeometry(0.2, R0, 120, 1);
  await pause(); const marked = reelEndTexture(true); await pause();
  const front = add(endGeo, mat('#ffffff', { map: marked }), 0, 0, WEB_W / 2, body);
  const back = add(endGeo, mat('#ffffff', { map: reelEndTexture(false) }), 0, 0, -WEB_W / 2, body);
  back.rotation.y = Math.PI; front.castShadow = back.castShadow = false;
  bar(0.2, WEB_W + 0.06, kraft, 0, 0, 0, reel);
  bar(0.1, WEB_W + 1.1, steel, 0, 0, 0, reel);
  for (const s of [-1, 1]) {
    const z = s * (WEB_W / 2 + 0.38);
    for (const lean of [-1, 1]) {
      const leg = box(0.14, 2.15, 0.14, frame, RX + lean * 0.5, RY / 2 - 0.02, z); leg.rotation.z = lean * 0.49;
    }
    box(1.9, 0.12, 0.22, frame, RX, 0.06, z); box(0.42, 0.3, 0.2, frame, RX, RY, z);
  }

  await pause();
  // --- the web: white face up, grey back, unwinding to the knife -------------
  const SEG = 110, webGeo = new THREE.BufferGeometry();
  const pos = new Float32Array((SEG + 1) * 6), uv = new Float32Array((SEG + 1) * 4), idx = [];
  for (let i = 0; i <= SEG; i++) {
    uv.set([i / 14, 0, i / 14, 1], i * 4);
    if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  webGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  webGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); webGeo.setIndex(idx);
  const topFace = white.clone(); topFace.side = THREE.FrontSide;
  const underFace = grey.clone(); underFace.side = THREE.BackSide;
  const web = new THREE.Mesh(webGeo, topFace), webB = new THREE.Mesh(webGeo, underFace);
  for (const m of [web, webB]) { m.frustumCulled = false; m.receiveShadow = true; scene.add(m); }
  web.castShadow = true;

  function updateWeb(radius, reveal, t) {
    const y0 = RY + radius;
    for (let i = 0; i <= SEG; i++) {
      const v = (i / SEG) * reveal; let x, y;
      if (v < 0.62) {
        const k = v / 0.62, j = 1 - k;
        x = j * j * j * RX + 3 * j * j * k * (RX - 1.5) + 3 * j * k * k * (RX - 1.1) + k * k * k * 0.6;
        y = j * j * j * y0 + 3 * j * j * k * y0 + 3 * j * k * k * WEB_Y + k * k * k * WEB_Y;
        y += Math.sin(k * 9 - t * 1.6) * 0.022 * Math.sin(k * Math.PI);
      } else { x = mix(0.6, CUT_X, (v - 0.62) / 0.38); y = WEB_Y; }
      pos.set([x, y, WEB_W / 2, x, y, -WEB_W / 2], i * 6);
    }
    webGeo.attributes.position.needsUpdate = true; webGeo.computeVertexNormals();
  }

  // --- rollers, knife, bed -------------------------------------------------
  const rollers = [[0.55, 0.15], [-0.3, 0.15], [-1.15, 0.15]].map(([x, r]) => bar(r, WEB_W + 0.5, steel, x, WEB_Y - r - 0.012));
  const nip = bar(0.13, WEB_W + 0.5, frame, -0.3, WEB_Y + 0.15);
  for (const s of [-1, 1]) {
    const z = s * (WEB_W / 2 + 0.34);
    box(2.3, 0.22, 0.16, frame, -0.45, WEB_Y - 0.17, z);
    box(0.16, WEB_Y - 0.2, 0.16, frame, 0.5, (WEB_Y - 0.2) / 2, z);
    box(0.2, 2.35, 0.2, frame, CUT_X, 1.17, z);
  }
  box(0.28, 0.26, WEB_W + 0.88, frame, CUT_X, 2.42, 0);
  const knife = new THREE.Group(); scene.add(knife);
  box(0.1, 0.34, WEB_W + 0.4, steel, CUT_X, 0.17, 0, knife);
  box(0.16, 0.14, WEB_W + 0.4, frame, CUT_X, 0.38, 0, knife);

  // hazard stripes on the cutter guard
  const haz = canvasTexture(128, (g, s) => {
    g.fillStyle = '#f2b233'; g.fillRect(0, 0, s, s); g.fillStyle = '#2b1c20';
    for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(k * s, s); g.lineTo(k * s + s / 2, s); g.lineTo(k * s + s * 1.5, 0); g.lineTo(k * s + s, 0); g.fill(); }
  });
  haz.colorSpace = THREE.SRGBColorSpace; haz.wrapS = THREE.RepeatWrapping; haz.repeat.set(9, 1);
  for (const s of [-1, 1]) {
    const strip = add(new THREE.PlaneGeometry(WEB_W + 0.86, 0.17), mat('#ffffff', { map: haz }), CUT_X + s * 0.143, 2.42, 0);
    strip.rotation.y = s * Math.PI / 2; strip.castShadow = false;
  }

  await pause();
  // meshing drive gears on the operator side
  const TEETH = 20, gearShape = new THREE.Shape();
  for (let i = 0; i < TEETH; i++) for (const [f, r] of [[-0.3, 0.385], [-0.16, 0.455], [0.16, 0.455], [0.3, 0.385]]) {
    const a = (i + f) / TEETH * Math.PI * 2; gearShape[i || f > -0.3 ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  gearShape.closePath();
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; gearShape.holes.push(new THREE.Path().absarc(Math.cos(a) * 0.235, Math.sin(a) * 0.235, 0.075, 0, Math.PI * 2, true)); }
  const gearGeo = new THREE.ExtrudeGeometry(gearShape, { depth: 0.09, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 10 });
  const gears = [0.55, -0.3, -1.15].map((x, i) => {
    const g = new THREE.Group(); g.position.set(x, WEB_Y - 0.17, WEB_W / 2 + 0.46); scene.add(g);
    add(gearGeo, i === 1 ? iron : steel, 0, 0, 0, g); bar(0.09, 0.2, iron, 0, 0, 0.06, g); return g;
  });

  await pause();
  // operator panel with start, stop and a lit display
  box(0.62, 0.86, 0.2, iron, CUT_X - 0.02, 1.86, WEB_W / 2 + 0.56);
  const lamp = (c, e = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.4 });
  const PZ = WEB_W / 2 + 0.67;
  box(0.42, 0.22, 0.02, lamp('#7fe0b0', 0.9), CUT_X - 0.02, 2.08, PZ);
  bar(0.085, 0.07, lamp('#d8232f', 0.7), CUT_X - 0.15, 1.72, PZ + 0.02);
  bar(0.05, 0.05, lamp('#37b36a', 0.7), CUT_X + 0.08, 1.76, PZ + 0.02); bar(0.05, 0.05, frame, CUT_X + 0.08, 1.62, PZ + 0.02);

  // bolted base plates, and the yellow walkway lines painted on the factory floor
  const bolt = new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6);
  for (const s of [-1, 1]) {
    for (const [x, z] of [[CUT_X, WEB_W / 2 + 0.34], [0.5, WEB_W / 2 + 0.34], [RX - 0.8, WEB_W / 2 + 0.38], [RX + 0.8, WEB_W / 2 + 0.38]]) {
      box(0.46, 0.05, 0.4, iron, x, 0.025, z * s);
      for (const a of [-1, 1]) for (const b of [-1, 1]) add(bolt, steel, x + a * 0.17, 0.07, z * s + b * 0.15);
    }
  }
  const paint = new THREE.MeshStandardMaterial({ color: '#d99a2b', roughness: 0.95, transparent: true, opacity: 0.75 });
  for (const z of [-3.3, 2.75]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.13), paint); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.004, z); l.receiveShadow = true; scene.add(l); }

  await pause();
  // --- pallet and sheets ----------------------------------------------------
  for (let i = 0; i < 6; i++) box(0.27, 0.045, 2.6, wood, STACK_X - 0.8 + i * 0.32, PALLET - 0.024, 0);
  for (const z of [-1.1, 0, 1.1]) box(1.95, 0.13, 0.18, wood, STACK_X, 0.075, z);
  const sheetGeo = new THREE.BoxGeometry(1.7, THICK * 0.8, WEB_W);
  const sheets = new THREE.InstancedMesh(sheetGeo, [edge, edge, white, grey, edge, edge], SHEETS);
  sheets.castShadow = sheets.receiveShadow = true; sheets.frustumCulled = false; scene.add(sheets);
  const jitter = Array.from({ length: SHEETS }, () => [(Math.random() - 0.5) * 0.045, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.02]);
  const o = new THREE.Object3D();
  function updateSheets(count) { // count: 0..SHEETS, fractional
    const lead = 4;
    const q = count / SHEETS * (SHEETS + lead);
    for (let i = 0; i < SHEETS; i++) {
      const t = clamp((q - i) / lead), y1 = PALLET + (i + 0.5) * THICK, [jx, jz, jr] = jitter[i];
      const a = ease(ramp(t, 0, 0.75)), f = ramp(t, 0.35, 1);
      o.position.set(mix(CUT_X - 0.86, STACK_X + jx, a), mix(WEB_Y + 0.004, y1, f * f), jz * f);
      o.rotation.set(0, jr * f, Math.sin(Math.PI * ramp(t, 0.2, 1)) * 0.2);
      o.scale.setScalar(t > 0 ? 1 : 0.0001); o.updateMatrix(); sheets.setMatrixAt(i, o.matrix);
    }
    sheets.instanceMatrix.needsUpdate = true;
  }

  // --- the last sheet, die-cut into a shirt board ------------------------------
  const last = new THREE.Group(); scene.add(last);
  const extr = { depth: THICK, bevelEnabled: false };
  const rect = new THREE.Shape([[-0.85, -1.2], [0.85, -1.2], [0.85, 1.2], [-0.85, 1.2]].map(a => new THREE.Vector2(...a)));
  rect.holes.push(shirtPath(new THREE.Path()));
  const shirtShape = shirtPath(new THREE.Shape());
  const faced = (shape) => { // white front, grey back like real duplex
    const g = new THREE.Group();
    add(new THREE.ExtrudeGeometry(shape, extr), [white, edge], 0, 0, 0, g);
    const b = new THREE.ShapeGeometry(shape); const m = grey.clone(); m.side = THREE.BackSide;
    add(b, m, 0, 0, -0.002, g).castShadow = false; return g;
  };
  const shirt = faced(shirtShape), offcut = faced(rect);
  // a second board turned round, so the grey back shows beside the white face
  const twin = faced(shirtShape); last.add(shirt, offcut, twin);
  for (const g of [shirt, twin]) for (const y of [-0.34, 0.12]) { // score lines where the shirt folds
    const l = add(new THREE.PlaneGeometry(1.26, 0.008), mat('#b9b7b0'), 0.005, y, THICK + 0.002, g); l.castShadow = false;
  }

  await pause();
  // --- warehouse reels in the distance ---------------------------------------
  const far = new THREE.CylinderGeometry(0.85, 0.85, 1.35, 48);
  [[-10, 3], [-7.9, 2], [-5.8, 3], [-2.8, 2], [-0.8, 3], [1.3, 3], [4.2, 2], [6.3, 3], [8.4, 2], [10.4, 3]].forEach(([x, n], i) => {
    for (let k = 0; k < n; k++) add(far, i % 4 === 2 ? kraft : white, x + Math.sin(i * 7 + k) * 0.07, 0.68 + k * 1.37, -7 - (i % 3) * 1.3).castShadow = false;
  });

  // --- per-frame ---------------------------------------------------------------
  const cStage = new THREE.Color(STAGE), cFinale = new THREE.Color(FINALE);
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  let W = 1, H = 1, portrait = false, spin = 0, prevT = 0, quality = 1, tick = false;

  function resize(w, h) {
    W = w; H = h; portrait = w / h < 0.9;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, portrait ? 1.75 : 2) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = portrait ? 46 : 36;
  }

  // intro 0..1 unwinds the web on load; mx,my are pointer -1..1
  function render(p, time, intro = 1, mx = 0, my = 0) {
    const dt = clamp(time - prevT, 0, 0.05); prevT = time;
    let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
    const A = KEYS[i], B = KEYS[i + 1], k = ease(ramp(p, A[0], B[0]));
    eye.fromArray(A[1]).lerp(tmp.fromArray(B[1]), k);
    look.fromArray(A[2]).lerp(tmp.fromArray(B[2]), k);
    if (portrait) { // phones open on the reel itself, and step back for the final pair of boards
      const h = 1 - ease(ramp(p, 0.04, 0.2));
      eye.sub(look).multiplyScalar(mix(1.12, 1.5, ramp(p, 0.8, 0.92))).add(look);
      eye.lerp(tmp.set(3.7, 3.7, 10.6), h); look.lerp(tmp.set(2.1, 1.9, 0), h);
    }
    eye.x += mx * 0.35; eye.y -= my * 0.2;
    camera.position.copy(eye); camera.lookAt(look);
    // keep the subject clear of the caption: right on desktop, up on phones
    const s = ease(ramp(p, 0.08, 0.2));
    if (portrait) camera.setViewOffset(W, H, 0, H * mix(-0.17, 0.17, s), W, H);
    else camera.setViewOffset(W, H, -W * mix(0.05, 0.17, s), H * mix(-0.1, 0, s), W, H);

    const run = ramp(p, 0.1, 0.74), radius = mix(R0, 0.98, run);
    spin += dt * (0.22 + (1 - intro) * 3);
    body.scale.set(radius / R0, radius / R0, 1);
    reel.rotation.z = spin + run * 16;
    rollers.forEach(r => { r.rotation.y = (spin + run * 16) * 4; }); nip.rotation.y = -(spin + run * 16) * 4;
    updateWeb(radius, Math.max(0.02, intro), time);

    gears.forEach((g, i) => { g.rotation.z = (i % 2 ? -1 : 1) * (spin + run * 16) * 1.4 + (i % 2 ? Math.PI / TEETH : 0); });

    // the line keeps cutting while the page rests at the top, then hands over to the scroll
    const idle = (1 - ramp(p, 0.04, 0.3)) * (intro >= 1 ? 1 : 0), step = SHEETS / (SHEETS + 4);
    const made = mix(16 * step * intro, SHEETS, ramp(p, 0.36, 0.74)) + (time * 0.7 % 1) * step * idle;
    updateSheets(made);
    const cutting = idle > 0.01 || (p > 0.36 && p < 0.74);
    const beat = cutting ? Math.pow(Math.abs(Math.cos(made / step * Math.PI)), 10) : 0;
    knife.position.y = WEB_Y + 0.02 + (1 - beat) * 0.28;

    const r = ramp(p, 0.77, 0.92), lift = ease(ramp(r, 0, 0.75));
    last.visible = p > 0.735;
    last.position.set(STACK_X, mix(STACK_TOP, 8.5, lift), 0);
    last.rotation.set(mix(-Math.PI / 2, 0, ease(ramp(r, 0.15, 0.8))), 0, 0);
    const cut = ease(ramp(p, 0.885, 0.965));
    offcut.position.set(cut * 0.5, -cut * 6, -cut * 1.2); offcut.rotation.set(cut * 1.1, 0, -cut * 0.7);
    offcut.visible = cut < 1;
    const turn = ease(ramp(p, 0.93, 1)), sway = Math.sin(time * 0.6) * 0.07;
    shirt.position.set(-0.42 * turn, -0.06 * turn, 0.5 * turn);
    shirt.rotation.set(my * 0.12 * turn, (0.42 + sway + mx * 0.25) * turn, 0.09 * turn);
    twin.visible = turn > 0.001;
    twin.position.set(0.72 * turn, 0.08 * turn, -0.45 * turn);
    twin.rotation.set(my * 0.12 * turn, (Math.PI - 0.5 + sway + mx * 0.25) * turn, 0.1 * turn);

    const n = ease(ramp(p, 0.745, 0.815));
    scene.fog.color.copy(cStage).lerp(cFinale, n);
    scene.fog.near = mix(11, 9.5, n); scene.fog.far = mix(24, 12.5, n);
    floorMat.opacity = 0.5 * (1 - n);
    if (quality < 1) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (tick = !tick); } // half-rate shadows on slower phones
    renderer.render(scene, camera);
    return scene.fog.color.getStyle();
  }
  await pause();
  await renderer.compileAsync(scene, camera); // shaders compile in the background
  return { resize, render, setQuality(q) { quality = q; resize(W, H); } };
}
window.createScene = createScene; // its own file, loaded by main.js once the page is ready
