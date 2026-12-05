// Round thirty-three — THE WIDE HARBOR.
//
// Width, braided: the harbor grows outward in every direction at
// once, and every new road is tied into the roads that were already
// here.
//
//  1. TIDES (C1). The harbor runs on a tide clock: high, low, and
//     the slacks between, printed in the Gazette and at the harbor,
//     gating the Drowned Quarter, bending scavenging, fishing, and
//     travel — with the modifiers printed wherever they are charged.
//  2. THE DROWNED QUARTER (B2) and the FERRYMAN's ladder (B3): a
//     tide-locked district with its own keeper, and a career of
//     crossings, passengers, and temptations. The career rhymes
//     with the harbor's oldest mythos the way weather rhymes with
//     the sea — atmosphere only. It names nothing hidden.
//  3. THE HARBOR BOARD (B1, C6): Cato Brand's gigs and the bounty
//     board — contracts and prices posted in the open, odds printed
//     before anyone commits, betrayal remembered by the poster.
//  4. THE INBOX (A4, C4): two-way texting with the harbor's souls —
//     they write when they are happy, angry, trolling, or kind, and
//     the Warden writes back — plus physical mail at the home base,
//     in ONE inbox with tabs, unread marks, and per-sender threads.
//     Anti-spam runs both ways; a per-character mute is honored
//     everywhere.
//  5. THE RUMOR MILL (C3): gossip that travels, mutates, and can be
//     wrong — feeding stances, the press, and the framing book. In
//     one man's orbit the mill only ever speaks of "the man behind
//     the curtain."
//  6. EARNED EPITHETS (C2): titles the deeds themselves confer,
//     recorded with the deed that earned them, and used — actually
//     used — by the harbor's souls in their texts and talk.
//  7. THE PITS (C7), AUCTION NIGHTS (C8), INFORMANTS (C9),
//     SAFEHOUSES (C10), MENTORSHIP (C11), and the merchants'
//     deepening bargains (C12): a dueling ladder with grudges, a
//     black-market block where some lots are traps, paid tips with
//     honest stale odds, hideouts that cool heat and can be raided,
//     bonds that trickle XP and can end in loyalty or a pit grudge,
//     and five signature chains that deepen across visits.
//  8. WILLS (C5) and the CALENDAR (B4): a written will at the
//     Registry that executes through the inheritance law — and can
//     be contested, in the open, as an event chain — and a living
//     year: Census Day, storm weeks, festivals, announced ahead by
//     the Crier and printed while they run.
//  9. NPC-TRIGGERED EVENTS (A5): the event engine opens both ways.
//     Feuds, weddings, funerals, vengeance rides, bounty postings,
//     Census actions, ghost hunts — started by the harbor, answered
//     by the Warden, or ignored at a price.
// 10. THE UNDERTIDE (A2): the drowned mirror of Vesskar, where all
//     the dead go. The living reach it only by ritual or by the
//     sacrifice of one of their own — permanent, and priced in the
//     open before anyone commits. The dead return to true life only
//     through ALL SEVEN STAGES; one who returns with revenge in
//     their heart comes back a GHOST, titled so on every card, with
//     teeth — a threat, never an execution. Or the dead move on:
//     as their heir, or as a new soul entirely. The choice is the
//     dead one's own. An Iron Warden's oath seals the road back:
//     the Undertide receives them into its chronicle, and that is
//     all. What the harbor's oldest crossing truly is, the
//     Undertide does not say. It is a shore, not an answer.
// 11. LEGACY (C15) and the RECAP (C14) and the STORYBOOK (C13):
//     a descendant's run in a world that remembers, a "Previously,
//     in Vesskar…" on every load, and the run rendered as a
//     Gazette chronicle the player can keep.

import {
  CAST,
  addJournal,
  applyEffects,
  type Effects,
  type GameState,
  type NpcId,
  type R33Bounty,
  type R33Gig,
  type R33Letter,
  type R33Lot,
  type R33NpcEvent,
  type R33Rumor,
} from "./types";
import { DISTRICTS, districtById, itemById } from "./systems";
import { pushNews } from "./round8";
import { merchantById, merchantPresent } from "./round6";
import { awardXp } from "./round30";

export type R33Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R33Result => ({ state, note });

/** The Crier, in this round's object style — a thin wrapper over
 *  round eight's positional pushNews. */
const news33 = (
  s: GameState,
  item: { headline: string; body: string; slant: "for" | "against" | "plain"; subject: string },
): GameState => pushNews(s, item.headline, item.body, item.slant, item.subject);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const withR33 = (s: GameState, patch: Partial<GameState["r33"]>): GameState => ({
  ...s,
  r33: { ...s.r33, ...patch },
});

export const npcName = (id: string): string =>
  CAST.find((c) => c.id === id)?.name ?? id;
export const firstName = (id: string): string => npcName(id).split(" ")[0] ?? id;

/** A small deterministic stream from the run's own seed, so the
 *  harbor's dice are the same dice on every device. */
