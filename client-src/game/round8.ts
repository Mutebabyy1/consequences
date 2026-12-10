// Round eight — the living-world round. Everything here runs on the
// standing law of Vesskar, widened: the world does not only remember
// what the Warden did, it *feels* it — fear curdling into hate, like
// cooling into respect — and it goes on living when the Warden isn't
// looking. People age and sicken and die in their beds at up to 125
// years. Partners stray. The wronged schedule their revenge. The
// smart insure their deaths in advance. A newspaper prints it all,
// with opinions. A bank holds what muggers can't lift. And underneath
// the villain's story runs a second one: the quiet man is pulling the
// Creditor's strings too, and the clues to prove it are facts — with
// dates, names, and a paper trail — for any Warden patient enough to
// gather them.
//
// This module imports types from types.ts and settled machinery from
// round6/round7 (never the reverse), so the module graph stays acyclic.

import {
CAST,
addJournal,
calendarOn,
shiftGoldBaseline,
applyEffects,
cassianDiscovered,
hasFlag,
quietRedact,
stanceOf,
type Contingency,
type GameState,
type HitContract,
type KinRecord,
type NewsItem,
type NpcId,
} from "./types";
import { rankOf } from "./round6";
import { logMoney } from "./round24";
import {
ADULT_AGE,
NPC_SKILL,
childAge,
currentVillain,
partnerNameOf,
processVillain,
} from "./round7";
import { combatProfile, violenceTaken } from "./round10";
import { registerDeath } from "./slain";

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const pick = <T,>(arr: readonly T[], r: number): T =>
  arr[Math.min(arr.length - 1, Math.max(0, Math.floor(r * arr.length)))]!;
const nameOf = (s: GameState, id: string): string =>
  id === "warden"
    ? s.wardenName || "The Warden"
    : partnerNameOf(s, id);

/** Append one true item to the Crier's feed. News is written from the
 *  record — deaths, verdicts, successions, births — never invented. */
export function pushNews(
  s: GameState,
  headline: string,
  body: string,
  slant: NewsItem["slant"],
  subject: string,
): GameState {
  // Round twenty-eight: the Crier never prints the same item twice
  // in a row — one event, one item, however many hands report it.
  const prev = s.news[s.news.length - 1];
  if (prev && prev.day === s.day && prev.headline === headline && prev.body === body)
    return s;
  return {
    ...s,
    news: [...s.news, { day: s.day, headline, body, slant, subject }].slice(-40),
  };
}

/** Who the harbor is talking about: the subject with the most ink in
 *  the recent feed, and whether the ink is kind. */
export function trendingTopic(
  s: GameState,
): { subject: string; label: string; tone: "for" | "against" | "plain"; count: number } | null {
  const recent = s.news.slice(-12);
  if (recent.length < 3) return null;
  const counts = new Map<string, { n: number; forN: number; agN: number }>();
  for (const item of recent) {
    const c = counts.get(item.subject) ?? { n: 0, forN: 0, agN: 0 };
    c.n += 1;
    if (item.slant === "for") c.forN += 1;
    if (item.slant === "against") c.agN += 1;
    counts.set(item.subject, c);
  }
  let best: { subject: string; label: string; tone: "for" | "against" | "plain"; count: number } | null = null;
  for (const [subject, c] of counts) {
    if (c.n < 3) continue;
    const tone = c.forN > c.agN ? "for" : c.agN > c.forN ? "against" : "plain";
    const label =
      subject === "warden"
        ? `the Warden${s.wardenName ? ` (${s.wardenName})` : ""}`
        : subject === "ledger"
          ? "the Pale Ledger"
          : nameOf(s, subject);
    if (!best || c.n > best.count) best = { subject, label, tone, count: c.n };
  }
  return best;
}

// ---------------- Identity: the Warden, in the flesh ----------------

export const SKIN_TONES = [
  "Deep umber",
  "Rich brown",
  "Warm bronze",
  "Golden tan",
  "Olive",
  "Pale and freckled",
  "Fair, harbor-pale",
  "Weathered — the sea wrote on it",
];

export const HERITAGES = [
  "Vesskar-born, harbor blood",
  "Athens-by-the-sea",
  "The Salt Isles",
  "The Northern Reaches",
  "The River Kingdoms",
  "The Sun Coast",
  "The Steppe Roads",
  "The Isles of Glass",
  "A shore not on the harbor's charts",
];

export const GENDERS = ["Woman", "Man", "Nonbinary", "Another word of my own"];

export const ORIENTATIONS = [
  "Women",
  "Men",
  "Anyone my heart answers to",
  "No one — the harbor is enough",
  "My own business",
];

export const LANGUAGE_OPTIONS = [
  "Español",
  "Français",
  "Deutsch",
  "Português",
  "Italiano",
  "The Salt Speech (dockside cant)",
  "The River Tongue",
  "The Old Bell Liturgy",
];

/** The Warden as they present to the world — for the ledger card, the
 *  Codex, and the engine that judges what they do. */
export function identityLine(s: GameState): string {
  return identityLineOf(s.identity, "The Warden");
}

/** The same line for any identity object — a created character, a
 *  shared-world Warden — with the subject named as given. */
export function identityLineOf(
  i: { skin: string; heritage: string; gender: string; orientation: string; languages: string[] } | undefined,
  subject = "They",
): string {
  if (!i) return "";
  const bits: string[] = [];
  if (i.skin) bits.push(i.skin.toLowerCase());
  if (i.heritage) bits.push(`of ${i.heritage}`);
  if (i.gender) bits.push(i.gender.toLowerCase());
  if (i.languages.length)
    bits.push(`speaks ${i.languages.join(", ")} besides the common tongue`);
  return bits.length ? `${subject}: ${bits.join(", ")}.` : "";
}

// ---------------- The cast grows old ----------------

/** Where each soul's years stand when a run begins. The harbor's
 *  clock (a year every two dawns) carries them from here — to 125 at
 *  the very most, the way it carries everyone. Cassian's entry is the
 *  age he *appears*; he is exempt from the reaper's rounds in a way
 *  the clues, eventually, explain. */
export const CAST_AGES: Record<NpcId, number> = {
  mara: 36, isolde: 44, tomas: 61, sella: 52, pip: 12, bram: 58,
  odessa: 39, kasper: 29, yara: 31, anselm: 57, nessa: 45, joren: 34,
  ines: 38, vex: 47, corin: 33, lace: 49, ana: 16, fen: 41,
  verity: 63, roan: 45, ivo: 24, harrow: 71, tammas: 66, rook: 28,
  cassian: 38,
  mirela: 34, cato: 38, nadia: 43, sef: 51, runa: 36,
};

export const MAX_AGE = 125;

/** The reaper's arithmetic: nothing before 55, a rising curve after,
 *  certainty at the cap. Sickness steepens everything. */
export function ageDeathChance(age: number, sick: boolean): number {
  if (age >= MAX_AGE) return 1;
  if (age < 55) return sick ? 0.004 : 0;
  const base = Math.pow(age - 54, 2) * 0.000045;
  return sick ? base * 3 + 0.01 : base;
}

// ---------------- The Counting-House Bank ----------------

export function loanLimit(s: GameState): number {
  return 40 + s.wealth + Math.floor(s.reputation / 2) + (rankOf(s).level >= 3 ? 30 : 0);
}

export function bankDeposit(
  s: GameState,
  amount: number,
): { state: GameState; note: string } {
  const amt = Math.max(0, Math.min(Math.floor(amount), s.gold));
  if (amt <= 0) return { state: s, note: "Nothing to deposit — your purse is lighter than your intentions." };
  return {
    state: logMoney(shiftGoldBaseline({ ...s, gold: s.gold - amt, bank: { ...s.bank, savings: s.bank.savings + amt } }, -amt), "Bank", -amt),
    note: `${amt} gold into the Counting-House vault, under your name and the bank's seal. Muggers can lift a purse; they cannot lift a ledger line. The Crier does not print deposits. The bank, however, remembers everything — and judges may ask.`,
  };
}

export function bankWithdraw(
  s: GameState,
  amount: number,
): { state: GameState; note: string } {
  const amt = Math.max(0, Math.min(Math.floor(amount), s.bank.savings));
  if (amt <= 0) return { state: s, note: "The vault holds nothing of yours to withdraw." };
  return {
    state: logMoney(shiftGoldBaseline({ ...s, gold: s.gold + amt, bank: { ...s.bank, savings: s.bank.savings - amt } }, amt), "Bank", amt),
    note: `${amt} gold out of the vault and back into your purse — spendable, and stealable, the way carried coin always is.`,
  };
}

export function bankTakeLoan(
  s: GameState,
  amount: number,
): { state: GameState; note: string } {
  if (s.bank.loan > 0)
    return { state: s, note: "The bank does not stack loans. Settle the one on the books first — the books are the point of the bank." };
  if (s.bank.defaulted)
    return { state: s, note: "The clerk closes the book before you finish sitting down. A default is on your record, and the Counting-House's memory is the longest in Vesskar. No new loan until the harbor forgets — it won't." };
  const amt = Math.max(0, Math.min(Math.floor(amount), loanLimit(s)));
  if (amt < 10) return { state: s, note: "The bank lends in earnest or not at all — ten gold and up." };
  const due = s.day + 10;
  return {
    state: logMoney(shiftGoldBaseline({
      ...s,
      gold: s.gold + amt,
      bank: { ...s.bank, loan: amt, loanPrincipal: amt, loanDueDay: due },
    }, amt), "Bank", amt),
    note: `${amt} gold lent against your name, due on day ${due}, growing at the bank's honest three percent a dawn. Miss the date by more than three dawns and the bank collects its own way: your savings, your heat, your good name — in that order.`,
  };
}

export function bankRepay(
  s: GameState,
): { state: GameState; note: string } {
  if (s.bank.loan <= 0) return { state: s, note: "No loan stands against your name. The clerk almost smiles." };
  const due = Math.min(s.bank.loan, s.gold);
  if (due <= 0) return { state: s, note: "You owe the bank coin you don't currently carry. It is patient. It is also counting." };
  const left = s.bank.loan - due;
  const principal = Math.min(s.bank.loan, Math.max(0, s.bank.loanPrincipal ?? s.bank.loan));
  const interestPaid = Math.min(due, s.bank.loan - principal);
  const principalPaid = due - interestPaid;
  return {
    state: logMoney(shiftGoldBaseline({
      ...s,
      gold: s.gold - due,
      // Interest is a real lifetime expense; principal repayment is
      // own-money movement and shifts the anchor instead.
      stats: { ...s.stats, goldSpent: s.stats.goldSpent + interestPaid },
      bank: {
        ...s.bank,
        loan: left,
        loanPrincipal: principal - principalPaid,
        loanDueDay: left > 0 ? s.bank.loanDueDay : 0,
      },
      // A loan closed in full is a deed the Honors keep (round nine).
      flags:
        left === 0 && !s.flags.includes("loan_repaid")
          ? [...s.flags, "loan_repaid"]
          : s.flags,
    }, -principalPaid), "Bank", -due),
    note:
      left > 0
        ? `${due} gold against the loan — ${left} still stands, and still grows. Partial honesty is still noted, in pencil.`
        : `${due} gold, and the book closes on your loan with a clean page. The clerk stamps it PAID in the large hand. In Vesskar, that stamp is a kind of armor.`,
  };
}

// ---------------- Undertakings: crimes and good works ----------------

export interface CrimeDef {
  id: string;
  name: string;
  detail: string;
  goldMin: number;
  goldMax: number;
  heat: number;
  karma: number;
  arrest: number; // chance the Watch closes the net, on a failure
  cooldown: number; // dawns before the harbor forgets the shape of it
}

export const CRIMES: CrimeDef[] = [
  {
    id: "rob_counting",
    name: "Rob a counting-house on the Row",
    detail: "Strongboxes, a night watchman with a family, and Guild seals on every door. The Row insures everything except its pride.",
    goldMin: 30, goldMax: 70, heat: 14, karma: -8, arrest: 0.16, cooldown: 4,
  },
  {
    id: "rob_premises",
    name: "Rob a rival's business premises",
    detail: "Somebody's stock, somebody's till, somebody's sign over the door. Owning things means being robbed in a new tense — ask any proprietor. Ask yourself, later.",
    goldMin: 22, goldMax: 55, heat: 11, karma: -7, arrest: 0.12, cooldown: 3,
  },
  {
    id: "smuggle_run",
    name: "Run a smuggling tide",
    detail: "Untaxed silk and fever-bark, one black-sailed boat, no questions in either direction. Mara's rivals pay cash and forget faces professionally.",
    goldMin: 25, goldMax: 50, heat: 8, karma: -4, arrest: 0.08, cooldown: 3,
  },
  {
    id: "forge_pages",
    name: "Forge pages in a debtor's book",
    detail: "A debt rewritten is a life rewritten. The ink is excellent. The hand is yours, which is the part the judges will be interested in.",
    goldMin: 20, goldMax: 45, heat: 10, karma: -6, arrest: 0.12, cooldown: 4,
  },
  {
    id: "crypt_rob",
    name: "Rob the bell-founders' crypt",
    detail: "Two hundred years of founders under the Temple floor, buried with their tools and their offerings. The bell, they say, hears sacrilege. The bell hears everything.",
    goldMin: 35, goldMax: 80, heat: 16, karma: -12, arrest: 0.14, cooldown: 6,
  },
  {
    id: "protection",
    name: "Run a protection racket on the market rows",
    detail: "A small weekly consideration, and nothing unfortunate happens to anyone's stall. The oldest business model in Vesskar, and the least forgiven.",
    goldMin: 18, goldMax: 40, heat: 12, karma: -9, arrest: 0.1, cooldown: 4,
  },
];

