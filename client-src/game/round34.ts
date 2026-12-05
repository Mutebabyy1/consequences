// Round thirty-four — THE AFTERLIFE BOOK.
//
// The law, as the Warden laid it down:
//  * The good dead go to the Bright Shore — Vesskar's paradise
//    above the harbor mists. They do NOT come back; paradise is
//    not a door. But they can still guide: dreams, omens, warnings,
//    and testimony carried on the light.
//  * Everyone else goes down to the Undertide, and for the wicked
//    it is exactly what the old books promised: pain and torment,
//    stage after stage. A soul returns ONLY by passing all seven
//    stages — and returns as a Ghost, never as flesh.
//  * A returned Ghost lives one of three hauntings: it hunts the
//    one who killed it, it helps an investigation as a witness of
//    its own death, or it is a menace that haunts the whole harbor.
//  * A Ghost can be PURGED — bell, salt, and the names spoken in
//    the right order — and purging is FINAL: unmade, gone forever.
//    Death is permanent; the Undertide road is a single second
//    chance, and a purge burns even that. Nothing restores the
//    purged — no angel, no guidance, no climb, no second ghost.
//  * And rarely — genuinely rarely — when a living soul stands at
//    the very edge, a Guardian Angel from the Bright Shore reaches
//    down and pulls them back. It is never a strategy. It is a
//    mercy, and mercies are not scheduled.

import {
  CAST,
  addJournal,
  applyEffects,
  type Effects,
  type GameState,
  type NpcId,
  type R34Soul,
} from "./types";
import { pushNews } from "./round8";
import { HELL_STAGES } from "./round33";
import { DISTRICTS } from "./systems";

export const districtName34 = (id: string): string =>
  DISTRICTS.find((d) => d.id === id)?.name ?? id;

export type R34Result = { state: GameState; note: string };
const done = (state: GameState, note: string): R34Result => ({ state, note });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const withR34 = (s: GameState, patch: Partial<GameState["r34"]>): GameState => ({
  ...s,
  r34: { ...s.r34, ...patch },
});

export const npcName34 = (id: string): string =>
  CAST.find((c) => c.id === id)?.name ?? id;

/** The Guardian Angel's arithmetic, printed honestly: a 4% chance
 *  at the brink, and never twice within a fortnight of dawns. */
export const ANGEL_CHANCE = 0.04;
export const ANGEL_COOLDOWN_DAYS = 14;

/** How each soul's life weighs in the afterlife's book — judged
 *  from the life the harbor actually saw: the healers, advocates,
 *  ferrymen of children and keepers of honest books rest bright;
 *  the Ledger's hands, killers for coin and breakers of the city
 *  go down wicked; the rest are contested, and the Undertide
 *  argues over them stage by stage. */
export const SOUL_MARKS: Record<string, { mark: R34Soul["mark"]; why: string }> = {
  anselm: { mark: "bright", why: "a life spent mending other people's bodies and refusing payment from the poor" },
  verity: { mark: "bright", why: "an advocate's life — she spoke for the celled who could not speak" },
  pip: { mark: "bright", why: "a child, and the harbor's one unarguable innocent" },
  ines: { mark: "bright", why: "the apothecary who treated fevers in houses that could not pay" },
  odessa: { mark: "bright", why: "the bell-keeper who tolled for every soul alike, enemy and friend" },
  nessa: { mark: "bright", why: "a hearth kept open — no traveler of hers ever slept hungry" },
  tomas: { mark: "bright", why: "an honest dockhand's life, heavy only with other people's loads" },
  ana: { mark: "bright", why: "she carried her brother's name and the docks' children through every hard year" },
  mirela: { mark: "bright", why: "she stayed in the drowning streets and ferried the Quarter's children to school" },
  bram: { mark: "bright", why: "the ferryman who never once charged the dead more than the one coin, and carried the coinless anyway" },
  roan: { mark: "bright", why: "twenty years of bringing them back alive and fed, when dead paid the same" },
  runa: { mark: "bright", why: "the clerk who found three living people the city had buried on paper, and dug them out" },
  cato: { mark: "bright", why: "the board-keeper whose posted pay was always the pay actually paid" },
  sef: { mark: "bright", why: "an auctioneer whose every lot was exactly what he called it — no more, and no less" },
  isolde: { mark: "contested", why: "the Watch's hard hand: lawful, feared, and not always merciful" },
  yara: { mark: "contested", why: "a watchman's life — duty done, some of it in the dark" },
  joren: { mark: "contested", why: "a foreman's life of hard bargains and harder hands" },
  tammas: { mark: "contested", why: "a lifer's book: the crime was real, and so were the years" },
  nadia: { mark: "contested", why: "the pit-master dealt honest odds over real blood" },
  mara: { mark: "wicked", why: "a smuggler who ran Ledger cargo and knew what was in the crates" },
  sella: { mark: "wicked", why: "the Ledger's bookkeeper — she priced people, and collected" },
  kasper: { mark: "wicked", why: "the Eel's keeper, who grew fat on other men's markers and desperation" },
  fen: { mark: "wicked", why: "a fence and a bail-shark — every desperate man's discount was his profit" },
  harrow: { mark: "wicked", why: "the Guild's patriarch, who starved districts on paper and called it policy" },
  vex: { mark: "wicked", why: "the Creditor — he built an empire out of other people's owing" },
  corin: { mark: "wicked", why: "the Ledger's silk glove over a knife hand" },
  lace: { mark: "wicked", why: "the Widow, who collected names the way other widows collect rent" },
  ivo: { mark: "wicked", why: "the Eel — a runner for the Ledger's darkest errands" },
  rook: { mark: "wicked", why: "the Ledger's rising hand, climbing over whoever was underfoot" },
  cassian: { mark: "wicked", why: "the quiet man — whatever the full book says, the afterlife reads the strings in his hands" },
};

