// Round thirty-two — HUNGER & HEARTH.
//
// Five systems, braided into the harbor's existing bones rather
// than bolted on beside them:
//
//  1. NEEDS. Hunger already lives in the everyday book (round
//     fifteen: r15.hunger, 0..100, 100 = starving, +22 every dawn).
//     This round gives it teeth and a table: named bands with a
//     printed percentage price on the rolls it touches, real FOOD
//     as an inventory class (three tiers, bought at Kasper's like
//     everything else, made by the Warden's own food businesses,
//     and perishable on a clock you can read in your pack), meals
//     eaten from the pack, and a starving body that sleeps badly,
//     mends slowly, and — sustained — dies into the same death and
//     heir continuity as any other death in Vesskar.
//  2. SCAVENGING. Every district keeps searchable places, named in
//     its own voice. One search costs one pace of the day (the
//     panel's act runs the same clock as a decision). Loot runs
//     through the existing paths — food into the larder, medicine
//     and goods into the pack, coin into the purse, cargo into the
//     cargo book, and the odd small detail into the round-six book
//     of 650, source note and all. Risks are printed BEFORE the
//     search, as percentages, house style.
//  3. THE COMPANION. One slot. The harbor dog (round twelve's pet,
//     taken walking) or Wick, a stair-kid of the Veil Steps who is
//     nobody's cast and nobody's property — recruited by shared
//     meals, never bought. They feel, in because-clauses; they
//     hunger, and are fed from the same larder; they help, in
//     numbers you can see; and they can leave, or be lost.
//  4. TRAVEL ENCOUNTERS. The road between districts has its own
//     deck — about one move in three on the normal setting, gated
//     behind the same pending-moment law that gates every other
//     interruption, and personal in a shared world: a Warden's
//     road never touches another Warden's state.
//  5. THE IRON WARDEN. A bargain sworn at creation: death is
//     final for THIS Warden. The grave is kept in the ledger book
//     (SaveData.ironTombstones); no earlier save of that Warden —
//     in any ledger, or carried in by a code — opens again. The
//     heir still inherits everything the inheritance law gives;
//     the city still remembers. Before the handoff, the run gets
//     its summary and its epitaph.

import {
addJournal,
applyEffects,
calendarOn,
levelFromXp,
tideNow,
type CompanionState,
type GameState,
type IronTombstone,
} from "./types";
import { ITEMS, districtById, itemById, weatherDef, type ItemDef } from "./systems";
import { pickDetail } from "./round6";
import { pushNews } from "./round8";
import { seasonOf } from "./round15";

export type R32Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R32Result => ({ state, note });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const withR32 = (s: GameState, patch: Partial<GameState["r32"]>): GameState => ({
  ...s,
  r32: { ...s.r32, ...patch },
});
export { withR32 };

const withHunger = (s: GameState, hunger: number): GameState => ({
  ...s,
  r15: { ...s.r15, hunger: clamp(hunger, 0, 100) },
});
const withMood = (s: GameState, d: number): GameState => ({
  ...s,
  r15: { ...s.r15, mood: clamp(s.r15.mood + d, -100, 100) },
});

// ============================================================
// 1. NEEDS — bands, the printed price, eating, freshness
// ============================================================

export interface HungerBand {
  id: "content" | "peckish" | "hungry" | "ravenous" | "starving";
  name: string;
  /** The percentage price hunger takes off the rolls it touches —
   *  printed on the roll line wherever it is charged. */
  penaltyPct: number;
  text: string;
}

export const HUNGER_BANDS: HungerBand[] = [
  { id: "content", name: "Content", penaltyPct: 0, text: "Fed and steady. The body is not part of today's argument." },
  { id: "peckish", name: "Peckish", penaltyPct: 5, text: "A edge of hunger — noticeable at the edges of hard work." },
  { id: "hungry", name: "Hungry", penaltyPct: 10, text: "Properly hungry: hands a touch slower, temper a touch shorter." },
  { id: "ravenous", name: "Ravenous", penaltyPct: 20, text: "Hunger is driving now. Work, words, and aim all pay for it." },
  { id: "starving", name: "Starving", penaltyPct: 30, text: "The body is spending itself. Sleep won't mend this, and dawns at this band take health." },
];

export function hungerBandOf(hunger: number): HungerBand {
  if (hunger >= 90) return HUNGER_BANDS[4]!;
  if (hunger >= 70) return HUNGER_BANDS[3]!;
  if (hunger >= 50) return HUNGER_BANDS[2]!;
  if (hunger >= 25) return HUNGER_BANDS[1]!;
  return HUNGER_BANDS[0]!;
}

export const hungerBand = (s: GameState): HungerBand => hungerBandOf(s.r15.hunger);

/** The printed price, as a positive percentage (0 when fed). Every
 *  roll hunger touches states this number on its own line. */
export const hungerPenaltyPct = (s: GameState): number => hungerBand(s).penaltyPct;

/** One decision's worth of appetite — the pace of the day made
 *  flesh. Called by the game's tick, alongside fatigue. */
export function hungerTick(s: GameState): GameState {
  if (s.r15.hunger >= 100) return s;
  return withHunger(s, s.r15.hunger + 3);
}

/** All food items in the harbor's book, cheapest first. */
export const FOOD_ITEMS: ItemDef[] = ITEMS.filter((i) => i.food);

/** Food the Warden actually carries, best keeping first. */
export function carriedFood(s: GameState): { item: ItemDef; qty: number }[] {
  return FOOD_ITEMS
    .map((item) => ({ item, qty: s.inventory[item.id] ?? 0 }))
    .filter((f) => f.qty > 0);
}

/** Dawn on which the carried stack of a food spoils (0 = keeps
 *  forever or none carried). Unstamped stacks read as fresh: their
 *  full keeping time from today. */
export function foodSpoilDay(s: GameState, itemId: string): number {
  const item = itemById(itemId);
  if (!item?.food || item.food.spoilDays <= 0) return 0;
  if ((s.inventory[itemId] ?? 0) <= 0) return 0;
  const stamped = s.r32.foodExpiry[itemId];
  return stamped && stamped > 0 ? stamped : s.day + item.food.spoilDays;
}

/** Days of keeping left on the carried stack (Infinity = keeps). */
export function foodDaysLeft(s: GameState, itemId: string): number {
  const spoil = foodSpoilDay(s, itemId);
  return spoil === 0 ? Number.POSITIVE_INFINITY : spoil - s.day;
}

/** Record food coming into the Warden's hands: a perishable stack
 *  is stamped with the dawn it will spoil. Fresher food resets the
 *  stamp — the stack is eaten oldest-first in the fiction, and the
 *  book keeps the kind reading. */
export function stampFood(s: GameState, itemId: string, qty = 1): GameState {
  const item = itemById(itemId);
  if (!item?.food || item.food.spoilDays <= 0 || qty <= 0) return s;
  const spoil = s.day + item.food.spoilDays;
  const cur = s.r32.foodExpiry[itemId] ?? 0;
  return withR32(s, {
    foodExpiry: { ...s.r32.foodExpiry, [itemId]: Math.max(cur, spoil) },
  });
}

/** The larder gains food through the ordinary inventory path, with
 *  the freshness stamp laid on top. */
export function gainFood(s: GameState, itemId: string, qty = 1): GameState {
  const withItem: GameState = {
    ...s,
    inventory: { ...s.inventory, [itemId]: (s.inventory[itemId] ?? 0) + qty },
  };
  return stampFood(withItem, itemId, qty);
}

function dropOneFood(s: GameState, itemId: string): GameState {
  const inventory = { ...s.inventory };
  const qty = (inventory[itemId] ?? 0) - 1;
  if (qty <= 0) delete inventory[itemId];
  else inventory[itemId] = qty;
  let cur: GameState = { ...s, inventory };
  if (qty <= 0 && cur.r32.foodExpiry[itemId]) {
    const foodExpiry = { ...cur.r32.foodExpiry };
    delete foodExpiry[itemId];
    cur = withR32(cur, { foodExpiry });
  }
  return cur;
}

/** Eat one carried food: hunger answered by its tier, mood by its
 *  quality. The note says what the meal did, in numbers. */
export function eatFood(s: GameState, itemId: string): R32Result {
  const item = itemById(itemId);
  if (!item?.food) return done(s, "That is not food, whatever the harbor claims.");
  if ((s.inventory[itemId] ?? 0) <= 0) return done(s, `No ${item.name.toLowerCase()} in the pack. The larder is a promise you have to keep stocked.`);
  const before = hungerBand(s);
  let cur = dropOneFood(s, itemId);
  cur = withHunger(cur, cur.r15.hunger - item.food.fill);
  if (item.food.mood !== 0) cur = withMood(cur, item.food.mood);
  cur = { ...cur, r15: { ...cur.r15, lastMealDay: cur.day } };
  cur = withR32(cur, { mealsEaten: cur.r32.mealsEaten + 1 });
  const after = hungerBand(cur);
  return done(
    cur,
    `You eat the ${item.name.toLowerCase()} — hunger answered by ${item.food.fill} (${before.name} → ${after.name})${item.food.mood > 0 ? `, and the quality of it lifts the mood (+${item.food.mood})` : ""}. A Warden is a body before they are a legend, and this body has been seen to.`,
  );
}

