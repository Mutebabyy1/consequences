// Round twenty-six — release polish logic: the version stamp and
// what's-new notes, the shared-world chat filter (mirrored on the
// server, which is the copy that actually enforces), rotating
// freeform example prompts drawn from the Warden's actual situation,
// and honest stake hints for choice cards, derived from the choice's
// own authored effects — never invented, never a fake percentage.

import { CAST, type Effects, type GameState } from "./types";
import { districtById } from "./systems";

export const GAME_VERSION = "37";
export const GAME_VERSION_LABEL = "Round Thirty-Seven — Under the Deck";

export const WHATS_NEW: string[] = [
  "A below-decks round: nothing about how the harbor plays has changed — no new streets, no new faces, no moved numbers, no touched balance. The work this round went into the game's own housekeeping, the sort players never see and never need to. Every ledger, world, and Warden stands exactly where the last round left it.",
  "Typed words count in full now: if you type a clear paraphrase of one of the choices on the table — your own wording of the very move a button offers — the game resolves it as that choice, with its real authored outcome, its real effects, and its real next scene, exactly as if you had clicked it. The match is conservative: it fires only when one choice is the clear, unambiguous winner, and anything doubtful still goes to the judge as before. This works with no AI key configured, too — a typed paraphrase never again loses the authored answer to an offline shrug.",
  "The harbor is organized now — every shelf, not just the new ones: each tab carries a labeled sub-shelf bar and shows one section at a time, with counts and badges riding in the sub-tab labels, so nothing hides in one long scroll. Four dedicated homes stand since the last round: Activity (only what has happened, chapter by chapter), News (the city right now, the Harbor Press, and the Rumor Mill — and nothing else), the Inbox (NPC texts and physical letters, with the unread count on the tab), and Notes (notices, world notes, and your journal).",
  "The afterlife is a real thing now, not just a story: every dead soul is tracked in the afterlife book — the good rest on the Bright Shore and guide the living (warnings, testimony, a real timed blessing), everyone else climbs the Undertide one stage per dawn, and a soul that passes all seven returns as a Ghost with a haunting of its own. The Guardian Angel is a true 4% roll at the very edge of death — a named good soul reaches down, and heaven is silent for fourteen dawns after. And purging is FINAL: a purged soul is unmade, gone forever, with the stakes printed on the button before you commit. While you yourself stand in the afterlife, the whole game wears the realm — the Undertide deepens as you descend, the Bright Shore is all gold light — and Vesskar's own colors return the moment a road leads back.",
  "Nine classes stand in the forge, solo and shared alike: the Enforcer, the Shadow, the Voice, and the Sawbones are joined by the Tidewright, the Factor, the Pitfighter, the Bellringer, and the Wreckdiver — every one with two full roads of ten tiers, capstone forks, two combat schools, and named synergies for depth in two roads at once. Existing Wardens keep their class; nothing about a life already lived changes.",
  "Twenty-six openings now begin the story — each in the orbit of one of the harbor's own people (a debt, a door, a patrol, a letter that should not exist), each starting in a different district with different coin, different standings, and a first thread that leads somewhere real: the board remembers whose orbit you arrived in, and their first contract is already nailed up on day one.",
  "The Harbor Board (City shelf): Cato Brand's contract wall — smuggle, collect, guard, deliver, escort, recover — posted by named souls, factions, and businesses across all six districts, with honest pay, a deadline in days, and the success odds printed before you commit. Keep a contract and the poster remembers (+10); fail one and they remember that too; betray one and the fence pays 1.6× while the board's memory of you drops thirty points and the rumor mill starts turning. One contract in hand at a time. In shared worlds the board is one board: a contract one Warden takes is gone for the rest, worked at the same printed odds, and chalked with the worker's name.",
  "A sixth district: the Drowned Quarter, ruled by the tide. The Harbor panel prints the day's tide table (the Gazette prints it too), and the water decides what the Quarter is — at low water, mud, wrecks, and doors, with two scavenging spots of its own; at high water the streets are a lake, and only a licensed Ferryman (rank 2) crosses at any water. Mirela Quist, the tide-reader, is rooted there, and the Quarter keeps its own vendor, its own faction lean, and its own press.",
  "A new career: the Ferryman (Systems shelf). Work shifts at the oar from the Dockyards or the Drowned Quarter — crossings for coin, pay that rises with the tide and with your rank (Deckhand to Harbor Ferryman across forty-five crossings), passengers with standings and secrets, and now and then a parcel nobody will describe. What the harbor's oldest stories say about the far shore, the career leaves exactly where the stories left it.",
  "The bounty book (City shelf, beside the board): prices posted by the harbor's powers on named souls — reward, alive bonus, and the hunting odds all printed. Investigate before you hunt: about one price in five is a frame's weapon, planted paper meant to make a hunter do a framer's work, and digging it out pays in standing, karma, and a proved case in the framing book. In shared worlds, Wardens post prices out of their own purses into real escrow — on harbor souls, and on each other where the world's law allows it.",
  "People text you now. The Inbox (City shelf) holds per-person threads: spouses, rivals, war opponents, the pleased and the furious write in their own voices when the world gives them a reason — a deed, a swing in standing, a death, a headline. Answer with quick replies or your own words, which are judged by what they say. Anti-spam runs both ways: one unanswered arrival per person per day, three in a day even in a real conversation, three sends of your own per thread per day — and a mute switch in every thread and in Settings, honored everywhere. Physical letters arrive in the same inbox: summons, threats, love letters, Registry notices, and warnings written by hands that should not be writing.",
  "Epithets: the harbor names what you do. Prove a frame false and be the Unframed; break the Ledger's back and hear Ledger's Bane in the street; the titles are earned by deeds, recorded with the deed that earned them, shown on your card — and used, in texts and talk, by the people doing the naming. The rumor mill turns beneath it all: gossip about real deeds that travels district to district and is sometimes wrong, feeding frames, corrections, and standings.",
  "The Pits run a dueling ladder with seasons (City shelf): named rivals with printed odds, injuries that bench you, grudges that follow you into your texts, and a season champion the Gazette prints. Sef's auction nights sell rare lots against the room's deepest purse — some lots are traps (stolen, framed, or worse), and informants in five districts sell the warnings, along with heat readings, poster reputations, bounty vetting, and whispers about the road below — every tip priced, every tip honest about its own chance of being stale.",
  "Safehouses (Systems shelf): a rented door in any district cools your wanted heat night by night, holds stashed gold where no event can tax it, and shelters your companions — and a house the city learns about can be raided, in the open, as an event you answer. Mentorship binds you to a mentor or an apprentice at six shared XP a day, tended, used, neglected, or betrayed — each with its price in standing, and a betrayed apprentice may meet you later across the pit circle. Your will is written at the Registry: name an heir, set their share, and know that a disputed will — a rival claimant, a forged codicil — becomes a fight your heir can win or settle.",
  "The five mysterious merchants each keep a signature bargain now, three visits deep, and every chain pays out in two systems at once — coin and standing, standing and secrets, a crossing remembered, a column in the Registry's book. Five new faces stand in the city with families, posts, and debts of their own — Mirela Quist of the tide bell, Cato Brand of the board, Nadia Ferro of the Pits, Sef Auric of the Gilded Hammer, Runa Halloway of the Registry — each with a three-beat story that goes somewhere real.",
  "The calendar lives: Census Day, when the Registry counts the city; a storm week that bends travel and scavenging odds and surges the Drowned Quarter; Harbor Day; the Low Water Fair — announced ahead in the Gazette, ruled in print while they run, and written up after. And the harbor starts things without you now: feuds, weddings, funerals, vengeance rides, ghost hunts — events with a named host that you may join, oppose, or ignore at a printed price, resolved into chronicle and press either way. In shared worlds they fire in the common world and the first Warden to answer answers for the crew.",
  "Death has a country now: the Undertide, the drowned mirror of Vesskar, where all the dead arrive — and where, for the wicked, the torment does not soften, ever. The living reach its shore only by the tide ritual at low water or by a sacrifice the rite will actually accept — a member, family, friend, clan, or faction, with the price printed before and the loss permanent. The dead return to true life only through all seven stages, each braided with the life they lived — the wicked face harder roads on the stages that judge them — and what passes all seven with revenge in its heart comes back as a Ghost, titled on the profile, the card, and the roster, able to haunt, confront, and hunt its killer with real but measured teeth. Or the dead move on: to an heir, through the same inheritance the harbor has always kept, or to a new life entirely. The choice is the dead's own. An Iron Warden's oath seals the road back — the Undertide receives the Iron dead into its chronicle, and the end-of-run summary says so, but no Iron Warden returns; the Iron terms at the forge now say this plainly.",
  "Loading any ledger opens with 'Previously, in Vesskar…' — the last session's deeds, the open threads (contracts in hand, prices standing, stages in progress, letters unread), dismissible, drawn from your own journal. A finished run of any kind seeds a Legacy Run: a descendant who starts with one heirloom item, the old Warden's epithet on the harbor's tongue, stance echoes toward the bloodline, and a modest heat echo — all printed at the forge before you commit — and legacies chain. And any run can be read as a Storybook: a Gazette chronicle of the life, chapters, headlines, the dead, the returns, and the titles earned, kept from the Records shelf.",
  "Hunger is real now (Hearth panel, Warden shelf): a needs meter beside fatigue and mood, fed from a real larder — dock bread, fresh fish, smoked fish, tavern stew, counting-house delicacies — bought at Kasper's stalls, searched out of the city's leavings, or sent up by a tavern or shipping concern of your own. Food keeps or spoils by its kind, and the pack tells you the dawn it turns. Skipping meals has a printed price: Peckish −5%, Hungry −10%, Ravenous −20%, Starving −30% on the rolls hunger touches, worse sleep, and dawns at the Starving band that take health — sustained, starving kills, and the death flows into the same memorial and heir as any other. Eating is one tap from your pack, or quick-eat beside the rest buttons.",
  "Scavenging: every district keeps searchable places in its own voice — a wreck and the tide flats in the Dockyards, an abandoned chandlery and the refuse heaps in the Market, the Temple's scrap and overflow, the Row's burned counting-house and debtors' leavings, the Veil's cache-stair and blind tenement. One search costs one pace; the odds (find, injury, Watch attention, ambush, a small hidden detail) print before you commit, and bend with weather and season — storm tides wash more onto the flats, winter is leaner everywhere. Finds land in your larder, your pack, and your purse; a detail found in the searching joins the Codex with its source, like every other.",
  "One companion walks with you — never bought, always chosen: the harbor dog from your own hearth (adopted first, companion after), or Wick, the Veil Steps' stair-kid, who is met on the road and recruited only after two shared meals. A companion has their own hunger fed from your larder, a felt stance toward you that stands with your household on the People screen and moves with stated reasons ('…because you shared your stew when you barely had enough'), and a real edge in the numbers — the dog's nose halves ambushes; Wick's knowledge finds +10% more. Neglect them three hungry dawns, or let them watch cruelty accumulate past the line, and they leave — into the chronicle and the Crier, like every real leaving. Dismissal is possible, kind or cold, and is remembered accordingly.",
  "The road has moments now: crossing between districts can deal a short choice encounter — a beggar at the halfway stair, a patrol stop, a washed-up wreck, a stranger with an unopened parcel, a faction runner, the weather turning, a kid on the stairs, a bell heard wrong. About one move in three at Normal; Settings gains an 'Encounters on the road' control (Off / Rare / Normal) honored in solo play and shared worlds alike. Every roll prints its percentage; outcomes touch only the systems already in the book. In shared worlds the moment is the moving Warden's alone — it never touches another Warden's book or the shared dawn.",
  "The Iron Warden bargain (offered at creation, terms printed before you swear): death is final for this Warden, on any difficulty — no infirmary collapse, and no save from before the death ever opens again, from any ledger or any save code; an exported Iron Warden stays Iron. What survives is the world: your heir inherits the chronicle, the property, the businesses, and the city's whole memory, and before the handoff you read the end-of-run summary — days survived, level, the deeds the city remembers, how you died, and the epitaph the harbor wrote for you. In shared worlds Iron binds one Warden only; the world and its other Wardens are untouched.",
  "Framing — the planted page (City shelf, under the Wanted bar): for a crime you actually did, you can pin it on another name — plant evidence, steer a witness, forge paper, or point the Watch — with the odds and the exact sentence printed before you commit. The framed face the real thing: arrest, a trial where the planted evidence weighs, and the Salt Cells. And it can all come apart: investigations, the framed's friends, the press, and the framed's own digging close in at a pace the panel shows you. If a frame is exposed, the framer's name drops in the open and in the true ledger, the Watch's book catches fire — and the sentence the framed was going to get becomes the framer's, to the day. Protect a plant (clean the trail, build an alibi, bribe or discredit the investigator, destroy or re-plant evidence, hire a go-between, lie low) or fight one (challenge the evidence, find witnesses, swear an alibi, dig for the seams yourself). Everyone plays by the same rules: rivals, factions, and quieter hands can frame you and each other — and in shared worlds, Wardens can frame Wardens, with no protection and no impunity.",
  "Leveling, rebuilt as a real measure: XP now comes from what your deeds actually change — quests closed, coin taken, the story turned — and each level costs more than the last, steeply, the way mastery actually prices itself. Your level and the XP still owed to the next one stand on your Warden card and the Level panel (Warden shelf), with every recent gain itemized by what earned it. Skill points come only from level-ups now: one for an ordinary deed, two when the deed that crossed the line was hard. Every skill road runs eight to ten tiers deep, the authored roads end in a fork — one capstone closes the other — and depth in two roads at once earns named synergies. Repeating the same easy act pays less each day; rest pays a little; hiding pays half.",
  "The Wanted panel (City shelf): the Watch's book on you as a bar with named tiers — Unremarked, Watched, Wanted, Hunted, Manhunt — read per district as well as citywide, with the poster that sharpens while you're hot. And the roads back down are real and priced on the button: negotiate a fine on a thin book, surrender for a shorter sentence and a cleared book, bribe a patrol, a sergeant, or a magistrate (rising cost, rising risk), good works at the soup line, a planted press story, Temple sanctuary that freezes the book, a disguise, lying low — and at the far end, framing another name, or faking your own death. Wanted is per-Warden in shared worlds too.",
  "Prison is a life now, not a waiting room: the Salt Cells run a day with a shape — count and showers, breakfast, work and the yard, lunch in the meal hall (who you sit with is a vote), rec time, visitations every third day, dinner, lockdown. Take a job (kitchen, laundry, yard crew, library) and earn scrip for the commissary; know your cellmate Bram-Eddic across his own small arc; keep standing with the Lifers, the Wolves, and the Quiet; eat, or pay for not eating. And the wall has seams — five real roads out, each priced by the skill it tests, with the odds stated before you climb. Two attempts a week, then a week with no road at all. Success costs the harbor's full attention: heat 92 and hiding while it cools. A life sentence has no bail and no release date — and the wall is always, always there.",
  "Feeling bubbles: every person on the People screen now carries a small bubble — how they feel right now, and why, in the harbor's own bookkeeping: still angry about the warehouse, grieving a name the harbor took, warming to you by accumulation. It is read from what actually happened — your deeds to them, the world's deeds to people they love, the slow drift of days — never assigned in advance. Under it, a relationship book in the Status style: a title that evolves (The Friend, The Respected, The Knife…), a percentage that is simply your standing with them remapped, the numbers that feed it, the ladder of titles, and — at low standing — an honest note on what would mend it. In shared worlds, both are computed per viewing Warden.",
  "People stand grouped now, by relation and association: your household with you, your crew together, your businesses' staff, the cast's own families, the houses — and anyone tied to no one stands alone until a tie is chosen or earned. Swear someone in, marry, hire, and they move groups the moment the tie forms. Search still finds anyone in one step.",
  "The Library (new screen): three things that were long scrolls now stand in their own rooms — the Warden's journal bound as a book you flip page by page, the family tree in its own section (your line by generation with each generation's peak level, closed branches, and the harbor's families: the Reyes garret, the Halloran chair, the Grey line, the Temple's house, the Guild root, and the Kell line as far as the record honestly goes), and the endings in a section of their own. Every hidden detail in the Codex now carries a small note saying where it was noticed — the place, the light, the day.",
  "Three fixes from the harbor's own play: the swear-into-the-crew button answers on every screen now — success, or the reason at the tap point, never silence (the same law now guards every People-panel refusal). Health reads in plain words — Healthy, A little hurt, Hurt, Badly hurt, Critical — no more 'Hale'. And Wait and Sleep report themselves: the phase you waited to, the fatigue before → after, what the dawn brought while you were out of the world's way. Births before your time in Vesskar no longer print as negative days.",
  "Death is news now, and it stays news: when a Warden dies and a child takes the seal, the Crier prints the death with its cause as the world knows it, the notice joins the press book and a permanent death roll in the Household tab, and everyone who knew your parent knows three things — they are dead, how the harbor believes it happened, and that you are their child, judged as yourself and never as them returned. Ask anyone how they died and you'll hear the story bent by the teller; if the printed story is wrong, the seam shows, and the truth can be dug up with Speech and time — the corrected record prints beside the lie. A death that earns one gets a ballad and a harbor grave on the keepsake shelf. Shared worlds keep the same roll: a successor is known to every Warden as the dead Warden's child.",
  "The Gilded Eel is open (Coin & trade shelf): dice, the bell wheel, harbor cards, a self-bout and a pit circuit you fight yourself, and a betting book that prices the harbor's real fighters and settles at dawn — every game prints its true odds and the house edge it keeps. A marker desk lends against your signature; defaulted markers are sold to the loansharks. Shared worlds get the same tables and one shared book for the whole crew.",
  "True percentages: Weapon, Armor, Speech, Stealth, and Luck are real percentages now — built from gear, training, enchantments, stones, and earned growth, printed part by part, and spent in real rolls. Leveling up grows each by round((cap − current) × 5%) — a tad, scaled to where it stands — and named mentors drill each one for coin.",
  "The enchanter's bench (in the Eel): five workings in three tiers, honest failure and curse chances printed before you pay, gems encrusted and drawn at a stated risk, Temple cleansings — and an enchanted piece passed to a grown child or your apprentice becomes a named heirloom in the family book.",
  "The household deepens: a favor book with named souls, letters the world writes to you, crew roles for the sworn, companion outings, a property ladder with tenants, household staff, city projects and a late-life monument, fever waves and city-scale crises to answer, and a rumor you plant that can grow into real work.",
  "The city is easier to read at a glance: a senses panel on the City shelf (weather, season, fever, crisis, the Crier's latest, and how the street greets you), the civic calendar beyond Bell Day, a keepsake shelf at home, postcards after an ending — and a searchable master index across people, places, systems, and honors, in the Eel's Index tab.",
  "A fix at the recording layer: a deed, a journal page, a piece of harbor word, or a Crier item can no longer be written into the books twice. Runs already carrying a doubled entry clean themselves up the next time they load — nothing else in them is touched: every standing, quest, and deadline stands exactly as it was.",
  "A single tap now resolves a single moment: if the same choice or typed act is ever delivered twice, the second delivery is refused instead of recording the moment again.",
  "Every named soul now speaks in a voice of their own — rhythm, register, and a tell under stress — and it carries into their letters, their quotes in the Crier, and every room they walk into.",
  "The cast have lives of their own on the world clock: stated ambitions that advance or fail without you, and personal troubles (arcs) you can help, exploit, or watch resolve sideways. The Crier reports all of it.",
  "Trust opens the real doors: at regard 50 a person may tell you what they have never told anyone — and what you do with a secret (hold it, bury it, or sell it) is remembered like everything else.",
  "Learn people's daily rhythms and plan against them; write letters — from the new Letters panel or straight from the type-anything box — and get answers in their own voices; host dinners, wakes, and celebrations at your own table; take Pip as your apprentice and shape his road; and once a turning, Bell Day assembles the whole city and the bell names the year.",
  "Any moment can be captured as a card — the scene, your choice, the fallout, your name and titles — as clean copyable text. A capture only ever shows what you yourself saw.",
  "Shared worlds keep the festival and the table too: Bell Day dawns for the whole crew at once, and any Warden can host a gathering the others can attend.",
];

