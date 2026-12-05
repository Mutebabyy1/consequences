// Round seven — the dynasty round. Everything here runs on the standing
// law of Vesskar: the game shapes itself from the player's actions and
// remembers all of it. Families are born and grow old on the world
// clock; children become people, for better or worse; the main
// villain's chair outlives its holders; businesses rise on real
// arithmetic; the Warden's road — good or evil — is named by their
// deeds; and a quiet man named Cassian Wren moves his own pieces
// underneath all of it, for reasons nobody gets to hear stated plainly.
//
// This module imports types only (never systems/round6) so the module
// graph stays acyclic: systems.ts pulls R7_EVENTS from here.

import {
CAST,
addJournal,
applyEffects,
cassianDiscovered,
hasFlag,
type BusinessState,
type ChildState,
type GameState, type NewsItem, type NpcId, type R29Death
} from "./types";
import type { RandomEvent } from "./systems";
import { combatProfile, familyPath, partnerHeartGate, violenceTaken } from "./round10";

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const pick = <T,>(arr: readonly T[], r: number): T =>
  arr[Math.min(arr.length - 1, Math.max(0, Math.floor(r * arr.length)))]!;

// ---------------- The clock of a life ----------------

/** Harbor time runs fast in the telling: a child gains a year every
 *  two dawns. Born at the docks, grown by the time a long run turns —
 *  and in the free life after the story, whole generations turn. */
export const CHILD_YEAR_DAYS = 2;
export const ADULT_AGE = 16;

export function childAge(s: GameState, c: ChildState): number {
  return Math.max(c.ageYears, Math.floor((s.day - c.bornDay) / CHILD_YEAR_DAYS));
}

export function ageStage(age: number): string {
  if (age < 2) return "an infant";
  if (age < 6) return "a small child";
  if (age < 12) return "a child";
  if (age < ADULT_AGE) return "a teenager";
  return "grown";
}

export const adultChildren = (s: GameState): ChildState[] =>
  s.children.filter((c) => c.alive && childAge(s, c) >= ADULT_AGE);

/** The heirs who could carry the line if the Warden falls. */
export const heirCandidates = (s: GameState): ChildState[] =>
  adultChildren(s).filter((c) => c.name.trim().length > 0);

// ---------------- Who a child gets it from ----------------

/** Trait pools per cast member — what a child of theirs might inherit.
 *  The Warden's side comes from class, past, and the road they walk. */
const CAST_TRAITS: Partial<Record<NpcId, string[]>> = {
  mara: ["fearless", "dry-humored", "storm-blooded"],
  isolde: ["duty-bound", "exact", "unbending"],
  tomas: ["harbor-loyal", "strong-backed", "slow to anger"],
  sella: ["ledger-minded", "patient", "silver-tongued"],
  pip: ["quick", "street-wise", "soft-hearted"],
  bram: ["quiet", "river-patient", "keeps his word"],
  odessa: ["bell-touched", "dreamy", "unafraid of omens"],
  kasper: ["deft-fingered", "curious", "lucky"],
  yara: ["bold", "laughing", "sea-hungry"],
  anselm: ["gentle", "steadfast", "healer-handed"],
  nessa: ["watchful", "wry", "keeps secrets"],
  joren: ["sturdy", "plain-spoken", "dog-loyal"],
  ines: ["sharp-eyed", "proud", "quick to forgive debts, never insults"],
  vex: ["cold", "calculating", "patient as debt"],
  corin: ["silk over steel", "ambitious", "smiling"],
  lace: ["widow-wise", "still", "keeps three plans"],
  ana: ["list-keeping", "tireless", "fierce for family"],
  fen: ["opportunist", "charming", "counts everything twice"],
  verity: ["merciful", "iron under the habit", "remembers the released"],
  roan: ["tracker", "laconic", "fair about prices, even for heads"],
  ivo: ["slippery", "grinning", "runs toward exits"],
  harrow: ["old-money proud", "ceremonious", "never forgets a slight"],
  tammas: ["patient as geology", "garden-minded", "funny in the dark"],
  rook: ["hungry", "bright", "writes her own story"],
  cassian: ["soft-spoken", "patient", "collects names"],
};

const GEN_TRAITS: Record<string, string[]> = {
  "gen:nettie": ["gentle", "stubborn", "quick-handed"],
  "gen:alder": ["quiet", "devout", "dry-humored"],
  "gen:bea": ["ambitious", "warm", "sharp-tongued"],
};

export interface GenPartner {
  id: string;
  name: string;
  role: string;
  blurb: string;
}

/** Harbor loves who are not of the cast: whole people, with trades and
 *  tempers of their own, whose children inherit accordingly. */
export const GEN_PARTNERS: GenPartner[] = [
  {
    id: "gen:nettie",
    name: "Nettie Ferro",
    role: "Net-mender of the Dockyards",
    blurb:
      "Mends the fleet's nets and half the ward's quarrels with the same hands. Has buried one husband to the harbor and speaks of the sea the way you speak of a relative: honestly.",
  },
  {
    id: "gen:alder",
    name: "Alder Marr",
    role: "Lantern-tender of the Veil Steps",
    blurb:
      "Keeps the lamps on the steps lit and the steps' gossip unlit. Quiet, devout, and funnier than he has any right to be at funerals.",
  },
  {
    id: "gen:bea",
    name: "Bea Solano",
    role: "Factor, independent — formerly the Guild's",
    blurb:
      "Walked out of the Guild with her own book of clients and no permission. Ambitious, warm, and building something she intends to leave to somebody.",
  },
];

export function partnerNameOf(s: GameState, id: string): string {
  if (!id) return "";
  if (id === s.partnerId && s.partnerName) return s.partnerName;
  const cast = CAST.find((c) => c.id === id);
  if (cast) return cast.name;
  return GEN_PARTNERS.find((g) => g.id === id)?.name ?? "a harbor love";
}

function wardenTraits(s: GameState): string[] {
  const out: string[] = [];
  if (s.karma >= 30) out.push("gentle-hearted");
  if (s.karma <= -30) out.push("hard-eyed");
  if (s.power >= 55) out.push("commanding");
  if (s.wealth >= 55) out.push("coin-minded");
  if (s.reputation >= 60) out.push("well-spoken of");
  if (s.heat >= 40) out.push("knows the Watch's step");
  switch (s.playerClass) {
    case "sawbones":
      out.push("steady-handed", "patient");
      break;
    case "smuggler":
      out.push("night-wise", "light-footed");
      break;
    case "enforcer":
      out.push("strong", "direct");
      break;
    case "fixer":
      out.push("connected", "quick-tongued");
      break;
    default:
      out.push("harbor-raised");
  }
  if (s.customBuild) out.push("self-made");
  return [...new Set(out)];
}

const EMERGENT_TRAITS = [
  "dreamy",
  "stubborn",
  "bookish",
  "wild",
  "old-souled",
  "restless",
  "tender",
  "proud",
  "funny",
  "watchful",
  "sea-called",
  "bell-haunted",
];

function inheritTraits(s: GameState, otherParent: string, rand: () => number): string[] {
  const other =
    CAST_TRAITS[otherParent as NpcId] ?? GEN_TRAITS[otherParent] ?? ["harbor-wise"];
  const mine = wardenTraits(s);
  const out: string[] = [];
  const take = (pool: string[], n: number) => {
    const copy = [...pool];
    for (let i = 0; i < n && copy.length > 0; i++) {
      out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]!);
    }
  };
  take(other, 2);
  take(mine, 1);
  take(EMERGENT_TRAITS, 1);
  return [...new Set(out)].slice(0, 6);
}

// ---------------- Partnership ----------------

export interface PartnerOption {
  id: string;
  name: string;
  role: string;
  blurb: string;
  eligible: boolean;
  reason: string;
}

/** Who might share the Warden's life — gated by the world's memory:
 *  regard, the road the Warden walks, and who is still alive to ask. */
export function partnerOptions(s: GameState): PartnerOption[] {
  const out: PartnerOption[] = [];
  const blocked = new Set<NpcId>(["pip", "tammas"]);
  for (const c of CAST) {
    if (blocked.has(c.id) || c.id === "cassian") continue;
    let eligible = true;
    let reason = "";
    const rel = s.relationships[c.id] ?? 0;
    const heart = partnerHeartGate(s, c.id);
    if (s.dead.includes(c.id)) {
      eligible = false;
      reason = "Gone. The harbor keeps who it keeps.";
    } else if (!heart.ok) {
      // A heart that cannot answer is not a lock that regard picks —
      // it outranks every other gate on this list, including devotion.
      eligible = false;
      reason = heart.reason;
    } else if (c.id === "vex" && rel < 70) {
      eligible = false;
      reason = "The Creditor does not share a life with someone he merely respects. Devotion — or whatever he calls it — would take regard of 70 or more, and a strong stomach.";
    } else if (rel < 60) {
      eligible = false;
      reason = `Regard of 60 or more, earned the slow way. Currently ${Math.round(rel)}.`;
    } else if (c.id === "isolde" && s.karma < -10) {
      eligible = false;
      reason = "Isolde could love a hard Warden. She will not build a life on a cruel one's word — your road is too dark for her oath.";
    } else if (c.id === "anselm" && s.karma < 0) {
      eligible = false;
      reason = "Anselm's vows bend for kindness, not for appetite. Your road would have to lighten first.";
    } else if (c.id === "lace" && s.wealth < 40) {
      eligible = false;
      reason = "The Widow prices companionship like everything else. Standing (Wealth) of 40 or more, first.";
    }
    out.push({
      id: c.id,
      name: c.name,
      role: c.role,
      blurb: c.blurb,
      eligible,
      reason: eligible
        ? "The regard is there. What remains is the asking — and the harbor watching how you ask."
        : reason,
    });
  }
  for (const g of GEN_PARTNERS) {
    const heart = partnerHeartGate(s, g.id);
    const courted = hasFlag(s, `courted_${g.id}_2`);
    const courtedOnce = hasFlag(s, `courted_${g.id}_1`);
    const eligible = heart.ok && courted && s.reputation >= 40;
    out.push({
      id: g.id,
      name: g.name,
      role: g.role,
      blurb: g.blurb,
      eligible,
      reason: eligible
        ? "Time spent, honestly. The asking remains."
        : !heart.ok
          ? heart.reason
          : !courted
            ? courtedOnce
              ? "One evening spent together, and the quiet between you was not empty. One more evening — on a different day — and the asking opens."
              : "Spend time with them first — twice, on different days, the way courtship actually works."
            : `A name the harbor trusts a little more would help: Reputation 40+. Currently ${Math.round(s.reputation)}.`,
    });
  }
  // The quiet man, listed so his refusal is on the record. (Round
  // eighteen's law: unnamed until the investigation earns the name.)
  out.push({
    id: "cassian",
    name: cassianDiscovered(s) ? "Cassian Wren" : "The quiet man",
    role: "A quiet man — no office, no house, no errand anyone can name",
    blurb:
      "He would decline — courteously, completely, and in a way that would leave you wondering what he learned from being asked.",
    eligible: false,
    reason: "Some doors are painted on the wall. This is one.",
  });
  return out;
}

/** Spend an evening in a harbor love's company. Twice, on different
 *  days, and the asking becomes possible. */