/** The best meal in the pack for an empty stomach: the most
 *  filling thing carried, freshness breaking ties. */
export function bestFoodId(s: GameState): string | null {
  const carried = carriedFood(s);
  if (carried.length === 0) return null;
  const sorted = [...carried].sort((a, b) => {
    const fill = (b.item.food?.fill ?? 0) - (a.item.food?.fill ?? 0);
    if (fill !== 0) return fill;
    return foodDaysLeft(s, a.item.id) - foodDaysLeft(s, b.item.id);
  });
  return sorted[0]!.item.id;
}

/** Quick-eat: the affordance that rides beside the rest actions —
 *  one tap, the best meal in the pack, no panel-diving. */
export function quickEat(s: GameState): R32Result {
  const id = bestFoodId(s);
  if (!id) return done(s, "Nothing edible in the pack. Kasper's stalls, a district's leavings, or your own tavern's kitchen — the harbor feeds those who go looking.");
  return eatFood(s, id);
}

// ============================================================
// 2. SCAVENGING — the searchable city
// ============================================================

export interface ScavengeSpot {
  id: string;
  district: string;
  name: string;
  text: string;
  /** Loot leanings: food / medicine / goods / coin / cargo. */
  lean: "food" | "medicine" | "goods" | "coin" | "cargo";
  /** The flats and wrecks answer to the tide: storm weather washes
   *  more up, and winter everywhere is leaner. */
  tidal?: boolean;
}

export const SCAVENGE_SPOTS: ScavengeSpot[] = [
  { id: "gulls_sister", district: "docks", name: "The wreck of the Gull's Sister", text: "A coaster that died on the harbor mouth two winters ago, picked cleaner every tide — and still giving up secrets to anyone willing to get wet.", lean: "goods", tidal: true },
  { id: "tide_flats", district: "docks", name: "The tide flats at low water", text: "Mud, gulls, and whatever the harbor dropped and forgot it owned. The tide giveth on a schedule and taketh away on the same one.", lean: "food", tidal: true },
  { id: "chandlery", district: "market", name: "The abandoned chandlery on Lantern Lane", text: "Shut since its keeper's debts outran his candles. Shelves, dust, and the stock nobody came back for.", lean: "goods" },
  { id: "refuse_heaps", district: "market", name: "The refuse heaps behind the stalls", text: "What the Market Quarter throws away would feed and furnish a poorer city. Some of it still can.", lean: "food" },
  { id: "bell_yard", district: "temple", name: "The founders' scrap yard", text: "Bell-metal offcuts, cracked molds, and two hundred years of the Temple's honorable rubbish.", lean: "goods" },
  { id: "alms_leavings", district: "temple", name: "The offerings overflow behind the Temple", text: "More bread, cloth, and coin than the alms-boxes hold, stored where the Temple keeps its overflow — and its blind spots.", lean: "food" },
  { id: "burned_house", district: "ledger_row", name: "The burned counting-house on Seal Street", text: "Fire took the roof and the Ledger took the debt; what's left is ash, strongboxes, and paper that may still be worth something to somebody.", lean: "coin" },
  { id: "debtors_leavings", district: "ledger_row", name: "The debtors' leavings at the Row's edge", text: "What fleeing debtors couldn't carry: the Row's bailiffs took the best of it years ago. Years ago is not the same as all of it.", lean: "goods" },
  { id: "cache_stair", district: "veil", name: "The smugglers' cache-stair", text: "A stair that serves three addresses and answers to none. Things get hidden here by people in a hurry, and hurries get forgotten.", lean: "cargo" },
  { id: "blind_tenement", district: "veil", name: "The blind tenement's empty rooms", text: "Rooms let by the week and left by the night. What remains is what running looks like, afterward.", lean: "coin" },
  { id: "drowned_chapel", district: "drowned", name: "The drowned chapel of St. Swithin's", text: "A chapel the tide uses twice a day: pews in black water at the flood, and at low water a floor of mud, candles, and whatever the congregation of the drowned has left in the offering shell. Sef Auric holds his sales elsewhere out of respect. Almost everyone's respect runs the same way here.", lean: "goods", tidal: true },
  { id: "sunken_market", district: "drowned", name: "The sunken market arcades", text: "The old market that the sea took in one night and has been returning in installments ever since: stalls in the mud, strongboxes in the silt, and cargo the harbor wrote off a generation ago, still down there, still somebody's.", lean: "cargo", tidal: true },
];

export const spotById = (id: string): ScavengeSpot | undefined =>
  SCAVENGE_SPOTS.find((x) => x.id === id);

export const spotsForDistrict = (district: string): ScavengeSpot[] =>
  SCAVENGE_SPOTS.filter((x) => x.district === district);

/** A spot stands fresh until searched; the dawn resets the city. */
export const spotFresh = (s: GameState, spotId: string): boolean =>
  (s.r32.spots[spotId] ?? 0) < s.day;

export interface SpotRisks {
  findPct: number; // chance the search turns up something worth carrying
  injuryPct: number; // chance the place bites back physically
  watchPct: number; // chance the Watch notices (heat follows)
  ambushPct: number; // chance something with intentions is waiting
  detailPct: number; // chance of noticing one of the harbor's small details
  hungerPct: number; // the printed hunger price on the finding roll
}

/** The odds of a search, computed BEFORE anyone commits and printed
 *  on the panel — the house rule: no hidden dice. Weather and
 *  season bend the yields through the existing sky: storm tides
 *  wash more onto the flats; winter makes every district leaner. */
export function spotRisks(s: GameState, spot: ScavengeSpot): SpotRisks {
  const season = seasonOf(s.day);
  const weather = weatherDef(s.weather);
  let find = 72;
  if (season.id === "winter") find -= 14;
  if (spot.tidal && s.weather === "storm") find += 12;
  if (spot.tidal && s.weather === "rain") find += 5;
  // Version 38: tidal spots roll the printed tide percentage and
  // the calendar's, exactly as the Tide Bell prints them.
  if (spot.tidal) find += tideNow(s).scavengePct + (calendarOn(s.day)?.scavengePct ?? 0);
  if (weather.id === "fog") find -= 4;
  const comp = s.r32.companion;
  if (comp?.kind === "kid") find += 10; // Wick knows every heap and stair
  if (comp?.kind === "dog") find += 4; // a nose is a nose
  const hungerPct = hungerPenaltyPct(s);
  find = clamp(find - hungerPct, 20, 95);
  let ambush = 5 + Math.round((districtById(spot.district)?.danger ?? 0.05) * 40);
  if (s.phase === 3) ambush += 4; // searching at night
  if (spot.tidal && calendarOn(s.day)?.id === "storm_week") ambush += 3; // rich and dangerous, as printed
  if (comp?.kind === "dog" && s.r24.dogWith) ambush = Math.max(1, Math.round(ambush / 2)); // warned is halved
  return {
    findPct: find,
    injuryPct: spot.district === "docks" ? 12 : spot.district === "veil" ? 10 : 8,
    watchPct: s.district === "ledger_row" || spot.district === "ledger_row" ? 20 : spot.district === "temple" ? 8 : 14,
    ambushPct: ambush,
    detailPct: comp?.kind === "dog" ? 12 : 8,
    hungerPct,
  };
}

const MEDICINE_POOL = ["harbor_tonic", "fever_bark", "surgeons_kit"];
const GOODS_FOOD: Record<ScavengeSpot["lean"], string[]> = {
  food: ["dock_bread", "fresh_fish", "smoked_fish", "dock_bread"],
  medicine: ["fever_bark", "dock_bread", "smoked_fish"],
  goods: ["dock_bread", "smoked_fish", "fresh_fish"],
  coin: ["dock_bread", "fresh_fish"],
  cargo: ["smoked_fish", "dock_bread"],
};

/** Search one place. Costs one pace of the day — the caller runs
 *  the clock; this function settles what the place gives and what
 *  it takes. Every roll that matters prints its percentage. */
