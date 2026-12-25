// Google Fonts access for the service worker. Everything is cached, so a page visit
// never contacts Google again once its fonts are saved.
const Fonts = (() => {
  const WEEK = 7 * 864e5;

  async function cached(url) {
    const box = await caches.open('fonts');
    const hit = await box.match(url);
    if (hit) return hit;
    let res;
    try { res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw new Error('Couldn’t reach Google Fonts. Check your connection.'); }
    if (!res.ok) throw new Error('Google Fonts doesn’t have that font right now.');
    await box.put(url, res.clone());
    return res;
  }

  // [{ n: name, c: category, s: scripts, w: weights, i: has italics, v: [min, max] when variable }], most popular first.
  async function list() {
    const { fontIndex } = await chrome.storage.local.get('fontIndex');
    if (fontIndex && Date.now() - fontIndex.at < WEEK) return fontIndex.list;
    try {
      const res = await fetch('https://fonts.google.com/metadata/fonts', { credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!res.ok) throw new Error();
      const text = await res.text();
      const fonts = JSON.parse(text.slice(text.indexOf('{'))).familyMetadataList
        .sort((a, b) => a.popularity - b.popularity)
        .map((f) => {
          const axis = f.axes.find((a) => a.tag === 'wght');
          const names = Object.keys(f.fonts);
          return {
            n: f.family, c: f.category, s: f.subsets.filter((x) => x !== 'menu'),
            w: [...new Set(names.map((x) => parseInt(x, 10)))].sort((a, b) => a - b), i: names.some((x) => x.endsWith('i')),
            ...(axis && { v: [axis.min, axis.max] }),
          };
        });
      await chrome.storage.local.set({ fontIndex: { at: Date.now(), list: fonts } });
      return fonts;
    } catch {
      if (fontIndex) return fontIndex.list;
      throw new Error('Couldn’t load the Google Fonts list. Check your connection.');
    }
  }

  function cssUrl(f) {
    const weights = f.v ? [f.v.join('..')] : f.w.length > 4 ? [300, 400, 500, 600, 700].filter((w) => f.w.includes(w)) : f.w;
    const axis = f.i ? `ital,wght@${[0, 1].flatMap((i) => weights.map((w) => `${i},${w}`)).join(';')}` : `wght@${weights.join(';')}`;
    return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f.n).replaceAll('%20', '+')}:${axis}`;
  }

  async function faces(family) {
    const f = (await list()).find((x) => x.n === family);
    if (!f) throw new Error(`Google Fonts doesn’t have “${family}”.`);
    const css = await (await cached(cssUrl(f))).text();
    const pick = (block, prop) => block.match(new RegExp(`${prop}:\\s*([^;]+);`))?.[1].trim();
    const out = [...css.matchAll(/@font-face\s*{([^}]+)}/g)].map(([, b]) => ({
      url: b.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1],
      style: pick(b, 'font-style') || 'normal', weight: pick(b, 'font-weight') || '400', range: pick(b, 'unicode-range') || '',
    })).filter((x) => x.url);
    // Stretch single weights so they cover every weight the page may ask for. Without this the
    // page's own version of an in-between weight would still show. No bold? Leave bold to Chrome.
    for (const style of ['normal', 'italic']) {
      const have = [...new Set(out.filter((x) => x.style === style && !x.weight.includes(' ')).map((x) => +x.weight))].sort((a, b) => a - b);
      have.forEach((w, i) => {
        const lo = i ? Math.floor((have[i - 1] + w) / 2) + 1 : 1;
        const hi = i < have.length - 1 ? Math.floor((w + have[i + 1]) / 2) : w < 600 ? 599 : 1000;
        for (const x of out) if (x.style === style && x.weight === String(w)) x.weight = `${lo} ${hi}`;
      });
    }
    return out;
  }

  async function file(url) {
    if (!/^https:\/\/fonts\.gstatic\.com\//.test(url)) throw new Error('Not a Google font file.');
    const bytes = new Uint8Array(await (await cached(url)).arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { data: btoa(bin) };
  }

  return { list, faces, file };
})();
