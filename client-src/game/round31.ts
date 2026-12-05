// Round thirty-one — the framing book: a crime, pinned on somebody
// who didn't do it, by hands that did. The system is symmetric by
// design: everything the Warden can do to a soul of Vesskar, a soul
// of Vesskar can do to the Warden or to each other — same costs,
// same rolls, same investigation closing at the same pace, and the
// same price when a frame comes apart: THE SENTENCE THE FRAMED
// PERSON WAS GOING TO GET, served by the framer instead.
//
// The rules, plainly:
//  - A frame needs a real crime behind it: one the framer committed
//    (the undertakings book remembers), a killing by their hand, or
//    — weaker, costlier in quality — evidence borrowed from a hot
//    wanted book.
//  - Four methods (plant, steer a witness, forge the paper, point
//    the Watch), each priced in gold, each rolled on the true
//    percentage stats (Speech / Stealth / Luck, round twenty-nine).
//  - The framed face the real machinery: arrest, a trial before one
//    of the three judges with the planted evidence weighed, the
//    Salt Cells for the crime's own tariff, reputation damage, and
//    a felt-stance that moves for stated reasons.
//  - Investigations close over time. Evidence quality, loose ends,
//    witnesses, an alibi, an intermediary, and the framed person's
//    own digging set the pace — and the pace is printed on the
//    panel before anyone commits, never hidden.
//  - Exposure exonerates the framed in print (the Crier corrects
//    itself, in the open), craters their stance toward the framer
//    with the reason stated, and hands the framer the sentence —
//    plus a reputation wound the harbor does not forget quickly.
//  - The quiet man is never the recorded framer. His frames arrive
//    through proxies and planted stories, exactly as his canon
//    requires; an exposed proxy frame jails the hand, never the
//    mind behind it, and names nobody the discovery hasn't earned.

import {
CAST,
type FrameCase,
type GameState,
type NpcId,
addJournal,
applyEffects,
cassianDiscovered,
} from "./types";
import { CRIMES, pushNews } from "./round8";
import { LIFE_SENTENCE_DAYS, judgeFor } from "./round5";
import { pctTotal } from "./round29";
import { castNameOf } from "./round30";
import { npcLevel } from "./round12";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface R31Result {
  state: GameState;
  note: string;
}

// ============================================================
// The offenses that can be pinned, and what they cost the pinned.
// The tariff is the crime's own: base days from the charge, bent by
// how well the evidence holds (a strong plant reads as a worse
// crime) and by which bench would hear it. It is computed BEFORE
// anyone commits and printed on the panel — the risk the framer
// accepts, in numbers, is the sentence itself.
// ============================================================

export interface FrameOffense {
  id: string;
  name: string;
  baseDays: number;
  /** A plant this convincing, for this crime, reads as the rope's
   *  work: the tariff becomes life. 0 = never. */
  lifeAtQuality: number;
  detail: string;
}

export const FRAME_OFFENSES: FrameOffense[] = [
  { id: "rob_counting", name: "Robbing a counting-house on the Row", baseDays: 4, lifeAtQuality: 0, detail: "Strongboxes, Guild seals, a night watchman. The Row insures everything except its pride." },
  { id: "rob_premises", name: "Robbing a rival's business premises", baseDays: 3, lifeAtQuality: 0, detail: "Somebody's stock, somebody's till, somebody's sign over the door." },
  { id: "smuggle_run", name: "Running a smuggling tide", baseDays: 3, lifeAtQuality: 0, detail: "Untaxed silk and fever-bark, one black-sailed boat, no lanterns." },
  { id: "forge_pages", name: "Forging pages in a debtor's book", baseDays: 4, lifeAtQuality: 0, detail: "A debt rewritten is a life rewritten — the judges take a personal interest in this one." },
  { id: "crypt_rob", name: "Robbing the bell-founders' crypt", baseDays: 6, lifeAtQuality: 0, detail: "Two hundred years of founders under the Temple floor. The bell hears sacrilege." },
  { id: "protection", name: "Running a protection racket", baseDays: 5, lifeAtQuality: 0, detail: "A small weekly consideration, and nothing unfortunate happens to anyone's stall." },
  { id: "murder", name: "A killing in the harbor", baseDays: 12, lifeAtQuality: 85, detail: "A death with a name on it. Planted well enough, this is the one the rope answers — the tariff is life." },
];

export const frameOffenseOf = (id: string): FrameOffense | undefined =>
  FRAME_OFFENSES.find((o) => o.id === id);

export function sentenceText(days: number): string {
  if (days >= LIFE_SENTENCE_DAYS) return "LIFE in the Salt Cells";
  return `${days} day${days === 1 ? "" : "s"} in the Salt Cells`;
}

/** The sentence the framed person was going to get for this crime,
 *  with this evidence, before this harbor's benches. Deterministic:
 *  the panel shows it before the commit, the trial imposes it, and
 *  exposure transfers exactly it. No hidden second roll. */
export function frameTariffDays(s: GameState, offenseId: string, quality: number): number {
  const off = frameOffenseOf(offenseId);
  if (!off) return 2;
  if (off.lifeAtQuality > 0 && quality >= off.lifeAtQuality) return LIFE_SENTENCE_DAYS;
  const judge = judgeFor(s);
  const adj = judge.id === "halloway" ? 1 : judge.id === "marlowe" ? -1 : 0;
  return Math.max(1, off.baseDays + Math.floor(quality / 30) + adj);
}

// ============================================================
// The four methods. Each is priced, each leans on a true stat, each
// leaves its own shape of loose end.
// ============================================================

export interface FrameMethod {
  id: string;
  name: string;
  gold: number;
  stat: "stealth" | "speech" | "mixed";
  base: number; // evidence-quality base before the stat speaks
  loose: number; // loose ends the method leaves behind
  text: string;
}

export const FRAME_METHODS: FrameMethod[] = [
  { id: "plant", name: "Plant the evidence", gold: 25, stat: "stealth", base: 34, loose: 2, text: "A copied key, the thing itself left in their keeping, your traces wiped and theirs invented. Stealth work." },
  { id: "witness", name: "Steer a witness", gold: 20, stat: "speech", base: 30, loose: 3, text: "A coached voice swearing they saw what you need seen. Speech work — and a witness is a loose end that can talk twice." },
  { id: "forge", name: "Forge the paper", gold: 30, stat: "mixed", base: 36, loose: 1, text: "Their name in the wrong ledger, in the right hand. Speech and stealth together; paper leaves the fewest mouths behind." },
  { id: "point", name: "Point the Watch", gold: 10, stat: "speech", base: 24, loose: 1, text: "No plant at all — just the right word in the right patrol's ear, aimed at somebody the harbor already half-believes. Cheap, thin, and deniable." },
];

export const frameMethodOf = (id: string): FrameMethod =>
  FRAME_METHODS.find((m) => m.id === id) ?? FRAME_METHODS[0]!;

function methodPct(s: GameState, m: FrameMethod): number {
  if (m.stat === "mixed") return Math.round((pctTotal(s, "speech") + pctTotal(s, "stealth")) / 2);
  return pctTotal(s, m.stat);
}

/** How wary a target is: their level, grown on the harbor's clock.
 *  Framing a sharp soul is harder than framing a sleepy one, and
 *  the arithmetic says so. */
function wariness(s: GameState, targetId: string): number {
  if (targetId === "warden") return 6 + Math.floor(s.reputation / 12);
  return npcLevel(s, targetId as NpcId);
}

/** The honest odds, computed the same way the deed itself will be:
 *  the chance the frame takes hold, the evidence quality it will
 *  carry, the tariff it hangs on the target (and on the framer, if
 *  exposed), and the pace the investigation will close at. */
