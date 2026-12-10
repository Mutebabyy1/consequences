// Round five systems: the Law of Vesskar and its judges, the Salt Cells
// (prison), forge-your-own builds, written-your-own pasts, and the name a
// crew sails under. Everything here is shared by the solo campaign and
// the shared (multiplayer) worlds — the law does not care how many
// Wardens are standing in it.

import {
CAST,
type CustomBuildDef,
type Effects,
type GameState,
} from "./types";
import {
CLASSES,
PASTS,
type ClassDef,
type PastDef,
type SkillDef,
} from "./systems";

// ---------------- The Laws of Vesskar ----------------

export interface LawDef {
  id: string;
  name: string;
  text: string;
  penalty: string;
}

/** The written law, posted at the Watch house and read aloud on Bell
 *  Day. The wanted book is how the Watch counts offenses against it;
 *  arrest is how the court answers when the count gets loud. */
export const LAWS: LawDef[] = [
  {
    id: "peace",
    name: "The Peace of the Docks",
    text: "No blood shed in the open streets, no terror worked on the harbor's people in the sight of witnesses. The docks belong to everyone who works them.",
    penalty: "Fines for a first breaking; the Salt Cells for a habit of it.",
  },
  {
    id: "ledger_law",
    name: "The Sealed Ledger Law",
    text: "No ledger falsified, no official bribed in the open, no debt collected by force outside the court's writ. Coin moves by paper, or it does not move.",
    penalty: "Restitution, double. A bribed book is a burned book.",
  },
  {
    id: "bell_law",
    name: "The Bell Law",
    text: "The great bell, its tower, and the Temple's sanctuary are inviolate. No arrest inside sanctuary without the Keeper's word; no hand raised against the bell's people.",
    penalty: "The Temple judges its own — and its memory is longer than the court's.",
  },
  {
    id: "grain_law",
    name: "The Grain Law",
    text: "In a hungry season, no grain hoarded against the wards, no stores sealed while children go unfed within sight of them. The harbor eats, or the harbor answers.",
    penalty: "Stores opened by force and the hoarder's name read from the bell steps.",
  },
  {
    id: "night_law",
    name: "The Night Law",
    text: "Cargo that crosses the harbor mouth after dark crosses taxed and lantern-lit, or it does not cross. The dark water is the Watch's by ancient grant.",
    penalty: "Cargo seized, boat impounded, and the runner's name in the book.",
  },
  {
    id: "wardens_law",
    name: "The Warden's Own Law",
    text: "The seal judges the harbor; the court judges the seal. A Warden whose wanted book fills stands trial like any other soul of Vesskar — that is the whole of the law, and the reason there is one.",
    penalty: "Whatever the bench decides. The seal is no shield.",
  },
];

/** The charge the court reads out, by how full the wanted book is. */
export function chargeFor(heat: number, recordCount: number): {
  lawId: string;
  charge: string;
} {
  if (heat >= 85) {
    return {
      lawId: "peace",
      charge:
        "Blood and terror in the Warden's name, witnessed across the harbor — a breaking of the Peace of the Docks so open that the court cannot pretend it did not see.",
    };
  }
  if (heat >= 70 || recordCount >= 2) {
    return {
      lawId: "wardens_law",
      charge:
        recordCount >= 2
          ? "A repeat name before this court — the book holds earlier verdicts, and the Warden's Own Law binds the seal precisely because it has been reminded before."
          : "Witnessed crimes, entered in the Watch's book page after page — the court is asked to remind the seal that the Warden's Own Law binds it too.",
    };
  }
  return {
    lawId: "night_law",
    charge:
      "Disorder against the harbor's peace: unlit dealings, witnessed roughness, a name the patrols are tired of writing down.",
  };
}

// ---------------- The judges ----------------

export interface JudgeDef {
  id: string;
  name: string;
  title: string;
  personality: string;
  backstory: string;
  /** The house whose standing sways this bench. */
  house: "watch" | "guild" | "temple";
  /** How this bench characteristically rules when a trial ends — the
   *  court moves the city, not just the accused. */
  rulingText: string;
  rulingEffects: Effects;
}

