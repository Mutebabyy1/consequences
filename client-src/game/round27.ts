// Round twenty-seven — the people, in person. Ten additions, all of
// them built INTO the harbor's existing systems rather than beside
// them:
//
//  1. VERBAL FINGERPRINTS — every named soul speaks in a voice of
//     their own: rhythm, formality, a tell under stress, and lines
//     only they would say. The voices ride scenes' context, letters,
//     and the Crier's quotes.
//  2. PERSONAL ARCS — ten of the cast carry a problem of their own,
//     moving on the world clock: help it, exploit it, or let it ride
//     and watch it resolve sideways without you.
//  3. LEGIBLE AMBITIONS — every named soul wants something stated,
//     and the wanting moves at dawn whether you watch or not.
//  4. PERSONAL SECRETS — earned at real trust, kept in the Codex,
//     usable three ways: comfort, protection, leverage. Misuse is
//     remembered like everything else in Vesskar.
//  5. LEARNABLE ROUTINES — where each soul is, by phase, once the
//     Warden has learned their rhythm. The same data tells the
//     freeform judge where a visit would find them.
//  6. BELL DAY — the annual festival, the whole cast in one place,
//     remembered year over year.
//  7. LETTERS YOU WRITE — composed in the panel or straight from
//     the freeform box, delivered on the world clock, answered in
//     the writer's own voice. A threat in writing is evidence.
//  8. HOSTING — your table, your guest list, their reasons.
//  9. AN APPRENTICE — Pip, taught by hand, on a road the teaching
//     shapes.
// 10. SCENE CAPTURE — any moment, kept as a card. A capture only
//     ever shows what the player themselves saw.
//
// Canon discipline: modern full sentences throughout; nobody is
// labeled anybody's friend or foe — standing is earned and shown
// as numbers and deeds. The quiet man is named NOWHERE in this
// book: his voice exists only behind the discovery gate, his
// secret does not exist at all, and no arc, ambition, or letter
// touches his plot.

import {
CAST,
applyEffects,
cassianDiscovered,
type Effects,
type GameState,
type NpcId,
} from "./types";
import { CONNECTIONS } from "./round24";

type R = { state: GameState; note: string };
const done = (state: GameState, note: string): R => ({ state, note });
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const firstName = (id: string): string =>
  CAST.find((c) => c.id === id)?.name.split(" ")[0] ?? id;
const fullName = (s: GameState, id: string): string =>
  id === "cassian" && !cassianDiscovered(s)
    ? "The quiet man"
    : (CAST.find((c) => c.id === id)?.name ?? id);

function withNews(
  s: GameState,
  headline: string,
  body: string,
  subject: string,
  slant: "for" | "against" | "plain" = "plain",
): GameState {
  // Round twenty-eight: same law as the Crier's own desk — an item
  // identical to the one just printed is not printed again.
  const prev = s.news[s.news.length - 1];
  if (prev && prev.day === s.day && prev.headline === headline && prev.body === body)
    return s;
  return {
    ...s,
    news: [...s.news, { day: s.day, headline, body, slant, subject }].slice(-40),
  };
}

// ================= 1. Verbal fingerprints =================

export interface VoiceProfile {
  rhythm: string; // how their sentences move
  formality: string; // their register
  tell: string; // what changes when they are under stress
  marks: string[]; // fingerprint phrases — theirs and nobody else's
  lines: string[]; // signature lines, used in letters & quotes
}

/** Every voice is authored off the person's own personality as the
 *  Codex states it. The marks are the fingerprint: a line carrying
 *  one of them could only have come from this mouth. */
export const VOICES: Partial<Record<NpcId, VoiceProfile>> = {
  mara: {
    rhythm: "Short, dry sentences with a laugh buried in them. She talks like weather is coming and she is the only one packed.",
    formality: "Dockside plain, captain's authority. No titles, no softening.",
    tell: "Under stress she gets funnier and quieter at the same time, and starts naming cargo — weights, counts, deadlines — like a rosary.",
    marks: ["manifest", "weather coming"],
    lines: [
      "Cargo first, feelings after. That is the manifest of my whole life, and it has never once sunk me.",
      "I can smell weather coming three days out, and trouble further. You smell like both, so talk fast.",
    ],
  },
  isolde: {
    rhythm: "Measured, complete sentences, each one filed as she says it. Pauses are deliberate — she lets silence do the arresting.",
    formality: "Official and exact. Rank, procedure, and the record, always.",
    tell: "Under stress her voice drops and slows, and every word comes out like it is being read into evidence.",
    marks: ["by the book", "my word as an officer"],
    lines: [
      "We do this by the book, or we do not do it in my uniform. There is no third way on my watch.",
      "You have my word as an officer: the report will say exactly what happened, and nothing the harbor wishes had happened instead.",
    ],
  },
  tomas: {
    rhythm: "Slow, warm, unhurried — sentences like a man setting down heavy things carefully. He finishes other people's sentences only to forgive them.",
    formality: "Elder's plain speech. Everyone is 'child' or called by name; nobody is 'sir' to Tomas.",
    tell: "Under stress he goes very quiet, and when he finally speaks hard, he speaks once. Crews have changed their minds on the strength of that one sentence.",
    marks: ["listen to an old man", "the cranes remember"],
    lines: [
      "Listen to an old man a moment. The cranes remember every crew that ever worked under them, and they are still deciding about yours.",
      "I have buried too many friends to waste anger, child. So when I spend it, I spend it all at once.",
    ],
  },
  sella: {
    rhythm: "Light, amused, precise — every sentence balanced like an entry, with the joke placed exactly where the number goes.",
    formality: "Salon-polite, counting-house exact. She calls people 'dear' the way other people say 'checkmate'.",
    tell: "Under stress she gets more charming and more exact at once — the smile widens as the arithmetic sharpens.",
    marks: ["both columns", "the numbers adore"],
    lines: [
      "Everything lands in both columns eventually, dear. Even you. Especially you.",
      "Do not look so wounded. The numbers adore you; it is only the totals that are rude.",
    ],
  },
  pip: {
    rhythm: "Fast, feral, funny — questions stacked three deep, then a conclusion arrived at by jumping. He trusts a sentence only if it does something.",
    formality: "None. Dock-kid direct, swearing like punctuation he has not been caught using yet.",
    tell: "Under stress he goes still and watches hands, not faces — a kid who learned early that hands are where intentions live.",
    marks: ["swear on the bell", "grown-ups"],
    lines: [
      "Swear on the bell, I didn't take it. Grown-ups always think it was me, which is how the real thief stays invisible.",
      "Grown-ups say 'later' when they mean 'no' and 'maybe' when they mean 'never.' I keep the real list.",
    ],
  },
  bram: {
    rhythm: "Unhurried to the edge of unsettling. Long pauses mid-sentence, like he is listening to the river finish its thought first.",
    formality: "River-plain. He addresses the water as family and people as passengers.",
    tell: "Under stress nothing changes at all, which is itself the tell: Bram at his calmest is Bram at his most serious.",
    marks: ["the river decides", "one passenger at a time"],
    lines: [
      "The river decides who crosses quick and who crosses slow. I just hold the pole and keep the count.",
      "One passenger at a time, friend. The crossing has rules older than the city, and I am not the one who argues with them.",
    ],
  },
  odessa: {
    rhythm: "Blunt, funny, graveyard-timed — she lands a line and lets the silence ring it out.",
    formality: "Bell-keeper plain. She swears at weather, machinery, and clergy with the same affection.",
    tell: "Under stress she talks to the bell instead of to you, which means she is deciding something she will not revisit.",
    marks: ["the bell says", "hush and listen"],
    lines: [
      "Hush and listen. The bell says more before breakfast than the council manages all week.",
      "People lie on a schedule. The bell says what time it actually is, and it has never once flattered anybody.",
    ],
  },
  kasper: {
    rhythm: "Cheerful patter, rapid and warm, prices falling out of him like change from a pocket. Every sentence is an open door.",
    formality: "Market-warm. Everyone is a friend, every friend is a customer, every customer is 'about to be delighted'.",
    tell: "Under stress the patter speeds up and the prices get honest — the only time Kasper's discounts are real is when he is frightened.",
    marks: ["for you, a price", "everything's for sale except"],
    lines: [
      "For you, a price I would not give my own brother — and I like my brother. Everything's for sale except the market itself.",
      "Look at it, hold it, love it — holding is free, loving is where the price starts being fair.",
    ],
  },
  yara: {
    rhythm: "Quick, bright, complete — reports delivered like she's proud of the grammar. Jokes under pressure, never instead of the facts.",
    formality: "Watch-crisp with a grin in it. 'Sir' and 'ma'am' used precisely, as tools.",
    tell: "Under stress she gets funnier and more formal at once, and starts giving the room status reports nobody asked for.",
    marks: ["boots on, then", "say it plain"],
    lines: [
      "Say it plain and say it once. Boots on, then we can talk about feelings.",
      "Report as follows: I am fine, the situation is not, and both of those are about to change in my favor.",
    ],
  },
  anselm: {
    rhythm: "Warm, tired, unhurried — sentences that make room for the other person to sit down inside them.",
    formality: "Kitchen-table pastoral. No doctrine at the door; soup is the whole liturgy until you ask for more.",
    tell: "Under stress he feeds people. A crisis in Anselm's infirmary is measured in how many bowls he has handed out.",
    marks: ["soup first", "sit, sit"],
    lines: [
      "Sit, sit. Soup first. Whatever you came to confess keeps better on a full stomach.",
      "I have heard every confession this harbor can produce. You would be amazed how many of them were just hunger wearing a costume.",
    ],
  },
  nessa: {
    rhythm: "Sharp, dry, perfectly timed — she talks like she's pouring: measure, cut, slide it across, next.",
    formality: "House rules, stated once. Warmth is real but it is rationed and she does the rationing.",
    tell: "Under stress her voice goes sweet, which every regular at the Gull understands as the last warning before the door.",
    marks: ["my house, my pour", "last call is when I say"],
    lines: [
      "My house, my pour, my rules. Last call is when I say it is, and I have not said it.",
      "I collect secrets the way other people collect bottles, love. The difference is I know exactly what's in every one.",
    ],
  },
  joren: {
    rhythm: "Burning and certain — declarations, not sentences. He talks like every conversation is the start of a march.",
    formality: "Crane-deck direct. Contempt for polish, reverence for his grandfather's name.",
    tell: "Under stress he invokes the dead — his grandfather first — and gets louder the less certain he is.",
    marks: ["my grandfather", "no more waiting"],
    lines: [
      "My grandfather waited his whole life for permission. No more waiting — not for me, not on my cranes.",
      "Say it to my face or don't say it at all. The cranes are listening, and they repeat everything.",
    ],
  },
  ines: {
    rhythm: "Clinical and dry, with the kindness placed underneath like a compress. Short assessments, exact dosages of honesty.",
    formality: "Apothecary-precise. Latin for plants, plain words for people, no words at all for nonsense.",
    tell: "Under stress she starts taking your pulse conversationally — touching a wrist mid-sentence, diagnosing while she argues.",
    marks: ["fevers break honestly", "hold still"],
    lines: [
      "Hold still. Fevers break honestly; people take practice, and you are out of practice.",
      "That wound is lying to you about how bad it is. Wounds do that. Sit down before it convinces you.",
    ],
  },
  vex: {
    rhythm: "Soft, slow, reasonable — the tempo of a man who has never once needed to raise his voice, because arithmetic raises it for him.",
    formality: "Counting-house courteous. People are accounts; ruin is arithmetic; mercy is a rounding error he does not make.",
    tell: "Under stress he gets more patient, which everyone who knows him understands is the most dangerous sound in Vesskar.",
    marks: ["in due course", "accounts settle"],
    lines: [
      "All accounts settle in due course. Yours is simply still accruing, and I am in no hurry at all.",
      "I do not threaten, my friend. I project. There is a difference, and the difference is why I sleep well.",
    ],
  },
  corin: {
    rhythm: "Calm, courteous, sad at the edges — terrible sentences delivered with perfect manners, like bad news on good paper.",
    formality: "Formal to a fault. Apologies placed precisely where other men put threats.",
    tell: "Under stress he apologizes more, and his hands go completely still — the stillness is the whole warning.",
    marks: ["I am sorry to say", "the paperwork of it"],
    lines: [
      "I am sorry to say the paperwork of it is already filed. It always is, with me. That is rather the tragedy of the position.",
      "You have my courtesy, for what it is worth. My employer has my obedience. I keep the two in separate pockets and it has cost me everything.",
    ],
  },
  lace: {
    rhythm: "Amused, theatrical, three sentences ahead — she answers the question you were about to ask and charges you for the one you did.",
    formality: "Salon-of-secrets register. Intimate and priced, both at once, always.",
    tell: "Under stress she gets simpler and kinder, dropping the theater entirely — the plainest Lace is the most frightened one.",
    marks: ["priced accordingly", "three sentences behind"],
    lines: [
      "You are three sentences behind me in this conversation, darling, and the truth is priced accordingly.",
      "Everyone in this city is a story they are paying someone not to finish. I am simply the most honest cashier.",
    ],
  },
  ana: {
    rhythm: "Steady, proud, dry dockside humor — short sentences, no wasted motion, exactly like her work on the rope-walk.",
    formality: "Plain and level. She does not curtsey to rank and does not accept pity at any price.",
    tell: "Under stress she counts — stitches, coins, names on her list — under her breath, and her hands keep working.",
    marks: ["who showed up", "no discounts on pity"],
    lines: [
      "I keep one list: who showed up. No discounts on pity, no credit for excuses — mine or anybody's.",
      "You want to help? Then be on the list. It is a short list and there is always room at the bottom for one more name.",
    ],
  },
  fen: {
    rhythm: "Jovial, exact, unsentimental — every sentence weighed before it's spoken, and he enjoys the weighing.",
    formality: "Exchange-floor friendly. Everything is a price; the only rudeness is pretending otherwise.",
    tell: "Under stress he polishes his little brass scale, over and over, and his jokes stop entirely.",
    marks: ["the scale says", "a price not yet said"],
    lines: [
      "The scale says what it says, friend. Every problem in Vesskar is a price not yet said out loud — including yours.",
      "Loyalty, mercy, silence — all priced, all tradable. The honest men are the ones who admit it before the haggling starts.",
    ],
  },
  verity: {
    rhythm: "Gentle, immovable, archivist-exact — she quotes people back to themselves, word for word, sometimes years later.",
    formality: "Soft-spoken legal precision. She never raises her voice; she raises the record.",
    tell: "Under stress she starts reciting — dates, names, exact words — like a woman reading the city its own diary.",
    marks: ["the story isn't finished", "I remember exactly"],
    lines: [
      "I remember exactly what was said, word for word. The story isn't finished — that is why I keep the words.",
      "Every person in a cell is a story the city hasn't finished reading. I am simply the one who refuses to skip to the end.",
    ],
  },
  roan: {
    rhythm: "Laconic to the point of art. Short sentences, long silences, everything paid in full and on the day.",
    formality: "Board-keeper plain. No opinion about your soul; several about your paperwork.",
    tell: "Under stress he gets shorter. A one-word Roan sentence is a complete weather system.",
    marks: ["paperwork first", "paid in full"],
    lines: [
      "Paperwork first. Paid in full, on the day, every time. That is the whole religion, far as I can tell.",
      "Board's full, prices are fair, and I don't chase men I wouldn't drink with. Two of those are lies I tell the Guild.",
    ],
  },
  ivo: {
    rhythm: "Watchful, amused, sideways — he talks like a man telling you a story he's been paid not to finish, and enjoying the not-finishing.",
    formality: "Veil Steps casual. Nicknames for everyone, real names for no one.",
    tell: "Under stress he jokes faster and his eyes go to the water — always the water, like it's a door he is measuring.",
    marks: ["paid not to finish", "the river gave me back"],
    lines: [
      "Whole city's a story I'm paid not to finish telling, friend. You want the ending, you talk to the woman who pays me.",
      "The river gave me back once. I don't push my luck with it — I just run its edges for the Widow and keep my feet dry.",
    ],
  },
  harrow: {
    rhythm: "Courteous, monumental, unhurried — sentences like foundation stones. He speaks of the harbor as a garden and people as seasons in it.",
    formality: "Patriarch formal. Doubt is not a register he owns.",
    tell: "Under stress he gets more courteous and starts speaking of people in the past tense, while they are still standing in front of him.",
    marks: ["insolvent", "my garden"],
    lines: [
      "I planted this harbor like a garden, Warden. Seasons come and seasons are composted. The only true sin here is to be insolvent — of coin, or of loyalty.",
      "You mistake my patience for softness. Gardens are patient. Gardeners are simply deciding what to prune.",
    ],
  },
  tammas: {
    rhythm: "Dry, patient, edited — nineteen years of conversation with nothing wasted in it. Funny the way deep water is funny.",
    formality: "Yard plain. Freedom is weather to him: real, important, not currently his concern.",
    tell: "Under stress he talks about the yard, the men, and the beans — the smaller the topic, the larger the feeling underneath it.",
    marks: ["the beans", "nineteen years"],
    lines: [
      "Nineteen years teaches a man to edit. My concerns are the yard, the men, and the beans, in that order on good days.",
      "Freedom's real, friend. So is weather. Neither one's my concern this week — the beans, though. The beans I can do something about.",
    ],
  },
  rook: {
    rhythm: "Bright, funny, hungry — charm with an audit running underneath it. She laughs like she's counting who else is laughing.",
    formality: "Ledger-polished casual. She can do counting-house or dockside and switches mid-sentence to test which one you're honest in.",
    tell: "Under stress the humor sharpens into inventory — she starts listing what everyone in the room owes, out loud, smiling.",
    marks: ["two sets of books", "collect both"],
    lines: [
      "I keep two sets of books: what everyone owes the Ledger, and what the Ledger owes me. I intend to collect both.",
      "Smile, Warden. Half the harbor's debts are just people who forgot they were allowed to say no to him.",
    ],
  },
  // The quiet man's voice exists in this book ONLY behind the
  // discovery gate (voiceOf refuses him before it). Nothing else
  // in round twenty-seven touches him: no secret, no arc, no
  // ambition, no letter unless the investigation has already
  // earned his name through its own chain.
  cassian: {
    rhythm: "Plain, exact, unadorned — sentences with nothing in them that is not load-bearing. He wastes no word because he has weighed them all.",
    formality: "None, and somehow that is more formal than ceremony. He never performs.",
    tell: "Under stress he gets plainer still, and starts answering questions you have not asked yet.",
    marks: ["in my experience, people", "the rest is negotiation"],
    lines: [
      "In my experience, people tell you who they are in the first minute. The rest is negotiation.",
      "You are asking the wrong question, but you are closer than anyone has been. Ask the next one.",
    ],
  },
};

/** The voice a soul speaks in — visible once the Warden has truly
 *  met them (any regard at all, ally, clan, or a chronicle full of
 *  them). The quiet man has no voice here before discovery. */
export function voiceOf(s: GameState, id: NpcId): VoiceProfile | null {
  if (id === "cassian" && !cassianDiscovered(s)) return null;
  const v = VOICES[id];
  if (!v) return null;
  const known =
    s.dead.includes(id) ||
    (s.relationships[id] ?? 0) !== 0 ||
    s.allies.includes(id) ||
    s.clan.includes(id) ||
    s.talks[id] !== undefined ||
    s.chronicle.some((e) => e.action.includes(firstName(id)));
  return known ? v : null;
}

// ================= 3. Legible ambitions =================

export interface AmbitionDef {
  goal: string;
  stages: [string, string, string]; // starting out / well along / within reach
  won: string;
  lost: string;
}

