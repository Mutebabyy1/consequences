// Round eleven — NO TWO BEGINNINGS.
//
// Every new playthrough starts differently: a seed is rolled at the
// moment a Warden is made, and that seed shapes the whole start — which
// opening sequence they live, where they first stand, the hour and the
// weather, the harbor's opening mood (its faction tensions, the rumor
// on the Crier, the weighting of the early event deck), the small
// circumstances two souls begin in, and which optional chapter-one
// encounter waits in the first week. Same seed + same class + same past
// = the same start, on purpose: a seed can be shared like a story.
// Different seed = a different shore. And a ledger never deals the same
// opening twice in a row: the last opening played there is excluded
// from the next roll.
//
// Existing runs are never re-seeded. A legacy continues in its own
// world, with its own beginning already behind it.

import {
applyEffects,
type Effects,
type FactionId,
type GameState,
type NpcId,
} from "./types";
import { pastById } from "./systems";

// ---------------- The seed ----------------

const SEED_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Roll a fresh harbor seed — six characters a player can read aloud,
 *  type into a friend's setup screen, and get the same shore. */
export function rollSeed(): string {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)]!;
  }
  return out;
}

/** Normalize a typed seed: the harbor is forgiving about case and
 *  punctuation, strict about length. Returns "" for an unusable seed. */
export function cleanSeed(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  return cleaned.length >= 3 ? cleaned : "";
}

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A deterministic stream from a seed — the same seed always deals the
 *  same start. (mulberry32 over an FNV hash of the seed text.) */
export function seededRng(seed: string): () => number {
  let a = hashSeed(seed) || 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickIdx(rng: () => number, weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]!;
    if (r < 0) return i;
  }
  return weights.length - 1;
}

// ---------------- The openings ----------------

export interface OpeningDef {
  id: string;
  /** The scene the run opens on. */
  sceneId: string;
  title: string;
  /** One line for the journal and the recap: how this story began. */
  beganLine: string;
  /** The district the Warden is standing in when the opening ends. */
  district: string;
  /** Pasts this opening leans toward (weight ×3 when the Warden has one). */
  pastAffinity: string[];
  /** Classes this opening leans toward (weight ×2). */
  classAffinity: string[];
  /** Round thirty-three: the established soul whose orbit this
   *  opening begins in — a person, a place, a debt, or a rumor
   *  connected to them. "" for the council-square beginning, which
   *  belongs to the whole harbor. The anchor's first thread (a job
   *  on the Harbor Board, a first letter) is seeded from this. */
  anchor?: string;
  /** Round thirty-three: starting resources and stance seeds this
   *  beginning carries, applied at run start like any other deed. */
  start?: Effects;
  /** Round thirty-three: the honest one-line description the forge
   *  shows when a player chooses this beginning deliberately. */
  forgeLine?: string;
}