export function r33Rng(s: GameState, salt: string): () => number {
  let a = 2166136261;
  const seedStr = `${s.seed}|${s.day}|${salt}`;
  for (let i = 0; i < seedStr.length; i++) {
    a ^= seedStr.charCodeAt(i);
    a = Math.imul(a, 16777619);
  }
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================
// 1. TIDES — the harbor's clock (C1)
// ============================================================

export type TideId = "low" | "rising" | "high" | "falling";

export interface TideDef {
  id: TideId;
  name: string;
  text: string;
  /** Scavenge/fish modifier in the Drowned Quarter, in percent —
   *  printed wherever the tide is charged. */
  scavengePct: number;
  /** Travel-risk modifier, in percentage points. */
  travelPct: number;
  /** Whether the Drowned Quarter's streets can be walked dry. */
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

/** The tide runs an eight-step cycle across the day's four phases
 *  and the night between: two full turns of the water every day. */
const TIDE_CYCLE: TideId[] = ["low", "rising", "high", "falling", "low", "rising", "high", "falling"];

export function tideAt(day: number, phase: number): TideDef {
  const idx = (((day * 3 + phase) % 8) + 8) % 8;
  return TIDES[TIDE_CYCLE[idx]!]!;
}

export const tideNow = (s: GameState): TideDef => tideAt(s.day, s.phase);

/** Today's printed tide table — the Gazette carries it daily. */
export function tideTable(day: number): { phase: string; tide: TideDef }[] {
  const names = ["Dawn", "Day", "Dusk", "Night"];
  return names.map((phase, i) => ({ phase, tide: tideAt(day, i) }));
}

/** Whether the Warden may enter the Drowned Quarter right now, and
 *  the honest reason when they may not. Ferrymen and the Quarter's
 *  own craft cross at any water — a boat is a boat. */
export function drownedAccess(s: GameState): { open: boolean; reason: string } {
  const tide = tideNow(s);
  if (tide.streetsOpen) return { open: true, reason: "" };
  if (s.r33.ferry.rank >= 2)
    return { open: true, reason: "Your Ferryman's license crosses at any water — by boat, the way the Quarter lives." };
  return {
    open: false,
    reason: `High water: the Quarter's streets are a lake. Mirela's bell says the water turns at the next tide — or cross by boat as a licensed Ferryman (rank 2 on the ladder).`,
  };
}

// ============================================================
// 2. EARNED EPITHETS (C2)
// ============================================================

export interface EpithetDef {
  id: string;
  name: string;
  /** Judged from the run's own record; returns the deed line when
   *  earned, or "" when not. */
  deed: (s: GameState) => string;
}

export const EPITHETS: EpithetDef[] = [
  {
    id: "the_returned",
    name: "the Returned",
    deed: (s) =>
      s.r33.hell.ghost ? "Walked all seven stages of the Undertide and came back through the water with a name the harbor had already buried." : "",
  },
  {
    id: "the_unframed",
    name: "the Unframed",
    deed: (s) =>
      s.r31.stats.exonerated >= 1
        ? "Stood in the frame the harbor built for them — and walked out of it with the frame in pieces."
        : "",
  },
  {
    id: "ledgers_bane",
    name: "Ledger's Bane",
    deed: (s) =>
      s.factions.ledger <= 12 && s.decisions >= 20
        ? "Made an enemy of the Pale Ledger in the open, deed by deed, until the Row itself started using the name."
        : "",
  },
  {
    id: "the_tides_own",
    name: "the Tide's Own",
    deed: (s) =>
      s.r33.ferry.crossings >= 20 ? "Twenty crossings on the harbor's water, in all weathers, and the river keeps the count." : "",
  },
  {
    id: "pit_champion",
    name: "the Pit Champion",
    deed: (s) =>
      s.r33.pit.championName !== "" && s.r33.pit.championName === (s.wardenName || "the Warden")
        ? "Took a Pits season championship on Nadia Ferro's ladder, in the open, by the book she burned clean."
        : "",
  },
  {
    id: "the_boards_friend",
    name: "the Board's Friend",
    deed: (s) =>
      s.r33.stats.gigsDone >= 8 ? "Eight contracts on Cato's board, kept to the letter. Posters ask for this Warden by name now." : "",
  },
  {
    id: "the_gravedigger",
    name: "the Gravedigger",
    deed: (s) =>
      s.deaths.length >= 4 ? "Four souls on the memorial roll carry this Warden's weather. The harbor counts its graves carefully." : "",
  },
  {
    id: "the_twice_drowned",
    name: "the Twice-Drowned",
    deed: (s) =>
      s.flags.includes("undertide_shore") ? "Stood living on the Undertide's shore and came back up the way the drowned do — changed, and quiet about it." : "",
  },
  {
    id: "the_unburied",
    name: "the Unburied",
    deed: (s) =>
      s.r33.hell.ghost && s.r33.hell.haunts >= 3
        ? "A Ghost who has haunted in earnest — three hauntings and counting — and let the harbor watch."
        : "",
  },
  {
    id: "the_counted",
    name: "the Counted",
    deed: (s) =>
      s.flags.includes("quarter_count_promised") || s.flags.includes("anas_list_kept")
        ? "Put the harbor's uncounted into the book — names the minutes forgot, written in the Warden's own hand."
        : "",
  },
];

export const epithetById = (id: string): EpithetDef | undefined => EPITHETS.find((e) => e.id === id);

/** The name the harbor currently calls the Warden, epithet and all —
 *  used on the profile card, in texts, and in talk. */
export function displayName(s: GameState): string {
  const base = s.wardenName || "The Warden";
  const ep = epithetById(s.r33.epithet);
  const ghost = s.r33.hell.ghost ? "Ghost " : "";
  return ep ? `${ghost}${base}, ${ep.name}` : `${ghost}${base}`;
}

/** Judge the epithet book: the most recently earned title stands.
 *  Earning is recorded with its deed, and the harbor is told. */
export function judgeEpithets(s: GameState): GameState {
  let cur = s;
  for (const def of EPITHETS) {
    if (cur.r33.epithetsEarned.includes(def.id)) continue;
    const deed = def.deed(cur);
    if (!deed) continue;
    cur = withR33(cur, {
      epithet: def.id,
      epithetDeed: deed,
      epithetsEarned: [...cur.r33.epithetsEarned, def.id],
    });
    cur = addJournal(cur, `Called ${def.name}`, deed);
    cur = news33(cur, {
      headline: `The harbor names its Warden: ${def.name}`,
      body: deed,
      slant: "plain",
      subject: "warden",
    });
  }
  return cur;
}

// ============================================================
// 3. THE INBOX — texts (A4) and letters (C4), one house
// ============================================================

export const NPC_DAILY_TEXT_CAP = 3;
export const WARDEN_DAILY_TEXT_CAP = 3;

type Mood = "happy" | "angry" | "troll" | "kind";

/** Voice banks. The five newest souls and the harbor's loudest
 *  voices speak in their own words; everyone else draws on the
 *  harbor's general banks, shaped by the same moods. {epithet} is
 *  the Warden's earned name, used the way people actually use it. */
const VOICES: Partial<Record<string, Record<Mood, string[]>>> = {
  mirela: {
    happy: ["Tide's out and the Quarter's showing off. Even you could find your way down here today, {epithet}.", "Bell rang clean this morning. Thought of you. Don't let it go to your head."],
    angry: ["You dry-land Wardens and your paper. My streets are UNDERWATER and you're counting seals.", "Read the tide table before you read me, {epithet}. It's the shorter document and it lies less."],
    troll: ["Saw your future in the water this morning. It was wet. That's all I'm saying.", "A gull followed you across the harbor today. Even the birds are keeping your hours now."],
    kind: ["Storm coming Thursday. Get your people under roofs that hold. That's the whole message.", "You walked my streets at low water. The Quarter remembers who gets their boots wet."],
  },
  cato: {
    happy: ["Board's never been busier, {epithet}. Three posters asked for you BY NAME. Two percent of everything, and worth every fraction.", "Kept another contract to the letter. The board notices. So do I."],
    angry: ["You left a poster hanging past deadline. Posters talk, {epithet}, and the board hears everything.", "A contract is a promise the whole city makes. You made me look like I nail up lies. Fix it."],
    troll: ["New notice on the board: 'Warden, lost, last seen reading the board.' Reward's insulting. Wasn't me. (It was me.)", "Somebody posted a bounty on your dignity. I declined it. Standards."],
    kind: ["Quiet word: there's work coming that suits you. Nail it before the ink's dry.", "You keep your contracts. In this harbor that's rarer than honesty and worth more."],
  },
  nadia: {
    happy: ["THE LADDER IS THE LADDER and you're climbing it, {epithet}! Drinks on the house. The house is me. I am the house.", "Saw your last bout in my sleep. Woke up applauding. The neighbors complained. WORTH IT."],
    angry: ["You fight like that again and I'll strike your name off my book myself. The ladder has STANDARDS.", "A grudge unpaid is a bout unfought, {epithet}. The circle is waiting. So am I."],
    troll: ["Your rival's been training. I've seen it. I've also seen your last bout. Should be a lovely funeral either way.", "Odds on you shortened today. Don't ask whose money moved them. (Mine.)"],
    kind: ["Knee acting up? Come by. I know a wrap that lies to it beautifully. We've the same limp, you and I — might as well share the tricks."],
  },
  sef: {
    happy: ["A fine night's selling, {epithet}. The hammer was kind, the room was rich, and your name was mentioned with respect. Thrice.", "Provenance, Warden. Yours improves by the season. I could sell it by now — I won't, but the appraisal flatters us both."],
    angry: ["You were warned about that lot. In writing. By a man you paid. The hammer is sacred, but it is not a nursemaid.", "A bid is a promise. Break one at my block and the whole night market hears the sound it makes."],
    troll: ["A curio came in today that reminded me of you: priceless, slightly cursed, and nobody will say where it's been. Yours for a song. The song is also cursed.", "I sold a rope this week to a man who swore it was for a boat. We both smiled. The harbor provides."],
    kind: ["Between us: not every lot at my block deserves its description. Read the ones I read twice. That's all the favor I can sell you, and I'm not selling it."],
  },
  runa: {
    happy: ["The count balanced today, {epithet}. Every soul accounted for. You have no idea how rare that sentence is, so I'm telling you: it is very rare.", "Your name went in the book cleanly this morning. Some names fight the pen. Yours has learned manners."],
    angry: ["The Registry counts the dead ONCE, Warden. Your recent paperwork suggests the harbor disagrees with me, and I am running out of columns.", "Someone's been filing people who don't exist and unfiling people who do. If it's your weather doing it, we will have a conversation with forms."],
    troll: ["Census humor, once a year, as promised: you are currently the harbor's most-counted person. The gulls are second. It's close.", "I have filed you under three headings so far. The fourth is 'miscellaneous.' Climb out of it at your convenience."],
    kind: ["If you ever need to know whether someone is truly gone — come to the count first. Paper remembers what grief gets wrong."],
  },
  mara: {
    happy: ["Fleet's running fat and the Watch is running late, {epithet}. My two favorite weathers. Drink's on the barge when you're by.", "You move like water when it matters. The fleet notices. So do I."],
    angry: ["My crews eat because I feed them. Cross the fleet's work again and you'll learn what the river charges.", "Paper Warden. That's what they're calling you on the barges. Fix it or own it — I don't carry either kind for free."],
    troll: ["Saw the Watch practicing their rowing. If they get any faster they'll be a danger to the ducks.", "You hail any good barges lately, Warden? Asking for the fog."],
    kind: ["Storm's coming in Thursday's shape. Get your people fed and your boats honest. The river keeps the rest."],
  },
  lace: {
    happy: ["The Steps are pleased with you, {epithet}, in the way stairs are pleased with anything: quietly, and at several levels.", "A rumor about you arrived today that was almost flattering. I corrected nothing. Consider it a gift."],
    angry: ["You have been careless with things I lent you, Warden. The Steps have long memories and short stairs.", "Tea is over. When you are ready to be interesting again, you know the doorway. You always did know the doorway."],
    troll: ["Someone asked me your weakness today. I told them: 'a fondness for being underestimated.' They wrote it down. Adorable.", "I heard you died. I sent no flowers. I never send flowers to rumors."],
    kind: ["A word in the doorway, since doorways are my parish: the man who smiles at your left has priced your right hand. Spend accordingly."],
  },
  vex: {
    happy: ["The Ledger notes your recent conduct with something approaching warmth, {epithet}. Warmth, from us, is a currency. Do not debase it.", "Your account improves. I confess I find the arithmetic… restful."],
    angry: ["You mistake the Ledger's patience for the Ledger's permission. They are different instruments. One of them is now in tune.", "A debt unpaid is a story unfinished, Warden. I dislike unfinished stories. They dislike you back, eventually."],
    troll: ["We have priced your funeral, as a courtesy. The figure is flattering. We will say nothing more; the market dislikes a leak.", "Your enemies multiply like interest. We approve of the rate."],
    kind: ["Restraint is the rarest collateral. You showed some this week. The Ledger keeps such deposits carefully — and returns them, with interest, at the interesting moment."],
  },
};

const GENERAL: Record<Mood, string[]> = {
  happy: ["Heard what you did, {epithet}. The harbor's talking, and for once it's saying it warm. — {name}", "Whatever they're paying you, it's under. Keep going. — {name}"],
  angry: ["We need to talk about what you did, {epithet}. Not here. You know where. — {name}", "The harbor forgets a lot. I keep the other list. — {name}"],
  troll: ["Saw you in the Crier. Lovely picture. They got your good side — the one facing away. — {name}", "The gulls follow you now. Even they can smell a story. — {name}"],
  kind: ["You've got people in this harbor who'd stand in the rain for you. I'm one. Don't make a habit of needing it. — {name}", "Quiet word, {epithet}: you're doing better than the talk says. The talk will catch up. — {name}"],
};

function fillTemplate(tpl: string, s: GameState, npcId: string): string {
  const ep = epithetById(s.r33.epithet);
  const name = s.wardenName || "Warden";
  return tpl
    .replaceAll("{epithet}", ep ? `${name} ${ep.name}` : name)
    .replaceAll("{name}", firstName(npcId));
}

/** Compose an NPC's text in their own mood and voice. The epithet
 *  the harbor has earned for the Warden is how they are addressed —
 *  that is the point of having earned one. */
export function composeText(s: GameState, npcId: string, mood: Mood, salt: string): string {
  const bank = VOICES[npcId]?.[mood] ?? GENERAL[mood];
  const rng = r33Rng(s, `text|${npcId}|${salt}`);
  const tpl = bank[Math.floor(rng() * bank.length)] ?? bank[0]!;
  return fillTemplate(tpl, s, npcId);
}

/** Deliver an NPC text, honoring the whole anti-spam law: the mute
 *  switch, the per-character daily cap, and the day's cooldown. A
 *  text that cannot lawfully arrive simply does not. */
export function deliverText(s: GameState, npcId: string, body: string): GameState {
  if (s.r33.muted.includes(npcId)) return s;
  if (s.dead.includes(npcId as NpcId)) return s;
  const th = s.r33.threads[npcId] ?? {
    messages: [],
    unread: 0,
    lastNpcDay: 0,
    npcToday: 0,
    npcDay: 0,
    sentToday: 0,
    sentDay: 0,
  };
  const today = th.npcDay === s.day ? th.npcToday : 0;
  if (today >= NPC_DAILY_TEXT_CAP) return s;
  if (th.lastNpcDay === s.day && th.messages.length > 0) {
    // One thread, one arrival per dawn at the fastest — live texting,
    // not a siege.
    const last = th.messages[th.messages.length - 1];
    if (last && last.from === "npc" && last.day === s.day && today >= 1) return s;
  }
  const next = {
    ...th,
    messages: [...th.messages, { day: s.day, from: "npc" as const, body }].slice(-60),
    unread: th.unread + 1,
    lastNpcDay: s.day,
    npcToday: today + 1,
    npcDay: s.day,
  };
  return withR33(s, {
    threads: { ...s.r33.threads, [npcId]: next },
    stats: { ...s.r33.stats, textsReceived: s.r33.stats.textsReceived + 1 },
  });
}

/** The Warden texts back. Per-thread send cap with honest feedback;
 *  the reply is judged by the words themselves — apology, threat,
 *  kindness, or plain talk — and the harbor answers accordingly. */
export function sendText(
  s: GameState,
  npcId: string,
  body: string,
): R33Result {
  const text = body.trim().slice(0, 300);
  if (!text) return done(s, "Nothing written, nothing sent.");
  if (s.dead.includes(npcId as NpcId))
    return done(s, `${npcName(npcId)} is on the memorial roll. The dead do not answer texts — the ones who do are in the Undertide, and that is a different conversation.`);
  const th = s.r33.threads[npcId] ?? {
    messages: [],
    unread: 0,
    lastNpcDay: 0,
    npcToday: 0,
    npcDay: 0,
    sentToday: 0,
    sentDay: 0,
  };
  const sentToday = th.sentDay === s.day ? th.sentToday : 0;
  if (sentToday >= WARDEN_DAILY_TEXT_CAP)
    return done(
      s,
      `You've sent ${npcName(npcId)} ${WARDEN_DAILY_TEXT_CAP} texts today already. The harbor's rule is the harbor's rule — for Wardens too. Tomorrow, or in person.`,
    );
  let cur: GameState = withR33(s, {
    threads: {
      ...s.r33.threads,
      [npcId]: {
        ...th,
        messages: [...th.messages, { day: s.day, from: "warden" as const, body: text }].slice(-60),
        unread: 0,
        sentToday: sentToday + 1,
        sentDay: s.day,
      },
    },
    stats: { ...s.r33.stats, textsSent: s.r33.stats.textsSent + 1 },
  });
  // The words are judged, the way the freeform engine judges them:
  // by what they actually are.
  const lower = text.toLowerCase();
  let mood: Mood = "happy";
  let delta = 1;
  let verdict = "";
  if (/\b(sorry|apolog|forgive|my fault|regret)\b/.test(lower)) {
    delta = 5;
    verdict = "an apology, heard";
    mood = "kind";
  } else if (/\b(kill|destroy|ruin|pay for|watch your|coming for|end you|bury)\b/.test(lower)) {
    delta = -6;
    verdict = "a threat, noted";
    mood = "angry";
  } else if (/\b(thank|grateful|owe you|appreciate|kind of you)\b/.test(lower)) {
    delta = 4;
    verdict = "thanks, banked";
    mood = "happy";
  } else if (/\b(love|miss you|come home|darling|my heart)\b/.test(lower)) {
    delta = 4;
    verdict = "warmth, answered";
    mood = "kind";
  } else if (/\b(help|need you|please|urgent|danger)\b/.test(lower)) {
    delta = 2;
    verdict = "a call for help, answered";
    mood = "kind";
  }
  if (delta !== 0) {
    cur = applyEffects(cur, { npcs: { [npcId]: delta } as Partial<Record<NpcId, number>> }).state;
  }
  const reply = composeText(cur, npcId, mood, `reply|${text.slice(0, 24)}`);
  cur = deliverText(cur, npcId, reply);
  return done(cur, `Sent to ${npcName(npcId)} — ${verdict}. They answered in their own time, which was immediately.`);
}

/** Quick replies offered beside the free-text box. */
export const QUICK_REPLIES: { label: string; body: string }[] = [
  { label: "Thank you", body: "Thank you. I mean it, and I don't say it on credit." },
  { label: "I'm sorry", body: "I'm sorry. That's the whole message, and it's owed." },
  { label: "I need your help", body: "I need your help. Not the harbor's. Yours." },
  { label: "Watch yourself", body: "Watch yourself. That's not advice. That's the weather report." },
  { label: "Come by the post", body: "Come by the post when you can. Some things shouldn't be written down." },
];

/** Mute or unmute a character's texts — honored in the thread, in
 *  Settings, solo and shared alike, because the book is the book. */
export function setMuted(s: GameState, npcId: string, muted: boolean): GameState {
  const has = s.r33.muted.includes(npcId);
  if (muted === has) return s;
  return withR33(s, {
    muted: muted ? [...s.r33.muted, npcId] : s.r33.muted.filter((m) => m !== npcId),
  });
}

export function markThreadRead(s: GameState, npcId: string): GameState {
  const th = s.r33.threads[npcId];
  if (!th || th.unread === 0) return s;
  return withR33(s, { threads: { ...s.r33.threads, [npcId]: { ...th, unread: 0 } } });
}

export const unreadTexts = (s: GameState): number =>
  Object.values(s.r33.threads).reduce((n, t) => n + t.unread, 0);

/** A letter arrives at the home base. Paper has no cooldown — but
 *  the harbor's post is not infinite either; the box holds forty. */
export function deliverLetter(
  s: GameState,
  letter: Omit<R33Letter, "id" | "day" | "read">,
): GameState {
  const seq = s.r33.letterSeq + 1;
  const full: R33Letter = { ...letter, id: `letter_${seq}`, day: s.day, read: false };
  return withR33(s, {
    letters: [...s.r33.letters, full].slice(-40),
    letterSeq: seq,
    stats: { ...s.r33.stats, lettersReceived: s.r33.stats.lettersReceived + 1 },
  });
}

export function markLetterRead(s: GameState, letterId: string): GameState {
  return withR33(s, {
    letters: s.r33.letters.map((l) => (l.id === letterId ? { ...l, read: true } : l)),
  });
}

export const unreadLetters = (s: GameState): number => s.r33.letters.filter((l) => !l.read).length;
export const unreadInbox = (s: GameState): number => unreadTexts(s) + unreadLetters(s);

// ============================================================
// 4. THE RUMOR MILL (C3)
// ============================================================

const RUMOR_TEMPLATES: { text: string; subject: string }[] = [
  { text: "They say {warden} was seen at the Drowned Quarter at low water, talking to the tide-reader like an equal.", subject: "warden" },
  { text: "Word is {warden} keeps every contract on Cato's board to the letter. The board's posters are starting to ask for the Warden by name.", subject: "warden" },
  { text: "They say the man behind the curtain has taken an interest in {warden} — the polite kind of interest, which is the expensive kind.", subject: "warden" },
  { text: "A rumor out of the Salt Cells: the lifers have started a book on how long {warden} lasts, and the odds are not unkind.", subject: "warden" },
  { text: "They say a ghost walked the Veil Steps last week, looking for the one who sent it down. Nobody's naming names. Everybody's checking locks.", subject: "harbor" },
  { text: "Word from the Pits: Nadia Ferro has a favorite this season, and the ladder is pretending not to notice.", subject: "nadia" },
  { text: "They say Sef Auric refused a lot last week — a thing off the Undertide's shore that even his hammer wouldn't touch. The room has been quiet since.", subject: "sef" },
  { text: "The Registry's count came out exact this month, and Runa Halloway is supposed to have smiled. Witnesses disagree about whether it happened.", subject: "runa" },
  { text: "They say the tide brought in a door last Thursday — a whole door, standing in the mud of the sunken market, shut. Mirela Quist has forbidden anyone to open it until she says.", subject: "mirela" },
  { text: "Word is a bounty on the board this week is a frame wearing a price tag. The informants know which. The informants are, as ever, selling.", subject: "harbor" },
];

/** A rumor is born from the mill: mostly true, sometimes mutated —
 *  and the mutation is the mechanism, feeding stances and, in time,
 *  the framing book's weather. The mill never names the quiet man;
 *  in his orbit it speaks of the man behind the curtain, as it
 *  always has. */
export function makeRumor(s: GameState, rng: () => number): R33Rumor {
  const tpl = RUMOR_TEMPLATES[Math.floor(rng() * RUMOR_TEMPLATES.length)]!;
  const truth = rng() >= 0.3;
  let text = tpl.text.replaceAll("{warden}", s.wardenName || "the Warden");
  if (!truth) {
    // Details mutate in the telling: numbers grow, places drift.
    text = text
      .replace("twice", "three times")
      .replace("last week", "every night this month")
      .replace("a door", "three doors")
      .replace("exact", "wrong by eleven souls");
    if (text === tpl.text.replaceAll("{warden}", s.wardenName || "the Warden"))
      text = `${text} Or so they say in the other district, where the story has grown in the telling.`;
  }
  const districts = DISTRICTS.map((d) => d.id);
  return {
    id: `rumor_${s.r33.rumorSeq + 1}`,
    day: s.day,
    district: districts[Math.floor(rng() * districts.length)] ?? "docks",
    text,
    truth,
    subject: tpl.subject,
  };
}

export function addRumor(s: GameState, rumor: R33Rumor): GameState {
  return withR33(s, {
    rumors: [...s.r33.rumors, rumor].slice(-24),
    rumorSeq: s.r33.rumorSeq + 1,
    stats: { ...s.r33.stats, rumorsHeard: s.r33.stats.rumorsHeard + 1 },
  });
}

// ============================================================
// 5. THE HARBOR BOARD — gigs (B1) and bounties (C6)
// ============================================================

const GIG_KINDS: { kind: R33Gig["kind"]; titles: string[]; verb: string }[] = [
  { kind: "smuggle", titles: ["Untaxed medicine for the lower wards", "A parcel that skips the toll bridge", "Lamp oil that was never written down"], verb: "run it past the Watch" },
  { kind: "collect", titles: ["A factor's overdue account", "A crane-crew debt, collected kindly", "Rent owed on a sunken-market stall"], verb: "collect what's owed" },
  { kind: "guard", titles: ["Three nights on a grain barge", "A stall watched through the storm nights", "An escort for the Registry's strongbox"], verb: "stand the watch" },
  { kind: "deliver", titles: ["A christening cup, returned quietly", "Medicine to a name that isn't in the books", "A sealed letter, hand to hand"], verb: "carry it true" },
  { kind: "escort", titles: ["A witness walked to the Temple steps", "A census-clerk walked home at night", "A bride's family walked across two districts"], verb: "walk them safe" },
  { kind: "recover", titles: ["A strongbox off a wreck in the harbor mouth", "A stolen bell-rope, found and returned", "A debtor's collateral, wherever it's hidden"], verb: "bring it back" },
];

const GIG_POSTERS: { id: string; name: string }[] = [
  { id: "cato", name: "The Harbor Board" },
  { id: "fen", name: "Fenwick Aldo" },
  { id: "nessa", name: "Nessa of the Drowned Gull" },
  { id: "sella", name: "The Merchant Guild" },
  { id: "mirela", name: "Mirela Quist" },
  { id: "roan", name: "Roan Ibarra" },
  { id: "ana", name: "Ana of the garret" },
  { id: "verity", name: "Sister Verity Lorn" },
];

/** The printed odds of a gig, computed from the Warden who would
 *  take it — power, road, and tide all in the open. */
export function gigChanceFor(s: GameState, kind: R33Gig["kind"], district: string): number {
  let chance = 58 + Math.floor((s.power - 20) / 3);
  if (kind === "smuggle") chance += Math.floor(s.heat / -6) + (s.skills.includes("ghost_step") ? 8 : 0);
  if (kind === "guard" || kind === "escort") chance += s.allies.length * 4;
  if (kind === "recover" && district === "drowned") chance += tideNow(s).scavengePct;
  if (kind === "collect") chance += Math.floor(s.reputation / 8);
  if (s.r33.hell.ghost) chance += 4; // the dead are hard to threaten
  return clamp(chance, 25, 92);
}

function makeGig(s: GameState, rng: () => number, seq: number): R33Gig {
  const def = GIG_KINDS[Math.floor(rng() * GIG_KINDS.length)]!;
  const poster = GIG_POSTERS[Math.floor(rng() * GIG_POSTERS.length)]!;
  const districts = DISTRICTS.map((d) => d.id);
  const district = districts[Math.floor(rng() * districts.length)] ?? "docks";
  const level = Math.max(1, Math.floor(s.decisions / 12));
  const pay = Math.round((14 + rng() * 22 + level * 3) * 2) / 2;
  return {
    id: `gig_${seq}`,
    kind: def.kind,
    title: def.titles[Math.floor(rng() * def.titles.length)]!,
    posterId: poster.id,
    posterName: poster.name,
    district,
    pay: Math.floor(pay),
    deadlineDay: s.day + 2 + Math.floor(rng() * 3),
    chance: gigChanceFor(s, def.kind, district),
    status: "open",
    takenDay: 0,
  };
}

/** The board refreshes on its cycle: old paper comes down, new
 *  paper goes up, and the opening's own anchor posts the first
 *  thread of the run — a job that leads somewhere real. */
export function refreshBoard(s: GameState, rng: () => number): GameState {
  let cur = s;
  const kept = cur.r33.gigs.filter(
    (g) => g.status === "taken" || (g.status === "open" && g.deadlineDay >= cur.day),
  );
  let seq = cur.r33.gigSeq;
  const gigs = [...kept];
  if (cur.day <= 2 && gigs.length === 0) {
    // The first thread: the opening's anchor posts work on day one.
    const anchor = OPENING_ANCHORS[cur.openingId] ?? "";
    const anchorName = anchor ? npcName(anchor) : "The Harbor Board";
    seq += 1;
    gigs.push({
      id: `gig_${seq}`,
      kind: "deliver",
      title: anchor
        ? `The first thread: a delivery for ${anchorName}, who is watching what the new Warden does with it`
        : "The first thread: a delivery for the Harbor Board, nailed up by Cato Brand's own hand",
      posterId: anchor || "cato",
      posterName: anchorName,
      district: cur.district,
      pay: 16,
      deadlineDay: cur.day + 3,
      chance: gigChanceFor(cur, "deliver", cur.district),
      status: "open",
      takenDay: 0,
    });
  }
  while (gigs.filter((g) => g.status === "open").length < 5) {
    seq += 1;
    gigs.push(makeGig(cur, rng, seq));
  }
  cur = withR33(cur, { gigs: gigs.slice(0, 12), gigSeq: seq, gigDay: cur.day });
  return cur;
}

/** Opening anchors by opening id — kept here so the board and the
 *  beginnings agree about whose orbit a run started in. */
export const OPENING_ANCHORS: Record<string, string> = {
  night_ferry: "bram",
  watch_house: "isolde",
  debtors_dawn: "vex",
  market_fire: "kasper",
  bell_morning: "odessa",
  cranes_verdict: "tomas",
  sellas_invitation: "sella",
  kasper_first_light: "kasper",
  yaras_patrol: "yara",
  anselms_ward: "anselm",
  nessas_house: "nessa",
  jorens_debt: "joren",
  ines_remedy: "ines",
  corins_errand: "corin",
  laces_stair: "lace",
  anas_list: "ana",
  fens_manifest: "fen",
  veritys_cells: "verity",
  roans_board: "roan",
  ivos_message: "ivo",
  harrows_audit: "harrow",
  tammas_cell: "tammas",
  mirelas_tide: "mirela",
  catos_board: "cato",
};

export function takeGig(s: GameState, gigId: string): R33Result {
  const gig = s.r33.gigs.find((g) => g.id === gigId);
  if (!gig || gig.status !== "open") return done(s, "That paper is no longer on the board.");
  if (s.r33.gigs.some((g) => g.status === "taken"))
    return done(s, "One contract at a time — the board's rule, and Cato enforces it with a hammer. Finish or fail the one in hand first.");
  const next = withR33(s, {
    gigs: s.r33.gigs.map((g) => (g.id === gigId ? { ...g, status: "taken" as const, takenDay: s.day } : g)),
  });
  return done(
    next,
    `Taken: "${gig.title}" for ${gig.posterName} — ${gig.pay} gold, due by day ${gig.deadlineDay}, success at the printed ${gig.chance}%. The work is in ${districtById(gig.district)?.name ?? gig.district}.`,
  );
}

/** Work the taken gig where it lives. The roll is the printed
 *  chance; success, failure, and their prices are all real. */
export function workGig(s: GameState, gigId: string, rng: () => number): R33Result {
  const gig = s.r33.gigs.find((g) => g.id === gigId);
  if (!gig || gig.status !== "taken") return done(s, "That contract isn't in hand.");
  if (s.district !== gig.district)
    return done(s, `The work is in ${districtById(gig.district)?.name ?? gig.district}. You are in ${districtById(s.district)?.name ?? s.district}. The board pays for arrivals, not intentions.`);
  if (gig.district === "drowned" && !drownedAccess(s).open)
    return done(s, drownedAccess(s).reason);
  const roll = Math.floor(rng() * 100) + 1;
  const posterKey = gig.posterId || "board";
  const memory = { ...s.r33.posterMemory };
  if (roll <= gig.chance) {
    let cur = applyEffects(s, {
      gold: gig.pay,
      reputation: 2,
      npcs: gig.posterId ? ({ [gig.posterId]: 4 } as Partial<Record<NpcId, number>>) : undefined,
    }).state;
    memory[posterKey] = clamp((memory[posterKey] ?? 0) + 10, -100, 100);
    cur = withR33(cur, {
      gigs: cur.r33.gigs.map((g) => (g.id === gigId ? { ...g, status: "done" as const } : g)),
      posterMemory: memory,
      stats: { ...cur.r33.stats, gigsDone: cur.r33.stats.gigsDone + 1 },
    });
    cur = awardXp(cur, "deed", `Contract kept: ${gig.title}`, 14);
    return done(
      cur,
      `Done, and done properly (rolled ${roll} against ${gig.chance}%). ${gig.pay} gold from ${gig.posterName}, the board updated, and the poster remembers — they remember everything on that wall.`,
    );
  }
  let cur = applyEffects(s, {
    health: gig.kind === "guard" || gig.kind === "escort" ? -8 : -3,
    reputation: -2,
    npcs: gig.posterId ? ({ [gig.posterId]: -5 } as Partial<Record<NpcId, number>>) : undefined,
  }).state;
  memory[posterKey] = clamp((memory[posterKey] ?? 0) - 8, -100, 100);
  cur = withR33(cur, {
    gigs: cur.r33.gigs.map((g) => (g.id === gigId ? { ...g, status: "failed" as const } : g)),
    posterMemory: memory,
    stats: { ...cur.r33.stats, gigsFailed: cur.r33.stats.gigsFailed + 1 },
  });
  return done(
    cur,
    `It went wrong (rolled ${roll} against ${gig.chance}%). The pay is gone, the poster knows, and the board's memory is long. No dead end — the board posts fresh paper at dawn, and a failed contract is a reputation to rebuild, not a grave.`,
  );
}

/** Double-cross the poster: keep the cargo, sell it yourself. The
 *  money is real. So is everything after. */
export function betrayGig(s: GameState, gigId: string): R33Result {
  const gig = s.r33.gigs.find((g) => g.id === gigId);
  if (!gig || gig.status !== "taken") return done(s, "That contract isn't in hand.");
  const fence = Math.floor(gig.pay * 1.6);
  const posterKey = gig.posterId || "board";
  const memory = { ...s.r33.posterMemory, [posterKey]: clamp((s.r33.posterMemory[posterKey] ?? 0) - 30, -100, 100) };
  let cur = applyEffects(s, {
    gold: fence,
    heat: 10,
    karma: -6,
    reputation: -3,
    npcs: gig.posterId ? ({ [gig.posterId]: -14 } as Partial<Record<NpcId, number>>) : undefined,
  }).state;
  cur = withR33(cur, {
    gigs: cur.r33.gigs.map((g) => (g.id === gigId ? { ...g, status: "betrayed" as const } : g)),
    posterMemory: memory,
    stats: { ...cur.r33.stats, gigsBetrayed: cur.r33.stats.gigsBetrayed + 1 },
  });
  cur = addRumor(cur, {
    id: `rumor_${cur.r33.rumorSeq + 1}`,
    day: cur.day,
    district: gig.district,
    text: `They say a contract for ${gig.posterName} never arrived — and the Warden's purse got heavier the same week. Coincidences are the harbor's favorite story.`,
    truth: true,
    subject: "warden",
  });
  return done(
    cur,
    `Double-crossed. The cargo fenced for ${fence} gold — more than the honest pay, as it always is the first time. ${gig.posterName} knows. The board knows. The rumor mill is already turning, and posters do not forget a betrayal: it is written in the board's memory at −30.`,
  );
}

// ---------------- Bounties ----------------

const BOUNTY_TARGETS: { id: string; why: string }[] = [
  { id: "ivo", why: "carried a message he was paid to forget, and remembered it for money" },
  { id: "corin", why: "collected a debt from a house under Temple protection" },
  { id: "joren", why: "broke a toll strike with his fists" },
  { id: "sef", why: "sold a lot he had been paid to lose" },
  { id: "cato", why: "nailed up a contract the Guild wanted buried" },
  { id: "nadia", why: "called a bout honest that two houses had paid to fix" },
];

export function refreshBounties(s: GameState, rng: () => number): GameState {
  const open = s.r33.bounties.filter((b) => b.status === "open");
  if (open.length >= 3 || (s.r33.bountyDay === s.day && open.length > 0)) return s;
  let seq = s.r33.bountySeq;
  const bounties = [...s.r33.bounties];
  const posters = [
    { id: "sella", name: "The Merchant Guild" },
    { id: "isolde", name: "The City Watch" },
    { id: "vex", name: "The Pale Ledger" },
    { id: "roan", name: "The Bounty Board" },
  ];
  // Bounded dealing: the roll proposes, but a stubborn run of the
  // same name can never spin the board forever — after a fair
  // number of tries the board simply walks its list in order.
  let attempts = 0;
  while (bounties.filter((b) => b.status === "open").length < 3 && attempts < 60) {
    attempts += 1;
    const t = attempts > 24
      ? BOUNTY_TARGETS[(attempts - 25) % BOUNTY_TARGETS.length]!
      : BOUNTY_TARGETS[Math.floor(rng() * BOUNTY_TARGETS.length)]!;
    if (s.dead.includes(t.id as NpcId)) continue;
    if (bounties.some((b) => b.targetId === t.id && b.status === "open")) continue;
    const poster = posters[Math.floor(rng() * posters.length)]!;
    seq += 1;
    bounties.push({
      id: `bounty_${seq}`,
      targetId: t.id,
      targetName: npcName(t.id),
      posterId: poster.id,
      posterName: poster.name,
      reward: 30 + Math.floor(rng() * 40),
      aliveBonus: 15 + Math.floor(rng() * 20),
      district: DISTRICTS[Math.floor(rng() * DISTRICTS.length)]!.id,
      framed: rng() < 0.22,
      status: "open",
      dayPosted: s.day,
    });
  }
  return withR33(s, { bounties: bounties.slice(-16), bountySeq: seq, bountyDay: s.day });
}

/** The printed odds of a hunt, before anyone commits. */
export function bountyChance(s: GameState, bounty: R33Bounty, alive: boolean): number {
  let chance = 52 + Math.floor((s.power - 20) / 2);
  if (s.district === bounty.district) chance += 10;
  if (alive) chance -= 12; // bringing them in breathing is harder
  if (s.r33.hell.ghost) chance += 5;
  return clamp(chance, 15, 90);
}

/** Hunt a bounty: alive pays the bonus, dead pays the price, and a
 *  framed bounty — if the Warden investigates instead of hunting —
 *  becomes evidence for the framing book. */
export function huntBounty(
  s: GameState,
  bountyId: string,
  mode: "alive" | "dead" | "investigate",
  rng: () => number,
): R33Result {
  const bounty = s.r33.bounties.find((b) => b.id === bountyId);
  if (!bounty || bounty.status !== "open") return done(s, "That bounty is no longer on the board.");
  if (s.dead.includes(bounty.targetId as NpcId))
    return done(s, `${bounty.targetName} is on the memorial roll. The board will strike the notice at dawn.`);
  if (mode === "investigate") {
    if (!bounty.framed)
      return done(
        s,
        `You dig into the paper behind ${bounty.targetName}'s price — witnesses, the poster's hand, the cut-out who carried it. It holds together. This bounty is what it claims to be, which in Vesskar is its own kind of surprise.`,
      );
    let cur = applyEffects(s, {
      reputation: 3,
      karma: 4,
      npcs: { [bounty.targetId]: 10 } as Partial<Record<NpcId, number>>,
    }).state;
    cur = withR33(cur, {
      bounties: cur.r33.bounties.map((b) => (b.id === bountyId ? { ...b, status: "gone" as const } : b)),
    });
    cur = news33(cur, {
      headline: `Bounty on ${bounty.targetName} exposed as a frame`,
      body: `The price on ${bounty.targetName} was a frame's weapon — planted paper, a paid cut-out, and a poster who wanted a hunt, not a capture. The Warden dug instead of hunting, and the board has struck the notice. The framing book grows by one proved case.`,
      slant: "plain",
      subject: bounty.targetId,
    });
    return done(
      cur,
      `The bounty was a frame — planted paper meant to make a hunter do a framer's work. You exposed it instead: ${bounty.targetName} owes you their freedom, the press has the story, and the framing book has a proved case to weigh against the next one.`,
    );
  }
  const chance = bountyChance(s, bounty, mode === "alive");
  const roll = Math.floor(rng() * 100) + 1;
  if (roll > chance) {
    const cur = applyEffects(s, { health: -6 }).state;
    return done(
      cur,
      `The hunt fails (rolled ${roll} against ${chance}%). ${bounty.targetName} was warned, or faster, or luckier — the harbor offers all three explanations at the Gull. The bounty stands. Hunts can be tried again; the board is patient.`,
    );
  }
  if (mode === "alive") {
    let cur = applyEffects(s, {
      gold: bounty.reward + bounty.aliveBonus,
      reputation: 3,
      karma: 2,
      heat: bounty.framed ? 4 : 0,
      npcs: { [bounty.targetId]: -18 } as Partial<Record<NpcId, number>>,
    }).state;
    cur = withR33(cur, {
      bounties: cur.r33.bounties.map((b) => (b.id === bountyId ? { ...b, status: "claimed" as const } : b)),
      stats: { ...cur.r33.stats, bountiesClaimed: cur.r33.stats.bountiesClaimed + 1 },
    });
    cur = awardXp(cur, "deed", `Bounty brought in alive: ${bounty.targetName}`, 16, true);
    return done(
      cur,
      `Brought in breathing (rolled ${roll} against ${chance}%). ${bounty.reward + bounty.aliveBonus} gold — the reward plus the alive bonus, as posted. ${bounty.targetName} will remember who took them, and how. The board pays in front of witnesses, as always.`,
    );
  }
  let cur = applyEffects(s, {
    gold: bounty.reward,
    karma: -5,
    heat: 6,
    npcs: { [bounty.targetId]: -30 } as Partial<Record<NpcId, number>>,
    kill: bounty.targetId as NpcId,
    killCause: `Killed on a bounty posted by ${bounty.posterName}`,
    killBy: "warden",
  }).state;
  cur = withR33(cur, {
    bounties: cur.r33.bounties.map((b) => (b.id === bountyId ? { ...b, status: "dead" as const } : b)),
    stats: { ...cur.r33.stats, bountiesClaimed: cur.r33.stats.bountiesClaimed + 1 },
  });
  return done(
    cur,
    `The bounty is collected the final way (rolled ${roll} against ${chance}%). ${bounty.reward} gold — no alive bonus, as posted. ${bounty.targetName} goes on the memorial roll, and the harbor notes that the Warden's hunts can end in a grave. The dead, in Vesskar, have a way of continuing the conversation.`,
  );
}

// ============================================================
// 6. THE PITS — a dueling ladder with grudges (C7)
// ============================================================

export const PIT_FIGHTERS: { id: string; name: string; base: number }[] = [
  { id: "joren", name: "Joren Pike", base: 34 },
  { id: "yara", name: "Yara Flint", base: 44 },
  { id: "corin", name: "Corin Ash", base: 48 },
  { id: "ivo", name: "Ivo", base: 26 },
  { id: "rook", name: "Sable Rook", base: 52 },
  { id: "sef", name: "Sef Auric", base: 30 },
  { id: "mirela", name: "Mirela Quist", base: 38 },
];

export function pitRival(s: GameState, npcId: string) {
  return (
    s.r33.pit.rivals.find((r) => r.npcId === npcId) ?? {
      npcId,
      wins: 0,
      losses: 0,
      points: 0,
      grudge: 0,
      lastBoutDay: 0,
    }
  );
}

/** The printed odds of a bout, from the ladder book: your shaped
 *  power against theirs, the grudge counted in the open. */
export function pitChance(s: GameState, npcId: string): number {
  const fighter = PIT_FIGHTERS.find((f) => f.id === npcId);
  if (!fighter) return 50;
  const rival = pitRival(s, npcId);
  let chance = 50 + Math.floor((s.power - fighter.base) * 0.9);
  chance -= Math.floor(rival.grudge / 6); // a grudge fights above its record
  if (s.day < s.r33.pit.injuredUntil) chance -= 12; // you are carrying pit injuries
  if (s.playerClass === "pitfighter") chance += 6;
  return clamp(chance, 10, 90);
}

/** Fight a bout on Nadia's ladder. Wins climb, losses teach,
 *  injuries are real, and rivals hold grudges — and text about
 *  them. */
export function fightBout(s: GameState, npcId: string, rng: () => number): R33Result {
  const fighter = PIT_FIGHTERS.find((f) => f.id === npcId);
  if (!fighter) return done(s, "That name isn't on the ladder.");
  if (s.dead.includes(npcId as NpcId)) return done(s, `${fighter.name} is on the memorial roll. The ladder has struck the name.`);
  if (s.r33.pit.lastBoutDay === s.day) return done(s, "One bout a day — Nadia's rule, and the surgeons'. The ladder will still be there at dawn.");
  if (s.health <= 15) return done(s, "The Pits' surgeon refuses to clear you at this health. Nadia backs her surgeon over any fighter, including you.");
  const chance = pitChance(s, npcId);
  const roll = Math.floor(rng() * 100) + 1;
  const won = roll <= chance;
  const rival = { ...pitRival(s, npcId), lastBoutDay: s.day };
  let cur = s;
  if (won) {
    rival.losses += 1;
    rival.grudge = clamp(rival.grudge + 14, 0, 100);
    cur = applyEffects(cur, { gold: 12, reputation: 2, npcs: { [npcId]: -4 } as Partial<Record<NpcId, number>> }).state;
    cur = withR33(cur, {
      pit: {
        ...cur.r33.pit,
        wins: cur.r33.pit.wins + 1,
        points: cur.r33.pit.points + 3,
        lastBoutDay: s.day,
        rivals: [...cur.r33.pit.rivals.filter((r) => r.npcId !== npcId), rival],
      },
      stats: { ...cur.r33.stats, duelsWon: cur.r33.stats.duelsWon + 1 },
    });
    cur = awardXp(cur, "deed", `A bout won on the ladder against ${fighter.name}`, 12);
    if (rival.grudge >= 40) {
      cur = deliverText(cur, npcId, composeText(cur, npcId, "angry", `pit|${s.day}`));
    }
    return done(
      cur,
      `Won (rolled ${roll} against ${chance}%). +3 ladder points, 12 gold of purse, and ${fighter.name} takes it the way the Pits teach: in the open, with a grudge now at ${rival.grudge}. Nadia chalks the book herself. "THE LADDER IS THE LADDER."`,
    );
  }
  rival.wins += 1;
  rival.points += 3;
  rival.grudge = clamp(rival.grudge - 6, 0, 100);
  const hurt = 8 + Math.floor(rng() * 8);
  cur = applyEffects(cur, { health: -hurt, npcs: { [npcId]: 2 } as Partial<Record<NpcId, number>> }).state;
  cur = withR33(cur, {
    pit: {
      ...cur.r33.pit,
      losses: cur.r33.pit.losses + 1,
      lastBoutDay: s.day,
      injuredUntil: Math.max(cur.r33.pit.injuredUntil, s.day + 2),
      rivals: [...cur.r33.pit.rivals.filter((r) => r.npcId !== npcId), rival],
    },
    stats: { ...cur.r33.stats, duelsLost: cur.r33.stats.duelsLost + 1 },
  });
  return done(
    cur,
    `Lost (rolled ${roll} against ${chance}%). −${hurt} Health, and the Pits' surgeon benches you for two dawns — pit injuries are real injuries, and the ladder's book says so. ${fighter.name} gains the points and, being of the Pits, sends respects instead of mockery. Mostly.`,
  );
}

/** The ladder as it stands, Warden included, for the panel and the
 *  press. */
export function pitStandings(s: GameState): { name: string; points: number; warden: boolean }[] {
  const rows = PIT_FIGHTERS.map((f) => ({
    name: f.name,
    points: pitRival(s, f.id).points,
    warden: false,
  }));
  rows.push({ name: s.wardenName || "The Warden", points: s.r33.pit.points, warden: true });
  return rows.sort((a, b) => b.points - a.points);
}

// ============================================================
// 7. AUCTION NIGHTS — Sef's block, and its traps (C8)
// ============================================================

const LOT_POOL: { name: string; desc: string; itemId: string; startBid: number }[] = [
  { name: "A drowned lantern that burns underwater", desc: "Recovered from the harbor mouth. It has never gone out, including during the recovery.", itemId: "drowned_lantern", startBid: 40 },
  { name: "A creditor's cord, knotted in the old style", desc: "Ledger work, beautifully made. What it obliges is between the buyer and the knots.", itemId: "creditors_cord", startBid: 35 },
  { name: "A stormglass eye", desc: "It shows weather that hasn't happened. Sailors swear by it. The Temple swears about it.", itemId: "stormglass_eye", startBid: 45 },
  { name: "A widow's veil of black lace", desc: "Veil Steps work. Wearing it, doors open that were closed to your face.", itemId: "widows_veil", startBid: 30 },
  { name: "A strongbox from the sunken market", desc: "Unopened since the sea took it. Sef guarantees the box. The contents are the buyer's adventure.", itemId: "", startBid: 25 },
  { name: "A christening cup with a Row name engraved", desc: "Silver, beautiful, and — if the engraving is read aloud in the wrong room — extremely educational.", itemId: "", startBid: 28 },
  { name: "A bell-metal ingot from the founders' yard", desc: "Temple metal, honestly come by, or so the paper says, in handwriting that improves as it goes.", itemId: "", startBid: 32 },
  { name: "A curio from the Undertide's shore", desc: "It washes up on no manifest. It is warm in a way objects should not be. Sef describes it exactly, which is to say barely.", itemId: "", startBid: 20 },
];

export function makeLots(s: GameState, rng: () => number): R33Lot[] {
  const pool = [...LOT_POOL];
  const lots: R33Lot[] = [];
  const trapIdx = Math.floor(rng() * 4);
  for (let i = 0; i < 4 && pool.length > 0; i++) {
    const at = Math.floor(rng() * pool.length);
    const def = pool.splice(at, 1)[0]!;
    const trap: R33Lot["trap"] =
      i === trapIdx && rng() < 0.75 ? (["stolen", "framed", "cursed"] as const)[Math.floor(rng() * 3)]! : "";
    lots.push({
      id: `lot_${s.day}_${i}`,
      name: def.name,
      desc: def.desc,
      itemId: def.itemId,
      startBid: def.startBid,
      purse: def.startBid + 20 + Math.floor(rng() * 60),
      trap,
      warned: false,
    });
  }
  return lots;
}

/** Bid on a lot. The room's deepest purse is printed as an honest
 *  estimate before the sale; beat it and the lot is yours — traps
 *  and all, with the consequences arriving the way consequences do. */
export function bidOnLot(s: GameState, lotId: string, bid: number): R33Result {
  const lot = s.r33.lots.find((l) => l.id === lotId);
  if (!lot) return done(s, "That lot has left the block.");
  if (s.r33.lotsDay !== s.day) return done(s, "The sale is over — Sef's nights end at the bell. The next auction night is on the calendar.");
  const amount = Math.floor(bid);
  if (amount < lot.startBid) return done(s, `The lot opens at ${lot.startBid} gold. Sef's hammer does not fall for less than the lot deserves.`);
  if (amount > s.gold) return done(s, "Your purse cannot carry that bid, and Sef's room can always tell.");
  if (amount <= lot.purse) {
    return done(
      s,
      `Outbid. The room's deepest purse went past ${amount} gold and the hammer fell elsewhere. The printed estimate said the room ran deep tonight — it did. No shame in it; the block keeps other nights.`,
    );
  }
  let cur = applyEffects(s, { gold: -amount }).state;
  if (lot.itemId) {
    cur = applyEffects(cur, { items: { [lot.itemId]: 1 } }).state;
  } else {
    cur = applyEffects(cur, { gold: Math.floor(amount / 3) }).state; // a curio resells to a collector at dawn
  }
  cur = withR33(cur, {
    lots: cur.r33.lots.filter((l) => l.id !== lotId),
    stats: { ...cur.r33.stats, auctionsWon: cur.r33.stats.auctionsWon + 1 },
  });
  let tail = `The hammer falls at ${amount} gold — yours. ${lot.itemId ? `${itemById(lot.itemId)?.name ?? lot.name} is in your pack.` : "The curio resells at dawn to a collector who asks nothing, for a third of its price."}`;
  if (lot.trap === "stolen") {
    cur = applyEffects(cur, { heat: 12 }).state;
    cur = deliverLetter(cur, {
      npcId: "isolde",
      fromName: "The City Watch — a courteous notice",
      kind: "summons",
      subject: "Property of interest",
      body: "The Watch writes to advise that an item matching a theft report from the Market Quarter has been traced to a night sale. No accusation is made. The Watch's interest is recorded, which is its own kind of weather. Wanted heat has risen accordingly.",
    });
    tail += " And then the other shoe: the lot was stolen property, and the Watch has traced it to the sale. Heat +12, and a courteous letter that is not really a letter. An informant could have told you — for a price, before the hammer.";
  } else if (lot.trap === "framed") {
    cur = applyEffects(cur, { reputation: -4, karma: -3 }).state;
    cur = addRumor(cur, {
      id: `rumor_${cur.r33.rumorSeq + 1}`,
      day: cur.day,
      district: "market",
      text: `They say the Warden bought a certain engraved cup at a night sale — and that the name on it has been waiting years for exactly that purchase to point at.`,
      truth: true,
      subject: "warden",
    });
    tail += " But the lot was a frame's bait: the purchase itself is the evidence, and the rumor mill is already turning it. Reputation suffers. Somewhere, a framer is pleased with the evening's work.";
  } else if (lot.trap === "cursed") {
    cur = applyEffects(cur, { health: -6 }).state;
    cur = { ...cur, flags: cur.flags.includes("undertide_shore") ? cur.flags : [...cur.flags, "undertide_shore"] };
    tail += " The curio is cold by morning in a way that has nothing to do with temperature, and your dreams had water in them — drowned streets, a bell under the surface, and a shore you now, somehow, know the way to. The Undertide's shore has a new name for its list. Yours.";
  }
  return done(cur, tail);
}

// ============================================================
// 8. INFORMANTS — paid tips, honest odds (C9)
// ============================================================

export interface InformantDef {
  npcId: string;
  district: string;
  cost: number;
  beat: string;
}

export const INFORMANTS: InformantDef[] = [
  { npcId: "ivo", district: "veil", cost: 8, beat: "the Veil Steps and everything carried through them" },
  { npcId: "fen", district: "market", cost: 10, beat: "cargo, contracts, and who is really behind a poster" },
  { npcId: "ana", district: "docks", cost: 6, beat: "the crane rows and the garrets — who is hungry, who is hunted" },
  { npcId: "runa", district: "ledger_row", cost: 10, beat: "the Registry's paper: counts, warrants, and wills" },
  { npcId: "mirela", district: "drowned", cost: 8, beat: "the tides, the drowned streets, and what the water gives back" },
];

export type TipTopic = "heat" | "auction" | "poster" | "bounty" | "hell";

/** Buy a tip. Tips can be stale — the odds of stale are printed
 *  (20%) and honest. No informant, at any price, names the quiet
 *  man or shortens the road to him; the network's oldest rule is
 *  that some names are not merchandise. */
export function buyTip(s: GameState, npcId: string, topic: TipTopic, rng: () => number): R33Result {
  const inf = INFORMANTS.find((i) => i.npcId === npcId);
  if (!inf) return done(s, "That soul doesn't sell word.");
  if (s.dead.includes(npcId as NpcId)) return done(s, `${npcName(npcId)} is on the memorial roll. The dead sell nothing here.`);
  if (s.gold < inf.cost) return done(s, `A tip from ${npcName(npcId)} costs ${inf.cost} gold. Word is merchandise; the network does not run a charity.`);
  let cur = applyEffects(s, { gold: -inf.cost }).state;
  cur = withR33(cur, {
    informantTips: { ...cur.r33.informantTips, [npcId]: (cur.r33.informantTips[npcId] ?? 0) + 1 },
    informantDay: { ...cur.r33.informantDay, [npcId]: s.day },
    stats: { ...cur.r33.stats, tipsBought: cur.r33.stats.tipsBought + 1 },
  });
  const stale = rng() < 0.2;
  if (stale) {
    return done(
      cur,
      `${npcName(npcId)} takes the ${inf.cost} gold and gives you the word — and it smells a day old. Stale tip (the printed odds were 1 in 5): the harbor has already moved. The network refunds nothing; freshness was never guaranteed, only odds.`,
    );
  }
  switch (topic) {
    case "heat": {
      const before = cur.heat;
      cur = applyEffects(cur, { heat: -6 }).state;
      return done(
        cur,
        `${npcName(npcId)}'s word, fresh: which patrols have your description, which corners are read at roll call — and a route home that avoids all of them. Heat ${Math.round(before)} → ${Math.round(cur.heat)}. The network earns its coin.`,
      );
    }
    case "auction": {
      const trapLot = cur.r33.lots.find((l) => l.trap !== "");
      if (!trapLot) return done(cur, `${npcName(npcId)} studies Sef's list and shakes their head: "Tonight's lots are what they claim to be. It happens. Keep the change of my honesty." No trap on the block tonight.`);
      cur = withR33(cur, {
        lots: cur.r33.lots.map((l) => (l.id === trapLot.id ? { ...l, warned: true } : l)),
      });
      return done(
        cur,
        `${npcName(npcId)}'s word, fresh: "${trapLot.name} — that's the one carrying weight it doesn't declare (${trapLot.trap}). Bid with your eyes open, or don't bid." The lot is marked in the sale list.`,
      );
    }
    case "poster": {
      const taken = cur.r33.gigs.find((g) => g.status === "taken");
      const open = cur.r33.gigs.find((g) => g.status === "open");
      const g = taken ?? open;
      if (!g) return done(cur, "The board is bare at the moment. Come back when there's paper to judge.");
      const mem = cur.r33.posterMemory[g.posterId || "board"] ?? 0;
      return done(
        cur,
        `${npcName(npcId)} on ${g.posterName}: their memory of your work stands at ${mem} — ${mem >= 20 ? "they ask for you by name" : mem <= -20 ? "they would cross the street to avoid posting for you" : "they judge you contract by contract, like everyone honest"}. And the pay on "${g.title}" is the pay printed. Cato's board doesn't lie; that's the whole business.`,
      );
    }
    case "bounty": {
      const framed = cur.r33.bounties.find((b) => b.framed && b.status === "open");
      if (!framed) return done(cur, `${npcName(npcId)} reads the bounty notices twice and shrugs: "No planted paper this week. The prices on the board are hunts, not traps. This week."`);
      return done(
        cur,
        `${npcName(npcId)}'s word, fresh and worth every coin: the bounty on ${framed.targetName}, posted by ${framed.posterName}, is a FRAME — planted paper meant to make a hunter do the framer's work. Hunt it and you're the weapon. Investigate it from the board, and it becomes evidence.`,
      );
    }
    case "hell": {
      cur = { ...cur, flags: cur.flags.includes("hell_whisper") ? cur.flags : [...cur.flags, "hell_whisper"] };
      return done(
        cur,
        `${npcName(npcId)} lowers their voice — informants charge extra for volume, and this is free: "The stages below don't test what you did. They test what you ARE, which for most is worse. Carry one honest deed you never told anyone. It spends like coin down there." Your next stage attempt gains +8% — the whisper is in the book.`,
      );
    }
  }
}

// ============================================================
// 9. SAFEHOUSES — cool doors in every district (C10)
// ============================================================

export const SAFEHOUSE_RENT = 12; // per week
export const SAFEHOUSE_DAYS = 7;

export function rentSafehouse(s: GameState, district: string): R33Result {
  const existing = s.r33.safehouses[district];
  if (existing && existing.rentedUntil >= s.day)
    return done(s, `The ${districtById(district)?.name ?? district} safehouse is already yours until day ${existing.rentedUntil}.`);
  if (s.gold < SAFEHOUSE_RENT) return done(s, `A week's rent on a safehouse is ${SAFEHOUSE_RENT} gold, paid to a landlord who asks nothing and forgets professionally. You don't have it.`);
  let cur = applyEffects(s, { gold: -SAFEHOUSE_RENT }).state;
  cur = withR33(cur, {
    safehouses: {
      ...cur.r33.safehouses,
      [district]: { district, rentedUntil: s.day + SAFEHOUSE_DAYS, stashedGold: existing?.stashedGold ?? 0, exposure: existing?.exposure ?? 0 },
    },
  });
  return done(
    cur,
    `Rented: a quiet door in ${districtById(district)?.name ?? district}, yours until day ${s.day + SAFEHOUSE_DAYS}. Behind it, wanted heat cools faster, goods and companions shelter, and the harbor's eyes slide off. Keep the rent paid and the door unremarkable — a safehouse the city learns about is just an address.`,
  );
}

export function stashGold(s: GameState, district: string, amount: number, withdraw: boolean): R33Result {
  const house = s.r33.safehouses[district];
  if (!house || house.rentedUntil < s.day) return done(s, "No rented safehouse there to hold anything.");
  if (s.district !== district) return done(s, `The house is in ${districtById(district)?.name ?? district}. Stashes are kept where they are kept.`);
  if (withdraw) {
    const amt = Math.max(0, Math.min(Math.floor(amount), house.stashedGold));
    if (amt <= 0) return done(s, "Nothing stashed there to take back.");
    let cur = applyEffects(s, { gold: amt }).state;
    cur = withR33(cur, { safehouses: { ...cur.r33.safehouses, [district]: { ...house, stashedGold: house.stashedGold - amt } } });
    return done(cur, `Took ${amt} gold back from behind the ${districtById(district)?.name ?? district} door. The house keeps ${house.stashedGold - amt}.`);
  }
  const amt = Math.max(0, Math.min(Math.floor(amount), s.gold));
  if (amt <= 0) return done(s, "Nothing to stash — your purse is lighter than your caution.");
  let cur = applyEffects(s, { gold: -amt }).state;
  cur = withR33(cur, { safehouses: { ...cur.r33.safehouses, [district]: { ...house, stashedGold: house.stashedGold + amt } } });
  return done(cur, `Stashed ${amt} gold behind the ${districtById(district)?.name ?? district} door. Stashed coin cannot be picked, taxed by events, or spent by accident — it waits, the way good money does.`);
}

// ============================================================
// 10. MENTORSHIP — bonds that trickle, and can turn (C11)
// ============================================================

export const MENTORS: { id: string; craft: string }[] = [
  { id: "tomas", craft: "the crews' patience and the harbor's long memory" },
  { id: "anselm", craft: "the physician's hands and the ward's discipline" },
  { id: "odessa", craft: "the bell, the hours, and the city's listening" },
  { id: "nadia", craft: "the ladder, the circle, and the honest bout" },
  { id: "mirela", craft: "the tides, the drowned streets, and the water's book" },
];

export const APPRENTICES: { id: string; craft: string }[] = [
  { id: "ana", craft: "a garret-keeper's ferocity and a list-keeper's conscience" },
  { id: "ivo", craft: "the runner's memory and the Steps' quick feet" },
  { id: "pip", craft: "the harbor's own weather vane — nerve, hunger, and heart" },
];

export const MENTOR_XP_PER_DAY = 6;

/** Form a mentorship: take a mentor, or take an apprentice. One
 *  bond at a time — a bond is a commitment, not a collection. */
export function startMentorship(s: GameState, npcId: string, role: "mentor" | "apprentice"): R33Result {
  if (s.r33.mentor.npcId) return done(s, `You already walk a mentorship with ${npcName(s.r33.mentor.npcId)}. End it before beginning another — bonds are not stacked like cargo.`);
  if (s.dead.includes(npcId as NpcId)) return done(s, `${npcName(npcId)} is on the memorial roll.`);
  const regard = s.relationships[npcId as NpcId] ?? 0;
  if (role === "mentor" && regard < 25)
    return done(s, `${npcName(npcId)} will not teach a Warden they barely know (their regard stands at ${regard}; 25 opens the conversation). Mentorship is earned before it is given.`);
  if (role === "apprentice" && regard < 15)
    return done(s, `${npcName(npcId)} will not apprentice to a Warden they barely know (their regard stands at ${regard}; 15 opens the conversation). Trust first. Teaching after.`);
  let cur = applyEffects(s, { npcs: { [npcId]: 4 } as Partial<Record<NpcId, number>> }).state;
  cur = withR33(cur, {
    mentor: { npcId, role, sinceDay: s.day, shared: 0, lastDay: s.day, neglect: 0 },
  });
  const def = (role === "mentor" ? MENTORS : APPRENTICES).find((m) => m.id === npcId);
  return done(
    cur,
    role === "mentor"
      ? `${npcName(npcId)} agrees to teach you ${def?.craft ?? "their craft"} — ${MENTOR_XP_PER_DAY} XP a day trickles through the bond while it is tended, and their regard rides on how you carry what you're given.`
      : `${npcName(npcId)} takes your teaching — ${def?.craft ?? "their craft"} grows under your hand, ${MENTOR_XP_PER_DAY} XP a day trickles back through the bond, and what they become is partly your authorship. Tend it. Authorship is judged.`,
  );
}

/** Tend the bond for a day: the trickle flows, the stance answers. */
export function tendMentorship(s: GameState): R33Result {
  const m = s.r33.mentor;
  if (!m.npcId) return done(s, "No mentorship to tend. The harbor offers both directions of the bond — a mentor above you, an apprentice below — in the Harbor panel.");
  if (m.lastDay === s.day) return done(s, `The bond with ${npcName(m.npcId)} is tended for today. Teaching, like tide, keeps a schedule.`);
  let cur = awardXp(s, "deed", `The mentorship with ${npcName(m.npcId)}, tended`, MENTOR_XP_PER_DAY);
  cur = applyEffects(cur, { npcs: { [m.npcId]: 2 } as Partial<Record<NpcId, number>> }).state;
  cur = withR33(cur, {
    mentor: { ...cur.r33.mentor, shared: cur.r33.mentor.shared + MENTOR_XP_PER_DAY, lastDay: s.day, neglect: 0 },
  });
  return done(cur, `Tended. +${MENTOR_XP_PER_DAY} XP through the bond with ${npcName(m.npcId)} (${cur.r33.mentor.shared} shared all told), and their regard warms by the deed.`);
}

/** Use the bond — ask the hard favor. It works. It also costs. */
export function useMentorship(s: GameState): R33Result {
  const m = s.r33.mentor;
  if (!m.npcId) return done(s, "No bond to draw on.");
  let cur = applyEffects(s, {
    gold: 18,
    npcs: { [m.npcId]: -8 } as Partial<Record<NpcId, number>>,
  }).state;
  cur = deliverText(cur, m.npcId, composeText(cur, m.npcId, "angry", `used|${s.day}`));
  return done(
    cur,
    `You drew on ${npcName(m.npcId)}'s name and credit — 18 gold of doors opened and questions unasked. It worked. It also landed exactly the way using a person lands: their regard cools, and their text says the rest. Bonds used become debts. Debts, in Vesskar, are a genre.`,
  );
}

/** End the bond — well, badly, or by betrayal. All three are real
 *  endings with real weather after them. */
export function endMentorship(s: GameState, how: "honor" | "drift" | "betray"): R33Result {
  const m = s.r33.mentor;
  if (!m.npcId) return done(s, "No bond to end.");
  const name = npcName(m.npcId);
  let cur = s;
  let note = "";
  if (how === "honor") {
    cur = applyEffects(cur, { npcs: { [m.npcId]: 8 } as Partial<Record<NpcId, number>>, reputation: 2 }).state;
    note = `Ended in honor: ${name} and you part as the harbor's best stories part — with the teaching complete, the thanks said aloud, and the door left open. Loyalty, banked where the city can see it.`;
  } else if (how === "drift") {
    cur = applyEffects(cur, { npcs: { [m.npcId]: -4 } as Partial<Record<NpcId, number>> }).state;
    note = `The bond with ${name} ends the way untended things end — not with a door slammed but with a door nobody opens anymore. A small coldness, kept.`;
  } else {
    cur = applyEffects(cur, {
      gold: 30,
      karma: -8,
      npcs: { [m.npcId]: -24 } as Partial<Record<NpcId, number>>,
    }).state;
    // A betrayed apprentice takes it to the circle; a betrayed
    // mentor's friends take it everywhere.
    if (m.role === "apprentice" && PIT_FIGHTERS.some((f) => f.id === m.npcId)) {
      const rival = { ...pitRival(cur, m.npcId), grudge: 70, lastBoutDay: cur.day };
      cur = withR33(cur, { pit: { ...cur.r33.pit, rivals: [...cur.r33.pit.rivals.filter((r) => r.npcId !== m.npcId), rival] } });
    }
    cur = addRumor(cur, {
      id: `rumor_${cur.r33.rumorSeq + 1}`,
      day: cur.day,
      district: cur.district,
      text: `They say the Warden sold out their own ${m.role === "mentor" ? "mentor" : "apprentice"} — ${name}, of all people. The harbor has a long memory for exactly that shape of deed.`,
      truth: true,
      subject: "warden",
    });
    note = `Betrayed. You sold ${name}'s trust for 30 gold of advantage, and the harbor — which forgives murder faster than it forgives that — has written it in the mill. ${m.role === "apprentice" ? "And some betrayals take it to the Pits: a grudge now stands on Nadia's ladder at 70." : "A mentor's friends are everywhere. Expect weather."}`;
  }
  cur = withR33(cur, { mentor: { npcId: "", role: "", sinceDay: 0, shared: cur.r33.mentor.shared, lastDay: 0, neglect: 0 } });
  cur = addJournal(cur, `The bond with ${name}, ended`, note);
  return done(cur, note);
}

// ============================================================
// 11. THE FERRYMAN'S LADDER — a career of crossings (B3)
// ============================================================

export const FERRY_RANKS = [
  { rank: 0, name: "Deckhand", crossings: 0, pay: 6 },
  { rank: 1, name: "Ferryman's Hand", crossings: 5, pay: 9 },
  { rank: 2, name: "Licensed Ferryman", crossings: 12, pay: 13 },
  { rank: 3, name: "Master of Crossings", crossings: 25, pay: 18 },
  { rank: 4, name: "Harbor Ferryman", crossings: 45, pay: 25 },
];

export const ferryRankDef = (rank: number) => FERRY_RANKS[clamp(rank, 0, 4)]!;

/** Work a crossing shift. Tide-timed: the pay is honest, the
 *  passengers are people, and once in a while a passenger is a
 *  temptation with a purse. */
export function ferryShift(s: GameState, rng: () => number): R33Result {
  if (s.district !== "docks" && s.district !== "drowned")
    return done(s, "Crossings are worked from the Dockyards or the Drowned Quarter — the water is the workplace. Travel there first.");
  if (s.r33.ferry.lastShiftDay === s.day)
    return done(s, "One shift a day. The river keeps schedules too, and it does not double them for anyone.");
  const rank = ferryRankDef(s.r33.ferry.rank);
  const tide = tideNow(s);
  const tideBonus = tide.id === "low" ? 2 : tide.id === "high" ? 4 : 0; // high water pays: nobody else will pole it
  const pay = rank.pay + tideBonus;
  let cur = applyEffects(s, { gold: pay }).state;
  let crossings = cur.r33.ferry.crossings + 1;
  let tail = `One shift on the water: ${pay} gold (${rank.pay} for a ${rank.name}, +${tideBonus} for ${tide.name.toLowerCase()} — the tide pays for its own difficulty).`;
  const roll = rng();
  if (roll < 0.22) {
    // A passenger with a secret.
    const souls = CAST.filter((c) => !s.dead.includes(c.id) && c.id !== "cassian");
    const passenger = souls[Math.floor(rng() * souls.length)]!;
    cur = applyEffects(cur, { npcs: { [passenger.id]: 3 } as Partial<Record<NpcId, number>> }).state;
    tail += ` ${passenger.name} crossed with you and talked the way people talk on water — honestly, because the shore can't hear. Their regard warms. What they said stays on the river, which is the ferryman's whole professional oath.`;
  } else if (roll < 0.38) {
    // A smuggling temptation.
    const offer = 18 + Math.floor(rng() * 14);
    if (rng() < 0.5 + (s.karma < -20 ? 0.15 : 0)) {
      const caught = rng() < 0.3;
      cur = applyEffects(cur, { gold: offer, heat: caught ? 14 : 4 }).state;
      cur = withR33(cur, { ferry: { ...cur.r33.ferry, smuggled: cur.r33.ferry.smuggled + 1 } });
      tail += ` And the other cargo: a passenger's "luggage," unmanifested, worth ${offer} gold to carry and not see. You carried it. ${caught ? "The Watch's lantern found the boat at the far shore — heat rises, and the crossing book notes the fare in a hand that isn't yours." : "The far shore asked nothing. The river keeps your secret the way it keeps everything: completely, and forever, and for its own reasons."}`;
    } else {
      cur = applyEffects(cur, { karma: 2, reputation: 1 }).state;
      tail += ` A passenger offered ${offer} gold for cargo that was never to be seen. You poled the passenger and left the cargo on the dock, in the lantern light, where everyone could watch you do it. The river notices that kind of thing. So does the shore.`;
    }
  }
  const nextRank = FERRY_RANKS.find((r) => r.rank === cur.r33.ferry.rank + 1);
  let newRank = cur.r33.ferry.rank;
  if (nextRank && crossings >= nextRank.crossings) {
    newRank = nextRank.rank;
    tail += ` And the ladder moves: ${crossings} crossings makes you a ${nextRank.name}. The harbor's ferrymen acknowledge it the way they acknowledge weather — by adjusting, permanently.`;
    cur = news33(cur, {
      headline: `The Warden rises on the Ferryman's ladder: ${nextRank.name}`,
      body: `${cur.wardenName || "The Warden"} has worked ${crossings} crossings on the harbor's water and holds the rank of ${nextRank.name} — a career the river itself keeps the book for.`,
      slant: "plain",
      subject: "warden",
    });
  }
  cur = withR33(cur, {
    ferry: {
      ...cur.r33.ferry,
      crossings,
      rank: newRank,
      earned: cur.r33.ferry.earned + pay,
      lastShiftDay: s.day,
    },
  });
  cur = awardXp(cur, "deed", "A crossing worked on the harbor's water", 8);
  return done(cur, tail);
}

// ============================================================
// 12. THE CALENDAR — a living year (B4)
// ============================================================

export interface CalendarDef {
  id: string;
  name: string;
  text: string;
  /** Day in the 28-day season when it falls. */
  seasonDay: number;
  days: number;
}

export const CALENDAR: CalendarDef[] = [
  {
    id: "census_day",
    name: "Census Day",
    text: "The Registry counts the harbor — every soul, every house, every boat. Runa Halloway's clerks walk the districts with the great book. The count is sacred, and the harbor behaves like it: heat is audited, names are checked, and a Warden's karma is read against the record in the open.",
    seasonDay: 4,
    days: 1,
  },
  {
    id: "storm_week",
    name: "Storm Week",
    text: "The autumn storms come in off the sea for three days: travel is dear, scavenging is rich and dangerous, and the Drowned Quarter surges — Mirela's bell rings the water warnings and the Quarter rides it out the way it always has, in boats and on roofs.",
    seasonDay: 11,
    days: 3,
  },
  {
    id: "harbor_day",
    name: "Harbor Day",
    text: "The harbor's own holiday: the cranes rest, the bell rings the full changes at noon, the Pits run an exhibition ladder, and every house in Vesskar pretends, for one day, to be one house. Debts are not collected on Harbor Day. Grudges, officially, are.",
    seasonDay: 18,
    days: 1,
  },
  {
    id: "low_water_fair",
    name: "The Fair of the Low Water",
    text: "The Drowned Quarter's festival, held on the year's lowest tides: stalls on the exposed mud, races across the flats, and the sunken market's doors standing open in the daylight for once. The whole harbor comes down to walk the drowned streets dry-shod and remember whose city it also is.",
    seasonDay: 25,
    days: 1,
  },
];

export function calendarOn(day: number): CalendarDef | null {
  const seasonDay = ((day - 1) % 28) + 1;
  for (const def of CALENDAR) {
    if (seasonDay >= def.seasonDay && seasonDay < def.seasonDay + def.days) return def;
  }
  return null;
}

export function calendarUpcoming(day: number): { def: CalendarDef; inDays: number } | null {
  for (let ahead = 1; ahead <= 4; ahead++) {
    const ev = calendarOn(day + ahead);
    if (ev && calendarOn(day + ahead - 1)?.id !== ev.id) return { def: ev, inDays: ahead };
  }
  return null;
}

// ============================================================
// 13. NPC-TRIGGERED EVENTS (A5)
// ============================================================

const NPC_EVENT_POOL: Omit<R33NpcEvent, "id" | "day">[] = [
  {
    kind: "feud",
    hostId: "rook",
    hostName: "Sable Rook",
    title: "A feud, declared in the open",
    body: "Sable Rook has declared a feud against a Guild factor's house — openly, at the Gull, with witnesses and a written cause. Both sides are courting the Warden's weight. Feuds in Vesskar are weather: you can stand in them, against them, or under a roof and pay the roof's price.",
    targetId: "",
  },
  {
    kind: "wedding",
    hostId: "nessa",
    hostName: "Nessa of the Drowned Gull",
    title: "A wedding at the Gull",
    body: "A dock crewman's daughter is marrying a Watch corporal at the Drowned Gull — a wedding across the harbor's oldest fence, and half the city calls it hope and the other half calls it strategy. The Warden is invited, which in Vesskar is a political act with cake.",
    targetId: "",
  },
  {
    kind: "funeral",
    hostId: "verity",
    hostName: "Sister Verity Lorn",
    title: "A funeral nobody claimed",
    body: "A prisoner died in the Salt Cells with no family to claim the body, and Sister Verity is burying him from the Temple with the full tolling — and has asked, publicly, whether the Warden's post will send anyone. The harbor watches what its institutions do for the unclaimed. It is, the advocate says, the whole test.",
    targetId: "",
  },
  {
    kind: "vengeance",
    hostId: "ana",
    hostName: "Ana of the garret",
    title: "A vengeance ride is forming",
    body: "A crane crew is arming to ride against the factor who cut their winter wages — Ana brought the word to the post before the crews finished arming, which is either loyalty to the Warden or fear of what the crews will do. Probably, she says, both. The ride goes at dusk, with the Warden's answer or without it.",
    targetId: "",
  },
  {
    kind: "bounty",
    hostId: "roan",
    hostName: "Roan Ibarra",
    title: "A price on a friend of the post",
    body: "A new bounty has gone up on the board — on a soul the harbor knows stands close to the Warden — posted through a cut-out with Guild-weight coin behind it. Roan kept the nail half-driven for one day, as a courtesy. The courtesy expires at dawn.",
    targetId: "",
  },
  {
    kind: "census",
    hostId: "runa",
    hostName: "Runa Halloway",
    title: "The Registry audits the Drowned Quarter",
    body: "The Registry has ordered a special count of the Drowned Quarter — the first in eleven years — and the Quarter is deciding whether the count is recognition or a prelude to clearance. Mirela Quist has asked, through channels, whether the Warden will stand in the mud while the clerks work. The answer will be remembered in two cities at once.",
    targetId: "",
  },
  {
    kind: "ghosthunt",
    hostId: "odessa",
    hostName: "Odessa Rill",
    title: "A ghost hunt is called",
    body: "Something has been seen on the Veil Steps three nights running — a figure the watchers describe with unusual agreement and unusual fear. The Temple is calling a ghost hunt: the bell, the salt, the names of the dead read aloud. The Warden's presence is requested. The Warden's absence will also be noted, by audiences living and otherwise.",
    targetId: "",
  },
  {
    kind: "auction",
    hostId: "sef",
    hostName: "Sef Auric",
    title: "An unscheduled night sale",
    body: "Sef Auric has called an off-calendar auction night — a single estate, a dead collector's whole cabinet, sold in one evening because the heirs are feuding and the harbor's shadows smell opportunity. Estates like this draw every purse in the city, and at least one lot in every such sale is carrying more than its description.",
    targetId: "",
  },
];

/** Answer an NPC-started event: join it, oppose it, or ignore it.
 *  All three are real answers with real results. */
export function resolveNpcEvent(s: GameState, choice: "join" | "oppose" | "ignore"): R33Result {
  const ev = s.r33.pendingEvent;
  if (!ev) return done(s, "No event is waiting on your answer.");
  let cur = withR33(s, { pendingEvent: null });
  const host = ev.hostId;
  const withHost = (delta: number) =>
    host && CAST.some((c) => c.id === host)
      ? ({ [host]: delta } as Partial<Record<NpcId, number>>)
      : undefined;
  switch (ev.kind) {
    case "feud":
      if (choice === "join") {
        cur = applyEffects(cur, { power: 4, reputation: 2, npcs: withHost(8), heat: 3 }).state;
        return done(cur, `You stood in the feud — openly, on the declared side. The feud settles the way feuds do when a Warden's weight is in the scale: quickly, and with the losing house paying the Gull's damages and remembering both of you. Power and reputation rise; the Watch notes the heat of it. The chronicle has it, and so does the press.`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { reputation: 4, karma: 2, npcs: withHost(-6) }).state;
        return done(cur, `You stood against the feud and broke it up in the open — separated the houses, read the cause aloud, and made both sides price their pride in public. The harbor calls it the Warden's peace. The declarer calls it something else, in texts. Both are recorded.`);
      }
      cur = applyEffects(cur, { reputation: -3, npcs: withHost(-4) }).state;
      return done(cur, `You let the feud run. It ran — two nights of broken stalls and one broken arm — and settled itself at a price the harbor lays partly at the door of the post that stayed home. Ignoring is also an answer. The harbor grades it.`);
    case "wedding":
      if (choice === "join") {
        cur = applyEffects(cur, { gold: -8, karma: 4, reputation: 3, npcs: withHost(8) }).state;
        return done(cur, `You came, you gifted, you danced one dance with the bride's grandmother that the Gull will describe for a year. A Watch corporal and a crane crew are now one family, and the Warden's blessing is in the marriage's foundation — the harbor files such things under 'load-bearing.'`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { reputation: -2, npcs: withHost(-8) }).state;
        return done(cur, `You sent the post's objections — a Warden's seal on a complaint about a wedding's politics. It was read aloud at the Gull, as such things are, and the laughter had an edge. The marriage proceeds. The harbor's memory proceeds with it.`);
      }
      cur = applyEffects(cur, { npcs: withHost(-3) }).state;
      return done(cur, `You sent regrets. The wedding was lovely, the whole harbor says so, at length, in your hearing, for a week. A small coldness where a warmth was offered — the harbor's smallest currency, and it spends everywhere.`);
    case "funeral":
      if (choice === "join") {
        cur = applyEffects(cur, { karma: 5, reputation: 3, npcs: withHost(9) }).state;
        return done(cur, `You stood at the unclaimed man's grave and heard his name read with the full tolling. Sister Verity's voice, at the graveside, for the record: "The post came. Remember that the post came." The harbor does. The cells do. It matters in both places more than most verdicts.`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { reputation: -3, npcs: withHost(-8) }).state;
        return done(cur, `You questioned the expense of a full tolling for an unclaimed prisoner — in writing. The letter was read in the Temple, in the cells, and at the Gull, in three different tones, all of them bad for you. The funeral proceeded. So did the story.`);
      }
      cur = applyEffects(cur, { karma: -3, npcs: withHost(-5) }).state;
      return done(cur, `The post sent no one. The bell tolled anyway — Verity sees to that — but the empty place where the post should have stood was the best-attended part of the ceremony. The unclaimed are the harbor's mirror. It remembers who looks away.`);
    case "vengeance":
      if (choice === "join") {
        cur = applyEffects(cur, { power: 4, heat: 8, karma: -2, npcs: withHost(8) }).state;
        return done(cur, `You rode with the crews. The factor's counting-house lost its windows, its strongbox, and its nerve, in that order — and the winter wages were "found" in a desk drawer by midnight. The crews call it justice. The Watch calls it a riot with a Warden in it. Both write it down.`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { reputation: 3, karma: 3, heat: -4, npcs: withHost(-4) }).state;
        return done(cur, `You stood in the road at dusk and talked forty armed people down to a negotiation — the wages audited, the factor fined, the ride unridden. It is the hardest trick in the harbor and you did it with your voice. Ana's regard cools a degree — she'd armed her hopes — and the crews' spokesman shakes your hand like a treaty.`);
      }
      cur = applyEffects(cur, { health: -4, reputation: -3 }).state;
      return done(cur, `The ride went without you. It went badly — a factor's guard fired into the dark, two crewmen are in Anselm's ward, and the wages are still unpaid. The harbor's verdict is simple and it is everywhere by morning: the post was told, and the post stayed home.`);
    case "bounty":
      if (choice === "join") {
        cur = applyEffects(cur, { gold: 20, reputation: 2 }).state;
        cur = withR33(cur, { bounties: cur.r33.bounties.map((b) => (b.status === "open" ? { ...b, dayPosted: b.dayPosted } : b)) });
        return done(cur, `You put the post's weight behind the hunt — patrols briefed, doors opened. The price was claimed by a hunter out of the Veil by week's end (the board pays you a finder's 20 for the post's part), and the soul it was on is in the Salt Cells awaiting a bench. The harbor notes whose side the seal was on.`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { karma: 4, reputation: 2, npcs: withHost(6) }).state;
        return done(cur, `You struck the notice's authority in the open — the post vouched for the hunted soul's whereabouts on the night in question, and a vouched alibi from the seal is a wall a cut-out's coin can't climb. The bounty withers on the board. Somewhere, a payer has wasted good money, and knows whose seal wasted it.`);
      }
      cur = applyEffects(cur, { reputation: -2 }).state;
      return done(cur, `The courtesy expired. The hunt ran its course without the post — the soul was taken at the toll bridge by professionals, and the board's book records the Warden's answer as the one the harbor expected least: none.`);
    case "census":
      if (choice === "join") {
        cur = applyEffects(cur, { karma: 4, reputation: 3, npcs: { mirela: 8, runa: 6 } as Partial<Record<NpcId, number>> }).state;
        cur = { ...cur, flags: cur.flags.includes("quarter_counted") ? cur.flags : [...cur.flags, "quarter_counted"] };
        return done(cur, `You stood in the mud for three days while the clerks counted the Quarter house by house, boat by boat, name by name — forty-one families, in the book, in ink, with the Warden's seal on the return. Mirela's verdict, delivered at the tide bell: "Counted. Now let them try to uncount us in daylight." The Registry's book and the Quarter's memory agree, for once, exactly.`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { reputation: -2, npcs: { mirela: -10, runa: 4 } as Partial<Record<NpcId, number>> }).state;
        return done(cur, `You backed the council's hesitation and the count was postponed — the Registry is pleased, the Quarter is not, and Mirela Quist's next text says the rest in her own words. A postponed count is also a result. The Quarter files it under the other kind.`);
      }
      cur = applyEffects(cur, { npcs: { mirela: -5, runa: -3 } as Partial<Record<NpcId, number>> }).state;
      return done(cur, `The count went ahead without the post — Runa's clerks did it properly, because Runa does everything properly, and the Quarter cooperated coldly and completely. The numbers are in the book. The warmth is not. Both facts will matter, in different rooms, for years.`);
    case "ghosthunt":
      if (choice === "join") {
        cur = applyEffects(cur, { karma: 3, reputation: 3, npcs: withHost(7) }).state;
        return done(cur, `You walked the hunt: the bell, the salt, the names read aloud on the Steps at midnight. Whatever was there — grief, guilt, or something the Undertide let slip — it did not stay for the reading of its name. The Steps sleep quiet again, and the Temple's book records the Warden among the hunters. The dead, the harbor says, respect an audience that shows up.`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { power: 3, reputation: -2, npcs: withHost(-5) }).state;
        return done(cur, `You called the hunt superstition in the Temple's hearing and posted a Watch patrol instead. The patrol saw nothing, reported nothing, and resigned from night duty on the Steps within the week, without explanation, in writing. The harbor draws its own conclusions. It always does.`);
      }
      cur = applyEffects(cur, { reputation: -2 }).state;
      return done(cur, `The hunt went without you and found — depending on which witness the Gull believes — nothing, everything, or a name nobody will repeat. Your absence is in all three versions. The harbor's ghosts, like its creditors, note who attends and who does not.`);
    case "auction":
      if (choice === "join") {
        cur = applyEffects(cur, { gold: 15, reputation: 2, npcs: withHost(5) }).state;
        return done(cur, `You attended, bid twice for form, and let the estate's cabinet scatter to the harbor's purses — your presence alone steadied the room's prices, and Sef's gratitude arrived as a seller's premium quietly added to a lot you did take. The dead collector's heirs are feuding still, but richer, which in their family is the same thing.`);
      }
      if (choice === "oppose") {
        cur = applyEffects(cur, { heat: -3, reputation: 2, npcs: withHost(-6) }).state;
        return done(cur, `You sent the Watch's courtesy notice — not a raid, a reminder — and three of the evening's lots were quietly withdrawn before the hammer. Sef's smile, reported by everyone who saw it, did not reach his eyes for a full hour. The sale proceeded smaller, cleaner, and entirely legal, which the room agreed was a novelty.`);
      }
      cur = applyEffects(cur, { npcs: withHost(-2) }).state;
      return done(cur, `The sale ran without you. By the Crier's account it was a famous night — and one of the lots, a thing off a drowned estate, has been causing its buyer dreams he describes as "tidal." The harbor files it where it files everything it cannot explain: under your name, among the things you weren't there for.`);
  }
  return done(cur, "The event has been answered.");
}

// ============================================================
// 14. WILLS & CONTESTED INHERITANCE (C5)
// ============================================================

/** Write or amend the Warden's will at the Registry: an heir, a
 *  share of gold, and a note in the Warden's own words. */
export function setWill(s: GameState, heirId: string, goldPct: number, note: string): R33Result {
  const pct = clamp(Math.floor(goldPct), 0, 100);
  const cur = withR33(s, {
    will: {
      heirId,
      goldPct: pct,
      note: note.trim().slice(0, 400),
      contested: false,
      contestDay: 0,
      claimant: "",
    },
  });
  const heirName = heirId ? npcName(heirId) : "the Registry, for the harbor's unclaimed";
  return done(
    cur,
    `The will is written and sealed at the Registry: ${heirName} inherits, with ${pct}% of your gold bequeathed and your note on file in your own words. Runa's clerks file it where wills live — beside the count, under lock, in ink. On your death it executes through the inheritance law like any other deed. A disputed will, though, becomes a fight — and fights, in Vesskar, are playable.`,
  );
}

/** Answer a contested will: defend it before a bench, or settle
 *  with the claimant. The heir fights with the Warden's record
 *  behind them. */
export function resolveWillContest(s: GameState, how: "defend" | "settle", rng: () => number): R33Result {
  const will = s.r33.will;
  if (!will || !will.contested) return done(s, "No contested will stands open.");
  if (how === "settle") {
    const price = 25;
    if (s.gold < price) return done(s, `The claimant's price is ${price} gold, and the purse cannot carry it. The contest stands.`);
    let cur = applyEffects(s, { gold: -price, reputation: 1 }).state;
    cur = withR33(cur, { will: { ...will, contested: false, claimant: "" } });
    return done(cur, `Settled for ${price} gold, paid in the Registry's hearing room with the clerks as witnesses. ${will.claimant} withdraws the claim and signs the book. The will stands — bought quiet, which in Vesskar is a recognized form of standing.`);
  }
  const chance = clamp(55 + Math.floor(s.reputation / 3) + Math.floor((s.relationships.runa ?? 0) / 4), 20, 92);
  const roll = Math.floor(rng() * 100) + 1;
  if (roll <= chance) {
    let cur = applyEffects(s, { reputation: 3, karma: 2 }).state;
    cur = withR33(cur, { will: { ...will, contested: false, claimant: "" } });
    cur = news33(cur, {
      headline: "The Warden's will stands",
      body: `${will.claimant}'s contest of the Warden's will was heard and dismissed — the Registry's book, the witnesses, and the Warden's own record carried the day. The inheritance law holds, and the harbor's heirs breathe easier.`,
      slant: "plain",
      subject: "warden",
    });
    return done(cur, `Defended and won (rolled ${roll} against ${chance}% — reputation and the Registry's regard, printed on the roll). The bench dismisses ${will.claimant}'s claim in full. The will stands exactly as written.`);
  }
  let cur = applyEffects(s, { reputation: -3 }).state;
  cur = withR33(cur, { will: { ...will, goldPct: Math.max(0, will.goldPct - 25), contested: false, claimant: "" } });
  return done(
    cur,
    `Defended and lost (rolled ${roll} against ${chance}%). The bench finds the codicil's witnesses wanting and awards ${will.claimant} a quarter-share out of the bequest — the will's gold share falls by 25 points. The rest stands. Even a lost contest ends somewhere real: the paper is settled, and settled paper stops bleeding.`,
  );
}

// ============================================================
// 15. THE MERCHANTS' DEEPENING BARGAINS (C12)
// ============================================================

export interface ChainBeat {
  title: string;
  text: string;
  cost: number; // gold, 0 = none
  rewardText: string;
}

/** Each mysterious merchant's signature chain: three visits, each
 *  deepening the bargain, each landing somewhere real — a place, a
 *  truth, an item, a door — and braided into at least two other
 *  systems apiece. The Lantern's chain walks toward the shore of
 *  the drowned country and stops there, the way he does. */
export const MERCHANT_CHAINS: Record<string, { name: string; beats: ChainBeat[] }> = {
  sorrow: {
    name: "Mother Sorrow's candles",
    beats: [
      { title: "A candle for the unnamed", text: "She asks you to carry a candle — lit, by hand, no cart, no hurry — to the Drowned Quarter's chapel and set it among the unnamed dead. 'You'd be surprised,' she says, 'what carrying does to the carrier.'", cost: 0, rewardText: "The Quarter sees the Warden carry a candle for its unnamed. Mirela's regard, and the shore's, are earned." },
      { title: "The names she keeps", text: "She shows you her book — not the candles, the names she writes down for the dead nobody else recorded. She asks the Warden to add one: a name from your own record, someone the harbor's books lost.", cost: 0, rewardText: "A name from your memorial roll is written in Mother Sorrow's book. The dead are counted twice now, in two books, by two keepers." },
      { title: "The candle that comes back", text: "A candle arrives at the post, lit, though nobody carried it. Hers. 'Some of them come back,' she says, when you find her. 'It means the shore has your name spelled right. Nothing more. Nothing less. Do not ask the candle questions, Warden. It is not that kind of light.'", cost: 0, rewardText: "The shore knows your name. The Undertide's stages, should you ever face them, open 5% kinder — the dead remember a kindness done in the dark." },
    ],
  },
  lantern: {
    name: "Brother Lantern's light",
    beats: [
      { title: "What the light shows first", text: "He hauls the drowned lantern up for you alone and lets you look into it. In the green-gold burn you see the harbor mouth at night — and a second harbor beneath it, street for street, bell for bell, patient as held breath. 'It shows everyone something,' he says. 'It showed you the address. Most see fish.'", cost: 0, rewardText: "You have seen the drowned mirror with your own eyes. The Drowned Quarter's tides will read 5% kinder to you from now on — some knowledge is a kind of footing." },
      { title: "The light's price", text: "He asks a ferryman's price for the second looking: work a crossing with the lantern aboard, at night, and ask the passenger nothing. 'The light wants to see how you carry,' he says. 'So do I, if I'm honest. The light and I have that in common. We drowned in the same winter.'", cost: 0, rewardText: "The crossing is worked, the passenger unasked, the light satisfied. Your Ferryman's ladder counts the crossing twice — some fares are paid in reputation with the river." },
      { title: "The shore he won't walk", text: "'One more looking is all I sell,' he says, 'and you've had two.' He lowers the lantern back into the harbor, where it sinks lit. 'What it shows at the bottom is not merchandise, Warden. It's a shore. People go there. Some come back changed enough to need a new word on their card. That's the whole of my stock on the subject — and friend, it is not for sale, because it was never mine.'", cost: 0, rewardText: "The chain ends where the Lantern ends: at the shore, in the light, with the questions intact. What lies past it is earned elsewhere, or not at all." },
    ],
  },
  pell: {
    name: "Master Pell's late book",
    beats: [
      { title: "An entry in a dead man's hand", text: "Pell, who is dead, keeps his stall hours anyway. He opens his book to a page with your name in it — entered, in his careful hand, three days from now. 'An appointment,' he says, 'that you may keep or break. Breaking costs more. Keeping costs differently. I am a bookkeeper, Warden. I merely note that both columns exist.'", cost: 10, rewardText: "You pay the appointment's price and read the entry: a framing, dated, with the framer's method named. The framing book gains a warning no living informant could sell." },
      { title: "The audit of the dead", text: "He asks to audit YOUR book — the deaths on your roll, priced in his columns: who profited, who paid, whose account is still open. 'The Ledger audits the living,' he says. 'Somebody should audit the rest. The rest is most of it.'", cost: 0, rewardText: "The audit is thorough and terrible and fair. One open account is named — a death whose price is still owed somewhere in the harbor — and the knowing of it is a weapon you did not have yesterday." },
      { title: "The last entry", text: "'My book closes when the harbor's does,' Pell says, 'and not a page before.' He turns to the final leaf. It is blank except for a column heading in his hand: RETURNS. 'When the dead begin filing back into the census, Warden — and they have begun — somebody must keep this column. I flatter myself it will be me. It usually is.'", cost: 0, rewardText: "Pell's book has a RETURNS column now, and the Registry — informed through channels neither keeper will name — will hear of ghost returns from two sources. The press prints them. The count keeps them." },
    ],
  },
  buttons: {
    name: "The Button Woman's mending",
    beats: [
      { title: "A button for the Warden's coat", text: "She sews a button onto your coat — plain, dark, unremarkable — while you are still wearing it, in the time it takes to refuse twice. 'There,' she says. 'Now you're mended. Everyone in this harbor is torn somewhere, Warden. Most pay me to pretend otherwise. You I'll mend honestly, once, for the advertisement.'", cost: 0, rewardText: "The button is nothing. The mending is real: the harbor's regard for a Warden the Button Woman has publicly repaired is a small, durable thing." },
      { title: "What the coat remembers", text: "She asks to see the coat's other tears — the ones that aren't cloth. She listens the way tailors and confessors listen, and sews while she does it, and at the end she tells you one thing your own record says about you that you had not noticed. It is uncomfortably accurate. Buttons are her trade; people are her material.", cost: 5, rewardText: "A truth about your own record, delivered with the stitching: a stance you had not seen, named. Knowledge of the harbor's feelings is the beginning of half the roads in it." },
      { title: "The coat she keeps", text: "'When a Warden falls,' she says, 'the coat comes to me. All of them have. I keep them mended, in a room the harbor doesn't visit.' She shows you the room — rows of coats, each with its buttons bright. 'Yours has a hook already. Don't take it personally. I prepare for everyone. It's the mending that matters: somebody, someday, may need to wear the harbor again.'", cost: 0, rewardText: "The chain ends in her quiet room: the harbor's fallen, kept ready. A Legacy Run's heirloom, if one is ever carried over, will pass through the Button Woman's hands — mended, of course." },
    ],
  },
  thankyou: {
    name: "Mr. Thank-You's courtesies",
    beats: [
      { title: "A courtesy, itemized", text: "Mr. Thank-You thanks you — for a deed you did, in words so precise they constitute a record. Then he shows you the other side of his courtesy book: the thanks owed TO you, by name and house, that he has been collecting on your behalf. 'Gratitude is a currency, Warden. You are richer than your purse suggests. I keep the exchange.'", cost: 0, rewardText: "The harbor's owed gratitude, itemized: two houses' worth of small doors will open easier now that the exchange has your name in credit." },
      { title: "The umbrella's second rain", text: "He lends you the umbrella — the famous one, under which roads behave — for a journey of your choosing, with one condition: you must thank, aloud and by name, one person the harbor has forgotten to thank. 'The umbrella works on gratitude,' he says, 'the way a mill works on water. Keep the current moving and it will carry you anywhere.'", cost: 0, rewardText: "A forgotten kindness, thanked aloud in the market, and the umbrella returned dry in a rainstorm. The rumor mill turns the story for a week, and your name comes out of it warmer." },
      { title: "The final courtesy", text: "'One day,' Mr. Thank-You says, 'someone will stand at a shore with your name and no coin for the crossing, and the courtesy will be mine to arrange.' He says it the way other men discuss the weather. 'You needn't understand it now. Gratitude compounds. So does its opposite. Spend accordingly, Warden — and thank you.'", cost: 0, rewardText: "The chain closes on a courtesy owed forward, at a shore, in a coin you do not carry. Some bargains are simply weather, arriving later. The harbor will remember that you were thanked — and by whom." },
    ],
  },
};

/** Take the next beat of a merchant's chain, when the merchant is
 *  present. Each beat is a visit; the bargain deepens by design. */
export function advanceMerchantChain(s: GameState, merchantId: string): R33Result {
  const chain = MERCHANT_CHAINS[merchantId];
  const merchant = merchantById(merchantId);
  if (!chain || !merchant) return done(s, "That bargain isn't on any book.");
  if (!merchantPresent(merchant, s))
    return done(s, `${merchant.name} is not here now — the five strangers keep their own hours, districts, and weather. The chain waits; their bargains are patient.`);
  const stage = s.r33.merchantChains[merchantId] ?? 0;
  if (stage >= chain.beats.length) return done(s, `The bargain with ${merchant.name} is complete — all ${chain.beats.length} beats of it. What it built stands: in the book, in the harbor, and in you.`);
  const beat = chain.beats[stage]!;
  if (s.gold < beat.cost) return done(s, `This beat of the bargain costs ${beat.cost} gold, and the purse cannot carry it. The chain waits.`);
  let cur = beat.cost > 0 ? applyEffects(s, { gold: -beat.cost }).state : s;
  cur = withR33(cur, { merchantChains: { ...cur.r33.merchantChains, [merchantId]: stage + 1 } });
  // Each chain pays its braid out in real coin of two systems.
  if (merchantId === "sorrow") {
    cur = applyEffects(cur, { npcs: { mirela: 3 } as Partial<Record<NpcId, number>>, karma: 2 }).state;
    if (stage === 2) cur = { ...cur, flags: cur.flags.includes("sorrow_candle_returned") ? cur.flags : [...cur.flags, "sorrow_candle_returned"] };
  } else if (merchantId === "lantern") {
    if (stage === 1) cur = withR33(cur, { ferry: { ...cur.r33.ferry, crossings: cur.r33.ferry.crossings + 1 } });
    if (stage === 0) cur = { ...cur, flags: cur.flags.includes("saw_the_mirror") ? cur.flags : [...cur.flags, "saw_the_mirror"] };
  } else if (merchantId === "pell") {
    if (stage === 0) cur = { ...cur, flags: cur.flags.includes("pell_warning") ? cur.flags : [...cur.flags, "pell_warning"] };
    if (stage === 2) cur = { ...cur, flags: cur.flags.includes("returns_column") ? cur.flags : [...cur.flags, "returns_column"] };
  } else if (merchantId === "buttons") {
    cur = applyEffects(cur, { reputation: 2 }).state;
  } else if (merchantId === "thankyou") {
    cur = applyEffects(cur, { reputation: 2, karma: 1 }).state;
  }
  cur = addJournal(cur, `${merchant.name}: ${beat.title}`, beat.rewardText);
  return done(cur, `${beat.title}. ${beat.text}\n\n${beat.rewardText}`);
}

// ============================================================
// 16. THE FIVE NEW FACES — their own small arcs (A6)
// ============================================================

export interface ArcBeat {
  npcId: string;
  beat: number;
  title: string;
  text: string;
  /** Available when this returns true. */
  ready: (s: GameState) => boolean;
  why: string;
  act: (s: GameState) => R33Result;
}

const arcFlag = (npcId: string, beat: number) => `arc_${npcId}_${beat}`;

export const NEW_ARCS: ArcBeat[] = [
  // Mirela Quist — the count, the door, and the bell.
  {
    npcId: "mirela", beat: 1, title: "The uncounted forty",
    text: "Mirela asks the Warden to walk the Quarter's census with her — not the Registry's, hers: the oilskin book, house by house, so the post's record and the Quarter's memory match.",
    ready: (s) => (s.relationships.mirela ?? 0) >= 5,
    why: "Mirela's regard at 5 opens it.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { mirela: 6 }, karma: 3 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("mirela", 1)] };
      return done(cur, "Walked, house by house, boat by boat. Forty-one families, two books, one count. 'Now the paper and the people agree,' Mirela says. 'That's rarer than dry streets.'");
    },
  },
  {
    npcId: "mirela", beat: 2, title: "The door in the mud",
    text: "At the lowest water of the month, the door the rumor mill mentioned stands in the sunken market's mud — shut, dry inside its frame, and forbidden by Mirela until now. She is asking the Warden to be present when it opens. Not to open it. To witness.",
    ready: (s) => s.flags.includes(arcFlag("mirela", 1)),
    why: "Walk the count with her first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { mirela: 7 }, gold: 20 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("mirela", 2)] };
      return done(cur, "Behind the door: a smugglers' cache from the Fever Winter — medicine, sealed and labeled, and a strongbox of Guild coin that went down with a ship the Guild swore was empty. Mirela takes the medicine for the Quarter and hands you the strongbox. 'The tide lends,' she says. 'Today it lent to you. Witnessed, sealed, and counted — that's the whole difference between salvage and theft.'");
    },
  },
  {
    npcId: "mirela", beat: 3, title: "The bell's second rope",
    text: "Mirela is having a second rope fitted to the tide bell — 'for the Warden's hand,' she says, 'so the Quarter's hours and the post's hours are rung by both cities at once.' She asks you to ring the first double stroke at a spring tide, in front of both harbors.",
    ready: (s) => s.flags.includes(arcFlag("mirela", 2)),
    why: "Witness the door first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { mirela: 8, bram: 4 }, reputation: 4 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("mirela", 3), "tide_bell_second_rope"] };
      cur = news33(cur, {
        headline: "Two ropes on the tide bell",
        body: "The tide bell in the Drowned Quarter rings with two ropes now — the Quarter's keeper and the Warden's post, striking the hours together. Dry-land Vesskar came down to watch, and stayed for the Fair's rehearsal. The drowned city, the Crier notes, is becoming harder to leave out of the harbor's sentences.",
        slant: "plain",
        subject: "mirela",
      });
      return done(cur, "Two ropes, one bell, both cities striking the hour together — and the sound carries across the whole harbor, dry and drowned alike. Mirela's arc closes where it began: with the Quarter counted, witnessed, and rung into the harbor's day. The tide tables will read kinder for you here ever after: the Quarter works its salvage with the Warden now.");
    },
  },
  // Cato Brand — the board's honor.
  {
    npcId: "cato", beat: 1, title: "The poster's complaint",
    text: "A poster has complained to Cato that the board's memory is unfair — their contract failed, they say, through no fault of the taker. Cato asks the Warden, as the board's most-watched contractor, to hear the complaint with him and judge it.",
    ready: (s) => s.r33.stats.gigsDone >= 1,
    why: "Keep one contract first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { cato: 6 }, reputation: 2 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("cato", 1)] };
      return done(cur, "You hear it out — poster, taker, and the board's own nails as witnesses — and judge it split: the deadline was honest, the taker's excuse was not. Cato chalks the verdict under the contract itself. 'The board judges in the open,' he says, 'or it isn't the board.' Your name goes in the margin as the judge. Posters will price that.");
    },
  },
  {
    npcId: "cato", beat: 2, title: "The two-percent war",
    text: "A Guild factor is offering posters a private board at one percent — half Cato's rate — to break the Harbor Board's monopoly on trust. Cato asks the Warden to post the post's own work on the public board, in the open, as a statement.",
    ready: (s) => s.flags.includes(arcFlag("cato", 1)),
    why: "Judge the complaint first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { cato: 7, sella: -2 }, gold: 10 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("cato", 2)] };
      return done(cur, "The post's contract goes up on the public board, and three other posters move their paper back from the factor's private wall by dusk. 'Trust compounds slower than money,' Cato says, 'and outlasts it longer. The Guild knows. That's why they tried to buy the wall instead of beating it.'");
    },
  },
  {
    npcId: "cato", beat: 3, title: "The keeper's percentage",
    text: "Cato offers the Warden a standing arrangement: the board's best contracts, held one hour before the public nailing, in exchange for the post's seal on the board's book each season. 'Not a bribe,' he says. 'A partnership. Two percent of everything, and worth every fraction — I believe I mentioned.'",
    ready: (s) => s.flags.includes(arcFlag("cato", 2)),
    why: "Stand with the board first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { cato: 8 }, wealth: 4 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("cato", 3), "board_partner"] };
      return done(cur, "Sealed, witnessed, and nailed to the board itself for anyone to read — which is rather the point. From now on the board's work pays the Warden a partner's courtesy: posters compete for your hammer, and Cato's two percent buys the harbor's trust a Warden-shaped anchor. The gig economy has a new center of gravity, and it is you.");
    },
  },
  // Nadia Ferro — the ashes over the gate.
  {
    npcId: "nadia", beat: 1, title: "The jar over the gate",
    text: "Nadia tells you the whole story of the burned book and the jar of ashes over the Pits' gate — and asks whether the Warden would hang a second jar beside it: the false ladder a Guild fixer tried to sell her this season, which she bought, at her own price, for exactly this purpose.",
    ready: (s) => s.r33.pit.wins + s.r33.pit.losses >= 1,
    why: "Fight one bout first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { nadia: 6 }, reputation: 2 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("nadia", 1)] };
      return done(cur, "Two jars over the gate now: the old lie and the new one, ashes both. 'Every season somebody tries to buy my ladder,' Nadia says. 'Every season the ladder gets a decoration instead.' The fighters touch both jars on their way in. The book stays clean.");
    },
  },
  {
    npcId: "nadia", beat: 2, title: "The bout she cannot call",
    text: "A bout is coming that Nadia cannot referee: her own nephew, up from the docks, against a Ledger-sponsored fighter whose purse has questions attached. She asks the Warden to call it — the Pits' honor, in the Warden's hands, for one night.",
    ready: (s) => s.flags.includes(arcFlag("nadia", 1)),
    why: "Hang the second jar first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { nadia: 8 }, power: 2, reputation: 3 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("nadia", 2)] };
      return done(cur, "You call it clean — and it needed calling: the Ledger fighter's wraps were weighted, and the whole circle saw you find it. The nephew wins honest, the purse is forfeit, and Nadia's voice, announcing the verdict, shakes exactly once. 'The ladder is the ladder,' she says, 'whoever's holding the chalk.' Your chalk, that night. The Pits remember whose hand it was.");
    },
  },
  {
    npcId: "nadia", beat: 3, title: "The master's knee",
    text: "Nadia's knee — the one Tomas Reyes carried her out of the circle for, forty-one bouts in — has finally taken her off her feet. She asks the Warden to open the Pits each dawn for a week of her recovery: the ladder, the book, and the gate, kept by your hand until hers is back on it.",
    ready: (s) => s.flags.includes(arcFlag("nadia", 2)),
    why: "Call her bout first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { nadia: 9, tomas: 3 }, reputation: 4 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("nadia", 3), "pits_keeper_friend"] };
      cur = news33(cur, {
        headline: "The Warden keeps the Pits",
        body: "With Nadia Ferro laid up by the old knee, the Pits opened each dawn this week under the Warden's hand — the ladder kept, the book clean, the jars untouched over the gate. The pit-master's verdict, delivered from her chair by the circle: 'The ladder is the ladder. Even in another's hand. Especially then.'",
        slant: "plain",
        subject: "nadia",
      });
      return done(cur, "A week of dawns, the ladder kept clean by your hand, and Nadia back on her feet at the end of it with a cane she pretends is a scepter. 'You kept my house honest while I couldn't,' she says. 'The Pits owe the Warden a debt the book doesn't have a column for. We'll invent one.' Pit purses run richer for you from now on — the house remembers its keeper.");
    },
  },
  // Sef Auric — the lot he wouldn't sell.
  {
    npcId: "sef", beat: 1, title: "The refused lot",
    text: "Sef asks the Warden to witness a refusal: a lot he will not sell — a thing off the Undertide's shore, brought to him by a seller who would not give a name. 'I want a witness with a seal,' he says, 'when I send it back to the water. Some refusals should be a matter of record.'",
    ready: (s) => s.r33.stats.auctionsWon >= 1 || s.r33.stats.tipsBought >= 1,
    why: "Bid at a night sale, or buy an informant's word, first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { sef: 6 }, karma: 2 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("sef", 1)] };
      return done(cur, "At the low water, with the seal witnessing, Sef puts the thing back into the harbor from Mirela's own steps — no sale, no price, no record but yours and his. 'The tide lends,' he says. 'It does not give. And I am not the man who confuses the two in public.' The water takes it without a ripple, which nobody present enjoys.");
    },
  },
  {
    npcId: "sef", beat: 2, title: "The widow's letter of introduction",
    text: "Sef shows you his letter of introduction — the one addressed to a man six years dead, which the dead man's widow honored. 'You have wondered,' he says. 'Everyone wonders. The truth is smaller than the story and better: the dead man owed my mother a debt she never collected. The widow paid it in the only coin she had: a door. I have been walking through it, politely, ever since.'",
    ready: (s) => s.flags.includes(arcFlag("sef", 1)),
    why: "Witness the refusal first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { sef: 7 }, reputation: 2 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("sef", 2)] };
      return done(cur, "'Debts outlive debtors, Warden. That is the whole of my profession and most of yours.' He folds the letter away. 'You are one of three living souls who know it. The hammer is sacred, provenance is sacred, and so — I find, in my old age — is being known accurately by a few.'");
    },
  },
  {
    npcId: "sef", beat: 3, title: "The hammer's heir",
    text: "Sef is choosing who inherits the gavel when the night sales end — and he has put the Warden's name on the list of witnesses to the choosing, which in his world is the greater honor. 'The block must outlive the auctioneer,' he says. 'Witness that I choose clean, and the room will trust the choice.'",
    ready: (s) => s.flags.includes(arcFlag("sef", 2)),
    why: "Hear the letter's story first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { sef: 8 }, wealth: 3 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("sef", 3), "sef_witness"] };
      return done(cur, "The choosing is done in the open, by his rules: three candidates, three lots, and the one who described a cursed curio most honestly takes the gavel's promise. You witness, you sign, and the room accepts it because your seal is on the record. From now on, at Sef's block, the room's deepest purse is read to you exactly — a witness's privilege, worth more than most lots.");
    },
  },
  // Runa Halloway — the count and the names.
  {
    npcId: "runa", beat: 1, title: "The three living dead",
    text: "Runa has found them again — the error from her childhood, grown: three living souls the Registry has buried on paper, in three different districts, each un-personed by a clerk's mistake. She asks the Warden to walk the corrections with her, seal in hand, and unbury them in person.",
    ready: (s) => (s.relationships.runa ?? 0) >= 5,
    why: "Runa's regard at 5 opens it.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { runa: 7 }, karma: 4, reputation: 2 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("runa", 1)] };
      return done(cur, "Three doors, three faces, three lives handed back with the seal watching: a ferryman's widow in the Quarter, a stevedore on the rows, a child in the Veil whose whole existence was a spelling error. 'Paper buried them,' Runa says, closing the book. 'Paper, properly witnessed, digs faster than grief. Remember that, Warden. You'll need the trick.'");
    },
  },
  {
    npcId: "runa", beat: 2, title: "The Ledger's number",
    text: "The Pale Ledger has asked the Registry — again — for a copy of the count, and this time the request came with a judge's curiosity attached: her own sister's. Runa asks the Warden to be present when she answers both, so the answer is a matter of record.",
    ready: (s) => s.flags.includes(arcFlag("runa", 1)),
    why: "Unbury the three first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { runa: 7 }, reputation: 3 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("runa", 2)] };
      return done(cur, "The answer, delivered in the Registry's hearing room with the Warden witnessing: the count is not merchandise, not evidence, and not a weapon; it is the city's memory of itself, and it is not for sale at any price the Ledger can print. Judge Halloway, from the bench's side of the room, is seen to smile at her sister exactly once. The office speaks of it for months.");
    },
  },
  {
    npcId: "runa", beat: 3, title: "The RETURNS column",
    text: "Runa is adding a column to the great book — she shows you the ruled page, the heading in her exact hand: RETURNS. 'For the dead who come back,' she says, 'as ghosts, as heirs, as names that will not stay buried. The count must have somewhere honest to put them. I want the Warden's seal on the first page, so no clerk after me can quietly rule it out again.'",
    ready: (s) => s.flags.includes(arcFlag("runa", 2)),
    why: "Stand for the count first.",
    act: (s) => {
      let cur = applyEffects(s, { npcs: { runa: 8 }, reputation: 3 }).state;
      cur = { ...cur, flags: [...cur.flags, arcFlag("runa", 3), "returns_column_sealed"] };
      cur = news33(cur, {
        headline: "The Registry opens a RETURNS column",
        body: "The great book of the count has a new column, ruled in Runa Halloway's hand and sealed by the Warden: RETURNS — for the harbor's dead who come back, by whatever road, and are counted again among the living. The Registry declines to explain. The Registry, witnesses note, rarely declines anything so carefully.",
        slant: "plain",
        subject: "runa",
      });
      return done(cur, "Sealed. The harbor's book now has an honest place for its returning dead — ghosts, heirs, and the twice-counted alike — and your seal is on the first page. Whatever walks back into Vesskar from now on, the count is ready for it. So, in a way the Registry would never say aloud, are you.");
    },
  },
];

