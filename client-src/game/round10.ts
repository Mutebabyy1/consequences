// Round ten — two systems the harbor was missing.
//
// (1) COMBAT TRAINING. Every class tree now grows combat branches —
// Brawling, Marksmanship, Toughness — bought with the same skill
// points as everything else, flavored by class (the Enforcer trains
// all three; the Shadow never learned to stand and take a hit; the
// Sawbones knows where bodies break). Training does not replace the
// Power stat: it SHAPES it in a fight. Close work multiplies Power by
// the Brawling tier, shot work by the Marksmanship tier, and Toughness
// turns a fraction of every violent consequence aside. The supporting
// arts live at tier 2 of each track: Disarm (Brawling), First Shot
// (Marksmanship), the Look (Toughness). Every duel, war, hit, ambush,
// assassination, prison escape, and heist that resolves in this game
// reads the profile below — the numbers in the skill descriptions are
// the numbers the harbor uses.
//
// (2) HEARTS, KEPT HONESTLY. Partner choice follows the player's own
// real-life interest: the orientation the Warden named at creation is
// the Warden's law, and every soul in the harbor has one of their own.
// A heart that cannot answer yours declines — kindly, finally, and
// never as a puzzle to be solved with enough gifts. Where two parents
// of the same gender build a family, the line grows through the
// foundling door instead: adoption, carrying the dynasty's full weight
// — heir, tree, name, and all.

import { CAST, effectivePower, type GameState, type NpcId } from "./types";

// ---------------- Combat training ----------------

export type CombatTrack = "brawl" | "shot" | "tough";

export const COMBAT_BRANCH_TRACK: Record<string, CombatTrack> = {
  Brawling: "brawl",
  Marksmanship: "shot",
  Toughness: "tough",
};

const COMBAT_ID_PATTERN = /_(brawl|shot|tough)_([1-8])$/;

/** The highest tier held in each combat track. Combat skill ids carry
 *  their track and tier in their name (`<class>_brawl_2`), so the
 *  profile reads straight off the skill list — presets and forged
 *  builds alike, no tree lookup needed, and this module stays free of
 *  import cycles. Learning is sequential within a branch (the trees
 *  enforce it), so the max tier held IS the training. */
export function combatTiers(skills: readonly string[]): Record<CombatTrack, number> {
  const tiers: Record<CombatTrack, number> = { brawl: 0, shot: 0, tough: 0 };
  for (const id of skills) {
    const m = COMBAT_ID_PATTERN.exec(id);
    if (!m) continue;
    const track = m[1] as CombatTrack;
    const tier = Number(m[2]);
    if (tier > tiers[track]) tiers[track] = tier;
  }
  return tiers;
}

/** Power, shaped for a fight: +8% per tier of the relevant track. */
export function shapePower(base: number, tier: number): number {
  return Math.round(base * (1 + 0.08 * tier));
}

/** The fraction of violent harm Toughness turns aside, by tier.
 *  Round thirty deepened the track to eight tiers; the first three
 *  rungs keep the exact numbers round ten published, and the climb
 *  continues at a diminishing step, as the skill text states. */
export function guardFor(toughTier: number): number {
  return [0, 0.12, 0.25, 0.38, 0.46, 0.52, 0.57, 0.61, 0.64][
    Math.max(0, Math.min(8, toughTier))
  ] ?? 0;
}

export interface CombatProfile {
  tiers: Record<CombatTrack, number>;
  /** Effective Power in a close fight (fists, blades, grapples). */
  melee: number;
  /** Effective Power in a fight settled by shot. */
  shot: number;
  /** The better of the two — what open violence feels from you. */
  any: number;
  /** 0..0.38 — the share of violent Health loss your training ignores. */
  guard: number;
  /** Brawling II: blades leave hands around you. */
  disarm: boolean;
  /** Marksmanship II: you shoot first. */
  firstStrike: boolean;
  /** Toughness II: you are hard to start on. */
  intimidate: boolean;
}

/** The pure core: a skill list and a base Power. The shared-world
 *  server mirrors these exact numbers from a Warden's stored skills. */
export function combatProfileForSkills(
  skills: readonly string[],
  basePower: number,
): CombatProfile {
  const tiers = combatTiers(skills);
  const melee = shapePower(basePower, tiers.brawl);
  const shot = shapePower(basePower, tiers.shot);
  return {
    tiers,
    melee,
    shot,
    any: Math.max(melee, shot),
    guard: guardFor(tiers.tough),
    disarm: tiers.brawl >= 2,
    firstStrike: tiers.shot >= 2,
    intimidate: tiers.tough >= 2,
  };
}

export function combatProfile(s: GameState): CombatProfile {
  return combatProfileForSkills(s.skills, effectivePower(s));
}

