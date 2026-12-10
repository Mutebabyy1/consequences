// Round twelve — THE WIDE HARBOR.
//
// Everything the harbor was missing to be a place rather than a plot:
// bases that can be raided and warded, a Watch that raids back, a full
// book of real crime for the justice system to work on, grudges that
// can be bought off with favors — or refused, at a price — a hospital
// that saves anyone, hired knives that might be the law in disguise,
// tasks the harbor's people bring to your door, death that can come
// slow or sudden but never cheap, an ending the game composes itself
// when no authored road fits, a tutorial, tips that can be silenced,
// colors and a mark for your crew — and sixteen smaller systems
// (witnesses, aliases, wills, funerals, blackmail, loansharks,
// festivals, a harbor pet, letters, dreams, scars, bounty hunters,
// fighting pits, apprenticeships, the Hall of Wardens, plague and
// storm surge) woven through the same dawn.
//
// The law of the round, as ever: nothing is blocked. Everything is
// remembered. And the dice are loaded fairly — sudden death is rare,
// ruin is a contest, and protection costs what protection costs.

import {
CAST,
INJURIES,
addJournal,
calendarOn,
applyEffects, levelFromXp, type GameState,
type NpcId,
type R12Letter,
type R12RuinPlot,
type R12State,
type R12Task
} from "./types";
import { NPC_SKILL, businessValue, currentVillain } from "./round7";
import { pushNews } from "./round8";
import { combatProfile } from "./round10";

export const clamp12 = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const pick12 = <T,>(arr: readonly T[], r: number): T =>
  arr[Math.min(arr.length - 1, Math.max(0, Math.floor(r * arr.length)))]!;
export const npcName = (id: string): string =>
  id === "cassian" ? "the quiet man" : (CAST.find((c) => c.id === id)?.name ?? id);
const alive = (s: GameState, id: NpcId) => !s.dead.includes(id);

/** A PanelResult, same shape the other rounds' panels return. */
export type R12Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R12Result => ({ state, note });
const withR12 = (s: GameState, patch: Partial<R12State>): GameState => ({
  ...s,
  r12: { ...s.r12, ...patch },
});

// ================= NPC leveling (C) =================

/** THE LEVEL CAP — round eighteen, the harbor's law, stated once
 *  and enforced everywhere levels are computed: no soul in Vesskar
 *  — Warden, cast, or the least gutter runner — levels past 550.
 *  It is a ceiling on the level number itself (and so on everything
 *  the number feeds), never a promise of abundance: skill points
 *  stay scarce, trees stay three tiers deep with an evolution
 *  capstone, and the combat tracks stay three tiers. */
export const LEVEL_CAP = 550;

/** How seasoned a soul is, on the harbor's clock. Everyone starts at
 *  their written skill (NPC_SKILL); the world adds the rest — a level
 *  for every stretch of days survived, more for deeds done in the
 *  Warden's story, and a hard edge for the ones the harbor calls
 *  dangerous. Some climb faster than others: the ambitious, the
 *  wronged, and anyone holding a chair. Levels run 1..550 (the cap
 *  above); the Warden's own level is decisions-and-days earned, and
 *  the cast keeps pace — which is exactly why skill points matter. */
export const NPC_TEMPER: Record<string, number> = {
  // growth per 10 days: the driven climb, the content coast
  vex: 1.6, rook: 1.7, cassian: 1.5, corin: 1.3, lace: 1.3, isolde: 1.2,
  mara: 1.2, roan: 1.2, yara: 1.1, joren: 1.1, harrow: 0.9, fen: 0.9,
  kasper: 0.8, sella: 0.8, nessa: 0.8, ivo: 1.0, ana: 1.0, bram: 0.6,
  tomas: 0.5, anselm: 0.7, verity: 0.7, ines: 0.6, odessa: 0.4, pip: 1.4,
  tammas: 0.5,
};

/** Round thirty: the Warden's level is EARNED, not counted. It derives
 *  from the XP book (r30.xp) on the published curve in types.ts —
 *  round(40 × L^1.5) XP per step, so the first levels come in days
 *  and the high ones take a life. Runs from before the round were
 *  seeded at the level their decisions and days had already earned,
 *  so this number never moved the day the book opened. The cast
 *  still climbs on the harbor's clock (npcLevel, below) — which is
 *  exactly why a Warden who stops growing gets outgrown. */
export function wardenLevel(s: GameState): number {
  return clamp12(levelFromXp(s.r30?.xp ?? 0), 1, LEVEL_CAP);
}

export function npcLevel(s: GameState, id: NpcId): number {
  const base = 1 + Math.floor((NPC_SKILL[id] ?? 40) / 12); // 1..8 from written skill
  const temper = NPC_TEMPER[id] ?? 0.8;
  const days = ((s.day - 1) / 10) * temper;
  const deeds = Math.min(3, (s.r12.npcDeeds[id] ?? 0) * 0.5);
  const chair = s.villainId === id ? 2 : 0;
  const grudge = s.r12.grudges.includes(id) ? 1 : 0; // hatred is a tutor
  return clamp12(Math.round(base + days + deeds + chair + grudge), 1, LEVEL_CAP);
}

/** Effective skill for contests: written skill grown by level. This is
 *  the number ruin plots, raids, hunters, and hired knives roll
 *  against — and it climbs, so yesterday's easy mark is not today's. */
export function npcProwess(s: GameState, id: NpcId): number {
  return clamp12((NPC_SKILL[id] ?? 40) + (npcLevel(s, id) - 1) * 3, 1, 130);
}

/** The Warden's contest strength for the round-twelve contests:
 *  shaped Power, level, and the standing of the house behind them. */
export function wardenProwess(s: GameState): number {
  return clamp12(
    combatProfile(s).any + wardenLevel(s) * 2 + s.reputation / 10,
    1,
    160,
  );
}

/** A fair contest: attacker prowess vs defender prowess, dice on both
 *  sides. Returns true when the attacker carries it. Margins matter —
 *  a level-3 nobody does not ruin a level-14 Warden by wanting to. */
export function contest(
  atk: number,
  def: number,
  rand: () => number,
): boolean {
  return atk + rand() * 30 > def + rand() * 30;
}

// ================= The community's verdict (B) =================

/** What the harbor, as a whole, has decided the Warden IS. Sustained
 *  cruelty earns the word "evil" spoken aloud — and once spoken, the
 *  honest close their doors and only the dark still deal willingly.
 *  Sustained goodness earns its opposite. Neither verdict is a lock:
 *  deeds move karma, karma moves the verdict, in both directions —
 *  but trust, once spent, is re-earned at the harder rate (see the
 *  redemption drag in processDawn12). */
export type Verdict = "evil" | "good" | "feared" | "trusted" | "unjudged";
export function communityVerdict(s: GameState): Verdict {
  if (s.r12.deemedEvil) return "evil";
  if (s.karma >= 55 && s.reputation >= 55) return "good";
  if (s.karma <= -35) {
    const dreadSum = CAST.reduce((n, c) => n + (s.dread[c.id] ?? 0), 0);
    if (dreadSum >= 160) return "feared";
  }
  if (s.reputation >= 65) return "trusted";
  return "unjudged";
}

/** Will this soul deal with the Warden willingly, given the verdict?
 *  The deemed-evil are served by villains, the desperate, and their
 *  own sworn — everyone else finds reasons to be elsewhere. */
export function willDeal(s: GameState, id: NpcId): boolean {
  if (!s.r12.deemedEvil) return true;
  if (s.dead.includes(id)) return false;
  const dark = ["vex", "corin", "lace", "rook", "cassian", "ivo", "joren", "fen", "tammas"];
  if (dark.includes(id)) return true;
  if (s.allies.includes(id) || s.clan.includes(id)) return true;
  if ((s.relationships[id] ?? 0) >= 55) return true; // love outlasts verdicts, sometimes
  return false;
}

// ================= The full book of crime (B) =================

export interface CrimeDef {
  id: string;
  name: string;
  category: string; // the real-life book it belongs to
  law: string; // the Vesskar law it answers to
  detail: string;
  gold: number; // what a clean job pays (before witnesses)
  heat: number;
  karma: number;
  severity: 1 | 2 | 3 | 4 | 5; // drives bail grade and sentence weight
  cooldownDays: number;
  needs?: (s: GameState) => string | null; // null = available; string = why not
}

/** Every real-life crime category, fitted to the harbor's trades —
 *  the justice system (laws, heat, trials, bail, the Salt Cells) has
 *  a full book to work with, and the Warden's free will has a full
 *  book to choose from. Doing them is a choice. So is everything
 *  that follows. */
export const CRIME_BOOK: CrimeDef[] = [
  { id: "cr_petty_theft", name: "Petty theft", category: "Theft", law: "The Second Law (property)", detail: "Lift purses and stall-goods in the market press. Small coin, small sin, long memory.", gold: 9, heat: 6, karma: -4, severity: 1, cooldownDays: 1 },
  { id: "cr_burglary", name: "Burglary", category: "Burglary", law: "The Second Law (property)", detail: "Enter a locked house on Counting-House Row by night and leave with its silver.", gold: 26, heat: 12, karma: -8, severity: 2, cooldownDays: 2 },
  { id: "cr_robbery", name: "Armed robbery", category: "Robbery", law: "The First Law (persons) & Second", detail: "Take a toll-keeper's strongbox at knifepoint on the Veil Steps. They will describe you forever.", gold: 34, heat: 18, karma: -12, severity: 3, cooldownDays: 3 },
  { id: "cr_smuggling", name: "Smuggling run", category: "Smuggling", law: "The Fourth Law (customs)", detail: "Move unlit cargo past the Lantern Fleet's blind side. The river keeps no manifest.", gold: 30, heat: 10, karma: -6, severity: 2, cooldownDays: 2 },
  { id: "cr_contraband", name: "Run a contraband operation", category: "Trafficking", law: "The Fourth Law (customs)", detail: "Set up a standing operation — poppy resin and unlicensed powder through your own premises. Real money, and a standing invitation for the Watch to raid it.", gold: 55, heat: 16, karma: -14, severity: 4, cooldownDays: 5 },
  { id: "cr_fraud", name: "Ledger fraud", category: "Fraud", law: "The Third Law (coin & paper)", detail: "Cook a Guild factor's day-book so the difference walks home with you.", gold: 28, heat: 8, karma: -8, severity: 2, cooldownDays: 3 },
  { id: "cr_forgery", name: "Forgery", category: "Forgery", law: "The Third Law (coin & paper)", detail: "A passable seal, a borrowed signature, a debt that never existed — paper is the harbor's softest lock.", gold: 24, heat: 9, karma: -7, severity: 2, cooldownDays: 3 },
  { id: "cr_counterfeit", name: "Counterfeiting", category: "Counterfeiting", law: "The Third Law (coin & paper)", detail: "Strike harbor coin a shade light and pass it through the night market's noise.", gold: 32, heat: 13, karma: -9, severity: 3, cooldownDays: 4 },
  { id: "cr_extortion", name: "Extortion", category: "Extortion", law: "The First Law (persons)", detail: "Sell a stall-keeper their own safety, monthly. They pay, and they pray — against you.", gold: 22, heat: 12, karma: -11, severity: 3, cooldownDays: 3 },
  { id: "cr_blackmail_crime", name: "Blackmail", category: "Blackmail", law: "The First Law (persons)", detail: "A discovered secret, a quiet voice, a price for silence. (The Harbor Life panel works the leverage you actually hold.)", gold: 20, heat: 7, karma: -9, severity: 2, cooldownDays: 3 },
  { id: "cr_bribery", name: "Bribe an official", category: "Bribery & corruption", law: "The Fifth Law (the seal)", detail: "Not the standing heat-bribe — this is buying a customs man's blindness for a whole season. Costs coin, buys quiet.", gold: -18, heat: -14, karma: -6, severity: 2, cooldownDays: 4 },
  { id: "cr_arson", name: "Arson", category: "Arson", law: "The First Law (persons) & Second", detail: "A rival's warehouse, a lamp, a dry season. Fire testifies against no one and accuses everyone.", gold: 18, heat: 20, karma: -16, severity: 4, cooldownDays: 5 },
  { id: "cr_vandalism", name: "Vandalism & sabotage", category: "Criminal damage", law: "The Second Law (property)", detail: "Cut a rival crane's ropes and foul a competitor's well. Petty, pointed, and remembered by the crews.", gold: 8, heat: 8, karma: -7, severity: 1, cooldownDays: 2 },
  { id: "cr_assault", name: "Assault", category: "Violence against the person", law: "The First Law (persons)", detail: "Settle a public score with your hands, in front of the Gull's whole porch. Catharsis is not a defense.", gold: 0, heat: 14, karma: -10, severity: 3, cooldownDays: 2 },
  { id: "cr_kidnap", name: "Kidnapping & ransom", category: "Kidnapping", law: "The First Law (persons)", detail: "Take a factor's clerk off the street and sell him back to his house. The harbor does not forgive this one quickly.", gold: 48, heat: 24, karma: -18, severity: 5, cooldownDays: 6 },
  { id: "cr_poison_trade", name: "Poison trading", category: "Poisoning & illicit substances", law: "The Fourth Law (customs)", detail: "Buy Ines's darker shelf wholesale and move it through the Veil. Every vial is a small, deniable death.", gold: 38, heat: 15, karma: -15, severity: 4, cooldownDays: 4 },
  { id: "cr_grave", name: "Grave robbing", category: "Offenses against the dead", law: "The Sixth Law (the bell)", detail: "The Temple's burying ground holds rings, teeth of gold, and one or two famous names. Odessa counts the stones nightly.", gold: 21, heat: 11, karma: -13, severity: 3, cooldownDays: 4 },
  { id: "cr_perjury", name: "Perjury & witness tampering", category: "Perverting the course of justice", law: "The Fifth Law (the seal)", detail: "Buy a witness's memory, or sell your own sworn word. Judges keep a private list for this.", gold: 16, heat: 10, karma: -8, severity: 3, cooldownDays: 4 },
  { id: "cr_jailbreak_aid", name: "Aid an escape", category: "Prison offenses", law: "The Fifth Law (the seal)", detail: "Pass a file, a key, or a boatman's schedule into the Salt Cells. Tammas Grey knows the going rate by heart.", gold: 14, heat: 16, karma: -5, severity: 4, cooldownDays: 5 },
  { id: "cr_tax", name: "Toll & tax evasion", category: "Revenue offenses", law: "The Fourth Law (customs)", detail: "Run the toll bridge with a false manifest for a month of crossings. Bram keeps two sets of memories.", gold: 19, heat: 7, karma: -5, severity: 2, cooldownDays: 3 },
  { id: "cr_animal", name: "Horse & boat theft", category: "Theft of conveyance", law: "The Second Law (property)", detail: "A good horse or a fast boat, rebranded by morning. In a harbor, stealing a boat is stealing a livelihood.", gold: 27, heat: 13, karma: -9, severity: 3, cooldownDays: 4 },
  { id: "cr_forged_will", name: "Forge a will", category: "Forgery & fraud", law: "The Third Law (coin & paper)", detail: "Rewrite a dead man's wishes in a living hand. The reading will be attended. So will the questions.", gold: 30, heat: 12, karma: -12, severity: 4, cooldownDays: 6 },
];

export const crimeById = (id: string) => CRIME_BOOK.find((c) => c.id === id);

/** Commit a crime from the book. Witnesses are the hinge (addition 1):
 *  a witnessed crime feeds the report pipeline — heat now, or a
 *  snitch's sale later. Festivals give cover; an alias takes the
 *  description; the deed itself always pays or costs as written. */
export function commitCrime(
  s: GameState,
  crimeId: string,
  rand: () => number = Math.random,
): R12Result {
  const crime = crimeById(crimeId);
  if (!crime) return done(s, "That page of the book is missing.");
  const last = s.undertakings[crimeId] ?? -99;
  if (s.day - last < crime.cooldownDays)
    return done(s, `Too soon — the harbor's memory of the last ${crime.name.toLowerCase()} is still warm. Give it ${crime.cooldownDays - (s.day - last)} more dawn(s).`);
  if (crime.gold < 0 && s.gold < -crime.gold)
    return done(s, `That takes ${-crime.gold} gold in ready coin. You haven't got it.`);
  let cur = applyEffects(s, {
    gold: crime.gold,
    heat: crime.heat,
    karma: crime.karma,
    worldNote: "",
  }).state;
  cur = { ...cur, undertakings: { ...cur.undertakings, [crimeId]: s.day } };
  if (crime.id === "cr_contraband") {
    cur = applyEffects(cur, { flags: ["illegal_ops"] }).state;
  }
  // Witnesses: base chance by severity, bent by cover and disguise.
  let witnessChance = 0.12 + crime.severity * 0.05;
  if (festivalOn(cur.day)) witnessChance -= 0.1; // crowds are cover
  if (aliasActive(cur)) witnessChance -= 0.08;
  if (cur.r12.worldEvent === "plague") witnessChance -= 0.05; // emptier streets
  let note = `${crime.name}: ${crime.gold > 0 ? `+${crime.gold} gold` : crime.gold < 0 ? `${crime.gold} gold in bribes laid out` : "done"}, heat ${crime.heat >= 0 ? "+" : ""}${crime.heat}, and the book of Vesskar gains a page. It answers to ${crime.law}.`;
  if (rand() < clamp12(witnessChance, 0.02, 0.6)) {
    cur = withR12(cur, { witnessPending: Math.min(10, cur.r12.witnessPending + 1) });
    note += " It was seen — not by the Watch, not yet. By somebody. What they do with it is a dawn question.";
  }
  return done(cur, note);
}

// ================= Base protection & raiding (A) =================

