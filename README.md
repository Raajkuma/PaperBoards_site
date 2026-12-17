# Sri Saravanaa Paper Boards website

Website for Sri Saravanaa Paper Boards (ஸ்ரீ சரவணா பேப்பர் போர்ட்ஸ்), a paper board manufacturer in Tiruppur, Tamil Nadu. It is a static site: no server code and no database.

## What is on the page

- A 3D scroll story: paper reel, cutting, stacked sheets, shirt board
- Boards by use (shirts, cartons, books, textile inners, rolls)
- 36 boards with photos, sizes and listed prices, filtered by type
- Sheet cost calculator (size × GSM × price per kg)
- Factory photos, address, phone and an enquiry message builder

It works on phones and desktops. Visitors who prefer reduced motion, or whose browser has no WebGL, see a still picture in place of the 3D.

## Tech stack

Plain HTML, CSS and JavaScript, with no framework, backend or database.

| In the browser | Used for |
|---|---|
| HTML, CSS, JavaScript | Page, design, filters, cost calculator, enquiry message |
| [Three.js](https://threejs.org) (WebGL) | The 3D machine, reel and shirt board |
| [GSAP](https://gsap.com) | Animation timing and pointer movement |
| [Lenis](https://lenis.darkroom.engineering) | Smooth scrolling |
| Archivo font, WebP, SVG | Text, photos and the Tamil name |

| Build tool | Used for |
|---|---|
| Node.js, npm | Running the scripts |
| esbuild | Bundling and minifying the JavaScript |
| sharp | Converting photos to WebP |
| harfbuzzjs, wawoff2 | Drawing the Tamil name as vector shapes |
| puppeteer-core | Making the still picture shown before the 3D loads |

Hosted on GitHub Pages.

## Live site

https://raajkuma.github.io/PaperBoards_site/

GitHub Pages serves the `gh-pages` branch, which holds only the contents of `site/`. To publish a change, commit it to `main`, then run:

```bash
git push origin main
git subtree push --prefix site origin gh-pages
```

The page asks search engines not to list it while it is in review. Remove the `robots` line in `site/index.html` at launch.

## Host it somewhere else

Upload everything inside `site/` to any static host. `site/` is already built. Include the hidden file `.htaccess` on Apache or cPanel hosts; Netlify and Cloudflare Pages read `_headers`.

## Work on it

Needs Node.js 22 or newer.

```bash
npm install
npm run serve     # http://127.0.0.1:5173, compressed and cached like a real host
npm run build     # after editing src/ or site/styles.css, then refresh the page
```

| Change | Where | Then run |
|---|---|---|
| Wording, address, phone | `site/index.html` | nothing |
| Colours, layout | `site/styles.css` | `npm run build` |
| Page behaviour | `src/main.js` | `npm run build` |
| 3D scene | `src/scene.js` | `npm run build`, or `npm run bake` if the opening view changed (needs Chrome) |
| Tamil name | `scripts/tamil-name.mjs` | `npm run tamil` |
| A price or product detail | `src/products.json` | `npm run build` |

The Tamil name is vector artwork, so it looks the same on every device.

`npm run data` rebuilds `src/products.json` and the product photos from the original listing data. That needs the `data/` folder, which is not in this repository, and it overwrites edits made directly in `src/products.json`.

## Folders

| Folder | Contents |
|---|---|
| `site/` | The finished website |
| `src/` | Source for `site/app.js` and `site/scene.js` |
| `scripts/` | Build, preview and asset scripts |
