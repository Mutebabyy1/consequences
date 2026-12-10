// Round twenty-nine — the Gilded Eel: true percentages, the
// enchanter's bench, the gambling hall and its book, and the wide
// ring of smaller systems the creator's list called for (Arlo's
// thirty + the ten synergy additions, each wired into systems that
// already exist rather than floating beside them).
//
// THE PERCENTAGE LAW (item 10): weapon, armor, speech, stealth, and
// luck are true percentages — shown as percentages, built from
// parts the player can read (base, gear, training, enchantment,
// gem, earned growth), and spent in real resolution rolls: the
// speech check, the self-bout and the pit circuit, the palmed
// chip, the luck that leans on every table. When the Warden levels
// up, each percentage grows by round((cap − current) × 5%) — a tad,
// scaled to where the number already stands, so a beginner's 20%
// leaps and a master's 90% creeps. The math is printed wherever it
// lands.
//
// THE BENCH LAW (item 11): enchantments come in five schools and
// three tiers, cost gold and a material the market honestly sells,
// fail at stated chances (the material is lost; the lesson is not —
// a failure teaches +1 growth), and a tier-three working can come
// up cursed at a stated chance, its gift inverted until the Temple
// cleanses it. Temple-blessed workings (bell silver) and tide
// workings carry their own hooks. Gems encrust: one stone per
// piece, out again at a stated risk. An enchanted piece passed to a
// child or an apprentice becomes an heirloom — named, storied, and
// kept in the family book (S8).
//
// THE HALL LAW (item 9): every game prints its true probability,
// its payout, and the house edge it keeps — in numbers and in plain
// words. The edge is real: over ten thousand seeded plays the house
// wins its cut, and the audit proves it. Winnings and losses run
// through the money ledger like any other coin. A marker from the
// hall is a debt with a due dawn; defaulted markers are sold to the
// round-twelve sharks, whose arithmetic is worse.

import {
CAST,
addJournal,
applyEffects,
type FactionId,
type GameState,
type NpcId,
type R29Bet,
type R29Bout,
type R29Death,
} from "./types";
import { CLASSES, DISTRICTS, itemById } from "./systems";
import { CAST_AGES, pushNews } from "./round8";
import { combatTiers, violenceTaken } from "./round10";
import { npcLevel, npcProwess, wardenLevel } from "./round12";
import { seasonOf } from "./round15";
import { logMoney } from "./round24";
import { currentVillain } from "./round7";

export type R29Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R29Result => ({ state, note });

export const nameOf = (id: string): string =>
  CAST.find((c) => c.id === id)?.name ?? id;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

/** Deterministic small rng (mulberry32) for anything that must deal
 *  the same card twice — the book's daily bouts are dealt from the
 *  day itself, so a re-render never reshuffles the harbor's fights. */
export function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const withR29 = (s: GameState, patch: Partial<GameState["r29"]>): GameState => ({
  ...s,
  r29: { ...s.r29, ...patch },
});

/** Which of the five factions a partner's house belongs to, for the
 *  marriage alliance (S5). Partners whose people stand outside the
 *  five — the Fleet's own, the river, the garret — make personal
 *  alliances instead, and the dawn note says so plainly. */
const PARTNER_FACTIONS: Partial<Record<string, FactionId>> = {
  isolde: "watch",
  yara: "watch",
  tomas: "docks",
  joren: "docks",
  ana: "docks",
  sella: "guild",
  harrow: "guild",
  odessa: "temple",
  anselm: "temple",
  verity: "temple",
  vex: "ledger",
  corin: "ledger",
  rook: "ledger",
};

// ================= Item 10 — true percentages =================

export const PCT_IDS = ["weapon", "armor", "speech", "stealth", "luck"] as const;
export type PctId = (typeof PCT_IDS)[number];

export const PCT_CAP: Record<PctId, number> = {
  weapon: 95,
  armor: 95,
  speech: 95,
  stealth: 95,
  luck: 60, // luck is a lean, not a law — it caps lower and says so
};

export const PCT_DEFS: Record<
  PctId,
  { name: string; blurb: string; mentor: NpcId; mentorCraft: string }
> = {
  weapon: {
    name: "Weapon",
    blurb: "Your chance-weighted mastery of the best weapon you carry — it prices your self-bouts, your circuit fights, and every roll where steel answers.",
    mentor: "roan",
    mentorCraft: "Roan Ibarra drills fighters the way he hunts bounties: by the numbers, no poetry.",
  },
  armor: {
    name: "Armor",
    blurb: "How much of what the city throws at you your gear and frame turn aside — it prices your bouts and blunts what lands.",
    mentor: "isolde",
    mentorCraft: "Isolde Brandt teaches stance and coverage like a watch-captain: boring, exact, alive at the end of it.",
  },
  speech: {
    name: "Speech",
    blurb: "Your chance of talking a room, a creditor, or a witness around — it resolves negotiations, marker talks, and every structured parley.",
    mentor: "sella",
    mentorCraft: "Sella Vane teaches speech the way she keeps books: every word is an entry, and entries balance.",
  },
  stealth: {
    name: "Stealth",
    blurb: "How quietly you move through a watched city — it palms chips, walks contraband past tired eyes, and leans on the freeform judge's ear.",
    mentor: "ivo",
    mentorCraft: "Ivo the Eel teaches quiet the way he learned it: one watched door at a time.",
  },
  luck: {
    name: "Luck",
    blurb: "The harbor's lean, made personal. It bends every table in the hall by a few points — never enough to beat the edge, always enough to feel. Caps at 60%: luck is a lean, not a law.",
    mentor: "mara",
    mentorCraft: "Mara Quill teaches luck by teaching its limits — she has buried more lucky men than unlucky ones.",
  },
};

const SKILL_BRANCH = new Map<string, string>();
for (const cls of CLASSES) for (const sk of cls.skills) SKILL_BRANCH.set(sk.id, sk.branch);

function carriedGear(s: GameState): string[] {
  return Object.keys(s.inventory).filter((id) => {
    const it = itemById(id);
    return !!it && !!it.gear && (s.inventory[id] ?? 0) > 0;
  });
}

export function bestWeapon(s: GameState): string {
  let best = "";
  let bestPrice = -1;
  for (const id of carriedGear(s)) {
    const it = itemById(id);
    if (it && it.kind === "Weapon" && it.price > bestPrice) {
      best = id;
      bestPrice = it.price;
    }
  }
  return best;
}

function bestGuardGear(s: GameState): string {
  let best = "";
  let bestPrice = -1;
  for (const id of carriedGear(s)) {
    const it = itemById(id);
    if (it && it.kind !== "Weapon" && it.price > bestPrice) {
      best = id;
      bestPrice = it.price;
    }
  }
  return best;
}

// ================= Item 11 — the enchanter's bench =================

export interface EnchantDef {
  id: string;
  name: string;
  pct: PctId;
  material: string;
  kind: "weapon" | "any";
  blessing: boolean; // worked in bell silver — the Temple's blessing rides in it (S2)
  tide: boolean; // worked from the tide — older, colder, and it keeps hooks in people (S2)
  unlockNote: string; // how the school is discovered, when it is not simply known
}

export const ENCHANTS: EnchantDef[] = [
  { id: "ember", name: "Ember", pct: "weapon", material: "ember_shard", kind: "weapon", blessing: false, tide: false, unlockNote: "" },
  { id: "frost", name: "Frost", pct: "weapon", material: "tide_pearl", kind: "weapon", blessing: false, tide: true, unlockNote: "Learned from Mara Quill (regard 30+) or standing on the Veil Steps — the tide teaches its own." },
  { id: "ward", name: "Ward", pct: "armor", material: "bell_silver", kind: "any", blessing: true, tide: false, unlockNote: "" },
  { id: "tongue", name: "Tongue", pct: "speech", material: "bell_silver", kind: "any", blessing: true, tide: false, unlockNote: "Learned from Sella Vane (regard 30+) — she sells the words; the silver is your own." },
  { id: "shadow", name: "Shadow", pct: "stealth", material: "tide_pearl", kind: "any", blessing: false, tide: true, unlockNote: "Learned from Ivo the Eel (regard 20+) — he does not teach it twice." },
];

export const ENCHANT_TIER_BONUS = [0, 4, 8, 13];
export const ENCHANT_COST = [0, 25, 55, 110];
export const ENCHANT_FAIL = [0, 0, 0.15, 0.25];
export const ENCHANT_CURSE = [0, 0, 0, 0.12]; // tier-three only; tide workings +5 points

export function enchantKnown(s: GameState, schoolId: string): boolean {
  switch (schoolId) {
    case "frost":
      return (s.relationships.mara ?? 0) >= 30 || s.visited.includes("veil");
    case "tongue":
      return (s.relationships.sella ?? 0) >= 30;
    case "shadow":
      return (s.relationships.ivo ?? 0) >= 20;
    default:
      return true;
  }
}

export const GEMS: Record<string, { pct: PctId; bonus: number }> = {
  rough_ruby: { pct: "weapon", bonus: 5 },
  rough_sapphire: { pct: "armor", bonus: 5 },
  rough_emerald: { pct: "speech", bonus: 5 },
  rough_opal: { pct: "stealth", bonus: 5 },
  rough_topaz: { pct: "luck", bonus: 4 },
};

/** What one carried piece lends one percentage: its enchantment and
 *  its stone, each read honestly — a cursed working gives back less
 *  than nothing. */
export function pieceBonus(s: GameState, itemId: string, pct: PctId): { enchant: number; gem: number } {
  let enchant = 0;
  const e = s.r29.enchants[itemId];
  if (e) {
    const def = ENCHANTS.find((x) => x.id === e.school);
    if (def && def.pct === pct) {
      const raw = ENCHANT_TIER_BONUS[e.tier] ?? 0;
      enchant = e.cursed ? -Math.ceil(raw / 2) : raw;
    }
  }
  let gem = 0;
  const g = s.r29.gems[itemId];
  if (g && GEMS[g] && GEMS[g].pct === pct) gem = GEMS[g].bonus;
  return { enchant, gem };
}

export interface PctParts {
  base: number;
  gear: number;
  training: number;
  enchant: number;
  gem: number;
  growth: number;
  streak: number;
  fatigue: number;
  total: number;
}

/** The whole arithmetic of one percentage, part by part — the panel
 *  prints this, the judge reads it, and the rolls spend the total. */
export function pctParts(s: GameState, id: PctId): PctParts {
  const tiers = combatTiers(s.skills);
  const growth = s.r29.growth[id] ?? 0;
  const tired = s.fatigue >= 60 ? -6 : s.fatigue >= 40 ? -3 : 0;
  let base = 0;
  let gear = 0;
  let training = 0;
  let piece = { enchant: 0, gem: 0 };
  if (id === "weapon") {
    base = 16;
    const w = bestWeapon(s);
    if (w) {
      gear = clamp(Math.round((itemById(w)?.price ?? 0) * 0.5), 4, 30);
      piece = pieceBonus(s, w, id);
    }
    training = (tiers.brawl + tiers.shot) * 4;
  } else if (id === "armor") {
    base = 12;
    const g = bestGuardGear(s);
    if (g) {
      gear = clamp(Math.round((itemById(g)?.price ?? 0) * 0.3), 0, 15);
      piece = pieceBonus(s, g, id);
    }
    training = tiers.tough * 7;
  } else if (id === "speech") {
    base = 20 + Math.round(s.reputation * 0.25);
    training =
      s.skills.filter((sk) => ["Silver", "Crowd"].includes(SKILL_BRANCH.get(sk) ?? "")).length * 3;
    const g = bestGuardGear(s);
    if (g) piece = pieceBonus(s, g, id);
  } else if (id === "stealth") {
    base = 15;
    training =
      s.skills.filter((sk) => SKILL_BRANCH.get(sk) === "Night").length * 4 +
      Math.floor(tiers.shot / 2) * 2;
    const g = bestGuardGear(s);
    if (g) piece = pieceBonus(s, g, id);
  } else {
    base = 10 + Math.max(0, Math.round(s.karma * 0.05));
    const g = bestGuardGear(s);
    if (g) piece = pieceBonus(s, g, id);
  }
  const streak = id === "luck" && s.r29.streak >= 3 ? 2 : 0;
  const fatigue = id === "weapon" || id === "speech" ? tired : 0;
  const total = clamp(
    Math.round(base + gear + training + piece.enchant + piece.gem + growth + streak + fatigue),
    1,
    PCT_CAP[id],
  );
  return { base, gear, training, enchant: piece.enchant, gem: piece.gem, growth, streak, fatigue, total };
}

export function pctTotal(s: GameState, id: PctId): number {
  return pctParts(s, id).total;
}

/** The level-up increment for a percentage standing at `current`:
 *  round((cap − current) × 5%), never less than 1, never more than
 *  4 — growth diminishes as mastery grows, and the panel shows it. */
export function pctGrowthFor(id: PctId, current: number): number {
  return clamp(Math.round((PCT_CAP[id] - current) * 0.05), 1, 4);
}

/** A speech resolution: the percentage against a difficulty. The
 *  chance is the percentage slid by the room's hardness, floored and
 *  capped so no tongue is ever a certainty or a joke. */
export function speechChance(s: GameState, difficulty: number): number {
  return clamp(pctTotal(s, "speech") + 50 - difficulty, 5, 95);
}
export function speechCheck(
  s: GameState,
  difficulty: number,
  rand: () => number = Math.random,
): boolean {
  return rand() * 100 < speechChance(s, difficulty);
}

/** Drill one percentage with its named mentor (idea 12: mentors are
 *  people, and a mentor who respects you teaches cheaper and
 *  deeper). One drilling per percentage per three days. */
export function trainPct(s: GameState, id: PctId): R29Result {
  const def = PCT_DEFS[id];
  const last = s.r29.trainedDay[id] ?? -99;
  if (s.day - last < 3) {
    return done(s, `${def.mentorCraft.split(":")[0]} — ${nameOf(def.mentor)} has drilled you recently. A percentage grows by practice between lessons, not by stacking them. Come back in ${3 - (s.day - last)} day${3 - (s.day - last) === 1 ? "" : "s"}.`);
  }
  const friendly = (s.relationships[def.mentor] ?? 0) >= 30;
  const cost = friendly ? 8 : 12;
  if (s.gold < cost) {
    return done(s, `A drilling with ${nameOf(def.mentor)} costs ${cost} gold${friendly ? " at the friend's rate" : ""}. Your purse holds ${s.gold}.`);
  }
  const before = pctTotal(s, id);
  const gain = pctGrowthFor(id, before) + (friendly ? 1 : 0);
  let cur = applyEffects(s, { gold: -cost }).state;
  cur = withR29(cur, {
    growth: { ...cur.r29.growth, [id]: (cur.r29.growth[id] ?? 0) + gain },
    trainedDay: { ...cur.r29.trainedDay, [id]: s.day },
  });
  const after = pctTotal(cur, id);
  return done(
    cur,
    `${nameOf(def.mentor)} drills your ${def.name.toLowerCase()} for a day — ${def.mentorCraft} The arithmetic, in the open: at ${before}%, a drilling adds round((${PCT_CAP[id]} − ${before}) × 5%) = ${pctGrowthFor(id, before)}${friendly ? ", and a mentor's regard adds 1 more" : ""}. ${def.name} now stands at ${after}%.`,
  );
}

// ---------- The bench: work a piece ----------

