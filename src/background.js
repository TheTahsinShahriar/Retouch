importScripts('shared.js', 'fonts-api.js', 'tech.js');

// ---- Storage -------------------------------------------------------------
// Each site lives under "s:<host>", its undo history under "h:<host>".
// Every write goes through one queue so two quick changes can't overwrite each other.
let queue = Promise.resolve();
const locked = (fn) => {
  const run = queue.then(fn);
  queue = run.catch(() => {});
  return run;
};

const read = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
const readSite = (k) => read('s:' + k, { on: true, css: '', rules: [] });

const MAX_STEPS = 50;
const MAX_HISTORY = 8e6;
const snap = (site) => ({ rules: site.rules, css: site.css || '', fonts: site.fonts || [], black: !!site.black, theme: site.theme || null, tweaks: site.tweaks || null });

function trim(list) {
  list = list.slice(-MAX_STEPS);
  let size = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    size += JSON.stringify(list[i]).length;
    if (size > MAX_HISTORY) return list.slice(i + 1);
  }
  return list;
}

const change = (k, fn) => locked(async () => {
  const site = await readSite(k);
  const before = structuredClone(snap(site));
  if (fn(site) === false) return site;
  const hist = await read('h:' + k, { past: [], future: [] });
  await chrome.storage.local.set({ ['s:' + k]: site, ['h:' + k]: { past: trim([...hist.past, before]), future: [] } });
  return site;
});

const step = (k, from, to) => locked(async () => {
  const site = await readSite(k);
  const hist = await read('h:' + k, { past: [], future: [] });
  const next = hist[from].pop();
  if (!next) return { site, moved: false };
  hist[to] = trim([...hist[to], snap(site)]);
  const after = { ...site, ...next };
  await chrome.storage.local.set({ ['s:' + k]: after, ['h:' + k]: hist });
  return { site: after, moved: true };
});

const OPS = {
  add: ({ key, rule }) => {
    rule = RG.cleanRule(rule);
    if (!rule) throw new Error('That change could not be saved.');
    return change(key, (s) => {
      s.on = true;
      const same = s.rules.findIndex((r) => r.id === rule.id || (r.type === rule.type && r.sel === rule.sel && r.path === rule.path));
      if (same >= 0) s.rules[same] = { ...rule, label: rule.label || s.rules[same].label };
      else s.rules.push(rule);
    });
  },
  update: ({ key, id, patch }) => change(key, (s) => {
    const i = s.rules.findIndex((r) => r.id === id);
    const next = i >= 0 && RG.cleanRule({ ...s.rules[i], ...patch, id });
    if (!next) return false;
    s.rules[i] = next;
  }),
  remove: ({ key, ids }) => change(key, (s) => { s.rules = s.rules.filter((r) => !ids.includes(r.id)); }),
  clear: ({ key }) => change(key, (s) => { s.rules = []; s.css = ''; s.fonts = []; s.black = false; s.theme = s.tweaks = null; }),
  css: ({ key, css }) => change(key, (s) => { s.css = String(css); }),
  fonts: ({ key, fonts }) => change(key, (s) => { s.fonts = RG.cleanFonts(fonts); s.on = true; }),
  black: ({ key, on }) => change(key, (s) => { s.black = !!on; if (on) s.on = true; }),
  theme: ({ key, theme }) => change(key, (s) => { s.theme = RG.cleanTheme(theme); s.on = true; }),
  tweaks: ({ key, patch }) => change(key, (s) => { s.tweaks = RG.cleanTweaks({ ...s.tweaks, ...patch }); s.on = true; }),
  undo: ({ key }) => step(key, 'past', 'future'),
  redo: ({ key }) => step(key, 'future', 'past'),
  enable: ({ key, on }) => locked(async () => {
    const site = await readSite(key);
    site.on = !!on;
    await chrome.storage.local.set({ ['s:' + key]: site });
    return site;
  }),
  history: async ({ key }) => {
    const h = await read('h:' + key, { past: [], future: [] });
    return { undo: h.past.length, redo: h.future.length };
  },
  // Hands back what was deleted so the dashboard can offer undo.
  deleteSite: ({ key }) => locked(async () => {
    const saved = await chrome.storage.local.get(['s:' + key, 'h:' + key]);
    await chrome.storage.local.remove(['s:' + key, 'h:' + key, 'd:' + key]);
    return saved;
  }),
  restoreSite: ({ key, saved }) => locked(async () => {
    const back = {};
    for (const k of ['s:' + key, 'h:' + key]) if (saved[k]) back[k] = saved[k];
    await chrome.storage.local.set(back);
  }),
  import: ({ sites, replace }) => locked(async () => {
    if (replace) {
      const all = Object.keys(await chrome.storage.local.get(null)).filter((k) => /^[sh]:/.test(k));
      await chrome.storage.local.remove(all);
    }
    const out = {};
    for (const [k, raw] of Object.entries(sites)) {
      const incoming = RG.cleanSite(raw);
      const site = await readSite(k);
      if (RG.isEmpty(site)) site.on = incoming.on;
      site.black ||= incoming.black;
      site.theme ||= incoming.theme;
      if (incoming.tweaks) site.tweaks = { ...incoming.tweaks, ...site.tweaks };
      site.fonts = RG.cleanFonts([...(site.fonts || []), ...incoming.fonts]);
      for (const r of incoming.rules) {
        if (site.rules.some((x) => x.type === r.type && x.sel === r.sel && x.path === r.path)) continue;
        site.rules.push(site.rules.some((x) => x.id === r.id) ? { ...r, id: RG.id() } : r);
      }
      if (incoming.css && !site.css.includes(incoming.css)) site.css = [site.css, incoming.css].filter(Boolean).join('\n');
      out['s:' + k] = site;
    }
    await chrome.storage.local.set(out);
  }),
  settings: ({ patch }) => locked(async () => {
    const next = { ...(await RG.settings()), ...patch };
    await chrome.storage.local.set({ settings: next });
    return next;
  }),
  // Icons gathered while browsing: "c:<host>" says whether it's running, "ci:<host>" holds the icons.
  collect: ({ key, on }) => locked(async () => {
    const now = await read('c:' + key, { count: 0, pages: [] });
    await chrome.storage.local.set({ ['c:' + key]: { ...now, on: !!on } });
  }),
  collected: async ({ key }) => ({ ...(await read('c:' + key, { on: false, count: 0, pages: [] })), icons: await read('ci:' + key, []) }),
  forgetIcons: ({ key }) => locked(() => chrome.storage.local.remove(['c:' + key, 'ci:' + key])),
  addFont: ({ data, name }) => locked(() => Fonts.add(data, name)),
  removeFont: ({ family }) => locked(() => Fonts.remove(family)),
  myFonts: async () => ({ fonts: await Fonts.mine() }),
  pick: ({ tabId, ...opts }) => startPicker(tabId, opts),
};

