// Core types for Consequence RPG: a choice-driven story game set in the
// port city of Vesskar, where no choice is ever blocked — the world simply
// remembers, and answers.

export type NpcId =
  | "mara"
  | "isolde"
  | "tomas"
  | "sella"
  | "pip"
  | "bram"
  | "odessa"
  | "kasper"
  | "yara"
  | "anselm"
  | "nessa"
  | "joren"
  | "ines"
  | "vex"
  | "corin"
  | "lace"
  | "ana"
  | "fen"
  | "verity"
  | "roan"
  | "ivo"
  | "harrow"
  | "tammas"
  | "rook"
  | "cassian"
  | "mirela"
  | "cato"
  | "nadia"
  | "sef"
  | "runa";
export type FactionId = "guild" | "watch" | "docks" | "ledger" | "temple";
export type Tone = "kind" | "bold" | "ruthless" | "shrewd";

/** Time of day, as an index into PHASE_NAMES. Decisions advance the clock
 *  one phase at a time; four phases make a day. */
export const PHASE_NAMES = ["Dawn", "Day", "Dusk", "Night"] as const;

export interface InjuryState {
  id: string; // key into INJURIES
  daysLeft: number; // heals when this reaches 0 (rest and treatment speed it)
}

export interface BuffState {
  id: string; // key into BUFFS
  left: number; // decisions remaining
}

export interface DeathRecord {
  npcId: NpcId;
  day: number;
  cause: string;
  /** Round seven: whose hand did it — "warden", an npc id, or a
   *  description ("an unknown hand"). The kill web runs on attribution;
   *  absent on deaths recorded before the web existed. */
  by?: string;
}

/** One entry in the Warden's private journal — written automatically
 *  when the run crosses a line it can't uncross: a death, a betrayal,
 *  a chapter's turn, a task kept. */
export interface JournalEntry {
  day: number;
  title: string;
  text: string;
}

/** The run's own bookkeeping: coin that moved, people the Warden's
 *  choices lifted or cut, tasks kept and lost, betrayals survived. */
export interface RunStats {
  goldEarned: number;
  goldSpent: number;
  /** Version 38 lifetime-book anchor: goldBaseline is the purse
   *  level the counted earned/spent already explains. At every
   *  persist, any purse movement the counted paths missed (shop,
   *  work, business, cargo…) is reconciled into earned/spent, so
   *  the lifetime book is whole. Own-money moves (bank deposit /
   *  withdraw, loan principal) shift the baseline instead. */
  goldBaseline?: number;
  /** Gross direct purse flows recorded since the last reconcile.
   *  A buy and a sell inside one persist transition therefore both
   *  land in the lifetime book instead of cancelling to their net. */
  goldFlowEarned?: number;
  goldFlowSpent?: number;
  helped: number; // people whose regard for you rose sharply by your hand
  harmed: number; // people whose regard for you fell sharply by your hand
  betrayals: number;
}

/** A finished ending, kept with the Warden who earned it and the day
 *  (real-world) it was found — for the gallery. The secret ending is
 *  never recorded here; only SaveData.secretFound knows, silently. */
export interface EndingRecord {
  id: string;
  foundAt: string; // ISO date
  wardenName: string;
  classId: string | null;
  day: number;
  /** Round five: a forged build's name, when the ending was earned
   *  by one. Absent on older records and preset-class runs. */
  buildName?: string;
}

/** A Warden who fell for good (Hardcore permadeath). Kept on the ledger
 *  itself, so the memorial roll outlives the run that ended. */
export interface PlayerDeathRecord {
  name: string;
  classId: string | null;
  pastId: string | null;
  day: number;
  decisions: number;
  cause: string;
  /** Round five: a forged build's name / a written past's opening, so
   *  the memorial roll can speak them. Absent on older records. */
  buildName?: string;
  pastText?: string;
}

export type Difficulty = "story" | "normal" | "hardcore";

/** A build the player forged themselves instead of taking a preset
 *  class: points placed by hand (see the forge's budget and caps in
 *  round5.ts), up to two starting skills bought from the same budget,
 *  and exactly two schools (class branches) their skill tree grows
 *  from. Stored on the run; `playerClass` is "custom" when present. */
export interface CustomBuildDef {
  name: string;
  points: {
    power: number;
    wealth: number;
    reputation: number;
    karma: number;
    gold: number; // each point is 5 gold
  };
  skills: string[]; // starting skill ids, bought from the forge budget
  schools: string[]; // "classId:branch" keys — this build's whole tree
}

/** One entry on the Warden's criminal record — a trial's verdict, kept
 *  forever. The record follows the Warden: judges read it, the harbor
 *  whispers it, and the ending card does not omit it. */
export interface RecordEntry {
  day: number;
  text: string;
}

export interface BaseState {
  level: number; // 0 borrowed room .. 3 the Warden's House
  stash: Record<string, number>; // itemId -> qty, stored at home
}

export interface Effects {
  reputation?: number;
  karma?: number;
  power?: number;
  wealth?: number;
  health?: number;
  gold?: number;
  npcs?: Partial<Record<NpcId, number>>;
  factions?: Partial<Record<FactionId, number>>;
  flags?: string[];
  items?: Record<string, number>;
  worldNote?: string;
  /** Inflict a named injury (see INJURIES) that lingers until treated. */
  injury?: string;
  /** Remove the player's oldest injury (treatment, a surgeon's hands). */
  cureInjury?: boolean;
  /** This character dies — permanently, for this run. */
  kill?: NpcId;
  killCause?: string;
  /** Round seven: who dealt the death ("warden" or an npc id), kept on
   *  the death record so succession and the chronicle can name them. */
  killBy?: string;
  /** Direct shifts to an ally's Loyalty meter (separate from Relationship). */
  loyalty?: Partial<Record<NpcId, number>>;
  fatigue?: number;
  /** Grant a timed buff (see BUFFS). */
  buff?: string;
  /** Shift the Wanted level: witnessed crimes and ruthless public acts
   *  raise it; time, distance, and bribes lower it. */
  heat?: number;
}

export interface Choice {
  id: string;
  label: string;
  detail?: string;
  tone: Tone;
  outcome: string;
  effects: Effects;
  next: string; // scene id, or "ENDING"
  visibleWhen?: (s: GameState) => boolean;
}

export interface Scene {
  id: string;
  chapter: number;
  title: string;
  /** Static paragraphs, or a function for scenes whose text changes with
   *  what the player did earlier (delayed consequences surfacing). */
  body: string[] | ((s: GameState) => string[]);
  choices: Choice[];
  /** Where a freeform (typed) action sends the story afterwards. */
  defaultNext: string;
}

export interface ChronicleEntry {
  chapter: number;
  sceneTitle: string;
  action: string;
  outcome: string;
  freeform: boolean;
}

export interface AllyMissionState {
  npcId: NpcId;
  missionId: string;
  dueDecision: number;
}

/** Round seven — a child of the Warden's line. Born to the Warden and a
 *  partner (a cast member's id, or "gen:<id>" for a harbor love), named
 *  by the player, aged by the world clock, and raised — or neglected —
 *  into somebody. Traits are inherited from both parents plus whatever
 *  the harbor adds. As an adult they choose their own life, and their
 *  own opinion of the Warden who made them. */
export interface ChildState {
  id: string;
  name: string; // "" until the player names them at birth
  otherParent: string; // NpcId or "gen:<id>"
  bornDay: number;
  ageYears: number; // advances on the world clock (see round7.ts)
  traits: string[]; // inherited + emergent
  regard: number; // -100..100 — how they feel about the Warden
  loyalty: number; // 0..100 — the protective instinct, when it exists
  alive: boolean;
  movedOut: boolean;
  lazy: boolean; // content to live at home forever, if you'll have them
  occupation: string; // "" until adulthood chooses one
  faction: string; // faction id their life has tied them to, "" = none
  partnerName: string; // who they married, "" = unmarried
  adopted?: boolean; // came to the line by adoption — an heir in full, in law, at the bell, and in this book
  surname: string; // the name they carry (family name, or changed at marriage)
  childrenCount: number; // children of their own — the next generation
  turned: "" | "protector" | "grudge" | "settled"; // the adult they became
}

/** Round seven — a business the Warden founded: premises in a district,
 *  a trade, staff, a pricing hand, and a reputation of its own. Earns
 *  (or bleeds) on the dawn clock, draws faction weather, and passes to
 *  an heir like everything else the Warden owns. */
export interface BusinessState {
  id: string;
  name: string;
  trade: string; // key into round7 TRADES
  district: string;
  level: number; // 1..3 — premises grow
  staff: string[]; // npc ids or "gen:<name>" hands
  price: "low" | "fair" | "high";
  quality: "rough" | "honest" | "fine";
  reputation: number; // 0..100 — the shop's own name in the streets
  foundedDay: number;
  leanDays: number; // consecutive dawns it lost money (bankruptcy watch)
}

/** Round seven — one reign of the main villain's chair. The chair
 *  outlives every holder: when the villain dies, the killer (if they
 *  are truly skilled) or the Ledger's strongest hand takes it, and the
 *  role reshapes itself around whoever sits in it. */
export interface VillainReign {
  holder: string; // NpcId, or "warden"
  name: string;
  title: string;
  fromDay: number;
  toDay: number; // 0 = the reigning villain, now
  how: string; // how they came to the chair
}

/** Round seven — one line of the family tree: who came from who, for
 *  the Warden's line and for the harbor's own families alike. */
export interface LineageEntry {
  id: string;
  name: string;
  parents: string; // "A & B" — names, kept as written
  generation: number;
  bornDay: number;
  diedDay: number; // 0 = living
  note: string;
}

/** Round eight — who the Warden is, in the flesh: chosen freely at
 *  creation, spoken back by the harbor, and carried into every room.
 *  All fields are the player's own words or picks; "" = unchosen. */
export interface WardenIdentity {
  skin: string; // skin tone, from the creation list or their own words
  heritage: string; // the shore/blood they claim
  gender: string; // as they name it
  orientation: string; // who their heart answers to, or "private"
  languages: string[]; // tongues the Warden speaks beyond the common one
}

/** Round eight — one item in the Harbor Crier's feed. News reports only
 *  what actually happened in this run; the slant is the paper's, and
 *  the paper has opinions. */
export interface NewsItem {
  day: number;
  headline: string;
  body: string;
  slant: "for" | "against" | "plain"; // the Crier's lean, toward the subject
  subject: string; // "warden", an npc id, "ledger", "harbor"…
  // --- Round twenty: the press, upgraded. All optional — items
  // printed before the press pass (and every pre-round-twenty save)
  // simply carry none of this, and the pass fills it in at dawn. ---
  outlet?: "crier" | "gazette"; // which paper printed it
  byline?: string; // the reporter who wrote it (see round20 REPORTERS)
  tier?: "verified" | "report" | "rumor"; // how sure the ink is
  arcId?: string; // the developing story this item belongs to
  correctionOf?: string; // headline this item corrects, when it is one
  special?: boolean; // a special-edition banner item
}

/** Round eight — the Warden's account at the Counting-House Bank.
 *  Banked gold cannot be lifted by muggers or raiders; carried gold
 *  can. A loan is a promise with a date on it, and the bank keeps
 *  records judges can reach. */
export interface BankState {
  savings: number;
  loan: number; // outstanding principal + accrued interest
  loanPrincipal?: number; // principal still owed; loan - this is interest
  loanDueDay: number; // 0 = no loan
  defaulted: boolean; // a default on the record, reachable by courts
}

/** Round eight — a dead man's scheme: arranged in advance by an NPC,
 *  a character, or the Warden, to fire if its owner is killed. The
 *  harbor's smart money insures itself. */
export interface Contingency {
  id: string;
  owner: string; // NpcId, or "warden"
  executor: string; // who carries it out: NpcId, "an unnamed hand", or ""
  kind: "killer" | "evidence" | "bounty";
  suspect: string; // who it is aimed at: NpcId, "warden", "whoever", ""
  setDay: number;
  fired: boolean;
}

/** Round eight — a contract on a life, placed by someone with the
 *  reputation and the coin. Resolved in the dark, over days. */
export interface HitContract {
  id: string;
  target: string; // NpcId, or "warden"
  by: string; // who placed it: "warden", an NpcId, or "unknown"
  price: number;
  placedDay: number;
}

/** Round eight — a revenge being saved for later: the wronged do not
 *  forget, they schedule. Children of the slain are on this list too. */
export interface RevengePlot {
  id: string;
  avenger: string; // display name of the one who will come
  kind: "child" | "kin" | "wronged";
  npcId: string; // cast id when the avenger is of the cast, else ""
  dueDay: number;
  reason: string;
}

/** Round eight — kin the Warden did not know they had, found in the
 *  harbor's branching families. Kin age, die, feud, and — sometimes —
 *  leave money to the line. */
export interface KinRecord {
  id: string;
  name: string;
  relation: string; // "your mother's cousin's daughter", as discovered
  note: string;
  foundDay: number;
  ageYears: number;
  wealthy: boolean;
  alive: boolean;
  inherited: boolean; // their estate has already come to the Warden
}

/** Round eight — what the Warden has pieced together about the man
 *  behind the villain. Clues are facts with real history behind them;
 *  suspicion is earned, never given. */
export interface ShadowState {
  clues: string[]; // clue ids from round8 SHADOW_CLUES
  confronted: boolean; // the Warden has named it to his face, win or lose
}

/** Round eight — a heist in progress: cased, crewed, and struck across
 *  days, the way real ones are. */
export interface HeistState {
  target: string; // heist target id from round8 HEISTS
  stage: number; // 0 cased, 1 crewed, 2 ready to strike
  crew: string[]; // npc ids cut in on it
}

export interface GameState {
  sceneId: string;
  reputation: number; // 0..100 — what the city thinks of you
  karma: number; // -100..100 — ruthless .. kind
  power: number; // 0..100
  wealth: number; // 0..100 — the Warden's coffers, as standing
  health: number; // 0..100 — your body keeps score too
  gold: number; // spendable coin, separate from the wealth stat
  relationships: Record<NpcId, number>; // -100..100
  factions: Record<FactionId, number>; // 0..100 standing
  flags: string[];
  chronicle: ChronicleEntry[];
  worldNotes: string[];
  decisions: number;
  // --- Expansion systems ---
  playerClass: string | null; // ClassId from systems.ts
  skillPoints: number;
  skills: string[]; // unlocked skill ids
  allies: NpcId[]; // max 2
  allyMissions: AllyMissionState[];
  inventory: Record<string, number>; // itemId -> qty
  quests: Record<string, "active" | "done" | "failed">;
  pendingEvent: string | null; // random event id currently interrupting
  recentEvents: string[]; // last few random event ids (cooldown)
  notices: string[]; // ally mission reports etc., dismissed in the UI
  // --- Round-two systems: body, clock, factions, death, loyalty ---
  day: number; // day of the run, from 1
  phase: number; // 0 Dawn, 1 Day, 2 Dusk, 3 Night — advances per decision
  fatigue: number; // 0..100 — exhaustion worsens outcomes until you rest
  injuries: InjuryState[]; // lingering wounds with real penalties
  buffs: BuffState[]; // food & tonic effects, ticked down per decision
  loyalty: Partial<Record<NpcId, number>>; // per-ally Loyalty 0..100
  dead: NpcId[]; // gone for good, this run
  deaths: DeathRecord[]; // the memorial roll
  questDue: Record<string, number>; // questId -> day its deadline falls
  // --- Round-three systems: identity, difficulty, wanted, districts, home ---
  wardenName: string; // the name the player gave their Warden ("" = unnamed)
  past: string | null; // PastId from systems.ts — who they were before the seal
  difficulty: Difficulty;
  heat: number; // 0..100 — the Watch's wanted level on the Warden
  district: string; // DistrictId from systems.ts — where the Warden stands
  base: BaseState; // the Warden's own place: level + stashed goods
  // --- Round-four systems: weather, journal, stats, rival, polish ---
  weather: string; // WeatherId from systems.ts — rolled at each dawn
  journal: JournalEntry[]; // the Warden's own diary, auto-written
  stats: RunStats; // the run's bookkeeping (see RunStats)
  rivalPower: number; // Sable Rook's climb, tracked against yours
  trackedQuest: string | null; // legacy single pin — kept in sync with trackedQuests[0]
  trackedQuests: string[]; // round 21: up to 5 quests tracked at once on the ledger card
  talks: Record<string, number>; // npcId -> ally-conversation stage reached
  lastTalkDay: Record<string, number>; // npcId -> day of last quiet talk
  visited: string[]; // district ids the Warden has stood in this run
  // --- Round-five systems: the forge, the written past, the law, the crew ---
  customBuild: CustomBuildDef | null; // set when playerClass === "custom"
  pastText: string; // the player's own written past (past === "custom")
  record: RecordEntry[]; // the criminal record — every verdict, kept
  sentence: number; // days left to serve in the Salt Cells (0 = free)
  arrestPending: boolean; // caught — the trial comes before anything else
  schemes: number; // escape preparations made inside the Salt Cells
  // --- Round six: bail ---
  bail: number; // the bail set for the current sentence (0 = none set)
  bailDenied: boolean; // the judge refused bail outright
  onBail: boolean; // out of the cells on somebody's money
  bailBy: string; // who posted it: "", "self", an npc id, "fen", "temple"
  bailDebt: number; // what the Warden owes whoever fronted it (0 = own money)
  crewName: string; // the name the Warden's crew sails under ("" = unnamed)
  // --- Round-six systems: trade, strangers, work, chance, small details ---
  cargo: Record<string, number>; // trade-good id -> crates held (see round6.ts)
  detailsFound: string[]; // hidden-detail ids the Warden has noticed
  merchantSeen: Record<string, number>; // merchant id -> day they last appeared to this Warden
  workDone: Record<string, number>; // work-job id -> day last worked
  gamblesDone: Record<string, number>; // gamble id -> day last played
  tradesMade: number; // lifetime completed cargo/faction trades
  // --- Round-six, second wave: clan, ranks, war ---
  clan: NpcId[]; // recruited crew beyond the 2 active allies (see round6.ts)
  rankScore: number; // deeds banked toward the next crew rank
  warDay: number; // day the last crew war was declared (0 = never)
  warsWon: number;
  warsLost: number;
  control: string[]; // district ids the crew currently holds
  // --- Round-seven systems: family, dynasty, business, succession ---
  partnerId: string; // "" = no partner; an NpcId, or "gen:<id>" for a harbor love
  partnerName: string; // the partner's name as the harbor says it
  partnerDay: number; // day the partnership began (0 = never)
  married: boolean;
  expecting: { dueDay: number; adopted?: boolean } | null; // a child on the way (fade to black, always); adopted = coming to the line through the foundling door, with the line's full weight
  children: ChildState[]; // the Warden's children, in birth order
  familyActs: Record<string, number>; // parenting act id -> day last done
  familyName: string; // the line's surname, the player's to set
  generation: number; // 1 = the first Warden of the line
  heirOf: string; // the parent this Warden succeeded ("" = first of the line)
  lineage: LineageEntry[]; // the family tree, the harbor's families included
  businesses: BusinessState[]; // concerns the Warden owns (max 3)
  villainId: string; // who holds the main villain's chair: NpcId or "warden"
  villainReigns: VillainReign[]; // every reign of the chair, oldest first
  path: "good" | "evil" | "neutral" | null; // the road the Warden has declared — or drifted onto
  pathDay: number; // day the path was set (0 = unset)
  freeMode: boolean; // the story is done; the life continues
  cassianDeals: number; // favors taken from the quiet man — he keeps count too
  // --- Round-eight systems: feeling, news, money, mortality, shadow ---
  identity: WardenIdentity; // who the Warden is, in the flesh (creation)
  dread: Partial<Record<NpcId, number>>; // how much each soul fears the Warden, 0..100
  respect: Partial<Record<NpcId, number>>; // how much each soul respects the Warden, 0..100
  news: NewsItem[]; // the Harbor Crier's feed, newest last, capped
  bank: BankState; // savings, loans, and the bank's long memory
  contingencies: Contingency[]; // dead men's schemes, the Warden's included
  hits: HitContract[]; // contracts on lives, placed and incoming
  revengeDue: RevengePlot[]; // revenges being saved for their own time
  kin: KinRecord[]; // discovered relatives in the branching families
  shadow: ShadowState; // the second story: clues about the man behind the villain
  heist: HeistState | null; // a heist being built, stage by stage
  castAges: Partial<Record<NpcId, number>>; // the cast's ages on the world clock
  castSick: Partial<Record<NpcId, number>>; // npcId -> dawns of sickness left
  wardenAge: number; // the Warden's own years — nobody outlives 125
  partnerMood: number; // -100..100 — a harbor-love partner's heart (cast partners use relationships)
  partnerStrayed: boolean; // a betrayal at home, discovered and unresolved
  lastHomeDay: number; // last dawn the Warden tended their own hearth
  undertakings: Record<string, number>; // crime/deed id -> day last done
  worldMark: { deaths: number; reigns: number; children: number; businesses: number; record: number }; // last counts the Crier reported
  // --- Round-nine systems: honors — achievements earned, rewards claimed ---
  perks: string[]; // permanent perk ids claimed from achievements (see round9.ts) — this run's quiet edges
  titleId: string; // the earned style this Warden wears ("" = just "Warden"); NPCs use it
  cosmeticId: string; // the earned home/profile touch this Warden shows ("" = none)
  // --- Round-eleven systems: no two beginnings (see round11.ts) ---
  seed: string; // this run's harbor seed — shapes its start; share it to share the start ("" = a run begun before seeds)
  openingId: string; // which opening sequence this run began with ("" = before openings)
  harborMood: string; // the seeded opening state of the harbor ("" = the standard harbor)
  detourId: string; // the seeded chapter-one detour scene waiting in this run ("" = none)
  detourSlot: string; // where the detour waits: "early" (before the grain) or "late" (before the bell)
  eventBias: string[]; // random-event ids this run's harbor mood weights double in the deck
  // --- Round-twelve systems: raids, the hospital, grudges, the wide
  // harbor (see round12.ts). One nested book so a dozen living systems
  // share one normalization path. ---
  r12: R12State;
  // --- Round thirteen: the children of the slain choose for
  // themselves (see slain.ts / round13.ts). ---
  r13: R13State;
  // --- Round fourteen: free will on children (lines that end, lines
  // that arrive late), insurance and the sly partner, NPCs under the
  // same law, the Watch career, loot recovery, and the campaign
  // director's book (see round14.ts). ---
  r14: R14State;
  // --- Round fifteen: everyday Vesskar — the daily-life book (mood,
  // meals, hygiene, seasons, work with texture, rituals, the small
  // weather of a life) and the grown-up class book (life skills,
  // evolutions, synergies, the one respec) (see round15.ts). ---
  r15: R15State;
  r16: R16State;
  // --- Round seventeen: the defeat spectrum (capture, ransom,
  // bait), the Watch's doctrine, the response ladders, the wanted
  // poster, the Government and the shadow inside it, and Cassian
  // Wren's trust economy and kill craft (see round17.ts). ---
  r17: R17State;
  // --- Round eighteen: the karma paradox (the government's true
  // and manufactured karma, its fall, and the rule after), the
  // discovery gating of the quiet man (he is named NOWHERE until
  // the investigation earns the name), his comeback, the staged
  // hunt for his whole truth, the harbor's leads (some false), and
  // the world's own consequences book (see round18.ts). ---
  r18: R18State;
  // --- Round twenty: who knows the quiet truth (knowledge is
  // per-person, earned, and NEVER an immunity), the press upgraded
  // (two papers, developing stories, letters, classifieds, markets
  // that read the headlines), and the aftermath — what free roam
  // reshapes around once the story ends and the quiet man's fate is
  // the Warden's own choosing (see round20.ts). ---
  r20: R20State;
  // --- Rounds twenty-four & twenty-five: the plain-words companion's
  // book — the money ledger (where the gold actually goes), pins,
  // the faction council's memory, the dog's new habits, the last
  // sleep's shape, and the crafts the Warden has worked out (see
  // round24.ts). ---
  r24: R24State;
  // --- Round twenty-seven: the people, in person — voices,
  // ambitions, secrets, routines, personal arcs, the Warden's own
  // letters, Bell Day's memory, gatherings, and the apprentice
  // (see round27.ts). ---
  r27: R27State;
  // --- Round twenty-nine: the Gilded Eel — true percentages for
  // weapon, armor, speech, stealth, and luck (earned growth that
  // diminishes as the number climbs), the enchanter's bench
  // (enchantments and encrusted gems, with honest failure and curse
  // chances), the gambling hall and its betting book, house
  // markers, and the harbor interludes (see round29.ts). ---
  r29: R29State;
  // --- Round thirty: the Long Climb — a real XP book (levels earned
  // deed by deed on a curve that steepens as you climb, skill points
  // paid 1 or 2 by the deed that crossed the line), the wanted book
  // (named tiers, per-district heat, and honest ways to cool it), a
  // lived prison (schedule, jobs, scrip, yard politics, real escape
  // routes on a two-tries-a-week budget), feeling bubbles and the
  // relationship book, and the provenance of small details (see
  // round30.ts). ---
  r30: R30State;
  // --- Round thirty-one: the framing book — cases planted, cases
  // investigated, cases exposed, and the sentence that changes
  // hands when a frame comes apart (see round31.ts). The same book
  // serves the Warden's frames, frames against the Warden, and the
  // frames the harbor's souls plant on each other. ---
  r31: R31State;
  // --- Round thirty-two: Hunger & Hearth — the larder's freshness
  // book, the searchable places of every district, the one companion
  // who walks with the Warden, the road's own encounters, and the
  // Iron Warden's bargain (see round32.ts). Hunger itself lives in
  // the round-fifteen book (r15.hunger, 0..100, 100 = starving);
  // this book holds everything the new systems add around it. ---
  r32: R32State;
  // --- Round thirty-three: the Wide Harbor — tides and the tide
  // table, the Harbor Board's gigs and bounties, two-way texting and
  // physical mail in one inbox, the rumor mill, earned epithets, the
  // Pits, auction nights, informants, safehouses, mentorship, the
  // Ferryman's ladder, wills, the calendar, NPC-started events, the
  // merchants' deepening bargains, and the Undertide: the seven
  // stages, the Ghost road, and the dead who walk back (see
  // round33.ts). ---
  r33: R33State;
  // --- Round thirty-four: the afterlife book — where every dead
  // soul actually is (the Bright Shore, the Undertide's stages, a
  // Ghost abroad, or PURGED — gone forever, the terminal state), what the returned dead are
  // doing, and the Guardian Angel's rare hand (see round34.ts). ---
  r34: R34State;
}

/** Round thirty-two — the one companion. A single slot: the harbor
 *  dog (the round-twelve pet, taken walking) or Wick, the stair-kid
 *  of the Veil Steps. Their stance is FELT, never assigned — it
 *  moves only for deeds, and every move keeps its because-clause in
 *  `lastWhy`, in the same language as the harbor's feeling bubbles. */
export interface CompanionState {
  kind: "dog" | "kid";
  name: string; // the dog's pet name, or "Wick"
  stance: number; // -100..100 — how they feel toward the Warden
  hunger: number; // 0..100 — 100 is starving; fed from the same larder
  lastWhy: string; // the latest because-clause for the stance
  metDay: number; // the dawn the companionship began
  fedDay: number; // last day fed from the Warden's food (0 = never)
  neglectDays: number; // consecutive dawns gone hungry and unfed
  warnedDay: number; // last dawn a leaving-warning was spoken (0 = none)
  eventsSeen: string[]; // loyalty-moment ids already lived
}

/** Round thirty-two's book. Every field is optional-safe through
 *  normalizeR32; a pre-round-thirty-two run gains the book empty —
 *  no companion, no iron, hunger already living in r15 at whatever
 *  the everyday book holds, and every district's searchable places
 *  standing fresh. */
export interface R32State {
  iron: boolean; // this Warden swore the Iron bargain at creation
  starveDays: number; // consecutive dawns spent at the Starving band
  foodExpiry: Record<string, number>; // food itemId -> dawn it spoils (absent = keeps, or not yet stamped)
  spots: Record<string, number>; // scavenge spotId -> day last searched (dawn refreshes)
  companion: CompanionState | null;
  kidMet: boolean; // Wick has crossed the Warden's path
  kidHelped: number; // meals/kindnesses shared with Wick before any oath
  pendingTravel: string; // travel-encounter id waiting on the road ("" = none)
  travelFrom: string; // district id the road was walked from
  travelDest: string; // district id the road was walked to
  encountersSeen: number;
  scavengeCount: number;
  mealsEaten: number;
  companionEvents: number;
}

/** Round thirty-three — one message in a texting thread. NPC texts
 *  arrive with the day's flow; the Warden's replies are judged by the
 *  same world that judges everything else. */
export interface R33Text {
  day: number;
  from: "npc" | "warden";
  body: string;
}

/** One per-character texting thread: the conversation, the unread
 *  count, and the anti-spam bookkeeping for BOTH directions — the
 *  harbor's souls have daily caps and cooldowns, and so does the
 *  Warden. */
export interface R33Thread {
  messages: R33Text[]; // capped at 60, newest last
  unread: number;
  lastNpcDay: number; // last dawn an NPC text arrived in this thread
  npcToday: number; // NPC texts received on `npcDay`
  npcDay: number;
  sentToday: number; // Warden texts sent on `sentDay`
  sentDay: number;
}

/** One physical letter at the home base: summons, threats, love
 *  letters, Registry notices, wills notices, warnings written by
 *  hands no longer living. Lives in the same inbox as the texts. */
export interface R33Letter {
  id: string;
  day: number;
  npcId: string; // "" for institutions and the unsigned
  fromName: string;
  kind: "summons" | "threat" | "love" | "registry" | "will" | "warning" | "news" | "ghost";
  subject: string;
  body: string;
  read: boolean;
}

/** One contract on Cato's Harbor Board. The pay is honest, the
 *  deadline is real, and the odds printed are the odds rolled. A gig
 *  can be double-crossed — and posters remember. */
export interface R33Gig {
  id: string;
  kind: "smuggle" | "collect" | "guard" | "deliver" | "escort" | "recover";
  title: string;
  posterId: string; // cast id, or "" for a business/faction notice
  posterName: string;
  district: string; // where the work is done
  pay: number;
  deadlineDay: number;
  chance: number; // the printed success percentage at taking
  status: "open" | "taken" | "done" | "failed" | "betrayed";
  takenDay: number;
}

/** One bounty on the board. Capture alive pays the bonus where
 *  stated. Some bounties are a frame's weapon — the informants know
 *  which, sometimes. */
export interface R33Bounty {
  id: string;
  targetId: string; // cast id of the hunted
  targetName: string;
  posterId: string;
  posterName: string;
  reward: number;
  aliveBonus: number;
  district: string;
  framed: boolean; // the bounty itself is a planted frame
  status: "open" | "claimed" | "dead" | "gone";
  dayPosted: number;
}

/** One rumor in the mill. Rumors travel between districts and can be
 *  WRONG — details mutate in the telling. In one man's orbit they
 *  only ever speak of "the man behind the curtain." */
export interface R33Rumor {
  id: string;
  day: number;
  district: string;
  text: string;
  truth: boolean;
  subject: string; // cast id, "warden", or "harbor"
}

/** One rival on Nadia's ladder. Grudges are kept in the open, where
 *  she can tax them. */
export interface R33PitRival {
  npcId: string;
  wins: number;
  losses: number;
  points: number;
  grudge: number; // 0..100 — how personally they take the Warden
  lastBoutDay: number;
}

/** One lot on Sef's block. Some lots are traps: stolen goods that
 *  bring heat, framed lots, cursed curios off the Undertide's
 *  shore. The risk is discoverable — before or after. */
export interface R33Lot {
  id: string;
  name: string;
  desc: string;
  itemId: string; // "" for a pure curio (gold value only)
  startBid: number;
  purse: number; // the deepest rival purse in the room tonight
  trap: "" | "stolen" | "framed" | "cursed";
  warned: boolean; // an informant has named this lot's risk
}

/** One rented safehouse: heat cools behind its door, goods and
 *  companions shelter there — and a house the harbor learns about
 *  can be raided, in the open, as an event. */
export interface R33Safehouse {
  district: string;
  rentedUntil: number; // dawn the rent runs out
  stashedGold: number;
  exposure: number; // 0..100 — how known the house is
}

/** An event an NPC, faction, or character started — feuds, weddings,
 *  funerals, vengeance rides, bounty postings, Census actions, ghost
 *  hunts. The Warden may join, oppose, or ignore it; ignoring has
 *  consequences too. */
export interface R33NpcEvent {
  id: string;
  kind: "feud" | "wedding" | "funeral" | "vengeance" | "bounty" | "census" | "ghosthunt" | "auction";
  hostId: string;
  hostName: string;
  title: string;
  body: string;
  day: number;
  targetId: string; // "" unless the Warden or another soul is the target
}

/** The dead Warden's road through the Undertide: which of the seven
 *  stages stand passed, whether the soul walks as a Ghost, and who
 *  the revenge is owed to. Iron Wardens are received into the
 *  Undertide's chronicle but the road back is sealed to them. */
export interface R33Hell {
  stage: number; // 0..7 stages passed in the current death
  inHell: boolean; // this Warden has died and stands in the Undertide now (death screen)
  ghost: boolean; // this Warden returned through all seven stages
  revengeTarget: string; // cast id the Ghost hunts, or ""
  attempts: number;
  enteredDay: number;
  haunts: number; // hauntings performed as a Ghost
  lastHauntDay: number;
  visited: boolean; // the living Warden has stood on the shore (ritual or sacrifice)
  lastHuntDay: number; // last dawn the Ghost hunted their killer
}

/** A dead NPC who clawed back through the seven stages with a
 *  grudge. The press prints ghost returns; so does the chronicle. */
export interface R33NpcGhost {
  npcId: string;
  name: string;
  grudge: number; // 0..100
  returnedDay: number;
  banished: boolean;
  lastHauntDay: number;
}

/** Round thirty-three's book — the Wide Harbor. Every field is
 *  optional-safe through normalizeR33; a pre-round-thirty-three run
 *  gains the book empty: no threads, no board, no stages walked,
 *  and the tide already turning on its own clock. */
