// Round seventeen — THE KEYSTONE: DEFEAT, THE STATE, AND THE
// QUIET MAN'S FULL HAND.
//
// Defeat is a spectrum, not a door: death and the Salt Cells are
// only its ends. In between, enemies take people — for ransom, or
// as bait — and captivity is a place you play in, with captors who
// have goals and clocks. The Watch arrests FIRST and bleeds only
// when the Warden chooses blood. Every soul answers the Warden by
// their kind: plain folk weigh a hit, a revenge, or the Watch;
// CHARACTERS reach for the knife before they ever reach for the
// law; and a bounty hunter obeys the printed poster to the letter.
//
// Above it all sits the Government of Vesskar — real institutions,
// named officials, a hero's public face — and inside it, a shadow
// government that runs the whole society off a scored file on
// every citizen: the Karma Registry. It experiments. It makes
// weapons out of people in the Quiet Ward. It has been covering
// its tracks with faint, real evidence for thirty years, and
// digging that evidence up — mission by mission, cache by cache —
// is the second campaign this harbor was always hiding. The
// government ties everything together: the Ledger's protection,
// the judges' leashes, the Crier's slants, the Watch's orders —
// and one thread of it leads, unmistakably, to a quiet man's hand.
//
// Cassian Wren, deepened: his weapon is trust. He pays real truth
// for real secrets, and he spends exactly what he was told — no
// more, no less, ever. His claims are written in the Codex the day
// he makes them, and facts learned later contradict them
// retroactively, the way you catch a real liar: on paper. And he
// kills — by accident, by cup, by another's hand, by a frame, by
// a word in a hospital corridor, by a Watchman's "mistake", and
// rarely, personally — each method obeying the same law of timing
// and evidence as everyone else's, each leaving the faintest
// trace of its kind. Three traces that agree are a pattern, and a
// pattern is a fact, and facts are how he dies — by the blade, or
// in a cell, for life, arrested by the very police who trusted
// him, because paper outranks trust. That is the balance, and it
// is kept in the code below, where the audit can read it.

import {
applyEffects,
addJournal,
cassianDiscovered,
type EvidenceItem,
type GameState,
type NpcId,
} from "./types";
import { currentVillain, NPC_SKILL } from "./round7";
import { npcName, npcProwess, wardenProwess, NPC_TEMPER, contest } from "./round12";
import { pushNews } from "./round8";
import { proofScore } from "./round16";

export type R17Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R17Result => ({ state, note });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const withR17 = (s: GameState, patch: Partial<GameState["r17"]>): GameState => ({
  ...s,
  r17: { ...s.r17, ...patch },
});
export { withR17 };

const govGate = (s: GameState, key: string): boolean => s.r17.govDay[key] === s.day;
const govStamp = (s: GameState, key: string): GameState =>
  withR17(s, { govDay: { ...s.r17.govDay, [key]: s.day } });

// ================= The Government of Vesskar =================

export const GOV_HISTORY = [
  "Vesskar was not founded; it was incorporated. In the Charter Year, the five harbor houses — Guild, Watch, Dock Crews, Temple, and a counting-house that would become the Pale Ledger — signed the Harbor Charter and invented a government to hold the pen: the Council of Vesskar, seated above the Counting-House Row, taxed in grain and bell-metal, and sworn to three public promises it has repeated ever since: bread in the market, lanterns on the steps, and no name taken in the night.",
  "The Census was not born a weapon. Elias Wren — elected the harbor's first President on a promise of honest books — created the Karma Census to do plain good: to deter crime, apportion grain, watchmen, and mercy where they were most deserved, and to score the deed and never damn the man; his charter's last page said exactly that, in his own hand. He died in his sleep before his work was a year old — the certificate said his heart, and the harbor has been politely not asking questions about that night ever since. His son Edmund inherited the office, cut the last page out of the charter, and rebuilt the Census in secret into the Registry: every citizen scored — their deeds, their debts, their tempers, their likely futures. Edmund ruled the visible government for years, then retired from it and built the shadow government in the Census's back rooms, where the scoring continues to this day. The harbor calls the feeling of being weighed 'karma'. The Registry calls it Tuesday. The Council calls it nothing at all, in public, ever.",
  "Eleven years ago the Ministry of Civic Health opened the Quiet Ward, a fever hospital for the harbor's poorest, in a windowless annex behind the Bell Infirmary. Patients go in. The Ministry's reports say they recover and leave by the river door. The river door has no handle on the outside, the Ward's roster is written in a hand that never changes, and no discharged patient has ever once been found — by family, by creditor, or by the Crier. The Ministry calls this a record-keeping embarrassment. It is the only thing the Ministry has ever called anything.",
  "The government's public face is not a lie so much as a load-bearing wall. The Council feeds the harbor in famine years, lights the Veil Steps, pays the Watch, and medals its heroes on the Bell Green — genuinely, with real grain and real coin. That is exactly why the wall holds: a population that is fed does not ask who is scoring it. The shadow government does not rule instead of the Council. It rules through it — through the Registry's quiet nudges, a judge's leash, a clerk's misplaced file, a Crier headline leaned on by a friendly hand.",
];

/** What the government SAYS it wants, and what it wants. The left
 *  column is printed on posters. The right column is the player's
 *  job to prove. */
export const GOV_INTENTIONS: { public: string; true: string }[] = [
  {
    public: "“Bread, lanterns, and safety — a harbor that takes care of its own.”",
    true: "A scored, steerable population: citizens whose Registry files predict them, nudged by grain, debt, and headline into harmless shapes.",
  },
  {
    public: "“The Quiet Ward cares for the fevered poor at the Ministry's expense.”",
    true: "The Ward is a laboratory. Its 'patients' are selected from the Registry's expendable rows and rebuilt — hardened, obedient, hard to kill — as weapons for a war the Council does not admit it is preparing for.",
  },
  {
    public: "“The Census is a fair count for fair shares.”",
    true: "The Registry is the leash on everything: judges consult it, the Watch patrols by it, the Ledger buys its margins, and inconvenient names are quietly re-scored until the harbor itself does the removing.",
  },
  {
    public: "“The Council answers to the Charter and the bell.”",
    true: "The Council answers to whoever holds the Registry's pen. For thirty years, through three First Aldermen, the hand that holds it has not changed — and it is not an elected hand.",
  },
];

export interface OfficialDef {
  id: string;
  name: string;
  office: string;
  face: string; // the public person
  family: string; // they are people in the web, not statues
  weakness: string;
  strength: string;
  stance: number; // starting stance toward the Warden
}

export const OFFICIALS: OfficialDef[] = [
  {
    id: "hale",
    name: "Corvath Hale",
    office: "First Alderman of the Council",
    face: "The harbor's grandfather: feeds the poor on the Bell Green with his own hands every famine year, weeps at medal ceremonies, and has never once been seen to hurry.",
    family: "A wife who runs his household like a small, kind government; a son in the Watch he pretends not to favor; a daughter who married a Ledger clerk and is the quiet war of his life.",
    weakness: "His son. Every decision Hale has ever bent, he bent for the boy — and the Registry knows it, which is one of the ways the pen holds him.",
    strength: "He is genuinely loved. Attacking Hale in the open costs the attacker the harbor's heart before the first fact lands.",
    stance: 5,
  },
  {
    id: "march",
    name: "Odile March",
    office: "Minister of Civic Health — keeper of the Quiet Ward",
    face: "A physician of real brilliance who built the harbor's fever wards from nothing and still walks the night rounds herself, sleeves up, kind to the dying.",
    family: "No children; a brother lost to the Fever Winter, whose name she keeps on the Ward's first roster page — the page that started all of this, she tells herself.",
    weakness: "She believes the Ward's work began as mercy and cannot afford to examine what it became. Show her the roster's arithmetic and something in her cracks — she is the shadow's most turnable minister.",
    strength: "Her hands have saved half the Council personally. Gratitude is armor no pamphlet penetrates.",
    stance: 0,
  },
  {
    id: "vale",
    name: "Ruthven Vale",
    office: "Commissioner of the Watch",
    face: "The doctrine made flesh: arrest first, paperwork immaculate, violence a confession of failure. He has dismissed three watchmen for striking prisoners and framed the orders on his wall.",
    family: "A husband who keeps a bakery on the Veil Steps and refuses all protection; two adopted daughters who think he hangs the lanterns personally.",
    weakness: "His doctrine. Vale cannot abide a dirty arrest — proof that the Watch was USED, made to err, is the one coin he always pays for.",
    strength: "The Watch adores him and the harbor trusts his seal. His signature makes paper into law in every room that matters.",
    stance: 10,
  },
  {
    id: "thorne",
    name: "Silas Thorne",
    office: "Keeper of the Census — the Registry's public face",
    face: "A dry, precise, apparently harmless clerk of forty years' standing who describes his bureau as 'names and households, Warden, nothing that could frighten anyone'.",
    family: "A mother in the Temple's care whose fees are paid from an account he does not ask about; no other kin anyone has found — the Registry's own keeper is its emptiest file.",
    weakness: "He did not build the Registry; he inherited its pen, and some nights the handwriting in the margins is not his and never was. He is frightened of his own bureau, and frightened men can be turned.",
    strength: "Forty years of files. Thorne can unmake a reputation with one re-scored margin, and everyone in government knows it.",
    stance: -5,
  },
  {
    id: "voss",
    name: "Emmeric Voss",
    office: "Chancellor of the Purse",
    face: "The money's smiling uncle: signs the grain contracts, funds the lantern oil, and remembers every creditor's children's names.",
    family: "Four children, all placed — Guild, Temple, counting-house, and one, pointedly, nowhere at all, which the family calls 'the honest one'.",
    weakness: "The Purse has been quietly covering the Ward's true budget for a decade inside the fever accounts. Voss signed every page. He is one audit from the scaffold and knows it.",
    strength: "Everyone in the harbor owes his office money or thanks, and he collects both with the same gentle memory.",
    stance: 0,
  },
];

export const officialById = (id: string) => OFFICIALS.find((o) => o.id === id);

export function officialState(s: GameState, id: string): GovOfficialStateView {
  const def = officialById(id);
  const st = s.r17.officials[id];
  return {
    stance: st?.stance ?? def?.stance ?? 0,
    fate: st?.fate ?? "",
    turned: st?.turned ?? false,
    blackmailed: st?.blackmailed ?? false,
  };
}
export interface GovOfficialStateView {
  stance: number;
  fate: string;
  turned: boolean;
  blackmailed: boolean;
}

const setOfficial = (
  s: GameState,
  id: string,
  patch: Partial<GovOfficialStateView>,
): GameState => {
  const cur = officialState(s, id);
  return withR17(s, {
    officials: {
      ...s.r17.officials,
      [id]: { ...cur, ...patch },
    },
  });
};

// ================= The Crier's people =================

export const JOURNALISTS: { id: string; name: string; line: string }[] = [
  {
    id: "dessa",
    name: "Dessa Linn",
    line: "The Crier's investigative reporter — young, broke, fearless, and constitutionally incapable of letting a locked door stay a metaphor. She has been thrown out of the Census Office twice and wears it like a medal.",
  },
  {
    id: "rusk",
    name: "Matteo Rusk",
    line: "The Crier's editor of thirty years. Cautious, tired, and honest within the limits of survival — and, though he would die before believing it, a quiet benefactor's favorite mouthpiece: true stories have been fed to him for years, each one a brick in a wall he hasn't seen yet.",
  },
];

// ================= The evidence locker =================

export interface EvidenceDef {
  id: string;
  title: string;
  kind: "shadow" | "trial" | "personal";
  line: string;
}

export const EVIDENCE_POOL: EvidenceDef[] = [
  { id: "census_margins", title: "Census margins in a second hand", kind: "shadow", line: "Scores beside the names — a second hand, older than the bureau, annotating who rises, who sinks, who is 'resolved'." },
  { id: "ward_roster", title: "The Quiet Ward's roster", kind: "shadow", line: "Admitted: forty-one names a season. Discharged: none. The handwriting never changes. Neither, somehow, does the ink." },
  { id: "lab_vial", title: "A vial of the Ward's grey serum", kind: "shadow", line: "Labeled with a patient's name instead of a number. Whatever it does, it was dosed to a person, on a schedule, by hand." },
  { id: "archive_leaf", title: "A leaf of the true Archive", kind: "shadow", line: "The Charter's seventh clause in its original hand — and beneath it, in fresher ink that is somehow older, a second signature." },
  { id: "doctored_ledger", title: "A doctored counting-house page", kind: "trial", line: "Figures re-written over scraped paper: the Ledger's debts and the Census's scores, agreeing with each other in ways honest books never do." },
  { id: "watch_dossier", title: "The Watch's working file on you", kind: "personal", line: "Your sightings, your habits, your doors — and, in the margin, in pencil, a score. They have been Registry-reading you too." },
  { id: "printer_proof", title: "The printer's proof of your poster", kind: "trial", line: "The proof sheet from the poster's first printing — with the terms BEFORE they were hardened, in a clerk's hand that isn't the printer's." },
];

export const evidenceById = (id: string) => EVIDENCE_POOL.find((e) => e.id === id);

export function heldEvidence(s: GameState, kind?: string): EvidenceItemView[] {
  return s.r17.evidence
    .filter((e) => e.held && (!kind || evidenceById(e.id)?.kind === kind))
    .map((e) => ({ ...e, def: evidenceById(e.id) }));
}
export interface EvidenceItemView extends EvidenceItem {
  def?: EvidenceDef;
}

function gainEvidence(s: GameState, id: string): GameState {
  if (s.r17.evidence.some((e) => e.id === id)) {
    return withR17(s, {
      evidence: s.r17.evidence.map((e) => (e.id === id ? { ...e, held: true, used: false } : e)),
    });
  }
  return withR17(s, { evidence: [...s.r17.evidence, { id, held: true, used: false }] });
}

function gainFact(s: GameState, factId: string): GameState {
  if (s.r17.factsKnown.includes(factId)) return s;
  return withR17(s, { factsKnown: [...s.r17.factsKnown, factId] });
}
export { gainFact };

// ================= The shadow missions =================

export interface ShadowMission {
  id: string;
  title: string;
  brief: string;
  needs: string; // the gate, in the player's language
}

export const SHADOW_MISSIONS: ShadowMission[] = [
  {
    id: "second_books",
    title: "I. The Second Set of Books",
    brief: "Get inside the Census Office — with a Watch cover, a bribed clerk, or plain patience — and come out with proof that the Registry tracks more than names and households.",
    needs: "20 gold to steady a clerk's courage, or a live Watch cover inside any house.",
  },
  {
    id: "quiet_ward",
    title: "II. The Quiet Ward",
    brief: "Watch the Ministry's river door for one full night and find out where the Ward's patients really go.",
    needs: "Mission I done. The Ward works at night, so you will too.",
  },
  {
    id: "margins",
    title: "III. Names in the Margins",
    brief: "Put the two papers together — the census margins and the Ward's roster — in a room with a clerk you trust. Read side by side, they prove what neither one proves alone.",
    needs: "Missions I and II done, and both pieces of evidence still in your evidence locker.",
  },
  {
    id: "confession",
    title: "IV. The Minister's Confession",
    brief: "Win over one of the five officials — with trust, with gold over time, or with the evidence you hold over them — and take their confession while their courage lasts.",
    needs: "Any one official turned to your side or blackmailed (the Government panel tracks where each one stands).",
  },
  {
    id: "archive",
    title: "V. The Archive",
    brief: "Under the Council hall sits the society's true history: the original Charter, the first Registry, the real names behind the official ones. Getting it out is the biggest heist in Vesskar. What you do with it is the loudest choice of the whole campaign.",
    needs: "The laboratory found, and a thief's skills — the Shadow class, or any five skills learned.",
  },
  {
    id: "exposure",
    title: "VI. The Exposure",
    brief: "Publish the whole pattern — the Registry, the Ward, all of it — through the Crier, in one morning, in every district at once, so nobody can quietly bury it.",
    needs: "The Registry and the Ward both proven, two pieces of shadow evidence (or the Archive published), and a press willing to stand with you — or a government already too unpopular to survive the story.",
  },
];

export function missionState(s: GameState, id: string): string {
  return s.r17.shadowMissions[id] ?? "";
}
const setMission = (s: GameState, id: string, v: string): GameState =>
  withR17(s, { shadowMissions: { ...s.r17.shadowMissions, [id]: v } });

// ================= Cassian: claims, secrets, methods =================

/** Everything Cassian tells you, in the order he tells it. The
 *  factId names the verified fact that proves the claim false —
 *  claims with no factId are TRUE. He deals in truth; that is what
 *  makes the lies load-bearing. */
export const CASSIAN_CLAIMS: { id: string; text: string; factId: string }[] = [
  {
    id: "claim_census",
    text: "“The Registry is a census, Warden. Names, households, hearths — paper for the tax boats. I have walked its shelves. There is nothing in them that could frighten a clerk.”",
    factId: "karma_scored",
  },
  {
    id: "claim_lace",
    text: "“The Widow Lace keeps a second mourning dress pressed for a man not yet dead. She has never told me his name — which is how I know the name is real.”",
    factId: "",
  },
  {
    id: "claim_ward",
    text: "“The Quiet Ward is a fever hospital the Ministry is too proud to fund properly. I have sent two of my own servants there, and had them back mended, both.”",
    factId: "experiments_real",
  },
  {
    id: "claim_judge",
    text: "“Judge Halloway fears the Temple's displeasure more than she fears the law's. Price your pleas accordingly. That one is free, and it is true.”",
    factId: "",
  },
  {
    id: "claim_charter",
    text: "“Vex's chair answers to the Ledger's charter and to nothing above it. There is no hand over his. I have read the charter myself — a dull document, honestly come by.”",
    factId: "charter_from_council",
  },
  {
    id: "claim_hand",
    text: "“Whatever else I am, Warden, I have never written a name in a book that decides a fate. My hand keeps accounts. It does not keep people.”",
    factId: "cassian_census_hand",
  },
  {
    id: "claim_bell",
    text: "“The great bell was cast from honest foundry bronze, bought off a bankrupt. The cannons story is a dock tale, told to children and Wardens.”",
    factId: "bell_cannons",
  },
  {
    id: "claim_rook",
    text: "“Sable Rook keeps her list of the harbor's ingrates in a hand she taught herself, so no clerk can read it. You are not on it. I checked — that, too, is true, and it cost me something to learn.”",
    factId: "",
  },
];

/** The secrets he buys with truth. Each has a gate: you cannot
 *  tell him what you do not have. And each, once told, is a coin
 *  he may spend — exactly that coin, never another. */
export const CASSIAN_SECRETS: { id: string; label: string; line: string }[] = [
  { id: "secret_past", label: "Your past — the true one", line: "Who you were before the seal: the name, the place, the thing you ran from or toward." },
  { id: "secret_kill", label: "A name you killed with your own hand", line: "Not the harbor's version. Yours: who, and why, and what it cost you to sleep after." },
  { id: "secret_child", label: "Your child's name, and where they sleep", line: "The smallest, heaviest coin a parent carries. He asks for it the way he'd ask about the weather." },
  { id: "secret_gold", label: "Where your gold and goods sleep", line: "The base, the stash, the bank, the trusted floorboard — the geography of your safety." },
  { id: "secret_plan", label: "Your true plan against the chair", line: "Which road you're really walking against the Creditor — blade, law, purse, or rot — and how far along it you are." },
  { id: "secret_ally", label: "Which ally you would save first", line: "If the harbor gave you one door and two friends behind it. He already suspects. He wants to hear you say it." },
  { id: "secret_fear", label: "The thing you fear most", line: "Not death — he never asks anything so blunt. The specific shape your worst night wears." },
];

