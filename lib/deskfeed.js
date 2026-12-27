// The desk's ledger, read from one published feed and cached on this host.
// One record, no second copy: if the feed is missing or stale the card says so.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fetchJson } from './http.js';

const ROOT = path.join(import.meta.dirname, '..');
const DATA = path.join(ROOT, process.env.DATA_DIR || 'data');
const CACHE = path.join(DATA, 'desk-feed.json');
const STALE_HOURS = Number(process.env.DESK_FEED_STALE_HOURS || 6);

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
const pick = (o, ...keys) => {
  for (const k of keys) if (o && o[k] != null) return o[k];
  return null;
};

function normalizeEquity(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((p) => (typeof p === 'number' ? { t: null, v: p } : { t: pick(p, 't', 'time', 'at', 'ts'), v: num(pick(p, 'v', 'value', 'equity', 'balance')) }))
    .filter((p) => p.v != null);
}

function normalizeTrades(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((t) => ({
    t: pick(t, 't', 'time', 'at', 'closedAt', 'openedAt'),
    symbol: pick(t, 'symbol', 'pair', 'instrument') || '',
    side: pick(t, 'side', 'direction') || '',
    r: num(pick(t, 'r', 'result', 'rMultiple', 'netR')),
    pnl: num(pick(t, 'pnl', 'profit', 'net')),
  })).filter((t) => t.symbol || t.r != null);
}

function normalizeCalls(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((c) => ({
    t: pick(c, 't', 'time', 'at', 'publishedAt', 'date'),
    symbol: pick(c, 'symbol', 'pair', 'instrument') || '',
    bias: pick(c, 'bias', 'direction', 'side') || '',
    entry: num(pick(c, 'entry', 'anchor', 'price')),
    target: num(pick(c, 'target', 'tp')),
    invalidation: num(pick(c, 'invalidation', 'cancel', 'stop', 'sl')),
    status: pick(c, 'status', 'outcome', 'result') || '',
    r: num(pick(c, 'r', 'rMultiple')),
  })).filter((c) => c.symbol || c.bias);
}

function summarize(payload) {
  const acctRaw = pick(payload, 'account', 'account100', 'hundred') || {};
  const equity = normalizeEquity(pick(acctRaw, 'equity', 'curve', 'equityCurve'));
  const trades = normalizeTrades(pick(acctRaw, 'trades', 'closed') || pick(payload, 'trades', 'closedTrades'));
  const wins = trades.filter((t) => (t.r ?? 0) > 0).length;
  const losses = trades.filter((t) => (t.r ?? 0) < 0).length;
  const decided = wins + losses;
  const account = {
    currency: pick(acctRaw, 'currency') || 'USD',
    start: num(pick(acctRaw, 'start', 'startingBalance', 'initial')) ?? (equity.length ? equity[0].v : null),
    balance: num(pick(acctRaw, 'balance', 'equity')) ?? (equity.length ? equity.at(-1).v : null),
    equity,
    trades,
    wins,
    losses,
    winRate: decided ? wins / decided : null,
    netR: trades.reduce((a, t) => a + (t.r || 0), 0),
  };
  return { account, calls: normalizeCalls(pick(payload, 'calls', 'signals', 'deskCalls')) };
}

async function readSource() {
  const url = process.env.DESK_FEED_URL;
  if (!url) throw Object.assign(new Error('لسه مفيش فيد منشور من الديسك'), { code: 'NOT_CONFIGURED' });
  if (url.startsWith('file:')) {
    const p = url.replace(/^file:\/\//, '');
    const raw = await readFile(p, 'utf8');
    return { payload: JSON.parse(raw), source: p };
  }
  const r = await fetchJson(url, { timeout: 15000 });
  if (!r.ok || !r.json) throw new Error(`الفيد رجع ${r.status}`);
  return { payload: r.json, source: url };
}

let refreshing = null;

// Refresh from the feed and write the cache. Runs on a timer, not per request.
export async function refreshDeskFeed() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const got = await readSource();
      await mkdir(DATA, { recursive: true });
      await writeFile(CACHE, JSON.stringify({ payload: got.payload, fetchedAt: new Date().toISOString(), source: got.source }), 'utf8');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err.message || err) };
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export function startFeedRefresh(minutes) {
  const mins = Number(minutes || process.env.DESK_FEED_REFRESH_MINUTES || 10);
  if (!process.env.DESK_FEED_URL) return null;
  refreshDeskFeed();
  const t = setInterval(refreshDeskFeed, Math.max(1, mins) * 60000);
  if (t.unref) t.unref();
  return t;
}

// Reads what the timer cached. Never hits the network itself.
export async function deskFeed() {
  let payload = null;
  let source = null;
  let error = null;
  if (!process.env.DESK_FEED_URL) error = 'لسه مفيش فيد منشور من الديسك (DESK_FEED_URL مش متظبط)';
  try {
    const cached = JSON.parse(await readFile(CACHE, 'utf8'));
    payload = cached.payload;
    source = cached.source;
  } catch { /* no cache yet */ }
  if (!payload && process.env.DESK_FEED_URL) {
    const r = await refreshDeskFeed();
    if (!r.ok) error = r.error;
    try {
      const cached = JSON.parse(await readFile(CACHE, 'utf8'));
      payload = cached.payload;
      source = cached.source;
    } catch { /* still nothing */ }
  }

  if (!payload) return { ok: false, error: error || 'مفيش فيد ومفيش نسخة محفوظة' };

  let fetchedAt = null;
  try {
    const cached = JSON.parse(await readFile(CACHE, 'utf8'));
    fetchedAt = cached.fetchedAt;
  } catch {}
  const generatedAt = pick(payload, 'generatedAt', 'generated_at', 'asOf', 'updatedAt') || null;
  const stamp = generatedAt || fetchedAt;
  const ageHours = stamp ? (Date.now() - new Date(stamp).getTime()) / 36e5 : null;
  const stale = ageHours != null && ageHours > STALE_HOURS;

  return {
    ok: true,
    ...summarize(payload),
    source,
    generatedAt,
    fetchedAt,
    ageHours,
    stale,
    fetchError: error,
    note: stale
      ? `الفيد قديم: آخر تحديث من ${Math.floor(ageHours)} ساعة. الأرقام معروضة بتاريخها، متاخدهاش كحالة دلوقتي.`
      : null,
  };
}
