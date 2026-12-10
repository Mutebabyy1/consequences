// Round fifteen — EVERYDAY VESSKAR, and the grown-up class book.
//
// Part A is the life between the decisions: mood under the fatigue,
// hunger and meal quality, hygiene and the face you present, sleep
// and where you lay it down, seasons turning over the harbor, work
// with texture and promotion, markets that haggle and lie, taverns,
// theaters, hobbies, small illnesses, getting around, animals,
// temple days, children's schooldays, permits and queues, gossip at
// the hubs, petty crime aimed at YOU, and the rituals — birthdays,
// anniversaries, mourning — that a harbor remembers even when you
// forget. None of it is decoration: every system here pays, costs,
// bends a price, opens a door, or closes one.
//
// Part B is the class book grown up: a LIFE SKILLS branch open to
// every class, advanced EVOLUTIONS with capstones, named SYNERGIES
// where class craft meets combat and life skills, and one costly
// RESPEC per life — because a build should be a commitment, not a
// life sentence.

import {
addJournal,
applyEffects,
type GameState,
type NpcId,
} from "./types";
import { pushNews } from "./round8";
import { npcName } from "./round12";
import { ADULT_AGE, childAge } from "./round7";
import { CLASSES } from "./systems";
import { combatProfile } from "./round10";

/** Tier-3 skills owned, judged against the real skill definitions
 *  (class trees and combat tracks alike — ids are unique per tree). */
export function tier3Count(s: GameState): number {
  const tiers = new Map<string, number>();
  for (const c of CLASSES) for (const sk of c.skills) tiers.set(sk.id, sk.tier);
  return s.skills.filter((id) => (tiers.get(id) ?? 0) >= 3).length;
}

export type R15Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R15Result => ({ state, note });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const withR15 = (s: GameState, patch: Partial<GameState["r15"]>): GameState => ({
  ...s,
  r15: { ...s.r15, ...patch },
});
export { withR15 };
const mood = (s: GameState, d: number): GameState =>
  withR15(s, { mood: clamp(s.r15.mood + d, -100, 100) });

// ================= Seasons =================

export const SEASONS = [
  { id: "spring", name: "Spring", text: "the harbor shaking off the cold, fish running, tempers thawing last" },
  { id: "summer", name: "High Summer", text: "long light, festival crowds, tempers and tempers' consequences both running hot" },
  { id: "autumn", name: "Autumn", text: "grain coming in, prices easing, the Ledger counting the year's debts with interest" },
  { id: "winter", name: "Winter", text: "short days, dear coal, illness walking the lower wards like it owns them" },
] as const;

/** The harbor's year turns every 112 dawns — four seasons of 28. */
export function seasonOf(day: number): (typeof SEASONS)[number] {
  return SEASONS[Math.floor((day - 1) / 28) % 4]!;
}

// ================= Meals, hunger, the table =================

export const MEALS: { id: string; name: string; gold: number; hungerCut: number; moodDelta: number; detail: string }[] = [
  { id: "street", name: "Street food at the stalls", gold: 2, hungerCut: 45, moodDelta: 1, detail: "Skewers, fried dough, whatever the tide gave up — eaten standing, the harbor way." },
  { id: "home", name: "Cook at home", gold: 1, hungerCut: 60, moodDelta: 3, detail: "Your own hearth, your own pot. With the Cooking life skill, this is the best cheap meal in Vesskar; without it, it is at least honest." },
  { id: "tavern", name: "A tavern table at the Gull", gold: 6, hungerCut: 80, moodDelta: 5, detail: "Nessa's kitchen, a bench among the crews, news with every course whether you ordered it or not." },
  { id: "feast", name: "A proper feast — household invited", gold: 14, hungerCut: 100, moodDelta: 8, detail: "The whole house at one table: partner, children, allies. Feasts are how families are maintained; the bill is the cheap part." },
];

export function eatMeal(s: GameState, mealId: string): R15Result {
  const meal = MEALS.find((m) => m.id === mealId);
  if (!meal) return done(s, "No such table is set in Vesskar.");
  if (meal.id === "home" && s.base.level === 0 && !s.partnerId)
    return done(s, "Cooking at home wants a home — a base of your own, or a partner's hearth to share. The borrowed room's landlord has Opinions about fish.");
  if (s.gold < meal.gold) return done(s, `That table costs ${meal.gold} gold. Hunger is free, which is its whole business model.`);
  let cur = { ...s, gold: s.gold - meal.gold };
  const cooking = cur.r15.lifeSkills.includes("cooking");
  cur = withR15(cur, {
    hunger: clamp(cur.r15.hunger - meal.hungerCut - (meal.id === "home" && cooking ? 20 : 0), 0, 100),
    lastMealDay: cur.day,
  });
  cur = mood(cur, meal.moodDelta + (meal.id === "home" && cooking ? 2 : 0));
  if (meal.id === "feast") {
    cur = applyEffects(cur, {
      loyalty: Object.fromEntries(cur.allies.map((a) => [a, 3])) as Partial<Record<NpcId, number>>,
    }).state;
    cur = {
      ...cur,
      children: cur.children.map((c) => (c.alive ? { ...c, regard: clamp(c.regard + 3, -100, 100) } : c)),
    };
  }
  // The cheap dive's revenge: street food in winter, eaten fast.
  if (meal.id === "street" && seasonOf(cur.day).id === "winter" && Math.random() < 0.12) {
    cur = withR15(cur, { ill: "gut", illDays: 2 });
    return done(cur, `${meal.detail} And then, by dusk, the other half of the bargain announces itself: the gut's revenge, two days of it. The apothecary calls it "stall fever". The stalls call it slander. Your body calls it settled science.`);
  }
  return done(cur, `${meal.detail} Hunger, answered (${meal.name.toLowerCase()}). Mood steadied. A Warden is a body before they are a legend, and bodies run on this.`);
}