export function secretAvailable(s: GameState, id: string): boolean {
  switch (id) {
    case "secret_kill":
      return s.deaths.some((d) => d.by === "warden");
    case "secret_child":
      return s.children.length > 0;
    case "secret_gold":
      return s.gold >= 50 || s.businesses.length > 0 || s.bank.savings >= 50;
    case "secret_plan":
      return currentVillain(s).holder !== "warden" && currentVillain(s).holder !== "";
    case "secret_ally":
      return s.allies.length > 0;
    default:
      return true;
  }
}

/** His kill craft. Every method obeys the same law as everyone
 *  else's violence — timing, access, evidence — he is simply the
 *  best alive at satisfying it. Each leaves exactly one trace
 *  type: the faintest signature its kind cannot avoid. */
export const CASSIAN_METHODS: { id: string; name: string; trace: string; traceLine: string }[] = [
  { id: "accident", name: "A staged accident", trace: "accident_shape", traceLine: "The accident is too clean: one cause, no mess, no witnesses who matter — the third this season with exactly that shape." },
  { id: "poison", name: "Poison, through an intermediary", trace: "cup_marks", traceLine: "The cup was washed by hands that knew why. The dregs that remain agree with a fever — almost. The 'almost' is the trace." },
  { id: "instrument", name: "The victim's own people, turned", trace: "familiar_hands", traceLine: "The door was opened from inside, by someone who loved the victim or owed them. Grief in that house has a new, specific shape." },
  { id: "frame", name: "A kill that frames a third party", trace: "frame_seam", traceLine: "The evidence against the blamed one is complete — too complete, arranged in the order a story needs rather than the order a night makes." },
  { id: "cutout", name: "A hire through cut-outs", trace: "cutout_coin", traceLine: "The killer was paid in old Charter coin, the kind that passes through three hands before it spends. Somebody chose that coin on purpose." },
  { id: "hospital", name: "A word in the Infirmary", trace: "ward_timing", traceLine: "The treatment changed at exactly the wrong hour, on a word nobody wrote down. The roster hand, again, does not change." },
  { id: "watch_mistake", name: "A Watch 'mistake'", trace: "watch_error", traceLine: "The patrol was where it should never have been, with orders one word off true. The word was the weapon." },
  { id: "personal", name: "His own hand, quietly", trace: "clean_room", traceLine: "There is no trace. That IS the trace: a room too clean for the harbor, a death with no weather in it at all." },
];
export const methodById = (id: string) => CASSIAN_METHODS.find((m) => m.id === id);

// ================= A. Capture, ransom, bait =================

export function captorStrength(s: GameState, captor: string): number {
  if (captor === "ledger") return 68;
  return npcProwess(s, captor as NpcId) + 22;
}

function startCapture(
  s: GameState,
  who: string,
  whoName: string,
  captor: string,
  captorName: string,
  kind: "ransom" | "bait",
  ransom: number,
  baitFor: string,
): GameState {
  return withR17(s, {
    capture: {
      who,
      whoName,
      captor,
      captorName,
      kind,
      ransom,
      takenDay: s.day,
      deadlineDay: s.day + (kind === "bait" ? 3 : 5),
      baitFor,
      escalated: false,
      negotiated: false,
    },
  });
}

function endCapture(s: GameState, patch: Partial<GameState["r17"]> = {}): GameState {
  return withR17(s, { capture: null, ...patch });
}

/** The ransom name the harbor gives you, from your own book:
 *  paying marks you a payer (doors open, prices rise); refusing
 *  builds the other name (doors close, knives hesitate). */
export function ransomName(s: GameState): string {
  if (s.r17.ransomsPaid >= 2 && s.r17.ransomsPaid > s.r17.ransomsRefused)
    return "a payer — the harbor knows your people come home, and prices your love accordingly";
  if (s.r17.ransomsRefused >= 2 && s.r17.ransomsRefused > s.r17.ransomsPaid)
    return "one who does not pay — kidnappers do arithmetic about you too, and some of them choose other prey; the ones who don't, come meaning it";
  if (s.r17.ransomsPaid + s.r17.ransomsRefused > 0)
    return "unread, so far — the harbor is still deciding what your people's lives are worth to you";
  return "untested — no one has yet priced someone you love in your hearing";
}

/** Pay the ransom for a held ally/partner (the Warden's own
 *  captivity is paid from the captivity screen — word sent out,
 *  coin brought in). */
export function payRansom(s: GameState): R17Result {
  const cap = s.r17.capture;
  if (!cap) return done(s, "No one is being held. The harbor's quieter cruelties continue without a invoice.");
  if (cap.who === "warden") return done(s, "You are the one in the room with the rope. Your ransom is worked from inside your captivity — endure, talk, escape, or send word out.");
  if (cap.kind === "bait")
    return done(s, `${cap.whoName} is not for sale — that's the point of bait. ${cap.captorName} wants ${cap.baitFor || "you"} drawn into the open. The doors are rescue, negotiation for time, or letting the clock run and praying over what it brings.`);
  if (s.gold < cap.ransom)
    return done(s, `The price is ${cap.ransom} gold, delivered where they say, by who they say. You hold ${s.gold}. A ransom half-paid is a message, and not the one you want to send.`);
  let cur: GameState = { ...s, gold: s.gold - cap.ransom };
  cur = endCapture(cur, { ransomsPaid: cur.r17.ransomsPaid + 1 });
  if (cap.who !== "partner" && cap.who !== "warden") {
    cur = applyEffects(cur, { npcs: { [cap.who as NpcId]: 6 } }).state;
  }
  cur = pushNews(cur, "A RANSOM, PAID",
    `${cap.ransom} gold walked out of the Warden's hands in the night, and ${cap.whoName} walked home by morning — thinner, quieter, and alive, which is the whole of the arithmetic and none of its comfort. The harbor notes the shape of it: this Warden pays. That sentence will be priced into every room from now on.`,
    "plain", cap.who);
  cur = addJournal(cur, "The price of a person",
    `I paid ${cap.ransom} gold for ${cap.whoName} and I would pay it again before the sentence finished forming, which is exactly the weakness the price was built on. They are home. The harbor knows. Both of those are forever now.`);
  return done(cur, `Paid — ${cap.ransom} gold, gone the way ransoms go. ${cap.whoName} comes home by morning, alive and carrying the room they were kept in behind their eyes. The harbor has learned your shape: ${ransomName(cur)}.`);
}

/** Refuse the ransom: the clock shortens, the name hardens. */
export function refuseRansom(s: GameState): R17Result {
  const cap = s.r17.capture;
  if (!cap || cap.who === "warden") return done(s, "There is no ransom on the table to refuse.");
  if (cap.kind === "bait") return done(s, "Bait has no price to refuse — only a clock to beat.");
  let cur = withR17(s, {
    capture: { ...cap, deadlineDay: Math.max(s.day + 1, cap.deadlineDay - 1) },
    ransomsRefused: s.r17.ransomsRefused + 1,
  });
  cur = pushNews(cur, "A RANSOM, REFUSED",
    `Word came back from the Warden's house in one sentence, and the harbor is repeating it in two tones: admiration, and the other kind. ${cap.whoName} remains in ${cap.captorName}'s hands, and the clock on that room just got shorter.`,
    "plain", cap.who);
  return done(cur, `Refused. The word goes back short and clean, and ${cap.captorName}'s patience shortens with it — the deadline is a day closer now. The harbor is learning your other shape: ${ransomName(cur)}. Whatever happens in that room next, both of you chose it.`);
}

/** Negotiate: once per captivity — price down (ransom) or time
 *  bought (bait), priced by standing and the captor's temper. */
export function negotiateCapture(s: GameState): R17Result {
  const cap = s.r17.capture;
  if (!cap) return done(s, "No captivity to negotiate. The harbor negotiates everything else, constantly, without you.");
  if (cap.negotiated) return done(s, "You have talked to them once already — captors count a second parley as fear, and price it like it.");
  const standing = Math.max(s.reputation, (s.relationships[cap.captor as NpcId] ?? 0) + 40);
  if (standing < 35 && s.gold < 10)
    return done(s, "Negotiation takes something to negotiate WITH: standing the captor respects (reputation 35+) or 10 gold of earnest coin to open the talk.");
  let cur: GameState = { ...s };
  if (s.gold >= 10 && standing < 35) cur = { ...cur, gold: cur.gold - 10 };
  if (cap.kind === "ransom") {
    const cut = Math.max(10, Math.round(cap.ransom * 0.3));
    cur = withR17(cur, { capture: { ...cap, ransom: cap.ransom - cut, negotiated: true } });
    return done(cur, `Talked down by ${cut} gold — not by pleading, which captors price at zero, but by the harbor's own arithmetic spoken calmly: what a corpse earns, what a feud costs, what your name is worth unspent. The new price stands at ${cap.ransom - cut}. It will not move again.`);
  }
  cur = withR17(cur, { capture: { ...cap, deadlineDay: cap.deadlineDay + 2, negotiated: true } });
  return done(cur, `Two days bought — not mercy: logistics. You gave ${cap.captorName} reasons their ambush improves with patience, and captors, like everyone, prefer their traps well-built. The clock now runs to day ${cap.deadlineDay + 2}. Spend the days like they were stolen. They were.`);
}

/** Mount the rescue: prep is the player's existing strength; the
 *  strike is a contest against the captor's held ground. */
export function mountRescue(s: GameState, rand: () => number = Math.random): R17Result {
  const cap = s.r17.capture;
  if (!cap) return done(s, "No one is held. Rescue the harbor from something else today.");
  if (cap.who === "warden") return done(s, "You cannot rescue yourself from outside. Your doors are inside the captivity: endure, negotiate, escape, or be got out by people who love you — which happens on their clock, at dawn.");
  const allyHelp = s.allies.filter((a) => !s.dead.includes(a)).length * 7;
  const atk = wardenProwess(s) + allyHelp + rand() * 22;
  const def = captorStrength(s, cap.captor) + rand() * 16;
  if (atk > def) {
    let cur = endCapture(s, { rescuesDone: s.r17.rescuesDone + 1 });
    cur = applyEffects(cur, { heat: 6 }).state;
    cur = pushNews(cur, "TAKEN BACK",
      `${cap.whoName} is OUT — the Warden's people went into ${cap.captorName}'s held ground in the dark and came out with their own, breathing. It was not quiet and it was not clean and it was, by every account the lane will give, magnificent. ${cap.captorName} is counting what the lesson cost.`,
      "for", cap.who);
    cur = addJournal(cur, "We went and got them",
      `${cap.whoName} is home because we went. Not paid, not prayed — went. Whatever the harbor writes about me, let it write that in the first column.`);
    return done(cur, `Out. Through the held ground, at the price of noise and a little blood, ${cap.whoName} comes home by your hand instead of your coin — heat +6 for the spectacle, and a story the lane will tell for a year. ${cap.captorName} has learned what taking yours costs. Everyone has.`);
  }
  let cur = applyEffects(s, { health: -18, heat: 8 }).state;
  cur = withR17(cur, {
    capture: { ...cap, deadlineDay: Math.max(cur.day + 1, cap.deadlineDay - 1) },
  });
  return done(cur, `The rescue breaks on the held ground — they were ready, the way captors who expect you always are. You come out bleeding (−18 Health) and the clock on ${cap.whoName}'s room shortens by a day for the insult. The doors that remain: the price, the talk, or a better-prepared second attempt. Captors learn. So do you. That race is the whole game now.`);
}

// ---- The Warden's own captivity (driven from the captivity
// screen; the day itself is advanced by the screen, as in prison)

export function captiveNegotiate(s: GameState): R17Result {
  return negotiateCapture(s);
}

export function captiveEscape(s: GameState, rand: () => number = Math.random): R17Result {
  const cap = s.r17.capture;
  if (!cap || cap.who !== "warden") return done(s, "You are not the one in the room.");
  const atk = wardenProwess(s) + rand() * 24;
  const def = captorStrength(s, cap.captor) - 4 + rand() * 16;
  if (atk > def) {
    let cur = endCapture(s, { escapesDone: s.r17.escapesDone + 1, capturesSurvived: s.r17.capturesSurvived + 1 });
    cur = applyEffects(cur, { heat: 8, fatigue: 12 }).state;
    cur = addJournal(cur, "Out of the room",
      "A rope is a promise somebody else makes. A window, a knot, a held breath — those are mine. I am out, and the room they kept me in is a story now, and stories are the one cell nobody has ever held me in.");
    return done(cur, `Out — through the seam every held room has, the one that only shows itself to the person inside it. You walk into the harbor thinner, tireder, and free, with heat +8 for the noise of it. ${cap.captorName} is explaining an empty room to people who do not accept explanations.`);
  }
  let cur = applyEffects(s, { health: -14 }).state;
  cur = withR17(cur, { capture: { ...cap, deadlineDay: Math.max(cur.day + 1, cap.deadlineDay - 1) } });
  return done(cur, `The seam was watched. Hands, a wall, the floor arriving faster than planned (−14 Health) — and the clock on this room a day shorter for your trouble. Captors learn. The next seam will be a different one. There is always a next seam; that is the only arithmetic that matters in a room like this.`);
}

export function captivePayOwn(s: GameState): R17Result {
  const cap = s.r17.capture;
  if (!cap || cap.who !== "warden") return done(s, "You are not the one being held.");
  if (cap.kind === "bait") return done(s, "Bait is not sold back. That is what makes it bait.");
  if (s.gold < cap.ransom)
    return done(s, `Your people would need ${cap.ransom} gold in hand to bring. What you can reach from this room is ${s.gold}. Send word instead — if your crew's loyalty runs deep, they may find the rest by dawn.`);
  let cur: GameState = { ...s, gold: s.gold - cap.ransom };
  cur = endCapture(cur, { ransomsPaid: cur.r17.ransomsPaid + 1, capturesSurvived: cur.r17.capturesSurvived + 1 });
  cur = pushNews(cur, "THE WARDEN, RANSOMED",
    `The Warden walked out of ${cap.captorName}'s keeping at dawn, upright, unhurried, and ${cap.ransom} gold lighter — the harbor watched the whole performance and priced it correctly: not weakness. Arithmetic. Some coins are just heavier than others.`,
    "plain", "warden");
  return done(cur, `Your people bring the ${cap.ransom} gold in a plain box, the way you taught them, and you walk out upright and unhurried, because how you leave a room like that is the whole message. Free. Poorer. Remembered — by them, as a payer; by you, as a debt with a face on it.`);
}

export function captiveSendWord(s: GameState): R17Result {
  const cap = s.r17.capture;
  if (!cap || cap.who !== "warden") return done(s, "You are not the one being held.");
  if (cap.negotiated) return done(s, "Word has already gone out. What comes back, comes at dawn.");
  const cur = withR17(s, { capture: { ...cap, negotiated: true } });
  return done(cur, "A word, smuggled the way words leave such rooms — in a boot, in a loaf, in a guard's sudden debt. If your crew's loyalty runs at 50 or better, they will move heaven, earth, and your strongbox by dawn. If it doesn't — you have learned something in this room that no ransom could buy.");
}

// ================= B. The Watch's doctrine =================

/** The doctrine, as Commissioner Vale framed it on his wall:
 *  arrest FIRST. The Watch bleeds only when the accused chooses
 *  blood — and the harbor, the bench, and the record all know
 *  whose choice it was. */
export function watchDoctrineLine(s: GameState): string {
  return `The Watch's doctrine is arrest first, always: a Warden who comes quietly is taken quietly, and the bench remembers it (${s.r17.compliances} quiet comings). Violence enters a Watch arrest only through the door the accused opens — resistance is answered in kind and written down as the accused's own choice (${s.r17.resistances} resistances on your book).`;
}

/** The standoff at the moment of arrest: comply, resist, or run.
 *  Honest odds, stated consequences, and a memory that follows
 *  the Warden into the courtroom. */
export function standoff(
  s: GameState,
  choice: "comply" | "resist" | "flee",
  rand: () => number = Math.random,
): R17Result {
  if (s.r17.arrestManner !== "pending")
    return done(s, "No arrest is in progress. The Watch is, for the moment, a rumor with lanterns.");
  if (choice === "comply") {
    let cur = applyEffects(s, { heat: -4 }).state;
    cur = withR17(cur, { arrestManner: "complied", compliances: cur.r17.compliances + 1 });
    return done(cur, "You put your hands where the light can see them and walk between the lanterns like a citizen. No blood, no theater, no new names for the book — and the bench WILL hear of it: judges keep a separate, warmer page for Wardens who come quietly. The trial waits inside.");
  }
  if (choice === "resist") {
    const watchStrength = 58 + s.heat / 4;
    if (contest(wardenProwess(s), watchStrength, rand)) {
      let cur = applyEffects(s, { health: -10, heat: 18 }).state;
      cur = withR17(cur, { arrestManner: "resisted", resistances: cur.r17.resistances + 1 });
      cur = { ...cur, arrestPending: false };
      cur = pushNews(cur, "THE WATCH, FOUGHT OFF",
        "Lanterns in the mud, a warrant in pieces, and the Warden gone over the rooftops bleeding — the Watch's report uses the word 'resisted' four times, and the harbor is using shorter words, in both directions.",
        "against", "warden");
      return done(cur, "You fight them off — at the price of blood (−10 Health), a book gone from warm to hot (heat +18), and a word that will precede you into every courtroom from now on: resisted. The Watch wanted an arrest. You chose the other thing, and the choosing is on your record, in their hand.");
    }
    let cur = applyEffects(s, { health: -16 }).state;
    cur = withR17(cur, { arrestManner: "resisted", resistances: cur.r17.resistances + 1 });
    return done(cur, "They take you the hard way — YOUR hard way. The doctrine held: the Watch swung second, and the report will say so, and the bench will believe the report. You arrive at your trial bleeding (−16 Health) with 'resisted' written at the top of the page in a clerk's fair hand. The trial waits inside.");
  }
  // flee
  if (contest(wardenProwess(s) + 8, 55 + s.heat / 4, rand)) {
    let cur = applyEffects(s, { heat: 88 - s.heat > 0 ? 88 - Math.round(s.heat) : 0, fatigue: 15 }).state;
    cur = { ...cur, heat: Math.max(cur.heat, 88) };
    cur = withR17(cur, { arrestManner: "fled" });
    cur = { ...cur, arrestPending: false };
    cur = pushNews(cur, "GONE OVER THE ROOFTOPS",
      "The warrant was read to an emptying street. The Watch has doubled the lanterns and the harbor has doubled its opinions, and the Warden is — for tonight — weather.",
      "plain", "warden");
    return done(cur, "Gone — over the rooftops and through the one gap in the cordon that only exists for people who run without looking back. No trial today. Instead: heat set at 88, the whole Watch hunting, and a harbor that will remember you chose the roofs over the bench. Sometimes that's wisdom. The book doesn't care which; it just writes it down.");
  }
  let cur = applyEffects(s, { health: -8 }).state;
  cur = withR17(cur, { arrestManner: "resisted", resistances: cur.r17.resistances + 1 });
  return done(cur, "The gap closes like a hand. They run you down in the lane's full view and the report writes itself: fled, caught, resisted — three words that will sit at the top of your trial page like a title. The trial waits inside.");
}

/** What the bench does with the manner of your coming: compliance
 *  is a warmer page; resistance is a colder one. Judges remember. */
export function trialMannerModifier(s: GameState): { heatAdjust: number; line: string } {
  if (s.r17.arrestManner === "complied")
    return {
      heatAdjust: -10,
      line: "The clerk reads one line before the charge — 'the accused came quietly' — and the bench's whole temperature changes. Compliance is remembered in this room the way coin is remembered in a counting-house.",
    };
  if (s.r17.arrestManner === "resisted")
    return {
      heatAdjust: 8,
      line: "The clerk reads one line before the charge — 'the accused resisted arrest' — and the bench's whole temperature changes. The Watch swung second; the harbor knows it; the book says whose choice the blood was.",
    };
  return { heatAdjust: 0, line: "" };
}

