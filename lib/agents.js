// Agents are configuration. Nothing about an individual agent lives in code:
// adding the next one is a new JSON file in agents/.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const DIR = path.join(ROOT, 'agents');

const REQUIRED = ['id', 'name', 'tagline', 'systemPrompt', 'source'];

// Who the app is for is configuration, not source. The repo carries placeholders;
// the host supplies the real values as environment variables.
const PERSONAL = {
  OWNER: process.env.OWNER_NAME || 'المستخدم',
  CITY: process.env.HOME_CITY || 'المدينة',
  FIELD: process.env.OWNER_FIELD || 'الهندسة',
};

function personalize(value) {
  if (typeof value === 'string') {
    return value.replace(/\$\{(OWNER|CITY|FIELD)\}/g, (m, k) => PERSONAL[k] ?? m);
  }
  if (Array.isArray(value)) return value.map(personalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, personalize(v)]));
  }
  return value;
}

let cache = null;

export async function loadAgents({ fresh = false } = {}) {
  if (cache && !fresh) return cache;
  const files = (await readdir(DIR)).filter((f) => f.endsWith('.json'));
  const agents = [];
  for (const file of files.sort()) {
    const raw = personalize(JSON.parse(await readFile(path.join(DIR, file), 'utf8')));
    const missing = REQUIRED.filter((k) => !raw[k]);
    if (missing.length) throw new Error(`${file}: ناقص ${missing.join(', ')}`);
    agents.push({ ...raw, file });
  }
  agents.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.id.localeCompare(b.id));
  cache = agents;
  return agents;
}

export async function getAgent(id) {
  const agents = await loadAgents();
  return agents.find((a) => a.id === id) || null;
}

// What the client is allowed to see. The system prompt stays on the server.
export function publicAgent(agent, state) {
  return {
    id: agent.id,
    order: agent.order,
    name: agent.name,
    tagline: agent.tagline,
    icon: agent.icon || 'dot',
    accent: agent.accent || '#3ddc97',
    sourceStatus: agent.sourceStatus || 'unknown',
    sourceNote: agent.sourceNote || null,
    staleAfterHours: agent.staleAfterHours ?? 24,
    lastRunAt: state?.lastRunAt || null,
    lastStatus: state?.runs?.[0]?.status || null,
  };
}
