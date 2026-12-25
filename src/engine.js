// Runs in every page at document_start and applies the saved changes.
(() => {
  if (globalThis.__retouch?.alive()) return;
  const KEY = RG.siteKey(location.href);
  if (!KEY) return;
  const EMPTY = { on: true, css: '', rules: [] };

  const E = globalThis.__retouch = {
    key: KEY,
    site: EMPTY,
    everywhere: EMPTY, // changes for every site; only fonts for now
    temp: [], // hidden until reload, never saved
    skip: new Set(), // rule ids that are paused while peeking or editing
    draft: null, // the rule being previewed by the editor
    original: false, // showing the untouched page
    setDraft: null, // a ready-made set being tried out, or "" for none
    fontDraft: null, // a font swap being tried out
    themeDraft: undefined, // a site design being tried out
    noFonts: false, // true while reading which fonts the page itself uses
    alive() { try { return !!chrome.runtime?.id; } catch { return false; } },
  };

  // ---- Rules to CSS ----
  const scratch = document.createElement('div');
  const cssUrl = (u) => `url("${u.replace(/["\\\n\r]/g, encodeURIComponent)}")`;

  // Going through a real style object drops anything that isn't a plain declaration.
  const SHORT = ['background', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-width', 'border-style', 'border-color', 'border-radius', 'border-image',
    'margin', 'padding', 'inset', 'outline', 'font', 'flex', 'flex-flow', 'gap', 'grid', 'grid-area', 'grid-row', 'grid-column', 'grid-template', 'place-content', 'place-items', 'place-self', 'overflow', 'transition', 'animation', 'mask', 'columns', 'list-style', 'text-decoration', 'scroll-margin', 'scroll-padding'];
  function declarations(css, raw) {
    const s = scratch.style;
    s.cssText = raw || '';
    for (const [k, v] of Object.entries(css || {})) s.setProperty(k, v);
    // A shorthand holding a variable has no values for its parts, only for itself.
    for (const p of SHORT) if (s.getPropertyValue(p).includes('var(')) s.setProperty(p, s.getPropertyValue(p), 'important');
    for (const p of [...s]) if (s.getPropertyValue(p)) s.setProperty(p, s.getPropertyValue(p), 'important');
    return s.cssText;
  }

  function valid(sel) {
    try { scratch.matches(sel); return true; } catch { return false; }
  }
  E.valid = valid;

  function imageCss(sel, m) {
    const url = cssUrl(m.src);
    if (m.kind === 'bg') {
      const size = { contain: 'contain', cover: 'cover', width: '100% auto', height: 'auto 100%' }[m.fit];
      return `${sel}{background-image:${url}!important${size ? `;background-size:${size}!important;background-repeat:no-repeat!important;background-position:center!important` : ''}}`;
    }
    if (m.kind === 'img') {
      const w = `width:${m.w ? m.w + 'px' : '100%'}!important`, h = `height:${m.h ? m.h + 'px' : '100%'}!important`;
      const box = {
        contain: `${m.w ? `${w};${h};` : ''}object-fit:contain!important`,
        cover: `${m.w ? `${w};${h};` : ''}object-fit:cover!important`,
        width: `${w};height:auto!important`,
        height: `${h};width:auto!important`,
        natural: 'width:auto!important;height:auto!important',
      }[m.fit];
      return `${sel}{content:${url}!important;max-width:100%!important;${box}}`;
    }
    // Inline SVG: keep the page's own element, empty it and paint the new image behind it.
    const root = `:is(${sel}):is(svg),:is(${sel}) svg:not(svg svg)`;
    return `:is(${sel}):is(svg)>*,:is(${sel}) svg>*{display:none!important}${root}{background:${url} center/${m.fit === 'cover' ? 'cover' : 'contain'} no-repeat!important}`;
  }

  function ruleCss(r) {
    if (!valid(r.sel)) return '';
    if (r.type === 'hide') return `${r.sel}{display:none!important}`;
    if (r.type === 'style') return [`${r.sel}{${declarations(r.css, r.raw)}}`, ...Object.entries(r.pseudo || {}).map(([p, css]) => `:is(${r.sel})${p}{${declarations(css)}}`)].join('\n');
    return r.image ? imageCss(r.sel, r.image) : '';
  }

  // ---- What applies right now ----
  function active() {
    if (E.original) return [];
    const path = RG.pagePath(location.href);
    const saved = E.site.on ? E.site.rules.filter((r) => r.on && RG.pathMatches(r.path, path)) : [];
    const list = [...saved, ...E.temp].filter((r) => !E.skip.has(r.id) && r.id !== E.draft?.id);
    return E.draft ? [...list, E.draft] : list;
  }

  let live = [], hides = [], count = 0;

  // The same rules again as user-level CSS, which even inline "!important" can't override.
  // Only the newest version is sent, however fast changes come in.
  let userWant = '', userSent = '', syncing = null;
  function syncUser(css) {
    userWant = css;
    if (css === userSent) return;
    syncing ||= (async () => {
      while (userWant !== userSent) {
        const next = userWant;
        await RG.send({ op: 'usercss', add: next, remove: userSent }).catch(() => {});
        userSent = next;
      }
      syncing = null;
    })();
  }
  E.settled = () => syncing || Promise.resolve();

  const sheets = {};
  function setSheet(name, css) {
    let el = sheets[name];
    if (!css) { el?.remove(); delete sheets[name]; return; }
    if (!el) {
      document.getElementById('retouch-' + name)?.remove();
      el = sheets[name] = document.createElement('style');
      el.id = 'retouch-' + name;
    }
    if (el.textContent !== css) el.textContent = css;
    if (!el.isConnected) document.documentElement?.append(el);
  }

  // ---- Fonts ----
  // A new face is registered under the page's own font name, so nothing on the page has to change.
  // Font data comes from the service worker, which also works where a site blocks outside fonts.
  const faces = new Map(); // key -> { pair, face }
  const known = {}; // family and source -> promise of its face list
  const ALL_TEXT = ':is(body,body *):not(code,code *,pre,pre *,kbd,samp,svg,svg *,i,[class*="icon" i],[class*="symbol" i],[class^="fa-"],[class*=" fa-"])';

  function fontList() {
    if (E.original || E.noFonts) return [];
    // A site's own swap wins over one for every site. Switched off, it still keeps the other away.
    const here = E.site.fonts || [], everywhere = (E.everywhere.fonts || []).filter((f) => !here.some((x) => x.from === f.from));
    const saved = E.site.on ? [...here, ...everywhere].filter((f) => f.on) : [];
    return E.fontDraft ? [...saved.filter((f) => f.from !== E.fontDraft.from), ...(E.fontDraft.to ? [E.fontDraft] : [])] : saved;
  }
  const faceName = (f) => (f.from === '*' ? `Retouch ${f.to}` : f.from);
  const pairOf = (f) => `${faceName(f)}|${f.to}|${f.src || ''}`;

  function inRange(range, chars) {
    if (!range) return true;
    return range.split(',').some((part) => {
      const [a, b] = part.trim().slice(2).split('-');
      const lo = parseInt(a.replaceAll('?', '0'), 16), hi = parseInt((b || a).replaceAll('?', 'F'), 16);
      return chars.some((c) => c >= lo && c <= hi);
    });
  }
  E.inRange = inRange;
  E.faces = ({ to, src }) => (known[`${to}|${src || ''}`] ||= RG.send({ op: 'fontFaces', family: to, src }).catch((e) => { delete known[`${to}|${src || ''}`]; throw e; }));
  E.forgetFaces = () => { for (const k of Object.keys(known)) delete known[k]; };

  async function loadFont(f) {
    const pair = pairOf(f);
    const chars = [...new Set((document.body?.textContent || '').slice(0, 400000))].map((c) => c.codePointAt(0));
    if (!chars.length) return;
    await Promise.all((await E.faces(f)).filter((x) => inRange(x.range, chars)).map(async (x) => {
      const id = `${pair}|${x.url}|${x.weight}|${x.style}`;
      if (faces.has(id) || !fontList().some((g) => pairOf(g) === pair)) return;
      const entry = { pair, face: null };
      faces.set(id, entry);
      try {
        const { data } = await RG.send({ op: 'fontFile', url: x.url });
        if (faces.get(id) !== entry) return; // switched off meanwhile
        const face = new FontFace(faceName(f), Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), { weight: x.weight, style: x.style, ...(x.range && { unicodeRange: x.range }) });
        await face.load();
        if (faces.get(id) !== entry) return;
        entry.face = face;
        document.fonts.add(face);
      } catch (e) { faces.delete(id); throw e; }
    }));
  }

  let fontWatch = null, fontTimer = 0;
  function syncFonts() {
    const list = fontList();
    const pairs = new Set(list.map(pairOf));
    for (const [id, x] of faces) if (!pairs.has(x.pair)) { if (x.face) document.fonts.delete(x.face); faces.delete(id); }
    E.fontsReady = Promise.all(list.map(loadFont));
    E.fontsReady.catch(() => {});
    // Text that arrives later may need another part of the font.
    if (list.length && !fontWatch) {
      fontWatch = new MutationObserver(() => { fontTimer ||= setTimeout(() => { fontTimer = 0; for (const f of fontList()) loadFont(f).catch(() => {}); }, 1500); });
      fontWatch.observe(document, { subtree: true, childList: true, characterData: true });
    } else if (!list.length && fontWatch) { fontWatch.disconnect(); fontWatch = null; }
    const all = list.find((f) => f.from === '*');
    return all ? `${ALL_TEXT}{font-family:"${faceName(all)}",sans-serif!important}` : '';
  }

  function render() {
    if (!E.alive()) return;
    live = active();
    hides = live.filter((r) => r.type === 'hide' && valid(r.sel)).map((r) => r.sel);
    // One block per rule: a selector that stops being valid can only break itself.
    const css = (list) => list.map(ruleCss).filter(Boolean).join('\n');
    setSheet('rules', css(live));
    syncUser(css(live.filter((r) => r !== E.draft)));
    setSheet('fonts', syncFonts());
    const on = E.site.on && !E.original;
    if (window === top) RGRecolor.set(on ? { black: E.site.black, theme: E.themeDraft === undefined ? E.site.theme : E.themeDraft } : {}, E.darkFound);
    RGTweaks.set(on ? E.site.tweaks : null);
    RGDrops.set(E.site.tweaks?.drops, !on);
    RGSets.set(E.site.tweaks?.set, !on, E.setDraft);
    setSheet('site', E.site.on && !E.original ? E.site.css : '');

    for (const s of hides) document.querySelectorAll(s).forEach(silence);
    patch();
    const n = live.filter((r) => r !== E.draft).length + (on ? RG.extras({ ...E.site, fonts: (E.site.fonts || []).filter((f) => f.on) }) : 0);
    if (window === top && n !== count) { count = n; RG.send({ op: 'count', n }).catch(() => {}); }
  }
  E.render = render;

  function silence(el) {
    for (const m of [el, ...el.querySelectorAll('video,audio')]) if (m instanceof HTMLMediaElement) m.pause();
  }
  document.addEventListener('play', (e) => {
    if (e.target instanceof Element && hides.some((s) => e.target.closest(s))) e.target.pause();
  }, true);

  // ---- Text and attribute edits ----
  // patches: node -> Map(key -> { orig, to, n }). Only the exact text node or attribute is
  // touched, so listeners and framework state survive and everything can be put back.
  const patches = new Map();
  const TEXT = '#text';
  const get = (n, k) => (k === TEXT ? n.data : n.getAttribute(k));
  const set = (n, k, v) => { if (k === TEXT) n.data = v; else if (v == null) n.removeAttribute(k); else n.setAttribute(k, v); };

  function original(n, k) {
    const p = patches.get(n)?.get(k);
    const now = get(n, k);
    if (!p) return now;
    if (now !== p.to) p.orig = now; // the page changed it after us
    return p.orig;
  }
  E.originalText = (n) => original(n, TEXT);
  E.originalAttr = original;

  E.textNodes = (el) => {
    const out = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode;
      if (!/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/i.test(n.parentNode.nodeName) && original(n, TEXT).trim()) out.push(n);
    }
    return out;
  };

  const pad = (orig, to) => orig.match(/^\s*/)[0] + to + orig.match(/\s*$/)[0];

  function wanted() {
    const want = new Map();
    const put = (n, k, to) => { if (!want.has(n)) want.set(n, new Map()); want.get(n).set(k, to); };
    for (const r of live) {
      if (r.type !== 'edit' || !(r.parts || r.attrs) || !valid(r.sel)) continue;
      for (const el of document.querySelectorAll(r.sel)) {
        for (const [a, v] of Object.entries(r.attrs || {})) if (RG.safeUrl(v) === v) put(el, a, v);
        if (!r.parts) continue;
        const nodes = E.textNodes(el);
        const used = new Set();
        for (const p of r.parts) {
          if (p.all) { nodes.forEach((n, i) => put(n, TEXT, i ? '' : pad(original(n, TEXT), p.to))); continue; }
          const same = (n) => n && !used.has(n) && original(n, TEXT).trim() === p.from;
          const n = same(nodes[p.i]) ? nodes[p.i] : nodes.find(same) || nodes[p.i];
          if (!n || used.has(n)) continue;
          used.add(n);
          put(n, TEXT, pad(original(n, TEXT), p.to));
        }
      }
    }
    return want;
  }

  const watcher = new MutationObserver(schedule);
  let watching = false, timer = 0, last = 0;
  function schedule() {
    if (timer) return;
    const wait = 40 - (performance.now() - last);
    if (wait <= 0) return patch();
    timer = setTimeout(() => { timer = 0; patch(); }, wait);
  }

  function patch() {
    last = performance.now();
    const want = wanted();
    for (const [n, keys] of patches) {
      for (const [k, p] of keys) {
        if (want.get(n)?.has(k)) continue;
        if (get(n, k) === p.to) set(n, k, p.orig);
        keys.delete(k);
      }
      if (!keys.size) patches.delete(n);
    }
    for (const [n, keys] of want) {
      if (!patches.has(n)) patches.set(n, new Map());
      const mine = patches.get(n);
      for (const [k, to] of keys) {
        const p = mine.get(k) || { orig: get(n, k), n: 0 };
        p.to = to;
        mine.set(k, p);
        // If the page keeps rewriting the same spot, stop instead of fighting forever.
        if (get(n, k) !== to && p.n++ < 300) set(n, k, to);
      }
    }
    watcher.takeRecords(); // our own writes don't need a reaction
    const need = live.some((r) => r.type === 'edit' && (r.parts || r.attrs));
    if (need && !watching) watcher.observe(document, { subtree: true, childList: true, characterData: true, attributeFilter: ['href', 'placeholder'] });
    if (!need && watching) watcher.disconnect();
    watching = need;
  }

  // ---- Scroll lock ----
  E.scrollLocked = () => {
    if (!document.body) return false;
    const root = getComputedStyle(document.documentElement), body = getComputedStyle(document.body);
    return (/hidden|clip/.test(root.overflowY) || /hidden|clip/.test(body.overflowY) || body.position === 'fixed')
      && Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) > innerHeight + 4;
  };
  E.unlockScroll = () => RG.send({
    op: 'add',
    key: KEY,
    rule: { type: 'style', sel: 'html, body', auto: 'Unlocked scrolling', tag: 'body', css: { overflow: 'visible', position: 'static' } },
  });

  // ---- Messages ----
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (window !== top) return;
    if (msg.op === 'pick' && E.pick) { E.pick(msg); reply({ ok: true }); }
    if (msg.op === 'status') reply({ locked: E.scrollLocked(), live: live.map((r) => r.id), dark: RGRecolor.state() });
    if (msg.op === 'unlock') { E.unlockScroll().then(reply, (e) => reply({ error: e.message })); return true; }
  });

  // The popup keeps a port open while peeking, so closing it always puts things back.
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== 'peek' || window !== top) return;
    let ring = null, rule = null;
    const clear = () => { if (rule) E.skip.delete(rule.id); rule = null; E.original = false; ring?.remove(); ring = null; };
    port.onMessage.addListener(({ all, id, scroll }) => {
      clear();
      if (all) E.original = true;
      rule = id && E.site.rules.find((r) => r.id === id);
      if (rule) E.skip.add(id);
      render();
      const el = rule && valid(rule.sel) && document.querySelector(rule.sel);
      if (!el || el === document.documentElement) return;
      // The user-level sheet is removed a moment later than ours, so measure after it is gone.
      E.settled().then(() => {
        if (rule?.id !== id) return;
        if (scroll) el.scrollIntoView({ block: 'center' });
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return;
        ring?.remove();
        ring = document.createElement('div');
        ring.style.cssText = `all:initial;position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;left:${b.left - 3}px;top:${b.top - 3}px;width:${b.width + 6}px;height:${b.height + 6}px;border:3px dashed ${{ hide: '#e23a8e', edit: '#4468e8', style: '#17a594' }[rule.type]};border-radius:6px`;
        document.documentElement.append(ring);
      });
    });
    port.onDisconnect.addListener(() => { clear(); render(); });
  });

  // ---- Collecting icons while browsing ----
  // Looks twice, because many pages draw their icons a moment after loading.
  let collecting = false, collectTimers = [], collectPath = '';
  function collectSoon() {
    collectTimers.forEach(clearTimeout);
    if (!collecting || window !== top) return;
    collectPath = location.pathname;
    collectTimers = [600, 5000].map((ms) => setTimeout(() => { if (E.alive()) RG.send({ op: 'collectHere', key: KEY, path: location.pathname }).catch(() => {}); }, ms));
  }
  const setCollecting = (on) => { if (on !== collecting) { collecting = on; collectSoon(); } };

  // While a tool is open it gets every key before the site does. These listeners are here, and not in
  // the picker, because only the ones added before the page's own scripts are sure to run first.
  // The picker says which keys it used; the rest go on to the site.
  const used = new Set();
  const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  for (const type of ['keydown', 'keypress', 'keyup']) {
    addEventListener(type, (e) => {
      const k = e.code || e.key;
      if (type === 'keydown') {
        const verdict = E.onKey?.(e);
        if (verdict === 'used') { used.add(k); return swallow(e); }
        used.delete(k);
        if (verdict === 'ours') e.stopImmediatePropagation(); // typing in our own fields
        return;
      }
      if (type === 'keyup') E.onKeyUp?.(e);
      // The rest of a key press belongs to whoever took its start, even if that closed the tool.
      if (used.has(type === 'keypress' && !e.code ? '' : k)) { swallow(e); if (type === 'keyup') used.delete(k); } else if (E.ui && e.target === E.ui.host && E.typing?.()) e.stopImmediatePropagation();
    }, true);
  }
  // Some sites pull the focus back as soon as something else gets it.
  for (const type of ['focusin', 'focusout']) addEventListener(type, (e) => { if (E.ui && (e.target === E.ui.host || e.relatedTarget === E.ui.host)) e.stopImmediatePropagation(); }, true);

  document.addEventListener('contextmenu', (e) => { E.contextTarget = e.target; }, true);
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    if (ch['c:' + KEY]) setCollecting(!!ch['c:' + KEY].newValue?.on);
    if (!ch['s:' + KEY] && !ch['s:*']) return;
    if (ch['s:' + KEY]) E.site = ch['s:' + KEY].newValue || EMPTY;
    if (ch['s:*']) E.everywhere = ch['s:*'].newValue || EMPTY;
    render();
  });
  // Single-page apps change the address without loading a new page.
  globalThis.navigation?.addEventListener('currententrychange', () => { render(); if (location.pathname !== collectPath) collectSoon(); });
  addEventListener('popstate', render);
  document.addEventListener('DOMContentLoaded', render);

  E.ready = chrome.storage.local.get(['s:' + KEY, 's:*', 'c:' + KEY, 'd:' + KEY]).then((r) => { E.darkFound = r['d:' + KEY]; E.everywhere = r['s:*'] || EMPTY; E.site = r['s:' + KEY] || EMPTY; setCollecting(!!r['c:' + KEY]?.on); render(); });
})();