// ================= C. The response ladders =================

/** CHARACTERS — the named, storied souls — reach for the knife
 *  before they ever reach for the law, and by any method that
 *  makes it happen. Plain NPCs weigh the whole ladder: a kill
 *  (rare, and only at the bottom of regard), a hit placed, a
 *  revenge saved for its own season, or the Watch called in. */
export const CHARACTER_LADDER: string[] = [
  "vex", "corin", "lace", "rook", "mara", "isold", "kasper", "odessa", "harrow", "joren",
];

export type LadderKind = "kill" | "hit" | "revenge" | "watch";

export function ladderFor(s: GameState, npcId: string): LadderKind {
  const regard = s.relationships[npcId as NpcId] ?? 0;
  const temper = NPC_TEMPER[npcId] ?? 0.8;
  if (CHARACTER_LADDER.includes(npcId)) {
    // A character tries to kill you BEFORE calling the cops —
    // the law is what they use on people they merely dislike.
    return regard <= -35 ? "kill" : "revenge";
  }
  if (regard <= -78 && temper >= 1.1) return "kill";
  if (regard <= -62 && temper >= 0.95) return "hit";
  if (regard <= -55) return temper >= 0.9 ? "revenge" : "watch";
  return "watch";
}

export function ladderLabel(kind: LadderKind, isCharacter: boolean): string {
  switch (kind) {
    case "kill":
      return isCharacter
        ? "coming to kill you — personally, by any method that makes it happen; the law is beneath them"
        : "coming to kill you — the bottom of the ladder, reached only at the bottom of regard";
    case "hit":
      return "placing a hit on you — your name, priced, in a professional's pocket";
    case "revenge":
      return "saving a revenge for its own season — patient, personal, and already scheduled";
    case "watch":
      return "talking to the Watch — your name, your habits, your doors, in a clerk's fair hand";
  }
}

// ================= C2. The wanted poster =================

export type PosterTerms = "alive" | "dead-or-alive" | "dead";

export function wardenKills(s: GameState): number {
  return s.deaths.filter((d) => d.by === "warden").length;
}

/** The poster's terms are arithmetic, not mood: they derive from
 *  the Watch's book — heat, record, and blood — the same way for
 *  every reader, hunter and Warden alike. */
export function posterTermsFor(s: GameState): { terms: PosterTerms; reward: number } {
  const kills = wardenKills(s);
  let terms: PosterTerms = "alive";
  if (s.heat >= 85 || kills >= 3) terms = "dead-or-alive";
  else if (s.heat >= 65 && s.karma <= -50) terms = "dead";
  else if (s.heat >= 65) terms = "dead-or-alive";
  const reward = Math.min(300, 15 + Math.round(s.heat) + s.record.length * 8 + kills * 15);
  return { terms, reward };
}

const TERMS_ORDER: PosterTerms[] = ["alive", "dead-or-alive", "dead"];

/** The printed terms after the printer's softening: each bribe
 *  steps the terms one notch toward mercy, until the reprint. */
export function effectiveTerms(s: GameState): PosterTerms {
  const idx = TERMS_ORDER.indexOf(s.r17.poster.terms);
  const softened = Math.min(idx, s.r17.poster.softened);
  return TERMS_ORDER[idx - softened] ?? "alive";
}

export function bribePrinter(s: GameState): R17Result {
  if (govGate(s, "printer")) return done(s, "The printer has been paid once today. Even corruption keeps office hours.");
  const terms = effectiveTerms(s);
  if (terms === "alive") return done(s, "Your poster already says ALIVE in the big hand. There is nothing left to soften but the reward, and the printer doesn't set that — the Watch does.");
  if (s.gold < 30) return done(s, "Softening a printing costs 30 gold — new type set at night, old proofs burned, a clerk's memory professionally blurred.");
  let cur: GameState = { ...s, gold: s.gold - 30 };
  cur = govStamp(cur, "printer");
  cur = withR17(cur, { poster: { ...cur.r17.poster, softened: cur.r17.poster.softened + 1 } });
  return done(cur, `Thirty gold, and in the morning the posters read one notch kinder: ${effectiveTerms(cur).toUpperCase()} now, where they read ${terms.toUpperCase()} before. The hunters read posters the way priests read scripture — to the letter. What the letter says just changed. It lasts until the Watch reprints, which it does when your book changes enough to matter.`);
}

export function tearPosters(s: GameState): R17Result {
  if (govGate(s, "tear")) return done(s, "You've torn what a night's walk can reach. The lanes need a day to paper themselves again.");
  let cur = applyEffects(s, { heat: 4 }).state;
  cur = govStamp(cur, "tear");
  cur = withR17(cur, { posterTorn: cur.r17.posterTorn + 1 });
  if (cur.r12.hunterLevel > 0) {
    cur = { ...cur, r12: { ...cur.r12, hunterLevel: Math.max(0, cur.r12.hunterLevel - 1) } };
    return done(cur, "A night of torn paper: your face comes off the walls of three districts, and the hunter on your trail loses a full measure of the scent (hunter pressure down). It is also, the Watch wishes you to know, a crime — heat +4, and the printers bill the Council for the reprint with real enthusiasm.");
  }
  return done(cur, "A night of torn paper — your face off the walls, your name in gutters, the harbor reminded that posters are only paper. The Watch notices the pattern by morning (heat +4). The reprint will say what your book says then; tearing buys time, not innocence.");
}

/** When the hunter closes in, the POSTER decides how it ends.
 *  Alive means alive: a beaten Warden under an ALIVE poster is
 *  taken, not killed — delivered to the Salt Cells with the
 *  reward claimed on a living signature. Dead means the hunter
 *  need not be careful. The poster is the contract; professionals
 *  keep contracts. */
export function hunterVerdict(s: GameState, rand: () => number = Math.random): R17Result {
  if (s.r12.hunterLevel <= 0)
    return done(s, "No hunter is on your trail. The posters hang; the professionals are reading other names.");
  const terms = effectiveTerms(s);
  const hunterSkill = 52 + s.r12.hunterLevel * 14;
  const hunter = s.r12.hunterName || "The hunter";
  if (contest(wardenProwess(s) + 8, hunterSkill + 6, rand)) {
    let cur = { ...s, r12: { ...s.r12, hunterLevel: 0, hunterName: "" } };
    cur = applyEffects(cur, { reputation: 3, karma: -3, heat: 4 }).state;
    cur = pushNews(cur, "A HUNTER, TURNED BACK",
      `${hunter} came for the Warden under a poster reading ${terms.toUpperCase()} and left under their own power, persuaded. The professionals are re-pricing the name tonight — upward.`,
      "for", "warden");
    return done(cur, `You turn ${hunter} back — fairly, in a place of your choosing, the way these things are done between professionals. The contract is withdrawn. The poster still hangs, but tonight it is only paper.`);
  }
  // Beaten. The poster decides what beaten means.
  if (terms === "alive") {
    let cur = { ...s, r12: { ...s.r12, hunterLevel: 0, hunterName: "" } };
    cur = {
      ...cur,
      sentence: Math.max(cur.sentence, 3),
      heat: 45,
      record: [
        ...cur.record,
        { day: cur.day, text: `Taken alive by ${hunter}, a bounty hunter working the poster as printed — delivered to the Salt Cells, the reward claimed on a living signature.` },
      ],
    };
    cur = pushNews(cur, "TAKEN ALIVE, AS PRINTED",
      `The poster said ALIVE, and ${hunter} is a professional: the Warden was taken whole, bound courteously, and delivered to the Salt Cells for the reward — ${s.r17.poster.reward} gold, claimed on a living signature. In Vesskar, even capture has paperwork, and the paperwork held.`,
      "plain", "warden");
    return done(cur, `${hunter} is better than you today — and it doesn't kill you, because the poster said ALIVE and professionals keep contracts. You wake in the Salt Cells: three days, the reward claimed on your living signature, and a record entry that reads like a receipt. The poster saved your life. Read it, next time, before the hunter does.`);
  }
  if (terms === "dead") {
    let cur = applyEffects(s, { health: -38 }).state;
    cur = { ...cur, r12: { ...cur.r12, hunterLevel: 0, hunterName: "" } };
    if (cur.health <= 0) {
      cur = { ...cur, health: 0, flags: cur.flags.includes("mortal_wound") ? cur.flags : [...cur.flags, "mortal_wound"] };
      return done(cur, `The poster said DEAD, and ${hunter} worked it like a psalm: no warning worth the name, no mercy priced into the contract. You are down in the lane with the harbor going quiet around you — a mortal wound, and whatever comes next is not up to you anymore.`);
    }
    return done(cur, `The poster said DEAD, and ${hunter} came to collect in that spirit — you survive it by a window, a fish cart, and luck that is not a strategy (−38 Health). The contract is spent for now; the poster that wrote it still hangs. Soften it, tear it, or change the book it reads from.`);
  }
  // dead-or-alive: the hunter chooses by the reward's size.
  if (s.r17.poster.reward >= 80) {
    let cur = { ...s, r12: { ...s.r12, hunterLevel: 0, hunterName: "" } };
    cur = {
      ...cur,
      sentence: Math.max(cur.sentence, 2),
      heat: 45,
      record: [
        ...cur.record,
        { day: cur.day, text: `Taken by ${hunter} under a DEAD OR ALIVE poster — alive being worth more, the hunter chose the heavier, breathing option.` },
      ],
    };
    return done(cur, `DEAD OR ALIVE, the poster said — and at ${s.r17.poster.reward} gold, alive pays the same and carries easier. ${hunter} takes you whole and delivers you to the Salt Cells: two days, and a professional's shrug for an epitaph. The poster's arithmetic saved you. It will not always.`);
  }
  let cur = applyEffects(s, { health: -30 }).state;
  cur = { ...cur, r12: { ...cur.r12, hunterLevel: 0, hunterName: "" } };
  if (cur.health <= 0) {
    cur = { ...cur, health: 0, flags: cur.flags.includes("mortal_wound") ? cur.flags : [...cur.flags, "mortal_wound"] };
    return done(cur, `DEAD OR ALIVE — and at this reward, dead was lighter to carry. ${hunter}'s work is done in the lane, in the open, in the poster's own handwriting. You are down, mortally, and the harbor is doing its arithmetic about whether the story ends here.`);
  }
  return done(cur, `DEAD OR ALIVE, and the hunter chose the lighter carry — you live anyway, through a rooftop and a fish cart and a bad landing (−30 Health), because dying is harder than posters think. The contract's spent. The terms that wrote it still hang on every wall.`);
}

// ================= D. The government, worked =================

export function bribeOfficial(s: GameState, id: string): R17Result {
  const def = officialById(id);
  if (!def) return done(s, "No such official. The Council invents new ones monthly, but not that one.");
  const st = officialState(s, id);
  if (st.fate === "dead") return done(s, `${def.name} is dead. The office is being re-seated; the bribe would need a new address.`);
  if (govGate(s, `bribe_${id}`)) return done(s, `${def.name}'s palm has been greased once today. Even the Purse keeps hours.`);
  if (s.gold < 25) return done(s, "A ministerial bribe starts at 25 gold — anything less is an insult with a receipt.");
  let cur: GameState = { ...s, gold: s.gold - 25 };
  cur = govStamp(cur, `bribe_${id}`);
  cur = setOfficial(cur, id, { stance: clamp(st.stance + 18, -100, 100) });
  cur = withR17(cur, { approval: clamp(cur.r17.approval - 1, 0, 100) });
  if (id === "vale") {
    cur = applyEffects(cur, { heat: -6 }).state;
    return done(cur, `Twenty-five gold, folded into a bakery's flour order — Vale's household never sees it, which is the point and the tragedy. The Commissioner's office finds your file… mislaid, this week (heat −6). His stance toward you warms to ${officialState(cur, id).stance}. The doctrine stays pure. The doctrine's master is a man, and men have bakeries.`);
  }
  return done(cur, `Twenty-five gold, placed where ${def.office.split("—")[0]?.trim() ?? "the office"} keeps its quiet hand. ${def.name}'s stance toward you warms to ${officialState(cur, id).stance}. Nothing is promised. Everything is priced. That is not corruption of the system, Warden — in Vesskar, that IS the system, and the shadow government is counting on you never noticing the difference.`);
}

export function blackmailOfficial(s: GameState, id: string): R17Result {
  const def = officialById(id);
  if (!def) return done(s, "No such official.");
  const st = officialState(s, id);
  if (st.fate === "dead") return done(s, `${def.name} is beyond leverage now.`);
  if (st.blackmailed) return done(s, `${def.name} already dances to the tune you hold. One leash per minister; greed is how leashes tangle.`);
  const dirt = heldEvidence(s).find((e) => !e.used) ?? (s.r17.claims.some((c) => c.contradicted) ? { id: "claim" } : undefined);
  if (!dirt)
    return done(s, "Blackmail takes dirt: an unused piece of evidence in your locker, or one of the quiet man's claims already contradicted on paper. Leverage is a physical thing in Vesskar. Go and hold some.");
  let cur = setOfficial(s, id, { blackmailed: true, stance: clamp(st.stance - 10, -100, 100) });
  if (dirt.id !== "claim") {
    cur = withR17(cur, {
      evidence: cur.r17.evidence.map((e) => (e.id === dirt.id ? { ...e, used: true } : e)),
    });
  }
  cur = pushNews(cur, "A MINISTER, QUIET",
    `${def.name} has gone very quiet this week — no speeches, no signatures, a calendar cleared 'for family reasons'. The harbor has seen this quiet before. It has a price, and lately the price has been changing hands.`,
    "plain", "warden");
  return done(cur, `The dirt changes hands without ever changing hands — a copy glimpsed, an original mentioned, a silence purchased at the price of a career. ${def.name} is yours now in the way that matters: frightened, compliant, and counting as turned for the shadow's confession (Mission IV). Their stance sours to ${officialState(cur, id).stance} — leverage is not love — but a blackmailed minister opens doors a loved one never would.`);
}

export function turnOfficial(s: GameState, id: string): R17Result {
  const def = officialById(id);
  if (!def) return done(s, "No such official.");
  const st = officialState(s, id);
  if (st.fate === "dead") return done(s, `${def.name} is dead. The dead serve no one's turning.`);
  if (st.turned) return done(s, `${def.name} has already turned — their courage is spent on the confession (Mission IV), not on ceremony.`);
  if (!st.blackmailed && st.stance < 30)
    return done(s, `Turning a minister takes a road in: stance 30+ built with coin and kindness (now ${st.stance}), or the blackmailer's shorter road. ${def.name} will not risk the scaffold for a stranger.`);
  let cur = setOfficial(s, id, { turned: true });
  cur = addJournal(cur, `A minister, turned`,
    `${def.name} said it in a room with the door shut and their hands flat on the table like a person holding the world still: "I know what the Ward is. I have known for years. Tell me what you need, and let it be enough." It will have to be. It is the bravest thing left in that building.`);
  return done(cur, `${def.name} turns — wholly, shaking, in a shut room. Not for your gold: for the version of themselves they can still reach. Their confession can now be taken (Mission IV), and the shadow government has lost a load-bearing minister without hearing a single crack. That silence is your work. Keep it.`);
}

// ---- The Karma Registry ----

export function readRegistry(s: GameState): R17Result {
  if (!s.r17.registryFound) return done(s, "You haven't found your file yet. Mission I — the Second Set of Books — is where the Registry stops being a rumor.");
  if (s.r17.registryBurned) return done(s, "Your file is ash, and the ash is the message: somewhere in the Census, a clerk is scoring a ghost.");
  let cur = withR17(s, { registryRead: true });
  const score = cur.r17.registryScore;
  return done(cur, `Your file, in the Keeper's fair hand: REGISTRY SCORE ${Math.round(score)} — ${score >= 40 ? "a citizen to be cultivated: grain first, lanterns bright, judges gentle" : score >= 0 ? "a citizen to be watched: no favors, no obstacles, a life arranged to be ordinary" : score >= -40 ? "a citizen to be steered: debts called, doors closed, the harbor itself quietly enlisted against you" : "a citizen to be RESOLVED: the margin's own word, in pencil, next to a date that has not happened yet"}. Your soul's own karma reads ${Math.round(s.karma)}. The gap between those numbers is the shadow government's whole job description. It can be altered. It can be burned. Both are remembered.`);
}

export function alterRegistry(s: GameState): R17Result {
  if (!s.r17.registryFound) return done(s, "There is nothing to alter until you've found the file (Mission I).");
  if (s.r17.registryBurned) return done(s, "Ash keeps no margins. The file is gone; so is the handle it gave you.");
  if (s.r17.registryAltered) return done(s, "Your file already reads as your soul does. A second forgery would be a signature.");
  const thorne = officialState(s, "thorne");
  if (!thorne.turned && !thorne.blackmailed && s.gold < 40)
    return done(s, "Altering the Registry takes the Keeper's turned hand, his blackmailed one — or 40 gold of clerks who'll risk the margin for you.");
  let cur: GameState = s;
  if (!thorne.turned && !thorne.blackmailed) cur = { ...cur, gold: cur.gold - 40 };
  cur = applyEffects(cur, { heat: 5 }).state;
  cur = withR17(cur, { registryAltered: true, registryScore: cur.karma });
  return done(cur, `Done — in a margin, in pencil, in a hand that will deny itself: your Registry score now reads ${Math.round(cur.karma)}, your soul's own number. The steering stops. The grain comes fair, the judges read a stranger's file, the doors unclose. A clerk noticed something, once (heat +5), and decided the harbor had worse sins to file. Whether that mercy was the shadow's design is a question you are learning to ask about everything.`);
}

export function burnRegistry(s: GameState): R17Result {
  if (!s.r17.registryFound) return done(s, "You can't burn a file you haven't found (Mission I).");
  if (s.r17.registryBurned) return done(s, "Already ash. The Census keeps a second copy of the burning, scored and filed.");
  if (!s.r17.labRaided && s.r17.archiveFate === "")
    return done(s, "Burning the Registry's heart takes leverage you don't hold yet: the laboratory raided, or the Archive in your hands. A fire without proof is just a fire.");
  let cur = applyEffects(s, { karma: 4 }).state;
  cur = gainFact(cur, "registry_burns_names");
  cur = withR17(cur, {
    registryBurned: true,
    approval: clamp(cur.r17.approval - 6, 0, 100),
  });
  cur = pushNews(cur, "FIRE IN THE CENSUS OFFICE",
    "A fire in the Census annex burned one shelf to the stone before the bell crews drowned it — one shelf, chosen like a sentence. The Ministry calls it a lamp accident. The Keeper of the Census has not been seen since, and the harbor's scored are walking a little straighter, the way people do when a weight they never named comes off.",
    "plain", "warden");
  return done(cur, "Your file burns — yours specifically, shelf and margin and pencil-date, while the rest of the Registry survives to be evidence another day. The shadow's book on YOU is ash: its nudges lose their address, and a certain quiet man's favorite leverage over your life goes with it (his spends against you lose their aim from now on). The government calls it a lamp accident (approval −6). Thorne calls it nothing, from wherever Thorne has gone.");
}

// ---- The evidence locker, worked ----

