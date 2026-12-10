// Round twenty — WHO KNOWS, THE PRESS, AND THE AFTERMATH.
//
// A. KNOWLEDGE IS PER-PERSON. The government has known who the
// quiet man is since before the Warden was born into this story —
// it is, in part, why there is a standstill. The PLAYER knows
// nothing until the investigation earns it, piece by piece: levels,
// quests, clues, proof, paper. Between those poles, every important
// soul in the harbor holds their own portion of the truth — knows,
// suspects, or is ignorant — and their portion CHANGES in play:
// the Warden can carry the truth to them (and be believed exactly
// as far as the paper carries), they can be burned by him and start
// asking questions, his open plays can teach the harbor by inches.
//
// The deepest piece is gated latest of all: the chair was never
// the top of the story. Its holder was a puppet — moved, funded,
// aimed — like every character, NPC, and player who has ever fallen
// into the quiet man's weather. That truth is not early copy. It is
// earned at the hunt's late stages, and it lands differently on a
// living puppet than on a dead one's memory.
//
// THE NO-IMMUNITY LAW (the round's second spine): knowing his name
// makes NO ONE safe from him. Not the officials who have known him
// longest — he maneuvers them still. Not the figures the Warden has
// personally convinced. Not other Wardens in shared harbors, where
// his influence arrives the way it arrives everywhere: through
// proxies, planted ink, turned souls, framed paper — faint signals,
// no flags, no system-level tell. The ONLY defenses in this design
// are attention, clues, and the paper trail. Outcomes differ by
// what a person has actually noticed and proven — never by what
// they are.
//
// B. THE PRESS, UPGRADED. Two papers now: the Harbor Crier
// (independent, mostly) and the Harbor Gazette (the government's
// beautiful voice), with named reporters whose reliability and
// slant ride on every byline. Stories DEVELOP across days and are
// CORRECTED in print when the first ink was wrong. Rumors are a
// tier of their own — plantable by the quiet man, by the
// government, and by the Warden — and debunks print when proof
// lands. Reporters seek the Warden's own quote after great deeds.
// Citizens answer in the letters page. Headlines move the cargo
// market for a day or two. The classifieds carry real jobs,
// bounties, funerals, weddings, and the missing. Great events get
// special editions. And every story about the Warden is kept in
// the press book — their public life, bound.
//
// C. THE AFTERMATH. When the story ends and the Warden keeps
// living, the world reshapes around the fate THEY chose for the
// quiet man — kill, cell, or freedom — and every branch keeps
// having consequences forever. The branches are mutually exclusive
// per run, read once from the world's own record. What the killed
// branch holds is not written here, or anywhere, before its dawn:
// this file schedules a day and keeps a silence, and the silence
// is load-bearing. (The audit greps for the shape of that silence.)

import {
applyEffects,
addJournal,
cassianDiscovered,
CAST,
type GameState,
type JailPlot,
type KnowledgeState,
type NewsItem,
type NpcId,
} from "./types";
import { pushNews, trendingTopic } from "./round8";
import { npcName, wardenProwess } from "./round12";
import { proofScore } from "./round16";
import { OFFICIALS, officialState, cassianGone } from "./round17";
import { CHILD_YEAR_DAYS } from "./round7";
import { childBondFor, decidePath, hash01, parentCruelty, pathNote, penanceFor } from "./slain";

export type R20Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R20Result => ({ state, note });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const withR20 = (s: GameState, patch: Partial<GameState["r20"]>): GameState => ({
  ...s,
  r20: { ...s.r20, ...patch },
});
export { withR20 };

const gate = (s: GameState, key: string): boolean => s.r20.r20Day[key] === s.day;
const stamp = (s: GameState, key: string): GameState =>
  withR20(s, { r20Day: { ...s.r20.r20Day, [key]: s.day } });

// ================= A. Who knows =================

export interface KnowledgeFigure {
  id: string; // a cast id, or "official:<id>" for the government's officers
  name: string;
  initial: KnowledgeState;
  note: string; // how their portion of the truth sits on them
}

/** The harbor's principals, and what each holds of the quiet truth
 *  before the Warden ever speaks. The government KNOWS — all five
 *  officers, from the beginning; it is the standstill's other half.
 *  A handful of the cast suspect, each for their own reason. The
 *  chair's holder is ignorant: the puppet does not know. That is
 *  not a gap in the design. That IS the design. */
export const KNOWLEDGE_FIGURES: KnowledgeFigure[] = [
  ...OFFICIALS.map((o) => ({
    id: `official:${o.id}`,
    name: o.name,
    initial: "knows" as KnowledgeState,
    note: `${o.office}. The government has always known; knowing is what the standstill is made of. It has not made the office safe — he has maneuvered every one of them, on matters great and small, and will again.`,
  })),
  { id: "anselm", name: "Father Anselm", initial: "suspects", note: "The seal of confession: shapes have been whispered to him that agree too well, in a voice he may not repeat. He suspects a hand. He cannot say whose, and would not if he could." },
  { id: "lace", name: "The Widow Lace", initial: "suspects", note: "A spymistress smells a second hand inside her own web — threads she did not lay, pulled at hours she did not choose. She suspects. She has priced saying so, and the price is why she hasn't." },
  { id: "rook", name: "Sable Rook", initial: "suspects", note: "The Ledger's rising hand has noticed doors opening a half-breath before she knocks, and patrons whose generosity has no book. Suspicion, in Rook, is a tool being sharpened." },
  { id: "isolde", name: "Cmdr. Isolde Brandt", initial: "suspects", note: "The Watch's conscience: too many files agree too neatly, too many witnesses remember the same sentence. She suspects the harbor is being written by someone. Her code forbids her the shape of the thought." },
  { id: "vex", name: "Vex Halloran", initial: "ignorant", note: "The Creditor believes the book is his, the chair is his, the weather is his own making. Nothing in his life has ever told him otherwise. That is the cruelest part of the whole arrangement." },
  { id: "corin", name: "Corin Ash", initial: "ignorant", note: "The bookkeeper counts what he is given to count. Some columns arrive already totaled, in a hand he has never thought to wonder about." },
  { id: "kasper", name: "Kasper Venn", initial: "ignorant", note: "The market's ear hears prices move before news exists to move them, and has decided, comfortably, that he is simply very good." },
  { id: "mara", name: "Mara Quinn", initial: "ignorant", note: "The dock crews' voice: she knows every grievance on the rows by name, and not one of them is the real one." },
  { id: "verity", name: "Sister Verity Lorn", initial: "ignorant", note: "The cells' advocate has sat with a hundred condemned and heard a pattern none of them could name. She files it under the harbor's sorrow, which is where he prefers his work filed." },
  { id: "fen", name: "Fenwick Aldo", initial: "ignorant", note: "Fen prices everything. The one account he has never been shown is the one his own prices keep settling." },
];

export const knowledgeFigureById = (id: string) =>
  KNOWLEDGE_FIGURES.find((f) => f.id === id);

/** What one soul currently holds of the quiet truth. A run's book
 *  overrides the starting portion; the starting portion is the
 *  harbor as the Warden found it. */
export function knowledgeOf(s: GameState, figureId: string): KnowledgeState {
  const held = s.r20.knowledge[figureId];
  if (held) return held;
  return knowledgeFigureById(figureId)?.initial ?? "ignorant";
}

function setKnowledge(s: GameState, figureId: string, k: KnowledgeState): GameState {
  if (knowledgeOf(s, figureId) === k) return s;
  return withR20(s, {
    knowledge: { ...s.r20.knowledge, [figureId]: k },
    knowledgeDay: { ...s.r20.knowledgeDay, [figureId]: s.day },
  });
}

/** Is this figure in a state to be told anything at all? The dead
 *  and the celled hold their portion where it fell. */
function figureReachable(s: GameState, figureId: string): boolean {
  if (figureId.startsWith("official:")) {
    const st = officialState(s, figureId.slice("official:".length));
    return st.fate !== "dead" && st.fate !== "jailed";
  }
  if (s.dead.includes(figureId as NpcId)) return false;
  if ((s.r14.npcJailed[figureId] ?? 0) > s.day) return false;
  return true;
}

/** Carry the truth to one soul. What they do with it is decided by
 *  the PAPER, not by their rank, their office, or their prior
 *  portion: proof 6+ convinces outright; middling paper raises
 *  suspicion; thin paper is a rumor in a Warden's mouth, believed
 *  or not on the day. And a warning the panel prints in plain ink:
 *  a convinced soul is not a protected one. He has played the
 *  knowing before. He is playing some of them now. */