export interface DeedDef {
  id: string;
  name: string;
  detail: string;
  cost: number;
  cooldown: number;
}

export const GOOD_DEEDS: DeedDef[] = [
  { id: "feed_docks", name: "Feed the dock rows from your own purse", detail: "Bread, broth, and no sermon. The crane crews eat; the harbor notices who fed them.", cost: 20, cooldown: 3 },
  { id: "ransom_debtor", name: "Ransom a stranger out of the Ledger's book", detail: "Buy one debtor's page outright and burn it in the square. The Ledger will price the insult precisely.", cost: 25, cooldown: 4 },
  { id: "fund_infirmary", name: "Fund Anselm's infirmary for a season", detail: "Bandages, fever-bark, lamp oil, and a second pair of hands. The sick poor of Vesskar, treated in your name.", cost: 30, cooldown: 5 },
  { id: "bell_scholarship", name: "Endow a bell scholarship for gutter children", detail: "Letters, numbers, and a trade, for children the harbor was content to leave unlettered. Pip's generation, given a door.", cost: 35, cooldown: 6 },
  { id: "endow_widows", name: "Settle the harbor widows' rent for a quarter", detail: "Quietly, through the Temple, no names attached — which is why everyone will know by Friday.", cost: 28, cooldown: 5 },
];

export function doCrime(
  s: GameState,
  id: string,
  rand: () => number = Math.random,
): { state: GameState; note: string } {
  const crime = CRIMES.find((c) => c.id === id);
  if (!crime) return { state: s, note: "No such undertaking." };
  const last = s.undertakings[id] ?? -99;
  if (s.day - last < crime.cooldown)
    return { state: s, note: "The harbor still remembers the shape of the last one. Let the pattern cool — the Watch reads patterns the way you read weather." };
  let cur: GameState = { ...s, undertakings: { ...s.undertakings, [id]: s.day } };
  const chance = clamp(0.5 + s.power / 250 + (s.skills.includes("light_fingers") || s.skills.includes("ghost_step") ? 0.08 : 0) - s.fatigue / 500, 0.15, 0.9);
  if (rand() < chance) {
    const take = crime.goldMin + Math.floor(rand() * (crime.goldMax - crime.goldMin + 1));
    const applied = applyEffects(cur, {
      gold: take,
      heat: crime.heat,
      karma: crime.karma,
      worldNote: `Coin moved in the night and nobody official saw a thing — ${crime.name.toLowerCase()} went clean, and the harbor is pricing who could have done it.`,
    });
    cur = pushNews(
      applied.state,
      "A Daring Night's Work, Says the Watch — Through Its Teeth",
      `${crime.name} — and done clean, which the Crier reports with professional admiration and the Watch with none at all. ${take} gold is walking around Vesskar in new pockets. The book of suspects is open. The first page is alphabetical, which is a mercy: the Warden's name is not early in it. Yet.`,
      "plain",
      "harbor",
    );
    return { state: cur, note: `Clean work: ${take} gold, no faces remembered, no names spoken. Heat rises ${crime.heat} all the same — the Watch doesn't need a name to open a page. Karma keeps its own ledger: ${crime.karma}.` };
  }
  // Failure: the net, or just the noise.
  if (rand() < crime.arrest) {
    const applied = applyEffects(cur, { heat: crime.heat + 10, karma: crime.karma });
    cur = { ...applied.state, arrestPending: true };
    cur = pushNews(
      cur,
      "Taken in the Act — the Seal, in Irons",
      `${crime.name} went wrong in the loudest available way, and the Watch closed its net around the one person in Vesskar whose arrest is worth printing above the fold. A trial comes before anything else now. The Crier will be seated early.`,
      "against",
      "warden",
    );
    return { state: cur, note: "It went wrong in public — a lantern, a shout, a watchman's whistle, and the net closing the way nets do. You are taken. The trial comes before anything else, and the bank's records, your record, and the Crier's memory are all admissible in the court of the harbor." };
  }
  const applied = applyEffects(cur, { heat: crime.heat + 6, karma: crime.karma, health: -6 });
  cur = pushNews(
    applied.state,
    "A Night's Work Gone Wrong, No Names Yet",
    `${crime.name} ended in noise, blood, and flight — no take, no arrests, and a description circulating that fits perhaps four hundred people, one of whom holds the harbor's seal.`,
    "against",
    "warden",
  );
  return { state: cur, note: "Botched — you got out with your skin and a story the Watch is already telling wrong in your favor. No coin, more heat, and a knock or two the infirmary would call educational." };
}

export function doDeed(
  s: GameState,
  id: string,
): { state: GameState; note: string } {
  const deed = GOOD_DEEDS.find((d) => d.id === id);
  if (!deed) return { state: s, note: "No such work." };
  const last = s.undertakings[id] ?? -99;
  if (s.day - last < deed.cooldown)
    return { state: s, note: "Goodness, repeated on schedule, starts to read as advertising. Let this one settle into the harbor's memory first." };
  if (s.gold < deed.cost)
    return { state: s, note: `It costs ${deed.cost} gold to do properly. Charity at half-measure is just theater with worse catering.` };
  let cur: GameState = { ...s, undertakings: { ...s.undertakings, [id]: s.day } };
  const effectsById: Record<string, Parameters<typeof applyEffects>[1]> = {
    feed_docks: { gold: -deed.cost, karma: 8, reputation: 4, factions: { docks: 5 }, worldNote: "The Warden fed the dock rows out of their own purse — bread, broth, no sermon. Crane crews remember being fed the way they remember being paid: exactly." },
    ransom_debtor: { gold: -deed.cost, karma: 7, reputation: 3, factions: { ledger: -3, temple: 3 }, worldNote: "A stranger's page was bought out of the Pale Ledger's book and burned in the square. One family in Vesskar breathes differently tonight. The Ledger has priced the insult to the copper." },
    fund_infirmary: { gold: -deed.cost, karma: 6, reputation: 3, factions: { temple: 6 }, npcs: { anselm: 8 }, worldNote: "Anselm's infirmary runs a season on the Warden's coin — bandages, fever-bark, a second pair of hands. The sick poor are treated in the Warden's name, and the harbor's arithmetic on that name is changing." },
    bell_scholarship: { gold: -deed.cost, karma: 5, reputation: 5, factions: { temple: 4 }, npcs: { pip: 6, ana: 5 }, worldNote: "Gutter children are learning letters on the Warden's endowment. It will be twenty years before Vesskar knows what it bought. The children know already." },
    endow_widows: { gold: -deed.cost, karma: 6, reputation: 4, factions: { temple: 4, docks: 2 }, worldNote: "The harbor's widows had their rent settled quietly, through the Temple, no names attached — which is why everyone knows by Friday. Quiet goodness is the loudest kind, in the end." },
  };
  const applied = applyEffects(cur, effectsById[id] ?? { gold: -deed.cost, karma: 5 });
  cur = pushNews(
    applied.state,
    "The Warden's Open Hand",
    `${deed.name} — done properly, at full cost, and (the Crier confirms) without a speech. Vesskar has seen generosity used as a flag before. It has also, occasionally, seen the real thing, and the wards are arguing about which this is, which is how the real thing always starts.`,
    "for",
    "warden",
  );
  return { state: cur, note: `${deed.name}: done, and done properly. The harbor's memory for fed people and freed debtors is longer than its memory for speeches.` };
}

// ---------------- Heists: planned, crewed, struck ----------------

export interface HeistDef {
  id: string;
  name: string;
  detail: string;
  goldMin: number;
  goldMax: number;
  heat: number;
  karma: number;
}

export const HEISTS: HeistDef[] = [
  {
    id: "ledger_vault",
    name: "The Pale Ledger's night vault",
    detail: "Where the day's collections sleep before they're booked. Clerks, a bell-wire, a door that has never been opened from outside. The Creditor insures it with fear, which is not a lock.",
    goldMin: 150, goldMax: 260, heat: 30, karma: -12,
  },
  {
    id: "guild_strongroom",
    name: "The Guild's strongroom, Counting-House Row",
    detail: "Factorial reserves in a room built like a sermon against theft. Harrow's grandfather laid the stones. Harrow's pride maintains them. Pride is also not a lock.",
    goldMin: 120, goldMax: 220, heat: 26, karma: -10,
  },
  {
    id: "temple_plate",
    name: "The Bell Temple's offering vault",
    detail: "A generation of offerings — coin, plate, and one famous emerald — under the floor the bell hears everything through. Sacrilege with a business plan.",
    goldMin: 90, goldMax: 180, heat: 24, karma: -15,
  },
];

export function startHeist(
  s: GameState,
  targetId: string,
): { state: GameState; note: string } {
  const def = HEISTS.find((h) => h.id === targetId);
  if (!def) return { state: s, note: "No such mark." };
  if (s.heist) return { state: s, note: "One heist at a time. A crew stretched across two marks is a crew informing on itself." };
  if (s.allies.length + s.clan.length < 1)
    return { state: s, note: "A heist is not a solo trade. You need at least one sworn soul — an ally or clan — before the casing means anything." };
  return {
    state: {
      ...s,
      heist: { target: targetId, stage: 0, crew: [] },
      undertakings: { ...s.undertakings, heist_case_day: s.day },
    },
    note: `You walk ${def.name.toLowerCase()} the way a customer would, and then the way a thief would: doors, bells, shift changes, the watchman's cough. Cased. Tomorrow, cut your crew in — heists are built in days, not impulses.`,
  };
}

export function heistCrew(
  s: GameState,
  crew: string[],
): { state: GameState; note: string } {
  if (!s.heist || s.heist.stage !== 0) return { state: s, note: "There is no cased mark waiting for a crew." };
  if ((s.undertakings["heist_case_day"] ?? -99) >= s.day)
    return { state: s, note: "Not the same day you cased it. Haste is how crews end up as cautionary tales told by other crews." };
  const valid = crew.filter(
    (id) => s.allies.includes(id as NpcId) || s.clan.includes(id as NpcId),
  );
  if (valid.length < 1) return { state: s, note: "Name at least one sworn soul to cut in. The vault will not open for good intentions." };
  return {
    state: {
      ...s,
      heist: { ...s.heist, stage: 1, crew: valid },
      undertakings: { ...s.undertakings, heist_crew_day: s.day },
    },
    note: `Cut in: ${valid.map((id) => nameOf(s, id)).join(", ")}. Shares agreed, signals agreed, and the rule said out loud so nobody can misremember it: nobody talks, ever, whatever it costs. Strike tomorrow or after — not tonight.`,
  };
}

export function heistStrike(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; note: string } {
  if (!s.heist || s.heist.stage !== 1) return { state: s, note: "No crewed mark is waiting to be struck." };
  if ((s.undertakings["heist_crew_day"] ?? -99) >= s.day)
    return { state: s, note: "Not the night you cut them in. Let them sleep on it — crews that sleep on a plan keep it; crews that rush it become it." };
  const def = HEISTS.find((h) => h.id === s.heist!.target)!;
  const crewSkill =
    s.heist.crew.reduce((n, id) => n + (NPC_SKILL[id] ?? 40), 0) /
    Math.max(1, s.heist.crew.length);
  // The Warden's own training rides along: aim steadies the strike,
  // and a crew whose Warden shoots first starts the loud part ahead.
  const combat = combatProfile(s);
  const chance = clamp(
    0.4 + crewSkill / 300 + combat.shot / 350 - s.fatigue / 600 +
      (combat.firstStrike ? 0.03 : 0),
    0.1,
    0.85,
  );
  let cur: GameState = { ...s, heist: null };
  if (rand() < chance) {
    const take = def.goldMin + Math.floor(rand() * (def.goldMax - def.goldMin + 1));
    const share = Math.floor(take / (s.heist.crew.length + 2));
    const loyalty: Record<string, number> = {};
    for (const id of s.heist.crew) loyalty[id] = 6;
    const applied = applyEffects(cur, {
      gold: take - share * s.heist.crew.length,
      heat: def.heat,
      karma: def.karma,
      loyalty,
      flags: ["heist_pulled"],
      worldNote: `${def.name} was opened in the night like a letter. By dawn the whole harbor knew the shape of the hole and nothing else — which is what a perfect heist is: a rumor with money missing.`,
    });
    cur = { ...applied.state, rankScore: applied.state.rankScore + 12 };
    cur = pushNews(
      cur,
      "The Harbor's Boldest Night in Years",
      `${def.name} — taken, clean, in the small hours, by persons unknown who left the bell-wire singing and the door's pride in pieces on the floor. ${take} gold, gone like weather. The Crier's position is that Vesskar has not seen work like this in a generation. The Watch's position is unprintable.`,
      "plain",
      "harbor",
    );
    return { state: cur, note: `It went like water: ${take} gold out, shares paid (${share} to each of the crew), the harbor none the wiser and entirely the wiser. Heat +${def.heat} — a hole that size has a shape, and the Watch is measuring everything against it.` };
  }
  // Failure.
  const loyalty: Record<string, number> = {};
  for (const id of s.heist.crew) loyalty[id] = -10;
  if (rand() < 0.45) {
    const applied = applyEffects(cur, { heat: def.heat + 12, karma: def.karma, loyalty });
    cur = { ...applied.state, arrestPending: true };
    cur = pushNews(
      cur,
      "The Net Closes on the Seal",
      `${def.name} was a trap wearing a vault's clothes — or the crew was sold; the Crier prints both theories and believes the uglier one. The Warden was taken at the door. What the harbor does with a Warden in irons is the oldest show it has.`,
      "against",
      "warden",
    );
    return { state: cur, note: "The door was watched. The bell-wire sang. You are taken at the threshold with your crew scattering into the alleys you cased so carefully — somebody talked, or somebody always watches that door, and either way the trial comes next." };
  }
  const applied = applyEffects(cur, { heat: def.heat + 8, karma: def.karma, health: -violenceTaken(10, s.skills), loyalty });
  cur = pushNews(
    applied.state,
    "A Vault Holds — Barely, and Bloodily",
    `${def.name} kept its secrets last night at the cost of broken locks, a wounded watchman, and a trail the Watch is following with unusual confidence. No gold moved. A great deal of heat did.`,
    "against",
    "warden",
  );
  return { state: cur, note: "It held. You got your crew out and yourself out — most of yourself — and left the vault unopened and the harbor wide awake. No coin, real heat, and a crew whose loyalty took the knock it deserved." };
}