export function stealWatchFile(s: GameState): R17Result {
  if (s.r17.evidence.some((e) => e.id === "watch_dossier" && e.held))
    return done(s, "The Watch's file on you is already in your locker — thinner than it was, and they know it, which is its own weather.");
  const inside = s.r14.watch.coverFaction !== "" || s.r14.watch.enlisted;
  if (!inside && s.gold < 35)
    return done(s, "Lifting the Watch's working file on you takes an inside hand — a Watch career or cover (round fourteen's book) — or 35 gold of night-shift friendship.");
  let cur: GameState = inside ? s : { ...s, gold: s.gold - 35 };
  cur = gainEvidence(cur, "watch_dossier");
  return done(cur, "The file is yours: sightings, habits, doors — and in the margin, in pencil, a score. They have been Registry-reading you too; now you hold the reading. In the locker it is leverage: plant it nowhere, but destroying it thins the Watch's book on you by 15 heat — knowledgeably, the way only burning your own file can.");
}

export function plantEvidence(s: GameState, evidenceId: string, npcId: string): R17Result {
  const item = s.r17.evidence.find((e) => e.id === evidenceId);
  const def = evidenceById(evidenceId);
  if (!item || !item.held || item.used || !def)
    return done(s, "That piece isn't in your locker, or it's already spent. Evidence is a physical thing; it can only be in one story at a time.");
  if (def.kind !== "trial")
    return done(s, `${def.title} is shadow evidence — it belongs to the great case, not a frame-up. Planting it on a person would spend the harbor's future on a grudge.`);
  if (s.dead.includes(npcId as NpcId)) return done(s, `${npcName(npcId)} is dead. The dead make poor defendants; even the Watch knows it.`);
  let cur = applyEffects(s, { heat: 4 }).state;
  cur = withR17(cur, {
    evidence: cur.r17.evidence.map((e) => (e.id === evidenceId ? { ...e, used: true } : e)),
    // the planted page lands in the Watch's book on them
  });
  cur = {
    ...cur,
    r14: { ...cur.r14, npcHeat: { ...cur.r14.npcHeat, [npcId]: clamp((cur.r14.npcHeat[npcId] ?? 0) + 30, 0, 100) } },
  };
  return done(cur, `Planted — ${def.title}, left where a Watch clerk's diligence will find it by Friday. ${npcName(npcId)}'s page in the Watch's book thickens by 30 points of somebody else's arithmetic. It is a crime (heat +4), it is effective, and it is exactly the shadow government's own favorite tool — which the mirror, as usual, declines to comment on.`);
}

export function destroyEvidence(s: GameState, evidenceId: string): R17Result {
  const item = s.r17.evidence.find((e) => e.id === evidenceId);
  const def = evidenceById(evidenceId);
  if (!item || !item.held || !def) return done(s, "That piece isn't in your locker.");
  let cur = withR17(s, {
    evidence: s.r17.evidence.map((e) => (e.id === evidenceId ? { ...e, held: false, used: true } : e)),
  });
  if (evidenceId === "watch_dossier") {
    cur = applyEffects(cur, { heat: -15 }).state;
    return done(cur, "Your own file burns first and fastest — a sighting unrecorded is a door unmapped (heat −15). Somewhere a clerk is re-interviewing a lane that has learned, professionally, to remember nothing.");
  }
  return done(cur, `${def.title} is ash. Whatever it could have proven — in a courtroom, in the Crier, in the great case — it proves nothing now, forever. The harbor's memory is a physical thing, and you have made it smaller on purpose.`);
}

// ---- The Quiet Ward: the laboratory ----

export function raidLab(s: GameState, rand: () => number = Math.random): R17Result {
  if (!s.r17.labFound) return done(s, "You can't raid a place you haven't found. Mission II — the Quiet Ward — is the finding.");
  if (s.r17.labShutDown) return done(s, "The Ward is shut: doors chained by the Ministry's own order, the river door bricked. Whatever it was, it is evidence now, not a place.");
  if (s.r17.labRaided) return done(s, "The Ward's doors stand open from your first visit — the staff fled, the guard rotated to nothing. Steal its research or shut it down; the raiding is done.");
  const guard = 70 + s.r17.escapees.filter((e) => !e.dealt).length * 6;
  if (contest(wardenProwess(s) + 6, guard, rand)) {
    let cur = withR17(s, { labRaided: true });
    cur = applyEffects(cur, { heat: 8 }).state;
    cur = pushNews(cur, "TROUBLE AT THE QUIET WARD",
      "The Ministry reports 'an incident of disorder' at the Quiet Ward in the night — broken locks, a emptied dispensary, staff 'unavailable for comment in perpetuity'. The Crier's Dessa Linn has asked for the Ward's discharge roster in print. The Ministry has declined, in writing, twice.",
      "plain", "warden");
    return done(cur, "You're in — past the river door, past the dispensary, into the rooms the roster never mentions: benches, restraints sized for people, serum in grey ranks, and charts that grade human beings like cargo. The guard that mattered is down or fled. The Ward stands open to your next choice: steal its research, or shut the whole thing down in the light. Heat +8 — the Ministry knows a door was opened, if not yet by whom.");
  }
  let cur = applyEffects(s, { health: -20, heat: 10 }).state;
  const loose = cur.r17.escapees.length;
  if (loose < 3) {
    const names = ["the Bellowing Man", "Sister Static", "the Long Apprentice"];
    cur = withR17(cur, {
      escapees: [
        ...cur.r17.escapees,
        { id: `esc_${cur.day}_${loose}`, name: names[loose] ?? "the Quiet One", day: cur.day, dealt: "", wins: 0 },
      ],
    });
    return done(cur, `The Ward's guard is not men — not anymore. What meets you in the dispensary was a patient once (−20 Health) and in the fighting something gets loose: a door, a scream cut off, and by morning the harbor has a new ghost story with a roster number. An escapee is loose in Vesskar (see below), and it is traceable — to the Ward, to the Ministry, to the whole buried pattern. Even your failures are evidence now. Heat +10.`);
  }
  return done(cur, "The Ward holds — this time. You come out bleeding (−20 Health) with the river door shut behind you and the Ministry's questions already forming (heat +10). Grow, case it, bring allies of your numbers: the laboratory is a real place with real defenses, and it does not grade on effort.");
}

export function stealResearch(s: GameState): R17Result {
  if (!s.r17.labRaided) return done(s, "The research is inside the Ward, and the Ward's doors are shut to you. Raid first.");
  if (s.r17.researchStolen) return done(s, "The research is already yours — charts, doses, the serum's whole grammar, in a hand that never changes.");
  let cur = gainEvidence(s, "lab_vial");
  cur = gainFact(cur, "lab_makes_weapons");
  cur = withR17(cur, { researchStolen: true });
  cur = applyEffects(cur, { power: 4 }).state;
  return done(cur, "The research is yours: the serum's grammar entire — what it hardens, what it hollows, the dose that makes a dockhand into a siege engine and the dose that makes him stop being anyone. Understanding it changes your own hand in a fight (+4 Power, permanently). And the vial in your locker is no longer a rumor: it is the Ward, in glass, with a patient's name on the label.");
}

export function shutDownLab(s: GameState): R17Result {
  if (!s.r17.labRaided) return done(s, "Shutting the Ward down takes being inside it with the doors held. Raid first.");
  if (s.r17.labShutDown) return done(s, "Already shut — chained, bricked, and being lied about by professionals.");
  let cur = gainFact(s, "experiments_real");
  cur = withR17(cur, {
    labShutDown: true,
    approval: clamp(cur.r17.approval + 6, 0, 100),
  });
  cur = applyEffects(cur, { karma: 8 }).state;
  cur = pushNews(cur, "THE QUIET WARD, CLOSED",
    "By the Ministry's own order, read aloud on the Bell Green by a clerk who had clearly been given it that morning: the Quiet Ward is CLOSED, its patients 'transferred', its staff 'reassigned', its records 'under review'. The Council takes full credit for its vigilance. The harbor, which has buried forty-one names a season from that roster, reads the word 'transferred' the way it deserves.",
    "plain", "warden");
  cur = checkClaims(cur).state;
  return done(cur, "Shut down — in the light, with witnesses, with the roster read into a record the shadow cannot quietly re-score. The fact of the experiments is now PROVEN in the harbor's book (and a certain claim about mended servants just died on paper in your Codex). The government takes the credit on the Bell Green, of course (approval +6) — theater is what it's for. Underneath: one of the shadow's two hands is off the table, and everyone who matters knows whose work it was. Karma +8.");
}

export function supplyLab(s: GameState): R17Result {
  if (!s.r17.labFound) return done(s, "You can't supply a place you haven't found.");
  if (s.r17.labShutDown) return done(s, "The Ward is shut. Your custom would need a new address and a worse soul.");
  if (govGate(s, "supply")) return done(s, "The Ward's buyers take one delivery a day. Even damnation has a receiving schedule.");
  let cur: GameState = { ...s, gold: s.gold + 60 };
  cur = govStamp(cur, "supply");
  cur = applyEffects(cur, { karma: -10 }).state;
  cur = withR17(cur, { labSupplied: cur.r17.labSupplied + 1 });
  return done(cur, "Sixty gold, paid in old Charter coin through a dispensary window that does not open so much as accept. What you delivered will be dosed into somebody whose name is on a roster — the harbor will meet them later, harder to kill and less themselves, and a thread of that runs back to this window and your hand on it. Karma −10. The evil road has a receiving dock. You have used it.");
}

export function confrontEscapee(s: GameState, id: string, mode: "kill" | "capture", rand: () => number = Math.random): R17Result {
  const esc = s.r17.escapees.find((e) => e.id === id);
  if (!esc || esc.dealt) return done(s, "That one is dealt with, or was never loose. The harbor's ghost stories update nightly.");
  // Hard to kill: it takes two clean wins to finish one.
  if (!contest(wardenProwess(s), 88, rand)) {
    const cur = applyEffects(s, { health: -22 }).state;
    return done(cur, `${esc.name} is what the Ward was FOR: faster than the eye's report, stronger than the body's memory, and fighting with a technique that has no school because it has a dosage. You survive it (−22 Health) the way you survive weather — by being somewhere else when it peaks. It is still loose. It will take two clean wins to finish, and the harbor is learning its shape.`);
  }
  const wins = esc.wins + 1;
  if (wins < 2) {
    const cur = withR17(s, {
      escapees: s.r17.escapees.map((e) => (e.id === id ? { ...e, wins } : e)),
    });
    return done(cur, `A clean win — the first anyone has ever scored on ${esc.name}, and it knows it: something in the serum's confidence cracks, and it goes to ground bleeding grey. Once more like that and it's finished. Hard to kill is not impossible to kill. The Ward's arithmetic just runs longer.`);
  }
  if (mode === "capture") {
    let cur = gainEvidence(s, "lab_vial");
    cur = gainFact(cur, "experiments_real");
    cur = withR17(cur, {
      escapees: cur.r17.escapees.map((e) => (e.id === id ? { ...e, dealt: "taken alive" } : e)),
    });
    cur = checkClaims(cur).state;
    cur = pushNews(cur, "THE GHOST, TAKEN ALIVE",
      `${esc.name} — the harbor's new ghost — has been taken ALIVE by the Warden and delivered, sedated and chained, to the Bell Infirmary's public ward, where physicians who are not the Ministry's are asking it questions it answers in a dockhand's voice. The Ministry has declined to comment. The roster has acquired, at last, a discharge.`,
      "for", "warden");
    return done(cur, `Taken alive — the single most valuable outcome in the harbor tonight. ${esc.name} is a person again in a public ward, talking, and everything they say is a nail: the experiments are now a PROVEN fact in your book, a vial of the serum sits in your locker, and a claim in your Codex just died on paper. The shadow government has a leak shaped like a human being.`);
  }
  let cur = withR17(s, {
    escapees: s.r17.escapees.map((e) => (e.id === id ? { ...e, dealt: "put down" } : e)),
  });
  cur = applyEffects(cur, { karma: -3, heat: 5 }).state;
  return done(cur, `Put down — at the end of a fight the lane will describe badly and remember exactly. ${esc.name} was a weapon the Ward built out of a person; what you killed was both, and the proportions are between you and your sleep. The trace, though, is evidence: bodies like that don't occur in nature, and the harbor's physicians are saying so in writing.`);
}

// ---- Government theater & witness protection ----

export const THEATER_ACTS: { id: string; name: string; line: string }[] = [
  { id: "ceremony", name: "Stand the medal ceremony", line: "Be seen, decorated, photographed by the Crier's artist — the government's hero story, with your face in it." },
  { id: "hijack_trial", name: "Speak at the show trial", line: "A staged conviction needs an audience that believes. One true sentence from a known Warden, in that room, costs the theater its spell." },
  { id: "expose_amnesty", name: "Spoil the public amnesty", line: "The Council pardons photogenic debtors on the Green. Spend a piece of shadow evidence there, aloud, and watch mercy curdle into questions." },
];

export function theaterAct(s: GameState, id: string): R17Result {
  if ((s.r17.theaterDay[id] ?? 0) + 5 > s.day) return done(s, "The theater's calendar is the government's slowest weapon: one performance per act per five days. The audience must be allowed to forget between shows.");
  let cur = withR17(s, { theaterDay: { ...s.r17.theaterDay, [id]: s.day } });
  if (id === "ceremony") {
    cur = applyEffects(cur, { reputation: 2 }).state;
    cur = withR17(cur, { approval: clamp(cur.r17.approval + 3, 0, 100) });
    return done(cur, "You stand where the light is arranged, take the medal's weight, and smile the harbor's smile. It is not hypocrisy, exactly — the grain was real, the lanterns are lit, the hero story is even partly true. That is what makes the theater load-bearing (approval +3, reputation +2). Somewhere under the Green, a clerk notes your cooperation in a margin. Everything here is somebody's evidence.");
  }
  if (id === "hijack_trial") {
    if (s.heat < 40 && heldEvidence(s).length === 0)
      return done(s, "Hijacking a show trial takes standing in that room: the Watch's heat on you at 40+, or evidence in your locker the room can smell. A nobody's true sentence is just noise.");
    cur = applyEffects(cur, { reputation: 4, heat: 3 }).state;
    cur = withR17(cur, { approval: clamp(cur.r17.approval - 6, 0, 100) });
    cur = pushNews(cur, "A SENTENCE, INTERRUPTED",
      "The show trial of a photogenic smuggler stopped mid-sentence today — stopped by the Warden, standing in the gallery, saying one true thing in a level voice. The conviction proceeded, of course. The spell did not. The harbor is repeating the sentence tonight in two tones.",
      "for", "warden");
    return done(cur, "One true sentence, level-voiced, in the theater's own room — and the conviction proceeds while the belief drains out of the walls (approval −6, reputation +4). The government will stage another trial. It will check the gallery first, forever, and that checking is your monument.");
  }
  // expose_amnesty
  const ev = heldEvidence(s, "shadow").find((e) => !e.used);
  if (!ev) return done(s, "Spoiling the amnesty takes a piece of shadow evidence to spend aloud. Your locker holds none that's unspent.");
  cur = withR17(cur, {
    evidence: cur.r17.evidence.map((e) => (e.id === ev.id ? { ...e, used: true } : e)),
    approval: clamp(cur.r17.approval - 8, 0, 100),
  });
  cur = pushNews(cur, "MERCY, INTERRUPTED",
    `The amnesty ceremony broke today on a single object held up in the sunlight: ${ev.def?.title ?? "a paper"} — and the Warden's voice over the Green, naming what it was and where it came from. The pardons were completed, in the end, to a crowd that had stopped applauding. The Council's mercy machinery will not run clean for a season.`,
    "for", "warden");
  return done(cur, `Spent aloud, in sunlight, in front of the pardoned and the press: ${ev.def?.title ?? "the evidence"} — and the amnesty's spell breaks over it (approval −8). The pardons still happen; mercy performed is mercy performed. But the harbor watched the government's own stage used against it, and the harbor does not unwatch things.`);
}

export function placeInSafehouse(s: GameState, who: string): R17Result {
  if (s.r17.safehouseFor === who) return done(s, "They are already in the safehouse — an address known to four people, two of whom are you.");
  if (s.gold < 15) return done(s, "Witness protection costs 15 gold — the house, the keeper, the false name's paperwork. Protection is a physical thing too.");
  if (who === "witness" && s.r16.chairCase.witnesses < 1)
    return done(s, "There is no witness standing ready to protect. The chair's case (Villains panel) is where witnesses come from.");
  if (who !== "witness" && officialById(who) && !officialState(s, who).turned && !officialState(s, who).blackmailed)
    return done(s, `${officialById(who)?.name} won't run to a safehouse on your say-so. Turn them, or hold their leash, first.`);
  if (who !== "witness" && !officialById(who) && !JOURNALISTS.some((j) => j.id === who))
    return done(s, "The safehouse shelters three kinds of soul: a witness, a turned minister, a journalist in the wind. Name one.");
  let cur: GameState = { ...s, gold: s.gold - 15 };
  cur = withR17(cur, { safehouseFor: who });
  const name = who === "witness" ? "Your standing witness" : (officialById(who)?.name ?? JOURNALISTS.find((j) => j.id === who)?.name ?? who);
  return done(cur, `${name} is in the safehouse — a quiet house above a bakery, a keeper who asks nothing, a name that isn't theirs on the door. Whoever comes for them now — and in this harbor, someone was going to — will find an empty chair and a cold hearth. Protection, like evidence, is a physical thing: it works because it is somewhere, guarded, and paid for.`);
}

// ---- The press ----

export function cultivatePress(s: GameState, id: string): R17Result {
  const j = JOURNALISTS.find((x) => x.id === id);
  if (!j) return done(s, "No such journalist. The Crier's staff turns over; its appetites don't.");
  if (id === "dessa" && s.r17.govDay["dessa_dead"] === 1) return done(s, "Dessa Linn is dead. The Crier runs her last notebook in installments and calls it a memorial.");
  if (govGate(s, `press_${id}`)) return done(s, `${j.name} has taken your coffee once today. Journalism, like blackmail, spoils with frequency.`);
  if (s.gold < 10) return done(s, "Cultivating the press costs 10 gold — coffee, ink, and the price of being a source who pays their own way.");
  let cur: GameState = { ...s, gold: s.gold - 10 };
  cur = govStamp(cur, `press_${id}`);
  cur = withR17(cur, { press: { ...cur.r17.press, [id]: clamp((cur.r17.press[id] ?? 0) + 12, -100, 100) } });
  return done(cur, `Coffee, ink, and one true thing told carefully. ${j.name}'s regard for you rises to ${cur.r17.press[id]}. ${id === "rusk" ? "Rusk listens the way editors do — for the story under the story. Remember that a quieter man has been feeding him true stories for years, and ask yourself what wall those bricks are building." : "Dessa writes down everything, including the things you didn't say. It is her genius and, one day, possibly her obituary. Protect your sources, Warden — in this harbor they are targets with notebooks."}`);
}

