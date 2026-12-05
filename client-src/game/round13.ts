// Round thirteen (first stone) — THE CHILDREN CHOOSE.
//
// The decision itself lives in slain.ts (pure, shared with round
// eight's death loop). This module is everything that makes the
// decision LIVE: the chair's children exist before the chair falls;
// treatment drifts with the killer's conduct and roads change;
// penance can be paid or refused; a cruel parent's child may open
// the inside door while the parent still breathes; and a grown
// child's revenge against an NPC killer resolves in the web like
// anyone else's. The harbor reads all of it — stance, tree, news.

import {
CAST,
addJournal,
applyEffects,
type GameState,
type LineageEntry,
type NpcId,
type SlainChildRecord,
} from "./types";
import { pushNews } from "./round8";
import { npcName, npcProwess, wardenProwess } from "./round12";
import {
childBondFor,
decidePath,
lineageAge,
parentCruelty,
pathNote,
penanceFor,
withR13,
} from "./slain";

export type R13Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R13Result => ({ state, note });

const CHAIR_CHILD_NAMES = [
  "Sable", "Corvin", "Maera", "Talin", "Odric", "Vesna", "Halle", "Rurik",
];

function setRecord(s: GameState, rec: SlainChildRecord): GameState {
  return withR13(s, { slain: { ...s.r13.slain, [rec.lineageId]: rec } });
}

function appendTreeNote(s: GameState, lineageId: string, text: string): GameState {
  return {
    ...s,
    lineage: s.lineage.map((e) =>
      e.id === lineageId ? { ...e, note: `${e.note} ${text}`.trim() } : e,
    ),
  };
}

function entryOf(s: GameState, lineageId: string): LineageEntry | undefined {
  return s.lineage.find((e) => e.id === lineageId);
}

function ageOf(s: GameState, rec: SlainChildRecord): number {
  const e = entryOf(s, rec.lineageId);
  return e ? lineageAge(s, e) : 99;
}

// ================= The chair has children =================

/** Whoever holds the villain's chair has a household, and the
 *  harbor knows it: once per reign, the chair's children enter the
 *  tree — old enough to have formed their own view of the parent
 *  the harbor fears. Seeded at dawn, in the open, like every other
 *  harbor birth: the tree is the record, and the record is fair. */
export function seedChairKin(s: GameState, rand: () => number = Math.random): GameState {
  const holder = s.villainId;
  if (!holder || s.day < 3) return s;
  if (s.r13.chairKinSeededFor === holder) return s;
  const holderName = npcName(holder);
  if (s.dead.includes(holder as NpcId)) return s;
  const count = 1 + (rand() < 0.55 ? 1 : 0);
  let cur = withR13(s, { chairKinSeededFor: holder });
  for (let i = 0; i < count; i++) {
    const name = CHAIR_CHILD_NAMES[Math.floor(rand() * CHAIR_CHILD_NAMES.length)]!;
    if (cur.lineage.some((e) => e.name === name && e.parents.includes(holderName))) continue;
    const years = 10 + Math.floor(rand() * 8); // 10..17 — old enough to judge
    cur = {
      ...cur,
      lineage: [
        ...cur.lineage,
        {
          id: `chair_${holder}_${i}_${name.toLowerCase()}`,
          name,
          parents: `${holderName} & a spouse the harbor rarely sees`,
          generation: 2,
          bornDay: cur.day - years * 2,
          diedDay: 0,
          note: `A child of the chair, raised in the counting-house's shadow. The harbor watches the villain's children the way it watches weather over the harbor mouth — and the children, who did not choose the chair, watch back.`,
        },
      ].slice(-160),
    };
  }
  return cur;
}

// ================= Treatment & shifting roads =================