export function soulMark(id: string): { mark: R34Soul["mark"]; why: string } {
  return SOUL_MARKS[id] ?? { mark: "contested", why: "a life the harbor argued about, and still does" };
}

function makeSoul(s: GameState, npcId: string, diedDay: number): R34Soul {
  const { mark, why } = soulMark(npcId);
  void why;
  const ghost = s.r33.npcGhosts.find((g) => g.npcId === npcId && !g.banished);
  if (ghost) {
    const death = s.deaths.find((d) => d.npcId === npcId);
    const mode: R34Soul["mode"] = death?.by ? "killer" : "menace";
    return {
      npcId,
      name: npcName34(npcId),
      place: "ghost",
      stage: 7,
      mode,
      mark,
      diedDay,
      returnedDay: ghost.returnedDay,
      lastActDay: ghost.lastHauntDay,
      purged: 0,
      hauntDistrict: "veil",
    };
  }
  return {
    npcId,
    name: npcName34(npcId),
    place: mark === "bright" ? "bright" : "undertide",
    stage: 0,
    mode: "",
    mark,
    diedDay,
    returnedDay: 0,
    lastActDay: 0,
    purged: 0,
    hauntDistrict: "",
  };
}

/** The angel, when heaven sends one, is a NAME — an actual good
 *  dead soul resting on the Bright Shore, recorded in the book.
 *  While no good soul rests there, no hand reaches down: that is
 *  the law, and the panel prints it. */
export function pickAngel(s: GameState, rng: () => number): R34Soul | null {
  const bright = Object.values(s.r34.souls).filter((x) => x.place === "bright");
  if (bright.length === 0) return null;
  return bright[Math.floor(rng() * bright.length)] ?? null;
}

/** Sort the dead into the book. The first sorting (a run that
 *  predates this book) classifies the existing memorial roll as
 *  it stands — no angel reaches backward, no ghost is invented.
 *  Later deaths are sorted as they come. */
export function ensureSouls(s: GameState): GameState {
  let cur = s;
  const souls = { ...cur.r34.souls };
  let changed = false;
  for (const d of cur.deaths) {
    if (!souls[d.npcId]) {
      souls[d.npcId] = makeSoul(cur, d.npcId, d.day);
      changed = true;
    }
  }
  // A soul the old RETURNS column already walks as a Ghost keeps
  // walking, even if its death record predates the roll's keeping.
  for (const g of cur.r33.npcGhosts) {
    if (!g.banished && !souls[g.npcId]) {
      souls[g.npcId] = makeSoul(cur, g.npcId, 0);
      changed = true;
    }
  }
  if (changed || !cur.r34.seeded) {
    cur = withR34(cur, { souls, seeded: true });
  }
  return cur;
}

/** The printed chance for an Undertide soul's next stage. The
 *  wicked climb a harder stair — that is the torment working as
 *  designed. (A purged soul does not climb at all — purging is
 *  erasure, and the purged are not in this book's arithmetic.) */
export function npcStageChance(soul: R34Soul): number {
  const stage = HELL_STAGES[clamp(soul.stage, 0, 6)]!;
  let pct = stage.base - 18; // the dead climb slower than the Warden's own road
  if (soul.mark === "wicked") pct -= 16;
  else if (soul.mark === "contested") pct -= 6;
  return clamp(pct, 8, 85);
}

function chronicle34(s: GameState, action: string, outcome: string): GameState {
  return {
    ...s,
    chronicle: [
      ...s.chronicle,
      {
        chapter: 3,
        sceneTitle: "The afterlife",
        action,
        outcome,
        freeform: false,
      },
    ],
  };
}

function setSoul(s: GameState, soul: R34Soul): GameState {
  return withR34(s, { souls: { ...s.r34.souls, [soul.npcId]: soul } });
}

