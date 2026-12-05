// Round eighteen — THE RECKONING BOOK: THE KARMA PARADOX, THE
// FALL, THE RULE AFTER, AND THE NAME.
//
// The government of Vesskar runs its society off karma — and holds
// the worst true karma in the harbor, second only to one quiet
// man. That is not a contradiction; it is the design of the fraud.
// Whoever keeps the score can keep their own number beautiful:
// Registry clerks re-score the Council's file, the Crier leans its
// headlines, amnesties wash the public page on schedule. So the
// government has TWO karmas in this book — the true one, earned by
// the Ward, the steering, and the deals in the dark; and the
// public one, manufactured. The gap between them is the size of
// the lie, and the fakery itself is the weakness: re-scoring
// leaves paper, paper can be held, and a held page can be printed.
//
// The government is not a side story. It is the spine: the Ledger's
// protection, the judges' leashes, the Registry's scores all hang
// from it, and when it falls — by exposure, by collapse, by law, or
// by a coup from inside its own house — the Warden must answer the
// question the whole game has been asking: who rules, and by what
// right? Rule it yourself (still on karma — now YOUR public and
// true numbers are the system's problem, and the machinery will
// offer you the same temptations), or install an ally, or your own
// grown child — knowing every installed ruler is a person, with
// interests and intentions of their own, and a bad install does
// not stay the Warden's answer. It becomes the harbor's next
// problem, up to and including its next villain.
//
// And underneath: the quiet man. As of this round he is named
// NOWHERE the player can see until the investigation earns the
// name (the gate is cassianDiscovered, in types.ts). Discovery is
// a turning point, not an execution: known, he loses standing,
// loyalty, and the harbor's good opinion at a stroke — his public
// karma craters — and then, if he is played by his own rules, he
// claws it back: scapegoats, charity theater, turned witnesses,
// frames. Every comeback move is a play made in the open, and a
// play made in the open is evidence. The hunt for him is staged
// and completable — faint leads, verified evidence, a life story
// assembled from paper, and at the end his true intentions, which
// are real, specific, and written below where the audit can read
// them: no ghost was ever being chased.
//
// Leads come from the harbor's mouths, and the harbor lies — by
// mistake, by exaggeration, and by design. A lead's truth is fixed
// when it is spoken. Verify before you accuse: a public accusation
// built on a false lead is the accuser's sin, and the karma book
// charges it to the accuser.
//
// Finally, the law of consequences is universal or it is nothing:
// this book also keeps the world's own ledger on its NPCs — their
// karma, their standing, the harbor's verdicts on THEM — moved by
// their deeds alone, on dawns the Warden never touches.

import {
applyEffects,
addJournal,
cassianDiscovered,
CAST,
type GameState,
type LeadRecord,
type NpcId,
type RegimeState,
} from "./types";
import { pushNews, grantClue, SHADOW_CLUES } from "./round8";
import { npcName, wardenProwess } from "./round12";
import { proofScore } from "./round16";
import { OFFICIALS, officialState, heldEvidence, cassianGone } from "./round17";
import { DISTRICTS } from "./systems";

export type R18Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R18Result => ({ state, note });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const withR18 = (s: GameState, patch: Partial<GameState["r18"]>): GameState => ({
  ...s,
  r18: { ...s.r18, ...patch },
});
export { withR18 };

const gate = (s: GameState, key: string): boolean => s.r18.r18Day[key] === s.day;
const stamp = (s: GameState, key: string): GameState =>
  withR18(s, { r18Day: { ...s.r18.r18Day, [key]: s.day } });

// ================= A. The karma paradox =================

/** The only true karma in the harbor lower than the government's.
 *  It belongs to a man the harbor believes is harmless. That, too,
 *  is manufactured — by hand, over a lifetime, instead of by
 *  bureau. Exposed here for the engine and the audit; the harbor
 *  learns it the slow way, through the hunt. */
export const CASSIAN_TRUE_KARMA = -100;

/** The number the machinery holds the government's public karma
 *  at: beloved, grandfatherly, beyond suspicion. */
export const GOV_PROJECTION = 64;

export interface GovKarmaView {
  publicKarma: number; // what the harbor is shown
  trueKarma: number | null; // what they earned — null until the Warden can know
  gap: number; // the size of the lie
  machineryWorking: boolean; // the fakery is still running
}

export function govKarmaView(s: GameState): GovKarmaView {
  const known =
    s.r17.registryFound || s.r18.karmaRevealed || s.r17.exposed || s.r18.govFallen !== "";
  return {
    publicKarma: Math.round(s.r18.govPublicKarma),
    trueKarma: known ? Math.round(s.r18.govTrueKarma) : null,
    gap: Math.round(s.r18.govPublicKarma - s.r18.govTrueKarma),
    machineryWorking: !s.r17.registryBurned && !s.r17.exposed && s.r18.govFallen === "",
  };
}

/** Force the true number into the open: the re-scoring ledgers,
 *  printed. The fakery's own paper trail is the weapon — it always
 *  was the weakness. */
export function publishTrueKarma(s: GameState): R18Result {
  if (s.r18.karmaRevealed) return done(s, "Already printed. The harbor knows the government's true number now; what it does with the knowledge is the rest of the story.");
  if (s.r18.govFallen !== "") return done(s, "The government is fallen; its karma is a history question now, and the historians have the ledgers.");
  if (!s.r17.registryFound)
    return done(s, "You cannot print a number you have not found. The Karma Registry itself — the Census Office's vault, its clerks, its shelves — is where the true file lives. Find it first (the Government panel keeps the road).");
  if (s.r18.karmaPaper < 1 && heldEvidence(s, "shadow").length < 1)
    return done(s, "You have seen the Registry — but seeing is not printing. You need the fakery's own paper: the re-scoring ledgers (read your file in the Registry; work the shadow missions; follow true leads about the government) or a piece of shadow evidence to print beside the number, so the harbor believes the page over the posters.");
  let cur = withR18(s, {
    karmaRevealed: true,
    govPublicKarma: s.r18.govTrueKarma + 12,
  });
  cur = applyEffects(cur, { reputation: 4 }).state;
  // approval lives in round seventeen's book; write it there.
  cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval - 10, 0, 100) } };
  cur = pushNews(cur, "THE GOVERNMENT'S TRUE NUMBER",
    "The Crier's special run carries a page the Council has already called a forgery of unusual quality: the Census Office's own re-scoring ledgers, in the clerks' own hands, showing the government's file washed clean a hundred times — scores amended after Ward admissions, after steering, after deals no poster ever mentioned. The public number, the beloved number, was MANUFACTURED. The true one, printed beside it in the same ink, is the worst in the harbor — worse than the Ledger's, worse than any name on the wanted posters. Only one soul in Vesskar scores lower, and the page does not say who. It doesn't have to. It says enough: the people who run the karma system are its greatest criminals, and they have been grading their own papers.",
    "for", "warden");
  cur = addJournal(cur, "The number, printed",
    "I printed the government's true karma next to its public one, in the government's own clerks' handwriting. The gap between those two numbers is the whole fraud — not cruelty, not even the Ward, but the simple, load-bearing lie that the scorers were clean. Hale's face, when the run reached the Green, was the face of a man reading his own file for the first time. He had never seen it. That is the detail I will keep: even the First Alderman believed the public number. The machinery lied to its own masters. Of course it did. That is what machinery is for.");
  return done(cur, "PRINTED — the re-scoring ledgers, in the clerks' own hands, beside both numbers. The harbor can now see what you have seen since the Registry: the government's public karma is manufactured, and its true karma (−92) is the worst in the harbor bar one. Approval craters (−10). The mask is not off — masks this load-bearing tear slowly — but it has a seam in it now, and everyone in Vesskar has seen the seam.");
}

// ================= B. The fall =================

export function officialsDownCount(s: GameState): number {
  return OFFICIALS.filter((o) => {
    const st = officialState(s, o.id);
    return st.fate === "dead" || st.fate === "jailed" || st.fate === "resigned" || st.turned;
  }).length;
}

export function turnedOfficialsCount(s: GameState): number {
  return OFFICIALS.filter((o) => officialState(s, o.id).turned && officialState(s, o.id).fate === "").length;
}

export function decapitationReady(s: GameState): boolean {
  return officialsDownCount(s) >= OFFICIALS.length;
}

function setOfficialFate(s: GameState, id: string, patch: Partial<{ fate: string; stance: number; turned: boolean }>): GameState {
  const cur = officialState(s, id);
  return {
    ...s,
    r17: {
      ...s.r17,
      officials: {
        ...s.r17.officials,
        [id]: {
          stance: patch.stance ?? cur.stance,
          fate: patch.fate ?? cur.fate,
          turned: patch.turned ?? cur.turned,
          blackmailed: cur.blackmailed,
        },
      },
    },
  };
}

/** Arrest an official on the shadow's own paper. The law path is
 *  decapitation by due process: every head of the state, removed
 *  by name, in the open, with evidence. */
export function arrestOfficial(s: GameState, id: string): R18Result {
  const def = OFFICIALS.find((o) => o.id === id);
  if (!def) return done(s, "No such office.");
  const st = officialState(s, id);
  if (st.fate === "dead") return done(s, `${def.name} is dead. The law does not arrest the dead; it merely outlives them.`);
  if (st.fate === "jailed") return done(s, `${def.name} is already in the Salt Cells.`);
  if (st.fate === "resigned") return done(s, `${def.name} has already resigned the office.`);
  if (gate(s, "official_move")) return done(s, "One move against the state a dawn. Paperwork, even revolutionary paperwork, has a pace.");
  const paper = heldEvidence(s, "shadow").length >= 1 || st.blackmailed || s.r18.karmaPaper >= 2;
  if (!paper)
    return done(s, `You cannot arrest ${def.name} on a Warden's say-so — that is the shadow's own method, and the harbor would smell it. You need paper: a piece of shadow evidence in your locker, blackmail already held over them, or two pages of the karma ledgers (you hold ${s.r18.karmaPaper}).`);
  let cur = stamp(s, "official_move");
  cur = setOfficialFate(cur, id, { fate: "jailed", stance: -60 });
  if (id === "thorne") {
    cur = withR18(cur, { karmaPaper: cur.r18.karmaPaper + 1 });
  }
  cur = applyEffects(cur, { heat: 6 }).state;
  cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval - 3, 0, 100) } };
  cur = pushNews(cur, `${def.name.toUpperCase()}, ARRESTED`,
    `It was done the slow way, which is the only way it holds: a warrant, a reading, a clerk writing it down. ${def.name}, ${def.office}, was taken from their office in daylight on the Warden's paper — shadow evidence, laid out page by page until the Watch captain stopped arguing with it. The Council calls it a misunderstanding in progress. The harbor, which has begun counting how many of the state's heads are still attached, calls it arithmetic.${id === "thorne" ? " The Census Keeper's office yielded one more thing: a re-scoring ledger, in a clerk's hand, amending the government's own file. The fakery keeps its own receipts. (+1 karma paper)" : ""}`,
    "plain", "warden");
  return done(cur, `Arrested — ${def.name}, in daylight, on paper that held. Your own book thickens for the trouble (heat +6): arresting the state is never free, even legally. ${officialsDownCount(cur)} of ${OFFICIALS.length} heads of the state are now down or turned. When every one of them is, the writ that ends the government can be served.`);
}

/** Force an official's resignation with leverage already held. */
export function forceResignation(s: GameState, id: string): R18Result {
  const def = OFFICIALS.find((o) => o.id === id);
  if (!def) return done(s, "No such office.");
  const st = officialState(s, id);
  if (st.fate !== "") return done(s, `${def.name}'s fate is already written (${st.fate}).`);
  if (gate(s, "official_move")) return done(s, "One move against the state a dawn.");
  if (!st.blackmailed && !st.turned)
    return done(s, `Resignations like this are not requested; they are priced. Hold blackmail over ${def.name}, or turn them first — then the letter writes itself.`);
  let cur = stamp(s, "official_move");
  cur = setOfficialFate(cur, id, { fate: "resigned", stance: -30 });
  cur = pushNews(cur, `A RESIGNATION ON THE GREEN`,
    `${def.name}, ${def.office}, has resigned 'for reasons of health', in a letter read aloud on the Bell Green by a clerk who did not believe a word of it. The harbor did not believe it either. Resignations at this altitude are weather vanes: something is moving, above the roofs, that the street cannot see yet. ${officialsDownCount(cur)} of the state's ${OFFICIALS.length} heads are now down or turned.`,
    "plain", "warden");
  return done(cur, `Resigned — ${def.name} signs the letter, because the alternative was the letter's contents becoming public. The office empties; the state's head count falls to ${OFFICIALS.length - officialsDownCount(cur)} still standing.`);
}

/** THE LAW PATH: every head down or turned — serve the writ that
 *  dissolves the shadow's government by its own charter. */
export function serveTheWrit(s: GameState): R18Result {
  if (s.r18.govFallen !== "") return done(s, "The government has already fallen. The question now is who rules — and that question is waiting in the Rule panel.");
  if (!decapitationReady(s)) {
    const standing = OFFICIALS.filter((o) => {
      const st = officialState(s, o.id);
      return st.fate === "" && !st.turned;
    }).map((o) => o.name);
    return done(s, `The writ cannot be served while the state still has heads to refuse it. Still standing, unturned: ${standing.join(", ")}. Arrest them on shadow paper, force their resignations with leverage, turn them against the shadow they serve — or let worse fates find them. The law's road is slow. It is also the one nobody can call a coup.`);
  }
  return done(fallGovernment(s, "law"), "SERVED. The writ is read on the Bell Green by the senior clerk of a Census Office that no longer answers to anyone: with every head of the state dead, celled, resigned, or turned against the shadow, the Charter's own emergency clause dissolves the Council and the Census with it. No riot. No fire. Just a harbor discovering that its government ended the way its government did everything — on paper, in a clerk's hand, at the usual hour. What replaces it is now, entirely, your problem.");
}

/** THE COUP PATH: the turned officials vote the shadow out from
 *  inside its own house. */
export function theQuietVote(s: GameState): R18Result {
  if (s.r18.govFallen !== "") return done(s, "The government has already fallen.");
  const turned = turnedOfficialsCount(s);
  if (turned < 3)
    return done(s, `A coup from inside needs three turned officials willing to vote together — you have ${turned}. Turn them the slow way: bribes, blackmail, patience (the Government panel keeps their files). Two is a conspiracy. Three is a quorum of the damned.`);
  return done(fallGovernment(s, "coup"), "THE QUIET VOTE. It happens in the Council's own chamber, at the usual hour, with the usual clerk: three of the state's own officials — turned, patient, and done being governed by a hand none of them elected — move that the Census Office be dissolved and the Council suspended 'pending the harbor's pleasure'. It carries. Hale stares at the tally the way a man stares at a tide table that has begun predicting him. By dusk the shadow government has been voted out of existence by its own furniture. What rules next is the harbor's open question — and you are holding the pen.");
}

