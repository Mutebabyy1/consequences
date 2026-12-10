// Round thirty — the Warden's measure: a real XP economy under the
// level the harbor already respects, a wanted book the player can
// read and work down, a lived life inside the Salt Cells with real
// roads out, feeling bubbles and a relationship book read straight
// off the felt-stance system, and the harbor's families gathered on
// one tree. Everything here derives from state the game already
// keeps — XP is the one new ledger, and it is spent nowhere but up.

import {
CAST,
type GameState,
type NpcId,
addJournal,
applyEffects,
levelFromXp,
stanceOf,
xpForLevel,
xpStep,
cassianDiscovered,
} from "./types";
import { CLASSES, DISTRICTS, NPC_FACTIONS, heatDecayPerDay } from "./systems";
import { npcLevel, wardenLevel } from "./round12";
import { pushNews } from "./round8";
import { CONNECTIONS } from "./round24";
import { voiceOf } from "./round27";
import { escapeChance, LIFE_SENTENCE_DAYS } from "./round5";
import { pctTotal } from "./round29";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** CAST is a list, not a book — the name lookup every round uses. */
export function castNameOf(id: string): string | undefined {
  return CAST.find((c) => c.id === id)?.name;
}
export const CAST_IDS = CAST.map((c) => c.id) as NpcId[];

/** Has the Warden actually crossed paths with this soul? The same
 *  test the voice book uses: a nonzero standing, an oath, a talk,
 *  a chronicle mention — or the grave, which introduces everyone. */
export function knownTo(s: GameState, id: NpcId): boolean {
  return (
    s.dead.includes(id) ||
    (s.relationships[id] ?? 0) !== 0 ||
    s.allies.includes(id) ||
    s.clan.includes(id) ||
    s.talks[id] !== undefined ||
    s.chronicle.some((e) => {
      const first = castNameOf(id)?.split(" ")[0];
      return first ? e.action.includes(first) : false;
    })
  );
}

/** Yard standing with the undefined-safe read the record needs. */
export function yardStanding(s: GameState, faction: string): number {
  return s.r30?.yard[faction] ?? 0;
}

// ============================================================
// XP — earned by living, spent by growing.
// ============================================================

export type XpSource =
  | "deed" | "quest" | "story" | "event" | "kill" | "heist" | "trial"
  | "study" | "train" | "pit" | "dawn" | "rested" | "panel" | "legacy";

export const MILESTONE_TITLES: Record<number, string> = {
  10: "Known Face",
  25: "Harbor Name",
  50: "Power in Vesskar",
  100: "A Name the Crier Prints Without Being Paid",
  250: "Legend of the Harbor",
  550: "The Measure of Vesskar",
};

export function xpToNext(s: GameState): { level: number; into: number; need: number } {
  const level = wardenLevel(s);
  const xp = s.r30?.xp ?? 0;
  return { level, into: xp - xpForLevel(level), need: xpStep(level) };
}

/** Award XP. Repeating the same kind of deed in one day pays less
 *  each time — the harbor stops teaching the same lesson twice.
 *  Lying low halves everything: a hidden life grows slowly, and the
 *  book says so out loud. Crossing a level pays skill points: one
 *  for an ordinary deed, two when the deed that crossed was hard —
 *  a quest closed, a kill, a heist, a trial won, a boss beaten. */
export function awardXp(
  s: GameState,
  source: XpSource,
  label: string,
  base: number,
  hard = false,
): GameState {
  if (!s.r30 || base <= 0) return s;
  let r30 = { ...s.r30 };
  if (r30.srcDay !== s.day) r30 = { ...r30, srcDay: s.day, srcCounts: {} };
  const n = r30.srcCounts[source] ?? 0;
  const factor = source === "dawn" || source === "rested" ? 1 : n === 0 ? 1 : n === 1 ? 0.75 : n === 2 ? 0.5 : 0.25;
  let gain = Math.max(1, Math.round(base * factor));
  if (r30.lyingLow && source !== "dawn") gain = Math.max(1, Math.floor(gain / 2));
  r30 = {
    ...r30,
    srcCounts: { ...r30.srcCounts, [source]: n + 1 },
    xp: r30.xp + gain,
    xpLog: [{ day: s.day, label, amount: gain, hard }, ...r30.xpLog].slice(0, 14),
  };
  // At the cap, XP stops buying levels and starts buying legacy:
  //  one prestige mark per 500 XP past the summit, inherited by the
  //  heir as the name's accumulated weight.
  if (levelFromXp(r30.xp) >= 550) {
    const marks = Math.floor((r30.xp - xpForLevel(550)) / 500);
    if (marks > r30.legacyMarks) r30 = { ...r30, legacyMarks: marks };
  }
  let next: GameState = { ...s, r30 };
  const before = levelFromXp(s.r30.xp);
  const after = levelFromXp(r30.xp);
  if (after > before) {
    const points = (after - before) + (hard ? after - before : 0);
    next = {
      ...next,
      skillPoints: next.skillPoints + points,
      r30: { ...next.r30, lastLevel: after },
    };
    next = addJournal(
      next,
      `Level ${after} — the harbor re-measures you`,
      hard
        ? `It was the hard road that did it: ${label}. The harbor notices a Warden who grows that way — two skill points, and a name said a little more carefully.`
        : `Grown the slow way, the way that lasts: ${label}. One skill point, and the harbor adjusts its measure of you.`,
    );
    const title = MILESTONE_TITLES[after];
    if (title) {
      next = {
        ...next,
        r30: { ...next.r30, milestones: [...next.r30.milestones, after] },
      };
      next = pushNews(
        next,
        `THE WARDEN, RE-MEASURED`,
        `The harbor has a new word for its Warden: ${title}. Level ${after}, and earned the way such things are earned here — in the open, over time.`,
        "plain",
        "warden",
      );
    }
  }
  return next;
}

/** The deed-diff every action path shares: compare the state before
 *  and after an act and pay for what actually changed — a quest
 *  closed, a death, coin taken in a lump, a story beat turned. */
export function awardDeedXp(
  before: GameState,
  after: GameState,
  kind: "story" | "event" | "deed" | "panel",
): GameState {
  if (!after.r30) return after;
  let next = after;
  const doneCount = (g: GameState) => Object.values(g.quests).filter((v) => v === "done").length;
  const questsDone = doneCount(after) - doneCount(before);
  if (questsDone > 0)
    next = awardXp(next, "quest", questsDone > 1 ? `${questsDone} quests closed` : "A quest closed", 45 * questsDone, true);
  const deaths = after.dead.length - before.dead.length;
  if (deaths > 0 && kind !== "panel")
    next = awardXp(next, "kill", "A death at your hand", 35 * deaths, true);
  const goldGain = after.gold - before.gold;
  if (goldGain >= 30)
    next = awardXp(next, "deed", "A heavy purse, honestly come by or not", Math.min(12, Math.floor(goldGain / 10)));
  if (kind === "story") next = awardXp(next, "story", "The story turned", 7);
  else if (kind === "event") next = awardXp(next, "event", "A moment answered", 6);
  else if (kind === "deed") next = awardXp(next, "deed", "A deed done in the harbor", 5);
  return next;
}

// ---- Study, mentors, and the single-tree second chance ----

export interface MentorDef {
  npcId: NpcId;
  field: string;
  branches: string[]; // branch names their teaching touches
}

export const MENTORS: MentorDef[] = [
  { npcId: "isolde", field: "the Watch's drill — guard and toughness", branches: ["Guard", "Toughness"] },
  { npcId: "yara", field: "a lieutenant's marksmanship", branches: ["Marksmanship"] },
  { npcId: "tomas", field: "dock work and dock brawling", branches: ["Might", "Brawling"] },
  { npcId: "anselm", field: "the infirmary's mercy and steel", branches: ["Mercy", "Steel"] },
  { npcId: "lace", field: "the night road and its silences", branches: ["Night", "Coin"] },
  { npcId: "verity", field: "the silver tongue, lawfully used", branches: ["Silver", "Crowd"] },
  { npcId: "bram", field: "river craft and hard hands", branches: ["Brawling", "Toughness"] },
];

const ALL_SKILLS = CLASSES.flatMap((c) => c.skills);
export function branchDepth(s: GameState, branch: string): number {
  return ALL_SKILLS.filter((sk) => sk.branch === branch && s.skills.includes(sk.id)).length;
}

export function mentorCost(s: GameState, m: MentorDef): number {
  const deep = m.branches.some((b) => branchDepth(s, b) >= 2);
  return deep ? 7 : 14;
}

export function studyAction(s: GameState): { state: GameState; note: string } {
  if (s.r30.studyDay === s.day)
    return { state: s, note: "The reading room has given you today's measure. Books, like masters, ration their hours — tomorrow the lamp is lit again." };
  if (s.gold < 4) return { state: s, note: "The Athenaeum's reading room costs 4 gold a day — the desk, the lamp, and the quiet. You don't have it." };
  const paid0 = applyEffects(s, { gold: -4 }).state;
  const paid: GameState = { ...paid0, r30: { ...paid0.r30, studyDay: s.day } };
  const next = awardXp(paid, "study", "A day in the reading room", 11);
  return {
    state: next,
    note: "A day among the harbor's books — ledgers, charts, the old trials. The mind keeps what the hands can't practice: +11 XP before the day's lessons thin.",
  };
}

export function trainAction(s: GameState, m: MentorDef): { state: GameState; note: string } {
  const name = castNameOf(m.npcId) ?? m.npcId;
  if (s.dead.includes(m.npcId)) return { state: s, note: `${name} is gone. The dead teach no one.` };
  if (!knownTo(s, m.npcId)) return { state: s, note: `You have never met ${name}. A stranger doesn't get a master's hours.` };
  if ((s.relationships[m.npcId] ?? 0) < 10)
    return { state: s, note: `${name} won't train someone they barely trust (standing ${s.relationships[m.npcId] ?? 0} — 10 or better opens the yard). Earn it first.` };
  if (s.r30.trainDay[m.npcId] === s.day)
    return { state: s, note: `${name} has given you today's measure already — a master's hours are a daily ration, like everything else in this harbor.` };
  const cost = mentorCost(s, m);
  if (s.gold < cost) return { state: s, note: `${name}'s time costs ${cost} gold a day. You don't have it.` };
  const paid = applyEffects(s, { gold: -cost }).state;
  const stamped: GameState = { ...paid, r30: { ...paid.r30, trainDay: { ...paid.r30.trainDay, [m.npcId]: s.day } } };
  const next = awardXp(stamped, "train", `Trained under ${name}`, 16);
  return {
    state: next,
    note: `${name} gives you the day — ${m.field}. Hard hours, honestly bought: +16 XP before the day's lessons thin${cost === 7 ? " (the master's rate, halved — you already walk part of their road)" : ""}.`,
  };
}

