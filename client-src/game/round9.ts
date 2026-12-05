// Round nine — Honors: the achievement & reward system.
//
// Rounds one through eight built a harbor that remembers everything;
// the twelve round-four feats only ever *named* what a Warden had
// done. Honors pays for it. Every achievement in this file carries a
// real reward — gold, gear that exists nowhere else, a title the
// harbor actually uses when it speaks to you, a permanent perk, a
// page of Codex lore, or a touch that changes your house — claimed
// with one tap from the Honors screen, and waiting (badged) until it
// is. Achievements are judged three ways: against a live run (test),
// against the ledgers together (ledgerTest — endings, finished runs),
// and, for the shared worlds, against a Warden's place in one
// (mpTest, judged in multiplayer.tsx). The hidden ending is NOT in
// this catalog: its single honor exists only as SECRET_ACHIEVEMENT,
// rendered solely after it has been earned, and it says nothing
// about how it was earned. It never will.

import type { GameState, SaveData } from "./types";
import { itemById } from "./systems";
import { rankOf } from "./round6";
import { businessValue } from "./round7";
import { CRIMES, GOOD_DEEDS } from "./round8";
import { combatTiers } from "./round10";

// ---------------- Rewards ----------------

export type RewardDef =
  | { kind: "gold"; amount: number }
  | { kind: "item"; itemId: string }
  | { kind: "title"; titleId: string }
  | { kind: "perk"; perkId: string }
  | { kind: "lore"; loreId: string }
  | { kind: "cosmetic"; cosmeticId: string };

/** Permanent edges a Warden can earn once and keep for the run —
 *  small, real, and stacking-safe: each is a single flat step, the
 *  market's discount is capped in modifiers(), heat decay is a flat
 *  addition to a daily number, errand help is a flat chance step, and
 *  the banker's rate is a capped multiplier on a floored interest —
 *  none of them can feed itself. */
export interface PerkDef {
  id: string;
  name: string;
  desc: string;
}

export const PERKS: PerkDef[] = [
  {
    id: "perk_market_eye",
    name: "A Factor's Eye",
    desc: "Permanent: 5% off everything at the stalls, forever. You price a thing by looking at the hands selling it.",
  },
  {
    id: "perk_quiet_roads",
    name: "Quiet Roads",
    desc: "Permanent: your Wanted heat cools 2 faster every dawn. The Watch's book on you is kept in a drafty room.",
  },
  {
    id: "perk_errand_craft",
    name: "Errand-Craft",
    desc: "Permanent: your allies' errands go right 10% more often. You brief them the way Tomas briefs a crane crew — twice, and in writing.",
  },
  {
    id: "perk_bankers_friend",
    name: "The Banker's Friend",
    desc: "Permanent: the Counting-House pays half again as much interest on your savings (its rate, raised — never more). Clerks nod at you by name.",
  },
  {
    id: "perk_sturdy_frame",
    name: "A Sturdy Frame",
    desc: "Permanent: every mend, tonic, and treatment restores 5 more Health. Your body has learned the harbor's lessons and kept the receipts in scar tissue.",
  },
  {
    id: "perk_gilded_name",
    name: "A Gilded Name",
    desc: "Permanent: your Reputation gains grow by 1, always. The Crier reaches for the good ink when your name comes up.",
  },
];

export const perkById = (id: string) => PERKS.find((p) => p.id === id);
export const hasPerk = (s: GameState, id: string) => s.perks.includes(id);

/** Styles the harbor can earn the right to call you. One is worn at
 *  a time (the run's titleId); the freeform engine is told the worn
 *  style, and folk use it in speech — earned names are how Vesskar
 *  files a person. */
export interface HonorTitle {
  id: string;
  style: string; // "the Even Hand" — spoken after the name
}

export const HONOR_TITLES: HonorTitle[] = [
  { id: "t_three_roads", style: "Walker of Three Roads" },
  { id: "t_all_endings", style: "the Harbor's Own" },
  { id: "t_clean_hands", style: "the Clean-Handed" },
  { id: "t_foe_keeper", style: "the Foe-Keeper" },
  { id: "t_unbowed", style: "the Unbowed" },
  { id: "t_deep_purse", style: "the Deep Purse" },
  { id: "t_every_house", style: "Friend of Every House" },
  { id: "t_boss", style: "Boss of the Harbor" },
  { id: "t_strangers", style: "Known to the Five" },
  { id: "t_all_seeing", style: "Keeper of Small Things" },
  { id: "t_twice_born", style: "the Twice-Born" },
  { id: "t_usurper", style: "Breaker of the Book" },
  { id: "t_plain_speaker", style: "the Plain-Speaker" },
  { id: "t_even_hand", style: "the Even Hand" },
  { id: "t_merciful", style: "the Merciful" },
  { id: "t_left_hand", style: "the Left Hand" },
  { id: "t_merchant_prince", style: "the Merchant-Prince" },
  { id: "t_bell_favored", style: "the Bell-Favored" },
  { id: "t_crossing", style: "the One Who Crossed" },
  { id: "t_lead_hound", style: "the Lead-Hound" },
  { id: "t_regime_founder", style: "Founder of the New Harbor" },
  { id: "t_truth_keeper", style: "Keeper of the Whole Truth" },
];

export const titleById = (id: string) => HONOR_TITLES.find((t) => t.id === id);

/** How the harbor speaks this Warden's name, style and all. */
export function styledName(s: GameState): string {
  const name = s.wardenName || "The Warden";
  const t = s.titleId ? titleById(s.titleId) : undefined;
  return t ? `${name}, ${t.style}` : name;
}

// ---------------- Codex lore pages (reward-unlocked) ----------------

export interface LorePage {
  id: string;
  title: string;
  text: string;
}

