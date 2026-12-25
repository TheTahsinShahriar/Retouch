// Finds a page's components (buttons, fields, sliders, cards, chat bubbles), groups the ones that
// look the same, and knows ready-made looks for each kind.
(() => {
  if (globalThis.RGParts) return;
  const S = RGSelect;
  const { rgba, hex } = RGRecolor;

  const TEXTUAL = ['text', 'search', 'email', 'password', 'url', 'tel', 'number', 'date'];
  // name, what one is called, and a selector that finds them on every page of the site.
  const KINDS = {
    button: ['Buttons', 'button,[role="button"],input[type="submit"],input[type="button"],input[type="reset"],a[class*="btn" i],a[class*="button" i]'],
    field: ['Text fields', `input:not([type]),${TEXTUAL.map((t) => `input[type="${t}"]`).join()},textarea,[role="textbox"],[role="searchbox"]`],
    dropdown: ['Dropdowns', RGDrops.SEL],
    slider: RGSets.KINDS.slider,
    check: ['Checkboxes', 'input[type="checkbox"]'],
    radio: ['Radio buttons', 'input[type="radio"]'],
    toggle: ['Switches', '[role="switch"]:not(input)'],
    card: ['Cards', ''],
    popup: ['Menus and dialogs', 'dialog,[role="dialog"],[role="menu"],[role="listbox"]'],
    ...Object.fromEntries(['table', 'tabs', 'list', 'accordion', 'progress', 'badge', 'code', 'kbd', 'quote', 'line'].map((k) => [k, RGSets.KINDS[k]])),
    bubble: ['Chat bubbles', ''],
  };

  const visible = (el) => { const b = el.getBoundingClientRect(); return b.width > 4 && b.height > 4 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const solid = (el) => { const c = rgba(getComputedStyle(el).backgroundColor); return c && c[3] > 0.2 ? c : null; };
  const behind = (el) => { for (let up = el.parentElement; up; up = up.parentElement) { const c = solid(up); if (c) return c; } return [255, 255, 255, 1]; };
  const light = (c) => { const f = (n) => ((n /= 255) <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const contrast = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const vivid = (c) => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 60;

  function read(el) {
    const cs = getComputedStyle(el), bg = solid(el), b = el.getBoundingClientRect();
    const line = parseFloat(cs.borderTopWidth) && cs.borderTopStyle !== 'none' ? hex(rgba(cs.borderTopColor) || [0, 0, 0]) : '';
    const r = parseFloat(cs.borderTopLeftRadius) || 0;
    return { bg: bg ? hex(bg) : '', text: hex(rgba(cs.color) || [0, 0, 0]), line, radius: r >= b.height / 2 - 1 ? 999 : Math.round(r), shadow: cs.boxShadow !== 'none' };
  }
  const words = (el) => (el.value && /^(submit|button|reset)$/.test(el.type) ? el.value : el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 22);

  function group(kind, list) {
    const looks = new Map();
    for (const el of list) {
      const look = read(el), id = JSON.stringify(kind === 'bubble' ? look.bg : look);
      if (!looks.has(id)) looks.set(id, { kind, look, els: [] });
      looks.get(id).els.push(el);
    }
    const out = [...looks.values()].sort((a, b) => b.els.length - a.els.length).slice(0, 8);
    for (const g of out) {
      g.sel = S.cover(g.els, visible);
      g.name = KINDS[kind][0];
      g.sample = g.els.map(words).find(Boolean) || '';
    }
    return out.filter((g) => g.sel);
  }

  // Repeated boxes with a surface of their own.
  function cards() {
    const out = [];
    let n = 0;
    for (const el of document.body.querySelectorAll('article,li,div,section,a')) {
      if (++n > 8000 || out.length > 300) break;
      if (el.parentElement.childElementCount < 2 || !el.childElementCount) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 110 || b.height < 60 || b.width > innerWidth * 0.95 || b.height > 1200) continue;
      const cs = getComputedStyle(el), bg = solid(el);
      const own = (bg && hex(bg) !== hex(behind(el))) || cs.boxShadow !== 'none' || (parseFloat(cs.borderLeftWidth) && parseFloat(cs.borderTopWidth));
      if (own && !out.some((x) => x.contains(el)) && visible(el)) out.push(el);
    }
    // One box on its own is a layout part, not a card.
    return group('card', out).filter((g) => g.els.length > 1);
  }

  const WHOLE = ['table', 'tabs', 'list', 'progress', 'line', 'quote', 'kbd'];
  // [{ id, name, groups }]. A kind with several looks starts with one group for all of them.
  function scan(only) {
    const out = [];
    for (const [id, [name, sel]] of Object.entries(KINDS)) {
      if (id === 'bubble' || (only && only !== id)) continue;
      const els = sel ? S.all(sel).filter(visible).slice(0, 600) : [];
      const groups = !sel ? cards() : WHOLE.includes(id) ? (els.length ? [{ els, look: read(els[0]) }] : []) : group(id, els);
      if (!groups.length) continue;
      if (sel) {
        // Its colours come from the look that stands out most.
        const lead = groups.find((g) => g.look.bg && vivid(rgba(g.look.bg))) || groups[0];
        const all = { kind: id, name, sel, els: [...els].sort((a, b) => lead.els.includes(b) - lead.els.includes(a)), look: lead.look, sample: '', all: true };
        if (groups.length === 1) groups.length = 0;
        groups.unshift(all);
      }
      out.push({ id, name, groups });
    }
    return out;
  }

  // From anywhere inside one chat bubble to every bubble, with sent and received apart.
  function bubbles(from) {
    let el = from;
    for (let up = from, i = 0; up && up !== document.body && i < 9; up = up.parentElement, i++) {
      const c = solid(up);
      if (c && parseFloat(getComputedStyle(up).borderBottomLeftRadius) >= 3 && hex(c) !== hex(behind(up)) && up.getBoundingClientRect().width < innerWidth * 0.9) { el = up; break; }
    }
    const shape = (x) => { const cs = getComputedStyle(x); return [Math.max(...['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map((k) => parseFloat(cs[`border${k}Radius`]) || 0)), cs.paddingLeft, cs.paddingTop].join(); };
    const own = shape(el);
    const list = [...document.getElementsByTagName(el.localName)].slice(0, 8000).filter((x) => solid(x) && shape(x) === own && visible(x)).slice(0, 400);
    const groups = group('bubble', list.includes(el) ? list : [el]);
    const mid = (g) => g.els.reduce((n, x) => { const b = x.getBoundingClientRect(); return n + b.left + b.right; }, 0) / g.els.length;
    const [a, b] = groups;
    if (b && Math.abs(mid(a) - mid(b)) > 30) { a.name = mid(a) > mid(b) ? 'Sent messages' : 'Received messages'; b.name = mid(a) > mid(b) ? 'Received messages' : 'Sent messages'; }
    // The ones that were clicked come first.
    return groups.sort((x, y) => y.els.includes(el) - x.els.includes(el));
  }

  // ---- Ready-made looks ----
  const SOFT = '0 1px 2px rgba(0, 0, 0, 0.18), 0 3px 10px rgba(0, 0, 0, 0.14)';
  const STRONG = '0 2px 4px rgba(0, 0, 0, 0.24), 0 10px 28px rgba(0, 0, 0, 0.28)';
  const none = { 'border-width': '0px', 'box-shadow': 'none' };
  const edge = (c, w = '1px') => ({ 'border-width': w, 'border-style': 'solid', 'border-color': c });
  const faint = 'color-mix(in srgb, currentcolor 22%, transparent)';
  const press = { ':hover': { filter: 'brightness(1.08)' } };
  const COLOUR = 'var(--rt-c, #1a73e8)';
  // name -> { css, pseudo } for one group.
  function looks(g) {
    const out = {}, d = RGSets.tone(g.els[0].parentElement || g.els[0]), bg = g.look.bg && rgba(g.look.bg);
    // Buttons of every look at once only share simple changes. One colour for all would also fill the bare icon buttons.
    const role = bg && (vivid(bg) || contrast(bg, behind(g.els[0])) > 4.5) ? 'main' : 'quiet';
    if (g.kind !== 'button' || (bg && !g.all)) for (const [id, s] of Object.entries(RGSets.SETS)) { const made = RGSets.dress(id, g.kind, d, null, role); if (made) out[s.name] = made; }
    return { ...out, ...simple(g) };
  }

  function simple(g) {
    const page = behind(g.els[0]);
    const strong = [g.look.bg, g.look.text, g.look.line].filter(Boolean).map((c) => rgba(c));
    // A colour of the group's own that can be read on the page.
    const main = hex(strong.find((c) => vivid(c) && contrast(c, page) >= 3) || strong.find((c) => contrast(c, page) >= 4.5) || (light(page) > 0.4 ? [25, 25, 25] : [240, 240, 240]));
    const clear = { 'background-color': 'transparent', 'background-image': 'none' };
    const shapes = { Rounded: { css: { 'border-radius': '14px' } }, Square: { css: { 'border-radius': '0px' } } };
    switch (g.kind) {
      case 'button': return {
        Flat: { css: { ...none, 'background-image': 'none' }, pseudo: press },
        Outlined: { css: { ...clear, ...edge(main, '1.5px'), color: main, 'box-shadow': 'none' }, pseudo: { ':hover': { 'background-color': `color-mix(in srgb, ${main} 12%, transparent)` } } },
        Soft: { css: { ...none, 'background-image': 'none', 'background-color': `color-mix(in srgb, ${main} 15%, transparent)`, color: main }, pseudo: { ':hover': { 'background-color': `color-mix(in srgb, ${main} 25%, transparent)` } } },
        Raised: { css: { 'box-shadow': SOFT }, pseudo: press },
        Pill: { css: { 'border-radius': '999px' } }, Square: shapes.Square,
      };
      case 'field': return {
        Outlined: { css: { ...edge(faint), 'border-radius': '8px', 'box-shadow': 'none' } },
        Filled: { css: { ...none, 'background-color': 'color-mix(in srgb, currentcolor 9%, transparent)', 'border-radius': '8px' } },
        Underlined: { css: { ...clear, 'border-width': '0px 0px 2px', 'border-style': 'solid', 'border-color': faint, 'border-radius': '0px', 'box-shadow': 'none' } },
        Pill: { css: { 'border-radius': '999px' } },
      };
      case 'dropdown': return RGDrops.works ? { 'Match the site': RGDrops.look(g.els[0]) } : {};
      case 'slider': return { Slim: RGSets.slider(3, 12, 12, '50%'), Chunky: RGSets.slider(12, 22, 22, '50%'), Blocky: RGSets.slider(6, 16, 16, '0px') };
      case 'check': return {
        Large: { css: { width: '20px', height: '20px' } },
        Switch: RGSets.toggle(36, 20, COLOUR),
      };
      case 'radio': return { Large: { css: { width: '20px', height: '20px' } } };
      case 'toggle': return shapes;
      case 'table': case 'tabs': case 'list': case 'line': return {};
      default: return {
        Flat: { css: none }, Outlined: { css: { ...edge(faint), 'box-shadow': 'none' } }, Raised: { css: { ...none, 'box-shadow': SOFT } }, ...shapes,
        ...(g.kind === 'bubble' && { Compact: { css: { 'padding-top': '3px', 'padding-bottom': '3px', 'border-radius': '10px' } } }),
      };
    }
  }

  globalThis.RGParts = { KINDS, SOFT, STRONG, scan, bubbles, looks };
})();
