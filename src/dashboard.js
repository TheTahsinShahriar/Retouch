const { h, TYPES, send } = RG;
const $ = (id) => document.getElementById(id);
let sites = {}, cfg = RG.DEFAULTS, filter = 'all', query = '', open = new Set();

const current = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
const siteName = (k) => ({ 'file://': 'Local files', '*': 'Every site' })[k] || k;
const favicon = (k) => `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent('https://' + k)}&size=32`;
// replaceChildren would print arrays and null as text, so flatten them first.
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(3).filter((x) => x != null && x !== false));
const validSelector = (s) => { try { document.createElement('div').matches(s); return !!s.trim(); } catch { return false; } };

async function load() {
  const all = await chrome.storage.local.get(null);
  sites = {};
  for (const [k, v] of Object.entries(all)) if (k.startsWith('s:') && !RG.isEmpty(v)) sites[k.slice(2)] = v;
  cfg = await RG.settings();
  RG.applyLook(cfg);
  drawSites();
  // Leave the main area alone while someone is typing in it.
  if (!$('main').contains(document.activeElement) || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) || document.activeElement.type === 'checkbox') drawMain();
}

let toastTimer;
function toast(text, undo) {
  $('toast').replaceChildren(text, ...(undo ? [h('button', { onclick: async () => { $('toast').hidden = true; await undo(); } }, 'Undo')] : []));
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, undo ? 7000 : 3500);
}
const run = async (msg) => { try { return await send(msg); } catch (e) { toast(e.message); } };

function ask(title, text, buttons) {
  return new Promise((done) => {
    const d = $('dialog');
    d.replaceChildren(h('h2', {}, title), h('p', {}, text),
      h('div', { className: 'bar' }, h('button', { className: 'btn', onclick: () => d.close('') }, 'Cancel'),
        buttons.map(([value, name, cls]) => h('button', { className: 'btn ' + (cls || ''), onclick: () => d.close(value) }, name))));
    d.returnValue = '';
    d.onclose = () => done(d.returnValue);
    d.showModal();
  });
}

// ---- Sidebar ----
const hit = (k, r) => !query || k.includes(query) || `${RG.title(r)} ${r.sel} ${(r.parts || []).map((p) => p.from + p.to).join(' ')}`.toLowerCase().includes(query);
const strip = (rules, cls = '') => h('div', { className: 'strip ' + cls }, rules.map((r) => h('span', { className: `${r.type}${r.on ? '' : ' off'}`, title: RG.title(r) })));

function drawSites() {
  const keys = Object.keys(sites).filter((k) => !query || k.includes(query) || sites[k].rules.some((r) => hit(k, r))).sort((a, b) => (b === '*') - (a === '*') || a.localeCompare(b));
  $('settings').setAttribute('aria-current', String(current() === 'settings'));
  $('sites').replaceChildren(...keys.map((k) => h('button', {
    'aria-current': String(k === current()), className: sites[k].on ? '' : 'off-site', onclick: () => { location.hash = encodeURIComponent(k); },
  }, h('img', { src: k === '*' ? '../icons/icon32.png' : favicon(k), alt: '' }), h('span', { className: 'host', title: k }, siteName(k)), h('span', { className: 'count' }, sites[k].on ? String(sites[k].rules.length + RG.extras(sites[k])) : 'Off'), sites[k].rules.length ? strip(sites[k].rules) : '')),
  ...(keys.length ? [] : [h('p', {}, query ? 'No matches.' : 'Sites you change show up here.')]));
}

// ---- Main area ----
function drawMain() {
  const k = current();
  if (k === 'settings') return drawSettings();
  if (sites[k]) return drawSite(k);
  const first = Object.keys(sites).length;
  fill($('main'), h('div', { className: 'welcome' },
    h('div', { innerHTML: RG.MARK }),
    h('h1', {}, first ? 'Pick a site to see its changes' : 'Make any website look the way you want'),
    h('dl', {},
      h('dt', { className: 'hide', icon: 'hide' }, 'Hide'), h('dd', {}, 'Click ads, popups and clutter and they’re gone for good.'),
      h('dt', { className: 'edit', icon: 'edit' }, 'Edit'), h('dd', {}, 'Change text, links, pictures and icons.'),
      h('dt', { className: 'style', icon: 'style' }, 'Style'), h('dd', {}, 'Change colours, sizes and spacing, or write CSS.')),
    h('p', { className: 'lead' }, 'Open any website and click the Retouch icon in the toolbar, or right-click something on the page.'),
    h('div', { className: 'bar' }, h('button', { className: 'btn', onclick: () => $('file').click() }, 'Import a backup'))));
}

