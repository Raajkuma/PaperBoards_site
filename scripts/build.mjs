// Bundles the two scripts and stamps each file's ?v= with its content, so browsers can keep files until they change.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
await build({ entryPoints: { app: 'src/main.js', scene: 'src/scene.js' }, outdir: 'site', bundle: true, minify: true, format: 'iife', target: 'es2020', sourcemap: true, logLevel: 'info' });
const v = f => createHash('sha1').update(fs.readFileSync('site/' + f)).digest('hex').slice(0, 8);
const html = fs.readFileSync('site/index.html', 'utf8');
fs.writeFileSync('site/index.html', html.replace(/(app\.js|scene\.js|styles\.css|images\/stage-\w+\.webp)\?v=\w+/g, (_, f) => `${f}?v=${v(f)}`));
