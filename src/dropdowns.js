// Gives plain browser dropdowns the site's own look, open list included.
// Chrome can style real dropdowns ("base-select"), so nothing is replaced: forms, keyboard and the site's scripts work as before.
(() => {
  if (globalThis.RGDrops) return;
  const { rgba, hex } = RGRecolor;
  const SEL = 'select:not([multiple],[size])';
  const works = CSS.supports('appearance', 'base-select');

  const solid = (el) => { const c = rgba(getComputedStyle(el).backgroundColor); return c && c[3] > 0.5 ? c : null; };
  const behind = (el) => { for (let up = el; up; up = up.parentElement) { const c = solid(up); if (c) return c; } return /dark/.test(getComputedStyle(document.documentElement).colorScheme) ? [18, 18, 18, 1] : [255, 255, 255, 1]; };
  const bright = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  const vivid = (c) => c && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 60;
  const mix = (a, b, k) => hex(a.slice(0, 3).map((n, i) => Math.round(n + (b[i] - n) * k)));

  // The dropdown's look as { css, pseudo }, the same shape a saved style has.
  // o: text, bg, line, accent, radius, pop (list background), popText, and css for anything else.
  function style(o) {
    const pop = rgba(o.pop), dark = bright(pop) < 0.5, inner = Math.max(0, Math.min(o.radius, 14) - 3);
    return {
      css: { appearance: 'base-select', 'background-color': o.bg, 'background-image': 'none', color: o.text, border: o.line === 'none' ? '0px' : `1px solid ${o.line}`, 'border-radius': `${o.radius}px`, 'box-shadow': 'none', padding: '6px 10px', ...o.css },
      pseudo: {
        '::picker(select)': {
          appearance: 'base-select', 'background-color': o.pop, color: o.popText, border: `1px solid ${mix(pop, dark ? [255, 255, 255] : [0, 0, 0], 0.13)}`, 'border-radius': `${Math.min(o.radius, 14)}px`,
          padding: '4px', margin: '4px 0px', 'max-height': 'min(60vh, 380px)', 'box-shadow': dark ? '0 8px 28px rgba(0, 0, 0, 0.6)' : '0 8px 28px rgba(0, 0, 0, 0.18)',
        },
        '::picker-icon': { content: '""', width: '6px', height: '6px', 'border-right': '1.5px solid', 'border-bottom': '1.5px solid', transform: 'translateY(-2px) rotate(45deg)', opacity: '0.7', margin: '0px 3px 0px auto', 'align-self': 'center' },
        ' option': { color: 'inherit', 'background-color': 'transparent', padding: '7px 10px', 'border-radius': `${inner}px`, 'min-height': '0px' },
        ' option:hover': { 'background-color': `color-mix(in srgb, ${o.popText} 9%, transparent)` },
        ' option:focus-visible': { 'background-color': `color-mix(in srgb, ${o.popText} 9%, transparent)`, outline: 'none' },
        ' option:checked': { 'background-color': `color-mix(in srgb, ${o.accent} 18%, transparent)`, 'font-weight': '600' },
        ' option:disabled': { opacity: '0.45' },
        ' option::checkmark': { color: o.accent },
      },
    };
  }

  // What the page's own fields and buttons look like.
  function language() {
    const seen = (el) => { const b = el.getBoundingClientRect(); return b.width > 20 && b.height > 14; };
    const some = (sel) => [...document.querySelectorAll(sel)].slice(0, 80).filter(seen);
    const round = (el) => Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, el.getBoundingClientRect().height / 2);
    const fields = some('input:not([type]),input[type="text"],input[type="search"],input[type="email"],textarea'), buttons = some('button,[type="submit"],a[class*="btn" i],a[class*="button" i]').filter(solid);
    const field = fields.find((el) => round(el) > 0), button = buttons.find((el) => vivid(solid(el))) || buttons.find((el) => round(el) > 0);
    const link = some('a[href]').map((el) => rgba(getComputedStyle(el).color)).find(vivid);
    const line = field && parseFloat(getComputedStyle(field).borderTopWidth) ? rgba(getComputedStyle(field).borderTopColor) : null;
    const accent = (button && vivid(solid(button)) && solid(button)) || link;
    return { radius: Math.round(field ? round(field) : button ? round(button) : 8), accent: accent && hex(accent), line: line && line[3] > 0.1 ? line : null };
  }

  // A dropdown nobody styled still has Chrome's own border and background.
  function plain(cs) {
    const bg = rgba(cs.backgroundColor), line = hex(rgba(cs.borderTopColor) || [0, 0, 0]);
    return cs.appearance !== 'none' && cs.backgroundImage === 'none' && cs.borderTopWidth === '1px' && ['#767676', '#858585', '#000000', '#ffffff'].includes(line) && bg && ['#ffffff', '#efefef', '#3b3b3b', '#000000'].includes(hex(bg));
  }

  // The look for one dropdown, read while none of ours is on it.
  function look(el, site = language()) {
    const cs = getComputedStyle(el), around = el.parentElement || el, under = behind(around), dark = bright(under) < 0.5;
    const pop = dark ? mix(under, [255, 255, 255], 0.07) : hex(under), popText = dark ? '#f1f1f1' : hex(bright(rgba(getComputedStyle(around).color)) < 0.55 ? rgba(getComputedStyle(around).color) : [25, 25, 25]);
    const base = { pop, popText, accent: site.accent || popText };
    if (plain(cs)) {
      return style({ ...base, text: popText, bg: pop, radius: site.radius, line: site.line ? hex(site.line) : mix(under, dark ? [255, 255, 255] : [0, 0, 0], 0.22), css: { 'font-family': getComputedStyle(around).fontFamily } });
    }
    // The site styled the closed box itself. Keep it exactly, and only give it a matching list.
    const out = style({ ...base, text: cs.color, bg: cs.backgroundColor, line: 'none', radius: Math.round(parseFloat(cs.borderTopLeftRadius) || 0) });
    const keep = ['background-color', 'background-image', 'color', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'box-shadow', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius',
      ...['top', 'right', 'bottom', 'left'].flatMap((s) => [`border-${s}-width`, `border-${s}-style`, `border-${s}-color`])];
    out.css = { appearance: 'base-select', ...Object.fromEntries(keep.map((k) => [k, cs.getPropertyValue(k)])) };
    out.pseudo['::picker(select)']['border-radius'] = `${Math.max(4, Math.min(14, site.radius))}px`;
    out.pseudo[' option']['border-radius'] = `${Math.max(2, Math.min(11, site.radius - 3))}px`;
    // It has an arrow of its own, drawn as a background or beside it.
    if (cs.appearance === 'none') out.pseudo['::picker-icon'] = { display: 'none' };
    return out;
  }

  // ---- Every dropdown on the page ----
  const NAME = 'data-retouch-drop';
  const under = new WeakMap(); // dropdown -> the background it was matched to
  const all = document.getElementsByTagName('select');
  let on = false, sheet = null, timer = 0;
  const watch = new MutationObserver(() => { if ([...all].some((s) => !s.hasAttribute(NAME) && s.matches(SEL))) plan(150); });
  const shown = new ResizeObserver((list) => { if (list.some((x) => x.contentRect.width)) plan(0); });
  const plan = (wait) => { timer ||= setTimeout(() => { timer = 0; if (on) scan(); }, wait); };

  function clear() {
    for (const s of document.querySelectorAll(`[${NAME}]`)) { s.removeAttribute(NAME); for (const p of ['--rt-w', '--rt-h']) s.style.removeProperty(p); if (!s.getAttribute('style')) s.removeAttribute('style'); }
    sheet?.remove();
  }

  const write = (css) => { const s = document.createElement('div').style; for (const [k, v] of Object.entries(css)) s.setProperty(k, v, 'important'); return s.cssText; };
  function scan() {
    if (document.querySelector('select:open')) return plan(600); // taking the style off would close it
    clear();
    const list = [...document.querySelectorAll(SEL)].slice(0, 400), looks = new Map(), site = list.length && language();
    const found = [];
    for (const el of list) {
      const b = el.getBoundingClientRect();
      if (!b.width) { shown.observe(el); continue; } // hidden for now
      shown.unobserve(el);
      under.set(el, hex(behind(el.parentElement || el)));
      const made = maker && !here ? maker(el) : look(el, site);
      Object.assign(made.css, { 'font-size': getComputedStyle(el).fontSize, 'white-space': 'nowrap', overflow: 'hidden' });
      const id = JSON.stringify(made);
      if (!looks.has(id)) looks.set(id, { n: looks.size, made });
      found.push([el, looks.get(id).n, b.width, b.height]);
    }
    if (!found.length) return;
    sheet ||= Object.assign(document.createElement('style'), { id: 'retouch-drops' });
    // ":where" lets a style someone saved for dropdowns win.
    sheet.textContent = [...looks.values()].map(({ n, made }) => {
      const at = `:where(select[${NAME}="${n}"])`;
      return [`${at}{${write(made.css)}}`, ...Object.entries(made.pseudo).map(([p, css]) => `${p.startsWith(' ') ? `${at} :where(option)${p.slice(7)}` : at + p}{${write(css)}}`)].join('\n');
    }).join('\n') + `\n:where(select[${NAME}][style*="--rt-w"]){min-width:var(--rt-w)!important}\n:where(select[${NAME}][style*="--rt-h"]){height:var(--rt-h)!important;min-height:0!important}`;
    document.documentElement.append(sheet);
    for (const [el, n] of found) el.setAttribute(NAME, n);
    // Keep the size they had. Very small ones may grow to what Chrome finds comfortable to click.
    const now = found.map(([el]) => el.getBoundingClientRect());
    found.forEach(([el, , w, h], i) => {
      if (w - now[i].width > 1) el.style.setProperty('--rt-w', `${w}px`);
      if (Math.abs(h - now[i].height) > 1 && h >= 24) el.style.setProperty('--rt-h', `${h}px`);
    });
  }

  // The page may have changed colours since.
  for (const type of ['pointerover', 'focusin']) {
    addEventListener(type, (e) => {
      const el = on && e.target;
      if (el instanceof HTMLSelectElement && under.has(el) && !el.matches(':open') && under.get(el) !== hex(behind(el.parentElement || el))) scan();
    }, { capture: true, passive: true });
  }
  for (const type of ['DOMContentLoaded', 'load']) addEventListener(type, () => { if (on) scan(); });

  let every = false, here = '', paused = false, maker = null;
  // A ready-made set brings its own look for dropdowns.
  function dress(fn) { const same = !fn && !maker; maker = fn; if (!same) { if (on) scan(); update(); } }
  // site: "on", "off" or "" to follow the setting for every site.
  function set(site, off) { here = site || ''; paused = !!off; update(); }
  function update() {
    const want = works && !paused && (here ? here === 'on' : every || !!maker);
    if (want === on) return on && plan(300);
    on = want;
    if (on) { watch.observe(document, { subtree: true, childList: true }); if (document.body) scan(); } else { watch.disconnect(); shown.disconnect(); clear(); }
  }
  const setting = (s) => { every = !!s?.drops; update(); };
  chrome.storage.local.get('settings').then((x) => setting(x.settings)).catch(() => {});
  chrome.storage.onChanged.addListener((c) => { if (c.settings) setting(c.settings.newValue); });

  globalThis.RGDrops = { SEL, works, set, dress, style, look, isOn: () => on };
})();