export function arcBeatDone(s: GameState, npcId: string, beat: number): boolean {
  return s.flags.includes(arcFlag(npcId, beat));
}

// ============================================================
// 17. THE UNDERTIDE — the drowned mirror (A2)
// ============================================================
//
// The dead arrive here automatically through the death flow; the
// living reach it only by the tide ritual or by the permanent
// sacrifice of a member. A dead soul returns to true life ONLY by
// passing all seven stages — and one who passes with revenge in
// their heart returns as a Ghost, titled everywhere. Iron oaths
// seal the road back. Nothing here names, exposes, or shortens
// any other secret the harbor keeps.

export interface HellStage {
  n: number;
  name: string;
  text: string;
  /** The torment-tone description of what the stage does. */
  dread: string;
  base: number;
  /** Whether the stage's road hardens for the wicked (karma < 0). */
  wickedHarder: boolean;
}

export const HELL_STAGES: HellStage[] = [
  {
    n: 1, name: "The Drowning Stair",
    text: "The stair descends through black water that breathes. Each step down is a year of the drowned city, and the water asks the dead to keep walking while it fills their mouths with the names of everyone they failed to save.",
    dread: "The drowning here is not a metaphor and it does not end. The dead climb by drowning, one memory at a time.",
    base: 78, wickedHarder: false,
  },
  {
    n: 2, name: "The Ledger of Teeth",
    text: "A counting-house under the water where the dead's debts are read aloud by clerks with too many joints. Every debt unpaid in life is set in the teeth, and the dead must carry the reading without flinching — flinching starts the reading over.",
    dread: "The reading takes as long as it takes. For the generous it is an hour. For the grasping it is a winter, and the clerks are patient, and the teeth are real.",
    base: 72, wickedHarder: true,
  },
  {
    n: 3, name: "The Court of Wet Paper",
    text: "Every word the dead ever swore is produced in court, sodden and legible, and judged by the people they swore it to. The court's benches are full. The dead argue their own case. The paper does not argue back; it simply is what they said.",
    dread: "Perjurers are re-sworn on every oath they broke, one at a time, until the swearing holds or the soul wears through. The court has never once adjourned early.",
    base: 68, wickedHarder: true,
  },
  {
    n: 4, name: "The Feast of the Unfed",
    text: "A table set for everyone the dead ever turned away hungry, empty plate by empty plate, down a hall that lengthens as the dead walk it. The dead serve the feast they did not give, course by course, to guests who eat nothing and forgive less.",
    dread: "The guests never eat and never leave. The serving is the sentence, and it is measured in the exact meals withheld, with interest, forever, until the hall is walked to its end.",
    base: 64, wickedHarder: true,
  },
  {
    n: 5, name: "The Bell That Tolls Backward",
    text: "The drowned bell tolls the dead's life in reverse — every hour they took from others rings first, and the dead must stand in the sound and give the hours back, naming each one, until the tolling reaches their first breath.",
    dread: "Time-thieves hang in the bell's mouth for the full count of what they stole, and the bell is in no hurry, and the sound goes through the soul the way weather goes through a ruin.",
    base: 60, wickedHarder: false,
  },
  {
    n: 6, name: "The Shore of the Unburied",
    text: "A shore of black mud where the unburied dead of both cities wait without names, and the climbing soul must give one of them their own name to carry — speak it, whole, and mean it — before the shore lets anyone pass. The unnamed cannot be lied to. They can smell a borrowed name.",
    dread: "The unnamed pull at the climbers with hands like drowning. A soul that reaches this shore carrying cruelty instead of a name is pulled under and begins the shore again, and again, until the name or the cruelty gives out.",
    base: 56, wickedHarder: true,
  },
  {
    n: 7, name: "The Ferryman's Question",
    text: "At the top of the drowned country, where the water runs uphill toward a gray light, a figure poles a boat across a river that flows both ways, and asks the climbing soul the only question the Undertide has: what will you do with the life you are asking for? The answer is not spoken. It is weighed.",
    dread: "The question has no wrong answers that can be hidden. Souls that answer falsely are poled back down the river to the Stair, and the river remembers the weight of every lie it has ever carried, and adds it to the next crossing.",
    base: 52, wickedHarder: false,
  },
];

