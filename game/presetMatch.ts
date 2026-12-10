// Preset matching for typed actions (Version 36).
//
// The bug this fixes: a player who TYPES a clear paraphrase of one of
// the scene's own preset choices ("I ask the Widow which of the three
// rumors she made up" instead of clicking "Which parts did you
// invent?") was sent to the freeform judge — and on a host with no
// inference key configured, the judge's offline answer scored nothing
// and the authored outcome was lost entirely.
//
// The matcher runs BEFORE the judge. It compares the typed text
// against the preset choices on the table in the player's current
// scene and fires ONLY on a clear, unambiguous winner:
//
//   - Text is normalized (case, punctuation, contractions) and reduced
//     to meaningful content words: filler framing ("I ask…", "I tell
//     him…", first-person scaffolding, question words, ordinals) is
//     dropped, verbs are lightly stemmed, a small set of irregular
//     past tenses and true synonyms are canonicalized ("made up" →
//     invent, coin → gold, murder → kill).
//   - A content word only counts toward a choice when it is
//     DISCRIMINATING — present in that choice's label/detail and in
//     no other choice's text in the same scene. Words every choice
//     shares (the NPC's name, the place) can never manufacture a
//     match.
//   - Label words weigh 3, detail words weigh 1. A match fires only
//     when the best score is at least 3 (one real label word), leads
//     the runner-up by at least 3, and — when the runner-up scores at
//     all — at least doubles it. Any doubt means NO match, and the
//     typed action falls through to the judge exactly as before.
//
// Pure and dependency-free so the audit script can exercise it
// directly against the authored story data.

export interface PresetChoiceText {
  id: string;
  label: string;
  detail?: string;
}

/** Framing and function words: dropped from BOTH the typed text and
 *  the choice text, so "I ask the Widow…" and the imperative scaffolding
 *  of labels ("Take the…", "Tell her to…") never carry a match. */
const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "than", "so",
  "too", "very", "just", "only", "also", "even", "yet", "still",
  "already", "really", "actually", "simply", "perhaps", "maybe",
  "as", "at", "by", "for", "from", "in", "into", "of", "off", "on",
  "onto", "out", "over", "under", "to", "up", "down", "with", "within",
  "without", "about", "above", "across", "after", "against", "before",
  "behind", "below", "between", "during", "through", "toward",
  "towards", "upon", "per", "via", "back", "away", "along", "around",
  "i", "me", "my", "mine", "we", "us", "our", "ours", "you", "your",
  "yours", "he", "him", "his", "she", "her", "hers", "it", "its",
  "they", "them", "their", "theirs", "this", "that", "these", "those",
  "who", "whom", "whose", "which", "what", "when", "where", "why",
  "how", "all", "any", "both", "each", "every", "few", "more", "most",
  "other", "another", "some", "such", "no", "not", "nor", "now",
  "here", "there", "once", "again", "own",
  "am", "is", "are", "was", "were", "be", "been", "being", "have",
  "has", "had", "do", "does", "did", "done", "will", "would", "shall",
  "should", "can", "could", "may", "might", "must",
  "ask", "tell", "say", "go", "get", "let", "make", "take", "give",
  "put", "try", "want", "please",
  "myself", "yourself", "himself", "herself", "itself", "themselves",
  "dont", "doesnt", "didnt", "cant", "wont", "isnt", "arent", "wasnt",
  "werent", "couldnt", "shouldnt", "wouldnt", "hasnt", "havent",
  "first", "second", "third", "fourth", "fifth", "last",
]);

/** Irregular past tenses canonicalized to their base verb, so "I paid
 *  for it" meets a label that says "Pay". Applied before stemming. */
const IRREGULARS: Record<string, string> = {
  paid: "pay", drank: "drink", stole: "steal", took: "take",
  gave: "give", wrote: "write", spoke: "speak", hid: "hide",
  fled: "flee", swore: "swear", bought: "buy", sold: "sell",
  caught: "catch", found: "find", lost: "lose", won: "win",
  shot: "shoot", broke: "break", chose: "choose", brought: "bring",
  thought: "think", taught: "teach", sought: "seek", slept: "sleep",
  kept: "keep", held: "hold", sent: "send", spent: "spend",
  built: "build", meant: "mean", dealt: "deal", felt: "feel",
  heard: "hear", knew: "know", saw: "see", met: "meet", sat: "sit",
  stood: "stand", ran: "run", began: "begin", drew: "draw",
  grew: "grow", threw: "throw", flew: "fly", sank: "sink",
  rose: "rise", fell: "fall", froze: "freeze", tore: "tear",
  wore: "wear", dug: "dig", shook: "shake", struck: "strike",
  wept: "weep", knelt: "kneel", leapt: "leap", lit: "light",
  lent: "lend", rode: "ride", sang: "sing", swam: "swim",
  bit: "bite", bound: "bind", left: "leave", read: "read",
};

/** True synonyms and spelling variants, canonicalized AFTER stemming
 *  so a paraphrase's word meets the label's word. Kept deliberately
 *  tiny: every entry is a pair a reader would call the same deed. */
