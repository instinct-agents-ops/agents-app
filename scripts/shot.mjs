// Phone-width screenshots without a dependency: headless Chrome + CDP over the
// built-in WebSocket.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
    return acc;
  }, [])
);

const url = args.url || 'http://localhost:3000/';
const out = args.out || 'shots/shot.png';
const width = Number(args.width || 360);
const height = Number(args.height || 780);
const full = args.full !== undefined && args.full !== 'false';
const clickSel = args.click;
const waitJs = args['wait-js'];
const port = Number(args.port || 9333);

const chrome = spawn('google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--disable-dev-shm-usage', `--remote-debugging-port=${port}`,
  `--window-size=${width},${height}`, 'about:blank',
], { stdio: 'ignore' });

let ws;
let msgId = 0;
const pending = new Map();

function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error(`timeout ${method}`)); } }, 90000);
    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r?.result?.value;
}

try {
  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch {}
  }
  if (!target) throw new Error('chrome did not expose a page target');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.navigate', { url });
  await sleep(1200);

  if (clickSel) {
    await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(clickSel)}); if (!el) return 'missing'; el.click(); return 'clicked'; })()`);
  }
  if (waitJs) {
    let ok = false;
    for (let i = 0; i < 180; i++) {
      await sleep(500);
      try { if (await evaluate(waitJs)) { ok = true; break; } } catch {}
    }
    if (!ok) console.error('wait-js never became true; capturing anyway');
  }
  await sleep(600);
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full });
  await writeFile(out, Buffer.from(shot.data, 'base64'));
  const meta = await evaluate('document.documentElement.scrollWidth + "x" + document.body.scrollHeight');
  const pwa = await evaluate(`(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const mf = document.querySelector('link[rel=manifest]');
    const manifest = mf ? await (await fetch(mf.href)).json() : null;
    return JSON.stringify({
      overflow: document.documentElement.scrollWidth > ${width},
      serviceWorker: Boolean(reg),
      manifest: manifest ? { name: manifest.name, display: manifest.display, icons: manifest.icons.length } : null,
    });
  })()`);
  console.log(`saved ${out} (viewport ${width}, content ${meta}) pwa=${pwa}`);
} catch (err) {
  console.error('shot failed:', err.message);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  chrome.kill('SIGKILL');
  setTimeout(() => process.exit(process.exitCode || 0), 100);
}