/** The printed, honest chance for a dead soul's next stage — braided
 *  with their own record: karma's sign, the deeds that built them,
 *  the whispers bought in life, the kindness done in the dark. */
export function stageChance(fallen: GameState): { pct: number; parts: string[] } {
  const hell = fallen.r33.hell;
  const stage = HELL_STAGES[clamp(hell.stage, 0, 6)]!;
  const parts: string[] = [`${stage.name}: base ${stage.base}%`];
  let pct = stage.base;
  const karma = fallen.karma;
  if (stage.wickedHarder) {
    if (karma < 0) { pct -= 14; parts.push("a wicked life's road, harder here (−14%)"); }
    else if (karma > 0) { pct += 8; parts.push("a kind life's road, eased here (+8%)"); }
  } else {
    if (karma >= 40) { pct += 6; parts.push("a life the drowned country respects (+6%)"); }
    if (karma <= -40) { pct -= 8; parts.push("a life the drowned country remembers (−8%)"); }
  }
  if (fallen.flags.includes("sorrow_candle_returned")) { pct += 5; parts.push("Mother Sorrow's returned candle (+5%)"); }
  if (fallen.flags.includes("hell_whisper")) { pct += 8; parts.push("an informant's hell-whisper, bought in life (+8%)"); }
  if (hell.attempts > 0) { pct += Math.min(6, hell.attempts * 2); parts.push(`the stair remembers its climbers (+${Math.min(6, hell.attempts * 2)}%)`); }
  return { pct: clamp(pct, 15, 92), parts };
}