const THEME_NOTES = (t) => [t.colors.length && `${t.colors.length} colour${t.colors.length > 1 ? 's' : ''}`, t.radius !== 1 && (t.radius ? `corners ${t.radius}×` : 'square corners'), t.size !== 1 && `text ${Math.round(t.size * 100)}%`, t.flat && 'no shadows'].filter(Boolean).join(', ');
const remove = (name, onclick) => h('button', { className: 'ib', icon: 'trash', title: 'Delete', 'aria-label': name, onclick });

function fontRows(k, s) {
  return (s.fonts || []).map((f, i) => h('div', { className: 'setting font' }, h('div', {}, h('b', {}, `${f.from === '*' ? 'All text' : f.from} is now ${f.to}`), h('p', {}, k === '*' ? 'On every site, unless a site has its own swap' : f.on ? 'Font swap' : 'Kept original here')),
    h('div', { className: 'bar', style: 'margin:0' },
      h('label', { className: 'switch' }, h('input', { type: 'checkbox', checked: f.on, 'aria-label': `${f.to} on`, onchange: (e) => run({ op: 'fonts', key: k, fonts: s.fonts.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)) }) }), h('i')),
      remove('Delete font swap', () => run({ op: 'fonts', key: k, fonts: s.fonts.filter((_, j) => j !== i) })))));
}

