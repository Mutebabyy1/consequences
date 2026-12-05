// Round sixteen — EVERY VILLAIN, BEATABLE FOR REAL.
//
// The chair is not a mood. Whoever holds it — Vex Halloran first,
// and every successor after — can be brought down by four named
// routes, each with prerequisites the Warden can work toward and
// check: the BLADE (a planned kill, cased and timed), the LAW (an
// evidence case and a trial that can be won or lost), the PURSE
// (the Ledger's own debts, bought and called in), and the ROT
// (their house turned against them — lieutenants down, standing
// collapsed, their own blood opened the door). The lieutenants,
// Corin Ash and the Widow Lace, have their own paths, and taking
// them down measurably weakens the chair. Successors inherit the
// book: the routes adapt to who they are — the cruel are vulnerable
// through their houses, the careful through their books.
//
// And the quiet man: Cassian Wren is beaten in his own register —
// proof. Clues are verified one by one; his counter-play (planted
// leads, paper that lies) must be seen through, and seeing through
// it is itself evidence. With enough verified proof the Warden
// chooses the ending of him: exposed to the harbor, driven out of
// it, or bargained with — at a price.
//
// Balance law, kept in the code: adaptation (guards hired, cases
// burned) raises a route's cost. It never closes the last door.

import {
applyEffects,
addJournal,
cassianDiscovered,
type GameState,
type NpcId,
} from "./types";
import { currentVillain, NPC_SKILL, villainTitleFor } from "./round7";
import { npcName, npcProwess, wardenProwess, NPC_TEMPER } from "./round12";
import { pushNews } from "./round8";
import { parentCruelty } from "./slain";

export type R16Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R16Result => ({ state, note });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const withR16 = (s: GameState, patch: Partial<GameState["r16"]>): GameState => ({
  ...s,
  r16: { ...s.r16, ...patch },
});
export { withR16 };

// ================= The chair, and who holds it =================

export function chairHolder(s: GameState): { id: string; name: string; title: string } {
  const v = currentVillain(s);
  return { id: v.holder, name: v.name, title: v.title };
}

/** What kind of holder they are — the routes bend around it. The
 *  cruel leave their houses full of grudges and their children full
 *  of doors; the careful keep books that can be stolen, bought, and
 *  read aloud in court. */
export function holderTemperament(s: GameState): { cruel: boolean; careful: boolean; label: string } {
  const { id } = chairHolder(s);
  if (id === "warden" || !id) return { cruel: false, careful: false, label: "" };
  const cruel = id === "vex" || parentCruelty(s, id) >= 50;
  const careful = (NPC_TEMPER[id] ?? 0.8) >= 1.2;
  return {
    cruel,
    careful,
    label: cruel
      ? "A cruel holder: their house is full of grudges, and grudges are doors. The rot runs faster against them."
      : careful
        ? "A careful holder: patient, papered, hard to catch in the open. Trials against them need a heavier case — but their books are their life, and books can be bought."
        : "Neither monster nor clerk: an ordinary hunger in an extraordinary chair. Every route runs at its honest price.",
  };
}

export const LIEUTENANT_IDS = ["corin", "lace"] as const;

/** A lieutenant's fate, read from the whole book: dead is dead,
 *  a cell is a cell, and flipped or ruined is forever. */
export function lieutenantDown(s: GameState, id: string): string {
  if (s.dead.includes(id as NpcId)) return "dead";
  if ((s.r14.npcJailed[id] ?? 0) > s.day) return "jailed";
  const fate = s.r16.lieutenants[id] ?? "";
  if (fate === "flipped" || fate === "ruined") return fate;
  if (fate === "jailed" && (s.r16.lieutenantDay[id] ?? 0) + 10 > s.day) return "jailed";
  return "";
}

export function lieutenantsDownCount(s: GameState): number {
  return LIEUTENANT_IDS.filter((id) => lieutenantDown(s, id) !== "").length;
}

/** The chair's strength in a straight contest: the holder's own
 *  prowess, the household guard, a living lieutenant on each flank,
 *  and whatever adaptation their fear has bought. */
export function chairStrength(s: GameState): number {
  const { id } = chairHolder(s);
  if (id === "warden" || !id) return 0;
  const standing = LIEUTENANT_IDS.filter((lid) => lieutenantDown(s, lid) === "").length;
  return npcProwess(s, id as NpcId) + 25 + standing * 8 + s.r16.chairGuardUp * 6;
}

function turnedChildOf(s: GameState, holderId: string): boolean {
  return Object.values(s.r13.slain).some(
    (r) => r.parentId === holderId && (r.path === "turned"),
  );
}

function insideDoorOpen(s: GameState, holderId: string): boolean {
  return Object.values(s.r13.slain).some(
    (r) => r.parentId === holderId && r.path === "turned",
  );
}

/** The chair falls without a death: tried, bankrupted, or deposed
 *  by their own house. The reign closes in the book, the holder is
 *  taken out of the game (the cells, or a boat they will not return
 *  on), and the Ledger's strongest standing hand takes the book —
 *  inheriting every route in this panel, adapted to who they are. */