export const OPENINGS: OpeningDef[] = [
  {
    id: "council_square",
    sceneId: "arrival",
    title: "The Seal Changes Hands",
    beganLine: "began in the council square, in the rain, with the whole harbor watching and an old ferryman's black coin going cold in a new pocket",
    district: "docks",
    pastAffinity: [],
    classAffinity: [],
  },
  {
    id: "night_ferry",
    sceneId: "op_night_ferry",
    title: "The Night Ferry",
    beganLine: "began on the night ferry, in fog thick enough to hide a manifest — and somebody had already hidden one",
    district: "docks",
    pastAffinity: ["ex_smuggler"],
    classAffinity: ["shadow"],
    anchor: "bram",
    forgeLine: "Begin on Bram Tiller's night ferry, in fog, with an unlit barge sliding past and a manifest somebody hid.",
  },
  {
    id: "watch_house",
    sceneId: "op_watch_house",
    title: "The Lantern Handover",
    beganLine: "began inside the Watch house, where the seal changed hands under the lanterns and a brawl in the yard made the first impression for everyone",
    district: "veil",
    pastAffinity: ["disgraced_watch"],
    classAffinity: ["enforcer"],
    anchor: "isolde",
    forgeLine: "Begin inside the Watch house under Commander Brandt's eye, with a brawl in the yard making your first impression.",
  },
  {
    id: "debtors_dawn",
    sceneId: "op_debtors_dawn",
    title: "The Creditor's Dawn",
    beganLine: "began at dawn with a Pale Ledger clerk already waiting at the door, a file under one arm, patient as weather",
    district: "ledger_row",
    pastAffinity: ["runaway_debtor"],
    classAffinity: ["voice"],
    anchor: "vex",
    forgeLine: "Begin at dawn with a Pale Ledger clerk already waiting at your door, a file under one arm, patient as weather.",
  },
  {
    id: "market_fire",
    sceneId: "op_market_fire",
    title: "First Day, Burning",
    beganLine: "began with a market stall already burning and the whole quarter deciding, in the smoke, what kind of Warden had just arrived",
    district: "market",
    pastAffinity: ["guild_clerk"],
    classAffinity: ["sawbones"],
    anchor: "kasper",
    forgeLine: "Begin with a market stall already burning and the whole quarter deciding, in the smoke, what kind of Warden arrived.",
  },
  {
    id: "bell_morning",
    sceneId: "op_bell_morning",
    title: "The Bell Rings Wrong",
    beganLine: "began under the great bell, which rang the wrong hour over the Temple steps while a pilgrim lay dying of something no fever explains",
    district: "temple",
    pastAffinity: [],
    classAffinity: ["sawbones", "voice"],
    anchor: "odessa",
    forgeLine: "Begin under the Great Bell, in Odessa Rill's hearing, with the Temple already watching what kind of Warden you are.",
  },
  // ---- Round thirty-three: nineteen more beginnings, each in the
  // orbit of one of the harbor's established souls — a person, a
  // place, a debt, or a rumor connected to them. Every one carries
  // its own district, its own starting resources and stance seeds,
  // and a first thread that leads somewhere real: a job on the
  // Harbor Board, a feud, a door into a system. ----
  {
    id: "cranes_verdict",
    sceneId: "op_cranes_verdict",
    title: "The Cranes' Verdict",
    beganLine: "began on the crane rows, where Tomas Reyes read the crews' verdict on the new Warden aloud before the seal was even warm",
    district: "docks",
    pastAffinity: [],
    classAffinity: ["enforcer", "pitfighter"],
    anchor: "tomas",
    start: { npcs: { tomas: 6 }, factions: { docks: 4 } },
    forgeLine: "Begin on the crane rows under Tomas Reyes' eye — the dock crews' respect, half-earned before you speak.",
  },
  {
    id: "sellas_invitation",
    sceneId: "op_sellas_invitation",
    title: "Breakfast with the Factor",
    beganLine: "began at Sella Vane's breakfast table, where the Guild's factor priced the new Warden over eggs and made the first offer before the tea cooled",
    district: "ledger_row",
    pastAffinity: ["guild_clerk"],
    classAffinity: ["factor", "voice"],
    anchor: "sella",
    start: { gold: 10, npcs: { sella: 5 }, factions: { guild: 4 } },
    forgeLine: "Begin at Sella Vane's table with Guild credit warm and a factor's first offer already on the table.",
  },
  {
    id: "kasper_first_light",
    sceneId: "op_kasper_first_light",
    title: "First Light at Kasper's",
    beganLine: "began in Kasper's lantern-lit lanes before the stalls opened, when the Night Market's keeper showed the new Warden the prices nobody else sees",
    district: "market",
    pastAffinity: [],
    classAffinity: ["shadow", "factor"],
    anchor: "kasper",
    start: { gold: 8, npcs: { kasper: 6 } },
    forgeLine: "Begin in the Market Quarter with Kasper's early prices and the market's keeper already inclined to like you.",
  },
  {
    id: "yaras_patrol",
    sceneId: "op_yaras_patrol",
    title: "The Dawn Patrol",
    beganLine: "began walking a dawn patrol with Lieutenant Yara Flint, who showed the new Warden the harbor the Watch actually polices, corner by corner",
    district: "docks",
    pastAffinity: ["disgraced_watch"],
    classAffinity: ["enforcer"],
    anchor: "yara",
    start: { npcs: { yara: 7, isolde: 3 }, factions: { watch: 4 } },
    forgeLine: "Begin on dawn patrol with Lieutenant Yara Flint — the Watch's ground-level truth, and a lieutenant's early respect.",
  },
  {
    id: "anselms_ward",
    sceneId: "op_anselms_ward",
    title: "The Infirmary's First Morning",
    beganLine: "began in Anselm's infirmary, holding a basin while the harbor's physician decided, over a stranger's fever, what the new Warden was made of",
    district: "temple",
    pastAffinity: [],
    classAffinity: ["sawbones", "bellringer"],
    anchor: "anselm",
    start: { npcs: { anselm: 7 }, factions: { temple: 4 }, karma: 3 },
    forgeLine: "Begin in the Temple infirmary at Anselm's side — the Temple's trust, and a physician's, offered early.",
  },
  {
    id: "nessas_house",
    sceneId: "op_nessas_house",
    title: "A Table at the Drowned Gull",
    beganLine: "began at a corner table of Nessa's Drowned Gull, neutral ground, where the new Warden's first three conversations were with people who officially do not talk to Wardens",
    district: "market",
    pastAffinity: [],
    classAffinity: ["voice", "shadow"],
    anchor: "nessa",
    start: { npcs: { nessa: 6 }, reputation: 3 },
    forgeLine: "Begin at Nessa's neutral table in the Drowned Gull, where every side of the harbor drinks and talks.",
  },
  {
    id: "jorens_debt",
    sceneId: "op_jorens_debt",
    title: "The Stevedore's IOU",
    beganLine: "began with Joren Pike's IOU in the new Warden's pocket — a dock debt three years old that somebody wanted forgotten, and somebody else wanted collected",
    district: "docks",
    pastAffinity: ["runaway_debtor"],
    classAffinity: ["enforcer", "pitfighter"],
    anchor: "joren",
    start: { gold: 12, npcs: { joren: 4 } },
    forgeLine: "Begin holding Joren Pike's old IOU — a dock debt that can be collected, forgiven, or sold, and each road leads somewhere.",
  },
  {
    id: "ines_remedy",
    sceneId: "op_ines_remedy",
    title: "Ines' Remedy",
    beganLine: "began in the lower wards, where Ines Marlowe pressed a remedy into the new Warden's hand for a sickness she would not name and a patient she would not identify",
    district: "temple",
    pastAffinity: [],
    classAffinity: ["sawbones"],
    anchor: "ines",
    start: { npcs: { ines: 7 }, karma: 2 },
    forgeLine: "Begin in the lower wards with Ines Marlowe's trust and a remedy meant for someone whose name is a secret.",
  },
  {
    id: "corins_errand",
    sceneId: "op_corins_errand",
    title: "The Lieutenant's Errand",
    beganLine: "began with an errand from Corin Ash, the Creditor's courteous lieutenant — a parcel, an address on the Row, and instructions not to ask what either of them meant",
    district: "ledger_row",
    pastAffinity: [],
    classAffinity: ["shadow"],
    anchor: "corin",
    start: { gold: 15, npcs: { corin: 4 }, factions: { ledger: 3 } },
    forgeLine: "Begin running Corin Ash's courteous errand for the Pale Ledger — paid well, explained not at all.",
  },
  {
    id: "laces_stair",
    sceneId: "op_laces_stair",
    title: "The Widow's Stair",
    beganLine: "began on the Veil Steps, where the Widow Lace offered the new Warden tea, three true rumors, and one warning, in that order and at no charge — which is the most expensive way she sells anything",
    district: "veil",
    pastAffinity: ["ex_smuggler"],
    classAffinity: ["shadow", "voice"],
    anchor: "lace",
    start: { npcs: { lace: 5 }, reputation: 2 },
    forgeLine: "Begin on the Veil Steps with the Widow Lace's tea, her rumors, and her warning — all free, none cheap.",
  },
  {
    id: "anas_list",
    sceneId: "op_anas_list",
    title: "Ana's List",
    beganLine: "began with Ana's list — the names of dock children the new Warden was asked, by a sixteen-year-old with a garret and a grievance, to keep alive this winter",
    district: "docks",
    pastAffinity: [],
    classAffinity: ["sawbones", "bellringer"],
    anchor: "ana",
    start: { npcs: { ana: 7, pip: 4 }, karma: 3 },
    forgeLine: "Begin with Ana's list of dock children to keep alive — the garret's trust, and the harbor's truest test.",
  },
  {
    id: "fens_manifest",
    sceneId: "op_fens_manifest",
    title: "Fen's First Manifest",
    beganLine: "began at Fenwick Aldo's Cargo Exchange, where the harbor's fence handed the new Warden a manifest with one line too many and a smile with one tooth too few",
    district: "market",
    pastAffinity: ["guild_clerk"],
    classAffinity: ["factor", "shadow"],
    anchor: "fen",
    start: { gold: 10, npcs: { fen: 6 }, wealth: 3 },
    forgeLine: "Begin at Fen's Cargo Exchange with a manifest that has one line too many — and a fence's early confidence.",
  },
  {
    id: "veritys_cells",
    sceneId: "op_veritys_cells",
    title: "The Advocate's Round",
    beganLine: "began walking Sister Verity's round of the Salt Cells, where the prisoners' advocate introduced the new Warden to the harbor's forgotten by name, one cell at a time",
    district: "temple",
    pastAffinity: ["disgraced_watch"],
    classAffinity: ["voice", "bellringer"],
    anchor: "verity",
    start: { npcs: { verity: 7, tammas: 3 }, factions: { temple: 3 } },
    forgeLine: "Begin on Sister Verity's round of the Salt Cells — the forgotten, introduced by name, and an advocate's trust.",
  },
  {
    id: "roans_board",
    sceneId: "op_roans_board",
    title: "The Bounty Board",
    beganLine: "began at Roan Ibarra's bounty board, reading the harbor's prices on its own people while the board's keeper watched to see which name the new Warden read twice",
    district: "market",
    pastAffinity: [],
    classAffinity: ["enforcer", "pitfighter"],
    anchor: "roan",
    start: { npcs: { roan: 6 }, power: 3 },
    forgeLine: "Begin at Roan's bounty board with the keeper watching which names you read twice — the hunt starts early.",
  },
  {
    id: "ivos_message",
    sceneId: "op_ivos_message",
    title: "The Runner's Message",
    beganLine: "began with a message carried by Ivo the Eel, Lace's runner — an address, an hour, and a sentence the new Warden was instructed to forget verbatim, which of course fixed it in memory forever",
    district: "veil",
    pastAffinity: ["ex_smuggler"],
    classAffinity: ["shadow"],
    anchor: "ivo",
    start: { npcs: { ivo: 5, lace: 2 }, gold: 6 },
    forgeLine: "Begin carrying Ivo the Eel's memorized message — a Veil Steps errand with an address, an hour, and no paper.",
  },
  {
    id: "harrows_audit",
    sceneId: "op_harrows_audit",
    title: "The Patriarch's Audit",
    beganLine: "began under audit — Bartholomew Harrow, the Guild's patriarch, summoned the new Warden on the first morning to establish, over the harbor's oldest ledger, exactly what the seal was worth",
    district: "ledger_row",
    pastAffinity: ["guild_clerk"],
    classAffinity: ["factor"],
    anchor: "harrow",
    start: { npcs: { harrow: 4 }, factions: { guild: 5 }, wealth: 4 },
    forgeLine: "Begin under Bartholomew Harrow's audit on Counting-House Row — the Guild's root, examining the new seal.",
  },
  {
    id: "tammas_cell",
    sceneId: "op_tammas_cell",
    title: "The Lifer's Counsel",
    beganLine: "began in the Salt Cells' deepest tier, where Tammas Grey — a lifer who has refused three pardons — asked to see the new Warden, and the guards let the Warden go alone",
    district: "temple",
    pastAffinity: [],
    classAffinity: ["enforcer", "voice"],
    anchor: "tammas",
    start: { npcs: { tammas: 6 }, power: 2 },
    forgeLine: "Begin in the Salt Cells with Tammas Grey's requested counsel — a lifer who refused three pardons wants to see you.",
  },
  {
    id: "the_courteous_stranger",
    sceneId: "op_courteous_stranger",
    title: "The Courteous Stranger",
    beganLine: "began with a sealed letter delivered by a courteous stranger who gave no name, asked for no receipt, and knew — precisely, politely — things about the new Warden that the new Warden had told no one in Vesskar",
    district: "docks",
    pastAffinity: [],
    classAffinity: [],
    anchor: "",
    start: { gold: 5, flags: ["a_courteous_letter"] },
    forgeLine: "Begin with a sealed letter from a courteous stranger who knows too much and signs nothing. Some doors are painted on the wall.",
  },
  {
    id: "mirelas_tide",
    sceneId: "op_mirelas_tide",
    title: "The Tide-Reader's Price",
    beganLine: "began at the tide bell in the Drowned Quarter, where Mirela Quist read the new Warden the way she reads water — for depth, for current, and for what was about to go under",
    district: "drowned",
    pastAffinity: [],
    classAffinity: ["tidewright", "wreckdiver"],
    anchor: "mirela",
    start: { npcs: { mirela: 7, bram: 3 }, gold: 6 },
    forgeLine: "Begin in the Drowned Quarter at Mirela Quist's tide bell — the drowned streets open, and their keeper is watching.",
  },
  {
    id: "catos_board",
    sceneId: "op_catos_board",
    title: "First Nail on the Board",
    beganLine: "began at the Harbor Board, where Cato Brand handed the new Warden the hammer and the honor of nailing up the first contract of the new seal's first day",
    district: "market",
    pastAffinity: [],
    classAffinity: ["factor", "pitfighter"],
    anchor: "cato",
    start: { npcs: { cato: 7 }, gold: 8 },
    forgeLine: "Begin at Cato Brand's Harbor Board, hammer in hand — the city's work, and its keeper's confidence, from day one.",
  },
];