// ---------------- Hits: contracts on lives ----------------

/** What a life costs, priced the way Fen would: skill is expensive
 *  to kill, and so is protection. */
export function hitPrice(s: GameState, targetId: string): number {
  const skill = NPC_SKILL[targetId] ?? 45;
  return 30 + Math.round(skill * 0.9) + (targetId === s.villainId ? 40 : 0);
}

export function placeHit(
  s: GameState,
  targetId: string,
): { state: GameState; note: string } {
  if (s.reputation < 55 && rankOf(s).level < 3)
    return { state: s, note: "Nobody with the hands for this work will take a contract from a name the harbor hasn't learned to weigh. Reputation 55 — or a Boss's rank — before the market in quiet deaths will even listen." };
  if (s.dead.includes(targetId as NpcId))
    return { state: s, note: "The dead are beyond contracts. Whatever else they owe, it isn't collectible in that coin." };
  if (s.hits.some((h) => h.target === targetId))
    return { state: s, note: "A contract is already out on that name. Two hunters on one mark is how both end up as the story." };
  const price = hitPrice(s, targetId);
  if (s.gold < price)
    return { state: s, note: `The price on ${nameOf(s, targetId)} is ${price} gold — skill and protection priced honestly. You don't carry it. The market does not extend credit; that is rather the point of the market.` };
  const applied = applyEffects(s, { gold: -price, karma: -6, flags: ["hit_placed"] });
  const hit: HitContract = {
    id: `hit_${s.day}_${s.hits.length}_${targetId}`,
    target: targetId,
    by: "warden",
    price,
    placedDay: s.day,
  };
  return {
    state: { ...applied.state, hits: [...applied.state.hits, hit] },
    note: `It is done the way these things are done: a name spoken once in a place that forgets professionally, ${price} gold changing hands without touching them. No paper. No witness who will stay bought in both directions. The harbor will take some days to arrange it — skilled people are careful people — and if it surfaces, it surfaces on you.`,
  };
}

// ---------------- Dead men's schemes ----------------

export const CONTINGENCY_COST: Record<Contingency["kind"], number> = {
  killer: 20,
  evidence: 12,
  bounty: 15,
};

export function setWardenContingency(
  s: GameState,
  executor: string,
  kind: Contingency["kind"],
  suspect: string,
): { state: GameState; note: string } {
  if (s.contingencies.some((c) => c.owner === "warden" && !c.fired))
    return { state: s, note: "One insurance is enough. Two makes the harbor wonder what you're planning to die of." };
  if (!s.allies.includes(executor as NpcId) && !s.clan.includes(executor as NpcId))
    return { state: s, note: "A dead man's scheme needs a living hand you trust with the worst errand there is. Swear an ally or recruit clan first — then ask them to hold your revenge in trust." };
  const cost = CONTINGENCY_COST[kind];
  if (s.gold < cost)
    return { state: s, note: `Arranging it properly costs ${cost} gold — sealed letters, a paid retainer, copies in two hands. Death insurance, like the other kind, is not sold on credit.` };
  const applied = applyEffects(s, { gold: -cost });
  const c: Contingency = {
    id: `cont_warden_${s.day}`,
    owner: "warden",
    executor,
    kind,
    suspect: suspect || "whoever",
    setDay: s.day,
    fired: false,
  };
  return {
    state: { ...applied.state, contingencies: [...applied.state.contingencies, c] },
    note:
      kind === "killer"
        ? `${nameOf(s, executor)} takes the sealed instruction without opening it, the harbor way: 'If your hand is the one that ends me,' you say, 'theirs ends it back.' They hold it like a drawn knife — carefully, and pointed away. If you fall, your heir inherits a world where your killer is already sentenced.`
        : kind === "evidence"
          ? `Copies of everything — routes, names, the things only you and your killer would know — are sealed with ${nameOf(s, executor)} and a second hand you don't name even here. If you die by violence, the packet goes to a judge with your handwriting on the outside. Somebody in Vesskar now sleeps worse, without knowing why.`
          : `A bounty, written in trust with ${nameOf(s, executor)}: coin held against the day you're killed, payable for your killer's head. It will outlive you. That is the entire point of it, and everyone who hears the rumor will do the arithmetic about crossing you.`,
  };
}

/** Fire every contingency whose owner has died and whose aim matches
 *  the hand that did it. Returns notes for the dawn report. */
function fireContingencies(
  cur: GameState,
  rand: () => number,
  notes: string[],
): GameState {
  for (const c of [...cur.contingencies]) {
    if (c.fired) continue;
    if (c.owner === "warden") {
      // The Warden's own insurance pays out in the heir's world: once a
      // successor holds the seal, the dead Warden's arrangements wake.
      if (!cur.heirOf) continue;
      const target = c.suspect !== "whoever" ? c.suspect : "";
      cur = { ...cur, contingencies: cur.contingencies.map((x) => (x.id === c.id ? { ...x, fired: true } : x)) };
      if (c.kind === "evidence" && target && !cur.dead.includes(target as NpcId)) {
        const applied = applyEffects(cur, { npcs: { [target]: -15 } });
        cur = applied.state;
        notes.push(`A sealed packet reached a judge this morning, in your parent's hand: evidence, copies, and a name — ${nameOf(cur, target)}. The dead Warden's insurance has paid its first claim, and the harbor is watching the named one discover it.`);
      } else if (target && !cur.dead.includes(target as NpcId)) {
        cur = {
          ...cur,
          hits: [...cur.hits, { id: `hit_cont_${cur.day}_${target}`, target, by: "a dead Warden's arrangement", price: 60, placedDay: cur.day }],
        };
        notes.push(`Your parent's dead hand has moved: a ${c.kind === "bounty" ? "bounty written in trust" : "paid arrangement"} now stands against ${nameOf(cur, target)}. The harbor calls it insurance. The named one will call it something else.`);
      } else {
        notes.push("Your parent's dead hand moved in the night — letters burned, a retainer released, an arrangement closed with nobody left alive to aim it at. Even insurance expires.");
      }
      continue;
    }
    if (!cur.dead.includes(c.owner as NpcId)) continue;
    const record = [...cur.deaths].reverse().find((d) => d.npcId === c.owner);
    const killer = record?.by ?? "";
    const aimed =
      c.suspect === "whoever" || c.suspect === "" || c.suspect === killer;
    cur = { ...cur, contingencies: cur.contingencies.map((x) => (x.id === c.id ? { ...x, fired: true } : x)) };
    if (!aimed || !killer) {
      notes.push(`${nameOf(cur, c.owner)} had arranged something against the wrong death — a sealed scheme, opened by their executor, aimed at a hand that never struck. The harbor respects the preparation and learns nothing from it. This time.`);
      continue;
    }
    if (c.kind === "evidence") {
      if (killer === "warden") {
        const applied = applyEffects(cur, { heat: 22 });
        cur = {
          ...applied.state,
          record: [...applied.state.record, { day: cur.day, text: `Posthumous evidence delivered against the Warden in the matter of ${nameOf(cur, c.owner)} — a dead man's packet, opened by prearrangement.` }],
        };
        notes.push(`${nameOf(cur, c.owner)} insured their death the smart way: a sealed packet of evidence, delivered to a judge by prearrangement the moment they died. The Watch's book on you just grew by a chapter — killing a careful person is never the end of them.`);
      } else if (!cur.dead.includes(killer as NpcId)) {
        const applied = applyEffects(cur, { npcs: { [killer]: -12 } });
        cur = applied.state;
        notes.push(`A dead man's packet has reached a judge: ${nameOf(cur, c.owner)}, killed by ${nameOf(cur, killer)}, had insured the fact in advance — evidence, sealed and witnessed. The killer's name is in a court's hands now. The harbor's careful people are nodding.`);
      }
    } else if (c.kind === "bounty") {
      if (killer !== "warden" && !cur.dead.includes(killer as NpcId)) {
        cur = {
          ...cur,
          hits: [...cur.hits, { id: `hit_dead_${cur.day}_${killer}`, target: killer, by: `${nameOf(cur, c.owner)}'s estate`, price: 55, placedDay: cur.day }],
        };
        notes.push(`${nameOf(cur, c.owner)} is dead — and a bounty they wrote in life has just been posted against ${nameOf(cur, killer)}, payable by their estate. In Vesskar, revenge is a financial instrument.`);
      } else if (killer === "warden") {
        cur = {
          ...cur,
          hits: [...cur.hits, { id: `hit_dead_${cur.day}_warden`, target: "warden", by: `${nameOf(cur, c.owner)}'s estate`, price: 55, placedDay: cur.day }],
        };
        notes.push(`${nameOf(cur, c.owner)} is dead by your hand — and they had insured exactly that. A bounty from their estate now stands against the Warden, posted quietly, payable in full. Somebody is already doing the arithmetic.`);
      }
    } else {
      // killer: a paid hand answers in kind.
      if (killer === "warden") {
        notes.push(`A dead man's arrangement reached for you in the night — ${nameOf(cur, c.owner)} had paid for exactly this. What happens next is in the dawn report, and in your blood.`);
        cur = { ...cur, flags: [...cur.flags, `dead_mans_hand_${c.owner}`] };
      } else if (!cur.dead.includes(killer as NpcId) && rand() < 0.75) {
        const killed = applyEffects(cur, {
          kill: killer as NpcId,
          killCause: `Killed by a dead man's arrangement — ${nameOf(cur, c.owner)} had insured their own murder, in advance, in writing`,
          killBy: "a dead man's arrangement",
        });
        cur = processVillain(killed.state);
        notes.push(`The harbor wakes to an arithmetic it loves: ${nameOf(cur, killer)} killed ${nameOf(cur, c.owner)} — and ${nameOf(cur, c.owner)} had *insured* it. A paid hand, retained in advance, has collected the debt in kind. Killing the careful is a loan, and it comes due.`);
      } else {
        notes.push(`A dead man's paid hand tried for ${nameOf(cur, killer)} in the night and missed — ${nameOf(cur, c.owner)}'s insurance, spent on a rumor and a scar. The harbor is telling it as a comedy. The target is not laughing.`);
      }
    }
  }
  return cur;
}

// ---------------- Gifts, both ways ----------------

const GIFT_GOODS: Partial<Record<NpcId, string>> = {
  anselm: "fever_bark",
  ines: "harbor_tonic",
  nessa: "gull_feast",
  bram: "dock_meal",
  kasper: "lockpick_set",
  sella: "ledger_charm",
  tomas: "lantern_oil",
  odessa: "sorrow_candle",
};

export function giveToAlly(
  s: GameState,
  npcId: string,
  gift: { gold?: number; itemId?: string },
): { state: GameState; note: string } {
  if (!s.allies.includes(npcId as NpcId))
    return { state: s, note: "Gifts are for the sworn. Bind them to your service first — then generosity has somewhere to land." };
  const name = nameOf(s, npcId);
  if (gift.gold && gift.gold > 0) {
    const amt = Math.min(gift.gold, s.gold);
    if (amt <= 0) return { state: s, note: "Your purse is empty. Generosity, like everything else in Vesskar, is audited." };
    const applied = applyEffects(s, { gold: -amt, npcs: { [npcId]: 4 }, loyalty: { [npcId]: 7 } });
    return { state: applied.state, note: `${amt} gold to ${name}, freely given and named as a gift — not wages, not a bribe. In Vesskar the distinction is everything, and ${name.split(" ")[0]} heard it. Loyalty is a garden; coin, used rightly, is water.` };
  }
  if (gift.itemId) {
    if ((s.inventory[gift.itemId] ?? 0) < 1)
      return { state: s, note: "You don't carry that to give." };
    const applied = applyEffects(s, {
      items: { [gift.itemId]: -1 },
      npcs: { [npcId]: 3 },
      loyalty: { [npcId]: 6 },
    });
    return { state: applied.state, note: `Given to ${name}, from your own stores. A gift carried on your own back lands differently than one sent — ${name.split(" ")[0]} will remember whose hands it came from.` };
  }
  return { state: s, note: "Choose something to give." };
}

// ---------------- At home: the straying heart ----------------

const STRAY_PRONE = new Set(["mara", "corin", "yara", "lace", "fen", "rook", "kasper"]);
const STRAY_FAITHFUL = new Set(["isolde", "anselm", "bram", "odessa", "verity", "tomas"]);