export interface R33State {
  epithet: string; // the current earned epithet id ("" = none yet)
  epithetDeed: string; // the deed that earned the current epithet
  epithetsEarned: string[]; // every epithet id ever earned
  threads: Record<string, R33Thread>;
  letters: R33Letter[]; // capped at 40, newest last
  letterSeq: number;
  muted: string[]; // cast ids whose texts are switched off
  rumors: R33Rumor[]; // capped at 24, newest last
  rumorSeq: number;
  gigs: R33Gig[]; // the board as it stands
  gigSeq: number;
  gigDay: number; // last dawn the board was refreshed
  posterMemory: Record<string, number>; // poster id -> -100..100, how they remember the Warden's work
  bounties: R33Bounty[];
  bountySeq: number;
  bountyDay: number;
  pit: {
    season: number;
    seasonEndsDay: number;
    wins: number;
    losses: number;
    points: number;
    rivals: R33PitRival[];
    championName: string; // last season's champion, printed by the press
    injuredUntil: number; // dawn the Warden's pit injuries mend
    lastBoutDay: number;
  };
  auctionNight: number; // next dawn an auction night falls (0 = unscheduled)
  lots: R33Lot[]; // tonight's lots, while a sale is live
  lotsDay: number; // the dawn the live lots belong to
  informantTips: Record<string, number>; // informant npcId -> tips bought, all time
  informantDay: Record<string, number>; // informant npcId -> last dawn a tip was bought
  safehouses: Record<string, R33Safehouse>; // district id -> the house
  mentor: {
    npcId: string;
    role: "" | "mentor" | "apprentice";
    sinceDay: number;
    shared: number; // XP trickled through the bond, all time
    lastDay: number; // last dawn the bond was tended
    neglect: number; // dawns untended in a row
  };
  ferry: {
    rank: number; // 0..4 on the Ferryman's ladder
    crossings: number;
    earned: number;
    smuggled: number;
    lastShiftDay: number;
  };
  will: {
    heirId: string; // cast id, a child's id, or "" for the Registry
    goldPct: number; // 0..100 of carried+banked gold bequeathed
    note: string;
    contested: boolean;
    contestDay: number;
    claimant: string; // who contests it, when contested
  } | null;
  hell: R33Hell;
  npcGhosts: R33NpcGhost[];
  pendingEvent: R33NpcEvent | null;
  eventSeq: number;
  lastEventDay: number;
  merchantChains: Record<string, number>; // merchant id -> chain stage reached
  calendarId: string; // the calendar event in force today ("" = none)
  calendarDay: number; // last dawn the calendar was read
  legacy: {
    ancestors: string[]; // names of the Wardens this line descends from
    heirloomId: string; // the item carried over, "" = none
    epithetEcho: string; // the ancestor's epithet, spoken of the bloodline
    heatEcho: number; // the modest printed heat echo a Legacy Run starts under
  };
  stats: {
    textsSent: number;
    textsReceived: number;
    lettersReceived: number;
    rumorsHeard: number;
    gigsDone: number;
    gigsFailed: number;
    gigsBetrayed: number;
    bountiesClaimed: number;
    duelsWon: number;
    duelsLost: number;
    auctionsWon: number;
    tipsBought: number;
    safeNights: number;
    raidsEndured: number;
  };
}

/** Round thirty-four — one dead soul's afterlife record. The good
 *  rest on the Bright Shore and do not come back; the rest climb
 *  the Undertide's seven stages, and only a soul that passes all
 *  seven returns — as a Ghost, never as flesh. A purged Ghost is
 *  GONE FOREVER: purging is erasure, the true end of a character —
 *  no Undertide, no second climb, no angel, no guidance. */
export interface R34Soul {
  npcId: string;
  name: string;
  place: "bright" | "undertide" | "ghost" | "purged"; // purged = terminal: gone forever, no road back
  stage: number; // 0..7 stages of the Undertide passed (7 = returned)
  mode: "" | "killer" | "witness" | "menace"; // a Ghost's chosen haunting
  mark: "bright" | "wicked" | "contested"; // the life's own weight
  diedDay: number;
  returnedDay: number; // 0 = never returned
  lastActDay: number; // last dawn the soul acted (haunting, testimony)
  purged: number; // 1 once purged — purging is final, so it can never exceed 1
  hauntDistrict: string; // a Ghost abroad: the district it currently haunts ("" = not abroad)
}

export interface R34State {
  seeded: boolean; // the book has sorted the dead who predate it
  souls: Record<string, R34Soul>; // npcId -> the soul's record
  angelSaves: number; // Guardian Angel interventions, all time
  lastAngelDay: number; // last dawn an angel intervened (0 = never)
  angelName: string; // the named Bright Shore soul who last reached down
  angelFor: string; // who the last intervention saved, by name
  warningText: string; // a Bright warning, flagged until warningUntilDay
  warningUntilDay: number;
  leadText: string; // an investigation lead a Bright soul or witness marked
  leadDay: number;
  leadBountyId: string; // the bounty the lead concerns ("" = none)
  guidanceDay: number; // last dawn the Warden sought Bright guidance
  guidanceFrom: string; // who last guided, by name
  guidanceText: string; // the last guidance spoken
  witnessed: number; // ghost testimonies heard, all time
  purgedCount: number; // souls the Warden has purged out of existence, all time
}

/** One planted case — a crime pinned on somebody who didn't do it.
 *  The framer may be the Warden, a cast soul, or a proxy hand (the
 *  shadow works through other people's names, never its own — the
 *  quiet man is never the recorded framer, before discovery or
 *  after). `tariffDays` is the sentence the framed person was going
 *  to get, computed from the crime's own tariff before anyone
 *  commits — and it is the framer's sentence if the frame is
 *  exposed. 9999 (LIFE_SENTENCE_DAYS) means life. */
export interface FrameCase {
  id: string;
  framer: string; // "warden" | an NpcId | "proxy:ledger" | "proxy:shadow"
  framerName: string; // the framer's name, once it can be said aloud
  publicLabel: string; // what the world calls the hand meanwhile
  target: string; // "warden" | an NpcId
  offense: string; // a FRAME_OFFENSES id (round31.ts)
  method: string; // "plant" | "witness" | "forge" | "point"
  quality: number; // 0..100 — how well the planted evidence holds together
  pressure: number; // 0..100 — the investigation closing on the framer
  dig: number; // 0..100 — the framed person's own digging toward the truth
  looseEnds: number; // 0..5 — witnesses, copies, threads left hanging
  intermediary: boolean; // a cut-out carries the attribution — slower, never safe
  alibi: number; // 0..100 — the framer's prepared answer to "where were you"
  tariffDays: number; // the sentence the framed person was going to get
  imposedDays: number; // the sentence actually imposed at their trial (0 = untried)
  status: "open" | "convicted" | "exposed" | "collapsed" | "served";
  dayPlanted: number;
  trialDay: number; // the dawn the case goes before a bench
  releaseDay: number; // the dawn a convicted target walks free (0 = n/a)
  tendDay: number; // last day the framer tended this case
  defendDay: number; // last day the framed person defended against it
  targetServing: boolean; // the target is inside right now because of this case
}

/** Round thirty-one's book. Every field is optional-safe through
 *  normalizeR31; a pre-round-thirty-one run gains the book empty —
 *  no cases, no counts, nothing invented retroactively. */
export interface R31State {
  cases: FrameCase[]; // every case the harbor holds, newest last, capped
  seq: number; // case id counter
  lastNpcFrameDay: number; // last dawn the harbor planted a frame of its own
  lastPlayerFramedDay: number; // last dawn a case was opened against the Warden
  stats: {
    planted: number; // frames the Warden planted
    convicted: number; // the Warden's frames that convicted their target
    served: number; // targets who served a planted sentence in full
    exposed: number; // the Warden's frames that were exposed
    framed: number; // times the Warden was framed
    exonerated: number; // times a frame against the Warden was exposed
    dugOut: number; // framers the Warden dug out personally
    worldExposed: number; // harbor frames (other souls') the Warden saw exposed
  };
}

/** One itemized XP gain, kept so the Warden can always answer the
 *  question "what did I earn that for?" — the label names the deed,
 *  `hard` marks the deeds that pay a second skill point on a
 *  level-up (bosses, heists, trials won, quests closed). */
export interface R30XpGain {
  day: number;
  label: string;
  amount: number;
  hard: boolean;
}

/** Round thirty's book. Every field is optional-safe through
 *  normalizeR30; a pre-round-thirty run gains the whole book empty —
 *  except its XP, which is seeded from the level its decisions and
 *  days had already earned under the old arithmetic, so nobody's
 *  standing moves the day the new book opens. */
export interface R30State {
  xp: number; // total XP earned this life — the level derives from it
  xpLog: R30XpGain[]; // newest first, capped — the itemized earnings
  srcDay: number; // the day the per-source counters belong to
  srcCounts: Record<string, number>; // source -> times paid today (repetition pays less)
  lastLevel: number; // the level last announced with a beat (fires once per level)
  milestones: number[]; // milestone levels reached (10/25/50/100/250/550)
  legacyMarks: number; // prestige marks — pass to the heir at the cap's long road
  detailSources: Record<string, string>; // detail id -> where it was noticed, in plain words
  // The wanted book.
  districtHeat: Record<string, number>; // district id -> the Watch's local interest, 0..100
  disguised: boolean; // a worked alias is being worn — the book reads a stranger
  sanctuaryUntil: number; // day through which Temple sanctuary holds (0 = none)
  sanctuaryHeat: number; // the heat frozen where it stood when sanctuary began
  lyingLow: boolean; // hiding on purpose: the book cools faster, deeds pay less XP
  poster: number; // how sharp the wanted posters' description is, 0..100
  framedId: string; // npc id the Warden framed ("" = nobody)
  framedDay: number;
  frameKnown: boolean; // the frame was found out
  fakeDeathDay: number; // the day the harbor buried a Warden who wasn't dead (0 = never)
  hunterDay: number; // last day a bounty hunter pressed the Warden
  goodWorksDay: number; // last day public good works sanded the book down
  pressDay: number; // last day a planted story muddied the description
  fineDay: number; // last day a fine was negotiated
  studyDay: number; // last day the books were studied for XP
  trainDay: Record<string, number>; // mentor npc id -> last day they trained the Warden
  respecDay: number; // last day a tree was partially re-learned
  // Feelings, remembered: regard snapshots per soul, so a bubble can
  // say "warming" or "cooling" and mean it.
  regardTrail: Record<string, { day: number; regard: number; why?: string }[]>;
  // A life inside: the Salt Cells as a place you can actually live.
  scrip: number; // prison scrip — the inside coin
  cellmateStage: number; // 0..4 — the cellmate's own arc, beat by beat
  cellmateDay: number; // last day spent with the cellmate
  yard: Record<string, number>; // yard faction id -> standing (-50..50)
  goodBehavior: number; // points toward time off (3 = a day, never for lifers)
  mealsMissed: number; // meals skipped in a row — the body keeps count
  lastMealDay: number; // last day the Warden ate the cells' food
  visitDay: number; // last visitation taken
  lettersDay: number; // last day letters were worked
  chapelDay: number; // last chapel day
  prisonStudyDay: number; // last library-study day inside
  pitDay: number; // last inside-pit day
  jobId: string; // "" | "kitchen" | "laundry" | "yard" | "library"
  escapeWindowStart: number; // day the current seven-day escape window began
  escapeAttempts: number; // attempts spent in that window (2 is the budget)
  solitaryUntil: number; // day solitary confinement ends
  lifeSentence: boolean; // the book says life — no release date
}

/** The XP curve, published: going from level L to level L+1 costs
 *  round(40 × L^1.5) XP — 40 for the first step, 113 for the second,
 *  320 by level 4→5, 1,520 by 9→10, 4,970 by 24→25, and over half a
 *  million for the last step to the cap. Early levels come in days;
 *  the high ones are a life's work, and then a dynasty's. */
export function xpStep(level: number): number {
  return Math.round(40 * Math.pow(Math.max(1, level), 1.5));
}

const XP_TABLE: number[] = (() => {
  const out: number[] = [0];
  let acc = 0;
  for (let l = 1; l < 550; l++) {
    acc += xpStep(l);
    out.push(acc);
  }
  return out;
})();

/** Total XP needed to STAND at a level (level 1 = 0). */
export function xpForLevel(level: number): number {
  const l = Math.max(1, Math.min(550, Math.floor(level)));
  return XP_TABLE[l - 1] ?? 0;
}