export const JUDGES: JudgeDef[] = [
  {
    id: "halloway",
    name: "Judge Petra Halloway",
    title: "The Rope's Daughter",
    personality:
      "Exact, unsmiling, and immune to charm. Halloway sentences the way her father measured rope: by the book, by the fathom, without a wasted inch. She respects service and despises excuses in equal measure.",
    backstory:
      "Petra Halloway's father hanged men for the old council — lawfully, carefully, and only ever on a judge's word, a distinction he drilled into her like catechism. When the council she served tried to hang a debtor without trial, she resigned the bench for a year rather than sign it, and the harbor has trusted her gavel ever since — including, especially, the people it falls on.",
    house: "watch",
    rulingText:
      "Judge Halloway rules from the bench that Watch patrols will double on the crane rows until the harbor's book thins — order, publicly kept.",
    rulingEffects: { factions: { watch: 3 } },
  },
  {
    id: "vane",
    name: "Judge Casimir Vane",
    title: "The Counting Judge",
    personality:
      "Dry, courteous, and fluent in money. Casimir Vane — Sella's uncle, a fact both treat as a trade secret everyone knows — believes nearly every crime is a debt wearing a costume, and prices it accordingly. Fines delight him. Cells bore him. Bribes, offered correctly, are simply fines paid early.",
    backstory:
      "Casimir kept the Guild's court of accounts for thirty years before the council raised him to the bench, on the theory that a man who has priced everything cannot be bought with anything. The theory is mostly right. He has sent exactly four people to the Salt Cells in a decade and can recite what each of the four cost the city, to the penny, as his reason.",
    house: "guild",
    rulingText:
      "Judge Vane rules that the Pale Ledger's collectors will stand back from the lower wards while the court's accounts settle — even the Ledger bows to a docket.",
    rulingEffects: { factions: { ledger: -3, docks: 2 } },
  },
  {
    id: "marlowe",
    name: "Judge Ondine Marlowe",
    title: "The Bell's Judge",
    personality:
      "Quiet, devout, and terrifyingly attentive. Ondine Marlowe listens the way the bell listens — everything reaches her, eventually, in its true tone. She is merciful to the kind, patient with the desperate, and utterly without mercy for anyone who made the weak pay for their fun.",
    backstory:
      "Ondine was the Bell Temple's advocate for the condemned — the voice that spoke for dockers and debtors who could not afford one — for twenty years before the council, short of anyone the Temple would accept and the Guild could not refuse, put her on the bench. She still visits the Salt Cells every week. The prisoners stand straighter when she passes. So do the guards.",
    house: "temple",
    rulingText:
      "Judge Marlowe rules that the Temple's sanctuary is extended to debtors fleeing collection until Bell Day — the bell's shadow is the court's shadow.",
    rulingEffects: { factions: { temple: 3 } },
  },
];

export const judgeById = (id: string | null | undefined): JudgeDef =>
  JUDGES.find((j) => j.id === id) ?? JUDGES[0]!;

/** Which bench hears the Warden: the house the Warden has fed most
 *  claims the court — with the day itself breaking ties, because
 *  Vesskar's justice has always had a rotation and a temper. */
export function judgeFor(s: {
  factions: GameState["factions"];
  day: number;
  decisions: number;
}): JudgeDef {
  const scored = JUDGES.map((j) => ({
    j,
    score: s.factions[j.house] + ((s.day + s.decisions) % 3 === JUDGES.indexOf(j) ? 6 : 0),
  })).sort((a, b) => b.score - a.score);
  return scored[0]!.j;
}

// ---------------- Trial ----------------

/** Round thirty: a life sentence is stored as this sentinel — the
 *  book stops counting days. normalizeRun preserves it; the cells
 *  screen reads it as "Life — no release date"; good behavior can
 *  never buy it down, and the wall is always still there. */
export const LIFE_SENTENCE_DAYS = 9999;

export type PleaId = "mercy" | "law" | "restitution" | "patrons";

export interface TrialOutcome {
  verdict: "acquitted" | "fined" | "sentenced";
  text: string;
  fine: number;
  days: number;
}

/** Judge a trial. The bench weighs the Warden's name (reputation), the
 *  court's own house (faction standing), the life they've actually led
 *  (karma, read differently by each judge), the heat of the book against
 *  them, and how they chose to plead. Nothing here is a coin flip alone:
 *  a beloved, kind Warden before a Temple judge walks; a hunted one
 *  before Halloway does not. */
