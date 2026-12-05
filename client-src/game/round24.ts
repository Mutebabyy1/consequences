// Rounds twenty-four & twenty-five — the creator's second design
// pass and Arlo's twenty, in one book of logic:
//
//  - SLEEP as a real system: five places to lay your head, each with
//    its own quality, price, safety, and dawn. Fatigue stops being a
//    meter with no door.
//  - The money ledger: every logged gold movement, by kind, by day.
//  - ASK AROUND: the harbor's advice, read off the Warden's actual
//    state — three sensible next moves, with the reasons attached.
//  - Odds in plain words: strong / fair / poor / terrible, from the
//    real math, never a fake percentage.
//  - The crafting bench: goods combined by the Warden's own hands
//    into things that work in the ordinary item systems.
//  - The faction council: your crew sits, proposes, votes — and the
//    consequences land like shared-world votes do.
//  - Date outings: distinct, priced, and answered per person.
//  - The relationship web: how the cast connects to EACH OTHER.
//  - Ambience: flavor that belongs to the district, the hour, and
//    the weather — texture, never filler that fights the canon.
//  - The Warden card and the whole story, as text a player can keep.

import {
CAST,
applyEffects,
cassianDiscovered,
stanceOf,
type Effects,
type GameState,
type NpcId,
bornDayText,
} from "./types";
import {
ITEMS,
QUESTS,
districtById,
districtById as districtOf,
phaseName,
questProgressLine,
weatherDef,
} from "./systems";

type R = { state: GameState; note: string };
const done = (state: GameState, note: string): R => ({ state, note });
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const npcName = (s: GameState, id: string): string =>
  id === "cassian" && !cassianDiscovered(s)
    ? "The quiet man"
    : (CAST.find((c) => c.id === id)?.name ?? id);

// ================= The money ledger (25.5) =================

export type MoneyCat =
  | "Work" | "Chance" | "Trade" | "Market" | "Bank" | "Sleep"
  | "Craft" | "Council" | "Dates" | "Home" | "Law" | "Other"
  // Round twenty-nine: the tables and the book keep their own line
  // in the ledger, and rent is rent.
  | "Gambling" | "Property";

/** Record one gold movement in the run's money book. Zero and
 *  dust-sized movements are not bookkeeping; they're noise. */
export function logMoney(s: GameState, cat: MoneyCat, amt: number): GameState {
  const rounded = Math.round(amt);
  if (!rounded) return s;
  return {
    ...s,
    r24: {
      ...s.r24,
      money: [...s.r24.money, { day: s.day, cat, amt: rounded }].slice(-120),
    },
  };
}

export interface MoneyDay {
  day: number;
  inTotal: number;
  outTotal: number;
  byCat: { cat: string; amt: number }[];
}

/** The last few days of the book, newest first, folded by kind. */
export function moneyDays(s: GameState, days = 4): MoneyDay[] {
  const byDay = new Map<number, MoneyDay>();
  for (const m of s.r24.money) {
    let d = byDay.get(m.day);
    if (!d) {
      d = { day: m.day, inTotal: 0, outTotal: 0, byCat: [] };
      byDay.set(m.day, d);
    }
    if (m.amt > 0) d.inTotal += m.amt;
    else d.outTotal += -m.amt;
    const row = d.byCat.find((c) => c.cat === m.cat);
    if (row) row.amt += m.amt;
    else d.byCat.push({ cat: m.cat, amt: m.amt });
  }
  return [...byDay.values()].sort((a, b) => b.day - a.day).slice(0, days);
}

// ================= Sleep (24.7) =================

export interface SleepSpot {
  id: string;
  name: string;
  where: string;
  detail: string;
}

export const SLEEP_SPOTS: SleepSpot[] = [
  {
    id: "home",
    name: "Your own room",
    where: "Above the Warden's post",
    detail: "Your bed, your door, your lock. The harbor's baseline mercy.",
  },
  {
    id: "family",
    name: "Home, with your family",
    where: "Where your partner and children sleep",
    detail: "A shared roof and a shared table. You wake up a person before you wake up a Warden.",
  },
  {
    id: "clan",
    name: "The crew's base",
    where: "Your clan / faction house",
    detail: "Bunks among your own people. Safe, loud at the edges, and good for the bonds that hold a crew together.",
  },
  {
    id: "inn",
    name: "A room at the Gull",
    where: "Nessa's Drowned Gull — 8 gold",
    detail: "A clean bed, a bolted door, and breakfast nobody asks questions about. Coin buys what loyalty buys elsewhere.",
  },
  {
    id: "rough",
    name: "Rough — wherever you drop",
    where: "A doorway, a barge, a warehouse corner",
    detail: "Free, and worth about what it costs. The city does not guard sleeping strangers, and some of it collects from them.",
  },
];

export interface SleepQuote {
  spot: SleepSpot;
  available: boolean;
  reason: string;
  cost: number;
  healBonus: number;
  fatigueLeft: number;
  quality: string;
  riskLine: string;
}