/** One tree, reconsidered: hand back every skill on a road for
 *  half the points they cost, at 40 gold. The other half is the
 *  price of unlearning — stated, not hidden. */
export function respecBranch(
  s: GameState,
  branch: string,
): { state: GameState; note: string } {
  const defs = ALL_SKILLS.filter((sk) => sk.branch === branch);
  if (defs.length === 0) return { state: s, note: "That road isn't on the book." };
  const owned = s.skills.filter((id) => defs.some((sk) => sk.id === id));
  if (owned.length === 0) return { state: s, note: `You hold nothing on the ${branch} road — there is nothing to hand back.` };
  if (s.gold < 40) return { state: s, note: `Unlearning costs 40 gold — the masters who taught you don't work free twice. You don't have it.` };
  const refund = Math.floor(owned.length / 2);
  const paid = applyEffects(s, { gold: -40 }).state;
  const next: GameState = {
    ...paid,
    skills: paid.skills.filter((id) => !owned.includes(id)),
    skillPoints: paid.skillPoints + refund,
    r30: { ...paid.r30, respecDay: s.day },
  };
  return {
    state: next,
    note: `The ${branch} road, handed back: ${owned.length} skill${owned.length === 1 ? "" : "s"} unlearned, ${refund} of their points returned (unlearning keeps the other half), 40 gold to the masters. The road stays open — you can walk it again, differently.`,
  };
}

/** Cross-tree synergies, named for the skills screen. Mirrors the
 *  arithmetic in systems.modifiers exactly — same branch pairs,
 *  same threshold (depth 5 in both), same numbers. */
export function synergyList(s: GameState): { name: string; text: string; active: boolean }[] {
  const pairs: [string, string, string, string][] = [
    ["Might", "Toughness", "Harbor Oak", "Might 5 + Toughness 5: +2 to every Power gain."],
    ["Guard", "Brawling", "The Held Line", "Guard 5 + Brawling 5: healing goods restore +10 more Health."],
    ["Night", "Coin", "Dark Water, Bright Coin", "Night 5 + Coin 5: +3 gold whenever a deed pays gold."],
    ["Silver", "Crowd", "The Whole Square", "Silver 5 + Crowd 5: +2 to every Reputation gain."],
    ["Mercy", "Steel", "The Complete Physician", "Mercy 5 + Steel 5: healing restores +15 more."],
    ["Marksmanship", "Brawling", "Any Range", "Marksmanship 5 + Brawling 5: +2 to every Power gain."],
    ["Tide", "Undertow", "Both Shores", "Tide 5 + Undertow 5: +3 gold whenever a deed pays gold."],
    ["Ledgercraft", "Leverage", "The Whole Book", "Ledgercraft 5 + Leverage 5: +2 to every Wealth gain."],
    ["Pit", "Show", "Book and Roar", "Pit 5 + Show 5: +2 to every Reputation gain."],
    ["Toll", "Silence", "Sound and Rest", "Toll 5 + Silence 5: +2 to every Reputation gain."],
    ["Salvage", "Deep", "Raised and Kept", "Salvage 5 + Deep 5: +3 gold whenever a deed pays gold."],
  ];
  return pairs.map(([a, b, name, text]) => ({
    name,
    text,
    active: branchDepth(s, a) >= 5 && branchDepth(s, b) >= 5,
  }));
}

// ============================================================
// WANTED — the Watch's book, read plainly and worked down honestly.
// One number (heat) underneath; this layer names it, shows it per
// district, and gives the harbor's real roads back down.
// ============================================================

export interface WantedTier {
  min: number;
  name: string;
  text: string;
}

export const WANTED_TIERS: WantedTier[] = [
  { min: 0, name: "Unremarked", text: "The book has your name spelled the ordinary way. Nobody is looking." },
  { min: 10, name: "Watched", text: "A patrol knows your corner. Nothing is owed yet — but eyes linger." },
  { min: 30, name: "Wanted", text: "Your description is read at roll call. Arrest comes at 65 and above, on sight and on the roll of the day." },
  { min: 60, name: "Hunted", text: "Posters go up and sharpen. Named hunters take an interest. Prices rise where your face is known." },
  { min: 85, name: "Manhunt", text: "The whole harbor is the Watch's eyes. Sanctuary, disguise, or a grave — those are the roads left." },
];

export function wantedTier(heat: number): WantedTier {
  let t = WANTED_TIERS[0]!;
  for (const tier of WANTED_TIERS) if (heat >= tier.min) t = tier;
  return t;
}

/** The number the Watch effectively works from: sanctuary caps it
 *  at the day you walked in; a worn disguise shaves the description
 *  they match against. The book itself (heat) never lies. */
export function effectiveHeat(s: GameState): number {
  let h = s.heat;
  if (s.r30 && s.day <= s.r30.sanctuaryUntil) h = Math.min(h, s.r30.sanctuaryHeat);
  if (s.r30?.disguised) h -= 15;
  return Math.max(0, h);
}

export interface R30Result {
  state: GameState;
  note: string;
}

export function toggleDisguise(s: GameState): R30Result {
  if (s.r30.disguised)
    return {
      state: { ...s, r30: { ...s.r30, disguised: false } },
      note: "The hood comes off, the borrowed coat goes back. Your own face again — the Watch's description matches it in full.",
    };
  if (s.gold < 8)
    return { state: s, note: "A working disguise — hood, borrowed coat, a porter's stoop — costs 8 gold at the Night Market's back shelves. You don't have it." };
  const paid = applyEffects(s, { gold: -8 }).state;
  return {
    state: { ...paid, r30: { ...paid.r30, disguised: true } },
    note: "Hood up, coat borrowed, walk changed. While you wear it: the Watch works from a description 15 points duller, posters sharpen half as fast, and witnesses remember a coat, not a face. It comes off whenever you take it off — and a cell takes it off for you.",
  };
}

export function toggleLieLow(s: GameState): R30Result {
  const on = !s.r30.lyingLow;
  return {
    state: { ...s, r30: { ...s.r30, lyingLow: on } },
    note: on
      ? "You go to ground — safehouse hours, other people's errands, no name spoken in the open. The book cools twice as fast while you hide, and XP from deeds halves: a hidden life grows slowly. After an escape, this is set for you — it is how the hunted stay free."
      : "Back into the open. The harbor sees your face again, for better and worse.",
  };
}

export function bribeSergeant(s: GameState, rand: () => number): R30Result {
  const cost = 30 + s.heat;
  if (s.heat < 10) return { state: s, note: "No sergeant takes a bribe over a book this thin — there's nothing worth buying yet." };
  if (s.gold < cost) return { state: s, note: `A Watch sergeant's silence costs ${cost} gold (30, plus a point a page of your book). You don't have it.` };
  const paid = applyEffects(s, { gold: -cost }).state;
  if (rand() < 0.25) {
    const caught = applyEffects(paid, { heat: 10, factions: { watch: -4 } }).state;
    return {
      state: {
        ...caught,
        record: [...caught.record, { day: s.day, text: `Offered a sergeant ${cost} gold for lost pages; the sergeant kept the coin and reported the offer.` }],
      },
      note: `The sergeant pockets the ${cost} gold — and reports the offer. The book gains pages instead of losing them (+10 heat), and the Watch likes you less. A bribe refused is a bribe doubled: you paid for both.`,
    };
  }
  const next = applyEffects(paid, { heat: -40 }).state;
  return {
    state: next,
    note: `The sergeant mislays a sheaf of your pages in a stove that needed feeding. −40 heat for ${cost} gold. The book is thinner; so is your purse; and one sergeant now owns a piece of you — the harbor's oldest arrangement.`,
  };
}

export function bribeMagistrate(s: GameState, rand: () => number): R30Result {
  const cost = 90 + s.heat;
  if (s.heat < 30) return { state: s, note: "A magistrate doesn't soil a robe over a book this thin. Come back when the book is worth burning — heat 30 or more." };
  if (s.reputation < 40 && s.gold < cost + 60)
    return { state: s, note: `The magistrate's clerk won't even carry your name in without weight behind it — reputation 40+, or a purse deep enough (${cost + 60} gold) to be its own introduction.` };
  if (s.gold < cost) return { state: s, note: `A magistrate's lost afternoon costs ${cost} gold (90, plus a point a page). You don't have it.` };
  const paid = applyEffects(s, { gold: -cost }).state;
  if (rand() < 0.3) {
    const caught = applyEffects(paid, { heat: 15, karma: -4 }).state;
    return {
      state: {
        ...caught,
        record: [...caught.record, { day: s.day, text: `A magistrate's clerk took ${cost} gold and delivered the offer to the bench instead — the approach itself entered the record.` }],
      },
      note: `The clerk takes the ${cost} gold and delivers the offer to the bench instead of the fire. +15 heat, and the approach itself is now in the record. High doors swing both ways.`,
    };
  }
  const next = applyEffects(paid, { heat: -65 }).state;
  return {
    state: next,
    note: `Somewhere above the harbor, a book is re-copied with most of your pages left out. −65 heat for ${cost} gold. What remains is the part even magistrates won't touch — and the part they'll remember you by.`,
  };
}