export function confrontPartner(
  s: GameState,
  choice: "forgive" | "end" | "name",
): { state: GameState; note: string } {
  if (!s.partnerStrayed || !s.partnerId)
    return { state: s, note: "There is nothing on the table to confront. Whatever the harbor whispers, your house is — as far as you know — your house." };
  const other = s.flags.find((f) => f.startsWith("stray_with_"))?.slice("stray_with_".length) ?? "";
  const partner = s.partnerName;
  const isCast = CAST.some((c) => c.id === s.partnerId);
  if (choice === "name") {
    const otherName = other ? nameOf(s, other) : "someone whose name the harbor is keeping for a worse day";
    const cassianNote =
      other === "cassian"
        ? " Sit with that a moment. Of everyone in Vesskar, your partner's straying led to the one man who collects people the way other men collect debts — and he let you find out. Ask yourself what he gains by your knowing. Ask it slowly."
        : "";
    return {
      state: { ...s, flags: [...s.flags, "stray_named"] },
      note: `The name, when it comes, is ${otherName}.${cassianNote} A name is a tool: it can cut the one who gave it, the one who carries it, or the one who hears it. Choose which, in the other buttons, with your eyes open.`,
    };
  }
  if (choice === "forgive") {
    let cur = s;
    if (isCast) {
      const applied = applyEffects(cur, { npcs: { [s.partnerId]: -8 } });
      cur = applied.state;
    } else {
      cur = { ...cur, partnerMood: Math.max(-100, cur.partnerMood - 15) };
    }
    cur = {
      ...cur,
      partnerStrayed: false,
      flags: [...cur.flags, "stray_forgiven"],
    };
    cur = addJournal(
      cur,
      "Forgiven, which is not forgotten",
      `${partner} strayed, and I have chosen — chosen, with the whole harbor's menu of revenges in front of me — to keep this house standing. Forgiveness in Vesskar is not softness. It is a debt restructured: everything continues, and nothing is quite at the old rate again. We both know it. That knowing is the marriage now.`,
    );
    return { state: cur, note: `Forgiven — out loud, once, in the room where it happened, the harbor way: no scene for the street, no mercy performed for an audience. ${partner} carries it the way the forgiven do, which is forever and carefully. The house stands. The rate has changed.` };
  }
  // End it.
  let cur = s;
  if (isCast) {
    const applied = applyEffects(cur, {
      npcs: { [s.partnerId]: -25 },
      reputation: -2,
      worldNote: `The Warden's house has divided — ${partner} is gone from it, and the harbor, which keeps everyone's accounts, has opened a new page for both of them.`,
    });
    cur = applied.state;
  } else {
    cur = { ...cur, partnerMood: -60 };
  }
  cur = {
    ...cur,
    partnerId: "",
    partnerName: "",
    married: false,
    partnerStrayed: false,
    flags: [...cur.flags, `house_divided_${s.partnerId.replace(":", "_")}`],
  };
  cur = pushNews(
    cur,
    "A House Divided at the Top of the Harbor",
    `The Warden's partnership with ${partner} is over — ended at home, where it lived, and announced nowhere, which is why it is in this newspaper. The children, if any, stay with the seal. The harbor's sympathy is divided exactly the way the harbor's sympathies always are: by interest.`,
    "plain",
    "warden",
  );
  cur = addJournal(
    cur,
    "The house, divided",
    `It is done. ${partner} is gone from my house and my name is gone from theirs, and the harbor will tell it in whichever key sells. What I keep: the children, the seal, and the certain knowledge of what my neglect — or my luck — cost. A Warden's heart is also a jurisdiction. I governed it badly. Entered, so I govern it better, or not at all.`,
  );
  return { state: cur, note: `Ended. ${partner} leaves your house with their own things and the harbor's whole attention, and the door closes on a chapter neither of you gets to edit. The children stay with the seal. What grows between you now is the harbor's other crop: a feud, or a distance, depending on what you both do next.` };
}

// ---------------- The shadow story: Cassian, behind the villain ----------------

/** The clues, in the order a patient Warden might earn them. Every
 *  one is a fact with a history: names, dates, and paper that exists
 *  somewhere in Vesskar and agrees with every other clue. The spine
 *  (the user's canon, round nineteen): President Elias Wren — the
 *  Founder — was elected to the harbor's first presidency and built
 *  the Karma Census to do good: to deter crime and keep the peace.
 *  He died in his sleep, early and unexplained, and the official
 *  word was "his heart". His son Edmund took the Census, bent it
 *  toward control, ruled for years, retired, and built the shadow
 *  government in its back rooms — war experiments, and a deeper
 *  grip on the score, because whoever holds the score decides what
 *  is right and what is wrong. Edmund died in his work. His son —
 *  the quiet man — took the information, refused the inheritance,
 *  and walked away from the house that made him. What the harbor
 *  whispers about the Founder's death is NEVER stated in this game:
 *  it is hinted, in cups and bottles and unfinished sentences, and
 *  both men who could have answered for it are dead. It is a piece
 *  of world truth to piece together — nothing more, and no less. */
export const SHADOW_CLUES: { id: string; title: string; text: string }[] = [
  {
    id: "bell_cannons",
    title: "The bell was cast from a Creditor's cannons",
    text: "The Temple's founding record, kept by the bell-keepers since the Drowning War: when the war ended, the harbor melted the guns of Auberon Kell — the first Creditor, founder of the Pale Ledger — and cast the great bell from them. Kell drowned the same winter, with the Ledger's first book on his ship. The book in the counting-house today is a copy, rendered fair by a clerk of the Census's first office. Everyone knows this. Nobody asks why a Census clerk was copying a creditor's book — or which great house the clerk belonged to, in the years when the Census was still one family's front room.",
  },
  {
    id: "copyist_hand",
    title: "The copyist signed himself E. Wren",
    text: "The Temple keeps the copyist's receipt, because the Temple keeps everything: 'Received, the wreck of the first book, to be rendered fair — E. Wren, clerk of the Census.' The hand is small, exact, and patient. You have seen that hand since — on Census margins thirty years apart, and on a note left after tea last week. Hands do not stay the same for thirty years. Unless the hand is not a man's but a house's: the Wren hand is a discipline, taught at the father's desk, letter by letter, until a son's writing cannot be told from the father's. The receipt is the son's. The margins are the son's. The note after tea is the grandson's — no. The note after tea is the great-grandson's, and he was taught at the same desk.",
  },
  {
    id: "fever_register",
    title: "The Fever Winter burial register",
    text: "During the Fever Winter, nineteen years ago, a young man named Wren carried soup to houses the Guild had written off — every one of them a house on his father's private list, the scored and the watched — and witnessed fourteen burials. The register is in the Temple vault. The witness signature, fourteen times: C. Wren, in the house's small exact hand. He tells the soup story about himself, in the first person, when he tells it at all. What he has never once said is whose list he was carrying. He was seventeen. Boys of that house did as the desk required.",
  },
  {
    id: "kell_blood",
    title: "A parish line: the Founder's blood",
    text: "The parish book and the Census's own genealogy leaf agree, which in Vesskar is what truth looks like: Elias Wren, elected the harbor's first President, founder of the Karma Census — his son Edmund, baptized in the same hand that would later copy the Ledger's first book — and Edmund's son, baptized Cassian Wren in the Fever Winter's decade. The quiet man is the Founder's great-grandson and the shadow founder's son: the blood of the man who built the score to keep the harbor honest, and of the man who bent it to rule. Ask why a man with that name walks the harbor with no office, no house, and no errand anyone can name.",
  },
  {
    id: "refusal_letter",
    title: "The refusal, in his own hand",
    text: "When Edmund Wren died in his work, his executors offered his son the whole of it: the files' mastery, the seat behind the Council, the houses, the gold, the Ward's keys — the inheritance entire, set out in the Guild's archive in an offer that survives. So does the reply, one line, in the small exact hand: 'I take the knowledge. The rest can keep his name, and drown with it.' He took the information — every file, every secret, every name the shadow had gathered in thirty years — and refused everything else. The government has been trying to work out, ever since, which half of that sentence should frighten it more.",
  },
  {
    id: "vex_first_loan",
    title: "Vex Halloran's first loan had a silent partner",
    text: "Vex Halloran built the modern Ledger on one loan, in his hungry years, from a backer whose name never appears in the book he keeps. The original note is not in the counting-house. It is in the Temple vault, lodged there by the backer's own office as 'papers too dangerous to keep at home.' The backer's signature: E. Wren — the shadow's founder, buying himself a creditor the way other men buy a dog. The note passed, with all the shadow's files, to the backer's son. The Creditor does not know who holds his making. The man who holds it has never once reminded him. That is not mercy. That is a man keeping a tool oiled.",
  },
  {
    id: "charter_page",
    title: "The charter's missing last page",
    text: "The Census's founding charter, as the Council keeps it, ends mid-argument — the binding is cut, cleanly, the way a page is removed by someone with time and a sharp knife. A copy of the missing page survives in the Temple vault, in the Founder's own hand, and it is one sentence long: 'Score the deed. Never damn the man. The day the score becomes the man, burn this book.' The page was cut out within a year of the Founder's death. The son's Census has run without it ever since. The file notes one more thing, in a clerk's careful hand: the quiet man has asked after the original of that page twice in nineteen years. For him, that is shouting.",
  },
  {
    id: "true_name",
    title: "His weakness: the one page that names him heir",
    text: "Among the shadow founder's papers — the ones his son took, and the ones he could not take, because the Temple held copies — there is a succession file: one page, in Edmund Wren's hand, naming his heir and successor-in-knowledge. 'Cassian Wren, my son.' It is the only document in the world that ties the quiet man to the shadow government in writing: not a rumor, not a pattern — a signature's worth of proof that the government's deepest secrets sit in one named man's head. File that page where records are kept, with the Founder's charter beside it, and the standstill ends in an afternoon: he becomes a man the government must answer for, and answer to, in daylight. He has spent his whole adult life making sure that page and that charter are never in the same room. Now count which rooms you have been in.",
  },
  {
    id: "founder_book",
    title: "The Founder's house-book (from discovered kin)",
    text: "Your kin by the Founder's household keeps the steward's day-book still: stores, wages, the lamps' oil — and the last entry the steward ever wrote, the night President Wren died. 'The master took his nightcap in the study, from the bottle his son sent up at Michaelmas, and said it tasted of the orchard — bitter, the way the late apples are. He did not finish his letter. The physician wrote his heart upon the certificate before the candle was out. The bottle was washed and put back in the cellar before morning, the way bottles are.' The steward never wrote whose hand carried the bottle up the stairs. In all the years of the harbor retelling that night, no one has ever written it. Some pages of Vesskar's history are blank because everyone who could have filled them chose, very carefully, not to.",
  },
  {
    id: "three_favors",
    title: "The pattern of the favors",
    text: "It is checkable, which is what makes it frightening: every Warden, factor, and captain who took three kindnesses from the quiet man later did exactly one thing against their own interest that served him — a loan forgiven, a door left open, a name spoken in the wrong room. None of them remember deciding to. You have taken his favors too, or refused them. Count what you did afterward. Count carefully. He is.",
  },
];

export const clueById = (id: string) =>
  SHADOW_CLUES.find((c) => c.id === id);

export function grantClue(
  s: GameState,
  id: string,
): { state: GameState; note: string } | null {
  const clue = clueById(id);
  if (!clue || s.shadow.clues.includes(id)) return null;
  return {
    state: { ...s, shadow: { ...s.shadow, clues: [...s.shadow.clues, id] } },
    note: `A fact, earned: ${quietRedact(clue.title, s)}. It is written up in the Deep Game panel, under the shadow — where it will keep, and agree with the others, and wait.`,
  };
}

/** Confront the quiet man with what the Warden knows. It takes five
 *  facts to make him listen and eight to make him leave — his true
 *  name among them. Anything less, and the weather closes over you. */