export function frameOdds(
  s: GameState,
  offenseId: string,
  targetId: string,
  methodId: string,
  borrowed: boolean,
): { chance: number; quality: number; tariffDays: number; pace: number } {
  const m = frameMethodOf(methodId);
  const pct = methodPct(s, m);
  const luck = pctTotal(s, "luck");
  const wary = wariness(s, targetId);
  let quality = m.base + pct * 0.55 + luck * 0.15 - wary * 1.5 - (borrowed ? 15 : 0);
  if (methodId === "point" && targetId !== "warden") {
    // Pointing works on the already-disliked: the Watch believes
    // quickly about people it already half-believes the worst of.
    quality += clamp(-(s.relationships[targetId as NpcId] ?? 0) / 4, 0, 12);
  }
  quality = clamp(Math.round(quality), 5, 95);
  const chance = clamp(0.5 + (pct - 45) * 0.006 + (luck - 25) * 0.002 - wary * 0.02, 0.15, 0.92);
  return {
    chance,
    quality,
    tariffDays: frameTariffDays(s, offenseId, quality),
    pace: pressurePace(s, { quality, looseEnds: m.loose, alibi: 0, intermediary: false, framer: "warden", dig: 0 }),
  };
}

/** How fast the investigation closes on a case, in pressure points
 *  per dawn (100 = exposed). One formula, used by the dawn, the
 *  panel, and the audit alike — the number the player reads is the
 *  number the world runs on. */
export function pressurePace(
  s: GameState,
  c: { quality: number; looseEnds: number; alibi: number; intermediary: boolean; framer: string; dig: number },
): number {
  let pace = (100 - c.quality) * 0.085 + c.looseEnds * 1.7 - c.alibi * 0.045 + c.dig * 0.22;
  if (c.intermediary) pace *= 0.55;
  if (c.framer === "warden") {
    if (s.r30?.lyingLow) pace *= 0.6;
    if (s.r30?.disguised) pace *= 0.85;
  }
  return Math.max(0.4, Math.round(pace * 10) / 10);
}

// ============================================================
// Who can be framed, and for what.
// ============================================================

export interface FrameableOffense {
  offense: FrameOffense;
  ready: "own" | "borrowed" | null;
  reason: string;
}

/** A frame needs a real crime behind it: one the Warden committed
 *  (the undertakings book and the death roll remember), or — for
 *  lesser crimes — evidence borrowed from a wanted book hot enough
 *  to have left some lying around. Borrowed evidence is thinner:
 *  −15 quality, printed on the panel. */
export function frameableOffenses(s: GameState): FrameableOffense[] {
  return FRAME_OFFENSES.map((offense) => {
    if (offense.id === "murder") {
      const own = s.deaths.some((d) => d.by === "warden" && s.day - d.day <= 8);
      return {
        offense,
        ready: own ? ("own" as const) : null,
        reason: own
          ? "Your hand did a killing within the last eight days. The harbor has a body; what it needs is a name, and you can supply the wrong one."
          : "A killing can only be pinned with a real body behind it — a death by your hand within the last eight days. Borrowed evidence does not stretch to murder.",
      };
    }
    const crime = CRIMES.find((c) => c.id === offense.id);
    const lastDone = crime ? (s.undertakings[crime.id] ?? -99) : -99;
    if (crime && s.day - lastDone <= 6) {
      return {
        offense,
        ready: "own" as const,
        reason: "You did this yourself, within the week. The evidence is real because the crime was — only the name on it will be false.",
      };
    }
    if (s.heat >= 20) {
      return {
        offense,
        ready: "borrowed" as const,
        reason: "You didn't do this one — but a book at heat 20+ leaves evidence lying around the harbor, and you know where some of it lies. Borrowed evidence: −15 quality.",
      };
    }
    return {
      offense,
      ready: null,
      reason: "You haven't done this crime (within the week), and your wanted book is too thin (heat under 20) to borrow evidence from. Do the deed first — or grow a book worth borrowing from.",
    };
  });
}

/** Who the Warden may frame. The same fairness gates the harbor
 *  itself lives by: never the dead, never the already-celled, never
 *  your own household (crew, sworn, spouse — the book won't hang
 *  your own), never a soul already carrying a case, and never the
 *  quiet man before the discovery has earned his name. A jailed
 *  campaign soul routes around the story the way the imprisoned
 *  always have — the frame can bend a thread, never cut it. */
export function frameTargets(s: GameState): { id: NpcId; blocked: string | null }[] {
  return CAST.map((c) => {
    const id = c.id as NpcId;
    let blocked: string | null = null;
    if (s.dead.includes(id)) blocked = "The dead make poor frames — the Watch checks graves first.";
    else if ((s.r14.npcJailed[id] ?? 0) > s.day) blocked = "Already in the Salt Cells. The harbor doesn't hang a second case on a celled soul.";
    else if (s.allies.includes(id) || s.clan.includes(id) || s.partnerId === id)
      blocked = "Your own — crew, sworn, or spouse. The book doesn't let you hang your own.";
    else if (id === "cassian" && !cassianDiscovered(s))
      blocked = "There is a quiet man in this harbor whose name you do not have yet. You cannot frame a man you cannot name.";
    else if (s.r31.cases.some((k) => k.target === id && (k.status === "open" || k.status === "convicted")))
      blocked = "A case already hangs on them. One frame at a time — the harbor's arithmetic, not mercy.";
    return { id, blocked };
  });
}

export const targetName = (s: GameState, target: string): string =>
  target === "warden" ? s.wardenName || "The Warden" : (castNameOf(target as NpcId) ?? target);

export const framerDisplay = (c: FrameCase): string =>
  c.framer === "warden" ? "You" : c.framerName || c.publicLabel;

// ============================================================
// Small state helpers.
// ============================================================

function withCase(s: GameState, updated: FrameCase): GameState {
  return {
    ...s,
    r31: { ...s.r31, cases: s.r31.cases.map((c) => (c.id === updated.id ? updated : c)) },
  };
}

function jailNpc(s: GameState, id: string, untilDay: number): GameState {
  return { ...s, r14: { ...s.r14, npcJailed: { ...s.r14.npcJailed, [id]: untilDay } } };
}

function freeNpc(s: GameState, id: string): GameState {
  if (!((s.r14.npcJailed[id] ?? 0) > s.day)) return s;
  const jailed = { ...s.r14.npcJailed };
  delete jailed[id];
  return { ...s, r14: { ...s.r14, npcJailed: jailed } };
}

function bumpStats(s: GameState, patch: Partial<GameState["r31"]["stats"]>): GameState {
  return { ...s, r31: { ...s.r31, stats: { ...s.r31.stats, ...patch } } };
}

// ============================================================
// PLANTING — the Warden frames a soul of Vesskar.
// ============================================================

