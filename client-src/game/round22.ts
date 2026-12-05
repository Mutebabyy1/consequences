// Round twenty-two — the playtest fix round.
//
// Three repairs from the creator's own hands on the game:
//
// (1) Panel actions (work, gambles, war, trade, courtship…) silently
//     refused to run while a story outcome was waiting on its Continue
//     button — the buttons looked alive and did nothing. They now run
//     whenever the world itself allows, and their results are
//     delivered in place (a result banner at the player's thumb)
//     instead of only at the top of a very long page.
//
// (2) Consequence chips named WHO moved but never WHY. Every person
//     and house reaction now carries its reason: what that soul
//     measures the world by (their stake, below — written from their
//     authored lives), the deed they are answering, and where they
//     now stand with the Warden.
//
// (3) The world panels are shelved into labeled groups behind a tab
//     bar, so related things sit together and nobody scrolls the
//     whole harbor to find one door.
//
// This file owns the reaction-reason data and the classifier that
// turns a resolution's change list into readable reactions.

import {
CAST,
FACTION_NAMES,
cassianDiscovered,
relationshipLabel,
stanceOf,
type AppliedChange,
type FactionId,
type GameState,
type NpcId,
} from "./types";

/** A soul's public name in reaction lines — round eighteen's law
 *  holds here too: the quiet man is unnamed until the investigation
 *  earns his name. */
function publicName(state: GameState, npc: (typeof CAST)[number]): string {
  if (npc.id === "cassian" && !cassianDiscovered(state)) return "The quiet man";
  return npc.name;
}

/** What each soul measures the world by — the ground their likes and
 *  hatreds grow out of. Written from each cast member's authored
 *  blurb, personality, and backstory; this is the "why" the chips
 *  never showed. */
export const NPC_STAKES: Partial<Record<NpcId, string>> = {
  mara: "Mara's barges feed this city when the Guild won't. Anything that touches the river trade, her crews, or her father's memory lands on her personally.",
  isolde: "Isolde measures every deed against the law and the oath. Order kept and promises honored earn her; chaos and bought justice cost you her — completely.",
  tomas: "Tomas measures everything by what it costs the dock families — who eats, who is buried, whose name goes in his book. The crews' fortunes are his own.",
  sella: "Sella counts the world in Guild coin and Guild pride. What fills the Guild's ledgers pleases her; what empties them, or makes the Guild look cheap, she takes as a personal entry.",
  pip: "Pip trusts actions, never words, and keeps a ledger of every kindness and cruelty like the city does. What happens to the harbor's children, Pip takes personally — and so does everyone watching.",
  bram: "Bram answers to the river and its dead. Crossings, drownings, and debts owed to the drowned are his parish; he notices who respects them and who treats them as weather.",
  odessa: "Odessa answers to the bell. The bell is the city's voice and its memory — anything that silences it, sells it, or swears falsely under it is a blow struck at her family's two hundred years.",
  kasper: "Kasper's market is his kingdom and his honesty about prices is his religion. Trade that flows pleases him; anything that shutters stalls or makes his word look soft costs you.",
  yara: "Yara believes in the Watch with her whole chest — and reads every dock order twice, once as an officer and once as a dock-row sister. Deeds that shame either life reach her.",
  anselm: "Anselm treats the city as a body and every soul in it as somebody's blood. Mercy shown and the dying tended earn him; people treated as disposable are his one unforgivable thing.",
  nessa: "Nessa's Gull is neutral ground because every faction owes her. Anything that breaks the Gull's peace, or forgets what her house survived, she files away — she hears everything first.",
  joren: "Joren burns for the day the docks stop asking. Anything that feeds the crews' pride fires him up; anything that sells them patience reads to him as betrayal.",
  ines: "Ines walked out on the Guild over medicine prices while children burned. Care given freely is her whole faith; care priced beyond reach is her whole grievance.",
  vex: "Vex reads people as accounts. Deeds that grow the Pale Ledger's book — debts, leverage, quiet fear — please him; deeds that free debtors or shame the book displease him, patiently.",
  corin: "Corin does the Ledger's terrible work with perfect manners and a debt of his own hanging over him. He notices who treats the collected as people — he is one, and he wishes he were doing something else.",
  lace: "Lace sells truth and never lies — she omits, arranges, and lets you lie to yourself. Being dealt with straight earns her; being played at, by someone worse at it, amuses and then costs you.",
  ana: "Ana keeps a written list of every kindness the garret ever got and repays every line. Who showed up for her family is her whole arithmetic — pity and excuses are not entries in it.",
  fen: "Fen believes every problem is a price that hasn't been said out loud. Trade honored and debts spoken plainly please him; anything that makes his scale look crooked does not.",
  verity: "Verity spends her life standing between prisoners and judges. Mercy for the condemned and process honored earn her; a soul treated as finished reading enrages her, quietly and forever.",
  roan: "Roan's board is honest or it is nothing: papers posted true, bounties paid in full, the desperate treated fair. Work done straight earns him; crooked paper costs you.",
  ivo: "Ivo's loyalty runs one direction — toward the woman who pulled him out of the river. What touches Lace, the Steps, or the secrets he carries reaches him; the rest is a story he's paid not to finish.",
  harrow: "Harrow built the Guild's credit and regards the Warden as a season in his garden. Solvency — in coin or in conduct — is his whole language; insolvents, of any kind, displease him monumentally.",
  tammas: "Tammas is the cells' memory: nineteen years of watching who the world throws away. How the caged and the condemned are treated is the only news he trades in.",
  rook: "Rook is climbing the Ledger by becoming the person the story is about. Anything that makes her rise easier pleases her; anything that writes her out of the story does not — she intends to collect both books.",
  cassian: "No one can say what the quiet man measures the world by. That is, itself, the most useful thing anyone knows about him.",
};