export function shareTruth(s: GameState, figureId: string, rand: () => number = Math.random): R20Result {
  if (!cassianDiscovered(s))
    return done(s, "There is nothing to carry yet. A truth this size is not told into existence — it is earned first: clues, verification, proof, until the name itself is yours to speak. (The hunt comes first. It always came first.)");
  const fig = knowledgeFigureById(figureId);
  if (!fig) return done(s, "That soul is not one of the harbor's principals in this matter.");
  if (!figureReachable(s, figureId))
    return done(s, `${fig.name} cannot be told — death and the cells hold their portion of the truth where it fell.`);
  if (gate(s, `tell_${figureId}`))
    return done(s, `You have carried the truth to ${fig.name} once today. A thing this size is planted, not poured; give it a dawn to be weighed.`);
  const before = knowledgeOf(s, figureId);
  if (before === "knows")
    return done(s, `${fig.name} already knows — has known, in their own way, and it has not once made them unplayable. Watch them still be maneuvered on the small matters, Warden, and learn the lesson the whole harbor is paying tuition for: knowing is information. It was never armor.`);

  const proof = proofScore(s);
  let cur = stamp(s, `tell_${figureId}`);
  cur = withR20(cur, { truthsTold: cur.r20.truthsTold + 1 });

  // The chair's holder, told with the puppet truth in hand, learns
  // the worst version: not just who — but what they have BEEN.
  const isChair = !figureId.startsWith("official:") && s.villainId === figureId;
  if (isChair && cur.r20.puppetKnown) {
    cur = setKnowledge(cur, figureId, "knows");
    cur = applyEffects(cur, { factions: { ledger: -8 } }).state;
    cur = { ...cur, flags: cur.flags.includes("chair_knows_strings") ? cur.flags : [...cur.flags, "chair_knows_strings"] };
    cur = addJournal(cur, "The puppet, told",
      `I showed ${fig.name} the whole shape: the funding with no book, the doors that opened early, the patrons whose generosity had no name — and at the end of the corridor of paper, the quiet man, holding strings that were never cut because they were never seen. A person can survive learning they have an enemy. Learning they have been an INSTRUMENT is a different weather. The chair's house will feel this in its standing before the week is out — a puppet who knows is a puppet no longer, which makes them either the most dangerous ally in Vesskar or its next catastrophe. Possibly both, in sequence.`);
    return done(cur, `TOLD — and for ${fig.name} it is not information, it is demolition. The proof holds (proof ${proof}), and under it, the puppet truth: years of their own reign, re-read as someone else's handwriting. The Ledger's standing cracks (−8) as the knowledge moves through the house like a rumor of fire. What a puppet does with cut strings is the next story. Watch it be written.`);
  }

  if (proof >= 6) {
    cur = setKnowledge(cur, figureId, "knows");
    cur = addJournal(cur, "A truth, carried",
      `${fig.name} read the file the way it was built to be read: page by page, no flinching, until the name at the end of it was simply a fact in the room. They know now. I wrote in the margin what I must not forget: knowing changes what they can do. It does not change what can be done TO them. He has maneuvered the knowing for nineteen years. Some of the people I am counting on are being counted on by him, tonight, on some small matter I will never see.`);
    return done(cur, `${fig.name} KNOWS. The paper carried it (proof ${proof} — verified pages, not a Warden's say-so), and there is no unsaying a thing proven in a quiet room. One more soul in the harbor holds the whole truth — and holds it the way everyone holds it: as information, not immunity. He can still be played. So can they. So, on the wrong day, can you.`);
  }
  if (proof >= 3) {
    cur = setKnowledge(cur, figureId, "suspects");
    return done(cur, `${fig.name} now SUSPECTS. The paper you hold (proof ${proof}) is real but not yet whole — enough to teach them the shape of a hand in the harbor's weather, not enough to name it in a room and survive the naming. Suspicion is its own instrument: they will watch differently now, and some doors that opened for him will open a half-breath slower. Bring more paper and finish it.`);
  }
  // Thin paper: a rumor in a Warden's mouth. Believed or not on the
  // day — and word of the asking can travel back to the wrong ear.
  if (rand() < 0.5) {
    cur = setKnowledge(cur, figureId, "suspects");
    return done(cur, `${fig.name} half-believes you. Your paper is thin (proof ${proof}) — a shape, a coincidence of timings, a name spoken carefully — and half-belief is what it buys: suspicion, privately held, deniable in company. It is a beginning. It is not a wall. Finish the file before you lean on it.`);
  }
  if (rand() < 0.35) {
    cur = { ...cur, r18: { ...cur.r18, cassianStanding: clamp(cur.r18.cassianStanding + 3, 0, 100) } };
    return done(cur, `${fig.name} did NOT believe you — worse, the asking was repeated, in company, as a curiosity: the Warden is going about naming quiet men on thin paper. Word travels uphill in this harbor. Somewhere, a man recalculates the cost of you (his standing +3). Thin paper, spoken aloud, is a gift to the person it accuses.`);
  }
  return done(cur, `${fig.name} heard you out and set it aside — a Warden's worry, on a busy day, with proof ${proof} that would not convict a pickpocket. They hold nothing new. The harbor is full of people who were told true things too early and filed them under weather. Come back with the file, not the fear.`);
}

/** THE PUPPET TRUTH — the deepest piece of the whole story, gated
 *  latest by design: the hunt's third stage (his life, assembled)
 *  must be in hand before the chair's strings can even be seen.
 *  Learning it changes the board: a living holder can be told what
 *  they have been, and the harbor's principals who hear it second-
 *  hand begin, some of them, to suspect. */
export function uncoverPuppetTruth(s: GameState): R20Result {
  if (!cassianDiscovered(s))
    return done(s, "There is a deeper page under the story you are still earning. It does not open for the unready — it barely opens for the ready. (The hunt comes first: the name, then the life, then this.)");
  if (s.r20.puppetKnown)
    return done(s, "You hold the puppet truth already. It does not get lighter for being carried; it gets heavier, the way all true things do in this harbor.");
  if (!s.r18.lifeStoryKnown && !s.r18.intentionsKnown)
    return done(s, "Not yet. The strings on the chair can only be SEEN once his life is assembled — who he is, where the money learned to move, why the chair's reign kept rhyming with a quiet man's convenience. Assemble his life story first (the hunt's third stage), and then look at the chair again. You will not be able to unsee it.");
  let cur = withR20(s, { puppetKnown: true });
  cur = { ...cur, flags: cur.flags.includes("puppet_truth_known") ? cur.flags : [...cur.flags, "puppet_truth_known"] };
  // The holder, if living, starts — only starts — to feel the weight.
  const holder = s.villainId as string;
  if (holder && !s.dead.includes(holder as NpcId) && knowledgeOf(cur, holder) === "ignorant")
    cur = setKnowledge(cur, holder, "suspects");
  cur = addJournal(cur, "The puppet truth",
    "It was never the chair. Read the reign again with his life open beside it: the loans that arrived before the need, the rivals who fell at the convenient hour, the doors in the Watch house that opened a half-breath early for nineteen years. The Creditor was a hand — a strong hand, a cruel one, a hand that believed every motion was its own — with strings on it, held by the quietest man in Vesskar. And he is not the only puppet in the story. He is only the biggest. Every soul the quiet man has ever funded, forgiven, informed, or saved is a hand that might be moved. Including, on the wrong day, mine. That is the whole truth's shape: not a villain behind the villain, but a WEATHER behind the world — and weather does not care that you have learned to read it. It rains anyway. Carry an umbrella of paper.");
  return done(cur, "THE PUPPET TRUTH, EARNED. The chair was never the top of this story: its holder was moved — funded, aimed, protected, and spent — by the quiet man, the way he moves everyone who falls into his weather: characters, harbor souls, Wardens. The holder, if they live, has begun to suspect the weight on their own hands (their portion rises to SUSPECTS) — and a puppet who can be SHOWN the strings, with this truth in your hand and the paper under it, is a door no other key opens. (Tell the chair, from this panel, and watch a reign re-read itself.)");
}

/** The harbor learns by inches, on its own: souls connected to his
 *  traced kills start asking shaped questions; his open plays teach
 *  the watching city. Nobody's portion moves because of who they
 *  are — only because of what has actually happened near them. */
function harborLearns(cur: GameState, rand: () => number, note: (t: string) => void): GameState {
  const seenKills = cur.r20.r20Day["killsSeen"] ?? 0;
  const kills = cur.r17.cassianKills.length;
  if (kills > seenKills) {
    cur = withR20(cur, { r20Day: { ...cur.r20.r20Day, killsSeen: kills } });
    if (rand() < 0.6) {
      const candidates = KNOWLEDGE_FIGURES.filter(
        (f) => knowledgeOf(cur, f.id) === "ignorant" && figureReachable(cur, f.id),
      );
      const pick = candidates[Math.floor(rand() * candidates.length)];
      if (pick) {
        cur = setKnowledge(cur, pick.id, "suspects");
        note(`${pick.name} has begun, quietly, to ask the shape of questions that have no safe answer. A death in their orbit agreed too well with a quiet man's convenience. Suspicion is how the harbor learns: one burned soul at a time.`);
      }
    }
  }
  const seenPlays = cur.r20.r20Day["playsSeen"] ?? 0;
  if (cur.r18.openPlays > seenPlays) {
    cur = withR20(cur, { r20Day: { ...cur.r20.r20Day, playsSeen: cur.r18.openPlays } });
    if (rand() < 0.4) {
      const candidates = KNOWLEDGE_FIGURES.filter(
        (f) => knowledgeOf(cur, f.id) === "ignorant" && figureReachable(cur, f.id),
      );
      const pick = candidates[Math.floor(rand() * candidates.length)];
      if (pick) {
        cur = setKnowledge(cur, pick.id, "suspects");
        note(`An open play teaches the watching city: ${pick.name} saw a courtesy land like a blade and has started, privately, to suspect a hand behind the harbor's weather.`);
      }
    }
  }
  return cur;
}

/** Even the knowing get played. Post-discovery, on no schedule
 *  anyone can read, a principal — KNOWING or not, it makes no
 *  difference to him — is maneuvered on some matter of the day:
 *  a story repeated in the wrong room, a signature a day early,
 *  a door held open for the wrong guest. The regard cost is real.
 *  The lesson is the law: information is not armor. */
function theKnowingGetPlayed(cur: GameState, rand: () => number, note: (t: string) => void): GameState {
  if (!cassianDiscovered(cur) || cassianGone(cur)) return cur;
  if (rand() >= 0.12) return cur;
  const castFigures = KNOWLEDGE_FIGURES.filter(
    (f) => !f.id.startsWith("official:") && figureReachable(cur, f.id),
  );
  const pick = castFigures[Math.floor(rand() * castFigures.length)];
  if (!pick) return cur;
  const id = pick.id as NpcId;
  const before = cur.relationships[id] ?? 0;
  cur = { ...cur, relationships: { ...cur.relationships, [id]: clamp(before - 8, -100, 100) } };
  note(`${pick.name} — who ${knowledgeOf(cur, pick.id) === "knows" ? "KNOWS the quiet truth entire" : knowledgeOf(cur, pick.id) === "suspects" ? "suspects the hand behind the weather" : "knows nothing at all"} — was nonetheless played this week: a story repeated in exactly the wrong room, in exactly his phrasing. Knowing was never armor, Warden. It was only ever information. (Their regard for you cools −8: his work, wearing their face.)`);
  return cur;
}