export const openingById = (id: string | null | undefined): OpeningDef | undefined =>
  OPENINGS.find((o) => o.id === id);

/** Choose this run's opening: seeded, bent by who the Warden is, and
 *  never the opening this ledger played last (when there is a choice).
 *  Deterministic: the same seed, class, past, and exclusion always deal
 *  the same beginning — that is what makes a seed shareable. */
export function pickOpening(
  seed: string,
  classId: string | null,
  pastId: string | null,
  excludeId?: string | null,
): OpeningDef {
  const rng = seededRng(`${seed}|${classId ?? ""}|${pastId ?? ""}`);
  const weights = OPENINGS.map((o) => {
    let w = 2;
    if (pastId && o.pastAffinity.includes(pastId)) w += 4;
    if (classId && o.classAffinity.includes(classId)) w += 2;
    return w;
  });
  let idx = pickIdx(rng, weights);
  let chosen = OPENINGS[idx]!;
  if (excludeId && chosen.id === excludeId && OPENINGS.length > 1) {
    // No two beginnings in a row on one ledger: walk the seeded stream
    // forward until it deals a different shore.
    for (let tries = 0; tries < 24 && chosen.id === excludeId; tries++) {
      idx = pickIdx(rng, weights);
      chosen = OPENINGS[idx]!;
    }
    if (chosen.id === excludeId) {
      chosen = OPENINGS.find((o) => o.id !== excludeId) ?? chosen;
    }
  }
  return chosen;
}

