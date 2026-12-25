// Fonts, dark mode, looks, icons and site info. Google Fonts is replaced by a small stand-in,
// so this runs offline. LIVE=1 also checks the real service.
import { readFileSync, existsSync } from 'node:fs';
import { suite, eq } from './helpers.mjs';

const key = 'news.test';
const SHOTS = process.env.SHOTS;
const FONT = process.env.TEST_FONT || ['C:/Windows/Fonts/impact.ttf', 'C:/Windows/Fonts/comicbd.ttf'].find(existsSync);
const btn = (name) => [...__retouch.ui.root.querySelectorAll('button')].filter((b) => b.textContent.trim().startsWith(name)).sort((a, b) => a.textContent.length - b.textContent.length)[0]?.click();
const panelText = () => __retouch.ui.root.querySelector('.panel')?.innerText || '';
const waitFor = async (t, p, re, what) => { let s = ''; for (let i = 0; i < 120; i++) { s = await t.ui(p, panelText).catch(() => ''); if (re.test(s || '')) return s; await t.sleep(50); } throw new Error(`${what}: panel said ${JSON.stringify(s)}`); };

async function fakeGoogle(t) {
  await t.sw.eval(async (b64) => {
    const list = [{ n: 'Wide One', c: 'Display', s: ['latin'], w: [400], i: false }, { n: 'Bangla Two', c: 'Sans Serif', s: ['bengali', 'latin'], w: [400, 700], i: false }];
    await chrome.storage.local.set({ fontIndex: { at: Date.now(), list }, fontshareIndex: { at: Date.now(), list: [{ n: 'Share Three', c: 'Sans', s: ['latin'], src: 'fontshare', slug: 'share-three', w: [400, 700], i: true }] } });
    const box = await caches.open('fonts');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    await box.put('https://cdn.fontshare.com/wf/a.woff2', new Response(bytes));
    await box.put('https://api.fontshare.com/v2/css?f[]=share-three@400,401,700,701', new Response([['Share Three', 400], ['Share Three', 700], ['Other', 400]].map(([n, w]) => `@font-face { font-family: '${n}'; src: url('//cdn.fontshare.com/wf/a.woff2') format('woff2'), url('//cdn.fontshare.com/wf/a.ttf') format('truetype'); font-weight: ${w}; font-style: normal; }`).join('\n')));
    for (const [n, w] of [['Wide+One', '400'], ['Bangla+Two', '400;700']]) {
      const file = `https://fonts.gstatic.com/${n}.woff2`;
      await box.put(file, new Response(bytes));
      await box.put(`https://fonts.googleapis.com/css2?family=${n}:wght@${w}`, new Response(w.split(';').map((x) => `@font-face { font-family: 'x'; font-style: normal; font-weight: ${x}; src: url(${file}) format('woff2'); unicode-range: U+0000-00FF; }`).join('\n')));
    }
  }, readFileSync(FONT).toString('base64'));
}
const textWidth = (p) => p.eval(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.card h2')); return Math.round(r.getBoundingClientRect().width); });

await suite('site', {
  'swaps one font, keeps it after reload and gives it back': async (p, t) => {
    await fakeGoogle(t); const before = await textWidth(p);
    await t.op({ op: 'fonts', key, fonts: [{ from: 'Georgia', to: 'Wide One' }] });
    await p.until((b) => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.card h2')); return Math.abs(r.getBoundingClientRect().width - b) > 3; }, before);
    await p.goto(t.site + '/csp'); await p.until(() => [...document.fonts].some((f) => f.status === 'loaded'));
    await t.op({ op: 'undo', key }); await t.sleep(300); eq(await textWidth(p), before, 'after undo');
  },
  'all text skips code and icons': async (p, t) => {
    await fakeGoogle(t); await p.eval(() => { document.body.insertAdjacentHTML('beforeend', '<code id=c>x</code><i class="material-icons" style="font-family:Impact" id=m>x</i>'); });
    await t.op({ op: 'fonts', key, fonts: [{ from: '*', to: 'Wide One' }] }); await t.sleep(300);
    eq(await p.eval(() => ['h2', '#c', '#m'].map((s) => /Wide One/.test(getComputedStyle(document.querySelector(s)).fontFamily))), [true, false, false]);
  },
  'the panel says which fonts fit': async (p, t) => {
    await fakeGoogle(t); await p.eval(() => { document.querySelector('.card p').append(' বাংলা'); });
    await t.pick(p, 'fonts'); await waitFor(t, p, /All text/, 'overview'); if (SHOTS) await p.shot(SHOTS + '/fonts-1.png');
    await t.ui(p, btn, 'All text'); const s = await waitFor(t, p, /Bangla Two/, 'list');
    if (!/No Bangla/.test(s) || s.indexOf('Bangla Two') > s.indexOf('Wide One')) throw new Error('compatibility: ' + s);
    await t.ui(p, btn, 'Wide One'); await waitFor(t, p, /Has no Bangla letters/, 'report'); if (SHOTS) await p.shot(SHOTS + '/fonts-2.png');
    await t.ui(p, btn, 'Save'); await waitFor(t, p, /Now Wide One/, 'saved');
    eq((await t.rules()).fonts.map((f) => [f.from, f.to, f.on]), [['*', 'Wide One', true]]);
  },
  'Fontshare fonts and own files work too': async (p, t) => {
    await fakeGoogle(t); const before = await textWidth(p); const wider = () => p.until((b) => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.card h2')); return Math.abs(r.getBoundingClientRect().width - b) > 3; }, before);
    eq(await t.sw.eval(async () => (await Fonts.faces('Share Three', 'fontshare')).map((f) => [f.url, f.weight])), [['https://cdn.fontshare.com/wf/a.woff2', '1 550'], ['https://cdn.fontshare.com/wf/a.woff2', '551 1000']]);
    await t.op({ op: 'fonts', key, fonts: [{ from: 'Georgia', to: 'Share Three', src: 'fontshare' }] }); await wider(); await t.op({ op: 'fonts', key, fonts: [] }); await t.sleep(200); eq(await textWidth(p), before);
    await p.eval(() => { document.querySelector('.card p').append(' বাংলা'); });
    await t.pick(p, 'fonts'); await waitFor(t, p, /Georgia/, 'overview'); await t.ui(p, btn, 'Georgia'); await waitFor(t, p, /Share Three/, 'list');
    await t.ui(p, (b64) => { const x = new DataTransfer(); x.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'Some_File-Bold.ttf')); const f = __retouch.ui.root.querySelector('input[type=file]'); f.files = x.files; f.dispatchEvent(new Event('change')); }, readFileSync(FONT).toString('base64'));
    const s = await waitFor(t, p, /Missing \d+ letters/, 'letters checked'); if (!/Impact|Comic/.test(s)) throw new Error('name inside the file: ' + s); if (SHOTS) await p.shot(SHOTS + '/fonts-own.png');
    await t.ui(p, btn, 'Save'); await waitFor(t, p, /Now (Impact|Comic)/, 'saved'); eq((await t.rules()).fonts[0].src, 'mine');
    await p.goto(t.site + '/'); await wider();
    eq(await t.sw.eval(async () => Fonts.add(btoa('x'.repeat(200)), 'x.ttf').catch((e) => /isn’t a font/.test(e.message))), true);
    const [f] = (await t.op({ op: 'myFonts' })).fonts; await t.op({ op: 'removeFont', family: f.n }); eq(await t.sw.eval(async () => Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith('ff:'))), []);
  },
  'a saved look can be used again': async (p, t) => {
    await t.op({ op: 'settings', patch: { looks: [{ name: 'Loud', css: { color: 'rgb(1, 2, 3)' }, raw: '' }] } });
    await t.pick(p, 'style'); await p.click(...await t.center(p, '#masthead')); await waitFor(t, p, /Use a saved look/, 'looks');
    await t.ui(p, () => { const s = [...__retouch.ui.root.querySelectorAll('select')].find((x) => [...x.options].some((o) => o.text === 'Loud')); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await t.sleep(100); await t.ui(p, btn, 'Save'); await t.sleep(400); eq((await t.rules()).rules[0].css, { color: 'rgb(1, 2, 3)' });
  },
  'finds icons, names them and writes a valid zip': async (p, t) => {
    await p.eval(() => { document.body.insertAdjacentHTML('afterbegin', '<svg style="display:none"><symbol id="s1" viewBox="0 0 4 4"><path d="M0 0h4v4z"/></symbol></svg><button aria-label="Open menu"><svg width="20" height="20" onload="window.hacked=1"><use href="#s1"/></svg></button><svg class="lucide lucide-heart" width="24" height="24" viewBox="0 0 24 24"><path d="M1 1h9"/></svg><svg class="lucide lucide-heart" width="24" height="24" viewBox="0 0 24 24"><path d="M1 1h9"/></svg>'); });
    await t.pick(p, 'icons'); await waitFor(t, p, /Lucide/, 'icons'); if (SHOTS) await p.shot(SHOTS + '/icons.png');
    const out = await t.ui(p, async () => { const { icons } = await RGIcons.collect(); const z = new Uint8Array(await RGIcons.zip(icons.map((i) => ({ name: i.name + '.svg', text: i.code }))).arrayBuffer()); return { icons: icons.map((i) => [i.name, i.pack]), code: icons[0].code, zip: btoa(String.fromCharCode(...z)) }; });
    eq(out.icons.slice(0, 2), [['open-menu', ''], ['heart', 'Lucide']]);
    if (!/viewBox="0 0 4 4"/.test(out.code) || /onload/.test(out.code) || !/<path/.test(out.code)) throw new Error(out.code);
    const { spawnSync } = await import('node:child_process');
    const py = spawnSync('python', ['-I', '-c', 'import sys,io,zipfile,base64;z=zipfile.ZipFile(io.BytesIO(base64.b64decode(sys.stdin.read())));print(z.testzip(),len(z.namelist()))'], { input: out.zip, encoding: 'utf8' });
    if (!py.error) eq(py.stdout.trim(), `None ${out.icons.length}`, 'zip');
  },
  'collects icons across pages until stopped': async (p, t) => {
    const add = (n) => p.eval((x) => { document.body.insertAdjacentHTML('afterbegin', `<svg aria-label="extra ${x}" width="20" height="20" viewBox="0 0 20 20"><path d="M${x} 0h9v9z"/></svg>`); }, n);
    const got = async (n) => { for (let i = 0; i < 100; i++) { const c = await t.op({ op: 'collected', key }); if (c.count >= n) return c; await t.sleep(80); } throw new Error('collected ' + JSON.stringify(await t.op({ op: 'collected', key }))); };
    await add(1); await t.op({ op: 'collect', key, on: true }); await got(2);
    await p.eval(() => { history.pushState(0, '', '/second'); }); await add(2); const c = await got(3);
    eq([c.pages, c.icons.map((i) => i.name).filter((n) => /extra/.test(n))], [['/', '/second'], ['extra-1', 'extra-2']]);
    await t.op({ op: 'collect', key, on: false }); eq((await t.op({ op: 'collected', key })).on, false);
  },
  'site info reads the design and the framework': async (p, t) => {
    await p.eval(() => { window.jQuery = { fn: { jquery: '3' } }; document.querySelector('.ad').style.borderRadius = '12px'; });
    await t.pick(p, 'info'); const s = await waitFor(t, p, /Built with/, 'info'); if (SHOTS) await p.shot(SHOTS + '/info.png');
    for (const re of [/jQuery/, /Georgia/, /#ffe9a8/, /12px/]) if (!re.test(s)) throw new Error(`${re} missing in ${s}`);
    eq(/#000000/.test(s), false, 'the browser’s own input colour is left out');
  },
  ...(process.env.LIVE && {
    'the real Google Fonts and Fontshare answer': async (p, t) => {
      const r = await t.sw.eval(async () => { const l = await Fonts.list(); const f = await Fonts.faces('Hind Siliguri'); return [l.length > 1000, f.some((x) => /U\+09/.test(x.range)), (await Fonts.file(f[0].url)).data.length > 1000]; });
      eq(r, [true, true, true]);
      eq(await t.sw.eval(async () => { const f = await Fonts.faces('Satoshi', 'fontshare'); return [f.length > 3, (await Fonts.file(f[0].url)).data.length > 1000]; }), [true, true]);
    },
  }),
});