export interface ProtectionTier {
  id: string;
  name: string;
  days: number;
  gold: number;
  cargoCrates: number; // trade goods handed over as well — protection is bought in resources, not coin alone
  blurb: string;
}

/** Warding a base costs coin AND goods, for a stated number of dawns.
 *  Priced against the harbor's economy: the short ward is a working
 *  Warden's reach; the long ward is a real investment — and no tier
 *  pays for itself, because wards don't earn, they only keep. */
export const PROTECTION_TIERS: ProtectionTier[] = [
  { id: "watchword", name: "The Watchword", days: 3, gold: 18, cargoCrates: 0, blurb: "Lamps lit, doors barred, the night-soil men paid to notice. Three dawns of quiet." },
  { id: "ironward", name: "The Iron Ward", days: 7, gold: 38, cargoCrates: 1, blurb: "A hired door-warden, iron on the shutters, and a crate of goods to the crews who keep the lane. Seven dawns." },
  { id: "bellward", name: "The Bell Ward", days: 14, gold: 70, cargoCrates: 2, blurb: "The Temple's bell-ward and the Watch's patrol both walk your lane, and two crates seal the bargain. Fourteen dawns — the harbor's best quiet, honestly priced." },
];

export function protectionDaysLeft(s: GameState): number {
  return Math.max(0, s.r12.protectionUntil - s.day + 1);
}
export function baseProtected(s: GameState): boolean {
  return s.r12.protectionUntil >= s.day;
}

export function buyProtection(s: GameState, tierId: string): R12Result {
  const tier = PROTECTION_TIERS.find((t) => t.id === tierId);
  if (!tier) return done(s, "No such ward is sold in Vesskar.");
  const crates = Object.values(s.cargo).reduce((a, b) => a + b, 0);
  if (s.gold < tier.gold)
    return done(s, `The ${tier.name} costs ${tier.gold} gold. You hold ${s.gold}.`);
  if (crates < tier.cargoCrates)
    return done(s, `The ${tier.name} also takes ${tier.cargoCrates} crate(s) of trade goods — the crews are paid in kind. You hold ${crates}.`);
  let cargo = { ...s.cargo };
  let toTake = tier.cargoCrates;
  for (const k of Object.keys(cargo)) {
    if (toTake <= 0) break;
    const take = Math.min(toTake, cargo[k] ?? 0);
    cargo[k] = (cargo[k] ?? 0) - take;
    if (cargo[k]! <= 0) delete cargo[k];
    toTake -= take;
  }
  // Renewing stacks from today, never double-counts the overlap: a
  // ward bought early buys its full days from the dawn it is lit.
  const until = Math.max(s.r12.protectionUntil, s.day - 1) + tier.days;
  let cur = applyEffects(s, { gold: -tier.gold }).state;
  cur = { ...cur, cargo };
  cur = withR12(cur, { protectionUntil: until, protectionTier: tier.id });
  cur = addJournal(cur, `The ${tier.name}, lit`, `I paid for quiet: ${tier.gold} gold${tier.cargoCrates ? ` and ${tier.cargoCrates} crate(s)` : ""}, and the lane is warded through dawn ${until + 1}. Protection in Vesskar is not a wall. It is a price other people's arithmetic has to beat.`);
  return done(cur, `${tier.name} lit: your base is warded through dawn ${until + 1} (${tier.days} more dawns of quiet). Raiders will mostly break their teeth on it — and the Watch knocks politely, or not at all, while a ward burns.`);
}

/** Who can be raided: any living soul with something worth taking —
 *  their stash, their operation, their strongbox. The villain's chair
 *  and the harbor's strong alike are fair game, at fair odds. */
export interface RaidTarget {
  npc: NpcId;
  name: string;
  place: string;
  defense: number; // what the raider must beat
  loot: number; // gold a clean raid carries away
  heat: number;
  karma: number;
}
export function raidTargets(s: GameState): RaidTarget[] {
  const out: RaidTarget[] = [];
  for (const c of CAST) {
    if (s.dead.includes(c.id)) continue;
    const prow = npcProwess(s, c.id);
    const wealthSeed = (NPC_SKILL[c.id] ?? 40) + (c.id === s.villainId ? 40 : 0);
    out.push({
      npc: c.id,
      name: c.name,
      place: c.id === s.villainId ? "the chair's counting rooms" : `${c.name.split(" ")[0]}'s strongbox and stores`,
      defense: clamp12(20 + prow * 0.55 + npcLevel(s, c.id) * 2, 25, 120),
      loot: clamp12(Math.round(wealthSeed * 0.5), 8, 70),
      heat: 14,
      karma: -10,
    });
  }
  return out;
}

/** Raid a soul's base or operation. Crew strength, combat craft, and
 *  the hour all count; a warded target (their own protection, bought
 *  with the same coin) mostly turns the raid aside and bills the
 *  raider for the lesson. Loot is capped by what exists — a raid is
 *  not a mint. */
export function raidBase(
  s: GameState,
  npcId: NpcId,
  rand: () => number = Math.random,
): R12Result {
  const t = raidTargets(s).find((x) => x.npc === npcId);
  if (!t) return done(s, "There is no such door to break.");
  if (s.flags.includes(`raided_${npcId}_d${s.day}`))
    return done(s, "Once a dawn is all a door can be tried. The lane is awake now.");
  let cur = applyEffects(s, { flags: [`raided_${npcId}_d${s.day}`] }).state;
  const crew = s.allies.length * 8 + s.clan.length * 4;
  const atk = wardenProwess(cur) + crew + rand() * 26;
  const warded = rand() < 0.3; // some doors in Vesskar are warded too
  const def = t.defense + (warded ? 34 : 0) + rand() * 22;
  if (atk > def) {
    const loot = Math.min(t.loot, Math.round(t.loot * (0.7 + rand() * 0.5)));
    cur = applyEffects(cur, {
      gold: loot, heat: t.heat, karma: t.karma,
      npcs: { [npcId]: -16 } as Partial<Record<NpcId, number>>,
      worldNote: `${t.name}'s stores were raided in the night. The harbor is doing arithmetic about who profits.`,
    }).state;
    cur = withR12(cur, {
      raidsDone: cur.r12.raidsDone + 1,
      npcDeeds: { ...cur.r12.npcDeeds, [npcId]: (cur.r12.npcDeeds[npcId] ?? 0) + 1 },
      grudges: cur.r12.grudges.includes(npcId) || (cur.relationships[npcId] ?? 0) <= -55
        ? [...new Set([...cur.r12.grudges, npcId])]
        : cur.r12.grudges,
    });
    cur = pushNews(cur, "A RAID IN THE NIGHT", `${t.name}'s stores were broken open and carried off — ${loot} gold of goods gone by the small hours. No names are sworn to, yet. The lane is pricing locks this morning.`, "plain", npcId);
    return done(cur, `The raid carries: ${loot} gold of goods out of ${t.place}, heat +${t.heat}, and ${t.name} wakes to a emptied room and a long memory. A door broken is a debt written — expect the grudge to keep its own ledger.`);
  }
  const hurt = Math.round(6 + rand() * 10);
  cur = applyEffects(cur, {
    health: -hurt, heat: t.heat + 4,
    npcs: { [npcId]: -8 } as Partial<Record<NpcId, number>>,
  }).state;
  cur = withR12(cur, { raidsDone: cur.r12.raidsDone + 1 });
  return done(cur, warded
    ? `The door was WARDED — bell-iron and a hired keeper, bought and paid for. Your crew breaks against it and comes home with nothing but bruises (−${hurt} Health) and the lane laughing. Protection works. That is the whole lesson, and it cost you to learn it.`
    : `The raid fails at the door: ${t.name}'s people were awake, armed, and better positioned (−${hurt} Health in the scramble out). Word travels faster than you did — heat +${t.heat + 4}.`);
}

/** The Watch raids back. At dawn, a harbor running illegal operations
 *  at high heat — or a Warden the Watch has a full page on — draws the
 *  lanterns. A burning ward turns the knock aside (the Watch respects
 *  a paid ward unless the page is very full); without one, stashes are
 *  seized, operations shut down, and contraband businesses closed. */
export function watchRaidRisk(s: GameState): number {
  let risk = 0;
  if (s.flags.includes("illegal_ops")) risk += 0.16;
  if (s.heat >= 70) risk += 0.14;
  else if (s.heat >= 55) risk += 0.07;
  if (s.r12.deemedEvil) risk += 0.05;
  if (s.factions.watch <= 20) risk += 0.04;
  if (baseProtected(s)) risk *= s.heat >= 90 ? 0.5 : 0.15;
  if (aliasActive(s)) risk *= 0.7;
  return clamp12(risk, 0, 0.45);
}

// ================= The hospital (H) =================

/** The Bell Infirmary: Vesskar's hospital, run by Anselm's order under
 *  one creed written over the door — EVERY LIFE, EVERY TIME. Karma is
 *  not asked at the desk. Villains are stitched with the same thread
 *  as Wardens, and both wake owing the Temple a kindness. Costs scale
 *  with the work; plague days strain the house and raise them; a
 *  Sawbones Warden can work a shift and be paid in coin and standing. */
export const HOSPITAL_NAME = "The Bell Infirmary";

export function hospitalCost(s: GameState, base: number): number {
  const plague = s.r12.worldEvent === "plague" ? 1.5 : 1;
  const temple = 1 - Math.min(0.3, Math.max(0, s.factions.temple - 40) / 200);
  return Math.max(2, Math.round(base * plague * temple));
}

export function hospitalTreat(
  s: GameState,
  kind: "dress" | "surgery" | "deathsdoor" | "shift",
  rand: () => number = Math.random,
): R12Result {
  if (kind === "shift") {
    if (s.playerClass !== "sawbones" && !s.skills.includes("field_medicine") && s.customBuild == null)
      return done(s, "The Infirmary takes volunteers, but a surgeon's shift wants trained hands — Sawbones work, or a build with medicine in it. The desk suggests the Temple's soup line instead.");
    const pay = 12 + Math.floor(rand() * 8);
    let cur = applyEffects(s, {
      gold: pay, fatigue: 10,
      factions: { temple: 3 },
      worldNote: "The Warden worked a surgeon's shift at the Bell Infirmary. The harbor notices who holds the lamp.",
    }).state;
    cur = withR12(cur, { hospitalVisits: cur.r12.hospitalVisits + 1 });
    return done(cur, `A shift at the ${HOSPITAL_NAME}: broken dockhands set, a fever cooled, ${pay} gold and the Temple's thanks. The creed over the door makes no exceptions, and neither, today, did you.`);
  }
  if (kind === "dress") {
    const cost = hospitalCost(s, 8);
    if (s.gold < cost) return done(s, `Dressing and physic costs ${cost} gold at the desk. The sisters will treat the dying free — the merely hurt are asked to pay.`);
    if (s.health >= 96 && s.injuries.length === 0)
      return done(s, "The sister at the desk looks you over and pronounces the harbor's rarest diagnosis: nothing wrong that sleep won't cure. No charge for the opinion.");
    let cur = applyEffects(s, { gold: -cost, health: 22, cureInjury: s.injuries.length > 0 }).state;
    cur = withR12(cur, { hospitalVisits: cur.r12.hospitalVisits + 1 });
    return done(cur, `The ${HOSPITAL_NAME} dresses your wounds${s.injuries.length ? ` and sets the ${INJURIES[s.injuries[0]!.id]?.name.toLowerCase() ?? "injury"} properly` : ""}: +22 Health for ${cost} gold. Nobody asked what kind of person you are. That is the house's whole theology.`);
  }
  if (kind === "surgery") {
    if (s.injuries.length === 0)
      return done(s, "Surgery is for what's broken. Nothing in you is broken today — the surgeons send you away with the house's blessing and a warning about tempting them.");
    const cost = hospitalCost(s, 22);
    if (s.gold < cost) return done(s, `True surgery — bone-setting, stitching deep — costs ${cost} gold. Bones keep their own schedule if you can't pay it.`);
    let cur = applyEffects(s, { gold: -cost, health: 14, cureInjury: true }).state;
    // A second injury can be seen to in the same visit, at the desk's mercy.
    if (cur.injuries.length > 0 && rand() < 0.5) {
      cur = applyEffects(cur, { cureInjury: true }).state;
    }
    cur = withR12(cur, { hospitalVisits: cur.r12.hospitalVisits + 1 });
    return done(cur, `Under the lamp at the ${HOSPITAL_NAME}: the break is set, the deep cut closed, +14 Health and the injury struck from your body's book for ${cost} gold. The surgeon has stitched Watchmen and Ledger men on the same table in the same week. She does not rank her patients.`);
  }
  // deathsdoor — the Warden is at the edge (health low or a mortal wound)
  const cost = hospitalCost(s, 30);
  if (s.health > 30 && !s.flags.includes("mortal_wound"))
    return done(s, "Death's door is a specific address. You are hurt, perhaps — not there. The desk points you at dressing and physic.");
  if (s.gold < cost && s.factions.temple < 55)
    return done(s, `Being pulled back from the edge costs ${cost} gold — or the Temple's deep regard, which pays in kind. You have neither, and the sisters look genuinely sorry saying it.`);
  const saveChance = 0.55 + (s.playerClass === "sawbones" ? 0.1 : 0) + Math.min(0.2, s.factions.temple / 500);
  let cur = s;
  if (rand() < saveChance) {
    cur = applyEffects(cur, {
      gold: s.gold >= cost ? -cost : 0, health: 34,
      worldNote: "The Bell Infirmary pulled the Warden back from the edge. The creed over its door remains undefeated.",
    }).state;
    cur = { ...cur, flags: cur.flags.filter((f) => f !== "mortal_wound") };
    cur = withR12(cur, { hospitalVisits: cur.r12.hospitalVisits + 1, suddenSpared: cur.r12.suddenSpared + 1 });
    cur = pushNews(cur, "PULLED BACK FROM THE EDGE", `The ${HOSPITAL_NAME} worked through the night on the Warden, and the Warden is still here. The house treats everyone — it is the only institution in Vesskar whose promise has never once been priced.`, "for", "warden");
    return done(cur, `They bring you back. It is not gentle and it is not free of cost — ${cost} gold, and hours under the lamp you will not remember — but the creed holds: EVERY LIFE, EVERY TIME, and yours was one. Health steadied at the edge of standing.`);
  }
  cur = applyEffects(cur, { health: 6 }).state;
  cur = withR12(cur, { hospitalVisits: cur.r12.hospitalVisits + 1 });
  return done(cur, "The surgeons work until the lamp gutters — and it is not enough to promise anything. You surface at 6 Health, gray as harbor water, alive by the width of the creed and nothing else. Rest. Do not test the house twice in a season.");
}

// ================= Kill craft (D) =================

export interface KillMethod {
  id: string;
  name: string;
  style: "hitman" | "wick" | "quiet" | "harbor";
  detail: string;
  heat: number; // how loud it is, in the Watch's book
  skillGate: string; // a skill id that makes it cleaner, "" = none
}

/** The harbor's grammar of killing, for the scenes and the freeform
 *  box alike: professional work, close work, quiet work, and the
 *  harbor's own accidents-that-aren't. Whatever the player types is
 *  judged in the same spirit — these are the named roads. */
export const KILL_METHODS: KillMethod[] = [
  { id: "km_contract_clean", name: "The clean contract", style: "hitman", detail: "One shot from a rented garret, a rifle wrapped in oilcloth, gone before the echo. Professional distance, professional silence.", heat: 10, skillGate: "marksman_2" },
  { id: "km_the_visit", name: "The visit", style: "hitman", detail: "A knock, a name spoken correctly, tea accepted, and a cup that was never quite the same as the others. The coroner writes 'heart' and means it as a guess.", heat: 6, skillGate: "" },
  { id: "km_garrote_wire", name: "Wire in the dark", style: "hitman", detail: "In a stairwell, from behind, without a word wasted. The professional's signature is that there isn't one.", heat: 8, skillGate: "brawling_2" },
  { id: "km_close_work", name: "Close work, flowing", style: "wick", detail: "Through their guard and their friends both — every motion spent once, nothing wasted, the room rearranged around the arithmetic. Loud, undeniable, and very fast.", heat: 22, skillGate: "brawling_3" },
  { id: "km_pencil", name: "Whatever is at hand", style: "wick", detail: "The legend the dock rows tell: a Warden who once finished a fight with a quill, a chart-weight, and a door. Improvised is not the same as unplanned.", heat: 18, skillGate: "brawling_2" },
  { id: "km_two_taps", name: "Two, close, certain", style: "wick", detail: "The pistolero's grammar — center, then crown, at arm's length, while moving. Witnesses describe it as weather: sudden, total, over.", heat: 24, skillGate: "marksman_3" },
  { id: "km_poison_cup", name: "The patient cup", style: "quiet", detail: "Ines's darkest shelf, a trusted table, a week of nothing — and then a morning the harbor calls a sickness. Slow is a kind of alibi.", heat: 4, skillGate: "" },
  { id: "km_the_river", name: "The river takes them", style: "harbor", detail: "A night crossing, a loose rail, a ferryman paid to have been elsewhere. Vesskar's oldest murder weapon is the water it floats on.", heat: 7, skillGate: "" },
  { id: "km_the_fall", name: "A fall from the heights", style: "harbor", detail: "The crane walks and the bell tower are tall, and the harbor's cobbles are honest about what lands on them.", heat: 9, skillGate: "" },
  { id: "km_fire_season", name: "Fire season", style: "harbor", detail: "A lamp, a locked door from the wrong side, a dry week. Arson accuses everyone and convicts no one — which is its own testimony.", heat: 16, skillGate: "" },
];