export function leakToPress(s: GameState, id: string, rand: () => number = Math.random): R17Result {
  const j = JOURNALISTS.find((x) => x.id === id);
  if (!j) return done(s, "No such journalist.");
  if (id === "dessa" && s.r17.govDay["dessa_dead"] === 1) return done(s, "Dessa Linn is dead. There is no one at the Crier to leak to who would run it whole.");
  const ev = heldEvidence(s, "shadow").find((e) => !e.used) ?? heldEvidence(s).find((e) => !e.used);
  if (!ev) return done(s, "A leak takes a physical thing: an unspent piece of evidence in your locker. Journalists print paper, not convictions.");
  if ((s.r17.press[id] ?? 0) < 15)
    return done(s, `${j.name} won't run your paper yet — sources are vouched for before they're printed (regard 15+; cultivate them first). An unvouched leak is just litter with secrets on it.`);
  let cur = withR17(s, {
    evidence: s.r17.evidence.map((e) => (e.id === ev.id ? { ...e, used: true } : e)),
    leaksGiven: s.r17.leaksGiven + 1,
  });
  // His mouthpiece: a story fed through Rusk — or any story while
  // his trust in you runs deep and his pattern unseen — can come
  // out shaped. The facts stay right. The shape is his.
  const twisted = (id === "rusk" || s.r17.cassianTrust >= 50) && !s.r17.patternSeen && rand() < 0.4;
  if (twisted) {
    cur = withR17(cur, { approval: clamp(cur.r17.approval - 2, 0, 100) });
    cur = pushNews(cur, "QUESTIONS AT THE CENSUS OFFICE",
      `The Crier prints ${ev.def?.title ?? "a document"} today — the facts entire, and somehow the story lands as a tale of one rogue clerk, long dismissed, nothing systemic at all. The harbor shrugs. Somewhere, a quiet man is pleased with a shape he did not have to draw in public.`,
      "plain", "warden");
    return done(cur, `Printed — and wrong. Not in its facts: every fact you gave ran true. In its SHAPE: a rogue clerk, a closed matter, nothing systemic, nothing to dig at. The harbor shrugs (approval −2 only). Somebody with a lifetime of patience has been feeding this newspaper true stories for years, and the wall those bricks built just absorbed yours. When you can see the pattern, stories will land differently. Until then: choose your mouthpiece like a weapon.`);
  }
  cur = withR17(cur, { approval: clamp(cur.r17.approval - 7, 0, 100) });
  cur = pushNews(cur, "PAPER, IN THE SUNLIGHT",
    `${j.name} prints ${ev.def?.title ?? "a document"} in the Crier's full morning run — with the names, the dates, and the roster arithmetic the Ministry declined to provide. The Council's spokesman calls it 'a forgery of unusual quality'. The harbor, which buries its dead by that roster, is reading it twice (government approval −7).`,
    "for", "warden");
  return done(cur, `Printed whole, in the morning run, with your evidence's full weight behind it (approval −7). The Council calls it a forgery of unusual quality, which is the government's way of saying the paper is real. Every leak like this one moves the harbor one morning closer to believing the whole pattern — and makes its printer a person the shadow must now price. Watch your sources, Warden.`);
}

// ---- The missions, worked ----

export function missionSecondBooks(s: GameState): R17Result {
  if (missionState(s, "second_books") === "done") return done(s, "Done. The Census's second set of books is in your locker and its margins are in your head.");
  const inside = s.r14.watch.coverFaction !== "" || s.r14.watch.enlisted;
  if (!inside && s.gold < 20) return done(s, "The audit takes an inside hand — a Watch cover or career — or 20 gold of clerks' courage.");
  let cur: GameState = inside ? s : { ...s, gold: s.gold - 20 };
  cur = gainEvidence(cur, "census_margins");
  cur = withR17(cur, { registryFound: true });
  cur = setMission(cur, "second_books", "done");
  cur = pushNews(cur, "A QUIET AUDIT AT THE CENSUS",
    "Nothing happened at the Census Office this week, according to the Census Office — no audit, no questions, no clerk dismissed. The Keeper was seen at the Temple afterward, standing a long time before the bell, not praying in any way the Temple recognizes.",
    "plain", "warden");
  return done(cur, "You have seen the second set of books. Beneath the Census's fair columns of names and households runs the Registry entire: scores, margins, pencil futures — 'cultivate', 'steer', 'resolve' — written against living people in a hand that does not change. Your own file is findable now (the Registry panel, below), and the margins themselves are in your locker as evidence. The government's kindest public promise — a fair count for fair shares — is a scoring machine. That is fact one. There will be others.");
}

export function missionQuietWard(s: GameState): R17Result {
  if (missionState(s, "quiet_ward") === "done") return done(s, "Done. The Ward's river door has a watcher-shaped memory now, and you are it.");
  if (missionState(s, "second_books") !== "done") return done(s, "Mission I first. The Ward's traffic only means something once you know what the Registry selects for.");
  let cur = gainEvidence(s, "ward_roster");
  cur = withR17(cur, { labFound: true });
  cur = setMission(cur, "quiet_ward", "done");
  return done(cur, "One full night on the river stairs, and the pattern stands up out of the fog: the Ward admits from the Registry's 'resolve' rows — the scored expendable, the kinless, the forgotten — and what leaves by the river door is not patients and is not corpses. It is cargo: sedated, graded, and bound for benches you will find when you raid the place (the Laboratory panel, below). The roster is in your locker. The laboratory is found. Fact two is assembling itself.");
}

export function missionMargins(s: GameState): R17Result {
  if (missionState(s, "margins") === "done") return done(s, "Done. The cache is assembled, and a claim in your Codex has already paid for it.");
  if (missionState(s, "quiet_ward") !== "done") return done(s, "Missions I and II first — the cache is those two papers, read together.");
  const has = (id: string) => s.r17.evidence.some((e) => e.id === id && e.held);
  if (!has("census_margins") || !has("ward_roster"))
    return done(s, "The cache needs both papers IN your locker — the census margins and the Ward's roster. Spent or destroyed evidence can't be read together. (The missions' gifts can be re-earned only by the harbor's slow mercy: they cannot. Guard your paper.)");
  let cur = gainFact(s, "karma_scored");
  cur = setMission(cur, "margins", "done");
  const before = proofScore(cur);
  cur = checkClaims(cur).state;
  const after = proofScore(cur);
  return done(cur, `Read together, the two papers prove the thing itself: the Registry SCORES the harbor — every citizen, by deed and debt and temper, in secret, for thirty years — and the Ward's intake is chosen from its lowest rows. 'Karma' is not a philosophy in Vesskar. It is a filing system. That is now a FACT in your book${after > before ? ` — and it has already killed a claim in your Codex, retroactively, in the quiet man's own words (proof ${after})` : ""}. Fact three waits in a minister's mouth.`);
}

export function missionConfession(s: GameState): R17Result {
  if (missionState(s, "confession") === "done") return done(s, "Done. A minister's confession is a heavy thing to carry twice.");
  const turned = OFFICIALS.find((o) => {
    const st = officialState(s, o.id);
    return st.turned || st.blackmailed;
  });
  if (!turned) return done(s, "No minister has turned or been leashed yet. The Government panel keeps their stances — build one with coin and kindness, or with dirt.");
  let cur = gainFact(s, "experiments_real");
  cur = gainEvidence(cur, "doctored_ledger");
  cur = setMission(cur, "confession", "done");
  cur = checkClaims(cur).state;
  return done(cur, `${turned.name} confesses — in writing, in a shut room, in the shaking hand of a person signing their own scaffold: the Quiet Ward is a laboratory; its patients are made into weapons — hardened, hollowed, hard to kill — for a war the Council prepares for and does not name; the Registry chooses who is taken; and the orders come down through channels that have no names, only handwriting. The experiments are now a PROVEN FACT in your book, a doctored page joins your locker, and a claim in your Codex — about mended servants — lies dead on the paper where he spoke it.`);
}

export function missionArchive(s: GameState): R17Result {
  if (missionState(s, "archive") === "done") return done(s, "Done. The Archive's leaf is yours; its fate is the remaining question.");
  if (!s.r17.labFound) return done(s, "The Archive's keepers watch the Ward's watchers. Find the laboratory first (Mission II) — a thief the shadow hasn't priced is a thief it catches.");
  if (s.playerClass !== "shadow" && s.skills.length < 5)
    return done(s, `The deepest heist in Vesskar takes a thief's craft: the Shadow class, or five skills learned in any schools (you hold ${s.skills.length}). The Archive has eaten better-prepared burglars than most.`);
  let cur = gainEvidence(s, "archive_leaf");
  cur = gainFact(cur, "charter_from_council");
  cur = gainFact(cur, "bell_cannons");
  cur = setMission(cur, "archive", "done");
  cur = checkClaims(cur).state;
  return done(cur, "You have held the true history of Vesskar in your hands: the Charter entire — the Founder's Census in the Founder's own hand, an honest instrument with its safeguard written plain: score the deed, never damn the man. And bound behind it, the amendment leaf that replaced it within a year of his death, in his son's taught hand: the safeguards struck through, the scoring made secret and total, 'that the harbor may be governed by its own deserts, quietly, forever.' The father wrote a shield. The son filed it into a sword, and signed the work. The Ledger's charter answers to the Council. The bell was cast from a drowned founder's cannons. Two more of his claims die on your paper as you read. A leaf of it is in your locker. What you DO with the truth is the loudest choice of this campaign (the Archive panel, below).");
}

export function archiveFateAct(s: GameState, fate: "published" | "sold" | "burned" | "wielded"): R17Result {
  if (missionState(s, "archive") !== "done") return done(s, "The Archive is not yours yet (Mission V).");
  if (s.r17.archiveFate !== "") return done(s, `The Archive's fate is already written: ${s.r17.archiveFate}. Some choices are doors that only open inward, once.`);
  let cur = withR17(s, { archiveFate: fate });
  if (fate === "published") {
    cur = withR17(cur, { approval: clamp(cur.r17.approval - 15, 0, 100) });
    cur = applyEffects(cur, { reputation: 6 }).state;
    cur = pushNews(cur, "THE TRUE CHARTER, PRINTED",
      "The Crier's whole morning run is one document: the Charter's seventh clause, entire, with its second signature — the scoring engine the harbor has lived inside for thirty years, printed where every lane can read it. The Council has not yet commented. The bell has rung twice, unplanned. The harbor is very quiet, the way a room is quiet after a name is finally said.",
      "for", "warden");
    return done(cur, "Published — the whole truth, in the morning run, in every district at once (approval −15, reputation +6). There is no re-scoring a harbor that has read its own file. Whatever the Exposure still needs, it no longer needs the Archive's permission.");
  }
  if (fate === "sold") {
    cur = { ...cur, gold: cur.gold + 150 };
    cur = applyEffects(cur, { karma: -8 }).state;
    return done(cur, "Sold — 150 gold, a private vault, a buyer's name you were careful not to learn. The truth of Vesskar now belongs to whoever could afford it, which is how it always belonged to someone. Karma −8. The money spends like any money. That is the worst part, and you knew it at the window.");
  }
  if (fate === "burned") {
    cur = applyEffects(cur, { karma: 2, heat: -5 }).state;
    return done(cur, "Burned — leaf by leaf, in your own hearth, unwitnessed. The true history of Vesskar now exists in exactly one place: your memory, which will die with you, which is what you chose. The shadow keeps its secret; you keep your soul's lighter weight and the harbor keeps its sleep. Some Wardens call that mercy. The mirror, as usual, declines.");
  }
  cur = applyEffects(cur, { power: 8 }).state;
  cur = withR17(cur, { cassianTrust: clamp(cur.r17.cassianTrust - 20, 0, 100) });
  return done(cur, "Wielded. You keep the Archive — not to free the harbor, but to hold what it holds: the original names, the real charter, the pen's own history. Doors open for you that have no handles (Power +8). And somewhere, a quiet man revises his estimate of you downward in the column that matters to him: you are no longer weather he can wait out. You are a rival hand. He will play you differently now — colder, and with more respect than love ever got from him.");
}

export function exposeShadow(s: GameState): R17Result {
  if (s.r17.exposed) return done(s, "Exposed already. The harbor is living in the after — martial weather, a frightened Council, and a pen that has lost its anonymity. What remains is what you build in the open.");
  const facts = s.r17.factsKnown;
  const missing: string[] = [];
  if (!facts.includes("karma_scored")) missing.push("the Registry proven (Mission III)");
  if (!facts.includes("experiments_real")) missing.push("the experiments proven (Mission IV, the Ward shut down, or an escapee taken alive)");
  const shadowHeld = heldEvidence(s, "shadow").length;
  if (shadowHeld < 2 && s.r17.archiveFate !== "published")
    missing.push(`two pieces of shadow evidence in your locker (you hold ${shadowHeld}) — or the Archive published`);
  const pressStands = (s.r17.press["dessa"] ?? 0) >= 20 || (s.r17.press["rusk"] ?? 0) >= 20;
  if (!pressStands && s.r17.approval > 35)
    missing.push("a press that will stand with you (a journalist's regard at 20+) — or a government already too unpopular to survive the printing (approval 35 or under)");
  if (missing.length > 0)
    return done(s, `The Exposure is not ready. Still missing: ${missing.join("; ")}. Exposure is a detonation, not an announcement — everything must be true, held, and printable in the same morning, or the shadow re-scores the story by dusk.`);
  let cur = gainFact(s, "cassian_census_hand");
  // The Exposure prints the piece — and the Warden, reading their
  // own proof whole, has the name now (round eighteen's law: the
  // discovery is earned here, in the open, by the Warden's hand).
  cur = { ...cur, r18: { ...cur.r18, discovered: true, discoveredDay: cur.day } };
  cur = withR17(cur, {
    exposed: true,
    approval: Math.min(cur.r17.approval, 18),
    martialLawUntil: cur.day + 3,
  });
  cur = applyEffects(cur, { reputation: 8, factions: { ledger: -12, watch: 4 } }).state;
  cur = checkClaims(cur).state;
  cur = pushNews(cur, "THE PEN, NAMED",
    "THE CRIER — SPECIAL RUN, EVERY DISTRICT, ONE MORNING: the Registry is real, the scoring is real, the Quiet Ward is a laboratory, the patients are weapons, and the hand in the margins — a great house's taught hand, writing undetected in the Registry's own margins for nineteen years — has a history, a bloodline, and a NAME THE HARBOR ALREADY KNOWS. The Council has declared a public emergency. The bell is ringing. Nobody is pretending anymore, in either direction.",
    "for", "warden");
  cur = addJournal(cur, "The exposure",
    "It is done, and it cannot be undone, which was the entire design. And folded inside the proof, where only I would fold it: the hand in the Registry's margins is HIS — the quiet man never built the machine that weighs this harbor; his father did that, out of his grandfather's honest Census. The son's hand is in it because he took the files, all of them, and a man who holds the whole file can write in its margins without any clerk alive noticing the ink. That is a piece of Cassian Wren's true position, in print, in my hand. Not the whole of him. He would want me to know there is more. There is always more. That, too, is the design — his, this time.");
  return done(cur, "EXPOSED. In one morning, in every district, with paper: the Registry, the Ward, the pen — and folded inside it, the piece of the quiet man this whole campaign was always going to cost him: the hand in the Registry's margins is Cassian Wren's. He did not build the machine that weighs Vesskar — his father built it, out of the Founder's honest Census — but he holds its whole file, and he has been writing in its margins for nineteen years, the one hand outside the government the machine cannot see. That is not all of him. It was never going to be all of him. But it is TRUE, and printed, and his — and the government's answer is already forming: martial law for three days, a frightened Council, and a harbor deciding what it is now that it can see the strings (approval 18, reputation +8). The story of this game was always one story. Now the harbor knows it too.");
}

// ================= E. Cassian: the trust economy =================

export function cassianGone(s: GameState): boolean {
  return s.dead.includes("cassian" as NpcId) || s.r16.cassianDone !== "" || (s.r17.govDay["cassian_gone_until"] ?? 0) > s.day;
}

/** A conversation with the quiet man. He pays a real truth —
 *  recorded in your Codex as a claim, forever — and the price,
 *  if you choose to pay it, is a secret. He never lies about the
 *  exchange rate. That is the most frightening thing about him. */
export function converseCassian(s: GameState, secretId: string | null): R17Result {
  if (cassianGone(s))
    return done(s, s.r16.cassianDone ? "The quiet man's file is closed — by your hand, in the manner you chose." : "The quiet man is not receiving. A man you tried to kill gets a season of privacy; it is the least etiquette the harbor enforces.");
  if (govGate(s, "cassian_talk")) return done(s, "He has taken his tea with you today. Even intimacy with the weather is rationed — by him, deliberately, so you'll value it. It works. That's the problem. It works.");
  const nextClaim = CASSIAN_CLAIMS.find((c) => !s.r17.claims.some((k) => k.id === c.id));
  let cur = govStamp(s, "cassian_talk");
  if (secretId) {
    const secret = CASSIAN_SECRETS.find((x) => x.id === secretId);
    if (!secret) return done(s, "He tilts his head. That is not a coin he recognizes.");
    if (s.r17.secretsTold.includes(secretId))
      return done(s, "You have already told him that. He remembers — oh, he remembers — but he does not pay twice for the same coin, and neither should you expect him to.");
    if (!secretAvailable(s, secretId))
      return done(s, `You reach for that secret and find you don't hold it — not yet, not truly. He watches you discover this with perfect courtesy. "Another time," he says, "when it's real." He can tell. He can ALWAYS tell. That is worth more to you than the truth he was selling: remember it.`);
    cur = withR17(cur, {
      secretsTold: [...cur.r17.secretsTold, secretId],
      cassianTrust: clamp(cur.r17.cassianTrust + 14, 0, 100),
    });
    cur = { ...cur, cassianDeals: cur.cassianDeals + 1 }; // a secret told is a favor taken — his count, kept honestly
    if (nextClaim) {
      cur = withR17(cur, {
        claims: [...cur.r17.claims, { id: nextClaim.id, text: nextClaim.text, day: cur.day, factId: nextClaim.factId, contradicted: false }],
      });
      cur = checkClaims(cur).state;
      return done(cur, `You pay: ${secret.label.toLowerCase()}. He receives it the way a bank receives a deposit — without expression, without gratitude, with total, permanent recall. His trust in you stands at ${cur.r17.cassianTrust}. And he pays, in full, in truth: ${nextClaim.text} It is written in your Codex, in his words, dated today. Whatever it is worth later — comfort, weapon, or evidence — it is yours now, and so, in the exact measure of one secret, is a piece of you his.`);
    }
    return done(cur, `You pay: ${secret.label.toLowerCase()}. He receives it like a deposit in a bank that has never once been robbed. His trust in you stands at ${cur.r17.cassianTrust}. Today he has no new truth to sell — he has given you eight, and even his well has a bottom he shows people. What he does instead is worse: he is simply, warmly, entirely glad you came.`);
  }
  if (nextClaim) {
    cur = withR17(cur, {
      claims: [...cur.r17.claims, { id: nextClaim.id, text: nextClaim.text, day: cur.day, factId: nextClaim.factId, contradicted: false }],
      cassianTrust: clamp(cur.r17.cassianTrust + 3, 0, 100),
    });
    cur = checkClaims(cur).state;
    return done(cur, `Tea, and talk, and — because you listened the way he teaches people to listen — a truth, freely given: ${nextClaim.text} It goes into your Codex in his words, dated. He charged you nothing today. A gift from ${cassianDiscovered(cur) ? "Cassian Wren" : "the quiet man"} is the most expensive thing in Vesskar; it is priced in the visit itself, in the habit of him, in how natural this chair is becoming. He knows. You know. The tea is excellent. It always is.`);
  }
  return done(cur, "Tea, and talk, and nothing new sold in either direction — he has given you eight truths and taken what you've paid, and today the two of you simply sit in the weather of each other. It is, you notice, the most restful hour of your week. You notice yourself noticing. He pours.");
}

/** The claims ledger, audited against the facts: every claim a
 *  newly learned fact disproves is marked contradicted —
 *  retroactively, in the Codex, in his own earlier words — and
 *  each contradiction is worth proof against him, because only a
 *  real pattern needs defending, and only a liar's paper burns
 *  this clean. */
export function checkClaims(s: GameState): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  let cur = s;
  for (const claim of cur.r17.claims) {
    if (claim.contradicted || !claim.factId) continue;
    if (!cur.r17.factsKnown.includes(claim.factId)) continue;
    cur = withR17(cur, {
      claims: cur.r17.claims.map((c) => (c.id === claim.id ? { ...c, contradicted: true } : c)),
    });
    cur = { ...cur, r16: { ...cur.r16, counterproof: cur.r16.counterproof + 1 } };
    notes.push(`ON PAPER: a claim of ${cassianDiscovered(cur) ? "Cassian's" : "the quiet man's"}, written in your Codex on day ${claim.day}, is now contradicted by a proven fact — in his own words, dated, kept. This is how a real liar is caught: not in the room, but in the record. His paper burns clean (+1 proof against him; proof now ${proofScore(cur)}).`);
    cur = addJournal(cur, "A claim, caught",
      `I keep his words the way clerks keep accounts, and today the accounts disagreed — with HIM. ${claim.text} He said that, in my hearing, on day ${claim.day}, and it is not true, and I can prove it is not true, and he does not know that I can. It is the first time the weather has ever felt… touchable.`);
  }
  return { state: cur, notes };
}