export function enchantItem(
  s: GameState,
  itemId: string,
  schoolId: string,
  rand: () => number = Math.random,
): R29Result {
  const item = itemById(itemId);
  const def = ENCHANTS.find((e) => e.id === schoolId);
  if (!item || !def) return done(s, "The bench-keeper shakes her head — that working is not one she knows.");
  if (!item.gear || (s.inventory[itemId] ?? 0) < 1) {
    return done(s, `You are not carrying ${item.name}. The bench works what is laid on it, not what is remembered fondly.`);
  }
  if (!enchantKnown(s, schoolId)) {
    return done(s, `The ${def.name} working is not known to you yet. ${def.unlockNote}`);
  }
  if (def.kind === "weapon" && item.kind !== "Weapon") {
    return done(s, `The ${def.name} working bites only into a weapon's edge. ${item.name} has no edge to give it.`);
  }
  const existing = s.r29.enchants[itemId];
  const tier = existing && existing.school === schoolId ? existing.tier + 1 : 1;
  if (tier > 3) {
    return done(s, `${item.name} already carries the ${def.name} working at its third and final tier. Steel, like people, can only be asked so much.`);
  }
  const cost = ENCHANT_COST[tier] ?? 0;
  const mat = itemById(def.material);
  if ((s.inventory[def.material] ?? 0) < 1) {
    return done(s, `The ${def.name} working drinks ${mat?.name ?? def.material} — one, whole. Kasper stocks it at the Night Market for ${mat?.price ?? 0} gold. The bench does not work on promises.`);
  }
  if (s.gold < cost) {
    return done(s, `Tier ${tier} of the ${def.name} working costs ${cost} gold at the bench. Your purse holds ${s.gold}.`);
  }
  let cur = applyEffects(s, { gold: -cost, items: { [def.material]: -1 } }).state;
  const failP = ENCHANT_FAIL[tier] ?? 0;
  if (rand() < failP) {
    // A failure teaches: the percentage behind the school grows by 1.
    cur = withR29(cur, {
      growth: { ...cur.r29.growth, [def.pct]: (cur.r29.growth[def.pct] ?? 0) + 1 },
    });
    return done(
      cur,
      `The ${def.name} working fails at tier ${tier} — the ${mat?.name ?? "material"} flashes, the steel rejects it, and the bench-keeper sweeps the ash into her palm without apology. The material is gone; the ${cost} gold bought the attempt, not the outcome. But your hands were in the fire too: your ${PCT_DEFS[def.pct].name} grows by 1 from the lesson. (${Math.round(failP * 100)}% failure at this tier — it was printed on the bench before you paid.)`,
    );
  }
  const curseP = (ENCHANT_CURSE[tier] ?? 0) + (def.tide && tier === 3 ? 0.05 : 0);
  const cursed = tier === 3 && rand() < curseP;
  cur = withR29(cur, {
    enchants: { ...cur.r29.enchants, [itemId]: { school: schoolId, tier, cursed } },
  });
  if (def.blessing) {
    cur = applyEffects(cur, { factions: { temple: 2 } }).state;
  }
  if (def.tide) {
    cur = applyEffects(cur, { heat: 3 }).state;
  }
  // S7: a first working laid on a piece while partnered is a gift
  // the harbor notices — the partner hears of it before supper.
  if (!existing && s.partnerId && CAST.some((c) => c.id === s.partnerId)) {
    cur = applyEffects(cur, {
      npcs: { [s.partnerId]: 3 } as Partial<Record<NpcId, number>>,
    }).state;
  }
  const bonus = ENCHANT_TIER_BONUS[tier] ?? 0;
  if (cursed) {
    return done(
      cur,
      `The ${def.name} working takes — and turns. ${item.name} now carries ${def.name} III, but the gift is inverted: −${Math.ceil(bonus / 2)}% to your ${PCT_DEFS[def.pct].name} where +${bonus}% was promised. A tier-three working carries a ${Math.round(curseP * 100)}% chance of exactly this, and the bench-keeper does not pretend surprise. The Temple can cleanse it for 20 gold — bell silver remembers what it was poured for.`,
    );
  }
  return done(
    cur,
    `The ${def.name} working settles into ${item.name} at tier ${tier}: +${bonus}% to your ${PCT_DEFS[def.pct].name} while you carry it${def.blessing ? ". The bell silver hums, very slightly, when the real bell rings — the Temple's blessing rides in the metal, and the Temple notes the courtesy (+2 standing)" : ""}${def.tide ? ". The tide working leaves the harbor's own hook in the bargain: the Watch heard about the cold metal (+3 heat)" : ""}.`,
  );
}

export function stripEnchant(s: GameState, itemId: string): R29Result {
  const item = itemById(itemId);
  const e = s.r29.enchants[itemId];
  if (!item || !e) return done(s, `${item?.name ?? "That piece"} carries no working to strip.`);
  if (s.gold < 15) return done(s, "Stripping a working costs 15 gold — the bench-keeper's time, and the acids are not free.");
  let cur = applyEffects(s, { gold: -15 }).state;
  const enchants = { ...cur.r29.enchants };
  delete enchants[itemId];
  cur = withR29(cur, { enchants });
  return done(cur, `The ${ENCHANTS.find((x) => x.id === e.school)?.name ?? ""} working is stripped from ${item.name} in acid and patience. The steel is plain again${s.r29.gems[itemId] ? ", and its stone sits untouched in the setting" : ""}. What was spent on the working is spent — stripping returns the piece, never the price.`);
}

export function cleanseItem(s: GameState, itemId: string): R29Result {
  const item = itemById(itemId);
  const e = s.r29.enchants[itemId];
  if (!item || !e?.cursed) return done(s, `${item?.name ?? "That piece"} carries no curse to cleanse.`);
  if (s.gold < 20) return done(s, "The Temple cleanses a turned working for 20 gold, in bell silver and patience.");
  let cur = applyEffects(s, { gold: -20, factions: { temple: 1 } }).state;
  cur = withR29(cur, { enchants: { ...cur.r29.enchants, [itemId]: { ...e, cursed: false } } });
  return done(cur, `At the Temple, ${item.name} is washed in the bell's own water and left under the bronze until the tone steadies. The curse lifts; the working stands as it was meant to — +${ENCHANT_TIER_BONUS[e.tier] ?? 0}% again, and the Temple remembers who came to them with it.`);
}

export function socketGem(s: GameState, itemId: string, gemId: string): R29Result {
  const item = itemById(itemId);
  const gemDef = GEMS[gemId];
  if (!item || !gemDef) return done(s, "The bench-keeper shakes her head — that stone is not one she sets.");
  if (!item.gear || (s.inventory[itemId] ?? 0) < 1) return done(s, `You are not carrying ${item.name}.`);
  if ((s.inventory[gemId] ?? 0) < 1) return done(s, `You hold no ${itemById(gemId)?.name ?? "such stone"} to set. Kasper stocks rough stones at the Night Market.`);
  if (s.r29.gems[itemId]) {
    return done(s, `${item.name} already carries a stone in its setting — one stone per piece. Draw the old one first, at the stated risk.`);
  }
  let cur = applyEffects(s, { items: { [gemId]: -1 } }).state;
  cur = withR29(cur, { gems: { ...cur.r29.gems, [itemId]: gemId } });
  return done(cur, `${itemById(gemId)?.name} is encrusted into ${item.name} — cut, seated, and pinned by hands that have buried better jewelers. While you carry the piece: +${gemDef.bonus}% to your ${PCT_DEFS[gemDef.pct].name}.`);
}

export function unsocketGem(s: GameState, itemId: string, rand: () => number = Math.random): R29Result {
  const item = itemById(itemId);
  const gemId = s.r29.gems[itemId];
  if (!item || !gemId) return done(s, `${item?.name ?? "That piece"} holds no stone to draw.`);
  let cur = s;
  const gems = { ...cur.r29.gems };
  delete gems[itemId];
  cur = withR29(cur, { gems });
  if (rand() < 0.5) {
    cur = applyEffects(cur, { items: { [gemId]: 1 } }).state;
    return done(cur, `The ${itemById(gemId)?.name} comes out of ${item.name} whole — the setting sighs and lets it go. It is back in your pack. (The draw is a coin's toss, and the bench said so before she reached for the pliers.)`);
  }
  return done(cur, `Halfway out, the ${itemById(gemId)?.name} cracks along a flaw nobody could see — the setting keeps the pieces, and the pieces are worth nothing. Drawing a stone is a coin's toss; the bench printed the odds on the wall.`);
}

/** S8 — an enchanted piece, passed down, becomes an heirloom: it
 *  leaves your hand, takes a name, and enters the family book. */
const HEIRLOOM_NAMES: Record<string, string> = {
  ember: "Ember's Answer",
  frost: "The Cold Inheritance",
  ward: "The Bell's Promise",
  tongue: "The Silver Word",
  shadow: "What the Tide Lent",
};

export function makeHeirloom(s: GameState, itemId: string, holder: string): R29Result {
  const item = itemById(itemId);
  const e = s.r29.enchants[itemId];
  if (!item || !e) return done(s, "An heirloom must first be a worked piece — plain steel is just a gift. Enchant it at the bench, then give it a name and a hand to pass to.");
  if ((s.inventory[itemId] ?? 0) < 1) return done(s, `You are not carrying ${item.name}.`);
  if (s.r29.heirloom) return done(s, `${s.r29.heirloom.name} already carries the line's name. A family keeps one named heirloom at a time — the book has room for one legend per generation.`);
  let holderName = "";
  let cur = applyEffects(s, { items: { [itemId]: -1 } }).state;
  const enchants = { ...cur.r29.enchants };
  delete enchants[itemId];
  const gems = { ...cur.r29.gems };
  delete gems[itemId];
  cur = withR29(cur, { enchants, gems });
  if (holder.startsWith("child:")) {
    const child = cur.children.find((c) => c.id === holder.slice(6));
    if (!child || !child.alive || child.ageYears < 16) {
      return done(s, "An heirloom passes to grown hands — a child still growing gets gifts, not legends.");
    }
    holderName = child.name || "your child";
    cur = {
      ...cur,
      children: cur.children.map((c) =>
        c.id === child.id
          ? { ...c, regard: clamp(c.regard + 10, -100, 100), loyalty: clamp(c.loyalty + 10, 0, 100) }
          : c,
      ),
    };
  } else if (holder === "pip") {
    if (!cur.r27.apprentice && cur.r27.apprenticeEnd !== "loyal" && cur.r27.apprenticeEnd !== "surpassing") {
      return done(s, "Pip is not your apprentice — an heirloom passes along a line, and the teaching line is the one Pip stands in.");
    }
    holderName = "Pip";
    cur = applyEffects(cur, { npcs: { pip: 8 } as Partial<Record<NpcId, number>> }).state;
  } else {
    return done(s, "Name the hand it passes to: a grown child of your line, or your apprentice.");
  }
  const name = HEIRLOOM_NAMES[e.school] ?? "The Named Piece";
  const history = `${item.name}, worked with the ${ENCHANTS.find((x) => x.id === e.school)?.name ?? ""} enchantment at tier ${e.tier} in the Gilded Eel's back room, carried by ${cur.wardenName || "the Warden"}, and passed to ${holderName} on day ${cur.day} of the harbor's reckoning.`;
  cur = withR29(cur, { heirloom: { itemId, name, history, holder: holderName } });
  cur = addJournal(cur, `An heirloom: ${name}`, history + " Steel forgets nothing you teach it. Neither, in the end, do children.");
  return done(cur, `${item.name} passes out of your hand and into the family book as ${name} — ${holderName} takes it with both hands and the particular silence of someone who understands they have just been handed a story they now have to deserve. It is recorded in the Codex with its history, and it will outlive everyone currently arguing about it.`);
}

// ================= Item 9 — the Gilded Eel, its tables =================

export const STAKE_MIN = 5;
export const STAKE_MAX = 100;

export interface GameOdds {
  p: number; // true win probability
  pay: number; // total-return multiplier on a win
  edge: number; // the house's cut of turnover, 0..1
  plain: string; // the same truth in plain words
}

const oddsOf = (p: number, pay: number, plain: string): GameOdds => ({
  p,
  pay,
  edge: Math.round((1 - p * pay) * 1000) / 1000,
  plain,
});

export function diceOdds(pick: string): GameOdds {
  if (pick === "seven")
    return oddsOf(6 / 36, 5.2, "Exactly seven comes up 6 times in 36 throws — about 1 in 6. The table pays 5.2 for every 1 staked, so the house keeps about 13% of all money bet here over time.");
  return oddsOf(15 / 36, 2.2, "Over seven (and under seven) each come up 15 times in 36 throws — about 5 in 12. The table pays 2.2 for every 1 staked, so the house keeps about 8% of all money bet here over time.");
}

export function wheelOdds(pick: string): GameOdds {
  if (pick === "bell")
    return oddsOf(1 / 13, 11, "The bell pocket is 1 of 13 — the wheel lands it about 1 spin in 13. It pays 11 for every 1 staked, so the house keeps about 15% of bell money over time.");
  return oddsOf(6 / 13, 2.0, "Red and black hold 6 pockets each of 13 — just under half the wheel. They pay 2 for every 1 staked, so the house keeps about 8% of color money over time.");
}

export function cardsOdds(): GameOdds {
  return oddsOf(6 / 13, 1.95, "You and the house each draw from the same ranks. You win a little under half the hands — ties go to the house, and that rule is the edge: about 10% of all money bet here, over time.");
}

function settleWager(
  s: GameState,
  stake: number,
  pay: number,
  won: boolean,
  what: string,
): R29Result {
  const ret = won ? Math.floor(stake * pay) : 0;
  const net = ret - stake;
  let cur = applyEffects(s, { gold: net }).state;
  cur = logMoney(cur, "Gambling", net);
  const profit = Math.max(0, net);
  cur = withR29(cur, {
    hallWon: cur.r29.hallWon + profit,
    hallLost: cur.r29.hallLost + Math.max(0, -net),
    biggestWin: Math.max(cur.r29.biggestWin, profit),
    streak: won ? Math.max(0, cur.r29.streak) + 1 : -Math.max(0, -cur.r29.streak) - 1,
  });
  if (profit >= 150) {
    cur = applyEffects(cur, { heat: 4 }).state;
    cur = pushNews(cur, "Loud money at the Gilded Eel", `${cur.wardenName || "The Warden"} walked out of the Eel ${profit} gold heavier in one sitting, and the whole harbor heard the counting. The Watch counts loud money too: heat +4.`, "plain", "harbor");
  }
  if (s.partnerId && Math.abs(net) >= 60 && CAST.some((c) => c.id === s.partnerId)) {
    cur = applyEffects(cur, {
      npcs: { [s.partnerId]: net > 0 ? 2 : -2 } as Partial<Record<NpcId, number>>,
    }).state;
  }
  return done(
    cur,
    won
      ? `${what} The table pays out ${ret} gold on your ${stake} — ${profit} of it clear profit, counted in the open where everyone can watch you have it.`
      : `${what} The ${stake} gold goes the way of most gold at the Eel: across the felt, into the house's drawer, without a sound.`,
  );
}

function stakeCheck(s: GameState, stake: number): string | null {
  const bet = Math.floor(stake);
  if (bet < STAKE_MIN) return `The Eel's tables start at ${STAKE_MIN} gold — smaller money insults the felt.`;
  if (bet > STAKE_MAX) return `The house caps a single wager at ${STAKE_MAX} gold. Even the Eel has seen what bigger numbers do to a room.`;
  if (s.gold < bet) return `Your purse holds ${s.gold} gold. The tables do not take intentions — but the marker desk, behind you, takes signatures.`;
  return null;
}

const luckLean = (s: GameState) => clamp((pctTotal(s, "luck") - 25) * 0.0008, -0.03, 0.03);