// ---------------- The harbor's opening mood ----------------

export interface HarborMoodDef {
  id: string;
  name: string;
  /** Faction weather the harbor starts under. */
  factions: Partial<Record<FactionId, number>>;
  /** The rumor the Harbor Crier is already printing on day one. */
  rumorHeadline: string;
  rumorBody: string;
  /** The line the world-notes carry from the first hour. */
  note: string;
  /** Early event-deck weighting: these troubles are in the air. */
  eventBias: string[];
  /** Weather this mood leans toward (weighted into the first roll). */
  weatherLean: string;
}

export const HARBOR_MOODS: HarborMoodDef[] = [
  {
    id: "grain_panic",
    name: "A grain panic",
    factions: { docks: 6, guild: -6 },
    rumorHeadline: "GRAIN SHORT AGAIN, SAYS THE QUEUE",
    rumorBody: "The Crier's first sheet of the season counts the grain barges twice and finds them wanting once. Bread lines form before the stalls open, and every hungry eye in the dock rows is already looking for somebody to blame — or somebody to thank.",
    note: "A grain panic is on: the dock rows are hungry and loud, and the Guild's prices are the angriest sentence in the city.",
    eventBias: ["ev_crane_fall", "ev_counterfeit"],
    weatherLean: "rain",
  },
  {
    id: "watch_crackdown",
    name: "A Watch crackdown",
    factions: { watch: 7, docks: -4 },
    rumorHeadline: "LANTERNS DOUBLED ON THE VEIL STEPS",
    rumorBody: "The Watch has doubled its night patrols and started asking questions with the lamps lit. Smugglers are lying low, debtors are lying lower, and the harbor is holding its breath in the particular way that means somebody is about to be made an example of.",
    note: "The Watch is cracking down: lanterns doubled, questions sharper, and every unlit errand suddenly expensive.",
    eventBias: ["ev_shakedown", "ev_watch_ambush"],
    weatherLean: "clear",
  },
  {
    id: "temple_ascendant",
    name: "The Temple ascendant",
    factions: { temple: 7, ledger: -4 },
    rumorHeadline: "THE BELL TOLLS FOR THE DEBTORS' AMNESTY",
    rumorBody: "Father Anselm has proclaimed a season of mercy at the Bell Temple — small debts forgiven at the altar, the sick tended free. The Pale Ledger's clerks are smiling the smile of men watching their harvest walk into somebody else's barn.",
    note: "The Temple is ascendant: a season of mercy proclaimed, the bell generous, and the Ledger quietly furious about it.",
    eventBias: ["ev_quiet_pilgrim", "ev_bell_omen"],
    weatherLean: "clear",
  },
  {
    id: "ledger_hungry",
    name: "The Ledger hungry",
    factions: { ledger: 6, temple: -4 },
    rumorHeadline: "THE PALE BOOK OPENS A NEW PAGE",
    rumorBody: "Counting-House Row is hiring clerks, which in Vesskar means one thing: the Pale Ledger is buying debts again — old ones, small ones, the kind people forgot they owed. Somewhere in the city, a name just got more expensive.",
    note: "The Ledger is hungry: clerks hired, old debts bought up by the bundle, and the counting-house lamps burning past midnight.",
    eventBias: ["ev_collectors", "ev_ledger_audit"],
    weatherLean: "fog",
  },
  {
    id: "smugglers_weather",
    name: "Smuggler's weather",
    factions: { docks: 4, watch: -5 },
    rumorHeadline: "FOG SEASON COMES EARLY TO THE CROSSINGS",
    rumorBody: "The fog has come down early and thick, and every unlit boat in the harbor is suddenly worth its weight in somebody else's cargo. The Lantern Fleet is hiring. The Watch is guessing. The river, as usual, is keeping the only honest ledger.",
    note: "Smuggler's weather: fog on the crossings, unlit boats busy, and the Watch reading the river like a book with pages missing.",
    eventBias: ["ev_wreck", "ev_stranger"],
    weatherLean: "fog",
  },
  {
    id: "fever_rumor",
    name: "A fever rumor",
    factions: { temple: 4, guild: -4 },
    rumorHeadline: "FEVER ON A BARGE, SAYS THE FERRYMAN — OR NOT",
    rumorBody: "A barge came in with its crew coughing, or so the ferryman says, and the ferryman says many things. The Temple is boiling water and saying little. The Guild is pricing fever-bark and saying less. The harbor is listening to both silences.",
    note: "A fever rumor is moving faster than any fever could: the Temple boiling water, the Guild pricing bark, everyone listening.",
    eventBias: ["ev_plague", "ev_lost_child"],
    weatherLean: "rain",
  },
];