export const LORE_PAGES: LorePage[] = [
  {
    id: "lore_first_warden",
    title: "The first Warden's last page",
    text: "The seal of Vesskar is older than the Pale Ledger and younger than the bell. The first Warden's journal ends mid-sentence, in a hand that gets calmer as it goes: '— and so the office is not a throne and not a shield. It is a scale. Everything you set on it stays on it, including you. Whoever reads this: the harbor will offer you a hundred ways to step off the scale. All of them are the same way, wearing different coats. Stay on it. The weight is the —' The rest is water damage, or was meant to be.",
  },
  {
    id: "lore_three_faces",
    title: "Three faces in the ferry glass",
    text: "Bram Tiller keeps a pane of green glass in the ferry house, salvaged from a wreck that had no name and three captains. Look through it at the harbor mouth, the old ferrymen say, and you see the city as it was, as it is, and as it is busy becoming — the third image always moving, always slightly ahead of the oar. Bram charges nothing for a look. He charges a story to put it down. 'Everyone wants to see the third face,' he says. 'Nobody wants to be in it. And yet.'",
  },
  {
    id: "lore_five_endings",
    title: "The bell-founder's tally of endings",
    text: "In the bell-founder's day-book, between the pours and the weights, there is a page in a different hand — the copyist's, patient as weather. It lists the ways a Warden's story closes: crowned, exiled, gilded, broken, divided, and five more in a column added later, in ink that has not finished drying in two hundred years. Under the list, one line: 'The count is not the harbor's hobby. It is the harbor's memory of what it cost to learn each way out. Read the prices before you envy the doors.'",
  },
  {
    id: "lore_confidant",
    title: "What the Gull's walls have heard",
    text: "Nessa keeps no ledger — everyone in Vesskar knows it, which is why everyone talks at the Drowned Gull. What they don't know is that her grandmother started one, in cipher, in the margins of a cookbook, and the book has been kept ever since: three generations of tavern-keepers writing down what the harbor says when it thinks the room is safe. It is the most complete history of Vesskar in existence. It has never been read by anyone outside the family. Nessa's position is that it never will be. 'Some books,' she says, 'are load-bearing.'",
  },
  {
    id: "lore_bail",
    title: "The surety stone",
    text: "Set into the Salt Cells' gate is a flat grey stone worn bowl-smooth by thumbs. It is the surety stone: for two hundred years, anyone posting bail has pressed a thumb to it and spoken the prisoner's name aloud, and the stone — the lifers swear — keeps the sound. Tammas Grey says that on quiet nights the gate gives back the names, all of them, layered, going back to voices no living person can name. 'Every soul that ever bought a door open is in that rock,' he says. 'Including the ones who ran. Especially the ones who ran.'",
  },
  {
    id: "lore_strangers",
    title: "Five chairs at the Gull",
    text: "There is a table at the Drowned Gull with five chairs that no one sits in, and Nessa will not say why, and the regulars will not ask twice. Once a decade or so — the stories agree on this and nothing else — the table is found in the morning with five cups on it, washed, and a sixth cup, unwashed, in the middle. Whose cup is the sixth is the harbor's oldest running argument. The smart money, the very smart money, does not bet at all.",
  },
  {
    id: "lore_details",
    title: "The harbor counts its sparrows",
    text: "The Temple keeps a census that no law requires: not of people, but of small things. Gulls with names. Doors that only open inward. The exact number of steps on the Veil (it changes; the book notes the changes, and the dates, and nothing else). When Anselm was asked why, he said: 'Because a city is not its walls. It is the accumulation of everything too small to make the Crier. Lose the small things and the big ones follow, and nobody can say when it started. We can. We keep the dates.'",
  },
  {
    id: "lore_reigns",
    title: "The chair's own account of itself",
    text: "Every Creditor of the Pale Ledger adds one page to a book that is kept in the chair itself, in a drawer with no keyhole — it opens for the sitting hand only. The pages all say the same thing in different words, across two centuries of hands: I took this chair believing it was the top of the harbor. It is not the top. It is a seat at a table whose other chairs I cannot see, in a game whose stakes are collected by someone whose name is not in this book, because this book is where he keeps the names he has finished with. The last page is always blank. It is understood that it will not stay that way.",
  },
  {
    id: "lore_shadow",
    title: "Marginalia, in a small exact hand",
    text: "In the Guild archive there is a copy of the harbor's first charter, and in its margins, in a small exact hand, corrections. Not amendments — corrections, as if the charter were a draft of something the annotator had already finished. Scholars have dated the hand to the founding. They have also dated it, twice, to last spring. The Guild's official position is that the matter is closed. Sella Vane's unofficial position, delivered with her kindest smile, is that some documents are not records of the past. They are maintenance schedules.",
  },
];

export const loreById = (id: string) => LORE_PAGES.find((p) => p.id === id);

// ---------------- Home & profile cosmetics ----------------

export interface CosmeticDef {
  id: string;
  name: string;
  /** The line the home shows while this touch is placed. */
  homeLine: string;
}

export const COSMETICS: CosmeticDef[] = [
  {
    id: "cos_lanterns",
    name: "Paper lanterns over the door",
    homeLine: "Paper lanterns burn over your door — the crew's colors, lit every dusk whether you're home or not. Newcomers find the house by them. So does everyone else.",
  },
  {
    id: "cos_chart",
    name: "A framed chart of the harbor mouth",
    homeLine: "A chart of the harbor mouth hangs framed by the door — every wreck marked, every channel sounded, and one route drawn in that appears on no other chart in Vesskar.",
  },
  {
    id: "cos_bell_shard",
    name: "A shard of the old bell on the mantel",
    homeLine: "A shard of the old bell sits on the mantel, green with age. Struck with a knuckle it gives back a note so low the room feels it more than hears it. Guests go quiet around it without knowing why.",
  },
  {
    id: "cos_black_sails",
    name: "Black sailcloth at the windows",
    homeLine: "Black sailcloth hangs at the windows, cut from a smuggler's retired mainsail. The light in the room comes through the color of deep water. The house keeps its counsel, and so does everyone in it.",
  },
];

export const cosmeticById = (id: string) => COSMETICS.find((c) => c.id === id);

// ---------------- Reward text ----------------

export function rewardText(r: RewardDef): string {
  switch (r.kind) {
    case "gold":
      return `${r.amount} gold`;
    case "item":
      return itemById(r.itemId)?.name ?? "A singular thing";
    case "title":
      return `The style “${titleById(r.titleId)?.style ?? r.titleId}” — yours to wear`;
    case "perk":
      return `Perk: ${perkById(r.perkId)?.name ?? r.perkId}`;
    case "lore":
      return `Codex page: ${loreById(r.loreId)?.title ?? r.loreId}`;
    case "cosmetic":
      return `For your house: ${cosmeticById(r.cosmeticId)?.name ?? r.cosmeticId}`;
  }
}

export function rewardsText(rs: RewardDef[]): string {
  return rs.map(rewardText).join(" · ");
}

/** Apply the run-bound rewards (gold, gear, perks) to a living run.
 *  Ledger-bound rewards (titles, lore, cosmetics) are handled by the
 *  caller — they belong to the book, not the body. Gold lands as
 *  earned coin in the run's own bookkeeping; gear is added once per
 *  claim (gear is owned, not stacked); a perk already held is never
 *  duplicated. Pure and total: claiming can be audited exactly. */
export function applyRunRewards(s: GameState, rewards: RewardDef[]): GameState {
  let out = s;
  for (const r of rewards) {
    if (r.kind === "gold") {
      out = {
        ...out,
        gold: out.gold + r.amount,
        stats: { ...out.stats, goldEarned: out.stats.goldEarned + r.amount },
      };
    } else if (r.kind === "item") {
      out = {
        ...out,
        inventory: {
          ...out.inventory,
          [r.itemId]: (out.inventory[r.itemId] ?? 0) + 1,
        },
      };
    } else if (r.kind === "perk") {
      if (!out.perks.includes(r.perkId)) {
        out = { ...out, perks: [...out.perks, r.perkId] };
      }
    }
  }
  return out;
}

// ---------------- The achievement catalog ----------------

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  category: string;
  tier: 1 | 2 | 3;
  rewards: RewardDef[];
  /** Judged against a live run whenever it is saved. */
  test?: (s: GameState) => boolean;
  /** Judged across all of the player's ledgers together — endings
   *  found, runs finished. Evaluated wherever the ledgers are read. */
  ledgerTest?: (saves: SaveData[]) => boolean;
}

const endingsAcross = (saves: SaveData[]) =>
  new Set(saves.flatMap((s) => s.endingsFound ?? [])).size;

/** The ten endings the gallery keeps, by the names the gallery
 *  gives them — each carries its own honor (round eighteen). */