export function playDice(
  s: GameState,
  stake: number,
  pick: "over" | "under" | "seven",
  rand: () => number = Math.random,
): R29Result {
  const bad = stakeCheck(s, stake);
  if (bad) return done(s, bad);
  const bet = Math.floor(stake);
  const o = diceOdds(pick);
  const won = rand() < o.p + luckLean(s);
  const totals = { over: [8, 9, 10, 11, 12], under: [2, 3, 4, 5, 6], seven: [7] } as const;
  const losers = [2, 5, 7, 9, 12].filter((t) =>
    pick === "seven" ? t !== 7 : pick === "over" ? t <= 7 : t >= 7,
  );
  const total = won
    ? totals[pick][Math.floor(rand() * totals[pick].length)] ?? 7
    : losers[Math.floor(rand() * losers.length)] ?? 7;
  return settleWager(s, bet, o.pay, won, `Two dice, bone and honest: they come up ${total}. You called ${pick === "seven" ? "exactly seven" : pick + " seven"}.`);
}

export function playWheel(
  s: GameState,
  stake: number,
  pick: "red" | "black" | "bell",
  rand: () => number = Math.random,
): R29Result {
  // Bell Day's charity spin: once per festival, the wheel turns free.
  const freeSpin = stake === 0 && s.r27.bellPending;
  if (freeSpin && s.flags.includes(`eel_bellspin_d${s.day}`)) {
    return done(s, "The charity spin is once per Bell Day — the wheel remembers a generous house, and so does the crowd. Stake real gold or come back next festival.");
  }
  if (!freeSpin) {
    const bad = stakeCheck(s, stake);
    if (bad) return done(s, bad);
  }
  const bet = freeSpin ? 10 : Math.floor(stake);
  const o = wheelOdds(pick);
  const won = rand() < o.p + luckLean(s);
  if (freeSpin) {
    let cur = applyEffects(s, { flags: [`eel_bellspin_d${s.day}`] }).state;
    if (won) {
      const ret = Math.floor(bet * o.pay * 0.5);
      cur = applyEffects(cur, { gold: ret }).state;
      cur = logMoney(cur, "Gambling", ret);
      return done(cur, `Bell Day's charity spin: the wheel stops on ${pick}, and the house pays the festival rate — ${ret} gold on a spin that cost you nothing. The crowd approves of the theater and, briefly, of you.`);
    }
    return done(cur, `Bell Day's charity spin: the wheel walks past ${pick} and stops elsewhere. It cost nothing but the moment, which is the festival's whole theology.`);
  }
  const pocket = won
    ? pick === "bell"
      ? "the bell pocket itself, bronze on bronze"
      : `a ${pick} pocket`
    : pick === "bell"
      ? "an ordinary pocket, nowhere near the bell"
      : `the ${pick === "red" ? "black" : "red"} run, with the bell pocket grinning between them`;
  return settleWager(s, bet, o.pay, won, `The wheel turns, slows, argues with itself, and settles on ${pocket}. You backed ${pick}.`);
}

export function playCards(
  s: GameState,
  stake: number,
  rand: () => number = Math.random,
): R29Result {
  const bad = stakeCheck(s, stake);
  if (bad) return done(s, bad);
  const bet = Math.floor(stake);
  const o = cardsOdds();
  const won = rand() < o.p + luckLean(s);
  const mine = won ? 9 + Math.floor(rand() * 6) : 2 + Math.floor(rand() * 8);
  const theirs = won ? 2 + Math.floor(rand() * Math.max(1, mine - 2)) : mine + Math.floor(rand() * 4);
  const name = (v: number) => (v >= 14 ? "the Bell card" : v >= 13 ? "the Creditor" : v >= 12 ? "the Captain" : v >= 11 ? "the Knife" : `a ${v}`);
  return settleWager(
    s,
    bet,
    o.pay,
    won,
    `Harbor cards, one apiece, face up the way the Eel insists: yours is ${name(mine)}, the house shows ${name(theirs)}.${theirs === mine ? " A tie — and ties belong to the house; it says so over the door, in letters nobody reads until now." : ""}`,
  );
}

/** The self-bout (idea 8 + S1's door): you are the fighter and the
 *  bet at once, and your own percentages price the chance. */
export function hallBoutWinChance(s: GameState): number {
  let p =
    0.3 +
    (pctTotal(s, "weapon") - 40) * 0.006 +
    (pctTotal(s, "armor") - 40) * 0.003 +
    (s.power - 40) * 0.002;
  if (Object.values(s.r29.roles).includes("muscle")) p += 0.04;
  return clamp(p, 0.12, 0.86);
}

export function hallBout(
  s: GameState,
  stake: number,
  rand: () => number = Math.random,
): R29Result {
  const boutsToday = s.flags.filter((f) => f.startsWith(`hallbout_d${s.day}_`)).length;
  if (boutsToday >= 3)
    return done(s, "Three self-bouts a day is the Eel's limit — the chalk circle needs fresh blood tomorrow, and yours needs the night to remember its shape.");
  const bad = stakeCheck(s, stake);
  if (bad) return done(s, bad);
  s = { ...s, flags: [...s.flags, `hallbout_d${s.day}_${boutsToday}`] };
  const bet = Math.floor(stake);
  const p = hallBoutWinChance(s);
  const won = rand() < p + luckLean(s);
  if (won) {
    return settleWager(s, bet, 1.9, true, `You step into the chalk circle yourself — the house priced you at ${Math.round(p * 100)}% on your own percentages, and the percentages were right.`);
  }
  const hurt = violenceTaken(Math.round(10 + rand() * 8) + (s.weather === "storm" ? 4 : 0), s.skills);
  let cur = applyEffects(s, { health: -hurt }).state;
  const res = settleWager(cur, bet, 1.9, false, `You step into the chalk circle yourself — the house priced you at ${Math.round(p * 100)}%, and the other fighter had read the same book. The bout costs you ${hurt} Health${s.weather === "storm" ? ", and the storm-light through the shutters did nobody's eyes any favors" : ""}.`);
  return res;
}

/** S1 — the pit circuit: a ladder you climb with your own body,
 *  three tiers, purses rising, once a day. */
export const CIRCUIT = [
  { tier: 1, name: "The Salt Circuit", opp: 45, purse: 45, entry: 10 },
  { tier: 2, name: "The Bell Circuit", opp: 63, purse: 70, entry: 10 },
  { tier: 3, name: "The Creditor's Circuit", opp: 81, purse: 95, entry: 10 },
];

export function circuitFight(s: GameState, rand: () => number = Math.random): R29Result {
  if (s.flags.includes(`circuit_d${s.day}`)) {
    return done(s, "The circuit books one fight a day — the crowd wants fresh damage tomorrow, and the chalk needs sweeping. Your body agrees with both points.");
  }
  const tier = CIRCUIT[s.r29.circuitTier] ?? CIRCUIT[0];
  if (!tier) return done(s, "The circuit is closed.");
  if (s.gold < tier.entry) return done(s, `The ${tier.name} takes a ${tier.entry}-gold entry. Your purse holds ${s.gold}.`);
  let cur = applyEffects(s, { gold: -tier.entry, flags: [`circuit_d${s.day}`] }).state;
  cur = logMoney(cur, "Gambling", -tier.entry);
  const p = clamp(
    0.5 + (s.power + pctTotal(cur, "weapon") * 0.3 - tier.opp) * 0.008,
    0.1,
    0.9,
  );
  if (rand() < p) {
    cur = applyEffects(cur, { gold: tier.purse, reputation: 2 }).state;
    cur = logMoney(cur, "Gambling", tier.purse);
    const nextTier = Math.min(3, cur.r29.circuitTier + (cur.r29.circuitTier < 3 ? 1 : 0));
    cur = withR29(cur, { circuitWins: cur.r29.circuitWins + 1, circuitTier: nextTier });
    if (tier.tier === 3) {
      cur = pushNews(cur, "A champion at the Creditor's Circuit", `${cur.wardenName || "The Warden"} took the top purse at the pits under the Gull's floor — ${tier.purse} gold, in the open, with the harbor watching.`, "plain", "harbor");
    }
    return done(cur, `The ${tier.name}: your opponent was priced at ${tier.opp} to your measure, and the fight went the way the percentages leaned (${Math.round(p * 100)}%). The purse is ${tier.purse} gold${tier.tier < 3 ? `, and the next circuit opens to you — the ${CIRCUIT[tier.tier]?.name}` : ", and the top of the ladder is yours to defend"}.`);
  }
  const hurt = violenceTaken(Math.round(8 + tier.tier * 4 + rand() * 6), s.skills);
  cur = applyEffects(cur, { health: -hurt }).state;
  return done(cur, `The ${tier.name} teaches at −${hurt} Health: their champion was priced at ${tier.opp}, your chance stood at ${Math.round(p * 100)}%, and the chalk circle keeps its own arithmetic. The entry is gone; the tier waits for you tomorrow.`);
}

// ---------- The marker desk: hall debt, and where it goes when it sours ----------

export function takeMarker(s: GameState): R29Result {
  if (s.r29.hallDebt > 0) return done(s, "You already hold a marker. The desk lends against one signature at a time — the second signature is called something else, and it is not a loan.");
  if (s.gold >= 40) return done(s, "The marker desk is for empty pockets. Yours is not empty — the desk-keeper can hear it from here.");
  let cur = applyEffects(s, { gold: 50 }).state;
  cur = logMoney(cur, "Gambling", 50);
  cur = withR29(cur, { hallDebt: 65, hallDebtDue: s.day + 4, hallDebtStage: 0 });
  return done(cur, "Fifty gold, counted fast, against your mark: 65 owed in four dawns. The hall charges 30% for the speed and the silence — the bank charges less and asks more. The desk-keeper writes the due day on the marker in a hand you could read across the room.");
}

export function payMarker(s: GameState): R29Result {
  const owed = s.r29.hallDebt;
  if (owed <= 0) return done(s, "You owe the hall nothing. The desk-keeper nods the nod reserved for people whose signatures are worth money.");
  if (s.gold < owed) return done(s, `The marker reads ${owed} gold, all of it — the hall does not take part-payment on a signature. You hold ${s.gold}.`);
  let cur = applyEffects(s, { gold: -owed }).state;
  cur = logMoney(cur, "Gambling", -owed);
  cur = withR29(cur, { hallDebt: 0, hallDebtDue: 0, hallDebtStage: 0 });
  return done(cur, `Marker settled: ${owed} gold, and the desk-keeper burns the paper in front of you, which at the Eel is a sacrament. The harbor notes that you settle — it is a reputation that spends everywhere.`);
}

export function payMarkerWithGem(s: GameState, gemId: string): R29Result {
  const owed = s.r29.hallDebt;
  if (owed <= 0) return done(s, "You owe the hall nothing to pay against.");
  const gem = itemById(gemId);
  if (!gem || !GEMS[gemId] || (s.inventory[gemId] ?? 0) < 1) {
    return done(s, "Name a rough stone you actually hold — the desk prices stones it can see.");
  }
  let cur = applyEffects(s, { items: { [gemId]: -1 } }).state;
  const left = Math.max(0, owed - gem.price);
  cur = withR29(cur, { hallDebt: left, hallDebtDue: left === 0 ? 0 : cur.r29.hallDebtDue, hallDebtStage: left === 0 ? 0 : cur.r29.hallDebtStage });
  return done(cur, `The desk-keeper holds the ${gem.name} to the lamp, nods once, and strikes ${gem.price} gold off the marker. ${left > 0 ? `${left} gold still stands against your name.` : "The marker is burned. Stones are honest money at the Eel — they cannot argue about what they are worth."}`);
}

export function talkMarkerDown(s: GameState, rand: () => number = Math.random): R29Result {
  const owed = s.r29.hallDebt;
  if (owed <= 0) return done(s, "There is no marker to talk down. The desk-keeper respects the attempt anyway — it is the house's favorite genre.");
  if (s.flags.includes(`marker_talked_${s.r29.hallDebtDue}`)) {
    return done(s, "You have already made your speech about this marker. The desk-keeper heard it, weighed it, and filed it under weather.");
  }
  let cur = applyEffects(s, { flags: [`marker_talked_${s.r29.hallDebtDue}`] }).state;
  const chance = speechChance(cur, 70);
  if (speechCheck(cur, 70, rand)) {
    const cut = Math.min(20, owed - 5);
    cur = withR29(cur, { hallDebt: owed - cut });
    return done(cur, `You make the case the way Sella taught the city to hear one — the odds stood at ${chance}% on your Speech (${pctTotal(cur, "speech")}%), and the desk-keeper strikes ${cut} gold off the marker rather than argue with a regular. ${owed - cut} still stands.`);
  }
  cur = withR29(cur, { hallDebt: owed + 5 });
  return done(cur, `The speech was good; the desk is better. The odds stood at ${chance}% on your Speech (${pctTotal(cur, "speech")}%), and the desk-keeper adds 5 gold to the marker for the entertainment. The house dislikes being managed, and prices the dislike honestly.`);
}

/** The palmed chip: stealth's petty door at the tables, once a day. */
export function palmChip(s: GameState, rand: () => number = Math.random): R29Result {
  if (s.r29.palmDay === s.day) return done(s, "Once a day is the whole art. A second palm is not stealth; it is a schedule, and schedules get watched.");
  let cur = withR29(s, { palmDay: s.day });
  const st = pctTotal(cur, "stealth");
  if (rand() * 100 < st) {
    const gain = 3 + Math.floor(rand() * 6);
    cur = applyEffects(cur, { gold: gain }).state;
    cur = logMoney(cur, "Gambling", gain);
    return done(cur, `A chip walks — ${gain} gold, off the rail, into the crowd's noise, into your sleeve. Your Stealth stood at ${st}%, and the croupier's eyes were on the wheel, where you had politely put them.`);
  }
  cur = applyEffects(cur, { heat: 6 }).state;
  return done(cur, `The chip does not walk. A hand closes over yours — gently, professionally — and the floor-walker's smile is worse than a shout. Nothing is taken from you but the room's opinion: heat +6, and your Stealth (${st}%) is noted as a number the house will respect more carefully.`);
}

/** The table regular's courtesy game — no house edge, because it is
 *  not the house's game. Once a day, a named regular, a fair roll. */
const REGULARS = ["kasper", "joren", "roan", "mara", "bram", "nessa"] as const;
export function todaysRegular(s: GameState): string {
  return REGULARS[Math.abs(s.day) % REGULARS.length] ?? "kasper";
}
export function regularChallenge(s: GameState, rand: () => number = Math.random): R29Result {
  if (s.r29.regularDay === s.day) return done(s, "The courtesy game is once a day. Regulars protect the ritual the way priests protect feast days — scarcity is what makes it a courtesy.");
  const reg = todaysRegular(s);
  if (s.gold < 10) return done(s, "The courtesy game is 10 gold, even money, no house cut. Your purse cannot cover the courtesy.");
  let cur = withR29(s, { regularDay: s.day });
  const mine = 2 + Math.floor(rand() * 11);
  const theirs = 2 + Math.floor(rand() * 11);
  if (mine >= theirs) {
    cur = applyEffects(cur, { gold: 10, npcs: { [reg]: 2 } as Partial<Record<NpcId, number>> }).state;
    cur = logMoney(cur, "Gambling", 10);
    return done(cur, `${nameOf(reg)} calls the courtesy game: two dice each, ties to the guest, ten gold even money, and the house takes nothing — which is why it is not the house's game. Yours come up ${mine} to their ${theirs}. You win 10 gold and something the tables rarely sell: a regular's regard.`);
  }
  cur = applyEffects(cur, { gold: -10, npcs: { [reg]: -1 } as Partial<Record<NpcId, number>> }).state;
  cur = logMoney(cur, "Gambling", -10);
  return done(cur, `${nameOf(reg)} calls the courtesy game: yours come up ${mine} to their ${theirs}. Ten gold crosses the felt with a nod — even money, no cut, no hard feelings worth the name. The ritual is the point; the gold is how the ritual keeps score.`);
}