export function deposeChair(s: GameState, how: string, jail: boolean): R16Result {
  const { id, name } = chairHolder(s);
  if (id === "warden" || !id)
    return done(s, "The chair is not held against you. There is nothing to bring down.");
  let cur = s;
  if (jail) {
    cur = {
      ...cur,
      r14: {
        ...cur.r14,
        npcJailed: { ...cur.r14.npcJailed, [id]: cur.day + 120 },
        npcHeat: { ...cur.r14.npcHeat, [id]: 100 },
      },
    };
  } else {
    cur = applyEffects(cur, { flags: [`deposed_${id}`] }).state;
  }
  cur = {
    ...cur,
    villainReigns: cur.villainReigns.map((r) =>
      r.toDay === 0 && r.holder === id ? { ...r, toDay: cur.day } : r,
    ),
  };
  const pool = ["corin", "lace", "rook", "ivo", "kasper", "sella", "harrow"]
    .filter((cand) => cand !== id && !cur.dead.includes(cand as NpcId) && lieutenantDown(cur, cand) === "")
    .sort((a, b) => (NPC_SKILL[b] ?? 0) - (NPC_SKILL[a] ?? 0));
  const successor = pool[0] ?? "";
  if (successor) {
    cur = {
      ...cur,
      villainId: successor,
      villainReigns: [
        ...cur.villainReigns,
        {
          holder: successor,
          name: npcName(successor),
          title: villainTitleFor(successor),
          fromDay: cur.day,
          toDay: 0,
          how,
        },
      ],
    };
  } else {
    cur = applyEffects(cur, { flags: ["chair_empty"] }).state;
  }
  cur = withR16(cur, {
    chairFalls: cur.r16.chairFalls + 1,
    chairCase: { witnesses: 0, ledgers: 0, turned: 0 },
    debtsHeld: 0,
    chairGuardUp: 0,
    casedDay: 0,
  });
  cur = pushNews(cur, "THE CHAIR FALLS",
    `${name} is finished — ${how}. The counting-house stood very quiet for one full minute, the way a house stands when its roofbeam is being measured for somebody else. ${successor ? `${npcName(successor)} holds the book now, and the harbor is already learning the new handwriting — and the new weaknesses, because the chair makes those too.` : "And no hand in the Ledger is left standing to take the book. The chair stands empty, and the harbor does not quite know what to do with the silence."}`,
    "plain", successor || "warden");
  cur = addJournal(cur, "A chair, emptied",
    `${name} is down, and I did it the slow way — which is the only way it was ever going to be done, whatever the harbor's songs say about knives in the night. ${how[0]!.toUpperCase()}${how.slice(1)}. The chair is just a chair. The book is just a book. And whoever sits next will find this page of mine waiting, the way I found the last one's. That is not a warning. It is a description of the furniture.`);
  return done(cur, successor
    ? `${name} is brought down — ${how}. The chair passes to ${npcName(successor)}, who inherits the book, the grudges, and every route in this panel, bent around who they are. The campaign's main objective is answered for this reign. The harbor goes on. It always goes on. That is the point of it.`
    : `${name} is brought down — ${how} — and no hand is left to take the book. The chair stands empty. The campaign's main objective is answered, wholly. What Vesskar becomes next is a question with no Creditor in it, for the first time in thirty years.`);
}

// ================= Route one: the blade =================

export function caseTheChair(s: GameState): R16Result {
  const { id, name } = chairHolder(s);
  if (id === "warden" || !id) return done(s, "There is no chair to case. You are what the harbor fears now.");
  if (s.gold < 10) return done(s, "Casing a house costs 10 gold — watchers watched, servants' drinks bought, a week's comings and goings written down.");
  const cur = { ...withR16(s, { casedDay: s.day }), gold: s.gold - 10 };
  return done(cur, `Cased. For three dawns you hold ${name}'s house in your head entire: the guard's rotation, the kitchen door's habits, the hour the lamps go down and the hour they don't. A planned operation, not a button — the strike, when it comes, comes inside that window or not at all.`);
}

export function strikeTheChair(s: GameState, rand: () => number = Math.random): R16Result {
  const { id, name } = chairHolder(s);
  if (id === "warden" || !id) return done(s, "There is no chair to strike. The harbor's fear has your address already.");
  if (s.dead.includes(id as NpcId)) return done(s, `${name} is already dead. The blade route is closed because it is complete.`);
  const cased = s.day - s.r16.casedDay <= 3 && s.r16.casedDay > 0;
  const inside = insideDoorOpen(s, id);
  const atk = wardenProwess(s) + (cased ? 15 : 0) + (inside ? 20 : 0) + rand() * 20;
  const def = chairStrength(s) + rand() * 15;
  if (atk > def) {
    const cur = applyEffects(s, {
      kill: id as NpcId,
      killBy: "warden",
      killCause: "by the Warden's planned hand — cased, timed, and finished in their own house",
      heat: 14,
    }).state;
    return done(withR16(cur, { chairFalls: cur.r16.chairFalls + 1 }),
      `${name} is dead — in their own house, on a night you chose weeks before it arrived${inside ? ", through a door their own blood opened" : ""}. It was not a fair fight. Fair was never the design; the design was arithmetic: their guard, their habits, your patience. The chair stands open now, and the harbor is doing its own arithmetic about who emptied it. The claim — or the refusal — waits in the story, where it always waits.`);
  }
  let cur = applyEffects(s, { health: -30, heat: 18 }).state;
  cur = withR16(cur, { chairGuardUp: clamp(cur.r16.chairGuardUp + 1, 0, 3), casedDay: 0 });
  return done(cur, `It goes wrong the way planned things go wrong: a guard where the pattern said none, a door that had been re-hung since the casing. You come out of ${name}'s house bleeding (−30 Health) and named (heat +18), and the chair — learning, the way it learns — hires more guard. The route is dearer now. It is not closed. Routes in this book do not close; they wait for a better-prepared Warden, or a weaker chair: a lieutenant down, a house rotted, a name already ruined.`);
}