export function fallGovernment(s: GameState, how: "exposure" | "collapse" | "law" | "coup"): GameState {
  let cur = withR18(s, { govFallen: how, govFallenDay: s.day, unrestDays: 0 });
  cur = { ...cur, r17: { ...cur.r17, approval: Math.min(cur.r17.approval, 25) } };
  const titles: Record<string, string> = {
    exposure: "THE GOVERNMENT FALLS IN DAYLIGHT",
    collapse: "THE STREETS DECIDE",
    law: "THE STATE, DISSOLVED BY WRIT",
    coup: "THE QUIET VOTE",
  };
  const bodies: Record<string, string> = {
    exposure: "The proof did what proof does when it is complete, printed, and believed: the Council met at dawn to declare another emergency and found the Green already full — not with a mob, with an audience. Hale read the harbor's face the way he has read it for thirty years, and for the first time it was not reading back what the Registry told it to. By noon the Council had dissolved itself 'to preserve the Charter', which is government for surrender. The Census Office doors stand open. The clerks are burning nothing; there is no one left to order it. The shadow government of Vesskar is finished — and the ordinary, visible, arguable government is a chair, empty, in a room the whole harbor is looking at.",
    collapse: "It was not a revolution. Revolutions have speeches. This was a queue that stopped believing: grain queues that walked away, Watch patrols that took their lanterns home, a tithe procession that dissolved into a market crowd and never re-formed. Approval is a government's real treasury, and the treasury was empty. By the third morning the Council's decrees were being read aloud on the Green as comedy, and a government that is laughed at in its own square has already fallen — the paperwork just takes a day to catch up. The shadow, which ruled through belief in the mask, found the mask on the ground. It is finished. The chair is empty. The harbor is watching to see whose it becomes.",
    law: "Dissolved by its own Charter, on the Warden's writ, with every head of the state accounted for in the record: dead, celled, resigned, or turned. The harbor is almost disappointed at the quiet of it — and then, slowly, not disappointed at all. A government that ends in a clerk's reading can be replaced in one. The Census Office is sealed pending the new order's pleasure. The shadow government is finished.",
    coup: "Voted out by its own turned officials, in its own chamber, under its own rules of procedure. The shadow government of Vesskar ends not with a siege but with a show of hands — three of them, raised by people the shadow itself appointed. The Registry's pen is laid on the table. Nobody picks it up. Yet.",
  };
  cur = pushNews(cur, titles[how] ?? "THE GOVERNMENT FALLS", bodies[how] ?? bodies["exposure"] ?? "", "for", "warden");
  cur = addJournal(cur, "The government falls",
    `It fell by ${how === "exposure" ? "daylight — the proof, complete and printed" : how === "collapse" ? "collapse — the harbor simply stopped believing" : how === "law" ? "the law — every head removed by name, the writ served" : "a coup from inside its own house"}. Thirty years of shadow, ended. And now the part nobody in Vesskar has had to think about in a generation: the chair is empty, the Registry's pen is on the table, and every eye in the harbor is on the Warden. Rule it myself — on karma, with the machinery humming and its temptations priced in my own name. Give it to an ally — and own what their nature makes of it. Give it to my own child — and watch my blood learn what the chair teaches. There is no fourth option. 'Nobody rules' is also a choice, and the harbor will price it daily.`);
  return cur;
}

// ================= C. The rule after =================

/** An installed ruler's nature — what their reign pulls toward,
 *  every dawn, whether the Warden watches or not. Allies are read
 *  off who they ARE; children off the people the harbor raised. */
export const RULER_NATURE: Record<string, number> = {
  isolde: 55, anselm: 60, verity: 40, odessa: 25, tomas: 35, bram: 20,
  ana: 30, ines: 15, yara: 5, joren: 0, nessa: 10, pip: 20,
  mara: -10, sella: -20, kasper: -35, fen: -30, roan: -15, ivo: -25,
  corin: -40, lace: -45, harrow: -25, tammas: 10, rook: -5, vex: -70,
  cassian: -85,
};

export function childNature(child: { traits: string[]; turned: string }): number {
  let n = 0;
  if (child.turned === "protector") n += 30;
  if (child.turned === "grudge") n -= 35;
  if (child.turned === "settled") n -= 10;
  const t = child.traits.join(" ").toLowerCase();
  if (/kind|gentle|merciful|loyal|honest|bright/.test(t)) n += 15;
  if (/cruel|cold|ruthless|bitter|hungry|wild/.test(t)) n -= 20;
  if (/careful|patient|shrewd|proud/.test(t)) n -= 5;
  if (/lazy|content/.test(t)) n -= 10;
  return clamp(n, -85, 75);
}

export function driftLabel(drift: number): string {
  if (drift >= 55) return "a just reign — the harbor breathes easier and says so";
  if (drift >= 25) return "a decent reign — more fair than not, and visibly trying";
  if (drift >= -15) return "an ordinary reign — neither saint nor scandal, yet";
  if (drift >= -45) return "a rotting reign — favors for sale, doors closing to the poor";
  if (drift >= -70) return "a cruel reign — the harbor is learning to lower its voice again";
  return "a tyranny in everything but the stationery";
}

export function installRuler(s: GameState, kind: "warden" | "ally" | "child", id: string): R18Result {
  if (s.r18.govFallen === "") return done(s, "There is no empty chair. The government stands — bring it down first (exposure, collapse, the law, or the quiet vote), and then this question can be asked.");
  if (s.r18.regime) return done(s, `${s.r18.regime.rulerName} rules already. A harbor gets one government at a time; depose this one, or let it fall, before seating another.`);
  let regime: RegimeState;
  if (kind === "warden") {
    regime = {
      kind, rulerId: "warden", rulerName: s.wardenName || "The Warden",
      sinceDay: s.day, nature: clamp(s.karma, -100, 100), drift: clamp(s.karma, -100, 100),
      stability: 55, publicKarma: Math.round(s.r18.govPublicKarma), useMachinery: false,
      machineryUsed: 0, pendingEvent: "", pendingSince: 0, eventsResolved: 0, becameVillain: false,
    };
  } else if (kind === "ally") {
    if (!s.allies.includes(id as NpcId) || s.dead.includes(id as NpcId))
      return done(s, "Only a living, sworn ally can be seated. Allies are the two souls bound to you — the harbor will not accept a stranger's name for its government, and neither will the ally.");
    const nature = RULER_NATURE[id] ?? clamp((s.relationships[id as NpcId] ?? 0) / 2, -40, 40);
    regime = {
      kind, rulerId: id, rulerName: npcName(id),
      sinceDay: s.day, nature, drift: nature,
      stability: 55, publicKarma: 30, useMachinery: nature <= -30,
      machineryUsed: 0, pendingEvent: "", pendingSince: 0, eventsResolved: 0, becameVillain: false,
    };
  } else {
    const child = s.children.find((c) => c.id === id && c.alive && c.ageYears >= 16);
    if (!child) return done(s, "Only a grown, living child of your line can be seated — sixteen and their own person, with a name the harbor knows. The young cannot be handed a government; that is the one cruelty this harbor refuses to file under 'politics'.");
    const nature = childNature(child);
    regime = {
      kind, rulerId: id, rulerName: child.name || "Your child",
      sinceDay: s.day, nature, drift: nature,
      stability: 55, publicKarma: 30, useMachinery: false,
      machineryUsed: 0, pendingEvent: "", pendingSince: 0, eventsResolved: 0, becameVillain: false,
    };
  }
  let cur = withR18(s, { regime, interregnumDays: 0 });
  cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval + 5, 0, 100) } };
  const natureNote =
    regime.nature >= 40
      ? "Their nature is the harbor's luck: just by instinct, and stubborn about it."
      : regime.nature >= 0
        ? "Their nature is unremarkable, which in a ruler is a kind of mercy — events will decide what they become."
        : regime.nature >= -40
          ? "Their nature has a price list. You know it. The harbor will learn it."
          : "Their nature is the harbor's danger, and you have seated it anyway. History will ask you why. Have an answer ready that is not 'they were mine'.";
  cur = pushNews(cur, "A NEW GOVERNMENT IS SEATED",
    `The chair is filled: ${regime.rulerName} now holds the government of Vesskar — seated by the Warden's hand, under the bell, in daylight, which is already more legitimacy than the shadow ever permitted itself. It rules, as every government here has ruled, on karma: the scoring continues, the files remain, and the harbor's first question about any reign is the one it is already asking in the queues — whose number will the machinery serve now? ${natureNote}`,
    "plain", "warden");
  cur = addJournal(cur, "I seated a government",
    kind === "warden"
      ? "I took the chair myself. The Registry's clerks were waiting with the pen and the pleasant expressions of men who have served three regimes and expect to serve a fourth. The system runs on karma; it always will; the only question the harbor is asking is whether my public number and my true one will be the same number. That is now my problem, every dawn, in writing."
      : `I seated ${regime.rulerName}. Not a puppet — I know them too well to pretend otherwise, and the harbor knows them too. Their interests are theirs, their intentions are theirs, and their nature will pull the reign a degree at a time, dawn by dawn, whether I watch or not. If it rots, it will not be the chair's fault or the harbor's. It will be the choice I made today, ripening. I have been warned by the only person whose warnings I trust on this subject: me, just now, writing this.`);
  return done(cur, `Seated: ${regime.rulerName} holds the government of Vesskar. The reign begins at stability 55, approval rises with the novelty (+5), and the drift of it — toward justice or toward rot — belongs to ${kind === "warden" ? "your own karma, which is now the system's" : "their nature"} now. The Rule panel keeps the reign's book: its drift, its stability, its public karma, and the decisions it will bring you. Choose carefully was yesterday. Today is watching carefully.`);
}

/** Depose the ruler you made — by force of the Warden's own hand
 *  and standing. A failed deposition is a civil war in miniature. */
export function deposeRuler(s: GameState, rand: () => number = Math.random): R18Result {
  const reg = s.r18.regime;
  if (!reg) return done(s, "No regime stands to be deposed.");
  if (reg.kind === "warden") return done(s, "You cannot depose yourself in an afternoon. Abdication is a story ending, not a panel act — the reign you took ends when the story does, or when its stability does.");
  const strength = 55 + (100 - reg.stability) / 2 + (reg.becameVillain ? 18 : 0);
  if (wardenProwess(s) + rand() * 20 > strength) {
    let cur = withR18(s, { regime: null, interregnumDays: 0 });
    if (reg.kind === "ally") {
      cur = {
        ...cur,
        allies: cur.allies.filter((a) => a !== reg.rulerId),
        r14: { ...cur.r14, npcJailed: { ...cur.r14.npcJailed, [reg.rulerId]: s.day + 30 } },
      };
      cur = applyEffects(cur, { npcs: { [reg.rulerId]: -30 } as Record<string, number> }).state;
    } else {
      cur = {
        ...cur,
        children: cur.children.map((c) =>
          c.id === reg.rulerId ? { ...c, regard: clamp(c.regard - 40, -100, 100), movedOut: true } : c,
        ),
      };
    }
    cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval - 8, 0, 100) } };
    cur = pushNews(cur, "THE WARDEN UNMAKES A GOVERNMENT",
      `${reg.rulerName} is deposed — by the hand that seated them, in the open, before witnesses, which the harbor is calling either justice or the whole problem with Warden-made governments, depending on the queue. ${reg.kind === "ally" ? "The Salt Cells hold a former ruler tonight." : "The former ruler has left the Warden's house and the capital both."} The chair is empty again. It does not stay empty long, in Vesskar. It never has.`,
      "plain", "warden");
    return done(cur, `Deposed. ${reg.rulerName} is removed — ${reg.kind === "ally" ? "celled for thirty dawns, the alliance broken, their regard for you ash (−30)" : "exiled from your house, their regard for you ruined (−40)"} — and the harbor's approval of Warden-made governments falls with the spectacle (−8). The interregnum begins again. Seat someone better, or rule it yourself, or watch the streets price the vacancy.`);
  }
  let cur = applyEffects(s, { health: -12, heat: 8 }).state;
  cur = withR18(cur, {
    regime: cur.r18.regime ? { ...cur.r18.regime, stability: clamp(cur.r18.regime.stability + 10, 0, 100) } : null,
  });
  return done(cur, `The deposition FAILS — ${reg.rulerName}'s guard holds the chamber, the clerks hold their nerve, and you come out of it bleeding (−12 Health) and written down as a rebel against your own government (heat +8). Worse: a failed unmaking makes the made thing stronger (stability +10). The harbor is doing the arithmetic everyone does now: if the Warden cannot remove them, perhaps no one can. That is how answers become problems.`);
}

/** The machinery temptation, for a Warden who rules: keep the
 *  scoring running in your name, and your public karma is managed
 *  like theirs was. Refuse it, and the harbor sees your true
 *  number — whatever it is. */
export function setMachinery(s: GameState, on: boolean): R18Result {
  const reg = s.r18.regime;
  if (!reg || reg.kind !== "warden") return done(s, "The machinery answers to the ruler. Seat yourself, and the choice is yours; an installed ruler makes this choice by their own nature, and you will see it in the drift.");
  if (reg.useMachinery === on) return done(s, on ? "The clerks are already scoring in your name." : "The books are already honest. The clerks hate it, quietly, in excellent handwriting.");
  let cur = withR18(s, {
    regime: { ...reg, useMachinery: on, machineryUsed: reg.machineryUsed + (on ? 1 : 0) },
  });
  if (on) {
    cur = addJournal(cur, "I kept the machinery",
      "The Census clerks keep scoring — in my name now. My public number will be beautiful. My true one is whatever I actually do, and the gap between them will be exactly the size of the old government's lie, no smaller for being mine. I told myself it was for stability. They told themselves the same, in the same office, in the same handwriting. The hand does not change. I am watching mine.");
    return done(cur, "The machinery hums back to life — in YOUR name. Your public karma will be managed toward the beloved number (+62) whatever you do; your true karma remains whatever you earn. The clerks are visibly relieved. That relief should frighten you more than their fear did. Every dawn you rule with it on, the harbor's book keeps both numbers — and so does this one.");
  }
  cur = addJournal(cur, "I stopped the machinery",
    "The scoring stops. Whatever the harbor thinks of me now, it will think from my deeds alone — the Registry's pen is capped, and my public number is my true one, for better or worse, in the rain. The clerks looked at me the way priests look at a man who has declined a miracle. Perhaps I have. Miracles were the problem.");
  return done(cur, "Stopped. Your public karma is your true karma now — no clerks, no washing, no beloved number manufactured at dawn. If the harbor loves you, it will be for cause. If it doesn't — that will be for cause too, and you will see it coming, which the old government, in the end, did not.");
}

// ================= Governance events =================

export interface GovEventChoice {
  id: string;
  label: string;
  line: string;
  drift?: number;
  stability?: number;
  approval?: number;
  karma?: number;
  gold?: number;
  heat?: number;
  machinery?: boolean; // taking this choice turns the machinery on (or keeps it fed)
}

export interface GovEventDef {
  id: string;
  title: string;
  text: string;
  choices: GovEventChoice[];
}

