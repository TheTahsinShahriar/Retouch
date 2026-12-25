import http from 'node:http';
import { launch, sleep as pause } from './cdp.mjs';

// SLOW=3 stretches every wait, for a busy computer.
const sleep = (ms) => pause(ms * (Number(process.env.SLOW) || 1));
// tests/all.mjs shares one browser between the suites.
let shared;
export const share = async () => { shared = await launch(); return shared; };

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
export const NEWS = `<!doctype html><meta charset=utf-8><title>The Daily Page</title><style>
  body{font:16px/1.5 Georgia,serif;margin:0;color:#222} header{padding:18px 40px;border-bottom:1px solid #ccc;display:flex;gap:16px;align-items:center}
  main{display:grid;grid-template-columns:1fr 280px;gap:30px;padding:24px 40px;max-width:1100px} .card{padding:12px 0;border-bottom:1px solid #ddd} .card h2{margin:0;font-size:20px}
  .ad{background:#ffe9a8;padding:20px;height:120px} .hero{width:320px;height:160px;background:#8ac} #tall{height:1500px}</style>
  <header><svg class="logo" width="32" height="32" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="currentColor"/></svg><h1 id="masthead">The Daily Page</h1><a class="login" href="/login">Sign in</a><input name="q" placeholder="Search"></header>
  <main><div id="feed"><img class="hero" src="/hero.png" alt="Lead photo">
  ${['Rain expected all week', 'Council backs new park', 'Local team wins again'].map((t, i) => `<article class="card"><h2>${t}</h2><p>By <b>Writer ${i + 1}</b> in the city</p></article>`).join('')}</div>
  <aside><div class="ad promo" style="display:block!important">Buy things now</div><iframe id="frame" src="/ad.html" width="240" height="100"></iframe></aside></main><div id="tall"></div>
  <script>window.clicks=0;document.querySelector('#masthead').onclick=()=>window.clicks++;window.keys='';addEventListener('keydown',e=>window.keys+=e.key)</script>`;