function driftRecord(
  cur: GameState,
  rec: SlainChildRecord,
  rand: () => number,
  note: (t: string) => void,
): GameState {
  if (rec.settled || rec.parentAlive) return cur;
  let r = { ...rec };

  // The funeral test: the killer who stood at the grave is read
  // differently by the house forever after.
  if (r.killer === "warden" && !r.funeralHonored && r.parentId) {
    const pending = cur.r12.funerals.includes(r.parentId as NpcId);
    if (pending) r.funeralSeen = true;
    else if (r.funeralSeen) {
      r = { ...r, funeralHonored: true, treatment: Math.min(100, r.treatment + 10) };
      note(`${r.name} saw you stand at ${r.parentName}'s grave. Houses keep that list too — the short one, of who came.`);
    }
  }

  // A kind killer's reputation reaches the house on its own.
  if (r.killer === "warden" && cur.karma >= 25 && r.treatment < 30)
    r = { ...r, treatment: r.treatment + 1 };

  // Children too young to decide grow into the decision.
  const age = ageOf(cur, r);
  if (r.path === "undecided" && age >= 8) {
    const path = decidePath(r.bond, r.cruelty, r.treatment, age);
    r = { ...r, path, decidedDay: cur.day, penanceGold: path === "forgive" ? penanceFor(r.bond, r.treatment) : 0, majority: age >= 16 };
    cur = appendTreeNote(cur, r.lineageId, pathNote(r.name, r.parentName, r.killer === "warden" ? "the Warden" : npcName(r.killer), path));
    note(`${r.name} has come of age enough to decide what ${r.parentName}'s death makes them. The harbor reads the decision in their stance before they ever say it.`);
  }

  // Majority: the decision is made again, as an adult, once.
  if (!r.majority && age >= 16 && r.path !== "undecided") {
    const path = decidePath(r.bond, r.cruelty, r.treatment, age);
    r = { ...r, majority: true };
    if (path !== r.path) {
      const was = r.path;
      r = { ...r, path, decidedDay: cur.day, penanceGold: path === "forgive" ? penanceFor(r.bond, r.treatment) : r.penanceGold };
      cur = appendTreeNote(cur, r.lineageId, pathNote(r.name, r.parentName, r.killer === "warden" ? "the Warden" : npcName(r.killer), path));
      note(`${r.name} is grown now, and has re-decided ${r.parentName}'s account as an adult — the road changes from what grief first chose (${was}) to what the years have argued. The tree records the new road.`);
      if (was === "revenge" && path !== "revenge" && r.killer === "warden") {
        cur = { ...cur, revengeDue: cur.revengeDue.filter((x) => x.avenger !== r.name) };
      }
    }
  }

  // An unpaid penance curdles: forgiveness has a shelf life.
  if (r.path === "forgive" && r.penanceGold > 0 && !r.penanceDone && cur.day > r.decidedDay + 6) {
    r = { ...r, path: "hate", penanceGold: 0 };
    cur = appendTreeNote(cur, r.lineageId, `The penance went unpaid, and ${r.name}'s forgiveness curdled into the family hate. A price named and ignored is a second offense.`);
    note(`${r.name}'s forgiveness had a price and a season. Both passed unpaid. What curdles in Vesskar does not un-curdle: the house carries the hate now.`);
  }

  // Sustained kindness argues hate down; cruelty argues it back.
  if ((r.path === "hate" || r.path === "revenge") && r.treatment >= 20) {
    r = { ...r, softDawns: r.softDawns + 1 };
    if (r.softDawns >= 2) {
      const was = r.path;
      r = { ...r, path: "forgive", softDawns: 0, penanceGold: penanceFor(r.bond, r.treatment), decidedDay: cur.day };
      if (was === "revenge" && r.killer === "warden")
        cur = { ...cur, revengeDue: cur.revengeDue.filter((x) => x.avenger !== r.name) };
      cur = appendTreeNote(cur, r.lineageId, `Years of decent treatment argued ${r.name} down from the ${was} road to forgiveness. Hate, it turns out, can be earned down like a debt.`);
      note(`${r.name} has put the ${was === "revenge" ? "knife" : "grudge"} down. Not forgotten — ${r.parentName} is still dead, and the harbor still knows whose hand — but how the killer has treated the house since has argued louder than grief. The tree records a forgiveness earned the slow way.`);
    }
  } else if (r.softDawns > 0) {
    r = { ...r, softDawns: 0 };
  }
  if (r.path === "forgive" && r.treatment <= -25) {
    r = { ...r, path: "hate" };
    cur = appendTreeNote(cur, r.lineageId, `The killer's conduct since has betrayed ${r.name}'s forgiveness back into the family hate. Forgiveness, too, can be revoked.`);
    note(`${r.name} forgave once. What the killer has done since has spent it. The house carries the hate again — and a revoked forgiveness is heavier than a fresh one.`);
  }

  // A grown child's revenge on an NPC killer resolves in the web.
  if (
    r.path === "revenge" &&
    r.killer !== "warden" &&
    r.killer !== "" &&
    CAST.some((c) => c.id === r.killer) &&
    !cur.dead.includes(r.killer as NpcId) &&
    age >= 18 &&
    rand() < 0.02
  ) {
    const killerId = r.killer as NpcId;
    const childStrength = 30 + r.bond * 0.5 + rand() * 20;
    const killerStrength = npcProwess(cur, killerId) + rand() * 20;
    if (childStrength > killerStrength) {
      cur = applyEffects(cur, {
        kill: killerId, killBy: r.name,
        killCause: `by ${r.name}'s hand — a child's account, settled in full`,
        worldNote: `${npcName(killerId)} is dead, and the harbor knows exactly which old account it closes.`,
      }).state;
      r = { ...r, path: "hate", settled: true };
      cur = appendTreeNote(cur, r.lineageId, `${r.name} settled the account in blood. What remains is the hate, spent of its purpose.`);
      cur = pushNews(cur, "AN OLD ACCOUNT, SETTLED", `${npcName(killerId)} is dead — killed, the Watch believes, by ${r.name}, a child of ${r.parentName}, whose death at ${npcName(killerId)}'s hand is a matter of record. The harbor does not call it justice. It calls it arithmetic.`, "plain", killerId);
      note(`${r.name} has settled ${r.parentName}'s account: ${npcName(killerId)} is dead by their hand. The web is the web, for children as for Wardens.`);
    } else if (rand() < 0.3) {
      cur = {
        ...cur,
        lineage: cur.lineage.map((e) =>
          e.id === r.lineageId ? { ...e, diedDay: cur.day, note: `${e.note} Died attempting the revenge they had chosen — the road took them, as it takes so many.` } : e,
        ),
      };
      r = { ...r, settled: true };
      note(`${r.name} went for ${npcName(killerId)} in the dark and did not come back. The revenge road charges its toll at both ends. The tree records the end of that line's choosing.`);
    } else {
      note(`${r.name} tried for ${npcName(killerId)} in the dark and failed — wounded, known, and lucky to be breathing. The knife road is not finished with either of them.`);
    }
  }

  return setRecord(cur, r);
}

