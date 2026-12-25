// The on-page tool: point at something, then hide, edit or restyle it.
(() => {
  const E = globalThis.__retouch;
  if (!E || E.pick || window !== top) return;
  const { h, TYPES } = RG;
  const S = RGSelect;

  const CSS_TEXT = `${RG.CONTROLS}
    * { box-sizing: border-box; margin: 0; }
    [hidden] { display: none !important; }
    .root {
      font: 13px/1.4 "Retouch UI","Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif; color: var(--ink);
      position: fixed; inset: 0;
    }
    /* --c follows the theme; --m marks the page itself, so it stays strong on any background. */
    .root[data-mode=hide] { --c: var(--hide); --t: var(--hide-t); --m: #d62a80; } .root[data-mode=edit] { --c: var(--edit); --t: var(--edit-t); --m: #1f74f0; } .root[data-mode=style] { --c: var(--style); --t: var(--style-t); --m: #00806f; }
    button, input, textarea, select { font: inherit; color: inherit; }
    button { cursor: pointer; border: 0; background: none; border-radius: 9px; transition: background .12s; }
    button:disabled { opacity: .4; cursor: default; }
    :focus-visible { outline: 2px solid var(--c); outline-offset: 2px; }
    svg { width: 18px; height: 18px; flex: none; display: block; }
    .shield { position: absolute; inset: 0; pointer-events: auto; cursor: crosshair; outline: none; }
    .paused .shield { pointer-events: none; } .paused .box, .paused .twin { display: none; }
    .panelled .shield { cursor: default; }
    .box, .twin { position: absolute; border: 2px solid var(--m); border-radius: 6px; pointer-events: none; }
    .box { background: color-mix(in srgb, var(--m) 14%, transparent); box-shadow: 0 0 0 1px #fff9; }
    .panelled .box { background: none; border-style: dashed; }
    .twin { border-width: 1px; background: color-mix(in srgb, var(--m) 9%, transparent); }
    .size { position: absolute; left: -2px; bottom: 100%; margin-bottom: 4px; background: var(--m); color: #fff; font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: 6px; white-space: nowrap; max-width: 320px; overflow: hidden; text-overflow: ellipsis; }
    .size.in { bottom: auto; top: 3px; left: 3px; }
    .shot .box, .shot .twin, .shot .dock, .shot .toast { visibility: hidden; }

    .dock, .panel, .toast { position: absolute; pointer-events: auto; background: var(--card); border: 1px solid var(--line); box-shadow: 0 1px 3px #0003, 0 10px 32px #0004; }
    .dock { left: 50%; bottom: 16px; transform: translateX(-50%); width: min(640px, calc(100vw - 24px)); border-radius: 18px; padding: 10px; display: grid; gap: 8px; }
    .dock.top { bottom: auto; top: 16px; }
    .row { display: flex; align-items: center; gap: 8px; }
    .grow { flex: 1; min-width: 0; }
    .mark { width: 30px; height: 30px; margin: 0 2px; }
    .modes { display: flex; gap: 2px; background: var(--soft); padding: 3px; border-radius: 12px; }
    .modes button { display: flex; align-items: center; gap: 7px; height: 30px; padding: 0 13px; font-weight: 600; color: var(--mute); }
    .modes button:hover { color: var(--ink); }
    .modes button[aria-pressed=true] { background: var(--c); color: var(--on); }
    .ib { padding: 7px; color: var(--mute); } .ib:hover:not(:disabled) { background: var(--soft); color: var(--ink); }
    .btn { height: 32px; padding: 0 13px; font-weight: 600; background: var(--soft); white-space: nowrap; } .btn:hover { background: var(--line); }
    .btn.go { background: var(--c); color: var(--on); } .btn.go:hover:not(:disabled) { filter: brightness(1.08); }
    .crumbs { display: flex; align-items: center; overflow: hidden; min-height: 28px; }
    .crumbs button { padding: 4px 9px; color: var(--mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 28px; max-width: 170px; }
    .crumbs button:hover { background: var(--soft); color: var(--ink); }
    .crumbs button[aria-current=true] { background: var(--t); color: var(--ink); font-weight: 600; flex: none; }
    .crumbs i { font-style: normal; color: var(--mute); opacity: .6; }
    .hint { color: var(--mute); }
    select, .field input, .field textarea, .find { background: var(--bg); border: 1px solid var(--line); border-radius: 9px; padding: 5px 10px; min-height: 32px; }
    ::placeholder { color: var(--mute); opacity: 1; }
    option { background: var(--card); color: var(--ink); }
    label.opt { display: flex; align-items: center; gap: 6px; white-space: nowrap; cursor: pointer; } label.cant { opacity: .5; cursor: default; } input[type=checkbox] { accent-color: var(--c); }
    .keys { color: var(--mute); font-size: 12px; display: flex; flex-wrap: wrap; gap: 3px 13px; padding: 0 4px; }
    kbd { font: inherit; font-weight: 600; color: var(--ink); background: var(--soft); border-radius: 5px; padding: 0 5px; }

    .panel { top: 16px; right: 16px; width: 340px; max-height: calc(100vh - 32px); border-radius: 18px; display: flex; flex-direction: column; overflow: hidden; }
    .panel.left { right: auto; left: 16px; }
    .panel header { display: flex; align-items: center; gap: 8px; padding: 14px 10px 10px 16px; }
    .panel h2 { font-size: 15px; font-weight: 600; line-height: 1.35; }
    .panel .who { font-size: 12px; color: var(--mute); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .body { overflow: auto; padding: 4px 16px 16px; display: grid; gap: 14px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
    .panel footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--line); }
    .field { display: grid; gap: 5px; } .field > span { font-weight: 600; }
    .field input, .field textarea, .field select { width: 100%; } .field textarea { resize: vertical; min-height: 36px; display: block; }
    .field textarea.code { font-family: ui-monospace, Consolas, monospace; font-size: 12px; }
    .preview { height: 104px; border: 1px solid var(--line); border-radius: 12px; background: var(--soft) center/contain no-repeat; background-origin: content-box; padding: 8px; }
    .preview.drop { border: 2px dashed var(--c); }
    .prop { display: grid; grid-template-columns: 92px 1fr 28px; align-items: center; gap: 8px; }
    .prop > span { color: var(--mute); } .prop.set > span { color: var(--ink); font-weight: 600; }
    .prop { min-height: 32px; } .body > .prop + .prop { margin-top: -6px; }
    .prop input, .prop select { width: 100%; min-width: 0; } .prop input[type=number] { background: var(--bg); border: 1px solid var(--line); border-radius: 9px; padding: 5px 10px; height: 32px; }
    .prop input[type=color] { height: 32px; padding: 3px; background: var(--bg); border: 1px solid var(--line); border-radius: 9px; cursor: pointer; }
    .prop input::-webkit-color-swatch-wrapper { padding: 0; } .prop input::-webkit-color-swatch { border: 1px solid #8885; border-radius: 6px; }
    .prop input[type=range] { accent-color: var(--c); }
    .prop .ib { visibility: hidden; padding: 5px; } .prop.set .ib { visibility: visible; }

    .kinds { display: flex; flex-wrap: wrap; gap: 6px; } .kinds button { display: flex; align-items: center; gap: 7px; min-height: 34px; padding: 3px 9px 3px 5px; border: 1px solid var(--line); background: var(--bg); } .kinds button:hover { background: var(--soft); } .kinds button[aria-pressed=true] { border-color: var(--c); box-shadow: 0 0 0 1px var(--c); }
    .kinds b { font-weight: 600; font-size: 12px; padding: 3px 6px; } .kinds .sample { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .kinds small { color: var(--mute); font-size: 12px; }
    .rows { gap: 8px; } .pals small { font-weight: 400; } .flash { animation: fade 1.1s ease-in forwards; } @keyframes fade { 60% { opacity: 1; } to { opacity: 0; } }
    .sets { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .sets button { display: grid; gap: 8px; justify-items: start; padding: 12px; border: 1px solid var(--line); background: var(--bg); font-size: 12px; font-weight: 600; } .sets button:hover { background: var(--soft); } .sets button[aria-pressed=true] { border-color: var(--c); box-shadow: 0 0 0 1px var(--c); }
    .demo { display: flex; gap: 5px; height: 26px; } .demo b { font-size: 11px; font-weight: 500; line-height: 26px; padding: 0 10px; }
    .panel.wide { width: 392px; }
    .root.sitewide { --c: var(--accent) !important; --t: var(--accent-t) !important; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { display: flex; align-items: center; background: var(--bg); border: 1px solid var(--line); border-radius: 9px; padding: 3px 3px 3px 5px; font-size: 12px; }
    .chip.set { border-color: var(--c); background: var(--t); }
    .field .chip input { appearance: none; width: 22px; height: 22px; min-height: 0; padding: 0; border: 0; background: none; cursor: pointer; border-radius: 50%; }
    .chip input::-webkit-color-swatch-wrapper { padding: 0; } .chip input::-webkit-color-swatch { border: 1px solid #8887; border-radius: 50%; }
    .chip button { padding: 3px 8px 3px 6px; } .chip button:hover { background: var(--soft); } .chip .ib { padding: 4px; } .chip .ib svg { width: 14px; height: 14px; }
    .pals { display: flex; flex-wrap: wrap; gap: 6px; } .pals button { display: flex; align-items: center; gap: 7px; padding: 5px 12px 5px 6px; background: var(--soft); font-size: 12px; font-weight: 600; } .pals button:hover { background: var(--line); }
    .pals i { width: 20px; height: 20px; border-radius: 50%; border: 1px solid #8886; }
    .slide { display: grid; grid-template-columns: 1fr 64px; gap: 2px 12px; align-items: center; } .slide > span { font-weight: 600; grid-column: 1 / -1; } .slide input { width: 100%; accent-color: var(--c); } .slide output { text-align: right; font-size: 12px; } .slide .quiet { grid-column: 1 / -1; }
    .check { display: flex; flex-direction: row-reverse; justify-content: space-between; gap: 14px; align-items: center; cursor: pointer; } .check b { display: block; font-weight: 600; }
    .quiet, .check small { color: var(--mute); font-size: 12px; } .linky { padding: 4px 10px; margin: -4px -10px; color: var(--c); font-weight: 600; } .linky:hover { background: var(--soft); }
    .items { display: grid; gap: 2px; max-height: 300px; overflow: auto; overscroll-behavior: contain; margin: 0 -8px; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
    .item { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 10px; text-align: left; padding: 8px; border-radius: 9px; width: 100%; }
    .item:hover { background: var(--soft); } .item[aria-pressed=true] { background: var(--t); }
    .item b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .item small { font-size: 12px; color: var(--mute); }
    .item[aria-pressed=true] small { color: var(--ink) !important; }
    .item small.wide { grid-column: 1 / -1; } .good { color: var(--style) !important; } .warn { color: var(--hide) !important; }
    .report { background: var(--soft); border-radius: 12px; padding: 10px 12px; display: grid; gap: 4px; } .report b { font-weight: 600; }
    .swatches { display: flex; flex-wrap: wrap; gap: 6px; } .swatches button { display: flex; align-items: center; gap: 7px; padding: 4px 11px 4px 4px; background: var(--bg); border: 1px solid var(--line); font-size: 12px; } .swatches button:hover { background: var(--soft); }
    .swatches i { width: 20px; height: 20px; border-radius: 50%; border: 1px solid #8886; }
    .corners { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; } .corners div { display: grid; justify-items: center; gap: 4px; } .corners i { width: 44px; height: 34px; border: 2px solid var(--c); border-right: 0; border-bottom: 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(66px, 1fr)); gap: 6px; max-height: 380px; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
    .tile { border-radius: 12px; padding: 4px 4px 6px; display: grid; justify-items: center; gap: 6px; min-width: 0; }
    .tile:hover { background: var(--t); } .tile svg { width: 100%; height: 46px; padding: 10px; border-radius: 9px; background: #fff; color: #141b26; }
    .tile.pale svg { background: #141b26; color: #fff; }
    .tile span { font-size: 11px; color: var(--mute); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .toast { left: 50%; transform: translateX(-50%); bottom: 178px; border-radius: 14px; padding: 5px 6px 5px 16px; display: flex; align-items: center; gap: 8px; max-width: calc(100vw - 24px); min-height: 44px; }
    .toast:not(:has(button)) { padding-right: 18px; }
    .toast.top { bottom: auto; top: 178px; } .toast.solo { bottom: 24px; top: auto; }
    .toast button { color: var(--c); font-weight: 600; padding: 5px 10px; } .toast button:hover { background: var(--soft); }
    @media (max-width: 560px) { .modes button { padding: 0 9px; } .keys { display: none; } .opts { flex-wrap: wrap; } }
    @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
  `;

  let host, root, box, tagEl, dock, panel, toastEl, toastTimer, cfg;
  let running = false, mode = 'hide', cur = null, trail = [], point = null;
  let match = 'one', where = 'site', busy = false, paused = false, atTop = false;
  let twins = [], undoStack = [], siteTool = null; // siteTool: a panel about the whole site

  const typing = () => !!panel;
  const el$ = (sel) => root.querySelector(sel);

  // ---- Start and stop ----
  async function start(msg) {
    cfg = await RG.settings();
    await E.ready;
    if (!running) {
      running = true;
      mount();
      undoStack = [];
      for (const [t, fn, o] of LISTEN) window.addEventListener(t, fn, o);
      Object.assign(E, { onKey, onKeyUp, typing });
    }
    if (panel) { siteTool = null; closePanel(); }
    if (!running) return;
    ask = null;
    root.classList.remove('sitewide');
    siteTool = { fonts: openFonts, icons: openIcons, info: openInfo, tweaks: openTweaks, parts: openParts, sets: openSets }[msg.mode] || null;
    setMode(msg.mode in TYPES ? msg.mode : siteTool ? 'edit' : 'hide');
    window.focus();
    el$('.shield').focus({ preventScroll: true });

    if (siteTool) { cur = null; place(); return siteTool(msg); }
    if (msg.ruleId) {
      const rule = E.site.rules.find((r) => r.id === msg.ruleId);
      const el = rule && E.valid(rule.sel) && document.querySelector(rule.sel);
      if (!el) return toast('That element isn’t on this page right now.');
      el.scrollIntoView({ block: 'center' });
      aim(el);
      return openPanel(rule);
    }
    if (msg.context && E.contextTarget?.isConnected) {
      aim(fix(E.contextTarget));
      if (mode !== 'hide') act();
    }
  }

  function stop() {
    if (!running) return;
    closePanel();
    running = false;
    for (const [t, fn, o] of LISTEN) window.removeEventListener(t, fn, o);
    E.onKey = E.onKeyUp = E.typing = null;
    clearTimeout(toastTimer);
    host.remove();
    if (uiFont) document.fonts.delete(uiFont);
    host = cur = E.ui = null;
    ask = null;
    trail = [];
  }

  // Registered from bytes, so a site's own font rules can't block it. The system font shows until then.
  let uiFont;
  async function loadFont() {
    try {
      uiFont ??= new FontFace('Retouch UI', Uint8Array.from(atob(await RG.send({ op: 'uiFont' })), (c) => c.charCodeAt(0)), { weight: '400 700' });
      if (running) document.fonts.add(uiFont);
    } catch { /* the system font is fine */ }
  }

  function mount() {
    host = document.createElement('retouch-ui');
    host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;width:auto!important;height:auto!important;display:block!important;pointer-events:none!important;z-index:2147483647!important;background:none!important;border:0!important;padding:0!important;margin:0!important;overflow:visible!important';
    host.popover = 'manual';
    root = h('div', { className: 'root' });
    root.style.cssText = RG.look(cfg);
    atTop = cfg.dock === 'top';
    const shadow = host.attachShadow({ mode: 'closed' });
    shadow.append(h('style', { textContent: CSS_TEXT }), root);
    loadFont();
    tagEl = h('div', { className: 'size' });
    box = h('div', { className: 'box', hidden: true }, tagEl);
    dock = h('div', { className: 'dock', role: 'toolbar', 'aria-label': 'Retouch' });
    root.append(h('div', { className: 'shield', tabIndex: -1 }), box, dock);
    // Everything outside an open modal dialog is inert, so join the dialog when there is one.
    (S.all('dialog:modal').pop() || document.documentElement).append(host);
    try { host.showPopover(); } catch { /* the z-index is enough without the top layer */ }
    E.ui = { root, host };
    const shield = el$('.shield');
    shield.addEventListener('pointermove', (e) => { point = [e.clientX, e.clientY]; if (!panel && !busy) hover(under(...point)); });
    shield.addEventListener('click', (e) => { if (!panel && !busy) { hover(under(e.clientX, e.clientY)); act(); } });
    shield.addEventListener('contextmenu', (e) => e.preventDefault());
    shield.addEventListener('wheel', onWheel, { passive: false });
  }

  // ---- Finding elements ----
  function under(x, y) {
    const s = el$('.shield');
    s.style.pointerEvents = 'none';
    const el = document.elementFromPoint(x, y);
    s.style.pointerEvents = '';
    return el && el !== host ? fix(el) : null;
  }

  // Shapes inside an icon aren't useful on their own; use the whole icon.
  function fix(el) {
    if (el instanceof SVGElement) {
      while (el.ownerSVGElement) el = el.ownerSVGElement;
    }
    return el === document.documentElement ? document.body : el;
  }

  function hover(el) {
    if (!el || el === cur || trail[0] === el) return;
    aim(el);
  }

  // The other elements a change would reach.
  const twinsOf = (el, how) => (how === 'similar' ? S.all(S.similar(el) || ':not(*)') : how === 'size' ? S.sameSize(el) : []);

  function aim(el, keepTrail) {
    cur = el;
    if (!keepTrail) trail = [];
    if (match !== 'one' && el && !twinsOf(el, match).length) match = 'one';
    drawDock();
    place();
  }

  function widen() {
    if (!cur || cur === document.body || !cur.parentElement) return;
    trail.push(cur);
    aim(fix(cur.parentElement), true);
  }
  function narrow() {
    const next = trail.pop() || cur?.firstElementChild;
    if (next && !(cur instanceof SVGElement)) aim(next, true);
  }

  function onWheel(e) {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
    let el = under(e.clientX, e.clientY);
    for (; el && el !== document.body; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight
        && (e.deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)) break;
    }
    (el && el !== document.body ? el : document.scrollingElement || document.documentElement).scrollBy({ left: e.deltaX * k, top: e.deltaY * k, behavior: 'instant' });
  }

  // ---- Drawing ----
  function place() {
    if (!running) return;
    const b = cur?.isConnected && cur.getBoundingClientRect();
    box.hidden = !b || paused;
    if (b) {
      Object.assign(box.style, { left: b.left + 'px', top: b.top + 'px', width: Math.max(4, b.width) + 'px', height: Math.max(4, b.height) + 'px' });
      tagEl.textContent = `${S.label(cur)}  ${Math.round(b.width)} × ${Math.round(b.height)}`;
      tagEl.classList.toggle('in', b.top < 26);
    }
    root.querySelectorAll('.twin').forEach((t) => t.remove());
    if (match !== 'one' && cur && !panel) {
      for (const el of twins.slice(0, 200)) {
        const r = el.getBoundingClientRect();
        if (el === cur || !r.width || r.bottom < 0 || r.top > innerHeight) continue;
        box.before(h('div', { className: 'twin', style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px` }));
      }
    }
  }

  function setMode(m) {
    mode = m;
    root.dataset.mode = m;
    if (m !== 'hide' && where === 'reload') where = 'site';
    drawDock();
  }

  function drawDock() {
    if (!running) return;
    const focused = root.getRootNode().activeElement?.dataset?.k;
    dock.hidden = !!panel;
    if (panel) return;
    dock.classList.toggle('top', atTop);
    const alike = cur ? twinsOf(cur, 'similar') : [], sized = cur ? twinsOf(cur, 'size') : [];
    twins = match === 'size' ? sized : alike;
    // Always there in Hide, so it can be found. When it can't work, it says why.
    const files = mode === 'hide' && cur ? blockable(match === 'one' ? [cur] : twins) : [];
    const cant = !cur ? 'Point at something first.' : where !== 'site' ? 'Works when “On the whole site” is chosen.' : files.length ? '' : 'There’s no picture, video or frame in this to stop.';
    const k = (name) => h('kbd', {}, RG.keyName(cfg.keys[name]));

    let deep = trail[0]?.isConnected ? trail[0] : cur;
    const chain = [];
    for (; deep && deep !== document.documentElement; deep = deep.parentElement) chain.unshift(deep);
    const at = chain.indexOf(cur);
    const from = Math.max(0, Math.min(at - 2, chain.length - 5));
    const crumbs = chain.slice(from, from + 5);

    dock.replaceChildren(
      h('div', { className: 'row' },
        h('span', { innerHTML: RG.MARK, title: 'Retouch' }),
        h('div', { className: 'modes', role: 'group', 'aria-label': 'Tool' },
          Object.entries(TYPES).map(([m, t], i) => h('button', { icon: m, 'aria-pressed': String(m === mode), 'data-k': m, title: `${t.name} (${i + 1})`, onclick: () => setMode(m) }, t.name))),
        h('span', { className: 'grow' }),
        h('button', { className: 'ib', icon: 'undo', title: 'Undo', 'aria-label': 'Undo', 'data-k': 'undo', onclick: undo }),
        h('button', { className: 'ib', icon: 'move', title: atTop ? 'Move bar to the bottom' : 'Move bar to the top', 'aria-label': 'Move bar', 'data-k': 'move', onclick: () => { atTop = !atTop; drawDock(); } }),
        h('button', { className: 'btn', 'data-k': 'done', onclick: stop }, 'Done')),
      h('div', { className: 'crumbs' },
        crumbs.length ? crumbs.flatMap((el, i) => [
          i ? h('i', {}, '›') : null,
          h('button', {
            'aria-current': String(el === cur), title: S.label(el),
            onclick: () => { const d = chain.at(-1); trail = []; for (let n = d; n && n !== el; n = n.parentElement) trail.push(n); aim(el, true); },
          }, S.label(el)),
        ]) : h('span', { className: 'hint' }, 'Point at something on the page.')),
      h('div', { className: 'row opts' },
        h('select', { 'aria-label': 'Match', 'data-k': 'match', title: 'What to match', onchange: (e) => { match = e.target.value; drawDock(); place(); } },
          h('option', { value: 'one', selected: match === 'one' }, 'Only this one'),
          h('option', { value: 'similar', selected: match === 'similar', disabled: !alike.length }, alike.length ? `All ${alike.length} similar` : 'No similar ones'),
          sized.length > 1 && h('option', { value: 'size', selected: match === 'size' }, `All ${sized.length} this size`)),
        h('select', { 'aria-label': 'Where', 'data-k': 'where', title: 'Where it applies', onchange: (e) => { where = e.target.value; drawDock(); } },
          h('option', { value: 'site', selected: where === 'site' }, 'On the whole site'),
          h('option', { value: 'page', selected: where === 'page' }, 'On this page only'),
          mode === 'hide' && h('option', { value: 'reload', selected: where === 'reload' }, 'Until I reload')),
        mode === 'hide' && h('label', { className: 'opt' + (cant ? ' cant' : ''), title: cant || `These won’t be downloaded any more:\n${files.join('\n')}` },
          h('input', { type: 'checkbox', className: 'sw', checked: !!cfg.block, disabled: !!cant, 'data-k': 'block', onchange: (e) => { cfg.block = e.target.checked; RG.send({ op: 'settings', patch: { block: cfg.block } }).catch((x) => toast(x.message)); } }), 'Don’t load it at all'),
        h('span', { className: 'grow' }),
        h('button', { className: 'btn go', 'data-k': 'go', disabled: !cur, onclick: act }, ask ? 'Use this' : mode === 'hide' ? 'Hide this' : mode === 'edit' ? 'Edit this' : 'Style this')),
      h('div', { className: 'keys' },
        h('span', {}, k('widen'), ' ', k('narrow'), ' bigger or smaller'),
        h('span', {}, k('similar'), ' similar'),
        h('span', {}, 'Hold ', k('pause'), ' to use the page'),
        h('span', {}, k('close'), ' done')),
    );
    if (focused) dock.querySelector(`[data-k="${focused}"]`)?.focus({ preventScroll: true });
  }

  function toast(text, actions = []) {
    toastEl?.remove();
    clearTimeout(toastTimer);
    toastEl = h('div', { className: `toast${atTop ? ' top' : ''}${panel ? ' solo' : ''}`, role: 'status' }, h('span', {}, text),
      actions.map(([name, fn]) => h('button', { onclick: () => { toastEl.remove(); fn(); } }, name)), actions.length ? null : h('span'));
    root.append(toastEl);
    toastTimer = setTimeout(() => toastEl.remove(), actions.length ? 7000 : 4000);
  }

  // ---- Acting ----
  function blockable(els) {
    const media = 'img,iframe,video,source,embed';
    const list = els.flatMap((el) => [...(el.matches(media) ? [el] : []), ...el.querySelectorAll(media)]);
    const out = new Set();
    for (const m of list.slice(0, 60)) {
      try {
        const u = new URL(m.currentSrc || m.src);
        if (/^https?:$/.test(u.protocol) && !/[*^|]/.test(u.pathname)) out.add(`||${u.host}${u.pathname}`);
      } catch { /* no address to block */ }
    }
    return [...out].slice(0, 20);
  }

  function describe(el) {
    const text = (el.innerText || el.getAttribute('alt') || el.getAttribute('aria-label') || el.title || '').replace(/\s+/g, ' ').trim();
    if (text) return text.length > 60 ? text.slice(0, 57) + '…' : text;
    if (el.localName === 'iframe') { try { return `Frame from ${new URL(el.src).hostname}`; } catch { return 'Embedded frame'; } }
    return ({ img: 'Image', svg: 'Icon', video: 'Video' })[el.localName] || S.label(el);
  }

  function target(type) {
    const sel = match === 'similar' && S.similar(cur) || match === 'size' && S.sizeSelector(cur) || S.unique(cur);
    return {
      id: RG.id(), type, sel, on: true, tag: cur.localName, auto: describe(cur), at: Date.now(),
      path: where === 'page' ? RG.pagePath(location.href) : '',
    };
  }

  let ask = null; // takes the next click, instead of the current tool
  const act = () => (!cur || panel || busy ? null : ask ? ask(cur) : mode === 'hide' ? hide() : openPanel().catch((e) => { busy = false; toast(`That didn’t work: ${e.message}`); }));

  async function thumb(el) {
    if (!cfg.thumbs) return;
    const b = el.getBoundingClientRect();
    root.classList.add('shot');
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wait = new Promise((r) => setTimeout(r, 500, {}));
      return (await Promise.race([RG.send({ op: 'thumb', rect: { x: b.x, y: b.y, w: b.width, h: b.height }, dpr: devicePixelRatio }), wait])).thumb;
    } catch { /* the preview is optional */ } finally { root.classList.remove('shot'); }
  }

  async function hide() {
    const el = cur;
    if (el === document.body || el === document.documentElement) return toast('That’s the whole page. Pick something smaller.');
    busy = true;
    try {
      const rule = target('hide');
      const targets = S.all(rule.sel);
      if (cfg.block && where === 'site') rule.block = blockable(targets);
      if (where !== 'reload') rule.thumb = await thumb(el);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        box.hidden = true;
        await Promise.race([
          Promise.all(targets.slice(0, 40).map((t) => t.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(9px)' }], { duration: 170, easing: 'ease-in' }).finished)),
          new Promise((r) => setTimeout(r, 300)),
        ]).catch(() => {});
      }
      if (where === 'reload') { E.temp.push(rule); undoStack.push(rule.id); E.render(); } else await save(rule);
      cur = null; trail = [];
      const n = targets.length;
      await new Promise((r) => setTimeout(r, 60));
      if (E.scrollLocked()) {
        toast('Hidden, but the page can’t scroll.', [['Unlock scrolling', async () => { await E.unlockScroll(); undoStack.push(null); }], ['Undo', undo]]);
      } else toast(n > 1 ? `Hid ${n} elements` : 'Hidden', [['Undo', undo]]);
    } catch (e) { toast(e.message); }
    busy = false;
    drawDock();
    place();
  }

  async function save(rule) {
    // Apply straight away instead of waiting for the storage event to come round.
    E.site = await RG.send({ op: 'add', key: E.key, rule });
    undoStack.push(null);
    E.render();
  }

  async function undo() {
    if (busy) return;
    busy = true;
    const last = undoStack.pop();
    let moved = true;
    try {
      if (last) E.temp = E.temp.filter((r) => r.id !== last);
      else { const res = await RG.send({ op: 'undo', key: E.key }); E.site = res.site; moved = res.moved; }
      E.render();
      toast(moved ? 'Undone' : 'Nothing to undo');
    } catch (e) { toast(e.message); }
    busy = false;
    place();
  }

  // ---- Editor panels ----
  const hex = (c) => {
    const m = c.match(/[\d.]+/g)?.map(Number);
    return m && m[3] !== 0 ? '#' + m.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('') : '#ffffff';
  };

  function existing(type) {
    const path = RG.pagePath(location.href);
    const fits = E.site.rules.filter((r) => r.type === type && RG.pathMatches(r.path, path) && E.valid(r.sel) && cur.matches(r.sel));
    return fits.find((r) => S.all(r.sel).length === 1) || (match === 'one' ? null : fits[0]);
  }

  async function openPanel(rule) {
    // A wrapper around a single picture: people mean the picture.
    if (mode === 'edit' && !rule && !(cur instanceof SVGElement) && !E.textNodes(cur).length) {
      const pics = [...cur.querySelectorAll('img,svg')].filter((x) => !x.ownerSVGElement);
      if (pics.length === 1) aim(pics[0]);
    }
    const saved = rule || existing(mode);
    if (saved) { // measure the untouched element
      busy = true;
      E.skip.add(saved.id);
      E.render();
      await E.settled();
      busy = false;
      if (!running) return;
    }
    const draft = saved ? structuredClone(saved) : target(mode);
    if (saved) draft.on = true;
    const el = cur;
    const fields = mode === 'edit' ? editFields(el, draft) : styleFields(el, draft);
    if (!fields) {
      E.skip.clear();
      E.render();
      return toast('There’s no text, image or link here. Try a different spot.');
    }
    const preview = () => { if (!panel) return; E.draft = draft; E.render(); place(); };
    const b = el.getBoundingClientRect();
    panel = h('section', { className: 'panel' + ((b.left + b.right) / 2 > innerWidth / 2 ? ' left' : ''), role: 'dialog', 'aria-label': TYPES[mode].name },
      h('header', {},
        h('div', { className: 'grow' }, h('h2', {}, mode === 'edit' ? 'Edit' : 'Style'), h('div', { className: 'who' }, S.all(draft.sel).length > 1 ? `${S.all(draft.sel).length} similar elements` : S.label(el))),
        h('button', { className: 'ib', icon: 'close', title: 'Cancel', 'aria-label': 'Cancel', onclick: cancel })),
      h('div', { className: 'body', oninput: preview, onchange: preview }, fields),
      h('footer', {},
        saved && h('button', { className: 'btn', onclick: async () => { E.site = await RG.send({ op: 'remove', key: E.key, ids: [saved.id] }); undoStack.push(null); cancel(); toast('Change removed', [['Undo', undo]]); } }, 'Remove change'),
        h('span', { className: 'grow' }),
        h('button', { className: 'btn', onclick: cancel }, 'Cancel'),
        h('button', { className: 'btn go', onclick: commit }, 'Save')));
    panel.commit = commit;
    panel.preview = preview;
    root.classList.add('panelled');
    root.append(panel);
    drawDock();
    preview();
    const first = panel.querySelector('textarea, .body input');
    first?.focus();
    if (first?.localName === 'textarea') first.select();

    async function commit() {
      const out = structuredClone(draft);
      if (out.parts) out.parts = out.parts.filter((p) => p.all || p.to !== p.from);
      if (out.parts?.[0]?.to.trim()) out.auto = out.parts[0].to.replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!(out.parts?.length || Object.keys(out.attrs || {}).length || out.image || Object.keys(out.css || {}).length || out.raw?.trim())) {
        if (!saved) { cancel(); return; }
        E.site = await RG.send({ op: 'remove', key: E.key, ids: [saved.id] });
        undoStack.push(null);
        cancel();
        return toast('Change removed', [['Undo', undo]]);
      }
      try {
        await save(out);
        closePanel();
        toast(TYPES[mode].done, [['Undo', undo]]);
      } catch (e) { toast(e.message); }
    }
  }

  function cancel() { closePanel(); }
  function closePanel() {
    E.skip.clear();
    E.draft = null;
    E.fontDraft = E.setDraft = null;
    E.themeDraft = undefined;
    E.render();
    if (!panel) return;
    // Removing a focused field fires "change", so forget the panel before removing it.
    const old = panel;
    panel = null;
    old.remove();
    if (siteTool) { siteTool = null; return stop(); }
    root.classList.remove('panelled');
    el$('.shield').focus({ preventScroll: true });
    drawDock();
    place();
  }

  function editFields(el, draft) {
    const out = [];
    const nodes = el.localName === 'svg' ? [] : E.textNodes(el);
    const all = draft.parts?.find((p) => p.all);
    if (all) {
      out.push(textField('Text', all));
    } else if (nodes.length) {
      const old = draft.parts || [];
      draft.parts = nodes.slice(0, 12).map((n, i) => {
        const from = E.originalText(n).trim();
        return { i, from, to: (old.find((p) => p.i === i && p.from === from) || old.find((p) => p.from === from) || old.find((p) => p.i === i))?.to ?? from };
      });
      draft.parts.forEach((p, i) => out.push(textField(nodes.length > 1 ? `Text ${i + 1}` : 'Text', p)));
      if (nodes.length > 12) out.push(h('p', { className: 'hint' }, 'Showing the first 12 pieces of text. Pick a smaller part to edit the rest.'));
    }
    if (el.localName === 'a' && el.hasAttribute('href')) out.push(attrField('Link', 'href'));
    if (el.matches('input,textarea') && el.hasAttribute('placeholder')) out.push(attrField('Placeholder', 'placeholder'));

    const bg = getComputedStyle(el).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];
    const kind = el.localName === 'img' ? 'img' : el.localName === 'svg' ? 'svg' : bg ? 'bg' : null;
    if (kind) out.push(...imageFields(el, draft, kind, bg));
    return out.length ? out : null;

    function textField(name, p) {
      return h('label', { className: 'field' }, h('span', {}, name),
        h('textarea', { rows: Math.min(6, Math.ceil(p.to.length / 38) || 1), value: p.to, oninput: (e) => { p.to = e.target.value; } }));
    }
    function attrField(name, a) {
      const now = E.originalAttr(el, a) || '';
      return h('label', { className: 'field' }, h('span', {}, name),
        h('input', {
          value: draft.attrs?.[a] ?? now, spellcheck: false, oninput: (e) => {
            draft.attrs = { ...draft.attrs };
            if (e.target.value === now) delete draft.attrs[a]; else draft.attrs[a] = e.target.value;
          },
        }));
    }
  }

  function imageFields(el, draft, kind, bg) {
    const b = el.getBoundingClientRect();
    const was = kind === 'img' ? el.currentSrc || el.src : kind === 'bg' ? bg : RG.svgUrl(new XMLSerializer().serializeToString(el).replaceAll('currentColor', hex(getComputedStyle(el).color)));
    const view = h('div', { className: 'preview', role: 'img', 'aria-label': 'Preview' });
    const status = h('span', { className: 'hint' });
    const show = () => {
      view.style.backgroundImage = `url("${(draft.image?.src || was).replace(/["\\\n]/g, encodeURIComponent)}")`;
      status.textContent = draft.image?.name || '';
    };
    const input = h('textarea', { rows: 2, spellcheck: false, placeholder: 'Paste an image address or SVG code' });
    const fit = h('select', { onchange: () => { if (draft.image) draft.image.fit = fit.value; } },
      [['contain', 'Fit inside the same space'], ['cover', 'Fill the space and crop'], ['width', 'Keep the width'], ['height', 'Keep the height'], ['natural', 'Use the image’s own size']]
        .filter(([v]) => kind !== 'svg' || v === 'contain' || v === 'cover')
        .map(([v, t]) => h('option', { value: v, selected: v === draft.image?.fit }, t)));
    const use = (src, name) => {
      if (src) draft.image = { kind, src, name: name || '', fit: fit.value, w: Math.round(b.width), h: Math.round(b.height) };
      else delete draft.image;
      show();
    };
    if (draft.image && !draft.image.src.startsWith('data:')) input.value = draft.image.src;
    input.addEventListener('input', () => {
      const v = input.value.trim();
      use(RG.isSvgCode(v) ? RG.svgUrl(v.replaceAll('currentColor', hex(getComputedStyle(el).color))) : RG.safeUrl(v));
    });
    const load = (f) => {
      if (!f?.type.startsWith('image/')) return toast('That file isn’t an image.');
      if (f.size > 5e6) return toast('That image is over 5 MB. Pick a smaller one.');
      const r = new FileReader();
      r.onload = () => { if (!panel) return; input.value = ''; use(r.result, f.name); panel.preview(); };
      r.readAsDataURL(f);
    };
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { if (file.files[0]) load(file.files[0]); file.value = ''; } });
    view.addEventListener('dragover', (e) => { e.preventDefault(); view.classList.add('drop'); });
    view.addEventListener('dragleave', () => view.classList.remove('drop'));
    view.addEventListener('drop', (e) => { e.preventDefault(); view.classList.remove('drop'); load(e.dataTransfer.files[0]); });
    show();
    return [
      h('div', { className: 'field' }, h('span', {}, kind === 'bg' ? 'Background image' : kind === 'svg' ? 'Icon' : 'Image'), view, input),
      h('div', { className: 'row' }, h('button', { className: 'btn', onclick: () => file.click() }, 'Choose a file'), file, status),
      h('label', { className: 'field' }, h('span', {}, 'Size'), fit),
    ];
  }

  // ---- Whole-site panels ----
  function sitePanel(title, about) {
    const body = h('div', { className: 'body' });
    const foot = h('footer', {});
    panel = h('section', { className: 'panel wide', role: 'dialog', 'aria-label': title },
      h('header', {}, h('div', { className: 'grow' }, h('h2', {}, title), h('div', { className: 'who' }, about)),
        h('button', { className: 'ib', icon: 'close', title: 'Close', 'aria-label': 'Close', onclick: closePanel })), body, foot);
    panel.commit = () => {};
    root.classList.add('panelled', 'sitewide');
    root.append(panel);
    drawDock();
    return { body, foot, mine: panel };
  }

  async function openFonts(msg) {
    const { body, foot, mine } = sitePanel('Fonts', 'Swap fonts here or on every site');
    // Look at the page as it is without our own swaps.
    E.noFonts = true;
    E.render();
    let used;
    try { used = RGFonts.scan(); } finally { E.noFonts = false; E.render(); }
    let index = null, problem = '';
    RG.send({ op: 'fontList' }).then((l) => { index = l; }, (e) => { problem = e.message; }).then(() => { if (panel === mine) panel.refresh?.(); });

    const here = (from) => (E.site.fonts || []).find((f) => f.from === from);
    const everywhere = (from) => (E.everywhere.fonts || []).find((f) => f.from === from);
    const swapFor = (from) => { const f = here(from) || everywhere(from); return f?.on ? f : null; };
    // swap: { from, to, on }, or null to forget the one saved for that font.
    async function store(from, swap, all) {
      const list = ((all ? E.everywhere : E.site).fonts || []).filter((f) => f.from !== from);
      const next = await RG.send({ op: 'fonts', key: all ? '*' : E.key, fonts: swap ? [...list, swap] : list });
      if (all) E.everywhere = next; else E.site = next;
      E.fontDraft = null;
      E.render();
    }
    const percent = (n) => (n > 0 && n < 0.01 ? 'under 1%' : `${Math.round(n * 100)}%`);
    const asked = msg?.font && used.find((f) => f.name === msg.font && !f.generic);
    if (asked) choose(asked); else overview();

    function overview() {
      E.fontDraft = null;
      E.render();
      panel.refresh = null;
      panel.commit = () => {};
      body.replaceChildren(
        h('div', { className: 'items', style: 'max-height:none' }, used.map((f) => {
          const now = swapFor(f.name);
          // A keyword like "sans-serif" has no name of its own to take over.
          return h('button', { className: 'item', disabled: f.generic || !f.count, onclick: () => choose(f) },
            h('b', {}, f.name === '*' ? 'All text' : f.name), h('small', {}, f.name === '*' ? '' : `${percent(f.share)} of text`),
            h('small', { className: 'wide' + (now ? ' good' : '') }, now ? `Now ${now.to}${now === here(f.name) ? '' : ', on every site'}` : f.generic ? 'Set by your browser. Use “All text” to change it.' : f.name === '*' ? 'Everything except code and icons' : f.scripts.join(', ')));
        })));
      foot.replaceChildren(h('span', { className: 'grow' }), h('button', { className: 'btn go', onclick: closePanel }, 'Done'));
    }

    function choose(info) {
      const saved = swapFor(info.name);
      let to = saved?.to || '', src = saved?.src, all = !!saved && saved !== here(info.name);
      const scope = h('select', { 'aria-label': 'Where to use it', onchange: (e) => { all = e.target.value === 'all'; if (to) save.disabled = false; } }, h('option', { value: 'site', selected: !all }, 'On this site'), h('option', { value: 'all', selected: all }, 'On every site'));
      const search = h('input', { type: 'search', placeholder: 'Search fonts', 'aria-label': 'Search fonts', oninput: list });
      const source = h('select', { 'aria-label': 'Where fonts come from', onchange: list }, [['', 'All fonts'], ['google', 'Google Fonts'], ['fontshare', 'Fontshare'], ['mine', 'Your fonts']].map(([v, n]) => h('option', { value: v }, n)));
      const file = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2', multiple: true, hidden: true, onchange: () => addFiles([...file.files]) });
      const items = h('div', { className: 'items', style: 'max-height:240px' });
      const report = h('div', { className: 'report', role: 'status' });
      const save = h('button', {
        className: 'btn go', disabled: true, onclick: async () => {
          try { await store(info.name, { from: info.name, to, src, on: true }, all); if (all && here(info.name)) await store(info.name, null, false); if (panel === mine) overview(); toast('Font changed'); } catch (e) { toast(e.message); }
        },
      }, 'Save');
      body.replaceChildren(h('div', {}, h('b', {}, info.name === '*' ? 'Replace all text' : `Replace ${info.name}`), h('p', { className: 'hint' }, `This page uses ${info.scripts.join(', ') || 'symbols only'}.`)),
        h('div', { className: 'field' }, h('div', { className: 'row' }, search, source)), items,
        h('div', { className: 'row' }, h('button', { className: 'btn', onclick: () => file.click() }, 'Add a font file'), h('span', { className: 'quiet' }, 'TTF, OTF, WOFF or WOFF2'), file), report);
      foot.replaceChildren(saved ? h('button', { className: 'btn', onclick: async () => { try {
        // Switched off here, so a swap for every site stays away from this one.
        await store(info.name, everywhere(info.name) ? { ...everywhere(info.name), on: false } : null, false);
        if (panel === mine) overview();
      } catch (e) { toast(e.message); } } }, 'Original') : '',
        h('span', { className: 'grow' }), scope, h('button', { className: 'btn', onclick: overview }, 'Back'), save);
      panel.refresh = list;
      panel.commit = () => { if (!save.disabled) save.click(); };
      list();
      report.hidden = !to;
      if (to) report.replaceChildren(h('b', {}, `Now using ${to}`));
      search.focus();

      function list() {
        if (!index) { items.replaceChildren(h('p', { className: 'hint', style: 'padding:6px' }, problem || 'Loading fonts…')); return; }
        const q = search.value.trim().toLowerCase();
        const found = index.filter((f) => f.n.toLowerCase().includes(q) && (!source.value || (f.src || 'google') === source.value)).map((f) => ({ f, c: RGFonts.check(info, f) }));
        // Fonts that can show every letter come first; the list is already in order of popularity.
        found.sort((a, b) => b.f.n.toLowerCase().startsWith(q) - a.f.n.toLowerCase().startsWith(q) || a.c.missing.length - b.c.missing.length);
        items.replaceChildren(...(found.length ? found.slice(0, 60).map(({ f, c }) => h('button', { className: 'item', 'aria-pressed': String(f.n === to && f.src === src), onclick: () => tryOn(f) },
          h('b', {}, f.n), h('small', {}, f.src === 'fontshare' ? `${f.c}, Fontshare` : f.c), h('small', { className: `wide ${!c.sure ? '' : c.ok ? 'good' : 'warn'}` }, !c.sure ? 'Try it to check its letters' : c.ok ? 'Works with this page' : `No ${c.missing.join(', ')}`)))
          : [h('p', { className: 'hint', style: 'padding:6px' }, source.value === 'mine' && !q ? 'You haven’t added any yet.' : 'No font has that name.')]));
      }

      async function addFiles(files) {
        file.value = '';
        try {
          let family = '';
          for (const f of files) {
            if (f.size > 20e6) throw new Error(`${f.name} is over 20 MB. Pick a smaller one.`);
            const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
            family = (await RG.send({ op: 'addFont', data, name: f.name })).family;
          }
          E.forgetFaces();
          index = await RG.send({ op: 'fontList' });
          if (panel !== mine || !family) return;
          search.value = '';
          source.value = 'mine';
          list();
          await tryOn(index.find((f) => f.src === 'mine' && f.n === family));
        } catch (e) { toast(e.message || 'That file couldn’t be read.'); }
      }

      async function tryOn(f) {
        const top = items.scrollTop;
        to = f.n;
        src = f.src;
        list();
        items.scrollTop = top;
        save.disabled = true;
        report.hidden = false;
        report.replaceChildren(h('b', {}, `Loading ${f.n}…`));
        const text = [...info.chars].filter((c) => /[\p{L}\p{N}]/u.test(c)).slice(0, 80).join('') || 'abc';
        try {
          E.fontDraft = null;
          E.noFonts = true;
          E.render();
          const old = info.name === '*' ? 0 : RGFonts.width(`100px "${info.name}"`, text);
          E.noFonts = false;
          E.fontDraft = { from: info.name, to: f.n, src: f.src, on: true };
          E.render();
          await E.fontsReady;
          const lost = RGFonts.missingLetters(info, await E.faces(E.fontDraft), E.inRange, info.name === '*' ? `Retouch ${f.n}` : info.name);
          if (to !== f.n || src !== f.src || panel !== mine) return;
          const c = RGFonts.check(info, f);
          const grow = old ? Math.round((RGFonts.width(`100px "${info.name}"`, text) / old - 1) * 100) : 0;
          report.replaceChildren(
            h('b', { className: c.ok && !lost.length ? 'good' : 'warn' }, c.ok && !lost.length ? 'Has every letter on this page' : c.missing.length ? `Has no ${c.missing.join(' or ')} letters` : `Missing ${lost.length} letters: ${lost.slice(0, 12).join(' ')}`),
            ...(c.ok && !lost.length ? [] : [h('span', {}, 'Those letters will show in one of the site’s backup fonts.')]),
            ...c.notes.map((n) => h('span', {}, n + '.')),
            ...(Math.abs(grow) >= 3 ? [h('span', {}, `About ${Math.abs(grow)}% ${grow > 0 ? 'wider' : 'narrower'}, so lines may break differently.`)] : []));
          save.disabled = false;
        } catch (e) {
          E.noFonts = false;
          if (to === f.n && panel === mine) report.replaceChildren(h('b', { className: 'warn' }, e.message));
        }
      }
    }
  }

  function saveFile(blob, name) {
    const url = URL.createObjectURL(blob);
    h('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      // Plain http pages have no clipboard API.
      const t = h('textarea', { value: text, style: 'position:fixed;opacity:0' });
      root.append(t);
      t.select();
      const ok = document.execCommand('copy');
      t.remove();
      if (!ok) toast('Chrome blocked copying.');
      return ok;
    }
  }

  // Light-coloured icons need a dark tile to be seen on.
  function paleIcon(code) {
    const cols = [...code.matchAll(/(?:fill|stroke|stop-color)\s*[=:]\s*["']?\s*(#[\da-f]{3,8}\b|rgba?\([^)]*\)|white\b)/gi)].map((m) => m[1]);
    if (!cols.length || /currentcolor/i.test(code)) return false;
    return cols.every((c) => {
      if (/^white/i.test(c)) return true;
      const n = c[0] === '#' ? (c.length < 6 ? [...c.slice(1, 4)].map((x) => parseInt(x + x, 16)) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))) : c.match(/[\d.]+/g).map(Number);
      return n[0] * 0.3 + n[1] * 0.59 + n[2] * 0.11 > 205;
    });
  }

  async function openIcons() {
    const { body, foot, mine } = sitePanel('Icons', 'Copy or download what this site uses');
    body.append(h('p', { className: 'hint' }, 'Looking for icons…'));
    const [here, before] = await Promise.all([RGIcons.collect(), RG.send({ op: 'collected', key: E.key })]);
    if (panel !== mine) return;
    const keys = new Set(before.icons.map((i) => i.key));
    const icons = [...before.icons, ...here.icons.filter((i) => !keys.has(i.key))];
    const packs = [...new Set([...here.packs, ...icons.map((i) => i.pack).filter(Boolean)])];
    let how = 'copy';
    const use = async (i) => {
      if (how === 'save') saveFile(new Blob([i.code], { type: 'image/svg+xml' }), `${i.name}.svg`);
      else if (await copy(i.code)) toast(`Copied ${i.name}`);
    };
    const grid = h('div', { className: 'grid' });
    const show = (q = '') => grid.replaceChildren(...icons.filter((i) => `${i.name} ${i.pack}`.toLowerCase().includes(q))
      .map((i) => h('button', { className: `tile${paleIcon(i.code) ? ' pale' : ''}`, title: i.pack ? `${i.name}, from ${i.pack}` : i.name, onclick: () => use(i) }, RGIcons.draw(i.code), h('span', {}, i.name))));
    show();
    const collect = async (on) => {
      try {
        await RG.send({ op: 'collect', key: E.key, on });
        closePanel();
        if (!on) E.pick({ mode: 'icons' });
      } catch (e) { toast(e.message); }
    };
    body.replaceChildren(...[
      packs.length ? h('p', {}, h('b', {}, 'Icon packs here: '), packs.join(', ')) : null,
      here.packs.some((p) => p.endsWith('(a font)')) ? h('p', { className: 'hint' }, 'Icons drawn with a font can’t be saved as SVG. Get them from the pack’s own site.') : null,
      icons.length ? h('div', { className: 'row' },
        h('input', { type: 'search', className: 'grow find', placeholder: `Search ${icons.length} icons`, 'aria-label': 'Search icons', oninput: (e) => show(e.target.value.trim().toLowerCase()) }),
        h('select', { 'aria-label': 'When I click an icon', onchange: (e) => { how = e.target.value; } }, h('option', { value: 'copy' }, 'Click to copy'), h('option', { value: 'save' }, 'Click to download'))) : null,
      icons.length ? grid : h('p', { className: 'hint' }, 'No SVG icons on this page.'),
      h('div', { className: 'report' },
        h('b', {}, before.on ? `Collecting: ${before.count} icons from ${before.pages.length} pages` : 'Want more than this page?'),
        h('span', {}, before.on ? 'Keep browsing this site. New icons are added as you go.' : before.count ? `You collected ${before.count} icons from ${before.pages.length} pages. They’re included above.` : 'Start collecting, then browse the site. Icons from every page you open are added.'),
        h('div', { className: 'row' }, h('button', { className: 'btn go', onclick: () => collect(!before.on) }, before.on ? 'Stop collecting' : before.count ? 'Collect more' : 'Start collecting'),
          before.count ? h('button', { className: 'btn', onclick: async () => { try { await RG.send({ op: 'forgetIcons', key: E.key }); closePanel(); } catch (e) { toast(e.message); } } }, 'Clear collected') : null)),
      icons.length ? h('p', { className: 'hint' }, 'Check the icon pack’s license before using these in your own work.') : null,
    ].filter(Boolean));
    foot.replaceChildren(h('span', { className: 'grow' }), h('button', { className: 'btn', onclick: closePanel }, 'Done'),
      icons.length ? h('button', { className: 'btn go', onclick: () => saveFile(RGIcons.zip(icons.map((i) => ({ name: `${i.name}.svg`, text: i.code }))), `${E.key.replace(/\W+/g, '-')}-icons.zip`) }, `Download all ${icons.length}`) : '');
  }

  // ---- Site design: what the site uses, and changing it ----
  // Hue and strength for greys, then the hue for colours.
  const PALETTES = { Paper: [40, 0.45, 18], Rose: [345, 0.4, 340], Ocean: [205, 0.4, 205], Forest: [140, 0.25, 150], Grape: [265, 0.35, 270], Grey: [0, 0, null] };
  const toHsl = (c) => {
    const [r, g, b] = RGRecolor.rgba(c).map((n) => n / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
    return [d ? d / (1 - Math.abs(2 * l - 1)) : 0, l, d];
  };
  const fromHsl = (a, s, l) => RGRecolor.hex(RGRecolor.rgba(`hsl(${Math.round(a)} ${Math.round(s * 100)}% ${Math.round(l * 1000) / 10}%)`));
  function tinted(from, role, [hue, strength, accent]) {
    const [s, l, d] = toHsl(from);
    if (d > 0.18) return accent === null ? fromHsl(0, 0, l) : fromHsl(accent, s, l);
    // Pure white can't hold a tint, so light backgrounds move down a little and keep their order.
    return fromHsl(hue, strength, role === 'bg' && l > 0.5 ? l * 0.965 : l);
  }

  async function openInfo() {
    const { body, foot, mine } = sitePanel('Site design', E.key);
    // Describe the site itself, without our changes.
    E.original = true;
    E.render();
    await E.settled();
    let look, fonts, parts;
    try { look = RGInfo.scan(); parts = RGParts.scan(); fonts = RGFonts.scan().slice(1); } finally { E.original = false; E.render(); }
    body.append(h('p', { className: 'hint' }, 'Reading the page…'));
    const [tech, icons] = await Promise.all([RG.send({ op: 'tech' }).catch(() => ({ names: [] })), RGIcons.collect().catch(() => ({ icons: [], packs: [] }))]);
    if (panel !== mine) return;

    const blank = () => ({ colors: [], radius: 1, size: 1, flat: false });
    const start = JSON.stringify(RG.cleanTheme(E.site.theme));
    let draft = structuredClone(E.site.theme) || blank();
    const changed = () => JSON.stringify(RG.cleanTheme(draft)) !== start;
    let frame = 0;
    const preview = () => {
      save.disabled = !changed();
      frame ||= requestAnimationFrame(() => { frame = 0; if (panel === mine) { E.themeDraft = RG.cleanTheme(draft); E.render(); } });
    };
    const store = async () => { if (changed()) E.site = await RG.send({ op: 'theme', key: E.key, theme: draft }); };
    const save = h('button', { className: 'btn go', disabled: true, onclick: async () => { try { await store(); closePanel(); } catch (e) { toast(e.message); } } }, 'Save');
    panel.commit = () => save.click();
    // Other panels replace this one, so keep what was changed here.
    const leave = async (msg) => { try { await store(); closePanel(); E.pick(msg); } catch (e) { toast(e.message); } };

    // Colours changed earlier stay listed, even if this page doesn't use them.
    const groups = [['bg', 'Backgrounds', look.backgrounds], ['text', 'Text', look.text], ['line', 'Borders', look.lines]]
      .map(([role, name, list]) => [role, name, [...new Set([...list.map((x) => x.value), ...draft.colors.filter((c) => c.role === role).map((c) => c.from)])]]);
    const colorOf = (role, from) => draft.colors.find((c) => c.role === role && c.from === from)?.to;
    const setColor = (role, from, to) => {
      draft.colors = draft.colors.filter((c) => c.role !== role || c.from !== from);
      if (to && to !== from) draft.colors.push({ role, from, to });
    };
    function chip(role, name, from) {
      const now = colorOf(role, from) || from;
      const input = h('input', { type: 'color', value: now, title: 'Change this colour', 'aria-label': `${name} ${from}, change` });
      const code = h('button', { title: 'Copy', onclick: async () => { if (await copy(input.value)) toast(`Copied ${input.value}`); } }, now);
      const back = h('button', { className: 'ib', icon: 'undo', title: `Back to ${from}`, 'aria-label': `Back to ${from}`, hidden: now === from, onclick: () => { input.value = from; use(); } });
      const wrap = h('span', { className: `chip${now === from ? '' : ' set'}` }, input, code, back);
      const use = () => {
        setColor(role, from, input.value);
        code.textContent = input.value;
        back.hidden = input.value === from;
        wrap.classList.toggle('set', input.value !== from);
        preview();
      };
      input.addEventListener('input', use);
      return wrap;
    }
    const part = (name, ...content) => h('div', { className: 'field' }, h('span', {}, name), ...content);
    const palette = (p) => { for (const [role, , list] of groups) for (const from of list) setColor(role, from, tinted(from, role, p)); draw(); preview(); };
    const slide = (name, value, o, show, use, note) => {
      const out = h('output', {}, show(value));
      const input = h('input', { type: 'range', 'aria-label': name, ...o, oninput: () => { const v = Number(input.value); out.textContent = show(v); use(v); preview(); } });
      input.value = value; // after min, max and step, or it gets rounded to the wrong range
      return h('div', { className: 'slide' }, h('span', {}, name), input, out, h('div', { className: 'quiet' }, note));
    };
    const corners = [...look.corners.map((c) => c.value), look.pills ? 'fully round' : null].filter(Boolean);
    const sizes = look.sizes.map((x) => x.value).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

    function draw() {
      const at = body.scrollTop;
      body.replaceChildren(
        part('Built with', h('p', {}, tech.names.join(', ') || 'Nothing recognised')),
        part('Palettes', h('div', { className: 'pals' }, Object.entries(PALETTES).map(([name, p]) => h('button', { onclick: () => palette(p) },
          h('i', { style: `background:linear-gradient(90deg,${fromHsl(p[0], p[1], 0.92)} 50%,${p[2] === null ? '#777' : fromHsl(p[2], 0.6, 0.45)} 50%)` }), name)))),
        part('Components', h('div', {}, h('button', { className: 'btn', onclick: () => leave({ mode: 'sets' }) }, 'Ready-made sets')), h('div', { className: 'pals' }, parts.map((k) => h('button', { onclick: () => leave({ mode: 'parts', kind: k.id }) }, `${k.name} `, h('small', { className: 'quiet' }, String(k.groups[0].all ? k.groups[0].els.length : k.groups.reduce((n, g) => n + g.els.length, 0))))),
          h('button', { title: 'Click one on the page and Retouch finds the rest', onclick: () => leave({ mode: 'parts', kind: 'bubble' }) }, 'Chat bubbles'))),
        ...groups.filter(([, , list]) => list.length).map(([role, name, list]) => part(name, h('div', { className: 'chips' }, list.map((c) => chip(role, name, c))))),
        slide('Corners', draft.radius, { min: 0, max: 3, step: 0.25 }, (v) => (v === 1 ? 'Original' : v ? `${v}×` : 'Square'), (v) => { draft.radius = v; },
          corners.length ? `This page uses ${corners.join(', ')}.` : 'This page has no rounded corners to change.'),
        slide('Text size', draft.size, { min: 0.8, max: 1.6, step: 0.05 }, (v) => (v === 1 ? 'Original' : `${Math.round(v * 100)}%`), (v) => { draft.size = v; },
          `This page uses ${sizes.join(', ')}.`),
        h('label', { className: 'check' }, h('input', { type: 'checkbox', className: 'sw', checked: draft.flat, onchange: (e) => { draft.flat = e.target.checked; preview(); } }),
          h('span', {}, h('b', {}, 'Remove shadows'), h('small', {}, look.shadows.length ? 'Makes cards and menus flat.' : 'This page has none right now.'))),
        part('Fonts', h('div', { className: 'chips' }, fonts.map((f) => h('button', { className: 'btn', disabled: f.generic, title: f.generic ? 'Set by your browser' : 'Swap this font', onclick: () => leave({ mode: 'fonts', font: f.name }) },
          `${f.name} ${[...f.weights].sort((a, b) => a - b).join(', ')}`)))),
        part('Icons', h('p', {}, `${icons.packs.join(', ') || 'No known pack'}. ${icons.icons.length} SVG icon${icons.icons.length === 1 ? '' : 's'} on this page. `,
          h('button', { className: 'linky', style: 'margin:0', onclick: () => leave({ mode: 'icons' }) }, 'Get them'))),
        h('p', { className: 'quiet' }, 'Colours are read from this page and change on the whole site. “Built with” is a best guess, because some sites hide it.'));
      body.scrollTop = at;
    }
    draw();
    foot.replaceChildren(h('button', { className: 'btn', onclick: () => { draft = blank(); draw(); preview(); } }, 'Reset all'), h('span', { className: 'grow' }),
      h('button', { className: 'btn', onclick: closePanel }, 'Cancel'), save);
  }

  // ---- Tab and behaviour ----
  function emojiIcon(text) {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), x = c.getContext('2d');
    x.font = `${[...text].length > 1 && /^[\w]+$/.test(text) ? 40 : 52}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    // Letters have no colour of their own; grey reads on light and dark tabs.
    x.fillStyle = '#8a8f99';
    x.fillText(text, 32, 36);
    return c.toDataURL('image/png');
  }
  async function fileIcon(file) {
    if (file.type === 'image/svg+xml') return RG.svgUrl(await file.text());
    const img = await createImageBitmap(file), k = Math.min(1, 64 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  // Everything in one style, on this site or on all of them.
  async function openSets() {
    const { body, foot, mine } = sitePanel('Ready-made sets', 'One style for buttons, fields, lists and more');
    const here = E.site.tweaks?.set || '', all = cfg.set || '';
    const scope = h('select', { 'aria-label': 'Where', onchange: () => draw() }, [['here', 'On this site'], ['all', 'On every site']].map(([v, n]) => h('option', { value: v }, n)));
    if (!here && all) scope.value = 'all';
    const first = (here || all).replace('off', '');
    let id = first.split(' ')[0], own = / own$/.test(first);
    const value = () => (id ? id + (own ? ' own' : '') : '');
    const preview = () => { E.setDraft = value(); E.render(); draw(); };
    const save = h('button', { className: 'btn go', onclick: async () => {
      try {
        let mine = '';
        if (scope.value === 'all') { cfg = await RG.send({ op: 'settings', patch: { set: value() } }); } else mine = value() || (cfg.set ? 'off' : '');
        if (mine !== (E.site.tweaks?.set || '')) E.site = await RG.send({ op: 'tweaks', key: E.key, patch: { set: mine } });
        closePanel();
      } catch (e) { toast(e.message); }
    } }, 'Save');
    panel.commit = () => save.click();
    function draw() {
      if (panel !== mine) return;
      const sample = (s) => {
        const [bg, ink] = s.main[0], [bg2, ink2] = s.quiet[0], r = s.button['border-radius'];
        return h('span', { className: 'demo', 'aria-hidden': 'true' }, h('b', { style: `background:${bg};color:${ink};border-radius:${r}` }, 'Save'), h('b', { style: `background:${bg2};color:${ink2};border-radius:${r}` }, 'Cancel'));
      };
      body.replaceChildren(
        h('div', { className: 'sets' }, Object.entries(RGSets.SETS).map(([k, s]) => h('button', { 'aria-pressed': String(k === id), onclick: () => { id = k; preview(); } }, sample(s), h('span', {}, s.name))),
          h('button', { 'aria-pressed': String(!id), onclick: () => { id = ''; preview(); } }, h('span', { className: 'demo', 'aria-hidden': 'true' }), h('span', {}, 'Original'))),
        h('label', { className: 'check' }, h('input', { type: 'checkbox', className: 'sw', checked: own, disabled: !id, onchange: (e) => { own = e.target.checked; preview(); } }),
          h('span', {}, h('b', {}, 'Keep the site’s colour'), h('small', {}, 'Takes the shapes from the set and the main colour from the site.'))),
        h('p', { className: 'quiet' }, scope.value === 'all' ? 'Sites where you chose something else keep it.' : 'You can still adjust each part under Components.'));
    }
    draw();
    foot.replaceChildren(scope, h('span', { className: 'grow' }), h('button', { className: 'btn', onclick: closePanel }, 'Cancel'), save);
  }

  function openTweaks() {
    const { body, foot, mine } = sitePanel('Tab and behaviour', E.key);
    // Every control saves by itself; Undo in the popup takes the last one back.
    const set = async (patch) => {
      try { E.site = await RG.send({ op: 'tweaks', key: E.key, patch }); E.render(); if (panel === mine) draw(); } catch (e) { toast(e.message); }
    };
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { try { if (file.files[0]) await set({ icon: await fileIcon(file.files[0]) }); } catch { toast('That picture couldn’t be read.'); } } });
    const useIcon = async (v) => {
      v = v.trim();
      if (!v) return;
      if (/^(https?:|data:image\/)/.test(v)) return set({ icon: v });
      if ([...new Intl.Segmenter().segment(v)].length <= 2) return set({ icon: emojiIcon(v) });
      toast('Use an emoji, one or two letters, or an image address.');
    };
    function draw() {
      const t = E.site.tweaks || {};
      body.replaceChildren(
        h('label', { className: 'field' }, h('span', {}, 'Tab name'), h('input', { value: t.title || '', placeholder: RGTweaks.realTitle(), 'aria-label': 'Tab name', onchange: (e) => set({ title: e.target.value }) }),
          h('small', { className: 'quiet' }, 'Write {title} where the site’s own name should go. Leave empty for the original.')),
        h('div', { className: 'field' }, h('span', {}, 'Tab icon'),
          h('div', { className: 'row' }, t.icon ? h('img', { onerror: (e) => { e.target.hidden = true; }, src: t.icon, alt: 'Your icon', width: 24, height: 24 }) : '',
            h('input', { className: 'grow', placeholder: 'Emoji or image address', 'aria-label': 'Tab icon', onchange: (e) => useIcon(e.target.value) }),
            h('button', { className: 'btn', onclick: () => file.click() }, 'Choose file')),
          t.icon ? h('div', {}, h('button', { className: 'linky', style: 'margin:0', onclick: () => set({ icon: '' }) }, 'Use the original icon')) : ''),
        RGDrops.works ? h('label', { className: 'field' }, h('span', {}, 'Dropdowns'), h('select', { onchange: (e) => set({ drops: e.target.value }) },
          [['', `As in Settings (${cfg.drops ? 'match the site' : 'original'})`], ['on', 'Match the site'], ['off', 'Original']].map(([v, name]) => h('option', { value: v, selected: v === (t.drops || '') }, name))),
        h('small', { className: 'quiet' }, 'Gives plain dropdowns and their lists this site’s colours, font and corners.')) : '',
        h('label', { className: 'field' }, h('span', {}, 'Open links in a new tab'), h('select', { onchange: (e) => set({ newTab: e.target.value }) },
          [['', 'As the site decides'], ['away', 'Links to other sites'], ['all', 'All links']].map(([v, name]) => h('option', { value: v, selected: v === (t.newTab || '') }, name)))),
        ...Object.entries(RG.TWEAKS).map(([k, [name, about]]) => h('label', { className: 'check' }, h('input', { type: 'checkbox', className: 'sw', checked: !!t[k], onchange: (e) => set({ [k]: e.target.checked }) }),
          h('span', {}, h('b', {}, name), h('small', {}, about)))), file);
    }
    draw();
    foot.replaceChildren(h('span', { className: 'grow' }), h('button', { className: 'btn go', onclick: closePanel }, 'Done'));
  }

  // Saved looks: a style kept by name, to use again on any site.
  function lookFields(el, draft) {
    const name = h('input', { placeholder: 'Name this look', 'aria-label': 'Name this look', className: 'grow', maxLength: 60 });
    const keep = async () => {
      const css = { ...draft.css }, raw = draft.raw.trim();
      if (!Object.keys(css).length && !raw) return toast('Change something first, then save the look.');
      const label = name.value.trim() || `Look ${cfg.looks.length + 1}`;
      try {
        cfg = await RG.send({ op: 'settings', patch: { looks: [...cfg.looks.filter((l) => l.name !== label), { name: label, css, raw }] } });
        name.value = '';
        toast(`Saved the look “${label}”`);
      } catch (e) { toast(e.message); }
    };
    const out = [h('div', { className: 'field' }, h('span', {}, 'Keep this style'), h('div', { className: 'row' }, name, h('button', { className: 'btn', onclick: keep }, 'Save look')))];
    if (cfg.looks.length) {
      out.unshift(h('label', { className: 'field' }, h('span', {}, 'Use a saved look'), h('select', {
        onchange: (e) => {
          const l = cfg.looks[e.target.value];
          if (!l) return;
          draft.css = { ...l.css };
          draft.raw = l.raw;
          panel.querySelector('.body').replaceChildren(...styleFields(el, draft));
          panel.preview();
        },
      }, h('option', { value: '' }, 'Choose one'), cfg.looks.map((l, i) => h('option', { value: String(i) }, l.name)))));
    }
    return out;
  }

  // One control per property. Both the Style tool and components pick from these.
  function styleRows(el, draft) {
    const cs = getComputedStyle(el);
    draft.css ||= {};
    draft.raw ||= '';
    const px = (v) => Math.round(parseFloat(v)) || 0;
    const row = (name, props, control, read, write, also) => {
      props = [props].flat();
      const isSet = () => props[0] in draft.css;
      control.value = read(isSet() ? draft.css[props[0]] : cs.getPropertyValue(props[0]));
      const wrap = h('div', { className: 'prop' + (isSet() ? ' set' : '') }, h('span', {}, name), control,
        h('button', {
          className: 'ib', icon: 'undo', title: `Reset ${name.toLowerCase()}`, 'aria-label': `Reset ${name.toLowerCase()}`,
          onclick: () => { for (const p of [...props, ...Object.keys(also || {})]) delete draft.css[p]; wrap.classList.remove('set'); panel.preview(); control.value = read(getComputedStyle(el).getPropertyValue(props[0])); },
        }));
      control.setAttribute('aria-label', name);
      control.addEventListener('input', () => {
        if (control.value === '') return;
        for (const p of props) draft.css[p] = write(control.value);
        Object.assign(draft.css, also);
        wrap.classList.add('set');
      });
      return wrap;
    };
    const num = (o = {}) => h('input', { type: 'number', min: 0, ...o });
    const pick = (list) => h('select', {}, list.map(([v, t]) => h('option', { value: v }, t)));
    const same = (v) => v, colour = (v) => (v.startsWith('#') ? v : hex(v)), unit = (v) => v + 'px';
    const tint = () => h('input', { type: 'color' });
    return {
      text: () => row('Text colour', 'color', tint(), colour, same),
      fill: () => row('Background', 'background-color', tint(), colour, same, { 'background-image': 'none' }),
      accent: () => row('Colour', ['--rt-c', 'accent-color'], tint(), (v) => (v ? colour(v) : '#1a73e8'), same),
      zoom: () => row('Zoom', 'zoom', h('input', { type: 'range', min: 0.5, max: 3, step: 0.05 }), same, same),
      size: () => row('Text size', 'font-size', num({ min: 1 }), px, unit),
      weight: () => row('Weight', 'font-weight', pick([['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold'], ['900', 'Black']]), same, same),
      align: () => row('Alignment', 'text-align', pick([['start', 'Start'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right'], ['justify', 'Justify']]), same, same),
      opacity: () => row('Opacity', 'opacity', h('input', { type: 'range', min: 0, max: 1, step: 0.05 }), same, same),
      corners: () => row('Corners', 'border-radius', num(), px, unit),
      border: () => row('Border', 'border-width', num({ max: 30 }), px, unit, { 'border-style': 'solid' }),
      line: () => row('Border colour', 'border-color', tint(), (v) => colour(v.match(/^\w+\([^)]*\)|^\S+/)?.[0] || '#000000'), same),
      shadow: () => row('Shadow', 'box-shadow', pick([['', 'As it is'], ['none', 'None'], [RGParts.SOFT, 'Soft'], [RGParts.STRONG, 'Strong']]), (v) => (v === 'none' || v === RGParts.SOFT || v === RGParts.STRONG ? v : ''), same),
      padding: () => row('Padding', 'padding', num(), px, unit),
      width: () => row('Width', ['width', 'max-width'], num({ min: 1 }), px, unit),
    };
  }
  const cssField = (draft) => h('label', { className: 'field' }, h('span', {}, 'More CSS'),
    h('textarea', { className: 'code', rows: 3, spellcheck: false, placeholder: 'border: 2px solid red;\nfilter: grayscale(1);', value: draft.raw, oninput: (e) => { draft.raw = e.target.value; } }));

  function styleFields(el, draft) {
    const rows = styleRows(el, draft);
    return [...['text', 'fill', 'zoom', 'size', 'weight', 'align', 'opacity', 'corners', 'border', 'line', 'shadow', 'padding', 'width'].map((k) => rows[k]()), cssField(draft), ...lookFields(el, draft)];
  }

  // ---- Components: every button, field, slider, card or chat bubble at once ----
  function flash(els) {
    root.querySelectorAll('.twin').forEach((t) => t.remove());
    for (const el of els.slice(0, 200)) {
      const r = el.getBoundingClientRect();
      if (r.width && r.bottom > 0 && r.top < innerHeight) box.before(h('div', { className: 'twin flash', style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px` }));
    }
    setTimeout(() => root?.querySelectorAll('.flash').forEach((t) => t.remove()), 1100);
  }

  function pickBubble() {
    siteTool = null;
    setMode('style');
    match = 'one';
    ask = (el) => {
      const groups = RGParts.bubbles(el);
      if (!groups.length) return toast('That can’t be matched. Try another message.');
      toastEl?.remove();
      cur = null;
      place();
      siteTool = openParts;
      openParts({ kind: 'bubble', groups });
    };
    drawDock();
    toast('Click a chat bubble. Retouch finds the others.');
  }

  const ROWS = {
    dropdown: ['fill', 'text', 'size', 'corners', 'border', 'line', 'padding'], slider: ['accent', 'width'], check: ['accent', 'zoom'], radio: ['accent', 'zoom'], toggle: ['fill', 'corners', 'zoom'],
    card: ['fill', 'text', 'corners', 'border', 'line', 'shadow', 'padding'], popup: ['fill', 'text', 'corners', 'border', 'line', 'shadow'],
    table: ['fill', 'text', 'size', 'corners'], tabs: ['fill', 'text', 'size', 'corners', 'padding'], list: ['text', 'size', 'padding'], line: ['line', 'border', 'width'], progress: ['corners', 'width'], quote: ['fill', 'text', 'size', 'corners', 'padding'],
    bubble: ['fill', 'text', 'size', 'corners', 'border', 'line', 'shadow', 'padding'],
  };
  async function openParts({ kind, groups }) {
    if (kind === 'bubble' && !groups) return pickBubble();
    const name = RGParts.KINDS[kind][0];
    const { body, foot, mine } = sitePanel(name, 'Changes apply on the whole site');
    if (!groups) {
      // Describe the site itself, without our changes.
      E.original = true;
      E.render();
      await E.settled();
      try { groups = RGParts.scan(kind)[0]?.groups; } finally { E.original = false; E.render(); }
      if (panel !== mine) return;
    }
    if (!groups?.length) return body.replaceChildren(h('p', { className: 'hint' }, 'None on this page right now.'));
    let g, draft, saved, start;
    const empty = (d) => !(Object.keys(d.css || {}).length || Object.keys(d.pseudo || {}).length || d.raw?.trim());
    const state = () => JSON.stringify([draft.css, draft.pseudo || {}, draft.raw || '']);
    const preview = () => { if (panel === mine) { E.draft = draft; E.render(); } };
    // Moving to another group or back keeps what was changed; Undo takes it back.
    const store = async () => {
      if (state() === start) return;
      if (empty(draft)) E.site = await RG.send({ op: 'remove', key: E.key, ids: [draft.id] });
      else E.site = await RG.send({ op: 'add', key: E.key, rule: draft });
      E.draft = null;
      E.render();
    };
    const done = async (next) => { try { await store(); await next(); } catch (e) { toast(e.message); } };
    panel.commit = () => done(closePanel);
    body.addEventListener('input', preview);
    body.addEventListener('change', preview);

    async function use(next) {
      g = next;
      saved = E.site.rules.find((r) => r.type === 'style' && r.sel === g.sel && !r.path);
      E.draft = null;
      if (saved) E.skip.add(saved.id);
      E.render();
      await E.settled(); // measure them without this change
      if (panel !== mine) return;
      draft = saved ? { ...structuredClone(saved), on: true } : { id: RG.id(), type: 'style', sel: g.sel, on: true, label: g.all || !g.sample ? g.name : `${g.name}: ${g.sample}`, tag: g.els[0].localName, at: Date.now(), path: '', css: {}, raw: '' };
      start = state();
      draw();
      E.skip.clear();
      preview();
      flash(g.els);
    }
    function draw() {
      const el = g.els.find((x) => x.isConnected) || g.els[0], rows = styleRows(el, draft);
      const looks = Object.entries(RGParts.looks(g));
      body.replaceChildren(
        groups.length > 1 ? h('div', { className: 'field' }, h('span', {}, 'Which ones'), h('div', { className: 'kinds' }, groups.map((x) => h('button', { 'aria-pressed': String(x === g), title: `${x.els.length} on this page`, onclick: () => done(() => use(x)) },
          x.all ? h('b', {}, 'All') : h('b', { className: 'sample', style: `background:${x.look.bg || 'transparent'};color:${x.look.text};border:1px solid ${x.look.line || 'transparent'};border-radius:${Math.min(x.look.radius, 14)}px` }, kind === 'bubble' ? x.name : x.sample || 'Aa'), h('small', {}, String(x.els.length)))))) : '',
        h('div', { className: 'field' }, h('span', {}, 'Ready-made looks'), h('div', { className: 'pals' }, looks.map(([label, look]) => h('button', { onclick: () => {
          // Looks replace each other, but the colour picked for a slider or checkbox stays.
          const keep = Object.fromEntries(['--rt-c', 'accent-color'].filter((k) => draft.css[k]).map((k) => [k, draft.css[k]]));
          draft.css = { ...keep, ...look.css };
          draft.pseudo = structuredClone(look.pseudo || {});
          draw();
          preview();
        } }, label)), h('button', { onclick: () => { draft.css = {}; draft.pseudo = {}; draft.raw = ''; E.draft = null; E.render(); draw(); preview(); } }, 'Original'))),
        h('div', { className: 'field rows' }, (ROWS[kind] || ['fill', 'text', 'size', 'weight', 'corners', 'border', 'line', 'shadow', 'padding']).map((k) => rows[k]())),
        cssField(draft));
    }
    foot.replaceChildren(h('button', { className: 'btn', onclick: () => done(() => E.pick({ mode: 'info' })) }, 'All components'), h('span', { className: 'grow' }),
      h('button', { className: 'btn', onclick: closePanel }, 'Cancel'), h('button', { className: 'btn go', onclick: () => done(closePanel) }, 'Save'));
    await use(groups[0]);
  }

  // ---- Keyboard and window events ----
  // Returns "used" for keys the tool acts on, "ours" while typing in our own fields, or nothing.
  function onKey(e) {
    const is = (n) => e.key.toLowerCase() === cfg.keys[n].toLowerCase();
    if (typing()) {
      if (e.isComposing) return 'ours';
      if (e.key === 'Escape') { cancel(); return 'used'; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { panel.commit(); return 'used'; }
      return e.target === host ? 'ours' : '';
    }
    if (is('pause')) { if (!paused) { paused = true; root.classList.add('paused'); place(); } return 'used'; }
    if (paused) return '';
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { undo(); return 'used'; }
    if (e.ctrlKey || e.metaKey || e.altKey) return '';
    if (is('close')) { stop(); return 'used'; }
    if (root.getRootNode().activeElement?.closest?.('.dock') && /^( |Enter|Tab|Arrow.*)$/.test(e.key)) return 'ours';
    const digit = { 1: 'hide', 2: 'edit', 3: 'style' }[e.key];
    if (digit) setMode(digit);
    else if (is('widen') || e.key === 'ArrowUp') widen();
    else if (is('narrow') || e.key === 'ArrowDown') narrow();
    else if (is('act') || e.key === 'Enter') { if (!e.repeat) act(); }
    else if (is('undo')) undo();
    else if (is('similar')) {
      if (match === 'one' && !(cur && S.similar(cur))) toast('Nothing else on this page looks like this.');
      else { match = match === 'one' ? 'similar' : 'one'; drawDock(); place(); }
    } else return '';
    return 'used';
  }
  function resume() {
    if (!paused) return;
    paused = false;
    root.classList.remove('paused');
    place();
  }
  function onKeyUp(e) { if (e.key.toLowerCase() === cfg.keys.pause.toLowerCase()) resume(); }
  let frame = 0;
  const onMove = () => { frame ||= requestAnimationFrame(() => { frame = 0; place(); }); };

  const LISTEN = [
    ['scroll', onMove, true], ['resize', onMove, true], ['blur', resume, false],
  ];

  E.pick = (msg) => start(msg).catch((e) => { console.error('Retouch', e); stop(); });
  E.stop = stop;
})();