// ================= Hygiene & appearance =================

export function batheAndBarber(s: GameState): R15Result {
  if (s.gold < 3) return done(s, "The public baths and a barber's chair: 3 gold for the whole restoration. Cleanliness is cheap; it's neglect that's expensive.");
  if (s.r15.lastBathDay === s.day) return done(s, "Once a day is hygiene. Twice is vanity, and the baths charge vanity double — come back tomorrow.");
  let cur = { ...s, gold: s.gold - 3 };
  cur = withR15(cur, { hygiene: 100, lastBathDay: cur.day, appearance: clamp(cur.r15.appearance + 18, 0, 100) });
  cur = mood(cur, 3);
  return done(cur, "The public baths at the Temple steps — steam, gossip, and the harbor's true parliament — then the barber's chair: shaved, trimmed, mended. You walk out looking like the version of you that doors open for. First impressions are a currency; you have just minted some.");
}

export function laundryAndMend(s: GameState): R15Result {
  if (s.gold < 2) return done(s, "Laundry and mending: 2 gold, and the laundress's opinions thrown in free.");
  const cur = withR15({ ...s, gold: s.gold - 2 }, { appearance: clamp(s.r15.appearance + 10, 0, 100) });
  return done(mood(cur, 1), "Clothes washed, seams mended, a button replaced with one that almost matches. The laundress returns your coat with the harbor's verdict folded inside: 'Presentable. For a Warden.' It is, from her, a decoration.");
}

// ================= Taverns, entertainment, hobbies =================

export function tavernNight(s: GameState, rand: () => number = Math.random): R15Result {
  if (s.gold < 4) return done(s, "A night at the Gull costs 4 gold in rounds — yours and, inevitably, other people's.");
  let cur = { ...s, gold: s.gold - 4 };
  cur = withR15(cur, { drunk: clamp(cur.r15.drunk + 45, 0, 100) });
  cur = mood(cur, 6);
  const roll = rand();
  if (roll < 0.3) {
    cur = applyEffects(cur, { npcs: { nessa: 3 } }).state;
    return done(cur, "Rounds bought, songs endured, one card game lost with such grace that Nessa herself refills your cup. You are drunk, known, and — the harbor's rarest combination — liked in your cups. Information was bought tonight, though it will take the morning to remember which parts were information.");
  }
  if (roll < 0.55) {
    cur = applyEffects(cur, { health: -6 }).state;
    return done(cur, "It ends the way some Gull nights end: a disagreement about a grandfather, a bench, a brief and democratic brawl. You come out of it with your purse, your dignity mostly, and a face that will tell the story tomorrow (−6 Health). The music never stopped. It never does.");
  }
  return done(cur, "A long table, a working fiddle, your name in a song by midnight (the verse was kind; they are not always). Drunk enough to be honest, sober enough to be forgiven for it. This, too, is governing a harbor.");
}

export const ENTERTAINMENTS: { id: string; name: string; gold: number; moodDelta: number; detail: string }[] = [
  { id: "theater", name: "Street theater on the market steps", gold: 1, moodDelta: 4, detail: "A troupe performs the Fall of the Creditor with a villain suspiciously resembling whoever holds the chair. The crowd watches you watching it." },
  { id: "storyteller", name: "An evening with a storyteller", gold: 2, moodDelta: 5, detail: "Old Marta tells the harbor's history the way it actually happened, which is to say funnier and worse. Some of it is even true." },
  { id: "boats", name: "The boat races", gold: 3, moodDelta: 6, detail: "Crews racing the harbor mouth for a silver cup and a year's bragging. Bram's ferry 'does not race', Bram says, finishing fourth." },
  { id: "pitnight", name: "Spectator night at the fighting pits", gold: 5, moodDelta: 5, detail: "Other people's violence, professionally lit. You watch the footwork the way other Wardens watch ledgers." },
];

export function attendEntertainment(s: GameState, id: string): R15Result {
  const e = ENTERTAINMENTS.find((x) => x.id === id);
  if (!e) return done(s, "No such amusement is on tonight.");
  if (s.gold < e.gold) return done(s, `That amusement costs ${e.gold} gold. The harbor's free shows are mostly weather.`);
  let cur = { ...s, gold: s.gold - e.gold };
  cur = mood(cur, e.moodDelta);
  if (e.id === "boats" && cur.r15.boat) cur = mood(cur, 3);
  return done(cur, `${e.detail} An evening spent as a citizen instead of a seal. It counts more than it costs, and it costs almost nothing — the harbor's one honest bargain.`);
}

export const HOBBIES: { id: string; name: string; gold: number; detail: string }[] = [
  { id: "fishing", name: "Fishing off the Crane Pier", gold: 4, detail: "A rod, patience, and the harbor's oldest conversation with itself. Catches happen; so do gifts for the house." },
  { id: "carving", name: "Carving & whittling", gold: 3, detail: "Driftwood into small true things. Children's gifts, mostly — which is to say, the important kind." },
  { id: "instrument", name: "A secondhand fiddle", gold: 12, detail: "Badly played at first, then less badly. The Gull will endure it. The Gull has endured worse — it has endured you drinking." },
  { id: "reading", name: "A shelf of harbor books", gold: 8, detail: "Histories, charts, one romance the bookseller swears is educational. Letters, practiced daily, open bureaucratic doors." },
];