// ================= The inside door =================

/** A cruel parent's unloved child, old enough to judge, sometimes
 *  reaches for the one hand that might end it. The offer is never
 *  announced in the open: it arrives as a record, a journal page,
 *  and a line the Crier would call a rumor if it dared. */
function insideAllyOffer(
  cur: GameState,
  rand: () => number,
  note: (t: string) => void,
): GameState {
  if (cur.r13.insideAlly !== "") return cur;
  if (rand() >= 0.05) return cur;
  for (const parent of CAST) {
    if (cur.dead.includes(parent.id)) continue;
    const cruelty = parentCruelty(cur, parent.id);
    if (cruelty < 55) continue;
    const kids = cur.lineage.filter(
      (l) => l.diedDay <= 0 && l.name !== "(unnamed)" && l.parents.includes(parent.name) && !cur.r13.slain[l.id],
    );
    for (const l of kids) {
      const age = lineageAge(cur, l);
      if (age < 14) continue;
      const bond = childBondFor(l.id, parent.name);
      if (bond > 40) continue;
      const rec: SlainChildRecord = {
        lineageId: l.id,
        name: l.name,
        parentId: parent.id,
        parentName: parent.name,
        killer: "",
        path: "turned",
        bond,
        cruelty,
        treatment: 0,
        decidedDay: cur.day,
        penanceGold: 0,
        penanceDone: false,
        parentAlive: true,
        funeralHonored: false,
        funeralSeen: false,
        majority: age >= 16,
        softDawns: 0,
        lastSupportDay: -99,
        settled: false,
      };
      cur = setRecord(cur, rec);
      cur = withR13(cur, { insideAlly: l.id });
      cur = appendTreeNote(cur, l.id, `${l.name} has opened the inside door against their own parent — the cruelty in that house finally priced higher than blood.`);
      cur = addJournal(cur, "The inside door",
        `It came with no signature and every signature: ${l.name}, ${parent.name}'s own child, offering me the inside of that house — doors, hours, weaknesses — if I will end what the harbor only fears from outside. I did not make that child's childhood. But I am the hand it has chosen to finish it. Whatever I do with this, the tree will keep it.`);
      note(`A quiet approach, deniable as weather: ${l.name} — ${parent.name}'s own child — will open the inside door against their parent, if you will do the ending. The cruelty in that house has priced itself higher than blood. The arrangement waits in the Children panel.`);
      return cur;
    }
  }
  return cur;
}

/** Strike the parent through the child's inside door. The child's
 *  help is worth more than any weapon in the harbor — and if it
 *  fails, the child is exposed, and the house closes forever. */