export function commitFrame(
  s: GameState,
  offenseId: string,
  targetId: NpcId,
  methodId: string,
  rand: () => number,
): R31Result {
  const offense = frameOffenseOf(offenseId);
  if (!offense) return { state: s, note: "No such crime in the framing book." };
  if (s.sentence > 0) return { state: s, note: "From inside the Salt Cells, your hands are counted at every bell. Frames are planted by free hands." };
  if (s.arrestPending) return { state: s, note: "The Watch is already at your door. There is no planting evidence while your own trial waits." };
  const targetGate = frameTargets(s).find((t) => t.id === targetId);
  if (!targetGate) return { state: s, note: "No such soul in the harbor." };
  if (targetGate.blocked) return { state: s, note: targetGate.blocked };
  const frameable = frameableOffenses(s).find((f) => f.offense.id === offenseId);
  if (!frameable || !frameable.ready) return { state: s, note: frameable?.reason ?? "That crime can't be pinned yet." };
  const openMine = s.r31.cases.filter((c) => c.framer === "warden" && (c.status === "open" || c.status === "convicted")).length;
  if (openMine >= 2) return { state: s, note: "Two live frames is the harbor's limit — more than that and the pattern itself becomes the evidence. Let one settle before planting another." };
  const method = frameMethodOf(methodId);
  if (s.gold < method.gold) return { state: s, note: `${method.name} costs ${method.gold} gold — the harbor's framers, witnesses, and copyists all eat. You don't have it.` };
  const borrowed = frameable.ready === "borrowed";
  const odds = frameOdds(s, offenseId, targetId, methodId, borrowed);
  const name = castNameOf(targetId) ?? targetId;
  let cur = applyEffects(s, { gold: -method.gold, karma: -7, heat: 3 }).state;
  if (rand() >= odds.chance) {
    const seen = applyEffects(cur, { heat: 6, npcs: { [targetId]: -5 } }).state;
    return {
      state: seen,
      note: `It goes wrong in the planting. A face at the wrong window, a hand that hesitates — ${name} is warned without knowing by whom, and the Watch's book on you gains pages instead (+6 heat). The ${method.gold} gold is spent and the karma is spent (−7): the true ledger collects for attempts too. ${name} will be colder toward you now, without ever knowing why.`,
    };
  }
  const seq = s.r31.seq + 1;
  const kase: FrameCase = {
    id: `f${seq}`,
    framer: "warden",
    framerName: "The Warden",
    publicLabel: "the Warden's hand",
    target: targetId,
    offense: offenseId,
    method: methodId,
    quality: odds.quality,
    pressure: 4,
    dig: 0,
    looseEnds: method.loose,
    intermediary: false,
    alibi: 0,
    tariffDays: odds.tariffDays,
    imposedDays: 0,
    status: "open",
    dayPlanted: s.day,
    trialDay: s.day + 1,
    releaseDay: 0,
    tendDay: 0,
    defendDay: 0,
    targetServing: false,
  };
  cur = { ...cur, r31: { ...cur.r31, seq, cases: [...cur.r31.cases, kase].slice(-24) } };
  cur = bumpStats(cur, { planted: cur.r31.stats.planted + 1 });
  cur = pushNews(
    cur,
    `TAKEN AT DAWN — ${name.toUpperCase()} HELD`,
    `The Watch took ${name} at dawn on the matter of ${offense.name.toLowerCase()}. The evidence, the Crier reports, is "of a quality the harbor seldom sees assembled so quickly" — a sentence the paper will have cause to remember. The bench hears the case tomorrow. If it holds, the tariff is ${sentenceText(odds.tariffDays)}.`,
    "plain",
    targetId,
  );
  if (odds.quality < 55) {
    cur = applyEffects(cur, { npcs: { [targetId]: -6 } }).state;
    return {
      state: cur,
      note: `It's planted — ${method.name.toLowerCase()}, evidence quality ${odds.quality}, and the Watch has ${name} in a cell awaiting the bench tomorrow. But the work is thin in places, and ${name} already suspects a hand behind it (−6 regard: suspicion, not knowledge — yet). The investigation closes at about ${odds.pace} points a dawn. Tend the case from the Framing panel, or watch it come apart. And remember the term of the bargain: if this is exposed, the sentence — ${sentenceText(odds.tariffDays)} — is yours.`,
    };
  }
  return {
    state: cur,
    note: `It's planted, and it is clean work: ${method.name.toLowerCase()}, evidence quality ${odds.quality}. The Watch has ${name} awaiting the bench tomorrow; if it holds, they serve ${sentenceText(odds.tariffDays)} for your deed. The investigation will close at about ${odds.pace} points a dawn (100 = exposed) — tend the case, build your alibi, or trust the work. The term of the bargain stands either way: exposed, and that sentence changes hands to you.`,
  };
}

// ============================================================
// TENDING — the framer's avoidance craft. One tending per case per
// day; every method costs, every method can cut both ways, and none
// of them is an eraser. NPC framers tend their own cases at dawn by
// the same arithmetic (see processDawn31).
// ============================================================

export interface TendAction {
  id: string;
  name: string;
  gold: number;
  text: string;
}

export const TEND_ACTIONS: TendAction[] = [
  { id: "clean", name: "Clean the trail", gold: 10, text: "Re-walk the route, lift what you left, muddy what you can't lift. Stealth roll: −18 pressure, or +7 if you're seen cleaning." },
  { id: "witness", name: "Close a loose end", gold: 15, text: "No-witness discipline, after the fact: one mouth coached, paid, or frightened quiet. −1 loose end, −6 pressure." },
  { id: "alibi", name: "Build your alibi", gold: 0, text: "A sworn soul places you elsewhere, on the record. +25 alibi (the investigation slows), −8 pressure — and the voucher now KNOWS (−3 loyalty). Needs an ally, clanmate, or spouse." },
  { id: "bribe", name: "Bribe the investigator", gold: 35, text: "−26 pressure. But a bribe reported is a confession with a price tag: 22% it lands on the bench instead (+14 pressure, +8 heat, in the record)." },
  { id: "smear", name: "Discredit the investigator", gold: 12, text: "Speech roll: their competence becomes the story (−12 pressure). Fail, and you have made an enemy with a badge (+5 pressure, +5 heat)." },
  { id: "destroy", name: "Destroy evidence", gold: 0, text: "Burn a piece of your own plant. −14 pressure now, −16 quality forever: the case against them weakens — and the gaps in it start asking their own questions, so the pace quickens after." },
  { id: "replant", name: "Re-plant it deeper", gold: 15, text: "+12 quality: the case hardens and the investigation slows. But fresh handling leaves fresh traces: +5 pressure now." },
  { id: "intermediary", name: "Name an intermediary", gold: 20, text: "Put a cut-out's name on the work. The investigation's pace halves — but a cut-out is a person, and people talk: some dawns the pace jumps instead. Once per case." },
];

