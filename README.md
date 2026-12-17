# Sri Saravanaa Paper Boards website

Website for Sri Saravanaa Paper Boards (ஸ்ரீ சரவணா பேப்பர் போர்ட்ஸ்), a paper board manufacturer in Tiruppur, Tamil Nadu. It is a static site: no server code and no database.

## What is on the page

- A 3D scroll story: paper reel, cutting, stacked sheets, shirt board
- Boards by use (shirts, cartons, books, textile inners, rolls)
- 36 boards with photos, sizes and listed prices, filtered by type
- Sheet cost calculator (size × GSM × price per kg)
- Factory photos, address, phone and an enquiry message builder

It works on phones and desktops. Visitors who prefer reduced motion, or whose browser has no WebGL, see a still picture in place of the 3D.

## Put it online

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

## Check before going live

- Address: the signboard says PIN 641602, the IndiaMART listing says 641603
- Phone: +91 79428 30951 comes from the IndiaMART listing and may be a forwarding number
- Prices: taken from the listing; shirt boards show both ₹70 and ₹10 per piece
- Permission from the owner to use the photos and text