export function strikeThroughInsideDoor(s: GameState, rand: () => number = Math.random): R13Result {
  const rec = s.r13.slain[s.r13.insideAlly];
  if (!rec || !rec.parentAlive) return done(s, "No inside door stands open. Cruelty makes them; patience finds them; they are never yours to summon.");
  const parentId = rec.parentId as NpcId;
  if (s.dead.includes(parentId)) return done(s, `${rec.parentName} is already dead. The door opens onto an empty room.`);
  let cur = s;
  const atk = wardenProwess(cur) + 28 + rand() * 20;
  const def = 26 + npcProwess(cur, parentId) * 0.6 + rand() * 18;
  if (atk > def) {
    cur = applyEffects(cur, {
      kill: parentId, killBy: "warden",
      killCause: `with help from inside the house — a door opened by their own child, ${rec.name}`,
      heat: 10, karma: -10,
      worldNote: `${rec.parentName} is dead, and the harbor is whispering about a door that should not have opened.`,
    }).state;
    cur = setRecord(cur, { ...rec, parentAlive: false, killer: "warden", settled: false });
    cur = withR13(cur, { insideAlly: "" });
    cur = appendTreeNote(cur, rec.lineageId, `The ending came through the door ${rec.name} opened. What it costs them, only the years will say.`);
    cur = pushNews(cur, "A DOOR THAT SHOULD NOT HAVE OPENED", `${rec.parentName} is dead in their own house, behind their own locks. The Watch is asking about doors. The harbor is asking about children. Neither inquiry will be answered in print.`, "against", parentId);
    return done(cur, `It is done the way such things are done in the stories children are not told: a door unbarred from inside, an hour the house itself provided, and ${rec.parentName} dead behind their own locks. ${rec.name} opened it. History will argue about whose hand that makes it. Heat +10 — doors that open inward leave few prints.`);
  }
  cur = applyEffects(cur, {
    heat: 18,
    npcs: { [parentId]: -20 } as Partial<Record<NpcId, number>>,
  }).state;
  cur = setRecord(cur, { ...rec, settled: true });
  cur = withR13(cur, { insideAlly: "" });
  cur = appendTreeNote(cur, rec.lineageId, `The strike through ${rec.name}'s door failed, and the house knew its own child's hand in it. The door is closed, the child cast out of the parent's trust — some prices are paid by the guide, not the guest.`);
  return done(cur, `It fails — a floorboard, a waking house, a blade turned at the last step — and in the scramble the house learns what it should never have had to: whose hand was on the inside of the door. ${rec.parentName} survives, forewarned and unforgiving (heat +18). ${rec.name} is cast out of that house's trust. Some doors only open once.`);
}

/** End the arrangement kindly: the child is sent somewhere safe,
 *  and the door closes without blood on it. */
export function releaseInsideAlly(s: GameState): R13Result {
  const rec = s.r13.slain[s.r13.insideAlly];
  if (!rec) return done(s, "No arrangement stands to end.");
  let cur = setRecord(s, { ...rec, settled: true });
  cur = withR13(cur, { insideAlly: "" });
  cur = appendTreeNote(cur, rec.lineageId, `The Warden closed the inside door unused and sent ${rec.name} somewhere the parent's weather cannot reach. Not every opened door must be walked through.`);
  return done(cur, `${rec.name} is sent beyond ${rec.parentName}'s weather — a boat, a name that isn't theirs yet, a chance to be somebody's child no longer. The door closes unused. The harbor will never know it opened. The tree does.`);
}

// ================= The house's account: support & penance =================

/** Send support to a slain soul's house: coin, openly given. It is
 *  the loudest argument a killer can make to the children watching. */
export function supportHouse(s: GameState, lineageId: string): R13Result {
  const rec = s.r13.slain[lineageId];
  if (!rec) return done(s, "No such house stands in the book.");
  if (rec.parentAlive) return done(s, "That house's account is of a different kind — the door, not the grave.");
  if (s.gold < 15) return done(s, "Support is 15 gold, counted out where the street can see it. Sentiment without coin is just weather.");
  if (rec.lastSupportDay === s.day) return done(s, "The house has had today's support. Generosity on a schedule reads as conscience; twice a day reads as fear.");
  let cur = applyEffects(s, { gold: -15 }).state;
  cur = setRecord(cur, { ...rec, treatment: Math.min(100, rec.treatment + 12), lastSupportDay: s.day });
  return done(cur, `Fifteen gold to ${rec.parentName}'s house, in the open, no name asked for it and every name watching. ${rec.name} receives it the way the bereaved receive everything: as evidence. Treatment by the house improves — grief keeps books too, and this entry is in your favor.`);
}