/** What each house stands for — the ground a faction's approval or
 *  anger grows out of. */
export const FACTION_STAKES: Record<FactionId, string> = {
  guild: "The Guild counts every deed in coin and credit. What fills its ledgers, feeds its factors, or gilds its name pleases it; what empties them — or makes the Guild look cheap — it remembers in the same ink.",
  watch: "The Watch judges by order kept and oaths honored. Streets made safer and law done cleanly earn it; chaos, bribery, and public defiance cost you — the book thins or thickens accordingly.",
  docks: "The dock crews judge by who eats and who is left hungry. Work, wages, and respect for the crane rows earn you; hunger, danger, and Guild favor bought with their backs cost you.",
  ledger: "The Pale Ledger approves of debts, leverage, and quiet fear — its whole book grows when the harbor owes. Deeds that free debtors, burn paper, or shame the book displease it, patiently and in full.",
  temple: "The Temple judges by mercy shown and the bell's peace kept. The sick tended, the dead honored, and oaths sworn true earn you; cruelty under the bell's sound costs you more than coin.",
};

export interface Reaction {
  /** Display name of the person or house. */
  name: string;
  delta: number;
  /** Why they feel it — their stake, the deed, and where they stand now. */
  why: string;
  /** "liked" | "disliked" — deaths ride with disliked (delta 0). */
  side: "liked" | "disliked";
}

const firstToken = (name: string) => name.split(" ")[0]!;

/** Turn a resolution's change list into the reactions a player asked
 *  to understand: every person and house who moved, with the reason.
 *  Stat changes (gold, karma, health…) are not reactions and are left
 *  to the chips. `actionLabel` is the deed they are answering — the
 *  choice taken, the job worked, the chance taken. */
export function reactionsFromChanges(
  changes: AppliedChange[],
  state: GameState,
  actionLabel: string,
): Reaction[] {
  const out: Reaction[] = [];
  const deed = actionLabel.trim()
    ? ` Your call: “${actionLabel.trim()}.”`
    : "";
  for (const c of changes) {
    // A death, dealt or suffered.
    if (c.label.startsWith("†")) {
      const name = c.label.replace(/^†\s*/, "").replace(/\s*—\s*dead$/, "");
      out.push({
        name,
        delta: 0,
        side: "disliked",
        why: `Gone — by this deed.${deed} The harbor lays its dead at the door of the hand that dealt it, and everyone who loved them keeps the same account.`,
      });
      continue;
    }
    // A sworn soul's loyalty, deepening or cracking.
    const loyaltyMatch = c.label.match(/^(.*) — loyalty$/);
    if (loyaltyMatch) {
      const npc = CAST.find(
        (n) =>
          firstToken(n.name) === loyaltyMatch[1] ||
          n.name.split(" ")[1] === loyaltyMatch[1],
      );
      if (npc) {
        const stake = NPC_STAKES[npc.id];
        out.push({
          name: `${publicName(state, npc)} — loyalty`,
          delta: c.delta,
          side: c.delta >= 0 ? "liked" : "disliked",
          why:
            (c.delta >= 0
              ? "Their loyalty deepens — loyalty follows how a Warden treats their own, and this told them something good."
              : "Their loyalty cracks — loyalty follows how a Warden treats their own, and this told them something they will not forget.") +
            (stake ? ` ${stake}` : ""),
        });
      }
      continue;
    }
    // A person's regard.
    const npc = CAST.find(
      (n) =>
        firstToken(n.name) === c.label ||
        (n.name.split(" ")[1] !== undefined && n.name.split(" ")[1] === c.label),
    );
    if (npc) {
      const stake = NPC_STAKES[npc.id];
      const stance = stanceOf(state, npc.id).label;
      out.push({
        name: publicName(state, npc),
        delta: c.delta,
        side: c.delta >= 0 ? "liked" : "disliked",
        why:
          (stake ? `${stake}` : `${npc.role} — the harbor's deeds reach them where they live.`) +
          deed +
          ` They now stand: ${stance.toLowerCase()}.`,
      });
      continue;
    }
    // A house's standing — plain, or cooled by rivalry.
    const rivalry = c.label.includes("(rivalry)");
    const clean = c.label.replace(/\s*\(rivalry\)$/, "");
    const factionId = (Object.keys(FACTION_NAMES) as FactionId[]).find(
      (f) => FACTION_NAMES[f].replace("The ", "") === clean,
    );
    if (factionId) {
      out.push({
        name: FACTION_NAMES[factionId],
        delta: c.delta,
        side: c.delta >= 0 ? "liked" : "disliked",
        why: rivalry
          ? "Rivalry: the houses of Vesskar watch each other. When one house rises in your favor, its rivals cool — your friendship is never free, and they make sure you know the price."
          : `${FACTION_STAKES[factionId]}${deed}`,
      });
      continue;
    }
  }
  return out;
}