export function assassinPrice(s: GameState, target: NpcId): number {
  // Priced by the target's prowess and level — a nobody is cheap, the
  // chair is a fortune, and everyone between is arithmetic.
  return clamp12(Math.round(30 + npcProwess(s, target) * 1.1 + npcLevel(s, target) * 4), 35, 260);
}

/** Hire a knife. The harbor's market in murder is real — and salted:
 *  some of the "assassins" who take contracts in Vesskar are Watch
 *  plants, building the file that arrests the buyer. A plant is
 *  detectable (the talk is a half-beat wrong) and must be dealt with
 *  before his report deadline, or the report becomes an arrest. */
export function hireAssassin(
  s: GameState,
  target: NpcId,
  rand: () => number = Math.random,
): R12Result {
  if (s.r12.assassin) return done(s, "You already have a knife out in the world. One contract at a time — professionals insist, and so does survival.");
  if (s.dead.includes(target)) return done(s, `${npcName(target)} is beyond contracts now.`);
  const price = assassinPrice(s, target);
  if (s.gold < price) return done(s, `A professional price for ${npcName(target)} is ${price} gold — prowess and level set it, not sentiment. You hold ${s.gold}.`);
  const plantChance = clamp12(0.16 + (s.heat >= 60 ? 0.12 : 0) + (s.factions.watch >= 55 ? -0.06 : 0.05), 0.05, 0.4);
  const plant = rand() < plantChance;
  let cur = applyEffects(s, { gold: -price, karma: -8 }).state;
  cur = withR12(cur, {
    assassin: { target, price, dueDay: s.day + 2, plant },
    plantDeadline: plant ? s.day + 3 : 0,
  });
  return done(cur, plant
    ? `The contract is taken — ${price} gold, a name spoken once, a stranger's nod. But something in the talk sat a half-beat wrong: the questions were a listener's questions, not a killer's. If that was the Watch wearing a knife's clothes, his report is due by dawn ${s.day + 4}. Deal with him before then (Harbor Life panel), or meet him again in a courtroom.`
    : `The contract is taken — ${price} gold, a name spoken once, nothing written. The work resolves within two dawns, one way or the other. The harbor's knives are punctual.`);
}

/** Deal with the plant: silence the undercover officer before his
 *  report reaches the Watch house. A killing, with a policeman's
 *  price on it if it goes loud — but a filed report is worse. */
export function silencePlant(
  s: GameState,
  rand: () => number = Math.random,
): R12Result {
  const a = s.r12.assassin;
  if (!a || !a.plant) return done(s, "There is no plant to silence — your hired knife, if any, is only a knife.");
  let cur = s;
  const clean = contest(wardenProwess(cur) + 12, 62 + wardenLevel(cur) * 2, rand);
  cur = withR12(cur, { assassin: null, plantDeadline: 0 });
  if (clean) {
    cur = applyEffects(cur, { heat: 6, karma: -10 }).state;
    return done(cur, "You find him between the report and the writing of it — a rented room, a half-finished page, a man whose questions finally make sense. It is quick and it is quiet and it is a policeman, whatever else it also is. The page burns. The file dies unwritten. Heat +6 only: the Watch will wonder, and wondering is all they will ever do.");
  }
  cur = applyEffects(cur, { heat: 22, karma: -12, health: -10 }).state;
  return done(cur, "He was waiting for exactly this — the room was watched, the street fills with lanterns, and you buy your way out of the cordon with blood and noise (−10 Health, heat +22). The report still dies with his notebook in the river. But the Watch now KNOWS there is something to know.");
}

/** Kill a soul yourself, by a named method. The freeform box takes
 *  any method a player can type; these are the harbor's named roads,
 *  each with its own noise and its own arithmetic. */
export function killByMethod(
  s: GameState,
  target: NpcId,
  methodId: string,
  rand: () => number = Math.random,
): R12Result {
  const m = KILL_METHODS.find((k) => k.id === methodId);
  if (!m) return done(s, "No such road is named in the harbor.");
  if (s.dead.includes(target)) return done(s, `${npcName(target)} is already dead. The harbor keeps its dead.`);
  if (target === "pip") return done(s, "No. Some lines the game itself will not walk you across — Pip is a child of the harbor, and the harbor answers for its children. Choose another road; there are many.");
  const clean = m.skillGate && s.skills.includes(m.skillGate) ? 14 : 0;
  const atk = wardenProwess(s) + clean + rand() * 26;
  const def = 26 + npcProwess(s, target) * 0.6 + npcLevel(s, target) * 2 + rand() * 22;
  let cur = s;
  if (atk > def) {
    cur = applyEffects(cur, {
      kill: target, killBy: "warden",
      killCause: `by the Warden's own hand — ${m.name.toLowerCase()}`,
      heat: m.heat, karma: -16,
      worldNote: `${npcName(target)} is dead. The harbor is reading the manner of it like a signature.`,
    }).state;
    cur = withR12(cur, {
      npcDeeds: { ...cur.r12.npcDeeds },
      grudges: cur.r12.grudges,
    });
    cur = pushNews(cur, "DEATH IN VESSKAR", `${npcName(target)} is dead — ${m.name.toLowerCase()}, by every account of the body. The Watch is asking its questions in the order of its suspicions.`, "against", target);
    return done(cur, `${m.name}: it is done. ${npcName(target)} is dead by your hand, heat +${m.heat}, and the manner of it will be talked about — methods are signatures, and signatures get read. Their people will remember. Their children, if any, will be told.`);
  }
  const hurt = Math.round(8 + rand() * 12);
  cur = applyEffects(cur, { health: -hurt, heat: m.heat + 8, npcs: { [target]: -30 } as Partial<Record<NpcId, number>> }).state;
  cur = withR12(cur, {
    grudges: [...new Set([...cur.r12.grudges, target])],
    npcDeeds: { ...cur.r12.npcDeeds, [target]: (cur.r12.npcDeeds[target] ?? 0) + 2 },
  });
  return done(cur, `It goes wrong — ${npcName(target)} is faster, luckier, or better guarded than the road you chose allowed for, and you come out of it bleeding (−${hurt} Health) with the attempt known. They will not forget being hunted. Nobody does. Heat +${m.heat + 8}, and a grudge with your name filed under it.`);
}

// ================= Grudges, favors, and ruin (B) =================

/** Who holds grudges in Vesskar: the proud, the patient, and the
 *  wronged. A grudge-holder's forgiveness is purchasable — by a
 *  favor. Some favors are reasonable. Some are wild. Both are real. */
export const GRUDGE_PRONE: NpcId[] = [
  "isolde", "sella", "harrow", "lace", "mara", "joren", "kasper", "corin", "yara", "tomas", "ana", "verity",
];

const REASONABLE_FAVORS: { text: string; gold: number }[] = [
  { text: "Pay what the grudge is honestly worth in coin, counted out in public, with the words 'I was wrong' said where they can be heard.", gold: 25 },
  { text: "Work a full dawn at their side, at their trade, without complaint or seal — labor as apology.", gold: 0 },
  { text: "Return what was taken, or its worth, and stand the cost of the telling yourself.", gold: 18 },
  { text: "Speak their name well in the Crier and at the market cross, three days running — reputation repaired in public, by your mouth.", gold: 10 },
];
const WILD_FAVORS: { text: string; gold: number }[] = [
  { text: "Kneel at the market cross at noon and beg pardon before the whole quarter — loudly, by name, with the offense confessed in full.", gold: 0 },
  { text: "Hand over your best horse, boat, or blade — the thing you'd reach for — as 'keeping' against your future conduct. Forever.", gold: 60 },
  { text: "Take their enemy's part in a public matter, against your own interest, and be seen doing it.", gold: 0 },
  { text: "Pay double what the grudge is worth, in coin, and thank them for the lesson while you count it.", gold: 55 },
];

/** A grudge ripens into an offer: perform the favor, and the account
 *  is settled — trust re-earned at the harbor's harder rate. Refuse,
 *  and some of them start arranging your ruin instead. */
export function offerFavor(s: GameState, rand: () => number = Math.random): R12State["favor"] {
  const holder = s.r12.grudges.find(
    (id) => alive(s, id) && !s.r12.favor && (s.relationships[id] ?? 0) <= -40,
  );
  if (!holder) return null;
  const wild = GRUDGE_PRONE.includes(holder) && rand() < 0.45;
  const f = wild ? pick12(WILD_FAVORS, rand()) : pick12(REASONABLE_FAVORS, rand());
  return { npc: holder, kind: wild ? "wild" : "reasonable", text: f.text, gold: f.gold, dueDay: s.day + 4 };
}

export function performFavor(s: GameState): R12Result {
  const f = s.r12.favor;
  if (!f) return done(s, "No favor is on the table. Forgiveness, unasked, keeps its own schedule.");
  if (s.gold < f.gold) return done(s, `The favor costs ${f.gold} gold to perform. You hold ${s.gold}. A grudge-holder can smell an almost-apology.`);
  let cur = applyEffects(s, {
    gold: -f.gold,
    npcs: { [f.npc]: f.kind === "wild" ? 34 : 26 } as Partial<Record<NpcId, number>>,
    karma: 4,
    worldNote: `${npcName(f.npc)} accepted the Warden's amends. The harbor watched it happen, which was rather the point.`,
  }).state;
  cur = withR12(cur, {
    favor: null,
    grudges: cur.r12.grudges.filter((g) => g !== f.npc),
    ruinPlots: cur.r12.ruinPlots.filter((p) => p.npc !== f.npc),
  });
  cur = addJournal(cur, "A grudge, settled", `${npcName(f.npc)} named a price for forgiveness and I paid it in full: ${f.text} Trust came back slower than it left — it always does — but it came back. That is the harbor's hardest arithmetic and its most important.`);
  return done(cur, `The favor is performed, in full and in public where it counts. ${npcName(f.npc)}'s account against you is settled — regard mends by the harder rate, the grudge is struck, and any ruin being arranged is called off. Forgiveness in Vesskar is never free. It is, however, real.`);
}

export function refuseFavor(s: GameState, rand: () => number = Math.random): R12Result {
  const f = s.r12.favor;
  if (!f) return done(s, "No favor is on the table to refuse.");
  let cur = withR12(s, { favor: null });
  // Refusal is answered on the grudge-holder's own schedule and by
  // their own lights: the proud arrange ruin; the rest simply close.
  const kinds: R12RuinPlot["kind"][] = ["fakenews", "family", "spouse", "pet"];
  const plots: R12RuinPlot[] = [];
  if (GRUDGE_PRONE.includes(f.npc) && rand() < 0.75) {
    plots.push({ npc: f.npc, kind: pick12(kinds, rand()), dueDay: s.day + 2 + Math.floor(rand() * 3) });
    if (rand() < 0.4) plots.push({ npc: f.npc, kind: pick12(kinds, rand()), dueDay: s.day + 4 + Math.floor(rand() * 3) });
  }
  cur = withR12(cur, { ruinPlots: [...cur.r12.ruinPlots, ...plots].slice(0, 8) });
  cur = applyEffects(cur, { npcs: { [f.npc]: -6 } as Partial<Record<NpcId, number>> }).state;
  return done(cur, plots.length
    ? `You refuse — flatly, and ${npcName(f.npc)} hears the whole harbor in it. The grudge doesn't die; it goes quiet and starts making arrangements. Something is being planned now, on a schedule you can't see, aimed at what you love. Whether it lands depends on their skill against yours — but it is coming.`
    : `You refuse, and ${npcName(f.npc)} simply closes — the door, the account, the subject. No ruin is arranged; some people only know how to end things once. The grudge stays on the book, colder and simpler.`);
}

// ================= Dynamic tasks (I) =================

interface TaskTemplate {
  kind: R12Task["kind"];
  title: (giver: string, target: string) => string;
  story: (giver: string, target: string) => string;
  reward: [number, number]; // gold range
  karma: number;
  targets: string[]; // names the story can aim at
}

const TASK_TEMPLATES: TaskTemplate[] = [
  { kind: "errand", title: (g) => `${g}'s small matter`, story: (g, t) => `${g} needs a parcel carried to ${t} before the next dawn — nothing illegal, nothing heavy, just a thing that must arrive by a trusted hand and be seen to arrive.`, reward: [8, 14], karma: 2, targets: ["the far toll-house", "a cousin on the Veil Steps", "the rope-walk foreman", "a widow in the garrets"] },
  { kind: "debt", title: (g) => `A debt ${g} cannot collect`, story: (g, t) => `${g} is owed by ${t}, who has learned to be elsewhere. Collect it — by words, by presence, by whatever the harbor respects — and keep a collector's share.`, reward: [12, 22], karma: -1, targets: ["a barge-man behind on his berthing", "a stall-keeper with two sets of books", "a gambler at the Gull", "a clerk who borrowed against the seal"] },
  { kind: "theft", title: (g) => `What ${g} wants back`, story: (g, t) => `Something of ${g}'s is in ${t}'s keeping, taken in a way the law calls complicated. Take it back in a way the law calls theft. The difference is a story told at a trial.`, reward: [16, 28], karma: -6, targets: ["a rival factor", "an ex-partner's strongroom", "a customs shed", "a pawnbroker's back room"] },
  { kind: "guard", title: () => "A door that needs standing in", story: (g, t) => `${g} expects trouble at ${t} tonight and wants a Warden-shaped fact standing in the doorway. Nothing may happen. That is the best outcome, and it still pays.`, reward: [14, 24], karma: 3, targets: ["a grain store", "a wedding feast", "a debt-reading", "a sickroom door"] },
  { kind: "message", title: () => "Words that can't be written", story: (g, t) => `${g} has words for ${t} that cannot be trusted to paper — a warning, a confession, or a threat, depending on how they're heard. Carry them exactly.`, reward: [10, 18], karma: 1, targets: ["a lover across the river", "an enemy's household", "a judge's clerk", "a mother in the garrets"] },
  { kind: "hunt", title: (g) => `${g}'s bounty`, story: (g, t) => `${g} posts a name: ${t}, wanted for a harbor offense and hiding in the wards. Bring them in breathing, or bring proof. The board pays either way; the harbor judges the difference.`, reward: [24, 40], karma: 0, targets: ["a deserter from the Lantern Fleet", "a coin-clipper on the run", "a bail-skipper with friends", "a smuggler who drowned a customs man"] },
  { kind: "assassination", title: (g) => `The name ${g} whispers`, story: (g, t) => `${g} says it once, quietly, the way such names are said: ${t} — a high name in a rival house — would change several ledgers by dying. This is the harbor's darkest errand. It pays like it, it costs like it, and it is remembered forever, by everyone, including you.`, reward: [70, 130], karma: -18, targets: ["a Pale Ledger under-factor", "a Guild succession candidate", "a Watch informant-captain", "a rival house's heir"] },
];

/** The harbor brings its work to the Warden's door: a soul with a
 *  need, a story, and a reward. Petty to regicidal, scaled by who's
 *  asking and what the Warden has become — the deemed-evil are
 *  offered darker work; the trusted are offered kinder. */
export function rollTaskOffer(
  s: GameState,
  rand: () => number = Math.random,
): R12Task | null {
  if (s.r12.tasks.length >= 4) return null;
  const givers = CAST.filter(
    (c) => alive(s, c.id) && !s.r12.tasks.some((t) => t.giver === c.id),
  );
  if (givers.length === 0) return null;
  const giver = pick12(givers, rand());
  // The darkest errands go to dark Wardens or desperate givers.
  const pool = TASK_TEMPLATES.filter((t) =>
    t.kind === "assassination"
      ? s.karma <= -25 || s.r12.deemedEvil || (NPC_SKILL[giver.id] ?? 0) >= 70
      : t.kind === "theft"
        ? s.karma <= 20
        : true,
  );
  const tpl = pick12(pool, rand());
  const target = pick12(tpl.targets, rand());
  const gold = tpl.reward[0] + Math.floor(rand() * (tpl.reward[1] - tpl.reward[0] + 1));
  return {
    id: `task_${s.day}_${Math.floor(rand() * 1e6)}`,
    giver: giver.id,
    title: tpl.title(giver.name.split(" ")[0]!, target),
    story: tpl.story(giver.name, target),
    kind: tpl.kind,
    targetName: target,
    rewardGold: gold,
    rewardText: `${gold} gold and ${giver.name.split(" ")[0]}'s remembered gratitude`,
    dueDay: s.day + 3,
    stage: "offered",
  };
}

export function acceptTask(s: GameState, taskId: string): R12Result {
  const t = s.r12.tasks.find((x) => x.id === taskId);
  if (!t) return done(s, "That task is no longer on the table.");
  const cur = withR12(s, {
    tasks: s.r12.tasks.map((x) => (x.id === taskId ? { ...x, stage: "active" as const } : x)),
  });
  return done(cur, `Taken on: "${t.title}". ${npcName(t.giver)} watches you go the way people watch weather they've paid for. The harbor will judge how it's done — not just whether.`);
}

/** Settle an accepted task — honestly attempted, with the Warden's
 *  craft against the harbor's difficulty. Betrayal is a settlement
 *  too: sell the errand to its target, and be paid in a darker coin. */