export const GOV_EVENTS: GovEventDef[] = [
  {
    id: "grain_thin",
    title: "The granaries run thin",
    text: "The winter count is short and every district knows it by Friday. The reign's first hunger is never about grain; it is about whose queue the government feeds first, and who watches it choose.",
    choices: [
      { id: "open_stores", label: "Open the stores to all queues alike", line: "Costly, unglamorous, and remembered in every kitchen in the harbor.", drift: 4, approval: 6, gold: -40 },
      { id: "score_queues", label: "Feed by the Registry's scores", line: "The deserving first, as the files decide. Efficient. Legible. Chilling, once you say it aloud.", drift: -5, stability: 6, machinery: true },
      { id: "let_bid", label: "Let the districts bid for the grain", line: "The rich eat first and the treasury fills. The poor learn the reign's price list by heart.", drift: -3, approval: -5, gold: 30 },
    ],
  },
  {
    id: "watch_arrears",
    title: "The Watch wants its arrears",
    text: "Three months of back pay, owed by the old government, demanded of the new one by captains who kept the peace through the fall and would like that noticed in coin.",
    choices: [
      { id: "pay_watch", label: "Pay it in full", line: "The lanterns stay lit and the captains bow. Loyalty, purchased honestly.", stability: 8, gold: -35 },
      { id: "promise_watch", label: "Promise it by spring", line: "Governments run on promises. So do mutinies, eventually.", stability: -4, approval: 2 },
      { id: "purge_captains", label: "Purge the loudest captains", line: "The Watch learns the new reign's temper in one morning.", drift: -5, stability: 4, approval: -3 },
    ],
  },
  {
    id: "crier_draft",
    title: "The Crier has a draft",
    text: "A compositor shows the reign's court a proof of tomorrow's Crier: an honest, unflattering account of the government's first weeks. It has not run yet. That is the offer.",
    choices: [
      { id: "let_run", label: "Let it run", line: "A government that can be criticized in print is a new invention here. The harbor notices.", drift: 4, approval: -3, karma: 2 },
      { id: "buy_edition", label: "Buy the edition quietly", line: "Every copy, at the printer's price. The story becomes a rumor instead of a record.", approval: 3, gold: -25 },
      { id: "seize_press", label: "Seize the press for a week", line: "The old government's first instinct, in the new government's handwriting.", drift: -8, stability: 5, approval: -6 },
    ],
  },
  {
    id: "clerks_offer",
    title: "The Census clerks make their offer",
    text: "The Registry's senior clerks request an audience and make, in perfect unison, the offer they have made every ruler for thirty years: keep us scoring, and your number will never trouble you. Decline us, and you rule as you are — which, they note gently, no one has yet survived unchanged.",
    choices: [
      { id: "keep_scoring", label: "Keep them scoring", line: "The beloved number, maintained. The lie, inherited — with your name on the file now.", stability: 6, machinery: true },
      { id: "burn_books", label: "Burn the scoring books", line: "A bonfire on the Green that the harbor talks about for a generation. What replaces the scores, nobody knows. That is the point, and the terror.", drift: 5, approval: -2 },
      { id: "score_powerful", label: "Score only the powerful", line: "The files open upward: officials, factors, captains — and no one below the salt line. The clerks look almost interested.", drift: 1, stability: 3, machinery: true },
    ],
  },
  {
    id: "ledger_remnant",
    title: "The Ledger's remnant sends an envoy",
    text: "What is left of the Pale Ledger — and something always is — offers the new government a loan on kind terms, no security, no witnesses, and a smile that has ended three reigns.",
    choices: [
      { id: "take_loan", label: "Take the loan", line: "Sixty gold now. The book reopens with your government's name on the first page.", gold: 60, drift: -5 },
      { id: "refuse_loan", label: "Refuse, courteously, in writing", line: "The envoy bows like a man filing the refusal for later use.", drift: 3 },
      { id: "arrest_envoy", label: "Arrest the envoy for the old book's crimes", line: "Popular, theatrical, and legally creative.", stability: 3, approval: 2, heat: 4 },
    ],
  },
  {
    id: "temple_tithe",
    title: "The Temple asks its tithe",
    text: "The Bell Temple requests the customary tithe of the new order — grain, coin, and a public blessing exchanged on the Green, the way legitimacy has always been laundered here.",
    choices: [
      { id: "pay_tithe", label: "Pay it on the Green", line: "The bell rings approval over the new reign, and half the harbor hears it as a fact.", gold: -20, approval: 4 },
      { id: "refuse_tithe", label: "Refuse — the new order tithes to no one", line: "The Temple's silence afterward is extremely grammatical.", approval: -3, drift: 2 },
      { id: "tithe_vault", label: "Pay it from the Registry's seized vault", line: "The shadow's own gold, blessed by the bell. Everyone involved pretends not to enjoy this.", gold: 25, drift: -3 },
    ],
  },
  {
    id: "dock_petition",
    title: "The Dock Crews petition for night lanterns",
    text: "The Veil Steps and the dock rows want their lanterns back — the ones the old government lit for the scored and deserving. The petition is polite. The crews behind it are not, entirely.",
    choices: [
      { id: "fund_lanterns", label: "Fund lanterns for every lane", line: "Light, un-scored, for anyone walking home. The harbor did not know it could ask for this.", gold: -25, approval: 5, drift: 2 },
      { id: "defer_lanterns", label: "Defer it to next season's budget", line: "The lanes stay dark one more season. Petitions curdle at a known rate.", approval: -2 },
      { id: "score_lanterns", label: "Light the deserving lanes first", line: "By the files. The dark lanes learn their scores by the light of the lit ones.", stability: 4, drift: -4, machinery: true },
    ],
  },
  {
    id: "succession_whisper",
    title: "A clerk asks who follows",
    text: "It is asked innocently, in a corridor, by a clerk with a form that has a blank line on it: in the event of the ruler's death or fall, who succeeds? The old government never answered this question in thirty years. The blank line is why.",
    choices: [
      { id: "name_heir", label: "Name a successor, publicly", line: "The harbor exhales. Continuity is a policy; surprise is a tax.", stability: 6, drift: 1 },
      { id: "refuse_question", label: "Refuse the question", line: "The blank line stays blank, and everyone with ambitions begins, quietly, to pencil.", stability: -3 },
      { id: "blank_page", label: "Leave the page blank — on purpose, in ink", line: "A small, cold joke at the expense of every ruler who ever left the line blank. The clerks do not laugh. They remember.", drift: -2, approval: 2 },
    ],
  },
];

export const govEventById = (id: string) => GOV_EVENTS.find((e) => e.id === id);

export function resolveGovEvent(s: GameState, choiceId: string): R18Result {
  const reg = s.r18.regime;
  if (!reg || !reg.pendingEvent) return done(s, "No governance question is waiting. The reign's crises keep office hours; the next will arrive with a dawn.");
  const ev = govEventById(reg.pendingEvent);
  if (!ev) return done(withR18(s, { regime: { ...reg, pendingEvent: "" } }), "The question dissolved before it was answered — clerks misfile even revolutions.");
  const choice = ev.choices.find((c) => c.id === choiceId);
  if (!choice) return done(s, "That is not one of the answers on the form.");
  if ((choice.gold ?? 0) < 0 && s.gold < -(choice.gold ?? 0))
    return done(s, `The treasury (your own purse stands behind this government: ${s.gold} gold) cannot carry that answer. Choose a cheaper one, or earn the difference first.`);
  let cur = applyEffects(s, {
    karma: choice.karma ?? 0,
    gold: choice.gold ?? 0,
    heat: choice.heat ?? 0,
  }).state;
  const next: RegimeState = {
    ...reg,
    pendingEvent: "",
    eventsResolved: reg.eventsResolved + 1,
    drift: clamp(reg.drift + (choice.drift ?? 0), -100, 100),
    stability: clamp(reg.stability + (choice.stability ?? 0), 0, 100),
    useMachinery: choice.machinery ? true : reg.useMachinery,
    machineryUsed: reg.machineryUsed + (choice.machinery ? 1 : 0),
  };
  cur = withR18(cur, { regime: next });
  cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval + (choice.approval ?? 0), 0, 100) } };
  return done(cur, `${ev.title} — decided: ${choice.line} The reign's book now reads: drift ${Math.round(next.drift)} (${driftLabel(next.drift)}), stability ${Math.round(next.stability)}, approval ${Math.round(cur.r17.approval)}. ${next.useMachinery && choice.machinery ? "And somewhere below the chamber, a clerk uncaps the Registry's pen. The machinery is fed. It always notes who fed it." : ""}`);
}

// ================= D. Discovery, and his way back =================

/** His life, assembled from paper — stage three of the hunt.
 *  Rendered only once the Warden has earned it: discovery, six
 *  facts, and the two that carry his blood and his hand. */
export const CASSIAN_LIFE_STORY: string[] = [
  "His great-grandfather is the Founder. Elias Wren was elected the harbor's first President on a promise of honest books, and he built the Karma Census to do plain good: to deter crime, to apportion grain and mercy where they were deserved, and — his charter's last page, in his own hand — to score the deed and never damn the man. He died in his sleep before the work was a year old, earlier than any healthy man should, of a cause the certificate calls his heart and no document anywhere explains. His son Edmund inherited the office. What Edmund did with the inheritance is the harbor's whole modern history: he cut the last page out of his father's charter, rebuilt the Census in secret into the Registry — every citizen scored, steered, and filed — ruled the visible government for years on the strength of it, then retired from the visible government and built the shadow one in its back rooms: the Quiet Ward's war experiments, the judges' leashes, the deeper grip on the score itself, because whoever controls karma controls what the harbor believes is right and what it believes is wrong.",
  "Cassian Wren was raised inside that house — taught its hand at his father's desk until his writing could not be told from Edmund's, sent at seventeen through the Fever Winter with soup in his hands and his father's private list in his head, witness at fourteen burials of people the files had already finished with. He grew up believing two things about his father: that Edmund had bent a good machine into a leash — and a thing colder, which the paper in this file approaches from three directions and never once states: that the Founder's early, unexplained death in his sleep was not the heart's failure the certificate claims. Cassian believed it all his life. He could never prove it. By the time he held anything like evidence, everyone who could have answered for that night was dead — including, in the end, his father, who died in his work among the Ward's own machinery, with the question still open. A suspicion with both principals in the ground is not a case. It is a haunting with paperwork, and it is the engine of the man's whole life.",
  "When Edmund died, the information and the inheritance were to pass to the son entire: the files, the secrets, the seat behind the Council, the houses, the gold. Cassian took the information — every file, every secret, thirty years of the shadow's gathered knowledge — and refused the inheritance in a single written sentence: 'I take the knowledge. The rest can keep his name, and drown with it.' The file is careful to record what he would not: in nineteen years he has never burned the Ward's files, never freed a single scored soul, never once spent the secrets on anyone's liberty. He spent them on position — patiently, courteously, and entirely for himself. He has lived since as the most dangerous kind of man in Vesskar: one who knows everything the government most needs forgotten, owes it nothing, and cannot be bought with anything it owns. The government would kill him tomorrow if it could — not silence, kill; he knows what no one else alive knows, and dead men file no exposures. It cannot — not openly. His blood is the Founder's, his name is on the harbor's founding paper, and a Founder's great-grandson found dead or disappeared would turn every curious eye in the harbor toward the one address that cannot afford curious eyes. So the two sides sit in the standstill: he does not move against them in the open, they do not move against him at all, and both sides quietly hunt for a deniable way to move first — while he, alone of the two, is in no hurry at all. A man waiting to be handed a crown can afford patience. That is the harbor the Warden was born into. The standstill is the shape of its sky.",
];

/** HIS TRUE INTENTIONS — stage four, the whole of him, and the
 *  end of the hunt. Specific, checkable against every clue, and
 *  consistent with the government's keystone: he did not corrupt
 *  the system. He authored it, as grief, and maintains it as law. */
export const CASSIAN_TRUE_INTENTION: string[] = [
  "His goal is not the chair, the Ledger, or a ministry. It is the THRONE — all of it, in the open, forever. Cassian Wren intends to bring the government down and be crowned what no Warden, Creditor, or Council has ever been: absolute monarch of Vesskar, whose word is the harbor's law regardless of any score — what he says goes, and the karma system survives his coronation for exactly one purpose, the purpose his father built it for and lacked the stomach to finish: a scored people kneel politely, and grade their own obedience. Understand the refusal now, because the file finally does: he did not reject his father's inheritance out of conscience. He rejected it because inheriting a shadow empire is a servant's portion. Edmund ruled from behind a curtain and died at a desk; the son finds the curtain contemptible. He took the information — the one weapon that can clear his road — and left the furniture, because he does not want to inherit the harbor. He wants to be handed it, or take it, in daylight, with his name on the proclamation.",
  "His motivation is not grievance dressed as ambition; the file is worse than that, and plainer. He is evil the way deep water is wet: by nature, all the way down, and the warmth is a performance he has simply never had to stop performing. The lineage explains his position, his knowledge, his protection — it excuses nothing, and the file does not pretend otherwise. He believes his father killed the Founder for the Census — and what he holds against Edmund, read coldly, is not the killing. It is the smallness: a man who (he believes) murdered a president for a machine, and then spent the machine on steering grain queues and hiding in back rooms, when the same machine, in bolder hands, could have made him a king in his first year. Cassian learned the family lesson whole: take everything, apologize in excellent manners, and never, ever rule from the shadows when the light is unguarded. His courtesy is real the way a blade's shine is real. It is not the opposite of the edge. It is how the edge announces itself politely.",
  "And the standstill is his ladder, and you are its next rung. He cannot push the government over himself — a Founder's heir caught pushing becomes a usurper, and usurpers get coalitions. He needs the harbor to do the pushing: a Warden to expose the shadow, break its legitimacy, empty the chair — and then, in the frightened quiet after, the one credible successor in Vesskar steps forward: the Founder's own blood, the man who 'warned us all along', holding the file that proves everyone else's guilt and none of his own, because his deeds are never his — proxies carry them, and his karma, public and ledger alike, stays laundered clean. That is why the truths come priced in secrets. That is why your investigation has been allowed to live. Every stage of your hunt that weakens the government is a stair he built for you to climb toward his coronation — unless, Warden, the last stage is the one where you read the architect's name on the staircase, and choose not to climb. He knows that risk exists. It is the only one he has ever found interesting.",
];

/** The hunt's stage, computed from the record — faint leads,
 *  verified evidence, the life story, the intentions. Every stage
 *  is gated by real proof; nothing here is a cutscene. */
export function huntStage(s: GameState): 0 | 1 | 2 | 3 | 4 {
  if (s.r18.intentionsKnown) return 4;
  if (s.r18.lifeStoryKnown) return 3;
  const clues = s.shadow.clues.length;
  const verified = s.r16.verifiedClues.length;
  if (clues >= 3 || verified >= 2 || proofScore(s) >= 3) return 2;
  if (clues >= 1 || s.r18.leads.length > 0 || s.r16.falseLeads.length > 0) return 1;
  return 0;
}