// ---------- The betting book ----------

const BOOK_MARGIN = 0.92; // the book keeps 8% inside its prices
const BOOK_MARGIN_SHOCK = 0.86; // when the papers scream, the book runs scared

export function bookOdds(s: GameState, p: number): number {
  const shock = s.r20.marketShock && s.r20.marketShock.untilDay >= s.day;
  const margin = shock ? BOOK_MARGIN_SHOCK : BOOK_MARGIN;
  return Math.max(1.02, Math.round(((1 / clamp(p, 0.05, 0.95)) * margin) * 100) / 100);
}

function fighterProwess(s: GameState, id: string): number {
  return npcProwess(s, id as NpcId);
}

/** A grown child's book-line prowess (S3/S6): their traits, priced
 *  the same way the harbor prices anyone — by what they are. */
export function childProwess(s: GameState, childId: string): number {
  const c = s.children.find((x) => x.id === childId);
  if (!c) return 40;
  let p = 42 + Math.floor(c.loyalty / 6);
  for (const t of c.traits) {
    if (["strong", "commanding", "fearless", "bold", "deft-fingered", "quick"].includes(t)) p += 5;
    if (["gentle", "bookish", "lazy"].includes(t)) p -= 3;
  }
  return clamp(p, 20, 110);
}

export function dealBouts(s: GameState): R29Bout[] {
  const rand = seededRand(s.day * 7919 + 17);
  const pool = CAST.filter(
    (c) => !s.dead.includes(c.id as NpcId) && c.id !== "pip" && c.id !== "cassian",
  ).map((c) => c.id);
  const bouts: R29Bout[] = [];
  const used = new Set<string>();
  const pick = (): string => {
    for (let i = 0; i < 12; i++) {
      const id = pool[Math.floor(rand() * pool.length)] ?? "roan";
      if (!used.has(id)) {
        used.add(id);
        return id;
      }
    }
    return "roan";
  };
  for (let i = 0; i < 2; i++) {
    const a = pick();
    const b = pick();
    let pA = clamp(0.5 + (fighterProwess(s, a) - fighterProwess(s, b)) / 140, 0.15, 0.85);
    if (s.weather === "fog") pA = pA + (0.5 - pA) * 0.25; // fog favors the underdog; the book knows it
    bouts.push({ a: nameOf(a), b: nameOf(b), aId: a, pA: Math.round(pA * 100) / 100 });
  }
  // The third chair at the book: your own grown child, if the line
  // has one standing (S3 — the family in the book, priced honestly).
  const grown = s.children.find((c) => c.alive && c.ageYears >= 16);
  if (grown) {
    const b = pick();
    let pA = clamp(0.5 + (childProwess(s, grown.id) - fighterProwess(s, b)) / 140, 0.15, 0.85);
    if (s.weather === "fog") pA = pA + (0.5 - pA) * 0.25;
    bouts.push({ a: grown.name || "Your child", b: nameOf(b), aId: "", pA: Math.round(pA * 100) / 100 });
  } else {
    const a = pick();
    const b = pick();
    let pA = clamp(0.5 + (fighterProwess(s, a) - fighterProwess(s, b)) / 140, 0.15, 0.85);
    if (s.weather === "fog") pA = pA + (0.5 - pA) * 0.25;
    bouts.push({ a: nameOf(a), b: nameOf(b), aId: a, pA: Math.round(pA * 100) / 100 });
  }
  return bouts;
}

export function placeBoutBet(s: GameState, boutIdx: number, side: "a" | "b", stake: number): R29Result {
  const bad = stakeCheck(s, stake);
  if (bad) return done(s, bad);
  const bout = s.r29.bouts[boutIdx];
  if (!bout) return done(s, "That bout is not on today's card. The book deals a fresh card every dawn.");
  if (s.r29.book.some((b) => b.status === "open" && b.kind === "bout" && b.label === `${bout.a} vs ${bout.b}`)) {
    return done(s, "You already hold a line on that bout. The book takes one position per fight from a name — hedging against yourself is a confession, and the book does not sell confessions.");
  }
  const bet = Math.floor(stake);
  const pWin = side === "a" ? bout.pA : 1 - bout.pA;
  const odds = bookOdds(s, pWin);
  let cur = applyEffects(s, { gold: -bet }).state;
  cur = logMoney(cur, "Gambling", -bet);
  const entry: R29Bet = {
    id: `b${s.day}-${boutIdx}-${side}`,
    day: s.day,
    kind: "bout",
    label: `${bout.a} vs ${bout.b}`,
    pick: side === "a" ? bout.a : bout.b,
    stake: bet,
    odds,
    pWin,
    settleDay: s.day + 1,
    status: "open",
    note: "",
  };
  cur = withR29(cur, { book: [...cur.r29.book, entry].slice(-40) });
  return done(cur, `Booked: ${bet} gold on ${entry.pick} against ${side === "a" ? bout.b : bout.a}, at ${odds} total return — the book's honest price on a ${Math.round(pWin * 100)}% chance, its 8% kept inside the number where everyone can see it. The dawn settles it, win or lose, in the open.`);
}

export function placeLongBet(s: GameState, kind: "chair" | "quiet", stake: number): R29Result {
  const bad = stakeCheck(s, stake);
  if (bad) return done(s, bad);
  if (s.r29.book.some((b) => b.status === "open" && b.kind === kind)) {
    return done(s, "That line already stands in your name. The book does not let a Warden argue with themselves at two prices.");
  }
  const bet = Math.floor(stake);
  const holder = currentVillain(s);
  const odds = kind === "chair" ? 3.0 : 4.2;
  const days = kind === "chair" ? 7 : 3;
  let cur = applyEffects(s, { gold: -bet }).state;
  cur = logMoney(cur, "Gambling", -bet);
  const entry: R29Bet = {
    id: `l${s.day}-${kind}`,
    day: s.day,
    kind,
    label:
      kind === "chair"
        ? `The chair falls within seven days (held by ${holder.name})`
        : "No death in the harbor for three days",
    pick: kind === "chair" ? "It falls" : "Quiet days",
    stake: bet,
    odds,
    pWin: kind === "chair" ? 0.31 : 0.22,
    settleDay: s.day + days,
    status: "open",
    note: holder.holder,
  };
  cur = withR29(cur, { book: [...cur.r29.book, entry].slice(-40) });
  return done(cur, `Booked: ${bet} gold at ${odds} total return — ${entry.label.toLowerCase()}. The dawn of day ${entry.settleDay} judges it against the harbor's own record, and the book pays or keeps in the open.`);
}

// ---------- The back room: contraband in three tiers (idea 27) ----------

export const CONTRA_TIERS = [
  { id: "contra_salt", fence: 38, heat: 4, name: "Pale Salt" },
  { id: "contra_silk", fence: 92, heat: 9, name: "Veil Silk" },
  { id: "contra_dust", fence: 185, heat: 16, name: "Bell Dust" },
];

const contraToday = (s: GameState, kind: string) =>
  s.flags.filter((f) => f.startsWith(`${kind}_d${s.day}_`)).length;

export function buyContra(s: GameState, itemId: string): R29Result {
  const tier = CONTRA_TIERS.find((t) => t.id === itemId);
  const item = itemById(itemId);
  if (!tier || !item) return done(s, "The back room does not stock that. It stocks three things, in three weights of sin, and the keeper can recite them in his sleep.");
  if (contraToday(s, "contrabuy") >= 3) return done(s, "The back room has sold you its day's weight. Even sin keeps a ledger, and today's page is full — tomorrow, the keeper says, without looking up.");
  if (s.gold < item.price) return done(s, `${item.name} runs ${item.price} gold in the back room. Your purse holds ${s.gold} — and the back room's credit is worse than the marker desk's.`);
  let cur = applyEffects(s, { gold: -item.price, items: { [itemId]: 1 }, flags: [`contrabuy_d${s.day}_${contraToday(s, "contrabuy")}`] }).state;
  cur = logMoney(cur, "Trade", -item.price);
  return done(cur, `${item.name} changes hands in the back room — ${item.price} gold, no paper, no names. Fen's fence-price stands at ${tier.fence} gold if you can walk it there unseen; the Watch's price, if it is seen, starts at ${tier.heat} heat and argues upward. It sits in your pack now, heavy the way secrets are heavy.`);
}

export function fenceContra(s: GameState, itemId: string, rand: () => number = Math.random): R29Result {
  const tier = CONTRA_TIERS.find((t) => t.id === itemId);
  if (!tier) return done(s, "Fen fences three things from the back room. That is not one of them.");
  if ((s.inventory[itemId] ?? 0) < 1) return done(s, `You carry no ${tier.name} to fence.`);
  if (contraToday(s, "contrafence") >= 2) return done(s, "Fen has fenced his day's weight for you and will not touch more until tomorrow — a fence who moves too much in a day becomes a landmark, and landmarks get watched.");
  const st = pctTotal(s, "stealth");
  let cur = applyEffects(s, { items: { [itemId]: -1 }, flags: [`contrafence_d${s.day}_${contraToday(s, "contrafence")}`] }).state;
  if (rand() * 100 < st + 25) {
    cur = applyEffects(cur, { gold: tier.fence }).state;
    cur = logMoney(cur, "Trade", tier.fence);
    return done(cur, `The ${tier.name} walks to Fen's counter inside a grain sack and a boring story, and comes back as ${tier.fence} gold of clean, spendable quiet. Your Stealth (${st}%) did the walking; Fen did the arithmetic; nobody did any names.`);
  }
  cur = applyEffects(cur, { heat: tier.heat }).state;
  return done(cur, `Seen. Not stopped — worse: noted. A watchman at the Counting-House corner writes something down as your sack changes hands, and the ${tier.name} is gone into Fen's back room anyway (he does not pay for goods the Watch has priced). Heat +${tier.heat}. Your Stealth (${st}%) will be respected more carefully now, which is the polite phrase for watched.`);
}

// ================= The wider ring — Arlo's thirty, in working form =================

// (18) The favor economy: named, tracked, callable.
export function doFavor(s: GameState, npcId: string): R29Result {
  if (s.flags.includes(`favor_d${s.day}`)) return done(s, "One good turn a day is a reputation; two is a campaign, and the harbor discounts campaigns. Tomorrow, another name.");
  if (s.dead.includes(npcId as NpcId)) return done(s, "The dead hold their favors where you cannot reach them.");
  let cur = applyEffects(s, { flags: [`favor_d${s.day}`], npcs: { [npcId]: 2 } as Partial<Record<NpcId, number>> }).state;
  cur = withR29(cur, { favors: { ...cur.r29.favors, [npcId]: (cur.r29.favors[npcId] ?? 0) + 1 } });
  return done(cur, `A good turn for ${nameOf(npcId)} — an errand run, a word spoken in the right room, a debt of theirs quietly carried a street further. It is written in the favor book now: ${nameOf(npcId)} owes you ${Math.max(0, cur.r29.favors[npcId] ?? 0)}. Favors are the harbor's second currency, and unlike the first, they remember who minted them.`);
}

export function callFavor(s: GameState, npcId: string, kind: "coin" | "cover" | "word"): R29Result {
  const owed = s.r29.favors[npcId] ?? 0;
  if (owed < 2) return done(s, `${nameOf(npcId)} owes you ${Math.max(0, owed)} — a called favor needs two in the book. The harbor's arithmetic is rude but consistent: small debts buy small silences, and you are asking for a large one.`);
  let cur = withR29(s, { favors: { ...s.r29.favors, [npcId]: owed - 2 } });
  if (kind === "coin") {
    cur = applyEffects(cur, { gold: 25 }).state;
    return done(cur, `${nameOf(npcId)} pays the favor in coin — 25 gold, counted without warmth and without argument. Two favors leave the book. This is the cleanest transaction in Vesskar, which is why everyone trusts it and nobody enjoys it.`);
  }
  if (kind === "cover") {
    cur = applyEffects(cur, { heat: -15 }).state;
    return done(cur, `${nameOf(npcId)} speaks for you where it counts — a watchman's report loses a page, a clerk's memory develops a gap. Heat −15, two favors spent. Cover is the most expensive thing the book sells, because it is the only thing that cannot be bought twice from the same mouth.`);
  }
  cur = applyEffects(cur, { reputation: 4 }).state;
  return done(cur, `${nameOf(npcId)} spends a week saying your name in rooms you are not in, the way you asked: plainly, and at the right moments. Reputation +4, two favors spent. A good word is a slow coin, but it spends everywhere.`);
}

// (15) Crew roles: the sworn, given work that fits them.
export const CREW_ROLES: Record<string, { name: string; effect: string }> = {
  lookout: { name: "Lookout", effect: "Your heat cools 2 faster every dawn — watched doors are doors you hear about first." },
  fixer: { name: "Fixer", effect: "The book's true probabilities are shown to you exactly — a fixer reads a fight the way factors read a ledger." },
  muscle: { name: "Muscle", effect: "+4% on your self-bout chance at the tables — a known second changes how the first is priced." },
};
export function assignRole(s: GameState, npcId: string, role: string): R29Result {
  if (!s.allies.includes(npcId as NpcId)) return done(s, `${nameOf(npcId)} is not sworn to you. Roles are for the crew — the crew is for the sworn.`);
  if (!CREW_ROLES[role]) return done(s, "Name a real role: lookout, fixer, or muscle.");
  const cur = withR29(s, { roles: { ...s.r29.roles, [npcId]: role } });
  return done(cur, `${nameOf(npcId)} takes the ${CREW_ROLES[role].name}'s work. ${CREW_ROLES[role].effect} A crew with named work is a crew; a crew without it is a crowd with a tab.`);
}

// (19) Letters the world writes to you — answered from the panel.
export function answerLetter(s: GameState, letterId: string, how: "warm" | "cold" | "ignored"): R29Result {
  const letter = s.r29.inbox.find((l) => l.id === letterId);
  if (!letter || letter.answered) return done(s, "That letter is already answered, or already ash.");
  let cur = withR29(s, {
    inbox: s.r29.inbox.map((l) => (l.id === letterId ? { ...l, answered: how } : l)),
  });
  const from = letter.from;
  if (CAST.some((c) => c.id === from)) {
    if (how === "warm") cur = applyEffects(cur, { npcs: { [from]: 4 } as Partial<Record<NpcId, number>> }).state;
    if (how === "cold") cur = applyEffects(cur, { npcs: { [from]: -3 } as Partial<Record<NpcId, number>> }).state;
  }
  return done(cur, how === "ignored"
    ? `You let ${nameOf(from)}'s letter go unanswered. In Vesskar, silence is also a letter — it just gets read by more people.`
    : `Answered ${how === "warm" ? "warmly, in your own hand" : "coldly, in your clerk's"}: ${nameOf(from)} will read it the way you meant it, which in this city is a small miracle of the post.`);
}