// Messages that only make sense from a page: they act on the sender's own tab.
const PAGE_OPS = {
  // User-origin CSS wins even over a page's inline "display: block !important".
  async usercss({ add, remove }, sender) {
    const target = { tabId: sender.tab.id, documentIds: [sender.documentId] };
    if (add) await chrome.scripting.insertCSS({ target, css: add, origin: 'USER' });
    if (remove) await chrome.scripting.removeCSS({ target, css: remove, origin: 'USER' });
  },
  async collectHere({ key, path }, sender) {
    const target = { tabId: sender.tab.id };
    await chrome.scripting.executeScript({ target, files: ['src/shared.js', 'src/icons.js'] });
    const [{ result }] = await chrome.scripting.executeScript({ target, func: () => RGIcons.collect() });
    return locked(async () => {
      const state = await read('c:' + key, null);
      if (!state?.on) return;
      const icons = await read('ci:' + key, []);
      const keys = new Set(icons.map((i) => i.key)), names = new Set(icons.map((i) => i.name));
      for (const i of result?.icons || []) {
        if (keys.has(i.key) || icons.length >= 2000) continue;
        let name = i.name;
        for (let n = 2; names.has(name); n++) name = `${i.name}-${n}`;
        names.add(name);
        icons.push({ ...i, name });
      }
      const pages = state.pages.includes(path) ? state.pages : [...state.pages, String(path)].slice(-500);
      await chrome.storage.local.set({ ['c:' + key]: { on: true, count: icons.length, pages }, ['ci:' + key]: icons });
    });
  },
  async tech(_msg, sender) {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: sender.tab.id }, func: detectTech, world: 'MAIN' });
    return { names: Array.isArray(result) ? result.slice(0, 60).map(String) : [] };
  },
  // Icons often sit on another address, which the page itself may not read.
  async svgFile({ url }) {
    if (!/^https?:/.test(url)) throw new Error('Not a web address.');
    const res = await fetch(url, { credentials: 'omit' });
    const code = res.ok ? await res.text() : '';
    if (code.length > 500000 || !/<svg[\s>]/i.test(code)) throw new Error('Not an SVG icon.');
    return { code };
  },
  // Stylesheets from another address, which the page's own rules hide from us.
  async cssFile({ url }) {
    if (!/^https?:/.test(url)) throw new Error('Not a web address.');
    const res = await fetch(url, { credentials: 'omit' });
    // The copy ends up in the page, so never hand over anything but a stylesheet.
    if (!res.ok || !/^text\/css\b/i.test(res.headers.get('content-type') || '')) throw new Error('Not a stylesheet.');
    return { code: await res.text() };
  },
  // How a site's dark design was found, so the next page starts right without a flash.
  darkFound: ({ key, found }) => chrome.storage.local.set({ ['d:' + key]: found }),
  fontList: () => Fonts.list(),
  fontFaces: ({ family, src }) => Fonts.faces(family, src),
  fontFile: ({ url }) => Fonts.file(url),
  uiFont: async () => btoa([...new Uint8Array(await (await fetch(chrome.runtime.getURL('fonts/GoogleSansFlex.woff2'))).arrayBuffer())].map((b) => String.fromCharCode(b)).join('')),
  async count({ n }, sender) {
    const { badge } = await RG.settings();
    await chrome.action.setBadgeText({ tabId: sender.tab.id, text: badge && n ? String(n) : '' });
  },
  async thumb({ rect, dpr }, sender) {
    const shot = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'jpeg', quality: 80 });
    const img = await createImageBitmap(await (await fetch(shot)).blob());
    const x = Math.max(0, rect.x * dpr), y = Math.max(0, rect.y * dpr);
    const w = Math.min(img.width - x, rect.w * dpr), h = Math.min(img.height - y, rect.h * dpr);
    if (w < 4 || h < 4) return {};
    const k = Math.min(1, 200 / w, 130 / h);
    const c = new OffscreenCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.7 })).arrayBuffer());
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return { thumb: 'data:image/jpeg;base64,' + btoa(bin) };
  },
  async dashboard({ hash }) {
    await chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard.html') + (hash || '') });
  },
};

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const table = Object.hasOwn(OPS, msg?.op) ? OPS : sender.tab && Object.hasOwn(PAGE_OPS, msg?.op) ? PAGE_OPS : null;
  if (!table) return;
  Promise.resolve().then(() => table[msg.op](msg, sender)).then((r) => reply(r ?? { ok: true }), (e) => reply({ error: e.message }));
  return true;
});

