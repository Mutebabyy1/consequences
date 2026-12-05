// Round fourteen — FREE WILL, PRICED HONESTLY.
//
// The headline: children are a choice, for every soul in Vesskar.
// A person — Warden, cast, or harbor NPC — may live months or years
// with no children at all, and then surface with a family (a late
// brood, capped at five to a line), or may answer the question
// "never" and have that answer respected absolutely, by the game
// and by every soul in it. The price of "never" is stated plainly
// and never preached: when a childless soul dies, the bloodline
// ends with them. Heritage closes. What they built passes out of
// the line — by their will's routing, or scattered to creditors,
// kin of other houses, and the harbor. Generational wealth dies
// with the name that made it. To each their own: that is what free
// will means, and the harbor keeps both halves of the bargain.
//
// Riding the same book: the insurance desk and the sly partner
// (staged accidents, payouts, investigations, trials); NPCs bound
// by the SAME law as the Warden (schemes need timing, gather heat,
// and fail in public); the Watch career, with undercover work; and
// loot recovery — what was taken from you sits in the taker's
// hideout until you take it back.

import {
CAST,
addJournal,
applyEffects,
defaultR14,
defaultR15,
type GameState,
type InsurancePolicy,
type LootEntry,
type NpcId,
type NpcScheme,
type R14Stance,
} from "./types";
import { pushNews } from "./round8";
import { NPC_TEMPER, npcName, npcProwess, wardenProwess } from "./round12";
import { deathNoticeItem, heirCandidates, wardenDeathRecord } from "./round7";
import { DISTRICTS } from "./systems";
import { hash01 } from "./slain";
import type { FactionId } from "./types";

/** The district a soul calls home — where their house, and their
 *  hideout, stands. */
export function districtOfNpc(npcId: string): string {
  return DISTRICTS.find((d) => (d.faces as string[]).includes(npcId))?.id ?? "docks";
}

const factionDelta = (faction: string, delta: number): Partial<Record<FactionId, number>> => {
  const out: Partial<Record<FactionId, number>> = {};
  out[faction as FactionId] = delta;
  return out;
};

export type R14Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R14Result => ({ state, note });

export const KID_CAP = 5;