/** His kill craft, gated: the pure precondition law. A kill fires
 *  only when EVERY condition holds — his access, his timing, the
 *  victim's exposure, and the method's own needs. The audit reads
 *  this function; so does the dawn. There is one law, and even he
 *  obeys it — he is simply the best alive at satisfying it. */
export function cassianKillCheck(s: GameState, victim: string, method: string): boolean {
  if (s.dead.includes("cassian" as NpcId)) return false;
  if (s.r16.cassianDone !== "") return false;
  if (s.day < 8) return false;
  const lastKill = s.r17.cassianKills[s.r17.cassianKills.length - 1];
  if (lastKill && s.day - lastKill.day < 5) return false;
  if (s.r17.safehouseFor === victim) return false; // protection is a physical thing
  if (victim !== "warden" && victim !== "dessa" && !OFFICIALS.some((o) => o.id === victim)) {
    if (s.dead.includes(victim as NpcId)) return false;
    if ((s.r14.npcJailed[victim] ?? 0) > s.day) return false; // the cells are the one room he doesn't reach into cheaply
  }
  if (victim === "dessa" && s.r17.govDay["dessa_dead"] === 1) return false;
  if (OFFICIALS.some((o) => o.id === victim) && officialState(s, victim).fate === "dead") return false;
  switch (method) {
    case "accident":
      return true; // everyone has a roof, a stair, a cart — access is universal, timing is his
    case "poison":
      return victim !== "warden"; // the Warden's cup is watched by too many hands — his own rule
    case "instrument":
      // Needs a secret spent as the key AND a household to turn:
      // the Warden's own house (partner or children in it), the
      // partner themselves, a parent of the Warden's children, or
      // a parent whose children the slain-book already keeps.
      if (s.r17.secretsTold.length < 1) return false;
      return (
        (victim === "warden" && (s.children.length > 0 || s.partnerId !== "")) ||
        s.partnerId === victim ||
        s.children.some((c) => c.otherParent === victim && c.alive) ||
        Object.values(s.r13.slain).some((r) => r.parentId === victim)
      );
    case "frame":
      // Needs a plausible third party already warm in the Watch's book.
      return Object.entries(s.r14.npcHeat).some(
        ([id, h]) => h >= 15 && id !== victim && !s.dead.includes(id as NpcId),
      );
    case "cutout":
      return s.r17.cassianKills.length >= 1 || s.shadow.clues.length >= 2; // he spends cut-outs only when the pattern is worth hiding
    case "hospital":
      return (s.castSick[victim as NpcId] ?? 0) > 0;
    case "watch_mistake":
      return (s.r14.npcHeat[victim] ?? 0) >= 30;
    case "personal":
      if (victim === "warden")
        return (
          s.r17.cassianTrust >= 60 &&
          s.r17.secretsTold.length >= 2 &&
          s.health <= 50 &&
          !s.r17.cassianKills.some((k) => k.victim === "warden")
        );
      return s.r17.cassianTrust >= 40;
    default:
      return false;
  }
}

/** Which method fits this victim, in his judgment — the method
 *  adapts to the target, and to how much of YOU he holds. */
export function cassianMethodFor(s: GameState, victim: string): string {
  if (victim === "warden") return "personal";
  if ((s.castSick[victim as NpcId] ?? 0) > 0) return "hospital";
  if ((s.r14.npcHeat[victim] ?? 0) >= 30) return "watch_mistake";
  if (cassianKillCheck(s, victim, "instrument")) return "instrument";
  if (OFFICIALS.some((o) => o.id === victim)) return s.r17.cassianKills.length >= 1 ? "cutout" : "accident";
  if (victim === "dessa") return cassianKillCheck(s, victim, "frame") ? "frame" : "poison";
  return s.r17.cassianKills.length >= 2 ? "cutout" : "poison";
}

/** Execute one of his kills. The world sees the cover story; the
 *  Warden's book — once the pattern is being kept — records the
 *  method and its one designed trace. */
function cassianKill(s: GameState, victim: string, method: string, rand: () => number): GameState {
  const def = methodById(method);
  const victimName =
    victim === "warden"
      ? s.wardenName || "The Warden"
      : victim === "dessa"
        ? "Dessa Linn"
        : (officialById(victim)?.name ?? npcName(victim));
  let cur = s;
  const record = (survived: boolean) =>
    withR17(cur, {
      cassianKills: [
        ...cur.r17.cassianKills,
        { victim, victimName, method, day: cur.day, trace: def?.trace ?? "", survived },
      ],
    });
  if (victim === "warden") {
    // The personal attempt: he comes himself, because you gave
    // him the map of your life. It is a contest like any other —
    // his preparation against your remaining strength.
    const atk = 78 + s.r17.secretsTold.length * 4;
    const def2 = wardenProwess(s) + s.health / 3 + rand() * 25;
    if (atk > def2) {
      cur = applyEffects(cur, { health: -200 }).state;
      cur = { ...cur, health: 0, flags: cur.flags.includes("mortal_wound") ? cur.flags : [...cur.flags, "mortal_wound"] };
      cur = record(false);
      cur = pushNews(cur, "THE WARDEN, DOWN",
        "The Warden was found at dawn in a room too clean for the harbor — no sign, no struggle the lane can name, nothing missing but the future. The Watch is investigating. The harbor is holding its breath. A few people, in a few rooms, are doing arithmetic about who benefits, and arriving, very quietly, at a door none of them will knock on.",
        "plain", "warden");
      return cur;
    }
    cur = applyEffects(cur, { health: -18 }).state;
    cur = record(true);
    cur = pushNews(cur, "A QUIET ROOM, DISTURBED",
      "Something happened in the Warden's rooms in the night that the Warden is not describing, and the lane has noticed the not-describing. A chair out of place. A cup, washed. Nothing taken. The harbor has begun, very carefully, to be afraid of a specific quality of silence.",
      "plain", "warden");
    return cur;
  }
  if (victim === "dessa") {
    cur = withR17(cur, { govDay: { ...cur.r17.govDay, dessa_dead: 1 } });
    cur = withR17(cur, { press: { ...cur.r17.press, dessa: 0 } });
    cur = record(false);
    const framed = Object.entries(cur.r14.npcHeat).find(([id, h]) => h >= 15 && !cur.dead.includes(id as NpcId))?.[0];
    if (method === "frame" && framed) {
      cur = {
        ...cur,
        r14: {
          ...cur.r14,
          npcHeat: { ...cur.r14.npcHeat, [framed]: 100 },
          npcJailed: { ...cur.r14.npcJailed, [framed]: cur.day + 10 },
        },
      };
      cur = pushNews(cur, "THE CRIER'S REPORTER, DEAD — AN ARREST",
        `Dessa Linn was found dead at her lodgings, and the Watch has its answer already, gift-wrapped: ${npcName(framed)}, taken within the day on evidence the Commissioner calls 'complete'. The Crier prints the arrest above the fold and the obituary below it, and only one of those stories smells wrong.`,
        "plain", framed);
    } else {
      cur = pushNews(cur, "THE CRIER'S REPORTER, DEAD",
        "Dessa Linn was found dead at her lodgings — a fall, the Watch says, from a window she had complained about in print, twice, as a fire risk. The Crier runs her last notebook in installments. Her editor has not slept. Her sources are doing arithmetic.",
        "plain", "warden");
    }
    return cur;
  }
  if (OFFICIALS.some((o) => o.id === victim)) {
    cur = setOfficial(cur, victim, { fate: "dead" });
    cur = record(false);
    cur = pushNews(cur, "A MINISTER, DEAD",
      `${victimName} is dead — ${method === "accident" ? "a stair, a railing, a wet stone: the harbor's oldest sentence" : method === "hospital" ? "taken by a fever in the Infirmary's own care, in a night when the treatment changed at exactly the wrong hour" : "found at home, peaceful, a cup washed and put away"}. The Council mourns in full ceremony. The office will be re-seated by the week's end. The harbor notes, without saying, that the timing serves somebody.`,
      "plain", "warden");
    return cur;
  }
  // A cast soul.
  const killBy =
    method === "accident" ? "misadventure"
    : method === "frame" ? (Object.entries(cur.r14.npcHeat).find(([id, h]) => h >= 15 && id !== victim && !cur.dead.includes(id as NpcId))?.[0] ?? "unknown")
    : "unknown";
  cur = applyEffects(cur, {
    kill: victim as NpcId,
    killBy,
    killCause:
      method === "accident" ? "a harbor accident — a rope, a load, a wet stone at the wrong hour"
      : method === "hospital" ? "taken by their sickness in the Infirmary, in a night the roster remembers oddly"
      : method === "watch_mistake" ? "killed by the Watch in a raid one word off true"
      : "found dead, quietly, with the room too clean for the harbor",
  }).state;
  cur = record(false);
  if (method === "frame" && killBy !== "unknown") {
    cur = {
      ...cur,
      r14: {
        ...cur.r14,
        npcHeat: { ...cur.r14.npcHeat, [killBy]: 100 },
        npcJailed: { ...cur.r14.npcJailed, [killBy]: cur.day + 10 },
      },
    };
  }
  cur = pushNews(cur, "A QUIET DEATH",
    `${victimName} is dead — ${method === "accident" ? "an accident, say the Watch, and the harbor repeats it in the tone it uses for weather" : method === "watch_mistake" ? "killed in a Watch raid the Commissioner is already calling 'a grave error of address'" : "quietly, at home, of causes the Infirmary phrases carefully"}. The funeral will be well attended. Funerals of the conveniently dead always are.`,
    "plain", victim);
  return cur;
}

/** The pattern surfaces: three traced kills agree, and agreement
 *  is a fact — the fact that turns a ghost story into a case. */
function surfacePattern(s: GameState): GameState {
  if (s.r17.patternSeen || s.r17.cassianKills.length < 3) return s;
  let cur = gainFact(s, "pattern_of_deaths");
  cur = withR17(cur, { patternSeen: true });
  cur = addJournal(cur, "The pattern",
    "Three deaths. Three different shapes — an accident, a cup, a clean room — and one thing in common that is not a thing at all: the TIMING. Each one removed exactly the person standing between a quiet man and something he wanted, at exactly the hour it needed removing. Coincidence is a story the harbor tells itself. Arithmetic is a story that holds up in court. I have started, very carefully, to do arithmetic.");
  cur = pushNews(cur, "THE CRIER ASKS A QUESTION",
    "In a small column, under no headline anyone approved, the Crier's editor asks the harbor a question: how many convenient deaths make a pattern? He names no names. He does not have to. Three funerals in the column's margin agree with each other in a way the official stories do not.",
    "plain", "warden");
  return cur;
}

// ---- Stopping him: the blade, and the law for life ----

export function killCassian(s: GameState, rand: () => number = Math.random): R17Result {
  if (s.dead.includes("cassian" as NpcId)) return done(s, "Cassian Wren is already dead. The weather since has been ordinary, which still feels like a trick.");
  if (s.r16.cassianDone !== "") return done(s, "His file is closed, in the manner you chose. There is no second ending for a man like that; he would have insisted on it.");
  if (!s.r17.patternSeen && s.r17.cassianTrust < 60)
    return done(s, "You cannot kill a man you cannot find — and finding him means one of two things: seeing his pattern whole (three traced kills, read together), or being trusted by him so completely (trust 60+) that he lets you stand inside his guard. At present you have neither. That is not the game being coy. That is what he IS.");
  const atk = wardenProwess(s) + (s.r17.patternSeen ? 18 : 0) + (s.r17.cassianTrust >= 60 ? 12 : 0) + rand() * 20;
  if (atk > 100 + rand() * 15) {
    let cur = applyEffects(s, {
      kill: "cassian" as NpcId,
      killBy: "warden",
      killCause: "by the Warden's hand — the one death in Vesskar with no intermediary, no cut-out, no weather in it at all",
      heat: 16,
    }).state;
    cur = { ...cur, r16: { ...cur.r16, cassianDone: "killed" } };
    cur = applyEffects(cur, { factions: { ledger: -10 } }).state;
    cur = pushNews(cur, "THE QUIET MAN, DEAD",
      "Cassian Wren is dead, and the harbor does not know how to hold the fact: no illness, no enemy anyone can name, no weather in the room at all. His rooms were found swept. His book — the famous book — was found open to a page with one name on it, and the name was his own, in his own hand, dated the day before. The Ledger has lost its maker's shadow. The Registry has lost its pen. The funerals are beginning, and every powerful person in Vesskar is attending, and watching the doors.",
      "plain", "cassian");
    cur = addJournal(cur, "The weather, ended",
      "He did not beg, and he did not run, and at the end he was — I will write it because no one else will — courteous. 'You found the one door,' he said, 'that has no handle on my side of it.' His contingency fires even now: the book publishes, the names scatter, my heat rises (+16). A man like that plans his own funeral as a move. But the move is the last one. The hand does not change anymore. It doesn't move at all.");
    return done(cur, "Dead — by your hand, in a room with no intermediary, the only way it was ever going to happen: you found the pattern, or he trusted you into his guard, and either way you did the clerks' arithmetic first and the knife's second. His contingency fires — the book publishes a page, your heat rises (+16), the Ledger reels (−10) — because he planned his funeral as a move. It is his last one. The pen is out of the Registry. The weather over Vesskar is just weather now.");
  }
  let cur = applyEffects(s, { health: -16 }).state;
  cur = withR17(cur, {
    cassianTrust: 0,
    govDay: { ...cur.r17.govDay, cassian_gone_until: cur.day + 5 },
  });
  cur = { ...cur, flags: cur.flags.includes("cassian_wary") ? cur.flags : [...cur.flags, "cassian_wary"] };
  return done(cur, "He was never in the room. What you struck — a coat, a chair, a warmth already cooling — was a lesson he keeps prepared for exactly this student. You come out of it bleeding (−16 Health) and educated: he is gone to ground for five days, his trust in you is ash, and every claim in your Codex just became more valuable, because now you KNOW the finding of him will have to be paper. It always was going to be paper.");
}

export function arrestCassianLife(s: GameState): R17Result {
  if (s.r16.cassianDone !== "") return done(s, "His file is closed, in the manner you chose.");
  if (s.dead.includes("cassian" as NpcId)) return done(s, "The dead serve no sentences. His is being served elsewhere, by other arithmetic.");
  const proof = proofScore(s);
  const missing: string[] = [];
  if (proof < 8) missing.push(`proof 8 against him (you hold ${proof} — verify clues at the Temple vault, catch his claims on paper)`);
  if (!s.r16.verifiedClues.includes("true_name")) missing.push("his true name, verified");
  if (!s.r17.patternSeen) missing.push("the pattern of his kills, seen whole (three traced deaths)");
  if (heldEvidence(s, "shadow").length < 1) missing.push("one piece of shadow evidence in your locker, to lay on the Commissioner's desk");
  if (missing.length > 0)
    return done(s, `The life arrest is not ready. Still missing: ${missing.join("; ")}. Understand what you're attempting: the Watch TRUSTS this man. Commissioner Vale takes his tea. He will be arrested by his own police, on paper so complete that trust itself has to step aside — anything less and the arrest becomes a rumor, and rumors are his native air.`);
  let cur: GameState = {
    ...s,
    r14: {
      ...s.r14,
      npcJailed: { ...s.r14.npcJailed, cassian: s.day + 3650 },
      npcHeat: { ...s.r14.npcHeat, cassian: 100 },
    },
  };
  cur = { ...cur, r16: { ...cur.r16, cassianDone: "life arrest" } };
  cur = applyEffects(cur, {
    reputation: 5,
    factions: { watch: 6, ledger: -12 },
    flags: ["cassian_life_arrest", "shadow_unmasked"],
    worldNote: "Cassian Wren has been arrested by the Watch he advised for thirty years — on the Warden's paper, which was heavier than his trust. He will not leave the Salt Cells alive. He knows it. He has begun, courteously, to plan for it anyway.",
  }).state;
  cur = withR17(cur, { approval: clamp(cur.r17.approval + 4, 0, 100) });
  cur = pushNews(cur, "THE WEATHER, SENTENCED",
    "It was not a raid. Raids are for men. It was a reading: Commissioner Vale himself, in the quiet man's own rooms, reading a warrant built of verified paper — the true name, the pattern of the deaths, the Registry's hand — while Cassian Wren listened with his hands folded and his courtesy entire. 'You built this well,' he told the Warden, on his way past, in the voice of a man complimenting a student's thesis. LIFE, the bench said. The Salt Cells. He will die there, at the harbor's leisure, and everyone who trusted him — which is everyone — is recalculating tonight.",
    "for", "cassian");
  cur = addJournal(cur, "Life, for the weather",
    "Vale read the warrant himself. Thirty years of trust, and the paper outweighed it — because I MADE the paper outweigh it, page by verified page, while he was feeding me truths and pricing my secrets. He complimented the work on his way past. Of course he did. It is the last move he has: to make even his ending feel like his idea. It wasn't. It's mine. It's the harbor's. Let him plan in the Salt Cells; planning is all the weather he has left.");
  return done(cur, "LIFE. Not a duel, not a rumor — a reading, by the Commissioner himself, of paper too complete for trust to step around: proof 8, his true name verified, the pattern of his kills seen whole, the evidence on the desk. The Watch arrests its own advisor. The bench gives him the Salt Cells for the remainder of his unnatural life. The government takes the credit (approval +4) — theater is what it's for — and the harbor gains the strangest peace it has ever known: the weather, in a cell, planning courtesies. You beat the master manipulator in the only register he could not manipulate: the record.");
}

// ================= Strengths & weaknesses: nobody is flat =================

