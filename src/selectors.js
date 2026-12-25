// Builds CSS selectors that keep working after a site redeploys.
(() => {
  if (globalThis.RGSelect) return;

  const all = (s) => { try { return [...document.querySelectorAll(s)]; } catch { return []; } };
  const esc = CSS.escape;

  // Build tools generate names like "css-1x2y3z" or "Button_root__a8Fk2"; they change on every release.
  function stableName(s) {
    return s.length > 1 && s.length <= 40
      && !/\d{3,}/.test(s)
      && !/[:[\]/%!]/.test(s)
      && !/^(css|sc|jsx|emotion|svelte|ng|ember|r)-/i.test(s)
      && !/(__|--|_|-)(?=[A-Za-z]*\d)[A-Za-z0-9]{4,}$/.test(s)
      && !/^(?=.*\d)(?=.*[A-Z])[A-Za-z0-9]{5,8}$/.test(s)
      && !/^(is|has|js)-|^(active|open|opened|show|shown|visible|hover|focus|selected|current|loaded|loading|disabled)$/i.test(s);
  }
  const classes = (el) => [...el.classList].filter(stableName);
  const tag = (el) => esc(el.localName);

  // Ways to name one element on its own, best first.
  function names(el) {
    const out = [];
    if (el.id && stableName(el.id)) out.push('#' + esc(el.id));
    for (const a of ['data-testid', 'data-test', 'data-qa', 'data-cy', 'name', 'aria-label']) {
      const v = el.getAttribute(a);
      if (v && v.length <= 60 && !/\d{3,}/.test(v)) out.push(`${tag(el)}[${a}=${JSON.stringify(v)}]`);
    }
    const cls = classes(el);
    for (const c of cls) out.push(`${tag(el)}.${esc(c)}`);
    if (cls.length > 1) out.push(tag(el) + cls.slice(0, 4).map((c) => '.' + esc(c)).join(''));
    if (/^(main|header|footer|nav|aside|h1)$/.test(el.localName)) out.push(tag(el));
    return out;
  }

  function segment(el) {
    const twins = el.parentElement ? [...el.parentElement.children].filter((c) => c.localName === el.localName) : [el];
    return twins.length > 1 ? `${tag(el)}:nth-of-type(${twins.indexOf(el) + 1})` : tag(el);
  }

  function unique(el) {
    const only = (s) => { const m = all(s); return m.length === 1 && m[0] === el; };
    if (el === document.body) return 'body';
    if (el === document.documentElement) return 'html';
    const direct = names(el).find(only);
    if (direct) return direct;
    let path = segment(el);
    for (let up = el.parentElement; up && up !== document.documentElement; up = up.parentElement) {
      for (const n of names(up)) if (only(`${n} > ${path}`)) return `${n} > ${path}`;
      path = `${segment(up)} > ${path}`;
      if (up === document.body) break;
    }
    return path;
  }

  // The selector shared by an element and its look-alikes, or null if it is one of a kind.
  function byClass(el) {
    const cls = classes(el);
    const tries = [];
    if (cls.length > 1) tries.push(tag(el) + cls.map((c) => '.' + esc(c)).join(''));
    for (const c of cls) tries.push(`${tag(el)}.${esc(c)}`);
    return tries.find((s) => { const n = all(s).length; return n > 1 && n <= 1000; }) || null;
  }

  function similar(el) {
    if (el === document.body || el === document.documentElement) return null;
    const own = byClass(el);
    if (own) return own;
    // Same spot inside a repeated parent, e.g. the second line of every card.
    let path = segment(el);
    for (let up = el.parentElement, i = 0; up && up !== document.body && i < 6; up = up.parentElement, i++) {
      const base = byClass(up);
      if (base && all(`${base} > ${path}`).length > 1) return `${base} > ${path}`;
      path = `${segment(up)} > ${path}`;
    }
    const parent = el.parentElement;
    if (parent && parent !== document.body && /^(li|tr|td|option|article|section|a|img|p)$/.test(el.localName)) {
      const s = `${unique(parent)} > ${tag(el)}`;
      if (all(s).length > 1) return s;
    }
    return null;
  }

  // Elements of the same kind and size, such as every thumbnail in a grid.
  function sameSize(el) {
    if (el === document.body || el === document.documentElement) return [];
    const b = el.getBoundingClientRect();
    if (b.width < 4 || b.height < 4) return [];
    const near = (x) => Math.abs(x.width - b.width) <= 2 && Math.abs(x.height - b.height) <= 2;
    const out = [...document.getElementsByTagName(el.localName)].slice(0, 5000).filter((x) => near(x.getBoundingClientRect()));
    return out.length > 1 && out.length <= 500 ? out : [];
  }

  // CSS can't ask for a size, so this names the elements.
  const sizeSelector = (el) => naming([el, ...sameSize(el)], () => true);

  // Whole groups by class where that fits, the rest one by one, as many as a rule can hold.
  function naming(list, counts) {
    const wanted = new Set(list), done = new Set(), out = [];
    let room = 1900;
    for (const x of list) {
      if (done.has(x)) continue;
      const group = similar(x), whole = group && all(group);
      const s = whole && whole.every((y) => wanted.has(y) || !counts(y)) ? group : unique(x);
      if (s.length + 2 > room) break;
      room -= s.length + 2;
      out.push(s);
      for (const y of all(s)) done.add(y);
    }
    return out.join(', ');
  }

  // One selector for a list of elements that fits nothing else that counts. A class they share, or one
  // that something around them shares, also fits the ones that show up later.
  function cover(list, counts) {
    const wanted = new Set(list);
    const fits = (s) => { const m = all(s).filter(counts); return m.length >= list.length && m.every((x) => wanted.has(x)); };
    const shared = (els) => (els.every(Boolean) ? classes(els[0]).filter((c) => els.every((x) => x.classList.contains(c))) : []);
    const tags = [...new Set(list.map(tag))], own = shared(list);
    const each = (end) => tags.map((t) => t + end).join(', ');
    const tries = [...own.map((c) => each('.' + esc(c))), ...(own.length > 1 ? [each(own.map((c) => '.' + esc(c)).join(''))] : [])];
    const found = tries.find(fits);
    if (found) return found;
    const ends = [...tries.slice(-1), each('')];
    let up = list.map((x) => x.parentElement);
    for (let i = 0; i < 7 && up.every((x) => x && x !== document.body); i++, up = up.map((x) => x.parentElement)) {
      for (const c of shared(up)) for (const end of ends) {
        const s = `.${esc(c)} :is(${end})`;
        if (fits(s)) return s;
      }
    }
    return naming(list, counts);
  }

  function label(el) {
    const id = el.id && stableName(el.id) ? '#' + el.id : '';
    const cls = !id && classes(el)[0] ? '.' + classes(el)[0] : '';
    return el.localName + (id || cls);
  }

  globalThis.RGSelect = { unique, similar, sameSize, sizeSelector, cover, label, all, stableName };
})();
