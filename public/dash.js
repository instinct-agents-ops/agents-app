const app = document.getElementById('app');
const connEl = document.getElementById('conn');
const connDot = connEl.querySelector('.dot');
const connText = document.getElementById('connText');
const tickEl = document.getElementById('tick');

const state = { data: null, lastOk: null, open: new Set(['btc', 'account']), filter: 'all', q: '', showAll: 40, jobs: [] };
const prev = {};

const nf = (n, d = 2) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ago(iso) {
  if (!iso) return '—';
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 5) return 'دلوقتي';
  if (s < 60) return `من ${s} ثانية`;
  const m = Math.floor(s / 60);
  if (m < 60) return `من ${m} دقيقة`;
  return `من ${Math.floor(m / 60)} ساعة`;
}

function animateNumber(el, from, to, digits) {
  if (!el) return;
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === to) {
    el.textContent = Number.isFinite(to) ? nf(to, digits) : '—';
    return;
  }
  const t0 = performance.now();
  const dur = 600;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const eased = 1 - Math.pow(1 - k, 3);
    el.textContent = nf(from + (to - from) * eased, digits);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function svgChart(points, levels, w = 320, h = 130) {
  if (!points || !points.length) return '';
  const pad = { t: 10, r: 8, b: 14, l: 78 };
  const xs = points.map((p) => p.t);
  const ys = points.map((p) => p.c);
  const allY = ys.concat(levels.map((l) => l.value));
  const minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
  const minY = Math.min.apply(null, allY), maxY = Math.max.apply(null, allY);
  const sx = (x) => pad.l + ((x - minX) / (maxX - minX || 1)) * (w - pad.l - pad.r);
  const sy = (y) => pad.t + (1 - (y - minY) / (maxY - minY || 1)) * (h - pad.t - pad.b);
  const path = points.map((p, i) => (i ? 'L' : 'M') + sx(p.t).toFixed(1) + ',' + sy(p.c).toFixed(1)).join(' ');
  const area = path + ' L' + sx(maxX).toFixed(1) + ',' + (h - pad.b) + ' L' + sx(minX).toFixed(1) + ',' + (h - pad.b) + ' Z';
  const lines = levels.map((l) => {
    const y = sy(l.value).toFixed(1);
    const col = l.tone === 'up' ? '#3ddc97' : l.tone === 'down' ? '#ff8787' : '#5a6472';
    return '<line x1="' + pad.l + '" x2="' + (w - pad.r) + '" y1="' + y + '" y2="' + y + '" stroke="' + col + '" stroke-width="1" stroke-dasharray="3 3" opacity=".65"/>' +
      '<text x="' + (pad.l - 6) + '" y="' + (Number(y) - 3) + '" fill="#98a2b3" font-size="8" text-anchor="end" direction="ltr">' + esc(l.label) + '</text>';
  }).join('');
  return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="شارت بيتكوين">' +
    '<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3ddc97" stop-opacity=".28"/><stop offset="100%" stop-color="#3ddc97" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#g1)"/>' +
    '<path d="' + path + '" fill="none" stroke="#3ddc97" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
    lines + '</svg>';
}


function sparkline(values, w, h) {
  w = w || 320; h = h || 70;
  if (!values || values.length < 2) return '';
  const min = Math.min.apply(null, values), max = Math.max.apply(null, values);
  const span = max - min || 1;
  const pts = values.map(function (v, i) {
    const x = (i / (values.length - 1)) * (w - 4) + 2;
    const y = h - 6 - ((v - min) / span) * (h - 14);
    return x.toFixed(1) + ',' + y.toFixed(1);
  });
  const up = values[values.length - 1] >= values[0];
  const col = up ? '#3ddc97' : '#ff8787';
  return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-label="منحنى الحساب">' +
    '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round"/></svg>';
}