export function courtGenPartner(s: GameState, genId: string): { state: GameState; note: string } {
  if ((s.familyActs[`court_${genId}`] ?? 0) >= s.day) {
    return { state: s, note: "Courtship, like bread, will not be hurried twice in one day." };
  }
  const g = GEN_PARTNERS.find((x) => x.id === genId);
  if (!g) return { state: s, note: "" };
  const heart = partnerHeartGate(s, genId);
  if (!heart.ok) {
    // An evening in their company is still an evening — but courtship
    // toward a heart that cannot answer is not courtship, and the game
    // will not let it accumulate toward an asking that can't be made.
    return {
      state: s,
      note: `You spend the evening in ${g.name}'s company — work-talk, harbor-talk, the good ordinary kind — and it stays exactly that, by a truth neither of you has to say out loud. ${heart.reason}`,
    };
  }
  const stage = hasFlag(s, `courted_${genId}_1`) ? 2 : 1;
  const applied = applyEffects(s, {
    flags: [`courted_${genId}_${stage}`],
    fatigue: 4,
  });
  return {
    state: {
      ...applied.state,
      familyActs: { ...applied.state.familyActs, [`court_${genId}`]: s.day },
    },
    note:
      stage === 1
        ? `An evening with ${g.name}: work-talk first, then the other kind — the kind where the harbor's noise falls away and two people find out whether the quiet between them is empty or full. It is not empty.`
        : `A second evening with ${g.name}, and this one ends the way second evenings do when they're going somewhere: with names of parents, old griefs, and one laugh that surprises you both. The asking is yours to make, when you're ready.`,
  };
}

export function beginPartnership(
  s: GameState,
  partnerId: string,
): { state: GameState; note: string } {
  if (s.partnerId) return { state: s, note: "One life shared at a time. The harbor insists, even if you don't." };
  const opt = partnerOptions(s).find((o) => o.id === partnerId);
  if (!opt || !opt.eligible) return { state: s, note: opt?.reason ?? "" };
  const name = partnerNameOf({ ...s, partnerId, partnerName: "" }, partnerId);
  const applied = applyEffects(s, {
    npcs:
      CAST.some((c) => c.id === partnerId)
        ? { [partnerId as NpcId]: 6 }
        : undefined,
    worldNote: `The Warden and ${name} have taken up together. The harbor, which has opinions about everything, is — for once — mostly pleased.`,
  });
  let next: GameState = {
    ...applied.state,
    partnerId,
    partnerName: name,
    partnerDay: s.day,
    married: false,
  };
  next = addJournal(
    next,
    "A life, shared",
    `${name}. I write it here the way I'd write a course on a chart: this is the direction now. The harbor will test it — the harbor tests everything — but tonight the lamps are lit in two windows that answer each other, and that is not a small thing in Vesskar.`,
  );
  return {
    state: next,
    note: `You and ${name} take up together — no bell, no contract, just two lives deciding to share a roof and a table. In Vesskar that is the real ceremony; everything else is paperwork.`,
  };
}

export function wedPartner(s: GameState): { state: GameState; note: string } {
  if (!s.partnerId || s.married) return { state: s, note: "" };
  if (s.gold < 15) {
    return { state: s, note: "A harbor wedding costs 15 gold — the bell, the feast, the witnesses' wine. The Temple does not marry people on credit." };
  }
  const applied = applyEffects(s, {
    gold: -15,
    reputation: 3,
    factions: { temple: 3 },
    worldNote: `The bell rang for a wedding: the Warden and ${s.partnerName}, married before the whole harbor. Even the Ledger sent a gift. It was itemized.`,
  });
  let next: GameState = { ...applied.state, married: true };
  next = addJournal(
    next,
    "Married, before the bell",
    `${s.partnerName}, before the bell and the whole loud harbor. Whatever the Ledger holds over me, it does not hold this. I wrote our names in this book myself — let the other books make of it what they can.`,
  );
  return {
    state: next,
    note: `Married before the bell, with the harbor fed and watching. ${s.partnerName} takes your name or keeps their own — in Vesskar both are honorable, and the choice, like the marriage, is real.`,
  };
}

/** Speak of children, and mean it. What follows is the harbor's oldest
 *  arithmetic, conducted off the page — the game keeps the consequence,
 *  never the scene. */
export function startFamily(s: GameState): { state: GameState; note: string } {
  if (!s.partnerId) return { state: s, note: "A child needs a second parent in this story. Partnership first." };
  // Round fourteen: a freely chosen childless life is final until
  // the Warden reopens it themselves. The game never reopens it.
  if (s.r14.wardenStance === "childless")
    return { state: s, note: "You have answered this question — freely, settled, and in writing in your own journal: no children. Your partner knows, the harbor knows, and nobody in Vesskar will spend your answer for you. If the answer ever changes, it changes by your hand in the Family panel, and no one else's. That is what the choice means." };
  if (s.expecting) return { state: s, note: "Already on the way. The harbor counts the days with you." };
  if (s.children.filter((c) => c.alive).length >= 8) {
    return { state: s, note: "Eight children. The house, the harbor, and arithmetic all agree: enough." };
  }
  const partnerDead =
    CAST.some((c) => c.id === s.partnerId) && s.dead.includes(s.partnerId as NpcId);
  if (partnerDead) return { state: s, note: "Your partner is gone. Grief first; the rest of life after." };
  if (familyPath(s) === "adoption") {
    // Two parents of the same gender build the line the harbor's other
    // way: the foundling door at the Temple, where a child who needs a
    // house meets a house that needs a child. The law, the bell, and
    // this book all record what follows with the line's full weight —
    // heir, name, tree, and every consequence that flows from them.
    return {
      state: { ...s, expecting: { dueDay: s.day + 3, adopted: true } },
      note: `You and ${s.partnerName} speak of a child — and then you walk together to the foundling door at the Temple, where Sister Verity keeps the other half of that conversation. There is a child in Vesskar tonight who needs a house, and a house that has decided to be needed. Three days of papers, blessings, and the harbor watching kindly, and the waiting begins in earnest. What comes through that door comes into your line whole — heir, name, and every consequence. The book does not keep a smaller column for them. It never did.`,
    };
  }
  return {
    state: { ...s, expecting: { dueDay: s.day + 3 } },
    note: `You and ${s.partnerName} speak of a child the way sailors speak of a voyage — practically, tenderly, and with full knowledge of the weather. Three days of harbor time, the way this story counts, and the waiting begins in earnest.`,
  };
}

export function nameChild(
  s: GameState,
  childId: string,
  name: string,
): { state: GameState; note: string } {
  const clean = name.trim().slice(0, 40);
  if (!clean) return { state: s, note: "A name first. They'll carry it into rooms you'll never enter." };
  const children = s.children.map((c) =>
    c.id === childId ? { ...c, name: clean } : c,
  );
  const lineage = s.lineage.map((l) =>
    l.id === childId
      ? { ...l, name: s.familyName ? `${clean} ${s.familyName}` : clean }
      : l,
  );
  return {
    state: { ...s, children, lineage },
    note: `${clean}. The harbor hears it at the font, at the market, at the door — a new name in Vesskar, which is to say a new account the world will keep.`,
  };
}

export function setFamilyName(s: GameState, name: string): GameState {
  const clean = name.trim().slice(0, 32);
  if (!clean) return s;
  return { ...s, familyName: clean };
}

// ---------------- Raising them ----------------

export interface ParentingAct {
  id: string;
  label: string;
  detail: string;
  minAge: number;
  maxAge: number;
}

export const PARENTING_ACTS: ParentingAct[] = [
  { id: "time", label: "Spend real time with them", detail: "Not gifts. Presence — the expensive thing.", minAge: 0, maxAge: 99 },
  { id: "teach", label: "Teach them the harbor", detail: "Knots, ledgers, faces, tides — what a Warden knows.", minAge: 4, maxAge: 17 },
  { id: "discipline", label: "Hold a hard line", detail: "Rules with reasons. It costs warmth now and buys spine later.", minAge: 3, maxAge: 17 },
  { id: "gift", label: "Give them coin of their own", detail: "5 gold. Small money, large message: trusted.", minAge: 6, maxAge: 99 },
  { id: "stand", label: "Stand between them and the world", detail: "Publicly, at cost to yourself, when it counts.", minAge: 0, maxAge: 99 },
];

export function doParenting(
  s: GameState,
  actId: string,
  childId: string,
): { state: GameState; note: string } {
  const child = s.children.find((c) => c.id === childId);
  const act = PARENTING_ACTS.find((a) => a.id === actId);
  if (!child || !act || !child.alive) return { state: s, note: "" };
  const age = childAge(s, child);
  if (age < act.minAge || age > act.maxAge) {
    return { state: s, note: "Not at this age. Childhood has its own calendar." };
  }
  const key = `parent_${actId}_${childId}`;
  if ((s.familyActs[key] ?? 0) >= s.day) {
    return { state: s, note: "Once a day is parenting. Twice is a performance, and children can tell." };
  }
  if (actId === "gift" && s.gold < 5) {
    return { state: s, note: "The gift is 5 gold, and you don't have it. They'd know the difference anyway." };
  }
  let regard = child.regard;
  let loyalty = child.loyalty;
  let gold = 0;
  let note = "";
  const who = child.name || "The baby";
  switch (actId) {
    case "time":
      regard += 7;
      loyalty += 4;
      note = `Hours with ${who} that produce nothing the Ledger could price: a walk, a story, your full attention in a city built to steal it. Children keep accounts too. This went in theirs.`;
      break;
    case "teach":
      regard += 3;
      loyalty += 3;
      note = `${who} learns the harbor at your side — which faces lie, which tides forgive, which debts are real. Whatever they become, some of it will be this.`;
      break;
    case "discipline":
      regard -= 3;
      loyalty += 5;
      note = `A hard line, held with reasons, in front of ${who}. It costs you warmth tonight — children are honest accountants — and buys something rarer: the knowledge that your word is load-bearing.`;
      break;
    case "gift":
      gold = -5;
      regard += 5;
      note = `Five gold, pressed into ${who}'s hand with no errand attached. "Yours. Spend it like a person, save it like a Warden, or lose it like a child — then tell me which." They will remember which you hoped for.`;
      break;
    case "stand":
      regard += 9;
      loyalty += 7;
      note = `When it counted — a creditor's tone, a Watchman's question, a street deciding what ${who} was worth — you stepped in front, publicly, at cost. Children do not forget who stood where. Neither does the street.`;
      break;
  }
  const applied = applyEffects(s, { gold });
  return {
    state: {
      ...applied.state,
      familyActs: { ...applied.state.familyActs, [key]: s.day },
      children: applied.state.children.map((c) =>
        c.id === childId
          ? { ...c, regard: clamp(regard, -100, 100), loyalty: clamp(loyalty, 0, 100) }
          : c,
      ),
    },
    note,
  };
}

// ---------------- The villain's chair ----------------

/** How dangerous each soul in Vesskar actually is, when it comes to it.
 *  Killing the main villain takes one of the harbor's true hands. */
export const NPC_SKILL: Record<string, number> = {
  isolde: 86, mara: 82, rook: 79, lace: 76, roan: 73, corin: 71,
  ivo: 67, kasper: 65, yara: 63, joren: 59, harrow: 56, ines: 53,
  ana: 51, fen: 49, bram: 44, tomas: 46, nessa: 45, odessa: 41,
  tammas: 39, sella: 36, pip: 31, verity: 27, anselm: 21, cassian: 0,
};
export const VILLAIN_KILL_SKILL = 65;

export function villainTitleFor(holder: string): string {
  switch (holder) {
    case "vex": return "The Creditor";
    case "warden": return "The Creditor — the Warden's own hand";
    case "lace": return "The Widow's Ledger";
    case "corin": return "The Smiling Ledger";
    case "rook": return "The Ledger's Story";
    case "isolde": return "The Law's Ledger";
    case "mara": return "The Lantern Ledger";
    default: return "The New Creditor";
  }
}

export function currentVillain(s: GameState): { holder: string; name: string; title: string } {
  const reign = [...s.villainReigns].reverse().find((r) => r.toDay === 0);
  if (reign) return { holder: reign.holder, name: reign.name, title: reign.title };
  return {
    holder: s.villainId,
    name: s.villainId === "warden" ? s.wardenName || "The Warden" : partnerNameOf(s, s.villainId),
    title: villainTitleFor(s.villainId),
  };
}

/** Settle the chair whenever its holder has died: name the succession,
 *  reshape the role around the successor, and write it where the world
 *  keeps such things. Idempotent — safe to call on every tick. */
