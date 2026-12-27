// Small fetch helper with timeout, size cap and a browser-ish UA.
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

export async function fetchRaw(url, { timeout = 15000, maxBytes = 3_000_000, init = {} } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      ...init,
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8', ...(init.headers || {}) },
    });
    const buf = await res.arrayBuffer();
    const sliced = buf.byteLength > maxBytes ? buf.slice(0, maxBytes) : buf;
    return {
      ok: res.ok,
      status: res.status,
      url: res.url || url,
      contentType: res.headers.get('content-type') || '',
      text: new TextDecoder('utf-8').decode(sliced),
      bytes: buf.byteLength,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson(url, opts) {
  const r = await fetchRaw(url, opts);
  return { ...r, json: safeJson(r.text) };
}

function safeJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}