export function negotiateFine(s: GameState): R30Result {
  if (s.heat >= 30) return { state: s, note: "Negotiation is for thin books. At heat 30 and above the Watch stops talking fines and starts talking cells — bring the book down another way first." };
  if (s.r30.fineDay === s.day) return { state: s, note: "You've already stood at that desk today. The clerk's patience is a daily ration." };
  const cost = Math.max(10, s.heat * 2);
  if (s.heat <= 0) return { state: s, note: "Your book is clean. There's nothing to negotiate." };
  if (s.gold < cost) return { state: s, note: `The fine on a book like yours runs ${cost} gold (two a page). You don't have it.` };
  const paid = applyEffects(s, { gold: -cost, heat: -s.heat }).state;
  return {
    state: { ...paid, r30: { ...paid.r30, fineDay: s.day } },
    note: `You present yourself at the desk before they come looking — that counts for something here. The book closes for ${cost} gold: heat to zero, no cell, no record beyond the receipt. Low books are the only ones that get this door.`,
  };
}

export function surrender(s: GameState): R30Result {
  if (s.heat < 30) return { state: s, note: "There's not enough book against you to surrender to. Fines and time handle books this thin." };
  const days = Math.max(1, Math.ceil(s.heat / 30));
  const next = applyEffects(s, { heat: -s.heat }).state;
  return {
    state: {
      ...next,
      sentence: days,
      bail: 15 + days * 8,
      bailDenied: false,
      schemes: 0,
      record: [...next.record, { day: s.day, text: `Walked into the Watch house and surrendered on a book of ${s.heat}. The bench honors a door walked through: ${days} day${days === 1 ? "" : "s"}, the book cleared.` }],
    },
    note: `You walk in before they come — the harbor's oldest courtesy, and the bench honors it. The book clears to zero and the sentence is ${days} day${days === 1 ? "" : "s"} — shorter than a trial would have made it, and bail is set at ${15 + days * 8} gold if you'd rather not serve it. The Salt Cells screen holds the rest.`,
  };
}

export function goodWorks(s: GameState): R30Result {
  if (s.r30.goodWorksDay === s.day) return { state: s, note: "The soup line is served for today. Good works are a daily bread, not a flood — come back tomorrow." };
  if (s.gold < 10) return { state: s, note: "Feeding the Drowned Gull's soup line for a day costs 10 gold in bread and stock. You don't have it." };
  const paid = applyEffects(s, { gold: -10, heat: -8, karma: 2 }).state;
  return {
    state: { ...paid, r30: { ...paid.r30, goodWorksDay: s.day } },
    note: "A day at the soup line, sleeves up, your name said kindly by people the Watch also has to walk past. Slow sandpaper on the book: −8 heat, and the harbor's true opinion of you rises a little (+2 karma). It is the slowest road down — and the only one that also builds something.",
  };
}

export function plantStory(s: GameState): R30Result {
  if (s.r30.pressDay === s.day) return { state: s, note: "The Crier can only be fed one story a day before the feeding itself becomes the story." };
  if (s.gold < 15) return { state: s, note: "A planted story costs 15 gold — drinks for the Crier's runners and a scribe who asks nothing. You don't have it." };
  const paid = applyEffects(s, { gold: -15, heat: -10 }).state;
  return {
    state: { ...paid, r30: { ...paid.r30, pressDay: s.day, poster: Math.max(0, paid.r30.poster - 30) } },
    note: "By dusk the Crier is shouting that the Warden was seen in three places at once, two of them impossible. Muddy water hides a swimmer: −10 heat, and the posters' description blurs badly (−30 poster sharpness). Print dries; the confusion lasts.",
  };
}

export function claimSanctuary(s: GameState): R30Result {
  const temple = s.factions.temple ?? 0;
  if (temple < 40) return { state: s, note: `The Temple opens sanctuary to those it knows (Temple standing 40+; yours is ${temple}). Odessa's bell has not rung for strangers yet.` };
  if (s.day <= s.r30.sanctuaryUntil) return { state: s, note: `You are already inside the bell's peace — sheltered until day ${s.r30.sanctuaryUntil}, the book frozen at ${s.r30.sanctuaryHeat}.` };
  const cost = temple >= 60 ? 0 : 10;
  if (s.gold < cost) return { state: s, note: `The Temple asks a 10-gold offering of those it knows less well. You don't have it.` };
  const paid = cost > 0 ? applyEffects(s, { gold: -cost }).state : s;
  return {
    state: { ...paid, r30: { ...paid.r30, sanctuaryUntil: s.day + 3, sanctuaryHeat: s.heat } },
    note: `The bell rings you in. For three days the book is frozen at ${s.heat} — no new pages land while you are under the Temple's roof, and the old ones cool. Sanctuary is a roof, not an eraser: when you walk out, the book is where you left it, minus the days.${cost > 0 ? " The offering is taken without comment." : " No offering is asked — the Temple knows its own."}`,
  };
}

export function frameNpc(s: GameState, npcId: NpcId): R30Result {
  const name = castNameOf(npcId) ?? npcId;
  if (s.dead.includes(npcId)) return { state: s, note: "The dead make poor frames — the Watch checks graves first." };
  if (s.allies.includes(npcId) || s.clan.includes(npcId) || s.partnerId === npcId)
    return { state: s, note: `${name} is yours — crew, sworn, or spouse. The book doesn't let you hang your own; find another door.` };
  if (s.heat < 15) return { state: s, note: "There isn't enough book to move. Framing needs pages worth planting — heat 15 or more." };
  if (s.gold < 20) return { state: s, note: "Planting evidence that holds together costs 20 gold — a copied key, a witness coached, a thing left where it will be found. You don't have it." };
  const paid = applyEffects(s, { gold: -20, heat: -15, karma: -8 }).state;
  return {
    state: { ...paid, r30: { ...paid.r30, framedId: npcId, framedDay: s.day, frameKnown: false } },
    note: `It's done the harbor's way: a copied key, a coached witness, a thing of yours left in ${name}'s keeping. −15 heat off your book and onto theirs, −8 karma — the true ledger always collects. If the seams show, it comes back with interest: the Watch re-opens framed books without warning, and ${name} will know whose hand it was.`,
  };
}

export function fakeDeath(s: GameState): R30Result {
  if (s.day - s.r30.fakeDeathDay < 30)
    return { state: s, note: `The harbor buried you on day ${s.r30.fakeDeathDay}. A second death inside a month fools no one — the grave needs time to settle (30 days between deaths).` };
  if (s.heat < 40) return { state: s, note: "Nobody fakes a death over a thin book. This door opens at heat 40 and above — when the alternative is the rope or the long cell." };
  if (s.gold < 150) return { state: s, note: "A death that holds up costs 150 gold: a body from the infirmary's unclaimed, a bribed clerk, a stone cut with your name. You don't have it." };
  const paid = applyEffects(s, { gold: -150, heat: -s.heat, reputation: -10, karma: -3 }).state;
  const loyalty: Partial<Record<NpcId, number>> = { ...paid.loyalty };
  for (const id of [...paid.allies, ...paid.clan]) {
    loyalty[id as NpcId] = Math.max(0, (loyalty[id as NpcId] ?? 50) - 5);
  }
  const mourned: GameState = {
    ...paid,
    loyalty,
    r30: { ...paid.r30, fakeDeathDay: s.day, poster: 0, framedId: "", framedDay: 0 },
  };
  const withNews = pushNews(
    mourned,
    "THE WARDEN IS DEAD",
    `A body pulled from the harbor at dawn is named as the Warden's, and the Crier prints it plain. The book closes the way books close. (The harbor will learn what it learns, in its own time — a death bought is a debt carried.)`,
    "plain",
    "warden",
  );
  return {
    state: addJournal(withNews, "A death, staged", "You watched your own name go into the ground from a doorway across the street. The book is closed, the posters come down — and everyone who loved you grieves a lie you chose. That part is in the true ledger, where it always was."),
    note: "The harbor buries you. Heat to zero, posters down, the book closed — 150 gold, −10 reputation (the dead hold no name), and your own people grieve a lie (−5 loyalty among the sworn, who are told nothing). The grave is real. So is the debt of it.",
  };
}

// ============================================================
// PRISON LIFE — the Salt Cells as a place you can live, not a
// waiting room. A day has a shape; a sentence has an economy; and
// the wall has seams, priced honestly: two attempts, then a week.
// ============================================================

export const PRISON_SCHEDULE: { time: string; name: string; text: string }[] = [
  { time: "Dawn", name: "Count and showers", text: "Names counted, bodies washed cold. The day starts when the Cells say it does." },
  { time: "Morning", name: "Breakfast", text: "Bread, salt fish, tea the color of river water. Eat — the day is priced in strength." },
  { time: "Day", name: "Work and the yard", text: "Your job, if you've taken one; the yard and its three weathers of men, if you haven't." },
  { time: "Midday", name: "Lunch", text: "The meal hall is the Cells' true parliament. Who you sit with is a vote." },
  { time: "Afternoon", name: "Rec time", text: "The pit, the dice stones, the long talkers. Standing is made and lost here." },
  { time: "Visiting days", name: "Visitations", text: "Every third day the visiting room opens — news, faces, and sometimes things that shouldn't pass a grille." },
  { time: "Evening", name: "Dinner", text: "The last count of the stomach. Miss it twice running and the body starts paying." },
  { time: "Night", name: "Lockdown", text: "The cell, the dark, and whatever your cellmate's breathing is saying tonight." },
];

export interface PrisonJob {
  id: string;
  name: string;
  pay: number;
  text: string;
}

export const PRISON_JOBS: PrisonJob[] = [
  { id: "kitchen", name: "Kitchen hand", pay: 6, text: "Steam, knives counted twice, and the dinner-hour door. Kitchen hands learn the Cells' warmest seam." },
  { id: "laundry", name: "Laundry hand", pay: 5, text: "Boil-vats and carts. Nobody counts a cart's weight twice. Laundry hands learn the road out that rolls." },
  { id: "yard", name: "Yard crew", pay: 7, text: "Salt, stone, and sun — the best scrip inside and the sorest back. The yard boss respects a full shift." },
  { id: "library", name: "Library orderly", pay: 3, text: "The worst scrip and the only quiet. Verity's donated shelves — and study that counts toward a life, inside or out." },
];

