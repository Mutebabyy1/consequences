// The children of the slain — the choice itself.
//
// Round eight's first draft made every child of a Warden-slain soul
// an avenger on a timer. That was wrong, and the correction is the
// whole design: children are individuals. When a parent dies by a
// hand, each child falls somewhere on a spectrum decided by THEIR
// bond with that parent, how cruel that parent was to them, and how
// the killer treats the house afterward — and the road can change
// as the years argue. This module is the pure core: scoring, the
// decision, and the death registration both dawns (round eight's
// news loop and round thirteen's drift) build on. It imports only
// types and the world clock, so nothing cycles.

import {
CAST,
type GameState,
type LineageEntry,
type NpcId,
type SlainChildPath,
type SlainChildRecord,
} from "./types";
import { CHILD_YEAR_DAYS } from "./round7";

/** Deterministic hash → [0,1). A child's inner life is seeded by who
 *  they are, never by the clock: the same child decides the same way
 *  on every reload, and different children decide differently. */
export function hash01(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** How cruel each soul is as a parent, in their own house, behind
 *  the door the harbor doesn't see through. The chair outranks the
 *  table: whoever holds it is raised-to-cruelty by the job itself. */
const PARENT_CRUELTY: Partial<Record<NpcId, number>> = {
  vex: 85, corin: 70, lace: 65, kasper: 60, rook: 60, harrow: 55,
  cassian: 50, sella: 45, ivo: 40, mara: 35, fen: 30, isolde: 30,
  roan: 35, yara: 25, ines: 20, joren: 20, verity: 15, ana: 15,
  nessa: 12, bram: 12, odessa: 10, tomas: 8, anselm: 5, tammas: 25,
  pip: 0,
};

export function parentCruelty(s: GameState, parentId: string): number {
  const base = PARENT_CRUELTY[parentId as NpcId] ?? 35;
  if (parentId !== "" && parentId === s.villainId) return Math.max(85, base);
  return base;
}

/** The child's bond with their parent: seeded per child, 15..95.
 *  Some children adored a monster. Some barely knew a saint. */
export function childBondFor(lineageId: string, parentName: string): number {
  return Math.round(15 + hash01(`bond:${lineageId}:${parentName}`) * 80);
}

export function lineageAge(s: GameState, e: LineageEntry): number {
  return Math.max(0, Math.floor((s.day - e.bornDay) / CHILD_YEAR_DAYS));
}

/** The decision itself. Inputs: the bond, the cruelty, how the
 *  killer has treated the house since, and the child's age.
 *  - A cruel parent's unloved child TURNS: the killer is thanked.
 *  - A devoted child of any parent, grown, takes the knife road.
 *  - Grief with weight behind it settles into the family HATE.
 *  - The middle forgives — at a penance's price when the bond was
 *    real, freely when it wasn't, or when kindness has been shown. */
export function decidePath(
  bond: number,
  cruelty: number,
  treatment: number,
  age: number,
): SlainChildPath {
  if (cruelty >= 55 && bond <= 40) return "turned";
  const score = bond - cruelty * 0.55 + treatment;
  if (age >= 16 && bond >= 68 && score >= 30) return "revenge";
  if (score >= 30) return "hate";
  return "forgive";
}

/** Forgiveness with a real bond behind it names a price; without
 *  one, or after real kindness, it comes free. */
export function penanceFor(bond: number, treatment: number): number {
  if (bond < 45 || treatment >= 20) return 0;
  return 15 + Math.round(bond / 2);
}

export const PATH_LABEL: Record<SlainChildPath, string> = {
  undecided: "still deciding — grief is young",
  hate: "carries the family hate",
  forgive: "has forgiven the killer",
  revenge: "is hunting the killer",
  turned: "turned on their parent's memory",
};

export function pathNote(name: string, parentName: string, killerName: string, path: SlainChildPath): string {
  switch (path) {
    case "revenge":
      return `When ${parentName} was killed by ${killerName}, ${name} took the knife road — the harbor will hear of it when they are grown and ready.`;
    case "hate":
      return `When ${parentName} was killed by ${killerName}, ${name} took up the family hate — cold war, not knives: schemes, doors closed, a name spoken coldly at the table.`;
    case "forgive":
      return `When ${parentName} was killed by ${killerName}, ${name} forgave — truly, which in Vesskar is the rarest entry in any book.`;
    case "turned":
      return `When ${parentName} was killed by ${killerName}, ${name} thanked the killer and broke with the house — the parent's cruelty had spent the child's grief before the killer ever arrived.`;
    default:
      return `${name} lost ${parentName} to ${killerName}'s hand, and is still deciding what that makes them.`;
  }
}

const withR13 = (s: GameState, patch: Partial<GameState["r13"]>): GameState => ({
  ...s,
  r13: { ...s.r13, ...patch },
});
export { withR13 };

/** Register a death with every child it orphans. Called from round
 *  eight's death loop for ANY attributed kill — the Warden's hand,
 *  an NPC's, the web's. Each living lineage child of the victim gets
 *  a record and a road; the tree's note is written at the same
 *  moment. Returns the lineage ids whose road is REVENGE (the only
 *  road round eight turns into a scheduled attempt on the Warden),
 *  plus the dawn notes the harbor speaks aloud. */
export function registerDeath(
  s: GameState,
  victim: { id: string; name: string },
  killer: string,
): { state: GameState; revengeIds: string[]; notes: string[] } {
  let cur = s;
  const revengeIds: string[] = [];
  const notes: string[] = [];
  const killerName =
    killer === "warden"
      ? "the Warden"
      : (CAST.find((c) => c.id === killer)?.name ?? killer);
  const children = cur.lineage.filter(
    (l) =>
      l.diedDay <= 0 &&
      l.name !== "(unnamed)" &&
      l.parents.includes(victim.name) &&
      !cur.r13.slain[l.id],
  );
  for (const l of children.slice(0, 12)) {
    if (Object.keys(cur.r13.slain).length >= 60) break;
    const bond = childBondFor(l.id, victim.name);
    const cruelty = parentCruelty(cur, victim.id);
    const age = lineageAge(cur, l);
    const treatment =
      killer === "warden" ? (cur.karma >= 30 ? 6 : cur.karma <= -30 ? -6 : 0) : 0;
    const path: SlainChildPath = age < 8 ? "undecided" : decidePath(bond, cruelty, treatment, age);
    const rec: SlainChildRecord = {
      lineageId: l.id,
      name: l.name,
      parentId: victim.id,
      parentName: victim.name,
      killer,
      path,
      bond,
      cruelty,
      treatment,
      decidedDay: cur.day,
      penanceGold: path === "forgive" ? penanceFor(bond, treatment) : 0,
      penanceDone: false,
      parentAlive: false,
      funeralHonored: false,
      funeralSeen: false,
      majority: age >= 16,
      softDawns: 0,
      lastSupportDay: -99,
      settled: false,
    };
    cur = withR13(cur, { slain: { ...cur.r13.slain, [l.id]: rec } });
    cur = {
      ...cur,
      lineage: cur.lineage.map((e) =>
        e.id === l.id
          ? { ...e, note: `${e.note} ${pathNote(l.name, victim.name, killerName, path)}`.trim() }
          : e,
      ),
    };
    if (path === "revenge" && killer === "warden") {
      revengeIds.push(l.id);
      notes.push(
        `Somewhere in the harbor, ${l.name} — a child of ${victim.name} — has learned whose hand did it, and chosen the knife road. Not weather: mail. It arrives when they are grown and ready, and not one dawn before.`,
      );
    } else if (path === "hate") {
      notes.push(
        `${l.name}, a child of ${victim.name}, has taken up the family hate against ${killerName} — no knives, something slower: doors, schemes, a cold name at every table that will have them.`,
      );
    } else if (path === "turned") {
      notes.push(
        `The harbor is still talking about it: ${l.name}, ${victim.name}'s own child, has thanked ${killerName} and broken with the house. Whatever that parent was behind their own door, the child's grief was spent long before the killer arrived.`,
      );
    } else if (path === "forgive") {
      notes.push(
        rec.penanceGold > 0
          ? `${l.name}, a child of ${victim.name}, will forgive ${killerName} — at a price: ${rec.penanceGold} gold of penance, paid to the house, in the open. Forgiveness in Vesskar is real. It is rarely free.`
          : `${l.name}, a child of ${victim.name}, has forgiven ${killerName} — freely, which the harbor trusts least and remembers longest.`,
      );
    } else {
      notes.push(
        `${l.name} lost ${victim.name} to ${killerName}'s hand and is too young for the harbor to know what it makes them. The decision comes with the years. It always comes.`,
      );
    }
  }
  return { state: cur, revengeIds, notes };
}
