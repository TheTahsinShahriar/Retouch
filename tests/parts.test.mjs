// Components: finding buttons, sliders, cards and chat bubbles, and restyling all of them.
import { suite, eq } from './helpers.mjs';

const key = 'news.test';
const SHOTS = process.env.SHOTS;
const css = (p, sel, prop, pseudo) => p.eval((s, x, y) => getComputedStyle(document.querySelector(s), y)[x], sel, prop, pseudo || null);
const text = () => __retouch.ui?.root.querySelector('.panel')?.innerText || '';
const ready = async (t, p, re) => { let s = ''; for (let i = 0; i < 120; i++) { s = await t.ui(p, text).catch(() => ''); if (re.test(s || '')) return s; await t.sleep(50); } throw new Error(`No panel with ${re}: ${JSON.stringify(s)}`); };
const press = (t, p, name) => t.ui(p, (n) => { const b = [...__retouch.ui.root.querySelectorAll('.panel button')].find((x) => x.textContent.trim().startsWith(n)); if (!b) throw new Error('No button ' + n); b.click(); }, name);
const keep = (t, p) => t.ui(p, () => __retouch.ui.root.querySelector('.panel footer .go').click());
const groups = (t, p) => t.ui(p, () => RGParts.scan().map((k) => [k.id, k.groups.map((g) => [g.all ? 'all' : g.sel, g.els.length])]));