/** The Guardian Angel reaches for a freshly fallen NPC — before
 *  the book sorts them. Only deaths no living hand dealt (the
 *  years, the fever, the harbor's accidents) can be refused this
 *  way; a murder is a murder, and the angel does not unmake other
 *  people's choices. Returns the saved state, or null. */
function angelInterceptNpc(s: GameState, rng: () => number): GameState | null {
  if (s.day - s.r34.lastAngelDay < ANGEL_COOLDOWN_DAYS && s.r34.lastAngelDay > 0) return null;
  const fresh = s.deaths.filter(
    (d) => !s.r34.souls[d.npcId] && d.day >= s.day - 1 && (!d.by || d.by === "an unknown hand"),
  );
  if (fresh.length === 0) return null;
  const angel = pickAngel(s, rng);
  if (!angel) return null; // no good soul rests on the Shore to be sent
  if (rng() >= ANGEL_CHANCE) return null;
  const saved = fresh[fresh.length - 1]!;
  const name = npcName34(saved.npcId);
  let cur: GameState = {
    ...s,
    dead: s.dead.filter((id) => id !== saved.npcId),
    deaths: s.deaths.filter((d) => d.npcId !== saved.npcId),
  };
  cur = withR34(cur, {
    angelSaves: cur.r34.angelSaves + 1,
    lastAngelDay: cur.day,
    angelName: angel.name,
    angelFor: name,
  });
  cur = chronicle34(
    cur,
    `A Guardian Angel intervenes — ${angel.name} saves ${name}`,
    `${name} was at the very edge — gone, by every account the infirmary keeps — and then, in front of witnesses who will argue about it for the rest of their lives, breathing again. A warmth like morning through a chapel window, a smell of rain on hot stone, and a life handed back. The Temple's word for it is the only word anyone uses: a Guardian Angel, down from the Bright Shore — and the Shore's own book names the angel: ${angel.name}, who lived well, died, and reached back. It does not happen often. It will be talked about for years precisely because it does not happen often.`,
  );
  cur = pushNews(
    cur,
    `MIRACLE AT THE INFIRMARY — ${name} lives`,
    `The harbor is asked to believe, on the word of the infirmary staff, that ${name} — dead, certified, the sheet already drawn — sat up breathing at dawn with the color coming back like a tide. The Temple rings the small bell, the one it keeps for things it cannot explain and will not deny, and names the angel without hesitation: ${angel.name}, of the Bright Shore. The Crier prints it because three nurses, a surgeon, and a gravedigger all sign the same account.`,
    "plain",
    saved.npcId,
  );
  cur = addJournal(cur, `The angel's hand — ${name}`, `They were gone and then they were not. The Temple names the angel: ${angel.name}. The blessed do not come back to live — but once in a long while, one reaches down. That, the Temple says, is rather the point of hands like that.`);
  return cur;
}

/** The Guardian Angel reaches for the WARDEN at the brink — called
 *  by the settle law at the exact moment a death would land. Same
 *  printed odds, same fortnight's silence afterward. Returns the
 *  saved state (health restored to a thread), or null. */
export function angelSaveWarden(s: GameState, rng: () => number): GameState | null {
  if (s.r34.lastAngelDay > 0 && s.day - s.r34.lastAngelDay < ANGEL_COOLDOWN_DAYS) return null;
  if (s.flags.includes("natural_death") || s.flags.includes("starved_death")) return null;
  // The book must know the dead before heaven can name one of
  // them: sort first (idempotent), then ask who rests bright.
  const sorted = ensureSouls(s);
  const angel = pickAngel(sorted, rng);
  if (!angel) return null; // no good soul rests on the Shore to be sent
  if (rng() >= ANGEL_CHANCE) return null;
  let cur: GameState = {
    ...sorted,
    health: 30,
    flags: sorted.flags.filter((f) => f !== "mortal_wound"),
  };
  cur = withR34(cur, {
    angelSaves: cur.r34.angelSaves + 1,
    lastAngelDay: cur.day,
    angelName: angel.name,
    angelFor: cur.wardenName || "The Warden",
  });
  cur = chronicle34(
    cur,
    `A Guardian Angel intervenes — ${angel.name} saves the Warden`,
    `It was over. That is the honest sentence, and the chronicle does not soften it: the Warden was dying, and then — warmth, a pressure like a hand between the shoulder blades, the smell of rain on hot stone — they were not. Thirty heartbeats' worth of life, handed back by a Guardian Angel the Shore's book names: ${angel.name}, who lived well, died, and reached back down. It will not come when called. It has never once come when called.`,
  );
  cur = pushNews(
    cur,
    "THE WARDEN LIVES — the Temple names the angel",
    `The Warden of Vesskar should be dead this morning, by the account of everyone who watched it happen. Instead the Warden walks, pale and breathing, and three separate witnesses use the same impossible words: a hand, a warmth, a light like morning through chapel glass. The Temple rings the small bell and names the angel: ${angel.name}, of the Bright Shore. The Crier does not argue with the bell.`,
    "plain",
    "warden",
  );
  cur = addJournal(cur, "The angel's hand", `I was dying. I know the shape of that room now, the one at the end. And then I was here instead, with thirty breaths I did not earn. The Temple names the angel: ${angel.name}. The Temple, for once, may be understating it.`);
  return cur;
}