export function lifeStoryReady(s: GameState): boolean {
  return (
    cassianDiscovered(s) &&
    s.shadow.clues.length >= 6 &&
    s.shadow.clues.includes("kell_blood") &&
    s.shadow.clues.includes("copyist_hand")
  );
}

export function intentionsMissing(s: GameState): string[] {
  const missing: string[] = [];
  if (!s.r18.lifeStoryKnown) missing.push("his life story, assembled (stage three of the hunt)");
  if (!s.r17.factsKnown.includes("cassian_census_hand"))
    missing.push("the Exposure's piece — the proof that the hand writing in the Registry's margins is his: he works his father's machine from the files he took (the government's fall and the hunt are the same story; expose the shadow government)");
  if (!s.r17.patternSeen) missing.push("the pattern of his kills, seen whole (three traced deaths, read together)");
  if (s.shadow.clues.length < 8) missing.push(`eight hard facts in the shadow file (you hold ${s.shadow.clues.length})`);
  return missing;
}

/** Stage four: assemble the whole truth, on paper, in order. */
export function assembleTheTruth(s: GameState): R18Result {
  if (s.r18.intentionsKnown) return done(s, "Known. The whole of him is in your file now — the goal, the motive, and the standstill you were born into the middle of. What remains is not discovery. What remains is decision.");
  const missing = intentionsMissing(s);
  if (missing.length > 0)
    return done(s, `The whole truth is not assemblable yet. Still missing: ${missing.join("; ")}. None of it is hidden behind luck: every piece is paper, and paper in this harbor can be found, verified, and held. That is the difference between a hunt and a haunting.`);
  let cur = withR18(s, { intentionsKnown: true });
  cur = { ...cur, flags: cur.flags.includes("cassian_truth_known") ? cur.flags : [...cur.flags, "cassian_truth_known"] };
  cur = applyEffects(cur, { reputation: 3 }).state;
  cur = addJournal(cur, "The whole of him",
    "I know what he wants now, and it is not stranger than a throne — it IS the throne, the whole of it, in daylight, absolute: the government brought down, and himself crowned over the harbor with a say no score can overrule. The refusal was never conscience. He did not want his father's shadow empire; he wants the thing itself, enthroned, with his great-grandfather's founding blood as the legitimacy and his father's machine as the kneeling lesson. And I know the engine under the courtesy: he is evil the way the river is wet — the warmth is a performance, all the way down, and the one true grievance in him is that his father (who he believes killed the Founder for the Census, in his sleep, unprovably, with everyone who could have answered now dead) used a murder's winnings on steering grain queues instead of taking the crown in his first year. Smallness. That is the unforgivable sin in that house. And I know the last piece, the one with my name in it: my hunt is his staircase. Every stage that weakens the government climbs toward his coronation, and he has let it live because he needs the harbor to push — and needs a Warden's hands to be the ones seen pushing. Whatever I do next, I do it as the only person alive who has read the whole file. He made sure of that too. Of course he did.");
  return done(cur, "ASSEMBLED — the whole truth, in order, on paper: the goal (the government down, himself absolute monarch over the harbor, the score kept as a kneeling lesson), the motive (ambition entire, in a nature that was never anything else — the lineage explains his position, never excuses him), and the standstill — with you, Warden, as the staircase both sides have been building toward different landings. This is stage four of the hunt, and its end: there is nothing behind this door. The harbor's deepest secret was a man who wants to be its king, and you have finished reading him. What breaks next — and who it breaks for — is the endgame now.");
}

/** Burn one of his comeback plays in public: a play made in the
 *  open is evidence, and evidence is the register he cannot
 *  manipulate. */
export function exposeComeback(s: GameState): R18Result {
  if (!cassianDiscovered(s)) return done(s, "There is nothing to expose. There is barely a rumor to hold. (The hunt comes first — the name is earned, not announced.)");
  const moves = s.r18.comebackMoves;
  if (moves.length === 0) return done(s, "He has made no recovery play you can prove — yet. Since the name surfaced he has been patient, which is itself the strategy: patience first, then the scapegoats, the charity, the turned witnesses. When a play lands in your book, it can be burned. Paper waits.");
  if (gate(s, "expose_comeback")) return done(s, "One burning a dawn. Exposure is a detonation; spaced, it is a campaign.");
  const latest = moves[moves.length - 1]!;
  let cur = stamp(s, "expose_comeback");
  cur = withR18(cur, {
    comebackMoves: moves.slice(0, -1),
    comebacksExposed: cur.r18.comebacksExposed + 1,
    cassianStanding: clamp(cur.r18.cassianStanding - 15, 0, 100),
  });
  // Burn his recovery twice and he knows exactly whose hand holds
  // the match — being given away, personally, by name. The rage
  // that naming him bought can reignite on a known hand.
  if (cur.r18.comebacksExposed >= 2 && cur.r18.rageMode === "")
    cur = beginExposureRage(cur);
  cur = applyEffects(cur, { reputation: 3 }).state;
  const kinds: Record<string, string> = {
    scapegoat: "the scapegoat he fed the harbor — a clerk ruined for a Registry abuse the clerk only ever typed",
    charity: "the charity theater — soup and coin distributed with a photographer's instinct for the light",
    witness: "the turned witness — a testimony that changed its shape between the writing and the reading",
    frame: "the frame he built around you — the convenient evidence, the too-tidy trail",
  };
  cur = pushNews(cur, "THE RECOVERY, EXAMINED",
    `The Crier prints the anatomy of a rehabilitation: ${kinds[latest.kind] ?? "one of his quiet arrangements"}, laid out with dates. The harbor does not conclude that the quiet man is wicked — the harbor is not there yet, and may never be. It concludes something he finds far more expensive: that his kindnesses have an author, and the author has interests. Standing is a currency. His has been devalued in print (−15).`,
    "for", "warden");
  return done(cur, `Burned in print: ${kinds[latest.kind] ?? "his play"}, with dates. His standing falls (−15, now ${Math.round(cur.r18.cassianStanding)}). This is the rhythm of fighting him after the name: he recovers by plays, plays leave paper, paper burns. He knows the rhythm too. Expect it to cost more each time — and expect him, eventually, to stop recovering and start spending.`);
}

/** THE FINAL RECKONING — available only when the whole truth is
 *  known and his recovered standing has been burned back down:
 *  end the succession on the record, in daylight, for good. */
export function finalReckoning(s: GameState): R18Result {
  if (s.r16.cassianDone !== "") return done(s, "His file is closed, in the manner you chose. There is no second ending for a man like that; he would have insisted on it.");
  if (!s.r18.intentionsKnown)
    return done(s, "Not yet. A reckoning requires the whole truth — his goal, his motive, and the standstill's whole shape — assembled and proven (stage four of the hunt). Anything less and you are not ending the standstill; you are being fitted as its door, which is what both sides have wanted from every Warden before you.");
  if (s.r18.cassianStanding > 45)
    return done(s, `His standing stands at ${Math.round(s.r18.cassianStanding)} — too recovered. A harbor that trusts him again will not hold a reckoning against him; it will hold one against YOU. Burn his recovery first: expose his comeback plays as they land in your book, until his standing is 45 or under and the harbor is ready to read the file whole.`);
  let cur: GameState = { ...s, r16: { ...s.r16, cassianDone: "reckoned" } };
  cur = { ...cur, flags: cur.flags.includes("cassian_reckoned") ? cur.flags : [...cur.flags, "cassian_reckoned"] };
  cur = applyEffects(cur, { reputation: 6, factions: { ledger: -8 } }).state;
  cur = pushNews(cur, "THE STANDSTILL, ENDED IN DAYLIGHT",
    "It was not a duel and it was not a raid. It was a reading — the whole file, in the Council's chamber (or what the fall left of it), with the succession page laid open and the name on it read aloud by the clerk: Cassian Wren, the shadow founder's son and heir-in-knowledge, the man who holds the government's deepest secrets and has held the harbor's sky in a nineteen-year standstill. The quiet man listened with his hands folded, the way he has listened to a lifetime of other people's endings. Then the harbor did the thing the standstill existed to prevent: it decided about him, in the open, with the paper on the table — and the decision was that no man holds the harbor's secrets as a private inheritance, not even the Founder's blood, not even in a good cause. He was courteous to the end of the reading. Witnesses say he looked, for the first time anyone can prove, relieved.",
    "for", "cassian");
  cur = addJournal(cur, "The standstill, ended",
    "I ended it the only way it could be ended: not by out-fighting the weather, but by reading it aloud until it was a man in a room, with a file, facing a harbor that had finally read the file too. He offered me a ministry, at the end — of course he did; a monarch being read out of his future still tries to staff it, and a ministry from his hand is a door with my name fitted to it. What I answered is written in the harbor's book now, not his father's and not his. The throne he spent nineteen years of patience approaching stays empty of him, in daylight, from today. He is not dead and he is not celled. He is something he has never been in his adult life: finished, and known, and ordinary-sized. It is the cruelest sentence this harbor owns, and I sentence him to it with a clear conscience and both eyes open.");
  return done(cur, "THE RECKONING HOLDS. The whole file, read in the open — goal, motive, and the standstill itself — and the harbor decides about him in daylight, which is the one court he spent his whole life avoiding. He is finished as weather: known, answered, and ordinary-sized, his secrets' future now the harbor's public argument. (His other endings — the blade, the life arrest, the exposure, the bargain — remain in their panels for Wardens who close the file differently. This one required the whole truth, and a standing burned low, and it is the only one he ever feared.)");
}

// ================= D2. The standstill =================

/** THE STANDSTILL — the shape of the harbor's sky since the shadow
 *  founder died. He holds the government's deepest secrets entire:
 *  the one asset it cannot replace, the one witness it cannot
 *  afford. The government wants him DEAD — he knows what no one
 *  else alive knows, and dead men file no exposures. But he is the
 *  Founder's great-grandson, his name is on the founding paper, and
 *  a Founder's blood found dead or disappeared would turn every
 *  curious eye in the harbor toward the one address that cannot
 *  afford curious eyes. So neither side moves in the open — he does
 *  not spend the file, they do not reach for him — and both sides
 *  quietly hunt for a deniable way to move first. A Warden is
 *  exactly the kind of door both sides are looking for. */
export function standstillActive(s: GameState): boolean {
  return (
    s.r16.cassianDone === "" &&
    !s.dead.includes("cassian" as NpcId) &&
    s.r18.govFallen === "" &&
    !s.flags.includes("standstill_broken")
  );
}

/** Broker the government's deniable door: hand the Council a way
 *  to reach him that carries no government's name — a cut-out, a
 *  contractor, an accident with paperwork. It takes real paper on
 *  him to sell: the Council does not buy doors from Wardens who are
 *  guessing. Breaking the standstill this way is a choice with a
 *  side, and the harbor will price it. */
export function offerDeniableDoor(s: GameState): R18Result {
  if (s.r16.cassianDone !== "" || s.dead.includes("cassian" as NpcId))
    return done(s, "His file is closed. The standstill is a history question now.");
  if (s.r18.govFallen !== "")
    return done(s, "The government has fallen. The standstill died with it — there is no Council left to sell a door to, and the man himself is now simply a man with a file, in a harbor arguing about both.");
  if (s.flags.includes("standstill_broken"))
    return done(s, "The standstill is already broken — by your hand, through this door. What moves now moves on its own calendar; watch the dawns.");
  const paper = proofScore(s) >= 3 || heldEvidence(s, "shadow").length >= 1 || s.r18.karmaPaper >= 1;
  if (!paper)
    return done(s, "The Council does not buy doors from Wardens who are guessing. To broker this, you need real paper: proof 3 against the quiet man, a piece of shadow evidence in your locker, or a page of the karma ledgers. Paper first. Treason second. That is the harbor's order of operations.");
  let cur = stamp(s, "standstill_move");
  cur = { ...cur, flags: [...cur.flags, "standstill_broken"] };
  cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval - 4, 0, 100) } };
  if (cur.r18.discovered)
    cur = withR18(cur, { cassianStanding: clamp(cur.r18.cassianStanding - 10, 0, 100) });
  cur = addJournal(cur, "I sold the government a door",
    "It was not signed, because doors like this are never signed. A name that is not the Council's, a contractor who is not on any roster, a route to a quiet man that arrives wearing an accident's coat. The Council's gratitude is the coldest currency I have ever held: approval spent, not gained — the harbor can smell a government moving even when it cannot see one (approval −4). Within two dawns the door will be walked through. If he has been warned, it will close on air, and he will know a door was sold. If he has not, it will cost him a piece of himself — and he will know that too. Either way, the standstill that has held this harbor's sky for nineteen years is broken, and my hand is on the break. His father built a world where that made me powerful. His great-grandfather built one where it makes me answerable. I am trying to live in the second one.");
  return done(cur, "BROKERED. Somewhere above the Counting-House, a door that does not exist has been sold to a government that cannot knock: within two dawns, its cut-outs will move against the quiet man wearing an accident's coat. The harbor smells a government moving (approval −4) without seeing one — which is the entire product. If he has been warned, the net closes on air and he vanishes for a season. If not, it costs him — standing, a cut-out, a piece of his safety — and he learns the standstill is over. Either way: you have picked a side in the harbor's oldest cold war, and both sides keep receipts.");
}

/** Warn him the net is moving. Only a Warden who has earned the
 *  name can warn the man — and a warning from you is worth more to
 *  him than gold: it is the standstill's other side, choosing him. */
export function warnTheQuietMan(s: GameState): R18Result {
  if (!cassianDiscovered(s))
    return done(s, "Warn whom? There is no name in your book to warn — only weather, and weather does not take messages. Earn the name first (the Investigation panel keeps the hunt).");
  if (s.r16.cassianDone !== "" || s.dead.includes("cassian" as NpcId))
    return done(s, "His file is closed. Warnings are for the living and the unended.");
  if (s.flags.includes("standstill_warned"))
    return done(s, "He has your warning already. Men like him do not need to be told twice; they need to be told once, by someone whose telling costs them something. It cost you. He knows the price list better than you do.");
  let cur = { ...s, flags: [...s.flags, "standstill_warned"] };
  cur = {
    ...cur,
    r17: { ...cur.r17, cassianTrust: clamp(cur.r17.cassianTrust + 15, 0, 100) },
  };
  cur = addJournal(cur, "I warned the weather",
    "I told him the shape of it — not the names, because I do not have the names, but the shape: a door sold, cut-outs moving, an accident being tailored. He listened the way he listens to everything, like a man reading a letter he wrote himself. Then he thanked me — not warmly, not coldly: accurately. 'You understand,' he said, 'that you have now spent something with both sides.' I do. That is what a warning is, in this harbor: a coin that buys trust in one house and suspicion in the other, and cannot be unspent in either. His trust in me stands higher for it. So does the government's eventual arithmetic about me, when it learns — and it will learn — whose side my courtesy was on.");
  return done(cur, "WARNED. He receives it the way he receives everything — like a deposit in a bank that has never been robbed — and his trust in you rises (+15) by exactly the weight of what the warning cost you. If the government's deniable door is walked through now, it will close on air: a warned man of his craft does not keep appointments with accidents. You have picked the standstill's other side. Both sides keep receipts about that, too.");
}