function drawSite(k) {
  const s = sites[k];
  if (k === '*') return fill($('main'), h('h1', {}, 'Every site'), h('p', { className: 'lead', style: 'margin-bottom:14px' }, 'Font swaps used everywhere. Add one from Fonts in the popup by choosing “On every site”.'), fontRows(k, s));
  const shown = s.rules.filter((r) => (filter === 'all' || r.type === filter) && (hit(k, r))).reverse();
  const count = (t) => s.rules.filter((r) => r.type === t).length;
  const css = h('textarea', { id: 'sitecss', className: 'code', spellcheck: false, value: s.css, placeholder: 'body { font-size: 18px; }' });
  fill($('main'), 
    h('div', { className: 'head' }, h('h1', {}, siteName(k)),
      h('label', { className: 'switch', title: 'Turn Retouch on or off for this site' }, h('input', { type: 'checkbox', checked: s.on, 'aria-label': 'Retouch on this site', onchange: (e) => run({ op: 'enable', key: k, on: e.target.checked }) }), h('i'))),
    h('p', { className: 'lead' }, s.on ? 'Your changes are on for this site.' : 'Your changes are off for this site. Nothing is deleted.'),
    s.rules.length ? strip(s.rules, 'big-strip') : null,
    h('div', { className: 'bar' },
      k !== 'file://' && h('button', { className: 'btn', icon: 'open', onclick: () => chrome.tabs.create({ url: 'https://' + k }) }, 'Open site'),
      h('button', { className: 'btn', id: 'undo', icon: 'undo', onclick: async () => { const r = await run({ op: 'undo', key: k }); if (r && !r.moved) toast('Nothing to undo'); } }, 'Undo'),
      h('button', { className: 'btn', id: 'redo', icon: 'redo', onclick: async () => { const r = await run({ op: 'redo', key: k }); if (r && !r.moved) toast('Nothing to redo'); } }, 'Redo'),
      h('button', { className: 'btn', onclick: () => download({ [k]: s }, siteName(k).replace(/\W+/g, '-')) }, 'Export this site'),
      h('span', { className: 'gap' }),
      h('button', {
        className: 'btn bad', icon: 'trash', onclick: async () => {
          const saved = await run({ op: 'deleteSite', key: k });
          if (!saved) return;
          location.hash = '';
          toast(`Deleted all changes for ${siteName(k)}`, async () => { await run({ op: 'restoreSite', key: k, saved }); location.hash = encodeURIComponent(k); });
        },
      }, 'Delete all')),
    h('div', { className: 'filters', role: 'group', 'aria-label': 'Show' }, [['all', `All ${s.rules.length}`], ...Object.entries(TYPES).map(([t, x]) => [t, `${x.done} ${count(t)}`])]
      .map(([t, name]) => h('button', { className: t, 'aria-pressed': String(filter === t), onclick: () => { filter = t; drawMain(); } }, name))),
    h('div', { style: 'margin-top:14px' }, shown.length ? shown.map((r) => card(k, r)) : h('p', { className: 'lead' }, 'Nothing to show here.')),
    h('h2', {}, 'Whole-site looks'),
    h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Pure black'), h('p', {}, 'Turns the site’s dark design true black, and switches that design on first if it can.')),
      h('label', { className: 'switch' }, h('input', { type: 'checkbox', checked: !!s.black, 'aria-label': 'Pure black', onchange: (e) => run({ op: 'black', key: k, on: e.target.checked }) }), h('i'))),
    s.theme && h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Site design'), h('p', {}, `Changed: ${THEME_NOTES(s.theme)}`),
      s.theme.colors.length ? h('div', { className: 'dots swaps' }, s.theme.colors.map((c) => h('i', { style: `background:${c.to}`, title: `${c.from} is now ${c.to}` }))) : null), remove('Delete site design', () => run({ op: 'theme', key: k, theme: null }))),
    s.tweaks?.title && h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Tab name'), h('p', {}, s.tweaks.title)), remove('Delete tab name', () => run({ op: 'tweaks', key: k, patch: { title: '' } }))),
    s.tweaks?.icon && h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Tab icon'), h('p', {}, h('img', { src: s.tweaks.icon, alt: '', width: 24, height: 24 }))), remove('Delete tab icon', () => run({ op: 'tweaks', key: k, patch: { icon: '' } }))),
    s.tweaks?.newTab && h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Open links in a new tab'), h('p', {}, s.tweaks.newTab === 'all' ? 'All links' : 'Links to other sites')), remove('Delete', () => run({ op: 'tweaks', key: k, patch: { newTab: '' } }))),
    s.tweaks?.set && h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Ready-made set'), h('p', {}, s.tweaks.set === 'off' ? 'None on this site' : RG.SETS[s.tweaks.set.split(' ')[0]])), remove('Delete', () => run({ op: 'tweaks', key: k, patch: { set: '' } }))),
    s.tweaks?.drops && h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Dropdowns'), h('p', {}, s.tweaks.drops === 'on' ? 'Match the site' : 'Original')), remove('Delete', () => run({ op: 'tweaks', key: k, patch: { drops: '' } }))),
    Object.entries(RG.TWEAKS).filter(([t]) => s.tweaks?.[t]).map(([t, [name, about]]) => h('div', { className: 'setting' }, h('div', {}, h('b', {}, name), h('p', {}, about)), remove(`Delete ${name}`, () => run({ op: 'tweaks', key: k, patch: { [t]: false } })))),
    fontRows(k, s),
    h('p', { className: 'lead', style: 'margin-top:12px' }, 'To add more, open the site and choose Fonts, Design or Tweaks in the Retouch popup.'),
    h('h2', {}, 'Extra CSS for this site'),
    h('p', { className: 'lead' }, 'Runs on every page of this site.'),
    css,
    h('div', { className: 'bar' }, h('button', { className: 'btn main', onclick: async () => { if (await run({ op: 'css', key: k, css: css.value })) toast('CSS saved'); } }, 'Save CSS')),
  );
}

function card(k, r) {
  const save = (patch) => run({ op: 'update', key: k, id: r.id, patch });
  const name = h('input', {
    className: 'name', value: RG.title(r), title: 'Click to rename', 'aria-label': 'Name', spellcheck: false,
    onkeydown: (e) => { if (e.key === 'Enter') name.blur(); },
    onchange: () => save({ label: name.value.trim() }),
  });
  const more = h('div', { className: 'more', hidden: !open.has(r.id) });
  if (open.has(r.id)) more.append(...details(r, save));
  return h('article', { className: `rule ${r.type}${r.on ? '' : ' off'}` },
    h('div', { className: 'top' },
      h('div', { className: 'thumb' }, r.thumb ? h('img', { src: r.thumb, alt: '' }) : h('span', { icon: r.type })),
      h('div', { className: 'what' }, name, h('p', { title: r.sel }, `${TYPES[r.type].done} ${new Date(r.at).toLocaleDateString()}${r.path ? `, only on ${r.path}` : ''}`)),
      h('button', {
        className: 'btn', 'aria-expanded': String(open.has(r.id)), onclick: (e) => {
          const now = !open.has(r.id);
          if (now) open.add(r.id); else open.delete(r.id);
          more.replaceChildren(...(now ? details(r, save) : []));
          more.hidden = !now;
          e.currentTarget.textContent = now ? 'Close' : 'Details';
          e.currentTarget.setAttribute('aria-expanded', String(now));
        },
      }, open.has(r.id) ? 'Close' : 'Details'),
      h('label', { className: 'switch small', title: r.on ? 'On' : 'Off' }, h('input', { type: 'checkbox', checked: r.on, 'aria-label': 'On', onchange: (e) => save({ on: e.target.checked }) }), h('i')),
      h('button', { className: 'ib', icon: 'trash', title: 'Delete', 'aria-label': 'Delete', onclick: async () => { if (await run({ op: 'remove', key: k, ids: [r.id] })) toast('Deleted', () => run({ op: 'undo', key: k })); } })),
    more);
}

