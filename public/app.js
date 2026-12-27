const T = {
  ar: {
    title: 'الوكلاء',
    subtitle: 'وكيل لكل مهمة متكررة',
    run: 'شغّل الوكيل',
    running: 'بيشتغل…',
    again: 'شغّل تاني',
    back: 'رجوع',
    history: 'آخر التشغيلات',
    noRuns: 'لسه مفيش تشغيل. دوس شغّل.',
    noResult: 'لسه مفيش نتيجة محفوظة.',
    privacy: 'بياناتك مش بتخرج من التطبيق غير لمزود الموديل (Gemini) عشان يكتب الخلاصة. مفيش تتبع، مفيش إعلانات، ومفيش بيع بيانات.',
    modelStub: 'الموديل: مش متوصل (رد ثابت)',
    modelLive: 'الموديل:',
    statusLive: 'مصدر حي',
    statusUnverified: 'مصدر متظبط، محتاج تأكيد',
    statusStub: 'مفيش مصدر',
    source: 'المصدر',
    snapshot: 'نسخة محفوظة',
    ago: 'من',
    now: 'دلوقتي',
    minute: 'دقيقة',
    hour: 'ساعة',
    day: 'يوم',
    stale: 'البيانات قديمة',
    error: 'فشل',
    busy: 'الوكيل ده شغال دلوقتي',
    retry: 'حصلت مشكلة. جرّب تاني.',
    install: 'ضيفه على الشاشة الرئيسية من قائمة المتصفح.',
    lastAt: 'آخر نتيجة',
    chars: 'حرف من المصدر',
  },
  en: {
    title: 'Agents',
    subtitle: 'One agent per standing watch',
    run: 'Run agent',
    running: 'Running…',
    again: 'Run again',
    back: 'Back',
    history: 'Recent runs',
    noRuns: 'Nothing yet. Tap run.',
    noResult: 'No saved result yet.',
    privacy: 'Your data leaves the app only to the model provider (Gemini) that writes the summary. No tracking, no ads, nothing sold.',
    modelStub: 'Model: not connected (fixed reply)',
    modelLive: 'Model:',
    statusLive: 'Live source',
    statusUnverified: 'Source set, needs a check',
    statusStub: 'No source',
    source: 'Source',
    snapshot: 'Snapshot',
    ago: 'ago',
    now: 'just now',
    minute: 'min',
    hour: 'h',
    day: 'd',
    stale: 'stale',
    error: 'Failed',
    busy: 'That agent is already running',
    retry: 'Something went wrong. Try again.',
    install: 'Add it to your home screen from the browser menu.',
    lastAt: 'Last result',
    chars: 'chars from source',
  },
};

const ICON_PATHS = {
  briefcase: '<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"/><path d="M3 12.5h18"/>',
  tag: '<path d="M20 13.5 13.5 20a2 2 0 0 1-2.8 0L3.5 12.8V4.5H12l8 8a1 1 0 0 1 0 1z"/><circle cx="8" cy="8.5" r="1.4"/>',
  home: '<path d="M4 11.5 12 4.5l8 7"/><path d="M6 10.5V19h12v-8.5"/><path d="M10 19v-4.5h4V19"/>',
  car: '<path d="M4 16v-2.5l2-5A2 2 0 0 1 7.9 7h8.2a2 2 0 0 1 1.9 1.5l2 5V16"/><path d="M4 16h16"/><circle cx="7.5" cy="17.6" r="1.6"/><circle cx="16.5" cy="17.6" r="1.6"/><path d="M6 11h12"/>',
  film: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M8 5.5v13M16 5.5v13M3 10h5M3 14h5M16 10h5M16 14h5"/>',
  plane: '<path d="M3 12.5 21 5l-7.5 15-2.6-6.1L3 12.5z"/>',
  signal: '<path d="M5 19v-4M10 19v-8M15 19V7M20 19V4"/>',
  device: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  coins: '<circle cx="12" cy="12" r="8"/><path d="M12 7.8v8.4M14.6 10c0-1-1.2-1.6-2.6-1.6S9.4 9 9.4 10s1.2 1.4 2.6 1.7 2.6.8 2.6 1.8-1.2 1.6-2.6 1.6-2.6-.6-2.6-1.6"/>',
  news: '<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M6.5 9h7M6.5 12h7M6.5 15h4"/>',
  chart: '<path d="M4 19h16"/><path d="M6.5 15.5l4-5 3 3 5-7.5"/>',
  building: '<rect x="5" y="4" width="14" height="16" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10.5 20v-4h3v4"/>',
  alert: '<path d="M12 4.5 21 19H3z"/><path d="M12 10v4.4"/><circle cx="12" cy="16.9" r=".8"/>',
  play: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M10.6 9.4 15 12l-4.4 2.6z"/>',
  dot: '<circle cx="12" cy="12" r="6"/>',
};