export function processVillain(s: GameState): GameState {
  let cur = s;
  const reign = [...cur.villainReigns].reverse().find((r) => r.toDay === 0);
  const holder = reign?.holder ?? cur.villainId;
  if (holder === "warden") return cur;
  if (!cur.dead.includes(holder as NpcId)) return cur;
  const death = [...cur.deaths].reverse().find((d) => d.npcId === holder);
  const killer = death?.by ?? "";
  const holderName = reign?.name ?? partnerNameOf(cur, holder);
  const killerName =
    killer === "warden"
      ? cur.wardenName || "The Warden"
      : killer
        ? partnerNameOf(cur, killer)
        : "";
  if (killer === "warden") {
    // The chair stands open, and the harbor waits to see if the Warden
    // sits in it. The claim/refusal is a player act (see below).
    if (!hasFlag(cur, "villain_seat_open")) {
      const applied = applyEffects(cur, {
        flags: ["villain_seat_open"],
        worldNote: `${holderName} is dead — by the Warden's own hand, the harbor believes — and the Creditor's chair stands empty for the first time in thirty years. Every debtor in Vesskar is holding their breath.`,
      });
      cur = addJournal(
        applied.state,
        "The empty chair",
        `${holderName} is dead, and I did it, and the whole harbor knows the shape of the vacancy. The chair is just a chair. The book is just a book. Everyone keeps looking at me like I'm about to sit down. I write this so I remember the moment before I decided.`,
      );
    }
    return cur; // the dead holder's reign stays open until the Warden decides
  }
  // Close the old reign.
  cur = {
    ...cur,
    villainReigns: cur.villainReigns.map((r) =>
      r.toDay === 0 && r.holder === holder ? { ...r, toDay: cur.day } : r,
    ),
  };
  const killerSkill = killer ? (NPC_SKILL[killer] ?? 0) : 0;
  let successor = "";
  let how = "";
  if (killer && killerSkill >= VILLAIN_KILL_SKILL && !cur.dead.includes(killer as NpcId)) {
    successor = killer;
    how = `Took the chair the hard way — killed ${holderName} and was skilled enough, and feared enough, that the Ledger's clerks opened the book to a new hand without being asked twice.`;
  } else {
    // The Ledger does not leave its chair empty: its strongest living
    // hand takes it, whatever the harbor thinks of the arithmetic.
    const hands = ["corin", "lace", "rook", "ivo", "kasper"]
      .filter((id) => !cur.dead.includes(id as NpcId))
      .sort((a, b) => (NPC_SKILL[b] ?? 0) - (NPC_SKILL[a] ?? 0));
    successor = hands[0] ?? "";
    how = killer
      ? `${killerName || "The killer"} did the deed but could not hold the room — the Ledger's strongest living hand took the book before the blood was dry.`
      : `No hand was ever named for ${holderName}'s death. The Ledger's strongest living hand simply began signing the next morning.`;
  }
  if (!successor) {
    // Nobody left to hold it. The chair stays empty; the debts remain.
    return {
      ...cur,
      villainId: "",
      villainReigns: [
        ...cur.villainReigns,
        {
          holder: "",
          name: "No one",
          title: "The Empty Chair",
          fromDay: cur.day,
          toDay: 0,
          how: "The Ledger outlived its last hand. The debts remain; the collector is a rumor now.",
        },
      ],
    };
  }
  const succName = partnerNameOf(cur, successor);
  const applied = applyEffects(cur, {
    factions: { ledger: 6 },
    worldNote: `${holderName} is dead${killerName ? ` — killed by ${killerName}` : ""}. The chair did not stay empty: ${succName} holds the Pale Ledger now, and the harbor is learning the new signature the way it learns weather. Debts continue. Management has changed.`,
  });
  cur = addJournal(
    applied.state,
    "Succession",
    `${holderName} is dead${killerName ? `, and ${killerName} did it` : ""}. I have read enough ledgers to know what happens next, and it happened: ${succName} sits in the chair now — ${villainTitleFor(successor)}. The role reshapes itself around the holder; it always does. Vesskar's villain is not a person. It is a vacancy that keeps being filled.`,
  );
  return {
    ...cur,
    villainId: successor,
    villainReigns: [
      ...cur.villainReigns,
      {
        holder: successor,
        name: succName,
        title: villainTitleFor(successor),
        fromDay: cur.day,
        toDay: 0,
        how,
      },
    ].slice(-12),
  };
}

export function claimVillainSeat(s: GameState): { state: GameState; note: string } {
  if (!hasFlag(s, "villain_seat_open")) return { state: s, note: "" };
  const applied = applyEffects(s, {
    karma: -12,
    heat: 15,
    factions: { ledger: 18, watch: -8, temple: -8 },
    flags: ["villain_seat_claimed"],
    worldNote: "The Warden sat down in the Creditor's chair. Not metaphorically — the counting-house on the Row has a new name on its door, and the Pale Ledger's clerks take the Warden's orders now. Half the harbor is relieved. The other half is doing arithmetic about what relief costs.",
  });
  let next: GameState = {
    ...applied.state,
    villainId: "warden",
    villainReigns: [
      ...applied.state.villainReigns.map((r) =>
        r.toDay === 0 ? { ...r, toDay: s.day } : r,
      ),
      {
        holder: "warden",
        name: s.wardenName || "The Warden",
        title: villainTitleFor("warden"),
        fromDay: s.day,
        toDay: 0,
        how: "Killed the Creditor and took the chair instead of breaking it. The harbor is still deciding what to call that.",
      },
    ].slice(-12),
    flags: applied.state.flags.filter((f) => f !== "villain_seat_open"),
  };
  next = addJournal(
    next,
    "I sat down",
    "The chair is just a chair; I wrote that, and then I sat in it. The book is open on the desk and the clerks are waiting and half the harbor owes this office money — owes ME money, now. I told myself it was strategy. The part of me that keeps this journal is invited to keep doubting it, in writing, where I can't lose the page.",
  );
  return {
    state: next,
    note: "You take the Creditor's chair. The Pale Ledger answers to you now — its clerks, its book, its long memory of who owes what. The harbor will call it strategy or damnation depending on what you do next, and it will be watching with both eyes.",
  };
}

export function refuseVillainSeat(s: GameState): { state: GameState; note: string } {
  if (!hasFlag(s, "villain_seat_open")) return { state: s, note: "" };
  const cleared: GameState = {
    ...s,
    flags: s.flags.filter((f) => f !== "villain_seat_open"),
    // An unnamed hand fills the vacancy: mark the old holder's reign
    // closed and let processVillain seat the Ledger's strongest hand by
    // treating the death as killer-less from here.
    deaths: s.deaths.map((d) =>
      d.npcId === (s.villainId as NpcId) && d.by === "warden" ? { ...d, by: "" } : d,
    ),
  };
  const seated = processVillain(cleared);
  return {
    state: seated,
    note: "You leave the chair empty and walk out of the counting-house into the rain. It does not stay empty — chairs like that never do — but whatever sits in it next will not be able to say the Warden put it there.",
  };
}

// ---------------- Business: the Warden, proprietor ----------------

export interface TradeDef {
  id: string;
  name: string;
  cost: number; // founding: premises, license, stock, and the bribes between
  base: number; // gross daily potential before every modifier
  home: string[]; // districts where the trade breathes easiest
  blurb: string;
}

export const TRADES: TradeDef[] = [
  { id: "tavern", name: "Tavern", cost: 120, base: 6, home: ["docks", "market"], blurb: "A hearth, a bar, and the harbor's thirst. Steady money, loud problems." },
  { id: "shipping", name: "Shipping concern", cost: 220, base: 9, home: ["docks"], blurb: "Barges, manifests, and other people's cargo. The biggest ceiling in the harbor, and the deepest floor." },
  { id: "smithy", name: "Smithy", cost: 150, base: 7, home: ["market", "ledger_row"], blurb: "Iron, coal, and work nobody can fake. The Watch buys; so does everyone who fights them." },
  { id: "apothecary", name: "Apothecary", cost: 130, base: 6, home: ["temple", "market"], blurb: "Fever-bark, tinctures, discretion. Anselm watches your shelves; so does everyone who can't sleep." },
  { id: "ropewalk", name: "Ropewalk & chandlery", cost: 90, base: 4, home: ["docks"], blurb: "Rope, tar, sailcloth. Unglamorous, essential, and Ana will have opinions about your fiber." },
  { id: "ferry", name: "Ferry line", cost: 110, base: 5, home: ["veil", "docks"], blurb: "Crossings, all hours. Bram's family has held the pole for six generations — you would be the competition, or the future." },
];

export const tradeById = (id: string) => TRADES.find((t) => t.id === id);

/** One dawn of trade, honestly computed: premises, district fit, hands,
 *  the pricing hand, the quality of the goods, the concern's own name,
 *  and the weather of factions — minus upkeep and wages. The swing is
 *  the harbor being the harbor. Bounded by construction: no concern
 *  can return its founding cost in under six perfect dawns (audited). */
export function businessDailyNet(s: GameState, b: BusinessState, swing: number): number {
  const trade = tradeById(b.trade);
  if (!trade) return 0;
  const districtFit = trade.home.includes(b.district) ? 1.25 : 0.9;
  const levelMult = 1 + 0.3 * (b.level - 1);
  const staffMult = b.staff.length === 0 ? 0.7 : 1 + 0.08 * Math.min(3, b.staff.length);
  const priceMult = b.price === "low" ? 0.85 : b.price === "high" ? 1.25 : 1;
  const qualityMult = b.quality === "rough" ? 0.85 : b.quality === "fine" ? 1.2 : 1;
  const nameMult = 0.8 + b.reputation / 250; // a good name is worth up to +20%
  const factionWeather =
    b.trade === "shipping" || b.trade === "ropewalk" || b.trade === "ferry"
      ? 0.85 + s.factions.docks / 333
      : b.trade === "apothecary"
        ? 0.85 + s.factions.temple / 333
        : 0.85 + s.factions.guild / 333;
  const gross =
    trade.base * districtFit * levelMult * staffMult * priceMult * qualityMult * nameMult * factionWeather * swing;
  const upkeep = b.level * 4 + b.staff.length * 2;
  return Math.round(gross - upkeep);
}

/** What the concern would fetch, sold today: sunk cost returned in
 *  part, the name and the premises worth the rest. */
export function businessValue(b: BusinessState): number {
  const trade = tradeById(b.trade);
  if (!trade) return 0;
  return Math.round(
    trade.cost * (0.45 + 0.3 * (b.level - 1)) + b.reputation * 0.8,
  );
}

export function foundBusiness(
  s: GameState,
  tradeId: string,
  district: string,
  name: string,
): { state: GameState; note: string } {
  const trade = tradeById(tradeId);
  if (!trade) return { state: s, note: "" };
  if (s.businesses.length >= 3) {
    return { state: s, note: "Three concerns is an empire's worth of headaches. Sell or lose one before founding another." };
  }
  if (s.gold < trade.cost) {
    return { state: s, note: `Founding a ${trade.name.toLowerCase()} takes ${trade.cost} gold — premises, license, stock, and the small tolls between. You hold ${s.gold}.` };
  }
  const cleanName = name.trim().slice(0, 40) || `The Warden's ${trade.name}`;
  const applied = applyEffects(s, {
    gold: -trade.cost,
    worldNote: `A new concern opens its doors: ${cleanName}, a ${trade.name.toLowerCase()} in the ${district}. The Guild has already sent a welcome basket and a warning, in the same basket.`,
  });
  const biz: BusinessState = {
    id: `biz_${s.day}_${applied.state.businesses.length}_${tradeId}`,
    name: cleanName,
    trade: tradeId,
    district,
    level: 1,
    staff: [],
    price: "fair",
    quality: "honest",
    reputation: 45,
    foundedDay: s.day,
    leanDays: 0,
  };
  let next: GameState = { ...applied.state, businesses: [...applied.state.businesses, biz] };
  next = addJournal(
    next,
    "Proprietor",
    `${cleanName}. My name over a door that isn't the Warden's post — a ${trade.name.toLowerCase()}, bought outright, in the ${district}. The Ledger owns half this harbor by lending. I intend to find out what owning a piece of it by building feels like. It feels, so far, expensive.`,
  );
  return {
    state: next,
    note: `${cleanName} opens its doors. ${trade.blurb} It will earn — or bleed — at every dawn, draw the factions' weather, and outlive you if your children keep it. Businesses in Vesskar are not hobbies; they are second lives with rent.`,
  };
}