// ================= D3. The laundering, attribution, and the rage =================

/** THE LAUNDERING LAW. His own karma — the public number, and even
 *  the true ledger's — stays clean because his deeds are never his:
 *  proxies carry them. A manipulated ally betrays, a turned witness
 *  lies, a debtor's hand does the holding — and the karma book,
 *  which can only score what it can attribute, scores the proxy.
 *  An unattributed proxy deed moves his number by exactly nothing.
 *  ATTRIBUTION is the counter-weapon: prove the chain — his
 *  courtesy, his secret spent, his intermediary, the deed — on
 *  paper, in order, and the deed re-files under HIS name, and his
 *  karma falls the way anyone's falls. This is also the true
 *  mechanics of his discovery crash: the pattern, attributed, is
 *  what the harbor cannot un-read. His comeback, symmetrically,
 *  includes re-laundering: conspicuous good done by other hands in
 *  his name, raising the number his hands never touched. */
export function launderedDeedDelta(attributed: boolean): number {
  return attributed ? -22 : 0;
}

/** Prove one manipulation chain against him, on paper. Each proven
 *  chain re-files a proxy's deed under his name: his public karma
 *  falls by the deed's true weight, and his standing pays for the
 *  reading. This is the only lever that moves his karma downward —
 *  which is precisely why he fears paper more than knives. */
export function attributeChain(s: GameState): R18Result {
  if (!cassianDiscovered(s))
    return done(s, "Attribute a chain to whom? There is no name in your book yet — only weather, and weather holds no chains. Earn the name first (the Investigation panel keeps the hunt).");
  if (s.r16.cassianDone !== "" || s.dead.includes("cassian" as NpcId))
    return done(s, "His file is closed. The chains that remain are history's problem now.");
  if (gate(s, "attribute_chain")) return done(s, "One chain a dawn. Attribution is clerks' work: paper, order, witnesses — it does not hurry, and hurried paper is how chains break in the reading.");
  const provable =
    s.r17.patternSeen || s.r18.comebackMoves.length >= 1 || proofScore(s) >= 5 || s.r17.cassianKills.length >= 1;
  if (!provable)
    return done(s, "You have no chain to prove yet. A chain needs links: his kills' pattern seen whole, a recovery play recorded in your book, a claim contradicted on paper, or proof 5 in the shadow file. Deeds done by other hands are just deeds — until the paper connects the hands to the courtesy that moved them.");
  let cur = stamp(s, "attribute_chain");
  cur = withR18(cur, {
    attributedChains: cur.r18.attributedChains + 1,
    cassianPublicKarma: clamp(cur.r18.cassianPublicKarma + launderedDeedDelta(true), -100, 100),
    cassianStanding: clamp(cur.r18.cassianStanding - 8, 0, 100),
  });
  cur = applyEffects(cur, { reputation: 2 }).state;
  cur = pushNews(cur, "THE CHAIN, READ ALOUD",
    "The Crier prints a diagram, which is a new kind of weapon: a courtesy at a tea table, a secret changing hands, an intermediary's errand, and at the end of the drawn line a deed the harbor had filed under another name entirely — re-filed now, in the reading, under the name at the chain's start. The quiet man's public karma falls by the deed's full weight (−22), the way any man's falls when the book can finally see his hands. His are simply the last hands in Vesskar the book learned to see. That is the whole of his magic, and it is paper-soluble.",
    "for", "cassian");
  cur = addJournal(cur, "A chain, attributed",
    `Chain number ${cur.r18.attributedChains}, proven in order: the courtesy, the coin of a secret spent, the intermediary, the deed. This is how you fight a man whose karma never moves — you move it yourself, by attribution, one chain at a time. His public number fell by the deed's whole weight, and his standing paid for the reading (−8). He will re-launder: other hands will do conspicuous good in his name, and the number will creep back like a tide. Tides can be charted. So can he. That is the difference between us, in the end: I keep the receipts in the open, where clerks can read them. He keeps his in people, who can be turned, terrified, or — the harbor's oldest verb — read.`);
  return done(cur, `ATTRIBUTED — chain ${cur.r18.attributedChains}, proven on paper: his public karma falls by the deed's true weight (−22, now ${Math.round(cur.r18.cassianPublicKarma)}), because the karma book can finally file the deed under the hands that authored it. His standing pays for the reading (−8, now ${Math.round(cur.r18.cassianStanding)}). Expect re-laundering: proxies will do visible good in his name and the number will creep back. Attribute faster than he launders, and the harbor's cleanest man becomes its dirtiest file. That is the war, stated plainly.`);
}

export type RageMode = "kidnap" | "kill" | "quiet";

/** THE EXPOSURE RAGE — the price of naming him. He despises being
 *  given away above everything in his arithmetic; it is the one
 *  act his patience does not cover. When the name surfaces — or
 *  when a specific person's hand in giving him away becomes clear
 *  to him — the patient operator goes off-pattern, and which of
 *  the three doors the rage takes is genuinely uncertain: weighted
 *  by his position (a cornered man kills), by his losses, and by
 *  how he was exposed (a public printing makes it personal, and
 *  personal means somebody gets taken). Rule-bound underneath —
 *  the same timing and evidence law as everyone — but the PLAYER
 *  cannot know which door. That uncertainty is the design: dread,
 *  honestly randomized, never scripted. */
export function pickRageMode(s: GameState, rand: () => number = Math.random): RageMode {
  let kidnap = 35;
  let kill = 30;
  let quiet = 35;
  if (s.r18.cassianStanding <= 35) {
    kill += 25; // cornered: the knife gets likelier
    quiet -= 10;
  }
  if (s.r17.exposed) kidnap += 15; // given away in print: somebody gets taken
  if (s.r18.attributedChains >= 2) kill += 10; // proven chains make it mortal
  const total = kidnap + kill + quiet;
  const roll = rand() * total;
  if (roll < kidnap) return "kidnap";
  if (roll < kidnap + kill) return "kill";
  return "quiet";
}

function rageTargetPick(s: GameState, forKill: boolean): string {
  if (s.partnerId && !s.dead.includes(s.partnerId as NpcId)) return s.partnerId;
  const ally = s.allies.find((a) => !s.dead.includes(a));
  if (ally) return ally;
  if (!forKill) {
    const kid = s.children.find((c) => c.alive && c.ageYears >= 16);
    if (kid) return `child:${kid.id}`;
  }
  const liked = CAST.find(
    (c) => c.id !== "cassian" && !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) >= 40,
  );
  return liked ? liked.id : "";
}

export function rageTargetName(s: GameState): string {
  const t = s.r18.rageTarget;
  if (!t) return "";
  if (t.startsWith("child:")) {
    const kid = s.children.find((c) => c.id === t.slice(6));
    return kid ? kid.name : "your child";
  }
  return npcName(t);
}

/** The rage begins. Called the dawn discovery is written down, and
 *  again if he later learns exactly whose hand gave him away. */
export function beginExposureRage(s: GameState, rand: () => number = Math.random): GameState {
  if (s.r18.rageMode !== "" || s.r16.cassianDone !== "" || s.dead.includes("cassian" as NpcId))
    return s;
  let mode = pickRageMode(s, rand);
  let cur = withR18(s, {
    rageMode: mode,
    rageUntil: s.day + (mode === "quiet" ? 6 : 2),
    rageTarget: "",
  });
  if (mode === "kidnap") {
    const target = rageTargetPick(cur, false);
    if (!target) {
      mode = "kill";
      cur = withR18(cur, { rageMode: "kill", rageUntil: cur.day + 2 });
    } else {
      cur = withR18(cur, { rageTarget: target });
      if (cur.allies.includes(target as NpcId)) {
        cur = { ...cur, allies: cur.allies.filter((a) => a !== target) };
        cur = { ...cur, flags: [...cur.flags, `rage_wasally_${target}`] };
      }
      cur = { ...cur, flags: [...cur.flags, `rage_taken_${target}`] };
    }
  }
  if (mode === "kill") {
    const target = rageTargetPick(cur, true);
    if (!target) {
      cur = withR18(cur, { rageMode: "quiet", rageUntil: cur.day + 6 });
      mode = "quiet";
    } else {
      cur = withR18(cur, { rageTarget: target });
    }
  }
  if (mode === "quiet") {
    cur = {
      ...cur,
      r17: {
        ...cur.r17,
        govDay: {
          ...cur.r17.govDay,
          cassian_gone_until: Math.max(cur.r17.govDay["cassian_gone_until"] ?? 0, cur.day + 6),
        },
      },
    };
  }
  return cur;
}

/** Free the taken. A rescue is an operation, not a button: his
 *  people hold them somewhere quiet, and quiet places have doors
 *  that open to prowess or do not open at all. Failure costs blood
 *  and a dawn; the captive stays taken. */
export function rescueTheTaken(s: GameState, rand: () => number = Math.random): R18Result {
  if (s.r18.rageMode !== "kidnap" || !s.r18.rageTarget)
    return done(s, "No one is being held — not by him, not tonight. If that changes, it will change the way his things always change: quietly, and at the worst hour.");
  if (gate(s, "rage_rescue")) return done(s, "One attempt a dawn. A failed rescue teaches the holders to move the captive and change the locks; patience is the second key.");
  const name = rageTargetName(s);
  const target = s.r18.rageTarget;
  let cur = stamp(s, "rage_rescue");
  const atk = wardenProwess(cur) + rand() * 20;
  const def = 58 + rand() * 15;
  if (atk > def) {
    cur = withR18(cur, { rageMode: "", rageUntil: 0, rageTarget: "" });
    cur = {
      ...cur,
      flags: cur.flags.filter((f) => f !== `rage_taken_${target}` && f !== `rage_wasally_${target}`),
    };
    if (s.flags.includes(`rage_wasally_${target}`) && !cur.allies.includes(target as NpcId) && cur.allies.length < 2)
      cur = { ...cur, allies: [...cur.allies, target as NpcId] };
    cur = applyEffects(cur, { reputation: 3 }).state;
    cur = pushNews(cur, "THE TAKEN, BROUGHT HOME",
      `${name} is home — brought out of a quiet house in the Veil Steps by the Warden's own hand, in the small hours, through a door that will not be used again. The harbor is doing the arithmetic it now does about everything: the quiet man took a person the Warden loves, and the Warden went and took them back, and both of those facts are now in the book where anyone can read them. He has learned the price of this particular door. So has everyone watching, which was rather the point of leaving it open.`,
      "for", "warden");
    return done(cur, `FREE — ${name} is out: your prowess against his holders' preparation, and yours was the larger number in the dark. They are home, shaken and alive, and the harbor knows the whole shape of it — that he took them, and that taking yours costs him a door, a house, and the story. His rage, for now, has spent its first coin. Do not mistake that for the purse being empty.`);
  }
  cur = applyEffects(cur, { health: -12, heat: 3 }).state;
  return done(cur, `The rescue FAILS — the house was ready: a moved captive, a changed lock, a corridor that ended in men who had been told your face. You come out bleeding (−12 Health) and written down (heat +3), and ${name} is still taken, somewhere quieter now. Grow, gather help, or wait for his rage to spend itself on a worse idea — captives outlive their captors' attention spans more often than the stories admit. Tomorrow, another door.`);
}

/** The rage's dawn bookkeeping: the kill lands on its own calendar,
 *  the quiet ends five times harder, a closed file frees the taken. */
function processRage(cur: GameState, _rand: () => number, notes: string[]): GameState {
  // A closed file frees the taken — even his holders keep that law.
  if (cur.r18.rageMode === "kidnap" && cur.r18.rageTarget &&
      (cur.r16.cassianDone !== "" || cur.dead.includes("cassian" as NpcId))) {
    const name = rageTargetName(cur);
    const target = cur.r18.rageTarget;
    const wasAlly = cur.flags.includes(`rage_wasally_${target}`);
    cur = withR18(cur, { rageMode: "", rageUntil: 0, rageTarget: "" });
    cur = { ...cur, flags: cur.flags.filter((f) => f !== `rage_taken_${target}` && f !== `rage_wasally_${target}`) };
    if (wasAlly && !target.startsWith("child:") && !cur.allies.includes(target as NpcId) && cur.allies.length < 2)
      cur = { ...cur, allies: [...cur.allies, target as NpcId] };
    notes.push(`THE TAKEN, RELEASED: with his file closed, ${name} has been let go — walked to a lit street in the small hours and left with a courtesy that had a blade inside it. Even his holders keep the law that a closed account pays out its hostages.`);
    return cur;
  }
  if (cur.r18.rageMode === "kill" && cur.r18.rageTarget && cur.day >= cur.r18.rageUntil) {
    const target = cur.r18.rageTarget;
    const name = rageTargetName(cur);
    cur = withR18(cur, { rageMode: "", rageUntil: 0, rageTarget: "" });
    if (!cur.dead.includes(target as NpcId)) {
      cur = applyEffects(cur, {
        kill: target as NpcId,
        killBy: "unknown",
        killCause: "found dead in the shape of an accident — the tailoring is the signature",
      }).state;
      cur = {
        ...cur,
        r17: {
          ...cur.r17,
          cassianKills: [
            ...cur.r17.cassianKills,
            { victim: target, victimName: name, method: "cutout", day: cur.day, trace: "cutout_coin", survived: false },
          ],
        },
      };
      cur = pushNews(cur, "A DEATH THE HARBOR IS NOT CALLING AN ACCIDENT",
        `${name} is dead. The official shape of it is an accident; the harbor, which has read the Warden's printed file, is using a different word in the queues, and the word is his name. This is what being given away costs the man who was given away: nothing he can aim. So he aimed at what the Warden loves, through three hands and old Charter coin, and the trace — the faintest one, the kind only a book like the Warden's can hold — is in the record now. Rage, it turns out, signs its work too.`,
        "against", "cassian");
      notes.push(`HIS RAGE, LANDED: ${name} is dead — killed through cut-outs in the shape of an accident, aimed not at you but at what you love, which is his arithmetic for being given away. The trace is in your book (his traced kills: ${cur.r17.cassianKills.length}). Attribution just became a blood debt with a paper trail.`);
    }
    return cur;
  }
  if (cur.r18.rageMode === "quiet" && cur.day >= cur.r18.rageUntil && !cur.flags.includes("rage_returned")) {
    cur = { ...cur, flags: [...cur.flags, "rage_returned"] };
    cur = withR18(cur, { rageMode: "", rageUntil: 0 });
    cur = applyEffects(cur, { reputation: -6, heat: 8 }).state;
    const ally = cur.allies[0];
    if (ally) cur = applyEffects(cur, { npcs: { [ally]: -15 } }).state;
    cur = withR18(cur, {
      comebackMoves: [...cur.r18.comebackMoves, { day: cur.day, kind: "frame" }].slice(-24),
    });
    cur = pushNews(cur, "THE QUIET, ENDED — AT FIVE TIMES THE PRICE",
      "He is back. Not with a statement — with a season's worth of preparation detonated in a single morning: a frame with your name filed under it, a witness improved, a friend cooled, a rumor with footnotes. Six weeks of silence, it turns out, was not retreat. It was compound interest. The harbor is relearning the lesson his whole life teaches: the worst time to have named this man was the moment you did it, and the second worst time is every morning since.",
      "against", "cassian");
    notes.push("HE RETURNS — FIVE TIMES HARDER: the quiet was interest accruing. In one morning: a frame lands on you (heat +8), your name pays for his silence (reputation −6), a friend's warmth is spent against you, and a recovery play is in your book to burn. This is the rage's third door, and it was always the most expensive one. He is back at the board now — known, angry, and done being patient with the person who gave him away.");
    return cur;
  }
  return cur;
}