export const moodById = (id: string | null | undefined): HarborMoodDef | undefined =>
  HARBOR_MOODS.find((m) => m.id === id);

// ---------------- Small circumstances ----------------

/** One or two souls begin the run in a circumstance the seed dealt
 *  them — a sick sister, a new debt, a grudge already warm. Small
 *  numbers, honestly applied, and the journal says what the harbor
 *  knows. Pip is never dealt a worse start: the kid has enough. */
interface CircumstanceDef {
  npc: NpcId;
  rel?: number;
  dread?: number;
  respect?: number;
  line: string;
}

const CIRCUMSTANCES: CircumstanceDef[] = [
  { npc: "ana", rel: 4, line: "Ana's list of the dockside sick is longer than usual this week — the garrets are full and the fever-bark is not." },
  { npc: "kasper", rel: -4, line: "Kasper Venn lost a stall's worth of goods to a customs seizure last week and is pricing like a man with a grudge against arithmetic." },
  { npc: "yara", respect: 5, line: "Yara Flint is the Watch's rising name this season — two arrests in a week, both clean, both noticed." },
  { npc: "joren", dread: 5, line: "Joren Pike came off a barge with a knife-cut hand and a story he isn't telling; the dock rows are giving him room." },
  { npc: "nessa", rel: 4, line: "Nessa Crowe's information is running hot — she knew about the seal changing hands before the council did, which she will happily confirm." },
  { npc: "bram", rel: 4, line: "Bram Tiller is in a rare good temper: the river gave him back a lost cousin's boat, and he's crossing people gently for once." },
  { npc: "fen", rel: 3, line: "Fenwick Aldo is buying this week — quietly, at odd hours, the way a fence buys when he expects interesting goods to start moving." },
  { npc: "roan", respect: 4, line: "Roan Ibarra's bounty board went up fresh-painted this week, and the first names on it are already arguing." },
  { npc: "ines", rel: -3, line: "Ines Marlowe has taken to her rooms with a grief she won't name; the Temple sends soup and gets back empty bowls and silence." },
  { npc: "odessa", rel: 3, line: "Odessa Rill read the harbor's fortune in the gulls this morning and announced, to no one in particular, that a change is coming. The gulls agreed." },
];

