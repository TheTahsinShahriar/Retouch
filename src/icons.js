// Collects the SVG icons a page uses, and names the icon packs it recognises.
(() => {
  if (globalThis.RGIcons) return;

  const SVG = 'http://www.w3.org/2000/svg';
  const MAX = 400;

  // Drops scripts and event handlers, so a saved icon is only a picture.
  function clean(svg) {
    for (const el of [svg, ...svg.querySelectorAll('*')]) {
      if (/^(script|foreignObject)$/i.test(el.localName)) { el.remove(); continue; }
      for (const a of [...el.attributes]) {
        if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !/^(#|data:image\/)/.test(a.value.trim()))) el.removeAttributeNode(a);
      }
    }
    return svg;
  }

  function parse(code) {
    const svg = new DOMParser().parseFromString(code, 'image/svg+xml').documentElement;
    return svg.localName === 'svg' && svg.namespaceURI === SVG ? svg : null;
  }

  const PACK_CLASS = [
    ['Lucide', /(^|\s)lucide(\s|-|$)/, /lucide-([a-z0-9-]+)/],
    ['Font Awesome', /svg-inline--fa|(^|\s)fa-/, /fa-([a-z0-9-]+)/],
    ['Bootstrap Icons', /(^|\s)bi(\s|$)/, /bi-([a-z0-9-]+)/],
    ['Tabler', /tabler-icon|icon-tabler/, /(?:tabler-icon|icon-tabler)-([a-z0-9-]+)/],
    ['Feather', /(^|\s)feather(\s|$)/, /feather-([a-z0-9-]+)/],
    ['Octicons', /(^|\s)octicon/, /octicon-([a-z0-9-]+)/],
    ['Material UI', /MuiSvgIcon/, null],
    ['Ant Design', /(^|\s)anticon/, /anticon-([a-z0-9-]+)/],
    ['Ionicons', /(^|\s)ionicon/, null],
    ['Remix Icon', /(^|\s)remixicon|(^|\s)ri-/, /ri-([a-z0-9-]+)/],
  ];
  const PACK_FONT = /material (symbols|icons)|font ?awesome|bootstrap-icons|remixicon|phosphor|ionicons|tabler-icons|glyphicons|fluent.*icons|lucide/i;

  const cls = (el) => el?.getAttribute?.('class') || '';
  const slug = (s) => s.toLowerCase().replace(/\.[a-z]+$/, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 48);

  function packOf(el) {
    const own = cls(el) + ' ' + cls(el.parentElement);
    const hit = PACK_CLASS.find(([, test]) => test.test(own));
    return hit ? { pack: hit[0], name: hit[2] && own.match(hit[2])?.[1] } : { pack: '' };
  }

  function nameOf(el) {
    const own = packOf(el);
    if (own.name) return own.name;
    const holder = el.closest('button,a,[aria-label],[title]');
    return slug(el.getAttribute('data-testid')?.replace(/Icon$/, '') || el.querySelector?.('title')?.textContent || el.getAttribute('aria-label') || el.getAttribute('alt')
      || holder?.getAttribute('aria-label') || holder?.title || (holder?.innerText || '').trim().slice(0, 30) || '');
  }

  function inline(el) {
    const copy = el.cloneNode(true);
    // Pull in shapes that live elsewhere on the page (<use href="#name">).
    for (const use of [...copy.querySelectorAll('use')]) {
      const ref = use.getAttribute('href') || use.getAttribute('xlink:href') || '';
      const src = ref.startsWith('#') && document.getElementById(ref.slice(1));
      if (!src) return null;
      const g = document.createElementNS(SVG, 'g');
      for (const a of ['x', 'y', 'transform', 'fill']) if (use.hasAttribute(a) && a.length > 1) g.setAttribute(a, use.getAttribute(a));
      g.append(...(src.localName === 'symbol' ? [...src.childNodes].map((n) => n.cloneNode(true)) : [src.cloneNode(true)]));
      if (!copy.hasAttribute('viewBox') && src.hasAttribute('viewBox')) copy.setAttribute('viewBox', src.getAttribute('viewBox'));
      use.replaceWith(g);
    }
    if (!copy.querySelector('path,circle,rect,line,polyline,polygon,ellipse,image,text')) return null;
    const box = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    // Colours set by the page's CSS would be lost outside the page, so write them in.
    for (const p of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) {
      if (copy.hasAttribute(p)) continue;
      const v = cs.getPropertyValue(p);
      const plain = { fill: 'rgb(0, 0, 0)', stroke: 'none', 'stroke-width': '1px', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter' }[p];
      if (v && v !== plain) copy.setAttribute(p, v === cs.color ? 'currentColor' : v);
    }
    const w = Math.round(box.width) || 24, h = Math.round(box.height) || 24;
    if (!copy.hasAttribute('viewBox')) copy.setAttribute('viewBox', `0 0 ${parseFloat(copy.getAttribute('width')) || w} ${parseFloat(copy.getAttribute('height')) || h}`);
    copy.setAttribute('width', w);
    copy.setAttribute('height', h);
    for (const a of ['class', 'style', 'id', 'aria-hidden', 'focusable', 'role', 'data-testid']) copy.removeAttribute(a);
    copy.setAttribute('xmlns', SVG);
    return clean(copy);
  }

  async function collect() {
    const out = new Map();
    const packs = new Set();
    const names = new Map();
    const add = (svg, name, pack = '') => {
      if (!svg || out.size >= MAX) return;
      const key = (svg.getAttribute('viewBox') || '') + svg.innerHTML.replace(/\s(id|class|style)="[^"]*"/g, '').replace(/\s+/g, ' ');
      if (out.has(key)) return;
      const base = name || 'icon';
      const n = (names.get(base) || 0) + 1;
      names.set(base, n);
      out.set(key, { key, name: n > 1 ? `${base}-${n}` : base, pack, code: new XMLSerializer().serializeToString(svg) });
    };

    const files = new Map();
    const file = (url, name) => { if (/^data:image\/svg|\.svg([?#]|$)/i.test(url) && !files.has(url)) files.set(url, name); };
    for (const el of document.querySelectorAll('*')) {
      if (el.localName === 'svg' && !el.ownerSVGElement) {
        const { pack } = packOf(el);
        if (pack) packs.add(pack);
        const b = el.getBoundingClientRect();
        // Big drawings are illustrations or charts, not icons.
        if (b.width <= 160 && b.height <= 160 && !(cls(el).includes('sprite') || (!b.width && el.querySelector('symbol')))) add(inline(el), nameOf(el), pack);
      } else if (el.localName === 'img' && el.src) {
        file(el.src, nameOf(el) || slug(el.src.startsWith('data:') ? '' : el.src.split(/[?#]/)[0].split('/').pop()));
      } else if (el instanceof HTMLElement) {
        const cs = getComputedStyle(el);
        for (const v of [cs.backgroundImage, cs.maskImage]) {
          for (const [, , url] of (v || '').matchAll(/url\((["']?)(.*?)\1\)/g)) file(url, url.startsWith('data:') ? nameOf(el) : slug(url.split(/[?#]/)[0].split('/').pop()));
        }
      }
    }
    for (const f of document.fonts) { const n = f.family.replace(/["']/g, ''); if (PACK_FONT.test(n)) packs.add(`${n} (a font)`); }

    await Promise.all([...files].slice(0, 100).map(async ([url, name]) => {
      try {
        const code = url.startsWith('data:')
          ? (/;base64,/.test(url) ? new TextDecoder().decode(Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))) : decodeURIComponent(url.slice(url.indexOf(',') + 1)))
          : (await RG.send({ op: 'svgFile', url })).code;
        const svg = parse(code);
        if (svg) add(clean(svg), name);
      } catch { /* one missing file shouldn't stop the rest */ }
    }));
    return { icons: [...out.values()], packs: [...packs] };
  }

  // A fresh element for showing an icon. Ids get a prefix so gradients in one icon can't
  // point into another icon that happens to use the same id.
  let shown = 0;
  function draw(code) {
    const svg = parse(code);
    if (!svg) return null;
    const mark = `i${++shown}-`;
    const ids = new Set([...svg.querySelectorAll('[id]')].map((e) => e.id));
    if (ids.size) {
      for (const el of [svg, ...svg.querySelectorAll('*')]) {
        for (const a of [...el.attributes]) {
          if (a.name === 'id') a.value = mark + a.value;
          else if (/href$/.test(a.name) && ids.has(a.value.slice(1))) a.value = `#${mark}${a.value.slice(1)}`;
          else if (a.value.includes('url(#')) a.value = a.value.replace(/url\(#([^)]+)\)/g, (m, id) => (ids.has(id) ? `url(#${mark}${id})` : m));
        }
      }
    }
    return document.importNode(clean(svg), true);
  }

  // ---- A plain .zip with no compression ----
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const crc = (b) => { let c = -1; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

  function zip(files) {
    const enc = new TextEncoder();
    const body = [], index = [];
    let at = 0;
    const head = (sig, size, fields) => {
      const v = new DataView(new ArrayBuffer(size));
      v.setUint32(0, sig, true);
      for (const [o, n, long] of fields) if (long) v.setUint32(o, n, true); else v.setUint16(o, n, true);
      return new Uint8Array(v.buffer);
    };
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.text), sum = crc(data);
      // 0x800: names are UTF-8. 33: 1 January 1980, the earliest date the format allows.
      const local = head(0x04034b50, 30, [[4, 20], [6, 0x800], [12, 33], [14, sum, 1], [18, data.length, 1], [22, data.length, 1], [26, name.length]]);
      index.push(head(0x02014b50, 46, [[4, 20], [6, 20], [8, 0x800], [14, 33], [16, sum, 1], [20, data.length, 1], [24, data.length, 1], [28, name.length], [42, at, 1]]), name);
      body.push(local, name, data);
      at += 30 + name.length + data.length;
    }
    const size = index.reduce((n, x) => n + x.length, 0);
    return new Blob([...body, ...index, head(0x06054b50, 22, [[8, files.length], [10, files.length], [12, size, 1], [16, at, 1]])], { type: 'application/zip' });
  }

  globalThis.RGIcons = { collect, draw, zip };
})();