const withR14 = (s: GameState, patch: Partial<GameState["r14"]>): GameState => ({
  ...s,
  r14: { ...s.r14, ...patch },
});
export { withR14 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ================= Who has children, and how many =================

/** Children of a cast soul that the tree currently shows. The r14
 *  counter is the authority (the tree prunes at 160 entries); the
 *  tree count is the floor. Either way, the cap is five. */
export function npcKidCount(s: GameState, npcId: string): number {
  const name = npcName(npcId);
  const inTree = s.lineage.filter(
    (l) => l.parents.includes(name) && l.generation === 2,
  ).length;
  return Math.max(s.r14.npcKids[npcId] ?? 0, inTree);
}

/** A soul's answer, as the harbor has learned it. Deterministic per
 *  soul — personality, not dice: roughly a quarter of the harbor
 *  answers "never", in their own time and for their own reasons. */
export function evaluateNpcStance(npcId: string): R14Stance {
  return hash01(`stance:${npcId}`) < 0.26 ? "childless" : "open";
}

export function npcStanceOf(s: GameState, npcId: string): R14Stance {
  return s.r14.npcStance[npcId] ?? evaluateNpcStance(npcId);
}

const LATE_CHILD_NAMES = [
  "Wren", "Joss", "Petra", "Odo", "Marisol", "Fenna", "Cato", "Lira",
  "Bram", "Sella", "Tomas", "Ines", "Yara", "Nessa", "Corin", "Odessa",
  "Tammas", "Isolde", "Roan", "Ana", "Joren", "Mara", "Ivo", "Vesna",
];
const SPOUSES = [
  "a spouse the harbor rarely sees", "a partner from the far shore",
  "a harbor love, kept quiet", "a spouse from their old life",
  "a partner the Crier hasn't named yet",
];

/** A child surfaces in a cast soul's line: born to them, or revealed
 *  — a family kept elsewhere, across the water or behind a door the
 *  harbor never knocked on. Either way the tree records them whole. */
function surfaceChild(
  s: GameState,
  npcId: string,
  ageYears: number,
  rand: () => number,
): GameState {
  const name = LATE_CHILD_NAMES[Math.floor(rand() * LATE_CHILD_NAMES.length)]!;
  const spouse = SPOUSES[Math.floor(rand() * SPOUSES.length)]!;
  const id = `late_${npcId}_${s.day}_${s.r14.npcKids[npcId] ?? 0}`;
  if (s.lineage.some((l) => l.id === id)) return s;
  return {
    ...s,
    lineage: [
      ...s.lineage,
      {
        id,
        name,
        parents: `${npcName(npcId)} & ${spouse}`,
        generation: 2,
        bornDay: s.day - ageYears * 2,
        diedDay: 0,
        note:
          ageYears > 0
            ? `A child of ${npcName(npcId)}'s, surfaced in the harbor after years elsewhere — the harbor is relearning the shape of that house. A child is a child whenever they arrive.`
            : `Born to ${npcName(npcId)} late, and entirely on time. The harbor's next generation does not keep office hours.`,
      },
    ].slice(-160),
    r14: {
      ...s.r14,
      npcKids: { ...s.r14.npcKids, [npcId]: (s.r14.npcKids[npcId] ?? 0) + 1 },
    },
  };
}

// ================= The Warden's own answer =================

export function setWardenStance(s: GameState, stance: R14Stance): R14Result {
  if (s.r14.wardenStance === stance)
    return done(s, stance === "childless"
      ? "The answer stands, because you gave it. Nothing in Vesskar will argue you out of it."
      : "That is already your answer. The harbor has it written down.");
  let cur = withR14(s, { wardenStance: stance, stanceDay: s.day });
  if (stance === "childless") {
    cur = addJournal(cur, "The answer I chose",
      `I have settled the oldest question a life gets asked, and I settled it my way: no children. Not from bitterness and not from fear — from the same free will this harbor runs on. I know the price, and I say it back without flinching: when I die, my line dies with me. The name, the house, everything I built — it passes out of the blood, by my will or to the wind. That is the bargain. It is mine. Let the record show I made it with my eyes open.`);
    return done(cur, s.expecting
      ? "Settled — with one kindness the harbor insists on recording: the child already on the way is yours and welcomed, and the answer governs what comes after. From here: no children. The line will end with you, by your own word, and everything you build will pass by your will or scatter. No soul in Vesskar will argue. That, too, is in the record."
      : "Settled, freely, and recorded the way you said it: no children. The harbor respects a settled answer — no partner will press, no priest will scheme, no dawn will reopen it behind your back. The price rides with the choice, stated once and never preached: when you die, your bloodline and heritage end with you, and what you built passes out of the line by your will or scatters to the harbor. To each their own. The book keeps your answer exactly as given.");
  }
  if (stance === "open") {
    cur = addJournal(cur, "The door, reopened",
      `I have reopened the question I once closed. Whatever I decided before, I decide now with the same free will: children may come to this house, early or late, by blood or by the foundling door. A line is not a debt. It is a door — and mine stands open.`);
    return done(cur, "Reopened, by the only hand allowed to reopen it: yours. Children may come to this house now — by birth, by the foundling door, at whatever age life chooses to ask. The harbor updates its book without comment. It was always your page.");
  }
  return done(cur, "Unsettled, then — which is also an answer, and the harbor is patient. Life may ask again, in its own time, or not at all. Nothing is owed either way.");
}

// ================= Lines, endings of lines, and what passes =================

export interface LineStatus {
  livingChildren: number;
  livingGrandchildren: number;
  hasBloodHeir: boolean;
  namedHeirId: string; // "" = none
  namedHeirName: string;
  extinct: boolean; // the line ends with this Warden
  chosen: boolean; // the ending of the line was the Warden's stated choice
  label: string;
  routing: string[]; // where everything goes — no asset is ever orphaned
}

/** Where a dead Warden's holdings go. Every asset class has a named
 *  fate under every will state: the harbor does not lose property
 *  down the back of the book. */
export function estateRouting(s: GameState): string[] {
  const will = s.r12.willHeir;
  const out: string[] = [];
  const heirName =
    will === "temple"
      ? "the Bell Temple, by your will"
      : will === "crew"
        ? "your crew, to divide as they see fit, by your will"
        : will.startsWith("child:")
          ? "the child your will names"
          : will && CAST.some((c) => c.id === will)
            ? `${npcName(will)}, named in your will`
            : "";
  for (const b of s.businesses) {
    out.push(
      heirName
        ? `${b.name} passes to ${heirName}.`
        : `${b.name} is sold at the Counting-House auction; the coin settles its debts and the rest scatters to the harbor. No will named a keeper, so the market keeps it.`,
    );
  }
  if (s.bank.savings > 0)
    out.push(
      heirName
        ? `Your banked ${s.bank.savings} gold passes to ${heirName} — the bank honors a written wish.`
        : `Your banked ${s.bank.savings} gold, unwilled, goes to settle the book: creditors first, the Counting-House's fee after, and what little remains to the harbor poor-box.`,
    );
  if (s.gold > 0)
    out.push(
      heirName
        ? `The ${s.gold} gold you carried is inventoried by the Watch and delivered to ${heirName}.`
        : `The ${s.gold} gold you carried is inventoried by the Watch; unclaimed within the season, it is gone — the harbor's oldest tax.`,
    );
  out.push(
    s.base.level > 0
      ? heirName
        ? `Your house above the post passes to ${heirName}, stash and all.`
        : "Your house above the post is let to a new tenant within the month. Houses outlive names in Vesskar; that is not cruelty, it is carpentry."
      : "You kept no house of your own; there is nothing for the harbor to let.",
  );
  return out;
}

export function lineStatus(s: GameState): LineStatus {
  const livingChildren = s.children.filter((c) => c.alive);
  const childNames = new Set(s.children.map((c) => c.name).filter(Boolean));
  const livingGrandchildren = s.lineage.filter(
    (l) =>
      l.generation >= 3 &&
      l.diedDay <= 0 &&
      [...childNames].some((n) => l.parents.includes(n)),
  ).length;
  const will = s.r12.willHeir;
  const namedHeirId =
    will && CAST.some((c) => c.id === will) && !s.dead.includes(will as NpcId)
      ? will
      : "";
  const extinct = livingChildren.length === 0 && livingGrandchildren === 0;
  return {
    livingChildren: livingChildren.length,
    livingGrandchildren,
    hasBloodHeir: heirCandidates(s).length > 0,
    namedHeirId,
    namedHeirName: namedHeirId ? npcName(namedHeirId) : "",
    extinct,
    chosen: s.r14.wardenStance === "childless",
    label: !extinct
      ? "The line goes on"
      : s.r14.wardenStance === "childless"
        ? "A closed book — closed by choice"
        : "A closed book",
    routing: estateRouting(s),
  };
}

/** The seal passes to a named heir of no blood: the will's person,
 *  taking up the post, the property, and the grudges — a line
 *  continued by choice and paper rather than birth. */
export function namedHeirState(parent: GameState, npcId: string): GameState | null {
  const npc = CAST.find((c) => c.id === npcId);
  if (!npc || parent.dead.includes(npcId as NpcId)) return null;
  const relationships = Object.fromEntries(
    Object.entries(parent.relationships).map(([id, v]) => [id, Math.round(v * 0.75)]),
  ) as GameState["relationships"];
  const heir: GameState = {
    ...parent,
    wardenName: npc.name,
    heirOf: `${parent.wardenName || "the fallen Warden"}'s named heir — no blood, all choice`,
    health: 100,
    fatigue: 0,
    injuries: [],
    buffs: [],
    heat: Math.min(parent.heat, 30),
    sentence: 0,
    arrestPending: false,
    schemes: 0,
    bail: 0,
    bailDenied: false,
    onBail: false,
    bailBy: "",
    bailDebt: 0,
    power: clamp(Math.round(npcProwess(parent, npcId as NpcId)), 10, 80),
    relationships,
    record: [],
    pendingEvent: null,
    wardenAge: parent.castAges[npcId as NpcId] ?? 32,
    partnerStrayed: false,
    lastHomeDay: parent.day,
    partnerId: "",
    partnerName: "",
    partnerDay: 0,
    married: false,
    expecting: null,
    children: [],
    familyActs: {},
    allies: parent.allies.filter((a) => a !== npcId && !parent.dead.includes(a)),
    // Round thirty-two: the Iron bargain dies with the Warden who
    // swore it — a named heir takes the seal, not the oath. The
    // house's companion stays with the house; the road moment and
    // the starving count are the dead's own, and stay buried.
    r32: {
      ...parent.r32,
      iron: false,
      starveDays: 0,
      pendingTravel: "",
      travelFrom: "",
      travelDest: "",
      companion: parent.r32.companion
        ? {
            ...parent.r32.companion,
            lastWhy: "you are the name the fallen Warden wrote down, and this house — its table, its habits, its memory — is the one they chose to stay with",
            neglectDays: 0,
            warnedDay: 0,
          }
        : null,
    },
    flags: [
      ...parent.flags.filter(
        (f) => f !== "mortal_wound" && f !== "villain_seat_open" && f !== "starved_death",
      ),
      "named_heir",
    ],
    r15: defaultR15(),
    r14: {
      ...defaultR14(),
      npcStance: parent.r14.npcStance,
      npcKids: parent.r14.npcKids,
      extinctions: parent.r14.extinctions,
      extinctionChecked: parent.r14.extinctionChecked,
      schemes: parent.r14.schemes,
      npcJailed: parent.r14.npcJailed,
      npcHeat: parent.r14.npcHeat,
      loot: parent.r14.loot,
      campaign: parent.r14.campaign,
    },
    notices: [
      `The will is read, and the seal passes — not to blood, but to the name the fallen Warden wrote down: ${npc.name}. The harbor argues about it for a week and then does what it always does with a settled fact: it adjusts. The property, the businesses, and every grudge transfer with the paper.`,
      ...parent.notices,
    ].slice(0, 5),
  };
  // Death continuity, the paper road: the fallen Warden's death is
  // news in the world the named heir wakes into, and the archive
  // keeps it exactly as it does for blood.
  const death = wardenDeathRecord(parent);
  const notice = deathNoticeItem(parent, death);
  const heirWithNews: GameState = {
    ...heir,
    news: [...heir.news, notice],
    r20: {
      ...heir.r20,
      pressBook: [...heir.r20.pressBook, notice].slice(-60),
    },
    r29: {
      ...heir.r29,
      parentDeath: death,
      deaths: [...heir.r29.deaths, death].slice(-40),
    },
  };
  return addJournal(
    heirWithNews,
    "An inheritance of paper",
    `I am ${npc.name}. I share no blood with the Warden whose seal I now hold — what I share is a signature, theirs, at the bottom of a will. They chose me out of everyone the harbor offered, and the harbor has opinions about that, and the harbor can keep them. The line ends with them; everyone knows it. What continues is the work, the house, and the name they told me to carry carefully. I intend to.`,
  );
}

/** An heir — by blood or by paper — is a new person with their own
 *  answer to make. The world's book (stances learned, extinctions,
 *  schemes, loot) carries; the personal book (the stance, the
 *  policy, the partner file, the Watch career) starts clean. */
export function inheritLineBook(s: GameState): GameState {
  return {
    ...s,
    // Catch-up for a continuing line (round fourteen, classes pass):
    // an heir starts behind the harbor their parent faced — two
    // skill points toward closing the gap, once per succession.
    skillPoints: s.skillPoints + 2,
    // The everyday book is a life, and the heir's life is their own.
    r15: defaultR15(),
    r14: {
      ...defaultR14(),
      npcStance: s.r14.npcStance,
      npcKids: s.r14.npcKids,
      extinctions: s.r14.extinctions,
      extinctionChecked: s.r14.extinctionChecked,
      schemes: s.r14.schemes,
      npcJailed: s.r14.npcJailed,
      npcHeat: s.r14.npcHeat,
      loot: s.r14.loot,
      campaign: s.r14.campaign,
    },
  };
}

// ================= Insurance, and the sly partner =================

export interface InsuranceTier {
  id: string;
  name: string;
  payout: number;
  premium: number; // gold, every dawn
  fee: number; // gold, once, at signing
  blurb: string;
}

export const INSURANCE_TIERS: InsuranceTier[] = [
  { id: "harbor", name: "Harbor Policy", payout: 150, premium: 1, fee: 10, blurb: "A modest policy at the Counting-House desk: a season's wages for whoever you name, if the harbor takes you." },
  { id: "counting", name: "Counting-House Policy", payout: 400, premium: 3, fee: 25, blurb: "Serious money, seriously witnessed. Enough to change a beneficiary's life — which is precisely the danger the desk warns you about, in writing, while smiling." },
  { id: "bell", name: "Bell Covenant", payout: 900, premium: 7, fee: 60, blurb: "The Temple underwrites it and the Counting-House counts it: a fortune, paid to your named beneficiary within a day of your death. Fortunes have motives built in. Choose the name like it matters, because it does." },
];

export const tierById = (id: string) => INSURANCE_TIERS.find((t) => t.id === id);

/** Some hearts are capable of the arithmetic. Seeded per soul, like
 *  everything else about who a person is. */
export function partnerGreed(partnerId: string): number {
  if (partnerId === "lace") return 0.95;
  if (partnerId === "kasper") return 0.8;
  return 0.25 + hash01(`greed:${partnerId}`) * 0.65;
}

export function buyInsurance(s: GameState, tierId: string, beneficiary: string): R14Result {
  const tier = tierById(tierId);
  if (!tier) return done(s, "The desk has no such policy. Three kinds, plainly priced — the harbor's one honest shelf.");
  if (s.r14.policy) return done(s, "One policy at a time — the desk will cancel the standing one first, if you ask, but it will not stack your death into a portfolio.");
  if (s.gold < tier.fee + tier.premium)
    return done(s, `The ${tier.name} wants ${tier.fee} gold at signing and ${tier.premium} a dawn after. The desk is sympathetic and entirely unmoved.`);
  const beneficiaryName =
    beneficiary === "partner"
      ? s.partnerName || "your partner"
      : beneficiary === "eldest-child"
        ? "your eldest grown child"
        : beneficiary === "temple"
          ? "the Bell Temple"
          : beneficiary === "crew"
            ? "your crew, divided by the captain's book"
            : beneficiary === "estate"
              ? "your estate and its creditors"
              : npcName(beneficiary);
  if (beneficiary === "partner" && !s.partnerId)
    return done(s, "Name a partner as beneficiary when you have one. The desk insures lives, not hypotheticals.");
  const policy: InsurancePolicy = {
    tier: tier.id,
    beneficiary,
    beneficiaryName,
    sinceDay: s.day,
    missedPremiums: 0,
  };
  const cur = {
    ...withR14(s, { policy }),
    gold: s.gold - tier.fee - tier.premium,
  };
  return done(cur, `Signed, witnessed, and filed: the ${tier.name}. If the harbor takes you while it stands, ${beneficiaryName} collects ${tier.payout} gold — and the desk pays fast, which everyone at the signing understands is both the comfort and the risk. Premium: ${tier.premium} gold a dawn, drawn from your purse at first light. Miss two dawns running and the policy lapses, and your death goes back to being merely sad.`);
}

export function cancelInsurance(s: GameState): R14Result {
  if (!s.r14.policy) return done(s, "No policy stands to cancel.");
  const cur = withR14(s, { policy: null });
  return done(cur, "Cancelled at the desk, in the open, with the beneficiary informed by the same post that informs everyone. Whatever arithmetic anyone was doing with your name, it no longer balances.");
}

/** The inquiry into a partner's "accident": two dawns of questions,
 *  then a verdict the evidence decides — not the player's hope and
 *  not the partner's smile. */
export function investigatePartner(s: GameState): R14Result {
  const pc = s.r14.partnerCase;
  if (pc.stage !== "suspicion")
    return done(s, "There is no open question to investigate. Accidents, in Vesskar, are usually accidents — which is exactly what makes the other kind so hard to see.");
  if (s.gold < 25) return done(s, "A quiet inquiry costs 25 gold — questions asked by people who are paid to forget they asked them.");
  let cur = { ...s, gold: s.gold - 25 };
  cur = withR14(cur, {
    partnerCase: {
      ...pc,
      stage: "investigating",
      verdictDay: s.day + 2,
      evidence: clamp(pc.evidence + (s.r14.watch.enlisted ? 15 : 0), 0, 100),
    },
  });
  return done(cur, "The inquiry begins the way all true things begin in Vesskar: quietly, and at a price. Two dawns of questions — the ropeway crew, the stair carpenter, the horse's owner, the cup-bearer. Nobody is accused. Everybody is counted. What the evidence says at the end of it, the law will say after.");
}

// ================= The Watch: career and cover =================

export const WATCH_RANKS = [
  { name: "Constable", salary: 5, meritNeeded: 0 },
  { name: "Sergeant", salary: 9, meritNeeded: 3 },
  { name: "Inspector", salary: 15, meritNeeded: 7 },
  { name: "Captain", salary: 23, meritNeeded: 12 },
  { name: "Commander of the Watch", salary: 34, meritNeeded: 18 },
] as const;

export const COVER_FACTIONS: { id: string; name: string; npcs: NpcId[] }[] = [
  { id: "ledger", name: "the Pale Ledger", npcs: ["corin", "lace", "rook"] },
  { id: "docks", name: "the Dock Crews", npcs: ["bram", "ana", "joren"] },
  { id: "guild", name: "the Guild's back rooms", npcs: ["harrow", "kasper", "sella"] },
];

const COVER_NAMES = ["Joss the quiet cousin", "a clerk who owes the Watch a favor", "the new hand off the night ferry", "a cousin of a cousin, vouched for twice"];

export function enlistWatch(s: GameState): R14Result {
  const w = s.r14.watch;
  if (w.enlisted) return done(s, "You already wear the seal's other face. The Watch keeps one Warden at a time, and it is you.");
  if (s.sentence > 0) return done(s, "The Watch does not enlist from the Salt Cells. Serve the days; the desk will still be there, and so will its opinion of you.");
  if (s.heat >= 40) return done(s, `The desk looks at your wanted page — heat ${Math.round(s.heat)} — and slides the enlistment book shut. Come back when the Watch is not actively hunting the applicant.`);
  if (s.r12.deemedEvil) return done(s, "The harbor has deemed you evil, and the Watch — whatever else it is — is the harbor's arm. Do enough good that the verdict lifts, and the book opens again.");
  const cur = withR14(s, {
    watch: { ...w, enlisted: true, rank: 0, enlistedDay: s.day },
  });
  return done(cur, "Enlisted: Constable of the Watch, sworn before the desk and the bell. It is a real job now — a salary at dawn, duties to work, cases that close or don't, and a promotion ladder climbed in arrests and closed files. The harbor will have opinions about a Warden in Watch colors. The harbor has opinions about everything; this one it says to your face.");
}

export function resignWatch(s: GameState): R14Result {
  const w = s.r14.watch;
  if (!w.enlisted) return done(s, "You hold no Watch post to resign.");
  const cur = withR14(s, {
    watch: { ...defaultR14().watch, merit: w.merit, casesClosed: w.casesClosed, arrests: w.arrests },
  });
  return done(cur, "The seal is handed back across the desk, and the desk — to its credit — asks no questions it doesn't already know the answers to. Whatever cover you were living dies quietly with the resignation; the file keeps what it gathered, sealed. The harbor notes that you served, and how long, and moves on to newer weather.");
}

export function watchDuty(s: GameState): R14Result {
  const w = s.r14.watch;
  if (!w.enlisted) return done(s, "Duties are for the enlisted. The Watch pays its own.");
  if (s.sentence > 0) return done(s, "You are in the Salt Cells. The only duty available is the salt yard's, and it doesn't come with a seal.");
  if (w.dutyDay === s.day) return done(s, "One duty a day. The Watch runs on shifts, not enthusiasm.");
  if (s.heat >= 60) return done(s, "The desk won't roster you — your own wanted page is too warm. Whatever the Watch is to you now, it is not a hiding place.");
  let cur = { ...s, gold: s.gold + 4 + w.rank * 2 };
  cur = withR14(cur, { watch: { ...w, dutyDay: s.day } });
  // A duty can close a case: the hottest file on the desk is usually
  // somebody the harbor already fears.
  const hot = Object.entries(cur.r14.npcHeat)
    .filter(([id, h]) => h >= 40 && !cur.dead.includes(id as NpcId) && (cur.r14.npcJailed[id] ?? 0) <= cur.day)
    .sort((a, b) => b[1] - a[1])[0];
  if (hot) {
    const [id] = hot;
    cur = withR14(cur, {
      npcJailed: { ...cur.r14.npcJailed, [id]: cur.day + 4 },
      npcHeat: { ...cur.r14.npcHeat, [id]: 20 },
      watch: { ...cur.r14.watch, merit: cur.r14.watch.merit + 1, arrests: cur.r14.watch.arrests + 1, casesClosed: cur.r14.watch.casesClosed + 1 },
    });
    cur = pushNews(cur, "AN ARREST ON THE WARDEN'S WATCH", `${npcName(id)} was taken by the Watch — the arresting officer being none other than the Warden, whose two seals are becoming a harbor joke with a body count. The cells hold them for now. The file holds them longer.`, "plain", id);
    return done(cur, `Duty done, and the day's pay with it — and the hot file closed by your own hand: ${npcName(id)}, whose heat on the Watch's books had ripened past ignoring, taken in and celled for four dawns. Merit noted. The harbor is still deciding whether a Warden in Watch colors is reassuring or the opposite. So is the Watch.`);
  }
  if (Math.random() < 0.4) {
    cur = withR14(cur, { watch: { ...cur.r14.watch, merit: cur.r14.watch.merit + 1, casesClosed: cur.r14.watch.casesClosed + 1 } });
    return done(cur, "Duty done: a patrol walked, a toll dispute unknotted, a missing manifest found in the one place nobody had looked because it was obvious. A case closes, and the desk notes your merit in its small, grudging hand. The pay is the pay. The file is the pension.");
  }
  return done(cur, "Duty done: bells answered, doors knocked on, a drunk crew walked home before the harbor had to have an opinion. No case closed today — most of the law is this, and the harbor is quieter for it than it will ever thank anyone for.");
}

/** Work the partner file from inside the Watch — or, with no open
 *  file, work the desk's cold cases. */
export function watchInvestigate(s: GameState): R14Result {
  const w = s.r14.watch;
  if (!w.enlisted) return done(s, "Investigations are Watch work. Enlist, or hire the inquiry like a civilian.");
  if (w.dutyDay === s.day) return done(s, "One duty a day, and investigation is a duty. Tomorrow the file will still be there — files are patient. It's people who aren't.");
  const pc = s.r14.partnerCase;
  let cur = withR14(s, { watch: { ...w, dutyDay: s.day } });
  if (pc.stage === "suspicion") {
    cur = withR14(cur, {
      partnerCase: { ...pc, stage: "investigating", verdictDay: s.day + 2, evidence: clamp(pc.evidence + 15, 0, 100) },
    });
    return done(cur, "You open the file yourself, in uniform, which changes the questions people answer. The 'accident' gets a case number, a page, and your name at the top of it. Two dawns of real inquiry now — and if there is anything under the accident, the Watch's own methods will find its edges.");
  }
  if (pc.stage === "investigating") {
    cur = withR14(cur, { partnerCase: { ...pc, evidence: clamp(pc.evidence + 18, 0, 100) } });
    return done(cur, "A day inside the file: witnesses re-walked, the scene measured twice, a carpenter's invoice that doesn't match the carpenter. The file thickens. Whatever the verdict is, it will be an honest one — you are making sure of it personally, which is either integrity or obsession, and the desk has stopped asking which.");
  }
  if (Math.random() < 0.45) {
    cur = withR14(cur, { watch: { ...cur.r14.watch, merit: cur.r14.watch.merit + 1, casesClosed: cur.r14.watch.casesClosed + 1 } });
    return done(cur, "A cold case, warmed: an old toll robbery whose one living witness finally talks to a Warden wearing the Watch's seal. The file closes. Merit noted, in the small hand. This is how ranks are actually made — not in glory, in paperwork that holds.");
  }
  return done(cur, "A day of questions that mostly answer themselves into other questions. No file closes. The desk notes the hours anyway — investigation is the one Watch virtue that compounds quietly.");
}

export function startCover(s: GameState, factionId: string): R14Result {
  const w = s.r14.watch;
  const f = COVER_FACTIONS.find((c) => c.id === factionId);
  if (!f) return done(s, "The desk keeps covers for three houses: the Pale Ledger, the Dock Crews, and the Guild's back rooms.");
  if (!w.enlisted) return done(s, "Undercover is Watch work. Enlist first — the cover has to belong to somebody, and the desk won't lend it to a civilian.");
  if (w.rank < 1) return done(s, "Covers are a Sergeant's trust and up. Work the duties, close the cases, earn the rank — then the desk will risk a name on you.");
  if (w.coverFaction) return done(s, `You are already inside ${COVER_FACTIONS.find((c) => c.id === w.coverFaction)?.name ?? "a house"} as ${w.coverName}. One false life at a time; two is how people get buried under the wrong name.`);
  if (s.sentence > 0) return done(s, "Not from the cells. Covers are built in daylight, slowly.");
  const coverName = COVER_NAMES[Math.floor(Math.random() * COVER_NAMES.length)]!;
  const cur = withR14(s, {
    watch: { ...w, coverFaction: f.id, coverSince: s.day, coverEvidence: 0, coverName },
  });
  return done(cur, `The cover is built the way the desk builds them: slowly, and out of true things. You are ${coverName}, newly arrived inside ${f.name}, with a past that checks because most of it happened. Every dawn inside gathers evidence into the file — and every dawn inside is a dawn the house might learn your real name. When the file is fat enough, you choose the moment to burn it. Or it chooses you. That is the whole of the job, and nobody honest calls it safe.`);
}

export function leaveCover(s: GameState): R14Result {
  const w = s.r14.watch;
  if (!w.coverFaction) return done(s, "No cover stands to leave.");
  const cur = withR14(s, { watch: { ...w, coverFaction: "", coverSince: 0, coverEvidence: 0, coverName: "" } });
  return done(cur, "You walk out of the false life the slow way — a debt called in, a boat taken, a name that stops being answered to. The file keeps its evidence, sealed and partial. Nobody inside knows they were watched. That is the quiet ending, and in this trade quiet endings are the good ones.");
}

export function burnCover(s: GameState): R14Result {
  const w = s.r14.watch;
  const f = COVER_FACTIONS.find((c) => c.id === w.coverFaction);
  if (!f) return done(s, "No cover stands to burn.");
  if (w.coverEvidence < 50)
    return done(s, `The file holds ${Math.round(w.coverEvidence)} of what a court needs. Burn now and the arrests won't hold — the desk wants 50 or better before it spends a cover this expensive.`);
  let cur = s;
  const targets = f.npcs.filter((id) => !cur.dead.includes(id)).slice(0, 2);
  const jailed: Record<string, number> = { ...cur.r14.npcJailed };
  const heatMap: Record<string, number> = { ...cur.r14.npcHeat };
  for (const id of targets) {
    jailed[id] = cur.day + 6;
    heatMap[id] = 80;
  }
  cur = withR14(cur, {
    npcJailed: jailed,
    npcHeat: heatMap,
    watch: {
      ...cur.r14.watch,
      coverFaction: "",
      coverSince: 0,
      coverEvidence: 0,
      coverName: "",
      merit: cur.r14.watch.merit + 2,
      arrests: cur.r14.watch.arrests + targets.length,
    },
  });
  cur = applyEffects(cur, {
    heat: 8,
    factions: factionDelta(f.id === "ledger" ? "ledger" : f.id === "docks" ? "docks" : "guild", -10),
  }).state;
  cur = pushNews(cur, "THE COVER BURNS", `The Watch moved on ${f.name} at dawn — warrants, names, a file months in the making. ${targets.map((t) => npcName(t)).join(" and ")} were taken to the Salt Cells. Whoever the inside hand was, the house will be counting its cousins for a year. The Warden's name is being said in that house now, in a new tone.`, "plain", "watch");
  return done(cur, `Burned — on your word, at your hour, which is the only luxury the job allows. The warrants land together: ${targets.map((t) => npcName(t)).join(" and ")} taken, celled for six dawns, the file read aloud in a room with no windows. Merit +2, and the house you lived inside now knows your face was the false one (heat +8, their standing toward you curdles). Somebody in that house will remember this longer than the sentence. Somebody always does.`);
}

// ================= Loot recovery =================

const HIDEOUTS: Record<string, string[]> = {
  docks: ["a tide-locked store under the Crane Pier", "a sail-loft above the fish smoke-houses"],
  market: ["a rented room behind the silk stalls", "a cellar under a shuttered bakery"],
  temple: ["a pilgrim's cell let under a false name", "a dry crypt off the bell-foundry yard"],
  counting: ["a clerk's lodging above the exchange", "a strong-room sublet in a dead man's name"],
  veil: ["a garret at the top of the Veil Steps", "a smuggler's cache behind a false wall"],
};

export function lootPlaceFor(holderId: string, district: string): string {
  const pool = HIDEOUTS[district] ?? HIDEOUTS.docks!;
  return pool[Math.floor(hash01(`loot:${holderId}:${district}`) * pool.length)]!;
}

export function scoutLoot(s: GameState, lootId: string): R14Result {
  const entry = s.r14.loot.find((l) => l.id === lootId);
  if (!entry) return done(s, "Nothing of yours waits in that place — or the trail has gone cold past finding.");
  if (entry.scouted) return done(s, `Already found: your things sit at ${entry.place}, in ${entry.district}. What remains is the taking back.`);
  if (s.gold < 10) return done(s, "Finding a hideout costs 10 gold — doors watched, drinks bought, a name repeated until it echoes.");
  const cur = {
    ...s,
    gold: s.gold - 10,
    r14: {
      ...s.r14,
      loot: s.r14.loot.map((l) => (l.id === lootId ? { ...l, scouted: true } : l)),
    },
  };
  return done(cur, `Found. What ${entry.holderName} took from your house sits at ${entry.place}, in ${entry.district} — ${entry.gold} gold${entry.itemName ? ` and your ${entry.itemName}` : ""}, kept the way thieves keep things: together, and guarded by the fact of the place itself. It will wait there. Loot always waits. The taking back is the part that needs a plan — or just a Warden.`);
}

export function raidLoot(s: GameState, lootId: string, rand: () => number = Math.random): R14Result {
  const entry = s.r14.loot.find((l) => l.id === lootId);
  if (!entry) return done(s, "Nothing of yours waits in that place.");
  if (!entry.scouted) return done(s, "Find it first. Raiding a guess is just burglary with confidence.");
  if (s.familyActs["loot_raid"] === s.day)
    return done(s, "One raid a day. Doors remember being tried, and so do the people behind them.");
  let cur: GameState = { ...s, familyActs: { ...s.familyActs, loot_raid: s.day } };
  const holderAlive = entry.holderId !== "" && !cur.dead.includes(entry.holderId as NpcId);
  const holderJailed = entry.holderId !== "" && (cur.r14.npcJailed[entry.holderId] ?? 0) > cur.day;
  let defense = holderAlive ? npcProwess(cur, entry.holderId as NpcId) + 12 : 16;
  if (holderJailed) defense -= 16;
  const atk = wardenProwess(cur) + rand() * 25;
  const def = defense + rand() * 20;
  if (atk > def) {
    cur = applyEffects(cur, { gold: entry.gold, heat: 6 }).state;
    if (entry.itemId)
      cur = { ...cur, inventory: { ...cur.inventory, [entry.itemId]: (cur.inventory[entry.itemId] ?? 0) + 1 } };
    cur = { ...cur, r14: { ...cur.r14, loot: cur.r14.loot.filter((l) => l.id !== lootId) } };
    return done(cur, `Taken back. The door at ${entry.place} opens the way doors open for a Warden who has done the arithmetic first — and there it all is: ${entry.gold} gold${entry.itemName ? `, and your ${entry.itemName}` : ""}, exactly where ${entry.holderName} left it, because loot is patient and thieves are busy. Heat +6: a door was forced in ${entry.district}, and the Watch writes such things down. What was yours is yours again. The harbor respects repossession.`);
  }
  cur = applyEffects(cur, { health: -12, heat: 10 }).state;
  return done(cur, `It goes badly at ${entry.place} — ${holderAlive ? `${entry.holderName}'s people were home, and ready, and the arithmetic was theirs this time` : "the place was trapped and watched by whoever inherited the lease"}. You come away bleeding (−12 Health) and known (heat +10), and your things stay where they are. Loot is patient. So, now, must you be: heal, grow, or wait for the holder's luck to change — a cell, a grave, a worse enemy. The place isn't going anywhere.`);
}

// ================= The campaign director's book =================

export interface ChapterObjective {
  id: string;
  chapter: number;
  label: string;
  desc: string;
  gold: number;
  reputation: number;
  check: (s: GameState) => boolean;
}

export const CHAPTER_OBJECTIVES: ChapterObjective[] = [
  { id: "ch1_clean", chapter: 1, label: "Clean hands into the Ascent", desc: "Reach chapter 2 with wanted heat under 25.", gold: 20, reputation: 0, check: (s) => s.heat < 25 },
  { id: "ch1_known", chapter: 1, label: "A name in the harbor", desc: "Reach chapter 2 with reputation 45 or better.", gold: 0, reputation: 4, check: (s) => s.reputation >= 45 },
  { id: "ch2_bound", chapter: 2, label: "Bound and kept", desc: "Reach chapter 3 with an ally sworn at your side.", gold: 25, reputation: 0, check: (s) => s.allies.length > 0 },
  { id: "ch2_house", chapter: 2, label: "A house of your own", desc: "Reach chapter 3 with your base improved at least once.", gold: 25, reputation: 0, check: (s) => s.base.level >= 1 },
];

/** "The harbor remembers" — the chapter briefing, composed from the
 *  run's actual record: who is dead, who holds the chair, what the
 *  family looks like, and what the Watch thinks of you. */
export function chapterBriefing(s: GameState, chapter: number): string {
  const deadNames = s.deaths.slice(-3).map((d) => CAST.find((c) => c.id === d.npcId)?.name ?? d.npcId);
  const holder = s.villainId === "warden" ? "you hold the villain's chair yourself" : s.villainId ? `${npcName(s.villainId)} holds the villain's chair` : "the villain's chair stands unsettled";
  const family = s.children.filter((c) => c.alive).length;
  const house = s.partnerId
    ? `You share your life with ${s.partnerName}${s.married ? ", married before the bell" : ""}${family > 0 ? `, and ${family} ${family === 1 ? "child" : "children"} of your line live` : ""}.`
    : "You keep your own house, and your own counsel.";
  const heatLine = s.heat >= 65 ? "The Watch is actively hunting you." : s.heat >= 35 ? "The Watch keeps a warm page with your name on it." : "The Watch's page on you is short, for now.";
  return `Chapter ${chapter} opens on this harbor: ${holder}. ${deadNames.length > 0 ? `The recent dead: ${deadNames.join(", ")} — the harbor remembers them, and so, in their several ways, do their children. ` : "No fresh graves the Crier is selling. "}${house} ${heatLine} What you did in the chapters behind you is not prologue here; it is evidence, and every house in the city keeps its own copy.`;
}

export const PREP_ACTIONS: { id: string; label: string; detail: string; gold: number }[] = [
  { id: "prep_scout", label: "Walk the ground first", detail: "Scout the finale's ground yourself: +3 Power, permanently — ground you have walked is ground you own.", gold: 0 },
  { id: "prep_bribe", label: "Buy a clerk's silence", detail: "30 gold: a Ledger clerk loses a page with your name on it. Heat −15.", gold: 30 },
  { id: "prep_feed", label: "Feed the harbor first", detail: "25 gold of bread and coal before the end: karma +6, reputation +4. Endings land differently in a fed city.", gold: 25 },
  { id: "prep_drill", label: "Drill your people", detail: "A day of hard practice with your allies: +8 Loyalty each. Whoever stands with you at the end should know the steps.", gold: 0 },
];

export function doPrep(s: GameState, prepId: string): R14Result {
  const prep = PREP_ACTIONS.find((p) => p.id === prepId);
  if (!prep) return done(s, "No such preparation is on the director's list.");
  if (s.r14.campaign.prepDone.includes(prepId)) return done(s, "Done, and done once — preparation repeated is just anxiety with a budget.");
  if (s.gold < prep.gold) return done(s, `That preparation costs ${prep.gold} gold. Intentions are not legal tender at the Counting-House.`);
  let cur = { ...s, gold: s.gold - prep.gold };
  if (prepId === "prep_scout") cur = applyEffects(cur, { power: 3 }).state;
  if (prepId === "prep_bribe") cur = applyEffects(cur, { heat: -15 }).state;
  if (prepId === "prep_feed") cur = applyEffects(cur, { karma: 6, reputation: 4 }).state;
  if (prepId === "prep_drill" && cur.allies.length > 0)
    cur = applyEffects(cur, {
      loyalty: Object.fromEntries(cur.allies.map((a) => [a, 8])) as Partial<Record<NpcId, number>>,
    }).state;
  cur = withR14(cur, { campaign: { ...cur.r14.campaign, prepDone: [...cur.r14.campaign.prepDone, prepId] } });
  return done(cur, `${prep.label}: done, and written into how the ending will go. ${prep.detail}`);
}

/** The twenty campaign improvements, as the director keeps them —
 *  each one a real system or a real surface in the game, listed in
 *  the Help section so a player can find every one of them. */
export const CAMPAIGN_FEATURES: { title: string; text: string }[] = [
  { title: "Villain & quiet-man interludes", text: "Between chapters, the journal gains an interlude — the chair's holder and the quiet man, moving in the dark between your decisions." },
  { title: "Multi-approach missions", text: "Every main-mission scene also takes free-typed approaches — force, talk, money, stealth — judged by the consequence engine against the same record." },
  { title: "Companion missions", text: "Allies run errands with real risk and real returns, and protector children intercept what the harbor sends at you." },
  { title: "Fail-forward", text: "Failed quests and missed deadlines settle in the world and change it; failure redirects the story instead of ending it." },
  { title: "Deadline missions", text: "Quest deadlines resolve without you if you let them — the world does not wait, and later chapters inherit the result." },
  { title: "Road-specific crossroads", text: "Crossroads scenes and endings read your declared road — good, evil, or neutral — and the Ledger adapts its weather to it." },
  { title: "Set pieces", text: "The campaign's authored peaks — the vault, the blockade, the bell — sit inside a world that also raids, wars, and schemes between them." },
  { title: "Multi-solution bosses", text: "The chair can be taken by the knife, by exposure, by buyout, or by succession — the kill web and the courts are all doors." },
  { title: "Shadow missions", text: "The shadow clue-chain runs beneath the campaign: ten clues, four beats, a confrontation that must be earned fact by fact." },
  { title: "Chapter branching", text: "Chapter 2 deals from how chapter 1 actually ended — your flags, your dead, your openings (no two beginnings)." },
  { title: "Prep phases", text: "In chapter 3, the Director's panel offers real preparations — scouting, bribes, feeding the harbor, drilling your people — each once, each permanent." },
  { title: "Chapter briefings", text: "“The harbor remembers”: at every chapter turn, a briefing composed from your actual record — the dead, the chair, your house, your heat." },
  { title: "Optional objectives", text: "Each early chapter carries two optional objectives with real rewards, judged honestly at the chapter turn." },
  { title: "Mid-mission betrayals", text: "Bound foes sell you, allies crack at low loyalty, partners stray or worse — betrayal is a system, not a script." },
  { title: "The adaptive Ledger", text: "The rival climbs against your playstyle, the chair's holder schemes on a calendar, and the quiet man's strings move regard at dawn." },
  { title: "New Game+", text: "After any finished run, the next Warden on this device may carry a legacy modifier — a purse, a scar, a name, or a mark — chosen at creation." },
  { title: "Repeat-player QoL", text: "Seeds replay a beginning on purpose, seen openings never repeat back-to-back, and the recap rebuilds your story before you resume." },
  { title: "Campaign timeline", text: "The Director's panel renders your chronicle as a timeline, chapter by chapter — the whole campaign at a glance." },
  { title: "A deepened finale", text: "The finale is state-reactive: memorial chairs for your dead, your family's presence, your preparations, and your road all speak in it." },
  { title: "Aftermath board", text: "After any ending, free life continues — and the board lists every open thread: quests, penances, loot, schemes, and houses still owed." },
];

// ================= The dawn =================

const ACCIDENTS = [
  { place: "the ropeway above the Counting-House Row", how: "a cable, half-cut through, that sang and gave at the worst span of the crossing" },
  { place: "the stair down from your own house", how: "a tread, loosened with a craftsman's patience, that folded under your weight in the dark" },
  { place: "the Crane Pier at the changing of the watch", how: "a load that slipped its sling a half-second after you passed beneath — a half-second the rigger swears was not in the rope" },
  { place: "your own kitchen, of all places", how: "a cup that tasted of almonds and winter, poured by hands the house trusts" },
];

export function processDawn14(
  s: GameState,
  rand: () => number = Math.random,
  chapter = 1,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  let cur = s;

  // ---- The harbor learns everyone's answer, in its own time ----
  {
    const learned: Record<string, R14Stance> = { ...cur.r14.npcStance };
    let changed = false;
    for (const c of CAST) {
      if (cur.dead.includes(c.id) || learned[c.id]) continue;
      learned[c.id] = evaluateNpcStance(c.id);
      changed = true;
    }
    if (changed) cur = withR14(cur, { npcStance: learned });
  }

  // ---- Late children: years childless, then a family ----
  if (cur.day >= 8 && rand() < 0.055) {
    const candidates = CAST.filter((c) => {
      if (cur.dead.includes(c.id)) return false;
      if ((cur.r14.npcJailed[c.id] ?? 0) > cur.day) return false;
      if (npcStanceOf(cur, c.id) === "childless") return false;
      if (npcKidCount(cur, c.id) >= KID_CAP) return false;
      const age = cur.castAges[c.id] ?? 30;
      return age >= 21 && age <= 55;
    });
    if (candidates.length > 0) {
      const npc = candidates[Math.floor(rand() * candidates.length)]!;
      const have = npcKidCount(cur, npc.id);
      // A soul long childless sometimes surfaces with the whole
      // brood at once — a family kept elsewhere, now come home.
      const brood = have === 0 && cur.day >= 20 && rand() < 0.3;
      const want = brood ? 2 + Math.floor(rand() * 3) : 1;
      const count = Math.min(want, KID_CAP - have);
      for (let i = 0; i < count; i++) {
        const ageYears = brood ? Math.floor(rand() * 13) : 0;
        cur = surfaceChild(cur, npc.id, ageYears, rand);
      }
      if (count > 0) {
        note(
          brood
            ? `The harbor is relearning the shape of ${npc.name}'s house: children — ${count} of them — have surfaced there, after years in which the whole city assumed there were none. A family kept elsewhere, across the water or behind a quiet door, now come home. The tree records them whole, as it records everyone.`
            : `A bell for a birth, rung late and rung gladly: ${npc.name} has a child. Years with none, and then — life, asking its oldest question at its own hour and getting a yes. The tree adds the name.`,
        );
        if (rand() < 0.5)
          cur = pushNews(cur, "A HOUSE, RELEARNED", `${npc.name}'s household is not what the harbor assumed. Children have surfaced there — the tree at the Temple has the names, and the Crier has the decency, this once, to simply be pleased.`, "plain", npc.id);
      }
    }
  }

  // ---- Life-stage moments: the trade-off, felt, never nagged ----
  {
    const seen = new Set(cur.r14.momentsSeen);
    const livingKids = cur.children.filter((c) => c.alive).length;
    const mark = (id: string, text: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      cur = withR14(cur, { momentsSeen: [...seen] });
      note(text);
    };
    if (cur.r14.wardenStance === "childless" && livingKids === 0) {
      if (cur.wardenAge >= 40)
        mark("childless_40", "A quiet hour, unremarkable except to you: the harbor is full of other people's children learning the names of boats, and your house is exactly as you arranged it — yours. You chose this. The choosing still feels like choosing, which is more than most arrangements can say. The book notes the moment without comment, the way you asked it to.");
      if (cur.wardenAge >= 55)
        mark("childless_55", "At the Infirmary, a clerk asks — kindly, forms being forms — who should be told if the worst happens, and who inherits. You give the answer your will already holds. It is a short form, for you. Other people's are longer. Neither is a tragedy; they are just different shapes of a life, and yours is the shape you picked with your eyes open.");
    } else if (cur.r14.wardenStance === "undecided" && livingKids === 0 && !cur.expecting) {
      if (cur.wardenAge >= 45)
        mark("undecided_45", "Someone who loves you — there are a few, whatever the harbor says — asks the question once, gently, the way it is asked at this age: whether children were ever part of the plan. There is no wrong answer and no deadline the game will impose. The Family panel holds both doors, and both stay yours. That is the whole of the matter, and it is enough.");
    } else if (cur.r14.wardenStance === "open" && livingKids === 0 && !cur.expecting && cur.day >= 30) {
      mark("open_late", "The harbor's children are not the only ones who arrive late. Your own door stands open by your own word — and in Vesskar, 'speak of a child' is a sentence that works at any age the harbor grants you. Whenever. If ever. The asking is the easy part; it always was.");
    }
  }

  // ---- Insurance: premiums fall due at first light ----
  if (cur.r14.policy) {
    const tier = tierById(cur.r14.policy.tier);
    if (!tier) {
      cur = withR14(cur, { policy: null });
    } else if (cur.gold >= tier.premium) {
      cur = { ...cur, gold: cur.gold - tier.premium, r14: { ...cur.r14, policy: { ...cur.r14.policy, missedPremiums: 0 } } };
    } else {
      const missed = cur.r14.policy.missedPremiums + 1;
      if (missed >= 2) {
        const beneficiaryName = cur.r14.policy.beneficiaryName;
        cur = withR14(cur, { policy: null });
        note(`The ${tier.name} has lapsed — two dawns of premiums unpaid, and the desk closes a file the way it opens one: without malice and without appeal. If the harbor takes you now, it takes you uninsured, and ${beneficiaryName} gets a condolence instead of a fortune.`);
      } else {
        cur = withR14(cur, { policy: { ...cur.r14.policy, missedPremiums: missed } });
        note(`The ${tier.name}'s premium — ${tier.premium} gold — could not be drawn this dawn. One more missed dawn and the policy lapses, and everyone who was counting on your death goes back to counting on something else.`);
      }
    }
  }

  // ---- The sly partner: an "accident", arranged ----
  {
    const pc = cur.r14.partnerCase;
    const policy = cur.r14.policy;
    const tier = policy ? tierById(policy.tier) : undefined;
    if (
      policy && tier && policy.beneficiary === "partner" && cur.partnerId &&
      (pc.stage === "none" || pc.stage === "cleared") &&
      cur.day - pc.lastAttemptDay >= 8 &&
      tier.payout >= 400 &&
      cur.sentence === 0
    ) {
      const greed = partnerGreed(cur.partnerId);
      const regard = CAST.some((c) => c.id === cur.partnerId)
        ? (cur.relationships[cur.partnerId as NpcId] ?? 0)
        : cur.partnerMood;
      const motive = greed * (tier.payout / 900) * (regard < 20 ? 1 : 0.3);
      if ((greed > 0.55 || regard < -10) && rand() < 0.028 * Math.max(0.25, motive)) {
        const acc = ACCIDENTS[Math.floor(rand() * ACCIDENTS.length)]!;
        const dmg = Math.round(30 + rand() * 35);
        const applied = applyEffects(cur, {
          health: -dmg,
          flags: dmg >= 48 ? ["mortal_wound", "partner_betrayal"] : ["partner_betrayal"],
          worldNote: `An accident at ${acc.place}. The harbor sends its sympathies and its carpenters.`,
        });
        cur = applied.state;
        cur = withR14(cur, {
          partnerCase: {
            ...pc,
            stage: "suspicion",
            evidence: Math.round(25 + rand() * 50),
            accidentDay: cur.day,
            attempts: pc.attempts + 1,
            lastAttemptDay: cur.day,
            verdictDay: 0,
          },
        });
        note(`An accident, at ${acc.place}: ${acc.how}. You live — the Infirmary's creed and your own stubbornness see to that — but the harbor has a smell it only makes for certain kinds of luck, and your house has it now. Nothing is proven. Nothing is even alleged. But the policy at the Counting-House names ${cur.partnerName} for ${tier.payout} gold if you die, and somebody, lately, has been doing arithmetic. The Harbor Life panel keeps the quiet file.`);
      }
    }
    // The verdict lands.
    if (pc.stage === "investigating" && pc.verdictDay > 0 && cur.day >= pc.verdictDay) {
      if (pc.evidence >= 55) {
        const partnerId = cur.partnerId;
        const partnerName = cur.partnerName;
        cur = withR14(cur, { partnerCase: { ...pc, stage: "proven", verdictDay: 0 }, policy: null });
        if (partnerId && CAST.some((c) => c.id === partnerId)) {
          cur = withR14(cur, {
            npcJailed: { ...cur.r14.npcJailed, [partnerId]: cur.day + 60 },
            npcHeat: { ...cur.r14.npcHeat, [partnerId]: 90 },
          });
          cur = applyEffects(cur, { npcs: { [partnerId as NpcId]: -100 }, karma: 4 }).state;
        } else if (partnerId) {
          cur = { ...cur, partnerMood: -100 };
        }
        cur = { ...cur, partnerId: "", partnerName: "", married: false, partnerStrayed: false };
        cur = pushNews(cur, "FRAUD AT THE DESK", `The inquiry is finished, and it was not an accident. ${partnerName} — the Warden's own partner — staged it for the insurance money, and the evidence held in a room with no windows: the policy is void, the payout is ash, and ${partnerName} is in the Salt Cells facing trial, prison, and the particular ruin reserved for people who price the person sleeping beside them. The harbor is not often shocked. It is practicing.`, "against", "warden");
        cur = addJournal(cur, "The arithmetic, answered",
          `It was ${partnerName}. The rope, the stair, the cup — arranged, priced, and pointed at me by the person whose name is on my policy and was on my door. The inquiry proved it the slow way, with invoices and carpenters, and now the law has them and the desk has voided the policy and I have a house that is quieter than it was. I keep being surprised by what the harbor can hold. It holds this too. It holds everything. That's the horror of it, and the mercy.`);
        note(`The verdict: NOT an accident. The evidence held — ${partnerName} staged it for the ${tier?.payout ?? 0}-gold payout, and is now in the Salt Cells facing trial, prison, and ruin; the policy is void, the partnership is over, and the harbor knows all of it. Getting caught was always the other half of that bargain. The harbor just collected it.`);
      } else {
        const partnerId = cur.partnerId;
        cur = withR14(cur, { partnerCase: { ...pc, stage: "cleared", verdictDay: 0 } });
        if (partnerId && CAST.some((c) => c.id === partnerId))
          cur = applyEffects(cur, { npcs: { [partnerId as NpcId]: -12 } }).state;
        else if (partnerId) cur = { ...cur, partnerMood: Math.max(-100, cur.partnerMood - 15) };
        note("The inquiry closes: an accident, honestly — bad rope, worse luck, no hand in it that the evidence can find. The file shuts. But inquiries are never invisible, and your partner knows the questions were asked, and knows who must have asked them. Some suspicions, once spoken, keep a small room in the house forever.");
      }
    }
  }

  // ---- NPCs under the same law: schemes ----
  {
    // Release the jailed whose time is done.
    const jailed = { ...cur.r14.npcJailed };
    let jailChanged = false;
    for (const [id, until] of Object.entries(jailed)) {
      if (until <= cur.day && !cur.dead.includes(id as NpcId)) {
        delete jailed[id];
        jailChanged = true;
        note(`${npcName(id)} walks out of the Salt Cells into the morning, thinner and better educated. The harbor notes the release the way it notes weather: as a fact with consequences.`);
      }
    }
    if (jailChanged) cur = withR14(cur, { npcJailed: jailed });
    // Heat cools on NPCs exactly as it cools on the Warden.
    const heatMap: Record<string, number> = {};
    for (const [id, h] of Object.entries(cur.r14.npcHeat))
      if (h > 4) heatMap[id] = h - 4;
    cur = withR14(cur, { npcHeat: heatMap });

    // New schemes are born from grudges and the chair.
    if (cur.r14.schemes.length < 2 && rand() < 0.06) {
      const holders = cur.villainId && cur.villainId !== "warden" ? [cur.villainId] : [];
      const candidates = CAST.filter((c) =>
        !cur.dead.includes(c.id) &&
        (cur.r14.npcJailed[c.id] ?? 0) <= cur.day &&
        !cur.r14.schemes.some((sc) => sc.schemer === c.id) &&
        ((cur.relationships[c.id] ?? 0) <= -50 || holders.includes(c.id)),
      );
      if (candidates.length > 0) {
        const schemer = candidates[Math.floor(rand() * candidates.length)]!;
        const temper = NPC_TEMPER[schemer.id] ?? 0.8;
        const patient = temper >= 1.05;
        const vsNpc = rand() < 0.25;
        const targetPool = CAST.filter((c) => c.id !== schemer.id && !cur.dead.includes(c.id));
        const targetId = vsNpc && targetPool.length > 0
          ? targetPool[Math.floor(rand() * targetPool.length)]!.id
          : "warden";
        const kind: NpcScheme["kind"] = vsNpc
          ? (rand() < 0.6 ? "kill" : "rob")
          : patient
            ? (["kill", "turn", "frame"] as const)[Math.floor(rand() * 3)]!
            : (["rob", "frame", "kill"] as const)[Math.floor(rand() * 3)]!;
        const windup = patient ? 4 + Math.floor(rand() * 4) : 1 + Math.floor(rand() * 2);
        cur = withR14(cur, {
          schemes: [
            ...cur.r14.schemes,
            { id: `scheme_${schemer.id}_${cur.day}`, schemer: schemer.id, kind, targetId, startDay: cur.day, readyDay: cur.day + windup, warned: false },
          ],
        });
      }
    }

    // Schemes mature — or wait, because the moment is wrong.
    const remaining: NpcScheme[] = [];
    for (const sc of cur.r14.schemes) {
      if (cur.dead.includes(sc.schemer as NpcId) || (cur.r14.npcJailed[sc.schemer] ?? 0) > cur.day) continue;
      if (cur.day < sc.readyDay - 1) { remaining.push(sc); continue; }
      if (cur.day === sc.readyDay - 1 && !sc.warned) {
        remaining.push({ ...sc, warned: true });
        note(`Word on the street, deniable as weather: ${npcName(sc.schemer)} has been patient lately in a way that reads like preparation, and money has moved in rooms you weren't in. Nothing you could take to a judge. Everything you could take to heart. The harbor's knives keep calendars now — same as yours.`);
        continue;
      }
      if (cur.day < sc.readyDay) { remaining.push(sc); continue; }
      // The moment must be right, or a careful schemer waits.
      const temper = NPC_TEMPER[sc.schemer] ?? 0.8;
      const patient = temper >= 1.05;
      const badMoment =
        (sc.targetId === "warden" && sc.kind === "rob" && cur.r12.protectionUntil >= cur.day) ||
        (sc.targetId === "warden" && sc.kind === "kill" && cur.heat >= 65);
      if (badMoment && cur.day - sc.startDay <= 14) {
        remaining.push({ ...sc, readyDay: cur.day + 2 });
        continue;
      }
      if (badMoment && cur.day - sc.startDay > 14) continue; // the moment never came; the scheme dies of old age
      // Resolve: a contest of prowesses, bent by patience.
      const atk = npcProwess(cur, sc.schemer as NpcId) * (patient ? 1.15 : 0.9) + rand() * 25;
      const def = sc.targetId === "warden"
        ? wardenProwess(cur) + rand() * 20
        : npcProwess(cur, sc.targetId as NpcId) + rand() * 20;
      const schemerHeat = (cur.r14.npcHeat[sc.schemer] ?? 0) + (patient ? 12 : 26);
      const expose = (failed: boolean) => {
        cur = withR14(cur, { npcHeat: { ...cur.r14.npcHeat, [sc.schemer]: schemerHeat } });
        if (schemerHeat >= 55) {
          cur = withR14(cur, { npcJailed: { ...cur.r14.npcJailed, [sc.schemer]: cur.day + 3 + Math.floor(rand() * 4) } });
          cur = applyEffects(cur, { npcs: { [sc.schemer as NpcId]: -15 } }).state;
          cur = pushNews(cur, "A SCHEME, HARVESTED", `${npcName(sc.schemer)}'s patience ran out before their luck did: the Watch, which had been keeping its own file, took them at dawn. The Salt Cells, a stained name, and a harbor that watched the whole thing the way it watches everything — as instruction. The law that binds the Warden binds everyone. That was always the deal.`, "plain", sc.schemer);
          note(`${npcName(sc.schemer)}'s scheme ${failed ? "failed and " : ""}left too much evidence: the Watch's file ripened, and they were taken at dawn — celled, stained, and out of the game for days. The same law, the same arithmetic. The harbor keeps the receipts for everyone.`);
        } else if (failed) {
          note(`${npcName(sc.schemer)} moved at last — and it went wrong in the open. No arrest yet, but the Watch has a warmer page with their name on it now, and the harbor has a story. Recklessness is a tuition; they are paying it in installments.`);
        }
      };
      if (atk > def) {
        if (sc.kind === "kill" && sc.targetId === "warden") {
          const dmg = Math.round(22 + rand() * 28);
          cur = applyEffects(cur, { health: -dmg, flags: dmg >= 40 ? ["mortal_wound"] : [] }).state;
          note(`${npcName(sc.schemer)}'s patience ended the way patience ends in Vesskar: suddenly, and at you. It was well-made — timed, placed, deniable — and it still wasn't enough to finish you (−${dmg} Health). They played by the same rules you do: waited for the moment, spent their one chance. The harbor will argue for a week about whose hand it was. You don't have to argue. You know.`);
          expose(false);
        } else if (sc.kind === "kill") {
          const target = sc.targetId as NpcId;
          cur = applyEffects(cur, { kill: target, killBy: sc.schemer, killCause: `by ${npcName(sc.schemer)}'s arranged hand — a scheme weeks in the making` }).state;
          cur = withR14(cur, { npcHeat: { ...cur.r14.npcHeat, [sc.schemer]: (cur.r14.npcHeat[sc.schemer] ?? 0) + 30 } });
          note(`${npcName(target)} is dead — arranged, patient, professional: ${npcName(sc.schemer)}'s work, the harbor believes, though belief is not evidence and the Watch's file is still thin. The web turns for everyone now. It always did. Some of us just read about it in the Crier.`);
        } else if (sc.kind === "rob" && sc.targetId === "warden") {
          const take = Math.min(cur.gold, Math.round(25 + rand() * 45));
          let itemId = "";
          let itemName = "";
          const bag = Object.entries(cur.inventory).find(([, q]) => q > 0);
          if (bag) { itemId = bag[0]; itemName = itemId.replace(/_/g, " "); }
          cur = { ...cur, gold: cur.gold - take };
          if (itemId) cur = { ...cur, inventory: { ...cur.inventory, [itemId]: Math.max(0, (cur.inventory[itemId] ?? 0) - 1) } };
          const district = districtOfNpc(sc.schemer);
          const entry: LootEntry = {
            id: `loot_${sc.schemer}_${cur.day}`,
            holderId: sc.schemer,
            holderName: npcName(sc.schemer),
            place: lootPlaceFor(sc.schemer, district),
            district,
            gold: take,
            itemId,
            itemName,
            day: cur.day,
            scouted: false,
          };
          cur = withR14(cur, { loot: [...cur.r14.loot, entry].slice(-12) });
          note(`Robbed — cleanly, in the night, by professionals: ${take} gold${itemName ? ` and your ${itemName}` : ""} gone from your house. ${npcName(sc.schemer)}'s hand is the harbor's guess and yours. But what was taken wasn't spent and wasn't burned: it sits in their hideout now, the way taken things sit, waiting. Find the place. Take it back. The Harbor Life panel keeps the trail.`);
          expose(false);
        } else if (sc.kind === "turn") {
          const ally = cur.allies
            .filter((a) => !cur.dead.includes(a))
            .sort((a, b) => (cur.loyalty[a] ?? 50) - (cur.loyalty[b] ?? 50))[0];
          if (ally && (cur.loyalty[ally] ?? 50) < 55) {
            cur = { ...cur, allies: cur.allies.filter((a) => a !== ally), loyalty: { ...cur.loyalty, [ally]: 5 } };
            cur = applyEffects(cur, { npcs: { [ally]: -10 } }).state;
            note(`Turned. ${npcName(ally)} — your own sworn hand — has been got at, patiently, by ${npcName(sc.schemer)}: promises, old debts, a version of you told in rooms you weren't in. They are gone from your side, and the harbor watched it happen the slow way. This is the other half of the law you live under: your people are a door, and doors open both ways.`);
            expose(false);
          } else {
            note(`${npcName(sc.schemer)} tried to turn your people — and your people, being yours, reported the approach instead. Loyalty held is invisible until it's tested. It was tested. The harbor files the attempt under ${npcName(sc.schemer)}'s name, and so does the Watch.`);
            expose(true);
          }
        } else if (sc.kind === "frame") {
          cur = applyEffects(cur, { heat: 18 }).state;
          note(`A frame, well-built: evidence with your name filed under it, placed where the Watch keeps its certainties. Heat +18, and no culprit the law can see — though the harbor, which keeps its own books, has a suspicion with ${npcName(sc.schemer)}'s name on it. Schemes are the harbor's second language now. Everyone is fluent. Everyone is also, eventually, overheard.`);
          expose(false);
        } else {
          expose(false);
        }
      } else {
        if (sc.kind === "kill" && sc.targetId === "warden") {
          cur = applyEffects(cur, { health: -8 }).state;
          note(`${npcName(sc.schemer)} finally moved — and the moment they'd waited so long for betrayed them: a floorboard, a witness, your own readiness. You come out of it grazed (−8 Health) and certain. They come out of it known. The harbor is already telling it, and the Watch is already writing.`);
        } else {
          note(`${npcName(sc.schemer)}'s long patience came to nothing at the last step — the scheme collapsed in the open, in front of exactly the wrong witnesses. This is what the same law looks like from the other side: timing, evidence, consequence.`);
        }
        expose(true);
      }
    }
    cur = withR14(cur, { schemes: remaining });
  }

  // ---- Loot from fresh graves: killers take what they can use ----
  {
    const checked = new Set(cur.r14.extinctionChecked);
    let changed = false;
    for (const death of cur.deaths) {
      const key = `loot:${death.npcId}@${death.day}`;
      if (checked.has(key)) continue;
      checked.add(key);
      changed = true;
      const killer = death.by ?? "";
      if (!CAST.some((c) => c.id === killer) || cur.dead.includes(killer as NpcId)) continue;
      const victimIsHouse = death.npcId === cur.partnerId || cur.allies.includes(death.npcId) || cur.clan.includes(death.npcId);
      if (!victimIsHouse || cur.gold < 20) continue;
      const take = Math.min(cur.gold, Math.round(20 + rand() * 35));
      const district = districtOfNpc(killer);
      cur = {
        ...cur,
        gold: cur.gold - take,
        r14: {
          ...cur.r14,
          loot: [
            ...cur.r14.loot,
            {
              id: `loot_${killer}_${death.day}`,
              holderId: killer,
              holderName: npcName(killer),
              place: lootPlaceFor(killer, district),
              district,
              gold: take,
              itemId: "",
              itemName: "",
              day: cur.day,
              scouted: false,
            },
          ].slice(-12),
        },
      };
      note(`${npcName(killer)} did not leave ${CAST.find((c) => c.id === death.npcId)?.name ?? "the fallen"}'s house empty-handed: ${take} gold of your house's coin went with them, into whatever hole they keep for such things. It is not spent and it is not gone. It is waiting, in their place, for the Warden to come and repossess it.`);
    }
    if (changed) cur = withR14(cur, { extinctionChecked: [...checked].slice(-120) });
  }

  // ---- The Watch: salary, cover, promotion ----
  {
    const w = cur.r14.watch;
    if (w.enlisted && cur.sentence === 0) {
      const salary = w.coverFaction ? Math.ceil(WATCH_RANKS[w.rank]!.salary / 2) : WATCH_RANKS[w.rank]!.salary;
      cur = { ...cur, gold: cur.gold + salary };
      if (w.coverFaction) {
        const f = COVER_FACTIONS.find((c) => c.id === w.coverFaction);
        cur = withR14(cur, { watch: { ...cur.r14.watch, coverEvidence: clamp(cur.r14.watch.coverEvidence + 6 + rand() * 8, 0, 100) } });
        const daysIn = cur.day - w.coverSince;
        const blownRisk = 0.015 + daysIn * 0.004 + (cur.r14.watch.coverEvidence > 80 ? 0.01 : 0);
        if (rand() < blownRisk) {
          const fname = f?.name ?? "the house";
          cur = withR14(cur, { watch: { ...cur.r14.watch, coverFaction: "", coverSince: 0, coverEvidence: 0, coverName: "" } });
          cur = applyEffects(cur, {
            health: -22,
            factions: factionDelta(w.coverFaction === "ledger" ? "ledger" : w.coverFaction === "docks" ? "docks" : "guild", -12),
          }).state;
          note(`The cover is blown. Somebody inside ${fname} counted your questions instead of your drinks, and the arithmetic came up Watch. You got out the way people get out of such rooms — through the part of the evening nobody describes afterward (−22 Health) — and the false name is dead, and the house knows the true one's shape now. The file keeps what it gathered. The desk is already building the next name. It will not be yours for a while.`);
        }
      }
      const next = WATCH_RANKS[cur.r14.watch.rank + 1];
      if (next && cur.r14.watch.merit >= next.meritNeeded) {
        cur = withR14(cur, { watch: { ...cur.r14.watch, rank: cur.r14.watch.rank + 1 } });
        note(`Promotion, read out at the desk with the harbor's usual ceremony — which is to say, a name in a book and a nod: you are ${next.name} now. Salary rises to ${next.salary} gold a dawn. The ladder is real, and so is what it costs to stand on it: everyone under you is watching, and everyone above you is arithmetic.`);
      }
    }
  }

  // ---- Extinctions: lines that end are written down ----
  {
    const checked = new Set(cur.r14.extinctionChecked);
    let changed = false;
    for (const death of cur.deaths) {
      const key = `ext:${death.npcId}@${death.day}`;
      if (checked.has(key)) continue;
      checked.add(key);
      changed = true;
      const name = CAST.find((c) => c.id === death.npcId)?.name ?? death.npcId;
      const kids = cur.lineage.filter((l) => l.parents.includes(name));
      const livingDescendants = kids.filter((l) => l.diedDay <= 0).length +
        cur.lineage.filter((l) => l.diedDay <= 0 && kids.some((k) => l.parents.includes(k.name))).length;
      if (livingDescendants > 0) continue;
      const chosen = npcStanceOf(cur, death.npcId) === "childless";
      const hadChildren = kids.length > 0;
      const text = chosen
        ? `${name} is dead, and with them a line ends — by their own stated choice, made freely and kept. No child carries the name forward; the heritage closes like a book its author finished. What they built passes by their will or scatters to the harbor. To each their own: the Crier prints it without a sermon, because there isn't one.`
        : hadChildren
          ? `${name} is dead, and the last of their line with them — every child gone before, and no grandchild to carry the name into a room the dead will never enter. The harbor has a word for this, and the word is "over". What the line built passes out of the blood now, by will or by auction.`
          : `${name} is dead, childless, and the line ends there — no heir of the blood, no name carried forward, generational wealth with nowhere generational to go. The harbor does not call it a tragedy. It calls it an ending, which is a thing every line risks and only some lines choose.`;
      cur = withR14(cur, {
        extinctions: [
          ...cur.r14.extinctions,
          { name, subject: death.npcId, day: death.day, chosen, hadChildren, note: text },
        ].slice(-40),
      });
      cur = pushNews(cur, "A LINE ENDS", text, "plain", death.npcId);
      note(text);
    }
    if (changed) cur = withR14(cur, { extinctionChecked: [...checked].slice(-120) });
  }

  // ---- The campaign director: chapter turns ----
  if (chapter >= 1 && cur.r14.campaign.lastChapter !== 0 && chapter > cur.r14.campaign.lastChapter) {
    const prev = cur.r14.campaign.lastChapter;
    for (const obj of CHAPTER_OBJECTIVES.filter((o) => o.chapter === prev)) {
      if (cur.r14.campaign.objectivesDone.includes(obj.id)) continue;
      if (obj.check(cur)) {
        cur = applyEffects(cur, { gold: obj.gold, reputation: obj.reputation }).state;
        cur = withR14(cur, { campaign: { ...cur.r14.campaign, objectivesDone: [...cur.r14.campaign.objectivesDone, obj.id] } });
        note(`Optional objective kept: “${obj.label}” — the harbor pays its small debts promptly (${obj.gold > 0 ? `+${obj.gold} gold` : ""}${obj.reputation > 0 ? ` reputation +${obj.reputation}` : ""}).`);
      }
    }
    const holder = cur.villainId;
    cur = addJournal(cur, `Interlude — the other side of the board`,
      holder === "warden"
        ? `I hold the chair now, and the chair holds me: from this side, the harbor is a list of people who are afraid of the wrong thing. The quiet man took tea with me and said nothing memorable, which I have learned is his most memorable register. The campaign goes on. So does whatever he is counting.`
        : `Somewhere across the harbor, ${holder ? npcName(holder) : "whoever holds the chair"} is reading a thinner book than mine and making the same discovery I make every chapter: the city is smaller than the grudges in it. And the quiet man is taking tea with someone, saying nothing, being owed nothing. The campaign goes on. So does he.`);
    note(`Chapter ${chapter}. The harbor remembers — the briefing is in the Director's panel, composed from your record, not from a script.`);
  }
  if (chapter >= 1 && cur.r14.campaign.lastChapter !== chapter)
    cur = withR14(cur, { campaign: { ...cur.r14.campaign, lastChapter: chapter } });

  return { state: cur, notes };
}

/** What the freeform judge must know about round fourteen's weather:
 *  the policy and its beneficiary, the cover, the schemes the street
 *  has whispered about, and the Warden's settled answer on children. */
export function round14ContextLine(s: GameState): string {
  const parts: string[] = [];
  if (s.r14.wardenStance === "childless")
    parts.push("The Warden has freely chosen a childless life; the harbor respects it absolutely — no NPC presses children on them, and their line ending with them is a settled fact, not a tragedy to be fixed.");
  const policy = s.r14.policy;
  if (policy) {
    const tier = tierById(policy.tier);
    if (tier) parts.push(`The Warden holds a ${tier.name} life-insurance policy: ${tier.payout} gold to ${policy.beneficiaryName} if they die. Everyone at the desk knows what that arithmetic can do to a beneficiary's patience.`);
  }
  if (s.r14.partnerCase.stage === "suspicion" || s.r14.partnerCase.stage === "investigating")
    parts.push("A recent 'accident' that nearly killed the Warden is under quiet suspicion of having been staged — scenes at home carry that held breath.");
  const w = s.r14.watch;
  if (w.enlisted) {
    parts.push(`The Warden is enlisted in the Watch (${WATCH_RANKS[w.rank]!.name}) — the harbor's law wears their face too, and folk who know it talk differently.`);
    if (w.coverFaction) parts.push(`Secretly, the Warden lives a cover inside ${COVER_FACTIONS.find((c) => c.id === w.coverFaction)?.name ?? "a faction"} as ${w.coverName}, gathering evidence (file at ${Math.round(w.coverEvidence)}/100) — no NPC knows unless the cover has blown.`);
  }
  const warned = s.r14.schemes.find((sc) => sc.warned);
  if (warned) parts.push(`The street whispers that ${npcName(warned.schemer)} is preparing something — timing, patience, and deniability, the same rules the Warden lives by.`);
  if (s.r14.campaign.prepDone.length > 0)
    parts.push(`The Warden prepared for the finale (${s.r14.campaign.prepDone.join(", ")}) — the ending should feel the weight of ground walked and people drilled.`);
  const extinctCount = s.r14.extinctions.length;
  if (extinctCount > 0) parts.push(`${extinctCount} harbor ${extinctCount === 1 ? "line has" : "lines have"} ended in this run — the tree shows the closed branches, and folk speak of heirs and endings more carefully than they used to.`);
  return parts.join(" ");
}
