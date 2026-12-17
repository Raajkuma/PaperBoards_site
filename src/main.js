import gsap from 'gsap';
import Lenis from 'lenis';
import products from './products.json';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const byId = Object.fromEntries(products.map(p => [p.id, p]));
const rupee = n => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const priceOf = p => `${rupee(p.price)}/${p.unit}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!calm) {
  lenis = new Lenis({ anchors: true });
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ---------- 3D story ---------- */
const track = $('.story'), canvas = $('#stage'), stages = $$('.stage');
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
const root = document.documentElement;
// The picture of the first frame is already on screen. The 3D script comes after everything a buyer needs has loaded.
const load3D = () => new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = canvas.dataset.src; s.onload = () => window.createScene(canvas).then(ok, no); s.onerror = () => no(new Error('scene.js did not load'));
  document.head.append(s);
});
const whenIdle = f => { const go = () => (window.requestIdleCallback || setTimeout)(f, { timeout: 1500 }); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); };
let view = null;

if (calm || !window.WebGL2RenderingContext) {
  root.classList.add('static');
} else {
  let target = 0, p = 0, onScreen = true, active = -1;
  let fw = 0, fh = 0;
  let born = 0;
  const fit = () => { // resizing clears the canvas, so skip it when nothing really changed
    if (!view || canvas.clientWidth === fw && canvas.clientHeight === fh) return;
    view.resize(fw = canvas.clientWidth, fh = canvas.clientHeight);
  };
  let slow = 0, frames = 0, quality = 1; // slower phones get fewer pixels, not fewer features
  addEventListener('resize', fit);
  whenIdle(() => load3D().then(v => { view = v; fit(); }, e => console.warn('3D unavailable, keeping the still picture.', e.message)));
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(track);
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  if (finePointer) addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; });
  const EDGES = [0.1, 0.34, 0.57, 0.79];
  gsap.ticker.add((time, delta) => {
    if (!onScreen || document.hidden) return;
    const box = track.getBoundingClientRect(), pinH = track.firstElementChild.offsetHeight; // pinH ignores Android's sliding address bar
    target = Math.min(1, Math.max(0, -box.top / (box.height - pinH)));
    if (view && !born) born = time; // the live scene picks up from the frame in the picture
    if (view && time - born > 3 && quality > 0.7) {
      frames++; if (delta > 27) slow++;
      if (frames === 45) { if (slow > 22) view.setQuality(quality -= 0.18); frames = slow = 0; }
    }
    const k = 1 - Math.exp(-delta / 110);
    p += (target - p) * k; pointer.sx += (pointer.x - pointer.sx) * k * 0.5; pointer.sy += (pointer.y - pointer.sy) * k * 0.5;
    if (view) { track.style.backgroundColor = view.render(p, 1 + time - born, 1, pointer.sx, pointer.sy); if (time - born > 0.1) track.classList.add('live'); }
    let now = 0; while (now < EDGES.length && p >= EDGES[now]) now++;
    if (now !== active) {
      active = now;
      stages.forEach((s, i) => { s.classList.toggle('on', i === now); s.inert = i !== now; });
      $$('.ticks i').forEach((t, i) => t.classList.toggle('on', i === now - 1));
    }
  });
}

/* header reads light over the dark stage, dark everywhere else */
const top = $('.top'), overStage = () => top.classList.toggle('dark', track.getBoundingClientRect().bottom > 60);
addEventListener('scroll', overStage, { passive: true }); addEventListener('resize', overStage); overStage();

/* ---------- menu on phones ---------- */
const burger = $('.burger');
const menu = open => { top.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
burger.addEventListener('click', () => menu(!top.classList.contains('open')));
$('#menu').addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { menu(false); burger.focus(); } });
document.addEventListener('click', e => { if (!top.contains(e.target)) menu(false); });

/* ---------- catalogue ---------- */
const cats = [...new Set(products.map(p => p.cat))];
const tabs = $('.tabs'), grid = $('.grid');
tabs.innerHTML = ['All boards', ...cats].map((c, i) => `<button type="button" aria-pressed="${!i}" data-cat="${i ? esc(c) : ''}">${esc(c)} <span>${i ? products.filter(p => p.cat === c).length : products.length}</span></button>`).join('');
const brief = p => [p.specs.GSM && !/confirm/.test(p.specs.GSM) ? p.specs.GSM : null, p.specs['Sheet Size'] || p.specs['Roll Width'], p.specs['Board Type'] || p.specs['Base Board Type'], p.specs['Bursting factor'], p.specs.Thickness].filter(Boolean).slice(0, 3).join(', ');

/* "All boards" opens with one board of each kind; the button shows the rest */
const FIRST = ['2859401166773', '2859401529655', '2859401568662', '2859401262255', '2859401404991', '2857872067488', '2857919657797', '2859064149762']; // one clear photo of each kind
const all = $('#all');
function renderGrid(cat, full) {
  const list = cat ? products.filter(p => p.cat === cat) : full ? products : FIRST.map(id => byId[id]).filter(Boolean);
  grid.innerHTML = list.map(p => `
    <li><button type="button" class="item" data-id="${p.id}">
      <span class="shot"><img src="images/${p.images[0]}-s.webp" alt="" loading="lazy" width="440" height="440"></span>
      <span class="nm">${esc(p.name)}<small>${esc(brief(p))}</small></span>
      <span class="pr">${priceOf(p)}</span></button></li>`).join('');
  all.parentNode.hidden = !!cat || full;
}
all.textContent = `Show all ${products.length} boards`;
all.addEventListener('click', () => { renderGrid('', true); $$('.item', grid)[0].focus({ preventScroll: true }); });
tabs.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $$('button', tabs).forEach(x => x.setAttribute('aria-pressed', x === b));
  renderGrid(b.dataset.cat);
  const y = $('#boards .head').getBoundingClientRect().bottom + scrollY - 68;
  if (e.isTrusted && scrollY > y) lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
  tabs.scrollTo({ left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2 }); // sideways only, so it never interrupts the page scroll
});
$$('[data-show]').forEach(a => a.addEventListener('click', () => $$('button', tabs).find(b => b.dataset.cat === a.dataset.show).click()));
renderGrid('');

/* ---------- product sheet ---------- */
const dlg = $('#product');
function openProduct(p) {
  $('.dlg', dlg).innerHTML = `
    <div class="shots"><div class="big"><img src="images/${p.images[0]}.webp" alt="${esc(p.name)}"></div>
      ${p.images.length > 1 ? `<div class="thumbs">${p.images.map((i, n) => `<button type="button" data-img="${i}" aria-pressed="${!n}" aria-label="Photo ${n + 1}"><img src="images/${i}-s.webp" alt=""></button>`).join('')}</div>` : ''}</div>
    <div class="info"><h2 id="pname">${esc(p.name)}</h2>
      <p class="price">${priceOf(p)}${p.moq ? `<span>Minimum order ${esc(p.moq)}</span>` : ''}</p>
      <dl>${Object.entries(p.specs).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="acts"><button type="button" class="btn" data-add="${p.id}">${picked.has(p.id) ? 'In your enquiry' : 'Add to enquiry'}</button>
      ${p.unit === 'kg' && p.gsm ? `<button type="button" class="btn ghost" data-calc="${p.id}">Work out sheet cost</button>` : ''}</div></div>`;
  dlg.showModal(); lenis?.stop();
}
grid.addEventListener('click', e => { const r = e.target.closest('.item'); if (r) openProduct(byId[r.dataset.id]); });
dlg.addEventListener('close', () => lenis?.start());
dlg.addEventListener('click', e => {
  if (e.target === dlg || e.target.closest('.x')) return dlg.close();
  const t = e.target.closest('[data-img]'), a = e.target.closest('[data-add]'), c = e.target.closest('[data-calc]');
  if (t) { $('.big img', dlg).src = `images/${t.dataset.img}.webp`; $$('[data-img]', dlg).forEach(x => x.setAttribute('aria-pressed', x === t)); }
  if (a) { if (!picked.has(a.dataset.add)) picked.set(a.dataset.add, ''); a.textContent = 'In your enquiry'; renderEnquiry(); }
  if (c) { calc.board.value = c.dataset.calc; loadBoard(); dlg.close(); go('#cost'); }
});
const go = sel => lenis ? lenis.scrollTo(sel) : $(sel).scrollIntoView();

/* ---------- sheet cost: weight = area x gsm ---------- */
const calc = $('#calc').elements, sheet3d = $('.sheet3d');
const priced = products.filter(p => p.unit === 'kg' && p.gsm);
calc.board.innerHTML = cats.map(c => { const l = priced.filter(p => p.cat === c); return l.length ? `<optgroup label="${esc(c)}">${l.map(p => `<option value="${p.id}">${esc(p.name)}, ${priceOf(p)}</option>`).join('')}</optgroup>` : ''; }).join('');
function loadBoard() {
  const p = byId[calc.board.value], m = /([\d.]+) × ([\d.]+)/.exec(p.specs['Sheet Size'] || '');
  calc.gsm.value = p.gsm; calc.l.value = m ? m[1] : 23; calc.w.value = m ? m[2] : 36; runCalc();
}
function runCalc() {
  const p = byId[calc.board.value], [l, w, g, q] = ['l', 'w', 'gsm', 'qty'].map(k => +calc[k].value);
  const ok = [l, w, g, q].every(v => v > 0 && isFinite(v));
  const set = (k, v) => { $(`[data-out=${k}]`).textContent = ok ? v : '–'; };
  const kg = l * w * 0.00064516 * g / 1000; // sq in -> sq m, then grams -> kg
  const num = (v, d) => v.toLocaleString('en-IN', { maximumFractionDigits: d });
  set('each', rupee(+(kg * p.price).toFixed(2)));
  set('weight', kg < 1 ? `${num(kg * 1000, 1)} g` : `${num(kg, 2)} kg`);
  set('perkg', num(1 / kg, 1));
  set('total', rupee(Math.round(kg * q * p.price))); set('totalkg', `${num(kg * q, 1)} kg`);
  if (ok) {
    const f = Math.min(1, 46 / Math.max(l, w)) * 5.4; // px per inch, kept in frame; A4 uses the same scale
    sheet3d.style.setProperty('--w', l * f + 'px'); sheet3d.style.setProperty('--h', w * f + 'px');
    sheet3d.style.setProperty('--a4w', 8.27 * f + 'px'); sheet3d.style.setProperty('--a4h', 11.69 * f + 'px');
    $('.sheet3d b').textContent = `${l} × ${w} in`;
  }
}
calc.board.addEventListener('change', loadBoard);
$('#calc').addEventListener('input', e => { if (e.target !== calc.board) runCalc(); });
$('#calc').addEventListener('submit', e => e.preventDefault());
loadBoard();

/* ---------- enquiry ---------- */
const picked = new Map();
const list = $('.picked'), msg = $('#message');
function compose() {
  const lines = [...picked].map(([id, q]) => { const p = byId[id], b = brief(p); return `- ${p.name}${b ? ` (${b})` : ''}${q ? `: ${q}` : ''}`; });
  msg.value = `Hello Sri Saravanaa Paper Boards,\n\nPlease send your best price and delivery time for:\n${lines.length ? lines.join('\n') : '- (board, GSM, sheet size, quantity)'}\n\nName:\nDelivery place:`;
}
function renderEnquiry() {
  list.innerHTML = picked.size ? [...picked].map(([id, q]) => `<li><img src="images/${byId[id].images[0]}-s.webp" alt="" width="48" height="48"><span>${esc(byId[id].name)}</span>
    <input data-q="${id}" value="${esc(q)}" placeholder="Quantity" aria-label="Quantity of ${esc(byId[id].name)}"><button type="button" data-rm="${id}" aria-label="Remove ${esc(byId[id].name)}">Remove</button></li>`).join('')
    : '<li class="none">No boards picked yet. Open any board above and choose “Add to enquiry”, or just edit the message.</li>';
  $$('.count').forEach(n => { n.textContent = picked.size; n.hidden = !picked.size; }); $('.pill').hidden = !picked.size;
  compose();
}
list.addEventListener('input', e => { if (e.target.dataset.q) { picked.set(e.target.dataset.q, e.target.value); compose(); } });
list.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { picked.delete(b.dataset.rm); renderEnquiry(); } });
$('#copy').addEventListener('click', async () => {
  let ok = true;
  try { await navigator.clipboard.writeText(msg.value); } catch { msg.select(); ok = document.execCommand('copy'); }
  $('.said').textContent = ok ? 'Copied. Paste it into the IndiaMART enquiry, or read it out on the call.' : 'Could not copy. Select the message and copy it by hand.';
});
renderEnquiry();
new IntersectionObserver(([e]) => $('.pill').classList.toggle('away', e.isIntersecting)).observe($('#contact'));

/* ---------- the calculator's stack leans with the pointer ---------- */
if (finePointer && !calm) $$('[data-tilt]').forEach(el => {
  const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3' }), ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3' });
  const zone = el.closest('[data-tilt-zone]') || el;
  zone.addEventListener('pointermove', e => { const r = zone.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 12); rx(-((e.clientY - r.top) / r.height - 0.5) * 10); });
  zone.addEventListener('pointerleave', () => { rx(0); ry(0); });
});
/* ---------- mark the section being read in the menu ---------- */
const links = $$('#menu a');
const spy = new IntersectionObserver(es => es.forEach(e => { const a = links.find(l => l.hash === '#' + e.target.id); e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }), { rootMargin: '-50% 0px -50% 0px' });
links.forEach(a => spy.observe($(a.hash)));