// ================= E. Leads: the harbor's mouths =================

const LEAD_GOV_TRUE = [
  "keeps a second set of Census tallies in a locked drawer — the amendments are all in one hand, and it isn't theirs",
  "signed three Ward admission orders in one night and reported the Ward's census as 'stable' the same morning",
  "holds a private account at the Counting-House that their office's salary has never once explained",
  "met the Census Keeper's clerk at the river door, after hours, with a parcel that went in full and came out empty",
];
const LEAD_GOV_FALSE = [
  "personally wrote the Ward's roster — every name, in their own hand, laughing",
  "keeps a weapon from the Quiet Ward in their desk, oiled and ready",
  "is the Registry's pen themselves — the whole shadow, one person, at that desk",
  "sold the Archive's leaf to the Ledger for a house on the Row",
];
const LEAD_QUIET_TRUE = [
  "A signature in the Temple vault, small and exact, on a receipt older than the harbor's oldest living soul — the same hand that annotates fresh Census margins this year",
  "A loan note in the Temple vault with a silent partner's mark — the partner financed the Creditor himself, in his hungry years",
  "The bell-founder's widow's day-book names a price paid in names, not coin — and one name the payer would not give: his own",
  "A refusal letter in the Guild's archive, ninety-one years old, in a hand you have seen on a note left after tea this decade",
];
const LEAD_QUIET_FALSE = [
  "The ferryman is the hand behind everything — he hears every crossing confessed and sells them by the page",
  "Sister Verity keeps the true Registry in the Temple vault and scores the harbor between prayers",
  "The Lamplighter is the shadow's creature — his lamp is lit from the Census Office's own oil",
  "Odessa Rill is two hundred years old and rings the bell for the man who pays in names",
];

let leadSeq = 0;

export function seekLead(s: GameState, rand: () => number = Math.random): R18Result {
  if (gate(s, "seek_lead")) return done(s, "You have bought your round of talk for today. Leads are harvested at the pace of taverns, not sieges — one a dawn.");
  if (s.gold < 8) return done(s, "Talk is cheap; harbor talk is not. Eight gold of drinks, dinners, and remembered favors is the going rate for a lead worth writing down. You hold " + s.gold + ".");
  const cur = stamp(applyEffects(s, { gold: -8 }).state, "seek_lead");
  return done(addLead(cur, rand, true), "You work the harbor's mouths — a drink here, a dinner there, a debt remembered aloud. What comes back is written in the Investigation panel. Some of it will be true. The harbor's average is better than a coin flip and worse than a friend's. Verify before you accuse: the book charges false accusations to the accuser.");
}

function addLead(s: GameState, rand: () => number, paid: boolean): GameState {
  const living = CAST.filter((c) => c.id !== "cassian" && !s.dead.includes(c.id));
  const useOfficial = rand() < 0.3;
  const giver = useOfficial
    ? OFFICIALS[Math.floor(rand() * OFFICIALS.length)]!
    : living[Math.floor(rand() * Math.max(1, living.length))];
  if (!giver) return s;
  const giverId = useOfficial ? `official:${giver.id}` : giver.id;
  const giverName = giver.name;
  const topic: "government" | "quiet" = rand() < 0.5 ? "government" : "quiet";
  const roll = rand();
  const truth: LeadRecord["truth"] = roll < 0.55 ? "true" : roll < 0.8 ? "mistaken" : "planted";
  let text = "";
  let targetId = "";
  let targetName = "";
  if (topic === "government") {
    const target = OFFICIALS[Math.floor(rand() * OFFICIALS.length)]!;
    targetId = target.id;
    targetName = target.name;
    const pool = truth === "true" ? LEAD_GOV_TRUE : LEAD_GOV_FALSE;
    text = `${target.name}, ${target.office}, ${pool[Math.floor(rand() * pool.length)]}.`;
  } else if (truth === "true") {
    text = LEAD_QUIET_TRUE[Math.floor(rand() * LEAD_QUIET_TRUE.length)]!;
    targetId = "";
    targetName = "the hand in the dark";
  } else {
    const pool = LEAD_QUIET_FALSE;
    text = pool[Math.floor(rand() * pool.length)]!;
    const framed = living[Math.floor(rand() * Math.max(1, living.length))];
    targetId = framed ? framed.id : "";
    targetName = framed ? framed.name : "someone";
  }
  const lead: LeadRecord = {
    id: `lead_${s.day}_${++leadSeq}_${Math.floor(rand() * 1e6)}`,
    giverId, giverName, topic, text, truth, targetId, targetName,
    day: s.day, status: "open", truthKnown: false,
  };
  void paid;
  return withR18(s, { leads: [...s.r18.leads, lead].slice(-12) });
}

/** Cross-check a lead: second sources, documents, dates. This is
 *  how careful Wardens are rewarded — the truth of a lead never
 *  changes, and verification simply reveals it. */
export function verifyLead(s: GameState, leadId: string): R18Result {
  const lead = s.r18.leads.find((l) => l.id === leadId);
  if (!lead) return done(s, "That lead is no longer in the book.");
  if (lead.truthKnown) return done(s, "Already verified. The book keeps the grade it earned; leads do not improve with re-reading.");
  if (gate(s, "verify_lead")) return done(s, "One verification a dawn — clerks, second witnesses, and registry clerks all keep office hours.");
  if (s.gold < 10) return done(s, "Verification costs 10 gold — copyists, second witnesses, and one clerk's overtime. You hold " + s.gold + ".");
  let cur = stamp(applyEffects(s, { gold: -10 }).state, "verify_lead");
  cur = withR18(cur, {
    leads: cur.r18.leads.map((l) => (l.id === leadId ? { ...l, truthKnown: true, status: "verified" as const } : l)),
    leadsVerified: cur.r18.leadsVerified + 1,
    plantsSeen: cur.r18.plantsSeen + (lead.truth === "planted" ? 1 : 0),
  });
  if (lead.truth === "planted") {
    cur = { ...cur, r16: { ...cur.r16, counterproof: cur.r16.counterproof + 1 } };
    return done(cur, `A PLANT, identified: "${lead.text}" The paper is wrong in the specific way of his workmanship — a witness who owes money to a quiet creditor, a date that cannot have happened, a detail too convenient by half. It was built to send you confidently in a wrong direction (+1 proof, as all his plants are when seen through). Whoever planted it now knows you check. That, too, is information — his, this time.`);
  }
  if (lead.truth === "mistaken")
    return done(cur, `MISTAKEN, honestly: "${lead.text}" The second source is kind about it — ${lead.giverName} believes it, which is exactly the problem. The harbor's rumors are mostly this: true feelings wearing false facts. Acting on it publicly would have made the sin yours. This is what verification is for.`);
  return done(cur, `TRUE, and it holds: "${lead.text}" Dates agree, the second source confirms without knowing the first, and the paper — where paper exists — is the right paper. Follow it, and it pays. Accuse on it, and the accusation is the harbor's, not a rumor's.`);
}

/** Follow a lead to its end, quietly. True leads pay in real
 *  progress; false ones cost you a day-part of dignity. */
export function followLead(s: GameState, leadId: string): R18Result {
  const lead = s.r18.leads.find((l) => l.id === leadId);
  if (!lead) return done(s, "That lead is no longer in the book.");
  if (lead.status === "followed" || lead.status === "accused" || lead.status === "discarded")
    return done(s, "That lead is spent. The book keeps it for the record; the harbor has moved on.");
  let cur = withR18(s, {
    leads: s.r18.leads.map((l) => (l.id === leadId ? { ...l, status: "followed" as const } : l)),
  });
  if (lead.truth !== "true") {
    cur = applyEffects(cur, { reputation: -2 }).state;
    return done(cur, `A ghost chase: "${lead.text}" You spend the day-part the way the lead wanted it spent — in the wrong archive, at the wrong door, asking the wrong name — and come home with nothing but the exercise and a small public dent (reputation −2): the harbor noticed the Warden hunting a rumor. ${lead.truthKnown ? "You KNEW this one was false. The book records that you followed it anyway; free will includes this, and so do consequences." : "Verification exists precisely to prevent days like this."}`);
  }
  cur = withR18(cur, { leadsFollowed: cur.r18.leadsFollowed + 1 });
  if (lead.topic === "government") {
    cur = withR18(cur, { karmaPaper: cur.r18.karmaPaper + 1 });
    if (lead.targetId) cur = setOfficialFate(cur, lead.targetId, { stance: clamp(officialState(cur, lead.targetId).stance - 5, -100, 100) });
    return done(cur, `TRUE, and it pays in paper: "${lead.text}" Following it quietly — a drawer copied, a tally photographed by a cooperative clerk, an account explained by a frightened bookkeeper — yields a page of the fakery itself: the re-scoring ledgers, in a clerk's hand (+1 karma paper). This is the government's weakness, in the government's handwriting: the lie required bookkeeping, and bookkeeping can be held.`);
  }
  const nextClue = SHADOW_CLUES.map((c) => c.id).find(
    (id) => id !== "founder_book" && id !== "three_favors" && !s.shadow.clues.includes(id),
  );
  if (nextClue) {
    const granted = grantClue(cur, nextClue);
    if (granted) return done(granted.state, `TRUE, and it pays in fact: "${lead.text}" The trail holds at every step — vault, register, archive — and ends in paper that agrees with all your other paper. ${granted.note}`);
  }
  cur = { ...cur, r16: { ...cur.r16, counterproof: cur.r16.counterproof + 1 } };
  return done(cur, `TRUE, and it pays in confirmation: "${lead.text}" Every step checks against the file you already hold — the pattern tightens, the dates agree, the hand is the hand (+1 proof). The hunt is not a ghost chase, Warden. It never was. It is an audit, and audits end.`);
}

/** Accuse publicly, on a lead. If the lead is true, the harbor
 *  moves. If it is false, the sin is the accuser's — karma, as
 *  always, is charged to the hand that did the deed. */
export function accuseFromLead(s: GameState, leadId: string): R18Result {
  const lead = s.r18.leads.find((l) => l.id === leadId);
  if (!lead) return done(s, "That lead is no longer in the book.");
  if (lead.status === "accused" || lead.status === "discarded" || lead.status === "followed")
    return done(s, "That lead is spent; an accusation needs a live one.");
  let cur = withR18(s, {
    leads: s.r18.leads.map((l) => (l.id === leadId ? { ...l, status: "accused" as const } : l)),
    accusationsMade: s.r18.accusationsMade + 1,
  });
  if (lead.truth === "true") {
    if (lead.topic === "government" && lead.targetId) {
      cur = setOfficialFate(cur, lead.targetId, { stance: clamp(officialState(cur, lead.targetId).stance - 30, -100, 100) });
      cur = withR18(cur, { karmaPaper: cur.r18.karmaPaper + 1 });
      cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval - 4, 0, 100) } };
      cur = pushNews(cur, "AN ACCUSATION THAT HELD",
        `The Warden accused ${lead.targetName} in the open — ${lead.text} — and the harbor waited for the denial, and the denial did not survive the documents. True accusations are the rarest currency in Vesskar; this one bought the accuser credibility and the accused a very long winter (and the Warden a page of the office's own paper, surrendered in the confusion: +1 karma paper). Government approval slips (−4).`,
        "for", "warden");
      return done(cur, `It HELD. ${lead.targetName} is scorched by a true accusation, publicly, with documents (their stance toward you: ash; approval −4; +1 karma paper). This is the other half of the leads law: when the paper is real, the harbor moves — and so does the government's arithmetic.`);
    }
    cur = withR18(cur, { cassianStanding: clamp(cur.r18.cassianStanding - 6, 0, 100) });
    cur = pushNews(cur, "A TRUE WORD, PRINTED",
      `The Warden printed a fact about the hand in the dark — ${lead.text} — and it held at every checking. Facts like this are bricks. Enough of them, and even the weather needs a wall to stand behind.`,
      "for", "warden");
    return done(cur, `TRUE, and printed: "${lead.text}" It holds at every checking — a brick of fact in the open, where his kind of power least likes to live. ${cassianDiscovered(cur) ? "His standing slips (−6): the harbor is learning to price him." : "Somewhere, quietly, a man you cannot yet name recalculates the cost of you."}`);
  }
  // FALSE — the accuser pays. This is the law the user laid down:
  // wrong accusations hurt the accuser's karma, not the accused's.
  cur = withR18(cur, { falseAccusations: cur.r18.falseAccusations + 1 });
  cur = applyEffects(cur, { karma: -8, reputation: -5 }).state;
  if (lead.targetId && lead.topic === "government") {
    cur = setOfficialFate(cur, lead.targetId, { stance: clamp(officialState(cur, lead.targetId).stance - 25, -100, 100) });
  } else if (lead.targetId) {
    cur = applyEffects(cur, { npcs: { [lead.targetId]: -25 } as Record<string, number> }).state;
  }
  if (lead.truth === "planted") {
    cur = withR18(cur, { cassianStanding: clamp(cur.r18.cassianStanding + 4, 0, 100) });
  }
  cur = pushNews(cur, "THE WARDEN ACCUSES AN INNOCENT",
    `It was printed in the morning and dead by the evening: the Warden's public accusation — ${lead.text} — collapsed at the first checking, and the harbor watched the collapse the way it watches all collapses: completely. ${lead.targetName} stands exonerated and owed an apology the whole city heard not being given. The karma book is plain about whose sin a false accusation is. It is the accuser's (karma −8, reputation −5). ${lead.truth === "planted" ? "Somewhere, the author of that lead is satisfied in a way that should feel, even at this distance, like a hand on the scale." : "The lead was an honest mistake. The accusation was a choice."}`,
    "against", "warden");
  return done(cur, `FALSE — and the harbor knows it by evening. The accusation collapses, ${lead.targetName} stands exonerated and furious, and the karma is charged where this game always charges it: to the hand that did the deed (karma −8, reputation −5). ${lead.truthKnown ? "You had verified this lead. You accused anyway. The book has a word for that, and the word is not 'mistake'." : "Verification would have cost 10 gold and a dawn. Remember the exchange rate."}`);
}