// ---------------- Chat filter ----------------
// Three strictness levels, chosen by the host at world creation and
// enforced on the server. "relaxed" screens only slurs; "standard"
// adds the common profanity; "strict" adds the milder words too.
// A filtered word is replaced with ••• and the message still posts —
// the sender is told it happened. Nothing is silently swallowed.

export type ChatStrictness = "relaxed" | "standard" | "strict";

const SLURS = [
  "nigger", "nigga", "faggot", "fag", "retard", "retarded", "tranny",
  "kike", "spic", "wetback", "chink", "coon",
];
const PROFANITY = [
  "fuck", "fucking", "fucker", "shit", "shitty", "bitch", "bitches",
  "asshole", "arsehole", "bastard", "whore", "slut", "dick", "cock",
  "pussy", "cunt", "piss", "bullshit", "dickhead", "motherfucker",
];
const MILD = ["damn", "dammit", "hell", "crap", "sucks", "kys"];

const LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "@": "a", "$": "s", "5": "s", "7": "t",
};

function normalizeToken(token: string): string {
  return token
    .toLowerCase()
    .split("")
    .map((ch) => LEET[ch] ?? ch)
    .join("")
    .replace(/[^a-z]/g, "");
}

export function chatWordSet(level: ChatStrictness): Set<string> {
  const words = [...SLURS];
  if (level !== "relaxed") words.push(...PROFANITY);
  if (level === "strict") words.push(...MILD);
  return new Set(words);
}

