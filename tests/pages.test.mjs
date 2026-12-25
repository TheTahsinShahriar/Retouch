import { suite, eq } from './helpers.mjs';
import { mkdirSync } from 'node:fs';
const key = 'news.test';
const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const seed = [
  { type: 'hide', sel: '.ad', auto: 'Buy things now', tag: 'div' }, { type: 'hide', sel: '#frame', auto: 'Frame from news.test', tag: 'iframe', on: false },
  { type: 'edit', sel: '#masthead', auto: 'The Daily Page', parts: [{ i: 0, from: 'The Daily Page', to: 'My Page' }] }, { type: 'style', sel: 'h2', auto: 'Headlines', css: { color: 'rgb(200, 0, 0)' } }];
const popup = async (p, t) => { const id = await t.tabId(p); const q = await t.b.open(t.ext(`popup.html?tab=${id}`)); await q.until(() => host.textContent !== 'Retouch' || !blocked.hidden); await t.sleep(150); return q; };
await suite('pages', {
  'popup lists, peeks, switches off, removes and undoes': async (p, t) => {
    await t.op({ op: 'import', sites: { [key]: { rules: seed } } }); const q = await popup(p, t);
    eq(await q.eval(() => [host.textContent, document.querySelectorAll('#rules li').length, document.querySelectorAll('#strip > *').length]), ['news.test', 4, 4]);
    if (SHOTS) { await q.send('Emulation.setDeviceMetricsOverride', { width: 368, height: 600, deviceScaleFactor: 2, mobile: false }); await q.shot(SHOTS + '/popup.png'); await q.eval(() => { RG.applyLook({ theme: 'light' }); }); await t.sleep(400); await q.shot(SHOTS + '/popup-light.png'); }
    await q.eval(() => peek({ all: true })); await t.sleep(200); eq([await t.shown(p, '.ad'), await p.eval(() => masthead.textContent)], [1, 'The Daily Page'], 'peek');
    await q.eval(() => peek({})); await t.sleep(200); await t.expect(p, '.ad', 0, 'peek end');
    await q.eval(() => peek({ all: true })); await t.sleep(100); await q.eval(() => port.disconnect()); await t.sleep(200); await t.expect(p, '.ad', 0, 'closing the popup ends the peek');
    await q.eval(() => on.click()); await t.sleep(250); await t.expect(p, '.ad', 1, 'off'); await q.eval(() => on.click()); await t.sleep(250); await t.expect(p, '.ad', 0, 'on');
    await q.eval(() => document.querySelector('#rules li:last-child [title=Remove]').click()); await t.sleep(250); await t.expect(p, '.ad', 1, 'removed');
    await q.eval(() => undo.click()); await t.sleep(250); await t.expect(p, '.ad', 0, 'undone'); eq(q.errors, []);
  },
  'popup renames without losing the change': async (p, t) => {
    await t.op({ op: 'import', sites: { [key]: { rules: seed } } }); const q = await popup(p, t);
    await q.eval(() => { const n = document.querySelector('#rules .name'); n.focus(); n.value = 'Red titles'; n.blur(); }); await t.sleep(250);
    const r = (await t.rules()).rules[3]; eq([r.label, r.css.color], ['Red titles', 'rgb(200, 0, 0)']);
  },
  'badge shows the active count': async (p, t) => {
    await t.op({ op: 'import', sites: { [key]: { rules: seed } } }); await t.sleep(250); const id = await t.tabId(p);
    eq(await t.sw.eval((i) => chrome.action.getBadgeText({ tabId: i }), id), '3');
  },
  'dashboard edits, filters, deletes a site and restores it': async (p, t) => {
    await t.op({ op: 'import', sites: { [key]: { rules: seed }, 'example.com': { rules: seed.slice(0, 2) } } });
    const q = await t.b.open(t.ext('dashboard.html') + '#' + key); await q.until(() => document.querySelectorAll('.rule').length === 4);
    if (SHOTS) { await q.eval(() => document.querySelectorAll('.rule .btn')[0].click()); await q.shot(SHOTS + '/dashboard.png'); await q.eval(() => { RG.applyLook({ theme: 'light' }); }); await t.sleep(400); await q.shot(SHOTS + '/dashboard-light.png'); }
    else await q.eval(() => document.querySelectorAll('.rule .btn')[0].click());
    await q.eval(() => { const s = document.querySelector('.more input'); s.value = 'h2[['; s.dispatchEvent(new Event('change')); }); await t.sleep(150);
    eq((await t.rules()).rules[3].sel, 'h2', 'invalid selector refused');
    await q.eval(() => { const c = document.querySelector('.more textarea'); c.value = 'color: rgb(0, 9, 0);'; c.dispatchEvent(new Event('change')); }); await t.sleep(250);
    eq(await p.eval(() => getComputedStyle(document.querySelector('h2')).color), 'rgb(0, 9, 0)', 'style edited');
    await q.eval(() => document.querySelector('.filters .hide').click()); eq(await q.eval(() => document.querySelectorAll('.rule').length), 2, 'filter');
    await q.eval(() => [...document.querySelectorAll('main .btn')].find((b) => b.textContent === 'Delete all').click()); await t.sleep(300); eq((await t.rules()).rules.length, 0, 'deleted');
    await q.eval(() => document.querySelector('#toast button').click()); await t.sleep(300); eq((await t.rules()).rules.length, 4, 'restored'); eq(q.errors, []);
  },
  'imports a backup through the dialog and refuses other files': async (p, t) => {
    const q = await t.b.open(t.ext('dashboard.html')); await q.until(() => document.querySelector('.welcome')); if (SHOTS) await q.shot(SHOTS + '/welcome.png');
    const give = (text) => q.eval((d) => { const x = new DataTransfer(); x.items.add(new File([d], 'b.json')); file.files = x.files; file.dispatchEvent(new Event('change')); }, text);
    const site = { rules: [{ type: 'hide', sel: '.ad', label: 'Ad box' }], black: true, theme: { colors: [{ role: 'bg', from: '#ffffff', to: '#ffeedd' }, { role: 'bg', from: 'red', to: '#ffeedd' }], radius: 9 }, tweaks: { title: 'News', icon: 'javascript:1', quiet: 1 } };
    await give(JSON.stringify({ app: 'retouch', sites: { [key]: site } })); await q.until(() => dialog.open);
    await q.eval(() => [...dialog.querySelectorAll('button')].find((b) => b.textContent === 'Add to mine').click()); await t.sleep(300);
    const s = await t.rules(); eq([s.rules.map((r) => r.label), s.black, s.theme, s.tweaks], [['Ad box'], true, { colors: [{ role: 'bg', from: '#ffffff', to: '#ffeedd' }], radius: 4, size: 1, flat: false }, { title: 'News', quiet: true }]);
    await t.expect(p, '.ad', 0);
    await give('{"a":1}'); await t.sleep(200); eq(await q.eval(() => /isn’t a Retouch/.test(document.querySelector('#toast').textContent)), true, 'bad file message'); eq(q.errors, []);
  },
  'settings save, keys can be rebound, clashes are refused': async (p, t) => {
    const q = await t.b.open(t.ext('dashboard.html') + '#settings'); await q.until(() => document.querySelectorAll('.key').length === 7); if (SHOTS) await q.shot(SHOTS + '/settings.png');
    const bind = async (i, k) => { await q.eval((n) => { const b = document.querySelectorAll('.key')[n]; b.focus(); b.click(); }, i); await q.key(k); await t.sleep(200); };
    await bind(0, 'e'); await bind(1, 'e');
    const keys = await t.sw.eval(async () => (await RG.settings()).keys); eq([keys.widen, keys.narrow], ['e', 's']); eq(q.errors, []);
  },
});