export function tendFrame(s: GameState, caseId: string, actionId: string, rand: () => number): R31Result {
  const kase = s.r31.cases.find((c) => c.id === caseId);
  if (!kase) return { state: s, note: "That case is gone from the book." };
  if (kase.framer !== "warden") return { state: s, note: "That case is not yours to tend." };
  if (kase.status !== "open" && kase.status !== "convicted")
    return { state: s, note: "That case is settled — exposed, collapsed, or served. There is nothing left to tend." };
  if (kase.tendDay === s.day) return { state: s, note: "You've tended this case today. Framing is patient work; the harbor notices hands that won't leave a thing alone. Tomorrow." };
  const action = TEND_ACTIONS.find((a) => a.id === actionId);
  if (!action) return { state: s, note: "No such tending in the book." };
  if (s.gold < action.gold) return { state: s, note: `${action.name} costs ${action.gold} gold. You don't have it.` };
  const name = targetName(s, kase.target);
  let cur = action.gold > 0 ? applyEffects(s, { gold: -action.gold }).state : s;
  const patch = (p: Partial<FrameCase>): GameState =>
    withCase(cur, { ...kase, ...p, tendDay: s.day });
  switch (actionId) {
    case "clean": {
      const p = 0.45 + pctTotal(cur, "stealth") / 200;
      if (rand() < p) {
        cur = patch({ pressure: clamp(kase.pressure - 18, 0, 99) });
        return { state: cur, note: `Trail walked, traces lifted, the route reads like weather now. Pressure on the case falls to ${Math.max(0, kase.pressure - 18)}. Clean work — the kind that has to be done before it's needed.` };
      }
      cur = patch({ pressure: clamp(kase.pressure + 7, 0, 130) });
      return { state: cur, note: `Seen. A window, a face, a porter who will remember the figure that came back to tidy up. Pressure rises to ${kase.pressure + 7} — cleaning is itself a trace, in the wrong light.` };
    }
    case "witness": {
      if (kase.looseEnds <= 0) return { state: s, note: "No loose ends hang on this case — the method left no mouths behind. There's nothing to close." };
      cur = patch({ looseEnds: kase.looseEnds - 1, pressure: clamp(kase.pressure - 6, 0, 99) });
      return { state: cur, note: `One mouth closes — paid, coached, or frightened, the harbor has dialects for all three. Loose ends on the case: ${kase.looseEnds - 1}. The investigation's pace slackens with every thread tied off.` };
    }
    case "alibi": {
      const voucher = [...s.allies, ...s.clan, ...(s.partnerId ? [s.partnerId as NpcId] : [])].find(
        (id) => !s.dead.includes(id as NpcId) && (s.r14.npcJailed[id] ?? 0) <= s.day,
      );
      if (!voucher) return { state: s, note: "An alibi needs a living, free soul who will swear for you — an ally, a clanmate, a spouse. You have none standing where the harbor can hear them." };
      const vName = castNameOf(voucher as NpcId) ?? "Your sworn soul";
      cur = applyEffects(cur, { loyalty: { [voucher as NpcId]: -3 } }).state;
      cur = withCase(cur, { ...kase, alibi: clamp(kase.alibi + 25, 0, 90), pressure: clamp(kase.pressure - 8, 0, 99), tendDay: s.day });
      return { state: cur, note: `${vName} swears it, in the open, where clerks write it down: you were elsewhere, with them, at the hour that matters. Alibi ${Math.min(90, kase.alibi + 25)} — the investigation slows against a placed man. The price is in the true ledger: ${vName} now knows what they swore to (−3 loyalty). An alibi is a shared secret, and shared secrets are debts.` };
    }
    case "bribe": {
      if (rand() < 0.22) {
        cur = applyEffects(cur, { heat: 8 }).state;
        cur = {
          ...cur,
          record: [...cur.record, { day: s.day, text: `Coin offered to an investigator on the ${targetName(s, kase.target)} matter was reported to the bench instead of taken.` }],
        };
        cur = withCase(cur, { ...kase, pressure: clamp(kase.pressure + 14, 0, 130), tendDay: s.day });
        return { state: cur, note: `The investigator takes your ${action.gold} gold — and delivers the offer to the bench with your description attached. Pressure jumps to ${kase.pressure + 14}, +8 heat, and the approach itself is in your record now. A bribe refused is a confession with a price tag.` };
      }
      cur = patch({ pressure: clamp(kase.pressure - 26, 0, 99) });
      return { state: cur, note: `The investigator develops a sudden, well-paid vagueness about the ${name} matter. Pressure falls to ${Math.max(0, kase.pressure - 26)}. The file doesn't close — files never close — but it stops being read by anyone in a hurry.` };
    }
    case "smear": {
      const p = 0.4 + pctTotal(cur, "speech") / 200;
      if (rand() < p) {
        cur = patch({ pressure: clamp(kase.pressure - 12, 0, 99) });
        return { state: cur, note: `By dusk the story in the Watch house is the investigator's drinking, their debts, their cousin on the Row. Pressure falls to ${Math.max(0, kase.pressure - 12)} — a case carried by a doubted carrier travels slowly.` };
      }
      cur = applyEffects(cur, { heat: 5 }).state;
      cur = withCase(cur, { ...kase, pressure: clamp(kase.pressure + 5, 0, 130), tendDay: s.day });
      return { state: cur, note: `The smear slides off — and now the investigator knows somebody is spending money to slow them down, which is itself a finding. Pressure ${kase.pressure + 5}, +5 heat. You have made an enemy with a badge and a budget.` };
    }
    case "destroy": {
      cur = patch({ quality: clamp(kase.quality - 16, 5, 95), pressure: clamp(kase.pressure - 14, 0, 99) });
      return { state: cur, note: `A piece of your own plant goes into a stove. Pressure falls to ${Math.max(0, kase.pressure - 14)} — but the evidence now reads ${Math.max(5, kase.quality - 16)}, thinner against ${name} and stranger to read: gaps ask questions whole pages don't. The pace will quicken from here. You bought time with coherence.` };
    }
    case "replant": {
      cur = patch({ quality: clamp(kase.quality + 12, 5, 95), pressure: clamp(kase.pressure + 5, 0, 130) });
      return { state: cur, note: `You go back in and seat the evidence deeper — corroborated, cross-referenced, boring in the way true things are boring. Quality ${Math.min(95, kase.quality + 12)}: the case hardens, the investigation slows. The fresh handling cost you +5 pressure. Depth is bought with touch.` };
    }
    case "intermediary": {
      if (kase.intermediary) return { state: s, note: "This case already runs through a cut-out. A second name on the work is not distance — it's a crowd." };
      cur = patch({ intermediary: true, pressure: clamp(kase.pressure - 10, 0, 99) });
      return { state: cur, note: `A name that is not yours goes onto the work — a runner, a cousin, a man who owes the wrong people. From here the investigation's pace halves: attribution has to climb through another person first. The harbor's warning stands: a cut-out is a person, and people talk. Some dawns, this will jump instead of slow.` };
    }
    default:
      return { state: s, note: "No such tending in the book." };
  }
}

// ============================================================
// DEFENDING — the framed person's craft, and the Warden gets every
// tool the book gives anyone. One defense per case per day.
// ============================================================

export interface DefendAction {
  id: string;
  name: string;
  gold: number;
  text: string;
}

export const DEFEND_ACTIONS: DefendAction[] = [
  { id: "challenge", name: "Challenge the evidence", gold: 0, text: "Speech roll, in the open: make the bench look at the seams. −15 quality, or −4 on a poor day — the rattling always costs the plant something." },
  { id: "witness", name: "Find witnesses of your own", gold: 20, text: "People who saw you elsewhere, doing ordinary things. −12 quality, and your digging gains +8: their memories have edges the plant doesn't fit." },
  { id: "alibi", name: "Swear your alibi", gold: 0, text: "A sworn soul places you elsewhere, on the record. −10 quality and the arrest waits a day longer. Needs an ally, clanmate, or spouse standing free." },
  { id: "dig", name: "Dig for the seams", gold: 0, text: "Work the case backward — the copied key, the too-quick evidence, the witness who rehearses. Digging builds toward 100: at 100 you can name your framer and expose them, trial or no trial." },
  { id: "bribe", name: "Bribe the investigator", gold: 40, text: "−20 quality and +12 pressure on your framer — bought doubt cuts both ways. 18% the offer is refused and reported, and the coin is gone either way." },
];

