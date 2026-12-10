// Round twenty-six — release polish logic: the version stamp and
// what's-new notes, the shared-world chat filter (mirrored on the
// server, which is the copy that actually enforces), rotating
// freeform example prompts drawn from the Warden's actual situation,
// and honest stake hints for choice cards, derived from the choice's
// own authored effects — never invented, never a fake percentage.

import { CAST, type Effects, type GameState } from "./types";
import { districtById } from "./systems";

export const GAME_VERSION = "38";
export const GAME_VERSION_LABEL = "Version 38 — The Harbor, Organized";

/** One shipped update, in plain words. Newest first. The main menu
 *  shows only the ones this player has not seen yet; marking one
 *  seen makes it vanish from the menu for good (it stays in the
 *  collapsed past-updates archive inside the panel). */
export interface GameUpdate {
  id: string;
  version: string;
  date: string;
  title: string;
  lines: string[];
}

export const UPDATES: GameUpdate[] = [
  {
    id: "v38-organized",
    version: "38",
    date: "December 10, 2026",
    title: "The harbor, organized",
    lines: [
      "Every screen now opens one labeled section at a time — the title screen, setup, the class forge, Help, Settings, multiplayer, and Creator Mode included. No more endless scrolling to find one door.",
      "What's new lives on the main menu and only shows updates you have not seen. Mark one seen and it vanishes; past updates wait in a collapsed archive.",
      "Long lists (letters, notes, your story, the cast) now show a first page with a show-more button, and search where a list can grow long.",
      "The typed box is there while a story outcome waits, and on the death screen too — your words always have somewhere to go.",
      "Small fixes with real weight: the tide's printed percentages now move the rolls they describe, restitution coin actually changes hands, and your lifetime gold book counts shop, work, bank, and business coin.",
    ],
  },
  {
    id: "v37-counter",
    version: "37",
    date: "December 5, 2026",
    title: "A private counter for the maker",
    lines: [
      "The maker can now privately see how many Wardens are playing. Nothing about your game changed.",
    ],
  },
  {
    id: "v36-typed-words",
    version: "36",
    date: "December 5, 2026",
    title: "Typed words count in full",
    lines: [
      "Type your own wording of a choice on the table and the game resolves it as that choice — its real outcome, effects, and next scene — exactly as if you had tapped it.",
      "The match is careful: it only fires when one choice is the clear winner. Anything doubtful is judged as your own move, as before.",
    ],
  },
  {
    id: "v35-shelves",
    version: "35",
    date: "December 4, 2026",
    title: "Every shelf, one section at a time",
    lines: [
      "Each tab carries a labeled sub-shelf bar and shows one section at a time, with counts in the labels.",
      "Activity, News, Inbox, and Notes each have their own home, and nothing else lives there.",
    ],
  },
  {
    id: "v34-afterlife",
    version: "34",
    date: "December 4, 2026",
    title: "The afterlife is a real place",
    lines: [
      "Every dead soul is tracked: the good rest on the Bright Shore and guide the living; the rest climb the Undertide's seven stages, one per dawn.",
      "A soul that passes all seven returns as a Ghost. Purging a Ghost is final — unmade forever, with the stakes printed before you commit.",
      "While you stand in the afterlife, the whole game wears the realm.",
    ],
  },
  {
    id: "launch",
    version: "Launch",
    date: "December 4, 2026",
    title: "Consequences launches",
    lines: [
      "The harbor opens: a story RPG where nothing you choose is blocked — the city just remembers, and answers.",
      "Type any move or words in any scene, keep three ledgers, and play alone or with up to eight Wardens in one shared world.",
    ],
  },
];

const SEEN_KEY = "vesskar_whatsnew_seen";

/** Seen update ids for this player, on this device. First-ever
 *  launch: everything older than the newest update starts seen, so
 *  a new player is greeted by one update, not a museum. */
export function loadSeenUpdates(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (raw === null) {
      const seeded = UPDATES.slice(1).map((u) => u.id);
      localStorage.setItem(SEEN_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return UPDATES.slice(1).map((u) => u.id);
  }
}

export function markUpdatesSeen(ids: string[]): string[] {
  const next = [...new Set([...loadSeenUpdates(), ...ids])];
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked — the panel still hides them for this visit */
  }
  return next;
}

export function unseenUpdates(seen: string[] = loadSeenUpdates()): GameUpdate[] {
  return UPDATES.filter((u) => !seen.includes(u.id));
}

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