export function takeUpHobby(s: GameState, id: string): R15Result {
  const h = HOBBIES.find((x) => x.id === id);
  if (!h) return done(s, "No such pastime is sold in Vesskar — the harbor's hobbies are traditional.");
  if (s.r15.hobbies.includes(id)) return done(s, "Already taken up. A hobby practiced is worth two abandoned.");
  if (s.gold < h.gold) return done(s, `Taking it up costs ${h.gold} gold — the gear, mostly. Hobbies are cheap after the first lie you tell yourself about the gear.`);
  const cur = mood(withR15({ ...s, gold: s.gold - h.gold }, { hobbies: [...s.r15.hobbies, id] }), 4);
  return done(cur, `${h.detail} Taken up. It will pay you back the way hobbies do: in mood, in small coin, in gifts that land — slowly, and then for years.`);
}

export function practiceHobby(s: GameState, id: string, rand: () => number = Math.random): R15Result {
  if (!s.r15.hobbies.includes(id)) return done(s, "Take the hobby up first — the gear, the intention, the whole small ceremony.");
  let cur = mood(s, 5);
  if (id === "fishing" && rand() < 0.5) {
    const catch_ = 3 + Math.floor(rand() * 5);
    cur = { ...cur, gold: cur.gold + catch_ };
    return done(cur, `An hour with the rod and the tide's opinion of you: a catch worth ${catch_} gold at Kasper's stall, and the deeper catch — an hour in which nobody needed anything from you. Mood, mended.`);
  }
  if (id === "carving" && cur.children.some((c) => c.alive)) {
    cur = { ...cur, children: cur.children.map((c) => (c.alive ? { ...c, regard: clamp(c.regard + 2, -100, 100) } : c)) };
    return done(cur, "A carved gull, a carved boat, a carved bell — small true things, delivered to small true hands. Your children receive them the way children receive evidence: completely. Regard, quietly up.");
  }
  return done(cur, "An hour at it, badly or well — the harbor doesn't grade hobbies, which is their entire mercy. Mood, mended. Hands, steadied. The work of not working, done properly.");
}

// ================= Temple days =================

export function templeCharity(s: GameState): R15Result {
  if (s.r15.charityDay === s.day) return done(s, "Charity once a day. Twice is a performance, and Anselm can tell — he invented the distinction.");
  let cur = applyEffects(s, { karma: 4, factions: { temple: 2 } }).state;
  cur = withR15(cur, { charityDay: cur.day });
  cur = mood(cur, 4);
  return done(cur, "A day in the Temple's works: soup ladled, coats sorted, a widow's roof patched by hands the harbor did not expect to see holding a hammer — yours. No sermon was given and none was needed. Karma +4, and the kind that compounds: the harbor's memory of a good deed outlives its memory of a speech by years.");
}

export function confession(s: GameState, rand: () => number = Math.random): R15Result {
  if (s.r15.confessionDay === s.day) return done(s, "One confession a day. The soul, like the stomach, has a capacity.");
  let cur = mood(withR15(s, { confessionDay: s.day }), 5);
  cur = applyEffects(cur, { karma: 2 }).state;
  // What is confessed can leak. Cassian listens everywhere — and a
  // confessed crime is a string with your name on it.
  if (cur.heat >= 30 && rand() < 0.3) {
    cur = applyEffects(cur, { heat: 6 }).state;
    return done(cur, "You confess — truly, which is the dangerous way — and leave lighter by everything except one fact: a sealed confession in Vesskar is a door with a quiet ear against it, some nights. Within days, a detail only the confessional held is being repeated in a counting-house accent. Heat +6. The soul is cleaner. The file is dirtier. The harbor calls that a fair trade only when it's someone else's.");
  }
  return done(cur, "The confessional: a small dark room where the harbor's worst arithmetic gets said aloud and, mostly, stays said. You leave lighter — karma +2, mood steadied. Anselm's face, hearing all of it, does what it does for everyone: nothing at all, professionally, like a bell that refuses to ring early.");
}

// ================= Bureaucracy, housing, getting around =================

export const PERMITS: { id: string; name: string; gold: number; detail: string }[] = [
  { id: "trading", name: "Trading permit", gold: 12, detail: "The Guild's stamp: cargo contracts pay +2 gold while you hold it, and no clerk may pretend otherwise." },
  { id: "arms", name: "Arms license", gold: 15, detail: "Carry openly, everywhere, with the Watch's grudging blessing: trouble finds you slightly slower." },
  { id: "residence", name: "Residence papers", gold: 10, detail: "Proof the harbor owes you a door: landlords soften, queues shorten, clerks use your name." },
];

export function buyPermit(s: GameState, id: string): R15Result {
  const p = PERMITS.find((x) => x.id === id);
  if (!p) return done(s, "No such paper is issued. The harbor's bureaucracy is vast but, on this point, specific.");
  if (s.r15.permits.includes(id)) return done(s, "Already held, stamped, and filed in triplicate. The harbor's memory for paper is its longest.");
  if (s.gold < p.gold) return done(s, `The ${p.name} costs ${p.gold} gold and most of a morning in a queue. The queue is free. The stamp is not.`);
  // The letters life skill makes clerks into people: a discount.
  const cost = s.r15.lifeSkills.includes("letters") ? Math.ceil(p.gold * 0.75) : p.gold;
  const cur = withR15({ ...s, gold: s.gold - cost }, { permits: [...s.r15.permits, id] });
  return done(cur, `${p.detail} Obtained — queue, clerk, stamp, and the small ceremony of being told to come back tomorrow, survived in a single visit${cost < p.gold ? " (your letters impressed the clerk into mercy: a discount)" : ""}. Paper, in Vesskar, is armor you file.`);
}