export function discardLead(s: GameState, leadId: string): R18Result {
  const lead = s.r18.leads.find((l) => l.id === leadId);
  if (!lead) return done(s, "That lead is no longer in the book.");
  return done(
    withR18(s, { leads: s.r18.leads.map((l) => (l.id === leadId ? { ...l, status: "discarded" as const } : l)) }),
    "Discarded. The book keeps the line, struck through — a lead refused is also a decision, and this harbor respects the ones it can see.",
  );
}

// ================= F. The world's own book =================

function npcDistrict(s: GameState, id: string): string {
  void s;
  return DISTRICTS.find((d) => (d.faces as string[]).includes(id))?.id ?? "";
}

/** The universal law, kept: NPCs' deeds move THEIR karma and
 *  standing, and the harbor adapts to them — on dawns the Warden
 *  never touches, for reasons that are entirely theirs. This reads
 *  the night's changes in their heat, their cells, and the kill
 *  web's attributions, and writes the consequences into the
 *  world's own ledger. */
function processWorldBook(s: GameState, notes: string[]): GameState {
  let cur = s;
  const npcKarma = { ...cur.r18.npcKarma };
  const npcStanding = { ...cur.r18.npcStanding };
  const districtMood = { ...cur.r18.districtMood };
  let deemed = [...cur.r18.deemedNpc];
  // Deaths attributed since the last count are deeds with weight.
  const counted = cur.r18.r18Day["deaths_counted"] ?? 0;
  const newDeaths = cur.deaths.slice(counted);
  for (const d of newDeaths) {
    if (d.by && d.by !== "warden" && CAST.some((c) => c.id === d.by)) {
      npcKarma[d.by] = clamp((npcKarma[d.by] ?? 0) - 6, -100, 100);
    }
  }
  let changed = newDeaths.length > 0;
  for (const c of CAST) {
    if (c.id === "cassian") continue; // his book is kept elsewhere, by design
    const prevHeat = cur.r18.prevNpcHeat[c.id] ?? 0;
    const heat = cur.r14.npcHeat[c.id] ?? 0;
    const prevJail = cur.r18.prevNpcJailed[c.id] ?? 0;
    const jail = cur.r14.npcJailed[c.id] ?? 0;
    if (heat - prevHeat >= 20) {
      npcKarma[c.id] = clamp((npcKarma[c.id] ?? 0) - 3, -100, 100);
      changed = true;
    }
    const jailedTonight = jail > cur.day && prevJail <= cur.day;
    if (jailedTonight) {
      npcKarma[c.id] = clamp((npcKarma[c.id] ?? 0) - 5, -100, 100);
      npcStanding[c.id] = clamp((npcStanding[c.id] ?? 55) - 10, 0, 100);
      changed = true;
    }
    // Standing drifts toward what their karma and the Warden's
    // regard jointly say — the harbor's slow opinion, updating.
    // (Not on the dawn of a fresh cell: the cell IS today's news.)
    const target = clamp(55 + (npcKarma[c.id] ?? 0) / 2 + (cur.relationships[c.id] ?? 0) / 5, 0, 100);
    const now = npcStanding[c.id] ?? 55;
    if (!jailedTonight && Math.abs(target - now) >= 2) {
      npcStanding[c.id] = now + clamp(target - now, -2, 2);
      changed = true;
    }
    // The harbor deems its own, too.
    const k = npcKarma[c.id] ?? 0;
    if (k <= -55 && !deemed.includes(c.id)) {
      deemed.push(c.id);
      const dist = npcDistrict(cur, c.id);
      if (dist) districtMood[dist] = clamp((districtMood[dist] ?? 0) - 5, -50, 50);
      cur = pushNews(cur, `THE HARBOR DEEMS ${c.name.toUpperCase()}`,
        `No proclamation was read; none was needed. By the arithmetic every queue and kitchen keeps — the heat, the cells, the names in the memorial roll with one hand's mark beside them — the harbor has finished its sum on ${c.name}, and the sum is: evil. Honest doors close to them now. Honest prices rise. The dark still takes their coin, because the dark takes everyone's, but the light has made its decision, and the light, in Vesskar, is also a weapon. They are judged, as the Warden is judged, by the whole of the record. The law was never only yours.`,
        "plain", c.id);
      notes.push(`The harbor has deemed ${c.name} evil — by their own deeds' arithmetic, without your hand anywhere near it.`);
      changed = true;
    }
    if (k > -20 && deemed.includes(c.id)) {
      deemed = deemed.filter((x) => x !== c.id);
      notes.push(`${c.name} has clawed back from the harbor's verdict — deeds, witnessed, over time. The light reopens its doors slowly, and not all the way.`);
      changed = true;
    }
  }
  if (!changed && counted === cur.deaths.length) return cur;
  return withR18(cur, {
    npcKarma, npcStanding, districtMood, deemedNpc: deemed,
    prevNpcHeat: { ...cur.r14.npcHeat },
    prevNpcJailed: { ...cur.r14.npcJailed },
    r18Day: { ...cur.r18.r18Day, deaths_counted: cur.deaths.length },
  });
}

// ================= The dawn: round eighteen settles =================

export function processDawn18(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  let cur = s;

  // --- The karma paper accrues where the fakery was witnessed ---
  if (cur.r17.registryRead && cur.r18.r18Day["paper_registry"] === undefined) {
    cur = withR18(cur, {
      karmaPaper: cur.r18.karmaPaper + 1,
      r18Day: { ...cur.r18.r18Day, paper_registry: -1 },
    });
    notes.push("Your Registry file, read closely, is itself a page of the fakery: your score was amended in a second hand, twice. (+1 karma paper — the government's weakness is its own bookkeeping.)");
  }
  if (cur.r17.shadowMissions["margins"] === "done" && cur.r18.r18Day["paper_margins"] === undefined) {
    cur = withR18(cur, {
      karmaPaper: cur.r18.karmaPaper + 1,
      r18Day: { ...cur.r18.r18Day, paper_margins: -1 },
    });
  }

  // --- The machinery at dawn: the mask is maintained, or tears ---
  if (cur.r18.govFallen === "") {
    let pub = cur.r18.govPublicKarma;
    const tru = cur.r18.govTrueKarma;
    if (cur.r17.exposed) {
      pub += clamp(tru - pub, -6, 0); // in daylight, the public number collapses toward the true one
    } else if (cur.r18.karmaRevealed) {
      pub += clamp(tru + 12 - pub, -4, 4);
    } else if (cur.r17.registryBurned) {
      pub += clamp(tru - pub, -2, 2); // no clerks left to wash the file — it fades toward the truth
    } else {
      pub += clamp(GOV_PROJECTION - pub, -1, 2); // the machinery holds the beloved number
    }
    if (pub !== cur.r18.govPublicKarma) cur = withR18(cur, { govPublicKarma: clamp(pub, -100, 100) });

    // --- The fall, when the arithmetic completes ---
    if (cur.r17.exposed && cur.r17.approval <= 22) {
      cur = fallGovernment(cur, "exposure");
      notes.push("The government has FALLEN — the Exposure's arithmetic completed overnight. The chair is empty. The Rule panel is waiting, and so is the harbor.");
    } else if (cur.r17.approval <= 10) {
      const unrest = cur.r18.unrestDays + 1;
      cur = withR18(cur, { unrestDays: unrest });
      if (unrest >= 2) {
        cur = fallGovernment(cur, "collapse");
        notes.push("The government has FALLEN — not struck down, but unbelieved, two dawns running at the floor of the harbor's patience. The chair is empty.");
      } else {
        notes.push("The government's approval sits at the floor. One more dawn of this and the streets stop waiting for a verdict.");
      }
    } else if (cur.r18.unrestDays !== 0) {
      cur = withR18(cur, { unrestDays: 0 });
    }
  }

  // --- After the fall: the interregnum prices the vacancy ---
  if (cur.r18.govFallen !== "" && !cur.r18.regime) {
    cur = withR18(cur, { interregnumDays: cur.r18.interregnumDays + 1 });
    cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval - 2, 5, 100) } };
    if (cur.r18.interregnumDays % 3 === 0)
      notes.push(`Day ${cur.r18.interregnumDays} with no government: the queues govern themselves, badly and then worse. The harbor is pricing the empty chair (−2 approval of whoever eventually sits in it). Seat a ruler — yourself, an ally, your own grown child — before the price becomes a riot.`);
  }

  // --- The reign, if one stands ---
  const reg = cur.r18.regime;
  if (reg) {
    let next: RegimeState = { ...reg };
    // Nature pulls, every dawn, a degree at a time.
    next.drift = clamp(next.drift + clamp(next.nature - next.drift, -1.5, 1.5), -100, 100);
    // Stability: extremes rot it, the broad middle feeds it.
    if (Math.abs(next.drift) >= 60) next.stability = clamp(next.stability - 2, 0, 100);
    else if (next.drift >= -30 && next.drift <= 40) next.stability = clamp(next.stability + 1, 0, 90);
    // A stale question curdles.
    if (next.pendingEvent && cur.day - next.pendingSince >= 3) {
      next.stability = clamp(next.stability - 4, 0, 100);
      notes.push(`The reign's unanswered question — ${govEventById(next.pendingEvent)?.title ?? "a matter of state"} — has waited three dawns. Courts, like fish, do not keep (stability −4).`);
      next.pendingEvent = "";
    }
    // A new question arrives on its own schedule.
    if (!next.pendingEvent && cur.day - next.sinceDay >= 2 && (cur.day + next.eventsResolved) % 3 === 0) {
      const ev = GOV_EVENTS[(cur.day + next.eventsResolved) % GOV_EVENTS.length]!;
      next.pendingEvent = ev.id;
      next.pendingSince = cur.day;
      notes.push(`The reign brings you a question: ${ev.title}. It waits in the Rule panel — unanswered questions curdle in three dawns.`);
    }
    // The machinery, under any ruler: public karma is managed or honest.
    if (next.useMachinery) {
      next.publicKarma = Math.round(clamp(next.publicKarma + clamp(62 - next.publicKarma, -3, 3), -100, 100));
    } else if (next.kind === "warden") {
      next.publicKarma = Math.round(cur.karma);
    } else {
      next.publicKarma = Math.round(clamp(next.drift + 10, -100, 100));
    }
    // A corrupt installed ruler feeds the machinery on their own.
    if (next.kind !== "warden" && next.nature <= -30 && !next.useMachinery && rand() < 0.1) {
      next.useMachinery = true;
      notes.push(`Word from the Census Office: the clerks are scoring again — ${next.rulerName}'s reign has quietly rehired them. Nobody announced it. That is rather the point of clerks.`);
    }
    // Approval follows the drift, slowly, the way harbors learn.
    const apprTarget = clamp(45 + next.drift / 3, 5, 95);
    cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval + clamp(apprTarget - cur.r17.approval, -1, 1), 0, 100) } };
    // The install becomes the problem.
    if (next.kind !== "warden" && !next.becameVillain && next.drift <= -65 && next.stability <= 35) {
      next.becameVillain = true;
      if (!cur.flags.includes("ruler_became_villain"))
        cur = { ...cur, flags: [...cur.flags, "ruler_became_villain"] };
      if (next.kind === "ally") {
        cur = { ...cur, allies: cur.allies.filter((a) => a !== next.rulerId) };
        cur = applyEffects(cur, { npcs: { [next.rulerId]: -20 } as Record<string, number> }).state;
      }
      cur = pushNews(cur, "THE ANSWER BECOMES THE PROBLEM",
        `It can be said plainly now, because the queues are saying it: ${next.rulerName} — seated by the Warden's own hand to replace a shadow government — has become the thing the harbor whispers about. The reign's drift is cruelty with paperwork; the stability that remains is the stability of a held breath. ${next.kind === "ally" ? "The alliance is broken by their hand, not yours: a ruler does not keep a Warden's oath, they keep a throne's." : "Your own blood, on the chair you built, learning the chair's lessons faster than you ever feared."} The Rule panel holds the deposition. What the harbor does if you wait is also in the book, under 'history'.`,
        "against", "warden");
      notes.push(`${next.rulerName}'s reign has rotted past the line: the install has become the harbor's next villain. Depose them from the Rule panel — or own what you made.`);
    }
    // A regime can fall of its own weight.
    if (next.stability <= 0) {
      const fallenName = next.rulerName;
      cur = withR18(cur, { regime: null, interregnumDays: 0 });
      cur = pushNews(cur, "THE NEW ORDER FALLS",
        `${fallenName}'s government has collapsed — not stormed, not voted: rotted, the way the old one taught everyone governments rot. The chair is empty again. The harbor, which has now watched two governments end in a single Warden's tenure, is developing opinions about chairs.`,
        "plain", "warden");
      notes.push(`${fallenName}'s reign has collapsed under its own drift. The interregnum begins again.`);
    } else {
      cur = withR18(cur, { regime: next });
    }
  }

  // --- Discovery: the dawn the name surfaces in the book ---
  if (!cur.r18.discovered && cassianDiscovered(cur)) {
    cur = withR18(cur, {
      discovered: true,
      discoveredDay: cur.day,
      cassianStanding: 55,
      cassianPublicKarma: -30,
    });
    cur = applyEffects(cur, { npcs: { cassian: -20 } }).state;
    cur = addJournal(cur, "A name for the weather",
      "The paper finally agrees with itself, all of it, in one pile: the copyist's receipt, the parish line, the refusal letter, the verified pages. The hand in the dark has a name, and the name is Cassian Wren — the Founder's great-grandson, the shadow founder's son, the man who took the information and refused the inheritance, the harbor's weather for nineteen years. Knowing it costs him the way it costs anyone in Vesskar to be known: his standing in my book is ash, and the harbor's good opinion — which he has farmed since he was seventeen like a crop — is now a field with a fence going up around it. He will feel the fence. Men like him always do, exactly one dawn too late to prevent it, and exactly in time to start climbing it. Discovery is not the end of him. It is the beginning of his second campaign: the way back.");
    notes.push("THE INVESTIGATION CROSSES: the paper agrees, all of it, and the hand in the dark has a NAME in your book now. He loses what the known always lose — standing, loyalty, the harbor's unexamined trust — and his public karma craters, because discovery IS attribution: the pattern, filed under his name at last. From here, he plays in the open. And from here, he starts the long way back. Both of those are in the Investigation panel.");
    // The rage: being given away is the one thing his patience does
    // not cover. Which door it takes, nobody knows — not even,
    // the book suspects, him.
    cur = beginExposureRage(cur, rand);
    if (cur.r18.rageMode === "kidnap" && cur.r18.rageTarget) {
      notes.push(`THE PRICE OF THE NAME, FIRST COIN: ${rageTargetName(cur)} is GONE — taken in the night, cleanly, by people who left no message because the taking IS the message. He despises being given away, and this is his arithmetic for it: what you love, held where his courtesy can reach it. The Reckoning Book holds the rescue. Go and take them back, or close his file and his holders will let them go — those are the doors. There may not be a third.`);
    } else if (cur.r18.rageMode === "quiet") {
      notes.push("THE PRICE OF THE NAME, FIRST COIN: nothing. He has gone completely quiet — no tea, no truths, no weather at all, a silence with his shape. The harbor finds this worse than threats. Men like him do not sulk; they accrue. Whatever the quiet is buying, it is being bought at interest, and the book cannot yet read the denomination.");
    } else if (cur.r18.rageMode === "kill") {
      notes.push("THE PRICE OF THE NAME, FIRST COIN: nothing you can see. And that, the book notes in a clerk's careful hand, is itself a kind of weather report: a man who despises being given away has gone off-pattern, and off-pattern from him does not mean idle. Watch the people you love. Watch the dawns. Something in his arithmetic has already been spent; you simply have not been shown the receipt yet.");
    }
  }

  // --- The exposure rage resolves on its own calendar ---
  cur = processRage(cur, rand, notes);

  // --- His way back: the comeback engine ---
  const discoveredNow = cur.r18.discovered;
  if (discoveredNow && !cassianGone(cur) && cur.r16.cassianDone === "" && cur.day >= cur.r18.discoveredDay + 2) {
    // Patience first: a degree of standing a dawn, just for enduring.
    let standing = clamp(cur.r18.cassianStanding + 1, 0, 90);
    let pubKarma = clamp(cur.r18.cassianPublicKarma + 1, -100, 60);
    cur = withR18(cur, { cassianStanding: standing, cassianPublicKarma: pubKarma });
    if (rand() < 0.3) {
      const kinds = ["scapegoat", "charity", "witness", "frame"] as const;
      const kind = kinds[cur.r18.comebackMoves.length % kinds.length]!;
      standing = clamp(standing + (kind === "scapegoat" ? 8 : kind === "charity" ? 6 : kind === "witness" ? 5 : 4), 0, 90);
      cur = withR18(cur, {
        cassianStanding: standing,
        comebackMoves: [...cur.r18.comebackMoves, { day: cur.day, kind }].slice(-24),
      });
      if (kind === "charity") cur = { ...cur, r17: { ...cur.r17, approval: clamp(cur.r17.approval + 2, 0, 100) } };
      if (kind === "witness") cur = applyEffects(cur, { reputation: -2 }).state;
      if (kind === "frame") cur = applyEffects(cur, { heat: 4 }).state;
      if (kind === "scapegoat") {
        const cand = OFFICIALS.find((o) => officialState(cur, o.id).fate === "" && !officialState(cur, o.id).turned);
        if (cand) cur = setOfficialFate(cur, cand.id, { stance: clamp(officialState(cur, cand.id).stance - 10, -100, 100) });
      }
      const lines: Record<string, string> = {
        scapegoat: "His recovery, working: a clerk has taken a public fall for a Registry abuse the clerk only ever typed. The harbor pities the clerk and — this is the mechanism — thinks better of the quiet man for 'bringing it to light'. His standing rises (+8). The play is in your book now. Plays in the open are evidence.",
        charity: "His recovery, working: soup, coin, and a fevered child's medicine, distributed at the exact hour the Crier's artist takes his walk. The harbor's heart is a muscle; he is exercising it (+6 standing). The play is in your book.",
        witness: "His recovery, working: a witness in a matter touching his name has remembered things differently, in writing, with gratitude. Your reputation pays the exchange rate (−2); his standing rises (+5). The play is in your book.",
        frame: "His recovery, working: evidence has surfaced suggesting the investigation itself is a faction's plot — tidy, convenient, and aimed at you (heat +4, his standing +4). The play is in your book. Paper, as ever, is the answer to paper.",
      };
      notes.push(lines[kind] ?? "His recovery is working, quietly, in the open — which means it is also, now, evidence.");
    }
    // Open plays: a cornered, known man spends openly.
    if (cur.r18.cassianStanding <= 35 && rand() < 0.25) {
      const plays = ["smear", "turn", "fund"] as const;
      const play = plays[cur.r18.openPlays % plays.length]!;
      cur = withR18(cur, { openPlays: cur.r18.openPlays + 1 });
      if (play === "smear") {
        cur = applyEffects(cur, { reputation: -4 }).state;
        cur = pushNews(cur, "THE QUIET MAN, IN PRINT",
          "A first in the harbor's long memory: the quiet man has answered an accusation IN PUBLIC, by name, in a letter to the Crier of surpassing courtesy and total war. He does not deny the file. He contextualizes it — a lifetime of it — until the investigation reads, in his framing, as one Warden's obsession. The harbor is arguing about it in every queue. He was never going to stay weather once he had a name. He is a climate now, and climates campaign.",
          "against", "cassian");
        notes.push("An OPEN PLAY: he has answered in print, by name, and the harbor is arguing. Discovery changed his register, not his skill.");
      } else if (play === "turn") {
        const cand = CAST.find((c) => c.id !== "cassian" && !cur.dead.includes(c.id) && (cur.relationships[c.id] ?? 0) > -20);
        if (cand) {
          cur = applyEffects(cur, { npcs: { [cand.id]: -15 } }).state;
          notes.push(`An OPEN PLAY: ${cand.name} has cooled toward you, suddenly and completely, after a conversation nobody witnessed (regard −15). He is spending his remaining capital the way he always spent it — through people.`);
        }
      } else {
        cur = { ...cur, r16: { ...cur.r16, chairGuardUp: Math.min(3, cur.r16.chairGuardUp + 1) } };
        notes.push("An OPEN PLAY: the chair's household has new guards this morning, paid from an account nobody will name. He is funding your other problem now. Known men improvise; brilliant ones diversify.");
      }
    }
  }

  // --- The standstill, broken, resolves on its own calendar ---
  if (
    cur.flags.includes("standstill_broken") &&
    !cur.flags.includes("standstill_resolved") &&
    (cur.r18.r18Day["standstill_move"] ?? 0) > 0 &&
    cur.day >= (cur.r18.r18Day["standstill_move"] ?? 0) + 2 &&
    cur.r16.cassianDone === "" &&
    !cur.dead.includes("cassian" as NpcId)
  ) {
    cur = { ...cur, flags: [...cur.flags, "standstill_resolved"] };
    if (cur.flags.includes("standstill_warned")) {
      cur = {
        ...cur,
        r17: { ...cur.r17, govDay: { ...cur.r17.govDay, cassian_gone_until: cur.day + 5 } },
      };
      cur = pushNews(cur, "A NET, CLOSED ON AIR",
        "The harbor does not know what almost happened, which is how the harbor knows something did: a contractor with no roster, a rented room watched for two nights, an 'accident' fully tailored — and no one in it when the coat was closed. The quiet man has not been seen since, and the Census Office has the particular silence of an office whose expensive door opened onto an empty room. Somebody warned him. In Vesskar, that sentence is a list of suspects exactly one name long, and the government is doing the arithmetic.",
        "plain", "cassian");
      notes.push("THE STANDSTILL BREAKS — AND MISSES: the government's deniable door closed on an empty room, because you warned him. He is gone from the harbor's surface for five dawns, and the government has learned the most expensive lesson in its cold war: its door was sold by the same hand that knocked on his. Expect the arithmetic to reach you eventually.");
    } else {
      cur = withR18(cur, {
        cassianStanding: clamp(cur.r18.cassianStanding - 10, 0, 100),
        comebackMoves: [...cur.r18.comebackMoves, { day: cur.day, kind: "scapegoat" }].slice(-24),
      });
      if (!cur.flags.includes("cassian_wary"))
        cur = { ...cur, flags: [...cur.flags, "cassian_wary"] };
      cur = pushNews(cur, "AN ACCIDENT, WITH PAPERWORK",
        "A minor Census contractor — a man with no roster, no family in the harbor, and a rented room above the Veil Steps — has died in an accident of unusual tailoring: a loose rail, a river, a coat that was not his. The Watch has filed it under the river, the way the river prefers. The harbor, which keeps its own books, has filed it differently: the government's cold war with the man it cannot touch has gone warm by exactly one cut-out, and the quiet man's standing has paid for the lesson (−10). He knows a door was sold. He does not yet know — the harbor is watching to learn whether he knows — whose hand sold it.",
        "plain", "cassian");
      notes.push("THE STANDSTILL BREAKS — AND LANDS: the government's deniable move cost the quiet man a cut-out and a piece of his safety (standing −10), and bought the harbor its first warm day in a nineteen-year cold war. He knows a door was sold. He is, as of this dawn, looking for the seller with the patience of a man who has never once failed to find one.");
    }
  }

  // --- Stage three completes itself when the paper is whole ---
  if (!cur.r18.lifeStoryKnown && lifeStoryReady(cur)) {
    cur = withR18(cur, { lifeStoryKnown: true });
    cur = addJournal(cur, "His life, in paper",
      "I can write his life now, end to end, from documents that agree: the Founder's honest Census and its missing last page, the son who cut the page out and built the shadow, the boy carrying soup and his father's lists through the Fever Winter, the father dead in his work, the inheritance refused in one sentence. A life story is not a weapon by itself. But a man with a life story is a man — findable, agable in the record, arguable-with — and everything he is depends on being none of those. Stage three of the hunt is done. What remains is the last question, the one the whole harbor's story turns on: not who he is, but what he WANTS. The pieces of that are already in my hands. They only need assembling — and one of them is locked inside the government's own fall.");
    notes.push("STAGE THREE OF THE HUNT: his life story is assembled — background, blood, and the long shape of him, all from paper. The last stage is his intentions, and its pieces are named in the Investigation panel.");
  }

  // --- The world's own book turns its page ---
  cur = processWorldBook(cur, notes);

  // --- A lead, volunteered ---
  if (rand() < 0.12 && cur.r18.leads.filter((l) => l.status === "open" || l.status === "verified").length < 4) {
    const before = cur.r18.leads.length;
    cur = addLead(cur, rand, false);
    if (cur.r18.leads.length > before) {
      const lead = cur.r18.leads[cur.r18.leads.length - 1]!;
      notes.push(`A lead finds YOU: ${lead.giverName} sought you out with a claim — "${lead.text}" It is written in the Investigation panel. The harbor's leads are true, mistaken, and planted in proportions nobody publishes. Verify before you accuse.`);
    }
  }

  return { state: cur, notes };
}