export function settleTask(
  s: GameState,
  taskId: string,
  mode: "honest" | "betray",
  rand: () => number = Math.random,
): R12Result {
  const t = s.r12.tasks.find((x) => x.id === taskId && x.stage === "active");
  if (!t) return done(s, "No such errand is in hand.");
  let cur = withR12(s, {
    tasks: s.r12.tasks.filter((x) => x.id !== taskId),
    taskDay: s.day,
  });
  if (mode === "betray") {
    const pay = Math.round(t.rewardGold * 0.8);
    cur = applyEffects(cur, {
      gold: pay, karma: -10,
      npcs: { [t.giver]: -24 } as Partial<Record<NpcId, number>>,
      worldNote: `An errand of ${npcName(t.giver)}'s was sold to its target. Such news travels in both directions.`,
    }).state;
    cur = withR12(cur, {
      grudges: [...new Set([...cur.r12.grudges, t.giver])],
      npcDeeds: { ...cur.r12.npcDeeds, [t.giver]: (cur.r12.npcDeeds[t.giver] ?? 0) + 1 },
    });
    return done(cur, `Sold. ${t.targetName} pays ${pay} gold for the warning, and ${npcName(t.giver)} learns — in the harbor's own time — exactly who sold it. A grudge is written. The harbor keeps both copies of this story.`);
  }
  const tpl = TASK_TEMPLATES.find((x) => x.kind === t.kind);
  const difficulty = t.kind === "assassination" ? 105 : t.kind === "hunt" ? 78 : 52;
  const ok = contest(wardenProwess(cur) + (t.kind === "assassination" ? 10 : 0), difficulty, rand);
  if (ok) {
    cur = applyEffects(cur, {
      gold: t.rewardGold, karma: tpl?.karma ?? 0,
      npcs: { [t.giver]: 12 } as Partial<Record<NpcId, number>>,
      heat: t.kind === "assassination" ? 16 : t.kind === "theft" ? 8 : 0,
      worldNote: `${npcName(t.giver)}'s matter was settled by the Warden, and settled well.`,
    }).state;
    if (t.kind === "assassination") {
      cur = pushNews(cur, "A HIGH NAME FALLS", `${t.targetName} is dead, and three houses are recalculating by candlelight. No hand is sworn to. The harbor has its suspicions in the usual order.`, "plain", "harbor");
    }
    return done(cur, `Done, and done well: "${t.title}" — ${t.rewardText}. ${npcName(t.giver)} pays in full and remembers in full. The harbor's work, done by the harbor's Warden, is how reputations are actually built.`);
  }
  cur = applyEffects(cur, {
    karma: Math.min(0, (tpl?.karma ?? 0) / 2),
    npcs: { [t.giver]: -8 } as Partial<Record<NpcId, number>>,
    health: t.kind === "hunt" || t.kind === "assassination" ? -8 : 0,
  }).state;
  return done(cur, `It doesn't come off: "${t.title}" slips through your hands — the hour wrong, the door watched, the name already moved. ${npcName(t.giver)} takes the news the way the harbor takes weather: without surprise, and with a mark in the book. No reward. The attempt, however, is remembered.`);
}

export function refuseTask(s: GameState, taskId: string): R12Result {
  const t = s.r12.tasks.find((x) => x.id === taskId);
  if (!t) return done(s, "That task is no longer on the table.");
  let cur = withR12(s, { tasks: s.r12.tasks.filter((x) => x.id !== taskId), taskDay: s.day });
  cur = applyEffects(cur, { npcs: { [t.giver]: -3 } as Partial<Record<NpcId, number>> }).state;
  return done(cur, `Refused, plainly. ${npcName(t.giver)} nods the nod of a person who will ask someone else — and remember who they asked first. Refusals are cheap in Vesskar. They're just never free.`);
}

// ================= Sudden death (G) =================

/** Death by life itself — the user's list, fitted to the harbor:
 *  poison, sickness, drowning, fire, falls, and the crashes of a
 *  working port (carts, ferries, the ropeway). Tuned RARE and FAIR:
 *  a healthy young Warden in a quiet life is nearly untouchable;
 *  age, sickness, wounds, and a hunted life load the dice honestly.
 *  The hospital and plain luck pull most of the few who are called. */
export const SUDDEN_CAUSES = [
  { id: "poison", text: "poison in a trusted cup — meant for them or mistaken for another's, the harbor will argue it for years", who: "any" },
  { id: "sickness", text: "a sickness that took them in three days, the way harbor fevers do when they mean it", who: "any" },
  { id: "drowning", text: "the river, at night, on a crossing a thousand people make safely — the thousand-and-first was theirs", who: "any" },
  { id: "fire", text: "a fire in the night — lamp, curtain, and a stair that filled with smoke before it filled with warning", who: "any" },
  { id: "fall", text: "a fall from the crane walks / the bell stair / the ropeway — the heights of Vesskar collect their toll without malice", who: "any" },
  { id: "cart_crash", text: "a runaway cart at the toll bridge, a horse gone mad with a wasp — the street's sudden, stupid violence", who: "any" },
  { id: "ferry_wreck", text: "a ferry wreck on the night crossing — fog, a barge where no barge should be, and water over the rails", who: "any" },
  { id: "disease", text: "the long disease, the one the apothecaries name quietly and the Temple answers with soup and honesty", who: "any" },
] as const;

/** The per-dawn chance that life itself calls the Warden's name.
 *  Deliberately tiny at baseline — over a 60-dawn run, a careful
 *  Warden's cumulative risk stays in single digits — and it grows
 *  only with real exposure: age, sickness, wounds, a hunted heat. */
export function wardenSuddenRisk(s: GameState): number {
  let risk = 0.0012;
  if (s.wardenAge >= 60) risk += 0.002;
  if (s.wardenAge >= 80) risk += 0.004;
  if (s.health <= 30) risk += 0.003;
  if (s.health <= 15) risk += 0.004;
  if (s.injuries.length >= 2) risk += 0.002;
  if (s.heat >= 80) risk += 0.002; // a hunted life is a dangerous one
  if (s.r12.worldEvent === "plague") risk += 0.004;
  if (s.fatigue >= 85) risk += 0.001;
  return Math.min(risk, 0.025);
}

/** The cast's per-dawn sudden risk — a touch higher than the Warden's
 *  (the story needs its weather), still low, and bent by age and
 *  sickness through the round-eight reaper's arithmetic instead. */
export function castSuddenRisk(s: GameState, id: NpcId): number {
  let risk = 0.0016;
  const age = s.castAges[id] ?? 35;
  if (age >= 60) risk += 0.002;
  if ((s.castSick[id] ?? 0) > 0) risk += 0.004;
  if (s.r12.worldEvent === "plague") risk += 0.005;
  return Math.min(risk, 0.03);
}

// ================= Festivals & feast days (addition 7) =================

export interface FestivalDef { id: string; name: string; text: string; }
/** The harbor's calendar: a feast every seven dawns, alternating the
 *  Temple's bell-day with the Lantern Fleet's night. Crowds are cover,
 *  prices soften, and the whole city is briefly, dangerously happy. */
export function festivalOn(day: number): FestivalDef | null {
  if (day <= 1) return null;
  if (day % 14 === 7) return { id: "bell_feast", name: "The Bell Feast", text: "The Temple feeds the wards from long tables and forgives small debts at the altar. Even the Ledger's clerks eat with their hats off." };
  if (day % 14 === 0) return { id: "lantern_night", name: "Lantern Night", text: "Every boat on the water carries a light, and the river looks like the sky fell in it. Smugglers weep with joy: nobody can count hulls tonight." };
  return null;
}

// ================= Disguises & false names (addition 2) =================

export function aliasActive(s: GameState): boolean {
  return s.r12.aliasName !== "" && s.r12.aliasUntil >= s.day;
}

export function adoptAlias(s: GameState, name: string): R12Result {
  const clean = name.trim().slice(0, 40);
  if (clean.length < 2) return done(s, "An alias needs a name worth answering to — two letters at least, and a story would help.");
  if (s.gold < 12) return done(s, "A workable alias costs 12 gold: papers from Fen, a coat that isn't yours, a landlord who doesn't ask. You haven't got it.");
  let cur = applyEffects(s, { gold: -12 }).state;
  cur = withR12(cur, { aliasName: clean, aliasUntil: s.day + 5, aliasBlown: false });
  return done(cur, `For five dawns you are ${clean} — papers, coat, and a walk you've practiced. Heat lands softer on a false name, witnesses describe a stranger, and the Watch's page fills with somebody who doesn't exist. Until somebody who knows your face stands close enough to use your real one.`);
}

export function dropAlias(s: GameState): R12Result {
  const cur = withR12(s, { aliasName: "", aliasUntil: 0 });
  return done(cur, "The alias is folded away with the coat. You are yourself again, for whatever that's worth at the Watch house.");
}

// ================= Wills & inheritance (addition 3) =================

export function writeWill(s: GameState, heir: string): R12Result {
  if (!heir) return done(s, "A will needs a name in it. Choose who the harbor gives your house, your gold, and your grudges to.");
  let cur = withR12(s, { willHeir: heir });
  cur = addJournal(cur, "My will, written", `I have set it down while my hand is steady: when the harbor is done with me, what I hold goes to ${heir === "temple" ? "the Bell Temple" : heir === "crew" ? "my crew, to divide as they see fit" : heir.startsWith("child:") ? "my child" : npcName(heir)}. The harbor respects a written wish the way it respects a loaded crossbow — carefully, and from the front.`);
  return done(cur, "The will is written, witnessed by the desk, and filed where wills are filed. If you die, it will be read aloud — and if anyone disputes it, a judge will decide whose paper is true. Forged wills are in the crime book for a reason.");
}

// ================= Funerals (addition 4) =================

export function holdFuneral(
  s: GameState,
  npc: NpcId,
  mode: "attend" | "speak" | "scene",
): R12Result {
  if (!s.r12.funerals.includes(npc)) return done(s, "No funeral waits for that name. The harbor buries its dead promptly, with or without you.");
  let cur = withR12(s, { funerals: s.r12.funerals.filter((f) => f !== npc) });
  const kin = CAST.filter((c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) > -20).slice(0, 3);
  if (mode === "attend") {
    cur = applyEffects(cur, { karma: 2 }).state;
    return done(cur, `You stand at the back of ${npcName(npc)}'s funeral in your good coat and say nothing, which is its own sentence. The family sees you standing there. Families always see who stands there.`);
  }
  if (mode === "speak") {
    const gains: Partial<Record<NpcId, number>> = {};
    for (const k of kin) gains[k.id] = 6;
    cur = applyEffects(cur, { npcs: gains, karma: 3 }).state;
    return done(cur, `You speak for ${npcName(npc)} — truly, not kindly-by-half — and the family hears a Warden who knew the weight of the person in the box. It moves the room the way true things do. The harbor buries its dead; it raises its stories.`);
  }
  cur = applyEffects(cur, {
    karma: -8, heat: 6,
    npcs: Object.fromEntries(kin.map((k) => [k.id, -14])) as Partial<Record<NpcId, number>>,
    worldNote: `The Warden made a scene at ${npcName(npc)}'s funeral. Some things the harbor does not file under 'politics'. It files them under 'never'.`,
  }).state;
  return done(cur, `You make a scene at ${npcName(npc)}'s funeral — a score settled over a coffin, in front of everyone who loved them. It works, whatever 'it' was. It also costs the way desecration costs: the family's regard falls off a cliff, and the story will outlive the grudge that caused it.`);
}

// ================= Blackmail (addition 5) =================

/** Secrets the Warden can be squeezed with — drawn from the true
 *  record: a strayed partner, an illegal operation, a filed report. */
export function wardenSecrets(s: GameState): string[] {
  const out: string[] = [];
  if (s.partnerStrayed) out.push("the trouble at home");
  if (s.flags.includes("illegal_ops")) out.push("the contraband operation");
  if (s.r12.assassin) out.push("the hired knife");
  if (s.record.length >= 2) out.push("the length of the record");
  if (s.r12.sharkOwed > 0) out.push("the loanshark debt");
  return out;
}

export function payBlackmail(s: GameState): R12Result {
  const b = s.r12.blackmail;
  if (!b) return done(s, "Nobody is squeezing you just now. Enjoy the quiet; the harbor rents it by the dawn.");
  if (s.gold < b.demand) return done(s, `${npcName(b.npc)} wants ${b.demand} gold for silence. You hold ${s.gold}. Silence, like everything in Vesskar, is sold to people who can pay.`);
  let cur = applyEffects(s, { gold: -b.demand }).state;
  cur = withR12(cur, { blackmail: null });
  return done(cur, `Paid: ${b.demand} gold, in a place without witnesses, to ${npcName(b.npc)} — who smiles the smile of a person whose silence has a renewal date. Blackmail is never bought, only leased. But the lease is real, and the secret keeps another season.`);
}

export function refuseBlackmail(s: GameState, rand: () => number = Math.random): R12Result {
  const b = s.r12.blackmail;
  if (!b) return done(s, "Nobody is squeezing you just now.");
  let cur = withR12(s, { blackmail: null });
  if (contest(wardenProwess(cur), npcProwess(cur, b.npc), rand)) {
    cur = applyEffects(cur, { npcs: { [b.npc]: -12 } as Partial<Record<NpcId, number>> }).state;
    cur = withR12(cur, { grudges: [...new Set([...cur.r12.grudges, b.npc])] });
    return done(cur, `You call it — quietly, with your own leverage laid alongside theirs like a second knife on the table. ${npcName(b.npc)} folds. The secret keeps, the grudge is written, and the harbor learns that squeezing this Warden is a poor trade.`);
  }
  cur = applyEffects(cur, { reputation: -7, heat: 8 }).state;
  cur = pushNews(cur, "A WARDEN'S PRIVATE MATTER", `The Crier prints, with sorrowful restraint and total recall, a private matter concerning the Warden — the kind of item that is never quite denied because it was never quite stated. The harbor reads it twice.`, "against", "warden");
  return done(cur, `They print it. Not the whole of it — the Crier is too careful for libel and too hungry for truth — but enough: reputation −7, heat +8, and a secret converted into weather. ${npcName(b.npc)} watches from a safe distance, satisfied.`);
}

/** Squeeze a soul yourself, when you hold a real secret over them:
 *  a grudge-holder's plots, a strayed heart you can prove, a crime
 *  you witnessed. Leverage is a currency; spending it is a choice. */
export function blackmailNpc(s: GameState, npc: NpcId, rand: () => number = Math.random): R12Result {
  const leverage =
    s.r12.ruinPlots.some((p) => p.npc === npc) ||
    (s.relationships[npc] ?? 0) <= -30 ||
    s.r12.grudges.includes(npc);
  if (!leverage) return done(s, `You hold nothing over ${npcName(npc)} that they'd pay to bury. Blackmail without a secret is just asking, rudely.`);
  const demand = clamp12(Math.round(14 + npcLevel(s, npc) * 3 + rand() * 12), 15, 80);
  let cur = s;
  if (contest(wardenProwess(cur) + 8, npcProwess(cur, npc), rand)) {
    cur = applyEffects(cur, { gold: demand, karma: -7, npcs: { [npc]: -10 } as Partial<Record<NpcId, number>> }).state;
    return done(cur, `${npcName(npc)} pays ${demand} gold for your silence, counting it the way people count a ransom — which is what it is. The secret keeps. The regard doesn't: nobody loves the hand on their throat, however quiet it is.`);
  }
  cur = applyEffects(cur, { heat: 10, reputation: -5, npcs: { [npc]: -16 } as Partial<Record<NpcId, number>> }).state;
  cur = withR12(cur, { grudges: [...new Set([...cur.r12.grudges, npc])] });
  return done(cur, `${npcName(npc)} refuses — loudly, in company, naming the attempt for exactly what it was. The squeeze becomes the story: heat +10, reputation −5, and a grudge with your name spelled correctly. Leverage, mishandled, is just evidence.`);
}

// ================= Loansharks (addition 6) =================

export function borrowShark(s: GameState, amount: 40 | 80): R12Result {
  if (s.r12.sharkOwed > 0) return done(s, "The sharks lend once. The second loan is called 'collection', and it isn't money.");
  let cur = applyEffects(s, { gold: amount }).state;
  // Loan principal is not earnings: uncount it, shift the anchor.
  cur = {
    ...cur,
    stats: {
      ...cur.stats,
      goldEarned: Math.max(0, cur.stats.goldEarned - amount),
      ...(cur.stats.goldBaseline !== undefined
        ? { goldBaseline: cur.stats.goldBaseline + amount }
        : {}),
    },
  };
  cur = withR12(cur, { sharkOwed: Math.round(amount * 1.5), sharkPrincipal: amount, sharkDue: s.day + 4, sharkStage: 0 });
  return done(cur, `${amount} gold, counted fast, no paper, from a man whose smile has a rate attached: ${Math.round(amount * 1.5)} owed in four dawns. The bank charges interest. The sharks charge interest and keep a list of your doors.`);
}

export function repayShark(s: GameState): R12Result {
  const owed = s.r12.sharkOwed;
  if (owed <= 0) return done(s, "You owe the sharks nothing. Keep it that way; it's the cheapest money in Vesskar.");
  if (s.gold < owed) return done(s, `The sharks want ${owed} gold — all of it, their arithmetic doesn't do 'part'. You hold ${s.gold}.`);
  let cur = applyEffects(s, { gold: -owed }).state;
  const principal = Math.min(owed, Math.max(0, s.r12.sharkPrincipal ?? owed));
  cur = {
    ...cur,
    stats: {
      ...cur.stats,
      // applyEffects counted the whole payment as spent. Principal
      // is own-money movement; the premium stays spent, exactly.
      goldSpent: Math.max(0, cur.stats.goldSpent - principal),
      ...(cur.stats.goldBaseline !== undefined
        ? { goldBaseline: cur.stats.goldBaseline - principal }
        : {}),
    },
  };
  cur = withR12(cur, { sharkOwed: 0, sharkPrincipal: 0, sharkDue: 0, sharkStage: 0 });
  return done(cur, `Paid in full: ${owed} gold, and the man folds his list away with something almost like respect. Almost. The harbor notes that you settle — with banks and with sharks alike, that's a reputation too.`);
}

// ================= Fighting pits (addition 13) =================