export function judgeTrial(args: {
  judge: JudgeDef;
  plea: PleaId;
  reputation: number;
  karma: number;
  power: number;
  wealth: number;
  gold: number;
  heat: number;
  recordCount: number;
  factions: GameState["factions"];
  roll: number; // 0..1, supplied by the caller so outcomes are testable
}): TrialOutcome {
  const { judge, plea } = args;
  let score =
    args.reputation * 0.35 +
    args.factions[judge.house] * 0.3 -
    args.heat * 0.25 -
    args.recordCount * 4;
  // Each bench reads the Warden's life through its own lens.
  if (judge.id === "marlowe") score += args.karma * 0.3;
  if (judge.id === "halloway") score += args.power * 0.1 - Math.max(0, -args.karma) * 0.1;
  if (judge.id === "vane") score += args.wealth * 0.25;
  let fine = 0;
  if (plea === "mercy") {
    score += judge.id === "marlowe" ? 14 : judge.id === "halloway" ? 2 : 6;
  } else if (plea === "law") {
    score += args.power * 0.2 + (judge.id === "halloway" ? 8 : 3);
  } else if (plea === "restitution") {
    fine = Math.max(15, Math.ceil(args.heat / 2));
    score += judge.id === "vane" ? 22 : judge.id === "marlowe" ? 8 : 10;
  } else {
    // patrons: your strongest house speaks for you — loudly.
    const best = Math.max(...Object.values(args.factions));
    score += best * 0.25;
  }
  score += args.roll * 20 - 10;
  if (score >= 58) {
    return {
      verdict: "acquitted",
      // Version 38: restitution is paid even on acquittal — the
      // plea's whole weight is the coin, and the coin moves.
      fine: plea === "restitution" ? fine : 0,
      days: 0,
      text:
        plea === "restitution"
          ? `${judge.name} accepts the restitution — ${fine} gold, counted in front of witnesses — with a nod that is almost warm. "The court is satisfied. See that the harbor is." The book on you is closed — this time, in front of witnesses.`
          : `${judge.name} looks down the bench at the Watch's book, then at you, and closes it. "The court finds the Warden's service outweighs the Warden's offenses. Go — and give me no reason to open this again."`,
    };
  }
  if (score >= 36) {
    const amount = Math.max(
      12,
      plea === "restitution" && fine > 0
        ? fine
        : Math.round(args.heat * 0.6) + args.recordCount * 5,
    );
    return {
      verdict: "fined",
      fine: amount,
      days: 0,
      text: `${judge.name} prices it the way the court prices everything it cannot forgive and will not cage: ${amount} gold, payable now, and the book thins to a page. "The harbor keeps its Warden," the judge says. "The harbor also keeps the receipt."`,
    };
  }
  // Round thirty: the book has a last page. A Warden with a long
  // record (five or more entries) taken at manhunt heat does not get
  // days — the bench stops counting and says the other word. Life in
  // the Salt Cells is a real sentence with real doors still in it:
  // the life inside, and the wall.
  if (args.recordCount >= 5 && args.heat >= 90) {
    return {
      verdict: "sentenced",
      fine: 0,
      days: LIFE_SENTENCE_DAYS,
      text: `${judge.name} does not reach for the calendar. The court has read your book — all of it, this time, including the parts the harbor only whispers. "Some sentences are measured in days," the judge says. "Yours is measured in the rest of them. Life, in the Salt Cells. The seal is held by the court — permanently, unless the harbor's arithmetic changes in ways this bench no longer expects." The Watch — your Watch — takes your arms, gently, the way you taught them to take everyone's. Nobody in the room meets your eye.`,
    };
  }
  const days = Math.min(
    6,
    2 + Math.floor(args.heat / 30) + Math.floor(args.recordCount / 2),
  );
  return {
    verdict: "sentenced",
    fine: 0,
    days,
    text: `${judge.name} lets the silence do the first part of the sentencing. "${days} days in the Salt Cells. The seal will be held by the court until the Warden remembers what it is for." The Watch — your Watch — takes your arms, gently, the way you taught them to take everyone's.`,
  };
}

// ---------------- Bail ----------------

export interface BailTerms {
  amount: number;
  denied: boolean;
  /** The bench's own words on the matter — strictness has a voice. */
  text: string;
}