export const AMBITIONS: Partial<Record<NpcId, AmbitionDef>> = {
  mara: {
    goal: "Own the harbor's grain run outright — no Guild license, no partner, her flag on every barge.",
    stages: ["Buying hulls one at a time and saying nothing about why.", "Half the grain barges on the river answer to her captains now.", "One signature from the Guild away from the whole run."],
    won: "Mara Quill owns the grain run. The Lantern Fleet flies her flag on every barge, and the Guild buys passage like everyone else.",
    lost: "The Guild renewed the grain license over Mara's head for another ten years. She laughed at the funeral lunch and started buying hulls again the same week.",
  },
  isolde: {
    goal: "Clean the Watch from the inside, and retire with the law worth saluting.",
    stages: ["Quietly re-testing every officer's accounts and loyalties.", "Two corrupt sergeants gone, and the ranks have started policing themselves.", "The Watch is nearly the institution she describes in speeches. Nearly."],
    won: "The Watch stands clean under Isolde Brandt — recruits salute the law now, not the loudest purse in the room.",
    lost: "The rot outlasted her. Isolde keeps commanding, but the harbor watched her stop believing her own speeches, one dawn at a time.",
  },
  tomas: {
    goal: "See the dock crews chartered — their rights in writing, sealed, before he dies.",
    stages: ["Talking charter language on the crane decks, one crew at a time.", "A draft charter exists now, with Tomas's thumbprint on every page.", "The Guild's lawyers are reading it, which in Vesskar is a kind of applause."],
    won: "The dock crews are chartered. Tomas Reyes signed nothing — the crews insisted his name go FIRST, above the seal, where the cranes can see it.",
    lost: "The charter died in committee, the way good paper dies in Vesskar. Tomas keeps talking on the decks. The crews keep listening. It is not the same thing and everyone knows it.",
  },
  sella: {
    goal: "Take Harrow's chair at the Guild table — factor to patriarch in one lifetime.",
    stages: ["Collecting the votes of the junior factors, one favor at a time.", "Half the table owes her money or a secret. In the Guild those are the same currency.", "Harrow has started setting a place for her at smaller councils. The old man is doing arithmetic."],
    won: "Sella Vane sits in the patriarch's chair. Harrow retired 'to his garden' the same week, and the Guild's books have never been funnier or more exact.",
    lost: "Harrow named a nephew nobody had ever met. Sella smiled, poured, and began the count again from zero — out loud, so the room could hear the numbers.",
  },
  pip: {
    goal: "Get Ana off the rope-walk for good, and ship out on a real crew before he's grown.",
    stages: ["Hiding coins in three places and asking sailors questions they think are jokes.", "He knows every captain's name, every ship's route, and what a berth costs to the coin.", "A captain owes Tomas a favor, and Pip has started saying 'when,' not 'if.'"],
    won: "Pip shipped out on a real crew with his sister's blessing bought and paid for — Ana works her own hours now, and the harbor got a little quieter and a little poorer for it.",
    lost: "The berth went to a captain's nephew. Pip shrugged, moved his coins to a fourth hiding place, and started learning the next ship's crew list by heart.",
  },
  bram: {
    goal: "Die owning the crossing freehold — the ferry landing in his name, not the Guild's.",
    stages: ["Saving ferryman's coin in a tin he does not discuss.", "The freehold's price is written down somewhere, and Bram has seen the paper.", "His tin and the price are close enough now to make him careful."],
    won: "The crossing is Bram Tiller's, freehold and landing both. He changed nothing — same pole, same prices — except the deed, which he had framed and then used to line a drawer.",
    lost: "The Guild bought the freehold over his head and raised the tolls. Bram rows the same water, pays rent on his own landing, and talks to the river about it at length.",
  },
  odessa: {
    goal: "Cast a daughter bell for the tower before her hands give out.",
    stages: ["Hoarding bell-metal and arguing with the Temple council in that order.", "The foundry has her measurements and half her savings.", "The mold is poured and cooling. The tower holds its breath, which for a tower is saying something."],
    won: "A daughter bell hangs in the tower, cast to Odessa Rill's own measure. She rings them together on Bell Day and the harbor argues about which one is the mother.",
    lost: "Her hands gave out first. Odessa trained a novice to ring exactly the way she does, which the harbor understands to be her version of the same victory, at half the volume.",
  },
  kasper: {
    goal: "Buy the Night Market's charter outright and answer to no landlord again.",
    stages: ["Skimming his own tills — legally, cheerfully, and into a charter fund.", "The landlord has started drinking at the Gull and sighing near Nessa. A negotiation has begun.", "The charter's price and Kasper's fund are close enough to make him honest about prices, which frightens the regulars."],
    won: "The Night Market is Kasper Venn's, charter and cobbles. He raised no prices. He did rename every alley after a debt somebody once paid him late.",
    lost: "The landlord sold the charter to a counting house instead. Kasper keeps the market, pays the new rent, and smiles the exact same smile, which the regulars now understand cost him something.",
  },
  yara: {
    goal: "Hold a command of her own — a district watch, run her way.",
    stages: ["Volunteering for every dawn patrol and every thankless escort in the city.", "Isolde has started sending her to represent the Watch at the small councils.", "A district command is being discussed in rooms Yara is almost invited into."],
    won: "Yara Flint commands the dockside watch. Crime on her ground has developed a sudden interest in early nights and honest work.",
    lost: "The command went to a commander's cousin with half her record and twice her connections. Yara saluted, reported for dawn patrol, and started the count again.",
  },
  anselm: {
    goal: "Endow the infirmary so it never has to beg again — a fund no famine can empty.",
    stages: ["Putting aside every third coin the infirmary is given, and telling no one.", "Two merchants have quietly promised legacies. Anselm has the names in a book he keeps with the soup ladles.", "The fund is one good year from permanent. The harbor's sick have started calling it 'the second bell.'"],
    won: "The infirmary stands endowed. Anselm announced it by serving soup exactly as usual, which the Temple Quarter correctly understood as a parade.",
    lost: "A bad winter ate the fund down to the ladles. Anselm started the count again at the age of sixty-one, out loud, cheerfully, in front of the queue — and the queue started giving.",
  },
  nessa: {
    goal: "Own the Gull's building outright — not just the bar, the bricks.",
    stages: ["Buying the building one wall at a time, in other people's names, patiently.", "The landlord's heirs have started accepting her invitations to dinner.", "One signature and one bad winter for the landlord's family stand between Nessa and the deed."],
    won: "The Drowned Gull is Nessa Crowe's, bricks and beams. She celebrated by raising exactly one price: the one charged to men who snap their fingers at her staff.",
    lost: "An heir married into a counting house and the deed went with the dowry. Nessa keeps the bar, keeps the pour, and keeps a new list, which the heirs would not enjoy reading.",
  },
  joren: {
    goal: "Lead a crew of his own and out-run his grandfather's shadow doing it.",
    stages: ["Running crane crews by force of personality and keeping a list of who follows him twice.", "The young runners have started wearing their caps his way. Tomas has noticed. Everyone has noticed Tomas noticing.", "A crew of his own is one honest crisis away — the kind the harbor provides on schedule."],
    won: "Joren Pike leads a crew of his own, chartered and crane-proud. Old dockers say he runs it exactly like his grandfather, which he now accepts as the compliment it is.",
    lost: "The crew chose a steadier hand. Joren took it the way he takes everything — loudly, publicly, and then by working the hardest shift on the cranes for a month.",
  },
  ines: {
    goal: "Open a real hospital ward in the lower wards — beds, light, and no one turned away.",
    stages: ["Treating the lower wards out of her shop and keeping a list of every patient the walk to the Temple killed.", "A landlord on Crane Row has a building she wants, and she has started being polite to him, which alarms him.", "The ward has walls, a roof, and half its beds. The rest is money and permission, in that order."],
    won: "The lower-wards hospital is open — Ines Marlowe's name over a door that never closes. Fevers in the Crane Rows now meet somebody their own size.",
    lost: "The building went to a warehouse concern. Ines hung her list of the dead-by-distance in her shop window, updated it weekly, and let the harbor read it over breakfast.",
  },
  vex: {
    goal: "Retire the harbor's debt into permanence — a city that owes the Ledger forever, quietly, and calls it peace.",
    stages: ["Buying up small debts and forgiving none of them, ever, on principle.", "Half the harbor's paper now sleeps in his vaults, and the harbor has started to notice the quiet.", "What remains is the harbor's pride, which he prices separately and expects to buy last."],
    won: "The Pale Ledger holds the harbor entire. Vex Halloran retired the last independent debt in the city and the celebrations were, by his instruction, modest and catered.",
    lost: "The harbor's debts scattered beyond even his patience — too many hands, too many small freedoms bought and kept. Vex keeps collecting. The total, for the first time in his life, is going the wrong way.",
  },
  corin: {
    goal: "Pay off the last of what he owes — somewhere he never names — and put down the collector's coat for good.",
    stages: ["Sending most of every wage away, to an address he keeps in no book.", "The sum he names to no one has shrunk to something with an end he can see.", "One more season of collections stands between Corin Ash and a life he has not described to anyone, including himself."],
    won: "Corin Ash made his last payment and put down the coat. Where he went, the harbor does not know. The collections continued without him, a little less courteously.",
    lost: "The debt grew a fee, the way his kind of debt does. Corin keeps collecting, courteously, and the harbor watches a man pay a bill that is designed never to arrive at zero.",
  },
  lace: {
    goal: "Sell the last secret and buy silence — a house somewhere nobody knocks.",
    stages: ["Converting secrets into land, coin, and favors owed by people who do not knock.", "She has a house in mind. Three people know which one, and two of them are dead.", "The last secret is priced. What remains is finding a buyer who can survive owning it."],
    won: "The Widow Lace sold her last secret and vanished into a quiet house in a quiet street, and the Veil Steps have been measurably less interesting ever since.",
    lost: "The last secret turned out to be load-bearing — selling it would have brought a wall down on her own house. Lace keeps it, keeps smiling, and keeps the Steps.",
  },
  ana: {
    goal: "Pass the counting-house clerk's test and set her own hours for the first time in her life.",
    stages: ["Studying letters off cargo manifests by lantern light, hiding the primer in a rope coil.", "She can read a manifest faster than the foreman now, and has started correcting his totals in pencil.", "The clerk's test is scheduled. The rope-walk has opinions. Ana has a pencil."],
    won: "Ana of the rope-walk, no other name needed, passed the clerk's test first of her whole intake, and set her own hours the same week. Pip's grin was visible from the cranes.",
    lost: "The test went to a foreman's niece with half her letters. Ana went back to the rope-walk, kept the primer, and started teaching two other girls at night — which the counting house will eventually understand was the real examination.",
  },
  fen: {
    goal: "Become the exchange itself — the only scale in Vesskar, the price every price is checked against.",
    stages: ["Buying out small fences and folding their client lists into his own book.", "Half the harbor's gray goods cross his scale now, and the half that doesn't is lying about it.", "The Guild has started asking his price before setting theirs. He has started letting them wait a day for the answer."],
    won: "Fenwick Aldo IS the exchange. Goods that never crossed his scale are priced as rumors in Vesskar now, and Fen finds this arrangement, quote, 'adequate.'",
    lost: "A Guild crackdown scattered his network for a season. Fen weighed the loss on his little brass scale, pronounced it 'a price,' and started the book again from page one.",
  },
  verity: {
    goal: "Win Tammas Grey's rehearing — or prove the Salt Cells capable of mercy before she dies.",
    stages: ["Copying the old trial papers by hand, every page, the way she has for years.", "A new witness has been found, or an old one has started dreaming badly. Verity's letters have gone out.", "The rehearing has a date — or as close to a date as the Cells' court ever gives, which Verity describes as 'a weather forecast.'"],
    won: "Tammas Grey walked out of the Salt Cells after nineteen years, into a harbor that had been told his name by bell for a week. Verity carried his bag. He carried her books. Neither of them said much, and the Steps were crowded and quiet.",
    lost: "The rehearing was refused on a filing technicality nineteen years old. Verity copied the refusal into her book, word for word, and requested the forms to begin again. The clerk wept a little. She pretended not to notice, kindly.",
  },
  roan: {
    goal: "Retire the board with every name on it closed — no open paper, no unfinished business.",
    stages: ["Working the oldest bounties first, the ones everyone else calls archaeology.", "The board is down to its last season of names. Hunters have started asking what he'll do after, and he has started not answering.", "Three names stand between Roan Ibarra and an empty board."],
    won: "The bounty board at the Gull stands empty for the first time in living memory. Roan serves drinks under it now, badly, and refuses all advice on the subject.",
    lost: "New paper went up faster than old paper closed — the harbor's supply of unfinished business being what it is. Roan re-hung the board without comment and sharpened every pencil in the house.",
  },
  ivo: {
    goal: "Earn enough to refuse the Widow once — to her face — and live to enjoy it.",
    stages: ["Skimming nothing, saving everything, running errands with a private arithmetic running under them.", "He has a number. The number has a date now, which frightens him more than the river does.", "One good season stands between Ivo and the most expensive sentence of his life."],
    won: "Ivo refused the Widow Lace, once, to her face, on the Veil Steps, in daylight. She laughed for a full minute, paid him double, and told the Steps he was the only honest man in Vesskar — which ruined his rates and made his year.",
    lost: "The season went badly and the number moved. Ivo keeps running, keeps smiling, and has started telling the story of the refusal as if it already happened — practice, he says, for the real performance.",
  },
  harrow: {
    goal: "See the Merchant Guild chartered for a hundred years — an institution that no longer needs him.",
    stages: ["Rewriting the Guild's charter with his lawyers, clause by clause, like a man planting trees for a shade he'll never sit in.", "The junior factors have been made to memorize it. Sella can recite it backwards, which he pretends not to find ominous.", "The charter waits on the council's seal and one old man's signature. Both are, for once, the same errand."],
    won: "The Guild stands chartered for a hundred years. Harrow signed, sat back, and informed the table that they were now officially a season he had already composted — his highest compliment, delivered as an insult, as is traditional.",
    lost: "The council balked at the hundred-year clause and the charter waits another season. Harrow received the news like weather: noted, dressed for, and entirely unhurried.",
  },
  tammas: {
    goal: "Walk out of the Salt Cells a free man — or be carried out remembered by name, not number.",
    stages: ["Keeping the yard, the men, and the beans, and letting Verity work — patience as a legal strategy.", "His name is spoken at the hearings now, which the old lifers say is how it starts.", "The yard has started keeping a bag packed for him, against regulations and entirely in the open."],
    won: "Tammas Grey walked out. (See Verity Lorn's ambition — in Vesskar, some victories are shared property.)",
    lost: "The Cells kept him. The yard keeps his name anyway — the men see to that, in ways the administration has decided not to investigate.",
  },
  rook: {
    goal: "Hold the Creditor's chair — the whole Ledger, the whole harbor's paper, hers.",
    stages: ["Learning every account in the vaults, including the ones she is not supposed to know exist.", "Collectors have started bringing her their problems before they bring them to Vex. She has started solving them.", "The chair is being discussed in her hearing now, in the tone people use for weather they expect."],
    won: "Sable Rook holds the Creditor's chair. The harbor's paper changed hands without a single bell rung, and half the city learned it from their next collection notice — courteous, exact, and signed with her initials.",
    lost: "The chair went elsewhere, or nowhere, and Rook's two sets of books became three: what the Ledger owes her is now a volume of its own.",
  },
};

/** Where an ambition stands, in words a player can plan around. */
export function ambitionStage(def: AmbitionDef, progress: number): string {
  if (progress >= 70) return def.stages[2];
  if (progress >= 35) return def.stages[1];
  return def.stages[0];
}

// ================= 4. Personal secrets =================

export interface SecretDef {
  secret: string;
  comfort: string; // what happens when you simply hold it kindly
  protectCost: number; // gold to bury it properly
  protect: string;
  leveragePay: number; // what fear pays, once
  leverage: string;
}

/** Trust-gated: a secret is only ever SPOKEN at regard 50 or more,
 *  earned through conversation and evenings. There is no secret
 *  for the quiet man — none exists in this book — and none for
 *  Pip, who is twelve. */
export const SECRET_TRUST = 50;