// (14) The property ladder: a second roof, a tenant, an income, a drama.
export const PROPERTIES = [
  { id: "loft", name: "A Dockside Loft", price: 300, rent: 7, district: "docks" },
  { id: "rooms", name: "Rooms over the Market", price: 500, rent: 11, district: "market" },
];
export function buyProperty(s: GameState, propId: string): R29Result {
  const prop = PROPERTIES.find((p) => p.id === propId);
  if (!prop) return done(s, "That property is not on the ladder.");
  if (s.r29.props[propId]) return done(s, `You already hold ${prop.name}. The ladder's next rung is the other one — or the patience to let this one pay.`);
  if (s.gold < prop.price) return done(s, `${prop.name} is ${prop.price} gold, deed and all. Your purse holds ${s.gold}. Property is the one purchase the harbor never discounts for charm.`);
  let cur = applyEffects(s, { gold: -prop.price }).state;
  cur = withR29(cur, { props: { ...cur.r29.props, [propId]: { tenant: true, drama: 0 } } });
  cur = addJournal(cur, "A second roof", `${prop.name}, bought outright on day ${s.day}. A tenant moves in before the ink dries — the harbor is always short of roofs and long on people. ${prop.rent} gold a dawn, while it lasts. Property is the slowest money there is, which is why it is the kind that survives its owners.`);
  return done(cur, `${prop.name} is yours — deed, damp, and tenant included. Rent stands at ${prop.rent} gold a dawn while the tenant stays. Tenants, like crews and children, are a relationship with paperwork: trouble will arrive on schedule, and how you answer it will be remembered.`);
}
export function resolveDrama(s: GameState, propId: string, choice: "forgive" | "evict"): R29Result {
  const prop = PROPERTIES.find((p) => p.id === propId);
  const held = s.r29.props[propId];
  if (!prop || !held?.drama) return done(s, "No trouble waits at that door today.");
  let cur = withR29(s, { props: { ...s.r29.props, [propId]: { tenant: choice === "forgive", drama: 0 } } });
  if (choice === "forgive") {
    cur = applyEffects(cur, { karma: 2, reputation: 1 }).state;
    return done(cur, `You forgive the rent at ${prop.name} — a fever in the house, a child coughing through the wall, the whole arithmetic of a bad month read aloud on your stairs. The tenant stays, the street hears of it, and mercy files itself under reputation, where it earns interest.`);
  }
  cur = applyEffects(cur, { karma: -2 }).state;
  return done(cur, `The tenant at ${prop.name} is put out — lawfully, witnessed, and entirely without warmth. The rooms stand empty until a new tenant comes (the dawns will say when). The harbor notes the kind of landlord you are, because the harbor notes everything a landlord is.`);
}

// (21) City projects + (28) the legacy monument: gold into stone.
export const PROJECTS = [
  { id: "bell", name: "The Bell's Repair", cost: 100, effect: "the great bell, re-hung true" },
  { id: "lights", name: "Dock Lights", cost: 150, effect: "lamps along the crane rows" },
  { id: "infirmary", name: "The Infirmary Wing", cost: 200, effect: "a new wing at the Bell Infirmary" },
  { id: "monument", name: "A Legacy Monument", cost: 400, effect: "stone with a name on it", late: true },
];
export function fundProject(s: GameState, projectId: string, amount: number): R29Result {
  const proj = PROJECTS.find((p) => p.id === projectId);
  if (!proj) return done(s, "That work is not on the city's list.");
  if (proj.late && s.day < 40 && !s.freeMode) return done(s, "Monuments are late-life arithmetic. The city raises them for Wardens whose story has weight — day 40, or the life after the ending. Stone is patient; be like stone.");
  const already = s.r29.projects[projectId] ?? 0;
  if (already >= proj.cost) return done(s, `${proj.name} stands finished. The city has it now; your name is in the foundation where foundations keep names.`);
  const give = Math.min(Math.floor(amount), s.gold, proj.cost - already);
  if (give <= 0) return done(s, `Your purse holds ${s.gold}. Public works take public money, and yours is spoken for.`);
  let cur = applyEffects(s, { gold: -give }).state;
  const total = already + give;
  cur = withR29(cur, { projects: { ...cur.r29.projects, [projectId]: total } });
  if (total >= proj.cost) {
    if (projectId === "monument") {
      const forYou = cur.karma >= -10;
      cur = withR29(cur, { monument: forYou ? "for" : "against" });
      cur = applyEffects(cur, { reputation: forYou ? 6 : -2 }).state;
      cur = pushNews(cur, "Stone, with a name on it", forYou
        ? `The monument is raised ${"—"} a bell-crowned pillar by the harbor steps, named for ${cur.wardenName || "the Warden"} while they still walk past it. The city argues about the inscription and agrees about the stone.`
        : `The monument is raised against ${cur.wardenName || "the Warden"} — a warning in stone by the harbor steps, funded in part by their own gold, which the stonemason calls the harbor's best joke this year.`, "plain", "harbor");
      return done(cur, `Finished: ${proj.effect}. ${forYou ? "It is raised for you — the harbor builds its gratitude in the only material it trusts." : "It is raised against you — a warning with your name spelled correctly. Even that is a kind of permanence, and permanence was the purchase."}`);
    }
    cur = applyEffects(cur, { reputation: 4 }).state;
    cur = pushNews(cur, `${proj.name}, finished`, `The work is done: ${proj.effect}. The funding ledger is public, and the Warden's name stands in it where the whole harbor can read it standing still.`, "plain", "harbor");
    return done(cur, `Finished: ${proj.name} — ${proj.effect}. The city is visibly different for it, the Crier prints the ledger, and your name stands in the foundation. Reputation +4. Public money, publicly spent, is the rarest advertisement in Vesskar.`);
  }
  return done(cur, `${give} gold into ${proj.name}: ${total} of ${proj.cost} funded. The work creeps forward at the speed of stone, and the half-built thing already changes the street it stands on.`);
}

// (25) Household staff: retainers with wages, routines, and effects.
export const STAFF_DEFS = [
  { id: "cook", name: "A house cook", wage: 2, effect: "Meals happen without your thinking of them: fatigue eases 6 more every dawn, and the house smells like somewhere people live." },
  { id: "keeper", name: "A watch-keeper", wage: 2, effect: "A named presence at your door: raids and schemes against the house find it awake, and the dawn notes say so when it matters." },
];
export function hireStaff(s: GameState, staffId: string): R29Result {
  const def = STAFF_DEFS.find((d) => d.id === staffId);
  if (!def) return done(s, "That retainer is not on the harbor's list.");
  if (s.base.level < 2) return done(s, "Staff need a house worth serving in — a base at level 2 or better, with a door that locks and a hearth that draws. The harbor's cooks do not sleep in corridors.");
  if (s.r29.staff.includes(staffId)) return done(s, `Your ${def.name} is already in service, and already has opinions about the house.`);
  if (s.gold < 40) return done(s, `Engaging ${def.name} costs 40 gold — a quarter's wages held against the hiring, the harbor's way. Your purse holds ${s.gold}.`);
  let cur = applyEffects(s, { gold: -40 }).state;
  cur = withR29(cur, { staff: [...cur.r29.staff, staffId] });
  return done(cur, `${def.name} joins the household at ${def.wage} gold a dawn. ${def.effect} A retainer is not furniture: they will have a routine, a loyalty, and — in time — a version of your story that they tell in kitchens you will never enter.`);
}

// (24) Companion outings: repeatable, with fresh talk.
const OUTINGS = [
  { id: "fishing", name: "Fishing off the long pier", lines: ["The fish are not biting and neither of you minds. Some conversations only happen when both people are looking at water.", "A gull steals the bait. It is agreed, solemnly, that the gull had the best plan of anyone on the pier."] },
  { id: "sparring", name: "Sparring behind the post", lines: ["You learn the exact shape of their guard by walking into it twice. The third time is education; the first two were tuition.", "Sweat, chalk dust, and one honest laugh at a slipped foot. The harbor's hierarchies do not survive sparring; something better replaces them."] },
  { id: "drinking", name: "The drinking game at the Gull", lines: ["The game has rules nobody can fully state and everybody enforces. You lose the round and win the evening, which the Gull counts as the correct result.", "By the third cup the stories start arriving in the order they actually happened, which is rare enough to be the real entertainment."] },
];
export function takeOuting(s: GameState, npcId: string, outingId: string, rand: () => number = Math.random): R29Result {
  const outing = OUTINGS.find((o) => o.id === outingId);
  if (!outing) return done(s, "That outing is not on the harbor's list.");
  if (s.dead.includes(npcId as NpcId)) return done(s, "The dead keep their own appointments now.");
  if ((s.r29.outingDay[npcId] ?? -99) === s.day) return done(s, `${nameOf(npcId)} has had their outing today. Companionship, like everything else in this city, keeps hours.`);
  let cur = withR29(s, { outingDay: { ...s.r29.outingDay, [npcId]: s.day } });
  cur = applyEffects(cur, { fatigue: 4, npcs: { [npcId]: 3 } as Partial<Record<NpcId, number>> }).state;
  if (s.allies.includes(npcId as NpcId)) {
    cur = applyEffects(cur, { loyalty: { [npcId]: 3 } as Partial<Record<NpcId, number>> }).state;
  }
  const line = outing.lines[Math.floor(rand() * outing.lines.length)] ?? outing.lines[0] ?? "";
  return done(cur, `${outing.name}, with ${nameOf(npcId)}. ${line} Regard +3${s.allies.includes(npcId as NpcId) ? ", loyalty +3" : ""} — small numbers, honestly earned, which is the only kind this harbor respects.`);
}

// (5) A planted word, grown into work.
export function spreadRumor(s: GameState, topic: string): R29Result {
  if (s.r29.rumor) return done(s, "One planted word at a time — a second rumor would step on the first, and the harbor would smell the gardening.");
  if (s.gold < 10) return done(s, "Planting a word costs 10 gold — drinks, mostly, and the particular generosity that loosens tongues in sequence.");
  let cur = applyEffects(s, { gold: -10, karma: -3 }).state;
  cur = withR29(cur, { rumor: { topic: topic.slice(0, 60) || "the Warden's prospects", day: s.day, stage: 0 } });
  return done(cur, `The word goes out: "${cur.r29.rumor?.topic}". It will travel the way words travel — improving, worsening, and changing owners. In about three dawns it will either die in a doorway or grow into something with errands attached. Planted ink is a deed; the karma book has already written it down (−3).`);
}
export function workRumor(s: GameState, choice: "verify" | "ride", rand: () => number = Math.random): R29Result {
  const rumor = s.r29.rumor;
  if (!rumor || rumor.stage < 1) return done(s, "No grown rumor waits. Plant a word, give it three dawns, and see what it becomes.");
  let cur = withR29(s, { rumor: null });
  if (choice === "verify") {
    cur = applyEffects(cur, { gold: 18, reputation: 2 }).state;
    return done(cur, `You run your own rumor down like a debt: three doors, two lies, and one true thing at the bottom of it that somebody will pay 18 gold to have confirmed quietly. The pipeline pays the patient — a rumor, verified, is just intelligence with a past.`);
  }
  if (rand() < 0.5 + pctTotal(cur, "speech") / 200) {
    cur = applyEffects(cur, { gold: 30, reputation: 3 }).state;
    return done(cur, `You ride the word you planted: doors open ahead of it, prices soften in its weather, and it comes home as 30 gold and a reputation warmed by its own echo. This is the rumor-to-quest pipeline at its most honest — you built the road, then you walked it.`);
  }
  cur = applyEffects(cur, { reputation: -4, heat: 5 }).state;
  return done(cur, `The word outgrew your hand. It comes back wearing details you never planted, attached to a name you did not choose — yours. Reputation −4, heat +5. A rumor is a horse: the planting is easy, and the riding is the whole profession.`);
}

// (23) Structured negotiation: the fence's price, settled by speech.
export function negotiateFence(s: GameState, rand: () => number = Math.random): R29Result {
  if (s.flags.includes(`negot_d${s.day}`)) return done(s, "One structured negotiation a day — Fen prices talk the way he prices cargo, and a second sitting would cost more than it buys.");
  let cur = applyEffects(s, { flags: [`negot_d${s.day}`] }).state;
  const chance = speechChance(cur, 75);
  if (speechCheck(cur, 75, rand)) {
    cur = applyEffects(cur, { gold: 22 }).state;
    return done(cur, `The negotiation, in two rounds: Fen opens at a price designed to be argued with, and you argue — structure, precedent, the state of the roads, the man's own last three sales read back to him kindly. Your Speech (${pctTotal(cur, "speech")}%) stood at ${chance}% against the room, and the room folded: 22 gold of price movement, settled in the open, both parties pretending it was their idea.`);
  }
  cur = applyEffects(cur, { reputation: -1 }).state;
  return done(cur, `Fen out-talks you, politely and completely — the odds stood at ${chance}% on your Speech (${pctTotal(cur, "speech")}%), and he has been having this exact conversation since before your seal was struck. No gold moves; a little reputation does (−1). The lesson is priced into the loss, which Fen would call the tuition model.`);
}

// (26) Fever work: when a district sickens, the Sawbones' hands are wanted.
export function tendFever(s: GameState, mode: "serve" | "profit"): R29Result {
  if (!s.r29.feverDistrict || s.day > s.r29.feverUntil) return done(s, "No fever wave stands over a district today. The harbor's sicknesses keep their own calendar; the panel will say when one is standing.");
  const district = DISTRICTS.find((d) => d.id === s.r29.feverDistrict)?.name ?? "the district";
  if (mode === "serve") {
    const cur = applyEffects(s, { karma: 5, fatigue: 8, factions: { temple: 2 } }).state;
    return done(cur, `You work the fever in ${district} the slow way — water, bark, clean cloth, names learned at bedsides. No coin changes hands; karma +5, the Temple's standing +2, and a street that will remember which Warden came when the coughing started.`);
  }
  const cur = applyEffects(s, { gold: 30, karma: -3, fatigue: 8 }).state;
  return done(cur, `You work the fever in ${district} at the market's price: 30 gold from households that would pay anything, which is exactly the problem the karma book writes down (−3). The medicine was real. So was the arithmetic.`);
}

// (29) Crisis dilemmas: the city, at scale, waiting on one answer.
export function resolveCrisis(s: GameState, choice: "spend" | "organize" | "endure"): R29Result {
  const crisis = s.r29.crisis;
  if (!crisis) return done(s, "No crisis waits on your answer today. The harbor's disasters, like its creditors, will not stay away long.");
  const district = DISTRICTS.find((d) => d.id === crisis.district)?.name ?? "the district";
  let cur = withR29(s, { crisis: null });
  if (choice === "spend") {
    if (s.gold < 60) return done(s, "Answering a crisis out of your own purse takes 60 gold in the first hour. Yours holds less; the other doors — organize, or endure — are still open.");
    cur = applyEffects(cur, { gold: -60, reputation: 6, karma: 3 }).state;
    cur = pushNews(cur, `The ${crisis.kind} in ${district}: answered`, `The Warden's own coin met the ${crisis.kind} in ${district} before the second dawn — carts, crews, and medicine bought outright. The street's memory for this kind of answer is long and specific.`, "plain", "harbor");
    return done(cur, `You answer the ${crisis.kind} in ${district} with money: 60 gold in the first hour, before the arguing starts. Reputation +6, karma +3. It is the most expensive door and the fastest, and the street knows exactly whose name is on the carts.`);
  }
  if (choice === "organize") {
    const ok = speechCheck(cur, 80);
    cur = applyEffects(cur, ok ? { reputation: 4, fatigue: 10 } : { reputation: -2, fatigue: 10 }).state;
    return done(cur, ok
      ? `You answer the ${crisis.kind} in ${district} with organization — crews named, streets assigned, the bell used the way it was cast to be used. Your Speech carried the room (${speechChance(cur, 80)}% against it), and the district answers itself by dusk. Reputation +4.`
      : `You try to organize ${district} against the ${crisis.kind} and the room will not hold — too many authorities, too little trust, your Speech (${speechChance(cur, 80)}% against the room) not enough to weld them. The crisis burns itself out slower for your trying. Reputation −2.`);
  }
  cur = applyEffects(cur, { reputation: -3, karma: -2 }).state;
  cur = pushNews(cur, `The ${crisis.kind} in ${district}: endured`, `No answer came from the Warden's post. ${district} endured the ${crisis.kind} the way districts do — privately, and at retail prices.`, "plain", "harbor");
  return done(cur, `You let the ${crisis.kind} in ${district} run its course. It does. Reputation −3, karma −2 — not for cruelty, but for the specific silence of a post that was built to answer and didn't. The district will remember the shape of the help that never came.`);
}