export function sleepQuote(s: GameState, spotId: string): SleepQuote {
  const spot = SLEEP_SPOTS.find((x) => x.id === spotId) ?? SLEEP_SPOTS[0]!;
  const base = {
    spot,
    available: true,
    reason: "",
    cost: 0,
    healBonus: 0,
    fatigueLeft: 0,
    quality: "Sound",
    riskLine: "Nothing stalks a locked door in Vesskar. Usually.",
  };
  switch (spotId) {
    case "home": {
      if (s.base.level === 0) {
        return {
          ...base,
          fatigueLeft: 12,
          quality: "Thin",
          riskLine:
            "The borrowed room's walls are thin and the landlord's cough is your alarm. A real house — or at least a real bed — sleeps deeper.",
        };
      }
      return {
        ...base,
        healBonus: 4 + s.base.level * 2,
        quality: s.base.level >= 3 ? "Deep" : "Sound",
      };
    }
    case "family": {
      if (!s.partnerId)
        return {
          ...base,
          available: false,
          reason: "No partner, no shared roof. This door opens when there's a family to go home to.",
        };
      return {
        ...base,
        healBonus: 6,
        quality: "Deep",
        riskLine:
          "You wake to small sounds and a household already moving. Nobody in Vesskar sleeps safer than a person whose people are in the next room.",
      };
    }
    case "clan": {
      const hasCrew =
        s.clan.length > 0 ||
        s.control.length > 0 ||
        ["guild", "ledger", "temple"].some((f) => s.flags.includes(`joined_${f}`));
      if (!hasCrew)
        return {
          ...base,
          available: false,
          reason: "No clan, no faction house, no bunk with your name on it. Swear people to you — or sign with a house — and this door opens.",
        };
      return {
        ...base,
        healBonus: 2,
        quality: "Sound",
        riskLine:
          "Your own people take the night in turns without being asked. Sleeping among them is also a message: the crew sees its Warden trust them with the dark.",
      };
    }
    case "inn": {
      if (s.gold < 8)
        return {
          ...base,
          available: false,
          reason: `Nessa's rooms are 8 gold and you hold ${s.gold}. She likes you fine; the room still costs.`,
          cost: 8,
        };
      return {
        ...base,
        cost: 8,
        healBonus: 4,
        quality: "Sound",
        riskLine: "A bolted door, a clean bed, and Nessa's rule: what sleeps at the Gull is the Gull's business, and nobody else's.",
      };
    }
    case "rough": {
      return {
        ...base,
        healBonus: -4,
        fatigueLeft: 38,
        quality: "Broken",
        riskLine:
          "No lock, no watch, no witness. Rough sleepers wake lighter in the purse about one night in four — and the harbor's dawns find them first.",
      };
    }
    default:
      return base;
  }
}

/** What the dawn brings a sleeper, by where they laid down. Rolled by
 *  the caller so the audit can seed it. Returns extra effects and the
 *  sentence the Warden wakes to, if any. */
export function sleepDawnEvent(
  s: GameState,
  spotId: string,
  rand: () => number,
): { effects: Effects; note: string } {
  if (spotId === "rough") {
    if (rand() < 0.26 && s.gold > 4) {
      const taken = Math.min(s.gold, 5 + Math.floor(rand() * 11));
      return {
        effects: { gold: -taken },
        note: `You wake ${taken} gold lighter — a careful hand went through your coat while you slept rough and left everything else, which is its own kind of courtesy. Rough sleep is free the way the harbor is free: somebody always collects.`,
      };
    }
    if (rand() < 0.3) {
      return {
        effects: { health: -4 },
        note: "You wake stiff, cold to the bone, and bitten by the weather where you dropped. The day starts already spent.",
      };
    }
    return { effects: {}, note: "" };
  }
  if (spotId === "clan") {
    const npcs: Partial<Record<NpcId, number>> = {};
    for (const id of s.clan) if (!s.dead.includes(id)) npcs[id] = 2;
    return {
      effects: Object.keys(npcs).length ? { npcs } : {},
      note: s.clan.length
        ? "Breakfast at the crew's table does quiet work: people who see their Warden sleep unguarded among them stand a little closer the next day."
        : "",
    };
  }
  if (spotId === "family" && s.partnerId.startsWith("gen:") === false && s.partnerId) {
    const pid = s.partnerId as NpcId;
    if (CAST.some((c) => c.id === pid) && !s.dead.includes(pid)) {
      return {
        effects: { npcs: { [pid]: 2 } },
        note: `You came home to sleep, and ${npcName(s, pid).split(" ")[0]} noticed — the way partners keep score of exactly that, and nothing else, on the nights it matters.`,
      };
    }
  }
  return { effects: {}, note: "" };
}

// ================= Ask around (25.2) =================

export interface Suggestion {
  move: string;
  why: string;
}

/** Three sensible next moves, read off the Warden's real state —
 *  deadlines first, then the body, then the purse, then the people.
 *  Always three: a lost Warden gets a road, not a shrug. */