/** Dawn in the afterlife: the fresh dead are sorted (an angel may
 *  refuse one of them first), the Undertide's prisoners climb or
 *  suffer, the returned act on their hauntings, and the Bright
 *  Shore — sometimes — leans down a word of guidance. */
export function processDawn34(s: GameState, rng: () => number): GameState {
  let cur = s;
  // An angel may refuse a fresh, handless death before the book
  // sorts it. (The first sorting of an old roll never rolls.)
  if (cur.r34.seeded) {
    const saved = angelInterceptNpc(cur, rng);
    if (saved) cur = saved;
  }
  cur = ensureSouls(cur);

  const souls = Object.values(cur.r34.souls);
  for (const soul of souls) {
    const live = cur.r34.souls[soul.npcId];
    if (!live) continue;
    if (live.place === "undertide") {
      // The climb: one attempt a dawn, at the printed odds. The
      // torment is not decoration — failing is the sentence, and
      // the wicked fail harder.
      const pct = npcStageChance(live);
      const roll = Math.floor(rng() * 100) + 1;
      if (roll <= pct) {
        const stage = live.stage + 1;
        if (stage >= 7) {
          // Returned — as a Ghost, with a haunting chosen by the
          // shape of their death.
          const death = cur.deaths.find((d) => d.npcId === live.npcId);
          const mode: R34Soul["mode"] =
            death?.by && death.by !== "an unknown hand"
              ? "killer"
              : rng() < 0.45
                ? "witness"
                : "menace";
          cur = setSoul(cur, {
            ...live,
            place: "ghost",
            stage: 7,
            mode,
            returnedDay: cur.day,
            hauntDistrict: mode === "witness" ? "temple" : mode === "killer" ? cur.district : "veil",
          });
          if (!cur.r33.npcGhosts.some((g) => g.npcId === live.npcId)) {
            cur = {
              ...cur,
              r33: {
                ...cur.r33,
                npcGhosts: [
                  ...cur.r33.npcGhosts,
                  {
                    npcId: live.npcId,
                    name: live.name,
                    grudge: mode === "killer" ? 80 : mode === "menace" ? 55 : 25,
                    returnedDay: cur.day,
                    banished: false,
                    lastHauntDay: 0,
                  },
                ],
              },
            };
          }
          cur = pushNews(
            cur,
            `A RETURN — ${live.name} walks as a Ghost`,
            `${live.name} has come back through all seven stages of the Undertide — the only road back there has ever been — and walks the harbor as a Ghost, unaged, unhurried, titled in the Registry's RETURNS column. ${mode === "killer" ? "The harbor knows whose hand sent them down, and is watching that reunion with professional interest." : mode === "witness" ? "Word at the Temple is that the returned soul means to speak — to testify — and the harbor's unfinished investigations have gone very quiet." : "And the word on the street is worse: this one did not come back FOR anything. This one came back to haunt, and everyone is a door to knock on."}`,
            "plain",
            live.npcId,
          );
          cur = chronicle34(cur, `${live.name} returns as a Ghost`, `Passed all seven stages of the Undertide and returned as a Ghost — ${mode === "killer" ? "hunting the one who killed them" : mode === "witness" ? "come to help the living finish what their death left open" : "a menace abroad, haunting whom it pleases"}.`);
        } else {
          cur = setSoul(cur, { ...live, stage });
        }
      }
      // A failed roll changes nothing but the soul, and the soul
      // is changed by failing: that is the Undertide working.
    } else if (live.place === "ghost") {
      if (cur.day - live.lastActDay < 1) continue;
      const death = cur.deaths.find((d) => d.npcId === live.npcId);
      if (live.mode === "killer" && death?.by) {
        if (death.by === "warden") {
          if (rng() < 0.5) {
            cur = applyEffects(cur, { health: -4, fatigue: 12 }).state;
            cur = setSoul(cur, { ...live, lastActDay: cur.day, hauntDistrict: cur.district });
            cur = chronicle34(cur, `The Ghost ${live.name} haunts the Warden`, `They were killed by the Warden's hand, and the debt walks at night in ${districtName34(cur.district)}: cold in the room, the lamp refusing its shape, sleep broken into pieces — four health and a night's rest (fatigue +12) taken by morning. The hunt is a siege, not a sword — dread laid night by night, in the district where the Warden actually sleeps.`);
          }
        } else if (!cur.dead.includes(death.by as NpcId) && CAST.some((c) => c.id === death.by)) {
          const targetId = death.by as NpcId;
          cur = {
            ...cur,
            dread: { ...cur.dread, [targetId]: clamp((cur.dread[targetId] ?? 0) + 12, 0, 100) },
          };
          if (rng() < 0.1) {
            cur = applyEffects(cur, {
              kill: targetId,
              killBy: "ghost",
              killCause: `taken by the Ghost ${live.name} — the debt of their own killing, collected in the dark`,
            } as Effects).state;
            cur = pushNews(cur, `A KILLER IS TAKEN BY THE GHOST`, `${npcName34(targetId)} was found at dawn, dead without a wound the surgeons can name, in a room locked from the inside. The harbor knows whose work it was. The harbor, notably, is not sorry.`, "plain", targetId);
            cur = chronicle34(cur, `The Ghost ${live.name} collects the debt`, `${npcName34(targetId)} is dead, killed by the soul they killed. The eighth stage — what a Ghost does after the debt — nobody passes for them.`);
          }
          cur = setSoul(cur, { ...(cur.r34.souls[live.npcId] ?? live), lastActDay: cur.day, hauntDistrict: cur.district });
        }
      } else if (live.mode === "menace") {
        // A menace MOVES: a different district's doors each dawn,
        // tracked in the book, so the sightings have an address.
        const drift = DISTRICTS[(cur.day + live.npcId.length) % DISTRICTS.length]!;
        cur = setSoul(cur, { ...live, hauntDistrict: drift.id });
        if (rng() < 0.45) {
          const living = CAST.filter((c) => !cur.dead.includes(c.id));
          const victim = living[Math.floor(rng() * living.length)];
          if (victim) {
            cur = {
              ...cur,
              dread: { ...cur.dread, [victim.id]: clamp((cur.dread[victim.id] ?? 0) + 8, 0, 100) },
            };
            if (cur.allies.includes(victim.id) || cur.partnerId === victim.id) {
              cur = applyEffects(cur, { fatigue: 6 }).state;
            }
            cur = chronicle34(cur, `The Ghost ${live.name} haunts ${victim.name}`, `No grudge, no pattern anyone can prosecute — the returned menace drifted into ${districtName34(drift.id)} and simply chose a door, and stood behind it all night. ${victim.name}'s household leaves the shutters open now, to let it be somebody else's window.`);
            cur = setSoul(cur, { ...(cur.r34.souls[live.npcId] ?? live), lastActDay: cur.day, hauntDistrict: drift.id });
          }
        }
      } else if (live.mode === "witness") {
        // A witness ghost testifies on its own schedule when there
        // is something true to say: a framed bounty stands exposed.
        const framed = cur.r33.bounties.find((b) => b.status === "open" && b.framed);
        if (framed && rng() < 0.5) {
          cur = {
            ...cur,
            r33: {
              ...cur.r33,
              bounties: cur.r33.bounties.map((b) =>
                b.id === framed.id ? { ...b, status: "gone" as const } : b,
              ),
            },
          };
          cur = withR34(cur, {
            witnessed: cur.r34.witnessed + 1,
            leadText: `Marked by the Ghost ${live.name}'s testimony: the price on ${framed.targetName} was a frame — its seams are named in the Temple's listening-room record.`,
            leadDay: cur.day,
            leadBountyId: framed.id,
          });
          cur = pushNews(cur, `A GHOST TESTIFIES — a price was a frame`, `The Ghost ${live.name}, who died with the harbor's unfinished business in their mouth, has spoken — in dreams, in the Temple's listening room, in words three clerks wrote down identically. The price on ${framed.targetName} was a FRAME, and the board has struck it. The dead, it turns out, make unimpeachable witnesses: they cannot be bribed, and they cannot be threatened with the one thing left.`, "plain", live.npcId);
          cur = chronicle34(cur, `The Ghost ${live.name} testifies`, `Their testimony struck the framed price on ${framed.targetName} from the bounty board. An investigation the living could not finish, finished by the dead it was about.`);
          cur = setSoul(cur, { ...(cur.r34.souls[live.npcId] ?? live), lastActDay: cur.day, hauntDistrict: "temple" });
        }
      }
    }
  }

  // The Bright Shore leans down — sometimes. Guidance, never
  // rescue: the blessed do not leave paradise, they speak — and
  // the speaking DOES things in the world: a warning is flagged
  // in the book until its day passes, a lead is marked against
  // the bounty it concerns, a blessing is a real timed buff.
  const bright = Object.values(cur.r34.souls).filter((x) => x.place === "bright");
  if (bright.length > 0 && rng() < 0.22) {
    const guide = bright[Math.floor(rng() * bright.length)]!;
    const framed = cur.r33.bounties.find((b) => b.status === "open" && b.framed);
    if (framed) {
      const text = `${guide.name}, from the Bright Shore, in a dream the color of early morning: "The price on ${framed.targetName} is a coat worn by a frame, Warden. Look before you hunt. We can see the seams from here."`;
      cur = withR34(cur, {
        guidanceFrom: guide.name,
        guidanceText: text,
        guidanceDay: cur.day,
        leadText: `Marked by ${guide.name} of the Bright Shore: the price on ${framed.targetName} is a frame wearing a bounty's coat — investigate before you hunt.`,
        leadDay: cur.day,
        leadBountyId: framed.id,
      });
      cur = { ...cur, notices: [`☀ A Bright lead is marked in the afterlife book: the price on ${framed.targetName} is a frame. Investigate before you hunt.`, ...cur.notices].slice(0, 5) };
    } else if (cur.heat >= 40) {
      const text = `${guide.name}, from the Bright Shore, in a dream the color of early morning: "The Watch's book is open on your name and the pages are turning. Cool it, Warden. Paradise is patient, but it is not the only thing watching."`;
      cur = withR34(cur, {
        guidanceFrom: guide.name,
        guidanceText: text,
        guidanceDay: cur.day,
        warningText: text,
        warningUntilDay: cur.day + 3,
      });
      cur = { ...cur, notices: [`☀ A Bright warning stands flagged until day ${cur.day + 3}: the Watch's book is open on your name. Cool it.`, ...cur.notices].slice(0, 5) };
    } else {
      cur = applyEffects(cur, { buff: "bright_blessing" }).state;
      const text = `${guide.name}, from the Bright Shore, in a dream the color of early morning: "You are doing better than you think, and worse than you fear — which is to say, a life. Keep the small promises. We keep count of those up here, and the count is kinder than the harbor's." You wake blessed: the Bright Blessing rides you for a stretch of decisions — trouble costs less, and mending finds you faster.`;
      cur = withR34(cur, { guidanceFrom: guide.name, guidanceText: text, guidanceDay: cur.day });
    }
  }
  return cur;
}