/** A violent Health loss (a positive number of points), as a trained
 *  body actually takes it. */
export function violenceTaken(amount: number, skills: readonly string[]): number {
  if (amount <= 0) return amount;
  return Math.max(0, Math.round(amount * (1 - guardFor(combatTiers(skills).tough))));
}

/** Event choices that are, plainly, fights — their outcomes bend to
 *  combat training in the event resolver. */
export const FIGHT_CHOICE_IDS = new Set([
  "mug_fight",
  "mug_fight_bare",
  "watch_fight",
  "raid_fight",
  "knife_fight",
]);

/** What the consequence engine should know about the Warden's hands. */
export function combatContextLine(s: GameState): string {
  const p = combatProfile(s);
  const trained =
    p.tiers.brawl > 0 || p.tiers.shot > 0 || p.tiers.tough > 0;
  if (!trained) return "";
  const parts: string[] = [];
  if (p.tiers.brawl > 0)
    parts.push(`brawling tier ${p.tiers.brawl} (close-fight Power ${p.melee})`);
  if (p.tiers.shot > 0)
    parts.push(`marksmanship tier ${p.tiers.shot} (shot-fight Power ${p.shot})`);
  if (p.tiers.tough > 0)
    parts.push(`toughness tier ${p.tiers.tough} (takes ${Math.round(p.guard * 100)}% less from violence)`);
  const arts: string[] = [];
  if (p.disarm) arts.push("disarms attackers");
  if (p.firstStrike) arts.push("shoots first");
  if (p.intimidate) arts.push("is hard to start on — folk hesitate");
  return `The Warden is combat-trained: ${parts.join("; ")}${arts.length ? `; ${arts.join(", ")}` : ""}. Judge any fight they start or suffer by those numbers, not by raw Power alone — a trained Warden wins fights an untrained one loses, and walks away from blades that would gut a softer seal-bearer.`;
}

// ---------------- Hearts ----------------

export interface Heart {
  gender: string; // "Woman" | "Man" | "Nonbinary" | "" (never stated)
  orientation: string; // one of ORIENTATIONS (round8), or "" (never stated)
}

/** Every soul of the cast, in the flesh — the half of them the harbor
 *  has always known and the game now keeps honestly. */
export const NPC_HEARTS: Record<NpcId, Heart> = {
  mara: { gender: "Woman", orientation: "Anyone my heart answers to" },
  isolde: { gender: "Woman", orientation: "Women" },
  tomas: { gender: "Man", orientation: "Women" },
  sella: { gender: "Woman", orientation: "Anyone my heart answers to" },
  pip: { gender: "Man", orientation: "" }, // a child — no heart on any record, and never a partner
  bram: { gender: "Man", orientation: "Men" },
  odessa: { gender: "Woman", orientation: "Anyone my heart answers to" },
  kasper: { gender: "Man", orientation: "Anyone my heart answers to" },
  yara: { gender: "Woman", orientation: "Women" },
  anselm: { gender: "Man", orientation: "Anyone my heart answers to" },
  nessa: { gender: "Woman", orientation: "Men" },
  joren: { gender: "Man", orientation: "Anyone my heart answers to" },
  ines: { gender: "Woman", orientation: "Women" },
  vex: { gender: "Man", orientation: "Anyone my heart answers to" },
  corin: { gender: "Man", orientation: "My own business" },
  lace: { gender: "Woman", orientation: "Anyone my heart answers to" },
  ana: { gender: "Woman", orientation: "Anyone my heart answers to" },
  fen: { gender: "Man", orientation: "Anyone my heart answers to" },
  verity: { gender: "Woman", orientation: "No one — the harbor is enough" },
  roan: { gender: "Man", orientation: "Women" },
  ivo: { gender: "Man", orientation: "Anyone my heart answers to" },
  harrow: { gender: "Man", orientation: "Women" },
  tammas: { gender: "Man", orientation: "" }, // a lifer's heart is his own archive; never a partner regardless
  rook: { gender: "Woman", orientation: "Anyone my heart answers to" },
  cassian: { gender: "Man", orientation: "My own business" }, // his refusal stands on its own record, elsewhere
  mirela: { gender: "Woman", orientation: "Anyone my heart answers to" },
  cato: { gender: "Man", orientation: "Women" },
  nadia: { gender: "Woman", orientation: "Women" },
  sef: { gender: "Man", orientation: "Anyone my heart answers to" },
  runa: { gender: "Woman", orientation: "Men" },
};

/** The harbor loves who are not of the cast. */
export const GEN_HEARTS: Record<string, Heart> = {
  "gen:nettie": { gender: "Woman", orientation: "Anyone my heart answers to" },
  "gen:alder": { gender: "Man", orientation: "Anyone my heart answers to" },
  "gen:bea": { gender: "Woman", orientation: "Women" },
};