export function defendFrame(s: GameState, caseId: string, actionId: string, rand: () => number): R31Result {
  const kase = s.r31.cases.find((c) => c.id === caseId);
  if (!kase) return { state: s, note: "That case is gone from the book." };
  if (kase.target !== "warden") return { state: s, note: "That case hangs on somebody else. Their defense is their own — or their people's, at dawn." };
  // Digging does not stop at the cell door: a convicted Warden
  // serving a planted sentence can still dig the frame apart and
  // expose its maker. Every other defense belongs to the trial
  // that was, and refuses in words.
  if (kase.status !== "open" && !(actionId === "dig" && kase.status === "convicted" && kase.targetServing))
    return {
      state: s,
      note:
        kase.status === "convicted"
          ? "The bench has spoken — challenges, witnesses, and bribes belonged to the trial that was. Digging is the road left, and it runs from inside the Salt Cells as well as out."
          : "That case has already been settled by a bench or by the truth. What's done is in the record.",
    };
  if (kase.defendDay === s.day) return { state: s, note: "You've worked your defense today. Courts and harbors both ration a person's daily noise. Tomorrow." };
  const action = DEFEND_ACTIONS.find((a) => a.id === actionId);
  if (!action) return { state: s, note: "No such defense in the book." };
  if (s.gold < action.gold) return { state: s, note: `${action.name} costs ${action.gold} gold. You don't have it.` };
  let cur = action.gold > 0 ? applyEffects(s, { gold: -action.gold }).state : s;
  const patch = (p: Partial<FrameCase>): GameState =>
    withCase(cur, { ...kase, ...p, defendDay: s.day });
  switch (actionId) {
    case "challenge": {
      const p = 0.4 + pctTotal(cur, "speech") / 200;
      const cut = rand() < p ? 15 : 4;
      cur = patch({ quality: clamp(kase.quality - cut, 5, 95) });
      return { state: cur, note: cut === 15
        ? `You make the bench look at the joins — the key copied a fraction too clean, the witness's hour a fraction too exact. Evidence quality falls to ${Math.max(5, kase.quality - 15)}. Planted things hate daylight; you have let some in.`
        : `The bench hears you out and shrugs at most of it — but not all: quality falls to ${Math.max(5, kase.quality - 4)}. Even a refused challenge costs a plant its polish.` };
    }
    case "witness": {
      cur = patch({ quality: clamp(kase.quality - 12, 5, 95), dig: clamp(kase.dig + 8, 0, 100) });
      return { state: cur, note: `Your own witnesses come forward — ordinary people, ordinary memories, and the plant doesn't fit around them. Quality ${Math.max(5, kase.quality - 12)}, and their accounts hand your digging its first real edges (+8). Innocence, properly witnessed, is a kind of evidence too.` };
    }
    case "alibi": {
      const voucher = [...s.allies, ...s.clan, ...(s.partnerId ? [s.partnerId as NpcId] : [])].find(
        (id) => !s.dead.includes(id as NpcId) && (s.r14.npcJailed[id] ?? 0) <= s.day,
      );
      if (!voucher) return { state: s, note: "An alibi needs a living, free soul who will swear for you — an ally, a clanmate, a spouse. None stands where the harbor can hear them." };
      const vName = castNameOf(voucher as NpcId) ?? "Your sworn soul";
      cur = patch({ quality: clamp(kase.quality - 10, 5, 95), trialDay: Math.max(kase.trialDay, s.day + 2) });
      return { state: cur, note: `${vName} swears it in the open: you were elsewhere, with them, at the hour the plant requires you to have been somewhere else entirely. Quality ${Math.max(5, kase.quality - 10)}, and the arrest waits — sworn alibis must be checked before they can be ignored, and checking takes the Watch a day it didn't budget.` };
    }
    case "dig": {
      const gain = 18 + Math.floor((pctTotal(cur, "stealth") + pctTotal(cur, "speech")) / 8);
      const dig = clamp(kase.dig + gain, 0, 100);
      cur = patch({ dig });
      if (dig >= 100) {
        const exposed = exposeCase(cur, caseId, "dug");
        return { state: exposed.state, note: `The last seam gives. ${exposed.note}` };
      }
      return { state: cur, note: `You work the case backward and the backward case starts telling the truth: a key copied from a cast, a witness whose story rhymes too well, paper in a hand that writes too evenly. Digging: ${dig}/100. At 100, you can name the hand that planted this — and the harbor will listen, because you brought the seams with you.` };
    }
    case "bribe": {
      if (rand() < 0.18) {
        return { state: cur, note: `The investigator refuses the ${action.gold} gold — loudly, in front of a clerk, which is the loudest refusal there is. The coin is gone and the case is untouched. Some Watch officers are exactly what the harbor pays them to be, and you have found one at the worst moment.` };
      }
      cur = patch({ quality: clamp(kase.quality - 20, 5, 95), pressure: clamp(kase.pressure + 12, 0, 130) });
      return { state: cur, note: `Bought doubt, and it cuts both ways, as promised: the evidence against you softens to ${Math.max(5, kase.quality - 20)}, and the investigator — paid to look at you — starts looking at whoever paid for the plant instead. Pressure on your framer rises to ${kase.pressure + 12}. Somebody is about to have a worse season.` };
    }
    default:
      return { state: s, note: "No such defense in the book." };
  }
}

// ============================================================
// EXPOSURE — the frame comes apart, in print, and the sentence
// changes hands. This is the creator's rule, enforced in one place
// so every path (investigation, digging, a collapsed trial's
// blowback) lands the same way.
// ============================================================

export function exposeCase(s: GameState, caseId: string, how: "investigation" | "dug"): R31Result {
  const kase = s.r31.cases.find((c) => c.id === caseId);
  if (!kase) return { state: s, note: "That case is gone from the book." };
  if (kase.status === "exposed" || kase.status === "collapsed")
    return { state: s, note: "That frame is already settled history." };
  // A served case can still be exposed — late, but whole: the
  // questions outlive short sentences, and the transfer applies
  // whenever the truth lands.
  const late = kase.status === "served";
  const offense = frameOffenseOf(kase.offense);
  const offenseName = offense?.name ?? kase.offense;
  const transferDays = kase.imposedDays > 0 ? kase.imposedDays : kase.tariffDays;
  const tName = targetName(s, kase.target);
  // The framer's name can be said aloud now — except the quiet
  // man's, which this book never holds. A proxy exposure names the
  // hand and stops there, as his canon requires.
  const framerName =
    kase.framer === "warden"
      ? s.wardenName || "The Warden"
      : kase.framer === "proxy:ledger"
        ? "a Pale Ledger hand"
        : kase.framer === "proxy:shadow"
          ? "a quiet hand working through others"
          : (castNameOf(kase.framer as NpcId) ?? kase.framer);
  let cur = withCase(s, { ...kase, status: "exposed", framerName, targetServing: false });
  // The framed walk free — cell, charge, and shadow of it.
  if (kase.target !== "warden") {
    cur = freeNpc(cur, kase.target);
  } else {
    if (kase.targetServing) cur = { ...cur, sentence: 0, bail: 0, bailDenied: false, onBail: false, bailBy: "" };
    if (kase.trialDay === 0) cur = { ...cur, arrestPending: false };
  }
  cur = pushNews(
    cur,
    `A CORRECTION, PRINTED LARGE — ${tName.toUpperCase()} WAS FRAMED`,
    `The Crier corrects itself in the open, above the fold, the way Dessa Linn insists corrections be printed: ${tName} did not do the deed in the matter of ${offenseName.toLowerCase()}. The evidence was planted — by ${framerName} — and the checking has caught up with the ink. The record is corrected; the standing the harbor can restore, it restores. What it cannot restore, it remembers, and it remembers in the framer's direction now.`,
    "plain",
    kase.target,
  );
  if (kase.framer === "warden") {
    // The creator's rule, whole: reputation and true karma both
    // pay, the wanted book catches fire, and the sentence the
    // framed person was going to get changes hands.
    cur = applyEffects(cur, { reputation: -18, karma: -8, heat: 30 }).state;
    cur = {
      ...cur,
      record: [...cur.record, { day: s.day, text: `A frame exposed: the ${offenseName.toLowerCase()} you pinned on ${tName} came apart in the open. The sentence they faced — ${sentenceText(transferDays)} — is yours now, by the court's own arithmetic.` }],
    };
    if (transferDays >= LIFE_SENTENCE_DAYS) {
      cur = {
        ...cur,
        sentence: LIFE_SENTENCE_DAYS,
        bail: 0,
        bailDenied: true,
        arrestPending: false,
        r30: { ...cur.r30, lifeSentence: true },
      };
    } else {
      const existing = cur.sentence >= LIFE_SENTENCE_DAYS ? LIFE_SENTENCE_DAYS : cur.sentence;
      cur = {
        ...cur,
        sentence: existing >= LIFE_SENTENCE_DAYS ? LIFE_SENTENCE_DAYS : existing + transferDays,
        bail: 15 + transferDays * 10,
        bailDenied: false,
        arrestPending: false,
      };
    }
    if (kase.target !== "warden") {
      cur = applyEffects(cur, { npcs: { [kase.target as NpcId]: -55 } }).state;
    }
    cur = bumpStats(cur, { exposed: cur.r31.stats.exposed + 1 });
    cur = addJournal(
      cur,
      "The frame came apart",
      `They know. The ${offenseName.toLowerCase()} you hung on ${tName} was unpicked seam by seam, and the Crier printed the correction where everyone reads. Your name lost its shine in the open (−18 reputation) and in the true ledger too (−8 karma), the Watch's book on you caught fire (+30 heat), and the sentence — ${sentenceText(transferDays)} — is yours now. ${late ? `${tName} already served it to the last day; no correction gives days back.` : `${tName} walks free,`} and what they feel about you needs no book to record it: you know exactly what you did to them.`,
    );
    return {
      state: cur,
      note: `EXPOSED. The frame on ${tName} came apart ${how === "dug" ? "under the digging" : "under the investigation"}, and the harbor knows the hand was yours. −18 reputation, −8 karma, +30 heat — and the court's arithmetic is the one you agreed to when you planted it: the sentence ${tName} was going to get, ${sentenceText(transferDays)}, is yours. ${late ? "They already served it to the last day — the correction cannot hand the days back, and everyone can read that too." : "They walk free, exonerated in print."} Their stance toward you has cratered, and the reason is written in the same ink.`,
    };
  }
  // Somebody else's frame, exposed. The hand takes the sentence.
  if (kase.framer !== "proxy:shadow" && kase.framer !== "proxy:ledger") {
    cur = jailNpc(cur, kase.framer, transferDays >= LIFE_SENTENCE_DAYS ? s.day + 2000 : s.day + transferDays);
  } else if (kase.framer === "proxy:ledger") {
    const hand = (["corin", "ivo", "rook"] as NpcId[]).find((id) => !cur.dead.includes(id) && (cur.r14.npcJailed[id] ?? 0) <= s.day);
    if (hand) cur = jailNpc(cur, hand, transferDays >= LIFE_SENTENCE_DAYS ? s.day + 2000 : s.day + transferDays);
    cur = applyEffects(cur, { factions: { ledger: -4 } }).state;
  } else {
    // proxy:shadow — a hand takes it, never the mind. The hand is a
    // nobody the harbor will forget; the book names no one else.
    const hand = (["ivo", "corin"] as NpcId[]).find((id) => !cur.dead.includes(id) && (cur.r14.npcJailed[id] ?? 0) <= s.day);
    if (hand) cur = jailNpc(cur, hand, transferDays >= LIFE_SENTENCE_DAYS ? s.day + 2000 : s.day + transferDays);
  }
  if (kase.target === "warden") {
    cur = applyEffects(cur, { reputation: 6, heat: -12 }).state;
    cur = {
      ...cur,
      record: [...cur.record, { day: s.day, text: `EXONERATED in print: the ${offenseName.toLowerCase()} charge was a frame planted by ${framerName}. The court's page on it is struck through, in the open.` }],
    };
    cur = bumpStats(cur, {
      exonerated: cur.r31.stats.exonerated + 1,
      dugOut: how === "dug" ? cur.r31.stats.dugOut + 1 : cur.r31.stats.dugOut,
    });
    if (kase.framer !== "proxy:shadow" && kase.framer !== "proxy:ledger" && !cur.dead.includes(kase.framer as NpcId)) {
      cur = applyEffects(cur, { npcs: { [kase.framer as NpcId]: -40 } }).state;
    }
    cur = addJournal(
      cur,
      "Exonerated, in print",
      `The frame against you came apart ${how === "dug" ? "because you dug it apart" : "under the investigation"}: the hand was ${framerName}'s, and the Crier printed the correction above the fold. The sentence you faced — ${sentenceText(transferDays)} — belongs to the framer now. Your name comes back (+6 reputation), the book cools (−12 heat), and the record says what happened in words nobody can unprint.`,
    );
    return {
      state: cur,
      note: `EXPOSED — and this time the exposure is your rescue. The frame against you was ${framerName}'s work; the Crier has printed the correction, your record is struck through in the open, and the sentence you faced (${sentenceText(transferDays)}) is theirs now. +6 reputation, −12 heat. What they feel about you surviving it needs no book either.`,
    };
  }
  cur = bumpStats(cur, { worldExposed: cur.r31.stats.worldExposed + 1 });
  return {
    state: cur,
    note: `The frame on ${tName} was exposed: ${framerName} planted it, and the sentence they hung on an innocent soul — ${sentenceText(transferDays)} — is the framer's now. ${late ? `${tName} already served it in full; the exoneration is in print, and the days are gone — the harbor can read both facts.` : `${tName} walks free, exonerated in print.`}`,
  };
}