// Small pages for one feature each.
const page = (style, body, script = '') => `<!doctype html><meta charset=utf-8><title>Test</title><style>body{margin:20px;font:16px sans-serif;min-height:1600px}${style}</style>${body}<script>${script}</script>`;
const PAGES = {
  '/dark': page('body{background:#181a20;color:#eee}.box{background:#24262c;padding:20px;border-radius:8px;font-size:20px;box-shadow:0 2px 9px #000}.go{background:#c81e3c;border-radius:999px;border:1px solid #333;color:#fff}', '<div class=box>Card</div><button class=go>Go</button>'),
  '/media': page('body{background:#fafafa}@media (prefers-color-scheme:dark){body{background:#141e28;color:#eee}}', '<p>Text'),
  '/switch': page('html{background:#fff}.evening{background:#111;color:#eee}', '<p>Text'),
  '/attr': page(':root{--bg:#fff}[data-theme="dark"]{--bg:#1b1b1f}body{background:var(--bg)}', '<p>Text'),
  '/class': page('.light{--bg:#fff}html.dark{--bg:#1b1b1f}body{background:var(--bg)}', '<p>Text', "document.documentElement.className='app light'"),
  '/skin': page('.skin-theme-pref-day{--bg:#fff}html.skin-theme-pref-night{--bg:#101418}body{background:var(--bg)}', '<p>Text', "document.documentElement.className='skin-theme-pref-day'"),
  '/bare': page('html{--bg:#fff}html[dark],[dark]{--bg:#0f0f0f}body{background:var(--bg)}', '<p>Text'),
  '/parts': page('.b{border:0;padding:8px 14px;border-radius:6px;font:14px sans-serif}.b-main{background:#1a56db;color:#fff}.b-quiet{background:#e5e7eb;color:#111}.box{display:inline-block;width:180px;height:90px;background:#fff;box-shadow:0 1px 4px #0005;margin:8px;padding:10px}body{background:#f4f5f7}.log{width:600px}.row{display:flex;margin:6px 0}.out{justify-content:flex-end}.msg{padding:6px 10px;border-radius:9px;background:#fff}.out .msg{background:#d9fdd3}',
    '<button class="b b-main">Save</button><button class="b b-main">Send</button><button class="b b-quiet">Cancel</button><input id=t placeholder=Name><input type=range id=r><input type=checkbox id=c checked><div><div class=box><p>One</div><div class=box><p>Two</div><div class=box><p>Three</div></div><div class=log><div class="row in"><div class=msg><span id=hi>Hi there</span></div></div><div class="row out"><div class=msg><span>Hello you</span></div></div><div class="row in"><div class=msg><span>How are you</span></div></div><div class="row out"><div class=msg><span>Fine</span></div></div></div>'),
  '/ink': page('html[dark]{--bg:#0f0f0f}html{--bg:#fff}body{background:var(--bg)}#b{background:#111;color:#fff;border:0;padding:9px}html[dark] #b{background:#f1f1f1;color:#f1f1f1}', '<canvas id=g width=9 height=9 style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1"></canvas><button id=b>Subscribe</button><p id=n>', "g.getContext('2d').fillStyle='#0f0f0f';g.getContext('2d').fillRect(0,0,9,9);setInterval(()=>{const s=document.createElement('i');s.style.color='red';n.replaceChildren(s)},90)"),
  '/kit': page('.main{background:#0a7d4b;color:#fff;border:0;padding:8px 14px}.main span{color:#fff}.soft{background:#e7ece9;color:#123;border:0;padding:8px 14px}#bare{background:none;border:0}.night{background:#15171c;color:#eee;padding:14px;margin:12px 0}.wrap{display:inline-block;border:1px solid #999;padding:4px}#inner{border:0;outline:0}#ghost{opacity:0}table{border-collapse:collapse}td,th{padding:6px 14px;text-align:start}body>*{margin-right:8px}[role=tab]{border:0;background:none;padding:6px 14px}',
    '<button id=go class=main><span>Save</span></button><button id=no class=soft>Cancel</button><button id=bare>x</button><input id=f value=Text><span class=wrap><input id=inner value=Search></span><select id=s><option>One<option>Two</select><p><input type=checkbox id=c checked> <input type=checkbox> <input type=radio name=r checked> <input type=radio name=r><input type=checkbox id=ghost> <input type=range id=r> <progress value=.6></progress> <kbd>Ctrl</kbd> <span class=badge style="background:#dde;padding:2px 8px">New</span></p><div class=night><button id=night class=main>Go</button> <input value=Dark> <input type=checkbox checked></div><div role=tablist style="display:inline-block"><button role=tab aria-selected=true>One</button><button role=tab>Two</button></div><table><thead><tr><th>Name<th>Size<tbody><tr><td>Tea<td>Large<tr><td>Milk<td>Small</table><main><ul id=ul><li>First<li>Second</ul><nav><ul id=nav><li>Menu</ul></nav></main><details open><summary>More</summary>Hidden text</details><hr><blockquote>Quote</blockquote>'),
  '/drops': page('body{font-family:Georgia}.go{background:#0a7d4b;color:#fff;border:0;border-radius:10px;padding:9px 16px}input{border:1px solid #bbccbb;border-radius:10px;padding:8px}#own{appearance:none;background:#222 linear-gradient(#444,#444) right/8px 8px no-repeat;color:#fff;border:2px solid #f0f;border-radius:3px;padding:7px 30px 7px 12px}.night{background:#15171c;color:#eee;padding:20px;margin-top:20px}',
    '<button class=go>Go</button> <input value=Text> <select id=plain name=a><option>Red<option selected>Green<option>A much longer colour name<option disabled>Gone</select> <select id=own><option>One<option>Two</select> <select id=many multiple><option>M</select><div class=night><select id=dark><option>Moon<option>Star</select></div><div id=later hidden><select id=hid><option>Hidden</select></div>', "window.log=[];plain.onchange=()=>log.push(plain.value)"),
  '/mix': page('body{background:color-mix(in srgb, #000 50%, #303030)}', '<p>Text'),
  '/palette': page(':root{--a:red;--b:var(--a);--h:0 100% 50%}.var{background:var(--b)}.var:hover{background:green}.hsl{background:hsl(var(--h))}.txt{color:var(--a)}div{height:30px}',
    '<link rel=stylesheet href="http://cdn.test:PORT/far.css"><div class=var></div><div class=hsl></div><div class=inline style="background:rgb(255,0,0)"></div><div class=far></div><div class=late></div><p class=txt>Text',
    "setTimeout(()=>{const s=document.createElement('style');s.textContent='.late{background:#f00}';document.head.append(s)},50)"),
  '/bars': page('#bar{position:sticky;top:0;height:50px;background:#eee}#chat{position:fixed;right:9px;bottom:9px;width:50px;height:50px}body{user-select:none}', '<div id=bar>Bar</div><a id=out href="http://other.test/?utm_source=x&id=5">Out</a><div id=chat></div>', "document.addEventListener('copy',e=>e.preventDefault())"),
  '/keys': page('', '<h1>Title</h1><input id=box>', "window.log='';for(const t of ['keydown','keyup'])window.addEventListener(t,e=>{window.log+=t.slice(3)+' '+e.key+' '},true);document.addEventListener('focusin',e=>{if(e.target!==box)box.focus()})"),
};