// ================= Route two: the law =================

function caseGate(s: GameState): string {
  if (s.r16.caseDay === s.day) return "One piece of a case a dawn — evidence gathered faster than that is called a story, and judges can tell. Tomorrow, the next piece.";
  return "";
}

export function gatherWitness(s: GameState): R16Result {
  const gate = caseGate(s);
  if (gate) return done(s, gate);
  if (s.r16.chairCase.witnesses >= 3) return done(s, "Three witnesses stand ready. A fourth would be a crowd, and crowds make judges nervous.");
  if (s.gold < 15) return done(s, "A witness costs 15 gold — protection, a new door for their house, and the harbor's price for courage.");
  const cur = {
    ...withR16(s, {
      chairCase: { ...s.r16.chairCase, witnesses: s.r16.chairCase.witnesses + 1 },
      caseDay: s.day,
    }),
    gold: s.gold - 15,
  };
  return done(cur, `A witness stands ready (${cur.r16.chairCase.witnesses} of 3): somebody who carried the chair's orders, saw the room, and will say so in front of a judge — because you made it survivable for them to say it. Testimony is the law route's bricks. The case is in the Villains panel, where you can watch it grow.`);
}

export function stealLedgerPage(s: GameState): R16Result {
  const gate = caseGate(s);
  if (gate) return done(s, gate);
  if (s.r16.chairCase.ledgers >= 2) return done(s, "Two pages of the book itself. A third would be greed, and greed is how cases get thrown out.");
  const door = s.playerClass === "shadow" || s.r14.watch.coverFaction === "ledger" || s.businesses.length > 0;
  if (!door) return done(s, "Pages of the chair's own book don't walk out for strangers. Come at them as a Shadow, from inside a Ledger cover, or as a business rival whose clerks are already in the building — one of those doors must be open first.");
  if (s.gold < 25) return done(s, "A page of the book costs 25 gold — a clerk's courage is real, and it is priced like it.");
  const cur = {
    ...withR16(s, {
      chairCase: { ...s.r16.chairCase, ledgers: s.r16.chairCase.ledgers + 1 },
      caseDay: s.day,
    }),
    gold: s.gold - 25,
  };
  return done(cur, `A page of the book itself, copied fair and witnessed (${cur.r16.chairCase.ledgers} of 2): the chair's own arithmetic, in the chair's own hand, saying the quiet parts in columns. Judges love paper. Paper doesn't get frightened, doesn't get bought twice, and doesn't die of anything but fire — which is why this copy sleeps somewhere the chair's people will never think to burn.`);
}

export function turnContingency(s: GameState): R16Result {
  const gate = caseGate(s);
  if (gate) return done(s, gate);
  if (s.r16.chairCase.turned >= 2) return done(s, "Two of the chair's own, turned and sworn. The case has all the inside voices it can carry.");
  const flippedLt = LIEUTENANT_IDS.some((id) => s.r16.lieutenants[id] === "flipped");
  const near = (["corin", "lace", "rook"] as NpcId[]).some((id) => (s.relationships[id] ?? 0) >= 20 && !s.dead.includes(id));
  if (!flippedLt && !near) return done(s, "A contingency turns when somebody inside the house already half-wants to: bring Corin, Lace, or Rook to regard 20 or better — or flip a lieutenant outright in their own panel below — and the chair's own machinery starts testifying.");
  const cur = withR16(s, {
    chairCase: { ...s.r16.chairCase, turned: s.r16.chairCase.turned + 1 },
    caseDay: s.day,
  });
  return done(cur, `One of the chair's own contingencies — a clause, a courier, a name kept for emergencies — now answers to you (${cur.r16.chairCase.turned} of 2). In court this is the voice that makes judges lean forward: not an enemy's accusation, but the house's own machinery, testifying against the house.`);
}

export function caseEvidence(s: GameState): number {
  const c = s.r16.chairCase;
  return c.witnesses + c.ledgers * 2 + c.turned * 2;
}

export function trialThreshold(s: GameState): number {
  return holderTemperament(s).careful ? 7 : 6;
}

