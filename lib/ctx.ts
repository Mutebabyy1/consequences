// The standalone ctx: everything game/actions.ts expects from its host.
//
// In Muse, ctx.db is a platform-managed SQLite database and
// ctx.inference is a platform model. Here:
//
//   - ctx.db is Drizzle over a local SQLite file (bun:sqlite), using the
//     game's own schema (game/schema.ts) and its own migration files
//     (drizzle/*.sql). Same tables, same data model, no feature changes.
//     The file lives at $DATA_DIR/consequences.db (default ./data) — put
//     DATA_DIR on a persistent disk/volume or worlds and saves reset
//     when the host recycles the container.
//
//   - ctx.inference.complete calls an OpenAI-compatible chat API when
//     OPENAI_API_KEY is set (OPENAI_BASE_URL / OPENAI_MODEL override the
//     endpoint and model). This powers ONLY the "type anything" freeform
//     boxes (solo, Creator free play, multiplayer freeform). Every other
//     system — the authored story, multiplayer worlds, dawn settlement,
//     chat, trades, trials, framing — is plain game logic and needs no
//     key at all. With no key, freeform actions get a deterministic
//     offline answer: the world notes the deed, no stats move, and play
//     continues. Set a key before inviting testers if you want typed
//     actions judged in full.

import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as schema from "../game/schema";

const DATA_DIR = process.env.DATA_DIR || "./data";
mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = join(DATA_DIR, "consequences.db");

const sqlite = new Database(DB_PATH, { create: true });
sqlite.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

// Apply the game's own migrations, in order. Each statement is run on its
// own and "already applied" errors (existing table / duplicate column)
// are ignored, so booting against an existing database is a no-op.
{
  const dir = join(import.meta.dir, "..", "drizzle");
  const files = existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()
    : [];
  for (const file of files) {
    const sql = readFileSync(join(dir, file), "utf8");
    for (const stmt of sql.split("--> statement-breakpoint")) {
      const s = stmt.trim();
      if (!s) continue;
      try {
        sqlite.exec(s);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (
          /already exists|duplicate column/i.test(msg) ||
          /no such table: entries/i.test(msg)
        ) {
          continue;
        }
        throw e;
      }
    }
  }
}

const db = drizzle(sqlite, { schema });

// ---------------------------------------------------------------------
// Inference
// ---------------------------------------------------------------------

interface InferenceOpts {
  // A Zod schema (from the game's own code) describing the result.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: any;
  system?: string;
  timeout_secs?: number;
}

const OFFLINE_NARRATION =
  "You do it, and Vesskar watches. For a moment nothing breaks and nothing bends — the harbor simply notes what you did, the way it notes the tide, and keeps its own counsel. (The freeform judge is offline on this host, so the deed is witnessed but not scored.)";

function offlineResult(): Record<string, unknown> {
  // A superset of every freeform result shape the game declares; the
  // caller's own Zod schema strips what it does not use.
  return {
    narration: OFFLINE_NARRATION,
    suggestions: ["Look around you", "Speak to someone nearby", "Move on"],
    statDeltas: { karma: 0, reputation: 0, power: 0, wealth: 0 },
    npcDeltas: [],
    factionDeltas: [],
    charDeltas: [],
    worldNote: "",
    newFlag: "",
    killNpc: "",
    heatDelta: 0,
  };
}

async function openAiComplete(
  prompt: string,
  opts: InferenceOpts,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> {
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const timeoutMs = (opts.timeout_secs ?? 60) * 1000;
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            (opts.system ? `${opts.system}\n\n` : "") +
            "Answer with a single JSON object and nothing else. The user prompt describes exactly which fields it must contain and their ranges — follow it precisely.",
        },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`inference provider answered ${res.status}`);
  }
  const body = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("inference provider returned no content");
  const parsed: unknown = JSON.parse(content);
  return opts.schema.parse(parsed);
}

async function complete(prompt: string, opts: InferenceOpts) {
  if (process.env.OPENAI_API_KEY) {
    try {
      return await openAiComplete(prompt, opts);
    } catch (e) {
      // A provider hiccup must never break a player's turn: fall back to
      // the offline answer for this one call and log what happened.
      console.error("[inference] provider failed, using offline answer:", e);
    }
  }
  return opts.schema.parse(offlineResult());
}

// ---------------------------------------------------------------------

// ---------------------------------------------------------------------
// Owner stats (read only by server.ts's private /stats page)
// ---------------------------------------------------------------------

export interface LedgerStatRow {
  createdAtMs: number | null;
  updatedAtMs: number;
}

// Every ledger row's two timestamps, nothing else — no save contents,
// no names. Rows created before the created_at column existed report
// null there: their creation day was never recorded, and the stats
// page counts them in the all-time total only rather than guessing.
export function ledgerStatRows(): LedgerStatRow[] {
  const cols = sqlite
    .query<{ name: string }, []>("PRAGMA table_info(game_saves)")
    .all();
  const hasCreated = cols.some((c) => c.name === "created_at");
  const rows = sqlite
    .query<{ created_at: number | null; updated_at: number }, []>(
      hasCreated
        ? "SELECT created_at, updated_at FROM game_saves"
        : "SELECT NULL AS created_at, updated_at FROM game_saves",
    )
    .all();
  return rows.map((r) => ({
    createdAtMs: typeof r.created_at === "number" ? r.created_at : null,
    updatedAtMs: r.updated_at,
  }));
}

export function makeCtx() {
  return {
    // game/actions.ts calls ctx.db<typeof schema>() — a generic call in
    // TypeScript; at runtime it is just ctx.db().
    db: () => db,
    inference: { complete },
    // In Muse this busts the client's query cache. Standalone clients
    // refetch on their own after each action, so this is a no-op.
    invalidateQueries: () => {},
  };
}

export { DB_PATH };