export function askAround(s: GameState): Suggestion[] {
  const out: Suggestion[] = [];
  const push = (move: string, why: string) => {
    if (out.length < 3 && !out.some((o) => o.move === move)) out.push({ move, why });
  };
  // Deadlines bite first.
  const dueSoon = Object.entries(s.questDue)
    .filter(([id, due]) => s.quests[id] === "active" && due - s.day <= 1)
    .sort((a, b) => a[1] - b[1])[0];
  if (dueSoon) {
    const q = QUESTS.find((x) => x.id === dueSoon[0]);
    if (q)
      push(
        `Finish “${q.title}”`,
        `Its deadline lands ${dueSoon[1]! <= s.day ? "today" : "tomorrow"} — ${questProgressLine(s, q)} Let it slip and the harbor writes the failure down.`,
      );
  }
  if (s.fatigue >= 60)
    push(
      "Sleep — properly, somewhere with a door",
      `Fatigue is at ${Math.round(s.fatigue)}. An exhausted Warden's gains are halved and the streets bite harder. The Sleep panel (Warden & home) has five doors, from your own bed to the Gull's rooms.`,
    );
  if (s.health <= 35)
    push(
      "Get patched up",
      `Health is at ${Math.round(s.health)}. Anselm's infirmary in the Temple Quarter treats everyone at the same price — or use a tonic from your pack if you're carrying one.`,
    );
  if (s.heat >= 65)
    push(
      "Cool the Watch's book on you",
      `Heat is ${Math.round(s.heat)} — at 65 the Watch can take you at any hour. A bribe thins the book, honest work thins it slower, and days above ground thin it slowest.`,
    );
  if (s.skillPoints > 0)
    push(
      "Spend your skill point",
      `You have ${s.skillPoints} unspent. Skills bend prices, healing, fights, and luck all run long — the Warden panel holds the tree.`,
    );
  if (s.gold <= 8)
    push(
      "Work an honest shift",
      `You're holding ${s.gold} gold. The Honest Coin panel pays same-day coin for dock work, temple work, and Roan's bounty board.`,
    );
  const wavering = s.allies.find(
    (a) => !s.dead.includes(a) && (s.loyalty[a] ?? 50) <= 35,
  );
  if (wavering)
    push(
      `Win back ${npcName(s, wavering)}`,
      `Their loyalty is at ${Math.round(s.loyalty[wavering] ?? 50)} and falling. A gift, a shared evening, or public honor — before the harbor offers them a better story about you.`,
    );
  const tracked = s.trackedQuests
    .map((id) => QUESTS.find((q) => q.id === id))
    .find((q) => q && s.quests[q.id] === "active");
  if (tracked)
    push(
      `Push “${tracked.title}” forward`,
      questProgressLine(s, tracked),
    );
  const unvisited = ["docks", "market", "temple", "ledger_row", "veil"].find(
    (d) => !s.visited.includes(d) && d !== s.district,
  );
  if (unvisited) {
    const d = districtOf(unvisited);
    push(
      `Walk ${d?.name ?? "another district"}`,
      "You haven't stood there yet this run. New faces, new prices, new trouble — the harbor pays attention to a Warden who shows up in person.",
    );
  }
  push(
    "Talk to somebody",
    "Open People and pick a face. Regard is earned in conversations and evenings, and every door in Vesskar is a person first.",
  );
  push(
    "Check the quest log",
    "City & quests holds the main road, the side work, and the tasks at your door — tracked quests ride at the top of the page with their progress.",
  );
  push(
    "Type the thing you're actually thinking",
    "The dashed box under every scene takes anything — a bribe, a confession, a wild idea. The harbor judges the deed, not the wording.",
  );
  return out.slice(0, 3);
}

// ================= Odds in plain words (25.10) =================

/** A qualitative read of a real probability. No percentages: a
 *  Warden reads a room, not a spreadsheet. */
export function oddsWord(p: number): string {
  if (p >= 0.75) return "Strong — heavily in your favor";
  if (p >= 0.55) return "Fair — better than even";
  if (p >= 0.4) return "Poor — worse than even";
  return "Terrible — a long shot";
}

export function oddsLine(label: string, p: number): string {
  return `${label}: ${oddsWord(clamp(p, 0.02, 0.98))}.`;
}

// ================= The crafting bench (25.11) =================

export interface Recipe {
  id: string;
  name: string;
  needs: { itemId: string; qty: number }[];
  gives: string;
  detail: string;
}

export const RECIPES: Recipe[] = [
  {
    id: "brew_tonic",
    name: "Brew a harbor tonic",
    needs: [{ itemId: "fever_bark", qty: 2 }],
    gives: "harbor_tonic",
    detail: "Two bundles of fever-bark, steeped and cut the way Ines does it — a real tonic at a bench price.",
  },
  {
    id: "pack_bundle",
    name: "Pack a traveler's bundle",
    needs: [
      { itemId: "dock_meal", qty: 1 },
      { itemId: "fever_bark", qty: 1 },
    ],
    gives: "travelers_bundle",
    detail: "A dock meal and a bark wrap in oilcloth: food that travels, medicine that keeps.",
  },
  {
    id: "brew_draught",
    name: "Strengthen a draught",
    needs: [
      { itemId: "harbor_tonic", qty: 1 },
      { itemId: "fever_bark", qty: 1 },
    ],
    gives: "wardens_draught",
    detail: "A tonic given a second, stronger steep. For the days that start already bleeding.",
  },
  {
    id: "wrap_gift",
    name: "Wrap a harbor gift properly",
    needs: [
      { itemId: "smuggled_silk", qty: 1 },
      { itemId: "bell_metal", qty: 1 },
    ],
    gives: "harbor_gift",
    detail: "Silk around bell-metal, tied the way gifts are tied when the giver means it. Give it in person — that's the whole recipe.",
  },
];