function details(r, save) {
  const field = (name, value, onsave, props = {}, tag = 'input') => [
    h('span', {}, name),
    h(tag, { className: 'text-in', value, spellcheck: false, 'aria-label': name, onchange: (e) => onsave(e.target.value, e.target), ...props }),
  ];
  const out = [
    ...field('Selector', r.sel, (v, el) => { const ok = validSelector(v); el.classList.toggle('invalid', !ok); if (ok) save({ sel: v }); else toast('That isn’t a valid CSS selector, so it wasn’t saved.'); }, { className: 'text-in code' }),
    ...field('Pages', r.path, (v) => save({ path: v.trim() }), { placeholder: 'Whole site', className: 'text-in code' }),
    h('p', { className: 'note' }, 'Leave empty for the whole site. Use * for any text, like /watch*'),
  ];
  (r.parts || []).forEach((p, i) => out.push(...field(r.parts.length > 1 ? `Text ${i + 1}` : 'Text', p.to, (v) => save({ parts: r.parts.map((x, j) => (j === i ? { ...x, to: v } : x)) }), { rows: 2 }, 'textarea'), p.from ? h('p', { className: 'note' }, `Was: ${p.from.slice(0, 200)}`) : ''));
  for (const [a, v] of Object.entries(r.attrs || {})) out.push(...field(a === 'href' ? 'Link' : 'Placeholder', v, (x) => save({ attrs: { ...r.attrs, [a]: x } })));
  if (r.image) {
    out.push(h('span', {}, 'New image'), h('img', { className: 'preview', src: r.image.src, alt: '' }));
    if (!r.image.src.startsWith('data:')) out.push(...field('Image address', r.image.src, (v) => { if (v.trim()) save({ image: { ...r.image, src: v.trim() } }); }));
  }
  if (r.type === 'style') {
    const text = [...Object.entries(r.css || {}).map(([p, v]) => `${p}: ${v};`), r.raw].filter(Boolean).join('\n');
    out.push(...field('CSS', text, (v) => save({ css: {}, raw: v }), { rows: Math.min(10, text.split('\n').length + 1), className: 'code' }, 'textarea'));
  }
  if (r.block) out.push(h('span', {}, 'Not downloaded'), h('div', {}, r.block.map((b) => h('p', { className: 'code', style: 'overflow-wrap:anywhere;padding-top:7px' }, b.slice(2))), h('button', { className: 'btn', style: 'margin-top:8px', onclick: () => save({ block: [] }) }, 'Allow it to load')));
  return out;
}