export function expandBusiness(s: GameState, bizId: string): { state: GameState; note: string } {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b) return { state: s, note: "" };
  if (b.level >= 3) return { state: s, note: `${b.name} has grown as large as its street allows.` };
  const cost = 60 * b.level;
  if (s.gold < cost) return { state: s, note: `Expanding ${b.name} takes ${cost} gold. You hold ${s.gold}.` };
  const applied = applyEffects(s, { gold: -cost });
  return {
    state: {
      ...applied.state,
      businesses: applied.state.businesses.map((x) =>
        x.id === bizId ? { ...x, level: x.level + 1, reputation: Math.min(100, x.reputation + 5) } : x,
      ),
    },
    note: `${b.name} grows: more room, more stock, more harbor walking through its door. Growth is a promise the dawn will audit.`,
  };
}

export function sellBusiness(s: GameState, bizId: string): { state: GameState; note: string } {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b) return { state: s, note: "" };
  const value = businessValue(b);
  const applied = applyEffects(s, {
    gold: value,
    worldNote: `${b.name} changes hands. The new owners kept the name above the door — in Vesskar, that's the sincerest form of valuation.`,
  });
  return {
    state: { ...applied.state, businesses: applied.state.businesses.filter((x) => x.id !== bizId) },
    note: `Sold: ${b.name}, for ${value} gold. The staff keep their places — you made that a condition, and the buyer, wisely, did not argue with the Warden's conditions.`,
  };
}

export function setBusinessHand(
  s: GameState,
  bizId: string,
  patch: Partial<Pick<BusinessState, "price" | "quality">>,
): GameState {
  return {
    ...s,
    businesses: s.businesses.map((b) => (b.id === bizId ? { ...b, ...patch } : b)),
  };
}

export function hireStaff(s: GameState, bizId: string, who: string): { state: GameState; note: string } {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b) return { state: s, note: "" };
  if (b.staff.length >= 3) return { state: s, note: `${b.name} has hands enough. More would be a crowd, not a crew.` };
  if (b.staff.includes(who)) return { state: s, note: "Already on the books." };
  if (s.businesses.some((x) => x.staff.includes(who))) {
    return { state: s, note: "Already working one of your concerns. A person is not two people, whatever the Ledger's books imply." };
  }
  const isCast = CAST.some((c) => c.id === who);
  if (isCast) {
    if (s.dead.includes(who as NpcId)) return { state: s, note: "The dead take no wages." };
    if ((s.relationships[who as NpcId] ?? 0) < 20) {
      return { state: s, note: `${partnerNameOf(s, who)} won't work for a Warden they don't yet trust. Regard of 20 or more first.` };
    }
  } else if (s.gold < 10) {
    return { state: s, note: "A signing wage of 10 gold for a harbor hand. You don't hold it." };
  }
  const applied = isCast ? { state: s } : applyEffects(s, { gold: -10 });
  const label = isCast ? partnerNameOf(s, who) : who.replace(/^gen:/, "");
  return {
    state: {
      ...applied.state,
      businesses: applied.state.businesses.map((x) =>
        x.id === bizId ? { ...x, staff: [...x.staff, who] } : x,
      ),
    },
    note: `${label} joins the books at ${b.name}. Wages at every dawn, folded into the concern's upkeep — and a face the customers will learn.`,
  };
}

export function fireStaff(s: GameState, bizId: string, who: string): GameState {
  return {
    ...s,
    businesses: s.businesses.map((b) =>
      b.id === bizId ? { ...b, staff: b.staff.filter((x) => x !== who) } : b,
    ),
  };
}

export const GEN_HANDS = ["gen:Petra Lindqvist", "gen:Odo Fenn", "gen:Marisol Vega", "gen:Tam Okonkwo", "gen:Ruth Adler", "gen:Wil Harrington"];

// ---------------- The road: good and evil ----------------

export function declarePath(s: GameState, path: "good" | "evil" | "neutral"): { state: GameState; note: string } {
  if (s.path === path) return { state: s, note: "That road is already yours. Walk it." };
  const applied = applyEffects(s, {
    reputation: s.path ? -4 : 0,
    factions:
      path === "good"
        ? { temple: 5, docks: 3, ledger: -5 }
        : path === "evil"
          ? { ledger: 6, temple: -5, watch: -3 }
          : { guild: 2, watch: 2 },
    worldNote:
      path === "good"
        ? "The Warden has declared for the harbor's good — publicly, in terms the Temple wrote down and the docks repeated. Vesskar will now hold them to it, which is the part nobody warns you about."
        : path === "evil"
          ? "Word moves through the counting-houses: the Warden has chosen the left-hand road, and means it. Debtors lock their doors earlier. Certain other doors, quieter ones, have begun to open."
          : "The Warden has declared for neither side — the harbor's honest broker, sworn to the balance itself. Both camps are recalculating: a Warden who belongs to no one can be courted by everyone, and trusted, entirely, by no one. The Watch, which hunts partisans, has quietly thinned its page.",
  });
  let next: GameState = { ...applied.state, path, pathDay: s.day };
  next = addJournal(
    next,
    path === "good" ? "The road up" : path === "evil" ? "The left-hand road" : "The middle of the river",
    path === "good"
      ? "I said it where the bell could hear: I will be the harbor's good, or be broken trying. It is easier to be feared. I have done the arithmetic on both and chosen the expensive one, on purpose, in writing."
      : path === "evil"
        ? "Let the record show I chose with my eyes open. Mercy is a tax the strong pay voluntarily, and I am done volunteering. What I take, I keep; what I promise, I keep harder. The harbor will learn the difference between its villain and its Warden, or it won't, and either way it will learn."
        : "Both sides think neutrality is a failure to choose. Let them. I have watched the good road demand saints and the left-hand road demand monsters, and I decline to be either on schedule. I will judge each thing as it comes, keep every faction honest by owing none of them, and let the harbor call it weakness until the day it needs a broker. It always needs a broker.",
  );
  return {
    state: next,
    note:
      path === "good"
        ? "Declared for the good of the harbor. The Temple and the docks warm to you; the Ledger cools — and every cruel act from here costs double in the harbor's memory, because you gave it a standard to measure you by."
        : path === "evil"
          ? "Declared for the left-hand road. The Ledger warms; the Temple and the Watch cool — and every mercy from here will be read as strategy, because you taught the harbor to read you that way."
          : "Declared for the balance. The Guild and the Watch approve of a broker; the Temple and the Ledger both begin courting you — and both begin, quietly, to distrust you. Wanted heat cools faster on the neutral road (no house spends patrols on a partisan of none), and in shared worlds no cross-road bounty is paid on a neutral's head. But stray too far toward mercy or cruelty in your deeds, and the harbor will name your road for you — it always does.",
  };
}

/** What the harbor, in the end, calls you — computed from the whole
 *  record: the road, the mercy, the blood, the building. In the free
 *  life after the story, this is the only scoreboard left. */
export function worldStanding(s: GameState): { score: number; label: string; text: string } {
  const killsByHand = s.deaths.filter((d) => d.by === "warden").length;
  let score =
    s.karma * 0.5 +
    s.reputation * 0.3 +
    s.warsWon * 4 -
    s.warsLost * 3 -
    killsByHand * 8 +
    s.businesses.length * 3 +
    (s.generation - 1) * 6 +
    s.children.filter((c) => c.alive).length * 2;
  if (s.path === "good") score += 6;
  if (s.path === "evil") score -= 6;
  score = Math.round(score);
  if (score >= 70) return { score, label: "A Legend of the Harbor", text: "Children in the wards are named for you by parents who never met you. That is the last stage of fame: becoming a word other people use for hope." };
  if (score >= 40) return { score, label: "Beloved of Vesskar", text: "The harbor lights its windows for you and means it. Keep deserving it; the harbor re-votes nightly." };
  if (score >= 10) return { score, label: "Respected", text: "Your name settles arguments in rooms you're not in. That is most of what power is." };
  if (score >= -10) return { score, label: "Known", text: "The harbor knows your name and is still making up its mind. Most people live and die exactly here." };
  if (score >= -35) return { score, label: "Feared", text: "Doors close when your step is heard — quickly, and with apologies ready. Fear is a currency. It spends fast and buys nothing that lasts." };
  if (score >= -60) return { score, label: "The Harbor's Villain", text: "Your name is the story parents use to end arguments with children. The Ledger could not have built you better itself." };
  return { score, label: "The Most Vile Name in Vesskar", text: "There are harbors up the coast where your name is said the way sailors say a reef's: precisely, and never with love. You did not stumble into this. The record is the record." };
}

// ---------------- Death, and what carries on ----------------

/** The seal passes. Build the heir's run out of the parent's world:
 *  same harbor, same debts, same grudges — a new pair of hands, with
 *  the family's standing, property, businesses, and memory intact. */
/** Death continuity: how a Warden's death is recorded when the seal
 *  passes on. The record carries two versions wherever they differ —
 *  `believed`, the public story the Crier prints and the harbor
 *  repeats, and `truth`, which is never printed and reaches the heir
 *  only through digging. The derivation mirrors the memorial roll's
 *  own reading of the same flags, so the paper and the archive never
 *  disagree about what was said — only about what happened. */
export function wardenDeathRecord(parent: GameState): R29Death {
  const who = parent.wardenName || "The Warden";
  const gender = (parent.identity?.gender ?? "").toLowerCase();
  const relation = /wom|fem/.test(gender)
    ? "mother"
    : /\bman\b|male/.test(gender)
      ? "father"
      : "parent";
  const honored = parent.reputation >= 55 || (parent.r20?.pressBook.length ?? 0) >= 6;
  if (parent.flags.includes("natural_death")) {
    return {
      whoId: "warden",
      who,
      day: parent.day,
      believed: `${who} died in their sleep, in their own bed — old age or the fever, and no collector argues with that one. The harbor woke to a quieter street and a seal without a hand on it.`,
      causeShort: "died in their sleep, in their own bed",
      truth: "",
      violent: false,
      ballad: honored,
      investigated: true,
      relation,
    };
  }
  if (parent.flags.includes("partner_betrayal")) {
    return {
      whoId: "warden",
      who,
      day: parent.day,
      believed: `${who} died by misadventure — a fall, a rope, a moment's carelessness on the water. The inquiry was brief, the book was closed, and the harbor, which prefers its grief tidy, accepted the tidiness.`,
      causeShort: "an accident, the inquiry said",
      truth: `No accident. The death was arranged — quietly, on paper — by the person who stood to collect on ${who}'s life policy. The slyest knife in Vesskar is a signature, and this one was signed by someone the Warden trusted at their own table.`,
      violent: false,
      ballad: false,
      investigated: false,
      relation,
    };
  }
  if (parent.flags.includes("mortal_wound")) {
    return {
      whoId: "warden",
      who,
      day: parent.day,
      believed: `${who} was cut down in the dark — a grudge, collected in the night streets. The Watch has names it is not saying, and the harbor has its own list, and the two lists are not the same.`,
      causeShort: "cut down in the dark",
      truth: "",
      violent: true,
      ballad: honored,
      investigated: true,
      relation,
    };
  }
  return {
    whoId: "warden",
    who,
    day: parent.day,
    believed: `${who} fell to their wounds — the harbor's arithmetic, collected at last. The fighting is named in the Crier; the dying took longer than the fighting did, and hurt more people than the fighters.`,
    causeShort: "fell to their wounds",
    truth: "",
    violent: true,
    ballad: honored,
    investigated: true,
    relation,
  };
}