export const COMMISSARY: { id: string; name: string; cost: number; text: string }[] = [
  { id: "meal", name: "A hot meal, bought", cost: 4, text: "Real broth, real bread. Health +6, and the missed-meal count resets." },
  { id: "blanket", name: "A second blanket", cost: 3, text: "Sleep like a person. Fatigue −10." },
  { id: "book", name: "A book from Verity's shelf", cost: 5, text: "Study that counts: +6 XP, once a day." },
  { id: "cake", name: "A honey cake", cost: 6, text: "A gift that travels: your cellmate's road warms, or the yard's (+3 standing where you point it)." },
  { id: "file", name: "A file in a loaf", cost: 12, text: "Contraband, plainly: +1 scheme toward a road out. If the guards find it first, it's solitary." },
];

export const YARD_FACTIONS = ["lifers", "wolves", "quiet"] as const;
export type YardFaction = (typeof YARD_FACTIONS)[number];
export const YARD_NAMES: Record<YardFaction, string> = {
  lifers: "The Lifers — Tammas's weather",
  wolves: "The Wolves — the pit's weather",
  quiet: "The Quiet — the chapel's weather",
};

export function isLifer(s: GameState): boolean {
  return s.sentence >= LIFE_SENTENCE_DAYS || s.r30.lifeSentence;
}

/** The attempt budget, stated exactly as the creator set it: two
 *  tries, then a week with no road at all. */
export function escapeBudget(s: GameState): { left: number; lockedDays: number } {
  const since = s.day - s.r30.escapeWindowStart;
  if (s.r30.escapeWindowStart === 0 || since >= 7) return { left: 2, lockedDays: 0 };
  const left = Math.max(0, 2 - s.r30.escapeAttempts);
  return { left, lockedDays: left === 0 ? 7 - since : 0 };
}

export interface EscapeRoute {
  id: string;
  name: string;
  needs: string;
  available: (s: GameState) => string | null; // null = open; else why not
  chance: (s: GameState) => number;
}

function skillShare(pct: number): number {
  return Math.max(0, (pct - 20) / 200); // a mastered road adds up to +0.4
}

export const ESCAPE_ROUTES: EscapeRoute[] = [
  {
    id: "tunnel",
    name: "The culvert tunnel",
    needs: "2+ schemes laid",
    available: (s) => (s.schemes >= 2 ? null : `The tunnel is Tammas's road and it is dug by preparation: you hold ${s.schemes} scheme${s.schemes === 1 ? "" : "s"}; it takes 2 laid before the culvert is more than a story.`),
    chance: (s) => clamp(0.3 + s.schemes * 0.05 + skillShare(pctTotal(s, "stealth")), 0.15, 0.8),
  },
  {
    id: "laundry",
    name: "The laundry cart",
    needs: "Work the laundry job",
    available: (s) => (s.r30.jobId === "laundry" ? null : "The cart road belongs to laundry hands — the ones who load it are the ones never weighed. Take the laundry job first."),
    chance: (s) => clamp(0.38 + skillShare(pctTotal(s, "stealth")), 0.15, 0.8),
  },
  {
    id: "kitchen",
    name: "The kitchen door, at the dinner hour",
    needs: "Work the kitchen job",
    available: (s) => (s.r30.jobId === "kitchen" ? null : "The dinner-hour door is a kitchen hand's knowledge — steam, noise, and one unwatched minute. Take the kitchen job first."),
    chance: (s) => clamp(0.36 + skillShare(pctTotal(s, "weapon")), 0.15, 0.8),
  },
  {
    id: "visiting",
    name: "A visitor's coat, out the visiting room",
    needs: "A visitor today",
    available: (s) =>
      s.r30.visitDay === s.day
        ? null
        : "This road needs a coat, a grille, and a face the guards wave through — it exists only on a day a visitor has actually come. Wait for a visitation day and receive your visitor first.",
    chance: (s) => clamp(0.34 + skillShare(pctTotal(s, "speech")), 0.15, 0.8),
  },
  {
    id: "wall",
    name: "Over the wall — the old road",
    needs: "Nothing but nerve",
    available: () => null,
    chance: (s) => escapeChance(s.schemes, pctTotal(s, "weapon")),
  },
];

export function attemptEscape(
  s: GameState,
  route: EscapeRoute,
  rand: () => number,
  aidedBy: NpcId | null,
): R30Result {
  if (s.sentence <= 0) return { state: s, note: "You are not in the Cells. The wall is a problem for the sentenced." };
  if (s.day < s.r30.solitaryUntil)
    return { state: s, note: `You are in solitary until day ${s.r30.solitaryUntil} — a box with no seams at all. The roads reopen when the door does.` };
  const budget = escapeBudget(s);
  if (budget.left <= 0)
    return {
      state: s,
      note: `Both of this week's tries are spent. The Cells watch the seams you touched, and the roads are closed for ${budget.lockedDays} more day${budget.lockedDays === 1 ? "" : "s"} — two attempts, then a week, exactly as the wall's law runs. Live the life inside until day ${s.r30.escapeWindowStart + 7}.`,
    };
  const closed = route.available(s);
  if (closed) return { state: s, note: closed };
  let r30 = { ...s.r30 };
  if (s.day - r30.escapeWindowStart >= 7 || r30.escapeWindowStart === 0) {
    r30 = { ...r30, escapeWindowStart: s.day, escapeAttempts: 0 };
  }
  r30 = { ...r30, escapeAttempts: r30.escapeAttempts + 1 };
  const base = route.chance(s);
  const chance = clamp(base + (aidedBy ? 0.12 : 0), 0.15, 0.85);
  const working: GameState = { ...s, r30 };
  if (rand() < chance) {
    const out = applyEffects(working, { heat: 0 }).state;
    const escaped: GameState = {
      ...out,
      sentence: 0,
      bail: 0,
      bailDenied: false,
      heat: 92,
      flags: [...out.flags, "escaped_cells"],
      r30: {
        ...out.r30,
        jobId: "",
        lyingLow: true,
        poster: Math.min(100, out.r30.poster + 20),
        lifeSentence: false,
      },
      record: [...out.record, { day: s.day, text: `Out of the Salt Cells by ${route.name.toLowerCase()}${aidedBy ? ", with help from the outside" : ""}. The book reopens at full shout.` }],
    };
    const withNews = pushNews(escaped, "OUT OF THE CELLS", `The Warden is out of the Salt Cells — by ${route.name.toLowerCase()}, the harbor says, though the harbor says many things. The Watch's book reopens at a shout: heat 92, posters fresh, and every road watched. Hiding is the only door left, and it only opens downward, one quiet day at a time.`, "against", "warden");
    return {
      state: addJournal(withNews, "Out", `By ${route.name.toLowerCase()}. Freedom, priced honestly: the book reopens at 92, you are lying low whether you chose it or not, and the wanted book's roads down are the only roads there are for a while.`),
      note: `You are out — by ${route.name.toLowerCase()}${aidedBy ? ", and someone outside risked themselves to make it so" : ""}. The price lands in the same breath: heat 92 (Manhunt country), posters sharpened, lying low set for you. The Wanted panel holds every road back down. Stay hidden, stay patient, and let the days do what days do.`,
    };
  }
  // Failure is content: solitary, a stated extension, the attempt spent.
  const extension = isLifer(s) ? 0 : 1;
  const hurt = applyEffects(working, { health: -8 }).state;
  const failed: GameState = {
    ...hurt,
    sentence: isLifer(s) ? s.sentence : s.sentence + extension,
    schemes: route.id === "tunnel" || route.id === "wall" ? 0 : s.schemes,
    r30: { ...hurt.r30, solitaryUntil: s.day + 1 },
    relationships: aidedBy
      ? { ...hurt.relationships, [aidedBy]: Math.max(-100, (hurt.relationships[aidedBy] ?? 0) - 5) }
      : hurt.relationships,
  };
  return {
    state: failed,
    note: `${route.name} closes in your hands — the roll was ${Math.round(chance * 100)} in a hundred and the hundred said no. It costs what failure costs here: a day in solitary, −8 health from the taking, ${extension > 0 ? "and a day added to the sentence, stated by the turnkey at your door" : "and nothing added — a life sentence has no days left to threaten"}. Attempts left this week: ${escapeBudget(failed).left}. The seams will still be there when the week turns — skill is the only argument the wall accepts, and it heard yours.`,
  };
}

export function releaseNote(s: GameState, daysServed: number): string {
  const partner = s.partnerId ? castNameOf(s.partnerId as NpcId) : null;
  const allyId = s.allies
    .filter((id) => !s.dead.includes(id))
    .sort((a, b) => (s.relationships[b] ?? 0) - (s.relationships[a] ?? 0))[0];
  const allyName = allyId ? castNameOf(allyId) : null;
  const who = partner
    ? `${partner} waits at the gate — the harbor's news travelled in with every visit, and the face at the gate travelled out with you in mind`
    : allyName
      ? `${allyName} waits at the gate, the sworn standing where family would`
      : "No one waits at the gate. The harbor kept moving; it always does";
  return `${who}. ${daysServed} day${daysServed === 1 ? "" : "s"} inside, and outside the prices moved, the Crier printed, and your name was said in rooms you weren't in. The sentence is served — the record keeps it, the way the record keeps everything.`;
}

// ---- Prison-life day actions (each fills the discretionary hours;
// the caller passes the dawn, as the older cell actions do) ----

export function prisonTakeJob(s: GameState, jobId: string): R30Result {
  const job = PRISON_JOBS.find((j) => j.id === jobId);
  if (!job) return { state: s, note: "That job isn't on the Cells' board." };
  if (s.r30.jobId === jobId) return { state: s, note: `You already hold the ${job.name} job. The boss doesn't assign the same hands twice.` };
  return {
    state: { ...s, r30: { ...s.r30, jobId } },
    note: `The work boss marks your name: ${job.name}. ${job.text} It pays ${job.pay} scrip a worked day, in at the commissary window.`,
  };
}

