// A tiny Chrome DevTools client, so the tests need nothing but Node and Chrome for Testing.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const EXT = resolve(import.meta.dirname, '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const dir = join(homedir(), '.cache/puppeteer/chrome');
  const found = existsSync(dir) ? readdirSync(dir).sort().reverse().map((v) => join(dir, v, 'chrome-win64/chrome.exe')).find(existsSync) : null;
  if (!found) throw new Error('Set CHROME to a Chrome for Testing or Chromium binary.');
  return found;
}

// Now and then Chrome hangs while starting, mostly when several start at once. A new try gets past that.
export async function launch(options) {
  for (let i = 1; ; i++) { try { return await start(options); } catch (e) { if (i === 4) throw e; } }
}

async function start({ extension = true, size = [1200, 800] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'retouch-'));
  const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${size}`,
    '--disable-gpu', '--mute-audio', '--disable-background-networking', '--disable-component-update', '--no-first-run', '--no-default-browser-check', '--host-resolver-rules=MAP *.test 127.0.0.1',
    ...(extension ? [`--load-extension=${EXT}`, `--disable-extensions-except=${EXT}`] : []), 'about:blank']);
  const url = await new Promise((ok, no) => {
    let out = '';
    proc.stderr.on('data', (d) => { out += d; const m = out.match(/ws:\/\/\S+/); if (m) { clearTimeout(late); ok(m[0]); } });
    const late = setTimeout(() => { no(new Error('Chrome did not start: ' + out)); proc.kill(); }, 20000);
  });
  const ws = new WebSocket(url);
  await Promise.race([new Promise((r) => { ws.onopen = r; }), sleep(10000).then(() => { if (ws.readyState !== 1) { proc.kill(); throw new Error('Chrome did not accept a connection'); } })]);
  let n = 0;
  const waits = new Map(), listeners = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waits.get(m.id); waits.delete(m.id); if (m.error) w.no(new Error(m.error.message)); else w.ok(m.result); } else listeners.forEach((f) => f(m));
  };
  const call = (method, params = {}, sessionId) => new Promise((ok, no) => {
    const id = ++n, late = setTimeout(() => { waits.delete(id); no(new Error(`No answer to ${method}`)); }, 40000);
    waits.set(id, { ok: (v) => { clearTimeout(late); ok(v); }, no: (e) => { clearTimeout(late); no(e); } });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  async function attach(targetId) {
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => call(m, p, sessionId);
    await s('Runtime.enable');
    const errors = [];
    listeners.push((m) => { if (m.sessionId === sessionId && m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
    const page = {
      targetId, send: s, errors,
      async eval(fn, ...args) {
        const expression = typeof fn === 'string' ? fn : `(${fn})(...${JSON.stringify(args)})`;
        const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      },
      async until(fn, ...args) {
        for (let i = 0; i < 400; i++) { const v = await page.eval(fn, ...args).catch(() => null); if (v) return v; await sleep(40); }
        throw new Error('Timed out waiting for ' + fn);
      },
      async goto(u) { await s('Page.navigate', { url: u }); await sleep(120); await page.until(() => document.readyState === 'complete'); await sleep(150); },
      move: (x, y) => s('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
      async click(x, y) { await page.move(x, y); for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
      async key(key, mods = 0, code) {
        const text = key.length === 1 && !mods ? key : undefined;
        const vk = { Escape: 27, Enter: 13, ' ': 32, ArrowUp: 38, ArrowDown: 40, Alt: 18 }[key] || key.toUpperCase().charCodeAt(0);
        await s('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text, modifiers: mods, windowsVirtualKeyCode: vk });
        await s('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers: mods, windowsVirtualKeyCode: vk });
      },
      type: (text) => s('Input.insertText', { text }),
      async shot(path) { const { writeFileSync } = await import('node:fs'); writeFileSync(path, Buffer.from((await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64')); },
    };
    await s('Page.enable').catch(() => {});
    return page;
  }
  const targets = async () => (await call('Target.getTargets')).targetInfos;
  const open = async (u, w = {}) => { const p = await attach((await call('Target.createTarget', { url: 'about:blank', ...w })).targetId); if (u) await p.goto(u); return p; };
  async function worker() {
    for (let i = 0; i < 500; i++) {
      const t = (await targets()).find((x) => x.type === 'service_worker' && x.url.endsWith('/src/background.js'));
      if (t) { const w = await attach(t.targetId).catch(() => null); if (!w) { await sleep(100); continue; } /* it restarted meanwhile */ w.id = new URL(t.url).host; await w.until(() => typeof OPS === 'object'); return w; }
      await sleep(50);
    }
    throw new Error('The extension did not load');
  }
  async function close() {
    // Chrome often exits without answering, so wait for the process and not for a reply.
    const gone = new Promise((r) => proc.once('exit', r));
    call('Browser.close').catch(() => {});
    await Promise.race([gone, sleep(3000)]);
    if (proc.exitCode == null) proc.kill();
    ws.close();
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }); } catch { /* temp folder; the OS cleans it */ }
  }
  const b = { call, open, attach, targets, worker, close };
  // It can also start and then never answer, or never load the extension.
  let late;
  const ready = extension ? worker() : targets();
  ready.catch(() => {});
  try { await Promise.race([ready, new Promise((_, no) => { late = setTimeout(() => no(new Error('Chrome started but did not answer')), 25000); })]); } catch (e) { await close(); throw e; } finally { clearTimeout(late); }
  return b;
}