/** Purge a Ghost — FINAL. Bell, salt, and the names spoken in
 *  the right order do not send a Ghost back down; they UNMAKE it.
 *  A purged soul is gone forever: no Undertide, no second climb,
 *  no second ghost, no angel's hand, no guidance, nothing. Death
 *  is permanent in Vesskar; the Undertide road is a single second
 *  chance, and purging burns even that. The odds print before the
 *  rite: 55%, +1 for every 5 points of Temple standing, capped 80.
 *  A failed purge makes a menace of anything. */
export function purgeGhost(s: GameState, npcId: string, rng: () => number): R34Result {
  const soul = s.r34.souls[npcId];
  if (!soul || soul.place !== "ghost")
    return done(s, "No Ghost by that name walks the harbor to be purged.");
  const pct = clamp(55 + Math.floor((s.factions.temple ?? 0) / 5), 55, 80);
  const roll = Math.floor(rng() * 100) + 1;
  let cur = s;
  if (roll <= pct) {
    cur = setSoul(cur, { ...soul, place: "purged", mode: "", purged: soul.purged + 1, lastActDay: cur.day, hauntDistrict: "" });
    cur = {
      ...cur,
      r33: {
        ...cur.r33,
        npcGhosts: cur.r33.npcGhosts.filter((g) => g.npcId !== npcId),
      },
    };
    cur = withR34(cur, { purgedCount: cur.r34.purgedCount + 1 });
    cur = pushNews(cur, `A GHOST IS PURGED — ${soul.name} is gone, forever`, `Bell, salt, and the names spoken in the right order on the Veil Steps at dusk: the Ghost ${soul.name} has been purged — not sent back down, UNMADE. There is no stage nothing waiting for them, no climb, no second return. The Registry strikes the name from the RETURNS column and rules a line through the memorial entry that no clerk will ever write under again. The Temple does not celebrate. Purging is not a victory; it is an ending, the only true one the harbor knows how to make.`, "plain", npcId);
    cur = chronicle34(cur, `The Ghost ${soul.name} is purged — gone forever`, `The rite held (rolled ${roll} against ${pct}%). ${soul.name} is not in the Undertide, not on the Shore, not anywhere. Existence over: no second climb, no second ghost, no angel's hand reaches what has been purged. Death was permanent; the Undertide was the one second chance; the purge burned it.`);
    return done(cur, `The purge holds (rolled ${roll} against ${pct}%). The bell's note goes down through the harbor like a stone through water, and where ${soul.name} stood there is only the smell of salt and hot wax — and then not even that. Understand what you have done, because the book does: ${soul.name} is GONE. Not below, not above, not climbing. No second chance, no return, no angel, no guidance — forever. The memorial roll keeps the name and the one word that ends it: purged.`);
  }
  cur = setSoul(cur, { ...soul, mode: "menace", lastActDay: cur.day });
  cur = applyEffects(cur, { health: -5 }).state;
  cur = chronicle34(cur, `The purge of ${soul.name} FAILS`, `The bell cracked its note (rolled ${roll} against ${pct}%) and the Ghost came through the rite angrier than it went in. Whatever it was haunting before, it haunts everything now.`);
  return done(cur, `The purge FAILS (rolled ${roll} against ${pct}%). The bell's note cracks, the salt line breaks, and ${soul.name} comes through the rite with the whole harbor for a grudge now — a menace, and the backwash of it costs you 5 health. The Temple will sell you another bell. It will not pretend the second rite is safer.`);
}