export const DOSSIERS: { id: string; name: string; kind: string; strengths: string; weaknesses: string }[] = [
  { id: "vex", name: "Vex Halloran, the Creditor", kind: "Villain", strengths: "The book itself: every debt in the harbor is a lever with a name on it, and his lieutenants are a wall of competence. Patient beyond insult; has never once hurried.", weaknesses: "Paper. Everything he is, is written somewhere — his case can be built from his own columns. And his house: a cruel chair fills its own rooms with grudges, and grudges are doors." },
  { id: "corin", name: "Corin Ash", kind: "Villain's lieutenant", strengths: "The chair's bookkeeper and quiet knife: precise, unhurried, invisible in a ledger line.", weaknesses: "He is made of records. Exposure is not a risk to Corin; it is an extinction — and he knows the arithmetic of flipping better than anyone, because he's run it on himself." },
  { id: "lace", name: "The Widow Lace", kind: "Villain's lieutenant", strengths: "A spymistress of widows and whispers; knows every grief in the harbor and keeps them all watered.", weaknesses: "She has run the numbers on the chair's future more honestly than the chair has. Her loyalty is arithmetic wearing mourning — and arithmetic can be outbid by survival." },
  { id: "rook", name: "Sable Rook", kind: "Anti-hero, of a kind", strengths: "The Ledger's rising hand and its conscience in one body: brilliant, driven, and genuinely believes the book could be made clean.", weaknesses: "The belief itself. Rook wants to be GOOD at the head of a dirty house — a crack that mercy, honesty, or a cleaner offer can widen into a door." },
  { id: "cassian", name: "Cassian Wren", kind: "The master manipulator", strengths: "His mind, entire — and his inheritance of knowledge: he holds his father's whole file, the shadow government's deepest secrets entire, which makes him the one asset the government cannot replace and the one witness it cannot afford. Add the standstill: his blood is the Founder's, and moving openly against a Founder's great-grandson would turn the harbor's questions toward the government itself, so he walks free in a protection no law wrote. Add a lifetime of patience, a trust no institution questions, truths dealt like coin, and a kill craft that obeys the law so well the law applauds it. No one — no one — can tell when he is manipulating. That is not a reputation. It is the mechanism.", weaknesses: "Paper. His claims are checkable, his house's taught hand is identifiable, and his kills — however clean — leave the faintest trace of their kind; three traces agree into a pattern, and a pattern is a fact. The standstill cuts both ways: he cannot move openly either, and every open play is evidence. His karma stays clean only while his manipulation stays unattributed — prove the chain from his courtesy to another man's deed and the number falls like anyone's. He needs intermediaries, and intermediaries can be turned. And he is preparing, patiently, for a throne — preparations leave paper, paper leaves witnesses, and a man who despises being given away above all things can be made, by the right exposure at the wrong moment, to spend his famous patience all at once." },
  { id: "isold", name: "Cmdr. Isolde Brandt", kind: "Hero, self-styled", strengths: "The Watch's conscience with a sword arm: incorruptible, tireless, and believed — by her watchmen, by the harbor, by herself.", weaknesses: "The belief. Isolde cannot bend, so she can be broken against anything harder than her code — and she cannot see a compromise coming, because she has trained herself not to look at them." },
  { id: "anselm", name: "Father Anselm", kind: "Hero, reluctant", strengths: "The Temple's ear: every confession in the harbor flows past him, and his mercy is the real kind — it costs him.", weaknesses: "The seal of confession is his cage: he knows things that could end wars and may not speak them, and a patient enemy can hide an army inside his silence." },
  { id: "lamplighter", name: "The Lamplighter", kind: "Anti-hero", strengths: "A vigilante of the Veil Steps who hunts the harbor's evil by lamplight: fast, frightening, and — to the lanes he protects — a saint with a knife.", weaknesses: "His certainty. The Lamplighter has never once doubted a target, which means a framed name, fed to him carefully, is a weapon anyone can aim — and his excesses are writing his own wanted poster, one righteous night at a time." },
];

// ================= The Lamplighter =================

export function vigilAct(s: GameState, action: "meet" | "ally" | "arrest" | "kill", rand: () => number = Math.random): R17Result {
  if (s.r17.vigilFate === "dead") return done(s, "The Lamplighter is dead. The Steps are darker and quieter, and the lanes argue about which of those they miss.");
  if (s.r17.vigilFate === "jailed") return done(s, "The Lamplighter is in the Salt Cells, serving a sentence the harbor protests nightly. Vigilantes make poor prisoners and excellent legends.");
  if (s.r17.vigilFate === "gone") return done(s, "The Lamplighter has left Vesskar — driven out by arithmetic: too many eyes, too much paper, a poster with his own silhouette on it.");
  if (action === "meet") {
    if (govGate(s, "vigil_meet")) return done(s, "You have stood in his lamplight once today. He rations himself like everything dangerous.");
    let cur = govStamp(s, "vigil_meet");
    cur = withR17(cur, { vigilRegard: clamp(cur.r17.vigilRegard + 10, -100, 100) });
    return done(cur, `He lets you find him — nobody finds the Lamplighter; they are permitted. A lean figure in lamp-smoke, courteous as a priest and twice as certain: he names three evils he intends to visit this month, and two of them deserve it, and the third is a question he has never learned to ask. His regard for you: ${cur.r17.vigilRegard}. Heroes with cracks, Warden. Mind you don't become the third name by standing still.`);
  }
  if (action === "ally") {
    if (s.r17.vigilRegard < 40) return done(s, `An alliance with the Lamplighter takes regard 40+ (now ${s.r17.vigilRegard}) — he allies with the proven, not the plausible.`);
    if (s.karma < 20) return done(s, "He looks at your road the way he looks at all his targets: once, completely. 'Your light,' he says, 'is the wrong color for my work.' Karma 20+ walks beside the Lamplighter. Below that, you are a name he is still deciding about.");
    let cur = withR17(s, { vigilFate: "allied" });
    cur = applyEffects(cur, { reputation: 3 }).state;
    return done(cur, "Allied — on his terms, which are a creed: the evil hunted, the framed refused, the excess answered for. While the Lamplighter walks with you, the ladders against you climb slower and the lanes sleep easier (reputation +3). He is a weapon aimed at the harbor's dark. Weapons, as this harbor keeps teaching, do not choose their targets alone for long.");
  }
  if (action === "arrest") {
    if (contest(wardenProwess(s) + 5, 74, rand)) {
      let cur = withR17(s, { vigilFate: "jailed" });
      cur = applyEffects(cur, { heat: -5, reputation: -2 }).state;
      cur = pushNews(cur, "THE LAMPLIGHTER, TAKEN",
        "The Watch has its vigilante — delivered, the Commissioner says, 'by a citizen's diligence', in a lane with the lamps lit, which the lanes are calling either justice or poetry. He did not resist the doctrine. He bowed to it, which the Steps are finding hardest of all to forgive.",
        "plain", "warden");
      return done(cur, "Taken — by the doctrine, in lamplight, without a blow he couldn't have answered. The harbor argues about you for a week (reputation −2): you arrested their saint. The law, which does not care about sainthood, thins your book a little for the service (heat −5). Both of those are the same fact wearing its two faces.");
    }
    let cur = applyEffects(s, { health: -14 }).state;
    cur = withR17(cur, { vigilRegard: clamp(cur.r17.vigilRegard - 25, -100, 100) });
    return done(cur, "He is faster than your warrant — a lamp doused, a roofline, a laugh that might have been the wind (−14 Health in the going). The Lamplighter's regard for you falls to " + cur.r17.vigilRegard + ". You are now, in his creed's arithmetic, a question he is deciding about. Decide faster.");
  }
  // kill
  if (contest(wardenProwess(s), 80, rand)) {
    let cur = withR17(s, { vigilFate: "dead" });
    cur = applyEffects(cur, { karma: -8, heat: 10, reputation: -4 }).state;
    cur = pushNews(cur, "THE LAMPLIGHT, OUT",
      "The Lamplighter is dead, and the Veil Steps are holding the kind of silence that accuses. No one has claimed the work. Everyone has priced it. The lanes he protected are lighting their own lamps now, badly, the way the bereaved do everything.",
      "against", "warden");
    return done(cur, "The lamplight is out. Whatever he was — saint, menace, mirror — the harbor's anti-hero dies like its villains do: by a better-prepared hand, in the dark he chose (karma −8, heat +10). The Steps will light a lamp for him for years. It will not be the only thing they light.");
  }
  let cur = applyEffects(s, { health: -20 }).state;
  cur = withR17(cur, { vigilRegard: clamp(cur.r17.vigilRegard - 30, -100, 100) });
  return done(cur, "You came for the Lamplighter and the Lamplighter was the lesson (−20 Health): he fights like the verdict he believes he is. He leaves you alive — deliberately, the way a creed leaves a message. His regard for you is now " + cur.r17.vigilRegard + ", and in his arithmetic that number is a sentence being written.");
}

// ================= The dawn: round seventeen settles =================