// ================= B. The press, upgraded =================

export interface ReporterDef {
  id: string;
  name: string;
  outlet: "crier" | "gazette";
  beat: string;
  reliability: number; // 0..100 — how often their ink survives checking
  note: string;
}

/** The harbor's pens. Two papers, four working reporters, and an
 *  editor who answers to no one living. Reliability is a property
 *  of the REPORTER, printed on the byline, so the harbor — and the
 *  Warden — learn whose ink to trust and whose to price. */
export const REPORTERS: ReporterDef[] = [
  { id: "dessa", name: "Dessa Linn", outlet: "crier", beat: "courts, cells & consequences", reliability: 88, note: "The Crier's senior hand. Checks twice, prints once, corrects in the open when the first ink was wrong — which is why her corrections are believed." },
  { id: "matteo", name: "Matteo Rusk", outlet: "crier", beat: "society & the wards", reliability: 52, note: "Brilliant, beloved, first with every story that flatters the powerful — and, though he will never know it, sometimes handed his facts by a quiet man who prices gratitude. His ink is a door other people walk through." },
  { id: "brigid", name: "Brigid Voss", outlet: "gazette", beat: "the Council & the Census", reliability: 74, note: "The Gazette's senior hand. The government's version, written beautifully enough to be mistaken for the harbor's own opinion. Accurate on facts; curated on which facts exist." },
  { id: "sef", name: "Sef Aldana", outlet: "gazette", beat: "the lanes at night", reliability: 38, note: "A stringer paid by the column-inch who prints first and checks at leisure. Half his rumors are weather. The other half are somebody's weapon, and he rarely knows whose." },
];

export const OUTLETS = {
  crier: { name: "The Harbor Crier", line: "Independent since the Charter; prints deeds, deaths, and verdicts, and corrects itself in the open." },
  gazette: { name: "The Harbor Gazette", line: "The Council's own sheet: the harbor as the government wishes it remembered. Beautifully written. Read it the way you read a suspect — with respect for the craft." },
} as const;

export const reporterById = (id: string) => REPORTERS.find((r) => r.id === id);

const SPECIAL_PATTERNS = [
  "THE CHAIR FALLS", "THE QUIET MAN, DEAD", "THE WEATHER, SENTENCED",
  "THE TRUE CHARTER, PRINTED", "MARTIAL LAW", "THE STANDSTILL, ENDED",
  "A LINE ENDS", "THE PEN, NAMED",
];
const MAJOR_PATTERNS = [
  "DEAD", "FALLS", "SENTENCED", "TAKEN", "ARREST", "EXPOS", "WAR",
  "VERDICT", "TRIAL", "RAID", "CAPTURED", "RESCUE", "MARTIAL",
];

function isMajor(item: NewsItem): boolean {
  if (item.special) return false;
  const h = item.headline.toUpperCase();
  return item.subject !== "harbor" || MAJOR_PATTERNS.some((p) => h.includes(p));
}
function isSpecial(item: NewsItem): boolean {
  const h = item.headline.toUpperCase();
  return SPECIAL_PATTERNS.some((p) => h.includes(p));
}

/** Whose pen takes a story: the beat decides first, the day and the
 *  headline break ties — deterministically, so a reload never
 *  re-assigns yesterday's ink. */
function assignReporter(item: NewsItem): ReporterDef {
  const h = item.headline.toUpperCase();
  const pool: ReporterDef[] =
    item.subject === "gov" || h.includes("COUNCIL") || h.includes("CENSUS") || h.includes("REGISTRY")
      ? [reporterById("brigid")!, reporterById("dessa")!]
      : item.subject === "warden"
        ? [reporterById("dessa")!, reporterById("matteo")!]
        : h.includes("DEAD") || h.includes("TRIAL") || h.includes("CELLS")
          ? [reporterById("dessa")!, reporterById("sef")!]
          : [reporterById("matteo")!, reporterById("sef")!, reporterById("dessa")!];
  const idx = Math.floor(hash01(`byline:${item.day}:${item.headline}`) * pool.length);
  return pool[Math.min(pool.length - 1, idx)]!;
}

function tierOf(item: NewsItem): NewsItem["tier"] {
  if (item.tier) return item.tier;
  const body = item.body.toLowerCase();
  const h = item.headline.toUpperCase();
  if (body.includes("invented") || body.includes("it is being said") || h.startsWith("IT IS SAID"))
    return "rumor";
  if (h.includes("DEAD") || h.includes("SENTENCED") || h.includes("VERDICT") || h.includes("TRIAL"))
    return "verified";
  return "report";
}

/** Headlines move markets. A shortage, a war, a fever, a scandal —
 *  for a day or two the cargo exchange prices the NEWS, not the
 *  goods. Bounded (±40%), expiring, one shock at a time: the harbor
 *  can only panic about one thing at once. */
const SHOCK_RULES: { match: string[]; goodId: string; pct: number; label: string }[] = [
  { match: ["grain", "shortage", "famine", "market fire"], goodId: "grain_crate", pct: 25, label: "Grain panic on the exchange — the wards are pricing bread like jewelry." },
  { match: ["war"], goodId: "iron_fittings", pct: 20, label: "War ink: crane iron is being bought by people who do not own cranes." },
  { match: ["fever", "sickness", "plague"], goodId: "fever_crate", pct: 30, label: "Fever in the headlines — fever-bark is worth its weight in promises." },
  { match: ["silk"], goodId: "silk_crates", pct: 15, label: "Silk scandal on Counting-House Row — the drawers are opening and the price is moving." },
  { match: ["lamp", "oil"], goodId: "lamp_oil", pct: 15, label: "Oil in the news — every lit window in Vesskar just got more expensive to keep." },
];

function shockFor(item: NewsItem): { goodId: string; pct: number; label: string } | null {
  const text = `${item.headline} ${item.body}`.toLowerCase();
  for (const rule of SHOCK_RULES) if (rule.match.some((m) => text.includes(m))) return rule;
  return null;
}

const LETTER_PERSONAS = [
  "A dock-wife of the third row", "A retired Watchman", "A Counting-House clerk, unsigned",
  "A mother of the Veil Steps", "A ferryman, forty years on the water", "A young Warden's widow",
  "A stall-keeper of the Market Quarter", "A bell-ringer's apprentice",
];
const LETTER_VOICES: Record<string, string[]> = {
  for: [
    "Sir — I read your paper's account with my boy on my knee and told him: that is what a Warden is FOR. The harbor forgets its debts to the good slower than the other kind. — {from}",
    "To the Editor: whatever the Gazette says tomorrow, the wards were THERE. We know what we saw, and we are not ashamed to be grateful in print. — {from}",
  ],
  against: [
    "Sir — your paper prints the deed kindly. The lane where it happened does not. Come and take your tea where the consequences live, and write the second half. — {from}",
    "To the Editor: I have buried two husbands and outlived three Wardens, and I tell you the harbor can smell what your columns are paid not to. — {from}",
  ],
  plain: [
    "Sir — a small correction from a small reader: it did not happen at dusk, it happened at the bell, and half the row can swear it. The rest of your account stands. — {from}",
    "To the Editor: the harbor argues about everything in your pages except the one thing that matters — who profits. Ask that, and print the silence. — {from}",
  ],
};

/** The classifieds: rebuilt every dawn from the world's real
 *  state — the jobs board, the wanted poster, the fresh graves,
 *  the weddings, the missing. Functional paper. */
function buildClassifieds(s: GameState): GameState["r20"]["classifieds"] {
  const out: GameState["r20"]["classifieds"] = [];
  const day = s.day;
  const jobLines = [
    "HANDS WANTED — the Dockyards day-book takes names at dawn; steady work for steady backs.",
    "BELL-RINGERS — the Temple seeks two apprentices of good lung and better character.",
    "CLERKS — the Counting-House examines hands on the third day of the week; bring your own pen.",
    "FERRY CREWS — night crossings pay double and ask nothing about the day.",
  ];
  out.push({ day, kind: "job", text: jobLines[day % jobLines.length]! });
  if (s.heat >= 40)
    out.push({
      day, kind: "bounty",
      text: `REWARD POSTED — the Warden of this harbor, wanted on the Watch's book (heat ${Math.round(s.heat)}). Terms as printed at the Watch house. The poster is a physical thing; so is everything it causes.`,
    });
  const fresh = s.deaths.filter((d) => d.day >= day - 2);
  for (const d of fresh.slice(0, 2))
    out.push({ day, kind: "funeral", text: `FUNERAL NOTICE — ${npcName(d.npcId)}, of this harbor. The bell at dusk. The family asks that accounts be settled with the house, not at the grave.` });
  if (s.r17.capture)
    out.push({
      day, kind: "missing",
      text: `MISSING — ${s.r17.capture.whoName}, held against their will and their ransom unpaid. Any soul with knowledge of their keeping is asked — by people who will remember the asking — to come forward.`,
    });
  const recentBirth = s.lineage.find((l) => l.bornDay >= day - 2 && l.generation > 0);
  if (recentBirth)
    out.push({ day, kind: "notice", text: `BIRTHS — ${recentBirth.name}, of ${recentBirth.parents}, entered in the Temple tree. The harbor gains a citizen and several opinions.` });
  const notices = [
    "NOTICE — the Registry reminds citizens their scores are their own business and the government's. Both statements are official.",
    "NOTICE — the Bell Infirmary treats all comers at all hours. No score is read at its door. This notice is printed free, as always.",
    "NOTICE — lost: one harbor dog, answers to persistence. Found: the same, daily, at the Warden's post.",
    "NOTICE — the Gazette reminds subscribers that its account of any event is the authorized one. The Crier reminds its readers of nothing; they can read.",
  ];
  out.push({ day, kind: "notice", text: notices[day % notices.length]! });
  return out.slice(0, 8);
}