/** A recipe is known once the Warden has made it, or is holding
 *  everything it takes — you work a recipe out by having the goods
 *  in your hands and a minute to think. */
export function recipeKnown(s: GameState, r: Recipe): boolean {
  return (
    s.r24.crafted.includes(r.id) ||
    r.needs.every((n) => (s.inventory[n.itemId] ?? 0) >= n.qty)
  );
}

export function craftRecipe(s: GameState, recipeId: string): R {
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r) return done(s, "That recipe isn't in your book.");
  for (const n of r.needs) {
    if ((s.inventory[n.itemId] ?? 0) < n.qty) {
      const item = ITEMS.find((i) => i.id === n.itemId);
      return done(
        s,
        `You need ${n.qty} × ${item?.name ?? n.itemId} and you're not carrying it. The bench waits; benches are patient.`,
      );
    }
  }
  const items: Record<string, number> = { [r.gives]: 1 };
  for (const n of r.needs) items[n.itemId] = (items[n.itemId] ?? 0) - n.qty;
  const applied = applyEffects(s, { items });
  const gives = ITEMS.find((i) => i.id === r.gives);
  const next: GameState = {
    ...applied.state,
    r24: {
      ...applied.state.r24,
      crafted: applied.state.r24.crafted.includes(r.id)
        ? applied.state.r24.crafted
        : [...applied.state.r24.crafted, r.id],
    },
  };
  return done(
    next,
    `Made at your own bench: ${gives?.name ?? r.gives}. ${r.detail} It's in your pack now — use it, gift it, or pawn it like anything else you own.`,
  );
}

// ================= The faction council (25.14) =================

export interface CouncilProposal {
  id: string;
  title: string;
  detail: string;
  cost: number;
  effects: Effects;
  passedNote: string;
  failedNote: string;
}

export const COUNCIL_PROPOSALS: CouncilProposal[] = [
  {
    id: "feast",
    title: "Open the purse for a crew feast",
    detail: "20 gold of food and drink at the Gull, every sworn hand at the table.",
    cost: 20,
    effects: { gold: -20, karma: 2 },
    passedNote: "The feast carries. Full tables make loyal crews — every sworn hand eats, drinks, and remembers whose purse opened.",
    failedNote: "The room votes it down — too rich for the season, they say. The purse stays shut, and a few faces file the refusal away.",
  },
  {
    id: "patrol",
    title: "Walk a joint patrol of your turf",
    detail: "The whole crew, visible, in step. The harbor reads a crew that shows itself.",
    cost: 0,
    effects: { heat: -4 },
    passedNote: "The patrol carries. Lanterns, boots, and your name spoken kindly on three corners — the Watch's book cools and the streets take note.",
    failedNote: "The room won't walk it — half call it theater, half call it exposure. Nothing changes but the temperature of the room.",
  },
  {
    id: "tithe",
    title: "Send a tithe to the Bell Temple",
    detail: "15 gold for the infirmary's shelves, in the crew's name.",
    cost: 15,
    effects: { gold: -15, karma: 3, factions: { temple: 6 } },
    passedNote: "The tithe carries. Anselm's shelves fill in your crew's name, and the Temple Quarter says so at the bell.",
    failedNote: "The room votes the Temple down — 'the bell feeds itself,' somebody says. The coin stays, and so does the opinion.",
  },
  {
    id: "restday",
    title: "Declare a crew rest day",
    detail: "No errands, no collections. A crew that rests together stays together.",
    cost: 0,
    effects: {},
    passedNote: "The rest day carries. You take your own share of it — shoulders down, breath back, fatigue off like a wet coat.",
    failedNote: "The room laughs it down — rest is for crews richer than this one, apparently. The day grinds on.",
  },
  {
    id: "bailpurse",
    title: "Start a bail purse for the crew",
    detail: "25 gold set aside so no sworn hand rots in the Cells for want of coin.",
    cost: 25,
    effects: { gold: -25 },
    passedNote: "The bail purse carries. Twenty-five gold in a labeled box — and every sworn hand in the room stands a little straighter knowing it's there.",
    failedNote: "The room won't fund it — 'nobody here's planning on the Cells,' somebody says, too loudly. The box stays empty.",
  },
  {
    id: "informants",
    title: "Pay for ears in the Lanes",
    detail: "10 gold of small coin in the right pockets. Information is a crop; you water it or you go hungry.",
    cost: 10,
    effects: { gold: -10, power: 3 },
    passedNote: "The ears carry. By dusk you know two things you didn't at dawn, and the Lanes know you're listening — which is its own deterrent.",
    failedNote: "The room votes it down — ears cost money and mostly bring gossip, they say. The Lanes stay quiet around you.",
  },
];

