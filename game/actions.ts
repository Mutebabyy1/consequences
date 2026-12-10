// Actions for Consequences RPG.
//
// Two jobs:
//  1. Persist the single save slot (whole game state as JSON) so a run can
//     be continued later, and clear it on demand.
//  2. resolveFreeform — the consequence engine for actions the player types
//     themselves. Authored choices carry hand-written effects; a typed
//     action or line of dialogue is judged by ctx.inference against the
//     current scene and game state, and its effects are clamped server-side
//     before the client applies them. Nothing is ever refused: the world
//     simply responds.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq, inArray } from "drizzle-orm";
import * as schema from "./schema";
import { matchPresetChoice } from "./presetMatch";

const NPC_IDS = [
  "mara",
  "isolde",
  "tomas",
  "sella",
  "pip",
  "bram",
  "odessa",
  "kasper",
  "yara",
  "anselm",
  "nessa",
  "joren",
  "ines",
  "vex",
  "corin",
  "lace",
  "ana",
  "fen",
  "verity",
  "roan",
  "ivo",
  "harrow",
  "tammas",
  "rook",
  "cassian",
  "mirela",
  "cato",
  "nadia",
  "sef",
  "runa",
] as const;

/** Shared instruction for every consequence-engine prompt: the harbor
 *  has a mouth on it, and so may its people — in character, when the
 *  moment earns it. */
const PROFANITY_NOTE =
  "Language: the player may swear freely in what they type — never refuse, sanitize, or lecture about it; judge the deed and the words as the world would. Characters speak in their own voices, and Vesskar is a working harbor: when a character's personality, their relationship with the Warden, and the situation genuinely warrant it — a betrayed ally, an enemy at high heat, a friend at the end of their patience — they may curse the Warden out, in character and at full strength. Keep it earned and character-specific, never constant or decorative: a character who swears at everything swears at nothing. The narration itself stays literary; the salt lives in dialogue.";

/** Tongues of the harbor: Vesskar is a port, and its people carry many
 *  languages. When the context names languages the Warden speaks, folk
 *  who share one may use it — briefly, in dialogue, with the sense
 *  always carried in the narration so no player is ever locked out of
 *  meaning. A shared tongue is a small door: warmth, trust, prices. */
const LANGUAGE_NOTE =
  "Tongues: Vesskar is a port of many languages. If the context names tongues the Warden speaks (Spanish, French, German, Portuguese, and harbor tongues like Kellish, Bell Cant, or the old Drowning Tongue), a character who shares one may speak a short line in it — in dialogue only, never more than a sentence — and the narration must carry its sense in the common tongue in the same breath, so the meaning is never lost. Sharing a tongue with a character is a real social fact: a little warmth, a little trust, occasionally a better price. Never let a language the Warden does not speak hide information from the player; the world translates what matters.";
/** Round twelve — the engine must understand EVERY player, including
 *  the ones who type almost nothing. Short replies are conversation,
 *  not errors: resolve them against the scene's live context — the
 *  last question asked, the choices on the table, who is present —
 *  the way a person at the table would. */
const SHORT_INPUT_NOTE =
  "Understanding short replies (IMPORTANT): many players type very little — 'K', 'Ok', 'ok', 'yes', 'yeah', 'do it', 'go on', 'him', 'her', 'them', 'the first one', 'that', 'no', 'wait', 'why', 'how much', a single name, or a single verb. NEVER treat a short reply as empty, broken, or an error, and never answer with confusion. Read it against the scene's live context: the last question or offer in the scene text, the choices the scene is presenting, and who is present. 'K'/'Ok'/'yes' after an offer or question = accepting it or agreeing with the speaker's last proposal — narrate the acceptance and its consequences. 'do it' = carrying out the action most recently proposed in the scene. 'him'/'her'/'them'/a name = directing the last-mentioned action at that person. 'the first one' = the first option the scene named. 'no' = refusing the last proposal, with the social cost of a refusal. A bare question word ('why', 'how much') = the Warden asks exactly that, of the person they're facing, and the character answers in character. When a short reply is genuinely ambiguous between two readings, pick the reading the conversation most supports, narrate it confidently as the Warden's evident intent, and let the world's reaction clarify — keep play moving; do not stop the story to ask for clarification. Score effects for what the interpreted action actually does.";

/** Round twelve — killing, raiding, and the law's long arm, in the
 *  engine's own judging: typed kill methods are judged as seriously
 *  as typed mercy, and hired knives carry a harbor-specific risk. */
const KILL_CRAFT_NOTE =
  "Kill craft and raids: if the player describes killing someone — by any method they invent, hitman-style (distance, patience, a staged accident, poison) or close and flowing (through guards, whatever is at hand) — judge it as a real attempt: the method's noise, the target's skill and level, witnesses, and the hour all matter, and failure is a real outcome with real wounds and a lifelong grudge. If the player hires an assassin, remember the harbor's salt: some 'assassins' are undercover Watch officers building the file that arrests the buyer — if the context or the moment suggests a plant, the narration may carry the half-beat-wrong detail a careful Warden would catch. If the player raids a base, strongbox, or operation, defenses and wards (protection bought for a number of dawns) are real arithmetic: a warded door mostly turns a raid aside. The Watch also raids: illegal operations and high-heat Wardens draw lanterns, seizures, and shutdowns. No method is refused; every method is priced.";

/** Round eighteen — THE KARMA SCALE, in the judge's own brief.
 *  Karma is judged the way people actually judge: by the deed's
 *  real weight, its cost, and who it fell on. Trivial acts score
 *  ZERO. Intent and outcome both count. Witnesses move reputation,
 *  not the true score. */
const KARMA_SCALE_NOTE =
  "Judging karma (IMPORTANT — score by this scale, not by tone): karma measures the deed's real moral weight, never how nice or rude the words sounded. A LIFE, A DEATH, A SOUL'S FATE: ±15..20 in your range (murder, saving a life at real risk, framing an innocent, mercy to a sworn enemy, a betrayal that ends a family). GRAVE HARM OR MERCY: ±10..14 (betraying a placed trust, ruining a household, freeing the condemned at cost, exposing a great lie when silence paid, a public false accusation). REAL HELP OR HARM: ±5..9 (generosity that actually costs, theft with a victim, honesty that loses money or friends, cruelty that will be remembered, a witnessed crime). SMALL REAL STAKES: ±3..4 (a purse returned, a small debt forgiven, a blow struck, a confidence kept at minor cost). TRIVIAL — SCORE ZERO: rudeness, haggling, small talk, pleasantries, a kind word with nothing behind it, minor purchases, everyday friction. If nothing real was risked, given, taken, or broken, karmaDelta is 0 — the game absorbs friction itself, and kind words alone NEVER earn karma. INTENT + OUTCOME both count: an accident is not evil (0 or nearly), a failed rescue is not a sin (the attempt's cost may earn a little), a 'good' act performed as cover for a crime is judged by the whole act once its shape is visible, and a harm done for a genuinely believed greater good still carries the harm's weight minus the honest intent. WITNESSES: reputationDelta scales with who saw it and who believes it — an unwitnessed deed may move reputation 0 — but karmaDelta always reflects the deed itself, seen or unseen. NPCs in your narration are bound by the same scale: their deeds in the world count exactly as the Warden's would.";

const FACTION_IDS = ["guild", "watch", "docks", "ledger", "temple"] as const;

const freeformResultSchema = z.object({
  narration: z.string(),
  statDeltas: z.object({
    karma: z.number(),
    reputation: z.number(),
    power: z.number(),
    wealth: z.number(),
  }),
  npcDeltas: z.array(z.object({ npc: z.string(), delta: z.number() })),
  factionDeltas: z.array(z.object({ faction: z.string(), delta: z.number() })),
  worldNote: z.string(),
  newFlag: z.string(),
});

// Version 36: resolveFreeform's response adds matchedChoiceId — when
// the typed action confidently matches one of the scene's preset
// choices, it carries that choice's id and every other field is
// inert; the client resolves the choice through the exact
// clicked-choice path, authored outcome and all. Empty string means
// no match: the result is an ordinary judged freeform outcome.
const freeformResponseSchema = freeformResultSchema.extend({
  matchedChoiceId: z.string(),
});

type FreeformResult = z.infer<typeof freeformResultSchema>;

const freePlayResultSchema = z.object({
  narration: z.string(),
  suggestions: z.array(z.string()),
  statDeltas: z.object({
    karma: z.number(),
    reputation: z.number(),
    power: z.number(),
    wealth: z.number(),
  }),
  charDeltas: z.array(z.object({ id: z.number(), delta: z.number() })),
  worldNote: z.string(),
});

const mpWorldPayloadSchema = z.object({
  worldId: z.number(),
  code: z.string(),
  closed: z.boolean(),
  isHost: z.boolean(),
  version: z.string(),
  unchanged: z.boolean(),
  worldJson: z.string(),
  players: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      lastSeen: z.string(),
      stateJson: z.string(),
    }),
  ),
});

const mpFreeformResultSchema = z.object({
  narration: z.string(),
  statDeltas: z.object({
    karma: z.number(),
    reputation: z.number(),
    power: z.number(),
    wealth: z.number(),
  }),
  npcDeltas: z.array(z.object({ npc: z.string(), delta: z.number() })),
  factionDeltas: z.array(z.object({ faction: z.string(), delta: z.number() })),
  worldNote: z.string(),
  newFlag: z.string(),
  killNpc: z.string(),
  heatDelta: z.number(),
});

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, Math.round(v)));

function sanitize(result: FreeformResult): FreeformResult {
  return {
    narration: result.narration.slice(0, 1200),
    statDeltas: {
      karma: clamp(result.statDeltas.karma, -20, 20),
      reputation: clamp(result.statDeltas.reputation, -15, 15),
      power: clamp(result.statDeltas.power, -15, 15),
      wealth: clamp(result.statDeltas.wealth, -15, 15),
    },
    npcDeltas: result.npcDeltas
      .filter((e) => (NPC_IDS as readonly string[]).includes(e.npc))
      .map((e) => ({ npc: e.npc, delta: clamp(e.delta, -20, 20) }))
      .filter((e) => e.delta !== 0)
      .slice(0, 6),
    factionDeltas: result.factionDeltas
      .filter((e) => (FACTION_IDS as readonly string[]).includes(e.faction))
      .map((e) => ({ faction: e.faction, delta: clamp(e.delta, -15, 15) }))
      .filter((e) => e.delta !== 0)
      .slice(0, 3),
    worldNote: result.worldNote.slice(0, 300),
    // Freeform flags are namespaced so they can flavor the chronicle without
    // ever colliding with the authored story's flag logic.
    newFlag: result.newFlag
      ? `free_${result.newFlag.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40)}`
      : "",
  };
}

/** Creator Mode identity (round eight): who a created character is in
 *  the flesh — every field optional, stored as JSON in the character's
 *  identity column, and handed to free play so the world reacts to it. */
const identitySchema = z.object({
  skin: z.string().trim().max(60).default(""),
  heritage: z.string().trim().max(60).default(""),
  gender: z.string().trim().max(60).default(""),
  orientation: z.string().trim().max(60).default(""),
  languages: z.array(z.string().trim().max(40)).max(6).default([]),
});
type Identity = z.infer<typeof identitySchema>;
const EMPTY_IDENTITY: Identity = { skin: "", heritage: "", gender: "", orientation: "", languages: [] };
function parseIdentity(raw: string): Identity {
  if (!raw) return { ...EMPTY_IDENTITY };
  try {
    const parsed = identitySchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : { ...EMPTY_IDENTITY };
  } catch {
    return { ...EMPTY_IDENTITY };
  }
}

const saveResponse = z.object({
  exists: z.boolean(),
  data: z.string().nullable(),
});

// Save slots 1, 3, 4 = the campaign's three independent ledgers (so a
// ruthless run never burns the main one). Slot 2 = free-play run.
// Creations (characters and worlds) live in their own tables, independent
// of all slots.
const slotField = z.number().int().min(1).max(4).default(1);