export const SECRETS: Partial<Record<NpcId, SecretDef>> = {
  mara: {
    secret: "Mara scuttled a Guild grain barge herself, years ago, and let a dead captain take the blame. The Lantern Fleet's founding legend — the storm that made her — is a story she tells over her own handiwork.",
    comfort: "You say nothing clever. You refill her cup and talk about weather until the shaking in her hand stops. Some secrets don't want advice; they want a witness who stays.",
    protectCost: 15,
    protect: "Coin and favors, spent quietly: the one surviving manifest copy changes hands into yours, and then into the harbor fire. The dead captain keeps the blame, which he was beyond minding, and Mara keeps her fleet.",
    leveragePay: 30,
    leverage: "You name the barge. Mara pays the way captains pay weather — fast, fully, and with a look that files you under 'storms I will outlive, or not.' The money is real. So is the filing.",
  },
  isolde: {
    secret: "Isolde's younger brother is serving life in the Salt Cells under another name. She signs his transfer denials herself, every year, so no clerk ever connects the commander to the lifer — protection disguised as paperwork, at the price of her own sleep.",
    comfort: "You tell her the denials read as diligence, not cruelty, and that a brother who gets those papers signed on time, every time, has a sister on the wall. She stands very still, and then thanks you like an officer — which from Isolde is a shout.",
    protectCost: 15,
    protect: "A word in the right registry office, backed by coin: the brother's file is re-indexed under a third name, buried under a landslide of routine paper. Even Isolde couldn't find it now without a week and a warrant.",
    leveragePay: 30,
    leverage: "You mention the Salt Cells and a name that isn't on any roll she signs. Isolde pays without negotiating, and then informs you, by the book, that you are now a person her Watch will never again fail to see.",
  },
  tomas: {
    secret: "Tomas can no longer read. His eyes went the winter before last, and the charters he 'studies' are read to him by Pip, page by page, in the crane shed — a twelve-year-old is the dock elder's eyes, and both of them would die before saying so.",
    comfort: "You read him the day's notices aloud, casually, the way you'd read weather, and never once make it a kindness. Tomas listens with his whole face. 'Good print today,' he says, and you both let the lie stand like a friend.",
    protectCost: 10,
    protect: "You pay a Temple scribe to produce large-print charter copies 'for the archive.' The archive is one old man. The scribe is paid enough not to ask, and Tomas can hold his own paper again, close up, alone.",
    leveragePay: 20,
    leverage: "You mention, lightly, that the crews might enjoy knowing their elder's charter by heart is Pip's voice, not Tomas's eyes. The old man pays from the crew fund and looks at you the way cranes look at weather coming. The crews would not have cared. He would have. That's what you sold.",
  },
  sella: {
    secret: "Sella has skimmed the Guild's factor fees for nine years into a widows-and-orphans fund she runs entirely in secret — theft at felony scale, in a good cause, with perfect books. If the Guild audits her, the orphans eat well and she hangs.",
    comfort: "You do the sum out loud — nine years, two hundred families — and then you say the word she never allows herself: 'stolen well.' Sella laughs until she has to hold the desk. It is the first time anyone has done her arithmetic WITH her.",
    protectCost: 20,
    protect: "The fund is re-papered as a Guild charitable bequest, backdated through three clerks who owe you. Sella's theft becomes the Guild's generosity retroactively — the orphans keep eating, and the noose becomes a ribbon.",
    leveragePay: 35,
    leverage: "You quote her own fee percentage back to her, to the decimal. Sella pays smiling, the way she does everything, and both columns of her book gain a line with your name in it. Hers is the kind of book that always, eventually, balances.",
  },
  bram: {
    secret: "Years ago Bram ferried a condemned man across in the dark and let him run. The man sends one coin a year, from somewhere with no name on it. Bram keeps them in a tin he does not discuss, and rows a little slower past the gallows landing ever since.",
    comfort: "You sit with him through a crossing and talk about the river, and at the far side you say the man's name — which he told you once, drunk on grief — and Bram nods like a ferryman acknowledging a fare paid in full.",
    protectCost: 10,
    protect: "The yearly coins now route through a Temple alms box instead of the landing. If anyone ever traces them, they trace a charity. Bram rows past the gallows landing at his usual pace again.",
    leveragePay: 20,
    leverage: "You describe a tin, and a crossing, and a name. Bram pays without looking up from his pole. 'The river decides,' he says, 'who crosses quick and who crosses slow.' You understand you have just been scheduled.",
  },
  odessa: {
    secret: "Odessa rings the dawn bell ten minutes early, twice a month, on purpose — stolen daylight for the night crews coming off shift. It is the only law she has ever broken, and she would rather lose the tower than lose those ten minutes.",
    comfort: "You tell her the night crews call it 'Odessa's tithe' and plan their whole walk home around it. She pretends to be annoyed. The next dawn, the bell is eleven minutes early, and the tower pretends not to know either.",
    protectCost: 10,
    protect: "A word with the Temple council's timekeeper and a donation 'for the tower clock': the dawn bell's official time is quietly re-surveyed. Odessa's theft is now the schedule. Even the bell can't tell the difference.",
    leveragePay: 15,
    leverage: "You mention ten minutes, twice a month, to the Keeper of the Great Bell. Odessa pays with the expression of a woman memorizing a face for a very long winter. The bell, that dawn, is exactly on time, and somehow that is worse.",
  },
  kasper: {
    secret: "Kasper's cheer hides a Pale Ledger debt so large the Night Market itself is the collateral. If Vex calls it in, the market closes in a day and a hundred stalls go dark. His famous honesty about prices is real — it is also the sound of a man keeping his collateral valuable.",
    comfort: "You do the one thing nobody does for Kasper: you talk to him like a man, not a market. About nothing. For an hour. He keeps your cup full and his patter off, and it is the most honest conversation in the Market Quarter that week.",
    protectCost: 25,
    protect: "You buy a slice of the debt yourself through Fen's exchange and burn the paper in Kasper's office, in front of him. The market's throat is no longer entirely in one hand. Kasper cries laughing, then just cries, then sells you a melon at a loss.",
    leveragePay: 35,
    leverage: "You name the collateral. Kasper pays with his market smile at full wattage and his eyes doing different arithmetic entirely. The Night Market stays open. One stall in it will never sell to you again, and its keeper tells the others why, nightly.",
  },
  yara: {
    secret: "Yara failed the Watch's marksmanship standard twice, years ago, and a friend in the armory signed her card. Her aim is genuinely fine now — better than fine. The card is still a lie, and an audit would end her career over the signature, not the shooting.",
    comfort: "You take her to the practice yard at dawn and watch her put six shots through one hole, and then you say: 'The card's true now. It just arrived early.' Yara grins like a woman set down from a height.",
    protectCost: 15,
    protect: "A quiet re-test, arranged through channels and paid for in coin and favors: Yara passes the standard officially, on the record, this year. The old card becomes a clerical redundancy instead of a loaded weapon.",
    leveragePay: 25,
    leverage: "You describe a signature on a card in an armory file. Yara pays standing at attention, which is how she does everything she hates, and informs you the Watch's memory for faces has just improved considerably.",
  },
  anselm: {
    secret: "Anselm lost his faith years ago — all of it, one winter, quietly. He keeps the soup, the infirmary, and the services anyway. 'The harbor needs a priest-shaped man,' he says, 'and I am the shape it has. The soup is real. Let the rest be between me and the silence.'",
    comfort: "You tell him the soup is real, the infirmary is real, and the harbor has been fed by worse theologies than kindness with its doubts kept private. Anselm serves you the good bread, the kind he hides, and neither of you says the word 'amen' over it.",
    protectCost: 10,
    protect: "You arrange for a young, genuinely devout novice to be assigned to the infirmary — cover for the services, a true believer at the altar, and relief for a tired man who has carried a parish on an empty tank for years.",
    leveragePay: 20,
    leverage: "You say the word 'faith' to Father Anselm in a certain tone of voice. He pays from the poor box, which makes it the harbor's money and the harbor's sin, and his face does something you will think about on your deathbed. He would still feed you. That's the worst part, and you know it.",
  },
  nessa: {
    secret: "Nessa's husband is not dead. He is in the Salt Cells under a work name, and her famous widow's pours buy his protection inside — a chain of three hands, paid weekly, for eleven years. The Gull's best-kept secret is that its keeper is still married, and still paying for it.",
    comfort: "You learn his work name and use it once, correctly, in a toast nobody else understands. Nessa goes very quiet, then pours you the bottle she doesn't sell. 'Eleven years,' she says, 'and you're the second person to say his name in this room.'",
    protectCost: 20,
    protect: "The protection chain gets a fourth hand — yours, arranged and paid ahead for a full season. Three hands can be traced. Four is weather. Her husband's yard time gets safer and Nessa's pours get steadier.",
    leveragePay: 30,
    leverage: "You say 'widow' to Nessa Crowe with a question mark in it. She pays like she pours — steady hand, exact measure — and the Gull's door, which has been open to you at all hours, develops hours.",
  },
  joren: {
    secret: "Joren's grandfather — the dock saint he invokes daily — died a Guild informer, paid for naming crane crews. Joren found the letters last year and burned them, and has been louder about the old man ever since, the way you shout over a sound you can still hear.",
    comfort: "You tell him a man is not his grandfather's letters — that the crews follow Joren Pike, not a ghost. He works a whole shift in silence after that, and then buys you a drink with hands that have stopped shaking.",
    protectCost: 15,
    protect: "There was a copy. There is always a copy. Yours now — bought from a Guild clerk's estate sale and burned in the crane shed stove while Joren watches, saying nothing, feeding it page by page like it's a meal he owes it.",
    leveragePay: 25,
    leverage: "You quote a dead man's handwriting at his grandson. Joren pays in front of two crane men, smiling with all his teeth, and the whole dock hears about your price by dusk — he made sure of it. Some money costs more than other money.",
  },
  ines: {
    secret: "Twice, years apart, Ines dosed a violent husband with his own medicine — precisely, deniably, and with the full knowledge of the wives, who asked her. The harbor's wives know. The Watch suspects nothing. She keeps the two names in the back of her recipe book, under 'fevers.'",
    comfort: "You say the only thing there is to say: 'Fevers break honestly. Those two broke.' Ines closes the recipe book, gently, and makes you the tea she makes for people she has decided are safe.",
    protectCost: 15,
    protect: "The recipe book's last pages are re-copied in your hand — no. In a scribe's hand, with the names rendered as dosage notes. The originals go into the apothecary stove. What remains is a book about fevers, which is all it ever claimed to be.",
    leveragePay: 30,
    leverage: "You say 'fevers' the way she says it. Ines pays, clinically, exactly, and informs you that she keeps many recipes and excellent records of who has wronged her — a filing system, she says, is a kind of memory. The tea she serves you that day tastes of nothing at all, which you drink very carefully.",
  },
  vex: {
    secret: "Vex is dying — a slow thing in the gut, named by a physician in another port and known to almost no one. The Ledger's famous succession is not grooming. It is a countdown, and the reasonable voice never hurries because it is spending a currency more final than gold.",
    comfort: "You do not offer sympathy — he would price it. You offer him the only courtesy he respects: you treat him as a man with a deadline and negotiate accordingly, cleanly, without flinching. Something in him approves, the way a scale approves of an honest weight.",
    protectCost: 25,
    protect: "His physician's letters now travel under Temple seal through Anselm's infirmary — untraceable, deniable. The countdown stays his own property, which is the only way he has ever wanted anything.",
    leveragePay: 40,
    leverage: "You mention a physician in another port. Vex pays the largest sum in this book without blinking, and observes, pleasantly, that all accounts settle in due course. You believe him completely. That is the problem, and it will remain the problem.",
  },
  corin: {
    secret: "Every coin Corin earns collecting goes to the family of the first man he ever collected from — the one who didn't survive it. They don't know his name. He knows theirs, their rent days, their children's ages. It is not generosity. It is a sentence he is serving voluntarily, in installments.",
    comfort: "You tell him the family is well — because you checked, quietly, before you came. Corin Ash, who delivers other people's worst news with perfect manners, has to sit down. 'They are the only account,' he says, 'that I have ever wanted to close.'",
    protectCost: 15,
    protect: "The payments now route through the Temple's poor fund, anonymized past tracing. The family keeps receiving. The trail that could hang him for the appearance of it is gone.",
    leveragePay: 30,
    leverage: "You name a street and a rent day. Corin pays with both hands perfectly still, and apologizes — to you, for the inconvenience of his own blackmail. It is the most frightening courtesy you have ever received.",
  },
  lace: {
    secret: "The Widow Lace was born in the Salt Cells, to a mother serving life. The persona — the theater, the pricing, the three-sentences-ahead — is built over a prison cradle. Her horror of walls is not theater at all. It is the foundation.",
    comfort: "You say: 'The Steps suit you. Open sky suits you.' Nothing more. Lace drops the performance for a full minute — the plainest, kindest minute she owns — and then picks it up again like a fan, lighter for having set it down.",
    protectCost: 20,
    protect: "The old birth record in the Cells' registry is a page, and pages can be lost in a flood the registry genuinely had last spring — once a helpful clerk is paid to remember it correctly. The Widow's past becomes the Widow's property again.",
    leveragePay: 35,
    leverage: "You mention a cradle in a cell. The theater vanishes so completely it is like the woman leaves the room and sends her fear in her place. She pays. The Steps will be cold to you in ways that take months to itemize.",
  },
  ana: {
    secret: "Ana is teaching herself letters from cargo manifests at night, hiding the primer inside a rope coil. A rope-walk girl aiming at the counting house is, in the Guild's view, a kind of theft — of station. She studies like she's stealing, because as far as the harbor is concerned, she is.",
    comfort: "You bring her a manifest with the hard words already penciled in the margin — help disguised as paperwork. Ana reads it through twice, catches one of your spellings, corrects it without mercy, and glows for an hour.",
    protectCost: 10,
    protect: "The foreman receives a quiet word and a quieter gift: Ana's studying becomes 'manifest training,' official, in the open, on shift time. Theft of station, reclassified as initiative, because the right man was paid to rename it.",
    leveragePay: 15,
    leverage: "You mention a primer in a rope coil. Ana pays from coins that were meant for Pip's future, counting them twice out of habit, and her list — who showed up — gains a second column that night. You would not enjoy reading its heading.",
  },
  fen: {
    secret: "Fen's beloved brass scale is weighted — a hair light when he buys, a hair heavy when he sells. Nine years of hairs. It is the only dishonest thing he owns, in a life built on the claim that everything else is honestly priced, and he polishes it daily like a confession.",
    comfort: "You tell him every honest man in Vesskar has exactly one dishonest thing, and the ones who claim otherwise are lying about the count. Fen weighs this on the scale in question, pronounces it 'fair,' and laughs like a bell.",
    protectCost: 15,
    protect: "A Guild weights-inspection is coming. Yours is the warning, three days early, bought from a clerk — time enough for the scale to go on a long holiday and a certified twin to take its place. The original retires to a drawer, polished, unrepentant.",
    leveragePay: 30,
    leverage: "You ask him to weigh a coin twice — once each way. Fen understands instantly, pays with undiminished joviality, and informs you that your own price, in his book, has just been revised. Upward. In the column marked 'costs.'",
  },
  verity: {
    secret: "Verity was the young clerk who misfiled the appeal that left Tammas Grey in the Salt Cells for nineteen years. Her advocacy is not charity. It is a debt, paid in person, in installments of decades — and Tammas does not know, because she has never once let her guilt become his burden.",
    comfort: "You tell her the arithmetic she never permits herself: nineteen years of advocacy against one misfiling is not a debt anymore; it is a life's work, and the work is good. Verity recites the date of the misfiling from memory, and then, for the first time, does not recite what followed it.",
    protectCost: 20,
    protect: "The old registry copy of the appeal — the one with her young handwriting on the routing slip — is withdrawn into the Temple archive 'for preservation.' What remains anywhere is the court's copy, which names no clerk. Her debt stays. Her exposure doesn't.",
    leveragePay: 30,
    leverage: "You say a date, nineteen years old, that only the registry and Verity Lorn know. She pays with the stillness of a woman reading a sentence she wrote herself, and then asks, gently, whether you have considered what it costs a person to be the kind of person who sells that. You have not stopped considering it since.",
  },
  roan: {
    secret: "Roan once let a bounty go — a mother who killed the man the law wouldn't touch. He tore up the paper in front of her and has paid her rent, anonymously, every month since. The fairest man in Vesskar has exactly one crooked line in his book, and he balances it monthly.",
    comfort: "You tell him the board's fairness is why the harbor trusts it, and that a fairness with no mercy in it would just be arithmetic. Roan sharpens a pencil for a while. 'Rent's due Friday,' he says, to nobody, and something in his shoulders settles.",
    protectCost: 10,
    protect: "The rent payments now come from a Temple widows' fund that genuinely exists, funded by a donation that genuinely came from you. Her safety no longer depends on one man's monthly errand staying unnoticed for a decade.",
    leveragePay: 20,
    leverage: "You name a street where a woman lives unbothered. Roan pays in full, on the day, the way he does everything — and informs you the board accepts paper on anyone. Anyone at all. It is not a threat. It is a statement about the board, and it keeps you up at night anyway.",
  },
  ivo: {
    secret: "Ivo cannot swim. The Eel of the Veil Steps, who crosses the harbor daily on the Widow's errands, is terrified of the water — ever since the river gave him back as a boy, which is Lace's phrase and his whole religion. His loyalty to her is not bought. It is the gratitude of the drowned, walking around dry.",
    comfort: "You never mention water. You mention that the Steps have never had a faster runner or a truer one, and that some debts are just love with paperwork. Ivo grins sideways and runs your errand at double speed, whistling, on dry land the whole way.",
    protectCost: 10,
    protect: "His errands are quietly re-routed: the river crossings go to a boatman on retainer, the Steps work stays Ivo's. Lace receives a plausible story about 'efficiency.' Ivo receives a life in which the water is scenery again.",
    leveragePay: 20,
    leverage: "You say the word 'swim' to Ivo the Eel, conversationally. He pays with the grin wiped clean off, and the Steps' fastest runner becomes, for you, a man who is always just leaving when you arrive. Some doors don't slam. They just stop being where you left them.",
  },
  harrow: {
    secret: "Harrow's fortune began with a partner — a friend — ruined on a forged manifest. The original sin of the Merchant Guild hangs framed in his study, where he looks at it every morning. He calls it 'the first planting.' The friend's grandchildren sell fish in the market he owns.",
    comfort: "You say the thing no one at his table has ever said: 'You could pay the grandchildren.' Harrow regards you the way gardens regard weather, and a week later a fish stall's rent is, without explanation, forgiven in perpetuity. He will never thank you. The stall eats.",
    protectCost: 25,
    protect: "The framed manifest is replaced with a masterful copy; the original goes into the Guild vault's deepest drawer, where only a patriarch's order opens. His morning ritual continues. The evidence of it retires.",
    leveragePay: 40,
    leverage: "You describe a frame in a study. Harrow pays a patriarch's sum with a patriarch's calm and inquires, courteously, whether you have considered a career in gardening — 'so much of it,' he says, 'is deciding what to prune.'",
  },
  tammas: {
    secret: "Tammas Grey is innocent of the murder he serves for. He has known the real killer's name for nineteen years and will not say it: the man has a daughter, and the daughter reads to him on visiting days. He chose her childhood over his freedom, every day, on purpose. It is the freest decision in the Salt Cells.",
    comfort: "You don't argue with the choice — everyone argues with the choice. You ask about the books she brings, and you listen to a free man's conversation conducted from inside a cell, and the yard goes quiet around it like it's church.",
    protectCost: 15,
    protect: "The daughter's name is struck from the visitor rolls' public copy and her visits re-routed through the Temple. If the rehearing ever comes, no investigator will find her by paperwork. His nineteen years stay his own property.",
    leveragePay: 25,
    leverage: "You say a name in the Salt Cells yard, quietly. Tammas looks at you with the patience of a man who has edited every unnecessary word out of his life, and pays from his yard earnings — and the men of the yard, who miss nothing, miss you deliberately at every meal line for a month. The Cells have their own columns, and you are in one now.",
  },
  rook: {
    secret: "Sable Rook is Vex Halloran's daughter — by blood, unacknowledged, known to almost no one living. The famous grooming is a father testing an heir he will never name, and Rook knows it, and keeps her second set of books anyway. Especially the second set.",
    comfort: "You say: 'Heir or weapon, you're the only one in that house keeping honest books.' Rook laughs — really laughs, the uncounted kind — and for one conversation the audit under her voice goes quiet.",
    protectCost: 25,
    protect: "The one document that proves the blood — a midwife's registry page — changes custody into a Temple-sealed envelope with your seal over hers. If Vex ever moves to deny her, the denial now has a witness with nothing to gain.",
    leveragePay: 40,
    leverage: "You say the word 'daughter' in the counting house's hearing, quietly, to the one person it can destroy. Rook pays with her brightest smile and her full attention, both of which you now own a share of — her phrase, and she means it the way her father means things.",
  },
};

/** What the Warden can do about a known secret — and what it does
 *  back. Comfort and protection keep the trust; leverage spends it,
 *  once, at a price the whole harbor eventually hears about. */
export function useSecret(
  s: GameState,
  npcId: NpcId,
  how: "comforted" | "protected" | "leveraged",
): R {
  const def = SECRETS[npcId];
  if (!def) return done(s, "There is no secret of theirs in your keeping.");
  if (!s.r27.secretsKnown.includes(npcId))
    return done(s, "You don't hold anything of theirs yet. Secrets in Vesskar are earned at trust, not taken.");
  if (s.dead.includes(npcId))
    return done(s, `${fullName(s, npcId)} is gone. Their secret is the harbor's now, or nobody's.`);
  const used = s.r27.secretsUsed[npcId];
  if (used === "leveraged")
    return done(s, "You already spent this secret. What's left isn't trust; it's a debt they're deciding how to collect.");
  if (how === "protected") {
    if (used === "protected")
      return done(s, "Already buried, properly, by your hand. Some work only needs doing once.");
    if (s.gold < def.protectCost)
      return done(s, `Burying this properly costs ${def.protectCost} gold — clerks, copies, and silence all invoice. You hold ${s.gold}.`);
    const applied = applyEffects(s, {
      gold: -def.protectCost,
      npcs: { [npcId]: 4 },
      karma: 1,
    });
    return done(
      {
        ...applied.state,
        r27: {
          ...applied.state.r27,
          secretsUsed: { ...applied.state.r27.secretsUsed, [npcId]: "protected" },
        },
      },
      def.protect,
    );
  }
  if (how === "comforted") {
    if (used === "comforted")
      return done(s, "Already held, kindly, once. Trust doesn't need the same evening twice.");
    const applied = applyEffects(s, {
      npcs: { [npcId]: 6 },
      karma: 2,
    });
    return done(
      {
        ...applied.state,
        r27: {
          ...applied.state.r27,
          secretsUsed: { ...applied.state.r27.secretsUsed, [npcId]: "comforted" },
        },
      },
      def.comfort,
    );
  }
  // Leverage: the secret becomes money and fear, and stops being trust.
  const applied = applyEffects(s, {
    gold: def.leveragePay,
    power: 3,
    karma: -6,
    heat: 4,
    npcs: { [npcId]: -18 },
  });
  let next: GameState = {
    ...applied.state,
    dread: {
      ...applied.state.dread,
      [npcId]: clamp((applied.state.dread[npcId] ?? 0) + 25, 0, 100),
    },
    r27: {
      ...applied.state.r27,
      secretsUsed: { ...applied.state.r27.secretsUsed, [npcId]: "leveraged" },
    },
  };
  next = withNews(
    next,
    `A confidence, sold: ${fullName(next, npcId)} pays for silence`,
    `The Crier does not print the secret — even the Crier has a price — but prints the paying of it, which in Vesskar is the same story told in a mirror. ${firstName(npcId)}'s regard for the Warden is not what it was. It will not be again.`,
    npcId,
    "against",
  );
  return done(next, `${def.leverage} (+${def.leveragePay} gold. Their regard drops hard, your karma drops with it, and the Watch's book gains a line: secrets are surfacing around you.)`);
}

/** Earn a secret the only way Vesskar allows: be trusted. Called by
 *  the panel when regard is at the gate and the Warden asks what
 *  they've never told anyone. */
export function earnSecret(s: GameState, npcId: NpcId): R {
  const def = SECRETS[npcId];
  if (!def) return done(s, "Some people keep no secret the harbor hasn't already priced. Or they're twelve.");
  if (s.dead.includes(npcId)) return done(s, "The dead keep their secrets permanently.");
  if (s.r27.secretsKnown.includes(npcId))
    return done(s, "You already hold this one. It's in your Codex, under their name, where it stays.");
  const rel = s.relationships[npcId] ?? 0;
  if (rel < SECRET_TRUST)
    return done(
      s,
      `${firstName(npcId)} looks at you for a long moment and decides — kindly, but finally — that you are not there yet. Regard stands at ${Math.round(rel)}; the harbor's real secrets open at ${SECRET_TRUST}. Earn more of them first: evenings, aid, kept promises.`,
    );
  const applied = applyEffects(s, { npcs: { [npcId]: 3 } });
  return done(
    {
      ...applied.state,
      r27: {
        ...applied.state.r27,
        secretsKnown: [...applied.state.r27.secretsKnown, npcId],
      },
    },
    `It comes out slowly, the way true things do — not as a confession, exactly, but as a weight set down between you: ${def.secret} — It is yours to hold now. What you do with it will be remembered like everything else.`,
  );
}

// ================= 5. Learnable routines =================

export interface RoutineStop {
  district: string; // DistrictId
  doing: string;
}

/** Where each soul is, phase by phase — the same table the
 *  freeform judge reads when the Warden goes looking for someone.
 *  [Dawn, Day, Dusk, Night]. */
