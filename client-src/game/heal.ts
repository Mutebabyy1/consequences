// The quiet repair layer. It runs at every door a save enters by
// (server load, save-code import) and at the write door (compaction
// under a size budget). Its laws:
//   - provable repairs only: clamp to engine ranges, drop references
//     to things that do not exist, dedupe, cap unbounded lists;
//   - never invent progress, never un-kill, never refund, never
//     guess at judgment calls;
//   - idempotent: healing a healed save changes nothing;
//   - a healthy save passes through untouched (same object back);
//   - a save that cannot be read at all is quarantined by the
//     caller — never silently replaced with an empty ledger.
// Nothing here speaks to the player. Codes are for internal logs.

import {
  CAST,
  normalizeRun,
  type EndingRecord,
  type GameState,
  type HallWardenEntry,
  type HellRoadRecord,
  type IronTombstone,
  type PlayerDeathRecord,
  type SaveData,
} from "./types";
import { REGULAR_ENDINGS, SCENES, SECRET_ENDING } from "./story";
import { CLASSES, DISTRICTS, ITEMS, QUESTS, RANDOM_EVENTS, WEATHERS } from "./systems";
import {
  SECRET_ACHIEVEMENT,
  achievementById,
  cosmeticById,
  loreById,
  titleById,
} from "./round9";
import { OPENINGS } from "./round11";

const SCENE_IDS = new Set(SCENES.map((s) => s.id));
const EVENT_IDS = new Set(RANDOM_EVENTS.map((e) => e.id));
const ITEM_IDS = new Set(ITEMS.map((i) => i.id));
const QUEST_IDS = new Set(QUESTS.map((q) => q.id));
const CLASS_IDS = new Set(CLASSES.map((c) => c.id));
const DISTRICT_IDS = new Set(DISTRICTS.map((d) => d.id));
const WEATHER_IDS = new Set(WEATHERS.map((w) => w.id));

export const EMPTY_SAVE: SaveData = {
  run: null,
  endingsFound: [],
  playerDeaths: [],
  endingRecords: [],
  runsCompleted: 0,
  secretFound: false,
  feats: [],
  claimedFeats: [],
  honorTitles: [],
  lorePages: [],
  cosmetics: [],
  ironTombstones: [],
  hellRoads: {},
  legacySeed: null,
  hallOfWardens: [],
};

/** Reference repair for one normalized run: every id the run points
 *  at must exist in the game's own registries, or the pointer is
 *  cleared to the provably-safe value. */
export function healRunRefs(run: GameState, codes: string[]): GameState {
  let s = run;
  const patch = (p: Partial<GameState>, code: string) => {
    s = { ...s, ...p };
    codes.push(code);
  };
  if (!SCENE_IDS.has(s.sceneId)) {
    patch(
      { sceneId: s.freeMode || s.decisions > 0 ? "free_hub" : "arrival" },
      "scene",
    );
  }
  if (s.pendingEvent !== null && !EVENT_IDS.has(s.pendingEvent)) {
    patch({ pendingEvent: null }, "event");
  }
  const cleanItems = (rec: Record<string, number>) =>
    Object.fromEntries(Object.entries(rec).filter(([k]) => ITEM_IDS.has(k)));
  if (Object.keys(s.inventory).some((k) => !ITEM_IDS.has(k))) {
    patch({ inventory: cleanItems(s.inventory) }, "inventory");
  }
  if (Object.keys(s.base.stash).some((k) => !ITEM_IDS.has(k))) {
    patch({ base: { ...s.base, stash: cleanItems(s.base.stash) } }, "stash");
  }
  if (Object.keys(s.quests).some((k) => !QUEST_IDS.has(k))) {
    patch(
      {
        quests: Object.fromEntries(
          Object.entries(s.quests).filter(([k]) => QUEST_IDS.has(k)),
        ),
      },
      "quests",
    );
  }
  if (s.trackedQuests.some((k) => !QUEST_IDS.has(k))) {
    const kept = s.trackedQuests.filter((k) => QUEST_IDS.has(k));
    patch(
      { trackedQuests: kept, trackedQuest: kept[0] ?? null },
      "tracked",
    );
  }
  if (
    s.playerClass !== null &&
    s.playerClass !== "custom" &&
    !CLASS_IDS.has(s.playerClass)
  ) {
    patch({ playerClass: null }, "class");
  }
  if (!DISTRICT_IDS.has(s.district)) patch({ district: "docks" }, "district");
  if (!WEATHER_IDS.has(s.weather)) patch({ weather: "clear" }, "weather");
  if (s.detourId && !SCENE_IDS.has(s.detourId)) {
    patch({ detourId: "", detourSlot: "" }, "detour");
  }
  if (s.openingId && !OPENINGS.some((o) => o.id === s.openingId)) {
    patch({ openingId: "" }, "opening");
  }
  if (s.visited.some((d) => !DISTRICT_IDS.has(d))) {
    patch(
      { visited: [...new Set(s.visited.filter((d) => DISTRICT_IDS.has(d)))] },
      "visited",
    );
  }
  if (s.control.some((d) => !DISTRICT_IDS.has(d))) {
    patch(
      { control: [...new Set(s.control.filter((d) => DISTRICT_IDS.has(d)))] },
      "control",
    );
  }
  if (
    s.children.some(
      (c) =>
        c.otherParent !== "" &&
        !c.otherParent.startsWith("gen:") &&
        !CAST.some((x) => x.id === c.otherParent),
    )
  ) {
    patch(
      {
        children: s.children.map((c) =>
          c.otherParent === "" ||
          c.otherParent.startsWith("gen:") ||
          CAST.some((x) => x.id === c.otherParent)
            ? c
            : { ...c, otherParent: "" },
        ),
      },
      "children",
    );
  }
  return s;
}