/** The level a total-XP figure stands at, 1..550. */
export function levelFromXp(xp: number): number {
  const x = Math.max(0, Math.floor(xp));
  let lo = 1;
  let hi = 550;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if ((XP_TABLE[mid - 1] ?? 0) <= x) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** How a birth reads when it predates the Warden's arrival: never a
 *  negative day. A child born before your time in Vesskar is older
 *  than your story here, and the record says so in words. */
export function bornDayText(bornDay: number): string {
  if (bornDay >= 1) return `born day ${bornDay}`;
  if (bornDay === 0) return "born the day you came to Vesskar";
  return "born before your time in Vesskar";
}

/** One open or settled line in the hall's betting book. The odds are
 *  kept as the total-return multiplier quoted when the bet was laid
 *  (stake 10 at odds 2.5 pays back 25) — the price never moves after
 *  the money is down. */
export interface R29Bet {
  id: string;
  day: number; // day laid
  kind: string; // "bout" | "chair" | "quiet"
  label: string; // what was backed, in plain words
  pick: string; // the side backed (a fighter's name, or the proposition)
  stake: number;
  odds: number; // total-return multiplier quoted at laying
  pWin: number; // the pick's honest win probability, fixed at laying — the dawn judges by it
  settleDay: number; // dawn the bet is judged
  status: string; // "open" | "won" | "lost"
  note: string; // how it settled, once it has
}

/** One bout on today's card at the book: two named fighters and the
 *  total-return odds quoted on the first of them (the second's odds
 *  are derived from the same honest probability). */
export interface R29Bout {
  a: string; // display name of fighter A
  b: string; // display name of fighter B
  aId: string; // cast id of A ("" when A is the Warden's grown child)
  pA: number; // honest win probability for A, 0.12..0.88
}

/** One death that matters, as the world recorded it. `believed` is
 *  the public version — what the Crier printed and the harbor
 *  repeats. `truth` is what actually happened, when the two differ;
 *  it is never printed, never spoken by the paper, and reaches the
 *  page only when someone digs it up through play. */
export interface R29Death {
  whoId: string; // "warden" for a previous Warden; otherwise an npc id
  who: string; // display name
  day: number; // the dawn the harbor woke to it
  believed: string; // the public version, in full sentences
  causeShort: string; // the short form, for talk ("cut down in the dark")
  truth: string; // the true cause when it differs ("" = the printed story is true)
  violent: boolean;
  ballad: boolean; // the death earned a song
  investigated: boolean; // the truth has been dug up (or there was none to dig)
  relation: string; // for a Warden: "father" | "mother" | "parent" — how the heir is addressed
}

/** Round twenty-nine — the Gilded Eel's book. Every field is
 *  optional-safe through normalizeR29; nothing here can break an
 *  older run. */
export interface R29State {
  growth: Record<string, number>; // pct id -> growth points earned (level-ups + training)
  growthLevel: number; // the Warden level growth was last paid for
  trainedDay: Record<string, number>; // pct id -> last day drilled with a trainer
  enchants: Record<string, { school: string; tier: number; cursed: boolean }>; // itemId -> working laid on it
  gems: Record<string, string>; // itemId -> gem item id socketed in it
  hallWon: number; // gold won at the tables and the book, ever
  hallLost: number; // gold lost at the tables and the book, ever
  biggestWin: number; // largest single payout the hall ever handed over
  streak: number; // current run at the tables: + wins in a row, − losses
  book: R29Bet[]; // the betting book, newest last, capped
  bookDay: number; // the day the current bout card was dealt
  bouts: R29Bout[]; // today's card at the book (3 bouts)
  hallDebt: number; // marker owed to the hall (0 = clear)
  hallDebtDue: number; // dawn the marker comes due
  hallDebtStage: number; // 0 quiet · 1 reminded · 2 the sharks hold it
  palmDay: number; // last day a chip was palmed (stealth's petty door)
  regularDay: number; // last day the table regular's challenge was taken
  interludesSeen: string[]; // harbor interlude ids already lived
  lastInterludeDay: number; // dawn of the last interlude (they keep their distance)
  favors: Record<string, number>; // npc id -> favors: + they owe you, − you owe them
  inbox: R29Letter[]; // letters the world wrote to the Warden, unprompted
  roles: Record<string, string>; // ally npc id -> crew role ("lookout" | "fixer" | "muscle")
  props: Record<string, { tenant: boolean; drama: number }>; // property id -> let state (drama = day a tenant trouble waits)
  projects: Record<string, number>; // city project id -> gold funded so far
  monument: string; // "" | the legacy monument raised late in a life
  staff: string[]; // household retainers hired ("cook" | "keeper")
  feverDistrict: string; // district id under a fever wave ("" = none)
  feverUntil: number; // dawn the fever wave breaks
  crisis: { kind: string; district: string; day: number } | null; // a city-scale dilemma waiting on the Warden
  rumor: { topic: string; day: number; stage: number } | null; // a planted word growing toward a job of work
  circuitTier: number; // pit-circuit tier reached (0 = never fought the circuit)
  circuitWins: number; // circuit purses taken, ever
  heirloom: { itemId: string; name: string; history: string; holder: string } | null; // an enchanted piece passed down, named
  marriageSeen: boolean; // the dawn book has registered the wedding (alliance shifts land once)
  outingDay: Record<string, number>; // npc id -> last day taken out (fishing, sparring, the drinking game)
  deaths: R29Death[]; // the permanent death archive — every death that mattered, as printed
  parentDeath: R29Death | null; // how the Warden before died, when this Warden inherited the seal
  investigateDay: number; // last day the parent's official story was dug at (doors need days to open)
}

/** A letter the world wrote to the Warden — driven by standing, not
 *  by the Warden's own pen. Kept until answered or let go cold. */
export interface R29Letter {
  id: string;
  day: number;
  from: string; // npc id
  kind: string; // "thanks" | "threat" | "debt" | "grief" | "offer"
  text: string;
  answered: string; // "" | "warm" | "cold" | "ignored"
}

/** A letter the Warden wrote, kept both ways: the words that went
 *  out and the answer that came back on the world clock. */
export interface R27Letter {
  id: string;
  day: number; // day written
  to: string; // npc id
  kind: string; // courtship | apology | threat | blackmail | confession | word
  words: string; // the Warden's own words, kept verbatim
  deliveredDay: number; // 0 until the dawn it lands
  reply: string; // "" until answered
  replyDay: number;
  paid: number; // gold a blackmail letter actually extracted (0 = none/refused)
}

/** One Bell Day, remembered: who the city honored, who it shamed,
 *  and the sentence the harbor tells about it afterward. */
export interface R27BellYear {
  year: number;
  day: number;
  honored: string; // npc id or ""
  shamed: string; // npc id or ""
  note: string;
}

/** Round twenty-seven — the people's own book. Every field is
 *  optional-safe through normalizeR27; nothing here can break an
 *  older run. */
export interface R27State {
  arcs: Record<string, number>; // arc id -> beat reached (0 = not begun in the open)
  arcEnd: Record<string, string>; // arc id -> "helped" | "sideways" | "exploited"
  arcDay: Record<string, number>; // arc id -> day the current beat opened (the ignoring clock)
  ambitions: Record<string, number>; // npc id -> progress 0..100 toward their stated ambition
  ambitionEnd: Record<string, string>; // npc id -> "won" | "lost"
  secretsKnown: string[]; // npc ids whose secret the Warden has earned
  secretsUsed: Record<string, string>; // npc id -> "comforted" | "protected" | "leveraged"
  routinesKnown: string[]; // npc ids whose daily routine the Warden has learned
  routineAskDay: number; // last day the Warden asked around for a routine (one a day)
  lettersOut: R27Letter[]; // the Warden's letters, kept both ways, capped
  bellPending: boolean; // a Bell Day dawn has broken and the festival waits
  bellBeats: string[]; // beats of the current Bell Day already lived
  bellHonoredId: string; // this Bell Day's honored name, once the ceremony rings it
  bellShamedId: string; // this Bell Day's shamed name, once the ceremony rings it
  bellYears: R27BellYear[]; // every Bell Day this run remembers
  lastGatherDay: number; // last day the Warden hosted (gatherings keep hours)
  gatherings: number; // gatherings hosted, ever
  apprentice: {
    npcId: string;
    startedDay: number;
    lessons: number;
    lastLessonDay: number;
    lastTaskDay: number;
    taskDue: number; // dawn the current errand reports back (0 = none out)
    taskId: string;
    style: string; // "" | "patient" | "hard" — how the teaching has leaned
    road: string; // "" while forming | "loyal" | "surpassing" | "bitter" | "gone"
  } | null;
  apprenticeEnd: string; // "" | the road the apprenticeship finally took, once ended
}

/** Rounds twenty-four/five — small, honest bookkeeping. Every field
 *  is optional-safe through normalizeR24; nothing here can break an
 *  older run. */
export interface R24State {
  money: { day: number; cat: string; amt: number }[]; // signed gold movements, newest last, capped
  pinsPeople: string[]; // npc ids pinned to the top of People/Cast lists
  pinsQuests: string[]; // quest ids pinned in the quest log
  dogWith: boolean; // the harbor dog walks with the Warden
  dogFedDay: number; // last day the dog was fed by hand
  councilDay: number; // last day a council sat
  councilDone: string[]; // proposal ids settled, ever (the harbor remembers)
  lastSleepSpot: string; // where the Warden last slept ("" = never recorded)
  lastSleepDay: number;
  crafted: string[]; // recipe ids worked at least once (recipes are discovered by doing)
}

/** Round twenty — what one soul knows of the quiet truth. "knows"
 *  is a fact about information, never about safety: a figure who
 *  knows can still be played on any given matter, by the same faint
 *  signals as everyone else. The only defenses anywhere in this
 *  design are attention, clues, and paper. */
export type KnowledgeState = "knows" | "suspects" | "ignorant";

/** Round twenty — a developing story: one event, followed across
 *  days by the papers, with follow-ups and, when the first ink was
 *  wrong, a printed correction that names what it corrects. */
export interface PressArc {
  id: string;
  subject: string; // who the story is about
  title: string; // the story's working name, from its first headline
  stage: number; // 0 = first report, 1..2 = follow-ups, 3 = closed
  openedDay: number;
  lastDay: number; // dawn of the latest item in the arc
  rumorBorn: boolean; // the first ink was a rumor, not a report
  corrected: boolean; // a correction has been printed for this arc
  closedDay: number; // 0 while the story is still developing
}

/** Round twenty — a letter to the paper, from the harbor itself.
 *  How the city READ the news, in a citizen's own hand. */
export interface PressLetter {
  day: number;
  from: string; // the citizen persona who wrote in
  about: string; // the subject the letter answers
  text: string;
}

/** Round twenty — the classifieds & notices column: jobs, bounties,
 *  funerals, weddings, the missing. Functional paper — every line
 *  points at something real in the world. */
export interface ClassifiedNote {
  day: number;
  kind: "job" | "bounty" | "funeral" | "wedding" | "missing" | "notice";
  text: string;
}

/** Round twenty — one play being run from a cell: information in,
 *  information out, a call made, a name passed. Each has a fuse;
 *  each can be intercepted, fed false, or left to land. */
export interface JailPlot {
  id: number;
  kind: "letter" | "call" | "bribe" | "whisper";
  text: string; // what the Warden's sources glimpse of it
  target: string; // npc id or "" — who the play is aimed at
  dueDay: number; // the dawn it lands if nobody stops it
}

export interface R20State {
  // A. Who knows the quiet truth — per person, changeable in play.
  knowledge: Record<string, KnowledgeState>; // figure id -> state
  knowledgeDay: Record<string, number>; // figure id -> dawn it last changed
  puppetKnown: boolean; // the puppet truth about the chair, earned late
  truthsTold: number; // times the Warden has carried the truth to someone
  // B. The press, upgraded.
  pressSeen: number; // news items (by count) the press pass has worked
  arcs: PressArc[];
  letters: PressLetter[];
  classifieds: ClassifiedNote[];
  pressBook: NewsItem[]; // every story about the Warden, archived
  interview: { topic: string; day: number } | null; // a reporter waiting on the Warden's word
  interviewsGiven: number;
  refusalsPrinted: number;
  marketShock: { label: string; goodId: string; pct: number; untilDay: number } | null;
  specialDays: number[]; // dawns a special edition was printed
  rumorsPlanted: number; // by the Warden's own hand
  rumorsDebunked: number; // printed corrections of rumor-born stories
  // C. The aftermath — free roam reshaped around a chosen fate.
  fate: "" | "killed" | "jailed" | "free"; // read once, in free roam; mutually exclusive
  fateDay: number; // the dawn the fate was read
  // The gem. These fields are never rendered, never spoken, never
  // hinted by any surface until the discovery itself fires — in
  // post-ending free roam, in a run where he died. Before that dawn
  // the book holds them the way the harbor holds the fact: silently.
  gemDay: number; // first dawn the discovery can happen (0 = unseeded)
  gemFound: boolean;
  gemName: string; // "" until found — he has a name; the game learns it when the Warden does
  gemBornDay: number;
  gemChoice: "" | "taken" | "placed" | "left"; // what the Warden decided for him
  gemCaregiver: string; // npc id, or "ferryhouse"
  gemVisits: number;
  // Jailed for good: the reach that remains to a man in a cell.
  jailNet: number; // 0..100 — his network, dismantlable piece by piece
  jailPlots: JailPlot[];
  jailStopped: number;
  jailLanded: number;
  jailNextPlot: number; // dawn the next plot is seeded
  jailIsolated: boolean; // the network is gone; the cell is just a cell
  // Set free / let go: the return, on his clock, once, escalated.
  returnDay: number; // 0 = unscheduled
  returned: boolean;
  r20Day: Record<string, number>;
}

/** Round fifteen — the everyday book. Mood is the morale layer under
 *  fatigue: life dents it, leisure and family mend it, and a low
 *  mood bends every room the Warden walks into. Hunger, hygiene, and
 *  sleep quality are the body's small print. The rest is texture
 *  with teeth: workplace reputations, school fees, permits, rent
 *  days, a boat, a cat, and the harbor's rituals. */
export interface R15State {
  mood: number; // -100..100
  hunger: number; // 0..100 — 100 is starving; meals reset it
  lastMealDay: number;
  hygiene: number; // 0..100 — appearance's foundation
  lastBathDay: number;
  appearance: number; // 0..100 — hygiene + clothes + care, drifts daily
  ill: string; // "" or a minor-illness id from round15 MINOR_ILLS
  illDays: number; // dawns the illness has left
  drunk: number; // 0..100 — tonight's drinking, sleeps off at dawn
  workRep: Record<string, number>; // work-job id -> standing at that workplace
  workLevel: Record<string, number>; // work-job id -> promotion rung (0..2)
  lifeSkills: string[]; // life-skill ids bought with skill points
  evolution: string; // "" or an evolution id from round15 EVOLUTIONS
  respecUsed: boolean; // the one re-teaching, spent or not
  hobbies: string[]; // hobby ids taken up
  furnishings: string[]; // furnishing ids owned (they matter)
  boat: boolean; // a boat of your own: travel, prices, status
  cart: boolean; // a cart of your own: cargo and status
  cat: boolean; // a base cat (the dog lives in round twelve's book)
  permits: string[]; // bureaucracy, survived: permit ids held
  schoolPaidDay: number; // last dawn the children's schooling was paid
  charityDay: number; // last dawn of temple charity
  confessionDay: number; // last dawn of confession (and its risks)
  ritualsSeen: string[]; // birthday/anniversary/mourning moments already marked
  scamsSeen: number; // doorstep scams & pickpockets weathered
  gossipDay: number; // last dawn spent listening at the hubs
}

/** Round sixteen — the villain book: every holder of the chair is
 *  beatable, by named routes with visible steps, and the book keeps
 *  the working. The chair's case (for the law), the debts held over
 *  the Ledger (for the purse), the lieutenants' fates (for the rot),
 *  and the proof against the quiet man — assembled clue by verified
 *  clue, against his counter-play of planted leads. */
export interface R16State {
  chairCase: { witnesses: number; ledgers: number; turned: number };
  caseDay: number; // last dawn a case piece was gathered (one a dawn)
  debtsHeld: number; // Ledger debts the Warden has bought up (the purse)
  debtsCalled: number; // times the debts were called in
  casedDay: number; // dawn the chair's house was last cased (the blade)
  chairGuardUp: number; // the chair's adaptation: guards hired after failed moves (raises cost, never closes a door)
  lieutenants: Record<string, string>; // corin/lace -> "" | "dead" | "jailed" | "flipped" | "ruined"
  lieutenantDay: Record<string, number>; // dawn a lieutenant's fate was settled (jail terms measured from here)
  chairFalls: number; // times a chair holder has been brought down by the Warden's routes
  verifiedClues: string[]; // shadow clues authenticated as genuine paper
  falseLeads: { id: string; title: string }[]; // unverified tips — some are his plants
  checkedLeads: string[]; // lead ids already checked
  counterproof: number; // plants seen through — his counter-play, proven
  cassianDone: string; // "" | "exposed" | "driven out" | "bargained"
}

/** Round seventeen — a captivity, in progress. Defeat in Vesskar is
 *  a spectrum: death and the cells are only its ends. In between,
 *  enemies TAKE people — the Warden, or someone whose loss hurts —
 *  and hold them for ransom, or as bait to draw a rival crew into
 *  the open. Captors have goals and clocks: a ransom has a patience,
 *  bait has a deadline, and both can end in release, rescue, escape,
 *  or the worst page of the book. */
export interface CaptureState {
  who: string; // "warden" or an NpcId — who is held
  whoName: string;
  captor: string; // who holds them: an NpcId, or "ledger"
  captorName: string;
  kind: "ransom" | "bait";
  ransom: number; // gold demanded (ransom kind; bait carries a price too — blood)
  takenDay: number;
  deadlineDay: number; // patience (ransom) or the ambush hour (bait)
  baitFor: string; // the crew/gang the bait is meant to draw out ("" for ransom)
  escalated: boolean; // the clock has already been extended once
  negotiated: boolean; // the Warden has talked the price/clock once
}

/** Round seventeen — the wanted poster, as a physical thing in the
 *  world: printed terms a bounty hunter obeys to the letter. */
export interface PosterState {
  terms: "alive" | "dead-or-alive" | "dead";
  reward: number;
  postedDay: number; // dawn the current printing went up
  softened: number; // times the printer has been paid to soften the terms
}

/** Round seventeen — one government official, as the Warden's book
 *  keeps them: a person in the web, with a stance that moves and a
 *  fate that can befall them like anyone's. */
export interface GovOfficialState {
  stance: number; // -100..100 — how they stand toward the Warden
  fate: string; // "" | "dead" | "jailed" | "resigned"
  turned: boolean; // turned against the shadow they serve
  blackmailed: boolean;
}

/** Round seventeen — a piece of physical evidence in the locker:
 *  gained, held, planted, spent, or destroyed. Trials, undercover
 *  work, and the shadow case all draw from this one pool. */
export interface EvidenceItem {
  id: string; // key into round17 EVIDENCE_POOL
  held: boolean;
  used: boolean;
}

/** Round seventeen — a claim of Cassian's, written down in the
 *  Codex the day he made it. Facts learned later can contradict a
 *  claim RETROACTIVELY — that is how a real liar is caught: on
 *  paper, in his own earlier words. */
export interface CassianClaim {
  id: string; // key into round17 CASSIAN_CLAIMS
  text: string;
  day: number;
  factId: string; // the verified fact that proves it false ("" = it was true)
  contradicted: boolean;
}

/** Round seventeen — one of Cassian's kills, as the Warden's book
 *  reconstructs it. The world saw an accident, a fever, a Watch
 *  error. The book keeps the method and the FAINTEST trace each
 *  method cannot help leaving — and a pattern, once three traces
 *  agree, is itself a fact. */
export interface CassianKill {
  victim: string; // NpcId, or "warden" for the attempt on the Warden
  victimName: string;
  method: string; // key into round17 CASSIAN_METHODS
  day: number;
  trace: string; // the trace type this method leaves
  survived: boolean; // the attempt on the Warden can fail — and still leave its trace
}

/** Round seventeen — a weapon the Quiet Ward made, loose in the
 *  harbor: hard to kill, traceable to its origin, and frightened
 *  of exactly one thing — being known. */
export interface EscapeeState {
  id: string;
  name: string;
  day: number; // dawn it got loose
  dealt: string; // "" | "put down" | "taken alive" | "gone to ground"
  wins: number; // times the Warden has beaten it without finishing it
}

/** Round seventeen — the keystone book: defeat's spectrum, the
 *  Watch's doctrine, the ladders, the poster, the state within the
 *  state, and the quiet man's economy of trust and death. */
export interface R17State {
  // A. Capture, ransom, bait
  capture: CaptureState | null;
  capturesSurvived: number;
  ransomsPaid: number;
  ransomsRefused: number;
  rescuesDone: number;
  escapesDone: number;
  // B. The Watch's doctrine — arrest first; how the Warden met it
  arrestManner: "" | "pending" | "complied" | "resisted" | "fled";
  compliances: number;
  resistances: number;
  // C. Ladders & the poster
  ladderDay: Record<string, number>; // npcId -> dawn they last answered the Warden
  poster: PosterState;
  posterTorn: number;
  // D. The Government & the shadow inside it
  approval: number; // 0..100 — the harbor's approval of its government
  officials: Record<string, GovOfficialState>;
  decrees: { day: number; text: string }[];
  registryFound: boolean;
  registryRead: boolean;
  registryAltered: boolean;
  registryBurned: boolean;
  registryScore: number; // the shadow's private number on the Warden
  evidence: EvidenceItem[];
  shadowMissions: Record<string, string>; // mission id -> "open" | "done"
  labFound: boolean;
  labRaided: boolean;
  labShutDown: boolean;
  labSupplied: number;
  researchStolen: boolean;
  escapees: EscapeeState[];
  exposed: boolean; // the shadow government, exposed to the harbor
  archiveFate: "" | "published" | "sold" | "burned" | "wielded";
  martialLawUntil: number; // world day martial law lifts (0 = none)
  theaterDay: Record<string, number>; // theater act id -> dawn last worked
  safehouseFor: string; // who witness protection shelters ("" = none)
  press: Record<string, number>; // journalist id -> regard
  leaksGiven: number;
  // E. Cassian: the trust economy, the claims ledger, the kill craft
  cassianTrust: number; // 0..100 — how much of you he holds
  secretsTold: string[]; // secret ids — the ONLY things he can spend
  claims: CassianClaim[];
  factsKnown: string[]; // verified facts (contradictions, pattern, exposure)
  cassianKills: CassianKill[];
  cassianSpends: string[]; // secret ids he has already spent
  patternSeen: boolean; // three traces agree: the pattern is a fact
  // The Lamplighter — hero, anti-hero, problem
  vigilRegard: number;
  vigilFate: string; // "" | "dead" | "jailed" | "allied" | "gone"
  // Gates: once-a-dawn bookkeeping for panel acts
  govDay: Record<string, number>;
}

/** Round eighteen — a lead, as an NPC or an official offered it:
 *  a claim about the government or about the hand in the dark.
 *  Its truth was fixed the moment it was spoken — true, mistaken,
 *  or planted — and it never moves afterward. Verification reveals
 *  the truth; acting publicly on an unchecked lead is the Warden's
 *  own choice, and the harbor prices it exactly like one. */
export interface LeadRecord {
  id: string;
  giverId: string; // an NpcId, or "official:<id>"
  giverName: string;
  topic: "government" | "quiet";
  text: string; // what was actually said
  truth: "true" | "mistaken" | "planted"; // fixed at generation, forever
  targetId: string; // who the lead points at (an official id, an NpcId, or "")
  targetName: string;
  day: number;
  status: "open" | "verified" | "followed" | "accused" | "discarded";
  truthKnown: boolean; // the Warden has checked, and knows
}

/** Round eighteen — a government the Warden installed (or is).
 *  A ruler is a person, not a policy: their nature pulls the reign
 *  every dawn, events bend it, and a reign that rots far enough
 *  stops being the Warden's answer and becomes the harbor's next
 *  problem. */
export interface RegimeState {
  kind: "warden" | "ally" | "child";
  rulerId: string; // "warden", an NpcId, or a child id
  rulerName: string;
  sinceDay: number;
  nature: number; // -100..100 — the ruler's own pull: corrupt/tyrannical <-> just/benevolent
  drift: number; // -100..100 — where the reign actually sits today
  stability: number; // 0..100 — how firmly the new order holds
  publicKarma: number; // what the harbor is shown (the machinery can manage this)
  useMachinery: boolean; // the scoring machinery, kept running in the ruler's name
  machineryUsed: number; // times the machinery's temptations were taken
  pendingEvent: string; // governance event id waiting on a decision ("" = none)
  pendingSince: number;
  eventsResolved: number;
  becameVillain: boolean; // the install became the next problem
}

/** Round eighteen — the reckoning book: the government's two
 *  karmas and its fall, the rule that follows, the discovery of
 *  the quiet man and his road back, the hunt for his whole truth,
 *  the leads the harbor offers (some of them lies), and the
 *  world's own ledger on its NPCs — because the law of
 *  consequences was never only the Warden's. */
export interface R18State {
  // A. The government's karma: the worst true number in the harbor
  // after one man's — and a public number the machinery manufactures.
  govTrueKarma: number; // -100..100 — what the government has actually earned
  govPublicKarma: number; // -100..100 — what the Registry shows the harbor
  karmaRevealed: boolean; // the Warden has forced the true number into the open
  karmaPaper: number; // pages proving the fakery itself (the paper trail is a weakness)
  // B. The fall, and what rules after
  govFallen: "" | "exposure" | "collapse" | "law" | "coup";
  govFallenDay: number;
  unrestDays: number; // consecutive dawns approval has sat at the floor
  regime: RegimeState | null;
  interregnumDays: number;
  // C. The quiet man: discovery, the price of it, and his way back
  discovered: boolean; // the dawn the investigation's crossing was noticed and written down
  discoveredDay: number;
  cassianStanding: number; // 0..100 — his public standing: crashes at discovery, clawed back by craft
  cassianPublicKarma: number; // what the harbor believes of him (a saint's number, until it isn't)
  comebackMoves: { day: number; kind: string }[]; // his recovery plays — each one is evidence, once seen
  comebacksExposed: number;
  openPlays: number; // times he has acted openly since the name surfaced
  attributedChains: number; // manipulation chains PROVEN against him — the only thing that makes his own karma fall (round nineteen: the laundering law)
  rageMode: string; // "" | "kidnap" | "kill" | "quiet" — the exposure-rage state: what naming him bought (round nineteen)
  rageUntil: number; // the day the current rage state resolves or expires
  rageTarget: string; // who the rage holds (a taken loved one) or held
  // D. The hunt for the whole truth, staged
  lifeStoryKnown: boolean; // stage 3: his background and life, assembled from paper
  intentionsKnown: boolean; // stage 4: his true goal and motivation, proven — the whole of him
  // E. Leads
  leads: LeadRecord[];
  leadsVerified: number;
  leadsFollowed: number; // true leads followed to their end
  plantsSeen: number; // planted leads identified as plants
  accusationsMade: number;
  falseAccusations: number; // public accusations built on false leads — the accuser pays
  // F. The world's own book on its people
  npcKarma: Record<string, number>; // npcId -> -100..100, earned by THEIR deeds
  npcStanding: Record<string, number>; // npcId -> 0..100 public standing
  deemedNpc: string[]; // npcIds the harbor itself has deemed evil
  districtMood: Record<string, number>; // districtId -> -50..50 (wear, unrest, fear)
  prevNpcHeat: Record<string, number>; // last dawn's r14 npcHeat, for consequence diffs
  prevNpcJailed: Record<string, number>; // last dawn's r14 npcJailed, likewise
  // G. The karma realism tallies (the judging layer in applyEffects):
  // the day's friction (trivial acts, absorbed until they form a
  // pattern) and the day's count of small kindnesses (which diminish).
  microDay: number; // dawn the micro tally belongs to
  microCount: number; // small positive deeds already counted today
  friction: number; // signed tally of trivial acts today (-30..30)
  frictionDay: number; // dawn the friction tally belongs to
  frictionFired: boolean; // the day's pattern already moved the needle (once a dawn, ever)
  // Gates
  r18Day: Record<string, number>;
}

/** Round fourteen — a person's settled answer to the question of
 *  children. "undecided" is the harbor default: life hasn't asked
 *  yet, or the answer hasn't settled. "open" = children may come,
 *  early or late. "childless" = a free, final-by-choice answer the
 *  game respects absolutely — and prices honestly: a line that ends
 *  with the person who chose it. */
export type R14Stance = "undecided" | "open" | "childless";

/** Round fourteen — a line's end, written down. When a soul dies
 *  with no living descendant, the bloodline closes: heritage,
 *  grudges, and generational wealth pass out of the line by the
 *  will's routing or scatter to the harbor. The Crier marks it; the
 *  tree shows the branch ending; the Hall keeps a closed book where
 *  a dynasty would have been an open one. */
export interface ExtinctionRecord {
  name: string; // who died
  subject: string; // "warden", an npc id, or a lineage id
  day: number;
  chosen: boolean; // the childless road was their own stated choice
  hadChildren: boolean; // children existed — and every one of them is gone
  note: string;
}

/** Round fourteen — a life-insurance policy on the Warden's life.
 *  Premiums fall due every dawn; miss them and the policy lapses.
 *  The named beneficiary collects the payout if the Warden dies
 *  while it stands — which is exactly why some partners buy one,
 *  and exactly why the desk investigates "accidents". */
export interface InsurancePolicy {
  tier: string; // key into round14 INSURANCE_TIERS
  beneficiary: string; // "partner", "eldest-child", "temple", "crew", "estate", or an NpcId
  beneficiaryName: string;
  sinceDay: number;
  missedPremiums: number; // consecutive dawns the premium went unpaid
}

/** Round fourteen — the quiet file on a partner's "accident".
 *  suspicion = something doesn't sit right; investigating = the
 *  inquiry is running (two dawns); proven = fraud, and the law
 *  answers; cleared = the harbor was wrong, and the partner knows
 *  they were suspected. */
export interface PartnerCase {
  stage: "none" | "suspicion" | "investigating" | "proven" | "cleared";
  evidence: number; // 0..100, hidden from the player until the verdict
  accidentDay: number;
  attempts: number;
  lastAttemptDay: number;
  verdictDay: number; // dawn the investigation concludes (0 = not running)
  fledDay: number; // dawn the partner ran with the payout (0 = never)
}

/** Round fourteen — an NPC's scheme, run under the same law as the
 *  Warden's own plots: it needs time (the schemer waits for the
 *  right moment), it can be postponed by bad conditions, and it can
 *  fail — publicly, with heat, arrest, and ruin for the schemer.
 *  Patient souls scheme longer and land more often; reckless ones
 *  rush, and the harbor watches them pay for it. */
export interface NpcScheme {
  id: string;
  schemer: string; // NpcId
  kind: "kill" | "rob" | "turn" | "frame";
  targetId: string; // "warden" or an NpcId
  startDay: number;
  readyDay: number;
  warned: boolean; // the street has whispered about it once
}

/** Round fourteen — the Warden's own Watch career: enlistment,
 *  rank, duties, investigations, and the undercover life — a cover
 *  identity inside a faction, evidence gathered dawn by dawn, and
 *  the standing choice of when to burn it, against the standing
 *  risk that it burns itself. */
export interface WatchCareer {
  enlisted: boolean;
  rank: number; // index into round14 WATCH_RANKS
  enlistedDay: number;
  dutyDay: number; // last dawn a duty was worked
  merit: number; // arrests, closed cases, burned covers — promotion's coin
  casesClosed: number;
  arrests: number;
  coverFaction: string; // "" = not undercover; else a faction id
  coverSince: number;
  coverEvidence: number; // 0..100 — what the file holds
  coverName: string;
}

/** Round fourteen — loot that was taken from the Warden's house and
 *  now sits in the taker's base, house, hideout, or lair. It is
 *  never destroyed and never spent: find the place, raid the place,
 *  take it back. */
export interface LootEntry {
  id: string;
  holderId: string; // NpcId of the taker ("" once they are dead and the house stands empty)
  holderName: string;
  place: string; // where it sits, once scouted ("" = not yet found)
  district: string;
  gold: number;
  itemId: string; // an ITEMS id taken from the bag ("" = coin only)
  itemName: string;
  day: number; // dawn it was taken
  scouted: boolean;
}

export interface R14State {
  wardenStance: R14Stance; // the Warden's own answer on children
  stanceDay: number; // dawn the current stance was set (0 = never set)
  npcStance: Record<string, R14Stance>; // cast souls whose answer the harbor has learned
  npcKids: Record<string, number>; // cast npc id -> children surfaced in the tree (cap 5)
  extinctions: ExtinctionRecord[]; // lines that have ended, newest last, capped
  extinctionChecked: string[]; // death subjects already judged for extinction
  momentsSeen: string[]; // life-stage moments already spoken (never repeated)
  policy: InsurancePolicy | null;
  partnerCase: PartnerCase;
  schemes: NpcScheme[];
  npcJailed: Record<string, number>; // npc id -> dawn they walk free
  npcHeat: Record<string, number>; // npc id -> the Watch's heat on THEM (the same law)
  watch: WatchCareer;
  loot: LootEntry[];
  campaign: {
    lastChapter: number; // chapter the director last settled (0 = none yet)
    objectivesDone: string[]; // optional-objective ids earned
    prepDone: string[]; // finale prep ids performed
  };
}

/** Round thirteen — the road a child of a slain parent takes toward
 *  the killer. Not one road: five, and a child can change roads as
 *  the years and the killer's conduct argue with their first grief.
 *  hate = the family grudge carried as identity (cold war, schemes);
 *  revenge = the knife, actively; forgive = genuinely, freely or at
 *  a penance's price; turned = against the parent's own memory —
 *  they thank the killer, refuse the grudge, or, while the parent
 *  still lives, open the inside door against them. */
export type SlainChildPath = "undecided" | "hate" | "forgive" | "revenge" | "turned";

export interface SlainChildRecord {
  lineageId: string;
  name: string;
  parentId: string; // NpcId of the slain (or living) parent, "" if name-only
  parentName: string;
  killer: string; // "warden", an NpcId, or a description; "" while the parent lives
  path: SlainChildPath;
  bond: number; // 0..100 — how bound the child was to their parent
  cruelty: number; // 0..100 — how cruel the parent was, to them above all
  treatment: number; // -100..100 — how the killer has treated the house since
  decidedDay: number;
  penanceGold: number; // >0 when forgiveness has a stated price
  penanceDone: boolean;
  parentAlive: boolean;
  funeralHonored: boolean;
  funeralSeen: boolean;
  majority: boolean; // the growing-up re-decision has happened
  softDawns: number; // consecutive dawns of strong good treatment
  lastSupportDay: number;
  settled: boolean; // the account is closed (paid, spent, or ended)
}

export interface R13State {
  slain: Record<string, SlainChildRecord>;
  insideAlly: string; // lineageId of a child helping against their living parent
  chairKinSeededFor: string; // chair-holder id whose children have been seeded
}

/** Round twelve — a forgiveness favor a grudge-holder demands. Some
 *  are reasonable. Some are wild. Refusing has its own weather. */
export interface R12Favor {
  npc: NpcId;
  kind: "reasonable" | "wild";
  text: string;
  gold: number; // coin the favor costs to perform (0 = an errand, not a price)
  dueDay: number;
}

/** Round twelve — a ruin being arranged against the Warden by someone
 *  whose forgiveness was refused. It lands on its maker's schedule,
 *  and it is a contest of skill, not a certainty. */
export interface R12RuinPlot {
  npc: NpcId;
  kind: "spouse" | "family" | "fakenews" | "pet";
  dueDay: number;
}

/** Round twelve — a task an NPC brought to the Warden's door, with its
 *  own small story and its own reward. Petty to regicidal. */
export interface R12Task {
  id: string;
  giver: NpcId;
  title: string;
  story: string;
  kind: "errand" | "debt" | "theft" | "guard" | "message" | "hunt" | "assassination";
  targetName: string;
  rewardGold: number;
  rewardText: string;
  dueDay: number;
  stage: "offered" | "active";
}

/** Round twelve — a letter that arrived at the base. Kept in the Codex. */
export interface R12Letter {
  id: string;
  day: number;
  from: string;
  subject: string;
  body: string;
  read: boolean;
}

export interface R12State {
  protectionUntil: number; // dawn through which the base is warded (0 = unwarded)
  protectionTier: string; // "" | ward tier id last bought
  evilDays: number; // consecutive dawns the Warden's karma has sat at the deemed-evil depth
  deemedEvil: boolean; // the community's verdict, once spoken
  grudges: NpcId[]; // souls holding an active grudge against the Warden
  favor: R12Favor | null; // a forgiveness favor on the table
  ruinPlots: R12RuinPlot[]; // revenges being arranged, on their own clocks
  assassin: { target: NpcId; price: number; dueDay: number; plant: boolean } | null;
  plantDeadline: number; // dawn by which an undercover "assassin" must be dealt with
  tasks: R12Task[]; // tasks offered by the harbor's people (cap 4)
  taskDay: number; // day the last task was offered or settled (pacing)
  groupColor: string; // the crew's first color (hex)
  groupColor2: string; // the crew's second color (hex)
  groupMark: string; // insignia id (see round12 GROUP_MARKS)
  groupMotto: string; // the crew's words, if it has them
  aliasName: string; // the false name the Warden is walking under ("" = their own)
  aliasUntil: number; // dawn the alias holds through
  aliasBlown: boolean; // the alias has been recognized at least once
  sharkOwed: number; // what the loansharks are owed
  sharkPrincipal?: number; // principal still owed; owed - this is premium
  sharkDue: number; // dawn the shark's patience ends
  sharkStage: number; // collector escalation 0..3
  petKind: string; // "" | "dog" | "cat"
  petName: string;
  petLoyalty: number; // 0..100
  letters: R12Letter[]; // capped at 30, newest last
  scars: string[]; // permanent marks the body keeps (scar ids, see round12 SCARS)
  willHeir: string; // "" | "temple" | "crew" | npc id | "child:<id>"
  funerals: NpcId[]; // the newly dead awaiting a funeral rite
  blackmail: { npc: NpcId; demand: number; dueDay: number } | null;
  witnessPending: number; // witnessed deeds awaiting a report — or a sale
  hunterLevel: number; // 0 = no hunter; 1..3 = escalating pursuit
  hunterName: string;
  worldEvent: string; // "" | "plague" | "surge"
  worldEventUntil: number;
  lastHealth: number; // health at last dawn (scar tracking)
  lastDeathCount: number; // deaths at last dawn (funeral & will hooks)
  dreamsSeen: number;
  hospitalVisits: number;
  raidsDone: number;
  raidsSuffered: number;
  tipsSeen: string[]; // contextual tip ids already shown
  apprentice: Record<string, string>; // child id -> mentor npc id
  npcDeeds: Partial<Record<NpcId, number>>; // notable deeds — how the cast grows
  suddenSpared: number; // times the hospital or luck pulled the Warden back from a sudden end
}

/** The Hall of Wardens: finished Wardens, remembered in-world across
 *  every later run on this device — legends or warnings. */
export interface HallWardenEntry {
  name: string;
  classId: string | null;
  endingId: string; // an ending id, or "permadeath"
  day: number;
  karma: number;
  reputation: number;
  line: string; // one sentence the harbor tells about them
}

export interface SaveData {
  /** Save-format stamp (wave-1 integrity): absent = written before
   *  the stamp existed; writers now set 1. Readers branch on it
   *  instead of sniffing fields when a future migration needs to. */
  v?: number;
  /** Monotonic write sequence for this ledger: a save carrying an
   *  older sequence than the stored one is refused server-side, so
   *  a slow autosave can never overwrite a newer state. */
  seq?: number;
  /** The fallen Warden's run, kept while the death/Undertide road
   *  is being walked so a reload mid-climb loses nothing. Cleared
   *  when the road resolves (heir, ghost, new soul). */
  fallenRun?: GameState | null;
  run: GameState | null;
  endingsFound: string[]; // regular endings only, ever
  /** Wardens lost to Hardcore permadeath in this ledger. Optional so
   *  saves written before round three still parse. */
  playerDeaths?: PlayerDeathRecord[];
  /** Gallery records for found endings. The hidden ending earns a
   *  record only once it has actually been found — before that, it
   *  leaves no trace in the gallery at all. */
  endingRecords?: EndingRecord[];
  /** Runs finished in this ledger, endings and Hardcore deaths alike. */
  runsCompleted?: number;
  /** The hidden ending was found in this ledger. Until it is, the
   *  gallery shows nothing of it — no slot, no sealed page, nothing. */
  secretFound?: boolean;
  /** Feats (achievements) earned in this ledger. */
  feats?: string[];
  /** Round nine: achievements whose rewards this ledger has claimed.
   *  Earned minus claimed is the Honors badge — rewards waiting. */
  claimedFeats?: string[];
  /** Round nine: honor titles unlocked in this ledger (round9 ids).
   *  The worn one lives on the run (titleId). */
  honorTitles?: string[];
  /** Round nine: Codex lore pages unlocked in this ledger (round9 ids). */
  lorePages?: string[];
  /** Round nine: home/profile cosmetics unlocked in this ledger
   *  (round9 ids). The shown one lives on the run (cosmeticId). */
  cosmetics?: string[];
  /** Round eleven: the opening the last new Warden in this ledger began
   *  with. The next new game on this ledger never rolls it back-to-back —
   *  no two beginnings in a row, even by accident. */
  lastOpeningId?: string;
  /** Round twelve: the Hall of Wardens — every finished Warden on this
   *  device, remembered by later runs as legend or warning. Ledger-
   *  level, capped at 24, newest last. */
  hallOfWardens?: HallWardenEntry[];
  /** Round thirty-two: the Iron graves. When an Iron Warden dies,
   *  their key is cut here, and no save of that Warden from before
   *  the death — in this ledger or carried in by a code — can be
   *  loaded again. The harbor keeps the grave closed. */
  ironTombstones?: IronTombstone[];
  /** Round thirty-three: the Undertide roads of this ledger's dead —
   *  keyed by the dead Warden's key (name/class/past/seed), holding
   *  how many of the seven stages stand passed, so a soul's road
   *  survives the app closing between one dawn and the next. Iron
   *  Wardens are recorded here too — received into the Undertide's
   *  chronicle — but their road back stays sealed. */
  hellRoads?: Record<string, HellRoadRecord>;
  /** Round thirty-three: the seed of a Legacy Run — the last finished
   *  Warden on this ledger, remembered well enough for a descendant
   *  to carry the name, one heirloom, and the harbor's echo of them. */
  legacySeed?: LegacySeed | null;
}

/** One dead Warden's road through the Undertide, kept at ledger
 *  level while the death screen is open and after. */
export interface HellRoadRecord {
  name: string;
  classId: string | null;
  stage: number; // 0..7 stages passed
  karma: number;
  day: number; // the dawn they fell
  iron: boolean;
  returned: boolean; // they came back through the stages as a Ghost
}

/** What a finished run leaves behind for a Legacy Run: the name, the
 *  class, the earned epithet the harbor still speaks, one heirloom
 *  item, and the modest heat the bloodline starts under. */
export interface LegacySeed {
  name: string;
  classId: string | null;
  epithet: string;
  heirloomId: string;
  karma: number;
  reputation: number;
  generation: number; // how many Wardens deep this line already runs
}

/** One Iron grave: the dead Warden's key (name/class/past/seed, as
 *  `ironWardenKey` in round32.ts computes it), the day they fell,
 *  and the line the city recorded them by. */
export interface IronTombstone {
  key: string;
  name: string;
  day: number;
  epitaph: string;
}

export interface NpcInfo {
  id: NpcId;
  name: string;
  role: string;
  blurb: string;
  personality: string;
  backstory: string;
  villain?: "main" | "lieutenant";
  initials: string;
  color: string;
}

export const CAST: NpcInfo[] = [
  {
    id: "mara",
    name: "Mara Quill",
    role: "Captain of the Lantern Fleet",
    blurb:
      "Runs the smuggling barges that keep Vesskar fed when the Guild won't. Owes no one. Remembers everything.",
    personality:
      "Dry, funny, and fearless. Loyalty is earned in cargo and kept in blood; she laughs at funerals and pays her debts in storms.",
    backstory:
      "Born on a grain barge and raised by the river. When Mara was fourteen, the Guild hanged her father for smuggling fever medicine during the Fever Winter — medicine the Guild itself had priced beyond reach. She took his boat the same spring, renamed it for the lanterns smugglers hang to find each other in the dark, and built it into a fleet. Every captain in Vesskar has eaten because of her, and she has never once let the city forget it.",
    initials: "MQ",
    color: "#b4653a",
  },
  {
    id: "isolde",
    name: "Cmdr. Isolde Brandt",
    role: "Commander of the City Watch",
    blurb:
      "Sworn to the law of the harbor, unbought and unbent. Respects strength, despises chaos, never forgives a broken oath.",
    personality:
      "Exact, controlled, and quietly furious at a world that keeps proving the law is for sale. Her warmth exists — it is simply buried under drill and duty.",
    backstory:
      "Isolde's father was a Watch sergeant hanged for a bribe he never took, framed by a Guild factor whose name she learned at nineteen and has never spoken aloud. She joined the Watch to prove the law could be clean, rose by being incorruptible in a city that prices everything, and now commands it. She keeps her father's rope in a drawer. It is not sentiment. It is a list of one.",
    initials: "IB",
    color: "#5b7a99",
  },
  {
    id: "tomas",
    name: "Tomas Reyes",
    role: "Elder of the dock crews",
    blurb:
      "Thirty years on the cranes. The dock families follow his word like weather. Gentle voice, long memory.",
    personality:
      "Patient, warm, and immovable. He has buried too many friends to waste anger, so when Tomas finally speaks hard, whole crews go silent.",
    backstory:
      "Tomas came to the cranes at eleven, lost two fingers and a younger brother to a dropped load at twenty, and has run the dock crews by consent ever since — no title, no election, just thirty years of being the man who shows up. He buried dockers the Guild called expendable and kept their names in a book he reads on Bell Day. The crews would burn the harbor down at his word. He has spent a lifetime making sure he never has to give it.",
    initials: "TR",
    color: "#7a8b4f",
  },
  {
    id: "sella",
    name: "Sella Vane",
    role: "Factor of the Merchant Guild",
    blurb:
      "Keeps the Guild's ledgers and its secrets. Smiles like a contract. Every kindness she offers has a price written somewhere.",
    personality:
      "Charming, precise, and amused by almost everyone. She treats life as double-entry bookkeeping and is genuinely fond of people who can count.",
    backstory:
      "Sella was born in a counting-house above the Guild warehouse and sold her first secret at nine — the contents of her father's strongbox, traded for a tutor. The Guild raised her the way it raises interest: steadily, and for its own benefit. Now she keeps the ledgers no one else is allowed to read, which means she knows what every powerful person in Vesskar is worth, and what each of them is hiding. She considers this a form of public service. Hers.",
    initials: "SV",
    color: "#a5873c",
  },
  {
    id: "pip",
    name: "Pip",
    role: "Dock orphan, twelve years old",
    blurb:
      "Small, quick, and always hungry. The whole harbor knows the kid. What happens to Pip, the harbor takes personally.",
    personality:
      "Feral, funny, and brave past the point of sense. Pip trusts actions, never words, and keeps a mental ledger of every kindness and cruelty — just like the city does.",
    backstory:
      "Pip's mother died in the Fever Winter and Pip's father went down with a Guild grain ship that the Guild swore was seaworthy. Pip and sister Ana have lived since in a dockside garret, on errands, crusts, and theft small enough to survive. The whole harbor feeds the kid in passing and pretends not to. What happens to Pip is the harbor's truest weather vane: everyone watches it, and everyone takes it personally.",
    initials: "P",
    color: "#4f8b7a",
  },
  {
    id: "bram",
    name: "Bram Tiller",
    role: "Ferryman of the harbor crossing",
    blurb:
      "Poles the black ferry across the harbor mouth. Speaks slowly, charges strangely, and knows the name of everyone who ever drowned here.",
    personality:
      "Unhurried, gentle, and unsettling. Bram talks to the river like a relative and treats death as a timetable, not a tragedy.",
    backstory:
      "Bram's father was the old ferryman — the one who vanished the night the old Warden died, leaving the black ferry drifting and his pole still warm. Bram took up the pole at dawn without being asked, the way his family has for six generations, and has ferried the living, the dead, and the occasional cargo that is neither ever since. He charges one coin a crossing. He has never said what the coin is for, and his father never said either.",
    initials: "BT",
    color: "#54626e",
  },
  {
    id: "odessa",
    name: "Odessa Rill",
    role: "Keeper of the Great Bell",
    blurb:
      "Fourth generation of her family to keep the bell tower. Half-deaf from the bronze, and the only person in Vesskar who has heard the bell hum on its own.",
    personality:
      "Blunt, superstitious, and funny in a graveyard way. She trusts the bell more than any living person and says so to their faces.",
    backstory:
      "The Rills have kept the great bell since it was cast from the harbor's melted cannons two hundred years ago. Odessa lost the hearing in her left ear to it at sixteen and considers the trade fair. She oils the ropes, reads the weather in the bronze, and swears — on the record, to the council — that the bell hummed by itself the night the old Warden died, hours before anyone found the body. Nobody has decided whether she is the city's most honest witness or its most harmless madwoman.",
    initials: "OR",
    color: "#8a6d8f",
  },
  {
    id: "kasper",
    name: "Kasper Venn",
    role: "Keeper of the Night Market",
    blurb:
      "Runs the market that opens when the Guild's closes. If it exists in Vesskar, Kasper can get it; if it doesn't, give him a week.",
    personality:
      "Cheerful, slippery, and scrupulously honest about prices — and absolutely nothing else. He likes everyone, which in his trade is a weapon.",
    backstory:
      "Kasper was once a Guild factor with a promising future, until he forged one ledger too many — not to steal, he insists, but to erase the debts of Fever Winter widows before the Guild collected on their houses. The Guild erased him instead. He built the Night Market out of the harbor's leftovers: unlicensed stalls, unlisted cargo, unaskable questions. The Watch tolerates him because half their evidence comes from his stalls. The Guild tolerates him because the other half of theirs does too.",
    initials: "KV",
    color: "#946b2d",
  },
  {
    id: "yara",
    name: "Yara Flint",
    role: "Lieutenant of the City Watch",
    blurb:
      "Isolde's right hand and the Watch's fastest blade. Grew up on the dock rows she now polices, and hasn't forgotten a single name from either life.",
    personality:
      "Quick, loyal, and funny under pressure. Yara believes in the Watch the way Isolde believes in the law — completely, and with her whole chest.",
    backstory:
      "Yara grew up three streets from the crane rows, running with the same crews she now arrests, and joined the Watch at seventeen because Isolde Brandt once talked her out of a riot instead of charging into it. She rose fast and guards her commander's blind side like family. What she does not say at the Watch house: her younger brother runs with Joren Pike's hotheads, and every dock order she carries out, she reads twice — once as an officer, once as a sister.",
    initials: "YF",
    color: "#6d7f4e",
  },
  {
    id: "anselm",
    name: "Father Anselm",
    role: "Harbor chaplain and infirmary keeper",
    blurb:
      "Runs the dockside infirmary out of the old chapel. Has held more dying hands than the ferryman, and asks nothing of the gods in return.",
    personality:
      "Warm, tired, and unshockable. Anselm has heard every confession the harbor can produce and responds to all of them the same way: soup first, judgment never.",
    backstory:
      "Anselm was a soldier once, in a war up the coast that nobody in Vesskar names anymore. He came home with steady hands and a head full of screaming, and took vows in the harbor chapel because it was the only quiet room he could find. Twenty years on, his infirmary treats smugglers and watchmen on adjacent cots and his chapel bell answers the great bell on feast days. He believes the city is a body and every soul in it is somebody's blood. He acts accordingly, which makes him dangerous to anyone whose plans require disposable people.",
    initials: "FA",
    color: "#7d7461",
  },
  {
    id: "nessa",
    name: "Nessa Crowe",
    role: "Keeper of The Drowned Gull tavern",
    blurb:
      "Her tavern is neutral ground where smugglers, watchmen, and factors all drink — and everything said there reaches her ears first.",
    personality:
      "Sharp-tongued, generous, and nobody's fool. Nessa collects secrets the way other people collect bottles, and pours both with a steady hand.",
    backstory:
      "Nessa's husband borrowed from the Pale Ledger to refit his fishing boat; the boat came home and he didn't, and the Ledger came for the tavern next. She paid them off in coin, information, and years — she has never said in which proportions — and turned The Drowned Gull into the one room in Vesskar where every faction drinks in peace, because every faction owes her. She hears everything first. What she does with it is the harbor's favorite unsolved question.",
    initials: "NC",
    color: "#96604f",
  },
  {
    id: "joren",
    name: "Joren Pike",
    role: "Crane-runner and dock firebrand",
    blurb:
      "Nineteen, fearless, and convinced the crews should rule the docks outright. Tomas Reyes' grandson — and the old man's greatest worry.",
    personality:
      "Burning, brave, and certain. Joren has his grandfather's heart and none of his patience, and he mistakes that for an improvement.",
    backstory:
      "Joren grew up on his grandfather Tomas' stories of the years the Guild starved the docks into obedience, and drew the opposite lesson from them: not patience, but never again. He runs messages along the crane tops faster than anyone alive, organizes the young crews, and talks — increasingly loudly — about the day the docks stop asking. The Guild calls him a spark in a powder store. Tomas calls him 'the bill coming due for everything I didn't fix.' Both may be right.",
    initials: "JP",
    color: "#a34d3a",
  },
  {
    id: "ines",
    name: "Ines Marlowe",
    role: "Apothecary of the lower wards",
    blurb:
      "Guild-trained healer who walked out over medicine prices. Now compounds remedies in a plague-doctor's mask and treats anyone who knocks.",
    personality:
      "Clinical, dry, and ferociously kind underneath. Ines trusts fevers more than people — fevers, at least, break honestly.",
    backstory:
      "Ines was the Guild's prize apothecary, compounding the fever-bark and poppy syrup the whole harbor depends on, until the Fever Winter, when she watched factors triple the price of medicine while children burned two streets away. She walked out with her formulas in her head and her mask on her face, and set up in the lower wards where her prices are 'what you have.' The Guild has tried to buy her back four times. The mask, she says, is so the fever can't recognize her. Nobody believes that's the only reason.",
    initials: "IM",
    color: "#4e6e6a",
  },
  {
    id: "vex",
    name: "Vex Halloran",
    role: "The Creditor — master of the Pale Ledger",
    blurb:
      "Owns the debts of half of Vesskar through the Pale Ledger syndicate. Patient, courteous, and collecting. He does not want your money. He wants the harbor itself.",
    personality:
      "Soft-spoken, reasonable, and utterly without mercy. Vex speaks of people as accounts and ruin as arithmetic, and he is never, ever in a hurry.",
    villain: "main",
    backstory:
      "Vex Halloran was the old Warden's bookkeeper — the quiet man who watched three Wardens try mercy, law, and fear, and watched each one fail the harbor in a different way. His conclusion, reached over thirty years of other people's ledgers: Vesskar does not need a judge. It needs an owner. He built the Pale Ledger out of bought-up debts — widows' mortgages, crews' advances, the Guild's own paper — until half the city owed him and didn't know it. Now the old Warden is dead, the seal has changed hands, and Vex is simply waiting for the new Warden to become one more entry in his book. Everyone does, eventually. That's the point of the book.",
    initials: "VH",
    color: "#5a4a6e",
  },
  {
    id: "corin",
    name: "Corin Ash",
    role: "The Collector, Vex's right hand",
    blurb:
      "Former prize-fighter who now collects the Pale Ledger's debts in person. Polite about it. That is the frightening part.",
    personality:
      "Calm, courteous, and sad about it. Corin does terrible work with perfect manners and sends most of his pay somewhere he never talks about.",
    villain: "lieutenant",
    backstory:
      "Corin Ash fought twenty-nine prize bouts in the dock pits and lost the thirtieth on purpose, because the Pale Ledger held his marker and the Ledger always collects. Vex bought his debt and offered him a choice: be collected, or collect. He has been the Ledger's right hand for six years, breaking the harbor's fingers one account at a time — and quietly paying school fees for a sister in another port who believes he works on the cranes. He is the most dangerous man in Vesskar who wishes he were doing something else.",
    initials: "CA",
    color: "#6e4a4a",
  },
  {
    id: "lace",
    name: "The Widow Lace",
    role: "Information broker of the Veil Steps",
    blurb:
      "Sells secrets to every side and belongs to none. Nobody alive knows her real name — including, she claims, her.",
    personality:
      "Amused, theatrical, and three sentences ahead of every conversation. Lace treats the truth as a luxury good and prices it accordingly.",
    villain: "lieutenant",
    backstory:
      "Twenty years ago the Warden-before-last was found drowned at the Veil Steps, and his young widow vanished the same week — into the city's blind spots, where she has lived ever since as the Widow Lace, trading in the only currency that never devalues. She sells to the Guild, the Watch, the Fleet, and the Pale Ledger alike, and the one rule of her trade is famous: Lace never lies. She omits, she arranges, she lets you lie to yourself — but her facts are always, always good. It makes her the most trusted dangerous person in Vesskar.",
    initials: "WL",
    color: "#4a4a55",
  },
  {
    id: "ana",
    name: "Ana",
    role: "Rope-walk worker, sixteen — Pip's sister",
    blurb:
      "Works ten-hour days on the rope-walk so her little brother eats. Keeps a written list of every kindness the garret ever got, and intends to repay every line of it.",
    personality:
      "Steady, proud, and funny in the dry dockside way. Ana does not accept pity, discounts, or excuses — hers or anyone's. She trusts ledgers she can read: who showed up, who didn't.",
    backstory:
      "Ana was eleven when the Fever Winter took her mother and the Guild's 'seaworthy' ship took her father, and she made the arithmetic of the garret her own before her hands stopped being a child's. The rope-walk took her at twelve — small hands, quick knots — and she has out-worked grown men there for four years while raising Pip on crusts, stubbornness, and a list. The list is famous in the warrens, though she'd hate the word: every kindness recorded, every one being repaid in mended nets, carried water, watched children. Ana intends to die owing nobody anything. The harbor, which owes her a childhood, finds this unbearable and keeps trying to feed her brother.",
    initials: "A",
    color: "#5f7d5a",
  },
  {
    id: "fen",
    name: "Fenwick Aldo",
    role: "Fence and keeper of the cargo exchange — 'Fen' to anyone spending",
    blurb:
      "Runs the Market Quarter's cargo exchange and its quieter twin. Weighs every coin he takes, fronts bail for a fee and a promise, and has never once lost money on a Warden.",
    personality:
      "Jovial, exact, and entirely unsentimental about everything except his little brass scale. Fen believes every problem in Vesskar is a price that hasn't been said out loud yet — including loyalty, including mercy, including yours.",
    backstory:
      "Fenwick Aldo arrived in Vesskar with a brass scale, a forged Guild license, and a talent for knowing what a thing is worth to the person who needs it by Friday. The Guild caught the license in a year; by then he was too useful to hang and too liquid to jail, so they licensed him for real and have regretted it quarterly ever since. His exchange moves the harbor's cargo — grain, silk, salt, iron — and his back room moves everything else: bail fronted at dawn for a fee and a promise, questions bought, problems refinanced. Fen has a rule he tells every new Warden, free of charge: 'I never bet against the house, love. I just sell tickets.'",
    initials: "FA",
    color: "#8a6d3b",
  },
  {
    id: "verity",
    name: "Sister Verity Lorn",
    role: "Advocate of the Salt Cells — she argues for the condemned",
    blurb:
      "A Temple sister who spends her life in the cells the harbor forgets: carrying letters, hearing the condemned, and standing between prisoners and judges with nothing but a prayer book and a terrifying memory for precedent.",
    personality:
      "Gentle, immovable, and quietly furious at waste — of mercy most of all. Verity believes every person in a cell is a story the city hasn't finished reading, and she has the archivist's habit of remembering exactly what everyone said, forever.",
    backstory:
      "Verity Lorn was a Guild advocate's clerk — the one who wrote the petitions that freed the well-connected and filed the ones that didn't — until the Fever Winter, when she watched a debtor hang for a sum the Guild spent on candles. She took vows, took the Temple's grey, and took the one ministry nobody wanted: the Salt Cells. For eleven years she has been the prisoners' advocate — carrying their letters, feeding their families word, and standing in courtrooms saying the unfashionable thing in a voice like a closing door. The judges know her. The strict ones respect her. The condemned call her by a name she pretends not to like: Sister Verdict, because when she argues, sentences change.",
    initials: "VL",
    color: "#6e6250",
  },
  {
    id: "roan",
    name: "Roan Ibarra",
    role: "Keeper of the bounty board at the Drowned Gull",
    blurb:
      "Posts the harbor's bounties, pays them in bitten coins, and keeps the board honest. Bail-jumpers fear him; Nessa tolerates him; the desperate find him fair.",
    personality:
      "Laconic, dry, and fair to the point of superstition. Roan speaks in short sentences and pays in full, and considers both to be the same virtue. He has no opinion about your soul. He has several about your paperwork.",
    backstory:
      "Roan Ibarra was a bounty hunter for twenty years — the quiet kind, the kind who brought them back alive and fed, because dead men can't pay debts or learn anything. He took a crossbow bolt in the knee on the far shore in the course of other people's business, came home, and Nessa gave him the corner of the Gull and a board. Now he posts the harbor's wants: bail-jumpers, debt-runners, thieves, the occasional lost heirloom with a temper attached. Every coin he pays out, he bites first — an old habit with a sermon in it: so the next man trusts the coin, and the last man knows Roan checked. The board has never posted a Warden. Roan mentions this to every new Warden exactly once, pleasantly, like a weather report.",
    initials: "RI",
    color: "#7a5c48",
  },
  {
    id: "ivo",
    name: "Ivo",
    role: "The Eel — Lace's runner on the Veil Steps",
    blurb:
      "Nineteen, silent, and impossible to remember five minutes after he's gone. Carries the Widow Lace's messages and half the Steps' secrets, in a head nobody has ever managed to pick.",
    personality:
      "Watchful, amused, and loyal in the one direction that matters to him: toward the woman who pulled him out of the river. Ivo treats the whole city as a story he's been paid not to finish telling.",
    backstory:
      "Ivo went into the harbor at nine — pushed, fell, or jumped; the three accounts agree on nothing but the splash — and came out holding the Widow Lace's hand, in the one story about Lace that everyone on the Steps tells the same way. She fed him, taught him letters, listening, and the three kinds of silence, and by fifteen he was the fastest, quietest pair of feet on the Steps. He runs her messages, hears her corners, and has never once been caught, followed, or remembered accurately by anyone trying. The Watch has a file on him. It is four words long, in Yara's hand: 'The Eel. Good luck.'",
    initials: "I",
    color: "#55606e",
  },
  {
    id: "harrow",
    name: "Bartholomew Harrow",
    role: "Patriarch of the Merchant Guild — Sella's master, once",
    blurb:
      "Old, rich, and unafraid. Built the harbor's credit when the Warden was scraping hulls, and regards the seal the way a landlord regards weather: interesting, temporary.",
    personality:
      "Courteous, monumental, and entirely without doubt. Harrow speaks of the harbor as a garden he planted and the Warden as a season in it. The worst word in his language is 'insolvent' — and he does not only mean money.",
    backstory:
      "Bartholomew Harrow founded the Guild's credit system with a strongbox, a massacre of competitors conducted entirely in paperwork, and one rule he has never broken: a Harrow debt is always honored, in either direction. He raised Sella Vane the way the Guild raises everything — steadily, for its own benefit — and considers her his finest and most worrying work. Three Wardens have tried to break the Guild's hold on the harbor's bread and coin; Harrow outlived all three and sent flowers to two funerals. He is eighty-one, walks the Row at the same hour every day so factors can set their clocks, and is waiting — with genuine, grandfatherly interest — to see whether this Warden is a season or a climate.",
    initials: "BH",
    color: "#746a4f",
  },
  {
    id: "tammas",
    name: "Tammas Grey",
    role: "Lifer of the Salt Cells — nineteen years inside",
    blurb:
      "The cells' memory and unofficial mayor. Knows every stone that moves, every guard's price, and every escape that ever failed — and tends a garden that exists mostly in his description of it.",
    personality:
      "Dry, patient, and funny in the way of men who have had a long time to edit. Tammas treats freedom the way sailors treat weather: real, important, and not currently his concern. His concern is the yard, the men, and the beans.",
    backstory:
      "Tammas Grey was a crane-man on Tomas Reyes' crews — the other Tam, the loud one — until the night a Guild foreman shorted the crews' pay for the third time and Tammas settled the argument with a hook. The foreman lived three days. The court, in those years, was not Verity's court, and Tammas has been in the Salt Cells for nineteen years: long enough to become their memory, their mayor, and their escape archive. He knows the culvert, the tide, and the stone that sings hollow, and he gives the knowledge away in pieces, to men he judges, at prices he never explains. Three Wardens have offered to review his sentence. He has out-waited all three offers the way he out-waits everything: by gardening.",
    initials: "TG",
    color: "#5d6165",
  },
  {
    id: "rook",
    name: "Sable Rook",
    role: "The Pale Ledger's rising hand — Vex's heir, or replacement",
    blurb:
      "The Creditor's most dangerous investment: a collector who thinks like a founder. She is climbing the Ledger the way she climbs everything — by being the person the story is about.",
    personality:
      "Bright, funny, and hungry in a way that reads as charm until it doesn't. Rook keeps two sets of books in her head: what everyone owes the Ledger, and what the Ledger owes her. She intends to collect both.",
    backstory:
      "Sable Rook was a counting-house orphan the Ledger raised as an asset — quickest head for figures on the Row by fourteen, running her own book of small debts by seventeen, all of it under Vex Halloran's patient, watching eye. She concluded early what took Vex thirty years: the Ledger doesn't need an owner, it needs a story — and she has been busy becoming one. To a kind Warden she presents as the Knife, the alternative the harbor whispers about; to a ruthless one, the Climber, proof the Ledger rewards the strong; either way she rises on the Warden's weather like a kite on a storm. Vex knows. Vex is watching what his book does about it. It is the only entry in thirty years he has not been able to total.",
    initials: "SR",
    color: "#4f4356",
  },
  {
    id: "cassian",
    name: "Cassian Wren",
    role: "A quiet man — no office, no house, no errand anyone can name",
    blurb:
      "Soft-spoken, courteous, and present at an improbable number of the harbor's turning points — always just leaving, always just arrived. Neither friend nor foe. The Ledger fears him, which the Ledger would deny.",
    personality:
      "Gentle in manner, patient as deep water, and kind in the specific way of a man arranging flowers on a grave he dug. Cassian never raises his voice, never threatens, and never, ever lies — he has discovered that the truth, correctly placed, does more damage than any lie could. He wants only what is best for Cassian Wren, and he is playing a game so long that everyone else in it is a piece who believes they are a player.",
    backstory:
      "No one in Vesskar can say where Cassian Wren came from, and he has been here long enough that the question itself feels rude. He was noticed first during the Fever Winter, nineteen years ago, carrying soup to houses the Guild had written off — all of which, by spring, owed their recovery to people who owed him. He has no office and keeps no ledger anyone has seen, yet debts he has never claimed surface at exactly the moments they will do the most work, and men who refused him small kindnesses find their lives quietly rearranged by strangers. Vex Halloran — who fears nothing with a pulse — once ended a meeting early because Cassian had been seen in the street outside, doing nothing, at length. What Cassian tells the few he speaks with at any length is always the same shape: that Vesskar is a harbor built over a drowned one, that the bell was cast from cannons that had a previous owner, and that names — true names, written down — are the only cargo that never sinks. He collects them, in a small book, in the small exact hand his house has taught its sons for three generations. What the Codex's deeper pages hold — whose blood runs in that hand, what he took from his father's house and what he refused, and why the government that wants him silent cannot simply reach out and take him — is not written here. It is earned the way he would insist on: from paper, in order, by someone patient enough to assemble it. The harbor calls the wait between him and the government the standstill. He calls it, on the one occasion anyone heard him name it, 'the last courtesy my family is owed.'",
    initials: "CW",
    color: "#3d4a42",
  },
  {
    id: "mirela",
    name: "Mirela Quist",
    role: "Tide-reader of the Drowned Quarter — Bram's niece",
    blurb:
      "Reads the harbor's tides the way other people read letters, and keeps the Drowned Quarter's doors for the families who still live below the waterline. Bram Tiller's niece, and the only soul alive he argues with.",
    personality:
      "Blunt, funny in a drowning sort of way, and completely unimpressed by dry-land rank. Mirela trusts people who get their boots wet and no one else. She keeps her griefs the way her quarter keeps its houses: below the surface, in good repair.",
    backstory:
      "Mirela was born in the Drowned Quarter the year the lower sea-wall gave, in a house that has stood in six feet of harbor water every high tide since. Her mother — Bram Tiller's younger sister — taught her the tide tables before the alphabet, on the grounds that the tables would kill her faster. When the council voted to abandon the Quarter, Mirela stayed, along with forty families the minutes forgot to count. She ferries their children to school at low water, reads the tide bell for the Crier, and maintains, in a oilskin book, the names of everyone the harbor has drowned and everyone it has merely misplaced. Bram calls her the Quarter's Warden. She calls him an old man who charges the dead a coin and won't say why. They are both right, and it is the whole of their quarrel.",
    initials: "MQ",
    color: "#3f6b6e",
  },
  {
    id: "cato",
    name: "Cato Brand",
    role: "Keeper of the Harbor Board — contracts, bounties, and other people's errands",
    blurb:
      "Runs the board at the Harbor Post where every contract and bounty in Vesskar is nailed up, read aloud, and remembered. If work exists in this city, Cato has already priced it.",
    personality:
      "Cheerful, tireless, and honest in the way of a man whose whole business is other people's trust. Cato never lies about a job — the pay, the risk, or the poster's reputation — because a board that lies once is a board nobody reads twice.",
    backstory:
      "Cato Brand was a Guild runner who lost a leg to a crane chain at nineteen and discovered, from a hospital cot, that he knew more about who needed what done in Vesskar than any factor on the Row. The Harbor Board began as his cot-side notebook. It is now a wall of nailed paper at the Harbor Post, a second wall at the Drowned Gull, and a reputation so clean that even the Pale Ledger posts its public work there rather than be thought to hide it. Cato takes two percent of every completed contract and nothing from bounties but the posting fee, and he has turned down fortunes to keep it that way. 'A board is a promise the whole city makes to itself,' he says. 'I just hold the hammer.'",
    initials: "CB",
    color: "#8a6d3b",
  },
  {
    id: "nadia",
    name: "Nadia Ferro",
    role: "Pit-master of the Pits — keeper of the ladder",
    blurb:
      "Runs the dueling circuit under the Market Quarter: the ladder, the seasons, the purses, and the grudges. Every fighter in Vesskar owes Nadia a debt, a scar, or an apology.",
    personality:
      "Loud, warm, and utterly without mercy for excuses. Nadia loves fighters the way priests love sinners — professionally and completely. She remembers every bout she has ever called and will tell you yours, round by round, whether you ask or not.",
    backstory:
      "Nadia Ferro fought forty-one bouts in the Pits before a dockhand named Tomas Reyes carried her out of the circle on the night her knee went, and she has run the place ever since with the zeal of a woman paying a debt to the building. She rebuilt the ladder after the old pit-master sold rankings for bribes, burned the false book in the circle in front of both Watch and Ledger witnesses, and hung the ashes in a jar over the gate: THE LADDER IS THE LADDER. Fighters rise by winning. Rivals hold grudges in the open, where she can tax them. The Pits are the one room in Vesskar where a docker's son and a factor's daughter meet as exact equals, and Nadia guards that equality like a religion — her own.",
    initials: "NF",
    color: "#96424a",
  },
  {
    id: "sef",
    name: "Sef Auric",
    role: "Auctioneer of the night sales — the Gilded Hammer",
    blurb:
      "Runs the black-market auction nights out of a drowned chapel and three other rooms he won't name. If it was stolen, cursed, framed, or priceless, it has crossed Sef's block — or it will.",
    personality:
      "Silken, amused, and scrupulous in the one way that matters to him: the bid is sacred. Sef will sell you a rope to hang yourself and describe its provenance honestly while he does it. What you cannot buy from him is a rigged hammer. He has killed the market twice rather than allow it.",
    backstory:
      "Nobody knows where Sef Auric learned the hammer. He arrived in Vesskar eleven years ago with a gavel of black oak, a voice trained somewhere with better acoustics, and a letter of introduction addressed to a man who had been dead for six years — which the man's widow honored, to the harbor's lasting bewilderment. His night sales move the harbor's shadow wealth: salvage, curios, confiscated luxuries, and things the Undertide's shore gives up that no daylight market will touch. Sef pays his informants well, guarantees every lot is exactly what he calls it — no more, and, he is careful to add, no less — and keeps one rule above the money: nothing is sold at his block that was taken from a grave in the Drowned Quarter. 'The tide lends,' he says. 'It does not give. I am not the man who confuses the two in public.'",
    initials: "SA",
    color: "#6e5636",
  },
  {
    id: "runa",
    name: "Runa Halloway",
    role: "Census-clerk of the Registry — keeper of the count",
    blurb:
      "Keeps the Registry's count of the living, the dead, and the recently ambiguous. Judge Petra Halloway's younger sister, and the only clerk in Vesskar who has ever told the Ledger its own number and been right.",
    personality:
      "Dry, precise, and quietly rebellious in the way of a woman who knows exactly where every body is filed. Runa believes the count is sacred: a city that miscounts its people will eventually misplace them. She is funny about it exactly once a year, on Census Day, and the office speaks of it for months.",
    backstory:
      "Runa Halloway grew up in a Watch house where her elder sister Petra read law at the table and their father read the wanted book, and Runa — the overlooked middle child — read the Registry's discarded returns and found, at thirteen, three living people the city had buried on paper. She has kept the count ever since. The Registry gives her its hardest books: the Drowned Quarter's drowned-and-returned, the Salt Cells' long guests, the harbor's dead who walk back into the census with explanations the forms have no box for. When the Pale Ledger tried to buy a copy of her count, she sent them an invoice for the full price of the truth, itemized, and framed the refusal. Her sister the judge pretends not to be proud. Her sister the judge is not a good pretender.",
    initials: "RH",
    color: "#5d6e46",
  },
];

export const FACTION_NAMES: Record<FactionId, string> = {
  guild: "The Merchant Guild",
  watch: "The City Watch",
  docks: "The Dock Crews",
  ledger: "The Pale Ledger",
  temple: "The Bell Temple",
};

/** Who resents whom: when one faction rises fast, its rival slips. */
export const FACTION_RIVALS: Record<FactionId, FactionId[]> = {
  guild: ["docks"],
  docks: ["guild"],
  watch: ["ledger"],
  ledger: ["watch", "temple"],
  temple: ["ledger"],
};

export interface InjuryDef {
  name: string;
  desc: string;
  powerPenalty: number;
}

/** Lingering wounds. They lower your effective Power until treated or
 *  healed with time and rest — getting hurt matters past one scene. */
export const INJURIES: Record<string, InjuryDef> = {
  wrenched_arm: {
    name: "Wrenched arm",
    desc: "Your sword arm hangs wrong. Power counts 8 less until it mends.",
    powerPenalty: 8,
  },
  cracked_ribs: {
    name: "Cracked ribs",
    desc: "Every deep breath is a negotiation. Power counts 5 less, and rest heals you only half as well.",
    powerPenalty: 5,
  },
  gashed_leg: {
    name: "Gashed leg",
    desc: "You move like a man the harbor can catch. Power counts 4 less.",
    powerPenalty: 4,
  },
  harbor_fever: {
    name: "Harbor fever",
    desc: "The grain-deck sickness, in you. You lose 5 Health at each dawn until it breaks or is treated.",
    powerPenalty: 3,
  },
};

export interface BuffDef {
  name: string;
  desc: string;
  duration: number; // decisions
}

/** Food and tonic effects from the market — real, timed advantages. */
export const BUFFS: Record<string, BuffDef> = {
  well_fed: {
    name: "Well-fed",
    desc: "A real meal in you: fatigue builds at half speed and you mend +3 Health per decision.",
    duration: 4,
  },
  tonic_steadied: {
    name: "Tonic-steadied",
    desc: "Ines' tonic hums in your blood: trouble costs you 20% less Health and Gold.",
    duration: 3,
  },
  second_sight: {
    name: "Second Sight",
    desc: "Lantern-oil of the deep in your eyes: you see trouble coming — it costs you 25% less when it lands.",
    duration: 6,
  },
  gilded_tongue: {
    name: "Gilded Tongue",
    desc: "Your words land like coin for a while: better prices buying and selling, everywhere.",
    duration: 6,
  },
  iron_blood: {
    name: "Iron Blood",
    desc: "Whatever the Button Woman put in that soup: healing finds you faster, +10 to every mend.",
    duration: 5,
  },
  bright_blessing: {
    name: "Bright Blessing",
    desc: "A good soul of the Bright Shore dreamed you well: trouble costs you 15% less while it rides, and every mend finds +5 more of you.",
    duration: 8,
  },
};

export function injuryPowerPenalty(s: GameState): number {
  return s.injuries.reduce(
    (sum, inj) => sum + (INJURIES[inj.id]?.powerPenalty ?? 0),
    0,
  );
}

/** The Power the world actually feels from you right now. */
export function effectivePower(s: GameState): number {
  return Math.max(0, s.power - injuryPowerPenalty(s));
}

export function loyaltyLabel(v: number): string {
  if (v >= 75) return "Sworn";
  if (v >= 55) return "Steady";
  if (v >= 35) return "Tested";
  if (v >= 20) return "Wavering";
  return "Breaking";
}

export function relationshipLabel(v: number): string {
  if (v >= 70) return "Devoted";
  if (v >= 40) return "Loyal ally";
  if (v >= 15) return "Warm";
  if (v > -15) return "Unwritten";
  if (v > -40) return "Cold";
  if (v > -70) return "Hostile";
  return "Sworn enemy";
}

/** Round eight — how a soul actually *feels* about the Warden, which
 *  is never only the regard number: a person can fear you and hate
 *  you, respect you and dislike you, adore you and still be afraid.
 *  The stance is derived from regard, dread, respect, and (for the
 *  sworn) loyalty — and it moves as those move, which is to say it
 *  moves with everything the Warden does. */
export type StanceKind =
  | "adores"
  | "likes"
  | "respects"
  | "fears"
  | "fears_and_hates"
  | "hates"
  | "contempt"
  | "wary"
  | "neutral";

export function stanceOf(
  s: GameState,
  npcId: NpcId,
): { kind: StanceKind; label: string; text: string } {
  const info = CAST.find((c) => c.id === npcId);
  const first = info ? info.name.split(" ")[0]! : "They";
  if (s.dead.includes(npcId)) {
    return { kind: "neutral", label: "Gone", text: "The dead hold no stance. The living hold it for them." };
  }
  const r = s.relationships[npcId] ?? 0;
  const d = s.dread[npcId] ?? 0;
  const resp = s.respect[npcId] ?? 0;
  const loy = s.allies.includes(npcId) ? (s.loyalty[npcId] ?? 50) : null;
  if (d >= 55 && r <= -35)
    return { kind: "fears_and_hates", label: "Fears and hates you", text: `${first} is afraid of you — and hates you for making them afraid. That is the most dangerous feeling in Vesskar: it waits, and it plans.` };
  if (r <= -55)
    return { kind: "hates", label: "Hates you", text: `${first} hates you plainly and without decoration. Given a clean chance and a quiet room, they would use both.` };
  if (d >= 55)
    return { kind: "fears", label: "Fears you", text: `${first} fears you — doors open before you reach them, and close very carefully behind you. Fear obeys. Fear also remembers being afraid.` };
  if (r >= 60 && d < 30)
    return { kind: "adores", label: loy !== null && loy >= 70 ? "Devoted to you" : "Adores you", text: `${first} would follow you into weather other people pray against. Adoration is a kind of armor — and a kind of debt.` };
  if (resp >= 55 && r < 25)
    return { kind: "respects", label: "Respects you", text: `${first} respects you the way professionals respect each other: without warmth, without illusion, and without ever underestimating you again.` };
  if (r >= 25)
    return { kind: "likes", label: "Likes you", text: `${first} likes you — genuinely, in the unguarded way that costs people in this city. It is worth more than it looks, and it can be spent.` };
  if (r <= -30 && d < 30 && resp < 25)
    return { kind: "contempt", label: "Holds you in contempt", text: `${first} doesn't fear you and doesn't hate you — they think *less* of you, which in Vesskar can wound deeper and last longer than either.` };
  if (d >= 30 || r <= -15)
    return { kind: "wary", label: "Wary of you", text: `${first} keeps a careful distance and a careful count of the exits when you're near. Wariness is a door not yet closed.` };
  return { kind: "neutral", label: "Keeps their own counsel", text: `${first} has not decided what you are yet. The harbor is full of people waiting to see which way the Warden's weather settles.` };
}

export function karmaLabel(k: number): string {
  if (k >= 60) return "Merciful";
  if (k >= 25) return "Kind";
  if (k > -25) return "Pragmatic";
  if (k > -60) return "Hard";
  return "Ruthless";
}

export function reputationLabel(r: number): string {
  if (r >= 75) return "Beloved";
  if (r >= 55) return "Respected";
  if (r >= 35) return "Known";
  if (r >= 15) return "Suspect";
  return "Despised";
}

export function healthLabel(h: number): string {
  if (h >= 80) return "Healthy";
  if (h >= 55) return "A little hurt";
  if (h >= 30) return "Hurt";
  if (h >= 10) return "Badly hurt";
  if (h >= 1) return "Critical";
  return "Down";
}

export function wantedLabel(heat: number): string {
  if (heat >= 75) return "Hunted";
  if (heat >= 50) return "Wanted";
  if (heat >= 25) return "Noticed";
  return "Unremarked";
}

const STARTING_RELATIONSHIPS: Record<NpcId, number> = {
  mara: 5,
  isolde: 0,
  tomas: 10,
  sella: 0,
  pip: 0,
  bram: 0,
  odessa: 0,
  kasper: 0,
  yara: 0,
  anselm: 5,
  nessa: 5,
  joren: 0,
  ines: 0,
  vex: -10,
  corin: -10,
  lace: 0,
  ana: 5,
  fen: 0,
  verity: 5,
  roan: 0,
  ivo: -5,
  harrow: -5,
  tammas: 0,
  rook: -10,
  cassian: 0,
  mirela: 0,
  cato: 0,
  nadia: 0,
  sef: 0,
  runa: 0,
};

/** Version 38 design law: nobody starts pre-labeled friend or foe.
 *  Every seed sits inside the neutral band (-10..+10); warmth and
 *  cold beyond that are earned in play. The why-lines say, in the
 *  harbor's own terms, why a soul starts a shade warm or cool —
 *  a reason, never a verdict. */
export const STARTING_REGARD: Readonly<Record<NpcId, number>> = STARTING_RELATIONSHIPS;
export const STARTING_REGARD_WHY: Partial<Record<NpcId, string>> = {
  mara: "Mara keeps the harbor's books and gives a new seal the benefit of the doubt — until the numbers say otherwise.",
  tomas: "Tomas greets every new Warden like a neighbor first and a question second.",
  anselm: "Anselm's infirmary door is open to whoever holds the seal; the warmth is for the office, earned by the person later.",
  nessa: "Nessa sizes up new Wardens with a smile that costs her nothing and promises nothing.",
  ana: "Ana has buried one Warden already; she is polite to the next one on principle.",
  verity: "Verity prints the truth about Wardens, so she starts courteous and watches.",
  vex: "Vex collects debts for the Pale Ledger, and a new Warden is a new name in somebody's book — she starts cool because the Ledger starts cool.",
  corin: "Corin answers to harder masters than you; a new seal is an unknown quantity in his arithmetic.",
  ivo: "Ivo trusts slowly and prices everyone; a stranger with a seal gets the stranger's rate.",
  harrow: "Harrow has seen Wardens come and go; he withholds judgment the way he withholds everything.",
  rook: "Rook is climbing the same ladder you just stepped onto, so she starts measuring, not welcoming.",
};


// ============================================================
// TIDES & THE CALENDAR — the harbor's clock and year (Version 38:
// one definition, in the base module, so every system that prints
// a tide or calendar percentage rolls exactly that percentage).
//
// The year: 112 dawns — four seasons of 28 days. Calendar feasts
// fall once per 28-day season. Personal aging runs faster than
// the calendar (story compression, by design): souls age half a
// year per dawn, children two dawns per year of age. The calendar
// year governs seasons and feasts; it was never the aging clock.
// ============================================================

export type TideId = "low" | "rising" | "high" | "falling";

export interface TideDef {
  id: TideId;
  name: string;
  text: string;
  /** Scavenge modifier at tidal spots, in percentage points —
   *  printed wherever the tide is charged, and rolled as printed. */
  scavengePct: number;
  /** Travel-risk modifier, in percentage points. */
  travelPct: number;
  streetsOpen: boolean;
}

export const TIDES: Record<TideId, TideDef> = {
  low: {
    id: "low",
    name: "Low water",
    text: "The mud is out: wrecks, doors, and the Quarter's whole second city stand open.",
    scavengePct: 15,
    travelPct: -4,
    streetsOpen: true,
  },
  rising: {
    id: "rising",
    name: "The flood (rising)",
    text: "The water is coming back in, ankle by stair by street. Work fast or swim home.",
    scavengePct: 0,
    travelPct: 0,
    streetsOpen: true,
  },
  high: {
    id: "high",
    name: "High water",
    text: "The Drowned Quarter is a lake with rooftops. Crossings are by boat, and the streets belong to the tide.",
    scavengePct: -20,
    travelPct: 6,
    streetsOpen: false,
  },
  falling: {
    id: "falling",
    name: "The ebb (falling)",
    text: "The water is leaving, and leaving things behind it. The Quarter drains like a held breath let go.",
    scavengePct: 8,
    travelPct: -2,
    streetsOpen: true,
  },
};

const TIDE_ORDER: TideId[] = ["low", "rising", "high", "falling"];

/** One full turn of the water per day: the day's four phases are
 *  always four different tides, and the starting tide advances by
 *  one each dawn, the way real water keeps its own counsel. */
export function tideAt(day: number, phase: number): TideDef {
  const idx = (((day - 1 + phase) % 4) + 4) % 4;
  return TIDES[TIDE_ORDER[idx]!]!;
}

export const tideNow = (s: GameState): TideDef => tideAt(s.day, s.phase);

export function tideTable(day: number): { phase: string; tide: TideDef }[] {
  const names = ["Dawn", "Day", "Dusk", "Night"];
  return names.map((phase, i) => ({ phase, tide: tideAt(day, i) }));
}

export interface CalendarDef {
  id: string;
  name: string;
  text: string;
  seasonDay: number;
  days: number;
  /** Travel-risk modifier while it runs, percentage points. */
  travelPct: number;
  /** Tidal scavenge modifier while it runs, percentage points. */
  scavengePct: number;
}

export const CALENDAR: CalendarDef[] = [
  {
    id: "census_day",
    name: "Census Day",
    text: "The Registry counts the harbor — every soul, every house, every boat. Runa Halloway's clerks walk the districts with the great book. The count is sacred, and the harbor behaves like it: heat is audited (+3 if your heat stands at 40 or more, −3 if it stands below), names are checked at every corner (+2 travel risk), and a Warden's karma is read against the record in the open.",
    seasonDay: 4,
    days: 1,
    travelPct: 2,
    scavengePct: 0,
  },
  {
    id: "storm_week",
    name: "Storm Week",
    text: "The autumn storms come in off the sea for three days: travel is dear (+8 travel risk), scavenging the tidal spots is rich (+10 to find) and dangerous, and the Drowned Quarter surges — Mirela's bell rings the water warnings and the Quarter rides it out the way it always has, in boats and on roofs.",
    seasonDay: 11,
    days: 3,
    travelPct: 8,
    scavengePct: 10,
  },
  {
    id: "harbor_day",
    name: "Harbor Day",
    text: "The harbor's own holiday: the cranes rest, the bell rings the full changes at noon, the Pits run an exhibition ladder, and every house in Vesskar pretends, for one day, to be one house. The streets are kind (−3 travel risk). Debts are not collected on Harbor Day — bank and shark alike wait for tomorrow. Grudges, officially, are collected as usual.",
    seasonDay: 18,
    days: 1,
    travelPct: -3,
    scavengePct: 0,
  },
  {
    id: "low_water_fair",
    name: "The Fair of the Low Water",
    text: "The Drowned Quarter's festival, held on the year's lowest tides: stalls on the exposed mud, races across the flats, and the sunken market's doors standing open in the daylight for once (+12 to find at tidal spots). The whole harbor comes down to walk the drowned streets dry-shod and remember whose city it also is.",
    seasonDay: 25,
    days: 1,
    travelPct: 0,
    scavengePct: 12,
  },
];

export function calendarOn(day: number): CalendarDef | null {
  const seasonDay = (((day - 1) % 28) + 28) % 28 + 1;
  for (const def of CALENDAR) {
    if (seasonDay >= def.seasonDay && seasonDay < def.seasonDay + def.days) return def;
  }
  return null;
}

export function calendarUpcoming(day: number): { def: CalendarDef; inDays: number } | null {
  for (let ahead = 1; ahead <= 7; ahead++) {
    const ev = calendarOn(day + ahead);
    if (ev && calendarOn(day + ahead - 1)?.id !== ev.id) return { def: ev, inDays: ahead };
  }
  return null;
}

export function initialState(): GameState {
  return {
    sceneId: "arrival",
    reputation: 50,
    karma: 0,
    power: 20,
    wealth: 30,
    health: 100,
    gold: 40,
    relationships: { ...STARTING_RELATIONSHIPS },
    factions: { guild: 45, watch: 50, docks: 55, ledger: 20, temple: 45 },
    flags: [],
    chronicle: [],
    worldNotes: ["The old Warden is dead. The harbor waits to see what kind of Warden you will be."],
    decisions: 0,
    playerClass: null,
    skillPoints: 1,
    skills: [],
    allies: [],
    allyMissions: [],
    inventory: {},
    quests: {},
    pendingEvent: null,
    recentEvents: [],
    notices: [],
    day: 1,
    phase: 1,
    fatigue: 0,
    injuries: [],
    buffs: [],
    loyalty: {},
    dead: [],
    deaths: [],
    questDue: {},
    wardenName: "",
    past: null,
    difficulty: "normal",
    heat: 0,
    district: "docks",
    base: { level: 0, stash: {} },
    weather: "clear",
    journal: [],
    stats: { goldEarned: 0, goldSpent: 0, goldBaseline: 40, helped: 0, harmed: 0, betrayals: 0 },
    rivalPower: 12,
    trackedQuest: null,
    trackedQuests: [],
    talks: {},
    lastTalkDay: {},
    visited: ["docks"],
    customBuild: null,
    pastText: "",
    record: [],
    sentence: 0,
    arrestPending: false,
    schemes: 0,
    bail: 0,
    bailDenied: false,
    onBail: false,
    bailBy: "",
    bailDebt: 0,
    crewName: "",
    cargo: {},
    detailsFound: [],
    merchantSeen: {},
    workDone: {},
    gamblesDone: {},
    tradesMade: 0,
    clan: [],
    rankScore: 0,
    warDay: 0,
    warsWon: 0,
    warsLost: 0,
    control: [],
    partnerId: "",
    partnerName: "",
    partnerDay: 0,
    married: false,
    expecting: null,
    children: [],
    familyActs: {},
    familyName: "",
    generation: 1,
    heirOf: "",
    lineage: [],
    businesses: [],
    villainId: "vex",
    villainReigns: [
      {
        holder: "vex",
        name: "Vex Halloran",
        title: "The Creditor",
        fromDay: 1,
        toDay: 0,
        how: "Built the Pale Ledger out of other people's worst years, one signature at a time.",
      },
    ],
    path: null,
    pathDay: 0,
    freeMode: false,
    cassianDeals: 0,
    identity: { skin: "", heritage: "", gender: "", orientation: "", languages: [] },
    dread: {},
    respect: {},
    news: [],
    bank: { savings: 0, loan: 0, loanPrincipal: 0, loanDueDay: 0, defaulted: false },
    contingencies: [],
    hits: [],
    revengeDue: [],
    kin: [],
    shadow: { clues: [], confronted: false },
    heist: null,
    castAges: {},
    castSick: {},
    wardenAge: 30,
    partnerMood: 20,
    partnerStrayed: false,
    lastHomeDay: 1,
    undertakings: {},
    worldMark: { deaths: 0, reigns: 1, children: 0, businesses: 0, record: 0 },
    perks: [],
    titleId: "",
    cosmeticId: "",
    seed: "",
    openingId: "",
    harborMood: "",
    detourId: "",
    detourSlot: "",
    eventBias: [],
    r12: defaultR12(),
    r13: defaultR13(),
    r14: defaultR14(),
    r15: defaultR15(),
    r16: defaultR16(),
    r17: defaultR17(),
    r18: defaultR18(),
    r20: defaultR20(),
    r24: defaultR24(),
    r27: defaultR27(),
    r29: defaultR29(),
    r30: defaultR30(),
    r31: defaultR31(),
    r32: defaultR32(),
    r33: defaultR33(),
    r34: defaultR34(),
  };
}

export function defaultR29(): R29State {
  return {
    growth: {},
    growthLevel: 0,
    trainedDay: {},
    enchants: {},
    gems: {},
    hallWon: 0,
    hallLost: 0,
    biggestWin: 0,
    streak: 0,
    book: [],
    bookDay: 0,
    bouts: [],
    hallDebt: 0,
    hallDebtDue: 0,
    hallDebtStage: 0,
    palmDay: 0,
    regularDay: 0,
    interludesSeen: [],
    lastInterludeDay: 0,
    favors: {},
    inbox: [],
    roles: {},
    props: {},
    projects: {},
    monument: "",
    staff: [],
    feverDistrict: "",
    feverUntil: 0,
    crisis: null,
    rumor: null,
    circuitTier: 0,
    circuitWins: 0,
    heirloom: null,
    marriageSeen: false,
    outingDay: {},
    deaths: [],
    parentDeath: null,
    investigateDay: 0,
  };
}

function normalizeR29(raw: unknown): R29State {
  const d = defaultR29();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R29State>;
  const num = (v: unknown, fb: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fb;
  const rec = (v: unknown): Record<string, number> => {
    if (!v || typeof v !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === "number" && Number.isFinite(val)) out[k] = val;
    }
    return out;
  };
  const enchants: R29State["enchants"] = {};
  if (r.enchants && typeof r.enchants === "object") {
    for (const [k, val] of Object.entries(r.enchants)) {
      if (val && typeof val === "object") {
        const e = val as { school?: unknown; tier?: unknown; cursed?: unknown };
        enchants[k] = {
          school: typeof e.school === "string" ? e.school : "",
          tier: Math.max(0, Math.min(3, Math.floor(num(e.tier, 0)))),
          cursed: e.cursed === true,
        };
      }
    }
  }
  const gems: Record<string, string> = {};
  if (r.gems && typeof r.gems === "object") {
    for (const [k, val] of Object.entries(r.gems)) {
      if (typeof val === "string" && val) gems[k] = val;
    }
  }
  const book: R29Bet[] = Array.isArray(r.book)
    ? r.book
        .filter((b): b is R29Bet => !!b && typeof b === "object")
        .map((b) => ({
          id: typeof b.id === "string" ? b.id : "",
          day: num(b.day, 0),
          kind: typeof b.kind === "string" ? b.kind : "bout",
          label: typeof b.label === "string" ? b.label : "",
          pick: typeof b.pick === "string" ? b.pick : "",
          stake: Math.max(0, num(b.stake, 0)),
          odds: Math.max(1, num(b.odds, 1)),
          pWin: Math.max(0.01, Math.min(0.99, num(b.pWin, 0.5))),
          settleDay: num(b.settleDay, 0),
          status: b.status === "won" || b.status === "lost" ? b.status : "open",
          note: typeof b.note === "string" ? b.note : "",
        }))
        .slice(-40)
    : [];
  const bouts: R29Bout[] = Array.isArray(r.bouts)
    ? r.bouts
        .filter((b): b is R29Bout => !!b && typeof b === "object")
        .map((b) => ({
          a: typeof b.a === "string" ? b.a : "",
          b: typeof b.b === "string" ? b.b : "",
          aId: typeof b.aId === "string" ? b.aId : "",
          pA: Math.max(0.05, Math.min(0.95, num(b.pA, 0.5))),
        }))
        .slice(0, 4)
    : [];
  return {
    growth: rec(r.growth),
    growthLevel: Math.max(0, Math.floor(num(r.growthLevel, 0))),
    trainedDay: rec(r.trainedDay),
    enchants,
    gems,
    hallWon: Math.max(0, num(r.hallWon, 0)),
    hallLost: Math.max(0, num(r.hallLost, 0)),
    biggestWin: Math.max(0, num(r.biggestWin, 0)),
    streak: Math.max(-99, Math.min(99, Math.floor(num(r.streak, 0)))),
    book,
    bookDay: Math.max(0, Math.floor(num(r.bookDay, 0))),
    bouts,
    hallDebt: Math.max(0, num(r.hallDebt, 0)),
    hallDebtDue: Math.max(0, Math.floor(num(r.hallDebtDue, 0))),
    hallDebtStage: Math.max(0, Math.min(2, Math.floor(num(r.hallDebtStage, 0)))),
    palmDay: Math.max(0, Math.floor(num(r.palmDay, 0))),
    regularDay: Math.max(0, Math.floor(num(r.regularDay, 0))),
    interludesSeen: Array.isArray(r.interludesSeen)
      ? r.interludesSeen.filter((x): x is string => typeof x === "string").slice(0, 60)
      : [],
    lastInterludeDay: Math.max(0, Math.floor(num(r.lastInterludeDay, 0))),
    favors: rec(r.favors),
    inbox: Array.isArray(r.inbox)
      ? r.inbox
          .filter((l): l is R29Letter => !!l && typeof l === "object")
          .map((l) => ({
            id: typeof l.id === "string" ? l.id : "",
            day: num(l.day, 0),
            from: typeof l.from === "string" ? l.from : "",
            kind: typeof l.kind === "string" ? l.kind : "word",
            text: typeof l.text === "string" ? l.text : "",
            answered: typeof l.answered === "string" ? l.answered : "",
          }))
          .slice(-12)
      : [],
    roles:
      r.roles && typeof r.roles === "object"
        ? Object.fromEntries(
            Object.entries(r.roles).filter(
              (e): e is [string, string] => typeof e[1] === "string",
            ),
          )
        : {},
    props:
      r.props && typeof r.props === "object"
        ? Object.fromEntries(
            Object.entries(r.props).map(([k, v]) => [
              k,
              {
                tenant: !!(v as { tenant?: unknown })?.tenant,
                drama: num((v as { drama?: unknown })?.drama, 0),
              },
            ]),
          )
        : {},
    projects: rec(r.projects),
    monument: typeof r.monument === "string" ? r.monument : "",
    staff: Array.isArray(r.staff)
      ? r.staff.filter((x): x is string => typeof x === "string").slice(0, 4)
      : [],
    feverDistrict: typeof r.feverDistrict === "string" ? r.feverDistrict : "",
    feverUntil: Math.max(0, Math.floor(num(r.feverUntil, 0))),
    crisis:
      r.crisis && typeof r.crisis === "object"
        ? {
            kind: typeof r.crisis.kind === "string" ? r.crisis.kind : "",
            district: typeof r.crisis.district === "string" ? r.crisis.district : "",
            day: num(r.crisis.day, 0),
          }
        : null,
    rumor:
      r.rumor && typeof r.rumor === "object"
        ? {
            topic: typeof r.rumor.topic === "string" ? r.rumor.topic : "",
            day: num(r.rumor.day, 0),
            stage: Math.max(0, Math.floor(num(r.rumor.stage, 0))),
          }
        : null,
    circuitTier: Math.max(0, Math.min(3, Math.floor(num(r.circuitTier, 0)))),
    circuitWins: Math.max(0, Math.floor(num(r.circuitWins, 0))),
    heirloom:
      r.heirloom && typeof r.heirloom === "object"
        ? {
            itemId: typeof r.heirloom.itemId === "string" ? r.heirloom.itemId : "",
            name: typeof r.heirloom.name === "string" ? r.heirloom.name : "",
            history: typeof r.heirloom.history === "string" ? r.heirloom.history : "",
            holder: typeof r.heirloom.holder === "string" ? r.heirloom.holder : "",
          }
        : null,
    marriageSeen: r.marriageSeen === true,
    outingDay: rec(r.outingDay),
    deaths: (Array.isArray(r.deaths) ? r.deaths : [])
      .filter((x): x is R29Death => !!x && typeof x === "object")
      .map((x) => ({
        whoId: typeof x.whoId === "string" ? x.whoId : "",
        who: typeof x.who === "string" ? x.who : "",
        day: num(x.day, 0),
        believed: typeof x.believed === "string" ? x.believed : "",
        causeShort: typeof x.causeShort === "string" ? x.causeShort : "",
        truth: typeof x.truth === "string" ? x.truth : "",
        violent: x.violent === true,
        ballad: x.ballad === true,
        investigated: x.investigated === true,
        relation: typeof x.relation === "string" ? x.relation : "parent",
      }))
      .slice(-40),
    parentDeath:
      r.parentDeath && typeof r.parentDeath === "object"
        ? {
            whoId: typeof r.parentDeath.whoId === "string" ? r.parentDeath.whoId : "warden",
            who: typeof r.parentDeath.who === "string" ? r.parentDeath.who : "",
            day: num(r.parentDeath.day, 0),
            believed: typeof r.parentDeath.believed === "string" ? r.parentDeath.believed : "",
            causeShort: typeof r.parentDeath.causeShort === "string" ? r.parentDeath.causeShort : "",
            truth: typeof r.parentDeath.truth === "string" ? r.parentDeath.truth : "",
            violent: r.parentDeath.violent === true,
            ballad: r.parentDeath.ballad === true,
            investigated: r.parentDeath.investigated === true,
            relation: typeof r.parentDeath.relation === "string" ? r.parentDeath.relation : "parent",
          }
        : null,
    investigateDay: Math.max(0, Math.floor(num(r.investigateDay, 0))),
  };
}

export function defaultR27(): R27State {
  return {
    arcs: {},
    arcEnd: {},
    arcDay: {},
    ambitions: {},
    ambitionEnd: {},
    secretsKnown: [],
    secretsUsed: {},
    routinesKnown: [],
    routineAskDay: 0,
    lettersOut: [],
    bellPending: false,
    bellBeats: [],
    bellHonoredId: "",
    bellShamedId: "",
    bellYears: [],
    lastGatherDay: 0,
    gatherings: 0,
    apprentice: null,
    apprenticeEnd: "",
  };
}

function normalizeR27(raw: unknown): R27State {
  const d = defaultR27();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R27State>;
  const strList = (v: unknown, cap: number): string[] =>
    Array.isArray(v)
      ? [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0, cap)
      : [];
  const numRec = (v: unknown, cap: number): Record<string, number> => {
    if (!v || typeof v !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === "number" && Number.isFinite(val)) out[k.slice(0, 40)] = val;
      if (Object.keys(out).length >= cap) break;
    }
    return out;
  };
  const strRec = (v: unknown, cap: number): Record<string, string> => {
    if (!v || typeof v !== "object") return {};
    const out: Record<string, string> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === "string") out[k.slice(0, 40)] = val.slice(0, 40);
      if (Object.keys(out).length >= cap) break;
    }
    return out;
  };
  const ap = r.apprentice;
  return {
    arcs: numRec(r.arcs, 40),
    arcEnd: strRec(r.arcEnd, 40),
    arcDay: numRec(r.arcDay, 40),
    ambitions: numRec(r.ambitions, 30),
    ambitionEnd: strRec(r.ambitionEnd, 30),
    secretsKnown: strList(r.secretsKnown, 30),
    secretsUsed: strRec(r.secretsUsed, 30),
    routinesKnown: strList(r.routinesKnown, 30),
    routineAskDay: typeof r.routineAskDay === "number" ? Math.max(0, Math.floor(r.routineAskDay)) : 0,
    lettersOut: Array.isArray(r.lettersOut)
      ? r.lettersOut
          .filter(
            (l): l is R27Letter =>
              !!l && typeof l === "object" && typeof l.to === "string" && typeof l.words === "string",
          )
          .map((l) => ({
            id: typeof l.id === "string" ? l.id.slice(0, 40) : "",
            day: typeof l.day === "number" ? Math.floor(l.day) : 1,
            to: l.to.slice(0, 20),
            kind: typeof l.kind === "string" ? l.kind.slice(0, 20) : "word",
            words: l.words.slice(0, 600),
            deliveredDay: typeof l.deliveredDay === "number" ? Math.floor(l.deliveredDay) : 0,
            reply: typeof l.reply === "string" ? l.reply.slice(0, 1200) : "",
            replyDay: typeof l.replyDay === "number" ? Math.floor(l.replyDay) : 0,
            paid: typeof l.paid === "number" ? Math.floor(l.paid) : 0,
          }))
          .slice(-30)
      : [],
    bellPending: r.bellPending === true,
    bellBeats: strList(r.bellBeats, 10),
    bellHonoredId: typeof r.bellHonoredId === "string" ? r.bellHonoredId.slice(0, 20) : "",
    bellShamedId: typeof r.bellShamedId === "string" ? r.bellShamedId.slice(0, 20) : "",
    bellYears: Array.isArray(r.bellYears)
      ? r.bellYears
          .filter(
            (y): y is R27BellYear =>
              !!y && typeof y === "object" && typeof y.note === "string",
          )
          .map((y) => ({
            year: typeof y.year === "number" ? Math.floor(y.year) : 1,
            day: typeof y.day === "number" ? Math.floor(y.day) : 1,
            honored: typeof y.honored === "string" ? y.honored.slice(0, 20) : "",
            shamed: typeof y.shamed === "string" ? y.shamed.slice(0, 20) : "",
            note: y.note.slice(0, 400),
          }))
          .slice(-12)
      : [],
    lastGatherDay: typeof r.lastGatherDay === "number" ? Math.max(0, Math.floor(r.lastGatherDay)) : 0,
    gatherings: typeof r.gatherings === "number" ? Math.max(0, Math.floor(r.gatherings)) : 0,
    apprentice:
      ap && typeof ap === "object" && typeof ap.npcId === "string"
        ? {
            npcId: ap.npcId.slice(0, 20),
            startedDay: typeof ap.startedDay === "number" ? Math.floor(ap.startedDay) : 1,
            lessons: typeof ap.lessons === "number" ? Math.max(0, Math.floor(ap.lessons)) : 0,
            lastLessonDay: typeof ap.lastLessonDay === "number" ? Math.floor(ap.lastLessonDay) : 0,
            lastTaskDay: typeof ap.lastTaskDay === "number" ? Math.floor(ap.lastTaskDay) : 0,
            taskDue: typeof ap.taskDue === "number" ? Math.floor(ap.taskDue) : 0,
            taskId: typeof ap.taskId === "string" ? ap.taskId.slice(0, 30) : "",
            style: typeof ap.style === "string" ? ap.style.slice(0, 20) : "",
            road: typeof ap.road === "string" ? ap.road.slice(0, 20) : "",
          }
        : null,
    apprenticeEnd: typeof r.apprenticeEnd === "string" ? r.apprenticeEnd.slice(0, 30) : "",
  };
}