function feedNote(meta) {
  if (!meta) return '';
  const bits = [];
  if (meta.generatedAt) bits.push('الفيد بتاريخ <span class="ltrnum">' + esc(String(meta.generatedAt).slice(0, 16).replace('T', ' ')) + '</span>');
  if (meta.stale) bits.push('قديم');
  if (meta.fetchError) bits.push('آخر سحب فشل: ' + esc(meta.fetchError));
  return bits.length ? '<p style="margin:8px 0 0;color:var(--muted);font-size:11.5px">' + bits.join(' · ') + '</p>' : '';
}

function rangeBar(r, price) {
  const span = r.max - r.min || 1;
  const pos = Math.max(0, Math.min(100, ((price - r.min) / span) * 100));
  return '<div class="bar"><i style="left:' + pos + '%"></i></div>' +
    '<div class="range"><span>' + nf(r.min) + '</span><span>' + nf(r.max) + '</span></div>';
}

function card(id, title, hint, open, bodyHtml) {
  return '<section class="card ' + (open ? 'open' : '') + '" data-id="' + id + '">' +
    '<div class="head" data-toggle="' + id + '"><h2>' + esc(title) + '</h2><span class="hint">' + hint + '</span><span class="chev">‹</span></div>' +
    '<div class="body"><div class="inner">' + bodyHtml + '</div></div></section>';
}