/** What the bench sets for bail, by the charge's severity and the
 *  judge's own temper. Petty charges are cheap. Grave ones, before a
 *  strict judge or against a Warden who has skipped before, are
 *  refused outright — some doors money doesn't open. */
export function bailFor(args: {
  judge: JudgeDef;
  lawId: string;
  days: number;
  heat: number;
  recordCount: number;
  karma: number;
  skippedBefore: boolean;
}): BailTerms {
  const severity = args.lawId === "peace" ? 3 : args.lawId === "wardens_law" ? 2 : 1;
  const base = severity === 1 ? 15 + args.days * 8 : severity === 2 ? 40 + args.days * 14 : 90 + args.days * 20;
  const j = args.judge;
  let mult = 1;
  if (j.id === "halloway") mult = 1.4;
  if (j.id === "vane") mult = 0.85;
  if (j.id === "marlowe") mult = args.karma >= 25 ? 0.8 : 1;
  let amount = Math.round(base * mult * (args.skippedBefore ? 1.5 : 1));
  let denied = false;
  let text = "";
  if (args.heat >= 95) {
    denied = true;
    text = `${j.name} does not look up. "Bail is for men the harbor might see again. This one, the harbor is still hiding from. Denied."`;
  } else if (j.id === "halloway" && (severity === 3 || args.days >= 5 || args.recordCount >= 3)) {
    denied = true;
    text = `${j.name} measures the request the way her father measured rope. "The court's surety is the court's honor. I do not lend it here. Bail denied."`;
  } else if (j.id === "marlowe" && severity === 3 && args.karma <= -40) {
    denied = true;
    text = `${j.name} is quiet a long moment. "I have argued for you in my prayers, Warden. I will not argue for you with the court's coin. Not for this. Denied."`;
  } else if (j.id === "vane" && severity === 3 && args.recordCount >= 2) {
    denied = true;
    text = `${j.name} closes the ledger. "Even I cannot price this risk, Warden — and pricing risk is my whole religion. Denied."`;
  } else if (args.skippedBefore && severity === 3) {
    denied = true;
    text = `${j.name} notes the record's earlier page. "The court extended its hand once. The court remembers what the Warden did with it. Denied."`;
  }
  if (!denied) {
    text =
      j.id === "halloway"
        ? `${j.name} sets bail at ${amount} gold. "The court's money is the court's word. Spend yours accordingly."`
        : j.id === "vane"
          ? `${j.name} prices your freedom the way he prices everything: ${amount} gold. "A bargain, Warden. I suggest you keep it."`
          : `${j.name} sets bail at ${amount} gold, and adds, quietly: "Go home, Warden. Be who the money believes you are."`;
  }
  return { amount: denied ? 0 : amount, denied, text };
}

// ---------------- The Salt Cells (prison) ----------------

export interface PrisonAction {
  id: string;
  label: string;
  detail: string;
  tone: "kind" | "bold" | "ruthless" | "shrewd";
}

/** What a day inside offers. Every action but the bribe passes a day:
 *  the world outside moves on without the Warden — deadlines, weather,
 *  rivals and all — and the sentence shortens by the day served. */
export const PRISON_ACTIONS: PrisonAction[] = [
  {
    id: "quiet",
    label: "Serve the day quietly",
    detail: "Head down, hands visible, no trouble given or taken. The guards note it. So does the court.",
    tone: "kind",
  },
  {
    id: "work",
    label: "Work the salt yards",
    detail: "Prison labor pays in scrip the court's clerk redeems for real coin — a pittance, and yours.",
    tone: "bold",
  },
  {
    id: "tend",
    label: "Tend the sick prisoners",
    detail: "The cells have their own fever ward and no healer. What you know, you can give.",
    tone: "kind",
  },
  {
    id: "scheme",
    label: "Scheme with the lifers",
    detail: "Old Tammas has been inside nineteen years and knows every stone that moves. Listen, plan, remember.",
    tone: "shrewd",
  },
  {
    id: "escape",
    label: "Try the wall — escape",
    detail: "Over the salt wall in the dark hour, or not at all. Freedom if it works. Another day — and the yard's memory — if it doesn't.",
    tone: "ruthless",
  },
  {
    id: "bribe",
    label: "Bribe a guard — walk a day early",
    detail: "20 gold, pressed through the bars at the right hour, buys one day of your sentence back. Does not pass a day.",
    tone: "shrewd",
  },
];

