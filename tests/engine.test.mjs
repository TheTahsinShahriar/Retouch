import { suite, eq } from './helpers.mjs';
const key = 'news.test';
await suite('engine', {
  'hides after reload and beats inline !important': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'hide', sel: '.ad' } });
    await t.sleep(150); await t.expect(p, '.ad', 0, 'live');
    await p.goto(t.site + '/other'); await t.expect(p, '.ad', 0, 'after reload');
    await t.op({ op: 'undo', key }); await t.sleep(150); await t.expect(p, '.ad', 1, 'after undo');
    await t.op({ op: 'redo', key }); await t.sleep(150); await t.expect(p, '.ad', 0, 'after redo');
  },
  'a broken selector does not break the others': async (p, t) => {
    await t.op({ op: 'import', sites: { [key]: { rules: [{ type: 'hide', sel: 'div[[[' }, { type: 'hide', sel: '.card' }] } } });
    await t.sleep(150); await t.expect(p, '.card', 0);
  },
  'text edits keep listeners, survive page updates and restore': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: '#masthead', parts: [{ i: 0, from: 'The Daily Page', to: 'My Page' }] } });
    await t.sleep(150); eq(await p.eval(() => masthead.textContent), 'My Page');
    await p.eval(() => { masthead.firstChild.data = 'Changed by site'; }); await t.sleep(120);
    eq(await p.eval(() => masthead.textContent), 'My Page', 'after site update');
    eq(await p.eval(() => { masthead.click(); return clicks; }), 1, 'listener');
    await t.op({ op: 'enable', key, on: false }); await t.sleep(150);
    eq(await p.eval(() => masthead.textContent), 'Changed by site', 'restored to latest');
  },
  'a page that fights back does not loop forever': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: '#masthead', parts: [{ i: 0, from: 'x', to: 'Mine' }] } });
    await p.eval(() => { window.n = 0; new MutationObserver(() => { if (masthead.textContent !== 'Site') { n++; masthead.firstChild.data = 'Site'; } }).observe(masthead, { childList: true, characterData: true, subtree: true }); masthead.firstChild.data = 'Go'; });
    await t.sleep(1200); const n = await p.eval(() => n); if (n > 310) throw new Error('ran ' + n + ' times');
    eq(await p.eval(() => 1 + 1), 2);
  },
  'mixed text keeps its markup; links and placeholders change': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: '.card:nth-of-type(1) > p', parts: [{ i: 1, from: 'Writer 1', to: 'Ada' }] } });
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: 'a.login', attrs: { href: '/in' } } });
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: 'input', attrs: { placeholder: 'Find' } } });
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: 'header', attrs: { href: 'javascript:alert(1)' } } });
    await t.sleep(150);
    eq(await p.eval(() => [document.querySelector('.card p').innerHTML, document.querySelector('a').getAttribute('href'), document.querySelector('input').placeholder]), ['By <b>Ada</b> in the city', '/in', 'Find']);
    eq(await p.eval(() => /javascript/.test(document.querySelector('header').outerHTML.split('>')[0])), false, 'script link');
  },
  'images, icons and styles': async (p, t) => {
    const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/%3E';
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: '.hero', image: { kind: 'img', src, fit: 'contain', w: 320, h: 160 } } });
    await t.op({ op: 'add', key, rule: { type: 'edit', sel: '.logo', image: { kind: 'svg', src, fit: 'contain' } } });
    await t.op({ op: 'add', key, rule: { type: 'style', sel: 'h2', css: { color: 'rgb(1, 2, 3)' }, raw: 'letter-spacing: 2px; } body { display: none' } });
    await t.op({ op: 'css', key, css: 'aside{opacity:.5}' });
    await t.sleep(150);
    const r = await p.eval(() => { const g = (s) => getComputedStyle(document.querySelector(s)); return [/svg/.test(g('.hero').content), g('.hero').width, g('.logo circle').display, /svg/.test(g('.logo').backgroundImage), g('h2').color, g('h2').letterSpacing, g('body').display, g('aside').opacity]; });
    eq(r, [true, '320px', 'none', true, 'rgb(1, 2, 3)', '2px', 'block', '0.5']);
  },
  'page-only changes follow single-page navigation': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'hide', sel: '.card', path: '/list*' } });
    await t.sleep(120); await t.expect(p, '.card', 3, 'elsewhere');
    await p.eval(() => history.pushState(0, '', '/list?p=2')); await t.sleep(150); await t.expect(p, '.card', 0, 'on list');
    await p.eval(() => history.pushState(0, '', '/home')); await t.sleep(150); await t.expect(p, '.card', 3, 'left list');
  },
  'own CSS may use variables': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'style', sel: '#masthead', css: {}, raw: '--x: rgb(9, 8, 7); border: 3px solid var(--x); background: var(--x); padding: 4px' } });
    await p.until(() => getComputedStyle(masthead).borderTopColor === 'rgb(9, 8, 7)'); eq(await p.eval(() => [getComputedStyle(masthead).backgroundColor, getComputedStyle(masthead).paddingLeft]), ['rgb(9, 8, 7)', '4px']);
  },
  'network blocking stops the request, only when asked': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'hide', sel: '#frame', block: [t.site.replace('http://', '||') + '/ad.html'] } });
    await t.sleep(1000); t.hits.length = 0; await p.goto(t.site + '/x');
    eq(t.hits.includes('/ad.html'), false, 'blocked'); eq(t.hits.includes('/hero.png'), true, 'others load');
    await t.op({ op: 'enable', key, on: false }); await t.sleep(1000); t.hits.length = 0; await p.goto(t.site + '/y');
    eq(t.hits.includes('/ad.html'), true, 'loads when off');
  },
  'works under a strict content security policy': async (p, t) => {
    await t.op({ op: 'add', key, rule: { type: 'style', sel: 'h1', css: { color: 'rgb(9, 9, 9)' } } });
    await p.goto(t.site + '/csp'); eq(await p.eval(() => getComputedStyle(masthead).color), 'rgb(9, 9, 9)');
  },
  'twenty changes at once all land': async (p, t) => {
    await t.sw.eval(async (k) => { await Promise.all([...Array(20)].map((_, i) => OPS.add({ key: k, rule: { type: 'hide', sel: '.x' + i } }))); }, key);
    eq((await t.rules()).rules.length, 20);
  },
});