/** The death notice itself, as the Crier prints it on the dawn the
 *  seal changes hands. It carries only the believed version — the
 *  paper prints what the world knows, and where the world is wrong,
 *  the wrongness is the story the heir will have to dig under. */
export function deathNoticeItem(parent: GameState, death: R29Death): NewsItem {
  const headline = death.violent
    ? "THE WARDEN IS DEAD"
    : death.truth
      ? "THE WARDEN, BY MISADVENTURE"
      : "A QUIET END AT THE HARBOR";
  const balladLine = death.ballad
    ? ` By the second night they were singing it at the Gull — the harbor writes its history in songs when the prose is too heavy to carry.`
    : "";
  return {
    day: parent.day,
    headline,
    body: `${death.believed}${balladLine} The seal passes on, and the harbor does what it always does with a settled fact: it adjusts, and it remembers.`,
    slant: "plain",
    subject: "warden",
  };
}

export function heirState(parent: GameState, childId: string): GameState | null {
  const child = parent.children.find((c) => c.id === childId);
  if (!child || !child.alive || childAge(parent, child) < ADULT_AGE) return null;
  const traitPower =
    child.traits.filter((t) =>
      ["strong", "commanding", "fearless", "bold", "deft-fingered", "quick"].includes(t),
    ).length * 4;
  const relationships = Object.fromEntries(
    Object.entries(parent.relationships).map(([id, v]) => [
      id,
      Math.round(v * 0.75),
    ]),
  ) as GameState["relationships"];
  const heir: GameState = {
    ...parent,
    wardenName: child.name,
    generation: parent.generation + 1,
    heirOf: parent.wardenName || "the Warden before",
    health: 100,
    fatigue: 0,
    injuries: [],
    buffs: [],
    heat: Math.min(parent.heat, 30), // the Watch gives a new face a shorter page — briefly
    sentence: 0,
    arrestPending: false,
    schemes: 0,
    bail: 0,
    bailDenied: false,
    onBail: false,
    bailBy: "",
    bailDebt: 0,
    power: clamp(22 + traitPower + Math.floor(child.loyalty / 8), 5, 70),
    relationships,
    record: [], // before the law, the heir is a new person — the grudges are another matter
    pendingEvent: null,
    // Round eight: the heir is their own body — their own years, a
    // hearth of their own to tend or neglect.
    wardenAge: childAge(parent, child),
    partnerStrayed: false,
    lastHomeDay: parent.day,
    partnerId: child.partnerName
      ? `gen:heir_${child.id}`
      : "",
    partnerName: child.partnerName,
    partnerDay: child.partnerName ? parent.day : 0,
    married: child.partnerName.length > 0,
    expecting: null,
    // The heir's siblings are kin now, not children; the heir's own
    // children will be born into this array in their turn.
    children: [],
    // Round twenty-nine (S6): the percentage book is a family
    // inheritance too — a child raised at a Warden's shoulder keeps
    // half the hard-won growth in every percentage, as tendencies
    // blended from the parent they watched. The parent's hall
    // marker dies with the parent; the sharks are told, and the
    // book keeps only settled lines.
    r29: {
      ...parent.r29,
      growth: Object.fromEntries(
        Object.entries(parent.r29.growth).map(([k, v]) => [k, Math.floor(v / 2)]),
      ),
      hallDebt: 0,
      hallDebtDue: 0,
      hallDebtStage: 0,
      book: parent.r29.book.filter((b) => b.status !== "open"),
      crisis: null,
      rumor: null,
    },
    // Round thirty: the level is the person's, not the seal's. The
    // heir starts at level 2 — raised at a Warden's shoulder is a
    // real head start, and a small one — carrying the parent's
    // milestone titles as legacy marks (the harbor remembers what
    // the name has been), with the wanted and prison books wiped
    // clean: a new face, a new ledger.
    r30: {
      ...parent.r30,
      xp: 40,
      xpLog: [
        {
          day: parent.day,
          label: "Raised in the seal's shadow — the harbor's head start",
          amount: 40,
          hard: false,
        },
      ],
      srcDay: parent.day,
      srcCounts: {},
      lastLevel: 2,
      legacyMarks: parent.r30.legacyMarks + parent.r30.milestones.length,
      districtHeat: {},
      disguised: false,
      sanctuaryUntil: 0,
      sanctuaryHeat: 0,
      lyingLow: false,
      poster: 0,
      framedId: "",
      framedDay: 0,
      frameKnown: false,
      fakeDeathDay: 0,
      hunterDay: 0,
      goodWorksDay: 0,
      pressDay: 0,
      fineDay: 0,
      scrip: 0,
      cellmateStage: 0,
      cellmateDay: 0,
      yard: { lifers: 0, wolves: 0, quiet: 0 },
      goodBehavior: 0,
      mealsMissed: 0,
      lastMealDay: 0,
      visitDay: 0,
      jobId: "",
      escapeWindowStart: 0,
      escapeAttempts: 0,
      solitaryUntil: 0,
      lifeSentence: false,
    },
    familyActs: {},
    allies: parent.allies.filter((a) => !parent.dead.includes(a)),
    // Round thirty-two: the Iron bargain was the parent's oath, not
    // the line's — the heir never swore it, and no grave is cut for
    // them in advance. The companion of the house stays with the
    // house (a dog's loyalty, a kid's chosen people, outlive one
    // Warden), the road moment dies with the traveler, and the new
    // body's hunger is its own.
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
            lastWhy: "you are the fallen Warden's heir, and this house — its table, its habits, its memory — is the one they chose to stay with",
            neglectDays: 0,
            warnedDay: 0,
          }
        : null,
    },
    flags: [
      ...parent.flags.filter(
        (f) => f !== "mortal_wound" && f !== "villain_seat_open" && f !== "starved_death",
      ),
      "is_heir",
    ],
    notices: [
      `The seal passes. ${child.name} — child of ${parent.wardenName || "the fallen Warden"} — takes up the post, the property, the businesses, and every grudge the harbor was keeping warm. The world remembers whose child you are. So does everyone who owed your parent money, or blood.`,
      ...parent.notices,
    ].slice(0, 5),
  };
  // Death continuity: the parent's death is news in the world the
  // heir wakes into — printed in the Crier, filed in the press book,
  // and kept in the permanent death archive with the public version
  // of the cause (and, where it differs, the truth, unprinted).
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
    "The seal, inherited",
    `I am ${child.name}. My parent is dead, and the harbor handed me the seal the way it hands over everything: without ceremony, and with the debts attached. Their name opens some doors in this city and bars others. Both kinds are mine now. Whatever I become, I become it in their shadow — or out of it.`,
  );
}

// ---------------- Names the harbor gives its children ----------------

const CHILD_PARTNER_NAMES = [
  "Wren Halloway", "Joss Marek", "Petra Lindqvist", "Odo Fenn", "Marisol Vega",
  "Tam Okonkwo", "Ruth Adler", "Silas Brandt", "Ines Duarte", "Kolya Petrov",
  "Ana Ruiz", "Fenn Okafor", "Mira Castellan", "Jonas Weber",
];
const GRANDCHILD_NAMES = [
  "Ash", "Bryn", "Calla", "Dario", "Elif", "Falk", "Greta", "Hollis",
  "Iona", "Jarek", "Kira", "Lorne", "Mina", "Nils", "Opal", "Rhea",
];
const OCCUPATIONS: { trait: string; job: string; faction: string }[] = [
  { trait: "healer-handed", job: "a surgeon's hand at the dockside infirmary", faction: "temple" },
  { trait: "ledger-minded", job: "a Guild factor with a growing book", faction: "guild" },
  { trait: "storm-blooded", job: "a Lantern Fleet captain", faction: "docks" },
  { trait: "duty-bound", job: "a Watch officer, rising", faction: "watch" },
  { trait: "cold", job: "a collector for the Pale Ledger", faction: "ledger" },
  { trait: "calculating", job: "a collector for the Pale Ledger", faction: "ledger" },
  { trait: "bookish", job: "keeper of the Temple's archive", faction: "temple" },
  { trait: "sea-called", job: "gone to sea on the long routes", faction: "docks" },
  { trait: "wild", job: "a smuggler the Watch names in its sleep", faction: "docks" },
  { trait: "silver-tongued", job: "a factor and fixer of growing fame", faction: "guild" },
  { trait: "strong-backed", job: "a crane-crew lead", faction: "docks" },
  { trait: "watchful", job: "a keeper of other people's secrets, professionally", faction: "" },
];

// ---------------- The dawn: everything grows, settles, or turns ----------------

const GRUDGE_PAIRS: [NpcId, NpcId][] = [
  ["corin", "rook"],
  ["lace", "isolde"],
  ["kasper", "joren"],
  ["corin", "mara"],
  ["ivo", "lace"],
  ["roan", "kasper"],
];

const VILLAIN_RIVALS: { id: NpcId; drive: number }[] = [
  { id: "rook", drive: 0.9 },
  { id: "mara", drive: 0.7 },
  { id: "isolde", drive: 0.6 },
  { id: "roan", drive: 0.55 },
  { id: "lace", drive: 0.5 },
];

/** Everything round seven settles when a new day dawns: births and
 *  birthdays, children becoming people, grandchildren, businesses
 *  earning or bleeding, paths drifting, the villain's rivals moving,
 *  grudges collecting themselves, a quiet man's strings — and, when
 *  the record demands it, a knife in the dark. Returns the new state
 *  and the notices the player must see. */