// ---- Settings ----
async function drawSettings() {
  const set = (patch) => run({ op: 'settings', patch });
  const toggle = (name, text, prop) => h('div', { className: 'setting' }, h('div', {}, h('b', {}, name), h('p', {}, text)),
    h('label', { className: 'switch' }, h('input', { type: 'checkbox', checked: cfg[prop], 'aria-label': name, onchange: (e) => set({ [prop]: e.target.checked }) }), h('i')));
  const [cmds, { fonts: own }] = await Promise.all([chrome.commands.getAll(), RG.send({ op: 'myFonts' })]);
  const addFont = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2', multiple: true, hidden: true, onchange: async () => {
    try {
      for (const f of addFont.files) {
        if (f.size > 20e6) throw new Error(`${f.name} is over 20 MB. Pick a smaller one.`);
        const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
        await RG.send({ op: 'addFont', data, name: f.name });
      }
    } catch (e) { toast(e.message || 'That file couldn’t be read.'); }
    drawSettings();
  } });
  if (current() !== 'settings') return;
  fill($('main'), 
    h('h1', {}, 'Settings'),
    h('h2', { style: 'margin-top:20px' }, 'Appearance'),
    h('div', { className: 'setting' }, h('b', {}, 'Theme'),
      h('select', { 'aria-label': 'Theme', onchange: (e) => set({ theme: e.target.value }) }, Object.entries(RG.THEMES).map(([v, t]) => h('option', { value: v, selected: v === cfg.theme }, t)))),
    h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Accent colour'), h('p', {}, 'For buttons and switches. Hide, Edit and Style keep their own colours.')),
      h('div', { className: 'dots', role: 'group', 'aria-label': 'Accent colour' }, Object.entries(RG.ACCENTS).map(([v, a]) => h('button', { title: a[0], 'aria-label': a[0], 'aria-pressed': String(v === cfg.accent), style: `--dot:light-dark(${a[1]},${a[3]})`, onclick: () => set({ accent: v }) })))),
    h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Toolbar on the page'), h('p', {}, 'Where it opens. You can still move it while you work.')),
      h('div', { className: 'seg', role: 'group', 'aria-label': 'Toolbar on the page' }, [['bottom', 'Bottom'], ['top', 'Top']].map(([v, name]) => h('button', { 'aria-pressed': String(v === cfg.dock), onclick: () => set({ dock: v }) }, name)))),
    h('h2', {}, 'Every website'),
    h('p', { className: 'lead' }, 'One style for the whole web. A site’s own choice, under Design in the popup, wins over this.'),
    h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Ready-made set'), h('p', {}, 'Restyles buttons, fields, dropdowns, checkboxes, sliders, tables, tabs, lists and more.')),
      h('select', { 'aria-label': 'Ready-made set', onchange: (e) => set({ set: e.target.value && e.target.value + (/ own$/.test(cfg.set) ? ' own' : '') }) }, [['', 'None'], ...Object.entries(RG.SETS)].map(([v, n]) => h('option', { value: v, selected: v === cfg.set.split(' ')[0] }, n)))),
    cfg.set ? h('div', { className: 'setting' }, h('div', {}, h('b', {}, 'Keep each site’s colour'), h('p', {}, 'Takes the shapes from the set and the main colour from the site.')),
      h('label', { className: 'switch' }, h('input', { type: 'checkbox', checked: / own$/.test(cfg.set), 'aria-label': 'Keep each site’s colour', onchange: (e) => set({ set: cfg.set.split(' ')[0] + (e.target.checked ? ' own' : '') }) }), h('i'))) : null,
    toggle('Dropdowns that match the site', 'Plain browser dropdowns on every site take the site’s own colours, font and corners. Change it for one site in Tweaks.', 'drops'),
    h('h2', {}, 'General'),
    toggle('Don’t load hidden things at all', 'Hide also stops pictures, videos and frames from downloading. Off, they load and stay hidden. You can switch this in the Hide bar too.', 'block'),
    toggle('Save small previews', 'Keeps a tiny picture of what you hid, only on this computer.', 'thumbs'),
    toggle('Show a count on the icon', 'The number of changes active on the current page.', 'badge'),
    toggle('Right-click menu', 'Hide, edit or restyle from the page’s right-click menu.', 'menu'),

    cfg.looks.length ? [h('h2', {}, 'Saved looks'), h('p', { className: 'lead' }, 'Use these from the Style tool on any site.'),
      cfg.looks.map((l) => h('div', { className: 'setting' }, h('span', {}, l.name), h('button', { className: 'ib', icon: 'trash', title: 'Delete', 'aria-label': `Delete ${l.name}`, onclick: () => set({ looks: cfg.looks.filter((x) => x !== l) }) })))] : null,

    h('h2', {}, 'Your fonts'),
    h('p', { className: 'lead' }, 'Font files from this computer. Use them from Fonts in the popup. Backups don’t include them.'),
    own.map((f) => h('div', { className: 'setting' }, h('div', {}, h('b', {}, f.n), h('p', {}, `${f.files.length} file${f.files.length === 1 ? '' : 's'}`)), h('button', { className: 'ib', icon: 'trash', title: 'Delete', 'aria-label': `Delete ${f.n}`, onclick: async () => { try { await RG.send({ op: 'removeFont', family: f.n }); } catch (e) { toast(e.message); } drawSettings(); } }))),
    h('div', { className: 'bar' }, h('button', { className: 'btn', onclick: () => addFont.click() }, 'Add font files'), addFont),

    h('h2', {}, 'Shortcuts to start'),
    h('p', { className: 'lead' }, 'Chrome manages these. An empty one is usually taken by another extension.'),
    cmds.filter((c) => c.description).map((c) => h('div', { className: 'setting' }, h('span', {}, c.description), h('b', {}, c.shortcut || 'Not set'))),
    h('div', { className: 'bar' }, h('button', { className: 'btn', onclick: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) }, 'Change in Chrome')),

    h('h2', {}, 'Keys while picking'),
    h('p', { className: 'lead' }, 'Arrow up and down also change the selection, and 1, 2 and 3 switch tools.'),
    Object.entries(RG.KEY_LABELS).map(([action, name]) => h('div', { className: 'setting' }, h('span', {}, name),
      h('button', { className: 'key', 'aria-label': `${name}: ${RG.keyName(cfg.keys[action])}`, onclick: (e) => record(e.currentTarget, action) }, RG.keyName(cfg.keys[action])))),
    h('div', { className: 'bar' }, h('button', { className: 'btn', onclick: () => set({ keys: RG.DEFAULTS.keys }) }, 'Reset keys')),

    h('h2', {}, 'Backup'),
    h('p', { className: 'lead' }, 'Export everything to a file, or import a backup.'),
    h('div', { className: 'bar' },
      h('button', { className: 'btn main', onclick: () => download(sites, 'all') }, 'Export all'),
      h('button', { className: 'btn', onclick: () => $('file').click() }, 'Import'),
      h('span', { className: 'gap' }),
      h('button', {
        className: 'btn bad', onclick: async () => {
          if (!Object.keys(sites).length) return toast('There’s nothing to delete.');
          if (await ask('Delete every change?', `This removes your changes from ${Object.keys(sites).length} sites and can’t be undone. Export a backup first if you might want them.`, [['yes', 'Delete everything', 'bad']])) {
            if (await run({ op: 'import', sites: {}, replace: true })) toast('Everything deleted');
          }
        },
      }, 'Delete everything')),
  );
}

