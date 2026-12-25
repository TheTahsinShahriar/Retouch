// Pure black, site design, tab names, tweaks, swaps for every site, and who gets the keys.
import { suite, eq } from './helpers.mjs';

const key = 'news.test';
const SHOTS = process.env.SHOTS;
const css = (p, sel, prop) => p.eval((s, x) => getComputedStyle(document.querySelector(s))[x], sel, prop);
const panel = (re) => new RegExp(re).test(__retouch.ui?.root.querySelector('.panel')?.innerText || '');
const ready = async (t, p, re) => { for (let i = 0; i < 120; i++) { if (await t.ui(p, panel, re).catch(() => 0)) return; await t.sleep(50); } throw new Error('No panel with ' + re); };
const theme = (t, o) => t.op({ op: 'theme', key, theme: { colors: [], ...o } });

await suite('look', {
  'pure black keeps cards and colours apart': async (p, t) => {
    const read = () => p.eval(() => ['body', '.box', '.go'].map((s) => getComputedStyle(document.querySelector(s)).backgroundColor));
    await p.goto(t.site + '/dark'); await t.op({ op: 'black', key, on: true }); await t.sleep(300);
    const black = ['rgb(0, 0, 0)', 'rgb(10, 10, 12)', 'rgb(200, 30, 60)']; eq(await read(), black); if (SHOTS) await p.shot(SHOTS + '/black.png');
    await p.goto(t.site + '/dark?again'); await t.sleep(200); eq(await read(), black, 'after reload');
    await t.op({ op: 'black', key, on: false }); await t.sleep(200); eq((await read())[0], 'rgb(24, 26, 32)', 'off');
  },
  'pure black switches on the site’s own dark design': async (p, t) => {
    const body = () => css(p, 'body', 'backgroundColor');
    await t.op({ op: 'black', key, on: true });
    for (const [path, on, off] of [['/media', 'rgb(0, 0, 0)', 'rgb(250, 250, 250)'], ['/attr', 'rgb(0, 0, 0)', 'rgb(255, 255, 255)'], ['/skin', 'rgb(0, 0, 0)', 'rgb(255, 255, 255)'], ['/bare', 'rgb(0, 0, 0)', 'rgb(255, 255, 255)'], ['/class', 'rgb(0, 0, 0)', 'rgb(255, 255, 255)']]) {
      await p.goto(t.site + path); await t.sleep(300); eq(await body(), on, path);
      await t.op({ op: 'black', key, on: false }); await t.sleep(200); eq(await body(), off, path + ' off'); await t.op({ op: 'black', key, on: true });
    }
    eq(await p.eval(() => document.documentElement.className), 'app dark'); await t.op({ op: 'black', key, on: false }); await t.sleep(200); eq(await p.eval(() => document.documentElement.className), 'app light');
  },
  'pure black leaves a light site alone, until it turns dark': async (p, t) => {
    await t.op({ op: 'black', key, on: true }); await p.goto(t.site + '/'); await t.sleep(300);
    eq([await css(p, 'html', 'backgroundColor'), await css(p, 'html', 'filter')], ['rgba(0, 0, 0, 0)', 'none']);
    await p.goto(t.site + '/switch'); await t.sleep(200); await p.eval(() => { document.documentElement.id = 'x'; document.documentElement.className = 'evening'; }); await p.until(() => getComputedStyle(document.documentElement).backgroundColor === 'rgb(0, 0, 0)');
  },
  'pure black reaches greys no rule explains': async (p, t) => {
    await t.op({ op: 'black', key, on: true }); await p.goto(t.site + '/mix'); await p.until(() => getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)');
  },
  'palette follows variables, hover, inline and other addresses': async (p, t) => {
    await p.goto(t.site + '/palette'); const read = () => p.eval(() => ['.var', '.hsl', '.inline', '.far', '.late', '.txt'].map((s) => { const c = getComputedStyle(document.querySelector(s)); return s === '.txt' ? c.color : c.backgroundColor; }));
    await p.until(() => getComputedStyle(document.querySelector('.far')).backgroundColor === 'rgb(255, 0, 0)');
    const before = await read(); eq(before, [...Array(5).fill('rgb(255, 0, 0)'), 'rgb(255, 0, 0)']);
    await theme(t, { colors: [{ role: 'bg', from: '#ff0000', to: '#0000ff' }] });
    await p.until(() => getComputedStyle(document.querySelector('.far')).backgroundColor === 'rgb(0, 0, 255)');
    eq(await read(), [...Array(5).fill('rgb(0, 0, 255)'), 'rgb(255, 0, 0)'], 'only backgrounds');
    await p.move(...await t.center(p, '.var')); await t.sleep(80); eq(await css(p, '.var', 'backgroundColor'), 'rgb(0, 128, 0)', 'hover still works');
    await p.move(5, 700); await t.op({ op: 'theme', key, theme: null }); await p.until(() => getComputedStyle(document.querySelector('.far')).backgroundColor === 'rgb(255, 0, 0)'); eq(await read(), before, 'put back');
    eq(await p.eval(() => [document.querySelector('.inline').getAttribute('style'), document.querySelector('[data-retouch-copy]')]), ['background: rgb(255, 0, 0);', null]);
  },
  'corners, text size and shadows scale': async (p, t) => {
    await p.goto(t.site + '/dark'); await theme(t, { radius: 2, size: 1.5, flat: true }); await t.sleep(300);
    eq([await css(p, '.box', 'borderTopLeftRadius'), await css(p, '.go', 'borderTopLeftRadius'), await css(p, '.box', 'fontSize'), await css(p, '.box', 'boxShadow')], ['16px', '999px', '30px', 'none']);
    await theme(t, { radius: 0 }); await t.sleep(200); eq([await css(p, '.box', 'borderTopLeftRadius'), await css(p, '.box', 'fontSize')], ['0px', '20px']);
  },
  'design panel previews, cancels and saves': async (p, t) => {
    await p.goto(t.site + '/dark'); await t.pick(p, 'info'); await ready(t, p, 'Backgrounds'); if (SHOTS) await p.shot(SHOTS + '/design.png');
    const change = () => t.ui(p, () => { const i = [...__retouch.ui.root.querySelectorAll('.chip input')].find((x) => x.value === '#181a20'); i.value = '#003300'; i.dispatchEvent(new Event('input')); });
    await change(); await p.until(() => getComputedStyle(document.body).backgroundColor === 'rgb(0, 51, 0)');
    await p.key('Escape'); await t.sleep(200); eq([await css(p, 'body', 'backgroundColor'), (await t.rules()).theme ?? null], ['rgb(24, 26, 32)', null], 'cancelled');
    await t.pick(p, 'info'); await ready(t, p, 'Backgrounds'); await change(); await t.sleep(100);
    await t.ui(p, () => [...__retouch.ui.root.querySelectorAll('footer button')].at(-1).click()); await t.sleep(300);
    eq((await t.rules()).theme.colors, [{ role: 'bg', from: '#181a20', to: '#003300' }]);
    await p.goto(t.site + '/dark'); await p.until(() => getComputedStyle(document.body).backgroundColor === 'rgb(0, 51, 0)');
    await t.pick(p, 'info'); await ready(t, p, 'Palettes'); await t.ui(p, () => [...__retouch.ui.root.querySelectorAll('.pals button')][2].click()); await t.sleep(200); if (SHOTS) await p.shot(SHOTS + '/design-ocean.png');
  },
  'tab name and icon': async (p, t) => {
    await t.op({ op: 'tweaks', key, patch: { title: 'My {title}', icon: 'data:image/png;base64,AAAA' } }); await p.until(() => document.title === 'My The Daily Page');
    await p.eval(() => { document.title = '(2) New'; document.head.insertAdjacentHTML('beforeend', '<link rel="icon" href="/x.png">'); }); await p.until(() => document.title === 'My (2) New');
    eq(await p.eval(() => [...document.querySelectorAll('link[rel="icon"]')].map((l) => l.id)), ['retouch-icon']);
    await t.pick(p, 'tweaks'); await ready(t, p, 'Tab name'); if (SHOTS) await p.shot(SHOTS + '/tweaks.png'); await p.key('Escape');
    await t.op({ op: 'tweaks', key, patch: { title: '', icon: '' } }); await t.sleep(200);
    eq(await p.eval(() => [document.title, ...[...document.querySelectorAll('link[rel="icon"]')].map((l) => l.getAttribute('href'))]), ['(2) New', '/x.png']);
  },
  'tweaks: copy, links and loose headers': async (p, t) => {
    await t.op({ op: 'tweaks', key, patch: { copy: true, clean: true, newTab: 'away', unstick: true } }); await p.goto(t.site + '/bars');
    eq(await p.eval(() => { const e = new Event('copy', { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return [e.defaultPrevented, getComputedStyle(document.body).userSelect]; }), [false, 'text']);
    eq(await p.eval(() => { const a = document.querySelector('#out'); a.addEventListener('click', (e) => e.preventDefault()); a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true })); return a.getAttribute('href'); }), 'http://other.test/?id=5');
    await p.eval(() => scrollTo(0, 400)); await t.sleep(200); eq(await p.eval(() => [getComputedStyle(bar).position, getComputedStyle(chat).position]), ['static', 'fixed']);
  },
  'zooms everything of the same size': async (p, t) => {
    await p.eval(() => { document.querySelector('#feed').insertAdjacentHTML('afterbegin', '<p class=aa style="width:90px;height:40px">1</p><p class=bb style="width:90px;height:40px">2</p><p class=cc style="width:70px;height:40px">3</p>'); });
    await t.pick(p, 'style'); await p.move(...await t.center(p, '.aa')); await t.sleep(80);
    await t.ui(p, () => { const s = __retouch.ui.root.querySelector('[data-k=match]'); s.value = 'size'; s.dispatchEvent(new Event('change')); });
    await p.key('Enter'); await t.sleep(200);
    await t.ui(p, () => { const i = __retouch.ui.root.querySelector('[aria-label=Zoom]'); i.value = '2'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await t.sleep(80); if (SHOTS) await p.shot(SHOTS + '/zoom.png');
    await t.ui(p, () => [...__retouch.ui.root.querySelectorAll('footer button')].at(-1).click()); await t.sleep(400);
    eq(await p.eval(() => ['.aa', '.bb', '.cc'].map((s) => getComputedStyle(document.querySelector(s)).zoom)), ['2', '2', '1']);
  },
  'a swap for every site, and a site that opts out': async (p, t) => {
    await t.op({ op: 'fonts', key: '*', fonts: [{ from: '*', to: 'Wide One' }] }); await p.until(() => /Wide One/.test(getComputedStyle(document.querySelector('h2')).fontFamily));
    await t.op({ op: 'fonts', key, fonts: [{ from: '*', to: 'Wide One', on: false }] }); await p.until(() => !/Wide One/.test(getComputedStyle(document.querySelector('h2')).fontFamily));
  },
  'keys reach Retouch before the site, unused ones pass on': async (p, t) => {
    await p.goto(t.site + '/keys'); await t.pick(p, 'hide'); await p.move(...await t.center(p, 'h1')); await t.sleep(60);
    await p.key('w'); await p.key('q'); eq(await p.eval(() => window.log), 'down q up q ');
    await p.key('Escape'); await t.sleep(80); eq(await p.eval(() => window.log), 'down q up q ', 'all of Escape stays here');
    await p.key('Escape'); eq(await p.eval(() => window.log), 'down q up q down Escape up Escape ', 'closed: the site gets it');
    await t.pick(p, 'edit'); await p.click(...await t.center(p, 'h1')); await ready(t, p, 'Text'); await t.sleep(100); await p.eval(() => { window.log = ''; }); await p.key('x'); await p.type('Hi'); await t.sleep(80); await p.key('Escape');
    eq(await p.eval(() => [window.log, document.querySelector('#box').value]), ['', ''], 'typing stays here');
  },
});
