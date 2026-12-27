// Per-agent storage: what it reported, when, and a short history.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
// DATA_DIR lets a host point the store at its persistent folder (.data on some
// platforms). Default stays ./data so local runs are unchanged.
const DIR = path.join(ROOT, process.env.DATA_DIR || 'data', 'agents');
const KEEP_RUNS = 20;

async function ensureDir() {
  await mkdir(DIR, { recursive: true });
}

function fileFor(id) {
  return path.join(DIR, `${id.replace(/[^a-z0-9_-]/gi, '')}.json`);
}

export async function getAgentState(id) {
  try {
    const raw = await readFile(fileFor(id), 'utf8');
    return JSON.parse(raw);
  } catch {
    return { id, runs: [] };
  }
}

export async function saveRun(id, run) {
  await ensureDir();
  const state = await getAgentState(id);
  state.runs = [run, ...(state.runs || [])].slice(0, KEEP_RUNS);
  state.lastRunAt = run.finishedAt;
  const target = fileFor(id);
  const tmp = target + '.tmp';
  await writeFile(tmp, JSON.stringify(state, null, 1), 'utf8');
  await rename(tmp, target);
  return state;
}

export function lastResult(state) {
  const run = state?.runs?.[0];
  if (!run) return null;
  return {
    at: run.finishedAt,
    status: run.status,
    result: run.result,
    source: run.source,
    model: run.model,
    durationMs: run.durationMs,
  };
}