/** The dawn press pass: yesterday's ink gets its bylines, its
 *  outlet, its certainty tier; the Gazette answers the stories that
 *  matter with its own beautiful version; big stories open as
 *  developing arcs; the Warden's coverage is bound into the press
 *  book; reporters note the deeds they will want a quote for. */
function pressPass(cur: GameState): GameState {
  // The pass works on whatever ink it has not worked yet: items
  // carrying no byline, plus rumor-tier items still waiting for
  // their developing story to open. (The feed trims itself at
  // forty items; a count-based watermark would silently stop
  // processing new ink the first time the harbor got busy. The
  // stamp IS the watermark.)
  const fresh = cur.news.filter(
    (n) => !n.special && (!n.byline || (n.tier === "rumor" && n.arcId === undefined)),
  );
  if (fresh.length === 0) return withR20(cur, { pressSeen: cur.news.length });
  const news = [...cur.news];
  const additions: NewsItem[] = [];
  let arcs = [...cur.r20.arcs];
  let pressBook = [...cur.r20.pressBook];
  let interview = cur.r20.interview;
  let marketShock = cur.r20.marketShock;
  let specialDays = [...cur.r20.specialDays];

  for (const item of fresh) {
    const at = news.indexOf(item);
    if (item.special) continue;
    const reporter = item.byline ? reporterById(REPORTERS.find((r) => r.name === item.byline)?.id ?? "dessa")! : assignReporter(item);
    const stamped: NewsItem = {
      ...item,
      outlet: item.outlet ?? reporter.outlet,
      byline: item.byline ?? reporter.name,
      tier: tierOf(item),
    };
    if (at >= 0) news[at] = stamped;

    // The press book: everything about the Warden, bound.
    if (item.subject === "warden" && !pressBook.some((p) => p.day === item.day && p.headline === item.headline))
      pressBook = [...pressBook, stamped].slice(-60);

    // Developing stories open on major ink.
    if (isMajor(item)) {
      const arcId = `arc-${item.subject}-${item.day}`;
      const open = arcs.find((a) => a.subject === item.subject && a.closedDay === 0 && item.day - a.openedDay <= 6);
      if (open) {
        arcs = arcs.map((a) => (a.id === open.id ? { ...a, stage: Math.min(2, a.stage + 1), lastDay: item.day } : a));
        if (at >= 0) news[at] = { ...news[at]!, arcId: open.id };
      } else if (!arcs.some((a) => a.id === arcId)) {
        arcs = [...arcs, { id: arcId, subject: item.subject, title: item.headline, stage: 0, openedDay: item.day, lastDay: item.day, rumorBorn: stamped.tier === "rumor", corrected: false, closedDay: 0 }].slice(-12);
        if (at >= 0) news[at] = { ...news[at]!, arcId };
      }
      // A reporter wants the Warden's own words after a great deed.
      if (item.subject === "warden" && item.day >= cur.day - 1 && !interview && cur.day - (cur.r20.r20Day["interviewDay"] ?? -99) >= 3)
        interview = { topic: item.headline, day: cur.day };
    }

    // Headlines move markets — any headline, not only the majors:
    // a shortage is a shortage whether or not anyone died in it.
    if (!marketShock || marketShock.untilDay < cur.day) {
      const shock = shockFor(item);
      if (shock) marketShock = { label: shock.label, goodId: shock.goodId, pct: shock.pct, untilDay: cur.day + 2 };
    }

    // A rumor that opened no story is still worked ink: mark it so
    // tomorrow's pass leaves it in peace.
    if (stamped.tier === "rumor" && at >= 0 && news[at]!.arcId === undefined)
      news[at] = { ...news[at]!, arcId: "—" };

    // Special editions interrupt: one per dawn, ever.
    if (isSpecial(item) && item.day >= cur.day - 1 && !specialDays.includes(cur.day)) {
      specialDays = [...specialDays, cur.day].slice(-12);
      additions.push({
        day: cur.day,
        headline: "★ SPECIAL EDITION ★",
        body: `The presses stopped and re-plated for this: ${item.headline}. Extra boys on every corner, the Gazette and the Crier racing the same bells, and the whole harbor reading one story at one hour — the closest thing Vesskar has to a single thought.`,
        slant: "plain", subject: item.subject, outlet: "crier", byline: "The Editor", tier: "verified", special: true,
      });
    }

    // The rival sheet answers major stories with its own account.
    if (isMajor(item) && stamped.outlet === "crier" && hash01(`gazette:${item.day}:${item.headline}`) < 0.45) {
      const flipped: NewsItem["slant"] = item.subject === "warden" ? (item.slant === "for" ? "against" : "for") : item.slant;
      additions.push({
        day: cur.day,
        headline: `THE GAZETTE'S ACCOUNT — ${item.headline}`,
        body:
          item.subject === "warden"
            ? `The Gazette prints the same deed in the government's grammar: where the Crier saw a Warden, the Gazette sees ${flipped === "for" ? "an instrument of public order, deserving the harbor's thanks" : "a pattern the Council is watching with its usual patience"}. The facts agree. The harbor being governed by them does not.`
            : `The Gazette's account of the same events differs in the particulars it chooses to have. Readers of both papers now own two harbors, and live, as everyone must, in a third built from the difference.`,
        slant: flipped, subject: item.subject, outlet: "gazette", byline: "Brigid Voss", tier: "report",
      });
    }
  }

  let next: GameState = {
    ...cur,
    news: [...news, ...additions].slice(-40),
    r20: {
      ...cur.r20,
      pressSeen: Math.min(40, news.length + additions.length),
      arcs, pressBook, interview, marketShock, specialDays,
    },
  };
  return next;
}

/** Developing stories develop: follow-ups at intervals, and — for
 *  stories born as rumor — the printed CORRECTION when the checking
 *  catches up. A correction names what it corrects. It is the
 *  press's conscience, and the harbor prices papers by it. */
function developStories(cur: GameState, note: (t: string) => void): GameState {
  const arc = cur.r20.arcs.find((a) => a.closedDay === 0 && cur.day - a.lastDay >= 2 && a.stage < 3);
  if (!arc) return cur;
  let next = cur;
  const who = arc.subject === "warden" ? "the Warden" : arc.subject === "harbor" ? "the harbor" : npcName(arc.subject as NpcId);
  if (arc.rumorBorn && !arc.corrected && cur.day - arc.openedDay >= 3) {
    next = pushNews(next, "A CORRECTION",
      `The Crier corrects its account of ${arc.title}: the first ink was rumor wearing report's clothing, and the checking has caught up with it. What was printed is withdrawn, in the open, above the fold — which is either the paper's shame or its honor, and Dessa Linn, who signs the correction, insists in her own column that it is the second. The harbor prices the difference.`,
      "plain", arc.subject);
    const items = [...next.news];
    const last = items[items.length - 1]!;
    items[items.length - 1] = { ...last, outlet: "crier", byline: "Dessa Linn", tier: "verified", correctionOf: arc.title, arcId: arc.id };
    next = { ...next, news: items };
    next = withR20(next, {
      rumorsDebunked: next.r20.rumorsDebunked + 1,
      arcs: next.r20.arcs.map((a) => (a.id === arc.id ? { ...a, corrected: true, stage: Math.min(3, a.stage + 1), lastDay: cur.day, closedDay: a.stage + 1 >= 3 ? cur.day : 0 } : a)),
    });
    if (arc.subject === "warden") {
      next = applyEffects(next, { reputation: 3 }).state;
      note(`The Crier has printed a correction on the ${who} story — the rumor that opened it is withdrawn in daylight (reputation +3 as the harbor re-reads). Ink giveth, and ink, occasionally, giveth back.`);
    } else {
      note(`A correction in the Crier: the story of ${arc.title} began as rumor and has been withdrawn in print. The harbor updates its memory — slowly, and only where the paper is trusted.`);
    }
    return next;
  }
  const stageTexts = [
    `The papers return to ${arc.title}: a second day of asking has produced the usual harvest — two witnesses who agree, one who doesn't, and a silence from the quarter where the answers live. The story is not finished. In Vesskar, stories rarely are; they just change tense.`,
    `Follow-up on ${arc.title}: the harbor has had its days to price the thing, and the pricing is the news — doors that were open are shut, names that were spoken are spelled. ${who} wakes to a city that has finished deciding what it thinks, until the next edition.`,
  ];
  next = pushNews(next, `THE STORY, CONTINUED — ${arc.title}`,
    stageTexts[Math.min(stageTexts.length - 1, arc.stage)]!, "plain", arc.subject);
  const items = [...next.news];
  const last = items[items.length - 1]!;
  items[items.length - 1] = { ...last, outlet: "crier", byline: "Dessa Linn", tier: "report", arcId: arc.id };
  next = { ...next, news: items };
  const newStage = arc.stage + 1;
  next = withR20(next, {
    arcs: next.r20.arcs.map((a) => (a.id === arc.id ? { ...a, stage: newStage, lastDay: cur.day, closedDay: newStage >= 3 ? cur.day : 0 } : a)),
  });
  return next;
}

/** The letters page: how the harbor READ the news. Citizens write
 *  in their own voices; the drift of the city's mood follows the
 *  ink it believes. */
function lettersPage(cur: GameState, rand: () => number): GameState {
  const trend = trendingTopic(cur);
  if (!trend || rand() >= 0.4) return cur;
  if (cur.r20.letters.some((l) => l.day === cur.day)) return cur;
  const voices = LETTER_VOICES[trend.tone] ?? LETTER_VOICES.plain!;
  const text = voices[Math.floor(rand() * voices.length)]!;
  const from = LETTER_PERSONAS[Math.floor(rand() * LETTER_PERSONAS.length)]!;
  const letter = { day: cur.day, from, about: trend.subject, text: text.replace("{from}", from) };
  let next = withR20(cur, { letters: [...cur.r20.letters, letter].slice(-20) });
  if (trend.subject === "warden" && trend.tone === "for")
    next = applyEffects(next, { reputation: 1 }).state;
  if (trend.subject === "warden" && trend.tone === "against")
    next = applyEffects(next, { reputation: -1 }).state;
  return next;
}

