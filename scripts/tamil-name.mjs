// Draws the Tamil company name as vector outlines so every browser shows the same, correctly joined letters.
// Weight 600 on purpose: at 700 this font stops joining the first letter and breaks the pulli dot.
import { readFileSync, writeFileSync } from 'node:fs';
import * as hb from 'harfbuzzjs';
import wawoff2 from 'wawoff2';
const TEXT = 'ஸ்ரீ சரவணா பேப்பர் போர்ட்ஸ்';
const ttf = Buffer.from(await wawoff2.decompress(readFileSync('node_modules/@fontsource-variable/anek-tamil/files/anek-tamil-tamil-wght-normal.woff2')));
const font = new hb.Font(new hb.Face(new hb.Blob(ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.length))));
font.setVariations([hb.Variation.fromString('wght=600')]);
let x = 0, paths = '', count = [];
for (const word of TEXT.split(' ')) { // the Tamil-only font file has no space glyph
  const buf = new hb.Buffer(); buf.addText(word); buf.guessSegmentProperties(); hb.shape(font, buf);
  const info = buf.getGlyphInfos(), pos = buf.getGlyphPositions(); count.push(info.length);
  info.forEach((g, i) => {
    if (!g.codepoint) throw new Error('missing glyph in ' + word);
    paths += `<path transform="translate(${x + pos[i].xOffset} ${pos[i].yOffset})" d="${font.glyphToPath(g.codepoint)}"/>`;
    x += pos[i].xAdvance;
  });
  x += 420;
}
x -= 420;
const sym = `<symbol id="tamil-name" viewBox="0 -1780 ${x} 2300"><g transform="scale(1 -1)">${paths}</g></symbol>`;
const html = readFileSync('site/index.html', 'utf8');
writeFileSync('site/index.html', html.replace(/<!--tamil-->[\s\S]*?<!--\/tamil-->/, `<!--tamil--><svg width="0" height="0" style="position:absolute" aria-hidden="true">${sym}</svg><!--/tamil-->`));
console.log('glyphs per word', count, 'width', x, 'upem', font.face?.upem, 'bytes', sym.length);