/** Filters one chat message at the given strictness. Returns the
 *  text to store/show and how many words were filtered. */
export function filterChatText(
  text: string,
  level: ChatStrictness,
): { text: string; filtered: number } {
  const set = chatWordSet(level);
  let filtered = 0;
  const out = text.replace(/[^\s]+/g, (token) => {
    const norm = normalizeToken(token);
    if (norm && set.has(norm)) {
      filtered += 1;
      return "•••";
    }
    return token;
  });
  return { text: out, filtered };
}

// ---------------- Solo feedback (stored on this device) ----------------
// The solo half of the feedback door: notes are kept in this
// browser's local storage and ride along with the story export, so
// "tell the dev" works with no account and no server round-trip.

export interface SoloFeedback {
  at: number;
  where: string;
  text: string;
}

const FEEDBACK_KEY = "vesskar_feedback";

export function loadSoloFeedback(): SoloFeedback[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (f): f is SoloFeedback =>
        !!f && typeof f === "object" &&
        typeof (f as SoloFeedback).text === "string",
    );
  } catch {
    return [];
  }
}

export function addSoloFeedback(where: string, text: string): SoloFeedback[] {
  const next = [...loadSoloFeedback(), { at: Date.now(), where, text }].slice(-50);
  try {
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked — the note still shows for this visit */
  }
  return next;
}