export const FURNISHINGS: { id: string; name: string; gold: number; detail: string }[] = [
  { id: "bed", name: "A real bed, with a door that locks", gold: 25, detail: "Sleep becomes a restoration instead of a negotiation: dawns mend mood, and dreams come kindly more often." },
  { id: "hearth", name: "A fitted hearth & kitchen", gold: 30, detail: "Home cooking feeds the whole household: children and partner eat from your table in the book's arithmetic." },
  { id: "desk", name: "A writing desk & lamp", gold: 18, detail: "Letters written at a desk carry further: bureaucracy softens, and the journal writes itself a little deeper." },
  { id: "wardrobe", name: "A wardrobe of kept clothes", gold: 22, detail: "Appearance holds its polish twice as long. First impressions, maintained wholesale." },
];

export function buyFurnishing(s: GameState, id: string): R15Result {
  const f = FURNISHINGS.find((x) => x.id === id);
  if (!f) return done(s, "No such furnishing is sold. The harbor furnishes traditionally: beds, hearths, desks, wardrobes.");
  if (s.base.level === 0) return done(s, "Furnishings want a house — improve your base first (Harbor Life), then fill it like you mean it.");
  if (s.r15.furnishings.includes(id)) return done(s, "Already in the house. It is doing its quiet work.");
  if (s.gold < f.gold) return done(s, `That costs ${f.gold} gold. Comfort is priced like everything else in Vesskar: honestly, and just out of reach.`);
  const cur = mood(withR15({ ...s, gold: s.gold - f.gold }, { furnishings: [...s.r15.furnishings, id] }), 4);
  return done(cur, `${f.detail} Installed, argued over, and — by the second dawn — impossible to imagine the house without. This is how a base becomes a home: one deliberate comfort at a time.`);
}

export function buyBoatOrCart(s: GameState, kind: "boat" | "cart"): R15Result {
  const cost = kind === "boat" ? 80 : 45;
  if (s.r15[kind]) return done(s, kind === "boat" ? "You own a boat. The harbor has noticed; harbors do." : "You own a cart. The mule has opinions; the mule is outvoted.");
  if (s.gold < cost) return done(s, kind === "boat" ? "A sound secondhand boat: 80 gold, plus the harbor's traditional blessing (a leak, somewhere, someday)." : "A cart and a mule with seniority: 45 gold.");
  let cur = withR15({ ...s, gold: s.gold - cost }, { [kind]: true } as Partial<GameState["r15"]>);
  cur = applyEffects(cur, { reputation: 3 }).state;
  return done(cur, kind === "boat"
    ? "Yours: a working boat, Bram-inspected and Bram-approved ('She'll do, which from me is a love letter'). Travel on the water is yours now — faster dawns on the river roads, better prices at the far stalls, and the standing of a Warden who arrives by their own water. Reputation +3."
    : "Yours: a cart, a mule, and the cargo capacity of a small business. Cargo runs carry more, market days treat you as a trader of substance, and the mule — name pending — has already been entered in the harbor's book of personalities. Reputation +3.");
}

export function adoptCat(s: GameState): R15Result {
  if (s.r15.cat) return done(s, "The cat is already installed. The cat was always going to be installed; the paperwork is a courtesy.");
  const cur = mood(withR15(s, { cat: true }), 3);
  return done(cur, "The base has a cat now — a harbor stray who inspected the premises, found them adequate, and moved in with the air of a landlord correcting an oversight. Rats decline. Moods improve. The dog (if any) has filed a formal objection and been overruled by the ancient law of cats.");
}

// ================= The apothecary's small print =================

export const MINOR_ILLS: Record<string, { name: string; days: number; text: string }> = {
  cold: { name: "a harbor cold", days: 2, text: "A cold: the nose's mutiny, the throat's support act." },
  back: { name: "a wrenched back", days: 3, text: "A back that has filed a formal complaint against cranes, cargo, and you." },
  tooth: { name: "a traitor tooth", days: 2, text: "A toothache with a villain's timing and a drummer's persistence." },
  gut: { name: "stall fever", days: 2, text: "The gut's revenge, thoroughly investigated by its victim." },
  fever: { name: "a small fever", days: 3, text: "A fever's little cousin: hot ears, strange dreams, no dignity." },
};

export function treatIllness(s: GameState, way: "apothecary" | "tough"): R15Result {
  const ill = MINOR_ILLS[s.r15.ill];
  if (!ill) return done(s, "Nothing ails you that ails people in books. The harbor will correct this in its own time.");
  if (way === "apothecary") {
    if (s.gold < 5) return done(s, "Ines' remedy for it: 5 gold, bitter, effective. Toughing it out is the free option, priced in days.");
    const cur = mood(withR15({ ...s, gold: s.gold - 5 }, { ill: "", illDays: 0 }), 2);
    return done(cur, `Ines masks up, listens to your chest and your excuses in that order, and prescribes something that tastes like a punishment for a crime you didn't commit. It works by morning. ${ill.name}, closed — the apothecary's small print, honored.`);
  }
  return done(s, `Toughing it out, then: ${ill.name} will run its ${ill.days} dawns and take its small taxes daily. It is a valid medical strategy. It is also the one every sufferer describes, on day two, as 'a mistake I am committed to now'.`);
}

// ================= Social hubs & gossip =================