/** Whose council is it? The crew the Warden actually has — sworn
 *  allies and clan. No crew, no council. */
export function councilRoom(s: GameState): string[] {
  return [...s.allies, ...s.clan].filter((id) => !s.dead.includes(id));
}

/** The proposal on the table today, rotating with the calendar so
 *  the room never argues the same motion twice in a row. */
export function councilProposalFor(s: GameState): CouncilProposal {
  const open = COUNCIL_PROPOSALS.filter((p) => !s.r24.councilDone.includes(p.id));
  const pool = open.length > 0 ? open : COUNCIL_PROPOSALS;
  return pool[Math.abs(s.day) % pool.length]!;
}

/** Sit the council: the Warden speaks for or against; the room's
 *  mood — the loyalty and regard of the people actually in it —
 *  decides. One sitting a day. */
export function councilVote(
  s: GameState,
  proposalId: string,
  support: boolean,
): R {
  const room = councilRoom(s);
  if (room.length === 0)
    return done(
      s,
      "A council needs a crew. Swear an ally or recruit clan first — an empty room votes however it likes and it changes nothing.",
    );
  if (s.r24.councilDay >= s.day)
    return done(
      s,
      "The council has sat today already. Vesskar's rooms, like its courts, keep hours — tomorrow the table is set again.",
    );
  const p = COUNCIL_PROPOSALS.find((x) => x.id === proposalId);
  if (!p) return done(s, "That motion isn't on any table in Vesskar.");
  if (s.gold < p.cost)
    return done(
      s,
      `The motion needs ${p.cost} gold and the purse holds ${s.gold}. The room can smell an empty purse; the motion dies unspoken.`,
    );
  const mood =
    room.reduce(
      (acc, id) =>
        acc + (s.loyalty[id as NpcId] ?? 50) + (s.relationships[id as NpcId] ?? 0) / 2,
      0,
    ) / room.length;
  // The Warden's voice weighs, it does not rule: speaking for a motion
  // in a warm room carries it; against a cold room, even the Warden
  // loses.
  const score = mood + (support ? 12 : -12);
  const passed = score >= 55;
  let cur = s;
  if (passed) {
    const applied = applyEffects(cur, p.effects);
    cur = applied.state;
    if (p.id === "restday")
      cur = { ...cur, fatigue: Math.max(0, cur.fatigue - 30) };
    if (p.id === "feast" || p.id === "bailpurse") {
      const loyalty: GameState["loyalty"] = { ...cur.loyalty };
      for (const id of room)
        loyalty[id as NpcId] = clamp((loyalty[id as NpcId] ?? 50) + 5, 0, 100);
      cur = { ...cur, loyalty };
    }
  }
  cur = {
    ...cur,
    r24: {
      ...cur.r24,
      councilDay: s.day,
      councilDone: passed
        ? [...new Set([...cur.r24.councilDone, p.id])]
        : cur.r24.councilDone,
    },
  };
  const verdict = passed
    ? `The motion carries, ${room.length} voice${room.length === 1 ? "" : "s"} to the room's mood — ${support ? "and your voice was with the winners." : "over your objection, which the room notes and respects exactly as much as it has to."}`
    : `The motion fails. ${support ? "You spoke for it and lost — the room heard you, weighed you, and chose otherwise. That, too, is information." : "Your objection helped sink it. The room files that away too."}`;
  return done(cur, `${verdict} ${passed ? p.passedNote : p.failedNote}`);
}

// ================= Date outings (25.13) =================

export interface Outing {
  id: string;
  name: string;
  cost: number;
  detail: string;
  loves: string[]; // personality words that make this land
  hates: string[]; // personality words that make this fall flat
}

export const OUTINGS: Outing[] = [
  {
    id: "market_walk",
    name: "A walk through the Night Market",
    cost: 4,
    detail: "Lanterns, small tastes, one small gift if the moment asks for it. Low stakes, high information.",
    loves: ["warm", "ambitious", "charming", "curious", "merchant"],
    hates: ["devout", "quiet", "grim"],
  },
  {
    id: "boat_ride",
    name: "A boat ride on the harbor",
    cost: 6,
    detail: "Bram rows, the city goes quiet at the edges, and the water does most of the talking.",
    loves: ["sea", "ferry", "sail", "water", "free"],
    hates: ["ledger", "counting", "office"],
  },
  {
    id: "quiet_dinner",
    name: "A quiet dinner at the Gull",
    cost: 10,
    detail: "Nessa's back table, the good board, and a conversation nobody performs for the room.",
    loves: ["warm", "devout", "kind", "patient", "family"],
    hates: ["ruthless", "cold", "proud"],
  },
  {
    id: "bell_hour",
    name: "The bell hour, together",
    cost: 0,
    detail: "Stand on the Veil Steps at the evening bell and just listen, the way half the harbor secretly does.",
    loves: ["devout", "quiet", "bell", "temple", "thoughtful"],
    hates: ["loud", "restless", "scheming"],
  },
];

