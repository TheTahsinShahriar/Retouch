// Helpers used by the service worker, the content scripts and the extension pages.
(() => {
  if (globalThis.RG) return;

  const TYPES = {
    hide: { name: 'Hide', done: 'Hidden' },
    edit: { name: 'Edit', done: 'Edited' },
    style: { name: 'Style', done: 'Restyled' },
  };

  const DEFAULTS = {
    theme: 'auto', // auto, light, dark or black
    accent: 'blue',
    dock: 'bottom',
    set: '', // a ready-made set for every site: its id, with " own" to keep each site's colour
    drops: false, // plain dropdowns match the site, on every site
    block: false, // Hide also stops pictures, videos and frames from downloading
    thumbs: true,
    badge: true,
    menu: true,
    looks: [], // saved styles: { name, css, raw }
    keys: { widen: 'w', narrow: 's', act: ' ', similar: 'f', undo: 'z', pause: 'Alt', close: 'Escape' },
  };

  const KEY_LABELS = {
    widen: 'Select the parent',
    narrow: 'Select the child',
    act: 'Use the current tool',
    similar: 'Match similar elements',
    undo: 'Undo',
    pause: 'Hold to use the page normally',
    close: 'Close',
  };

  const keyName = (k) => ({ ' ': 'Space', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Control: 'Ctrl' })[k]
    || (k.length === 1 ? k.toUpperCase() : k);

  // www.example.com and example.com are the same site to a person.
  function siteKey(url) {
    let u;
    try { u = new URL(url); } catch { return ''; }
    if (u.protocol === 'file:') return 'file://';
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.hostname.replace(/^www\./, '');
  }

  const TRACKING = /^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|mc_[ce]id|igshid|_hsenc|_hsmi|mkt_tok|vero_id)$/i;
  function cleanUrl(url) {
    const u = new URL(url);
    const tracked = [...u.searchParams.keys()].filter((k) => TRACKING.test(k));
    if (!tracked.length) return url; // deleting would also rewrite the rest of the address
    for (const k of tracked) u.searchParams.delete(k);
    return u.href;
  }
  function pagePath(url) {
    const u = new URL(cleanUrl(url));
    return u.pathname + u.search;
  }

  // An empty pattern means the whole site. "*" matches anything.
  function pathMatches(pattern, path) {
    if (!pattern) return true;
    const re = pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
    return new RegExp(`^${re}$`).test(path);
  }

  // Not crypto.randomUUID: that is missing on plain http:// pages.
  const id = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
  const safeUrl = (v) => (/^[\s\0-\x1f]*(javascript|vbscript):/i.test(v) ? '' : v);
  const svgUrl = (code) => {
    let s = code.trim();
    if (!/\sxmlns=/.test(s)) s = s.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    return 'data:image/svg+xml,' + encodeURIComponent(s);
  };
  const isSvgCode = (s) => /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(s);

  // The parts and states of an element that a style may also change.
  const PSEUDO = [':hover', ':checked', '::before', ':checked::before', '::-webkit-slider-runnable-track', '::-webkit-slider-thumb',
    '::picker(select)', '::picker-icon', ' option', ' option:hover', ' option:focus-visible', ' option:checked', ' option:disabled', ' option::checkmark', '::after', '::-webkit-progress-bar', '::-webkit-progress-value', ' th', ' td', ' tbody tr:hover', ' [role="tab"]', ' [role="tab"][aria-selected="true"]', ' > li', ' > li::marker', ' > summary',
    ' :is([role="menuitem"],[role="option"])', ' :is([role="menuitem"],[role="option"]):hover'];

  // Rules can come from files, so everything is rebuilt field by field.
  function cleanRule(r) {
    if (!r || !Object.hasOwn(TYPES, r.type) || !str(r.sel).trim()) return null;
    const out = {
      id: str(r.id, 40) || id(), type: r.type, sel: str(r.sel).trim(), path: str(r.path), on: r.on !== false,
      label: str(r.label, 120), auto: str(r.auto, 120), tag: str(r.tag, 40), at: Number(r.at) || Date.now(),
    };
    if (/^data:image\//.test(r.thumb || '')) out.thumb = str(r.thumb, 200000);
    if (r.type === 'hide') {
      const block = (Array.isArray(r.block) ? r.block : []).map((b) => str(b, 500)).filter((b) => /^\|\|[\x21-\x7e]+$/.test(b));
      if (block.length) out.block = block.slice(0, 20);
    }
    if (r.type === 'edit') {
      const parts = (Array.isArray(r.parts) ? r.parts : [])
        .filter((p) => p && typeof p.to === 'string')
        .map((p) => ({ ...(p.all ? { all: true } : { i: Math.max(0, p.i | 0) }), from: str(p.from, 20000), to: str(p.to, 20000) }));
      if (parts.length) out.parts = parts;
      if (r.attrs && typeof r.attrs === 'object') {
        const attrs = {};
        for (const a of ['href', 'placeholder']) if (typeof r.attrs[a] === 'string') attrs[a] = safeUrl(str(r.attrs[a], 5000));
        if (Object.keys(attrs).length) out.attrs = attrs;
      }
      if (r.image && ['img', 'svg', 'bg'].includes(r.image.kind) && typeof r.image.src === 'string' && r.image.src) {
        out.image = {
          kind: r.image.kind, src: safeUrl(r.image.src),
          fit: ['contain', 'cover', 'width', 'height', 'natural'].includes(r.image.fit) ? r.image.fit : 'contain',
          w: Number(r.image.w) || 0, h: Number(r.image.h) || 0, name: str(r.image.name, 200),
        };
      }
    }
    if (r.type === 'style') {
      out.css = {};
      for (const [k, v] of Object.entries(r.css || {})) if (/^[a-z-]+$/.test(k) && typeof v === 'string') out.css[k] = str(v, 500);
      out.raw = str(r.raw, 10000);
      const pseudo = {};
      for (const p of PSEUDO) {
        const css = Object.fromEntries(Object.entries(r.pseudo?.[p] || {}).filter(([k, v]) => /^[a-z-]+$/.test(k) && typeof v === 'string').map(([k, v]) => [k, str(v, 500)]));
        if (Object.keys(css).length) pseudo[p] = css;
      }
      if (Object.keys(pseudo).length) out.pseudo = pseudo;
    }
    return out;
  }

  // from: a font name the site uses, or "*" for all text. to: a family from Google Fonts, or from src.
  const cleanFonts = (list) => (Array.isArray(list) ? list : [])
    .filter((f) => str(f?.from) && /^[\p{L}\p{M}\p{N}_ .&'-]{1,80}$/u.test(f?.to || '') && !/["\\{}<>\n]/.test(f.from))
    .map((f) => ({ from: str(f.from, 100), to: f.to, ...(['fontshare', 'mine'].includes(f.src) && { src: f.src }), on: f.on !== false }))
    .filter((f, i, all) => all.findIndex((x) => x.from === f.from) === i);

  // Colour swaps by use (bg, text or line), and scales for corners and text.
  function cleanTheme(t) {
    const scale = (v, lo, hi) => (v != null && Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : 1);
    const ok = (c) => /^#[\da-f]{6}$/.test(c);
    const out = {
      colors: (Array.isArray(t?.colors) ? t.colors : []).filter((c) => c && ['bg', 'text', 'line'].includes(c.role) && ok(c.from) && ok(c.to) && c.from !== c.to).slice(0, 100).map(({ role, from, to }) => ({ role, from, to })),
      radius: scale(t?.radius, 0, 4), size: scale(t?.size, 0.5, 2), flat: !!t?.flat,
    };
    return out.colors.length || out.radius !== 1 || out.size !== 1 || out.flat ? out : null;
  }

  const SETS = { shadcn: 'shadcn/ui', material: 'Material', ios: 'iOS', fluent: 'Windows' };
  const TWEAKS = {
    quiet: ['Stop autoplay', 'Videos and sounds wait until you press play.'],
    unstick: ['Let headers scroll away', 'Bars that follow you down the page stay at the top.'],
    copy: ['Allow copy and right-click', 'For sites that block selecting, copying, pasting or the menu.'],
    clean: ['Remove tracking from links', 'Drops utm_source, fbclid and similar when you use a link.'],
    still: ['Stop animations', 'Moving and fading parts jump straight to the end.'],
  };
  function cleanTweaks(t) {
    const out = {};
    if (str(t?.title).trim()) out.title = str(t.title, 200);
    if (/^(https?:|data:image\/)/.test(t?.icon || '')) out.icon = str(t.icon, 200000);
    if (['away', 'all'].includes(t?.newTab)) out.newTab = t.newTab;
    if (/^((shadcn|material|ios|fluent)( own)?|off)$/.test(t?.set || '')) out.set = t.set;
    if (['on', 'off'].includes(t?.drops)) out.drops = t.drops;
    for (const k of Object.keys(TWEAKS)) if (t?.[k]) out[k] = true;
    return Object.keys(out).length ? out : null;
  }

  // Site-wide changes, counted like single ones.
  const extras = (s) => (s.fonts?.length || 0) + !!s.black + !!s.theme + Object.keys(s.tweaks || {}).length;
  const isEmpty = (s) => !(s?.rules.length || s?.css || (s && extras(s)));

  function cleanSite(s) {
    return {
      on: s?.on !== false, black: !!s?.black, theme: cleanTheme(s?.theme), tweaks: cleanTweaks(s?.tweaks), fonts: cleanFonts(s?.fonts), css: str(s?.css, 200000),
      rules: (Array.isArray(s?.rules) ? s.rules : []).map(cleanRule).filter(Boolean),
    };
  }

  const okKey = (k) => typeof k === 'string' && k.length < 254 && k !== '__proto__' && (k === 'file://' || /^[^\s/]+$/.test(k));

  function readBackup(data) {
    if (data?.app !== 'retouch' || !data.sites || typeof data.sites !== 'object') throw new Error('This file isn’t a Retouch backup.');
    return Object.fromEntries(Object.entries(data.sites).filter(([k]) => okKey(k)).map(([k, s]) => [k, cleanSite(s)]));
  }

  const title = (r) => r.label || r.auto || ({ img: 'Image', iframe: 'Embedded frame', video: 'Video', svg: 'Icon' })[r.tag] || r.tag || 'Element';

  // The shapes live in ui.js, which only the interface loads.
  const icon = (n) => `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${RGSymbols[n]}"/></svg>`;

  // Small DOM builder. Text always goes in as text, never as HTML.
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'icon') el.insertAdjacentHTML('afterbegin', icon(v));
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat().filter((x) => x != null && x !== false));
    return el;
  }

  async function settings() {
    const { settings: s = {} } = await chrome.storage.local.get('settings');
    return { ...DEFAULTS, ...s, keys: { ...DEFAULTS.keys, ...s.keys } };
  }

  async function send(msg) {
    const res = await chrome.runtime.sendMessage(msg);
    if (res?.error) throw new Error(res.error);
    return res;
  }

  globalThis.RG = { TYPES, DEFAULTS, KEY_LABELS, keyName, siteKey, pagePath, pathMatches, id, safeUrl, svgUrl, isSvgCode, cleanUrl, cleanRule, cleanSite, cleanFonts, cleanTheme, cleanTweaks, TWEAKS, SETS, extras, isEmpty, readBackup, title, icon, h, settings, send };
})();