export function feedbackExportText(): string {
  const notes = loadSoloFeedback();
  if (notes.length === 0) return "";
  const lines = notes.map(
    (n) => `- [${new Date(n.at).toLocaleString()}] ${n.where ? `(${n.where}) ` : ""}${n.text}`,
  );
  return `\n\n——— NOTES FOR THE DEV (written in-game) ———\n${lines.join("\n")}`;
}

// ---------------- Freeform example prompts ----------------
// Rotating suggestions for the type-anything box, drawn from where
// the Warden actually stands — district, heat, family, crew, the
// hour — so the box teaches by example instead of sitting blank.

export function freeformExamples(s: GameState): string[] {
  const out: string[] = [];
  const district = districtById(s.district)?.name ?? "the Dockyards";
  if (s.heat >= 60) out.push("I pay off the patrol captain to lose my page of the book");
  if (s.heat >= 30) out.push("I keep my head down and ask who is watching the steps tonight");
  if (s.partnerId) out.push("I ask my partner, honestly, how they are carrying all this");
  if ((s.children ?? []).length > 0) out.push("I sit my child down and teach them the harbor's true names");
  if (s.allies.length > 0) {
    const ally = CAST.find((c) => c.id === s.allies[0]);
    if (ally) out.push(`I ask ${ally.name.split(" ")[0]} what they would do in my place`);
  }
  if (s.gold >= 40) out.push("I ask around the market who is quietly selling, and why");
  if (s.health <= 45) out.push("I find a quiet corner, eat something warm, and rest my eyes");
  out.push(`I walk ${district} slowly and listen for my name in other people's mouths`);
  out.push("I tell the nearest stranger the truth about why I came to Vesskar");
  out.push("I ask who profits most if I do nothing at all");
  return out.slice(0, 6);
}