/** Hear a witness Ghost's testimony: what they saw of their own
 *  death, and what it opens. Once per ghost per three days. */
export function askGhostWitness(s: GameState, npcId: string): R34Result {
  const soul = s.r34.souls[npcId];
  if (!soul || soul.place !== "ghost")
    return done(s, "No Ghost by that name walks the harbor to testify.");
  if (soul.mode !== "witness")
    return done(s, `${soul.name} did not come back to testify — their haunting is ${soul.mode === "killer" ? "a hunt, and the hunt does not give interviews" : "the harbor at large, and it does not keep office hours"}. Witness work belongs to the Ghosts who chose it.`);
  if (s.day - soul.lastActDay < 3 && soul.lastActDay > 0)
    return done(s, `${soul.name} has spoken recently, and the dead ration their words the way the living ration bread in a siege. Three days between testimonies.`);
  const death = s.deaths.find((d) => d.npcId === npcId);
  let cur = setSoul(s, { ...soul, lastActDay: s.day });
  cur = withR34(cur, { witnessed: cur.r34.witnessed + 1 });
  const framed = cur.r33.bounties.find((b) => b.status === "open" && b.framed);
  if (framed) {
    cur = withR34(cur, {
      leadText: `Marked by the Ghost ${soul.name}'s testimony: the price on ${framed.targetName} was a frame — its seams are named in the Temple's listening-room record.`,
      leadDay: s.day,
      leadBountyId: framed.id,
    });
    cur = {
      ...cur,
      r33: {
        ...cur.r33,
        bounties: cur.r33.bounties.map((b) =>
          b.id === framed.id ? { ...b, status: "gone" as const } : b,
        ),
      },
    };
    cur = pushNews(cur, `A GHOST TESTIFIES — a price was a frame`, `In the Temple's listening room, the Ghost ${soul.name} named the seams of the frame on ${framed.targetName} — who paid, who carried the paper, who looked away — and three clerks wrote it down identically. The board has struck the price. The living investigation is open now, with the dead as its first witness.`, "plain", npcId);
    cur = chronicle34(cur, `The Ghost ${soul.name} testifies`, `Their testimony struck the framed price on ${framed.targetName} from the bounty board and named the frame's seams for the living to pull.`);
    return done(cur, `${soul.name} speaks, and the listening room goes very quiet: the price on ${framed.targetName} was a frame — they name who paid, who carried the paper, who looked away. The board strikes the price before the candles are out. An investigation the living could not finish now has its first witness, and the witness cannot be bribed, threatened, or killed twice.`);
  }
  const killerName = death?.by
    ? death.by === "warden"
      ? "the Warden's own hand — they say it without hatred, which is worse"
      : npcName34(death.by)
    : "a hand the harbor never named — but the Ghost describes the coat, the hour, and the smell of the lamp oil, and the Watch's clerks are writing";
  cur = applyEffects(cur, { heat: -4 }).state;
  cur = chronicle34(cur, `The Ghost ${soul.name} testifies`, `Of their own death they name ${killerName}. The testimony cools the Watch's book on the Warden by 4 — truth, it turns out, is a draft of cold air in a hot file.`);
  return done(cur, `${soul.name} tells it the way the dead tell everything: once, exactly, without ornament. Of their own death they name ${killerName}. The Watch's clerks write it into the book, and the book on YOU cools by 4 — a true thing said in the right room is worth more than a bribe, and lasts longer.`);
}