/** The Warden's own quote, sought by the paper after a great deed.
 *  What you say — or refuse to — is printed, and the harbor reads
 *  the printing. Refusal is printed too. Everything is printed.
 *  That is rather the point of a press. */
export function giveInterview(s: GameState, tone: "defiant" | "humble" | "deflect" | "silence"): R20Result {
  const iv = s.r20.interview;
  if (!iv) return done(s, "No reporter is waiting on your words today. The papers seek the Warden's quote after great deeds — live greatly, or terribly, and mind the knock when it comes.");
  let cur = withR20(s, { interview: null, r20Day: { ...s.r20.r20Day, interviewDay: s.day } });
  if (tone === "silence") {
    cur = withR20(cur, { refusalsPrinted: cur.r20.refusalsPrinted + 1 });
    cur = applyEffects(cur, { reputation: -1 }).state;
    cur = pushNews(cur, "THE WARDEN DECLINES",
      `Asked for a word on ${iv.topic}, the Warden offered the harbor a closed door and a courteous nod. The Gazette prints the refusal as modesty; the Crier prints it as a sentence with the verb removed; the wards, left alone with the silence, fill it with whatever they were already carrying. (Reputation −1: an unfilled column fills itself.)`,
      "plain", "warden");
    return done(cur, "Printed: nothing — which the harbor reads as everything. A refusal is a quote with the words taken out, and every reader supplies their own. The next knock will come after the next great deed; the papers are patient because the deeds are not.");
  }
  const lines: Record<string, { quote: string; effect: string }> = {
    defiant: {
      quote: "\"Let the record show the harbor did this itself. I only held the door.\"",
      effect: "The defiant line travels: the lanes repeat it by nightfall, half in admiration, half in warning.",
    },
    humble: {
      quote: "\"Ask the people who paid for it what it cost. My part was the smallest coin in the purse.\"",
      effect: "The humble line lands where humble lines land in Vesskar: in the memory of everyone who has ever buried a hero and priced a braggart.",
    },
    deflect: {
      quote: "\"The bell rings at the same hour for everyone. I was simply awake for it.\"",
      effect: "A deflection so smooth the papers print it twice — once as wisdom, once as evidence. Matteo Rusk is already explaining what you really meant, in phrases you have never used, to readers who will believe him.",
    },
  };
  const line = lines[tone]!;
  cur = withR20(cur, { interviewsGiven: cur.r20.interviewsGiven + 1 });
  cur = applyEffects(cur, { reputation: tone === "humble" && s.karma >= 20 ? 2 : 1 }).state;
  cur = pushNews(cur, "THE WARDEN, IN THEIR OWN WORDS",
    `On ${iv.topic}, the Warden gave the Crier one sentence, and the harbor has been carrying it from mouth to mouth since the ink dried: ${line.quote} ${line.effect}`,
    tone === "defiant" ? "against" : "for", "warden");
  return done(cur, `Printed, in your own words: ${line.quote} The quote is in the press book now — part of the public life the harbor will remember you by, whether or not it resembles the private one.`);
}

/** Plant a rumor of your own. The harbor's cheapest weapon and its
 *  most honest mirror: the rumor tier exists because everyone uses
 *  it — the quiet man, the government, and now, with open eyes,
 *  you. Planted ink is a deed; the karma book charges it as one,
 *  and a printed correction can spend your credibility later. */
export function plantRumor(s: GameState, topic: "chair" | "council" | "rival"): R20Result {
  if (gate(s, "plant_rumor")) return done(s, "One planted story a dawn. Rumors, like fires, are set singly by careful hands.");
  if (s.gold < 10) return done(s, "Ink is not free: a planted story costs 10 gold — a stringer's supper, a printer's boy, a door left paid-open.");
  const rival = CAST.find((c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) <= -20);
  const subjects: Record<string, { subject: string; headline: string; body: string }> = {
    chair: {
      subject: s.villainId as string,
      headline: "IT IS SAID — THE CHAIR'S BOOK HAS A SECOND KEEPER",
      body: "It is being said in the wards — by persons who were there, whose names the paper withholds for their safety and its convenience — that the Ledger's book is not kept by the hand that signs it. No proof is offered. None, the tellers imply, is needed. The harbor repeats it at the speed of weather.",
    },
    council: {
      subject: "gov",
      headline: "IT IS SAID — THE CENSUS KEEPS TWO SCORES FOR ITS OWN",
      body: "It is being said that the Registry's beautiful public numbers and the numbers in the bound book are cousins, not twins. The Gazette calls the story a fabrication in tomorrow's edition, which the wards note is a day earlier than the Gazette usually bothers. The rumor, fed by the denial, eats well.",
    },
    rival: {
      subject: rival?.id ?? "harbor",
      headline: `IT IS SAID — ${rival ? npcName(rival.id).toUpperCase() : "A NAME"} KEEPS A SECOND SET OF BOOKS`,
      body: "It is being said — in the tone that ends discussions — that a certain harbor name keeps two sets of books: one for the Watch, one for the truth. The paper prints the saying, not the said. The harbor will do the rest, as it always does, at the speed of spite.",
    },
  };
  const pick = subjects[topic]!;
  let cur = { ...stamp(s, "plant_rumor"), gold: s.gold - 10 };
  cur = applyEffects(cur, { karma: -3 }).state;
  cur = { ...cur, news: [...cur.news, { day: cur.day, headline: pick.headline, body: pick.body, slant: "against" as const, subject: pick.subject, outlet: "gazette" as const, byline: "Sef Aldana", tier: "rumor" as const }].slice(-40) };
  cur = withR20(cur, { rumorsPlanted: cur.r20.rumorsPlanted + 1, pressSeen: cur.news.length });
  return done(cur, "Planted — in Sef Aldana's column, where rumors go to be believed by exactly the readers you hoped. It will develop like any story; and if the checking catches up with it, the correction will print like any correction, with your credibility in the margin (karma −3: the book charges planted ink as a deed, because it is one).");
}

// ================= C. The aftermath =================

/** The fate the world reshapes around, read ONCE from the record
 *  when free roam begins: he died by the Warden's resolution of the
 *  story, he is in the Salt Cells for the remainder of his life, or
 *  he is alive and at large — bargained with, driven out, exposed
 *  but breathing, reckoned with but walking, or simply never
 *  stopped at all. Mutually exclusive, because a man can only be
 *  one of those things, and permanent, because the harbor's memory
 *  is. */
export function cassianFateOf(s: GameState): "" | "killed" | "jailed" | "free" {
  if (s.r20.fate) return s.r20.fate;
  if (s.dead.includes("cassian" as NpcId)) return "killed";
  if ((s.r14.npcJailed["cassian"] ?? 0) > s.day + 100) return "jailed";
  return "free";
}

function initFate(cur: GameState, rand: () => number): GameState {
  const fate = cassianFateOf(cur);
  let next = withR20(cur, { fate, fateDay: cur.day });
  if (fate === "killed") {
    const deathDay = cur.deaths.find((d) => d.npcId === ("cassian" as NpcId))?.day ?? cur.day;
    next = withR20(next, {
      gemBornDay: deathDay - 9 * CHILD_YEAR_DAYS,
      gemDay: cur.day + 4 + Math.floor(rand() * 8),
    });
  } else if (fate === "jailed") {
    next = withR20(next, { jailNet: 70, jailNextPlot: cur.day + 3 });
  } else {
    next = withR20(next, { returnDay: cur.day + 10 + Math.floor(rand() * 9) });
  }
  return next;
}

const GEM_NAMES = ["Nils", "Oren", "Pavel", "Ilya", "Matto", "Ren", "Cas", "Theo"];

/** The discovery. It is not scheduled like a quest and not hinted
 *  like a secret: on an ordinary free-roam dawn, by an accident of
 *  errands — a drowned ferryman's effects, a deathbed confession
 *  from the woman who kept the house — the Warden learns what no
 *  living soul in Vesskar knows. From this dawn the world reshapes:
 *  the boy enters the harbor's real books — the tree, the children
 *  of the slain, the care of whoever the Warden chooses — and grows
 *  on the same clock as every child in this game, toward decisions
 *  that are his own. */
function discoverGem(cur: GameState, note: (t: string) => void): GameState {
  const name = GEM_NAMES[Math.floor(hash01(`gemname:${cur.seed}:${cur.r20.gemBornDay}`) * GEM_NAMES.length)]!;
  const lineageId = `gem-${cur.r20.gemBornDay}`;
  let next = withR20(cur, { gemFound: true, gemName: name, gemCaregiver: "ferryhouse" });
  next = {
    ...next,
    lineage: [
      ...next.lineage,
      {
        id: lineageId,
        name,
        parents: "Cassian Wren & a woman the harbor never named",
        generation: 1,
        bornDay: cur.r20.gemBornDay,
        diedDay: 0,
        note: "Entered in this tree by the Warden's own hand, years after the fact, from a ferry-woman's confession. Before this entry, no book in Vesskar held this name. None. The harbor buried a man and never knew it had left a citizen behind.",
      },
    ].slice(-160),
  };
  const bond = childBondFor(lineageId, "Cassian Wren");
  const cruelty = parentCruelty(next, "cassian");
  const path = decidePath(bond, cruelty, 0, 9);
  const rec = {
    lineageId, name, parentId: "cassian", parentName: "Cassian Wren",
    killer: "warden", path, bond, cruelty, treatment: 0,
    decidedDay: cur.day,
    penanceGold: path === "forgive" ? penanceFor(bond, 0) : 0,
    penanceDone: false, parentAlive: false, funeralHonored: false,
    funeralSeen: false, majority: false, softDawns: 0, lastSupportDay: -99, settled: false,
  };
  next = { ...next, r13: { ...next.r13, slain: { ...next.r13.slain, [lineageId]: rec } } };
  next = {
    ...next,
    lineage: next.lineage.map((e) =>
      e.id === lineageId ? { ...e, note: `${e.note} ${pathNote(name, "Cassian Wren", "the Warden", path)}`.trim() } : e,
    ),
  };
  next = addJournal(next, "The ferry house",
    `Maera the ferry-woman is dying, and dying people in this harbor confess upward — to whoever they think can carry it. She carried HIM, once: not the man, the man's leavings. A house above the ferry landing, paid for in coin that came through three hands, a woman who never gave the harbor her name, and a boy. Nine years old when his father died — by my hand, in a room with no intermediary — and nine years a secret the size of a person. No one knows. Not the government that hunted his father, not the Ledger that served him, not one soul in the harbor's books. The boy knows his father is dead. He does not know by whom, or what his father was, or what the harbor owes his bloodline and what his bloodline owes the harbor. All of that arrives with the years, the way it arrives for every child in this game: as decisions, his own, made from what he is told and what he is shown and how the house that raises him treats the truth. I have written his name in the tree. The story is not over. It has changed its name.`);
  note(`A dying ferry-woman has confessed the harbor's best-kept secret to the one person who can carry it: the quiet man left a child. A boy of nine at his father's death, hidden above the ferry landing, known to NO ONE — until this dawn. The game reshapes around him now: he is in the tree, he grows on the world's clock, and what he becomes is his own decision, argued by whoever raises him.`);
  return next;
}