export function bringToTrial(s: GameState, rand: () => number = Math.random): R16Result {
  const { id, name } = chairHolder(s);
  if (id === "warden" || !id) return done(s, "There is no chair to try. The harbor tries its Wardens in other rooms.");
  const evidence = caseEvidence(s);
  const need = trialThreshold(s);
  if (evidence < need)
    return done(s, `The case holds ${evidence} of the ${need} weight a judge needs to take ${name} into a courtroom and keep them there. ${holderTemperament(s).careful ? "A careful holder's paper is armor; the case must be heavier. " : ""}Witnesses weigh 1, the book's own pages 2, a turned contingency 2. Build it in this panel — every piece is a thing you can do.`);
  const score = evidence * 9 + s.reputation / 5 + rand() * 18;
  const defense = 55 + s.r16.chairGuardUp * 5 + (holderTemperament(s).careful ? 8 : 0) + rand() * 12;
  if (score > defense) {
    const res = deposeChair(s, "tried in open court on the Warden's evidence — witnesses, the book's own pages, the house's own machinery — and convicted", true);
    return res;
  }
  let cur = applyEffects(s, { heat: 10, reputation: -3 }).state;
  cur = withR16(cur, {
    chairCase: { witnesses: cur.r16.chairCase.witnesses, ledgers: 0, turned: 0 },
    chairGuardUp: clamp(cur.r16.chairGuardUp + 1, 0, 3),
  });
  return done(cur, `The case fails — not on its facts, which held, but on the room: a judge who owed the chair a season, a page ruled a copy of a copy, a witness who found their courage priced overnight. The paper burns (the pages and the turned voices are spent; the witnesses, being people, remain). Heat +10, and the chair hires counsel and guard. The law route is dearer now. It is not closed: cases can be rebuilt, and judges, unlike chairs, rotate.`);
}

// ================= Route three: the purse =================

export function buyLedgerDebt(s: GameState): R16Result {
  if (s.r16.debtsHeld >= 3) return done(s, "You hold three of the Ledger's debts already — enough paper to be a weather system. Call them in, or hold them as a threat, but buy no more until some are spent.");
  if (s.gold < 70) return done(s, "Another house's debt against the Ledger costs 70 gold at the Counting-House — bought quiet, at a discount, from somebody who wanted out of the chair's book.");
  const cur = { ...withR16(s, { debtsHeld: s.r16.debtsHeld + 1 }), gold: s.gold - 70 };
  return done(cur, `Bought: a real debt, owed TO the Ledger's operations, now owed to you (${cur.r16.debtsHeld} held). Somewhere in the counting-house a clerk has updated a column and felt the floor tilt without knowing why. Two debts, called in together, is a margin call. The chair has never once been on the receiving end of one. That is about to be educational.`);
}

export function callInDebts(s: GameState): R16Result {
  const { name } = chairHolder(s);
  if (s.r16.debtsHeld < 2)
    return done(s, `Calling in takes two debts at once — one is a bill; two, arriving the same morning, is a run. You hold ${s.r16.debtsHeld}. Buy the paper in this panel (70 gold a debt) until the arithmetic frightens a counting-house.`);
  let cur = withR16(s, { debtsHeld: s.r16.debtsHeld - 2, debtsCalled: s.r16.debtsCalled + 1 });
  cur = applyEffects(cur, { factions: { ledger: -10 } }).state;
  if (cur.r16.debtsCalled >= 2) {
    return deposeChair(cur, "bankrupted in the open — their own debts bought up and called in until the counting-house could not answer its own bells", false);
  }
  return done(cur, `Called in. Two debts, one morning, no warning the harbor believes: the counting-house pays out of its strong-room, calls in three loans of its own by noon, and by dusk ${name}'s operations are selling paper at prices that make clerks weep into the columns. The Ledger's standing cracks (−10). Once more like that — two more debts, bought and called — and the chair falls to arithmetic, which has never lost a fight it was allowed to finish.`);
}

// ================= Route four: the rot =================

export function rotConditions(s: GameState): { label: string; met: boolean }[] {
  const { id } = chairHolder(s);
  const temp = holderTemperament(s);
  return [
    { label: "A lieutenant of the chair is down (dead, celled, flipped, or ruined)", met: lieutenantsDownCount(s) >= 1 },
    { label: "The Pale Ledger's standing with the harbor has collapsed (30 or under)", met: (s.factions.ledger ?? 50) <= 30 },
    {
      label: temp.cruel
        ? "The holder's own blood has turned — a child of the house opened the inside door (a cruel holder's house is full of such doors)"
        : "The holder's own blood has turned — a child of the house chose against them",
      met: turnedChildOf(s, id),
    },
  ];
}

export function raiseTheRot(s: GameState): R16Result {
  const { id } = chairHolder(s);
  if (id === "warden" || !id) return done(s, "There is no house to rot. The chair is yours, and so is the mildew.");
  const conds = rotConditions(s);
  const met = conds.filter((c) => c.met).length;
  const need = 2;
  if (met < need) {
    const missing = conds.filter((c) => !c.met).map((c) => c.label);
    return done(s, `The house is not rotten enough to fall — ${met} of the ${need} timbers gone. Still standing: ${missing.join("; ")}. Every one of those is a thing you can do: a lieutenant in the panel below, the Ledger's standing in every dealing you refuse them, and the house's own children, whose choices the Children of the Slain book already tracks.`);
  }
  return deposeChair(s, "deposed by their own house — lieutenants gone, standing collapsed, the rot the Warden cultivated for seasons finally reaching the beam the chair sits on", false);
}

// ================= The lieutenants =================