const ENDING_HONOR_NAMES: Record<string, { title: string; epithet: string }> = {
  beloved: { title: "The Lantern of Vesskar", epithet: "Beloved Leader" },
  tyrant: { title: "The Iron Warden", epithet: "Feared Tyrant" },
  exile: { title: "Cast Out on the Tide", epithet: "Lone Exile" },
  divided: { title: "A House Divided", epithet: "Loved by Few, Hated by Many" },
  dynasty: { title: "The House That Remains", epithet: "Founder of a Line" },
  empire: { title: "An Empire of One's Own", epithet: "Proprietor of Vesskar" },
  usurper: { title: "The Creditor's Chair", epithet: "The New Main Villain" },
  saint: { title: "The Saint of the Harbor", epithet: "The Good Road, Walked Whole" },
  scourge: { title: "The Most Vile Name", epithet: "The Left-Hand Road, Walked Whole" },
  reckoning: { title: "The Whole Truth, in Daylight", epithet: "The Warden Who Settled It" },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  // ---- The Campaign ----
  {
    id: "first_steps",
    name: "First Steps on the Crane Rows",
    desc: "Make your first decision as Warden.",
    category: "The Campaign",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.decisions >= 1,
  },
  {
    id: "ten_days",
    name: "Ten Days of the Seal",
    desc: "Keep a Warden alive and ruling to day 10.",
    category: "The Campaign",
    tier: 1,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) => s.day >= 10,
  },
  {
    id: "third_chapter",
    name: "Into the Reckoning",
    desc: "Carry a run into the story's third chapter.",
    category: "The Campaign",
    tier: 2,
    rewards: [{ kind: "item", itemId: "harbor_medal" }],
    test: (s) => s.chronicle.some((c) => c.chapter >= 3),
  },
  {
    id: "first_ending",
    name: "An Ending, Earned",
    desc: "Bring one Warden's story to its close.",
    category: "The Campaign",
    tier: 2,
    rewards: [
      { kind: "gold", amount: 40 },
      { kind: "lore", loreId: "lore_first_warden" },
    ],
    ledgerTest: (saves) => endingsAcross(saves) >= 1,
  },
  {
    id: "three_roads",
    name: "Three Roads Walked",
    desc: "Find three different endings across your ledgers.",
    category: "The Campaign",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_three_roads" }],
    ledgerTest: (saves) => endingsAcross(saves) >= 3,
  },
  {
    id: "five_endings",
    name: "Five Ways Out",
    desc: "Find five different endings across your ledgers.",
    category: "The Campaign",
    tier: 3,
    rewards: [{ kind: "lore", loreId: "lore_five_endings" }, { kind: "gold", amount: 60 }],
    ledgerTest: (saves) => endingsAcross(saves) >= 5,
  },
  {
    id: "all_endings",
    name: "Every Written Ending",
    desc: "Find all ten endings the gallery keeps.",
    category: "The Campaign",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_all_endings" }, { kind: "gold", amount: 150 }],
    ledgerTest: (saves) => endingsAcross(saves) >= 10,
  },
  {
    id: "five_wardens",
    name: "Five Wardens' Worth",
    desc: "Finish five runs across your ledgers — endings and Hardcore falls alike.",
    category: "The Campaign",
    tier: 2,
    rewards: [{ kind: "cosmetic", cosmeticId: "cos_bell_shard" }],
    ledgerTest: (saves) =>
      saves.reduce((n, s) => n + (s.runsCompleted ?? 0), 0) >= 5,
  },
  {
    id: "no_blood",
    name: "Clean Hands at the End",
    desc: "Finish a run with no one on its memorial roll.",
    category: "The Campaign",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_clean_hands" }],
    // judged at the ending, in the finish handler (as it always was)
  },
  {
    id: "free_life",
    name: "The Life After the Story",
    desc: "Finish the story — and keep living in Vesskar anyway.",
    category: "The Campaign",
    tier: 2,
    rewards: [{ kind: "gold", amount: 35 }],
    test: (s) => s.freeMode,
  },

  // ---- The Craft ----
  {
    id: "first_skill",
    name: "A New Trick",
    desc: "Learn your first skill from the tree.",
    category: "The Craft",
    tier: 1,
    rewards: [{ kind: "gold", amount: 10 }],
    test: (s) => s.skills.length >= 1,
  },
  {
    id: "skilled_hand",
    name: "A Skilled Hand",
    desc: "Hold four skills at once.",
    category: "The Craft",
    tier: 2,
    rewards: [{ kind: "item", itemId: "grandmothers_recipe" }],
    test: (s) => s.skills.length >= 4,
  },
  {
    id: "master_craft",
    name: "Master of the Craft",
    desc: "Hold seven skills at once — a Warden the harbor has to reckon with whole.",
    category: "The Craft",
    tier: 3,
    rewards: [{ kind: "perk", perkId: "perk_gilded_name" }],
    test: (s) => s.skills.length >= 7,
  },
  {
    id: "combat_trained",
    name: "Trained Hands",
    desc: "Take your first step down a combat track — Brawling, Marksmanship, or Toughness. The practice hours nobody applauds, started.",
    category: "The Craft",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => {
      const t = combatTiers(s.skills);
      return t.brawl + t.shot + t.tough >= 1;
    },
  },
  {
    id: "combat_two_hands",
    name: "Both Hands Full",
    desc: "Reach tier 2 in two different combat tracks — deep enough in each to hold its supporting art: the disarm, the first shot, the look.",
    category: "The Craft",
    tier: 2,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => {
      const t = combatTiers(s.skills);
      return [t.brawl, t.shot, t.tough].filter((x) => x >= 2).length >= 2;
    },
  },
  {
    id: "combat_master",
    name: "Master of Arms",
    desc: "Finish a combat track — tier 3 in Brawling, Marksmanship, or Toughness. There is a word the harbor uses for a Warden like that, and it is not 'Warden'.",
    category: "The Craft",
    tier: 3,
    rewards: [{ kind: "gold", amount: 75 }],
    test: (s) => {
      const t = combatTiers(s.skills);
      return t.brawl >= 3 || t.shot >= 3 || t.tough >= 3;
    },
  },
  {
    id: "forged_self",
    name: "Self-Forged",
    desc: "Take the seal as a build of your own making, no preset's shape.",
    category: "The Craft",
    tier: 1,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.customBuild !== null,
  },
  {
    id: "three_faces",
    name: "Three Faces of the Seal",
    desc: "Earn endings as three different kinds of Warden — classes or forged builds.",
    category: "The Craft",
    tier: 3,
    rewards: [{ kind: "lore", loreId: "lore_three_faces" }],
    ledgerTest: (saves) =>
      new Set(
        saves.flatMap((s) =>
          (s.endingRecords ?? []).map((r) => r.classId ?? "unclassed"),
        ),
      ).size >= 3,
  },

  // ---- Bonds ----
  {
    id: "full_house",
    name: "A Full House",
    desc: "Hold both ally slots at once — two souls sworn to your service.",
    category: "Bonds",
    tier: 1,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) => s.allies.length >= 2,
  },
  {
    id: "foe_bound",
    name: "The Bound Foe",
    desc: "Bind a sworn enemy (regard −50 or worse) into your service as an ally.",
    category: "Bonds",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_foe_keeper" }],
    test: (s) => s.flags.includes("bound_a_foe"),
  },
  {
    id: "betrayed_standing",
    name: "Sold, and Still Standing",
    desc: "Be betrayed by an ally to the Pale Ledger — and still be Warden after it.",
    category: "Bonds",
    tier: 2,
    rewards: [{ kind: "item", itemId: "ferrymans_token" }],
    test: (s) => s.flags.some((f) => f.startsWith("betrayed_by_")),
  },
  {
    id: "devotion",
    name: "Devotion, Kept",
    desc: "Bring one ally's Loyalty to 90 or better.",
    category: "Bonds",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => Object.values(s.loyalty).some((v) => (v ?? 0) >= 90),
  },
  {
    id: "confidant",
    name: "The Confidant",
    desc: "Take both home conversations with one ally — the whole of what they'll say.",
    category: "Bonds",
    tier: 2,
    rewards: [{ kind: "lore", loreId: "lore_confidant" }],
    test: (s) => Object.values(s.talks).some((v) => v >= 2),
  },
  {
    id: "crew_named",
    name: "A Name to Sail Under",
    desc: "Name your crew — give the harbor something to call the thing you're building.",
    category: "Bonds",
    tier: 1,
    rewards: [{ kind: "cosmetic", cosmeticId: "cos_lanterns" }],
    test: (s) => s.crewName.trim().length > 0,
  },
  {
    id: "clan_four",
    name: "A Clan of One's Own",
    desc: "Swear four souls into your wider clan, beyond the two at your side.",
    category: "Bonds",
    tier: 2,
    rewards: [{ kind: "gold", amount: 35 }],
    test: (s) => s.clan.length >= 4,
  },
  {
    id: "quest_keeper",
    name: "The Task-Keeper",
    desc: "Complete four of the harbor's tasks in a single run.",
    category: "Bonds",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => Object.values(s.quests).filter((q) => q === "done").length >= 4,
  },

  // ---- Houses & Ranks ----
  {
    id: "house_friend",
    name: "A House's Own",
    desc: "Raise one faction's standing to 80 — a house that calls you its own.",
    category: "Houses & Ranks",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => Object.values(s.factions).some((v) => v >= 80),
  },
  {
    id: "every_house",
    name: "Every House's Friend",
    desc: "Hold every faction at 45 or better at once — the whole harbor, kept sweet.",
    category: "Houses & Ranks",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_every_house" }],
    test: (s) => Object.values(s.factions).every((v) => v >= 45),
  },
  {
    id: "captain_rank",
    name: "Captain of the Crew",
    desc: "Climb to Captain in your own crew's ranks.",
    category: "Houses & Ranks",
    tier: 2,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => rankOf(s).level >= 3,
  },
  {
    id: "boss_rank",
    name: "Boss of the Harbor",
    desc: "Take the top rank: Boss of the Harbor, in fact as well as name.",
    category: "Houses & Ranks",
    tier: 3,
    rewards: [
      { kind: "title", titleId: "t_boss" },
      { kind: "cosmetic", cosmeticId: "cos_black_sails" },
    ],
    test: (s) => rankOf(s).level >= 5,
  },
  {
    id: "turf_held",
    name: "Colors on Two Corners",
    desc: "Hold two districts' turf for your crew at once.",
    category: "Houses & Ranks",
    tier: 2,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => s.control.length >= 2,
  },
  {
    id: "war_won",
    name: "A War, Won",
    desc: "Win a crew war against a house of Vesskar.",
    category: "Houses & Ranks",
    tier: 2,
    rewards: [{ kind: "item", itemId: "gilded_abacus" }],
    test: (s) => s.warsWon >= 1,
  },
  {
    id: "wide_wanderer",
    name: "Every Street of Vesskar",
    desc: "Stand in all five districts in a single run.",
    category: "Houses & Ranks",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.visited.length >= 5,
  },
  {
    id: "house_proud",
    name: "The Warden's House",
    desc: "Raise your home to its fullest: a house the harbor knows by name.",
    category: "Houses & Ranks",
    tier: 2,
    rewards: [{ kind: "cosmetic", cosmeticId: "cos_chart" }],
    test: (s) => s.base.level >= 3,
  },

  // ---- Law & the Cells ----
  {
    id: "stood_trial",
    name: "Before the Bench",
    desc: "Stand trial before one of Vesskar's judges.",
    category: "Law & the Cells",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.record.length >= 1,
  },
  {
    id: "acquitted",
    name: "The Book, Closed",
    desc: "Be acquitted — walk out of the court with the Watch's page on you thinned to nothing.",
    category: "Law & the Cells",
    tier: 2,
    rewards: [{ kind: "perk", perkId: "perk_quiet_roads" }],
    test: (s) => s.record.some((r) => r.text.toLowerCase().includes("acquitted")),
  },
  {
    id: "served_time",
    name: "Time, Served",
    desc: "Serve a sentence in the Salt Cells to its end.",
    category: "Law & the Cells",
    tier: 2,
    rewards: [{ kind: "item", itemId: "salt_key" }],
    test: (s) => s.flags.includes("served_time"),
  },
  {
    id: "escaped_cells",
    name: "Out the Salt Way",
    desc: "Escape the Salt Cells — leave the way no door was ever made for.",
    category: "Law & the Cells",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_unbowed" }],
    test: (s) => s.flags.includes("escaped_cells"),
  },
  {
    id: "bailed_out",
    name: "The Door, Bought Open",
    desc: "Walk out of the cells on bail — yours or another's.",
    category: "Law & the Cells",
    tier: 1,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) => s.record.some((r) => r.text.includes("Released on bail")),
  },
  {
    id: "bailed_by_other",
    name: "Somebody's Word",
    desc: "Have your bail posted by another soul — an ally's coin on your freedom.",
    category: "Law & the Cells",
    tier: 2,
    rewards: [{ kind: "lore", loreId: "lore_bail" }],
    test: (s) => s.flags.includes("bailed_by_other"),
  },
  {
    id: "bond_breaker",
    name: "The Bond-Breaker",
    desc: "Skip out on bail. The harbor will have opinions; so will the next judge.",
    category: "Law & the Cells",
    tier: 2,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.flags.includes("bail_skip"),
  },
  {
    id: "hunted_standing",
    name: "Hunted, and Still Standing",
    desc: "Reach a Wanted level of 75 — Hunted — without the run ending.",
    category: "Law & the Cells",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => s.heat >= 75,
  },

  // ---- Trade & Coin ----
  {
    id: "first_trade",
    name: "First Cargo",
    desc: "Settle your first trade at Fen's exchange.",
    category: "Trade & Coin",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.tradesMade >= 1,
  },
  {
    id: "trader_ten",
    name: "A Factor's Habit",
    desc: "Settle ten trades in a single run.",
    category: "Trade & Coin",
    tier: 2,
    rewards: [{ kind: "perk", perkId: "perk_market_eye" }],
    test: (s) => s.tradesMade >= 10,
  },
  {
    id: "trader_master",
    name: "Master of the Exchange",
    desc: "Settle twenty-five trades in a single run.",
    category: "Trade & Coin",
    tier: 3,
    rewards: [{ kind: "gold", amount: 75 }],
    test: (s) => s.tradesMade >= 25,
  },
  {
    id: "deep_purse",
    name: "A Purse That Bites Back",
    desc: "Hold 120 gold at once.",
    category: "Trade & Coin",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_deep_purse" }],
    test: (s) => s.gold >= 120,
  },
  {
    id: "cargo_hold",
    name: "A Full Hold",
    desc: "Hold ten crates of cargo at once.",
    category: "Trade & Coin",
    tier: 1,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) =>
      Object.values(s.cargo).reduce((n, v) => n + v, 0) >= 10,
  },
  {
    id: "earned_fortune",
    name: "The Earned Fortune",
    desc: "Take in 400 gold across a single run — earned, traded, and won.",
    category: "Trade & Coin",
    tier: 3,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (s) => s.stats.goldEarned >= 400,
  },

  // ---- The Counting-House (banking & work) ----
  {
    id: "banked",
    name: "Money That Sleeps Safe",
    desc: "Hold 100 gold in the Counting-House vault, where no mugger's hand can reach it.",
    category: "The Counting-House",
    tier: 2,
    rewards: [{ kind: "perk", perkId: "perk_bankers_friend" }],
    test: (s) => s.bank.savings >= 100,
  },
  {
    id: "vault_deep",
    name: "Deep in the Vault",
    desc: "Hold 300 gold in the Counting-House vault.",
    category: "The Counting-House",
    tier: 3,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (s) => s.bank.savings >= 300,
  },
  {
    id: "loan_repaid",
    name: "A Debt, Honorably Closed",
    desc: "Take a Counting-House loan — and pay it back in full.",
    category: "The Counting-House",
    tier: 2,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) => s.flags.includes("loan_repaid"),
  },
  {
    id: "working_warden",
    name: "The Working Warden",
    desc: "Work three different honest jobs on the harbor's boards.",
    category: "The Counting-House",
    tier: 1,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) => Object.keys(s.workDone).length >= 3,
  },

  // ---- The Five Strangers ----
  {
    id: "met_stranger",
    name: "A Stranger, Met",
    desc: "Trade with one of the harbor's five mysterious merchants.",
    category: "The Five Strangers",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => Object.keys(s.merchantSeen).length >= 1,
  },
  {
    id: "three_strangers",
    name: "Three of the Five",
    desc: "Meet three of the five strangers in a single run.",
    category: "The Five Strangers",
    tier: 2,
    rewards: [{ kind: "lore", loreId: "lore_strangers" }],
    test: (s) => Object.keys(s.merchantSeen).length >= 3,
  },
  {
    id: "all_strangers",
    name: "Known to the Five",
    desc: "Meet all five mysterious merchants in a single run.",
    category: "The Five Strangers",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_strangers" }],
    test: (s) => Object.keys(s.merchantSeen).length >= 5,
  },
  {
    id: "owes_stranger",
    name: "A Favor, Owed",
    desc: "Buy from a stranger with a promise instead of coin — and carry the owing.",
    category: "The Five Strangers",
    tier: 2,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) => s.flags.some((f) => f.startsWith("owes_")),
  },

  // ---- The Watching City ----
  {
    id: "details_50",
    name: "Eyes Open — 50",
    desc: "Notice 50 of the harbor's 650 hidden small details.",
    category: "The Watching City",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.detailsFound.length >= 50,
  },
  {
    id: "details_150",
    name: "Eyes Open — 150",
    desc: "Notice 150 of the harbor's hidden small details.",
    category: "The Watching City",
    tier: 2,
    rewards: [{ kind: "lore", loreId: "lore_details" }],
    test: (s) => s.detailsFound.length >= 150,
  },
  {
    id: "details_300",
    name: "Eyes Open — 300",
    desc: "Notice 300 of the harbor's hidden small details.",
    category: "The Watching City",
    tier: 3,
    rewards: [{ kind: "perk", perkId: "perk_errand_craft" }],
    test: (s) => s.detailsFound.length >= 300,
  },
  {
    id: "details_650",
    name: "Everything the Harbor Hides",
    desc: "Notice all 650 hidden small details. All of them. The Temple will want to compare notes.",
    category: "The Watching City",
    tier: 3,
    rewards: [
      { kind: "title", titleId: "t_all_seeing" },
      { kind: "gold", amount: 100 },
    ],
    test: (s) => s.detailsFound.length >= 650,
  },
  {
    id: "first_gamble",
    name: "A Wager, Made",
    desc: "Take one of the harbor's framed chances — cups, crate, coin, or bell.",
    category: "The Watching City",
    tier: 1,
    rewards: [{ kind: "gold", amount: 10 }],
    test: (s) => Object.keys(s.gamblesDone).length >= 1,
  },
  {
    id: "all_gambles",
    name: "Every Game in the Harbor",
    desc: "Play all four of the harbor's framed gambles.",
    category: "The Watching City",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => Object.keys(s.gamblesDone).length >= 4,
  },

  // ---- Family & Generations ----
  {
    id: "wed",
    name: "Before the Bell",
    desc: "Marry — take a partner before the bell and mean it.",
    category: "Family & Generations",
    tier: 2,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.married,
  },
  {
    id: "first_child",
    name: "The Line Begins",
    desc: "Welcome your first child into the harbor.",
    category: "Family & Generations",
    tier: 2,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.children.length >= 1,
  },
  {
    id: "three_children",
    name: "A House Full",
    desc: "Raise three children of your line.",
    category: "Family & Generations",
    tier: 3,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => s.children.length >= 3,
  },
  {
    id: "grandchild",
    name: "The Third Generation",
    desc: "Hold a grandchild — your line, one step further into the harbor's future.",
    category: "Family & Generations",
    tier: 3,
    rewards: [{ kind: "perk", perkId: "perk_sturdy_frame" }],
    test: (s) => s.children.some((c) => c.childrenCount >= 1),
  },
  {
    id: "dynasty",
    name: "Third of the Name",
    desc: "Play as the third Warden of your line — a dynasty, not a run.",
    category: "Family & Generations",
    tier: 3,
    rewards: [{ kind: "gold", amount: 60 }],
    test: (s) => s.generation >= 3,
  },
  {
    id: "heir_continued",
    name: "The Seal, Inherited",
    desc: "Take up the seal as your parent's heir — the line goes on in your hands.",
    category: "Family & Generations",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_twice_born" }],
    test: (s) => s.heirOf.trim().length > 0,
  },
  {
    id: "raised_shield",
    name: "Raised a Shield",
    desc: "Raise a child who grows up to stand between you and the dark — a protector.",
    category: "Family & Generations",
    tier: 3,
    rewards: [{ kind: "gold", amount: 45 }],
    test: (s) => s.children.some((c) => c.turned === "protector"),
  },
  {
    id: "contented_home",
    name: "The One Who Stayed",
    desc: "Have a grown child choose your house over the whole harbor — forever, happily, on your couch.",
    category: "Family & Generations",
    tier: 2,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) =>
      s.children.some(
        (c) => c.alive && c.lazy && !c.movedOut && c.ageYears >= 16,
      ),
  },

  // ---- Empire & Dark Work ----
  {
    id: "proprietor",
    name: "The Warden, Proprietor",
    desc: "Found your first business concern in the harbor.",
    category: "Empire & Dark Work",
    tier: 1,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.businesses.length >= 1,
  },
  {
    id: "three_concerns",
    name: "An Empire of Three",
    desc: "Hold three business concerns at once.",
    category: "Empire & Dark Work",
    tier: 3,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (s) => s.businesses.length >= 3,
  },
  {
    id: "empire_value",
    name: "Worth More Than the Guild's Pride",
    desc: "Hold business concerns worth 260 gold or more, all told.",
    category: "Empire & Dark Work",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_merchant_prince" }],
    test: (s) =>
      s.businesses.reduce((n, b) => n + businessValue(b), 0) >= 260,
  },
  {
    id: "heist_pulled",
    name: "The Perfect Night",
    desc: "Pull off a heist — cased, crewed, and struck clean.",
    category: "Empire & Dark Work",
    tier: 3,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => s.flags.includes("heist_pulled"),
  },
  {
    id: "hit_placed",
    name: "A Name, Priced",
    desc: "Place a contract on a life with the market in quiet deaths.",
    category: "Empire & Dark Work",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => s.flags.includes("hit_placed"),
  },
  {
    id: "crime_book",
    name: "Every Crime in the Book",
    desc: "Commit four different crimes from the harbor's catalog of real ones.",
    category: "Empire & Dark Work",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) =>
      CRIMES.filter((c) => s.undertakings[c.id] !== undefined).length >= 4,
  },
  {
    id: "good_deeds_all",
    name: "Every Goodness in the Book",
    desc: "Do all five of the harbor's great good deeds.",
    category: "Empire & Dark Work",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_bell_favored" }],
    test: (s) =>
      GOOD_DEEDS.every((d) => s.undertakings[d.id] !== undefined),
  },

  // ---- The Chair & the Shadow ----
  {
    id: "chair_changed",
    name: "The Chair Changes Hands",
    desc: "See the main villain's chair pass to a new holder — by any hand at all.",
    category: "The Chair & the Shadow",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => s.villainReigns.length >= 2,
  },
  {
    id: "usurper",
    name: "The Seat, Taken",
    desc: "Claim the villain's chair for yourself.",
    category: "The Chair & the Shadow",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_usurper" }],
    test: (s) => s.flags.includes("villain_seat_claimed"),
  },
  {
    id: "three_reigns",
    name: "Three Reigns Weathered",
    desc: "Live under three reigns of the chair — the harbor's darkest seat, thrice filled.",
    category: "The Chair & the Shadow",
    tier: 3,
    rewards: [{ kind: "lore", loreId: "lore_reigns" }],
    test: (s) => s.villainReigns.length >= 3,
  },
  {
    id: "shadow_watcher",
    name: "Counting the Strings",
    desc: "Gather six hard facts about the man behind the villain.",
    category: "The Chair & the Shadow",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => s.shadow.clues.length >= 6,
  },
  {
    id: "all_clues",
    name: "The Whole File",
    desc: "Gather all ten hard facts the shadow leaves behind it.",
    category: "The Chair & the Shadow",
    tier: 3,
    rewards: [{ kind: "lore", loreId: "lore_shadow" }],
    test: (s) => s.shadow.clues.length >= 10,
  },
  {
    id: "shadow_unmasked",
    name: "Speaking to the Weather",
    desc: "Face the quiet man with the facts assembled — and be heard.",
    category: "The Chair & the Shadow",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_plain_speaker" }],
    test: (s) => s.flags.includes("shadow_unmasked"),
  },
  {
    id: "three_favors",
    name: "Three Kindnesses",
    desc: "Accept three favors from the quiet man. He keeps count. Now you do too.",
    category: "The Chair & the Shadow",
    tier: 2,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.cassianDeals >= 3,
  },

  // ---- The Three Roads ----
  {
    id: "road_chosen",
    name: "A Road, Chosen",
    desc: "Let the harbor name your road — good, evil, or the middle of the river.",
    category: "The Three Roads",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.path !== null,
  },
  {
    id: "even_handed",
    name: "The Even Hand",
    desc: "Walk the neutral road — courted by both sides, owned by neither.",
    category: "The Three Roads",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_even_hand" }],
    test: (s) => s.path === "neutral",
  },
  {
    id: "bright_road",
    name: "The Bright Road",
    desc: "Walk the good road, and let the harbor say so.",
    category: "The Three Roads",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_merciful" }],
    test: (s) => s.path === "good",
  },
  {
    id: "dark_road",
    name: "The Left-Hand Road",
    desc: "Walk the evil road, and let the harbor say so — in a lower voice.",
    category: "The Three Roads",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_left_hand" }],
    test: (s) => s.path === "evil",
  },

  // ---- The Investigation (round eighteen) ----
  {
    id: "first_lead_verified",
    name: "Check the Paper First",
    desc: "Verify a lead before acting on it — second sources, documents, dates.",
    category: "The Investigation",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.r18.leadsVerified >= 1,
  },
  {
    id: "lead_hound",
    name: "The Lead-Hound",
    desc: "Follow three true leads to their ends — paper that paid, every time.",
    category: "The Investigation",
    tier: 2,
    rewards: [{ kind: "title", titleId: "t_lead_hound" }],
    test: (s) => s.r18.leadsFollowed >= 3,
  },
  {
    id: "plant_spotter",
    name: "Planted, and Seen",
    desc: "Identify two planted leads for what they are — built to send you confidently wrong.",
    category: "The Investigation",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => s.r18.plantsSeen >= 2,
  },
  {
    id: "careful_accuser",
    name: "Accuse Only on Paper",
    desc: "Make three public accusations and have every one of them hold.",
    category: "The Investigation",
    tier: 2,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => s.r18.accusationsMade >= 3 && s.r18.falseAccusations === 0,
  },
  {
    id: "karma_revealed",
    name: "The True Number, Printed",
    desc: "Force the government's real karma into the open, beside the number it manufactured.",
    category: "The Investigation",
    tier: 2,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.r18.karmaRevealed,
  },
  {
    id: "gov_fallen",
    name: "The Government, Fallen",
    desc: "Bring down the government of Vesskar — by exposure, collapse, the law, or the quiet vote.",
    category: "The Investigation",
    tier: 3,
    rewards: [{ kind: "gold", amount: 60 }],
    test: (s) => s.r18.govFallen !== "",
  },
  {
    id: "regime_founder",
    name: "Seat a Government",
    desc: "After the fall, seat a ruler of your choosing — yourself, an ally, or your own grown child.",
    category: "The Investigation",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_regime_founder" }],
    test: (s) => s.r18.regime !== null,
  },
  {
    id: "regime_warden",
    name: "Ten Dawns on the Chair",
    desc: "Rule Vesskar yourself for ten dawns — on karma, with the whole harbor watching both your numbers.",
    category: "The Investigation",
    tier: 2,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (s) => s.r18.regime !== null && s.r18.regime.kind === "warden" && s.day - s.r18.regime.sinceDay >= 10,
  },
  {
    id: "makers_regret",
    name: "The Maker's Regret",
    desc: "Install a ruler — and live to see the install become the harbor's next villain.",
    category: "The Investigation",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => s.flags.includes("ruler_became_villain"),
  },
  {
    id: "life_story",
    name: "A Life, in Paper",
    desc: "Assemble the quiet man's whole life story from documents that agree — blood, book, and the long shape of him.",
    category: "The Investigation",
    tier: 3,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => s.r18.lifeStoryKnown,
  },
  {
    id: "whole_truth",
    name: "The Whole of Him",
    desc: "Learn the quiet man's true intentions entire — his goal, his motive, and the page with a name resolving on it.",
    category: "The Investigation",
    tier: 3,
    rewards: [{ kind: "title", titleId: "t_truth_keeper" }, { kind: "gold", amount: 75 }],
    test: (s) => s.r18.intentionsKnown,
  },
  {
    id: "comeback_burned",
    name: "Burn the Recovery",
    desc: "Expose one of the quiet man's comeback plays in print — a play made in the open is evidence.",
    category: "The Investigation",
    tier: 2,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.r18.comebacksExposed >= 1,
  },
  {
    id: "reckoning_done",
    name: "The Succession, Refused",
    desc: "End the quiet man's succession in the open — the whole file read aloud, the harbor deciding.",
    category: "The Investigation",
    tier: 3,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (s) => s.flags.includes("cassian_reckoned"),
  },
  {
    id: "worlds_verdict",
    name: "The World's Own Verdict",
    desc: "See the harbor deem one of its own evil — by their deeds alone, your hand nowhere near it.",
    category: "The Investigation",
    tier: 1,
    rewards: [{ kind: "gold", amount: 15 }],
    test: (s) => s.r18.deemedNpc.length >= 1,
  },

  // ---- The Planted Page (round thirty-one): framing and being
  // framed, judged on the framing book's own counts — plants,
  // convictions, sentences served by other people's names, and
  // exposures on both sides of the page. ----
  {
    id: "frame_first",
    name: "A Page, Planted",
    desc: "Plant your first frame — a crime you did, a name that isn't yours.",
    category: "The Planted Page",
    tier: 1,
    rewards: [{ kind: "gold", amount: 20 }],
    test: (s) => s.r31.stats.planted >= 1,
  },
  {
    id: "frame_conviction",
    name: "The Book Believed It",
    desc: "See a frame of yours hold at trial — the framed convicted of your deed.",
    category: "The Planted Page",
    tier: 2,
    rewards: [{ kind: "gold", amount: 35 }],
    test: (s) => s.r31.stats.convicted >= 1,
  },
  {
    id: "frame_served",
    name: "Served in Full, by Another",
    desc: "A soul framed by you serves the whole planted sentence, to the last dawn.",
    category: "The Planted Page",
    tier: 3,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (s) => s.r31.stats.served >= 1,
  },
  {
    id: "frame_master",
    name: "The Harbor's Ghostwriter",
    desc: "Three convictions stand on pages you planted.",
    category: "The Planted Page",
    tier: 3,
    rewards: [{ kind: "gold", amount: 90 }],
    test: (s) => s.r31.stats.convicted >= 3,
  },
  {
    id: "frame_exposed_survivor",
    name: "The Correction Has Your Name",
    desc: "Have a frame of yours exposed in print — and still be standing in Vesskar after.",
    category: "The Planted Page",
    tier: 2,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (s) => s.r31.stats.exposed >= 1,
  },
  {
    id: "frame_dug_out",
    name: "Seams, Found by Hand",
    desc: "Dig a frame against you apart yourself, all the way to the framer's name.",
    category: "The Planted Page",
    tier: 3,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (s) => s.r31.stats.dugOut >= 1,
  },
  {
    id: "frame_exonerated",
    name: "Innocent, in Print",
    desc: "Be framed — and see the frame exposed and your name corrected in the open.",
    category: "The Planted Page",
    tier: 2,
    rewards: [{ kind: "gold", amount: 40 }],
    test: (s) => s.r31.stats.exonerated >= 1,
  },
  {
    id: "frame_shadow_witness",
    name: "A Wrong Note in the Bell",
    desc: "See one of the harbor's own frames — soul against soul, your hand nowhere near it — exposed.",
    category: "The Planted Page",
    tier: 1,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (s) => s.r31.stats.worldExposed >= 1,
  },

  // ---- The Endings (round eighteen): every ending the gallery
  // keeps carries its own honor and its own award, judged across
  // the ledgers like the endings themselves. ----
  ...(["beloved", "tyrant", "exile", "divided", "dynasty", "empire", "usurper", "saint", "scourge", "reckoning"] as const).map(
    (endingId): AchievementDef => ({
      id: `ending_${endingId}`,
      name: `Ending — ${ENDING_HONOR_NAMES[endingId]?.title ?? endingId}`,
      desc: `Reach the ending “${ENDING_HONOR_NAMES[endingId]?.title ?? endingId}” (${ENDING_HONOR_NAMES[endingId]?.epithet ?? ""}) in any ledger.`,
      category: "The Endings",
      tier: endingId === "reckoning" ? 3 : 2,
      rewards:
        endingId === "reckoning"
          ? [{ kind: "gold", amount: 100 }, { kind: "item", itemId: "harbor_medal" }]
          : [{ kind: "gold", amount: 40 }],
      ledgerTest: (saves) => saves.some((sv) => (sv.endingsFound ?? []).includes(endingId)),
    }),
  ),
];