export function processDawn17(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  let cur = s;

  // The claims ledger audits itself first: facts learned in the
  // night contradict paper written in safer days.
  {
    const res = checkClaims(cur);
    cur = res.state;
    notes.push(...res.notes);
  }

  // The Registry's score drifts toward the shadow's judgment of
  // you: your deeds, bent by what you've let the quiet man hold.
  if (cur.r17.registryFound && !cur.r17.registryBurned) {
    const target = clamp(
      cur.karma - cur.cassianDeals * 4 + (cur.path === "evil" ? -10 : cur.path === "good" ? 5 : 0),
      -100,
      100,
    );
    const now = cur.r17.registryScore;
    const next = now + clamp(target - now, -3, 3);
    if (next !== now) cur = withR17(cur, { registryScore: next });
  }

  // The poster is reprinted when the book changes enough.
  {
    const fresh = posterTermsFor(cur);
    const drift = Math.abs(fresh.reward - cur.r17.poster.reward) >= 20;
    if (fresh.terms !== cur.r17.poster.terms || drift) {
      const worse = TERMS_ORDER.indexOf(fresh.terms) > TERMS_ORDER.indexOf(cur.r17.poster.terms);
      cur = withR17(cur, { poster: { terms: fresh.terms, reward: fresh.reward, postedDay: cur.day, softened: 0 } });
      if (worse && fresh.terms !== "alive")
        notes.push(`The posters are reprinted at dawn: ${fresh.terms.toUpperCase()}, ${fresh.reward} gold. The hunters read the new printing before the paste is dry. What the poster says is what the harbor's professionals will DO — to the letter.`);
    }
  }

  // Government weather: decrees, approval drift, martial law.
  {
    let approval = cur.r17.approval + (cur.r17.approval < 50 ? 1 : cur.r17.approval > 50 ? -1 : 0);
    if (rand() < 0.12) {
      const DECREES = [
        { text: "The Council doubles the lantern oil on the Veil Steps and takes a bow for it in the Crier.", d: 3 },
        { text: "A grain fleet is 'expected shortly', the Council announces, for the third time this season.", d: -3 },
        { text: "The Ministry publishes the Quiet Ward's recovery rates. They are excellent. They are also, the Crier notes in a small hand, unaudited.", d: 1 },
        { text: "Commissioner Vale dismisses two watchmen for striking a prisoner and frames the order on his wall, next to the others.", d: 2 },
        { text: "The Census announces a 'fair recount for fair shares'. Nobody can find anyone who asked for one.", d: -2 },
      ];
      const decree = DECREES[Math.floor(rand() * DECREES.length)]!;
      approval = clamp(approval + decree.d, 0, 100);
      cur = withR17(cur, { decrees: [...cur.r17.decrees, { day: cur.day, text: decree.text }].slice(-8) });
      notes.push(`FROM THE COUNCIL: ${decree.text} (Government approval ${Math.round(approval)}.)`);
    }
    approval = clamp(approval, 0, 100);
    cur = withR17(cur, { approval });
    if (approval <= 20 && cur.r17.martialLawUntil <= cur.day) {
      cur = withR17(cur, { martialLawUntil: cur.day + 2 });
      cur = pushNews(cur, "MARTIAL LAW ON THE STEPS",
        "The Council, citing 'the present emergency of confidence', has put the harbor under martial law: curfew at the second bell, warrants at a commander's word, the Watch doubled and its doctrine — the Commissioner insists, in print — UNCHANGED. Arrest first. Even now. Especially now, the print says, and the harbor reads the insistence twice.",
        "plain", "warden");
      notes.push("MARTIAL LAW: two days of curfews, doubled patrols, and a frightened government showing its teeth while insisting they're a smile. The Watch still arrests first — Vale's doctrine holds even here — but the harbor's fear is a currency now, and everyone is spending it.");
    }
  }

  // ---- A. Capture: the taking, and the clocks ----
  {
    const holder = currentVillain(cur);
    const holderId = holder.holder;
    if (
      !cur.r17.capture &&
      cur.sentence === 0 &&
      !cur.arrestPending &&
      cur.day >= 5 &&
      holderId &&
      holderId !== "warden" &&
      !cur.dead.includes(holderId as NpcId)
    ) {
      const regard = cur.relationships[holderId as NpcId] ?? 0;
      const moved = cur.r16.chairCase.witnesses + cur.r16.chairCase.ledgers * 2 + cur.r16.debtsCalled;
      if ((regard <= -40 || moved >= 3) && rand() < 0.09) {
        const alliesFree = cur.allies.filter((a) => !cur.dead.includes(a));
        if (alliesFree.length > 0 && rand() < 0.5) {
          const victim = alliesFree[0]!;
          cur = startCapture(cur, victim, npcName(victim), holderId, holder.name, "bait", 0, "the Warden");
          notes.push(`TAKEN: ${npcName(victim)} did not come home. A message arrived instead, in the chair's own courtesy: they are held — not for ransom, for BAIT. The trap is you, arriving angry. The clock runs to day ${cur.r17.capture?.deadlineDay}. The doors are in the Captivity panel: rescue, negotiation for time, or the hardest arithmetic in the harbor.`);
          cur = pushNews(cur, "A NAME, TAKEN",
            `${npcName(victim)} — of the Warden's own company — did not come home last night. The harbor knows the shape of this: a room, a clock, and a message meant for exactly one reader. The chair is fishing, and the bait is breathing.`,
            "against", victim);
        } else if (!contest(wardenProwess(cur) + 6, npcProwess(cur, holderId as NpcId) + 30, rand)) {
          const rich = cur.gold >= 80 || cur.wealth >= 55;
          const kind = rich ? "ransom" : "bait";
          const ransom = Math.min(220, 60 + cur.wealth + Math.floor(cur.gold / 2));
          const baitFor = (cur.factions.docks ?? 0) >= 50 ? "the Dock Crews" : "the Lantern Fleet";
          cur = startCapture(cur, "warden", cur.wardenName || "The Warden", holderId, holder.name, kind, kind === "ransom" ? ransom : 0, kind === "bait" ? baitFor : "");
          notes.push(
            kind === "ransom"
              ? `TAKEN: they came in the one hour your guard was arithmetic instead of people, and they were professionals about it. You wake in a held room. The price on the door is ${ransom} gold and the patience on it is five days. Your captivity is playable from here — endure, negotiate, escape, or send word to people who love you.`
              : `TAKEN: they came in the one hour your guard was arithmetic instead of people. You wake in a held room with a view of a lane — you are BAIT, Warden, set to draw ${baitFor} into the open. The ambush hour is day ${cur.r17.capture?.deadlineDay}. What happens then depends on what you've built: a crew that comes, a name that frightens, or a seam in the room.`,
          );
        } else {
          notes.push(`They came for you in the night — the chair's people, professional and quiet — and went home empty and educated. ${holder.name} will price the next attempt higher. So will you.`);
        }
      }
    }
    // The clocks.
    const cap = cur.r17.capture;
    if (cap && cur.day > cap.deadlineDay) {
      if (cap.who === "warden") {
        if (cap.kind === "bait") {
          const roll = rand();
          if (roll < 0.4) {
            cur = applyEffects(cur, { health: -200 }).state;
            cur = { ...cur, health: 0, flags: cur.flags.includes("mortal_wound") ? cur.flags : [...cur.flags, "mortal_wound"] };
            cur = endCapture(cur);
            notes.push("The ambush hour came, and nobody came with it — and bait that draws nothing is just a cost. What happened in that room is the harbor's darkest paragraph this season. It is also, in the only sense left, an ending.");
          } else if (roll < 0.75 && !cap.escalated) {
            cur = withR17(cur, { capture: { ...cap, deadlineDay: cur.day + 3, escalated: true } });
            notes.push("The ambush hour passed with no rescue and no rival crew — and the captors, professionals, chose the longer game: you are kept as bait, the trap re-set, the clock re-wound three days. Being worth more alive is a kind of armor. It is not a kind one.");
          } else {
            cur = endCapture(cur, { capturesSurvived: cur.r17.capturesSurvived + 1 });
            cur = applyEffects(cur, { health: -12 }).state;
            notes.push("In the confusion of a failed ambush — shouting, a door, somebody else's war arriving at the wrong address — you got OUT (−12 Health in the going). The harbor will hear three versions by noon. Yours is the only one that limps, which is how you'll know it's true.");
          }
        } else {
          // ransom, patience spent
          if (!cap.escalated) {
            cur = withR17(cur, { capture: { ...cap, deadlineDay: cur.day + 3, escalated: true, ransom: Math.round(cap.ransom * 1.25) } });
            notes.push(`The ransom's patience ran out — and the price went UP, to ${Math.round(cap.ransom * 1.25)} gold, with three more days on the clock. Captors are creditors with worse furniture. The chair is teaching you its own trade from inside the lesson.`);
          } else {
            const taken = Math.min(cur.gold, Math.round(cap.ransom / 2));
            cur = { ...cur, gold: cur.gold - taken };
            cur = endCapture(cur, { capturesSurvived: cur.r17.capturesSurvived + 1 });
            cur = applyEffects(cur, { health: -15 }).state;
            notes.push(`They took what could be reached — ${taken} gold, through channels you'd rather not map — and put you out at the lane's end before dawn, beaten and breathing (−15 Health). A ransom unpaid in full settles in other coin. The account, the captors wish you to know, is not closed. It is merely… quiet.`);
          }
        }
      } else {
        // An ally or partner, held.
        if (cap.kind === "bait") {
          if (rand() < 0.5 && !cap.escalated) {
            cur = withR17(cur, { capture: { ...cap, deadlineDay: cur.day + 3, escalated: true } });
            notes.push(`The ambush hour passed — you did not come, and ${cap.captorName}, professional to the bone, kept the bait breathing and re-set the trap (+3 days). Mercy had nothing to do with it. Arithmetic did. The clock is running again, and it is not kinder for having been survived once.`);
          } else if (cap.who !== "partner" && cap.who !== "warden") {
            const victim = cap.who;
            cur = endCapture(cur);
            cur = applyEffects(cur, {
              kill: victim as NpcId,
              killBy: cap.captor,
              killCause: "killed in a held room when the ambush hour came and the trap stood empty — bait, spent",
            }).state;
            notes.push(`${cap.whoName} is dead — killed in the held room when the hour came and nobody walked into the trap. This is the page of the book the ransom arithmetic exists to prevent. It will be in the news, in the journal, and in every room you enter for the rest of this life.`);
          } else {
            cur = endCapture(cur);
            cur = { ...cur, partnerId: "", partnerName: "", married: false };
            cur = pushNews(cur, "THE BAIT, SPENT", `${cap.whoName} is dead — held as bait by ${cap.captorName}, and killed when the ambush hour came and went. The harbor does not have a word for this that isn't a curse. It is using several.`, "against", "warden");
            notes.push(`${cap.whoName} is dead — the bait spent, the trap empty, the account closed in the worst handwriting there is. What you build on this page is the rest of the story.`);
          }
        } else {
          // ransom unanswered
          if (!cap.escalated) {
            cur = withR17(cur, { capture: { ...cap, deadlineDay: cur.day + 3, escalated: true, ransom: Math.round(cap.ransom * 1.25) } });
            notes.push(`The ransom went unanswered past its patience, and the price rose to ${Math.round(cap.ransom * 1.25)} gold with three days more on the clock. ${cap.whoName} is alive in that room. The room is learning their name. So is the price.`);
          } else if (cap.who !== "partner" && cap.who !== "warden" && rand() < 0.3) {
            const victim = cap.who;
            cur = endCapture(cur);
            cur = applyEffects(cur, {
              kill: victim as NpcId,
              killBy: cap.captor,
              killCause: "killed when a ransom the Warden would not pay came finally due",
            }).state;
            notes.push(`${cap.whoName} is dead — a ransom refused past its second patience, collected in the other currency. The harbor will say you chose this. The harbor is not entirely wrong, which is the part that will keep.`);
          } else {
            cur = endCapture(cur);
            if (cap.who !== "partner" && cap.who !== "warden") {
              cur = applyEffects(cur, { npcs: { [cap.who as NpcId]: -12 } }).state;
            }
            notes.push(`${cap.whoName} came home in the night — released, beaten, and carrying the room behind their eyes. The captors wrote the debt off as advertising: this is what the Warden's love is worth, priced in public. The harbor heard. So did they.`);
          }
        }
      }
    }
    // Word sent out: a loyal crew pays the Warden's ransom at dawn.
    const cap2 = cur.r17.capture;
    if (cap2 && cap2.who === "warden" && cap2.kind === "ransom" && cap2.negotiated) {
      const loyal = cur.allies.some((a) => !cur.dead.includes(a) && (cur.loyalty[a] ?? 0) >= 50) || cur.clan.some((a) => !cur.dead.includes(a) && (cur.relationships[a] ?? 0) >= 60);
      if (loyal && cur.gold >= Math.round(cap2.ransom / 2)) {
        const paid = Math.min(cur.gold, cap2.ransom);
        cur = { ...cur, gold: cur.gold - paid };
        cur = endCapture(cur, { ransomsPaid: cur.r17.ransomsPaid + 1, capturesSurvived: cur.r17.capturesSurvived + 1 });
        notes.push(`YOUR PEOPLE CAME: the word got out, the strongbox opened, and ${paid} gold walked into the held room's economy by lanes you'll never be shown. You walk out at dawn into a harbor that watched your crew pay your price without being asked twice. Loyalty is the only currency that spends like that. Remember who holds yours.`);
      }
    }
  }

  // ---- C. The ladders climb ----
  {
    const candidates = Object.keys(cur.relationships)
      .map((id) => id as NpcId)
      .filter((id) => {
        if (cur.dead.includes(id)) return false;
        if ((cur.relationships[id] ?? 0) > -55) return false;
        if ((cur.r14.npcJailed[id] ?? 0) > cur.day) return false;
        if ((cur.r17.ladderDay[id] ?? -99) + 6 > cur.day) return false;
        return true;
      })
      .sort((a, b) => (cur.relationships[a] ?? 0) - (cur.relationships[b] ?? 0));
    const actor = candidates[0];
    if (actor && cur.r17.vigilFate !== "allied") {
      const kind = ladderFor(cur, actor);
      cur = withR17(cur, { ladderDay: { ...cur.r17.ladderDay, [actor]: cur.day } });
      const name = npcName(actor);
      if (kind === "kill") {
        const protector = cur.allies.some((a) => !cur.dead.includes(a)) ? 8 : 0;
        if (contest(npcProwess(cur, actor), wardenProwess(cur) + protector, rand)) {
          cur = applyEffects(cur, { health: -24 }).state;
          notes.push(`${name} came to kill you — not the law, not a message: THEM, by hand, by the method they'd rehearsed. It nearly worked (−24 Health). Characters don't call the Watch on people they hate, Warden. They come themselves, and they come prepared. Grow, armor, or mend the regard — those are the doors.`);
          if (cur.health <= 0) {
            cur = { ...cur, health: 0, flags: cur.flags.includes("mortal_wound") ? cur.flags : [...cur.flags, "mortal_wound"] };
            notes.push("It was enough. You are down, mortally, with the harbor's noise going thin — and whatever comes next is the death page or the heir's choice, the way it is for everyone you've ever put there.");
          }
        } else {
          cur = {
            ...cur,
            r14: { ...cur.r14, npcHeat: { ...cur.r14.npcHeat, [actor]: clamp((cur.r14.npcHeat[actor] ?? 0) + 25, 0, 100) } },
          };
          notes.push(`${name} came to kill you in the night and went away bleeding and NAMED — a witness, a dropped token, a lane that saw the shape of it. Their page in the Watch's book thickens by 25: the law they scorned is now holding their leash. The ladder cuts both ways. Remember that it does.`);
        }
      } else if (kind === "hit") {
        const price = 30 + (NPC_SKILL[actor] ?? 40);
        cur = { ...cur, hits: [...cur.hits, { id: `ladder_${actor}_${cur.day}`, target: "warden", by: actor, price, placedDay: cur.day }] };
        notes.push(`Word moves through the harbor's professional rooms: ${name} has put a PRICE on you — ${price} gold, in a pocket that kills for a living. The contract is real and it is walking. The hunters and knives of this city keep their appointments in two days or so. Be somewhere defended, or be somewhere else.`);
      } else if (kind === "revenge") {
        cur = {
          ...cur,
          revengeDue: [
            ...cur.revengeDue,
            { id: `ladder_${actor}_${cur.day}`, avenger: name, kind: "wronged" as const, npcId: actor, dueDay: cur.day + 4 + Math.floor(rand() * 4), reason: `${name} has saved a revenge for its own season — the ladder's patient rung.` },
          ],
        };
        notes.push(`${name} has gone quiet in the specific way that means a revenge is being SAVED — not forgotten, scheduled. The harbor's wronged keep calendars. So, now, does your book: something is owed, and it will arrive on its own day, in its own shape.`);
      } else {
        cur = applyEffects(cur, { heat: 7 }).state;
        notes.push(`${name} talked to the Watch — your name, your habits, your doors, in a clerk's fair hand (heat +7). Plain folk use the law the way characters use knives: as the heaviest thing they can lift. The doctrine means the Watch will still arrest first. It also means they now know where to arrest.`);
      }
    }
    // Incoming hits arrive.
    const due = cur.hits.filter((h) => h.target === "warden" && cur.day - h.placedDay >= 2);
    for (const hit of due.slice(0, 1)) {
      cur = { ...cur, hits: cur.hits.filter((h) => h.id !== hit.id) };
      const protector = cur.children.some((c) => c.turned === "protector" && c.ageYears >= 16 && c.alive) || cur.allies.some((a) => !cur.dead.includes(a));
      if (contest(wardenProwess(cur) + (protector ? 10 : 0), 62, rand)) {
        notes.push(`The knife came for the contract on your life — and found you ${protector ? "guarded, by people who sleep in shifts" : "ready, which professionals never price correctly"}. It went home unfulfilled, and the harbor's professional rooms are revising your price upward. Being expensive to kill is a kind of armor. It is not a kind one to wear.`);
      } else {
        cur = applyEffects(cur, { health: -20 }).state;
        notes.push(`The contract on your life kept its appointment (−20 Health) — a professional's work, in a professional's hour, and you survived it the unglamorous way. Whoever placed it is watching the result and doing arithmetic. So should you: hits are placed by people, and people can be answered.`);
        if (cur.health <= 0) {
          cur = { ...cur, health: 0, flags: cur.flags.includes("mortal_wound") ? cur.flags : [...cur.flags, "mortal_wound"] };
        }
      }
    }
  }

  // ---- E. Cassian: spends, then kills ----
  if (!cassianGone(cur)) {
    // Spends: only what he was told. Exactly that. Ever.
    const spendable = cur.r17.secretsTold.filter((id) => !cur.r17.cassianSpends.includes(id));
    const spendChance = cur.r17.registryBurned ? 0.04 : 0.1;
    if (spendable.length > 0 && cur.r17.cassianTrust >= 25 && rand() < spendChance) {
      const secret = spendable[0]!;
      cur = withR17(cur, { cassianSpends: [...cur.r17.cassianSpends, secret] });
      switch (secret) {
        case "secret_past": {
          cur = applyEffects(cur, { heat: 5 }).state;
          notes.push("Somebody has been asking the Watch questions about who you were before the seal — old questions, precisely aimed, the kind that take a map to ask. You never drew anyone that map. You drew it for exactly one person, over tea.");
          break;
        }
        case "secret_kill": {
          cur = applyEffects(cur, { heat: 12 }).state;
          cur = pushNews(cur, "AN OLD DEATH, REOPENED", "The Watch has reopened an old death this week — new questions, a fresh page, witnesses re-interviewed with a precision that suggests the questions were written by someone who already knew the answers. The harbor is watching whose name the page fills with.", "against", "warden");
          notes.push("An old death is being asked about again — with questions only one living person could have written (heat +12). He never lies about the exchange rate, Warden. He told you the truths were priced. This is the price, arriving in its own envelope.");
          break;
        }
        case "secret_child": {
          if (cur.partnerId && cur.relationships[cur.partnerId as NpcId] !== undefined) {
            cur = applyEffects(cur, { npcs: { [cur.partnerId as NpcId]: -8 } }).state;
          }
          cur = { ...cur, r15: { ...cur.r15, mood: clamp(cur.r15.mood - 10, -100, 100) } };
          notes.push("Your child's name was spoken this week in a room it should never have reached — kindly, in passing, by someone who 'heard it from a friend'. Your house feels colder by exactly the weight of one secret, told over tea, in exchange for the truth you wanted most.");
          break;
        }
        case "secret_gold": {
          const taken = Math.max(5, Math.floor(cur.gold * 0.12));
          cur = { ...cur, gold: cur.gold - taken };
          notes.push(`A quiet robbery in the night: ${taken} gold, taken by people who knew exactly where to look and exactly when not to be seen. No door forced that you can find. No witness. Just a map, followed — a map you drew once, aloud, for a courteous man who writes everything down.`);
          break;
        }
        case "secret_plan": {
          cur = { ...cur, r16: { ...cur.r16, chairGuardUp: clamp(cur.r16.chairGuardUp + 1, 0, 3) } };
          notes.push("The chair's guard has quietly doubled on exactly the flank your plan intended to use. Coincidence is a story the harbor tells itself. You told exactly one person that plan, and he received it the way a bank receives a deposit.");
          break;
        }
        case "secret_ally": {
          const ally = cur.allies[0];
          if (ally) {
            cur = { ...cur, loyalty: { ...cur.loyalty, [ally]: clamp((cur.loyalty[ally] ?? 50) - 12, 0, 100) } };
          }
          notes.push("A story reached your closest ally this week — a true one, carefully framed, about the order in which you would save people. It landed the way it was built to land. Somebody knew exactly which ally to aim it at. You told them which. Over tea.");
          break;
        }
        case "secret_fear": {
          cur = applyEffects(cur, { fatigue: 20 }).state;
          cur = { ...cur, r15: { ...cur.r15, mood: clamp(cur.r15.mood - 12, -100, 100) } };
          notes.push("Your worst night has been visiting more often — shaped, specific, and somehow anticipated by small arrangements in your days: a sound, a name, a door left as you least like it. The harbor calls it a run of luck. You are learning to call it correspondence.");
          break;
        }
        default:
          break;
      }
    }

    // Kills: candidates in his judgment's order. The safehouse
    // excludes its tenant — protection is a physical thing.
    const candidates: string[] = [];
    for (const o of OFFICIALS) {
      const st = officialState(cur, o.id);
      if ((st.turned || st.blackmailed) && st.fate !== "dead") candidates.push(o.id);
    }
    if (cur.r17.leaksGiven >= 2 && cur.r17.govDay["dessa_dead"] !== 1) candidates.push("dessa");
    if ((cur.r17.registryAltered || cur.r17.registryBurned) && officialState(cur, "thorne").fate !== "dead") candidates.push("thorne");
    if (cur.r16.chairCase.witnesses >= 1) {
      const carrier = (["joren", "nessa", "ivo"] as NpcId[]).find((id) => !cur.dead.includes(id));
      if (carrier) candidates.push(carrier);
    }
    if (cur.r17.cassianKills.length >= 1) {
      const orbit = (["yara", "joren", "nessa", "ines", "ana"] as NpcId[]).find(
        (id) => !cur.dead.includes(id) && !candidates.includes(id),
      );
      if (orbit) candidates.push(orbit);
    }
    // The personal attempt stands apart: it needs your trust,
    // your weakness, and his judgment that it is worth it.
    if (cassianKillCheck(cur, "warden", "personal") && rand() < 0.3) {
      cur = cassianKill(cur, "warden", "personal", rand);
      notes.push("In the night, the quiet man came for you HIMSELF — no cut-out, no cup, no weather: his own hand, in your own rooms, using the map of your life that you drew him over tea. What happened in that room is written in the news and in your body. His kills leave traces even when they fail. Especially when they fail.");
      cur = surfacePattern(cur);
    } else {
      for (const victim of candidates) {
        const method = cassianMethodFor(cur, victim);
        if (!cassianKillCheck(cur, victim, method)) continue;
        if (rand() < 0.16) {
          cur = cassianKill(cur, victim, method, rand);
          const def = methodById(method);
          notes.push(`A death in the harbor, in the official shape of nothing: the world will call it ${method === "accident" ? "an accident" : method === "hospital" ? "a fever's turn" : method === "watch_mistake" ? "a Watch error" : "a quiet passing"}. Your book, if you are keeping it, writes the trace: ${def?.traceLine ?? ""} (${cur.r17.cassianKills.length} traced in all.)`);
          cur = surfacePattern(cur);
          if (cur.r17.patternSeen && !notes.some((n) => n.includes("PATTERN"))) {
            notes.push("THE PATTERN IS A FACT NOW: three of his kills, three different methods, one timing that serves one man. It is written in your book under facts — and facts are the only weapon he has ever feared. The paths that stop him are in the Keystone panel, and two of them just got shorter.");
          }
          break;
        }
      }
    }
  }

  // Escapees surface from a found, unshut Ward.
  if (cur.r17.labFound && !cur.r17.labShutDown && cur.r17.escapees.length < 3 && rand() < 0.05 + cur.r17.labSupplied * 0.02) {
    const names = ["the Bellowing Man", "Sister Static", "the Long Apprentice", "the Quiet One"];
    const n = cur.r17.escapees.length;
    cur = withR17(cur, {
      escapees: [...cur.r17.escapees, { id: `esc_${cur.day}_${n}`, name: names[n] ?? "the Quiet One", day: cur.day, dealt: "", wins: 0 }],
    });
    notes.push(`Something got out of the Quiet Ward in the night — or was let out, which the harbor is learning to consider. ${names[n] ?? "A patient"} is loose in the lanes: a weapon made out of a person, frightened and hard to kill. It is in the Laboratory panel. It is also, if taken alive, the loudest evidence in Vesskar.`);
  }

  // The Lamplighter walks.
  if (cur.r17.vigilFate === "" && cur.day >= 15) {
    const loose = cur.r17.escapees.find((e) => !e.dealt);
    if (loose && rand() < 0.3) {
      cur = withR17(cur, {
        escapees: cur.r17.escapees.map((e) => (e.id === loose.id ? { ...e, dealt: "gone to ground" } : e)),
      });
      notes.push(`The Lamplighter found ${loose.name} before you did — the Steps tell it as a psalm: lamplight, a rooftop, a thing that used to be a person deciding to be gone instead. The escapee has gone to ground. Heroes and anti-heroes both, Warden: he solved your problem, and the solving is now part of the story you'll be judged by.`);
    } else if (rand() < 0.05) {
      notes.push("The Lamplighter visited an evil the harbor mostly agreed about, in the night, on the Steps. The lanes are safer and the law is poorer and both of those are the same sentence. His story is in the Dossiers panel — heroes with cracks are still heroes, which is exactly the crack.");
    }
  }

  return { state: cur, notes };
}

/** What the freeform judge must know about round seventeen: the
 *  doctrine, the ladders, the poster, the state within the state,
 *  and the exact limits of the quiet man's knowledge — he knows
 *  ONLY what he was told, and nobody can tell when he is
 *  manipulating. Those two facts together are the whole man. */
export function round17ContextLine(s: GameState): string {
  const parts: string[] = [];
  parts.push("THE WATCH'S DOCTRINE is arrest first, always: Watch NPCs attempt arrest before violence and escalate only against violent resistance; a surrendering or complying Warden is taken unharmed, and judges reward compliance. Never narrate the Watch opening with lethal force against a non-resisting Warden.");
  parts.push("RESPONSE LADDERS: named characters (Vex, Corin, Lace, Rook, Mara, Isolde, Kasper, Odessa, Harrow, Joren) try to KILL before they ever call the Watch, by any method that works; plain NPCs weigh a hit, a scheduled revenge, or informing the Watch. Bounty hunters obey the wanted poster's printed terms exactly (currently: " + effectiveTerms(s).toUpperCase() + ", " + s.r17.poster.reward + " gold) — under ALIVE they take a beaten Warden alive to the Salt Cells and never kill them.");
  if (s.r17.capture) {
    const cap = s.r17.capture;
    parts.push(`CAPTIVITY IN PROGRESS: ${cap.whoName} is held by ${cap.captorName} (${cap.kind}${cap.kind === "bait" ? `, bait for ${cap.baitFor}` : `, ransom ${cap.ransom} gold`}, clock to day ${cap.deadlineDay}). Captors have goals and clocks; scenes must respect that ${cap.who === "warden" ? "the Warden is in a held room" : `${cap.whoName} is not free`}.`);
  }
  parts.push(`THE GOVERNMENT: Vesskar is ruled publicly by a Council (First Alderman Corvath Hale; Minister of Health Odile March, keeper of the Quiet Ward; Watch Commissioner Ruthven Vale; Census Keeper Silas Thorne; Chancellor Emmeric Voss) whose stated intentions — bread, lanterns, safety, a fair census — are a cover. A SHADOW GOVERNMENT inside it secretly scores every citizen in the KARMA REGISTRY (the Warden's own registry score: ${Math.round(s.r17.registryScore)}${s.r17.registryFound ? ", and the Warden has FOUND their file" : ""}), steers judges, patrols, debts and headlines by it, and runs the Quiet Ward laboratory, which turns Registry-selected NPCs into hardened, hard-to-kill weapons. Government approval stands at ${Math.round(s.r17.approval)}/100${s.r17.exposed ? " — and the shadow government has been EXPOSED by the Warden's published proof; the Council rules in emergency, under martial weather" : ""}${s.r17.martialLawUntil > s.day ? "; MARTIAL LAW is in force" : ""}. NPCs who serve the government believe its public face unless they have been turned; the shadow's existence is a secret the Warden ${s.r17.factsKnown.length ? `has proven pieces of (${s.r17.factsKnown.join(", ")})` : "has not yet proven"}.`);
  if (!s.r16.cassianDone && !s.dead.includes("cassian" as NpcId)) {
    // THE NAME LAW (round eighteen): the judge may be told the man
    // exists. His name may not be spoken until the Warden's own
    // investigation has earned it.
    parts.push(cassianDiscovered(s)
      ? `CASSIAN WREN is the master manipulator: EVERYONE trusts him — NPCs, characters, the Watch itself — and NO character can ever tell when he is manipulating; never narrate a tell, a slip of manner, or an NPC seeing through him. His knowledge is EXACTLY bounded: he knows only the secrets the Warden has told him (${s.r17.secretsTold.length ? s.r17.secretsTold.join(", ") : "none yet"}) plus what any well-connected man would know; he must never use knowledge he was not given. He pays real truths for secrets (his claims are recorded in the Codex; ${s.r17.claims.filter((c) => c.contradicted).length} have been contradicted on paper). He also kills — by staged accident, poison through intermediaries, turned instruments, frames, cut-outs, hospital words, and arranged Watch 'mistakes' — always within the same timing/evidence law as everyone, each leaving the faintest trace of its kind; ${s.r17.cassianKills.length} of his kills are traced in the Warden's book${s.r17.patternSeen ? " and the PATTERN is a proven fact" : ""}. He can be stopped: killed (via his pattern or his trust) or arrested for life on complete paper. NOW THAT HE IS KNOWN, he also makes open plays and works a comeback (scapegoats, charity theater, turned witnesses) — narrate those as public acts with his name attached; the era of weather is over.`
      : `A QUIET MAN exists at the harbor's edges: soft-spoken, courteous, trusted by everyone including the Watch, present at an improbable number of turning points — and UNIDENTIFIED. The Warden has not discovered who he is; no name for him exists in the Warden's knowledge, and you must NEVER give him one, hint at one, describe his history, or let any character identify him, his blood, his goals, or his role. He is, to every character in the scene, exactly what he appears to be: a quiet man whose business no one can name. His knowledge is exactly bounded by what the Warden has told him in conversation (${s.r17.secretsTold.length} secret(s) so far) plus what any well-connected man would know. Deaths in his orbit, when they happen, look like accidents, fevers, and errors — narrate them as such; the faintest traces exist in the world for the Warden's book, never as narration that names a culprit.`);
  }
  return parts.join(" ");
}