/** Take somebody out. The reaction is theirs: their own personality
 *  decides whether the evening lands, and the note says why. Once
 *  per person per day — romance, like bread, won't be hurried. */
export function goOnOuting(s: GameState, npcId: string, outingId: string): R {
  const npc = CAST.find((c) => c.id === npcId);
  const outing = OUTINGS.find((o) => o.id === outingId);
  if (!npc || !outing) return done(s, "That evening isn't on offer.");
  if (s.dead.includes(npc.id))
    return done(s, `${npc.name} is gone. The harbor keeps their evenings now.`);
  if (npc.id === "pip" || npc.id === "tammas")
    return done(s, "That door is not one this game opens.");
  if (s.gold < outing.cost)
    return done(
      s,
      `The evening costs ${outing.cost} gold and you hold ${s.gold}. Romance audited is romance ended — earn first.`,
    );
  const flag = `r24_outing_${npc.id}_${s.day}`;
  if (s.flags.includes(flag))
    return done(
      s,
      `${npc.name.split(" ")[0]} has had one evening with you today, and it counted. A second in the same day reads as pressure, not devotion. Tomorrow.`,
    );
  const personality = npc.personality.toLowerCase();
  const loved = outing.loves.some((w) => personality.includes(w));
  const hated = outing.hates.some((w) => personality.includes(w));
  const delta = loved ? 8 : hated ? -3 : 4;
  const applied = applyEffects(s, {
    gold: -outing.cost,
    npcs: { [npc.id]: delta },
    flags: [flag],
  });
  const first = npc.name.split(" ")[0];
  const why = loved
    ? `${first} loved it — and not by accident: this is exactly their kind of evening, the kind their own nature leans toward. You didn't just spend time; you spent it in their language.`
    : hated
      ? `${first} endured it politely, and you both knew it. The evening fought their nature the whole way — some people experience a crowd, a boat, or a bell as a chore wearing a costume. The honesty of noticing is worth more than the evening was.`
      : `${first} had a good evening — no sparks struck off their deepest nature, no friction either. Just two people, an hour of the harbor, and a little more knowledge of each other than the day started with.`;
  return done(
    logMoney(applied.state, "Dates", -outing.cost),
    `${outing.name} — with ${npc.name}. ${why} (Their regard moves ${delta > 0 ? `+${delta}` : delta}.)`,
  );
}

// ================= The relationship web (25.3) =================

export interface Connection {
  a: NpcId;
  b: NpcId;
  kind: string;
  note: string;
  hiddenUntilDiscovered?: boolean;
}

/** How the cast connects to EACH OTHER — work, blood, debt, and
 *  grudges — written from their authored lives, and read against the
 *  run (the dead are marked, the player's own family joins the web
 *  from the lineage). */
export const CONNECTIONS: Connection[] = [
  { a: "ana", b: "pip", kind: "Siblings", note: "Ana raised Pip more than the docks did. Anything that touches one of them lands on both." },
  { a: "pip", b: "tomas", kind: "Looked after", note: "Tomas keeps a dock-elder's eye on Pip — food, warnings, and a standing offer of honest work." },
  { a: "tomas", b: "joren", kind: "Same crews, opposed", note: "The elder and the firebrand of the Dock Crews. They agree the crews matter and almost nothing about how." },
  { a: "sella", b: "harrow", kind: "Guild service", note: "Sella factors for the Merchant Guild; Harrow is its patriarch. Her book is good because his name stands behind it." },
  { a: "sella", b: "fen", kind: "Former colleagues", note: "Fen walked out of the Guild with his own book of clients. Sella calls it theft with good penmanship." },
  { a: "fen", b: "kasper", kind: "Trade rivals", note: "Two fences, one harbor. They price against each other the way other men duel." },
  { a: "vex", b: "corin", kind: "Master and collector", note: "Corin Ash collects Vex Halloran's debts — and some of Vex's secrets, which is a more dangerous portfolio." },
  { a: "vex", b: "lace", kind: "Brokered information", note: "The Widow Lace sells the Ledger what it cannot see for itself. The arrangement is older than most of the harbor's marriages." },
  { a: "lace", b: "ivo", kind: "Runner", note: "Ivo the Eel runs Lace's messages — the ones too delicate for paper and too urgent for patience." },
  { a: "vex", b: "rook", kind: "Chosen replacement", note: "Sable Rook is Vex's rising hand, being groomed to hold the chair. Grooming and threatening are the same curriculum there." },
  { a: "isolde", b: "yara", kind: "Commander and lieutenant", note: "Yara carries Isolde's orders and, on the bad nights, her doubts. The Watch's spine runs through both of them." },
  { a: "anselm", b: "odessa", kind: "One house", note: "Anselm keeps the Temple's infirmary; Odessa keeps its bell. Between them, the Temple Quarter buries and mends the whole harbor." },
  { a: "odessa", b: "verity", kind: "One house", note: "Verity argues for the Cells' prisoners in the Temple's name — Odessa's bell rings for the hearings." },
  { a: "verity", b: "tammas", kind: "Advocate and lifer", note: "Verity visits Tammas Grey in the Salt Cells with books and news. He is her longest case and her favorite argument." },
  { a: "anselm", b: "ines", kind: "Supplied by", note: "Ines Marlowe's apothecary stocks Anselm's infirmary. Her recipes are half his cure rate." },
  { a: "nessa", b: "roan", kind: "House and board", note: "Roan keeps his bounty board at Nessa's Gull. Her room, his papers, everybody's business." },
  { a: "mara", b: "bram", kind: "Night business", note: "Mara's unlit barges need Bram's crossings and Bram's silence. He has sold her the first for years and never charged for the second." },
  { a: "cassian", b: "vex", kind: "Strings (unproven)", note: "Paper in the Warden's own hand suggests the chair itself is moved, funded, and aimed. Whoever holds this knows the harbor's deepest fact.", hiddenUntilDiscovered: true },
];