// ---------------- Choice stake hints ----------------
// Honest, derived from the choice's own authored effects: a cost is
// a cost, heat is heat, a named soul involved is named. No odds, no
// percentages, nothing the effects don't already guarantee.

export function choiceStakeHints(choice: { effects: Effects }): string[] {
  const e = choice.effects;
  const hints: string[] = [];
  if (e.kill) {
    const target = CAST.find((c) => c.id === e.kill);
    hints.push(`${target?.name ?? "Someone"} may not survive this`);
  }
  if (typeof e.gold === "number" && e.gold < 0) hints.push(`Costs ${-e.gold} gold`);
  if (typeof e.gold === "number" && e.gold > 0) hints.push(`Pays ${e.gold} gold`);
  if (typeof e.heat === "number" && e.heat > 0) hints.push(`Heat +${e.heat} — the Watch keeps a book`);
  if (typeof e.heat === "number" && e.heat < 0) hints.push(`Heat ${e.heat} — cools the book on you`);
  if (typeof e.health === "number" && e.health < 0) hints.push("Your body pays for this one");
  if (typeof e.health === "number" && e.health > 0) hints.push("Mends you");
  if (e.injury) hints.push("Could leave a mark that lingers");
  const involved = Object.keys(e.npcs ?? {})
    .map((id) => CAST.find((c) => c.id === id)?.name)
    .filter((n): n is string => !!n);
  if (involved.length > 0) hints.push(`Involves ${involved.slice(0, 3).join(", ")}`);
  if (e.items && Object.keys(e.items).length > 0) hints.push("Goods change hands");
  return hints.slice(0, 3);
}