/** Round twenty-three — the same reasons, in the shared world.
 *  Multiplayer deeds move the same souls and the same houses; the
 *  creator's parity law says the "why" travels with them. Built from
 *  a move's relationship diffs and faction deltas rather than a solo
 *  change list, but rendered by the same ReactionList, with the same
 *  stakes text. A shared-world Warden's standing with a soul is read
 *  through the relationship label — the shared book keeps no dread
 *  or respect meters, and this does not pretend otherwise. */
export function mpReactions(input: {
  relDeltas: { npc: NpcId; delta: number; now: number }[];
  factionDeltas?: Partial<Record<FactionId, number>>;
  deed: string;
  killedName?: string;
}): Reaction[] {
  const out: Reaction[] = [];
  const deed = input.deed.trim()
    ? ` Your call: “${input.deed.trim()}.”`
    : "";
  // Round eighteen's law holds in the shared world too: a shared
  // Vesskar has no unmasking path, so the quiet man is never named
  // in a reaction line here.
  const publicMpName = (name: string, id?: NpcId) =>
    id === "cassian" || name === "Cassian Wren" ? "The quiet man" : name;
  if (input.killedName) {
    out.push({
      name: publicMpName(input.killedName),
      delta: 0,
      side: "disliked",
      why: `Gone — by this deed, in front of the whole crew.${deed} The harbor lays its dead at the door of the hand that dealt it, and everyone who loved them keeps the same account.`,
    });
  }
  for (const d of input.relDeltas) {
    if (d.delta === 0) continue;
    const npc = CAST.find((n) => n.id === d.npc);
    if (!npc) continue;
    const stake = NPC_STAKES[npc.id];
    out.push({
      name: publicMpName(npc.name, npc.id),
      delta: d.delta,
      side: d.delta >= 0 ? "liked" : "disliked",
      why:
        (stake ? `${stake}` : `${npc.role} — the harbor's deeds reach them where they live.`) +
        deed +
        ` They now stand: ${relationshipLabel(d.now).toLowerCase()}.`,
    });
  }
  for (const [fid, delta] of Object.entries(input.factionDeltas ?? {})) {
    if (!delta) continue;
    const factionId = fid as FactionId;
    out.push({
      name: FACTION_NAMES[factionId],
      delta,
      side: delta >= 0 ? "liked" : "disliked",
      why: `${FACTION_STAKES[factionId]}${deed}`,
    });
  }
  return out;
}

/** The change chips that are NOT people-or-house reactions — stats,
 *  coin, wounds, buffs — which stay as plain chips beside the
 *  reaction list. */
export function statChanges(changes: AppliedChange[]): AppliedChange[] {
  // A change stays a plain chip when the reaction classifier above
  // would NOT claim it. Mirror its tests here.
  return changes.filter((c) => {
    if (c.label.startsWith("†")) return false;
    if (/— loyalty$/.test(c.label)) {
      const base = c.label.replace(/\s*— loyalty$/, "");
      return !CAST.some(
        (n) =>
          firstToken(n.name) === base || n.name.split(" ")[1] === base,
      );
    }
    if (
      CAST.some(
        (n) =>
          firstToken(n.name) === c.label || n.name.split(" ")[1] === c.label,
      )
    )
      return false;
    const clean = c.label.replace(/\s*\(rivalry\)$/, "");
    if (
      (Object.keys(FACTION_NAMES) as FactionId[]).some(
        (f) => FACTION_NAMES[f].replace("The ", "") === clean,
      )
    )
      return false;
    return true;
  });
}
