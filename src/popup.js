const { h, TYPES, send } = RG;
const $ = (id) => document.getElementById(id);
let tab, key, port, site = { on: true, css: '', rules: [] };

async function init() {
  $('mark').innerHTML = RG.MARK;
  $('undo').innerHTML = RG.icon('undo');
  $('redo').innerHTML = RG.icon('redo');
  for (const [id, name] of [['undo', 'Undo'], ['redo', 'Redo']]) { $(id).title = name; $(id).setAttribute('aria-label', name); }
  $('peek').innerHTML = RG.icon('eye') + 'Hold for original';
  $('manage').innerHTML = RG.icon('list') + 'Manage';
  $('unlock').innerHTML = RG.icon('scroll') + 'This page can’t scroll. Unlock it';

  RG.applyLook(await RG.settings());
  // ?tab= lets the test suite open the popup as a normal page.
  const forced = Number(new URLSearchParams(location.search).get('tab'));
  tab = forced ? await chrome.tabs.get(forced) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  key = RG.siteKey(tab?.url || '');
  $('manage').onclick = () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard.html') + (key && !RG.isEmpty(site) ? '#' + encodeURIComponent(key) : '') });
    window.close();
  };

  const store = /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/.test(tab?.url || '');
  if (!key || store) return blocked('Chrome doesn’t let extensions change this page. Open a normal website to use Retouch.');

  $('host').textContent = key === 'file://' ? 'Local files' : key;
  $('host').title = key;
  $('main').hidden = false;
  const cmds = Object.fromEntries((await chrome.commands.getAll()).map((c) => [c.name, c.shortcut]));
  $('tools').replaceChildren(...Object.entries(TYPES).map(([m, t]) =>
    h('button', { className: m, icon: m, onclick: () => pick({ mode: m }) }, t.name, h('small', {}, cmds[m] || ' '))));
  $('icons').innerHTML = RG.icon('icons') + 'Icons';
  $('icons').title = 'Copy or download the icons on this page';
  $('icons').onclick = () => pick({ mode: 'icons' });
  $('info').innerHTML = RG.icon('design') + 'Design';
  $('info').title = 'See and change this site’s colours, corners and text size';
  $('tweaks').innerHTML = RG.icon('tab') + 'Tweaks';
  $('tweaks').title = 'Tab name, tab icon, autoplay, links and more';
  $('tweaks').onclick = () => pick({ mode: 'tweaks' });
  $('moon').innerHTML = RG.icon('moon');
  $('info').onclick = () => pick({ mode: 'info' });
  $('stop').onclick = async () => { await send({ op: 'collect', key, on: false }); pick({ mode: 'icons' }); };
  $('fonts').onclick = () => pick({ mode: 'fonts' });
  $('black').onchange = (e) => send({ op: 'black', key, on: e.target.checked });

  $('on').onchange = (e) => send({ op: 'enable', key, on: e.target.checked });
  $('undo').onclick = () => send({ op: 'undo', key });
  $('redo').onclick = () => send({ op: 'redo', key });
  $('search').oninput = draw;
  const peekAll = (on) => peek(on ? { all: true } : {});
  $('peek').onpointerdown = (e) => { $('peek').setPointerCapture(e.pointerId); peekAll(true); };
  $('peek').onpointerup = $('peek').onpointercancel = () => peekAll(false);
  $('peek').onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) peekAll(true); } };
  $('peek').onkeyup = () => peekAll(false);

  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && (ch['s:' + key] || ch['h:' + key] || ch['c:' + key])) load();
  });
  await load();
  const st = await chrome.tabs.sendMessage(tab.id, { op: 'status' }, { frameId: 0 }).catch(() => null);
  $('unlock').hidden = !st?.locked;
  $('unlock').onclick = async () => { await chrome.tabs.sendMessage(tab.id, { op: 'unlock' }, { frameId: 0 }); $('unlock').hidden = true; };
}

function blocked(text) {
  $('blocked').textContent = text;
  $('blocked').hidden = false;
  $('main').hidden = true;
  for (const id of ['power', 'undo', 'redo', 'peek']) $(id).hidden = true;
}

async function pick(opts) {
  try {
    await send({ op: 'pick', tabId: tab.id, ...opts });
    window.close();
  } catch { blocked('Retouch can’t reach this page. Reload it and try again.'); }
}

function peek(msg) {
  try {
    if (!port) {
      port = chrome.tabs.connect(tab.id, { name: 'peek', frameId: 0 });
      port.onDisconnect.addListener(() => { void chrome.runtime.lastError; port = null; });
    }
    port.postMessage(msg);
  } catch { port = null; }
}