export function listenAtHubs(s: GameState, rand: () => number = Math.random): R15Result {
  if (s.r15.gossipDay === s.day) return done(s, "One session of listening a day. Gossip, like confession, has a capacity.");
  let cur = withR15(s, { gossipDay: s.day });
  cur = mood(cur, 2);
  const scheme = cur.r14.schemes[0];
  if (scheme && rand() < 0.6) {
    cur = withR15(cur, {});
    return done(cur, `The baths, the market steps, the temple porch — the harbor's three parliaments, all in session. And there, between the weather and the prices, a thread worth pulling: ${npcName(scheme.schemer)}'s name, said twice in the tone people use for arrangements. Nothing a judge would take. Everything a Warden should. (A scheme is maturing — the street has now told you twice.)`);
  }
  if (rand() < 0.4) {
    return done(cur, "The hubs deliver their usual harvest: two rumors false, one true and useless, and one — about grain prices on the far shore — true and useful, filed away for the cargo exchange. This is the harbor's real newspaper. The Crier is just its printed echo.");
  }
  return done(cur, "An hour among the harbor's talkers: stances soften toward a Warden who listens in public, enemies acquire nuance, and somebody's cousin's boat becomes, briefly, the most important vessel in the world. Mood, mended. Nothing actionable. Not every hour must be.");
}

// ================= Children's schooldays =================

export function paySchooling(s: GameState): R15Result {
  const kids = s.children.filter((c) => c.alive && childAge(s, c) >= 5 && childAge(s, c) < ADULT_AGE);
  if (kids.length === 0) return done(s, "No child of school age at your table. The Temple school keeps its benches anyway, against the harbor's future.");
  const cost = kids.length * 4;
  if (s.gold < cost) return done(s, `Schooling for ${kids.length} ${kids.length === 1 ? "child" : "children"}: ${cost} gold a term. The Temple waives fees for the desperate and remembers who merely claimed to be.`);
  let cur = { ...s, gold: s.gold - cost };
  cur = withR15(cur, { schoolPaidDay: cur.day });
  cur = {
    ...cur,
    children: cur.children.map((c) =>
      kids.some((k) => k.id === c.id)
        ? { ...c, regard: clamp(c.regard + 2, -100, 100), traits: c.traits.includes("lettered") ? c.traits : [...c.traits, "lettered"] }
        : c,
    ),
  };
  return done(cur, `Fees paid at the Temple school — ${cost} gold for ${kids.map((k) => k.name || "your child").join(", ")}. Benches, slates, a teacher with a ruler and a philosophy. What schooling buys is not obedience; it is options, delivered years later, in rooms you will never see. The harbor calls that the best investment it knows, and for once the harbor is not selling anything.`);
}

// ================= The class book: life skills, evolutions, synergies, respec =================

export const LIFE_SKILLS: { id: string; name: string; detail: string }[] = [
  { id: "cooking", name: "Cooking", detail: "Home meals feed more, mend more mood, and never poison anyone you love." },
  { id: "craft", name: "Craft", detail: "Hands that fix things: furnishings cost 20% less, and broken things in scenes stay fixed." },
  { id: "sailing", name: "Sailing", detail: "The water opens: boat travel and barge work pay better, storms scare you less." },
  { id: "animals", name: "Animal-handling", detail: "Dogs, cats, mules, and harbor strays read you as one of theirs: strays bring gifts, animals calm rooms." },
  { id: "letters", name: "Letters & numbers", detail: "Bureaucracy bends: permits cost 25% less, queues shorten, contracts read true the first time." },
];

export function buyLifeSkill(s: GameState, id: string): R15Result {
  const ls = LIFE_SKILLS.find((x) => x.id === id);
  if (!ls) return done(s, "No such craft is taught in Vesskar — the life branch keeps five honest trades.");
  if (s.r15.lifeSkills.includes(id)) return done(s, "Already learned. A life skill, unlike a rumor, only needs learning once.");
  if (s.skillPoints < 1) return done(s, "Life skills cost 1 skill point, like every other kind of growth. Points come every three decisions — the harbor pays its students slowly and on purpose.");
  const cur = withR15({ ...s, skillPoints: s.skillPoints - 1 }, { lifeSkills: [...s.r15.lifeSkills, id] });
  return done(cur, `${ls.name}, learned the slow way — practice, mistakes, a teacher who charged in corrections. ${ls.detail} The class trees make a Warden formidable. The life branch makes a Warden livable-with, which is the rarer achievement.`);
}

export interface Evolution {
  id: string;
  name: string;
  forClass: string; // class id, or "custom:<school>"
  capstone: string;
  detail: string;
}

export const EVOLUTIONS: Evolution[] = [
  { id: "evo_captain", name: "Captain of Wardens", forClass: "enforcer", capstone: "Capstone: The Held Line — your people fight and stand like a unit; protectors intercept more, allies crack less.", detail: "The Enforcer grown into command: less a fighter than the reason other fighters hold." },
  { id: "evo_warlord", name: "Warlord of the Harbor", forClass: "enforcer", capstone: "Capstone: Dread Presence — the harbor's fear of you becomes a tool with a handle; schemes against you start rarer and later.", detail: "The Enforcer grown into weather: rooms quiet when you enter, and stay quiet." },
  { id: "evo_spymaster", name: "Spymaster", forClass: "shadow", capstone: "Capstone: The Second Ledger — covers gather evidence half again as fast, and your schemes (and secrets) stay buried deeper.", detail: "The Shadow grown into the harbor's other memory: everything known, nothing admitted." },
  { id: "evo_broker", name: "Power Broker", forClass: "voice", capstone: "Capstone: The Priced Word — contracts, bribes, and settlements all bend a step your way; favors owed to you are remembered longer.", detail: "The Voice grown into the harbor's exchange rate: your word, denominated." },
  { id: "evo_surgeon", name: "Harbor Surgeon", forClass: "sawbones", capstone: "Capstone: The Steady Hand — the Infirmary's best work costs you less and mends you more; the dying near you die less.", detail: "The Sawbones grown into the harbor's answer to its own violence." },
  { id: "evo_custom", name: "The Self-Made Path", forClass: "custom", capstone: "Capstone: Jack of the Harbor — your dominant school deepens: its scenes pay and protect a step better, because you built it yourself.", detail: "A forged build, finished by its maker: no school issued it, so no school can take it back." },
];