export async function suite(name, tests) {
  const hits = [];
  const server = http.createServer((q, r) => {
    hits.push(q.url);
    if (q.url.endsWith('.png')) { r.writeHead(200, { 'content-type': 'image/png' }); return r.end(PNG); }
    if (q.url === '/far.css') { r.writeHead(200, { 'content-type': 'text/css' }); return r.end('.far{background:red}'); }
    r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store', ...(q.url.startsWith('/csp') && { 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline'" }) });
    r.end(q.url === '/ad.html' ? '<p>framed ad</p>' : PAGES[q.url.split('?')[0]]?.replace('PORT', server.address().port) || NEWS);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const site = `http://news.test:${server.address().port}`;
  const b = shared || await launch();
  let bad = 0;
  try {
    const sw = await b.worker();
    const ctx = {
      b, sw, site, hits, sleep,
      ext: (path) => `chrome-extension://${sw.id}/src/${path}`,
      tabId: (page) => sw.eval(async (t) => (await chrome.debugger?.getTargets?.())?.find((x) => x.id === t)?.tabId ?? (await chrome.tabs.query({})).filter((x) => x.url.includes('news.test')).at(-1).id, page.targetId),
      op: (o) => sw.eval(async (m) => (await OPS[m.op](m)) ?? null, o),
      rules: () => sw.eval(async () => (await chrome.storage.local.get('s:news.test'))['s:news.test'] || { rules: [], css: '' }),
      reset: () => sw.eval(async () => { await chrome.storage.local.clear(); }),
      async pick(page, mode, extra = {}) { const tab = await ctx.tabId(page); await sw.eval((t, o) => startPicker(t, o), tab, { mode, ...extra }); await sleep(200); },
      // Runs in the content script's world, which can see the picker's closed shadow root.
      ui: async (page, fn, ...args) => {
        const tab = await ctx.tabId(page);
        const src = `(async () => { const [r] = await chrome.scripting.executeScript({ target: { tabId: ${tab} }, func: ${fn}, args: ${JSON.stringify(args)} }); return r.result ?? null; })()`;
        return sw.eval(src);
      },
      center: (page, sel, i = 0) => page.eval((s, n) => { const r = document.querySelectorAll(s)[n].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel, i),
      // Waits for the number of visible matches to become n.
      async expect(page, sel, n, what) {
        let got;
        for (let i = 0; i < 60; i++) { got = await ctx.shown(page, sel); if (got === n) return; await sleep(50); }
        eq(got, n, what || sel);
      },
      shown: (page, sel) => page.eval((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).length, sel),
    };
    for (const [title, fn] of Object.entries(tests)) {
      await ctx.reset();
      const page = await b.open();
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
      try { await page.goto(site + '/'); await fn(page, ctx); if (page.errors.length) throw new Error('Page error: ' + page.errors[0]); console.log(`  ok   ${name}: ${title}`); } catch (e) { bad++; console.log(`  FAIL ${name}: ${title}\n       ${e.stack.split('\n').slice(0, 4).join('\n       ')}`); }
      for (const x of await b.targets()) if (x.type === 'page' && x.url !== 'about:blank') await b.call('Target.closeTarget', { targetId: x.targetId }).catch(() => {});
    }
    if (sw.errors.length) { bad++; console.log(`  FAIL ${name}: service worker errors\n       ${sw.errors.join('\n       ')}`); }
  } finally { if (!shared) await b.close(); server.close(); server.closeAllConnections(); }
  if (bad) process.exitCode = 1;
}
// The order of an object's keys doesn't matter.
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
export function eq(a, b, what = 'value') { if (JSON.stringify(sorted(a)) !== JSON.stringify(sorted(b))) throw new Error(`${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); }