export function confrontCassian(
  s: GameState,
): { state: GameState; note: string } {
  if (s.shadow.confronted)
    return { state: s, note: "It is done, whichever way it went. The harbor keeps the result; so does he." };
  const clues = s.shadow.clues.length;
  if (clues < 5)
    return { state: s, note: "You do not yet know enough to say it where it would bind. Five facts, at least — with dates and paper behind them — before the weather can be named to its face. Rumors are just wind. He is very good at wind." };
  let cur: GameState = { ...s, shadow: { ...s.shadow, confronted: true } };
  const strong = clues >= 8 && s.shadow.clues.includes("true_name");
  if (strong) {
    const applied = applyEffects(cur, {
      factions: { ledger: -10 },
      npcs: { cassian: -40 },
      reputation: 4,
      flags: ["shadow_unmasked"],
      worldNote: "Something has changed in the harbor's weather: the quiet man has been *named* — fully, truly, in a room where records are kept — and for the first time in living memory, Cassian Wren left a room before the person he was visiting did.",
    });
    cur = pushNews(
      applied.state,
      "The Quiet Man, Named",
      "It happened in a room with a clerk present, which is the only kind of room where it counts: the Warden spoke a name — a Founder's name, a shadow's name, a *written* name — and laid a charter beside it, and the harbor's weather stopped. Cassian Wren, who has arranged a lifetime of other people's endings from behind his family's two governments, stood in the harbor's record as a man: the Founder's great-grandson, the shadow founder's son, and a target, all three at once. He was courteous. He was, witnesses agree, pale. The Pale Ledger's stock in every sense has fallen by morning.",
      "for",
      "warden",
    );
    cur = addJournal(
      cur,
      "I named the weather",
      "I said his name where records are kept — Cassian Wren, great-grandson of the President who built the Census to keep this harbor honest, son of the man who bent it into a leash — and watched a lifetime of patience discover what it is to be a person in a room. He did not threaten me. He thanked me, the way you'd thank a surgeon. Then he left my city to rearrange itself, and for the first time since I took the seal, I believe the strings I can't see are fewer than the ones I can.",
    );
    return { state: cur, note: "You name him — truly, fully, with the charter's page laid beside the name, in a room where a clerk writes it down. For one held breath, the weather is just a man: an heir who refused the inheritance, a holder of secrets who never sold the biggest one, a name that binds him by his own house's oldest law — what is written cannot be unwritten. He thanks you like a surgeon. Then he goes — and the Pale Ledger, its hidden creditor's son unmasked, is worth ten points less of fear by morning. You have not killed him. You have done the thing he spent his whole life preventing: you have made him *findable*." };
  }
  const applied = applyEffects(cur, {
    reputation: -6,
    npcs: { cassian: 10 },
    flags: ["shadow_turned"],
    worldNote: "The Warden accused the quiet man of everything, in public, with half a case — and he, courteous as spring rain, dismantled it fact by fact until the room was sorry for him. The harbor has updated its opinion of accusers.",
  });
  cur = pushNews(
    applied.state,
    "The Warden Accuses the Weather",
    "A confrontation, half-built and wholly public: the Warden accused the quiet man of being a manipulator before witnesses, and he — patient, precise, almost gentle — took the case apart fact by fact, thanked the Warden for the parts that were true, and asked after their family. The Crier's verdict, and the harbor's: a Warden who swings at weather should bring more than a breeze of evidence.",
    "against",
    "warden",
  );
  return { state: cur, note: "You say it with five facts where eight were needed — and he is *grateful*, which is the worst part. Fact by fact he agrees, corrects, contextualizes, until your accusation stands revealed as a rumor with good posture, and the room's sympathy has quietly changed sides. 'You are closer than anyone has come,' he says, at the door, 'since my father died. Do keep counting.' The strings you can feel are not the only ones. You will need his true name, and the paper that binds it. Both exist. He knows you know. The game is now, officially, mutual." };
}

// ---------------- Kin: the family branches ----------------

const KIN_DISCOVERIES: Omit<KinRecord, "id" | "foundDay" | "alive" | "inherited">[] = [
  {
    name: "Maren Voss",
    relation: "your mother's cousin's daughter — kin by the harbor's reckoning, and by the parish book's",
    note: "A tide-clerk on the Veil Steps who has been stamping your papers for a year without either of you knowing. She laughed for a full minute when the parish book proved it, then cried for one. Family, in Vesskar, arrives like weather: unannounced and already overhead.",
    ageYears: 34, wealthy: false,
  },
  {
    name: "Old Petter Kell",
    relation: "a cousin of your line by the Founder's household — his grandfather kept President Wren's house",
    note: "Keeps the steward's day-book from the Founder's house and a long memory. (He holds a page of the shadow's history, and gives it to kin.)",
    ageYears: 78, wealthy: false,
  },
  {
    name: "Sister Blythe",
    relation: "your aunt by a marriage nobody recorded properly — the harbor's favorite kind of aunt",
    note: "A Temple sister with a smuggler's past and a confessor's memory. She knew your family's name before you said it, and has opinions about what it obliges you to.",
    ageYears: 57, wealthy: false,
  },
  {
    name: "Cato Reyes",
    relation: "kin to Tomas's line and — the parish book insists — to yours, by a dockside wedding in the famine year",
    note: "A crane foreman with eleven children and a laugh like a falling mast. If he is your cousin, half the Dockyards is your family, which the Dockyards have decided to treat as legally binding.",
    ageYears: 44, wealthy: false,
  },
  {
    name: "Widow Anselma Grey",
    relation: "your great-aunt by blood, whatever the Grey family's lawyers once argued",
    note: "Tammas Grey's sister, a moneylender's widow with a strongbox, no children, and a will she revises the way other people revise opinions. She is watching your career with an heir-shaped interest.",
    ageYears: 81, wealthy: true,
  },
  {
    name: "Juno Marchetti",
    relation: "a cousin from the Sun Coast side of the family — the branch that left and prospered",
    note: "A wine factor with a harbor house, a harbor cellar, and a genuine uncertainty about whether claiming the Warden as kin is an asset or a liability. She is doing the arithmetic in public, which in her family is a love language.",
    ageYears: 39, wealthy: true,
  },
];

// ---------------- The dawn: the world lives its own life ----------------

const BOLD_SOULS = new Set(["mara", "isolde", "vex", "rook", "yara", "harrow", "roan"]);
const TIMID_SOULS = new Set(["pip", "odessa", "bram", "ines", "ana"]);

/** A knife aimed at the Warden, resolved the harbor's way: a
 *  protector's body, an ally's reflexes, or the Warden's own blood. */
function wardenAttempt(
  cur: GameState,
  source: string,
  rand: () => number,
  notes: string[],
): GameState {
  const protectorChild = cur.children.find(
    (c) => c.alive && c.turned === "protector" && childAge(cur, c) >= ADULT_AGE,
  );
  const protectorAlly = cur.allies.find((a) => !cur.dead.includes(a));
  if (protectorChild && rand() < 0.5) {
    if (rand() < 0.2) {
      cur = {
        ...cur,
        children: cur.children.map((c) =>
          c.id === protectorChild.id ? { ...c, alive: false } : c,
        ),
        lineage: cur.lineage.map((l) =>
          l.id === protectorChild.id
            ? { ...l, diedDay: cur.day, note: `${l.note} Died standing between a blade and the Warden — their parent.` }
            : l,
        ),
      };
      notes.push(`A blade came for you in the dark — sent by ${source} — and ${protectorChild.name} stepped in front of it, the way you once stood for them, and did not get up. Your child is dead protecting you. The harbor will say their name at the bell. So will you, every day it rings.`);
      return cur;
    }
    const applied = applyEffects(cur, { health: -violenceTaken(6, cur.skills) });
    notes.push(`A blade came for you in the dark — sent by ${source}. ${protectorChild.name} was faster, and the night went home empty-handed and bleeding. Your child stood between you and it without being asked. That is what all the years were for.`);
    return applied.state;
  }
  if (protectorAlly && rand() < 0.4) {
    const applied = applyEffects(cur, {
      health: -violenceTaken(10, cur.skills),
      loyalty: { [protectorAlly]: 5 },
    });
    notes.push(`A blade came for you in the dark — sent by ${source}. ${nameOf(cur, protectorAlly)} took the worst of it turning it aside. You lived, again, on somebody else's reflexes — and they know it, and so do you.`);
    return applied.state;
  }
  if (combatProfile(cur).disarm && rand() < 0.25) {
    notes.push(`A blade came for you in the dark — sent by ${source} — and left in your hand, its owner vanishing over the rooftops with one empty fist and a story that will not improve their price. This is what the practice hours were for. All of them.`);
    return cur;
  }
  const dmg = violenceTaken(24 + Math.floor(rand() * 18), cur.skills);
  const applied = applyEffects(cur, { health: -dmg });
  cur = applied.state;
  if (cur.health <= 0) {
    cur = { ...cur, health: 0, flags: [...cur.flags, "mortal_wound"] };
    notes.push(`A blade came for you in the dark — sent by ${source} — and it was enough. You are bleeding out with the harbor going on outside, indifferent as weather. Unless hands reach you in time, this is the end of the Warden.`);
  } else {
    notes.push(`A blade came for you in the dark — sent by ${source}. You lived. It cost you blood and the last of your certainty that anywhere in Vesskar is safe. Nowhere is. That was always the price of the seal; tonight you paid an installment.`);
  }
  return cur;
}

const NPC_COUPLES: [string, string][] = [
  ["Nessa Crowe", "a tide-waiter of the Veil Steps"],
  ["Yara Flint", "a Lantern Fleet hand"],
  ["Ines Marlowe", "a Guild clerk"],
  ["Ana", "a rope-walk man"],
  ["Joren Pike", "a market gardener"],
];

/** Everything round eight settles when a new day dawns: the cast
 *  ages and sickens and dies in their beds; feelings drift toward
 *  what the Warden's deeds have earned; the bank counts its money;
 *  schemes fire and contracts settle; the wronged arrive on their
 *  own schedule; hearts stray at home; kin surface from the
 *  branching families; the Crier prints what happened, with slant;
 *  and underneath it all, a second story assembles itself out of
 *  facts. Returns the new state and the notices the player must see. */