function record(btn, action) {
  btn.textContent = 'Press a key';
  btn.classList.add('rec');
  const end = () => { removeEventListener('keydown', onkey, true); btn.removeEventListener('blur', cancel); btn.classList.remove('rec'); };
  const cancel = () => { end(); btn.textContent = RG.keyName(cfg.keys[action]); };
  const onkey = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const clash = Object.keys(cfg.keys).find((a) => a !== action && cfg.keys[a].toLowerCase() === e.key.toLowerCase());
    const fixed = /^([123]|Tab|Enter|ArrowUp|ArrowDown)$/.test(e.key);
    if (clash || fixed) { cancel(); return toast(clash ? `${RG.keyName(e.key)} is already used for “${RG.KEY_LABELS[clash]}”.` : `${RG.keyName(e.key)} is reserved. Pick another key.`); }
    end();
    run({ op: 'settings', patch: { keys: { ...cfg.keys, [action]: e.key } } });
  };
  addEventListener('keydown', onkey, true);
  btn.addEventListener('blur', cancel);
}

// ---- Backup ----
function download(data, name) {
  const file = new Blob([JSON.stringify({ app: 'retouch', version: 1, date: new Date().toISOString(), sites: data }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: `retouch-${name}-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    let data;
    try { data = JSON.parse(await file.text()); } catch { throw new Error('That file isn’t valid JSON, so nothing was imported.'); }
    const found = RG.readBackup(data);
    const nSites = Object.keys(found).length;
    const nRules = Object.values(found).reduce((n, s) => n + s.rules.length + RG.extras(s) + !!s.css, 0);
    if (!nSites) throw new Error('That backup is empty.');
    const how = await ask('Import this backup?', `The file has ${nRules} change${nRules === 1 ? '' : 's'} for ${nSites} site${nSites > 1 ? 's' : ''}. Adding keeps what you already have. Replacing deletes it first.`, [['replace', 'Replace all', 'bad'], ['merge', 'Add to mine', 'main']]);
    if (how && await run({ op: 'import', sites: found, replace: how === 'replace' })) toast(`Imported ${nRules} changes`);
  } catch (e) { toast(e.message); }
};

// ---- Start ----
$('mark').innerHTML = RG.MARK;
$('settings').innerHTML = RG.icon('gear') + 'Settings';
$('settings').onclick = () => { location.hash = 'settings'; };
$('search').oninput = (e) => { query = e.target.value.trim().toLowerCase(); drawSites(); if (current() !== 'settings') drawMain(); };
addEventListener('hashchange', () => { filter = 'all'; drawSites(); drawMain(); scrollTo(0, 0); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => RG.applyLook(cfg));
let pending;
chrome.storage.onChanged.addListener(() => { clearTimeout(pending); pending = setTimeout(load, 30); });
load();
