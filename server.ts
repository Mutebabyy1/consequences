// Consequences — standalone production server.
//
// One process does everything the game needs on a generic host:
//   - serves the built game (public/) at /
//   - answers the game's action calls at POST /actions
//     ({ action, args } -> { data }, the exact protocol the game's own
//     client speaks — see client-src/api.ts)
//   - persists everything to a local SQLite file (see lib/ctx.ts)
//
// Configuration is environment-only: PORT (set by Railway/Render),
// DATA_DIR, OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL. No secrets
// or dev values are baked in.

import { existsSync } from "node:fs";
import { join, normalize } from "node:path";
import { Actions } from "./game/actions";
import { makeCtx } from "./lib/ctx";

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
  const rel = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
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

const server = Bun.serve({
  port: PORT,
  hostname: "0.0.0.0",
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/healthz") return json({ ok: true });
    if (req.method === "POST" && url.pathname.endsWith("/actions")) {
      return handleAction(req);
    }
    if (req.method === "GET" || req.method === "HEAD") return serveStatic(url.pathname);
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Consequences is live on http://0.0.0.0:${server.port}`);