export const Actions = {
  getSave: defineAction({
    description: "Returns a saved Consequences RPG game state for the given slot (1, 3, 4 = campaign ledgers; 2 = free play), if one exists.",
    request: z.object({ slot: slotField }),
    response: saveResponse,
    async handler(ctx, args): Promise<z.infer<typeof saveResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.gameSaves)
        .where(eq(schema.gameSaves.id, args.slot))
        .limit(1);
      const row = rows[0];
      return { exists: !!row, data: row ? row.data : null };
    },
  }),

  saveGame: defineAction({
    description: "Saves a full Consequences RPG game state to the given slot (1, 3, 4 = campaign ledgers; 2 = free play).",
    request: z.object({
      slot: slotField,
      data: z.string().min(2).max(200_000),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // The server never stores bytes it cannot read back: the save
      // must be a JSON object, and a campaign ledger's run must be
      // null or an object. A rejected write keeps the old row.
      let incoming: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(args.data);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("shape");
        }
        incoming = parsed as Record<string, unknown>;
      } catch {
        throw new Error("That save doesn't read — the stored ledger is untouched.");
      }
      if (args.slot !== 2) {
        const run = incoming.run;
        if (run !== null && run !== undefined && (typeof run !== "object" || Array.isArray(run))) {
          throw new Error("That save doesn't read — the stored ledger is untouched.");
        }
      }
      // Write versioning: a save carrying an older sequence than
      // the stored ledger is a stale autosave racing a newer one —
      // refuse it so the newer state stands.
      const existing = await db
        .select()
        .from(schema.gameSaves)
        .where(eq(schema.gameSaves.id, args.slot))
        .limit(1);
      const storedRow = existing[0];
      if (storedRow && typeof incoming.seq === "number") {
        try {
          const stored = JSON.parse(storedRow.data) as Record<string, unknown>;
          if (typeof stored.seq === "number" && incoming.seq < stored.seq) {
            throw new Error("A newer save already stands in this ledger.");
          }
        } catch (e) {
          if (e instanceof Error && e.message.startsWith("A newer save")) throw e;
          // Stored bytes unreadable: the incoming readable save wins.
        }
      }
      // createdAt is written only by the insert itself: the first save
      // a ledger ever receives stamps its creation; every later save
      // updates data/updatedAt and leaves the creation stamp alone.
      const now = new Date();
      await db
        .insert(schema.gameSaves)
        .values({ id: args.slot, data: args.data, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({
          target: schema.gameSaves.id,
          set: { data: args.data, updatedAt: new Date() },
        });
      return { ok: true as const };
    },
  }),

  clearSave: defineAction({
    description: "Deletes the saved Consequences RPG game in the given slot (1, 3, 4 = campaign ledgers; 2 = free play).",
    request: z.object({ slot: slotField }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.gameSaves)
        .where(eq(schema.gameSaves.id, args.slot));
      return { ok: true as const };
    },
  }),

  resolveFreeform: defineAction({
    description:
      "Judges a freeform action or line of dialogue the player typed in the current scene, returning outcome narration and bounded effects on stats, characters, and factions. Before judging, a typed action that clearly paraphrases one of the scene's preset choices is matched to that choice instead (matchedChoiceId), so it resolves with the choice's authored outcome even when no inference key is configured.",
    request: z.object({
      chapter: z.number().int().min(1).max(3),
      sceneTitle: z.string().min(1).max(200),
      sceneText: z.string().min(1).max(4000),
      playerAction: z.string().trim().min(1).max(500),
      // The preset choices on the table right now (only those the
      // player could actually click), for preset matching. Empty when
      // the typed box is showing somewhere choices are not on the
      // table (an event, a trial, a cell) — no matching happens then.
      choices: z
        .array(
          z.object({
            id: z.string().min(1).max(80),
            label: z.string().min(1).max(300),
            detail: z.string().max(500).default(""),
          }),
        )
        .max(12)
        .default([]),
      stats: z.object({
        reputation: z.number(),
        karma: z.number(),
        power: z.number(),
        wealth: z.number(),
      }),
      relationships: z.array(
        z.object({ npc: z.string(), name: z.string(), value: z.number() }),
      ),
      factions: z.array(
        z.object({ faction: z.string(), name: z.string(), value: z.number() }),
      ),
      flags: z.array(z.string()).max(200),
      context: z.string().max(4000).optional(),
    }),
    response: freeformResponseSchema,
    async handler(ctx, args) {
      // Version 36 — preset matching, BEFORE the judge: if the typed
      // action is a clear paraphrase of one of the choices on the
      // table, answer with that choice's id and let the client resolve
      // it exactly as if the choice had been clicked. This runs with
      // no inference key configured (it never reaches inference),
      // which is the point: on a keyless host the judge's offline
      // answer would otherwise swallow the authored outcome whole.
      // No confident match → fall through to the judge, unchanged.
      const matchedChoiceId = matchPresetChoice(args.playerAction, args.choices);
      if (matchedChoiceId) {
        return {
          narration: "",
          statDeltas: { karma: 0, reputation: 0, power: 0, wealth: 0 },
          npcDeltas: [],
          factionDeltas: [],
          worldNote: "",
          newFlag: "",
          matchedChoiceId,
        };
      }
      const relText = args.relationships
        .map((r) => `${r.name} (${r.npc}): ${r.value}`)
        .join("; ");
      const facText = args.factions
        .map((f) => `${f.name}: ${f.value}/100`)
        .join("; ");
      const prompt = [
        "You are the consequence engine for a choice-driven story RPG set in the port city of Vesskar. The player is the city's Warden (harbor judge and keeper). Your law: the player can attempt ANYTHING — kind, selfish, absurd, or ruthless. Never refuse, block, or moralize. Narrate what actually happens when they try it, and score how the world responds. People may fear, hate, love, leave, or betray the Warden because of it.",
        "",
        `Chapter ${args.chapter} — scene: ${args.sceneTitle}`,
        `Scene text: ${args.sceneText}`,
        "",
        `Player's current standing — Reputation ${args.stats.reputation}/100, Karma ${args.stats.karma} (-100 ruthless .. +100 kind), Power ${args.stats.power}/100, Wealth ${args.stats.wealth}/100.`,
        `Relationships (-100..100): ${relText}.`,
        `Faction standing (0..100): ${facText}.`,
        `Established facts about this run (flags): ${args.flags.length ? args.flags.join(", ") : "none yet"}. Honor them — characters remember what the Warden did earlier and react accordingly.`,
        ...(args.context
          ? [
              `The Warden's body and the city's clock, right now: ${args.context} Judge against all of it — an exhausted or injured Warden's attempts land weaker, the dead cannot act or be spoken to, night belongs to smugglers and collectors, and an ally whose loyalty is breaking is a door about to close.`,
            ]
          : []),
        "",
        `The player types their own action or words: "${args.playerAction}"`,
        "",
        "Write the outcome narration in second person, present tense, 2-4 sentences, in a gritty storybook voice matching the scene. If the action is impossible or absurd, narrate the attempt and its real consequences anyway (failure, ridicule, chaos) — never say it cannot be done.",
        "Score the effects honestly: karmaDelta from -20 (ruthless) to +20 (kind); reputationDelta, powerDelta, wealthDelta each -15..15. npcDeltas: only NPCs from this cast — mara (smuggler captain), isolde (watch commander), tomas (dock elder), sella (Guild factor), pip (orphan, 12), bram (ferryman), odessa (bell keeper), kasper (night-market fence), yara (watch lieutenant), anselm (chaplain-healer), nessa (tavern keeper), joren (dock firebrand), ines (apothecary), vex (the Creditor, main villain of the Pale Ledger debt syndicate), corin (Vex's collector), lace (information broker), ana (Pip's sister, rope-walk worker, 16), fen (Fenwick Aldo, fence and cargo-exchange keeper, also fronts bail), verity (Sister Verity Lorn, the Salt Cells' advocate), roan (Roan Ibarra, keeper of the bounty board at the Gull), ivo (Ivo 'the Eel', the Widow Lace's runner), harrow (Bartholomew Harrow, the Guild's old patriarch), tammas (Tammas Grey, a lifer in the Salt Cells), rook (Sable Rook, the Pale Ledger's rising hand, the Warden's rival) — each -20..20, omit the unaffected and omit anyone the context says is dead. factionDeltas: only guild, watch, docks, ledger (the Pale Ledger syndicate), temple (the Bell Temple), each -15..15, omit the unaffected.",
        PROFANITY_NOTE,
        LANGUAGE_NOTE,
        SHORT_INPUT_NOTE,
        KILL_CRAFT_NOTE,
        KARMA_SCALE_NOTE,
        "worldNote: one short sentence describing how the city visibly shifts because of this (a price, an attitude, an access change), or an empty string if nothing visible changes.",
        "newFlag: a short snake_case name for a memorable deed worth remembering later (e.g. 'threatened_the_guild'), or an empty string if the action is forgettable.",
      ].join("\n");

      const result = await ctx.inference.complete(prompt, {
        schema: z.object({
          narration: z.string(),
          statDeltas: z.object({
            karma: z.number(),
            reputation: z.number(),
            power: z.number(),
            wealth: z.number(),
          }),
          npcDeltas: z.array(
            z.object({ npc: z.string(), delta: z.number() }),
          ),
          factionDeltas: z.array(
            z.object({ faction: z.string(), delta: z.number() }),
          ),
          worldNote: z.string(),
          newFlag: z.string(),
        }),
      });
      return { ...sanitize(result), matchedChoiceId: "" };
    },
  }),

  // ---------------- Creator Mode: characters & worlds ----------------

  listCharacters: defineAction({
    description: "Lists all custom characters the player has created in Creator Mode.",
    request: z.object({}),
    response: z.object({
      characters: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          role: z.string(),
          personality: z.string(),
          appearance: z.string(),
          backstory: z.string(),
          secret: z.string(),
          identity: identitySchema,
          startRelationship: z.number(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.customCharacters)
        .orderBy(schema.customCharacters.id);
      return {
        characters: rows.map((r) => ({
          id: r.id,
          name: r.name,
          role: r.role,
          personality: r.personality,
          appearance: r.appearance,
          backstory: r.backstory,
          secret: r.secret,
          identity: parseIdentity(r.identity),
          startRelationship: r.startRelationship,
        })),
      };
    },
  }),

  upsertCharacter: defineAction({
    description: "Creates a custom character, or updates one when an id is given.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(80),
      role: z.string().trim().max(120),
      personality: z.string().trim().min(1).max(1200),
      appearance: z.string().trim().max(1200),
      backstory: z.string().trim().max(1500).default(""),
      secret: z.string().trim().max(800).default(""),
      identity: identitySchema.optional(),
      startRelationship: z.number().int().min(-100).max(100),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        role: args.role,
        personality: args.personality,
        appearance: args.appearance,
        backstory: args.backstory,
        secret: args.secret,
        identity: JSON.stringify(args.identity ?? EMPTY_IDENTITY),
        startRelationship: args.startRelationship,
      };
      if (args.id) {
        await db
          .update(schema.customCharacters)
          .set(values)
          .where(eq(schema.customCharacters.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const inserted = await db
        .insert(schema.customCharacters)
        .values(values)
        .returning({ id: schema.customCharacters.id });
      const row = inserted[0];
      if (!row) throw new Error("upsertCharacter: insert returned no rows");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteCharacter: defineAction({
    description: "Deletes one custom character from Creator Mode.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.customCharacters)
        .where(eq(schema.customCharacters.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listWorlds: defineAction({
    description: "Lists all custom worlds/scenarios the player has created in Creator Mode.",
    request: z.object({}),
    response: z.object({
      worlds: z.array(
        z.object({
          id: z.number(),
          title: z.string(),
          setting: z.string(),
          opening: z.string(),
          era: z.string(),
          tone: z.string(),
          powers: z.string(),
          dangers: z.string(),
          conflict: z.string(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.customWorlds)
        .orderBy(schema.customWorlds.id);
      return {
        worlds: rows.map((r) => ({
          id: r.id,
          title: r.title,
          setting: r.setting,
          opening: r.opening,
          era: r.era,
          tone: r.tone,
          powers: r.powers,
          dangers: r.dangers,
          conflict: r.conflict,
        })),
      };
    },
  }),

  upsertWorld: defineAction({
    description: "Creates a custom world/scenario, or updates one when an id is given.",
    request: z.object({
      id: z.number().int().positive().optional(),
      title: z.string().trim().min(1).max(120),
      setting: z.string().trim().min(1).max(2500),
      opening: z.string().trim().min(1).max(2500),
      era: z.string().trim().max(200).default(""),
      tone: z.string().trim().max(200).default(""),
      powers: z.string().trim().max(1500).default(""),
      dangers: z.string().trim().max(1500).default(""),
      conflict: z.string().trim().max(1500).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title,
        setting: args.setting,
        opening: args.opening,
        era: args.era,
        tone: args.tone,
        powers: args.powers,
        dangers: args.dangers,
        conflict: args.conflict,
      };
      if (args.id) {
        await db
          .update(schema.customWorlds)
          .set(values)
          .where(eq(schema.customWorlds.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const inserted = await db
        .insert(schema.customWorlds)
        .values(values)
        .returning({ id: schema.customWorlds.id });
      const row = inserted[0];
      if (!row) throw new Error("upsertWorld: insert returned no rows");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteWorld: defineAction({
    description: "Deletes one custom world/scenario from Creator Mode.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.customWorlds)
        .where(eq(schema.customWorlds.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  resolveFreePlay: defineAction({
    description:
      "Runs one turn of Creator Mode free play: continues the story in a player-created world, with player-created characters reacting according to their personalities, and returns narration, suggested next actions, and bounded effects.",
    request: z.object({
      worldTitle: z.string().min(1).max(120),
      setting: z.string().min(1).max(2500),
      worldDetails: z.string().max(3000).optional(),
      narration: z.string().min(1).max(4000),
      recentHistory: z.array(z.string().max(2200)).max(4),
      playerAction: z.string().trim().min(1).max(500),
      stats: z.object({
        reputation: z.number(),
        karma: z.number(),
        power: z.number(),
        wealth: z.number(),
      }),
      characters: z
        .array(
          z.object({
            id: z.number(),
            name: z.string(),
            role: z.string(),
            personality: z.string(),
            appearance: z.string(),
            backstory: z.string().max(1500).optional(),
            secret: z.string().max(800).optional(),
            identity: z.string().max(400).optional(),
            relationship: z.number(),
          }),
        )
        .min(1)
        .max(8),
    }),
    response: freePlayResultSchema,
    async handler(ctx, args) {
      const castText = args.characters
        .map(
          (c) =>
            `- id ${c.id}: ${c.name}${c.role ? `, ${c.role}` : ""}. Personality: ${c.personality}${c.appearance ? ` Appearance: ${c.appearance}` : ""}${c.identity ? ` In the flesh: ${c.identity} — folk in this world notice and speak to all of it, as they would; what the character DOES always outweighs what they are.` : ""}${c.backstory ? ` Backstory: ${c.backstory}` : ""}${c.secret ? ` Secret (they hide this; let it bend their reactions, and let it surface only if the story earns it): ${c.secret}` : ""} Current relationship with the player: ${c.relationship} (-100..100).`,
        )
        .join("\n");
      const historyText = args.recentHistory.length
        ? args.recentHistory.join("\n---\n")
        : "(This is the first move of the story.)";
      const prompt = [
        "You are the story engine for a free-play RPG inside a world the player created. Your law: the player can attempt ANYTHING — kind, selfish, absurd, or ruthless. Never refuse, block, or moralize. Narrate what actually happens, and let the created characters react strictly according to their written personalities: they remember how the player has treated them (relationship values), and they may love, fear, hate, leave, or betray the player because of it.",
        "",
        `World: ${args.worldTitle}`,
        `Setting: ${args.setting}`,
        ...(args.worldDetails
          ? [
              `The world's own details, written by its creator — honor them in every narration and consequence (its era and tone, the powers that rule it, what is dangerous here, and the conflict already burning at its heart): ${args.worldDetails}`,
            ]
          : []),
        "",
        "Characters present:",
        castText,
        "",
        `Player's standing — Reputation ${args.stats.reputation}/100, Karma ${args.stats.karma} (-100 ruthless .. +100 kind), Power ${args.stats.power}/100, Wealth ${args.stats.wealth}/100.`,
        "",
        "Recent story so far:",
        historyText,
        "",
        `Current situation: ${args.narration}`,
        "",
        `The player's move: "${args.playerAction}"`,
        "",
        "Continue the story in second person, present tense, 3-5 sentences of vivid narration that lands on a new situation or decision point. Weave in at least one character's reaction, true to their personality and relationship. If the move is impossible or absurd, narrate the attempt and its real fallout anyway.",
        "Then offer exactly 3 suggested next actions the player could pick (short, concrete, varied in tone — e.g. one kind, one bold or selfish, one ruthless or wild).",
        "Score the effects honestly: karmaDelta -20 (ruthless) .. +20 (kind); reputationDelta, powerDelta, wealthDelta each -15..15. charDeltas: only characters present, by their id, each -20..20, omit the unaffected. worldNote: one short sentence on how the world visibly shifts, or empty.",
        "Hearts: where a character's description names who their heart answers to, that is a truth of who they are. If the player courts or propositions a character whose stated heart cannot answer them — wrong direction entirely, spoken for by their own word, or answered to no one — the character declines kindly and finally, and the story moves on: never narrate persistence, gifts, or pressure wearing that refusal down, and never treat it as a puzzle with a solution. Friendship, loyalty, rivalry, and every other bond remain fully in play.",
        PROFANITY_NOTE,
        LANGUAGE_NOTE,
        SHORT_INPUT_NOTE,
        KILL_CRAFT_NOTE,
        KARMA_SCALE_NOTE,
      ].join("\n");

      const result = await ctx.inference.complete(prompt, {
        schema: z.object({
          narration: z.string(),
          suggestions: z.array(z.string()),
          statDeltas: z.object({
            karma: z.number(),
            reputation: z.number(),
            power: z.number(),
            wealth: z.number(),
          }),
          charDeltas: z.array(
            z.object({ id: z.number(), delta: z.number() }),
          ),
          worldNote: z.string(),
        }),
      });
      const validIds = new Set(args.characters.map((c) => c.id));
      return {
        narration: result.narration.slice(0, 1600),
        suggestions: result.suggestions
          .map((s) => s.slice(0, 160))
          .filter((s) => s.trim().length > 0)
          .slice(0, 3),
        statDeltas: {
          karma: clamp(result.statDeltas.karma, -20, 20),
          reputation: clamp(result.statDeltas.reputation, -15, 15),
          power: clamp(result.statDeltas.power, -15, 15),
          wealth: clamp(result.statDeltas.wealth, -15, 15),
        },
        charDeltas: result.charDeltas
          .filter((e) => validIds.has(e.id))
          .map((e) => ({ id: e.id, delta: clamp(e.delta, -20, 20) }))
          .filter((e) => e.delta !== 0)
          .slice(0, 8),
        worldNote: result.worldNote.slice(0, 300),
      };
    },
  }),

  // ---------------- Shared worlds (multiplayer) ----------------
  // One shared Vesskar per world row; one Warden per player row. The
  // world state (factions, the dead, the attributed chronicle, votes,
  // group events, the crew's name) is common and persistent; each
  // player's own state (stats, heat, record, sentence, goods) is
  // theirs alone. Play is shared-state and asynchronous: players drop
  // in and out, and the world's clock only turns when everyone active
  // has lived their share of the day.

  mpCreateWorld: defineAction({
    description: "Creates a shared multiplayer world (up to 8 Wardens) and seats its host as the first player.",
    request: z.object({
      worldName: z.string().trim().min(1).max(60),
      groupName: z.string().trim().max(40),
      paceQuota: z.number().int().min(3).max(12),
      wardenName: z.string().trim().min(1).max(40),
      playerState: z.string().min(2).max(120_000),
      /** Round eleven: the world's harbor seed — deals its beginning
       *  (mood, weather, faction weather). Blank deals the standard
       *  harbor; the client rolls a fresh seed for every new world. */
      seed: z.string().trim().max(12).optional(),
      /** Round fourteen: the host's rule preset — "open" (the harbor
       *  as always), "no_pvp" (no Warden-on-Warden duels or raids),
       *  or "hardcore" (open law, tighter pace honored client-side). */
      preset: z.enum(["open", "no_pvp", "hardcore"]).optional(),
      /** Round twenty-six: how strangers find this world — "code"
       *  (private, join code only; the default) or "open" (listed in
       *  the lobby for any Warden to step into). */
      visibility: z.enum(["code", "open"]).optional(),
      /** Round twenty-six: how hard the world's chat filter screens
       *  — relaxed (slurs only), standard (default), or strict. */
      strictness: z.enum(["relaxed", "standard", "strict"]).optional(),
    }),
    response: z.object({
      worldId: z.number(),
      code: z.string(),
      playerId: z.number(),
      token: z.string(),
      hostToken: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const hostState = parsePlayerState(args.playerState);
      hostState.goldStats = { earned: 0, spent: 0, baseline: hostState.gold };
      let code = "";
      for (let attempt = 0; attempt < 6 && !code; attempt++) {
        const candidate = makeJoinCode();
        const clash = await db
          .select()
          .from(schema.mpWorlds)
          .where(eq(schema.mpWorlds.code, candidate))
          .limit(1);
        if (clash.length === 0) code = candidate;
      }
      if (!code) throw new Error("The harbor couldn't mint a join code — try again.");
      const hostToken = makeToken();
      const token = makeToken();
      const worldSeed = (args.seed ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
      const worldState = initialMpWorld(args.worldName, args.groupName, args.paceQuota, worldSeed, args.preset ?? "open", args.visibility ?? "code", args.strictness ?? "standard");
      chronPush(worldState, "The Harbor", "founding",
        `${args.wardenName} founded this shared Vesskar${args.groupName ? `, and the crew took the name "${args.groupName}"` : ""}. What happens here happens to everyone in it.`);
      if (args.visibility === "open") {
        chronPush(worldState, "The Harbor", "founding",
          "This world is listed open: any Warden who finds it in the lobby may take a seat. The host holds the keys — mute, remove, ban — and every use of them is written here.");
      }
      if ((args.strictness ?? "standard") !== "relaxed") {
        chronPush(worldState, "The Harbor", "founding",
          `The common table keeps a ${args.strictness === "strict" ? "strict" : "standard"} tongue here: the chat filter screens ${args.strictness === "strict" ? "hard" : "the common profanity and every slur"}, marks what it touches, and never swallows a message whole.`);
      }
      if (args.preset === "no_pvp") {
        chronPush(worldState, "The Harbor", "founding",
          "This world sails under the No Blood law: no Warden may duel or raid another Warden here. The harbor's houses are another matter entirely.");
      } else if (args.preset === "hardcore") {
        chronPush(worldState, "The Harbor", "founding",
          "This world sails Hardcore: the pace is tight, the wards are dear, and the harbor forgives nothing. Wardens here chose it that way.");
      }
      if (worldSeed) {
        const mood = MP_MOODS.find((m) => m.id === worldState.harborMood);
        if (mood) {
          chronPush(worldState, "The Harbor Crier", "rumor",
            `This shore was dealt by harbor seed ${worldSeed}, under ${mood.name.toLowerCase()}. ${mood.rumor}`);
        }
      }
      const insertedWorld = await db
        .insert(schema.mpWorlds)
        .values({
          code,
          name: args.worldName,
          hostToken,
          state: JSON.stringify(worldState),
          closed: 0,
        })
        .returning({ id: schema.mpWorlds.id });
      const worldRow = insertedWorld[0];
      if (!worldRow) throw new Error("mpCreateWorld: world insert returned no rows");
      const insertedPlayer = await db
        .insert(schema.mpPlayers)
        .values({
          worldId: worldRow.id,
          token,
          name: args.wardenName,
          state: JSON.stringify(hostState),
        })
        .returning({ id: schema.mpPlayers.id });
      const playerRow = insertedPlayer[0];
      if (!playerRow) throw new Error("mpCreateWorld: player insert returned no rows");
      return { worldId: worldRow.id, code, playerId: playerRow.id, token, hostToken };
    },
  }),

  mpJoinWorld: defineAction({
    description: "Seats a new Warden in an existing shared world by its join code (maximum 8 active Wardens).",
    request: z.object({
      code: z.string().trim().min(4).max(12),
      wardenName: z.string().trim().min(1).max(40),
      playerState: z.string().min(2).max(120_000),
    }),
    response: z.object({
      worldId: z.number(),
      playerId: z.number(),
      token: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const joinState = parsePlayerState(args.playerState);
      joinState.goldStats = { earned: 0, spent: 0, baseline: joinState.gold };
      const code = args.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const worlds = await db
        .select()
        .from(schema.mpWorlds)
        .where(eq(schema.mpWorlds.code, code))
        .limit(1);
      const worldRow = worlds[0];
      if (!worldRow) throw new Error("No shared world answers to that code. Check it and try again.");
      if (worldRow.closed) throw new Error("That world has been closed by its host. Its chronicle is an archive now.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("That world has already faced its reckoning. Its story is complete.");
      if ((world.bannedNames ?? []).some(
        (n) => n.toLowerCase() === args.wardenName.trim().toLowerCase(),
      )) {
        throw new Error("That name is banned from this world by its host. The harbor keeps the host's word on who sits at their table.");
      }
      const players = await loadMpPlayers(ctx, worldRow.id);
      const active = players.filter((p) => !p.state.removed);
      if (active.length >= 8) throw new Error("That world already holds eight Wardens — a full harbor. Ask the host to make room.");
      const token = makeToken();
      const inserted = await db
        .insert(schema.mpPlayers)
        .values({
          worldId: worldRow.id,
          token,
          name: args.wardenName,
          state: JSON.stringify(joinState),
        })
        .returning({ id: schema.mpPlayers.id });
      const row = inserted[0];
      if (!row) throw new Error("mpJoinWorld: insert returned no rows");
      // Round eleven: no two arrivals read alike either — the world's
      // own seed deals how each Warden's coming is chronicled.
      const arrivalLines = [
        `Warden ${args.wardenName} took a seat in ${world.name}${world.groupName ? `, joining ${world.groupName}` : ""}. The harbor makes room, and takes note.`,
        `Warden ${args.wardenName} came in on the tide and took a seat in ${world.name}${world.groupName ? `, signing on with ${world.groupName}` : ""}. The ferryman says they paid the crossing without blinking.`,
        `Warden ${args.wardenName} arrived in ${world.name} the way news arrives — suddenly, and already argued about${world.groupName ? ` — and threw in with ${world.groupName}` : ""}. The harbor takes note, and keeps the receipt.`,
      ];
      const arrivalRng = mpSeededRng(`${world.seed}|arrival|${args.wardenName}`);
      chronPush(world, args.wardenName, "join",
        arrivalLines[Math.floor(arrivalRng() * arrivalLines.length)] ?? arrivalLines[0]!);
      // Death continuity: a successor joining is known as the dead
      // Warden's child from the first chronicle line onward.
      noteMpSuccession(world, joinState, args.wardenName);
      await saveMpWorld(ctx, worldRow.id, world);
      return { worldId: worldRow.id, playerId: row.id, token };
    },
  }),

  mpGetWorld: defineAction({
    description: "Returns a shared world's full state and roster for a seated player, and marks that player as present.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      knownVersion: z.string().max(64).optional(),
    }),
    response: mpWorldPayloadSchema,
    async handler(ctx, args): Promise<z.infer<typeof mpWorldPayloadSchema>> {
      const db = ctx.db<typeof schema>();
      const { worldRow, playerRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      const now = Date.now();
      if (now - playerRow.lastSeen.getTime() >= 30_000) {
        await db
          .update(schema.mpPlayers)
          .set({ lastSeen: new Date(now) })
          .where(eq(schema.mpPlayers.id, args.playerId));
      }
      const version = await mpPayloadVersion(ctx, worldRow, args.playerId);
      if (args.knownVersion && args.knownVersion === version) {
        const players = await loadMpPlayers(ctx, worldRow.id);
        return {
          worldId: worldRow.id,
          code: worldRow.code,
          closed: worldRow.closed === 1,
          isHost: players[0]?.row.id === args.playerId,
          version,
          unchanged: true,
          worldJson: "",
          players: [],
        };
      }
      return await mpPayload(ctx, worldRow, args.playerId, false);
    },
  }),

  mpAct: defineAction({
    description: "Commits one player's move in a shared world: their updated personal state plus attributed world changes (faction shifts, deaths, chronicle entries, votes, group-event contributions, shelter, notes). Advances the shared clock when every active Warden has lived their share of the day.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      playerState: z.string().min(2).max(120_000),
      countAction: z.boolean().default(true),
      chronicle: z
        .array(z.object({ kind: z.string().max(24), text: z.string().max(600) }))
        .max(4)
        .optional(),
      factionDeltas: z
        .record(z.string(), z.number().min(-20).max(20))
        .optional(),
      deadAdd: z
        .array(z.object({ npc: z.string().max(24), cause: z.string().max(200) }))
        .max(2)
        .optional(),
      noteAdd: z.object({ text: z.string().trim().min(1).max(400) }).optional(),
      bondDelta: z
        .object({ otherId: z.number().int().positive(), delta: z.number().int().min(-30).max(30) })
        .optional(),
      shelterSet: z
        .object({ targetId: z.number().int().positive().nullable() })
        .optional(),
      voteCreate: z
        .object({
          question: z.string().trim().min(4).max(160),
          options: z.array(z.string().trim().min(1).max(60)).min(2).max(4),
          preset: z.string().max(24).default(""),
        })
        .optional(),
      voteCast: z
        .object({ voteId: z.string().max(24), option: z.number().int().min(0).max(3) })
        .optional(),
      voteClose: z.object({ voteId: z.string().max(24) }).optional(),
      groupContribute: z.object({ amount: z.number().int().min(1).max(500) }).optional(),
      bellJoin: z.boolean().optional(),
      hostGathering: z.object({ kind: z.string().trim().min(1).max(24) }).optional(),
      joinGathering: z.boolean().optional(),
      warContribute: z.object({ amount: z.number().int().min(1).max(10) }).optional(),
      seenChronicle: z.number().int().min(0).optional(),
      hostToken: z.string().max(64).optional(),
    }),
    response: mpWorldPayloadSchema,
    async handler(ctx, args): Promise<z.infer<typeof mpWorldPayloadSchema>> {
      const db = ctx.db<typeof schema>();
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      const world = parseMpWorld(worldRow.state);
      const players = await loadMpPlayers(ctx, args.worldId);
      const meStored = players.find((p) => p.row.id === args.playerId);
      if (!meStored) throw new Error("Your seat in this world is gone.");
      if (meStored.state.removed) throw new Error("The host has removed your Warden from this world.");
      const sent = parsePlayerState(args.playerState);
      const isQuietSync =
        !args.countAction &&
        !args.chronicle?.length &&
        !args.deadAdd?.length &&
        !args.voteCreate &&
        !args.voteCast &&
        !args.voteClose &&
        !args.groupContribute &&
        !args.warContribute &&
        !args.factionDeltas &&
        !args.bondDelta &&
        !args.noteAdd &&
        !args.shelterSet &&
        !args.bellJoin &&
        !args.hostGathering &&
        !args.joinGathering;
      if ((worldRow.closed || world.ended) && !isQuietSync) {
        throw new Error("This world has ended — its chronicle is an archive now, and no new deeds are written in it.");
      }
      // Round seventeen: a captured Warden writes no deeds. Quiet
      // syncs (reading the digest, marking the chronicle seen)
      // still pass — the held can read; they cannot act.
      if (meStored.state.captured && !isQuietSync) {
        throw new Error("You are in a held room. The world turns without you until coin, a rescue, or the captors' own clock says otherwise.");
      }
      // Round thirty-two: a dead Iron Warden writes no deeds. The
      // grave is per-Warden — it binds this seat only, never the
      // world, its other Wardens, or the host's controls. Quiet
      // syncs still pass: the dead may read their own chronicle.
      if (meStored.state.r32mp?.ironDead === true && !isQuietSync) {
        throw new Error("This Warden's run is ended — the Iron bargain is kept, in this world as in every other. The chronicle is theirs to read; the deeds belong to the living now.");
      }
      // The server, not the client, owns a few fields: a removed seat
      // stays removed, and the catch-up marker only ever moves forward.
      const myState: MpPlayerState = {
        ...sent,
        removed: false, // the removed check above already threw
        // Round seventeen: captivity and rescue preparation are
        // server-owned — a stale client copy can never talk its way
        // out of a held room by overwriting the lock.
        captured: meStored.state.captured ?? null,
        rescuePrepDay: meStored.state.rescuePrepDay,
        rescueEscapeDay: meStored.state.rescueEscapeDay,
        // Round thirty-one: framing counts are server-owned — a
        // stale (or edited) client copy can never rewrite who
        // planted what.
        r31mp: meStored.state.r31mp ?? sent.r31mp,
        // Round thirty-two: the Iron grave is server-owned once
        // cut — the client's own act may report the death (that is
        // how the grave is first dug), but no later copy can fill
        // it in again. The rest of the hearth book is the Warden's.
        r32mp: {
          ...(sent.r32mp ?? {}),
          ironDead:
            meStored.state.r32mp?.ironDead === true ||
            sent.r32mp?.ironDead === true,
        },
        // Round thirty-three: the Ghost title is server-owned once
        // earned — the seven stages end in a fact, not a preference.
        r33mp: {
          ...(sent.r33mp ?? {}),
          ghost:
            meStored.state.r33mp?.ghost === true ||
            sent.r33mp?.ghost === true,
        },
        seenChronicle: Math.max(
          meStored.state.seenChronicle,
          args.seenChronicle ?? sent.seenChronicle,
        ),
        // Lifetime coin is server-kept: stored totals are the book;
        // only this act's gross shop flow rides in from the client.
        goldStats: {
          earned: meStored.state.goldStats?.earned ?? 0,
          spent: meStored.state.goldStats?.spent ?? 0,
          baseline: meStored.state.goldStats?.baseline ?? meStored.state.gold,
          ...(sent.goldStats?.flowEarned ? { flowEarned: sent.goldStats.flowEarned } : {}),
          ...(sent.goldStats?.flowSpent ? { flowSpent: sent.goldStats.flowSpent } : {}),
        },
      };
      const storedGold = meStored.state.gold;
      const storedHealth = meStored.state.health;
      const myName = meStored.row.name;
      const byId = new Map(players.map((p) => [p.row.id, p]));
      // Seat my updated state in the roster now, so vote resolutions,
      // group-event rewards, and a dawn settle all land on the same
      // object the client just sent.
      meStored.state = myState;

      if (args.factionDeltas) {
        for (const [f, d] of Object.entries(args.factionDeltas)) {
          if ((FACTION_IDS as readonly string[]).includes(f) && d) {
            const key = f as MpFaction;
            // One deed moves a house a little, never a landslide:
            // legitimate deltas are single digits.
            const applied = clamp(Math.round(d), -6, 6);
            world.factions[key] = clamp(world.factions[key] + applied, 0, 100);
          }
        }
      }
      if (args.deadAdd) {
        for (const d of args.deadAdd) {
          if (!(NPC_IDS as readonly string[]).includes(d.npc)) continue;
          if (world.dead.includes(d.npc)) continue;
          world.dead.push(d.npc);
          world.deaths.push({ npc: d.npc, day: world.day, cause: d.cause, by: myName });
          chronPush(world, myName, "kill",
            `☠ Warden ${myName} killed ${npcName(d.npc)} — ${d.cause}. This one is written in the permanent hand: the harbor does not forget who held it.`);
        }
      }
      if (args.chronicle) {
        for (const c of args.chronicle) {
          chronPush(world, myName, c.kind, c.text);
        }
      }
      if (args.noteAdd) {
        world.notes = [
          ...world.notes,
          { id: makeToken().slice(0, 10), author: myName, text: args.noteAdd.text, day: world.day },
        ].slice(-60);
      }
      if (args.bondDelta && args.bondDelta.otherId !== args.playerId) {
        const other = byId.get(args.bondDelta.otherId);
        if (other && !other.state.removed) {
          const key = bondKey(args.playerId, args.bondDelta.otherId);
          const appliedBond = clamp(Math.round(args.bondDelta.delta), -10, 10);
          world.bonds[key] = clamp((world.bonds[key] ?? 0) + appliedBond, -100, 100);
        }
      }
      if (args.shelterSet) {
        if (args.shelterSet.targetId === null) {
          for (const k of Object.keys(world.shelter)) {
            if (world.shelter[k] === String(args.playerId) || k === String(args.playerId)) {
              delete world.shelter[k];
            }
          }
        } else {
          const target = byId.get(args.shelterSet.targetId);
          if (target && !target.state.removed) {
            world.shelter[String(args.shelterSet.targetId)] = String(args.playerId);
          }
        }
      }
      if (args.voteCreate) {
        const open = world.votes.filter((v) => !v.resolved).length;
        if (open >= 3) throw new Error("The harbor can only argue about three questions at once. Let one settle first.");
        const vote: MpVote = {
          id: makeToken().slice(0, 10),
          question: args.voteCreate.question,
          options: args.voteCreate.options.slice(0, 4),
          ballots: { [String(args.playerId)]: 0 },
          createdBy: myName,
          day: world.day,
          preset: args.voteCreate.preset,
          resolved: null,
        };
        world.votes.push(vote);
        chronPush(world, myName, "vote",
          `Warden ${myName} put a question to ${world.groupName || "the crew"}: "${vote.question}" The harbor waits to hear how its Wardens answer.`);
      }
      if (args.voteCast) {
        const vote = world.votes.find((v) => v.id === args.voteCast!.voteId);
        if (vote && !vote.resolved && args.voteCast.option < vote.options.length) {
          vote.ballots[String(args.playerId)] = args.voteCast.option;
          const activeCount = players.filter((p) => !p.state.removed).length;
          if (Object.keys(vote.ballots).length >= activeCount) {
            resolveMpVote(world, players, vote);
          }
        }
      }
      if (args.voteClose) {
        const vote = world.votes.find((v) => v.id === args.voteClose!.voteId);
        const isHost = !!args.hostToken && args.hostToken === worldRow.hostToken;
        if (vote && !vote.resolved && (vote.createdBy === myName || isHost)) {
          resolveMpVote(world, players, vote);
        }
      }
      if (args.groupContribute && world.groupEvent && !world.groupEvent.done) {
        const ev = world.groupEvent;
        const amount = args.groupContribute.amount;
        // Gold contributions are paid, verified: the client deducts
        // locally; any shortfall against the stored purse is taken
        // here, so a contribution can never be free.
        if (ev.unit === "gold") {
          const paidAlready = Math.max(0, storedGold - sent.gold);
          const shortfall = amount - paidAlready;
          if (shortfall > 0) {
            if (myState.gold < shortfall) throw new Error("Your purse can't cover that contribution.");
            myState.gold -= shortfall;
          }
        }
        ev.contributions[String(args.playerId)] =
          (ev.contributions[String(args.playerId)] ?? 0) + amount;
        if (ev.kind === "race") {
          if ((ev.contributions[String(args.playerId)] ?? 0) >= ev.goal) {
            ev.done = true;
            ev.winner = myName;
            myState.power = clamp(myState.power + 10, 0, 100);
            chronPush(world, myName, "event",
              `Warden ${myName} claimed the Ledger's bounty in "${ev.title}" — first to the mark, and the whole harbor saw who it was.`);
          }
        } else {
          const total = Object.values(ev.contributions).reduce((a, b) => a + b, 0);
          if (total >= ev.goal) {
            ev.done = true;
            applyGroupEventSuccess(world, players, ev);
          }
        }
      }

      // Round twenty-seven: Bell Day is shared — standing with the
      // crew is a move, signed like every deed in a shared world.
      if (args.bellJoin && world.bell && world.bell.day === world.day && !world.bell.joined.includes(myName)) {
        world.bell.joined.push(myName);
        chronPush(world, myName, "bellday",
          `🔔 Warden ${myName} stood with the crew for Bell Day — walked the procession, heard the bell name the year, and was counted. In a shared world the festival is the whole crew in one street, and the street remembers who showed up.`);
      }
      // Round twenty-seven: any Warden can host a gathering at their
      // base; the invitation rides the world state for its day, and
      // attending is a signed deed like any other.
      if (args.hostGathering) {
        const kind = args.hostGathering.kind.slice(0, 24);
        world.gathering = {
          id: `g${world.day}-${args.playerId}`,
          hostName: myName,
          kind,
          day: world.day,
          attendees: [myName],
        };
        chronPush(world, myName, "gathering",
          `🍽 Warden ${myName} sets a table — a ${kind} at their base, tonight, for the whole crew. Whoever shows up is fed, heard, and remembered. The invitation stands until dawn.`);
      }
      if (args.joinGathering && world.gathering && world.gathering.day === world.day && !world.gathering.attendees.includes(myName)) {
        world.gathering.attendees.push(myName);
        chronPush(world, myName, "gathering",
          `🍽 Warden ${myName} came to ${world.gathering.hostName}'s table. In Vesskar a shared table is a treaty nobody has to sign — you just have to show up, and ${myName} did.`);
      }

      if (args.warContribute && world.war) {
        // War effort is paid in blood, verified the same way: the
        // client wounds locally; any shortfall lands here.
        const bloodPaid = Math.max(0, storedHealth - sent.health);
        const bloodDue = args.warContribute.amount * 2;
        if (bloodPaid < bloodDue) {
          myState.health = Math.max(1, myState.health - (bloodDue - bloodPaid));
        }
        world.war.contributions[String(args.playerId)] =
          (world.war.contributions[String(args.playerId)] ?? 0) +
          args.warContribute.amount;
        chronPush(world, myName, "war",
          `Warden ${myName} took the fight to ${world.war.factionName} — effort laid on the crew's war for ${world.war.turf}. The dawn will settle what the day began.`);
      }

      // The shared clock: a day turns only when every Warden who is
      // actually around has lived their share of it. Absent Wardens
      // are settled gently at dawn — they rest safely and are never
      // punished for being away.
      if ((args.countAction || args.factionDeltas || args.bondDelta) && !world.ended) {
        world.dayActions[String(args.playerId)] =
          (world.dayActions[String(args.playerId)] ?? 0) + 1;
        const now = Date.now();
        const due = players.filter((p) => {
          if (p.state.removed) return false;
          // A captured Warden cannot spend the day; the shared
          // clock turns without them, as it does for the celled.
          if (p.state.captured) return false;
          const actedToday = (world.dayActions[String(p.row.id)] ?? 0) > 0;
          const recentlySeen = now - p.row.lastSeen.getTime() < 36 * 3600 * 1000;
          return actedToday || recentlySeen;
        });
        const allDone =
          due.length > 0 &&
          due.every(
            (p) => (world.dayActions[String(p.row.id)] ?? 0) >= world.paceQuota,
          );
        if (allDone) settleMpDawn(world, players);
      }
      // Death continuity: if the state just pushed carries a
      // parent's death (this Warden died and their child took the
      // seat mid-world), the world records it before the save.
      noteMpSuccession(world, sent, meStored.row.name);
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      await db
        .update(schema.mpPlayers)
        .set({ lastSeen: new Date() })
        .where(eq(schema.mpPlayers.id, args.playerId));
      return await mpPayload(ctx, { ...worldRow, state: JSON.stringify(world), closed: worldRow.closed }, args.playerId, false);
    },
  }),

  mpTransfer: defineAction({
    description: "Moves gold and/or an item from one seated Warden to another in a shared world, recorded with attribution in the shared chronicle.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      toPlayerId: z.number().int().positive(),
      gold: z.number().int().min(0).max(500).default(0),
      itemId: z.string().max(40).optional(),
      itemName: z.string().max(60).optional(),
      qty: z.number().int().min(1).max(10).default(1),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      if (args.toPlayerId === args.playerId) throw new Error("You can't hand something to yourself.");
      if (args.gold <= 0 && !args.itemId) throw new Error("Choose something to give first.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      const other = players.find((p) => p.row.id === args.toPlayerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (!other || other.state.removed) throw new Error("That Warden is no longer in this world.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its goods belong to the story now.");
      if (args.gold > 0) {
        if (me.state.gold < args.gold) throw new Error("You don't have that much gold to give.");
        me.state.gold -= args.gold;
        other.state.gold += args.gold;
      }
      if (args.itemId) {
        const have = me.state.inventory[args.itemId] ?? 0;
        if (have < args.qty) throw new Error("You don't carry that to give.");
        const left = have - args.qty;
        if (left <= 0) delete me.state.inventory[args.itemId];
        else me.state.inventory[args.itemId] = left;
        other.state.inventory[args.itemId] =
          (other.state.inventory[args.itemId] ?? 0) + args.qty;
      }
      const giftText = [
        args.gold > 0 ? `${args.gold} gold` : "",
        args.itemId ? `${args.qty} × ${args.itemName || args.itemId}` : "",
      ]
        .filter(Boolean)
        .join(" and ");
      chronPush(world, me.row.name, "gift",
        `Warden ${me.row.name} gave Warden ${other.row.name} ${giftText}. The harbor notices generosity — and prices it.`);
      const key = bondKey(args.playerId, args.toPlayerId);
      world.bonds[key] = clamp((world.bonds[key] ?? 0) + 2, -100, 100);
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpHost: defineAction({
    description: "Host controls for a shared world: remove a player, reset the join code, rename the world or its crew, set the day's pace, force a dawn, call the reckoning, or close/archive the world. Every host act is written into the shared chronicle.",
    request: z.object({
      worldId: z.number().int().positive(),
      hostToken: z.string().min(8).max(64),
      op: z.enum([
        "removePlayer",
        "resetCode",
        "close",
        "forceDawn",
        "setPace",
        "renameGroup",
        "renameWorld",
        "reckoning",
        "declareWar",
        "clearChat",
        "mutePlayer",
        "unmutePlayer",
        "banPlayer",
        "setStrictness",
      ]),
      faction: z.string().max(24).optional(),
      targetPlayerId: z.number().int().positive().optional(),
      paceQuota: z.number().int().min(3).max(12).optional(),
      text: z.string().trim().max(60).optional(),
    }),
    response: z.object({ ok: z.literal(true), code: z.string().optional() }),
    async handler(ctx, args): Promise<{ ok: true; code?: string }> {
      const db = ctx.db<typeof schema>();
      const worlds = await db
        .select()
        .from(schema.mpWorlds)
        .where(eq(schema.mpWorlds.id, args.worldId))
        .limit(1);
      const worldRow = worlds[0];
      if (!worldRow || worldRow.hostToken !== args.hostToken) {
        throw new Error("Only this world's host holds these keys.");
      }
      const world = parseMpWorld(worldRow.state);
      const players = await loadMpPlayers(ctx, args.worldId);
      const hostName = players[0]?.row.name ?? "The Host";
      let newCode: string | undefined;
      if (args.op === "removePlayer") {
        const target = players.find((p) => p.row.id === args.targetPlayerId);
        if (!target) throw new Error("That Warden isn't in this world.");
        if (players[0] && target.row.id === players[0].row.id) {
          throw new Error("The host can't remove themselves — close the world instead.");
        }
        target.state = { ...target.state, removed: true };
        for (const k of Object.keys(world.shelter)) {
          if (k === String(target.row.id) || world.shelter[k] === String(target.row.id)) {
            delete world.shelter[k];
          }
        }
        chronPush(world, "The Host", "host",
          `The host removed Warden ${target.row.name} from ${world.name}. Their deeds stay in this chronicle — the harbor doesn't unwrite a name — but their seat is empty.`);
      } else if (args.op === "resetCode") {
        for (let attempt = 0; attempt < 6 && !newCode; attempt++) {
          const candidate = makeJoinCode();
          const clash = await db
            .select()
            .from(schema.mpWorlds)
            .where(eq(schema.mpWorlds.code, candidate))
            .limit(1);
          if (clash.length === 0) newCode = candidate;
        }
        if (!newCode) throw new Error("Couldn't mint a new code — try again.");
        await db
          .update(schema.mpWorlds)
          .set({ code: newCode, updatedAt: new Date() })
          .where(eq(schema.mpWorlds.id, args.worldId));
        chronPush(world, "The Host", "host",
          `The host reset the world's join code. The old code opens nothing now; only those the host tells will find this harbor again.`);
      } else if (args.op === "close") {
        await db
          .update(schema.mpWorlds)
          .set({ closed: 1, updatedAt: new Date() })
          .where(eq(schema.mpWorlds.id, args.worldId));
        chronPush(world, "The Host", "host",
          `The host closed ${world.name}. The chronicle becomes an archive: readable by its Wardens, closed to new deeds.`);
      } else if (args.op === "forceDawn") {
        if (!world.ended) {
          settleMpDawn(world, players);
          chronPush(world, "The Host", "host",
            `The host called the dawn on day ${world.day} — the harbor turned its page by the host's word.`);
        }
      } else if (args.op === "setPace") {
        if (args.paceQuota) {
          world.paceQuota = args.paceQuota;
          chronPush(world, "The Host", "host",
            `The host set the world's pace: a day turns after ${args.paceQuota} deeds from every Warden who is around. No one runs this clock alone.`);
        }
      } else if (args.op === "renameGroup") {
        const name = (args.text ?? "").slice(0, 40);
        world.groupName = name;
        chronPush(world, "The Host", "host",
          name
            ? `The host renamed the crew: they sail now as "${name}", and the harbor will learn what the name means from what they do.`
            : `The host struck the crew's name. They sail unnamed until the record earns one.`);
      } else if (args.op === "renameWorld") {
        const name = (args.text ?? "").slice(0, 60);
        if (name) {
          world.name = name;
          await db
            .update(schema.mpWorlds)
            .set({ name, updatedAt: new Date() })
            .where(eq(schema.mpWorlds.id, args.worldId));
          chronPush(world, "The Host", "host", `The host renamed this shared world: "${name}".`);
        }
      } else if (args.op === "reckoning") {
        if (world.day < 8) throw new Error("The reckoning can't be called before day 8 — the harbor hasn't finished watching yet.");
        if (!world.ended) {
          world.ended = computeGroupEnding(world, players);
          chronPush(world, "The Harbor", "ending",
            `${world.groupName || "The crew"} faced the reckoning on day ${world.day}: ${world.ended.title}. Every part in it is named on the ending card.`);
        }
      } else if (args.op === "declareWar") {
        if (world.ended) throw new Error("This world has ended — its wars are history now.");
        if (world.war) throw new Error("A war is already declared. One front at a time — the dawn settles it.");
        const WAR_FACTIONS: Record<string, { name: string; turf: string }> = {
          ledger: { name: "the Pale Ledger", turf: "Counting-House Row" },
          watch: { name: "the Watch", turf: "the Veil Steps" },
          guild: { name: "the Guild", turf: "the Market Quarter" },
          docks: { name: "the Dock Crews", turf: "the Dockyards" },
          temple: { name: "the Bell Temple", turf: "the Temple Quarter" },
        };
        const target = WAR_FACTIONS[args.faction ?? ""];
        if (!target) throw new Error("Name a house to make war on.");
        world.war = {
          faction: args.faction!,
          factionName: target.name,
          turf: target.turf,
          declaredBy: hostName,
          day: world.day,
          contributions: {},
        };
        chronPush(world, "The Host", "war",
          `⚔ WAR. ${hostName} declares open war on ${target.name} for ${target.turf}. Every Warden can lay effort on the fight today; the dawn settles it, and the map will remember who held what.`);
      } else if (args.op === "clearChat") {
        world.chat = [];
        chronPush(world, "The Host", "host",
          "The host cleared the world's chat. The words are gone; what they caused is not.");
      } else if (args.op === "mutePlayer" || args.op === "unmutePlayer" || args.op === "banPlayer") {
        const target = players.find((p) => p.row.id === args.targetPlayerId);
        if (!target) throw new Error("That Warden isn't in this world.");
        if (players[0] && target.row.id === players[0].row.id) {
          throw new Error("The host's own seat is beyond these keys — close the world instead.");
        }
        if (args.op === "mutePlayer") {
          world.muted = [...new Set([...(world.muted ?? []), target.row.id])];
          chronPush(world, "The Host", "host",
            `The host muted Warden ${target.row.name} at the common table. They still play; their chat stays quiet until the host lifts it. The table saw it happen.`);
        } else if (args.op === "unmutePlayer") {
          world.muted = (world.muted ?? []).filter((id) => id !== target.row.id);
          chronPush(world, "The Host", "host",
            `The host lifted the mute on Warden ${target.row.name}. The table hears them again.`);
        } else {
          target.state = { ...target.state, removed: true };
          world.muted = (world.muted ?? []).filter((id) => id !== target.row.id);
          world.bannedNames = [...new Set([...(world.bannedNames ?? []), target.row.name])].slice(0, 40);
          for (const k of Object.keys(world.shelter)) {
            if (k === String(target.row.id) || world.shelter[k] === String(target.row.id)) {
              delete world.shelter[k];
            }
          }
          chronPush(world, "The Host", "host",
            `The host banned Warden ${target.row.name} from ${world.name}. Their seat is gone and the name itself is barred at the door. Their deeds stay in this chronicle — the harbor doesn't unwrite a name.`);
        }
      } else if (args.op === "setStrictness") {
        const level = args.text;
        if (level !== "relaxed" && level !== "standard" && level !== "strict") {
          throw new Error("Name the table's strictness: relaxed, standard, or strict.");
        }
        world.strictness = level;
        chronPush(world, "The Host", "host",
          `The host set the common table's tongue to ${level}: ${level === "relaxed" ? "only slurs are screened now" : level === "strict" ? "the filter screens hard, and marks what it touches" : "the common profanity and every slur are screened, and marked"}. The table heard the rule change from the host's own mouth.`);
      }
      void hostName;
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return newCode ? { ok: true as const, code: newCode } : { ok: true as const };
    },
  }),

  mpGamble: defineAction({
    description: "The shared Gilded Eel in a multiplayer world: dice, the bell wheel, and harbor cards against the house at printed odds with a real house edge, plus the crew's shared betting book — one card of harbor-fighter bouts per world day, priced from the fighters' prowess, settled at the shared dawn into the chronicle. Duel spectating bets remain on the duel board's own escrow; the book never sells a Warden's fight.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      op: z.enum(["dice", "wheel", "cards", "bet"]),
      pick: z.string().max(12).default("over"),
      stake: z.number().int().min(0).max(100).default(10),
      bout: z.number().int().min(0).max(3).default(0),
      side: z.enum(["a", "b"]).default("a"),
    }),
    response: z.object({ ok: z.literal(true), note: z.string() }),
    async handler(ctx, args): Promise<{ ok: true; note: string }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its tables are history.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (me.state.sentence > 0) throw new Error("The Salt Cells have their own games. The Eel's tables are for free Wardens.");
      if (me.state.captured) throw new Error("A held Warden's gold is not theirs to wager.");
      const eel = ensureEel(world);
      let note = "";
      if (args.op === "bet") {
        const bout = eel.bouts[args.bout];
        if (!bout) throw new Error("That bout is not on today's card.");
        const stake = Math.floor(args.stake);
        if (stake < 5 || stake > 100) throw new Error("The book takes 5 to 100 gold a line.");
        if (me.state.gold < stake) throw new Error("You can't book gold you don't hold.");
        if (eel.bets.some((b) => b.status === "open" && b.playerId === args.playerId && b.label === `${bout.a} vs ${bout.b}`)) {
          throw new Error("You already hold a line on that bout. The book takes one position per fight from a name.");
        }
        const pWin = args.side === "a" ? bout.pA : 1 - bout.pA;
        const odds = mpEelOdds(pWin);
        me.state.gold -= stake;
        eel.bets = [
          ...eel.bets,
          {
            id: makeToken().slice(0, 10),
            playerId: args.playerId,
            name: me.row.name,
            label: `${bout.a} vs ${bout.b}`,
            pick: args.side === "a" ? bout.a : bout.b,
            stake,
            odds,
            pWin,
            settleDay: world.day + 1,
            status: "open" as const,
          },
        ].slice(-40);
        note = `Booked: ${stake} gold on ${args.side === "a" ? bout.a : bout.b} at ${odds} total return — the book's honest price on a ${Math.round(pWin * 100)}% chance, its 8% kept inside the number. The shared dawn settles it in the chronicle.`;
        chronPush(world, me.row.name, "gamble",
          `📖 Warden ${me.row.name} books ${stake} gold on ${args.side === "a" ? bout.a : bout.b} against ${args.side === "a" ? bout.b : bout.a} at ${odds}. The whole crew can read the line; the dawn will settle it in the open.`);
      } else {
        const stake = Math.floor(args.stake);
        if (stake < 5 || stake > 100) throw new Error("The Eel's tables take 5 to 100 gold a wager.");
        if (me.state.gold < stake) throw new Error("Your purse can't cover that stake.");
        let p = 0;
        let pay = 0;
        let what = "";
        if (args.op === "dice") {
          const pick = args.pick === "seven" ? "seven" : args.pick === "under" ? "under" : "over";
          p = pick === "seven" ? 6 / 36 : 15 / 36;
          pay = pick === "seven" ? 5.2 : 2.2;
          what = `the dice (called ${pick === "seven" ? "exactly seven" : pick + " seven"}; true chance ${Math.round(p * 100)}%, pays ${pay} for 1, house keeps about ${Math.round((1 - p * pay) * 100)}%)`;
        } else if (args.op === "wheel") {
          const pick = args.pick === "bell" ? "bell" : args.pick === "black" ? "black" : "red";
          p = pick === "bell" ? 1 / 13 : 6 / 13;
          pay = pick === "bell" ? 11 : 2.0;
          what = `the bell wheel (backed ${pick}; true chance ${Math.round(p * 100)}%, pays ${pay} for 1, house keeps about ${Math.round((1 - p * pay) * 100)}%)`;
        } else {
          p = 6 / 13;
          pay = 1.95;
          what = `harbor cards (true chance ${Math.round(p * 100)}% — ties go to the house — pays ${pay} for 1, house keeps about ${Math.round((1 - p * pay) * 100)}%)`;
        }
        const won = Math.random() < p;
        me.state.gold -= stake;
        if (won) {
          const ret = Math.floor(stake * pay);
          me.state.gold += ret;
          note = `The shared table pays: ${ret} gold back on your ${stake} at ${what}. The crew watched it happen, which at the Eel is half the value.`;
          if (ret - stake >= 150) {
            chronPush(world, me.row.name, "gamble",
              `🎰 LOUD MONEY: Warden ${me.row.name} took ${ret - stake} gold of clear profit off the shared tables at the Gilded Eel in one wager. The whole harbor heard the counting.`);
          }
        } else {
          note = `The house keeps your ${stake} gold at ${what}. The felt is swept, the croupier nods, and the crew pretends not to have watched — the Eel's oldest courtesy.`;
        }
      }
      await saveMpWorld(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      return { ok: true, note };
    },
  }),

  mpBoard33: defineAction({
    description: "Round thirty-three in a shared world: Cato's Harbor Board (shared gigs — taken by one Warden, gone for the rest, worked at printed odds), the bounty book (Wardens post real escrow on harbor souls, and on each other where the world's law allows PvP), NPC-started events answered by the first Warden who steps up, and the Undertide's seven stages for Wardens who fell in a hardcore world — a full pass returns them as a Ghost, titled on the roster for everyone.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(80),
      op: z.enum(["take", "work", "postBounty", "claimBounty", "answerEvent", "stage", "returnGhost"]),
      gigId: z.string().max(24).default(""),
      bountyId: z.string().max(24).default(""),
      targetId: z.string().max(24).default(""),
      targetName: z.string().max(60).default(""),
      reward: z.number().int().min(0).max(200).default(0),
      mode: z.enum(["alive", "dead"]).default("alive"),
      choice: z.enum(["join", "oppose", "ignore"]).default("join"),
    }),
    response: z.object({ ok: z.literal(true), note: z.string() }),
    async handler(ctx, args): Promise<{ ok: true; note: string }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its board is history.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (me.state.captured) throw new Error("A held Warden works no board.");
      const board = ensureBoard33(world);
      const myName = me.row.name;
      let note = "";
      const r33 = (me.state.r33mp ??= {});

      if (args.op === "take") {
        const gig = board.gigs.find((g) => g.id === args.gigId);
        if (!gig) throw new Error("That contract is not on today's board.");
        if (gig.doneBy) throw new Error("That contract is already worked and paid.");
        if (gig.takenBy && gig.takenBy !== myName) throw new Error(`${gig.takenBy} holds that contract. The board is first-come, and the harbor saw them come first.`);
        if (board.gigs.some((g) => g.takenBy === myName && !g.doneBy && g.id !== gig.id)) throw new Error("One contract in hand at a time — Cato's rule, chalked on the board itself.");
        gig.takenBy = myName;
        note = `Taken: "${gig.title}" — ${gig.pay} gold from ${gig.posterName}, success at the printed ${gig.chance}%. The nail is yours now; the whole crew can see whose hand is on it.`;
        chronPush(world, myName, "deed", `📌 Warden ${myName} takes a contract off the shared Harbor Board: "${gig.title}" (${gig.pay} gold, ${gig.posterName}). First come, in the open.`);
      } else if (args.op === "work") {
        const gig = board.gigs.find((g) => g.id === args.gigId);
        if (!gig || gig.takenBy !== myName) throw new Error("That contract is not in your hand.");
        if (gig.doneBy) throw new Error("That contract is already worked and paid.");
        const roll = Math.floor(Math.random() * 100) + 1;
        if (roll <= gig.chance) {
          gig.doneBy = myName;
          me.state.gold += gig.pay;
          note = `Worked and paid (rolled ${roll} against ${gig.chance}%): ${gig.pay} gold from ${gig.posterName}, in the open, with the crew watching the nail come out of the board.`;
          chronPush(world, myName, "deed", `📌 Warden ${myName} keeps the contract "${gig.title}" and is paid ${gig.pay} gold by ${gig.posterName} — the board's book says kept, in ink.`);
        } else {
          gig.doneBy = myName;
          me.state.health = Math.max(1, me.state.health - 6);
          note = `The contract fails (rolled ${roll} against ${gig.chance}%). No pay, a knock taken (−6 health), and the board chalks it FAILED under your name — posters remember, in every world the board stands in.`;
          chronPush(world, myName, "deed", `📌 Warden ${myName} fails the contract "${gig.title}" — the board chalks it, and ${gig.posterName} will price the name accordingly.`);
        }
      } else if (args.op === "postBounty") {
        const reward = Math.floor(args.reward);
        if (reward < 10 || reward > 200) throw new Error("The board takes prices from 10 to 200 gold.");
        const aliveBonus = Math.floor(reward / 2);
        const escrowTotal = reward + aliveBonus;
        if (board.bounties.filter((b) => b.status === "open").length >= 12)
          throw new Error("The bounty book is full — twelve prices stand open. Let one settle before nailing another.");
        if (me.state.gold < escrowTotal)
          throw new Error(`The board holds the price AND the alive bonus in escrow — ${escrowTotal} gold in all. Your purse can't cover it.`);
        const isPlayerTarget = args.targetId.startsWith("player:");
        if (isPlayerTarget) {
          if (!world.rules?.pvp) throw new Error("This world's law does not allow prices on Wardens. The board refuses the nail.");
          const target = players.find((p) => `player:${p.row.id}` === args.targetId);
          if (!target || target.row.id === args.playerId) throw new Error("That price has no lawful target.");
          if (board.bounties.some((b) => b.status === "open" && b.targetId === args.targetId)) throw new Error("A price already stands on that Warden.");
          me.state.gold -= escrowTotal;
          board.bounties.push({
            id: `b33_${world.day}_${board.seq}_${board.bounties.length + 1}`,
            targetId: args.targetId,
            targetName: target.row.name,
            reward,
            aliveBonus,
            postedBy: myName,
            posterId: args.playerId,
            status: "open",
          });
          note = `Posted: ${reward} gold on Warden ${target.row.name}, held in the board's escrow, +${Math.floor(reward / 2)} for a live capture. The whole crew can read the nail. So can the target.`;
          chronPush(world, myName, "deed", `🎯 Warden ${myName} posts a price of ${reward} gold on Warden ${target.row.name} — escrow held by the board, in the open, under the world's PvP law.`);
        } else {
          if (!(NPC_IDS as readonly string[]).includes(args.targetId) || args.targetId === "cassian" || args.targetId === "pip")
            throw new Error("The board takes no price on that soul.");
          if (world.dead.includes(args.targetId)) throw new Error("That soul is on the memorial roll. The board posts no prices on the dead.");
          if (board.bounties.some((b) => b.status === "open" && b.targetId === args.targetId)) throw new Error("A price already stands on that soul.");
          me.state.gold -= escrowTotal;
          board.bounties.push({
            id: `b33_${world.day}_${board.seq}_${board.bounties.length + 1}`,
            targetId: args.targetId,
            targetName: npcName(args.targetId),
            reward,
            aliveBonus,
            postedBy: myName,
            posterId: args.playerId,
            status: "open",
          });
          note = `Posted: ${reward} gold on ${npcName(args.targetId)}, held in the board's escrow, +${Math.floor(reward / 2)} for a live capture. Any Warden in this world may hunt it.`;
          chronPush(world, myName, "deed", `🎯 Warden ${myName} posts a price of ${reward} gold on ${npcName(args.targetId)} — escrow held by the shared board.`);
        }
      } else if (args.op === "claimBounty") {
        const bounty = board.bounties.find((b) => b.id === args.bountyId);
        if (!bounty || bounty.status !== "open") throw new Error("That price no longer stands.");
        if (bounty.posterId === args.playerId) throw new Error("The board does not let a poster claim their own price.");
        const claimFlags = Array.isArray(me.state.flags) ? (me.state.flags as string[]) : [];
        const claimsToday = claimFlags.filter((f) => f.startsWith(`mpclaim_d${world.day}_${bounty.id}_`)).length;
        if (claimsToday >= 2)
          throw new Error("Two hunts on that price today is the board's limit — the quarry is warned and the streets are watched. Tomorrow the trail cools.");
        me.state.flags = [...claimFlags, `mpclaim_d${world.day}_${bounty.id}_${claimsToday}`];
        const isPlayerTarget = bounty.targetId.startsWith("player:");
        if (isPlayerTarget) {
          const target = players.find((p) => `player:${p.row.id}` === bounty.targetId);
          if (!target) throw new Error("That Warden's seat is gone; the price lapses.");
          const chance = Math.min(85, Math.max(15, 50 + (me.state.power - target.state.power)));
          const roll = Math.floor(Math.random() * 100) + 1;
          if (roll <= chance) {
            bounty.status = "claimed";
            const payout = bounty.reward + (args.mode === "alive" ? bounty.aliveBonus : 0);
            me.state.gold += payout;
            if (args.mode === "dead" && bounty.aliveBonus > 0) {
              const poster = players.find((x) => x.row.id === bounty.posterId);
              if (poster && !poster.state.removed) poster.state.gold += bounty.aliveBonus;
              else world.treasury = (world.treasury ?? 0) + bounty.aliveBonus;
            }
            target.state.heat = Math.min(100, target.state.heat + 10);
            target.state.gold = Math.max(0, target.state.gold - Math.floor(bounty.reward / 2));
            note = `Claimed (rolled ${roll} against ${chance}% — your Power against theirs): ${payout} gold out of the board's escrow. Warden ${target.row.name} is taken ${args.mode === "alive" ? "alive, to the Watch's courtesy" : "in, hard"} — their heat rises and the board seizes half the price's weight from their purse toward the harbor's costs.`;
            chronPush(world, myName, "deed", `🎯 Warden ${myName} claims the price on Warden ${target.row.name} — ${payout} gold paid from escrow, in the open. The board remembers both names.`);
          } else {
            me.state.health = Math.max(1, me.state.health - 10);
            note = `The hunt fails (rolled ${roll} against ${chance}%). Warden ${target.row.name} was ready, and the readiness cost you (−10 health). The price stands for the next hunter.`;
            chronPush(world, myName, "deed", `🎯 Warden ${myName} hunts the price on Warden ${target.row.name} and comes back empty, bleeding a little. The price stands.`);
          }
        } else {
          if (world.dead.includes(bounty.targetId) && args.mode === "alive") throw new Error("That soul is dead in this world — a live capture is no longer on the table.");
          const chance = args.mode === "alive" ? 55 : 70;
          const roll = Math.floor(Math.random() * 100) + 1;
          if (roll <= chance) {
            bounty.status = "claimed";
            const payout = bounty.reward + (args.mode === "alive" ? bounty.aliveBonus : 0);
            me.state.gold += payout;
            if (args.mode === "dead" && bounty.aliveBonus > 0) {
              const poster = players.find((x) => x.row.id === bounty.posterId);
              if (poster && !poster.state.removed) poster.state.gold += bounty.aliveBonus;
              else world.treasury = (world.treasury ?? 0) + bounty.aliveBonus;
            }
            if (args.mode === "dead" && !world.dead.includes(bounty.targetId)) {
              world.dead.push(bounty.targetId);
              world.deaths.push({ npc: bounty.targetId, day: world.day, cause: "taken by a bounty hunter off the shared board", by: myName });
            }
            note = `Claimed (rolled ${roll} against ${chance}%): ${payout} gold out of the board's escrow. ${bounty.targetName} is taken ${args.mode === "alive" ? "alive — the bonus is the board's whole argument for mercy" : "dead, and the shared memorial roll gains the name"}.`;
            chronPush(world, myName, "deed", `🎯 Warden ${myName} claims the price on ${bounty.targetName} — ${payout} gold from escrow, taken ${args.mode}. The poster's coin is spent; the board's book is balanced.`);
          } else {
            me.state.health = Math.max(1, me.state.health - 8);
            note = `The hunt fails (rolled ${roll} against ${chance}%). ${bounty.targetName} was warned, or lucky, or both (−8 health in the taking). The price stands.`;
          }
        }
      } else if (args.op === "answerEvent") {
        const ev = board.event;
        if (!ev) throw new Error("No event is waiting on the crew's answer.");
        if (ev.answeredBy) throw new Error(`${ev.answeredBy} answered it first. In a shared world, an event belongs to the Warden who steps up.`);
        ev.answeredBy = myName;
        if (args.choice === "join") {
          me.state.gold += 10;
          me.state.reputation = Math.min(100, me.state.reputation + 3);
          note = `You stood with it — first, and for the crew. The harbor pays its debts to the visible: +10 gold of thanks, +3 reputation, and the chronicle carries your name as the Warden who answered.`;
          chronPush(world, myName, "deed", `📣 ${ev.title} — Warden ${myName} answers for the crew and stands WITH it. The shared chronicle records the standing.`);
        } else if (args.choice === "oppose") {
          me.state.reputation = Math.min(100, me.state.reputation + 4);
          me.state.karma = Math.min(100, me.state.karma + 2);
          note = `You stood against it — first, and in the open. The harbor respects a Warden who spends standing on a position: +4 reputation, +2 karma, and the chronicle carries the opposition under your name.`;
          chronPush(world, myName, "deed", `📣 ${ev.title} — Warden ${myName} answers for the crew and stands AGAINST it. The shared chronicle records the opposition.`);
        } else {
          me.state.reputation = Math.max(0, me.state.reputation - 3);
          note = `You let it run — and in a shared world, the crew watches one of its own decline to answer. It settles itself at a price, and −3 reputation of it has your name on the receipt.`;
          chronPush(world, myName, "deed", `📣 ${ev.title} — Warden ${myName} lets it run unanswered. The shared chronicle records the silence too.`);
        }
        board.event = null;
      } else if (args.op === "stage") {
        if (!r33.inHell) throw new Error("Only the fallen walk the stages. The living have other roads, and warmer ones.");
        const stage = Math.min(6, Math.floor(r33.hellStage ?? 0));
        const bases = [78, 72, 68, 64, 60, 56, 52];
        const wickedHarder = stage === 1 || stage === 2 || stage === 3 || stage === 5;
        let pct = bases[stage]!;
        if (wickedHarder) pct += me.state.karma < 0 ? -14 : me.state.karma > 0 ? 8 : 0;
        if (me.state.karma >= 40 && !wickedHarder) pct += 6;
        if (me.state.karma <= -40 && !wickedHarder) pct -= 8;
        pct = Math.min(92, Math.max(15, pct));
        const roll = Math.floor(Math.random() * 100) + 1;
        r33.hellAttempts = Math.floor(r33.hellAttempts ?? 0) + 1;
        if (roll <= pct) {
          r33.hellStage = stage + 1;
          r33.hellAttempts = 0;
          note = stage + 1 >= 7
            ? `Stage ${stage + 1} of seven — PASSED (rolled ${roll} against ${pct}%). That is the seventh. The drowned country lets go of what has climbed all seven: the road back to true life stands open, and it is yours from this panel.`
            : `Stage ${stage + 1} of seven — PASSED (rolled ${roll} against ${pct}%). The drowned country keeps what fails. It also, grudgingly, keeps its bargains.`;
          if (stage + 1 >= 7) {
            chronPush(world, myName, "deed", `🌊 Warden ${myName} has passed all seven stages of the Undertide in the shared drowned country. What returns will return titled.`);
          }
        } else {
          me.state.karma = Math.max(-100, me.state.karma - 1);
          note = `Stage ${stage + 1} of seven — FAILED (rolled ${roll} against ${pct}%). The stage stands open for another attempt, but failure is weighed here: karma slips a point (now ${me.state.karma}), and the harder stages will read it.`;
        }
      } else if (args.op === "returnGhost") {
        if (!r33.inHell || Math.floor(r33.hellStage ?? 0) < 7) throw new Error("The road back opens only past the seventh stage. It has not opened.");
        r33.inHell = false;
        r33.ghost = true;
        me.state.health = 60;
        note = `You return to true life in the shared harbor — as a Ghost, titled on the roster for every Warden to see. The shared chronicle carries the return. What a Ghost does next is the eighth stage, and nobody passes it for you.`;
        chronPush(world, myName, "death", `🌊👻 A RETURN: Warden ${myName} has come back through all seven stages of the Undertide — a Ghost, titled and known, walking the shared harbor again. The Registry's RETURNS column gains its most famous entry in this world.`);
      }

      await saveMpWorld(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      return { ok: true, note };
    },
  }),

  mpTrade: defineAction({
    description: "Player-to-player trading in a shared world: propose an offer of gold/items against a named Warden or open to the crew; the other side accepts (both holdings re-validated, swapped atomically), declines, or the proposer cancels. Completed trades land in the shared chronicle.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      op: z.enum(["propose", "accept", "decline", "cancel"]),
      tradeId: z.string().max(24).optional(),
      toId: z.number().int().min(0).default(0),
      giveGold: z.number().int().min(0).max(500).default(0),
      giveItemId: z.string().max(40).default(""),
      giveItemName: z.string().max(60).default(""),
      giveQty: z.number().int().min(0).max(10).default(0),
      wantGold: z.number().int().min(0).max(500).default(0),
      wantItemId: z.string().max(40).default(""),
      wantItemName: z.string().max(60).default(""),
      wantQty: z.number().int().min(0).max(10).default(0),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its market is an archive now.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      const moveItem = (from: MpPlayerState, to: MpPlayerState, itemId: string, qty: number) => {
        const left = (from.inventory[itemId] ?? 0) - qty;
        if (left <= 0) delete from.inventory[itemId];
        else from.inventory[itemId] = left;
        to.inventory[itemId] = (to.inventory[itemId] ?? 0) + qty;
      };
      if (args.op === "propose") {
        if (args.toId === args.playerId) throw new Error("You can't trade with yourself.");
        if (args.toId !== 0) {
          const target = players.find((p) => p.row.id === args.toId);
          if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
        }
        const gives = args.giveGold > 0 || (args.giveItemId && args.giveQty > 0);
        const wants = args.wantGold > 0 || (args.wantItemId && args.wantQty > 0);
        if (!gives && !wants) throw new Error("An offer of nothing for nothing is a poem, not a trade.");
        if (args.giveGold > me.state.gold) throw new Error("You don't have that much gold to offer.");
        if (args.giveItemId && (me.state.inventory[args.giveItemId] ?? 0) < args.giveQty) {
          throw new Error("You don't carry that to offer.");
        }
        const open = world.trades.filter((t) => t.status === "open").length;
        if (open >= 6) throw new Error("The exchange board is full — six open offers at a time. Settle one first.");
        const targetName =
          args.toId === 0 ? "the whole crew" : (players.find((p) => p.row.id === args.toId)?.row.name ?? "a Warden");
        world.trades = [
          ...world.trades,
          {
            id: makeToken().slice(0, 10),
            fromId: args.playerId,
            fromName: me.row.name,
            toId: args.toId,
            giveGold: args.giveGold,
            giveItemId: args.giveItemId,
            giveItemName: args.giveItemName,
            giveQty: args.giveQty,
            wantGold: args.wantGold,
            wantItemId: args.wantItemId,
            wantItemName: args.wantItemName,
            wantQty: args.wantQty,
            day: world.day,
            status: "open" as const,
            takenBy: "",
          },
        ];
        world.trades = [
          ...world.trades.filter((x) => x.status === "open"),
          ...world.trades.filter((x) => x.status !== "open").slice(-14),
        ];
        const giveText = [
          args.giveGold > 0 ? `${args.giveGold} gold` : "",
          args.giveItemId && args.giveQty > 0 ? `${args.giveQty} × ${args.giveItemName || args.giveItemId}` : "",
        ].filter(Boolean).join(" and ") || "nothing";
        const wantText = [
          args.wantGold > 0 ? `${args.wantGold} gold` : "",
          args.wantItemId && args.wantQty > 0 ? `${args.wantQty} × ${args.wantItemName || args.wantItemId}` : "",
        ].filter(Boolean).join(" and ") || "nothing";
        chronPush(world, me.row.name, "trade",
          `⚖ Warden ${me.row.name} posts a trade for ${targetName}: ${giveText} for ${wantText}. Fen's rules apply even here — both sides confirm, or no coin moves.`);
      } else {
        const trade = world.trades.find((t) => t.id === args.tradeId);
        if (!trade || trade.status !== "open") throw new Error("That offer is no longer on the board.");
        if (args.op === "cancel") {
          if (trade.fromId !== args.playerId) throw new Error("Only the Warden who posted an offer can take it down.");
          trade.status = "cancelled";
          chronPush(world, me.row.name, "trade", `Warden ${me.row.name} takes a trade offer off the board, unclaimed.`);
        } else if (args.op === "decline") {
          if (trade.toId !== args.playerId) throw new Error("Only the Warden an offer names can decline it.");
          trade.status = "declined";
          chronPush(world, me.row.name, "trade",
            `Warden ${me.row.name} declines ${trade.fromName}'s trade offer. The harbor notes who refuses what, and files it under character.`);
        } else {
          // accept
          if (trade.fromId === args.playerId) throw new Error("You can't accept your own offer.");
          if (trade.toId !== 0 && trade.toId !== args.playerId) {
            throw new Error("That offer names another Warden.");
          }
          const proposer = players.find((p) => p.row.id === trade.fromId);
          if (!proposer || proposer.state.removed) throw new Error("The Warden who posted that offer is gone.");
          if (trade.giveGold > proposer.state.gold ||
              (trade.giveItemId && (proposer.state.inventory[trade.giveItemId] ?? 0) < trade.giveQty)) {
            trade.status = "cancelled";
            chronPush(world, "The Harbor", "trade",
              `A trade between ${trade.fromName} and ${me.row.name} falls through — the goods on one side were no longer there to give. Fen's first rule: an offer is only as real as what's still in the bag.`);
            await assertMpWorldFresh(ctx, args.worldId, world);
            await saveMpPlayers(ctx, players);
            await saveMpWorld(ctx, args.worldId, world);
            throw new Error("That trade fell through — the offered goods are no longer there to give.");
          }
          if (trade.wantGold > me.state.gold ||
              (trade.wantItemId && (me.state.inventory[trade.wantItemId] ?? 0) < trade.wantQty)) {
            throw new Error("You can't cover your side of that trade.");
          }
          if (trade.giveGold > 0) {
            proposer.state.gold -= trade.giveGold;
            me.state.gold += trade.giveGold;
          }
          if (trade.wantGold > 0) {
            me.state.gold -= trade.wantGold;
            proposer.state.gold += trade.wantGold;
          }
          if (trade.giveItemId && trade.giveQty > 0) moveItem(proposer.state, me.state, trade.giveItemId, trade.giveQty);
          if (trade.wantItemId && trade.wantQty > 0) moveItem(me.state, proposer.state, trade.wantItemId, trade.wantQty);
          trade.status = "done";
          trade.takenBy = me.row.name;
          const key = bondKey(trade.fromId, args.playerId);
          world.bonds[key] = clamp((world.bonds[key] ?? 0) + 3, -100, 100);
          chronPush(world, me.row.name, "trade",
            `⚖ Trade settled: Warden ${trade.fromName} and Warden ${me.row.name} exchange goods on the board, both sides confirmed, in front of the whole harbor. Fair dealing, witnessed, is a reputation that spends.`);
        }
      }
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpBail: defineAction({
    description: "One Warden posts another jailed Warden's bail in a shared world: the payer's gold frees the prisoner (sentence held, heat 45, out on bail), and the debt between the two players is written into both their records and the shared chronicle.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      targetPlayerId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      if (args.targetPlayerId === args.playerId) throw new Error("Posting your own bail is done from inside — your own screen holds that door.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      const target = players.find((p) => p.row.id === args.targetPlayerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
      if (target.state.sentence <= 0) throw new Error("That Warden isn't in the Salt Cells.");
      const bail = Math.floor(target.state.bail ?? 0);
      if (target.state.bailDenied || bail <= 0) throw new Error("The bench denied that Warden bail — no coin opens this one.");
      if (me.state.gold < bail) throw new Error(`Bail is ${bail} gold. You hold ${me.state.gold}.`);
      me.state.gold -= bail;
      target.state = {
        ...target.state,
        sentence: 0,
        heat: 45,
        onBail: true,
        bailBy: me.row.name,
        bailById: args.playerId,
        bailDebt: bail,
        record: [
          ...target.state.record,
          { day: world.day, text: `Released on bail of ${bail} gold, posted by Warden ${me.row.name}. The debt stands between them.` },
        ],
      };
      const key = bondKey(args.playerId, args.targetPlayerId);
      world.bonds[key] = clamp((world.bonds[key] ?? 0) + 5, -100, 100);
      chronPush(world, me.row.name, "bail",
        `⚖ Warden ${me.row.name} posts ${bail} gold and walks Warden ${target.row.name} out of the Salt Cells. Owing someone your freedom is the harbor's heaviest currency, and now it has two names on it.`);
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpFrame: defineAction({
    description: "Framing in a shared world, server-resolved by the same rules as solo: commit plants a case (on a harbor soul or another Warden — no PvP immunity where the world's law allows it), tend is the framer's avoidance craft, defend is the framed Warden's craft (challenge, witnesses, digging that can expose the framer). Investigations and trials settle at the shared dawn; on exposure the framer receives the sentence the framed was going to get, and the chronicle prints the correction.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      kind: z.enum(["commit", "tend", "defend"]),
      caseId: z.string().max(40).optional(),
      targetKind: z.enum(["npc", "warden"]).optional(),
      targetNpc: z.string().max(24).optional(),
      targetPlayerId: z.number().int().positive().optional(),
      offenseId: z.string().max(24).optional(),
      methodId: z.string().max(16).optional(),
      actionId: z.string().max(16).optional(),
    }),
    response: z.object({ ok: z.literal(true), note: z.string() }),
    async handler(ctx, args): Promise<{ ok: true; note: string }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its frames are archive now.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      world.frames31 = world.frames31 ?? [];
      world.jailed31 = world.jailed31 ?? {};
      const myName = me.row.name;
      const finish = async (note: string): Promise<{ ok: true; note: string }> => {
        await assertMpWorldFresh(ctx, args.worldId, world);
        await saveMpPlayers(ctx, players);
        await saveMpWorld(ctx, args.worldId, world);
        return { ok: true as const, note };
      };

      if (args.kind === "commit") {
        if (me.state.sentence > 0 || me.state.arrestPending || me.state.captured)
          throw new Error("Frames are planted by free hands — not from a cell, a trial's shadow, or a held room.");
        const offense = MP_FRAME_OFFENSES.find((o) => o.id === args.offenseId);
        if (!offense) throw new Error("No such crime in the framing book.");
        const method = MP_FRAME_METHODS.find((m) => m.id === args.methodId) ?? MP_FRAME_METHODS[0]!;
        // A frame needs a real crime behind it: a killing by your
        // hand for murder; for the rest, a wanted book hot enough
        // (heat 10+) to have left real evidence lying around.
        if (offense.id === "murder") {
          if (!world.deaths.some((d) => d.by === myName))
            throw new Error("A killing can only be pinned with a real body behind it — a death by your hand in this world. There isn't one.");
        } else if (me.state.heat < 10) {
          throw new Error("You have no evidence to plant: in a shared world a frame borrows from a wanted book at heat 10 or more. Grow a book first — or do a deed the harbor remembers.");
        }
        let targetKind: "npc" | "warden";
        let targetId: string;
        let targetName: string;
        let targetEntry: MpPlayerEntry | undefined;
        if (args.targetKind === "warden") {
          if (world.rules && world.rules.pvp === false)
            throw new Error("This world's law forbids Warden-on-Warden framing. The harbor's souls remain fair game.");
          targetEntry = players.find((p) => p.row.id === args.targetPlayerId);
          if (!targetEntry || targetEntry.state.removed) throw new Error("That Warden is no longer in this world.");
          if (targetEntry.row.id === args.playerId) throw new Error("You cannot frame yourself. The harbor has easier ways to ruin a name.");
          if (targetEntry.state.captured) throw new Error("That Warden is in a held room — the Ledger's keeping is trouble enough without a planted page.");
          targetKind = "warden";
          targetId = String(targetEntry.row.id);
          targetName = targetEntry.row.name;
        } else {
          const npc = args.targetNpc ?? "";
          if (!(NPC_IDS as readonly string[]).includes(npc)) throw new Error("No such soul in the harbor.");
          if (world.dead.includes(npc)) throw new Error("The dead make poor frames — the Watch checks graves first.");
          if ((world.jailed31[npc] ?? 0) > world.day) throw new Error("That soul is already in the Salt Cells.");
          targetKind = "npc";
          targetId = npc;
          targetName = npcName(npc);
        }
        if (world.frames31.some((c) => c.targetId === targetId && c.targetKind === targetKind && (c.status === "open" || c.status === "convicted")))
          throw new Error("A case already hangs on them. One frame at a time — the harbor's arithmetic, not mercy.");
        const mineOpen = world.frames31.filter((c) => c.framerId === args.playerId && (c.status === "open" || c.status === "convicted")).length;
        if (mineOpen >= 2) throw new Error("Two live frames is the limit — more than that and the pattern itself becomes the evidence.");
        if (world.frames31.filter((c) => c.status === "open" || c.status === "convicted").length >= 16)
          throw new Error("The framing book is full — sixteen live cases. Let one settle before planting another.");
        if (me.state.gold < method.gold) throw new Error(`${method.name} costs ${method.gold} gold. You hold ${me.state.gold}.`);
        me.state.gold -= method.gold;
        me.state.karma = clamp(me.state.karma - 7, -100, 100);
        me.state.heat = clamp(me.state.heat + 3, 0, 100);
        const chance = clamp(0.55 + (me.state.power - 45) * 0.006, 0.2, 0.9);
        if (Math.random() >= chance) {
          me.state.heat = clamp(me.state.heat + 6, 0, 100);
          return await finish(`It goes wrong in the planting — a face at the wrong window, a hand that hesitates. ${targetName} is warned without knowing by whom, the ${method.gold} gold and the karma (−7) are spent, and your book gains pages instead (+6 heat). A failed frame is not a free one.`);
        }
        const wariness = targetKind === "warden" ? (targetEntry?.state.reputation ?? 50) / 10 : 8;
        const quality = clamp(Math.round(method.base + me.state.power * 0.4 + Math.random() * 10 - wariness), 5, 95);
        const tariffDays = mpFrameTariff(offense, quality);
        const kase: MpFrameCase = {
          id: `f${world.day}-${args.playerId}-${world.frames31.length + 1}`,
          framerId: args.playerId,
          framerName: myName,
          publicLabel: "an unnamed hand",
          targetKind,
          targetId,
          targetName,
          offense: offense.id,
          offenseName: offense.name,
          method: method.id,
          quality,
          pressure: 4,
          dig: 0,
          tariffDays,
          imposedDays: 0,
          status: "open",
          dayPlanted: world.day,
          trialDay: world.day + (targetKind === "warden" ? 2 : 1),
          releaseDay: 0,
          tendDay: 0,
          defendDay: 0,
          intermediary: false,
          targetServing: false,
        };
        world.frames31.push(kase);
        const counts = r31mpOf(me.state);
        counts.planted += 1;
        if (targetKind === "warden") {
          counts.wardenFramed += 1;
          if (targetEntry) r31mpOf(targetEntry.state).framed += 1;
        }
        chronPush(world, "The Watch", "frame",
          `⚖ TAKEN AT DAWN — ${targetKind === "warden" ? `Warden ${targetName}` : targetName} was taken on the matter of ${offense.name.toLowerCase()}. The evidence, the harbor says, is uncommonly complete — complete enough that the bench will hear it at dawn on day ${kase.trialDay}. If it holds, the tariff is ${tariffDays} days. (Shared worlds cap a planted sentence at 60 days, printed here like everywhere.)`);
        return await finish(`It's planted: ${method.name.toLowerCase()}, evidence quality ${quality}. ${targetName} faces the bench at dawn on day ${kase.trialDay}; if it holds, they serve ${tariffDays} days for your deed. The investigation closes at the pace the Framing panel prints — and the term stands: exposed, and those ${tariffDays} days are yours, with your name in the chronicle.`);
      }

      // tend / defend work an existing case.
      const kase = world.frames31.find((c) => c.id === args.caseId);
      if (!kase) throw new Error("That case is gone from the book.");
      if (args.kind === "tend") {
        if (kase.framerId !== args.playerId) throw new Error("That case is not yours to tend.");
        if (kase.status !== "open" && kase.status !== "convicted") throw new Error("That case is settled. There is nothing left to tend.");
        if (kase.tendDay === world.day) throw new Error("You've tended this case today. Framing is patient work — tomorrow.");
        const action = args.actionId ?? "";
        const spend = (g: number) => {
          if (me.state.gold < g) throw new Error(`That costs ${g} gold. You hold ${me.state.gold}.`);
          me.state.gold -= g;
        };
        kase.tendDay = world.day;
        if (action === "clean") {
          spend(10);
          if (Math.random() < 0.45 + me.state.power / 250) {
            kase.pressure = clamp(kase.pressure - 18, 0, 99);
            return await finish(`Trail walked, traces lifted. Pressure on the case against ${kase.targetName} falls to ${kase.pressure}.`);
          }
          kase.pressure = clamp(kase.pressure + 7, 0, 130);
          return await finish(`Seen cleaning — a face at a window that will remember a figure coming back to tidy up. Pressure rises to ${kase.pressure}. Cleaning is itself a trace, in the wrong light.`);
        }
        if (action === "bribe") {
          spend(35);
          if (Math.random() < 0.22) {
            kase.pressure = clamp(kase.pressure + 14, 0, 130);
            me.state.heat = clamp(me.state.heat + 8, 0, 100);
            me.state.record = [...me.state.record, { day: world.day, text: `Coin offered to an investigator on the ${kase.targetName} matter was reported to the bench instead of taken.` }];
            return await finish(`The investigator takes your 35 gold — and delivers the offer to the bench with your description attached. Pressure ${kase.pressure}, +8 heat, and the approach is in your record. A bribe refused is a confession with a price tag.`);
          }
          kase.pressure = clamp(kase.pressure - 26, 0, 99);
          return await finish(`The investigator develops a well-paid vagueness about the ${kase.targetName} matter. Pressure falls to ${kase.pressure}.`);
        }
        if (action === "destroy") {
          kase.quality = clamp(kase.quality - 16, 5, 95);
          kase.pressure = clamp(kase.pressure - 14, 0, 99);
          return await finish(`A piece of your own plant goes into a stove. Pressure ${kase.pressure} — but the evidence now reads ${kase.quality}, thinner against ${kase.targetName} and stranger to read: gaps ask questions whole pages don't, so the pace quickens from here.`);
        }
        if (action === "intermediary") {
          if (kase.intermediary) throw new Error("This case already runs through a cut-out.");
          spend(20);
          kase.intermediary = true;
          kase.pressure = clamp(kase.pressure - 10, 0, 99);
          return await finish(`A name that is not yours goes onto the work. The investigation's pace halves — and the cut-out is a person, and people talk. Some dawns this will jump instead of slow.`);
        }
        throw new Error("No such tending in the book.");
      }
      // defend
      if (kase.targetKind !== "warden" || kase.targetId !== String(args.playerId))
        throw new Error("That case doesn't hang on you. Their defense is their own.");
      // Digging does not stop at the cell door — the chronicle
      // promises a convicted Warden exactly that road. Every other
      // defense belongs to the trial that was.
      if (kase.status !== "open" && !(args.actionId === "dig" && kase.status === "convicted" && kase.targetServing))
        throw new Error(
          kase.status === "convicted"
            ? "The bench has spoken — challenges, witnesses, and bribes belonged to the trial that was. Digging is the road left, and it runs from inside the Cells as well as out."
            : "That case has already been settled by a bench or by the truth.",
        );
      if (kase.defendDay === world.day) throw new Error("You've worked your defense today. Tomorrow, dig again.");
      const action = args.actionId ?? "";
      const spend = (g: number) => {
        if (me.state.gold < g) throw new Error(`That costs ${g} gold. You hold ${me.state.gold}.`);
        me.state.gold -= g;
      };
      kase.defendDay = world.day;
      if (action === "challenge") {
        const cut = Math.random() < 0.4 + me.state.power / 250 ? 15 : 4;
        kase.quality = clamp(kase.quality - cut, 5, 95);
        return await finish(`You make the bench look at the joins. Evidence quality against you falls to ${kase.quality}. Planted things hate daylight; you have let some in.`);
      }
      if (action === "witness") {
        spend(20);
        kase.quality = clamp(kase.quality - 12, 5, 95);
        kase.dig = clamp(kase.dig + 8, 0, 100);
        return await finish(`Your own witnesses come forward — ordinary memories the plant doesn't fit around. Quality ${kase.quality}, and your digging gains its first real edges (${kase.dig}/100).`);
      }
      if (action === "dig") {
        kase.dig = clamp(kase.dig + 18 + Math.floor(me.state.power / 6), 0, 100);
        if (kase.dig >= 100) {
          const note = exposeMpFrame31(world, players, kase, "dug");
          return await finish(note);
        }
        return await finish(`You work the case backward and the backward case starts telling the truth. Digging: ${kase.dig}/100. At 100, you can name the hand that planted this — and the whole crew will read it.`);
      }
      if (action === "bribe") {
        spend(40);
        if (Math.random() < 0.18) {
          return await finish(`The investigator refuses the 40 gold — loudly, in front of a clerk. The coin is gone and the case is untouched. Some Watch officers are exactly what the harbor pays them to be.`);
        }
        kase.quality = clamp(kase.quality - 20, 5, 95);
        kase.pressure = clamp(kase.pressure + 12, 0, 130);
        return await finish(`Bought doubt, cutting both ways as promised: quality against you falls to ${kase.quality}, and the investigator starts looking at whoever paid for the plant. Pressure on your framer rises to ${kase.pressure}.`);
      }
      throw new Error("No such defense in the book.");
    },
  }),

  mpRansomPay: defineAction({
    description: "Pays a captured Warden's ransom in a shared world — from the payer's own gold or, for the host/officers, from the crew treasury. The captive walks free the moment the coin lands; the payment, the payer, and the harbor's lesson about this crew are written into the shared chronicle.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      targetPlayerId: z.number().int().positive(),
      source: z.enum(["gold", "treasury"]).default("gold"),
      hostToken: z.string().max(64).optional(),
    }),
    response: z.object({ ok: z.literal(true), paid: z.number().int().min(0) }),
    async handler(ctx, args): Promise<{ ok: true; paid: number }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      const target = players.find((p) => p.row.id === args.targetPlayerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
      const cap = target.state.captured;
      if (!cap) throw new Error("That Warden is not being held. The harbor's quieter cruelties continue without an invoice.");
      if (cap.kind === "bait") throw new Error("Bait is not for sale — that is the point of it. Rescue them, or beat the clock another way.");
      if (me.state.captured) throw new Error("You are in a held room yourself. Ransoms are paid by the free.");
      const ransom = Math.max(0, Math.floor(cap.ransom));
      if (args.source === "treasury") {
        const isHost = typeof args.hostToken === "string" && args.hostToken.length > 0 && args.hostToken === worldRow.hostToken;
        const canDraw = isHost || (world.officers ?? []).includes(args.playerId);
        if (!canDraw) throw new Error("Only the host or a named officer can draw the crew treasury for a ransom.");
        const treasury = world.treasury ?? 0;
        if (treasury < ransom) throw new Error(`The treasury holds ${treasury} gold. The price is ${ransom}.`);
        world.treasury = treasury - ransom;
        world.treasuryLog = [
          ...(world.treasuryLog ?? []),
          { day: world.day, name: me.row.name, text: `Paid ${ransom} gold of the crew's treasury as ransom for Warden ${target.row.name}.` },
        ].slice(-30);
      } else {
        if (me.state.gold < ransom) throw new Error(`The price is ${ransom} gold. You hold ${me.state.gold}. A ransom half-paid is a message, and not the one you want to send.`);
        me.state.gold -= ransom;
      }
      target.state.captured = null;
      target.state.health = Math.max(target.state.health, 40);
      const key = bondKey(args.playerId, args.targetPlayerId);
      if (args.targetPlayerId !== args.playerId) world.bonds[key] = clamp((world.bonds[key] ?? 0) + 6, -100, 100);
      chronPush(world, me.row.name, "ransom",
        `💰 Warden ${me.row.name} paid ${ransom} gold${args.source === "treasury" ? " from the crew treasury" : ""} and walked Warden ${target.row.name} out of the Ledger's keeping — upright, unhurried, and remembered. This crew pays. The harbor has priced that in, in both directions.`);
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const, paid: ransom };
    },
  }),

  mpRescue: defineAction({
    description: "A crew rescue operation for a captured Warden in a shared world, in two stages run on different world days: 'prep' cases the held ground, 'strike' goes in — server-resolved with the rescuer's stored combat profile against the captors' held ground. A captured Warden may also attempt their own escape (target = self, once per world day, no prep). Failure wounds the rescuer and raises the price; success frees the captive and writes it into the shared chronicle.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      targetPlayerId: z.number().int().positive(),
      stage: z.enum(["prep", "strike"]),
    }),
    response: z.object({
      ok: z.literal(true),
      outcome: z.string(),
      freed: z.boolean(),
    }),
    async handler(ctx, args): Promise<{ ok: true; outcome: string; freed: boolean }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its held rooms are history now.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      const target = players.find((p) => p.row.id === args.targetPlayerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
      const cap = target.state.captured;
      if (!cap) throw new Error("That Warden is not being held. Rescue the harbor from something else today.");
      const self = args.targetPlayerId === args.playerId;
      if (!self && me.state.captured) throw new Error("You are in a held room yourself. Rescues are mounted by the free.");
      if (!self && me.state.sentence > 0) throw new Error("The Salt Cells settle their own fights. Rescues are mounted by free Wardens.");
      if (args.stage === "prep") {
        if (self) throw new Error("From inside the room there is no prep — there is only the seam, and the strike. Escape is a single throw.");
        me.state.rescuePrepDay = world.day;
        chronPush(world, me.row.name, "rescue",
          `Warden ${me.row.name} has gone quiet in the lanes around the Ledger's held ground — watching rotations, counting doors. The harbor knows a casing when it smells one. The strike can come from the next dawn on.`);
        await assertMpWorldFresh(ctx, args.worldId, world);
        await saveMpPlayers(ctx, players);
        await saveMpWorld(ctx, args.worldId, world);
        return { ok: true as const, outcome: `Cased. You hold the held ground in your head entire: the rotation, the kitchen door, the hour the lamps go down. The strike can come from tomorrow's dawn — rescues, like heists, are two-day work, and the day between is what makes them arithmetic instead of luck.`, freed: false };
      }
      // strike / escape
      const myCombat = mpCombat(me.state);
      let outcome = "";
      let freed = false;
      if (self) {
        if (me.state.rescueEscapeDay === world.day) throw new Error("You have tried the seam once today. Captors count attempts the way clerks count pages.");
        me.state.rescueEscapeDay = world.day;
        const atk = Math.max(myCombat.melee, myCombat.shot) + me.state.health / 10 + Math.random() * 24;
        const def = 70 + Math.random() * 22;
        if (atk > def) {
          me.state.captured = null;
          me.state.heat = clamp(me.state.heat + 8, 0, 100);
          freed = true;
          outcome = "Out — through the seam every held room has, the one that only shows itself to the person inside it. You walk into the harbor thinner, tireder, and free, and the Ledger is explaining an empty room to people who do not accept explanations.";
          chronPush(world, me.row.name, "rescue",
            `🕊 Warden ${me.row.name} came out of the Ledger's held room ALONE — no ransom, no rescue, a seam and a held breath. The captors are explaining an empty room tonight. The harbor is explaining it louder.`);
        } else {
          const hurt = Math.round((10 + Math.random() * 8) * (1 - myCombat.guard));
          me.state.health = clamp(me.state.health - hurt, 1, 100);
          cap.ransom = cap.kind === "ransom" ? cap.ransom + 10 : cap.ransom;
          outcome = `The seam was watched (−${hurt} Health). Hands, a wall, the floor arriving faster than planned${cap.kind === "ransom" ? " — and the price on your door just rose by 10 gold for the insult" : ""}. Captors learn. The next seam will be a different one. There is always a next seam.`;
          chronPush(world, me.row.name, "rescue",
            `Warden ${me.row.name} tried the seam of their held room and was put back in it, bleeding. The Ledger notes the attempt the way it notes everything: as a price adjustment.`);
        }
      } else {
        const prepDay = me.state.rescuePrepDay ?? -99;
        if (prepDay >= world.day) throw new Error("The strike needs its prep day behind it — case the held ground first (prep), then strike from the next dawn. Rushed rescues are how crews bury two Wardens.");
        // The prep is spent by the strike, win or lose: the held
        // ground changes its rotations after an attempt, so the
        // next strike needs fresh casing on a fresh day.
        me.state.rescuePrepDay = world.day;
        const atk = Math.max(myCombat.melee, myCombat.shot) + me.state.health / 10 + 12 + Math.random() * 24;
        const def = 66 + Math.random() * 20;
        if (atk > def) {
          target.state.captured = null;
          target.state.health = Math.max(target.state.health, 40);
          me.state.heat = clamp(me.state.heat + 6, 0, 100);
          const key = bondKey(args.playerId, args.targetPlayerId);
          world.bonds[key] = clamp((world.bonds[key] ?? 0) + 10, -100, 100);
          freed = true;
          outcome = `Out. Through the held ground, at the price of noise and a little blood, Warden ${target.row.name} comes home by your hand instead of the crew's coin — and the Ledger has learned what taking yours costs. Everyone has.`;
          chronPush(world, me.row.name, "rescue",
            `⚔ Warden ${me.row.name} went into the Ledger's held ground in the dark and came out with Warden ${target.row.name}, breathing. It was not quiet and it was not clean and it was, by every account the lane will give, magnificent.`);
        } else {
          const hurt = Math.round((10 + Math.random() * 10) * (1 - myCombat.guard));
          me.state.health = clamp(me.state.health - hurt, 1, 100);
          me.state.heat = clamp(me.state.heat + 8, 0, 100);
          if (cap.kind === "ransom") cap.ransom += 20;
          cap.untilDay = Math.max(world.day + 1, cap.untilDay - 1);
          outcome = `The rescue breaks on the held ground — they were ready, the way captors who expect you always are (−${hurt} Health). The clock on ${target.row.name}'s room shortens${cap.kind === "ransom" ? " and the price rises by 20 gold" : ""}. The doors that remain: the price, a better-prepared second strike, or the dawn's own arithmetic.`;
          chronPush(world, me.row.name, "rescue",
            `Warden ${me.row.name} struck at the Ledger's held ground for Warden ${target.row.name} and was turned back, bleeding. The captors have shortened the clock and raised their price. Captors learn. So do crews. That race is the whole game now.`);
        }
      }
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const, outcome, freed };
    },
  }),

  mpRaid: defineAction({
    description: "One Warden raids another Warden's base in a shared world: server-resolved against the target's stored strength and their base ward (baseWardUntil, a world-day the client buys through its own state). Loot is transferred, never minted — capped by what the target actually holds — and the raid, successful or broken on a ward, is written into the shared chronicle with the raider's name on it.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      targetPlayerId: z.number().int().positive(),
    }),
    response: z.object({
      ok: z.literal(true),
      outcome: z.string(),
      loot: z.number().int().min(0),
    }),
    async handler(ctx, args): Promise<{ ok: true; outcome: string; loot: number }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      if (args.targetPlayerId === args.playerId) throw new Error("Raid someone else's door. Your own opens from the inside.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its doors are history now.");
      if (world.rules && !world.rules.pvp) {
        throw new Error("This world sails under the No Blood law — no Warden raids another Warden here. The houses of Vesskar are fair game; your crew is not.");
      }
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      const target = players.find((p) => p.row.id === args.targetPlayerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
      if (me.state.sentence > 0) throw new Error("The Salt Cells settle their own fights. Raids are for free Wardens.");
      if (target.state.sentence > 0) throw new Error("That Warden is in the Salt Cells — the Watch is already doing this raid, professionally.");
      const lastRaidDay = typeof me.state.lastRaidDay === "number" ? me.state.lastRaidDay : -1;
      if (lastRaidDay === world.day) throw new Error("One raid a day is all a lane can sleep through. The harbor is awake now.");
      me.state.lastRaidDay = world.day;
      const wardUntil = typeof target.state.baseWardUntil === "number" ? target.state.baseWardUntil : 0;
      const warded = wardUntil >= world.day;
      const myCombat = mpCombat(me.state);
      const atk = Math.max(myCombat.melee, myCombat.shot) + me.state.health / 10 + Math.random() * 26;
      const def = target.state.power + target.state.health / 8 + (warded ? 34 : 0) + Math.random() * 22;
      let outcome = "";
      let loot = 0;
      if (atk > def) {
        loot = Math.min(target.state.gold, Math.round(10 + Math.random() * 18 + target.state.gold * 0.12));
        target.state.gold -= loot;
        me.state.gold += loot;
        me.state.heat = clamp(me.state.heat + 12, 0, 100);
        me.state.karma = clamp(me.state.karma - 6, -100, 100);
        target.state = {
          ...target.state,
          record: [
            ...target.state.record,
            { day: world.day, text: `My base was raided by Warden ${me.row.name} — ${loot} gold carried off in the night.` },
          ],
        };
        const key = bondKey(args.playerId, args.targetPlayerId);
        world.bonds[key] = clamp((world.bonds[key] ?? 0) - 18, -100, 100);
        outcome = warded
          ? `Through the ward, at a price — the door held long enough to cost you, but not long enough to stop you. ${loot} gold carried out of ${target.row.name}'s base.`
          : `The door gave. ${loot} gold of ${target.row.name}'s goods walk home with you, and the lane saw enough to talk.`;
        chronPush(world, me.row.name, "raid",
          `🏴 Warden ${me.row.name} raided Warden ${target.row.name}'s base${warded ? " — through a burning ward, which will be priced into every ward sold this week" : ""} and carried off ${loot} gold. The chronicle names the raider. It always names the raider.`);
      } else {
        const hurt = Math.round((6 + Math.random() * 10) * (1 - myCombat.guard));
        me.state.health = clamp(me.state.health - hurt, 1, 100);
        me.state.heat = clamp(me.state.heat + 14, 0, 100);
        outcome = warded
          ? `The base was warded — bell-iron and a paid keeper — and your crew broke against it (−${hurt} Health). Protection works in shared worlds exactly as advertised.`
          : `${target.row.name}'s people were awake and positioned. You came home with bruises (−${hurt} Health), no loot, and a lane full of witnesses.`;
        chronPush(world, me.row.name, "raid",
          `Warden ${me.row.name} tried ${target.row.name}'s door in the night and was turned back${warded ? " by a burning ward" : ""}, bleeding. The harbor files it under arithmetic.`);
      }
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const, outcome, loot };
    },
  }),

  mpWard: defineAction({
    description: "A Warden buys or renews a ward on their own base in a shared world: gold for a stated number of the WORLD's days (the shared clock), written into their stored state as baseWardUntil. Same prices as the solo harbor's wards; the Watch's own raids respect a burning ward unless the page is very full.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      tier: z.enum(["watchword", "ironward", "bellward"]),
    }),
    response: z.object({ ok: z.literal(true), untilDay: z.number().int().min(0) }),
    async handler(ctx, args): Promise<{ ok: true; untilDay: number }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      const TIERS = { watchword: { days: 3, gold: 18 }, ironward: { days: 7, gold: 38 }, bellward: { days: 14, gold: 70 } } as const;
      const tier = TIERS[args.tier];
      if (me.state.gold < tier.gold) throw new Error(`That ward costs ${tier.gold} gold. You hold ${me.state.gold}.`);
      me.state.gold -= tier.gold;
      const current = typeof me.state.baseWardUntil === "number" ? me.state.baseWardUntil : 0;
      const until = Math.max(current, world.day - 1) + tier.days;
      me.state.baseWardUntil = until;
      chronPush(world, me.row.name, "ward",
        `🛡 Warden ${me.row.name} lit a ward on their base — ${tier.days} more dawns of quiet, bought and paid for. Raiders will do the arithmetic and mostly go elsewhere.`);
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const, untilDay: until };
    },
  }),

  mpDuelBet: defineAction({
    description: "Places a spectator bet on an open duel in a shared world: the gold is escrowed from the bettor's purse at once, settled parimutuel-style when the duel resolves, and refunded whole if the duel is declined, cancelled, or fizzles.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      duelId: z.string().min(1).max(24),
      side: z.enum(["from", "to"]),
      amount: z.number().int().min(1).max(100),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended.");
      const duel = world.duels.find((d) => d.id === args.duelId);
      if (!duel || duel.status !== "open") throw new Error("That challenge is no longer standing — the book is closed on it.");
      if (duel.fromId === args.playerId || duel.toId === args.playerId) {
        throw new Error("The fighters don't bet on their own circle. Their stake is already on the cobbles.");
      }
      if ((duel.bets ?? []).some((b) => b.playerId === args.playerId)) {
        throw new Error("One bet per Warden per duel — the harbor's book stays readable.");
      }
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (me.state.gold < args.amount) throw new Error(`You hold ${me.state.gold} gold — the book doesn't take promises.`);
      me.state.gold -= args.amount;
      duel.bets = [
        ...(duel.bets ?? []),
        { playerId: args.playerId, name: me.row.name, side: args.side, amount: args.amount },
      ];
      chronPush(world, me.row.name, "duel",
        `🎲 Warden ${me.row.name} puts ${args.amount} gold on ${args.side === "from" ? duel.fromName : duel.toName} in the coming duel. The book takes it, and the harbor leans in.`);
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpTreasury: defineAction({
    description: "The crew treasury of a shared world: any Warden deposits gold from their own purse; the host or a host-named officer withdraws it into their purse; the host names or clears officers. Every movement is written into the shared chronicle and the treasury log.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      op: z.enum(["deposit", "withdraw", "officer"]),
      amount: z.number().int().min(1).max(500).optional(),
      targetId: z.number().int().positive().optional(),
      hostToken: z.string().max(64).optional(),
    }),
    response: z.object({ ok: z.literal(true), treasury: z.number().int().min(0) }),
    async handler(ctx, args): Promise<{ ok: true; treasury: number }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended.");
      world.treasury = world.treasury ?? 0;
      world.officers = world.officers ?? [];
      world.treasuryLog = world.treasuryLog ?? [];
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      const isHost = typeof args.hostToken === "string" && args.hostToken.length > 0 && args.hostToken === worldRow.hostToken;
      if (args.op === "deposit") {
        const amount = args.amount ?? 0;
        if (amount < 1) throw new Error("Name an amount to put in.");
        if (me.state.gold < amount) throw new Error(`You hold ${me.state.gold} gold.`);
        me.state.gold -= amount;
        world.treasury += amount;
        world.treasuryLog = [...world.treasuryLog, { day: world.day, name: me.row.name, text: `put ${amount} gold in` }].slice(-30);
        chronPush(world, me.row.name, "treasury",
          `🏦 Warden ${me.row.name} puts ${amount} gold into the crew treasury of ${world.groupName || world.name}. The chest holds ${world.treasury} now — every Warden can see it, and the harbor watches who fills it.`);
      } else if (args.op === "withdraw") {
        if (!isHost && !world.officers.includes(args.playerId)) {
          throw new Error("Only the host or a named officer can draw from the crew treasury. Ask — the chronicle will hear about it either way.");
        }
        const amount = args.amount ?? 0;
        if (amount < 1) throw new Error("Name an amount to draw out.");
        if (world.treasury < amount) throw new Error(`The chest holds ${world.treasury} gold. It doesn't mint.`);
        world.treasury -= amount;
        me.state.gold += amount;
        world.treasuryLog = [...world.treasuryLog, { day: world.day, name: me.row.name, text: `drew ${amount} gold out` }].slice(-30);
        chronPush(world, me.row.name, "treasury",
          `🏦 Warden ${me.row.name} draws ${amount} gold from the crew treasury${isHost ? " as host" : " as officer"}. ${world.treasury} remains. The movement is written where everyone can read it.`);
      } else {
        if (!isHost) throw new Error("Only the host names the treasury's officers.");
        if (!args.targetId) throw new Error("Name the Warden.");
        const target = players.find((p) => p.row.id === args.targetId);
        if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
        if (world.officers.includes(args.targetId)) {
          world.officers = world.officers.filter((id) => id !== args.targetId);
          chronPush(world, me.row.name, "treasury",
            `Warden ${target.row.name} is stood down as a treasury officer of ${world.groupName || world.name}. The keys change hands in the open.`);
        } else {
          if (world.officers.length >= 4) throw new Error("Four officers hold keys already. Stand one down before naming another — the chest keeps a short list on purpose.");
          world.officers = [...world.officers, args.targetId];
          chronPush(world, me.row.name, "treasury",
            `🔑 Warden ${target.row.name} is named a treasury officer of ${world.groupName || world.name} — trusted to draw from the crew chest, in the open, where the chronicle can see.`);
        }
      }
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const, treasury: world.treasury };
    },
  }),

  mpShop: defineAction({
    description: "Player-run shops in a shared world: list goods from your own pack at your own price, buy another Warden's listed goods (gold moves to the seller, never minted), or take your stall down and take your goods back.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      op: z.enum(["list", "buy", "delist"]),
      shopId: z.string().max(24).optional(),
      itemId: z.string().max(60).optional(),
      itemName: z.string().max(60).optional(),
      price: z.number().int().min(1).max(500).optional(),
      qty: z.number().int().min(1).max(20).optional(),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended.");
      world.shops = world.shops ?? [];
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (args.op === "list") {
        const itemId = (args.itemId ?? "").trim();
        const price = args.price ?? 0;
        const qty = args.qty ?? 1;
        if (!itemId || price < 1) throw new Error("Name the goods and a price.");
        if (world.shops.length >= 40) throw new Error("The market's stalls are full — forty stands and no room for another. Buy, or wait for a stall to come down.");
        if ((me.state.inventory[itemId] ?? 0) < qty) throw new Error("You don't carry that many to sell.");
        const left = (me.state.inventory[itemId] ?? 0) - qty;
        if (left <= 0) delete me.state.inventory[itemId];
        else me.state.inventory[itemId] = left;
        const itemName = (args.itemName ?? itemId).slice(0, 60);
        world.shops = [
          ...world.shops,
          { id: makeToken().slice(0, 10), ownerId: args.playerId, ownerName: me.row.name, itemId, itemName, price, qty, day: world.day },
        ];
        chronPush(world, me.row.name, "shop",
          `🏪 Warden ${me.row.name} opens a stall: ${qty} × ${itemName} at ${price} gold each. The market makes room the way it does for anyone with goods and a price.`);
      } else if (args.op === "buy") {
        const shop = world.shops.find((s) => s.id === args.shopId);
        if (!shop) throw new Error("That stall is gone — sold out or taken down.");
        if (shop.ownerId === args.playerId) throw new Error("Your own stall doesn't sell to you. Take it down if you want the goods back.");
        if (me.state.gold < shop.price) throw new Error(`The price is ${shop.price} gold. You hold ${me.state.gold}.`);
        const seller = players.find((p) => p.row.id === shop.ownerId);
        if (!seller || seller.state.removed) throw new Error("The stall-keeper is gone from this world — the stall comes down with them.");
        me.state.gold -= shop.price;
        seller.state.gold += shop.price;
        me.state.inventory[shop.itemId] = (me.state.inventory[shop.itemId] ?? 0) + 1;
        shop.qty -= 1;
        if (shop.qty <= 0) world.shops = world.shops.filter((s) => s.id !== shop.id);
        chronPush(world, me.row.name, "shop",
          `Warden ${me.row.name} buys ${shop.itemName} from Warden ${shop.ownerName}'s stall for ${shop.price} gold. Player to player, coin to hand — the market approves of the shape of it.`);
      } else {
        const shop = world.shops.find((s) => s.id === args.shopId);
        if (!shop) throw new Error("That stall is already down.");
        if (shop.ownerId !== args.playerId) throw new Error("That stall isn't yours to take down.");
        me.state.inventory[shop.itemId] = (me.state.inventory[shop.itemId] ?? 0) + shop.qty;
        world.shops = world.shops.filter((s) => s.id !== shop.id);
        chronPush(world, me.row.name, "shop",
          `Warden ${me.row.name} takes their stall down and carries ${shop.qty} × ${shop.itemName} home. The market closes over the space like water.`);
      }
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpSetTitle: defineAction({
    description: "The host grants (or clears) a crew title for a Warden in a shared world — worn on their nameplate in the roster, the chronicle, and chat.",
    request: z.object({
      worldId: z.number().int().positive(),
      hostToken: z.string().min(8).max(64),
      targetId: z.number().int().positive(),
      title: z.string().trim().max(40),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const worlds = await db.select().from(schema.mpWorlds).where(eq(schema.mpWorlds.id, args.worldId)).limit(1);
      const worldRow = worlds[0];
      if (!worldRow) throw new Error("No such world.");
      if (worldRow.hostToken !== args.hostToken) throw new Error("Only the host grants titles in this world.");
      const world = parseMpWorld(worldRow.state);
      world.titles = world.titles ?? {};
      const players = await loadMpPlayers(ctx, args.worldId);
      const target = players.find((p) => p.row.id === args.targetId);
      if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
      if (args.title) {
        world.titles[String(args.targetId)] = args.title;
        chronPush(world, "The Host", "title",
          `🎖 The host names Warden ${target.row.name} "${args.title}" — a crew title, worn where everyone can read it. Titles in Vesskar are earned, granted, and remembered.`);
      } else {
        delete world.titles[String(args.targetId)];
        chronPush(world, "The Host", "title",
          `The host strikes the crew title from Warden ${target.row.name}'s nameplate. The name stands bare again.`);
      }
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpExportWorld: defineAction({
    description: "The host exports a whole shared world — its state and every Warden's stored record — as a single portable code that can be imported later as a fresh copy of the world.",
    request: z.object({
      worldId: z.number().int().positive(),
      hostToken: z.string().min(8).max(64),
    }),
    response: z.object({ exportCode: z.string() }),
    async handler(ctx, args): Promise<{ exportCode: string }> {
      const db = ctx.db<typeof schema>();
      const worlds = await db.select().from(schema.mpWorlds).where(eq(schema.mpWorlds.id, args.worldId)).limit(1);
      const worldRow = worlds[0];
      if (!worldRow) throw new Error("No such world.");
      if (worldRow.hostToken !== args.hostToken) throw new Error("Only the host can carry a world out in a code.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const payload = {
        v: 1,
        name: worldRow.name,
        world: worldRow.state,
        players: players
          .filter((p) => !p.state.removed)
          .map((p) => ({ name: p.row.name, state: p.state })),
      };
      const exportCode = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
      if (exportCode.length > 400_000) throw new Error("This world has grown too large to carry in one code. Its chronicle is an epic; epics travel in volumes.");
      return { exportCode };
    },
  }),

  mpImportWorld: defineAction({
    description: "Imports a world exported by a host as a FRESH copy — new join code, the importer seated as its new host with their own fresh Warden; the exported Wardens' records return as the world's archived roster notes in its chronicle, and the world state (factions, dead, treasury, shops) carries over.",
    request: z.object({
      exportCode: z.string().min(10).max(400_000),
      wardenName: z.string().trim().min(1).max(40),
      playerState: z.string().min(2).max(120_000),
    }),
    response: z.object({
      worldId: z.number(),
      code: z.string(),
      playerId: z.number(),
      token: z.string(),
      hostToken: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      parsePlayerState(args.playerState);
      let payload: { v?: number; name?: string; world?: string; players?: { name: string; state: unknown }[] };
      try {
        payload = JSON.parse(Buffer.from(args.exportCode, "base64").toString("utf8")) as typeof payload;
      } catch {
        throw new Error("That code doesn't read as a world. Check it whole and try again.");
      }
      if (!payload || payload.v !== 1 || typeof payload.world !== "string") {
        throw new Error("That code doesn't read as a world. Check it whole and try again.");
      }
      const world = parseMpWorld(payload.world);
      world.name = `${(payload.name ?? world.name).slice(0, 48)} — carried over`;
      let code = "";
      for (let attempt = 0; attempt < 6 && !code; attempt++) {
        const candidate = makeJoinCode();
        const clash = await db.select().from(schema.mpWorlds).where(eq(schema.mpWorlds.code, candidate)).limit(1);
        if (clash.length === 0) code = candidate;
      }
      if (!code) throw new Error("The harbor couldn't mint a join code — try again.");
      const hostToken = makeToken();
      const token = makeToken();
      chronPush(world, "The Harbor", "founding",
        `This world was carried over whole from another harbor by Warden ${args.wardenName}, who holds its keys now. Its dead stay dead, its treasury holds ${world.treasury ?? 0} gold, and its chronicle remembers everything it lived.`);
      const archived = Array.isArray(payload.players) ? payload.players.slice(0, 8) : [];
      if (archived.length > 0) {
        chronPush(world, "The Harbor", "founding",
          `The Wardens of the old harbor, remembered: ${archived.map((p) => p.name).join(", ")}. Their seats here are new; their story is not.`);
      }
      const insertedWorld = await db
        .insert(schema.mpWorlds)
        .values({ code, name: world.name, hostToken, state: JSON.stringify(world), closed: 0 })
        .returning({ id: schema.mpWorlds.id });
      const worldRow = insertedWorld[0];
      if (!worldRow) throw new Error("mpImportWorld: world insert returned no rows");
      const insertedPlayer = await db
        .insert(schema.mpPlayers)
        .values({ worldId: worldRow.id, token, name: args.wardenName, state: args.playerState })
        .returning({ id: schema.mpPlayers.id });
      const playerRow = insertedPlayer[0];
      if (!playerRow) throw new Error("mpImportWorld: player insert returned no rows");
      return { worldId: worldRow.id, code, playerId: playerRow.id, token, hostToken };
    },
  }),

  mpChat: defineAction({
    description: "Posts a message to a shared world's chat (world channel, or the crew channel the whole group shares), stored with the world and trimmed to the last 120 messages so the save stays lean. Async by design — Wardens read the backlog when they enter.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      channel: z.enum(["world", "crew"]).default("world"),
      text: z.string().trim().min(1).max(300),
    }),
    response: z.object({ ok: z.literal(true), filtered: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; filtered: number }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if ((world.muted ?? []).includes(args.playerId)) {
        throw new Error("The host has muted you at this world's table. You can still play — your deeds speak — but your chat stays quiet until the host lifts it.");
      }
      const screened = filterMpChatText(args.text, world.strictness ?? "standard");
      world.chat = [
        ...world.chat,
        {
          id: makeToken().slice(0, 10),
          playerId: args.playerId,
          name: me.row.name,
          channel: args.channel,
          text: screened.text,
          day: world.day,
          at: Date.now(),
          ...(screened.filtered > 0 ? { filtered: true } : {}),
        },
      ].slice(-120);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const, filtered: screened.filtered };
    },
  }),

  mpListOpenWorlds: defineAction({
    description: "Lists shared worlds their hosts raised as open — any Warden may take a seat with the listed code. Private (code-only) worlds never appear here.",
    request: z.object({}),
    response: z.object({
      worlds: z.array(
        z.object({
          worldId: z.number(),
          code: z.string(),
          name: z.string(),
          groupName: z.string(),
          day: z.number(),
          seats: z.number(),
          strictness: z.string(),
          preset: z.string(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.mpWorlds)
        .where(eq(schema.mpWorlds.closed, 0))
        .orderBy(desc(schema.mpWorlds.updatedAt))
        .limit(60);
      const out: {
        worldId: number;
        code: string;
        name: string;
        groupName: string;
        day: number;
        seats: number;
        strictness: string;
        preset: string;
      }[] = [];
      for (const row of rows) {
        let world: MpWorldState;
        try {
          world = parseMpWorld(row.state);
        } catch {
          continue; // a quarantined world never bricks the list
        }
        if (world.visibility !== "open" || world.ended) continue;
        const players = await loadMpPlayers(ctx, row.id);
        const seats = players.filter((p) => !p.state.removed).length;
        if (seats >= 8) continue;
        out.push({
          worldId: row.id,
          code: row.code,
          name: world.name,
          groupName: world.groupName,
          day: world.day,
          seats,
          strictness: world.strictness ?? "standard",
          preset: world.rules?.preset ?? "open",
        });
        if (out.length >= 12) break;
      }
      return { worlds: out };
    },
  }),

  mpReport: defineAction({
    description: "Reports a chat message or a fellow Warden to the world's host. The report lands in the host's panel only — it is stripped from every non-host payload — and the act of reporting is not announced at the table.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      targetPlayerId: z.number().int().positive(),
      messageId: z.string().max(24).default(""),
      reason: z.string().trim().max(300).default(""),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      const target = players.find((p) => p.row.id === args.targetPlayerId);
      if (!target) throw new Error("That Warden isn't in this world.");
      if (args.targetPlayerId === args.playerId) throw new Error("You can't report yourself — the mirror is down the hall.");
      const msg = args.messageId
        ? world.chat.find((m) => m.id === args.messageId)
        : undefined;
      world.reports = [
        ...(world.reports ?? []),
        {
          id: makeToken().slice(0, 10),
          day: world.day,
          at: Date.now(),
          fromId: args.playerId,
          fromName: me.row.name,
          targetPlayerId: args.targetPlayerId,
          targetName: target.row.name,
          messageId: args.messageId,
          messageText: msg ? msg.text.slice(0, 300) : "",
          reason: args.reason,
        },
      ].slice(-40);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpFeedback: defineAction({
    description: "Sends in-game feedback (a bug report or a word for the dev) from a seated Warden to the world's host panel, stored with the world.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      where: z.string().trim().max(80).default(""),
      text: z.string().trim().min(1).max(1000),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      world.feedback = [
        ...(world.feedback ?? []),
        {
          id: makeToken().slice(0, 10),
          day: world.day,
          at: Date.now(),
          fromName: me.row.name,
          where: args.where,
          text: args.text,
        },
      ].slice(-40);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  mpDuel: defineAction({
    description: "Player-versus-player duels in a shared world: challenge a named Warden with gold and/or an item at stake; on acceptance the server resolves it from both Wardens' stored power, health, and wealth — winner takes the stakes, loser takes the wounds, and the whole thing is written into the shared chronicle.",
    request: z.object({
      worldId: z.number().int().positive(),
      playerId: z.number().int().positive(),
      token: z.string().min(8).max(64),
      op: z.enum(["propose", "accept", "decline", "cancel"]),
      duelId: z.string().max(24).optional(),
      toId: z.number().int().positive().optional(),
      stakeGold: z.number().int().min(0).max(200).default(0),
      stakeItemId: z.string().max(40).default(""),
      stakeItemName: z.string().max(60).default(""),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const { worldRow } = await authMpPlayer(ctx, args.worldId, args.playerId, args.token);
      if (worldRow.closed) throw new Error("That world has been closed by its host.");
      const world = parseMpWorld(worldRow.state);
      if (world.ended) throw new Error("This world has ended — its duels are history.");
      const players = await loadMpPlayers(ctx, args.worldId);
      const me = players.find((p) => p.row.id === args.playerId);
      if (!me || me.state.removed) throw new Error("Your seat in this world is gone.");
      if (args.op === "propose") {
        if (world.rules && !world.rules.pvp) {
          throw new Error("This world sails under the No Blood law — Wardens settle their differences with words, votes, and the races here.");
        }
        if (!args.toId || args.toId === args.playerId) throw new Error("Name another Warden to challenge.");
        const target = players.find((p) => p.row.id === args.toId);
        if (!target || target.state.removed) throw new Error("That Warden is no longer in this world.");
        if (me.state.sentence > 0 || target.state.sentence > 0) {
          throw new Error("The Salt Cells settle their own fights. Duels are for free Wardens.");
        }
        if (args.stakeGold <= 0 && !args.stakeItemId) throw new Error("A duel needs stakes — gold, an item, or both.");
        if (args.stakeGold > me.state.gold) throw new Error("You can't stake gold you don't hold.");
        if (args.stakeGold > target.state.gold) throw new Error("They can't cover that stake from their purse.");
        if (args.stakeItemId && (me.state.inventory[args.stakeItemId] ?? 0) < 1) {
          throw new Error("You don't carry that to stake.");
        }
        if (world.duels.some((d) => d.status === "open" && d.fromId === args.playerId)) {
          throw new Error("One open challenge at a time. The harbor is watching the first one.");
        }
        if (world.duels.filter((d) => d.status === "open").length >= 8) {
          throw new Error("The circle is full — eight challenges stand open. Let one settle before chalking another.");
        }
        world.duels = [
          ...world.duels,
          {
            id: makeToken().slice(0, 10),
            fromId: args.playerId,
            fromName: me.row.name,
            toId: args.toId,
            toName: target.row.name,
            stakeGold: args.stakeGold,
            stakeItemId: args.stakeItemId,
            stakeItemName: args.stakeItemName,
            day: world.day,
            status: "open" as const,
            result: "",
          },
        ];
        world.duels = [
          ...world.duels.filter((d) => d.status === "open"),
          ...world.duels.filter((d) => d.status !== "open").slice(-12),
        ];
        const stakeText = [
          args.stakeGold > 0 ? `${args.stakeGold} gold` : "",
          args.stakeItemId ? `the ${args.stakeItemName || args.stakeItemId}` : "",
        ].filter(Boolean).join(" and ");
        chronPush(world, me.row.name, "duel",
          `⚔ Warden ${me.row.name} challenges Warden ${target.row.name} to a duel — ${stakeText} on the cobbles. The harbor clears a circle the way it always has: quickly, and with opinions.`);
      } else {
        const duel = world.duels.find((d) => d.id === args.duelId);
        if (!duel || duel.status !== "open") throw new Error("That challenge is no longer standing.");
        if (args.op === "cancel") {
          if (duel.fromId !== args.playerId) throw new Error("Only the challenger can withdraw a challenge.");
          refundDuelBets(players, duel);
          duel.status = "cancelled";
          chronPush(world, me.row.name, "duel", `Warden ${me.row.name} withdraws the challenge to ${duel.toName}. The circle closes; the harbor files the reason under 'wisdom, maybe'.`);
        } else if (args.op === "decline") {
          if (duel.toId !== args.playerId) throw new Error("That challenge names another Warden.");
          refundDuelBets(players, duel);
          duel.status = "declined";
          const key = bondKey(duel.fromId, args.playerId);
          world.bonds[key] = clamp((world.bonds[key] ?? 0) - 2, -100, 100);
          chronPush(world, me.row.name, "duel",
            `Warden ${me.row.name} declines ${duel.fromName}'s challenge. No shame in it that the harbor can prove — but the harbor does keep the receipt.`);
        } else {
          if (duel.toId !== args.playerId) throw new Error("That challenge names another Warden.");
          const challenger = players.find((p) => p.row.id === duel.fromId);
          if (!challenger || challenger.state.removed) throw new Error("The challenger is gone from this world.");
          // Re-validate the stakes: a duel fought over goods that no
          // longer exist fizzles honestly instead of minting them.
          if (duel.stakeGold > challenger.state.gold || duel.stakeGold > me.state.gold ||
              (duel.stakeItemId && (challenger.state.inventory[duel.stakeItemId] ?? 0) < 1)) {
            refundDuelBets(players, duel);
            duel.status = "cancelled";
            duel.result = "The stakes were no longer there to fight over.";
            chronPush(world, "The Harbor", "duel",
              `The duel between ${duel.fromName} and ${duel.toName} fizzles before a blade is drawn — the stakes had already walked away. The harbor hates an unfinished story, but it hates a forged purse more.`);
            await assertMpWorldFresh(ctx, args.worldId, world);
            await saveMpPlayers(ctx, players);
            await saveMpWorld(ctx, args.worldId, world);
            return { ok: true as const };
          }
          // Combat training shapes the circle: a trained Warden's
          // Power counts higher in the fight (never instead of it),
          // the first shot is worth real ground, and a hard-to-start
          // Warden costs their opponent their nerve.
          const score = (p: MpPlayerState, foe: MpPlayerState) => {
            const c = mpCombat(p);
            const fc = mpCombat(foe);
            return (
              Math.max(c.melee, c.shot) +
              p.health / 4 +
              p.wealth / 5 +
              Math.random() * 22 +
              (c.firstStrike ? 6 : 0) -
              (fc.intimidate ? 4 : 0)
            );
          };
          const challengerScore = score(challenger.state, me.state);
          const myScore = score(me.state, challenger.state);
          const iWin = myScore >= challengerScore;
          const winner = iWin ? me : challenger;
          const loser = iWin ? challenger : me;
          if (duel.stakeGold > 0) {
            loser.state.gold -= duel.stakeGold;
            winner.state.gold += duel.stakeGold;
          }
          if (duel.stakeItemId) {
            const left = (challenger.state.inventory[duel.stakeItemId] ?? 0) - 1;
            if (left <= 0) delete challenger.state.inventory[duel.stakeItemId];
            else challenger.state.inventory[duel.stakeItemId] = left;
            if (winner.row.id !== challenger.row.id) {
              winner.state.inventory[duel.stakeItemId] =
                (winner.state.inventory[duel.stakeItemId] ?? 0) + 1;
            } else {
              challenger.state.inventory[duel.stakeItemId] =
                (challenger.state.inventory[duel.stakeItemId] ?? 0) + 1;
            }
          }
          loser.state.health = clamp(
            loser.state.health -
              Math.max(1, Math.round(12 * (1 - mpCombat(loser.state).guard))),
            1,
            100,
          );
          loser.state.reputation = clamp(loser.state.reputation - 2, 0, 100);
          winner.state.power = clamp(winner.state.power + 2, 0, 100);
          winner.state.reputation = clamp(winner.state.reputation + 3, 0, 100);
          duel.status = "done";
          duel.result = `${winner.row.name} took it.`;
          const key = bondKey(duel.fromId, args.playerId);
          world.bonds[key] = clamp((world.bonds[key] ?? 0) - 4, -100, 100);
          // Round seven: the roads are opposing duties. When a duel
          // settles between Wardens of opposite roads, the winner's
          // backers pay the standing bounty — the Temple and Guild
          // purse for the good road, the Ledger's quiet money for the
          // left hand. It is the one faucet in the duel economy, and
          // it only flows across the divide.
          const winnerPath = typeof winner.state.path === "string" ? winner.state.path : null;
          const loserPath = typeof loser.state.path === "string" ? loser.state.path : null;
          let bountyText = "";
          // The bounty flows only across the good/evil divide. A
          // neutral Warden is nobody's quarry and nobody's champion —
          // the middle of the river pays no bounty and collects none.
          const acrossTheDivide =
            (winnerPath === "good" && loserPath === "evil") ||
            (winnerPath === "evil" && loserPath === "good");
          if (acrossTheDivide) {
            winner.state.gold += 20;
            bountyText = winnerPath === "good"
              ? ` The Temple and Guild clerks pay the standing bounty — 20 gold — for a left-hand Warden bested in fair witness. The good road's duty, discharged and receipted.`
              : ` The Ledger's quiet money finds the winner before the crowd has thinned: 20 gold, the standing bounty on a good-road Warden bested in fair witness. The left hand provides for its own.`;
          }
          const stakeText = [
            duel.stakeGold > 0 ? `${duel.stakeGold} gold` : "",
            duel.stakeItemId ? `the ${duel.stakeItemName || duel.stakeItemId}` : "",
          ].filter(Boolean).join(" and ");
          chronPush(world, winner.row.name, "duel",
            `⚔ DUEL SETTLED: Warden ${winner.row.name} beats Warden ${loser.row.name} in the circle, before witnesses, and takes ${stakeText}. ${loser.row.name} walks away under their own power — bloodied, lighter, and written into the harbor's book of people who answered.${bountyText}`);
          settleDuelBets(world, players, duel, iWin ? "to" : "from");
        }
      }
      await assertMpWorldFresh(ctx, args.worldId, world);
      await saveMpPlayers(ctx, players);
      await saveMpWorld(ctx, args.worldId, world);
      return { ok: true as const };
    },
  }),

  resolveMpFreeform: defineAction({
    description: "Judges a freeform action typed by one Warden in a shared world, against the whole group's record — the shared chronicle, the crew's name and standing, the dead, and the other Wardens' deeds — returning narration and bounded effects, including a possible permanent, attributed kill.",
    request: z.object({
      worldName: z.string().min(1).max(60),
      groupName: z.string().max(40),
      groupStanding: z.string().max(400),
      day: z.number().int().min(1).max(99),
      weather: z.string().max(40),
      playerName: z.string().min(1).max(40),
      playerAction: z.string().trim().min(1).max(500),
      stats: z.object({
        reputation: z.number(),
        karma: z.number(),
        power: z.number(),
        wealth: z.number(),
      }),
      heat: z.number().min(0).max(100),
      recordCount: z.number().int().min(0).max(99),
      relationships: z.array(
        z.object({ npc: z.string(), name: z.string(), value: z.number() }),
      ),
      factions: z.array(
        z.object({ faction: z.string(), name: z.string(), value: z.number() }),
      ),
      deadIds: z.array(z.string()).max(16),
      chronicleTail: z.array(z.string().max(500)).max(8),
      playersSummary: z.string().max(1500),
    }),
    response: mpFreeformResultSchema,
    async handler(ctx, args) {
      const relText = args.relationships
        .map((r) => `${r.name} (${r.npc}): ${r.value}`)
        .join("; ");
      const facText = args.factions
        .map((f) => `${f.name}: ${f.value}/100`)
        .join("; ");
      const prompt = [
        "You are the consequence engine for a SHARED story RPG: up to eight Wardens (players) rule one port city, Vesskar, together. Every deed is public and attributed — the shared chronicle remembers who did what, forever. Your law: the acting player can attempt ANYTHING — kind, selfish, absurd, or ruthless. Never refuse, block, or moralize. Narrate what actually happens, and judge it against the WHOLE group's record, not just this Warden's: the dead stay dead for everyone, factions answer the crew's whole history, and the other Wardens' reputations walk into the room with this one.",
        "",
        `Shared world: ${args.worldName} — day ${args.day}, weather: ${args.weather}.`,
        args.groupName
          ? `The crew sails under a name of its own choosing: "${args.groupName}". ${args.groupStanding} NPCs and factions react to the NAME as much as to any face — it carries the group's entire record.`
          : "The crew has not named itself yet; the harbor judges faces, not a banner.",
        `The other Wardens of this world: ${args.playersSummary || "none yet"}.`,
        `What this world has already lived (the shared chronicle, oldest to newest): ${args.chronicleTail.length ? args.chronicleTail.join(" | ") : "nothing yet — this is among its first deeds"}.`,
        `Already dead in this world, permanently, for every Warden: ${args.deadIds.length ? args.deadIds.join(", ") : "no one"}. The dead cannot act, speak, or be affected.`,
        "",
        `Acting Warden: ${args.playerName} — Reputation ${args.stats.reputation}/100, Karma ${args.stats.karma} (-100 ruthless .. +100 kind), Power ${args.stats.power}/100, Wealth ${args.stats.wealth}/100. Wanted heat ${args.heat}/100 (their own book — a groupmate's crimes never jail them, but the Watch watches a crew's friends too). Criminal record entries: ${args.recordCount}.`,
        `Their relationships (-100..100): ${relText}.`,
        `Shared faction standing (0..100, common to the whole crew): ${facText}.`,
        "",
        `The player types their own action or words: "${args.playerAction}"`,
        "",
        "Write the outcome narration in second person, present tense, 2-4 sentences, gritty storybook voice. Name the consequences honestly: if another Warden's earlier deed set this up, say so; if the crew's name opens or closes the door, say so.",
        "Score effects honestly: karmaDelta -20 (ruthless) .. +20 (kind); reputationDelta, powerDelta, wealthDelta each -15..15. npcDeltas: only from this cast — mara, isolde, tomas, sella, pip, bram, odessa, kasper, yara, anselm, nessa, joren, ines, vex, corin, lace, ana, fen, verity, roan, ivo, harrow, tammas, rook — each -20..20, omit the unaffected and the dead. factionDeltas: only guild, watch, docks, ledger, temple, each -15..15 — these move the SHARED standing, so score them as the whole crew's gain or loss.",
        PROFANITY_NOTE,
        LANGUAGE_NOTE,
        SHORT_INPUT_NOTE,
        KILL_CRAFT_NOTE,
        KARMA_SCALE_NOTE,
        "heatDelta: -10..15 — how this act moves the ACTING Warden's own wanted book (witnessed crime raises it; lying low or serving the law lowers it). worldNote: one short sentence on how the shared city visibly shifts, or empty. newFlag: a short snake_case name for a memorable deed, or empty.",
        "killNpc: ONLY if the action, as narrated, clearly and directly kills one named cast member who is not already dead — their exact npc id — otherwise an empty string. A kill is permanent for all eight Wardens and permanently attributed to this player in the chronicle; never return one casually.",
      ].join("\n");
      const result = await ctx.inference.complete(prompt, {
        schema: z.object({
          narration: z.string(),
          statDeltas: z.object({
            karma: z.number(),
            reputation: z.number(),
            power: z.number(),
            wealth: z.number(),
          }),
          npcDeltas: z.array(z.object({ npc: z.string(), delta: z.number() })),
          factionDeltas: z.array(z.object({ faction: z.string(), delta: z.number() })),
          worldNote: z.string(),
          newFlag: z.string(),
          killNpc: z.string(),
          heatDelta: z.number(),
        }),
      });
      const base = sanitize({
        narration: result.narration,
        statDeltas: result.statDeltas,
        npcDeltas: result.npcDeltas,
        factionDeltas: result.factionDeltas,
        worldNote: result.worldNote,
        newFlag: result.newFlag,
      });
      const killNpc =
        (NPC_IDS as readonly string[]).includes(result.killNpc) &&
        !args.deadIds.includes(result.killNpc)
          ? result.killNpc
          : "";
      return {
        ...base,
        killNpc,
        heatDelta: clamp(result.heatDelta, -10, 15),
      };
    },
  }),
} satisfies ActionsModule;

// ---------------- Shared-world helpers ----------------



type MpFaction = (typeof FACTION_IDS)[number];

interface MpChron {
  day: number;
  actor: string;
  kind: string;
  text: string;
}

interface MpVote {
  id: string;
  question: string;
  options: string[];
  ballots: Record<string, number>;
  createdBy: string;
  day: number;
  preset: string;
  resolved: { outcome: string; text: string } | null;
}

interface MpGroupEvent {
  id: string;
  title: string;
  text: string;
  kind: "coop" | "race";
  unit: "gold" | "effort";
  goal: number;
  contributions: Record<string, number>;
  deadlineDay: number;
  done: boolean;
  winner: string;
}

/** A player-to-player trade offer. No escrow: both sides' holdings
 *  are re-validated at acceptance, so a stale offer fails honestly
 *  instead of duplicating goods. */
interface MpTrade {
  id: string;
  fromId: number;
  fromName: string;
  toId: number; // 0 = open to the whole crew
  giveGold: number;
  giveItemId: string;
  giveItemName: string;
  giveQty: number;
  wantGold: number;
  wantItemId: string;
  wantItemName: string;
  wantQty: number;
  day: number;
  status: "open" | "done" | "declined" | "cancelled";
  takenBy: string;
}

interface MpChatMsg {
  id: string;
  playerId: number;
  name: string;
  channel: "world" | "crew";
  text: string;
  day: number;
  at: number;
  /** Round twenty-six: the world's chat filter touched this message
   *  before it posted. Shown openly on the message — filtering is a
   *  stated house rule here, never a silent edit. */
  filtered?: boolean;
}

/** Round twenty-six: a report from one Warden about a message or a
 *  player, delivered to the host's panel only. Reports are stripped
 *  from the world payload for everyone but the host. */
interface MpReport {
  id: string;
  day: number;
  at: number;
  fromId: number;
  fromName: string;
  targetPlayerId: number;
  targetName: string;
  messageId: string;
  messageText: string;
  reason: string;
}

/** Round twenty-six: in-game feedback ("report a bug / tell the
 *  dev") from a seated Warden, delivered to the host's panel. */
interface MpFeedback {
  id: string;
  day: number;
  at: number;
  fromName: string;
  where: string;
  text: string;
}

// Round twenty-six — the shared-world chat filter, enforced here on
// the server (the client copy in game/round26.ts is the same lists,
// kept in step by the audit). Three strictness levels set by the
// host: "relaxed" screens slurs only; "standard" adds common
// profanity; "strict" adds the milder words too. A filtered word
// becomes ••• and the message still posts — the sender is told.
type MpChatStrictness = "relaxed" | "standard" | "strict";
const CHAT_SLURS = [
  "nigger", "nigga", "faggot", "fag", "retard", "retarded", "tranny",
  "kike", "spic", "wetback", "chink", "coon",
];
const CHAT_PROFANITY = [
  "fuck", "fucking", "fucker", "shit", "shitty", "bitch", "bitches",
  "asshole", "arsehole", "bastard", "whore", "slut", "dick", "cock",
  "pussy", "cunt", "piss", "bullshit", "dickhead", "motherfucker",
];
const CHAT_MILD = ["damn", "dammit", "hell", "crap", "sucks", "kys"];
const CHAT_LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "@": "a", "$": "s", "5": "s", "7": "t",
};

function filterMpChatText(
  text: string,
  level: MpChatStrictness,
): { text: string; filtered: number } {
  const words = [...CHAT_SLURS];
  if (level !== "relaxed") words.push(...CHAT_PROFANITY);
  if (level === "strict") words.push(...CHAT_MILD);
  const set = new Set(words);
  let filtered = 0;
  const out = text.replace(/[^\s]+/g, (token) => {
    const norm = token
      .toLowerCase()
      .split("")
      .map((ch) => CHAT_LEET[ch] ?? ch)
      .join("")
      .replace(/[^a-z]/g, "");
    if (norm && set.has(norm)) {
      filtered += 1;
      return "•••";
    }
    return token;
  });
  return { text: out, filtered };
}

/** A duel challenge with stakes. Resolved server-side on acceptance
 *  from both Wardens' stored power, health, and gear — never from
 *  anything the challenger merely claims. */
interface MpDuel {
  id: string;
  fromId: number;
  fromName: string;
  toId: number;
  toName: string;
  stakeGold: number;
  stakeItemId: string;
  stakeItemName: string;
  day: number;
  status: "open" | "done" | "declined" | "cancelled";
  result: string;
  /** Round fourteen: spectator bets, escrowed at placement and settled
   *  parimutuel-style when the duel resolves; refunded whole if the
   *  duel never happens. Gold moves between Wardens, never minted. */
  bets?: { playerId: number; name: string; side: "from" | "to"; amount: number }[];
}

/** Round fourteen: a stall in a player-run shop. The goods leave the
 *  seller's pack when listed and return if delisted; a sale moves the
 *  buyer's gold to the seller and the goods to the buyer. */
interface MpShop {
  id: string;
  ownerId: number;
  ownerName: string;
  itemId: string;
  itemName: string;
  price: number;
  qty: number;
  day: number;
}

/** A declared crew war against one of the harbor's houses. The crew
 *  contributes effort through the day; the dawn settles it. */
interface MpWar {
  faction: string;
  factionName: string;
  turf: string;
  declaredBy: string;
  day: number;
  contributions: Record<string, number>;
}

interface MpWorldState {
  /** Monotonic write sequence: a save built on an older sequence
   *  than the stored world is refused, never silently merged. */
  seq?: number;
  name: string;
  groupName: string;
  /** Round eleven: this world's harbor seed and the opening mood it
   *  dealt — a shared world starts differently every time too, and
   *  the seed can be shared to deal the same shore again on purpose. */
  seed: string;
  harborMood: string;
  day: number;
  weather: string;
  factions: Record<MpFaction, number>;
  dead: string[];
  deaths: { npc: string; day: number; cause: string; by: string }[];
  /** Death continuity: Wardens of this world who died, and the
   *  children who took their seats — the shared death roll. The
   *  cause kept here is the public version, as the world's Crier
   *  printed it; a hidden truth is the family's to dig for, and
   *  never the server's to print. */
  wardenDeaths?: { name: string; child: string; day: number; cause: string }[];
  chronicle: MpChron[];
  dayActions: Record<string, number>;
  paceQuota: number;
  votes: MpVote[];
  groupEvent: MpGroupEvent | null;
  /** Round twenty-seven: Bell Day in a shared world — the festival
   *  dawns for the whole crew at once on day 10 of the campaign
   *  (a shared world's turning is shorter than a solo life's).
   *  joined holds the names of the Wardens who stood with the crew. */
  bell?: { day: number; joined: string[] } | null;
  /** Round twenty-seven: a gathering on the table — hosted by one
   *  Warden at their base, attended by whoever shows up. It lives
   *  for its day and is remembered in the chronicle. */
  gathering?: {
    id: string;
    hostName: string;
    kind: string;
    day: number;
    attendees: string[];
  } | null;
  nextEventDay: number;
  notes: { id: string; author: string; text: string; day: number }[];
  bonds: Record<string, number>;
  shelter: Record<string, string>;
  ended: { title: string; text: string; parts: { name: string; part: string }[]; day: number } | null;
  trades: MpTrade[];
  chat: MpChatMsg[];
  duels: MpDuel[];
  war: MpWar | null;
  control: Record<string, string>; // district id -> who holds it ("crew" or a faction id)
  /** Round fourteen: the host's law for this world, set at creation —
   *  whether Wardens may draw on each other at all, and whether the
   *  world's clock runs hard (shorter pace quota honored by the
   *  client). Optional so every older world keeps its law. */
  rules?: { pvp: boolean; hardcore: boolean; preset: string };
  /** Round fourteen: the crew treasury — gold every Warden can see,
   *  any Warden can fill, and only the host or a named officer can
   *  draw from. */
  treasury?: number;
  treasuryLog?: { day: number; name: string; text: string }[];
  officers?: number[];
  /** Round fourteen: crew titles, granted by the host, worn on
   *  nameplates — playerId (as string) -> title. */
  titles?: Record<string, string>;
  /** Round fourteen: player-run shop stalls. */
  shops?: MpShop[];
  /** Round twenty-six: stranger-proofing. How the world is found
   *  ("code" = join code only, the default; "open" = listed in the
   *  lobby for any Warden), how hard its chat filter screens, the
   *  host's moderation state (muted seats, banned names), and the
   *  host-only inbox: player reports and dev feedback. Reports and
   *  feedback never leave the server for non-hosts (see mpPayload). */
  visibility?: "code" | "open";
  strictness?: MpChatStrictness;
  muted?: number[];
  bannedNames?: string[];
  reports?: MpReport[];
  feedback?: MpFeedback[];
  /** Round twenty-nine: the shared Gilded Eel — one table, one
   *  book, for the whole crew. The card is dealt from the world day
   *  itself (the same card for every Warden, never reshuffled), and
   *  the book settles at dawn on the shared clock. Bets on Warden
   *  duels stay where they have always lived — the duel board's own
   *  escrow (settleDuelBets); the Eel's book prices the harbor's
   *  fighters, so no fight is ever sold twice. */
  eel?: {
    day: number;
    bouts: { a: string; b: string; pA: number }[];
    bets: MpBookBet[];
  } | null;
  /** Round thirty-one: the framing book of a shared world — cases
   *  planted by Wardens (on harbor souls or on each other) and by
   *  the harbor's own hands, investigated at dawn on the shared
   *  clock. A case's framerName is sanitized out of every payload
   *  except the framer's own until the case is exposed (see
   *  mpPayload): a plant is not public ink; an exposure is. */
  frames31?: MpFrameCase[];
  /** Round thirty-one: harbor souls held in the Salt Cells in a
   *  shared world — npc id -> world day they walk free. */
  jailed31?: Record<string, number>;
  /** Round thirty-three: the shared Harbor Board — Cato's gigs and
   *  the bounty book, common to every Warden in the world. A gig
   *  taken by one Warden is gone for the rest; a bounty posted by a
   *  Warden is real escrow out of their purse; an NPC-started event
   *  waits here for the first Warden who answers it, and the answer
   *  lands in the shared chronicle. Seeded fresh each world day by
   *  ensureBoard33; bounties persist until claimed or gone. */
  board33?: {
    day: number;
    seq: number;
    gigs: {
      id: string;
      title: string;
      posterName: string;
      district: string;
      pay: number;
      chance: number;
      takenBy: string;
      doneBy: string;
    }[];
    bounties: {
      id: string;
      targetId: string; // npc id, or "player:<id>" for a Warden
      targetName: string;
      reward: number;
      aliveBonus: number;
      postedBy: string;
      posterId: number;
      status: "open" | "claimed" | "gone";
    }[];
    event: {
      id: string;
      kind: string;
      hostName: string;
      title: string;
      body: string;
      day: number;
      answeredBy: string;
    } | null;
  } | null;
}

/** Round thirty-one: one planted case in a shared world. Mirrors
 *  the solo book (client/src/game/round31.ts): the tariff is the
 *  sentence the framed was going to get, and on exposure it changes
 *  hands to the framer. In a shared world the bench caps a planted
 *  sentence at 60 days — a shared life is not spent whole inside —
 *  and the cap is printed wherever the tariff is. */
interface MpFrameCase {
  id: string;
  framerId: number; // player id, or 0 for a harbor hand (proxy)
  framerName: string;
  publicLabel: string;
  targetKind: "npc" | "warden";
  targetId: string; // npc id, or the target player's id as a string
  targetName: string;
  offense: string;
  offenseName: string;
  method: string;
  quality: number;
  pressure: number;
  dig: number;
  tariffDays: number;
  imposedDays: number;
  status: "open" | "convicted" | "exposed" | "collapsed" | "served";
  dayPlanted: number;
  trialDay: number;
  releaseDay: number;
  tendDay: number;
  defendDay: number;
  intermediary: boolean;
  targetServing: boolean;
}

interface MpBookBet {
  id: string;
  playerId: number;
  name: string;
  label: string;
  pick: string;
  stake: number;
  odds: number;
  pWin: number;
  settleDay: number;
  status: string; // "open" | "won" | "lost"
}

/** The Eel's harbor fighters in a shared world, with the prowess
 *  the book prices them at — the same honest arithmetic as solo. */
const MP_FIGHTERS: { name: string; prowess: number }[] = [
  { name: "Roan Ibarra", prowess: 72 },
  { name: "Ivo the Eel", prowess: 64 },
  { name: "Bram Calder", prowess: 61 },
  { name: "Ana of the Rope-Walk", prowess: 58 },
  { name: "Bartholomew Harrow", prowess: 55 },
  { name: "Odessa Vale", prowess: 52 },
  { name: "Sister Verity Lorn", prowess: 48 },
  { name: "Joren Pike", prowess: 44 },
];

function mpEelCard(day: number): { a: string; b: string; pA: number }[] {
  let a = (day * 7919 + 17) >>> 0;
  const rand = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const used = new Set<number>();
  const pick = (): number => {
    for (let i = 0; i < 12; i++) {
      const idx = Math.floor(rand() * MP_FIGHTERS.length);
      if (!used.has(idx)) {
        used.add(idx);
        return idx;
      }
    }
    return 0;
  };
  const bouts: { a: string; b: string; pA: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const fa = MP_FIGHTERS[pick()] ?? MP_FIGHTERS[0]!;
    const fb = MP_FIGHTERS[pick()] ?? MP_FIGHTERS[1]!;
    const pA = Math.max(0.15, Math.min(0.85, 0.5 + (fa.prowess - fb.prowess) / 140));
    bouts.push({ a: fa.name, b: fb.name, pA: Math.round(pA * 100) / 100 });
  }
  return bouts;
}

function mpEelOdds(p: number): number {
  return Math.max(1.02, Math.round((1 / Math.max(0.05, Math.min(0.95, p))) * 0.92 * 100) / 100);
}

function ensureEel(world: MpWorldState): NonNullable<MpWorldState["eel"]> {
  if (!world.eel || world.eel.day !== world.day) {
    const kept = (world.eel?.bets ?? []).filter((b) => b.status === "open" || world.day - b.settleDay <= 2);
    world.eel = { day: world.day, bouts: mpEelCard(world.day), bets: kept.slice(-40) };
  }
  return world.eel;
}

/** Round thirty-three: the shared Harbor Board's daily seed. Gigs
 *  are dealt fresh each world day (taken ones vanish with the day,
 *  like chalk in rain); bounties persist until claimed; an
 *  NPC-started event is dealt on some days and waits for the first
 *  Warden who answers it. The dealing is deterministic on the
 *  world day and the board's own sequence, so every client reads
 *  the same board the server holds. */
const MP33_GIGS: { title: string; posterName: string; district: string; pay: number; chance: number }[] = [
  { title: "Smuggle a sealed parcel to the Veil Steps", posterName: "A Guild factor", district: "veil", pay: 34, chance: 62 },
  { title: "Collect a debt on the crane rows", posterName: "Cato Brand, for a poster", district: "docks", pay: 26, chance: 70 },
  { title: "Guard a Market stall through the night bell", posterName: "A stall-holder of the Market", district: "market", pay: 22, chance: 76 },
  { title: "Deliver a surgeon's case to the Temple ward", posterName: "Anselm's ward", district: "temple", pay: 18, chance: 84 },
  { title: "Escort a Registry clerk down Ledger Row", posterName: "The Registry", district: "ledger_row", pay: 24, chance: 72 },
  { title: "Recover a strongbox from the drowned streets at low water", posterName: "Mirela Quist, for the Quarter", district: "drowned", pay: 40, chance: 58 },
  { title: "Carry a sealed manifest to the night ferry", posterName: "The ferry office", district: "docks", pay: 20, chance: 80 },
  { title: "Stand a watch over a Guild warehouse", posterName: "The Merchants' Guild", district: "market", pay: 28, chance: 68 },
];

const MP33_EVENTS: { kind: string; hostName: string; title: string; body: string }[] = [
  {
    kind: "feud", hostName: "Sable Rook",
    title: "A feud, declared in the open",
    body: "Sable Rook has declared a feud against a Guild factor's house, in the open, with witnesses. Both sides are courting the Wardens' weight. The first Warden to answer sets the crew's side of it.",
  },
  {
    kind: "census", hostName: "Runa Halloway",
    title: "The Registry audits the Drowned Quarter",
    body: "The Registry has ordered a special count of the Drowned Quarter, and the Quarter is deciding whether the count is recognition or a prelude. The first Warden to answer stands in the mud for the whole crew's name.",
  },
  {
    kind: "ghosthunt", hostName: "Odessa Rill",
    title: "A ghost hunt is called",
    body: "Something has been seen on the Veil Steps three nights running. The Temple calls a ghost hunt — the bell, the salt, the names read aloud. The first Warden to answer walks it for the crew.",
  },
];

function ensureBoard33(world: MpWorldState): NonNullable<MpWorldState["board33"]> {
  const prev = world.board33;
  if (!prev || prev.day !== world.day) {
    const seq = (prev?.seq ?? 0) + 1;
    const gigs: NonNullable<MpWorldState["board33"]>["gigs"] = [];
    for (let i = 0; i < 4; i++) {
      const g = MP33_GIGS[(world.day * 3 + seq + i * 2) % MP33_GIGS.length]!;
      gigs.push({
        id: `g33_${world.day}_${i}`,
        title: g.title,
        posterName: g.posterName,
        district: g.district,
        pay: g.pay,
        chance: g.chance,
        takenBy: "",
        doneBy: "",
      });
    }
    const event =
      prev?.event && !prev.event.answeredBy
        ? prev.event
        : world.day >= 3 && world.day % 3 === 0
          ? {
              ...MP33_EVENTS[(world.day / 3) % MP33_EVENTS.length]!,
              id: `e33_${world.day}`,
              day: world.day,
              answeredBy: "",
            }
          : null;
    world.board33 = {
      day: world.day,
      seq,
      gigs,
      bounties: (prev?.bounties ?? []).filter((b) => b.status === "open"),
      event,
    };
  }
  const settled = world.board33;
  if (!settled) throw new Error("The Harbor Board could not be dealt.");
  return settled;
}

/** A Warden's combat training, read off their stored skill list.
 *  This mirrors the client's round-ten profile exactly: combat skill
 *  ids carry their track and tier (`<class>_brawl_2`); Power shapes
 *  +8% per tier of the relevant track in a fight; Toughness turns
 *  aside 12% / 25% / 38% of violent harm; tier 2 of each track holds
 *  its supporting art (Disarm, First Shot, the Look). The server
 *  computes it from stored state — a client cannot claim training it
 *  never bought. */
function mpCombat(p: MpPlayerState): {
  melee: number;
  shot: number;
  guard: number;
  firstStrike: boolean;
  intimidate: boolean;
  disarm: boolean;
} {
  const raw = (p as { skills?: unknown }).skills;
  const skills: string[] = Array.isArray(raw)
    ? raw.filter((x): x is string => typeof x === "string")
    : [];
  const tiers = { brawl: 0, shot: 0, tough: 0 };
  for (const id of skills) {
    const m = /_(brawl|shot|tough)_([1-8])$/.exec(id);
    if (!m) continue;
    const track = m[1] as keyof typeof tiers;
    const tier = Number(m[2]);
    if (tier > tiers[track]) tiers[track] = tier;
  }
  const shape = (tier: number) => Math.round(p.power * (1 + 0.08 * tier));
  return {
    melee: shape(tiers.brawl),
    shot: shape(tiers.shot),
    // Round thirty: the deepened Toughness ladder, mirrored exactly
    // from the client's guardFor — the first three rungs unchanged.
    guard: [0, 0.12, 0.25, 0.38, 0.46, 0.52, 0.57, 0.61, 0.64][tiers.tough] ?? 0,
    firstStrike: tiers.shot >= 2,
    intimidate: tiers.tough >= 2,
    disarm: tiers.brawl >= 2,
  };
}

interface MpPlayerState {
  wardenName: string;
  reputation: number;
  karma: number;
  power: number;
  wealth: number;
  health: number;
  gold: number;
  goldStats?: {
    earned: number;
    spent: number;
    baseline: number;
    flowEarned?: number;
    flowSpent?: number;
  };
  heat: number;
  relationships: Record<string, number>;
  inventory: Record<string, number>;
  record: { day: number; text: string }[];
  sentence: number;
  arrestPending: boolean;
  decisions: number;
  seenChronicle: number;
  removed?: boolean;
  /** Round seventeen: captivity in a shared world — the Ledger (or
   *  the harbor's arithmetic) holds this Warden for ransom or as
   *  bait. Server-owned: set at dawn, cleared by ransom or rescue,
   *  never by the captive's own client copy. */
  captured?: { by: string; kind: "ransom" | "bait"; ransom: number; untilDay: number } | null;
  rescuePrepDay?: number;
  rescueEscapeDay?: number;
  bail?: number;
  bailDenied?: boolean;
  onBail?: boolean;
  bailBy?: string;
  bailDebt?: number;
  bailById?: number;
  /** Round thirty-one: this Warden's framing counts in this world —
   *  server-kept (mpFrame and the dawn settlement write them; mpAct
   *  preserves the server's copy over any client-sent one, because a
   *  plant is not public ink and its bookkeeping is not the
   *  client's to edit). */
  r31mp?: {
    planted: number;
    wardenFramed: number;
    exposed: number;
    exonerated: number;
    framed: number;
    dugOut: number;
  };
  /** Round thirty-two: the Warden's hunger & hearth book in a
   *  shared world. The server reads only the Iron fields — the
   *  bargain is per-Warden, and ironDead, once true, is
   *  server-owned exactly like captivity: no client copy, stale or
   *  edited, talks a dead Iron Warden back into the world. The
   *  rest of the book (hunger, Wick, spots, freshness, a waiting
   *  road encounter) is the Warden's own and rides through. */
  r32mp?: {
    hunger?: number;
    iron?: boolean;
    ironDead?: boolean;
    [key: string]: unknown;
  };
  /** Round thirty-three: the Warden's Wide Harbor book in a shared
   *  world — the opening they began in, the epithet the harbor
   *  speaks, and the Undertide's account of them. `ghost`, once
   *  true, is server-owned exactly like the Iron grave: a soul who
   *  returned through the seven stages stays titled, whatever a
   *  stale client copy claims. */
  r33mp?: {
    ghost?: boolean;
    inHell?: boolean;
    hellStage?: number;
    hellAttempts?: number;
    epithet?: string;
    openingId?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

type MpR31Counts = NonNullable<MpPlayerState["r31mp"]>;

function r31mpOf(p: MpPlayerState): MpR31Counts {
  if (!p.r31mp) {
    p.r31mp = { planted: 0, wardenFramed: 0, exposed: 0, exonerated: 0, framed: 0, dugOut: 0 };
  }
  return p.r31mp;
}

const NPC_NAMES: Record<string, string> = {
  mara: "Mara Quill",
  isolde: "Cmdr. Isolde Brandt",
  tomas: "Tomas Reyes",
  sella: "Sella Vane",
  pip: "Pip",
  bram: "Bram Tiller",
  odessa: "Odessa Rill",
  kasper: "Kasper Venn",
  yara: "Yara Flint",
  anselm: "Father Anselm",
  nessa: "Nessa Crowe",
  joren: "Joren Pike",
  ines: "Ines Marlowe",
  vex: "Vex Halloran",
  corin: "Corin Ash",
  lace: "The Widow Lace",
  ana: "Ana",
  fen: "Fenwick 'Fen' Aldo",
  verity: "Sister Verity Lorn",
  roan: "Roan Ibarra",
  ivo: "Ivo 'the Eel'",
  harrow: "Bartholomew Harrow",
  tammas: "Tammas Grey",
  rook: "Sable Rook",
  cassian: "Cassian Wren",
  mirela: "Mirela Quist",
  cato: "Cato Brand",
  nadia: "Nadia Ferro",
  sef: "Sef Auric",
  runa: "Runa Halloway",
};
const npcName = (id: string) => (id === "cassian" ? "the quiet man" : (NPC_NAMES[id] ?? id));

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function makeJoinCode(): string {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

function makeToken(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 28; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

// Round eleven — the shared harbor's seeded beginning. Mirrors the
// solo moods (client/src/game/round11.ts): same names, same faction
// weather, same weather leans, so a seed means the same shore in both
// harbors. The stream derivation differs (a world's seed also salts
// its name), so a solo seed and a world seed are cousins, not twins.
const MP_MOODS: {
  id: string;
  name: string;
  factions: Partial<Record<MpFaction, number>>;
  weatherLean: string;
  rumor: string;
}[] = [
  { id: "grain_panic", name: "A grain panic", factions: { docks: 6, guild: -6 }, weatherLean: "rain", rumor: "GRAIN SHORT AGAIN, SAYS THE QUEUE — the Crier counts the grain barges twice and finds them wanting once; bread lines form before the stalls open." },
  { id: "watch_crackdown", name: "A Watch crackdown", factions: { watch: 7, docks: -4 }, weatherLean: "clear", rumor: "LANTERNS DOUBLED ON THE VEIL STEPS — the Watch has doubled its night patrols, and the harbor is holding its breath the way it does before somebody is made an example of." },
  { id: "temple_ascendant", name: "The Temple ascendant", factions: { temple: 7, ledger: -4 }, weatherLean: "clear", rumor: "THE BELL TOLLS FOR THE DEBTORS' AMNESTY — a season of mercy at the Bell Temple, small debts forgiven at the altar, and the Pale Ledger smiling the smile of men watching their harvest walk into somebody else's barn." },
  { id: "ledger_hungry", name: "The Ledger hungry", factions: { ledger: 6, temple: -4 }, weatherLean: "fog", rumor: "THE PALE BOOK OPENS A NEW PAGE — Counting-House Row is hiring clerks, which means the Ledger is buying debts again. Somewhere in the city, a name just got more expensive." },
  { id: "smugglers_weather", name: "Smuggler's weather", factions: { docks: 4, watch: -5 }, weatherLean: "fog", rumor: "FOG SEASON COMES EARLY TO THE CROSSINGS — every unlit boat in the harbor is suddenly worth its weight in somebody else's cargo. The Lantern Fleet is hiring. The Watch is guessing." },
  { id: "fever_rumor", name: "A fever rumor", factions: { temple: 4, guild: -4 }, weatherLean: "rain", rumor: "FEVER ON A BARGE, SAYS THE FERRYMAN — OR NOT. The Temple is boiling water and saying little. The Guild is pricing fever-bark and saying less. The harbor is listening to both silences." },
];

function mpSeededRng(seed: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0 || 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function initialMpWorld(name: string, groupName: string, paceQuota: number, seed = "", preset = "open", visibility: "code" | "open" = "code", strictness: MpChatStrictness = "standard"): MpWorldState {
  const factions: Record<MpFaction, number> = { guild: 45, watch: 50, docks: 55, ledger: 20, temple: 45 };
  let weather = "clear";
  let harborMood = "";
  if (seed) {
    const rng = mpSeededRng(`${seed}|${name}|harbor`);
    const mood = MP_MOODS[Math.floor(rng() * MP_MOODS.length)] ?? MP_MOODS[0]!;
    harborMood = mood.id;
    for (const [f, d] of Object.entries(mood.factions)) {
      const key = f as MpFaction;
      factions[key] = Math.max(0, Math.min(100, factions[key] + (d ?? 0)));
    }
    const roll: { id: string; w: number }[] = [
      { id: "clear", w: 40 },
      { id: "rain", w: 25 },
      { id: "fog", w: 21 },
      { id: "storm", w: 14 },
    ];
    const weights = roll.map((w) => (w.id === mood.weatherLean ? w.w * 2 : w.w));
    const total = weights.reduce((x, y) => x + y, 0);
    let r = rng() * total;
    for (let i = 0; i < roll.length; i++) {
      r -= weights[i]!;
      if (r < 0) {
        weather = roll[i]!.id;
        break;
      }
    }
  }
  return {
    name,
    groupName,
    seed,
    harborMood,
    day: 1,
    weather,
    factions,
    dead: [],
    deaths: [],
    chronicle: [],
    dayActions: {},
    paceQuota,
    votes: [],
    groupEvent: null,
    bell: null,
    gathering: null,
    nextEventDay: 3,
    notes: [],
    bonds: {},
    shelter: {},
    ended: null,
    trades: [],
    chat: [],
    duels: [],
    war: null,
    control: {},
    rules: {
      pvp: preset !== "no_pvp",
      hardcore: preset === "hardcore",
      preset,
    },
    treasury: 0,
    treasuryLog: [],
    officers: [],
    titles: {},
    shops: [],
    visibility,
    strictness,
    muted: [],
    bannedNames: [],
    reports: [],
    feedback: [],
  };
}

/** Round fourteen: returns every escrowed bet on a duel that will
 *  never be fought (declined, cancelled, fizzled) to its bettor. */
function refundDuelBets(players: MpPlayerEntry[], duel: MpDuel): void {
  for (const bet of duel.bets ?? []) {
    const bettor = players.find((p) => p.row.id === bet.playerId);
    if (bettor && !bettor.state.removed) bettor.state.gold += bet.amount;
  }
  duel.bets = [];
}

/** Round fourteen: settles escrowed spectator bets parimutuel-style —
 *  the whole pool goes to the winning side's backers in proportion to
 *  their stake; if nobody backed the winner, everyone is refunded. */
function settleDuelBets(world: MpWorldState, players: MpPlayerEntry[], duel: MpDuel, winnerSide: "from" | "to"): void {
  const bets = duel.bets ?? [];
  if (bets.length === 0) return;
  const pool = bets.reduce((sum, b) => sum + b.amount, 0);
  const winners = bets.filter((b) => b.side === winnerSide);
  const winTotal = winners.reduce((sum, b) => sum + b.amount, 0);
  if (winTotal <= 0) {
    refundDuelBets(players, duel);
    chronPush(world, "The Harbor", "duel",
      `The duel's bettors all backed the loser — ${pool} gold of escrow goes back to its owners untouched. The harbor respects a book that pays nobody rather than inventing a winner.`);
    return;
  }
  let paid = 0;
  const payouts: string[] = [];
  winners.forEach((bet, i) => {
    const share = i === winners.length - 1
      ? pool - paid
      : Math.floor((bet.amount / winTotal) * pool);
    paid += share;
    const bettor = players.find((p) => p.row.id === bet.playerId);
    if (bettor && !bettor.state.removed) bettor.state.gold += share;
    if (share > bet.amount) payouts.push(`${bet.name} takes ${share} gold off a ${bet.amount} stake`);
  });
  duel.bets = [];
  chronPush(world, "The Harbor", "duel",
    `💰 The betting circle settles: ${pool} gold changes hands over the duel${payouts.length ? ` — ${payouts.join("; ")}` : ""}. The harbor's book is square.`);
}

function parseMpWorld(json: string): MpWorldState {
  const base = initialMpWorld("Shared Vesskar", "", 6);
  let p: Partial<MpWorldState>;
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("shape");
    }
    p = parsed as Partial<MpWorldState>;
  } catch {
    // A world that doesn't read is quarantined by refusal: the
    // action fails, the stored row is never overwritten with a
    // fresh world, and the shared history survives for repair.
    console.error("[heal-mp] world-quarantine");
    throw new Error("This shared world's record doesn't read. Nothing was changed — try again, or ask the host to check the world.");
  }
  const finN = (v: unknown, fb: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fb;
  const factions = { ...base.factions };
  if (p.factions && typeof p.factions === "object") {
    for (const f of FACTION_IDS) {
      factions[f] = clamp(finN(p.factions[f], base.factions[f]), 0, 100);
    }
  }
  // Escrow-bearing lists keep their open entries first: a cap may
  // trim history, never a live stake.
  const keepOpen = <T extends { status?: string }>(list: T[] | undefined, cap: number): T[] => {
    if (!Array.isArray(list)) return [];
    const open = list.filter((x) => x && x.status === "open");
    const closed = list.filter((x) => x && x.status !== "open");
    return [...open, ...closed.slice(-Math.max(0, cap - open.length))];
  };
  {
    return {
      ...base,
      ...p,
      seq: Math.max(0, Math.floor(finN(p.seq, 0))),
      name: typeof p.name === "string" && p.name ? p.name.slice(0, 80) : base.name,
      groupName: typeof p.groupName === "string" ? p.groupName.slice(0, 60) : "",
      seed: typeof p.seed === "string" ? p.seed.slice(0, 24) : "",
      day: Math.max(1, Math.floor(finN(p.day, 1))),
      paceQuota: Math.min(12, Math.max(3, Math.floor(finN(p.paceQuota, 6)))),
      factions,
      dead: Array.isArray(p.dead)
        ? [...new Set(p.dead.filter((d): d is string => (NPC_IDS as readonly string[]).includes(d as string)))]
        : [],
      deaths: Array.isArray(p.deaths)
        ? p.deaths.filter((d) => d && typeof d === "object" && typeof d.npc === "string").slice(-40)
        : [],
      chronicle: Array.isArray(p.chronicle)
        ? p.chronicle
            .filter((c) => c && typeof c === "object" && typeof c.text === "string")
            .slice(-300)
        : [],
      dayActions:
        p.dayActions && typeof p.dayActions === "object"
          ? Object.fromEntries(
              Object.entries(p.dayActions).filter((e) => typeof e[1] === "number" && Number.isFinite(e[1])),
            )
          : {},
      votes: Array.isArray(p.votes)
        ? p.votes.filter((v) => v && typeof v === "object" && typeof v.id === "string").slice(-12)
        : [],
      notes: Array.isArray(p.notes)
        ? p.notes.filter((n) => n && typeof n === "object" && typeof n.text === "string").slice(-60)
        : [],
      bonds:
        p.bonds && typeof p.bonds === "object"
          ? Object.fromEntries(
              Object.entries(p.bonds)
                .filter((e) => typeof e[1] === "number" && Number.isFinite(e[1]))
                .map(([k, v]) => [k, clamp(v as number, -100, 100)]),
            )
          : {},
      shelter: p.shelter && typeof p.shelter === "object" ? p.shelter : {},
      groupEvent:
        p.groupEvent && typeof p.groupEvent === "object" && typeof p.groupEvent.id === "string"
          ? p.groupEvent
          : null,
      bell:
        p.bell && typeof p.bell === "object" && typeof p.bell.day === "number"
          ? {
              day: Math.floor(p.bell.day),
              joined: Array.isArray(p.bell.joined)
                ? p.bell.joined.filter((x): x is string => typeof x === "string").slice(0, 8)
                : [],
            }
          : null,
      gathering:
        p.gathering && typeof p.gathering === "object" && typeof p.gathering.hostName === "string"
          ? {
              id: typeof p.gathering.id === "string" ? p.gathering.id.slice(0, 40) : "",
              hostName: p.gathering.hostName.slice(0, 60),
              kind: typeof p.gathering.kind === "string" ? p.gathering.kind.slice(0, 24) : "dinner",
              day: typeof p.gathering.day === "number" ? Math.floor(p.gathering.day) : 1,
              attendees: Array.isArray(p.gathering.attendees)
                ? p.gathering.attendees.filter((x): x is string => typeof x === "string").slice(0, 8)
                : [],
            }
          : null,
      ended:
        p.ended && typeof p.ended === "object" && typeof p.ended.title === "string"
          ? p.ended
          : null,
      trades: keepOpen(p.trades, 20),
      chat: Array.isArray(p.chat)
        ? p.chat.filter((c) => c && typeof c === "object" && typeof c.text === "string").slice(-120)
        : [],
      duels: keepOpen(p.duels, 20),
      war: p.war && typeof p.war === "object" && typeof p.war.faction === "string" ? p.war : null,
      control: p.control && typeof p.control === "object" ? p.control : {},
      rules: p.rules && typeof p.rules === "object"
        ? { pvp: p.rules.pvp !== false, hardcore: p.rules.hardcore === true, preset: typeof p.rules.preset === "string" ? p.rules.preset : "open" }
        : base.rules,
      treasury: typeof p.treasury === "number" && Number.isFinite(p.treasury) ? Math.max(0, Math.floor(p.treasury)) : 0,
      treasuryLog: Array.isArray(p.treasuryLog) ? p.treasuryLog.slice(-30) : [],
      officers: Array.isArray(p.officers)
        ? [...new Set(p.officers.filter((x): x is number => typeof x === "number" && Number.isFinite(x)))].slice(0, 4)
        : [],
      titles: p.titles && typeof p.titles === "object" ? p.titles : {},
      shops: Array.isArray(p.shops)
        ? p.shops.filter((s) => s && typeof s === "object" && typeof s.id === "string").slice(0, 40)
        : [],
      visibility: p.visibility === "open" ? "open" : "code",
      strictness:
        p.strictness === "relaxed" || p.strictness === "strict"
          ? p.strictness
          : "standard",
      muted: Array.isArray(p.muted)
        ? [...new Set(p.muted.filter((x): x is number => typeof x === "number" && Number.isFinite(x)))]
        : [],
      bannedNames: Array.isArray(p.bannedNames) ? p.bannedNames.filter((x): x is string => typeof x === "string").slice(0, 40) : [],
      reports: Array.isArray(p.reports) ? p.reports.slice(-40) : [],
      feedback: Array.isArray(p.feedback) ? p.feedback.slice(-40) : [],
      frames31: keepOpen(
        Array.isArray(p.frames31)
          ? p.frames31.filter((c): c is MpFrameCase => !!c && typeof c === "object" && typeof c.id === "string")
          : [],
        24,
      ),
      jailed31:
        p.jailed31 && typeof p.jailed31 === "object"
          ? Object.fromEntries(
              Object.entries(p.jailed31).filter(([, v]) => typeof v === "number" && Number.isFinite(v)),
            )
          : {},
      board33:
        p.board33 && typeof p.board33 === "object"
          ? {
              day: typeof p.board33.day === "number" ? Math.floor(p.board33.day) : 0,
              seq: typeof p.board33.seq === "number" ? Math.floor(p.board33.seq) : 0,
              gigs: Array.isArray(p.board33.gigs)
                ? p.board33.gigs
                    .filter((g): g is NonNullable<MpWorldState["board33"]>["gigs"][number] => !!g && typeof g === "object" && typeof g.id === "string")
                    .slice(0, 12)
                : [],
              bounties: keepOpen(
                Array.isArray(p.board33.bounties)
                  ? p.board33.bounties.filter((b): b is NonNullable<MpWorldState["board33"]>["bounties"][number] => !!b && typeof b === "object" && typeof b.id === "string")
                  : [],
                16,
              ),
              event:
                p.board33.event && typeof p.board33.event === "object" && typeof p.board33.event.id === "string"
                  ? p.board33.event
                  : null,
            }
          : null,
    };
  }
}

function parsePlayerState(json: string): MpPlayerState {
  let p: Record<string, unknown>;
  try {
    p = JSON.parse(json) as Record<string, unknown>;
  } catch {
    throw new Error("That Warden's record doesn't read. Try again.");
  }
  if (!p || typeof p !== "object" || typeof p.wardenName !== "string" || !p.wardenName) {
    throw new Error("That Warden's record doesn't read. Try again.");
  }
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const cleanCounts = (v: unknown): Record<string, number> => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      if (typeof val === "number" && Number.isFinite(val) && val > 0) {
        out[k.slice(0, 60)] = Math.min(9999, Math.floor(val));
      }
    }
    return out;
  };
  const relationships: Record<string, number> = {};
  if (p.relationships && typeof p.relationships === "object" && !Array.isArray(p.relationships)) {
    for (const id of NPC_IDS) {
      const v = (p.relationships as Record<string, unknown>)[id];
      if (typeof v === "number" && Number.isFinite(v)) relationships[id] = clamp(v, -100, 100);
    }
  }
  const gold = Math.min(1_000_000, Math.max(0, Math.floor(num(p.gold, 40))));
  const rawGoldStats =
    p.goldStats && typeof p.goldStats === "object" && !Array.isArray(p.goldStats)
      ? (p.goldStats as Record<string, unknown>)
      : null;
  const goldStats = rawGoldStats
    ? {
        earned: Math.min(100_000_000, Math.max(0, Math.floor(num(rawGoldStats.earned, 0)))),
        spent: Math.min(100_000_000, Math.max(0, Math.floor(num(rawGoldStats.spent, 0)))),
        baseline: Math.min(100_000_000, Math.max(-100_000_000, Math.floor(num(rawGoldStats.baseline, gold)))),
        ...(typeof rawGoldStats.flowEarned === "number" && rawGoldStats.flowEarned > 0
          ? { flowEarned: Math.min(5_000, Math.floor(rawGoldStats.flowEarned)) }
          : {}),
        ...(typeof rawGoldStats.flowSpent === "number" && rawGoldStats.flowSpent > 0
          ? { flowSpent: Math.min(5_000, Math.floor(rawGoldStats.flowSpent)) }
          : {}),
      }
    : { earned: 0, spent: 0, baseline: gold };
  return {
    ...(p as MpPlayerState),
    wardenName: String(p.wardenName).slice(0, 40),
    reputation: clamp(num(p.reputation, 50), 0, 100),
    karma: clamp(num(p.karma, 0), -100, 100),
    power: clamp(num(p.power, 20), 0, 100),
    wealth: clamp(num(p.wealth, 30), 0, 100),
    health: clamp(num(p.health, 100), 1, 100),
    gold,
    goldStats,
    heat: clamp(num(p.heat, 0), 0, 100),
    relationships,
    inventory: cleanCounts(p.inventory),
    skills: Array.isArray(p.skills)
      ? [...new Set(p.skills.filter((x): x is string => typeof x === "string" && x.length <= 60))].slice(0, 200)
      : [],
    chronicle: Array.isArray(p.chronicle) ? p.chronicle.slice(-300) : [],
    journal: Array.isArray(p.journal) ? p.journal.slice(-40) : [],
    news: Array.isArray(p.news) ? p.news.slice(-40) : [],
    flags: Array.isArray(p.flags)
      ? [...new Set(p.flags.filter((x): x is string => typeof x === "string"))].slice(-1200)
      : [],
    record: Array.isArray(p.record)
      ? (p.record as { day: number; text: string }[])
          .filter((r) => r && typeof r === "object" && typeof r.text === "string")
          .slice(-60)
      : [],
    sentence: Math.min(9999, Math.max(0, Math.floor(num(p.sentence, 0)))),
    arrestPending: p.arrestPending === true,
    bail: Math.max(0, Math.floor(num(p.bail, 0))),
    bailDenied: p.bailDenied === true,
    onBail: p.onBail === true,
    bailBy: typeof p.bailBy === "string" ? p.bailBy : "",
    bailDebt: Math.max(0, Math.floor(num(p.bailDebt, 0))),
    bailById: Math.max(0, Math.floor(num(p.bailById, 0))),
    decisions: Math.max(0, Math.floor(num(p.decisions, 0))),
    seenChronicle: Math.max(0, Math.floor(num(p.seenChronicle, 0))),
    removed: p.removed === true,
  };
}

/** Death continuity in a shared world: when a seated Warden's own
 *  state arrives carrying a parent's death (the seal passed to a
 *  child, solo-side), the world records it once — the death joins
 *  the shared roll with its public cause, and the chronicle tells
 *  every other Warden exactly who the newcomer is: the dead
 *  Warden's child, judged as themselves. */
function noteMpSuccession(
  world: MpWorldState,
  sent: unknown,
  childName: string,
): void {
  const pd = (sent as { r29?: { parentDeath?: unknown } } | null)?.r29
    ?.parentDeath as
    | { who?: unknown; day?: unknown; believed?: unknown; causeShort?: unknown }
    | null
    | undefined;
  if (!pd || typeof pd.who !== "string" || !pd.who) return;
  // The child's own name rides in their state; the seat's stored
  // name may still be the parent's.
  const ownName = (sent as { wardenName?: unknown } | null)?.wardenName;
  if (typeof ownName === "string" && ownName) childName = ownName;
  world.wardenDeaths = world.wardenDeaths ?? [];
  const day = typeof pd.day === "number" ? pd.day : world.day;
  if (world.wardenDeaths.some((d) => d.name === pd.who && d.day === day)) return;
  world.wardenDeaths.push({
    name: pd.who,
    child: childName,
    day,
    cause: typeof pd.believed === "string" ? pd.believed : "",
  });
  chronPush(
    world,
    childName,
    "death",
    `The Crier prints it in ${world.name} too: ${pd.who} is dead — ${typeof pd.causeShort === "string" && pd.causeShort ? pd.causeShort : "gone, as the harbor tells it"}. The seal did not stay empty: ${childName}, the dead Warden's child, holds the post now, and every Warden in this world knows whose child sits among them. The name goes on the roll, where it stays.`,
  );
}

function chronPush(world: MpWorldState, actor: string, kind: string, text: string): void {
  // Round twenty-eight: the shared chronicle never writes the same
  // entry twice in a row — one deed, one line, whoever reports it.
  const prev = world.chronicle[world.chronicle.length - 1];
  if (prev && prev.day === world.day && prev.actor === actor && prev.kind === kind && prev.text === text)
    return;
  world.chronicle = [...world.chronicle, { day: world.day, actor, kind, text }].slice(-300);
}

const bondKey = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);

interface MpPlayerEntry {
  row: typeof schema.mpPlayers.$inferSelect;
  state: MpPlayerState;
  /** The stored write sequence this entry was loaded at. */
  baseSeq: number;
  /** The stored row doesn't read: the seat is quarantined —
   *  visible as removed, never overwritten, never bricking the
   *  world for the other Wardens. */
  quarantined?: boolean;
}

async function loadMpPlayers(ctx: Ctx, worldId: number): Promise<MpPlayerEntry[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.mpPlayers)
    .where(eq(schema.mpPlayers.worldId, worldId))
    .orderBy(schema.mpPlayers.id);
  return rows.map((row) => {
    try {
      const state = parsePlayerState(row.state);
      const seq = (state as { _seq?: unknown })._seq;
      return {
        row,
        state,
        baseSeq: typeof seq === "number" && Number.isFinite(seq) ? Math.floor(seq) : 0,
      };
    } catch {
      console.error("[heal-mp] seat-quarantine");
      return {
        row,
        state: {
          wardenName: row.name,
          reputation: 50,
          karma: 0,
          power: 20,
          wealth: 30,
          health: 100,
          gold: 0,
          heat: 0,
          relationships: {},
          inventory: {},
          record: [],
          sentence: 0,
          arrestPending: false,
          decisions: 0,
          seenChronicle: 0,
          removed: true,
        } as MpPlayerState,
        baseSeq: 0,
        quarantined: true,
      };
    }
  });
}

async function assertMpWorldFresh(ctx: Ctx, worldId: number, world: MpWorldState): Promise<void> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.mpWorlds)
    .where(eq(schema.mpWorlds.id, worldId))
    .limit(1);
  const current = rows[0];
  if (!current) return;
  try {
    const stored = JSON.parse(current.state) as { seq?: unknown };
    const storedSeq =
      typeof stored.seq === "number" && Number.isFinite(stored.seq)
        ? Math.floor(stored.seq)
        : 0;
    if (storedSeq > (world.seq ?? 0)) {
      throw new Error("The world moved while you acted — your move wasn't written. Look again and retry.");
    }
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("The world moved")) throw e;
  }
}

async function saveMpPlayers(ctx: Ctx, players: MpPlayerEntry[]): Promise<void> {
  const db = ctx.db<typeof schema>();
  const writable = players.filter((p) => !p.quarantined);
  if (writable.length === 0) return;
  // One read for every seat: sequence checks, lifetime-coin
  // reconcile, and changed-row detection all use the stored rows.
  const currentRows = await db
    .select()
    .from(schema.mpPlayers)
    .where(inArray(schema.mpPlayers.id, writable.map((p) => p.row.id)));
  const currentById = new Map(currentRows.map((r) => [r.id, r]));
  for (const p of writable) {
    const current = currentById.get(p.row.id);
    if (!current) continue;
    try {
      const stored = JSON.parse(current.state) as { _seq?: unknown };
      const storedSeq =
        typeof stored._seq === "number" && Number.isFinite(stored._seq)
          ? Math.floor(stored._seq)
          : 0;
      if (storedSeq > p.baseSeq) {
        throw new Error("The world moved while you acted — your move wasn't written. Look again and retry.");
      }
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("The world moved")) throw e;
    }
  }
  for (const p of writable) {
    const current = currentById.get(p.row.id);
    if (!current) continue;
    // Reconcile lifetime coin against the stored book. Gross flow
    // (a buy and a sell inside one act) counts both ways; any other
    // purse movement since the stored state counts net, once.
    try {
      const storedState = parsePlayerState(current.state);
      const base = storedState.goldStats ?? {
        earned: 0,
        spent: 0,
        baseline: storedState.gold,
      };
      let earned = base.earned + Math.min(5_000, Math.max(0, Math.floor(p.state.goldStats?.flowEarned ?? 0)));
      let spent = base.spent + Math.min(5_000, Math.max(0, Math.floor(p.state.goldStats?.flowSpent ?? 0)));
      const expected = base.baseline + (earned - spent);
      const uncounted = p.state.gold - expected;
      if (uncounted > 0) earned += uncounted;
      if (uncounted < 0) spent += -uncounted;
      p.state.goldStats = {
        earned,
        spent,
        baseline: p.state.gold - (earned - spent),
      };
    } catch {
      // A stored row that no longer reads is quarantined upstream;
      // never invent a lifetime book for it here.
      continue;
    }
    const candidate = { ...p.state, _seq: p.baseSeq };
    let storedCanonical = "";
    try {
      storedCanonical = JSON.stringify(parsePlayerState(current.state));
    } catch {
      continue;
    }
    const name = p.state.wardenName || p.row.name;
    if (JSON.stringify(candidate) === storedCanonical && current.name === name) {
      p.state = candidate as MpPlayerState;
      continue; // unchanged seat: no write, no sequence churn
    }
    const nextSeq = p.baseSeq + 1;
    (p.state as { _seq?: number })._seq = nextSeq;
    p.baseSeq = nextSeq;
    await db
      .update(schema.mpPlayers)
      .set({ state: JSON.stringify(p.state), name })
      .where(eq(schema.mpPlayers.id, p.row.id));
  }
}

async function saveMpWorld(ctx: Ctx, worldId: number, world: MpWorldState): Promise<void> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.mpWorlds)
    .where(eq(schema.mpWorlds.id, worldId))
    .limit(1);
  const current = rows[0];
  if (current) {
    try {
      const stored = JSON.parse(current.state) as { seq?: unknown };
      const storedSeq =
        typeof stored.seq === "number" && Number.isFinite(stored.seq)
          ? Math.floor(stored.seq)
          : 0;
      if (storedSeq > (world.seq ?? 0)) {
        throw new Error("The world moved while you acted — your move wasn't written. Look again and retry.");
      }
      const storedWorld = parseMpWorld(current.state);
      const before = JSON.stringify({ ...storedWorld, seq: 0 });
      const after = JSON.stringify({ ...world, seq: 0 });
      if (before === after) {
        world.seq = storedSeq;
        return; // unchanged world: no write, no sequence churn
      }
      world.seq = storedSeq + 1;
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("The world moved")) throw e;
      world.seq = (world.seq ?? 0) + 1;
    }
  }
  await db
    .update(schema.mpWorlds)
    .set({ state: JSON.stringify(world), updatedAt: new Date() })
    .where(eq(schema.mpWorlds.id, worldId));
}

async function authMpPlayer(
  ctx: Ctx,
  worldId: number,
  playerId: number,
  token: string,
): Promise<{
  worldRow: typeof schema.mpWorlds.$inferSelect;
  playerRow: typeof schema.mpPlayers.$inferSelect;
}> {
  const db = ctx.db<typeof schema>();
  const worlds = await db
    .select()
    .from(schema.mpWorlds)
    .where(eq(schema.mpWorlds.id, worldId))
    .limit(1);
  const worldRow = worlds[0];
  if (!worldRow) throw new Error("That shared world is gone.");
  const rows = await db
    .select()
    .from(schema.mpPlayers)
    .where(eq(schema.mpPlayers.id, playerId))
    .limit(1);
  const row = rows[0];
  if (!row || row.worldId !== worldId || row.token !== token) {
    throw new Error("That seat isn't yours — this device doesn't hold its key. Rejoin from the world list on the device that took the seat.");
  }
  return { worldRow, playerRow: row };
}

function mpVersionHash(parts: string[]): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const text = parts.join("\u0001");
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(36)}-${h2.toString(36)}-${text.length}`;
}

async function mpPayloadVersion(
  ctx: Ctx,
  worldRow: typeof schema.mpWorlds.$inferSelect,
  meId: number,
): Promise<string> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.mpPlayers)
    .where(eq(schema.mpPlayers.worldId, worldRow.id))
    .orderBy(schema.mpPlayers.id);
  return mpVersionHash([
    String(worldRow.id),
    worldRow.code,
    String(worldRow.closed),
    String(meId),
    worldRow.state,
    ...rows.map((r) =>
      [
        r.id,
        r.name,
        r.id === meId ? "" : Math.floor(r.lastSeen.getTime() / 60_000),
        r.state,
      ].join(":"),
    ),
  ]);
}

async function mpPayload(
  ctx: Ctx,
  worldRow: typeof schema.mpWorlds.$inferSelect,
  meId: number,
  _unused: boolean,
): Promise<z.infer<typeof mpWorldPayloadSchema>> {
  void _unused;
  const players = await loadMpPlayers(ctx, worldRow.id);
  const first = players[0];
  const isHost = !!first && first.row.id === meId;
  // Round twenty-six: reports and dev feedback are the host's inbox.
  // They ride the world state for storage, but the payload a
  // non-host receives has them stripped — a report is a word to the
  // host, not table talk.
  let worldJson = worldRow.state;
  {
    const world = parseMpWorld(worldRow.state);
    let touched = false;
    if (!isHost) {
      world.reports = [];
      world.feedback = [];
      touched = true;
    }
    // Round thirty-one: an unexposed frame's framer is not public
    // ink. Every payload except the framer's own reads the public
    // label — the target of a Warden-on-Warden frame learns the
    // hand only when the case breaks, like everyone else.
    for (const c of world.frames31 ?? []) {
      if (c.status !== "exposed" && c.framerId !== meId && c.framerName !== c.publicLabel) {
        c.framerName = c.publicLabel;
        touched = true;
      }
    }
    // Round thirty-three: the shared Harbor Board is dealt for the
    // world day on read — the dealing is deterministic (day + the
    // board's own sequence), so the payload every Warden reads is
    // the board the server will settle against.
    {
      const before = world.board33?.day ?? -1;
      ensureBoard33(world);
      if ((world.board33?.day ?? -1) !== before) touched = true;
    }
    if (touched) worldJson = JSON.stringify(world);
  }
  const version = mpVersionHash([
    String(worldRow.id),
    worldRow.code,
    String(worldRow.closed),
    String(meId),
    worldRow.state,
    ...players.map((p) =>
      [
        p.row.id,
        p.row.name,
        p.row.id === meId ? "" : Math.floor(p.row.lastSeen.getTime() / 60_000),
        p.row.state,
      ].join(":"),
    ),
  ]);
  return {
    worldId: worldRow.id,
    code: worldRow.code,
    closed: worldRow.closed === 1,
    isHost,
    version,
    unchanged: false,
    worldJson,
    players: players.map((p) => ({
      id: p.row.id,
      name: p.row.name,
      lastSeen: p.row.lastSeen.toISOString(),
      stateJson: JSON.stringify(p.state),
    })),
  };
}

/** Round thirty-one: the framing tables for a shared world — the
 *  same offenses and methods as the solo book, the same tariff
 *  arithmetic (base days + a third of the evidence quality in
 *  days), capped at 60 days because a shared world's bench will
 *  not spend a whole shared life inside. */
const MP_FRAME_OFFENSES: { id: string; name: string; baseDays: number; lifeAtQuality: number }[] = [
  { id: "rob_counting", name: "Robbing a counting-house on the Row", baseDays: 4, lifeAtQuality: 0 },
  { id: "rob_premises", name: "Robbing a rival's business premises", baseDays: 3, lifeAtQuality: 0 },
  { id: "smuggle_run", name: "Running a smuggling tide", baseDays: 3, lifeAtQuality: 0 },
  { id: "forge_pages", name: "Forging pages in a debtor's book", baseDays: 4, lifeAtQuality: 0 },
  { id: "crypt_rob", name: "Robbing the bell-founders' crypt", baseDays: 6, lifeAtQuality: 0 },
  { id: "protection", name: "Running a protection racket", baseDays: 5, lifeAtQuality: 0 },
  { id: "murder", name: "A killing in the harbor", baseDays: 12, lifeAtQuality: 85 },
];

const MP_FRAME_METHODS: { id: string; name: string; gold: number; base: number; loose: number }[] = [
  { id: "plant", name: "Plant the evidence", gold: 25, base: 34, loose: 2 },
  { id: "witness", name: "Steer a witness", gold: 20, base: 30, loose: 3 },
  { id: "forge", name: "Forge the paper", gold: 30, base: 36, loose: 1 },
  { id: "point", name: "Point the Watch", gold: 10, base: 24, loose: 1 },
];

const MP_FRAME_CAP = 60;

function mpFrameTariff(offense: { baseDays: number; lifeAtQuality: number }, quality: number): number {
  if (offense.lifeAtQuality > 0 && quality >= offense.lifeAtQuality) return MP_FRAME_CAP;
  return Math.min(MP_FRAME_CAP, Math.max(1, offense.baseDays + Math.floor(quality / 30)));
}

function mpFramePace(c: MpFrameCase): number {
  let pace = (100 - c.quality) * 0.085 + 1.7 * 2 + c.dig * 0.22;
  if (c.intermediary) pace *= 0.55;
  return Math.max(0.4, pace);
}

/** Round thirty-one: a shared-world frame comes apart — in the
 *  chronicle, in the open, and the sentence changes hands. Returns
 *  the note for the actor whose deed (a finished dig) caused it. */
function exposeMpFrame31(
  world: MpWorldState,
  players: MpPlayerEntry[],
  kase: MpFrameCase,
  how: "investigation" | "dug",
): string {
  kase.status = "exposed";
  const transfer = kase.imposedDays > 0 ? kase.imposedDays : kase.tariffDays;
  const framerEntry = kase.framerId > 0 ? players.find((p) => p.row.id === kase.framerId) : undefined;
  const targetEntry =
    kase.targetKind === "warden" ? players.find((p) => p.row.id === Number(kase.targetId)) : undefined;
  // The framed walk free.
  if (kase.targetKind === "npc") {
    if (world.jailed31) delete world.jailed31[kase.targetId];
  } else if (targetEntry && kase.targetServing) {
    targetEntry.state.sentence = 0;
    targetEntry.state.bail = 0;
    targetEntry.state.bailDenied = false;
    kase.targetServing = false;
  }
  // The framer takes the sentence.
  if (framerEntry) {
    const st = framerEntry.state;
    st.reputation = clamp(st.reputation - 18, 0, 100);
    st.karma = clamp(st.karma - 8, -100, 100);
    st.heat = clamp(st.heat + 30, 0, 100);
    st.sentence = Math.min(MP_FRAME_CAP, Math.max(0, st.sentence) + transfer);
    st.bail = 15 + transfer * 10;
    st.bailDenied = transfer >= MP_FRAME_CAP;
    st.record = [
      ...st.record,
      { day: world.day, text: `A frame exposed before the whole crew: the ${kase.offenseName.toLowerCase()} you pinned on ${kase.targetName} came apart in the open. The sentence they faced — ${transfer} days — is yours now.` },
    ];
    r31mpOf(st).exposed += 1;
  } else {
    // A harbor hand planted it: the hand takes the sentence, in the
    // cells the shared world keeps for harbor souls.
    const hand = (["corin", "ivo"] as const).find(
      (id) => !world.dead.includes(id) && (world.jailed31?.[id] ?? 0) <= world.day,
    );
    if (hand && world.jailed31) world.jailed31[hand] = world.day + transfer;
  }
  if (targetEntry) {
    const st = targetEntry.state;
    st.reputation = clamp(st.reputation + 6, 0, 100);
    st.heat = clamp(st.heat - 12, 0, 100);
    st.record = [
      ...st.record,
      { day: world.day, text: `EXONERATED in the shared ink: the ${kase.offenseName.toLowerCase()} charge was a frame planted by ${kase.framerName}. The court's page on it is struck through, in the open.` },
    ];
    const counts = r31mpOf(st);
    counts.exonerated += 1;
    if (how === "dug") counts.dugOut += 1;
  }
  chronPush(world, kase.framerName, "frame_exposed",
    `📰 A CORRECTION IN THE SHARED INK — ${kase.targetKind === "warden" ? `Warden ${kase.targetName}` : kase.targetName} is exonerated: the ${kase.offenseName.toLowerCase()} charge was planted by ${kase.framerName}, and the checking has caught up with the ink. The sentence they faced — ${transfer} days — belongs to the framer now, and the whole crew has read it.`);
  return `The last seam gives, and the case turns in your hands: the frame on ${kase.targetName} was ${kase.framerName}'s work. It is exposed in the shared chronicle — the framed walk free, and the sentence (${transfer} days) changes hands to the framer.`;
}

/** Round thirty-one at the shared dawn: trials of the framed,
 *  investigations closing at their printed pace, the framed
 *  digging, planted sentences served out, and the harbor planting
 *  a frame of its own now and then — on a Warden or a harbor soul,
 *  through a Ledger hand, never in any quiet man's name. */
function settleMpFrames31(world: MpWorldState, players: MpPlayerEntry[]): void {
  world.frames31 = world.frames31 ?? [];
  world.jailed31 = world.jailed31 ?? {};
  for (const [id, until] of Object.entries(world.jailed31)) {
    if (until <= world.day) delete world.jailed31[id];
  }
  for (const kase of world.frames31) {
    if (kase.status === "open") {
      if (world.day >= kase.trialDay) {
        const offense = MP_FRAME_OFFENSES.find((o) => o.id === kase.offense) ?? MP_FRAME_OFFENSES[0]!;
        if (kase.targetKind === "npc") {
          const pConvict = clamp(0.3 + kase.quality / 160, 0.05, 0.95);
          if (Math.random() < pConvict) {
            kase.status = "convicted";
            kase.imposedDays = kase.tariffDays;
            kase.targetServing = true;
            kase.releaseDay = world.day + kase.tariffDays;
            world.jailed31[kase.targetId] = kase.releaseDay;
            chronPush(world, "The Court", "trial",
              `⚖ CONVICTED — ${kase.targetName} to the Salt Cells for ${kase.tariffDays} days on the matter of ${offense.name.toLowerCase()}. The bench weighed the planted evidence and found it heavier than a name. Whispers are already asking how the evidence came together so quickly — whispers are where investigations are born.`);
          } else {
            kase.status = "collapsed";
            kase.pressure += 15;
            chronPush(world, "The Court", "trial",
              `⚖ THE BENCH SAYS NO — ${kase.targetName} walks. The evidence came apart under the bench's hands: too neat, too quick, too exactly what was needed. The question the harbor asks at breakfast is no longer what they did — it is who wanted it believed.`);
            if (kase.pressure >= 100) exposeMpFrame31(world, players, kase, "investigation");
          }
          continue;
        }
        const target = players.find((p) => p.row.id === Number(kase.targetId));
        if (!target || target.state.removed) {
          kase.status = "collapsed";
          continue;
        }
        const pConvict = clamp(0.3 + kase.quality / 150 - target.state.reputation / 250, 0.05, 0.95);
        if (Math.random() < pConvict) {
          kase.status = "convicted";
          kase.imposedDays = kase.tariffDays;
          kase.targetServing = true;
          kase.releaseDay = world.day + kase.tariffDays;
          target.state.sentence = Math.min(MP_FRAME_CAP, Math.max(0, target.state.sentence) + kase.tariffDays);
          target.state.bail = 15 + kase.tariffDays * 10;
          target.state.bailDenied = kase.tariffDays >= MP_FRAME_CAP;
          target.state.record = [
            ...target.state.record,
            { day: world.day, text: `Convicted on a planted page — ${offense.name.toLowerCase()}, evidence weighed at ${kase.quality}. The tariff: ${kase.tariffDays} days. A frame can still be exposed from inside; the digging does not stop at the cell door.` },
          ];
          chronPush(world, "The Court", "trial",
            `⚖ CONVICTED ON A PLANTED PAGE — Warden ${kase.targetName} takes ${kase.tariffDays} days in the Salt Cells for ${offense.name.toLowerCase()}. The evidence was somebody's workmanship, and workmanship has seams: if this frame is exposed — by digging or by the investigation's own pace — the sentence changes hands to the framer, in front of the whole crew.`);
        } else {
          kase.status = "collapsed";
          kase.pressure += 20;
          target.state.record = [
            ...target.state.record,
            { day: world.day, text: `Acquitted on a planted page — the bench found the seams in the ${offense.name.toLowerCase()} case and the plant collapsed. The framer, whoever they are, felt that from wherever they stood.` },
          ];
          chronPush(world, "The Court", "trial",
            `⚖ ACQUITTED — the planted case against Warden ${kase.targetName} collapsed at trial. The bench found the seams. Somewhere in this harbor, a framer's season just got worse.`);
          if (kase.pressure >= 100) exposeMpFrame31(world, players, kase, "investigation");
        }
        continue;
      }
      // Investigation and digging, at the printed pace.
      if (kase.targetKind === "npc") kase.dig = clamp(kase.dig + 2 + Math.random() * 6, 0, 100);
      kase.pressure += mpFramePace(kase) + Math.random() * 4;
      if (kase.intermediary && Math.random() < 0.12) kase.pressure += 8;
      if (kase.pressure >= 100) exposeMpFrame31(world, players, kase, "investigation");
      else if (kase.dig >= 100) exposeMpFrame31(world, players, kase, "dug");
      continue;
    }
    if (kase.status === "convicted") {
      if (kase.targetKind === "warden") {
        const target = players.find((p) => p.row.id === Number(kase.targetId));
        if (kase.targetServing && (!target || target.state.sentence <= 0)) {
          kase.status = "served";
          kase.targetServing = false;
          continue;
        }
      } else if (kase.releaseDay > 0 && world.day >= kase.releaseDay) {
        kase.status = "served";
        kase.targetServing = false;
        chronPush(world, "The Court", "release",
          `${kase.targetName} walked out of the Salt Cells at dawn, a planted sentence served in full — somebody else's deed, served to the last day. The questions do not stop at the gate; for a season yet, the harbor keeps asking who really did it.`);
        continue;
      }
      if (kase.targetKind === "npc") kase.dig = clamp(kase.dig + 3 + Math.random() * 6, 0, 100);
      kase.pressure += mpFramePace(kase) * 0.7 + Math.random() * 3;
      if (kase.pressure >= 100) exposeMpFrame31(world, players, kase, "investigation");
      else if (kase.dig >= 100) exposeMpFrame31(world, players, kase, "dug");
      continue;
    }
    // A served sentence is not the end of the questions: sentences
    // are short and investigations slow, so the asking continues
    // past the gate for a season, exactly as in the solo book. A
    // late exposure still transfers the sentence whole.
    if (kase.status === "served" && world.day - kase.dayPlanted <= 45) {
      if (kase.targetKind === "npc") kase.dig = clamp(kase.dig + 2 + Math.random() * 4, 0, 100);
      kase.pressure += mpFramePace(kase) * 0.35 + Math.random() * 2;
      if (kase.pressure >= 100) exposeMpFrame31(world, players, kase, "investigation");
      else if (kase.dig >= 100) exposeMpFrame31(world, players, kase, "dug");
    }
  }
  // The harbor plants one of its own, now and then — through a
  // Ledger hand, against a Warden worth framing or a soul worth
  // removing. Never in the quiet man's name; his canon holds in
  // shared worlds too.
  const recentProxy = world.frames31.some((c) => c.framerId === 0 && world.day - c.dayPlanted < 3);
  if (world.day >= 3 && !recentProxy && Math.random() < 0.12) {
    const offense = MP_FRAME_OFFENSES[Math.floor(Math.random() * 6)]!;
    const quality = clamp(40 + Math.floor(Math.random() * 30), 5, 95);
    const tariffDays = mpFrameTariff(offense, quality);
    const wardenTargets = players.filter(
      (p) => !p.state.removed && p.state.sentence <= 0 && !p.state.captured && (p.state.heat >= 30 || p.state.reputation >= 50),
    );
    const jailed31 = world.jailed31 ?? {};
    const npcTargets = (NPC_IDS as readonly string[]).filter(
      (id) => !world.dead.includes(id) && (jailed31[id] ?? 0) <= world.day,
    );
    const pickWarden = wardenTargets.length > 0 && (npcTargets.length === 0 || Math.random() < 0.5);
    if (pickWarden || npcTargets.length > 0) {
      const kase: MpFrameCase = {
        id: `f${world.day}-0-${world.frames31.length + 1}`,
        framerId: 0,
        framerName: "a Pale Ledger hand",
        publicLabel: "a Pale Ledger hand",
        targetKind: pickWarden ? "warden" : "npc",
        targetId: "",
        targetName: "",
        offense: offense.id,
        offenseName: offense.name,
        method: "plant",
        quality,
        pressure: 4,
        dig: 0,
        tariffDays,
        imposedDays: 0,
        status: "open",
        dayPlanted: world.day,
        trialDay: world.day + (pickWarden ? 2 : 1),
        releaseDay: 0,
        tendDay: 0,
        defendDay: 0,
        intermediary: true,
        targetServing: false,
      };
      if (pickWarden) {
        const t = wardenTargets[Math.floor(Math.random() * wardenTargets.length)]!;
        kase.targetId = String(t.row.id);
        kase.targetName = t.row.name;
        r31mpOf(t.state).framed += 1;
      } else {
        const id = npcTargets[Math.floor(Math.random() * npcTargets.length)]!;
        kase.targetId = id;
        kase.targetName = npcName(id);
      }
      world.frames31.push(kase);
      world.frames31 = [
        ...world.frames31.filter((c) => c.status === "open" || c.status === "convicted"),
        ...world.frames31.filter((c) => c.status !== "open" && c.status !== "convicted").slice(-8),
      ];
      chronPush(world, "The Watch", "frame",
        `⚖ A PAGE AGAINST ${kase.targetKind === "warden" ? `WARDEN ${kase.targetName.toUpperCase()}` : kase.targetName.toUpperCase()} — a case is being assembled: ${offense.name.toLowerCase()}, the evidence "uncommonly complete," the bench due at dawn on day ${kase.trialDay}. Cases that arrive complete usually had a carpenter. The framed can challenge it, witness against it, and dig for its seams — the Framing panel holds the tools.`);
    }
  }
}

/** Dawn in a shared world: the clock turns for everyone at once. The
 *  absent are settled gently — heat cools, sentences shorten, bodies
 *  mend a little. Nobody is punished for being away; the world simply
 *  keeps the promises it made them. */
function settleMpDawn(world: MpWorldState, players: MpPlayerEntry[]): void {
  world.day += 1;
  const roll = Math.random();
  world.weather = roll < 0.4 ? "clear" : roll < 0.65 ? "rain" : roll < 0.86 ? "fog" : "storm";
  // Round twenty-nine — the shared book settles at the shared dawn,
  // in the open, and a fresh card is dealt for the new day.
  if (world.eel) {
    for (const bet of world.eel.bets) {
      if (bet.status !== "open" || bet.settleDay > world.day) continue;
      const bettor = players.find((p) => p.row.id === bet.playerId);
      if (Math.random() < bet.pWin) {
        bet.status = "won";
        const ret = Math.floor(bet.stake * bet.odds);
        if (bettor && !bettor.state.removed) bettor.state.gold += ret;
        chronPush(world, "The Gilded Eel", "gamble",
          `📖 THE BOOK SETTLES: ${bet.label} — ${bet.pick} won. Warden ${bet.name}'s ${bet.stake} gold comes back as ${ret}, counted in the open.`);
      } else {
        bet.status = "lost";
        chronPush(world, "The Gilded Eel", "gamble",
          `📖 THE BOOK SETTLES: ${bet.label} — ${bet.pick} lost. The book keeps Warden ${bet.name}'s ${bet.stake} gold, in the open, the way it pays in the open.`);
      }
    }
    world.eel = { day: world.day, bouts: mpEelCard(world.day), bets: world.eel.bets.slice(-40) };
  }
  for (const p of players) {
    if (p.state.removed) continue;
    const sheltered = world.shelter[String(p.row.id)] !== undefined;
    const sheltersOther = Object.values(world.shelter).some(
      (v) => v === String(p.row.id),
    );
    let decay = 8 + (sheltered ? 6 : 0);
    if (sheltersOther) p.state.heat = clamp(p.state.heat + 4, 0, 100);
    p.state.heat = clamp(p.state.heat - decay, 0, 100);
    if (p.state.sentence > 0) {
      p.state.sentence -= 1;
      if (p.state.sentence === 0) {
        p.state.heat = Math.min(p.state.heat, 35);
        chronPush(world, "The Court", "release",
          `Warden ${p.row.name} walked out of the Salt Cells at dawn, sentence served. The record stays; the gate is open.`);
      }
    } else if (!p.state.arrestPending) {
      p.state.health = clamp(p.state.health + 6, 0, 100);
    }
  }
  // Round seventeen — captivity in the shared harbor. A Warden the
  // Watch cannot hold and the Ledger cannot price may simply be
  // TAKEN: held for ransom, or set as bait. The clocks run at dawn;
  // crews answer with ransom or rescue (mpRansomPay / mpRescue).
  for (const p of players) {
    if (p.state.removed) continue;
    const cap = p.state.captured;
    if (cap) {
      if (world.day > cap.untilDay) {
        if (cap.kind === "bait" && Math.random() < 0.5) {
          cap.untilDay = world.day + 3;
          chronPush(world, "The Pale Ledger", "capture",
            `The ambush hour over Warden ${p.row.name} came and went with no rescue and no rival crew — so the Ledger, professional to the bone, kept the bait breathing and re-set the trap. The clock runs again, to day ${cap.untilDay}.`);
        } else {
          const cut = Math.floor(p.state.gold * 0.25);
          p.state.gold -= cut;
          p.state.health = Math.min(p.state.health, 30);
          p.state.captured = null;
          chronPush(world, "The Pale Ledger", "capture",
            `Warden ${p.row.name} came home in the night — released, beaten, ${cut} gold lighter, carrying the held room behind their eyes. The Ledger wrote the debt off as advertising: this is what an unanswered ${cap.kind === "bait" ? "trap" : "ransom"} costs. The crew has seen the price now.`);
        }
      }
      continue;
    }
    if (
      p.state.sentence <= 0 &&
      !p.state.arrestPending &&
      p.state.heat >= 85 &&
      world.day >= 4 &&
      Math.random() < 0.22
    ) {
      const rich = p.state.gold >= 120 || p.state.wealth >= 55;
      const kind = rich ? "ransom" : "bait";
      const ransom = kind === "ransom" ? Math.min(220, 50 + Math.floor(p.state.gold * 0.4)) : 0;
      const untilDay = world.day + (kind === "bait" ? 4 : 5);
      p.state.captured = { by: "the Pale Ledger", kind, ransom, untilDay };
      chronPush(world, "The Pale Ledger", "capture",
        kind === "ransom"
          ? `🪢 Warden ${p.row.name} did not come home. The Ledger holds them — professionally, courteously, and at a price: ${ransom} gold by day ${untilDay}, payable by any crewmate (or the treasury), or answerable by a rescue with a prep day and a strong arm. The harbor has seen this shape before. It ends in coin, in blood, or in a beaten dawn release — the Ledger prices all three the same.`
          : `🪢 Warden ${p.row.name} did not come home. The Ledger holds them as BAIT — set to draw this crew into the open by day ${untilDay}. Come with a plan (prep, then strike), come with coin for their keepers' patience, or don't come, and read what the dawn writes about it.`);
    }
  }
  // Round thirty-one — the framing book settles at the shared dawn:
  // trials of the framed, investigations closing, digging, planted
  // sentences served out, exposures with the sentence changing
  // hands, and the harbor's own occasional plant.
  settleMpFrames31(world, players);
  // Votes the harbor argued over for two days settle themselves.
  for (const vote of world.votes) {
    if (!vote.resolved && world.day - vote.day >= 2) {
      resolveMpVote(world, players, vote);
    }
  }
  // A group event that missed its deadline fails in public.
  if (world.groupEvent && !world.groupEvent.done && world.day > world.groupEvent.deadlineDay) {
    const ev = world.groupEvent;
    if (ev.id === "granary_fire") world.factions.docks = clamp(world.factions.docks - 8, 0, 100);
    if (ev.id === "plague_cordon") world.factions.temple = clamp(world.factions.temple - 5, 0, 100);
    chronPush(world, "The Harbor", "event",
      `"${ev.title}" went unanswered past its hour. The harbor settled it the way it settles everything the Wardens ignore: badly, and at the wards' expense.`);
    world.groupEvent = null;
    world.nextEventDay = world.day + 3;
  }
  // A declared war settles at dawn: the crew's laid-down effort and
  // standing power against a house that fortifies by existing.
  if (world.war) {
    const war = world.war;
    const WAR_STRENGTH: Record<string, number> = {
      ledger: 62, watch: 58, guild: 55, docks: 45, temple: 40,
    };
    const effort = Object.values(war.contributions).reduce((a, b) => a + b, 0);
    const active = players.filter((p) => !p.state.removed);
    const avgPower =
      active.length > 0
        ? active.reduce((a, p) => a + p.state.power, 0) / active.length
        : 0;
    // The fighters' combat training rides with them: what their
    // shaped Power adds over the raw stat, averaged across the line.
    const warFighters = players.filter(
      (p) => (war.contributions[String(p.row.id)] ?? 0) > 0,
    );
    const combatExcess =
      warFighters.length > 0
        ? warFighters.reduce((a, p) => {
            const c = mpCombat(p.state);
            return a + (Math.max(c.melee, c.shot) - p.state.power);
          }, 0) / warFighters.length
        : 0;
    const crewPower = effort * 3 + avgPower / 2 + active.length * 3 + combatExcess;
    const housePower = (WAR_STRENGTH[war.faction] ?? 50) + world.day;
    const fKey = (FACTION_IDS as readonly string[]).includes(war.faction)
      ? (war.faction as MpFaction)
      : null;
    const fighters = players.filter(
      (p) => (war.contributions[String(p.row.id)] ?? 0) > 0,
    );
    if (crewPower >= housePower) {
      if (fKey) world.factions[fKey] = clamp(world.factions[fKey] - 12, 0, 100);
      world.control[war.turf] = "crew";
      for (const p of fighters) {
        p.state.reputation = clamp(p.state.reputation + 4, 0, 100);
        p.state.gold += 8;
      }
      chronPush(world, "The Harbor", "war",
        `⚔ The crew's war on ${war.factionName} is WON at dawn: ${war.turf} flies the crew's colors, the house's standing breaks (−12), and every Warden who fought is paid and praised by name in the wards. Turf taken is a sentence the whole harbor has to keep reading.`);
    } else {
      if (fKey) world.factions[fKey] = clamp(world.factions[fKey] - 4, 0, 100);
      world.control[war.turf] = war.faction;
      for (const p of fighters) {
        p.state.health = clamp(
          p.state.health -
            Math.max(1, Math.round(10 * (1 - mpCombat(p.state).guard))),
          1,
          100,
        );
      }
      chronPush(world, "The Harbor", "war",
        `⚔ The crew's war on ${war.factionName} is LOST at dawn: ${war.turf} stays the house's, the wounded come home in carts, and the harbor files the reach under lessons. Wars are tuition; the crew just paid a term's worth.`);
    }
    world.war = null;
  }
  // Round twenty — THE QUIET HAND IN SHARED HARBORS. No shared
  // world names him, flags him, or exempts anyone from him: his
  // influence arrives the way it arrives everywhere — through
  // proxies, planted ink, turned souls, and framed paper, aimed at
  // real Wardens, on faint signals identical for every player. A
  // planted rumor in the lanes' paper. A page in the Watch's book
  // that nobody signed. A courtesy that reprices a friendship.
  // There is no system-level tell and no player status that reads
  // him clearly; attention and paper are the only defenses here,
  // exactly as in the solo harbor.
  if (!world.ended && world.day >= 5 && Math.random() < 0.13) {
    const active = players.filter((p) => !p.state.removed && !p.state.captured);
    if (active.length > 0) {
      const target = active[Math.floor(Math.random() * active.length)]!;
      const play = Math.random();
      if (play < 0.4) {
        chronPush(world, "The Lanes' Paper", "rumor",
          `🗞 IT IS SAID — a story is going around the wards about Warden ${target.row.name}: strange company kept, stranger hours. Persons who were there are cited. No person who was there can be found. The saying is enough; sayings usually are.`);
      } else if (play < 0.7) {
        target.state.heat = clamp(target.state.heat + 6, 0, 100);
        chronPush(world, "The Watch House", "framed",
          `A page appeared in the Watch's book this dawn in a fair, clerkly hand, concerning Warden ${target.row.name} — dates, places, a witness with no address. Nobody signed it. Nobody needed to. (Heat +6, from nowhere, in perfect order.)`);
      } else {
        const others = active.filter((p) => p.row.id !== target.row.id);
        const other = others[Math.floor(Math.random() * others.length)];
        if (other) {
          const key = bondKey(target.row.id, other.row.id);
          world.bonds[key] = clamp((world.bonds[key] ?? 0) - 10, -100, 100);
          chronPush(world, "The Harbor", "turned",
            `A courtesy was delivered this week in exactly the wrong room, and Warden ${target.row.name} has cooled toward Warden ${other.row.name} by exactly the amount a careful man would price it at. Neither Warden can say what was said. That is rather the point of how it was said.`);
        }
      }
    }
  }
  // Round twenty-seven: Bell Day dawns for the whole crew at once —
  // day 10 of a shared campaign — and the next dawn files it into
  // the world's memory with the names of who stood for it.
  if (!world.ended && world.day === 10 && !world.bell) {
    world.bell = { day: world.day, joined: [] };
    chronPush(world, "The Harbor", "bellday",
      `🔔 BELL DAY dawns on ${world.name}. The whole crew in one street: the procession walks every quarter together, the great bell names the year over a shared city, and scores settle in public. Every Warden who stands with the crew today is counted — the street remembers who showed up.`);
  }
  if (world.bell && world.day > world.bell.day) {
    chronPush(world, "The Harbor", "bellday",
      `🔔 Bell Day is filed into this world's memory. ${world.bell.joined.length > 0 ? `Wardens who stood with the crew: ${world.bell.joined.join(", ")}.` : "No Warden stood with the crew — the bell rang over an empty place where the crew should have been, and the harbor noticed that too."} Next year's bell will remember this year's.`);
    world.bell = null;
  }
  // A gathering lives for its day; by the next dawn it is a memory
  // the chronicle already keeps.
  if (world.gathering && world.day > world.gathering.day) {
    world.gathering = null;
  }
  // New trouble finds a world that has found its feet.
  if (!world.groupEvent && !world.ended && world.day >= world.nextEventDay && world.day >= 3) {
    world.groupEvent = spawnGroupEvent(world);
  }
  world.dayActions = {};
  if (world.day >= 14 && !world.ended) {
    world.ended = computeGroupEnding(world, players);
    chronPush(world, "The Harbor", "ending",
      `${world.groupName || "The crew"} faced the reckoning on day ${world.day}: ${world.ended.title}. Every part in it is named on the ending card.`);
  }
}

const GROUP_EVENT_POOL: Omit<MpGroupEvent, "contributions" | "deadlineDay" | "done" | "winner">[] = [
  {
    id: "granary_fire",
    title: "Fire on the Grain Deck",
    text: "A lantern goes over on the grain deck at dusk and the fire takes two sheds before the bell stops ringing. The wards eat from those sheds. The crew can pay to rebuild and refill them — 60 gold between every Warden here — or watch the Dock Crews' standing burn with the grain.",
    kind: "coop",
    unit: "gold",
    goal: 60,
  },
  {
    id: "plague_cordon",
    title: "The Plague Ship's Cordon",
    text: "A fever ship rides at anchor and the Temple needs hands — eight turns of real work between the crew — to hold the cordon, carry the sick, and keep the lower wards breathing. Effort, not coin, is what this costs.",
    kind: "coop",
    unit: "effort",
    goal: 8,
  },
  {
    id: "pier_rebuild",
    title: "Rebuild the East Pier",
    text: "The storm took the east pier and half the crane rows' livelihood with it. Ten turns of shared labor puts it back — and both the Guild and the crews remember who held the hammers.",
    kind: "coop",
    unit: "effort",
    goal: 10,
  },
  {
    id: "ledger_bounty",
    title: "The Ledger's Bounty",
    text: "Vex Halloran, courteous as ever, posts a bounty: the first Warden to lay 30 gold on the Pale Ledger's table — a 'goodwill deposit' — takes his favor and a name that opens doors. Every coin laid down stays down, winner or not. That is the gamble, and everyone at the table knows it.",
    kind: "race",
    unit: "gold",
    goal: 30,
  },
];

function spawnGroupEvent(world: MpWorldState): MpGroupEvent {
  const pick = GROUP_EVENT_POOL[world.day % GROUP_EVENT_POOL.length]!;
  return {
    ...pick,
    contributions: {},
    deadlineDay: world.day + 2,
    done: false,
    winner: "",
  };
}

function applyGroupEventSuccess(world: MpWorldState, players: MpPlayerEntry[], ev: MpGroupEvent): void {
  const contributorIds = new Set(
    Object.entries(ev.contributions)
      .filter(([, v]) => v > 0)
      .map(([k]) => Number(k)),
  );
  if (ev.id === "granary_fire") {
    world.factions.docks = clamp(world.factions.docks + 8, 0, 100);
    for (const p of players) {
      if (contributorIds.has(p.row.id)) p.state.reputation = clamp(p.state.reputation + 4, 0, 100);
    }
  } else if (ev.id === "plague_cordon") {
    world.factions.temple = clamp(world.factions.temple + 6, 0, 100);
    for (const p of players) {
      if (contributorIds.has(p.row.id)) p.state.karma = clamp(p.state.karma + 2, -100, 100);
    }
  } else if (ev.id === "pier_rebuild") {
    world.factions.guild = clamp(world.factions.guild + 5, 0, 100);
    world.factions.docks = clamp(world.factions.docks + 5, 0, 100);
  }
  const names = players
    .filter((p) => contributorIds.has(p.row.id))
    .map((p) => p.row.name)
    .join(", ");
  chronPush(world, "The Harbor", "event",
    `"${ev.title}" — carried, together: ${names || "the whole crew"}. The harbor saw exactly who showed up, and it will remember the list both ways.`);
  world.nextEventDay = world.day + 3;
}

const MP_VOTE_PRESETS: Record<
  string,
  { apply: (world: MpWorldState, players: MpPlayerEntry[], passed: boolean) => string }
> = {
  grain: {
    apply: (world, players, passed) => {
      if (!passed) return "The stores stay sealed. The wards heard the vote, and who cast which way is written in the chronicle.";
      world.factions.docks = clamp(world.factions.docks + 8, 0, 100);
      world.factions.guild = clamp(world.factions.guild - 6, 0, 100);
      for (const p of players) {
        if (!p.state.removed) {
          p.state.karma = clamp(p.state.karma + 3, -100, 100);
          p.state.reputation = clamp(p.state.reputation + 3, 0, 100);
        }
      }
      return "The grain stores open to every ward, by the crew's own vote. The crews cheer the name; the Guild notes the cost.";
    },
  },
  pardon: {
    apply: (_world, players, passed) => {
      if (!passed) return "No pardons. Every Warden's book stands as written — the vote, and its voters, are on the record.";
      for (const p of players) {
        if (!p.state.removed) p.state.heat = Math.max(0, p.state.heat - 25);
      }
      return "A general pardon, carried by the crew: every Warden's wanted book thins by twenty-five pages. Isolde Brandt's face, witnesses say, could have cut rope.";
    },
  },
  expel: {
    apply: (world, _players, passed) => {
      if (!passed) {
        world.factions.ledger = clamp(world.factions.ledger + 3, 0, 100);
        return "The collectors stay. The Pale Ledger, informed of the vote and its closeness, grows a little bolder.";
      }
      world.factions.ledger = clamp(world.factions.ledger - 10, 0, 100);
      world.factions.watch = clamp(world.factions.watch + 4, 0, 100);
      world.factions.docks = clamp(world.factions.docks + 4, 0, 100);
      return "The Ledger's collectors are driven from the dock rows by the crew's united word. Corin Ash watched from the Row, memorizing faces.";
    },
  },
  bell: {
    apply: (world, players, passed) => {
      if (!passed) return "The bell stays silent. Odessa Rill oiled the ropes anyway, the way her family does — for the next crew that asks.";
      world.factions.temple = clamp(world.factions.temple + 6, 0, 100);
      for (const p of players) {
        if (!p.state.removed) p.state.reputation = clamp(p.state.reputation + 2, 0, 100);
      }
      return "The great bell rings for the harbor's dead at dusk, by the crew's vote — the first full tolling of this shared tenure, and half the city stopped to listen.";
    },
  },
};

function resolveMpVote(world: MpWorldState, players: MpPlayerEntry[], vote: MpVote): void {
  const counts = vote.options.map(() => 0);
  const byName = new Map(players.map((p) => [p.row.id, p.row.name]));
  const lines: string[] = [];
  for (const [pid, opt] of Object.entries(vote.ballots)) {
    if (opt >= 0 && opt < counts.length) counts[opt] = (counts[opt] ?? 0) + 1;
    lines.push(`${byName.get(Number(pid)) ?? "A Warden"} — "${vote.options[opt] ?? "?"}"`);
  }
  let winner = 0;
  for (let i = 1; i < counts.length; i++) {
    if (counts[i]! > counts[winner]!) winner = i;
  }
  const tied = counts.filter((c) => c === counts[winner]!).length > 1;
  let text: string;
  if (tied) {
    text = "The vote deadlocked — the harbor decides nothing, which is itself a decision the chronicle keeps.";
    vote.resolved = { outcome: "Deadlocked", text };
  } else {
    const passed = winner === 0;
    const preset = MP_VOTE_PRESETS[vote.preset];
    text = preset
      ? preset.apply(world, players, passed)
      : `The crew's word is "${vote.options[winner]}" — an advisory vote, kept on the record with every name attached.`;
    vote.resolved = { outcome: vote.options[winner]!, text };
  }
  chronPush(world, "The Vote", "vote",
    `"${vote.question}" — carried: ${vote.resolved.outcome}. ${text} How each Warden voted: ${lines.join("; ") || "no ballots cast"}.`);
}

/** The reckoning of a shared world: judged on the crew's whole record,
 *  with every Warden's part in it named — the beloved, the hunted, the
 *  hand that killed, the purse that fed. */
function computeGroupEnding(
  world: MpWorldState,
  players: MpPlayerEntry[],
): { title: string; text: string; parts: { name: string; part: string }[]; day: number } {
  const active = players.filter((p) => !p.state.removed);
  const avgKarma =
    active.length > 0
      ? active.reduce((sum, p) => sum + p.state.karma, 0) / active.length
      : 0;
  const avgRep =
    active.length > 0
      ? active.reduce((sum, p) => sum + p.state.reputation, 0) / active.length
      : 50;
  const deaths = world.deaths.length;
  let title: string;
  let text: string;
  if (deaths >= 3 || avgKarma <= -30) {
    title = "The Harbor of Knives";
    text = `${world.day} days of ${world.groupName || "this crew"} left Vesskar quieter, poorer in souls, and fluent in fear. The bell tolls for the dead the chronicle names — and across from every name, the Warden who put it there. The harbor survived its Wardens. It will be telling their story as a warning.`;
  } else if (world.factions.ledger <= 10 && avgRep >= 55) {
    title = "The Ledger Broken";
    text = `Together, ${world.groupName || "the crew"} did what no single Warden of Vesskar ever managed: they broke the Pale Ledger's grip on the harbor — its standing in ruins, its collectors scattered, its book burned down to names nobody fears anymore. Vex Halloran remains, courteous to the end. So does the harbor. That was the point.`;
  } else if (avgKarma >= 25 && deaths === 0) {
    title = "The Harbor, Fed and Standing";
    text = `Not one soul of the sixteen was lost on this crew's watch — a thing no tenure in the harbor's long book can claim before them. ${world.groupName || "The crew"} leaves Vesskar fed, mended, and arguing happily about everything except whether their Wardens were good. On that, the harbor is uncharacteristically agreed.`;
  } else if (avgRep >= 60) {
    title = "The Name on Every Table";
    text = `${world.groupName || "The crew"} became the harbor's favorite story about itself: Wardens who showed up, paid their debts, and kept most of their promises. The ending isn't peace — Vesskar doesn't do peace — but it's a city that would choose them again, which is rarer.`;
  } else {
    title = "The Unfinished Harbor";
    text = `A tenure is an argument, and this one ends mid-sentence. ${world.groupName || "The crew"} leaves Vesskar after ${world.day} days — factions unsettled, debts outstanding, the bell still cracked in its tower. But the chronicle is written, every deed with a name on it, and the harbor knows exactly who to thank and who to bill.`;
  }
  const parts: { name: string; part: string }[] = active.map((p) => {
    const s = p.state;
    const kills = world.deaths.filter((d) => d.by === p.row.name);
    const bits: string[] = [];
    if (kills.length > 0) {
      bits.push(`the hand that killed ${kills.map((k) => npcName(k.npc)).join(", ")} — attributed, permanently`);
    }
    if (s.reputation >= 70) bits.push("the beloved of the harbor");
    if (s.heat >= 60) bits.push("the most hunted name in the Watch's book");
    if (s.record.length > 0) bits.push(`stood trial ${s.record.length} time${s.record.length === 1 ? "" : "s"} and carries the record still`);
    if (s.gold >= 100) bits.push("the crew's deep purse");
    if (s.karma >= 40) bits.push("the merciful one");
    if (s.karma <= -40) bits.push("the one the wards cross the street to avoid");
    if (bits.length === 0) bits.push("a Warden the harbor is still deciding about");
    return { name: p.row.name, part: bits.join("; ") };
  });
  return { title, text, parts, day: world.day };
}