export function defaultR24(): R24State {
  return {
    money: [],
    pinsPeople: [],
    pinsQuests: [],
    dogWith: false,
    dogFedDay: 0,
    councilDay: 0,
    councilDone: [],
    lastSleepSpot: "",
    lastSleepDay: 0,
    crafted: [],
  };
}

function normalizeR24(raw: unknown): R24State {
  const d = defaultR24();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R24State>;
  const strList = (v: unknown, cap: number): string[] =>
    Array.isArray(v)
      ? [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0, cap)
      : [];
  return {
    money: Array.isArray(r.money)
      ? r.money
          .filter(
            (m): m is { day: number; cat: string; amt: number } =>
              !!m && typeof m === "object" && typeof m.amt === "number" && typeof m.cat === "string",
          )
          .map((m) => ({
            day: typeof m.day === "number" ? Math.floor(m.day) : 1,
            cat: m.cat.slice(0, 40),
            amt: Math.round(m.amt),
          }))
          .slice(-120)
      : [],
    pinsPeople: strList(r.pinsPeople, 25),
    pinsQuests: strList(r.pinsQuests, 20),
    dogWith: r.dogWith === true,
    dogFedDay: typeof r.dogFedDay === "number" ? Math.max(0, Math.floor(r.dogFedDay)) : 0,
    councilDay: typeof r.councilDay === "number" ? Math.max(0, Math.floor(r.councilDay)) : 0,
    councilDone: strList(r.councilDone, 60),
    lastSleepSpot: typeof r.lastSleepSpot === "string" ? r.lastSleepSpot.slice(0, 30) : "",
    lastSleepDay: typeof r.lastSleepDay === "number" ? Math.max(0, Math.floor(r.lastSleepDay)) : 0,
    crafted: strList(r.crafted, 40),
  };
}