// ---------------- Chapter one's moving parts ----------------

/** The seeded chapter-one detour: one optional encounter waits in the
 *  first week — or none does, and the week runs straight. The spine
 *  (arrival → Pip → Mara → grain → raid → bell) never moves; only the
 *  furniture does. */
export const CH1_DETOURS = ["ch1_first_petition", "ch1_toll_bridge", "ch1_quiet_funeral"] as const;

/** Where a detour scene's choices lead when they say "DETOUR_EXIT":
 *  early detours rejoin before the grain shortage, late ones before
 *  the bell in the storm. */
export function detourExit(slot: string): string {
  return slot === "late" ? "bell_storm" : "grain_shortage";
}

// ---------------- Putting a beginning together ----------------

const WEATHER_ROLL: { id: string; w: number }[] = [
  { id: "clear", w: 40 },
  { id: "rain", w: 25 },
  { id: "fog", w: 21 },
  { id: "storm", w: 14 },
];

const clampStat = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

/** Shape a freshly built Warden state into THIS run's beginning:
 *  the opening scene, the harbor's mood, the hour and weather, the
 *  circumstances, the detour waiting in the first week. Pure and
 *  deterministic in (state, seed, opening) — fuzz it freely. The
 *  caller applies class/past/difficulty first; this deals the shore. */
