// Changes a site's colours, corners, text size and shadows, and turns dark designs pure black.
// It edits the values inside the page's own style rules, so the cascade, hover states and media
// queries keep working. Every original value is kept and can be put back.
(() => {
  if (globalThis.RGRecolor) return;

  // ---- Colours ----
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const NOT_COLOURS = /^(currentcolor|transparent|inherit|initial|unset|revert|revert-layer|none|auto|canvas|canvastext|linktext|visitedtext|activetext|buttonface|buttontext|buttonborder|field|fieldtext|highlight|highlighttext|selecteditem|selecteditemtext|mark|marktext|graytext|accentcolor|accentcolortext)$/i;
  const parsed = new Map();
  // Any CSS colour as [r, g, b, a], or null when it isn't a plain colour.
  function rgba(c) {
    if (parsed.has(c)) return parsed.get(c);
    let out = null;
    if (!NOT_COLOURS.test(c) && !c.includes('var(') && CSS.supports('color', c)) {
      pen.fillStyle = '#000';
      pen.fillStyle = c;
      const s = String(pen.fillStyle);
      const m = s.match(/^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/);
      if (/^#[\da-f]{6}$/.test(s)) out = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(1);
      else if (m) out = m.slice(1).map(Number);
      else {
        pen.clearRect(0, 0, 1, 1);
        pen.fillRect(0, 0, 1, 1);
        const d = pen.getImageData(0, 0, 1, 1).data;
        out = [d[0], d[1], d[2], Math.round(d[3] / 2.55) / 100];
      }
    }
    if (parsed.size > 5000) parsed.clear();
    parsed.set(c, out);
    return out;
  }
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const hex = (c) => '#' + c.slice(0, 3).map((n) => clamp(n).toString(16).padStart(2, '0')).join('');
  const write = (c, a) => (a < 1 ? `rgba(${c.slice(0, 3).map(clamp).join(', ')}, ${a})` : hex(c));
  const light = (c) => (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255;

  // ---- What to change ----
  let theme = null, black = false; // the wish
  // What pure black found: is the page dark, and what it took to get there.
  let isDark = false, forced = false, flag = null;
  let page = [255, 255, 255]; // the page's main background
  let colours = new Map();

  // A dark grey surface, as opposed to a real colour such as a red button.
  const surface = (c) => { const top = Math.max(c[0], c[1], c[2]); return top < 120 && top - Math.min(c[0], c[1], c[2]) < 50; };

  // The new colour, or null to leave it. Roles: bg, text, line, icon.
  function shade(c, role) {
    const to = role === 'icon' ? colours.get('text' + hex(c)) || colours.get('bg' + hex(c)) : colours.get(role + hex(c));
    if (to) return to;
    // The page becomes black and everything lying on it keeps its distance, so cards, menus and
    // hover colours still stand out.
    if (!black || !isDark || role !== 'bg' || !surface(c)) return null;
    const top = Math.max(c[0], c[1], c[2]), left = Math.max(0, top - Math.max(...page));
    return top ? c.slice(0, 3).map((n) => Math.round(n * left / top)) : null;
  }

  const TOKENS = /url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'|#[\da-f]{3,8}\b|(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?:[^()]|\([^()]*\))*\)|(?<![\w-])[a-z]+(?![\w(-])/gi;
  function recolour(value, role) {
    return value.replace(TOKENS, (t) => {
      if (/^(url|["'])/i.test(t)) return t;
      const c = rgba(t);
      const to = c && c[3] > 0 && shade(c, role);
      return to ? write(to, c[3]) : t;
    });
  }

  // Many sites keep bare numbers in a variable: "--bg: 255 255 255" or "--bg: 210 40% 98%".
  const RGB3 = /^\s*(\d{1,3})\s*([,\s])\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*$/;
  const HSL3 = /^\s*([\d.]+)(?:deg)?\s*([,\s])\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*$/;
  function recolourVar(value, role) {
    let m = value.match(RGB3);
    if (m) {
      const to = shade([+m[1], +m[3], +m[4], 1], role);
      return to ? to.map(clamp).join(m[2] === ',' ? ', ' : ' ') : value;
    }
    m = value.match(HSL3);
    if (m) {
      const c = rgba(`hsl(${m[1]} ${m[3]}% ${m[4]}%)`), to = c && shade(c, role);
      return to ? hsl(to).join(m[2] === ',' ? ', ' : ' ') : value;
    }
    return recolour(value, role);
  }
  function hsl(c) {
    const [r, g, b] = c.map((n) => clamp(n) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
    const hue = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const f = (n) => Math.round(n * 10) / 10;
    return [f(hue * 60), f(d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0) + '%', f(l * 100) + '%'];
  }

  // ---- Reading the page's style rules ----
  const ROLES = [
    [/^--/, 'var'], [/^(background|background-color|background-image|accent-color)$/, 'bg'], [/^(fill|stroke|stop-color)$/, 'icon'],
    [/^(color|caret-color|text-decoration|text-decoration-color|-webkit-text-fill-color)$/, 'text'],
    [/^(border|outline|column-rule)(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?$/, 'line'],
    [/radius$/, 'radius'], [/^(font-size|line-height)$/, 'size'], [/^box-shadow$/, 'shadow'],
  ];
  const roleOf = (() => { const known = new Map(); return (p) => { if (!known.has(p)) known.set(p, ROLES.find(([re]) => re.test(p))?.[1]); return known.get(p); }; })();
  // With var() in a shorthand, only the shorthand itself has a readable value.
  const SHORT = ['background', 'border', 'border-color', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-block', 'border-inline', 'border-block-color', 'border-inline-color', 'outline', 'border-radius', 'text-decoration', 'column-rule'];

  function readStyle(style, sel = '') {
    const out = [];
    let hidden = false;
    const add = (prop, value) => { const role = roleOf(prop); if (role) out.push({ style, sel, prop, role, from: value, now: value, pri: style.getPropertyPriority(prop) }); };
    for (let i = 0; i < style.length; i++) {
      const v = style.getPropertyValue(style[i]);
      if (v) { if (!style[i].startsWith('--rt-')) add(style[i], v); } else hidden = true;
    }
    if (hidden) for (const p of SHORT) { const v = style.getPropertyValue(p); if (v.includes('var(')) add(p, v); }
    return out;
  }

  const sheets = new Map(); // sheet -> { size, decls, media }
  const inline = new Map(); // element -> decls
  const copies = new Map(); // link -> our readable copy of a stylesheet from another address
  const asked = new WeakSet();

  // How sites usually switch themselves: a class or attribute at the top of the page.
  const FLAG = /(?:^|[\s,(])(html|:root|body|:host)?(?:\.((?:theme-|is-|[\w-]*(?:theme|mode|scheme|skin)[\w-]*-)?(?:dark|night)(?:-?(?:mode|theme))?)|\[(dark)\]|\[((?:data-)?(?:bs-|color-|site-)?(?:theme|mode|color-mode|color-scheme|color-theme))[~|^$*]?=["']?([\w-]*(?:dark|night)[\w-]*)["']?\s*i?\])(?=$|[\s,):[.])/gi;
  function readFlags(sel, into) {
    if (!/dark|night/i.test(sel)) return;
    for (const m of sel.matchAll(FLAG)) {
      const f = { on: /^body$/i.test(m[1] || '') ? 'body' : 'html', attr: m[2] ? 'class' : m[3] || m[4], value: m[2] || m[5] || '' };
      const id = JSON.stringify(f);
      into.set(id, (into.get(id) || 0) + 1);
    }
  }

  // The switches found, the most used one first.
  function switches() {
    const all = new Map();
    for (const s of sheets.values()) for (const [id, n] of s.flags) all.set(id, (all.get(id) || 0) + n);
    return [...all].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id]) => id);
  }

  function readRules(rules, into) {
    for (const r of rules) {
      if (r.style) into.decls.push(...readStyle(r.style, r.selectorText));
      if (r.selectorText) readFlags(r.selectorText, into.flags);
      if (r.media && /prefers-color-scheme/.test(r.media.mediaText)) into.media.push({ list: r.media, from: r.media.mediaText });
      try { if (r.cssRules?.length) readRules(r.cssRules, into); if (r.styleSheet) readSheet(r.styleSheet); } catch { /* an import we may not read */ }
    }
  }

  function readSheet(sheet) {
    const node = sheet.ownerNode;
    if (/^retouch-/.test(node?.id || '')) return false;
    let rules;
    try { rules = sheet.cssRules; } catch { borrow(node); return false; }
    const old = sheets.get(sheet);
    if (old && old.size === rules.length) return false;
    if (old) undoDecls(old.decls); // read the real values again, not ours
    if (old) undoMedia(old.media);
    const entry = { size: rules.length, decls: [], media: [], flags: new Map() };
    if (sheet.media && /prefers-color-scheme/.test(sheet.media.mediaText)) entry.media.push({ list: sheet.media, from: sheet.media.mediaText });
    sheets.set(sheet, entry);
    readRules(rules, entry);
    return true;
  }

  // A stylesheet from another address can't be read, so swap in a copy that can.
  function borrow(link) {
    if (!link || link.localName !== 'link' || asked.has(link) || !/^https?:/.test(link.href)) return;
    asked.add(link);
    const href = link.href;
    RG.send({ op: 'cssFile', url: href }).then(({ code }) => {
      if (!busy() || !link.isConnected || link.href !== href || !link.sheet) return;
      const style = document.createElement('style');
      style.dataset.retouchCopy = '';
      if (link.media) style.media = link.media;
      style.textContent = code
        .replace(/url\(\s*(["']?)(?!data:|blob:|#)([^"')]+)\1\s*\)/gi, (m, q, u) => { try { return `url("${new URL(u, href).href}")`; } catch { return m; } })
        .replace(/@import\s+(["'])([^"']+)\1/gi, (m, q, u) => { try { return `@import "${new URL(u, href).href}"`; } catch { return m; } });
      link.after(style);
      link.sheet.disabled = true;
      copies.set(link, style);
      // The dark design may well be in here.
      if (black && !isDark) recheck(); else refresh();
    }).catch(() => {});
  }

  const roots = new Set([document]);
  function findRoots(node) {
    // Components keep their styles in their own shadow tree.
    for (const el of node.querySelectorAll?.('*') || []) if (el.shadowRoot && !roots.has(el.shadowRoot)) { roots.add(el.shadowRoot); watcher.observe(el.shadowRoot, WATCH); findRoots(el.shadowRoot); }
  }

  function readInline(el) {
    if (!el.style || el.localName === 'retouch-ui') return;
    const old = inline.get(el);
    const next = readStyle(el.style);
    // A value that is still ours stands for the one it replaced.
    for (const d of next) { const was = old?.find((x) => x.prop === d.prop && x.now === d.now); if (was) d.from = was.from; }
    if (next.length) inline.set(el, next); else inline.delete(el);
  }

  function readAll() {
    for (const root of roots) {
      if (root !== document && !root.host?.isConnected) { roots.delete(root); continue; }
      let list = [];
      try { list = [...root.styleSheets, ...root.adoptedStyleSheets]; } catch { list = [...root.styleSheets]; }
      list.forEach(readSheet);
    }
    for (const s of sheets.keys()) if (s.ownerNode ? !s.ownerNode.isConnected : !s.parentStyleSheet && !s.ownerRule && ![...roots].some((r) => { try { return r.adoptedStyleSheets.includes(s); } catch { return true; } })) sheets.delete(s);
    for (const [link, style] of copies) if (!link.isConnected) { style.remove(); copies.delete(link); }
    for (const el of inline.keys()) if (!el.isConnected) inline.delete(el);
  }

  // ---- Writing them ----
  const put = (d, value) => { if (d.now === value) return; d.style.setProperty(d.prop, value, d.pri); d.now = d.style.getPropertyValue(d.prop) || value; };
  function undoDecls(decls) {
    for (const d of decls) {
      if (d.now !== d.from) { d.style.setProperty(d.prop, d.from, d.pri); d.now = d.from; }
      if (d.extra) { for (const r of KINDS) d.style.removeProperty(`--rt-${r}${d.prop}`); d.extra = false; }
    }
  }
  const undoMedia = (list) => { for (const m of list) if (m.list.mediaText !== m.from) m.list.mediaText = m.from; };
  const everyDecl = () => [...[...sheets.values()].flatMap((s) => s.decls), ...[...inline.values()].flat()];
  const KINDS = ['bg', 'text', 'line', 'icon'];
  const VARS = /var\(\s*(--[^\s,)]+)/g;

  const parts = (v) => { const out = ['']; let depth = 0; for (const c of v) { if (c === '(') depth++; if (c === ')') depth--; if (c === ' ' && !depth) out.push(''); else out[out.length - 1] += c; } return out; };
  const scaled = (v, k) => `calc(${/^calc\(/.test(v) ? v.slice(4) : `(${v})`} * ${k})`;
  function rounder(v, k) {
    return parts(v).map((t) => {
      const n = parseFloat(t);
      if (!/^[\d.]+(px|r?em|%)$|^(var|calc|clamp|min|max)\(/.test(t)) return t;
      // Pills and round photos are meant to be round.
      if (n && (/%$/.test(t) ? n >= 50 : /px$/.test(t) ? n >= 100 : n >= 30)) return t;
      return scaled(t, k);
    }).join(' ');
  }

  function apply() {
    const all = everyDecl();
    const radius = theme?.radius ?? 1, size = theme?.size ?? 1;
    const tint = colours.size || (black && isDark);
    // Variables that lead to a changed colour. Each gets a twin per use, because the same white can be
    // a background in one place and text in another.
    const vars = new Set();
    if (tint) {
      const defs = all.filter((d) => d.role === 'var');
      for (const d of defs) if (KINDS.some((r) => recolourVar(d.from, r) !== d.from)) vars.add(d.prop);
      for (let grew = true; grew;) {
        grew = false;
        for (const d of defs) if (!vars.has(d.prop) && [...d.from.matchAll(VARS)].some((m) => vars.has(m[1]))) { vars.add(d.prop); grew = true; }
      }
    }
    const link = (v, role) => v.replace(VARS, (m, name) => (vars.has(name) ? `var(--rt-${role}${name}` : m));
    for (const d of all) {
      if (d.role === 'var') {
        const on = vars.has(d.prop);
        if (on) for (const r of KINDS) d.style.setProperty(`--rt-${r}${d.prop}`, link(recolourVar(d.from, r), r), d.pri);
        else if (d.extra) for (const r of KINDS) d.style.removeProperty(`--rt-${r}${d.prop}`);
        d.extra = on;
      } else if (d.role === 'radius') put(d, radius === 1 ? d.from : rounder(d.from, radius));
      else if (d.role === 'size') {
        const root = /(^|,)\s*(html|:root)\s*(,|$)/.test(d.sel);
        const fits = d.prop === 'font-size' ? /^([\d.]+(px|rem|pt)$|(var|calc|clamp|min|max)\()/ : /^[\d.]+(px|rem|pt)$/;
        put(d, size === 1 || root || !fits.test(d.from) || parseFloat(d.from) === 0 ? d.from : scaled(d.from, size));
      } else if (d.role === 'shadow') put(d, theme?.flat && !/:focus/.test(d.sel) ? 'none' : d.from);
      else put(d, tint ? link(recolour(d.from, d.role), d.role) : d.from);
    }
    askForDark();
    own('theme', baseCss(tint, size));
  }

  // Makes the page's own "prefers dark" rules count, whatever the system says.
  function askForDark() {
    for (const s of sheets.values()) {
      for (const m of s.media) {
        const want = forced ? m.from.replace(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, '(min-width: 0px)').replace(/\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi, '(max-width: 0px)') : m.from;
        if (m.list.mediaText !== want) m.list.mediaText = want;
      }
    }
  }

  // Things no style rule mentions: the browser's default colours, and colours in SVG attributes.
  function baseCss(tint, size) {
    const css = [];
    if (tint) {
      const text = plain.dark ? [255, 255, 255] : [0, 0, 0];
      const bg = plain.bg && shade(page, 'bg'), ink = shade(text, 'text'), a = shade(plain.dark ? [158, 158, 255] : [0, 0, 238], 'text');
      if (bg) css.push(`:where(html){background-color:${hex(bg)}}`);
      if (ink) css.push(`:where(html){color:${hex(ink)}}`);
      if (a) css.push(`:where(a:any-link){color:${hex(a)}}`);
      const done = new Set();
      for (const root of roots) for (const el of root.querySelectorAll('[fill],[stroke]')) for (const at of ['fill', 'stroke']) {
        const v = el.getAttribute(at), c = v && !done.has(at + v) && done.add(at + v) && rgba(v), to = c && shade(c, 'icon');
        if (to) css.push(`:where([${at}="${CSS.escape(v)}"]){${at}:${write(to, c[3])}}`);
      }
      if (black && isDark && plain.bg) css.push('html{background-color:#000!important}');
      if (black && isDark) css.push('[data-retouch-black]{background-color:#000!important}[data-retouch-ink=dark],[data-retouch-ink=dark] *{color:#0f0f0f!important}[data-retouch-ink=light],[data-retouch-ink=light] *{color:#f1f1f1!important}');
    }
    // Just enough contrast to turn the page's grey black.
    if (black && isDark && Math.max(...page) > 2 && Math.max(...page) < 60) css.push(`[data-retouch-glow]{filter:contrast(${(1 / (1 - Math.max(...page) / 127.5)).toFixed(3)})!important}`);
    if (size !== 1) css.push(`:where(body){font-size:${size}rem}`);
    if (forced) css.push('html{color-scheme:dark!important}');
    return css.join('\n');
  }

  const mine = {};
  function own(name, css) {
    let el = mine[name];
    if (!css) { el?.remove(); delete mine[name]; return; }
    if (!el) {
      document.getElementById('retouch-' + name)?.remove();
      el = mine[name] = Object.assign(document.createElement('style'), { id: 'retouch-' + name });
    }
    if (el.textContent !== css) el.textContent = css;
    if (!el.isConnected) document.documentElement?.append(el);
  }

  // ---- Finding the site's dark design ----
  let plain = { bg: true, dark: false }; // whether the page leaves its background to the browser
  const SPOTS_X = [0.04, 0.3, 0.5, 0.7, 0.96], SPOTS_Y = [0.1, 0.35, 0.6, 0.9];
  let ground = new Set(); // the elements that paint the page's main background
  function measure() {
    const root = document.documentElement;
    const scheme = getComputedStyle(root).colorScheme;
    const canvas = /dark/.test(scheme) && (!/light/.test(scheme) || forced || matchMedia('(prefers-color-scheme: dark)').matches) ? [18, 18, 18] : [255, 255, 255];
    const solid = (el) => { const c = rgba(getComputedStyle(el).backgroundColor); return c && c[3] > 0.5 ? c : null; };
    const base = (document.body && solid(document.body)) || solid(root);
    plain = { bg: !base, dark: canvas[0] < 99 };
    const seen = new Map(), painters = new Map();
    for (const x of SPOTS_X) for (const y of SPOTS_Y) {
      let el = document.elementFromPoint(innerWidth * x, innerHeight * y), c = null, by = null;
      for (; el && !c; el = el.parentElement) if (el.localName !== 'retouch-ui' && !el.matches('img,video,canvas,iframe')) c = solid(by = el);
      c = hex(c || base || canvas);
      if (by) painters.set(by, c);
      seen.set(c, (seen.get(c) || 0) + 1);
    }
    const list = [...seen].map(([c, n]) => [rgba(c), n]).sort((a, b) => b[1] - a[1]);
    page = (list[0]?.[0] || base || canvas).slice(0, 3);
    ground = new Set([...painters].filter(([, c]) => c === hex(page)).map(([el]) => el));
    return list.reduce((n, [c, k]) => n + (light(c) < 0.4 ? k : 0), 0) >= 11;
  }

  // Sets a site's own dark switch, or puts back what was there.
  let tried = '';
  let flagged = null; // { el, attr, was, now }
  function raise(f) {
    if (flagged) {
      const { el, attr, was, now } = flagged;
      if (el.getAttribute(attr) === now) { if (was === null) el.removeAttribute(attr); else el.setAttribute(attr, was); }
      flagged = null;
    }
    const el = f && (f.on === 'body' ? document.body : document.documentElement);
    if (!el) return;
    const was = el.getAttribute(f.attr);
    const opposite = f.value.replace(/dark|night/i, '(light|day|white)');
    const isLight = new RegExp(`^(${opposite}|(theme-|is-)?(light|day)(-?(mode|theme))?)$`, 'i');
    const now = f.attr !== 'class' ? f.value : [...(was || '').split(/\s+/).filter((c) => c && !isLight.test(c)), f.value].join(' ');
    el.setAttribute(f.attr, now);
    flagged = { el, attr: f.attr, was, now };
  }

  // Looks at the site with nothing of ours on it, all before the next frame is drawn.
  function decide() {
    if (!document.body) return;
    const before = JSON.stringify([isDark, forced, flag]);
    putBack();
    own('still', '*,*::before,*::after{transition:none!important}');
    isDark = forced = false;
    flag = null;
    isDark = measure();
    if (black && !isDark) {
      // 1. A dark design that waits for the system to ask for it.
      const waits = [...sheets.values()].some((x) => x.media.length) || /dark/.test(getComputedStyle(document.documentElement).colorScheme);
      if (waits) {
        forced = true;
        askForDark();
        own('theme', 'html{color-scheme:dark!important}');
        isDark = measure();
        if (!isDark) { forced = false; askForDark(); own('theme', ''); }
      }
      // 2. A dark design behind the site's own switch.
      if (!isDark) {
        tried = switches().join();
        for (const f of switches().map((x) => JSON.parse(x))) {
          raise(f);
          if (measure()) { isDark = true; flag = f; break; }
        }
        if (!isDark) { raise(null); measure(); }
      }
    }
    own('still', '');
    if (black && before !== JSON.stringify([isDark, forced, flag])) RG.send({ op: 'darkFound', key: RG.siteKey(location.href), found: isDark ? { forced, flag, page } : null }).catch(() => {});
  }

  // Some greys can't be traced to a rule. Large areas that are still grey are blacked out one by one.
  // Pages that never stop changing still get their turn, but not too often.
  let swept = 0;
  function planSweep(wait) {
    if (wait < 100) { clearTimeout(sweeping); sweeping = 0; }
    sweeping ||= setTimeout(() => { sweeping = 0; swept = performance.now(); sweep(); }, wait < 100 ? wait : Math.max(wait, swept + 2000 - performance.now()));
  }

  function sweep() {
    for (const el of document.querySelectorAll('[data-retouch-black],[data-retouch-ink],[data-retouch-glow]')) { delete el.dataset.retouchBlack; delete el.dataset.retouchInk; delete el.dataset.retouchGlow; }
    if (!black || !isDark) return;
    own('still', '*,*::before,*::after{transition:none!important}');
    const same = (c) => c && c[3] > 0.5 && c.slice(0, 3).every((n, i) => Math.abs(n - page[i]) <= 3);
    if (Math.max(...page) > 2) {
      for (const x of SPOTS_X) for (const y of SPOTS_Y) {
        for (let el = document.elementFromPoint(innerWidth * x, innerHeight * y); el; el = el.parentElement) if (el.localName !== 'retouch-ui' && same(rgba(getComputedStyle(el).backgroundColor))) el.dataset.retouchBlack = '';
      }
    }
    for (const el of ground) {
      const c = rgba(getComputedStyle(el).backgroundColor);
      if (c && c[3] > 0.5 && surface(c) && Math.max(c[0], c[1], c[2]) > 2) el.dataset.retouchBlack = '';
    }
    // Backdrops drawn on a canvas, like YouTube's glow around the video, have the page's grey painted in.
    for (const el of document.querySelectorAll('canvas')) {
      const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (b.width * b.height > innerWidth * innerHeight * 0.4 && cs.pointerEvents === 'none' && cs.filter === 'none') el.dataset.retouchGlow = '';
    }
    // A design that was switched on from outside can leave a button with its label in its own colour.
    for (const el of [...document.querySelectorAll('button,a,[role="button"],input[type="submit"]')].slice(0, 1200)) {
      if (el.dataset.retouchInk) continue;
      const cs = getComputedStyle(el), bg = rgba(cs.backgroundColor), ink = rgba(cs.color);
      if (bg && ink && bg[3] > 0.8 && ink[3] > 0.5 && Math.abs(light(bg) - light(ink)) < 0.08 && [0, 1, 2].every((i) => Math.abs(bg[i] - ink[i]) < 40) && el.textContent.trim()) el.dataset.retouchInk = light(bg) > 0.5 ? 'dark' : 'light';
    }
    own('still', '');
  }

  function putBack() {
    for (const el of document.querySelectorAll('[data-retouch-ink]')) delete el.dataset.retouchInk;
    undoDecls(everyDecl());
    for (const s of sheets.values()) undoMedia(s.media);
    raise(null);
    own('theme', '');
  }

  // ---- Keeping up with the page ----
  const WATCH = { subtree: true, childList: true, characterData: true, attributeFilter: ['style'] };
  const busy = () => !!(theme || black);
  let sweeping = 0, timer = 0, dirty = new Set(), started = false, again = 0;
  const watcher = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') dirty.add(m.target);
      for (const n of m.addedNodes) if (n.nodeType === 1 && !/^retouch-/.test(n.id)) dirty.add(n);
    }
    // New stylesheets should count before they are seen; everything else can wait a moment.
    if (list.some((m) => [...m.addedNodes].some((n) => /^(STYLE|LINK)$/.test(n.nodeName) && !/^retouch-/.test(n.id)))) return refresh();
    timer ||= setTimeout(refresh, 120);
  });
  // A site's own light/dark switch usually changes a class or attribute at the top of the page.
  const TOP = ['class', 'data-theme', 'data-bs-theme', 'data-mode', 'data-color-mode', 'data-color-scheme', 'data-color-theme', 'theme', 'color-scheme', 'dark'];
  const top2 = new MutationObserver(() => { clearTimeout(again); again = setTimeout(recheck, 80); });
  const recheck = () => { if (busy()) { readAll(); decide(); paint(); planSweep(60); } };

  function refresh() {
    clearTimeout(timer);
    timer = 0;
    if (!busy()) return;
    for (const n of dirty) {
      if (!n.isConnected) continue;
      if (n.nodeType === 1) { if (n.hasAttribute('style')) readInline(n); for (const el of n.querySelectorAll('[style]')) if (!inline.has(el)) readInline(el); if (n.shadowRoot || n.childElementCount) findRoots(n); if (n.shadowRoot && !roots.has(n.shadowRoot)) { roots.add(n.shadowRoot); watcher.observe(n.shadowRoot, WATCH); findRoots(n.shadowRoot); } }
    }
    dirty.clear();
    readAll();
    // A stylesheet that arrives late may bring the dark design.
    if (black && !isDark && switches().join() !== tried) return recheck();
    paint();
  }

  function paint() {
    apply();
    watcher.takeRecords(); // our own writes need no reaction
    top2.takeRecords();
    if (black && isDark) planSweep(400);
  }

  function start() {
    if (started) return;
    started = true;
    watcher.observe(document, WATCH);
    top2.observe(document.documentElement, { attributeFilter: TOP });
    findRoots(document);
    for (const root of roots) for (const el of root.querySelectorAll('[style]')) readInline(el);
    readAll();
  }

  function stop() {
    if (!started) return;
    started = false;
    watcher.disconnect();
    top2.disconnect();
    clearTimeout(timer);
    clearTimeout(again);
    clearTimeout(sweeping);
    sweeping = 0;
    timer = 0;
    dirty.clear();
    putBack();
    for (const [link, style] of copies) { style.remove(); if (link.sheet) link.sheet.disabled = false; asked.delete(link); }
    copies.clear();
    sheets.clear();
    inline.clear();
    roots.clear();
    roots.add(document);
    isDark = forced = false;
    flag = null;
    for (const el of document.querySelectorAll('[data-retouch-black],[data-retouch-ink],[data-retouch-glow]')) { delete el.dataset.retouchBlack; delete el.dataset.retouchInk; delete el.dataset.retouchGlow; }
  }

  // look: { theme, black }. found: how the site's dark design was found last time, so the next page
  // starts right without a flash.
  let last = '';
  function set(look, found) {
    const want = JSON.stringify([look.theme || null, !!look.black]);
    if (want === last && (started || want === '[null,false]')) return;
    const turned = !!look.black !== black;
    last = want;
    theme = look.theme || null;
    black = !!look.black;
    colours = new Map((theme?.colors || []).map((c) => [c.role + c.from, rgba(c.to)]));
    if (!busy()) return stop();
    if (!document.documentElement) return;
    const fresh = !started;
    start();
    if (black && fresh && found && !document.body) {
      isDark = true;
      forced = !!found.forced;
      page = found.page;
      if (found.flag) { raise(found.flag); flag = found.flag; }
    }
    if (document.body && (fresh || turned)) return recheck();
    paint();
  }

  for (const [t, ms] of [['DOMContentLoaded', 0], ['load', 0], ['load', 1500]]) {
    addEventListener(t, () => setTimeout(() => {
      if (!busy()) return;
      if (document.body) top2.observe(document.body, { attributeFilter: TOP });
      findRoots(document);
      recheck();
    }, ms));
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recheck);

  globalThis.RGRecolor = { set, hex, rgba, state: () => ({ isDark, own: !forced && !flag }) };
})();