function render() {
  const s = (state.data && state.data.sections) || {};
  const isOpen = (id) => state.open.has(id);
  let html = '';

  const b = s.btc;
  html += card('btc', 'بيتكوين', b && b.ok ? ago(b.data.at) : 'مصدر مش متوصل', isOpen('btc'),
    b && b.ok
      ? '<div class="big" id="btcPrice">' + nf(b.data.price) + '</div>' +
        '<div class="chg ' + (b.data.changePct >= 0 ? 'up' : 'down') + '" id="btcChg">' + (b.data.changePct >= 0 ? '▲' : '▼') + ' ' + nf(Math.abs(b.data.changePct)) + '% خلال آخر ٢٤ ساعة</div>' +
        svgChart(b.data.points, b.data.levels) +
        '<div class="legend">' + b.data.levels.map((l) => '<span class="tag">' + esc(l.label) + ' ' + nf(l.value) + '</span>').join('') + '<span class="tag">Coinbase · ١٥ دقيقة</span></div>'
      : '<div class="empty">' + esc((b && b.error) || 'مفيش بيانات') + '</div>');

  const m = s.metals;
  html += card('metals', 'الذهب والفضة', m && m.ok ? 'سعر حي' : 'مصدر مش متوصل', isOpen('metals'),
    m && m.ok
      ? '<div class="grid2">' +
        '<div class="kv"><div class="k">الذهب XAU</div><div class="v" id="xau">' + nf(m.data.xau.price) + '</div>' + rangeBar(m.data.xau.range, m.data.xau.price) + '</div>' +
        '<div class="kv"><div class="k">الفضة XAG</div><div class="v" id="xag">' + nf(m.data.xag.price, 3) + '</div>' + rangeBar(m.data.xag.range, m.data.xag.price) + '</div>' +
        '</div><div class="legend"><span class="tag">' + m.data.xau.range.n + ' عينة</span><span class="tag">Swissquote</span></div>' +
        '<p style="margin:8px 0 0;color:var(--muted);font-size:11.5px">' + esc(m.data.note) + '</p>'
      : '<div class="empty">' + esc((m && m.error) || 'مفيش بيانات') + '</div>');

  const u = s.usd;
  html += card('usd', 'الدولار', u && u.ok ? ago(u.data.at) : 'مصدر مش متوصل', isOpen('usd'),
    u && u.ok
      ? '<div class="grid2">' +
        '<div class="kv"><div class="k">رسمي</div><div class="v" id="usdOff">' + (u.data.official ? nf(u.data.official) : '—') + '</div></div>' +
        '<div class="kv"><div class="k">موازي</div><div class="v" id="usdPar">' + (u.data.parallel ? nf(u.data.parallel) : '—') + '</div></div>' +
        '</div><div class="legend">' + (u.data.gapPct != null ? '<span class="tag ' + (u.data.gapPct > 0 ? 'up' : 'down') + '">فرق ' + nf(u.data.gapPct) + '%</span>' : '') + '<span class="tag">' + esc(u.data.note) + '</span></div>'
      : '<div class="empty">' + esc((u && u.error) || 'مفيش بيانات') + '</div>');

  const j = s.jobs;
  html += card('jobs', 'الوظايف', j && j.ok ? j.data.rows.length + ' بوست' : 'مصدر مش متوصل', isOpen('jobs'),
    j && j.ok
      ? '<div class="search"><input type="search" id="q" placeholder="دوّر في البوستات…" value="' + esc(state.q) + '"></div>' +
        '<div class="chips" id="chips"><button class="chip ' + (state.filter === 'all' ? 'on' : '') + '" data-f="all">الكل</button>' +
        j.data.channels.map((c) => '<button class="chip ' + (state.filter === c ? 'on' : '') + '" data-f="' + esc(c) + '">' + esc(c) + '</button>').join('') +
        '</div><ul class="list" id="jobList"></ul><button class="more" id="more">شوف أكتر</button>'
      : '<div class="empty">' + esc((j && j.error) || 'مفيش بيانات') + '</div>');

  const a = s.account, d = s.desk;
  html += card('account', 'حساب الـ١٠٠ دولار', a && a.ok ? ((a.data.meta && a.data.meta.stale) ? 'قديم' : 'من سجل الديسك') : 'مفيش مصدر', isOpen('account'),
    a && a.ok
      ? '<div class="grid2">' +
        '<div class="kv"><div class="k">الرصيد</div><div class="v" id="acctBal">' + nf(a.data.balance) + '</div></div>' +
        '<div class="kv"><div class="k">صافي R</div><div class="v ' + (a.data.netR >= 0 ? 'up' : 'down') + '"><span class="ltrnum">' + nf(a.data.netR) + '</span></div></div></div>' +
        '<div class="legend"><span class="tag">بدأ بـ ' + nf(a.data.start) + '</span><span class="tag">' + a.data.trades.length + ' صفقة</span>' +
        (a.data.winRate != null ? '<span class="tag">فوز ' + Math.round(a.data.winRate * 100) + '%</span>' : '') + '</div>' +
        sparkline((a.data.equity || []).map(function (p) { return p.v; })) +
        '<ul class="list">' + (a.data.trades || []).slice(-6).reverse().map(function (t) {
          return '<li><span class="meta">' + esc(String(t.t || '').slice(0, 10)) + ' · ' + esc(t.symbol) + ' ' + esc(t.side) + '</span>' +
            '<div class="txt">' + (t.r != null ? '<span class="ltrnum ' + (t.r >= 0 ? 'up' : 'down') + '">' + nf(t.r) + 'R</span>' : '') +
            (t.pnl != null ? ' · <span class="ltrnum">' + nf(t.pnl) + ' ' + esc(a.data.currency) + '</span>' : '') + '</div></li>';
        }).join('') + '</ul>' + feedNote(a.data.meta)
      : '<div class="empty">' + esc((a && a.error) || 'مفيش بيانات') + '<br><span style="font-size:11.5px">مش هيظهر خط ولا صفقات قبل ما فيد الديسك يوصل.</span></div>');
  html += card('desk', 'كولات المكتب', d && d.ok ? ((d.data.meta && d.data.meta.stale) ? 'قديم' : d.data.calls.length + ' كول') : 'مفيش مصدر', isOpen('desk'),
    d && d.ok
      ? '<ul class="list">' + d.data.calls.slice(-8).reverse().map(function (c) {
          return '<li><span class="meta">' + '<span class="ltrnum">' + esc(String(c.t || '').slice(0, 16).replace('T', ' ')) + '</span>' + ' · ' + esc(c.symbol) + ' · ' + esc(c.bias) + '</span>' +
            '<div class="txt">' + (c.entry != null ? 'دخول ' + nf(c.entry) + ' · ' : '') + (c.target != null ? 'هدف ' + nf(c.target) + ' · ' : '') +
            (c.invalidation != null ? 'إبطال ' + nf(c.invalidation) : '') + (c.status ? ' · ' + esc(c.status) : '') +
            (c.r != null ? ' · <span class="ltrnum ' + (c.r >= 0 ? 'up' : 'down') + '">' + nf(c.r) + 'R</span>' : '') + '</div></li>';
        }).join('') + '</ul>' + feedNote(d.data.meta)
      : '<div class="empty">' + esc((d && d.error) || 'مفيش بيانات') + '</div>');

  app.innerHTML = html;
  wire();
  renderJobs();
  if (b && b.ok) { animateNumber(document.getElementById('btcPrice'), prev.btc, b.data.price, 2); prev.btc = b.data.price; }
  if (m && m.ok) { animateNumber(document.getElementById('xau'), prev.xau, m.data.xau.price, 2); animateNumber(document.getElementById('xag'), prev.xag, m.data.xag.price, 3); prev.xau = m.data.xau.price; prev.xag = m.data.xag.price; }
  if (u && u.ok) { animateNumber(document.getElementById('usdOff'), prev.off, u.data.official, 2); animateNumber(document.getElementById('usdPar'), prev.par, u.data.parallel, 2); prev.off = u.data.official; prev.par = u.data.parallel; }
  if (j && j.ok) state.jobs = j.data.rows;
}