export function heartOf(id: string): Heart | undefined {
  return (
    (NPC_HEARTS as Record<string, Heart>)[id] ?? GEN_HEARTS[id] ?? undefined
  );
}

const NO_ONE = "No one — the harbor is enough";
const ANYONE = "Anyone my heart answers to";
const PRIVATE = "My own business";

/** Does a heart that answers to `orientation` answer to a person of
 *  `gender`? Unstated genders are never guessed at, and a private heart
 *  is taken at its word — it may answer; the game does not pry. */
function answersTo(orientation: string, gender: string): boolean {
  if (!orientation || orientation === PRIVATE) return true;
  if (orientation === NO_ONE) return false;
  if (orientation === ANYONE) return true;
  if (orientation === "Women") return gender !== "Man";
  if (orientation === "Men") return gender !== "Woman";
  return true;
}

export interface HeartGate {
  ok: boolean;
  /** When not ok: the truth of it, in the harbor's voice. Final, and
   *  never a lock that effort, gifts, or regard can pick. */
  reason: string;
}

/** The two-sided gate every partnership passes: the Warden's own word
 *  about their heart, and the other soul's word about theirs. */
export function heartGate(warden: Heart, other: Heart, otherName: string): HeartGate {
  if (warden.orientation === NO_ONE) {
    return {
      ok: false,
      reason:
        "Your heart answers to no one — that was your own word at the seal, and the harbor keeps it. The harbor is enough. You said so, and Vesskar believes you.",
    };
  }
  if (!answersTo(warden.orientation, other.gender)) {
    return {
      ok: false,
      reason: `Your heart does not answer this way — you named who it answers to at the seal, and the game keeps your word the way it keeps everyone's. This is not a door effort opens; it was never your door.`,
    };
  }
  if (other.orientation === NO_ONE) {
    return {
      ok: false,
      reason: `${otherName}'s heart answers to no one — vows, the harbor, a life already spoken for by their own word. That is not coldness and it is not a lock to pick. It is a whole person's truth, and Vesskar lets it stand.`,
    };
  }
  if (!answersTo(other.orientation, warden.gender)) {
    const toward =
      other.orientation === "Women"
        ? "women"
        : other.orientation === "Men"
          ? "men"
          : "elsewhere";
    return {
      ok: false,
      reason: `${otherName}'s heart answers to ${toward} — it always has, and it is not a verdict on you. Some doors are simply not doors for a given pair of people, however the harbor otherwise esteems them both. The game will not let you argue a heart out of its own shape.`,
    };
  }
  return { ok: true, reason: "" };
}

/** The gate for one named soul of Vesskar against this Warden's heart. */
export function partnerHeartGate(s: GameState, id: string): HeartGate {
  const other = heartOf(id);
  if (!other) return { ok: true, reason: "" };
  const name =
    CAST.find((c) => c.id === id)?.name ?? otherNameFallback(id);
  return heartGate(
    { gender: s.identity.gender, orientation: s.identity.orientation },
    other,
    name,
  );
}

function otherNameFallback(id: string): string {
  if (id === "gen:nettie") return "Nettie Ferro";
  if (id === "gen:alder") return "Alder Marr";
  if (id === "gen:bea") return "Bea Solano";
  return "That soul";
}

/** How a child comes to this partnership: of the body, or through the
 *  foundling door. Only a stated pair of same-gender parents routes to
 *  adoption — an unstated heart is never presumed upon. */
export function familyPath(s: GameState): "birth" | "adoption" {
  if (!s.partnerId) return "birth";
  const other = heartOf(s.partnerId);
  const mine = s.identity.gender;
  if (!other || !mine) return "birth";
  if (mine === "Woman" && other.gender === "Woman") return "adoption";
  if (mine === "Man" && other.gender === "Man") return "adoption";
  return "birth";
}

/** What the consequence engine should know about hearts, when the
 *  Warden stated theirs at the seal. */
export function heartContextLine(s: GameState): string {
  const o = s.identity.orientation;
  if (!o || o === PRIVATE) return "";
  const lines: string[] = [
    `The Warden's heart answers to: ${o} — their own word at the seal, and this world keeps it.`,
  ];
  lines.push(
    "Every soul of the cast has a heart of their own, with its own direction: a person whose heart cannot answer the Warden's declines romance kindly and finally, whatever their regard — never narrate past such a refusal, never let gifts, persistence, or power argue a heart out of its shape. Regard, friendship, alliance, and loyalty are untouched by this; only the marriage bed has a gate, and the gate is who people ARE.",
  );
  return lines.join(" ");
}