/** Seek the Bright Shore's guidance — once a day, in a dream the
 *  color of early morning. The blessed do not return; they speak,
 *  and the speaking sometimes carries a hand's worth of help. */
export function seekGuidance(s: GameState, rng: () => number): R34Result {
  const bright = Object.values(s.r34.souls).filter((x) => x.place === "bright");
  if (bright.length === 0)
    return done(s, "No soul who loves you rests on the Bright Shore yet — the shore's guidance is given by the good dead, and your good dead are, so far, still living. The Temple says: that is the best kind of empty.");
  if (s.r34.guidanceDay === s.day)
    return done(s, "You have already dreamed the bright dream today. Paradise answers once a day, in its own time, and not on a bell.");
  const guide = bright[Math.floor(rng() * bright.length)]!;
  let cur = s;
  let text: string;
  const framed = cur.r33.bounties.find((b) => b.status === "open" && b.framed);
  if (framed) {
    cur = withR34(cur, {
      leadText: `Marked by ${guide.name} of the Bright Shore: the price on ${framed.targetName} is a frame wearing a bounty's coat — investigate before you hunt.`,
      leadDay: cur.day,
      leadBountyId: framed.id,
    });
    text = `${guide.name} comes in a dream the color of early morning: "The price on ${framed.targetName} is a frame wearing a bounty's coat, Warden. We can see the seams from the Shore. Investigate before you hunt — that is what the hunting is FOR." The lead is marked in the afterlife book, against that bounty's name, where you can act on it.`;
  } else if (cur.health <= 35) {
    cur = applyEffects(cur, { health: 8 }).state;
    text = `${guide.name} comes in a dream the color of early morning, and in the dream their hands — the ones that mended and carried all their life — are on your wounds, and you wake with 8 health you did not have. Guidance, the Temple says, is sometimes just a hand, remembered correctly.`;
  } else if (cur.heat >= 40) {
    cur = applyEffects(cur, { heat: -5 }).state;
    text = `${guide.name} comes in a dream the color of early morning: "The Watch dreams of you too, Warden, and its dreams have warrants in them. Walk softer for a while." You wake knowing which corners to avoid — the book on you cools by 5.`;
  } else {
    cur = applyEffects(cur, { reputation: 2, karma: 1, buff: "bright_blessing" }).state;
    text = `${guide.name} comes in a dream the color of early morning: "Keep the small promises. That is the whole of the law up here, and it is heavier than it sounds." You wake steadier, and the harbor notices steadiness (+2 reputation) — and blessed: the Bright Blessing rides you for a stretch of decisions, trouble costing less and mending finding you faster.`;
  }
  cur = withR34(cur, { guidanceDay: cur.day, guidanceFrom: guide.name, guidanceText: text });
  cur = addJournal(cur, `Guidance from the Shore — ${guide.name}`, text);
  return done(cur, text);
}