// ================= Immersion: the city, sensed (ideas 1, 2, 3, 7, 10) =================

/** (1) Reputation echoes: strangers greet you by what they have heard. */
export function greetingEcho(s: GameState): string {
  if (s.heat >= 65) return "A street-sweeper crosses to the other side as you pass, and does it early enough to pretend it was the wind. Your name travels ahead of you now, and it does not travel kindly.";
  if (s.reputation >= 70 && s.karma >= 20) return "A crane-man touches his cap as you pass — not to the seal, to you. Somebody's grandmother has clearly been talking, and for once the talking was good.";
  if (s.reputation >= 70) return "Two factors stop their argument to watch you go by. Being known is its own weather in this city; today yours is fair and a little feared.";
  if (s.karma <= -45) return "A mother moves her child to her other side as you approach, smoothly, the way people handle weather. The harbor has decided what you are, and it briefs its children.";
  if (s.reputation <= 25) return "Nobody looks up as you pass. In Vesskar that is not peace — it is a verdict being kept politely.";
  return "The street takes you the way it takes weather it has seen before: noted, priced, and worked around.";
}

// ================= Death continuity: the harbor remembers the dead =================

/** The death this Warden inherited, when the seal came by succession. */
export function parentDeathOf(s: GameState): R29Death | null {
  return s.r29.parentDeath;
}

const isNamedHeir = (s: GameState): boolean => s.flags.includes("named_heir");

/** A deed of the parent's that the harbor still tells — read off the
 *  world the parent left behind (their standings carry into the
 *  heir's world unchanged), so the echo is always a true one. */
function parentDeedEcho(s: GameState): string {
  const d = parentDeathOf(s);
  if (!d) return "";
  if (s.factions.guild <= 10) return `Your ${d.relation} broke the Guild's back in this city — burned their warehouse, scattered their factors — and people still tell it with the gestures.`;
  if (s.factions.docks >= 80) return `The crews still drink to your ${d.relation}'s name on bell nights, and they do not drink to many.`;
  if (s.factions.temple >= 75) return `The Temple keeps a candle with your ${d.relation}'s name on the list, which is the closest thing to a pension this city pays.`;
  if (s.factions.ledger >= 70) return `The Ledger speaks of your ${d.relation} the way it speaks of weather it profits from — carefully, and with respect for the damage.`;
  if (s.karma >= 35) return `Your ${d.relation} was, by the harbor's accounting, one of the decent ones — the medicine paid for, the pardons signed, the small mercies nobody prints.`;
  if (s.karma <= -35) return `Your ${d.relation} left debts in this city that are not all money, and some of the collectors have long memories and short tempers.`;
  return `Your ${d.relation}'s name still opens conversations in this city — which way they go depends on the room.`;
}

/** Succession knowledge, spoken: an NPC who knew the parent says the
 *  three true things — the parent is dead, the death as the world
 *  believes it happened, and that the person in front of them is the
 *  child (or the named heir), judged as themselves and never as the
 *  parent returned. The tone follows the regard the harbor carried
 *  over — inherited standing is an echo, not an identity. */
export function successionLine(s: GameState, npcId: string): string {
  const d = parentDeathOf(s);
  if (!d) return "";
  if (s.dead.includes(npcId as NpcId)) return "";
  const info = CAST.find((c) => c.id === npcId);
  if (!info) return "";
  const regard = s.relationships[npcId as NpcId] ?? 0;
  const kin = isNamedHeir(s)
    ? `the name ${d.who} wrote in the will`
    : `${d.who}'s child`;
  if (regard >= 30) {
    return `${info.name} looks at you a moment longer than the seal requires. "I knew your ${d.relation}. I was sorry when the word came — ${d.causeShort} — and half the harbor at the graveside to see it done properly. ${parentDeedEcho(s)} You're ${kin}, standing where they stood, and that counts for something in my book. But hear me: it is not their book. Yours is unwritten, and I mean to read it as yours."`;
  }
  if (regard <= -25) {
    return `${info.name} does not rise, and does not pretend to. "So the seal found its way onward. Your ${d.relation} is dead — ${d.causeShort} — and you'll forgive me if the mourning on this side of the counter is brief. I judge you as ${kin}, not as ${d.who} come back — the dead don't get to spend the living's credit. But the name you carry starts in the red in this room. Earn out of it."`;
  }
  return `${info.name} nods at the seal, then at you, separately — the harbor is learning to do them in that order. "Word travels: you're ${kin}, and the post with it. ${d.who} is dead — ${d.causeShort}, the Crier said, and the Crier is what we have. I won't pretend I knew them well enough to grieve or to gloat. You're a new Warden carrying an old name, and this city will take a while deciding which of those matters more."`;
}

/** Asking after the death: the story as this teller tells it. The
 *  believed version is the spine; the teller's stance bends it —
 *  warmth gilds, grievance blames — and where the printed story is
 *  wrong, the people who would know say only that it has a seam.
 *  The truth itself is never spoken here; it is dug, not told. */
export function deathTelling(s: GameState, npcId: string): { state: GameState; note: string } {
  const d = parentDeathOf(s);
  if (!d) return { state: s, note: "No Warden before you stands in this line — the seal came to you first-hand, and there is no grave at the head of it." };
  const info = CAST.find((c) => c.id === npcId);
  if (!info || s.dead.includes(npcId as NpcId)) return { state: s, note: "That teller is beyond asking. The dead keep their versions." };
  const regard = s.relationships[npcId as NpcId] ?? 0;
  const parts: string[] = [`You ask ${info.name} how your ${d.relation} died, and the room's noise politely lowers itself.`, `"${d.believed}"`];
  if (regard >= 30) {
    parts.push(d.violent
      ? `"And I'll tell you what the paper left out: they faced it standing. Whatever else is said in this city, let that be said in it too." The regard in the telling is its own kind of evidence — about the teller as much as the told.`
      : `"Half the street brought food in the days after. The paper prints a death; a neighborhood files the real record, in casseroles and candles."`);
  } else if (regard <= -25) {
    parts.push(`"That's the story as printed. Some of us would add that the harbor collects what it's owed, one way or another — but you'll hear no triumph from me. A grave is a grave. I save my arithmetic for the living." A pause. "For you, that is."`);
  } else {
    parts.push(`"That's the whole of what I know, and I knew them only the way the harbor knows anyone — by the wake. Ask three people, you'll get the same bones and different weather on them."`);
  }
  if (d.truth && !d.investigated) {
    const wouldKnow = npcId === "ivo" || npcId === "lace" || regard <= -25;
    if (wouldKnow) {
      parts.push(`Then, quieter, and not quite to you: "That's the printed story. Printed stories in this city are load-bearing, Warden. Some of them are even true." Nothing more — but the seam, once shown, does not unshow itself. The household panel keeps the digging: the official story can be investigated, on the world clock, with your Speech against the harbor's silence.`);
    }
  }
  if (d.ballad) {
    parts.push(`Outside, faintly, somebody is singing the ballad the death earned — the harbor's other archive, the one that never closes and never quite rhymes.`);
  }
  return { state: s, note: parts.join(" ") };
}

/** Digging under the official story. Speech against the harbor's
 *  silence (72 on the same honest scale as every other check), three
 *  days between attempts while doors reopen. What is found is the
 *  truth, and finding it is news — the corrected record prints, and
 *  the archive keeps both versions, labeled. */
export function investigateParentDeath(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; note: string } {
  const d = parentDeathOf(s);
  if (!d) return { state: s, note: "There is no Warden before you in this line to dig for." };
  if (!d.truth) return { state: s, note: `You spend the asking anyway, and the harbor gives the same answer from every door: the printed story of ${d.who}'s death is the true one. ${d.causeShort[0]?.toUpperCase()}${d.causeShort.slice(1)} — checked twice, by people with no reason to lie about it. Some graves are only graves.` };
  if (d.investigated) return { state: s, note: "You already hold the truth of it. It does not get lighter for being carried twice." };
  if (s.day < s.r29.investigateDay + 3) {
    return { state: s, note: `Doors need days to reopen — the people who know are still deciding whether you are. Ask again on day ${s.r29.investigateDay + 3} or after.` };
  }
  let cur = withR29(s, { investigateDay: s.day });
  const chance = speechChance(cur, 72);
  if (!speechCheck(cur, 72, rand)) {
    return done(cur, `You dig, and the harbor watches you dig, and gives you the seam but not the thread: a policy clerk's name half-remembered, a date that does not sit right, an inquiry that closed a day too fast. Your Speech had ${chance}% against the silence and the silence held — this time. The shape of a lie is here. Come back in three days and pull at it again.`);
  }
  cur = withR29(cur, {
    parentDeath: { ...d, investigated: true },
    deaths: cur.r29.deaths.map((x) => (x.whoId === "warden" && x.day === d.day ? { ...x, investigated: true } : x)),
  });
  cur = pushNews(cur, "THE RECORD, CORRECTED", `It is not the Crier's habit to reopen a closed grave, but the asking would not stop, and the asking was right: the death of ${d.who}, printed in this paper as misadventure, was nothing of the kind. What follows is the harbor's own correction, offered without triumph. The Warden who dug for it carries the dead Warden's name and seal — make of that what the harbor makes of everything: a story it will not stop telling.`, "plain", "warden");
  cur = addJournal(cur, "What the grave kept", `I know how my ${d.relation} died now — the true shape of it, not the printed one. ${d.truth} The harbor gave me the seam and I pulled the thread myself. What I do with it is a different page, and it will be mine, not theirs. That, I am learning, is what inheritance actually means.`);
  return done(cur, `You pull the thread, and the printed story comes apart in your hands. The truth: ${d.truth} The correction prints at dawn — the archive keeps both versions now, the lie labeled and the truth beside it. Whatever you do with it next, you do it knowing. That is the difference between the Warden they buried and the one holding the seal.`);
}

const PHASE_WORDS = ["dawn", "day", "dusk", "night"];

/** (2) The district atmosphere engine: where you stand, written by
 *  phase, weather, season, fever, crisis, and the city's own news. */
export function sensesLine(s: GameState): string {
  const district = DISTRICTS.find((d) => d.id === s.district);
  const season = seasonOf(s.day);
  const parts: string[] = [];
  parts.push(`${district?.name ?? "The city"}, at ${PHASE_WORDS[s.phase] ?? "day"}, in ${season.name.toLowerCase()}.`);
  if (district) parts.push(district.desc);
  if (s.weather === "rain") parts.push("Rain works the gutters and shortens tempers in doorways; prices at the market soften for anything that hates being wet, and the Watch hates everything today.");
  if (s.weather === "fog") parts.push("Fog stands in the lanes like a held breath — the book pays underdogs better in fog, the pickpockets pay themselves, and every bell sounds closer than it is.");
  if (s.weather === "storm") parts.push("A storm is worrying the harbor: shutters, ropes, and voices all pulled tight. Fights go worse in storm-light, and the sea is collecting its opinions.");
  if (s.weather === "clear") parts.push("Clear light, honest shadows — a day when the city shows its working face and dares you to find the seam.");
  if (s.r29.feverDistrict === s.district) parts.push(`The fever stands over this district: doors marked, streets quiet, the Infirmary's carts making their rounds. Hands that can tend the sick are wanted here — at the Temple's price or the market's.`);
  if (s.r29.crisis && s.r29.crisis.district === s.district) parts.push(`The ${s.r29.crisis.kind} here waits on an answer, and the district knows whose post is supposed to give it.`);
  if (s.injuries.length > 0) parts.push(`Your ${(s.injuries[0]?.id ?? "injury").replace(/_/g, " ")} pulls when you turn. People have started noticing the way you favor it — in this city, a limp is a published document.`);
  const top = s.news[0];
  if (top) parts.push(`The Crier's latest is still in people's mouths: "${top.headline}."`);
  return parts.join(" ");
}

/** (3) Living crowds: the room reads the world back at you. */
export function murmurLine(s: GameState, rand: () => number = Math.random): string {
  const pool: string[] = [
    "Two stevedores are arguing about the price of grain like it's a family matter, which in this city it is.",
    "Somebody's child is practicing the bell-ringer's rhythm on a bucket, badly, to general applause.",
    "A factor reads the Crier aloud to a circle that pretends it can read.",
  ];
  if (s.r29.hallDebt > 0) pool.push("A man at the bar is telling the marker story again — not yours, he swears, catching your eye a half-second too late.");
  if (s.married) pool.push("Somebody toasts 'the Warden's wedding' with somebody else's drink. The marriage is still news; marriages that hold become folklore.");
  if (s.deaths.length >= 3) pool.push("The room's talk keeps arriving at the dead, the way harbor talk does in a year with this many empty chairs.");
  if (s.r29.circuitWins >= 2) pool.push("A pit regular nods at your hands the way sailors nod at weather they respect.");
  if ((s.r29.favors.rook ?? 0) >= 2) pool.push("Word is the Rook owes the Warden favors. The room prices that the way it prices everything: aloud.");
  return pool[Math.floor(rand() * pool.length)] ?? pool[0] ?? "";
}

// (8) The seasonal civic calendar: the year has more in it than Bell Day.
export function civicToday(s: GameState): { id: string; name: string; desc: string } | null {
  const d = s.day % 28;
  if (d === 3) return { id: "tithe", name: "Tithe Day", desc: "The Temple collects the harbor's tithe. Paying yours in the open is cheap grace; refusing is also recorded, in a different book." };
  if (d === 17) return { id: "fleet", name: "The Fleet's Return", desc: "The Lantern Fleet comes home today: every hand in the harbor is wanted on the decks, and the pay is festival pay." };
  if (d === 24) return { id: "memorial", name: "The Drowning Memorial", desc: "The city stands quiet for the drowned of the first book's year. Attendance is not required. Absence is noticed anyway." };
  return null;
}
export function civicAct(s: GameState): R29Result {
  const civic = civicToday(s);
  if (!civic) return done(s, "No civic day stands today. The calendar's next observance will arrive on its own schedule — the panel keeps it.");
  if (s.flags.includes(`civic_${civic.id}_d${s.day}`)) return done(s, "You have kept this observance already today. The city counts attendance once, which is more mercy than it shows most ledgers.");
  let cur = applyEffects(s, { flags: [`civic_${civic.id}_d${s.day}`] }).state;
  if (civic.id === "tithe") {
    if (s.gold < 10) return done(s, "The tithe is 10 gold, paid in the open. Your purse cannot make the gesture — and a tithe faked is worse than a tithe missed, in both books.");
    cur = applyEffects(cur, { gold: -10, karma: 2, factions: { temple: 3 } }).state;
    return done(cur, "You pay the tithe in the open, in bell silver's poorer cousins, and the Temple's book takes your name kindly: karma +2, Temple standing +3. Cheap grace, honestly bought, is still grace.");
  }
  if (civic.id === "fleet") {
    cur = applyEffects(cur, { gold: 14, fatigue: 8 }).state;
    cur = logMoney(cur, "Work", 14);
    return done(cur, "You work the fleet's return — lines, cargo, and the particular joy of a harbor paying festival wages: 14 gold, and shoulders that will file their own report by morning.");
  }
  cur = applyEffects(cur, { karma: 3, factions: { temple: 1 } }).state;
  return done(cur, "You stand the Drowning Memorial with the rest of the city — names read, bell muted, the water doing what it has always done. Karma +3. Some observances are not about being seen; the city can tell the difference, and prices it accordingly.");
}

