// Consequences — standalone production server.
//
// One process does everything the game needs on a generic host:
//   - serves the built game (public/) at /
//   - answers the game's action calls at POST /actions
//     ({ action, args } -> { data }, the exact protocol the game's own
//     client speaks — see client-src/api.ts)
//   - persists everything to a local SQLite file (see lib/ctx.ts)
//   - serves ONE private page at /stats: the owner's player counter.
//     It exists only while STATS_PASSWORD is set in the environment;
//     without it the route answers 404 like any path that was never
//     built. Nothing in the game links to it or mentions it.
//
// Configuration is environment-only: PORT (set by Railway/Render),
// DATA_DIR, OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL,
// STATS_PASSWORD. No secrets or dev values are baked in.

import { createHash, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { join, normalize } from "node:path";
import { Actions } from "./game/actions";
import { ledgerStatRows, makeCtx } from "./lib/ctx";

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = join(import.meta.dir, "public");
const ctx = makeCtx();

// Serialize state-changing calls so two Wardens acting in the same
// shared world at the same instant can never interleave a read-modify-
// write of the world row. The three freeform actions call a model and
// can take seconds; they touch no shared rows, so they run in parallel.
const FREEFORM = new Set(["resolveFreeform", "resolveFreePlay", "resolveMpFreeform"]);
let chain: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => {},
    () => {},
  );
  return run;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function handleAction(req: Request): Promise<Response> {
  let payload: { action?: unknown; args?: unknown };
  try {
    payload = (await req.json()) as { action?: unknown; args?: unknown };
  } catch {
    return json({ error: "Request body was not JSON." }, 400);
  }
  const name = typeof payload.action === "string" ? payload.action : "";
  const def = (Actions as Record<string, (typeof Actions)[keyof typeof Actions]>)[name];
  if (!def) return json({ error: `Unknown action: ${name || "(none)"}` }, 404);

  const parsed = def.request.safeParse(payload.args ?? {});
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const where = first?.path?.length ? `${first.path.join(".")}: ` : "";
    return json({ error: `${where}${first?.message ?? "Invalid arguments."}` }, 400);
  }

  const run = async () => {
    const result = await def.handler(ctx, parsed.data);
    // Validate on the way out, exactly like the Muse runtime does, so a
    // bad result is a server error — never silent corruption on a client.
    return def.response.parse(result);
  };
  try {
    const data = FREEFORM.has(name) ? await run() : await serialized(run);
    return json({ data });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[action ${name}]`, e);
    return json({ error: message }, 400);
  }
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function serveStatic(pathname: string): Response {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const rel = normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(PUBLIC_DIR, rel === "/" || rel === "." ? "index.html" : rel);
  if (existsSync(filePath)) {
    const file = Bun.file(filePath);
    if (file.size > 0) {
      const ext = filePath.slice(filePath.lastIndexOf("."));
      const headers: Record<string, string> = {
        "content-type": MIME[ext] ?? file.type ?? "application/octet-stream",
      };
      // Fingerprinted assets never change; the HTML shell always revalidates.
      if (rel.startsWith("assets/")) headers["cache-control"] = "public, max-age=31536000, immutable";
      return new Response(file, { headers });
    }
  }
  // SPA fallback: any other path is the game shell.
  return new Response(Bun.file(join(PUBLIC_DIR, "index.html")), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

// ---------------------------------------------------------------------
// /stats — the owner's private player counter.
//
// Counts come from the game's own saved data (the game_saves ledger
// rows and their creation/update timestamps), never from request
// logs. Counts only: no names, no save contents, nothing about any
// individual player. The password is compared server-side against
// the STATS_PASSWORD environment variable; its value appears nowhere
// in this package. A wrong password gets a plain "wrong password"
// and nothing else — no counts, no hints.
// ---------------------------------------------------------------------

const NY_TZ = "America/New_York";

const STATS_PAGE_STYLE = `
  body { font-family: Georgia, 'Times New Roman', serif; margin: 0; padding: 24px 16px 40px; background: #101216; color: #e8e0cf; }
  main { max-width: 430px; margin: 0 auto; }
  h1 { font-size: 22px; letter-spacing: 0.08em; text-transform: uppercase; color: #e0a458; }
  .stat { border: 1px solid #343842; border-radius: 12px; background: #1a1d23; padding: 16px; margin: 12px 0; }
  .num { display: block; font-size: 44px; font-weight: 700; line-height: 1.1; }
  .label { display: block; margin-top: 4px; font-size: 15px; color: #9b937f; }
  .when { margin-top: 20px; font-size: 14px; color: #9b937f; }
  label { display: block; font-size: 15px; margin-bottom: 8px; }
  input { width: 100%; box-sizing: border-box; min-height: 48px; font-size: 17px; padding: 10px 12px; border-radius: 10px; border: 1px solid #343842; background: #1a1d23; color: #e8e0cf; }
  button { width: 100%; min-height: 48px; margin-top: 12px; font-size: 16px; font-weight: 700; border: 0; border-radius: 10px; background: #e0a458; color: #101216; }
`;

const STATS_FORM = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stats</title>
<style>${STATS_PAGE_STYLE}</style>
</head>
<body>
<main>
<h1>Stats</h1>
<form method="post" action="/stats">
  <label for="pw">Password</label>
  <input id="pw" name="password" type="password" autocomplete="current-password" required>
  <button type="submit">See the counts</button>
</form>
</main>
</body>
</html>`;

function statsHtml(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function statsPasswordOk(given: string): boolean {
  const expected = process.env.STATS_PASSWORD ?? "";
  // Hash both sides so the comparison is constant-time and never
  // touches the raw values' lengths.
  const a = createHash("sha256").update(given, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

// The UTC offset (ms) of America/New_York at the given instant.
function nyOffsetMs(utcMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: NY_TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const p: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  const wallAsUtc = Date.UTC(
    p.year ?? 1970,
    (p.month ?? 1) - 1,
    p.day ?? 1,
    p.hour ?? 0,
    p.minute ?? 0,
    p.second ?? 0,
  );
  return wallAsUtc - Math.floor(utcMs / 1000) * 1000;
}

// The UTC instant of the current America/New_York midnight.
function nyMidnightMs(nowMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: NY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(nowMs));
  const p: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  const guess = Date.UTC(p.year ?? 1970, (p.month ?? 1) - 1, p.day ?? 1, 0, 0, 0);
  // Resolve the offset at the guess, then once more at the result —
  // one refinement covers the days the clocks move (the changeover
  // happens at 2am local, never at midnight itself).
  const start = guess - nyOffsetMs(guess);
  return guess - nyOffsetMs(start);
}

function statsCountsPage(): string {
  const now = Date.now();
  const rows = ledgerStatRows();
  const midnight = nyMidnightMs(now);
  const weekAgo = now - 7 * 24 * 3600 * 1000;
  const dayAgo = now - 24 * 3600 * 1000;
  const total = rows.length;
  const today = rows.filter(
    (r) => r.createdAtMs !== null && r.createdAtMs >= midnight,
  ).length;
  const week = rows.filter(
    (r) => r.createdAtMs !== null && r.createdAtMs >= weekAgo,
  ).length;
  const played = rows.filter((r) => r.updatedAtMs >= dayAgo).length;
  const pulled = new Intl.DateTimeFormat("en-US", {
    timeZone: NY_TZ,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  }).format(new Date(now));
  const stat = (num: number, label: string) =>
    `  <div class="stat"><span class="num">${num}</span><span class="label">${label}</span></div>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Player counts</title>
<style>${STATS_PAGE_STYLE}</style>
</head>
<body>
<main>
<h1>Player counts</h1>
${stat(total, "Players ever — ledgers created, all time")}
${stat(today, "New players today")}
${stat(week, "New players — last 7 days")}
${stat(played, "Played in the last 24 hours")}
<p class="when">Numbers pulled ${pulled} (America/New_York).</p>
</main>
</body>
</html>`;
}

// Failed-password rate limit: eight misses per address in ten
// minutes, then a plain 429. Counts and hints are never revealed,
// and a correct password clears the address's misses.
const statsMisses = new Map<string, number[]>();
function statsClientKey(req: Request, server: { requestIP: (r: Request) => { address: string } | null }): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    forwarded ||
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    server.requestIP(req)?.address ||
    "unknown"
  );
}
function statsRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (statsMisses.get(key) ?? []).filter((t) => now - t < 10 * 60_000);
  statsMisses.set(key, recent);
  return recent.length >= 8;
}
function statsRecordMiss(key: string): void {
  const now = Date.now();
  const recent = (statsMisses.get(key) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  statsMisses.set(key, recent);
  if (statsMisses.size > 10_000) {
    for (const [k, v] of statsMisses) {
      if (v.every((t) => now - t >= 10 * 60_000)) statsMisses.delete(k);
    }
  }
}

async function handleStats(
  req: Request,
  server: { requestIP: (r: Request) => { address: string } | null },
): Promise<Response> {
  // No password configured on this host: the page does not exist.
  if (!process.env.STATS_PASSWORD) {
    return new Response("Not found", { status: 404 });
  }
  if (req.method === "GET" || req.method === "HEAD") {
    return statsHtml(STATS_FORM);
  }
  if (req.method !== "POST") return new Response("Not found", { status: 404 });
  const clientKey = statsClientKey(req, server);
  if (statsRateLimited(clientKey)) {
    return new Response("too many attempts", {
      status: 429,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "retry-after": "600",
      },
    });
  }
  let given = "";
  try {
    const form = await req.formData();
    const value = form.get("password");
    given = typeof value === "string" ? value : "";
  } catch {
    given = "";
  }
  if (!statsPasswordOk(given)) {
    statsRecordMiss(clientKey);
    return new Response("wrong password", {
      status: 401,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }
  statsMisses.delete(clientKey);
  return statsHtml(statsCountsPage());
}

const server = Bun.serve({
  port: PORT,
  hostname: "0.0.0.0",
  async fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === "/stats") return handleStats(req, server);
    if (url.pathname === "/healthz") return json({ ok: true });
    if (req.method === "POST" && url.pathname.endsWith("/actions")) {
      return handleAction(req);
    }
    if (req.method === "GET" || req.method === "HEAD") return serveStatic(url.pathname);
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Consequences is live on http://0.0.0.0:${server.port}`);