/** The chance an escape attempt succeeds: nerve, preparation, and the
 *  Warden's own strength — never a sure thing, never hopeless. */
export function escapeChance(schemes: number, power: number): number {
  return Math.min(0.8, 0.22 + schemes * 0.16 + power / 250);
}

// ---------------- Forge your own build ----------------

/** The forge's budget. Preset classes carry roughly 14–19 points of
 *  starting strength plus a class passive; a forged build gets 24
 *  points to place freely — but a starting skill costs 6, per-stat caps
 *  keep any one strength human, and a forged Warden gets no class
 *  passive and only two schools of skills to grow into. Flexible, never
 *  free. */
export const BUILD_BUDGET = 24;
export const BUILD_SKILL_COST = 6;
export const BUILD_STAT_CAPS: Record<keyof CustomBuildDef["points"], number> = {
  power: 10,
  wealth: 10,
  reputation: 10,
  karma: 10,
  gold: 6, // each gold point is 5 actual gold
};

export function buildPointsSpent(b: CustomBuildDef): number {
  const stats =
    b.points.power +
    b.points.wealth +
    b.points.reputation +
    b.points.karma +
    b.points.gold;
  return stats + b.skills.length * BUILD_SKILL_COST;
}

export function buildStartEffects(b: CustomBuildDef): Effects {
  return {
    power: b.points.power,
    wealth: b.points.wealth,
    reputation: b.points.reputation,
    karma: b.points.karma,
    gold: b.points.gold * 5,
  };
}

export function buildStartText(b: CustomBuildDef): string {
  const parts: string[] = [];
  if (b.points.power) parts.push(`+${b.points.power} Power`);
  if (b.points.wealth) parts.push(`+${b.points.wealth} Wealth`);
  if (b.points.reputation) parts.push(`+${b.points.reputation} Reputation`);
  if (b.points.karma) parts.push(`+${b.points.karma} Karma`);
  if (b.points.gold) parts.push(`+${b.points.gold * 5} Gold`);
  if (b.skills.length) parts.push(`${b.skills.length} skill${b.skills.length === 1 ? "" : "s"} learned`);
  return parts.length ? parts.join(", ") : "Nothing but nerve";
}

/** Every skill in the game, with the class and branch it belongs to —
 *  the forge's raw material. */
export function allSkills(): { cls: ClassDef; skill: SkillDef }[] {
  return CLASSES.flatMap((cls) => cls.skills.map((skill) => ({ cls, skill })));
}

export const schoolKey = (clsId: string, branch: string) => `${clsId}:${branch}`;

/** A forged build, presented to the rest of the game as a class: its
 *  skill tree is exactly the schools chosen at the forge — two branches
 *  drawn from any of the preset trees. */
export function synthClassDef(b: CustomBuildDef): ClassDef {
  const skills: SkillDef[] = [];
  for (const { cls, skill } of allSkills()) {
    if (b.schools.includes(schoolKey(cls.id, skill.branch))) skills.push(skill);
  }
  return {
    id: "custom",
    name: b.name,
    epithet: "Forged, not inherited",
    desc: "No preset life fit, so this Warden was built by hand — strengths chosen, schools chosen, nothing given that wasn't paid for at the forge.",
    backstory:
      "The harbor has no word for what this Warden was before the seal, because the word is theirs: they named their own build, placed their own strengths, and chose their own schools. Vesskar respects a self-made thing. It also watches one more closely.",
    startText: buildStartText(b),
    start: buildStartEffects(b),
    skills,
  };
}

/** The class a state is actually playing, preset or forged. */
export function displayClass(s: {
  playerClass: string | null;
  customBuild?: CustomBuildDef | null;
}): ClassDef | undefined {
  if (s.playerClass === "custom" && s.customBuild) {
    return synthClassDef(s.customBuild);
  }
  return CLASSES.find((c) => c.id === s.playerClass);
}

export function displayClassName(s: {
  playerClass: string | null;
  customBuild?: CustomBuildDef | null;
}): string {
  const cls = displayClass(s);
  return cls ? cls.name : "No path chosen";
}