export function applyRunStart(
  staged: GameState,
  seed: string,
  opening: OpeningDef,
): GameState {
  const rng = seededRng(`${seed}|harbor`);
  const mood = HARBOR_MOODS[pickIdx(rng, HARBOR_MOODS.map(() => 1))]!;
  const weatherWeights = WEATHER_ROLL.map((w) =>
    w.id === mood.weatherLean ? w.w * 2 : w.w,
  );
  const weather = WEATHER_ROLL[pickIdx(rng, weatherWeights)]!.id;
  const phase = [0, 1, 1, 2][pickIdx(rng, [1, 2, 2, 1])] ?? 1;

  // The detour: most weeks hold one; some run straight.
  let detourId = "";
  let detourSlot = "";
  if (rng() < 0.75) {
    detourId = CH1_DETOURS[pickIdx(rng, CH1_DETOURS.map(() => 1))]!;
    detourSlot = rng() < 0.5 ? "early" : "late";
  }

  // One or two souls begin in a circumstance.
  const circPool = [...CIRCUMSTANCES];
  const circCount = rng() < 0.5 ? 1 : 2;
  const circumstances: CircumstanceDef[] = [];
  for (let i = 0; i < circCount && circPool.length > 0; i++) {
    const at = Math.floor(rng() * circPool.length);
    circumstances.push(circPool.splice(at, 1)[0]!);
  }

  let s: GameState = {
    ...staged,
    seed,
    openingId: opening.id,
    harborMood: mood.id,
    sceneId: opening.sceneId,
    district: opening.district,
    visited: [...new Set([opening.district, ...staged.visited])],
    phase,
    weather,
    detourId,
    detourSlot,
    eventBias: [...mood.eventBias],
  };
  const { state: withMood } = applyEffects(s, {
    factions: mood.factions,
    worldNote: mood.note,
  });
  s = withMood;
  // Round thirty-three: the opening's own starting resources and
  // stance seeds — the debt in the pocket, the factor's credit, the
  // advocate's trust — land with the beginning, like any other deed.
  if (opening.start) {
    s = applyEffects(s, opening.start).state;
  }
  for (const c of circumstances) {
    const rel = { ...s.relationships };
    if (c.rel) rel[c.npc] = clampStat((rel[c.npc] ?? 0) + c.rel, -100, 100);
    const dread = { ...s.dread };
    if (c.dread) dread[c.npc] = clampStat((dread[c.npc] ?? 0) + c.dread, 0, 100);
    const respect = { ...s.respect };
    if (c.respect) respect[c.npc] = clampStat((respect[c.npc] ?? 0) + c.respect, 0, 100);
    s = { ...s, relationships: rel, dread, respect };
  }

  // The Crier is already printing when the Warden arrives.
  s = {
    ...s,
    news: [
      ...s.news,
      { day: 1, headline: mood.rumorHeadline, body: mood.rumorBody, slant: "plain" as const, subject: "harbor" },
    ].slice(-40),
  };

  // The Warden's own book opens with the beginning, in their hand.
  const past = pastById(s.past);
  const journalText =
    `My story ${opening.beganLine}. The harbor's mood at my coming: ${mood.name.toLowerCase()} — ${mood.note} ` +
    (circumstances.length
      ? circumstances.map((c) => c.line).join(" ") + " "
      : "") +
    `The harbor keeps its seeds the way it keeps its debts, and this beginning has one: ${seed}. Another Warden dealt the same seed would stand where I stand now. God help them.`;
  s = {
    ...s,
    journal: [
      ...s.journal,
      {
        day: 1,
        title: `The beginning — ${opening.title}`,
        text: past
          ? `${journalText} And under it all, the old life: I came to this seal as ${past.name.toLowerCase()}, and the harbor has not forgotten it even if I try.`
          : journalText,
      },
    ].slice(-40),
  };
  return s;
}