// (20) Keepsakes: the shelf at home, derived from the record itself.
export function keepsakesOf(s: GameState): { name: string; story: string }[] {
  const out: { name: string; story: string }[] = [];
  if (s.r29.heirloom) out.push({ name: s.r29.heirloom.name, story: s.r29.heirloom.history });
  const pd = parentDeathOf(s);
  if (pd) out.push({ name: `The harbor grave — ${pd.who}`, story: `A plot above the Docks, where the ground holds Wardens the way the harbor holds ships: temporarily, and with paperwork. The stone gives the name and the day and nothing of the cause — the stone is the one citizen of Vesskar that does not gossip. What the world believes: ${pd.causeShort}. ${pd.ballad ? "On bell nights the Gull sings the ballad the death earned, and the room goes quiet in the right places." : "No song came of it. Most deaths don't; the harbor's memory is long anyway."}` });
  if (s.married) out.push({ name: "The wedding ring's twin", story: `Kept in a drawer at home since the day the bell rang for you and ${s.partnerName}. The worn one is on a hand; this one is the promise's spare, which in Vesskar is not cynicism — it is seamanship.` });
  if (s.children.length > 0) out.push({ name: "A child's first tooth, in wax", story: "The harbor's custom: the line, made small enough to hold. It has outlasted three addresses and one war of ledgers." });
  if (s.businesses.length > 0) out.push({ name: "The first business key, retired", story: "It opens nothing anymore — the lock was changed in the second year. It hangs by the door anyway. Founders keep stranger relics; ask any of them." });
  if (s.deaths.some((d) => d.by === "warden")) out.push({ name: "A name, kept in a folded page", story: "Not displayed. Not hidden, either. The shelf holds what the conscience files, and this one is filed where you will see it on the way to everything else." });
  if (s.r29.biggestWin >= 100) out.push({ name: "The Eel's chit for a loud night", story: `The house writes a chit when a win passes ${100} gold, so the winner has something to show besides the story. Yours is for ${s.r29.biggestWin}. The Watch asked about it once.` });
  if (s.villainReigns.length > 1) out.push({ name: "A splinter of the Creditor's chair", story: "Chairs fall in this city the way kings do — suddenly, and with carpenters in attendance. The splinter is proof the seat is furniture, whatever sits in it believes." });
  if (s.r29.circuitWins >= 3) out.push({ name: "A chalk handprint, framed by the pit-keeper", story: "Three circuit purses earn it. The pit-keeper frames the handprint of anyone the chalk starts respecting, and the wall at the Gull is becoming a census of its own." });
  if (s.r29.monument) out.push({ name: "The stonemason's maquette", story: `A hand-high model of the monument by the harbor steps — the one raised ${s.r29.monument === "for" ? "for you" : "against you"}. Stone at two scales, saying the same thing.` });
  return out;
}

// (S9) Ending postcards: where they are now, from the record.
export function postcardsOf(s: GameState): { name: string; line: string }[] {
  return CAST.filter((c) => c.id !== "cassian" || s.r18.discovered || s.r16.cassianDone).map((c) => {
    const death = s.deaths.find((d) => d.npcId === c.id);
    if (death) return { name: c.name, line: `Dead on day ${death.day} — ${death.cause}. The postcard is a memorial card; the harbor sends those too.` };
    const regard = s.relationships[c.id as NpcId] ?? 0;
    if (s.partnerId === c.id) return { name: c.name, line: s.married ? `Married to the Warden, before the bell, and still the first name in the house's book.` : `Sharing the Warden's roof and table — the harbor's realest ceremony, paperwork pending.` };
    if (s.allies.includes(c.id as NpcId)) {
      const role = s.r29.roles[c.id];
      const roleDef = role ? CREW_ROLES[role] : undefined;
      return { name: c.name, line: `Sworn to the Warden's crew${roleDef ? `, working as its ${roleDef.name.toLowerCase()}` : ""}. Where they are now is wherever the Warden's road runs.` };
    }
    if (s.villainId === c.id) return { name: c.name, line: `Holding the Creditor's chair when the story closed — the seat reshapes its holder, and the harbor is watching the reshaping.` };
    if (regard >= 50) return { name: c.name, line: `Stands high in the Warden's book (${regard}). In the life after the story, that is a door that stays open.` };
    if (regard <= -50) return { name: c.name, line: `Stands at ${regard} in the Warden's book — an account the harbor has not finished settling, in either direction.` };
    return { name: c.name, line: `At ${regard >= 0 ? "+" : ""}${regard} with the Warden when the story closed — one of the harbor's many unfinished sentences.` };
  });
}

/** (S6, shown) A child's tendencies: the blend of both parents,
 *  priced in the open — the Warden's percentages on one side, the
 *  other parent's written strengths on the other. */
export function childTendencies(s: GameState, childId: string): string {
  const c = s.children.find((x) => x.id === childId);
  if (!c) return "";
  const w = pctTotal(s, "weapon");
  const sp = pctTotal(s, "speech");
  const prow = childProwess(s, childId);
  return `${c.name || "The child"}: book-line prowess ${prow} (priced like anyone's), a fighter's lean from your Weapon ${w}%, a talker's lean from your Speech ${sp}%, and their own traits — ${c.traits.join(", ") || "still writing themselves"}. Children inherit tendencies, not outcomes; the harbor insists on the distinction.`;
}

// (S7) The Ledger's Table: a high-stakes setpiece at the hall,
// woven into the Ledger arc additively — one night, one factor,
// the house's own game turned on its owners.
export function ledgerTable(s: GameState, rand: () => number = Math.random): R29Result {
  if (s.flags.includes("ledger_table_done")) return done(s, "The Ledger's Table happened once. Institutions, like duelists, do not offer the same night twice — the factor who sat across from you has been reassigned to a desk with no windows and less felt.");
  if (s.day < 8) return done(s, "The Ledger's Table is not offered to new seals. The institution plays for keeps, and it waits until a Warden is worth beating — day 8 and standing, the desk-keeper says, and will not be hurried.");
  if (s.gold < 75) return done(s, "The Ledger's Table is a 75-gold seat, cash on the felt before the first die is lifted. Your purse holds less. The institution does not extend credit at its own table, which tells you everything about the institution.");
  let cur = applyEffects(s, { gold: -75, flags: ["ledger_table_done"] }).state;
  cur = logMoney(cur, "Gambling", -75);
  const roll = 2 + Math.floor(rand() * 11);
  const theirs = 2 + Math.floor(rand() * 11);
  if (roll > theirs) {
    cur = applyEffects(cur, { gold: 150, factions: { ledger: -8 }, reputation: 3 }).state;
    cur = logMoney(cur, "Gambling", 150);
    cur = pushNews(cur, "The Warden, at the Ledger's own table", "Seventy-five gold went down on the Pale Ledger's felt and a hundred and fifty came back, in front of witnesses the institution itself provided. The Ledger's standing takes the dent (-8): an institution that can be beaten at its own game, in its own room, has a story problem money cannot fix.", "plain", "ledger");
    return done(cur, `The factor does not smile, introduce himself, or touch the dice with anything but two fingers. Yours come up ${roll}; his, ${theirs}. A hundred and fifty gold crosses the felt in complete silence, and the silence is the loudest thing the Ledger has said all year: beaten at its own table, in its own room, at its own game. The harbor will hear of it by morning — the institution's witnesses see to that.`);
  }
  cur = applyEffects(cur, { factions: { ledger: 3 } }).state;
  return done(cur, `The factor does not smile, introduce himself, or touch the dice with anything but two fingers. His come up ${theirs}; yours, ${roll}. Seventy-five gold stays on the institution's side of the felt, and the factor's only comment is a ledger entry, written while you watch: your name, the amount, and a mark you do not recognize. The Ledger remembers its table the way it remembers everything — as an asset.`);
}

// ================= Interludes (ideas 4, 6, 9, 30 + item 4, additive) =================

interface Interlude {
  id: string;
  when: (s: GameState) => boolean;
  title: string;
  text: (s: GameState) => string;
}

const INTERLUDES: Interlude[] = [
  {
    id: "echo_burned",
    when: (s) => s.flags.includes("warehouse_burned"),
    title: "Callback: the warehouse",
    text: () => "A Guild clerk, drunk in the kind way, tells the warehouse story to a stranger at the next table — your fire, grown in the telling to a wall of flame with opinions. Months on, the deed has its own career now. You could correct the details. The harbor would not thank you; the story is doing work for people who were not there, which is what stories are for.",
  },
  {
    id: "echo_bell",
    when: (s) => s.flags.includes("bell_paid") || s.flags.includes("paid_for_bell"),
    title: "Callback: the bell",
    text: () => "The bell rings the hour and an old woman on the steps tells her grandson who paid for it, pointing — not at the bronze, at you. Deeds that ring get retold at the volume of the ringing. The child memorizes your face the way children memorize weather: as a fact of the world he is growing up in.",
  },
  {
    id: "witness_arcs",
    when: (s) => Object.keys(s.r27.ambitions).length >= 3,
    title: "Witnessed: other people's weather",
    text: (s) => {
      const moving = Object.entries(s.r27.ambitions).sort((a, b) => b[1] - a[1])[0];
      return `From the post's steps you watch it happen in the open street: ${moving ? nameOf(moving[0]) : "a harbor soul"}, mid-errand in the ambition the whole city could recite by now, moving like a person whose life has a direction and a deadline. The harbor's people are not scenery around your story. On the good days, yours is not the only plot in the street — and the street is better for it.`;
    },
  },
  {
    id: "reflect_first_death",
    when: (s) => s.deaths.length >= 1,
    title: "Reflection: the first empty chair",
    text: (s) => `The journal gets a page you did not plan: ${s.deaths[0] ? nameOf(s.deaths[0].npcId) : "the first of them"}, and the specific shape of a world with one fewer person in it. Not guilt — the harbor has bookkeeping for guilt. Just the record, kept honestly: what they were doing in your story, what your story is doing without them, and the chair nobody has moved yet.`,
  },
  {
    id: "heir_echo",
    when: (s) => s.generation > 1,
    title: "Echo: the name before yours",
    text: (s) => `An old crane-man tells it at the Gull like he was there, because he was: your parent, ${s.heirOf || "the Warden before you"}, and the day the harbor learned their name. This is the New Game the city plays with every generation — the old run leaves a grave, a ballad, and a version of events that the new Warden has to live beside, correct, or live up to. The echo is not a haunting. It is an inheritance with an audience.`,
  },
  {
    id: "free_echo",
    when: (s) => s.freeMode,
    title: "The life after the story",
    text: () => "The story ended; the days did not. Breakfast still costs money, the bell still rings for other people's weddings, and the harbor — which was never only a stage — keeps dealing its small honest hands. Whatever the ending said about you, the mornings get a vote too, and they vote daily.",
  },
  {
    id: "marker_reflect",
    when: (s) => s.r29.hallLost >= 100,
    title: "Reflection: the felt's tuition",
    text: (s) => `The tables have taken ${s.r29.hallLost} gold of yours, all told, a few coins at a time — the harbor's most patient tax. The page writes itself: not a vow, not a sermon. Just the number, and under it, the house edge, and under that, in smaller hand: still cheaper than some educations in this city, and more honest than most.`,
  },
  {
    id: "chair_changed",
    when: (s) => s.villainReigns.length > 1,
    title: "Callback: the chair, refilled",
    text: (s) => `The Creditor's chair has held ${s.villainReigns.length} names in your time, and the harbor has a saying now: the chair is the only honest noble in Vesskar — it never pretends to be anything but a seat, and it outlasts every sitter's story about themselves. The current holder is learning the chair's curriculum. They always do, at the chair's pace.`,
  },
];

// ================= The dawn of round twenty-nine =================