export const ROUTINES: Partial<Record<NpcId, [RoutineStop, RoutineStop, RoutineStop, RoutineStop]>> = {
  mirela: [
    { district: "drowned", doing: "At the tide bell before the first water moves, reading the marks" },
    { district: "drowned", doing: "In the Quarter, walking the causeways while the water allows" },
    { district: "drowned", doing: "In the drowned chapel, keeping the unnamed dead company" },
    { district: "drowned", doing: "On the chapel roof above the water, listening for the bell's second rope" },
  ],
  cato: [
    { district: "market", doing: "At the Harbor Board, chalking the day's first nails" },
    { district: "market", doing: "At the board, hearing complaints and judging them in the open" },
    { district: "docks", doing: "At the Gull, one stool, watching the board's day come home" },
    { district: "market", doing: "At home above the rope-walk, mending the board's book by lamplight" },
  ],
  nadia: [
    { district: "market", doing: "At the Pits, opening the ladder for the dawn bouts" },
    { district: "market", doing: "In the circle, chalk in hand, calling the day honest" },
    { district: "docks", doing: "At the Gull, holding the fighters' court" },
    { district: "market", doing: "At the Pits, alone, sweeping the circle she will not let anyone else sweep" },
  ],
  sef: [
    { district: "market", doing: "At the Gilded Hammer, appraising the night's first lot" },
    { district: "market", doing: "In the Market's back rooms, where provenance is argued" },
    { district: "market", doing: "At the block, warming the room with courtesy" },
    { district: "market", doing: "Counting the night's take, alone, every coin named aloud" },
  ],
  runa: [
    { district: "ledger_row", doing: "At the Registry, opening the great book before the clerks arrive" },
    { district: "ledger_row", doing: "In the Registry's hearing room, where the count is defended" },
    { district: "ledger_row", doing: "Walking a district with the book, correcting it in person" },
    { district: "ledger_row", doing: "At the Registry, ruling tomorrow's pages in her exact hand" },
  ],
  mara: [
    { district: "docks", doing: "Walking her barges at the Lantern moorings, checking lines and manifests" },
    { district: "docks", doing: "Aboard her lead barge or arguing freight rates on the grain decks" },
    { district: "market", doing: "Taking her supper where the captains eat, near the Night Market's edge" },
    { district: "docks", doing: "On the water if the tide serves; otherwise in the mooring shed, planning" },
  ],
  isolde: [
    { district: "ledger_row", doing: "At Watch headquarters on the Row, taking the dawn report" },
    { district: "docks", doing: "Walking inspection — the dockside watch answers to her in person" },
    { district: "ledger_row", doing: "In her office at headquarters, signing the day into the record" },
    { district: "ledger_row", doing: "At headquarters until late; the commander's lamp is the Row's last light" },
  ],
  tomas: [
    { district: "docks", doing: "On the crane decks before the first crew, listening to the harbor wake" },
    { district: "docks", doing: "Among the crews — settling rosters, loads, and small wars" },
    { district: "docks", doing: "In the crane shed with the charter papers and whoever needs an elder" },
    { district: "docks", doing: "At his cot by the crane shed, or walking the decks he can't sleep off" },
  ],
  sella: [
    { district: "ledger_row", doing: "At the Guild counting rooms, opening the day's books" },
    { district: "ledger_row", doing: "Factoring on the Row — clients, cargoes, and quiet percentages" },
    { district: "market", doing: "Dining where the merchants dine, doing business as dessert" },
    { district: "ledger_row", doing: "In her rooms above the counting house, with the second set of books" },
  ],
  pip: [
    { district: "docks", doing: "Running dawn messages along the crane rows for whoever pays in breakfast" },
    { district: "docks", doing: "Wherever the harbor's errands are — mostly the decks, the sheds, and trouble" },
    { district: "docks", doing: "Near Ana's rope-walk, timing his arrival to her shift's end" },
    { district: "docks", doing: "Asleep in the crane shed loft, or pretending to be, listening" },
  ],
  bram: [
    { district: "docks", doing: "At the ferry landing, poling the first crossing of the day" },
    { district: "docks", doing: "On the water, crossing and re-crossing — the river is his whole office" },
    { district: "docks", doing: "The last crossings, then oiling the pole at the landing" },
    { district: "docks", doing: "In the ferryman's hut by the landing, talking to the river through the door" },
  ],
  odessa: [
    { district: "temple", doing: "In the bell tower, ringing the dawn — ten minutes early, twice a month" },
    { district: "temple", doing: "Tending the tower and the ropes, or arguing with the Temple council" },
    { district: "temple", doing: "Ringing the evening bell from the tower, on time, pointedly" },
    { district: "veil", doing: "Walking the Veil Steps with a lantern, checking the candles people leave" },
  ],
  kasper: [
    { district: "market", doing: "Opening the Night Market's stores and counting the night's take" },
    { district: "market", doing: "Buying stock in the day markets, cheerfully, at prices that pain the sellers" },
    { district: "market", doing: "The Night Market in full voice — his stage, his stalls, his smile" },
    { district: "market", doing: "Still the market, until the last lantern argues him home" },
  ],
  yara: [
    { district: "docks", doing: "Leading the dawn patrol out of the dockside watch house" },
    { district: "docks", doing: "On patrol — docks first, then wherever the day's trouble is posted" },
    { district: "ledger_row", doing: "Reporting at headquarters, then drilling the evening watch" },
    { district: "docks", doing: "Night patrol on the dockside ground she intends to command someday" },
  ],
  anselm: [
    { district: "temple", doing: "In the infirmary kitchen, starting the soup before the bell" },
    { district: "temple", doing: "In the infirmary — beds, bandages, and whoever the harbor hurt" },
    { district: "temple", doing: "Evening rounds, then the small service nobody is required to attend" },
    { district: "temple", doing: "In the infirmary still, if anyone is dying; otherwise asleep above it" },
  ],
  nessa: [
    { district: "market", doing: "At the Gull, taking deliveries and reading the night staff's notes" },
    { district: "market", doing: "Buying for the house — fish, ale, and information, in that order" },
    { district: "market", doing: "Behind her bar at the Drowned Gull, where the harbor comes to confess" },
    { district: "market", doing: "The Gull until last call, which is when she says it is" },
  ],
  joren: [
    { district: "docks", doing: "On the cranes before his crew, making a point of being first" },
    { district: "docks", doing: "Running loads and arguments in equal measure on the crane decks" },
    { district: "docks", doing: "At the Gull's dockside tables or the crane shed, holding court for the young runners" },
    { district: "docks", doing: "Walking the decks he means to command, planning out loud to the water" },
  ],
  ines: [
    { district: "market", doing: "Opening the apothecary, setting out the day's tinctures" },
    { district: "market", doing: "In the apothecary — fevers, wounds, and wives with quiet questions" },
    { district: "docks", doing: "Her lower-wards rounds: house calls in the Crane Rows with her bag" },
    { district: "market", doing: "Above the shop, copying recipes and names into her book" },
  ],
  vex: [
    { district: "ledger_row", doing: "In the Ledger's vault rooms, reading the night's collections" },
    { district: "ledger_row", doing: "Receiving debtors on the Row — courteously, at length, memorably" },
    { district: "ledger_row", doing: "Dining alone in the counting house, doing arithmetic over good wine" },
    { district: "ledger_row", doing: "In his rooms above the vaults. The Ledger's lamps go out last on the Row" },
  ],
  corin: [
    { district: "ledger_row", doing: "Collecting the Ledger's paper at first light, list in hand" },
    { district: "market", doing: "Making his rounds — shops and stalls that owe, paid in courtesy and dread" },
    { district: "docks", doing: "The dockside collections, then a quiet drink he doesn't finish" },
    { district: "ledger_row", doing: "Writing up the day's collections in a hand like engraving" },
  ],
  lace: [
    { district: "veil", doing: "On the Veil Steps at dawn, when the grieving and the guilty both come early" },
    { district: "veil", doing: "Holding her informal court on the Steps — tea, candles, prices" },
    { district: "veil", doing: "The Steps at dusk are her prime market: confessions rise with the fog" },
    { district: "veil", doing: "Gone from the Steps. Where the Widow sleeps is one of her own secrets" },
  ],
  ana: [
    { district: "docks", doing: "Walking to the rope-walk before light, primer hidden, shoulders squared" },
    { district: "docks", doing: "On the rope-walk, working — the steadiest hands in the shed" },
    { district: "docks", doing: "Off shift: mending, feeding Pip, and being the household's whole government" },
    { district: "docks", doing: "Studying manifests by lantern light in the rope shed, when the shed is empty" },
  ],
  fen: [
    { district: "market", doing: "At the cargo exchange, opening his book before the porters arrive" },
    { district: "market", doing: "Weighing the harbor's gray goods on his little brass scale" },
    { district: "market", doing: "At the exchange's back room — the prices that aren't said out loud" },
    { district: "market", doing: "Counting the day in a locked room with one lamp and no witnesses" },
  ],
  verity: [
    { district: "temple", doing: "At the Temple, copying the day's hearing lists into her book" },
    { district: "temple", doing: "At the Salt Cells' visiting room, arguing for the condemned by name" },
    { district: "temple", doing: "Writing letters — to judges, to families, to the condemned themselves" },
    { district: "temple", doing: "In her cell of a room at the Temple, reading old trial papers by candlelight" },
  ],
  roan: [
    { district: "market", doing: "At the Gull before it opens, chalking the bounty board" },
    { district: "market", doing: "At the board, or out on the oldest name on it" },
    { district: "market", doing: "At the Gull — paperwork, payouts, and the occasional quiet word" },
    { district: "docks", doing: "Walking a slow round of the places his open bounties sleep" },
  ],
  ivo: [
    { district: "veil", doing: "Collecting the Widow's dawn messages from the Steps' hiding places" },
    { district: "market", doing: "Running errands across the quarters — fast, sideways, everywhere" },
    { district: "veil", doing: "Back to the Steps with the day's answers, priced and wrapped" },
    { district: "veil", doing: "Running the night messages, keeping to the dry streets when he can" },
  ],
  harrow: [
    { district: "ledger_row", doing: "In his study at the Guild house, looking at the framed manifest, then the day" },
    { district: "ledger_row", doing: "Holding the Guild table — audiences granted like weather" },
    { district: "ledger_row", doing: "Dining at the Guild house with factors who hope to be remembered kindly" },
    { district: "ledger_row", doing: "In the Guild house still. Patriarchs do not keep hours; hours keep them" },
  ],
  tammas: [
    { district: "temple", doing: "In the Salt Cells' yard at first count — the yard is his parish" },
    { district: "temple", doing: "The yard, the work detail, and the men — his whole country, governed well" },
    { district: "temple", doing: "The yard at evening count, then the long chess of the lifers' row" },
    { district: "temple", doing: "In his cell, reading what Verity's visits bring, or sleeping like a man at peace with arithmetic" },
  ],
  rook: [
    { district: "ledger_row", doing: "In the vaults before Vex, learning the accounts she isn't assigned" },
    { district: "ledger_row", doing: "Collecting for the Ledger — bright, funny, and impossible to refuse" },
    { district: "market", doing: "Where the harbor's young money drinks, being the future at them" },
    { district: "ledger_row", doing: "In the counting house, keeping her second set of books up to date" },
  ],
  cassian: [
    { district: "veil", doing: "Somewhere unremarkable, being unremarked" },
    { district: "market", doing: "Somewhere in the ordinary crowd, doing something ordinary" },
    { district: "veil", doing: "Somewhere quiet, watching the harbor be itself" },
    { district: "veil", doing: "Nowhere you have ever thought to look" },
  ],
};

/** Where a soul is right now, by their rhythm. The judge reads
 *  this; the player learns it. */
export function routineNow(s: GameState, id: NpcId): RoutineStop | null {
  const r = ROUTINES[id];
  if (!r) return null;
  return r[clamp(s.phase, 0, 3)] ?? null;
}

/** Has the Warden learned this soul's rhythm? By asking around,
 *  by standing where they stand at the right hour, or by knowing
 *  them well enough that they simply told you. */
export function routineLearned(s: GameState, id: NpcId): boolean {
  if (id === "cassian" && !cassianDiscovered(s)) return false;
  if (s.r27.routinesKnown.includes(id)) return true;
  if ((s.relationships[id] ?? 0) >= 30) return true;
  return false;
}

/** Learn a routine on purpose: ask around (once a day) or catch
 *  them in their own rhythm where you stand. */
export function learnRoutine(s: GameState, npcId: NpcId, via: "ask" | "meet"): R {
  if (npcId === "cassian" && !cassianDiscovered(s))
    return done(s, "Some people's rhythms are not yours to learn.");
  if (s.dead.includes(npcId)) return done(s, "The dead keep no hours anymore.");
  if (routineLearned(s, npcId))
    return done(s, `You know ${firstName(npcId)}'s rhythm already — it's written in your book, all four hours of the day.`);
  if (via === "ask") {
    if (s.r27.routineAskDay >= s.day)
      return done(s, "You've asked around enough for one day — the harbor notices a Warden taking attendance. Tomorrow, another name.");
    const next: GameState = {
      ...s,
      r27: {
        ...s.r27,
        routineAskDay: s.day,
        routinesKnown: [...s.r27.routinesKnown, npcId],
      },
    };
    return done(
      next,
      `It takes an hour of tea, porter-gossip, and one bought breakfast, but the rhythm assembles: where ${fullName(s, npcId)} is at dawn, at day, at dusk, at night. It's in your book now — visits, gifts, and worse can all be planned against it, the way the harbor plans against yours.`,
    );
  }
  const stop = routineNow(s, npcId);
  if (!stop || stop.district !== s.district)
    return done(s, `${firstName(npcId)} isn't in this district at this hour — not by their rhythm. Learn the rhythm first (ask around), or be where they are when they are.`);
  const next: GameState = {
    ...s,
    r27: { ...s.r27, routinesKnown: [...s.r27.routinesKnown, npcId] },
  };
  return done(
    next,
    `There — ${stop.doing.charAt(0).toLowerCase()}${stop.doing.slice(1)}. You watch long enough to learn the shape of it, and one hour of their day explains the other three. Their rhythm is in your book now.`,
  );
}

// ================= 2. Personal arcs =================

export interface ArcBeat {
  text: string;
  helpLabel: string;
  helpCost: number;
  helpNote: string;
  helpEffects: Effects;
  exploitLabel: string;
  exploitNote: string;
  exploitEffects: Effects;
  rideNote: string;
  rideEffects: Effects;
}

export interface ArcDef {
  id: string;
  npc: NpcId;
  title: string;
  openDay: number;
  beats: [ArcBeat, ArcBeat, ArcBeat];
  endHelped: string;
  endSideways: string;
  endExploited: string;
}

/** Ten of the cast carry a problem of their own. Each beat opens on
 *  the world clock; a beat left alone for four days resolves
 *  WITHOUT the Warden — usually worse, always sideways. Helping
 *  costs. Exploiting pays. Both are remembered. */
