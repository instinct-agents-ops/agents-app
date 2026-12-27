// Source types. An agent's config picks one by name; adding a new agent is a new
// config file, adding a new *kind* of source is a function here.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchRaw, fetchJson } from './http.js';
import { htmlToText, decodeEntities, truncate } from './extract.js';

const ROOT = path.join(import.meta.dirname, '..');

const SOURCE_TYPES = {
  // GET one or two pages and hand the model readable text.
  async http_text(cfg, ctx) {
    const out = [];
    const sources = [];
    for (const url of cfg.urls) {
      try {
        const r = await fetchRaw(url, { timeout: cfg.timeoutMs || 15000 });
        sources.push({ url, status: r.status, bytes: r.bytes, ok: r.ok });
        if (r.ok) out.push(`## ${url}\n${htmlToText(r.text)}`);
      } catch (err) {
        sources.push({ url, ok: false, error: String(err.message || err) });
      }
    }
    return { text: out.join('\n\n'), sources, live: true };
  },

  // GET JSON (public APIs) and hand over a slice of it.
  async http_json(cfg, ctx) {
    const out = [];
    const sources = [];
    for (const url of cfg.urls) {
      try {
        const r = await fetchJson(url, { timeout: cfg.timeoutMs || 15000 });
        sources.push({ url, status: r.status, bytes: r.bytes, ok: r.ok });
        if (!r.ok || r.json == null) continue;
        let value = r.json;
        for (const key of cfg.pick || []) value = value?.[key];
        out.push(`## ${url}\n${JSON.stringify(value, null, 1).slice(0, cfg.maxPerSource || 8000)}`);
      } catch (err) {
        sources.push({ url, ok: false, error: String(err.message || err) });
      }
    }
    return { text: out.join('\n\n'), sources, live: true };
  },

  // Public Telegram channel preview pages (t.me/s/<channel>).
  async telegram_channels(cfg, ctx) {
    const out = [];
    const sources = [];
    for (const channel of cfg.channels) {
      const url = `https://t.me/s/${channel}`;
      try {
        const r = await fetchRaw(url, { timeout: cfg.timeoutMs || 15000 });
        sources.push({ url, status: r.status, bytes: r.bytes, ok: r.ok });
        if (!r.ok) continue;
        const posts = parseTelegram(r.text).slice(0, cfg.postsPerChannel || 25);
        out.push(`## ${channel}\n` + posts.map((p) => `### ${p.date || 'بلا تاريخ'}\n${p.text}`).join('\n\n'));
      } catch (err) {
        sources.push({ url, ok: false, error: String(err.message || err) });
      }
    }
    return { text: out.join('\n\n'), sources, live: true };
  },

  // RSS / Atom: titles, dates, links, short summaries.
  async rss(cfg, ctx) {
    const out = [];
    const sources = [];
    for (const url of cfg.urls) {
      try {
        const r = await fetchRaw(url, { timeout: cfg.timeoutMs || 15000 });
        sources.push({ url, status: r.status, bytes: r.bytes, ok: r.ok });
        if (!r.ok) continue;
        const items = parseRss(r.text).slice(0, cfg.items || 20);
        out.push(`## ${url}\n` + items.map((i) => `- ${i.date || ''} | ${i.title}\n  ${i.link || ''}\n  ${i.summary}`).join('\n'));
      } catch (err) {
        sources.push({ url, ok: false, error: String(err.message || err) });
      }
    }
    return { text: out.join('\n\n'), sources, live: true };
  },

  // Declared, deliberately empty. The agent says so instead of pretending.
  async stub(cfg) {
    return {
      text: `مفيش مصدر بيانات متوصل للوكيل ده. ملاحظة الإعداد: ${cfg.note || 'بدون ملاحظة'}`,
      sources: [{ url: 'none', ok: false, error: 'no source configured' }],
      live: false,
    };
  },

  // A JSON file captured earlier and shipped with the app. Always reported as
  // not-live, with its capture time, so nobody reads it as current.
  async snapshot(cfg, ctx) {
    const file = path.join(ROOT, 'data', 'snapshots', cfg.file);
    const raw = JSON.parse(await readFile(file, 'utf8'));
    const text = raw.items
      .map((i) => `- ${i.merchant || i.title}، خصم ${i.discount ?? '?'} بالمئة، ` +
        (i.price ? `السعر ${i.price} جنيه${i.was ? ` بدل ${i.was}` : ''}` : 'السعر مش مكتوب') +
        (i.rating ? `، تقييم ${i.rating}` : '') + `، ${i.title}`)
      .join('\n');
    return {
      text: `## ${raw.source}\nالصفحة دي اتسحبت ${formatAr(raw.capturedAt)} واتخزنت وقت البناء، مش قراءة حية.\n\n${text}`,
      sources: [{ url: raw.source, ok: true, snapshot: true, capturedAt: raw.capturedAt }],
      live: false,
    };
  },
};

export async function runSource(cfg, ctx = {}) {
  const type = cfg?.type;
  const fn = SOURCE_TYPES[type];
  if (!fn) throw new Error(`مصدر غير معروف: ${type}`);
  const res = await fn(cfg, ctx);
  return {
    ...res,
    type,
    text: truncate(res.text, ctx.maxInputChars || 24000),
    fetchedAt: new Date().toISOString(),
  };
}

function formatAr(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'وقت غير معروف';
  return d.toLocaleString('ar-EG', { timeZone: process.env.APP_TIMEZONE || 'UTC', dateStyle: 'medium', timeStyle: 'short' });
}

export function sourceTypes() {
  return Object.keys(SOURCE_TYPES);
}

function parseTelegram(html) {
  const blocks = html.split('tgme_widget_message_wrap').slice(1);
  const posts = [];
  for (const b of blocks) {
    const date = b.match(/<time[^>]*datetime="([^"]+)"/)?.[1];
    const body = b.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/)?.[1]
      || b.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
    if (!body) continue;
    const text = htmlToText(body).trim();
    if (text) posts.push({ date, text });
  }
  return posts;
}

function parseRss(xml) {
  const items = [];
  // RSS uses <item>, Atom (YouTube, most modern feeds) uses <entry>.
  const chunks = [
    ...xml.split(/<item[\s>]/).slice(1).map((c) => '<item ' + c),
    ...xml.split(/<entry[\s>]/).slice(1).map((c) => '<entry ' + c),
  ];
  for (const c of chunks) {
    const title = pick(c, 'title');
    const link = pick(c, 'link') || (c.match(/<link[^>]*href="([^"]+)"/) || [])[1] || '';
    const date = pick(c, 'pubDate') || pick(c, 'published') || pick(c, 'updated');
    const desc = pick(c, 'description') || pick(c, 'summary') || pick(c, 'media:description');
    if (!title) continue;
    items.push({ title, link, date, summary: htmlToText(desc || '').slice(0, 400) });
  }
  items.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  return items;
}

function pick(chunk, tag) {
  const m = chunk.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!m) return '';
  return decodeEntities(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim());
}