function iconSvg(name) {
  const paths = ICON_PATHS[name] || ICON_PATHS.dot;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

const urlLang = new URLSearchParams(location.search).get('lang');
if (urlLang === 'ar' || urlLang === 'en') localStorage.setItem('lang', urlLang);

const state = {
  lang: localStorage.getItem('lang') || 'ar',
  agents: [],
  model: null,
  current: null,
  running: new Set(),
};

const $ = (id) => document.getElementById(id);
const t = (k) => T[state.lang][k] || k;
const nm = (v) => (v && typeof v === 'object' ? v[state.lang] || v.ar || v.en : v);

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Arabic/Latin mix reorders badly inside one RTL block. Give every line its own
// paragraph direction so a URL or a timestamp stays readable.
function fmtText(text = '') {
  return String(text).split('\n').map((line) => {
    // Isolate anything that must read left-to-right (a timestamp, a URL) so it
    // does not get reordered inside an Arabic line.
    const isolated = line
      .replace(/https?:\/\/\S+/g, (u) => `\u2068${u}\u2069`)
      .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+(?:[+-]\d{2}:\d{2}|Z)?/g, (d) => `\u2068${d}\u2069`);
    const safe = esc(isolated);
    return `<span class="ln">${safe || '&#8203;'}</span>`;
  }).join('');
}

function ago(iso) {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return t('now');
  const m = Math.floor(ms / 60000);
  if (m < 1) return t('now');
  if (m < 60) return `${m} ${t('minute')}`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ${t('hour')}`;
  return `${Math.floor(h / 24)} ${t('day')}`;
}

function statusLabel(s) {
  return { live: t('statusLive'), unverified: t('statusUnverified'), stub: t('statusStub') }[s] || s;
}

async function api(path, opts) {
  const res = await fetch(path, { ...opts, headers: { 'content-type': 'application/json' } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}

function applyLang() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  $('title').textContent = t('title');
  $('subtitle').textContent = t('subtitle');
  $('lang').textContent = state.lang === 'ar' ? 'EN' : 'ع';
  $('privacy').textContent = t('privacy');
  $('modelLine').textContent = state.model
    ? (state.model.configured ? `${t('modelLive')} ${state.model.name}` : t('modelStub'))
    : '';
}

function renderList() {
  state.current = null;
  const sub = $('subtitle');
  if (sub) sub.style.display = '';
  const rows = state.agents.map((a) => {
    const stale = a.lastRunAt && a.staleAfterHours && (Date.now() - new Date(a.lastRunAt).getTime()) > a.staleAfterHours * 3600e3;
    const meta = a.lastRunAt
      ? `<span>${t('lastAt')}: ${ago(a.lastRunAt)}</span>${stale ? '<span class="tag warn">' + t('stale') + '</span>' : ''}`
      : `<span>${statusLabel(a.sourceStatus)}</span>`;
    return `
      <button class="agent-row" data-id="${esc(a.id)}" type="button" data-accent="${esc(a.accent || 'green')}">
        <span class="agent-icon" aria-hidden="true">${iconSvg(a.icon)}</span>
        <span>
          <span class="agent-name"><span class="dot ${esc(a.sourceStatus)}"></span>${esc(nm(a.name))}</span>
          <span class="agent-tag">${esc(nm(a.tagline))}</span>
          <span class="agent-meta">${meta}</span>
        </span>
        <span class="go" aria-hidden="true">‹</span>
      </button>`;
  }).join('');
  $('app').innerHTML = rows || '<div class="card muted">—</div>';
  $('app').querySelectorAll('.agent-row').forEach((el) => {
    el.addEventListener('click', () => { location.hash = `#/a/${el.dataset.id}`; });
  });
}