/** Evolution gate: a long life (60+ decisions) AND mastery — two
 *  tier-3 class skills, or, for forged builds, any two tier-3s. */
export function evolutionEligible(s: GameState): Evolution[] {
  if (s.r15.evolution) return [];
  if (s.decisions < 60) return [];
  if (tier3Count(s) < 2) return [];
  if (s.playerClass === "custom") return EVOLUTIONS.filter((e) => e.id === "evo_custom");
  return EVOLUTIONS.filter((e) => e.forClass === s.playerClass);
}

export function evolve(s: GameState, id: string): R15Result {
  const ev = EVOLUTIONS.find((e) => e.id === id);
  if (!ev) return done(s, "No such road is charted.");
  if (s.r15.evolution) return done(s, "A life evolves once. The harbor is generous with many things; second adolescences are not among them.");
  if (!evolutionEligible(s).some((e) => e.id === id))
    return done(s, "Not yet. Evolution asks a long life (60 decisions) and mastery (two tier-3 skills) — the harbor promotes slowly, and means it.");
  let cur = withR15(s, { evolution: id });
  cur = addJournal(cur, `What I am becoming: ${ev.name}`,
    `The harbor has started calling me ${ev.name}, and for once the harbor's paperwork is ahead of my own. ${ev.detail} It is not a new life. It is this one, finished in the direction it was always leaning. ${ev.capstone}`);
  return done(cur, `Evolved: ${ev.name}. ${ev.detail} ${ev.capstone} The change is not cosmetic — the harbor's systems will treat the new shape as fact, because in Vesskar a name earned is a mechanism.`);
}

export interface Synergy { id: string; name: string; text: string; has: (s: GameState) => boolean }

export const SYNERGIES: Synergy[] = [
  { id: "syn_medic", name: "Field Medic", text: "Sawbones + Toughness: violence costs you less, and your hands stop other people's bleeding in scenes.", has: (s) => s.playerClass === "sawbones" && combatProfile(s).tiers.tough >= 1 },
  { id: "syn_goodbye", name: "The Long Goodbye", text: "Shadow + Marksmanship: your arranged deaths are quieter, later regretted by everyone but you.", has: (s) => s.playerClass === "shadow" && combatProfile(s).tiers.shot >= 1 },
  { id: "syn_badge", name: "Badge & Cover", text: "Watch Inspector+ with any class craft: your covers are believed longer — the desk's trust, worn as a skill.", has: (s) => s.r14.watch.enlisted && s.r14.watch.rank >= 2 },
  { id: "syn_hearth", name: "Hearthkeeper", text: "Cooking + Craft: your house feeds and holds people — family regard drifts up at your table.", has: (s) => s.r15.lifeSkills.includes("cooking") && s.r15.lifeSkills.includes("craft") },
  { id: "syn_river", name: "Riverwise", text: "Sailing + a boat of your own: the harbor's water is a road only you fully own.", has: (s) => s.r15.lifeSkills.includes("sailing") && s.r15.boat },
  { id: "syn_clerk", name: "The Clerk's Nightmare", text: "Letters & numbers + a trading permit: contracts and cargo pay like you wrote the forms. Because, functionally, you did.", has: (s) => s.r15.lifeSkills.includes("letters") && s.r15.permits.includes("trading") },
];

export const activeSynergies = (s: GameState): Synergy[] => SYNERGIES.filter((x) => x.has(s));

/** The one re-teaching: the Temple and the market between them can
 *  unmake a build — once per life, at 60 gold and a public humility
 *  (−3 reputation). Forge-born starting skills are the forge's, and
 *  stay; everything learned since comes back as points. */
export function respec(s: GameState): R15Result {
  if (s.r15.respecUsed) return done(s, "The re-teaching is once per life, and yours is spent. What you are now, you finish as — the harbor respects a second decision made knowing it is final.");
  if (s.gold < 60) return done(s, "The re-teaching costs 60 gold — the Temple's candles, the market's unlearning fees, and a donation sized to make the decision hurt correctly.");
  const forgeSkills = s.playerClass === "custom" ? (s.customBuild?.skills ?? []) : [];
  const learned = s.skills.filter((id) => !forgeSkills.includes(id) && !id.startsWith("life_"));
  const lifeRefund = s.r15.lifeSkills.length;
  if (learned.length === 0 && lifeRefund === 0) return done(s, "There is nothing to unlearn yet. The Temple will happily take 60 gold for the ceremony alone, but even Anselm calls that theft.");
  let cur = { ...s, gold: s.gold - 60 };
  cur = applyEffects(cur, { reputation: -3 }).state;
  cur = {
    ...cur,
    skills: cur.skills.filter((id) => forgeSkills.includes(id)),
    skillPoints: cur.skillPoints + learned.length + lifeRefund,
    r15: { ...cur.r15, respecUsed: true, lifeSkills: [], evolution: "" },
  };
  return done(cur, `Unmade, at a price: 60 gold, a public −3 to the name, and a season of evenings in the Temple's schoolroom being twelve years old again. ${learned.length + lifeRefund} points come back to you as raw potential. The harbor watches a Warden re-choose themselves with the fascination it usually reserves for fires. Spend them like you mean it this time — there is no second unmaking.`);
}

// ================= The dawn: a life, settling =================