/** Round twenty-four: the same notice must never stack on itself.
 *  A repeated identical notice within the stack (the courtship line
 *  printing four times in one card was the reported case) collapses
 *  to a single copy — at write time in the app's persist path, and
 *  again here on load, so existing saves clean themselves up. */
export function dedupeNotices(notices: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of notices) {
    if (typeof n !== "string" || n.length === 0) continue;
    if (seen.has(n)) continue;
    seen.add(n);
    out.push(n);
    if (out.length >= 5) break;
  }
  return out;
}

/** Round twenty-eight: the recording layer never writes the same
 *  entry twice. Three sightings in one real run — a Bell Day deed
 *  entered in the chronicle twice back to back, the same piece of
 *  harbor word stacked twice at the head of the notes, and the
 *  Chapter 2 journal page written again when the story re-entered
 *  the chapter's first scene on a later day — all came from single
 *  moments being recorded a second time. The guards below collapse
 *  only exact repeats: a chronicle entry identical in every field
 *  to the one directly before it, a world note or news item already
 *  standing in the list word for word, a journal page whose title
 *  and text already stand in the book. Anything that differs by so
 *  much as a word is a different entry and is kept. Applied at write
 *  time in the app's persist path and again here on load, so saves
 *  written before this law clean themselves up. */
export function dedupeChronicle(entries: ChronicleEntry[]): ChronicleEntry[] {
  const out: ChronicleEntry[] = [];
  for (const e of entries) {
    if (!e || typeof e !== "object") continue;
    const prev = out[out.length - 1];
    if (
      prev &&
      prev.chapter === e.chapter &&
      prev.sceneTitle === e.sceneTitle &&
      prev.action === e.action &&
      prev.outcome === e.outcome &&
      prev.freeform === e.freeform
    ) {
      continue;
    }
    out.push(e);
  }
  return out;
}