// ============================================================
// The player's own trial, when the charge was a frame: the planted
// evidence weighs on the bench's arithmetic like pages of book.
// ============================================================

/** Extra heat-equivalent the bench weighs when the Warden's trial
 *  is a planted case come due. 0 when no frame is on trial. */
export function framedEvidenceHeat(s: GameState): number {
  const kase = s.r31.cases.find(
    (c) => c.target === "warden" && c.status === "open" && c.trialDay === 0,
  );
  return kase ? Math.round(kase.quality / 3) : 0;
}

export function activeCaseAgainstPlayer(s: GameState): FrameCase | undefined {
  return (
    s.r31.cases.find((c) => c.target === "warden" && c.status === "open") ??
    s.r31.cases.find((c) => c.target === "warden" && c.status === "convicted" && c.targetServing)
  );
}

/** After the Warden's trial resolves, the case book is settled:
 *  a sentence means the frame held (and can still be exposed from
 *  inside — the digging doesn't stop at the cell door); an
 *  acquittal collapses the plant, and a collapse under heavy
 *  pressure blows back onto the framer at once. */
export function onPlayerTried(s: GameState, verdict: "acquitted" | "fined" | "sentenced", days: number): GameState {
  const kase = s.r31.cases.find((c) => c.target === "warden" && c.status === "open" && c.trialDay === 0);
  if (!kase) return s;
  if (verdict === "sentenced") {
    return withCase(s, {
      ...kase,
      status: "convicted",
      imposedDays: days,
      targetServing: days > 0,
      releaseDay: days >= LIFE_SENTENCE_DAYS ? s.day + 2000 : s.day + days,
    });
  }
  const blown = { ...kase, status: "collapsed" as const, pressure: kase.pressure + (verdict === "acquitted" ? 20 : 10) };
  const marked = withCase(s, blown);
  if (blown.pressure >= 100) return exposeCase(marked, kase.id, "investigation").state;
  return marked;
}

// ============================================================
// THE DAWN — trials of the framed, investigations closing, the
// framed digging, sentences served out, and the harbor planting
// frames of its own: on the Warden, and on each other.
// ============================================================

function npcTrial(s: GameState, kase: FrameCase, rand: () => number): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  const tName = targetName(s, kase.target);
  const offense = frameOffenseOf(kase.offense);
  const pConvict = clamp(
    0.3 + kase.quality / 160 - (s.relationships[kase.target as NpcId] ?? 0) / 300 - npcLevel(s, kase.target as NpcId) * 0.008,
    0.05,
    0.95,
  );
  if (rand() < pConvict) {
    const imposed = kase.tariffDays;
    let cur = withCase(s, {
      ...kase,
      status: "convicted",
      imposedDays: imposed,
      targetServing: true,
      releaseDay: imposed >= LIFE_SENTENCE_DAYS ? s.day + 2000 : s.day + imposed,
    });
    cur = jailNpc(cur, kase.target, imposed >= LIFE_SENTENCE_DAYS ? s.day + 2000 : s.day + imposed);
    cur = pushNews(
      cur,
      `CONVICTED — ${tName.toUpperCase()} TO THE SALT CELLS`,
      `The bench weighed the evidence in the matter of ${(offense?.name ?? kase.offense).toLowerCase()} and found it heavier than ${tName}'s name. The sentence is the tariff, read aloud: ${sentenceText(imposed)}. The harbor notes — some of it, in whispers — how quickly the evidence came together. Whispers are where investigations are born.`,
      "plain",
      kase.target,
    );
    if (kase.framer === "warden") {
      cur = bumpStats(cur, { convicted: cur.r31.stats.convicted + 1 });
      notes.push(`The frame held: ${tName} was convicted of ${(offense?.name ?? kase.offense).toLowerCase()} and taken to the Salt Cells for ${sentenceText(imposed)}. Your deed, their days — unless the seams show.`);
    } else {
      notes.push(`${tName} was convicted on a planted case and taken to the Salt Cells for ${sentenceText(imposed)}. The harbor is watching the seams, even if it doesn't know it yet.`);
    }
    return { state: cur, notes };
  }
  // Acquitted: the plant collapses, and a collapsed plant points.
  let cur = withCase(s, { ...kase, status: "collapsed", pressure: kase.pressure + 15 });
  cur = pushNews(
    cur,
    `THE BENCH SAYS NO — ${tName.toUpperCase()} WALKS`,
    `The evidence in the matter of ${(offense?.name ?? kase.offense).toLowerCase()} came apart under the bench's hands — too neat, too quick, too exactly what was needed. ${tName} walks free, and the question the harbor is asking at breakfast is no longer what they did. It is who wanted it believed.`,
    "plain",
    kase.target,
  );
  if (kase.framer === "warden") {
    cur = applyEffects(cur, { heat: 6 }).state;
    notes.push(`The frame on ${tName} collapsed at trial — the bench found the seams, and eyes are turning toward whoever planted them (+6 heat). A failed frame is not a free one.`);
    if (cur.r31.cases.find((c) => c.id === kase.id && c.status === "collapsed" && c.pressure >= 100)) {
      const blown = exposeCase(cur, kase.id, "investigation");
      return { state: blown.state, notes: [...notes, blown.note] };
    }
  } else {
    notes.push(`The planted case against ${tName} collapsed at trial. The harbor is asking who wanted it believed.`);
    const after = cur.r31.cases.find((c) => c.id === kase.id);
    if (after && after.pressure >= 100) {
      const blown = exposeCase(cur, kase.id, "investigation");
      return { state: blown.state, notes: [...notes, blown.note] };
    }
  }
  return { state: cur, notes };
}