export function pitFight(s: GameState, rand: () => number = Math.random): R12Result {
  if (s.flags.includes(`pit_d${s.day}`)) return done(s, "You've bled in the pits today. The crowd wants new meat tomorrow.");
  let cur = applyEffects(s, { flags: [`pit_d${s.day}`] }).state;
  const pit = 48 + rand() * 30;
  if (contest(wardenProwess(cur) + 6, pit, rand)) {
    const purse = 16 + Math.floor(rand() * 16);
    cur = applyEffects(cur, { gold: purse, fatigue: 12, reputation: 2 }).state;
    return done(cur, `The pit under the Gull's floor: chalk, sweat, a circle of men betting on anatomy. You win — ${purse} gold of purse and side-money, and the particular respect of people who only respect one thing. The pits are a crime the Watch tolerates precisely as much as it is paid to.`);
  }
  const hurt = Math.round(8 + rand() * 10);
  cur = applyEffects(cur, { health: -hurt, fatigue: 16 }).state;
  return done(cur, `The pit teaches its lesson at −${hurt} Health: the other fighter was hungrier, or the chalk was slick, or the crowd's favorite always gets the close calls. You climb out with empty hands and a fuller education.`);
}

export function pitBet(s: GameState, stake: number, rand: () => number = Math.random): R12Result {
  const bet = clamp12(Math.floor(stake), 5, 60);
  if (s.gold < bet) return done(s, `A pit bet starts at 5 gold and your purse holds ${s.gold}.`);
  let cur = applyEffects(s, { gold: -bet }).state;
  if (rand() < 0.46) {
    const win = Math.round(bet * 1.9);
    cur = applyEffects(cur, { gold: win }).state;
    return done(cur, `Your fighter — the scarred one nobody liked — comes through in the third exchange. ${win} gold back on ${bet}. The pit pays its winners in public, which is how it recruits its losers.`);
  }
  return done(cur, `Your fighter folds in the second exchange, and ${bet} gold walks away with the crowd's other half. The pit's arithmetic is honest, which is more than the pit is.`);
}

// ================= Bounty hunters (addition 12) =================

export const HUNTER_NAMES = ["Sister Mercy Vane", "Old Cobble", "The Accountant", "Widow Prace"];
export const HUNTER_LINES = [
  "takes contracts the Watch can't write and finishes them in the Watch's handwriting",
  "has collected on eleven warrants and wears none of the stories",
  "prices a head the way Fen prices cargo: by weight, distance, and likelihood of screaming",
  "retired from the Ledger's service with a pension and a longer list",
];

export function faceHunter(
  s: GameState,
  mode: "fight" | "flee" | "bribe",
  rand: () => number = Math.random,
): R12Result {
  if (s.r12.hunterLevel <= 0) return done(s, "No hunter is on your trail. At your current heat, the harbor's professionals consider you a rumor, not a contract.");
  const hunterSkill = 52 + s.r12.hunterLevel * 14;
  let cur = s;
  if (mode === "bribe") {
    const price = 30 + s.r12.hunterLevel * 25;
    if (s.gold < price) return done(s, `${s.r12.hunterName} names ${price} gold to lose your trail for good. You hold ${s.gold}. Hunters are the one profession in Vesskar that never discounts.`);
    cur = applyEffects(cur, { gold: -price, heat: -10 }).state;
    cur = withR12(cur, { hunterLevel: 0, hunterName: "" });
    return done(cur, `${price} gold changes hands in a place neither of you will describe. ${s.r12.hunterName} pockets it with professional grace — a bought hunter is a kept promise, in that trade. The trail goes cold. Your heat, however, is the harbor's business, and it will warm again.`);
  }
  if (mode === "flee") {
    if (contest(wardenProwess(cur) + 6, hunterSkill, rand)) {
      cur = withR12(cur, { hunterLevel: 0, hunterName: "" });
      cur = applyEffects(cur, { fatigue: 14 }).state;
      return done(cur, `Two nights of false trails, a borrowed boat, and a coat burned in a stranger's hearth: ${s.r12.hunterName} loses the scent and writes the contract off as weather. You are very tired and entirely uncaught.`);
    }
    const hurt = Math.round(6 + rand() * 8);
    cur = applyEffects(cur, { health: -hurt, fatigue: 18 }).state;
    return done(cur, `The flight nearly works — nearly being the expensive word. A rooftop, a ropeway, a bad landing (−${hurt} Health), and the trail is only MOSTLY lost. ${s.r12.hunterName} is still out there, recalibrating.`);
  }
  // fight
  if (contest(wardenProwess(cur) + 8, hunterSkill + 6, rand)) {
    cur = withR12(cur, { hunterLevel: 0, hunterName: "" });
    cur = applyEffects(cur, { reputation: 3, karma: -4, heat: 4 }).state;
    cur = pushNews(cur, "A HUNTER, TURNED BACK", `${s.r12.hunterName} came to Vesskar on a contract and left on a boat, upright but persuaded. The harbor's professionals are revising a price tonight.`, "for", "warden");
    return done(cur, `It happens in a place of your choosing, which is most of why it happens your way. ${s.r12.hunterName} is a professional: beaten fairly, they withdraw the contract, wish you joy of your enemies, and leave Vesskar standing. The harbor will hear of it by morning.`);
  }
  const hurt = Math.round(12 + rand() * 12);
  cur = applyEffects(cur, { health: -hurt, heat: 6 }).state;
  return done(cur, `${s.r12.hunterName} is better at this than you are — today. You survive it the unglamorous way, through a window and a fish cart, at −${hurt} Health. The contract stands. Professionals don't take it personally; that's what makes them professionals.`);
}

// ================= The harbor pet (addition 8) =================

export function adoptPet(s: GameState, kind: "dog" | "cat", name: string): R12Result {
  if (s.r12.petKind) return done(s, `${s.r12.petName} already owns your hearth. One animal's loyalty is a whole household in Vesskar.`);
  if (s.gold < 8) return done(s, "Adopting from the dock rows costs 8 gold — the fee, the collar, and the first week's honest food. The animal itself, like everything true in Vesskar, is free and priceless in the wrong order.");
  const petName = name.trim().slice(0, 30) || (kind === "dog" ? "Biscuit" : "Ledger");
  let cur = applyEffects(s, { gold: -8 }).state;
  cur = withR12(cur, { petKind: kind, petName, petLoyalty: 55 });
  cur = addJournal(cur, `${petName}, of the hearth`, `There is a ${kind} at my base now, named ${petName}, who has decided — with the whole of a small animal's certainty — that I am theirs. The harbor will think this is a small thing. The harbor is wrong about most small things.`);
  return done(cur, `${petName} the ${kind} comes home: 8 gold of fee and food, and a loyalty that starts at 'cautiously hopeful'. A base with an animal in it is a home; the harbor can tell the difference, and so can raiders — a dog's alarm has turned more doors than a lock has.`);
}

// ================= Letters (addition 9) =================

export function readLetter(s: GameState, id: string): R12Result {
  const l = s.r12.letters.find((x) => x.id === id);
  if (!l) return done(s, "That letter is not in the drawer.");
  const cur = withR12(s, {
    letters: s.r12.letters.map((x) => (x.id === id ? { ...x, read: true } : x)),
  });
  return done(cur, `From ${l.from} — "${l.subject}": ${l.body}`);
}

// ================= Apprenticeships (addition 14) =================

export function apprenticeChild(s: GameState, childId: string, mentor: NpcId): R12Result {
  const child = s.children.find((c) => c.id === childId);
  if (!child || !child.alive) return done(s, "No such child stands in your house.");
  if (child.ageYears < 8) return done(s, `${child.name || "The child"} is ${Math.floor(child.ageYears)} — apprenticeships begin at eight, when hands can hold tools and oaths can hold children. Until then, care is the whole curriculum.`);
  if (child.ageYears >= 16) return done(s, `${child.name} is grown and choosing for themselves now. That door has closed the way childhood doors do: quietly, and while you were looking at another one.`);
  if (s.dead.includes(mentor)) return done(s, `${npcName(mentor)} cannot take an apprentice from the far side of the bell.`);
  if ((s.relationships[mentor] ?? 0) < 15) return done(s, `${npcName(mentor)} doesn't know your house well enough to take its child. Regard first — apprenticeships are marriages of a kind, and arranged the same careful way.`);
  let cur = withR12(s, { apprentice: { ...s.r12.apprentice, [childId]: mentor } });
  cur = applyEffects(cur, { npcs: { [mentor]: 4 } as Partial<Record<NpcId, number>> }).state;
  return done(cur, `${child.name} is apprenticed to ${npcName(mentor)} — terms spoken at the Temple, a mark in both houses' books. A mentor shapes more than a trade: hands, habits, loyalties, and the adult the child is walking toward. Choose mentors the way you choose heirs. You just did.`);
}

// ================= Scars & marks (addition 11) =================

export const SCARS: { id: string; name: string; line: string }[] = [
  { id: "scar_brow", name: "a split brow, healed crooked", line: "People look at it when you talk, the way they look at weather" },
  { id: "scar_hand", name: "a knife-line across the right hand", line: "Your signature hand carries a second signature now" },
  { id: "scar_jaw", name: "a pale seam along the jaw", line: "Children ask about it. Their parents shush them, too late" },
  { id: "scar_burn", name: "a burn's shine on the forearm", line: "It catches lamplight. Dockhands nod at it like a credential" },
  { id: "scar_limp", name: "a limp that arrives before you do", line: "The Veil Steps announce you now. Stealth is a story you tell about the past" },
];

// ================= Group identity (M) =================

export const GROUP_MARKS: { id: string; glyph: string; name: string }[] = [
  { id: "lantern", glyph: "⚜", name: "The Lantern" },
  { id: "anchor", glyph: "⚓", name: "The Anchor" },
  { id: "scales", glyph: "⚖", name: "The Scales" },
  { id: "moon", glyph: "☾", name: "The Moon" },
  { id: "rook", glyph: "♜", name: "The Rook" },
  { id: "knight", glyph: "♞", name: "The Knight" },
  { id: "cross", glyph: "✚", name: "The Cross" },
  { id: "knot", glyph: "⌘", name: "The Knot" },
  { id: "sun", glyph: "☀", name: "The Sun" },
  { id: "bell", glyph: "♔", name: "The Crowned Bell" },
];
export const markById = (id: string) => GROUP_MARKS.find((m) => m.id === id) ?? GROUP_MARKS[0]!;

export function setGroupIdentity(
  s: GameState,
  patch: { color?: string; color2?: string; mark?: string; motto?: string },
): R12Result {
  const hex = (v: string | undefined, fb: string) =>
    v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb;
  const cur = withR12(s, {
    groupColor: hex(patch.color, s.r12.groupColor),
    groupColor2: hex(patch.color2, s.r12.groupColor2),
    groupMark: patch.mark && GROUP_MARKS.some((m) => m.id === patch.mark) ? patch.mark : s.r12.groupMark,
    groupMotto: patch.motto !== undefined ? patch.motto.slice(0, 80) : s.r12.groupMotto,
  });
  return done(cur, "The colors are struck and the mark is set. From now on the harbor reads your crew by them — on the base door, the roster, the chronicle, and whatever card your story ends on.");
}

export function groupIdentityLine(s: GameState): string {
  if (!s.crewName) return "";
  const mark = markById(s.r12.groupMark);
  return `The Warden's crew, ${s.crewName}, flies ${mark.name} (${mark.glyph}) in its two colors${s.r12.groupMotto ? `, under the words "${s.r12.groupMotto}"` : ""}. Folk read the mark before they read the faces.`;
}

// ================= The Hall of Wardens (addition 15) =================

/** The one line the harbor tells about a finished Warden, composed
 *  from how their story actually ended. Round twenty: the Hall
 *  reads the press book too — a Warden the papers covered heavily
 *  is remembered as a public life, whatever the private one was. */
export function hallWardenLine(endingId: string, karma: number, reputation: number, pressCount = 0): string {
  const press =
    pressCount >= 25
      ? " The press book on them runs to volumes; the harbor argues from clippings now, and the clippings disagree."
      : pressCount >= 10
        ? " The papers kept a book on them, and the book is still in print."
        : "";
  if (endingId === "permadeath") return "Died with their boots on and their book unfinished. The harbor keeps the page open, out of respect and superstition." + press;
  if (karma >= 55) return "The kind one. Children in the wards are still named for them, and the Temple still won't hear a word against them." + press;
  if (karma <= -55) return "The dark one. Their name is used to end arguments and frighten apprentices, and the using is accurate." + press;
  if (reputation >= 70) return "The harbor's own — the Warden against whom all later Wardens are measured and found interestingly wanting." + press;
  if (reputation <= 30) return "The warning. Every new Warden is told their story on the first night, in the tone reserved for weather and debts." + press;
  return "The argued-about one. Five taverns, five versions, all of them true. Vesskar's favorite kind of legend." + press;
}

// ================= Dreams (addition 10) =================

/** Sleep in Vesskar is not neutral. Dreams are symbolic, sometimes
 *  conscience, sometimes genuine prophecy — the harbor's facts
 *  rearranged by a mind that noticed more than the Warden did. A rare
 *  few carry a true fragment about the quiet man. */
export function dreamFor(s: GameState, rand: () => number): string | null {
  const pool: string[] = [
    "You dream the harbor's bell is ringing underwater, and every soul in Vesskar is holding their breath in time with it. You wake with the taste of river in your mouth and the certainty — fading fast — that the bell was counting something.",
    "You dream your predecessor, the old Warden, sits across the desk from you, reading your chronicle upside down. 'You missed a page,' they say, kindly, and turn to one you do not remember living.",
    "You dream the Pale Ledger's great book is open on a table in an empty room, and your name is being written in it — not by a hand. By the book. You wake before you see in which column.",
  ];
  const villain = currentVillain(s);
  if (villain.holder !== "warden")
    pool.push(`You dream the Creditor's chair is empty in a lamplit room, and ${villain.name} is standing — standing, not sitting — reading a letter with an expression you have never seen on them awake: uncertainty. Chairs dream of their occupants' fears. So, apparently, do Wardens.`);
  if (s.r12.grudges.length > 0)
    pool.push(`You dream of a door in your own house that you do not remember building, standing slightly open, with lamplight behind it that is not yours. ${npcName(s.r12.grudges[0]!)}'s grudge is in the house of your sleep, making arrangements. Wake up and make your own.`);
  if (s.r12.hunterLevel > 0)
    pool.push(`You dream of footsteps that keep perfect time with yours, one street over, all night. ${s.r12.hunterName} is in the dream too, patient as tide. Hunters dream in ledgers; the hunted dream in echoes.`);
  if (s.children.some((c) => c.alive))
    pool.push("You dream your child — grown, in clothes you don't recognize, in a harbor that has your changes in it like furniture — turns and says something you can't hear over the bell. The face is half yours. The expression is entirely their own. It always was going to be.");
  if (rand() < 0.14)
    pool.push("You dream a quiet man in a copyist's apron asks you, with great courtesy, whether you would like your strings adjusted. 'Everyone's are showing,' he says, apologetic. 'It's the light in here.' You wake with your hands open, checking your own wrists for thread.");
  return pick12(pool, rand());
}

// ================= The tutorial (K) =================