export function visibleConnections(s: GameState): Connection[] {
  return CONNECTIONS.filter(
    (c) => !c.hiddenUntilDiscovered || cassianDiscovered(s),
  );
}

// ================= Ambience (24.5) =================

const AMBIENCE: Record<string, string[]> = {
  docks: [
    "A crane crew argues cheerfully about a knot, a debt, and somebody's cousin — in that order, all three at once.",
    "Gulls over the grain decks, doing their loud arithmetic. Somebody's lunch loses, the way it does most days.",
    "A kid runs the dock edge with a message in each hand and the whole harbor's confidence in both feet.",
  ],
  market: [
    "A stall-keeper talks a sailor out of his shore leave, one taste at a time. It is not close.",
    "Somebody's aunt is renegotiating a price like it's a treaty. The stall-keeper is sweating like it's one too.",
    "Lantern light, fried fish, and three conversations about the weather that are actually about money.",
  ],
  temple: [
    "The bell ropes creak in a wind nobody at ground level can feel. Odessa says the tower hears weather a day early.",
    "A novice sweeps the same step twice — once for the dirt, once for the discipline. Anselm pretends not to watch either.",
    "Soup steam from the infirmary kitchen. Half the queue is hungry; the other half is pretending to be visiting somebody.",
  ],
  ledger_row: [
    "A clerk crosses the Row with a book under each arm and the expression of a man carrying sleeping snakes.",
    "Every window on the Row is lit and every curtain is drawn. The Row's whole personality, in one image.",
    "Two men in good coats discuss a default the way surgeons discuss weather — professionally, and over somebody else's body.",
  ],
  veil: [
    "The Steps are quiet in the way of places where people come to think, grieve, or wait for somebody specific.",
    "A woman leaves a candle and takes a long look at the water before she goes. The harbor is full of unfinished sentences like her.",
    "Fog or incense — on the Veil Steps it is genuinely hard to tell, and nobody asks.",
  ],
};

/** One true, small, district-true thing, chosen by the calendar so
 *  it never contradicts the hour it is read at. */
export function ambienceLine(s: GameState): string {
  const pool = AMBIENCE[s.district] ?? AMBIENCE.docks!;
  const idx = Math.abs(s.day * 4 + s.phase) % pool.length;
  return pool[idx]!;
}

// ================= The explainer (24.2) =================

export interface ExplainerLines {
  where: string;
  happening: string;
  why: string;
  means: string[];
}

/** Plain words, no riddles: where you are, what just happened, why,
 *  and what it means — for you and for the other side. */
export function explainNow(s: GameState): ExplainerLines {
  const d = districtById(s.district);
  const where = `You are in ${d?.name ?? "the Dockyards"}. It is ${phaseName(s).toLowerCase()} on day ${s.day}, and the weather is ${weatherDef(s.weather).name.toLowerCase()}.`;
  const last = s.chronicle[s.chronicle.length - 1];
  const happening = last
    ? `Last thing that happened: ${last.action} — ${last.outcome}`
    : "Nothing has happened yet. Your first move is still yours.";
  const why =
    s.worldNotes.length > 0
      ? `Why it matters out there: ${s.worldNotes[s.worldNotes.length - 1]}`
      : "Why it matters: the city has not visibly shifted from that yet — but people remember quietly before they act loudly.";
  const means: string[] = [];
  if (s.sentence > 0)
    means.push(`You are serving ${s.sentence} more day${s.sentence === 1 ? "" : "s"} in the Salt Cells. The prison screen at the top is your whole world until it ends.`);
  if (s.heat >= 65)
    means.push(`Your wanted heat is ${Math.round(s.heat)} — high enough that the Watch can arrest you at any hour. Every public crime makes it worse; time, honest work, and bribes make it better.`);
  else if (s.heat >= 40)
    means.push(`Your wanted heat is ${Math.round(s.heat)}. The Watch has a real page on you now. It cools on its own if you stop feeding it.`);
  if (s.fatigue >= 70)
    means.push(`You are exhausted (fatigue ${Math.round(s.fatigue)}). What you gain lands at half strength until you sleep. Sleep is in the Warden & home shelf — five places, five prices.`);
  else if (s.fatigue >= 40)
    means.push(`You are tired (fatigue ${Math.round(s.fatigue)}). Sleep before it starts costing you — the Sleep panel lists every door, from your own bed to a doorway.`);
  if (s.health <= 35)
    means.push(`You are badly hurt (health ${Math.round(s.health)}). Keep going like this and the harbor starts writing your ending for you.`);
  const due = Object.entries(s.questDue)
    .filter(([id, day]) => s.quests[id] === "active" && day - s.day <= 1)
    .sort((a, b) => a[1] - b[1])[0];
  if (due) {
    const q = QUESTS.find((x) => x.id === due[0]);
    if (q)
      means.push(`“${q.title}” is due ${due[1]! <= s.day ? "today" : "tomorrow"}. Quests that expire resolve without you — usually not in your favor.`);
  }
  if (s.partnerId && s.expecting)
    means.push("A child is on the way. The harbor's clock, not yours, decides when — and children in Vesskar grow up into people with their own accounts of you.");
  if (means.length === 0)
    means.push("Nothing is on fire. Your standing, your people, and your purse are all in the shape your choices left them — the next move is genuinely yours.");
  return { where, happening, why, means };
}