/** What the Warden decides for a boy who never asked for any of
 *  this. Take him in, and he grows up in the killer's house with
 *  the killer's care — the family systems take him whole, adopted
 *  in full standing. Place him, and a harbor soul raises him with
 *  the Warden watching from a distance. Leave him, and the ferry
 *  house keeps him, and the Warden is a visitor in the story of
 *  the man he killed. Every road is a treatment; the treatment is
 *  what his grown self will judge. */
export function gemDecide(s: GameState, choice: "taken" | "placed" | "left", caregiverId?: string): R20Result {
  if (!s.r20.gemFound) return done(s, "There is nothing to decide. Some pages of the harbor's book are not yours to open before their dawn.");
  if (s.r20.gemChoice) return done(s, "The decision stands, the way decisions do in Vesskar. He is being raised; the raising is the rest of the story.");
  const lineageId = `gem-${s.r20.gemBornDay}`;
  const name = s.r20.gemName;
  let cur = s;
  if (choice === "taken") {
    const traits = ["quiet", "watchful"];
    cur = {
      ...cur,
      children: [
        ...cur.children,
        {
          id: lineageId, name, otherParent: "cassian", bornDay: cur.r20.gemBornDay,
          ageYears: Math.max(0, Math.floor((cur.day - cur.r20.gemBornDay) / CHILD_YEAR_DAYS)),
          traits, regard: 0, loyalty: 25, alive: true, movedOut: false, lazy: false,
          occupation: "", faction: "", partnerName: "", adopted: true, surname: "Wren",
          childrenCount: 0, turned: "",
        },
      ],
    };
    cur = withR20(cur, { gemChoice: "taken", gemCaregiver: "warden" });
    const rec = cur.r13.slain[lineageId];
    if (rec) cur = { ...cur, r13: { ...cur.r13, slain: { ...cur.r13.slain, [lineageId]: { ...rec, treatment: Math.min(100, rec.treatment + 10) } } } };
    cur = addJournal(cur, "Taken in",
      `He lives in my house now. The harbor will call it charity, or guilt, or a Warden's strange arithmetic, and all three are true enough to print. What it IS, in the book that matters: the son of the man I killed, eating at my table, growing on the same clock as my own blood, learning the harbor from the hand that ended his father — who does not yet know that is the hand. When he is old enough, he will decide what that makes him. The children of the slain always do. I have only bought him the years to decide it in.`);
    return done(cur, `${name} comes to your house — ward and heir in full standing at the bell, whatever the harbor whispers. He joins your family in every system that governs children: care, schooling, the reckoning at sixteen, and the road he will choose about his father's death when he is grown enough to choose it. The treatment begins at +10: whatever else the truth is, the killer took him in.`);
  }
  if (choice === "placed") {
    const id = (caregiverId ?? "") as NpcId;
    const giver = CAST.find((c) => c.id === id && !s.dead.includes(c.id));
    if (!giver) return done(s, "Choose a living soul of the harbor to raise him — the placing is a real household, not a sentiment.");
    cur = withR20(cur, { gemChoice: "placed", gemCaregiver: id });
    const rec = cur.r13.slain[lineageId];
    if (rec) cur = { ...cur, r13: { ...cur.r13, slain: { ...cur.r13.slain, [lineageId]: { ...rec, treatment: Math.min(100, rec.treatment + 6) } } } };
    cur = { ...cur, relationships: { ...cur.relationships, [id]: clamp((cur.relationships[id] ?? 0) + 5, -100, 100) } };
    return done(cur, `${name} goes to ${giver.name}'s household — a real roof, a real table, and a secret kept by exactly two people now. The treatment begins at +6: the killer did not keep him, but the killer did not leave him to the river either. He grows on the world's clock, in the tree, toward his own decisions.`);
  }
  cur = withR20(cur, { gemChoice: "left", gemCaregiver: "ferryhouse" });
  return done(cur, `${name} stays at the ferry house, with the people who have kept him hidden and alive for nine years. You are a name he does not know, attached to a grief he cannot yet read. The road stays open — visits are treatment, and treatment is what his grown self will weigh. Nothing in Vesskar stays decided except what the years decide.`);
}

/** Visit the boy. Small, regular, and — like everything the
 *  children of the slain weigh — cumulative. */
export function gemVisit(s: GameState): R20Result {
  if (!s.r20.gemFound) return done(s, "There is no one to visit. Not yet. Perhaps not ever — some harbors keep their secrets to the bottom.");
  if (gate(s, "gem_visit")) return done(s, "Once a dawn. A childhood is not argued in a day; it is accumulated, visit by visit, the way trust is.");
  const lineageId = `gem-${s.r20.gemBornDay}`;
  let cur = stamp(s, "gem_visit");
  cur = withR20(cur, { gemVisits: cur.r20.gemVisits + 1 });
  const rec = cur.r13.slain[lineageId];
  if (rec && !rec.settled)
    cur = { ...cur, r13: { ...cur.r13, slain: { ...cur.r13.slain, [lineageId]: { ...rec, treatment: Math.min(100, rec.treatment + 4) } } } };
  const child = cur.children.find((c) => c.id === lineageId);
  if (child)
    cur = { ...cur, children: cur.children.map((c) => (c.id === lineageId ? { ...c, regard: clamp(c.regard + 3, -100, 100) } : c)) };
  return done(cur, `An hour at the ferry house, or the house he grows in: a meal, a mended oar, a story about the harbor that leaves the worst chapter out — for now. ${s.r20.gemName} watches you the way his father watched everyone: entirely, and without showing it. The treatment rises (+4). What he makes of you is being decided in these hours, not in any confrontation.`);
}

// ---- Jailed for good: the reach that remains ----

const JAIL_PLOT_TEXT: Record<JailPlot["kind"], string> = {
  letter: "A letter went INTO the Salt Cells this week, sewn into a laundry seam, addressed in a hand your source swears was taught by the same school as a certain quiet man's.",
  call: "A call went OUT of the Salt Cells: three words to a harbor name, carried by a released man who owed a debt no book holds. The name has gone quiet and armed.",
  bribe: "Money moved toward a Registry clerk from an account that does not exist, on behalf of a prisoner who officially owns nothing.",
  whisper: "Something the harbor was never supposed to know is being whispered in the wrong rooms — sourced, impossibly, to a man who speaks to no one but his jailers.",
};

function seedJailPlot(cur: GameState, rand: () => number): GameState {
  const kinds: JailPlot["kind"][] = ["letter", "call", "bribe", "whisper"];
  const kind = kinds[Math.floor(rand() * kinds.length)]!;
  const targets = [...cur.allies, ...(cur.partnerId ? [cur.partnerId] : [])].filter((id) => !cur.dead.includes(id as NpcId));
  const castAlive = CAST.filter((c) => !cur.dead.includes(c.id) && c.id !== ("cassian" as NpcId));
  const target = kind === "letter" || kind === "call"
    ? (targets[Math.floor(rand() * targets.length)] ?? castAlive[Math.floor(rand() * castAlive.length)]?.id ?? "")
    : "";
  const id = (cur.r20.jailPlots.reduce((m, p) => Math.max(m, p.id), 0) || 0) + 1 + cur.day;
  const plot: JailPlot = { id, kind, text: JAIL_PLOT_TEXT[kind], target, dueDay: cur.day + 2 };
  return withR20(cur, {
    jailPlots: [...cur.r20.jailPlots, plot].slice(-4),
    jailNextPlot: cur.day + 3 + Math.floor(rand() * 3),
  });
}