async function renderDetail(id) {
  const agent = state.agents.find((a) => a.id === id);
  if (!agent) { location.hash = '#/'; return; }
  state.current = id;
  $('subtitle').style.display = 'none';
  $('app').innerHTML = `
    <div class="detail-head">
      <button class="back" id="back" type="button" aria-label="${esc(t('back'))}">${document.documentElement.dir === 'rtl' ? '›' : '‹'}</button>
      <div>
        <h2 class="detail-title">${esc(nm(agent.name))}</h2>
        <p class="detail-tag">${esc(nm(agent.tagline))}</p>
      </div>
    </div>
    <div class="card" id="resultCard">
      <div class="skeleton w60"></div><div class="skeleton"></div><div class="skeleton w80"></div>
    </div>
    <button class="run" id="run" type="button">${esc(t('run'))}</button>
    <p class="section-title">${esc(t('history'))}</p>
    <div class="card" id="hist"><span class="muted">…</span></div>`;
  $('back').addEventListener('click', () => { location.hash = '#/'; });

  let data;
  try {
    data = await api(`/api/agents/${encodeURIComponent(id)}`);
  } catch (err) {
    $('resultCard').innerHTML = `<p class="result">${esc(err.message)}</p>`;
    return;
  }
  if (state.current !== id) return;
  paintResult(agent, data.last);
  paintHistory(data.history);
  $('run').addEventListener('click', () => doRun(agent.id));
}

function paintResult(agent, last) {
  const card = $('resultCard');
  if (!card) return;
  if (!last) {
    card.innerHTML = `<p class="result muted">${esc(t('noResult'))}</p>
      <p class="meta"><span class="tag">${esc(nm(agent.sourceNote) || '')}</span></p>`;
    return;
  }
  const failed = last.status === 'error';
  const tags = [];
  if (last.source) {
    tags.push(last.source.live
      ? `<span class="tag ok">${esc(t('statusLive'))}</span>`
      : `<span class="tag warn">${esc(t('snapshot'))}</span>`);
    if (last.source.summary) tags.push(`<span>${esc(last.source.summary)}</span>`);
  }
  tags.push(`<span>${esc(ago(last.at))}</span>`);
  if (last.model) tags.push(`<span class="tag">${esc(last.model)}</span>`);
  card.innerHTML = `
    <div class="result ${last.status === 'ok' ? '' : ''}">${fmtText(failed ? `${t('error')}: ${last.result || ''}` : last.result)}</div>
    <p class="meta">${tags.join('')}</p>`;
}

function paintHistory(history = []) {
  const el = $('hist');
  if (!el) return;
  if (!history.length) { el.innerHTML = `<span class="muted">${esc(t('noRuns'))}</span>`; return; }
  el.innerHTML = `<ul class="hist">${history.map((h) => `
    <li><span class="h-at">${esc(ago(h.at))}</span> · ${esc(h.status === 'error' ? t('error') : h.status)}
    <div class="h-prev">${fmtText((h.preview || '').slice(0, 90))}</div></li>`).join('')}</ul>`;
}

async function doRun(id) {
  const btn = $('run');
  if (!btn || state.running.has(id)) return;
  state.running.add(id);
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> ${esc(t('running'))}`;
  const card = $('resultCard');
  card.innerHTML = `<div class="skeleton w70"></div><div class="skeleton"></div><div class="skeleton w85"></div><div class="skeleton w45"></div>`;
  try {
    const { run } = await api(`/api/agents/${encodeURIComponent(id)}/run`, { method: 'POST' });
    if (state.current !== id) return;
    paintResult(state.agents.find((a) => a.id === id), {
      at: run.finishedAt,
      status: run.status,
      result: run.result || run.error,
      source: run.source,
      model: run.model,
    });
    const fresh = await api(`/api/agents/${encodeURIComponent(id)}`);
    if (state.current === id) paintHistory(fresh.history);
    const list = await api('/api/agents');
    state.agents = list.agents;
  } catch (err) {
    if (state.current === id) {
      card.innerHTML = `<p class="result">${esc(err.message === 'الوكيل ده شغال دلوقتي' ? t('busy') : t('retry'))}</p>`;
    }
  } finally {
    state.running.delete(id);
    if (btn && state.current === id) {
      btn.disabled = false;
      btn.textContent = t('again');
    }
  }
}

async function route() {
  const m = location.hash.match(/^#\/a\/([a-z0-9_-]+)$/i);
  if (m) await renderDetail(m[1]);
  else renderList();
}

async function boot() {
  applyLang();
  try {
    const [health, list] = await Promise.all([api('/api/health'), api('/api/agents')]);
    state.model = health.model;
    state.agents = list.agents;
  } catch {
    $('app').innerHTML = `<div class="card">${esc(t('retry'))}</div>`;
    return;
  }
  applyLang();
  await route();
  window.addEventListener('hashchange', route);
  $('lang').addEventListener('click', () => {
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    localStorage.setItem('lang', state.lang);
    applyLang();
    route();
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

boot();