export interface TutorialSection { id: string; title: string; body: string[]; }
export const TUTORIAL_SECTIONS: TutorialSection[] = [
  { id: "eel", title: "The Gilded Eel: tables, percentages, and the bench", body: [
    "On the Coin & trade shelf, the Gilded Eel holds the gambling hall, the betting book, and the enchanter's bench under one labeled roof with tabs. The tables — dice, the bell wheel, harbor cards — print their true odds and the house edge they keep; the edge is real, and over time the house wins it. The book prices the harbor's own fighters from their real prowess and settles at dawn. A marker from the hall is a loan with a due dawn; a defaulted marker is sold to the loansharks.",
    "Your Weapon, Armor, Speech, Stealth, and Luck are true percentages, shown part by part (base, gear, training, enchantment, stone, earned growth) on the Percentages tab. They are spent in real rolls: Speech settles negotiations and marker talks, Stealth palms chips and walks contraband, Weapon and Armor price your self-bouts and circuit fights, and Luck leans a few points on every table. Leveling up grows each percentage by round((cap − current) × 5%) — a tad, scaled to where it stands — and named mentors drill them for coin between levels.",
    "The bench enchants gear in five schools and three tiers (gold plus a material the Night Market sells), encrusts gems into pieces, strips workings, and cleanses cursed ones at the Temple. Failure and curse chances are printed before you pay. An enchanted piece passed to a grown child or your apprentice becomes a named heirloom, kept in the family book.",
  ] },
  { id: "what", title: "What this game is", body: [
    "Consequences is a story-RPG set in Vesskar, a harbor city that keeps books on everyone. You are its Warden — judge, keeper, and the person the harbor blames. There is no action you cannot attempt. There is also no action the world forgets.",
    "Every choice moves numbers you can see (Reputation, Karma, Power, Wealth, Health, gold) and numbers you feel (each person's regard, fear, and respect for you). People remember what you did, tell each other, hold grudges, forgive at a price, and occasionally arrange your ruin. The story shapes itself around your record — including its ending.",
  ] },
  { id: "how", title: "How to play, minute to minute", body: [
    "Read the scene, then choose one of the offered choices — or use the 'Do or say anything' box under the scene to type literally anything: a line of dialogue, a plan, a crime, a kindness, a question. Short answers work too: if someone just asked you something, typing 'yes', 'ok', 'do it', or 'him' is understood from context, the way a person would understand it.",
    "Each decision advances the clock (dawn → day → dusk → night). At each new dawn the whole harbor settles its accounts: debts, grudges, illnesses, news, and consequences all move. Rest when Fatigue climbs; treat injuries before they set; the game is long and the harbor is patient.",
  ] },
  { id: "panels", title: "Where everything is", body: [
    "Below the scene, panels hold the working systems: your People (every soul, their regard, and at high regard their growing prowess), the Law (laws, judges, your record, bail), Trade, Family, your Businesses, the Deep Game (your road — good, evil, or neutral — and the villain's chair), Honors (achievements that pay real rewards), and Harbor Life (the hospital, raiding and base wards, hired knives, tasks brought to your door, your crew's colors and mark, and a dozen smaller systems).",
    "The Codex (from the title screen) holds the world's lore, every person's staged backstory, your journal, your family tree, the details you've noticed, and the Hall of Wardens — your finished Wardens, remembered. Settings holds display, language, event frequency, hints, and the tips toggle.",
  ] },
  { id: "law", title: "Crime, karma, and the law", body: [
    "The crime book (Harbor Life) lists every real-life crime category, fitted to the harbor. Crimes pay, raise your wanted heat, and move karma. Witnesses report; trials, judges, bail, and the Salt Cells prison are all real. Sustained cruelty gets you DEEMED EVIL: honest folk close their doors and only the dark deal willingly. It is never permanent — good deeds move karma back — but trust re-earns slower than it burns, and some souls demand a favor before they forgive. Refuse the favor and they may arrange your ruin: a strayed spouse, a turned family, fake news in the Crier. Those plots are contests of skill, not certainties.",
    "You can also ward your base against raids for a number of dawns (Harbor Life), raid others yourself, and expect the Watch to raid illegal operations — including yours.",
  ] },
  { id: "people", title: "People, families, and time", body: [
    "The cast levels up alongside you — prowess grows with days and deeds, and some souls grow much harder. Court, marry, and raise children: kids are cared for automatically while young (at a cost), apprenticed in childhood if you arrange it, and become their own people at sixteen — protectors, grudges, homebodies, or strangers. NPCs have families and lineages too, and their children make the same choices.",
    "Death is real and comes by violence, age, sickness — and rarely, suddenly, by life itself: the river, a fire, a fall, a fever. It is tuned rare and fair; the Bell Infirmary hospital saves anyone it can, whatever their karma. If you die with a grown child, the line continues in their hands.",
  ] },
  { id: "money", title: "Money, work, and power", body: [
    "Earn by day-work and bounties (Trade panel), cargo trading, faction contracts, tasks brought to your door, your businesses' dawn takings, the fighting pits — or the crime book, at its prices. Bank savings can't be stolen; loansharks are faster and worse. Climb your crew's ranks for perks, recruit NPCs to your clan, wage war for turf, and customize your crew's name, colors, mark, and motto in Harbor Life.",
    "Skill points arrive as you decide. Spend them in the skill trees — including the combat tracks (Brawling, Marksmanship, Toughness). The cast is leveling too; standing still is a strategy the harbor punishes.",
  ] },
  { id: "endings", title: "Endings, and after", body: [
    "Ten authored endings wait at the story's end, judged from your whole record — plus one the harbor never discusses. And if your record fits none of them, the game composes an ending from your actual life in Vesskar rather than forcing a shape. After any ending you may keep living in the free harbor: family, business, grudges, and time, with the city settling on what you were — legend, or the most vile name it knows.",
    "New games roll a harbor seed: a different opening, mood, and weather every run. The seed is printed on your ledger card — share it to share the same beginning.",
  ] },
  { id: "multi", title: "Shared worlds (multiplayer)", body: [
    "From the title screen, Shared Worlds lets up to eight Wardens live in one persistent Vesskar: shared factions, a shared chronicle with every deed attributed, votes, group events, trade, duels, bail posted for each other, crew chat, wars — and now raids on each other's bases, wards and all. The world advances when everyone has lived their share of the day; absent Wardens rest safely. Your run there is saved on the server and waits for you.",
    "Shared worlds are asynchronous by design: there is no live typing or real-time movement — you act, the world records it with your name on it, and the others find it in the chronicle when they enter, the way the whole harbor works. The good and evil roads are opposing duties there: beating a Warden of the other road pays a bounty, and a neutral Warden is nobody's quarry.",
  ] },
];

// ================= Tips (L) =================

export interface TipDef { id: string; when: (s: GameState) => boolean; text: string; }
export const TIPS: TipDef[] = [
  { id: "freeform", when: (s) => s.decisions >= 2, text: "The 'Do or say anything' box takes anything — a plan, a question, one word. Short replies like 'yes' or 'do it' are understood from what was just asked." },
  { id: "points", when: (s) => s.skillPoints >= 2, text: "You have unspent skill points. The cast levels up as days pass — spend yours (Skills, above) before the harbor's arithmetic outgrows you." },
  { id: "health", when: (s) => s.health <= 40, text: "You're badly hurt. The Bell Infirmary (Harbor Life panel) treats anyone, whatever their karma — dressing, surgery, even pulling you back from death's door." },
  { id: "injury", when: (s) => s.injuries.length > 0, text: "Lingering injuries cut your Power until treated: a surgeon's kit, rest, or the Infirmary's surgery (Harbor Life) will strike them from your body's book." },
  { id: "heat", when: (s) => s.heat >= 50, text: "Your wanted heat is high: expect ambushes, arrests, and raids. Lay low, bribe at the Law panel, wear an alias (Harbor Life), or ward your base." },
  { id: "ally", when: (s) => s.day >= 4 && s.allies.length === 0, text: "No allies sworn yet. On the People page, souls whose regard is high enough can be asked — allies fight, run errands, post bail, and intercept knives." },
  { id: "broke", when: (s) => s.gold < 8 && s.day >= 2, text: "Nearly broke? Day-work and the bounty board are in the Trade panel; tasks arrive at your door in Harbor Life; the pits pay fighters. Avoid the loansharks if you can." },
  { id: "base", when: (s) => s.day >= 3 && !baseProtected(s), text: "Your base is unwarded. Raids — yours and others' — are a harbor fact now; a ward (Harbor Life) buys dawns of quiet for coin and crates." },
  { id: "grudge", when: (s) => s.r12.grudges.length > 0, text: "Someone holds a real grudge against you. If they offer a forgiveness favor, weigh it seriously — refused grudges sometimes arrange ruin instead." },
  { id: "kids", when: (s) => s.children.some((c) => c.alive && c.ageYears >= 8 && c.ageYears < 16), text: "Your child is old enough to apprentice (Harbor Life). A mentor shapes the adult they're walking toward — trade, loyalties, and all." },
  { id: "stuck", when: (s) => s.decisions >= 6 && s.quests && Object.values(s.quests).every((q) => q !== "active"), text: "Feeling stuck? The story advances on choices in the scene above; tasks, work, and the Deep Game panel all move the world between story beats." },
];

/** The tip this moment calls for, if any — first-encounter triggered,
 *  never repeated, and silent entirely when tips are off (the caller
 *  checks the setting). */
export function tipFor(s: GameState): TipDef | null {
  return TIPS.find((t) => !s.r12.tipsSeen.includes(t.id) && t.when(s)) ?? null;
}

// ================= The emergent ending (J) =================

/** How close this record comes to each authored road, 0..1. The
 *  emergent ending exists for the runs that are genuinely nowhere —
 *  a life the ten shapes don't describe. */
export function endingCloseness(s: GameState): { id: string; score: number }[] {
  const grown = s.children.filter((c) => c.alive && c.ageYears >= 16).length;
  const grand = s.children.reduce((n, c) => n + c.childrenCount, 0);
  const biz = s.businesses.reduce((n, b) => n + businessValue(b), 0);
  const frac = (v: number, goal: number) => clamp12(v / goal, 0, 1);
  return [
    { id: "usurper", score: s.flags.includes("villain_seat_claimed") ? 1 : s.villainId === "warden" ? 0.7 : 0.1 },
    { id: "saint", score: (frac(Math.max(0, s.karma), 70) + frac(s.reputation, 60)) / 2 },
    { id: "scourge", score: (frac(Math.max(0, -s.karma), 65) + frac(s.power, 50)) / 2 },
    { id: "dynasty", score: grown >= 1 && (grand >= 1 || grown >= 2) ? 1 : grown * 0.4 + grand * 0.2 },
    { id: "empire", score: (frac(biz, 260) + frac(s.wealth, 55)) / 2 },
    { id: "beloved", score: (frac(s.reputation, 62) + frac(Math.max(0, s.karma), 22)) / 2 },
    { id: "tyrant", score: (frac(Math.max(0, -s.karma), 40) + frac(s.power, 55)) / 2 },
    { id: "reckoning", score: (frac(s.shadow.clues.length, 8) + frac(s.r17.factsKnown.length, 4)) / 2 },
    { id: "exile", score: s.reputation <= 28 ? 1 : s.reputation <= 40 ? 0.6 : 0.15 },
    { id: "divided", score: 0.45 }, // the catch-all is never "close" — it is what's left
  ];
}

export interface EmergentEnding { title: string; paragraphs: string[]; tone: "good" | "bad" | "mixed" }

/** Compose an ending from the record itself — deeds, karma, family,
 *  standing, wealth, enemies — for the run that fits no authored
 *  shape. Only honest material is used: every sentence is true of
 *  THIS Warden's book. */
export function composeEmergentEnding(s: GameState): EmergentEnding {
  const name = s.wardenName || "The Warden";
  const kills = s.deaths.filter((d) => d.by === "warden").length;
  const grown = s.children.filter((c) => c.alive && c.ageYears >= 16);
  const bizValue = s.businesses.reduce((n, b) => n + businessValue(b), 0);
  const friends = CAST.filter((c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) >= 45);
  const enemies = CAST.filter((c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) <= -45);
  const tone: EmergentEnding["tone"] = s.karma >= 25 ? "good" : s.karma <= -25 ? "bad" : "mixed";
  const title =
    grown.length > 0 ? "The House That Stayed" :
    bizValue >= 150 ? "The Name Over the Door" :
    kills >= 3 ? "The Open File" :
    s.karma >= 30 ? "The Quiet Ledger" :
    s.power >= 60 ? "The Hand on the Harbor" :
    s.r12.deemedEvil ? "The Name They Lower Voices For" :
    "The Warden the Harbor Invented";
  const paragraphs: string[] = [];
  paragraphs.push(
    tone === "good"
      ? `No single story claims ${name} — the harbor tried, and the record kept slipping every shape it offered. What remains is simpler and harder to argue with: a Warden who, decision by decision, mostly chose people over paper, and whose ${s.decisions} recorded choices lean, on the whole, toward mercy.`
      : tone === "bad"
        ? `No single story claims ${name} — the harbor tried, and the record kept slipping every shape it offered, usually in the dark. What remains is a Warden whose ${s.decisions} recorded choices lean toward the taking, and a city that has learned to price that lean into every door it closes.`
        : `No single story claims ${name} — the harbor tried, honestly, and the record kept slipping every shape it offered. Saint in one ward, problem in another, creditor, debtor, rescuer, warning: ${s.decisions} choices that refuse to add up to one word, and so the harbor does what it does with everything it cannot file. It keeps talking.`,
  );
  paragraphs.push(
    `The ledger itself is the strangest exhibit: a Warden the harbor rated ${Math.round(s.reputation)} in standing and ${Math.round(s.karma)} in the only coin that spends after death, holding ${s.gold} gold against ${s.deaths.length} names in the death book — a record too crooked for the saint's page, too kind for the scourge's, too rich for the exile's. The clerks, in the end, stopped trying to file it and simply shelved it under the Warden's own name.`,
  );
  if (grown.length > 0)
    paragraphs.push(`The line is the fact that outlasts the argument: ${grown.map((c) => c.name || "a child").join(", ")} — grown in ${name}'s house, carrying the name ${s.familyName ? `of ${s.familyName} ` : ""}into rooms the Warden will never enter. Whatever the harbor decides the Warden was, the children are the edition that stays in print.`);
  else if (s.partnerId)
    paragraphs.push(`There is a household, at least — ${s.partnerName}, and a door that closes on the two of them against the harbor's weather. In a city of ledgers, a shared hearth is the one account nobody audits, and ${name} kept it. Mostly. The rest is between the two of them and the bell.`);
  if (bizValue >= 120)
    paragraphs.push(`And there is the work: concerns worth some ${bizValue} gold in the harbor's estimation, doors with a name over them, staff who eat because the Warden's arithmetic held. Empires in Vesskar are leases and loyalties; this one is young, real, and still warm.`);
  if (kills >= 2)
    paragraphs.push(`The file stays open, though. ${kills} deaths stand in the chronicle with the Warden's hand named beside them, and Vesskar's memory for that particular handwriting is the longest memory it owns. Children in three houses are growing up with a story to settle. Time will collect or it won't; the file does not close itself.`);
  paragraphs.push(
    friends.length >= 2
      ? `What the harbor settles on, finally, is the company: ${friends.slice(0, 3).map((f) => f.name).join(", ")} and others besides would stand up in a room for ${name} — and in Vesskar, where standing up is a currency, that is a fortune no ending can improve on. The bell rings. The harbor argues. The story, in every version, continues.`
      : enemies.length >= 2
        ? `What the harbor settles on, finally, is the list: ${enemies.slice(0, 3).map((e) => e.name).join(", ")} and others besides keep a page with ${name}'s name at the top, and pages in Vesskar have a way of being read aloud at the worst hour. The bell rings. The harbor watches. The story, in every version, continues.`
        : `What the harbor settles on, finally, is that ${name} was here — decided things, bore the weight of them, and left the city measurably different from the one that handed over the seal. The bell rings over all of it, impartially, like weather. The story, in every version, continues.`,
  );
  return { title, paragraphs, tone };
}

/** The emergent ending is offered only when the record is genuinely
 *  off every authored road (best closeness under the threshold). */
export function emergentEndingFor(s: GameState): EmergentEnding | null {
  const best = Math.max(...endingCloseness(s).map((c) => c.score));
  if (best >= 0.55) return null;
  return composeEmergentEnding(s);
}

// ================= The dawn of the wide harbor =================

/** Round twelve settles last at dawn: wards burn down, the Watch
 *  raids, grudges ripen into offers or arrangements, hired knives
 *  resolve, witnesses decide, sharks collect, hunters close, letters
 *  arrive, dreams visit, the world floods or festers — and, rarely
 *  and fairly, life itself calls a name. Every number here is tuned
 *  to be felt over a campaign, not feared every morning. */