export function prisonWorkJob(s: GameState): R30Result {
  const job = PRISON_JOBS.find((j) => j.id === s.r30.jobId);
  if (!job) return { state: s, note: "No job, no scrip — the yard boss pays hands he's assigned. Take a job from the board first." };
  let next: GameState = {
    ...s,
    r30: { ...s.r30, scrip: s.r30.scrip + job.pay, goodBehavior: s.r30.goodBehavior + 1 },
  };
  let extra = "";
  if (job.id === "library") {
    next = awardXp(next, "study", "Study in the Cells' library", 8);
    extra = " The orderly's quiet counts as study (+8 XP).";
  }
  if ((job.id === "kitchen" || job.id === "laundry") && s.day % 3 === 0 && s.schemes < 5) {
    next = { ...next, schemes: next.schemes + 1 };
    extra += ` Working the ${job.id} teaches its seams — a scheme laid (+1, ${next.schemes} held).`;
  }
  return {
    state: next,
    note: `A full shift as ${job.name}: +${job.pay} scrip (${next.r30.scrip} held), and a mark toward good behavior (${next.r30.goodBehavior} — three marks trade for a day off a sentence that has days to give).${extra}`,
  };
}

export function prisonMealHall(s: GameState, faction: YardFaction, rand: () => number): R30Result {
  let next = applyEffects(s, { health: 2 }).state;
  next = {
    ...next,
    r30: {
      ...next.r30,
      lastMealDay: s.day,
      mealsMissed: 0,
      yard: { ...next.r30.yard, [faction]: clamp((next.r30.yard[faction] ?? 0) + 3, -100, 100) },
    },
  };
  const incident = faction === "wolves" && rand() < 0.15;
  if (incident) {
    next = applyEffects(next, { health: -3 }).state;
    return {
      state: next,
      note: "You eat at the Wolves' end of the hall. The meal is hot, the count resets, and a shoulder-check on the way out costs you (−3 health) — the Wolves' table charges its own tax, in standing or in skin. Their standing with you still rises (+3): respect here is counted in showing up.",
    };
  }
  return {
    state: next,
    note: `You eat in the meal hall, at ${YARD_NAMES[faction]}'s tables. Hot food, the missed-meal count reset, +2 health — and +3 standing with the table you chose. Inside, who you sit with is a vote everyone can count.`,
  };
}

export function prisonShower(s: GameState, rand: () => number): R30Result {
  const trouble = (s.r30.yard.wolves ?? 0) < -20 && rand() < 0.3;
  let next = applyEffects(s, { health: trouble ? -3 : 1 }).state;
  next = { ...next, r30: { ...next.r30, yard: { ...next.r30.yard, quiet: clamp((next.r30.yard.quiet ?? 0) + 1, -100, 100) } } };
  return {
    state: next,
    note: trouble
      ? "Shower hour, and the Wolves settle a small account in the steam (−3 health). The guards see nothing; the guards are paid to see nothing at shower hour. The Quiet notice who bleeds and who doesn't complain (+1 with them)."
      : "Shower hour: cold water, real soap, five minutes of being a body instead of a number (+1 health). The Quiet keep to their corner and nod once (+1) — inside, a peaceful shower is a diplomatic achievement.",
  };
}

export function prisonRec(s: GameState, faction: YardFaction): R30Result {
  let next: GameState = {
    ...s,
    r30: { ...s.r30, yard: { ...s.r30.yard, [faction]: clamp((s.r30.yard[faction] ?? 0) + 3, -100, 100) } },
  };
  let extra = "";
  if (faction === "lifers" && (next.r30.yard.lifers ?? 0) >= 20 && s.schemes < 5) {
    next = { ...next, schemes: next.schemes + 1 };
    extra = ` The Lifers trust you enough to talk seams — a scheme laid (+1, ${next.schemes} held). Tammas's weather is fair today.`;
  }
  return {
    state: next,
    note: `Rec time spent with ${YARD_NAMES[faction]} (+3 standing).${extra} The yard keeps its books in company kept, and rec is when the ledger is open.`,
  };
}

export function prisonPit(s: GameState, rand: () => number): R30Result {
  if (s.day === s.r30.pitDay) return { state: s, note: "You've fought your fight for today. The pit keeps a daily card — the body is the stake, and it needs a night to be worth staking again." };
  const wager = Math.min(8, s.r30.scrip);
  const power = pctTotal(s, "weapon");
  const win = rand() * 100 < clamp(power + 10, 25, 85);
  let next: GameState = { ...s, r30: { ...s.r30, pitDay: s.day } };
  if (win) {
    next = { ...next, r30: { ...next.r30, scrip: next.r30.scrip + 8, yard: { ...next.r30.yard, wolves: clamp((next.r30.yard.wolves ?? 0) + 4, -100, 100) } } };
    next = awardXp(next, "pit", "A win in the Cells' pit", 6);
    return {
      state: next,
      note: `The pit takes your measure and pays it: a win, +8 scrip, +4 standing with the Wolves, and the body's own lesson kept (+6 combat XP).${wager > 0 ? "" : " You fought on standing alone — no scrip down, none owed."}`,
    };
  }
  next = applyEffects(next, { health: -6 }).state;
  next = { ...next, r30: { ...next.r30, scrip: Math.max(0, next.r30.scrip - wager) } };
  return {
    state: next,
    note: `The pit keeps your stake: a loss, −6 health, ${wager} scrip to the winner's corner. The Wolves nod anyway — inside, showing up to lose is still a kind of standing. The skill was the argument; today it wasn't enough.`,
  };
}

export function prisonVisitation(s: GameState, rand: () => number): R30Result {
  if (s.day % 3 !== 0)
    return { state: s, note: `The visiting room opens every third day — the next opening is day ${s.day + (3 - (s.day % 3))}. The grille keeps its own calendar and argues with no one.` };
  const visitorId = (s.partnerId as NpcId | "") || s.allies.find((id) => !s.dead.includes(id)) || "";
  const visitorName = visitorId ? castNameOf(visitorId as NpcId) : null;
  let next: GameState = { ...s, r30: { ...s.r30, visitDay: s.day } };
  if (!visitorName) {
    return {
      state: next,
      note: "Visiting day, and no one comes. The grille shows you the harbor's empty chairs — a sentence served alone is served at full weight. (A partner or a sworn ally would sit in that chair. Outside ties are an inside asset.)",
    };
  }
  const smuggled = rand() < 0.35;
  const caught = smuggled && rand() < 0.2;
  if (visitorId) {
    const vid = visitorId as NpcId;
    next = {
      ...next,
      relationships: { ...next.relationships, [vid]: clamp((next.relationships[vid] ?? 0) + 2, -100, 100) },
    };
  }
  if (caught) {
    next = { ...next, r30: { ...next.r30, solitaryUntil: s.day + 1 } };
    return {
      state: next,
      note: `${visitorName} comes — and tries to pass you something through the grille's blind spot. The guard's eyes were not blind today: the thing is taken, and you take a day in solitary for the reaching. ${visitorName}'s standing with you still warms (+2): they came, and they risked. That is not nothing; inside, it is nearly everything.`,
    };
  }
  if (smuggled) {
    next = { ...next, schemes: Math.min(5, next.schemes + 1) };
    return {
      state: next,
      note: `${visitorName} sits across the grille with the harbor on their clothes — news, prices, who asked after you — and, folded into a sleeve, a small useful thing that is now yours: a scheme laid (+1, ${next.schemes} held). Standing warms (+2). The visiting room gives more than news, on the days it gives at all.`,
    };
  }
  return {
    state: next,
    note: `${visitorName} sits across the grille for the full hour: the harbor's news, your name spoken in the present tense, a face that is not a turnkey's. Standing warms (+2). News from outside is a ration inside — today you ate.`,
  };
}

export function prisonLetters(s: GameState, rand: () => number): R30Result {
  if (s.r30.lettersDay === s.day) return { state: s, note: "The mail sack goes out once a day, and yours is in it. Letters keep their own pace." };
  let next: GameState = { ...s, r30: { ...s.r30, lettersDay: s.day } };
  const correspondent = (s.partnerId as NpcId | "") || s.allies[0] || "";
  const name = correspondent ? castNameOf(correspondent as NpcId) : null;
  if (name) {
    const cid = correspondent as NpcId;
    next = {
      ...next,
      relationships: { ...next.relationships, [cid]: clamp((next.relationships[cid] ?? 0) + 1, -100, 100) },
    };
  }
  const coin = rand() < 0.3;
  if (coin) next = applyEffects(next, { gold: 3 }).state;
  return {
    state: next,
    note: name
      ? `Letters out, and a reply comes back in the evening sack: ${name}'s hand, the harbor in small print, your standing with them kept warm by ink (+1).${coin ? " Folded inside: 3 gold, sent the way people inside a sentence are sent things — quietly, and at cost to the sender." : ""}`
      : "You write to the harbor at large — old names, half-remembered doors. No reply today. The writing itself is the exercise: a name that writes is a name that still exists outside.",
  };
}

export function prisonChapel(s: GameState): R30Result {
  let next = applyEffects(s, { karma: 3, factions: { temple: 1 } }).state;
  const days = next.r30.chapelDay === s.day ? 0 : 1;
  next = { ...next, r30: { ...next.r30, chapelDay: s.day, goodBehavior: next.r30.goodBehavior + 1, yard: { ...next.r30.yard, quiet: clamp((next.r30.yard.quiet ?? 0) + 2, -100, 100) } } };
  void days;
  return {
    state: next,
    note: "Chapel hour under the Cells' borrowed bell: +3 on the true ledger (karma), the Temple's regard +1, the Quiet's +2, and a good-behavior mark. Odessa's bell rings for the harbor; down here it rings smaller, and means it more.",
  };
}

export function prisonLibrary(s: GameState): R30Result {
  if (s.r30.prisonStudyDay === s.day) return { state: s, note: "The library's quiet is rationed too — you've had today's measure of it." };
  let next = awardXp(s, "study", "Study in the Cells' library", 10);
  next = { ...next, r30: { ...next.r30, prisonStudyDay: s.day, goodBehavior: next.r30.goodBehavior + 1 } };
  return {
    state: next,
    note: "Verity's shelf, a stool, and the one silence inside that isn't punishment: +10 XP before the day's lessons thin, and a good-behavior mark. A sentence can be served in pages as honestly as in years.",
  };
}