function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const entries = Object.entries(v as Record<string, unknown>)
    .filter(([, val]) => val !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${entries.map(([k, val]) => `${JSON.stringify(k)}:${canonical(val)}`).join(",")}}`;
}

export interface HealOutcome {
  data: SaveData;
  codes: string[];
  /** The raw bytes could not be read as a ledger at all. The caller
   *  quarantines them and must not overwrite the stored row. */
  quarantined: boolean;
}

/** Parse + heal one ledger. Ledger records heal independently of
 *  the run: a bent run never takes endings/feats/hall down with it. */
export function healSaveRaw(raw: string | null): HealOutcome {
  if (raw === null) return { data: { ...EMPTY_SAVE }, codes: [], quarantined: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { data: { ...EMPTY_SAVE }, codes: ["parse"], quarantined: true };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { data: { ...EMPTY_SAVE }, codes: ["shape"], quarantined: true };
  }
  const p = parsed as SaveData;
  const codes: string[] = [];
  const healRun = (r: unknown): GameState | null => {
    if (r === null || r === undefined) return null;
    if (typeof r !== "object" || Array.isArray(r)) {
      codes.push("run-shape");
      return null;
    }
    return healRunRefs(normalizeRun(r as GameState), codes);
  };
  const secretFound = p.secretFound === true;
  const data: SaveData = {
    v: typeof p.v === "number" ? p.v : undefined,
    seq:
      typeof p.seq === "number" && Number.isFinite(p.seq)
        ? Math.max(0, Math.floor(p.seq))
        : undefined,
    fallenRun: p.fallenRun === undefined ? undefined : healRun(p.fallenRun),
    run: healRun(p.run),
    endingsFound: Array.isArray(p.endingsFound)
      ? [...new Set(p.endingsFound.filter((e) => REGULAR_ENDINGS.some((r) => r.id === e)))]
      : [],
    playerDeaths: Array.isArray(p.playerDeaths)
      ? p.playerDeaths
          .filter(
            (d): d is PlayerDeathRecord =>
              !!d && typeof d === "object" && typeof d.name === "string",
          )
          .slice(-24)
      : [],
    endingRecords: Array.isArray(p.endingRecords)
      ? p.endingRecords.filter(
          (r): r is EndingRecord =>
            !!r &&
            typeof r === "object" &&
            typeof r.id === "string" &&
            (REGULAR_ENDINGS.some((e) => e.id === r.id) ||
              (r.id === SECRET_ENDING.id && secretFound)),
        )
      : [],
    runsCompleted:
      typeof p.runsCompleted === "number" && Number.isFinite(p.runsCompleted)
        ? Math.max(0, Math.floor(p.runsCompleted))
        : 0,
    secretFound,
    feats: Array.isArray(p.feats)
      ? [...new Set(p.feats.filter(
          (f) =>
            typeof f === "string" &&
            achievementById(f) !== undefined &&
            (f !== SECRET_ACHIEVEMENT.id || secretFound),
        ))]
      : [],
    claimedFeats: Array.isArray(p.claimedFeats)
      ? [...new Set(p.claimedFeats.filter(
          (f) => typeof f === "string" && achievementById(f) !== undefined,
        ))]
      : [],
    honorTitles: Array.isArray(p.honorTitles)
      ? [...new Set(p.honorTitles.filter(
          (t) => typeof t === "string" && titleById(t) !== undefined,
        ))]
      : [],
    lorePages: Array.isArray(p.lorePages)
      ? [...new Set(p.lorePages.filter(
          (x) => typeof x === "string" && loreById(x) !== undefined,
        ))]
      : [],
    cosmetics: Array.isArray(p.cosmetics)
      ? [...new Set(p.cosmetics.filter(
          (c) => typeof c === "string" && cosmeticById(c) !== undefined,
        ))]
      : [],
    lastOpeningId:
      typeof p.lastOpeningId === "string" &&
      OPENINGS.some((o) => o.id === p.lastOpeningId)
        ? p.lastOpeningId
        : undefined,
    hallOfWardens: Array.isArray(p.hallOfWardens)
      ? p.hallOfWardens
          .filter(
            (h): h is HallWardenEntry =>
              !!h && typeof h === "object" && typeof h.name === "string" && typeof h.line === "string",
          )
          .slice(-24)
      : [],
    ironTombstones: Array.isArray(p.ironTombstones)
      ? p.ironTombstones
          .filter(
            (t): t is IronTombstone =>
              !!t && typeof t === "object" && typeof t.key === "string" && typeof t.name === "string",
          )
          .slice(-24)
      : [],
    hellRoads:
      p.hellRoads && typeof p.hellRoads === "object" && !Array.isArray(p.hellRoads)
        ? Object.fromEntries(
            Object.entries(p.hellRoads as Record<string, unknown>)
              .filter(
                (entry): entry is [string, HellRoadRecord] =>
                  !!entry[1] &&
                  typeof entry[1] === "object" &&
                  typeof (entry[1] as HellRoadRecord).name === "string",
              )
              .map(([k, r]) => [
                k,
                {
                  ...r,
                  stage:
                    typeof r.stage === "number" && Number.isFinite(r.stage)
                      ? Math.min(7, Math.max(0, Math.floor(r.stage)))
                      : 0,
                  karma:
                    typeof r.karma === "number" && Number.isFinite(r.karma)
                      ? Math.min(100, Math.max(-100, r.karma))
                      : 0,
                  day:
                    typeof r.day === "number" && Number.isFinite(r.day)
                      ? Math.max(0, Math.floor(r.day))
                      : 0,
                },
              ])
              .slice(-24),
          )
        : {},
    legacySeed:
      p.legacySeed && typeof p.legacySeed === "object" && typeof p.legacySeed.name === "string"
        ? {
            name: p.legacySeed.name.slice(0, 40),
            classId: typeof p.legacySeed.classId === "string" ? p.legacySeed.classId : null,
            epithet: typeof p.legacySeed.epithet === "string" ? p.legacySeed.epithet.slice(0, 80) : "",
            heirloomId: typeof p.legacySeed.heirloomId === "string" ? p.legacySeed.heirloomId : "",
            karma:
              typeof p.legacySeed.karma === "number" && Number.isFinite(p.legacySeed.karma)
                ? Math.min(100, Math.max(-100, p.legacySeed.karma))
                : 0,
            reputation:
              typeof p.legacySeed.reputation === "number" && Number.isFinite(p.legacySeed.reputation)
                ? Math.min(100, Math.max(0, p.legacySeed.reputation))
                : 0,
            generation:
              typeof p.legacySeed.generation === "number" && Number.isFinite(p.legacySeed.generation)
                ? Math.min(12, Math.max(1, Math.floor(p.legacySeed.generation)))
                : 1,
          }
        : null,
  };
  // Healthy saves pass through byte-for-byte: if healing changed
  // nothing (canonical deep equality), hand back the parsed object
  // itself, untouched.
  if (canonical(data) === canonical(p)) {
    return { data: p, codes: [], quarantined: false };
  }
  if (codes.length === 0) codes.push("normalize");
  return { data, codes, quarantined: false };
}

/** Write-door compaction: cap the growing lists, then trim the
 *  oldest recording-layer entries until the ledger fits the budget.
 *  The run itself — stats, flags, people, books — is never trimmed. */
export function compactSaveData(data: SaveData, budget = 180_000): SaveData {
  const trimRun = (run: GameState | null): GameState | null => {
    if (!run) return run;
    return {
      ...run,
      chronicle: run.chronicle.slice(-300),
      journal: run.journal.slice(-40),
      news: run.news.slice(-40),
      worldNotes: run.worldNotes.slice(0, 60),
      flags: [...new Set(run.flags)].slice(-1200),
      record: run.record.slice(-60),
    };
  };
  let out: SaveData = {
    ...data,
    run: trimRun(data.run),
    fallenRun: trimRun(data.fallenRun ?? null),
  };
  const size = () => JSON.stringify(out).length;
  // Oldest-first trimming of the recording layer until under budget.
  for (let guard = 0; guard < 40 && size() > budget; guard++) {
    const run = out.run;
    const fallen = out.fallenRun ?? null;
    const target =
      run && run.chronicle.length > 20
        ? "run"
        : fallen && fallen.chronicle.length > 0
          ? "fallen"
          : run && run.journal.length > 5
            ? "run-journal"
            : run && run.news.length > 5
              ? "run-news"
              : run && run.lineage.length > 40
                ? "run-lineage"
                : null;
    if (!target) break;
    if (target === "run" && run) {
      out = { ...out, run: { ...run, chronicle: run.chronicle.slice(Math.ceil(run.chronicle.length / 4)) } };
    } else if (target === "fallen" && fallen) {
      out = { ...out, fallenRun: { ...fallen, chronicle: fallen.chronicle.slice(Math.ceil(fallen.chronicle.length / 2)) } };
    } else if (target === "run-journal" && run) {
      out = { ...out, run: { ...run, journal: run.journal.slice(-5) } };
    } else if (target === "run-news" && run) {
      out = { ...out, run: { ...run, news: run.news.slice(-5) } };
    } else if (target === "run-lineage" && run) {
      out = { ...out, run: { ...run, lineage: run.lineage.slice(-40) } };
    }
  }
  return out;
}