/** One line for the People book's memorial roll: where this soul
 *  actually is now. */
export function afterlifeLine(s: GameState, npcId: string): string {
  const soul = s.r34.souls[npcId];
  if (!soul) {
    const g = s.r33.npcGhosts.find((x) => x.npcId === npcId && !x.banished);
    if (g) return "Returned as a Ghost — the afterlife book has not yet caught up with the RETURNS column.";
    return "The afterlife book has not sorted this soul yet — it will, at the next dawn.";
  }
  const { why } = soulMark(npcId);
  if (soul.place === "purged")
    return `☒ Purged — gone. ${soul.name} was unmade by bell, salt, and the names in order. Not below, not above, not climbing: existence over, forever. Nothing restores the purged — no angel, no guidance, no second ghost.`;
  if (soul.place === "bright")
    return `☀ On the Bright Shore — ${why}. They do not come back; paradise is not a door. But the blessed can still guide the living, and sometimes do.`;
  if (soul.place === "ghost")
    return `👻 Abroad as a Ghost — returned through all seven stages, ${soul.mode === "killer" ? "hunting the one who killed them" : soul.mode === "witness" ? "helping the living finish what their death left open" : "a menace, haunting whom it pleases"}${soul.hauntDistrict ? ` · currently haunting ${districtName34(soul.hauntDistrict)}` : ""}. A Ghost can be purged — and purging is forever.`;
  return `🌊 In the Undertide — stage ${soul.stage} of 7 passed. ${soul.mark === "wicked" ? `The torment is the sentence: ${why}.` : soul.mark === "bright" ? "A bright life, held below by the book's older arithmetic." : `A contested life — ${why} — and the stages argue over it.`} Only a soul that passes all seven returns, and only as a Ghost.`;
}

/** The afterlife, one line for the freeform engine. */
export function round34ContextLine(s: GameState): string {
  const souls = Object.values(s.r34.souls);
  const ghosts = souls.filter((x) => x.place === "ghost");
  const bright = souls.filter((x) => x.place === "bright").length;
  const parts: string[] = [];
  if (ghosts.length > 0)
    parts.push(`Ghosts walk the harbor: ${ghosts.map((g) => `${g.name} (${g.mode || "returned"})`).join(", ")}`);
  if (bright > 0) parts.push(`${bright} good soul${bright === 1 ? "" : "s"} rest on the Bright Shore and may guide in dreams`);
  if (s.r34.angelSaves > 0) parts.push(`a Guardian Angel has intervened ${s.r34.angelSaves} time${s.r34.angelSaves === 1 ? "" : "s"} in this telling — the last by ${s.r34.angelName}, of the Bright Shore, for ${s.r34.angelFor}; a 4% mercy at the brink, never summonable`);
  if (s.r34.warningText && s.day <= s.r34.warningUntilDay) parts.push(`a Bright warning stands flagged until day ${s.r34.warningUntilDay}: the Watch's book is open on the Warden's name`);
  if (s.r34.leadText) parts.push(`an afterlife lead stands marked in the book (day ${s.r34.leadDay}): ${s.r34.leadText}`);
  return parts.length > 0 ? parts.join("; ") + "." : "";
}