export function processDawn31(s: GameState, rand: () => number): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  let cur = s;

  // --- Existing cases live their lives. ---
  for (const snapshot of [...cur.r31.cases]) {
    const kase = cur.r31.cases.find((c) => c.id === snapshot.id);
    if (!kase) continue;

    if (kase.status === "open") {
      // The trial dawn.
      if (kase.trialDay > 0 && cur.day >= kase.trialDay) {
        if (kase.target === "warden") {
          if (cur.arrestPending || cur.sentence > 0) {
            cur = withCase(cur, { ...kase, trialDay: cur.day + 1 });
          } else if (cur.day <= cur.r30.sanctuaryUntil || (cur.r30.disguised && rand() < 0.4) || (cur.r30.lyingLow && rand() < 0.3)) {
            cur = withCase(cur, { ...kase, trialDay: cur.day + 1, quality: clamp(kase.quality - 3, 5, 95) });
            notes.push("The Watch came for you on the planted charge — and missed. Sanctuary, a stranger's face, or a hidden life: the arrest waits, and the planted evidence cools a little in the waiting (−3 quality). It will come again.");
          } else {
            cur = { ...cur, arrestPending: true };
            cur = withCase(cur, { ...kase, trialDay: 0 });
            notes.push(`The Watch has come for you on a planted page: ${(frameOffenseOf(kase.offense)?.name ?? kase.offense).toLowerCase()}, evidence weighed at ${kase.quality}. The trial comes before anything else — and the evidence against you is somebody's workmanship. Your defense, if you built one, is in the record now.`);
          }
          continue;
        }
        const tried = npcTrial(cur, kase, rand);
        cur = tried.state;
        notes.push(...tried.notes);
        continue;
      }
      // Investigations close; the framed dig.
      const fresh = cur.r31.cases.find((c) => c.id === kase.id);
      if (!fresh || fresh.status !== "open") continue;
      let dig = fresh.dig;
      if (fresh.target !== "warden") dig = clamp(dig + 2 + rand() * 6, 0, 100);
      let pressure = fresh.pressure + pressurePace(cur, fresh) + rand() * 4;
      if (fresh.intermediary && rand() < 0.12) {
        pressure += 8;
        if (fresh.framer === "warden") notes.push("Your cut-out talked — a name repeated in the wrong room. The intermediary's shield has a mouth: pressure on your frame jumps.");
      }
      cur = withCase(cur, { ...fresh, dig, pressure });
      if (pressure >= 100) {
        const blown = exposeCase(cur, fresh.id, "investigation");
        cur = blown.state;
        notes.push(blown.note);
      } else if (dig >= 100) {
        const blown = exposeCase(cur, fresh.id, "dug");
        cur = blown.state;
        notes.push(blown.note);
      }
      continue;
    }

    if (kase.status === "convicted") {
      if (kase.target === "warden") {
        if (kase.targetServing && cur.sentence <= 0) {
          cur = withCase(cur, { ...kase, status: "served", targetServing: false });
          notes.push("You served the planted sentence to its last dawn. The frame that put you there is still in the book — and a frame can be exposed from either side of a cell door, by digging or by time.");
        }
      } else if (cur.day >= kase.releaseDay && kase.releaseDay > 0) {
        cur = withCase(cur, { ...kase, status: "served", targetServing: false });
        if (kase.framer === "warden") {
          cur = bumpStats(cur, { served: cur.r31.stats.served + 1 });
          notes.push(`${targetName(cur, kase.target)} walked out of the Salt Cells at dawn, sentence served in full — your sentence, served by them, to the last day. What it cost them is not in the book. It's in their face when they pass you. And the questions do not stop at the gate: for a while yet, the harbor keeps asking who really did it.`);
        } else {
          notes.push(`${targetName(cur, kase.target)} walked out of the Salt Cells, a planted sentence served in full. The harbor let it happen. The harbor is good at that.`);
        }
        continue;
      }
      // Even a conviction isn't the end: investigations and digging
      // continue, at a slower pace — the convicted have advocates.
      if (kase.status === "convicted") {
        const fresh = cur.r31.cases.find((c) => c.id === kase.id);
        if (fresh && fresh.status === "convicted") {
          let dig = fresh.dig;
          if (fresh.target !== "warden") dig = clamp(dig + 3 + rand() * 6, 0, 100);
          const pressure = fresh.pressure + pressurePace(cur, fresh) * 0.7 + rand() * 3;
          cur = withCase(cur, { ...fresh, dig, pressure });
          if (pressure >= 100) {
            const blown = exposeCase(cur, fresh.id, "investigation");
            cur = blown.state;
            notes.push(blown.note);
          } else if (dig >= 100) {
            const blown = exposeCase(cur, fresh.id, "dug");
            cur = blown.state;
            notes.push(blown.note);
          }
        }
      }
    }

    // A served sentence is not the end of the questions. Sentences
    // are short and investigations are slow, so the asking
    // continues past the gate for a season — the Crier, the
    // framed's friends, the framed themselves. If the truth
    // surfaces late, it still surfaces whole: the correction
    // prints, and the framer takes the sentence anyway.
    if (kase.status === "served" && cur.day - kase.dayPlanted <= 45) {
      const fresh = cur.r31.cases.find((c) => c.id === kase.id);
      if (fresh && fresh.status === "served") {
        let dig = fresh.dig;
        if (fresh.target !== "warden") dig = clamp(dig + 2 + rand() * 4, 0, 100);
        const pressure = fresh.pressure + pressurePace(cur, fresh) * 0.35 + rand() * 2;
        cur = withCase(cur, { ...fresh, dig, pressure });
        if (pressure >= 100) {
          const blown = exposeCase(cur, fresh.id, "investigation");
          cur = blown.state;
          notes.push(blown.note);
        } else if (dig >= 100) {
          const blown = exposeCase(cur, fresh.id, "dug");
          cur = blown.state;
          notes.push(blown.note);
        }
      }
    }
  }

  // --- The harbor plants frames of its own. ---
  const pacing = cur.day - cur.r31.lastNpcFrameDay >= 3 && cur.day >= 3;
  if (pacing && cur.sentence <= 0) {
    // Against the Warden.
    const openAgainstMe = cur.r31.cases.some((c) => c.target === "warden" && c.status === "open");
    if (!openAgainstMe && !cur.arrestPending && cur.day - cur.r31.lastPlayerFramedDay >= 5) {
      const enemies = CAST.filter(
        (c) => !cur.dead.includes(c.id as NpcId) && !cur.allies.includes(c.id as NpcId) && !cur.clan.includes(c.id as NpcId) && (cur.relationships[c.id as NpcId] ?? 0) <= -45,
      );
      const motivated: { framer: string; label: string }[] = enemies.map((c) => ({ framer: c.id, label: "an enemy's hand" }));
      if (cur.rivalPower >= 55 && !cur.dead.includes("rook")) motivated.push({ framer: "rook", label: "a rising hand" });
      if (cur.villainId && cur.villainId !== "warden" && !cur.dead.includes(cur.villainId as NpcId) && cur.reputation >= 40)
        motivated.push({ framer: cur.villainId, label: "the chair's hand" });
      if (cur.cassianDeals >= 1) motivated.push({ framer: "proxy:shadow", label: "a quiet hand" });
      if (cur.factions.ledger <= 25) motivated.push({ framer: "proxy:ledger", label: "a Pale Ledger hand" });
      const chance = motivated.length === 0 ? 0 : 0.1 + 0.05 * Math.min(3, motivated.length);
      if (motivated.length > 0 && rand() < chance) {
        const pick = motivated[Math.floor(rand() * motivated.length)]!;
        const offense = FRAME_OFFENSES[Math.floor(rand() * 6)]!;
        const quality = clamp(40 + Math.floor(rand() * 30), 5, 95);
        const seq = cur.r31.seq + 1;
        const kase: FrameCase = {
          id: `f${seq}`,
          framer: pick.framer,
          framerName: "",
          publicLabel: pick.label,
          target: "warden",
          offense: offense.id,
          method: ["plant", "witness", "forge", "point"][Math.floor(rand() * 4)]!,
          quality,
          pressure: 4,
          dig: 0,
          looseEnds: 2,
          intermediary: pick.framer.startsWith("proxy"),
          alibi: 20,
          tariffDays: frameTariffDays(cur, offense.id, quality),
          imposedDays: 0,
          status: "open",
          dayPlanted: cur.day,
          trialDay: cur.day + 2,
          releaseDay: 0,
          tendDay: 0,
          defendDay: 0,
          targetServing: false,
        };
        cur = {
          ...cur,
          r31: { ...cur.r31, seq, lastNpcFrameDay: cur.day, lastPlayerFramedDay: cur.day, cases: [...cur.r31.cases, kase].slice(-24), stats: { ...cur.r31.stats, framed: cur.r31.stats.framed + 1 } },
        };
        cur = pushNews(
          cur,
          "A PAGE AGAINST THE WARDEN",
          `The Crier prints it carefully, the way careful ink is printed when the Watch is listening: a case is being assembled against the Warden — ${offense.name.toLowerCase()} — and the evidence, say the whispers, is "uncommonly complete." Cases that arrive complete usually had a carpenter. The Watch comes in two dawns, unless the case comes apart first. The Framing panel holds your defense: challenge it, witness against it, dig for its seams.`,
          "against",
          "warden",
        );
        notes.push(`Somebody is framing YOU: ${offense.name.toLowerCase()}, evidence at ${quality}, the Watch due in two dawns. The hand is ${pick.label} — for now. Your defense lives in the Framing panel, and digging can turn the whole case around.`);
      }
    }
    // Soul against soul.
    if (cur.day - cur.r31.lastNpcFrameDay >= 3 && rand() < 0.1) {
      const framers = (["vex", "lace", "corin", "rook", "mara", cur.villainId] as string[]).filter(
        (id, i, arr) => id && arr.indexOf(id) === i && id !== "warden" && !cur.dead.includes(id as NpcId) && (cur.r14.npcJailed[id] ?? 0) <= cur.day,
      );
      const targets = CAST.filter(
        (c) =>
          !cur.dead.includes(c.id as NpcId) &&
          !framers.includes(c.id) &&
          !cur.allies.includes(c.id as NpcId) &&
          !cur.clan.includes(c.id as NpcId) &&
          cur.partnerId !== c.id &&
          (cur.r14.npcJailed[c.id] ?? 0) <= cur.day &&
          !cur.r31.cases.some((k) => k.target === c.id && (k.status === "open" || k.status === "convicted")),
      );
      if (framers.length > 0 && targets.length > 0) {
        const framer = framers[Math.floor(rand() * framers.length)]!;
        const target = targets[Math.floor(rand() * targets.length)]!;
        const offense = FRAME_OFFENSES[Math.floor(rand() * FRAME_OFFENSES.length)]!;
        const quality = clamp(38 + Math.floor(rand() * 32), 5, 95);
        const seq = cur.r31.seq + 1;
        const kase: FrameCase = {
          id: `f${seq}`,
          framer,
          framerName: "",
          publicLabel: "a rival's hand",
          target: target.id,
          offense: offense.id,
          method: ["plant", "witness", "forge", "point"][Math.floor(rand() * 4)]!,
          quality,
          pressure: 4,
          dig: 0,
          looseEnds: 2,
          intermediary: false,
          alibi: 15,
          tariffDays: frameTariffDays(cur, offense.id, quality),
          imposedDays: 0,
          status: "open",
          dayPlanted: cur.day,
          trialDay: cur.day + 1,
          releaseDay: 0,
          tendDay: 0,
          defendDay: 0,
          targetServing: false,
        };
        cur = {
          ...cur,
          r31: { ...cur.r31, seq, lastNpcFrameDay: cur.day, cases: [...cur.r31.cases, kase].slice(-24) },
        };
        cur = pushNews(
          cur,
          `TAKEN AT DAWN — ${(castNameOf(target.id as NpcId) ?? target.id).toUpperCase()} HELD`,
          `The Watch took ${castNameOf(target.id as NpcId) ?? target.id} at dawn on the matter of ${offense.name.toLowerCase()} — not your doing, this one; the harbor frames its own, in its own seasons, for its own reasons. The evidence is "uncommonly complete." The harbor has begun, lately, to hear that phrase the way it hears a wrong note in the bell.`,
          "plain",
          target.id,
        );
        notes.push(`${castNameOf(target.id as NpcId) ?? target.id} was taken at dawn on a charge of ${offense.name.toLowerCase()} — the harbor's own framing, not yours. Whether it holds is the investigation's business now.`);
      }
    }
  }

  return { state: cur, notes };
}

