// Round six: the strangers, the trade, the wages, the gambles, the
// language, and the six hundred and fifty small things.
//
// Everything here is deterministic where it must be (a merchant is in
// town for a whole phase, not flickering per render) and honest about
// chance where it counts (a gamble is a gamble — the odds bend a
// little with the Warden's skills and never, ever guarantee).

import {
CAST,
hasFlag,
type GameState,
type NpcId,
} from "./types";
import { itemById, modifiers } from "./systems";
import { combatProfile, violenceTaken } from "./round10";

/** Small stable hash — same inputs, same answer, all day long. */
export function hashN(...parts: (string | number)[]): number {
  let h = 2166136261;
  const str = parts.join("|");
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// ---------------- The five mysterious merchants ----------------

export type MerchantCost =
  | { kind: "gold" }
  | { kind: "favor" } // a promise, owed, written down somewhere
  | { kind: "health"; amount: number } // years, roughly
  | { kind: "trade"; itemId: string; qty: number };

export interface MerchantStock {
  itemId: string;
  cost: MerchantCost;
}

export interface MerchantDef {
  id: string;
  name: string;
  title: string;
  /** Spoken when their stall is found. The second line only appears
   *  for a Warden who has met them before. */
  intro: string[];
  introAgain: string;
  farewell: string;
  districts: string[]; // "*" = anywhere
  phases: number[]; // PHASE_NAMES indexes
  weathers: string[] | null; // null = any weather
  minDay: number;
  chance: number; // per eligible phase, deterministic by day+phase
  stock: MerchantStock[];
}

export const MERCHANTS: MerchantDef[] = [
  {
    id: "sorrow",
    name: "Mother Sorrow",
    title: "Seller of candles for the unnamed dead",
    intro: [
      "She is sitting on the Veil Steps where no stall was this morning, in fog that seems to be keeping her company, with a tray of candles and the patience of a woman who has buried everyone she ever argued with. She looks at you the way grandmothers look at weather.",
      "\"Warden. Sit a moment. The dead don't haggle, so I do it for them.\" Her candles have no names on them. That, she explains, is the point — most of Vesskar's dead never got one written down anywhere.",
    ],
    introAgain:
      "\"Back again, Warden. The candles remember you. So do I, which is rarer.\"",
    farewell:
      "She is gone between one blink and the next, and the fog closes over the step where she sat like water over a stone.",
    districts: ["veil"],
    phases: [3],
    weathers: ["fog", "rain"],
    minDay: 2,
    chance: 0.55,
    stock: [
      { itemId: "sorrow_candle", cost: { kind: "gold" } },
      { itemId: "grave_salt", cost: { kind: "favor" } },
      { itemId: "widows_veil", cost: { kind: "gold" } },
    ],
  },
  {
    id: "lantern",
    name: "Brother Lantern",
    title: "Keeper of the drowned light",
    intro: [
      "He stands at the harbor mouth at dawn with a lantern burning green-gold under the water beside the pier — under it, lit, patient as a held breath. He hauls it up hand over hand, dripping and still burning, and sets it on the stones between you like an introduction.",
      "\"It drowned in the Fever Winter and never went out,\" he says. \"Things that survive the water come back… opinionated. I sell what it shows me. It showed me you, Warden. Twice.\"",
    ],
    introAgain:
      "\"The light burned brighter this morning,\" Brother Lantern says. \"It does that for returning weather.\"",
    farewell:
      "He lowers the lantern back into the harbor, where it sinks lit, and walks into the dawn mist whistling something with no tune in it at all.",
    districts: ["docks"],
    phases: [0],
    weathers: null,
    minDay: 1,
    chance: 0.5,
    stock: [
      { itemId: "lantern_oil", cost: { kind: "gold" } },
      { itemId: "stormglass_eye", cost: { kind: "gold" } },
      { itemId: "drowned_lantern", cost: { kind: "favor" } },
    ],
  },
  {
    id: "pell",
    name: "Master Pell, who is dead",
    title: "Late bookkeeper of the Pale Ledger, keeping late hours",
    intro: [
      "The counting-house he sits in has been locked since the Fever Winter, and the dust on the desk is undisturbed — including, you notice, under his elbows. He looks up from a ledger whose pages turn the color of weak tea as he reads, and his smile is exactly as warm as a colleague's.",
      "\"Warden. Pell. Bookkeeper, thirty years, deceased, two.\" He taps the ledger. \"Death is mostly filing, it turns out. I sell the occasional page that… fell out. My prices are in years. Roughly. Yours, I'm afraid.\"",
    ],
    introAgain:
      "\"The Warden, again. Your account grows more interesting, which in my profession is a warning.\" Pell turns a page that makes no sound.",
    farewell:
      "The counting-house is locked, dusty, and empty, and has been all night. The watchman on the corner will swear to it. He already has. Twice.",
    districts: ["ledger_row"],
    phases: [3],
    weathers: null,
    minDay: 3,
    chance: 0.45,
    stock: [
      { itemId: "ghost_ledger_page", cost: { kind: "health", amount: 8 } },
      { itemId: "coin_of_the_house", cost: { kind: "gold" } },
      { itemId: "creditors_cord", cost: { kind: "health", amount: 12 } },
    ],
  },
  {
    id: "buttons",
    name: "The Button Woman",
    title: "Mender of coats, seller of soup, auntie to the harbor",
    intro: [
      "Her stall appears between two others that swear she wasn't there at opening, smelling of soup and hot iron. She is mending a coat with one hand and stirring with the other and looking at you with the total, unimpressed attention of every auntie who ever lived.",
      "\"Buttons,\" she says. \"Soup. Mending. Everybody laughs at the stall until the winter does its arithmetic.\" She squints at your coat. \"That seam's going to go, Warden. They always go at the seam. So do people. Eat something.\"",
    ],
    introAgain:
      "\"There's my Warden. Still not eating enough. The harbor talks, and what it says is: soup.\"",
    farewell:
      "By the time you've turned away and back, the stall is a stack of crates and a smell of soup, and two stall-keepers are arguing about whether she was ever there at all.",
    districts: ["market"],
    phases: [1, 2],
    weathers: ["rain", "clear"],
    minDay: 1,
    chance: 0.55,
    stock: [
      { itemId: "aunties_soup", cost: { kind: "gold" } },
      { itemId: "button_of_state", cost: { kind: "gold" } },
      { itemId: "mended_coat", cost: { kind: "trade", itemId: "dock_meal", qty: 1 } },
    ],
  },
  {
    id: "thankyou",
    name: "Mr. Thank-You",
    title: "The ferryman's other passenger",
    intro: [
      "He is standing under an umbrella in the fog, dry in a way the fog should not permit, and he has clearly been waiting — not long, not impatiently, just certainly. He inclines his head with the careful politeness of a man who has never once been refused anything.",
      "\"Warden. Thank you for coming.\" You did not know you were coming. \"I deal in small things that were left on the boat. Everything is priced in promises. I find gold… forgettable.\" His smile thanks you for smiling back, which you haven't, yet.",
    ],
    introAgain:
      "\"Thank you,\" says Mr. Thank-You, before you've spoken, \"for exactly what you're about to do.\"",
    farewell:
      "He thanks the fog, the street, and you, in that order, and the fog — you would swear it in court — makes room for him.",
    districts: ["*"],
    phases: [3],
    weathers: ["fog"],
    minDay: 4,
    chance: 0.35,
    stock: [
      { itemId: "thank_you_note", cost: { kind: "favor" } },
      { itemId: "passengers_umbrella", cost: { kind: "favor" } },
      { itemId: "second_coin", cost: { kind: "favor" } },
    ],
  },
];

export const merchantById = (id: string) => MERCHANTS.find((m) => m.id === id);

/** Is this stranger in town, for this Warden, right now? Deterministic
 *  per day+phase so a render never flickers; a merchant who has already
 *  appeared today has moved on. */
export function merchantPresent(m: MerchantDef, s: GameState): boolean {
  if (s.day < m.minDay) return false;
  if (s.merchantSeen[m.id] === s.day) return false;
  if (!m.districts.includes("*") && !m.districts.includes(s.district)) return false;
  if (!m.phases.includes(s.phase)) return false;
  if (m.weathers && !m.weathers.includes(s.weather)) return false;
  if (s.sentence > 0 || s.arrestPending) return false;
  return hashN(m.id, s.day, s.phase) % 100 < Math.round(m.chance * 100);
}

export function presentMerchants(s: GameState): MerchantDef[] {
  return MERCHANTS.filter((m) => merchantPresent(m, s));
}

export function merchantCostText(m: MerchantDef, stock: MerchantStock, s: GameState): string {
  const item = itemById(stock.itemId);
  const price = item?.price ?? 0;
  switch (stock.cost.kind) {
    case "gold":
      return `${price} gold`;
    case "favor":
      return m.id === "thankyou"
        ? "A promise — owed to Mr. Thank-You, payable on asking"
        : "A promise — owed, and written down somewhere";
    case "health":
      return `${stock.cost.amount} Health — a year of your life, roughly`;
    case "trade":
      return `Trade: 1 × ${itemById(stock.cost.itemId)?.name ?? stock.cost.itemId} (you carry ${s.inventory[stock.cost.itemId] ?? 0})`;
  }
}

export function merchantCanPay(m: MerchantDef, stock: MerchantStock, s: GameState): boolean {
  const item = itemById(stock.itemId);
  if (!item) return false;
  if (item.gear && (s.inventory[stock.itemId] ?? 0) > 0) return false; // already owned
  switch (stock.cost.kind) {
    case "gold":
      return s.gold >= item.price;
    case "favor":
      return !hasFlag(s, `owes_${m.id}`);
    case "health":
      return s.health > stock.cost.amount + 10;
    case "trade":
      return (s.inventory[stock.cost.itemId] ?? 0) >= stock.cost.qty;
  }
}

// ---------------- Trade: cargo, routes, and faction contracts ----------------

export interface TradeGood {
  id: string;
  name: string;
  base: number; // harbor-median price per crate
  home: string; // district id where it's cheap
  rich: string; // district id where it's dear
  faction: "guild" | "watch" | "docks" | "ledger" | "temple";
  blurb: string;
}

export const TRADE_GOODS: TradeGood[] = [
  { id: "grain_crate", name: "Grain Crates", base: 14, home: "docks", rich: "market", faction: "docks", blurb: "River grain, dry and honest. The wards eat it; the Market Quarter marks it up." },
  { id: "salt_crate", name: "Salt Crates", base: 11, home: "docks", rich: "temple", faction: "temple", blurb: "Salt from the pans up-coast. Kitchens want it; the Temple's stores want it more." },
  { id: "lamp_oil", name: "Lamp Oil, Sealed", base: 16, home: "market", rich: "veil", faction: "guild", blurb: "Good oil, no water in it. The Veil Steps burn twice the harbor's share and ask nothing." },
  { id: "iron_fittings", name: "Iron Fittings", base: 22, home: "market", rich: "docks", faction: "guild", blurb: "Crane iron, hinge iron, honest weight. The crane rows pay dear when a boom is down." },
  { id: "fever_crate", name: "Fever-Bark Crates", base: 24, home: "temple", rich: "docks", faction: "temple", blurb: "Compounded bark, Temple-sealed. On the dock rows, in a fever week, it's worth its weight in promises." },
  { id: "silk_crates", name: "Silk, Crated", base: 30, home: "veil", rich: "ledger_row", faction: "ledger", blurb: "Untaxed silk moving quietly. Counting-House Row pays for beauty it can lock in a drawer." },
];

export const tradeGoodById = (id: string) => TRADE_GOODS.find((g) => g.id === id);

/** The route the harbor is hungry for right now — rotates every two
 *  days. Selling the route good in its rich district pays 40% over. */
export function routeGoodId(day: number): string {
  const g = TRADE_GOODS[Math.floor(Math.max(0, day - 1) / 2) % TRADE_GOODS.length]!;
  return g.id;
}

function dailySwing(day: number, goodId: string): number {
  return 0.85 + ((hashN("swing", day, goodId) % 36) / 100); // 0.85..1.20
}

/** What a crate costs or fetches, here, today, for this Warden: the
 *  district bends it, the good's own faction bends it, the day bends
 *  it, and the Warden's tongue (skills, gear, buffs) bends it last. */
export function cargoPrice(s: GameState, good: TradeGood, side: "buy" | "sell"): number {
  let p = good.base * dailySwing(s.day, good.id);
  // A Captain's name trades at Fen's exchange: 5% better, both ways.
  const captainCut = rankOf(s).level >= 3 ? 0.05 : 0;
  // Round twenty: headlines move markets. While a press shock on
  // this good is live, the exchange prices the news, not the goods
  // — both sides of the counter, so the iron rule below still holds.
  const shock = s.r20?.marketShock;
  const shockF = shock && shock.goodId === good.id && s.day <= shock.untilDay ? 1 + shock.pct / 100 : 1;
  if (side === "buy") {
    if (s.district === good.home) p *= 0.8;
    else if (s.district === good.rich) p *= 1.3;
    p *= 1 - Math.min(0.15, (s.factions[good.faction] / 100) * 0.15);
    p *= 1 - modifiers(s).shopDiscount * 0.5;
    p *= 1 - captainCut;
    p *= shockF;
    return Math.max(1, Math.round(p));
  }
  if (s.district === good.rich) p *= 1.35;
  else if (s.district === good.home) p *= 0.85;
  p *= 1 + Math.min(0.15, (s.factions[good.faction] / 100) * 0.15);
  p *= 1 + modifiers(s).sellBonus * 0.5;
  p *= 1 + captainCut;
  if (routeGoodId(s.day) === good.id && s.district === good.rich) p *= 1.4;
  p *= shockF;
  // The exchange's iron rule: a same-district round trip never pays.
  // Stacked faction bends once let a beloved trader buy at 12 and sell
  // back at 14 forever; the spread now caps every sell just under the
  // same day's buy price in the same district. Profit lives where it
  // should — across the city, bought with travel and time.
  const buyHere = cargoPrice(s, good, "buy");
  return Math.max(
    1,
    Math.min(Math.round(p * 0.92), Math.max(1, Math.floor(buyHere * 0.98))),
  );
}

/** Each faction's standing want: sell them their good directly, at a
 *  contract premium, and earn standing with the house. */
export const FACTION_WANTS: Record<string, { goodId: string; note: string }> = {
  guild: { goodId: "iron_fittings", note: "The Guild's factors are short on crane iron and paying contract prices." },
  watch: { goodId: "lamp_oil", note: "The Watch house burns oil all night and buys it without haggling — mostly." },
  docks: { goodId: "fever_crate", note: "The crews' infirmary chest is empty. The dock rows remember who fills it." },
  ledger: { goodId: "silk_crates", note: "The Pale Ledger buys silk quietly, at prices that ask no questions back." },
  temple: { goodId: "salt_crate", note: "The Temple's kitchens and stores go through salt like winter through a coat." },
};

export function factionContractPrice(s: GameState, good: TradeGood): number {
  // Contract premium over the open sell — but never above what the
  // crate costs to buy in this same district today, so a contract can
  // reward a haul, never fund a loop. The rest of the premium is the
  // standing the house pays in.
  const premium = Math.round(cargoPrice(s, good, "sell") * 1.25);
  return Math.max(1, Math.min(premium, cargoPrice(s, good, "buy")));
}

// ---------------- Honest coin: work that pays ----------------

export interface WorkJob {
  id: string;
  name: string;
  where: string;
  pay: string; // what the player sees
  detail: string;
  requires?: (s: GameState) => string | null; // null = available; else the reason not
}

export const WORK_JOBS: WorkJob[] = [
  {
    id: "dock_shift",
    name: "Work a crane shift",
    where: "The Dockyards",
    pay: "9–13 gold",
    detail: "A full phase on the cranes beside Tomas' crews. Shoulders sing, coin lands, and the crews watch how the Warden sweats.",
  },
  {
    id: "guild_ledger",
    name: "Balance the Guild's day-books",
    where: "Counting-House Row",
    pay: "13 gold",
    detail: "Sella's factors always need one more pair of eyes that can count. Guild standing 35+ — they don't hand the books to strangers.",
    requires: (s) => (s.factions.guild >= 35 ? null : "Needs Guild standing 35"),
  },
  {
    id: "watch_patrol",
    name: "Walk a paid patrol",
    where: "Any district",
    pay: "10 gold, heat −4",
    detail: "The Watch pays its auxiliaries and thins their books a little. Watch standing 40+ — Isolde vets who carries the lantern.",
    requires: (s) => (s.factions.watch >= 40 ? null : "Needs Watch standing 40"),
  },
  {
    id: "temple_bell",
    name: "Tend the bell and the infirmary",
    where: "The Temple Quarter",
    pay: "6 gold, the Temple remembers",
    detail: "Rope oil, soup ladles, cot linen. Anselm pays little and thanks much, which in Vesskar is its own currency.",
  },
  {
    id: "night_barge",
    name: "Run one night barge for Mara",
    where: "The dark water",
    pay: "16 gold, heat +3",
    detail: "One crossing, unlit, no questions either way. Mara pays in full and on time — and the Watch, if it notices, writes it down. Needs Mara not hating you, or the crews at 50+.",
    requires: (s) =>
      (s.relationships.mara ?? 0) >= 0 || s.factions.docks >= 50
        ? null
        : "Mara won't hire you — win her back, or the crews'",
  },
  {
    id: "bounty_board",
    name: "Take a paper off Roan's bounty board",
    where: "The Drowned Gull",
    pay: "Up to 18 gold — or a story",
    detail: "Roan Ibarra keeps the board at the Gull: bail-jumpers, debt-runners, one lost heirloom with a temper attached. Some papers pay. Some papers bite. That's the board.",
  },
];

// ---------------- Gambles: framed, honest, and swingy ----------------

export interface GambleDef {
  id: string;
  name: string;
  where: string;
  stake: number; // gold; 0 = the stake is pride (reputation)
  stakeText: string;
  detail: string;
}

export const GAMBLES: GambleDef[] = [
  {
    id: "g_cups",
    name: "Three Cups at the Gull",
    where: "Nessa's Drowned Gull",
    stake: 10,
    stakeText: "10 gold",
    detail: "The cup-man from the street keeps a table at the Gull on slow nights. Same pea, same patter, warmer room. Jackpot, a fair win, a lesson, or — some nights — a setup with the Ledger's fingerprints on the cups.",
  },
  {
    id: "g_crate",
    name: "Kasper's Sealed Crate",
    where: "The Night Market",
    stake: 20,
    stakeText: "20 gold",
    detail: "One crate a week arrives at Kasper's stall with the manifest burned off. He sells it sealed, as-is, no refunds, grinning. Silk, medicine, junk — or once, memorably, something that had to be let out.",
  },
  {
    id: "g_coin",
    name: "Bram's Two-Headed Coin",
    where: "The harbor crossing",
    stake: 15,
    stakeText: "15 gold",
    detail: "Bram will flip his father's coin for you — heads you win, tails he keeps the stake. Dockside wisdom says the coin has two heads. Dockside wisdom has never once been allowed to check. Rarely, very rarely, it lands on its edge, and Bram goes quiet.",
  },
  {
    id: "g_bell",
    name: "Wager on the Bell",
    where: "The bell tower, at dusk",
    stake: 0,
    stakeText: "Your pride",
    detail: "Odessa swears the cracked bell hums on certain nights with no hand and no wind. Bet the square your name that tonight is one — win and the harbor talks about your ear for a week; lose and it talks about your mouth instead.",
  },
];

/** How the odds lean for this Warden: light fingers, a coin-sense, a
 *  ghost's step, a harbor that likes you — each bends the best outcome
 *  a little likelier and the worst a little rarer. Never a guarantee. */
export function gambleLuck(s: GameState): number {
  let luck = 0;
  if (s.skills.includes("light_fingers")) luck += 0.04;
  if (s.skills.includes("coin_sense")) luck += 0.04;
  if (s.skills.includes("ghost_step")) luck += 0.03;
  if (s.karma >= 40) luck += 0.02;
  if (s.heat >= 70) luck -= 0.02;
  return luck;
}

export interface GambleOutcome {
  tier: "jackpot" | "win" | "lose" | "disaster" | "strange";
  text: string;
  gold: number; // net gold change (excluding nothing — the stake is spent first)
  effects: import("./types").Effects;
}

/** Roll one of the panel gambles. `roll` is 0..1 from the caller so the
 *  resolution stays testable. The stake is spent by the caller before
 *  this is asked; gold here is what comes back. */
export function rollGamble(id: string, s: GameState, roll: number): GambleOutcome {
  const luck = gambleLuck(s);
  const r = roll - luck; // luck drags the roll toward the good end
  switch (id) {
    case "g_cups":
      if (r < 0.12)
        return { tier: "jackpot", text: "The pea. Under your cup. Three times running, while the whole Gull watches and the cup-man's patter dies in his throat. He pays the jackpot with the expression of a man watching weather he personally offended. Nessa is already telling it better than it happened.", gold: 55, effects: { reputation: 3 } };
      if (r < 0.5)
        return { tier: "win", text: "Your eyes are faster — this time, in this light, against this man. He pays with a professional's nod: no hard feelings, only arithmetic.", gold: 22, effects: {} };
      if (r < 0.85)
        return { tier: "lose", text: "The pea is under the cup you didn't pick. It was always going to be under the cup you didn't pick; that's not the trick, the trick is you can feel how close it was. The table laughs kindly. Your gold stays for the drinks.", gold: 0, effects: {} };
      return { tier: "disaster", text: "The third cup is empty and so is the second — and a man at your elbow murmurs the Pale Ledger's regards as the cup-man folds his board and vanishes into the Gull's kitchen. A setup. Your stake walks away in three directions at once, and the Watch will hear a version of this by morning.", gold: 0, effects: { heat: 6, npcs: { corin: -4 } } };
    case "g_crate":
      if (r < 0.2)
        return { tier: "jackpot", text: "Silk. Real silk, crated tight, and under it a bell-metal ingot sweating condensation like it knows its own worth. Kasper goes quiet in a way you've never heard, then laughs once: 'The harbor provides, Warden. Don't ask it how.'", gold: 0, effects: { items: { smuggled_silk: 1, bell_metal: 1 } } };
      if (r < 0.5)
        return { tier: "win", text: "Medicine and good rope and a tonic with Ines' handwriting on the label. Not treasure — better: useful, the way a dry pair of boots is useful. Kasper shrugs: 'The crate provides.'", gold: 0, effects: { items: { harbor_tonic: 1, fever_bark: 1 } } };
      if (r < 0.8)
        return { tier: "lose", text: "Bottles. Empty bottles, carefully crated, each wrapped like a christening gift. Somewhere up the supply chain a man is laughing in a language you don't speak. Kasper winces in genuine sympathy and buys you a drink that costs him real money.", gold: 0, effects: {} };
      return { tier: "disaster", text: "Something in the crate objects to being opened — a spring-trap of Ledger make, set for smugglers and the curious. It misses your eyes and takes skin and dignity instead. Kasper is white-faced and already paying for the surgeon before you can speak.", gold: 0, effects: { health: -12, injury: "gashed_leg" } };
    case "g_coin":
      if (r < 0.08)
        return { tier: "strange", text: "The coin spins, falls — and stands. On its edge, in the mud of the crossing, perfectly still, while the harbor noise goes somewhere far away. Bram looks at it for a long time. 'My father said it did that once,' he says at last. 'The night before the old Warden died.' He gives you back your stake, and his respect, in full.", gold: 15, effects: { power: 3, npcs: { bram: 6 }, flags: ["coin_on_edge"] } };
      if (r < 0.52)
        return { tier: "win", text: "Heads. Bram pays without a flicker, the way he ferries: no drama, no short count. 'The river provides,' he says, which from Bram might be theology.", gold: 30, effects: {} };
      return { tier: "lose", text: "Tails. The coin comes up tails with the sound of a small door closing. Bram pockets your stake and poles you across anyway, free, which is either consolation or philosophy.", gold: 0, effects: {} };
    case "g_bell":
      if (r < 0.27)
        return { tier: "win", text: "At the third hour it comes — low, through the teeth first, then the ears: the bell, humming, untouched. The square fills with people in nightclothes pointing at you like you personally tuned the bronze. Odessa just nods, once, like a debt settled.", gold: 0, effects: { reputation: 8, karma: 3, npcs: { odessa: 5 }, flags: ["bell_hummed"] } };
      if (r < 0.75)
        return { tier: "lose", text: "The bell says nothing all night. Bronze, rope, wind, silence. By dawn the square has decided you hear what you want to hear, Warden — and a reputation for hearing things is a slow leak in a hull.", gold: 0, effects: { reputation: -3 } };
      return { tier: "disaster", text: "It hums — oh, it hums — at the exact moment a scaffold rope gives way on the tower's east side and a workman's lamp goes over the square in a long arc of sparks. Nobody is hurt. Everybody saw the Warden bet on the bell the night it nearly burned the square. The story will outlive the facts by decades.", gold: 0, effects: { reputation: -6, npcs: { odessa: -4 } } };
    default:
      return { tier: "lose", text: "The moment passes.", gold: 0, effects: {} };
  }
}

// ---------------- Language with teeth ----------------
//
// Each character's breaking-point voice: used when an ally walks out
// or sells the Warden, and flavored into the freeform engine's brief
// server-side. Written to each personality — not a swear generator.

export const CUSS_LINES: Partial<Record<NpcId, string>> = {
  mara: "\"You faithless, seal-licking son of a lighthouse keeper,\" Mara says, almost gently. \"I buried better Wardens than you in worse weather. We're done.\"",
  isolde: "\"Damn you,\" Isolde says — precisely, like filing a report. \"Damn you for making me serve this. It will be in my notebook. All of it.\"",
  tomas: "Tomas doesn't raise his voice. He never raises his voice. \"Thirty years I kept these crews patient,\" he says. \"You spent it in a season, you careless bastard. My grandson was right about you.\"",
  sella: "\"Oh, you stupid, shiny little fraud,\" Sella says, delighted and disgusted in equal measure. \"I keep books on everyone, Warden. Yours just got its own shelf.\"",
  pip: "\"You're just like the rest of them!\" Pip screams it, twelve years old and shaking. \"Everybody said! Everybody said you were different and you're NOT!\"",
  bram: "Bram poles away in silence, then — from the water, mildly, which is worse — \"The fare's doubled for you now, Warden. Both directions.\"",
  odessa: "\"May the bell crack in your ear,\" Odessa says, \"every night you sleep under it. And Warden — it will.\"",
  kasper: "\"Ohh, that's rich,\" Kasper says, wounded through the grin. \"Robbed by the law itself. I'll put it on your tab, Warden — my tabs have teeth.\"",
  yara: "\"Commander was right,\" Yara spits. \"She said you'd make me choose between the Watch and my own street. I chose wrong for a year, you bastard.\"",
  anselm: "Anselm looks at you the way he looks at fevers that win. \"God forgive you,\" he says. \"I'm working on it. Don't wait up.\"",
  nessa: "\"Out of my tavern,\" Nessa says, in the voice that ends arguments in three districts. \"And take your custom, your seal, and your damned shadow with you.\"",
  joren: "\"There it is!\" Joren shouts, to you, to the cranes, to history. \"The old man's Warden! A Guild dog with a harbor accent! We don't need you — we never did!\"",
  ines: "\"Patients die of men like you,\" Ines says from behind the mask, very quietly. \"Not the fever. The arithmetic. Get out of my doorway.\"",
  vex: "Vex does not raise his voice either. \"Crude,\" he says, \"careless, and now — collectible. I had hoped for a more interesting account. Run along, Warden. The interest knows the way.\"",
  corin: "Corin looks at his own hands like they belong to someone he's disappointed in. \"I do terrible work for a living, Warden. You're the first job that made me ashamed of the rate.\"",
  lace: "\"Oh, darling,\" Lace says, with real pity, which from her is a blade with a ribbon on it. \"You've just become a story I sell cheap.\"",
  ana: "\"Pip cried,\" Ana says, and her voice is sixteen and absolutely steady. \"Over you. I mend rope ten hours a day so my brother eats, and YOU made him cry. Stay away from our garret, Warden.\"",
  fen: "\"Fraud!\" Fenwick shouts, in the market, at full auction volume, so everyone hears it priced. \"The Warden's word is bad paper! Bad paper, going once, going twice — SOLD, to the Pale Ledger, where it belongs!\"",
  verity: "\"I have argued for murderers with more hope than this,\" Sister Verity says. \"The court of heaven keeps a record too, Warden. Mine is about to get longer.\"",
  roan: "\"Off my board,\" Roan says, tearing the paper down. \"Forever. I post bounties on men I respect more than you, and I catch them.\"",
  ivo: "Ivo says nothing at all. He just smiles — Lace's smile, learned at the source — and is gone between two lampposts, taking three of your secrets with him like coins from a fountain.",
  harrow: "\"Insolvent,\" Harrow says, the worst word in his language, tasting it. \"Not of coin, boy. Of character. The Guild will hear the audit from my own mouth.\"",
  tammas: "\"Nineteen years I watched men come through that gate,\" Tammas says from the yard, not looking up. \"You're the first one the stones were glad to see leave. Think on that, Warden.\"",
  rook: "\"There it is,\" Sable Rook says softly, almost admiring. \"The sound a legend makes when it pops. Thank you, Warden. You've been my ladder all along.\"",
};

export function cussLine(npcId: NpcId): string {
  return CUSS_LINES[npcId] ?? "";
}

// ---------------- The 650 small details ----------------
//
// Hidden, contextual, and rationed: a detail can only be noticed
// where and when it lives (a district, a phase, a weather, a room),
// and each Warden notices each one once, ever. The Codex counts them
// — "Details noticed, x of 650" — and never lists the unnoticed.

export interface DetailDef {
  id: string;
  text: string;
  district?: string;
  phase?: number;
  weather?: string;
  where?: "market" | "home" | "prison";
  npc?: NpcId;
}

const DISTRICT_DETAILS: Record<string, string[]> = {
  docks: [
    "A crane-man chalks a small bell on every crate he loads for the Temple — not required, not paid. Just done.",
    "Somebody has carved the old Warden's initials into the third pier post, then carved them out again, then — recently — carved them back in.",
    "The gulls here have learned to tell the Watch's lantern from a smuggler's by the swing. They only scatter for one of them.",
    "A dock kid is teaching a younger dock kid how to tie a bowline, with enormous ceremony, like a knighting.",
    "Every rope on the grain deck is coiled counterclockwise. Ask why and three men say 'the river' at the same time, like a prayer.",
    "A woman sells roasted chestnuts from a brazier made out of a condemned ship's stove. Business is excellent. The stove is stolen. Everyone knows. Nobody minds.",
    "The ferry pole has notches worn where Bram's hands go — and a second, smaller set lower down, from when he was a boy learning.",
    "Painted on the warehouse wall, half scrubbed off: a list of names under the words WHO PAID. The harbor's own ledger, in whitewash.",
    "An old crane-dog sleeps exactly where the dropped load fell in '09. The crews step around him like he's a monument.",
    "Two stevedores are arguing, happily and at length, about whether the river is a woman or a judge. The judge side is winning.",
    "Somebody leaves a cup of tea on the bollard every dawn. It is never drunk. It is never explained. It is never, ever knocked over.",
    "The newest crane has a name painted on its beam in dock hand: MERCY. The oldest one's name has worn off, and nobody will repaint it, out of respect.",
  ],
  market: [
    "A stall sells only left gloves. Business, somehow, is steady.",
    "Kasper's price tags are written in three hands. Regulars know the hands mean: fair, fond, and run.",
    "A woman is haggling over a cabbage with the full ceremony of a treaty negotiation, including a pause for both parties to consult their ancestors.",
    "Somebody's parrot has learned to say 'Watch coming' in Yara's exact voice. The market pays it in seed to keep practicing.",
    "A spice stall labels one jar simply NO. It is the most expensive thing in the Market Quarter.",
    "Two rival fortune-tellers share one umbrella and take turns predicting each other's deaths, fondly.",
    "A boy is selling 'genuine Warden-seal wax' that is, upon inspection, cheese. He has sold out twice.",
    "The lamp-lighter has a route, a song, and a long-standing feud with one particular moth.",
    "A tailor's dummy in a shop window wears a tiny Warden's seal. The tailor denies everything and takes orders for three more.",
    "Every stall in the fish row faces slightly away from the Guild's counting windows. Coincidence, all of them say. Coincidence.",
    "A street musician plays requests for the dead on Bell Day — names called out, songs answered. The hat fills faster than for weddings.",
    "There's a chalk line across one alley that smugglers won't cross and watchmen won't erase. Nobody living drew it. Nobody living will say so.",
  ],
  temple: [
    "The infirmary door has a handprint worn into the wood at pushing height — generations of the sick, arriving.",
    "Anselm keeps a kettle that is always, at any hour, exactly one minute from boiling. The sisters call it the fourth member of the chapel.",
    "Someone leaves wildflowers on the bell tower steps every week. Odessa pretends not to look for them. She looks for them.",
    "The chapel's prayer book has a page of names added in dock handwriting — people the Temple prayed for who never asked it to.",
    "Ines' mask hangs by the infirmary door when she's out. Patients talk to it anyway. She says the mask keeps confidences better than she does.",
    "The bell ropes are worn in two places: Odessa's hands, and lower, smaller — a child she is teaching, whose name she won't give up.",
    "A stone in the chapel wall is warmer than the others, always. The sisters have a roster for leaning against it in winter.",
    "The Temple cat is named Verdict. He sits in on confessions and has never once repeated one.",
    "Burial plots in the Temple yard are marked with rope-knots instead of stones — a sailor's graveyard, read by the hands.",
    "On quiet afternoons you can hear the bell's shadow: the tower ticks as the bronze cools, counting something.",
    "The infirmary keeps one cot made up at all times for 'the next one.' It is never the cot that gets used. Anselm makes it anyway.",
    "A pilgrim has walked backward up the Temple steps, on a vow. Halfway up. For three days. People bring her soup and do not comment.",
  ],
  ledger_row: [
    "The counting-houses have no signs, but every door has a different knock, and the clerks answer to all of them without looking up.",
    "A clerk is copying a ledger into a second ledger, in a smaller hand, for a third ledger you will never see.",
    "The Row's lamps burn all night, but one window is always dark. New clerks are told never to ask. Old clerks never needed telling.",
    "Somebody delivers coal to the counting-houses and is paid in sealed envelopes he is instructed to burn unopened. He burns them. Mostly.",
    "A debt-collector is polishing his boots on the Row, whistling a hymn. The hymn is real. So is the polish. So is everything else about him.",
    "The cobbles here are swept twice a day. What the sweepers find, they keep, and the Row lets them — information is a wage too.",
    "A woman in mourning walks the Row every Friday and reads the doors like a newspaper. The clerks slow their pens as she passes.",
    "There's a cat asleep on a strongbox in a window. It is the most trusted security on the Row and everyone, including the Ledger, knows it.",
    "Interest, here, has a sound: the scratch of a hundred pens, stopping all at once when a stranger's step hits the stones.",
    "A boy delivers lunches to the counting-houses and comes out every day with his pockets heavier than the lunches were. Nobody checks. That's the arrangement.",
    "One counting-house door is painted red. It was painted red in the Fever Winter and nobody has had the authority — or the nerve — to repaint it.",
    "The Row keeps its own time: the clerks' clock runs four minutes fast, so a debt is never, ever late.",
  ],
  veil: [
    "The Steps count differently going down than coming up. Bram says it's the same number of stairs and a different number of decisions.",
    "A listener is sitting very still on the third landing, knitting. The knitting is real. The listening is the profession.",
    "Somebody has chalked a door on a blank wall — handle, hinges, keyhole. Children knock on it. Grown people don't, and walk faster.",
    "Lace's windows are the only ones on the Steps with curtains that move when there's no wind and nobody home.",
    "A smuggler's shortcut passes through a widow's kitchen. She charges one story per crossing, and keeps them all, and is therefore the richest person on the Steps.",
    "The fog here has a local accent: it arrives from the river side first, like it knows the way by name.",
    "Two cats are having a silent negotiation on a rooftop over something neither will describe later.",
    "A man is practicing an apology on the Steps, quietly, to the fog. From the shape of it, the fog is winning.",
    "Every seventh step is newer than the others. Nobody remembers a repair. Nobody will say the Steps repair themselves, out loud, in daylight.",
    "A rope of bells hangs across one alley — too high to reach, too quiet to be a warning. For listening, then. For someone.",
    "The Steps' only streetlamp is lit by whoever passes first at dusk — a custom older than the Watch, kept by everyone, credited to no one.",
    "Somebody whispers a name into the well at the bottom of the Steps every night. The well, so far, has kept it.",
  ],
};

const PHASE_DETAILS: Record<number, string[]> = {
  0: [
    "Dawn: the harbor's first sound is not the bell. It's the rope-creak of a hundred boats remembering they're boats.",
    "A night-watchman coming off shift salutes the sunrise out of pure habit, then looks embarrassed at the sun.",
    "The bread carts go out before the gulls wake. For eleven minutes, Vesskar belongs to bakers and thieves.",
    "Somewhere, a rooster with no sense of occasion announces the dawn to a city that was already awake.",
    "The river at dawn is the color of weak tea and forgiveness. It lasts about an hour.",
    "Fever-bark deliveries move at dawn, when the sick are worst and the prices are kindest. Ines' arrangement. Ines' rules.",
    "The bell-ropes are stiff with dew. Odessa oils them anyway, in the dark, by touch, like braiding a child's hair.",
    "Two old men are already arguing on the pier about a fish caught in 1987. The argument is older than some watchmen.",
    "A smuggler's lantern goes out on the water — late, or early, depending on your theology.",
    "The Warden's post at dawn: cold hearth, cold tea, and the day's first decision already waiting like a cat.",
  ],
  1: [
    "Day: a crane crew sings the load up in a chant that's half work-song, half legal disclaimer.",
    "Children are playing Warden in the square — one with a pot for a seal, judging a dispute between two gulls. The gulls are winning.",
    "A factor's clerk runs past with ink on his face and triumph in his eyes. Somewhere, a sum has come out even.",
    "The harbor smells of tar, bread, rope, and money in the process of changing its mind.",
    "A dog has appointed itself inspector of the fish carts and takes its duties with immense seriousness.",
    "School is three rooms over the rope-walk. The lesson today, audible through the window: how to write a receipt that can't be argued with.",
    "Somebody is painting a boat the exact green of the river, which is either camouflage or optimism.",
    "The midday bell is rung by rope and routine. The dawn bell is rung by hand and conviction. Odessa can tell them apart blindfolded, and will, at length.",
    "A woman carries a chair through the market, above her head, like a standard. Nobody asks. Chairs are serious.",
    "Two Guild factors are being polite to each other in a doorway. It sounds like knives being carefully put away.",
  ],
  2: [
    "Dusk: the lamps come on in order of importance to somebody — post, tower, Gull, and then the streets that behaved.",
    "A ferryman's lantern answers the tower lamp, once. Bram denies the conversation exists. The lamps keep having it.",
    "The day shift and the night shift pass each other on the Steps with the wary courtesy of two crews sharing one boat.",
    "Somebody's supper is burning, two streets over, and three households are pretending not to be pleased it isn't theirs.",
    "The market changes its prices at dusk the way other places change the guard — quickly, and hoping nobody photographs it.",
    "A watchman lights the Warden's street first, out of order, and will deny it to Isolde's face.",
    "The river turns the color of the sky's last coin. The boats spend it slowly.",
    "In the warrens, the day's debts get argued out at doorways, in the open, so the street can keep score.",
    "Odessa listens to the bell cool and writes something down. She does this every dusk. Nobody has ever seen the book.",
    "A kid is racing the lamplighter home, lamp by lamp, and the lamplighter is letting him win by exactly one lamp.",
  ],
  3: [
    "Night: the harbor's second city wakes — the one with no surnames and better music.",
    "A watchman's boots, a smuggler's oar, and a lover's knock: the night has three rhythms and the Steps know all of them.",
    "Somewhere a fiddle is being played very quietly, like it's apologizing to the tune.",
    "The counting-house windows go dark one by one, in an order that means something to exactly four people.",
    "A cat crosses the square with the total confidence of a creature that has never once been asked to pay for anything.",
    "The fever wards at night: a lamp in every third window, and the watch kept by mothers, in shifts, like a garrison.",
    "The great bell at night is just a shape the dark makes around a silence.",
    "Somebody is rowing without a lantern, slowly, in no hurry at all. That is the most frightening kind of rowing there is.",
    "The Gull's last song drifts over the water — a sea shanty slowed down until it becomes a hymn or a threat.",
    "Your own footsteps, on your own street, at this hour, sound like someone following you. They are. It's you. It doesn't help.",
  ],
};

const WEATHER_DETAILS: Record<string, string[]> = {
  clear: [
    "On clear days the harbor can see the far shore, and remembers it's a city with somewhere to be exiled to.",
    "Clear weather: the laundry of five districts goes up like flags, and the whole city smells of soap and intentions.",
    "Gulls write the weather in the sky in a hand nobody can read and everybody trusts.",
    "On a clear morning the bell's note travels to the far shore and back. Odessa calls it 'the bronze checking its change.'",
    "Clear days are for weddings, launchings, and debts called in politely.",
    "The water is flat enough to show the tower its own reflection. The tower, characteristically, says nothing.",
    "Somebody is flying a kite from the crane top, for no reason anyone will admit to, and the crews are betting on it.",
    "In clear weather you can count the Steps from the harbor. Nobody ever gets the same number twice. Nobody discusses it.",
  ],
  rain: [
    "Rain: the harbor's honest weather. Everything is washed, nothing is clean.",
    "A watchman is sharing his oilskin with a stray dog, in the doorway, both pretending it's the dog's idea.",
    "Rain on the counting-house windows sounds like a hundred small debts being tapped, politely, for payment.",
    "The warrens' lanes run brown and quick. The kids race leaf-boats and bet crusts on the current.",
    "Somebody's roof is leaking in three places and they have named the buckets after the council.",
    "Rain makes the Steps shine and treacherous. Lace's listeners sit higher up on wet nights, like cats.",
    "The ferry crosses in the rain with its lantern hooded. Bram says the dead prefer it — less small talk.",
    "A stall-keeper is selling umbrellas at a price she describes as 'meteorological.' Kasper approves. Kasper is taking notes.",
  ],
  fog: [
    "Fog: the harbor keeps its voice down and its hands where you can't see them.",
    "In fog, the bell is the only citizen whose location is certain.",
    "A smuggler's lantern and a Watch lantern pass each other in the fog, close enough to touch. Both pretend. Both know.",
    "Fog makes debtors of everyone: you owe the street your attention, step by step.",
    "Somebody is calling a name into the fog at the harbor mouth, at intervals, like a bell. The fog is not answering. Yet.",
    "The ferry pole finds the far shore by memory. Bram says the fog is just the river thinking, and he'd thank it to think quieter.",
    "In fog, the Steps have no top and no bottom. Locals navigate by the smell of other people's suppers.",
    "A fog like this, the old ones say, is the harbor keeping one of its secrets in plain sight.",
  ],
  storm: [
    "Storm: the crane crews lash everything twice and pray to a god they address as 'sir.'",
    "The bell in a storm is not rung. It is consulted.",
    "Rain comes sideways off the river and the market packs up in the order of what the wind wants most.",
    "Somebody's shutter has been banging since midnight, in a rhythm the whole street has started keeping time to.",
    "The ferry does not cross in a storm. Bram sits in the boat anyway, in case the storm changes its mind about somebody.",
    "Storm water finds the counting-houses' strongrooms like it has a map. The clerks bail with ledgers held high, in order of importance.",
    "Lightning over the far shore: for one instant, every rope and debt in Vesskar is visible at once.",
    "The warrens sing in a storm — low, through the walls, an old habit from the years the roofs came off.",
  ],
};

/** One habit per soul — the thing only they do. Combined with three
 *  frames of noticing, they make 72 of the 650. */
const NPC_HABITS: Partial<Record<NpcId, string>> = {
  mara: "counts her boats on her fingers before she sleeps, tapping each one off like a debt settled",
  isolde: "straightens every crooked thing she passes — a lantern, a collar, a picture frame — without breaking stride or sentence",
  tomas: "greets every crane by its name before he greets the men working it",
  sella: "adds columns of figures in her head while smiling at you, and you can watch the smile change when the sum does",
  pip: "keeps one crust in every pocket, always, even the good weeks — especially the good weeks",
  bram: "pays his own fare into the ferry box before he poles a single passenger across",
  odessa: "touches the bell rope twice before she pulls it — once for the city, once for somebody she won't name",
  kasper: "prices things by weighing them in his hand, even things that are obviously priceless or obviously worthless",
  yara: "reads every order twice — once as an officer, once as a sister — and only then moves",
  anselm: "says 'soup first' to every crisis, including, once, a fire",
  nessa: "remembers every regular's order, debt, and mother's name, and deploys all three with surgical precision",
  joren: "runs the crane tops barefoot in any weather, because shoes are for people who expect to fall",
  ines: "washes her hands before she touches a patient and after she touches a coin — in that order, always",
  vex: "thanks people. For everything. In a tone that makes gratitude sound like a preliminary notice",
  corin: "sends most of his pay away in a plain envelope every Friday, and has never once said the name on it",
  lace: "finishes other people's sentences only when the ending they were reaching for was a lie",
  ana: "keeps a written list of every kindness the garret ever got, in a hand like copperplate, and crosses them off as she repays them",
  fen: "weighs every coin he takes on a little brass scale — even yours, even in a hurry, especially in a hurry",
  verity: "writes the names of the condemned in the margin of her prayer book, in pencil, because she refuses to make anything about them permanent",
  roan: "pays out bounties in coins he's bitten first — 'so the next man trusts them,' he says, 'and the last man knows I did'",
  ivo: "can cross the market square in a crowd without a single person remembering he did",
  harrow: "has taken the same walk at the same hour for forty years, and factors set their clocks by which door he's passing",
  tammas: "tends a garden in the Salt Cells' yard that exists mostly in his description of it — three rows of beans and one of something he won't name",
  rook: "keeps two sets of books in her head: what everyone owes the Ledger, and what the Ledger owes her",
};

const HABIT_FRAMES = [
  (name: string, habit: string) => `You notice: ${name} ${habit}. Nobody else in Vesskar does it quite that way.`,
  (name: string, habit: string) => `Small thing, easily missed: ${name} ${habit}.`,
  (name: string, habit: string) => `It takes you a moment to realize you've never seen anyone but ${name} do this: ${habit}.`,
];

const MARKET_DETAILS: string[] = [
  "A stall sells 'yesterday's bread at yesterday's prices' and has a queue of philosophers.",
  "Kasper haggles with a child over a wooden sword with total professional respect. The child wins.",
  "A woman is selling maps of the harbor. One street is deliberately wrong. She won't say which. Smugglers pay extra.",
  "Somebody's stall sells only apologies — written out fair, any occasion, three strengths. Business is brisk near the Watch house.",
  "A cheese-seller and a wine-seller have been courting for six years through the medium of aggressively fair prices.",
  "The market's lost-and-found box contains: one glove, one wedding ring, one debt-marker, and a live chicken of unknown provenance.",
  "A juggler performs for the stall-keepers at closing, paid in leftovers, and eats better than the council.",
  "Two stalls sell identical soup and have a rivalry so old it's in both their wills.",
  "A girl sells paper flowers that smell of nothing and cost a ha'penny, and hard men buy them without breaking stride.",
  "The market clock runs nine minutes slow. Kasper calls it 'the merciful margin' and will not elaborate.",
  "Somebody has chalked today's prices on the Guild's own wall. The Guild scrubs it off. It returns. The prices are accurate.",
  "A perfume-seller offers one scent called 'Bell Day' and one called 'Low Tide.' Low Tide sells out.",
  "An old soldier sells his medals one at a time, slowly, and buys them back whenever he can. The stall-keepers keep them aside for him.",
  "A stall offers 'one true secret, told once, never repeated.' The queue is short. The faces in it are not.",
  "The lamp-oil seller tests every wick in front of you. 'Light's a promise,' she says. 'I keep mine lit first.'",
  "A boy is selling roasted nuts and giving every tenth handful to the gulls, 'for advertising.'",
  "Somewhere in the lanes a violin is being tuned by someone who clearly intends to commit music later.",
  "A mirror-seller has turned all his mirrors to the wall. 'Bad day for faces,' he says. He will not elaborate either.",
  "The fishwives settle a boundary dispute with an auction of insults so skilled that a crowd forms and wagers are taken.",
  "A stall sells buttons in a hundred kinds — including, if you ask quietly, a few that were never meant to be sold.",
  "Kasper's scales are checked every dawn against a stone the Temple keeps. He complains about the arrangement constantly and insists on it absolutely.",
  "A tea-seller reads fortunes in the leaves and refunds anyone whose fortune comes true too fast.",
  "The night market's last stall to close sells candles to the first stall that opens. They have never met awake.",
  "Somebody leaves a full cup of tea on the market cross every night for 'the inspector.' It is always gone by dawn. There is no inspector.",
  "A knife-sharpener works to a rhythm the whole lane has unconsciously adopted. Arguments pause on his beat.",
  "A stall sells secondhand hats with the previous owners' luck still in them — priced accordingly, in both directions.",
  "Two porters are racing handcarts for a bet, with the full ceremony of a regatta and a crowd to match.",
  "A woman sells tiny bells 'for luck.' The dock crews buy them for the cranes. The cranes, somehow, ring them.",
  "The market has an unofficial lost-child protocol faster than the Watch's, run entirely by grandmothers.",
  "At closing, every stall-keeper sweeps their patch and one neighbor's. The custom has no name and no exceptions.",
];

const PRISON_DETAILS: string[] = [
  "A prisoner has kept a tally of sunsets on his cell wall — in the corner, where the light actually reaches, like a savings account.",
  "The yard boss knows every man's name, crime, and mother's cooking, and deploys all three in that order.",
  "Somebody in the cells whistles the Gull's closing song at the same hour every night. The guards pretend it's the pipes.",
  "Old Tammas' garden: three rows of beans that exist, and a fourth row that exists in his description only. The men water it anyway.",
  "A lifer teaches the new men the yard's rules in order: the food rules, the quiet rules, and the one rule about the well.",
  "The cells keep a cat, unofficially, named Sentence. She has served longer than anyone and outranks the guards socially.",
  "Scratch-marks by the gate count something. Ask, and the oldest man says: 'Men who left quieter than they came.'",
  "The fever ward's night lamp is never allowed to go out. The man who tends it has made it a priesthood.",
  "Somebody trades a button for a song, a song for a story, a story for a crust. The cells run a whole economy on the Gull standard.",
  "The chapel bell here is a handbell, rung by Sister Verity's visits. The men stand a little straighter when it sounds.",
  "A guard reads letters aloud for the men who can't, in a voice he only uses for other people's words.",
  "The salt yard's foreman pays the scrip honestly and on the day. Inside, that makes him a kind of saint.",
  "Two lifers have played the same chess game for six years, one move a day, on a board scratched into a table. Neither will win. That's the point.",
  "The escape stories are told like weather reports: with respect, with detail, and with no intention of going out in it.",
  "A new man cries on his first night. Three cells shush him gently — not unkindly. Everyone remembers their first night.",
  "The well in the yard runs sweet. The men swear it's the only honest water in Vesskar. The guards fill their bottles last, out of respect.",
  "Somebody has carved a whole ship in the mess-hall beam — sails, ropes, a tiny bell. It took four years. It's beautiful. It's leaving without him.",
  "The cells mark Bell Day by silence at the ringing, all work stopped, heads up. Nobody ordered it. Nobody stops it.",
  "A prisoner mends the guards' uniforms better than the quartermaster does. He charges nothing. He is keeping a different kind of account.",
  "At night the yard smells of salt, stone, and — from the kitchens — something almost like home, which is the cruelest hour of the day.",
];

const HOME_DETAILS: string[] = [
  "The Warden's kettle has a dent shaped exactly like the argument that caused it.",
  "Somebody — an ally, a friend, the harbor itself — has left firewood stacked by your door, cut to length, unannounced.",
  "The window over the post looks down the harbor. On good mornings the whole city is doing its business like a painting that pays rent.",
  "A mouse has established a residence in the wall by the hearth and pays its rent in warning squeaks before raids of weather.",
  "Your seal, left on the desk overnight, is always — always — a quarter-turn from where you left it. The cleaners deny everything.",
  "The borrowed room's previous tenant carved a tide-table into the windowsill, accurate to the day, ending three years ago.",
  "On quiet nights you can hear the bell through the floorboards — not the note. The intention.",
  "A neighbor practices the fiddle at the same hour daily. They are improving at a rate that suggests a personal vendetta against silence.",
  "The stairs to your rooms have one step that complains. You've learned to step over it, and then learned that everyone who visits does too.",
  "Somebody keeps leaving the post's door better oiled than you left it. Maintenance as a love language, harbor-style.",
  "The hearth draws best when the wind is off the river, which means the room is warmest exactly when the city is coldest. Fair enough.",
  "A chart of safe channels is pinned inside the cupboard door, in a hand you almost recognize, updated in pencil.",
  "The chair by the window fits whoever sits in it like it was made for them. It has never fit you. You keep it anyway.",
  "Rain on the roof above the post sounds like a crowd applauding politely, far away, for something you did once.",
  "Your predecessor's predecessor left a motto scratched inside the strongbox: COUNT THE SMALL COIN. Nobody knows what it means. Everybody obeys it.",
  "The house sparrows have a parliament on your eaves at dawn, with motions, seconds, and one long-standing grievance.",
  "A picture hangs crooked in the hall that straightens itself whenever a storm is coming. You have stopped fixing it and started watching it.",
  "The post's ledger of visitors includes, three years ago, a signature in green ink that nobody has ever identified.",
  "On the coldest nights the old Warden's chair by the hearth is warm before the fire is lit. The harbor has a word for this. The word is 'Tuesday.'",
  "Your stash shelf has a smell — cedar, tar, and other people's good intentions.",
];

const SEA_DETAILS: string[] = [
  "The river keeps what it's given: Bram has a list of things he's fished out, and the list has chapters.",
  "Harbor law, unwritten: you don't whistle on a boat, you don't name a storm, and you don't ask Bram about the lantern.",
  "The far shore lights its lamps an hour after Vesskar does — an old insult, maintained with pride on both sides.",
  "A rope's worth of superstition: the crews spit in the harbor for luck and would riot if you called it that.",
  "The tide tables are printed by the Guild, corrected by the crews, and believed by neither.",
  "Somewhere under the harbor is the first bell, the one that cracked in the founding storm. Divers' stories about it disagree about everything except the sound.",
  "A captain salutes the harbor mouth coming in and going out. 'It's polite,' she says, 'and it's listening.'",
  "The gulls own the harbor. The city is a tenancy arrangement the birds tolerate.",
  "Every boat in Vesskar has one board that isn't original and a story that is.",
  "The smugglers' lantern code changes with the moon. The Watch's code for it changes a day later. The moon declines to comment.",
  "A ship's bell is never sold, only inherited, lent, or stolen — in ascending order of paperwork.",
  "The harbor mouth has a rock the charts call Widowmaker and the crews call Kevin. Nobody will explain Kevin.",
  "On the stillest nights the water holds the lanterns so perfectly that the harbor doubles, and the ferry crosses both.",
  "Old sailors read the river's mood in the behavior of one particular buoy, which is drunk.",
  "The ferry's wake, at night, glows faintly green. Bram calls it 'the river remembering light.' The crews call it worse.",
  "A dockside rule: the man who finds a drowned thing owns its story, not its pockets.",
  "The cranes rest on Bell Day. The gulls do not. Seniority is respected.",
  "Somewhere in the warrens there's a boat being built indoors, by a man who intends to die somewhere else.",
  "The harbor ice, in the hard winter of '09, rang like a bell for three days. The old ones measure winters against it.",
  "Every crew has a song for hauling and a song for waiting, and they are never the same song twice in a row.",
  "The lighthouse on the far shore has been dark for thirty years. Ships steer by where it was. So do some people.",
  "A net-mender's hands can tell a knot's maker blindfolded. 'Every man ties his name,' she says.",
  "The river gives back everything eventually, the ferrymen say, except apologies and one particular ferry.",
  "Harbor baptism: a dropped tool, retrieved, is blessed by the whole crew in language no chapel would print.",
  "The oldest boat in Vesskar is mostly repairs and entirely itself, like the city.",
  "At low tide the harbor smells of iron and secrets. At high tide, just secrets.",
  "A boy is teaching himself the ferry pole on a raft of barrels, with the total focus of a saint at prayer.",
  "The crews keep a weather-eye on Odessa's window: when the bell-keeper hangs a red cloth, they double-lash without being told.",
  "Some debts in Vesskar are denominated in crossings — owed to Bram, payable in silence, non-transferable.",
  "The harbor's deepest channel runs, by every sounding ever taken, exactly under the Veil Steps. Make of that what the Steps make of everything: a listening post.",
];

const BELL_DETAILS: string[] = [
  "The bell's crack runs exactly the length of a man's forearm. Odessa measures everything against it, including arguments.",
  "Bell metal sweats before a storm. The tower crew reads the bronze like a face.",
  "There are two ropes: the ringing rope and the storm rope. Only Odessa and one other living person know which is which. She won't say who.",
  "The bell was cast from melted cannon. Every note it has ever rung has a war inside it, cooling.",
  "Children born in the tower's hearing get a line in Odessa's book. She has opinions about all of them.",
  "The tower door is locked with a key shaped like a small bell. The key rings, faintly, when the real bell is about to be needed.",
  "Pigeons nest in the tower and leave, all at once, four minutes before the bell rings. Every time. Odessa sets her tea by it.",
  "The bell's inscription is worn where hands have touched it for luck: GIVE US THIS DAY. The rest is under two centuries of thumbs.",
  "On Bell Day the bell is rung by a guest of honor chosen by lot from the warrens. The lot is rigged, by Odessa, toward whoever needs it most.",
  "The tower stairs turn left, against custom, 'so a sword arm stays free,' the builders said. Odessa says it was so the bell-keeper's heart stays on the tower side.",
  "A second, smaller bell hangs silent in the tower — the apprentice bell. It has never been rung in anger, which the Temple counts a kind of record.",
  "The bell rope is replaced every year on the same day, and the old rope is cut into lengths and given to the crews. Crane luck.",
  "Somewhere in the bronze there's a flaw shaped — the founder swore — like a key. Bells in three other ports have the same flaw. Nobody discusses this.",
  "Odessa can name every Warden by the way they climb the tower stairs. 'You can hear the ruling in the steps,' she says.",
  "The bell hums at a pitch the Temple choir uses as their tuning note. They call it 'the bronze A.' It is not an A.",
  "After the old Warden died, the bell tolled once at midnight for a week. Odessa's book records it. Her hand, in the margin, only says: 'Not me.'",
  "The tower keeps a chair facing the harbor for the keeper's old age. Every keeper has sat in it exactly once — on their last day.",
  "Rain in the tower sounds like the bell dreaming of smaller bells.",
  "The founder's mark is inside the bell, where only the clapper and God can read it.",
  "A rope-burn scar runs around the tower floor where a keeper in the plague year rang the fever bell until his hands gave out. The Temple keeps it swept like an altar.",
  "The bell answers the chapel bell on feast days — great bronze to small iron, harbor to chapel, like an elder correcting a child kindly.",
  "Odessa oiles the ropes and talks to the bell the whole time, low, the way you talk to a horse you're about to ask a lot of.",
  "The tower's shadow at dusk points, on the equinox only, directly at the Salt Cells. The Temple says this is architecture. The cells say otherwise.",
  "There's a notch cut in the tower doorframe for every keeper, height by height, going back two hundred years. The keepers were getting taller. Odessa finds this ominous.",
];

const REAL_LIFE_DETAILS: string[] = [
  "A clerk is stamping the same form for the third time because the second stamp was 'too confident.'",
  "Somebody's entire job is carrying messages between two offices that share a wall. He is excellent at it and booked solid.",
  "A queue has formed at the Guild office for a permit to apply for a permit. The queue has its own regulars, its own jokes, its own mayor.",
  "A man is asleep at his desk with his eyes open, a skill the counting-houses quietly teach.",
  "Two factors are fighting over whose clerk made the error. The clerk knows. The clerk is at lunch.",
  "A woman is teaching her daughter to sign her name 'so it takes up room. Names that take up room get read.'",
  "Somebody has lost the key to the strongroom and is conducting the search with the calm of a man who hid it himself.",
  "A meeting of the harbor council has been adjourned three times for the same lunch.",
  "A watchman is writing up a report of an incident he mostly invented, because the form requires an incident.",
  "The Guild's suggestion box is nailed shut. This is not metaphorical. There are nails.",
  "A kid is doing his sums on the back of a wanted notice. The sums are better than the notice.",
  "Somebody has been 'about to retire' from the rope-walk for eleven years. The rope-walk has adjusted its expectations.",
  "A factor keeps two ledgers: the true one, and the one for his own peace of mind. He reads the second one at night, like a novel.",
  "The ferry queue has an etiquette older than the Watch: no saving places, no exceptions, one famous exception nobody mentions.",
  "A woman is mending nets and delivering, from long practice, a complete audit of every marriage on her street.",
  "Somebody's lunch has been stolen from the counting-house kitchen three days running. A committee has been formed. The committee has a suspect. The suspect is on the committee.",
  "A clerk has labeled the archive's shelves by year, then by disaster, because the years kept being ambiguous.",
  "Two old women are splitting a pastry with the precision of a border treaty. Observers are taking notes.",
  "A man reads the posted notices aloud for those who can't, charging nothing, adding commentary the notices did not include.",
  "The watch house kettle has a whistle everyone can identify by name. Morale is measured in its key.",
  "Somebody has finally fixed the post office step that everyone tripped on, and the street is quietly furious — it was a landmark.",
  "A girl is practicing her signature for when she's 'somebody.' She has filled a whole copybook. The signature is magnificent.",
  "A factor's apprentice is carrying four lunches, two ledgers, and one secret, and is proudest of the secret.",
  "The harbor's most honest scale belongs to a woman who sells feathers. Feathers. She still checks it against the Temple stone.",
  "A retired crane-man comes down every day to supervise the cranes he no longer works, and the crews — this is the miracle — let him.",
  "Somebody has put a chair out for the night watchman on the coldest corner, anonymously, every winter for a decade.",
  "A couple is arguing about money in the doorway, quietly, in the particular rhythm of people who have had this exact argument into a kind of dance.",
  "The barber knows everything. The barber says nothing. The barber's prices have not changed in twenty years, which is its own kind of power.",
  "A kid has a business collecting dropped buttons and returning them for a ha'penny. The Button Woman is watching this development with professional interest.",
  "Two clerks are racing to finish the day's copying. The prize is leaving first. The loser has been the same man for six years and has made his peace.",
  "A woman keeps the harbor's lost-property list in her head, complete, back to the Fever Winter. The Watch consults her like an oracle.",
  "Somebody is sweeping a doorstep that is already clean, because the sweeping is the point: it says the house is kept.",
  "A man has memorized the ferry schedule, the tide tables, and the council's sitting days, and is therefore a kind of public utility.",
  "The Gull's regulars have an unspoken seating constitution that has survived three owners and one fire.",
  "A young watchman is practicing his 'move along' in an alley, to a cat. The cat is unmoved, along.",
  "Somebody has written 'the Warden reads these' on the notice board, and now everyone writes the notices a little more carefully.",
  "A factor is teaching his parrot to say 'per the contract.' The parrot prefers 'Watch coming.' The market has chosen its side.",
  "An old woman inspects every coin she receives by biting it, including — with immense ceremony — ones from the Warden's own post.",
  "The archive's oldest clerk can find any document ever filed by smell. The young clerks test him. He has never failed. He has also never explained.",
  "A marriage is being negotiated at the next table with the same paperwork as a cargo contract, and both families seem happier for it.",
  "Somebody has been stood up at the ferry landing and is converting the experience, visibly, into a story they'll tell for years.",
  "A kid is selling 'genuine harbor fog, jarred.' The jars are empty. The jars are selling. Kasper has taken the boy aside for a talk about his future.",
  "The night-soil men have a guild, a banner, and the best seats at the Gull, because nobody in Vesskar is fool enough to argue with the night-soil men.",
  "A woman reads palms at the market and tells everyone the same fortune: 'You'll be surprised.' She has never been wrong.",
  "Somebody's goat has escaped again and is conducting its traditional tour of the market, to applause.",
  "A clerk is copying a document so secret he's not allowed to read it. He is reading it with his whole face.",
  "Two brothers have not spoken in nine years and conduct their entire feud through messages left with Nessa, who edits them for kindness.",
  "A man is buying flowers with the air of a general planning a campaign. The florist is briefing him like one.",
  "The harbor's best gossip network is the laundry lines: five districts of washing, read like flags by those who know.",
  "Somebody has fallen asleep in the chapel again. Anselm has a blanket for this exact purpose and a roster of regulars.",
];

const FUNNY_DETAILS: string[] = [
  "A watchman has arrested a scarecrow for loitering. In his defense, it was dressed as a factor and the resemblance was actionable.",
  "The Gull's house cat has a tab. It is, at present, the only tab at the Gull in perfect standing.",
  "Somebody has taught the market parrot a second phrase. The market is divided on whether 'per the contract' is an improvement.",
  "A factor is chasing his own hat across the square with the dignity of a man who has decided this is not happening.",
  "Two gulls are fighting over a crust with the commitment of duelists. A crowd is officiating.",
  "A kid has drawn a mustache on the notice board's portrait of the old Warden. The mustache is, everyone agrees, an improvement.",
  "A smuggler has been caught by his own mother, at the dock, at midnight, and the Watch let her handle it out of professional respect.",
  "Somebody's donkey has learned to open the stable latch and now runs a small, thriving extortion of the other donkeys.",
  "A watchman is standing very still because a gull has landed on his helmet and the whole street has agreed, silently, not to tell him.",
  "The bell choir's new anthem has been banned by Odessa for being 'catchy in a way that suggests intent.'",
  "A man is trying to sell the fog back to the harbor. He has a stall. He has a sign. He has, so far, one customer, who is also him.",
  "Two old men are racing snails on the pier with handicaps, pedigrees, and a trophy cup made from a thimble.",
  "A girl has set up a stall selling 'invisible ink' and is doing a trade that would shame the Guild.",
  "Somebody has hung a 'NO FISHING' sign on the counting-house window. The clerks are taking it personally.",
  "A dog has been elected, by acclamation of the dock kids, Harbor Master. His term is going well.",
  "A factor's wig is in the harbor. The factor is conducting business as if this were a choice he made.",
  "The market's most feared negotiator is nine years old and sells ribbons.",
  "A watchman has written himself a ticket for humming on duty. He is appealing it. To himself. It's going badly.",
  "Somebody has labeled the Salt Cells' gate 'The Gull' in chalk. The yard boss has left it up. Morale is a science.",
  "A crane crew has a tradition of saluting a particular cloud. Nobody remembers why. The saluting continues.",
  "A woman is selling 'Warden-proof locks' in the market. Kasper sells the picks for them two stalls down. Both are thriving.",
  "Two seagulls have stolen a watchman's lunch in a coordinated maneuver that the Watch is officially studying.",
  "A man has proposed marriage by semaphore from a crane top. The answer, by lantern, was 'ask properly.' The cranes applauded.",
  "The Temple cat, Verdict, has been caught sleeping in the collection plate. The congregation has voted to consider it a donation.",
  "A kid is running a protection racket for snowballs. It is winter. He has one client. The client is his brother. The brother is also the threat.",
  "Somebody has trained a pigeon to deliver tiny, furious notes. The notes are all addressed to the same factor. The factor is paying for the pigeon feed.",
  "A fortune-teller has predicted her own arrest, been arrested, and is now citing it as a credential.",
  "The Gull's piano has one key that plays a note nobody can identify. Pianists travel to hear it. Nessa charges them double.",
  "A factor has been arguing with a mirror-seller about whether he needs a mirror. The mirror-seller is winning by saying nothing.",
  "Somebody has chalked a hopscotch over the Ledger's doorstep. The collectors step around it. Every time. Even Corin.",
  "A watchman's horse has learned the patrol route and now does the first street alone if he's late.",
  "The market has a reigning hide-and-seek champion. She is forty-one. The title is contested every Bell Day.",
  "A man sells 'lucky stones' he picks up in front of the customer. The luck, he explains, is that you met him.",
  "Two grandmothers are feuding over a recipe neither will write down, which both claim to have invented, which is soup.",
  "A boy has been hired to follow a factor and narrate his day back to him at dusk, 'so he knows how it looked.' The factor pays extra for the honest days.",
  "Somebody has put a tiny hat on the harbor's oldest bollard. The bollard has never looked better. The hat is replaced each winter, anonymously.",
  "A crew is teaching the new boy the crane chant and has reached the verse that is just a list of men not to lend money to.",
  "The bell choir has a waiting list. The gulls, conducting their own auditions on the tower, do not.",
  "A stall sells 'maps to the Warden's heart.' They are blank. They are bestsellers in the warrens.",
  "A man has been banned from the Gull for arguing with the piano. The piano, Nessa notes, started it.",
];

const LEDGER_DETAILS: string[] = [
  "A clerk is teaching his apprentice the house style: 'We do not raise our voices. Voices are for people who cannot do arithmetic.'",
  "The Ledger's ink is a particular black that never quite dries. Clerks' cuffs carry it like a uniform.",
  "Somewhere on the Row there's a book of debts that have been forgiven. It is very thin. It is kept in a very thick safe.",
  "A collector is practicing a knock — two soft, one firm — the way musicians practice scales.",
  "The Ledger buys its paper from the Guild, its ink from the market, and its information from everywhere. Only the ink is paid for in coin.",
  "A debtor has sent the counting-house a cake. The clerks are debating whether it constitutes payment, a bribe, or a threat.",
  "The Row's oldest account is still open: one crossing, owed by a ferryman, from the year the harbor was founded.",
  "Somebody has paid a debt in full, in pennies, delivered by cart, as a statement. The clerks counted it without expression. It took two days.",
  "The Ledger's door has no handle on the outside. You knock. If you were expected, it opens. It always opens for the expected.",
  "A clerk keeps a private list titled PEOPLE WHO THANKED ME, for morale. It is not empty. It is not long.",
  "Interest day on the Row has a smell: hot wax, old paper, and other people's decisions coming due.",
  "The counting-houses observe the bell like everyone else — but four minutes early, by their clock, which is its own small declaration of independence.",
  "A young collector is being trained in the house manner: courteous, patient, and absolutely final. His instructor corrects his smile twice.",
  "The Ledger insures its debtors' lives — quietly, at cost. 'An asset is an asset,' the actuary says, 'until it's a tragedy. We price both.'",
  "Somewhere in the Row is a desk where Vex sat as a young bookkeeper. The clerks leave it empty, the way you leave a seat for a ghost at a feast.",
  "A widow has been paying her husband's debt a penny a week for six years. The Ledger accepts it without comment, and the account, somehow, never grows.",
  "The Row keeps a bell too — a handbell, for calling clerks. Its note is the great bell's, an octave up and a world colder.",
  "A debtor's child has drawn the counting-house in chalk: all windows, one door, and a cat. The clerks have voted to keep the drawing up.",
  "New clerks are given one instruction on their first day: 'The book is never wrong. When the book is wrong, correct the world.'",
  "The Ledger's tea is famous on the Row — strong, bitter, and served in cups with no handles, so you must hold them carefully or not at all.",
  "A factor is negotiating with the Ledger in a voice like a man defusing something. The clerks are taking bets in the back room, silently, in writing.",
  "On the last day of every month, one clerk stays late to copy the names of everyone who cleared an account that month into a clean book. Nobody ordered this. Nobody stops it.",
  "The counting-house cat, asleep on the strongbox, is named Compound. The clerks insist the name predates the joke.",
  "A sealed envelope has sat in the Ledger's dead-letter drawer for twenty years, addressed simply: THE WARDEN, WHEN IT'S BAD. Nobody knows which Warden. Nobody opens it.",
];

const WATCH_DETAILS: string[] = [
  "A young watchman is polishing his boots to Isolde's standard, which is to say, to a standard boots were not designed for.",
  "The Watch house keeps a roster of the harbor's dogs — names, territories, allegiances. It is updated weekly and treated as intelligence.",
  "Somebody has scratched the Watch house door at exactly gull height. The investigation is ongoing and entirely unserious.",
  "The night patrol's lantern oil is signed out in triplicate. The day patrol's isn't. Nobody admits to knowing why.",
  "A watchman is teaching the new recruit the patrol's real map: which doors have dogs, which have grandmothers, which have both.",
  "Isolde's notebook has a reputation in the Watch house like weather — everyone checks it before planning anything.",
  "The Watch keeps a chair in the cells for the chaplain, a stool for the advocate, and nothing at all for the Ledger's men. Policy is furniture.",
  "Two watchmen are arguing about the correct way to salute a Warden, with demonstrations. A third is judging, on points.",
  "The house cat, Warrant, sleeps on the duty roster and has seniority over four recruits.",
  "A patrol has adopted a stray lantern-dog — a dog that follows lanterns. He is now, officially, equipment.",
  "The Watch house kettle whistles in a key the whole street can name. When it stops — repairs day — the street feels it like a missing tooth.",
  "Somebody leaves the night patrol a hot pie on cold nights, in the same place, wrapped the same way. Yara has theories. Yara keeps them.",
  "The cells' oldest graffiti is a tide table. The second oldest is a review of the food. It is not kind. It is not wrong.",
  "A watchman writes poetry on night shift and burns it at dawn. The ash, the recruits swear, scans perfectly.",
  "The Watch drills on Bell Day eve so the harbor can sleep through anything. The harbor, fondly, stays up to watch.",
  "Isolde inspects the lanterns personally on fog nights. The lanterns, the men swear, burn straighter for it.",
  "The Watch house door has been replaced three times. Each time, the old door's knocker was kept. Tradition is a kind of armor.",
  "A recruit is learning the harbor's echoes: which alleys carry a shout, which swallow it. The lesson is taught by shouting.",
  "The patrol routes are drawn fresh each week by Yara, from memory, in a hand like wire. The men frame the old ones.",
  "At shift change the Watch house observes thirty seconds of complete silence for the old Warden. It was Isolde's order. It will outlive her.",
];

const GULL_DETAILS: string[] = [
  "The Drowned Gull's sign shows a gull, drowned, looking oddly pleased. The painter refused to explain and was paid double.",
  "Nessa keeps a bell behind the bar for last orders and a second, smaller bell for lies. The second bell gets more use.",
  "The Gull's dartboard has a debt-marker nailed to the bullseye. It's been there six years. Nobody throws at it anymore. That's the point.",
  "Every stool at the Gull has a regular, a history, and — if you sit wrong — a warning system.",
  "The tavern's soup is famous in three districts and its recipe is in Nessa's will, sealed, 'to be opened when I'm done being asked.'",
  "A smuggler, a watchman, and a factor share the Gull's corner table on Fridays under the oldest truce in Vesskar: the soup truce.",
  "The Gull keeps a shelf of single gloves, unpaid tabs, and one wedding ring 'in escrow.' Nessa's escrow is the safest vault in the harbor.",
  "Somebody carved a whole chess set from cork behind the bar during one long winter. The games on it are played for stories.",
  "The tavern's piano has one key that plays a note nobody can identify. Nessa charges pianists double and calls it rent.",
  "A wall of the Gull is given to chalk tallies — debts, darts scores, and one column nobody will explain labeled simply AGAIN.",
  "The Gull's cat is named Tab. Her tab is the only one in perfect standing. Both facts are related to Nessa's sense of humor.",
  "On the night the old Warden died, the Gull closed early — the only time in thirty years. The sign Nessa hung said: GONE TO HEAR IT FROM HIM.",
  "The Gull serves a drink called The Ledger: black, bitter, and it settles up with you later.",
  "There's a table at the Gull that seats exactly one and is always full — of whoever in the harbor most needs to be left alone.",
  "Nessa waters the Watch's drinks and strengthens the smugglers'. Both sides know. Both sides consider it the tax of neutral ground.",
  "The tavern's back door has seven locks and one rule: it opens for the desperate and the pursued, and Nessa decides which you are at a glance.",
  "A fiddle hangs over the bar with a sign: BREAK IN CASE OF WEDDING, FUNERAL, OR TUESDAY.",
  "The Gull's cellar holds, among the barrels, a chair, a lamp, and a deck of cards — for guests who need to be nowhere for a while.",
  "Somebody once paid a tab at the Gull with a small island. The paperwork is framed. The island is doing fine.",
  "The regulars have a song for when the Warden walks in. It changes with the Warden. Nessa conducts it with one eyebrow.",
  "The Gull's hearth has burned continuously for thirty years. The fire is older than three of the regulars and senior to all of them.",
  "A notice by the door, in Nessa's hand: NO FIGHTS, NO LEDGERS, NO APOLOGIES AFTER THE THIRD DRINK.",
  "The tavern's mirrors are all slightly too high, so you have to stand straighter to see yourself. Nessa calls it posture training.",
  "Every Bell Day the Gull serves one free bowl to anyone who asks, no names taken. The line goes around the building. The Ledger's men are in it, hats off.",
  "The Gull's roof leaks in exactly one place, onto exactly one stool, which is reserved — by custom — for whoever the harbor currently wants to humble.",
  "A deck of harbor cards is kept behind the bar: the Warden of Coins, the Hanged Factor, the Ferryman. The game they're for has been forgotten. The deck remains.",
];

// Generated dread, in small doses: the harbor's omens are combinatorial
// — a subject, a wrongness, a tail — so no two runs collect the same
// night twice. Most details are warm or funny. These are the minority
// that make a player sit back.
const OMEN_SUBJECTS = [
  "A gull", "The harbor water", "A lantern on the Steps", "The bell's shadow",
  "A child's chalk drawing on the counting-house wall", "The ferry lantern",
  "A cat on the Salt Cells' wall", "The fog off the river", "A rope hanging in the tower",
  "The mirror in the Gull's hall", "A drowned man's boots, left neatly on the pier",
  "The chalk door on the Veil Steps", "A music box somewhere in the warrens",
  "The old Warden's chair at the post",
];
const OMEN_WRONGNESS = [
  "faces the wrong way at dawn", "is warm to the touch", "has one too many reflections",
  "stopped, all at once, when you looked at it", "smells faintly of another house",
  "casts a shadow a half-second late", "is exactly where you left it, which is not where you left it",
  "seems to be listening", "has been counted twice by two different people, differently",
  "is dry in the rain", "moves only when the bell is silent", "knows your step",
];
const OMEN_TAILS = [
  "Nobody else mentions it. You decide not to be first.",
  "You don't write it in the journal. Some things you keep the way the harbor keeps its fog.",
  "Odessa, told about it later, just says: 'Again?'",
  "Bram poles past without looking, which tells you everything.",
  "It is probably nothing. The harbor is full of probably-nothings. They accumulate.",
  "You sleep fine. That's the part you keep thinking about.",
  "By morning it's ordinary again. By morning, most things are. That's how they get you.",
  "Sister Verity crosses herself — then, thoughtfully, crosses the other way too.",
  "The harbor has a word for this. The word is 'weather.' The word is doing a lot of work.",
  "You mention it to no one. The not-mentioning feels like a kind of payment.",
];

const BILL_OPENINGS = [
  "LOST:", "FOUND:", "NOTICE:", "WANTED:", "FOR SALE:", "REWARD:", "BY ORDER:", "MISSING:",
];
const BILL_SUBJECTS = [
  "one left glove, good leather, answers to nothing",
  "a black iron coin, DO NOT SPEND, return to the ferry landing",
  "a debt, small, old, and heavier than it looks",
  "the harbor's respect, briefly mislaid near the Market Quarter",
  "a wedding ring inscribed with the wrong name",
  "one apprentice, mostly trained, strong opinions",
  "a cat named Verdict, last seen judging the Temple steps",
  "the fourth verse of the crane chant, complete texts only",
  "a sealed envelope addressed to THE WARDEN, WHEN IT'S BAD",
  "my brother, who owes me, and knows it, and is reading this",
];
const BILL_TAILS = [
  "No questions asked. Questions answered.",
  "Apply at the Gull. Ask for the stool by the fire.",
  "The harbor thanks you. The harbor remembers.",
  "Discretion assured. Discretion, in fact, guaranteed in writing.",
  "Finder's fee: one favor, harbor standard.",
  "This notice will be removed when it is no longer true.",
  "Third posting. The first two were answered incorrectly.",
  "By bell-time Friday, or not at all.",
];

function generatedDetails(): { text: string; phase?: number }[] {
  const out: { text: string; phase?: number }[] = [];
  for (let i = 0; i < OMEN_SUBJECTS.length; i++) {
    for (let j = 0; j < OMEN_WRONGNESS.length; j++) {
      for (let k = 0; k < OMEN_TAILS.length; k++) {
        const text = `${OMEN_SUBJECTS[i]} ${OMEN_WRONGNESS[j]}. ${OMEN_TAILS[k]}`;
        out.push({ text, phase: (i + j) % 3 === 0 ? 3 : undefined });
      }
    }
  }
  return out;
}

function generatedBills(): string[] {
  const out: string[] = [];
  for (const o of BILL_OPENINGS) {
    for (const s of BILL_SUBJECTS) {
      for (const t of BILL_TAILS) {
        out.push(`A posted bill reads: "${o} ${s}. ${t}"`);
      }
    }
  }
  return out;
}

function buildDetails(): DetailDef[] {
  const list: DetailDef[] = [];
  const seenText = new Set<string>();
  const push = (d: Omit<DetailDef, "id">) => {
    if (seenText.has(d.text)) return;
    seenText.add(d.text);
    list.push({ ...d, id: `dt_${String(list.length + 1).padStart(3, "0")}` });
  };
  for (const [district, lines] of Object.entries(DISTRICT_DETAILS))
    for (const text of lines) push({ text, district });
  for (const [phase, lines] of Object.entries(PHASE_DETAILS))
    for (const text of lines) push({ text, phase: Number(phase) });
  for (const [weather, lines] of Object.entries(WEATHER_DETAILS))
    for (const text of lines) push({ text, weather });
  for (const c of CAST) {
    const habit = NPC_HABITS[c.id];
    if (!habit) continue;
    const first = c.name.split(" ")[0]!;
    for (const frame of HABIT_FRAMES) push({ text: frame(first, habit), npc: c.id });
  }
  for (const text of MARKET_DETAILS) push({ text, where: "market" });
  for (const text of PRISON_DETAILS) push({ text, where: "prison" });
  for (const text of HOME_DETAILS) push({ text, where: "home" });
  for (const text of SEA_DETAILS) push({ text });
  for (const text of BELL_DETAILS) push({ text, district: "temple" });
  for (const text of REAL_LIFE_DETAILS) push({ text });
  for (const text of FUNNY_DETAILS) push({ text });
  for (const text of LEDGER_DETAILS) push({ text, district: "ledger_row" });
  for (const text of WATCH_DETAILS) push({ text });
  for (const text of GULL_DETAILS) push({ text, district: "market" });
  // Fill to exactly 650 from the generated pools, omens first (they're
  // the spice), then posted bills — deterministic order, stride-picked
  // so the chosen ones spread across the whole pool.
  const omens = generatedDetails();
  const bills = generatedBills();
  const stridePick = <T,>(pool: T[], want: number, start: number): T[] => {
    const picked: T[] = [];
    const stride = Math.max(1, Math.floor(pool.length / Math.max(1, want)));
    for (let i = start; picked.length < want && i < pool.length; i += stride) picked.push(pool[i]!);
    for (let i = 0; picked.length < want && i < pool.length; i++) {
      if (!picked.includes(pool[i]!)) picked.push(pool[i]!);
    }
    return picked;
  };
  for (const o of stridePick(omens, 100, 7)) push({ text: o.text, phase: o.phase });
  for (const b of stridePick(bills, 62, 3)) push({ text: b });
  let extra = 500;
  while (list.length < 650 && extra < omens.length) {
    const o = omens[extra]!;
    push({ text: o.text, phase: o.phase });
    extra += 37;
  }
  return list.slice(0, 650);
}

export const DETAILS: DetailDef[] = buildDetails();
export const DETAILS_TOTAL = DETAILS.length;

/** Notice one small thing, if the moment holds one the Warden hasn't
 *  already collected. Returns the detail (and the caller records it),
 *  or null. `where` names the kind of moment: a street decision, the
 *  market, home rest, a prison day. */
export function pickDetail(
  s: GameState,
  where: "street" | "market" | "home" | "prison",
  roll: number,
): DetailDef | null {
  const found = new Set(s.detailsFound);
  const eligible = DETAILS.filter((d) => {
    if (found.has(d.id)) return false;
    if (d.district && d.district !== s.district) return false;
    if (d.phase !== undefined && d.phase !== s.phase) return false;
    if (d.weather && d.weather !== s.weather) return false;
    if (d.where && d.where !== where) return false;
    if (d.npc && s.dead.includes(d.npc)) return false;
    return true;
  });
  if (eligible.length === 0) return null;
  // Moments have their own texture: a prison day should mostly surface
  // prison details, a rest at home mostly home ones.
  const exact = eligible.filter((d) => d.where === where);
  if (exact.length > 0 && roll < 0.65) {
    return exact[Math.floor((roll / 0.65) * exact.length)] ?? null;
  }
  return eligible[Math.floor(roll * eligible.length)] ?? null;
}

// ------------------------------------------------------------------
// Ranks: the climb inside your own crew. Deeds bank rankScore —
// quests turned in, wars won, jackpots, recruits sworn, bail honored.
// Failure and betrayal spend it back down. Every rank pays and opens
// something concrete; the top one changes what the harbor calls you.
// ------------------------------------------------------------------

export interface RankDef {
  level: number;
  name: string;
  need: number;
  perk: string;
  income: number; // gold cut at every dawn
}

export const RANKS: RankDef[] = [
  { level: 0, name: "Unsworn", need: 0, income: 0, perk: "No colors, no cut. The crew is still an idea with a name." },
  { level: 1, name: "Runner", need: 10, income: 0, perk: "The crew's name opens small doors — fences and factors stop pretending not to know it." },
  { level: 2, name: "Hand", need: 25, income: 2, perk: "Income cut: 2 gold at every dawn from the crew's quiet businesses." },
  { level: 3, name: "Captain", need: 45, income: 4, perk: "Income cut: 4 gold a dawn. Captains get 5% better cargo prices at Fen's exchange, both ways." },
  { level: 4, name: "Underboss", need: 70, income: 6, perk: "Income cut: 6 gold a dawn. The Watch loses your paperwork more often — heat cools 2 faster every dawn, and clan members can be sent on errands of their own." },
  { level: 5, name: "Boss of the Harbor", need: 100, income: 9, perk: "Income cut: 9 gold a dawn. The harbor addresses you as Boss — in its notices, its prices, and its endings." },
];

export function rankOf(s: GameState): RankDef {
  let r = RANKS[0]!;
  for (const d of RANKS) if (s.rankScore >= d.need) r = d;
  return r;
}

export function nextRank(s: GameState): RankDef | null {
  const cur = rankOf(s);
  return RANKS[cur.level + 1] ?? null;
}

/** How the harbor addresses this Warden, rank-aware. */
export function addressOf(s: GameState): string {
  const r = rankOf(s);
  if (r.level >= 5) return "Boss";
  if (r.level >= 4) return "Underboss";
  if (r.level >= 3) return "Captain";
  return "Warden";
}

// ------------------------------------------------------------------
// Recruitment: the whole cast can be brought into the crew — not the
// 2 active ally slots, the wider clan. Gates are relationship,
// standing, deeds, or coin, and every gate says why when it refuses.
// ------------------------------------------------------------------

export function recruitGate(
  s: GameState,
  npcId: NpcId,
): { ok: boolean; reason: string; price: number } {
  const npc = CAST.find((c) => c.id === npcId);
  const name = npc?.name ?? "They";
  if (s.dead.includes(npcId)) return { ok: false, reason: "The dead don't swear oaths.", price: 0 };
  if (s.allies.includes(npcId)) return { ok: false, reason: "Already sworn as an active ally — the closest seat at the table.", price: 0 };
  if (s.clan.includes(npcId)) return { ok: false, reason: "Already crew.", price: 0 };
  if (npcId === "vex") return { ok: false, reason: "Vex doesn't join crews. Crews join Vex — that's the whole arrangement, and he finds your asking charming.", price: 0 };
  if (npcId === "tammas") {
    return (s.relationships.verity ?? 0) >= 30
      ? { ok: true, reason: "Sister Verity has argued his parole into existence; the lifer walks out blinking, and the crew gains the cells' whole memory.", price: 0 }
      : { ok: false, reason: "The Salt Cells keep him — unless Sister Verity (regard 30+) argues his parole. Lifers don't walk out on a Warden's say-so.", price: 0 };
  }
  if (npcId === "harrow") {
    return s.reputation >= 70 && s.factions.guild >= 50
      ? { ok: true, reason: "The old lion joins winners. It costs him nothing to say yes to you now, which is exactly why he does.", price: 0 }
      : { ok: false, reason: "Bartholomew Harrow joins winners only: Reputation 70+ and Guild standing 50+. He is watching your numbers, not your face.", price: 0 };
  }
  if (npcId === "rook") {
    return s.reputation >= 60
      ? { ok: true, reason: "Rook joins the stronger story. Vex will read this as the betrayal it is — she is counting on that, and so, perhaps, are you.", price: 0 }
      : { ok: false, reason: "Sable Rook doesn't defect downward. Reputation 60+ and she'll consider which climber is the horse worth riding.", price: 0 };
  }
  if (npcId === "fen") {
    return s.tradesMade >= 3 || (s.relationships.fen ?? 0) >= 20
      ? { ok: true, reason: "Fen respects a trading record (3+ trades) or a familiar face. The exchange's keeper inside your crew is worth more than his weight in manifests.", price: 0 }
      : { ok: false, reason: "Fen joins ledgers he's read: complete 3 cargo trades, or raise his regard to 20+.", price: 0 };
  }
  if (npcId === "roan") {
    const bounties = s.flags.filter((f) => f.startsWith("bounty_paid_")).length;
    return bounties >= 1 || (s.relationships.roan ?? 0) >= 20
      ? { ok: true, reason: "The board-keeper joins people who've worked his board. His papers become your papers.", price: 0 }
      : { ok: false, reason: "Roan trusts the board's evidence: work one paying bounty, or raise his regard to 20+.", price: 0 };
  }
  const rel = s.relationships[npcId] ?? 0;
  if (rel >= 35) return { ok: true, reason: `${name} already follows your lead in everything but name. The oath is a formality — and formalities matter in Vesskar.`, price: 0 };
  if (rel >= 15) return { ok: true, reason: `${name} is close, and coin closes the rest: a 20 gold signing gift, counted out in front of witnesses, harbor-style.`, price: 20 };
  return { ok: false, reason: `${name} doesn't know you well enough to swear (regard ${Math.round(rel)} — 15 opens talk of coin, 35 opens the oath itself).`, price: 0 };
}

// ------------------------------------------------------------------
// War: crews and factions clash over turf, and the map remembers.
// A declaration is a phase's work and a dawn's cooldown; strength is
// power, sworn blades, clan depth, and rank — against a house that
// has been fortifying since before you arrived.
// ------------------------------------------------------------------

export interface WarTarget {
  factionId: string;
  name: string;
  strength: number;
  turf: string; // district id taken on a win
  turfName: string;
}

export const WAR_TARGETS: WarTarget[] = [
  { factionId: "ledger", name: "the Pale Ledger", strength: 62, turf: "ledger_row", turfName: "Counting-House Row" },
  { factionId: "watch", name: "the Watch", strength: 58, turf: "veil", turfName: "the Veil Steps" },
  { factionId: "guild", name: "the Guild", strength: 55, turf: "market", turfName: "the Market Quarter" },
  { factionId: "docks", name: "the Dock Crews", strength: 45, turf: "docks", turfName: "the Dockyards" },
  { factionId: "temple", name: "the Bell Temple", strength: 40, turf: "temple", turfName: "the Temple Quarter" },
];

export function crewStrength(s: GameState): number {
  // The Warden's own training counts in a crew fight: what their
  // shaped Power adds over the raw stat, halved across both hands.
  const combat = combatProfile(s);
  const trained = Math.round(
    (combat.melee - Math.max(0, s.power) + (combat.shot - Math.max(0, s.power))) / 2,
  );
  return Math.round(
    s.power +
      Math.max(0, trained) +
      s.allies.length * 10 +
      s.clan.length * 6 +
      rankOf(s).level * 4 +
      (s.control.length > 0 ? 4 : 0),
  );
}

export function resolveWar(
  s: GameState,
  target: WarTarget,
  roll: number,
): { win: boolean; text: string; gold: number; health: number; heat: number; factionDelta: number } {
  const combat = combatProfile(s);
  const mine = crewStrength(s) + roll * 14;
  const theirs =
    target.strength +
    (target.factionId === "ledger" ? s.rivalPower / 5 : 0) -
    // A house thinks twice about a Warden who is hard to start on.
    (combat.intimidate ? 3 : 0);
  const win = mine >= theirs;
  if (win) {
    return {
      win: true,
      gold: 24 + Math.floor(roll * 18),
      health: -violenceTaken(6, s.skills),
      heat: 6,
      factionDelta: -14,
      text: `The clash for ${target.turfName} is short the way lightning is short. Your crew holds the ground when the lanterns come back on: ${target.name} withdraws in good order, counting its losses, and the district starts using your crew's name for the streets it took. War pays in coin, ground, and the harbor's revised opinion of who can be pushed.`,
    };
  }
  return {
    win: false,
    gold: 0,
    health: -violenceTaken(16, s.skills),
    heat: 10,
    factionDelta: -8,
    text: `${target.name} was ready — they are always ready; readiness is what a house IS. Your crew breaks off with its wounded and its pride in separate carts, and ${target.turfName} stays theirs, with interest: the harbor watched the Warden reach, and miss. Wars are tuition. This one was expensive.`,
  };
}