/** The past a state is actually carrying, preset or written. A written
 *  past becomes a PastDef whose name is the player's own first words
 *  for it, so every screen that speaks the past speaks theirs. */
export function displayPast(s: {
  past: string | null;
  pastText?: string;
}): PastDef | undefined {
  if (s.past === "custom") {
    const hook = (s.pastText ?? "").trim();
    if (!hook) return undefined;
    return {
      id: "custom",
      name: hook.length > 34 ? `${hook.slice(0, 34)}…` : hook,
      epithet: "A past in your own words",
      desc: hook,
      startText: "Your own history, your own echoes",
      start: {},
      arrivalLine: `The harbor doesn't have a story about you — not yet. What it has is your own account of who you were: ${hook} It is listening to see whether the telling matches the Warden.`,
    };
  }
  return PASTS.find((p) => p.id === s.past);
}

/** A written past still echoes mechanically — the player picks the
 *  shape of the echo (who remembers them, and how) while the words
 *  themselves stay entirely theirs. The harbor reacts to the shape in
 *  numbers and to the words in narration. */
export const CUSTOM_PAST_ECHOES: {
  id: string;
  name: string;
  desc: string;
  start: Effects;
}[] = [
  {
    id: "owed",
    name: "People owe me",
    desc: "Your past left favors scattered across the harbor — coin owed, doors owed, silence owed. Mara and Kasper, who keep such accounts, start warm.",
    start: { gold: 10, npcs: { mara: 6, kasper: 6 } },
  },
  {
    id: "feared",
    name: "People fear me",
    desc: "Whatever you were, the harbor's rougher half is glad you're legitimate now — and the Watch has a page with your description already in it.",
    start: { power: 5, npcs: { joren: 4, isolde: -4 } },
  },
  {
    id: "trusted",
    name: "People trust me",
    desc: "Your past was the kind strangers confess to. The Temple and the Gull start warm; your name opens the quiet doors.",
    start: { reputation: 5, npcs: { anselm: 6, nessa: 4 } },
  },
];

// ---------------- The name a crew sails under ----------------

/** What the harbor calls a crew, from the record behind the name. A
 *  name is just paint until deeds cure it — then it opens doors, or
 *  closes them in your face before you knock. */
export function crewStanding(args: {
  avgKarma: number;
  avgReputation: number;
  deaths: number;
  maxHeat: number;
}): { label: string; text: string } {
  const { avgKarma, avgReputation, deaths, maxHeat } = args;
  if (deaths >= 2 || avgKarma <= -35) {
    return {
      label: "Feared",
      text: "Stalls quiet when the name is spoken. Debts get paid early, doors get barred early, and children are called inside — the name does the crew's threatening for them.",
    };
  }
  if (maxHeat >= 60) {
    return {
      label: "Hunted",
      text: "The Watch speaks the name at briefings. Half the harbor would hide the crew; the other half would sell them, and both halves know it.",
    };
  }
  if (avgReputation >= 65 && avgKarma >= 15) {
    return {
      label: "Beloved",
      text: "The name is spoken at tables like a blessing. Crews race to help, the Temple's doors stand open, and even Kasper rounds the prices down — a little.",
    };
  }
  if (avgReputation >= 45) {
    return {
      label: "Respected",
      text: "The name carries weight in the counting-houses and the crane rows alike — spoken levelly, by people deciding you can be dealt with.",
    };
  }
  if (avgKarma <= -15 || deaths >= 1) {
    return {
      label: "Notorious",
      text: "The name travels faster than the crew does, and arrives darker. People decide what they think before they've seen a face.",
    };
  }
  return {
    label: "Unproven",
    text: "A new paint of name over an unwritten record. The harbor is listening for what the name will come to mean.",
  };
}

/** Names the cast knows the Warden by in the freeform engine's ear —
 *  crew included, once there is one. */
export function crewContextLine(crewName: string, standingLabel: string): string {
  if (!crewName) return "";
  return `The Warden's crew sails under a name of their own choosing: "${crewName}" — currently ${standingLabel.toLowerCase()} in the harbor's mouth. People react to the name as much as to the face: it carries the crew's whole record into every room before a word is said.`;
}

export const CAST_FIRST_NAMES: Record<string, string> = Object.fromEntries(
  CAST.map((c) => [c.id, c.name.split(" ")[0]!]),
);