function renderJobs() {
  const ul = document.getElementById('jobList');
  if (!ul) return;
  const q = state.q.trim().toLowerCase();
  let rows = state.jobs;
  if (state.filter !== 'all') rows = rows.filter((r) => r.channel === state.filter);
  if (q) rows = rows.filter((r) => (r.text + ' ' + r.channel).toLowerCase().indexOf(q) >= 0);
  const shown = rows.slice(0, state.showAll);
  ul.innerHTML = shown.length
    ? shown.map((r) => '<li><span class="meta">' + esc(r.channel) + ' · ' + esc((r.at || '').slice(0, 10)) + '</span><div class="txt">' + esc(r.text) + '</div></li>').join('')
    : '<li style="color:var(--muted)">مفيش نتايج للفلتر ده.</li>';
  const more = document.getElementById('more');
  if (more) more.style.display = rows.length > shown.length ? 'block' : 'none';
}

function wire() {
  app.querySelectorAll('[data-toggle]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.toggle;
      if (state.open.has(id)) state.open.delete(id); else state.open.add(id);
      el.parentElement.classList.toggle('open');
    });
  });
  const q = document.getElementById('q');
  if (q) q.addEventListener('input', (e) => { state.q = e.target.value; state.showAll = 40; renderJobs(); });
  app.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    state.filter = c.dataset.f; state.showAll = 40;
    app.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c));
    renderJobs();
  }));
  const more = document.getElementById('more');
  if (more) more.addEventListener('click', () => { state.showAll += 40; renderJobs(); });
}

function setConn(live, text) {
  connDot.className = 'dot ' + (live ? 'live' : 'dead');
  connText.textContent = text;
}

async function load() {
  try {
    const res = await fetch('/api/dash', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.data = await res.json();
    state.lastOk = new Date();
    setConn(true, 'متصل');
    render();
  } catch (err) {
    setConn(false, 'مقطوع');
    if (!state.data) app.innerHTML = '<div class="empty">مش قادر أجيب البيانات. ' + esc(err.message) + '</div>';
  }
}

setInterval(() => {
  tickEl.textContent = state.lastOk ? 'آخر تحديث ' + ago(state.lastOk.toISOString()) : '—';
}, 1000);

load();
setInterval(load, 60000);
