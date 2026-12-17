// Run `npm run bake` after changing the 3D scene's opening view. Needs Chrome installed.
// 1. src/env.js: the studio reflections, worked out here so phones don't have to.
// 2. site/images/stage-*.webp: the first 3D frame as a picture, shown while the real one loads.
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import fs from 'node:fs';
const b = await puppeteer.launch({ channel: 'chrome' });
const page = async (code, w, h) => {
  const { outputFiles: [f] } = await build({ stdin: { contents: code, resolveDir: 'src' }, bundle: true, format: 'iife', write: false });
  const g = await b.newPage(); g.on('pageerror', e => console.log(e.message)); g.on('console', m => console.log(m.text().slice(0, 300))); await g.setViewport({ width: w, height: h });
  await g.setContent('<body style="margin:0;background:#3a0a16"><div style="position:absolute;inset:0;background:radial-gradient(60% 62% at 66% 58%,rgba(190,52,66,.5),transparent 72%)"></div><canvas style="position:absolute;width:100vw;height:100vh"></canvas>');
  await g.addScriptTag({ content: f.text }); await g.waitForFunction('window.done', { timeout: 20000 }); return g;
};
const e = await page(`
import * as THREE from 'three'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const r = new THREE.WebGLRenderer(), gl = r.getContext(), t = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
// Blur levels 2 to 5 (64, 32, 16, 8 px) side by side, six faces across. Levels 0 and 1 are for mirror finishes, which the scene has none of.
// Faces are mirrored, and left and right swapped, because an uploaded cube map is read back to front compared with a rendered one.
const w = 384, h = 120, v = new Float32Array(w * h * 3), fb = gl.createFramebuffer(); let top = 0;
gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
for (let lod = 2; lod < 6; lod++) {
  const s = 256 >> lod, px = new Float32Array(s * s * 4);
  for (let face = 0; face < 6; face++) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + (face < 2 ? 1 - face : face), r.properties.get(t).__webglTexture, lod);
    gl.readPixels(0, 0, s, s, gl.RGBA, gl.FLOAT, px);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let k = 0; k < 3; k++) v[((top + y) * w + face * s + x) * 3 + k] = px[(y * s + s - 1 - x) * 4 + k];
  }
  top += s;
}
const max = v.reduce((a, c) => Math.max(a, c), 0), rgb = Array.from(v, c => Math.round(255 * Math.log2(1 + c * 16) / Math.log2(1 + max * 16)));
window.done = { w, h, max, rgb };`, 100, 100);
const { w, h, max, rgb } = await e.evaluate('window.done');
const webp = await sharp(Buffer.from(rgb), { raw: { width: w, height: h, channels: 3 } }).webp({ lossless: true, effort: 6 }).toBuffer();
fs.writeFileSync('src/env.js', `// Made by scripts/bake.mjs\nexport default ${JSON.stringify({ w, h, max, src: 'data:image/webp;base64,' + webp.toString('base64') })};\n`);
console.log('env', w, h, 'max', max.toFixed(1), webp.length, 'bytes');
for (const [name, W, H] of [['wide', 1800, 900], ['tall', 890, 1000]]) {
  const g = await page(`import { createScene } from './scene.js'; createScene(document.querySelector('canvas')).then(v => { v.resize(innerWidth, innerHeight); v.render(0, 1, 1); window.done = 1; });`, W, H);
  await sharp(await g.screenshot()).webp({ quality: 72, effort: 6 }).toFile(`site/images/stage-${name}.webp`);
  console.log(name, fs.statSync(`site/images/stage-${name}.webp`).size, 'bytes');
}
await b.close();