function landJailPlot(cur: GameState, plot: JailPlot, note: (t: string) => void): GameState {
  let next = withR20(cur, {
    jailPlots: cur.r20.jailPlots.filter((p) => p.id !== plot.id),
    jailLanded: cur.r20.jailLanded + 1,
    jailNet: clamp(cur.r20.jailNet - 4, 0, 100),
  });
  const targetName = plot.target ? npcName(plot.target as NpcId) : "";
  if (plot.kind === "letter" && plot.target) {
    const id = plot.target as NpcId;
    next = { ...next, relationships: { ...next.relationships, [id]: clamp((next.relationships[id] ?? 0) - 12, -100, 100) } };
    next = addJournal(next, "A letter, delivered", `The letter reached ${targetName}. I do not know its contents; I know its author by the change in a face I have trusted. A man in a cell for life has written one page, and a friendship of mine is twelve degrees colder for it. His reach is diminished. It is not gone. It will not be gone while paper, coin, and patience exist in the same building.`);
    note(`A play from the Salt Cells has LANDED: a letter reached ${targetName}, and their regard for you cools (−12) at a dead man's enemy's dictation. He is in a cell for life. The cell has a desk.`);
  } else if (plot.kind === "call" && plot.target) {
    const id = plot.target as NpcId;
    next = { ...next, castSick: { ...next.castSick, [id]: Math.max(next.castSick[id] ?? 0, 3) } };
    next = addJournal(next, "A call, answered", `The call from the cells was answered in a lane at night: ${targetName} lives — the Infirmary's work — but carries three days of the harbor's most expensive lesson. No name was spoken by the men who did it. None needed to be. I know the handwriting of the order the way you know weather by the smell of the air before it turns.`);
    note(`A play from the Salt Cells has LANDED: the call was answered, and ${targetName} is in the Infirmary, wounded by men who spoke no names. A life sentence, it turns out, is a sentence he serves in a room with a door other people keep opening.`);
  } else if (plot.kind === "bribe") {
    next = applyEffects(next, { heat: 7, reputation: -2 }).state;
    note(`A play from the Salt Cells has LANDED: a clerk was bought, a file was amended, and your book at the Watch is seven degrees hotter (heat +7) for a deed you did not do, in a hand you cannot prove. He does not need to leave the cell. The cell is an office.`);
  } else {
    const secret = next.r17.secretsTold[0];
    next = applyEffects(next, { reputation: -5 }).state;
    next = addJournal(next, "A whisper, sourced to a cell",
      secret
        ? `He has spent one of mine — a thing I told a courteous man in another life, now circulating in rooms where it can do me the most harm, sourced to a prisoner who officially speaks to no one. I priced his truths once at the cost of my secrets. The bill, it seems, is installment-based.`
        : `A whisper about the Warden is moving through the wrong rooms, sourced impossibly to the Salt Cells. He needs nothing I ever told him; a man like that manufactures weather from other people's air.`);
    note(`A play from the Salt Cells has LANDED: a whisper with no possible source is spending your name in the wrong rooms (reputation −5). Life imprisonment has not interrupted his work. It has only changed its stationery.`);
  }
  return next;
}

export function jailIntercept(s: GameState, plotId: number, rand: () => number = Math.random): R20Result {
  const plot = s.r20.jailPlots.find((p) => p.id === plotId);
  if (!plot) return done(s, "That play is no longer on the board — landed, stopped, or never seeded. His plots run on their own clocks; watch the board daily.");
  if (wardenProwess(s) + rand() * 20 > 40 + s.r20.jailNet * 0.4 + rand() * 15) {
    let cur = withR20(s, {
      jailPlots: s.r20.jailPlots.filter((p) => p.id !== plotId),
      jailStopped: s.r20.jailStopped + 1,
      jailNet: clamp(s.r20.jailNet - 8, 0, 100),
    });
    if (cur.r20.jailNet <= 0 && !cur.r20.jailIsolated) {
      cur = withR20(cur, { jailIsolated: true });
      cur = addJournal(cur, "The cell, only a cell", "The last thread is cut. Whatever he is now, he is a man in a room: no letters that matter, no calls that carry, no clerk whose price he can still meet. I did not kill him. I did something he would find considerably worse: I made him ordinary, permanently, in the only place he cannot leave.");
      return done(cur, "INTERCEPTED — and it was the last thread. His network stands at nothing: the letters stop, the calls die in released men's pockets, the clerks forget his prices. The life sentence is finally the thing the bench said it was. A cell, only a cell, for the remainder of his unnatural life.");
    }
    return done(cur, `INTERCEPTED. The ${plot.kind} dies in transit — a seam ripped, a carrier turned, a clerk suddenly honest — and his reach frays with it (network ${Math.round(cur.r20.jailNet)}). He will seed another. So will you. That is what forever looks like, from a cell and from a Warden's post.`);
  }
  let cur = applyEffects(s, { health: -5 }).state;
  cur = landJailPlot(cur, plot, () => undefined);
  return done(cur, "The interception FAILED — your people were made, the play accelerated, and it landed early with your name in its margins (−5 Health in the going). He planned for being watched. Of course he planned for being watched; watching him was always one of the doors he kept oiled.");
}

export function jailDismantle(s: GameState): R20Result {
  if (s.r20.fate !== "jailed" || s.r20.jailIsolated) return done(s, "There is no network to dismantle — either he was never celled for life in this harbor, or the work is already finished and the cell is only a cell.");
  if (gate(s, "jail_dismantle")) return done(s, "One dismantling a dawn. Networks are unwound thread by thread, not torn — tearing is how threads become evidence against the tearer.");
  if (s.gold < 20) return done(s, "Dismantling costs 20 gold: carriers must be bought AWAY from him, which is the only language his logistics speak.");
  let cur = { ...stamp(s, "jail_dismantle"), gold: s.gold - 20 };
  cur = withR20(cur, { jailNet: clamp(cur.r20.jailNet - 12, 0, 100) });
  if (cur.r20.jailNet <= 0) {
    cur = withR20(cur, { jailIsolated: true, jailPlots: [] });
    cur = addJournal(cur, "The cell, only a cell", "The last thread is cut. Whatever he is now, he is a man in a room. I did not kill him. I did something he would find considerably worse: I made him ordinary, permanently, in the only place he cannot leave.");
    return done(cur, "The last thread is bought away, and the network stands at NOTHING. The letters stop. The calls die. The life sentence becomes what the bench pronounced: a man, a room, and time. It took a Warden's patience to out-wait a man whose whole weapon was patience — savor the arithmetic.");
  }
  return done(cur, `A thread is bought away — a carrier retired, a seam sewn shut, a clerk transferred to a parish with no prisoners worth bribing (network ${Math.round(cur.r20.jailNet)}). He feels each one. In a cell, a man has nothing to do but feel his reach shorten, dawn by dawn, in exact gold amounts.`);
}

export function jailFeedFalse(s: GameState): R20Result {
  if (s.r20.fate !== "jailed") return done(s, "There is no network to feed — he is not in a cell in this harbor's story.");
  if (gate(s, "jail_feed")) return done(s, "One false feeding a dawn. Even a starving network learns to taste poison if you serve it twice a day.");
  if (proofScore(s) < 4 && !cassianDiscovered(s))
    return done(s, "Feeding a network false information takes knowing what its master believes — proof 4 against him, or the earned name, before your lies can be tailored to his certainties.");
  let cur = stamp(s, "jail_feed");
  const plot = cur.r20.jailPlots[0];
  if (plot) {
    cur = withR20(cur, {
      jailPlots: cur.r20.jailPlots.filter((p) => p.id !== plot.id),
      jailStopped: cur.r20.jailStopped + 1,
      jailNet: clamp(cur.r20.jailNet - 6, 0, 100),
    });
    return done(cur, "Fed, and swallowed: a beautiful, false certainty enters his information diet, and his next play walks into a room that was never there (the plot fizzles; network frays −6). Fighting him with his own method has a taste. The harbor will not ask you to describe it.");
  }
  cur = withR20(cur, { jailNet: clamp(cur.r20.jailNet - 6, 0, 100) });
  return done(cur, `Fed, and swallowed: false certainty now circulates in his channels, and everything true he hears afterward arrives slightly devalued (network ${Math.round(cur.r20.jailNet)}). A manipulator's network runs on trust in its sources. You have become one of his sources. He would appreciate the symmetry, which is why you'll never tell him.`);
}

// ---- Set free / let go: the return ----

function fireReturn(cur: GameState, rand: () => number, note: (t: string) => void): GameState {
  const closed = cur.r16.cassianDone;
  const diminished = closed === "exposed" || closed === "reckoned";
  let next = withR20(cur, { returned: true });
  next = { ...next, r18: { ...next.r18, cassianStanding: diminished ? 60 : 85 } };
  if (closed === "driven out" || closed === "bargained")
    next = { ...next, r16: { ...next.r16, cassianDone: "" } };
  const discovered = cassianDiscovered(next);
  const play = Math.floor(rand() * 3);
  if (play === 0) {
    next = applyEffects(next, { heat: 16 }).state;
    next = addJournal(next, "The weather, returned",
      "A case has been built against me out of paper I have never seen, in a hand I almost recognize — almost, because recognizing it entirely is the one thing it was designed to prevent. Sixteen degrees of heat, from nowhere, with every page in order. He is back. Not as he was: better. He used the time I gave him the way he uses everything — as tuition. I chose the door that lets him live at large, and the harbor respects my choices by billing me for them, forever, in his handwriting.");
    note(discovered
      ? "HE IS BACK. A framed case, built from paper you have never seen, heats your book by sixteen overnight — the work of a man who spent his freedom the way he spends everything: preparing. He returned stronger, better, and entirely unsurprised to find you still here. So is his file: open again, if it ever truly closed."
      : "The weather has changed. A case built from paper you have never seen heats your book by sixteen overnight — patient, courteous, deniable work, by a hand the harbor still cannot name. Something you let live at large has come back stronger. It always was going to. That was the price written on the door you chose.");
  } else if (play === 1 && next.allies.length > 0) {
    const ally = next.allies[Math.floor(rand() * next.allies.length)]!;
    next = { ...next, relationships: { ...next.relationships, [ally]: clamp((next.relationships[ally] ?? 0) - 25, -100, 100) } };
    next = { ...next, loyalty: { ...next.loyalty, [ally]: clamp((next.loyalty[ally] ?? 50) - 15, 0, 100) } };
    next = addJournal(next, "A friend, repriced",
      `${npcName(ally)} has been re-priced. Nothing I can point to: a story in the wrong room, a debt remembered at the wrong hour, a courtesy from a quiet quarter that made my oldest loyalty suddenly expensive to keep. Twenty-five degrees of regard, gone like a tide going out — and tides, in this harbor, are scheduled by someone. He is back, and his first purchase was a piece of my own house.`);
    note(`HE IS BACK — and his first play was priced in your own house: ${npcName(ally)}'s regard cools by twenty-five overnight, loyalty with it, bought by courtesies you never saw delivered. He returned stronger, and he is spending his strength the way he always has: on the people around you first.`);
  } else {
    next = applyEffects(next, { factions: { ledger: 10 } }).state;
    next = { ...next, r16: { ...next.r16, chairGuardUp: Math.min(3, next.r16.chairGuardUp + 1) } };
    next = addJournal(next, "The chair, refinanced",
      "The Ledger's fortunes have reversed in a season: debts forgiven by invisible creditors, guards hired with money that has no book, doors in the Watch house oiled again. A patron has returned to the harbor's arithmetic — patient, funded, and improved by exile the way a blade is improved by the whetstone. I let him go once, for reasons that were mine. The harbor is now charging interest on them, to the chair.");
    note("HE IS BACK — as the chair's invisible patron: the Ledger's standing leaps (+10), its guards multiply, and every route against it costs more from today. Freedom, given to a man like that, is not mercy. It is an investment he collects on.");
  }
  next = pushNews(next, discovered ? "A NAME THE HARBOR HAD FILED AWAY" : "THE WEATHER, CHANGED",
    discovered
      ? "He is being spoken of again — carefully, the way the harbor speaks of weather it respects: a courtesy here, a repriced loyalty there, a case built from paper no one saw written. The quiet man has returned to Vesskar's arithmetic, and by every account of those who price such things, he returned STRONGER: better funded, better hidden, and educated by his season away in exactly the lessons this harbor teaches. The file, the harbor agrees, was never closed. It was only waiting."
      : "Something has returned to the harbor's arithmetic: courtesies landing like blows, loyalties repriced overnight, a case built from paper no one saw written. The wards have a word for it that is not a name. The word is weather. The weather, the ferrymen say, has come back stronger than it left.",
    "plain", "harbor");
  return next;
}