await suite('parts', {
  'finds the components and names them by class': async (p, t) => {
    await p.goto(t.site + '/parts'); await t.pick(p, 'info'); await ready(t, p, /Components/); if (SHOTS) await p.shot(SHOTS + '/parts-design.png');
    eq(await groups(t, p), [['button', [['all', 3], ['button.b-main', 2], ['button.b-quiet', 1]]], ['field', [['all', 1]]], ['slider', [['all', 1]]], ['check', [['all', 1]]], ['card', [['div.box', 3]]]]);
  },
  'restyles every button, or one look, and keeps it': async (p, t) => {
    await p.goto(t.site + '/parts'); await t.pick(p, 'info'); await ready(t, p, /Components/); await press(t, p, 'Buttons'); await ready(t, p, /Ready-made looks/);
    await press(t, p, 'Pill'); await t.sleep(100); if (SHOTS) { await t.sleep(1200); await p.shot(SHOTS + '/parts-buttons.png'); }
    eq([await css(p, '.b-main', 'borderTopLeftRadius'), await css(p, '.b-quiet', 'borderTopLeftRadius')], ['999px', '999px']);
    await press(t, p, 'Save2'); await t.sleep(300); await press(t, p, 'Outlined'); await t.sleep(100); await press(t, p, 'Save'); await t.sleep(400);
    eq((await t.rules()).rules.map((r) => r.label), ['Buttons', 'Buttons: Save']);
    await p.goto(t.site + '/parts'); await t.sleep(200);
    eq([await css(p, '.b-main', 'color'), await css(p, '.b-main', 'backgroundColor'), await css(p, '.b-quiet', 'backgroundColor')], ['rgb(26, 86, 219)', 'rgba(0, 0, 0, 0)', 'rgb(229, 231, 235)']);
  },
  'cancel leaves nothing behind': async (p, t) => {
    await p.goto(t.site + '/parts'); await t.pick(p, 'parts', { kind: 'card' }); await ready(t, p, /Ready-made/); await press(t, p, 'Rounded'); await t.sleep(100); eq(await css(p, '.box', 'borderTopLeftRadius'), '14px');
    await press(t, p, 'Cancel'); await t.sleep(300); eq([await css(p, '.box', 'borderTopLeftRadius'), (await t.rules()).rules.length], ['0px', 0]);
  },
  'sliders and checkboxes change shape and colour': async (p, t) => {
    await p.goto(t.site + '/parts'); await t.pick(p, 'parts', { kind: 'slider' }); await ready(t, p, /Chunky/); await press(t, p, 'Chunky'); await t.sleep(100);
    await t.ui(p, () => { const i = __retouch.ui.root.querySelector('[aria-label=Colour]'); i.value = '#ff0000'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await t.sleep(100); if (SHOTS) await p.shot(SHOTS + '/parts-slider.png');
    await press(t, p, 'Save'); await t.sleep(300); eq([await css(p, '#r', 'height'), await css(p, '#r', 'accentColor')], ['22px', 'rgb(255, 0, 0)']); eq(Object.keys((await t.rules()).rules[0].pseudo).length, 2);
    await t.pick(p, 'parts', { kind: 'check' }); await ready(t, p, /Switch/); await press(t, p, 'Switch'); await press(t, p, 'Save'); await t.sleep(500); eq([await css(p, '#c', 'width'), await css(p, '#c', 'transform', '::before')], ['36px', 'matrix(1, 0, 0, 1, 16, 0)']);
  },
  'one click finds sent and received messages': async (p, t) => {
    await p.goto(t.site + '/parts'); await t.pick(p, 'parts', { kind: 'bubble' }); await p.click(...await t.center(p, '#hi')); const s = await ready(t, p, /Ready-made/);
    if (!/Received messages[\s\S]*Sent messages/.test(s)) throw new Error(s);
    await press(t, p, 'Square'); await t.sleep(100); if (SHOTS) { await t.sleep(1200); await p.shot(SHOTS + '/parts-chat.png'); }
    await press(t, p, 'Save'); await t.sleep(300); eq([await css(p, '.in .msg', 'borderTopLeftRadius'), await css(p, '.out .msg', 'borderTopLeftRadius')], ['0px', '9px']);
    await p.eval(() => { document.querySelector('.log').insertAdjacentHTML('beforeend', '<div class="row in" id=new><div class=msg>New</div></div>'); }); eq(await css(p, '#new .msg', 'borderTopLeftRadius'), '0px', 'later messages too');
  },
  'dropdowns take the look of the site and still work': async (p, t) => {
    await p.goto(t.site + '/drops'); const size = () => p.eval(() => [plain, own, dark].map((s) => { const b = s.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; })); const before = await size(); if (SHOTS) await p.shot(SHOTS + '/drops-0.png');
    await t.sw.eval(async () => { await OPS.settings({ patch: { drops: true } }); }); await p.until(() => plain.hasAttribute('data-retouch-drop'));
    eq([await css(p, '#plain', 'appearance'), await css(p, '#plain', 'borderTopLeftRadius'), await css(p, '#plain', 'borderTopColor'), await css(p, '#plain', 'fontFamily')], ['base-select', '10px', 'rgb(187, 204, 187)', 'Georgia']);
    eq([await css(p, '#own', 'borderTopColor'), await css(p, '#own', 'borderTopLeftRadius'), await css(p, '#own', 'paddingRight'), await css(p, '#many', 'appearance')], ['rgb(255, 0, 255)', '3px', '30px', await css(p, '#many', 'appearance')]);
    const after = await size(); if (after[1][1] !== before[1][1] || Math.abs(after[1][0] - before[1][0]) > 4 || after[0][0] < before[0][0]) throw new Error(`size moved: ${JSON.stringify([before, after])}`);
    eq(await p.eval(() => { plain.style.width = '70px'; plain.value = 'A much longer colour name'; const h = plain.offsetHeight; plain.style.width = ''; plain.value = 'Green'; return Math.abs(h - plain.offsetHeight) < 2 && getComputedStyle(plain).whiteSpace; }), 'nowrap', 'stays on one line');
    await p.click(...await t.center(p, '#dark')); await p.until(() => dark.matches(':open')); if (SHOTS) await p.shot(SHOTS + '/drops-dark.png'); await p.key('Escape');
    await p.click(...await t.center(p, '#plain')); await p.until(() => plain.matches(':open')); await t.op({ op: 'css', key, css: '#x{}' }); await t.sleep(500); eq(await p.eval(() => plain.matches(':open')), true, 'stays open'); if (SHOTS) await p.shot(SHOTS + '/drops-open.png');
    await p.click(...await t.center(p, '#plain option')); await p.until(() => plain.value === 'Red'); eq(await p.eval(() => log), ['Red']);
    await p.eval(() => { later.hidden = false; document.body.insertAdjacentHTML('beforeend', '<select id=added><option>New</select>'); }); await p.until(() => added.hasAttribute('data-retouch-drop') && hid.hasAttribute('data-retouch-drop'));
    await t.op({ op: 'tweaks', key, patch: { drops: 'off' } }); await p.until(() => !document.querySelector('[data-retouch-drop]')); eq([await size(), await p.eval(() => plain.getAttribute('style'))], [before, null]);
  },
  'a set restyles one site, can be swapped and taken off': async (p, t) => {
    const card = (n) => t.ui(p, (x) => { [...__retouch.ui.root.querySelectorAll('.sets button')].find((b) => b.textContent.includes(x)).click(); }, n); const bg = (s) => css(p, s, 'backgroundColor');
    await p.goto(t.site + '/kit'); if (SHOTS) await p.shot(SHOTS + '/set-0.png'); await t.pick(p, 'sets'); await ready(t, p, /Material/);
    for (const n of ['shadcn', 'iOS', 'Windows', 'Material']) { await card(n); await t.sleep(400); if (SHOTS) await p.shot(SHOTS + `/set-${n}.png`); }
    eq([await bg('#go'), await css(p, '#go span', 'color'), await bg('#no'), await bg('#bare'), await bg('#night'), await css(p, '#s', 'appearance'), await css(p, '#c', 'appearance')], ['rgb(103, 80, 164)', 'rgb(255, 255, 255)', 'rgb(232, 222, 248)', 'rgba(0, 0, 0, 0)', 'rgb(208, 188, 255)', 'base-select', 'none']);
    eq([await css(p, '#inner', 'borderTopWidth'), await css(p, '#ghost', 'opacity'), await p.eval(() => ghost.dataset.retouchSet ?? null)], ['0px', '0', null], 'helpers are left alone'); eq([await css(p, '#ul li', 'marginTop'), await css(p, '#nav li', 'marginTop')], ['4px', '0px'], 'menus are not lists');
    await keep(t, p); await t.sleep(400); eq((await t.rules()).tweaks, { set: 'material' });
    await p.goto(t.site + '/kit'); await p.until(() => go.dataset.retouchSet === 'main0');
    // Buttons that arrive or change later
    await p.eval(() => { document.body.insertAdjacentHTML('beforeend', '<button id=new class=main>New</button>'); go.className = 'soft'; }); await p.until(() => document.querySelector('#new').dataset.retouchSet === 'main0' && go.dataset.retouchSet === 'quiet0');
    await p.eval(() => { document.body.style.background = '#101114'; }); await p.eval(() => { document.body.className = 'x'; }); await p.until(() => no.dataset.retouchSet.endsWith('1'));
    await t.pick(p, 'sets'); await ready(t, p, /Original/); await card('Original'); await t.sleep(200); await keep(t, p); await t.sleep(400); eq([(await t.rules()).tweaks, await p.eval(() => document.querySelectorAll('[data-retouch-set],[data-retouch-drop],#retouch-set').length)], [null, 0]);
  },
  'one set for every site, with exceptions': async (p, t) => {
    await p.goto(t.site + '/kit'); await t.pick(p, 'sets'); await ready(t, p, /Material/);
    await t.ui(p, () => { const r = __retouch.ui.root; r.querySelector('.sets button').click(); r.querySelector('.panel .sw').click(); const s = r.querySelector('.panel footer select'); s.value = 'all'; s.dispatchEvent(new Event('change')); }); await t.sleep(200); await keep(t, p); await t.sleep(400);
    eq([await t.sw.eval(async () => (await RG.settings()).set), (await t.rules()).tweaks ?? null], ['shadcn own', null]);
    await p.goto(t.site.replace('news.test', 'other.test') + '/kit'); await p.until(() => go.dataset.retouchSet === 'main0'); eq([await css(p, '#go', 'backgroundColor'), await css(p, '#go', 'borderTopLeftRadius')], ['rgb(10, 125, 75)', '8px'], 'the site’s colour, the set’s shape');
    await t.op({ op: 'tweaks', key, patch: { set: 'off' } }); await p.goto(t.site + '/kit'); await t.sleep(500); eq(await p.eval(() => document.querySelectorAll('[data-retouch-set]').length), 0);
    await t.op({ op: 'tweaks', key, patch: { set: 'ios' } }); await p.until(() => go.dataset.retouchSet === 'main0'); eq(await css(p, '#go', 'borderTopLeftRadius'), '12px');
    await t.op({ op: 'add', key, rule: { type: 'style', sel: '#go', css: { 'border-radius': '2px' } } }); await p.until(() => getComputedStyle(go).borderTopLeftRadius === '2px'); // a single change wins
  },
  'pure black keeps button labels readable': async (p, t) => {
    await t.op({ op: 'black', key, on: true }); await p.goto(t.site + '/ink'); await p.until(() => getComputedStyle(document.querySelector('#b')).color === 'rgb(15, 15, 15)');
    eq(await p.eval(() => getComputedStyle(document.querySelector('#g')).filter), 'contrast(1.133)');
    await t.op({ op: 'black', key, on: false }); await t.sleep(300); eq(await p.eval(() => [document.querySelector('#b').dataset.retouchInk ?? document.querySelector('#g').dataset.retouchGlow ?? null, getComputedStyle(document.querySelector('#b')).color]), [null, 'rgb(255, 255, 255)']);
  },
});