export function processDawn12(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  let cur = s;
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  const R = () => cur.r12;

  // ---- Deaths since last dawn: funerals wait, wills are read ----
  if (cur.deaths.length > R().lastDeathCount) {
    const fresh = cur.deaths.slice(Math.max(0, R().lastDeathCount));
    for (const d of fresh) {
      if (!CAST.some((c) => c.id === d.npcId)) continue;
      cur = withR12(cur, { funerals: [...new Set([...R().funerals, d.npcId])].slice(0, 25) });
      // Wills are read at the Temple within days. Sometimes the dead
      // leave the Warden something — coin, or the canceling of a debt
      // the harbor didn't know was held.
      if (rand() < 0.35) {
        const gift = 6 + Math.floor(rand() * 13);
        cur = applyEffects(cur, { gold: gift }).state;
        cur = addJournal(cur, "A will, read", `At ${npcName(d.npcId)}'s will-reading, among the cousins and the claims, my name came up — ${gift} gold left to the Warden 'for services the book doesn't name'. The dead settle their accounts in their own handwriting. I took it the way you take weather: without arguing.`);
        note(`${npcName(d.npcId)}'s will was read at the Temple — and left you ${gift} gold. The dead settle their accounts in their own handwriting.`);
      }
    }
  }

  // ---- The ward burns down ----
  if (R().protectionUntil > 0 && R().protectionUntil < cur.day) {
    note(`The ward on your base guttered out in the night — ${R().protectionTier ? "the " + R().protectionTier : "the protection"} is spent. Your door is a door again. Renew it in Harbor Life if the harbor feels loud.`);
    cur = withR12(cur, { protectionUntil: 0, protectionTier: "" });
  }

  // ---- The community's verdict ----
  if (cur.karma <= -55) {
    cur = withR12(cur, { evilDays: R().evilDays + 1 });
    if (R().evilDays >= 3 && !R().deemedEvil) {
      cur = withR12(cur, { deemedEvil: true });
      cur = pushNews(cur, "THE HARBOR HAS A WORD FOR IT", `It is being said in the wards, in the particular tone that ends discussions: the Warden is EVIL. Not mistaken, not severe — evil. Honest doors are closing. The dark ones, pointedly, are not. Deeds can still un-say it. Deeds are the only thing that can.`, "against", "warden");
      note("The harbor has reached its verdict: you are deemed EVIL. Honest folk will not deal with you willingly now — only villains, the desperate, and your own sworn. Good deeds move karma back, but the word will take longer to unsay than it took to say.");
    }
  } else if (R().deemedEvil && cur.karma >= -10) {
    cur = withR12(cur, { deemedEvil: false, evilDays: 0 });
    cur = pushNews(cur, "A WORD, UNSAID — SLOWLY", `The wards are reconsidering the Warden. Not forgiven — the harbor doesn't do that in a season — but the word 'evil' is being used less, and doors that were barred are merely closed. Trust is re-earned at the harder rate. Everyone quoted agrees on that much.`, "for", "warden");
    note("The verdict lifts: you are no longer deemed evil. Trust is returning at the harbor's harder rate — slower than it left, grudging, and real.");
  } else if (cur.karma > -55 && R().evilDays > 0) {
    cur = withR12(cur, { evilDays: 0 });
  }

  // ---- The Watch raids (A) ----
  const raidRisk = watchRaidRisk(cur);
  if (raidRisk > 0 && rand() < raidRisk) {
    const stashed = Object.values(cur.base.stash).reduce((a, b) => a + b, 0);
    if (cur.flags.includes("illegal_ops")) {
      cur = { ...cur, flags: cur.flags.filter((f) => f !== "illegal_ops") };
      const seized = Math.min(cur.gold, 30 + Math.floor(rand() * 30));
      cur = applyEffects(cur, { gold: -seized, heat: 10 }).state;
      cur = withR12(cur, { raidsSuffered: R().raidsSuffered + 1 });
      cur = pushNews(cur, "THE WATCH RAIDS AN OPERATION", `Lanterns before dawn: the Watch came down on a contraband operation in the wards and shut it — stock seized, doors chained, a Warden's name in the report read aloud twice. The harbor approves in public and recalculates in private.`, "against", "warden");
      note(`THE WATCH RAIDED YOUR OPERATION: the contraband concern is shut, ${seized} gold seized, heat +10. Illegal operations are income with a lantern hanging over them — this is the dawn the lantern arrived.`);
    } else if (stashed > 0 || cur.gold >= 25) {
      const seized = Math.min(cur.gold, 15 + Math.floor(rand() * 20));
      cur = applyEffects(cur, { gold: -seized, heat: 6 }).state;
      cur = withR12(cur, { raidsSuffered: R().raidsSuffered + 1 });
      note(`THE WATCH RAIDED YOUR BASE at first light — warrants, lanterns, every drawer read. They left with ${seized} gold of 'evidence' and heat +6 on your page. A burning ward would have turned the knock aside; an unwatched door invites the law's curiosity.`);
    }
  }

  // ---- Someone raids YOU ----
  if (!baseProtected(cur) && cur.day >= 4 && rand() < 0.09 + (R().deemedEvil ? 0.04 : 0)) {
    const raider = R().grudges.find((g) => alive(cur, g)) ??
      (cur.rivalPower >= 55 ? "rook" : null);
    if (raider && alive(cur, raider as NpcId)) {
      const petSaves = R().petKind === "dog" && rand() < 0.5;
      if (petSaves) {
        note(`${R().petName} earned their keep in the night: barking fit to wake the lane, and whoever was testing your door decided the arithmetic wasn't worth it. A dog is a ward that loves you.`);
        cur = withR12(cur, { petLoyalty: Math.min(100, R().petLoyalty + 4) });
      } else {
        const loss = Math.min(cur.gold, 8 + Math.floor(rand() * 14));
        cur = applyEffects(cur, { gold: -loss }).state;
        cur = withR12(cur, { raidsSuffered: R().raidsSuffered + 1 });
        note(`YOUR BASE WAS RAIDED in the night — ${loss} gold of goods gone, the door forced, the lane suddenly full of people who saw nothing. ${npcName(raider as NpcId)}'s name is the one the arithmetic points to. A ward (Harbor Life) is how doors stop being invitations.`);
      }
    }
  }

  // ---- Grudges ripen: forgiveness has a price (B) ----
  for (const c of CAST) {
    if (!alive(cur, c.id)) continue;
    if ((cur.relationships[c.id] ?? 0) <= -60 && !R().grudges.includes(c.id)) {
      cur = withR12(cur, { grudges: [...R().grudges, c.id].slice(0, 25) });
      note(`${c.name} holds a true grudge against you now — the kind that waits. Watch for a forgiveness favor; refused grudges sometimes arrange worse than hard words.`);
    }
  }
  const dueFavor = R().favor;
  if (dueFavor && dueFavor.dueDay < cur.day) {
    // An ignored favor is a refused one, on the harbor's reading.
    const f = dueFavor;
    cur = withR12(cur, { favor: null });
    if (GRUDGE_PRONE.includes(f.npc) && rand() < 0.6) {
      cur = withR12(cur, {
        ruinPlots: [...R().ruinPlots, { npc: f.npc, kind: "fakenews" as const, dueDay: cur.day + 3 }].slice(0, 8),
      });
      note(`You let ${npcName(f.npc)}'s forgiveness favor lapse unanswered. In Vesskar that IS an answer. Something quieter than a favor is being arranged now.`);
    }
  }
  if (!R().favor && R().grudges.length > 0 && rand() < 0.3) {
    const favor = offerFavor(cur, rand);
    if (favor) {
      cur = withR12(cur, { favor });
      note(`${npcName(favor.npc)} sends word — not warmth, terms: a ${favor.kind} favor would settle the grudge. It waits in Harbor Life until dawn ${favor.dueDay + 1}. Refusing, or ignoring it, has its own weather.`);
    }
  }

  // ---- Ruin, arriving on its maker's schedule (B) ----
  const duePlots = R().ruinPlots.filter((p) => p.dueDay <= cur.day);
  if (duePlots.length > 0) {
    cur = withR12(cur, { ruinPlots: R().ruinPlots.filter((p) => p.dueDay > cur.day) });
    for (const p of duePlots) {
      if (!alive(cur, p.npc)) continue;
      const atk = npcProwess(cur, p.npc);
      const def = wardenProwess(cur) + (cur.allies.length * 6) + (cur.partnerId ? 6 : 0);
      const lands = contest(atk, def, rand);
      if (!lands) {
        note(`An arrangement against you — ${npcName(p.npc)}'s work, by the smell of it — collapsed before it ripened. Your standing, your people, or your luck held. Ruin is a contest, and this round went to you.`);
        continue;
      }
      if (p.kind === "fakenews") {
        cur = applyEffects(cur, { reputation: -8 }).state;
        cur = pushNews(cur, "THE WARDEN'S OTHER LIFE", `The Crier prints a detailed, vivid, and substantially invented account of the Warden's private enormities — sourced, as these things are, to 'persons who were there'. Persons who were there deny it. The harbor believes the version it prefers, which was rather the design.`, "against", "warden");
        note(`FAKE NEWS lands: the Crier runs an invented account of your enormities (reputation −8). It isn't true. In Vesskar that is a footnote, not a defense. ${npcName(p.npc)} sends no word at all, which is the signature.`);
      } else if (p.kind === "spouse" && cur.partnerId) {
        cur = { ...cur, partnerStrayed: true, partnerMood: Math.min(cur.partnerMood, -45) };
        note(`Someone has been whispering to ${cur.partnerName} — patiently, skillfully, with evidence arranged like flowers. The trouble at home is no longer a mood; it's a discovery waiting to happen. ${npcName(p.npc)}'s hand is in this. Ruin aims at what you love, not at you.`);
      } else if (p.kind === "family" && cur.children.length > 0) {
        cur = {
          ...cur,
          children: cur.children.map((c) => ({ ...c, regard: clamp12(c.regard - 14, -100, 100) })),
        };
        note(`Your children have been told things — true-shaped things, arranged by ${npcName(p.npc)} to curdle. Their regard cools by the width of a story they half-believe. Answer it with time, or don't; both are answers they'll keep.`);
      } else if (p.kind === "pet" && R().petKind) {
        cur = withR12(cur, { petLoyalty: Math.max(5, R().petLoyalty - 35) });
        note(`${R().petName} was found streets away, frightened and favoring a leg — let out, or taken and released, with the point being the message: ${npcName(p.npc)} can reach into your house. The animal is home and healing. The message is delivered.`);
      } else {
        cur = applyEffects(cur, { reputation: -4 }).state;
        note(`A small, deniable ruin lands — a story retold wrongly, a door closed that was open (reputation −4). ${npcName(p.npc)}'s arrangement found no bigger target this time. Be glad of what you don't have to lose, or go and have less.`);
      }
    }
  }

  // ---- The hired knife resolves (D) ----
  const a = R().assassin;
  if (a) {
    if (a.plant) {
      if (cur.day > R().plantDeadline && R().plantDeadline > 0) {
        cur = withR12(cur, { assassin: null, plantDeadline: 0 });
        cur = applyEffects(cur, { heat: 30 }).state;
        cur = { ...cur, arrestPending: true };
        cur = pushNews(cur, "A KNIFE THAT WAS A BADGE", `The Watch announces an undercover operation concluded: a 'hired assassin' who was theirs all along has filed his report, and it names the buyer. A warrant is read at the Warden's post. The trial comes before anything else.`, "against", "warden");
        note("THE PLANT FILED HIS REPORT: the 'assassin' was Watch all along, the contract is evidence, heat +30, and you are arrested — the trial comes before anything else. The harbor's oldest lesson: a knife you hire may be holding a pen.");
      }
    } else if (cur.day >= a.dueDay) {
      const target = a.target;
      cur = withR12(cur, { assassin: null });
      const killed = contest(58 + rand() * 20, 30 + npcProwess(cur, target) * 0.55 + npcLevel(cur, target) * 2, rand);
      if (killed && alive(cur, target)) {
        cur = applyEffects(cur, {
          kill: target, killBy: "warden",
          killCause: "a hired knife's work, professionally done",
          heat: 10,
          worldNote: `${npcName(target)} is dead — a professional's work, by every reading of it.`,
        }).state;
        cur = pushNews(cur, "A PROFESSIONAL DEATH", `${npcName(target)} is dead, and the manner of it is the story: no mess, no witness, no wasted motion. The harbor's professionals are admired and suspected in equal measure, and both lists are being compared tonight.`, "plain", target);
        note(`The contract closes: ${npcName(target)} is dead, professionally, within the agreed dawns. The harbor suspects the shape of it — suspicion is not evidence, and evidence is what trials eat. Heat +10.`);
      } else if (alive(cur, target)) {
        cur = applyEffects(cur, { heat: 8, npcs: { [target]: -20 } as Partial<Record<NpcId, number>> }).state;
        cur = withR12(cur, {
          grudges: [...new Set([...R().grudges, target])],
          npcDeeds: { ...R().npcDeeds, [target]: (R().npcDeeds[target] ?? 0) + 2 },
        });
        note(`The contract FAILED: ${npcName(target)} survived the professional — and knows a professional was sent. The fee is gone, the target is forewarned and leveling their hatred, and word leaks the way it always leaks (heat +8).`);
      }
    }
  }

  // ---- Witnesses decide (addition 1) ----
  if (R().witnessPending > 0) {
    let pending = R().witnessPending;
    while (pending > 0) {
      pending--;
      if (rand() < 0.55) {
        cur = applyEffects(cur, { heat: 7 }).state;
        note("A witness talked: something you did in company has reached the Watch's page (heat +7). Privacy, timing, and disguises are not paranoia in Vesskar. They're hygiene.");
      } else {
        cur = { ...cur, rivalPower: clamp12(cur.rivalPower + 3, 0, 100) };
        note("Word reaches you that a witness sold what they saw — not to the Watch, to your enemies. Somewhere, a file on you is thicker and better-informed this morning.");
      }
    }
    cur = withR12(cur, { witnessPending: 0 });
  }

  // ---- The sharks collect (addition 6) ----
  // Harbor Day: debts are not collected — even the sharks keep
  // the holiday, and collect tomorrow instead.
  if (R().sharkOwed > 0 && cur.day > R().sharkDue && calendarOn(cur.day)?.id !== "harbor_day") {
    const grown = Math.round(R().sharkOwed * 1.08);
    const stage = Math.min(3, R().sharkStage + 1);
    cur = withR12(cur, { sharkOwed: grown, sharkDue: cur.day + 2, sharkStage: stage });
    if (stage === 1) note(`The sharks' patience ended at dawn. The debt grows teeth: ${grown} gold now, and a collector has begun learning your doors.`);
    else if (stage === 2) {
      cur = applyEffects(cur, { health: -6 }).state;
      note("A collector called — professionally, with a friend. The conversation cost you −6 Health and no coin at all, which was the point of the conversation. The debt stands, larger.");
    } else {
      const seized = Math.min(cur.gold, 20);
      const owedBefore = R().sharkOwed;
      const principalBefore = Math.min(owedBefore, Math.max(0, R().sharkPrincipal ?? owedBefore));
      const principalSeized = Math.max(0, seized - (owedBefore - principalBefore));
      cur = applyEffects(cur, { gold: -seized, health: -6 }).state;
      cur = {
        ...cur,
        stats: {
          ...cur.stats,
          goldSpent: Math.max(0, cur.stats.goldSpent - principalSeized),
          ...(cur.stats.goldBaseline !== undefined
            ? { goldBaseline: cur.stats.goldBaseline - principalSeized }
            : {}),
        },
      };
      cur = withR12(cur, {
        sharkOwed: Math.max(0, owedBefore - seized),
        sharkPrincipal: principalBefore - principalSeized,
      });
      note(`The sharks collected in kind: ${seized} gold taken from the house, and a reminder delivered at −6 Health. Bank loans default in paper. Shark loans default in person.`);
    }
  }

  // ---- The alias thins (addition 2) ----
  if (R().aliasName && R().aliasUntil < cur.day) {
    note(`The alias ${R().aliasName} has worn through — papers stale, the landlord asking real questions. You're yourself again, for filing purposes.`);
    cur = withR12(cur, { aliasName: "", aliasUntil: 0 });
  } else if (aliasActive(cur) && rand() < 0.12) {
    cur = withR12(cur, { aliasBlown: true, aliasName: "", aliasUntil: 0 });
    cur = applyEffects(cur, { heat: 8 }).state;
    note("RECOGNIZED: a face from your real life stood close, used your real name in public, and the alias died of it (heat +8). Fen sells better coats. He does not sell better faces.");
  }

  // ---- Hunters close (addition 12) ----
  if (cur.heat >= 65 && R().hunterLevel === 0) {
    const name = pick12(HUNTER_NAMES, rand());
    cur = withR12(cur, { hunterLevel: 1, hunterName: name });
    note(`A bounty hunter has taken your contract: ${name}, who ${pick12(HUNTER_LINES, rand())}. They are in Vesskar now, asking the harbor's questions in the harbor's order. Face them, flee them, or buy them (Harbor Life) — or lower your heat until the contract isn't worth the ink.`);
  } else if (R().hunterLevel > 0) {
    if (cur.heat < 40) {
      note(`${R().hunterName} has let the contract lapse — your page cooled below the price of the work. Professionals don't chase unprofitable weather.`);
      cur = withR12(cur, { hunterLevel: 0, hunterName: "" });
    } else if (rand() < 0.25 && R().hunterLevel < 3) {
      cur = withR12(cur, { hunterLevel: R().hunterLevel + 1 });
      note(`${R().hunterName} is closing — better information, shorter questions, the particular patience of a professional whose price just rose. The trail is a negotiation now.`);
    } else if (R().hunterLevel >= 3 && rand() < 0.3) {
      const hurt = contest(npcProwess(cur, "rook") + 30, wardenProwess(cur), rand) ? Math.round(8 + rand() * 10) : 0;
      if (hurt > 0) {
        cur = applyEffects(cur, { health: -hurt }).state;
        note(`${R().hunterName} made their attempt at first light — a rooftop, a crossbow, a professional's patience ending. You survive it at −${hurt} Health. Settle this, one way or another (Harbor Life).`);
      }
    }
  }

  // ---- Blackmail finds its moment (addition 5) ----
  if (!R().blackmail && wardenSecrets(cur).length > 0 && rand() < 0.1) {
    const squeezers = CAST.filter((c) => alive(cur, c.id) && ["lace", "fen", "corin", "nessa", "kasper", "ivo"].includes(c.id) && (cur.relationships[c.id] ?? 0) < 30);
    if (squeezers.length > 0) {
      const npc = pick12(squeezers, rand()).id;
      const demand = clamp12(Math.round(18 + rand() * 30 + wardenLevel(cur) * 2), 20, 120);
      cur = withR12(cur, { blackmail: { npc, demand, dueDay: cur.day + 3 } });
      note(`A letter with no signature worth the name: ${npcName(npc)} knows about ${wardenSecrets(cur)[0]} — and silence costs ${demand} gold by dawn ${cur.day + 3}. Pay it, or call it (Harbor Life). Blackmail is never bought, only leased; but an unpaid lease gets printed.`);
    }
  }
  const dueBlackmail = R().blackmail;
  if (dueBlackmail && dueBlackmail.dueDay < cur.day) {
    const b = dueBlackmail;
    cur = withR12(cur, { blackmail: null });
    cur = applyEffects(cur, { reputation: -6, heat: 6 }).state;
    cur = pushNews(cur, "PRINTED, AS PROMISED", `A private matter concerning the Warden appears in the Crier, sourced to 'a party wronged by silence'. The harbor reads it twice and prices accordingly.`, "against", "warden");
    note(`The blackmail deadline passed unpaid — ${npcName(b.npc)} printed it. Reputation −6, heat +6. Silence was leased; the lease expired; the harbor has read the eviction notice.`);
  }

  // ---- The harbor brings its work (I) ----
  cur = withR12(cur, {
    tasks: R().tasks.filter((t) => {
      if (t.dueDay >= cur.day) return true;
      note(`"${t.title}" lapsed undone — ${npcName(t.giver)} settles it otherwise and marks the asking as answered.`);
      return false;
    }),
  });
  if (cur.day - R().taskDay >= 2 && R().tasks.length < 3 && rand() < 0.5) {
    const offer = rollTaskOffer(cur, rand);
    if (offer) {
      cur = withR12(cur, { tasks: [...R().tasks, offer], taskDay: cur.day });
      note(`${npcName(offer.giver)} brings you work: "${offer.title}" — it waits in Harbor Life, with its story and its reward (${offer.rewardGold} gold). Petty or dark, it's the harbor asking. Answering is your department.`);
    }
  }

  // ---- Letters arrive (addition 9) ----
  if (rand() < 0.34) {
    const letters: R12Letter[] = [];
    const mk = (from: string, subject: string, body: string): R12Letter => ({
      id: `letter_${cur.day}_${Math.floor(rand() * 1e6)}`, day: cur.day, from, subject, body, read: false,
    });
    if (cur.partnerId && rand() < 0.4)
      letters.push(mk(cur.partnerName, "From home", `Come home when the harbor lets you. The house keeps your hours badly and your chair faithfully. Whatever the Crier says this week, I keep my own book, and your page in it is longer than theirs. — ${cur.partnerName}`));
    const grownChild = cur.children.find((c) => c.alive && c.ageYears >= 12);
    if (grownChild && rand() < 0.4)
      letters.push(mk(grownChild.name || "Your child", "In a hand you watched learn itself", `I am writing this properly because ${grownChild.occupation ? `the ${grownChild.occupation} work` : "things here"} gives a person time to think. I think about the house, and what I saw there, more than I say at table. You would know the feeling. — ${grownChild.name}`));
    const ally = cur.allies.find((aId) => alive(cur, aId));
    if (ally && rand() < 0.35)
      letters.push(mk(npcName(ally), "Between us", `Watch the ${pick12(["Veil Steps", "far toll-house", "rope-walk roof"], rand())} this week — nothing sworn, just a smell on the wind I trust. And eat something that isn't ship's biscuit. That's an order from your sworn. — ${npcName(ally)}`));
    if (R().grudges.length > 0 && rand() < 0.3) {
      const g = R().grudges[0]!;
      letters.push(mk(npcName(g), "No subject", `You know what this is. The harbor keeps accounts in more hands than the Ledger's. Mine is open at your page. — ${npcName(g)}`));
    }
    if (letters.length > 0) {
      cur = withR12(cur, { letters: [...R().letters, ...letters].slice(-30) });
      note(`Letters wait at your base (${letters.map((l) => l.from).join("; ")}) — read them in Harbor Life. The harbor writes to the people it can't reach in person.`);
    }
  }

  // ---- Dreams visit (addition 10) ----
  if (rand() < 0.2) {
    const dream = dreamFor(cur, rand);
    if (dream) {
      cur = withR12(cur, { dreamsSeen: R().dreamsSeen + 1 });
      cur = addJournal(cur, "A dream, kept", dream);
      note("A dream stayed with you past waking — it's written in your journal, for whatever dreams are worth. In Vesskar, occasionally, they're worth a great deal.");
    }
  }

  // ---- Scars set (addition 11) ----
  if (R().lastHealth - cur.health >= 22 && R().scars.length < 5 && rand() < 0.55) {
    const fresh = SCARS.filter((x) => !R().scars.includes(x.id));
    if (fresh.length > 0) {
      const scar = pick12(fresh, rand());
      cur = withR12(cur, { scars: [...R().scars, scar.id] });
      note(`The body's book gains a permanent entry: ${scar.name}. ${scar.line}. Scars are the harbor's handwriting on you — people will read it before they read your face.`);
    }
  }

  // ---- The world itself moves (addition 16) ----
  if (!R().worldEvent && cur.day >= 6 && rand() < 0.011) {
    const kind = rand() < 0.5 ? "plague" : "surge";
    const until = cur.day + 3 + Math.floor(rand() * 3);
    cur = withR12(cur, { worldEvent: kind, worldEventUntil: until });
    if (kind === "plague") {
      cur = pushNews(cur, "THE FEVER SHIPS ARE IN", `A sickness with a harbor name is moving through the wards — the Bell Infirmary's lamps burn all night, and it has become, overnight, the most important building in Vesskar. It treats everyone. It always did. Now everyone knows why that matters.`, "plain", "harbor");
      note("PLAGUE IN THE WARDS: sickness spreads faster, the Infirmary is the harbor's center and its prices strain, and empty streets make witnesses scarce. It will pass. What it changes won't, entirely.");
    } else {
      cur = pushNews(cur, "THE RIVER COMES UP", `A storm surge has pushed the river over the low wards — the Dockyards are ankle-deep, stores are moving goods upstairs, and half the harbor is bailing while the other half is pricing boats. Vesskar floods the way it does everything: together, and at someone's expense.`, "plain", "harbor");
      note("STORM SURGE: the low wards are flooded for days — tempers, prices, and tempers about prices all rise, and the harbor's business sloshes uphill. The water always leaves. The marks it leaves take longer.");
    }
  }
  if (R().worldEvent && R().worldEventUntil < cur.day) {
    note(R().worldEvent === "plague"
      ? "The fever breaks — the Infirmary's lamps go back to their ordinary hours, and the harbor breathes the way it did before, only more aware of the building that kept it breathing."
      : "The surge withdraws. The low wards are a museum of mud and marked walls, and the harbor is already arguing about whose stores were whose before the water rearranged them.");
    cur = withR12(cur, { worldEvent: "", worldEventUntil: 0 });
  }
  if (R().worldEvent === "plague") {
    // The Infirmary's finest hour: the sick recover faster there.
    const sickIds = CAST.filter((c) => alive(cur, c.id) && (cur.castSick[c.id] ?? 0) > 0);
    if (sickIds.length > 0 && rand() < 0.5) {
      const one = pick12(sickIds, rand()).id;
      cur = { ...cur, castSick: { ...cur.castSick, [one]: Math.max(0, (cur.castSick[one] ?? 0) - 1) } };
      note(`The ${HOSPITAL_NAME} discharges ${npcName(one)} early — the house is saving its strength for the worst cases, and ${npcName(one).split(" ")[0]} is no longer one of them. The creed, working as designed.`);
    }
  }

  // ---- Dependents are cared for (F) ----
  const dependents = cur.children.filter((c) => c.alive && c.ageYears < 10);
  if (dependents.length > 0) {
    const cost = dependents.length;
    if (cur.gold >= cost) {
      cur = applyEffects(cur, { gold: -cost }).state;
    } else {
      cur = {
        ...cur,
        children: cur.children.map((c) =>
          c.alive && c.ageYears < 10 ? { ...c, regard: clamp12(c.regard - 2, -100, 100) } : c,
        ),
      };
      note("The children's care went short this dawn — the house ate promises instead of bread, and the little ones register it the way children do: completely, and in storage for later.");
    }
  }
  // Apprenticeships conclude into adulthood.
  for (const [childId, mentor] of Object.entries(R().apprentice)) {
    const child = cur.children.find((c) => c.id === childId);
    if (child && child.ageYears >= 16) {
      cur = withR12(cur, { apprentice: Object.fromEntries(Object.entries(R().apprentice).filter(([k]) => k !== childId)) });
      note(`${child.name || "Your child"} completed the apprenticeship under ${npcName(mentor as NpcId)} — a trade in the hands and a mentor's stamp on the life. What they build with it is theirs. That was always the point.`);
    }
  }

  // ---- The pet keeps the hearth (addition 8) ----
  if (R().petKind) {
    const tended = cur.lastHomeDay >= cur.day - 1;
    const drift = tended ? 2 : -1;
    cur = withR12(cur, { petLoyalty: clamp12(R().petLoyalty + drift, 0, 100) });
    if (tended) cur = applyEffects(cur, { fatigue: -3 }).state;
    if (R().petLoyalty <= 8) {
      note(`${R().petName} has gone — slipped the door in the night, the way animals do when a house stops being one. The hearth is quieter. So is the warning system.`);
      cur = withR12(cur, { petKind: "", petName: "", petLoyalty: 50 });
    }
  }

  // ---- The cast grows (C) ----
  if (rand() < 0.6) {
    const climbers = CAST.filter((c) => alive(cur, c.id) && (NPC_TEMPER[c.id] ?? 0) >= 1.1);
    if (climbers.length > 0) {
      const one = pick12(climbers, rand()).id;
      cur = withR12(cur, { npcDeeds: { ...R().npcDeeds, [one]: (R().npcDeeds[one] ?? 0) + 1 } });
    }
  }

  // ---- Festival at dawn (addition 7) ----
  const fest = festivalOn(cur.day);
  if (fest) {
    cur = pushNews(cur, fest.name.toUpperCase(), fest.text, "plain", "harbor");
    note(`${fest.name} today: crowds, soft prices, and cover for anything that prefers company. The harbor celebrates the way it does everything — together, loudly, and with the Watch watching.`);
  }

  // ---- Sudden death, tuned rare and fair (G) ----
  for (const c of CAST) {
    if (!alive(cur, c.id)) continue;
    if (c.id === "cassian") continue; // the standstill stands: watched by both sides, he is the one man in Vesskar whose accidents get prevented — the government's own watchfulness keeps its problem alive
    if (rand() >= castSuddenRisk(cur, c.id)) continue;
    const cause = pick12(SUDDEN_CAUSES, rand());
    if (rand() < 0.45) {
      cur = { ...cur, castSick: { ...cur.castSick, [c.id]: (cur.castSick[c.id] ?? 0) + 2 } };
      note(`${c.name} nearly died at dawn — ${cause.text}. The ${HOSPITAL_NAME} got there in time, because getting there in time is the house's whole creed. They'll be abed for days. The harbor is shaken in the way it saves for almosts.`);
    } else {
      cur = applyEffects(cur, {
        kill: c.id, killBy: "life",
        killCause: cause.text,
        worldNote: `${c.name} is dead — not by any hand. By life, which keeps its own book.`,
      }).state;
      cur = pushNews(cur, "DEATH, WITHOUT A HAND IN IT", `${c.name} is dead: ${cause.text}. No villain, no warrant, no story that ends with an arrest — just the harbor's oldest fact, arriving the way weather does. The bell will ring at the hour.`, "plain", c.id);
      note(`${c.name} IS DEAD — ${cause.text}. No one did this. That is its own kind of hard: there is no one to fight, forgive, or arrest. The funeral waits in Harbor Life.`);
    }
  }
  if (!cur.flags.includes("mortal_wound") && cur.health > 0 && rand() < wardenSuddenRisk(cur)) {
    const cause = pick12(SUDDEN_CAUSES, rand());
    if (rand() < 0.6) {
      cur = applyEffects(cur, { health: -Math.max(0, cur.health - 12) }).state;
      cur = withR12(cur, { suddenSpared: R().suddenSpared + 1 });
      note(`Death came for you at dawn — ${cause.text} — and the ${HOSPITAL_NAME} refused delivery. You wake at 12 Health under the lamp, alive on the creed's say-so. It does not feel like luck. It feels like a debt.`);
    } else {
      cur = applyEffects(cur, { health: -Math.max(0, cur.health - 3), flags: ["mortal_wound"] }).state;
      note(`SUDDENLY, AT DAWN: ${cause.text} — and you are at death's door (a mortal wound, 3 Health). The ${HOSPITAL_NAME} can pull you back (Harbor Life) — heal in time, or the line ends here and your heir, if you have one grown, takes the seal.`);
    }
  }

  // ---- Trackers ----
  cur = withR12(cur, {
    lastDeathCount: cur.deaths.length,
    lastHealth: cur.health,
  });
  return { state: cur, notes };
}

