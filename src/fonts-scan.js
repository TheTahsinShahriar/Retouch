// Works out which fonts a page really shows, and how well another font can stand in for one.
(() => {
  if (globalThis.RGFonts) return;

  // Writing systems, with the names Google Fonts uses for them.
  const SCRIPTS = [
    ['Latin', /\p{Script=Latin}/u, ['latin']],
    ['Vietnamese', /[\u1EA0-\u1EF9]/, ['vietnamese']],
    ['Bangla', /\p{Script=Bengali}/u, ['bengali']],
    ['Devanagari', /\p{Script=Devanagari}/u, ['devanagari']],
    ['Arabic', /\p{Script=Arabic}/u, ['arabic']],
    ['Cyrillic', /\p{Script=Cyrillic}/u, ['cyrillic']],
    ['Greek', /\p{Script=Greek}/u, ['greek']],
    ['Hebrew', /\p{Script=Hebrew}/u, ['hebrew']],
    ['Thai', /\p{Script=Thai}/u, ['thai']],
    ['Tamil', /\p{Script=Tamil}/u, ['tamil']],
    ['Telugu', /\p{Script=Telugu}/u, ['telugu']],
    ['Gujarati', /\p{Script=Gujarati}/u, ['gujarati']],
    ['Punjabi', /\p{Script=Gurmukhi}/u, ['gurmukhi']],
    ['Kannada', /\p{Script=Kannada}/u, ['kannada']],
    ['Malayalam', /\p{Script=Malayalam}/u, ['malayalam']],
    ['Odia', /\p{Script=Oriya}/u, ['oriya']],
    ['Sinhala', /\p{Script=Sinhala}/u, ['sinhala']],
    ['Khmer', /\p{Script=Khmer}/u, ['khmer']],
    ['Lao', /\p{Script=Lao}/u, ['lao']],
    ['Burmese', /\p{Script=Myanmar}/u, ['myanmar']],
    ['Georgian', /\p{Script=Georgian}/u, ['georgian']],
    ['Armenian', /\p{Script=Armenian}/u, ['armenian']],
    ['Ethiopic', /\p{Script=Ethiopic}/u, ['ethiopic']],
    ['Japanese', /[\p{Script=Hiragana}\p{Script=Katakana}]/u, ['japanese']],
    ['Korean', /\p{Script=Hangul}/u, ['korean']],
    ['Chinese characters', /\p{Script=Han}/u, ['chinese-simplified', 'chinese-traditional', 'chinese-hongkong', 'japanese']],
  ];
  const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|math|emoji|ui-.*)$/i;
  const ICONS = /icon|symbol|awesome|glyph/i;

  const parse = (stack) => (stack.match(/"[^"]*"|'[^']*'|[^,]+/g) || []).map((s) => ({ name: s.trim().replace(/^["']|["']$/g, ''), quoted: /^\s*["']/.test(s) }));

  const pen = document.createElement('canvas').getContext('2d');
  const width = (font, text = 'mmmwwwiiillWQ@#0159') => { pen.font = font; return pen.measureText(text).width; };
  const seen = new Map();
  function available(name) {
    if ([...document.fonts].some((f) => f.status === 'loaded' && f.family.replace(/^["']|["']$/g, '') === name)) return true;
    if (!seen.has(name)) seen.set(name, ['monospace', 'serif', 'sans-serif'].some((g) => width(`72px "${name}", ${g}`) !== width(`72px ${g}`)));
    return seen.get(name);
  }

  // Chrome shows the first font in the list that exists, which is often not the first one named.
  function shown(stack) {
    for (const f of parse(stack)) {
      if (!f.quoted && GENERIC.test(f.name)) return { name: f.name, generic: true };
      if (available(f.name)) return { name: f.name, generic: false };
    }
    return { name: 'Browser default', generic: true };
  }

  function scan() {
    const fonts = new Map();
    const total = { name: '*', generic: false, count: 0, weights: new Set(), italic: false, chars: new Set() };
    const stacks = new Map();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let i = 0; i < 20000 && walk.nextNode(); i++) {
      const text = walk.currentNode.data.trim(), el = walk.currentNode.parentElement;
      if (!text || !el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/i.test(el.nodeName) || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      if (!stacks.has(cs.fontFamily)) stacks.set(cs.fontFamily, shown(cs.fontFamily));
      const f = stacks.get(cs.fontFamily);
      if (ICONS.test(f.name) || /^\p{Co}+$/u.test(text)) continue;
      if (!fonts.has(f.name)) fonts.set(f.name, { ...f, count: 0, weights: new Set(), italic: false, chars: new Set() });
      for (const x of [fonts.get(f.name), total]) {
        x.count += text.length;
        x.weights.add(Number(cs.fontWeight) || 400);
        if (cs.fontStyle !== 'normal') x.italic = true;
        for (const c of text) if (x.chars.size < 6000) x.chars.add(c);
      }
    }
    for (const f of [total, ...fonts.values()]) {
      const text = [...f.chars].join('');
      f.scripts = SCRIPTS.filter(([, re]) => re.test(text)).map(([name]) => name);
      f.share = total.count ? f.count / total.count : 0;
    }
    return [total, ...[...fonts.values()].sort((a, b) => b.count - a.count)];
  }

  // font is an entry from the font list. s is empty when nobody says which alphabets it has.
  function check(info, font) {
    const missing = !font.s ? [] : info.scripts.filter((s) => !SCRIPTS.find(([n]) => n === s)[2].some((x) => font.s.includes(x)));
    const top = font.v ? font.v[1] : Math.max(...font.w);
    const notes = [];
    if ([...info.weights].some((w) => w >= 600) && top < 600) notes.push('No bold, so Chrome will thicken it');
    if (info.italic && !font.i) notes.push('No italics, so Chrome will slant it');
    return { missing, notes, ok: !missing.length, sure: !!font.s };
  }

  // A letter the font lacks comes from the next font in the list, so it looks just like that one.
  const spot = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }).getContext('2d', { willReadFrequently: true });
  function paint(font, c) {
    spot.clearRect(0, 0, 48, 48);
    spot.font = font;
    spot.fillText(c, 4, 34);
    return spot.getImageData(0, 0, 48, 48).data.join();
  }
  const lacks = (family, c) => ['serif', 'monospace'].every((g) => width(`30px "${family}", ${g}`, c) === width(`30px ${g}`, c))
    && paint(`30px "${family}", serif`, c) === paint('30px serif', c);

  // Letters of the page that the font can't show, once its files are loaded.
  function missingLetters(info, faces, inRange, family) {
    const letters = [...info.chars].filter((c) => /[\p{L}\p{N}]/u.test(c));
    if (faces.some((f) => !f.range)) return letters.slice(0, 500).filter((c) => lacks(family, c));
    return letters.filter((c) => !faces.some((f) => inRange(f.range, [c.codePointAt(0)])));
  }

  globalThis.RGFonts = { scan, check, missingLetters, width };
})();
