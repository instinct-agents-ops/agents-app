// Dashboard data. One source per section, assembled server-side so the client
// never holds a second copy of a number.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fetchRaw, fetchJson } from './http.js';
import { runSource } from './sources.js';
import { deskFeed } from './deskfeed.js';

const ROOT = path.join(import.meta.dirname, '..');
const DATA = path.join(ROOT, process.env.DATA_DIR || 'data');

const JOB_CHANNELS = ['engob_eg', 'Engineering_Jobs19', 'engr_j0bs', 'mepjobs0'];

async function ok(fn) {
  try { return { ok: true, data: await fn() }; }
  catch (err) { return { ok: false, error: String(err.message || err) }; }
}

// --- BTC: 15 minute candles and the levels that matter -----------------------
async function btc() {
  const [candles, ticker] = await Promise.all([
    fetchJson('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=900'),
    fetchJson('https://api.exchange.coinbase.com/products/BTC-USD/ticker'),
  ]);
  const rows = (candles.json || []).slice(0, 96).reverse(); // [time, low, high, open, close, volume]
  if (!rows.length) throw new Error('الكوين بيز مردش بشموع');
  const points = rows.map((r) => ({ t: r[0] * 1000, c: r[4], h: r[2], l: r[1] }));
  const highs = points.map((p) => p.h);
  const lows = points.map((p) => p.l);
  const price = Number(ticker.json?.price || points.at(-1).c);
  return {
    price,
    points,
    levels: [
      { label: 'أعلى ٢٤ ساعة', value: Math.max(...highs), tone: 'up' },
      { label: 'أوطى ٢٤ ساعة', value: Math.min(...lows), tone: 'down' },
      { label: 'افتتاح الفترة', value: points[0].c, tone: 'flat' },
    ],
    changePct: ((price - points[0].c) / points[0].c) * 100,
    at: new Date().toISOString(),
  };
}

// --- Metals: live spot, and the range built from what we have actually seen --
async function spot(instrument) {
  const r = await fetchJson(`https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${instrument}/USD`);
  const row = (r.json || [])[0];
  const p = row?.spreadProfilePrices?.[0];
  if (!p) throw new Error('مفيش سعر من المصدر');
  return (p.bid + p.ask) / 2;
}

async function metals() {
  const [xau, xag] = await Promise.all([spot('XAU'), spot('XAG')]);
  await mkdir(DATA, { recursive: true });
  const file = path.join(DATA, 'metal-samples.json');
  let samples = {};
  try { samples = JSON.parse(await readFile(file, 'utf8')); } catch {}
  const now = Date.now();
  for (const [k, v] of [['xau', xau], ['xag', xag]]) {
    samples[k] = [...(samples[k] || []), { t: now, v }].slice(-1440);
  }
  await writeFile(file, JSON.stringify(samples), 'utf8');
  const range = (k) => {
    const arr = samples[k] || [];
    const vals = arr.map((s) => s.v);
    return { min: Math.min(...vals), max: Math.max(...vals), n: arr.length, since: arr[0]?.t || now };
  };
  return {
    xau: { price: xau, range: range('xau') },
    xag: { price: xag, range: range('xag') },
    note: 'النطاق ده مبني على العينات اللي اتسجلت من أول ما الوكيل شغال، مش على شموع يومية. القناة الحقيقية محتاجة فيد تاريخي.',
    at: new Date().toISOString(),
  };
}

// --- Dollar: official against the street --------------------------------
async function usd() {
  const [official, p2p] = await Promise.all([
    fetchJson('https://open.er-api.com/v6/latest/USD'),
    fetchJson('https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search', {
      timeout: 15000,
      init: {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ page: 1, rows: 5, payTypes: [], asset: 'USDT', fiat: 'EGP', tradeType: 'BUY' }),
      },
    }),
  ]);
  const off = official.json?.rates?.EGP;
  const ads = (p2p.json?.data || []).map((d) => Number(d.adv?.price)).filter((n) => n > 0).sort((a, b) => a - b);
  if (!off && !ads.length) throw new Error('مفيش سعر من المصدرين');
  const parallel = ads.length ? ads[Math.floor(ads.length / 2)] : null;
  return {
    official: off ?? null,
    officialAt: official.json?.time_last_update_utc || null,
    parallel,
    parallelAt: p2p.json?.data?.[0]?.adv?.advNo ? new Date().toISOString() : null,
    gapPct: off && parallel ? ((parallel - off) / off) * 100 : null,
    note: 'الرسمي من er-api، والموازي من إعلانات Binance P2P (USDT/EGP).',
    at: new Date().toISOString(),
  };
}

// --- Jobs: the same channels the jobs agent reads -----------------------
async function jobs() {
  const src = await runSource(
    { type: 'telegram_channels', channels: JOB_CHANNELS, postsPerChannel: 25 },
    { maxInputChars: 40000 },
  );
  const rows = [];
  let channel = '';
  for (const line of src.text.split('\n')) {
    if (line.startsWith('## ')) { channel = line.slice(3).trim(); continue; }
    if (line.startsWith('### ')) { rows.push({ channel, at: line.slice(4).trim(), text: '' }); continue; }
    if (rows.length && line.trim()) rows[rows.length - 1].text += (rows[rows.length - 1].text ? '\n' : '') + line.trim();
  }
  return { rows: rows.filter((r) => r.text.length > 40), channels: JOB_CHANNELS, at: new Date().toISOString() };
}

export async function dashboard() {
  const [b, m, u, j, feed] = await Promise.all([ok(btc), ok(metals), ok(usd), ok(jobs), deskFeed()]);
  const account = feed.ok && feed.account.balance != null
    ? { ok: true, data: { ...feed.account, meta: feed } }
    : { ok: false, error: feed.error || 'مفيش أرقام في الفيد' };
  const desk = feed.ok && feed.calls.length
    ? { ok: true, data: { calls: feed.calls, meta: feed } }
    : { ok: false, error: feed.error || 'الفيد منشور بس مفيهوش كولات' };
  return {
    sections: { btc: b, metals: m, usd: u, jobs: j, account, desk },
    at: new Date().toISOString(),
  };
}