/** The line the consequence engine hears about round twelve's harbor:
 *  verdicts, wards, aliases, hunters, and the wide world's weather. */
export function round12ContextLine(s: GameState): string {
  const parts: string[] = [];
  const verdict = communityVerdict(s);
  if (verdict === "evil") parts.push("The community has DEEMED THIS WARDEN EVIL: honest folk will not deal with them willingly — only villains, the desperate, and the sworn still come to their door. The verdict can be un-said by deeds, slowly.");
  if (aliasActive(s)) parts.push(`The Warden is currently walking under the alias "${s.r12.aliasName}" — strangers address the alias; only those who know the face use the true name, and a recognition would be an event.`);
  if (baseProtected(s)) parts.push(`The Warden's base is warded (${protectionDaysLeft(s)} dawn(s) of protection left) — raiders and even the Watch think twice at that door.`);
  if (s.r12.hunterLevel > 0) parts.push(`A bounty hunter, ${s.r12.hunterName}, is actively hunting the Warden (pursuit level ${s.r12.hunterLevel} of 3).`);
  if (s.r12.worldEvent === "plague") parts.push("A PLAGUE is in the wards: the Bell Infirmary is the harbor's center, streets are emptying, and sickness is a daily fact.");
  if (s.r12.worldEvent === "surge") parts.push("A STORM SURGE has flooded the low wards: tempers and prices are up, and the harbor's business has sloshed uphill.");
  const fest = festivalOn(s.day);
  if (fest) parts.push(`Today is ${fest.name} — crowds everywhere, prices soft, and excellent cover for anything that prefers company.`);
  const scars = s.r12.scars.map((id) => SCARS.find((x) => x.id === id)?.name).filter(Boolean);
  if (scars.length) parts.push(`The Warden's body carries permanent marks: ${scars.join("; ")}. People notice them and read them.`);
  if (s.r12.petKind) parts.push(`A ${s.r12.petKind} named ${s.r12.petName} keeps the Warden's hearth (loyalty ${Math.round(s.r12.petLoyalty)}/100) — folk soften or harden at the sight, and enemies have been known to aim at the animal to reach the person.`);
  if (s.r12.grudges.length) parts.push(`Active grudges against the Warden: ${s.r12.grudges.map(npcName).join(", ")} — these souls are patient, and some arrange ruin (a strayed spouse, a turned family, fake news) when forgiveness is refused. Their skill grows with their level (${s.r12.grudges.map((g) => `${npcName(g)} is level ${npcLevel(s, g)}`).join("; ")}).`);
  const idLine = groupIdentityLine(s);
  if (idLine) parts.push(idLine);
  return parts.join(" ");
}

// ================= Understanding short replies (E) =================

export type ShortIntent =
  | { kind: "affirm" }
  | { kind: "refuse" }
  | { kind: "proceed" }
  | { kind: "choice"; index: number }
  | { kind: "question"; word: string }
  | { kind: "target"; name: string }
  | { kind: "none" };

const AFFIRM = new Set(["k", "ok", "okay", "yes", "yeah", "yep", "yup", "sure", "fine", "alright", "agreed", "deal", "sounds good", "please", "go ahead then", "mm", "mhm", "uh huh"]);
const REFUSE = new Set(["no", "nope", "nah", "never", "refuse", "pass", "not a chance", "no way", "forget it"]);
const PROCEED = new Set(["do it", "go", "go on", "continue", "proceed", "do that", "make it happen", "go ahead", "do it then", "just do it"]);
const ORDINALS: Record<string, number> = {
  first: 0, "1": 0, second: 1, "2": 1, third: 2, "3": 2, fourth: 3, "4": 3,
};
const QUESTIONS = new Set(["why", "how", "how much", "what", "when", "where", "who", "really", "and then", "then what"]);

/** Read a very short reply the way a person at the table would:
 *  against the options on the table and the people present. Returns
 *  "none" for anything with real content of its own — those the
 *  engine reads whole. This is the deterministic half of the
 *  understanding upgrade; the engine's prompt carries the other. */
export function interpretShortInput(
  raw: string,
  optionLabels: string[],
  presentFirstNames: string[],
): ShortIntent {
  const t = raw.trim().toLowerCase().replace(/[.!?,;:'"]/g, "").replace(/\s+/g, " ");
  if (!t || t.length > 42 || t.split(" ").length > 5) return { kind: "none" };
  if (AFFIRM.has(t)) return { kind: "affirm" };
  if (REFUSE.has(t)) return { kind: "refuse" };
  if (PROCEED.has(t)) return { kind: "proceed" };
  const ord = t.replace(/^the /, "").replace(/ one$/, "");
  if (ord in ORDINALS && ORDINALS[ord]! < Math.max(1, optionLabels.length))
    return { kind: "choice", index: ORDINALS[ord]! };
  if (QUESTIONS.has(t)) return { kind: "question", word: t };
  if (t === "him" || t === "her" || t === "them" || t === "that one")
    return { kind: "target", name: t };
  const named = presentFirstNames.find((n) => n.toLowerCase() === t);
  if (named) return { kind: "target", name: named };
  return { kind: "none" };
}

/** The hint the engine hears when the Warden's reply is a short one —
 *  the interpretation, stated plainly, so the narration that comes
 *  back is the conversation continuing, not a shrug. */
export function shortInputHint(
  raw: string,
  optionLabels: string[],
  presentFirstNames: string[],
): string {
  const intent = interpretShortInput(raw, optionLabels, presentFirstNames);
  switch (intent.kind) {
    case "affirm":
      return `The Warden's whole reply is "${raw.trim()}" — read against this scene, that is agreement: they accept the last offer, answer, or proposal put to them. Narrate the acceptance and what it sets in motion.`;
    case "refuse":
      return `The Warden's whole reply is "${raw.trim()}" — read against this scene, that is a refusal of the last offer or proposal. Narrate the refusal and its social cost, in character.`;
    case "proceed":
      return `The Warden's whole reply is "${raw.trim()}" — read against this scene, that is an instruction to carry out the action most recently proposed. Narrate it being done, with its real consequences.`;
    case "choice":
      return `The Warden's whole reply is "${raw.trim()}" — read against the choices on the table, that selects option ${intent.index + 1}${optionLabels[intent.index] ? ` ("${optionLabels[intent.index]}")` : ""}. Narrate that course being taken.`;
    case "question":
      return `The Warden's whole reply is "${raw.trim()}" — a bare question, asked of the person they are facing in this scene. Narrate them asking it and the character answering in character, with whatever the answer costs or buys.`;
    case "target":
      return `The Warden's whole reply is "${raw.trim()}" — read against this scene, that directs the last-mentioned action, offer, or question at ${intent.name === "him" || intent.name === "her" || intent.name === "them" ? "that person" : intent.name}. Narrate it landing on them.`;
    default:
      return "";
  }
}