export function moveOnLieutenant(
  s: GameState,
  id: string,
  route: "kill" | "expose" | "flip" | "ruin",
  rand: () => number = Math.random,
): R16Result {
  if (!LIEUTENANT_IDS.includes(id as (typeof LIEUTENANT_IDS)[number]))
    return done(s, "The book keeps two lieutenants: Corin Ash and the Widow Lace.");
  const name = npcName(id);
  const down = lieutenantDown(s, id);
  if (down) return done(s, `${name} is already ${down}. The chair already feels the missing flank; spend yourself on the other one, or on the chair itself.`);
  const weaken = (cur: GameState, fate: string): GameState => {
    let next = withR16(cur, {
      lieutenants: { ...cur.r16.lieutenants, [id]: fate },
      lieutenantDay: { ...cur.r16.lieutenantDay, [id]: cur.day },
    });
    next = applyEffects(next, { factions: { ledger: -5 } }).state;
    next = pushNews(next, "A FLANK, TAKEN",
      `${name} — the chair's own lieutenant — is ${fate === "dead" ? "dead" : fate === "jailed" ? "in the Salt Cells" : fate === "flipped" ? "gone over to the other side of the book" : "ruined, their operations seized and their name struck from the counting-house door"}. The chair sits measurably weaker tonight: a guard rotation unmanned, a book unkept, a flank open. The harbor has noticed. The harbor always notices arithmetic.`,
      "plain", id);
    return next;
  };
  if (route === "kill") {
    const atk = wardenProwess(s) + rand() * 20;
    const def = npcProwess(s, id as NpcId) + 10 + rand() * 15;
    if (atk > def) {
      const cur = applyEffects(s, {
        kill: id as NpcId,
        killBy: "warden",
        killCause: "by the Warden's hand — a lieutenant of the chair, taken off the board",
        heat: 12,
      }).state;
      return done(weaken(cur, "dead"), `${name} is dead, by your hand, in the open arithmetic of the thing: their prowess against yours, and yours was the larger number tonight. The chair's flank is gone (the Ledger's standing −5), and every route against the chair itself just got cheaper. Their children, if the book has them, will make their own choices about you — that machinery is already turning.`);
    }
    const cur = applyEffects(s, { health: -18, heat: 12 }).state;
    return done(cur, `${name} was ready — lieutenants of the chair usually are. You come away bleeding (−18 Health) and named (heat +12), and they come away warned. Grow, case them like the chair, or take them by paper instead of steel: exposure, a flip, a ruin. The book keeps all four doors for a reason.`);
  }
  if (route === "expose") {
    const heat = s.r14.npcHeat[id] ?? 0;
    if (s.r16.chairCase.witnesses < 1 && heat < 25)
      return done(s, `Exposure needs something to expose WITH: a witness standing ready (the law route's first brick) or the Watch's own heat on ${name} at 25 or better — their schemes, when they fail, write that page for you.`);
    let cur = {
      ...s,
      r14: {
        ...s.r14,
        npcJailed: { ...s.r14.npcJailed, [id]: s.day + 10 },
        npcHeat: { ...s.r14.npcHeat, [id]: 70 },
      },
    };
    cur = weaken(cur, "jailed");
    return done(cur, `Exposed, in a room with a clerk in it: the paper lands, the Watch moves, and ${name} spends ten dawns in the Salt Cells learning the names of the stones. The chair's flank stands empty meanwhile (the Ledger −5) — and a lieutenant who has been celled once prices their loyalty differently forever after.`);
  }
  if (route === "flip") {
    const regard = s.relationships[id as NpcId] ?? 0;
    if (regard < 15)
      return done(s, `${name} flips for a reason, not a speech: bring your regard with them to 15 or better — gifts, mercy, work shared, their enemies answered — and the offer lands on prepared ground. At ${Math.round(regard)}, it would land on stone.`);
    let cur = applyEffects(s, { npcs: { [id as NpcId]: 10 } }).state;
    cur = withR16(cur, {
      chairCase: {
        ...cur.r16.chairCase,
        turned: clamp(cur.r16.chairCase.turned + 1, 0, 2),
      },
    });
    cur = weaken(cur, "flipped");
    return done(cur, `Flipped. ${name} did the arithmetic every lieutenant does in the small hours — what the chair pays, what the chair costs, whose name the warrants will carry when the music stops — and chose the side of the book with a future in it. They are the chair's flank no longer (the Ledger −5), and their voice now counts as a turned contingency in the chair's case. The chair will feel this one in its sleep.`);
  }
  // ruin
  if (s.gold < 60 || (s.businesses.length === 0 && s.bank.savings < 100))
    return done(s, `Ruin is a rich Warden's weapon: 60 gold in hand and a business of your own (or 100 banked) to squeeze their operations through. At present the arithmetic declines. Build the purse first — the market and the bank are both in this harbor for a reason.`);
  let cur = { ...s, gold: s.gold - 60 };
  cur = applyEffects(cur, { factions: { ledger: -1 } }).state;
  cur = weaken(cur, "ruined");
  return done(cur, `Ruined, at the price of 60 gold and a season of quiet pressure through your own ${s.businesses.length > 0 ? "business" : "accounts"}: ${name}'s operations are seized by their own creditors, their factors scattered, their name struck from the counting-house door in the small hand used for the finished. The chair's flank is gone (the Ledger −5), and no warrant was ever written with your name on it. Money is the cleanest knife in this harbor. It is also, not coincidentally, the one the chair understands best.`);
}

// ================= The routes, as the panel shows them =================

export interface RouteStep { label: string; done: boolean }
export interface RouteStatus {
  id: string;
  name: string;
  steps: RouteStep[];
  ready: boolean;
  note: string;
}