/** Pay the penance a forgiving child has named. */
export function payPenance(s: GameState, lineageId: string): R13Result {
  const rec = s.r13.slain[lineageId];
  if (!rec || rec.path !== "forgive" || rec.penanceGold <= 0 || rec.penanceDone)
    return done(s, "No penance stands owing to that house.");
  if (s.gold < rec.penanceGold) return done(s, `The penance is ${rec.penanceGold} gold. Forgiveness at a price does not take installments of intention.`);
  let cur = applyEffects(s, { gold: -rec.penanceGold, karma: 3 }).state;
  cur = setRecord(cur, { ...rec, penanceDone: true, penanceGold: 0, treatment: Math.min(100, rec.treatment + 8) });
  cur = appendTreeNote(cur, rec.lineageId, `The penance was paid in full and in the open. ${rec.name}'s forgiveness stands unencumbered now.`);
  cur = addJournal(cur, "A penance, paid", `${rec.name} named a price for forgiving me ${rec.parentName}'s death, and I paid it in the open where prices mean something. It did not feel like buying anything. It felt like being weighed and not found wanting — this once, by this one person, on this one page.`);
  return done(cur, `Paid in full, in the open: ${rec.penanceGold} gold to ${rec.parentName}'s house, and ${rec.name}'s forgiveness stands clear of debt. The harbor notices payments like this the way it notices everything — permanently.`);
}

/** Refuse the penance. The forgiveness is withdrawn the same hour. */
export function refusePenance(s: GameState, lineageId: string): R13Result {
  const rec = s.r13.slain[lineageId];
  if (!rec || rec.path !== "forgive" || rec.penanceGold <= 0 || rec.penanceDone)
    return done(s, "No penance stands owing to that house.");
  let cur = setRecord(s, { ...rec, path: "hate", penanceGold: 0, treatment: Math.min(rec.treatment, -5) });
  cur = appendTreeNote(cur, rec.lineageId, `The penance was refused, and ${rec.name}'s forgiveness was withdrawn the same hour. The house carries the hate — with interest.`);
  return done(cur, `You refuse, and ${rec.name} hears of it before the lamps are lit. A forgiveness refused at its price is not neutral ground — it is a second taking. The house carries the hate now, and this time it will not name a price so quickly.`);
}

// ================= The dawn =================

export function processDawn13(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  let cur = seedChairKin(s, rand);
  cur = insideAllyOffer(cur, rand, note);
  // If the inside ally's parent has died (by any hand), the record
  // converts: the door's purpose is spent, and the child inherits
  // the complicated quiet.
  const ally = cur.r13.slain[cur.r13.insideAlly];
  if (ally && ally.parentAlive && ally.parentId && cur.dead.includes(ally.parentId as NpcId)) {
    const death = cur.deaths.find((d) => d.npcId === ally.parentId);
    cur = setRecord(cur, { ...ally, parentAlive: false, killer: death?.by ?? "another hand" });
    cur = withR13(cur, { insideAlly: "" });
    cur = appendTreeNote(cur, ally.lineageId, `${ally.parentName} is dead — not by the door's design, in the end. ${ally.name}'s relief and guilt will share a house for years.`);
    note(`${ally.parentName} is dead, and the inside door ${ally.name} opened was never needed. What the child feels is not triumph. It is the quiet after weather — and a guilt with no address to send itself to.`);
  }
  for (const rec of Object.values(cur.r13.slain)) {
    cur = driftRecord(cur, cur.r13.slain[rec.lineageId] ?? rec, rand, note);
  }
  return { state: cur, notes };
}

/** What the freeform judge must know: the children are watching,
 *  each on their own road, and one door may stand open. */
export function round13ContextLine(s: GameState): string {
  const parts: string[] = [];
  const ally = s.r13.slain[s.r13.insideAlly];
  if (ally && ally.parentAlive)
    parts.push(`${ally.name}, ${ally.parentName}'s own child, has opened the inside door against their parent and waits on the Warden's word — any move against ${ally.parentName} is read against that.`);
  const live = Object.values(s.r13.slain).filter((r) => !r.settled && !r.parentAlive);
  for (const r of live.slice(0, 4)) {
    if (r.path === "revenge") parts.push(`${r.name}, a child of the slain ${r.parentName}, is hunting ${r.killer === "warden" ? "the Warden" : npcName(r.killer)} — every scene with them is a held breath.`);
    else if (r.path === "hate") parts.push(`${r.name}, a child of the slain ${r.parentName}, carries the family hate against ${r.killer === "warden" ? "the Warden" : npcName(r.killer)}.`);
    else if (r.path === "turned") parts.push(`${r.name} broke with their slain parent ${r.parentName}'s memory and thanked the killer — a scandal the harbor still chews on.`);
    else if (r.path === "forgive" && r.penanceGold > 0) parts.push(`${r.name} will forgive ${r.killer === "warden" ? "the Warden" : npcName(r.killer)} for ${r.parentName}'s death at a penance of ${r.penanceGold} gold, still unpaid.`);
  }
  return parts.join(" ");
}