export function prisonCellmate(s: GameState): R30Result {
  if (s.r30.cellmateDay === s.day) return { state: s, note: "Bram-Eddic has said today's measure. Cellmates keep hours like everyone else inside." };
  const stage = s.r30.cellmateStage;
  let next: GameState = { ...s, r30: { ...s.r30, cellmateDay: s.day } };
  const beats: Record<number, { text: string; apply?: (g: GameState) => GameState }> = {
    0: {
      text: "Your cellmate is Bram-Eddic, a river thief in his third year, who sizes you up the way men inside size everything: as weather. Tonight he offers the first thing he's offered anyone — the top bunk's draft explained, and which turnkey takes snuff. Small coin. Inside, it's a fortune's first note.",
      apply: (g) => ({ ...g, r30: { ...g.r30, cellmateStage: 1 } }),
    },
    1: {
      text: "Bram-Eddic talks, a little, about the river — the crossings Bram still runs, the toll that was never about money. He teaches you the laundry rota without being asked, the way a man pays a debt he hasn't admitted to: a scheme laid, if you'll take it (+1).",
      apply: (g) => ({ ...g, schemes: Math.min(5, g.schemes + 1), r30: { ...g.r30, cellmateStage: 2 } }),
    },
    2: {
      text: "His sister writes less than she did. Bram-Eddic asks — not plainly; nothing inside is plain — whether a person with your outside could carry a letter past the censors' eyes. It's a favor with teeth either way: the letters desk is how you'd do it, and he'll remember the answer longer than the sentence.",
      apply: (g) => ({ ...g, r30: { ...g.r30, cellmateStage: 3 } }),
    },
    3: {
      text: "Whatever you decided, Bram-Eddic has decided about you. He speaks your name in the yard the way lifers speak the names they vouch for — and inside, a vouched name is a wall of its own: +10 standing with the Lifers, permanently banked. If you ever come back through these gates, the yard will already know you.",
      apply: (g) => ({ ...g, r30: { ...g.r30, cellmateStage: 4, yard: { ...g.r30.yard, lifers: clamp((g.r30.yard.lifers ?? 0) + 10, -100, 100) } } }),
    },
    4: {
      text: "Bram-Eddic, in his fourth year now of your acquaintance, teaches the last lesson the Cells hold: how to do time without the time doing you. It doesn't shorten anything. It just makes the days yours while they're happening. (His road is walked; he'll still share the draft.)",
    },
  };
  const beat = beats[Math.min(stage, 4)]!;
  if (beat.apply) next = beat.apply(next);
  return { state: next, note: beat.text };
}

export function prisonInformant(s: GameState): R30Result {
  let next: GameState = {
    ...s,
    flags: [...s.flags, `informed_inside_${s.day}`],
    r30: { ...s.r30, scrip: s.r30.scrip + 6, yard: { lifers: (s.r30.yard.lifers ?? 0) - 4, wolves: (s.r30.yard.wolves ?? 0) - 4, quiet: (s.r30.yard.quiet ?? 0) - 4 } },
  };
  next = applyEffects(next, { karma: -2 }).state;
  return {
    state: next,
    note: "You sell the turnkeys a name and a corner of the yard goes unwatched-for: +6 scrip, and the true ledger notes the sale (−2 karma). The yard's standing cools (−4 across its tables) — someone always suspects. If the yard proves it, the price stops being standing. Informing is the inside's oldest loan shark.",
  };
}

export function prisonCommissary(s: GameState, itemId: string): R30Result {
  const item = COMMISSARY.find((c) => c.id === itemId);
  if (!item) return { state: s, note: "The commissary window doesn't stock that." };
  if (s.r30.scrip < item.cost) return { state: s, note: `${item.name} runs ${item.cost} scrip; you hold ${s.r30.scrip}. Work pays; the pit pays faster and charges more.` };
  let next: GameState = { ...s, r30: { ...s.r30, scrip: s.r30.scrip - item.cost } };
  if (itemId === "meal") {
    next = applyEffects(next, { health: 6 }).state;
    next = { ...next, r30: { ...next.r30, lastMealDay: s.day, mealsMissed: 0 } };
  } else if (itemId === "blanket") {
    next = { ...next, fatigue: Math.max(0, next.fatigue - 10) };
  } else if (itemId === "book") {
    if (s.r30.prisonStudyDay === s.day) return { state: s, note: "You've had today's measure of study — the window keeps the book for tomorrow." };
    next = awardXp(next, "study", "A book from Verity's shelf", 6);
    next = { ...next, r30: { ...next.r30, prisonStudyDay: s.day } };
  } else if (itemId === "cake") {
    next = s.r30.cellmateStage < 4
      ? { ...next, r30: { ...next.r30, cellmateDay: 0 } }
      : { ...next, r30: { ...next.r30, yard: { ...next.r30.yard, lifers: clamp((next.r30.yard.lifers ?? 0) + 3, -100, 100) } } };
  } else if (itemId === "file") {
    next = { ...next, schemes: Math.min(5, next.schemes + 1) };
  }
  return { state: next, note: `${item.name} — ${item.cost} scrip across the window. ${item.text}` };
}

// ============================================================
// FEELING BUBBLES & THE RELATIONSHIP BOOK — Status's two gifts,
// read off the felt-stance system the game already keeps. No
// parallel numbers: the percentage IS regard, remapped; the title
// IS the stance, named; the bubble IS the chronicle, remembered.
// ============================================================

export interface FeelingBubble {
  feeling: string;
  why: string;
  fading: boolean;
  quote?: string;
}

const MASKED_IDS: NpcId[] = ["lace", "corin", "vex"];

function deedAbout(s: GameState, npcId: NpcId): string | null {
  const first = (castNameOf(npcId) ?? "").split(" ")[0]!.toLowerCase();
  if (!first) return null;
  for (let i = s.chronicle.length - 1; i >= Math.max(0, s.chronicle.length - 12); i--) {
    const e = s.chronicle[i]!;
    const text = `${e.action} ${e.outcome}`.toLowerCase();
    if (text.includes(first)) return e.action;
  }
  return null;
}

function griefAbout(s: GameState, npcId: NpcId): string | null {
  for (const c of CONNECTIONS) {
    const other = c.a === npcId ? c.b : c.b === npcId ? c.a : null;
    if (!other) continue;
    const death = s.deaths.find((d) => d.npcId === other);
    if (death && s.day - death.day <= 12)
      return `grieving ${castNameOf(other) ?? other} — gone on day ${death.day}, and the harbor is still loud about it`;
  }
  for (const l of s.lineage) {
    if (l.diedDay > 0 && s.day - l.diedDay <= 12 && l.parents.toLowerCase().includes((castNameOf(npcId) ?? "\0").split(" ")[0]!.toLowerCase()))
      return `grieving ${l.name} — their own blood, gone on day ${l.diedDay}`;
  }
  return null;
}

export function feelingBubble(s: GameState, npcId: NpcId): FeelingBubble | null {
  if (s.dead.includes(npcId) || !knownTo(s, npcId)) return null;
  const regard = s.relationships[npcId] ?? 0;
  const stance = stanceOf(s, npcId);
  const masked =
    MASKED_IDS.includes(npcId) &&
    (stance.kind === "hates" || stance.kind === "contempt" || stance.kind === "fears_and_hates") &&
    regard > -40;
  if (masked) {
    return {
      feeling: "All courtesy",
      why: "their face gives nothing away — whatever they feel, they keep it behind the courtesy, and you haven't earned (or forced) a look behind it yet",
      fading: false,
    };
  }
  const grief = griefAbout(s, npcId);
  const deed = deedAbout(s, npcId);
  const trail = s.r30?.regardTrail[npcId] ?? [];
  const last = trail[trail.length - 1];
  const prev = trail[trail.length - 2];
  const trend = last && prev ? last.regard - prev.regard : 0;
  const quietDays = last ? s.day - last.day : 0;
  let why: string;
  if (grief) why = grief;
  else if (deed) {
    const verb =
      stance.kind === "adores" || stance.kind === "likes" || stance.kind === "respects"
        ? "still warmed by"
        : stance.kind === "hates" || stance.kind === "contempt" || stance.kind === "fears_and_hates"
          ? "still angry about"
          : stance.kind === "fears"
            ? "still afraid since"
            : stance.kind === "wary"
              ? "still watching you since"
              : "still weighing";
    why = `${verb} ${deed.charAt(0).toLowerCase()}${deed.slice(1)}`;
  } else if (trend >= 8) why = "warming to you these past days — nothing single did it; the accumulation did";
  else if (trend <= -8) why = "cooling on you lately — no single wound; the weather between you changed";
  else if (s.partnerId === npcId)
    why = s.married
      ? "your spouse — the vow stands, and the days are adding their own chapters to it"
      : "your partner — the harbor knows, and so does everyone deciding how to treat you both";
  else why = "nothing new between you lately — the standing below is the whole story, honestly kept";
  const quote =
    Math.abs(regard) >= 40 ? voiceOf(s, npcId)?.lines[0] : undefined;
  return {
    feeling: stance.label,
    why,
    fading: quietDays >= 6 && Math.abs(trend) < 4 && !grief && !deed,
    ...(quote ? { quote } : {}),
  };
}

export interface RelationshipBook {
  title: string;
  pct: number;
  regard: number;
  dread: number;
  respect: number;
  loyalty: number | null;
  kin: string | null;
  ladder: { title: string; at: string; current: boolean }[];
  mendHint: string | null;
  trail: { day: number; regard: number; why: string }[];
}

const TITLE_BY_STANCE: Record<string, string> = {
  adores: "The Devoted",
  likes: "The Friend",
  respects: "The Respected",
  neutral: "The Undecided",
  wary: "The Watchful",
  fears: "The Afraid",
  contempt: "The Scornful",
  fears_and_hates: "The Cornered",
  hates: "The Knife",
};