export function chairRoutes(s: GameState): RouteStatus[] {
  const { id } = chairHolder(s);
  const temp = holderTemperament(s);
  const cased = s.r16.casedDay > 0 && s.day - s.r16.casedDay <= 3;
  const evidence = caseEvidence(s);
  const need = trialThreshold(s);
  const conds = rotConditions(s);
  return [
    {
      id: "blade",
      name: "The blade — a planned killing",
      steps: [
        { label: "Case the house (10 gold) — the window lasts three dawns", done: cased },
        { label: "Grow past their guard: your prowess against the chair's strength, shown below", done: wardenProwess(s) + 15 >= chairStrength(s) },
        { label: "Or open the inside door — their own turned child (the Children of the Slain book)", done: insideDoorOpen(s, id) },
        { label: "Take a lieutenant down first to strip the flank (+8 of their strength, each)", done: lieutenantsDownCount(s) >= 1 },
      ],
      ready: true,
      note: "Always available, never free: a failed strike wounds you, names you, and teaches the chair to hire guard. It raises the price. It does not close the door.",
    },
    {
      id: "law",
      name: "The law — evidence, then a trial",
      steps: [
        { label: `Witnesses standing ready (${s.r16.chairCase.witnesses}/3, worth 1 each)`, done: s.r16.chairCase.witnesses >= 1 },
        { label: `Pages of the chair's own book (${s.r16.chairCase.ledgers}/2, worth 2 each)`, done: s.r16.chairCase.ledgers >= 1 },
        { label: `Turned contingencies (${s.r16.chairCase.turned}/2, worth 2 each)`, done: s.r16.chairCase.turned >= 1 },
        { label: `Case weight ${evidence} of ${need} needed to file${temp.careful ? " (a careful holder's paper is armor: the bar is higher)" : ""}`, done: evidence >= need },
      ],
      ready: evidence >= need,
      note: "Trials are winnable and losable on the evidence's strength — a lost case burns the paper, never the witnesses, and never the route.",
    },
    {
      id: "purse",
      name: "The purse — their debts, called in",
      steps: [
        { label: `Ledger debts bought and held (${s.r16.debtsHeld}/3, 70 gold each)`, done: s.r16.debtsHeld >= 2 },
        { label: `First call-in: two debts, one morning (${s.r16.debtsCalled}/2)`, done: s.r16.debtsCalled >= 1 },
        { label: "Second call-in: the counting-house cannot answer its bells", done: s.r16.debtsCalled >= 2 },
      ],
      ready: s.r16.debtsHeld >= 2,
      note: "Pure arithmetic, fought with the bank and the market. No warrant, no blood — and the chair, of all things, cannot plead with a column of figures.",
    },
    {
      id: "rot",
      name: "The rot — their house against them",
      steps: conds.map((c) => ({ label: c.label, done: c.met })),
      ready: conds.filter((c) => c.met).length >= 2,
      note: "Two timbers gone and the house comes down by its own weight. The slowest route, and the one no guard can be hired against.",
    },
  ];
}

// ================= The quiet man: proof against Cassian =================

export const FALSE_LEAD_POOL: { id: string; title: string }[] = [
  { id: "lead_ferryman", title: "A ferryman swears the quiet man drowned in the Fever Winter — body seen, bell rung, name in a parish hand" },
  { id: "lead_register", title: "A burial register page, offered quietly: a Wren, buried young, in a clerk's parish — the line ended, the seller swears" },
  { id: "lead_grandmother", title: "An old woman's testimony: she knew Cassian Wren's grandmother, and the family, and the grave with his mother's name" },
  { id: "lead_debtor", title: "A debtor's confession, written and sealed: the quiet man's book is a copy, its maker a Guild clerk named Brandt" },
];

export function proofScore(s: GameState): number {
  return s.r16.verifiedClues.length + s.r16.counterproof;
}

export function verifyClue(s: GameState, clueId: string): R16Result {
  if (s.r16.cassianDone) return done(s, "The quiet man's file is closed — by your hand, in the manner you chose. What remains is the harbor learning to live in the weather after him.");
  if (!s.shadow.clues.includes(clueId)) return done(s, "You cannot verify a fact you do not hold. The clues themselves are earned in the Deep Game — the shadow missions, the kin, the favors counted carefully.");
  if (s.r16.verifiedClues.includes(clueId)) return done(s, "Already verified — genuine paper, dated and witnessed. It counts, and it will keep counting.");
  if (s.familyActs["verify_clue"] === s.day) return done(s, "One verification a dawn. Paper this old takes a day to authenticate honestly — the Temple's clerks do not hurry, which is rather the point of them.");
  if (s.gold < 12) return done(s, "Authentication costs 12 gold — the Temple vault's fee, a clerk's day, and the price of a second clerk to watch the first.");
  const cur = {
    ...withR16(s, { verifiedClues: [...s.r16.verifiedClues, clueId] }),
    gold: s.gold - 12,
    familyActs: { ...s.familyActs, verify_clue: s.day },
  };
  return done(cur, `Verified (${cur.r16.verifiedClues.length} facts now stand as genuine paper): the clerks compared hands, dates, and watermarks, and the fact held. This is how the weather is beaten — not with a louder accusation, but with paper he cannot contextualize away. Proof: ${proofScore(cur)}. Expose him at 8 with his true name verified; drive him out at 6; bargain at 4.`);
}