export const ARCS: ArcDef[] = [
  {
    id: "verity_debt",
    npc: "verity",
    title: "The Misfiling",
    openDay: 3,
    beats: [
      {
        text: "A registry clerk has retired, and his old papers are going to the burn lot at week's end. Somewhere in them is a routing slip in a young clerk's handwriting — the slip that sent Tammas Grey's appeal into a dead file nineteen years ago. Verity has heard. She is not sleeping.",
        helpLabel: "Buy the papers out of the burn lot",
        helpCost: 12,
        helpNote: "The lot costs 12 gold and one favor you now owe a porter. The slip is there — young handwriting, careful even then. You put it in Verity's hands yourself and watch nineteen years change temperature in her face.",
        helpEffects: { gold: -12, npcs: { verity: 5 } },
        exploitLabel: "Copy the slip, let the lot burn",
        exploitNote: "You copy the slip in a fair hand and let the originals burn on schedule. Verity never learns you hold her whole life in one page. That is rather the point of holding it.",
        exploitEffects: { flags: ["r27_holds_verity_slip"], karma: -2 },
        rideNote: "The burn lot went up on schedule. Verity stood in the Temple door and watched the smoke like a woman watching a ship she missed. The slip is ash. The debt is not.",
        rideEffects: { npcs: { verity: -2 } },
      },
      {
        text: "The messenger who carried the appeal all those years ago is dying in the lower wards, and he remembers the day clearly — whose hands he gave it to, and whose he didn't. His statement could reopen everything. His fever is reopening nothing; it is closing him.",
        helpLabel: "Pay Ines to keep him alive and take his statement",
        helpCost: 15,
        helpNote: "Ines Marlowe does not ask why a dying messenger matters. She keeps him three more days, lucid, and Verity takes his statement in her archivist's hand — every word, dated, witnessed. It is the strongest paper the case has ever had.",
        helpEffects: { gold: -15, npcs: { verity: 6, ines: 2 } },
        exploitLabel: "Visit him first, alone, and buy his silence",
        exploitNote: "He is too weak to refuse coin and too proud to refuse it angrily. The statement dies with him, unbought by anyone else, unspoken to anyone else. You tell yourself the case was hopeless anyway. The harbor is full of people telling themselves that.",
        exploitEffects: { gold: -6, karma: -4, npcs: { verity: -3 } },
        rideNote: "The messenger died in the night, kindly attended, entirely silent. Verity copied his name into her book with the date. Another page the city finished reading without her.",
        rideEffects: { npcs: { verity: -3 } },
      },
      {
        text: "The rehearing petition needs a sponsor with standing — someone whose name on the filing makes the court read it this year instead of this decade. Verity has the paper, the statement (or its absence), and no name but her own.",
        helpLabel: "Sign it yourself",
        helpCost: 0,
        helpNote: "You sign. The Watch notices, the Guild notices, and the court — most importantly — notices: the petition is read within the month. Whatever happens next, Tammas Grey's name is spoken in a courtroom again, by people paid to listen.",
        helpEffects: { heat: 3, reputation: 2, npcs: { verity: 8, tammas: 5 } },
        exploitLabel: "Sell your sponsorship to the Guild instead",
        exploitNote: "The Guild pays well for a name that then, regrettably, withdraws at the crucial week. The petition is buried in procedure so deep it has its own archaeology. Verity will learn whose signature is missing. She learns everything, eventually. It is her whole discipline.",
        exploitEffects: { gold: 25, karma: -5, npcs: { verity: -6 } },
        rideNote: "Verity filed alone. The petition was refused on a filing technicality nineteen years old — the same age as the wound. She copied the refusal into her book, word for word, and requested the forms to begin again.",
        rideEffects: { npcs: { verity: -2 } },
      },
    ],
    endHelped: "The rehearing has a date. Nineteen years after a young clerk's misfiling, the Salt Cells' longest case moves — because a Warden signed, paid, and carried paper like it mattered. Verity Lorn walks a little lighter. So, in his cell, does Tammas Grey, though nobody has told him why yet.",
    endSideways: "The Misfiling stays misfiled. The case waits another year, Verity copies another refusal into her book, and the harbor's longest debt stays open — accruing the only interest Vesskar never forgives: time.",
    endExploited: "Verity learned, in the end, whose hands her case passed through and what they charged for dropping it. She has not raised her voice. She has raised the record. Your name is in her book now, in the careful handwriting, under a date she will remember exactly.",
  },
  {
    id: "kasper_debt",
    npc: "kasper",
    title: "The Market's Throat",
    openDay: 4,
    beats: [
      {
        text: "The Pale Ledger has sent a valuer to price the Night Market — every stall, every charter, every cobble. A valuation is what a debt wears before it gets called in. Kasper is smiling twice as hard as usual, which the regulars have learned to read as a fire alarm.",
        helpLabel: "Stall the valuer in drink and detours",
        helpCost: 10,
        helpNote: "Ten gold of dinners, tours, and fascinating delays. The valuer files three days late with a hangover and a suspiciously warm opinion of the market's management. Numbers, like men, soften when fed.",
        helpEffects: { gold: -10, npcs: { kasper: 5 } },
        exploitLabel: "Offer the Ledger a sharper valuation yourself",
        exploitNote: "Your numbers are better than their man's and a Ledger clerk pays for quality. The valuation comes in high and precise — exactly the document a creditor wants before calling a debt. Kasper never learns whose arithmetic priced his throat.",
        exploitEffects: { gold: 15, karma: -3 },
        rideNote: "The valuer finished on time and priced the market like a man who has never eaten in it. The report went to the Row in a sealed folder. Kasper's smile, that week, had visible effort in it.",
        rideEffects: { npcs: { kasper: -2 } },
      },
      {
        text: "A repayment falls due — the big one, the quarterly one, the one the whole market's charter rides on. Kasper is short. Not much. Enough.",
        helpLabel: "Cover the shortfall",
        helpCost: 20,
        helpNote: "Your coin crosses his counter inside a melon crate, the way all the market's real business moves. The repayment lands in full and on time. Kasper sells you nothing for a week — everything you take is 'already paid,' and his book, for once, is lying kindly.",
        helpEffects: { gold: -20, npcs: { kasper: 8 } },
        exploitLabel: "Buy a slice of his debt through Fen's exchange",
        exploitNote: "Fen weighs your coin, weighs the situation, and sells you a slice of Kasper Venn's throat at a discount. You now own a piece of the Night Market's fear. It pays nothing yet. It appreciates in the dark, like all such instruments.",
        exploitEffects: { gold: -15, power: 3, flags: ["r27_holds_kasper_paper"], karma: -2 },
        rideNote: "Kasper sold two stalls to make the payment — the pickle widow's and the lamp man's, both 'voluntary,' both missed. The market is smaller this season, and a little of its light is gone.",
        rideEffects: { npcs: { kasper: -3 } },
      },
      {
        text: "The Creditor's office is deciding the market's year: extend the debt, restructure it, or call it. Men like Vex decide such things on evidence — and on who stands in the room when the evidence is read.",
        helpLabel: "Stand in the room for him",
        helpCost: 0,
        helpNote: "You stand surety in person — a Warden's name spoken for a market keeper's debt, in the Ledger's own rooms. It costs you standing with the Row and buys Kasper a year at survivable terms. The market stays lit. Kasper knows exactly what your name weighs; he has started, quietly, pricing his gratitude in your favor.",
        helpEffects: { factions: { ledger: 4 }, npcs: { kasper: 10 } },
        exploitLabel: "Call your slice in at the worst possible hour",
        exploitNote: "You call your slice during the hearing itself. The timing is exquisite and the payment is full — fear pays best when it is public. Kasper survives it, barely, smiling. The market learns what your friendship is denominated in.",
        exploitEffects: { gold: 30, karma: -4, npcs: { kasper: -12 } },
        rideNote: "The Ledger extended the debt a year, at worse terms, with a valuer's report attached like a stone. The market stays open. Its keeper's smile now has a landlord, and everyone can hear the rent in it.",
        rideEffects: { npcs: { kasper: -3 } },
      },
    ],
    endHelped: "The Night Market's throat is out of the noose for another year, and its keeper knows whose hands loosened it. Kasper Venn's gratitude is not sentimental — it is commercial, total, and permanently priced in your favor.",
    endSideways: "The market survives its year the way it survives everything: smaller, dearer, and smiling. The debt remains, the valuer's report remains, and the whole quarter walks a little more quietly past the counting house.",
    endExploited: "Kasper still smiles at you — the market smile, full wattage, priced accordingly. You made real money off his worst year. He has added your name to a list he keeps with his charter fund: people the market will remember at closing time.",
  },
  {
    id: "nessa_chain",
    npc: "nessa",
    title: "Three Hands",
    openDay: 5,
    beats: [
      {
        text: "The second hand in Nessa's protection chain — the man who carries her money into the Salt Cells — has been arrested on an unrelated charge. The chain has a gap in it, and inside the walls, gaps get filled by violence. Her husband's protection lapses at week's end.",
        helpLabel: "Bail the second hand out, quietly",
        helpCost: 12,
        helpNote: "Twelve gold and no questions at the watch house. The second hand walks out blinking and the chain closes again before anyone inside notices it was open. Nessa pours you the bottle she doesn't sell and says: 'Two people know his name in this room, now. Drink.'",
        helpEffects: { gold: -12, npcs: { nessa: 6 } },
        exploitLabel: "Take his place in the chain — and skim it",
        exploitNote: "You carry the money in yourself and keep a carrier's cut that nobody agreed to. The chain holds. Your pocket holds the difference. It is a small theft, professionally executed, from a woman who has been paying it faithfully for eleven years.",
        exploitEffects: { gold: 12, karma: -3, flags: ["r27_in_nessa_chain"] },
        rideNote: "The chain gapped for nine days. Inside, a yard fight found Nessa's husband the way yard fights find unprotected men. He lived. The Gull's pours were unsteady for a week, which the regulars noticed and said nothing about, kindly.",
        rideEffects: { npcs: { nessa: -4 } },
      },
      {
        text: "A new guard has rotated onto the lifers' row — a stranger to the arrangement, with a young family and an old mother's medical bills. The chain's third hand reports he is 'considering his position,' which is guard for: the price is about to change.",
        helpLabel: "Meet the new price yourself",
        helpCost: 18,
        helpNote: "Eighteen gold, delivered as a christening gift for a baby you've never seen, through a cousin who doesn't exist. The guard's position settles. His mother's bills get paid. The yard stays quiet. Everyone in this arrangement is lying to someone, and everyone in it can sleep.",
        helpEffects: { gold: -18, npcs: { nessa: 6 } },
        exploitLabel: "Remind the guard what happens to guards who reconsider",
        exploitNote: "You have a short conversation with a young guard about the harbor's memory for men who break arrangements with widows. His position settles for free. So does something in his face when he sees you, permanently.",
        exploitEffects: { heat: 3, npcs: { nessa: 2 } },
        rideNote: "The guard held out for double and got it — out of Nessa's own purse, which means out of the Gull's repairs, the good ale, and her one holiday in eleven years. The chain holds. Its keeper is thinner.",
        rideEffects: { npcs: { nessa: -3 } },
      },
      {
        text: "A transfer order has been drafted: her husband is to be moved to a mainland prison at month's end, where no chain of hers can reach. The order sits in a registry queue, unsigned, behind forty other papers. Paper can be buried. Paper can also be sold.",
        helpLabel: "Bury the order in the registry",
        helpCost: 15,
        helpNote: "Fifteen gold of clerks and misfiling, and the transfer order slides to the bottom of a queue that processes forty papers a year. He stays. Nessa learns the Gull's cellar has a bottle with two glasses' worth left in it, saved eleven years, and she opens it with you at the bar after closing.",
        helpEffects: { gold: -15, npcs: { nessa: 8 }, karma: 2 },
        exploitLabel: "Sell the order's existence to the Widow Lace",
        exploitNote: "Lace pays beautifully for a widow who isn't one. The transfer still goes through — your sale wasn't the order, only the secret — and now two of the harbor's best-kept things are in the same priced hands. Nessa will learn her husband is gone and her secret is merchandise on the same day.",
        exploitEffects: { gold: 20, karma: -5, npcs: { nessa: -8 } },
        rideNote: "The transfer went through on a grey morning. Nessa received the news standing behind her bar, poured a full measure for a customer who hadn't ordered, and worked the whole day without a word out of place. The Gull has been a little colder since, in a way no fire fixes.",
        rideEffects: { npcs: { nessa: -8 } },
      },
    ],
    endHelped: "Three hands, and now four: the chain that keeps a hidden husband alive inside the Salt Cells runs stronger than it has in eleven years, and its keeper counts you as the hand she'd trust with the whole weight. The Gull's door is open to you at hours it opens for no one else.",
    endSideways: "The chain holds, barely, at a cost its keeper pays in sleep and small necessities. Nessa Crowe keeps pouring. Her secret keeps. Her husband keeps — which, in the Salt Cells, is the whole of the law and the prophets.",
    endExploited: "Nessa knows. A woman who collects the harbor's secrets the way she does was always going to learn what you sold and what you skimmed. The Gull still serves you — her house, her pour, her rules — but the bottle she doesn't sell stays on its shelf when you come in, and last call, for you, comes earlier now.",
  },
  {
    id: "corin_payments",
    npc: "corin",
    title: "The Installments",
    openDay: 4,
    beats: [
      {
        text: "You have started noticing Corin Ash's route: collections all day for the Ledger, then one stop that is in no book — a modest street, a door he knocks at softly, an envelope he hands over like an apology. The Collector pays someone. Regularly. Personally.",
        helpLabel: "Offer to carry one payment safely",
        helpCost: 0,
        helpNote: "He refuses twice, out of manners, and accepts the third time, out of exhaustion. The envelope is light. The street is ordinary. The woman who takes it does not ask your name, and you understand you have been handed a piece of a man's soul in an envelope, and you deliver it like mail.",
        helpEffects: { npcs: { corin: 6 } },
        exploitLabel: "Follow him and learn the address",
        exploitNote: "You learn the street, the door, the rent day, and the children's names from a neighbor's gossip. You now hold the softest target in the Ledger's hardest man's life. Information like this doesn't expire. It appreciates.",
        exploitEffects: { flags: ["r27_knows_corin_address"], karma: -2 },
        rideNote: "A payment was robbed off a relief carrier Corin hired when his own route ran long — taken at knifepoint two streets from the door. Corin paid double the next month, out of his own wage, without telling the family why the envelope was heavier. His route got longer. His coat got heavier.",
        rideEffects: { npcs: { corin: -3 } },
      },
      {
        text: "The family is moving — a better room across the quarter, the children into a school with a roof that holds. Corin's payments must find them without a trail: no forwarding note, no questions at the old door, nothing the Ledger's other eyes could follow.",
        helpLabel: "Find the new address through your own people",
        helpCost: 8,
        helpNote: "Eight gold of porters, school clerks, and landladies' tea. The new address reaches Corin folded inside a collection receipt, and the payments resume without a missed month. He thanks you with the terrible formality of a man who has been given back his own secret, intact.",
        helpEffects: { gold: -8, npcs: { corin: 7 } },
        exploitLabel: "Intercept one payment on the old route",
        exploitNote: "The relief carrier is careless and the envelope is light and no one can prove anything. Eighteen gold. A family's rent, converted. Corin will pay it again out of his wage — you know that about him now, which makes the arithmetic of what you did very precise.",
        exploitEffects: { gold: 18, karma: -5, npcs: { corin: -4 } },
        rideNote: "A payment went astray in the move — misdirected, then pocketed by a landlord's clerk. The family missed a month's rent and the children missed a term's start. Corin found the clerk himself. The clerk's account was settled in full, with courtesy.",
        rideEffects: { npcs: { corin: -4 } },
      },
      {
        text: "The installments are nearly done — the sum Corin set himself, years ago, is one payment from closed. He has carried it alone for so long that finishing it frightens him more than carrying it did. Some men don't know who they are without their sentence.",
        helpLabel: "Carry the final payment with him",
        helpCost: 0,
        helpNote: "You walk the route together, two men delivering an envelope. The woman at the door is older. The children are tall. Corin knocks softly, hands it over, and says the only thing he has ever said to her: 'The account is closed.' Walking back, he weeps with perfect manners, apologizing for the weather in his eyes.",
        helpEffects: { npcs: { corin: 10 }, karma: 3 },
        exploitLabel: "Tell the Ledger where its collector's heart lives",
        exploitNote: "A Ledger clerk pays 25 gold for the street, the door, and the rent day — leverage over their own collector, filed for a rainy year. Corin will feel the leash the first time he hesitates on a collection and a supervisor mentions the weather on a certain street.",
        exploitEffects: { gold: 25, karma: -5, npcs: { corin: -8 } },
        rideNote: "Corin finished alone, a month late, on a route he walked by heart. The account closed without witness. He keeps collecting for the Ledger — the coat fits differently now, and only he knows why, and he is deciding what a man does with the rest of a life.",
        rideEffects: { npcs: { corin: -2 } },
      },
    ],
    endHelped: "The installments are closed, and the man who carried them knows he did not close them alone. Corin Ash's courtesy to you has lost its sadness and kept its precision — which, from him, is a kind of knighthood.",
    endSideways: "The payments continue, or conclude, in the privacy Corin Ash built around them. His sentence runs its course. The harbor's most courteous man remains its most courteous mystery, and his route stays his own.",
    endExploited: "Corin knows — collectors always learn where the leak is; it is literally his profession. He has not threatened you. He has apologized to you, twice, for 'any awkwardness,' and begun keeping his book in a new hand you cannot read. You are in it. You will never see the page.",
  },
  {
    id: "ivo_river",
    npc: "ivo",
    title: "The Dry Route",
    openDay: 3,
    beats: [
      {
        text: "The Widow has given Ivo a night package that has to cross the river — not the bridge, the river, in the dark, in silence. Ivo the Eel, who cannot swim, is standing on the landing at dusk with the package under his coat, joking at twice his usual speed.",
        helpLabel: "Row him across yourself",
        helpCost: 0,
        helpNote: "Bram lends the boat without a word and watches you go with the expression of a man approving a timetable. Ivo talks the whole way across — fear at full patter — and delivers the package with dry feet and a story he'll tell as a joke for years. The joke's hero is not himself, which is how you know it cost him to tell it.",
        helpEffects: { npcs: { ivo: 6, bram: 2 } },
        exploitLabel: "Tell Lace his fear, 'so she can plan around it'",
        exploitNote: "The Widow receives the information the way she receives everything: as inventory. Her planning around it consists of three more river errands that week, each 'unavoidable.' Ivo runs them all. Something in his sideways grin, afterward, has a crack in it.",
        exploitEffects: { npcs: { lace: 3, ivo: -8 }, karma: -3 },
        rideNote: "Ivo crossed in a borrowed coracle, shaking so hard the package got wet at the corners. It was delivered late and slightly river-marked. Lace's displeasure was expressed as a new errand, longer, also wet.",
        rideEffects: { npcs: { lace: -2, ivo: -2 } },
      },
      {
        text: "The river route has become regular — twice a week now, always at night, always 'the last time.' The Widow's business is growing, and its whole logistics department is one terrified young man and a boat he doesn't own.",
        helpLabel: "Put a boatman on retainer for the route",
        helpCost: 12,
        helpNote: "Twelve gold sets up a quiet arrangement: a boatman, a schedule, a plausible story about efficiency. Ivo's errands become Steps-work and dry streets. He brings you the news of the Steps a full hour faster now, out of a gratitude he disguises as professionalism.",
        helpEffects: { gold: -12, npcs: { ivo: 7 } },
        exploitLabel: "Charge Ivo weekly for your silence about the water",
        exploitNote: "He pays with the grin wiped clean off — 15 gold, the first installment of a private tax. The Steps' fastest runner now runs one errand a week for you, free, forever: keeping you pleased. It is efficient. It is also the exact shape of the thing that was done to him, and some part of you noticed that.",
        exploitEffects: { gold: 15, karma: -4, npcs: { ivo: -6 } },
        rideNote: "Halfway across on a bad night, the package went in the river. Ivo went in after it — Ivo, who cannot swim, went in after the Widow's package, and Bram's pole found him more by grace than aim. The package was recovered. Something in the boy was not, entirely.",
        rideEffects: { npcs: { ivo: -4, lace: -3 } },
      },
      {
        text: "A storm night. The river is up, the bridge watch is doubled, and the Widow's package absolutely cannot wait for weather. She is asking Ivo to cross in it. She is asking with the particular calm of a woman spending someone else's courage.",
        helpLabel: "Cross with him in the storm",
        helpCost: 0,
        helpNote: "It is the worst crossing of your life and you have had some. Halfway over, with the boat bucking and his hands white on the gunwale, Ivo stops joking entirely — and rows. Badly, bravely, in rhythm with you. On the far bank he sits down in the mud and laughs like a man who has just been given back something. The river gave him back twice now. He intends to stop asking.",
        helpEffects: { health: -4, npcs: { ivo: 10, bram: 3 }, karma: 2 },
        exploitLabel: "Refuse, publicly — let him go alone",
        exploitNote: "You decline in front of the Steps' evening crowd, with reasons that sound like wisdom. He goes alone. He survives — Bram again, and grace — but the story the Steps tell is about the Warden who watched from the dry side, and stories on the Steps are a currency you are now short of.",
        exploitEffects: { npcs: { ivo: -10, lace: -3 }, karma: -2 },
        rideNote: "Bram rowed him across without being asked, the way Bram does things — as if the river had simply scheduled it. Ivo delivered the package, walked home the long dry way, and has been quieter on the Steps since, in a way the Widow is still pricing.",
        rideEffects: { npcs: { ivo: 2, bram: 2 } },
      },
    ],
    endHelped: "Ivo's route runs dry now — boatmen, schedules, and a young man whose courage is spent on things he chose. He is still the fastest runner on the Steps. He is also, on storm nights, at home, and he credits the arrangement to you in terms that would embarrass you both.",
    endSideways: "The river route continues, and so does Ivo — a little more worn each season, a little quieter in the grin. The Widow's business grows. Her runner endures. Endurance, on the Veil Steps, is just another thing she sells.",
    endExploited: "Ivo still runs your messages — fast, sideways, smiling. But the Steps have noticed that his grin now has an owner, and it isn't the Widow. You taxed a drowning man's gratitude and called it business. The harbor, which keeps everyone's books, has entered it in yours.",
  },
  {
    id: "yara_card",
    npc: "yara",
    title: "The Signed Card",
    openDay: 5,
    beats: [
      {
        text: "The Watch has announced an armory audit — every qualification card, every signature, reviewed. Somewhere in a file is a marksmanship card with a friend's signature on a standard Yara Flint failed twice before she passed it honestly. She is drilling at dawn with the focus of a woman defusing something.",
        helpLabel: "Drill her at dawn until the card is true",
        helpCost: 0,
        helpNote: "Six dawns of targets and bruised shoulders. By the last one she is putting shots through a single hole at audit distance and laughing under her breath. 'The card's true now,' she says. 'It just arrived early.' The audit can come. Some part of her is almost looking forward to it.",
        helpEffects: { npcs: { yara: 5 } },
        exploitLabel: "Copy the card's details into your own book",
        exploitNote: "Date, standard, signature — a small, complete weapon, copied in your hand. Yara never sees you do it. Weapons like this don't need to be used to work; they just need to exist, and for the right people to wonder.",
        exploitEffects: { flags: ["r27_holds_yara_card"], karma: -2 },
        rideNote: "The audit was postponed for a budget quarrel — the harbor's bureaucracy saving one of its own by accident. Yara keeps drilling at dawn anyway. The card hangs over her like weather that hasn't decided.",
        rideEffects: {},
      },
      {
        text: "The auditor has arrived and is asking the armory the kind of questions that have follow-ups. The friend who signed — older now, with a pension to protect — has started drinking at the Gull in the afternoons, which everyone in the Watch understands as a flare.",
        helpLabel: "Steer the audit toward the armory's own mess",
        helpCost: 10,
        helpNote: "Ten gold of favors and one well-placed observation: the armory's own records are a decade of creative accounting beside which one card is a rounding error. The auditor, delighted, digs where the digging is rich. The friend stops drinking in the afternoons.",
        helpEffects: { gold: -10, npcs: { yara: 6, isolde: 2 } },
        exploitLabel: "Sell the auditor a quieter scandal",
        exploitNote: "You trade him a dockside fraud twice as juicy and a tenth as dangerous — to you. He takes it gratefully. The card survives the audit unread. So does your reputation among people who sell things, which rises exactly as your reputation among people who keep them falls.",
        exploitEffects: { gold: 15, karma: -3 },
        rideNote: "The auditor found discrepancies in the ferry toll accounts and spent his whole visit there, happily. The armory file was never opened. Yara's relief curdled quickly into resolve: she has requested a formal re-test, on the record, at her own expense.",
        rideEffects: { npcs: { yara: 2 } },
      },
      {
        text: "It has come up anyway — not the audit, but a promotion board, and a rival for the district command Yara wants has 'heard something about her card.' The board meets in two days. Isolde knows something is moving and cannot see what.",
        helpLabel: "Stand witness to her real standard",
        helpCost: 0,
        helpNote: "You testify — a Warden, in the record — to her current marksmanship, her patrol record, and her character, in that order, letting the board draw its own line under the arithmetic. The rival's rumor dies for lack of a second voice. Isolde, informed afterward, looks at you the way officers look at soldiers who hold a line without being ordered to.",
        helpEffects: { reputation: -2, npcs: { yara: 10, isolde: 4 } },
        exploitLabel: "Let it land — then offer her your protection, at a price",
        exploitNote: "The card costs her the command. Your offer arrives the same evening: your influence, your protection, your terms. She accepts with her jaw set, a lieutenant who has just learned the harbor's real chain of command. You have gained a Watch officer's obedience and spent a Watch officer's trust, and the exchange rate will not improve.",
        exploitEffects: { power: 4, npcs: { yara: -10 }, karma: -4 },
        rideNote: "The board heard the rumor, weighed it against a decade of dawn patrols, and split the difference: no command this year, no disgrace either. Yara saluted and reported for patrol. The card goes back into its file — hers to carry, still.",
        rideEffects: { npcs: { yara: -3, isolde: -2 } },
      },
    ],
    endHelped: "The signed card is a dead letter — a true standard, a survived audit, a board that heard a Warden's witness and moved on. Yara Flint's road to a command of her own is open again, and she knows whose boots were next to hers at dawn.",
    endSideways: "The card stays in its file, the audit stays in its year, and Yara keeps drilling at dawn against a debt the harbor may never collect. She endures it the way she endures weather: professionally, and out loud.",
    endExploited: "Yara keeps her career — under new management. She salutes you now with an exactness that fools nobody who knows her, and Isolde has begun, quietly, to wonder what her lieutenant owes and to whom. Debts like yours do not stay private in a watch house. They enlist.",
  },
  {
    id: "bram_freehold",
    npc: "bram",
    title: "The Landing",
    openDay: 6,
    beats: [
      {
        text: "The ferry crossing's freehold is coming up for sale — the landing, the hut, the right to pole the river, all of it, for the first time in forty years. Bram has a tin of saved coin and a lifetime on that water. The Guild has a bidding purse and a sudden interest in tolls.",
        helpLabel: "Bid alongside him",
        helpCost: 20,
        helpNote: "Your coin joins his tin on the table — a real bid, in daylight, with a ferryman's whole life as the rest of the deposit. Bram says nothing at the time. On the crossing that evening he poles you over in silence, and at the far side says: 'The river decides. But it doesn't hurt to be counted.'",
        helpEffects: { gold: -20, npcs: { bram: 7 } },
        exploitLabel: "Bid against him, quietly, through Fen",
        exploitNote: "Fen asks no questions — it is his whole liturgy. Your bid goes in under a company name. If it wins, the ferryman of forty years will pay rent to a stranger he ferries daily, and pole you across with the same gentle courtesy, which will be the worst part.",
        exploitEffects: { gold: -25, flags: ["r27_bid_crossing"], karma: -3 },
        rideNote: "The Guild's opening bid was modest, which the harbor read correctly as a threat wearing patience. Bram's tin stays shut. The sale drags toward its season, and the ferryman rows his own landing like a tenant of the future.",
        rideEffects: { npcs: { bram: -2 } },
      },
      {
        text: "The Guild's bid has a problem: their title research found the crossing's charter predates the Guild itself, with a ferryman's-right clause buried in it — the landing must be offered first to the working ferryman, at the old valuation. Their lawyers are arguing the clause is dead. It isn't. It's sleeping.",
        helpLabel: "Wake the clause — registry work, favors, coin",
        helpCost: 10,
        helpNote: "Ten gold of registry clerks and Temple archive fees, and the ferryman's-right clause stands up in the record, blinking, forty years young. The Guild's lawyers go very quiet. The old valuation applies. Bram's tin, suddenly, is nearly enough.",
        helpEffects: { gold: -10, npcs: { bram: 6 } },
        exploitLabel: "Offer the Guild your bid as a stalking horse",
        exploitNote: "You sell them the use of your bid — a phantom competitor to frighten off the small buyers and keep the price 'honest.' Eighteen gold for a performance of rivalry. The Guild applauds your civic spirit in writing.",
        exploitEffects: { gold: 18, karma: -3, factions: { guild: 3 } },
        rideNote: "The lawyers argue the clause in circles for a season. The sale stalls in the harbor's favorite way: expensively, publicly, and without resolution. Bram rows. The river keeps its own counsel.",
        rideEffects: {},
      },
      {
        text: "Hammer day. The freehold sells this afternoon, in the Guild's own hall, with the harbor watching the way it watches weather and executions. Bram's bid and the Guild's are close enough that the room can smell both of them.",
        helpLabel: "Stand the difference for him",
        helpCost: 15,
        helpNote: "Fifteen gold, spoken aloud at the exact moment the room held its breath. The hammer comes down on a ferryman. Bram Tiller owns his landing — freehold, hut, and pole-rights — and the cheer that goes up from the dockside benches is the sound of the harbor surprising itself. He poles you home for free. He will do that, you understand, for the rest of your life.",
        helpEffects: { gold: -15, npcs: { bram: 10 }, karma: 2 },
        exploitLabel: "Buy it yourself at the last moment — and rent it back to him",
        exploitNote: "Your company name takes the hammer. The terms you offer Bram are fair — everyone says so — a fair rent, a fair tenure, a fair landlord. He signs with his ferryman's courtesy and poles you across in silence, and the river, which decides things, takes a noticeably long time deciding about you.",
        exploitEffects: { gold: -10, power: 3, npcs: { bram: -8 }, karma: -3 },
        rideNote: "The Guild took the freehold at the old valuation after all — the clause cut both ways, and their lawyers were better rested. Tolls on the crossing rose within the month. Bram rows the same water and pays rent on his own landing, and talks to the river about it, at length, in a voice passengers pretend not to hear.",
        rideEffects: { npcs: { bram: -5 } },
      },
    ],
    endHelped: "The crossing is Bram Tiller's — the ambition of his whole life, landed with a Warden standing next to him at the hammer. Ferrymen do not forget. Neither, it turns out, does the river: your crossings are swift in all weathers now, and your name is spoken kindly at the landing.",
    endSideways: "The landing's future stays unsettled, the way the harbor likes its questions. Bram rows on, saving or paying as the case may be, and the freehold waits for another season's hammer.",
    endExploited: "You own, or nearly own, the ground under a ferryman's life — through a company name and a fence's discretion. The harbor found out the way it finds out everything. Bram still poles you across, gently, on time. It is the most expensive free ride in Vesskar, and you pay for it every single crossing.",
  },
  {
    id: "odessa_bell",
    npc: "odessa",
    title: "The Daughter Bell",
    openDay: 6,
    beats: [
      {
        text: "Odessa has formally proposed her daughter bell to the Temple council — her own measure, her own savings, her own design. The council has responded the way councils do: with a committee, a concern, and a calendar that ends sometime after her funeral. She is pricing rope and not discussing it.",
        helpLabel: "Fund the foundry deposit",
        helpCost: 18,
        helpNote: "Eighteen gold moves the proposal out of committee and into a foundry order book, where things become real. Odessa reads the receipt twice, folds it into the tower's logbook, and rings the evening bell with a violence of joy that sets the gulls off for a full minute.",
        helpEffects: { gold: -18, npcs: { odessa: 7 }, karma: 2 },
        exploitLabel: "Sell the bell-metal contract to Fen at a markup",
        exploitNote: "The contract for the casting metal crosses Fen's scale with your name on the margin. Fourteen gold of pure paperwork. The bell will still be cast — eventually, from whatever metal the contract's small print delivers. Small print, Odessa says, is where bells go to be strangled.",
        exploitEffects: { gold: 14, karma: -2 },
        rideNote: "The committee met, minuted, and adjourned. Odessa has begun casting a handbell at her own bench, to scale, in silence — the harbor understands this as a threat, a rehearsal, or a prayer, and is afraid to ask which.",
        rideEffects: { npcs: { odessa: -2 } },
      },
      {
        text: "The foundry is short of bell-metal — a shipment went to a mainland buyer who paid in advance and in full. The mold is poured and waiting; a bell mold kept waiting too long cools wrong, and Odessa's hands are not getting younger.",
        helpLabel: "Source the metal through Mara's barges",
        helpCost: 12,
        helpNote: "Mara finds the metal in two ports and a wreck, and charges you the friends' price, which for Mara is the real price minus the speech. The shipment reaches the foundry with days to spare, stenciled with a Lantern Fleet mark Odessa pretends not to have blessed.",
        helpEffects: { gold: -12, npcs: { odessa: 6, mara: 2 } },
        exploitLabel: "Substitute cheaper alloy and pocket the difference",
        exploitNote: "Fourteen gold of difference, invisible to every eye but a founder's — and one bell-keeper's ear. The alloy will cast. It will ring. It will ring a quarter-tone dull for a hundred years, and Odessa will hear your name in it every single dawn.",
        exploitEffects: { gold: 14, flags: ["r27_dull_alloy"], karma: -3 },
        rideNote: "The casting waited a season for metal that came at mainland prices. The mold held. Odessa's hands, mostly, held. The tower's patience became a harbor proverb for a month.",
        rideEffects: { npcs: { odessa: -2 } },
      },
      {
        text: "Casting day. The foundry floor is a furnace with a congregation: Temple folk, dock crews, half the Steps, and Odessa in a leather apron she has owned longer than the tower has owned her. The pour waits for the keeper's word.",
        helpLabel: "Work the foundry floor beside her",
        helpCost: 0,
        helpNote: "You haul, pour, and burn with the crew, and when the mold cracks open the daughter bell comes out true — clean-lipped, bright, and ringing a note that makes the whole foundry go quiet and then very loud. Odessa takes your blistered hands in hers and says the highest praise the tower owns: 'She'll do.'",
        helpEffects: { health: -3, npcs: { odessa: 10 }, karma: 2 },
        exploitLabel: "Buy the bell's naming rights and sell them to Harrow",
        exploitNote: "The Guild's patriarch pays 22 gold to name a bell he will hear every day of his remaining life. The name he chooses is tasteful, monumental, and entirely his own family. Odessa rings it on schedule. The tower has opinions it expresses in harmonics.",
        exploitEffects: { gold: 22, npcs: { odessa: -6 }, karma: -2 },
        rideNote: "The bell was cast without you, on a bright cold morning, and it rings — true or dull, the harbor argues about it the way it argues about everything it loves. Odessa rang it first at dawn and wept once, briefly, in the tower, where only the bell could hear.",
        rideEffects: { npcs: { odessa: -2 } },
      },
    ],
    endHelped: "A daughter bell hangs in the tower, cast true, and the keeper who dreamed it rings them together on festival days. Odessa Rill's hands built the harbor's future voice — and your hands are in its making, which she mentions to the bell, daily, by name.",
    endSideways: "The daughter bell exists, or waits, in the complicated way of Temple projects. Odessa keeps ringing the one bell she has like it owes her money. The tower's second voice remains a plan, a handbell, or a promise — depending on which dawn you ask.",
    endExploited: "The bell hangs and rings — a quarter-tone of somebody's arithmetic in every note, if the alloy was yours; a patriarch's name over a keeper's life-work, if the naming was. Odessa rings it on time, every time. What she says to it in the tower stays in the tower, but the gulls have started repeating something.",
  },
  {
    id: "joren_letters",
    npc: "joren",
    title: "The Copy",
    openDay: 7,
    beats: [
      {
        text: "A Guild clerk has died and his estate is being sold off in lots — papers, mostly. A dock runner who owes you a favor swears one lot holds a copyist's draft: the informer's letters, in a dead saint's handwriting, that Joren Pike believed he burned last year. Copies are the harbor's way of laughing at fire.",
        helpLabel: "Buy the lot and burn the copy with him",
        helpCost: 14,
        helpNote: "You bring the lot to the crane shed unopened and put it in his hands. He reads one page — one — and his face does the thing his voice does when the cranes go quiet. Then the two of you feed the stove together, page by page, while he tells you the truth about the old man for the first time: all of it, including the parts that were good.",
        helpEffects: { gold: -14, npcs: { joren: 8 }, karma: 2 },
        exploitLabel: "Read the copy first. Thoroughly.",
        exploitNote: "You read every letter. They are worse than he fears and sadder than he knows — a frightened man's small betrayals, priced in a dead hand's clerkly script. You close the lot with the harbor's most dangerous knowledge about its loudest young man filed neatly in your memory.",
        exploitEffects: { flags: ["r27_read_joren_letters"], karma: -2 },
        rideNote: "The lot was bought by a mainland collector sight unseen. The copy sleeps in a stranger's cabinet now, appreciating. Joren knows nothing. The cranes know nothing. The harbor's memory, as usual, is simply waiting for its moment.",
        rideEffects: {},
      },
      {
        text: "Word moves the way it does: the collector has begun hinting, in letters of his own, that his cabinet holds 'dock history of a delicate nature.' He is not publishing. He is advertising. There is a difference, and the difference is a price.",
        helpLabel: "Buy his silence at his price",
        helpCost: 16,
        helpNote: "Sixteen gold buys the copy AND the collector's written undertaking, witnessed at the Temple, never to speak of it. You burn the copy alone this time, at the landing, at night — some fires don't need an audience to count.",
        helpEffects: { gold: -16, npcs: { joren: 4 } },
        exploitLabel: "Buy the copy from him — for your own keeping",
        exploitNote: "Twelve gold, and the letters change cabinets. Yours is closer to the cranes than his was. You tell yourself it's safekeeping. It is also, undeniably, a leash — and leashes, like copies, have a way of surviving their owners' intentions.",
        exploitEffects: { gold: -12, flags: ["r27_holds_joren_letters"], power: 2, karma: -3 },
        rideNote: "An excerpt appeared in a mainland pamphlet about 'the romance of the docks' — one paragraph, deniable, devastating. Joren read it standing on the crane deck and went very quiet, and the crews went quiet with him, and the quiet lasted three days.",
        rideEffects: { npcs: { joren: -6 } },
      },
      {
        text: "Joren has heard something is moving — not what, not where, but the shape of it, the way sailors hear weather. He comes to you directly, which for Joren Pike is a kind of kneeling: 'If there's paper on my grandfather out there, Warden, I want to hear it from you.'",
        helpLabel: "Tell him everything, and end it together",
        helpCost: 0,
        helpNote: "You tell him everything — the lot, the copy, the collector, the fires. It takes an hour. At the end of it the loudest man on the docks says, quietly: 'He was a coward and he was my grandfather and I'm neither.' The cranes take him back like a tide. What the two of you burned stays burned, in every way that matters.",
        helpEffects: { npcs: { joren: 12 }, karma: 2 },
        exploitLabel: "Reassure him — and keep the copy as insurance",
        exploitNote: "'Nothing out there,' you say, and watch relief make him younger. The copy stays in your cabinet. Insurance is what the harbor calls a betrayal that hasn't been presented yet. He believes you completely, which is the asset. Assets like that only depreciate one way.",
        exploitEffects: { power: 4, npcs: { joren: -4 }, karma: -4 },
        rideNote: "The pamphlet war faded the way mainland fashions do. Joren never learned how close it came, or whose hands were on the paper at the end. His grandfather's name stays clean on the cranes — a lie the whole harbor now collaborates in, which is its own kind of truth.",
        rideEffects: { npcs: { joren: -2 } },
      },
    ],
    endHelped: "The copy is ash and the truth is shared, which is the only way either survives. Joren Pike's loyalty to you is not the loud kind anymore. It is the kind that shows up at dawn with its boots on.",
    endSideways: "The letters fade into the harbor's long memory — unpublished, unburned, unresolved. Joren keeps invoking his grandfather on the cranes, a little less loudly each season, the way a man walks around a room he knows has a hole in the floor.",
    endExploited: "You hold the loudest man on the docks by his dead grandfather's handwriting. He doesn't know it yet. Men like Joren always learn it eventually — usually at the worst moment, usually from someone selling it back to him — and when he does, the cranes will hear about it first.",
  },
  {
    id: "ana_primer",
    npc: "ana",
    title: "Letters After Dark",
    openDay: 3,
    beats: [
      {
        text: "The rope-walk foreman has noticed Ana's questions — manifest totals, tonnage marks, the little numbers other rope-girls never ask about. He hasn't decided what he thinks yet. Foremen deciding is a weather event: it can break either way, and it breaks soon.",
        helpLabel: "Make her studying official — a word and a gift",
        helpCost: 6,
        helpNote: "Six gold and the right story at the right ear: Ana's questions become 'manifest training,' the foreman becomes the man who spotted her talent, and the primer comes out of the rope coil into the daylight. Ana's gratitude is pure Ana: she corrects your arithmetic in the gift receipt, twice.",
        helpEffects: { gold: -6, npcs: { ana: 6, pip: 2 } },
        exploitLabel: "Report her studying to the foreman, for favor",
        exploitNote: "The Guild likes a Warden who keeps stations in their places. The foreman likes it too. Ana is moved to the heaviest rope on the walk 'to focus her,' and her studying goes deeper underground — and Pip, who misses nothing, adds a column to the list he keeps.",
        exploitEffects: { factions: { guild: 3 }, npcs: { ana: -10, pip: -6 }, karma: -3 },
        rideNote: "The foreman decided on his own: one warning, delivered publicly, with the primer nearly produced as evidence. Ana took it standing straight and studied that night anyway, by a smaller light, in a better hiding place.",
        rideEffects: { npcs: { ana: -2 } },
      },
      {
        text: "The counting house has announced its clerk's test — a season early, because a senior clerk died and the Guild hates an empty chair more than it hates surprises. Ana has weeks, not months. The whole rope-walk knows. Half of it is quietly rooting; the other half is placing bets.",
        helpLabel: "Drill her nightly on real manifests",
        helpCost: 0,
        helpNote: "Evenings in the rope shed: totals, tonnage, the clerk's hand, the factor's abbreviations. She is faster than you by the second week and kinder about it than you deserve. Pip attends as self-appointed examiner and fails you both regularly, for practice.",
        helpEffects: { npcs: { ana: 6, pip: 3 } },
        exploitLabel: "Sell her a 'guaranteed' crib sheet",
        exploitNote: "Ten gold for last year's test, copied — mostly accurate, entirely forbidden. Whether she uses it is her choice, you tell yourself. You have sold a sixteen-year-old a rope that is either a ladder or a noose, and charged her for the hemp.",
        exploitEffects: { gold: 10, flags: ["r27_sold_ana_crib"], karma: -4, npcs: { ana: -3 } },
        rideNote: "Ana studies alone, slower, by lantern light, while the shed sleeps. Her totals are right. Her speed is not. The test does not grade effort, and the rope-walk's betting has begun to price her like a long shot.",
        rideEffects: {},
      },
      {
        text: "Test day at the counting house. Candidates from every shed and stall in the quarter, Ana of the rope-walk among them, with a pencil she has sharpened like a weapon. Sponsors may stand for candidates at the door — a name spoken aloud, on the record, before the clerks.",
        helpLabel: "Stand her sponsor at the door",
        helpCost: 0,
        helpNote: "'Ana of the rope-walk,' you say, in the doorway, in front of the whole queue. 'Her totals are right and her hand is steady. The harbor can check my arithmetic.' Inside, she sits the test like a woman defusing nothing at all — because the hard part, the door, is already behind her.",
        helpEffects: { reputation: 2, npcs: { ana: 8 } },
        exploitLabel: "Let the crib sheet decide",
        exploitNote: "She uses it — you'd know that handwriting anywhere, it's yours. She passes. She also knows, now, exactly what her clean new life is mortgaged against, and who holds the note. The counting house has gained a clerk. You have gained a creditor's favorite asset: a secret with a salary.",
        exploitEffects: { power: 3, npcs: { ana: -5 }, karma: -3 },
        rideNote: "Ana sat the test alone and passed it — barely, honestly, and entirely on her own letters. The rope-walk's long-shot money changed hands all week. Her sponsor, in the end, was the only one she has ever had: herself, with a sharpened pencil.",
        rideEffects: { npcs: { ana: 3 } },
      },
    ],
    endHelped: "Letters after dark became letters in daylight. Ana's road to the counting house is open and walked in company, and two children of the rope-walk have learned the harbor's most dangerous lesson: that somebody with standing will spend it on them, out loud, at a door.",
    endSideways: "Ana's letters got her there anyway — slower, lonelier, and entirely hers. The primer stays in the rope coil as a relic. She is teaching two other girls at night now, which the counting house will eventually understand was the real examination all along.",
    endExploited: "Ana passed, or Ana climbs, with your handwriting somewhere in the foundations. She is not a fool; she has already begun the arithmetic of what she owes and what it costs, and Pip keeps the real list. The harbor's children are patient creditors. They have their whole lives to collect.",
  },
];