/** Attempt the next stage of the Undertide for a FALLEN run (the
 *  death screen drives this; the run's own record is the braid).
 *  Passing all seven returns the soul to life as a Ghost when
 *  revenge is in their heart. Iron runs never reach this function —
 *  the death screen seals their road before it. */
export function attemptStage(fallen: GameState, rng: () => number): R33Result {
  const hell = fallen.r33.hell;
  if (hell.stage >= 7)
    return done(fallen, "All seven stages stand passed. The road up is open — the return itself is the death screen's door.");
  const stage = HELL_STAGES[hell.stage]!;
  const { pct, parts } = stageChance(fallen);
  const roll = Math.floor(rng() * 100) + 1;
  const whisperUsed = fallen.flags.includes("hell_whisper");
  let cur: GameState = whisperUsed
    ? { ...fallen, flags: fallen.flags.filter((f) => f !== "hell_whisper") }
    : fallen;
  if (roll <= pct) {
    const stageNow = hell.stage + 1;
    cur = withR33(cur, {
      hell: { ...cur.r33.hell, stage: stageNow, attempts: cur.r33.hell.attempts + 1 },
    });
    cur = addJournal(cur, `The Undertide, stage ${stage.n}: ${stage.name} — passed`, `${stage.text} Passed at ${roll} against ${pct}% (${parts.join("; ")}).`);
    return done(
      cur,
      stageNow >= 7
        ? `${stage.name} — PASSED (rolled ${roll} against ${pct}%). That is the seventh. The drowned country lets go of what has climbed all seven, and the gray light at the top of the water is suddenly just — morning. The return is yours to take at the death screen: back to true life, as a Ghost if revenge is what carried you, titled for all to see.`
        : `${stage.name} — PASSED (rolled ${roll} against ${pct}%; ${parts.join("; ")}). ${stage.text} Stage ${stageNow} of seven stands behind you. The drowned country keeps what fails. It also, grudgingly, keeps its bargains.`,
    );
  }
  cur = withR33(cur, {
    hell: { ...cur.r33.hell, attempts: cur.r33.hell.attempts + 1 },
  });
  cur = addJournal(cur, `The Undertide, stage ${stage.n}: ${stage.name} — failed`, `${stage.dread} The attempt failed at ${roll} against ${pct}%. The stage can be attempted again; the Undertide is patient.`);
  return done(
    cur,
    `${stage.name} — FAILED (rolled ${roll} against ${pct}%; ${parts.join("; ")}). ${stage.dread} The stage stands open for another attempt. The dead have nothing but time — which is, the drowned country notes, exactly the punishment and exactly the mercy.`,
  );
}