export function checkLead(s: GameState, leadId: string): R16Result {
  const lead = s.r16.falseLeads.find((l) => l.id === leadId);
  if (!lead) return done(s, "That tip is no longer on the table — checked, spent, or withdrawn by whoever planted it.");
  if (s.gold < 8) return done(s, "Checking a tip costs 8 gold — a day of asking the kind of questions that get remembered.");
  let cur = {
    ...withR16(s, {
      falseLeads: s.r16.falseLeads.filter((l) => l.id !== leadId),
      checkedLeads: [...s.r16.checkedLeads, leadId],
    }),
    gold: s.gold - 8,
  };
  if (leadId === "lead_register" && !cur.shadow.clues.includes("fever_register")) {
    cur = {
      ...cur,
      shadow: { ...cur.shadow, clues: [...cur.shadow.clues, "fever_register"] },
      r16: { ...cur.r16, counterproof: cur.r16.counterproof + 1 },
    };
    return done(cur, "A plant with a pearl in it: the register page was forged — modern ink on old paper, a plant meant to close the Fever Winter line of inquiry forever. But the forger copied a real page to work from, and the copy betrays the original's contents: the Fever Winter burial register is real, and its witness is who you thought. The genuine clue is yours now, written up under the shadow — and the forgery itself is proof of the counter-play (+1 proof). He plants paper. You have begun keeping the receipts.");
  }
  cur = withR16(cur, { counterproof: cur.r16.counterproof + 1 });
  return done(cur, `A plant, seen through: "${lead.title}" — the paper is wrong, the witness owes money to a quiet creditor, and the whole thing was built to send you confidently in a wrong direction. Burn it, and count what it proves (+1 proof): somebody with a lifetime of patience is spending it on misleading YOU, specifically. That is not wind. That is weather, reacting. Proof: ${proofScore(cur)}.`);
}

export function unmaskCassian(s: GameState, outcome: "expose" | "drive" | "bargain"): R16Result {
  if (s.r16.cassianDone)
    return done(s, "It is done, in the manner you chose. The harbor keeps the result; so, somewhere, does he.");
  const proof = proofScore(s);
  const nameVerified = s.r16.verifiedClues.includes("true_name");
  if (outcome === "expose") {
    if (proof < 8 || !nameVerified)
      return done(s, `Exposure takes proof 8 with his true name among the verified paper — you hold proof ${proof}${nameVerified ? "" : ", and the true name itself is not yet verified"}. Anything less and he dismantles it in the room, courteously, the way the Deep Game's first confrontation already taught you. Build the file. It can be built: every clue in it exists, and every plant he sends you is a brick for your side once seen through.`);
    let cur = applyEffects(s, {
      factions: { ledger: -15 },
      npcs: { cassian: -60 },
      reputation: 6,
      flags: ["shadow_unmasked", "cassian_exposed"],
      worldNote: "The quiet man has been exposed — not accused, EXPOSED: verified paper, laid in order, in rooms where records are kept and clerks are paid to be unimpressed.",
    }).state;
    cur = withR16(cur, { cassianDone: "exposed" });
    cur = pushNews(cur, "THE WEATHER, NAMED IN FULL",
      "It was not a scene. Scenes are his country. It was a filing: the Warden's verified case against Cassian Wren — the Founder's great-grandson, the shadow founder's son, the hand his house taught — laid before clerks, judges, and the Temple's vault in a single morning, each fact authenticated, each plant he had seeded identified and filed as evidence of the pattern. By dusk the harbor's weather had a name, a claim, a bloodline, and a target painted by his own house's oldest law: what is written cannot be unwritten. He remains in Vesskar. He will never be weather again — only a man, findable, answerable, and mortal in the only way he ever feared.",
      "for", "warden");
    return done(cur, "Exposed — wholly, on verified paper, in the only rooms that count. He does not rage; it isn't in the hand. He bows, precisely, to the arithmetic of it: a lifetime of being unfindable, ended by a Warden who did the clerks' work. The Ledger loses its hidden creditor's shadow (−15 standing) and the harbor gains a story it will tell for a hundred years. You have beaten the quiet man in his own register. There was no other register he could be beaten in.");
  }
  if (outcome === "drive") {
    if (proof < 6)
      return done(s, `Driving him out takes proof 6 — enough that every door he knocks on has read the file. You hold ${proof}. He leaves when staying costs more than leaving, and not a fact sooner.`);
    let cur = applyEffects(s, {
      factions: { ledger: -10 },
      npcs: { cassian: -40 },
      flags: ["shadow_unmasked", "cassian_gone"],
      worldNote: "Cassian Wren has left Vesskar. No scene, no farewell — a berth on a night boat, a room found swept, a book-shaped absence in the harbor's weather.",
    }).state;
    cur = withR16(cur, { cassianDone: "driven out" });
    cur = pushNews(cur, "A QUIET DEPARTURE",
      "Nobody saw him go, which is how the harbor knows it was him. Cassian Wren — the quiet man, the weather, the hand that does not change — has left Vesskar, driven not by any blade (blades were always beneath the problem) but by a file: verified, growing, and priced into every room he entered. A man who can be found can be followed. A man who can be followed leaves. The Pale Ledger keeps his chair warm out of habit. The harbor is learning what its sky looks like without him in it.",
      "plain", "warden");
    return done(cur, "Driven out. Not killed — he was never killable in the way knives mean — but made findable, and findable men with a government's worth of enemies do their own leaving. The night boat, the swept room, the favors suddenly unowned. Somewhere he is beginning again in a smaller harbor, under a name with no famous blood in it. It will not be this one. This one is yours.");
  }
  if (proof < 4)
    return done(s, `Even the bargain takes proof 4 — he does not negotiate with people he can simply wait out. You hold ${proof}. Four verified facts, and he will come to the table himself. He always knows the count. So, now, do you.`);
  let cur = applyEffects(s, {
    gold: 120,
    power: 5,
    karma: -10,
    npcs: { cassian: 15 },
    flags: ["cassian_bargain"],
    worldNote: "A bargain was struck somewhere quiet, between the Warden and the weather. The harbor felt it the way it feels a tide change: without seeing anything move.",
  }).state;
  cur = withR16(cur, { cassianDone: "bargained" });
  return done(cur, "The bargain, struck in a room with no clerk — his one concession, and he made it sound like yours: the shadow's file on your house — the one his father's office opened and he inherited with the rest of the knowledge — is closed, sealed, and struck from the working shelves, forever, in the only erasure his law allows: one he performs himself. In exchange, your file on HIM burns (his copy of the arithmetic, not yours — you kept yours; he knows; he respects it), and 120 gold and a certain weight in rooms change hands. You have not beaten him. You have done the thing almost no one manages: you have made the weather sign a treaty. What it cost your soul is between you and the mirror (−10 karma). He will keep his word. It is the only currency he has never once debased.");
}

