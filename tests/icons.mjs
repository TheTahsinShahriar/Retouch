// Renders the SVG icons to the PNG sizes Chrome needs: node tests/icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, EXT } from './cdp.mjs';

const b = await launch({ extension: false });
const p = await b.open();
for (const size of [16, 32, 48, 128]) {
  // Chrome asks for clear space around the 128px store icon; small sizes use every pixel.
  // The loose bristles turn to noise in small sizes, so those use a cleaner drawing.
  const svg = readFileSync(join(EXT, size < 48 ? 'icons/icon-small.svg' : 'icons/icon.svg'), 'utf8');
  const pad = size === 128 ? 12 : 0;
  const url = await p.eval(async (code, s, m) => {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(code.replace('<svg', `<svg width="${s}" height="${s}"`));
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: s, height: s });
    c.getContext('2d').drawImage(img, m, m, s - 2 * m, s - 2 * m);
    return c.toDataURL();
  }, svg, size, pad);
  writeFileSync(join(EXT, `icons/icon${size}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
