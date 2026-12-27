// Fails the build if anything key-shaped or key-named reaches the client.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const SHIPPED = ['public', 'agents']; // everything that goes to a browser or a store bundle

const PATTERNS = [
  { re: /AIza[0-9A-Za-z_-]{35}/, why: 'Google API key literal' },
  { re: /GEMINI_API_KEY\s*[:=]\s*['"][^'"]+['"]/, why: 'GEMINI_API_KEY assignment with a value' },
  { re: /process\.env/, why: 'server env access in client code' },
  { re: /x-goog-api-key/i, why: 'model auth header in client code' },
  { re: /generativelanguage\.googleapis\.com/, why: 'direct model endpoint in client code' },
  { re: /sk-[A-Za-z0-9]{20,}/, why: 'OpenAI-shaped key' },
];

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

let bad = 0;
for (const dir of SHIPPED) {
  for (const file of await walk(path.join(ROOT, dir))) {
    if (/\.(png|ico|jpg|webp)$/.test(file)) continue;
    const text = await readFile(file, 'utf8');
    for (const { re, why } of PATTERNS) {
      const m = text.match(re);
      if (m) {
        bad++;
        console.error(`LEAK ${path.relative(ROOT, file)}: ${why} -> ${m[0].slice(0, 12)}…`);
      }
    }
  }
}
if (bad) {
  console.error(`\n${bad} problem(s). Refusing to ship.`);
  process.exit(1);
}
console.log('no key material in shipped files (public/, agents/)');