async function load() {
  site = (await chrome.storage.local.get('s:' + key))['s:' + key] || { on: true, css: '', rules: [] };
  const c = (await chrome.storage.local.get('c:' + key))['c:' + key];
  $('collect').hidden = !c?.on;
  if (c?.on) $('collected').textContent = `Collecting icons: ${c.count} from ${c.pages.length} page${c.pages.length === 1 ? '' : 's'}`;
  const hist = await send({ op: 'history', key });
  $('undo').disabled = !hist.undo;
  $('redo').disabled = !hist.redo;
  // Don't redraw underneath someone who is typing a name.
  if (!document.activeElement?.classList.contains('name')) draw();
}

const summary = (r) => {
  const where = r.path ? `Only on ${r.path}` : r.sel;
  if (r.type !== 'edit' || !r.parts) return where;
  return r.parts.length > 1 ? `${r.parts.length} text changes` : `Was “${r.parts[0].from}”`;
};

function draw() {
  const n = site.rules.length;
  const fonts = (site.fonts || []).length;
  const total = n + RG.extras(site);
  $('fonts').innerHTML = RG.icon('font');
  $('fonts').append(fonts ? `Fonts (${fonts})` : 'Fonts');
  $('black').checked = !!site.black;
  for (const [b, on] of [['fonts', fonts], ['info', site.theme], ['tweaks', site.tweaks]]) $(b).classList.toggle('used', !!on);
  explainDark();
  $('on').checked = site.on;
  $('status').textContent = !site.on ? 'Off for this site' : total ? `${total} change${total > 1 ? 's' : ''}` : 'No changes yet';
  $('peek').disabled = !site.on || RG.isEmpty(site);
  $('search').hidden = n < 7;
  $('empty').hidden = !!total;
  const q = $('search').hidden ? '' : $('search').value.toLowerCase();

  $('strip').hidden = !n;
  $('strip').replaceChildren(...site.rules.map((r) => h('button', {
    className: `${r.type}${r.on ? '' : ' off'}`, title: RG.title(r), 'aria-label': RG.title(r), tabIndex: -1,
    onmouseenter: () => { peek({ id: r.id }); mark(r.id, true); }, onmouseleave: () => { peek({}); mark(r.id, false); },
    onclick: () => peek({ id: r.id, scroll: true }),
  })));
  $('rules').replaceChildren(...site.rules.filter((r) => `${RG.title(r)} ${r.sel}`.toLowerCase().includes(q)).reverse().map(row));
}

// Only the page knows whether there was a dark design to turn black.
let asking = 0;
async function explainDark() {
  const turn = ++asking;
  $('darkhint').hidden = true;
  if (!site.black || !site.on) return;
  await new Promise((r) => { setTimeout(r, 400); });
  const st = await chrome.tabs.sendMessage(tab.id, { op: 'status' }, { frameId: 0 }).catch(() => null);
  if (turn !== asking || !st?.dark || (st.dark.isDark && st.dark.own)) return;
  $('darkhint').textContent = st.dark.isDark ? 'Switched on the site’s own dark design first.' : 'This page is light and has no dark design to turn black. If a dark mode extension is on, it works on top of that.';
  $('darkhint').hidden = false;
}

function mark(id, on) {
  const li = document.querySelector(`[data-id="${CSS.escape(id)}"]`);
  li?.classList.toggle('hot', on);
  if (on) li?.scrollIntoView({ block: 'nearest' });
}

function row(r) {
  const name = h('input', {
    className: 'name', value: RG.title(r), title: 'Click to rename', 'aria-label': 'Name', spellcheck: false,
    onkeydown: (e) => { if (e.key === 'Enter') name.blur(); },
    onblur: () => {
      const v = name.value.trim();
      if (v !== RG.title(r)) send({ op: 'update', key, id: r.id, patch: { label: v } }); else draw();
    },
  });
  return h('li', { className: `${r.type}${r.on ? '' : ' off'}`, 'data-id': r.id, onmouseenter: () => peek({ id: r.id }), onmouseleave: () => peek({}) },
    h('button', { className: 'thumb', title: 'Find it on the page', 'aria-label': 'Find it on the page', onclick: () => peek({ id: r.id, scroll: true }) },
      r.thumb ? h('img', { src: r.thumb, alt: '' }) : h('span', { icon: r.type })),
    h('div', { className: 'text' }, name, h('p', { title: r.sel }, summary(r))),
    r.type !== 'hide' && h('button', { className: 'ib', icon: 'edit', title: 'Change it', 'aria-label': 'Change it', onclick: () => pick({ mode: r.type, ruleId: r.id }) }),
    h('label', { className: 'switch small', title: r.on ? 'On' : 'Off' },
      h('input', { type: 'checkbox', checked: r.on, 'aria-label': 'On', onchange: (e) => send({ op: 'update', key, id: r.id, patch: { on: e.target.checked } }) }), h('i')),
    h('button', { className: 'ib', icon: 'trash', title: 'Remove', 'aria-label': 'Remove', onclick: () => { peek({}); send({ op: 'remove', key, ids: [r.id] }); } }));
}

init();
