// Where fonts come from, for the service worker: Google Fonts, Fontshare and the person's own files.
// Everything is cached, so a page visit never contacts either service again once its fonts are saved.
const Fonts = (() => {
  const WEEK = 7 * 864e5;
  const read = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
  const get = (url) => fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });

  async function cached(url, from) {
    const box = await caches.open('fonts');
    const hit = await box.match(url);
    if (hit) return hit;
    let res;
    try { res = await get(url); } catch { throw new Error(`Couldn’t reach ${from}. Check your connection.`); }
    if (!res.ok) throw new Error(`${from} doesn’t have that font right now.`);
    await box.put(url, res.clone());
    return res;
  }

  // ---- Lists ----
  // [{ n: name, c: category, s: scripts, w: weights, i: has italics, v: [min, max] when variable, src }], most popular first.
  async function index(key, load) {
    const saved = await read(key);
    if (saved && Date.now() - saved.at < WEEK) return saved.list;
    try {
      const list = await load();
      await chrome.storage.local.set({ [key]: { at: Date.now(), list } });
      return list;
    } catch { return saved?.list || null; }
  }

  const google = () => index('fontIndex', async () => {
    const res = await get('https://fonts.google.com/metadata/fonts');
    if (!res.ok) throw new Error();
    const text = await res.text();
    return JSON.parse(text.slice(text.indexOf('{'))).familyMetadataList.sort((a, b) => a.popularity - b.popularity).map((f) => {
      const axis = f.axes.find((a) => a.tag === 'wght');
      const names = Object.keys(f.fonts);
      return {
        n: f.family, c: f.category, s: f.subsets.filter((x) => x !== 'menu'),
        w: [...new Set(names.map((x) => parseInt(x, 10)))].sort((a, b) => a - b), i: names.some((x) => x.endsWith('i')),
        ...(axis && { v: [axis.min, axis.max] }),
      };
    });
  });

  const fontshare = () => index('fontshareIndex', async () => {
    const all = [];
    for (let more = true; more && all.length < 1000;) {
      const res = await get(`https://api.fontshare.com/v2/fonts?offset=${all.length}&limit=100`);
      if (!res.ok) throw new Error();
      const page = await res.json();
      all.push(...page.fonts);
      more = page.has_more && page.fonts.length > 0;
    }
    return all.sort((a, b) => b.views - a.views).map((f) => {
      const single = f.styles.filter((x) => !x.is_variable);
      return {
        n: f.name, c: f.category, s: ['latin'], src: 'fontshare', slug: f.slug, i: single.some((x) => x.is_italic),
        w: [...new Set(single.map((x) => x.weight.weight))].sort((a, b) => a - b),
      };
    }).filter((f) => f.w.length);
  });

  const mine = async () => (await read('myFonts', [])).map((f) => {
    const nums = f.files.flatMap((x) => x.weight.split(' ').map(Number));
    // Nobody has told us which alphabets it covers. The picker looks at the letters themselves.
    return { n: f.n, c: 'Your font', s: null, src: 'mine', w: nums, i: f.files.some((x) => x.style === 'italic') };
  });

  async function list() {
    const [own, g, s] = await Promise.all([mine(), google(), fontshare()]);
    if (!g && !s && !own.length) throw new Error('Couldn’t load the font lists. Check your connection.');
    const out = [...own], rest = [...(s || [])];
    (g || []).forEach((f, i) => { out.push(f); if (i % 4 === 3 && rest.length) out.push(rest.shift()); });
    return [...out, ...rest];
  }

  // ---- Files of one font ----
  // Stretch single weights so they cover every weight the page may ask for. Without this the
  // page's own version of an in-between weight would still show. No bold? Leave bold to Chrome.
  function stretch(out) {
    for (const style of ['normal', 'italic']) {
      const have = [...new Set(out.filter((x) => x.style === style && !x.weight.includes(' ')).map((x) => +x.weight))].sort((a, b) => a - b);
      const was = new Map(out.map((x) => [x, x.weight]));
      have.forEach((w, i) => {
        const lo = i ? Math.floor((have[i - 1] + w) / 2) + 1 : 1;
        const hi = i < have.length - 1 ? Math.floor((w + have[i + 1]) / 2) : w < 600 ? 599 : 1000;
        for (const x of out) if (x.style === style && was.get(x) === String(w)) x.weight = `${lo} ${hi}`;
      });
    }
    return out;
  }

  const FILES = /url\(\s*['"]?((?:https:)?\/\/(?:fonts\.gstatic\.com|cdn\.fontshare\.com)\/[^)'"]+)['"]?\)/;
  function parse(css, family) {
    const pick = (block, prop) => block.match(new RegExp(`${prop}:\\s*([^;]+);`))?.[1].trim();
    return [...css.matchAll(/@font-face\s*{([^}]+)}/g)]
      .filter(([, b]) => !family || (pick(b, 'font-family') || '').replace(/["']/g, '') === family)
      .map(([, b]) => ({
        url: b.match(FILES)?.[1].replace(/^\/\//, 'https://'),
        style: pick(b, 'font-style') || 'normal', weight: pick(b, 'font-weight') || '400', range: pick(b, 'unicode-range') || '',
      })).filter((x) => x.url);
  }

  const common = (w) => (w.length > 4 ? [300, 400, 500, 600, 700].filter((x) => w.includes(x)) : w);

  async function faces(family, src) {
    if (src === 'mine') {
      const f = (await read('myFonts', [])).find((x) => x.n === family);
      if (!f) throw new Error(`“${family}” isn’t among your fonts any more.`);
      return stretch(f.files.map((x) => ({ url: 'mine:' + x.id, style: x.style, weight: x.weight, range: '' })));
    }
    const shared = src === 'fontshare';
    const f = ((await (shared ? fontshare() : google())) || []).find((x) => x.n === family);
    if (!f) throw new Error(`${shared ? 'Fontshare' : 'Google Fonts'} doesn’t have “${family}”.`);
    if (shared) {
      // Fontshare numbers its italics one above the weight.
      const styles = common(f.w).flatMap((w) => (f.i ? [w, w + 1] : [w]));
      return stretch(parse(await (await cached(`https://api.fontshare.com/v2/css?f[]=${f.slug}@${styles.join(',')}`, 'Fontshare')).text(), family));
    }
    const weights = f.v ? [f.v.join('..')] : common(f.w);
    const axis = f.i ? `ital,wght@${[0, 1].flatMap((i) => weights.map((w) => `${i},${w}`)).join(';')}` : `wght@${weights.join(';')}`;
    const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f.n).replaceAll('%20', '+')}:${axis}`;
    return stretch(parse(await (await cached(url, 'Google Fonts')).text()));
  }

  async function file(url) {
    if (url.startsWith('mine:')) {
      const data = await read('ff:' + url.slice(5));
      if (!data) throw new Error('That font file is gone.');
      return { data };
    }
    if (!/^https:\/\/(fonts\.gstatic|cdn\.fontshare)\.com\//.test(url)) throw new Error('Not a font file.');
    const bytes = new Uint8Array(await (await cached(url, 'the font service')).arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { data: btoa(bin) };
  }

  // ---- The person's own files ----
  const WEIGHTS = [['thin|hairline', 100], ['(?:extra|ultra)[ -]?light', 200], ['light', 300], ['(?:semi|demi)[ -]?bold', 600], ['(?:extra|ultra)[ -]?bold', 800], ['bold', 700], ['black|heavy', 900], ['medium', 500], ['regular|normal|book|roman', 400]];

  // Reads name, weight and style. TTF and OTF say so inside; for WOFF files the file name has to do.
  function describe(bytes, filename) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const magic = String.fromCharCode(...bytes.subarray(0, 4));
    if (bytes.length < 100 || !(/^(wOFF|wOF2|OTTO|true)$/.test(magic) || v.getUint32(0) === 0x00010000)) throw new Error('That isn’t a font file. Use TTF, OTF, WOFF or WOFF2.');
    let stem = filename.replace(/\.[^.]+$/, '').replace(/\[.*?\]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
    const out = { family: '', weight: '400', style: /italic|oblique/i.test(stem) ? 'italic' : 'normal' };
    for (const [re, w] of WEIGHTS) if (new RegExp(`\\b(?:${re})\\b`, 'i').test(stem)) { out.weight = String(w); break; }
    if (/\b(variable|vf)\b|\[.*wght/i.test(filename.replace(/_/g, ' '))) out.weight = '100 900';
    for (const [re] of WEIGHTS) stem = stem.replace(new RegExp(`\\b(?:${re})\\b`, 'ig'), ' ');
    out.family = stem.replace(/\b(italic|oblique|variable|vf|font|webfont)\b/ig, ' ');
    if (!/^wOF/.test(magic)) {
      try {
        const table = {};
        for (let i = 0, n = v.getUint16(4); i < n; i++) table[String.fromCharCode(...bytes.subarray(12 + i * 16, 16 + i * 16))] = v.getUint32(20 + i * 16);
        const os = table['OS/2'], names = table.name, fvar = table.fvar;
        if (os) { out.weight = String(Math.max(1, Math.min(1000, v.getUint16(os + 4)))); out.style = v.getUint16(os + 62) & 1 ? 'italic' : 'normal'; }
        if (fvar) for (let i = 0, at = fvar + v.getUint16(fvar + 4), n = v.getUint16(fvar + 8), size = v.getUint16(fvar + 10); i < n; i++) if (v.getUint32(at + i * size) === 0x77676874) out.weight = `${Math.round(v.getInt32(at + i * size + 4) / 65536)} ${Math.round(v.getInt32(at + i * size + 12) / 65536)}`;
        if (names) {
          const text = names + v.getUint16(names + 4), found = {};
          for (let i = 0, n = v.getUint16(names + 2); i < n; i++) {
            const at = names + 6 + i * 12, id = v.getUint16(at + 6);
            if (v.getUint16(at) !== 3 || (id !== 1 && id !== 16) || (found[id] && v.getUint16(at + 4) !== 0x409)) continue;
            const from = text + v.getUint16(at + 10);
            found[id] = new TextDecoder('utf-16be').decode(bytes.subarray(from, from + v.getUint16(at + 8)));
          }
          out.family = found[16] || found[1] || out.family;
        }
      } catch { /* a damaged table; the file name will do */ }
    }
    out.family = out.family.replace(/[^\p{L}\p{M}\p{N} .&'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'My font';
    return out;
  }

  async function add(data, filename) {
    if (data.length > 28e6) throw new Error('That font is over 20 MB. Pick a smaller one.');
    const { family, weight, style } = describe(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), String(filename));
    const all = await read('myFonts', []);
    const f = all.find((x) => x.n === family) || all[all.push({ n: family, files: [] }) - 1];
    const old = f.files.filter((x) => x.weight === weight && x.style === style);
    const id = RG.id();
    f.files = [...f.files.filter((x) => !old.includes(x)), { id, weight, style, name: String(filename).slice(0, 200) }];
    await chrome.storage.local.set({ ['ff:' + id]: data, myFonts: all });
    await chrome.storage.local.remove(old.map((x) => 'ff:' + x.id));
    return { family };
  }

  async function remove(family) {
    const all = await read('myFonts', []);
    await chrome.storage.local.set({ myFonts: all.filter((f) => f.n !== family) });
    await chrome.storage.local.remove(all.filter((f) => f.n === family).flatMap((f) => f.files.map((x) => 'ff:' + x.id)));
  }

  return { list, faces, file, add, remove, mine: () => read('myFonts', []) };
})();