/** One line for the freeform judge: the Warden's standing in the
 *  framing book — plants live, cases pending, exposures suffered. */
export function round31ContextLine(s: GameState): string {
  if (!s.r31) return "";
  const mine = s.r31.cases.filter((c) => c.framer === "warden" && (c.status === "open" || c.status === "convicted"));
  const against = activeCaseAgainstPlayer(s);
  const parts: string[] = [];
  if (mine.length > 0)
    parts.push(
      `The Warden has ${mine.length} planted frame${mine.length === 1 ? "" : "s"} live (${mine.map((c) => `on ${targetName(s, c.target)}, pressure ${Math.floor(c.pressure)}/100`).join("; ")}). If one is exposed, the Warden takes the framed person's sentence.`,
    );
  if (against)
    parts.push(
      against.status === "convicted"
        ? `The Warden is serving a sentence for a crime somebody framed them for (${(frameOffenseOf(against.offense)?.name ?? against.offense).toLowerCase()}); the frame can still be exposed by digging or investigation, which frees them and sentences the framer.`
        : `A frame is being built against the Warden (${(frameOffenseOf(against.offense)?.name ?? against.offense).toLowerCase()}, evidence quality ${against.quality}, digging ${Math.floor(against.dig)}/100). The hand behind it is ${against.framerName || against.publicLabel} — never name a framer the discovery hasn't earned.`,
    );
  if (s.r31.stats.exposed > 0)
    parts.push(`The harbor has exposed ${s.r31.stats.exposed} of the Warden's frames before; the record and the reputation both carry it.`);
  return parts.join(" ");
}
