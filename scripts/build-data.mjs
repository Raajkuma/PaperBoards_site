// Turns the scraped JSON + images into web-ready assets: src/products.json and site/images/*
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const d = JSON.parse(readFileSync('data/sri-saravanaa-paper-boards.json', 'utf8'));
if (existsSync('site/images')) for (const f of readdirSync('site/images')) if (!/^(stage-|share)/.test(f)) rmSync('site/images/' + f); // stage-* comes from bake.mjs, share.jpg is the link preview
mkdirSync('site/images', { recursive: true });

const seen = new Map();
async function shot(path) {
  const buf = readFileSync('data/' + path);
  const id = createHash('md5').update(buf).digest('hex').slice(0, 10);
  if (!seen.has(id)) {
    seen.set(id, true);
    await sharp(buf).rotate().flatten({ background: '#fff' }).resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(`site/images/${id}.webp`);
    await sharp(buf).rotate().flatten({ background: '#fff' }).resize(640, 640, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 76 }).toFile(`site/images/${id}-s.webp`);
  }
  return id;
}

// Seller's listing typos that would look careless on their own website.
const NAMES = { 'Kraft paperbord': 'Kraft Paperboard' };
const SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL'];
const rank = s => SIZE_ORDER.includes(s) ? SIZE_ORDER.indexOf(s) : +s || 999;
const gsmOf = s => { const m = /(\d+)\s*gsm/i.exec(s || ''); return m ? +m[1] : null; };

const products = [];
for (const c of d.categories) for (const p of c.products) {
  const specs = {};
  for (let [k, v] of Object.entries(p.specs)) {
    if (k === 'Colors') k = 'Color';
    if (k === 'Color') k = 'Colour';
    if (k === 'GSM (Grammage)') k = 'GSM';
    if (k === 'BF (Bursting Factor)') k = 'Bursting factor';
    if (k === 'Product Roll Weight') k = 'Roll Weight';
    v = v.replace(/gsm/i, 'gsm').replace(/(\d)\s*[x×]\s*(\d)/g, '$1 × $2').replace(/\s*Inch \(LxW\)/i, ' in').replace(/ inch$/i, ' in').replace(/(\d) %/, '$1%');
    if (k === 'Shirt Size') v = v.split(', ').sort((a, b) => rank(a) - rank(b)).join(', ');
    specs[k] = v;
  }
  // Where the listing title and its spec sheet disagree on weight, don't pick a side.
  const nameG = gsmOf(p.name), specG = gsmOf(specs.GSM);
  if (nameG && specG && nameG !== specG) specs.GSM = 'Please confirm with us';
  const m = /₹\s*([\d.]+)\/(\w+)/.exec(p.price);
  const images = []; for (const i of p.local_images) { const s = await shot(i); if (!images.includes(s)) images.push(s); }
  products.push({ id: p.id, name: NAMES[p.name] || p.name, cat: c.name === 'New Items' ? 'Paperboard' : c.name, price: +m[1], unit: m[2].toLowerCase(), moq: p.min_order, gsm: specG && specs.GSM !== 'Please confirm with us' ? specG : nameG, specs, images });
}
writeFileSync('src/products.json', JSON.stringify(products));
for (const [n, f] of Object.entries({ entrance: '1-our-infrastructure', signboard: '2-infrastructure-facilities', floor: '4-manufacturing-unit', warehouse: '5-our-warehouse', machine: '6-our-machinery' }))
  await sharp(`data/images/company/${f}.jpg`).rotate().webp({ quality: 82 }).toFile(`site/images/${n}.webp`);
console.log(products.length, 'products,', seen.size, 'unique product photos');