const SYNONYMS: Record<string, string> = {
  fabricate: "invent",
  fabricat: "invent",
  murder: "kill",
  slay: "kill",
  coin: "gold",
  money: "gold",
  rumour: "rumor",
  harbour: "harbor",
};

/** Light suffix stemmer. It does not need to be linguistically right —
 *  it needs to be CONSISTENT: the same transform runs over the typed
 *  text and the choice text, so "invented" meets "invent" and
 *  "prices" meets "price" from either side. */
function stem(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss"))
    w = w.slice(0, -1);
  // Doubled final consonant left by -ing/-ed stripping: "stopp" → "stop".
  if (
    w.length > 3 &&
    w[w.length - 1] === w[w.length - 2] &&
    !"aeiou".includes(w[w.length - 1]!)
  ) {
    w = w.slice(0, -1);
  }
  return w;
}

/** Reduce any text to its meaningful content words, normalized. */
export function contentTokens(text: string): string[] {
  const lowered = text.toLowerCase();
  // Phrasal synonyms first: "made up" (in any tense) is "invented".
  const phrased = lowered.replace(
    /\b(?:made|make|makes|making)\s+(?:it\s+)?up\b/g,
    " invent ",
  );
  const cleaned = phrased.replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ");
  const out: string[] = [];
  for (const raw of cleaned.split(/\s+/)) {
    if (!raw) continue;
    const base = IRREGULARS[raw] ?? raw;
    if (STOPWORDS.has(base)) continue;
    const stemmed = stem(base);
    if (STOPWORDS.has(stemmed)) continue;
    out.push(SYNONYMS[stemmed] ?? stemmed);
  }
  return out;
}

const LABEL_WEIGHT = 3;
const DETAIL_WEIGHT = 1;
const MIN_SCORE = 3;
const MIN_MARGIN = 3;

/**
 * Compare a typed action against the scene's preset choices. Returns
 * the winning choice's id on a confident, unambiguous match, or null
 * when there is any doubt — in which case the caller must fall
 * through to the normal freeform judge path, unchanged.
 */
export function matchPresetChoice(
  playerAction: string,
  choices: readonly PresetChoiceText[],
): string | null {
  if (choices.length === 0) return null;
  const typed = new Set(contentTokens(playerAction));
  if (typed.size === 0) return null;

  const profiles = choices.map((c) => ({
    id: c.id,
    label: new Set(contentTokens(c.label)),
    detail: new Set(contentTokens(c.detail ?? "")),
  }));

  // A word is discriminating only if exactly one choice on the table
  // uses it; shared words (the host's name, the place, the weather of
  // the scene) can never build a match.
  const profileCount = new Map<string, number>();
  for (const p of profiles) {
    for (const t of new Set([...p.label, ...p.detail])) {
      profileCount.set(t, (profileCount.get(t) ?? 0) + 1);
    }
  }
  const discriminating = (t: string) => (profileCount.get(t) ?? 0) === 1;

  let bestId: string | null = null;
  let best = 0;
  let second = 0;
  for (const p of profiles) {
    let score = 0;
    for (const t of typed) {
      if (!discriminating(t)) continue;
      if (p.label.has(t)) score += LABEL_WEIGHT;
      else if (p.detail.has(t)) score += DETAIL_WEIGHT;
    }
    if (score > best) {
      second = best;
      best = score;
      bestId = p.id;
    } else if (score > second) {
      second = score;
    }
  }

  if (best < MIN_SCORE) return null;
  if (best - second < MIN_MARGIN) return null;
  if (second > 0 && best < 2 * second) return null;

  // Negation and hypothetical framing never fire a preset: "I don't
  // ask which parts she invented" is the opposite deed, and "what
  // would happen if I invented…?" is a question about the deed, not
  // the deed. A negation that is part of the winning choice's own
  // wording ("Exile, not death") is the choice speaking, not a
  // refusal — that still matches.
  const rawWords = (text: string) =>
    new Set(
      text
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .split(/\s+/)
        .filter(Boolean),
    );
  const NEGATIONS = new Set([
    "not", "no", "never", "dont", "doesnt", "didnt", "cant", "wont",
    "isnt", "arent", "wasnt", "werent", "couldnt", "shouldnt",
    "wouldnt", "hasnt", "havent", "refuse", "refuses", "refusing",
    "refused", "nor", "neither",
  ]);
  const winner = choices.find((c) => c.id === bestId);
  const winnerWords = rawWords(`${winner?.label ?? ""} ${winner?.detail ?? ""}`);
  for (const w of rawWords(playerAction)) {
    if (NEGATIONS.has(w) && !winnerWords.has(w)) return null;
  }
  const lowered = playerAction.toLowerCase();
  if (
    /\b(what|how) would happen\b/.test(lowered) ||
    /^\s*if\b/.test(lowered) ||
    /\bif i (were|was|did|had)\b/.test(lowered)
  ) {
    return null;
  }
  return bestId;
}
