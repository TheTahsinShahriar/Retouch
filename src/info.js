// Reads a page's design: colours, corners, shadows and text sizes.
(() => {
  if (globalThis.RGInfo) return;

  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  // Any CSS colour (oklch, color-mix...) to #rrggbb; null when mostly see-through.
  const cache = new Map();
  function hex(c) {
    if (!cache.has(c)) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = '#000';
      pen.fillStyle = c;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
      cache.set(c, a < 128 ? null : '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join(''));
    }
    return cache.get(c);
  }

  // Colours the browser gives plain inputs and buttons. The site didn't choose those.
  function defaults() {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'closed' });
    document.documentElement.append(host);
    const out = {};
    for (const tag of ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON']) {
      const cs = getComputedStyle(root.appendChild(document.createElement(tag)));
      out[tag] = { bg: cs.backgroundColor, text: cs.color };
    }
    host.remove();
    return out;
  }

  function scan() {
    const plain = defaults();
    const tally = () => new Map();
    const bg = tally(), text = tally(), lines = tally(), corners = tally(), sizes = tally(), shadows = tally();
    const add = (m, k, n = 1) => { if (k) m.set(k, (m.get(k) || 0) + n); };
    let pills = 0, seen = 0;
    for (const el of document.body.querySelectorAll('*')) {
      if (++seen > 15000) break;
      if (!(el instanceof HTMLElement)) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const own = plain[el.tagName];
      const fill = own?.bg === cs.backgroundColor ? null : hex(cs.backgroundColor);
      add(bg, fill, Math.min(b.width, innerWidth) * Math.min(b.height, innerHeight));
      const letters = [...el.childNodes].reduce((n, x) => n + (x.nodeType === 3 ? x.data.trim().length : 0), 0);
      if (letters) { if (own?.text !== cs.color) add(text, hex(cs.color), letters); add(sizes, `${Math.round(parseFloat(cs.fontSize))}px`, letters); }
      for (const s of ['Top', 'Left', 'Bottom']) if (!own && parseFloat(cs[`border${s}Width`]) && cs[`border${s}Style`] !== 'none') add(lines, hex(cs[`border${s}Color`]), s === 'Left' ? b.height : b.width);
      const r = parseFloat(cs.borderTopLeftRadius);
      // Rounding only shows where there is something to round.
      if (r && (fill || parseFloat(cs.borderTopWidth) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' || /^(IMG|VIDEO)$/.test(el.tagName))) {
        if (/%/.test(cs.borderTopLeftRadius) ? r >= 50 : r >= Math.min(b.width, b.height) / 2) pills++;
        else add(corners, /%/.test(cs.borderTopLeftRadius) ? `${r}%` : `${Math.round(r * 10) / 10}px`);
      }
      if (cs.boxShadow !== 'none') add(shadows, cs.boxShadow);
    }
    const page = hex(getComputedStyle(document.body).backgroundColor) || hex(getComputedStyle(document.documentElement).backgroundColor) || '#ffffff';
    add(bg, page, innerWidth * innerHeight);
    const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([value, count]) => ({ value, count }));
    return { backgrounds: top(bg, 10), text: top(text, 8), lines: top(lines, 6), corners: top(corners, 6), pills, sizes: top(sizes, 8), shadows: top(shadows, 3) };
  }

  globalThis.RGInfo = { scan };
})();