export function processDawn8(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  let cur: GameState = s;
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  const migrating = s.news.length === 0 && s.day > 1;

  // Seed the cast's ages on first touch.
  if (Object.keys(cur.castAges).length === 0) {
    cur = { ...cur, castAges: { ...CAST_AGES } };
  }

  // The hearth clock: parenting done yesterday counts as tending home.
  if (Object.values(cur.familyActs).some((d) => d >= cur.day - 1)) {
    cur = { ...cur, lastHomeDay: cur.day };
  }

  // ---- Aging: a year every two dawns, for everyone ----
  {
    const ages: Partial<Record<NpcId, number>> = { ...cur.castAges };
    for (const c of CAST) {
      if (ages[c.id] !== undefined) ages[c.id] = Math.min(MAX_AGE, (ages[c.id] ?? 30) + 0.5);
    }
    cur = {
      ...cur,
      castAges: ages,
      wardenAge: Math.min(MAX_AGE, cur.wardenAge + 0.5),
      kin: cur.kin.map((k) => (k.alive ? { ...k, ageYears: Math.min(MAX_AGE, k.ageYears + 0.5) } : k)),
    };
  }

  // ---- Sickness walks the harbor ----
  {
    const sick: Partial<Record<NpcId, number>> = { ...cur.castSick };
    const healerCover =
      (!cur.dead.includes("anselm") && (cur.relationships.anselm ?? 0) >= 30) ||
      cur.playerClass === "sawbones";
    for (const c of CAST) {
      if (cur.dead.includes(c.id) || c.id === "cassian") continue;
      const age = cur.castAges[c.id] ?? CAST_AGES[c.id];
      if (sick[c.id] !== undefined) {
        // A sick dawn: recovery, or the fever's arithmetic.
        const deathChance =
          (ageDeathChance(age, true) * 0.5 + (age >= 65 ? 0.02 : 0.002)) *
          (healerCover ? 0.5 : 1);
        if (rand() < deathChance) {
          delete sick[c.id];
          cur = { ...cur, castSick: sick };
          const killed = applyEffects(cur, {
            kill: c.id,
            killCause: `Taken by sickness at ${Math.floor(age)} — the fever did what fevers do, and the harbor's healers were elsewhere, or late, or only human`,
          });
          cur = processVillain(killed.state);
          note(`${c.name} is dead — taken by sickness at ${Math.floor(age)}, in their own bed, with the harbor going on outside. Not every death in Vesskar has a hand behind it. Some have only a season.`);
          continue;
        }
        const left = (sick[c.id] ?? 1) - 1;
        if (left <= 0) delete sick[c.id];
        else sick[c.id] = left;
      } else {
        const catch_ =
          (age >= 60 ? 0.03 : 0.013) + (cur.weather === "storm" ? 0.01 : 0);
        if (rand() < catch_) {
          sick[c.id] = 2 + Math.floor(rand() * 3);
          if (age >= 60 || rand() < 0.3)
            note(`${c.name} has taken sick — the harbor fever, or something wearing its coat. At ${Math.floor(age)}, sickness is not weather; it is a negotiation. Anselm's people have been told. Whether it is enough is the next few dawns' business.`);
        }
      }
    }
    cur = { ...cur, castSick: sick };
    // The Warden's own body is not exempt.
    if (!cur.injuries.some((i) => i.id === "harbor_fever")) {
      const catchW = (cur.weather === "storm" ? 0.03 : 0.012) * (cur.playerClass === "sawbones" ? 0.5 : 1);
      if (rand() < catchW) {
        const applied = applyEffects(cur, { injury: "harbor_fever", health: -6 });
        cur = applied.state;
        note("The harbor fever has your name this season — a dawn tithe of strength until it breaks or you treat it. Even Wardens are meat. Rest, tonic, or Anselm: choose, because the fever will.");
      }
    }
  }

  // ---- Old age collects the cast ----
  for (const c of CAST) {
    if (cur.dead.includes(c.id) || c.id === "cassian") continue;
    const age = cur.castAges[c.id] ?? CAST_AGES[c.id];
    if (rand() < ageDeathChance(age, false)) {
      const killed = applyEffects(cur, {
        kill: c.id,
        killCause: `Died of old age at ${Math.floor(age)}, in their own bed, the bell tolling once — the longest account in the harbor, closed quietly`,
      });
      cur = processVillain(killed.state);
      note(`${c.name} is dead — old age, at ${Math.floor(age)}, in their own bed, which in Vesskar counts as a victory most people don't get. The bell tolled once. The harbor adjusts its map of itself, the way it always does, and goes on.`);
    }
  }

  // ---- And the Warden is not exempt ----
  if (cur.health > 0 && !cur.flags.includes("natural_death")) {
    const age = cur.wardenAge;
    const ageChance =
      age >= MAX_AGE ? 1 : age >= 70 ? Math.pow(age - 69, 2) * 0.00006 : 0;
    const feverChance =
      cur.injuries.some((i) => i.id === "harbor_fever") && cur.health <= 15 ? 0.08 : 0;
    if (rand() < ageChance || rand() < feverChance) {
      cur = {
        ...cur,
        health: 0,
        flags: [...cur.flags, "natural_death"],
      };
      note(
        ageChance >= feverChance
          ? `You did not wake this morning. ${Math.floor(age)} years — the harbor will say it plainly at the bell, because plainly is how it honors its own: the Warden died in their sleep, of the one opponent no Warden outruns. What remains is the record, the line, and the choice of who carries them.`
          : "The fever took the Warden in the night — quietly, the way it takes stevedores and grandmothers, making no exception for the seal. Anselm's people did what they could, which this time was a clean sheet and a closed door. What remains is the record, the line, and the choice of who carries them.",
      );
    }
  }

  // ---- Feelings drift toward what the deeds have earned ----
  {
    const dread: Partial<Record<NpcId, number>> = { ...cur.dread };
    const respect: Partial<Record<NpcId, number>> = { ...cur.respect };
    const byWarden = cur.deaths.filter((d) => d.by === "warden").length;
    for (const c of CAST) {
      if (cur.dead.includes(c.id)) continue;
      let dTarget = 0;
      if (cur.karma <= -55) dTarget += 45;
      else if (cur.karma <= -25) dTarget += 28;
      else if (cur.karma <= -10) dTarget += 12;
      if (cur.power >= 70) dTarget += 12;
      if (cur.heat >= 60) dTarget += 10;
      dTarget += Math.min(24, byWarden * 8);
      if (cur.path === "evil") dTarget += 10;
      if (cur.path === "good") dTarget -= 10;
      if (BOLD_SOULS.has(c.id)) dTarget = Math.round(dTarget * 0.55);
      if (TIMID_SOULS.has(c.id)) dTarget = Math.round(dTarget * 1.35);
      dTarget = clamp(dTarget, 0, 90);
      const dCur = dread[c.id] ?? 0;
      const dNext = dCur + clamp(dTarget - dCur, -3, 3);
      if (dNext !== dCur) dread[c.id] = dNext;
      let rTarget =
        cur.reputation * 0.55 + cur.power * 0.25 + rankOf(cur).level * 6 +
        (cur.wealth >= 60 ? 8 : 0) - (cur.record.length > 0 ? 6 : 0) -
        (cur.bank.defaulted ? 12 : 0) + (cur.path === "good" ? 5 : 0);
      rTarget = clamp(rTarget, 0, 95);
      const rCur = respect[c.id] ?? 0;
      const rNext = rCur + clamp(rTarget - rCur, -3, 3);
      if (rNext !== rCur) respect[c.id] = rNext;
    }
    cur = { ...cur, dread, respect };
  }

  // ---- The bank counts its money ----
  {
    let bank = { ...cur.bank };
    if (bank.savings > 0) {
      // The banker's-friend rate (round nine) is a capped multiplier
      // on a floored interest — it can fatten savings, never feed
      // itself: the honor is claimed once, and 1.5% is the ceiling.
      const rate = cur.perks.includes("perk_bankers_friend") ? 0.015 : 0.01;
      const gain = Math.floor(bank.savings * rate);
      if (gain > 0) {
        bank = { ...bank, savings: bank.savings + gain };
        cur = shiftGoldBaseline(
          { ...cur, stats: { ...cur.stats, goldEarned: cur.stats.goldEarned + gain } },
          -gain,
        );
        if (gain >= 5)
          note(`The Counting-House has posted interest: ${gain} gold on your savings. Banked money works while you sleep — that is the entire religion of the place, and today it tithed to you.`);
      }
    }
    if (bank.loan > 0) {
      bank = { ...bank, loan: bank.loan + Math.ceil(bank.loan * 0.03) };
      // Harbor Day: debts are not collected — the seizure waits
      // for tomorrow, as the calendar prints.
      if (!bank.defaulted && bank.loanDueDay > 0 && cur.day > bank.loanDueDay + 3 && calendarOn(cur.day)?.id !== "harbor_day") {
        const seized = Math.min(bank.savings, bank.loan);
        const principal = Math.min(bank.loan, Math.max(0, bank.loanPrincipal ?? bank.loan));
        const interestSeized = Math.min(seized, bank.loan - principal);
        const principalSeized = seized - interestSeized;
        bank = {
          ...bank,
          savings: bank.savings - seized,
          loan: bank.loan - seized,
          loanPrincipal: principal - principalSeized,
          defaulted: true,
          loanDueDay: 0,
        };
        cur = shiftGoldBaseline(
          {
            ...cur,
            bank,
            stats: { ...cur.stats, goldSpent: cur.stats.goldSpent + interestSeized },
          },
          interestSeized,
        );
        const applied = applyEffects(cur, { heat: 10, factions: { guild: -6 } });
        cur = {
          ...applied.state,
          record: [...applied.state.record, { day: cur.day, text: `Defaulted on a Counting-House Bank loan — the bank seized ${seized} gold of savings and keeps the rest of the debt, and the memory, on file.` }],
        };
        cur = pushNews(
          cur,
          "The Bank Collects — From the Warden",
          `The Counting-House Bank does not chase debtors through alleys; it is far too respectable, and far too patient. It has simply taken what the Warden saved with it, opened the Watch's page a little wider, and noted the default in the hand it uses for permanent things. Judges read that hand. So, now, does everyone.`,
          "against",
          "warden",
        );
        note("The bank has collected: your loan ran three dawns past due, and the Counting-House has seized your savings against it, widened the Watch's page on you, and written DEFAULTED in the permanent hand. The debt that remains still grows. Bank records are reachable by judges — remember that the next time you stand before one.");
        bank = { ...cur.bank };
      }
    }
    cur = { ...cur, bank };
  }

  // ---- Dead men's schemes: set by the fearful, fired by death ----
  {
    // The marked insure themselves.
    for (const c of CAST) {
      if (cur.dead.includes(c.id) || c.id === "cassian") continue;
      const hasOne = cur.contingencies.some((x) => x.owner === c.id && !x.fired);
      if (hasOne) continue;
      const marked =
        (cur.relationships[c.id] ?? 0) <= -60 ||
        cur.villainId === c.id ||
        cur.revengeDue.some((r) => r.npcId === c.id);
      if (marked && rand() < 0.09) {
        const kind: Contingency["kind"] =
          (NPC_SKILL[c.id] ?? 40) >= 65 ? "killer" : c.id === "sella" || c.id === "isolde" || c.id === "verity" ? "evidence" : rand() < 0.5 ? "bounty" : "evidence";
        cur = {
          ...cur,
          contingencies: [
            ...cur.contingencies,
            { id: `cont_${c.id}_${cur.day}`, owner: c.id, executor: "", kind, suspect: "whoever", setDay: cur.day, fired: false },
          ],
        };
        if (rand() < 0.5)
          note(`${c.name} has been seen with a Temple notary and a second, unnamed witness, sealing papers nobody will describe. The harbor's reading is unanimous and probably right: someone who expects to be killed is making arrangements about it. Killing the careful is a loan. It comes due.`);
      }
    }
    cur = fireContingencies(cur, rand, notes);
    // A dead man's paid hand, aimed at the Warden, arrives now.
    for (const f of cur.flags.filter((x) => x.startsWith("dead_mans_hand_"))) {
      const owner = f.slice("dead_mans_hand_".length);
      cur = { ...cur, flags: cur.flags.filter((x) => x !== f) };
      cur = wardenAttempt(cur, `${nameOf(cur, owner)}'s advance arrangement`, rand, notes);
    }
  }

  // ---- What the Crier prints, and what the deaths set in motion ----
  {
    const fresh = cur.deaths.slice(cur.worldMark.deaths);
    for (const d of fresh) {
      const victim = CAST.find((c) => c.id === d.npcId);
      if (!victim) continue;
      if (!migrating) {
        if (d.by === "warden") {
          cur = pushNews(
            cur,
            `${victim.name} Is Dead — and the Harbor Knows Whose Hand`,
            `${d.cause}. The Crier prints the fact and the attribution in the same breath, because in Vesskar they are the same news. What the harbor does with a Warden who kills is a longer story, and it has already started.`,
            cur.karma >= 20 ? "against" : "plain",
            d.npcId,
          );
        } else if (d.cause.includes("old age") || d.cause.includes("sickness")) {
          cur = pushNews(
            cur,
            `The Bell Tolls for ${victim.name}`,
            `${d.cause}. No hand, no villain, no one to arrest: the harbor simply has one fewer of its own in it this morning, and the Crier's obituary page does its decent, inadequate best.`,
            "plain",
            d.npcId,
          );
        } else {
          cur = pushNews(
            cur,
            `${victim.name} Is Dead`,
            `${d.cause}. The Watch is calling it what the harbor calls it, which is business — other people's, concluded. The Crier notes the fact and moves on, which is what facts get in a city like this one.`,
            "plain",
            d.npcId,
          );
        }
      }
      // A partner's death ends a household.
      if (cur.partnerId === d.npcId) {
        cur = { ...cur, partnerId: "", partnerName: "", married: false, partnerStrayed: false };
        cur = addJournal(
          cur,
          "Widowed by the record",
          `${victim.name} is dead, and the house is the shape it was before them, which is the cruelest geometry there is. The harbor will give me a season of lowered voices. Then it will give me advice. I am writing this so that when the advice comes, I remember the lowered voices were the honest part.`,
        );
        note(`${victim.name} was your partner. The house is yours alone again — the children, the seal, and a silence at the table that has a name and a chair. The harbor will lower its voice for a season. It is the only condolence it knows how to pay in full.`);
      }
      // Children of the slain CHOOSE (round thirteen). Every child
      // of the victim is registered with their own road — hate,
      // forgiveness, a turned back, or the knife — and only the
      // knife road becomes a scheduled attempt on the Warden.
      if (d.by) {
        const reg = registerDeath(cur, { id: d.npcId, name: victim.name }, d.by);
        cur = reg.state;
        for (const n of reg.notes) note(n);
        if (d.by === "warden") {
          for (const lid of reg.revengeIds) {
            const l = cur.lineage.find((e) => e.id === lid);
            if (!l) continue;
            if (cur.revengeDue.some((r) => r.avenger === l.name)) continue;
            cur = {
              ...cur,
              revengeDue: [
                ...cur.revengeDue,
                { id: `rev_${l.id}_${cur.day}`, avenger: l.name, kind: "child" as const, npcId: "", dueDay: cur.day + 10 + Math.floor(rand() * 10), reason: `for ${victim.name} — their parent, killed by the Warden's hand` },
              ],
            };
          }
        }
      }
      if (d.by === "warden") {
        // Cast kin of the slain: a sibling's grief has hands.
        const kinAvenger =
          d.npcId === "pip" ? "ana" : d.npcId === "ana" ? "pip" : "";
        if (kinAvenger && !cur.dead.includes(kinAvenger as NpcId) && !cur.revengeDue.some((r) => r.npcId === kinAvenger)) {
          cur = {
            ...cur,
            revengeDue: [
              ...cur.revengeDue,
              { id: `rev_kin_${kinAvenger}_${cur.day}`, avenger: nameOf(cur, kinAvenger), kind: "kin" as const, npcId: kinAvenger, dueDay: cur.day + (kinAvenger === "pip" ? 14 : 6) + Math.floor(rand() * 6), reason: `for ${victim.name} — blood of their blood, killed by the Warden's hand` },
            ],
          };
        }
      }
    }
    // Successions, births, verdicts, doors opening and closing.
    if (!migrating && cur.villainReigns.length > cur.worldMark.reigns) {
      const reign = cur.villainReigns[cur.villainReigns.length - 1]!;
      cur = pushNews(
        cur,
        `The Chair Has a New Holder: ${reign.name}`,
        `${reign.how} The harbor is repricing everything — debts, doors, loyalties — around ${reign.name}, ${reign.title}. The Crier reminds its readers that the chair has now outlived ${cur.villainReigns.length - 1} holder${cur.villainReigns.length - 1 === 1 ? "" : "s"}, and shows every sign of outliving this one too.`,
        "plain",
        "ledger",
      );
    }
    if (!migrating && cur.children.length > cur.worldMark.children) {
      cur = pushNews(
        cur,
        "A Birth at the Warden's House",
        "The bell rang for a birth, not a death — a child of the Warden's line, arrived loud and entirely uninterested in the Pale Ledger. The Crier extends the harbor's congratulations and its standing advice: name them well. They will be carrying it into rooms the Warden will never see.",
        "for",
        "warden",
      );
    }
    if (!migrating && cur.record.length > cur.worldMark.record) {
      cur = pushNews(
        cur,
        "The Courts Have Had the Warden Again",
        "Another verdict in the Warden's book — the record grows the way records do, one public morning at a time. The Crier prints the court's arithmetic without comment, which in this newspaper is a form of comment.",
        "against",
        "warden",
      );
    }
    if (!migrating && cur.businesses.length !== cur.worldMark.businesses) {
      cur = pushNews(
        cur,
        cur.businesses.length > cur.worldMark.businesses
          ? "New Doors, the Warden's Name Over Them"
          : "Another Set of Doors Closes",
        cur.businesses.length > cur.worldMark.businesses
          ? "A new concern opens under the Warden's name — staff hired, stock moving, the harbor's money walking through new premises. The Guild has noted the address. The Guild notes every address."
          : "A concern of the Warden's has closed its doors. The harbor does not mourn businesses; it reuses their premises and their lessons, and it has started on both.",
        cur.businesses.length > cur.worldMark.businesses ? "for" : "plain",
        "warden",
      );
    }
    cur = {
      ...cur,
      worldMark: {
        deaths: cur.deaths.length,
        reigns: cur.villainReigns.length,
        children: cur.children.length,
        businesses: cur.businesses.length,
        record: cur.record.length,
      },
    };
  }

  // ---- The wronged keep their own schedule ----
  for (const c of CAST) {
    if (cur.dead.includes(c.id)) continue;
    if ((cur.relationships[c.id] ?? 0) > -70) continue;
    const flagKey = cur.flags.find((f) => f.startsWith(`wronged_${c.id}_`));
    const lastDay = flagKey ? Number(flagKey.split("_").pop()) || 0 : 0;
    if (flagKey && cur.day - lastDay < 20) continue;
    if (cur.revengeDue.some((r) => r.npcId === c.id)) continue;
    cur = {
      ...cur,
      flags: [...cur.flags.filter((f) => f !== flagKey), `wronged_${c.id}_${cur.day}`],
      revengeDue: [
        ...cur.revengeDue,
        { id: `rev_w_${c.id}_${cur.day}`, avenger: c.name, kind: "wronged" as const, npcId: c.id, dueDay: cur.day + 5 + Math.floor(rand() * 8), reason: "for everything the Warden has done to them — a debt they have decided to collect personally" },
      ],
    };
  }

  // ---- Revenge arrives, on its own time ----
  for (const plot of [...cur.revengeDue]) {
    if (plot.dueDay > cur.day) continue;
    cur = { ...cur, revengeDue: cur.revengeDue.filter((r) => r.id !== plot.id) };
    const form = Math.floor(rand() * 4);
    if (form === 0) {
      note(`It came due in the dark: ${plot.avenger}, collecting ${plot.reason}. Revenge in Vesskar is not weather — it is mail. It arrives when it was sent.`);
      cur = wardenAttempt(cur, `${plot.avenger}'s long-kept account`, rand, notes);
    } else if (form === 1) {
      if (cur.businesses.length > 0) {
        const b = pick(cur.businesses, rand());
        cur = {
          ...cur,
          businesses: cur.businesses.map((x) => (x.id === b.id ? { ...x, reputation: clamp(x.reputation - 14, 0, 100) } : x)),
        };
        note(`${plot.avenger} has collected ${plot.reason} — not in blood, in business: ${b.name} was fired in the night, stock spoiled, sign defaced, and a message left in the ash that only you would understand. The harbor is calling it arson. You know its first name.`);
      } else {
        const lost = Math.min(cur.gold, 18);
        const applied = applyEffects(cur, { gold: -lost });
        cur = applied.state;
        note(`${plot.avenger} has collected ${plot.reason} — in coin: ${lost} gold lifted from your stores in the night, and a note in its place, in a hand you recognize, that says only: *a beginning.*`);
      }
    } else if (form === 2) {
      const applied = applyEffects(cur, { reputation: -6 });
      cur = pushNews(
        applied.state,
        "An Old Account, Called In Publicly",
        `${plot.avenger} has been telling their side of it — in taverns, at the Temple steps, to a Crier reporter who took notes with unusual care — ${plot.reason}. The harbor loves a grievance with a name on it. The Warden's name is on this one.`,
        "against",
        "warden",
      );
      note(`${plot.avenger} collected ${plot.reason} in the harbor's other currency: your name, spent in public, at length, with receipts. Reputation is blood that shows.`);
    } else {
      const applied = applyEffects(cur, { heat: 12 });
      cur = applied.state;
      note(`Evidence found its way to a judge's clerk this morning — dates, names, the shape of an old story — laid there by ${plot.avenger}, collecting ${plot.reason} through the law, which is revenge wearing its Sunday clothes. The Watch's page on you grew by twelve points of somebody else's patience.`);
    }
    if (plot.kind === "child") {
      cur = addJournal(
        cur,
        "The list, kept",
        `${plot.avenger} came for me — grown now, and carrying a name I put on the memorial roll with my own hand. I keep telling the harbor that actions have consequences. I did not expect the consequences to have my victims' faces and their own handwriting. And yet: this is the game I built my name in. Play it honestly, then.`,
      );
    }
  }

  // ---- Contracts settle in the dark ----
  for (const hit of [...cur.hits]) {
    const age = cur.day - hit.placedDay;
    if (hit.target === "warden") {
      if (rand() < 0.16) {
        cur = wardenAttempt(cur, `${hit.by}'s contract`, rand, notes);
        if (rand() < 0.6) cur = { ...cur, hits: cur.hits.filter((h) => h.id !== hit.id) };
      } else if (age > 12) {
        cur = { ...cur, hits: cur.hits.filter((h) => h.id !== hit.id) };
      }
      continue;
    }
    const targetId = hit.target as NpcId;
    if (cur.dead.includes(targetId)) {
      cur = { ...cur, hits: cur.hits.filter((h) => h.id !== hit.id) };
      continue;
    }
    // A contract the Warden placed is placed by a Warden who knows
    // the craft: better hands chosen, better hours named. Training
    // shows even in work you never touch yourself.
    const chance = clamp(
      0.24 - (NPC_SKILL[hit.target] ?? 45) / 500 +
        (hit.by === "warden" ? combatProfile(cur).tiers.shot * 0.02 : 0),
      0.07,
      0.3,
    );
    if (rand() < chance) {
      const killed = applyEffects(cur, {
        kill: targetId,
        killCause: "Killed by an unnamed hand in the night — a contract, settled quietly, the way contracts are",
      });
      cur = processVillain(killed.state);
      cur = { ...cur, hits: cur.hits.filter((h) => h.id !== hit.id) };
      if (hit.by === "warden") {
        note(`Your contract has been settled: ${nameOf(cur, hit.target)} is dead, killed by an unnamed hand in the night, and no one in Vesskar can prove a thing — which was the product you bought. The harbor suspects anyway. Suspecting is free.`);
        if (rand() < 0.25) {
          const applied = applyEffects(cur, { heat: 12 });
          cur = pushNews(
            applied.state,
            "A Contract Killing, and a Name in the Air",
            `${nameOf(cur, hit.target)} is dead by an unnamed hand, and the harbor — which cannot prove the Warden bought the hand — has decided proof is a formality it can skip. The Watch's page grows. The Crier's does too.`,
            "against",
            "warden",
          );
          note("It surfaced. Not in a court — in the air, which is worse: the harbor has decided the contract was yours, and the Watch has opened the page that decision deserves.");
        }
      } else {
        cur = pushNews(
          cur,
          `${nameOf(cur, hit.target)} Is Dead — a Contract, Say the Knowing`,
          "An unnamed hand, a quiet hour, a professional result. The harbor has seen contract work before and recognizes the stitching. Whose coin bought it is the only question, and it is being asked in every tavern by closing time.",
          "plain",
          hit.target,
        );
        note(`${nameOf(cur, hit.target)} is dead — contract work, by the stitching of it. ${hit.by} bought the hand. The harbor is asking whose coin it was, in every tavern, by closing time.`);
      }
    } else if (age > 10) {
      cur = { ...cur, hits: cur.hits.filter((h) => h.id !== hit.id) };
      if (hit.by === "warden")
        note(`The contract on ${nameOf(cur, hit.target)} has lapsed — ten dawns, no result, the money gone the way money goes in that market: silently and forever. The mark lives. So does the fact that you paid.`);
    }
  }

  // ---- At home: hearts are also jurisdictions ----
  if (cur.partnerId && cur.partnerDay > 0) {
    const isCast = CAST.some((c) => c.id === cur.partnerId);
    if (!isCast) {
      const tended = cur.day - cur.lastHomeDay <= 2;
      const drift = tended ? 2 : cur.day - cur.lastHomeDay > 5 ? -2 : 0;
      if (drift !== 0) cur = { ...cur, partnerMood: clamp(cur.partnerMood + drift, -100, 100) };
    }
    const regard = isCast ? (cur.relationships[cur.partnerId as NpcId] ?? 0) : cur.partnerMood;
    const neglect = cur.day - cur.lastHomeDay;
    if (!hasFlag(cur, "partner_straying") && !cur.partnerStrayed && cur.day - cur.partnerDay >= 3) {
      let risk = 0.004;
      if (regard < 20) risk += 0.02;
      if (regard < -10) risk += 0.02;
      if (neglect > 6) risk += 0.018;
      if (STRAY_PRONE.has(cur.partnerId)) risk *= 2;
      if (STRAY_FAITHFUL.has(cur.partnerId)) risk *= 0.3;
      risk += cur.cassianDeals * 0.006;
      if (hasFlag(cur, "stray_forgiven")) risk *= 0.5;
      if (rand() < risk) {
        const pool = CAST.filter(
          (c) => !cur.dead.includes(c.id) && c.id !== cur.partnerId && c.id !== "pip" && c.id !== "ana",
        );
        // The quiet man's strings get double weight: he arranges hearts
        // the way he arranges everything else, for his own gain.
        const weighted = [...pool, ...(pool.some((c) => c.id === "cassian") ? [CAST.find((c) => c.id === "cassian")!] : [])];
        const other = pick(weighted, rand());
        cur = { ...cur, flags: [...cur.flags, "partner_straying", `stray_with_${other.id}`] };
      }
    } else if (hasFlag(cur, "partner_straying") && !cur.partnerStrayed) {
      if (rand() < 0.22) {
        cur = {
          ...cur,
          partnerStrayed: true,
          flags: cur.flags.filter((f) => f !== "partner_straying"),
        };
        cur = pushNews(
          cur,
          "The Crier's Blind Item",
          "Which harbor household, the Crier asks its readers — a seal at the door, a partner within it, and a third party whose visits have become a schedule — is currently being discussed at three separate breakfast tables, by three separate sets of witnesses, in three separate keys of sympathy? The Crier names no names. The Crier never has to.",
          "plain",
          "warden",
        );
        cur = addJournal(
          cur,
          "What the house knows",
          `${cur.partnerName}. I write the name here because I have not yet said it in the room where it belongs. There is someone else — the harbor knows, which means everyone knows, which means I am the last to be told in my own house. A Warden governs a city and cannot govern a hearth. Decide what this house is, and decide it like you mean it: forgive it, end it, or name it. The panel by the hearth has the three doors. I built them. Walk through one.`,
        );
        note(`It is true, and it is known: ${cur.partnerName} has been unfaithful. The harbor knows — three breakfast tables know — and now so do you. At the hearth (Family panel) there are three doors: forgive it and keep the house, end it and divide the house, or demand the name of the other party before you decide what it means. Choose like you mean it. The harbor is watching a Warden govern the smallest jurisdiction there is.`);
      }
    }
    // Other people's houses fracture too.
    if (rand() < 0.02) {
      const [a, b] = pick(NPC_COUPLES, rand());
      cur = pushNews(
        cur,
        "A Harbor Marriage, Publicly Concluded",
        `${a} and ${b} are finished — a discovery, a confrontation conducted at market volume, and a household being divided on the steps for an audience the Crier did not have to invite. Vesskar's position on other people's hearts remains what it has always been: total, detailed, and entirely unearned.`,
        "plain",
        "harbor",
      );
    }
  }

  // ---- Kin surface from the branching families ----
  if (cur.day >= 5 && cur.kin.length < KIN_DISCOVERIES.length && rand() < 0.03) {
    const def = KIN_DISCOVERIES[cur.kin.length]!;
    const kin: KinRecord = {
      ...def,
      id: `kin_${cur.kin.length}`,
      foundDay: cur.day,
      alive: true,
      inherited: false,
    };
    cur = { ...cur, kin: [...cur.kin, kin] };
    cur = {
      ...cur,
      lineage: [
        ...cur.lineage,
        { id: kin.id, name: def.name, parents: "", generation: cur.generation, bornDay: cur.day - Math.floor(def.ageYears * 2), diedDay: 0, note: `Discovered kin — ${def.relation}. The family tree branches wider than anyone drew it.` },
      ].slice(-160),
    };
    note(`Family, found: ${def.name} — ${def.relation}. ${def.note} The harbor's families branch like rivers: you are related to more of this city than you knew, and some of it will matter — at a reading of a will, at a feud's choosing of sides, at a door that opens because of a name.`);
    if (kin.id === "kin_1") {
      const granted = grantClue(cur, "founder_book");
      if (granted) {
        cur = granted.state;
        note("Old Petter, learning whose blood you carry, has done what kin do: he has given you the dangerous thing. The bell-founder's day-book — its last page is written up in the shadow's file now, and it agrees with everything. That agreement is the most frightening part.");
      }
    }
  }
  for (const k of [...cur.kin]) {
    if (!k.alive) continue;
    if (rand() < ageDeathChance(k.ageYears, false)) {
      cur = { ...cur, kin: cur.kin.map((x) => (x.id === k.id ? { ...x, alive: false } : x)) };
      if (k.wealthy && !k.inherited) {
        const gold = 40 + Math.floor(rand() * 70);
        const applied = applyEffects(cur, { gold });
        cur = { ...applied.state, kin: applied.state.kin.map((x) => (x.id === k.id ? { ...x, inherited: true } : x)) };
        cur = pushNews(
          cur,
          "A Will Is Read on the Row",
          `${k.name} is dead at ${Math.floor(k.ageYears)}, and the will — revised often, in the end decisively — names the Warden: kin, discovered late and acknowledged in the only ink that settles arguments. ${gold} gold comes to the line. The harbor's other relatives are doing their arithmetic at three separate breakfast tables.`,
          "for",
          "warden",
        );
        note(`${k.name} is dead at ${Math.floor(k.ageYears)} — and the will names you. Kin discovered late, acknowledged in ink: ${gold} gold comes to your line, and the harbor's other claimants are already sharpening their versions of the family tree. Inheritance is a feud with paperwork. Keep the paperwork.`);
      } else {
        note(`${k.name} is dead at ${Math.floor(k.ageYears)} — kin you found late and lose on schedule, the way the harbor arranges these things. The bell tolled. The branch of the family that was theirs goes quieter now.`);
      }
    }
  }

  // ---- The shadow assembles itself ----
  {
    // The pattern of the favors is checkable — so check it.
    if (cur.cassianDeals >= 3 && !cur.shadow.clues.includes("three_favors")) {
      const granted = grantClue(cur, "three_favors");
      if (granted) {
        cur = granted.state;
        note("You have taken three of the quiet man's favors. Sitting with the harbor's history, you notice what the widows and factors noticed before you: the pattern is checkable, and it checks out. It is written up in the shadow's file. Count what you did after each favor. Count carefully. He is.");
      }
    }
    if (cur.cassianDeals >= 1 && cur.shadow.clues.length < 9 && rand() < 0.12) {
      const order = SHADOW_CLUES.map((c) => c.id).filter((id) => id !== "founder_book" && id !== "three_favors");
      const next = order.find((id) => !cur.shadow.clues.includes(id));
      if (next) {
        const granted = grantClue(cur, next);
        if (granted) {
          cur = granted.state;
          note(`A fact surfaces, the way facts do when a Warden starts asking the harbor's paper instead of its people: ${clueById(next)!.title}. It agrees with the others. Facts that agree are either the truth, or a story built by someone patient enough to make them agree — and telling those apart is the whole of the shadow's game.`);
        }
      }
    }
    // Beats: the second story, tightening.
    const n = cur.shadow.clues.length;
    const beat = (threshold: number, flag: string) =>
      n >= threshold && !hasFlag(cur, flag);
    if (beat(2, "shadow_beat_2")) {
      cur = { ...cur, flags: [...cur.flags, "shadow_beat_2"] };
      cur = addJournal(cur, "Two facts that agree", "I have two facts about the quiet man, and they agree with each other, which frightens me more than if they didn't. Coincidences don't agree. Records do — or arrangements do. The villain has a villain. I am writing this in the back of the book, where I keep the things I am not ready to say in rooms.");
    }
    if (beat(4, "shadow_beat_4")) {
      cur = { ...cur, flags: [...cur.flags, "shadow_beat_4"] };
      const applied = applyEffects(cur, { factions: { ledger: -4 } });
      cur = pushNews(
        applied.state,
        "The Creditor's Strange Mercy",
        "The Pale Ledger has forgiven a slate of small debts in the lower wards — unprompted, uncharacteristic, and (the counting-house insists) entirely the Creditor's own idea. Debtors are weeping with gratitude in the market. Factors are weeping with something else. The Crier notes only that the Creditor has never once been merciful on his own behalf, and wonders — in print — whose behalf it was.",
        "plain",
        "ledger",
      );
      note("The Creditor has done something kind, which in Vesskar is a fingerprint: Vex Halloran does not forgive debts. Someone arranged for him to — someone who profits when the harbor loves the Ledger a little and fears it a little less. The villain is being *handled*, Warden. Handled villains are more dangerous, not less: you cannot predict a man whose strings you can't see.");
    }
    if (beat(6, "shadow_beat_6")) {
      cur = { ...cur, flags: [...cur.flags, "shadow_beat_6"] };
      const pool = CAST.filter((c) => !cur.dead.includes(c.id) && c.id !== "cassian");
      if (pool.length >= 2) {
        const a = pick(pool, rand());
        const applied = applyEffects(cur, { npcs: { [a.id]: -8 } });
        cur = applied.state;
        note(`${a.name} has cooled toward you — suddenly, on the strength of a story told in exactly the right room by exactly the wrong person. You know the craftsmanship by now. The quiet man is spending his pieces: turning the harbor's people against each other, and you against them, wherever the board says it serves him. Everyone is a piece to him. The question the clues keep asking is whether you are a piece, or a player.`);
      }
    }
    if (beat(8, "shadow_beat_8")) {
      cur = { ...cur, flags: [...cur.flags, "shadow_beat_8"] };
      cur = addJournal(cur, "The shape of the board", "Eight facts. The copyist's hand. The drowned Creditor's blood. The refusal — 'a throne is a target; I prefer to be the weather.' And the weakness, written by a widow who feared nothing: what is written of him binds him as it binds us all. I have his name — his true one — and I know where records are kept. The confrontation is in the Deep Game panel when I am ready. He knows I am coming. He has known since before I did. That is the last advantage he gets.");
      note("Eight facts. You have the shape of it now — and, if the widow's day-book tells true, the one weapon the weather fears: his true name, spoken where records are kept. The confrontation waits in the Deep Game panel, under the shadow. Go in with the whole case, or don't go in at all.");
    }
    // The quiet man works the villain like any other piece.
    const villain = currentVillain(cur);
    if (
      villain.holder &&
      villain.holder !== "warden" &&
      !cur.dead.includes("cassian") &&
      rand() < 0.07
    ) {
      const applied = applyEffects(cur, { factions: { ledger: -3, temple: 2 } });
      cur = applied.state;
      cur = pushNews(
        cur,
        "The Creditor Acts Out of Character, Again",
        `${villain.name} has done a thing the counting-house cannot explain and the harbor cannot price — a Temple tithe from the Ledger's own coffers, announced with the Creditor's seal and, witnesses swear, the Creditor's own visible confusion. The Crier prints the fact. The Crier has begun, lately, to print these facts in a column of their own.`,
        "plain",
        "ledger",
      );
      if (cur.shadow.clues.length >= 3)
        note(`Watch the villain's hands today: ${villain.name} has acted out of character — a tithe, a mercy, a move that serves no Ledger interest anyone can name. The Creditor doesn't know he's being played. That is the second story, Warden, running underneath the first one: someone is spending the villain like a piece, and the spending is getting bolder.`);
    }
  }

  // ---- Allies give back ----
  for (const allyId of cur.allies) {
    if (cur.dead.includes(allyId)) continue;
    if (cur.allyMissions.some((m) => m.npcId === allyId)) continue;
    const loyalty = cur.loyalty[allyId] ?? 50;
    const regard = cur.relationships[allyId] ?? 0;
    if (loyalty < 60 || regard < 30) continue;
    if (rand() < 0.1) {
      const good = GIFT_GOODS[allyId];
      if (good && rand() < 0.6) {
        const applied = applyEffects(cur, { items: { [good]: 1 } });
        cur = applied.state;
        note(`${nameOf(cur, allyId)} pressed something into your stores without ceremony — a gift, from their own keeping, for no stated reason. In Vesskar, an unprompted gift from an ally is the loudest sentence there is. It says the account between you is not only arithmetic.`);
      } else {
        const gold = 5 + Math.floor(rand() * 10);
        const applied = applyEffects(cur, { gold });
        cur = applied.state;
        note(`${nameOf(cur, allyId)} settled a small private windfall on you — ${gold} gold, 'for the house,' no accounts mentioned. Allies with means and affection give. It is one of the ways the harbor tells you a bond is real: it starts costing the other person something.`);
      }
    }
  }

  // ---- A heist left too long falls apart ----
  if (cur.heist && cur.day - (cur.undertakings["heist_case_day"] ?? cur.day) > 6) {
    const def = HEISTS.find((h) => h.id === cur.heist!.target);
    const applied = applyEffects(cur, { heat: 4 });
    cur = { ...applied.state, heist: null };
    note(`The mark went cold: ${def?.name ?? "the heist"} sat cased for a week, the crew's nerves frayed, somebody talked to somebody, and the whole careful structure dissolved into rumor. The Watch's page grew a little on the smell of it. Heists, like fish, do not keep.`);
  }

  // ---- Trending: the harbor talks, and talk moves numbers ----
  {
    const trend = trendingTopic(cur);
    if (trend && trend.subject === "warden" && trend.count >= 3) {
      if (trend.tone === "for") {
        const applied = applyEffects(cur, { reputation: 2 });
        cur = applied.state;
        note("You are the harbor's trending subject, and for once the ink is kind — the Crier's readers are repeating your name the way they repeat good weather. Reputation rises on talk like this. So does the height you can fall from.");
      } else if (trend.tone === "against") {
        const applied = applyEffects(cur, { reputation: -2 });
        cur = {
          ...applied.state,
          dread: Object.fromEntries(
            CAST.filter((c) => !cur.dead.includes(c.id)).map((c) => [
              c.id,
              clamp((cur.dread[c.id] ?? 0) + 3, 0, 100),
            ]),
          ) as Partial<Record<NpcId, number>>,
        };
        note("You are the harbor's trending subject, and the ink is against you — three breakfast tables deep and hardening into the version of you the harbor will tell strangers. Reputation slips, and something colder rises in its place: people are starting to be afraid of being *seen* with you.");
      }
    }
  }

  return { state: cur, notes };
}

