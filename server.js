import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { loadAgents, getAgent, publicAgent } from './lib/agents.js';
import { runAgent, isBusy } from './lib/runner.js';
import { llmStatus } from './lib/llm.js';
import { getAgentState, lastResult } from './lib/store.js';
import { dashboard } from './lib/dash.js';
import { startFeedRefresh } from './lib/deskfeed.js';

const ROOT = import.meta.dirname;
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 3000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const SECURITY_HEADERS = {
  'content-security-policy': [
    "default-src 'self'",
    "img-src 'self' data:",
    "style-src 'self'",
    "script-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
};

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(payload);
}

async function serveStatic(res, urlPath) {
  const clean = urlPath === '/' ? '/index.html' : urlPath;
  const full = path.join(PUBLIC, path.normalize(clean).replace(/^(\.\.[/\\])+/, ''));
  if (!full.startsWith(PUBLIC)) return json(res, 403, { error: 'forbidden' });
  try {
    const data = await readFile(full);
    const ext = path.extname(full);
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(data);
  } catch {
    json(res, 404, { error: 'not found' });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;

  try {
    if (p === '/api/health') {
      const status = llmStatus();
      return json(res, 200, {
        ok: true,
        model: { provider: status.provider, name: status.model, configured: status.configured },
        agents: (await loadAgents()).length,
        time: new Date().toISOString(),
      });
    }

    if (p === '/api/agents' && req.method === 'GET') {
      const agents = await loadAgents({ fresh: true });
      const list = [];
      for (const a of agents) {
        const state = await getAgentState(a.id);
        list.push(publicAgent(a, state));
      }
      return json(res, 200, { agents: list });
    }

    if (p === '/api/dash' && req.method === 'GET') {
      return json(res, 200, await dashboard());
    }

    const m = p.match(/^\/api\/agents\/([a-z0-9_-]+)(\/run)?$/i);
    if (m) {
      const agent = await getAgent(m[1]);
      if (!agent) return json(res, 404, { error: 'وكيل غير موجود' });

      if (m[2] && req.method === 'POST') {
        if (isBusy(agent.id)) return json(res, 409, { error: 'شغال دلوقتي، استنى ثانية' });
        const run = await runAgent(agent);
        return json(res, run.status === 'error' ? 502 : 200, { run });
      }

      if (!m[2] && req.method === 'GET') {
        const state = await getAgentState(agent.id);
        return json(res, 200, {
          agent: publicAgent(agent, state),
          last: lastResult(state),
          history: (state.runs || []).map((r) => ({
            at: r.finishedAt,
            status: r.status,
            model: r.model,
            preview: (r.result || r.error || '').slice(0, 140),
            source: r.source?.summary || null,
          })),
        });
      }
    }

    if (p.startsWith('/api/')) return json(res, 404, { error: 'not found' });

    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(res, p);
    return json(res, 405, { error: 'method not allowed' });
  } catch (err) {
    console.error('[server]', err);
    return json(res, 500, { error: String(err.message || err) });
  }
});

startFeedRefresh();

server.listen(PORT, '0.0.0.0', () => {
  const s = llmStatus();
  console.log(`agents-app on http://localhost:${PORT} — model: ${s.provider}/${s.model}${s.configured ? '' : ' (stub)'}`);
});
