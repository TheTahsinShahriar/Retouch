// Ready-made sets after well-known design systems, for one site or for every site.
// Things with a meaning of their own (tables, tabs, lists) are matched by a selector. Buttons, fields and
// ticks are looked at one by one, because pages also use those for bare icons and invisible helpers.
(() => {
  if (globalThis.RGSets) return;
  const { rgba, hex } = RGRecolor;
  const ID = 'retouch-set';

  // main and quiet are the two kinds of button: [background, text], for light and dark places.
  const SETS = {
    shadcn: {
      name: 'shadcn/ui', main: [['#18181b', '#fafafa'], ['#fafafa', '#18181b']], quiet: [['#f4f4f5', '#18181b'], ['#27272a', '#fafafa']], line: ['#e4e4e7', '#3f3f46'], field: ['#ffffff', '#1c1c1f'], pop: ['#ffffff', '#18181b'],
      radius: 8, button: { 'border-radius': '8px', 'font-weight': '500' }, hover: 'opacity(0.88)', tabs: 'box', ticks: [16, 4, 1], slider: [6, 16, 16, '50%', '#ffffff'], bar: 8,
    },
    material: {
      name: 'Material', main: [['#6750a4', '#ffffff'], ['#d0bcff', '#381e72']], quiet: [['#e8def8', '#1d192b'], ['#4a4458', '#e8def8']], line: ['#79747e', '#938f99'], field: ['#e6e0e9', '#36343b'], pop: ['#f3edf7', '#211f26'],
      radius: 4, button: { 'border-radius': '999px', 'font-weight': '500' }, hover: 'brightness(1.08)', under: true, tabs: 'line', ticks: [18, 2, 2], slider: [16, 4, 32, '2px'], bar: 4,
    },
    ios: {
      name: 'iOS', main: [['#007aff', '#ffffff'], ['#0a84ff', '#ffffff']], quiet: [['#e5e5ea', '#0066d6'], ['#2c2c2e', '#4da3ff']], line: ['#c6c6c8', '#48484a'], field: ['#eeeeef', '#2c2c2e'], pop: ['#f9f9f9', '#1c1c1e'],
      radius: 10, button: { 'border-radius': '12px', 'font-weight': '600' }, hover: 'opacity(0.75)', bare: true, tabs: 'box', ticks: null, slider: [4, 24, 24, '50%', '#ffffff'], bar: 4,
    },
    fluent: {
      name: 'Windows', main: [['#0067c0', '#ffffff'], ['#4cc2ff', '#000000']], quiet: [['#fbfbfb', '#1b1b1b'], ['#323232', '#ffffff']], line: ['#d1d1d1', '#4d4d4d'], field: ['#ffffff', '#2b2b2b'], pop: ['#fcfcfc', '#2c2c2c'],
      radius: 4, button: { 'border-radius': '4px', 'font-weight': '400' }, hover: 'opacity(0.9)', edge: true, tabs: 'line', ticks: [18, 4, 1], slider: [4, 18, 18, '50%'], bar: 3,
    },
  };
  const INK = ['#1b1b1f', '#f4f4f5'];
  const faint = (n) => `color-mix(in srgb, currentcolor ${n}%, transparent)`;
  const COLOUR = 'var(--rt-c, #1a73e8)';

  const NAV = ':is(nav,aside,header,footer,[role="navigation"]) *'; // menus, not content
  // Kinds found by a selector alone: name, selector.
  const KINDS = {
    slider: ['Sliders', 'input[type="range"]'],
    progress: ['Progress bars', 'progress[value]'],
    table: ['Tables', 'table:has(th)'],
    tabs: ['Tabs', '[role="tablist"]'],
    list: ['Lists', `:is(main,article) :is(ul,ol):not([class],[role],${NAV})`],
    accordion: ['Accordions', `details:not([class],${NAV}):has(> summary)`],
    menu: ['Menu items', ':is([role="menu"],[role="listbox"])'],
    dialog: ['Dialogs', 'dialog'],
    tooltip: ['Tooltips', '[role="tooltip"]'],
    badge: ['Badges', ':is(span,a,div)[class*="badge" i]:not(:has(div,img))'],
    code: ['Code', 'pre'],
    kbd: ['Keys', 'kbd'],
    quote: ['Quotes', 'blockquote:not([class])'],
    line: ['Dividers', 'hr:not([class])'],
  };

  // ---- Shapes, as { css, pseudo } ----
  const slider = (track, w, h, round, thumb = COLOUR) => ({
    css: { appearance: 'none', background: 'none', height: `${Math.max(track, h)}px` },
    pseudo: {
      '::-webkit-slider-runnable-track': { height: `${track}px`, 'border-radius': round === '0px' ? '0px' : '99px', background: `color-mix(in srgb, ${COLOUR} 35%, transparent)` },
      '::-webkit-slider-thumb': { appearance: 'none', width: `${w}px`, height: `${h}px`, 'margin-top': `${(track - h) / 2}px`, 'border-radius': round, background: thumb, border: '0px', ...(thumb !== COLOUR && { 'box-shadow': '0 0 0 1px rgba(0, 0, 0, 0.08), 0 1px 4px rgba(0, 0, 0, 0.35)' }) },
    },
  });
  const box = (w, h, more) => ({ appearance: 'none', position: 'relative', width: `${w}px`, height: `${h}px`, 'min-width': `${w}px`, padding: '0px', 'box-shadow': 'none', 'vertical-align': 'middle', cursor: 'pointer', ...more });
  const inner = { content: '""', position: 'absolute', margin: '0px', padding: '0px', border: '0px', 'box-shadow': 'none', display: 'block', opacity: '1' };
  const toggle = (w, h, colour, off = '#8b919e') => ({
    css: box(w, h, { 'border-width': '0px', 'border-radius': '99px', background: off }),
    pseudo: {
      ':checked': { background: colour },
      '::before': { ...inner, inset: 'auto', top: '3px', left: '3px', width: `${h - 6}px`, height: `${h - 6}px`, 'border-radius': '50%', background: '#ffffff', 'clip-path': 'none', transform: 'none', transition: 'transform 0.15s' },
      ':checked::before': { transform: `translateX(${w - h}px)` },
      '::after': { content: 'none' },
    },
  });
  // A checkbox, or with dot a radio button.
  const tick = (size, radius, line, colour, ink, dot) => ({
    css: box(size, size, { border: line, 'border-radius': dot ? '50%' : `${radius}px`, background: 'transparent' }),
    pseudo: {
      ':checked': { background: colour, 'border-color': colour },
      '::before': { ...inner, inset: dot ? '25%' : '0px', width: 'auto', height: 'auto', background: 'transparent', 'border-radius': dot ? '50%' : '0px', transform: 'none', 'clip-path': dot ? 'none' : 'polygon(18% 50%, 28% 40%, 43% 55%, 73% 25%, 83% 35%, 43% 75%)' },
      ':checked::before': { background: ink, transform: 'none' },
      '::after': { content: 'none' },
    },
  });

  // One component in the style of a set. d is 1 in a dark place; own replaces the set's main colour.
  // What a button is (main or quiet) comes from the caller.
  function dress(id, kind, d, own, role = 'main') {
    const s = SETS[id], line = s.line[d], main = own ? [own, bright(rgba(own)) > 0.6 ? '#111111' : '#ffffff'] : s.main[d], ink = INK[d], c = main[0];
    const css = (o, pseudo = {}) => ({ css: o, pseudo });
    switch (kind) {
      case 'button': {
        const pair = role === 'main' ? main : own && s.bare ? [s.quiet[d][0], ink] : s.quiet[d];
        return css({ ...s.button, 'background-color': pair[0], 'background-image': 'none', color: pair[1], 'box-shadow': s.edge ? `inset 0 0 0 1px ${role === 'main' ? pair[0] : line}` : 'none', 'border-color': 'transparent', 'text-shadow': 'none' }, { ':hover': { filter: s.hover } });
      }
      case 'field': return css({ 'background-color': s.field[d], 'background-clip': 'border-box', color: ink, 'border-style': 'solid', 'border-color': s.under ? `transparent transparent ${line}` : s.bare ? 'transparent' : s.edge ? `${line} ${line} ${d ? '#9a9a9a' : '#868686'}` : line, 'border-radius': s.under ? '4px 4px 0px 0px' : `${s.radius}px`, 'box-shadow': 'none' });
      case 'dropdown': return RGDrops.style({ text: ink, bg: s.field[d], line: s.bare ? 'transparent' : line, accent: c, radius: s.radius, pop: s.pop[d], popText: ink });
      case 'check': return s.ticks ? tick(s.ticks[0], s.ticks[1], `${s.ticks[2]}px solid ${id === 'shadcn' ? c : d ? '#a1a1a8' : '#767680'}`, c, main[1]) : toggle(44, 26, own ? c : '#34c759', 'rgba(120, 120, 128, 0.36)');
      case 'radio': return tick(18, 0, `${s.ticks?.[2] || 1}px solid ${d ? '#a1a1a8' : '#767680'}`, c, main[1], true);
      case 'switch': return css({ 'background-color': c, 'border-color': c });
      case 'slider': { const made = slider(...s.slider); made.css['--rt-c'] = c; return made; }
      case 'progress': {
        const round = { 'border-radius': '99px' };
        return css({ appearance: 'none', height: `${s.bar}px`, border: '0px', background: faint(16), ...round, overflow: 'hidden' }, { '::-webkit-progress-bar': { background: 'transparent' }, '::-webkit-progress-value': { background: c, ...round } });
      }
      case 'table': return css({ 'border-collapse': 'collapse' }, {
        ' th': { 'background-color': 'transparent', 'background-image': 'none', 'font-weight': s.bare ? '600' : '500', 'border-style': 'solid', 'border-width': '0px 0px 1px', 'border-color': faint(24) },
        ' td': { 'border-style': 'solid', 'border-width': '0px 0px 1px', 'border-color': faint(12) }, ' tbody tr:hover': { 'background-color': faint(5) },
      });
      case 'tabs': return s.tabs === 'box'
        ? css({ 'background-color': faint(9), 'border-radius': `${s.radius}px`, 'border-color': 'transparent' }, { ' [role="tab"]': { 'border-radius': `${s.radius - 2}px`, 'border-color': 'transparent', 'background-color': 'transparent' }, ' [role="tab"][aria-selected="true"]': { 'background-color': d ? '#5a5a60' : '#ffffff', color: ink, 'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.18)' } })
        : css({ 'background-color': 'transparent' }, { ' [role="tab"]': { 'border-radius': '0px', 'border-color': 'transparent', 'background-color': 'transparent' }, ' [role="tab"][aria-selected="true"]': { color: c, 'box-shadow': `inset 0 -${s.bar === 3 ? 3 : 2}px ${c}` } });
      case 'list': return css({}, { ' > li': { 'margin-top': '4px', 'margin-bottom': '4px' }, ' > li::marker': { color: id === 'shadcn' ? faint(55) : c } });
      case 'accordion': return css({ border: `1px solid ${faint(18)}`, 'border-radius': `${s.radius}px`, padding: '8px 12px' }, { ' > summary': { 'font-weight': s.bare ? '600' : '500', cursor: 'pointer' } });
      case 'menu': return css({}, { ' :is([role="menuitem"],[role="option"])': { 'border-radius': `${Math.max(3, s.radius - 2)}px` }, ' :is([role="menuitem"],[role="option"]):hover': { 'background-color': faint(9) } });
      case 'dialog': return css({ 'border-radius': `${id === 'material' ? 24 : s.radius + 4}px`, 'border-color': faint(15) });
      case 'tooltip': return css({ 'border-radius': `${Math.min(6, s.radius)}px` });
      case 'badge': return css({ 'border-radius': id === 'fluent' ? '4px' : '999px', 'font-weight': '500' });
      case 'code': return css({ 'border-radius': `${Math.max(6, s.radius)}px` });
      case 'kbd': return css({ border: `1px solid ${faint(22)}`, 'border-radius': '5px', 'background-color': faint(7), 'background-image': 'none', color: 'inherit', 'box-shadow': 'none', 'text-shadow': 'none', padding: '1px 5px' });
      case 'quote': return css({ 'border-left': `3px solid ${id === 'shadcn' ? faint(25) : c}`, 'padding-left': '14px' });
      case 'line': return css({ border: '0px', 'border-top': `1px solid ${faint(18)}`, height: '0px' });
      default: return null;
    }
  }

  // ---- Reading the page ----
  const bright = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  const vivid = (c) => c && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 60;
  const solid = (el) => { const c = rgba(getComputedStyle(el).backgroundColor); return c && c[3] > 0.5 ? c : null; };
  function behind(el) {
    for (let up = el; up; up = up.parentElement) { const c = solid(up); if (c) return c; }
    return /dark/.test(getComputedStyle(document.documentElement).colorScheme) && !/light/.test(getComputedStyle(document.documentElement).colorScheme) ? [18, 18, 18, 1] : [255, 255, 255, 1];
  }
  const tone = (el) => (bright(behind(el)) < 0.45 ? 1 : 0);
  const BUTTON = 'button,[role="button"],input:is([type="submit"],[type="button"],[type="reset"]),a[class*="btn" i],a[class*="button" i]';
  const FIELD = 'input:not([type]),input:is([type="text"],[type="search"],[type="email"],[type="password"],[type="url"],[type="tel"],[type="number"],[type="date"],[type="time"],[type="month"],[type="datetime-local"]),textarea';
  const TICK = 'input:is([type="checkbox"],[type="radio"])', SWITCH = '[role="switch"]:not(input)';
  const EACH = [BUTTON, FIELD, TICK, SWITCH].join();

  // The site's own main colour: its first colourful button, or its links.
  function ownColour() {
    const seen = (sel, get) => [...document.querySelectorAll(sel)].slice(0, 80).filter((el) => el.getBoundingClientRect().width > 4).map(get).find(vivid);
    const c = document.body && (seen(BUTTON, solid) || seen('a[href]', (a) => rgba(getComputedStyle(a).color)));
    return c ? hex(c) : null;
  }

  // Which style an element gets, read with ours off. "" leaves it alone.
  function judge(el) {
    const cs = getComputedStyle(el), b = el.getBoundingClientRect();
    if (!b.width || !b.height) return null; // hidden, ask again later
    if (Number(cs.opacity) < 0.1) return '';
    const d = tone(el.parentElement || el);
    if (el.matches(TICK)) return b.width > 40 || b.height > 40 ? '' : el.type === 'radio' ? `radio${d}` : `check${d}`;
    if (el.matches(SWITCH)) return el.getAttribute('aria-checked') === 'true' && solid(el) ? `switch${d}` : '';
    const bg = solid(el), lined = ['Top', 'Bottom'].some((k) => parseFloat(cs[`border${k}Width`]) && (rgba(cs[`border${k}Color`]) || [0, 0, 0, 1])[3] > 0.1);
    if (el.matches(FIELD)) {
      // Often the box is drawn by something around it, and the field itself has none.
      const under = behind(el.parentElement || el);
      return lined || (bg && hex(bg) !== hex(under)) ? `field${d}` : '';
    }
    if (el.matches('[role="tab"],[role="menuitem"],[role="option"],[role="combobox"]') || el.closest('[class*="player" i],[role="tablist"]')) return '';
    if (!bg || cs.backgroundImage.includes('url(') || b.height > 72 || b.width > innerWidth * 0.9 || el.querySelector('img,video,canvas')) return '';
    // An icon with a colour of its own would clash with a new background.
    if ([...el.querySelectorAll('svg')].some((s) => { const f = rgba(getComputedStyle(s).fill); return !(el.innerText || el.value || '').trim() || (vivid(f) && hex(f) !== hex(rgba(cs.color) || [0, 0, 0])); })) return '';
    if (!(el.innerText || el.value || '').trim()) return '';
    const under = behind(el.parentElement || el);
    return (vivid(bg) || Math.abs(bright(bg) - bright(under)) > 0.55 ? 'main' : 'quiet') + d;
  }

  // ---- On the page ----
  let now = '', sheet = null, timer = 0, own = null, last = '';
  const seen = new WeakSet(); // looked at, including the ones left alone
  const changed = new Set();
  const write = (css) => { const s = document.createElement('div').style; for (const [k, v] of Object.entries(css)) s.setProperty(k, v, 'important'); return s.cssText; };
  const rule = (sel, made) => [`${sel}{${write(made.css)}}`, ...Object.entries(made.pseudo).map(([p, css]) => `${sel}${p}{${write(css)}}`)].join('\n');

  function build(id, d) {
    const out = ['[data-retouch-set="read"],[data-retouch-set="read"]::before{transition:none!important}'];
    for (const [kind, [, sel]] of Object.entries(KINDS)) out.push(rule(`:is(${sel})`, dress(id, kind, d, own)));
    for (const t of [0, 1]) {
      for (const role of ['main', 'quiet']) out.push(rule(`[data-retouch-set="${role}${t}"]`, dress(id, 'button', t, own, role)));
      for (const kind of ['field', 'check', 'radio', 'switch']) out.push(rule(`[data-retouch-set="${kind}${t}"]`, dress(id, kind, t, own)));
    }
    // Labels inside a button often have a colour of their own.
    out.push(':is([data-retouch-set^="main"],[data-retouch-set^="quiet"]) *{color:inherit!important}');
    out.push(`:root{scrollbar-color:${faint(35)} transparent}`);
    return out.join('\n');
  }

  function clear() {
    for (const el of document.querySelectorAll('[data-retouch-set]')) { el.removeAttribute('data-retouch-set'); seen.delete(el); }
    sheet?.remove();
    sheet = null;
    last = '';
  }

  function scan() {
    if (!document.body) return;
    const [id, keep] = now.split(' ');
    if (keep) own ||= ownColour(); // there may be no button yet
    sheet ||= Object.assign(document.createElement('style'), { id: ID });
    const d = tone(document.body), want = [now, d, own].join();
    if (want !== last) {
      // The page turned dark or light, so every answer may be different.
      last = want;
      sheet.textContent = build(id, d);
      for (const el of document.querySelectorAll('[data-retouch-set]')) changed.add(el);
    }
    if (!sheet.isConnected) document.documentElement.append(sheet);
    const list = [...changed].filter((el) => el.isConnected);
    changed.clear();
    let n = 0;
    for (const el of document.querySelectorAll(EACH)) if (!seen.has(el) && ++n < 2000) list.push(el);
    // Take all of ours off, read them all, then put the new ones on.
    for (const el of list) el.setAttribute('data-retouch-set', 'read');
    const found = list.map((el) => { try { return judge(el); } catch { return ''; } });
    list.forEach((el, i) => {
      if (found[i]) el.setAttribute('data-retouch-set', found[i]); else el.removeAttribute('data-retouch-set');
      if (found[i] === null) { seen.delete(el); shown.observe(el); } else { seen.add(el); shown.unobserve(el); }
    });
  }

  const plan = (wait) => { timer ||= setTimeout(() => { timer = 0; if (now) scan(); }, wait); };
  const shown = new ResizeObserver((list) => { if (list.some((x) => x.contentRect.width && !seen.has(x.target))) plan(30); });
  const watch = new MutationObserver((list) => {
    let any = false;
    for (const m of list) {
      if (m.type === 'childList') any ||= m.addedNodes.length > 0;
      // A button can turn from "Follow" into "Following", or the whole page dark.
      else if (m.target === document.documentElement || m.target === document.body) any = true;
      else if (seen.has(m.target)) { changed.add(m.target); any = true; }
    }
    if (any) plan(120);
  });

  let every = '', here = '', paused = false, trial = null;
  // site: a set, "off", or "" to follow the choice for every site. A name can end in " own" to keep the site's colour.
  function set(site, off, trying = null) { here = site || ''; paused = !!off; trial = trying; update(); }
  function update() {
    const pick = paused ? '' : trial ?? (here || every);
    const want = SETS[pick.split(' ')[0]] ? pick : '';
    if (want === now) return want && plan(300);
    clear();
    now = want;
    own = null;
    if (now) {
      watch.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-checked', 'aria-pressed'] });
      scan();
    } else { watch.disconnect(); shown.disconnect(); }
    const [id] = now.split(' ');
    RGDrops.dress(now ? (el) => dress(id, 'dropdown', tone(el.parentElement || el), own) : null);
  }
  const setting = (s) => { every = s?.set || ''; update(); };
  chrome.storage.local.get('settings').then((x) => setting(x.settings)).catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.settings) setting(c.settings.newValue); });
  for (const type of ['DOMContentLoaded', 'load']) addEventListener(type, () => { if (now) scan(); });

  globalThis.RGSets = { SETS, KINDS, set, dress, slider, toggle, tone, everywhere: () => every };
})();