/** The living way down, first road: the tide ritual, worked at the
 *  Drowned Quarter at low water. It costs — printed before, charged
 *  on commit — and what it buys is a look, a shore, and the
 *  knowledge. It does not bring anyone back. Only the stages do
 *  that, and only for the dead. */
export function tideRitual(s: GameState): R33Result {
  if (s.r33.hell.visited) return done(s, "You have already stood on the Undertide's shore by the ritual. Once is the ration the rite allows the living; the shore keeps the second visit for the dead.");
  if (s.district !== "drowned") return done(s, "The ritual is worked in the Drowned Quarter, at its chapel, at low water. Travel there first.");
  const tide = tideNow(s);
  if (tide.id !== "low") return done(s, `The rite needs LOW water, and the harbor stands at ${tide.name.toLowerCase()} now. The tide table in the Harbor panel prints the day's water. The dead are patient. So is the rite.`);
  if (s.gold < 30) return done(s, "The rite's honest price is 30 gold of candles, salt, and the chapel's keeping — and the purse cannot carry it. Nothing about the drowned country is free, least of all the looking.");
  if (s.health <= 20) return done(s, "The rite takes 20 health from the living who work it, and you do not have 20 to give. Heal first. The shore will keep.");
  let cur = applyEffects(s, { gold: -30, health: -20 }).state;
  cur = { ...cur, flags: [...cur.flags, "undertide_shore"] };
  cur = withR33(cur, { hell: { ...cur.r33.hell, visited: true } });
  cur = addJournal(cur, "The tide ritual, worked", "Stood on the Undertide's shore among the living, by rite, at the printed price.");
  cur = news33(cur, {
    headline: "The Warden works the tide ritual",
    body: "At low water in the drowned chapel, the Warden worked the old rite — candles, salt, and the names read in the correct order — and stood, living, on the shore of the country under the water. The Quarter watched from the mud and said nothing at all, which the Quarter does only for sacraments and warnings.",
    slant: "plain",
    subject: "warden",
  });
  return done(
    cur,
    "The rite is worked — 30 gold, 20 health, at low water, exactly as printed. The chapel's floor goes down like a stair into water that breathes, and you stand on the black shore of the drowned country with your heart still beating, which every soul on that shore can hear, and envies, and hates a little. You bring back no one. The living never do. You bring back the knowledge — and the shore keeps your name, spelled right, against the day it is owed.",
  );
}