// ---------------- What the engine should know ----------------

/** The round-eight state of the world, in one breath, for the
 *  freeform consequence engine: identity, feelings, money, news, and
 *  the shadow. */
export function round8Context(s: GameState): string {
  const parts: string[] = [];
  const id = identityLine(s);
  if (id) parts.push(id);
  const felt = CAST.filter((c) => !s.dead.includes(c.id))
    .map((c) => ({ c, st: stanceOf(s, c.id) }))
    .filter(({ st }) => ["adores", "fears", "fears_and_hates", "hates", "contempt", "respects"].includes(st.kind));
  if (felt.length)
    parts.push(
      `How the harbor's people actually feel about the Warden right now (not just the numbers): ${felt.slice(0, 6).map(({ c, st }) => `${c.name} ${st.label.toLowerCase()}`).join("; ")}. Let them speak and act from that feeling — the feared are obeyed and plotted against, the hated are refused and betrayed, the respected are dealt with honestly, the contemptuous are dismissive. Feelings shift with deeds.`,
    );
  if (s.path === "neutral")
    parts.push("The Warden walks the neutral road — neither side's sworn sword. Both the Temple's people and the Ledger's court them and distrust them in equal measure; doors open that are closed to the declared, and close that are open to them.");
  if (s.bank.savings > 0 || s.bank.loan > 0)
    parts.push(
      `The Warden banks at the Counting-House: ${s.bank.savings} gold in savings (untouchable by muggers and raiders — only carried gold can be stolen)${s.bank.loan > 0 ? `, and a loan of ${s.bank.loan} gold outstanding${s.bank.defaulted ? " — DEFAULTED, on a record judges can reach" : ""}` : ""}.`,
    );
  const trend = trendingTopic(s);
  if (trend)
    parts.push(
      `The Harbor Crier — the city's news-sheet — has made ${trend.label} its trending subject, with ${trend.tone === "plain" ? "neutral" : trend.tone === "for" ? "favorable" : "hostile"} coverage. Strangers react to the Warden through the coverage before they react to the Warden.`,
    );
  if (s.partnerStrayed)
    parts.push("The Warden's partner has been unfaithful, the Warden knows, and it is unresolved — it hangs over the household and colors everything at home.");
  if (s.shadow.clues.length >= 2)
    parts.push(cassianDiscovered(s)
      ? `Underneath the villain's story runs a second one the Warden is piecing together from harbor records: Cassian Wren — soft-spoken, ageless in the paper trail, the first Creditor's heir by blood — has been pulling the villain's strings as he pulls everyone's, toward goals he has never stated. The Warden holds ${s.shadow.clues.length} hard facts of it. Whether Cassian is manipulating the Warden too is a question the facts, not Cassian, must answer.`
      : `Underneath the villain's story runs a second one the Warden is piecing together from harbor records: an unidentified hand — soft-spoken, ageless in the paper trail — has been pulling the villain's strings as it pulls everyone's, toward goals it has never stated. The Warden holds ${s.shadow.clues.length} hard facts of it, but NO name: no character knows one, and you must never invent, hint at, or confirm one. Whether the hand is manipulating the Warden too is a question the facts must answer.`,
    );
  if (s.wardenAge >= 55)
    parts.push(`The Warden is ${Math.floor(s.wardenAge)} years old. The harbor watches its Warden age the way it watches weather gather — and everyone, Warden included, knows the cap on a life is 125 years and the negotiation gets harder every year after sixty.`);
  if (s.kin.length)
    parts.push(`The Warden has discovered kin in the harbor: ${s.kin.filter((k) => k.alive).map((k) => `${k.name} (${k.relation.split(" — ")[0]})`).join("; ")}. Family is a door and a debt at once.`);
  return parts.join(" ");
}

/** How the Night Market's keeper feels about the Warden, priced in:
 *  a Kasper who fears you does not dare cheat you; a Kasper who holds
 *  you in contempt charges what contempt charges. Used by systems.ts
 *  buyPrice — feelings move money here, the way they move everything. */
export function stancePriceFactor(s: GameState): number {
  const st = stanceOf(s, "kasper");
  if (st.kind === "fears" || st.kind === "fears_and_hates") return 0.9;
  if (st.kind === "contempt") return 1.1;
  if (st.kind === "adores" || st.kind === "likes") return 0.95;
  return 1;
}