export function processDawn29(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  let cur = s;
  const notes: string[] = [];

  // Death continuity: every death on the memorial roll joins the
  // permanent archive, with the cause as the world recorded it.
  // The roll is the harbor's knowledge; the archive keeps it after
  // the news feed has long since turned over.
  {
    const known = new Set(cur.r29.deaths.map((d) => `${d.whoId}@${d.day}`));
    const fresh = cur.deaths.filter((d) => !known.has(`${d.npcId}@${d.day}`));
    if (fresh.length > 0) {
      const records: R29Death[] = fresh.map((d) => ({
        whoId: d.npcId,
        who: CAST.find((c) => c.id === d.npcId)?.name ?? d.npcId,
        day: d.day,
        believed: d.cause,
        causeShort: d.cause.split("—")[0]?.trim().slice(0, 60) ?? d.cause,
        truth: "",
        violent: /cut down|stabbed|shot|murder|killed|blade|duel|strangled|drowned by/i.test(d.cause),
        ballad: false,
        investigated: true,
        relation: "",
      }));
      cur = withR29(cur, { deaths: [...cur.r29.deaths, ...records].slice(-40) });
    }
  }

  // The book deals its card for the day.
  if (cur.r29.bookDay !== cur.day) {
    cur = withR29(cur, { bookDay: cur.day, bouts: dealBouts(cur) });
  }

  // Item 10: level-up growth, the math printed.
  const lvl = wardenLevel(cur);
  if (cur.r29.growthLevel === 0) {
    cur = withR29(cur, { growthLevel: lvl });
  } else if (lvl > cur.r29.growthLevel) {
    const lines: string[] = [];
    const growth = { ...cur.r29.growth };
    for (const id of PCT_IDS) {
      const before = pctTotal(cur, id);
      let gain = pctGrowthFor(id, before);
      if (cur.wardenAge >= 55) gain = Math.max(1, Math.floor(gain / 2)); // the years tax the drilling, not the knowledge
      growth[id] = (growth[id] ?? 0) + gain;
      const after = pctTotal({ ...cur, r29: { ...cur.r29, growth } }, id);
      if (after !== before) lines.push(`${PCT_DEFS[id].name} ${before}% → ${after}% (+${gain} at ${before}%, by round((${PCT_CAP[id]} − ${before}) × 5%))`);
    }
    cur = withR29(cur, { growth, growthLevel: lvl });
    if (lines.length > 0) {
      notes.push(`Level ${lvl}. A Warden's percentages grow the way the harbor trusts: a tad at a time, scaled to what is already there. ${lines.join(" · ")}.${cur.wardenAge >= 55 ? " Past fifty-five, the drilling pays half — the years tax the body, never the record." : ""}`);
    }
  }

  // The book settles, in the open.
  const book = [...cur.r29.book];
  let bookChanged = false;
  for (let i = 0; i < book.length; i++) {
    const bet = book[i];
    if (!bet || bet.status !== "open" || bet.settleDay > cur.day) continue;
    bookChanged = true;
    if (bet.kind === "bout") {
      const won = rand() < bet.pWin;
      if (won) {
        const ret = Math.floor(bet.stake * bet.odds);
        cur = applyEffects(cur, { gold: ret }).state;
        cur = logMoney(cur, "Gambling", ret);
        book[i] = { ...bet, status: "won", note: `${bet.pick} won. The book pays ${ret} gold on ${bet.stake}.` };
        notes.push(`The book settles: ${bet.label} — ${bet.pick} won, and ${ret} gold comes home on your ${bet.stake}.`);
      } else {
        book[i] = { ...bet, status: "lost", note: `${bet.pick} lost. The book keeps the ${bet.stake}.` };
        notes.push(`The book settles: ${bet.label} — ${bet.pick} lost, and the book keeps your ${bet.stake}, in the open, the way it pays in the open.`);
      }
    } else if (bet.kind === "chair") {
      const won = currentVillain(cur).holder !== bet.note;
      if (won) {
        const ret = Math.floor(bet.stake * bet.odds);
        cur = applyEffects(cur, { gold: ret, reputation: 2 }).state;
        cur = logMoney(cur, "Gambling", ret);
        book[i] = { ...bet, status: "won", note: `The chair fell. The book pays ${ret} gold — and the harbor adds its own line: you read the city right (+2 reputation).` };
        notes.push(`The book settles: the chair fell inside your seven days. ${ret} gold, and the particular reputation of a Warden who prices power correctly.`);
      } else {
        book[i] = { ...bet, status: "lost", note: `${currentVillain(cur).name} still holds the chair. The book keeps the ${bet.stake}.` };
        notes.push(`The book settles: the chair stands. Your ${bet.stake} stays with the house, and ${currentVillain(cur).name} keeps the seat another week.`);
      }
    } else if (bet.kind === "quiet") {
      const deathsInWindow = cur.deaths.filter((d) => d.day > bet.day && d.day <= bet.settleDay).length;
      if (deathsInWindow === 0) {
        const ret = Math.floor(bet.stake * bet.odds);
        cur = applyEffects(cur, { gold: ret }).state;
        cur = logMoney(cur, "Gambling", ret);
        book[i] = { ...bet, status: "won", note: `Three quiet days, kept. The book pays ${ret} gold.` };
        notes.push(`The book settles: three days without a death in the harbor — the rarest line on the board pays out ${ret} gold.`);
      } else {
        book[i] = { ...bet, status: "lost", note: `${deathsInWindow} death(s) in the window. The book keeps the ${bet.stake}.` };
        notes.push(`The book settles: the quiet-days line dies with the harbor's own record. The book keeps your ${bet.stake}.`);
      }
    }
  }
  if (bookChanged) cur = withR29(cur, { book });

  // The marker comes due — and then it goes where bad markers go.
  if (cur.r29.hallDebt > 0 && cur.day > cur.r29.hallDebtDue) {
    if (cur.r29.hallDebtStage === 0) {
      cur = withR29(cur, { hallDebt: cur.r29.hallDebt + 5, hallDebtStage: 1 });
      notes.push(`Your marker at the Eel is past due: 5 gold of reminder is added, and the desk-keeper's nod has changed temperature. ${cur.r29.hallDebt} gold stands against your name.`);
    } else if (cur.r12.sharkOwed <= 0) {
      const owed = cur.r29.hallDebt;
      cur = {
        ...cur,
        r12: { ...cur.r12, sharkOwed: owed, sharkDue: cur.day + 2, sharkStage: 0 },
        r29: { ...cur.r29, hallDebt: 0, hallDebtDue: 0, hallDebtStage: 0 },
      };
      cur = pushNews(cur, "A marker changes hands", `The Gilded Eel has sold a defaulted marker to the harbor's sharks — ${owed} gold, due in two dawns, at the sharks' own arithmetic. The desk-keeper regrets nothing in writing.`, "plain", "harbor");
      notes.push(`The hall sold your marker to the sharks: ${owed} gold, due in two dawns. The loanshark book holds it now — repay it from Harbor Life before the collectors start their rounds.`);
    } else {
      cur = applyEffects(cur, { health: -8 }).state;
      cur = withR29(cur, { hallDebtStage: 2 });
      notes.push("A collector from the Eel calls in person — polite, thorough, and educational at −8 Health. The marker still stands. The hall's patience is a priced item and you have spent it.");
    }
  }

  // S5: the marriage alliance lands once, the dawn after the bell.
  // (NPC_FACTIONS holds display names, not faction ids — the
  // alliance map below is the honest translation, and a partner
  // with no house in the five factions makes a personal alliance,
  // not an institutional one.)
  if (cur.married && !cur.r29.marriageSeen && cur.partnerId) {
    cur = withR29(cur, { marriageSeen: true });
    const faction = PARTNER_FACTIONS[cur.partnerId];
    if (faction) {
      cur = applyEffects(cur, { factions: { [faction]: 6 } as Partial<Record<FactionId, number>> }).state;
      notes.push(`The marriage settles into the harbor's arithmetic: ${cur.partnerName}'s house counts you family now (+6 standing with their faction), and two households' doors stand open where one did. An alliance, like a marriage, is mostly logistics with better music.`);
    } else {
      notes.push(`The marriage settles into the harbor's arithmetic: ${cur.partnerName}'s people count you family now — no faction moves for it, because their house was never one of the five. Some alliances are just a surname and a second key, and the harbor respects those too.`);
    }
  }

  // Staff: wages, and the cook's quiet work.
  if (cur.r29.staff.length > 0) {
    const wages = cur.r29.staff.length * 2;
    if (cur.gold >= wages) {
      cur = applyEffects(cur, { gold: -wages }).state;
      if (cur.r29.staff.includes("cook")) cur = applyEffects(cur, { fatigue: -6 }).state;
    } else {
      const leaving = cur.r29.staff[0] ?? "cook";
      cur = withR29(cur, { staff: cur.r29.staff.filter((x) => x !== leaving) });
      notes.push(`Your ${leaving === "cook" ? "house cook" : "watch-keeper"} leaves at dawn — wages unpaid are a language every retainer reads fluently. The house is quieter and entirely your own work again.`);
    }
  }

  // Property: rent in, trouble on schedule.
  for (const prop of PROPERTIES) {
    const held = cur.r29.props[prop.id];
    if (!held) continue;
    if (held.tenant && held.drama > 0 && cur.day > held.drama + 3) {
      cur = withR29(cur, { props: { ...cur.r29.props, [prop.id]: { tenant: false, drama: 0 } } });
      notes.push(`The trouble at ${prop.name} answered itself the hard way: the tenant left in the night rather than wait for your answer. The rooms stand empty. Landlords who let questions age get vacancies.`);
    } else if (held.tenant && held.drama === 0) {
      cur = applyEffects(cur, { gold: prop.rent }).state;
      cur = logMoney(cur, "Property", prop.rent);
      if (rand() < 0.08) {
        cur = withR29(cur, { props: { ...cur.r29.props, [prop.id]: { tenant: true, drama: cur.day } } });
        notes.push(`Trouble at ${prop.name}: the tenant's rent is short and the story is long — fever, family, the usual arithmetic. It waits on your answer in the household panel (forgive it, or put them out), and it will not wait forever.`);
      }
    } else if (!held.tenant && rand() < 0.3) {
      cur = withR29(cur, { props: { ...cur.r29.props, [prop.id]: { tenant: true, drama: 0 } } });
      notes.push(`A new tenant takes ${prop.name} — a crane-man's widow with references and a cat. Rent resumes at ${prop.rent} gold a dawn.`);
    }
  }

  // Fever waves (idea 26): winter breathes on a district.
  if (cur.r29.feverDistrict && cur.day > cur.r29.feverUntil) {
    notes.push(`The fever over ${DISTRICTS.find((d) => d.id === cur.r29.feverDistrict)?.name ?? "the district"} breaks at last — doors unmark, carts slow, and the street practices being loud again.`);
    cur = withR29(cur, { feverDistrict: "", feverUntil: 0 });
  } else if (!cur.r29.feverDistrict && seasonOf(cur.day).id === "winter" && rand() < 0.05) {
    const district = DISTRICTS[Math.floor(rand() * DISTRICTS.length)]?.id ?? "docks";
    cur = withR29(cur, { feverDistrict: district, feverUntil: cur.day + 3 });
    cur = pushNews(cur, "Fever in the lanes", `A fever wave stands over ${DISTRICTS.find((d) => d.id === district)?.name ?? "a district"} — doors marked, the Infirmary's carts out, and hands that can tend the sick wanted at both the Temple's price and the market's.`, "plain", "harbor");
    notes.push(`A fever wave settles over ${DISTRICTS.find((d) => d.id === district)?.name ?? "a district"} for three dawns. The household panel carries the tending of it — serve, or profit, as your books dictate.`);
  }

  // Crisis (idea 29): rare, scaled, and impatient.
  if (!cur.r29.crisis && cur.day >= 25 && rand() < 0.04) {
    const kinds = ["plague", "blockade", "fire"];
    const kind = kinds[Math.floor(rand() * kinds.length)] ?? "fire";
    const district = DISTRICTS[Math.floor(rand() * DISTRICTS.length)]?.id ?? "market";
    cur = withR29(cur, { crisis: { kind, district, day: cur.day } });
    cur = pushNews(cur, `A ${kind} in ${DISTRICTS.find((d) => d.id === district)?.name ?? "the district"}`, `It stands at city scale and waits on the Warden's post: answer with coin, with organization, or not at all — the district will price each door honestly.`, "plain", "harbor");
    notes.push(`A ${kind} stands over ${DISTRICTS.find((d) => d.id === district)?.name ?? "a district"} — city-scale, and waiting on your answer in the household panel. Unanswered crises curdle in three dawns.`);
  } else if (cur.r29.crisis && cur.day > cur.r29.crisis.day + 3) {
    const c = cur.r29.crisis;
    cur = withR29(cur, { crisis: null });
    cur = applyEffects(cur, { reputation: -3 }).state;
    notes.push(`The ${c.kind} in ${DISTRICTS.find((d) => d.id === c.district)?.name ?? "the district"} curdled unanswered. The district handled it the expensive way and remembers whose post stayed silent: reputation −3.`);
  }

  // The planted word grows legs (idea 5).
  const rumorNow = cur.r29.rumor;
  if (rumorNow && rumorNow.stage === 0 && cur.day >= rumorNow.day + 3) {
    cur = withR29(cur, { rumor: { ...rumorNow, stage: 1 } });
    notes.push(`Your planted word — "${rumorNow.topic}" — has grown into work: doors, names, and a price attached. The household panel carries it (verify it for coin, or ride it and take the risk with it).`);
  }

  // Unsolicited letters (idea 19): the world writes back.
  const lastLetter = cur.r29.inbox[cur.r29.inbox.length - 1];
  if (rand() < 0.16 && (!lastLetter || cur.day - lastLetter.day >= 2) && cur.r29.inbox.filter((l) => !l.answered).length < 3) {
    const living = CAST.filter((c) => !cur.dead.includes(c.id) && c.id !== "cassian" && c.id !== "pip");
    const friend = living.filter((c) => (cur.relationships[c.id] ?? 0) >= 50)[0];
    const foe = living.filter((c) => (cur.relationships[c.id] ?? 0) <= -50)[0];
    const debtor = living.filter((c) => (cur.r29.favors[c.id] ?? 0) <= -2)[0];
    const pick = foe && rand() < 0.4 ? { from: foe.id, kind: "threat", text: `You will find this city's patience is not the resource you took it for. Watch the water. — ${foe.name}` }
      : debtor ? { from: debtor.id, kind: "debt", text: `I know what the book says I owe you. Name the settlement and let us both stop carrying it. — ${debtor.name}` }
      : friend ? { from: friend.id, kind: "thanks", text: `No occasion. The harbor is short of people a letter can be written to without a reason, and you are on the list. — ${friend.name}` }
      : null;
    if (pick) {
      cur = withR29(cur, { inbox: [...cur.r29.inbox, { id: `L${cur.day}-${pick.from}`, day: cur.day, from: pick.from, kind: pick.kind, text: pick.text, answered: "" }].slice(-12) });
      notes.push(`A letter arrives, unprompted, from ${nameOf(pick.from)} — the world writing back. It waits in the household panel, and silence will answer it if you don't.`);
    }
  }

  // Favors repay themselves, sometimes (idea 18).
  const owing = Object.entries(cur.r29.favors).find(([, v]) => v >= 3);
  if (owing && rand() < 0.3 && !cur.dead.includes(owing[0] as NpcId)) {
    const gold = 12 + Math.floor(rand() * 14);
    cur = applyEffects(cur, { gold }).state;
    cur = withR29(cur, { favors: { ...cur.r29.favors, [owing[0]]: (cur.r29.favors[owing[0]] ?? 0) - 2 } });
    notes.push(`${nameOf(owing[0])} repays two favors unprompted: ${gold} gold, left with your clerk and a note that says only "the book breathes easier." Favors, left alone, accrue their own interest.`);
  }

  // The lookout's quiet work (idea 15).
  if (Object.entries(cur.r29.roles).some(([id, r]) => r === "lookout" && cur.allies.includes(id as NpcId)) && cur.heat > 0) {
    cur = applyEffects(cur, { heat: -2 }).state;
  }

  // Interludes: one every few dawns, additive only.
  if (cur.day - cur.r29.lastInterludeDay >= 3) {
    const next = INTERLUDES.find((i) => !cur.r29.interludesSeen.includes(i.id) && i.when(cur));
    if (next) {
      cur = withR29(cur, { interludesSeen: [...cur.r29.interludesSeen, next.id], lastInterludeDay: cur.day });
      cur = addJournal(cur, next.title, next.text(cur));
      notes.push(`A page writes itself in the journal: "${next.title}" — the harbor, commenting on its own record. It waits in the Codex.`);
    }
  }

  return { state: cur, notes };
}

/** What the freeform judge is told about the percentages, the hall,
 *  and the household — so typed deeds are judged against the same
 *  numbers the panels print. */
export function round29ContextLine(s: GameState): string {
  const parts = [
    `The Warden's true percentages: Weapon ${pctTotal(s, "weapon")}%, Armor ${pctTotal(s, "armor")}%, Speech ${pctTotal(s, "speech")}%, Stealth ${pctTotal(s, "stealth")}%, Luck ${pctTotal(s, "luck")}% — typed deeds that turn on these qualities are judged against these numbers.`,
  ];
  if (s.r29.hallDebt > 0) parts.push(`The Warden owes the Gilded Eel a marker of ${s.r29.hallDebt} gold, due day ${s.r29.hallDebtDue}.`);
  const cursed = Object.entries(s.r29.enchants).find(([, e]) => e.cursed);
  if (cursed) parts.push(`A turned working rides the Warden's ${itemById(cursed[0])?.name ?? "gear"} — the curse is common knowledge at the Temple and common gossip at the Eel.`);
  if (s.r29.heirloom) parts.push(`The line's heirloom, ${s.r29.heirloom.name}, is held by ${s.r29.heirloom.holder}.`);
  const pd = parentDeathOf(s);
  if (pd) parts.push(`This Warden inherited the seal: the previous Warden, ${pd.who}, is dead — the world believes they ${pd.causeShort}. Everyone who knew them knows this Warden is their ${isNamedHeir(s) ? "named heir" : "child"} and judges them as a new person carrying an old name — inherited standing is an echo, never the parent returned. ${pd.truth && !pd.investigated ? "The printed story of the death has a seam in it that people who would know have noticed; the truth itself is not common knowledge and nobody states it plainly." : ""}`);
  if (s.r29.crisis) parts.push(`A ${s.r29.crisis.kind} stands over ${DISTRICTS.find((d) => d.id === s.r29.crisis?.district)?.name ?? "a district"}, unanswered.`);
  return parts.join(" ");
}

// Re-exported so the panel and audit share one source for the cast's
// own percentages (S3: the same rules price everyone).
export function npcPercentages(s: GameState, id: string): { weapon: number; armor: number; level: number; age: number } {
  const prow = npcProwess(s, id as NpcId);
  return {
    weapon: clamp(Math.round(prow * 0.62), 5, 95),
    armor: clamp(Math.round(prow * 0.45), 5, 90),
    level: npcLevel(s, id as NpcId),
    age: Math.round((CAST_AGES[id as NpcId] ?? 35) + (s.day - 1) * 0.5),
  };
}

/** The back room's stock: contraband moves only through the Eel's
 *  desk (buyContra/fenceContra), never a merchant's shelf — the
 *  items carry no merchant exclusivity because no merchant, honest
 *  or otherwise, stocks them. */
export const R29_ITEM_IDS = CONTRA_TIERS.map((t) => t.id);