export function processDawn7(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  let cur: GameState = s;
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  const setChildren = (fn: (c: ChildState) => ChildState) => {
    cur = { ...cur, children: cur.children.map(fn) };
  };

  // Cassian's ledger of favors, synced from the flags his events set.
  const deals = ["cassian_deal_1", "cassian_deal_2", "cassian_deal_3"].filter((f) =>
    hasFlag(cur, f),
  ).length;
  if (deals > cur.cassianDeals) cur = { ...cur, cassianDeals: deals };

  // ---- A birth — or a homecoming through the foundling door ----
  if (cur.expecting && cur.day >= cur.expecting.dueDay) {
    const adopted = cur.expecting.adopted === true;
    const id = `child_${cur.day}_${cur.children.length}`;
    const baby: ChildState = {
      id,
      name: "",
      otherParent: cur.partnerId,
      bornDay: cur.day,
      ageYears: 0,
      traits: inheritTraits(cur, cur.partnerId, rand),
      regard: 25,
      loyalty: 55,
      alive: true,
      movedOut: false,
      lazy: rand() < 0.18,
      occupation: "",
      faction: "",
      partnerName: "",
      ...(adopted ? { adopted: true } : {}),
      surname: cur.familyName,
      childrenCount: 0,
      turned: "",
    };
    cur = {
      ...cur,
      expecting: null,
      children: [...cur.children, baby],
      lineage: [
        ...cur.lineage,
        {
          id,
          name: "(unnamed)",
          parents: `${cur.wardenName || "The Warden"} & ${cur.partnerName}`,
          generation: cur.generation + 1,
          bornDay: cur.day,
          diedDay: 0,
          note: adopted
            ? `Taken into the Warden's line and ${cur.partnerName}'s through the foundling door — adopted, and wholly of the line: the law, the bell, and this book keep no smaller column for them. What they're made of is already showing: ${baby.traits.join(", ")}.`
            : `Born to the Warden's line and ${cur.partnerName}. Traits already showing: ${baby.traits.join(", ")}.`,
        },
      ].slice(-160),
    };
    if (adopted) {
      cur = addJournal(
        cur,
        "A child, come home",
        `They came through the foundling door with a name the harbor gave them and nothing else, and ${cur.partnerName} picked them up like the question had never existed. Blood is one road into a family. It is not the toll road, and it is not the only one, and anyone who tells this child otherwise will answer to the seal. Name them well. They'll be carrying it into rooms I'll never see.`,
      );
      note(
        `A child comes home to you and ${cur.partnerName} through the foundling door — small, watchful, and owed a name of this house. Give them one at the hearth (Family panel, below). They are of your line in every way the harbor counts, which is every way there is. What they're made of is already showing: ${baby.traits.join(", ")}.`,
      );
    } else {
      cur = addJournal(
        cur,
        "A child",
        `Born this morning, loud, furious, and entirely uninterested in the Pale Ledger, the Watch, or the price of grain — the only citizen of Vesskar of whom that is true. ${cur.partnerName} is well. I held a person who did not exist yesterday and felt the whole harbor rearrange itself around seven pounds of consequence. Name them well. They'll be carrying it into rooms I'll never see.`,
      );
      note(
        `A child is born to you and ${cur.partnerName} — healthy, loud, and owed a name. Give them one at the hearth (Family panel, below). What they're made of is already showing: ${baby.traits.join(", ")}.`,
      );
    }
  }

  // ---- Children growing ----
  for (const child of [...cur.children]) {
    if (!child.alive) continue;
    const age = childAge(cur, child);
    if (age > child.ageYears) {
      // A birthday: an emergent streak surfaces as they become themselves.
      const grown = { ...child, ageYears: age };
      if ((age === 6 || age === 12) && grown.traits.length < 7 && rand() < 0.7) {
        const t = pick(EMERGENT_TRAITS, rand());
        if (!grown.traits.includes(t)) grown.traits = [...grown.traits, t];
      }
      cur = { ...cur, children: cur.children.map((c) => (c.id === child.id ? grown : c)) };
      if (age === ADULT_AGE) {
        // Adulthood: the reckoning of how they were raised.
        const adult = { ...grown };
        const lazySeed = adult.lazy || adult.traits.includes("dreamy");
        if (adult.regard <= -35 || (adult.regard <= -15 && adult.traits.some((t) => ["hard-eyed", "wild", "cold"].includes(t)))) {
          adult.turned = "grudge";
          note(
            `${adult.name || "Your child"} is grown — and has grown away from you, into something with an edge. The harbor has a word for children raised on absence and example: it calls them weather. Watch the sky.`,
          );
          cur = addJournal(
            cur,
            "Grown, and gone hard",
            `${adult.name} is grown. I did the arithmetic on how they were raised and I do not enjoy the sum. Whatever they do next, some of it is mine — that is the part of consequence nobody warns the powerful about: it is heritable.`,
          );
        } else if (adult.regard >= 45 && adult.loyalty >= 55) {
          adult.turned = "protector";
          note(
            `${adult.name || "Your child"} is grown — and has grown into your shield. There is no book in the Ledger that prices what that is worth, which is how you know what it's worth.`,
          );
        } else if (lazySeed && adult.regard > -10 && rand() < 0.6) {
          adult.turned = "settled";
          adult.movedOut = false;
          note(
            `${adult.name || "Your child"} is grown, and has announced — from your couch, in your house, eating your bread — no particular intention of ever leaving. Love, in this family, has a tenant.`,
          );
        } else {
          adult.turned = "settled";
          adult.movedOut = true;
          const occ =
            OCCUPATIONS.find((o) => adult.traits.includes(o.trait)) ??
            { job: "a harbor hand making their own way", faction: "" };
          adult.occupation = occ.job;
          adult.faction = occ.faction;
          note(
            `${adult.name || "Your child"} is grown and gone out into the harbor: ${occ.job}. Your house is quieter. Your name, carried by somebody else's life, is louder.`,
          );
        }
        cur = { ...cur, children: cur.children.map((c) => (c.id === child.id ? adult : c)) };
      }
    }
    // The climate of the house, felt daily.
    const cNow = cur.children.find((c) => c.id === child.id)!;
    if (cNow.alive) {
      let drift = 0;
      const parentedRecently = Object.entries(cur.familyActs).some(
        ([k, d]) => k.startsWith("parent_") && k.endsWith(child.id) && cur.day - d <= 2,
      );
      if (parentedRecently) drift += 1;
      else if (age >= 3 && age < ADULT_AGE) drift -= 1; // neglect is also a teacher
      if (age >= 10 && age < ADULT_AGE) {
        if (cur.heat >= 55 || cur.karma <= -55) drift -= 2; // they see what you are
        if (cur.karma >= 55) drift += 1; // and they see this, too
      }
      if (drift !== 0) {
        setChildren((c) =>
          c.id === child.id ? { ...c, regard: clamp(c.regard + drift, -100, 100) } : c,
        );
      }
    }
    // Marriage and grandchildren: an adult life, proceeding without you.
    const adultNow = cur.children.find((c) => c.id === child.id);
    if (adultNow && adultNow.alive && age >= 18) {
      if (!adultNow.partnerName && rand() < 0.05) {
        const spouse = pick(CHILD_PARTNER_NAMES, rand());
        const keepsName = rand() < 0.5;
        const spouseSurname = spouse.split(" ").slice(-1)[0] ?? "";
        const married = {
          ...adultNow,
          partnerName: spouse,
          surname: keepsName ? cur.familyName || adultNow.surname : spouseSurname,
        };
        cur = { ...cur, children: cur.children.map((c) => (c.id === child.id ? married : c)) };
        cur = {
          ...cur,
          lineage: [
            ...cur.lineage,
            {
              id: `mar_${child.id}_${cur.day}`,
              name: `${adultNow.name} ${married.surname}`.trim(),
              parents: "",
              generation: cur.generation + 1,
              bornDay: cur.day,
              diedDay: 0,
              note: `Married ${spouse} on day ${cur.day} — and ${keepsName ? `kept the family name, ${married.surname || "(the Warden's)"}` : `took the name ${spouseSurname}`}. Their choice, made the harbor way: once, and out loud.`,
            },
          ].slice(-160),
        };
        note(
          `${adultNow.name} has married ${spouse} — and ${keepsName ? `kept the family name${married.surname ? `, ${married.surname}` : ""}` : `taken the name ${spouseSurname}`}. The bell rang. You were, as ever, informed by the harbor.`,
        );
      } else if (adultNow.partnerName && adultNow.childrenCount < 4 && rand() < 0.06) {
        const gcName = pick(GRANDCHILD_NAMES, rand());
        const grown = { ...adultNow, childrenCount: adultNow.childrenCount + 1 };
        cur = { ...cur, children: cur.children.map((c) => (c.id === child.id ? grown : c)) };
        cur = {
          ...cur,
          lineage: [
            ...cur.lineage,
            {
              id: `gc_${child.id}_${adultNow.childrenCount}_${cur.day}`,
              name: `${gcName} ${adultNow.surname || cur.familyName}`.trim(),
              parents: `${adultNow.name} & ${adultNow.partnerName}`,
              generation: cur.generation + 2,
              bornDay: cur.day,
              diedDay: 0,
              note: `A grandchild of the line — ${adultNow.name}'s child. Generation ${cur.generation + 2} of the family in Vesskar.`,
            },
          ].slice(-160),
        };
        note(
          `Word comes down the harbor: ${adultNow.name} has a child — ${gcName}. You are a grandparent. The line goes on whether the Ledger approves or not, which is the whole point of a line.`,
        );
      }
    }
  }

  // The lazy tenant's keep, and the grudge's small revenges.
  for (const child of cur.children) {
    if (!child.alive) continue;
    const age = childAge(cur, child);
    if (age >= ADULT_AGE && !child.movedOut && child.turned === "settled" && child.lazy && cur.gold > 0) {
      cur = { ...cur, gold: Math.max(0, cur.gold - 1) };
    }
    if (child.turned === "grudge" && age >= ADULT_AGE && rand() < 0.05) {
      const stolen = Math.min(cur.gold, 25);
      const applied = applyEffects(cur, {
        gold: -stolen,
        heat: 6,
        factions: { ledger: 3 },
        worldNote: `Coin and quiet information have been leaving the Warden's house by a door nobody watches. The harbor has begun to suspect what the Warden suspects. It does not say it either.`,
      });
      cur = applied.state;
      note(
        `${child.name} has been helping themselves — ${stolen} gold gone, and things you said at your own table repeated in counting-houses. A child you raised is selling you in installments. What you do about it is also parenting, of a kind.`,
      );
    }
  }

  // ---- Businesses settle their dawn ----
  for (const b of [...cur.businesses]) {
    const swing = 0.85 + rand() * 0.3;
    const net = businessDailyNet(cur, b, swing);
    let rep = b.reputation;
    if (b.price === "high") rep -= rand() < 0.4 ? 1 : 0;
    if (b.price === "low") rep += rand() < 0.4 ? 1 : 0;
    if (b.quality === "fine") rep += rand() < 0.3 ? 1 : 0;
    if (b.quality === "rough") rep -= rand() < 0.3 ? 1 : 0;
    let lean = net < 0 ? b.leanDays + 1 : 0;
    let closed = false;
    if (net !== 0) {
      const applied = applyEffects(cur, { gold: net });
      cur = applied.state;
    }
    // The harbor's weather, business-sized: inspections, theft, pressure.
    if (rand() < 0.07) {
      const roll = rand();
      if (roll < 0.34) {
        const fine = b.quality === "rough" ? 10 : 3;
        const applied = applyEffects(cur, { gold: -fine });
        cur = applied.state;
        note(`Inspectors at ${b.name} — Guild seals, Temple noses, Watch boots. ${b.quality === "rough" ? `The rough goods cost you a ${fine}-gold fine and a warning with your name spelled right.` : `A ${fine}-gold courtesy fee and a clean bill. The harbor's tolls are not only on its roads.`}`);
      } else if (roll < 0.67) {
        const lost = Math.min(cur.gold, 12);
        const applied = applyEffects(cur, { gold: -lost });
        cur = applied.state;
        note(`Thieves at ${b.name} in the night: ${lost} gold of stock gone, locks unmarked, no witnesses the Watch can find. Owning things means being robbed in a new tense.`);
      } else {
        note(`A rival factor has been asking after ${b.name}'s lease — politely, repeatedly, the way siege engineers ask after walls. Your people sent them away. This time.`);
      }
    }
    if (lean >= 4) {
      closed = true;
      const applied = applyEffects(cur, {
        reputation: -5,
        worldNote: `${b.name} has closed its doors — four lean dawns too many. The harbor does not mourn businesses; it reuses their premises and their lessons.`,
      });
      cur = { ...applied.state, businesses: applied.state.businesses.filter((x) => x.id !== b.id) };
      note(`${b.name} is done — four dawns of losses and the arithmetic closed the doors itself. The staff scatter to other work. The sign comes down.`);
    }
    if (!closed) {
      cur = {
        ...cur,
        businesses: cur.businesses.map((x) =>
          x.id === b.id ? { ...x, reputation: clamp(rep, 0, 100), leanDays: lean } : x,
        ),
      };
    }
  }

  // ---- The road drifts, and the harbor names it ----
  if (!cur.path) {
    if (cur.karma >= 55) {
      cur = { ...cur, path: "good", pathDay: cur.day };
      note("The harbor has named your road: the good one. Nobody asked your permission. Deeds are a declaration whether you make them or not — the Temple is already quoting you.");
    } else if (cur.karma <= -55) {
      cur = { ...cur, path: "evil", pathDay: cur.day };
      note("The harbor has named your road: the left-hand one. Nobody asked your permission. Deeds are a declaration whether you make them or not — debtors have begun locking their doors at dusk.");
    } else if (
      Math.abs(cur.karma) <= 12 &&
      cur.decisions >= 40 &&
      cur.reputation >= 45
    ) {
      cur = { ...cur, path: "neutral", pathDay: cur.day };
      note("The harbor has named your road: the middle of the river. Forty decisions in, your mercy and your cruelty weigh the same in the telling — not a saint, not a monster, but the broker both sides have started routing their worst problems through. Neutrality, sustained this long, stops looking like indecision. It starts looking like policy.");
    }
  } else if (
    (cur.path === "good" && cur.karma <= -45) ||
    (cur.path === "evil" && cur.karma >= 45) ||
    (cur.path === "neutral" && Math.abs(cur.karma) >= 55)
  ) {
    const flipped =
      cur.path === "neutral"
        ? cur.karma >= 55
          ? "good"
          : "evil"
        : cur.path === "good"
          ? "evil"
          : "good";
    const applied = applyEffects(cur, {
      reputation: -5,
      worldNote: `The Warden's road has turned — the harbor watched it happen deed by deed and has updated the story it tells. A road abandoned is also a story, and Vesskar tells those loudest.`,
    });
    cur = { ...applied.state, path: flipped as "good" | "evil", pathDay: cur.day };
    note(`Your road has turned. The harbor kept the tally even when you didn't, and it has renamed you accordingly — the ${flipped === "good" ? "good" : "left-hand"} road, from deeds.`);
  }

  // ---- The villain's rivals move in the dark ----
  const villain = currentVillain(cur);
  if (villain.holder && villain.holder !== "warden" && !cur.dead.includes(villain.holder as NpcId)) {
    const guard = 0.7 + cur.factions.ledger / 200; // a strong Ledger guards its chair
    for (const rival of VILLAIN_RIVALS) {
      if (cur.dead.includes(rival.id) || rival.id === villain.holder) continue;
      const skill = NPC_SKILL[rival.id] ?? 0;
      if (skill < VILLAIN_KILL_SKILL) continue;
      const chance =
        0.012 * rival.drive * (skill / 85) * (1 + cur.cassianDeals * 0.18) / guard;
      if (rand() < chance) {
        const holderName = villain.name;
        const killed = applyEffects(cur, {
          kill: villain.holder as NpcId,
          killCause: `Cut down by ${partnerNameOf(cur, rival.id)} — the chair was taken, not given`,
          killBy: rival.id,
        });
        cur = killed.state;
        note(
          `It happened in the night and the harbor has it by dawn: ${holderName} is dead, and ${partnerNameOf(cur, rival.id)}'s hand is the one everyone names. Killing the harbor's villain takes a true hand. Holding the chair takes something else again.`,
        );
        cur = processVillain(cur);
        break;
      } else if (rand() < 0.25) {
        // A miss, in the dark: sometimes the harbor hears of it.
        if (rand() < 0.5) {
          note(
            `Rumor, unproven and everywhere by breakfast: someone tried for ${villain.name} in the night and missed. The Ledger's guard has doubled, and its clerks smile like people reading a list.`,
          );
        }
        break;
      }
    }
  }

  // ---- Grudges collect themselves: the kill web turns ----
  const cassianBoost = cur.cassianDeals >= 2 ? 0.004 : 0;
  for (const [a, b] of GRUDGE_PAIRS) {
    if (cur.dead.includes(a) || cur.dead.includes(b)) continue;
    const tension =
      0.008 +
      cassianBoost +
      (cur.rivalPower >= 70 && (a === "rook" || b === "rook") ? 0.006 : 0) +
      (villain.holder === a || villain.holder === b ? 0.004 : 0);
    if (rand() < tension) {
      const sa = NPC_SKILL[a] ?? 40;
      const sb = NPC_SKILL[b] ?? 40;
      const killer = rand() < sa / (sa + sb) ? a : b;
      const victim = killer === a ? b : a;
      const killed = applyEffects(cur, {
        kill: victim,
        killCause: `Killed by ${partnerNameOf(cur, killer)} — a harbor grudge, collected`,
        killBy: killer,
      });
      cur = killed.state;
      note(
        `${partnerNameOf(cur, victim)} is dead — killed by ${partnerNameOf(cur, killer)}, openly enough that the Watch is calling it a grudge collected and quietly enough that no one will be charged. In Vesskar, people kill people. Trust is a rationed good.`,
      );
      cur = processVillain(cur);
      break;
    }
  }

  // ---- The quiet man's strings ----
  if (cur.cassianDeals >= 1 && !cur.dead.includes("cassian") && rand() < 0.1) {
    const pool = CAST.filter((c) => c.id !== "cassian" && !cur.dead.includes(c.id));
    if (pool.length > 0) {
      const target = pick(pool, rand());
      const curRel = cur.relationships[target.id] ?? 0;
      const shift = curRel >= 0 ? 8 : -8;
      const applied = applyEffects(cur, { npcs: { [target.id]: shift } });
      cur = applied.state;
      note(
        `${target.name} has been… different, since a quiet man took tea with them and left nothing behind but a compliment about the harbor's future. ${shift > 0 ? "Warmer toward you, suddenly, for reasons they give badly." : "Colder toward you, suddenly, for reasons they give worse."} He collects nothing. He is owed nothing. Remember that you believe that.`,
      );
    }
  }

  // ---- NPC families grow in the background ----
  if (cur.lineage.length > 0 || cur.day > 6) {
    if (rand() < 0.05) {
      const parentsPool: [string, string][] = [
        ["Nessa Crowe", "a tide-waiter of the Veil Steps"],
        ["Yara Flint", "a Lantern Fleet hand"],
        ["Ines Marlowe", "a Guild clerk"],
        ["Ana", "a rope-walk man"],
        ["Joren Pike", "a market gardener"],
      ];
      const [p1, p2] = pick(parentsPool, rand());
      const name = pick(GRANDCHILD_NAMES, rand());
      cur = {
        ...cur,
        lineage: [
          ...cur.lineage,
          {
            id: `npc_${cur.day}_${cur.lineage.length}`,
            name,
            parents: `${p1} & ${p2}`,
            generation: 2,
            bornDay: cur.day,
            diedDay: 0,
            note: "A harbor birth — not the Warden's line. The city grows its own next generation in the background of yours.",
          },
        ].slice(-160),
      };
      if (rand() < 0.5) {
        note(`A bell for a birth, not a death: ${p1} has a child — ${name}. The harbor's next generation is arriving on schedule, yours and everyone else's.`);
      }
    }
  }

  // ---- A knife in the dark: the web reaches for the Warden ----
  const lastAttempt = cur.familyActs["assassin_attempt"] ?? -99;
  const grudgeChild = cur.children.find(
    (c) => c.alive && c.turned === "grudge" && childAge(cur, c) >= ADULT_AGE,
  );
  const swornFoe = CAST.some(
    (c) => !cur.dead.includes(c.id) && (cur.relationships[c.id] ?? 0) <= -85,
  );
  const danger =
    cur.heat >= 85 || swornFoe || !!grudgeChild ||
    (villain.holder !== "warden" && villain.holder !== "" &&
      (cur.relationships[villain.holder as NpcId] ?? 0) <= -70);
  const combat = combatProfile(cur);
  // A Warden who is hard to start on is started on less often: the
  // harbor's knives do the same arithmetic everyone else does.
  const attemptChance = combat.intimidate ? 0.12 : 0.16;
  if (danger && cur.day - lastAttempt >= 6 && rand() < attemptChance) {
    cur = { ...cur, familyActs: { ...cur.familyActs, assassin_attempt: cur.day } };
    const protectorChild = cur.children.find(
      (c) => c.alive && c.turned === "protector" && childAge(cur, c) >= ADULT_AGE,
    );
    const protectorAlly = cur.allies.find((a) => !cur.dead.includes(a));
    const source = grudgeChild
      ? `your own child, ${grudgeChild.name}`
      : villain.holder && villain.holder !== "warden" && (cur.relationships[villain.holder as NpcId] ?? 0) <= -70
        ? `${villain.name}'s patience, ending`
        : swornFoe
          ? "a grudge with a long memory"
          : "the Watch's unofficial arithmetic";
    if (protectorChild && rand() < 0.55) {
      if (rand() < 0.3) {
        // The shield pays the shield's price.
        cur = {
          ...cur,
          children: cur.children.map((c) =>
            c.id === protectorChild.id ? { ...c, alive: false } : c,
          ),
          lineage: cur.lineage.map((l) =>
            l.id === protectorChild.id ? { ...l, diedDay: cur.day, note: `${l.note} Died standing between an assassin and the Warden — their parent.` } : l,
          ),
        };
        cur = addJournal(
          cur,
          "The shield",
          `${protectorChild.name} stepped in front of it. That is the whole entry and it is not enough and it will never be enough. I raised a person who loved me more than their own life, and the harbor — which keeps every account — has entered it in mine. There is no column for paying this back.`,
        );
        note(
          `A knife came for you in the dark — sent by ${source}. ${protectorChild.name} stepped in front of it, the way you once stood for them, and did not get up. Your child is dead, protecting you. The assassin is a rumor. The debt is permanent.`,
        );
      } else {
        const applied = applyEffects(cur, { health: -violenceTaken(8, cur.skills) });
        cur = applied.state;
        note(
          `A knife came for you in the dark — sent by ${source}. ${protectorChild.name} was faster: the assassin went over the rail into the harbor, and your child stood there breathing hard, cut but standing, between you and the night. This is what protection actually looks like. It looks like family.`,
        );
      }
    } else if (protectorAlly && rand() < 0.4) {
      const applied = applyEffects(cur, {
        health: -violenceTaken(12, cur.skills),
        loyalty: { [protectorAlly]: 6 },
      });
      cur = applied.state;
      note(
        `A knife came for you in the dark — sent by ${source}. ${partnerNameOf(cur, protectorAlly)} took the worst of it turning the blade aside, and you lived, again, on somebody else's reflexes. Trust is dangerous in Vesskar. So is being trusted.`,
      );
    } else if (combat.disarm && rand() < 0.25) {
      // Trained hands end some nights before they start: the blade
      // changes owners, and the dark goes home empty.
      note(
        `A knife came for you in the dark — sent by ${source} — and met the hands you paid for in practice hours nobody applauded. The blade ends the night in your fist, its owner over the rail and swimming for a poorer decision. Training is just consequences you chose in advance.`,
      );
    } else {
      const dmg = violenceTaken(30 + Math.floor(rand() * 25), cur.skills);
      const applied = applyEffects(cur, { health: -dmg });
      cur = applied.state;
      if (cur.health <= 0) {
        cur = { ...cur, health: 0, flags: [...cur.flags, "mortal_wound"] };
        note(
          `A knife came for you in the dark — sent by ${source} — and it was enough. You are bleeding out on your own floor with the harbor going on outside, indifferent as weather. Unless hands reach you in time, this is the end of the Warden.`,
        );
      } else {
        note(
          `A knife came for you in the dark — sent by ${source}. You lived. It cost you blood, certainty, and the belief that your own house was safe. In Vesskar, everyone is someone's target. Now you know whose you are.`,
        );
      }
    }
  }

  return { state: cur, notes };
}

// ---------------- What the engine should know ----------------

/** The round-seven state of the world, in one breath, for the freeform
 *  consequence engine: family, chair, road, concerns, and the quiet man. */
export function familyContext(s: GameState): string {
  const parts: string[] = [];
  if (s.partnerId) {
    parts.push(
      `The Warden's partner is ${s.partnerName}${s.married ? " — married before the bell" : ""}. What the Warden does lands on a household now, not just a person.`,
    );
  }
  const living = s.children.filter((c) => c.alive);
  if (living.length) {
    parts.push(
      `The Warden's children: ${living
        .map((c) => `${c.name || "an unnamed infant"} (${ageStage(childAge(s, c))}, regard for the Warden ${Math.round(c.regard)}/100${c.turned === "protector" ? ", their sworn protector" : c.turned === "grudge" ? ", estranged and dangerous" : c.movedOut ? `, living their own life as ${c.occupation}` : ", still at home"})`)
        .join("; ")}. Generation ${s.generation} of the line${s.heirOf ? ` — this Warden succeeded ${s.heirOf}` : ""}.`,
    );
  }
  const v = currentVillain(s);
  if (v.holder === "warden") {
    parts.push("The Warden IS the main villain now — they killed the Creditor and took the Pale Ledger's chair. NPCs know it, fear it, and price it into everything.");
  } else if (v.holder) {
    parts.push(
      `The main villain is ${v.name}, ${v.title} — the chair has passed through ${s.villainReigns.length} reign(s) this run. The role reshapes around its holder; judge them by who they are, not by who Vex was.`,
    );
  }
  if (s.path) {
    parts.push(
      s.path === "neutral"
        ? `The Warden walks the NEUTRAL road — the harbor's broker, sworn to the balance, ${s.pathDay ? "declared" : "named by their deeds"} on day ${s.pathDay || "?"}. Both sides court them and neither trusts them entirely; their mercies and cruelties are each judged on their own facts, which is rarer and harder than it sounds.`
        : `The Warden walks the ${s.path === "good" ? "GOOD" : "EVIL"} road — ${s.pathDay ? "declared" : "named by their deeds"} on day ${s.pathDay || "?"}. The harbor holds them to it: good-path Wardens are judged harder for cruelty, evil-path Wardens' mercies are read as strategy.`,
    );
  }
  if (s.businesses.length) {
    parts.push(
      `The Warden owns: ${s.businesses.map((b) => `${b.name} (${tradeById(b.trade)?.name ?? b.trade}, level ${b.level}, reputation ${Math.round(b.reputation)})`).join("; ")}. Their concerns employ people, owe factions weather, and can be inherited.`,
    );
  }
  if (s.cassianDeals > 0) {
    parts.push(
      cassianDiscovered(s)
        ? `The Warden has taken ${s.cassianDeals} favor(s) from Cassian Wren, the soft-spoken man who is neither friend nor foe and whose goals are his own and darker than the Creditor's. His favors are never free; the price arrives later, wearing other people's faces.`
        : `The Warden has taken ${s.cassianDeals} favor(s) from a soft-spoken quiet man who is neither friend nor foe and whose goals are his own and darker than the Creditor's. His favors are never free; the price arrives later, wearing other people's faces.`,
    );
  }
  if (s.freeMode) {
    const st = worldStanding(s);
    parts.push(
      `The story is finished; this is the free life after it. The harbor currently calls the Warden "${st.label}". There is no main mission — only the life: family, business, factions, grudges, and time.`,
    );
  }
  return parts.join(" ");
}

// ---------------- The quiet man's appearances ----------------

export const R7_EVENTS: RandomEvent[] = [
  {
    id: "r7_cassian_tea",
    title: "Tea with a Quiet Man",
    body: [
      "He is sitting in your office when you come in, which should be impossible, and pouring tea, which should be presumptuous, and somehow neither is. The quiet man. He rises, courteously, the way a man rises in his own house.",
      "\"Warden. Forgive the hour; I keep the ones nobody audits.\" His voice is soft enough that the rain competes with it. \"I have no business with you. That is what I came to say, personally, because in my experience it is the sentence people least believe — and I so dislike being misunderstood.\" He sets a cup before you. The tea is exactly how you take it. You have never told anyone how you take it.",
    ],
    canFire: (s) => s.day >= 4 && !s.dead.includes("cassian") && !hasFlag(s, "cassian_deal_1"),
    choices: [
      {
        id: "tea_listen",
        label: "Drink, and hear what 'no business' costs",
        detail: "He never lies. That is not the same as safety.",
        tone: "shrewd",
        outcome:
          "He talks for an hour — about the harbor, about who is afraid of whom, about the exact weight of three people's secrets — and asks for nothing, and leaves nothing behind but a sentence you cannot stop hearing: \"Everyone in this city is paying a fare, Warden. I am merely interested in who collects.\" You understand three things about your enemies that you did not understand at breakfast. Somewhere, a price tag has been tied to something. You cannot find it. You will.",
        effects: { power: 4, karma: -2, flags: ["cassian_deal_1"], npcs: { cassian: 4 } },
      },
      {
        id: "tea_decline",
        label: "Decline the tea, courteously",
        detail: "Match his manners. Keep your distance.",
        tone: "kind",
        outcome:
          "\"Of course,\" he says, with what looks almost like warmth. \"Distance is also a kind of account. I shall keep yours in good order.\" He drinks both cups himself, unhurried, compliments the office's quiet, and goes — leaving you with the distinct feeling of having been measured for something by a tailor who has your size already.",
        effects: { npcs: { cassian: 5 }, reputation: 2 },
      },
      {
        id: "tea_cold",
        label: "\"Get out of my office.\"",
        detail: "Some doors you close loudly, on purpose.",
        tone: "bold",
        outcome:
          "He does not flinch. He sets the cup down with great care, the way you'd set down something breakable you were fond of. \"Warden,\" he says, almost gently, \"I have been put out of better rooms by smaller certainties.\" At the door he pauses. \"You will not remember this as the day you refused me. You will remember it as the day I learned the price of asking.\" The tea, cooling on your desk, is still exactly how you take it.",
        effects: { npcs: { cassian: -6 }, flags: ["cassian_cold"], power: 2 },
      },
    ],
  },
  {
    id: "r7_cassian_letter",
    title: "A Sealed Letter, No Address",
    body: [
      "The quiet man is waiting by the harbor steps in the rain, holding a letter sealed with black wax, no name, no address. He offers it to you the way other men offer a hand.",
      "\"Carry this across the harbor for me, Warden. Leave it where the ferryman ties up, under the third stone. Ask nothing — I pay extra for unasked questions.\" The letter is heavier than paper should be. Not with weight. With implication. \"Twenty-five gold, and my gratitude, which is a currency I advise you to spend carefully.\"",
    ],
    canFire: (s) =>
      s.day >= 6 && !s.dead.includes("cassian") && hasFlag(s, "cassian_deal_1") && !hasFlag(s, "cassian_deal_2"),
    choices: [
      {
        id: "letter_carry",
        label: "Carry it. Ask nothing.",
        detail: "The harbor way: a fare is a fare.",
        tone: "shrewd",
        outcome:
          "You leave it under the third stone at dusk and do not look back, which costs you more than the walk did. By morning the stone is unmarked and the letter is gone. What it set in motion is not your business — you were paid, precisely, for it not to be your business. The gold is real. So is the feeling, arriving days later like weather, that somewhere a door you will never see has closed on somebody you will never meet.",
        effects: { gold: 25, karma: -4, flags: ["cassian_deal_2"], npcs: { cassian: 3 } },
      },
      {
        id: "letter_burn",
        label: "Burn it in front of him",
        detail: "Whatever it was, it ends here.",
        tone: "bold",
        outcome:
          "The wax pops; the paper takes; a smell rises that is not only paper. He watches it burn with an expression you will think about for years — not anger. Approval, of the specific kind a chess player reserves for an opponent who has just refused a poisoned piece. \"There,\" he says softly. \"Now you are interesting in a new way.\" He pays you nothing. You are not sure you lost.",
        effects: { npcs: { cassian: 8 }, flags: ["cassian_burned_letter"], karma: 2 },
      },
      {
        id: "letter_open",
        label: "Open it first. Then decide.",
        detail: "Knowledge is also a fare. Pay it.",
        tone: "ruthless",
        outcome:
          "Inside: no message. A list. Names — harbor names, some you know — each with a date beside it, all of them in the future, in a hand that does not vary. Your name is not on it. That is not the comfort you expected it to be. You seal it again, badly, and carry it across, and he, receiving word of its delivery, sends you one sentence by a child who swears she was paid to forget it: \"Curiosity is the only tax I never have to collect twice.\"",
        effects: { power: 3, karma: -5, flags: ["cassian_deal_2", "cassian_opened"], npcs: { cassian: -3 } },
      },
    ],
  },
  {
    id: "r7_cassian_debt",
    title: "The Quiet Man Settles Accounts",
    body: (s) => [
      s.heat >= 50
        ? "The Watch's book on you is fat and getting fatter, and you are doing the arithmetic of the Salt Cells when the quiet man takes the seat opposite — uninvited, unhurried, unfolding a single page like a man dealing one card."
        : "Your purse is light and the harbor's prices are not, and you are doing arithmetic you'd rather not do when the quiet man takes the seat opposite — uninvited, unhurried, unfolding a single page like a man dealing one card.",
      "\"I find I am in a position to be generous,\" he says, \"and I so rarely am. Your most pressing problem — consider it settled. The Watch's pages will go missing; the coin will appear where coin is needed. No signature. No witness.\" He folds the page away. \"I collect nothing, Warden. I want you to remember, later, that I said that — and that you believed me, because it was true, and that it did not help.\"",
    ],
    canFire: (s) =>
      s.day >= 7 && !s.dead.includes("cassian") && !hasFlag(s, "cassian_deal_3") &&
      (s.heat >= 50 || s.gold < 25 || s.onBail),
    choices: [
      {
        id: "debt_accept",
        label: "Let him settle it",
        detail: "Relief now. The invoice is a rumor about the future.",
        tone: "shrewd",
        outcome:
          "It happens the way weather changes: no visible hand. A clerk misfiles a warrant; a creditor receives payment from an unnamed source and asks no questions, having been advised that questions are a kind of spending. Your problem is gone. In its place is a fact you cannot un-know: somewhere in Vesskar, a soft-spoken man has decided you are worth investing in — and you do not know the investment's terms, its term, or what he considers a return.",
        effects: { heat: -25, gold: 30, flags: ["cassian_deal_3"], npcs: { cassian: 5 } },
      },
      {
        id: "debt_refuse",
        label: "\"I pay my own way.\"",
        detail: "Expensive words. Mean them.",
        tone: "bold",
        outcome:
          "\"Everyone does,\" he says, rising, and there is something in his face that in another man would be respect. \"That is the entire system. I merely keep the receipts.\" He leaves the page on the table. It is blank. It is the most frightening document anyone has ever shown you.",
        effects: { reputation: 3, npcs: { cassian: 2 }, flags: ["cassian_refused_debt"] },
      },
    ],
  },
  {
    id: "r7_knife_lane",
    title: "A Knife in the Dark, Answered",
    body: [
      "It comes the way it comes in every city that runs on grudges: no speech, no warning, just a shape separating from a doorway's shadow with a short blade and professional economy. Whoever sent it has paid well. Whoever holds it intends to be believed.",
      "Your life, in the next three seconds, will be decided by what you have built: your own hands, your own speed — or the people who have decided, in advance and on purpose, to stand between you and exactly this.",
    ],
    canFire: (s) =>
      s.day >= 5 &&
      (s.heat >= 70 ||
        CAST.some((c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) <= -75) ||
        s.children.some((c) => c.alive && c.turned === "grudge")),
    choices: [
      {
        id: "knife_fight",
        label: "Meet it yourself",
        detail: "Your hands, your problem, your blood if it comes to that.",
        tone: "bold",
        outcome:
          "Steel in a doorway, three seconds stretched to a chapter. You live — the assassin doesn't stay to make it mutual — but you bleed for the lesson the harbor keeps teaching: a Warden's enemies eventually stop writing letters.",
        effects: { health: -18, power: 5, heat: 4 },
      },
      {
        id: "knife_run",
        label: "Run for the lantern light",
        detail: "Pride is cheaper than surgery. Barely.",
        tone: "shrewd",
        outcome:
          "You make the lit street with your coat cut and your dignity in similar condition, and the shape does not follow — assassins are paid for dark work. The harbor will hear you ran. It will also note, correctly, that you are alive to hear about it.",
        effects: { health: -8, reputation: -4 },
      },
      {
        id: "knife_shield",
        label: "Your people are already moving",
        detail: "This is what loyalty is for. This is the whole of it.",
        tone: "kind",
        visibleWhen: (s) =>
          s.allies.length > 0 ||
          s.children.some((c) => c.alive && c.turned === "protector"),
        outcome:
          "The blade never reaches you. Hands you have fed, honored, and stood beside close on the assassin from two directions — family and sworn steel, arriving like a verdict. The harbor watches the would-be killer carried away and updates its arithmetic about what it costs to come for the Warden. This is what you built. This is what it's for.",
        effects: { reputation: 4, power: 3 },
      },
    ],
  },
];
