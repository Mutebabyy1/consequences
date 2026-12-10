// Shared Vesskar: multiplayer. Up to eight Wardens in one persistent
// shared world, held on the server — each with their own Warden, stats,
// heat, record, and goods, inside one common city whose factions, dead,
// votes, and chronicle belong to everyone. Play is shared-state and
// asynchronous: drop in, act, leave, return — the world keeps what
// happened, attributes every deed by name, and only turns its clock
// when every Warden who is around has lived their share of the day.

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
CAST,
FACTION_NAMES,
karmaLabel,
levelFromXp,
relationshipLabel,
reputationLabel,
xpForLevel,
xpStep,
type CustomBuildDef,
type FactionId,
type NpcId,
type WardenIdentity,
} from "./game/types";
import { wantedTier } from "./game/round30";
import { GENDERS, HERITAGES, LANGUAGE_OPTIONS, ORIENTATIONS, SKIN_TONES, identityLineOf } from "./game/round8";
import { CLASSES, DISTRICTS, ITEMS, PASTS, itemById, pastById } from "./game/systems";
import {
CUSTOM_PAST_ECHOES,
JUDGES,
LAWS,
PRISON_ACTIONS,
bailFor,
buildStartEffects,
chargeFor,
crewStanding,
displayClass,
escapeChance,
judgeFor,
judgeTrial,
type PleaId,
} from "./game/round5";
import { CustomBuildEditor, buildReady, emptyBuild } from "./buildforge";
import { SubNav } from "./round24panel";
import {
MP_ACHIEVEMENTS,
rewardsText,
type MpAchievementDef,
type MpHonorView,
} from "./game/round9";
import { combatProfileForSkills } from "./game/round10";
import { mpReactions, type Reaction } from "./game/round22";
import { ReactionList } from "./reactions";
import { OPENINGS, cleanSeed, rollSeed } from "./game/round11";
import {
SCAVENGE_SPOTS,
TRAVEL_ENCOUNTERS,
companionFeeling,
hungerBandOf,
travelEncounterById,
travelEncounterChance,
} from "./game/round32";
import { loadSettings } from "./settings";
import { seasonOf } from "./game/round15";

const FIELDS = actionFields<typeof Actions>();
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

// ---------------- Shared shapes (mirror the server's world book) ----------------

export interface MpPlayerState {
  wardenName: string;
  classId: string | null;
  customBuild: CustomBuildDef | null;
  pastId: string | null;
  pastText: string;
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
  relationships: Record<string, number>;
  skills: string[];
  skillPoints: number;
  inventory: Record<string, number>;
  heat: number;
  record: { day: number; text: string }[];
  chronicle?: unknown[];
  journal?: unknown[];
  news?: unknown[];
  flags?: string[];
  sentence: number;
  arrestPending: boolean;
  schemes: number;
  decisions: number;
  seenChronicle: number;
  removed?: boolean;
  bail: number;
  bailDenied: boolean;
  onBail: boolean;
  bailBy: string;
  bailDebt: number;
  bailById: number;
  clan: string[];
  /** Round seven: the road this Warden walks. In a shared world the
   *  two roads are opposing duties — the other side's heads carry
   *  bounties, paid by the factions that back each road. Round eight
   *  adds the middle of the river: a neutral Warden is nobody's quarry
   *  and nobody's champion — no bounty flows to or from them. */
  path: "good" | "evil" | "neutral" | null;
  /** Round eight: who this Warden is in the flesh — chosen at
   *  creation, shown on the roster, carried in the shared book. */
  identity?: WardenIdentity;
  /** Round nine: this Warden's honors in shared worlds — earned ids
   *  (personal and crew alike) and the ones whose rewards they have
   *  already claimed. Per player, per world, by design: a deed in
   *  company is paid in company. */
  feats?: string[];
  claimedFeats?: string[];
  /** Round twelve: this Warden's base ward in a shared world — the
   *  world-day through which their base is protected from raids (and
   *  mostly from the Watch), bought with mpWard; and the last
   *  world-day they led a raid (one a day). */
  baseWardUntil?: number;
  lastRaidDay?: number;
  /** Round seventeen: captivity in a shared world — held by the
   *  Pale Ledger for ransom or as bait, with a clock. Server-owned:
   *  set at dawn, cleared by a crewmate's ransom or rescue, or by
   *  the captive's own escape. */
  captured?: { by: string; kind: "ransom" | "bait"; ransom: number; untilDay: number } | null;
  rescuePrepDay?: number;
  rescueEscapeDay?: number;
  /** Round thirty: this Warden's XP in the shared book — the same
   *  curve as solo (levelFromXp), earned by counted deeds in the
   *  world, paying skill points on level-ups: one for an ordinary
   *  deed, two when the deed that crossed was hard. Optional so
   *  older saves read as level 1 with a clean slate. */
  xp30?: number;
  /** Round thirty-one: this Warden's framing counts in this world —
   *  server-kept and server-preserved (see actions.ts mpFrame): a
   *  plant is not public ink, so its bookkeeping is not client talk. */
  r31mp?: {
    planted: number;
    wardenFramed: number;
    exposed: number;
    exonerated: number;
    framed: number;
    dugOut: number;
  };
  /** Round thirty-two: this Warden's hunger & hearth book in a
   *  shared world — hunger, the Iron bargain, Wick the stair-kid,
   *  searched spots, food freshness, and a personal road encounter
   *  waiting. Wholly personal: it rides in this Warden's own state
   *  and never writes to the shared book except through the
   *  Warden's own counted acts, like everything else here.
   *  ironDead is server-owned once true (see actions.ts mpAct). */
  r32mp?: MpR32Book;
  /** Round thirty-three: this Warden's Wide Harbor book in a shared
   *  world — the opening they began in, the epithet the harbor
   *  speaks of them, and the Undertide's account: whether they stand
   *  in the drowned country now, how many of the seven stages stand
   *  passed, and whether they have returned as a Ghost. The Ghost
   *  title is server-owned once true (see actions.ts mpAct). */
  r33mp?: MpR33Book;
}

/** Round thirty-three: a Warden's Undertide & epithet book in a
 *  shared world. Personal, like every book here — the shared parts
 *  of the Wide Harbor (the board, the bounties, the events) live in
 *  the world state, not in this book. */
export interface MpR33Book {
  ghost: boolean;
  inHell: boolean;
  hellStage: number; // 0..7
  hellAttempts: number;
  epithet: string;
  openingId: string;
}

export const defaultMpR33 = (): MpR33Book => ({
  ghost: false,
  inHell: false,
  hellStage: 0,
  hellAttempts: 0,
  epithet: "",
  openingId: "",
});

/** Read a Warden's Wide Harbor book off their state, filling the
 *  round-thirty-three defaults for Wardens forged before it. */
export function mpR33Of(me: MpPlayerState): MpR33Book {
  const b = me.r33mp;
  if (!b || typeof b !== "object") return defaultMpR33();
  return {
    ghost: b.ghost === true,
    inHell: b.inHell === true,
    hellStage: typeof b.hellStage === "number" ? Math.min(7, Math.max(0, Math.floor(b.hellStage))) : 0,
    hellAttempts: typeof b.hellAttempts === "number" ? Math.max(0, Math.floor(b.hellAttempts)) : 0,
    epithet: typeof b.epithet === "string" ? b.epithet : "",
    openingId: typeof b.openingId === "string" ? b.openingId : "",
  };
}

/** Round thirty-two: the shared-world hearth book. Hunger follows
 *  the solo scale (0 fed … 100 starving). The companion here is
 *  Wick alone — the harbor dog keeps solo hearths, where the pet
 *  book lives; the kid's stair exists in every Vesskar. */
export interface MpR32Book {
  hunger: number;
  iron: boolean;
  ironDead: boolean;
  companion: {
    kind: "kid";
    name: string;
    stance: number;
    hunger: number;
    fedDay: number;
    neglectDays: number;
    metDay: number;
    lastWhy: string;
  } | null;
  kidMet: boolean;
  kidHelped: number;
  spots: Record<string, number>;
  foodExpiry: Record<string, number>;
  pendingTravel: string;
  lastDay: number;
}

export const defaultMpR32 = (iron = false): MpR32Book => ({
  hunger: 30,
  iron,
  ironDead: false,
  companion: null,
  kidMet: false,
  kidHelped: 0,
  spots: {},
  foodExpiry: {},
  pendingTravel: "",
  lastDay: 1,
});

/** Read a Warden's hearth book off their state, filling the
 *  round-thirty-two defaults for Wardens forged before it existed —
 *  hunger at a neutral band, no companion, Iron off, spots fresh. */
export function mpR32Of(me: MpPlayerState): MpR32Book {
  const b = me.r32mp;
  if (!b || typeof b !== "object") return defaultMpR32(false);
  const d = defaultMpR32(false);
  return {
    hunger: clamp(typeof b.hunger === "number" ? b.hunger : d.hunger, 0, 100),
    iron: b.iron === true,
    ironDead: b.ironDead === true,
    companion:
      b.companion && typeof b.companion === "object"
        ? {
            kind: "kid",
            name: typeof b.companion.name === "string" && b.companion.name ? b.companion.name : "Wick",
            stance: clamp(typeof b.companion.stance === "number" ? b.companion.stance : 0, -100, 100),
            hunger: clamp(typeof b.companion.hunger === "number" ? b.companion.hunger : 40, 0, 100),
            fedDay: typeof b.companion.fedDay === "number" ? b.companion.fedDay : 0,
            neglectDays: typeof b.companion.neglectDays === "number" ? b.companion.neglectDays : 0,
            metDay: typeof b.companion.metDay === "number" ? b.companion.metDay : 1,
            lastWhy: typeof b.companion.lastWhy === "string" ? b.companion.lastWhy : "",
          }
        : null,
    kidMet: b.kidMet === true,
    kidHelped: typeof b.kidHelped === "number" ? Math.max(0, Math.floor(b.kidHelped)) : 0,
    spots: b.spots && typeof b.spots === "object" ? { ...b.spots } : {},
    foodExpiry: b.foodExpiry && typeof b.foodExpiry === "object" ? { ...b.foodExpiry } : {},
    pendingTravel: typeof b.pendingTravel === "string" ? b.pendingTravel : "",
    lastDay: typeof b.lastDay === "number" && b.lastDay >= 1 ? Math.floor(b.lastDay) : 1,
  };
}

/** The hunger's tax on a roll, shared-world book: the same printed
 *  bands as solo (hungerBandOf over the same 0–100 scale). */
const mpHungerPenalty = (book: MpR32Book): number => hungerBandOf(book.hunger).penaltyPct;

export interface MpChron {
  day: number;
  actor: string;
  kind: string;
  text: string;
}

export interface MpVote {
  id: string;
  question: string;
  options: string[];
  ballots: Record<string, number>;
  createdBy: string;
  day: number;
  preset: string;
  resolved: { outcome: string; text: string } | null;
}

export interface MpGroupEvent {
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

export interface MpTrade {
  id: string;
  fromId: number;
  fromName: string;
  toId: number;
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

export interface MpChatMsg {
  id: string;
  playerId: number;
  name: string;
  channel: "world" | "crew";
  text: string;
  day: number;
  at: number;
  /** Round twenty-six: the world's chat filter touched this one. */
  filtered?: boolean;
}

/** Round twenty-six: a report in the host's inbox (host payloads
 *  only — the server strips these for everyone else). */
export interface MpReport {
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

/** Round twenty-six: dev feedback in the host's inbox. */
export interface MpFeedback {
  id: string;
  day: number;
  at: number;
  fromName: string;
  where: string;
  text: string;
}

export interface MpDuel {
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
  /** Round fourteen: spectator bets held in escrow on this duel. */
  bets?: { playerId: number; name: string; side: "from" | "to"; amount: number }[];
}

/** Round fourteen: a stall in a player-run shop. */
export interface MpShop {
  id: string;
  ownerId: number;
  ownerName: string;
  itemId: string;
  itemName: string;
  price: number;
  qty: number;
  day: number;
}

export interface MpWar {
  faction: string;
  factionName: string;
  turf: string;
  declaredBy: string;
  day: number;
  contributions: Record<string, number>;
}

/** Round thirty-one: one planted case in a shared world, as the
 *  payload carries it. framerName is the public label until the
 *  case is exposed (the server sanitizes every payload but the
 *  framer's own) — the panel prints what the world may know. */
export interface MpFrameCase {
  id: string;
  framerId: number;
  framerName: string;
  publicLabel: string;
  targetKind: "npc" | "warden";
  targetId: string;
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

export interface MpWorldState {
  name: string;
  groupName: string;
  /** Round eleven: the world's harbor seed and opening mood (older
   *  worlds predate seeds and simply don't carry them). */
  seed?: string;
  harborMood?: string;
  day: number;
  weather: string;
  factions: Record<FactionId, number>;
  dead: string[];
  deaths: { npc: string; day: number; cause: string; by: string }[];
  wardenDeaths?: { name: string; child: string; day: number; cause: string }[];
  chronicle: MpChron[];
  dayActions: Record<string, number>;
  paceQuota: number;
  votes: MpVote[];
  groupEvent: MpGroupEvent | null;
  /** Round twenty-seven: the shared Bell Day (day 10) and any
   *  gathering currently on the table. */
  bell: { day: number; joined: string[] } | null;
  gathering: {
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
  ended: {
    title: string;
    text: string;
    parts: { name: string; part: string }[];
    day: number;
  } | null;
  trades: MpTrade[];
  chat: MpChatMsg[];
  duels: MpDuel[];
  war: MpWar | null;
  control: Record<string, string>;
  /** Round fourteen: host law, crew treasury, officers, titles, shops. */
  rules?: { pvp: boolean; hardcore: boolean; preset: string };
  /** Round thirty-one: the shared framing book and the harbor
   *  souls the Salt Cells currently hold in this world. */
  frames31?: MpFrameCase[];
  jailed31?: Record<string, number>;
  treasury?: number;
  treasuryLog?: { day: number; name: string; text: string }[];
  officers?: number[];
  titles?: Record<string, string>;
  shops?: MpShop[];
  /** Round twenty-six: stranger-proofing — visibility, chat
   *  strictness, moderation state, and the host's inbox. */
  visibility?: "code" | "open";
  strictness?: "relaxed" | "standard" | "strict";
  muted?: number[];
  bannedNames?: string[];
  reports?: MpReport[];
  feedback?: MpFeedback[];
  /** Round twenty-nine: the shared Gilded Eel — one card and one
   *  book for the whole crew, settled at the shared dawn. */
  eel?: {
    day: number;
    bouts: { a: string; b: string; pA: number }[];
    bets: {
      id: string;
      playerId: number;
      name: string;
      label: string;
      pick: string;
      stake: number;
      odds: number;
      pWin: number;
      settleDay: number;
      status: string;
    }[];
  } | null;
  /** Round thirty-three: the shared Harbor Board — gigs, bounties,
   *  and the waiting NPC-started event, held in common by the whole
   *  crew and settled by the server (mpBoard33). */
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
      targetId: string;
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

interface MpPlayerRow {
  id: number;
  name: string;
  lastSeen: string;
  state: MpPlayerState;
}

type MpPayload = ApiResponse<typeof api, "mpGetWorld">;
type MpFreeformResult = ApiResponse<typeof api, "resolveMpFreeform">;

interface Seat {
  worldId: number;
  playerId: number;
  token: string;
  hostToken?: string;
  worldName: string;
  wardenName: string;
  code: string;
}

const SEATS_KEY = "vesskar_mp_seats";

function loadSeats(): Seat[] {
  try {
    const raw = localStorage.getItem(SEATS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is Seat =>
        !!s &&
        typeof s === "object" &&
        typeof (s as Seat).worldId === "number" &&
        typeof (s as Seat).token === "string",
    );
  } catch {
    return [];
  }
}

function saveSeat(seat: Seat): void {
  try {
    const seats = loadSeats().filter(
      (s) => !(s.worldId === seat.worldId && s.playerId === seat.playerId),
    );
    localStorage.setItem(SEATS_KEY, JSON.stringify([seat, ...seats].slice(0, 12)));
  } catch {
    /* the seat simply won't persist on this device */
  }
}

function dropSeat(seat: Seat): void {
  try {
    localStorage.setItem(
      SEATS_KEY,
      JSON.stringify(
        loadSeats().filter(
          (s) => !(s.worldId === seat.worldId && s.playerId === seat.playerId),
        ),
      ),
    );
  } catch {
    /* nothing to clean */
  }
}

function parseWorld(json: string): MpWorldState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    console.error("[heal-mp] world-parse");
    parsed = {};
  }
  const p = (parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? parsed
    : {}) as MpWorldState;
  const arr = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
  return {
    ...p,
    factions: Object.assign(
      { guild: 45, watch: 50, docks: 55, ledger: 20, temple: 45 },
      p.factions,
    ),
    dead: arr(p.dead),
    deaths: arr(p.deaths),
    wardenDeaths: arr(p.wardenDeaths),
    chronicle: arr(p.chronicle),
    dayActions: p.dayActions ?? {},
    votes: arr(p.votes),
    notes: arr(p.notes),
    bonds: p.bonds ?? {},
    shelter: p.shelter ?? {},
    groupEvent: p.groupEvent ?? null,
    bell: p.bell ?? null,
    gathering: p.gathering ?? null,
    ended: p.ended ?? null,
    trades: arr(p.trades),
    chat: arr(p.chat),
    duels: arr(p.duels),
    war: p.war ?? null,
    control: p.control ?? {},
    rules: p.rules,
    treasury: typeof p.treasury === "number" ? p.treasury : 0,
    treasuryLog: arr(p.treasuryLog),
    officers: arr(p.officers),
    titles: p.titles ?? {},
    shops: arr(p.shops),
    visibility: p.visibility === "open" ? "open" : "code",
    strictness:
      p.strictness === "relaxed" || p.strictness === "strict"
        ? p.strictness
        : "standard",
    muted: arr(p.muted),
    bannedNames: arr(p.bannedNames),
    reports: arr(p.reports),
    feedback: arr(p.feedback),
    frames31: Array.isArray(p.frames31) ? p.frames31 : [],
    jailed31: p.jailed31 && typeof p.jailed31 === "object" ? p.jailed31 : {},
  };
}

export function recordMpGoldFlow(state: MpPlayerState, delta: number): MpPlayerState {
  const amount = Math.floor(Math.abs(delta));
  if (!amount) return state;
  const stats = state.goldStats ?? { earned: 0, spent: 0, baseline: state.gold };
  return {
    ...state,
    goldStats: {
      ...stats,
      ...(delta > 0
        ? { flowEarned: (stats.flowEarned ?? 0) + amount }
        : { flowSpent: (stats.flowSpent ?? 0) + amount }),
    },
  };
}

function parsePlayer(json: string): MpPlayerState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    console.error("[heal-mp] seat-parse");
    parsed = {};
  }
  const p = (parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? parsed
    : {}) as MpPlayerState;
  const num = (v: unknown, d: number, lo: number, hi: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  return {
    ...p,
    wardenName: typeof p.wardenName === "string" ? p.wardenName : "",
    reputation: num(p.reputation, 50, 0, 100),
    karma: num(p.karma, 0, -100, 100),
    power: num(p.power, 20, 0, 100),
    wealth: num(p.wealth, 30, 0, 100),
    health: num(p.health, 100, 1, 100),
    gold: Math.floor(num(p.gold, 0, 0, 1_000_000)),
    goldStats:
      p.goldStats && typeof p.goldStats === "object"
        ? {
            earned: Math.floor(num(p.goldStats.earned, 0, 0, 100_000_000)),
            spent: Math.floor(num(p.goldStats.spent, 0, 0, 100_000_000)),
            baseline: Math.floor(num(p.goldStats.baseline, Math.floor(num(p.gold, 0, 0, 1_000_000)), -100_000_000, 100_000_000)),
            ...(typeof p.goldStats.flowEarned === "number" && p.goldStats.flowEarned > 0
              ? { flowEarned: Math.min(5_000, Math.floor(p.goldStats.flowEarned)) }
              : {}),
            ...(typeof p.goldStats.flowSpent === "number" && p.goldStats.flowSpent > 0
              ? { flowSpent: Math.min(5_000, Math.floor(p.goldStats.flowSpent)) }
              : {}),
          }
        : {
            earned: 0,
            spent: 0,
            baseline: Math.floor(num(p.gold, 0, 0, 1_000_000)),
          },
    heat: num(p.heat, 0, 0, 100),
    relationships:
      p.relationships && typeof p.relationships === "object" && !Array.isArray(p.relationships)
        ? p.relationships
        : {},
    inventory:
      p.inventory && typeof p.inventory === "object" && !Array.isArray(p.inventory)
        ? p.inventory
        : {},
    record: Array.isArray(p.record) ? p.record.slice(-60) : [],
    chronicle: Array.isArray(p.chronicle) ? p.chronicle.slice(-300) : [],
    journal: Array.isArray(p.journal) ? p.journal.slice(-40) : [],
    news: Array.isArray(p.news) ? p.news.slice(-40) : [],
    flags: Array.isArray(p.flags) ? p.flags.filter((f) => typeof f === "string").slice(-1200) : [],
    skills: Array.isArray(p.skills) ? p.skills.filter((f) => typeof f === "string").slice(0, 200) : [],
    sentence: Math.floor(num(p.sentence, 0, 0, 9999)),
    bail: typeof p.bail === "number" ? p.bail : 0,
    bailDenied: p.bailDenied === true,
    onBail: p.onBail === true,
    bailBy: typeof p.bailBy === "string" ? p.bailBy : "",
    bailDebt: typeof p.bailDebt === "number" ? p.bailDebt : 0,
    bailById: typeof p.bailById === "number" ? p.bailById : 0,
    clan: Array.isArray(p.clan) ? p.clan : [],
    feats: Array.isArray(p.feats)
      ? p.feats.filter((f): f is string => typeof f === "string")
      : [],
    claimedFeats: Array.isArray(p.claimedFeats)
      ? p.claimedFeats.filter((f): f is string => typeof f === "string")
      : [],
    path: p.path === "good" || p.path === "evil" || p.path === "neutral" ? p.path : null,
    identity:
      p.identity && typeof p.identity === "object"
        ? {
            skin: typeof p.identity.skin === "string" ? p.identity.skin : "",
            heritage: typeof p.identity.heritage === "string" ? p.identity.heritage : "",
            gender: typeof p.identity.gender === "string" ? p.identity.gender : "",
            orientation: typeof p.identity.orientation === "string" ? p.identity.orientation : "",
            languages: Array.isArray(p.identity.languages)
              ? p.identity.languages.filter((l): l is string => typeof l === "string").slice(0, 6)
              : [],
          }
        : undefined,
  };
}

function parsePayload(payload: MpPayload): {
  world: MpWorldState;
  players: MpPlayerRow[];
  closed: boolean;
  isHost: boolean;
  code: string;
} {
  return {
    world: parseWorld(payload.worldJson),
    players: payload.players.map((p) => ({
      id: p.id,
      name: p.name,
      lastSeen: p.lastSeen,
      state: parsePlayer(p.stateJson),
    })),
    closed: payload.closed,
    isHost: payload.isHost,
    code: payload.code,
  };
}

const STARTING_RELATIONSHIPS: Record<string, number> = {
  mara: 5, isolde: 0, tomas: 10, sella: 0, pip: 0, bram: 0, odessa: 0,
  kasper: 0, yara: 0, anselm: 5, nessa: 5, joren: 0, ines: 0, vex: -10,
  corin: -10, lace: 0,
};

function presenceLabel(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 3) return "Here now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function bondLabel(v: number): string {
  if (v >= 40) return "Sworn ally";
  if (v >= 15) return "Ally";
  if (v > -15) return "Unwritten";
  if (v > -40) return "Rival";
  return "Sworn rival";
}

const bondKey = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function Meter({ value, min, max, danger }: { value: number; min: number; max: number; danger?: boolean }) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-alt)]"
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
    >
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${pct}%`,
          backgroundColor: danger ? "var(--danger)" : "var(--accent)",
        }}
      />
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px] leading-relaxed";
const labelCls =
  "font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase";

// ---------------- Warden creation (shared by create & join) ----------------

function WardenForge({
  submitLabel,
  pending,
  error,
  onSubmit,
}: {
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (state: MpPlayerState) => void;
}) {
  const [name, setName] = useState("");
  const [classId, setClassId] = useState<string>("enforcer");
  const [build, setBuild] = useState<CustomBuildDef>(emptyBuild());
  const [pastId, setPastId] = useState<string>("ex_smuggler");
  const [pastText, setPastText] = useState("");
  const [echo, setEcho] = useState<string>("owed");
  const [path, setPath] = useState<string>("none");
  // Round thirty-two: the Iron bargain, sworn (or not) at the forge.
  const [iron, setIron] = useState(false);
  // Round thirty-three: the opening this Warden's shared story
  // begins in — the same twenty-six the solo forge offers.
  const [openingId, setOpeningId] = useState("");
  const [identity, setIdentity] = useState<WardenIdentity>({
    skin: "",
    heritage: "",
    gender: "",
    orientation: "",
    languages: [],
  });
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = () => {
    const wardenName = name.trim();
    if (!wardenName) {
      setLocalError("Name your Warden first — the chronicle writes names, not blanks.");
      return;
    }
    const state: MpPlayerState = {
      wardenName,
      classId: null,
      customBuild: null,
      pastId: null,
      pastText: "",
      reputation: 50,
      karma: 0,
      power: 20,
      wealth: 30,
      health: 100,
      gold: 40,
      relationships: { ...STARTING_RELATIONSHIPS },
      skills: [],
      skillPoints: 1,
      inventory: {},
      heat: 0,
      record: [],
      sentence: 0,
      arrestPending: false,
      schemes: 0,
      decisions: 0,
      seenChronicle: 0,
      bail: 0,
      bailDenied: false,
      onBail: false,
      bailBy: "",
      bailDebt: 0,
      bailById: 0,
      clan: [],
      path: null,
      identity,
      feats: [],
      claimedFeats: [],
      r32mp: defaultMpR32(iron),
      r33mp: { ...defaultMpR33(), openingId },
    };
    if (path === "good" || path === "evil" || path === "neutral") {
      state.path = path;
      // The declaration itself moves the harbor, as it does solo.
      if (path === "good") state.karma = clamp(state.karma + 5, -100, 100);
      else if (path === "evil") state.karma = clamp(state.karma - 5, -100, 100);
    }
    const applyFx = (fx: {
      power?: number; wealth?: number; reputation?: number; karma?: number; gold?: number;
      npcs?: Partial<Record<NpcId, number>>;
    }) => {
      if (fx.power) state.power = clamp(state.power + fx.power, 0, 100);
      if (fx.wealth) state.wealth = clamp(state.wealth + fx.wealth, 0, 100);
      if (fx.reputation) state.reputation = clamp(state.reputation + fx.reputation, 0, 100);
      if (fx.karma) state.karma = clamp(state.karma + fx.karma, -100, 100);
      if (fx.gold) state.gold = Math.max(0, state.gold + fx.gold);
      if (fx.npcs) {
        for (const [id, d] of Object.entries(fx.npcs)) {
          if (d) state.relationships[id] = clamp((state.relationships[id] ?? 0) + d, -100, 100);
        }
      }
    };
    if (classId === "custom") {
      const problem = buildReady(build);
      if (problem) {
        setLocalError(problem);
        return;
      }
      state.classId = "custom";
      state.customBuild = { ...build, name: build.name.trim() };
      applyFx(buildStartEffects(state.customBuild));
      state.skills = [...build.skills];
      state.skillPoints = 0; // the forge's price: skills bought up front
    } else {
      const cls = CLASSES.find((c) => c.id === classId);
      if (!cls) {
        setLocalError("Pick a class — or forge your own.");
        return;
      }
      state.classId = cls.id;
      applyFx(cls.start);
    }
    if (pastId === "custom") {
      if (!pastText.trim()) {
        setLocalError("Write your past — a line or two the harbor can hold you to.");
        return;
      }
      state.pastId = "custom";
      state.pastText = pastText.trim().slice(0, 300);
      const e = CUSTOM_PAST_ECHOES.find((x) => x.id === echo);
      if (e) applyFx(e.start);
    } else {
      const past = PASTS.find((p) => p.id === pastId);
      if (!past) {
        setLocalError("Pick a past — or write your own.");
        return;
      }
      state.pastId = past.id;
      applyFx(past.start);
    }
    state.goldStats = { earned: 0, spent: 0, baseline: state.gold };
    setLocalError(null);
    onSubmit(state);
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="mp-warden-name" className={labelCls}>
          Your Warden's name — every deed in this world is signed with it
        </label>
        <input
          id="mp-warden-name"
          type="text"
          {...FIELDS.mpCreateWorld.wardenName}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Wren Halloway"
          className={`${inputCls} mt-1.5`}
        />
      </div>

      <div>
        <p className={labelCls}>Your class — or forge your own build</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {CLASSES.map((cls) => (
            <button
              key={cls.id}
              type="button"
              aria-pressed={classId === cls.id}
              onClick={() => setClassId(cls.id)}
              className={`rounded-xl border-2 bg-[var(--surface)] px-3 py-2.5 text-left ${
                classId === cls.id ? "border-[var(--accent)]" : "border-[var(--border)]"
              }`}
            >
              <span className="font-display text-sm font-bold">{cls.name}</span>
              <span className="block text-xs text-[var(--dim)]">{cls.epithet} · {cls.startText}</span>
            </button>
          ))}
          <button
            type="button"
            aria-pressed={classId === "custom"}
            onClick={() => setClassId("custom")}
            className={`rounded-xl border-2 bg-[var(--surface)] px-3 py-2.5 text-left ${
              classId === "custom" ? "border-[var(--accent)]" : "border-[var(--border)]"
            }`}
          >
            <span className="font-display text-sm font-bold">Forge my own build</span>
            <span className="block text-xs text-[var(--dim)]">
              Place your own strengths, pick your own schools — no preset life required.
            </span>
          </button>
        </div>
        {classId === "custom" && (
          <div className="mt-3 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
            <CustomBuildEditor value={build} onChange={setBuild} />
          </div>
        )}
      </div>

      <div>
        <p className={labelCls}>Your opening — how your story in this world begins</p>
        <select
          aria-label="Your opening in this shared world"
          value={openingId}
          onChange={(e) => setOpeningId(e.target.value)}
          className={`${inputCls} mt-2`}
        >
          <option value="">Let the harbor choose</option>
          {OPENINGS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title} — {o.forgeLine ?? o.beganLine}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
          Twenty-six beginnings, each in the orbit of one of the harbor's own. In a
          shared world the opening is carried on your card — the crew will know
          which shore you came in on.
        </p>
      </div>

      <div>
        <p className={labelCls}>Your past — who you were before the seal</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PASTS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={pastId === p.id}
              onClick={() => setPastId(p.id)}
              className={`font-display min-h-10 rounded-full border px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
                pastId === p.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[#101216]"
                  : "border-[var(--border)]"
              }`}
            >
              {p.name}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={pastId === "custom"}
            onClick={() => setPastId("custom")}
            className={`font-display min-h-10 rounded-full border px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
              pastId === "custom"
                ? "border-[var(--accent)] bg-[var(--accent)] text-[#101216]"
                : "border-[var(--border)]"
            }`}
          >
            Write my own
          </button>
        </div>
        {pastId !== "custom" ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
            {PASTS.find((p) => p.id === pastId)?.desc}
          </p>
        ) : (
          <div className="mt-2 space-y-3">
            <textarea
              aria-label="Your written past"
              value={pastText}
              maxLength={300}
              onChange={(e) => setPastText(e.target.value)}
              rows={3}
              placeholder="Who were you before the seal? A bell-founder's runaway daughter, a tax-farmer who burned his own books… the harbor will hold you to it."
              className={inputCls}
            />
            <div>
              <p className={labelCls}>And its echo — how the harbor remembers it</p>
              <div className="mt-1.5 space-y-2">
                {CUSTOM_PAST_ECHOES.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    aria-pressed={echo === e.id}
                    onClick={() => setEcho(e.id)}
                    className={`w-full rounded-lg border-2 px-3 py-2 text-left ${
                      echo === e.id ? "border-[var(--accent)]" : "border-[var(--border)]"
                    }`}
                  >
                    <span className="text-sm font-semibold">{e.name}</span>
                    <span className="block text-xs leading-relaxed text-[var(--dim)]">{e.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div>
        <p className={labelCls}>The Warden, in the flesh — all optional</p>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {(
            [
              { key: "skin", label: "Skin", options: SKIN_TONES },
              { key: "heritage", label: "Heritage", options: HERITAGES },
              { key: "gender", label: "Gender", options: GENDERS.filter((g) => g !== "Another word of my own") },
              { key: "orientation", label: "Your heart answers to", options: ORIENTATIONS },
            ] as { key: "skin" | "heritage" | "gender" | "orientation"; label: string; options: string[] }[]
          ).map((f) => (
            <div key={f.key}>
              <label htmlFor={`mp-id-${f.key}`} className="text-xs font-semibold text-[var(--dim)]">{f.label}</label>
              <select
                id={`mp-id-${f.key}`}
                value={identity[f.key]}
                onChange={(e) => setIdentity({ ...identity, [f.key]: e.target.value })}
                className="mt-0.5 min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
              >
                <option value="">Unchosen</option>
                {f.options.map((o) => (<option key={o} value={o}>{o}</option>))}
              </select>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LANGUAGE_OPTIONS.map((lang) => {
            const picked = identity.languages.includes(lang);
            return (
              <button
                key={lang}
                type="button"
                aria-pressed={picked}
                onClick={() =>
                  setIdentity({
                    ...identity,
                    languages: picked
                      ? identity.languages.filter((l) => l !== lang)
                      : [...identity.languages, lang].slice(0, 6),
                  })
                }
                className={`min-h-9 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${picked ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
              >
                {lang}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className={labelCls}>Your road — in a shared world, roads are duties</p>
        <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Choose your road">
          {[
            { id: "none", label: "No road — deeds will name it" },
            { id: "good", label: "The good road" },
            { id: "neutral", label: "The middle of the river" },
            { id: "evil", label: "The left-hand road" },
          ].map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={path === o.id}
              onClick={() => setPath(o.id)}
              className={`font-display min-h-10 rounded-lg px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
                path === o.id
                  ? "bg-[var(--accent)] text-[#101216]"
                  : "border border-[var(--border)]"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
          Good-road Wardens are tasked with stopping evil-road ones — and
          the Temple and Guild pay a bounty of 20 gold when one of theirs
          bests the other side in a duel. The Ledger pays its own side the
          same. The middle of the river is a road too: neutral Wardens are
          nobody's quarry and nobody's champion — no bounty flows to or
          from them, and both sides court and distrust them in equal
          measure. The harbor holds every road to its word.
        </p>
      </div>

      <div>
        <p className={labelCls}>⚔ The Iron Warden bargain — optional, and forever</p>
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
          Swear it, and <strong className="text-[var(--text)]">death is final for this Warden</strong> in
          this world: when their health gives out, the run ends — an
          end-of-run summary is read, the chronicle keeps their name,
          and this Warden writes no more deeds here. It binds this
          Warden only: every other Warden in the world, and the host's
          controls, are untouched by it. There is no unswearing it.
        </p>
        <button
          type="button"
          aria-pressed={iron}
          aria-label="Swear the Iron Warden bargain for this Warden in this world"
          onClick={() => setIron((v) => !v)}
          className={`font-display mt-2 min-h-11 w-full rounded-xl px-6 py-2.5 text-xs font-bold tracking-widest uppercase ${
            iron ? "bg-[var(--danger)] text-white" : "border border-[var(--border)]"
          }`}
        >
          {iron ? "⚔ Iron Warden — death is final" : "Swear the Iron bargain"}
        </button>
      </div>

      {(localError || error) && (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {localError ?? error}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={submit}
        className="font-display min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase disabled:opacity-60"
      >
        {pending ? "The harbor is deciding…" : submitLabel}
      </button>
    </div>
  );
}

// ---------------- Authored moves in the shared city ----------------

interface MoveResult {
  me: MpPlayerState;
  outcome: string;
  factionDeltas?: Partial<Record<FactionId, number>>;
  chronicle?: string;
}

interface MpMove {
  id: string;
  label: string;
  detail: string;
  tone: "kind" | "bold" | "ruthless" | "shrewd";
  disabledReason?: (me: MpPlayerState, world: MpWorldState) => string | null;
  run: (me: MpPlayerState, world: MpWorldState) => MoveResult;
}

const rel = (me: MpPlayerState, world: MpWorldState, id: NpcId, d: number) => {
  if (world.dead.includes(id)) return;
  me.relationships[id] = clamp((me.relationships[id] ?? 0) + d, -100, 100);
};

const MOVES: MpMove[] = [
  {
    id: "cranes",
    label: "Work the crane rows",
    detail: "Honest labor beside Tomas' crews. Modest coin, real standing.",
    tone: "bold",
    run: (me, world) => {
      const gold = 8 + Math.floor(Math.random() * 7);
      const next = { ...me, gold: me.gold + gold };
      rel(next, world, "tomas", 2);
      return {
        me: next,
        outcome: `You haul until your shoulders sing and the paymaster counts out ${gold} gold without being asked twice. The crews nod at you differently now.`,
        factionDeltas: { docks: 2 },
      };
    },
  },
  {
    id: "guild_errand",
    label: "Run an errand for the Guild",
    detail: "Sealed papers, sealed lips. The Guild pays on time and remembers who served.",
    tone: "shrewd",
    run: (me) => {
      const next = { ...me, gold: me.gold + 10, karma: clamp(me.karma - 1, -100, 100) };
      return {
        me: next,
        outcome: "The factor takes the papers, weighs your silence, and pays 10 gold for both. Sella Vane will hear your name in the kind column.",
        factionDeltas: { guild: 2 },
      };
    },
  },
  {
    id: "patrol",
    label: "Walk a patrol with the Watch",
    detail: "Lantern-lit and visible. Your own book thins while you carry the light.",
    tone: "bold",
    run: (me, world) => {
      const next = {
        ...me,
        power: clamp(me.power + 2, 0, 100),
        heat: clamp(me.heat - 4, 0, 100),
      };
      rel(next, world, "isolde", 2);
      return {
        me: next,
        outcome: "Yara Flint falls in beside you without a word. By the third street, the night feels patrolled — and the morning briefing will say the Warden walked it personally.",
        factionDeltas: { watch: 3 },
      };
    },
  },
  {
    id: "medicine",
    label: "Carry medicine to the wards",
    detail: "Four gold of fever-bark and tonic, carried where it's needed. Costs coin, buys the harbor's heart.",
    tone: "kind",
    disabledReason: (me) => (me.gold < 4 ? "Needs 4 gold of medicine" : null),
    run: (me, world) => {
      const next = { ...me, gold: me.gold - 4, karma: clamp(me.karma + 6, -100, 100) };
      rel(next, world, "ines", 6);
      rel(next, world, "pip", 4);
      return {
        me: next,
        outcome: "Ines Marlowe checks the bundle, then checks you — and something in her face files you under 'the other kind of Warden.' In the wards, your name is said over soup tonight.",
        factionDeltas: { temple: 3 },
        chronicle: `Warden ${me.wardenName} carried medicine into the lower wards at their own expense. The wards remember who comes when the fever does.`,
      };
    },
  },
  {
    id: "gull",
    label: "Drink at the Drowned Gull",
    detail: "Nessa's neutral ground. An evening of listening is an armory of whispers.",
    tone: "shrewd",
    run: (me, world) => {
      const next = { ...me, power: clamp(me.power + 3, 0, 100) };
      const alive = CAST.filter((c) => !world.dead.includes(c.id) && c.id !== "vex");
      const pick = alive[Math.floor(Math.random() * alive.length)];
      if (pick) rel(next, world, pick.id, 5);
      return {
        me: next,
        outcome: `You buy one round and hear three wars' worth of harbor business. ${pick ? `${pick.name.split(" ")[0]} leaves warmer toward you than they arrived.` : ""} Knowledge is just power that hasn't stood up yet — yours just stood up.`,
      };
    },
  },
  {
    id: "dark_water",
    label: "Run cargo on the dark water",
    detail: "Unlit, untaxed, well-paid. Mara's people are hiring — and the Watch's book is open.",
    tone: "shrewd",
    run: (me, world) => {
      const next = {
        ...me,
        gold: me.gold + 16,
        heat: clamp(me.heat + 6, 0, 100),
      };
      rel(next, world, "mara", 4);
      return {
        me: next,
        outcome: "The barge slides home before dawn, 16 gold heavier and one lantern never lit. Somewhere across the harbor, a patrol writes down a time and a wake — not a name. Not yet.",
        factionDeltas: { docks: 1 },
        chronicle: `Unlit cargo moved on the dark water last night, and Warden ${me.wardenName}'s name was on the manifest Mara Quill didn't burn.`,
      };
    },
  },
  {
    id: "collect",
    label: "Collect for the Pale Ledger",
    detail: "Corin's polite work, farmed out. Good coin. The wards will know whose knock it was.",
    tone: "ruthless",
    run: (me, world) => {
      const next = {
        ...me,
        gold: me.gold + 12,
        karma: clamp(me.karma - 5, -100, 100),
        heat: clamp(me.heat + 3, 0, 100),
      };
      rel(next, world, "corin", 3);
      return {
        me: next,
        outcome: "You knock politely, the way Corin taught the harbor to dread, and a widow's table-money changes hands. 12 gold. The street watches you leave the way streets watch weather.",
        factionDeltas: { ledger: 4 },
        chronicle: `Warden ${me.wardenName} collected for the Pale Ledger in person. The lower wards have updated what the crew's name means to them.`,
      };
    },
  },
  {
    id: "threaten",
    label: "Make an example in the square",
    detail: "Public, loud, and meant to travel. Power now; a page in the book forever.",
    tone: "ruthless",
    run: (me) => {
      const next = {
        ...me,
        power: clamp(me.power + 4, 0, 100),
        karma: clamp(me.karma - 6, -100, 100),
        reputation: clamp(me.reputation - 2, 0, 100),
        heat: clamp(me.heat + 8, 0, 100),
      };
      return {
        me: next,
        outcome: "You pick the debtor with the loudest friends and correct him in front of all of them. By dusk the story has grown teeth. By night, a Watch clerk has written it down.",
        chronicle: `Warden ${me.wardenName} made a public example in the square. The harbor repeats it in the tone you'd expect — and the Watch's book grows by a page with their name on it.`,
      };
    },
  },
  {
    id: "feed",
    label: "Feed the dock families",
    detail: "Eight gold of bread, stew, and lamp oil, given where the cameras of the harbor — its people — all see.",
    tone: "kind",
    disabledReason: (me) => (me.gold < 8 ? "Needs 8 gold of food" : null),
    run: (me, world) => {
      const next = {
        ...me,
        gold: me.gold - 8,
        karma: clamp(me.karma + 7, -100, 100),
        reputation: clamp(me.reputation + 4, 0, 100),
      };
      rel(next, world, "tomas", 5);
      rel(next, world, "pip", 5);
      return {
        me: next,
        outcome: "No speeches — Tomas wouldn't allow one. Just full bowls and your hands among the servers'. Pip eats standing next to you like a small bodyguard. The crews' standing with the whole crew rises with the steam.",
        factionDeltas: { docks: 3 },
        chronicle: `Warden ${me.wardenName} fed the dock families out of their own purse. In the crane rows, the crew's name is now spoken at tables.`,
      };
    },
  },
  {
    id: "train",
    label: "Train with Yara Flint",
    detail: "The Watch's fastest blade, an hour, no mercy. Power, honestly earned.",
    tone: "bold",
    disabledReason: (_me, world) =>
      world.dead.includes("yara") ? "Yara Flint is dead in this world" : null,
    run: (me, world) => {
      const next = { ...me, power: clamp(me.power + 3, 0, 100) };
      rel(next, world, "yara", 4);
      return {
        me: next,
        outcome: "She disarms you four times and compliments you once, in that order of generosity. You leave bruised, better, and — rarest of all — respected by the Watch's right hand.",
      };
    },
  },
  {
    id: "rest",
    label: "Rest at the shared base",
    detail: "Your bunk, your broth, your name off the street for a while. Mend, and let the book cool.",
    tone: "kind",
    run: (me) => {
      const next = {
        ...me,
        health: clamp(me.health + 18, 0, 100),
        heat: clamp(me.heat - 2, 0, 100),
      };
      return {
        me: next,
        outcome: `You sleep the sleep of the unhunted-for-now, and wake with your hands steady and your name a little quieter in the morning briefing. Health ${me.health} → ${next.health}${next.heat !== me.heat ? ` · the book cools as you rest: heat ${Math.round(me.heat)} → ${Math.round(next.heat)}` : ""}. Resting spends your turn; the world's day turns on the crew's clock, at the top of the page.`,
      };
    },
  },
  {
    id: "cups_gamble",
    label: "⚄ Play the shell sharp's cups — 10 gold",
    detail: "A framed gamble: jackpot, honest win, empty cup, or a scene the Watch notices. Your skills bend it a little; nothing guarantees it.",
    tone: "bold",
    disabledReason: (me) => (me.gold < 10 ? "Needs 10 gold to stake" : null),
    run: (me) => {
      const roll = Math.random();
      const luck =
        (me.skills.includes("light_fingers") ? 0.04 : 0) +
        (me.skills.includes("coin_sense") ? 0.04 : 0) +
        (me.karma >= 40 ? 0.02 : 0);
      let next = { ...me, gold: me.gold - 10 };
      if (roll < 0.12 + luck) {
        next = { ...next, gold: next.gold + 45, reputation: clamp(next.reputation + 3, 0, 100) };
        return {
          me: next,
          outcome: "FIRST cup, called loud, in front of witnesses. The sharp pays forty-five gold like a tax to God and the crowd's laugh follows you home. ⚄ The whole crew hears about this one.",
          chronicle: `⚄ Warden ${me.wardenName} called the shell sharp's first cup cold and took 45 gold off the pitch — a jackpot, witnessed, and already growing in the retelling.`,
        };
      }
      if (roll < 0.5 + luck) {
        next = { ...next, gold: next.gold + 22 };
        return {
          me: next,
          outcome: "Second cup, and the ball sits there waiting for you personally. Twenty-two gold changes hands; the sharp bows. Net +12, and the walk home feels shorter.",
        };
      }
      if (roll < 0.85) {
        return {
          me: next,
          outcome: "Third cup: felt, air, and the sharp's clean conscience. Your ten gold joins the harbor's general fund. The cups are honest cups. That's the worst part.",
        };
      }
      next = { ...next, heat: clamp(next.heat + 6, 0, 100) };
      return {
        me: next,
        outcome: "The ball was palmed — you say so, he says worse, a crowd gathers, and a Watch lantern swings toward the noise with your name already in someone's mouth. Net: −10 gold, +6 heat, and an audience you didn't order.",
        chronicle: `⚄ Warden ${me.wardenName}'s cups game ended in a street scene the Watch took notes on. The harbor files it under 'the bad kind of chance'.`,
      };
    },
  },
  {
    id: "faction_trade",
    label: "Run a smuggled silk contract for the Guild — 40 gold",
    detail: "Crew trade: move one bolt of smuggled silk from your pack to the Guild's quiet buyer. Standing bends the welcome; the Watch bends the risk.",
    tone: "shrewd",
    disabledReason: (me) =>
      (me.inventory["smuggled_silk"] ?? 0) < 1
        ? "Needs smuggled silk in your pack (the Night Market sells it)"
        : null,
    run: (me, world) => {
      const inventory = { ...me.inventory };
      const left = (inventory["smuggled_silk"] ?? 0) - 1;
      if (left <= 0) delete inventory["smuggled_silk"];
      else inventory["smuggled_silk"] = left;
      const next = { ...me, inventory, gold: me.gold + 40 };
      return {
        me: next,
        outcome: "The silk changes hands in a doorway that has hosted a thousand such doorways' worth of business. Forty gold, counted twice, and the Guild's quiet buyer uses your name correctly — the whole crew's trade runs a little smoother for it.",
        factionDeltas: { guild: 2, watch: -1 },
        chronicle: `Warden ${me.wardenName} ran a silk contract for the Guild — 40 gold, no questions, the crew's name on the manifest. Trade, in a shared harbor, is a reputation with a price tag.`,
      };
      void world;
    },
  },
];