/** The living way down, second road: the sacrifice of a member.
 *  Family, friend, clan, or faction — the cost is a soul, and it is
 *  permanent, and it is printed here before the knife: the
 *  sacrificed dies by the existing death law, arrives in the
 *  Undertide by the existing road, and may themselves return as a
 *  Ghost with a grudge the size of the betrayal. */
export function sacrificeForPassage(s: GameState, npcId: string): R33Result {
  const target = CAST.find((c) => c.id === npcId);
  if (!target) return done(s, "No such soul stands in the harbor's book.");
  if (s.dead.includes(target.id)) return done(s, `${target.name} is already on the memorial roll. The dead cannot be spent twice.`);
  if (s.partnerId === target.id) return done(s, "The rite will not take a spouse. Even the drowned country has the one rule, and it is that one.");
  const regard = s.relationships[target.id] ?? 0;
  if (regard < 30)
    return done(s, `The rite takes only a MEMBER — family, friend, clan, or faction — someone the bond is real for. ${target.name}'s regard stands at ${regard}; the rite needs 30 before it will even name the price. Strangers cannot be spent. That, too, is a rule of the shore.`);
  let cur = applyEffects(s, {
    karma: -20,
    heat: 6,
    kill: target.id,
    killBy: "warden",
    killCause: "given to the tide in the rite of passage — sacrificed by the Warden's own hand and word",
  } as Effects).state;
  cur = { ...cur, flags: [...cur.flags, "undertide_shore"] };
  cur = withR33(cur, { hell: { ...cur.r33.hell, visited: true } });
  cur = addJournal(cur, `The sacrifice of ${target.name}`, "A member, given to the tide for passage to the Undertide's shore. Permanent. The harbor will do its own arithmetic.");
  return done(
    cur,
    `It is done, and it cannot be undone. ${target.name} — who trusted the bond enough for the rite to accept it — is dead by your hand and word, arrived now in the Undertide by the road all the dead travel. You stand on the shore the passage bought. And know this, because the shore wants it known: the sacrificed climb too, and if ${firstName(target.name)} passes the seven with your face in their heart, what returns will be a Ghost with a grudge, and the title will be the least of it.`,
  );
}

/** A ghost's haunting: dread laid on a living soul, day by day —
 *  felt, reported, and answerable. A threat with a build-up, not
 *  an execution. */
export function ghostHaunt(s: GameState, targetId: string): R33Result {
  if (!s.r33.hell.ghost) return done(s, "Only the returned dead haunt. The living have other tools.");
  if (s.r33.hell.lastHauntDay === s.day) return done(s, "One haunting a night. Even ghosts keep the harbor's hours.");
  const target = CAST.find((c) => c.id === targetId);
  if (!target || s.dead.includes(target.id)) return done(s, "The dead do not haunt the dead. Choose among the living.");
  let cur: GameState = {
    ...s,
    dread: { ...s.dread, [target.id]: clamp((s.dread[target.id] ?? 0) + 14, 0, 100) },
  };
  cur = applyEffects(cur, {
    power: 2,
    npcs: { [targetId]: -6 } as Partial<Record<NpcId, number>>,
  }).state;
  cur = withR33(cur, { hell: { ...cur.r33.hell, haunts: cur.r33.hell.haunts + 1, lastHauntDay: s.day } });
  cur = addRumor(cur, {
    id: `rumor_${cur.r33.rumorSeq + 1}`,
    day: cur.day,
    district: cur.district,
    text: `${target.name} has not slept. Something stands in their house at night that the lamps will not hold a shape for, and the whole street has started leaving the shutters open — to let it be somebody else's window.`,
    truth: true,
    subject: targetId,
  });
  return done(
    cur,
    `You stand in ${target.name}'s house in the deep of the night, where the lamp won't hold your shape, and you let them almost see you. Their dread of you deepens (+14) — and dread, in the one who owes you a death or a debt, is the siege-works the hunt below is built from. Haunting is a siege, not a sword: dread built night by night is what makes the hunt a real road instead of a fantasy.`,
  );
}

/** A ghost's hunt: the confrontation with the one who killed them.
 *  The chance is printed, dread-built, and capped — a ghost is a
 *  threat, never an executioner by default. */