// ================= The freeform judge's brief =================

export function round18ContextLine(s: GameState): string {
  const parts: string[] = [];
  const view = govKarmaView(s);
  if (s.r18.govFallen !== "") {
    parts.push(`THE GOVERNMENT HAS FALLEN (by ${s.r18.govFallen}). ${s.r18.regime ? `The harbor is now ruled by ${s.r18.regime.rulerName} (${s.r18.regime.kind === "warden" ? "the Warden themselves" : `installed by the Warden`}), whose reign drifts ${Math.round(s.r18.regime.drift)} (${driftLabel(s.r18.regime.drift)}) at stability ${Math.round(s.r18.regime.stability)}${s.r18.regime.useMachinery ? "; the karma-scoring machinery runs in the new regime's name" : ""}${s.r18.regime.becameVillain ? "; the installed ruler has BECOME the harbor's new villain — the Warden's own answer, rotted" : ""}.` : "NO RULER IS SEATED: the interregnum prices the empty chair daily, and the harbor waits for the Warden to rule, or seat an ally, or seat their own grown child."}`);
  } else {
    parts.push(`THE GOVERNMENT & KARMA: the Council's PUBLIC karma stands at ${view.publicKarma} — manufactured by the Registry's machinery (clerks re-scoring, Crier slants, scheduled amnesties), which is why the government can do anything and stay beloved. Its TRUE karma is ${view.trueKarma !== null ? `${view.trueKarma} — the worst in the harbor bar one man, and the Warden knows it` : "unknown to the Warden yet — the Registry holds the true file"}. The fakery's paper trail is the government's structural weakness. The government is a MAIN storyline: the Registry, the judges' leashes, the Ledger's protection all hang from it.`);
  }
  if (!cassianDiscovered(s)) {
    parts.push(`THE HAND IN THE DARK: the Warden's investigation stands at stage ${huntStage(s)} of 4. There IS a hand behind the villain and inside the government — the evidence for it is real, findable, and staged — but the Warden has NOT identified it: no name is known, to the Warden or to you. Do NOT name any mastermind, do not confirm any suspicion about any person's identity or role, and let no NPC speak a name the Warden has not earned through the investigation. A soft-spoken figure exists at the harbor's edges, unidentifiable, and that is all anyone may say.`);
  } else {
    parts.push(`THE QUIET MAN, KNOWN: the Warden's investigation has identified the hand in the dark — Cassian Wren, the Founder's great-grandson and the shadow founder Edmund's son, who took the shadow's whole file and refused its inheritance — and he knows he is known. THE STANDSTILL governs him and the government both: he holds the government's deepest secrets, which makes him irreplaceable and dangerous; the government wants him silenced but cannot move openly against a Founder's great-grandson without turning the harbor's questions on itself — so neither side moves in the open, and both hunt for a deniable way to move first, with the Warden as the door each side hopes to walk through. His leverage is exactly the secrets he actually holds, never more. His public standing stands at ${Math.round(s.r18.cassianStanding)}/100 (crashed at discovery; he claws it back by scapegoats, charity theater, turned witnesses, and frames — each play recorded, each record burnable as evidence) and his public karma at ${Math.round(s.r18.cassianPublicKarma)}. He now makes OPEN plays (${s.r18.openPlays} so far). ${s.r18.intentionsKnown ? "The Warden knows his TRUE INTENTIONS whole: bring the government down and take the harbor as ABSOLUTE MONARCH — his word law regardless of any score, the karma machine kept as a kneeling lesson. He is evil by nature, not by grievance: the warmth is performance all the way down, the lineage explains his position and knowledge and excuses nothing, and his deeds are done by proxies so his own karma — public and ledger alike — stays LAUNDERED clean wherever the manipulation cannot be attributed; proven attribution is the one thing that makes his number fall. He despises being given away above all things: since the name surfaced he is UNPREDICTABLE in the specific way of his rage (see the rage state in the Warden's book) — narrate him as genuinely dangerous and off-pattern now, never as the patient weather he was." : `His true intentions are ${s.r18.lifeStoryKnown ? "partly assembled — his life story is known; the intentions are the hunt's last stage" : "still the hunt's object — real, specific, and discoverable, never a ghost"}.`}`);
  }
  const openLeads = s.r18.leads.filter((l) => l.status === "open" || l.status === "verified");
  if (openLeads.length > 0)
    parts.push(`OPEN LEADS (${openLeads.length}): NPCs and officials have offered claims about the government and the dark — some true, some honestly mistaken, some planted. Their truth never changes once spoken; verification reveals it; a public accusation on a FALSE lead is charged to the Warden's own karma, as all false accusations are.`);
  if (s.r18.deemedNpc.length > 0)
    parts.push(`THE WORLD'S OWN BOOK: the harbor has deemed these souls evil by their own deeds' arithmetic, without the Warden's hand: ${s.r18.deemedNpc.map((id) => npcName(id)).join(", ")}. NPCs and characters are judged by the same law of consequences as the Warden — their heat, cells, kills, and kindnesses all move their own karma and standing, and the world adapts to THEM too.`);
  return parts.join(" ");
}
