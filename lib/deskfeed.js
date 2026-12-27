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
  const trades = normalizeTrades(pick(acctRaw, 'trades', 'closed'));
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

export async function deskFeed() {
  let payload = null;
  let source = null;
  let error = null;
  try {
    const got = await readSource();
    payload = got.payload;
    source = got.source;
    await mkdir(DATA, { recursive: true });
    await writeFile(CACHE, JSON.stringify({ payload, fetchedAt: new Date().toISOString(), source }), 'utf8');
  } catch (err) {
    error = String(err.message || err);
    try {
      const cached = JSON.parse(await readFile(CACHE, 'utf8'));
      payload = cached.payload;
      source = cached.source;
    } catch { /* no cache either */ }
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