export function ghostHuntKiller(s: GameState, rng: () => number): R33Result {
  const hell = s.r33.hell;
  if (!hell.ghost) return done(s, "Only the returned dead hunt their killers.");
  const targetId = hell.revengeTarget;
  if (!targetId) return done(s, "No killer stands named in your return — you came back for the life, not the debt. Haunting the harbor at large remains open to you.");
  const target = CAST.find((c) => c.id === targetId);
  if (!target || s.dead.includes(target.id)) return done(s, `${target?.name ?? "Your killer"} is beyond your road now — dead by another hand or the years. The grudge has nowhere left to live. Ghosts, the harbor learns, can outlive their revenge, and must then decide what else they are.`);
  if (hell.lastHuntDay === s.day) return done(s, "One hunt a day. The road to a killer is walked at the pace dread allows.");
  const killerDread = s.dread[target.id] ?? 0;
  const pct = clamp(30 + Math.floor(killerDread / 2) + hell.haunts, 20, 75);
  const roll = Math.floor(rng() * 100) + 1;
  let cur = withR33(s, { hell: { ...hell, lastHuntDay: s.day } });
  if (roll <= pct) {
    cur = applyEffects(cur, {
      kill: target.id,
      killBy: "ghost",
      killCause: `taken by the Ghost ${s.wardenName || "the Warden"} — the debt of their own murder, collected in the dark`,
      power: 5,
    } as Effects).state;
    cur = news33(cur, {
      headline: `A killer is taken by the Ghost`,
      body: `${target.name} was found at dawn, dead without a wound the surgeons can name, in a room locked from the inside. The harbor knows whose work it was. The harbor, notably, is not sorry. The Ghost's debt is collected, and the Undertide's RETURNS column gains its most famous entry.`,
      slant: "plain",
      subject: targetId,
    });
    return done(cur, `The hunt ends it (rolled ${roll} against ${pct}% — their dread of you at ${killerDread}, ${hell.haunts} hauntings laid like siege-works). ${target.name} is dead, killed by the soul they killed, and every door in Vesskar will be barred a little differently from tonight onward. The debt is collected. What a Ghost does after the debt — that, the drowned country says, is the eighth stage, and nobody passes it for you.`);
  }
  cur = applyEffects(cur, { health: -8, power: 2 }).state;
  cur = { ...cur, dread: { ...cur.dread, [target.id]: clamp((cur.dread[target.id] ?? 0) + 8, 0, 100) } };
  return done(
    cur,
    `The hunt fails (rolled ${roll} against ${pct}%). ${target.name} was ready — salt on the thresholds, the bell-metal on the door, a priest's price paid in advance. You reach the bedside and no farther, and the repulse tears something in the returned soul (−8 health). But dread deepens (+8): they know now that you will keep coming, and knowing is its own haunting. Build the dread. Walk the road again tomorrow.`,
  );
}

// ============================================================
// 18. RECAP & STORYBOOK (C13, C14)
// ============================================================

/** "Previously, in Vesskar…" — built from the run's own journal
 *  and books: last deeds, open threads, unread mail. Dismissible
 *  by design; the load doors that call it change nothing else. */
export function buildRecap(s: GameState): string[] {
  const lines: string[] = [];
  const recent = s.journal.slice(-4).reverse();
  for (const j of recent) lines.push(`Day ${j.day}: ${j.title}.`);
  const r = s.r33;
  const threads: string[] = [];
  const taken = r.gigs.find((g) => g.status === "taken");
  if (taken) threads.push(`a contract in hand (${taken.title}, due day ${taken.deadlineDay})`);
  const openBounties = r.bounties.filter((b) => b.status === "open").length;
  if (openBounties > 0) threads.push(`${openBounties} ${openBounties === 1 ? "bounty" : "bounties"} standing open on the board`);
  const unread = unreadInbox(s);
  if (unread > 0) threads.push(`${unread} unread in the inbox`);
  if (r.hell.stage > 0 && r.hell.stage < 7) threads.push(`the Undertide's stages, ${r.hell.stage} of seven passed`);
  if (r.hell.ghost) threads.push("a Ghost's unfinished business in the harbor");
  if (r.pendingEvent) threads.push(`an event awaiting your answer: ${r.pendingEvent.title}`);
  if (r.will?.contested) threads.push("a contested will, awaiting its hearing");
  if (r.mentor.npcId) threads.push(`the mentorship with ${npcName(r.mentor.npcId)}, ${r.mentor.neglect > 0 ? `${r.mentor.neglect} days untended` : "tended"}`);
  if (threads.length > 0) lines.push(`Open threads: ${threads.join("; ")}.`);
  if (r.epithet) lines.push(`The harbor currently calls you ${s.wardenName || "Warden"} ${r.epithet}.`);
  if (lines.length === 0) lines.push("A quiet harbor, so far. The tide is coming in anyway.");
  return lines;
}

/** The Storybook: the run rendered as a Gazette chronicle —
 *  chapters by era, deeds, headlines, the dead, the returns,
 *  the titles earned. Readable in-panel and downloadable. */
export function buildStorybook(s: GameState): string {
  const out: string[] = [];
  const name = displayName(s);
  out.push(`THE HARBOR GAZETTE — SPECIAL CHRONICLE EDITION`);
  out.push(`The Story of ${name}, Warden of Vesskar`);
  out.push(`Days 1–${s.day} · Kept by the post, printed for the harbor`);
  out.push("");
  if (s.r33.epithetsEarned.length > 0) {
    out.push("TITLES EARNED");
    for (const id of s.r33.epithetsEarned) {
      const def = epithetById(id);
      if (!def) continue;
      const deed = id === s.r33.epithet ? s.r33.epithetDeed : def.deed(s);
      out.push(`· ${def.name}${deed ? ` — ${deed}` : ""}`);
    }
    out.push("");
  }
  const eras: [string, (day: number) => boolean][] = [
    ["CHAPTER I — THE ARRIVAL (Days 1–7)", (d) => d <= 7],
    ["CHAPTER II — THE MAKING (Days 8–21)", (d) => d > 7 && d <= 21],
    ["CHAPTER III — THE WIDE HARBOR (Day 22 onward)", (d) => d > 21],
  ];
  for (const [title, inEra] of eras) {
    const entries = s.journal.filter((j) => inEra(j.day));
    if (entries.length === 0) continue;
    out.push(title);
    for (const j of entries) out.push(`Day ${j.day} — ${j.title}. ${j.text}`);
    out.push("");
  }
  const headlines = s.news.slice(-8);
  if (headlines.length > 0) {
    out.push("FROM THE GAZETTE'S OWN COLUMNS");
    for (const n of headlines) out.push(`“${n.headline}”`);
    out.push("");
  }
  if (s.deaths.length > 0) {
    out.push("THE DEAD, REMEMBERED");
    for (const m of s.deaths) out.push(`· ${npcName(m.npcId)} — died day ${m.day}, ${m.cause}.`);
    out.push("");
  }
  const returns = s.r33.npcGhosts.length + (s.r33.hell.ghost ? 1 : 0);
  if (returns > 0) {
    out.push("RETURNS");
    out.push(`The harbor's dead have come back ${returns} time${returns === 1 ? "" : "s"} in this telling${s.r33.hell.ghost ? " — and the Warden of this chronicle is among them, a Ghost, titled and known" : ""}. The Registry's RETURNS column keeps the count. The Gazette merely bows to it.`);
    out.push("");
  }
  out.push(`— Kept through day ${s.day}. The harbor continues. —`);
  return out.join("\n");
}

// ============================================================
// 19. DAWN — the Wide Harbor wakes (the App dawn chain calls
//     this after Round 32; it mutates and returns the run)
// ============================================================

const DAWN_TEXT_TRIGGERS: { npcId: string; mood: "happy" | "angry" | "troll" | "kind" }[] = [];

export function processDawn33(s: GameState, rng: () => number): GameState {
  let cur = s;
  const day = cur.day;

  // The Gazette prints the tide table.
  const table = tideTable(day);
  cur = news33(cur, {
    headline: `The tide table, day ${day}`,
    body: `The Tide Bell prints the day's water: ${table.map((t) => `${t.phase} — ${t.tide.name.toLowerCase()}`).join(" · ")}. The Drowned Quarter is ${drownedAccess(cur).open ? "open to the streets" : "under the water — Ferryman crossings only"}, and the harbor sets its clocks by the bell.`,
    slant: "plain",
    subject: "world",
  });

  // The calendar speaks: today's event in force, and what's coming.
  const today = calendarOn(day);
  if (today && cur.r33.calendarId !== today.id) {
    cur = news33(cur, {
      headline: today.name,
      body: today.text,
      slant: "plain",
      subject: "world",
    });
  }
  cur = withR33(cur, { calendarId: today?.id ?? "", calendarDay: day });
  const upcoming = calendarUpcoming(day);
  if (upcoming && upcoming.inDays === 3) {
    cur = news33(cur, {
      headline: `${upcoming.def.name} in three days`,
      body: `The Crier gives notice: ${upcoming.def.name} falls on day ${day + 3}. ${upcoming.def.text.split(". ")[0]}. The harbor prepares in its own ways.`,
      slant: "plain",
      subject: "world",
    });
  }

  // Boards wake: gigs refresh, bounties post, lots are made on
  // auction nights (every seventh night from day 6).
  cur = refreshBoard(cur, rng);
  cur = refreshBounties(cur, rng);
  if (day >= 6 && day % 7 === 6 && cur.r33.lotsDay !== day) {
    cur = withR33(cur, { lots: makeLots(cur, rng), lotsDay: day, auctionNight: day });
    cur = news33(cur, {
      headline: "A night sale at the Gilded Hammer",
      body: "Sef Auric's hammer falls tonight on four lots. The room's purses are printed in the Harbor panel for any Warden who reads before bidding — and the informants, as always, sell the lots' secrets for less than the lots.",
      slant: "plain",
      subject: "sef",
    });
  }

  // Epithets are re-judged at dawn; the newest earned stands.
  cur = judgeEpithets(cur);

  // Texts arrive with the day: the partner first, then the
  // strongest feelings in the harbor, under the daily caps.
  const triggers: { npcId: string; mood: "happy" | "angry" | "troll" | "kind" }[] = [...DAWN_TEXT_TRIGGERS];
  if (cur.partnerId && !cur.partnerId.startsWith("gen:") && CAST.some((c) => c.id === cur.partnerId)) {
    const regard = cur.relationships[cur.partnerId as NpcId] ?? 0;
    triggers.push({ npcId: cur.partnerId, mood: regard >= 40 ? "happy" : regard <= -20 ? "angry" : "kind" });
  }
  let strongestFriend = ""; let friendRegard = 24;
  let strongestFoe = ""; let foeRegard = -24;
  for (const c of CAST) {
    if (cur.dead.includes(c.id)) continue;
    const regard = cur.relationships[c.id] ?? 0;
    if (regard > friendRegard) { friendRegard = regard; strongestFriend = c.id; }
    if (regard < foeRegard) { foeRegard = regard; strongestFoe = c.id; }
  }
  if (strongestFriend) triggers.push({ npcId: strongestFriend, mood: rng() < 0.4 ? "troll" : "happy" });
  if (strongestFoe) triggers.push({ npcId: strongestFoe, mood: "angry" });
  for (const t of triggers) {
    cur = deliverText(cur, t.npcId, composeText(cur, t.npcId, t.mood, `dawn|${day}|${t.npcId}`));
  }

  // Letters: the Registry writes on census weeks; the Watch writes
  // when heat runs high; love writes when a bond runs deep.
  if (day % 28 === 5) {
    cur = deliverLetter(cur, {
      npcId: "runa", fromName: "The Registry (Runa Halloway, clerk)",
      kind: "registry",
      subject: "The count, and your place in it",
      body: `Warden — the count keeps your name spelled as you gave it, in the district where you sleep, under the seal. This is your notice that the book is current. If the book is ever wrong about you, the correction is made in person, in ink, in my office. The Registry does not lose people. It mislays them, briefly, and then it apologizes properly. — R.H.`,
    });
  }
  if (cur.heat >= 45 && day % 3 === 0) {
    cur = deliverLetter(cur, {
      npcId: "isolde", fromName: "The Watch (a courtesy copy)",
      kind: "summons",
      subject: "A word, before the word is formal",
      body: `This is the courtesy copy, Warden — the one that arrives as a letter instead of a warrant. The harbor's heat around your name is at the level where my office stops writing letters. Come in, cool it, or conduct yourself accordingly. The next copy will not be a copy.`,
    });
  }

  // The rumor mill turns: one or two fresh rumors a day.
  const rumorCount = 1 + (rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < rumorCount; i++) cur = addRumor(cur, makeRumor(cur, rng));

  // NPC-triggered events: at most one waiting, a few days apart.
  if (!cur.r33.pendingEvent && day - cur.r33.lastEventDay >= 3 && day >= 3 && rng() < 0.55) {
    const template = NPC_EVENT_POOL[Math.floor(rng() * NPC_EVENT_POOL.length)]!;
    const ev: R33NpcEvent = { ...template, id: `event_${day}_${Math.floor(rng() * 1e6)}`, day };
    cur = withR33(cur, { pendingEvent: ev, lastEventDay: day });
    cur = deliverText(cur, ev.hostId, `${ev.title} — the word is out and the harbor is watching for the Warden's answer. It's in the Harbor panel. Don't leave it sitting; unanswered things curdle here.`);
    cur = addJournal(cur, ev.title, ev.body);
  }

  // Safehouses: heat cools under a rented roof; exposure grows
  // with the heat it shelters; a hot, exposed house gets raided.
  for (const house of Object.values(cur.r33.safehouses)) {
    if (house.rentedUntil < day) {
      const rest = { ...cur.r33.safehouses };
      delete rest[house.district];
      cur = withR33(cur, { safehouses: rest });
      continue;
    }
    if (cur.heat > 0) cur = applyEffects(cur, { heat: -4 }).state;
    const exposure = clamp(house.exposure + (cur.heat >= 40 ? 9 : cur.heat >= 20 ? 4 : 1), 0, 100);
    cur = withR33(cur, {
      safehouses: { ...cur.r33.safehouses, [house.district]: { ...house, exposure } },
      stats: { ...cur.r33.stats, safeNights: cur.r33.stats.safeNights + 1 },
    });
    if (exposure >= 70 && rng() < 0.5) {
      const rest = { ...cur.r33.safehouses };
      delete rest[house.district];
      cur = withR33(cur, {
        safehouses: rest,
        stats: { ...cur.r33.stats, raidsEndured: cur.r33.stats.raidsEndured + 1 },
        pendingEvent: cur.r33.pendingEvent ?? {
          id: `raid_${day}`, day, kind: "feud", hostId: "watch", hostName: "The Watch",
          title: `Your safehouse in ${districtName(house.district)} has been raided`,
          body: `The Watch came at the grey hour with a warrant and a ram: the safehouse in ${districtName(house.district)} — exposed by the heat it sheltered — is searched, sealed, and struck from your arrangements. The ${house.stashedGold} gold stashed there is impounded. Answer for the harbor's reading of it in the Harbor panel.`,
          targetId: "",
        },
      });
      cur = applyEffects(cur, { heat: 6 }).state;
      cur = news33(cur, {
        headline: `A safehouse raided in ${districtName(house.district)}`,
        body: "The Watch raided a rented house at the grey hour and found a Warden's arrangements inside — stashed coin impounded, the door sealed, the landlord questioned. The harbor's lesson, printed without comment: a roof cools heat only while nobody is watching the roof.",
        slant: "plain",
        subject: "warden",
      });
    }
  }

  // Mentorship neglect: an untended bond cools, and says so.
  const m = cur.r33.mentor;
  if (m.npcId && m.lastDay < day - 1) {
    const neglect = m.neglect + 1;
    cur = withR33(cur, { mentor: { ...m, neglect } });
    if (neglect === 2) {
      cur = deliverText(cur, m.npcId, composeText(cur, m.npcId, "angry", `neglect|${day}`));
      cur = applyEffects(cur, { npcs: { [m.npcId]: -3 } as Partial<Record<NpcId, number>> }).state;
    }
  }

  // The Pits: seasons turn on their printed end day; the champion
  // is crowned in the press.
  const pit = cur.r33.pit;
  if (pit.seasonEndsDay > 0 && day > pit.seasonEndsDay) {
    const standings = pitStandings(cur);
    const champion = standings[0];
    if (champion) {
      cur = news33(cur, {
        headline: `The Pits' season closes: ${champion.name} stands champion`,
        body: `Nadia Ferro closed the season's book at the circle: ${champion.name} tops the ladder on ${champion.points} points. The jars over the gate watched. The ladder, as ever, is the ladder.`,
        slant: "plain",
        subject: "nadia",
      });
      if (champion.warden) {
        cur = applyEffects(cur, { gold: 60, reputation: 6 }).state;
        cur = withR33(cur, { pit: { ...cur.r33.pit, championName: cur.wardenName || "The Warden" } });
      }
    }
    cur = withR33(cur, {
      pit: {
        ...cur.r33.pit,
        season: cur.r33.pit.season + 1,
        seasonEndsDay: day + 14,
        points: 0,
        wins: 0,
        losses: 0,
        rivals: cur.r33.pit.rivals.map((rv) => ({ ...rv, points: Math.floor(rv.points / 2) })),
      },
    });
    cur = judgeEpithets(cur);
  }

  // Round thirty-four's law supersedes the old drift: the dead no
  // longer simply *appear* back in the harbor. Every return now
  // climbs the Undertide's seven stages in the afterlife book
  // (round34.ts) — bright souls to the Bright Shore, the rest down
  // the stair, and only a soul that passes all seven walks again,
  // as a Ghost. The RETURNS column still records them; it just
  // tells the truth about the road now.

  // A contested will ripens on its own schedule.
  const will = cur.r33.will;
  if (will && !will.contested && will.heirId && day >= 4 && rng() < 0.05) {
    const claimants = ["a cousin out of the mother's line", "a creditor holding an older note", "a clerk with a codicil in a familiar hand"];
    const claimant = claimants[Math.floor(rng() * claimants.length)]!;
    cur = withR33(cur, { will: { ...will, contested: true, contestDay: day, claimant } });
    cur = deliverLetter(cur, {
      npcId: "runa", fromName: "The Registry (contested wills)",
      kind: "will",
      subject: "Your will is contested",
      body: `Warden — a claim has been filed against your will by ${claimant}. The contest stands open in the Harbor panel: defend the will before a bench, or settle the claim for coin. Unanswered contests do not expire; they ripen. — The Registry.`,
    });
  }

  return cur;
}

/** One line for the freeform engine: who the harbor thinks you are,
 *  what the water is doing, and what is waiting on you. */
export function round33ContextLine(s: GameState): string {
  const parts: string[] = [];
  const tide = tideNow(s);
  parts.push(`The tide stands at ${tide.name.toLowerCase()}`);
  if (s.r33.epithet) parts.push(`the harbor calls the Warden "${s.r33.epithet}" (${s.r33.epithetDeed})`);
  if (s.r33.hell.ghost) parts.push("the Warden is a GHOST — dead, returned through all seven stages of the Undertide, titled Ghost for all to see");
  const taken = s.r33.gigs.find((g) => g.status === "taken");
  if (taken) parts.push(`the Warden holds a contract: ${taken.title}, due day ${taken.deadlineDay}`);
  if (s.r33.pendingEvent) parts.push(`an event awaits the Warden's answer: ${s.r33.pendingEvent.title}`);
  if (s.r33.mentor.npcId) parts.push(`${npcName(s.r33.mentor.npcId)} is the Warden's ${s.r33.mentor.role}`);
  const cal = calendarOn(s.day);
  if (cal) parts.push(`today is ${cal.name} in Vesskar`);
  return parts.join("; ") + ".";
}

function districtName(id: string): string {
  return DISTRICTS.find((d) => d.id === id)?.name ?? id;
}