/** The arc currently on the table for a soul, if any. */
export function arcBeatIndex(s: GameState, def: ArcDef): number {
  return s.r27.arcs[def.id] ?? 0;
}

export function arcOpen(s: GameState, def: ArcDef): boolean {
  if (s.r27.arcEnd[def.id]) return false;
  if (s.day < def.openDay) return false;
  if (s.dead.includes(def.npc)) return false;
  return arcBeatIndex(s, def) < 3;
}

/** Act on the open beat of an arc: help it, or exploit it. Letting
 *  it ride is not an action — it is what the dawn does for you. */
export function resolveArcBeat(
  s: GameState,
  arcId: string,
  choice: "help" | "exploit",
): R {
  const def = ARCS.find((a) => a.id === arcId);
  if (!def) return done(s, "That trouble isn't on any table in Vesskar.");
  if (!arcOpen(s, def))
    return done(s, `${def.title} is not open right now — the harbor moves its troubles on its own clock.`);
  const beat = def.beats[arcBeatIndex(s, def)]!;
  if (choice === "help" && beat.helpCost > 0 && s.gold < beat.helpCost)
    return done(
      s,
      `Helping costs ${beat.helpCost} gold here, and you hold ${s.gold}. Good intentions are not legal tender at a foundry, a registry, or a bail desk.`,
    );
  const eff = choice === "help" ? beat.helpEffects : beat.exploitEffects;
  const applied = applyEffects(s, {
    ...eff,
    flags: [
      ...(eff.flags ?? []),
      // Beat-indexed: applyEffects dedupes identical flags, so a
      // plain per-choice flag could never be counted twice — and
      // finishArc counts these to decide how the arc ended.
      `r27arc_${def.id}_${choice === "help" ? "h" : "x"}${arcBeatIndex(s, def)}`,
    ],
  });
  let next: GameState = {
    ...applied.state,
    r27: {
      ...applied.state.r27,
      arcs: {
        ...applied.state.r27.arcs,
        [def.id]: arcBeatIndex(applied.state, def) + 1,
      },
      arcDay: { ...applied.state.r27.arcDay, [def.id]: applied.state.day },
    },
  };
  const note = choice === "help" ? beat.helpNote : beat.exploitNote;
  if (arcBeatIndex(next, def) >= 3) {
    next = finishArc(next, def);
    return done(next, `${note}\n\n${next.r27.arcEnd[def.id] === "helped" ? def.endHelped : next.r27.arcEnd[def.id] === "exploited" ? def.endExploited : def.endSideways}`);
  }
  return done(next, note);
}

/** Close an arc and write it into the world: how it ended is
 *  counted from what the Warden actually did across its beats —
 *  helps and exploits recorded in the run's flags at the time. */
export function finishArc(s: GameState, def: ArcDef): GameState {
  const helps = s.flags.filter((f) => f.startsWith(`r27arc_${def.id}_h`)).length;
  const exploits = s.flags.filter((f) => f.startsWith(`r27arc_${def.id}_x`)).length;
  const ending = helps >= 2 ? "helped" : exploits >= 2 ? "exploited" : "sideways";
  const text =
    ending === "helped" ? def.endHelped : ending === "exploited" ? def.endExploited : def.endSideways;
  const eff =
    ending === "helped"
      ? { npcs: { [def.npc]: 10 }, karma: 2 }
      : ending === "exploited"
        ? { npcs: { [def.npc]: -10 }, karma: -3 }
        : { npcs: { [def.npc]: -2 } };
  const applied = applyEffects(s, eff);
  let next: GameState = {
    ...applied.state,
    r27: { ...applied.state.r27, arcEnd: { ...applied.state.r27.arcEnd, [def.id]: ending } },
  };
  next = withNews(
    next,
    `${def.title} — ${ending === "helped" ? "settled, with help" : ending === "exploited" ? "settled, at a price" : "settled, somehow"}`,
    text,
    def.npc,
    ending === "helped" ? "for" : ending === "exploited" ? "against" : "plain",
  );
  return next;
}

// ================= 7. Letters you write =================

export const LETTER_KINDS = [
  { id: "word", name: "A friendly word", detail: "News, thanks, or nothing in particular — the harbor runs on letters like this." },
  { id: "apology", name: "An apology", detail: "Costs pride. Pays in regard, if there's anything left to pay into." },
  { id: "courtship", name: "A courtship letter", detail: "Your heart, in your hand, with postage. They answer in theirs." },
  { id: "confession", name: "A confession", detail: "Tell them the true thing. What they do with it is theirs." },
  { id: "threat", name: "A threat", detail: "In writing. In your hand. Kept by the recipient, possibly forever — a threat letter is evidence with a stamp on it." },
  { id: "blackmail", name: "A blackmail letter", detail: "Only has weight if you actually hold their secret. Otherwise it's an insult with postage." },
] as const;

export function writeLetter(
  s: GameState,
  toId: string,
  kind: string,
  words: string,
): R {
  const npc = CAST.find((c) => c.id === toId);
  if (!npc) return done(s, "There's no one in Vesskar by that name to write to.");
  if (toId === "cassian" && !cassianDiscovered(s))
    return done(s, "There's no one in Vesskar by that name to write to.");
  if (s.dead.includes(npc.id))
    return done(s, `The dead don't answer letters. ${npc.name} is beyond the post now.`);
  const text = words.trim();
  if (text.length < 3)
    return done(s, "A letter needs words. Even the harbor's shortest note says more than that.");
  if (toId === "pip" && kind !== "word")
    return done(s, "Pip is twelve. A friendly note is the only letter this game will carry to a child.");
  if (kind === "blackmail" && !s.r27.secretsKnown.includes(npc.id))
    return done(
      s,
      `You hold nothing of ${firstName(npc.id)}'s to weigh a blackmail letter with. Sent empty, it would be an insult with postage — write a threat instead if menace is the point, or earn their trust and learn what they'd actually pay to keep.`,
    );
  const letter = {
    id: `L${s.day}-${s.r27.lettersOut.length + 1}`,
    day: s.day,
    to: npc.id,
    kind,
    words: text.slice(0, 600),
    deliveredDay: 0,
    reply: "",
    replyDay: 0,
    paid: 0,
  };
  const next: GameState = {
    ...s,
    r27: { ...s.r27, lettersOut: [...s.r27.lettersOut, letter].slice(-30) },
  };
  return done(
    next,
    `Your letter to ${npc.name} goes out with the dawn post — Vesskar's mail moves at dawn, like everything else that matters here. It will land tomorrow, and an answer, if one comes, takes a few days more. Your words are kept in the Codex, under Letters, exactly as you wrote them.`,
  );
}

/** The reply, when it comes — in the writer's own voice, with
 *  their fingerprint line woven in where it naturally falls. */
function letterReplyText(s: GameState, l: { to: string; kind: string; day: number }): string {
  const npc = CAST.find((c) => c.id === l.to);
  if (!npc) return "";
  const voice = VOICES[npc.id as NpcId];
  const line = voice ? voice.lines[Math.abs(l.day) % voice.lines.length]! : "";
  const rel = s.relationships[npc.id as NpcId] ?? 0;
  const first = npc.name.split(" ")[0]!;
  const warm = rel >= 0;
  switch (l.kind) {
    case "apology":
      return warm
        ? `${first} writes back in a hand that takes its time. "Apologies are heavy postage and most people send them empty. Yours had weight. ${line} — Consider it received, and consider us square enough to start again."`
        : `${first}'s answer is short enough to be honest. "You wrote it. I've read it. Reading isn't forgiving, but it's further than we were. ${line}"`;
    case "courtship":
      return rel >= 20
        ? `The answer comes on better paper than you sent. "${first === "Pip" ? "" : "Warden — "}I have read your letter four times, which is three more than I read anything that isn't a manifest or a threat. ${line} — Walk with me at dusk this week and say some of it out loud."`
        : `${first} answers kindly and finally. "Your letter deserved a true answer, so here it is: my heart is not where your letter hopes it is, and I won't pretend otherwise for either of us. ${line} — Keep the friendship. It's the real offer on this page."`;
    case "confession":
      return `"I have read your letter twice," ${first} writes, "once as the person you sent it to and once as the person it was about. ${line} — What you told me stays with me. That's not mercy. It's arithmetic: now we both carry it."`;
    case "threat":
      return `${first}'s reply is one paragraph, kept as carefully as yours was. "Your letter is in a safe place, with copies in two others. ${line} — Write to me again like that and the harbor reads your handwriting at your trial."`;
    case "blackmail":
      return `"So," ${first} writes, in a hand that does not shake at all, which is its own message. "It has a price and you have named yourself its cashier. ${line} — What you've been paid buys my silence about this letter. It does not buy back anything else. That account is closed, and not by you."`;
    default:
      return warm
        ? `${first} writes back with news, thanks, and one joke at the harbor's expense. "${line} — Write again. Letters are the only visitors who never arrive at the wrong hour."`
        : `${first}'s answer is civil and brief. "Your letter found me. ${line} — The harbor keeps us all busy. Write if there's more."`;
  }
}

