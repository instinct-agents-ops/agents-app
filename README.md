# الوكلاء — Agents

One installable app, one agent per standing watch. Each agent is **configuration**:
a name, a one-line description, a system prompt, and a data source. The shell has
no per-agent code paths.

```
node server.js            # http://localhost:3000
PORT=8080 node server.js
```

Node 20+ and no dependencies: no `npm install`, no build step.

## Adding an agent (the 14th)

Copy `agents/jobs.json` to `agents/<id>.json`, change the fields, restart. Nothing
else. Order is `order`, and the list on the phone follows it.

| field | meaning |
| --- | --- |
| `id` | url-safe key, also the storage filename |
| `name` / `tagline` | `{ar, en}` strings shown in the app |
| `systemPrompt` | what the agent is for; the output rules are appended by the server |
| `source` | data source, see below |
| `sourceStatus` | `live` (verified working), `unverified` (URL set, not yet checked from a normal host), `stub` (no source yet) |
| `sourceNote` | `{ar, en}` one line telling him what the data actually is |
| `staleAfterHours` | after this, the list marks the last result as stale |
| `fallbackSource` | optional, used when the live read returns nothing (a snapshot is always labelled with its capture time) |

### Source types (`lib/sources.js`)

- `http_text` — GET one or two pages, strip HTML to readable text.
- `http_json` — GET a public JSON endpoint, optionally pick a path.
- `telegram_channels` — public `t.me/s/<channel>` preview pages.
- `rss` — RSS or Atom (YouTube channels are Atom).
- `snapshot` — a JSON file in `data/snapshots/`, always reported as not live.
- `stub` — declared empty on purpose; the agent says it has no source.

A new *kind* of source is one function in that file. A new *agent* is one JSON file.

## Model

The key lives only on the server, read from `GEMINI_API_KEY`. With no key the app
runs against a fixed stub that reports what the source really returned and quotes
it; it never invents analysis. Swap in the key and every agent returns real
analysis with no other change:

```
GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.0-flash node server.js
```

`npm run check:secrets` fails if anything key-shaped or key-named reaches
`public/` or `agents/`. The client never sees the key: it only ever calls this
server's own `/api/...` routes, and the CSP allows no other origin.

## What each agent reads today

| agent | source | state |
| --- | --- | --- |
| jobs | 4 public Telegram channels | live, verified |
| waffarha | web.waffarha.com offers page | live on a normal host; a dated snapshot is used when the host is unreachable |
| cinema | elcinema.com | live, verified |
| telecom | orange.eg | live, verified |
| news | Coinbase API + Dow Jones markets RSS | live, verified |
| trading | Coinbase candles + ticker | live, verified (metals need another provider) |
| youtube | channel Atom feed | live, verified (views are not in the feed) |
| apartments | dubizzle.com.eg | unverified — 503 from the build sandbox |
| cars | hatla2ee.com | unverified — 403 from the build sandbox |
| travel | gobus-egypt.com | unverified — no response from the build sandbox |
| gadgets | amazon.eg | unverified — empty shell from the build sandbox |
| dollar | egcurrency.com + cbe.org.eg | unverified — parallel-rate page 403; CBE official is live |
| propfirms | propfirmmatch.com | unverified |
| traffic | none | stub: the portal needs his national ID and a login |

"unverified" means the URL is configured but the build sandbox could not reach it.
Those must be checked from the host before the app is put in front of anyone.

## Data and privacy

- Results are stored per agent in `data/agents/<id>.json` (last 20 runs).
- Nothing leaves the app except the source text sent to the model provider.
- No analytics, no cookies, no third-party scripts; CSP is `default-src 'self'`.
- The app says all of this on its own footer.

## PWA

`public/manifest.webmanifest` (standalone, portrait, 192/512 + maskable icons),
`public/sw.js` caches the shell only — `/api/` always goes to the network, because
a cached report is worse than none.

## Not built yet

Hosting, the Android wrapper and Play listing, accounts (today it is one person's
app with one store), push notifications, and scheduling — the watches still run
where they run now; this app runs them on demand.