export function dedupeWorldNotes(notes: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of notes) {
    if (typeof n !== "string" || n.length === 0) continue;
    if (seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

export function dedupeJournal(entries: JournalEntry[]): JournalEntry[] {
  const seen = new Set<string>();
  const out: JournalEntry[] = [];
  for (const j of entries) {
    if (!j || typeof j.text !== "string") continue;
    const key = `${j.title}\n${j.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(j);
  }
  return out;
}

export function dedupeNews(items: NewsItem[]): NewsItem[] {
  const out: NewsItem[] = [];
  for (const n of items) {
    if (!n || typeof n !== "object") continue;
    const prev = out[out.length - 1];
    if (
      prev &&
      prev.day === n.day &&
      prev.headline === n.headline &&
      prev.body === n.body
    ) {
      continue;
    }
    out.push(n);
  }
  return out;
}

/** Fill in fields added after a save was written, so older runs keep
 *  playing instead of breaking. */
const fin = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const clampFin = (v: unknown, lo: number, hi: number, fallback: number) =>
  fin(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
/** A record of counts (inventory, stash, cargo): plain object only,
 *  no prototype keys, finite positive whole quantities. */
export function cleanCountRecord(v: unknown): Record<string, number> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (fin(val) && val > 0) out[k.slice(0, 60)] = Math.min(9999, Math.floor(val));
  }
  return out;
}

export function normalizeRun(input: GameState): GameState {
  const base = initialState();
  // A run that isn't even an object (corrupt/truncated/tampered)
  // heals to the fresh-run shape rather than throwing and taking
  // the whole ledger down with it.
  const s: GameState =
    input && typeof input === "object" && !Array.isArray(input)
      ? input
      : base;
  const relationships = { ...base.relationships };
  if (s.relationships && typeof s.relationships === "object") {
    for (const c of CAST) {
      const v = s.relationships[c.id];
      if (fin(v)) relationships[c.id] = Math.min(100, Math.max(-100, v));
    }
  }
  const factions = { ...base.factions };
  if (s.factions && typeof s.factions === "object") {
    for (const f of Object.keys(base.factions) as FactionId[]) {
      factions[f] = clampFin(s.factions[f], 0, 100, base.factions[f]);
    }
  }
  const deadList: NpcId[] = Array.isArray(s.dead)
    ? [...new Set(s.dead.filter((d) => CAST.some((c) => c.id === d)))]
    : [];
  const healed: GameState = {
    ...base,
    ...s,
    relationships,
    factions,
    // Core fields are validated, not passed through: a bent value
    // (string, null, out of range) heals to the engine's range or
    // the fresh-run value — never into the living game.
    sceneId: typeof s.sceneId === "string" && s.sceneId ? s.sceneId : "arrival",
    reputation: clampFin(s.reputation, 0, 100, base.reputation),
    karma: clampFin(s.karma, -100, 100, 0),
    power: clampFin(s.power, 0, 100, base.power),
    wealth: clampFin(s.wealth, 0, 100, base.wealth),
    decisions: fin(s.decisions) ? Math.max(0, Math.floor(s.decisions)) : 0,
    flags: Array.isArray(s.flags)
      ? [...new Set(s.flags.filter((f): f is string => typeof f === "string"))].slice(-1200)
      : [],
    chronicle: dedupeChronicle(
      (Array.isArray(s.chronicle) ? s.chronicle : []).filter(
        (e) => e && typeof e === "object" && typeof e.action === "string" && typeof e.outcome === "string",
      ),
    ).slice(-300),
    worldNotes: dedupeWorldNotes(
      Array.isArray(s.worldNotes) ? s.worldNotes : base.worldNotes,
    ).slice(0, 60),
    // A saved living run never legitimately sits at health <= 0
    // (settle runs before every persist), so the floor is 1.
    health: clampFin(s.health, 1, 100, 100),
    gold: fin(s.gold) ? Math.max(0, Math.floor(s.gold)) : 40,
    playerClass: typeof s.playerClass === "string" ? s.playerClass : null,
    skillPoints: fin(s.skillPoints) ? Math.max(0, Math.floor(s.skillPoints)) : 0,
    skills: Array.isArray(s.skills)
      ? [...new Set(s.skills.filter((x): x is string => typeof x === "string"))]
      : [],
    allies: Array.isArray(s.allies)
      ? [...new Set(s.allies.filter((a) => CAST.some((c) => c.id === a) && !deadList.includes(a)))].slice(0, 2)
      : [],
    allyMissions: Array.isArray(s.allyMissions)
      ? s.allyMissions.filter((m) => m && typeof m === "object" && CAST.some((c) => c.id === m.npcId))
      : [],
    inventory: cleanCountRecord(s.inventory),
    quests:
      s.quests && typeof s.quests === "object" && !Array.isArray(s.quests)
        ? Object.fromEntries(
            Object.entries(s.quests).filter(
              (e): e is [string, "active" | "done" | "failed"] =>
                e[1] === "active" || e[1] === "done" || e[1] === "failed",
            ),
          )
        : {},
    pendingEvent: typeof s.pendingEvent === "string" ? s.pendingEvent : null,
    recentEvents: Array.isArray(s.recentEvents)
      ? s.recentEvents.filter((e): e is string => typeof e === "string").slice(-20)
      : [],
    notices: dedupeNotices(Array.isArray(s.notices) ? s.notices : []),
    day: fin(s.day) && s.day >= 1 ? Math.floor(s.day) : 1,
    phase: fin(s.phase) ? Math.min(3, Math.max(0, Math.floor(s.phase))) : 1,
    fatigue: clampFin(s.fatigue, 0, 100, 0),
    injuries: Array.isArray(s.injuries)
      ? s.injuries.filter((i) => i && INJURIES[i.id])
      : [],
    buffs: Array.isArray(s.buffs) ? s.buffs.filter((b) => b && BUFFS[b.id]) : [],
    loyalty:
      s.loyalty && typeof s.loyalty === "object"
        ? Object.fromEntries(
            Object.entries(s.loyalty)
              .filter(([k, v]) => CAST.some((c) => c.id === k) && fin(v))
              .map(([k, v]) => [k, clampFin(v, 0, 100, 50)]),
          )
        : {},
    dead: deadList,
    deaths: Array.isArray(s.deaths)
      ? s.deaths
          .filter((d) => d && typeof d === "object" && CAST.some((c) => c.id === d.npcId))
          .slice(-40)
      : [],
    questDue:
      s.questDue && typeof s.questDue === "object"
        ? Object.fromEntries(
            Object.entries(s.questDue).filter((e) => fin(e[1])),
          )
        : {},
    wardenName: typeof s.wardenName === "string" ? s.wardenName.slice(0, 40) : "",
    past: typeof s.past === "string" ? s.past : null,
    difficulty:
      s.difficulty === "story" || s.difficulty === "hardcore"
        ? s.difficulty
        : "normal",
    heat: clampFin(s.heat, 0, 100, 0),
    district: typeof s.district === "string" ? s.district : "docks",
    base:
      s.base && typeof s.base === "object"
        ? {
            level:
              typeof s.base.level === "number"
                ? Math.min(3, Math.max(0, Math.floor(s.base.level)))
                : 0,
            stash: cleanCountRecord(s.base.stash),
          }
        : { level: 0, stash: {} },
    weather: typeof s.weather === "string" ? s.weather : "clear",
    journal: dedupeJournal(
      Array.isArray(s.journal)
        ? s.journal.filter((j) => j && typeof j.text === "string")
        : [],
    ).slice(-40),
    stats: {
      goldEarned:
        fin(s.stats?.goldEarned) ? Math.max(0, Math.floor(s.stats.goldEarned)) : 0,
      goldSpent:
        fin(s.stats?.goldSpent) ? Math.max(0, Math.floor(s.stats.goldSpent)) : 0,
      helped: fin(s.stats?.helped) ? Math.max(0, Math.floor(s.stats.helped)) : 0,
      harmed: fin(s.stats?.harmed) ? Math.max(0, Math.floor(s.stats.harmed)) : 0,
      betrayals:
        fin(s.stats?.betrayals) ? Math.max(0, Math.floor(s.stats.betrayals)) : 0,
      ...(fin(s.stats?.goldBaseline)
        ? { goldBaseline: Math.floor(s.stats.goldBaseline) }
        : {}),
      ...(fin(s.stats?.goldFlowEarned)
        ? { goldFlowEarned: Math.max(0, Math.floor(s.stats.goldFlowEarned)) }
        : {}),
      ...(fin(s.stats?.goldFlowSpent)
        ? { goldFlowSpent: Math.max(0, Math.floor(s.stats.goldFlowSpent)) }
        : {}),
    },
    rivalPower: clampFin(s.rivalPower, 0, 100, 12),
    trackedQuest: typeof s.trackedQuest === "string" ? s.trackedQuest : null,
    trackedQuests: (() => {
      const raw = Array.isArray(s.trackedQuests)
        ? s.trackedQuests.filter((v): v is string => typeof v === "string")
        : [];
      const list = [...new Set(raw)].slice(0, 5);
      // A pre-round-21 save's single pin becomes its first tracked quest.
      if (list.length === 0 && typeof s.trackedQuest === "string") {
        list.push(s.trackedQuest);
      }
      return list;
    })(),
    talks:
      s.talks && typeof s.talks === "object"
        ? Object.fromEntries(Object.entries(s.talks).filter((e) => fin(e[1])))
        : {},
    lastTalkDay:
      s.lastTalkDay && typeof s.lastTalkDay === "object"
        ? Object.fromEntries(Object.entries(s.lastTalkDay).filter((e) => fin(e[1])))
        : {},
    visited: Array.isArray(s.visited)
      ? s.visited.filter((v) => typeof v === "string")
      : ["docks"],
    customBuild:
      s.customBuild &&
      typeof s.customBuild === "object" &&
      typeof s.customBuild.name === "string" &&
      s.customBuild.points &&
      typeof s.customBuild.points === "object"
        ? {
            name: s.customBuild.name.slice(0, 40),
            points: {
              power: numOr(s.customBuild.points.power, 0),
              wealth: numOr(s.customBuild.points.wealth, 0),
              reputation: numOr(s.customBuild.points.reputation, 0),
              karma: numOr(s.customBuild.points.karma, 0),
              gold: numOr(s.customBuild.points.gold, 0),
            },
            skills: Array.isArray(s.customBuild.skills)
              ? s.customBuild.skills.filter((x): x is string => typeof x === "string")
              : [],
            schools: Array.isArray(s.customBuild.schools)
              ? s.customBuild.schools.filter((x): x is string => typeof x === "string")
              : [],
          }
        : null,
    pastText: typeof s.pastText === "string" ? s.pastText.slice(0, 300) : "",
    record: Array.isArray(s.record)
      ? s.record
          .filter(
            (r): r is RecordEntry =>
              !!r && typeof r === "object" && typeof r.text === "string",
          )
          .slice(-60)
      : [],
    sentence:
      typeof s.sentence === "number"
        ? s.sentence >= 9000
          ? 9999 // round thirty: a life sentence keeps its sentinel
          : Math.min(30, Math.max(0, Math.floor(s.sentence)))
        : 0,
    // Trial-pending and serving are mutually exclusive states; a
    // sentence on the books wins, the stale arrest flag clears.
    arrestPending: s.arrestPending === true && !(fin(s.sentence) && s.sentence > 0),
    schemes:
      typeof s.schemes === "number"
        ? Math.min(10, Math.max(0, Math.floor(s.schemes)))
        : 0,
    bail:
      typeof s.bail === "number" && s.bail > 0 ? Math.floor(s.bail) : 0,
    bailDenied: s.bailDenied === true,
    onBail: s.onBail === true,
    bailBy: typeof s.bailBy === "string" ? s.bailBy.slice(0, 24) : "",
    bailDebt:
      typeof s.bailDebt === "number" && s.bailDebt > 0
        ? Math.floor(s.bailDebt)
        : 0,
    crewName: typeof s.crewName === "string" ? s.crewName.slice(0, 40) : "",
    cargo:
      s.cargo && typeof s.cargo === "object"
        ? Object.fromEntries(
            Object.entries(s.cargo).filter(
              (e): e is [string, number] =>
                typeof e[1] === "number" && Number.isFinite(e[1]) && e[1] > 0,
            ).map(([k, v]) => [k, Math.floor(v)]),
          )
        : {},
    detailsFound: Array.isArray(s.detailsFound)
      ? [...new Set(s.detailsFound.filter((d): d is string => typeof d === "string"))]
      : [],
    merchantSeen:
      s.merchantSeen && typeof s.merchantSeen === "object"
        ? Object.fromEntries(Object.entries(s.merchantSeen).filter((e) => fin(e[1])))
        : {},
    workDone:
      s.workDone && typeof s.workDone === "object"
        ? Object.fromEntries(Object.entries(s.workDone).filter((e) => fin(e[1])))
        : {},
    gamblesDone:
      s.gamblesDone && typeof s.gamblesDone === "object"
        ? Object.fromEntries(Object.entries(s.gamblesDone).filter((e) => fin(e[1])))
        : {},
    tradesMade:
      typeof s.tradesMade === "number" && s.tradesMade > 0
        ? Math.floor(s.tradesMade)
        : 0,
    clan: Array.isArray(s.clan)
      ? [...new Set(s.clan.filter(
          (id): id is NpcId =>
            typeof id === "string" && CAST.some((c) => c.id === id) && !deadList.includes(id),
        ))]
      : [],
    rankScore:
      typeof s.rankScore === "number" && s.rankScore > 0
        ? Math.floor(s.rankScore)
        : 0,
    warDay: typeof s.warDay === "number" && s.warDay > 0 ? Math.floor(s.warDay) : 0,
    warsWon:
      typeof s.warsWon === "number" && s.warsWon > 0 ? Math.floor(s.warsWon) : 0,
    warsLost:
      typeof s.warsLost === "number" && s.warsLost > 0
        ? Math.floor(s.warsLost)
        : 0,
    control: Array.isArray(s.control)
      ? s.control.filter((d): d is string => typeof d === "string")
      : [],
    partnerId:
      typeof s.partnerId === "string" &&
      (s.partnerId === "" || s.partnerId.startsWith("gen:") || CAST.some((c) => c.id === s.partnerId))
        ? s.partnerId.slice(0, 40)
        : "",
    partnerName:
      typeof s.partnerName === "string" ? s.partnerName.slice(0, 60) : "",
    partnerDay:
      typeof s.partnerDay === "number" && s.partnerDay > 0
        ? Math.floor(s.partnerDay)
        : 0,
    married:
      s.married === true &&
      typeof s.partnerId === "string" &&
      (s.partnerId.startsWith("gen:") || CAST.some((c) => c.id === s.partnerId)),
    expecting:
      s.expecting && typeof s.expecting === "object" && typeof s.expecting.dueDay === "number"
        ? {
            dueDay: Math.max(1, Math.floor(s.expecting.dueDay)),
            ...(s.expecting.adopted === true ? { adopted: true } : {}),
          }
        : null,
    children: Array.isArray(s.children)
      ? s.children
          .filter(
            (c): c is ChildState =>
              !!c && typeof c === "object" && typeof c.id === "string",
          )
          .filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
          .slice(0, 10)
          .map((c) => ({
            id: c.id.slice(0, 24),
            name: typeof c.name === "string" ? c.name.slice(0, 40) : "",
            otherParent:
              typeof c.otherParent === "string" ? c.otherParent.slice(0, 40) : "",
            bornDay: Math.min(fin(s.day) ? Math.floor(s.day) : 1, Math.max(1, Math.floor(numOr(c.bornDay, 1)))),
            ageYears: Math.min(80, Math.max(0, numOr(c.ageYears, 0))),
            traits: Array.isArray(c.traits)
              ? c.traits.filter((t): t is string => typeof t === "string").slice(0, 8)
              : [],
            regard: Math.min(100, Math.max(-100, numOr(c.regard, 20))),
            loyalty: Math.min(100, Math.max(0, numOr(c.loyalty, 50))),
            alive: c.alive !== false,
            movedOut: c.movedOut === true,
            lazy: c.lazy === true,
            occupation:
              typeof c.occupation === "string" ? c.occupation.slice(0, 60) : "",
            faction: typeof c.faction === "string" ? c.faction.slice(0, 24) : "",
            partnerName:
              typeof c.partnerName === "string" ? c.partnerName.slice(0, 60) : "",
            ...(c.adopted === true ? { adopted: true } : {}),
            surname: typeof c.surname === "string" ? c.surname.slice(0, 40) : "",
            childrenCount: Math.min(12, Math.max(0, numOr(c.childrenCount, 0))),
            turned:
              c.turned === "protector" || c.turned === "grudge" || c.turned === "settled"
                ? c.turned
                : "",
          }))
      : [],
    familyActs:
      s.familyActs && typeof s.familyActs === "object"
        ? Object.fromEntries(Object.entries(s.familyActs).filter((e) => fin(e[1])))
        : {},
    familyName:
      typeof s.familyName === "string" ? s.familyName.slice(0, 32) : "",
    generation:
      typeof s.generation === "number" && s.generation >= 1
        ? Math.min(12, Math.floor(s.generation))
        : 1,
    heirOf: typeof s.heirOf === "string" ? s.heirOf.slice(0, 60) : "",
    lineage: Array.isArray(s.lineage)
      ? s.lineage
          .filter(
            (l): l is LineageEntry =>
              !!l && typeof l === "object" && typeof l.name === "string",
          )
          .slice(-160)
      : [],
    businesses: Array.isArray(s.businesses)
      ? s.businesses
          .filter(
            (b): b is BusinessState =>
              !!b && typeof b === "object" && typeof b.id === "string" &&
              typeof b.trade === "string",
          )
          .slice(0, 3)
      : [],
    villainId:
      s.villainId === "warden" || CAST.some((c) => c.id === s.villainId)
        ? (s.villainId as string)
        : "vex",
    villainReigns: Array.isArray(s.villainReigns)
      ? s.villainReigns
          .filter(
            (r): r is VillainReign =>
              !!r && typeof r === "object" && typeof r.holder === "string",
          )
          .slice(-12)
      : base.villainReigns,
    path:
      s.path === "good" || s.path === "evil" || s.path === "neutral"
        ? s.path
        : null,
    pathDay:
      typeof s.pathDay === "number" && s.pathDay > 0 ? Math.floor(s.pathDay) : 0,
    freeMode: s.freeMode === true,
    cassianDeals:
      typeof s.cassianDeals === "number" && s.cassianDeals > 0
        ? Math.min(20, Math.floor(s.cassianDeals))
        : 0,
    identity:
      s.identity && typeof s.identity === "object"
        ? {
            skin: typeof s.identity.skin === "string" ? s.identity.skin.slice(0, 60) : "",
            heritage: typeof s.identity.heritage === "string" ? s.identity.heritage.slice(0, 60) : "",
            gender: typeof s.identity.gender === "string" ? s.identity.gender.slice(0, 40) : "",
            orientation: typeof s.identity.orientation === "string" ? s.identity.orientation.slice(0, 40) : "",
            languages: Array.isArray(s.identity.languages)
              ? s.identity.languages.filter((l): l is string => typeof l === "string").slice(0, 6)
              : [],
          }
        : { skin: "", heritage: "", gender: "", orientation: "", languages: [] },
    dread:
      s.dread && typeof s.dread === "object"
        ? Object.fromEntries(
            Object.entries(s.dread).filter(
              (e): e is [string, number] => typeof e[1] === "number",
            ).map(([k, v]) => [k, Math.min(100, Math.max(0, v))]),
          )
        : {},
    respect:
      s.respect && typeof s.respect === "object"
        ? Object.fromEntries(
            Object.entries(s.respect).filter(
              (e): e is [string, number] => typeof e[1] === "number",
            ).map(([k, v]) => [k, Math.min(100, Math.max(0, v))]),
          )
        : {},
    news: Array.isArray(s.news)
      ? dedupeNews(
          s.news.filter(
            (n): n is NewsItem =>
              !!n && typeof n === "object" && typeof n.headline === "string",
          ),
        ).slice(-40)
      : [],
    bank: (() => {
      if (!s.bank || typeof s.bank !== "object")
        return { savings: 0, loan: 0, loanPrincipal: 0, loanDueDay: 0, defaulted: false };
      const loan = Math.max(0, Math.floor(numOr(s.bank.loan, 0)));
      // Older saves did not separate principal from interest. Anchor
      // principal at the outstanding balance rather than inventing a
      // premium for dawns already past; new interest is exact.
      const loanPrincipal = Math.min(
        loan,
        Math.max(0, Math.floor(numOr(s.bank.loanPrincipal, loan))),
      );
      return {
        savings: Math.max(0, Math.floor(numOr(s.bank.savings, 0))),
        loan,
        loanPrincipal,
        loanDueDay: Math.max(0, Math.floor(numOr(s.bank.loanDueDay, 0))),
        defaulted: s.bank.defaulted === true,
      };
    })(),
    contingencies: Array.isArray(s.contingencies)
      ? s.contingencies
          .filter(
            (c): c is Contingency =>
              !!c && typeof c === "object" && typeof c.owner === "string",
          )
          .slice(0, 24)
      : [],
    hits: Array.isArray(s.hits)
      ? s.hits
          .filter(
            (h): h is HitContract =>
              !!h && typeof h === "object" && typeof h.target === "string",
          )
          .slice(0, 8)
      : [],
    revengeDue: Array.isArray(s.revengeDue)
      ? s.revengeDue
          .filter(
            (r): r is RevengePlot =>
              !!r && typeof r === "object" && typeof r.avenger === "string",
          )
          .slice(0, 12)
      : [],
    kin: Array.isArray(s.kin)
      ? s.kin
          .filter(
            (k): k is KinRecord =>
              !!k && typeof k === "object" && typeof k.name === "string",
          )
          .slice(0, 12)
      : [],
    shadow:
      s.shadow && typeof s.shadow === "object"
        ? {
            clues: Array.isArray(s.shadow.clues)
              ? s.shadow.clues.filter((c): c is string => typeof c === "string").slice(0, 20)
              : [],
            confronted: s.shadow.confronted === true,
          }
        : { clues: [], confronted: false },
    heist:
      s.heist && typeof s.heist === "object" && typeof s.heist.target === "string"
        ? {
            target: s.heist.target.slice(0, 40),
            stage: Math.min(2, Math.max(0, numOr(s.heist.stage, 0))),
            crew: Array.isArray(s.heist.crew)
              ? s.heist.crew.filter((c): c is string => typeof c === "string").slice(0, 4)
              : [],
          }
        : null,
    castAges:
      s.castAges && typeof s.castAges === "object"
        ? Object.fromEntries(
            Object.entries(s.castAges).filter(
              (e): e is [string, number] => typeof e[1] === "number",
            ),
          )
        : {},
    castSick:
      s.castSick && typeof s.castSick === "object"
        ? Object.fromEntries(
            Object.entries(s.castSick).filter(
              (e): e is [string, number] => typeof e[1] === "number" && e[1] > 0,
            ),
          )
        : {},
    wardenAge:
      typeof s.wardenAge === "number" && s.wardenAge >= 16
        ? Math.min(125, Math.floor(s.wardenAge))
        : 30,
    partnerMood:
      typeof s.partnerMood === "number"
        ? Math.min(100, Math.max(-100, s.partnerMood))
        : 20,
    partnerStrayed: s.partnerStrayed === true,
    lastHomeDay:
      typeof s.lastHomeDay === "number" && s.lastHomeDay >= 0
        ? Math.floor(s.lastHomeDay)
        : 1,
    undertakings:
      s.undertakings && typeof s.undertakings === "object"
        ? Object.fromEntries(Object.entries(s.undertakings).filter((e) => fin(e[1])))
        : {},
    worldMark:
      s.worldMark && typeof s.worldMark === "object"
        ? {
            deaths: numOr(s.worldMark.deaths, 0),
            reigns: numOr(s.worldMark.reigns, 1),
            children: numOr(s.worldMark.children, 0),
            businesses: numOr(s.worldMark.businesses, 0),
            record: numOr(s.worldMark.record, 0),
          }
        : { deaths: 0, reigns: 1, children: 0, businesses: 0, record: 0 },
    perks: Array.isArray(s.perks)
      ? [...new Set(s.perks.filter((p): p is string => typeof p === "string"))].slice(0, 12)
      : [],
    titleId: typeof s.titleId === "string" ? s.titleId.slice(0, 40) : "",
    cosmeticId: typeof s.cosmeticId === "string" ? s.cosmeticId.slice(0, 40) : "",
    seed: typeof s.seed === "string" ? s.seed.slice(0, 24) : "",
    openingId: typeof s.openingId === "string" ? s.openingId : "",
    harborMood: typeof s.harborMood === "string" ? s.harborMood : "",
    detourId: typeof s.detourId === "string" ? s.detourId : "",
    detourSlot:
      s.detourSlot === "early" || s.detourSlot === "late" ? s.detourSlot : "",
    eventBias: Array.isArray(s.eventBias)
      ? s.eventBias.filter((e): e is string => typeof e === "string").slice(0, 6)
      : [],
    r12: normalizeR12(s.r12),
    r13: normalizeR13(s.r13),
    r14: normalizeR14(s.r14),
    r15: normalizeR15(s.r15),
    r16: normalizeR16(s.r16),
    r17: normalizeR17(s.r17),
    r18: normalizeR18(s.r18),
    r20: normalizeR20(s.r20),
    r24: normalizeR24(s.r24),
    r27: normalizeR27(s.r27),
    r29: normalizeR29(s.r29),
    r30: normalizeR30(s.r30, s),
    r31: normalizeR31(s.r31),
    r32: normalizeR32(s.r32),
    r33: normalizeR33(s.r33),
    r34: normalizeR34(s.r34),
  };
  // Cross-book consistency, provable from the books themselves:
  // a purged soul is gone forever — never also walking as a ghost.
  const purgedIds = new Set(
    Object.values(healed.r34.souls)
      .filter((soul) => soul.place === "purged")
      .map((soul) => soul.npcId),
  );
  if (purgedIds.size > 0 && healed.r33.npcGhosts.length > 0) {
    healed.r33 = {
      ...healed.r33,
      npcGhosts: healed.r33.npcGhosts.filter((g) => !purgedIds.has(g.npcId)),
    };
  }
  // The secret son is exactly nine on the day his father dies:
  // bornDay is arithmetic from the death day, never a guess.
  const cassianDeath = healed.deaths.find((d) => d.npcId === "cassian");
  if (cassianDeath && healed.r20.gemDay > 0) {
    const want = cassianDeath.day - 9 * 2; // CHILD_YEAR_DAYS = 2
    if (healed.r20.gemBornDay !== want) {
      healed.r20 = { ...healed.r20, gemBornDay: want };
    }
  }
  return healed;
}

export function defaultR31(): R31State {
  return {
    cases: [],
    seq: 0,
    lastNpcFrameDay: 0,
    lastPlayerFramedDay: 0,
    stats: {
      planted: 0,
      convicted: 0,
      served: 0,
      exposed: 0,
      framed: 0,
      exonerated: 0,
      dugOut: 0,
      worldExposed: 0,
    },
  };
}

/** Round thirty-one's book, rebuilt defensively: cases are kept
 *  only when every load-bearing field reads true, numbers are
 *  clamped to the ranges the engine itself writes, and a run from
 *  before the round gains the empty book — no retroactive cases. */
export function normalizeR31(raw: unknown): R31State {
  const d = defaultR31();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R31State>;
  const num = (v: unknown, fb: number, lo = 0, hi = 100) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, Math.floor(v)))
      : fb;
  const STATUSES = ["open", "convicted", "exposed", "collapsed", "served"];
  const cases: FrameCase[] = Array.isArray(r.cases)
    ? r.cases
        .filter((c): c is FrameCase => !!c && typeof c === "object")
        .map((c) => ({
          id: typeof c.id === "string" ? c.id.slice(0, 24) : "",
          framer: typeof c.framer === "string" ? c.framer.slice(0, 24) : "",
          framerName: typeof c.framerName === "string" ? c.framerName.slice(0, 60) : "",
          publicLabel: typeof c.publicLabel === "string" ? c.publicLabel.slice(0, 60) : "an unnamed hand",
          target: typeof c.target === "string" ? c.target.slice(0, 24) : "",
          offense: typeof c.offense === "string" ? c.offense.slice(0, 24) : "",
          method: typeof c.method === "string" ? c.method.slice(0, 16) : "plant",
          quality: num(c.quality, 50),
          pressure: num(c.pressure, 0),
          dig: num(c.dig, 0),
          looseEnds: num(c.looseEnds, 0, 0, 5),
          intermediary: c.intermediary === true,
          alibi: num(c.alibi, 0),
          tariffDays: num(c.tariffDays, 0, 0, 9999),
          imposedDays: num(c.imposedDays, 0, 0, 9999),
          status: STATUSES.includes(c.status) ? c.status : "collapsed",
          dayPlanted: num(c.dayPlanted, 0, 0, 100000),
          trialDay: num(c.trialDay, 0, 0, 100000),
          releaseDay: num(c.releaseDay, 0, 0, 100000),
          tendDay: num(c.tendDay, 0, 0, 100000),
          defendDay: num(c.defendDay, 0, 0, 100000),
          targetServing: c.targetServing === true,
        }))
        .filter((c) => c.id && c.framer && c.target && c.offense)
        .slice(-24)
    : [];
  const st = (r.stats ?? {}) as Partial<R31State["stats"]>;
  const cnt = (v: unknown) => num(v, 0, 0, 100000);
  return {
    cases,
    seq: cnt(r.seq),
    lastNpcFrameDay: cnt(r.lastNpcFrameDay),
    lastPlayerFramedDay: cnt(r.lastPlayerFramedDay),
    stats: {
      planted: cnt(st.planted),
      convicted: cnt(st.convicted),
      served: cnt(st.served),
      exposed: cnt(st.exposed),
      framed: cnt(st.framed),
      exonerated: cnt(st.exonerated),
      dugOut: cnt(st.dugOut),
      worldExposed: cnt(st.worldExposed),
    },
  };
}

export function defaultR32(): R32State {
  return {
    iron: false,
    starveDays: 0,
    foodExpiry: {},
    spots: {},
    companion: null,
    kidMet: false,
    kidHelped: 0,
    pendingTravel: "",
    travelFrom: "",
    travelDest: "",
    encountersSeen: 0,
    scavengeCount: 0,
    mealsEaten: 0,
    companionEvents: 0,
  };
}

/** Round thirty-two's book, rebuilt defensively: a run from before
 *  the round gains the empty book — hunger starts wherever the
 *  everyday book already holds it (a kept-up Warden sits in a
 *  neutral band), no companion walks with them, the Iron bargain
 *  was never sworn, and every searchable place stands fresh. */
export function normalizeR32(raw: unknown): R32State {
  const d = defaultR32();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R32State>;
  const num = (v: unknown, fb: number, lo = 0, hi = 100000) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, Math.floor(v)))
      : fb;
  const dayMap = (v: unknown): Record<string, number> => {
    if (!v || typeof v !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === "number" && Number.isFinite(val)) out[k.slice(0, 32)] = Math.max(0, Math.floor(val));
    }
    return out;
  };
  let companion: CompanionState | null = null;
  const c = r.companion;
  if (c && typeof c === "object" && (c.kind === "dog" || c.kind === "kid")) {
    companion = {
      kind: c.kind,
      name: typeof c.name === "string" && c.name ? c.name.slice(0, 40) : c.kind === "dog" ? "Biscuit" : "Wick",
      stance: num(c.stance, 0, -100, 100),
      hunger: num(c.hunger, 30, 0, 100),
      lastWhy: typeof c.lastWhy === "string" ? c.lastWhy.slice(0, 300) : "",
      metDay: num(c.metDay, 0),
      fedDay: num(c.fedDay, 0),
      neglectDays: num(c.neglectDays, 0, 0, 365),
      warnedDay: num(c.warnedDay, 0),
      eventsSeen: Array.isArray(c.eventsSeen)
        ? c.eventsSeen.filter((e): e is string => typeof e === "string").slice(0, 24)
        : [],
    };
  }
  return {
    iron: r.iron === true,
    starveDays: num(r.starveDays, 0, 0, 365),
    foodExpiry: dayMap(r.foodExpiry),
    spots: dayMap(r.spots),
    companion,
    kidMet: r.kidMet === true,
    kidHelped: num(r.kidHelped, 0, 0, 1000),
    pendingTravel: typeof r.pendingTravel === "string" ? r.pendingTravel.slice(0, 32) : "",
    travelFrom: typeof r.travelFrom === "string" ? r.travelFrom.slice(0, 24) : "",
    travelDest: typeof r.travelDest === "string" ? r.travelDest.slice(0, 24) : "",
    encountersSeen: num(r.encountersSeen, 0),
    scavengeCount: num(r.scavengeCount, 0),
    mealsEaten: num(r.mealsEaten, 0),
    companionEvents: num(r.companionEvents, 0),
  };
}

export function defaultR33(): R33State {
  return {
    epithet: "",
    epithetDeed: "",
    epithetsEarned: [],
    threads: {},
    letters: [],
    letterSeq: 0,
    muted: [],
    rumors: [],
    rumorSeq: 0,
    gigs: [],
    gigSeq: 0,
    gigDay: 0,
    posterMemory: {},
    bounties: [],
    bountySeq: 0,
    bountyDay: 0,
    pit: {
      season: 1,
      seasonEndsDay: 14,
      wins: 0,
      losses: 0,
      points: 0,
      rivals: [],
      championName: "",
      injuredUntil: 0,
      lastBoutDay: 0,
    },
    auctionNight: 0,
    lots: [],
    lotsDay: 0,
    informantTips: {},
    informantDay: {},
    safehouses: {},
    mentor: { npcId: "", role: "", sinceDay: 0, shared: 0, lastDay: 0, neglect: 0 },
    ferry: { rank: 0, crossings: 0, earned: 0, smuggled: 0, lastShiftDay: 0 },
    will: null,
    hell: {
      stage: 0,
      inHell: false,
      ghost: false,
      revengeTarget: "",
      attempts: 0,
      enteredDay: 0,
      haunts: 0,
      lastHauntDay: 0,
      visited: false,
      lastHuntDay: 0,
    },
    npcGhosts: [],
    pendingEvent: null,
    eventSeq: 0,
    lastEventDay: 0,
    merchantChains: {},
    calendarId: "",
    calendarDay: 0,
    legacy: { ancestors: [], heirloomId: "", epithetEcho: "", heatEcho: 0 },
    stats: {
      textsSent: 0,
      textsReceived: 0,
      lettersReceived: 0,
      rumorsHeard: 0,
      gigsDone: 0,
      gigsFailed: 0,
      gigsBetrayed: 0,
      bountiesClaimed: 0,
      duelsWon: 0,
      duelsLost: 0,
      auctionsWon: 0,
      tipsBought: 0,
      safeNights: 0,
      raidsEndured: 0,
    },
  };
}

/** Round thirty-three's book, rebuilt defensively: a run from before
 *  the round gains the whole book empty — no threads waiting, no
 *  board posted, no stages walked, no ghost in the house — and
 *  nothing is invented retroactively. A battered book is clamped
 *  back into range field by field. */
export function normalizeR33(raw: unknown): R33State {
  const d = defaultR33();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R33State>;
  const num = (v: unknown, fb: number, lo = 0, hi = 100000) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, Math.floor(v)))
      : fb;
  const str = (v: unknown, max: number, fb = "") =>
    typeof v === "string" ? v.slice(0, max) : fb;
  const strList = (v: unknown, max: number, itemMax = 64): string[] =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, itemMax)).slice(0, max)
      : [];
  const numMap = (v: unknown, lo: number, hi: number): Record<string, number> => {
    if (!v || typeof v !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === "number" && Number.isFinite(val))
        out[k.slice(0, 32)] = Math.min(hi, Math.max(lo, Math.floor(val)));
    }
    return out;
  };
  const threads: Record<string, R33Thread> = {};
  if (r.threads && typeof r.threads === "object") {
    for (const [k, t] of Object.entries(r.threads as Record<string, unknown>)) {
      if (!t || typeof t !== "object") continue;
      const th = t as Partial<R33Thread>;
      threads[k.slice(0, 32)] = {
        messages: Array.isArray(th.messages)
          ? th.messages
              .filter((m): m is R33Text => !!m && typeof m === "object")
              .map((m): R33Text => ({
                day: num(m.day, 0),
                from: m.from === "warden" ? "warden" : "npc",
                body: str(m.body, 600),
              }))
              .slice(-60)
          : [],
        unread: num(th.unread, 0, 0, 99),
        lastNpcDay: num(th.lastNpcDay, 0),
        npcToday: num(th.npcToday, 0, 0, 99),
        npcDay: num(th.npcDay, 0),
        sentToday: num(th.sentToday, 0, 0, 99),
        sentDay: num(th.sentDay, 0),
      };
    }
  }
  const letters: R33Letter[] = Array.isArray(r.letters)
    ? r.letters
        .filter((l): l is R33Letter => !!l && typeof l === "object")
        .map((l) => ({
          id: str(l.id, 24),
          day: num(l.day, 0),
          npcId: str(l.npcId, 32),
          fromName: str(l.fromName, 60),
          kind: (["summons", "threat", "love", "registry", "will", "warning", "news", "ghost"] as const).includes(l.kind)
            ? l.kind
            : "news",
          subject: str(l.subject, 120),
          body: str(l.body, 1200),
          read: l.read === true,
        }))
        .slice(-40)
    : [];
  const gigKinds = ["smuggle", "collect", "guard", "deliver", "escort", "recover"] as const;
  const gigs: R33Gig[] = Array.isArray(r.gigs)
    ? r.gigs
        .filter((g): g is R33Gig => !!g && typeof g === "object")
        .map((g) => ({
          id: str(g.id, 24),
          kind: (gigKinds as readonly string[]).includes(g.kind) ? g.kind : "deliver",
          title: str(g.title, 140),
          posterId: str(g.posterId, 32),
          posterName: str(g.posterName, 60),
          district: str(g.district, 24, "docks"),
          pay: num(g.pay, 0, 0, 100000),
          deadlineDay: num(g.deadlineDay, 0),
          chance: num(g.chance, 50, 1, 99),
          status: (["open", "taken", "done", "failed", "betrayed"] as const).includes(g.status) ? g.status : "open",
          takenDay: num(g.takenDay, 0),
        }))
        .slice(0, 24)
    : [];
  const bounties: R33Bounty[] = Array.isArray(r.bounties)
    ? r.bounties
        .filter((b): b is R33Bounty => !!b && typeof b === "object")
        .map((b) => ({
          id: str(b.id, 24),
          targetId: str(b.targetId, 32),
          targetName: str(b.targetName, 60),
          posterId: str(b.posterId, 32),
          posterName: str(b.posterName, 60),
          reward: num(b.reward, 0, 0, 100000),
          aliveBonus: num(b.aliveBonus, 0, 0, 100000),
          district: str(b.district, 24, "docks"),
          framed: b.framed === true,
          status: (["open", "claimed", "dead", "gone"] as const).includes(b.status) ? b.status : "open",
          dayPosted: num(b.dayPosted, 0),
        }))
        .slice(0, 16)
    : [];
  const rumors: R33Rumor[] = Array.isArray(r.rumors)
    ? r.rumors
        .filter((x): x is R33Rumor => !!x && typeof x === "object")
        .map((x) => ({
          id: str(x.id, 24),
          day: num(x.day, 0),
          district: str(x.district, 24, "docks"),
          text: str(x.text, 400),
          truth: x.truth === true,
          subject: str(x.subject, 32, "harbor"),
        }))
        .slice(-24)
    : [];
  const trapKinds = ["stolen", "framed", "cursed"] as const;
  const lots: R33Lot[] = Array.isArray(r.lots)
    ? r.lots
        .filter((l): l is R33Lot => !!l && typeof l === "object")
        .map((l) => ({
          id: str(l.id, 24),
          name: str(l.name, 100),
          desc: str(l.desc, 300),
          itemId: str(l.itemId, 48),
          startBid: num(l.startBid, 0, 0, 100000),
          purse: num(l.purse, 0, 0, 100000),
          trap: (trapKinds as readonly string[]).includes(l.trap) ? (l.trap as R33Lot["trap"]) : "",
          warned: l.warned === true,
        }))
        .slice(0, 8)
    : [];
  const safehouses: Record<string, R33Safehouse> = {};
  if (r.safehouses && typeof r.safehouses === "object") {
    for (const [k, v] of Object.entries(r.safehouses as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const sh = v as Partial<R33Safehouse>;
      safehouses[k.slice(0, 24)] = {
        district: str(sh.district, 24, k),
        rentedUntil: num(sh.rentedUntil, 0),
        stashedGold: num(sh.stashedGold, 0, 0, 1000000),
        exposure: num(sh.exposure, 0, 0, 100),
      };
    }
  }
  const pit = r.pit && typeof r.pit === "object" ? r.pit : d.pit;
  const mentor = r.mentor && typeof r.mentor === "object" ? r.mentor : d.mentor;
  const ferry = r.ferry && typeof r.ferry === "object" ? r.ferry : d.ferry;
  const hell = r.hell && typeof r.hell === "object" ? r.hell : d.hell;
  const legacy = r.legacy && typeof r.legacy === "object" ? r.legacy : d.legacy;
  const stats = r.stats && typeof r.stats === "object" ? r.stats : d.stats;
  const will =
    r.will && typeof r.will === "object"
      ? {
          heirId: str(r.will.heirId, 48),
          goldPct: num(r.will.goldPct, 50, 0, 100),
          note: str(r.will.note, 400),
          contested: r.will.contested === true,
          contestDay: num(r.will.contestDay, 0),
          claimant: str(r.will.claimant, 60),
        }
      : null;
  const eventKinds = ["feud", "wedding", "funeral", "vengeance", "bounty", "census", "ghosthunt", "auction"] as const;
  const pendingEvent =
    r.pendingEvent && typeof r.pendingEvent === "object"
      ? {
          id: str(r.pendingEvent.id, 24),
          kind: (eventKinds as readonly string[]).includes(r.pendingEvent.kind)
            ? r.pendingEvent.kind
            : "feud",
          hostId: str(r.pendingEvent.hostId, 32),
          hostName: str(r.pendingEvent.hostName, 60),
          title: str(r.pendingEvent.title, 140),
          body: str(r.pendingEvent.body, 900),
          day: num(r.pendingEvent.day, 0),
          targetId: str(r.pendingEvent.targetId, 32),
        }
      : null;
  return {
    epithet: str(r.epithet, 48),
    epithetDeed: str(r.epithetDeed, 300),
    epithetsEarned: strList(r.epithetsEarned, 24, 48),
    threads,
    letters,
    letterSeq: num(r.letterSeq, 0),
    muted: strList(r.muted, 40, 32),
    rumors,
    rumorSeq: num(r.rumorSeq, 0),
    gigs,
    gigSeq: num(r.gigSeq, 0),
    gigDay: num(r.gigDay, 0),
    posterMemory: numMap(r.posterMemory, -100, 100),
    bounties,
    bountySeq: num(r.bountySeq, 0),
    bountyDay: num(r.bountyDay, 0),
    pit: {
      season: num(pit.season, 1, 1, 999),
      seasonEndsDay: num(pit.seasonEndsDay, 14),
      wins: num(pit.wins, 0),
      losses: num(pit.losses, 0),
      points: num(pit.points, 0),
      rivals: Array.isArray(pit.rivals)
        ? pit.rivals
            .filter((x): x is R33PitRival => !!x && typeof x === "object")
            .map((x) => ({
              npcId: str(x.npcId, 32),
              wins: num(x.wins, 0),
              losses: num(x.losses, 0),
              points: num(x.points, 0),
              grudge: num(x.grudge, 0, 0, 100),
              lastBoutDay: num(x.lastBoutDay, 0),
            }))
            .slice(0, 12)
        : [],
      championName: str(pit.championName, 60),
      injuredUntil: num(pit.injuredUntil, 0),
      lastBoutDay: num(pit.lastBoutDay, 0),
    },
    auctionNight: num(r.auctionNight, 0),
    lots,
    lotsDay: num(r.lotsDay, 0),
    informantTips: numMap(r.informantTips, 0, 10000),
    informantDay: numMap(r.informantDay, 0, 100000),
    safehouses,
    mentor: {
      npcId: str(mentor.npcId, 32),
      role: mentor.role === "mentor" || mentor.role === "apprentice" ? mentor.role : "",
      sinceDay: num(mentor.sinceDay, 0),
      shared: num(mentor.shared, 0),
      lastDay: num(mentor.lastDay, 0),
      neglect: num(mentor.neglect, 0, 0, 365),
    },
    ferry: {
      rank: num(ferry.rank, 0, 0, 4),
      crossings: num(ferry.crossings, 0),
      earned: num(ferry.earned, 0),
      smuggled: num(ferry.smuggled, 0),
      lastShiftDay: num(ferry.lastShiftDay, 0),
    },
    will,
    hell: {
      stage: num(hell.stage, 0, 0, 7),
      inHell: hell.inHell === true,
      ghost: hell.ghost === true,
      revengeTarget: str(hell.revengeTarget, 32),
      attempts: num(hell.attempts, 0),
      enteredDay: num(hell.enteredDay, 0),
      haunts: num(hell.haunts, 0),
      lastHauntDay: num(hell.lastHauntDay, 0),
      visited: hell.visited === true,
      lastHuntDay: num(hell.lastHuntDay, 0),
    },
    npcGhosts: Array.isArray(r.npcGhosts)
      ? r.npcGhosts
          .filter((g): g is R33NpcGhost => !!g && typeof g === "object")
          .map((g) => ({
            npcId: str(g.npcId, 32),
            name: str(g.name, 60),
            grudge: num(g.grudge, 50, 0, 100),
            returnedDay: num(g.returnedDay, 0),
            banished: g.banished === true,
            lastHauntDay: num(g.lastHauntDay, 0),
          }))
          .slice(0, 12)
      : [],
    pendingEvent,
    eventSeq: num(r.eventSeq, 0),
    lastEventDay: num(r.lastEventDay, 0),
    merchantChains: numMap(r.merchantChains, 0, 99),
    calendarId: str(r.calendarId, 32),
    calendarDay: num(r.calendarDay, 0),
    legacy: {
      ancestors: strList(legacy.ancestors, 12, 60),
      heirloomId: str(legacy.heirloomId, 48),
      epithetEcho: str(legacy.epithetEcho, 80),
      heatEcho: num(legacy.heatEcho, 0, 0, 40),
    },
    stats: {
      textsSent: num(stats.textsSent, 0),
      textsReceived: num(stats.textsReceived, 0),
      lettersReceived: num(stats.lettersReceived, 0),
      rumorsHeard: num(stats.rumorsHeard, 0),
      gigsDone: num(stats.gigsDone, 0),
      gigsFailed: num(stats.gigsFailed, 0),
      gigsBetrayed: num(stats.gigsBetrayed, 0),
      bountiesClaimed: num(stats.bountiesClaimed, 0),
      duelsWon: num(stats.duelsWon, 0),
      duelsLost: num(stats.duelsLost, 0),
      auctionsWon: num(stats.auctionsWon, 0),
      tipsBought: num(stats.tipsBought, 0),
      safeNights: num(stats.safeNights, 0),
      raidsEndured: num(stats.raidsEndured, 0),
    },
  };
}

export function defaultR34(): R34State {
  return {
    seeded: false,
    souls: {},
    angelSaves: 0,
    lastAngelDay: 0,
    angelName: "",
    angelFor: "",
    warningText: "",
    warningUntilDay: 0,
    leadText: "",
    leadDay: 0,
    leadBountyId: "",
    guidanceDay: 0,
    guidanceFrom: "",
    guidanceText: "",
    witnessed: 0,
    purgedCount: 0,
  };
}

/** Round thirty-four's book, rebuilt defensively: a pre-round-34
 *  run gains the book empty — the dead are sorted into it by the
 *  dawn law in round34.ts from the run's own memorial roll, never
 *  invented here. */
export function normalizeR34(raw: unknown): R34State {
  const d = defaultR34();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R34State>;
  const num = (v: unknown, fb: number, lo = 0, hi = 100000) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, Math.floor(v)))
      : fb;
  const str = (v: unknown, max: number, fb = "") =>
    typeof v === "string" ? v.slice(0, max) : fb;
  const souls: Record<string, R34Soul> = {};
  if (r.souls && typeof r.souls === "object") {
    for (const [k, v] of Object.entries(r.souls as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const s = v as Partial<R34Soul>;
      // PURGE IS FINAL and singular: purged is 0 or 1, the place
      // and the count always agree, and a purged soul holds no mode.
      const isPurged = s.place === "purged" || num(s.purged, 0, 0, 999) >= 1;
      souls[k.slice(0, 32)] = {
        npcId: str(s.npcId, 32, k),
        name: str(s.name, 60),
        place: isPurged ? "purged" : s.place === "bright" || s.place === "ghost" ? s.place : "undertide",
        stage: num(s.stage, 0, 0, 7),
        mode: isPurged
          ? ""
          : s.mode === "killer" || s.mode === "witness" || s.mode === "menace"
            ? s.mode
            : "",
        mark: s.mark === "bright" || s.mark === "wicked" ? s.mark : "contested",
        diedDay: num(s.diedDay, 0),
        returnedDay: num(s.returnedDay, 0),
        lastActDay: num(s.lastActDay, 0),
        purged: isPurged ? 1 : 0,
        hauntDistrict: str(s.hauntDistrict, 24),
      };
    }
  }
  return {
    seeded: r.seeded === true,
    souls,
    angelSaves: num(r.angelSaves, 0, 0, 9999),
    lastAngelDay: num(r.lastAngelDay, 0),
    angelName: str(r.angelName, 60),
    angelFor: str(r.angelFor, 60),
    warningText: str(r.warningText, 600),
    warningUntilDay: num(r.warningUntilDay, 0),
    leadText: str(r.leadText, 600),
    leadDay: num(r.leadDay, 0),
    leadBountyId: str(r.leadBountyId, 24),
    guidanceDay: num(r.guidanceDay, 0),
    guidanceFrom: str(r.guidanceFrom, 60),
    guidanceText: str(r.guidanceText, 600),
    witnessed: num(r.witnessed, 0, 0, 9999),
    purgedCount: num(r.purgedCount, 0, 0, 9999),
  };
}

export function defaultR30(): R30State {
  return {
    xp: 0,
    xpLog: [],
    srcDay: 0,
    srcCounts: {},
    lastLevel: 1,
    milestones: [],
    legacyMarks: 0,
    detailSources: {},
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
    studyDay: 0,
    trainDay: {},
    respecDay: 0,
    regardTrail: {},
    scrip: 0,
    cellmateStage: 0,
    cellmateDay: 0,
    yard: {},
    goodBehavior: 0,
    mealsMissed: 0,
    lastMealDay: 0,
    visitDay: 0,
    lettersDay: 0,
    chapelDay: 0,
    prisonStudyDay: 0,
    pitDay: 0,
    jobId: "",
    escapeWindowStart: 0,
    escapeAttempts: 0,
    solitaryUntil: 0,
    lifeSentence: false,
  };
}

/** Round thirty's book, rebuilt defensively. A run from before the
 *  round has no XP book at all: seed its XP from the level the old
 *  arithmetic (a level per six decisions, plus one per four days)
 *  had already earned it, so the Warden's standing does not move the
 *  day the new book opens — every level already stood at stays stood
 *  at, and the climb continues from there. */
function normalizeR30(raw: unknown, whole?: unknown): R30State {
  const d = defaultR30();
  const w = (whole ?? {}) as { decisions?: unknown; day?: unknown };
  const legacyLevel =
    1 +
    Math.floor((typeof w.decisions === "number" ? w.decisions : 0) / 6) +
    Math.floor(((typeof w.day === "number" ? w.day : 1) - 1) / 4);
  if (!raw || typeof raw !== "object") {
    return { ...d, xp: xpForLevel(Math.min(550, legacyLevel)), lastLevel: Math.min(550, legacyLevel) };
  }
  const r = raw as Partial<R30State>;
  const num = (v: unknown, fb: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fb;
  const rec = (v: unknown): Record<string, number> => {
    if (!v || typeof v !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === "number" && Number.isFinite(val)) out[k] = val;
    }
    return out;
  };
  const strRec = (v: unknown): Record<string, string> => {
    if (!v || typeof v !== "object") return {};
    const out: Record<string, string> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === "string" && val) out[k] = val.slice(0, 160);
    }
    return out;
  };
  const xp = Math.max(0, Math.floor(num(r.xp, 0)));
  const xpLog: R30XpGain[] = Array.isArray(r.xpLog)
    ? r.xpLog
        .filter((g): g is R30XpGain => !!g && typeof g === "object")
        .map((g) => ({
          day: Math.max(0, Math.floor(num(g.day, 0))),
          label: typeof g.label === "string" ? g.label.slice(0, 120) : "",
          amount: Math.max(0, Math.floor(num(g.amount, 0))),
          hard: g.hard === true,
        }))
        .slice(0, 14)
    : [];
  const regardTrail: R30State["regardTrail"] = {};
  if (r.regardTrail && typeof r.regardTrail === "object") {
    for (const [k, val] of Object.entries(r.regardTrail)) {
      if (Array.isArray(val)) {
        regardTrail[k] = val
          .filter((p): p is { day: number; regard: number; why?: string } => !!p && typeof p === "object")
          .map((p) => ({
            day: Math.floor(num(p.day, 0)),
            regard: num(p.regard, 0),
            ...(typeof p.why === "string" && p.why ? { why: p.why.slice(0, 200) } : {}),
          }))
          .slice(-6);
      }
    }
  }
  return {
    xp,
    xpLog,
    srcDay: Math.max(0, Math.floor(num(r.srcDay, 0))),
    srcCounts: rec(r.srcCounts),
    lastLevel: Math.max(1, Math.min(550, Math.floor(num(r.lastLevel, levelFromXp(xp))))),
    milestones: Array.isArray(r.milestones)
      ? r.milestones.filter((m): m is number => typeof m === "number" && Number.isFinite(m)).slice(0, 8)
      : [],
    legacyMarks: Math.max(0, Math.floor(num(r.legacyMarks, 0))),
    detailSources: strRec(r.detailSources),
    districtHeat: rec(r.districtHeat),
    disguised: r.disguised === true,
    sanctuaryUntil: Math.max(0, Math.floor(num(r.sanctuaryUntil, 0))),
    sanctuaryHeat: Math.max(0, Math.min(100, num(r.sanctuaryHeat, 0))),
    lyingLow: r.lyingLow === true,
    poster: Math.max(0, Math.min(100, num(r.poster, 0))),
    framedId: typeof r.framedId === "string" ? r.framedId : "",
    framedDay: Math.max(0, Math.floor(num(r.framedDay, 0))),
    frameKnown: r.frameKnown === true,
    fakeDeathDay: Math.max(0, Math.floor(num(r.fakeDeathDay, 0))),
    hunterDay: Math.max(0, Math.floor(num(r.hunterDay, 0))),
    goodWorksDay: Math.max(0, Math.floor(num(r.goodWorksDay, 0))),
    pressDay: Math.max(0, Math.floor(num(r.pressDay, 0))),
    fineDay: Math.max(0, Math.floor(num(r.fineDay, 0))),
    studyDay: Math.max(0, Math.floor(num(r.studyDay, 0))),
    trainDay: rec(r.trainDay),
    respecDay: Math.max(0, Math.floor(num(r.respecDay, 0))),
    regardTrail,
    scrip: Math.max(0, Math.floor(num(r.scrip, 0))),
    cellmateStage: Math.max(0, Math.min(4, Math.floor(num(r.cellmateStage, 0)))),
    cellmateDay: Math.max(0, Math.floor(num(r.cellmateDay, 0))),
    yard: rec(r.yard),
    goodBehavior: Math.max(0, Math.floor(num(r.goodBehavior, 0))),
    mealsMissed: Math.max(0, Math.floor(num(r.mealsMissed, 0))),
    lastMealDay: Math.max(0, Math.floor(num(r.lastMealDay, 0))),
    visitDay: Math.max(0, Math.floor(num(r.visitDay, 0))),
    lettersDay: Math.max(0, Math.floor(num(r.lettersDay, 0))),
    chapelDay: Math.max(0, Math.floor(num(r.chapelDay, 0))),
    prisonStudyDay: Math.max(0, Math.floor(num(r.prisonStudyDay, 0))),
    pitDay: Math.max(0, Math.floor(num(r.pitDay, 0))),
    jobId: typeof r.jobId === "string" ? r.jobId : "",
    escapeWindowStart: Math.max(0, Math.floor(num(r.escapeWindowStart, 0))),
    escapeAttempts: Math.max(0, Math.min(9, Math.floor(num(r.escapeAttempts, 0)))),
    solitaryUntil: Math.max(0, Math.floor(num(r.solitaryUntil, 0))),
    lifeSentence: r.lifeSentence === true,
  };
}

/** Round twelve's book, rebuilt defensively: every field re-earned
 *  from the raw save, so a pre-round-twelve run (or a hand-edited one)
 *  gets a clean, empty harbor-life ledger and keeps playing. */
export function defaultR13(): R13State {
  return { slain: {}, insideAlly: "", chairKinSeededFor: "" };
}

function normalizeR13(raw: unknown): R13State {
  const d = defaultR13();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R13State>;
  const slain: Record<string, SlainChildRecord> = {};
  if (r.slain && typeof r.slain === "object") {
    for (const [k, v] of Object.entries(r.slain as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const rec = v as Partial<SlainChildRecord>;
      const path = ["undecided", "hate", "forgive", "revenge", "turned"].includes(String(rec.path))
        ? (rec.path as SlainChildPath)
        : "undecided";
      slain[k] = {
        lineageId: String(rec.lineageId ?? k),
        name: String(rec.name ?? "A child"),
        parentId: String(rec.parentId ?? ""),
        parentName: String(rec.parentName ?? ""),
        killer: String(rec.killer ?? ""),
        path,
        bond: numOr(rec.bond as number, 50),
        cruelty: numOr(rec.cruelty as number, 35),
        treatment: numOr(rec.treatment as number, 0),
        decidedDay: numOr(rec.decidedDay as number, 0),
        penanceGold: Math.max(0, numOr(rec.penanceGold as number, 0)),
        penanceDone: rec.penanceDone === true,
        parentAlive: rec.parentAlive === true,
        funeralHonored: rec.funeralHonored === true,
        funeralSeen: rec.funeralSeen === true,
        majority: rec.majority === true,
        softDawns: Math.max(0, numOr(rec.softDawns as number, 0)),
        lastSupportDay: numOr(rec.lastSupportDay as number, -99),
        settled: rec.settled === true,
      };
      if (Object.keys(slain).length >= 60) break;
    }
  }
  return {
    slain,
    insideAlly: typeof r.insideAlly === "string" ? r.insideAlly : "",
    chairKinSeededFor: typeof r.chairKinSeededFor === "string" ? r.chairKinSeededFor : "",
  };
}

export function defaultR14(): R14State {
  return {
    wardenStance: "undecided",
    stanceDay: 0,
    npcStance: {},
    npcKids: {},
    extinctions: [],
    extinctionChecked: [],
    momentsSeen: [],
    policy: null,
    partnerCase: {
      stage: "none",
      evidence: 0,
      accidentDay: 0,
      attempts: 0,
      lastAttemptDay: -99,
      verdictDay: 0,
      fledDay: 0,
    },
    schemes: [],
    npcJailed: {},
    npcHeat: {},
    watch: {
      enlisted: false,
      rank: 0,
      enlistedDay: 0,
      dutyDay: 0,
      merit: 0,
      casesClosed: 0,
      arrests: 0,
      coverFaction: "",
      coverSince: 0,
      coverEvidence: 0,
      coverName: "",
    },
    loot: [],
    campaign: { lastChapter: 0, objectivesDone: [], prepDone: [] },
  };
}

const stanceOr = (v: unknown): R14Stance =>
  v === "open" || v === "childless" || v === "undecided" ? v : "undecided";

function normalizeR14(raw: unknown): R14State {
  const d = defaultR14();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R14State>;
  const numMap = (m: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  };
  const stanceMap = (m: unknown): Record<string, R14Stance> => {
    const out: Record<string, R14Stance> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        out[k] = stanceOr(v);
    return out;
  };
  const pc = (r.partnerCase ?? {}) as Partial<PartnerCase>;
  const w = (r.watch ?? {}) as Partial<WatchCareer>;
  const camp = (r.campaign ?? {}) as Partial<R14State["campaign"]>;
  return {
    wardenStance: stanceOr(r.wardenStance),
    stanceDay: numOr(r.stanceDay as number, 0),
    npcStance: stanceMap(r.npcStance),
    npcKids: numMap(r.npcKids),
    extinctions: Array.isArray(r.extinctions)
      ? r.extinctions
          .filter((e): e is ExtinctionRecord => !!e && typeof e === "object")
          .slice(-40)
      : [],
    extinctionChecked: Array.isArray(r.extinctionChecked)
      ? r.extinctionChecked.filter((e): e is string => typeof e === "string").slice(-120)
      : [],
    momentsSeen: Array.isArray(r.momentsSeen)
      ? r.momentsSeen.filter((e): e is string => typeof e === "string").slice(-40)
      : [],
    policy:
      r.policy && typeof r.policy === "object"
        ? {
            tier: String((r.policy as InsurancePolicy).tier ?? ""),
            beneficiary: String((r.policy as InsurancePolicy).beneficiary ?? "estate"),
            beneficiaryName: String((r.policy as InsurancePolicy).beneficiaryName ?? "your estate"),
            sinceDay: numOr((r.policy as InsurancePolicy).sinceDay as number, 0),
            missedPremiums: Math.max(0, numOr((r.policy as InsurancePolicy).missedPremiums as number, 0)),
          }
        : null,
    partnerCase: {
      stage: ["suspicion", "investigating", "proven", "cleared"].includes(String(pc.stage))
        ? (pc.stage as PartnerCase["stage"])
        : "none",
      evidence: Math.min(100, Math.max(0, numOr(pc.evidence as number, 0))),
      accidentDay: numOr(pc.accidentDay as number, 0),
      attempts: Math.max(0, numOr(pc.attempts as number, 0)),
      lastAttemptDay: numOr(pc.lastAttemptDay as number, -99),
      verdictDay: numOr(pc.verdictDay as number, 0),
      fledDay: numOr(pc.fledDay as number, 0),
    },
    schemes: Array.isArray(r.schemes)
      ? r.schemes
          .filter((e): e is NpcScheme => !!e && typeof e === "object")
          .slice(0, 6)
      : [],
    npcJailed: numMap(r.npcJailed),
    npcHeat: numMap(r.npcHeat),
    watch: {
      enlisted: w.enlisted === true,
      rank: Math.min(4, Math.max(0, numOr(w.rank as number, 0))),
      enlistedDay: numOr(w.enlistedDay as number, 0),
      dutyDay: numOr(w.dutyDay as number, 0),
      merit: Math.max(0, numOr(w.merit as number, 0)),
      casesClosed: Math.max(0, numOr(w.casesClosed as number, 0)),
      arrests: Math.max(0, numOr(w.arrests as number, 0)),
      coverFaction: typeof w.coverFaction === "string" ? w.coverFaction : "",
      coverSince: numOr(w.coverSince as number, 0),
      coverEvidence: Math.min(100, Math.max(0, numOr(w.coverEvidence as number, 0))),
      coverName: typeof w.coverName === "string" ? w.coverName : "",
    },
    loot: Array.isArray(r.loot)
      ? r.loot.filter((e): e is LootEntry => !!e && typeof e === "object").slice(0, 12)
      : [],
    campaign: {
      lastChapter: numOr(camp.lastChapter as number, 0),
      objectivesDone: Array.isArray(camp.objectivesDone)
        ? camp.objectivesDone.filter((e): e is string => typeof e === "string").slice(-24)
        : [],
      prepDone: Array.isArray(camp.prepDone)
        ? camp.prepDone.filter((e): e is string => typeof e === "string").slice(-12)
        : [],
    },
  };
}

export function defaultR15(): R15State {
  return {
    mood: 10,
    hunger: 30,
    lastMealDay: 0,
    hygiene: 60,
    lastBathDay: 0,
    appearance: 55,
    ill: "",
    illDays: 0,
    drunk: 0,
    workRep: {},
    workLevel: {},
    lifeSkills: [],
    evolution: "",
    respecUsed: false,
    hobbies: [],
    furnishings: [],
    boat: false,
    cart: false,
    cat: false,
    permits: [],
    schoolPaidDay: -99,
    charityDay: -99,
    confessionDay: -99,
    ritualsSeen: [],
    scamsSeen: 0,
    gossipDay: -99,
  };
}

function normalizeR15(raw: unknown): R15State {
  const d = defaultR15();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R15State>;
  const strList = (v: unknown, cap: number): string[] =>
    Array.isArray(v) ? v.filter((e): e is string => typeof e === "string").slice(0, cap) : [];
  const numMap = (m: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  };
  return {
    mood: Math.min(100, Math.max(-100, numOr(r.mood as number, 10))),
    hunger: Math.min(100, Math.max(0, numOr(r.hunger as number, 30))),
    lastMealDay: numOr(r.lastMealDay as number, 0),
    hygiene: Math.min(100, Math.max(0, numOr(r.hygiene as number, 60))),
    lastBathDay: numOr(r.lastBathDay as number, 0),
    appearance: Math.min(100, Math.max(0, numOr(r.appearance as number, 55))),
    ill: typeof r.ill === "string" ? r.ill : "",
    illDays: Math.max(0, numOr(r.illDays as number, 0)),
    drunk: Math.min(100, Math.max(0, numOr(r.drunk as number, 0))),
    workRep: numMap(r.workRep),
    workLevel: numMap(r.workLevel),
    lifeSkills: strList(r.lifeSkills, 8),
    evolution: typeof r.evolution === "string" ? r.evolution : "",
    respecUsed: r.respecUsed === true,
    hobbies: strList(r.hobbies, 6),
    furnishings: strList(r.furnishings, 10),
    boat: r.boat === true,
    cart: r.cart === true,
    cat: r.cat === true,
    permits: strList(r.permits, 8),
    schoolPaidDay: numOr(r.schoolPaidDay as number, -99),
    charityDay: numOr(r.charityDay as number, -99),
    confessionDay: numOr(r.confessionDay as number, -99),
    ritualsSeen: strList(r.ritualsSeen, 40),
    scamsSeen: Math.max(0, numOr(r.scamsSeen as number, 0)),
    gossipDay: numOr(r.gossipDay as number, -99),
  };
}

export function defaultR16(): R16State {
  return {
    chairCase: { witnesses: 0, ledgers: 0, turned: 0 },
    caseDay: 0,
    debtsHeld: 0,
    debtsCalled: 0,
    casedDay: 0,
    chairGuardUp: 0,
    lieutenants: {},
    lieutenantDay: {},
    chairFalls: 0,
    verifiedClues: [],
    falseLeads: [],
    checkedLeads: [],
    counterproof: 0,
    cassianDone: "",
  };
}

function normalizeR16(raw: unknown): R16State {
  const d = defaultR16();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R16State>;
  const strList = (v: unknown, cap: number): string[] =>
    Array.isArray(v) ? v.filter((e): e is string => typeof e === "string").slice(0, cap) : [];
  const numMap = (m: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  };
  const strMap = (m: unknown): Record<string, string> => {
    const out: Record<string, string> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "string") out[k] = v;
    return out;
  };
  const cc = r.chairCase && typeof r.chairCase === "object" ? r.chairCase : d.chairCase;
  return {
    chairCase: {
      witnesses: Math.min(3, Math.max(0, numOr(cc.witnesses as number, 0))),
      ledgers: Math.min(2, Math.max(0, numOr(cc.ledgers as number, 0))),
      turned: Math.min(2, Math.max(0, numOr(cc.turned as number, 0))),
    },
    caseDay: numOr(r.caseDay as number, 0),
    debtsHeld: Math.min(3, Math.max(0, numOr(r.debtsHeld as number, 0))),
    debtsCalled: Math.max(0, numOr(r.debtsCalled as number, 0)),
    casedDay: numOr(r.casedDay as number, 0),
    chairGuardUp: Math.min(3, Math.max(0, numOr(r.chairGuardUp as number, 0))),
    lieutenants: strMap(r.lieutenants),
    lieutenantDay: numMap(r.lieutenantDay),
    chairFalls: Math.max(0, numOr(r.chairFalls as number, 0)),
    verifiedClues: strList(r.verifiedClues, 12),
    falseLeads: Array.isArray(r.falseLeads)
      ? r.falseLeads
          .filter((l): l is { id: string; title: string } => !!l && typeof l === "object" && typeof (l as { id?: unknown }).id === "string" && typeof (l as { title?: unknown }).title === "string")
          .slice(0, 6)
      : [],
    checkedLeads: strList(r.checkedLeads, 12),
    counterproof: Math.max(0, numOr(r.counterproof as number, 0)),
    cassianDone: typeof r.cassianDone === "string" ? r.cassianDone : "",
  };
}

export function defaultR17(): R17State {
  return {
    capture: null,
    capturesSurvived: 0,
    ransomsPaid: 0,
    ransomsRefused: 0,
    rescuesDone: 0,
    escapesDone: 0,
    arrestManner: "",
    compliances: 0,
    resistances: 0,
    ladderDay: {},
    poster: { terms: "alive", reward: 25, postedDay: 0, softened: 0 },
    posterTorn: 0,
    approval: 55,
    officials: {},
    decrees: [],
    registryFound: false,
    registryRead: false,
    registryAltered: false,
    registryBurned: false,
    registryScore: 0,
    evidence: [],
    shadowMissions: {},
    labFound: false,
    labRaided: false,
    labShutDown: false,
    labSupplied: 0,
    researchStolen: false,
    escapees: [],
    exposed: false,
    archiveFate: "",
    martialLawUntil: 0,
    theaterDay: {},
    safehouseFor: "",
    press: {},
    leaksGiven: 0,
    cassianTrust: 0,
    secretsTold: [],
    claims: [],
    factsKnown: [],
    cassianKills: [],
    cassianSpends: [],
    patternSeen: false,
    vigilRegard: 0,
    vigilFate: "",
    govDay: {},
  };
}

function normalizeR17(raw: unknown): R17State {
  const d = defaultR17();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R17State>;
  const num = (v: unknown, fb: number): number =>
    typeof v === "number" && Number.isFinite(v) ? v : fb;
  const strList = (v: unknown, cap: number): string[] =>
    Array.isArray(v) ? v.filter((e): e is string => typeof e === "string").slice(0, cap) : [];
  const numMap = (m: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  };
  const strMap = (m: unknown): Record<string, string> => {
    const out: Record<string, string> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "string") out[k] = v;
    return out;
  };
  const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const cap = r.capture && typeof r.capture === "object" ? r.capture : null;
  const poster = r.poster && typeof r.poster === "object" ? r.poster : d.poster;
  const officials: Record<string, GovOfficialState> = {};
  if (r.officials && typeof r.officials === "object") {
    for (const [k, v] of Object.entries(r.officials as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const o = v as Partial<GovOfficialState>;
      officials[k] = {
        stance: clampN(num(o.stance, 0), -100, 100),
        fate: typeof o.fate === "string" ? o.fate : "",
        turned: o.turned === true,
        blackmailed: o.blackmailed === true,
      };
    }
  }
  return {
    capture: cap
      ? {
          who: typeof cap.who === "string" ? cap.who : "warden",
          whoName: typeof cap.whoName === "string" ? cap.whoName : "The Warden",
          captor: typeof cap.captor === "string" ? cap.captor : "ledger",
          captorName: typeof cap.captorName === "string" ? cap.captorName : "The Pale Ledger",
          kind: cap.kind === "bait" ? "bait" : "ransom",
          ransom: Math.max(0, num(cap.ransom, 0)),
          takenDay: num(cap.takenDay, 0),
          deadlineDay: num(cap.deadlineDay, 0),
          baitFor: typeof cap.baitFor === "string" ? cap.baitFor : "",
          escalated: cap.escalated === true,
          negotiated: cap.negotiated === true,
        }
      : null,
    capturesSurvived: Math.max(0, num(r.capturesSurvived, 0)),
    ransomsPaid: Math.max(0, num(r.ransomsPaid, 0)),
    ransomsRefused: Math.max(0, num(r.ransomsRefused, 0)),
    rescuesDone: Math.max(0, num(r.rescuesDone, 0)),
    escapesDone: Math.max(0, num(r.escapesDone, 0)),
    arrestManner:
      r.arrestManner === "pending" || r.arrestManner === "complied" || r.arrestManner === "resisted" || r.arrestManner === "fled"
        ? r.arrestManner
        : "",
    compliances: Math.max(0, num(r.compliances, 0)),
    resistances: Math.max(0, num(r.resistances, 0)),
    ladderDay: numMap(r.ladderDay),
    poster: {
      terms: poster.terms === "dead" || poster.terms === "dead-or-alive" ? poster.terms : "alive",
      reward: Math.max(0, num(poster.reward, 25)),
      postedDay: num(poster.postedDay, 0),
      softened: Math.max(0, num(poster.softened, 0)),
    },
    posterTorn: Math.max(0, num(r.posterTorn, 0)),
    approval: clampN(num(r.approval, 55), 0, 100),
    officials,
    decrees: Array.isArray(r.decrees)
      ? r.decrees
          .filter((x): x is { day: number; text: string } => !!x && typeof x === "object" && typeof (x as { text?: unknown }).text === "string")
          .slice(-8)
      : [],
    registryFound: r.registryFound === true,
    registryRead: r.registryRead === true,
    registryAltered: r.registryAltered === true,
    registryBurned: r.registryBurned === true,
    registryScore: clampN(num(r.registryScore, 0), -100, 100),
    evidence: Array.isArray(r.evidence)
      ? r.evidence
          .filter((e): e is EvidenceItem => !!e && typeof e === "object" && typeof (e as { id?: unknown }).id === "string")
          .slice(0, 24)
      : [],
    shadowMissions: strMap(r.shadowMissions),
    labFound: r.labFound === true,
    labRaided: r.labRaided === true,
    labShutDown: r.labShutDown === true,
    labSupplied: Math.max(0, num(r.labSupplied, 0)),
    researchStolen: r.researchStolen === true,
    escapees: Array.isArray(r.escapees)
      ? r.escapees
          .filter((e): e is EscapeeState => !!e && typeof e === "object" && typeof (e as { id?: unknown }).id === "string")
          .slice(0, 8)
      : [],
    exposed: r.exposed === true,
    archiveFate:
      r.archiveFate === "published" || r.archiveFate === "sold" || r.archiveFate === "burned" || r.archiveFate === "wielded"
        ? r.archiveFate
        : "",
    martialLawUntil: Math.max(0, num(r.martialLawUntil, 0)),
    theaterDay: numMap(r.theaterDay),
    safehouseFor: typeof r.safehouseFor === "string" ? r.safehouseFor : "",
    press: numMap(r.press),
    leaksGiven: Math.max(0, num(r.leaksGiven, 0)),
    cassianTrust: clampN(num(r.cassianTrust, 0), 0, 100),
    secretsTold: strList(r.secretsTold, 12),
    claims: Array.isArray(r.claims)
      ? r.claims
          .filter((c): c is CassianClaim => !!c && typeof c === "object" && typeof (c as { id?: unknown }).id === "string")
          .slice(0, 24)
      : [],
    factsKnown: strList(r.factsKnown, 24),
    cassianKills: Array.isArray(r.cassianKills)
      ? r.cassianKills
          .filter((k): k is CassianKill => !!k && typeof k === "object" && typeof (k as { victim?: unknown }).victim === "string")
          .slice(0, 24)
      : [],
    cassianSpends: strList(r.cassianSpends, 12),
    patternSeen: r.patternSeen === true,
    vigilRegard: clampN(num(r.vigilRegard, 0), -100, 100),
    vigilFate: typeof r.vigilFate === "string" ? r.vigilFate : "",
    govDay: numMap(r.govDay),
  };
}

export function defaultR18(): R18State {
  return {
    govTrueKarma: -92,
    govPublicKarma: 64,
    karmaRevealed: false,
    karmaPaper: 0,
    govFallen: "",
    govFallenDay: 0,
    unrestDays: 0,
    regime: null,
    interregnumDays: 0,
    discovered: false,
    discoveredDay: 0,
    cassianStanding: 85,
    cassianPublicKarma: 40,
    comebackMoves: [],
    comebacksExposed: 0,
    openPlays: 0,
    attributedChains: 0,
    rageMode: "",
    rageUntil: 0,
    rageTarget: "",
    lifeStoryKnown: false,
    intentionsKnown: false,
    leads: [],
    leadsVerified: 0,
    leadsFollowed: 0,
    plantsSeen: 0,
    accusationsMade: 0,
    falseAccusations: 0,
    npcKarma: {},
    npcStanding: {},
    deemedNpc: [],
    districtMood: {},
    prevNpcHeat: {},
    prevNpcJailed: {},
    microDay: 0,
    microCount: 0,
    friction: 0,
    frictionDay: 0,
    frictionFired: false,
    r18Day: {},
  };
}

function normalizeR18(raw: unknown): R18State {
  const d = defaultR18();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R18State>;
  const num = (v: unknown, fb: number): number =>
    typeof v === "number" && Number.isFinite(v) ? v : fb;
  const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const numMap = (m: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  };
  const strList = (v: unknown, cap: number): string[] =>
    Array.isArray(v) ? v.filter((e): e is string => typeof e === "string").slice(0, cap) : [];
  const reg = r.regime && typeof r.regime === "object" ? (r.regime as RegimeState) : null;
  return {
    govTrueKarma: clampN(num(r.govTrueKarma, d.govTrueKarma), -100, 100),
    govPublicKarma: clampN(num(r.govPublicKarma, d.govPublicKarma), -100, 100),
    karmaRevealed: r.karmaRevealed === true,
    karmaPaper: Math.max(0, Math.floor(num(r.karmaPaper, 0))),
    govFallen:
      r.govFallen === "exposure" || r.govFallen === "collapse" || r.govFallen === "law" || r.govFallen === "coup"
        ? r.govFallen
        : "",
    govFallenDay: Math.max(0, num(r.govFallenDay, 0)),
    unrestDays: Math.max(0, Math.floor(num(r.unrestDays, 0))),
    regime: reg
      ? {
          kind: reg.kind === "ally" || reg.kind === "child" ? reg.kind : "warden",
          rulerId: typeof reg.rulerId === "string" ? reg.rulerId : "warden",
          rulerName: typeof reg.rulerName === "string" ? reg.rulerName : "The Warden",
          sinceDay: Math.max(0, num(reg.sinceDay, 0)),
          nature: clampN(num(reg.nature, 0), -100, 100),
          drift: clampN(num(reg.drift, 0), -100, 100),
          stability: clampN(num(reg.stability, 50), 0, 100),
          publicKarma: clampN(num(reg.publicKarma, 0), -100, 100),
          useMachinery: reg.useMachinery === true,
          machineryUsed: Math.max(0, Math.floor(num(reg.machineryUsed, 0))),
          pendingEvent: typeof reg.pendingEvent === "string" ? reg.pendingEvent : "",
          pendingSince: Math.max(0, num(reg.pendingSince, 0)),
          eventsResolved: Math.max(0, Math.floor(num(reg.eventsResolved, 0))),
          becameVillain: reg.becameVillain === true,
        }
      : null,
    interregnumDays: Math.max(0, Math.floor(num(r.interregnumDays, 0))),
    discovered: r.discovered === true,
    discoveredDay: Math.max(0, num(r.discoveredDay, 0)),
    cassianStanding: clampN(num(r.cassianStanding, 85), 0, 100),
    cassianPublicKarma: clampN(num(r.cassianPublicKarma, 40), -100, 100),
    comebackMoves: Array.isArray(r.comebackMoves)
      ? r.comebackMoves
          .filter((m): m is { day: number; kind: string } => !!m && typeof m === "object" && typeof (m as { kind?: unknown }).kind === "string")
          .slice(0, 24)
      : [],
    comebacksExposed: Math.max(0, Math.floor(num(r.comebacksExposed, 0))),
    openPlays: Math.max(0, Math.floor(num(r.openPlays, 0))),
    attributedChains: Math.max(0, Math.floor(num(r.attributedChains, 0))),
    rageMode:
      r.rageMode === "kidnap" || r.rageMode === "kill" || r.rageMode === "quiet" ? r.rageMode : "",
    rageUntil: Math.max(0, Math.floor(num(r.rageUntil, 0))),
    rageTarget: typeof r.rageTarget === "string" ? r.rageTarget.slice(0, 60) : "",
    lifeStoryKnown: r.lifeStoryKnown === true,
    intentionsKnown: r.intentionsKnown === true,
    leads: Array.isArray(r.leads)
      ? r.leads
          .filter((l): l is LeadRecord => !!l && typeof l === "object" && typeof (l as { id?: unknown }).id === "string")
          .slice(0, 12)
      : [],
    leadsVerified: Math.max(0, Math.floor(num(r.leadsVerified, 0))),
    leadsFollowed: Math.max(0, Math.floor(num(r.leadsFollowed, 0))),
    plantsSeen: Math.max(0, Math.floor(num(r.plantsSeen, 0))),
    accusationsMade: Math.max(0, Math.floor(num(r.accusationsMade, 0))),
    falseAccusations: Math.max(0, Math.floor(num(r.falseAccusations, 0))),
    npcKarma: numMap(r.npcKarma),
    npcStanding: numMap(r.npcStanding),
    deemedNpc: strList(r.deemedNpc, 25),
    districtMood: numMap(r.districtMood),
    prevNpcHeat: numMap(r.prevNpcHeat),
    prevNpcJailed: numMap(r.prevNpcJailed),
    microDay: Math.max(0, num(r.microDay, 0)),
    microCount: Math.max(0, Math.floor(num(r.microCount, 0))),
    friction: clampN(num(r.friction, 0), -30, 30),
    frictionDay: Math.max(0, num(r.frictionDay, 0)),
    frictionFired: r.frictionFired === true,
    r18Day: numMap(r.r18Day),
  };
}

export function defaultR20(): R20State {
  return {
    knowledge: {},
    knowledgeDay: {},
    puppetKnown: false,
    truthsTold: 0,
    pressSeen: 0,
    arcs: [],
    letters: [],
    classifieds: [],
    pressBook: [],
    interview: null,
    interviewsGiven: 0,
    refusalsPrinted: 0,
    marketShock: null,
    specialDays: [],
    rumorsPlanted: 0,
    rumorsDebunked: 0,
    fate: "",
    fateDay: 0,
    gemDay: 0,
    gemFound: false,
    gemName: "",
    gemBornDay: 0,
    gemChoice: "",
    gemCaregiver: "",
    gemVisits: 0,
    jailNet: 0,
    jailPlots: [],
    jailStopped: 0,
    jailLanded: 0,
    jailNextPlot: 0,
    jailIsolated: false,
    returnDay: 0,
    returned: false,
    r20Day: {},
  };
}

function normalizeR20(raw: unknown): R20State {
  const d = defaultR20();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R20State>;
  const num = (v: unknown, fb: number): number =>
    typeof v === "number" && Number.isFinite(v) ? v : fb;
  const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const numMap = (m: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (m && typeof m === "object")
      for (const [k, v] of Object.entries(m as Record<string, unknown>))
        if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  };
  const knowledge: Record<string, KnowledgeState> = {};
  if (r.knowledge && typeof r.knowledge === "object")
    for (const [k, v] of Object.entries(r.knowledge as Record<string, unknown>))
      if (v === "knows" || v === "suspects" || v === "ignorant") knowledge[k] = v;
  const newsList = (v: unknown, cap: number): NewsItem[] =>
    Array.isArray(v)
      ? v
          .filter((n): n is NewsItem => !!n && typeof n === "object" && typeof (n as NewsItem).headline === "string")
          .slice(-cap)
      : [];
  const iv = r.interview && typeof r.interview === "object" ? r.interview : null;
  const shock = r.marketShock && typeof r.marketShock === "object" ? r.marketShock : null;
  return {
    knowledge,
    knowledgeDay: numMap(r.knowledgeDay),
    puppetKnown: r.puppetKnown === true,
    truthsTold: Math.max(0, Math.floor(num(r.truthsTold, 0))),
    pressSeen: Math.max(0, Math.floor(num(r.pressSeen, 0))),
    arcs: Array.isArray(r.arcs)
      ? r.arcs
          .filter((a): a is PressArc => !!a && typeof a === "object" && typeof (a as PressArc).id === "string")
          .slice(0, 12)
      : [],
    letters: Array.isArray(r.letters)
      ? r.letters
          .filter((l): l is PressLetter => !!l && typeof l === "object" && typeof (l as PressLetter).text === "string")
          .slice(-20)
      : [],
    classifieds: Array.isArray(r.classifieds)
      ? r.classifieds
          .filter((c): c is ClassifiedNote => !!c && typeof c === "object" && typeof (c as ClassifiedNote).text === "string")
          .slice(0, 8)
      : [],
    pressBook: newsList(r.pressBook, 60),
    interview: iv
      ? { topic: typeof iv.topic === "string" ? iv.topic.slice(0, 80) : "", day: Math.max(0, num(iv.day, 0)) }
      : null,
    interviewsGiven: Math.max(0, Math.floor(num(r.interviewsGiven, 0))),
    refusalsPrinted: Math.max(0, Math.floor(num(r.refusalsPrinted, 0))),
    marketShock: shock
      ? {
          label: typeof shock.label === "string" ? shock.label.slice(0, 80) : "",
          goodId: typeof shock.goodId === "string" ? shock.goodId : "",
          pct: clampN(num(shock.pct, 0), -40, 40),
          untilDay: Math.max(0, num(shock.untilDay, 0)),
        }
      : null,
    specialDays: Array.isArray(r.specialDays)
      ? r.specialDays.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).slice(-12)
      : [],
    rumorsPlanted: Math.max(0, Math.floor(num(r.rumorsPlanted, 0))),
    rumorsDebunked: Math.max(0, Math.floor(num(r.rumorsDebunked, 0))),
    fate:
      r.fate === "killed" || r.fate === "jailed" || r.fate === "free" ? r.fate : "",
    fateDay: Math.max(0, num(r.fateDay, 0)),
    gemDay: Math.max(0, num(r.gemDay, 0)),
    gemFound: r.gemFound === true,
    gemName: typeof r.gemName === "string" ? r.gemName.slice(0, 40) : "",
    gemBornDay: Math.max(0, num(r.gemBornDay, 0)),
    gemChoice:
      r.gemChoice === "taken" || r.gemChoice === "placed" || r.gemChoice === "left" ? r.gemChoice : "",
    gemCaregiver: typeof r.gemCaregiver === "string" ? r.gemCaregiver.slice(0, 40) : "",
    gemVisits: Math.max(0, Math.floor(num(r.gemVisits, 0))),
    jailNet: clampN(num(r.jailNet, 0), 0, 100),
    jailPlots: Array.isArray(r.jailPlots)
      ? r.jailPlots
          .filter((p): p is JailPlot => !!p && typeof p === "object" && typeof (p as JailPlot).id === "number")
          .slice(0, 4)
      : [],
    jailStopped: Math.max(0, Math.floor(num(r.jailStopped, 0))),
    jailLanded: Math.max(0, Math.floor(num(r.jailLanded, 0))),
    jailNextPlot: Math.max(0, num(r.jailNextPlot, 0)),
    jailIsolated: r.jailIsolated === true,
    returnDay: Math.max(0, num(r.returnDay, 0)),
    returned: r.returned === true,
    r20Day: numMap(r.r20Day),
  };
}

/** Round eighteen — THE DISCOVERY LAW. The quiet man is not named
 *  anywhere the player can see until the investigation itself earns
 *  the name: deep paper (five facts, two of them verified at the
 *  vault), the Exposure's printed piece, an unmasking, a bargain, a
 *  death, a life arrest — any road that truly arrives at him. Until
 *  one of those is true, every surface must speak of him the way the
 *  harbor does: as weather, as a hand, as a quiet man. This function
 *  is the single gate every render checks. */
export function cassianDiscovered(s: GameState): boolean {
  if (s.r18?.discovered) return true;
  if (s.flags?.includes("shadow_unmasked")) return true;
  if (s.r16 && s.r16.cassianDone !== "") return true;
  if (s.dead?.includes("cassian" as NpcId)) return true;
  if (s.r17?.factsKnown?.includes("cassian_census_hand")) return true;
  if ((s.shadow?.clues?.length ?? 0) >= 5 && (s.r16?.verifiedClues?.length ?? 0) >= 2) return true;
  return false;
}

/** How the game may speak of the quiet man on this surface, today. */
export function quietFigureName(s: GameState): string {
  return cassianDiscovered(s) ? "Cassian Wren" : "the quiet man";
}

/** The one name-rendering door: every surface that prints a soul's
 *  name goes through here, so the quiet man stays "the quiet man"
 *  until discovery — in lists, selects, chips, and threads alike. */
export function publicName(s: GameState | null | undefined, id: string): string {
  if (id === "cassian" && !(s && cassianDiscovered(s))) return "the quiet man";
  return CAST.find((c) => c.id === id)?.name ?? id;
}

/** Investigation paper is real before it is legible: the facts a
 *  Warden gathers DO contain the name — in registers, receipts, and
 *  baptismal ink — but a name in unexamined paper is not knowledge.
 *  Until discovery, renders of the shadow file pass through this:
 *  the name is present the way it is present in a sealed archive,
 *  which is to say, not yet. After discovery the paper reads whole. */
export function quietRedact(text: string, s: GameState): string {
  if (cassianDiscovered(s)) return text;
  return text
    .replace(/Cassian Auberon Wren/g, "the quiet man")
    .replace(/Cassian Wren/g, "the quiet man")
    .replace(/Cassian/g, "the quiet man")
    .replace(/a man named Wren/g, "a man named with a single initial")
    .replace(/\bWren\b/g, "the quiet clerk");
}

export function defaultR12(): R12State {
  return {
    protectionUntil: 0,
    protectionTier: "",
    evilDays: 0,
    deemedEvil: false,
    grudges: [],
    favor: null,
    ruinPlots: [],
    assassin: null,
    plantDeadline: 0,
    tasks: [],
    taskDay: 0,
    groupColor: "#9a6414",
    groupColor2: "#221d16",
    groupMark: "lantern",
    groupMotto: "",
    aliasName: "",
    aliasUntil: 0,
    aliasBlown: false,
    sharkOwed: 0,
    sharkPrincipal: 0,
    sharkDue: 0,
    sharkStage: 0,
    petKind: "",
    petName: "",
    petLoyalty: 50,
    letters: [],
    scars: [],
    willHeir: "",
    funerals: [],
    blackmail: null,
    witnessPending: 0,
    hunterLevel: 0,
    hunterName: "",
    worldEvent: "",
    worldEventUntil: 0,
    lastHealth: 100,
    lastDeathCount: 0,
    dreamsSeen: 0,
    hospitalVisits: 0,
    raidsDone: 0,
    raidsSuffered: 0,
    tipsSeen: [],
    apprentice: {},
    npcDeeds: {},
    suddenSpared: 0,
  };
}

function normalizeR12(raw: unknown): R12State {
  const d = defaultR12();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<R12State>;
  const num = (v: unknown, fb: number, lo = 0, hi = 100000) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, Math.floor(v)))
      : fb;
  const str = (v: unknown, fb: string, max = 200) =>
    typeof v === "string" ? v.slice(0, max) : fb;
  const castId = (v: unknown): v is NpcId =>
    typeof v === "string" && CAST.some((c) => c.id === v);
  return {
    protectionUntil: num(r.protectionUntil, 0),
    protectionTier: str(r.protectionTier, "", 24),
    evilDays: num(r.evilDays, 0, 0, 365),
    deemedEvil: r.deemedEvil === true,
    grudges: Array.isArray(r.grudges) ? r.grudges.filter(castId).slice(0, 25) : [],
    favor:
      r.favor && typeof r.favor === "object" && castId(r.favor.npc)
        ? {
            npc: r.favor.npc,
            kind: r.favor.kind === "wild" ? "wild" : "reasonable",
            text: str(r.favor.text, "", 400),
            gold: num(r.favor.gold, 0, 0, 500),
            dueDay: num(r.favor.dueDay, 0),
          }
        : null,
    ruinPlots: Array.isArray(r.ruinPlots)
      ? r.ruinPlots
          .filter(
            (p): p is R12RuinPlot =>
              !!p && typeof p === "object" && castId(p.npc) &&
              (p.kind === "spouse" || p.kind === "family" || p.kind === "fakenews" || p.kind === "pet"),
          )
          .map((p) => ({ npc: p.npc, kind: p.kind, dueDay: num(p.dueDay, 0) }))
          .slice(0, 8)
      : [],
    assassin:
      r.assassin && typeof r.assassin === "object" && castId(r.assassin.target)
        ? {
            target: r.assassin.target,
            price: num(r.assassin.price, 0, 0, 1000),
            dueDay: num(r.assassin.dueDay, 0),
            plant: r.assassin.plant === true,
          }
        : null,
    plantDeadline: num(r.plantDeadline, 0),
    tasks: Array.isArray(r.tasks)
      ? r.tasks
          .filter(
            (t): t is R12Task =>
              !!t && typeof t === "object" && typeof t.id === "string" && castId(t.giver),
          )
          .slice(0, 4)
      : [],
    taskDay: num(r.taskDay, 0),
    groupColor: str(r.groupColor, d.groupColor, 16),
    groupColor2: str(r.groupColor2, d.groupColor2, 16),
    groupMark: str(r.groupMark, d.groupMark, 24),
    groupMotto: str(r.groupMotto, "", 80),
    aliasName: str(r.aliasName, "", 40),
    aliasUntil: num(r.aliasUntil, 0),
    aliasBlown: r.aliasBlown === true,
    sharkOwed: num(r.sharkOwed, 0, 0, 10000),
    sharkPrincipal: Math.min(
      num(r.sharkOwed, 0, 0, 10000),
      num(r.sharkPrincipal, num(r.sharkOwed, 0, 0, 10000), 0, 10000),
    ),
    sharkDue: num(r.sharkDue, 0),
    sharkStage: num(r.sharkStage, 0, 0, 3),
    petKind: r.petKind === "dog" || r.petKind === "cat" ? r.petKind : "",
    petName: str(r.petName, "", 30),
    petLoyalty: num(r.petLoyalty, 50, 0, 100),
    letters: Array.isArray(r.letters)
      ? r.letters
          .filter(
            (l): l is R12Letter =>
              !!l && typeof l === "object" && typeof l.body === "string",
          )
          .slice(-30)
      : [],
    scars: Array.isArray(r.scars)
      ? [...new Set(r.scars.filter((x): x is string => typeof x === "string"))].slice(0, 8)
      : [],
    willHeir: str(r.willHeir, "", 40),
    funerals: Array.isArray(r.funerals) ? r.funerals.filter(castId).slice(0, 25) : [],
    blackmail:
      r.blackmail && typeof r.blackmail === "object" && castId(r.blackmail.npc)
        ? { npc: r.blackmail.npc, demand: num(r.blackmail.demand, 0, 0, 1000), dueDay: num(r.blackmail.dueDay, 0) }
        : null,
    witnessPending: num(r.witnessPending, 0, 0, 10),
    hunterLevel: num(r.hunterLevel, 0, 0, 3),
    hunterName: str(r.hunterName, "", 40),
    worldEvent: r.worldEvent === "plague" || r.worldEvent === "surge" ? r.worldEvent : "",
    worldEventUntil: num(r.worldEventUntil, 0),
    lastHealth: num(r.lastHealth, 100, 0, 100),
    lastDeathCount: num(r.lastDeathCount, 0, 0, 1000),
    dreamsSeen: num(r.dreamsSeen, 0, 0, 10000),
    hospitalVisits: num(r.hospitalVisits, 0, 0, 10000),
    raidsDone: num(r.raidsDone, 0, 0, 10000),
    raidsSuffered: num(r.raidsSuffered, 0, 0, 10000),
    tipsSeen: Array.isArray(r.tipsSeen)
      ? [...new Set(r.tipsSeen.filter((x): x is string => typeof x === "string"))].slice(0, 60)
      : [],
    apprentice:
      r.apprentice && typeof r.apprentice === "object" ? { ...r.apprentice } : {},
    npcDeeds:
      r.npcDeeds && typeof r.npcDeeds === "object" ? { ...r.npcDeeds } : {},
    suddenSpared: num(r.suddenSpared, 0, 0, 10000),
  };
}

const numOr = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : fallback;

/** Append a line to the Warden's journal. Capped — a diary that kept
 *  everything would sink the save; the freshest forty entries stay.
 *  Round twenty-eight: a page that already stands in the book word
 *  for word is never written a second time — a chapter's turn is
 *  one page, however often the story re-enters the chapter's door. */
export function addJournal(
  s: GameState,
  title: string,
  text: string,
): GameState {
  if (s.journal.some((j) => j.title === title && j.text === text)) return s;
  return {
    ...s,
    journal: [...s.journal, { day: s.day, title, text }].slice(-40),
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export interface AppliedChange {
  label: string;
  delta: number;
}

/** Round eighteen — THE KARMA SCALE, published. Karma in Vesskar is
 *  judged the way people actually judge: by the deed's real weight,
 *  its cost, and who it fell on — never by how nice the dialogue
 *  option sounded. This table is printed in Help and the Codex,
 *  and the judging layer below enforces its floor and its ceiling:
 *  trivial acts move nothing on their own, small kindnesses
 *  diminish when farmed, and weighty deeds always count in full.
 *  The TRUE score reflects the deed itself; reputation — the
 *  public echo — is a separate number that witnesses and belief
 *  move, exactly as the Registry's two-number design requires. */
export const KARMA_TIERS: { band: string; range: string; examples: string }[] = [
  {
    band: "A life, a death, a soul's fate",
    range: "±18 to ±40",
    examples: "Murder. Saving a life at real risk to your own. Framing an innocent into the cells. Mercy shown to a sworn enemy who was yours to finish. A betrayal that ends a family.",
  },
  {
    band: "Grave harm, grave mercy",
    range: "±10 to ±17",
    examples: "Betraying a trust that was placed in you. Ruining a household. Freeing the condemned at cost to yourself. Exposing a great lie when silence would have paid. A false accusation made in public.",
  },
  {
    band: "Real help, real harm",
    range: "±5 to ±9",
    examples: "Generosity that actually costs you. Theft with a victim's face on it. Honesty that loses you money or friends. Cruelty done where it will be remembered. A crime with witnesses.",
  },
  {
    band: "Small real stakes",
    range: "±3 to ±4",
    examples: "A purse returned. A small debt forgiven. A blow struck in anger. A confidence kept when breaking it was free. The first two such deeds a day count whole; farmed beyond that, they fade — the harbor can tell the difference between character and routine.",
  },
  {
    band: "Friction — moves nothing alone",
    range: "±0 to ±2",
    examples: "Rudeness. Haggling. Small talk. A door held or not held. A kind word with nothing behind it. Karma is not a mood and it is not manners: these register only as a day-long PATTERN — ten points of friction in a dawn move the needle by 3, because a pattern is character, and character is what the book keeps.",
  },
];

/** Judge a raw karma delta by the scale above. Returns the delta
 *  that actually lands on the true score. The laws, in code:
 *  (1) |d| ≤ 2 is friction — absorbed into the day's tally; only a
 *      pattern (≥10 in a dawn) moves the needle, by 3, and only
 *      ONCE per dawn however deep the pile grows.
 *  (2) Small positive deeds (+3..+5) diminish within a dawn: the
 *      first two count whole, the third counts half, the rest are
 *      routine and count for nothing. Harm never diminishes — a
 *      fourth small cruelty is still a cruelty.
 *  (3) Weighty deeds (|d| ≥ 6) always land in full, either way:
 *      intent and outcome are already priced into their size by
 *      the authored scale and the freeform judge's brief.
 *  NPCs are judged by the same scale in the world's own book
 *  (round18's processWorldBook books only weighty deeds). */
export function judgeKarmaDelta(next: GameState, raw: number): number {
  if (raw === 0) return 0;
  const book = next.r18;
  if (Math.abs(raw) <= 2) {
    const sameDay = book.frictionDay === next.day;
    const friction = sameDay ? book.friction : 0;
    const fired = sameDay ? book.frictionFired : false;
    const tally = clamp(friction + raw, -30, 30);
    // A day has ONE shape: the pattern moves the needle once, by 3,
    // however many trivial acts pile up behind it. Spammed
    // micro-kindness past the pattern is weather, not character.
    let applied = 0;
    let nowFired = fired;
    if (!fired && Math.abs(tally) >= 10) {
      applied = Math.sign(tally) * 3;
      nowFired = true;
    }
    next.r18 = { ...book, friction: tally, frictionDay: next.day, frictionFired: nowFired };
    return applied;
  }
  if (raw >= 3 && raw <= 5) {
    const count = book.microDay === next.day ? book.microCount : 0;
    const applied = count <= 1 ? raw : count === 2 ? Math.ceil(raw / 2) : 0;
    next.r18 = { ...book, microDay: next.day, microCount: count + 1 };
    return applied;
  }
  return raw;
}

/** Apply an effects block, returning the new state and a readable list of
 *  what changed (for the consequence panel). */

/** Reconcile the lifetime gold book at a persist boundary.
 *  Invariant after: gold = goldBaseline + (goldEarned - goldSpent)
 *  is false by construction — instead baseline is reset to
 *  gold - (earned - spent), and any uncounted purse movement
 *  since the last reconcile lands in earned or spent. A save
 *  with no baseline anchors at its current purse: the past is
 *  not retroactively invented. */
export function reconcileGoldStats<T extends GameState>(s: T): T {
  const stats = { ...s.stats };
  const flowEarned = Math.max(0, Math.floor(stats.goldFlowEarned ?? 0));
  const flowSpent = Math.max(0, Math.floor(stats.goldFlowSpent ?? 0));
  stats.goldEarned += flowEarned;
  stats.goldSpent += flowSpent;
  delete stats.goldFlowEarned;
  delete stats.goldFlowSpent;
  if (stats.goldBaseline === undefined) {
    stats.goldBaseline = s.gold - (stats.goldEarned - stats.goldSpent);
    return { ...s, stats };
  }
  const expected = stats.goldBaseline + (stats.goldEarned - stats.goldSpent);
  const uncounted = s.gold - expected;
  if (uncounted > 0) stats.goldEarned += uncounted;
  if (uncounted < 0) stats.goldSpent += -uncounted;
  stats.goldBaseline = s.gold - (stats.goldEarned - stats.goldSpent);
  return { ...s, stats };
}

/** Record a direct purse movement's gross amount for the lifetime
 *  book. Use only where gold was moved directly (shop, cargo,
 *  merchant coin) rather than through applyEffects, which already
 *  counts its own movement. Reconcile consumes the pending flow. */
export function recordGoldFlow<T extends GameState>(s: T, delta: number): T {
  const amount = Math.floor(Math.abs(delta));
  if (!amount) return s;
  return {
    ...s,
    stats: {
      ...s.stats,
      ...(delta > 0
        ? { goldFlowEarned: Math.max(0, Math.floor(s.stats.goldFlowEarned ?? 0)) + amount }
        : { goldFlowSpent: Math.max(0, Math.floor(s.stats.goldFlowSpent ?? 0)) + amount }),
    },
  };
}

/** Own-money movement (bank vault, loan principal): shift the
 *  baseline by the purse delta so reconcile counts it as
 *  neither earned nor spent. */
export function shiftGoldBaseline<T extends GameState>(s: T, purseDelta: number): T {
  if (s.stats.goldBaseline === undefined) return s;
  return { ...s, stats: { ...s.stats, goldBaseline: s.stats.goldBaseline + purseDelta } };
}

export function applyEffects(
  state: GameState,
  effects: Effects,
): { state: GameState; changes: AppliedChange[] } {
  const next: GameState = {
    ...state,
    relationships: { ...state.relationships },
    factions: { ...state.factions },
    flags: [...state.flags],
    inventory: { ...state.inventory },
    injuries: [...state.injuries],
    buffs: [...state.buffs],
    loyalty: { ...state.loyalty },
    dead: [...state.dead],
    deaths: [...state.deaths],
    allies: [...state.allies],
    allyMissions: [...state.allyMissions],
    stats: { ...state.stats },
    children: state.children.map((c) => ({ ...c, traits: [...c.traits] })),
    businesses: state.businesses.map((b) => ({ ...b, staff: [...b.staff] })),
    lineage: [...state.lineage],
    villainReigns: state.villainReigns.map((r) => ({ ...r })),
    dread: { ...state.dread },
    respect: { ...state.respect },
    news: [...state.news],
    bank: { ...state.bank },
    contingencies: state.contingencies.map((c) => ({ ...c })),
    hits: state.hits.map((h) => ({ ...h })),
    revengeDue: state.revengeDue.map((r) => ({ ...r })),
    kin: state.kin.map((k) => ({ ...k })),
    shadow: { ...state.shadow, clues: [...state.shadow.clues] },
    heist: state.heist ? { ...state.heist, crew: [...state.heist.crew] } : null,
    castAges: { ...state.castAges },
    castSick: { ...state.castSick },
    undertakings: { ...state.undertakings },
    worldMark: { ...state.worldMark },
    journal: state.journal,
    base: { ...state.base, stash: { ...state.base.stash } },
    // Only the freshest word around the harbor is ever shown or read back;
    // keeping the whole history would grow the save without bound.
    // Round twenty-eight: the same word never stacks on itself — if
    // it is already the freshest note, the moment was recorded once
    // and that is the record.
    worldNotes: effects.worldNote
      ? state.worldNotes[0] === effects.worldNote
        ? state.worldNotes
        : [effects.worldNote, ...state.worldNotes].slice(0, 12)
      : state.worldNotes,
  };
  const changes: AppliedChange[] = [];
  const stat = (
    key: "reputation" | "karma" | "power" | "wealth",
    label: string,
    lo: number,
    hi: number,
  ) => {
    const d = effects[key];
    if (d) {
      const before = next[key];
      next[key] = clamp(next[key] + d, lo, hi);
      const actual = next[key] - before;
      if (actual !== 0) changes.push({ label, delta: actual });
    }
  };
  stat("reputation", "Reputation", 0, 100);
  // Karma passes through the judging layer (the realism scale):
  // the change list reports what actually landed, not what was asked.
  if (effects.karma) {
    const applied = judgeKarmaDelta(next, effects.karma);
    if (applied !== 0) {
      const beforeK = next.karma;
      next.karma = clamp(next.karma + applied, -100, 100);
      const actualK = next.karma - beforeK;
      if (actualK !== 0) changes.push({ label: "Karma", delta: actualK });
    }
  }
  stat("power", "Power", 0, 100);
  stat("wealth", "Wealth", 0, 100);
  if (effects.health) {
    const before = next.health;
    next.health = clamp(next.health + effects.health, 0, 100);
    const actual = next.health - before;
    if (actual !== 0) changes.push({ label: "Health", delta: actual });
  }
  if (effects.gold) {
    const before = next.gold;
    next.gold = Math.max(0, next.gold + effects.gold);
    const moved = next.gold - before;
    if (moved > 0) next.stats.goldEarned += moved;
    if (moved < 0) next.stats.goldSpent += -moved;
    if (moved !== 0) changes.push({ label: "Gold", delta: moved });
  }
  if (effects.npcs) {
    for (const [id, d] of Object.entries(effects.npcs)) {
      if (!d) continue;
      const npcId = id as NpcId;
      if (next.dead.includes(npcId)) continue; // the dead keep their score
      const beforeRel = next.relationships[npcId] ?? 0;
      next.relationships[npcId] = clamp(beforeRel + d, -100, 100);
      const actualRel = next.relationships[npcId] - beforeRel;
      if (actualRel >= 5) next.stats.helped += 1;
      if (actualRel <= -5) next.stats.harmed += 1;
      const info = CAST.find((c) => c.id === npcId);
      if (actualRel !== 0)
        changes.push({ label: info ? info.name.split(" ")[0]! : id, delta: actualRel });
    }
  }
  if (effects.factions) {
    const gains: { id: FactionId; d: number }[] = [];
    for (const [id, d] of Object.entries(effects.factions)) {
      if (!d) continue;
      const fId = id as FactionId;
      if (!(fId in next.factions)) continue;
      const beforeF = next.factions[fId];
      next.factions[fId] = clamp(beforeF + d, 0, 100);
      const actualF = next.factions[fId] - beforeF;
      if (actualF !== 0)
        changes.push({ label: FACTION_NAMES[fId].replace("The ", ""), delta: actualF });
      if (actualF > 0) gains.push({ id: fId, d: actualF });
    }
    // Rivalry: rise fast with one house and its enemies cool on you.
    for (const g of gains) {
      if (g.d < 6) continue;
      for (const rival of FACTION_RIVALS[g.id]) {
        const slip = -Math.min(4, Math.floor(g.d / 3));
        if (slip === 0) continue;
        const beforeR = next.factions[rival];
        next.factions[rival] = clamp(beforeR + slip, 0, 100);
        const actualR = next.factions[rival] - beforeR;
        if (actualR !== 0)
          changes.push({
            label: `${FACTION_NAMES[rival].replace("The ", "")} (rivalry)`,
            delta: actualR,
          });
      }
    }
  }
  if (effects.fatigue) {
    const before = next.fatigue;
    next.fatigue = clamp(next.fatigue + effects.fatigue, 0, 100);
    const actual = next.fatigue - before;
    if (actual !== 0) changes.push({ label: "Fatigue", delta: actual });
  }
  if (effects.heat) {
    const before = next.heat;
    next.heat = clamp(next.heat + effects.heat, 0, 100);
    const actual = next.heat - before;
    if (actual !== 0) changes.push({ label: "Wanted", delta: actual });
  }
  if (effects.injury && INJURIES[effects.injury]) {
    if (!next.injuries.some((i) => i.id === effects.injury)) {
      next.injuries = [...next.injuries, { id: effects.injury!, daysLeft: 3 }];
      changes.push({ label: `Injured: ${INJURIES[effects.injury]!.name}`, delta: 0 });
    }
  }
  if (effects.cureInjury && next.injuries.length > 0) {
    const cured = next.injuries[0]!;
    next.injuries = next.injuries.slice(1);
    changes.push({ label: `Treated: ${INJURIES[cured.id]?.name ?? "wound"}`, delta: 0 });
  }
  if (effects.buff && BUFFS[effects.buff]) {
    next.buffs = [
      ...next.buffs.filter((b) => b.id !== effects.buff),
      { id: effects.buff, left: BUFFS[effects.buff]!.duration },
    ];
    changes.push({ label: BUFFS[effects.buff]!.name, delta: 0 });
  }
  if (effects.loyalty) {
    for (const [id, d] of Object.entries(effects.loyalty)) {
      if (!d) continue;
      const npcId = id as NpcId;
      if (next.dead.includes(npcId)) continue;
      const beforeL = next.loyalty[npcId] ?? 50;
      next.loyalty[npcId] = clamp(beforeL + d, 0, 100);
      const actualL = next.loyalty[npcId] - beforeL;
      const info = CAST.find((c) => c.id === npcId);
      if (actualL !== 0)
        changes.push({
          label: `${info ? info.name.split(" ")[0]! : id} — loyalty`,
          delta: actualL,
        });
    }
  }
  if (effects.kill && !next.dead.includes(effects.kill)) {
    const victim = CAST.find((c) => c.id === effects.kill);
    next.dead = [...next.dead, effects.kill];
    next.deaths = [
      ...next.deaths,
      {
        npcId: effects.kill,
        day: next.day,
        cause: effects.killCause ?? "Died by the Warden's choices",
        by: effects.killBy,
      },
    ];
    next.allies = next.allies.filter((a) => a !== effects.kill);
    next.allyMissions = next.allyMissions.filter((m) => m.npcId !== effects.kill);
    next.journal = [
      ...next.journal,
      {
        day: next.day,
        title: `† ${victim?.name ?? effects.kill}`,
        text: `${victim?.name ?? "Someone"} is dead, and the harbor will lay it at my door or at my feet — ${effects.killCause ?? "gone, by the turning of my choices"}. I keep writing it here so I can't pretend later that I don't remember how it happened.`,
      },
    ].slice(-40);
    changes.push({ label: `† ${victim?.name ?? effects.kill} — dead`, delta: 0 });
  }
  if (effects.items) {
    for (const [id, d] of Object.entries(effects.items)) {
      if (!d) continue;
      const beforeQty = next.inventory[id] ?? 0;
      const qty = Math.max(0, beforeQty + d);
      if (qty === 0) delete next.inventory[id];
      else next.inventory[id] = qty;
      const actualQty = qty - beforeQty;
      if (actualQty !== 0) changes.push({ label: "Goods", delta: actualQty });
    }
  }
  if (effects.flags) {
    for (const f of effects.flags) {
      if (!next.flags.includes(f)) next.flags.push(f);
    }
  }
  return { state: next, changes };
}

export const hasFlag = (s: GameState, f: string) => s.flags.includes(f);

/** Visible, plain-language statuses for the city's key places — these shift
 *  as flags land and factions rise or fall. */
export function locationStatuses(
  s: GameState,
): { name: string; status: string }[] {
  const docks = hasFlag(s, "grain_opened")
    ? "Grain stores stand open; dock families eat, and say your name at table."
    : s.factions.docks < 30
      ? "Barricades of crates at the crane rows. The crews work slow, and watch you."
      : s.factions.docks >= 70
        ? "The cranes fly your colors. Crews race to unload for the Warden's post."
        : "Crane crews load and haul, waiting to see which way the wind blows.";
  const warehouse = hasFlag(s, "warehouse_burned")
    ? "The Guild warehouse is a blackened shell; scaffolds rise over the ash."
    : s.factions.guild < 30
      ? "Guild factors shutter their windows when your patrol passes."
      : s.factions.guild >= 70
        ? "Guild gold is rebuilding the east pier — with the Guild's name on it."
        : "Ledgers, scales, and sealed medicine crates under Guild lock and key.";
  const watch = hasFlag(s, "watch_purged")
    ? "Half the Watch house stands empty. The other half stands straighter."
    : s.factions.watch < 30
      ? "Watch patrols 'lose' your orders. Lanterns go unlit on your street."
      : s.factions.watch >= 70
        ? "Watch lanterns burn in double rows along the Warden's route."
        : "Boots on cobbles, lanterns lit, orders followed — mostly.";
  const bell = hasFlag(s, "bell_rung")
    ? "The great bell hangs re-hung and gleaming. It has rung once in your tenure."
    : hasFlag(s, "bell_guild")
      ? "Guild coin paid for the bell's repairs. The Guild's mark is carved by the rope."
      : "The storm-cracked bell hangs silent. On still nights, people swear it hums.";
  const market =
    s.gold >= 80
      ? "Kasper's stalls groan with goods, and every fence in the lower wards knows the Warden shops well."
      : "Lanterns and canvas stalls: medicine, blades, rope, secrets — everything priced, nothing labeled with its real cost.";
  const ledger =
    s.relationships.vex <= -60
      ? "The Creditor's agents no longer bother with courtesy. Debts are being called in early, all over the lower wards."
      : s.relationships.vex >= 20
        ? "Pale Ledger clerks bow to you in the street. Half the harbor finds that more frightening than the threats were."
        : "A counting-house with no sign, where half the city's debts quietly live. The lamps burn all night.";
  const temple =
    s.factions.temple >= 70
      ? "The chapel doors stand open day and night; Anselm's infirmary has a waiting list of the grateful, not the dying."
      : s.factions.temple < 25
        ? "The chapel bell answers the great bell late, or not at all. The Temple has noted the Warden's coldness."
        : "Anselm's infirmary treats smuggler and watchman on adjacent cots. Soup first, judgment never.";
  return [
    { name: "The Dockyards", status: docks },
    { name: "The Guild Warehouse", status: warehouse },
    { name: "The Watch House", status: watch },
    { name: "The Bell Tower", status: bell },
    { name: "The Night Market", status: market },
    { name: "The Pale Ledger", status: ledger },
    { name: "The Bell Temple", status: temple },
  ];
}
