import { runSource } from './sources.js';
import { complete, OUTPUT_RULES, llmStatus } from './llm.js';
import { saveRun } from './store.js';

const busy = new Set();

export function isBusy(id) {
  return busy.has(id);
}

// The app's timezone is configuration. Default UTC so nothing about where he
// lives is in the source.
const TZ = process.env.APP_TIMEZONE || 'UTC';

function nowLocal() {
  return new Date().toLocaleString('ar-EG', { timeZone: TZ, dateStyle: 'full', timeStyle: 'short' });
}

function shortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ar-EG', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function sourceSummary(source) {
  if (source.type === 'stub') return 'مفيش مصدر متوصل';
  const ok = source.sources.filter((s) => s.ok && !s.snapshot).length;
  const failed = source.sources.filter((s) => !s.ok).length;
  const parts = [];
  if (source.live) parts.push(`${ok} من ${source.sources.length} روابط`);
  else parts.push(`مأخوذة ${shortTime(source.sources.find((s) => s.snapshot)?.capturedAt)}`);
  if (failed) parts.push(`${failed} رابط فشل`);
  return parts.join('، ');
}

export async function runAgent(agent) {
  if (busy.has(agent.id)) {
    const err = new Error('الوكيل ده شغال دلوقتي');
    err.code = 'BUSY';
    throw err;
  }
  busy.add(agent.id);
  const startedAt = new Date().toISOString();
  const t0 = Date.now();
  try {
    let source;
    try {
      source = await runSource(agent.source, { maxInputChars: agent.maxInputChars });
      // Live read came back empty or every link failed: fall back to the dated
      // snapshot, and say plainly that it is not live.
      const usable = source.text && source.text.trim().length > 60;
      if (!usable && agent.fallbackSource) {
        const primary = source.sources;
        const fb = await runSource(agent.fallbackSource, { maxInputChars: agent.maxInputChars });
        source = { ...fb, sources: [...fb.sources, ...primary], fallbackFrom: agent.source.type };
      }
    } catch (err) {
      const failed = {
        id: `run-${Date.now()}`,
        startedAt,
        finishedAt: new Date().toISOString(),
        status: 'error',
        error: `المصدر فشل: ${err.message}`,
        result: null,
        source: { type: agent.source?.type, live: false, sources: [] },
        model: llmStatus().model,
        durationMs: Date.now() - t0,
      };
      await saveRun(agent.id, failed);
      return failed;
    }

    const hasData = source.text && source.text.trim().length > 40;
    const user = [
      `الوقت دلوقتي: ${nowLocal()} (توقيت التطبيق)`,
      `الوكيل: ${agent.name.ar} — ${agent.tagline.ar}`,
      `حالة المصدر: ${sourceSummary(source)}`,
      `وقت سحب البيانات: ${source.fetchedAt}`,
      '',
      '--- بيانات المصدر ---',
      hasData ? source.text : '(المصدر رجع فاضي — قول كده ومتألفش حاجة)',
    ].join('\n');

    let out;
    try {
      out = await complete({
        system: `${agent.systemPrompt}\n${OUTPUT_RULES}`,
        user,
        maxTokens: agent.maxTokens || 1200,
        sourceText: hasData ? source.text : '',
        sourceSummary: sourceSummary(source),
      });
    } catch (err) {
      const failed = {
        id: `run-${Date.now()}`,
        startedAt,
        finishedAt: new Date().toISOString(),
        status: 'error',
        error: err.message,
        result: null,
        source: { type: source.type, live: source.live, sources: source.sources, fetchedAt: source.fetchedAt },
        model: llmStatus().model,
        durationMs: Date.now() - t0,
      };
      await saveRun(agent.id, failed);
      return failed;
    }

    const run = {
      id: `run-${Date.now()}`,
      startedAt,
      finishedAt: new Date().toISOString(),
      status: hasData ? 'ok' : 'empty',
      result: out.text,
      stub: out.stub,
      source: {
        type: source.type,
        live: source.live,
        sources: source.sources,
        fetchedAt: source.fetchedAt,
        chars: source.text.length,
        summary: sourceSummary(source),
        failures: source.sources.filter((s) => !s.ok).length,
      },
      model: out.model,
      durationMs: Date.now() - t0,
    };
    await saveRun(agent.id, run);
    return run;
  } finally {
    busy.delete(agent.id);
  }
}