/** Spot a letter being written in the freeform box and route it to
 *  the post instead of the judge: "write a letter to Sella: ..."
 *  The recipient must be findable by first name; the kind is read
 *  off the Warden's own words. */
export function parseLetterIntent(
  text: string,
  s: GameState,
): { to: string; kind: string } | null {
  const m = text.match(
    /(?:write|send|pen|compose|mail)\s+(?:a\s+)?(?:letter|note)\s+to\s+([a-zA-Z']+)|letter\s+to\s+([a-zA-Z']+)/i,
  );
  if (!m) return null;
  const who = (m[1] ?? m[2] ?? "").toLowerCase();
  if (!who) return null;
  let npc = CAST.find(
    (c) => c.name.split(" ")[0]!.toLowerCase() === who,
  );
  if (!npc && who === "widow") npc = CAST.find((c) => c.id === "lace");
  if (!npc && who === "commander") npc = CAST.find((c) => c.id === "isolde");
  if (!npc && who === "father") npc = CAST.find((c) => c.id === "anselm");
  if (!npc && who === "sister") npc = CAST.find((c) => c.id === "verity");
  if (!npc) return null;
  if (npc.id === "cassian" && !cassianDiscovered(s)) return null;
  if (s.dead.includes(npc.id)) return null;
  const t = text.toLowerCase();
  let kind = "word";
  if (/sorry|apolog|forgive me/.test(t)) kind = "apology";
  else if (/love|marry|court|my heart|dearest/.test(t)) kind = "courtship";
  else if (/confess|the truth is|i did it|i was the one/.test(t)) kind = "confession";
  else if (/pay|owe me|else|or else|secret/.test(t) && s.r27.secretsKnown.includes(npc.id))
    kind = "blackmail";
  else if (/threat|hurt|regret|kill|burn|destroy/.test(t)) kind = "threat";
  if (npc.id === "pip") kind = "word";
  return { to: npc.id, kind };
}

// ================= 8. Hosting =================

export const GATHERING_KINDS = [
  { id: "dinner", name: "A dinner", cost: 12, detail: "A real table, real food, and the harbor's most dangerous seating plan: yours." },
  { id: "wake", name: "A wake", cost: 6, detail: "For the newly dead. Drink, stories, and the harbor's way of carrying its own out." },
  { id: "celebration", name: "A celebration", cost: 18, detail: "Spend like something good happened. The harbor will decide whether it agrees." },
  { id: "crew", name: "A crew meeting", cost: 0, detail: "Your own people, your own table. Business first, then the bottles — or the other way, if the news is bad." },
] as const;

export function hostGathering(
  s: GameState,
  kindId: string,
  guestIds: string[],
): R {
  const kind = GATHERING_KINDS.find((g) => g.id === kindId);
  if (!kind) return done(s, "That kind of gathering isn't one the harbor recognizes.");
  if (s.base.level < 1)
    return done(
      s,
      "A borrowed room with a landlord's cough through the wall is not a table you can invite the harbor to. Build your base up first (Warden & home — your house), and this door opens.",
    );
  if (s.r27.lastGatherDay > 0 && s.day - s.r27.lastGatherDay < 3)
    return done(
      s,
      "Your table needs three days between gatherings — hospitality, like bread, won't be hurried, and a Warden who hosts nightly is running a tavern, not a house.",
    );
  if (kind.id === "wake") {
    const recentDeath =
      s.r12.funerals.length > 0 || s.deaths.some((d) => s.day - d.day <= 7);
    if (!recentDeath)
      return done(
        s,
        "A wake needs the newly dead to wake. Nobody has died in the last seven days — hold a dinner instead, and be grateful the menu changed.",
      );
  }
  if (kind.id === "crew" && s.clan.length === 0 && s.allies.length === 0)
    return done(s, "A crew meeting needs a crew. Swear an ally or recruit clan first — an empty table is just furniture.");
  if (s.gold < kind.cost)
    return done(s, `The ${kind.name.toLowerCase()} costs ${kind.cost} gold and you hold ${s.gold}. Guests can smell an empty pantry through a closed door.`);
  const guests = [...new Set(guestIds)].slice(0, 6);
  if (guests.length === 0)
    return done(s, "Pick at least one guest. A gathering of one is called 'dinner,' and you can have that any night for free.");
  const lines: string[] = [];
  const attending: NpcId[] = [];
  const npcs: Partial<Record<NpcId, number>> = {};
  for (const gid of guests) {
    const npc = CAST.find((c) => c.id === gid);
    if (!npc) continue;
    if (s.dead.includes(npc.id)) {
      lines.push(`${npc.name} cannot come. The dead RSVP through the memorial roll now.`);
      continue;
    }
    if (npc.id === "tammas") {
      lines.push(`Tammas Grey sends his regrets by Verity's hand: the Salt Cells do not give evening passes, but he raises his cup of yard water at the hour, which the men say is worse than a blessing and better than most.`);
      continue;
    }
    if (npc.id === "cassian" && !cassianDiscovered(s)) continue;
    const rel = s.relationships[npc.id] ?? 0;
    const inner =
      s.allies.includes(npc.id) || s.clan.includes(npc.id) || s.partnerId === npc.id;
    if (!inner && rel < -10) {
      lines.push(
        `${npc.name} sends regrets in the shape of a closed door — your standing with them is ${Math.round(rel)}, and nobody eats at the table of a person they've decided against. Repair that first, or don't set them a place.`,
      );
      continue;
    }
    attending.push(npc.id);
    npcs[npc.id] = kind.id === "crew" ? 1 : 2;
  }
  if (attending.length === 0)
    return done(
      s,
      `Nobody could come.\n\n${lines.join("\n")}\n\nThe table stands set and empty, which in Vesskar is its own kind of information.`,
    );
  // The table itself: pairs of guests who have something between them.
  const pairLines: string[] = [];
  for (const conn of CONNECTIONS) {
    if (pairLines.length >= 2) break;
    if (attending.includes(conn.a) && attending.includes(conn.b)) {
      const opposed = /opposed|rivals|theft|grudge/i.test(conn.kind + conn.note);
      pairLines.push(
        opposed
          ? `${fullName(s, conn.a)} and ${fullName(s, conn.b)} are both at your table — ${conn.kind.toLowerCase()} between them, and the whole room can feel it. ${conn.note} Seated apart, they behave. Seated by you, pointedly together, they behave better and hate it more interestingly.`
          : `${fullName(s, conn.a)} and ${fullName(s, conn.b)} find each other at your table — ${conn.kind.toLowerCase()}. ${conn.note} Your table gets the credit for the evening's best hour.`,
      );
    }
  }
  // Something overheard, the way tables produce.
  const secretHint = attending.find(
    (id) =>
      SECRETS[id] &&
      !s.r27.secretsKnown.includes(id) &&
      (s.relationships[id] ?? 0) >= 30,
  );
  let cur = applyEffects(s, {
    gold: -kind.cost,
    npcs,
    karma: kind.id === "wake" ? 2 : 0,
    loyalty:
      kind.id === "crew"
        ? Object.fromEntries(attending.map((id) => [id, 4]))
        : undefined,
  }).state;
  if (kind.id === "wake" && s.r12.funerals.length > 0) {
    cur = { ...cur, r12: { ...cur.r12, funerals: [] } };
  }
  cur = {
    ...cur,
    r27: {
      ...cur.r27,
      lastGatherDay: s.day,
      gatherings: cur.r27.gatherings + 1,
    },
  };
  const names = attending.map((id) => fullName(s, id)).join(", ");
  const opening =
    kind.id === "wake"
      ? `The wake is held at your table for ${s.deaths.length ? fullName(s, s.deaths[s.deaths.length - 1]!.npcId) : "the newly dead"}. ${names} come. The first hour is quiet in the right way; the second hour the stories start, and the dead get the evening they would have ordered. The harbor's funerals are how it files its love — tonight the filing is done properly, and the newly dead can rest off the pending list.`
      : kind.id === "crew"
        ? `Your crew at your table: ${names}. Business first — turf, coin, grievances — and then the part that actually holds a crew together, which is food and the sight of their Warden eating last. Loyalty in Vesskar is mostly logistics. Tonight the logistics were excellent.`
        : kind.id === "celebration"
          ? `A celebration at the Warden's table, and the harbor notices those: ${names} attend, dressed like people who expect to be remembered. The food is better than the Gull's, which Nessa will hear about, and the toasts are better than the food.`
          : `Dinner at your table: ${names}. You cook or you pay someone who can — either way the harbor's rule holds: a Warden's table is a court, a confessional, and a treaty all at once, and everyone at it knows which one they're attending.`;
  const parts = [
    opening,
    ...lines,
    ...pairLines,
    secretHint
      ? `Late, with the bottles low, you overhear half of something about ${fullName(s, secretHint)} — not enough to name, enough to know there IS a thing, and that it is heavy. (Earn their trust — regard ${SECRET_TRUST} — and they may tell you themselves. People & power holds what your table teaches you.)`
      : "",
    `(${attending.length} guest${attending.length === 1 ? "" : "s"} came. Each leaves a little closer to the house — regard +2 apiece${kind.id === "crew" ? ", and the crew's loyalty firms" : ""}. Your table will be talked about for three days, which in Vesskar is a kind of currency.)`,
  ].filter(Boolean);
  return done(cur, parts.join("\n\n"));
}

// ================= 9. An apprentice =================

export const APPRENTICE_TASKS = [
  { id: "message", name: "Run a message to the Veil Steps", detail: "Fast feet, sealed words. The Widow's people will judge his discretion, not his speed." },
  { id: "parcel", name: "Carry a parcel for Fen's exchange", detail: "Pays 6 gold on delivery. Gray goods, honest weight — mostly." },
  { id: "door", name: "Watch the Gull's door for an evening", detail: "Pays 3 gold and an education no school sells: every drunk in Vesskar, identified." },
] as const;

export function takeApprentice(s: GameState): R {
  if (s.r27.apprentice)
    return done(s, `You have an apprentice already — ${firstName(s.r27.apprentice.npcId)}, since day ${s.r27.apprentice.startedDay}. One at a time; teaching is not a bulk trade.`);
  if (s.r27.apprenticeEnd)
    return done(s, "That road has been walked already in this run. Some doors the harbor only opens once.");
  if (s.dead.includes("pip")) return done(s, "Pip is gone. The harbor keeps its apprentices now.");
  const rel = s.relationships.pip ?? 0;
  if (rel < 10)
    return done(
      s,
      `Pip trusts actions, never words — and your actions so far add up to ${Math.round(rel)} regard. At 10, a dock kid might believe an offer of teaching is real. Earn more of him first: he is Ana's brother, Tomas's errand-runner, and the whole harbor's memory with legs.`,
    );
  if (s.sentence > 0)
    return done(s, "Not from inside the Salt Cells. The apprenticeship waits for a free Warden.");
  const applied = applyEffects(s, { npcs: { pip: 4, ana: 2 } });
  return done(
    {
      ...applied.state,
      r27: {
        ...applied.state.r27,
        apprentice: {
          npcId: "pip",
          startedDay: s.day,
          lessons: 0,
          lastLessonDay: 0,
          lastTaskDay: 0,
          taskDue: 0,
          taskId: "",
          style: "",
          road: "",
        },
      },
    },
    `You make the offer on the crane decks, in front of witnesses, because Pip would not believe it in private. He considers you with the whole harbor's skepticism in a twelve-year-old's face — then nods once. "Lessons, though," he says. "Real ones. Grown-ups always promise lessons and deliver errands." Ana, told that evening, looks at you for a long moment and adds her own condition: "Teach him something that keeps him alive." — Pip is your apprentice now. Teach in People & power; his road is shaped by how.`,
  );
}

export function teachLesson(s: GameState, style: "patient" | "hard"): R {
  const ap = s.r27.apprentice;
  if (!ap) return done(s, "No apprentice to teach. That door is in People & power, under Pip's name.");
  if (s.dead.includes("pip")) return done(s, "Pip is gone.");
  if (ap.lastLessonDay >= s.day)
    return done(s, "One lesson a day. More than that is not teaching; it's weather. He is down at the decks now, practicing — which is where lessons actually happen.");
  const applied = applyEffects(s, {
    npcs: { pip: style === "patient" ? 3 : -1 },
    flags: style === "hard" ? ["r27_lesson_hard"] : [],
  });
  const lessons = ap.lessons + 1;
  let next: GameState = {
    ...applied.state,
    r27: {
      ...applied.state.r27,
      apprentice: { ...ap, lessons, lastLessonDay: s.day, style },
    },
  };
  const patientLines = [
    "Reading a manifest the slow way — every mark, every abbreviation, until the paper gives up its whole cargo. He is faster than he was. He knows it. He is trying not to grin about it, and failing, which is also a lesson.",
    "The harbor's arithmetic: weights, wages, and what a debt does in the rain. He asks eleven questions and three of them are better than the lesson.",
    "How to watch a room: hands first, then doors, then the quiet ones. He practices on the Gull's evening crowd and reports back like a tiny, feral watchman.",
    "Your own trade, honestly taught — including the parts that shame you, which are the parts he was actually listening for.",
  ];
  const hardLines = [
    "The lesson is delivered the dock way: fast, public, and corrected on the spot. He learns it. He also learns the tone, which is a curriculum of its own.",
    "You drill him past tired, the way you were drilled. His hands shake at the end. So did yours, once. You do not mention that part.",
    "A hard lesson in consequences: every error priced aloud. He pays attention the way sailors watch weather — respectfully, and from a distance he chooses.",
  ];
  const line =
    style === "patient"
      ? patientLines[lessons % patientLines.length]!
      : hardLines[lessons % hardLines.length]!;
  if (lessons >= 6 && !ap.road) {
    next = settleApprenticeRoad(next);
    const road = next.r27.apprenticeEnd;
    return done(
      next,
      `${line}\n\nLesson ${lessons} — and something in the boy has settled into its final shape. ${road === "surpassing" ? "Pip has started correcting YOUR manifests. The apprentice is becoming the thing the harbor makes out of well-taught orphans: a colleague." : road === "bitter" ? "He does the work perfectly and enjoys none of it, and looks at you the way he looks at weather he has to cross. Something was taught. Something else was, too." : "Steady, loyal, and entirely his own — the road of a well-kept apprentice, which in Vesskar is rarer than gold teeth."}`,
    );
  }
  return done(next, `${line} (Lesson ${lessons}. His road is forming — ${lessons >= 4 ? "nearly set" : "still soft clay"}.)`);
}

export function assignApprenticeTask(s: GameState, taskId: string): R {
  const ap = s.r27.apprentice;
  if (!ap) return done(s, "No apprentice to send. That door is in People & power.");
  if (s.dead.includes("pip")) return done(s, "Pip is gone.");
  const task = APPRENTICE_TASKS.find((t) => t.id === taskId);
  if (!task) return done(s, "That errand isn't one an apprentice can run.");
  if (ap.taskDue > 0)
    return done(s, "He's out on an errand already. One at a time — he's twelve, not a courier company.");
  const next: GameState = {
    ...s,
    r27: {
      ...s.r27,
      apprentice: { ...ap, taskDue: s.day + 1, taskId, lastTaskDay: s.day },
    },
  };
  return done(
    next,
    `Pip takes the errand — ${task.name.toLowerCase()} — with a nod that tries to look bored and mostly looks twelve. He'll report at dawn. What he brings back will be shaped by the errand and by everything you've taught him so far.`,
  );
}

/** The road settles: how he was taught decides who he becomes. */
export function settleApprenticeRoad(s: GameState): GameState {
  const ap = s.r27.apprentice;
  if (!ap || ap.road) return s;
  const hard = s.flags.filter((f) => f === "r27_lesson_hard").length;
  const rel = s.relationships.pip ?? 0;
  const road =
    hard >= 3 || rel < 0
      ? "bitter"
      : ap.lessons >= 6 && hard <= 1 && rel >= 40
        ? "surpassing"
        : "loyal";
  let next: GameState = {
    ...s,
    r27: { ...s.r27, apprentice: { ...ap, road }, apprenticeEnd: road },
  };
  if (road === "surpassing" || road === "loyal") {
    if (!next.clan.includes("pip") && !next.allies.includes("pip")) {
      next = { ...next, clan: [...next.clan, "pip"] };
    }
    const applied = applyEffects(next, { npcs: { pip: road === "surpassing" ? 10 : 6 } });
    next = applied.state;
    next = withNews(
      next,
      road === "surpassing"
        ? "The Warden's apprentice out-reads the counting house"
        : "The dock orphan stands as crew",
      road === "surpassing"
        ? "Pip — twelve years old, of the crane decks — corrected a Guild factor's totals in public this week, twice, and was right both times. The harbor is revising its estimate of the Warden's teaching, and of the boy."
        : "Pip of the crane decks now stands as sworn crew to the Warden who taught him — lessons, not just errands. Ana's condition, the harbor notes, appears to have been met: he is learning things that keep him alive.",
      "pip",
      "for",
    );
  } else {
    const applied = applyEffects(next, { npcs: { pip: -8 } });
    next = applied.state;
    next = withNews(
      next,
      "A hard school on the crane decks",
      "The Warden's apprentice does flawless work and speaks of his teacher the way sailors speak of bad weather: accurately, and without love. The harbor files it under lessons — the kind observers learn from.",
      "pip",
      "against",
    );
  }
  return next;
}

// ================= 6. Bell Day =================

export const BELL_EVERY = 30;
export const BELL_OFFSET = 15;

export const isBellDay = (day: number): boolean =>
  day % BELL_EVERY === BELL_OFFSET;

export function nextBellDay(s: GameState): number {
  let d = s.day;
  while (!isBellDay(d)) d += 1;
  return d;
}

export function bellHonored(s: GameState): NpcId | "" {
  const living = CAST.filter(
    (c) => !s.dead.includes(c.id) && (c.id !== "cassian" || cassianDiscovered(s)),
  );
  const best = [...living].sort(
    (a, b) => (s.relationships[b.id] ?? 0) - (s.relationships[a.id] ?? 0),
  )[0];
  return best && (s.relationships[best.id] ?? 0) > 0 ? best.id : "";
}

export function bellShamed(s: GameState): NpcId | "" {
  const living = CAST.filter(
    (c) => !s.dead.includes(c.id) && (c.id !== "cassian" || cassianDiscovered(s)),
  );
  const worst = [...living].sort(
    (a, b) => (s.relationships[a.id] ?? 0) - (s.relationships[b.id] ?? 0),
  )[0];
  if (worst && (s.relationships[worst.id] ?? 0) <= -20) return worst.id;
  if (s.villainId && s.villainId !== "warden" && !s.dead.includes(s.villainId as NpcId))
    return s.villainId as NpcId;
  return "";
}