export function searchSpot(s: GameState, spotId: string, rand: () => number = Math.random): R32Result {
  const spot = spotById(spotId);
  if (!spot) return done(s, "No such place is searched in Vesskar.");
  if (s.district !== spot.district)
    return done(s, `That place is in ${districtById(spot.district)?.name ?? "another district"} — your feet have to be there before your hands can be.`);
  if (!spotFresh(s, spotId))
    return done(s, "Picked over for today — by you, thoroughly. The dawn resets the city's leavings; come back tomorrow.");
  const risks = spotRisks(s, spot);
  let cur = withR32(s, {
    spots: { ...s.r32.spots, [spotId]: s.day },
    scavengeCount: s.r32.scavengeCount + 1,
  });
  const comp = cur.r32.companion;
  const lines: string[] = [];

  // The ambush walks first, if it walks at all.
  if (rand() * 100 < risks.ambushPct) {
    if (comp?.kind === "dog" && cur.r24.dogWith) {
      // The dog earns its keep: warned, the Warden chooses the terms.
      const hurt = 6 + Math.floor(rand() * 6);
      cur = applyEffects(cur, { health: -hurt }).state;
      lines.push(
        `${comp.name} goes rigid a breath before the shadow in the lee of it moves — warned, you meet it standing instead of bent. It costs you blood anyway (−${hurt} Health, ambush ${risks.ambushPct}% — halved by a dog's warning, and still not free), and whatever the place held is scattered in the scuffle. The heap keeps its secrets today.`,
      );
      return done(cur, lines.join(" "));
    }
    const hurt = 10 + Math.floor(rand() * 10);
    const coinLost = Math.min(cur.gold, 4 + Math.floor(rand() * 8));
    cur = applyEffects(cur, { health: -hurt, gold: -coinLost }).state;
    lines.push(
      `Ambush (${risks.ambushPct}% — it was waiting, and you were bent over somebody else's leavings). Hands, a short argument conducted in the harbor's oldest language, and you come out of it breathing and poorer: −${hurt} Health${coinLost > 0 ? `, −${coinLost} gold` : ""}. The place is done with you for today.`,
    );
    return done(cur, lines.join(" "));
  }

  // The Watch has eyes, and some districts have more of them.
  if (rand() * 100 < risks.watchPct) {
    cur = applyEffects(cur, { heat: 6 }).state;
    lines.push(
      `A Watch patrol turns the corner mid-search (attention ${risks.watchPct}%) — nothing illegal in an open heap, but the Warden of Vesskar elbow-deep in refuse is a picture that gets described at the morning briefing. Wanted heat +6.`,
    );
  }

  // The finding roll — hunger's price printed on the line.
  const findRoll = rand() * 100;
  if (findRoll >= risks.findPct) {
    if (rand() * 100 < risks.injuryPct) {
      cur = applyEffects(cur, { health: -5, injury: "gashed_leg" }).state;
      lines.push(
        `Nothing worth carrying (finding roll ${Math.round(findRoll)} against ${risks.findPct}%${risks.hungerPct > 0 ? `, hunger's −${risks.hungerPct}% already charged` : ""}) — and the place takes a parting fee: a rusted edge opens your leg (injury ${risks.injuryPct}%). A gashed leg, and empty hands. Some days the city charges for the lesson.`,
      );
    } else {
      lines.push(
        `Nothing worth carrying (finding roll ${Math.round(findRoll)} against ${risks.findPct}%${risks.hungerPct > 0 ? `, hunger's −${risks.hungerPct}% already charged` : ""}). Dust, gull-opinions, and the knowledge that the dawn resets the city's leavings.`,
      );
    }
    return done(cur, lines.join(" "));
  }

  // Found. The lean of the place decides the shape of it.
  const season = seasonOf(cur.day);
  const lean = spot.lean;
  const found: string[] = [];
  if (lean === "medicine" && rand() < 0.45) {
    const med = MEDICINE_POOL[Math.floor(rand() * MEDICINE_POOL.length)]!;
    cur = { ...cur, inventory: { ...cur.inventory, [med]: (cur.inventory[med] ?? 0) + 1 } };
    found.push(`a ${itemById(med)?.name.toLowerCase() ?? "remedy"}, intact`);
  } else if (lean === "cargo" && rand() < 0.5) {
    const goods = ["grain_crate", "salt_crate", "lamp_oil", "iron_fittings"] as const;
    const g = goods[Math.floor(rand() * goods.length)]!;
    cur = { ...cur, cargo: { ...cur.cargo, [g]: (cur.cargo[g] ?? 0) + 1 } };
    found.push("a crate worth a fence's attention (into your cargo book)");
  } else if (lean === "coin" || rand() < 0.3) {
    const coin = (season.id === "winter" ? 3 : 5) + Math.floor(rand() * 9);
    cur = applyEffects(cur, { gold: coin }).state;
    found.push(`${coin} gold in small, deniable coin`);
  }
  // Food rides most leans — the harbor's leavings are edible first.
  const foodPool = GOODS_FOOD[lean];
  const foodId = foodPool[Math.floor(rand() * foodPool.length)]!;
  const foodQty = spot.tidal && cur.weather === "storm" ? 2 : 1;
  cur = gainFood(cur, foodId, foodQty);
  found.push(`${foodQty > 1 ? `${foodQty} × ` : ""}${itemById(foodId)?.name.toLowerCase() ?? "food"} for the larder`);
  lines.push(
    `The search pays (finding roll ${Math.round(findRoll)} against ${risks.findPct}%${risks.hungerPct > 0 ? `, hunger's −${risks.hungerPct}% already charged` : ""}): ${found.join("; ")}.`,
  );

  // The small detail, through the same door as every other one:
  // picked contextually, recorded with its source, counted in the
  // Codex book of 650.
  if (rand() * 100 < risks.detailPct) {
    const d = pickDetail(cur, "street", rand());
    if (d && !cur.detailsFound.includes(d.id)) {
      cur = { ...cur, detailsFound: [...cur.detailsFound, d.id] };
      lines.push(
        `And a small thing, noticed in the searching (${risks.detailPct}%): ${d.text} [Noticed while scavenging — ${spot.name}, ${districtById(spot.district)?.name ?? ""}, day ${cur.day}.]`,
      );
    }
  }

  // Even a paying search can bite.
  if (rand() * 100 < risks.injuryPct) {
    cur = applyEffects(cur, { health: -4 }).state;
    lines.push(`It costs a little blood anyway (−4 Health, injury risk ${risks.injuryPct}%): the harbor's leavings are sharp where they're honest.`);
  }
  return done(cur, lines.join(" "));
}

// ============================================================
// 3. THE COMPANION — one slot, felt stances, shared larder
// ============================================================

export const KID_NAME = "Wick";

/** How a companion's stance reads, in the feeling-bubble language:
 *  a felt word, never a friend/foe label. */
export function companionFeeling(stance: number): string {
  if (stance >= 70) return "Devoted";
  if (stance >= 40) return "Warm";
  if (stance >= 15) return "Warming";
  if (stance > -15) return "Watching you, undecided";
  if (stance > -40) return "Cooling";
  if (stance > -70) return "Wary of you";
  return "Done with you";
}

function stanceMove(
  s: GameState,
  delta: number,
  why: string,
): GameState {
  const comp = s.r32.companion;
  if (!comp) return s;
  return withR32(s, {
    companion: {
      ...comp,
      stance: clamp(comp.stance + delta, -100, 100),
      lastWhy: why,
    },
  });
}

/** The dog's road in: the harbor dog is round twelve's pet — fed,
 *  named, and kept at the hearth already. Taking the dog as your
 *  companion is a choice made in the open: from today, it walks
 *  with you in earnest (and its hunger is your book to keep). */
export function recruitDog(s: GameState): R32Result {
  if (s.r32.companion) return done(s, "One companion walks with you already. The slot is a heart, not a roster — it holds one.");
  if (s.r12.petKind !== "dog") return done(s, "No dog keeps your hearth. The harbor's strays are adopted through the Harbor Life panel — a dog there first, a companion after.");
  const name = s.r12.petName || "Biscuit";
  const stance = clamp(Math.round((s.r12.petLoyalty - 50) * 1.2), -100, 100);
  let cur = withR32(s, {
    companion: {
      kind: "dog",
      name,
      stance,
      hunger: 30,
      lastWhy: "you took them in off the harbor's stones and kept feeding them after the novelty wore off",
      metDay: s.day,
      fedDay: 0,
      neglectDays: 0,
      warnedDay: 0,
      eventsSeen: [],
    },
  });
  cur = { ...cur, r24: { ...cur.r24, dogWith: true } };
  cur = addJournal(cur, "A dog, walking with me",
    `${name} walks with me now in earnest — not a pet at the hearth but a companion on the road, with a companion's hunger and a companion's opinions. The harbor notices a Warden with a dog. It prices us as a pair.`);
  return done(cur, `${name} falls in at your heel like the arrangement was always obvious — because you fed them, named them, and kept them, long before today. From here the dog walks as your companion: their hunger is in your book, their nose is on your searches, and their warning is on your road.`);
}

/** Wick's road in starts with a shared meal — the kid is nobody's
 *  purchase. Each kindness is remembered; the panel shows the
 *  count, and at two, the ask can be made. */
export function shareWithKid(s: GameState, itemId: string): R32Result {
  if (!s.r32.kidMet) return done(s, "No stair-kid has crossed your path yet. The Veil Steps and the market's back stairs are his country — roads have a way of introducing people.");
  if (s.r32.companion?.kind === "kid") return done(s, "Wick walks with you already — feed him from the companion's own section, where his hunger is kept.");
  const item = itemById(itemId);
  if (!item?.food) return done(s, "Wick eats food. Whatever else the harbor trades in, the kid's trust is not minted from it.");
  if ((s.inventory[itemId] ?? 0) <= 0) return done(s, `No ${item.name.toLowerCase()} to share.`);
  let cur = dropOneFood(s, itemId);
  const fine = item.food.tier === "fine";
  cur = withR32(cur, { kidHelped: cur.r32.kidHelped + (fine ? 2 : 1) });
  const note = fine
    ? `You set a counting-house delicacy in front of a kid who eats standing, out of bins, watching doors — and you watch him decide whether the world has actually changed or is playing a trick. He eats it like evidence. It counts double in his book, and his book is the whole of him. (Kindnesses remembered: ${cur.r32.kidHelped}.)`
    : `You share the ${item.name.toLowerCase()} without ceremony — half the harbor's diplomacy is exactly this, done at knee height. Wick eats the way the hungry do: completely, and with both eyes on you. (Kindnesses remembered: ${cur.r32.kidHelped}.)`;
  if (cur.r32.kidHelped >= 2) {
    return done(cur, `${note} He has watched you long enough now. The ask can be made — walk with me, Wick — from the companion's section.`);
  }
  return done(cur, note);
}

/** The ask itself. Wick chooses — a kid who has been fed twice and
 *  watched you work is making a judgment, not accepting a wage. */
export function recruitKid(s: GameState): R32Result {
  if (s.r32.companion) return done(s, "One companion walks with you already. The slot is a heart, not a roster — it holds one.");
  if (!s.r32.kidMet) return done(s, "You haven't met the stair-kid yet.");
  if (s.r32.kidHelped < 2) return done(s, `Not yet. Wick has been helped ${s.r32.kidHelped} time${s.r32.kidHelped === 1 ? "" : "s"} — a street kid's trust is built in meals, not moments. Share food with him (twice) and the ask becomes one he can answer.`);
  let cur = withR32(s, {
    companion: {
      kind: "kid",
      name: KID_NAME,
      stance: 25,
      hunger: 35,
      lastWhy: "you fed him when you owed him nothing, twice, and never once made it a performance",
      metDay: s.day,
      fedDay: 0,
      neglectDays: 0,
      warnedDay: 0,
      eventsSeen: [],
    },
  });
  cur = addJournal(cur, "The kid, walking with me",
    "Wick walks with me now — the Veil Steps' own stair-kid, who knows every heap, cache, and blind corner in the lower city, and whose hunger is in my book from today. He chose it. That is the whole of the contract, and I intend to deserve it.");
  return done(cur, "Wick considers the question the way he considers everything: from the side, ready to run. Then he shrugs — the whole philosophy of the Veil Steps in one shoulder — and falls in three paces behind you, where he can watch your back and the street at once. 'I know where everything is,' he says. 'Everything people lost. Everything people hid.' He is, you will learn, not exaggerating.");
}

/** Feed the companion from the same larder the Warden eats from.
 *  A companion fed while the Warden goes hungry remembers it the
 *  way the harbor remembers debts — completely. */
export function feedCompanion(s: GameState, itemId: string): R32Result {
  const comp = s.r32.companion;
  if (!comp) return done(s, "No companion walks with you to feed.");
  const item = itemById(itemId);
  if (!item?.food) return done(s, "Companions eat food — the same larder, the same tiers.");
  if ((s.inventory[itemId] ?? 0) <= 0) return done(s, `No ${item.name.toLowerCase()} in the pack.`);
  let cur = dropOneFood(s, itemId);
  const wardenHungry = cur.r15.hunger >= 70;
  const fill = comp.kind === "dog" ? Math.round(item.food.fill * 0.8) : item.food.fill;
  const newHunger = clamp(comp.hunger - fill, 0, 100);
  cur = withR32(cur, {
    companion: { ...comp, hunger: newHunger, fedDay: cur.day, neglectDays: 0 },
  });
  let why = `you fed them the ${item.name.toLowerCase()} from your own pack, on an ordinary day, without being asked`;
  let delta = 4 + (item.food.tier === "fine" ? 6 : item.food.tier === "mid" ? 2 : 0);
  if (wardenHungry) {
    delta += 8;
    why = `you shared your ${item.name.toLowerCase()} when you barely had enough — your own hunger was at ${Math.round(cur.r15.hunger)} and the food went to them anyway`;
  }
  cur = stanceMove(cur, delta, why);
  if (comp.kind === "dog") {
    cur = { ...cur, r12: { ...cur.r12, petLoyalty: clamp(cur.r12.petLoyalty + 4, 0, 100) } };
  }
  return done(cur, `You feed ${comp.name} the ${item.name.toLowerCase()} — their hunger eases (${Math.round(comp.hunger)} → ${Math.round(newHunger)}), and the feeding is received the way such things are: completely, and filed under evidence. ${companionFeeling(cur.r32.companion!.stance)} — because ${why}.`);
}

/** Parting ways is a door that swings both ways: a companion let go
 *  kindly remembers it kindly; the harbor hears about both kinds. */
export function dismissCompanion(s: GameState): R32Result {
  const comp = s.r32.companion;
  if (!comp) return done(s, "No companion walks with you.");
  let cur = withR32(s, { companion: null });
  if (comp.kind === "dog") {
    cur = { ...cur, r24: { ...cur.r24, dogWith: false } };
    cur = addJournal(cur, "The dog stays home",
      `${comp.name} keeps the hearth from today — a pet again, not a companion of the road. The distinction is mine, not theirs; they were gracious about it in the way of dogs, which is to say entirely, and it shamed me a little.`);
    cur = {
      ...cur,
      chronicle: [...cur.chronicle, { chapter: 0, sceneTitle: "† The hearth, kept", freeform: false, action: `${comp.name} the dog`, outcome: `The Warden's companion of ${Math.max(1, cur.day - comp.metDay)} days stays at the hearth — parted kindly, fed, and remembered.` }].slice(-300),
    };
    return done(cur, `${comp.name} is let off the road with a full bowl and no ceremony — the hearth is theirs again, and the parting is kind. The dog's stance toward you cools a little for the demotion and warms for the kindness of it; the harbor calls that a wash, and so does the dog.`);
  }
  const cold = comp.stance >= 40;
  cur = addJournal(cur, "Wick, let go",
    cold
      ? "I let Wick go today, fed and with coin pressed on him he pretended not to count. He walked backward three steps, watching my face for the trick, and finding none, looked almost disappointed. Trust is a strange wound to leave clean."
      : "Wick is gone from my side by my word. He took it the way he takes weather. The Steps will have him back by nightfall; they always do.");
  cur = {
    ...cur,
    chronicle: [...cur.chronicle, { chapter: 0, sceneTitle: "† A parting on the Steps", freeform: false, action: "Wick, dismissed", outcome: `The stair-kid walked with the Warden ${Math.max(1, cur.day - comp.metDay)} days and was let go ${cold ? "kindly, and fed" : "without ceremony"}. The Veil Steps took him back the way they take everything: without comment.` }].slice(-300),
  };
  return done(cur, cold
    ? "You part kindly: a meal, coin he pretends not to count, and no lies about why. Wick watches your face for the trick, doesn't find it, and goes — but the Steps will remember that this Warden lets go gently, and so will he."
    : "You part without ceremony, and Wick takes it like weather. A companion dismissed cold is a story the lower city tells itself about you — stances among the street's own will carry it further than your voice can follow.");
}

/** The companion leaves of their own will — the end of a road the
 *  dawn has been writing for days. Chronicle, press, and journal
 *  all carry it; close-circle stances ripple where it makes sense. */
function companionLeaves(s: GameState, reason: "neglect" | "horror"): GameState {
  const comp = s.r32.companion;
  if (!comp) return s;
  let cur = withR32(s, { companion: null });
  if (comp.kind === "dog") {
    cur = { ...cur, r24: { ...cur.r24, dogWith: false } };
    cur = { ...cur, r12: { ...cur.r12, petLoyalty: clamp(cur.r12.petLoyalty - 30, 0, 100) } };
  }
  const days = Math.max(1, cur.day - comp.metDay);
  const text = reason === "neglect"
    ? `${comp.name} is gone. Not stolen, not dead — gone, the way the unfed leave: quietly, on a morning like other mornings, toward a door that feeds them. ${days} days they walked with the Warden; the last of them, they walked hungry. The harbor has noticed, and the harbor's noticing is never only about the dog.`
    : `${comp.name} has seen the last thing they were willing to see at your side. No argument, no scene — just an absence where a companion stood, and a harbor that will tell the story with your name in it.`;
  cur = {
    ...cur,
    chronicle: [...cur.chronicle, { chapter: 0, sceneTitle: "† A companion, gone", freeform: false, action: comp.name, outcome: text }].slice(-300),
  };
  cur = pushNews(cur,
    reason === "neglect" ? "THE WARDEN'S COMPANION, GONE HUNGRY" : "A COMPANION WALKS AWAY FROM THE WARDEN",
    text, "plain", "harbor");
  cur = addJournal(cur, "An empty place at my side", text);
  // The close circle feels it: allies who walked beside them both
  // cool toward a Warden who lets a companion go hungry or horrified.
  if (cur.allies.length > 0) {
    cur = applyEffects(cur, {
      loyalty: Object.fromEntries(cur.allies.map((a) => [a, -4])) as Partial<Record<string, number>>,
    }).state;
  }
  return cur;
}

// ============================================================
// 4. TRAVEL ENCOUNTERS — the road's own deck
// ============================================================

export interface TravelChoice {
  id: string;
  label: string;
  detail: string;
  /** When set, the choice rolls; the percentage is printed before
   *  and after, house style. */
  rollPct?: (s: GameState) => number;
  rollLabel?: string;
  resolve: (s: GameState, rand: () => number) => R32Result;
}

export interface TravelEncounter {
  id: string;
  title: string;
  body: (s: GameState) => string;
  choices: TravelChoice[];
}

const pctLine = (label: string, pct: number, roll: number, extra = "") =>
  `${label} — ${pct}% (rolled ${Math.round(roll)}${extra})`;

export const TRAVEL_ENCOUNTERS: TravelEncounter[] = [
  {
    id: "road_beggar",
    title: "The beggar at the halfway stair",
    body: () => "Halfway between districts, where the stairs narrow, an old woman sits with a bowl and the patience of geology. She does not beg, exactly. The bowl begs; she merely holds it the way the harbor holds a grudge — professionally, and without malice.",
    choices: [
      {
        id: "give_food",
        label: "Give her food from your pack",
        detail: "The best of what you carry, if you carry any.",
        resolve: (s) => {
          const id = bestFoodId(s);
          if (!id) return done(s, "Your pack holds nothing edible to give. She reads the empty gesture kindly anyway — the bowl has seen every kind of poverty, including the Warden's.");
          let cur = dropOneFood(s, id);
          cur = applyEffects(cur, { karma: 4, reputation: 1 }).state;
          if (cur.r32.companion?.kind === "kid") cur = stanceMove(cur, 5, "you gave your food away to a beggar on the road, and Wick watched you do it like it was ordinary");
          return done(cur, `You give her the ${itemById(id)?.name.toLowerCase()} — not the worst of your pack, the best of it, and she knows the difference the way the poor always know it. Karma +4, and the halfway stair will remember the Warden who stops.`);
        },
      },
      {
        id: "give_coin",
        label: "Give her coin (3 gold)",
        detail: "Coin spends anywhere. Hunger respects that.",
        resolve: (s) => {
          if (s.gold < 3) return done(s, "Three gold is more than the purse currently admits. The bowl accepts the apology with more grace than most creditors.");
          let cur = applyEffects(s, { gold: -3, karma: 3 }).state;
          return done(cur, "Three gold in the bowl — a day's food, at harbor prices, and she nods like a judge confirming a sentence she agrees with. Karma +3.");
        },
      },
      {
        id: "pass",
        label: "Walk on",
        detail: "The bowl is not your book to balance.",
        resolve: (s) => {
          let cur = applyEffects(s, { karma: -1 }).state;
          if (cur.r32.companion?.kind === "kid") cur = stanceMove(cur, -5, "you walked past the beggar's bowl without slowing, and Wick — who has sat behind bowls like that — noticed exactly how you did it");
          return done(cur, "You walk on. The bowl stays. So does the memory of your boots not slowing — yours, hers, and anyone's who was watching from the stairs.");
        },
      },
    ],
  },
  {
    id: "road_patrol",
    title: "A patrol stop",
    body: (s) => `Two Watch constables step out of a doorway with the unhurried confidence of men who have already decided the conversation matters. "Warden. Routine." Nothing the Watch does at ${s.heat >= 40 ? "your current heat" : "any heat"} is routine, and all three of you know it.`,
    choices: [
      {
        id: "talk",
        label: "Talk your way clean",
        detail: "Standing, courtesy, and a short memory for their questions.",
        rollLabel: "Talking clean",
        rollPct: (s) => clamp(55 + Math.round(s.reputation / 4) - Math.round(s.heat / 3) - hungerPenaltyPct(s), 10, 95),
        resolve: (s, rand) => {
          const pct = clamp(55 + Math.round(s.reputation / 4) - Math.round(s.heat / 3) - hungerPenaltyPct(s), 10, 95);
          const roll = rand() * 100;
          if (roll < pct) {
            const cur = applyEffects(s, { heat: -4, factions: { watch: 1 } }).state;
            return done(cur, `${pctLine("Talking clean", pct, roll, hungerPenaltyPct(s) > 0 ? `, hunger's −${hungerPenaltyPct(s)}% already charged` : "")}: names, courtesies, a shared joke about the rain that isn't falling — and the stop becomes a conversation, and the conversation becomes nothing. Heat −4.`);
          }
          const cur = applyEffects(s, { heat: 5 }).state;
          return done(cur, `${pctLine("Talking clean", pct, roll, hungerPenaltyPct(s) > 0 ? `, hunger's −${hungerPenaltyPct(s)}% already charged` : "")}: something in your answers files itself wrong, and the senior constable writes your name in the small book with the air of a man planting a flag. Heat +5.`);
        },
      },
      {
        id: "show_seal",
        label: "Show the seal and keep walking",
        detail: "Rank has its uses. So does its price.",
        resolve: (s) => {
          const cur = applyEffects(s, { heat: -2, factions: { watch: -2 }, reputation: 1 }).state;
          return done(cur, "The seal comes out and the questions go back in their pockets — but the younger one's face keeps the shape of being dismissed, and the Watch's mess will hear the shape described tonight. Heat −2, Watch standing −2. Authority spent is authority noticed.");
        },
      },
      {
        id: "run",
        label: "Slip away down the side stair",
        detail: "Undignified. Sometimes effective.",
        rollLabel: "Slipping away",
        rollPct: (s) => clamp(50 + Math.round((s.power - 20) / 2) - hungerPenaltyPct(s), 10, 90),
        resolve: (s, rand) => {
          const pct = clamp(50 + Math.round((s.power - 20) / 2) - hungerPenaltyPct(s), 10, 90);
          const roll = rand() * 100;
          if (roll < pct) return done(s, `${pctLine("Slipping away", pct, roll)}: a stair, a laundry line, a doorway that has hidden better people than you — and the patrol is describing an empty street to itself. Gone, and only slightly out of breath.`);
          const cur = applyEffects(s, { heat: 8, health: -4 }).state;
          return done(cur, `${pctLine("Slipping away", pct, roll)}: the side stair is watched too — of course it is — and the short chase costs you skin, dignity, and standing in the book. Heat +8, Health −4.`);
        },
      },
    ],
  },
  {
    id: "road_wreck",
    title: "Washed up on the shore road",
    body: () => "The shore road passes the harbor mouth, and the tide has left a gift with splinters: a wrecked skiff, half-buried, its lockers stove in — and not yet picked over, which in Vesskar means it landed within the hour.",
    choices: [
      {
        id: "pick",
        label: "Pick through it now",
        detail: "Ten minutes bent over somebody else's misfortune, harbor rules.",
        rollLabel: "Picking the wreck",
        rollPct: (s) => clamp(65 - hungerPenaltyPct(s), 20, 90),
        resolve: (s, rand) => {
          const pct = clamp(65 - hungerPenaltyPct(s), 20, 90);
          const roll = rand() * 100;
          if (roll < pct) {
            let cur = gainFood(s, rand() < 0.5 ? "smoked_fish" : "fresh_fish", 1);
            const coin = 3 + Math.floor(rand() * 6);
            cur = applyEffects(cur, { gold: coin }).state;
            return done(cur, `${pctLine("Picking the wreck", pct, roll)}: oilskin-wrapped food still good, and a purse in the stern locker with ${coin} gold in it — a dead sailor's shore money, or a live one's savings. The harbor's law of flotsam is finders, and the harbor is watching you follow it.`);
          }
          const cur = applyEffects(s, { health: -3 }).state;
          return done(cur, `${pctLine("Picking the wreck", pct, roll)}: splinters, wet rope, a locker full of somebody's ruined letters — and a nail through the boot leather for your trouble (Health −3). The tide keeps its gift.`);
        },
      },
      {
        id: "report",
        label: "Report it to the dock crews",
        detail: "Flotsam reported is flotsam shared — and remembered.",
        resolve: (s) => {
          const cur = applyEffects(s, { factions: { docks: 3 }, karma: 2 }).state;
          return done(cur, "You report the wreck at the crane rows, and crews move on it within the hour with the efficiency of men who have split a hundred such gifts. Your share is smaller than a picker's. Your name, on the dock crews' book, is larger. Dock Crews +3, Karma +2.");
        },
      },
      {
        id: "leave",
        label: "Leave it to the tide",
        detail: "Not every gift is yours to open.",
        resolve: (s) => done(s, "You leave the skiff to the gulls and the next walker. The tide will finish what it started, and the harbor's account of you stays exactly where it was — which, some days, is the whole profit."),
      },
    ],
  },
  {
    id: "road_stranger",
    title: "A stranger with an offer",
    body: () => "A well-kept man falls into step beside you with the ease of long practice. 'A parcel,' he says, 'carried across two districts, unopened, unasked-about. Twenty gold, and the carrying is all.' He shows you the parcel the way a cardsharp shows you the deck: enough to believe, never enough to know.",
    choices: [
      {
        id: "carry",
        label: "Carry it (earn 20 gold)",
        detail: "Unopened. Unasked-about. Those are the whole terms, and the whole risk.",
        rollLabel: "The parcel's nature",
        rollPct: () => 45,
        resolve: (s, rand) => {
          const roll = rand() * 100;
          if (roll < 45) {
            const cur = applyEffects(s, { gold: 20 }).state;
            return done(cur, `${pctLine("The parcel's nature", 45, roll)}: love letters, it turns out — three years of them, to a spouse who believes the writer dead. You are paid in full and in silence, and the silence feels heavier than the parcel did. +20 gold.`);
          }
          const cur = applyEffects(s, { gold: 20, heat: 10, karma: -4 }).state;
          return done(cur, `${pctLine("The parcel's nature", 45, roll)}: whatever it was, it was the kind of thing the Watch stops people for — and a constable's notebook now holds a description of its carrier. +20 gold, Heat +10, Karma −4. The stranger, of course, is unfindable.`);
        },
      },
      {
        id: "refuse",
        label: "Refuse, politely and finally",
        detail: "Some doors you don't open earn you more than the ones you do.",
        resolve: (s) => {
          const cur = applyEffects(s, { karma: 1 }).state;
          return done(cur, "You refuse with the courtesy the harbor reserves for armed offers, and he accepts it with the same — two professionals, parting. Somewhere in the Ledger's book, a line about your judgment gets a tick in a column you will never see. Karma +1.");
        },
      },
      {
        id: "seize",
        label: "Take the parcel and open it yourself",
        detail: "Ruthless, informative, and the kind of story that travels.",
        resolve: (s, rand) => {
          const take = 8 + Math.floor(rand() * 10);
          let cur = applyEffects(s, { gold: take, karma: -6, reputation: -2, heat: 4 }).state;
          cur = { ...cur, flags: cur.flags.includes("parcel_seized") ? cur.flags : [...cur.flags, "parcel_seized"] };
          return done(cur, `The parcel holds coin and fever-bark worth ${take} gold, and the well-kept man's face as you open it is worth a page in somebody's book all by itself. +${take} gold, Karma −6, Reputation −2, Heat +4. The harbor will hear a version of this. Versions multiply.`);
        },
      },
    ],
  },
  {
    id: "road_runner",
    title: "A faction runner, out of breath",
    body: (s) => `A runner in Guild colors cuts across your road at a dead sprint, a sealed message-tube on her back — and checks, hard, at the sight of the Warden's seal. "They're saying the ${s.r32.travelDest ? districtById(s.r32.travelDest)?.name ?? "far side" : "far side"} road is watched today," she manages. "Thought you'd want to know. Thought somebody should." Then she's gone, and the information sits there, unpaid for and unverifiable.`,
    choices: [
      {
        id: "tip",
        label: "Tip her for the warning (2 gold)",
        detail: "Information bought is information that keeps coming.",
        resolve: (s) => {
          if (s.gold < 2) return done(s, "The purse says no, and she reads it in your face and shrugs — runners are paid in shrugs half their lives. The warning stands either way, for what it's worth.");
          const cur = applyEffects(s, { gold: -2, factions: { guild: 2 }, heat: -3 }).state;
          return done(cur, "Two gold, and her route bends yours: a watched road avoided by a stair nobody watches. Heat −3, Guild +2 — and somewhere a runner now describes the Warden as one who pays for warnings. That description is worth more than the coin.");
        },
      },
      {
        id: "detain",
        label: "Detain her and read the tube",
        detail: "The Guild will hear of it. So will everyone else, eventually.",
        resolve: (s, rand) => {
          const coin = 4 + Math.floor(rand() * 8);
          const cur = applyEffects(s, { factions: { guild: -5 }, karma: -3, gold: coin }).state;
          return done(cur, `The tube holds a Guild payment schedule — names, routes, and ${coin} gold worth of somebody's leverage, which you keep. Guild −5, Karma −3. She walks away memorizing your face with a professional's care. Runners run both ways.`);
        },
      },
      {
        id: "thank",
        label: "Thank her and take the long road",
        detail: "Free information, taken at face value and at a price in time.",
        resolve: (s) => {
          const cur = applyEffects(s, { heat: -2, fatigue: 4 }).state;
          return done(cur, "You take the long road — forty minutes of stairs the Watch has never heard of — and arrive unwatched and footsore. Heat −2, Fatigue +4. Prudence is a cost like any other; today it was cheap.");
        },
      },
    ],
  },
  {
    id: "road_weather",
    title: "The weather turns on the road",
    body: (s) => `The sky over the harbor makes a decision all at once — ${weatherDef(s.weather).name.toLowerCase()} thickening into something with intent. The road ahead runs exposed along the wall, and the clouds are done negotiating.`,
    choices: [
      {
        id: "push",
        label: "Push through it",
        detail: "Soaked, possibly worse. Arrived, certainly.",
        rollLabel: "Weathering it",
        rollPct: (s) => clamp(60 + Math.round(s.power / 5) - hungerPenaltyPct(s), 15, 92),
        resolve: (s, rand) => {
          const pct = clamp(60 + Math.round(s.power / 5) - hungerPenaltyPct(s), 15, 92);
          const roll = rand() * 100;
          if (roll < pct) return done(s, `${pctLine("Weathering it", pct, roll)}: you lean into it the way the wall itself does, and come through wet to the bone and entirely unbowed. The harbor respects a Warden the weather can't schedule.`);
          const cur = applyEffects(s, { health: -6, fatigue: 6 }).state;
          return done(cur, `${pctLine("Weathering it", pct, roll)}: the wall road in a blow is a negotiation you lose by inches — a fall caught badly, a soaking that gets into the chest. Health −6, Fatigue +6. The weather keeps the change.`);
        },
      },
      {
        id: "shelter",
        label: "Shelter in a doorway and share it",
        detail: "Doorways in a storm are the harbor's true parliament.",
        resolve: (s, rand) => {
          if (s.r32.companion?.kind === "dog") {
            const cur = stanceMove(s, 3, "you sheltered from the storm in a doorway and gave them the dry side of it without thinking");
            return done(cur, "The doorway is already occupied — by you, a shutter-seller, and your dog, who takes the dry side of the doorway because you give it without thinking. The storm spends itself on the wall. Some shelter is architecture. Some is arithmetic of exactly this kind.");
          }
          const coin = rand() < 0.4 ? 2 + Math.floor(rand() * 4) : 0;
          let cur = s;
          if (coin > 0) cur = applyEffects(cur, { gold: coin }).state;
          cur = withMood(cur, 2);
          return done(cur, `The doorway fills as the storm peaks: a shutter-seller, two porters, and the Warden of Vesskar, sharing a meter of dry like citizens. Talk happens — the real kind, the doorway kind${coin > 0 ? ` — and a porter's debt to a shutter-seller changes hands through you, with ${coin} gold of thanks for the brokering` : ""}. Mood +2. The storm spends itself on the wall instead.`);
        },
      },
    ],
  },
  {
    id: "road_kid",
    title: "The kid on the stairs",
    body: () => "On the back stairs, a kid of maybe eleven is eating something out of a twist of paper with the total concentration of a priest at a private altar. He clocks the seal, clocks your face, and makes the calculation every street kid in Vesskar makes fifty times a day: run, brazen, or bet. He bets. 'You're the Warden,' he says, like it's a weather report. 'I'm Wick. This is my stair.'",
    choices: [
      {
        id: "share",
        label: "Sit, and share a meal on his stair",
        detail: "His country, his rules: you eat sitting down.",
        resolve: (s) => {
          const id = bestFoodId(s);
          if (!id) return done(s, "Your pack is empty of food, and Wick reads that the way he reads everything: completely. 'Come back fed, Warden,' he says, not unkindly. 'People talk different fed.' The introduction is made, at least — his name, his stair, his terms.");
          let cur = dropOneFood(s, id);
          cur = withR32(cur, { kidHelped: cur.r32.kidHelped + 1, kidMet: true });
          cur = applyEffects(cur, { karma: 2 }).state;
          return done(cur, `You sit on Wick's stair and share the ${itemById(id)?.name.toLowerCase()}, and for ten minutes the Warden of Vesskar is a person eating lunch at knee height while a street kid delivers the lower city's entire political situation between bites. He knows where everything is. He is deciding, bite by bite, what you are. (Kindnesses remembered: ${cur.r32.kidHelped} — at two, the ask can be made from the Hearth panel.)`);
        },
      },
      {
        id: "coin",
        label: "Give him coin and move on (3 gold)",
        detail: "Faster than a meal. He can tell the difference.",
        resolve: (s) => {
          if (s.gold < 3) return done(s, "The purse is emptier than the gesture. Wick shrugs — the Steps' whole philosophy in one shoulder — and the moment passes like weather.");
          let cur = applyEffects(s, { gold: -3, karma: 1 }).state;
          cur = withR32(cur, { kidMet: true });
          return done(cur, "Three gold, accepted with a nod that prices the gesture exactly: kind, quick, and not the same as sitting down. Wick pockets it and keeps his stair. 'Coin's coin,' he says. 'Meals are information.' The introduction is made, on his terms.");
        },
      },
      {
        id: "move",
        label: "'Your stair,' you agree, and move on",
        detail: "Respect, of a kind. He files it under data.",
        resolve: (s) => {
          const cur = withR32(s, { kidMet: true });
          return done(cur, "'My stair,' Wick agrees, with enormous dignity, and lets the Warden of Vesskar pass through his country unmolested and uncharmed. The introduction is made. What grows from it is, as ever, up to you.");
        },
      },
    ],
  },
  {
    id: "road_bell",
    title: "The bell, heard wrong",
    body: () => "Halfway across, the great bell speaks — and stops, mid-note, in a way bells are not supposed to stop. The whole road halts with it: porters frozen mid-lift, a constable with his hand still raised. In the silence, everyone on the road looks at everyone else, doing the harbor's oldest arithmetic: omen, accident, or message?",
    choices: [
      {
        id: "steady",
        label: "Steady the road — 'Bells stick. Hands unstick them. Walk on.'",
        detail: "A Warden's calm, spent publicly, is a currency.",
        resolve: (s) => {
          const cur = applyEffects(s, { reputation: 2, factions: { temple: 1 } }).state;
          return done(cur, "Your voice does what it is for: the road exhales, the porters lift, the constable lowers his hand like a man setting down a thought. By dusk the story is that the Warden wasn't rattled — and in Vesskar, the story is most of the fact. Reputation +2.");
        },
      },
      {
        id: "listen",
        label: "Stand and listen to the silence with them",
        detail: "Some moments a Warden should witness, not manage.",
        resolve: (s) => {
          let cur = withMood(s, 2);
          cur = applyEffects(cur, { karma: 1 }).state;
          return done(cur, "You stand in the halted road and let the silence be what it is — a harbor holding its breath — and when the bell finds its note again, something in the crowd has settled that managing would only have scattered. Mood +2, Karma +1. Witness is also a governing act.");
        },
      },
      {
        id: "hurry",
        label: "Use the frozen moment — hurry on unwatched",
        detail: "Every eye is on the tower. Yours don't have to be.",
        resolve: (s) => {
          const cur = applyEffects(s, { heat: -3, karma: -2 }).state;
          return done(cur, "While the road watches the tower, the Warden is simply elsewhere — three streets gained unwatched, a tail (if there was one) left holding an empty corner. Heat −3. It feels like stealing from a church. It also works, which is its own kind of theology. Karma −2.");
        },
      },
    ],
  },
];

export const travelEncounterById = (id: string): TravelEncounter | undefined =>
  TRAVEL_ENCOUNTERS.find((e) => e.id === id);

/** Deal a road encounter for this move. The kid's introduction only
 *  deals until Wick is met; everything else can repeat on its own
 *  long cooldown of the road's memory. */
export function pickTravelEncounter(s: GameState, rand: () => number = Math.random): TravelEncounter | null {
  const pool = TRAVEL_ENCOUNTERS.filter((e) => e.id !== "road_kid" || !s.r32.kidMet);
  if (pool.length === 0) return null;
  return pool[Math.floor(rand() * pool.length)] ?? null;
}

/** Resolve one choice of the waiting encounter. The encounter is
 *  personal: nothing here writes to any shared book. */
export function resolveTravelChoice(
  s: GameState,
  choiceId: string,
  rand: () => number = Math.random,
): R32Result {
  const enc = travelEncounterById(s.r32.pendingTravel);
  if (!enc) return done(withR32(s, { pendingTravel: "" }), "The road moment has passed — whatever it was, the city has already forgotten it, and so, mostly, have you.");
  const choice = enc.choices.find((c) => c.id === choiceId);
  let cur = withR32(s, { pendingTravel: "", encountersSeen: s.r32.encountersSeen + 1 });
  if (!choice) return done(cur, "You let the moment pass and take the road as it comes.");
  const res = choice.resolve(cur, rand);
  return { state: res.state, note: `— ${enc.title} — ${res.note}` };
}

/** The chance a given move deals an encounter, from the player's
 *  own setting: off 0, rare ~1 in 6, normal ~1 in 3. */
export function travelEncounterChance(setting: "off" | "rare" | "normal"): number {
  return setting === "off" ? 0 : setting === "rare" ? 1 / 6 : 1 / 3;
}

// ============================================================
// 5. THE IRON WARDEN — the bargain, the grave, the epitaph
// ============================================================

/** The key a Warden's grave is cut under: name, class, past, and
 *  harbor seed — the identity a save code carries with it, so an
 *  exported Iron Warden is the same Warden on any ledger. */
export function ironWardenKey(s: GameState): string {
  return [
    (s.wardenName || "The Unnamed Warden").trim().toLowerCase(),
    s.playerClass ?? "",
    s.past ?? "",
    s.seed ?? "",
    String(s.generation ?? 1),
  ].join("|");
}

/** The grave check, run at every door a pre-death save could walk
 *  back through (import, chiefly — the ledger's own copy is closed
 *  by the death itself). Returns the reason loading is refused, or
 *  null when the road is open. Normal Wardens are never checked. */
export function ironLoadBlock(
  tombstones: IronTombstone[],
  run: GameState,
): string | null {
  if (!run.r32?.iron) return null;
  const key = ironWardenKey(run);
  const grave = tombstones.find((t) => t.key === key);
  if (!grave) return null;
  return `${grave.name} was an Iron Warden, and died on day ${grave.day}. The bargain was sworn at creation and the harbor keeps it: no save from before that death opens again. ${grave.epitaph} The heir inherits the world — the dead do not get it back.`;
}

/** How the city recorded them: an epitaph drawn from the public
 *  record — karma as the streets read it, reputation as the Crier
 *  printed it, and the press book's own weight. */
export function ironEpitaph(s: GameState): string {
  const name = s.wardenName || "The Unnamed Warden";
  const press = s.r20?.pressBook?.length ?? 0;
  if (s.karma >= 50 && s.reputation >= 60)
    return `The harbor lit candles for ${name} and meant it — a Warden the streets claimed as their own, mourned in doorways that had never owed them anything.`;
  if (s.karma <= -50 && s.reputation >= 50)
    return `${name} is spoken of the way weather is spoken of: with respect, with relief that it has passed, and without a single candle wasted on pretending otherwise.`;
  if (s.karma <= -50)
    return `The Crier printed ${name}'s death in the small column, where the harbor puts the news it is not sorry about. The Steps claimed the rest of the story.`;
  if (s.reputation >= 70)
    return `Every paper in the harbor ran ${name}'s name above the fold — a Warden the city argued about in life and agreed about, briefly and completely, in death.`;
  if (press >= 6)
    return `The papers had followed ${name} for seasons; the last edition wrote the ending the way the harbor had already decided it went.`;
  if (s.karma >= 25)
    return `${name} died as they lived — better than the harbor expected, and remembered kindly in the specific, unglamorous way that actually lasts.`;
  return `${name} is remembered the harbor's plain way: a Warden who held the seal, walked the districts, and left the book open for whoever takes it up next.`;
}

/** The end-of-run summary's facts: days survived, the level the
 *  Long Climb recorded, the deeds the city remembers (honors and
 *  chronicle), and the shape of the life in numbers. */
export function ironSummary(s: GameState): {
  days: number;
  level: number;
  decisions: number;
  chronicleCount: number;
  deeds: string[];
  epitaph: string;
} {
  const deeds = [...s.chronicle]
    .slice(-40)
    .filter((c) => c.sceneTitle && !c.sceneTitle.startsWith("†") || c.freeform)
    .slice(-5)
    .map((c) => c.action || c.sceneTitle);
  return {
    days: s.day,
    level: levelFromXp(s.r30?.xp ?? 0),
    decisions: s.decisions,
    chronicleCount: s.chronicle.length,
    deeds: deeds.length > 0 ? deeds : ["A quiet life, by Vesskar's measure — the chronicle is short and the harbor is still deciding what it meant."],
    epitaph: ironEpitaph(s),
  };
}

// ============================================================
// The dawn — Hunger & Hearth settles with the rest of the city
// ============================================================

export function processDawn32(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  const notes: string[] = [];
  const note = (t: string) => notes.push(t);
  let cur = s;

  // ---- Freshness stamps reconcile: food that arrived since the
  // last dawn (market, gifts, the road) gets its spoiling day. ----
  {
    const foodExpiry = { ...cur.r32.foodExpiry };
    let changed = false;
    for (const f of FOOD_ITEMS) {
      if ((cur.inventory[f.id] ?? 0) <= 0) {
        if (foodExpiry[f.id]) { delete foodExpiry[f.id]; changed = true; }
        continue;
      }
      if (f.food && f.food.spoilDays > 0 && !foodExpiry[f.id]) {
        foodExpiry[f.id] = cur.day + f.food.spoilDays;
        changed = true;
      }
    }
    if (changed) cur = withR32(cur, { foodExpiry });
  }

  // ---- Spoilage: what the dawn finds past its keeping is lost,
  // and the dawn BEFORE it goes, the Warden is warned. ----
  for (const f of FOOD_ITEMS) {
    if (!f.food || f.food.spoilDays <= 0) continue;
    const qty = cur.inventory[f.id] ?? 0;
    if (qty <= 0) continue;
    const spoilDay = cur.r32.foodExpiry[f.id] ?? 0;
    if (spoilDay > 0 && cur.day > spoilDay) {
      const inventory = { ...cur.inventory };
      delete inventory[f.id];
      const foodExpiry = { ...cur.r32.foodExpiry };
      delete foodExpiry[f.id];
      cur = withR32({ ...cur, inventory }, { foodExpiry });
      note(`The ${f.name.toLowerCase()} has gone past keeping — ${qty} lost to the dawn. Perishables keep their appointments whether the Warden keeps theirs or not; the pack smells of the lesson.`);
    } else if (spoilDay === cur.day) {
      note(`The ${f.name.toLowerCase()} spoils by tomorrow's dawn — eat it, feed it to your companion, or sell it today, or the harbor's gulls inherit it.`);
    }
  }

  // ---- The starving body collects. Sleep does not mend it (the
  // sleep panel's own arithmetic halves its healing at the low
  // bands); sustained Starving takes health at dawn, and a body
  // spent to nothing dies the harbor's oldest death — into the
  // same death screen, memorial, and heir choice as any other. ----
  {
    const band = hungerBand(cur);
    if (band.id === "starving") {
      const days = cur.r32.starveDays + 1;
      cur = withR32(cur, { starveDays: days });
      cur = withMood(cur, -4);
      const hurt = Math.min(6 + days * 2, 16);
      cur = applyEffects(cur, { health: -hurt }).state;
      note(`Starving, day ${days}: the body spends what it has left (−${hurt} Health, mood dragged down). ${days >= 2 ? "This is no longer a warning. Bodies end this way in Vesskar — quietly, and then all at once." : "Eat. Anything. The harbor is full of food for anyone still standing."}`);
      if (cur.health <= 0) {
        cur = {
          ...cur,
          health: 0,
          flags: cur.flags.includes("starved_death") ? cur.flags : [...cur.flags, "starved_death"],
          worldNotes: [...cur.worldNotes, "The Warden starved — in a harbor full of food, which is the part the harbor will never stop repeating."].slice(-40),
        };
        cur = {
          ...cur,
          chronicle: [...cur.chronicle, { chapter: 0, sceneTitle: "† Death by hunger", freeform: false, action: "The oldest death", outcome: `The Warden's body gave out on day ${cur.day} after ${days} dawn${days === 1 ? "" : "s"} at the starving band. No blade, no enemy — an empty table, kept empty too long.` }].slice(-300),
        };
      }
    } else {
      if (cur.r32.starveDays > 0) cur = withR32(cur, { starveDays: 0 });
      if (band.id === "ravenous") {
        cur = withMood(cur, -3);
        note("Ravenous at dawn: the mood takes the tax before the day does. A real meal — not a crust — is the whole of the medicine.");
      }
    }
  }

  // ---- The Warden's own food businesses stock the larder. A
  // tavern's kitchen sends up stew; a shipping concern's crews
  // share the smoke-house's output. What a business makes, its
  // owner eats first — that was always the point of owning one. ----
  for (const b of cur.businesses) {
    if (b.trade === "tavern" && (cur.inventory["tavern_stew"] ?? 0) < 3 && rand() < 0.6) {
      cur = gainFood(cur, "tavern_stew", 1);
      note(`Your tavern's kitchen sends up a sealed pot of stew for the owner's table — the larder gains, and no coin changes hands. Owning the means of dinner has its privileges.`);
    } else if (b.trade === "shipping" && rand() < 0.35) {
      cur = gainFood(cur, "smoked_fish", 1);
      note("Your shipping crews share the smoke-house's run with the owner: a smoked fish joins the larder, harbor etiquette being what it is.");
    }
  }

  // ---- The companion's dawn: hunger, neglect, loyalty moments,
  // and the roads out. ----
  {
    const comp = cur.r32.companion;
    if (comp) {
      let c: CompanionState = { ...comp, hunger: clamp(comp.hunger + 30, 0, 100) };
      let next = withR32(cur, { companion: c });
      // Fed yesterday or today is kept; hungry and unfed accrues.
      const fedRecently = c.fedDay >= cur.day - 1;
      if (c.hunger >= 70 && !fedRecently) {
        c = { ...c, neglectDays: c.neglectDays + 1 };
        next = withR32(next, { companion: c });
        if (c.neglectDays === 1) {
          note(`${c.name} is hungry — properly hungry, the way that shows in how a companion watches your hands at meals. Their hunger is in the Hearth panel, and the larder is shared: feed them before it becomes the story.`);
        } else if (c.neglectDays === 2 && c.warnedDay < cur.day) {
          c = { ...c, warnedDay: cur.day };
          next = withR32(next, { companion: c });
          note(`${c.name} has gone two dawns hungry at your side. This is the warning, and it is the only one the road gives: one more dawn of it and they will make their own arrangements.`);
        } else if (c.neglectDays >= 3) {
          next = companionLeaves(next, "neglect");
          note(`It happened the way it was always going to: quietly, at dawn. (See the chronicle — the harbor is already telling it.)`);
          cur = next;
          // Skip the rest of the companion's dawn; they are gone.
          return finishDawn(cur, notes);
        }
      } else if (c.neglectDays > 0) {
        c = { ...c, neglectDays: 0 };
        next = withR32(next, { companion: c });
      }
      // Horror: a companion who watches cruelty accumulate makes
      // their own arithmetic. One warning, then the road out.
      if (cur.karma <= -55 && c.warnedDay < cur.day && !c.eventsSeen.includes("horror_warned")) {
        c = { ...c, warnedDay: cur.day, eventsSeen: [...c.eventsSeen, "horror_warned"] };
        next = withR32(next, { companion: c });
        note(c.kind === "kid"
          ? "Wick has started flinching at things you do — not the violence; the bookkeeping after it. A kid from the Steps has seen plenty of both, and his judgment of you is being revised in a direction he hasn't said aloud yet."
          : `${c.name} has begun keeping a distance at the scenes of your worse work — an animal's clean arithmetic about what a person is. It is a warning, delivered the only way they can.`);
      } else if (cur.karma <= -75 && c.eventsSeen.includes("horror_warned")) {
        next = companionLeaves(next, "horror");
        note("The warning was given, in their way. The leaving is given in the same way: without negotiation.");
        cur = next;
        return finishDawn(cur, notes);
      }
      // Loyalty moments — small, earned, and remembered in the
      // because-book.
      if (!c.eventsSeen.includes("fed_fine") && c.fedDay >= cur.day - 1 && c.stance >= 30) {
        // (fed-fine is recorded at feeding time; this slot is for dawns)
      }
      if (c.fedDay >= cur.day - 1 && c.hunger < 40 && !c.eventsSeen.includes("kept_well")) {
        c = { ...c, eventsSeen: [...c.eventsSeen, "kept_well"] };
        next = withR32(next, { companion: c });
        next = stanceMove(next, 3, "you keep them fed without making a ledger of it — care, routinized, which is the kind that counts");
        note(c.kind === "dog"
          ? `${c.name} sleeps the sleep of the reliably fed, one ear on the door and the other on you. It is a small dawn, and it is made of them.`
          : `Wick eats breakfast like a person with a future — unhurried, both hands on the bowl. Whatever the Steps taught him about mornings, your table is reteaching it.`);
        next = withR32(next, { companionEvents: next.r32.companionEvents + 1 });
      }
      // Wick's keep: the kid's knowledge pays in small coin and
      // found food, some dawns — the benefit, in the open.
      if (c.kind === "kid" && c.stance >= 10 && rand() < 0.3) {
        const coin = 1 + Math.floor(rand() * 3);
        next = applyEffects(next, { gold: coin }).state;
        note(`Wick is back before you've finished waking, with ${coin} gold and the expression of a cat presenting a bird: 'Fell off a stall. I caught it.' The street pays its own, in its own coin.`);
      }
      // The dog's book syncs with the hearth's: one animal, one loyalty.
      if (c.kind === "dog") {
        const pet = Math.round((c.stance + 100) / 2);
        next = { ...next, r12: { ...next.r12, petLoyalty: clamp(Math.round((next.r12.petLoyalty + pet) / 2), 0, 100) } };
      }
      cur = next;
    }
  }

  return finishDawn(cur, notes);
}

function finishDawn(cur: GameState, notes: string[]): { state: GameState; notes: string[] } {
  return { state: cur, notes };
}

/** What the freeform judge must know about Hunger & Hearth: the
 *  band and its printed price, the companion at the Warden's side,
 *  and the Iron bargain if it was sworn. */
export function round32ContextLine(s: GameState): string {
  const parts: string[] = [];
  const band = hungerBand(s);
  if (band.id !== "content")
    parts.push(`The Warden is ${band.name.toLowerCase()} (hunger ${Math.round(s.r15.hunger)}/100) — work, words, and rolls pay hunger's −${band.penaltyPct}% until they eat.`);
  const comp = s.r32.companion;
  if (comp)
    parts.push(`${comp.name} (${comp.kind === "dog" ? "the harbor dog" : "a street kid of the Veil Steps"}) walks as the Warden's companion — ${companionFeeling(comp.stance).toLowerCase()} toward them, because ${comp.lastWhy}. Scenes should treat the companion as present, hungry at ${Math.round(comp.hunger)}/100, and their own person — never the Warden's property or tool.`);
  else if (s.r32.kidMet)
    parts.push("Wick, a stair-kid of the Veil Steps, has crossed the Warden's path and is deciding what they are; shared meals are how that decision gets made.");
  if (s.r32.iron)
    parts.push("This Warden swore the Iron bargain: death, when it comes, is final for them — no earlier save of this Warden will open again, though their heir inherits the world whole.");
  return parts.join(" ");
}