// ================= The dawn: round twenty settles =================

export function processDawn20(s: GameState, rand: () => number = Math.random): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  let cur = s;

  // B. The press works every dawn, in every season of the story.
  cur = pressPass(cur);
  cur = developStories(cur, note);
  cur = lettersPage(cur, rand);
  cur = { ...cur, r20: { ...cur.r20, classifieds: buildClassifieds(cur) } };

  // His ink, and the government's: rumors enter the harbor from
  // hands that are never named in them. Faint signals, no flags —
  // the same for every reader, in every harbor, solo or shared.
  if (!cassianGone(cur) && cur.day >= 6 && rand() < 0.1) {
    const targets = CAST.filter((c) => !cur.dead.includes(c.id) && c.id !== ("cassian" as NpcId));
    const t = targets[Math.floor(rand() * targets.length)];
    if (t) {
      cur = {
        ...cur,
        news: [...cur.news, {
          day: cur.day,
          headline: `IT IS SAID — ${t.name.toUpperCase()} HAS BEEN SEEN KEEPING STRANGE COMPANY`,
          body: "It is being said — by persons who were there, as the saying goes — that a certain harbor name has been seen in conversation with persons the Watch keeps a page for. No proof accompanies the saying. Proof, the tellers agree among themselves, is a rich man's seasoning. The saying is enough, and it was always going to be enough: that is what sayings are FOR.",
          slant: "against" as const, subject: t.id, outlet: "gazette" as const, byline: "Sef Aldana", tier: "rumor" as const,
        }].slice(-40),
      };
      cur = withR20(cur, { pressSeen: cur.news.length });
    }
  }
  if (cur.r17.approval <= 35 && rand() < 0.08) {
    cur = {
      ...cur,
      news: [...cur.news, {
        day: cur.day,
        headline: "IT IS SAID — THE WARDEN'S BOOK HAS PAGES THE WARDEN HASN'T READ",
        body: "The Gazette's night stringer reports — from persons in a position to know, whose positions are the story's whole evidence — that the Watch's book on the Warden is thicker than the Warden's own memory of it. The Council declines to comment, beautifully, at length, in writing.",
        slant: "against" as const, subject: "warden", outlet: "gazette" as const, byline: "Sef Aldana", tier: "rumor" as const,
      }].slice(-40),
    };
    cur = withR20(cur, { pressSeen: cur.news.length });
  }

  // A. The harbor learns by inches; the knowing are played anyway.
  cur = harborLearns(cur, rand, note);
  cur = theKnowingGetPlayed(cur, rand, note);

  // C. The aftermath belongs to free roam: the story is over, the
  // life is not, and the life reshapes around the chosen fate.
  if (cur.freeMode) {
    if (!cur.r20.fate) cur = initFate(cur, rand);
    // Killed in free roam after the fate read "free" (or "jailed"):
    // the aftermath still reshapes — the son is seeded from the
    // death day exactly as if the story had ended him, nine years
    // old on the day his father died.
    if (
      cur.r20.fate !== "killed" &&
      cur.dead.includes("cassian" as NpcId) &&
      !cur.r20.gemFound &&
      cur.r20.gemDay === 0
    ) {
      const deathDay =
        cur.deaths.find((d) => d.npcId === ("cassian" as NpcId))?.day ?? cur.day;
      cur = withR20(cur, {
        fate: "killed",
        fateDay: cur.day,
        gemBornDay: deathDay - 9 * CHILD_YEAR_DAYS,
        gemDay: cur.day + 4 + Math.floor(rand() * 8),
      });
    }
    const fate = cur.r20.fate;
    if (fate === "killed") {
      if (!cur.r20.gemFound && cur.r20.gemDay > 0 && cur.day >= cur.r20.gemDay && rand() < 0.5) {
        cur = discoverGem(cur, note);
      } else if (cur.r20.gemFound) {
        // His grown road, if he chose the knife and the years have
        // armed him, enters the harbor's revenge book like any
        // child's — the web makes no exception for his bloodline.
        const lineageId = `gem-${cur.r20.gemBornDay}`;
        const rec = cur.r13.slain[lineageId];
        if (rec && rec.path === "revenge" && rec.majority && !rec.settled && !cur.revengeDue.some((r) => r.avenger === rec.name)) {
          cur = {
            ...cur,
            revengeDue: [
              ...cur.revengeDue,
              { id: `revenge-${lineageId}`, avenger: rec.name, kind: "child" as const, npcId: "", dueDay: cur.day + 6, reason: "a father's account, come due in the son's own hand" },
            ],
          };
          note(`${rec.name} is grown, and has chosen the knife road in full knowledge of whose hand ended his father. It is in the harbor's book now, on its own clock — the way his father would have arranged it, and the way his father never could.`);
        }
      }
    } else if (fate === "jailed" && !cur.r20.jailIsolated && cur.r20.jailNet > 0) {
      if (cur.day >= cur.r20.jailNextPlot && cur.r20.jailPlots.length < 3)
        cur = seedJailPlot(cur, rand);
      for (const plot of [...cur.r20.jailPlots]) {
        if (cur.day > plot.dueDay) cur = landJailPlot(cur, plot, note);
      }
    } else if (fate === "free") {
      if (!cur.r20.returned && cur.r20.returnDay > 0 && cur.day >= cur.r20.returnDay)
        cur = fireReturn(cur, rand, note);
    }
  }

  return { state: cur, notes };
}

/** What the freeform judge hears of round twenty. The gem is not
 *  in this text before its dawn — it is not in ANY text before its
 *  dawn. The no-immunity law is stated plainly, so the judge never
 *  lets a knowledgeable soul read him like a book: signals stay
 *  faint for everyone, and only paper already earned counts. */
export function round20ContextLine(s: GameState): string {
  const parts: string[] = [];
  const trend = trendingTopic(s);
  if (trend) parts.push(`The papers (the independent Crier and the government Gazette, which cover the same deeds in different grammar) are full of ${trend.label}; how the harbor reads the ink is drifting its mood.`);
  if (s.r20.marketShock && s.day <= s.r20.marketShock.untilDay)
    parts.push(`Headlines are moving the cargo market: ${s.r20.marketShock.label} (until day ${s.r20.marketShock.untilDay}).`);
  if (s.r20.interview)
    parts.push("A Crier reporter is waiting on the Warden's own quote about a recent deed; what the Warden says — or refuses to — will be printed and priced.");
  if (cassianDiscovered(s)) {
    const figures = KNOWLEDGE_FIGURES.filter((f) => figureReachable(s, f.id));
    const knows = figures.filter((f) => knowledgeOf(s, f.id) === "knows").map((f) => f.name);
    const suspects = figures.filter((f) => knowledgeOf(s, f.id) === "suspects").map((f) => f.name);
    parts.push(
      `Who holds the quiet truth: ${knows.length ? knows.join(", ") + " know" : "no principal besides the government knows"}; ${suspects.length ? suspects.join(", ") + " suspect" : "none suspect"}. KNOWING IS NOT IMMUNITY: he has maneuvered the knowing for years and does still — never let any soul, however informed, read him reliably or see through a given play; his signals are equally faint for everyone, and outcomes turn only on paper actually earned and attention actually paid.`,
    );
    if (s.r20.puppetKnown)
      parts.push("The Warden holds the puppet truth: the chair's holder was moved, funded, and aimed by the quiet man — a puppet who may never have known. Treat every 'villain's' initiative in that light when the Warden invokes it.");
    if (s.freeMode && s.r20.fate === "jailed")
      parts.push(`From the Salt Cells, the sentenced man's network still moves at strength ${Math.round(s.r20.jailNet)}: letters in, calls out, clerks bought — a diminished, living threat the Warden can dismantle or feed false, plot by plot.`);
    if (s.freeMode && s.r20.fate === "free" && s.r20.returned)
      parts.push("He has returned from the freedom the Warden's ending granted him — stronger, better funded, better hidden — and his file stands open again. The harbor bills the Warden's mercy at his interest rates.");
    if (s.freeMode && s.r20.fate === "killed" && s.r20.gemFound)
      parts.push(`A boy grows in the harbor carrying a buried name — the quiet man's child, discovered only after the ending, raised by ${s.r20.gemCaregiver === "warden" ? "the Warden's own house" : s.r20.gemCaregiver === "ferryhouse" ? "the ferry house that hid him" : "a harbor household"} — and what he decides about his father's death, when he is grown, is his own: the children-of-the-slain law is his inheritance.`);
  }
  return parts.join(" ");
}