export function bellBeat(s: GameState, beatId: string): R {
  if (!s.r27.bellPending)
    return done(s, "It isn't Bell Day. The festival comes once a turning — the panel keeps the count for you.");
  const beatKey = beatId.startsWith("market")
    ? "market"
    : beatId.startsWith("scores")
      ? "scores"
      : beatId;
  if (s.r27.bellBeats.includes(beatKey))
    return done(s, "That part of the day is lived already. Bell Day, like childhood, does not repeat its hours.");
  const mark = (st: GameState): GameState => ({
    ...st,
    r27: { ...st.r27, bellBeats: [...st.r27.bellBeats, beatKey] },
  });
  const livingCount = CAST.filter((c) => !s.dead.includes(c.id)).length;
  switch (beatId) {
    case "procession": {
      const applied = applyEffects(s, { karma: 1, reputation: 2 });
      return done(
        mark(applied.state),
        `The procession walks the whole city into one street: ${livingCount} of the harbor's named souls in one place, which happens once a year and frightens the Watch every time. Barge crews, factors, advocates, collectors — walking, for one hour, in the same direction. You walk with them, and the harbor walks a little taller for seeing itself assembled.`,
      );
    }
    case "ceremony": {
      const honored = bellHonored(s);
      const shamed = bellShamed(s);
      const npcs: Partial<Record<NpcId, number>> = {};
      if (honored) npcs[honored] = 5;
      if (shamed) npcs[shamed] = -5;
      const applied = applyEffects(s, { npcs });
      const drafted: GameState = {
        ...applied.state,
        r27: {
          ...applied.state.r27,
          bellHonoredId: honored,
          bellShamedId: shamed,
        },
      };
      return done(
        mark(drafted),
        `Odessa rings the great bell and the city does its annual arithmetic out loud. ${honored ? `The bell honors ${fullName(s, honored)} — the name the harbor speaks warmest this year, rung over the whole city so nobody can pretend they didn't hear it.` : "This year the bell names no one honored — a quiet verdict the harbor will discuss for a month."} ${shamed ? `And it shames ${fullName(s, shamed)}, whose name is rung once, flat, into a silence you could lean on.` : "No name is shamed this year, which the harbor agrees is either mercy or an oversight."} Both are remembered. That is the entire point of the bell.`,
      );
    }
    case "market_work": {
      const applied = applyEffects(s, { gold: 10 });
      return done(
        mark(applied.state),
        "Bell Day market: every stall in the quarter open, every price softened by festival math. You work the crowd honestly — carrying, tallying, settling — and the day pays 10 gold and the better half of the harbor's good opinion.",
      );
    }
    case "market_shadow": {
      const applied = applyEffects(s, { gold: 18, karma: -2, heat: 4 });
      return done(
        mark(applied.state),
        "Bell Day market, the other way: crowds are cover, purses are low, and festival goodwill is a blind eye with a schedule. You come away 18 gold richer and precisely as much poorer in the only column the bell keeps. The Watch's book gains a line, though not — yet — a name.",
      );
    }
    case "scores_forgive": {
      const grudge = s.r12.grudges[0];
      if (grudge) {
        const applied = applyEffects(s, { npcs: { [grudge]: 5 }, karma: 2 });
        const next: GameState = {
          ...applied.state,
          r12: {
            ...applied.state.r12,
            grudges: applied.state.r12.grudges.slice(1),
          },
        };
        return done(
          mark(next),
          `Scores are settled in public on Bell Day — that is half its purpose. You forgive ${fullName(s, grudge)}'s grudge aloud, at the festival table, where the whole harbor can hear a debt die. It costs you nothing but pride, which is why so few people do it. Their grudge is closed; the bell keeps the record.`,
        );
      }
      if (s.bailDebt > 0) {
        const pay = Math.min(10, s.bailDebt);
        const next: GameState = { ...s, bailDebt: s.bailDebt - pay };
        return done(
          mark(next),
          `You settle a score the plain way: ${pay} gold off your bail debt, paid at the festival table where debts go to be witnessed. ${s.bailDebt - pay > 0 ? `${s.bailDebt - pay} still owing — but the harbor saw you pay, and that is half of credit.` : "The debt is closed. The harbor saw it close."}`,
        );
      }
      return done(
        s,
        "You look for a score to forgive and find none outstanding — no grudges standing against you, no bail debt on your name. On Bell Day, that is itself a kind of honor, and a rarer one than the bell usually rings for.",
      );
    }
    case "scores_collect": {
      const debtor = CAST.find(
        (c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) <= -20,
      );
      if (!debtor)
        return done(
          s,
          "Nobody owes you a score the festival can collect — no one's standing with you is low enough to make a public calling-in honest theater. Bell Day collects real debts, not wishes.",
        );
      const applied = applyEffects(s, { gold: 8, npcs: { [debtor.id]: -3 } });
      return done(
        mark(applied.state),
        `You call in what's owed at the festival table — ${fullName(s, debtor.id)} pays 8 gold in front of the whole quarter, because Bell Day is when the harbor's books are read aloud and nobody argues with the bell. It is legal, traditional, and remembered by everyone at the table, including the payer.`,
      );
    }
    case "family": {
      if (s.partnerId || s.children.length > 0) {
        const pid = s.partnerId.startsWith("gen:") ? "" : (s.partnerId as NpcId);
        const applied =
          pid && CAST.some((c) => c.id === pid) && !s.dead.includes(pid)
            ? applyEffects(s, { npcs: { [pid]: 4 }, karma: 1 })
            : applyEffects(s, { karma: 1 });
        return done(
          mark(applied.state),
          `Bell Day with your own: ${s.partnerName ? `${s.partnerName} at your side,` : ""} ${s.children.length ? `${s.children.length} child${s.children.length === 1 ? "" : "ren"} fed on festival bread and other people's music,` : ""} the whole loud harbor narrowed down to a blanket's worth of people. Years from now this is the part of the day anyone will actually remember. The children, if they live, will describe this afternoon to people not yet born.`,
        );
      }
      const applied = applyEffects(s, { karma: 1 });
      return done(
        mark(applied.state),
        "You spend the festival's heart on the Veil Steps with the whole unattached harbor — the widowed, the between-crews, the newly arrived. Candles, shared bread, nobody's family and therefore everybody's. It is the quietest hour of the loudest day, and the Steps are good at it.",
      );
    }
    default:
      return done(s, "That isn't a part of Bell Day the harbor recognizes.");
  }
}

// ================= 10. Scene capture =================

/** A moment, kept. The card carries ONLY what the player
 *  themselves saw — the scene's name, the choice they made, the
 *  fallout they were shown. Nothing hidden rides along, ever. */
export function captureCardText(args: {
  sceneTitle: string;
  choice: string;
  outcome: string;
  s: GameState;
  clsName: string;
  titleLine: string;
}): string {
  const { s } = args;
  const outcome = args.outcome.replace(/\s+/g, " ").trim();
  const excerpt =
    outcome.length > 420 ? `${outcome.slice(0, 417).trimEnd()}…` : outcome;
  return [
    "┌─ CONSEQUENCES — a moment, kept ─────────────",
    `│ ${args.sceneTitle}`,
    `│ Warden ${s.wardenName || "Unnamed"}${args.titleLine ? ` — ${args.titleLine}` : ""} · ${args.clsName}`,
    `│ Day ${s.day} · ${s.gold} gold · Reputation ${Math.round(s.reputation)} · Karma ${s.karma > 0 ? `+${Math.round(s.karma)}` : Math.round(s.karma)}`,
    "│",
    `│ THE CHOICE: ${args.choice || "—"}`,
    "│",
    `│ THE FALLOUT: ${excerpt}`,
    "└─ The city remembers everything. Now so does this card.",
  ].join("\n");
}

// ================= The dawn =================

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Round twenty-seven settles at dawn: ambitions drift and
 *  conclude, ignored arcs resolve sideways, the post moves,
 *  letters are answered in their writers' voices, Bell Day
 *  dawns and is remembered, and an apprentice's errands — and
 *  neglect — come home. */
export function processDawn27(
  s: GameState,
  rand: () => number = Math.random,
): { state: GameState; notes: string[] } {
  let cur = s;
  const notes: string[] = [];

  // --- Ambitions: the wanting moves whether you watch or not. ---
  {
    const ambitions = { ...cur.r27.ambitions };
    const ambitionEnd = { ...cur.r27.ambitionEnd };
    let changed = false;
    for (const [idStr, def] of Object.entries(AMBITIONS)) {
      const id = idStr as NpcId;
      if (!def || ambitionEnd[id]) continue;
      if (cur.dead.includes(id)) {
        ambitionEnd[id] = "lost";
        changed = true;
        notes.push(
          `${fullName(cur, id)}'s ambition — ${def.goal.charAt(0).toLowerCase()}${def.goal.slice(1)} — died with them. The harbor closes the account.`,
        );
        continue;
      }
      let progress = ambitions[id] ?? 10;
      let drift = 0.3 + hash01(cur.day * 31 + id.length * 7 + id.charCodeAt(0)) * 1.3;
      if (id === "rook") drift += cur.rivalPower / 60;
      if (id === "vex") drift += (cur.factions.ledger ?? 50) >= 50 ? 0.4 : -0.2;
      if (id === "kasper" && cur.flags.includes("r27_holds_kasper_paper")) drift -= 0.3;
      if (id === "ana" && cur.r27.arcEnd.ana_primer === "helped") drift += 0.8;
      if (id === "verity" && cur.r27.arcEnd.verity_debt === "helped") drift += 0.8;
      if (id === "tammas" && cur.r27.arcEnd.verity_debt === "helped") drift += 0.8;
      if (rand() < 0.02) drift -= 8; // a setback, the harbor's tax on wanting
      progress = clamp(progress + drift, 0, 100);
      ambitions[id] = progress;
      changed = true;
      if (progress >= 100) {
        ambitionEnd[id] = "won";
        cur = { ...cur, r27: { ...cur.r27, ambitions, ambitionEnd } };
        cur = withNews(cur, `${fullName(cur, id)} gets what they wanted`, def.won, id, "for");
        notes.push(`${fullName(cur, id)}'s ambition is WON. The Crier has it in full.`);
        changed = false;
        ambitions[id] = 100;
      } else if (cur.day >= 120 && progress < 45 && rand() < 0.02) {
        ambitionEnd[id] = "lost";
        cur = { ...cur, r27: { ...cur.r27, ambitions, ambitionEnd } };
        cur = withNews(cur, `${fullName(cur, id)}'s ambition closes`, def.lost, id, "plain");
        notes.push(`${fullName(cur, id)}'s ambition is LOST. The harbor moves on, the way it does.`);
        changed = false;
      }
    }
    if (changed) cur = { ...cur, r27: { ...cur.r27, ambitions, ambitionEnd } };
  }

  // --- Arcs: a beat ignored for four days resolves without you. ---
  for (const def of ARCS) {
    if (!arcOpen(cur, def)) continue;
    const opened = cur.r27.arcDay[def.id];
    if (opened === undefined) {
      cur = {
        ...cur,
        r27: { ...cur.r27, arcDay: { ...cur.r27.arcDay, [def.id]: cur.day } },
      };
      continue;
    }
    if (cur.day - opened >= 4) {
      const beat = def.beats[arcBeatIndex(cur, def)]!;
      const applied = applyEffects(cur, {
        ...beat.rideEffects,
        flags: [...(beat.rideEffects.flags ?? []), `r27arc_${def.id}_r${arcBeatIndex(cur, def)}`],
      });
      cur = {
        ...applied.state,
        journal: [
          ...applied.state.journal,
          { day: cur.day, title: def.title, text: beat.rideNote },
        ].slice(-60),
        r27: {
          ...applied.state.r27,
          arcs: {
            ...applied.state.r27.arcs,
            [def.id]: arcBeatIndex(applied.state, def) + 1,
          },
          arcDay: { ...applied.state.r27.arcDay, [def.id]: applied.state.day },
        },
      };
      notes.push(
        `While you did nothing: “${def.title}” moved on without you. The journal has what happened.`,
      );
      if (arcBeatIndex(cur, def) >= 3) cur = finishArc(cur, def);
    }
  }

  // --- Letters: the post moves at dawn. ---
  {
    const letters = cur.r27.lettersOut.map((l) => ({ ...l }));
    let touched = false;
    for (const l of letters) {
      if (l.deliveredDay === 0 && l.day < cur.day) {
        l.deliveredDay = cur.day;
        touched = true;
        const npcId = l.to as NpcId;
        const rel = cur.relationships[npcId] ?? 0;
        if (l.kind === "word") {
          cur = applyEffects(cur, { npcs: { [npcId]: 2 } }).state;
        } else if (l.kind === "apology") {
          cur = applyEffects(cur, {
            npcs: { [npcId]: rel < 0 ? 8 : 2 },
            karma: rel < 0 ? 1 : 0,
          }).state;
        } else if (l.kind === "courtship") {
          cur = applyEffects(cur, {
            npcs: { [npcId]: rel >= 20 ? 6 : 2 },
            flags: rel >= 20 ? [`r27_courted_${npcId}`] : [],
          }).state;
        } else if (l.kind === "confession") {
          const weighty = cur.record.length > 0 || cur.heat >= 20;
          cur = applyEffects(cur, {
            npcs: { [npcId]: 2 },
            karma: weighty ? 3 : 0,
          }).state;
        } else if (l.kind === "threat") {
          cur = applyEffects(cur, { npcs: { [npcId]: -10 }, heat: 3 }).state;
          cur = {
            ...cur,
            dread: { ...cur.dread, [npcId]: clamp((cur.dread[npcId] ?? 0) + 20, 0, 100) },
          };
        } else if (l.kind === "blackmail") {
          const def = SECRETS[npcId];
          if (def && cur.r27.secretsKnown.includes(npcId)) {
            l.paid = def.leveragePay;
            cur = applyEffects(cur, {
              gold: def.leveragePay,
              npcs: { [npcId]: -15 },
              karma: -5,
            }).state;
            cur = {
              ...cur,
              dread: { ...cur.dread, [npcId]: clamp((cur.dread[npcId] ?? 0) + 25, 0, 100) },
              r27: {
                ...cur.r27,
                secretsUsed: { ...cur.r27.secretsUsed, [npcId]: "leveraged" },
              },
            };
          } else {
            cur = applyEffects(cur, { npcs: { [npcId]: -6 } }).state;
          }
        }
        notes.push(`Your letter reached ${fullName(cur, l.to)}.`);
      }
      if (l.deliveredDay > 0 && !l.reply && cur.day >= l.deliveredDay + 2) {
        l.reply = letterReplyText(cur, l);
        l.replyDay = cur.day;
        touched = true;
        notes.push(`${fullName(cur, l.to)} answered your letter. The Codex keeps both sides, under Letters.`);
      } else if (l.deliveredDay > 0 && !l.reply && cur.day >= l.deliveredDay + 5) {
        l.reply = "(No answer ever came. In Vesskar, silence is also a reply, and it is filed with the others.)";
        l.replyDay = cur.day;
        touched = true;
      }
      // A written threat is evidence, and evidence travels.
      if (
        (l.kind === "threat" || l.kind === "blackmail") &&
        l.deliveredDay > 0 &&
        cur.heat >= 40 &&
        rand() < 0.06 &&
        !cur.flags.includes(`r27_exposed_${l.id}`)
      ) {
        cur = applyEffects(cur, {
          heat: 6,
          npcs: { [l.to as NpcId]: -5 },
          flags: [`r27_exposed_${l.id}`],
        }).state;
        cur = {
          ...cur,
          record: [
            ...cur.record,
            {
              day: cur.day,
              text: `A letter in the Warden's hand — ${l.kind === "threat" ? "a written threat" : "a blackmail demand"} addressed to ${fullName(cur, l.to)} — was shown to the Watch and entered into the record.`,
            },
          ],
        };
        cur = withNews(
          cur,
          "A Warden's handwriting, entered as evidence",
          `The Crier prints what the Watch was shown: a letter, in the Warden's own hand, of the kind prudent people only ever send in person. The harbor reads it over breakfast and revises several opinions.`,
          "warden",
          "against",
        );
        notes.push("Your letter has surfaced — shown to the Watch and entered in your record. Written threats keep.");
      }
    }
    if (touched) cur = { ...cur, r27: { ...cur.r27, lettersOut: letters } };
  }

  // --- Leveraged secrets leak, eventually. ---
  for (const [idStr, used] of Object.entries(cur.r27.secretsUsed)) {
    if (used !== "leveraged") continue;
    if (cur.flags.includes(`r27_leaked_${idStr}`)) continue;
    if (rand() < 0.03) {
      const applied = applyEffects(cur, {
        npcs: { [idStr as NpcId]: -8 },
        flags: [`r27_leaked_${idStr}`],
      });
      cur = applied.state;
      cur = withNews(
        cur,
        `It is out: what ${fullName(cur, idStr)} paid to bury`,
        `The secret itself — the whole of it — is in the Crier this morning, sourced to 'a confidence sold.' The harbor does the arithmetic about who sold it in about the time it takes to read the headline.`,
        idStr,
        "against",
      );
      notes.push(`The secret you sold about ${fullName(cur, idStr)} is OUT. The harbor has done its arithmetic.`);
    }
  }

  // --- Bell Day: it dawns, and afterward it is remembered. ---
  if (isBellDay(cur.day) && !cur.r27.bellPending && !cur.r27.bellYears.some((y) => y.day === cur.day)) {
    cur = { ...cur, r27: { ...cur.r27, bellPending: true, bellBeats: [] } };
    notes.push(
      "BELL DAY. The whole city in one street, the bell doing its annual arithmetic — City & quests holds the festival, beat by beat. It will not wait past dawn tomorrow.",
    );
    cur = withNews(
      cur,
      "Bell Day: the harbor assembles",
      "Once a turning, the procession walks every quarter into one street and the great bell names the year — who it honors, who it shames. Scores are settled in public, markets soften, and children are fed by strangers. The Crier merely reports; the bell decides.",
      "harbor",
      "plain",
    );
  } else if (cur.r27.bellPending && !isBellDay(cur.day)) {
    const honored = cur.r27.bellHonoredId;
    const shamed = cur.r27.bellShamedId;
    const lived = cur.r27.bellBeats.length;
    const note = `Bell Day, year ${cur.r27.bellYears.length + 1} of this Wardenship: the bell ${honored ? `honored ${fullName(cur, honored)}` : "named no honor"}${shamed ? ` and shamed ${fullName(cur, shamed)}` : ""}. The Warden lived ${lived} of its beats. The harbor remembers all of it, including the parts the Warden missed.`;
    cur = {
      ...cur,
      r27: {
        ...cur.r27,
        bellPending: false,
        bellBeats: [],
        bellHonoredId: "",
        bellShamedId: "",
        bellYears: [
          ...cur.r27.bellYears,
          { year: cur.r27.bellYears.length + 1, day: cur.day - 1, honored, shamed, note },
        ].slice(-12),
      },
    };
  }

  // --- The apprentice: errands, neglect, and one small mercy. ---
  {
    const ap = cur.r27.apprentice;
    if (ap && !cur.dead.includes("pip")) {
      if (ap.taskDue > 0 && cur.day >= ap.taskDue) {
        let note = "";
        if (ap.taskId === "parcel") {
          cur = applyEffects(cur, { gold: 6 }).state;
          note = rand() < 0.15
            ? "Pip came back from Fen's parcel run 2 gold short and entirely unwilling to explain — but the parcel arrived, and Fen paid in full anyway (6 gold). Some lessons the harbor teaches without you."
            : "Pip delivered Fen's parcel and came back with 6 gold and a story about the exchange that suggests he watched everything. The teaching is landing.";
          if (note.includes("short")) cur = applyEffects(cur, { npcs: { pip: -2 } }).state;
        } else if (ap.taskId === "door") {
          cur = applyEffects(cur, { gold: 3 }).state;
          note = "Pip worked the Gull's door and came home with 3 gold and a complete education in the harbor's drunks, feuds, and sorrows — reported back in flawless imitation of each. Nessa sends word he has 'the gift.'";
        } else {
          cur = applyEffects(cur, { npcs: { pip: 1 } }).state;
          note = "Pip ran the message to the Veil Steps and back without opening it, asking about it, or being followed — the Widow's people noted all three, approvingly.";
        }
        notes.push(note);
        cur = {
          ...cur,
          r27: { ...cur.r27, apprentice: { ...ap, taskDue: 0, taskId: "" } },
        };
      }
      const apNow = cur.r27.apprentice;
      if (apNow && !apNow.road) {
        const lastTouch = Math.max(apNow.lastLessonDay, apNow.lastTaskDay, apNow.startedDay);
        if (cur.day - lastTouch >= 7) {
          cur = applyEffects(cur, { npcs: { pip: -5 } }).state;
          cur = {
            ...cur,
            r27: { ...cur.r27, apprentice: null, apprenticeEnd: "gone" },
          };
          cur = withNews(
            cur,
            "The Warden's apprentice ships out",
            "Pip of the crane decks has taken a berth on an outbound crew — Ana's blessing bought with his own saved coin. 'Lessons,' he told the decks, 'were promised.' The harbor notes whose they were, and whose they weren't.",
            "pip",
            "against",
          );
          notes.push("Pip has shipped out. An apprentice untended for a week is not an apprentice; he is a departure. The road closed itself.");
        }
      }
      // One small mercy, once: a loyal apprentice and an unlatched gate.
      const ap2 = cur.r27.apprentice;
      if (
        ap2 &&
        cur.sentence > 0 &&
        ap2.lessons >= 3 &&
        (cur.relationships.pip ?? 0) >= 30 &&
        !cur.flags.includes("r27_pip_gate")
      ) {
        cur = {
          ...cur,
          sentence: Math.max(0, cur.sentence - 1),
          flags: [...cur.flags, "r27_pip_gate"],
        };
        notes.push(
          "In the night, the Salt Cells' yard gate was found unlatched — a small, expert piece of work. Your sentence is a day shorter. Nobody saw anything. Somebody small saw everything, once, from a crane shed loft, and has a long memory for kindness.",
        );
      }
      // Coming of age ends the teaching, one way or another.
      const ap3 = cur.r27.apprentice;
      if (ap3 && (cur.castAges.pip ?? 12) >= 18) {
        if (!ap3.road && ap3.lessons >= 4) cur = settleApprenticeRoad(cur);
        const road = cur.r27.apprentice?.road ?? cur.r27.apprenticeEnd;
        cur = {
          ...cur,
          r27: {
            ...cur.r27,
            apprentice: null,
            apprenticeEnd: road || "sea",
          },
        };
        notes.push("Pip has come of age. The apprenticeship is over; what it made of him is the harbor's now, and yours in memory.");
      }
    }
  }

  return { state: cur, notes };
}

// ================= The freeform judge's briefing =================

/** What the judge needs about round twenty-seven: who is
 *  hereabouts and how they talk, what post is outstanding, what
 *  festival it is, and whose troubles are moving. The quiet man
 *  contributes nothing here before discovery — no voice, no
 *  routine, no name. */
export function round27ContextLine(s: GameState): string {
  const parts: string[] = [];
  if (s.r27.bellPending)
    parts.push(
      "TODAY is Bell Day, the harbor's annual festival: the whole cast is in the streets, the bell will name who it honors and who it shames, scores settle in public, and anything the Warden does today is done in front of everyone.",
    );
  const here = CAST.filter((c) => {
    if (s.dead.includes(c.id)) return false;
    if (c.id === "cassian" && !cassianDiscovered(s)) return false;
    const stop = routineNow(s, c.id);
    return stop?.district === s.district;
  }).slice(0, 3);
  for (const c of here) {
    const stop = routineNow(s, c.id);
    const v = VOICES[c.id];
    parts.push(
      `${c.name} is hereabouts at this hour — ${stop?.doing ?? "about their business"}.${v ? ` They speak like this: ${v.rhythm} Under stress: ${v.tell}` : ""}`,
    );
  }
  const awaiting = s.r27.lettersOut.filter((l) => l.deliveredDay > 0 && !l.reply).length;
  const undelivered = s.r27.lettersOut.filter((l) => l.deliveredDay === 0).length;
  if (awaiting + undelivered > 0)
    parts.push(
      `The Warden has letters out: ${undelivered} in the post, ${awaiting} delivered and awaiting an answer. Written threats the Warden has sent exist as evidence in their recipients' hands.`,
    );
  if (s.r27.apprentice)
    parts.push(
      `Pip is the Warden's apprentice (${s.r27.apprentice.lessons} lessons taught, ${s.flags.filter((f) => f === "r27_lesson_hard").length} of them hard). He trusts actions over words and repeats what he is taught — including the tone.`,
    );
  const openArcs = ARCS.filter((a) => arcOpen(s, a)).slice(0, 2);
  if (openArcs.length)
    parts.push(
      `Troubles moving on their own clocks, which the Warden may help, exploit, or watch resolve sideways: ${openArcs.map((a) => `“${a.title}” (${fullName(s, a.npc)})`).join("; ")}.`,
    );
  return parts.join(" ");
}
