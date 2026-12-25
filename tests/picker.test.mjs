import { suite, eq } from './helpers.mjs';
const SHOTS = process.env.SHOTS;
const btn = (name) => [...__retouch.ui.root.querySelectorAll('button')].find((b) => b.textContent.trim() === name)?.click();
await suite('picker', {
  'click hides, saves a preview, and undo brings it back': async (p, t) => {
    await t.pick(p, 'hide'); const at = await t.center(p, '.ad'); await p.click(...at); await t.sleep(900);
    await t.expect(p, '.ad', 0); const { rules } = await t.rules();
    eq([rules.length, rules[0].auto, /^data:image\/jpeg/.test(rules[0].thumb || '')], [1, 'Buy things now', true]);
    await p.key('z'); await t.sleep(300); await t.expect(p, '.ad', 1, 'after undo');
    await p.key('Escape'); await t.sleep(100); eq(await p.eval(() => !!document.querySelector('retouch-ui')), false, 'closed');
  },
  'similar hides every card': async (p, t) => {
    await t.pick(p, 'hide'); await p.move(...await t.center(p, '.card h2')); await t.sleep(60);
    await p.key('w'); await p.key('f'); if (SHOTS) await p.shot(SHOTS + '/picker-similar.png'); await p.key(' '); await t.sleep(900);
    await t.expect(p, '.card', 0); eq((await t.rules()).rules[0].sel, 'article.card');
  },
  'frames can be picked and the page never sees our keys or clicks': async (p, t) => {
    await t.pick(p, 'hide'); await p.click(...await t.center(p, '#masthead')); await t.sleep(700);
    await p.click(...await t.center(p, '#frame')); await t.sleep(900);
    eq((await t.rules()).rules.map((r) => r.sel), ['#masthead', '#frame']);
    await p.key('w'); eq(await p.eval(() => [clicks, keys]), [0, '']);
  },
  'don’t load it at all: found in the bar, remembered, and it works': async (p, t) => {
    const box = () => t.ui(p, () => { const b = __retouch.ui.root.querySelector('[data-k=block]'); return [b.checked, b.disabled]; });
    await t.pick(p, 'hide'); await p.move(...await t.center(p, '#masthead')); await t.sleep(80); eq(await box(), [false, true], 'nothing to stop');
    await p.move(...await t.center(p, '#frame')); await t.sleep(80); eq(await box(), [false, false]);
    await t.ui(p, () => __retouch.ui.root.querySelector('[data-k=block]').click()); await t.sleep(100); if (SHOTS) await p.shot(SHOTS + '/picker-block.png');
    await p.click(...await t.center(p, '#frame')); await t.sleep(900); eq((await t.rules()).rules[0].block, [t.site.replace('http://', '||') + '/ad.html']);
    await p.key('Escape'); await t.pick(p, 'hide'); eq((await box())[0], true, 'remembered');
    t.hits.length = 0; await p.goto(t.site + '/?x'); await t.sleep(300); eq([t.hits.includes('/ad.html'), t.hits.includes('/hero.png')], [false, true]);
  },
  'until reload is not saved': async (p, t) => {
    await t.pick(p, 'hide');
    await t.ui(p, () => { const s = __retouch.ui.root.querySelector('[data-k=where]'); s.value = 'reload'; s.dispatchEvent(new Event('change')); });
    await p.click(...await t.center(p, '.ad')); await t.sleep(600);
    eq([await t.shown(p, '.ad'), (await t.rules()).rules.length], [0, 0]);
    await p.goto(t.site + '/'); await t.expect(p, '.ad', 1);
  },
  'edit previews live, cancels cleanly, saves and reopens': async (p, t) => {
    const at = await t.center(p, '#masthead');
    await t.pick(p, 'edit'); await p.click(...at); await t.sleep(200); await p.type('Hello'); await t.sleep(120); if (SHOTS) await p.shot(SHOTS + '/picker-edit.png'); 
    eq(await p.eval(() => masthead.textContent), 'Hello', 'preview');
    await p.key('Escape'); await t.sleep(120); eq(await p.eval(() => masthead.textContent), 'The Daily Page', 'cancel');
    await p.click(...at); await t.sleep(200); await p.type('Hello'); await p.key('Enter', 2); await t.sleep(250);
    eq([await p.eval(() => masthead.textContent), (await t.rules()).rules.length], ['Hello', 1], 'save');
    await p.click(...await t.center(p, '#masthead')); await t.sleep(200); await p.type('Again'); await p.key('Enter', 2); await t.sleep(250);
    const { rules } = await t.rules(); eq([rules.length, rules[0].parts[0].from, rules[0].parts[0].to], [1, 'The Daily Page', 'Again'], 'second edit');
    eq(await p.eval(() => keys), '', 'typing leaked to the page');
  },
  'style panel changes and resets': async (p, t) => {
    await t.pick(p, 'style'); await p.click(...await t.center(p, '#masthead')); await t.sleep(200);
    await t.ui(p, () => { const i = __retouch.ui.root.querySelector('[aria-label="Text size"]'); i.value = 50; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await t.sleep(80); if (SHOTS) await p.shot(SHOTS + '/picker-style.png'); eq(await p.eval(() => getComputedStyle(masthead).fontSize), '50px');
    await t.ui(p, btn, 'Save'); await t.sleep(250); eq((await t.rules()).rules[0].css, { 'font-size': '50px' });
  },
  'replaces an image from its address': async (p, t) => {
    await t.pick(p, 'edit'); await p.click(...await t.center(p, '.hero')); await t.sleep(200); await p.type(t.site + '/new.png'); await p.key('Enter', 2); await t.sleep(250);
    const { image } = (await t.rules()).rules[0]; eq([image.kind, image.src, image.w], ['img', t.site + '/new.png', 320]);
  },
  'offers to unlock a page that cannot scroll': async (p, t) => {
    await p.eval(() => { document.body.style.cssText = 'overflow:hidden!important'; });
    await t.pick(p, 'hide'); await p.click(...await t.center(p, '.ad')); await t.sleep(900);
    await t.ui(p, btn, 'Unlock scrolling'); await t.sleep(250);
    await p.until(() => getComputedStyle(document.body).overflowY === 'visible'); eq((await t.rules()).rules.length, 2);
  },
  'holding Alt gives the page back': async (p, t) => {
    await t.pick(p, 'hide'); const [x, y] = await t.center(p, '#masthead');
    await p.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Alt', windowsVirtualKeyCode: 18 }); await p.click(x, y);
    await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Alt', windowsVirtualKeyCode: 18 });
    eq(await p.eval(() => clicks), 1); await p.click(x, y); await t.sleep(700); await t.expect(p, '#masthead', 0);
  },
  'works inside an open modal dialog': async (p, t) => {
    await p.eval(() => { document.body.insertAdjacentHTML('beforeend', '<dialog id=dlg><p class=nag>Subscribe</p><p>x</p></dialog>'); dlg.showModal(); });
    await t.pick(p, 'hide'); await p.click(...await t.center(p, '.nag')); await t.sleep(900); await t.expect(p, '.nag', 0);
  },
  'selectors avoid generated names': async (p, t) => {
    await p.eval(() => { document.querySelector('#feed').insertAdjacentHTML('beforeend', '<section id="r-123456"><div class="css-1x2y3z Box_root__a8Fk2"><span class="css-9z8y7x">Hashy</span></div></section>'); });
    await t.pick(p, 'hide');
    const out = await t.ui(p, () => { const e = [...document.querySelectorAll('span')].find((x) => x.textContent === 'Hashy'); const s = RGSelect.unique(e); return [s, document.querySelectorAll(s).length, document.querySelector(s) === e]; });
    if (/css-|Box_|123456/.test(out[0])) throw new Error(out[0]); eq(out.slice(1), [1, true]);
  },
});