/** The one honor that does not exist until it does. It is rendered
 *  only for a ledger whose secretFound is true, and its text says
 *  what happened and nothing else — never how, never why. */
export const SECRET_ACHIEVEMENT: AchievementDef = {
  id: "the_crossing",
  name: "A Crossing, Kept",
  desc: "You found the ending that is written nowhere. This page will never say more than that.",
  category: "The Campaign",
  tier: 3,
  rewards: [
    { kind: "title", titleId: "t_crossing" },
    { kind: "gold", amount: 100 },
  ],
};

export const achievementById = (id: string): AchievementDef | undefined =>
  id === SECRET_ACHIEVEMENT.id
    ? SECRET_ACHIEVEMENT
    : ACHIEVEMENTS.find((a) => a.id === id);

/** Every achievement a set of ledgers has earned: stored feats, plus
 *  the cross-ledger judgments, plus — only when a ledger truly holds
 *  it — the one that leaves no trace before its time. */
export function earnedAchievements(saves: SaveData[]): Set<string> {
  const out = new Set<string>();
  for (const s of saves)
    for (const f of s.feats ?? []) {
      // The crossing leaves no trace before its time — a stored id
      // alone never surfaces it; only secretFound speaks.
      if (f === SECRET_ACHIEVEMENT.id) continue;
      out.add(f);
    }
  for (const a of ACHIEVEMENTS) {
    if (a.ledgerTest && a.ledgerTest(saves)) out.add(a.id);
  }
  if (saves.some((s) => s.secretFound === true)) out.add(SECRET_ACHIEVEMENT.id);
  return out;
}