// ---- Picker --------------------------------------------------------------
async function startPicker(tabId, opts) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['src/shared.js', 'src/recolor.js', 'src/dropdowns.js', 'src/sets.js', 'src/tweaks.js', 'src/engine.js', 'src/ui.js', 'src/selectors.js', 'src/parts.js', 'src/fonts-scan.js', 'src/icons.js', 'src/info.js', 'src/picker.js'] });
  return chrome.tabs.sendMessage(tabId, { ...opts, op: 'pick' }, { frameId: 0 });
}

async function flagUnavailable(tabId) {
  await chrome.action.setBadgeText({ tabId, text: '—' });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), 2000);
}

chrome.commands.onCommand.addListener(async (cmd, tab) => {
  tab ||= (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (!tab) return;
  try {
    if (cmd !== 'toggle') return await startPicker(tab.id, { mode: cmd });
    const key = RG.siteKey(tab.url);
    if (key) await OPS.enable({ key, on: !(await readSite(key)).on });
  } catch { flagUnavailable(tab.id); }
});

async function buildMenu() {
  await chrome.contextMenus.removeAll();
  if (!(await RG.settings()).menu) return;
  const contexts = ['page', 'frame', 'selection', 'link', 'image', 'video', 'audio', 'editable'];
  for (const [id, title] of [['hide', 'Hide this element'], ['edit', 'Edit this element'], ['style', 'Restyle this element']]) {
    chrome.contextMenus.create({ id, title, contexts, documentUrlPatterns: ['http://*/*', 'https://*/*', 'file:///*'] });
  }
}
chrome.contextMenus.onClicked.addListener((info, tab) => {
  startPicker(tab.id, { mode: info.menuItemId, context: !info.frameId }).catch(() => flagUnavailable(tab.id));
});

// ---- Network blocking ----------------------------------------------------
const syncBlocking = () => locked(async () => {
  const all = await chrome.storage.local.get(null);
  const addRules = [];
  for (const [k, s] of Object.entries(all)) {
    if (!k.startsWith('s:') || !s.on || k === 's:file://') continue;
    for (const r of s.rules) {
      if (!r.on || r.type !== 'hide' || r.path) continue;
      for (const urlFilter of r.block || []) {
        addRules.push({
          id: addRules.length + 1,
          action: { type: 'block' },
          condition: { urlFilter, initiatorDomains: [k.slice(2)], resourceTypes: ['image', 'media', 'sub_frame', 'object'] },
        });
      }
    }
  }
  const old = (await chrome.declarativeNetRequest.getDynamicRules()).map((r) => r.id);
  if (!old.length && !addRules.length) return;
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old, addRules: addRules.slice(0, 5000) });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const blocks = (s) => JSON.stringify([s?.on !== false, (s?.rules || []).filter((r) => r.block).map((r) => [r.on, r.path, r.block])]);
  if (Object.entries(changes).some(([k, c]) => k.startsWith('s:') && blocks(c.oldValue) !== blocks(c.newValue))) {
    syncBlocking().catch(console.warn);
  }
  if (changes.settings && (changes.settings.oldValue?.menu ?? true) !== (changes.settings.newValue?.menu ?? true)) buildMenu();
});

chrome.action.setBadgeBackgroundColor({ color: '#c81e78' });
chrome.action.setBadgeTextColor({ color: '#ffffff' });
chrome.runtime.onInstalled.addListener(() => {
  buildMenu();
  syncBlocking().catch(console.warn);
});