const VOTE_PRESETS: { id: string; question: string; options: [string, string] }[] = [
  {
    id: "grain",
    question: "Open the grain stores to every ward?",
    options: ["Open them", "Keep them sealed"],
  },
  {
    id: "pardon",
    question: "Pardon every standing warrant — thin every Warden's book by 25?",
    options: ["Pardon all", "No pardons"],
  },
  {
    id: "expel",
    question: "Drive the Pale Ledger's collectors from the dock rows?",
    options: ["Drive them out", "Let them stay"],
  },
  {
    id: "bell",
    question: "Ring the great bell for the harbor's dead at dusk?",
    options: ["Ring it", "Keep the silence"],
  },
];

const KIND_TAGS: Record<string, string> = {
  founding: "Founding",
  join: "Arrival",
  deed: "Deed",
  kill: "☠ Death",
  vote: "The Vote",
  gift: "Gift",
  trial: "Trial",
  arrest: "Arrest",
  prison: "The Cells",
  escape: "Escape",
  release: "Release",
  event: "Harbor Event",
  host: "⚑ Host",
  ending: "The Reckoning",
  shelter: "Shelter",
  bond: "Bonds",
  death: "☠ Death",
  duel: "⚔ Duel",
  raid: "🏴 Raid",
  ward: "🛡 Ward",
  treasury: "🏦 Treasury",
  shop: "🏪 Market",
  trade: "Trade",
  title: "🎖 Title",
  war: "War",
  group: "Crew Matter",
  rumor: "Rumor",
  path: "The Road",
  crew: "The Crew",
  vote_result: "The Vote",
};

// ---------------- Play view ----------------

interface ActParts {
  me: MpPlayerState;
  countAction?: boolean;
  skipArrest?: boolean;
  chronicle?: { kind: string; text: string }[];
  factionDeltas?: Partial<Record<FactionId, number>>;
  deadAdd?: { npc: string; cause: string }[];
  noteAdd?: { text: string };
  bondDelta?: { otherId: number; delta: number };
  shelterSet?: { targetId: number | null };
  voteCreate?: { question: string; options: string[]; preset: string };
  voteCast?: { voteId: string; option: number };
  voteClose?: { voteId: string };
  groupContribute?: { amount: number };
  bellJoin?: boolean;
  hostGathering?: { kind: string };
  joinGathering?: boolean;
  warContribute?: { amount: number };
  seenChronicle?: number;
  outcome?: string;
  /** Round twenty-three (parity with round twenty-two solo): the
   *  people-and-house reactions riding under this outcome — who
   *  liked it, who didn't, and why. */
  reactions?: Reaction[];
}

/** Round thirty-one: framing in a shared world. The same book as
 *  solo — plant, tend, defend, dig — resolved by the server
 *  (api.mpFrame) and settled at the shared dawn. A plant is not
 *  public ink: the case list shows the framer only as the payload
 *  may show them (the server prints the public label until a case
 *  is exposed). Sentences here are per-Warden, exposures are
 *  chronicle-public, and the sentence changes hands exactly as it
 *  does alone. Shared-world cap: 60 days, printed wherever a
 *  tariff is. */
const MP_FRAME_OFFENSES_UI: { id: string; name: string; baseDays: number; lifeAtQuality: number }[] = [
  { id: "rob_counting", name: "Robbing a counting-house on the Row", baseDays: 4, lifeAtQuality: 0 },
  { id: "rob_premises", name: "Robbing a rival's business premises", baseDays: 3, lifeAtQuality: 0 },
  { id: "smuggle_run", name: "Running a smuggling tide", baseDays: 3, lifeAtQuality: 0 },
  { id: "forge_pages", name: "Forging pages in a debtor's book", baseDays: 4, lifeAtQuality: 0 },
  { id: "crypt_rob", name: "Robbing the bell-founders' crypt", baseDays: 6, lifeAtQuality: 0 },
  { id: "protection", name: "Running a protection racket", baseDays: 5, lifeAtQuality: 0 },
  { id: "murder", name: "A killing in the harbor", baseDays: 12, lifeAtQuality: 85 },
];
const MP_FRAME_METHODS_UI: { id: string; name: string; gold: number; base: number }[] = [
  { id: "plant", name: "Plant the evidence", gold: 25, base: 34 },
  { id: "witness", name: "Steer a witness", gold: 20, base: 30 },
  { id: "forge", name: "Forge the paper", gold: 30, base: 36 },
  { id: "point", name: "Point the Watch", gold: 10, base: 24 },
];

type MpFrameArgs = {
  kind: "commit" | "tend" | "defend";
  caseId?: string;
  targetKind?: "npc" | "warden";
  targetNpc?: string;
  targetPlayerId?: number;
  offenseId?: string;
  methodId?: string;
  actionId?: string;
};