// ================= The dawn: counter-play and adaptation =================

export function processDawn16(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  let cur = s;

  // His counter-play: once the Warden's file grows teeth, the plants
  // begin — plausible paper, priced witnesses, doors that close.
  if (
    !cur.r16.cassianDone &&
    cur.shadow.clues.length >= 3 &&
    cur.r16.falseLeads.length < 3 &&
    rand() < 0.07
  ) {
    const fresh = FALSE_LEAD_POOL.filter(
      (l) => !cur.r16.falseLeads.some((f) => f.id === l.id) && !cur.r16.checkedLeads.includes(l.id),
    );
    if (fresh.length > 0) {
      const lead = fresh[Math.floor(rand() * fresh.length)]!;
      cur = withR16(cur, { falseLeads: [...cur.r16.falseLeads, lead] });
      notes.push(`A tip surfaces, priced like truth and twice as confident: "${lead.title}". It waits in the Villains panel, unverified. Some tips in this harbor are gold. Some are his handwriting. Checking costs 8 gold — and a plant seen through is worth proof, because only a real pattern needs defending.`);
    }
  }

  // The chair adapts: a growing case hires guards and counsel. Cost
  // rises; no door closes.
  const evidence = caseEvidence(cur);
  if (evidence >= 4 && cur.r16.chairGuardUp < 2 && rand() < 0.1) {
    cur = withR16(cur, { chairGuardUp: cur.r16.chairGuardUp + 1 });
    notes.push("The chair has felt the case growing and answered the way chairs do: more guard on the door, better counsel on retainer. Every route against them costs a little more tonight. None of them cost everything. That is the difference between a harbor that adapts and a story that cheats.");
  }

  return { state: cur, notes };
}

/** What the freeform judge must know about round sixteen: the chair
 *  is beatable, the routes are real, and the quiet man's file is
 *  measured in verified proof, not vibes. */
export function round16ContextLine(s: GameState): string {
  const parts: string[] = [];
  const { id, name } = chairHolder(s);
  if (id && id !== "warden") {
    const routes = chairRoutes(s);
    const ready = routes.filter((r) => r.ready).map((r) => r.id);
    parts.push(`The chair is held by ${name} and is genuinely beatable: the Villains panel tracks four routes (blade, law, purse, rot) with visible steps${ready.length ? ` — ready now: ${ready.join(", ")}` : ""}. Lieutenants down: ${lieutenantsDownCount(s)} of 2. NPCs must never treat the chair as untouchable or the routes as decorative.`);
  }
  if (!s.r16.cassianDone && s.shadow.clues.length > 0) {
    // THE NAME LAW (round eighteen): until the investigation earns
    // the name, the judge hears of a hand, never a person.
    parts.push(cassianDiscovered(s)
      ? `The case against Cassian Wren stands at proof ${proofScore(s)} (verified clues ${s.r16.verifiedClues.length}, plants seen through ${s.r16.counterproof}). He is beatable by proof: expose at 8 with his true name verified, drive out at 6, bargain at 4. He plants false leads; the Warden can see through them.`
      : `The case against the hand in the dark stands at proof ${proofScore(s)} (verified clues ${s.r16.verifiedClues.length}, plants seen through ${s.r16.counterproof}). The Warden has NOT identified who the hand belongs to — no name is known, and you must never supply one, hint at one, or let any character speak one. The hand is beatable by proof: expose at 8 with a true name verified, drive out at 6, bargain at 4. It plants false leads; the Warden can see through them.`);
  }
  if (s.r16.cassianDone)
    parts.push(`The quiet man has been dealt with by the Warden's hand: ${s.r16.cassianDone}. The weather is changed for good.`);
  return parts.join(" ");
}