// ================= The Warden card & the story (25.8 / 25.9) =================

export function wardenCardText(
  s: GameState,
  clsName: string,
  titleLine: string,
  roadLabel: string,
): string {
  const standing = stanceSummary(s);
  return [
    `WARDEN ${s.wardenName ? s.wardenName.toUpperCase() : "UNNAMED"}${titleLine ? ` — ${titleLine}` : ""}`,
    `${clsName} · ${roadLabel} · Day ${s.day} of the Wardenship`,
    `Standing in ${districtById(s.district)?.name ?? "the Dockyards"} · ${s.gold} gold · Health ${Math.round(s.health)} · Heat ${Math.round(s.heat)}`,
    `Reputation ${Math.round(s.reputation)} · Karma ${s.karma > 0 ? `+${Math.round(s.karma)}` : Math.round(s.karma)} · Power ${Math.round(s.power)} · Wealth ${Math.round(s.wealth)}`,
    standing,
    s.deaths.length
      ? `The memorial roll holds ${s.deaths.length} name${s.deaths.length === 1 ? "" : "s"}.`
      : "Nobody has died by this Warden's story yet.",
    "— CONSEQUENCES, a story RPG of Vesskar. The city remembers everything.",
  ].join("\n");
}

function stanceSummary(s: GameState): string {
  const souls = CAST.filter((c) => !s.dead.includes(c.id));
  const warm = souls.filter((c) => (s.relationships[c.id] ?? 0) >= 40).length;
  const cold = souls.filter((c) => (s.relationships[c.id] ?? 0) <= -40).length;
  const best = [...souls].sort(
    (a, b) => (s.relationships[b.id] ?? 0) - (s.relationships[a.id] ?? 0),
  )[0];
  return `${warm} soul${warm === 1 ? "" : "s"} stand close, ${cold} stand against — closest: ${best ? `${npcName(s, best.id)} (${stanceOf(s, best.id).label})` : "no one yet"}.`;
}

/** The whole life so far, as one readable document: the chronicle,
 *  the journal, the dead, the line. */
export function storyExportText(s: GameState, clsName: string): string {
  const lines: string[] = [
    `THE LIFE OF WARDEN ${s.wardenName ? s.wardenName.toUpperCase() : "UNNAMED"}`,
    `${clsName} · Day ${s.day} · ${s.decisions} decisions · Vesskar`,
    "",
    "== THE CHRONICLE ==",
  ];
  if (s.chronicle.length === 0) lines.push("Nothing yet. The harbor is watching the first move.");
  for (const e of s.chronicle) {
    lines.push(`Ch. ${e.chapter} — ${e.sceneTitle}: ${e.action}`);
    lines.push(`  ${e.outcome}`);
  }
  if (s.deaths.length > 0) {
    lines.push("", "== THE MEMORIAL ROLL ==");
    for (const d of s.deaths) {
      const name = CAST.find((c) => c.id === d.npcId)?.name ?? d.npcId;
      lines.push(`${name} — ${d.cause} (day ${d.day})`);
    }
  }
  if (s.children.length > 0) {
    lines.push("", "== THE LINE ==");
    for (const c of s.children) {
      lines.push(`${c.name || "A child"} — ${bornDayText(c.bornDay)}${c.alive ? "" : ", gone"}`);
    }
  }
  if (s.journal.length > 0) {
    lines.push("", "== FROM THE WARDEN'S JOURNAL ==");
    for (const j of s.journal.slice(-12)) {
      lines.push(`${j.title} — ${j.text}`);
    }
  }
  lines.push("", "— Exported from CONSEQUENCES. The city remembers everything; now so does this page.");
  return lines.join("\n");
}