/** The line the consequence engine hears about how this run began —
 *  the beginning is part of the Warden's context, like their past. */
export function openingContextLine(s: GameState): string {
  const opening = openingById(s.openingId);
  if (!opening) return "";
  const mood = moodById(s.harborMood);
  return (
    `This Warden's story ${opening.beganLine}.` +
    (mood ? ` The harbor's mood as their story opened: ${mood.name.toLowerCase()} — ${mood.note}` : "")
  );
}

/** The beginning, named for the recap and the Codex: how this story
 *  started, so "previously on" can say it honestly. */
export function beginningLine(s: GameState): string {
  const opening = openingById(s.openingId);
  if (!opening) return "";
  const mood = moodById(s.harborMood);
  return (
    `It ${opening.beganLine}` +
    (mood ? `, under ${mood.name.toLowerCase()}` : "") +
    (s.seed ? ` — harbor seed ${s.seed}, a beginning another Warden could be dealt on purpose` : "") +
    `.`
  );
}

// ---------------- Created worlds (Creator Mode free play) ----------------

/** Opening beats for created worlds: the world's own opening still
 *  leads — these are the weather it opens in. Chosen by seed, never
 *  the same beat twice in a row on this device. */
export const FREE_BEATS: { id: string; text: (worldTitle: string) => string }[] = [
  {
    id: "dawn",
    text: (t) =>
      `Dawn comes up over ${t} the way it comes up over everywhere: without asking anyone. Whatever was true of this place last night is still true this morning — and for the first time, you are standing in it.`,
  },
  {
    id: "already_moving",
    text: (t) =>
      `Nobody in ${t} was waiting for you. The story here was already moving — voices mid-argument, business mid-motion — and it does not pause for an entrance. You step into it the way you step into a river: already wet.`,
  },
  {
    id: "watched",
    text: (t) =>
      `The first thing you learn about ${t} is that you are being watched. Not threatened — assessed. Somewhere nearby, somebody has already decided to find out what you are, and their curiosity is now part of your weather.`,
  },
  {
    id: "small_hours",
    text: (t) =>
      `It is the small hours in ${t} — the thin part of the night when honest people are asleep and the rest are honest about other things. Whatever begins now begins off the record.`,
  },
  {
    id: "aftermath",
    text: (t) =>
      `You arrive in ${t} in an aftermath. Something happened here recently — the kind of something people are still deciding how to talk about — and the shape of it is in every face that turns toward you.`,
  },
];

const FREE_OPENERS: string[][] = [
  ["Look around and take the measure of this place", "Introduce yourself to whoever's watching", "Ask what this place needs most"],
  ["Find out what just happened here", "Ask who gives the orders in this place", "Keep quiet and listen until the place explains itself"],
  ["Greet the nearest soul like an old friend", "Look for work — somebody always needs something done", "Look for trouble before it looks for you"],
];

/** Deal a created world's opening beat from a seed. Deterministic in
 *  the seed; the caller excludes the last beat dealt on this device. */
export function freePlayStart(
  seed: string,
  worldTitle: string,
  excludeBeatId?: string | null,
): { beatId: string; beatText: string; suggestions: string[] } {
  const rng = seededRng(`${seed}|freeplay`);
  let beat = FREE_BEATS[pickIdx(rng, FREE_BEATS.map(() => 1))]!;
  if (excludeBeatId && beat.id === excludeBeatId && FREE_BEATS.length > 1) {
    for (let tries = 0; tries < 24 && beat.id === excludeBeatId; tries++) {
      beat = FREE_BEATS[pickIdx(rng, FREE_BEATS.map(() => 1))]!;
    }
    if (beat.id === excludeBeatId) {
      beat = FREE_BEATS.find((b) => b.id !== excludeBeatId) ?? beat;
    }
  }
  const suggestions = FREE_OPENERS[pickIdx(rng, FREE_OPENERS.map(() => 1))]!;
  return { beatId: beat.id, beatText: beat.text(worldTitle), suggestions: [...suggestions] };
}