export function relationshipBook(s: GameState, npcId: NpcId): RelationshipBook | null {
  if (!castNameOf(npcId)) return null;
  const stance = stanceOf(s, npcId);
  const regard = s.relationships[npcId] ?? 0;
  let title = TITLE_BY_STANCE[stance.kind] ?? "The Undecided";
  if (s.clan.includes(npcId)) title = "The Crew-Sworn";
  else if (s.allies.includes(npcId) && stance.kind !== "hates") title = "The Sworn Ally";
  let kin: string | null = null;
  if (s.partnerId === npcId) {
    kin = s.married ? "Your spouse" : "Your partner";
    title = `${title} · ${s.married ? "your spouse" : "your partner"}`;
  }
  const kinRecord = s.kin.find((k) => k.name === castNameOf(npcId));
  if (kinRecord) kin = kinRecord.relation;
  const pct = Math.round(((regard + 100) / 200) * 1000) / 10;
  const ladder = [
    { title: "The Devoted", at: "warmth 55+", current: stance.kind === "adores" },
    { title: "The Friend", at: "warmth 30+", current: stance.kind === "likes" },
    { title: "The Respected", at: "respect outweighs warmth", current: stance.kind === "respects" },
    { title: "The Undecided", at: "nothing earned yet, either way", current: stance.kind === "neutral" },
    { title: "The Watchful", at: "warmth below −10", current: stance.kind === "wary" },
    { title: "The Afraid", at: "dread outweighs warmth", current: stance.kind === "fears" },
    { title: "The Scornful", at: "cold, and certain of it", current: stance.kind === "contempt" },
    { title: "The Cornered", at: "dread high, warmth gone", current: stance.kind === "fears_and_hates" },
    { title: "The Knife", at: "warmth −55 or below", current: stance.kind === "hates" },
  ];
  const firstName = (castNameOf(npcId) ?? "").split(" ")[0]!.toLowerCase();
  const latestMention = [...s.chronicle]
    .reverse()
    .find((c) => firstName.length > 0 && `${c.action} ${c.outcome}`.toLowerCase().includes(firstName));
  const trail = (s.r30?.regardTrail[npcId] ?? []).map((t, i, arr) => {
    const prev = arr[i - 1];
    const delta = prev ? t.regard - prev.regard : 0;
    return {
      day: t.day,
      regard: t.regard,
      why:
        t.why ??
        (i === arr.length - 1 && latestMention
          ? latestMention.action
          : !prev
            ? "where things stood when the book first took their measure"
            : delta > 0
              ? `warmed by ${delta} since day ${prev.day} — small kindnesses and kept faith, added up`
              : delta < 0
                ? `cooled by ${Math.abs(delta)} since day ${prev.day} — slights and sharp turns, added up`
                : `held steady since day ${prev.day} — nothing you did moved them either way`),
    };
  });
  const mendHint =
    regard < 0
      ? (s.dread[npcId] ?? 0) >= 40
        ? "What mends this: distance and kept restraint. They fear you — fear does not mend with gifts; it mends when the feared thing repeatedly chooses not to strike. What won't: cornering them with kindness, or coin."
        : "What mends this: gifts freely given, promises kept to the letter, work done at their side, and time without new harm. What won't: coin thrown at it in anger, public gestures, or threats dressed as apologies."
      : null;
  return {
    title,
    pct,
    regard,
    dread: s.dread[npcId] ?? 0,
    respect: s.respect[npcId] ?? 0,
    loyalty: s.allies.includes(npcId) || s.clan.includes(npcId) ? (s.loyalty[npcId] ?? 50) : null,
    kin,
    ladder,
    mendHint,
    trail,
  };
}

/** The harbor's aggregate word about you — one bubble for the city. */
export function harborMoodBubble(s: GameState): { feeling: string; why: string } {
  const mood = s.harborMood || "unwritten";
  const tier = wantedTier(effectiveHeat(s));
  const repWord = s.reputation >= 60 ? "a name spoken carefully" : s.reputation >= 30 ? "a name people place" : s.reputation >= 0 ? "a name still being decided" : "a name spoken in warnings";
  return {
    feeling: `The harbor is ${mood}`,
    why: `Your reputation stands at ${s.reputation} — ${repWord}; the Watch's book reads ${tier.name.toLowerCase()} (${effectiveHeat(s)} effective). The Crier prints what the harbor already thinks; the harbor thinks what it has seen.`,
  };
}

// ============================================================
// PEOPLE, GROUPED — by relation and association, from ties the
// game already tracks. A person stands in exactly one group; the
// strongest tie wins; the unbound stand alone until they choose
// otherwise. The family tree reads the same ties.
// ============================================================

export interface PeopleGroup {
  id: string;
  title: string;
  note: string;
  members: NpcId[];
}

export function peopleGroups(s: GameState): PeopleGroup[] {
  const alive = (id: NpcId) => !s.dead.includes(id);
  const placed = new Set<NpcId>();
  const groups: PeopleGroup[] = [];
  const take = (ids: NpcId[]) => {
    const out = ids.filter((id) => alive(id) && !placed.has(id));
    out.forEach((id) => placed.add(id));
    return out;
  };
  // 1. The household — the family the Warden is building.
  const household: NpcId[] = [];
  if (s.partnerId && castNameOf(s.partnerId)) household.push(s.partnerId as NpcId);
  const apprenticeId = s.r27.apprentice?.npcId as NpcId | undefined;
  const householdMembers = take(household);
  if (householdMembers.length > 0)
    groups.push({
      id: "household",
      title: "Your household — the family you are building",
      note: "Grouped with you: the people your life is actually built around. Children of the house stand in the family tree, under your name.",
      members: householdMembers,
    });
  // 2. The crew — sworn and bound.
  const crew = take([...s.clan, ...s.allies, ...(apprenticeId ? [apprenticeId] : [])]);
  if (crew.length > 0)
    groups.push({
      id: "crew",
      title: "Your crew — sworn and bound",
      note: "The oath and the alliance put them here. A swear-in moves a person into this group the moment the words are said; a dismissal or a betrayal moves them out.",
      members: crew,
    });
  // 3. Your businesses' staff.
  const staffIds = s.businesses.flatMap((b) => b.staff as NpcId[]);
  const staff = take(staffIds);
  if (staff.length > 0)
    groups.push({ id: "staff", title: "Your businesses' staff", note: "They draw their coin from your ventures — association by employment, kept while the work lasts.", members: staff });
  // 4. NPC households — blood and marriage among the cast itself.
  const householdsSeen = new Set<string>();
  for (const c of CONNECTIONS) {
    if (c.kind !== "Siblings" && c.kind !== "One house") continue;
    const key = [c.a, c.b].sort().join(":");
    if (householdsSeen.has(key)) continue;
    householdsSeen.add(key);
    // A household forms only when both souls are still unclaimed —
    // taking one half of a pair whose other half is already placed
    // would strand the free half in no group at all.
    if (!alive(c.a) || !alive(c.b) || placed.has(c.a) || placed.has(c.b)) continue;
    const members = take([c.a, c.b]);
    if (members.length >= 2)
      groups.push({
        id: `house-${key}`,
        title: `${castNameOf(members[0]!) ?? members[0]} & ${castNameOf(members[1]!) ?? members[1]} — ${c.kind.toLowerCase()}`,
        note: c.note,
        members,
      });
  }
  // 5. Houses and factions — association by the work of their lives.
  const byHouse = new Map<string, NpcId[]>();
  CAST_IDS.forEach((id) => {
    if (placed.has(id) || !alive(id)) return;
    const house = NPC_FACTIONS[id];
    if (!house) return;
    byHouse.set(house, [...(byHouse.get(house) ?? []), id]);
  });
  for (const [house, members] of byHouse) {
    const taken = take(members);
    if (taken.length > 0)
      groups.push({ id: `house-${house}`, title: house, note: "Association by house and work — the tie the harbor knows them by.", members: taken });
  }
  // 6. The unbound.
  const alone = take(CAST_IDS);
  if (alone.length > 0)
    groups.push({
      id: "alone",
      title: "Standing alone — tied to no one here",
      note: "No household, no crew, no house claims them yet. That changes the day a tie is chosen or earned — by them, or by you.",
      members: alone,
    });
  return groups;
}

// ============================================================
// THE FAMILY TREE — the Warden's line and the harbor's houses on
// one page, in its own section, reading the same ties as above.
// ============================================================

export interface FamilyTreeData {
  generations: { gen: number; peak: number | null }[];
  harborFamilies: { title: string; lines: string[] }[];
}

export function familyTreeData(s: GameState): FamilyTreeData {
  const gens = new Map<number, number | null>();
  const note = (gen: number, level: number | null) => {
    const cur = gens.get(gen) ?? null;
    gens.set(gen, cur === null ? level : level === null ? cur : Math.max(cur, level));
  };
  for (const l of s.lineage) {
    const castId = CAST_IDS.find((id) => castNameOf(id) === l.name);
    note(l.generation, castId ? npcLevel(s, castId) : null);
  }
  note(s.generation, wardenLevel(s));
  const shadowKnown = cassianDiscovered(s);
  const harborFamilies: { title: string; lines: string[] }[] = [
    {
      title: "Your line",
      lines: [
        `Generation ${s.generation} holds the seal now: ${s.wardenName || "the Warden"}${s.married ? `, wed to ${castNameOf(s.partnerId as NpcId) ?? "their spouse"}` : s.partnerId ? `, beside ${castNameOf(s.partnerId as NpcId) ?? "their partner"}` : ""}.`,
        "Every name in the tree above was born, lived, and — where the record closes — died inside this run. Heirs inherit the name, the echoes, and the debts of standing; never the person.",
      ],
    },
    {
      title: "The Reyes garret — Ana & Pip",
      lines: [
        "Siblings of the Dockyards. Ana raised Pip more than the docks did; anything that touches one of them lands on both.",
        "Pip stands at the harbor's crossroads — apprentice roads, dock roads, and darker ones all start at that garret door.",
      ],
    },
    {
      title: "The Halloran chair",
      lines: [
        "Vex Halloran holds the Creditor's chair, and the chair, in Vesskar, is a family: everyone it feeds owes it, and everyone it owes fears it.",
        "Vesna, Vex's child, stands in the tree above wherever this run's record placed the birth — the Ledger's blood, growing up inside its arithmetic.",
      ],
    },
    {
      title: "The Grey line — closed",
      lines: [
        "Tammas Grey, the Salt Cells' lifer, is the end of his line inside these walls: no children, no heirs, a branch the harbor closes with respect.",
        "Verity carries his case the way family carries a name — his line ends; his story doesn't, while she keeps arguing it.",
      ],
    },
    {
      title: "The Temple's house",
      lines: [
        "Odessa Rill keeps the bell; Anselm keeps the infirmary; Verity argues for the cells. One house, three kinds of mercy.",
        "Odessa's daughter stands at the edge of the record — the bell knows her better than the harbor does, and the Temple keeps it that way on purpose.",
      ],
    },
    {
      title: "The Guild root",
      lines: [
        "Bartholomew Harrow is the Merchant Guild's patriarch — the Guild is his family business in every sense the harbor uses the word.",
        "Sella factors in his name; Fen walked out of the house with his own book. The harbor counts both as the root's branches, whatever they call themselves.",
      ],
    },
    {
      title: "The Kell line",
      lines: shadowKnown
        ? [
            "Auberon Kell founded the Ledger and drowned, the harbor was told, in the year of the Third Bell — a founder's death with no body the harbor ever saw.",
            "The line runs Kell → the founder's hidden heir → the chair's long shadow. What the investigation earned, the tree may now say: some families in Vesskar are pruned on purpose, and this one pruned itself.",
          ]
        : [
            "Auberon Kell founded the Ledger and drowned before this run began. The harbor traces the line no further — some trees in Vesskar are pruned on purpose, and the shears are not in the record.",
          ],
    },
  ];
  return {
    generations: [...gens.entries()].sort((a, b) => a[0] - b[0]).map(([gen, peak]) => ({ gen, peak })),
    harborFamilies,
  };
}