export function processDawn15(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  let cur = s;
  const season = seasonOf(cur.day);

  // ---- The body's small print: hunger, hygiene, appearance ----
  cur = withR15(cur, { hunger: clamp(cur.r15.hunger + 22, 0, 100), drunk: 0 });
  if (cur.r15.hunger >= 85) {
    cur = mood(cur, -6);
    if (rand() < 0.5) note("You are properly hungry — the kind that shortens tempers and lengthens grudges. The harbor's tables are everywhere and mostly cheap. A Warden is a body before they are a legend, and this body is filing a complaint.");
  }
  const daysSinceBath = cur.day - cur.r15.lastBathDay;
  if (daysSinceBath >= 2) {
    const decay = cur.r15.furnishings.includes("wardrobe") ? 3 : 6;
    cur = withR15(cur, {
      hygiene: clamp(cur.r15.hygiene - 8, 0, 100),
      appearance: clamp(cur.r15.appearance - decay, 0, 100),
    });
    if (cur.r15.appearance <= 25 && rand() < 0.5)
      note("Neglect is becoming visible: the coat, the collar, the general air of a Warden the harbor is starting to price differently. The baths are 3 gold. First impressions are a currency, and yours is quietly debasing.");
  }

  // ---- Sleep: where you laid it down ----
  {
    const poorSleep = cur.base.level === 0 && !cur.r15.furnishings.includes("bed");
    if (poorSleep && rand() < 0.4) {
      cur = mood(cur, -3);
      note("Another night in the borrowed room: thin walls, a landlord's cough for an alarm, somebody else's argument through the floor. Sleep happened the way rain happens through a bad roof — technically. A real house, or at least a real bed, is not vanity. It is maintenance.");
    } else if (cur.r15.furnishings.includes("bed") && rand() < 0.3) {
      cur = mood(cur, 3);
    }
  }

  // ---- Minor illness: life's little cousins of the fever ----
  if (cur.r15.ill) {
    const ill = MINOR_ILLS[cur.r15.ill];
    const left = cur.r15.illDays - 1;
    cur = withR15(cur, { ill: left > 0 ? cur.r15.ill : "", illDays: Math.max(0, left) });
    cur = mood(cur, -2);
    if (left <= 0 && ill) note(`${ill.name[0]!.toUpperCase()}${ill.name.slice(1)} has run its course and left, taking your dignity's small change with it. Health was never the issue. Suffering in miniature still counts as suffering; the harbor's apothecaries send their regards and their price list.`);
  } else {
    const illChance = season.id === "winter" ? 0.035 : 0.018;
    if (rand() < illChance) {
      const pool = season.id === "winter" ? ["cold", "fever", "back", "tooth"] : ["cold", "back", "tooth", "gut"];
      const id = pool[Math.floor(rand() * pool.length)]!;
      const ill = MINOR_ILLS[id]!;
      cur = withR15(cur, { ill: id, illDays: ill.days });
      note(`Life's small print arrives: ${ill.name}. ${ill.text} It will tax your mood for ${ill.days} dawns unless Ines' remedies (5 gold, Everyday panel) close it early. The hospital saves lives; the apothecary saves weeks like this one.`);
    }
  }

  // ---- Rent day: the borrowed room is not free ----
  if (cur.base.level === 0 && cur.day % 7 === 0 && cur.day > 1) {
    if (cur.gold >= 5) {
      cur = { ...cur, gold: cur.gold - 5 };
      note("Rent day at the borrowed room: 5 gold to a landlord whose entire personality is a key. Owning — or improving — a base ends this small weekly humiliation, which is precisely why the harbor's landlords pray you never do.");
    } else {
      cur = mood(cur, -5);
      note("Rent day, and the purse is short: the landlord's patience is a performance with one more performance in it, and your mood takes the review personally. Five gold, soon, or the room's hospitality becomes a topic.");
    }
  }

  // ---- Seasons turn, and the Crier says so ----
  if (cur.day % 28 === 0 && cur.day > 0) {
    cur = pushNews(cur, `${season.name.toUpperCase()} OVER THE HARBOR`, `The season turns: ${season.text}. Prices, tempers, illnesses, and festivals will follow it the way everything in Vesskar follows the weather — complaining, and exactly.`, "plain", "harbor");
    note(`The season turns: ${season.name} — ${season.text}. The harbor adjusts its prices, its tempers, and its wardrobe, in that order of honesty.`);
  }

  // ---- Everyday crime, aimed at you for a change ----
  if (cur.sentence === 0 && rand() < 0.03) {
    const vigilant = cur.r15.lifeSkills.includes("animals") || cur.skills.length >= 6 || cur.r15.appearance >= 70;
    if (vigilant) {
      cur = withR15(cur, { scamsSeen: cur.r15.scamsSeen + 1 });
      note("A doorstep artist tried the short-change blessing on you in the market crowd — and met the version of the Warden who counts change and watches hands. They withdrew with professional respect. The harbor's petty crime is a tax on the distracted; today you were not taxable.");
    } else if (cur.gold >= 8) {
      const taken = Math.min(cur.gold, 4 + Math.floor(rand() * 7));
      cur = { ...cur, gold: cur.gold - taken };
      cur = withR15(cur, { scamsSeen: cur.r15.scamsSeen + 1 });
      cur = mood(cur, -3);
      note(`Pickpocketed in the ${cur.district} crowd — ${taken} gold, gone with the light fingers and the lighter conscience. No villain, no scheme: just the harbor's everyday crime, aimed at you for a change. Vigilance, standing, and district all price this tax. Today you paid it.`);
    }
  }

  // ---- Kids' everyday world: school, sickness, small triumphs ----
  for (const c of cur.children) {
    if (!c.alive) continue;
    const age = childAge(cur, c);
    if (age >= 5 && age < ADULT_AGE && cur.r15.schoolPaidDay >= cur.day - 14 && rand() < 0.05) {
      const triumph = rand() < 0.6;
      note(triumph
        ? `Word from the Temple school: ${c.name || "your child"} stood up in the lesson and answered a question the older children missed, and the teacher's note home is the harbor's smallest and proudest document. Schooling pays its dividends in this currency first: a child, visibly becoming.`
        : `Word from the Temple school, in the teacher's careful hand: ${c.name || "your child"} has a rival, a grievance, and a version of events. Nothing is broken and nobody is expelled. Childhood is a faction system with shorter members, and your child is learning its politics at the standard tuition of small shames.`);
    }
    if (age < 10 && rand() < 0.012) {
      note(`${c.name || "Your child"} is feverish in the small hours — the ordinary terror of every parent since the first harbor. The Infirmary's door is open and its creed is every life; children, in Vesskar, are carried there first and argued about never. By dawn the fever is a story. It will not feel like one tonight.`);
    }
  }

  // ---- Rituals: the dates the world remembers ----
  {
    const seen = new Set(cur.r15.ritualsSeen);
    const mark = (id: string, text: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      cur = withR15(cur, { ritualsSeen: [...seen] });
      note(text);
    };
    if (cur.partnerId && cur.partnerDay > 0) {
      const together = cur.day - cur.partnerDay;
      const years = Math.floor(together / 28);
      if (years >= 1 && together % 28 === 0)
        mark(`anniv_${years}`, `The harbor remembers what you nearly didn't: another turning of the year since you and ${cur.partnerName} took up together. Anniversaries are the calendar's way of asking whether the arrangement is still chosen. A gift, a feast, or a quiet hour all answer it. Silence also answers it, in the other direction.`);
    }
    // Mourning: for seven dawns after a house death, the world
    // treats you gently and prices you carefully.
    const recentDeath = cur.deaths[cur.deaths.length - 1];
    if (recentDeath && cur.day - recentDeath.day <= 7 && cur.day > recentDeath.day)
      mark(`mourn_${recentDeath.npcId}_${recentDeath.day}`, `You are in mourning — the harbor can tell, and for once it moderates itself: voices lower at your approach, creditors wait a week without being asked, and even Kasper's prices arrive wearing black. Grief has a social shape here. It lasts seven dawns in public, and as long as it lasts in fact.`);
  }

  // ---- Mood's slow weather: kindness and cruelty settle in ----
  {
    // A house with fed, schooled children and a tended hearth mends
    // mood quietly; a deemed-evil or hunted life corrodes it.
    let drift = 0;
    if (cur.r15.hunger < 50) drift += 1;
    if (cur.partnerId && cur.day - cur.lastHomeDay <= 2) drift += 1;
    if (cur.heat >= 65 || cur.r12.deemedEvil) drift -= 2;
    if (cur.r15.ill) drift -= 1;
    if (drift !== 0) cur = mood(cur, drift);
    if (cur.r15.mood <= -60 && rand() < 0.4)
      note("Your mood is at the harbor's floor: everything costs more attention than it should, and rooms feel rigged. This is not a curse — it is arithmetic. Food, sleep, a bath, a kindness done or received, an hour at a hobby: the levers are small, daily, and real. The Everyday panel holds all of them.");
  }

  // ---- Workplace texture: reputations compound ----
  // (Reputation itself is earned in doWork; here, a long absence
  // cools a workplace's memory of you.)
  if (cur.day % 7 === 0) {
    const rep: Record<string, number> = {};
    let changed = false;
    for (const [k, v] of Object.entries(cur.r15.workRep)) {
      const cooled = Math.max(0, v - 2);
      rep[k] = cooled;
      if (cooled !== v) changed = true;
    }
    if (changed) cur = withR15(cur, { workRep: rep });
  }

  return { state: cur, notes };
}