/** Run-judged achievements a run has earned — merged into its
 *  ledger's kept list on every save, exactly as feats always were. */
export function runEarnedIds(s: GameState): string[] {
  return ACHIEVEMENTS.filter((a) => a.test && a.test(s)).map((a) => a.id);
}

// ---------------- Multiplayer honors ----------------

/** The shape of a shared world and a Warden in it, as little of it
 *  as the honors need — multiplayer.tsx passes its real states in. */
export interface MpHonorView {
  me: {
    wardenName: string;
    decisions: number;
    gold: number;
    path: "good" | "evil" | "neutral" | null;
    /** Round thirty-one: this Warden's framing counts in shared
     *  worlds — server-kept (a plant is not public in the chronicle
     *  until it breaks, so the honors judge the private book). */
    r31mp?: { planted: number; wardenFramed: number; exposed: number; exonerated: number };
  };
  myId: number;
  world: {
    day: number;
    chronicle: { actor: string; kind: string; text: string }[];
    trades: { fromId: number; toId: number; status: string }[];
    votes: { ballots: Record<string, number> }[];
    duels: { fromId: number; toId: number; status: string }[];
    control: Record<string, string>;
    ended: unknown;
  };
  activePlayers: number;
}

export interface MpAchievementDef {
  id: string;
  name: string;
  desc: string;
  /** Crew honors are earned by the world itself; every Warden in it
   *  may claim the reward for their own part in it. */
  crew?: boolean;
  rewards: RewardDef[];
  test: (v: MpHonorView) => boolean;
}