// ============================================================
// THE DAWN, THIRTIETH TURN — rest pays, the book breathes, the
// yard remembers, and the harbor's opinion of everyone is kept.
// ============================================================

export function processDawn30(
  s: GameState,
  rand: () => number,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  let next = awardXp(s, "dawn", "A dawn survived", 4);
  if (s.fatigue <= 25) next = awardXp(next, "rested", "Well-rested — the mind keeps what the body files", 3);
  let r30 = { ...next.r30 };

  // Regard trail: the relationship book's memory. A snapshot when
  // standing moved, or every third day — six kept per person.
  const trail: Record<string, { day: number; regard: number; why?: string }[]> = { ...r30.regardTrail };
  CAST_IDS.forEach((id) => {
    if (next.dead.includes(id)) return;
    const regard = next.relationships[id] ?? 0;
    const list = trail[id] ?? [];
    const lastT = list[list.length - 1];
    if (!lastT || lastT.regard !== regard || next.day - lastT.day >= 3) {
      // Version 38: every snapshot carries its reason — the latest
      // deed that named them, or the measured drift since the last
      // snapshot. No generic filler.
      const first = (castNameOf(id) ?? "").split(" ")[0]?.toLowerCase() ?? "";
      const mention =
        first.length > 0
          ? [...next.chronicle]
              .reverse()
              .find((c) => `${c.action} ${c.outcome}`.toLowerCase().includes(first))
          : undefined;
      const delta = lastT ? regard - lastT.regard : 0;
      const why = mention
        ? mention.action.slice(0, 200)
        : !lastT
          ? "where things stood when the book first took their measure"
          : delta > 0
            ? `warmed by ${delta} since day ${lastT.day} — small kindnesses and kept faith, added up`
            : delta < 0
              ? `cooled by ${Math.abs(delta)} since day ${lastT.day} — slights and sharp turns, added up`
              : `held steady since day ${lastT.day} — nothing you did moved them either way`;
      trail[id] = [...list, { day: next.day, regard, why }].slice(-6);
    }
  });
  r30 = { ...r30, regardTrail: trail };

  // Wanted bookkeeping: districts drift toward the city's heat and
  // cool on their own; the district you're standing in keeps the
  // sharpest picture.
  const districtHeat: Record<string, number> = { ...r30.districtHeat };
  for (const d of DISTRICTS) {
    const cur = districtHeat[d.id] ?? 0;
    const target = d.id === next.district ? next.heat : Math.floor(next.heat / 2);
    districtHeat[d.id] = clamp(cur + Math.sign(target - cur) * Math.min(6, Math.abs(target - cur)) - (d.id === next.district ? 0 : 4), 0, 100);
  }
  r30 = { ...r30, districtHeat };

  // Lying low doubles the cooling — the harbor forgets a face it
  // never sees twice as fast as one it sees daily.
  if (r30.lyingLow && next.heat > 0) {
    next = { ...next, heat: Math.max(0, next.heat - heatDecayPerDay(next)) };
    r30 = { ...next.r30 };
  }
  // Sanctuary: the book is frozen at the door you walked in with.
  if (next.day <= r30.sanctuaryUntil && next.heat > r30.sanctuaryHeat) {
    next = { ...next, heat: r30.sanctuaryHeat };
    notes.push("Under the Temple's roof, the book stays shut — new pages wait outside the bell's peace.");
  }
  // Posters sharpen while the book is hot, blur while it cools.
  const posterDelta = next.heat >= 60 ? (r30.disguised ? 2 : 4) : next.heat < 30 ? -3 : 0;
  r30 = { ...r30, poster: clamp(r30.poster + posterDelta, 0, 100) };
  // A framed book can be re-opened.
  if (r30.framedId && !r30.frameKnown && next.day > r30.framedDay && rand() < 0.12) {
    const framedId = r30.framedId as NpcId;
    const name = castNameOf(framedId) ?? framedId;
    r30 = { ...r30, frameKnown: true };
    next = { ...next, r30 };
    next = applyEffects(next, { heat: 20, npcs: { [framedId]: -20 } }).state;
    r30 = { ...next.r30, frameKnown: true };
    next = pushNews(next, "A BOOK RE-OPENED", `The Watch re-opens a closed file and finds the seams in it. The pages that were planted on ${name} come home to their planter — with interest, the way the harbor collects everything.`, "against", "warden");
    notes.push(`The frame on ${name} was discovered — +20 heat, and they know whose hand it was.`);
  }
  // Named hunters at the hot tiers.
  if (next.heat >= 60 && next.day - r30.hunterDay >= 3 && rand() < 0.5) {
    r30 = { ...r30, hunterDay: next.day };
    next = { ...next, r30 };
    if (r30.lyingLow || r30.disguised || next.base.level >= 2) {
      notes.push("A hunter named Cutter — Roan's board's darkest name — asked after you in two districts and got shrugs. Your hiding is holding. It will not hold forever at this heat.");
    } else {
      const taken = Math.min(next.gold, 12);
      next = applyEffects(next, { gold: -taken }).state;
      r30 = { ...next.r30, hunterDay: next.r30.hunterDay };
      notes.push(taken > 0
        ? `A bounty hunter called Cutter found your trail at dusk. It cost ${taken} gold in bribes and a broken door to stay free — at this heat, freedom charges rent.`
        : "A bounty hunter called Cutter found your trail at dusk and took your dignity in lieu of coin. Posters this sharp draw professionals.");
    }
  }
  // Attach the dawn's bookkeeping (trail, district heat, poster,
  // sanctuary, hunter) — everything above accumulated into the
  // local r30, and this is where it lands on the state.
  next = { ...next, r30 };

  // Inside teeth: missed meals and proven informing.
  if (next.sentence > 0) {
    let rr = { ...next.r30 };
    if (rr.lastMealDay > 0 && next.day - rr.lastMealDay >= 2) {
      rr = { ...rr, mealsMissed: rr.mealsMissed + 1 };
      next = applyEffects({ ...next, r30: rr }, { health: -3 }).state;
      rr = { ...next.r30 };
      notes.push("Two days without the meal hall — the body pays what the pride saved (−3 health). Inside, eating is a discipline, not a preference.");
    }
    const informedDay = next.flags.filter((f) => f.startsWith("informed_inside_")).pop();
    if (informedDay && !next.flags.includes("informant_known") && rand() < 0.25) {
      next = {
        ...next,
        flags: [...next.flags, "informant_known"],
        r30: { ...next.r30, yard: { lifers: (next.r30.yard.lifers ?? 0) - 8, wolves: (next.r30.yard.wolves ?? 0) - 8, quiet: (next.r30.yard.quiet ?? 0) - 8 } },
      };
      next = applyEffects(next, { health: -4 }).state;
      notes.push("The yard proved the informing by breakfast. The price stops being standing: −4 health, and every table inside cools on you at once.");
    }
    next = { ...next, r30: { ...next.r30 } };
  }
  return { state: next, notes };
}

/** One line for the freeform judge: where the Warden stands in the
 *  round-thirty books — level, wanted, cells, hiding. */
export function round30ContextLine(s: GameState): string {
  if (!s.r30) return "";
  const { level, into, need } = xpToNext(s);
  const eff = effectiveHeat(s);
  const parts = [
    `The Warden is level ${level} (${into}/${need} XP toward ${level + 1}).`,
    `The Watch's book: ${wantedTier(eff).name} — heat ${s.heat}${eff !== s.heat ? `, effectively ${eff}` : ""}.`,
  ];
  if (s.r30.lyingLow) parts.push("They are lying low — deeds earn half XP and the book cools twice as fast.");
  if (s.r30.disguised) parts.push("They are disguised; witnesses remember a coat, not a face.");
  if (s.day <= s.r30.sanctuaryUntil) parts.push("They are under Temple sanctuary; the book is frozen.");
  if (s.sentence > 0)
    parts.push(
      isLifer(s)
        ? `They are serving LIFE in the Salt Cells (scrip ${s.r30.scrip}; yard standing — Lifers ${s.r30.yard.lifers ?? 0}, Wolves ${s.r30.yard.wolves ?? 0}, Quiet ${s.r30.yard.quiet ?? 0}). Escape attempts left this week: ${escapeBudget(s).left}.`
        : `They are serving ${s.sentence} days in the Salt Cells (scrip ${s.r30.scrip}; good-behavior marks ${s.r30.goodBehavior}). Escape attempts left this week: ${escapeBudget(s).left}.`,
    );
  return parts.join(" ");
}

/** The wanted book's decay, stated once for panels and help alike. */
export function wantedDecayText(s: GameState): string {
  const base = heatDecayPerDay(s);
  const total = s.r30?.lyingLow ? base * 2 : base;
  return `The book cools ${total} heat a day${s.r30?.lyingLow ? " while you lie low (doubled)" : ""} — ${base} for the days passing${s.base.level >= 2 ? ", +3 for a proper household muddying your habits" : ""}${s.path === "neutral" ? ", +2 for belonging to no side" : ""}. Every road on this panel is faster; time is merely the free one.`;
}