/** What the freeform judge must know about the everyday weather:
 *  mood, hunger, illness, drink, the season, and the grown class
 *  book — synergies and evolutions included. */
export function round15ContextLine(s: GameState): string {
  const parts: string[] = [];
  const season = seasonOf(s.day);
  parts.push(`It is ${season.name} in Vesskar (${season.text}).`);
  if (s.r15.mood <= -40) parts.push("The Warden's mood is low and visible — dialogue lands heavier, kindnesses register deeper, and slights cut further than they should.");
  else if (s.r15.mood >= 50) parts.push("The Warden is in rare good spirits — rooms warm faster, and folk forgive the Warden's edges more easily today.");
  if (s.r15.hunger >= 70) parts.push("The Warden is hungry, and it shows in every negotiation.");
  if (s.r15.ill) parts.push(`The Warden is carrying ${MINOR_ILLS[s.r15.ill]?.name ?? "a minor illness"} — energy and patience are taxed until it passes or is treated.`);
  if (s.r15.drunk >= 40) parts.push("The Warden is drunk — brave, honest, and priced accordingly by everyone watching.");
  if (s.r15.appearance <= 25) parts.push("The Warden looks neglected — first impressions suffer before a word is spoken.");
  else if (s.r15.appearance >= 75) parts.push("The Warden is turned out immaculately — doors and prices both soften a degree before a word is spoken.");
  const ev = EVOLUTIONS.find((e) => e.id === s.r15.evolution);
  if (ev) parts.push(`The Warden has evolved into ${ev.name} — the harbor treats the title as fact, not flattery.`);
  const syn = activeSynergies(s).map((x) => x.name);
  if (syn.length > 0) parts.push(`Named synergies ride with this Warden: ${syn.join(", ")} — scenes should honor what those combinations mean.`);
  if (s.r15.boat) parts.push("The Warden owns a boat and arrives by their own water when it matters.");
  return parts.join(" ");
}