export const MP_ACHIEVEMENTS: MpAchievementDef[] = [
  {
    id: "mp_first_steps",
    name: "First Steps, Together",
    desc: "Make your first decision inside a shared world.",
    rewards: [{ kind: "gold", amount: 15 }],
    test: (v) => v.me.decisions >= 1,
  },
  {
    id: "mp_seasoned",
    name: "A Seasoned Guest",
    desc: "Make twenty-five decisions inside shared worlds.",
    rewards: [{ kind: "gold", amount: 25 }],
    test: (v) => v.me.decisions >= 25,
  },
  {
    id: "mp_first_trade",
    name: "A Settled Bargain",
    desc: "Complete a trade with another Warden.",
    rewards: [{ kind: "gold", amount: 20 }],
    test: (v) =>
      v.world.trades.some(
        (t) =>
          t.status === "done" && (t.fromId === v.myId || t.toId === v.myId),
      ),
  },
  {
    id: "mp_first_vote",
    name: "A Ballot, Cast",
    desc: "Vote in a shared world's question — and be recorded by name.",
    rewards: [{ kind: "gold", amount: 15 }],
    test: (v) =>
      v.world.votes.some((vote) => vote.ballots[String(v.myId)] !== undefined),
  },
  {
    id: "mp_duelist",
    name: "Answered in the Circle",
    desc: "See a duel with another Warden through to its settlement.",
    rewards: [{ kind: "gold", amount: 20 }],
    test: (v) =>
      v.world.duels.some(
        (d) =>
          d.status === "done" && (d.fromId === v.myId || d.toId === v.myId),
      ),
  },
  {
    id: "mp_duel_won",
    name: "The Circle's Verdict",
    desc: "Win a duel against another Warden, before witnesses.",
    rewards: [{ kind: "item", itemId: "harbor_medal" }],
    test: (v) =>
      v.world.chronicle.some(
        (c) =>
          c.kind === "duel" &&
          c.actor === v.me.wardenName &&
          c.text.includes("DUEL SETTLED"),
      ),
  },
  {
    id: "mp_bail_friend",
    name: "A Friend at the Gate",
    desc: "Post another Warden's bail and walk them out of the Salt Cells.",
    rewards: [{ kind: "gold", amount: 25 }],
    test: (v) =>
      v.world.chronicle.some(
        (c) => c.kind === "bail" && c.actor === v.me.wardenName,
      ),
  },
  {
    id: "mp_deep_purse",
    name: "Coin, in Company",
    desc: "Hold 150 gold inside a shared world.",
    rewards: [{ kind: "gold", amount: 30 }],
    test: (v) => v.me.gold >= 150,
  },
  {
    id: "mp_road_named",
    name: "Named by the Road",
    desc: "Have your road named in a shared world — good, evil, or the middle of the river.",
    rewards: [{ kind: "gold", amount: 20 }],
    test: (v) => v.me.path !== null,
  },
  {
    id: "mp_crew_four",
    name: "Four Seals at One Table",
    desc: "Stand in a shared world with four or more active Wardens.",
    crew: true,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (v) => v.activePlayers >= 4,
  },
  {
    id: "mp_crew_eight",
    name: "The Full Table",
    desc: "Stand in a shared world with all eight Wardens present.",
    crew: true,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (v) => v.activePlayers >= 8,
  },
  {
    id: "mp_day_seven",
    name: "A Week of the Shared Seal",
    desc: "See a shared world reach its seventh day.",
    crew: true,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (v) => v.world.day >= 7,
  },
  {
    id: "mp_group_event",
    name: "Faced Together",
    desc: "See a shared world's group event resolved — together, one way or another.",
    crew: true,
    rewards: [{ kind: "gold", amount: 25 }],
    test: (v) =>
      v.world.chronicle.some(
        (c) => c.kind === "event" && c.actor === "The Harbor",
      ),
  },
  {
    id: "mp_turf",
    name: "Colors Over a District",
    desc: "See your crew hold a district of Vesskar.",
    crew: true,
    rewards: [{ kind: "gold", amount: 30 }],
    test: (v) => Object.keys(v.world.control).length >= 1,
  },
  {
    id: "mp_ending",
    name: "The Reckoning, Shared",
    desc: "Stand in a shared world when its group ending is written.",
    crew: true,
    rewards: [{ kind: "gold", amount: 50 }],
    test: (v) => v.world.ended !== null && v.world.ended !== undefined,
  },
  // ---- Round thirty-one: framing in company. Judged on the
  // server-kept private counts: a plant is NOT public in the shared
  // chronicle (only the arrest is), so no honor may be read off the
  // ink — exposures, by contrast, are printed for everyone.
  {
    id: "mp_frame_planted",
    name: "A Page, Planted in Company",
    desc: "Plant a frame inside a shared world — on a soul of the harbor, or on another Warden.",
    rewards: [{ kind: "gold", amount: 20 }],
    test: (v) => (v.me.r31mp?.planted ?? 0) >= 1,
  },
  {
    id: "mp_frame_warden",
    name: "The Boldest Page",
    desc: "Frame another Warden in a shared world. No PvP immunity — and no impunity, either.",
    rewards: [{ kind: "gold", amount: 35 }],
    test: (v) => (v.me.r31mp?.wardenFramed ?? 0) >= 1,
  },
  {
    id: "mp_frame_exposed",
    name: "Exposed Before the Crew",
    desc: "Have a frame of yours exposed in a shared world — the sentence changes hands in front of everyone.",
    rewards: [{ kind: "gold", amount: 30 }],
    test: (v) => (v.me.r31mp?.exposed ?? 0) >= 1,
  },
  {
    id: "mp_frame_exonerated",
    name: "Corrected in the Shared Ink",
    desc: "Be framed in a shared world — and see the frame exposed and your name corrected in the chronicle.",
    rewards: [{ kind: "gold", amount: 40 }],
    test: (v) => (v.me.r31mp?.exonerated ?? 0) >= 1,
  },
];

export const mpAchievementById = (id: string) =>
  MP_ACHIEVEMENTS.find((a) => a.id === id);