function MpFramingPanel({
  world,
  me,
  myId,
  players,
  busy,
  onFrame,
}: {
  world: MpWorldState;
  me: MpPlayerState;
  myId: number;
  players: MpPlayerRow[];
  busy: boolean;
  onFrame: (args: MpFrameArgs) => void;
}) {
  const [offenseId, setOffenseId] = useState("rob_counting");
  const [targetKey, setTargetKey] = useState("");
  const [methodId, setMethodId] = useState("plant");
  const cases = world.frames31 ?? [];
  const offense = MP_FRAME_OFFENSES_UI.find((o) => o.id === offenseId) ?? MP_FRAME_OFFENSES_UI[0]!;
  const method = MP_FRAME_METHODS_UI.find((m) => m.id === methodId) ?? MP_FRAME_METHODS_UI[0]!;
  const pvpOff = world.rules?.pvp === false;
  const npcTargets = CAST.filter(
    (c) => !world.dead.includes(c.id) && (world.jailed31?.[c.id] ?? 0) <= world.day,
  );
  const wardenTargets = players.filter((p) => p.id !== myId && !p.state.removed);
  const targetOptions: { key: string; label: string }[] = [
    ...npcTargets.map((c) => ({ key: `npc:${c.id}`, label: c.name })),
    ...(pvpOff ? [] : wardenTargets.map((p) => ({ key: `warden:${p.id}`, label: `Warden ${p.name} — a fellow Warden` }))),
  ];
  const picked = targetOptions.find((t) => t.key === targetKey) ?? targetOptions[0];
  const wariness = picked?.key.startsWith("warden:")
    ? (players.find((p) => p.id === Number(picked.key.split(":")[1]))?.state.reputation ?? 50) / 10
    : 8;
  const estQuality = Math.max(5, Math.min(95, Math.round(method.base + me.power * 0.4 + 5 - wariness)));
  const estTariff =
    offense.lifeAtQuality > 0 && estQuality >= offense.lifeAtQuality
      ? 60
      : Math.min(60, Math.max(1, offense.baseDays + Math.floor(estQuality / 30)));
  const estChance = Math.round(Math.max(0.2, Math.min(0.9, 0.55 + (me.power - 45) * 0.006)) * 100);
  const mine = cases.filter((c) => c.framerId === myId && (c.status === "open" || c.status === "convicted"));
  const againstMe = cases.find(
    (c) => c.targetKind === "warden" && c.targetId === String(myId) && c.status === "open",
  );
  const againstMeServing = cases.find(
    (c) => c.targetKind === "warden" && c.targetId === String(myId) && c.status === "convicted" && c.targetServing,
  );
  const settled = cases.filter((c) => c.status === "exposed" || c.status === "collapsed" || c.status === "served").slice(-5);
  const canPlant = me.sentence <= 0 && !me.arrestPending && !me.captured && me.heat >= 10;
  const btn =
    "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
  const selectCls = "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm";
  return (
    <section className="mt-6 rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Framing — the planted page, shared">
      <p className="font-display text-[10px] font-bold tracking-[0.25em] text-[var(--dim)] uppercase">
        🖋 Framing — the planted page
      </p>
      <h2 className="font-display mt-1 text-xl font-bold">Pin a crime on the wrong name</h2>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        Any Warden here can frame a harbor soul — or, where this world's law allows it, another Warden.
        No immunity, and no impunity: investigations close at the shared dawns, trials weigh the planted
        evidence, and <strong className="text-[var(--text)]">an exposed frame hands the framer the sentence
        the framed was going to get</strong>, in front of the whole crew. A shared world's bench caps a
        planted sentence at 60 days. Your book: {me.r31mp?.planted ?? 0} planted · {me.r31mp?.exposed ?? 0}{" "}
        exposed · framed {me.r31mp?.framed ?? 0} time{(me.r31mp?.framed ?? 0) === 1 ? "" : "s"} · exonerated{" "}
        {me.r31mp?.exonerated ?? 0}.
      </p>

      {(againstMe || againstMeServing) && (
        <div className="mt-3 rounded-lg border-2 border-[var(--danger)] bg-[var(--surface-alt)] px-3 py-2.5">
          <p className="font-display text-[11px] font-bold tracking-widest text-[var(--danger)] uppercase">
            ⚖ A case hangs on you
          </p>
          <p className="mt-1 text-sm leading-relaxed">
            <strong>{(againstMe ?? againstMeServing)!.offenseName}</strong> — planted by{" "}
            {(againstMe ?? againstMeServing)!.framerName}, evidence quality{" "}
            {(againstMe ?? againstMeServing)!.quality}.
            {againstMeServing
              ? " It held, and you are serving its sentence — but the digging does not stop at the cell door, and the investigation keeps closing on your framer too. An exposure frees you and hands them the days."
              : ` The bench hears it at dawn on day ${againstMe!.trialDay}. If it holds: ${againstMe!.tariffDays} days.`}
          </p>
          {againstMeServing && (
            <>
              <p className="mt-1.5 text-[11px] text-[var(--dim)]">
                Your digging: {Math.floor(againstMeServing.dig)}/100 — at 100 you name the hand and expose it, from inside the Cells as well as out.
                Investigation pressure on your framer: {Math.floor(againstMeServing.pressure)}/100.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={busy || againstMeServing.defendDay === world.day}
                  onClick={() => onFrame({ kind: "defend", caseId: againstMeServing.id, actionId: "dig" })}
                  className={btn}
                >
                  Dig for the seams — from inside
                </button>
              </div>
              {againstMeServing.defendDay === world.day && (
                <p className="mt-1.5 text-[11px] text-[var(--dim)]">You've worked your defense today — one defense a day. Tomorrow, dig again.</p>
              )}
            </>
          )}
          {againstMe && (
            <>
              <p className="mt-1.5 text-[11px] text-[var(--dim)]">
                Your digging: {Math.floor(againstMe.dig)}/100 — at 100 you name the hand and expose it, trial or no trial.
                Investigation pressure on your framer: {Math.floor(againstMe.pressure)}/100.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { id: "challenge", name: "Challenge the evidence", gold: 0 },
                  { id: "witness", name: "Find witnesses of your own", gold: 20 },
                  { id: "dig", name: "Dig for the seams", gold: 0 },
                  { id: "bribe", name: "Bribe the investigator", gold: 40 },
                ].map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    disabled={busy || againstMe.defendDay === world.day || me.gold < a.gold}
                    onClick={() => onFrame({ kind: "defend", caseId: againstMe.id, actionId: a.id })}
                    className={btn}
                  >
                    {a.name}
                    {a.gold > 0 ? ` · ${a.gold}g` : ""}
                  </button>
                ))}
              </div>
              {againstMe.defendDay === world.day && (
                <p className="mt-1.5 text-[11px] text-[var(--dim)]">You've worked your defense today — one defense a day. Tomorrow, dig again.</p>
              )}
            </>
          )}
        </div>
      )}

      {mine.length > 0 && (
        <div className="mt-3">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Frames you have planted</p>
          <ul className="mt-2 space-y-2">
            {mine.map((c) => (
              <li key={c.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2.5">
                <p className="text-sm">
                  <strong>{c.targetKind === "warden" ? `Warden ${c.targetName}` : c.targetName}</strong> — {c.offenseName},{" "}
                  {c.status === "convicted" ? `convicted, serving ${c.imposedDays} days` : `bench at dawn on day ${c.trialDay}`}
                  {" "}· quality {c.quality} · pressure {Math.floor(c.pressure)}/100 · their digging {Math.floor(c.dig)}/100
                </p>
                <p className="text-[11px] text-[var(--dim)]">
                  If this is exposed, <strong className="text-[var(--text)]">you take {c.imposedDays > 0 ? c.imposedDays : c.tariffDays} days</strong> and the chronicle prints your name as the framer.
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {[
                    { id: "clean", name: "Clean the trail", gold: 10 },
                    { id: "bribe", name: "Bribe the investigator", gold: 35 },
                    { id: "destroy", name: "Destroy evidence", gold: 0 },
                    { id: "intermediary", name: "Name an intermediary", gold: 20 },
                  ].map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      disabled={busy || c.tendDay === world.day || me.gold < a.gold || (a.id === "intermediary" && c.intermediary)}
                      onClick={() => onFrame({ kind: "tend", caseId: c.id, actionId: a.id })}
                      className={btn}
                    >
                      {a.name}
                      {a.gold > 0 ? ` · ${a.gold}g` : ""}
                    </button>
                  ))}
                </div>
                {c.tendDay === world.day && (
                  <p className="mt-1 text-[11px] text-[var(--dim)]">Tended today — one tending per case per day.</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3">
        <p className="font-display text-[11px] font-bold tracking-widest uppercase">Plant a frame</p>
        {!canPlant ? (
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            {me.sentence > 0 || me.captured
              ? "Frames are planted by free hands — not from a cell or a held room."
              : me.arrestPending
                ? "Your own trial waits. There is no planting while the Watch is at your door."
                : `A frame borrows its evidence from a wanted book — yours reads heat ${me.heat}, and the borrowing starts at 10. Do a deed the harbor remembers first.`}
          </p>
        ) : targetOptions.length === 0 ? (
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">Nobody in this world can be framed right now — the harbor's souls are dead or celled, and no fellow Warden stands where a case could hang.</p>
        ) : (
          <>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-[var(--dim)] uppercase">The crime</span>
                <select aria-label="The crime to pin, shared world" className={selectCls} value={offenseId} onChange={(e) => setOffenseId(e.target.value)}>
                  {MP_FRAME_OFFENSES_UI.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-[var(--dim)] uppercase">The framed</span>
                <select aria-label="Who to frame, shared world" className={selectCls} value={picked?.key ?? ""} onChange={(e) => setTargetKey(e.target.value)}>
                  {targetOptions.map((t) => (
                    <option key={t.key} value={t.key}>{t.label}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-[var(--dim)] uppercase">The method</span>
                <select aria-label="The framing method, shared world" className={selectCls} value={methodId} onChange={(e) => setMethodId(e.target.value)}>
                  {MP_FRAME_METHODS_UI.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} · {m.gold}g</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-2 text-sm leading-relaxed">
              The honest arithmetic: about <strong>{estChance}%</strong> the frame takes hold · evidence quality about{" "}
              <strong>{estQuality}</strong> · if it holds, {picked?.label ?? "the framed"} serves{" "}
              <strong>{estTariff} days</strong>.{" "}
              <strong className="text-[var(--danger)]">If it is exposed, those days are yours</strong> — plus your
              reputation pays in front of the whole crew. The cost is {method.gold} gold and −7 karma either way.
              {offense.id === "murder" && " Murder needs a real body: a death by your hand in this world."}
            </p>
            <button
              type="button"
              disabled={busy || me.gold < method.gold || !picked}
              onClick={() =>
                picked &&
                onFrame({
                  kind: "commit",
                  targetKind: picked.key.startsWith("warden:") ? "warden" : "npc",
                  targetPlayerId: picked.key.startsWith("warden:") ? Number(picked.key.split(":")[1]) : undefined,
                  targetNpc: picked.key.startsWith("npc:") ? picked.key.split(":")[1] : undefined,
                  offenseId,
                  methodId,
                })
              }
              className="font-display mt-2 min-h-10 rounded-lg bg-[var(--danger)] px-4 py-2 text-[11px] font-bold tracking-widest text-white uppercase disabled:opacity-40"
            >
              Plant it on {picked?.label ?? "…"} · {method.gold}g
            </button>
            {me.gold < method.gold && (
              <p className="mt-1.5 text-[11px] text-[var(--dim)]">You don't have the {method.gold} gold this method costs.</p>
            )}
            {pvpOff && (
              <p className="mt-1.5 text-[11px] text-[var(--dim)]">This world's law forbids framing fellow Wardens — the harbor's souls only.</p>
            )}
          </>
        )}
      </div>

      {settled.length > 0 && (
        <div className="mt-3">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Settled pages</p>
          <ul className="mt-1.5 space-y-1">
            {settled.map((c) => (
              <li key={c.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed">
                <strong>{c.targetKind === "warden" ? `Warden ${c.targetName}` : c.targetName}</strong> — {c.offenseName}:{" "}
                {c.status === "exposed" && `EXPOSED — planted by ${c.framerName}, who took the sentence (${c.imposedDays > 0 ? c.imposedDays : c.tariffDays} days)`}
                {c.status === "collapsed" && "collapsed at trial — the bench found the seams"}
                {c.status === "served" && "served in full on a planted page"}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ---------------- Round thirty-two: hunger & hearth, shared-world book ----------------
//
// Everything in this section is PERSONAL: it reads and writes only
// the acting Warden's own r32mp book (hunger, food, Wick, searched
// spots, a waiting road encounter, the Iron bargain). Shared state
// moves only through the ordinary channels every other deed uses —
// a counted act for a search, a chronicle line for a leaving or a
// death, faction deltas for the road's faction touches. Another
// Warden's dawn, book, and road are never touched here.

const MP_MEDICINE_POOL = ["harbor_tonic", "fever_bark", "surgeons_kit"];
const MP_GOODS_FOOD: Record<string, string[]> = {
  food: ["dock_bread", "fresh_fish", "smoked_fish", "dock_bread"],
  medicine: ["fever_bark", "dock_bread", "smoked_fish"],
  goods: ["dock_bread", "smoked_fish", "fresh_fish"],
  coin: ["dock_bread", "fresh_fish"],
  cargo: ["smoked_fish", "dock_bread"],
};

interface MpSpotRisks {
  findPct: number;
  injuryPct: number;
  watchPct: number;
  ambushPct: number;
  detailPct: number;
  hungerPct: number;
}

/** The odds of a search in a shared world — the same printed book
 *  as solo, bent by the world's own weather and season. */
function mpSpotRisks(book: MpR32Book, spot: (typeof SCAVENGE_SPOTS)[number], world: MpWorldState): MpSpotRisks {
  const season = seasonOf(world.day);
  let find = 72;
  if (season.id === "winter") find -= 14;
  if (spot.tidal && world.weather === "storm") find += 12;
  if (spot.tidal && world.weather === "rain") find += 5;
  if (world.weather === "fog") find -= 4;
  if (book.companion?.kind === "kid") find += 10; // Wick knows every heap and stair
  const hungerPct = mpHungerPenalty(book);
  find = clamp(find - hungerPct, 20, 95);
  const district = DISTRICTS.find((d) => d.id === spot.district);
  const ambush = 5 + Math.round((district?.danger ?? 0.05) * 40);
  return {
    findPct: find,
    injuryPct: spot.district === "docks" ? 12 : spot.district === "veil" ? 10 : 8,
    watchPct: spot.district === "ledger_row" ? 20 : spot.district === "temple" ? 8 : 14,
    ambushPct: ambush,
    detailPct: 8,
    hungerPct,
  };
}

/** Search one place in a shared world. The caller charges the pace
 *  (a counted act, like any deed that turns the shared clock). */
function mpSearchSpot(
  me: MpPlayerState,
  world: MpWorldState,
  spotId: string,
): { me: MpPlayerState; outcome: string } {
  const spot = SCAVENGE_SPOTS.find((x) => x.id === spotId);
  if (!spot) return { me, outcome: "No such place is searched in Vesskar." };
  const book = mpR32Of(me);
  if ((book.spots[spotId] ?? 0) >= world.day)
    return { me, outcome: "Picked over for today — by you, thoroughly. The dawn resets the city's leavings; come back tomorrow." };
  const risks = mpSpotRisks(book, spot, world);
  let next: MpPlayerState = {
    ...me,
    r32mp: { ...book, spots: { ...book.spots, [spotId]: world.day } },
  };
  const lines: string[] = [];
  const hurtBy = (hp: number) => {
    next = { ...next, health: clamp(next.health - hp, 0, 100) };
  };
  if (Math.random() * 100 < risks.ambushPct) {
    const hurt = 10 + Math.floor(Math.random() * 10);
    const coinLost = Math.min(next.gold, 4 + Math.floor(Math.random() * 8));
    hurtBy(hurt);
    next = { ...next, gold: next.gold - coinLost };
    lines.push(
      `Ambush (${risks.ambushPct}% — it was waiting, and you were bent over somebody else's leavings). Hands, a short argument conducted in the harbor's oldest language, and you come out of it breathing and poorer: −${hurt} Health${coinLost > 0 ? `, −${coinLost} gold` : ""}. The place is done with you for today.`,
    );
    return { me: next, outcome: lines.join(" ") };
  }
  if (Math.random() * 100 < risks.watchPct) {
    next = { ...next, heat: clamp(next.heat + 6, 0, 100) };
    lines.push(
      `A Watch patrol turns the corner mid-search (attention ${risks.watchPct}%) — nothing illegal in an open heap, but the Warden of Vesskar elbow-deep in refuse is a picture that gets described at the morning briefing. Wanted heat +6.`,
    );
  }
  const findRoll = Math.random() * 100;
  if (findRoll >= risks.findPct) {
    if (Math.random() * 100 < risks.injuryPct) {
      hurtBy(5);
      lines.push(
        `Nothing worth carrying (finding roll ${Math.round(findRoll)} against ${risks.findPct}%${risks.hungerPct > 0 ? `, hunger's −${risks.hungerPct}% already charged` : ""}) — and the place takes a parting fee: a rusted edge opens your leg (injury ${risks.injuryPct}%). Empty hands, and a limp for the road home.`,
      );
    } else {
      lines.push(
        `Nothing worth carrying (finding roll ${Math.round(findRoll)} against ${risks.findPct}%${risks.hungerPct > 0 ? `, hunger's −${risks.hungerPct}% already charged` : ""}). Dust, gull-opinions, and the knowledge that the dawn resets the city's leavings.`,
      );
    }
    return { me: next, outcome: lines.join(" ") };
  }
  const season = seasonOf(world.day);
  const found: string[] = [];
  const inv = { ...next.inventory };
  if (spot.lean === "medicine" && Math.random() < 0.45) {
    const med = MP_MEDICINE_POOL[Math.floor(Math.random() * MP_MEDICINE_POOL.length)]!;
    inv[med] = (inv[med] ?? 0) + 1;
    found.push(`a ${itemById(med)?.name.toLowerCase() ?? "remedy"}, intact`);
  } else if (spot.lean === "cargo" && Math.random() < 0.5) {
    const goods = ["grain_crate", "salt_crate", "lamp_oil", "iron_fittings"];
    const g = goods[Math.floor(Math.random() * goods.length)]!;
    inv[g] = (inv[g] ?? 0) + 1;
    found.push(`a ${itemById(g)?.name.toLowerCase() ?? "crate"} worth a fence's attention`);
  } else if (spot.lean === "coin" || Math.random() < 0.3) {
    const coin = (season.id === "winter" ? 3 : 5) + Math.floor(Math.random() * 9);
    next = { ...next, gold: next.gold + coin };
    found.push(`${coin} gold in small, deniable coin`);
  }
  const foodPool = MP_GOODS_FOOD[spot.lean] ?? MP_GOODS_FOOD.goods!;
  const foodId = foodPool[Math.floor(Math.random() * foodPool.length)]!;
  const foodQty = spot.tidal && world.weather === "storm" ? 2 : 1;
  inv[foodId] = (inv[foodId] ?? 0) + foodQty;
  const foodDef = itemById(foodId);
  const bookAfter = mpR32Of(next);
  if (foodDef?.food && foodDef.food.spoilDays > 0 && !bookAfter.foodExpiry[foodId]) {
    bookAfter.foodExpiry = { ...bookAfter.foodExpiry, [foodId]: world.day + foodDef.food.spoilDays };
    next = { ...next, r32mp: bookAfter };
  }
  found.push(`${foodQty > 1 ? `${foodQty} × ` : ""}${foodDef?.name.toLowerCase() ?? "food"} for the larder`);
  next = { ...next, inventory: inv };
  lines.push(
    `The search pays (finding roll ${Math.round(findRoll)} against ${risks.findPct}%${risks.hungerPct > 0 ? `, hunger's −${risks.hungerPct}% already charged` : ""}): ${found.join("; ")}.`,
  );
  if (Math.random() * 100 < risks.detailPct) {
    lines.push(
      `And a small thing, noticed in the searching (${risks.detailPct}%): the place keeps a memory — a name scratched under a shelf, a route chalked where only the bent-over ever look. You file it with the harbor's other small change.`,
    );
  }
  if (Math.random() * 100 < risks.injuryPct) {
    hurtBy(4);
    lines.push(`It costs a little blood anyway (−4 Health, injury risk ${risks.injuryPct}%): the harbor's leavings are sharp where they're honest.`);
  }
  return { me: next, outcome: lines.join(" ") };
}

/** The printed percentage for a road choice's roll, shared-world
 *  book — the same formulas as solo, over this Warden's own numbers. */
function mpTravelPct(me: MpPlayerState, encId: string, choiceId: string): number | null {
  const book = mpR32Of(me);
  const pen = mpHungerPenalty(book);
  if (encId === "road_patrol" && choiceId === "talk")
    return clamp(55 + Math.round(me.reputation / 4) - Math.round(me.heat / 3) - pen, 10, 95);
  if (encId === "road_patrol" && choiceId === "run")
    return clamp(50 + Math.round((me.power - 20) / 2) - pen, 10, 90);
  if (encId === "road_wreck" && choiceId === "pick") return clamp(65 - pen, 20, 90);
  if (encId === "road_stranger" && choiceId === "carry") return 45;
  if (encId === "road_weather" && choiceId === "push")
    return clamp(60 + Math.round(me.power / 5) - pen, 15, 92);
  return null;
}

const mpPctLine = (label: string, pct: number, roll: number, pen: number) =>
  `${label} — ${pct}% (rolled ${Math.round(roll)}${pen > 0 ? `, hunger's −${pen}% already charged` : ""})`;

/** Resolve one choice of this Warden's waiting road encounter.
 *  Personal state only; faction touches ride out as factionDeltas,
 *  exactly like an authored move's. */
function mpResolveTravel(
  me: MpPlayerState,
  world: MpWorldState,
  choiceId: string,
): { me: MpPlayerState; outcome: string; factionDeltas?: Partial<Record<FactionId, number>> } {
  const book = mpR32Of(me);
  const enc = travelEncounterById(book.pendingTravel);
  const cleared: MpPlayerState = { ...me, r32mp: { ...book, pendingTravel: "" } };
  if (!enc) return { me: cleared, outcome: "The road moment has passed — whatever it was, the city has already forgotten it, and so, mostly, have you." };
  let next = cleared;
  const fx: Partial<Record<FactionId, number>> = {};
  const pen = mpHungerPenalty(book);
  const roll = () => Math.random() * 100;
  const bestFood = (): string | null => {
    let best: string | null = null;
    let fill = -1;
    for (const [id, qty] of Object.entries(next.inventory)) {
      const f = itemById(id)?.food;
      if (qty > 0 && f && f.fill > fill) {
        fill = f.fill;
        best = id;
      }
    }
    return best;
  };
  const dropFood = (id: string) => {
    const inv = { ...next.inventory };
    const left = (inv[id] ?? 0) - 1;
    if (left <= 0) delete inv[id];
    else inv[id] = left;
    next = { ...next, inventory: inv };
  };
  const kidStance = (d: number) => {
    const b = mpR32Of(next);
    if (b.companion?.kind === "kid") {
      next = {
        ...next,
        r32mp: { ...b, companion: { ...b.companion, stance: clamp(b.companion.stance + d, -100, 100) } },
      };
    }
  };
  const done = (outcome: string) => ({
    me: next,
    outcome: `— ${enc.title} — ${outcome}`,
    ...(Object.keys(fx).length ? { factionDeltas: fx } : {}),
  });
  const key = `${enc.id}:${choiceId}`;
  switch (key) {
    case "road_beggar:give_food": {
      const id = bestFood();
      if (!id) return done("Your pack holds nothing edible to give. She reads the empty gesture kindly anyway — the bowl has seen every kind of poverty, including the Warden's.");
      dropFood(id);
      next = { ...next, karma: clamp(next.karma + 4, -100, 100), reputation: clamp(next.reputation + 1, 0, 100) };
      kidStance(5);
      return done(`You give her the ${itemById(id)?.name.toLowerCase()} — not the worst of your pack, the best of it, and she knows the difference the way the poor always know it. Karma +4, and the halfway stair will remember the Warden who stops.`);
    }
    case "road_beggar:give_coin": {
      if (next.gold < 3) return done("Three gold is more than the purse currently admits. The bowl accepts the apology with more grace than most creditors.");
      next = { ...next, gold: next.gold - 3, karma: clamp(next.karma + 3, -100, 100) };
      return done("Three gold in the bowl — a day's food, at harbor prices, and she nods like a judge confirming a sentence she agrees with. Karma +3.");
    }
    case "road_beggar:pass": {
      next = { ...next, karma: clamp(next.karma - 1, -100, 100) };
      kidStance(-5);
      return done("You walk on. The bowl stays. So does the memory of your boots not slowing — yours, hers, and anyone's who was watching from the stairs.");
    }
    case "road_patrol:talk": {
      const pct = mpTravelPct(next, enc.id, choiceId) ?? 55;
      const r = roll();
      if (r < pct) {
        next = { ...next, heat: clamp(next.heat - 4, 0, 100) };
        fx.watch = 1;
        return done(`${mpPctLine("Talking clean", pct, r, pen)}: names, courtesies, a shared joke about the rain that isn't falling — and the stop becomes a conversation, and the conversation becomes nothing. Heat −4.`);
      }
      next = { ...next, heat: clamp(next.heat + 5, 0, 100) };
      return done(`${mpPctLine("Talking clean", pct, r, pen)}: something in your answers files itself wrong, and the senior constable writes your name in the small book with the air of a man planting a flag. Heat +5.`);
    }
    case "road_patrol:show_seal": {
      next = { ...next, heat: clamp(next.heat - 2, 0, 100), reputation: clamp(next.reputation + 1, 0, 100) };
      fx.watch = -2;
      return done("The seal comes out and the questions go back in their pockets — but the younger one's face keeps the shape of being dismissed, and the Watch's mess will hear the shape described tonight. Heat −2, Watch standing −2. Authority spent is authority noticed.");
    }
    case "road_patrol:run": {
      const pct = mpTravelPct(next, enc.id, choiceId) ?? 50;
      const r = roll();
      if (r < pct) return done(`${mpPctLine("Slipping away", pct, r, pen)}: a stair, a laundry line, a doorway that has hidden better people than you — and the patrol is describing an empty street to itself. Gone, and only slightly out of breath.`);
      next = { ...next, heat: clamp(next.heat + 8, 0, 100), health: clamp(next.health - 4, 0, 100) };
      return done(`${mpPctLine("Slipping away", pct, r, pen)}: the side stair is watched too — of course it is — and the short chase costs you skin, dignity, and standing in the book. Heat +8, Health −4.`);
    }
    case "road_wreck:pick": {
      const pct = mpTravelPct(next, enc.id, choiceId) ?? 65;
      const r = roll();
      if (r < pct) {
        const foodId = Math.random() < 0.5 ? "smoked_fish" : "fresh_fish";
        const coin = 3 + Math.floor(Math.random() * 6);
        const inv = { ...next.inventory, [foodId]: (next.inventory[foodId] ?? 0) + 1 };
        const b = mpR32Of(next);
        const fd = itemById(foodId)?.food;
        next = {
          ...next,
          gold: next.gold + coin,
          inventory: inv,
          r32mp: fd && fd.spoilDays > 0 ? { ...b, foodExpiry: { ...b.foodExpiry, [foodId]: world.day + fd.spoilDays } } : b,
        };
        return done(`${mpPctLine("Picking the wreck", pct, r, pen)}: oilskin-wrapped food still good, and a purse in the stern locker with ${coin} gold in it — a dead sailor's shore money, or a live one's savings. The harbor's law of flotsam is finders, and the harbor is watching you follow it.`);
      }
      next = { ...next, health: clamp(next.health - 3, 0, 100) };
      return done(`${mpPctLine("Picking the wreck", pct, r, pen)}: splinters, wet rope, a locker full of somebody's ruined letters — and a nail through the boot leather for your trouble (Health −3). The tide keeps its gift.`);
    }
    case "road_wreck:report": {
      fx.docks = 3;
      next = { ...next, karma: clamp(next.karma + 2, -100, 100) };
      return done("You report the wreck at the crane rows, and crews move on it within the hour with the efficiency of men who have split a hundred such gifts. Your share is smaller than a picker's. Your name, on the dock crews' book, is larger. Dock Crews +3, Karma +2.");
    }
    case "road_wreck:leave":
      return done("You leave the skiff to the gulls and the next walker. The tide will finish what it started, and the harbor's account of you stays exactly where it was — which, some days, is the whole profit.");
    case "road_stranger:carry": {
      const r = roll();
      next = { ...next, gold: next.gold + 20 };
      if (r < 45) return done(`${mpPctLine("The parcel's nature", 45, r, 0)}: love letters, it turns out — three years of them, to a spouse who believes the writer dead. You are paid in full and in silence, and the silence feels heavier than the parcel did. +20 gold.`);
      next = { ...next, heat: clamp(next.heat + 10, 0, 100), karma: clamp(next.karma - 4, -100, 100) };
      return done(`${mpPctLine("The parcel's nature", 45, r, 0)}: whatever it was, it was the kind of thing the Watch stops people for — and a constable's notebook now holds a description of its carrier. +20 gold, Heat +10, Karma −4. The stranger, of course, is unfindable.`);
    }
    case "road_stranger:refuse": {
      next = { ...next, karma: clamp(next.karma + 1, -100, 100) };
      return done("You refuse with the courtesy the harbor reserves for armed offers, and he accepts it with the same — two professionals, parting. Somewhere in the Ledger's book, a line about your judgment gets a tick in a column you will never see. Karma +1.");
    }
    case "road_stranger:seize": {
      const take = 8 + Math.floor(Math.random() * 10);
      next = {
        ...next,
        gold: next.gold + take,
        karma: clamp(next.karma - 6, -100, 100),
        reputation: clamp(next.reputation - 2, 0, 100),
        heat: clamp(next.heat + 4, 0, 100),
      };
      return done(`The parcel holds coin and fever-bark worth ${take} gold, and the well-kept man's face as you open it is worth a page in somebody's book all by itself. +${take} gold, Karma −6, Reputation −2, Heat +4. The harbor will hear a version of this. Versions multiply.`);
    }
    case "road_runner:tip": {
      if (next.gold < 2) return done("The purse says no, and she reads it in your face and shrugs — runners are paid in shrugs half their lives. The warning stands either way, for what it's worth.");
      next = { ...next, gold: next.gold - 2, heat: clamp(next.heat - 3, 0, 100) };
      fx.guild = 2;
      return done("Two gold, and her route bends yours: a watched road avoided by a stair nobody watches. Heat −3, Guild +2 — and somewhere a runner now describes the Warden as one who pays for warnings. That description is worth more than the coin.");
    }
    case "road_runner:detain": {
      const coin = 4 + Math.floor(Math.random() * 8);
      fx.guild = -5;
      next = { ...next, karma: clamp(next.karma - 3, -100, 100), gold: next.gold + coin };
      return done(`The tube holds a Guild payment schedule — names, routes, and ${coin} gold worth of somebody's leverage, which you keep. Guild −5, Karma −3. She walks away memorizing your face with a professional's care. Runners run both ways.`);
    }
    case "road_runner:thank": {
      next = { ...next, heat: clamp(next.heat - 2, 0, 100) };
      return done("You take the long road — forty minutes of stairs the Watch has never heard of — and arrive unwatched and footsore. Heat −2. Prudence is a cost like any other; today it was cheap.");
    }
    case "road_weather:push": {
      const pct = mpTravelPct(next, enc.id, choiceId) ?? 60;
      const r = roll();
      if (r < pct) return done(`${mpPctLine("Weathering it", pct, r, pen)}: you lean into it the way the wall itself does, and come through wet to the bone and entirely unbowed. The harbor respects a Warden the weather can't schedule.`);
      next = { ...next, health: clamp(next.health - 6, 0, 100) };
      return done(`${mpPctLine("Weathering it", pct, r, pen)}: the wall road in a blow is a negotiation you lose by inches — a fall caught badly, a soaking that gets into the chest. Health −6. The weather keeps the change.`);
    }
    case "road_weather:shelter": {
      const coin = Math.random() < 0.4 ? 2 + Math.floor(Math.random() * 4) : 0;
      if (coin > 0) next = { ...next, gold: next.gold + coin };
      return done(`The doorway fills as the storm peaks: a shutter-seller, two porters, and the Warden of Vesskar, sharing a meter of dry like citizens. Talk happens — the real kind, the doorway kind${coin > 0 ? ` — and a porter's debt to a shutter-seller changes hands through you, with ${coin} gold of thanks for the brokering` : ""}. The storm spends itself on the wall instead.`);
    }
    case "road_kid:share": {
      const id = bestFood();
      const b = mpR32Of(next);
      if (!id) {
        next = { ...next, r32mp: { ...b, kidMet: true } };
        return done("Your pack is empty of food, and Wick reads that the way he reads everything: completely. 'Come back fed, Warden,' he says, not unkindly. 'People talk different fed.' The introduction is made, at least — his name, his stair, his terms.");
      }
      dropFood(id);
      const b2 = mpR32Of(next);
      next = {
        ...next,
        karma: clamp(next.karma + 2, -100, 100),
        r32mp: { ...b2, kidMet: true, kidHelped: b2.kidHelped + 1 },
      };
      return done(`You sit on Wick's stair and share the ${itemById(id)?.name.toLowerCase()}, and for ten minutes the Warden of Vesskar is a person eating lunch at knee height while a street kid delivers the lower city's entire political situation between bites. He knows where everything is. He is deciding, bite by bite, what you are. (Kindnesses remembered: ${b2.kidHelped + 1} — at two, the ask can be made from the Hearth section.)`);
    }
    case "road_kid:coin": {
      if (next.gold < 3) return done("The purse is emptier than the gesture. Wick shrugs — the Steps' whole philosophy in one shoulder — and the moment passes like weather.");
      const b = mpR32Of(next);
      next = { ...next, gold: next.gold - 3, karma: clamp(next.karma + 1, -100, 100), r32mp: { ...b, kidMet: true } };
      return done("Three gold, accepted with a nod that prices the gesture exactly: kind, quick, and not the same as sitting down. Wick pockets it and keeps his stair. 'Coin's coin,' he says. 'Meals are information.' The introduction is made, on his terms.");
    }
    case "road_kid:move": {
      const b = mpR32Of(next);
      next = { ...next, r32mp: { ...b, kidMet: true } };
      return done("'My stair,' Wick agrees, with enormous dignity, and lets the Warden of Vesskar pass through his country unmolested and uncharmed. The introduction is made. What grows from it is, as ever, up to you.");
    }
    case "road_bell:steady": {
      fx.temple = 1;
      next = { ...next, reputation: clamp(next.reputation + 2, 0, 100) };
      return done("Your voice does what it is for: the road exhales, the porters lift, the constable lowers his hand like a man setting down a thought. By dusk the story is that the Warden wasn't rattled — and in Vesskar, the story is most of the fact. Reputation +2.");
    }
    case "road_bell:listen": {
      next = { ...next, karma: clamp(next.karma + 1, -100, 100) };
      return done("You stand in the halted road and let the silence be what it is — a harbor holding its breath — and when the bell finds its note again, something in the crowd has settled that managing would only have scattered. Karma +1. Witness is also a governing act.");
    }
    case "road_bell:hurry": {
      next = { ...next, heat: clamp(next.heat - 3, 0, 100), karma: clamp(next.karma - 2, -100, 100) };
      return done("While the road watches the tower, the Warden is simply elsewhere — three streets gained unwatched, a tail (if there was one) left holding an empty corner. Heat −3. It feels like stealing from a church. It also works, which is its own kind of theology. Karma −2.");
    }
    default:
      return done("You let the moment pass and take the road as it comes.");
  }
}

/** How the city recorded a fallen Iron Warden in a shared world —
 *  drawn from the standing the harbor could see: karma and name. */
function mpIronEpitaph(me: MpPlayerState): string {
  const name = me.wardenName || "The Warden";
  if (me.karma >= 40)
    return `“${name} — who fed people on stairs and stopped for bowls. The harbor keeps few names kindly; it keeps this one.” — as the Crier printed it, and no one in the market argued.`;
  if (me.karma <= -40)
    return `“${name} — feared in life, unwept in print, and remembered exactly as accurately as they feared. The harbor keeps the name the way it keeps a scar: as information.” — the Crier, being fair, which was more than expected.`;
  if (me.reputation >= 65)
    return `“${name} — a name the harbor said standing up. The seal changes hands; the standing, for a while, does not.” — from the obituary the clerks wrote twice, checking the spelling of a name they wanted right.`;
  return `“${name} — a Warden of Vesskar, sworn Iron and kept Iron. The harbor argues about the rest, which is the harbor's way of keeping a name.” — the Crier's whole obituary, and enough.`;
}

/** The road moment, waiting on this Warden alone. */
function MpTravelCard({
  me,
  world,
  busy,
  doAct,
}: {
  me: MpPlayerState;
  world: MpWorldState;
  busy: boolean;
  doAct: (parts: ActParts) => void;
}) {
  const book = mpR32Of(me);
  const enc = travelEncounterById(book.pendingTravel);
  if (!enc || book.ironDead) return null;
  let body = "";
  try {
    body = enc.body({
      heat: me.heat,
      weather: world.weather,
      r32: { travelDest: "" },
    } as never);
  } catch {
    body = "The road between districts has a moment waiting in it — the kind that only happens to people who are actually going somewhere.";
  }
  return (
    <section className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="An encounter on the road">
      <p className="font-display text-[11px] tracking-[0.25em] text-[var(--accent)] uppercase">
        🛤 On the road — yours alone
      </p>
      <h2 className="font-display mt-1 text-xl font-bold">{enc.title}</h2>
      <p className="mt-2 text-[15px] leading-relaxed">{body}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
        A moment of your own road in {world.name} — it touches your book alone, and no other Warden waits on it.
      </p>
      <div className="mt-3 space-y-2">
        {enc.choices.map((c) => {
          const pct = mpTravelPct(me, enc.id, c.id);
          return (
            <button
              key={c.id}
              type="button"
              disabled={busy}
              onClick={() => {
                const res = mpResolveTravel(me, world, c.id);
                doAct({
                  me: res.me,
                  countAction: false,
                  ...(res.factionDeltas ? { factionDeltas: res.factionDeltas } : {}),
                  outcome: res.outcome,
                });
              }}
              className="block w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 text-left disabled:opacity-50"
            >
              <span className="text-[15px] font-semibold">
                {c.label}
                {pct !== null ? ` · ${pct}%` : ""}
              </span>
              <span className="block text-[13px] leading-relaxed text-[var(--dim)]">{c.detail}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The hearth in a shared world: hunger, the larder, the search of
 *  the city's leavings, and Wick — all on the Warden's own book. */
function MpHearthSection({
  me,
  world,
  busy,
  locked,
  doAct,
}: {
  me: MpPlayerState;
  world: MpWorldState;
  busy: boolean;
  locked: boolean;
  doAct: (parts: ActParts) => void;
}) {
  const book = mpR32Of(me);
  const band = hungerBandOf(book.hunger);
  const food = Object.entries(me.inventory)
    .map(([id, qty]) => ({ item: itemById(id), qty }))
    .filter((x): x is { item: NonNullable<ReturnType<typeof itemById>>; qty: number } =>
      Boolean(x.item?.food) && x.qty > 0,
    );
  const comp = book.companion;
  const btnSmall =
    "font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40";
  const spoilLine = (itemId: string): string => {
    const def = itemById(itemId)?.food;
    if (!def || def.spoilDays <= 0) return "keeps indefinitely";
    const exp = book.foodExpiry[itemId];
    if (!exp) return "fresh — the dawn will stamp its keeping";
    const left = exp - world.day;
    if (left <= 0) return "spoils at tomorrow's dawn — eat it today";
    return `${left} dawn${left === 1 ? "" : "s"} of keeping left`;
  };
  const eat = (itemId: string, forCompanion: boolean) => {
    const def = itemById(itemId);
    if (!def?.food) return;
    const inv = { ...me.inventory };
    const left = (inv[itemId] ?? 0) - 1;
    if (left <= 0) delete inv[itemId];
    else inv[itemId] = left;
    if (!forCompanion) {
      doAct({
        me: {
          ...me,
          inventory: inv,
          r32mp: { ...book, hunger: clamp(book.hunger - def.food.fill, 0, 100) },
        },
        countAction: false,
        outcome: `You eat the ${def.name.toLowerCase()} — ${def.food.tier} tier, and it answers ${def.food.fill} of the hunger's argument. ${band.id === "starving" || band.id === "ravenous" ? "The body's bookkeeping notices immediately; so does the part of you that was starting to plan around the ache." : "A Warden who eats on schedule governs on schedule."}`,
      });
      return;
    }
    if (!comp) return;
    const ownBand = hungerBandOf(book.hunger);
    const sharedHard = book.hunger >= 50;
    const stanceGain = sharedHard ? 8 : 5;
    const why = sharedHard
      ? `you fed them from your own portion when your own belly was at the ${ownBand.name.toLowerCase()} band — Wick does the arithmetic on that the way the Steps taught him: exactly`
      : "you feed them from the same pack you eat from, on the road, like it's the ordinary arrangement — because for you two, now, it is";
    doAct({
      me: {
        ...me,
        inventory: inv,
        r32mp: {
          ...book,
          companion: {
            ...comp,
            hunger: clamp(comp.hunger - def.food.fill, 0, 100),
            fedDay: world.day,
            neglectDays: 0,
            stance: clamp(comp.stance + stanceGain, -100, 100),
            lastWhy: why,
          },
        },
      },
      countAction: false,
      outcome: `You feed Wick the ${def.name.toLowerCase()}. He eats the way he does everything — completely, and while watching you do the same. (His feeling toward you moves ${stanceGain > 0 ? "+" : ""}${stanceGain} — because ${why}.)`,
    });
  };
  return (
    <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Hunger and hearth in this world">
      <h2 className="font-display text-sm font-bold tracking-widest uppercase">
        🍞 Hunger &amp; hearth — your own book
      </h2>
      <div className="mt-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-semibold">
            Hunger — {band.name}
            {band.penaltyPct > 0 ? ` (−${band.penaltyPct}% on the rolls that matter)` : ""}
          </p>
          <p className="text-xs text-[var(--dim)]">{book.hunger}/100</p>
        </div>
        <Meter value={book.hunger} min={0} max={100} danger={book.hunger >= 70} />
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
          {band.id === "starving"
            ? "Starving: every dawn at this band takes Health, and an Iron Warden's run can end at an empty table. Eat — anything."
            : band.id === "ravenous"
              ? "Ravenous: the tax is on every printed roll now, and the dawns are coming for the rest."
              : "Hunger grows with every counted deed and every shared dawn. Food is at Kasper's stalls, in the city's leavings below, and on the road."}
        </p>
        {book.iron && (
          <p className="mt-1 text-[13px] font-semibold text-[var(--danger)]">
            ⚔ Iron Warden: death is final for you in this world — sworn at the forge, kept by the server.
          </p>
        )}
      </div>

      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <p className={labelCls}>The larder — food you carry</p>
        {food.length === 0 ? (
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            Empty. Kasper's stalls stock the harbor's food; the leavings below give more to anyone willing to search them.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {food.map(({ item, qty }) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                <div>
                  <p className="text-sm font-semibold">
                    {item.name} × {qty}{" "}
                    <span className="text-xs font-normal text-[var(--dim)]">
                      · {item.food?.tier} tier · answers {item.food?.fill} hunger
                    </span>
                  </p>
                  <p className="text-xs text-[var(--dim)]">Freshness: {spoilLine(item.id)}</p>
                </div>
                <span className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={busy || locked} onClick={() => eat(item.id, false)} className={btnSmall} aria-label={`Eat ${item.name}`}>
                    Eat
                  </button>
                  {comp && (
                    <button type="button" disabled={busy || locked} onClick={() => eat(item.id, true)} className={btnSmall} aria-label={`Feed Wick the ${item.name}`}>
                      Feed Wick
                    </button>
                  )}
                  {!comp && book.kidMet && (
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() => {
                        const inv = { ...me.inventory };
                        const left = (inv[item.id] ?? 0) - 1;
                        if (left <= 0) delete inv[item.id];
                        else inv[item.id] = left;
                        doAct({
                          me: {
                            ...me,
                            inventory: inv,
                            karma: clamp(me.karma + 2, -100, 100),
                            r32mp: { ...book, kidMet: true, kidHelped: book.kidHelped + 1 },
                          },
                          countAction: false,
                          outcome: `You sit on Wick's stair and share the ${item.name.toLowerCase()}, and the lower city's entire political situation arrives between bites. He is deciding, bite by bite, what you are. (Kindnesses remembered: ${book.kidHelped + 1} — at two, the ask can be made here.)`,
                        });
                      }}
                      className={btnSmall}
                      aria-label={`Share the ${item.name} with Wick on his stair`}
                    >
                      Share with Wick
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <p className={labelCls}>The one who walks with you</p>
        {comp ? (
          <div className="mt-1.5">
            <p className="text-sm leading-relaxed">
              <strong>Wick</strong>, of the Veil Steps — at your side since day {comp.metDay}. He feels{" "}
              <strong>{companionFeeling(comp.stance)}</strong> toward you ({comp.stance > 0 ? "+" : ""}
              {comp.stance}){comp.lastWhy ? <> — because {comp.lastWhy}</> : ""}.
            </p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-[13px] font-semibold">His hunger — {hungerBandOf(comp.hunger).name}</p>
              <p className="text-xs text-[var(--dim)]">{comp.hunger}/100</p>
            </div>
            <Meter value={comp.hunger} min={0} max={100} danger={comp.hunger >= 70} />
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              His edge is real and priced into the numbers above: searches find +10% more with Wick along — he knows every heap and stair in the city. Three dawns unfed at the hungry band and he walks, into the chronicle like every real leaving. Feed him from the larder above.
            </p>
            <button
              type="button"
              disabled={busy || locked}
              onClick={() =>
                doAct({
                  me: { ...me, r32mp: { ...book, companion: null } },
                  countAction: false,
                  chronicle: [
                    {
                      kind: "companion",
                      text: `Warden ${me.wardenName} let Wick go on day ${world.day} — kindly, and fed, in the telling the Steps will keep. The kid walked with this Warden ${Math.max(1, world.day - comp.metDay)} days. The shared book records the parting, because the harbor records its own.`,
                    },
                  ],
                  outcome: "You tell him plainly, with food for the road, and Wick takes it the way he takes weather: completely, and without asking it to be different. 'Your stair's that way, Warden,' he says, and means his own too. The parting is kindly — and it is still a parting, filed where he files things.",
                })
              }
              className={btnSmall}
            >
              Let Wick go, kindly and fed
            </button>
          </div>
        ) : book.kidMet ? (
          <div className="mt-1.5">
            <p className="text-sm leading-relaxed">
              <strong>Wick</strong>, of the Veil Steps, knows your face now.{" "}
              {book.kidHelped >= 2
                ? "You have shared food on his stair more than once — meals are information, and the information was good. The ask can be made: walk with me."
                : `Shared meals remembered: ${book.kidHelped} of 2. Share food with him from the larder above, or meet him again on the road — the Steps grade on meals, not speeches.`}
            </p>
            {book.kidHelped >= 2 && (
              <button
                type="button"
                disabled={busy || locked}
                onClick={() =>
                  doAct({
                    me: {
                      ...me,
                      r32mp: {
                        ...book,
                        companion: {
                          kind: "kid",
                          name: "Wick",
                          stance: 25,
                          hunger: 40,
                          fedDay: world.day,
                          neglectDays: 0,
                          metDay: world.day,
                          lastWhy: "you sat on his stair and shared your food more than once — meals are information, and the information was good",
                        },
                      },
                    },
                    countAction: false,
                    chronicle: [
                      {
                        kind: "companion",
                        text: `Wick of the Veil Steps walks with Warden ${me.wardenName} now — a street kid who chose his company the way the Steps choose everything: by evidence, over meals. The shared book notes the arrangement, because the harbor notices who walks with whom.`,
                      },
                    ],
                    outcome: "You make the ask on his stair, sitting down, at knee height — his country, his rules. Wick considers the seal, the pack, and the evidence of the meals, and renders the Steps' verdict: 'Alright, Warden. I know where everything is. You know how to be the Warden. That's a trade.' He falls in at your left, where the watching is best.",
                  })
                }
                className={btnSmall}
              >
                Ask Wick to walk with you
              </button>
            )}
          </div>
        ) : (
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            No one walks with you yet. The road introduces people — a kid on the back stairs of the Veil, among others — and company in Vesskar is earned over shared food, never bought. (The harbor dog keeps solo hearths; the kid's stair exists in every Vesskar.)
          </p>
        )}
      </div>

      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <p className={labelCls}>Search the city's leavings — one search is one counted deed</p>
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
          Every district keeps places the city has finished with. The odds are printed before you commit — find, injury, Watch attention, ambush — and a searched place is picked over until the dawn resets it.
        </p>
        {DISTRICTS.map((d) => {
          const spots = SCAVENGE_SPOTS.filter((s) => s.district === d.id);
          if (spots.length === 0) return null;
          return (
            <div key={d.id} className="mt-2">
              <p className="text-[13px] font-semibold">{d.name}</p>
              <ul className="mt-1 space-y-1.5">
                {spots.map((spot) => {
                  const fresh = (book.spots[spot.id] ?? 0) < world.day;
                  const risks = mpSpotRisks(book, spot, world);
                  return (
                    <li key={spot.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{spot.name}</p>
                        <button
                          type="button"
                          disabled={busy || locked || !fresh}
                          onClick={() => {
                            const res = mpSearchSpot(me, world, spot.id);
                            doAct({ me: res.me, outcome: res.outcome });
                          }}
                          className={btnSmall}
                          aria-label={`Search ${spot.name}`}
                        >
                          {fresh ? "Search" : "Picked over today"}
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{spot.text}</p>
                      <p className="mt-0.5 text-xs text-[var(--dim)]">
                        Find {risks.findPct}% · injury {risks.injuryPct}% · Watch {risks.watchPct}% · ambush {risks.ambushPct}% · a small detail {risks.detailPct}%
                        {risks.hungerPct > 0 ? ` · hunger's −${risks.hungerPct}% charged in the find chance` : ""}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** The end of an Iron Warden's run in a shared world — read before
 *  anything else, because there is nothing else for this Warden. */
function MpIronSummary({ me, world }: { me: MpPlayerState; world: MpWorldState }) {
  const book = mpR32Of(me);
  if (!book.iron || !book.ironDead) return null;
  return (
    <section className="mt-4 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="End of the Iron Warden's run">
      <h2 className="font-display text-sm font-bold tracking-widest uppercase">
        ⚔ End of the run — Warden {me.wardenName}
      </h2>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-[var(--dim)]">Days in this world</dt>
          <dd className="text-lg font-bold">{world.day}</dd>
        </div>
        <div>
          <dt className="text-[var(--dim)]">Level reached</dt>
          <dd className="text-lg font-bold">{levelFromXp(me.xp30 ?? 0)}</dd>
        </div>
        <div>
          <dt className="text-[var(--dim)]">Deeds done</dt>
          <dd className="text-lg font-bold">{me.decisions}</dd>
        </div>
        <div>
          <dt className="text-[var(--dim)]">The harbor's measure</dt>
          <dd className="text-lg font-bold">{karmaLabel(me.karma)}</dd>
        </div>
      </dl>
      <p className="mt-3 border-l-2 border-[var(--danger)] pl-3 text-[15px] leading-relaxed italic">
        {mpIronEpitaph(me)}
      </p>
      <p className="mt-3 text-[13px] leading-relaxed text-[var(--dim)]">
        The bargain is kept, here as everywhere: this Warden writes no more deeds in {world.name}. The world itself — its chronicle, its other Wardens, the host's hand on its controls — goes on untouched, exactly as sworn. The chronicle below is theirs to read.
      </p>
    </section>
  );
}

function PlayView({
  seat,
  onLeave,
  onHome,
}: {
  seat: Seat;
  onLeave: () => void;
  onHome: () => void;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["mpworld", seat.worldId, seat.playerId] as const;
  const lastPayloadRef = useRef<MpPayload | null>(null);
  const worldQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const known = lastPayloadRef.current;
      const payload = await api.mpGetWorld({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        ...(known?.version ? { knownVersion: known.version } : {}),
      });
      if (payload.unchanged && known && !known.unchanged) return known;
      lastPayloadRef.current = payload;
      return payload;
    },
    refetchInterval: 6000,
  });
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [outcomeReactions, setOutcomeReactions] = useState<Reaction[]>([]);
  // Round twenty-three: the shared world's panels sit on labeled
  // shelves behind a sticky tab bar, exactly like the solo game's —
  // one shelf at a time, related things together, no mile of scroll.
  const [shelf, setShelf] = useState<"crew" | "warden" | "coin" | "talk" | "city" | "records">("crew");
  // Version 38: sub-shelves inside each shelf, mirroring solo.
  const [crewSub, setCrewSub] = useState<"votes" | "roster" | "baseclan">("votes");
  const [wardenSub, setWardenSub] = useState<"main" | "honors" | "law">("main");
  const [coinSub, setCoinSub] = useState<"treasury" | "market" | "eel">("treasury");
  const [citySub, setCitySub] = useState<"board" | "war" | "standings">("board");
  const [talkSub, setTalkSub] = useState<"chat" | "notes">("chat");
  const [recordsSub, setRecordsSub] = useState<"chronicle" | "host" | "report">("chronicle");
  const [chronShown, setChronShown] = useState(20);
  const [wardenDeathsShown, setWardenDeathsShown] = useState(12);
  const [eelStake, setEelStake] = useState(10);
  // Round thirty-three: the shared board's bounty form.
  const [bountyTarget33, setBountyTarget33] = useState("");
  const [bountyReward33, setBountyReward33] = useState("40");
  /** Show an outcome in the banner at the top of the page, with its
   *  reactions (who liked it / who didn't, and why) when it has any. */
  const showOutcome = (text: string, reactions: Reaction[] = []) => {
    setOutcome(text);
    setOutcomeReactions(reactions);
  };
  const [freeText, setFreeText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [voteQuestion, setVoteQuestion] = useState("");
  const [voteOptA, setVoteOptA] = useState("");
  const [voteOptB, setVoteOptB] = useState("");
  const [giftItem, setGiftItem] = useState<Record<number, string>>({});
  const [groupNameDraft, setGroupNameDraft] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [chatText, setChatText] = useState("");
  const [chatChannel, setChatChannel] = useState<"world" | "crew">("world");
  // Round twenty-six: the filter's receipt, reports already sent,
  // the chronicle's per-Warden lens, and the dev-feedback form.
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [reportedKeys, setReportedKeys] = useState<string[]>([]);
  const [chronActor, setChronActor] = useState("everyone");
  const [fbWhere, setFbWhere] = useState("");
  const [fbText, setFbText] = useState("");
  const [fbSent, setFbSent] = useState(false);
  const [tradeTo, setTradeTo] = useState(0);
  const [tradeGiveGold, setTradeGiveGold] = useState(0);
  const [tradeGiveItem, setTradeGiveItem] = useState("");
  const [tradeWantGold, setTradeWantGold] = useState(0);
  const [tradeWantItem, setTradeWantItem] = useState("");
  // Round fourteen: treasury, shops, duel betting, chronicle filter,
  // crew titles, and world export.
  const [chronFilter, setChronFilter] = useState("all");
  const [betSide, setBetSide] = useState<Record<string, "from" | "to">>({});
  const [betAmt, setBetAmt] = useState<Record<string, number>>({});
  const [treasuryAmt, setTreasuryAmt] = useState(10);
  const [shopItem, setShopItem] = useState("");
  const [shopPrice, setShopPrice] = useState(10);
  const [shopQty, setShopQty] = useState(1);
  const [titleDraft, setTitleDraft] = useState<Record<number, string>>({});
  const [exportedCode, setExportedCode] = useState("");
  const mainRef = useRef<HTMLElement>(null);

  const data = worldQuery.data ? parsePayload(worldQuery.data) : null;
  const world = data?.world ?? null;
  const players = data?.players ?? [];
  const meRow = players.find((p) => p.id === seat.playerId);
  const me = meRow?.state ?? null;
  const isHost = data?.isHost ?? false;

  const actMutation = useMutation({
    mutationFn: async (parts: ActParts) => {
      const meNext: MpPlayerState = {
        ...parts.me,
        decisions: parts.me.decisions + (parts.countAction === false ? 0 : 1),
      };
      // Round seven: the road names itself. A Warden with no declared
      // road whose deeds run deep enough either way is named by them —
      // and in a shared world, being named makes you the other road's
      // business, bounties and all.
      if (!meNext.path && meNext.karma >= 55) meNext.path = "good";
      if (!meNext.path && meNext.karma <= -55) meNext.path = "evil";
      if (meNext.path === "good" && meNext.karma <= -45) meNext.path = "evil";
      if (meNext.path === "evil" && meNext.karma >= 45) meNext.path = "good";
      // The middle of the river holds only while the deeds stay
      // middling: a neutral Warden who runs deep either way is named
      // by the harbor like anyone else.
      if (meNext.path === "neutral" && meNext.karma >= 55) meNext.path = "good";
      if (meNext.path === "neutral" && meNext.karma <= -55) meNext.path = "evil";
      const chronicle = [...(parts.chronicle ?? [])];
      // Round thirty: deeds in a shared world pay XP on the same
      // curve as a solo life — a counted deed pays 6, a hard one
      // (a death dealt, a heavy purse) pays 14 — and level-ups pay
      // skill points into the acting Warden's own book: one, or two
      // when the crossing deed was hard. The chronicle hears about
      // crossings; nobody else's XP moves.
      if (parts.countAction !== false) {
        const hard =
          (parts.deadAdd?.length ?? 0) > 0 || meNext.gold - parts.me.gold >= 60;
        const xpBefore = parts.me.xp30 ?? 0;
        const xpAfter = xpBefore + (hard ? 14 : 6);
        const levelBefore = levelFromXp(xpBefore);
        const levelAfter = levelFromXp(xpAfter);
        meNext.xp30 = xpAfter;
        if (levelAfter > levelBefore) {
          meNext.skillPoints =
            meNext.skillPoints + (levelAfter - levelBefore) * (hard ? 2 : 1);
          chronicle.push({
            kind: "level",
            text: `Warden ${meNext.wardenName} reaches level ${levelAfter} — ${hard ? "a hard deed did it, and the harbor pays those double" : "grown the slow way, the way that lasts"}. The shared book notes the new measure.`,
          });
        }
      }
      if (meNext.path !== parts.me.path && meNext.path) {
        chronicle.push({
          kind: "path",
          text: meNext.path === "neutral"
            ? `Warden ${meNext.wardenName}'s road is named: the middle of the river. Both sides have taken note — and neither side trusts it.`
            : `Warden ${meNext.wardenName}'s road is named: the ${meNext.path === "good" ? "good" : "left-hand"} road. The other side has taken note, and the bounty clerks have opened a page.`,
        });
      }
      // The law keeps its own appointments: a Warden whose book fills
      // past seventy may be taken at any hour — by their own deeds,
      // never a groupmate's.
      if (
        parts.countAction !== false &&
        !parts.skipArrest &&
        !meNext.arrestPending &&
        meNext.sentence === 0 &&
        meNext.heat >= 70
      ) {
        const chance = meNext.heat >= 90 ? 0.45 : meNext.heat >= 75 ? 0.3 : 0.18;
        if (Math.random() < chance) {
          meNext.arrestPending = true;
          chronicle.push({
            kind: "arrest",
            text: `The Watch came for Warden ${meNext.wardenName} in the open street — warrant read aloud, hands visible, half the harbor watching. The trial comes before everything else now.`,
          });
        }
      }
      // Round thirty-two: hunger & hearth settle on the Warden's own
      // book inside the same act that carries everything else —
      // +3 hunger per counted deed, +22 per shared dawn crossed,
      // starving pressure on health, spoilage at dawn, the
      // companion's own dawn, and the Iron grave. Personal
      // arithmetic only: nothing here writes to the shared book,
      // settles another Warden's dawn, or moves the world clock.
      {
        const book = mpR32Of(meNext);
        const dayNow = world?.day ?? book.lastDay;
        if (parts.countAction !== false) book.hunger = clamp(book.hunger + 3, 0, 100);
        for (let d = book.lastDay + 1; d <= dayNow; d++) {
          book.hunger = clamp(book.hunger + 22, 0, 100);
          if (book.hunger >= 90) meNext.health = clamp(meNext.health - 6, 0, 100);
          // Spoilage — the solo rule: food keeps through its
          // stamped day and is gone at the first dawn past it.
          for (const f of ITEMS) {
            if (!f.food || f.food.spoilDays <= 0) continue;
            if ((meNext.inventory[f.id] ?? 0) <= 0) continue;
            const spoilDay = book.foodExpiry[f.id] ?? 0;
            if (spoilDay > 0 && d > spoilDay) {
              const inv = { ...meNext.inventory };
              delete inv[f.id];
              meNext.inventory = inv;
              delete book.foodExpiry[f.id];
            }
          }
          // Freshness stamps for food carried without one.
          for (const f of ITEMS) {
            if (!f.food || f.food.spoilDays <= 0) continue;
            if ((meNext.inventory[f.id] ?? 0) > 0 && !book.foodExpiry[f.id]) {
              book.foodExpiry[f.id] = d + f.food.spoilDays;
            }
          }

          // The companion's dawn: hungrier, and neglect counted —
          // three dawns unfed at the hungry band and the kid walks,
          // into the shared chronicle like every real leaving.
          if (book.companion) {
            const comp = { ...book.companion };
            comp.hunger = clamp(comp.hunger + 30, 0, 100);
            comp.neglectDays = comp.hunger >= 70 ? comp.neglectDays + 1 : 0;
            if (comp.neglectDays >= 3) {
              chronicle.push({
                kind: "companion",
                text: `${comp.name} the stair-kid walked with Warden ${meNext.wardenName} — and left the way the Steps teach: unfed three dawns running, without a scene, keeping the one lesson the streets grade hardest. The shared book records that the kid is gone.`,
              });
              book.companion = null;
            } else {
              book.companion = comp;
            }
          }
        }
        if (dayNow > book.lastDay) book.lastDay = dayNow;
        // Food picked up since the last act (the stalls, a gift, the
        // road) gets its keeping day stamped now, not at some later
        // dawn — freshness is visible from the moment it is carried.
        for (const f of ITEMS) {
          if (!f.food || f.food.spoilDays <= 0) continue;
          if ((meNext.inventory[f.id] ?? 0) > 0 && !book.foodExpiry[f.id]) {
            book.foodExpiry[f.id] = dayNow + f.food.spoilDays;
          }
          if ((meNext.inventory[f.id] ?? 0) <= 0 && book.foodExpiry[f.id]) {
            delete book.foodExpiry[f.id];
          }
        }
        // The Iron grave: health spent to nothing ends the run,
        // here as everywhere — and the server keeps the grave shut.
        if (book.iron && !book.ironDead && meNext.health <= 0) {
          book.ironDead = true;
          chronicle.push({
            kind: "death",
            text: `⚔ Warden ${meNext.wardenName} — an Iron Warden, sworn at the forge — is dead, and the bargain is kept: no second dawn, no quiet return. The chronicle holds the name, and this world goes on without them, exactly as sworn. The Undertide receives the name into its chronicle; the road back is sealed to the Iron oath, in this world as in every other.`,
          });
        }
        meNext.r32mp = book;
      }
      // Round thirty-three: in a hardcore shared world, a fallen
      // Warden who is not Iron-sworn arrives in the Undertide —
      // held at the shore (health 25, no deeds but the stages) until
      // they pass all seven and return as a Ghost, or the world ends.
      // Iron Wardens never reach this block: their grave above is
      // the whole of their road, exactly as sworn.
      {
        const book33 = mpR33Of(meNext);
        const ironBook = mpR32Of(meNext);
        if (
          world &&
          world.rules?.hardcore &&
          !ironBook.ironDead &&
          !book33.inHell &&
          meNext.health <= 0
        ) {
          meNext.r33mp = { ...book33, inHell: true, hellStage: 0, hellAttempts: 0 };
          meNext.health = 25;
          chronicle.push({
            kind: "death",
            text: `🌊 Warden ${meNext.wardenName} has fallen in the shared harbor — and arrived, as all the dead do, in the Undertide. The drowned country holds them at its shore: the seven stages stand between this Warden and true life, and what returns through all seven returns as a Ghost. The crew watches the RETURNS column.`,
          });
        }
      }
      return await api.mpAct({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        playerState: JSON.stringify(meNext),
        countAction: parts.countAction !== false,
        ...(chronicle.length ? { chronicle } : {}),
        ...(parts.factionDeltas ? { factionDeltas: parts.factionDeltas } : {}),
        ...(parts.deadAdd?.length ? { deadAdd: parts.deadAdd } : {}),
        ...(parts.noteAdd ? { noteAdd: parts.noteAdd } : {}),
        ...(parts.bondDelta ? { bondDelta: parts.bondDelta } : {}),
        ...(parts.shelterSet ? { shelterSet: parts.shelterSet } : {}),
        ...(parts.voteCreate ? { voteCreate: parts.voteCreate } : {}),
        ...(parts.voteCast ? { voteCast: parts.voteCast } : {}),
        ...(parts.voteClose ? { voteClose: parts.voteClose } : {}),
        ...(parts.groupContribute ? { groupContribute: parts.groupContribute } : {}),
        ...(parts.bellJoin ? { bellJoin: true } : {}),
        ...(parts.hostGathering ? { hostGathering: parts.hostGathering } : {}),
        ...(parts.joinGathering ? { joinGathering: true } : {}),
        ...(parts.warContribute ? { warContribute: parts.warContribute } : {}),
        ...(parts.seenChronicle !== undefined ? { seenChronicle: parts.seenChronicle } : {}),
        ...(seat.hostToken ? { hostToken: seat.hostToken } : {}),
      });
    },
    onSuccess: (payload) => {
      lastPayloadRef.current = payload;
      queryClient.setQueryData(queryKey, payload);
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The harbor didn't answer. Try again."),
  });

  const doAct = (parts: ActParts) => {
    if (actMutation.isPending) {
      setError("One deed at a time — the harbor is still writing the last one. Tap again in a breath.");
      return;
    }
    // Round thirty-two: an Iron Warden whose run has ended writes
    // no more deeds — the client refuses counted acts here, and the
    // server refuses them again on its own side of the door. Quiet
    // syncs (reading, marking the chronicle seen) still pass: the
    // dead may read their own chronicle.
    if (parts.countAction !== false && me && mpR32Of(me).ironDead) {
      setError("This Warden's run is ended — the Iron bargain is kept. The chronicle above is theirs now; the deeds are other Wardens'.");
      return;
    }
    // Round thirty-three: a Warden standing in the Undertide walks
    // the stages, not the streets — counted deeds are refused here
    // until they return (as a Ghost) or the world ends.
    if (parts.countAction !== false && me && mpR33Of(me).inHell) {
      setError("You stand in the Undertide. The living world's deeds are closed to you until the seven stages are passed — the Harbor Board panel below holds your road back.");
      return;
    }
    if (parts.outcome) showOutcome(parts.outcome, parts.reactions ?? []);
    let p = parts;
    // Round thirty-two: the road deals its moments on counted deeds
    // in a shared world — personal to this Warden, stored in their
    // own book, resolved from their own state. It never fires while
    // a higher-priority moment is pending (arrest, a cell, a
    // sentence), and it obeys the player's own encounter-frequency
    // setting, solo and shared alike.
    if (
      parts.countAction !== false &&
      me &&
      !me.arrestPending &&
      me.sentence <= 0 &&
      !(me.captured ?? null)
    ) {
      const book = mpR32Of(parts.me);
      if (!book.pendingTravel && !book.ironDead) {
        const chance = travelEncounterChance(loadSettings().travelEncounters);
        if (chance > 0 && Math.random() < chance) {
          const pool = TRAVEL_ENCOUNTERS.filter((e) => e.id !== "road_kid" || !book.kidMet);
          const enc = pool[Math.floor(Math.random() * pool.length)];
          if (enc) {
            p = {
              ...parts,
              me: { ...parts.me, r32mp: { ...book, pendingTravel: enc.id } },
            };
          }
        }
      }
    }
    actMutation.mutate(p);
  };

  /** Round nine: claim one of this world's honors. The reward lands
   *  in this Warden's own purse and pack — crew honors pay every
   *  Warden who stood in the world for them, each claiming their own
   *  share, once. The claim itself is written into the chronicle:
   *  honors in Vesskar are paid in public. */
  const claimMpHonor = (def: MpAchievementDef) => {
    if (!me || (me.claimedFeats ?? []).includes(def.id)) return;
    let next: MpPlayerState = {
      ...me,
      feats: [...new Set([...(me.feats ?? []), def.id])],
      claimedFeats: [...(me.claimedFeats ?? []), def.id],
    };
    for (const r of def.rewards) {
      if (r.kind === "gold") next = { ...next, gold: next.gold + r.amount };
      else if (r.kind === "item") {
        next = {
          ...next,
          inventory: {
            ...next.inventory,
            [r.itemId]: (next.inventory[r.itemId] ?? 0) + 1,
          },
        };
      }
    }
    doAct({
      me: next,
      countAction: false,
      chronicle: [
        {
          kind: "honor",
          text: `🏆 Warden ${me.wardenName} claims the honor “${def.name}” — ${rewardsText(def.rewards)}. The harbor pays its debts in public, and the whole crew watched it pay.`,
        },
      ],
      outcome: `Honor claimed — ${def.name}: ${rewardsText(def.rewards)}. It is written in the chronicle with your name on it, where it stays.`,
    });
  };

  const transferMutation = useMutation({
    mutationFn: async (args: {
      toPlayerId: number;
      gold?: number;
      itemId?: string;
      itemName?: string;
    }) =>
      await api.mpTransfer({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        toPlayerId: args.toPlayerId,
        gold: args.gold ?? 0,
        ...(args.itemId ? { itemId: args.itemId, itemName: args.itemName ?? args.itemId } : {}),
        qty: 1,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That gift didn't travel. Try again."),
  });

  const tradeMutation = useMutation({
    mutationFn: async (args: {
      op: "propose" | "accept" | "decline" | "cancel";
      tradeId?: string;
      toId?: number;
      giveGold?: number;
      giveItemId?: string;
      giveItemName?: string;
      giveQty?: number;
      wantGold?: number;
      wantItemId?: string;
      wantItemName?: string;
      wantQty?: number;
    }) =>
      await api.mpTrade({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        op: args.op,
        ...(args.tradeId ? { tradeId: args.tradeId } : {}),
        toId: args.toId ?? 0,
        giveGold: args.giveGold ?? 0,
        giveItemId: args.giveItemId ?? "",
        giveItemName: args.giveItemName ?? "",
        giveQty: args.giveQty ?? 0,
        wantGold: args.wantGold ?? 0,
        wantItemId: args.wantItemId ?? "",
        wantItemName: args.wantItemName ?? "",
        wantQty: args.wantQty ?? 0,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That trade didn't settle. Try again."),
  });

  const bailMutation = useMutation({
    mutationFn: async (targetPlayerId: number) =>
      await api.mpBail({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        targetPlayerId,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The bail didn't post. Try again."),
  });

  // Round thirty-three: the shared Harbor Board — gigs, bounties,
  // NPC-started events, and the Undertide's stages, all settled by
  // the server against the shared world state.
  const board33Mutation = useMutation({
    mutationFn: async (args: {
      op: "take" | "work" | "postBounty" | "claimBounty" | "answerEvent" | "stage" | "returnGhost";
      gigId?: string;
      bountyId?: string;
      targetId?: string;
      targetName?: string;
      reward?: number;
      mode?: "alive" | "dead";
      choice?: "join" | "oppose" | "ignore";
    }) =>
      await api.mpBoard33({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        op: args.op,
        gigId: args.gigId ?? "",
        bountyId: args.bountyId ?? "",
        targetId: args.targetId ?? "",
        targetName: args.targetName ?? "",
        reward: args.reward ?? 0,
        mode: args.mode ?? "alive",
        choice: args.choice ?? "join",
      }),
    onSuccess: (res) => {
      showOutcome(res.note);
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The board didn't answer. Try again."),
  });

  const frameMutation = useMutation({
    mutationFn: async (args: MpFrameArgs) =>
      await api.mpFrame({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        kind: args.kind,
        caseId: args.caseId,
        targetKind: args.targetKind,
        targetNpc: args.targetNpc,
        targetPlayerId: args.targetPlayerId,
        offenseId: args.offenseId,
        methodId: args.methodId,
        actionId: args.actionId,
      }),
    onSuccess: (res) => {
      showOutcome(res.note);
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The framing didn't take. Try again."),
  });

  const gambleMutation = useMutation({
    mutationFn: async (args: {
      op: "dice" | "wheel" | "cards" | "bet";
      pick?: string;
      stake?: number;
      bout?: number;
      side?: "a" | "b";
    }) =>
      await api.mpGamble({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        op: args.op,
        pick: args.pick ?? "over",
        stake: args.stake ?? 10,
        bout: args.bout ?? 0,
        side: args.side ?? "a",
      }),
    onSuccess: (res) => {
      showOutcome(res.note);
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The wager didn't land. Try again."),
  });

  const ransomMutation = useMutation({
    mutationFn: async (args: { targetPlayerId: number; source: "gold" | "treasury" }) =>
      await api.mpRansomPay({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        targetPlayerId: args.targetPlayerId,
        source: args.source,
        ...(seat.hostToken ? { hostToken: seat.hostToken } : {}),
      }),
    onSuccess: (res) => {
      showOutcome(`The ransom is paid — ${res.paid} gold, in a plain box, by lanes you'll never be shown. Your crewmate walks out upright. This crew pays, and the harbor has priced that in, in both directions.`);
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The ransom didn't land. Try again."),
  });

  const rescueMutation = useMutation({
    mutationFn: async (args: { targetPlayerId: number; stage: "prep" | "strike" }) =>
      await api.mpRescue({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        targetPlayerId: args.targetPlayerId,
        stage: args.stage,
      }),
    onSuccess: (res) => {
      showOutcome(res.outcome);
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The rescue didn't settle. Try again."),
  });

  const chatMutation = useMutation({
    mutationFn: async (args: { channel: "world" | "crew"; text: string }) =>
      await api.mpChat({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        channel: args.channel,
        text: args.text,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
      // The filter never swallows a message — but it always says
      // when it touched one, and what it did.
      setChatNotice(
        res.filtered > 0
          ? `Posted — and the table's filter screened ${res.filtered} word${res.filtered === 1 ? "" : "s"} in it (shown as •••). The rule is the host's; the words were yours.`
          : null,
      );
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That message didn't carry. Try again."),
  });

  const reportMutation = useMutation({
    mutationFn: async (args: { targetPlayerId: number; messageId?: string }) =>
      await api.mpReport({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        targetPlayerId: args.targetPlayerId,
        messageId: args.messageId ?? "",
        reason: "",
      }),
    onSuccess: (_res, args) => {
      setReportedKeys((keys) => [
        ...keys,
        args.messageId ? `msg:${args.messageId}` : `player:${args.targetPlayerId}`,
      ]);
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That report didn't reach the host. Try again."),
  });

  const feedbackMutation = useMutation({
    mutationFn: async (args: { where: string; text: string }) =>
      await api.mpFeedback({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        where: args.where,
        text: args.text,
      }),
    onSuccess: () => {
      setFbText("");
      setFbWhere("");
      setFbSent(true);
      setError(null);
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That note didn't reach the host. Try again."),
  });

  const duelMutation = useMutation({
    mutationFn: async (args: {
      op: "propose" | "accept" | "decline" | "cancel";
      duelId?: string;
      toId?: number;
      stakeGold?: number;
      stakeItemId?: string;
      stakeItemName?: string;
    }) =>
      await api.mpDuel({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        op: args.op,
        ...(args.duelId ? { duelId: args.duelId } : {}),
        ...(args.toId ? { toId: args.toId } : {}),
        stakeGold: args.stakeGold ?? 0,
        stakeItemId: args.stakeItemId ?? "",
        stakeItemName: args.stakeItemName ?? "",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The duel didn't settle. Try again."),
  });

  const raidMutation = useMutation({
    mutationFn: async (targetPlayerId: number) =>
      await api.mpRaid({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        targetPlayerId,
      }),
    onSuccess: (res) => {
      showOutcome(res.outcome);
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The raid didn't settle. Try again."),
  });

  const wardMutation = useMutation({
    mutationFn: async (tier: "watchword" | "ironward" | "bellward") =>
      await api.mpWard({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        tier,
      }),
    onSuccess: (res) => {
      showOutcome(
        `The ward is lit — your base is protected through world day ${res.untilDay + 1}. Raiders will do the arithmetic and mostly go elsewhere.`,
      );
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The ward didn't light. Try again."),
  });

  // Round fourteen mutations: duel bets, the crew treasury, player
  // shops, host-granted titles, and world export — all server-settled.
  const betMutation = useMutation({
    mutationFn: async (args: { duelId: string; side: "from" | "to"; amount: number }) =>
      await api.mpDuelBet({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        duelId: args.duelId,
        side: args.side,
        amount: args.amount,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
      showOutcome("Your bet is in the book — escrowed, named, and settled when the duel is.");
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The book didn't take that bet."),
  });

  const treasuryMutation = useMutation({
    mutationFn: async (args: { op: "deposit" | "withdraw" | "officer"; amount?: number; targetId?: number }) =>
      await api.mpTreasury({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        op: args.op,
        ...(args.amount ? { amount: args.amount } : {}),
        ...(args.targetId ? { targetId: args.targetId } : {}),
        ...(seat.hostToken ? { hostToken: seat.hostToken } : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The treasury didn't move."),
  });

  const shopMutation = useMutation({
    mutationFn: async (args: { op: "list" | "buy" | "delist"; shopId?: string; itemId?: string; itemName?: string; price?: number; qty?: number }) =>
      await api.mpShop({
        worldId: seat.worldId,
        playerId: seat.playerId,
        token: seat.token,
        op: args.op,
        ...(args.shopId ? { shopId: args.shopId } : {}),
        ...(args.itemId ? { itemId: args.itemId } : {}),
        ...(args.itemName ? { itemName: args.itemName } : {}),
        ...(args.price ? { price: args.price } : {}),
        ...(args.qty ? { qty: args.qty } : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The market didn't settle that."),
  });

  const titleMutation = useMutation({
    mutationFn: async (args: { targetId: number; title: string }) =>
      await api.mpSetTitle({
        worldId: seat.worldId,
        hostToken: seat.hostToken ?? "",
        targetId: args.targetId,
        title: args.title,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The title didn't take."),
  });

  const exportMutation = useMutation({
    mutationFn: async () =>
      await api.mpExportWorld({ worldId: seat.worldId, hostToken: seat.hostToken ?? "" }),
    onSuccess: (res) => {
      setExportedCode(res.exportCode);
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The world wouldn't pack into a code."),
  });

  const hostMutation = useMutation({
    mutationFn: async (args: {
      op: "removePlayer" | "resetCode" | "close" | "forceDawn" | "setPace" | "renameGroup" | "renameWorld" | "reckoning" | "declareWar" | "clearChat" | "mutePlayer" | "unmutePlayer" | "banPlayer" | "setStrictness";
      targetPlayerId?: number;
      paceQuota?: number;
      text?: string;
      faction?: string;
    }) =>
      await api.mpHost({
        worldId: seat.worldId,
        hostToken: seat.hostToken ?? "",
        op: args.op,
        ...(args.targetPlayerId ? { targetPlayerId: args.targetPlayerId } : {}),
        ...(args.paceQuota ? { paceQuota: args.paceQuota } : {}),
        ...(args.text !== undefined ? { text: args.text } : {}),
        ...(args.faction ? { faction: args.faction } : {}),
      }),
    onSuccess: (res) => {
      if (res.code) {
        const next = { ...seat, code: res.code };
        saveSeat(next);
        showOutcome(`New join code minted: ${res.code}. The old code opens nothing now.`);
      }
      void queryClient.invalidateQueries({ queryKey });
      setError(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The host's keys didn't turn. Try again."),
  });

  const freeformMutation = useMutation({
    mutationFn: async (args: { actionText: string }) => {
      if (!world || !me) throw new Error("The world is still loading.");
      const standing = crewStanding({
        avgKarma: players.length
          ? players.reduce((s, p) => s + p.state.karma, 0) / players.length
          : 0,
        avgReputation: players.length
          ? players.reduce((s, p) => s + p.state.reputation, 0) / players.length
          : 50,
        deaths: world.deaths.length,
        maxHeat: Math.max(0, ...players.map((p) => p.state.heat)),
      });
      return await api.resolveMpFreeform({
        worldName: world.name,
        groupName: world.groupName,
        groupStanding: `The name is currently ${standing.label.toLowerCase()} in the harbor's mouth. ${standing.text}`,
        day: world.day,
        weather: world.weather,
        playerName: me.wardenName,
        playerAction: args.actionText,
        stats: {
          reputation: me.reputation,
          karma: me.karma,
          power: me.power,
          wealth: me.wealth,
        },
        heat: me.heat,
        recordCount: me.record.length,
        relationships: CAST.map((c) => ({
          npc: c.id,
          name:
            c.id === "cassian"
              ? world.dead.includes(c.id)
                ? "the quiet man (DEAD)"
                : "the quiet man"
              : world.dead.includes(c.id)
                ? `${c.name} (DEAD)`
                : c.name,
          value: me.relationships[c.id] ?? 0,
        })),
        factions: (Object.keys(FACTION_NAMES) as FactionId[]).map((f) => ({
          faction: f,
          name: FACTION_NAMES[f],
          value: world.factions[f],
        })),
        deadIds: world.dead,
        chronicleTail: world.chronicle.slice(-8).map((c) => c.text),
        playersSummary: players
          .filter((p) => p.id !== seat.playerId && !p.state.removed)
          .map(
            (p) =>
              `${p.name} (${displayClass({ playerClass: p.state.classId, customBuild: p.state.customBuild })?.name ?? "no path"}, reputation ${p.state.reputation}, karma ${p.state.karma}, wanted heat ${p.state.heat}${p.state.sentence > 0 ? ", currently in the Salt Cells" : ""}${p.state.record.length ? `, ${p.state.record.length} trial(s) on record` : ""})`,
          )
          .join("; "),
      });
    },
    onError: (e) =>
      setError(
        e instanceof Error
          ? `The harbor didn't answer that one (${e.message}). Try again.`
          : "The harbor didn't answer that one. Try again.",
      ),
    onSuccess: (result: MpFreeformResult, args) => {
      if (!world || !me) return;
      const next: MpPlayerState = {
        ...me,
        reputation: clamp(me.reputation + result.statDeltas.reputation, 0, 100),
        karma: clamp(me.karma + result.statDeltas.karma, -100, 100),
        power: clamp(me.power + result.statDeltas.power, 0, 100),
        wealth: clamp(me.wealth + result.statDeltas.wealth, 0, 100),
        heat: clamp(me.heat + result.heatDelta, 0, 100),
        relationships: { ...me.relationships },
      };
      for (const d of result.npcDeltas) {
        if (world.dead.includes(d.npc)) continue;
        next.relationships[d.npc] = clamp((next.relationships[d.npc] ?? 0) + d.delta, -100, 100);
      }
      const factionDeltas: Partial<Record<FactionId, number>> = {};
      for (const d of result.factionDeltas) {
        factionDeltas[d.faction as FactionId] = d.delta;
      }
      const killed = result.killNpc
        ? CAST.find((c) => c.id === result.killNpc)
        : undefined;
      doAct({
        me: next,
        factionDeltas,
        deadAdd: killed
          ? [{ npc: killed.id, cause: `by Warden ${me.wardenName}'s own act — "${args.actionText.slice(0, 120)}"` }]
          : undefined,
        chronicle: killed
          ? undefined
          : [
              {
                kind: "deed",
                text: `Warden ${me.wardenName}: "${args.actionText.slice(0, 160)}" — ${result.worldNote || result.narration.slice(0, 200)}`,
              },
            ],
        outcome: result.narration,
        reactions: mpReactions({
          relDeltas: result.npcDeltas.map((d) => ({
            npc: d.npc as NpcId,
            delta: d.delta,
            now: next.relationships[d.npc] ?? 0,
          })),
          factionDeltas,
          deed: args.actionText,
          ...(killed ? { killedName: killed.name } : {}),
        }),
      });
      setFreeText("");
    },
  });

  if (worldQuery.isPending || !data || !world || !me) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <p className="font-display tracking-widest text-[var(--dim)] uppercase">
          The shared harbor is waking…
        </p>
      </div>
    );
  }

  if (me.removed) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <h1 className="font-display mt-8 text-2xl font-bold">Your seat was removed</h1>
          <p className="mt-2 leading-relaxed text-[var(--dim)]">
            The host of {world.name} removed Warden {me.wardenName} from this
            world. Your deeds stay in its chronicle — the harbor doesn't
            unwrite a name — but the seat is empty, and this device no
            longer holds a place in it.
          </p>
          <button
            type="button"
            onClick={() => {
              dropSeat(seat);
              onLeave();
            }}
            className="font-display mt-6 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
          >
            Leave this world behind
          </button>
        </main>
      </div>
    );
  }

  const activePlayers = players.filter((p) => !p.state.removed);
  const groupStanding = crewStanding({
    avgKarma: activePlayers.length
      ? activePlayers.reduce((s, p) => s + p.state.karma, 0) / activePlayers.length
      : 0,
    avgReputation: activePlayers.length
      ? activePlayers.reduce((s, p) => s + p.state.reputation, 0) / activePlayers.length
      : 50,
    deaths: world.deaths.length,
    maxHeat: Math.max(0, ...activePlayers.map((p) => p.state.heat)),
  });
  const unseen =
    me.decisions > 0 && me.seenChronicle < world.chronicle.length
      ? world.chronicle.slice(Math.min(me.seenChronicle, world.chronicle.length))
      : [];
  const myActionsToday = world.dayActions[String(seat.playerId)] ?? 0;
  // Round nine: this world's honors, judged on the spot — the ones
  // already in the Warden's book, plus everything the world's current
  // state says they have earned and not yet been credited with.
  const honorView: MpHonorView = {
    me: {
      wardenName: me.wardenName,
      decisions: me.decisions,
      gold: me.gold,
      path: me.path,
      r31mp: me.r31mp,
    },
    myId: seat.playerId,
    world: {
      day: world.day,
      chronicle: world.chronicle,
      trades: world.trades,
      votes: world.votes,
      duels: world.duels,
      control: world.control,
      ended: world.ended,
    },
    activePlayers: activePlayers.length,
  };
  const mpEarned = new Set<string>([
    ...(me.feats ?? []),
    ...MP_ACHIEVEMENTS.filter((a) => a.test(honorView)).map((a) => a.id),
  ]);
  const mpUnclaimed = [...mpEarned].filter(
    (id) => !(me.claimedFeats ?? []).includes(id),
  );
  const busy = actMutation.isPending || freeformMutation.isPending;
  const inCells = me.sentence > 0;
  const inCaptivity = !!me.captured;
  const locked = inCells || inCaptivity || me.arrestPending || !!world.ended || data.closed || mpR32Of(me).ironDead;

  const scrollTop = () => {
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };

  const runMove = (move: MpMove) => {
    const result = move.run({ ...me, relationships: { ...me.relationships }, inventory: { ...me.inventory } }, world);
    doAct({
      me: result.me,
      factionDeltas: result.factionDeltas,
      chronicle: result.chronicle ? [{ kind: "deed", text: result.chronicle }] : undefined,
      outcome: result.outcome,
      reactions: mpReactions({
        relDeltas: CAST.filter(
          (c) => (result.me.relationships[c.id] ?? 0) !== (me.relationships[c.id] ?? 0),
        ).map((c) => ({
          npc: c.id,
          delta: (result.me.relationships[c.id] ?? 0) - (me.relationships[c.id] ?? 0),
          now: result.me.relationships[c.id] ?? 0,
        })),
        factionDeltas: result.factionDeltas,
        deed: move.label,
      }),
    });
    scrollTop();
  };

  const trialJudge = judgeFor({
    factions: world.factions,
    day: world.day,
    decisions: me.decisions,
  });
  const trialCharge = chargeFor(me.heat, me.record.length);

  /** Stand trial. The bench weighs my name, my life, my house
   *  standings, and my plea — never a groupmate's record. The verdict
   *  lands on my record forever, and the judge's standing ruling moves
   *  the shared city, not just me. */
  const resolveTrial = (plea: PleaId) => {
    const verdict = judgeTrial({
      judge: trialJudge,
      plea,
      reputation: me.reputation,
      karma: me.karma,
      power: me.power,
      wealth: me.wealth,
      gold: me.gold,
      heat: me.heat,
      recordCount: me.record.length,
      factions: world.factions,
      roll: Math.random(),
    });
    const law = LAWS.find((l) => l.id === trialCharge.lawId);
    const next: MpPlayerState = { ...me, arrestPending: false };
    let verdictLine: string;
    // Taken again while out on bail: the bond burns before the new
    // charge is read, whoever posted it.
    let forfeitLine = "";
    if (me.onBail) {
      forfeitLine = ` First, the bail: Warden ${me.wardenName} was taken again while out on a ${me.bail} gold bond posted by ${me.bailBy || "their own coin"} — the bond is forfeit, and the court notes the shape of it.`;
      next.onBail = false;
      next.bailBy = "";
      next.bailDebt = 0;
      next.bailById = 0;
      next.record = [
        ...next.record,
        { day: world.day, text: `Bail of ${me.bail} gold forfeited — taken again while out on bond.` },
      ];
    }
    if (verdict.verdict === "acquitted") {
      const paid = Math.min(next.gold, verdict.fine);
      next.gold -= paid;
      next.heat = 15;
      next.bail = 0;
      next.bailDenied = false;
      if (paid < verdict.fine) {
        next.sentence = 1;
        verdictLine = `acquitted on restitution of ${verdict.fine} gold (paid ${paid}) — the unpaid rest became a day in the Salt Cells`;
      } else {
        verdictLine =
          verdict.fine > 0
            ? `acquitted — restitution of ${verdict.fine} gold paid, the book closed`
            : "acquitted — the book closed";
      }
    } else if (verdict.verdict === "fined") {
      const paid = Math.min(next.gold, verdict.fine);
      next.gold -= paid;
      next.heat = 30;
      if (paid < verdict.fine) {
        next.sentence = 1;
        verdictLine = `fined ${verdict.fine} gold (paid ${paid}) — the unpaid rest became a day in the Salt Cells`;
      } else {
        next.bail = 0;
        next.bailDenied = false;
        verdictLine = `fined ${verdict.fine} gold`;
      }
    } else {
      next.sentence = verdict.days;
      next.schemes = 0;
      verdictLine = `sentenced to ${verdict.days} days in the Salt Cells`;
    }
    // A sentence comes with a bail price in the same breath — set by
    // the charge's severity and the judge's own temperament.
    let bailLine = "";
    if (next.sentence > 0) {
      const terms = bailFor({
        judge: trialJudge,
        lawId: trialCharge.lawId,
        days: next.sentence,
        heat: me.heat,
        recordCount: me.record.length,
        karma: me.karma,
        skippedBefore: me.record.some((r) => r.text.includes("Skipped out on bail")),
      });
      next.bail = terms.amount;
      next.bailDenied = terms.denied;
      bailLine = ` ${terms.text} A groupmate can post it from the roster, or the Cells screen holds the Warden's own options.`;
      verdictLine += terms.denied ? " — bail denied" : ` — bail set at ${terms.amount} gold`;
    }
    next.record = [
      ...me.record,
      {
        day: world.day,
        text: `Tried before ${trialJudge.name} (${trialJudge.title}) under ${law?.name ?? "the harbor's law"}: ${verdictLine}.`,
      },
    ];
    doAct({
      me: next,
      skipArrest: true,
      factionDeltas: trialJudge.rulingEffects.factions,
      chronicle: [
        {
          kind: "trial",
          text: `Warden ${me.wardenName} stood trial before ${trialJudge.name} — ${verdictLine}. ${verdict.text}${forfeitLine}`,
        },
        { kind: "trial", text: trialJudge.rulingText },
      ],
      outcome: `${verdict.text}${forfeitLine}${bailLine}`,
      reactions: mpReactions({
        relDeltas: [],
        factionDeltas: trialJudge.rulingEffects.factions,
        deed: `Standing trial before ${trialJudge.name}`,
      }),
    });
    scrollTop();
  };

  /** A day inside, or a guard bribed. Sentences shorten at each shared
   *  dawn — the world outside keeps moving, and so does the clock on
   *  the wall. */
  const prisonAct = (actionId: string) => {
    const next: MpPlayerState = { ...me };
    let chronicle: { kind: string; text: string }[] | undefined;
    let factionDeltas: Partial<Record<FactionId, number>> | undefined;
    let outcome: string;
    if (actionId === "quiet") {
      next.health = clamp(next.health + 3, 0, 100);
      outcome = "You keep your head down and your hands visible, mend a little in the quiet, and let the day pass through you like weather. The guards note it. So, eventually, does the court.";
    } else if (actionId === "work") {
      next.gold += 4;
      outcome = "Salt in your boots, salt in your lungs, 4 gold of redeemed scrip in your pocket at the end of it. The yard boss calls you 'Warden' without irony, which inside is a kind of rank.";
    } else if (actionId === "tend") {
      next.karma = clamp(next.karma + 3, -100, 100);
      factionDeltas = { temple: 2 };
      outcome = "The fever ward has no healer, so it has you. By nightfall two men are breathing easier and the whole cell-block knows whose hands did it. Word travels out of the Cells the way it travels everywhere: with your name on it.";
    } else if (actionId === "scheme") {
      next.schemes = Math.min(5, next.schemes + 1);
      outcome = `Old Tammas talks for an hour about a culvert, a tide, and a stone that sings hollow. You commit it all to memory. (${next.schemes} preparation${next.schemes === 1 ? "" : "s"} laid)`;
    } else if (actionId === "escape") {
      if (Math.random() < escapeChance(me.schemes, me.power)) {
        next.sentence = 0;
        next.schemes = 0;
        next.bail = 0;
        next.bailDenied = false;
        next.heat = 88;
        chronicle = [
          {
            kind: "escape",
            text: `Warden ${me.wardenName} went over the Salt Cells wall in the dark hour and is OUT — free, hunted at heat 88, and named in the permanent hand as the one who got away.`,
          },
        ];
        outcome = "The stone sings hollow. The culvert runs cold and black and then — air, stars, the harbor smelling like freedom and tar. You are out. You are also, now and formally, the most wanted Warden in Vesskar.";
      } else {
        next.sentence = me.sentence + 1;
        next.schemes = 0;
        next.health = clamp(next.health - 8, 1, 100);
        chronicle = [
          {
            kind: "prison",
            text: `Warden ${me.wardenName}'s escape attempt failed on the wall, in front of the whole yard. Another day was added to the sentence, and the story was added to the legend.`,
          },
        ];
        outcome = "Boots on gravel where no boots should be. The wall is taller coming down under guard hands, and the sentence is a day longer for the view. The yard will dine on the story for a week.";
      }
    } else if (actionId === "bribe") {
      if (me.gold < 20) return;
      next.gold -= 20;
      next.sentence = Math.max(0, me.sentence - 1);
      if (next.sentence === 0) {
        next.heat = 35;
        next.bail = 0;
        next.bailDenied = false;
      }
      outcome = next.sentence === 0
        ? "The gold passes through the bars at the right hour, and so — a day later, on paper that was always in order — do you. The gate shuts behind you like a full stop."
        : "The gold passes through the bars at the right hour. By morning, one day of your sentence has been misfiled into somebody else's century.";
    } else {
      return;
    }
    doAct({
      me: next,
      countAction: actionId !== "bribe",
      skipArrest: true,
      chronicle,
      factionDeltas,
      outcome,
      ...(factionDeltas
        ? {
            reactions: mpReactions({
              relDeltas: [],
              factionDeltas,
              deed: "Tending the sick in the Salt Cells",
            }),
          }
        : {}),
    });
    scrollTop();
  };

  /** Post your own bail from inside: your coin, the court's strongbox,
   *  the gate. The sentence is held, not served. */
  const postOwnBail = () => {
    if (me.sentence <= 0 || me.bail <= 0 || me.bailDenied || me.gold < me.bail) return;
    const next: MpPlayerState = {
      ...me,
      gold: me.gold - me.bail,
      sentence: 0,
      heat: 45,
      onBail: true,
      bailBy: "their own coin",
      bailById: 0,
      bailDebt: 0,
      record: [
        ...me.record,
        { day: world.day, text: `Released on bail of ${me.bail} gold, posted from their own purse.` },
      ],
    };
    doAct({
      me: next,
      countAction: false,
      skipArrest: true,
      chronicle: [
        {
          kind: "bail",
          text: `Warden ${me.wardenName} posts their own bail — ${me.bail} gold into the court's strongbox — and walks out of the Salt Cells with the sentence held over them like weather.`,
        },
      ],
      outcome: `You count out ${me.bail} gold and the gate opens. You are out on bail: heat 45, your own coin hostage to your own behavior. Get taken again and it burns.`,
    });
    scrollTop();
  };

  /** Run out on the bond: freedom now, priced in heat, record, and
   *  the poster's loss — the crew watches it happen in the chronicle. */
  const skipBailMp = () => {
    if (!me.onBail) return;
    const posterId = me.bailById;
    const next: MpPlayerState = {
      ...me,
      onBail: false,
      bailDebt: 0,
      heat: Math.max(me.heat, 85),
      sentence: 2 + Math.floor(me.bail / 40),
      record: [
        ...me.record,
        { day: world.day, text: `Skipped out on bail of ${me.bail} gold posted by ${me.bailBy || "their own coin"}. The bond is forfeit.` },
      ],
    };
    doAct({
      me: next,
      countAction: false,
      skipArrest: true,
      ...(posterId > 0 ? { bondDelta: { otherId: posterId, delta: -10 } } : {}),
      chronicle: [
        {
          kind: "bail",
          text: `Warden ${me.wardenName} SKIPS on a ${me.bail} gold bond posted by ${me.bailBy || "their own coin"}. The money burns, the court reissues the sentence with interest, and the whole crew watched it happen. Debts like that get collected in every currency the harbor has.`,
        },
      ],
      outcome: "You run. The bond burns behind you, the Watch's book opens to a hot fresh page, and the Warden who posted your freedom — if it wasn't you — has learned the price of it in public.",
    });
    scrollTop();
  };

  /** Lay effort on the crew's declared war. The dawn settles it. */
  const fightWar = () => {
    if (!world.war || me.sentence > 0 || me.arrestPending) return;
    const next: MpPlayerState = {
      ...me,
      health: clamp(me.health - 4, 1, 100),
      power: clamp(me.power + 1, 0, 100),
    };
    doAct({
      me: next,
      warContribute: { amount: 2 },
      outcome: `You take the fight to ${world.war.factionName} in the streets around ${world.war.turf} — effort laid on the crew's war, blood and all. The dawn settles what the day began.`,
    });
    scrollTop();
  };

  /** Recruit a named soul of Vesskar into your own clan: gated by
   *  regard, like everywhere else in this harbor. */
  const recruitNpcMp = (npcId: string) => {
    if (me.sentence > 0 || me.arrestPending) return;
    if (me.clan.includes(npcId) || world.dead.includes(npcId)) return;
    const rel = me.relationships[npcId] ?? 0;
    const npc = CAST.find((c) => c.id === npcId);
    let cost = 0;
    if (rel >= 35) cost = 0;
    else if (rel >= 15 && me.gold >= 20) cost = 20;
    else return;
    const next: MpPlayerState = {
      ...me,
      gold: me.gold - cost,
      clan: [...me.clan, npcId],
      relationships: {
        ...me.relationships,
        [npcId]: clamp(rel + 4, -100, 100),
      },
    };
    doAct({
      me: next,
      countAction: false,
      chronicle: [
        {
          kind: "crew",
          text: `${npc?.name ?? npcId} swears to Warden ${me.wardenName}'s clan${cost > 0 ? `, sealed with a ${cost} gold signing gift counted out in front of witnesses` : ""}. The harbor counts another name when it counts that Warden now.`,
        },
      ],
      outcome: `${npc?.name ?? "They"} swear${npc?.name ? "s" : ""} to your clan — crew beyond the table: depth for war, weight for the name.`,
      reactions: mpReactions({
        relDeltas: [
          {
            npc: npcId as NpcId,
            delta: 4,
            now: clamp(rel + 4, -100, 100),
          },
        ],
        deed: `Recruiting ${npc?.name ?? "a new hand"} to the clan`,
      }),
    });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10 lg:max-w-5xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
          <p className="font-display min-w-0 text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
            {world.name} · Day {world.day} · {world.weather}
            {world.seed ? ` · seed ${world.seed}` : ""}
            {isHost ? " · you hold the host's keys" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(data.code);
                  showOutcome(`Join code copied: ${data.code}. Hand it only to the Wardens you want in this world.`);
                } catch {
                  showOutcome(`Join code: ${data.code} — copy it by hand and hand it to your crew.`);
                }
              }}
              className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase"
            >
              Code · {data.code}
            </button>
            <button
              type="button"
              onClick={onHome}
              aria-label="Menu — back to the game's home screen. Your seat and this world are saved."
              className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
            >
              ⌂ Menu
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              Leave (seat kept)
            </button>
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold sm:text-3xl">
          {world.groupName || world.name}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          {world.groupName ? (
            <>
              The crew sails as <strong className="text-[var(--text)]">{world.groupName}</strong> —{" "}
              {groupStanding.label.toLowerCase()} in the harbor's mouth. {groupStanding.text}
            </>
          ) : (
            <>This crew sails unnamed — the host can give it a name, and the harbor will learn what the name means from what you all do.</>
          )}
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
          Fair time: a day turns only when every Warden who is around has
          made {world.paceQuota} moves — you have made {myActionsToday} of{" "}
          {world.paceQuota} today. Wardens who are away rest safely; the
          clock never runs away from them, and their deeds wait in the
          chronicle with every name attached.
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
          <strong className="text-[var(--text)]">The world's law:</strong>{" "}
          {world.rules?.preset === "no_pvp"
            ? "No Blood Between Wardens — no duels, no raids on each other; the houses of Vesskar are another matter."
            : world.rules?.preset === "hardcore"
              ? "Hardcore Harbor — open law, tight pace, no forgiveness priced in."
              : "Open Harbor — Wardens may duel and raid each other under the standing rules; wards and the Watch answer."}{" "}
          <strong className="text-[var(--text)]">The calendar:</strong> day {world.day}
          {world.day % 14 === 0 ? " — a feast day; the harbor eats, drinks, and talks" : ""}
          {" "}· the next crew matter rises on day {world.nextEventDay}
          {world.groupEvent && !world.groupEvent.done ? ` · a matter is live until day ${world.groupEvent.deadlineDay}` : ""}
          {" "}· crew chest: {world.treasury ?? 0} gold · {activePlayers.length} Wardens seated.
        </p>

        {data.closed && (
          <p className="mt-4 rounded-xl border border-[var(--danger)] px-4 py-3 text-sm leading-relaxed">
            This world has been closed by its host. The chronicle below is
            an archive — readable, finished, and closed to new deeds.
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-xl border border-[var(--danger)] px-4 py-3 text-sm" role="alert">
            {error}
          </p>
        )}
        {/* Round thirty-two: the Iron Warden's end-of-run summary
            and the personal road moment — both above the shelves,
            because both outrank shelf business for this Warden. */}
        <MpIronSummary me={me} world={world} />
        <MpTravelCard me={me} world={world} busy={busy} doAct={doAct} />
        {outcome && (
          <section className="rise-in mt-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="What just happened">
            <p className="text-[15px] leading-relaxed">{outcome}</p>
            <ReactionList reactions={outcomeReactions} />
            <button
              type="button"
              onClick={() => {
                setOutcome(null);
                setOutcomeReactions([]);
              }}
              className="font-display mt-3 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              Noted
            </button>
          </section>
        )}

        {/* While you were gone */}
        {unseen.length > 0 && !world.ended && (
          <section className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="While you were gone">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              While you were gone — {unseen.length} {unseen.length === 1 ? "entry" : "entries"}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              The world moved without you — safely; your Warden rested.
              Here is what the crew did, every deed with its name on it:
            </p>
            <p className="mt-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed">
              <strong>The digest:</strong>{" "}
              {[
                unseen.filter((c) => c.kind === "death").length > 0
                  ? `${unseen.filter((c) => c.kind === "death").length} death${unseen.filter((c) => c.kind === "death").length === 1 ? "" : "s"}`
                  : "",
                unseen.filter((c) => c.kind === "duel").length > 0
                  ? `${unseen.filter((c) => c.kind === "duel").length} duel entr${unseen.filter((c) => c.kind === "duel").length === 1 ? "y" : "ies"}`
                  : "",
                unseen.filter((c) => c.kind === "vote" || c.kind === "vote_result").length > 0
                  ? `${unseen.filter((c) => c.kind === "vote" || c.kind === "vote_result").length} vote entr${unseen.filter((c) => c.kind === "vote" || c.kind === "vote_result").length === 1 ? "y" : "ies"}`
                  : "",
                unseen.filter((c) => c.kind === "treasury").length > 0
                  ? `${unseen.filter((c) => c.kind === "treasury").length} treasury movement${unseen.filter((c) => c.kind === "treasury").length === 1 ? "" : "s"}`
                  : "",
                unseen.filter((c) => c.kind === "shop").length > 0
                  ? `${unseen.filter((c) => c.kind === "shop").length} market entr${unseen.filter((c) => c.kind === "shop").length === 1 ? "y" : "ies"}`
                  : "",
                unseen.filter((c) => c.kind === "raid").length > 0
                  ? `${unseen.filter((c) => c.kind === "raid").length} raid${unseen.filter((c) => c.kind === "raid").length === 1 ? "" : "s"}`
                  : "",
              ].filter(Boolean).join(" · ") || "quiet days — deeds, but none of the loud kinds"}
              {" "}· the crew chest holds {world.treasury ?? 0} gold · the world stands at day {world.day}.
              {world.board33
                ? ` The Harbor Board stands with ${world.board33.gigs.filter((g) => !g.doneBy).length} contracts open, ${world.board33.bounties.filter((b) => b.status === "open").length} prices unclaimed${world.board33.event ? `, and an event waiting on the crew's answer: ${world.board33.event.title}` : ""}.`
                : ""}
              {mpR33Of(me).inHell
                ? ` And you — you stand in the Undertide, ${mpR33Of(me).hellStage} of seven stages passed. Your road back is on this page.`
                : ""}
            </p>
            <ol className="mt-3 space-y-2">
              {unseen.slice(-14).map((c, i) => (
                <li key={i} className="text-sm leading-relaxed">
                  <span className="font-display mr-2 text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
                    Day {c.day} · {KIND_TAGS[c.kind] ?? "Deed"}
                  </span>
                  {c.text}
                </li>
              ))}
            </ol>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                doAct({
                  me: { ...me },
                  countAction: false,
                  seenChronicle: world.chronicle.length,
                })
              }
              className="font-display mt-4 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-60"
            >
              Step back in
            </button>
          </section>
        )}

        {/* The reckoning */}
        {world.ended && (
          <section className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-5" aria-label="The group's ending">
            <p className="font-display text-center text-[10px] tracking-[0.35em] text-[var(--dim)] uppercase">
              {world.groupName || world.name} · the reckoning, day {world.ended.day}
            </p>
            <h2 className="font-display mt-2 text-center text-2xl font-bold">{world.ended.title}</h2>
            <p className="mt-3 text-[15px] leading-relaxed">{world.ended.text}</p>
            <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3">
              {world.ended.parts.map((part) => (
                <p key={part.name} className="text-sm leading-relaxed">
                  <strong>{part.name}</strong>
                  <span className="text-[var(--dim)]"> — {part.part}</span>
                </p>
              ))}
            </div>
            <p className="font-display mt-4 text-center text-[10px] tracking-[0.25em] text-[var(--dim)] uppercase">
              Screenshot this card — it's the crew's record
            </p>
          </section>
        )}

        {/* Round twenty-seven: Bell Day, shared — the festival dawns
            for the whole crew at once on day 10, and standing with
            the crew is a signed deed like any other. */}
        {world.bell && !world.ended && (
          <section className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="Bell Day — the whole crew, one street">
            <p className="font-display text-[10px] font-bold tracking-[0.25em] text-[var(--accent)] uppercase">
              🔔 Bell Day · the whole crew, one street
            </p>
            <h2 className="font-display mt-1 text-lg font-bold">The bell names the year</h2>
            <p className="mt-1 text-[15px] leading-relaxed">
              Once a turning the procession assembles the whole city and the great bell does its
              annual arithmetic in public. In a shared world it happens to everyone at once — and
              who stood with the crew is written into the world's memory by name.
              {world.bell.joined.length > 0
                ? ` Standing so far: ${world.bell.joined.join(", ")}.`
                : " No Warden has stood yet."}
            </p>
            {world.bell.joined.includes(me.wardenName) ? (
              <p className="mt-3 text-sm font-semibold text-[var(--good)]">
                You stood with the crew. The street remembers.
              </p>
            ) : (
              <button
                type="button"
                className="font-display mt-3 min-h-11 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                disabled={actMutation.isPending}
                onClick={() =>
                  doAct({
                    me,
                    bellJoin: true,
                    outcome: `You walk the procession with the whole crew, hear the bell name the year over a shared city, and take your place in the count. Bell Day in a shared world is the one appointment every Warden keeps in the same street — and the street writes down who came.`,
                  })
                }
              >
                Stand with the crew for Bell Day
              </button>
            )}
          </section>
        )}

        {/* Round twenty-seven: hosting, shared — any Warden can set a
            table at their base; the invitation stands for its day and
            attending is a signed deed. */}
        {!world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The crew's table — hosting">
            <p className="font-display text-[10px] font-bold tracking-[0.25em] text-[var(--accent)] uppercase">
              🍽 The crew's table
            </p>
            {world.gathering && world.gathering.day === world.day ? (
              <>
                <h2 className="font-display mt-1 text-lg font-bold">
                  {world.gathering.hostName} is hosting a {world.gathering.kind}
                </h2>
                <p className="mt-1 text-[15px] leading-relaxed">
                  The table is set at their base, tonight, for the whole crew.
                  At the table so far: {world.gathering.attendees.join(", ")}.
                  In Vesskar a shared table is a treaty nobody signs — you just have to show up.
                </p>
                {world.gathering.attendees.includes(me.wardenName) ? (
                  <p className="mt-3 text-sm font-semibold text-[var(--good)]">
                    You're at the table. The chronicle has it.
                  </p>
                ) : (
                  <button
                    type="button"
                    className="font-display mt-3 min-h-11 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                    disabled={actMutation.isPending}
                    onClick={() =>
                      doAct({
                        me,
                        joinGathering: true,
                        outcome: `You go to ${world.gathering!.hostName}'s table and take your seat among the crew. The food is real, the talk is better, and the harbor files the evening under its favorite kind of alliance: the kind that was fed.`,
                      })
                    }
                  >
                    Take your seat at the table
                  </button>
                )}
              </>
            ) : (
              <>
                <h2 className="font-display mt-1 text-lg font-bold">Set a table for the crew</h2>
                <p className="mt-1 text-[15px] leading-relaxed">
                  Host a gathering at your base — a dinner, a wake, a celebration, a crew meeting.
                  The invitation stands for the day; whoever shows up is written into the chronicle.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["dinner", "wake", "celebration", "crew meeting"].map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className="font-display min-h-11 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold tracking-widest uppercase disabled:opacity-40"
                      disabled={actMutation.isPending}
                      onClick={() =>
                        doAct({
                          me,
                        hostGathering: { kind },
                          outcome: `You set the table — a ${kind} at your base, the invitation out to the whole crew. Whoever comes will be fed, heard, and remembered; the chronicle keeps the guest list.`,
                        })
                      }
                    >
                      Host a {kind}
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* Group event */}
        {world.groupEvent && !world.ended && (
          <section className="mt-4 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="A matter for the whole crew">
            <p className="font-display text-[10px] font-bold tracking-[0.25em] text-[var(--danger)] uppercase">
              {world.groupEvent.kind === "race" ? "⚔ A competitive grab" : "⚠ A matter for the whole crew"} · until end of day {world.groupEvent.deadlineDay}
            </p>
            <h2 className="font-display mt-1 text-lg font-bold">{world.groupEvent.title}</h2>
            <p className="mt-1 text-[15px] leading-relaxed">{world.groupEvent.text}</p>
            {world.groupEvent.done ? (
              <p className="mt-3 text-sm font-semibold text-[var(--good)]">
                {world.groupEvent.kind === "race"
                  ? `Claimed by Warden ${world.groupEvent.winner}. The chronicle has the name.`
                  : "Carried — together. The chronicle names everyone who showed up."}
              </p>
            ) : (
              <>
                <div className="mt-3">
                  <Meter
                    value={Object.values(world.groupEvent.contributions).reduce((a, b) => a + b, 0)}
                    min={0}
                    max={world.groupEvent.goal}
                  />
                  <p className="mt-1 text-xs text-[var(--dim)]">
                    {Object.values(world.groupEvent.contributions).reduce((a, b) => a + b, 0)} of{" "}
                    {world.groupEvent.goal} {world.groupEvent.unit} laid down
                    {world.groupEvent.kind === "race"
                      ? " across the whole crew — first Warden to reach the mark alone claims it"
                      : " between every Warden here"}
                    {" · "}your share: {world.groupEvent.contributions[String(seat.playerId)] ?? 0}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {world.groupEvent.unit === "gold" ? (
                    [5, 10, 20].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={busy || locked || me.gold < amt}
                        onClick={() =>
                          doAct({
                            me: { ...me, gold: me.gold - amt },
                            groupContribute: { amount: amt },
                            outcome: `You lay ${amt} gold on the matter of "${world.groupEvent!.title}". The harbor watches the pile — and who built it.`,
                          })
                        }
                        className="font-display min-h-10 rounded-lg border border-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
                      >
                        Lay down {amt} gold
                      </button>
                    ))
                  ) : (
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() =>
                        doAct({
                          me: { ...me },
                          groupContribute: { amount: 1 },
                          outcome: `You give a turn of real work to "${world.groupEvent!.title}". It counts, and so does the fact that it was you.`,
                        })
                      }
                      className="font-display min-h-10 rounded-lg border border-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      Give a turn of work
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* Trial */}
        {me.arrestPending && !world.ended && (
          <section className="mt-4 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="Your trial">
            <p className="font-display text-[10px] font-bold tracking-[0.25em] text-[var(--danger)] uppercase">
              ⚖ The court of Vesskar — your trial, and yours alone
            </p>
            <h2 className="font-display mt-1 text-xl font-bold">
              Before {trialJudge.name}
            </h2>
            <p className="text-sm text-[var(--accent)] italic">
              {trialJudge.title} · {trialJudge.personality}
            </p>
            <p className="mt-3 text-[15px] leading-relaxed">
              The charge: {trialCharge.charge}
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
              The bench weighs your reputation ({me.reputation}), your karma (
              {me.karma > 0 ? `+${me.karma}` : me.karma}), the{" "}
              {FACTION_NAMES[trialJudge.house]} standing you hold (
              {world.factions[trialJudge.house]}), your record ({me.record.length}{" "}
              {me.record.length === 1 ? "entry" : "entries"}), and the heat of
              your book ({Math.round(me.heat)}). A groupmate's crimes are not
              read here. Neither are their virtues.
            </p>
            <div className="mt-4 space-y-2">
              {(
                [
                  { id: "mercy", label: "Throw yourself on the court's mercy", detail: "Honest and bare. Marlowe's bench warms to it; Halloway's barely notices." },
                  { id: "law", label: "Argue the law, point by point", detail: "Your Power and precision speak. Halloway respects a well-built argument." },
                  { id: "restitution", label: `Offer restitution — ${Math.max(15, Math.ceil(me.heat / 2))} gold`, detail: "Coin answers coin's charges. Vane's bench treats it as a fine paid early; every bench hears it." },
                  { id: "patrons", label: "Call your patrons to speak", detail: "Your strongest house stands up for you — and spends a little of its standing doing it." },
                ] as { id: PleaId; label: string; detail: string }[]
              ).map((plea) => (
                <button
                  key={plea.id}
                  type="button"
                  disabled={busy}
                  onClick={() => resolveTrial(plea.id)}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-60"
                >
                  <span className="text-[15px] font-semibold">{plea.label}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">{plea.detail}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* The Salt Cells */}
        {inCells && !me.arrestPending && !world.ended && (
          <section className="mt-4 rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The Salt Cells">
            <p className="font-display text-[10px] font-bold tracking-[0.25em] text-[var(--dim)] uppercase">
              ⛓ The Salt Cells — sentence: {me.sentence} {me.sentence === 1 ? "day" : "days"} left
            </p>
            <h2 className="font-display mt-1 text-xl font-bold">Inside</h2>
            <p className="mt-1 text-[15px] leading-relaxed">
              The world outside moves at the crew's pace — every shared dawn
              shortens your sentence by a day, whatever they get up to out
              there. Inside, a day is what you make of it. Your record
              already carries how you got here; how you serve is also
              written down.
            </p>
            <p className="mt-2 text-[13px] text-[var(--dim)]">
              Escape chance right now: {Math.round(escapeChance(me.schemes, me.power) * 100)}%
              {me.schemes > 0 ? ` — ${me.schemes} preparation${me.schemes === 1 ? "" : "s"} laid with the lifers` : " — scheme with the lifers to raise it"}.
            </p>
            {me.bailDenied ? (
              <p className="mt-3 rounded-lg border border-[var(--danger)] px-3 py-2 text-sm leading-relaxed">
                Bail was denied at your trial — this charge, this record,
                this judge. No groupmate's coin opens this door either.
                Serve it, scheme out of it, or go over the wall.
              </p>
            ) : me.bail > 0 ? (
              <div className="mt-3 rounded-lg border border-[var(--accent)] px-3 py-2">
                <p className="text-sm leading-relaxed">
                  <span className="font-semibold">Bail: {me.bail} gold.</span>{" "}
                  Post it yourself below, or a groupmate can post it from
                  the roster — their coin, your debt, both names in the
                  chronicle.
                </p>
                <button
                  type="button"
                  disabled={busy || me.gold < me.bail}
                  onClick={postOwnBail}
                  className="font-display mt-2 min-h-10 rounded-lg border border-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
                >
                  Post your own bail — {me.bail} gold
                  {me.gold < me.bail ? ` (you hold ${me.gold})` : ""}
                </button>
              </div>
            ) : null}
            <div className="mt-4 space-y-2">
              {PRISON_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={busy || (a.id === "bribe" && me.gold < 20)}
                  onClick={() => prisonAct(a.id)}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
                >
                  <span className="text-[15px] font-semibold">
                    {a.label}
                    {a.id === "bribe" && me.gold < 20 ? " (needs 20 gold)" : ""}
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">{a.detail}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Round thirty-one: framing in company — plant, tend,
            defend, dig. Shown outside the Cells too: a Warden
            serving a planted sentence still watches the case that
            put them there, and the investigation that may free
            them. Hidden only when the world has ended. */}
        {!world.ended && (
          <MpFramingPanel
            world={world}
            me={me}
            myId={seat.playerId}
            players={players}
            busy={busy || frameMutation.isPending}
            onFrame={(args) => frameMutation.mutate(args)}
          />
        )}

        {/* Moves — the framed moves wait for freedom; the typed box
            below never does (round twenty-four). */}
        {!locked && (
          <section className="mt-6" aria-label="Your moves">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Your move, Warden {me.wardenName}
            </h2>
            <div className="mt-3 space-y-2.5">
              {MOVES.map((move) => {
                const reason = move.disabledReason?.(me, world) ?? null;
                return (
                  <button
                    key={move.id}
                    type="button"
                    disabled={busy || !!reason}
                    onClick={() => runMove(move)}
                    className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
                  >
                    <span className="text-[15px] font-semibold">
                      {move.label}
                      {reason ? ` — ${reason}` : ""}
                    </span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">{move.detail}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {/* Round twenty-four: the type-your-own box is present in
            EVERY situation — in the Cells, in captivity, mid-vote,
            mid-trial. A typed act that cannot be done from where you
            stand is answered in-world, with the reason — the box
            itself never disappears. */}
        <section className="mt-6" aria-label="Type your own action">
            <div className="rounded-xl border border-dashed border-[var(--accent)] bg-[var(--surface)] p-4">
              <label htmlFor="mp-freeform" className="font-display text-xs font-semibold tracking-widest uppercase">
                …or do / say anything at all
              </label>
              <p className="mt-1 text-sm text-[var(--dim)]">
                {locked
                  ? "Even from where you stand — a cell, a captor's room, the middle of a vote — your words still travel. Type what you do or say; if it cannot be done from here, the harbor will tell you why, from here."
                  : "The whole crew's record walks into the room with you — the dead stay dead, the name you sail under speaks first, and what you do here is written down with your name on it."}
              </p>
              <textarea
                id="mp-freeform"
                {...FIELDS.resolveMpFreeform.playerAction}
                value={freeText}
                onChange={(e) => setFreeText(e.target.value)}
                rows={3}
                placeholder="I gather the crew at the Gull and announce…"
                className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px] leading-relaxed"
              />
              <button
                type="button"
                disabled={busy || !freeText.trim()}
                onClick={() => {
                  if (!freeText.trim()) {
                    setError("Type what you do or say — anything at all. The shared harbor will answer, and sign it.");
                    return;
                  }
                  setError(null);
                  freeformMutation.mutate({ actionText: freeText.trim() });
                }}
                className="font-display mt-3 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-60"
              >
                {freeformMutation.isPending ? "The harbor holds its breath…" : "Do it — in front of everyone"}
              </button>
            </div>
        </section>

        {/* Round twenty-four: the plain-English explainer, MP form —
            what is happening in this shared world, why, and what it
            means for you and for the crew. Nobody here is labeled
            friend or foe; standing is earned and shown as earned. */}
        <section
          className="mt-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4"
          aria-label="What's happening, in plain words"
        >
          <p className="font-display text-[11px] font-bold tracking-[0.25em] text-[var(--accent)] uppercase">
            🧭 What's happening
          </p>
          <p className="mt-2 text-[14px] leading-relaxed">
            You are Warden {me.wardenName}, one of {players.length}{" "}
            Wardens sharing one Vesskar. It is day {world.day} — the
            clock only turns when a Warden acts, so nothing here happens
            behind your back.
          </p>
          <p className="mt-1.5 text-[14px] leading-relaxed">
            {inCells
              ? "Right now: you are in the Salt Cells. Your framed moves wait for freedom — your typed words do not. The box above still works from in here."
              : inCaptivity
                ? "Right now: you are being held. Your framed moves wait — your typed words do not. Talk, bargain, threaten: the box above still works."
                : me.arrestPending
                  ? "Right now: you are under arrest, before the bench. Speak carefully — and know the typed box above still works in a courtroom."
                  : "Right now: you are free to act. Every deed lands in the shared chronicle with your name on it, and every other Warden can read it."}
          </p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--dim)]">
            Nobody in this world is marked friend or foe in advance — not
            the harbor's people, not the other Wardens. Standing is earned
            by deeds, and the chronicle keeps the receipts.
          </p>
        </section>

        {/* Round twenty-three: the shared world's panels sit on
            labeled shelves behind a sticky tab bar — the same fix the
            solo game got in round twenty-two, because a fix in the
            game counts in multiplayer too. State-driven screens (a
            live crew matter, a trial, the Cells, your moves) always
            show above the shelves; the shelves hold the standing
            panels, related things together. */}
        <nav
          aria-label="Shared world panel shelves"
          className="sticky top-2 z-30 mt-8 flex gap-1.5 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5"
        >
          {(
            [
              ["crew", "🌆 Crew & city"],
              ["warden", "🛡 My Warden"],
              ["coin", "🪙 Coin & trade"],
              ["talk", "💬 Talk & notes"],
              ["city", "🏙 The shared city"],
              ["records", "📖 Records"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={shelf === id}
              onClick={() => setShelf(id)}
              className={`font-display min-h-10 shrink-0 rounded-lg px-3 py-2 text-[11px] font-bold tracking-widest whitespace-nowrap uppercase ${
                shelf === id
                  ? "bg-[var(--accent)] text-[#101216]"
                  : "text-[var(--dim)]"
              }`}
            >
              {label}
              {id === "warden" && mpUnclaimed.length > 0 ? ` 🏆 ${mpUnclaimed.length}` : ""}
            </button>
          ))}
        </nav>

        <div className="mt-3">
          {shelf === "crew" && (
            <SubNav label="Crew sections" value={crewSub} onChange={(id) => setCrewSub(id as typeof crewSub)} tabs={[["votes", "🗳 Votes & board"], ["roster", "👥 Roster & bonds"], ["baseclan", "🏠 Base & clan"]]} />
          )}
          {shelf === "warden" && (
            <SubNav label="My Warden sections" value={wardenSub} onChange={(id) => setWardenSub(id as typeof wardenSub)} tabs={[["main", "🛡 My Warden"], ["honors", "🏆 Honors"], ["law", "⚖ Law"]]} />
          )}
          {shelf === "coin" && (
            <SubNav label="Coin sections" value={coinSub} onChange={(id) => setCoinSub(id as typeof coinSub)} tabs={[["treasury", "🏦 Treasury"], ["market", "🛒 Market & trade"], ["eel", "🎲 Eel & challenges"]]} />
          )}
          {shelf === "city" && (
            <SubNav label="Shared city sections" value={citySub} onChange={(id) => setCitySub(id as typeof citySub)} tabs={[["board", "📌 Board & bounty"], ["war", "⚔ War & turf"], ["standings", "🏙 Standings"]]} />
          )}
          {shelf === "talk" && (
            <SubNav label="Talk sections" value={talkSub} onChange={(id) => setTalkSub(id as typeof talkSub)} tabs={[["chat", "💬 Chat"], ["notes", "🗒 Notes"]]} />
          )}
          {shelf === "records" && (
            <SubNav label="Records sections" value={recordsSub} onChange={(id) => setRecordsSub(id as typeof recordsSub)} tabs={[["chronicle", "📖 Chronicle"], ["host", "🔑 Host keys"], ["report", "✉ Report"]]} />
          )}
        </div>

        {/* Votes */}
        {shelf === "crew" && crewSub === "votes" && !world.ended && (
          <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Questions before the crew">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Questions before {world.groupName || "the crew"}
            </h2>
            {world.votes.length === 0 ? (
              <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                No questions standing. Major decisions can be put to the
                whole crew — the outcome, and how each Warden voted, go in
                the chronicle permanently.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {[...world.votes].reverse().map((vote) => (
                  <li key={vote.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-3">
                    <p className="text-sm font-semibold">“{vote.question}”</p>
                    <p className="text-xs text-[var(--dim)]">
                      Put by {vote.createdBy} · day {vote.day}
                      {vote.resolved
                        ? ` · carried: ${vote.resolved.outcome}`
                        : ` · ${Object.keys(vote.ballots).length} of ${activePlayers.length} voted`}
                    </p>
                    {vote.resolved ? (
                      <p className="mt-1 text-[13px] leading-relaxed">{vote.resolved.text}</p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {vote.options.map((opt, i) => {
                          const mine = vote.ballots[String(seat.playerId)] === i;
                          return (
                            <button
                              key={i}
                              type="button"
                              disabled={busy || locked}
                              aria-pressed={mine}
                              onClick={() =>
                                doAct({ me: { ...me }, countAction: false, voteCast: { voteId: vote.id, option: i } })
                              }
                              className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-50 ${
                                mine ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"
                              }`}
                            >
                              {opt} · {Object.values(vote.ballots).filter((b) => b === i).length}
                            </button>
                          );
                        })}
                        {(vote.createdBy === me.wardenName || isHost) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              doAct({ me: { ...me }, countAction: false, voteClose: { voteId: vote.id } })
                            }
                            className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-50"
                          >
                            Close it now
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!locked && (
              <div className="mt-4 border-t border-[var(--border)] pt-3">
                <p className={labelCls}>Put a question to the crew</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {VOTE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={busy || world.votes.filter((v) => !v.resolved).length >= 3}
                      onClick={() =>
                        doAct({
                          me: { ...me },
                          countAction: false,
                          voteCreate: { question: preset.question, options: [...preset.options], preset: preset.id },
                          outcome: `You put the question to ${world.groupName || "the crew"}: "${preset.question}" Your own vote is cast for "${preset.options[0]}" — the rest is the harbor's to argue.`,
                        })
                      }
                      className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-50"
                    >
                      {preset.question}
                    </button>
                  ))}
                </div>
                <div className="mt-3 space-y-2">
                  <input
                    aria-label="Your own question"
                    value={voteQuestion}
                    maxLength={160}
                    onChange={(e) => setVoteQuestion(e.target.value)}
                    placeholder="Or ask your own question (advisory — the record keeps it, the world may not move)"
                    className={inputCls}
                  />
                  <div className="flex gap-2">
                    <input
                      aria-label="First answer"
                      value={voteOptA}
                      maxLength={60}
                      onChange={(e) => setVoteOptA(e.target.value)}
                      placeholder="Answer one"
                      className={inputCls}
                    />
                    <input
                      aria-label="Second answer"
                      value={voteOptB}
                      maxLength={60}
                      onChange={(e) => setVoteOptB(e.target.value)}
                      placeholder="Answer two"
                      className={inputCls}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || voteQuestion.trim().length < 4 || !voteOptA.trim() || !voteOptB.trim()}
                    onClick={() => {
                      doAct({
                        me: { ...me },
                        countAction: false,
                        voteCreate: {
                          question: voteQuestion.trim(),
                          options: [voteOptA.trim(), voteOptB.trim()],
                          preset: "",
                        },
                        outcome: `You put your own question to the crew: "${voteQuestion.trim()}"`,
                      });
                      setVoteQuestion("");
                      setVoteOptA("");
                      setVoteOptB("");
                    }}
                    className="font-display min-h-10 w-full rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-50"
                  >
                    Put my question
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Roster */}
        {me.captured && (
          <section className="mt-6 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="You are held">
            <p className="font-display text-xs font-bold tracking-widest text-[var(--danger)] uppercase">
              🪢 You are held — by {me.captured.by}
            </p>
            <p className="mt-1.5 text-[15px] leading-relaxed">
              {me.captured.kind === "ransom"
                ? `Defeat is a spectrum in a shared harbor too: you are in a held room, priced at ${me.captured.ransom} gold, with the captors' patience running to day ${me.captured.untilDay}. Your crew can pay it — from their own purses or the treasury — or case the ground one day and strike the next. The world clock turns without you; the Salt Cells were never the only room with a lock.`
                : `You are BAIT — set to draw your crew into the open by day ${me.captured.untilDay}. They can case the ground and strike a rescue, or let the hour come and read what the dawn writes. Bait is not for sale. That is the point of it, and the horror of it, in equal measure.`}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={rescueMutation.isPending || me.rescueEscapeDay === world.day}
                onClick={() => rescueMutation.mutate({ targetPlayerId: seat.playerId, stage: "strike" })}
                className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
              >
                Try the seam — escape
                {me.rescueEscapeDay === world.day ? " (tried today)" : ""}
              </button>
              <span className="text-[13px] leading-relaxed text-[var(--dim)]">
                One attempt a day. Failure is blood and a higher price; success is the harbor's loudest story this week.
              </span>
            </div>
          </section>
        )}

        {shelf === "crew" && crewSub === "roster" && (
        <><section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The roster">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            The roster — {activePlayers.length} of 8 Wardens
            {world.groupName ? ` of ${world.groupName}` : ""}
          </h2>
          <ul className="mt-3 space-y-3">
            {(() => {
              // Round thirty: the roster stands grouped by association
              // to YOU — the sworn company, the undecided table, those
              // standing against you, and the removed seated apart.
              // Bonds form and break in play; the groups follow.
              const bondOf = (p: (typeof players)[number]) =>
                p.id === seat.playerId ? 0 : (world.bonds[bondKey(seat.playerId, p.id)] ?? 0);
              const groups: { id: string; title: string; members: typeof players }[] = [
                {
                  id: "sworn",
                  title: "Sworn company — bound to you",
                  members: players.filter(
                    (p) =>
                      !p.state.removed &&
                      p.id !== seat.playerId &&
                      (bondOf(p) > 0 ||
                        world.shelter[String(p.id)] === String(seat.playerId) ||
                        world.shelter[String(seat.playerId)] === String(p.id)),
                  ),
                },
                {
                  id: "table",
                  title: "The table — no bond yet, either way",
                  members: players.filter(
                    (p) =>
                      !p.state.removed &&
                      (p.id === seat.playerId ||
                        (bondOf(p) === 0 &&
                          world.shelter[String(p.id)] !== String(seat.playerId) &&
                          world.shelter[String(seat.playerId)] !== String(p.id))),
                  ),
                },
                {
                  id: "against",
                  title: "Standing against you — the bond runs cold",
                  members: players.filter((p) => !p.state.removed && p.id !== seat.playerId && bondOf(p) < 0),
                },
                {
                  id: "apart",
                  title: "Seated apart — removed by the host",
                  members: players.filter((p) => p.state.removed),
                },
              ];
              type RosterRow =
                | { header: { id: string; title: string } }
                | { player: (typeof players)[number] };
              const rows: RosterRow[] = [];
              for (const g of groups) {
                if (g.members.length === 0) continue;
                if (groups.some((x) => x.members.length > 0) && groups.filter((x) => x.members.length > 0).length > 1)
                  rows.push({ header: g });
                g.members.forEach((p) => rows.push({ player: p }));
              }
              return rows;
            })().map((row) => {
              if ("header" in row) {
                return (
                  <li key={`mp-group-${row.header.id}`} className="pt-1">
                    <p className="font-display text-xs font-bold tracking-widest text-[var(--accent)] uppercase">
                      {row.header.title}
                    </p>
                  </li>
                );
              }
              const p = row.player;
              const s = p.state;
              const wardUntil = s.baseWardUntil ?? 0;
              const isMe = p.id === seat.playerId;
              const cls = displayClass({ playerClass: s.classId, customBuild: s.customBuild });
              const past = s.pastId === "custom"
                ? { name: "A written past" }
                : pastById(s.pastId);
              const bond = isMe ? 0 : (world.bonds[bondKey(seat.playerId, p.id)] ?? 0);
              const shelteredByMe = world.shelter[String(p.id)] === String(seat.playerId);
              const sheltersMe = world.shelter[String(seat.playerId)] === String(p.id);
              return (
                <li
                  key={p.id}
                  className={`rounded-lg px-3 py-3 ${s.removed ? "bg-[var(--surface-alt)] opacity-60" : "bg-[var(--surface-alt)]"}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold">
                      {mpR33Of(s).ghost ? "Ghost " : ""}Warden {p.name}
                      {mpR33Of(s).epithet ? (
                        <span className="text-[var(--accent)]"> · {mpR33Of(s).epithet}</span>
                      ) : ""}
                      {world.titles?.[String(p.id)] ? (
                        <span className="text-[var(--accent)]"> · “{world.titles[String(p.id)]}”</span>
                      ) : ""}
                      {isMe ? <span className="text-[var(--accent)]"> · you</span> : ""}
                      {s.removed ? <span className="text-[var(--danger)]"> · removed by the host</span> : ""}
                    </p>
                    <p className="text-xs text-[var(--dim)]">{presenceLabel(p.lastSeen)}</p>
                  </div>
                  <p className="mt-0.5 text-[13px] text-[var(--dim)]">
                    {cls ? cls.name : "No path chosen"}
                    {past ? ` · once ${past.name.toLowerCase()}` : ""} ·{" "}
                    {reputationLabel(s.reputation)} ({s.reputation}) ·{" "}
                    {karmaLabel(s.karma)} · {s.gold} gold
                    {s.path
                      ? ` · walks the ${s.path === "good" ? "good road" : s.path === "neutral" ? "middle of the river" : "left-hand road"}`
                      : ""}
                    {!isMe && me.path && s.path &&
                    ((me.path === "good" && s.path === "evil") || (me.path === "evil" && s.path === "good"))
                      ? " · ⚔ the other road — a 20 gold bounty rides on besting them in a duel"
                      : ""}
                    {s.identity && identityLineOf(s.identity, s.wardenName)
                      ? <span className="block">{identityLineOf(s.identity, s.wardenName)}</span>
                      : ""}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[var(--dim)]">
                    {s.captured
                      ? `🪢 HELD by ${s.captured.by} — ${s.captured.kind === "ransom" ? `ransom ${s.captured.ransom} gold` : "held as BAIT"}, the clock runs to day ${s.captured.untilDay}`
                      : s.sentence > 0
                        ? `⛓ In the Salt Cells — ${s.sentence} ${s.sentence === 1 ? "day" : "days"} left`
                        : s.arrestPending
                          ? "⚖ Taken by the Watch — awaiting trial"
                          : `Wanted: ${wantedTier(s.heat).name} (${Math.round(s.heat)})`}
                    {s.record.length > 0 ? ` · ${s.record.length} trial${s.record.length === 1 ? "" : "s"} on record` : ""}
                    {` · Level ${levelFromXp(s.xp30 ?? 0)}`}
                    {!isMe && !s.removed ? ` · Between you: ${bondLabel(bond)} (${bond > 0 ? `+${bond}` : bond})` : ""}
                    {shelteredByMe ? " · under your roof" : ""}
                    {sheltersMe ? " · sheltering you" : ""}
                  </p>
                  {!isMe && !s.removed && (() => {
                    // Round thirty: the bubble and the relationship
                    // book, per viewing Warden — read from the pair
                    // bond the world actually keeps and the latest
                    // chronicle word that names them. Nothing here is
                    // assigned; it is the record, read back.
                    const bondClamped = Math.max(-100, Math.min(100, bond));
                    const pct = Math.round(((bondClamped + 100) / 200) * 1000) / 10;
                    const title =
                      bond >= 55 ? "The Sworn Friend" : bond >= 25 ? "The Trusted" : bond >= 5 ? "The Warming" : bond <= -55 ? "The Knife" : bond <= -25 ? "The Cold Shoulder" : bond <= -5 ? "The Wary" : "The Undecided";
                    const latest = [...world.chronicle].reverse().find((c) => c.text.includes(p.name));
                    return (
                      <div className="mt-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
                        <p className="text-[12px] leading-relaxed">
                          <span aria-hidden="true">💭 </span>
                          <strong>{bond >= 25 ? "Stands with you" : bond <= -25 ? "Stands against you" : "Still deciding about you"}</strong>
                          <span className="text-[var(--dim)]">
                            {" "}— {latest ? `the chronicle's latest word: ${latest.text.length > 140 ? `${latest.text.slice(0, 140)}…` : latest.text}` : "nothing between you in the chronicle yet — the bond is the whole story"}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--dim)]">
                          Your relationship with them: <strong className="text-[var(--text)]">{title}</strong> · {pct.toFixed(1)}% (the bond, remapped — no hidden numbers)
                        </p>
                      </div>
                    );
                  })()}
                  {!isMe && !s.removed && !world.ended && !data.closed && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {[5, 10, 25].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={transferMutation.isPending || me.gold < amt || inCells || me.arrestPending}
                          onClick={() => transferMutation.mutate({ toPlayerId: p.id, gold: amt })}
                          className="font-display min-h-9 rounded-lg border border-[var(--good)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                        >
                          Give {amt} gold
                        </button>
                      ))}
                      {Object.keys(me.inventory).length > 0 && (
                        <>
                          <select
                            aria-label={`Item to give ${p.name}`}
                            value={giftItem[p.id] ?? Object.keys(me.inventory)[0] ?? ""}
                            onChange={(e) => setGiftItem((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm"
                          >
                            {Object.entries(me.inventory).map(([id, qty]) => (
                              <option key={id} value={id}>
                                {itemById(id)?.name ?? id} × {qty}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={transferMutation.isPending || inCells || me.arrestPending}
                            onClick={() => {
                              const itemId = giftItem[p.id] ?? Object.keys(me.inventory)[0];
                              if (!itemId) return;
                              transferMutation.mutate({
                                toPlayerId: p.id,
                                itemId,
                                itemName: itemById(itemId)?.name ?? itemId,
                              });
                            }}
                            className="font-display min-h-9 rounded-lg border border-[var(--good)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                          >
                            Give item
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busy || inCells || me.arrestPending}
                        onClick={() =>
                          doAct({
                            me: { ...me },
                            countAction: false,
                            bondDelta: { otherId: p.id, delta: 12 },
                            chronicle: [{ kind: "bond", text: `Warden ${me.wardenName} swore alliance with Warden ${p.name} before witnesses at the base. The harbor writes alliances down too.` }],
                          })
                        }
                        className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                      >
                        Swear alliance
                      </button>
                      <button
                        type="button"
                        disabled={busy || inCells || me.arrestPending}
                        onClick={() =>
                          doAct({
                            me: { ...me },
                            countAction: false,
                            bondDelta: { otherId: p.id, delta: -12 },
                            chronicle: [{ kind: "bond", text: `Warden ${me.wardenName} declared open rivalry with Warden ${p.name}. The harbor, delighted, has started a book on it.` }],
                          })
                        }
                        className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                      >
                        Declare rivalry
                      </button>
                      {s.heat >= 40 && s.sentence === 0 && !shelteredByMe && (
                        <button
                          type="button"
                          disabled={busy || inCells || me.arrestPending}
                          onClick={() =>
                            doAct({
                              me: { ...me },
                              countAction: false,
                              shelterSet: { targetId: p.id },
                              bondDelta: { otherId: p.id, delta: 5 },
                              chronicle: [{ kind: "shelter", text: `Warden ${me.wardenName} took Warden ${p.name} under their roof while the Watch's book on them runs hot. Sheltering the wanted is a kindness with a price: the sheltered cool faster, the shelterer's own book warms at dawn.` }],
                              outcome: `${p.name} sleeps under your roof now. Their heat will cool faster at dawn — and yours will warm a little for the harbor's suspicion. That is the price, stated plainly.`,
                            })
                          }
                          className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                        >
                          Shelter them (heat {Math.round(s.heat)})
                        </button>
                      )}
                      {shelteredByMe && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            doAct({
                              me: { ...me },
                              countAction: false,
                              shelterSet: { targetId: null },
                              outcome: `You end the shelter. ${p.name} finds their own roof tonight.`,
                            })
                          }
                          className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                        >
                          End shelter
                        </button>
                      )}
                      {s.sentence > 0 && s.bail > 0 && !s.bailDenied && (
                        <button
                          type="button"
                          disabled={bailMutation.isPending || me.gold < s.bail || inCells}
                          onClick={() => bailMutation.mutate(p.id)}
                          className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                        >
                          ⚖ Post their bail — {s.bail} gold
                          {me.gold < s.bail ? ` (you hold ${me.gold})` : ""}
                        </button>
                      )}
                      {s.sentence > 0 && s.bailDenied && (
                        <span className="text-xs text-[var(--danger)]">
                          Bail denied by the bench — no coin opens it.
                        </span>
                      )}
                      {s.captured && s.captured.kind === "ransom" && (
                        <>
                          <button
                            type="button"
                            disabled={ransomMutation.isPending || me.gold < s.captured.ransom || inCells || inCaptivity}
                            onClick={() => ransomMutation.mutate({ targetPlayerId: p.id, source: "gold" })}
                            className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                          >
                            💰 Pay their ransom — {s.captured.ransom} gold
                            {me.gold < s.captured.ransom ? ` (you hold ${me.gold})` : ""}
                          </button>
                          {(isHost || (world.officers ?? []).includes(seat.playerId)) && (
                            <button
                              type="button"
                              disabled={ransomMutation.isPending || (world.treasury ?? 0) < s.captured.ransom || inCells || inCaptivity}
                              onClick={() => ransomMutation.mutate({ targetPlayerId: p.id, source: "treasury" })}
                              className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                            >
                              Pay it from the treasury ({world.treasury ?? 0}g)
                            </button>
                          )}
                        </>
                      )}
                      {s.captured && (
                        <>
                          <button
                            type="button"
                            disabled={rescueMutation.isPending || inCells || inCaptivity || me.arrestPending}
                            onClick={() => rescueMutation.mutate({ targetPlayerId: p.id, stage: "prep" })}
                            className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                          >
                            Case the held ground (prep)
                          </button>
                          <button
                            type="button"
                            disabled={rescueMutation.isPending || inCells || inCaptivity || me.arrestPending || (me.rescuePrepDay ?? -99) >= world.day}
                            onClick={() => rescueMutation.mutate({ targetPlayerId: p.id, stage: "strike" })}
                            className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                          >
                            ⚔ Strike the rescue
                            {(me.rescuePrepDay ?? -99) >= world.day ? " — needs a prep day behind it" : ""}
                          </button>
                        </>
                      )}
                      {s.sentence === 0 && !s.arrestPending && me.sentence === 0 && (
                        <button
                          type="button"
                          disabled={duelMutation.isPending || me.gold < 10 || s.gold < 10}
                          onClick={() =>
                            duelMutation.mutate({ op: "propose", toId: p.id, stakeGold: 10 })
                          }
                          className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                        >
                          ⚔ Challenge to a duel — 10 gold stake
                        </button>
                      )}
                      {s.sentence === 0 && !s.arrestPending && me.sentence === 0 && !me.arrestPending && (
                        <button
                          type="button"
                          disabled={raidMutation.isPending}
                          onClick={() => raidMutation.mutate(p.id)}
                          className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                        >
                          🏴 Raid their base
                          {wardUntil >= world.day ? " — warded" : ""}
                        </button>
                      )}
                      {reportedKeys.includes(`player:${p.id}`) ? (
                        <span className="text-xs text-[var(--good)]">
                          reported to the host ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={reportMutation.isPending}
                          onClick={() => reportMutation.mutate({ targetPlayerId: p.id })}
                          aria-label={`Report Warden ${p.name} to the host`}
                          className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                        >
                          Report to host
                        </button>
                      )}
                      {(world.muted ?? []).includes(p.id) && (
                        <span className="text-xs text-[var(--danger)]">
                          muted at the table
                        </span>
                      )}
                      {isHost && seat.hostToken && (
                        <>
                          {(world.muted ?? []).includes(p.id) ? (
                            <button
                              type="button"
                              disabled={hostMutation.isPending}
                              onClick={() => hostMutation.mutate({ op: "unmutePlayer", targetPlayerId: p.id })}
                              className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                            >
                              Host: unmute
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={hostMutation.isPending}
                              onClick={() => hostMutation.mutate({ op: "mutePlayer", targetPlayerId: p.id })}
                              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                            >
                              Host: mute in chat
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={hostMutation.isPending}
                            onClick={() => hostMutation.mutate({ op: "removePlayer", targetPlayerId: p.id })}
                            className="font-display min-h-9 rounded-lg bg-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase disabled:opacity-40"
                          >
                            Host: remove
                          </button>
                          <button
                            type="button"
                            disabled={hostMutation.isPending}
                            onClick={() => hostMutation.mutate({ op: "banPlayer", targetPlayerId: p.id })}
                            className="font-display min-h-9 rounded-lg bg-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase disabled:opacity-40"
                          >
                            Host: ban — seat & name
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        </>
        )}

        {/* Your base — wards (round twelve) */}
        {shelf === "crew" && crewSub === "baseclan" && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Your base and its ward">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Your base — {""}
              {(me.baseWardUntil ?? 0) >= world.day
                ? `warded through day ${(me.baseWardUntil ?? 0) + 1}`
                : "unwarded"}
            </h2>
            <p className="mt-1 text-sm leading-relaxed">
              {(me.baseWardUntil ?? 0) >= world.day
                ? "A ward burns on your door: other Wardens' raids mostly break against it, and the Watch knocks politely. It counts down on the world's shared clock."
                : "Any Warden in this world can try your door from the roster — and you can try theirs. A ward buys dawns of quiet at a working price."}{" "}
              Raid from the roster, once a day; the chronicle names the
              raider, always.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  { tier: "watchword", label: "The Watchword — 3 dawns · 18g" },
                  { tier: "ironward", label: "The Iron Ward — 7 dawns · 38g" },
                  { tier: "bellward", label: "The Bell Ward — 14 dawns · 70g" },
                ] as { tier: "watchword" | "ironward" | "bellward"; label: string }[]
              ).map((t) => (
                <button
                  key={t.tier}
                  type="button"
                  disabled={wardMutation.isPending || inCells}
                  onClick={() => wardMutation.mutate(t.tier)}
                  className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                >
                  🛡 {t.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Round thirty-three: the Undertide — a fallen Warden's
            road back, walked from the shared drowned country. */}
        {mpR33Of(me).inHell && !world.ended && (
          <section className="mt-4 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="The Undertide — the seven stages">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              🌊 The Undertide — you are dead, and the stages stand before you
            </h2>
            <p className="mt-1 text-sm leading-relaxed">
              You fell in a hardcore world, and the dead go down to the drowned
              country — the same streets under black water, a torment that does
              not soften. {mpR33Of(me).hellStage} of the seven stages stand
              passed ({mpR33Of(me).hellAttempts} attempted). Pass all seven and
              you return to true life in this world — as a <strong>Ghost</strong>,
              titled on the roster for the whole crew to see. Your karma walks
              the road with you: the wicked face harder stages here, exactly as
              the solo harbor judges them.
            </p>
            {mpR33Of(me).hellStage < 7 ? (
              <button
                type="button"
                disabled={board33Mutation.isPending}
                onClick={() => board33Mutation.mutate({ op: "stage" })}
                className="font-display mt-2 min-h-11 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
              >
                Attempt stage {mpR33Of(me).hellStage + 1} of seven
              </button>
            ) : (
              <button
                type="button"
                disabled={board33Mutation.isPending}
                onClick={() => board33Mutation.mutate({ op: "returnGhost" })}
                className="font-display mt-2 min-h-11 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
              >
                Return to life — as a Ghost
              </button>
            )}
          </section>
        )}

        {/* Round thirty-two: hunger & hearth on the Warden shelf —
            the Warden's own body and company, in the shared world. */}
        {shelf === "warden" && wardenSub === "main" && !world.ended && (
          <MpHearthSection me={me} world={world} busy={busy} locked={locked} doAct={doAct} />
        )}

        {/* On bail */}
        {me.onBail && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="Out on bail">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Out on bail — {me.bail} gold bond
            </h2>
            <p className="mt-1 text-sm leading-relaxed">
              Posted by {me.bailBy || "your own coin"}.
              {me.bailDebt > 0
                ? ` You owe ${me.bailDebt} gold for the door it opened — repay it from the roster with a gold gift to the Warden who posted it, and the harbor files you under "pays what they owe."`
                : ""}{" "}
              Get taken again and the bond burns. Run, and it burns with your
              name on it — in front of the whole crew.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={skipBailMp}
              className="font-display mt-2 min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
            >
              Skip out on the bond
            </button>
          </section>
        )}

        {/* Round thirty-three: the shared Harbor Board — one board
            for the whole crew, settled by the server. */}
        {shelf === "city" && citySub === "board" && !world.ended && world.board33 && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The shared Harbor Board">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              📌 The Harbor Board — shared by the crew
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Cato's board stands in this world too. A contract taken by one Warden is
              gone for the rest; prices are posted out of real purses into the board's
              escrow; and when the harbor itself starts something, the first Warden
              to answer answers for the crew.
            </p>
            {world.board33.event && (
              <div className="mt-3 rounded-lg border border-[var(--accent)] p-3">
                <p className="text-sm"><strong>{world.board33.event.title}</strong> — brought by {world.board33.event.hostName}</p>
                <p className="mt-1 text-sm leading-relaxed">{world.board33.event.body}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={board33Mutation.isPending} onClick={() => board33Mutation.mutate({ op: "answerEvent", choice: "join" })} className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40">Stand with it</button>
                  <button type="button" disabled={board33Mutation.isPending} onClick={() => board33Mutation.mutate({ op: "answerEvent", choice: "oppose" })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40">Stand against it</button>
                  <button type="button" disabled={board33Mutation.isPending} onClick={() => board33Mutation.mutate({ op: "answerEvent", choice: "ignore" })} className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40">Let it run</button>
                </div>
              </div>
            )}
            <div className="mt-3 space-y-2">
              {world.board33.gigs.map((g) => (
                <div key={g.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                  <p className="text-sm"><strong>{g.title}</strong> — {g.pay} gold · {g.posterName} · success {g.chance}%{g.doneBy ? ` · worked by ${g.doneBy}` : g.takenBy ? ` · held by ${g.takenBy}` : ""}</p>
                  {!g.doneBy && (
                    <div className="mt-1 flex gap-2">
                      {!g.takenBy && (
                        <button type="button" disabled={board33Mutation.isPending} onClick={() => board33Mutation.mutate({ op: "take", gigId: g.id })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40">Take the contract</button>
                      )}
                      {g.takenBy === me.wardenName && (
                        <button type="button" disabled={board33Mutation.isPending} onClick={() => board33Mutation.mutate({ op: "work", gigId: g.id })} className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40">Work it ({g.chance}%)</button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <h3 className="font-display mt-4 text-xs font-bold tracking-widest uppercase">🎯 The bounty book</h3>
            <div className="mt-2 space-y-2">
              {world.board33.bounties.filter((b) => b.status === "open").map((b) => (
                <div key={b.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                  <p className="text-sm"><strong>{b.targetName}</strong> — {b.reward} gold (+{b.aliveBonus} alive) · posted by {b.postedBy}</p>
                  {b.postedBy !== me.wardenName && (
                    <div className="mt-1 flex gap-2">
                      <button type="button" disabled={board33Mutation.isPending} onClick={() => board33Mutation.mutate({ op: "claimBounty", bountyId: b.id, mode: "alive" })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40">Take alive</button>
                      <button type="button" disabled={board33Mutation.isPending} onClick={() => board33Mutation.mutate({ op: "claimBounty", bountyId: b.id, mode: "dead" })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40">Take dead</button>
                    </div>
                  )}
                </div>
              ))}
              {world.board33.bounties.filter((b) => b.status === "open").length === 0 && (
                <p className="text-sm text-[var(--dim)]">No prices stand open. Post the first one below — the escrow comes out of your purse, and the whole crew reads the nail.</p>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-sm">Price on
                <select aria-label="Bounty target" value={bountyTarget33} onChange={(e) => setBountyTarget33(e.target.value)} className="mt-1 block min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm">
                  <option value="">Choose a soul…</option>
                  {CAST.filter((c) => !world.dead.includes(c.id) && c.id !== "cassian" && c.id !== "pip").map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                  {world.rules?.pvp && players.filter((p) => p.id !== seat.playerId && !p.state.removed).map((p) => (
                    <option key={p.id} value={`player:${p.id}`}>Warden {p.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">Reward (10–200)
                <input aria-label="Bounty reward in gold" inputMode="numeric" value={bountyReward33} onChange={(e) => setBountyReward33(e.target.value)} className="mt-1 block min-h-9 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm" />
              </label>
              <button
                type="button"
                disabled={board33Mutation.isPending || !bountyTarget33}
                onClick={() => board33Mutation.mutate({ op: "postBounty", targetId: bountyTarget33, reward: Math.floor(Number(bountyReward33) || 0) })}
                className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
              >
                Post the price
              </button>
            </div>
            {mpR33Of(me).ghost && (
              <p className="mt-3 rounded-lg border border-[var(--danger)] px-3 py-2 text-sm leading-relaxed">
                👻 You walk this world as a Ghost — returned through all seven stages of the
                Undertide, titled on the roster where every Warden can see it.
              </p>
            )}
          </section>
        )}

        {/* War */}
        {shelf === "city" && citySub === "war" && (
        <><section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Crew war">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            ⚔ War & turf
          </h2>
          {Object.keys(world.control).length > 0 && (
            <p className="mt-1 text-sm leading-relaxed">
              Turf held:{" "}
              {Object.entries(world.control)
                .map(([d, who]) => `${d} (${who === "crew" ? world.groupName || "the crew" : who})`)
                .join(" · ")}
            </p>
          )}
          {world.war ? (
            <>
              <p className="mt-1 text-sm leading-relaxed">
                <span className="font-semibold">Open war on {world.war.factionName}</span>{" "}
                for {world.war.turf}, declared by {world.war.declaredBy}. Effort
                laid: {Object.values(world.war.contributions).reduce((a, b) => a + b, 0)}{" "}
                (yours: {world.war.contributions[String(seat.playerId)] ?? 0}). The
                dawn settles it — houses fortify by existing, so a war nobody
                fights is a war already lost.
              </p>
              <button
                type="button"
                disabled={busy || locked}
                onClick={fightWar}
                className="font-display mt-2 min-h-10 rounded-lg border border-[var(--danger)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
              >
                Take the fight to them (−4 Health, +effort)
              </button>
            </>
          ) : isHost && !world.ended ? (
            <>
              <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                No war stands. As host you can declare one: the crew lays
                effort on it through the day, and the dawn settles who holds
                the turf. Wars move faction standing for everyone — declare
                like you mean it.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["ledger", "watch", "guild", "docks", "temple"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    disabled={hostMutation.isPending}
                    onClick={() => hostMutation.mutate({ op: "declareWar", faction: f })}
                    className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                  >
                    ⚔ War on {FACTION_NAMES[f]}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
              No war stands. The host holds the declaration; every Warden
              holds a blade.
            </p>
          )}
        </section>
        </>
        )}

        {/* The shared Gilded Eel — tables and the crew's book */}
        {shelf === "coin" && coinSub === "eel" && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The shared Gilded Eel">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              🎰 The Gilded Eel — the crew's tables & book
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              One hall for the whole crew, at the same printed odds as any solo table — dice pay 2.2 on over/under
              (true chance about 42%, house keeps about 8%), the wheel pays 2 on a color and 11 on the bell pocket,
              cards pay 1.95 with ties to the house. The book below prices the harbor's fighters for everyone at
              once and settles at the shared dawn, in the chronicle. Bets on a Warden's duel live on the duel
              board's own escrow — the book never sells a crewmate's fight twice.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="font-display text-[10px] font-bold tracking-widest text-[var(--dim)] uppercase">Stake</span>
              {[5, 10, 25, 50, 100].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEelStake(n)}
                  className={`font-display min-h-9 rounded-lg px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40 ${eelStake === n ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
                >
                  {n}g
                </button>
              ))}
              <span className="text-xs text-[var(--dim)]">Your purse: {me.gold} gold</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "dice", pick: "over", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">Dice — over seven</button>
              <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "dice", pick: "seven", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">Dice — exactly seven</button>
              <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "dice", pick: "under", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">Dice — under seven</button>
              <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "wheel", pick: "red", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">Wheel — red</button>
              <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "wheel", pick: "black", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">Wheel — black</button>
              <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "wheel", pick: "bell", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">Wheel — the bell</button>
              <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "cards", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">Harbor cards</button>
            </div>
            {world.eel && world.eel.bouts.length > 0 && (
              <div className="mt-4">
                <h3 className="font-display text-[11px] font-bold tracking-widest text-[var(--dim)] uppercase">
                  Today's book — settles at dawn, in the chronicle
                </h3>
                <ul className="mt-2 space-y-2">
                  {world.eel.bouts.map((b, i) => (
                    <li key={i} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                      <p className="text-sm font-semibold">{b.a} vs {b.b}</p>
                      <p className="text-xs text-[var(--dim)]">True chances: {b.a} {Math.round(b.pA * 100)}% · {b.b} {Math.round((1 - b.pA) * 100)}%. The book keeps its 8% inside the prices.</p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "bet", bout: i, side: "a", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">
                          Back {b.a} at {Math.max(1.02, Math.round(((1 / Math.max(0.05, Math.min(0.95, b.pA))) * 0.92) * 100) / 100)}
                        </button>
                        <button type="button" disabled={gambleMutation.isPending || inCells} onClick={() => gambleMutation.mutate({ op: "bet", bout: i, side: "b", stake: eelStake })} className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40">
                          Back {b.b} at {Math.max(1.02, Math.round(((1 / Math.max(0.05, Math.min(0.95, 1 - b.pA))) * 0.92) * 100) / 100)}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                {world.eel.bets.filter((b) => b.status === "open").length > 0 && (
                  <ul className="mt-2 space-y-1 text-sm text-[var(--dim)]">
                    {world.eel.bets.filter((b) => b.status === "open").map((b) => (
                      <li key={b.id}>📖 {b.name}: {b.stake}g on {b.pick} ({b.label}) at {b.odds} — settles day {b.settleDay}.</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        )}

        {/* Trade board */}
        {shelf === "coin" && coinSub === "market" && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The trade board">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              ⚖ The trade board — Wardens & the crew
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Offer gold and goods to a named Warden or the whole crew. Both
              sides confirm; holdings are re-checked at the handshake, so an
              offer is only as real as what's still in the bag.
            </p>
            <ul className="mt-3 space-y-2">
              {world.trades.filter((t) => t.status === "open").length === 0 && (
                <li className="text-sm text-[var(--dim)]">The board is empty. Post the first offer below.</li>
              )}
              {world.trades
                .filter((t) => t.status === "open")
                .map((t) => {
                  const giveText = [
                    t.giveGold > 0 ? `${t.giveGold} gold` : "",
                    t.giveItemId && t.giveQty > 0 ? `${t.giveQty} × ${t.giveItemName || t.giveItemId}` : "",
                  ].filter(Boolean).join(" and ") || "nothing";
                  const wantText = [
                    t.wantGold > 0 ? `${t.wantGold} gold` : "",
                    t.wantItemId && t.wantQty > 0 ? `${t.wantQty} × ${t.wantItemName || t.wantItemId}` : "",
                  ].filter(Boolean).join(" and ") || "nothing";
                  const mine = t.fromId === seat.playerId;
                  const namedMe = t.toId === seat.playerId;
                  const canAccept = !mine && (t.toId === 0 || namedMe);
                  return (
                    <li key={t.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                      <p className="text-sm leading-relaxed">
                        <span className="font-semibold">{t.fromName}</span> offers{" "}
                        {giveText} for {wantText}
                        {t.toId === 0 ? " — open to the crew" : ` — to ${players.find((p) => p.id === t.toId)?.name ?? "a Warden"}`}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {canAccept && (
                          <button
                            type="button"
                            disabled={tradeMutation.isPending || inCells || me.arrestPending}
                            onClick={() => tradeMutation.mutate({ op: "accept", tradeId: t.id })}
                            className="font-display min-h-9 rounded-lg border border-[var(--good)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                          >
                            Accept & swap
                          </button>
                        )}
                        {namedMe && !mine && (
                          <button
                            type="button"
                            disabled={tradeMutation.isPending}
                            onClick={() => tradeMutation.mutate({ op: "decline", tradeId: t.id })}
                            className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                          >
                            Decline
                          </button>
                        )}
                        {mine && (
                          <button
                            type="button"
                            disabled={tradeMutation.isPending}
                            onClick={() => tradeMutation.mutate({ op: "cancel", tradeId: t.id })}
                            className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                          >
                            Take it down
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
            </ul>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-xs text-[var(--dim)]">
                Offer to
                <select
                  aria-label="Trade offer recipient"
                  value={tradeTo}
                  onChange={(e) => setTradeTo(Number(e.target.value))}
                  className="mt-1 min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm text-[var(--text)]"
                >
                  <option value={0}>The whole crew</option>
                  {players
                    .filter((p) => p.id !== seat.playerId && !p.state.removed)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-xs text-[var(--dim)]">
                Gold you give
                <input
                  {...FIELDS.mpTrade.giveGold}
                  aria-label="Gold you give"
                  type="number"
                  value={tradeGiveGold}
                  onChange={(e) => setTradeGiveGold(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                  className="mt-1 min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm text-[var(--text)]"
                />
              </label>
              <label className="text-xs text-[var(--dim)]">
                Item you give
                <select
                  aria-label="Item you give"
                  value={tradeGiveItem}
                  onChange={(e) => setTradeGiveItem(e.target.value)}
                  className="mt-1 min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm text-[var(--text)]"
                >
                  <option value="">— none —</option>
                  {Object.entries(me.inventory).map(([id, qty]) => (
                    <option key={id} value={id}>
                      {itemById(id)?.name ?? id} × {qty}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-[var(--dim)]">
                Gold you want
                <input
                  {...FIELDS.mpTrade.wantGold}
                  aria-label="Gold you want"
                  type="number"
                  value={tradeWantGold}
                  onChange={(e) => setTradeWantGold(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                  className="mt-1 min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm text-[var(--text)]"
                />
              </label>
              <label className="text-xs text-[var(--dim)]">
                Item you want
                <select
                  aria-label="Item you want"
                  value={tradeWantItem}
                  onChange={(e) => setTradeWantItem(e.target.value)}
                  className="mt-1 min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm text-[var(--text)]"
                >
                  <option value="">— none —</option>
                  {ITEMS.filter((i) => !i.exclusive && !i.rewardOnly).map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              disabled={
                tradeMutation.isPending ||
                inCells ||
                me.arrestPending ||
                (tradeGiveGold <= 0 && !tradeGiveItem && tradeWantGold <= 0 && !tradeWantItem)
              }
              onClick={() =>
                tradeMutation.mutate({
                  op: "propose",
                  toId: tradeTo,
                  giveGold: tradeGiveGold,
                  giveItemId: tradeGiveItem,
                  giveItemName: tradeGiveItem ? (itemById(tradeGiveItem)?.name ?? tradeGiveItem) : "",
                  giveQty: tradeGiveItem ? 1 : 0,
                  wantGold: tradeWantGold,
                  wantItemId: tradeWantItem,
                  wantItemName: tradeWantItem ? (itemById(tradeWantItem)?.name ?? tradeWantItem) : "",
                  wantQty: tradeWantItem ? 1 : 0,
                })
              }
              className="font-display mt-3 min-h-10 rounded-lg border border-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
            >
              Post the offer
            </button>

            {/* Duels standing */}
            {world.duels.filter((d) => d.status === "open").length > 0 && (
              <>
                <h3 className="font-display mt-5 text-xs font-bold tracking-widest uppercase">
                  ⚔ Challenges standing
                </h3>
                <ul className="mt-2 space-y-2">
                  {world.duels
                    .filter((d) => d.status === "open")
                    .map((d) => (
                      <li key={d.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                        <p className="text-sm leading-relaxed">
                          <span className="font-semibold">{d.fromName}</span> challenges{" "}
                          <span className="font-semibold">{d.toName}</span> —{" "}
                          {[
                            d.stakeGold > 0 ? `${d.stakeGold} gold` : "",
                            d.stakeItemId ? `the ${d.stakeItemName || d.stakeItemId}` : "",
                          ].filter(Boolean).join(" and ")}{" "}
                          on the cobbles.
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {d.toId === seat.playerId && (
                            <>
                              <button
                                type="button"
                                disabled={duelMutation.isPending || inCells}
                                onClick={() => duelMutation.mutate({ op: "accept", duelId: d.id })}
                                className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                              >
                                Accept — fight it
                              </button>
                              <button
                                type="button"
                                disabled={duelMutation.isPending}
                                onClick={() => duelMutation.mutate({ op: "decline", duelId: d.id })}
                                className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                              >
                                Decline
                              </button>
                            </>
                          )}
                          {d.fromId === seat.playerId && (
                            <button
                              type="button"
                              disabled={duelMutation.isPending}
                              onClick={() => duelMutation.mutate({ op: "cancel", duelId: d.id })}
                              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                            >
                              Withdraw
                            </button>
                          )}
                        </div>
                        {/* Spectator betting (round fourteen) */}
                        {(d.bets ?? []).length > 0 && (
                          <p className="mt-1.5 text-[13px] text-[var(--dim)]">
                            🎲 The book: {(d.bets ?? []).map((b) => `${b.name} ${b.amount}g on ${b.side === "from" ? d.fromName : d.toName}`).join(" · ")}
                          </p>
                        )}
                        {d.fromId !== seat.playerId && d.toId !== seat.playerId &&
                          !(d.bets ?? []).some((b) => b.playerId === seat.playerId) && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <div className="flex overflow-hidden rounded-lg border border-[var(--border)]" role="group" aria-label={`Back a fighter in ${d.fromName} versus ${d.toName}`}>
                              {(["from", "to"] as const).map((side) => (
                                <button
                                  key={side}
                                  type="button"
                                  onClick={() => setBetSide((m) => ({ ...m, [d.id]: side }))}
                                  className={`min-h-9 px-2.5 py-1.5 text-[11px] font-semibold ${(betSide[d.id] ?? "from") === side ? "bg-[var(--accent)] text-[#101216]" : ""}`}
                                >
                                  {side === "from" ? d.fromName : d.toName}
                                </button>
                              ))}
                            </div>
                            <input
                              type="number"
                              {...FIELDS.mpDuelBet.amount}
                              value={betAmt[d.id] ?? 10}
                              onChange={(e) => setBetAmt((m) => ({ ...m, [d.id]: Math.max(1, Math.min(100, Number(e.target.value) || 1)) }))}
                              aria-label="Bet amount in gold"
                              className="min-h-9 w-20 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm"
                            />
                            <button
                              type="button"
                              disabled={betMutation.isPending || me.gold < (betAmt[d.id] ?? 10)}
                              onClick={() => betMutation.mutate({ duelId: d.id, side: betSide[d.id] ?? "from", amount: betAmt[d.id] ?? 10 })}
                              className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                            >
                              Bet gold
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                </ul>
              </>
            )}
          </section>
        )}

        {/* Crew treasury (round fourteen) */}
        {shelf === "coin" && coinSub === "treasury" && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The crew treasury">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              🏦 The crew treasury — {world.treasury ?? 0} gold in the chest
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Any Warden can put gold in. Only the host
              {(world.officers ?? []).length > 0
                ? ` and the named officer${(world.officers ?? []).length === 1 ? "" : "s"} (${(world.officers ?? []).map((id) => players.find((p) => p.id === id)?.name ?? "a Warden").join(", ")})`
                : ""}{" "}
              can draw it out — and every movement is written into the
              chronicle where the whole crew can read it.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="number"
                {...FIELDS.mpTreasury.amount}
                value={treasuryAmt}
                onChange={(e) => setTreasuryAmt(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
                aria-label="Treasury amount in gold"
                className="min-h-10 w-24 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm"
              />
              <button
                type="button"
                disabled={treasuryMutation.isPending || me.gold < treasuryAmt}
                onClick={() => treasuryMutation.mutate({ op: "deposit", amount: treasuryAmt })}
                className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-3 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
              >
                Put gold in
              </button>
              {(isHost || (world.officers ?? []).includes(seat.playerId)) && (
                <button
                  type="button"
                  disabled={treasuryMutation.isPending || (world.treasury ?? 0) < treasuryAmt}
                  onClick={() => treasuryMutation.mutate({ op: "withdraw", amount: treasuryAmt })}
                  className="font-display min-h-10 rounded-lg border border-[var(--accent)] px-3 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
                >
                  Draw gold out
                </button>
              )}
            </div>
            {isHost && (
              <div className="mt-3 border-t border-[var(--border)] pt-2">
                <p className="text-[13px] text-[var(--dim)]">Officers — trusted hands on the chest:</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {activePlayers.filter((p) => p.id !== seat.playerId).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={treasuryMutation.isPending}
                      onClick={() => treasuryMutation.mutate({ op: "officer", targetId: p.id })}
                      className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                    >
                      {(world.officers ?? []).includes(p.id) ? `Stand down ${p.name}` : `Name ${p.name} officer`}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {(world.treasuryLog ?? []).length > 0 && (
              <ul className="mt-3 space-y-1 border-t border-[var(--border)] pt-2">
                {[...(world.treasuryLog ?? [])].reverse().slice(0, 6).map((l, i) => (
                  <li key={i} className="text-[13px] text-[var(--dim)]">
                    Day {l.day} — {l.name} {l.text}.
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Player shops (round fourteen) */}
        {shelf === "coin" && coinSub === "market" && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Player-run shops">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              🏪 The Wardens' market — player-run stalls
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Your goods, your price, their gold — coin moves hand to
              hand and nothing is minted. Take your stall down any time
              and the unsold goods come home with you.
            </p>
            {(world.shops ?? []).length === 0 ? (
              <p className="mt-2 text-sm text-[var(--dim)]">No stalls up yet. The first Warden to price something owns the market's morning.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {(world.shops ?? []).map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                    <p className="text-sm">
                      <strong>{s.itemName}</strong> × {s.qty} — {s.price} gold each{" "}
                      <span className="text-[var(--dim)]">· {s.ownerName}'s stall</span>
                    </p>
                    {s.ownerId === seat.playerId ? (
                      <button
                        type="button"
                        disabled={shopMutation.isPending}
                        onClick={() => shopMutation.mutate({ op: "delist", shopId: s.id })}
                        className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                      >
                        Take down
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={shopMutation.isPending || me.gold < s.price}
                        onClick={() => shopMutation.mutate({ op: "buy", shopId: s.id })}
                        className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                      >
                        Buy one
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {Object.keys(me.inventory).length > 0 && (
              <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-3">
                <label className="text-xs text-[var(--dim)]">
                  Goods
                  <select
                    aria-label="Goods to sell"
                    value={shopItem}
                    onChange={(e) => setShopItem(e.target.value)}
                    className="mt-1 min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm text-[var(--text)]"
                  >
                    <option value="">— choose —</option>
                    {Object.entries(me.inventory).map(([id, qty]) => (
                      <option key={id} value={id}>
                        {itemById(id)?.name ?? id} × {qty}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-[var(--dim)]">
                  Price each
                  <input
                    type="number"
                    {...FIELDS.mpShop.price}
                    value={shopPrice}
                    onChange={(e) => setShopPrice(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
                    aria-label="Price per item in gold"
                    className="mt-1 min-h-9 w-20 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm"
                  />
                </label>
                <label className="text-xs text-[var(--dim)]">
                  How many
                  <input
                    type="number"
                    {...FIELDS.mpShop.qty}
                    value={shopQty}
                    onChange={(e) => setShopQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                    aria-label="How many to list"
                    className="mt-1 min-h-9 w-16 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={shopMutation.isPending || !shopItem}
                  onClick={() =>
                    shopMutation.mutate({
                      op: "list",
                      itemId: shopItem,
                      itemName: itemById(shopItem)?.name ?? shopItem,
                      price: shopPrice,
                      qty: shopQty,
                    })
                  }
                  className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-2 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                >
                  Open my stall
                </button>
              </div>
            )}
          </section>
        )}

        {/* Chat */}
        {shelf === "talk" && talkSub === "chat" && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="World chat">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold tracking-widest uppercase">
                💬 Chat — the base's common table
              </h2>
              {isHost && seat.hostToken && world.chat.length > 0 && (
                <button
                  type="button"
                  disabled={hostMutation.isPending}
                  onClick={() => hostMutation.mutate({ op: "clearChat" })}
                  className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                >
                  Host: clear chat
                </button>
              )}
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Stored with the world, not live — Wardens read the backlog when
              they come in, and new words land when the world refreshes. The
              last 120 messages are kept; older ones fall off the table.
              This table's tongue is{" "}
              <strong className="text-[var(--text)]">{world.strictness ?? "standard"}</strong>
              {world.strictness === "relaxed"
                ? " — only slurs are screened."
                : world.strictness === "strict"
                  ? " — the filter screens hard, and marks what it touches."
                  : " — profanity and slurs are screened, and marked."}{" "}
              Nothing is ever swallowed silently: a screened word posts
              as ••• and the sender is told. Something over the line?
              Report it — the word goes to the host alone.
            </p>
            {(world.muted ?? []).includes(seat.playerId) && (
              <p className="mt-2 rounded-lg border border-[var(--danger)] px-3 py-2 text-[13px] leading-relaxed" role="status">
                The host has muted you at this table. You can still
                play — your deeds speak — but your chat stays quiet
                until the host lifts it.
              </p>
            )}
            <div className="mt-2 flex gap-2" role="tablist" aria-label="Chat channel">
              {(["world", "crew"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  role="tab"
                  aria-selected={chatChannel === ch}
                  onClick={() => setChatChannel(ch)}
                  className={`font-display min-h-9 rounded-lg border px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase ${
                    chatChannel === ch
                      ? "border-[var(--accent)] text-[var(--accent)]"
                      : "border-[var(--border)]"
                  }`}
                >
                  {ch === "world" ? "World" : "Crew only"}
                </button>
              ))}
            </div>
            <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
              {world.chat.filter((m) => m.channel === chatChannel).length === 0 && (
                <li className="text-sm text-[var(--dim)]">
                  Nothing on this channel yet. First words set a tone — choose them like a Warden.
                </li>
              )}
              {world.chat
                .filter((m) => m.channel === chatChannel)
                .slice(-40)
                .map((m) => (
                  <li key={m.id} className="text-sm leading-relaxed">
                    <span className="font-semibold">{m.name}</span>{" "}
                    <span className="text-xs text-[var(--dim)]">· day {m.day}</span>
                    {m.filtered && (
                      <span className="ml-1 text-xs text-[var(--dim)] italic">
                        · filter touched this
                      </span>
                    )}
                    {m.playerId !== seat.playerId &&
                      (reportedKeys.includes(`msg:${m.id}`) ? (
                        <span className="ml-2 text-xs text-[var(--good)]">
                          reported to the host ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={reportMutation.isPending}
                          onClick={() =>
                            reportMutation.mutate({ targetPlayerId: m.playerId, messageId: m.id })
                          }
                          aria-label={`Report ${m.name}'s message to the host`}
                          className="ml-2 min-h-6 rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                        >
                          Report
                        </button>
                      ))}
                    <br />
                    {m.text}
                  </li>
                ))}
            </ul>
            {chatNotice && (
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--accent)]" role="status">
                {chatNotice}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <input
                {...FIELDS.mpChat.text}
                aria-label="Chat message"
                value={chatText}
                disabled={(world.muted ?? []).includes(seat.playerId)}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={
                  (world.muted ?? []).includes(seat.playerId)
                    ? "You are muted at this table"
                    : chatChannel === "world"
                      ? "Speak to the whole world…"
                      : "Speak to the crew…"
                }
                className="min-h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm disabled:opacity-50"
              />
              <button
                type="button"
                disabled={chatMutation.isPending || !chatText.trim() || (world.muted ?? []).includes(seat.playerId)}
                onClick={() => {
                  chatMutation.mutate({ channel: chatChannel, text: chatText.trim() });
                  setChatText("");
                }}
                className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
              >
                Post
              </button>
            </div>
          </section>
        )}

        {/* My clan */}
        {shelf === "crew" && crewSub === "baseclan" && !world.ended && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="My clan">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              ⚑ My clan — the harbor's own, sworn to me
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Beyond the table: named souls of Vesskar who carry your name.
              Regard opens the oath (35+), or regard 15+ and a 20 gold
              signing gift. Clan is depth — for war, for bail, for the
              chronicle's arithmetic of who stands with you.
              {me.clan.length > 0
                ? ` Sworn: ${me.clan.map((id) => (id === "cassian" ? "the quiet man" : (CAST.find((c) => c.id === id)?.name ?? id))).join(", ")}.`
                : ""}
            </p>
            <ul className="mt-2 space-y-1.5">
              {CAST.filter(
                (c) =>
                  !me.clan.includes(c.id) &&
                  !world.dead.includes(c.id) &&
                  c.id !== "vex" &&
                  c.id !== "cassian" &&
                  (me.relationships[c.id] ?? 0) >= 15,
              ).map((c) => {
                const rel = me.relationships[c.id] ?? 0;
                const price = rel >= 35 ? 0 : 20;
                return (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <p className="text-sm">
                      <span className="font-semibold">{c.name}</span>{" "}
                      <span className="text-[var(--dim)]">
                        · regard {rel > 0 ? `+${rel}` : rel}
                        {price > 0 ? " · oath needs the signing gift" : " · ready to swear"}
                      </span>
                      <span className="block text-[12px]">
                        💭 {rel >= 55 ? "Devoted to you" : rel >= 35 ? "Warm and ready" : "Warming to you"} —{" "}
                        {(() => {
                          const latest = [...world.chronicle]
                            .reverse()
                            .find((e) => e.text.includes(c.name.split(" ")[0]!));
                          return latest
                            ? `the chronicle's latest word names them: ${latest.text.length > 120 ? `${latest.text.slice(0, 120)}…` : latest.text}`
                            : "your own dealings are the whole story so far";
                        })()}
                        {" "}· Your relationship with them: {rel >= 55 ? "The Devoted" : rel >= 35 ? "The Friend" : "The Warming"} · {(((rel + 100) / 200) * 100).toFixed(1)}%
                      </span>
                    </p>
                    <button
                      type="button"
                      disabled={busy || inCells || me.arrestPending || (price > 0 && me.gold < price)}
                      onClick={() => recruitNpcMp(c.id)}
                      className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      {price > 0 ? `Swear in — ${price} gold` : "Swear in"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* My Warden */}
        {shelf === "warden" && wardenSub === "main" && (
        <><section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="My Warden">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            My Warden — {displayClass({ playerClass: me.classId, customBuild: me.customBuild })?.name ?? "no path chosen"}
            {me.skillPoints > 0 ? ` · ${me.skillPoints} skill point${me.skillPoints === 1 ? "" : "s"}` : ""}
          </h2>
          <p className="mt-1 text-[13px] text-[var(--dim)]">
            Level <strong className="text-[var(--text)]">{levelFromXp(me.xp30 ?? 0)}</strong>
            {" "}· {(me.xp30 ?? 0) - xpForLevel(levelFromXp(me.xp30 ?? 0))} / {xpStep(levelFromXp(me.xp30 ?? 0))} XP —{" "}
            {xpStep(levelFromXp(me.xp30 ?? 0)) - ((me.xp30 ?? 0) - xpForLevel(levelFromXp(me.xp30 ?? 0)))} XP to level {levelFromXp(me.xp30 ?? 0) + 1}.
            Deeds here pay XP on the same curve as a solo life; level-ups pay skill points — two when the deed that crossed was hard.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            {[
              { label: "Reputation", value: me.reputation, min: 0, max: 100, note: reputationLabel(me.reputation) },
              { label: "Karma", value: me.karma, min: -100, max: 100, note: karmaLabel(me.karma) },
              { label: "Power", value: me.power, min: 0, max: 100, note: "Your grip here" },
              { label: "Wealth", value: me.wealth, min: 0, max: 100, note: "Your coffers" },
              { label: "Health", value: me.health, min: 0, max: 100, note: "Your body" },
              { label: "Wanted", value: me.heat, min: 0, max: 100, note: `${wantedTier(me.heat).name} — the book is yours alone in a shared world`, danger: me.heat >= 50 },
            ].map((it) => (
              <div key={it.label}>
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">{it.label}</span>
                  <span className="text-sm font-semibold">{Math.round(it.value)}</span>
                </div>
                <Meter value={it.value} min={it.min} max={it.max} danger={it.danger} />
                <p className="mt-0.5 text-xs text-[var(--dim)]">{it.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm">
            <strong>{me.gold} gold</strong> in hand · {me.decisions} moves made ·{" "}
            lifetime coin: {me.goldStats?.earned ?? 0} earned · {me.goldStats?.spent ?? 0} spent ·{" "}
            {Object.keys(me.inventory).length === 0
              ? "pack empty"
              : Object.entries(me.inventory).map(([id, q]) => `${itemById(id)?.name ?? id} × ${q}`).join(" · ")}
          </p>
          {me.heat > 0 && !inCells && !me.arrestPending && (
            <button
              type="button"
              disabled={busy || me.gold < Math.max(10, Math.ceil(me.heat / 2))}
              onClick={() => {
                const cost = Math.max(10, Math.ceil(me.heat / 2));
                doAct({
                  me: { ...me, gold: me.gold - cost, heat: clamp(me.heat - 25, 0, 100), karma: clamp(me.karma - 2, -100, 100) },
                  countAction: false,
                  // Parity with the solo bribe: the Watch itself
                  // cools on a Warden who pays its clerks — the
                  // house keeps the receipt even when the book
                  // loses the page.
                  factionDeltas: { watch: -2 },
                  chronicle: [{ kind: "deed", text: `Warden ${me.wardenName} paid ${cost} gold into the right palms, and a few pages of the Watch's book on them were misfiled by morning.` }],
                  outcome: "No money changes hands where anyone can see it. By morning, your page in the book is thinner — and the chronicle, which sees everything, has noted the method.",
                  reactions: mpReactions({
                    relDeltas: [],
                    factionDeltas: { watch: -2 },
                    deed: "Bribing the Watch's book thin",
                  }),
                });
              }}
              className="font-display mt-3 min-h-10 w-full rounded-lg border border-[var(--danger)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
            >
              Bribe the book thin — {Math.max(10, Math.ceil(me.heat / 2))} gold · −25 wanted
            </button>
          )}
          {(() => {
            const myCls = displayClass({ playerClass: me.classId, customBuild: me.customBuild });
            if (!myCls) return null;
            return (
              <div className="mt-4 border-t border-[var(--border)] pt-3">
                <p className={labelCls}>Skill tree — {myCls.name}</p>
                <div className="mt-2 space-y-3">
                  {[...new Set(myCls.skills.map((s) => s.branch))].map((branch) => (
                    <div key={branch}>
                      <p className="font-display text-xs font-semibold tracking-widest uppercase">{branch}</p>
                      <ul className="mt-1 space-y-1.5">
                        {myCls.skills
                          .filter((s) => s.branch === branch)
                          .map((skill) => {
                            const unlocked = me.skills.includes(skill.id);
                            const inBranch = myCls.skills.filter(
                              (x) => x.branch === branch && me.skills.includes(x.id),
                            ).length;
                            const can = !unlocked && me.skillPoints > 0 && inBranch >= skill.tier - 1;
                            return (
                              <li key={skill.id} className="flex items-start justify-between gap-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                                <div>
                                  <p className="text-sm font-semibold">
                                    {skill.name}{" "}
                                    <span className="text-xs font-normal text-[var(--dim)]">· Tier {skill.tier}</span>
                                  </p>
                                  <p className="text-xs leading-relaxed text-[var(--dim)]">{skill.desc}</p>
                                </div>
                                {unlocked ? (
                                  <span className="font-display shrink-0 text-[10px] font-bold tracking-widest text-[var(--good)] uppercase">Learned</span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!can || busy}
                                    onClick={() =>
                                      doAct({
                                        me: { ...me, skillPoints: me.skillPoints - 1, skills: [...me.skills, skill.id] },
                                        countAction: false,
                                      })
                                    }
                                    className="font-display min-h-9 shrink-0 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                                  >
                                    Learn · 1 pt
                                  </button>
                                )}
                              </li>
                            );
                          })}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
          {(() => {
            const combat = combatProfileForSkills(me.skills, me.power);
            const trained =
              combat.tiers.brawl > 0 || combat.tiers.shot > 0 || combat.tiers.tough > 0;
            if (!trained) return null;
            return (
              <div className="mt-4 border-t border-[var(--border)] pt-3">
                <p className={labelCls}>In a fight</p>
                <p className="mt-1 text-sm leading-relaxed">
                  Close work, your Power counts as <strong>{combat.melee}</strong>
                  {combat.tiers.shot > 0 && (
                    <> · settled by shot, as <strong>{combat.shot}</strong></>
                  )}
                  {combat.guard > 0 && (
                    <> · violence costs you <strong>{Math.round(combat.guard * 100)}% less</strong> Health</>
                  )}
                  .
                  {combat.disarm && " Blades leave hands around you."}
                  {combat.firstStrike && " You shoot first in a duel (+6)."}
                  {combat.intimidate && " Duelists across the circle lose their nerve (−4)."}
                </p>
              </div>
            );
          })()}
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <p className={labelCls}>Kasper's stalls — the shared base keeps market hours for the crew</p>
            <ul className="mt-2 space-y-2">
              {ITEMS.filter((item) => !item.exclusive && !item.rewardOnly).map((item) => {
                const owned = me.inventory[item.id] ?? 0;
                const price = world.factions.guild >= 70 ? Math.max(1, Math.round(item.price * 0.95)) : item.price;
                return (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                    <p className="text-sm">
                      <strong>{item.name}</strong>{" "}
                      <span className="text-xs text-[var(--dim)]">
                        · {item.kind}{owned > 0 ? ` · you carry ${owned}` : ""} · {price} gold
                      </span>
                    </p>
                    <span className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busy || locked || me.gold < price || (item.gear === true && owned > 0)}
                        onClick={() =>
                          doAct({
                            me: recordMpGoldFlow(
                              { ...me, gold: me.gold - price, inventory: { ...me.inventory, [item.id]: owned + 1 } },
                              -price,
                            ),
                            countAction: false,
                          })
                        }
                        className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                      >
                        {item.gear && owned > 0 ? "Owned" : "Buy"}
                      </button>
                      {owned > 0 && (
                        <button
                          type="button"
                          disabled={busy || locked}
                          onClick={() => {
                            const inv = { ...me.inventory };
                            if (owned - 1 <= 0) delete inv[item.id];
                            else inv[item.id] = owned - 1;
                            const sellPrice = Math.max(1, Math.round(item.price * 0.6));
                            doAct({
                              me: recordMpGoldFlow(
                                { ...me, gold: me.gold + sellPrice, inventory: inv },
                                sellPrice,
                              ),
                              countAction: false,
                            });
                          }}
                          className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                        >
                          Sell · {Math.max(1, Math.round(item.price * 0.6))}
                        </button>
                      )}
                      {owned > 0 && item.use?.health && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const inv = { ...me.inventory };
                            if (owned - 1 <= 0) delete inv[item.id];
                            else inv[item.id] = owned - 1;
                            doAct({
                              me: {
                                ...me,
                                health: clamp(me.health + (item.use?.health ?? 0), 0, 100),
                                karma: clamp(me.karma + (item.use?.karma ?? 0), -100, 100),
                                inventory: inv,
                              },
                              countAction: false,
                              outcome: `You use the ${item.name.toLowerCase()}. The harbor's remedies are honest even when its people aren't.`,
                            });
                          }}
                          className="font-display min-h-9 rounded-lg bg-[var(--good)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase disabled:opacity-40"
                        >
                          {item.useText ?? "Use"}
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          {me.record.length > 0 && (
            <div className="mt-4 border-t border-[var(--border)] pt-3">
              <p className={labelCls}>Your criminal record — it follows you</p>
              <ul className="mt-1.5 space-y-1">
                {me.record.map((r, i) => (
                  <li key={i} className="text-[13px] leading-relaxed text-[var(--dim)]">
                    Day {r.day} — {r.text}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <p className={labelCls}>What the {CAST.length} think of you</p>
            <ul className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
              {CAST.map((c) => {
                const v = me.relationships[c.id] ?? 0;
                const dead = world.dead.includes(c.id);
                return (
                  <li key={c.id} className="flex items-baseline justify-between gap-2 text-[13px]">
                    <span className={dead ? "text-[var(--dim)] line-through" : ""}>
                      {c.id === "cassian" ? "the quiet man" : c.name}
                      {dead ? " †" : ""}
                    </span>
                    <span className="text-[var(--dim)]">
                      {dead ? "dead — for everyone" : `${relationshipLabel(v)} (${v > 0 ? `+${v}` : v})`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        </>
        )}

        {/* Honors — this world's achievements & rewards (round nine) */}
        {shelf === "warden" && wardenSub === "honors" && (
        <><section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Honors in this world">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            Honors — what this world owes you
            {mpUnclaimed.length > 0 ? ` · 🏆 ${mpUnclaimed.length} waiting` : ""}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            Deeds done in company are honored in company. Personal honors
            pay your own purse; crew honors — earned by the world itself —
            pay every Warden who stood in it, each claiming their own
            share once. Claims are written into the chronicle.
          </p>
          <ul className="mt-2">
            {MP_ACHIEVEMENTS.map((def) => {
              const earned = mpEarned.has(def.id);
              const claimed = (me.claimedFeats ?? []).includes(def.id);
              return (
                <li
                  key={def.id}
                  className="flex items-start justify-between gap-3 border-b border-[var(--border)] py-2.5 last:border-b-0"
                >
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${earned ? "" : "text-[var(--dim)]"}`}>
                      {def.name}
                      {def.crew ? (
                        <span className="font-display ml-2 text-[9px] tracking-widest text-[var(--accent)] uppercase">
                          Crew honor
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--dim)]">{def.desc}</p>
                    <p className="mt-0.5 text-xs">
                      <span className="font-display text-[9px] tracking-widest text-[var(--dim)] uppercase">
                        Reward:{" "}
                      </span>
                      <span style={{ color: earned ? "var(--accent-strong)" : "var(--dim)" }}>
                        {rewardsText(def.rewards)}
                      </span>
                    </p>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    {claimed ? (
                      <span className="font-display text-[10px] font-semibold tracking-widest text-[var(--good)] uppercase">
                        Claimed ✓
                      </span>
                    ) : earned ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => claimMpHonor(def)}
                        className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                        aria-label={`Claim the reward for ${def.name}`}
                      >
                        Claim
                      </button>
                    ) : (
                      <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
                        Unearned
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        </>
        )}

        {/* The shared city */}
        {shelf === "city" && citySub === "standings" && (
        <><section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The shared city">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            The shared city — one standing for the whole crew
          </h2>
          <div className="mt-3 space-y-2.5">
            {(Object.keys(FACTION_NAMES) as FactionId[]).map((f) => (
              <div key={f}>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold">{FACTION_NAMES[f]}</span>
                  <span className="text-sm">{world.factions[f]}</span>
                </div>
                <Meter value={world.factions[f]} min={0} max={100} />
              </div>
            ))}
          </div>
          {world.deaths.length > 0 && (
            <p className="mt-3 border-t border-[var(--border)] pt-2 text-[13px] leading-relaxed text-[var(--dim)]">
              <strong className="text-[var(--text)]">The dead — gone for every Warden:</strong>{" "}
              {world.deaths.map((d) => `${CAST.find((c) => c.id === d.npc)?.name ?? d.npc} (day ${d.day}, by ${d.by})`).join(" · ")}
            </p>
          )}
          {(world.wardenDeaths ?? []).length > 0 && (
            <div className="mt-3 border-t border-[var(--border)] pt-2">
              <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                <strong className="text-[var(--text)]">Wardens on the roll — their seats did not stay empty:</strong>
              </p>
              {(world.wardenDeaths ?? []).slice(0, wardenDeathsShown).map((d) => (
                <p key={`${d.name}-${d.day}`} className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                  <strong className="text-[var(--text)]">{d.name}</strong> — died day {d.day}. {d.cause} The seat is held now by <strong className="text-[var(--text)]">{d.child}</strong>, the dead Warden's child — known to every Warden here as exactly that, and judged on their own deeds.
                </p>
              ))}
              {(world.wardenDeaths ?? []).length > wardenDeathsShown && (
                <button
                  type="button"
                  onClick={() => setWardenDeathsShown((n) => n + 12)}
                  className="font-display mt-2 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                >
                  Show more of the roll
                </button>
              )}
            </div>
          )}
          <div className="mt-3 border-t border-[var(--border)] pt-2">
            <p className="text-[13px] font-semibold">🗺 The shared map — whose ground is whose</p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Five districts, one shared city. Wardens act across the whole
              harbor from wherever they stand — there is no walking here, so
              the map's news is control, prices, and danger. (In solo play
              the map is also how you travel.)
            </p>
            <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
              {DISTRICTS.map((d) => {
                const holder = world.control[d.id];
                return (
                  <li key={d.id} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5 text-[13px]">
                    <strong>{d.name}</strong>{" "}
                    <span className="text-[var(--dim)]">
                      — {holder === "crew"
                        ? `held by ${world.groupName || "the crew"}`
                        : holder
                          ? `held by ${FACTION_NAMES[holder as FactionId] ?? holder}`
                          : "unclaimed ground"}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--dim)]">
                      Prices: {d.priceNote} Danger: {d.dangerNote}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        </>
        )}

        {/* Notes at the base */}
        {shelf === "talk" && talkSub === "notes" && (
        <><section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Notes at the shared base">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            Notes at the shared base
          </h2>
          {world.notes.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
              The board by the base door is blank. Leave word for your
              crew — plans, warnings, debts, jokes — and it waits for
              whoever comes in next.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {[...world.notes].reverse().slice(0, 20).map((n) => (
                <li key={n.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">
                  {n.text}{" "}
                  <span className="text-xs text-[var(--dim)]">— {n.author}, day {n.day}</span>
                </li>
              ))}
            </ul>
          )}
          {!world.ended && !data.closed && (
            <div className="mt-3 flex gap-2">
              <input
                aria-label="Leave a note for the crew"
                value={noteText}
                maxLength={400}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Leave a note on the board…"
                className={inputCls}
              />
              <button
                type="button"
                disabled={busy || !noteText.trim()}
                onClick={() => {
                  doAct({ me: { ...me }, countAction: false, noteAdd: { text: noteText.trim() } });
                  setNoteText("");
                }}
                className="font-display min-h-11 shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-50"
              >
                Pin it
              </button>
            </div>
          )}
        </section>
        </>
        )}

        {/* Chronicle */}
        {shelf === "records" && recordsSub === "chronicle" && (
        <><section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The shared chronicle">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            The shared chronicle — every deed, signed
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Filter the chronicle">
            {[
              { id: "all", label: "Everything" },
              { id: "deeds", label: "Deeds & news" },
              { id: "death", label: "Deaths" },
              { id: "duel", label: "Duels & the book" },
              { id: "vote", label: "Votes" },
              { id: "money", label: "Money & market" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setChronFilter(f.id)}
                className={`font-display min-h-8 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase ${chronFilter === f.id ? "border-[var(--accent)] bg-[var(--accent)] text-[#101216]" : "border-[var(--border)]"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label htmlFor="mp-chron-actor" className="text-xs font-semibold tracking-widest text-[var(--dim)] uppercase">
              Read one Warden's story
            </label>
            <select
              id="mp-chron-actor"
              value={chronActor}
              onChange={(e) => setChronActor(e.target.value)}
              className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm"
            >
              <option value="everyone">Everyone's deeds</option>
              {[...new Set(world.chronicle.map((c) => c.actor))].map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            {chronActor !== "everyone" && (
              <span className="text-xs text-[var(--dim)]">
                Only the entries signed by {chronActor} — their run of
                this world, readable like a book.
              </span>
            )}
          </div>
          {world.chronicle.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--dim)]">Nothing yet. The harbor is watching the first move.</p>
          ) : (
            <ol className="mt-3 space-y-2.5">
              {[...world.chronicle]
                .reverse()
                .filter((c) => chronActor === "everyone" || c.actor === chronActor)
                .filter((c) => {
                  if (chronFilter === "all") return true;
                  if (chronFilter === "deeds") return !["death", "duel", "vote", "vote_result", "treasury", "shop", "trade"].includes(c.kind);
                  if (chronFilter === "death") return c.kind === "death";
                  if (chronFilter === "duel") return c.kind === "duel" || c.kind === "raid";
                  if (chronFilter === "vote") return c.kind === "vote" || c.kind === "vote_result";
                  return ["treasury", "shop", "trade", "group", "war"].includes(c.kind);
                })
                .slice(0, chronShown)
                .map((c, i) => (
                  <li key={i} className="text-sm leading-relaxed">
                    <span className="font-display mr-2 text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
                      Day {c.day} · {KIND_TAGS[c.kind] ?? "Deed"}
                    </span>
                    {c.text}
                  </li>
                ))}
            </ol>
          )}
          {world.chronicle.length > chronShown && (
            <button type="button" onClick={() => setChronShown((n) => n + 20)} className="font-display mt-3 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase">
              Show more of the chronicle
            </button>
          )}
        </section>
        </>
        )}

        {/* Law & the court */}
        {shelf === "warden" && wardenSub === "law" && (
        <><section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The law of Vesskar">

          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            The law of Vesskar — and its judges
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            Wanted heat is personal: your book holds your deeds, and only
            yours. At heat 70 and above, the Watch may take you at any
            hour — trial first, then fines or the Salt Cells, where every
            shared dawn shortens the sentence while the world moves on
            without you.
          </p>
          <ul className="mt-3 space-y-2">
            {LAWS.map((law) => (
              <li key={law.id} className="text-sm leading-relaxed">
                <strong>{law.name}.</strong> {law.text}{" "}
                <span className="text-[var(--dim)]">{law.penalty}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
            {JUDGES.map((j) => (
              <p key={j.id} className="text-sm leading-relaxed">
                <strong>{j.name}</strong>{" "}
                <span className="text-[var(--accent)] italic">{j.title}</span> —{" "}
                {j.personality}
              </p>
            ))}
          </div>
        </section>
        </>
        )}

        {/* Tell the dev (round twenty-six) */}
        {shelf === "records" && recordsSub === "report" && !data.closed && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Report a bug or tell the dev">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              ✉️ Report a bug / tell the dev
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Something broken, unfair, or worth saying about this
              world? It lands in the host's panel, signed with your
              Warden's name and the day — the host carries it to the
              dev.
            </p>
            <div className="mt-2 space-y-2">
              <input
                {...FIELDS.mpFeedback.where}
                aria-label="Where were you?"
                value={fbWhere}
                onChange={(e) => setFbWhere(e.target.value)}
                placeholder="Where were you? (screen, panel, or moment)"
                className="min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
              <textarea
                {...FIELDS.mpFeedback.text}
                aria-label="What happened?"
                value={fbText}
                onChange={(e) => setFbText(e.target.value)}
                rows={3}
                placeholder="What you tapped, what you expected, what the world did instead…"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm leading-relaxed"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={feedbackMutation.isPending || !fbText.trim()}
                  onClick={() => feedbackMutation.mutate({ where: fbWhere.trim(), text: fbText.trim() })}
                  className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                >
                  Send it to the host
                </button>
                {fbSent && (
                  <span className="text-xs text-[var(--good)]" role="status">
                    Sent — it's in the host's panel now.
                  </span>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Host keys */}
        {shelf === "records" && recordsSub === "host" && isHost && seat.hostToken && !data.closed && (
          <section className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="Host controls">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              The host's keys — every use is written into the chronicle
            </h2>
            <div className="mt-3 space-y-4">
              <div>
                <p className={labelCls}>The crew's name — it carries the group's record</p>
                <div className="mt-1.5 flex gap-2">
                  <input
                    aria-label="Crew name"
                    {...FIELDS.resolveMpFreeform.groupName}
                    value={groupNameDraft ?? world.groupName}
                    onChange={(e) => setGroupNameDraft(e.target.value.slice(0, chronShown))}
                    placeholder="e.g. The Bell Street Irregulars"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    disabled={hostMutation.isPending}
                    onClick={() => hostMutation.mutate({ op: "renameGroup", text: (groupNameDraft ?? world.groupName).trim() })}
                    className="font-display min-h-11 shrink-0 rounded-lg border border-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-50"
                  >
                    Set the name
                  </button>
                </div>
              </div>
              <div>
                <p className={labelCls}>The day's pace — moves per Warden before dawn</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {[3, 4, 6, 8, 10, 12].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={world.paceQuota === n}
                      disabled={hostMutation.isPending}
                      onClick={() => hostMutation.mutate({ op: "setPace", paceQuota: n })}
                      className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase disabled:opacity-50 ${
                        world.paceQuota === n ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"
                      }`}
                    >
                      {n} moves
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={hostMutation.isPending || !!world.ended}
                  onClick={() => hostMutation.mutate({ op: "forceDawn" })}
                  className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase disabled:opacity-50"
                >
                  Call the dawn now
                </button>
                <button
                  type="button"
                  disabled={hostMutation.isPending}
                  onClick={() => hostMutation.mutate({ op: "resetCode" })}
                  className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase disabled:opacity-50"
                >
                  Reset join code
                </button>
                <button
                  type="button"
                  disabled={hostMutation.isPending || world.day < 8 || !!world.ended}
                  onClick={() => hostMutation.mutate({ op: "reckoning" })}
                  className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase disabled:opacity-50"
                >
                  {world.day < 8 ? `Reckoning from day 8 (now ${world.day})` : "Call the reckoning"}
                </button>
                {confirmClose ? (
                  <button
                    type="button"
                    disabled={hostMutation.isPending}
                    onClick={() => hostMutation.mutate({ op: "close" })}
                    className="font-display min-h-10 rounded-lg bg-[var(--danger)] px-4 py-2 text-[11px] font-bold tracking-widest text-white uppercase disabled:opacity-50"
                  >
                    Confirm — close & archive this world
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClose(true)}
                    className="font-display min-h-10 rounded-lg border border-[var(--danger)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase"
                  >
                    Close the world
                  </button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-[var(--dim)]">
                Removing a Warden lives on their roster card above. A
                closed or reckoned world keeps its chronicle readable
                forever — it just takes no new deeds.
              </p>
              {/* World health (round fourteen) */}
              <div className="border-t border-[var(--border)] pt-3">
                <p className={labelCls}>The world's health — the host's ledger</p>
                <ul className="mt-1.5 space-y-1 text-[13px] leading-relaxed text-[var(--dim)]">
                  <li>Day {world.day} · {activePlayers.length} of 8 seats filled · {world.chronicle.length} chronicle entries · {world.deaths.length} of the harbor's cast dead</li>
                  <li>Crew chest: {world.treasury ?? 0} gold · {(world.shops ?? []).length} stalls up · {world.duels.filter((d) => d.status === "open").length} challenges standing</li>
                  <li>Last at the table: {players.map((p) => `${p.name} (${presenceLabel(p.lastSeen)})`).join(" · ")}</li>
                  <li>The world's written record runs about {Math.round(JSON.stringify(world).length / 1024)} KB — trimmed by the harbor's own hand as it grows, so old worlds stay quick.</li>
                </ul>
              </div>
              {/* The host's inbox (round twenty-six): reports and
                  dev feedback. Only the host's payload carries these
                  — the server strips them for everyone else. */}
              <div className="border-t border-[var(--border)] pt-3">
                <p className={labelCls}>
                  The host's inbox — reports & feedback ({(world.reports ?? []).length} reports · {(world.feedback ?? []).length} notes)
                </p>
                {(world.reports ?? []).length === 0 && (world.feedback ?? []).length === 0 ? (
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
                    Nothing here. When a Warden reports a message or a
                    player — or sends a word for the dev — it lands on
                    this page, for your eyes only.
                  </p>
                ) : (
                  <>
                    {(world.reports ?? []).length > 0 && (
                      <ul className="mt-1.5 space-y-2">
                        {[...(world.reports ?? [])].reverse().map((r) => (
                          <li key={r.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed">
                            <strong>⚑ Report — day {r.day}:</strong> {r.fromName} reported{" "}
                            <strong>{r.targetName}</strong>
                            {r.messageText ? (
                              <>
                                {" "}over this message: <em>“{r.messageText}”</em>
                              </>
                            ) : (
                              " (the Warden themselves, not one message)"
                            )}
                            {r.reason ? <> — “{r.reason}”</> : ""}. Mute, remove,
                            or ban from their roster card on the Crew shelf.
                          </li>
                        ))}
                      </ul>
                    )}
                    {(world.feedback ?? []).length > 0 && (
                      <ul className="mt-1.5 space-y-2">
                        {[...(world.feedback ?? [])].reverse().map((f) => (
                          <li key={f.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed">
                            <strong>✉ For the dev — day {f.day}, from {f.fromName}</strong>
                            {f.where ? <> · at {f.where}</> : ""}: {f.text}
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
                <p className={labelCls}>The table's tongue — chat strictness</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {(["relaxed", "standard", "strict"] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={(world.strictness ?? "standard") === level}
                      disabled={hostMutation.isPending}
                      onClick={() => hostMutation.mutate({ op: "setStrictness", text: level })}
                      className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase disabled:opacity-50 ${
                        (world.strictness ?? "standard") === level
                          ? "bg-[var(--accent)] text-[#101216]"
                          : "border border-[var(--border)]"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                  Relaxed screens slurs only · standard adds the common
                  profanity · strict screens hardest. Filtered words
                  post as ••• and the sender is told — nothing is
                  swallowed silently.
                  {(world.bannedNames ?? []).length > 0
                    ? ` Banned names at this door: ${(world.bannedNames ?? []).join(", ")}.`
                    : ""}
                </p>
              </div>
              {/* Crew titles (round fourteen) */}
              <div className="border-t border-[var(--border)] pt-3">
                <p className={labelCls}>Crew titles — granted by the host, worn on nameplates</p>
                <ul className="mt-2 space-y-2">
                  {activePlayers.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-2">
                      <span className="min-w-28 text-sm font-semibold">{p.name}</span>
                      <input
                        aria-label={`Crew title for ${p.name}`}
                        {...FIELDS.mpSetTitle.title}
                        value={titleDraft[p.id] ?? world.titles?.[String(p.id)] ?? ""}
                        onChange={(e) => setTitleDraft((m) => ({ ...m, [p.id]: e.target.value }))}
                        placeholder="e.g. Keeper of the Chest"
                        className="min-h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={titleMutation.isPending}
                        onClick={() => titleMutation.mutate({ targetId: p.id, title: (titleDraft[p.id] ?? "").trim() })}
                        className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                      >
                        Grant
                      </button>
                      {world.titles?.[String(p.id)] && (
                        <button
                          type="button"
                          disabled={titleMutation.isPending}
                          onClick={() => {
                            setTitleDraft((m) => ({ ...m, [p.id]: "" }));
                            titleMutation.mutate({ targetId: p.id, title: "" });
                          }}
                          className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                        >
                          Strike it
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              {/* World export (round fourteen) */}
              <div className="border-t border-[var(--border)] pt-3">
                <p className={labelCls}>Carry this world out — an export code</p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                  The whole world — its dead, its chest, its chronicle —
                  packed into one code. Anyone can import it from the
                  multiplayer lobby as a fresh copy under new keys; this
                  world keeps living here untouched.
                </p>
                <button
                  type="button"
                  disabled={exportMutation.isPending}
                  onClick={() => exportMutation.mutate()}
                  className="font-display mt-2 min-h-10 rounded-lg border border-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-50"
                >
                  Pack the world into a code
                </button>
                {exportedCode && (
                  <div className="mt-2">
                    <textarea
                      readOnly
                      aria-label="This world's export code"
                      value={exportedCode}
                      rows={4}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 font-mono text-[11px] break-all"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(exportedCode);
                          showOutcome("Export code copied. It carries the whole world — hand it to whom you trust with a harbor.");
                        } catch {
                          showOutcome("The code is in the box above — copy it by hand.");
                        }
                      }}
                      className="font-display mt-2 min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase"
                    >
                      Copy the code
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

/* ---------------- Lobby ---------------- */

export function MultiplayerMode({ onBack }: { onBack: () => void }) {
  const [activeSeat, setActiveSeat] = useState<Seat | null>(null);
  const [seats, setSeats] = useState<Seat[]>(() => loadSeats());
  const [mode, setMode] = useState<"lobby" | "create" | "join" | "import">("lobby");
  const [lobbyShown, setLobbyShown] = useState(10);
  const [worldName, setWorldName] = useState("");
  const [groupName, setGroupName] = useState("");
  const [worldSeed, setWorldSeed] = useState("");
  const [paceQuota, setPaceQuota] = useState(6);
  const [preset, setPreset] = useState<"open" | "no_pvp" | "hardcore">("open");
  const [visibility, setVisibility] = useState<"code" | "open">("code");
  const [strictness, setStrictness] = useState<"relaxed" | "standard" | "strict">("standard");
  const [joinCode, setJoinCode] = useState("");
  const [importCode, setImportCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  /** Round eleven: every new world is dealt a fresh seed — never the
   *  seed of the last world raised on this device — unless the host
   *  types one on purpose to deal a shore again. */
  const dealWorldSeed = (): string => {
    const typed = cleanSeed(worldSeed);
    if (typed) return typed;
    let last = "";
    try {
      last = localStorage.getItem("vesskar_mp_last_seed") ?? "";
    } catch { /* no memory of the last shore; any fresh seed differs enough */ }
    let seed = rollSeed();
    for (let tries = 0; tries < 12 && seed === last; tries++) seed = rollSeed();
    try {
      localStorage.setItem("vesskar_mp_last_seed", seed);
    } catch { /* the next world simply rolls again */ }
    return seed;
  };

  const createMutation = useMutation({
    mutationFn: async (state: MpPlayerState) =>
      await api.mpCreateWorld({
        worldName: worldName.trim() || "A Shared Vesskar",
        groupName: groupName.trim(),
        paceQuota,
        wardenName: state.wardenName,
        playerState: JSON.stringify(state),
        seed: dealWorldSeed(),
        preset,
        visibility,
        strictness,
      }),
    onSuccess: (res, state) => {
      const seat: Seat = {
        worldId: res.worldId,
        playerId: res.playerId,
        token: res.token,
        hostToken: res.hostToken,
        worldName: worldName.trim() || "A Shared Vesskar",
        wardenName: state.wardenName,
        code: res.code,
      };
      saveSeat(seat);
      setSeats(loadSeats());
      setActiveSeat(seat);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "The harbor could not raise that world."),
  });

  const joinMutation = useMutation({
    mutationFn: async (state: MpPlayerState) =>
      await api.mpJoinWorld({
        code: joinCode.trim().toUpperCase(),
        wardenName: state.wardenName,
        playerState: JSON.stringify(state),
      }),
    onSuccess: (res, state) => {
      const seat: Seat = {
        worldId: res.worldId,
        playerId: res.playerId,
        token: res.token,
        worldName: "A shared world",
        wardenName: state.wardenName,
        code: joinCode.trim().toUpperCase(),
      };
      saveSeat(seat);
      setSeats(loadSeats());
      setActiveSeat(seat);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That code opens no world."),
  });

  const importMutation = useMutation({
    mutationFn: async (state: MpPlayerState) =>
      await api.mpImportWorld({
        exportCode: importCode.trim(),
        wardenName: state.wardenName,
        playerState: JSON.stringify(state),
      }),
    onSuccess: (res, state) => {
      const seat: Seat = {
        worldId: res.worldId,
        playerId: res.playerId,
        token: res.token,
        hostToken: res.hostToken,
        worldName: "A world carried over",
        wardenName: state.wardenName,
        code: res.code,
      };
      saveSeat(seat);
      setSeats(loadSeats());
      setActiveSeat(seat);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That code carries no world this harbor can read."),
  });

  // Round twenty-six: worlds their hosts listed open. Private
  // (code-only) worlds never appear here — the server only returns
  // the ones raised to be found. NOTE: this hook must stay ABOVE the
  // activeSeat early return below — a hook after a conditional return
  // unmounts the whole app the moment a Warden steps into a world.
  const openWorldsQuery = useQuery({
    queryKey: ["mp-open-worlds"],
    queryFn: async () => await api.mpListOpenWorlds({}),
    enabled: mode === "lobby" && !activeSeat,
    staleTime: 30_000,
  });
  const openWorlds = openWorldsQuery.data?.worlds ?? [];

  if (activeSeat) {
    return (
      <PlayView
        seat={activeSeat}
        onLeave={() => setActiveSeat(null)}
        onHome={onBack}
      />
    );
  }

  const busy = createMutation.isPending || joinMutation.isPending || importMutation.isPending;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:pt-10">
      <button
        type="button"
        onClick={onBack}
        className="font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase"
      >
        ← Back to title
      </button>
      <header className="rise-in mt-4">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">
          Wardens together — up to eight
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--dim)]">
          One shared Vesskar, held on the server between visits. Each of
          you keeps your own Warden — your build, your gold, your book
          with the Watch — but the factions, the dead, the votes, and the
          chronicle belong to everyone. Drop in whenever; leave whenever;
          the world is exactly where the group left it. Days turn only
          when the whole crew has moved, and Wardens who are away rest
          safe — never punished for having a life.
        </p>
      </header>

      {error && (
        <p className="mt-4 rounded-lg border border-[var(--danger)] bg-[var(--surface)] px-3 py-2 text-sm" role="alert">
          {error}
        </p>
      )}

      {seats.length > 0 && mode === "lobby" && (
        <section className="mt-6" aria-label="Your shared worlds">
          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            Your seats at shared tables
          </h2>
          <ul className="mt-3 space-y-2">
            {seats.map((s) => (
              <li
                key={`${s.worldId}-${s.playerId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              >
                <p className="text-sm">
                  <strong>{s.worldName}</strong> · Warden {s.wardenName}
                  {s.hostToken ? <span className="text-[var(--accent)]"> · you host this one</span> : ""}
                </p>
                <span className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSeat(s)}
                    className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
                  >
                    Step back in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dropSeat(s);
                      setSeats(loadSeats());
                    }}
                    className="font-display min-h-10 rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-semibold tracking-widest uppercase"
                  >
                    Forget this seat
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {mode === "lobby" && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setMode("create");
              setError(null);
            }}
            className="rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] px-4 py-4 text-left"
          >
            <span className="font-display block text-base font-bold">Raise a new world</span>
            <span className="mt-1 block text-sm leading-relaxed text-[var(--dim)]">
              You host: you set the pace, name the crew, hold the keys —
              remove a Warden, reset the code, call the reckoning, close
              the world. You get a join code to hand out.
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("join");
              setError(null);
            }}
            className="rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-left"
          >
            <span className="font-display block text-base font-bold">Join with a code</span>
            <span className="mt-1 block text-sm leading-relaxed text-[var(--dim)]">
              Someone handed you a join code. Forge your Warden — preset
              or your own build — and step into a harbor that's already
              living its history.
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("import");
              setError(null);
            }}
            className="rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-left"
          >
            <span className="font-display block text-base font-bold">Carry a world over</span>
            <span className="mt-1 block text-sm leading-relaxed text-[var(--dim)]">
              A host packed a whole world into an export code — its
              dead, its treasury, its chronicle. Paste the code and the
              world rises again here, fresh under your keys.
            </span>
          </button>
        </div>
      )}

      {mode === "lobby" && openWorlds.length > 0 && (
        <section className="mt-6" aria-label="Open worlds looking for Wardens">
          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            Open tables — worlds listed for any Warden
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            These hosts raised their worlds open on purpose. Take a
            seat and you're in their harbor, under their law — every
            table screens its chat, and every host holds the keys.
          </p>
          <ul className="mt-3 space-y-2">
            {openWorlds.slice(0, lobbyShown).map((w) => (
              <li
                key={w.worldId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              >
                <p className="text-sm">
                  <strong>{w.name}</strong>
                  {w.groupName ? ` · ${w.groupName}` : ""} · day {w.day} ·{" "}
                  {w.seats} of 8 seats filled · table tongue: {w.strictness}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setJoinCode(w.code);
                    setMode("join");
                    setError(null);
                  }}
                  className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
                >
                  Take a seat — code {w.code}
                </button>
              </li>
            ))}
          </ul>
          {openWorlds.length > lobbyShown && (
            <button type="button" onClick={() => setLobbyShown((n) => n + 10)} className="font-display mt-3 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase">
              Show more open tables ({openWorlds.length - lobbyShown} more)
            </button>
          )}
        </section>
      )}

      {mode === "create" && (
        <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Raise a new world">
          <h2 className="font-display text-base font-bold">Raise a new shared Vesskar</h2>
          <div className="mt-3 space-y-3">
            <div>
              <label className={labelCls} htmlFor="mp-world-name">The world's name</label>
              <input
                id="mp-world-name"
                {...FIELDS.mpCreateWorld.worldName}
                value={worldName}
                onChange={(e) => setWorldName(e.target.value)}
                placeholder="e.g. The Saturday Harbor"
                className={`${inputCls} mt-1`}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="mp-group-name">Your crew's name (you can change it later)</label>
              <input
                id="mp-group-name"
                {...FIELDS.mpCreateWorld.groupName}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. The Bell Street Irregulars"
                className={`${inputCls} mt-1`}
              />
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                The name carries the group's record: feared names get
                feared reactions from the harbor, beloved ones get
                doors opened.
              </p>
            </div>
            <div>
              <label className={labelCls} htmlFor="mp-world-seed">Harbor seed — optional</label>
              <input
                id="mp-world-seed"
                {...FIELDS.mpCreateWorld.seed}
                value={worldSeed}
                onChange={(e) => setWorldSeed(e.target.value)}
                placeholder="Leave blank — a fresh shore is dealt"
                className={`${inputCls} mt-1 uppercase`}
              />
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                The seed deals the world's beginning: its mood, its
                weather, which houses start strong. Blank deals a new
                one every time; the same seed deals the same shore.
              </p>
            </div>
            <div>
              <label className={labelCls} htmlFor="mp-pace">Fair time — moves per Warden before the day turns</label>
              <select
                id="mp-pace"
                value={paceQuota}
                onChange={(e) => setPaceQuota(Number(e.target.value))}
                className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-base"
              >
                {[3, 4, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    {n} moves each, then dawn
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="mp-preset">The world's law — the host's rule preset</label>
              <select
                id="mp-preset"
                value={preset}
                onChange={(e) => setPreset(e.target.value as "open" | "no_pvp" | "hardcore")}
                className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-base"
              >
                <option value="open">Open Harbor — duels and raids between Wardens, under the standing rules</option>
                <option value="no_pvp">No Blood Between Wardens — no duels, no raids on each other</option>
                <option value="hardcore">Hardcore Harbor — open law, tight pace, no forgiveness priced in</option>
              </select>
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                The law is written into the world's founding entry —
                every Warden who joins reads it before their first move.
              </p>
            </div>
            <div>
              <label className={labelCls} htmlFor="mp-visibility">Who can find this world?</label>
              <select
                id="mp-visibility"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as "code" | "open")}
                className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-base"
              >
                <option value="code">Private — join code only (hand it to people you choose)</option>
                <option value="open">Listed open — any Warden can find it in the lobby and take a seat</option>
              </select>
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                Private is the harbor's default: a world nobody can
                stumble into. Open worlds are for meeting strangers —
                and you hold the keys either way: mute, remove, or ban,
                with every use written into the chronicle.
              </p>
            </div>
            <div>
              <label className={labelCls} htmlFor="mp-strictness">The table's tongue — chat strictness</label>
              <select
                id="mp-strictness"
                value={strictness}
                onChange={(e) => setStrictness(e.target.value as "relaxed" | "standard" | "strict")}
                className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-base"
              >
                <option value="relaxed">Relaxed — slurs screened, everything else sails</option>
                <option value="standard">Standard — profanity and slurs screened</option>
                <option value="strict">Strict — the filter screens hard, family-table rules</option>
              </select>
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                Screened words post as ••• and the sender is told —
                nothing is swallowed silently. You can change the
                strictness later from your host keys.
              </p>
            </div>
          </div>
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <WardenForge
              submitLabel="Forge my Warden & raise the world"
              pending={busy}
              error={null}
              onSubmit={(state) => {
                setError(null);
                createMutation.mutate(state);
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setMode("lobby")}
            className="font-display mt-4 text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase"
          >
            ← Back
          </button>
        </section>
      )}

      {mode === "join" && (
        <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Join a shared world">
          <h2 className="font-display text-base font-bold">Join a shared Vesskar</h2>
          <div className="mt-3">
            <label className={labelCls} htmlFor="mp-join-code">Join code</label>
            <input
              id="mp-join-code"
              {...FIELDS.mpJoinWorld.code}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. K7QX2M"
              className={`${inputCls} mt-1 font-mono tracking-[0.3em] uppercase`}
            />
          </div>
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <WardenForge
              submitLabel="Forge my Warden & step in"
              pending={busy}
              error={null}
              onSubmit={(state) => {
                if (joinCode.trim().length < 4) {
                  setError("Enter the join code first — it's on the host's screen.");
                  return;
                }
                setError(null);
                joinMutation.mutate(state);
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setMode("lobby")}
            className="font-display mt-4 text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase"
          >
            ← Back
          </button>
        </section>
      )}

      {mode === "import" && (
        <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Carry a world over">
          <h2 className="font-display text-base font-bold">Carry a world over</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Paste a host's export code. The world rises again as a fresh
            copy — its factions, dead, treasury, stalls, and chronicle
            intact — with you as its new host and a new join code to hand
            out. The original world is untouched.
          </p>
          <div className="mt-3">
            <label className={labelCls} htmlFor="mp-import-code">The export code</label>
            <textarea
              id="mp-import-code"
              {...FIELDS.mpImportWorld.exportCode}
              value={importCode}
              onChange={(e) => setImportCode(e.target.value)}
              rows={5}
              placeholder="Paste the whole code — it is long, and every character counts"
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[11px] break-all"
            />
          </div>
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <WardenForge
              submitLabel="Forge my Warden & raise the carried world"
              pending={busy}
              error={null}
              onSubmit={(state) => {
                if (importCode.trim().length < 10) {
                  setError("Paste the export code first — the whole thing.");
                  return;
                }
                setError(null);
                importMutation.mutate(state);
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setMode("lobby")}
            className="font-display mt-4 text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase"
          >
            ← Back
          </button>
        </section>
      )}
    </div>
  );
}
