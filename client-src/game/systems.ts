// The expansion systems for Consequence RPG: playable classes with their
// own backstories and skill trees, the Night Market shop, side quests and
// the main mission, the ally system, and the random events that make
// Vesskar feel like a real place — where life happens to you, too.

import {
CAST,
FACTION_NAMES,
calendarOn,
tideNow,
PHASE_NAMES,
hasFlag,
type Effects,
type FactionId,
type GameState,
type NpcId,
type Tone,
} from "./types";
import { R7_EVENTS } from "./round7";
import { stancePriceFactor } from "./round8";

// ---------------- World backstory ----------------

export const WORLD_LORE: { title: string; paragraphs: string[] } = {
  title: "The Story of Vesskar",
  paragraphs: [
    "Two hundred years ago, Vesskar was a smugglers' cove with a church bell and no law at all. Then came the Drowning — the great storm that took the fleet, the granaries, and half the lower wards in one night — and the survivors made a bargain that still rules the harbor: they melted their cannons into a great bell, hung it over the square, and created the Warden. One judge, chosen by Guild, Watch, and dock crews together, with power to settle any dispute, open any storehouse, and answer to no one but the bell.",
    "It worked, after a fashion. The Guild grew rich keeping the ledgers. The Watch grew proud keeping the peace. The dock crews grew strong keeping everyone fed. And underneath it all, quieter than any of them, grew the Pale Ledger — a syndicate that buys up the harbor's debts: a widow's mortgage, a crew's advance pay, a captain's marker. Half of Vesskar owes the Ledger money. Most of them don't know it yet.",
    "Three nights ago the old Warden was found dead at his desk, the harbor's seal beside him and a black iron coin on the blotter that no one could account for. Odessa Rill swears the great bell hummed by itself that night, hours before the body was found. The ferryman who should have carried the news across the harbor has not been seen since.",
    "Now the seal is yours. The Guild is smiling, the Watch is watching, the crews are waiting — and somewhere in a counting-house with no sign, a patient man named Vex Halloran has opened a fresh page in his book, and written your name at the top of it.",
  ],
};

/** The main mission, stated plainly, shifting with the chapter.
 *  Round eighteen: the government is MAIN storyline, so once the
 *  shadow evidence starts (or the government falls), the spine
 *  itself says so — the harbor's government and the quiet hand
 *  behind it are the account being settled. */
export function mainObjective(s: GameState): { title: string; text: string } {
  const chapter = s.sceneId;
  if (s.r18.govFallen && !s.r18.regime) {
    return {
      title: "Main quest — Choose the next government",
      text: "You brought the government down. Now the top seat is empty, and every day it stays empty costs the city. Choose who rules Vesskar next: you (the karma system stays, and its temptations now have your name on them), a sworn ally (their goals are their own), or your grown child. The Reckoning Book panel has the choice.",
    };
  }
  if (s.r18.regime) {
    return {
      title: "Main quest — Watch the government you chose",
      text: `The government you picked is running the city now. Watch which way it leans, answer its big decisions, and keep the truth in print. The deeper hunt is still open: the full truth about who was really behind the old government is out there, in stages, on paper. The Reckoning Book panel tracks both.`,
    };
  }
  if (s.r17.exposed) {
    return {
      title: "Main quest — Finish the shadow government",
      text: "The shadow government is exposed. It is ruling by emergency powers and losing public support fast. Bring it down one of three ways: the streets (public anger boils over), the law (remove every leader, then serve the writ), or from inside (turn three officials, then call the quiet vote). Then decide what rules Vesskar next. The Reckoning Book panel tracks the two karma scores and all four roads.",
    };
  }
  const shadowMoving = Object.keys(s.r17.shadowMissions).length > 0 || s.r17.registryFound || s.shadow.clues.length > 0;
  if (["arrival", "op_night_ferry", "op_watch_house", "op_debtors_dawn", "op_market_fire", "op_bell_morning", "op_cranes_verdict", "op_sellas_invitation", "op_kasper_first_light", "op_yaras_patrol", "op_anselms_ward", "op_nessas_house", "op_jorens_debt", "op_ines_remedy", "op_corins_errand", "op_laces_stair", "op_anas_list", "op_fens_manifest", "op_veritys_cells", "op_roans_board", "op_ivos_message", "op_harrows_audit", "op_tammas_cell", "op_courteous_stranger", "op_mirelas_tide", "op_catos_board", "ch1_first_petition", "ch1_toll_bridge", "ch1_quiet_funeral", "pip_theft", "mara_offer", "grain_shortage", "watch_raid", "bell_storm"].includes(chapter)) {
    return {
      title: "Main quest — Take the seal",
      text: "Learn the city: its crews, its laws, its needs. The old Warden died owing a debt nobody will name. Find out who he owed it to." + (shadowMoving ? " And under the city's government, a second, secret government is scoring every citizen. Find its paperwork." : ""),
    };
  }
  if (["ledger", "feast", "pip_returns", "assassination", "mara_debt", "election"].includes(chapter)) {
    return {
      title: "Main quest — Stop the Pale Ledger",
      text: "The Pale Ledger is buying up the city's debts street by street. Vex Halloran plans to foreclose on all of Vesskar. Build up money, crews, or fear — whatever it takes to stand in his way." + (shadowMoving ? " But the Ledger is not the top. Above it sits a government that secretly scores every citizen, and one person's hand holds the pen. The shadow missions (Keystone panel) are the main road now, not a side one." : ""),
    };
  }
  return {
    title: "Main quest — The Reckoning",
    text: "Every debt comes due at once: the Ledger's, the city's, and yours. The biggest one is the government's — the secret system that scores everyone's karma is the last thing standing between Vesskar and the truth. Expose it, bring it down, and decide what rules in its place. Then decide what kind of Warden the story remembers.",
  };
}

// ---------------- Classes ----------------

export interface SkillDef {
  id: string;
  name: string;
  branch: string;
  /** Round thirty: trees run deep — authored branches to tier 10,
   *  combat tracks to tier 8. The number is the rung, nothing more. */
  tier: number;
  desc: string;
  /** Round thirty capstones come in pairs at the top of an authored
   *  branch: learning one closes the other for this life. The id of
   *  the road not taken. */
  excludes?: string;
}

export interface ClassDef {
  id: string;
  name: string;
  epithet: string;
  desc: string;
  backstory: string;
  startText: string;
  start: Effects;
  skills: SkillDef[];
}

export const CLASSES: ClassDef[] = [
  {
    id: "enforcer",
    name: "The Enforcer",
    epithet: "The Watch's former blade",
    desc: "You kept order with your hands before you ever held a seal. Power comes naturally; so does being feared.",
    backstory:
      "You came up through the Watch the hard way — dock riots, tax riots, the night the granary burned — and your name ended arguments before your blade ever left its sheath. Isolde Brandt promoted you, then watched you, then quietly stopped promoting you: too effective, too willing. When the council needed a Warden nobody could push around, the Watch offered you up like a weapon they're relieved to be rid of. The harbor knows your face. The harbor has opinions about your face.",
    startText: "+12 Power, +6 Reputation",
    start: { power: 12, reputation: 6, health: 0 },
    skills: [
      { id: "iron_grip", name: "Iron Grip", branch: "Might", tier: 1, desc: "+2 to every Power gain. Your orders land heavier." },
      { id: "hard_lessons", name: "Hard Lessons", branch: "Might", tier: 2, desc: "+3 more to every Power gain. People learn from watching you." },
      { id: "dread_name", name: "Dread Name", branch: "Might", tier: 3, desc: "Allies you send out succeed far more often — nobody wants to be the one who failed you." },
      { id: "bulwark", name: "Bulwark", branch: "Guard", tier: 1, desc: "Random trouble costs you 30% less Health and Gold. You've taken worse hits than this city deals." },
      { id: "second_wind", name: "Second Wind", branch: "Guard", tier: 2, desc: "Healing goods restore +15 more Health. Old soldiers learn to mend fast." },
      { id: "unbroken", name: "Unbroken", branch: "Guard", tier: 3, desc: "Random trouble costs 50% less Health and Gold in total. You do not fall down for long." },
      { id: "enforcer_brawl_1", name: "Dockside Catechism", branch: "Brawling", tier: 1, desc: "Close fighting, taught the Watch way: feet, hips, commitment. In any close fight — duels, brawls, ambushes, the prison yard — your Power counts 8% higher." },
      { id: "enforcer_brawl_2", name: "Disarm", branch: "Brawling", tier: 2, desc: "Close-fight Power counts 16% higher, and you take weapons away from people: an assassin's blade has a real chance (1 in 4) of ending the night in your hand instead of your ribs — the attempt deals no damage at all." },
      { id: "enforcer_brawl_3", name: "Close Work", branch: "Brawling", tier: 3, desc: "Close-fight Power counts 24% higher. At arm's length, you are the argument that ends arguments." },
      { id: "enforcer_shot_1", name: "Steady Hand", branch: "Marksmanship", tier: 1, desc: "Aim, drilled until it's boring. In any fight settled by shot — duels, heist violence, the contracts you place — your Power counts 8% higher, and hits you place find their mark more often." },
      { id: "enforcer_shot_2", name: "First Shot", branch: "Marksmanship", tier: 2, desc: "Shot-fight Power counts 16% higher, and you shoot first: +6 in a duel's reckoning, and in a heist your crew fires before the other side understands the night has changed (+3% strike chance)." },
      { id: "enforcer_shot_3", name: "Deadeye", branch: "Marksmanship", tier: 3, desc: "Shot-fight Power counts 24% higher. The harbor has started ducking when you reach — not for your hand. For your eye." },
      { id: "enforcer_tough_1", name: "Thick Skin", branch: "Toughness", tier: 1, desc: "Violence costs you 12% less Health — assassins' blades, prison yards, heists gone wrong, wars lost." },
      { id: "enforcer_tough_2", name: "The Look", branch: "Toughness", tier: 2, desc: "Violence costs you 25% less Health, and you are hard to start on: assassins hesitate (attempts on your life come a quarter less often), a duelist across the circle loses their nerve (−4 to their score), and a house you war on thinks twice (−3 to its strength)." },
      { id: "enforcer_tough_3", name: "Iron Frame", branch: "Toughness", tier: 3, desc: "Violence costs you 38% less Health. Harbor surgeons have a word for patients like you: 'again?'" },
      { id: "harbors_weight", name: "Harbor's Weight", branch: "Might", tier: 4, desc: "+2 more to every Power gain. Seniority is a weapon; you have started carrying yours openly." },
      { id: "orders_like_weather", name: "Orders Like Weather", branch: "Might", tier: 5, desc: "+2 to every Reputation gain. Your word arrives before you do and the room is already arranged around it." },
      { id: "the_long_arm", name: "The Long Arm", branch: "Might", tier: 6, desc: "Allies you send out succeed 10% more often. Your reach is measured in other people's errands now." },
      { id: "second_harbor", name: "Second Harbor", branch: "Might", tier: 7, desc: "+3 more to every Power gain. There is the harbor the maps show, and the one that answers to you." },
      { id: "what_fear_teaches", name: "What Fear Teaches", branch: "Might", tier: 8, desc: "Random trouble costs you 55% less Health and Gold in total. Fear, properly maintained, is a fence other people pay to keep standing." },
      { id: "the_name_alone", name: "The Name Alone", branch: "Might", tier: 9, desc: "+2 to every Power gain and +3 to every Reputation gain. Whole arguments now end at the sound of your name, before you enter the room." },
      { id: "open_hand_of_iron", name: "The Open Hand of Iron", branch: "Might", tier: 10, excludes: "closed_fist", desc: "CAPSTONE — the road of the crew: allies succeed 20% more often and Reputation gains +2. You rule by the hands you have raised. Choosing this closes The Closed Fist for this life." },
      { id: "closed_fist", name: "The Closed Fist", branch: "Might", tier: 10, excludes: "open_hand_of_iron", desc: "CAPSTONE — the road of dread: +5 to every Power gain. You rule by the one hand nobody tests twice. Choosing this closes The Open Hand of Iron for this life." },
      { id: "plank_and_nail", name: "Plank and Nail", branch: "Guard", tier: 4, desc: "Healing goods restore +10 more Health. A defended life is mostly maintenance, done before it is needed." },
      { id: "roofbeam_temper", name: "Roofbeam Temper", branch: "Guard", tier: 5, desc: "Random trouble costs you 55% less Health and Gold in total. You bend the way good timber bends: audibly, and not one inch further." },
      { id: "surgeons_debtor", name: "The Surgeon's Debtor", branch: "Guard", tier: 6, desc: "Healing goods restore +15 more Health. Every sawbones in the harbor owes you a favor or fears your chart. Both pay out the same." },
      { id: "a_house_that_keeps", name: "A House That Keeps", branch: "Guard", tier: 7, desc: "+2 gold whenever a deed pays you gold. What is guarded well tends to multiply quietly." },
      { id: "harbor_wall", name: "Harbor Wall", branch: "Guard", tier: 8, desc: "Random trouble costs you 60% less Health and Gold in total. The sea has been trying the harbor wall for three hundred years. You have learned its technique." },
      { id: "old_soldiers_sleep", name: "Old Soldier's Sleep", branch: "Guard", tier: 9, desc: "Healing goods restore +20 more Health. You can sleep through a dock riot and wake up mended. The young call it a gift. It is a discipline." },
      { id: "house_that_shelters", name: "The House That Shelters", branch: "Guard", tier: 10, excludes: "house_that_endures", desc: "CAPSTONE — the road of shelter: allies succeed 15% more often and healing goods restore +10 more Health. Your guard extends over everyone under your roof. Choosing this closes The House That Endures for this life." },
      { id: "house_that_endures", name: "The House That Endures", branch: "Guard", tier: 10, excludes: "house_that_shelters", desc: "CAPSTONE — the road of endurance: random trouble costs 65% less in total and Power gains +2. You are simply still there when everything else has finished happening. Choosing this closes The House That Shelters for this life." },
      { id: "enforcer_brawl_4", name: "The Quiet Clinch", branch: "Brawling", tier: 4, desc: "Close-fight Power counts 32% higher. No flourish, no warning — just suddenly much closer than they wanted." },
      { id: "enforcer_brawl_5", name: "Harbor Wrestling", branch: "Brawling", tier: 5, desc: "Close-fight Power counts 40% higher. Every hold the dock crews ever invented, and two they didn't." },
      { id: "enforcer_brawl_6", name: "The Bellman's Grip", branch: "Brawling", tier: 6, desc: "Close-fight Power counts 48% higher. Once your hand closes, the negotiation is over." },
      { id: "enforcer_brawl_7", name: "Short Work", branch: "Brawling", tier: 7, desc: "Close-fight Power counts 56% higher. Your fights have started ending before bystanders finish turning around." },
      { id: "enforcer_brawl_8", name: "The Argument Ender", branch: "Brawling", tier: 8, desc: "Close-fight Power counts 64% higher. At arm's length there is no appeal left in the city." },
      { id: "enforcer_shot_4", name: "Two Breaths", branch: "Marksmanship", tier: 4, desc: "Shot-fight Power counts 32% higher. One breath to aim. One to decide. The shot lives in the second." },
      { id: "enforcer_shot_5", name: "The Long Sight", branch: "Marksmanship", tier: 5, desc: "Shot-fight Power counts 40% higher. Distance is a rumor you stopped believing years ago." },
      { id: "enforcer_shot_6", name: "Harbor Marksman", branch: "Marksmanship", tier: 6, desc: "Shot-fight Power counts 48% higher. The Watch's own instructors ask you to demonstrate, and take notes while pretending not to." },
      { id: "enforcer_shot_7", name: "One Bell, One Shot", branch: "Marksmanship", tier: 7, desc: "Shot-fight Power counts 56% higher. Economy is a virtue. You are very virtuous." },
      { id: "enforcer_shot_8", name: "The Last Word in Lead", branch: "Marksmanship", tier: 8, desc: "Shot-fight Power counts 64% higher. Arguments settled by shot end when you speak." },
      { id: "enforcer_tough_4", name: "Scar Curriculum", branch: "Toughness", tier: 4, desc: "Violence costs you 46% less Health. Every scar is a lesson you only had to learn once." },
      { id: "enforcer_tough_5", name: "The Dock Wall", branch: "Toughness", tier: 5, desc: "Violence costs you 52% less Health. Men have broken their hands on you and apologized for the noise." },
      { id: "enforcer_tough_6", name: "Bell-Iron", branch: "Toughness", tier: 6, desc: "Violence costs you 57% less Health. Cast, rung, and still standing." },
      { id: "enforcer_tough_7", name: "The Filed Report", branch: "Toughness", tier: 7, desc: "Violence costs you 61% less Health. What doesn't kill you gets written up, filed, and forgotten. You remain." },
      { id: "enforcer_tough_8", name: "The Unkillable Rumor", branch: "Toughness", tier: 8, desc: "Violence costs you 64% less Health. The harbor has buried you in tavern talk eleven times. The harbor has been wrong eleven times." },
    ],
  },
  {
    id: "shadow",
    name: "The Shadow",
    epithet: "The Lantern Fleet's own",
    desc: "You ran unlit cargo past the Watch for years. Coin, secrets, and side doors are your native country.",
    backstory:
      "You were the Lantern Fleet's best runner — the one who could bring a barge full of untaxed medicine through the harbor mouth on a moonless night without wetting a lantern. Mara Quill taught you the channels; the Watch taught you the patrols, by chasing you. When the council deadlocked over the new Warden, somebody — the harbor still argues about who — spoke your name as a joke that nobody could top: who better to police the smugglers than the one they could never catch? You start this story rich in everything except innocence.",
    startText: "+25 Gold, +8 Wealth, +4 Power",
    start: { gold: 25, wealth: 8, power: 4 },
    skills: [
      { id: "light_fingers", name: "Light Fingers", branch: "Night", tier: 1, desc: "+3 Gold skims off every Gold gain. Something always sticks to your hands." },
      { id: "ghost_step", name: "Ghost Step", branch: "Night", tier: 2, desc: "Random trouble costs you 30% less Health and Gold. You're gone before it lands." },
      { id: "fleet_friend", name: "Fleet Friend", branch: "Night", tier: 3, desc: "Allies you send out succeed far more often — the night water carries them." },
      { id: "coin_sense", name: "Coin Sense", branch: "Coin", tier: 1, desc: "Night Market prices are 15% lower for you. You know what things actually cost." },
      { id: "fences_cut", name: "Fence's Cut", branch: "Coin", tier: 2, desc: "You sell goods for 25% more. Kasper respects a professional." },
      { id: "deep_pockets", name: "Deep Pockets", branch: "Coin", tier: 3, desc: "+2 to every Wealth gain. Money finds money." },
      { id: "shadow_brawl_1", name: "Lantern Work", branch: "Brawling", tier: 1, desc: "Close fighting learned on dark decks: whatever's in your hand is a weapon, whatever's in theirs is a handle. In any close fight — duels, brawls, ambushes, the prison yard — your Power counts 8% higher." },
      { id: "shadow_brawl_2", name: "The Disarming Hand", branch: "Brawling", tier: 2, desc: "Close-fight Power counts 16% higher, and blades leave other people's hands around you: an assassin's weapon has a real chance (1 in 4) of ending the night in yours instead of your ribs — the attempt deals no damage at all." },
      { id: "shadow_brawl_3", name: "Unlit Distance", branch: "Brawling", tier: 3, desc: "Close-fight Power counts 24% higher. Nobody has ever seen you win a fair fight. You have never been in one." },
      { id: "shadow_shot_1", name: "A Runner's Eye", branch: "Marksmanship", tier: 1, desc: "Years of reading dark water made your eye honest. In any fight settled by shot — duels, heist violence, the contracts you place — your Power counts 8% higher, and hits you place find their mark more often." },
      { id: "shadow_shot_2", name: "First Out of the Dark", branch: "Marksmanship", tier: 2, desc: "Shot-fight Power counts 16% higher, and you shoot first: +6 in a duel's reckoning, and in a heist your crew fires before the other side understands the night has changed (+3% strike chance)." },
      { id: "shadow_shot_3", name: "Moonless Deadeye", branch: "Marksmanship", tier: 3, desc: "Shot-fight Power counts 24% higher. You once put a shot through a lantern wick from a moving barge, or so the fleet swears. You have never corrected them." },
      { id: "second_shadow", name: "Second Shadow", branch: "Night", tier: 4, desc: "Random trouble costs you 40% less Health and Gold in total. Even your shadow has started traveling separately, to confuse the reports." },
      { id: "unmanifested", name: "Unmanifested", branch: "Night", tier: 5, desc: "+3 gold whenever a deed pays you gold. Cargo that was never written down sells like it was never there. It wasn't. Ask anyone." },
      { id: "the_fleet_provides", name: "The Fleet Provides", branch: "Night", tier: 6, desc: "Allies you send out succeed 10% more often. The Lantern Fleet looks after its own, and it has decided you are its own." },
      { id: "ballast_and_prayer", name: "Ballast and Prayer", branch: "Night", tier: 7, desc: "Random trouble costs you 50% less Health and Gold in total. A low profile, a heavy keel, and no questions answered twice." },
      { id: "harbor_ghost", name: "Harbor Ghost", branch: "Night", tier: 8, desc: "+2 to every Reputation gain. Nobody sees you. Everybody has heard of you. The arithmetic confuses the Watch beautifully." },
      { id: "what_the_tide_owes", name: "What the Tide Owes", branch: "Night", tier: 9, desc: "+4 gold whenever a deed pays you gold, and selling pays 10% more. The tide keeps books too, and yours is in credit." },
      { id: "the_fleets_own", name: "The Fleet's Own", branch: "Night", tier: 10, excludes: "perfect_absence", desc: "CAPSTONE — the road of the fleet: allies succeed 20% more often. Every unlit boat in the harbor would hide you, feed you, or lie for you, in that order. Choosing this closes The Perfect Absence for this life." },
      { id: "perfect_absence", name: "The Perfect Absence", branch: "Night", tier: 10, excludes: "the_fleets_own", desc: "CAPSTONE — the road of the ghost: random trouble costs 60% less in total and paying deeds pay +3 gold. You are not hiding. You are simply never where the trouble was addressed. Choosing this closes The Fleet's Own for this life." },
      { id: "harbor_arithmetic", name: "Harbor Arithmetic", branch: "Coin", tier: 4, desc: "Buying costs 10% less again. You do sums in your head that counting-houses do on paper, and yours are righter." },
      { id: "the_second_ledger", name: "The Second Ledger", branch: "Coin", tier: 5, desc: "Selling pays 15% more again. One book for the harbor. One book for the truth. Both balance." },
      { id: "credits_weather", name: "Credit's Weather", branch: "Coin", tier: 6, desc: "+2 to every Wealth gain. Your credit is a climate now: deals ripen in it." },
      { id: "fens_respect", name: "Fen's Respect", branch: "Coin", tier: 7, desc: "Buying costs 10% less again. The exchange's keeper has started holding stock back for you. That is the whole review." },
      { id: "money_that_works_nights", name: "Money That Works Nights", branch: "Coin", tier: 8, desc: "+3 gold whenever a deed pays you gold. While you sleep, your coin is out in the dark earning its keep." },
      { id: "counting_house_ear", name: "The Counting-House Ear", branch: "Coin", tier: 9, desc: "+2 to every Reputation gain, and selling pays 10% more. You hear a price move two streets before it moves." },
      { id: "the_open_vault", name: "The Open Vault", branch: "Coin", tier: 10, excludes: "the_buried_vault", desc: "CAPSTONE — the road of credit: +4 to every Wealth gain. Your name is collateral from the docks to the Row. Choosing this closes The Buried Vault for this life." },
      { id: "the_buried_vault", name: "The Buried Vault", branch: "Coin", tier: 10, excludes: "the_open_vault", desc: "CAPSTONE — the road of the hoard: +5 gold whenever a deed pays you gold. Nobody knows where it all is. That is rather the point. Choosing this closes The Open Vault for this life." },
      { id: "shadow_brawl_4", name: "The Unlit Clinch", branch: "Brawling", tier: 4, desc: "Close-fight Power counts 32% higher. In the dark, at arm's length, you are a rumor with elbows." },
      { id: "shadow_brawl_5", name: "Cargo-Hold Grappling", branch: "Brawling", tier: 5, desc: "Close-fight Power counts 40% higher. Learned in spaces too small for dignity and too dark for witnesses." },
      { id: "shadow_brawl_6", name: "The Quiet Elbow", branch: "Brawling", tier: 6, desc: "Close-fight Power counts 48% higher. Your best work makes almost no sound at all." },
      { id: "shadow_brawl_7", name: "Dark Water Work", branch: "Brawling", tier: 7, desc: "Close-fight Power counts 56% higher. Fights near the water's edge end in it, briefly, and then it's over." },
      { id: "shadow_brawl_8", name: "The Fleet's Fist", branch: "Brawling", tier: 8, desc: "Close-fight Power counts 64% higher. The fleet does not brawl often. It does not need to brawl twice." },
      { id: "shadow_shot_4", name: "The Barge Sight", branch: "Marksmanship", tier: 4, desc: "Shot-fight Power counts 32% higher. A moving deck taught you what stillness actually is." },
      { id: "shadow_shot_5", name: "Lantern-Shooting", branch: "Marksmanship", tier: 5, desc: "Shot-fight Power counts 40% higher. You shoot the light first. Everything after that is privacy." },
      { id: "shadow_shot_6", name: "The Runner's Second Eye", branch: "Marksmanship", tier: 6, desc: "Shot-fight Power counts 48% higher. One eye for the route out. One for the work. Neither blinks first." },
      { id: "shadow_shot_7", name: "Fog Work", branch: "Marksmanship", tier: 7, desc: "Shot-fight Power counts 56% higher. Fog is not cover to you. Fog is a range with the distances removed." },
      { id: "shadow_shot_8", name: "The Shot Nobody Heard", branch: "Marksmanship", tier: 8, desc: "Shot-fight Power counts 64% higher. The harbor argues about whether it happened at all. You let them argue." },
    ],
  },
  {
    id: "voice",
    name: "The Voice",
    epithet: "The council's silver tongue",
    desc: "You talked your way from the dock rows to the council table. Words are your weapon, and the harbor listens.",
    backstory:
      "You were a dock-row kid with a preacher's voice and a head for other people's arguments. You started by settling crane-crew disputes for a share of the peace, and by twenty-five you were the person the council sent for when a crowd needed talking down or a riot needed talking up. Sella Vane has your measure and says so fondly: 'The only person in Vesskar who sells words at Guild prices.' The seal is the biggest audience you've ever had. Everything you say from here will be quoted — accurately or otherwise — forever.",
    startText: "+10 Reputation, +5 Karma, +4 Power",
    start: { reputation: 10, karma: 5, power: 4 },
    skills: [
      { id: "silver_tongue", name: "Silver Tongue", branch: "Silver", tier: 1, desc: "+2 to every Reputation gain. The harbor repeats what you say, kindly." },
      { id: "open_handed", name: "Open Handed", branch: "Silver", tier: 2, desc: "+2 to every Karma gain. Generosity is a reputation you can spend." },
      { id: "beloved_voice", name: "Beloved Voice", branch: "Silver", tier: 3, desc: "Allies you send out succeed far more often — people help them for your sake." },
      { id: "crowd_reader", name: "Crowd Reader", branch: "Crowd", tier: 1, desc: "Night Market prices are 10% lower for you. You hear a stall-keeper's real price in their first sentence." },
      { id: "harbor_ear", name: "Harbor Ear", branch: "Crowd", tier: 2, desc: "+2 to every Power gain. Information is leverage, and everyone talks to you." },
      { id: "name_in_lights", name: "Name in Lights", branch: "Crowd", tier: 3, desc: "+3 more to every Reputation gain. Lanterns spell your name on the water." },
      { id: "voice_shot_1", name: "A Civilized Argument", branch: "Marksmanship", tier: 1, desc: "Council sport, honestly learned: the dueling pistol is just rhetoric with a shorter sentence. In any fight settled by shot — duels, heist violence, the contracts you place — your Power counts 8% higher, and hits you place find their mark more often." },
      { id: "voice_shot_2", name: "The First Word", branch: "Marksmanship", tier: 2, desc: "Shot-fight Power counts 16% higher, and you shoot first — you always did talk fastest: +6 in a duel's reckoning, and in a heist your crew fires before the other side understands the night has changed (+3% strike chance)." },
      { id: "voice_shot_3", name: "Period, Full Stop", branch: "Marksmanship", tier: 3, desc: "Shot-fight Power counts 24% higher. When you finish a sentence in lead, nobody asks you to repeat it." },
      { id: "voice_tough_1", name: "A Speaker's Frame", branch: "Toughness", tier: 1, desc: "Years of standing your ground in hostile rooms put iron in more than your arguments. Violence costs you 12% less Health — assassins' blades, prison yards, heists gone wrong, wars lost." },
      { id: "voice_tough_2", name: "The Held Gaze", branch: "Toughness", tier: 2, desc: "Violence costs you 25% less Health, and you are hard to start on: assassins hesitate (attempts on your life come a quarter less often), a duelist across the circle loses their nerve (−4 to their score), and a house you war on thinks twice (−3 to its strength)." },
      { id: "voice_tough_3", name: "Unshaken", branch: "Toughness", tier: 3, desc: "Violence costs you 38% less Health. Crowds have thrown worse than knives at you. You finished the speech anyway." },
      { id: "practiced_mercy", name: "The Practiced Mercy", branch: "Silver", tier: 4, desc: "+2 more to every Karma gain. Mercy, rehearsed until it looks like instinct — which, by now, it is." },
      { id: "a_voice_like_a_door", name: "A Voice Like a Door", branch: "Silver", tier: 5, desc: "+2 more to every Reputation gain. People leave your sentences feeling let in rather than talked at." },
      { id: "the_confession_ear", name: "The Confession Ear", branch: "Silver", tier: 6, desc: "Allies you send out succeed 10% more often. People tell you the true thing first, which saves everyone so much time." },
      { id: "words_that_stay_bought", name: "Words That Stay Bought", branch: "Silver", tier: 7, desc: "+2 gold whenever a deed pays you gold. A promise from you trades at face value, anywhere in the harbor." },
      { id: "the_harbors_confessor", name: "The Harbor's Confessor", branch: "Silver", tier: 8, desc: "+3 more to every Karma gain. Half the city's conscience is stored in your keeping. It trusts you with it." },
      { id: "every_room_warmer", name: "Every Room, Warmer", branch: "Silver", tier: 9, desc: "+3 more to every Reputation gain. Rooms measurably improve when you enter them. Innkeepers have done the sums." },
      { id: "the_beloved_advocate", name: "The Beloved Advocate", branch: "Silver", tier: 10, excludes: "the_silver_knife", desc: "CAPSTONE — the road of mercy: allies succeed 20% more often and Karma gains +2. You speak for people, and the harbor has started speaking of you the same way. Choosing this closes The Silver Knife for this life." },
      { id: "the_silver_knife", name: "The Silver Knife", branch: "Silver", tier: 10, excludes: "the_beloved_advocate", desc: "CAPSTONE — the road of the edge: +4 to every Power gain and +2 to every Reputation gain. The same tongue, kept sharp. Choosing this closes The Beloved Advocate for this life." },
      { id: "weather_reader", name: "Weather Reader", branch: "Crowd", tier: 4, desc: "+2 more to every Reputation gain. You can feel a square change its mind before it knows it has." },
      { id: "the_squares_pulse", name: "The Square's Pulse", branch: "Crowd", tier: 5, desc: "Buying costs 5% less again. A crowd in a buying mood is a tide, and you surf it politely." },
      { id: "names_in_advance", name: "Names in Advance", branch: "Crowd", tier: 6, desc: "+2 more to every Power gain. You learn what the harbor will want before the harbor does, which is most of power." },
      { id: "the_bell_voice", name: "The Bell Voice", branch: "Crowd", tier: 7, desc: "+3 more to every Reputation gain. Your voice carries the way the bell carries: without effort, and over everything." },
      { id: "what_squares_remember", name: "What Squares Remember", branch: "Crowd", tier: 8, desc: "+2 more to every Karma gain. Public kindness, banked in public memory, pays interest in public." },
      { id: "the_citys_ear", name: "The City's Ear", branch: "Crowd", tier: 9, desc: "Allies succeed 10% more often and Reputation gains +2. The whole city talks to you a little, all day, in pieces." },
      { id: "name_in_lights_lit", name: "The Name in Lights, Lit", branch: "Crowd", tier: 10, excludes: "voice_behind_the_curtain", desc: "CAPSTONE — the road of the square: +5 to every Reputation gain. They have stopped introducing you. There is no need. Choosing this closes The Voice Behind the Curtain for this life." },
      { id: "voice_behind_the_curtain", name: "The Voice Behind the Curtain", branch: "Crowd", tier: 10, excludes: "name_in_lights_lit", desc: "CAPSTONE — the road of the whisper: +3 to every Power gain and +3 gold on paying deeds. The crowd cheers someone else. The script was yours. Choosing this closes The Name in Lights, Lit for this life." },
      { id: "voice_shot_4", name: "The Pointed Pause", branch: "Marksmanship", tier: 4, desc: "Shot-fight Power counts 32% higher. The silence before your shot does half the work. You let it." },
      { id: "voice_shot_5", name: "A Rhetoric of Lead", branch: "Marksmanship", tier: 5, desc: "Shot-fight Power counts 40% higher. Premise, evidence, conclusion. Delivered at range." },
      { id: "voice_shot_6", name: "The Debater's Eye", branch: "Marksmanship", tier: 6, desc: "Shot-fight Power counts 48% higher. You spot the weak point in any position — architectural or anatomical." },
      { id: "voice_shot_7", name: "Cross-Examination", branch: "Marksmanship", tier: 7, desc: "Shot-fight Power counts 56% higher. Every answer they give opens the next question. The last one is loud." },
      { id: "voice_shot_8", name: "The Closing Argument", branch: "Marksmanship", tier: 8, desc: "Shot-fight Power counts 64% higher. Nothing further, your honor." },
      { id: "voice_tough_4", name: "The Rostrum Frame", branch: "Toughness", tier: 4, desc: "Violence costs you 46% less Health. Built like the furniture you speak from: solid, and unimpressed." },
      { id: "voice_tough_5", name: "The Thick Hide of Office", branch: "Toughness", tier: 5, desc: "Violence costs you 52% less Health. Insults, bricks, and bad reviews — the hide has taken all three professionally." },
      { id: "voice_tough_6", name: "Bell-Chested", branch: "Toughness", tier: 6, desc: "Violence costs you 57% less Health. Hit you and the sound carries further than the blow." },
      { id: "voice_tough_7", name: "The Uninterruptible", branch: "Toughness", tier: 7, desc: "Violence costs you 61% less Health. You have been shouted down, rushed, and struck mid-sentence. You finished the sentence." },
      { id: "voice_tough_8", name: "A Mountain That Speaks", branch: "Toughness", tier: 8, desc: "Violence costs you 64% less Health. Geography with opinions. The opinions are winning." },
    ],
  },
  {
    id: "sawbones",
    name: "The Sawbones",
    epithet: "The lower wards' surgeon",
    desc: "You stitched the harbor back together for years before anyone handed you its seal. You know where every body is buried — you buried half of them.",
    backstory:
      "You apprenticed to a ship's surgeon, came home to the lower wards, and became the person they carry the bleeding to at 3 a.m. — smugglers, watchmen, factors' sons, no questions and no ledger. Father Anselm says you have saved more of this city than any Warden in living memory, one artery at a time. When the council deadlocked, the dock crews put your name forward and would not take it back: the only candidate who had already held the harbor's life in their hands, and given it back. You know every family's grief by its first name. That is either the best qualification for this office, or the heaviest.",
    startText: "+8 Karma, +6 Reputation, tonics heal +10 more",
    start: { karma: 8, reputation: 6 },
    skills: [
      { id: "steady_hands", name: "Steady Hands", branch: "Mercy", tier: 1, desc: "Healing goods restore +15 more Health — including when you use them on yourself." },
      { id: "kind_word", name: "Kind Word", branch: "Mercy", tier: 2, desc: "+2 to every Karma gain. The wards remember bedside manners." },
      { id: "miracle_worker", name: "Miracle Worker", branch: "Mercy", tier: 3, desc: "Healing goods restore +25 more again, and allies you send out succeed more often — the grateful talk." },
      { id: "field_kit", name: "Field Kit", branch: "Steel", tier: 1, desc: "Random trouble costs you 30% less Health. You treat your own wounds walking." },
      { id: "remedy_trade", name: "Remedy Trade", branch: "Steel", tier: 2, desc: "+2 to every Wealth gain. Your remedies are worth coin in every port." },
      { id: "sawbones_nerve", name: "Sawbones' Nerve", branch: "Steel", tier: 3, desc: "+3 to every Power gain. Nothing the city shows you can shake your hand." },
      { id: "sawbones_brawl_1", name: "Anatomist's Hands", branch: "Brawling", tier: 1, desc: "You know exactly where a body breaks, because you've spent years putting them back together. In any close fight — duels, brawls, ambushes, the prison yard — your Power counts 8% higher." },
      { id: "sawbones_brawl_2", name: "The Surgeon's Disarm", branch: "Brawling", tier: 2, desc: "Close-fight Power counts 16% higher, and weapons leave hands around you — a wrist is a mechanism, and you know its tolerances: an assassin's blade has a real chance (1 in 4) of ending the night in your hand instead of your ribs — the attempt deals no damage at all." },
      { id: "sawbones_brawl_3", name: "First, Do Harm", branch: "Brawling", tier: 3, desc: "Close-fight Power counts 24% higher. The oath said nothing about men who come at you with knives in your own surgery." },
      { id: "sawbones_tough_1", name: "A Body's Accounting", branch: "Toughness", tier: 1, desc: "You know precisely how much a body can take — including yours. Violence costs you 12% less Health — assassins' blades, prison yards, heists gone wrong, wars lost." },
      { id: "sawbones_tough_2", name: "The Clinical Stare", branch: "Toughness", tier: 2, desc: "Violence costs you 25% less Health, and you are hard to start on: assassins hesitate (attempts on your life come a quarter less often), a duelist across the circle loses their nerve (−4 to their score), and a house you war on thinks twice (−3 to its strength)." },
      { id: "sawbones_tough_3", name: "Stitched Too Often", branch: "Toughness", tier: 3, desc: "Violence costs you 38% less Health. Half your scar tissue has scar tissue. It all holds." },
      { id: "the_night_round", name: "The Night Round", branch: "Mercy", tier: 4, desc: "Healing goods restore +15 more Health. You make your rounds at hours when pain is loudest, and it quiets." },
      { id: "hands_that_explain", name: "Hands That Explain", branch: "Mercy", tier: 5, desc: "+2 more to every Karma gain. Patients heal faster when someone tells them the truth kindly. So does everyone else." },
      { id: "the_fever_ledger", name: "The Fever Ledger", branch: "Mercy", tier: 6, desc: "Healing goods restore +15 more Health. You keep a private book of every sickness in the harbor, and it has started reading like a map." },
      { id: "mercys_interest", name: "Mercy's Interest", branch: "Mercy", tier: 7, desc: "+2 more to every Wealth gain. Gratitude, compounded over years, is a real asset class. You hold a great deal of it." },
      { id: "quiet_ward_angel", name: "The Quiet Ward Angel", branch: "Mercy", tier: 8, desc: "Allies succeed 10% more often and healing goods restore +10 more Health. The ward's hopeless cases ask for you by a name you pretend not to like." },
      { id: "what_mending_teaches", name: "What Mending Teaches", branch: "Mercy", tier: 9, desc: "+2 more to every Power gain. Knowing exactly how bodies break is, in the end, a kind of power. You carry it gently." },
      { id: "the_harbors_own_saint", name: "The Harbor's Own Saint", branch: "Mercy", tier: 10, excludes: "the_necessary_cruelty", desc: "CAPSTONE — the road of mercy: +4 to every Karma gain and healing goods restore +15 more Health. The Temple denies it. The harbor insists. Choosing this closes The Necessary Cruelty for this life." },
      { id: "the_necessary_cruelty", name: "The Necessary Cruelty", branch: "Mercy", tier: 10, excludes: "the_harbors_own_saint", desc: "CAPSTONE — the road of the knife that heals: +4 to every Power gain and healing goods restore +10 more Health. Sometimes the kindest cut is the one that ends it. Choosing this closes The Harbor's Own Saint for this life." },
      { id: "the_packed_kit", name: "The Packed Kit", branch: "Steel", tier: 4, desc: "Random trouble costs you 40% less Health and Gold in total. Everything in its place, including the tourniquet, the splint, and the plan." },
      { id: "steadier_still", name: "Steadier Still", branch: "Steel", tier: 5, desc: "Healing goods restore +15 more Health. Your hands have stopped shaking in other people's emergencies entirely." },
      { id: "the_remedy_network", name: "The Remedy Network", branch: "Steel", tier: 6, desc: "Selling pays 15% more again. Every apothecary and herb-wife in the harbor trades through you now, at your prices." },
      { id: "a_nerve_of_wire", name: "A Nerve of Wire", branch: "Steel", tier: 7, desc: "+3 more to every Power gain. Steady is a threat, when it never, ever blinks." },
      { id: "the_walking_hospital", name: "The Walking Hospital", branch: "Steel", tier: 8, desc: "Healing goods restore +20 more Health, and random trouble costs 50% less in total. Where you stand, the odds of surviving the night improve measurably." },
      { id: "what_the_body_owes", name: "What the Body Owes", branch: "Steel", tier: 9, desc: "+3 gold whenever a deed pays you gold. Every life you have saved is a small annuity of gratitude. The harbor pays its debts." },
      { id: "the_harbors_physician", name: "The Harbor's Physician", branch: "Steel", tier: 10, excludes: "the_surgeon_general", desc: "CAPSTONE — the road of the ward: healing goods restore +25 more Health and Reputation gains +2. When the fever comes, the city sends for one name first. Choosing this closes The Surgeon General for this life." },
      { id: "the_surgeon_general", name: "The Surgeon General", branch: "Steel", tier: 10, excludes: "the_harbors_physician", desc: "CAPSTONE — the road of command: +5 to every Power gain and allies succeed 10% more often. You run a crisis the way you run a surgery: quietly, and nobody argues. Choosing this closes The Harbor's Physician for this life." },
      { id: "sawbones_brawl_4", name: "The Lever and the Joint", branch: "Brawling", tier: 4, desc: "Close-fight Power counts 32% higher. Every joint is a lever. You know all of them by their first names." },
      { id: "sawbones_brawl_5", name: "Clinical Grappling", branch: "Brawling", tier: 5, desc: "Close-fight Power counts 40% higher. Calm, methodical, and very difficult to escape. Like a diagnosis." },
      { id: "sawbones_brawl_6", name: "The Quiet Takedown", branch: "Brawling", tier: 6, desc: "Close-fight Power counts 48% higher. They wake up in a bed, tucked in, with a note about their lifestyle." },
      { id: "sawbones_brawl_7", name: "Pressure Points", branch: "Brawling", tier: 7, desc: "Close-fight Power counts 56% higher. The body has off switches. Your education was expensive; theirs is brief." },
      { id: "sawbones_brawl_8", name: "The Anatomist's Verdict", branch: "Brawling", tier: 8, desc: "Close-fight Power counts 64% higher. Cause of incapacitation: you." },
      { id: "sawbones_tough_4", name: "The Stitched Hide", branch: "Toughness", tier: 4, desc: "Violence costs you 46% less Health. Your own stitching, mostly. It has held through worse than this." },
      { id: "sawbones_tough_5", name: "A Patient's Patience", branch: "Toughness", tier: 5, desc: "Violence costs you 52% less Health. You have waited out fevers that outlasted sieges. A fist is nothing." },
      { id: "sawbones_tough_6", name: "Iron Constitution", branch: "Toughness", tier: 6, desc: "Violence costs you 57% less Health. Whatever the harbor's water has given everyone else, it gave you antibodies." },
      { id: "sawbones_tough_7", name: "The Body Keeps Its Books", branch: "Toughness", tier: 7, desc: "Violence costs you 61% less Health. Every debt your body ever owed, paid. The balance is strength." },
      { id: "sawbones_tough_8", name: "Too Stubborn to Die", branch: "Toughness", tier: 8, desc: "Violence costs you 64% less Health. It is not a technique. It is a refusal, maintained daily." },
    ],
  },
  {
    id: "tidewright",
    name: "The Tidewright",
    epithet: "The harbor's own clock",
    desc: "You were raised on the tide tables and the drowned streets below them. Where other Wardens fight the harbor's rhythms, you were apprenticed to them — and the harbor, slowly, has begun keeping your hours.",
    backstory:
      "Your grandmother kept the tide book for the Drowned Quarter — the real one, in oilskin, with the drowned written in the same hand as the tides. You learned to read water before letters: which streets swim at which moon, which doors open only at low water, which debts the harbor itself collects and which it merely holds. The council chose you for the seal in the end for the worst of reasons: you were the only candidate who already knew where everything in Vesskar actually was, at every hour of the day. They meant the streets. You have never corrected them.",
    startText: "+15 Gold, +6 Power, +4 Reputation",
    start: { gold: 15, power: 6, reputation: 4 },
    skills: [
      { id: "tide_reader", name: "Tide Reader", branch: "Tide", tier: 1, desc: "+2 to every Power gain. You arrive when the water — and the moment — is right." },
      { id: "low_water_doors", name: "Low-Water Doors", branch: "Tide", tier: 2, desc: "Random trouble costs you 30% less Health and Gold. You know which doors are only doors at low tide, and you use them." },
      { id: "the_harbors_clock", name: "The Harbor's Clock", branch: "Tide", tier: 3, desc: "Allies you send out succeed far more often — you send them with the tide, and the tide does half the carrying." },
      { id: "salvage_rights", name: "Salvage Rights", branch: "Undertow", tier: 1, desc: "+3 Gold skims off every Gold gain. The tide leaves things. You are simply first to what it leaves." },
      { id: "drowned_prices", name: "Drowned Prices", branch: "Undertow", tier: 2, desc: "Night Market prices are 15% lower for you. Half of Vesskar's true inventory has been underwater once, and it prices accordingly." },
      { id: "what_the_mud_keeps", name: "What the Mud Keeps", branch: "Undertow", tier: 3, desc: "+2 to every Wealth gain. Wealth, like everything else here, settles — and you know where it settles." },
      { id: "tidewright_brawl_1", name: "Wet Work", branch: "Brawling", tier: 1, desc: "Close fighting learned on slick stone and swaying decks. In any close fight — duels, brawls, ambushes, the prison yard — your Power counts 8% higher." },
      { id: "tidewright_brawl_2", name: "The Drowning Clinch", branch: "Brawling", tier: 2, desc: "Close-fight Power counts 16% higher, and weapons leave hands around you: an assassin's blade has a real chance (1 in 4) of ending the night in the water instead of your ribs — the attempt deals no damage at all." },
      { id: "tidewright_brawl_3", name: "Undertow Work", branch: "Brawling", tier: 3, desc: "Close-fight Power counts 24% higher. Your fights end the way tides end arguments with sandcastles." },
      { id: "tidewright_shot_1", name: "A Gunner's Patience", branch: "Marksmanship", tier: 1, desc: "You shoot the way the tide comes in: unhurried, and then all at once. In any fight settled by shot — duels, heist violence, the contracts you place — your Power counts 8% higher, and hits you place find their mark more often." },
      { id: "tidewright_shot_2", name: "First of the Flood", branch: "Marksmanship", tier: 2, desc: "Shot-fight Power counts 16% higher, and you shoot first: +6 in a duel's reckoning, and in a heist your crew fires before the other side understands the night has changed (+3% strike chance)." },
      { id: "tidewright_shot_3", name: "The Turning Shot", branch: "Marksmanship", tier: 3, desc: "Shot-fight Power counts 24% higher. There is a moment in every fight when it turns, like water. You have made a life of being early to it." },
      { id: "ebb_and_argument", name: "Ebb and Argument", branch: "Tide", tier: 4, desc: "+2 to every Reputation gain. Your timing has become a kind of eloquence; the harbor repeats your arrivals like proverbs." },
      { id: "the_second_shore", name: "The Second Shore", branch: "Tide", tier: 5, desc: "+2 more to every Power gain. Every street in Vesskar has a second version under the water, and you walk both." },
      { id: "borrowed_moons", name: "Borrowed Moons", branch: "Tide", tier: 6, desc: "Allies you send out succeed 10% more often. You lend your people the moon's own schedule, and it has never once been late." },
      { id: "the_undertows_patience", name: "The Undertow's Patience", branch: "Tide", tier: 7, desc: "Random trouble costs you 50% less Health and Gold in total. What pulls at others pulls you home." },
      { id: "harbor_in_both_hands", name: "Harbor in Both Hands", branch: "Tide", tier: 8, desc: "+2 to every Power gain and +2 to every Reputation gain. The dry city and the drowned one both answer when you knock." },
      { id: "the_tide_keeps_books", name: "The Tide Keeps Books", branch: "Tide", tier: 9, desc: "+3 gold whenever a deed pays you gold, and +2 to every Wealth gain. Nothing the harbor owes stays owed forever. You are how it pays." },
      { id: "wright_of_two_cities", name: "Wright of Two Cities", branch: "Tide", tier: 10, excludes: "the_drowned_warden", desc: "CAPSTONE — the road of the keeper: allies succeed 20% more often and Reputation gains +2. You hold both Vesskars — the one on the maps and the one under the water — in one steady hand. Choosing this closes The Drowned Warden for this life." },
      { id: "the_drowned_warden", name: "The Drowned Warden", branch: "Tide", tier: 10, excludes: "wright_of_two_cities", desc: "CAPSTONE — the road of the deep: +5 to every Power gain and random trouble costs 55% less in total. You stopped distinguishing between the harbor and its mirror some time ago. The mirror has noticed, and approves. Choosing this closes Wright of Two Cities for this life." },
      { id: "flotsam_economics", name: "Flotsam Economics", branch: "Undertow", tier: 4, desc: "You sell goods for 15% more. One harbor's loss is inventory, correctly dried." },
      { id: "the_quiet_channel", name: "The Quiet Channel", branch: "Undertow", tier: 5, desc: "Random trouble costs you 40% less Health and Gold in total. There is a channel through every difficulty, deep enough for exactly one boat: yours." },
      { id: "interest_of_the_deep", name: "Interest of the Deep", branch: "Undertow", tier: 6, desc: "+2 to every Wealth gain. What sinks in Vesskar accrues to whoever can hold their breath longest. You can hold yours very long indeed." },
      { id: "the_muds_generosity", name: "The Mud's Generosity", branch: "Undertow", tier: 7, desc: "+3 gold whenever a deed pays you gold. Low water is your harvest season, and it comes twice a day." },
      { id: "two_harbors_one_purse", name: "Two Harbors, One Purse", branch: "Undertow", tier: 8, desc: "Buying costs 10% less and selling pays 10% more. You trade in both cities at once and arbitrage the difference, which is mostly the truth." },
      { id: "what_sinks_rises", name: "What Sinks, Rises", branch: "Undertow", tier: 9, desc: "+2 to every Power gain and +2 to every Wealth gain. The harbor's whole economy is a held breath. You are the exhale." },
      { id: "the_tides_creditor", name: "The Tide's Creditor", branch: "Undertow", tier: 10, excludes: "the_tides_debtor", desc: "CAPSTONE — the road of credit: +4 to every Wealth gain and +2 gold whenever a deed pays you gold. The tide owes you, formally, and the tide is the one debtor in Vesskar that has never once defaulted. Choosing this closes The Tide's Debtor for this life." },
      { id: "the_tides_debtor", name: "The Tide's Debtor", branch: "Undertow", tier: 10, excludes: "the_tides_creditor", desc: "CAPSTONE — the road of the bargain: +4 to every Power gain and allies succeed 15% more often. You owe the water something enormous, once, and it has agreed to collect in strength instead. Choosing this closes The Tide's Creditor for this life." },
      { id: "tidewright_brawl_4", name: "Slipstone Work", branch: "Brawling", tier: 4, desc: "Close-fight Power counts 32% higher. Footing is a rumor on wet stone; you stopped believing in it years ago, which is why you never fall." },
      { id: "tidewright_brawl_5", name: "The Ferryman's Argument", branch: "Brawling", tier: 5, desc: "Close-fight Power counts 40% higher. A pole, a rope, and the whole weight of the river behind the swing." },
      { id: "tidewright_brawl_6", name: "Low-Water Grappling", branch: "Brawling", tier: 6, desc: "Close-fight Power counts 48% higher. In the mud, at arm's length, everyone is slow except the one who lives there." },
      { id: "tidewright_brawl_7", name: "The Riptide Clinch", branch: "Brawling", tier: 7, desc: "Close-fight Power counts 56% higher. Once you have them, the current does the rest, and the current does not negotiate." },
      { id: "tidewright_brawl_8", name: "What the Water Decides", branch: "Brawling", tier: 8, desc: "Close-fight Power counts 64% higher. Your close fights have a drowning quality that survivors describe carefully, and only once." },
      { id: "tidewright_shot_4", name: "Two Tides", branch: "Marksmanship", tier: 4, desc: "Shot-fight Power counts 32% higher. One tide to judge the distance. One to close it." },
      { id: "tidewright_shot_5", name: "The Long Water", branch: "Marksmanship", tier: 5, desc: "Shot-fight Power counts 40% higher. Across flat water at dawn there is nowhere for a lie to hide, and you shoot like it." },
      { id: "tidewright_shot_6", name: "Harbor's Rifleman", branch: "Marksmanship", tier: 6, desc: "Shot-fight Power counts 48% higher. The Quarter's children set their games by your practice shots. The Quarter is not sentimental. Neither is your grouping." },
      { id: "tidewright_shot_7", name: "One Bell, One Bullet", branch: "Marksmanship", tier: 7, desc: "Shot-fight Power counts 56% higher. Waste is a dry-land luxury. The water taught you economy." },
      { id: "tidewright_shot_8", name: "The Shot the Tide Returns", branch: "Marksmanship", tier: 8, desc: "Shot-fight Power counts 64% higher. Arguments settled by shot end when the water says so. Lately, the water says so through you." },
    ],
  },
  {
    id: "factor",
    name: "The Factor",
    epithet: "The Guild's own arithmetic",
    desc: "You kept books for the Merchant Guild until the books started keeping you. Contracts, credit, and the price of everything are your weapons — and in Vesskar, price is just power that has learned to sit still.",
    backstory:
      "You were the Guild's youngest factor — the one they sent when a negotiation needed to end with everyone smiling and one party ruined. Bartholomew Harrow called your ledgers 'the cleanest fiction on the Row,' and meant it as praise. When the council deadlocked over the seal, the Guild advanced your name the way it advances everything: as an investment. You took the post the way you take everything: at a price, in writing, with witnesses. The harbor thinks it has hired an accountant. The harbor will learn what the Guild already knows — an accountant is just a creditor who has read the whole book.",
    startText: "+30 Gold, +8 Wealth, +3 Reputation",
    start: { gold: 30, wealth: 8, reputation: 3 },
    skills: [
      { id: "clean_books", name: "Clean Books", branch: "Ledgercraft", tier: 1, desc: "+3 Gold skims off every Gold gain. Your books balance, and the balancing itself pays a small commission to the balancer." },
      { id: "factors_eye", name: "Factor's Eye", branch: "Ledgercraft", tier: 2, desc: "Night Market prices are 15% lower for you. You read a price the way other people read a face: for what it's hiding." },
      { id: "the_fine_print", name: "The Fine Print", branch: "Ledgercraft", tier: 3, desc: "+2 to every Wealth gain. Somewhere in every contract is a clause with your name on its benefits. You wrote most of them." },
      { id: "borrowed_weight", name: "Borrowed Weight", branch: "Leverage", tier: 1, desc: "+2 to every Power gain. Other people's money, properly arranged, pushes exactly as hard as your own." },
      { id: "a_name_on_paper", name: "A Name on Paper", branch: "Leverage", tier: 2, desc: "+2 to every Reputation gain. In Vesskar a signature outlives a speech. Yours is on a great deal of paper." },
      { id: "collateral_charm", name: "Collateral Charm", branch: "Leverage", tier: 3, desc: "Allies you send out succeed far more often — everyone they meet discovers, mid-errand, that they owe you something small and would like to owe you nothing." },
      { id: "factor_shot_1", name: "The Auditor's Eye", branch: "Marksmanship", tier: 1, desc: "You audit a fight the way you audit a ledger: for the one line that doesn't belong. In any fight settled by shot — duels, heist violence, the contracts you place — your Power counts 8% higher, and hits you place find their mark more often." },
      { id: "factor_shot_2", name: "First Entry", branch: "Marksmanship", tier: 2, desc: "Shot-fight Power counts 16% higher, and you shoot first: +6 in a duel's reckoning, and in a heist your crew fires before the other side understands the night has changed (+3% strike chance)." },
      { id: "factor_shot_3", name: "The Closing Shot", branch: "Marksmanship", tier: 3, desc: "Shot-fight Power counts 24% higher. Your shots arrive like final notices: expected, itemized, and impossible to appeal." },
      { id: "factor_tough_1", name: "Insured", branch: "Toughness", tier: 1, desc: "Violence costs you 12% less Health — assassins' blades, prison yards, heists gone wrong, wars lost. You are, in every sense that matters here, covered." },
      { id: "factor_tough_2", name: "The Indemnity", branch: "Toughness", tier: 2, desc: "Violence costs you 25% less Health, and you are hard to start on: assassins hesitate (attempts on your life come a quarter less often), a duelist across the circle loses their nerve (−4 to their score), and a house you war on thinks twice (−3 to its strength)." },
      { id: "factor_tough_3", name: "Too Expensive to Kill", branch: "Toughness", tier: 3, desc: "Violence costs you 38% less Health. Your death has been priced by professionals. The quote discourages everyone who reads it." },
      { id: "compound_regard", name: "Compound Regard", branch: "Ledgercraft", tier: 4, desc: "+2 to every Reputation gain. Regard, reinvested, is the only interest the harbor pays in full and on time." },
      { id: "the_second_signature", name: "The Second Signature", branch: "Ledgercraft", tier: 5, desc: "You sell goods for 15% more. Every deal you close has a second, quieter deal inside it, and the second one is yours." },
      { id: "harrows_lesson", name: "Harrow's Lesson", branch: "Ledgercraft", tier: 6, desc: "+2 to every Wealth gain. The old patriarch taught you the only law of the Row: never be the one who needs the deal." },
      { id: "the_guilds_door", name: "The Guild's Door", branch: "Ledgercraft", tier: 7, desc: "Buying costs 10% less again. Doors in the Guildhall have started opening at the sound of your step, which is to say at the sound of money arriving." },
      { id: "a_purse_in_every_port", name: "A Purse in Every Port", branch: "Ledgercraft", tier: 8, desc: "+3 gold whenever a deed pays you gold. Your arrangements pay small rents in harbors you have never personally visited." },
      { id: "the_cleanest_fiction", name: "The Cleanest Fiction", branch: "Ledgercraft", tier: 9, desc: "+2 to every Wealth gain and +2 to every Reputation gain. Your books are so clean that auditors leave them steadier than they arrived. It is a kind of holiness. The Guild charges for it." },
      { id: "the_open_ledger", name: "The Open Ledger", branch: "Ledgercraft", tier: 10, excludes: "the_sealed_ledger", desc: "CAPSTONE — the road of daylight: +4 to every Wealth gain. Your books are open to any soul in Vesskar, and the harbor trusts what it can read. Choosing this closes The Sealed Ledger for this life." },
      { id: "the_sealed_ledger", name: "The Sealed Ledger", branch: "Ledgercraft", tier: 10, excludes: "the_open_ledger", desc: "CAPSTONE — the road of the vault: +5 gold whenever a deed pays you gold. Nobody has ever seen your true book. Two houses have gone to war over guesses about its contents. Choosing this closes The Open Ledger for this life." },
      { id: "other_peoples_money", name: "Other People's Money", branch: "Leverage", tier: 4, desc: "+2 more to every Power gain. Leverage is just strength that has learned to dress well and arrive early." },
      { id: "the_callable_favor", name: "The Callable Favor", branch: "Leverage", tier: 5, desc: "Allies you send out succeed 10% more often. Half the harbor owes you a favor with a date on it, and you keep excellent calendars." },
      { id: "risk_correctly_priced", name: "Risk, Correctly Priced", branch: "Leverage", tier: 6, desc: "Random trouble costs you 40% less Health and Gold in total. You do not avoid risk. You invoice it, in advance, to whoever sent it." },
      { id: "the_margin_call", name: "The Margin Call", branch: "Leverage", tier: 7, desc: "+3 to every Power gain. When you decide a debt has come due, whole rooms rearrange themselves around the decision." },
      { id: "debts_like_weather", name: "Debts Like Weather", branch: "Leverage", tier: 8, desc: "+2 to every Reputation gain and +2 gold whenever a deed pays you gold. What you are owed has become a climate: general, expected, and nobody's fault but the sky's." },
      { id: "the_house_position", name: "The House Position", branch: "Leverage", tier: 9, desc: "+3 more to every Power gain. You have stopped betting on outcomes and started owning the table outcomes happen on." },
      { id: "creditor_of_the_harbor", name: "Creditor of the Harbor", branch: "Leverage", tier: 10, excludes: "partner_of_the_harbor", desc: "CAPSTONE — the road of the creditor: +5 to every Power gain. Every house in Vesskar owes you something, and a city that owes you is a city that answers. Choosing this closes Partner of the Harbor for this life." },
      { id: "partner_of_the_harbor", name: "Partner of the Harbor", branch: "Leverage", tier: 10, excludes: "creditor_of_the_harbor", desc: "CAPSTONE — the road of the partner: allies succeed 20% more often and Reputation gains +2. You converted your leverage into fellowship, and fellowship, compounded, is the stronger instrument. Choosing this closes Creditor of the Harbor for this life." },
      { id: "factor_shot_4", name: "Double Entry", branch: "Marksmanship", tier: 4, desc: "Shot-fight Power counts 32% higher. Every shot is recorded twice: once in the air, once in the outcome." },
      { id: "factor_shot_5", name: "The Long Audit", branch: "Marksmanship", tier: 5, desc: "Shot-fight Power counts 40% higher. Distance is just a discrepancy that hasn't been reconciled yet. You reconcile it." },
      { id: "factor_shot_6", name: "Row Marksman", branch: "Marksmanship", tier: 6, desc: "Shot-fight Power counts 48% higher. The counting-houses keep a chair for you at their range days, and a ledger of your scores that nobody is allowed to total aloud." },
      { id: "factor_shot_7", name: "One Figure, One Shot", branch: "Marksmanship", tier: 7, desc: "Shot-fight Power counts 56% higher. Ammunition is a cost center. You run it the way you run everything: lean." },
      { id: "factor_shot_8", name: "The Final Balance", branch: "Marksmanship", tier: 8, desc: "Shot-fight Power counts 64% higher. When your shot settles an argument, the argument stays settled. Audited. Closed." },
      { id: "factor_tough_4", name: "Actuarial Calm", branch: "Toughness", tier: 4, desc: "Violence costs you 46% less Health. You have seen your own survival curves. They are, professionally speaking, reassuring." },
      { id: "factor_tough_5", name: "The Reserves", branch: "Toughness", tier: 5, desc: "Violence costs you 52% less Health. Like any sound house, you keep reserves nobody knows about — some of them are in your ribs." },
      { id: "factor_tough_6", name: "Limited Liability", branch: "Toughness", tier: 6, desc: "Violence costs you 57% less Health. Harm done to you has a way of landing on paper instead of flesh. The paper is insured too." },
      { id: "factor_tough_7", name: "The Solvent Body", branch: "Toughness", tier: 7, desc: "Violence costs you 61% less Health. You have never once spent more body than the moment was worth. The balance compounds." },
      { id: "factor_tough_8", name: "Unwound and Standing", branch: "Toughness", tier: 8, desc: "Violence costs you 64% less Health. Houses fall in this harbor. Auditors walk out of the rubble, brushing off their coats, asking about the paperwork." },
    ],
  },
  {
    id: "pitfighter",
    name: "The Pitfighter",
    epithet: "The ladder's own argument",
    desc: "You fought in the Pits under the Market Quarter until the ladder ran out of people willing to climb toward you. The harbor respects exactly one language without translation, and you are fluent.",
    backstory:
      "You came up through Nadia Ferro's Pits the honest way: from the bottom rung, in the open, with the grudges taxed and the book burned clean. Forty bouts. The knee that ended Nadia's fighting years nearly ended yours, and the two of you have the same limp on wet days and the same opinion of excuses, which is none. The council gave you the seal because a Warden the whole harbor has watched bleed is a Warden nobody can call a stranger. Your enemies call the appointment a scandal. Your enemies, notably, say it from outside the circle.",
    startText: "+14 Power, +5 Reputation, +10 Gold",
    start: { power: 14, reputation: 5, gold: 10 },
    skills: [
      { id: "circle_craft", name: "Circle Craft", branch: "Pit", tier: 1, desc: "+2 to every Power gain. Everything you know, you learned inside a chalk circle with witnesses." },
      { id: "the_ladders_memory", name: "The Ladder's Memory", branch: "Pit", tier: 2, desc: "+2 to every Reputation gain. The Pits remember every bout ever fought, and so — it turns out — does the whole harbor." },
      { id: "forty_bouts", name: "Forty Bouts", branch: "Pit", tier: 3, desc: "Random trouble costs you 30% less Health and Gold. Trouble, in your experience, is just a bout nobody scheduled." },
      { id: "the_open_grudge", name: "The Open Grudge", branch: "Show", tier: 1, desc: "+2 to every Power gain. You keep your grudges in the open, where Nadia can tax them — and where they make you stronger instead of smaller." },
      { id: "gate_money", name: "Gate Money", branch: "Show", tier: 2, desc: "+3 Gold skims off every Gold gain. A share of every crowd you have ever drawn follows you still, in coin and in credit." },
      { id: "the_crowds_own", name: "The Crowd's Own", branch: "Show", tier: 3, desc: "Allies you send out succeed far more often — half the harbor has bet on you at some point, and people protect their investments." },
      { id: "pitfighter_brawl_1", name: "Pit Work", branch: "Brawling", tier: 1, desc: "Close fighting as the Pits teach it: no wasted step, no second warning. In any close fight — duels, brawls, ambushes, the prison yard — your Power counts 8% higher." },
      { id: "pitfighter_brawl_2", name: "The Honest Disarm", branch: "Brawling", tier: 2, desc: "Close-fight Power counts 16% higher, and weapons come out of hands around you: an assassin's blade has a real chance (1 in 4) of ending the night in yours instead of your ribs — the attempt deals no damage at all." },
      { id: "pitfighter_brawl_3", name: "Circle's End", branch: "Brawling", tier: 3, desc: "Close-fight Power counts 24% higher. Your close fights end the way your bouts did: decisively, and to applause you pretend not to hear." },
      { id: "pitfighter_tough_1", name: "Pit Hide", branch: "Toughness", tier: 1, desc: "Violence costs you 12% less Health — assassins' blades, prison yards, heists gone wrong, wars lost." },
      { id: "pitfighter_tough_2", name: "The Second Bell", branch: "Toughness", tier: 2, desc: "Violence costs you 25% less Health, and you are hard to start on: assassins hesitate (attempts on your life come a quarter less often), a duelist across the circle loses their nerve (−4 to their score), and a house you war on thinks twice (−3 to its strength)." },
      { id: "pitfighter_tough_3", name: "Still Standing", branch: "Toughness", tier: 3, desc: "Violence costs you 38% less Health. It is the whole of your legend, and it has the advantage of being true every single time so far." },
      { id: "scar_arithmetic", name: "Scar Arithmetic", branch: "Pit", tier: 4, desc: "+2 more to every Power gain. Every scar is a sum you have already done; the total frightens people who can't count that high." },
      { id: "the_taxed_grudge", name: "The Taxed Grudge", branch: "Pit", tier: 5, desc: "+3 gold whenever a deed pays you gold. Even your enemies' feelings about you have become a revenue stream. Nadia takes her percentage and approves." },
      { id: "nadias_blessing", name: "Nadia's Blessing", branch: "Pit", tier: 6, desc: "Allies you send out succeed 10% more often. The pit-master's word opens doors that keys and crowbars both failed on." },
      { id: "the_unbowed_bout", name: "The Unbowed Bout", branch: "Pit", tier: 7, desc: "Random trouble costs you 50% less Health and Gold in total. You have been counted out exactly never, and the harbor has stopped offering odds on it." },
      { id: "champion_of_record", name: "Champion of Record", branch: "Pit", tier: 8, desc: "+3 to every Reputation gain. Your name is in the ladder book in the hand that burned the false one. That is the closest thing to scripture the Pits possess." },
      { id: "the_gate_remembers", name: "The Gate Remembers", branch: "Pit", tier: 9, desc: "+3 more to every Power gain. Fighters touch the gate jar for luck before their bouts now. Some of them are touching it because of you." },
      { id: "the_ladder_is_the_ladder", name: "The Ladder Is the Ladder", branch: "Pit", tier: 10, excludes: "the_crowds_champion", desc: "CAPSTONE — the road of the book: +5 to every Power gain. Rank is earned in the open or it is nothing, and you are the proof the harbor keeps citing. Choosing this closes The Crowd's Champion for this life." },
      { id: "the_crowds_champion", name: "The Crowd's Champion", branch: "Pit", tier: 10, excludes: "the_ladder_is_the_ladder", desc: "CAPSTONE — the road of the roar: allies succeed 20% more often and Reputation gains +2. The harbor does not follow your orders. It follows YOU, which is faster. Choosing this closes The Ladder Is the Ladder for this life." },
      { id: "working_the_gate", name: "Working the Gate", branch: "Show", tier: 4, desc: "+2 to every Reputation gain. You learned early that a fight begins at the gate, in what the crowd has been told to expect." },
      { id: "the_rivalry_racket", name: "The Rivalry Racket", branch: "Show", tier: 5, desc: "You sell goods for 15% more. A good rivalry is a product; you have been both manufacturer and brand." },
      { id: "played_to_the_railing", name: "Played to the Railing", branch: "Show", tier: 6, desc: "+2 to every Wealth gain. Even your losses in the circle paid like wins, because you understood what the crowd was actually buying." },
      { id: "the_grudge_gate", name: "The Grudge Gate", branch: "Show", tier: 7, desc: "+3 gold whenever a deed pays you gold. People pay extra to watch two fighters who mean it. You have always meant it." },
      { id: "a_name_in_chalk", name: "A Name in Chalk", branch: "Show", tier: 8, desc: "+2 more to every Power gain and +2 to every Reputation gain. Chalk washes off. Somehow yours never has." },
      { id: "the_whole_harbors_second", name: "The Whole Harbor's Second", branch: "Show", tier: 9, desc: "Allies you send out succeed 10% more often. In your corner, metaphorically, stands everyone who ever won money on you — a numerous and motivated army." },
      { id: "the_show_goes_on", name: "The Show Goes On", branch: "Show", tier: 10, excludes: "the_quiet_champion", desc: "CAPSTONE — the road of the spectacle: +4 to every Wealth gain and +3 gold whenever a deed pays you gold. Your life has become the harbor's favorite entertainment, and entertainment is the one tax nobody resents. Choosing this closes The Quiet Champion for this life." },
      { id: "the_quiet_champion", name: "The Quiet Champion", branch: "Show", tier: 10, excludes: "the_show_goes_on", desc: "CAPSTONE — the road of the example: allies succeed 15% more often and healing goods restore +10 more Health. You stopped performing years ago. The young fighters copy you anyway — the stance, the patience, the mercy after. Choosing this closes The Show Goes On for this life." },
      { id: "pitfighter_brawl_4", name: "The Taxed Clinch", branch: "Brawling", tier: 4, desc: "Close-fight Power counts 32% higher. In the clinch, everything is permitted that the book doesn't forbid, and you have read the book the way lawyers read contracts." },
      { id: "pitfighter_brawl_5", name: "Railing Work", branch: "Brawling", tier: 5, desc: "Close-fight Power counts 40% higher. Walls, rails, posts — the circle taught you that the room itself is a second pair of hands." },
      { id: "pitfighter_brawl_6", name: "The Champion's Grip", branch: "Brawling", tier: 6, desc: "Close-fight Power counts 48% higher. Once your hand closes, the bout is a formality the crowd stays to watch out of respect." },
      { id: "pitfighter_brawl_7", name: "Short Odds", branch: "Brawling", tier: 7, desc: "Close-fight Power counts 56% higher. Your fights have started ending before the latecomers find their seats." },
      { id: "pitfighter_brawl_8", name: "The Book's Verdict", branch: "Brawling", tier: 8, desc: "Close-fight Power counts 64% higher. At arm's length, the ladder book might as well be a court record: your name, their name, the result." },
      { id: "pitfighter_tough_4", name: "The Jar of Ashes", branch: "Toughness", tier: 4, desc: "Violence costs you 46% less Health. You touch the gate jar before hard days, like everyone who learned the Pits' religion from the inside." },
      { id: "pitfighter_tough_5", name: "Wet-Day Limp", branch: "Toughness", tier: 5, desc: "Violence costs you 52% less Health. The knee aches on wet days. It has never once been consulted about whether you continue." },
      { id: "pitfighter_tough_6", name: "Bell-Jar Hide", branch: "Toughness", tier: 6, desc: "Violence costs you 57% less Health. Forty bouts of seasoning, cured in salt air and other people's best efforts." },
      { id: "pitfighter_tough_7", name: "The Counted Never", branch: "Toughness", tier: 7, desc: "Violence costs you 61% less Health. Referees have begun counts on you out of professional habit and stopped them out of professional embarrassment." },
      { id: "pitfighter_tough_8", name: "The Legend's Posture", branch: "Toughness", tier: 8, desc: "Violence costs you 64% less Health. It is not that harm cannot reach you. It is that harm has read your record and does the arithmetic first." },
    ],
  },
  {
    id: "bellringer",
    name: "The Bellringer",
    epithet: "The voice above the harbor",
    desc: "You kept the Great Bell's ropes for the Temple — the hours, the alarms, the tolling for the drowned. Every soul in Vesskar has lived their whole life inside the sound of your work.",
    backstory:
      "Odessa Rill taught you the ropes the winter your voice broke, and you have rung the harbor's hours ever since: dawn over the crane rows, the storm bell, the slow tolling when the ferry comes home with one passenger too few. A bellringer hears everything — the tower is the best listening post in Vesskar, and the Temple has always known it. When the council needed a Warden the whole city already trusted with its time, its grief, and its warnings, the Temple offered you the way a bell offers sound: without argument, and impossible to ignore. You still ring the dawn yourself, when you can. Some habits are load-bearing.",
    startText: "+10 Reputation, +8 Karma, +4 Power",
    start: { reputation: 10, karma: 8, power: 4 },
    skills: [
      { id: "the_hours_keeper", name: "The Hours' Keeper", branch: "Toll", tier: 1, desc: "+2 to every Reputation gain. The harbor sets its clocks by you, in the literal sense first and every other sense after." },
      { id: "the_listening_tower", name: "The Listening Tower", branch: "Toll", tier: 2, desc: "+2 to every Power gain. From the tower you hear the city whole — and a Warden who hears everything is very hard to surprise." },
      { id: "tolling_for_the_drowned", name: "Tolling for the Drowned", branch: "Toll", tier: 3, desc: "+2 to every Karma gain. You have rung for every soul the harbor lost, by name, whether the harbor paid or not. The harbor knows. The harbor remembers who rings." },
      { id: "the_ropes_silence", name: "The Rope's Silence", branch: "Silence", tier: 1, desc: "Random trouble costs you 30% less Health and Gold. You know the other discipline of the tower: the bell that is not rung, and when that says more." },
      { id: "the_muffled_peal", name: "The Muffled Peal", branch: "Silence", tier: 2, desc: "+3 Gold skims off every Gold gain. Funerals, warnings, and quiet arrangements all pass through the tower, and gratitude in Vesskar is a currency." },
      { id: "between_the_strokes", name: "Between the Strokes", branch: "Silence", tier: 3, desc: "Allies you send out succeed far more often — you taught them the bellringer's first lesson: the message is in the timing." },
      { id: "bellringer_brawl_1", name: "Rope Work", branch: "Brawling", tier: 1, desc: "Close fighting learned hauling a ton of bronze on hemp rope: grip, leverage, and no wasted motion. In any close fight — duels, brawls, ambushes, the prison yard — your Power counts 8% higher." },
      { id: "bellringer_brawl_2", name: "The Clapper's Answer", branch: "Brawling", tier: 2, desc: "Close-fight Power counts 16% higher, and weapons leave hands around you: an assassin's blade has a real chance (1 in 4) of ending the night ringing on the stones instead of in your ribs — the attempt deals no damage at all." },
      { id: "bellringer_brawl_3", name: "Full Peal", branch: "Brawling", tier: 3, desc: "Close-fight Power counts 24% higher. When you commit, you commit the way the bell does: entirely, and everyone hears it." },
      { id: "bellringer_tough_1", name: "Bronze Shoulders", branch: "Toughness", tier: 1, desc: "Violence costs you 12% less Health — assassins' blades, prison yards, heists gone wrong, wars lost." },
      { id: "bellringer_tough_2", name: "The Stood Toll", branch: "Toughness", tier: 2, desc: "Violence costs you 25% less Health, and you are hard to start on: assassins hesitate (attempts on your life come a quarter less often), a duelist across the circle loses their nerve (−4 to their score), and a house you war on thinks twice (−3 to its strength)." },
      { id: "bellringer_tough_3", name: "Cast and Standing", branch: "Toughness", tier: 3, desc: "Violence costs you 38% less Health. The Great Bell has been struck ten thousand times and is, the founders would like you to know, fine." },
      { id: "the_whole_citys_hearing", name: "The Whole City's Hearing", branch: "Toll", tier: 4, desc: "+2 more to every Reputation gain. Your smallest acts ring further than other people's proclamations. It is a question of placement, and you have the tower." },
      { id: "the_storm_bell", name: "The Storm Bell", branch: "Toll", tier: 5, desc: "+3 to every Power gain. When you decide the harbor must move, you do not argue with it. You inform it, in bronze, at volume." },
      { id: "odessas_trust", name: "Odessa's Trust", branch: "Toll", tier: 6, desc: "Allies you send out succeed 10% more often. The Keeper of the Bell vouches for your timing, and her vouching is a harbor institution." },
      { id: "the_funeral_standard", name: "The Funeral Standard", branch: "Toll", tier: 7, desc: "Healing goods restore +15 more Health. You have tolled for enough of the harbor's dead to have developed strong professional opinions about joining them." },
      { id: "a_sound_like_a_roof", name: "A Sound Like a Roof", branch: "Toll", tier: 8, desc: "Random trouble costs you 55% less Health and Gold in total. Under your bell, the city feels covered; trouble, somehow, feels rained on." },
      { id: "the_named_hours", name: "The Named Hours", branch: "Toll", tier: 9, desc: "+3 to every Reputation gain and +2 to every Karma gain. People have started naming hours of their lives after things you did in them. You pretend this is normal. It is not. It is better." },
      { id: "keeper_of_the_hours", name: "Keeper of the Hours", branch: "Toll", tier: 10, excludes: "the_last_toll", desc: "CAPSTONE — the road of the keeper: allies succeed 20% more often and Reputation gains +2. The harbor's time is yours to keep, and you keep it for everyone, which is why everyone keeps it for you. Choosing this closes The Last Toll for this life." },
      { id: "the_last_toll", name: "The Last Toll", branch: "Toll", tier: 10, excludes: "keeper_of_the_hours", desc: "CAPSTONE — the road of the warning: +5 to every Power gain. There is one stroke of the bell the harbor has never heard — the one rung for the city itself. Everyone knows you would know when. Choosing this closes Keeper of the Hours for this life." },
      { id: "the_unrung_warning", name: "The Unrung Warning", branch: "Silence", tier: 4, desc: "+2 more to every Power gain. Half your authority is the disaster the harbor believes you chose not to announce. You have never confirmed which half." },
      { id: "velvet_on_the_clapper", name: "Velvet on the Clapper", branch: "Silence", tier: 5, desc: "You sell goods for 15% more. You negotiate the way you muffle a bell for a funeral: softly, precisely, and with total control of the effect." },
      { id: "the_towers_confidences", name: "The Tower's Confidences", branch: "Silence", tier: 6, desc: "+2 to every Wealth gain. What is whispered in a bell tower stays in the bell tower, and gratitude for kept silence is the harbor's most reliable annuity." },
      { id: "the_quiet_arrangement", name: "The Quiet Arrangement", branch: "Silence", tier: 7, desc: "+3 gold whenever a deed pays you gold. Some payments are for the ringing. The better ones are for the not-ringing, and they arrive without invoices." },
      { id: "listening_as_a_trade", name: "Listening as a Trade", branch: "Silence", tier: 8, desc: "Buying costs 10% less. You hear a price's true weight the way you hear a cracked bell: instantly, and with professional sorrow." },
      { id: "the_held_breath", name: "The Held Breath", branch: "Silence", tier: 9, desc: "+2 to every Power gain and +2 to every Reputation gain. The whole harbor, you have learned, is always listening for the bell. A person who controls the listening controls the harbor." },
      { id: "the_silence_keeper", name: "The Silence Keeper", branch: "Silence", tier: 10, excludes: "the_voice_of_bronze", desc: "CAPSTONE — the road of the vault: +5 gold whenever a deed pays you gold. The tower's silences are yours, itemized nowhere, honored everywhere. Choosing this closes The Voice of Bronze for this life." },
      { id: "the_voice_of_bronze", name: "The Voice of Bronze", branch: "Silence", tier: 10, excludes: "the_silence_keeper", desc: "CAPSTONE — the road of the voice: +4 to every Wealth gain and +2 to every Reputation gain. When you finally speak at full volume, the harbor discovers it has been waiting its whole life to be told. Choosing this closes The Silence Keeper for this life." },
      { id: "bellringer_brawl_4", name: "The Belfry Clinch", branch: "Brawling", tier: 4, desc: "Close-fight Power counts 32% higher. Stairs, ropes, and a drop the other person keeps remembering at the wrong moment." },
      { id: "bellringer_brawl_5", name: "Changes Ringing", branch: "Brawling", tier: 5, desc: "Close-fight Power counts 40% higher. Your combinations come in changes — every sequence complete, no bell struck twice in a row, exactly like the ringing. Exactly like the ringing." },
      { id: "bellringer_brawl_6", name: "The Ringer's Grip", branch: "Brawling", tier: 6, desc: "Close-fight Power counts 48% higher. Thirty years of rope have made your hands into harbor infrastructure: fixed, load-bearing, and not open to negotiation." },
      { id: "bellringer_brawl_7", name: "Striking Time", branch: "Brawling", tier: 7, desc: "Close-fight Power counts 56% higher. Your fights end on the stroke, as if scheduled. In a sense they were. You do the schedule." },
      { id: "bellringer_brawl_8", name: "The Peal's Verdict", branch: "Brawling", tier: 8, desc: "Close-fight Power counts 64% higher. At arm's length there is no appeal left in the city, only the echo." },
      { id: "bellringer_tough_4", name: "The Founder's Frame", branch: "Toughness", tier: 4, desc: "Violence costs you 46% less Health. Built like the tower: to be struck daily for centuries and call it a function." },
      { id: "bellringer_tough_5", name: "Weathered Bronze", branch: "Toughness", tier: 5, desc: "Violence costs you 52% less Health. Storm, salt, and other people's worst days have all taken their turn at you. The patina is magnificent." },
      { id: "bellringer_tough_6", name: "The Tolled Never", branch: "Toughness", tier: 6, desc: "Violence costs you 57% less Health. You have rung the bell for the harbor's dead for years. The harbor's dead, the Temple insists, have begun returning the courtesy." },
      { id: "bellringer_tough_7", name: "Standing at the Stroke", branch: "Toughness", tier: 7, desc: "Violence costs you 61% less Health. Ringers do not flinch at the stroke. Ringers ARE the stroke." },
      { id: "bellringer_tough_8", name: "The Unbroken Peal", branch: "Toughness", tier: 8, desc: "Violence costs you 64% less Health. Cracked bells are melted down in this harbor. Nobody has ever suggested it about you, even as a joke. Especially not as a joke." },
    ],
  },
  {
    id: "wreckdiver",
    name: "The Wreckdiver",
    epithet: "The harbor's deep hand",
    desc: "You dive the harbor's wrecks on a held breath — salvage, drowned cargo, and the things the tide took that somebody wants back. You have seen the drowned city from inside its streets.",
    backstory:
      "The harbor mouth is a graveyard of ships, and you are its gardener. You learned the wrecks the way Mirela Quist learned the tides — from family, in cold water, before anyone thought to ask whether a child should. Guild insurers pay you to recover what they have already written off; families pay you to recover what no insurer would touch; and once, memorably, the Pale Ledger paid you in full, in advance, to recover a strongbox and never, under any circumstances, open it. You didn't. You think about it weekly. The council chose you for the seal because you are the only living soul who has walked the drowned city's streets and come back up — and because everything Vesskar is built on is down there, in the dark, in the cold, waiting for somebody's hand.",
    startText: "+20 Gold, +8 Power, +3 Wealth",
    start: { gold: 20, power: 8, wealth: 3 },
    skills: [
      { id: "the_divers_breath", name: "The Held Breath", branch: "Salvage", tier: 1, desc: "+2 to every Power gain. You do your best work where nobody else can breathe, and it has changed how you do everything else too." },
      { id: "wreck_sense", name: "Wreck Sense", branch: "Salvage", tier: 2, desc: "+3 Gold skims off every Gold gain. You can price a drowned cargo hold from the surface, by the way the water moves over it." },
      { id: "the_insurers_friend", name: "The Insurer's Friend", branch: "Salvage", tier: 3, desc: "+2 to every Wealth gain. The Guild's underwriters keep your name in a special column: the one that turns losses into recoveries." },
      { id: "what_the_dark_holds", name: "What the Dark Holds", branch: "Deep", tier: 1, desc: "Random trouble costs you 30% less Health and Gold. Trouble, like everything else in Vesskar, looks different from underneath — and smaller." },
      { id: "the_cold_discipline", name: "The Cold Discipline", branch: "Deep", tier: 2, desc: "Healing goods restore +15 more Health. You have warmed your own blood back from the edge more times than any physician in the harbor. Your body takes instruction well now." },
      { id: "the_drowned_streets", name: "The Drowned Streets", branch: "Deep", tier: 3, desc: "Allies you send out succeed far more often — you brief them the way you brief a dive: the route down, the route back, and what to drop if it goes wrong." },
      { id: "wreckdiver_brawl_1", name: "Harbor-Bottom Work", branch: "Brawling", tier: 1, desc: "Close fighting learned in flooded holds where footing is a rumor. In any close fight — duels, brawls, ambushes, the prison yard — your Power counts 8% higher." },
      { id: "wreckdiver_brawl_2", name: "The Salvage Disarm", branch: "Brawling", tier: 2, desc: "Close-fight Power counts 16% higher, and weapons leave hands around you: an assassin's blade has a real chance (1 in 4) of ending the night on the harbor floor instead of in your ribs — the attempt deals no damage at all." },
      { id: "wreckdiver_brawl_3", name: "Pressure Work", branch: "Brawling", tier: 3, desc: "Close-fight Power counts 24% higher. Your fights have the quality of depth itself: quiet, total, and very hard to argue with." },
      { id: "wreckdiver_shot_1", name: "A Diver's Eye", branch: "Marksmanship", tier: 1, desc: "Years of judging distance through murk made your eye honest in any medium. In any fight settled by shot — duels, heist violence, the contracts you place — your Power counts 8% higher, and hits you place find their mark more often." },
      { id: "wreckdiver_shot_2", name: "First to Surface", branch: "Marksmanship", tier: 2, desc: "Shot-fight Power counts 16% higher, and you shoot first: +6 in a duel's reckoning, and in a heist your crew fires before the other side understands the night has changed (+3% strike chance)." },
      { id: "wreckdiver_shot_3", name: "The Sunken Deadeye", branch: "Marksmanship", tier: 3, desc: "Shot-fight Power counts 24% higher. You once shot a marker buoy's lamp out from a rolling boat at dusk, to win a bet about light. The harbor still tells it with the distances growing." },
      { id: "the_manifest_remembered", name: "The Manifest Remembered", branch: "Salvage", tier: 4, desc: "+2 to every Reputation gain. You remember every manifest you ever recovered, and the harbor has learned that its lost things are only lost until you go down." },
      { id: "strongbox_diplomacy", name: "Strongbox Diplomacy", branch: "Salvage", tier: 5, desc: "+2 more to every Power gain. Half the powerful people in Vesskar have a box at the bottom of the harbor. You are the only road back to all of them." },
      { id: "the_raised_cargo", name: "The Raised Cargo", branch: "Salvage", tier: 6, desc: "+3 gold whenever a deed pays you gold. What you raise pays twice: the recovery fee, and the gratitude of everyone who had written it off." },
      { id: "the_families_friend", name: "The Families' Friend", branch: "Salvage", tier: 7, desc: "Allies you send out succeed 10% more often. There is no house in the Drowned Quarter — and few above it — that does not owe you something brought up from the water." },
      { id: "the_unopened_box", name: "The Unopened Box", branch: "Salvage", tier: 8, desc: "+2 to every Wealth gain and +2 to every Power gain. Your discretion about one particular strongbox has appreciated like harborfront property. Some assets are just secrets that behave." },
      { id: "gardener_of_the_graveyard", name: "Gardener of the Graveyard", branch: "Salvage", tier: 9, desc: "+3 to every Wealth gain. The wrecks yield on your schedule now: a little every season, forever, like an orchard that happens to be drowned." },
      { id: "the_harbors_salvager", name: "The Harbor's Salvager", branch: "Salvage", tier: 10, excludes: "the_keeper_below", desc: "CAPSTONE — the road of recovery: +4 to every Wealth gain and +3 gold whenever a deed pays you gold. Nothing the harbor loses is lost while you are breathing — and you breathe, professionally, better than anyone. Choosing this closes The Keeper Below for this life." },
      { id: "the_keeper_below", name: "The Keeper Below", branch: "Salvage", tier: 10, excludes: "the_harbors_salvager", desc: "CAPSTONE — the road of the deep vault: +5 to every Power gain. What the harbor most fears losing, it now formally entrusts to the dark — and the dark, in this arrangement, is you. Choosing this closes The Harbor's Salvager for this life." },
      { id: "the_long_dive", name: "The Long Dive", branch: "Deep", tier: 4, desc: "Random trouble costs you 40% less Health and Gold in total. You have been deeper in worse. Everything on the surface since has felt, frankly, shallow." },
      { id: "the_colds_curriculum", name: "The Cold's Curriculum", branch: "Deep", tier: 5, desc: "Healing goods restore +15 more Health. Cold water is the harbor's strictest teacher, and you graduated years ago." },
      { id: "what_pressure_teaches", name: "What Pressure Teaches", branch: "Deep", tier: 6, desc: "+2 more to every Power gain. At depth, hesitation is a physical force. You unlearned it where it could kill you, and the lesson holds at sea level." },
      { id: "the_mirror_city", name: "The Mirror City", branch: "Deep", tier: 7, desc: "+2 to every Reputation gain. You have walked the drowned Vesskar street by street. People who have heard you describe it treat you the way they treat weather prophets: half skepticism, half awe, all attention." },
      { id: "the_bottoms_patience", name: "The Bottom's Patience", branch: "Deep", tier: 8, desc: "Random trouble costs you 55% less Health and Gold in total. On the harbor floor, nothing hurries and nothing panics. You brought some of it back up with you, permanently." },
      { id: "the_deep_keeps_its_own", name: "The Deep Keeps Its Own", branch: "Deep", tier: 9, desc: "+2 to every Power gain and allies succeed 10% more often. Your people go down — into water, into trouble, into the dark — with the calm of a crew that trusts its diver." },
      { id: "the_drowned_warden_diver", name: "The Warden Below", branch: "Deep", tier: 10, excludes: "the_surface_warden", desc: "CAPSTONE — the road of the deep: +4 to every Power gain and random trouble costs 60% less in total. There are two Vesskars, and you are the only Warden who has ever held office in both. Choosing this closes The Surface Warden for this life." },
      { id: "the_surface_warden", name: "The Surface Warden", branch: "Deep", tier: 10, excludes: "the_drowned_warden_diver", desc: "CAPSTONE — the road of the light: allies succeed 20% more often and healing goods restore +10 more Health. You came back up for good, and you brought the whole harbor's lost things — and lost people — with you, one dive at a time. Choosing this closes The Warden Below for this life." },
      { id: "wreckdiver_brawl_4", name: "The Flooded Clinch", branch: "Brawling", tier: 4, desc: "Close-fight Power counts 32% higher. In the clinch you fight like water in a hold: everywhere at once, and rising." },
      { id: "wreckdiver_brawl_5", name: "Hold Work", branch: "Brawling", tier: 5, desc: "Close-fight Power counts 40% higher. Bulkheads, ladders, cargo nets — enclosed spaces are your native ground, and it shows." },
      { id: "wreckdiver_brawl_6", name: "The Diver's Grip", branch: "Brawling", tier: 6, desc: "Close-fight Power counts 48% higher. A grip trained on barnacled iron in the dark does not slip. It does not slip." },
      { id: "wreckdiver_brawl_7", name: "Silent Water Work", branch: "Brawling", tier: 7, desc: "Close-fight Power counts 56% higher. Your fights make the sounds fights make underwater: fewer, duller, final." },
      { id: "wreckdiver_brawl_8", name: "The Bottom's Verdict", branch: "Brawling", tier: 8, desc: "Close-fight Power counts 64% higher. At arm's length, the harbor floor itself seems to hold your opponent's ankles. Survivors decline to explain further." },
      { id: "wreckdiver_shot_4", name: "Two Mediums", branch: "Marksmanship", tier: 4, desc: "Shot-fight Power counts 32% higher. One eye learned in air, one in water. Neither is fooled by either." },
      { id: "wreckdiver_shot_5", name: "The Surface Shot", branch: "Marksmanship", tier: 5, desc: "Shot-fight Power counts 40% higher. You shoot the way you surface: once, decisively, exactly where you meant to be." },
      { id: "wreckdiver_shot_6", name: "Harbor's Deep Marksman", branch: "Marksmanship", tier: 6, desc: "Shot-fight Power counts 48% higher. The insurers keep a private book of your shots, the way they keep a book of storms: as forces of nature with paperwork." },
      { id: "wreckdiver_shot_7", name: "One Breath, One Shot", branch: "Marksmanship", tier: 7, desc: "Shot-fight Power counts 56% higher. A diver's whole economy is one breath, perfectly spent. Your shooting has the same religion." },
      { id: "wreckdiver_shot_8", name: "The Shot From the Deep", branch: "Marksmanship", tier: 8, desc: "Shot-fight Power counts 64% higher. Arguments settled by shot end when you speak. The harbor has started listening for it the way it listens for the bell." },
    ],
  },
];

export function classById(id: string | null): ClassDef | undefined {
  return CLASSES.find((c) => c.id === id);
}

// ---------------- Pasts: who you were before the seal ----------------
// Class is the skill side of a Warden. The past is the identity side —
// the life the harbor already knows about, and judges you by. People
// react to it: in the story's opening beats, in an old-life event that
// comes calling mid-run, and in everything the freeform engine hears.

export interface PastDef {
  id: string;
  name: string;
  epithet: string;
  desc: string;
  startText: string;
  start: Effects;
  /** The paragraph the harbor adds to your arrival, because it knows. */
  arrivalLine: string;
}

export const PASTS: PastDef[] = [
  {
    id: "ex_smuggler",
    name: "Ex-Smuggler",
    epithet: "The one who ran the dark water",
    desc: "You carried unlit cargo past the Watch for years before the council, in its wisdom or its desperation, handed you the seal. Half the harbor has eaten because of your runs. The other half was paid to catch you.",
    startText: "+10 Gold, Mara +10, Kasper +8, Isolde −5, the Watch cools",
    start: { gold: 10, npcs: { mara: 10, kasper: 8, isolde: -5 }, factions: { watch: -5 } },
    arrivalLine:
      "A murmur runs the dock rows as you take the seal — half fond, half disbelieving. The new Warden ran the dark water for years, unlit and uncaught. Mara Quill, somewhere in the crowd, is laughing like it's the best joke the harbor ever told. Commander Brandt's face suggests she does not share the joke.",
  },
  {
    id: "disgraced_watch",
    name: "Disgraced Watch",
    epithet: "The one the Watch let go",
    desc: "You wore the lantern once — until the night you were drummed out of the Watch house in front of your own patrol, for a thing the harbor still argues about. The council calls your appointment 'a second chance.' Isolde Brandt calls it something else, in private.",
    startText: "+4 Power, Yara +6, Isolde −10, the Watch stands a little taller",
    start: { power: 4, npcs: { yara: 6, isolde: -10 }, factions: { watch: 5 } },
    arrivalLine:
      "The Watch lanterns in the square burn very straight and still as you take the seal. You wore that uniform once — until the night they drummed you out of the Watch house in front of your own patrol. Yara Flint watches you with something complicated. Commander Brandt watches you with something simple.",
  },
  {
    id: "runaway_debtor",
    name: "Runaway Debtor",
    epithet: "The one the Ledger still lists",
    desc: "You know the Pale Ledger from the inside of its book: a debt taken young, run from ever since, growing teeth in the dark. The council doesn't know. Vex Halloran does — Vex Halloran always did. It's why he isn't worried.",
    startText: "Pip +6 (hunger knows hunger), Corin +4, Vex −10, the Ledger's standing sours",
    start: { npcs: { pip: 6, corin: 4, vex: -10 }, factions: { ledger: -5 } },
    arrivalLine:
      "In the counting-house with no sign, a clerk turns a page in a pale book and underlines a name that just took the harbor's seal. You ran from that debt for years. Debts in Vesskar are patient in a way people never are — and yours has just been handed the best address in the city to come home to.",
  },
  {
    id: "guild_clerk",
    name: "Guild Clerk",
    epithet: "The one who kept the books",
    desc: "You were raised in a counting-house and trained in the Guild's own hand — you know what every signature in Vesskar is worth, because you used to price them. Sella Vane taught you herself. She has opinions about what you've become.",
    startText: "+5 Wealth, Sella +10, the Guild warms, Kasper −5",
    start: { wealth: 5, npcs: { sella: 10, kasper: -5 }, factions: { guild: 5 } },
    arrivalLine:
      "Sella Vane applauds politely from the Guild steps — you were her clerk once, trained in the Guild's own hand, and there is no one in this square whose signature she taught you to price that isn't doing arithmetic about yours right now. Kasper Venn, watching from the market side, looks like a man whose best fence just became the law.",
  },
];

export function pastById(id: string | null): PastDef | undefined {
  return PASTS.find((p) => p.id === id);
}

export function skillById(cls: ClassDef | undefined, skillId: string): SkillDef | undefined {
  return cls?.skills.find((s) => s.id === skillId);
}

/** Everything the player's class, skills, and gear quietly do for them. */
export interface Modifiers {
  powerGain: number;
  karmaGain: number;
  repGain: number;
  wealthGain: number;
  goldGain: number;
  shopDiscount: number; // 0..0.5 fraction off buy prices
  sellBonus: number; // fraction added to sell prices
  eventLossCut: number; // fraction of event health/gold losses ignored (best single source; deep Guard/Night/Steel tiers reach 0.65)
  healBonus: number;
  allyBonus: number; // added to ally mission success chance 0..1
}

export function modifiers(s: GameState): Modifiers {
  const m: Modifiers = {
    powerGain: 0,
    karmaGain: 0,
    repGain: 0,
    wealthGain: 0,
    goldGain: 0,
    shopDiscount: 0,
    sellBonus: 0,
    eventLossCut: 0,
    healBonus: 0,
    allyBonus: 0,
  };
  const has = (id: string) => s.skills.includes(id);
  // Round thirty: the deep tiers (4–10 of the authored branches) pay
  // through this table — every number here is the number its skill
  // description prints, no hidden arithmetic. eventLossCut stays a
  // "best single source" field, exactly as tiers 1–3 treat it.
  const DEEP: Record<string, Partial<Modifiers>> = {
    harbors_weight: { powerGain: 2 },
    orders_like_weather: { repGain: 2 },
    the_long_arm: { allyBonus: 0.1 },
    second_harbor: { powerGain: 3 },
    what_fear_teaches: { eventLossCut: 0.55 },
    the_name_alone: { powerGain: 2, repGain: 3 },
    open_hand_of_iron: { allyBonus: 0.2, repGain: 2 },
    closed_fist: { powerGain: 5 },
    plank_and_nail: { healBonus: 10 },
    roofbeam_temper: { eventLossCut: 0.55 },
    surgeons_debtor: { healBonus: 15 },
    a_house_that_keeps: { goldGain: 2 },
    harbor_wall: { eventLossCut: 0.6 },
    old_soldiers_sleep: { healBonus: 20 },
    house_that_shelters: { allyBonus: 0.15, healBonus: 10 },
    house_that_endures: { eventLossCut: 0.65, powerGain: 2 },
    second_shadow: { eventLossCut: 0.4 },
    unmanifested: { goldGain: 3 },
    the_fleet_provides: { allyBonus: 0.1 },
    ballast_and_prayer: { eventLossCut: 0.5 },
    harbor_ghost: { repGain: 2 },
    what_the_tide_owes: { goldGain: 4, sellBonus: 0.1 },
    the_fleets_own: { allyBonus: 0.2 },
    perfect_absence: { eventLossCut: 0.6, goldGain: 3 },
    harbor_arithmetic: { shopDiscount: 0.1 },
    the_second_ledger: { sellBonus: 0.15 },
    credits_weather: { wealthGain: 2 },
    fens_respect: { shopDiscount: 0.1 },
    money_that_works_nights: { goldGain: 3 },
    counting_house_ear: { repGain: 2, sellBonus: 0.1 },
    the_open_vault: { wealthGain: 4 },
    the_buried_vault: { goldGain: 5 },
    practiced_mercy: { karmaGain: 2 },
    a_voice_like_a_door: { repGain: 2 },
    the_confession_ear: { allyBonus: 0.1 },
    words_that_stay_bought: { goldGain: 2 },
    the_harbors_confessor: { karmaGain: 3 },
    every_room_warmer: { repGain: 3 },
    the_beloved_advocate: { allyBonus: 0.2, karmaGain: 2 },
    the_silver_knife: { powerGain: 4, repGain: 2 },
    weather_reader: { repGain: 2 },
    the_squares_pulse: { shopDiscount: 0.05 },
    names_in_advance: { powerGain: 2 },
    the_bell_voice: { repGain: 3 },
    what_squares_remember: { karmaGain: 2 },
    the_citys_ear: { allyBonus: 0.1, repGain: 2 },
    name_in_lights_lit: { repGain: 5 },
    voice_behind_the_curtain: { powerGain: 3, goldGain: 3 },
    the_night_round: { healBonus: 15 },
    hands_that_explain: { karmaGain: 2 },
    the_fever_ledger: { healBonus: 15 },
    mercys_interest: { wealthGain: 2 },
    quiet_ward_angel: { allyBonus: 0.1, healBonus: 10 },
    what_mending_teaches: { powerGain: 2 },
    the_harbors_own_saint: { karmaGain: 4, healBonus: 15 },
    the_necessary_cruelty: { powerGain: 4, healBonus: 10 },
    the_packed_kit: { eventLossCut: 0.4 },
    steadier_still: { healBonus: 15 },
    the_remedy_network: { sellBonus: 0.15 },
    a_nerve_of_wire: { powerGain: 3 },
    the_walking_hospital: { healBonus: 20, eventLossCut: 0.5 },
    what_the_body_owes: { goldGain: 3 },
    // Round thirty-three: the five new classes' deep tiers (4–10 of
    // their authored branches), paying exactly what their skill
    // descriptions print, like every other deep tier in this table.
    ebb_and_argument: { repGain: 2 },
    the_second_shore: { powerGain: 2 },
    borrowed_moons: { allyBonus: 0.1 },
    the_undertows_patience: { eventLossCut: 0.5 },
    harbor_in_both_hands: { powerGain: 2, repGain: 2 },
    the_tide_keeps_books: { goldGain: 3, wealthGain: 2 },
    wright_of_two_cities: { allyBonus: 0.2, repGain: 2 },
    the_drowned_warden: { powerGain: 5, eventLossCut: 0.55 },
    flotsam_economics: { sellBonus: 0.15 },
    the_quiet_channel: { eventLossCut: 0.4 },
    interest_of_the_deep: { wealthGain: 2 },
    the_muds_generosity: { goldGain: 3 },
    two_harbors_one_purse: { shopDiscount: 0.1, sellBonus: 0.1 },
    what_sinks_rises: { powerGain: 2, wealthGain: 2 },
    the_tides_creditor: { wealthGain: 4, goldGain: 2 },
    the_tides_debtor: { powerGain: 4, allyBonus: 0.15 },
    compound_regard: { repGain: 2 },
    the_second_signature: { sellBonus: 0.15 },
    harrows_lesson: { wealthGain: 2 },
    the_guilds_door: { shopDiscount: 0.1 },
    a_purse_in_every_port: { goldGain: 3 },
    the_cleanest_fiction: { wealthGain: 2, repGain: 2 },
    the_open_ledger: { wealthGain: 4 },
    the_sealed_ledger: { goldGain: 5 },
    other_peoples_money: { powerGain: 2 },
    the_callable_favor: { allyBonus: 0.1 },
    risk_correctly_priced: { eventLossCut: 0.4 },
    the_margin_call: { powerGain: 3 },
    debts_like_weather: { repGain: 2, goldGain: 2 },
    the_house_position: { powerGain: 3 },
    creditor_of_the_harbor: { powerGain: 5 },
    partner_of_the_harbor: { allyBonus: 0.2, repGain: 2 },
    scar_arithmetic: { powerGain: 2 },
    the_taxed_grudge: { goldGain: 3 },
    nadias_blessing: { allyBonus: 0.1 },
    the_unbowed_bout: { eventLossCut: 0.5 },
    champion_of_record: { repGain: 3 },
    the_gate_remembers: { powerGain: 3 },
    the_ladder_is_the_ladder: { powerGain: 5 },
    the_crowds_champion: { allyBonus: 0.2, repGain: 2 },
    working_the_gate: { repGain: 2 },
    the_rivalry_racket: { sellBonus: 0.15 },
    played_to_the_railing: { wealthGain: 2 },
    the_grudge_gate: { goldGain: 3 },
    a_name_in_chalk: { powerGain: 2, repGain: 2 },
    the_whole_harbors_second: { allyBonus: 0.1 },
    the_show_goes_on: { wealthGain: 4, goldGain: 3 },
    the_quiet_champion: { allyBonus: 0.15, healBonus: 10 },
    the_whole_citys_hearing: { repGain: 2 },
    the_storm_bell: { powerGain: 3 },
    odessas_trust: { allyBonus: 0.1 },
    the_funeral_standard: { healBonus: 15 },
    a_sound_like_a_roof: { eventLossCut: 0.55 },
    the_named_hours: { repGain: 3, karmaGain: 2 },
    keeper_of_the_hours: { allyBonus: 0.2, repGain: 2 },
    the_last_toll: { powerGain: 5 },
    the_unrung_warning: { powerGain: 2 },
    velvet_on_the_clapper: { sellBonus: 0.15 },
    the_towers_confidences: { wealthGain: 2 },
    the_quiet_arrangement: { goldGain: 3 },
    listening_as_a_trade: { shopDiscount: 0.1 },
    the_held_breath: { powerGain: 2, repGain: 2 },
    the_silence_keeper: { goldGain: 5 },
    the_voice_of_bronze: { wealthGain: 4, repGain: 2 },
    the_manifest_remembered: { repGain: 2 },
    strongbox_diplomacy: { powerGain: 2 },
    the_raised_cargo: { goldGain: 3 },
    the_families_friend: { allyBonus: 0.1 },
    the_unopened_box: { wealthGain: 2, powerGain: 2 },
    gardener_of_the_graveyard: { wealthGain: 3 },
    the_harbors_salvager: { wealthGain: 4, goldGain: 3 },
    the_keeper_below: { powerGain: 5 },
    the_long_dive: { eventLossCut: 0.4 },
    the_colds_curriculum: { healBonus: 15 },
    what_pressure_teaches: { powerGain: 2 },
    the_mirror_city: { repGain: 2 },
    the_bottoms_patience: { eventLossCut: 0.55 },
    the_deep_keeps_its_own: { powerGain: 2, allyBonus: 0.1 },
    the_drowned_warden_diver: { powerGain: 4, eventLossCut: 0.6 },
    the_surface_warden: { allyBonus: 0.2, healBonus: 10 },
    the_harbors_physician: { healBonus: 25, repGain: 2 },
    the_surgeon_general: { powerGain: 5, allyBonus: 0.1 },
  };
  for (const [id, mods] of Object.entries(DEEP)) {
    if (!has(id)) continue;
    for (const [k, v] of Object.entries(mods) as [keyof Modifiers, number][]) {
      if (k === "eventLossCut") m.eventLossCut = Math.max(m.eventLossCut, v);
      else m[k] += v;
    }
  }
  // Round thirty cross-tree synergies: depth in two trees at once is
  // its own discipline, and the harbor can tell. Each names itself in
  // the Progression panel; the numbers land here.
  const cls = CLASSES.find((c) => c.id === s.playerClass);
  if (cls) {
    const depth = (branch: string) =>
      cls.skills.filter((sk) => sk.branch === branch && s.skills.includes(sk.id)).length;
    const SYNERGIES: { a: string; b: string; at: number; mods: Partial<Modifiers> }[] = [
      { a: "Might", b: "Toughness", at: 5, mods: { powerGain: 2 } }, // Harbor Oak
      { a: "Guard", b: "Brawling", at: 5, mods: { healBonus: 10 } }, // The Held Line
      { a: "Night", b: "Coin", at: 5, mods: { goldGain: 3 } }, // Dark Water, Bright Coin
      { a: "Silver", b: "Crowd", at: 5, mods: { repGain: 2 } }, // The Whole Square
      { a: "Mercy", b: "Steel", at: 5, mods: { healBonus: 15 } }, // The Complete Physician
      { a: "Marksmanship", b: "Brawling", at: 5, mods: { powerGain: 2 } }, // Any Range
      { a: "Tide", b: "Undertow", at: 5, mods: { goldGain: 3 } }, // Both Shores
      { a: "Ledgercraft", b: "Leverage", at: 5, mods: { wealthGain: 2 } }, // The Whole Book
      { a: "Pit", b: "Show", at: 5, mods: { repGain: 2 } }, // Book and Roar
      { a: "Toll", b: "Silence", at: 5, mods: { repGain: 2 } }, // Sound and Rest
      { a: "Salvage", b: "Deep", at: 5, mods: { goldGain: 3 } }, // Raised and Kept
    ];
    for (const syn of SYNERGIES) {
      if (depth(syn.a) >= syn.at && depth(syn.b) >= syn.at) {
        for (const [k, v] of Object.entries(syn.mods) as [keyof Modifiers, number][]) {
          if (k === "eventLossCut") m.eventLossCut = Math.max(m.eventLossCut, v);
          else m[k] += v;
        }
      }
    }
  }
  if (has("iron_grip")) m.powerGain += 2;
  if (has("hard_lessons")) m.powerGain += 3;
  if (has("dread_name")) m.allyBonus += 0.25;
  if (has("bulwark")) m.eventLossCut = Math.max(m.eventLossCut, 0.3);
  if (has("unbroken")) m.eventLossCut = Math.max(m.eventLossCut, 0.5);
  if (has("second_wind")) m.healBonus += 15;
  if (has("light_fingers")) m.goldGain += 3;
  if (has("ghost_step")) m.eventLossCut = Math.max(m.eventLossCut, 0.3);
  if (has("fleet_friend")) m.allyBonus += 0.25;
  if (has("coin_sense")) m.shopDiscount += 0.15;
  if (has("fences_cut")) m.sellBonus += 0.25;
  if (has("deep_pockets")) m.wealthGain += 2;
  if (has("silver_tongue")) m.repGain += 2;
  if (has("name_in_lights")) m.repGain += 3;
  if (has("open_handed")) m.karmaGain += 2;
  if (has("beloved_voice")) m.allyBonus += 0.25;
  if (has("crowd_reader")) m.shopDiscount += 0.1;
  if (has("harbor_ear")) m.powerGain += 2;
  // Round thirty-three: the five new classes' first three tiers,
  // paying exactly what their descriptions print.
  if (has("tide_reader")) m.powerGain += 2;
  if (has("low_water_doors")) m.eventLossCut = Math.max(m.eventLossCut, 0.3);
  if (has("the_harbors_clock")) m.allyBonus += 0.25;
  if (has("salvage_rights")) m.goldGain += 3;
  if (has("drowned_prices")) m.shopDiscount += 0.15;
  if (has("what_the_mud_keeps")) m.wealthGain += 2;
  if (has("clean_books")) m.goldGain += 3;
  if (has("factors_eye")) m.shopDiscount += 0.15;
  if (has("the_fine_print")) m.wealthGain += 2;
  if (has("borrowed_weight")) m.powerGain += 2;
  if (has("a_name_on_paper")) m.repGain += 2;
  if (has("collateral_charm")) m.allyBonus += 0.25;
  if (has("circle_craft")) m.powerGain += 2;
  if (has("the_ladders_memory")) m.repGain += 2;
  if (has("forty_bouts")) m.eventLossCut = Math.max(m.eventLossCut, 0.3);
  if (has("the_open_grudge")) m.powerGain += 2;
  if (has("gate_money")) m.goldGain += 3;
  if (has("the_crowds_own")) m.allyBonus += 0.25;
  if (has("the_hours_keeper")) m.repGain += 2;
  if (has("the_listening_tower")) m.powerGain += 2;
  if (has("tolling_for_the_drowned")) m.karmaGain += 2;
  if (has("the_ropes_silence")) m.eventLossCut = Math.max(m.eventLossCut, 0.3);
  if (has("the_muffled_peal")) m.goldGain += 3;
  if (has("between_the_strokes")) m.allyBonus += 0.25;
  if (has("the_divers_breath")) m.powerGain += 2;
  if (has("wreck_sense")) m.goldGain += 3;
  if (has("the_insurers_friend")) m.wealthGain += 2;
  if (has("what_the_dark_holds")) m.eventLossCut = Math.max(m.eventLossCut, 0.3);
  if (has("the_cold_discipline")) m.healBonus += 15;
  if (has("the_drowned_streets")) m.allyBonus += 0.25;
  // Round thirty-three, and deliberately nowhere else: one class's
  // two crafts compound with breadth. Every skill a Tidewright holds
  // past the first eight — across both branches and the combat
  // tracks alike — deepens the same two gains, +1 Power and +1 gold
  // per four skills, to a cap of +6 each; and a Tidewright deep in
  // BOTH branches (eight or more held in each) gains +2 Reputation
  // and a tenth on ally work besides. No other class scales with
  // breadth: their numbers are fixed by their trees. This block is
  // the whole of it — it is named in no panel, no synergy list, no
  // skill description, and no help page. It is found the way the
  // harbor finds everything: by playing, and watching the numbers.
  if (s.playerClass === "tidewright") {
    const tw = CLASSES.find((c) => c.id === "tidewright");
    if (tw) {
      const owned = tw.skills.filter((sk) => s.skills.includes(sk.id)).length;
      const steps = Math.min(6, Math.max(0, Math.floor((owned - 8) / 4)));
      m.powerGain += steps;
      m.goldGain += steps;
      const tideDepth = tw.skills.filter((sk) => sk.branch === "Tide" && s.skills.includes(sk.id)).length;
      const undertowDepth = tw.skills.filter((sk) => sk.branch === "Undertow" && s.skills.includes(sk.id)).length;
      if (tideDepth >= 8 && undertowDepth >= 8) {
        m.repGain += 2;
        m.allyBonus += 0.1;
      }
    }
  }
  if (has("steady_hands")) m.healBonus += 15;
  if (has("kind_word")) m.karmaGain += 2;
  if (has("miracle_worker")) {
    m.healBonus += 25;
    m.allyBonus += 0.15;
  }
  if (has("field_kit")) m.eventLossCut = Math.max(m.eventLossCut, 0.3);
  if (has("remedy_trade")) m.wealthGain += 2;
  if (has("sawbones_nerve")) m.powerGain += 3;
  // Class passives
  if (s.playerClass === "sawbones") m.healBonus += 10;
  // Gear passives
  if ((s.inventory["guild_ring"] ?? 0) > 0) {
    m.repGain += 1;
    m.shopDiscount += 0.05;
  }
  if ((s.inventory["ledger_charm"] ?? 0) > 0) m.shopDiscount += 0.15;
  // The strangers' gear (round six): sold by the five mysterious
  // merchants, carried nowhere else, working quietly while it's on you.
  if ((s.inventory["grave_salt"] ?? 0) > 0) m.eventLossCut = Math.max(m.eventLossCut, 0.15);
  if ((s.inventory["mended_coat"] ?? 0) > 0) m.eventLossCut = Math.max(m.eventLossCut, 0.2);
  if ((s.inventory["widows_veil"] ?? 0) > 0) m.repGain += 1;
  if ((s.inventory["button_of_state"] ?? 0) > 0) m.repGain += 2;
  if ((s.inventory["stormglass_eye"] ?? 0) > 0) m.powerGain += 2;
  if ((s.inventory["second_coin"] ?? 0) > 0) {
    m.powerGain += 1;
    m.allyBonus += 0.1;
  }
  if ((s.inventory["drowned_lantern"] ?? 0) > 0) m.allyBonus += 0.15;
  if ((s.inventory["creditors_cord"] ?? 0) > 0) m.sellBonus += 0.2;
  // Honors gear (round nine): earned, never sold — and it works.
  if ((s.inventory["harbor_medal"] ?? 0) > 0) m.repGain += 1;
  if ((s.inventory["gilded_abacus"] ?? 0) > 0) m.sellBonus += 0.1;
  if ((s.inventory["ferrymans_token"] ?? 0) > 0) m.allyBonus += 0.1;
  if ((s.inventory["salt_key"] ?? 0) > 0)
    m.eventLossCut = Math.max(m.eventLossCut, 0.1);
  // Honors perks (round nine): claimed once, kept for the run. Each
  // is one flat step — the discount still caps below, so no stack of
  // honors can ever make the market free.
  if (s.perks.includes("perk_market_eye")) m.shopDiscount += 0.05;
  if (s.perks.includes("perk_errand_craft")) m.allyBonus += 0.1;
  if (s.perks.includes("perk_sturdy_frame")) m.healBonus += 5;
  if (s.perks.includes("perk_gilded_name")) m.repGain += 1;
  // Buff passives: a tonic in the blood steadies you against trouble.
  if (s.buffs.some((b) => b.id === "tonic_steadied")) {
    m.eventLossCut = Math.max(m.eventLossCut, 0.2);
  }
  if (s.buffs.some((b) => b.id === "second_sight")) {
    m.eventLossCut = Math.max(m.eventLossCut, 0.25);
  }
  if (s.buffs.some((b) => b.id === "gilded_tongue")) {
    m.shopDiscount += 0.1;
    m.sellBonus += 0.15;
  }
  if (s.buffs.some((b) => b.id === "iron_blood")) m.healBonus += 10;
  // Round thirty-four: the Bright Blessing — guidance from the
  // Shore that lands as arithmetic, for exactly its duration.
  if (s.buffs.some((b) => b.id === "bright_blessing")) {
    m.eventLossCut = Math.max(m.eventLossCut, 0.15);
    m.healBonus += 5;
  }
  // Faction favor, made mechanical: the Guild rewards its friends at the
  // till, the Ledger's fences pay best for a Warden it respects, and the
  // Temple's healers work wonders for the faithful.
  if (s.factions.guild >= 70) m.shopDiscount += 0.05;
  if (s.factions.ledger >= 50) m.sellBonus += 0.1;
  if (s.factions.temple >= 60) m.healBonus += 5;
  m.shopDiscount = Math.min(m.shopDiscount, 0.5);
  // The sell side is capped symmetrically: no stack of edges turns
  // Kasper's counter into a mint.
  m.sellBonus = Math.min(m.sellBonus, 0.5);
  return m;
}

export const hasSkill = (s: GameState, id: string) => s.skills.includes(id);
export const isArmed = (s: GameState) =>
  (s.inventory["warden_cutlass"] ?? 0) > 0 || (s.inventory["dock_cudgel"] ?? 0) > 0;

/** Apply skill/gear amplification to an effects block before it lands:
 *  positive stat gains grow; random-event losses shrink. */
export function amplifyEffects(s: GameState, effects: Effects, source: "story" | "event"): Effects {
  const m = modifiers(s);
  const out: Effects = { ...effects };
  const boost = (key: "power" | "karma" | "reputation" | "wealth" | "gold", bonus: number) => {
    const v = out[key];
    if (v && v > 0 && bonus) out[key] = v + bonus;
  };
  boost("power", m.powerGain);
  boost("karma", m.karmaGain);
  boost("reputation", m.repGain);
  boost("wealth", m.wealthGain);
  boost("gold", m.goldGain);
  // Exhaustion blunts everything you reach for: at 70+ Fatigue your Power
  // and Reputation gains are halved until you rest.
  if (s.fatigue >= 70) {
    if (out.power && out.power > 0) out.power = Math.max(1, Math.floor(out.power / 2));
    if (out.reputation && out.reputation > 0)
      out.reputation = Math.max(1, Math.floor(out.reputation / 2));
  }
  if (source === "event" && m.eventLossCut > 0) {
    const cut = (key: "health" | "gold" | "wealth") => {
      const v = out[key];
      if (v && v < 0) out[key] = Math.round(v * (1 - m.eventLossCut));
    };
    cut("health");
    cut("gold");
    cut("wealth");
  }
  // Difficulty is a fair bargain, kept: on Story the city's teeth are
  // blunter; on Hardcore they are exactly as sharp as advertised.
  if (source === "event" && s.difficulty !== "normal") {
    const factor = s.difficulty === "story" ? 0.7 : 1.2;
    const scale = (key: "health" | "gold" | "wealth") => {
      const v = out[key];
      if (v && v < 0) out[key] = Math.round(v * factor);
    };
    scale("health");
    scale("gold");
    scale("wealth");
  }
  return out;
}

// ---------------- The Night Market (shop) ----------------

export interface ItemDef {
  id: string;
  name: string;
  kind: "Weapon" | "Healing" | "Support" | "Goods";
  price: number;
  desc: string;
  gear?: boolean; // own one, forever — not consumed
  useText?: string;
  use?: Effects; // applied when used from the pack (consumables)
  useBuff?: string; // timed buff granted on use (see BUFFS in types.ts)
  curesInjury?: boolean; // using it treats your oldest lingering injury
  /** Round six: sold only by one of the five mysterious merchants (see
   *  round6.ts) — never stocked at Kasper's Night Market. */
  exclusive?: string; // merchant id
  /** Round six: using this also lifts every sworn ally — Loyalty and
   *  regard both rise by this much. Support made literal. */
  allyBoost?: number;
  /** Round nine: earned only as an achievement reward (see round9.ts)
   *  — never stocked, never sold, in any market anywhere. */
  rewardOnly?: boolean;
  /** Round twenty-five: made by the Warden's own hands at the
   *  crafting bench (see round24.ts) — never stocked in any market. */
  craftOnly?: boolean;
  /** Round thirty-two: this is FOOD — a real larder item with a
   *  quality tier, a hunger it answers, a mood it carries, and a
   *  keeping time. spoilDays 0 = keeps indefinitely; otherwise the
   *  stack spoils that many dawns after it comes into your hands
   *  (see round32.ts). Eaten from the pack or the Hearth panel,
   *  never through the generic `use` path. */
  food?: { fill: number; mood: number; spoilDays: number; tier: "cheap" | "mid" | "fine" };
}

export const ITEMS: ItemDef[] = [
  {
    id: "dock_cudgel",
    name: "Dock Cudgel",
    kind: "Weapon",
    price: 18,
    gear: true,
    desc: "A crane-man's persuader. Being armed changes how the night treats you — muggers pick softer targets.",
  },
  {
    id: "warden_cutlass",
    name: "Warden's Cutlass",
    kind: "Weapon",
    price: 45,
    gear: true,
    desc: "Harbor-steel, bell-metal in the pommel. The real thing — people step back from a Warden who carries it.",
  },
  {
    id: "harbor_tonic",
    name: "Harbor Tonic",
    kind: "Healing",
    price: 12,
    desc: "Ines Marlowe's recipe: fever-bark, poppy, and something she won't name. Restores 35 Health and steadies you — trouble costs less while it lasts.",
    useText: "Drink the tonic",
    use: { health: 35 },
    useBuff: "tonic_steadied",
  },
  {
    id: "surgeons_kit",
    name: "Surgeon's Kit",
    kind: "Healing",
    price: 20,
    desc: "Splints, sutures, and clean steel. Restores 15 Health and treats your oldest lingering injury — a wrenched arm, cracked ribs, a fever's root.",
    useText: "Treat your wounds",
    use: { health: 15 },
    curesInjury: true,
  },
  {
    id: "dock_meal",
    name: "Dockside Meal",
    kind: "Support",
    price: 6,
    desc: "Hot stew, black bread, and strong tea from a crane-row cart. Restores 6 Health and leaves you Well-fed: fatigue builds at half speed and you mend as you go.",
    useText: "Eat the meal",
    use: { health: 6 },
    useBuff: "well_fed",
  },
  {
    id: "fever_bark",
    name: "Fever-Bark Bundle",
    kind: "Healing",
    price: 7,
    desc: "The raw remedy, bitter as sin. Restores 18 Health.",
    useText: "Chew the fever-bark",
    use: { health: 18 },
  },
  // ---- Round thirty-two: the larder. Real food, in three tiers of
  // price and quality, stocked at Kasper's stalls like everything
  // else the harbor sells. Fresh fish spoils by tomorrow's dawn;
  // bread keeps the week; the Row's delicacies keep forever, which
  // is half of what you're paying for. ----
  {
    id: "dock_bread",
    name: "Dock Bread",
    kind: "Goods",
    price: 2,
    desc: "A hard black loaf from the crane-row ovens — cheap, filling, and built to keep. The harbor's floor, edible.",
    food: { fill: 25, mood: 0, spoilDays: 6, tier: "cheap" },
  },
  {
    id: "fresh_fish",
    name: "Fresh Fish, Today's Catch",
    kind: "Goods",
    price: 4,
    desc: "Off the boats this morning and proud of it. Eat it today — by tomorrow's dawn it is an argument, not a meal.",
    food: { fill: 35, mood: 1, spoilDays: 1, tier: "cheap" },
  },
  {
    id: "smoked_fish",
    name: "Smoked Fish",
    kind: "Goods",
    price: 5,
    desc: "Dock-smoked and salt-heavy: the traveler's friend. Keeps three dawns and tastes like the harbor working as intended.",
    food: { fill: 45, mood: 2, spoilDays: 3, tier: "mid" },
  },
  {
    id: "tavern_stew",
    name: "Tavern Stew, Sealed Pot",
    kind: "Goods",
    price: 7,
    desc: "Nessa's stew in a clay-sealed pot — meat, roots, and the Gull's whole opinion of a cold night. A real meal. The seal holds two dawns.",
    food: { fill: 55, mood: 3, spoilDays: 2, tier: "mid" },
  },
  {
    id: "merchant_delicacy",
    name: "Counting-House Delicacies",
    kind: "Goods",
    price: 14,
    desc: "Preserved fruits, spiced meats, and things in jars with wax seals and longer names than sailors. Fine food, and it keeps — delicacies are built for ledgers and long waits.",
    food: { fill: 40, mood: 6, spoilDays: 0, tier: "fine" },
  },
  {
    id: "gull_feast",
    name: "Gull Feast Platter",
    kind: "Support",
    price: 15,
    desc: "Nessa's best board: smoked fish, dark bread, real butter. Share it and the wards talk. Restores 10 Health, +4 Karma.",
    useText: "Share the feast",
    use: { health: 10, karma: 4 },
  },
  {
    id: "lockpick_set",
    name: "Lockpick Set",
    kind: "Support",
    price: 22,
    gear: true,
    desc: "Kasper's own make. Opens options in the night that stay shut for honest folk.",
  },
  {
    id: "ledger_charm",
    name: "Ledger Charm",
    kind: "Support",
    price: 30,
    gear: true,
    desc: "A Pale Ledger token, defaced. Stall-keepers give you 15% off — out of respect, or fear of the thing.",
  },
  {
    id: "guild_ring",
    name: "Guild Seal Ring",
    kind: "Goods",
    price: 55,
    gear: true,
    desc: "Heavy gold, Guild stamp. Wearing it, your Reputation gains grow and merchants shave their prices.",
  },
  {
    id: "smuggled_silk",
    name: "Smuggled Silk Bolt",
    kind: "Goods",
    price: 26,
    desc: "Untaxed, gorgeous, and worth far more to the right buyer than Kasper charges. Pure trade goods — buy low, sell when you can.",
  },
  {
    id: "bell_metal",
    name: "Bell-Metal Ingot",
    kind: "Goods",
    price: 34,
    desc: "Bronze from the old bell's repair castings. Half the harbor would pay a premium to own a piece of the bell.",
  },
  // ---- Round six: the five strangers' stock. Sold nowhere else, ever.
  // Mother Sorrow (the Veil Steps, fog and rain, night) ----
  {
    id: "sorrow_candle",
    name: "Candle for the Unnamed Dead",
    kind: "Support",
    price: 14,
    exclusive: "sorrow",
    desc: "A candle with no name on it, for everyone the harbor forgot to bury properly. Light it and the grief in the room — yours included — behaves itself.",
    useText: "Light it for the dead",
    use: { health: 10, karma: 6 },
    allyBoost: 4,
  },
  {
    id: "grave_salt",
    name: "Grave Salt, First Digging",
    kind: "Support",
    price: 28,
    gear: true,
    exclusive: "sorrow",
    desc: "Salt from a fresh grave's edge, in a waxed pouch. Carried, trouble costs you 15% less — the dead keep their distance from what's theirs, and right now, that's you.",
  },
  {
    id: "widows_veil",
    name: "The Widow's Other Veil",
    kind: "Support",
    price: 36,
    gear: true,
    exclusive: "sorrow",
    desc: "She has two. This is the one for being underestimated in. Carried, your Reputation gains grow — people keep telling the quiet figure in the veil things they shouldn't.",
  },
  // ---- Brother Lantern (the Dockyards, dawn) ----
  {
    id: "lantern_oil",
    name: "Oil of the Deep Lantern",
    kind: "Support",
    price: 16,
    exclusive: "lantern",
    desc: "One drop on each eyelid — Brother Lantern's blessing, not his recipe. Grants Second Sight: trouble costs 25% less for six decisions.",
    useText: "Anoint your eyes",
    use: {},
    useBuff: "second_sight",
  },
  {
    id: "drowned_lantern",
    name: "The Drowned Lantern",
    kind: "Support",
    price: 48,
    gear: true,
    exclusive: "lantern",
    desc: "It burns underwater. It has opinions about drowning. Carried, your allies find their way home: their errands go right more often (+15% success).",
  },
  {
    id: "stormglass_eye",
    name: "Stormglass Eye",
    kind: "Support",
    price: 38,
    gear: true,
    exclusive: "lantern",
    desc: "A lens of storm-glass in a brass ring. Through it, weather reads like print and men read like weather. Carried, your Power gains grow.",
  },
  // ---- Master Pell, who is dead (Counting-House Row, night) ----
  {
    id: "ghost_ledger_page",
    name: "A Page from the True Ledger",
    kind: "Support",
    price: 30,
    exclusive: "pell",
    desc: "One page of the book Pell keeps now — a true debt, written plain. Read it and you'll never look at Vesskar's money the same way: Wealth +8, Power +4.",
    useText: "Read the page",
    use: { wealth: 8, power: 4 },
  },
  {
    id: "creditors_cord",
    name: "The Creditor's Cord",
    kind: "Support",
    price: 42,
    gear: true,
    exclusive: "pell",
    desc: "Nine knots of black cord, the way Pell tied an account closed. Carried, fences and factors pay you 20% more — nobody haggles with a Warden wearing the cord.",
  },
  {
    id: "coin_of_the_house",
    name: "Coin of the House",
    kind: "Goods",
    price: 22,
    exclusive: "pell",
    desc: "A Ledger coin that spends like 25 gold — once. Pell stamps it himself, with a thumb that leaves no print. It remembers being money.",
    useText: "Spend it",
    use: { gold: 25 },
  },
  // ---- The Button Woman (the Market Quarter, day and dusk) ----
  {
    id: "aunties_soup",
    name: "Auntie's Soup, Lidded Pot",
    kind: "Support",
    price: 12,
    exclusive: "buttons",
    desc: "Enough for you and yours, and it stays hot for a day in the pot. Restores 22 Health, leaves you Well-fed, and feeds your allies' loyalty too (+6).",
    useText: "Share the soup",
    use: { health: 22 },
    useBuff: "well_fed",
    allyBoost: 6,
  },
  {
    id: "mended_coat",
    name: "The Much-Mended Coat",
    kind: "Support",
    price: 34,
    gear: true,
    exclusive: "buttons",
    desc: "Forty-one patches, every one a story, and it has never once let its wearer come to real harm. Carried, trouble costs you 20% less.",
  },
  {
    id: "button_of_state",
    name: "Button of State",
    kind: "Support",
    price: 26,
    gear: true,
    exclusive: "buttons",
    desc: "One brass button off a dead admiral's coat, polished by three generations of thumbs. Carried, your Reputation gains grow — rooms straighten up when it catches the light.",
  },
  // ---- Mr. Thank-You (anywhere, fog, night) ----
  {
    id: "thank_you_note",
    name: "A Thank-You Note, in Your Hand",
    kind: "Support",
    price: 18,
    exclusive: "thankyou",
    desc: "Your handwriting. Your signature. Gratitude you don't remember feeling, for a kindness you don't remember doing. Read it aloud and the harbor believes every word: Reputation +6, Karma +4.",
    useText: "Read it aloud",
    use: { reputation: 6, karma: 4 },
  },
  {
    id: "passengers_umbrella",
    name: "The Other Passenger's Umbrella",
    kind: "Support",
    price: 40,
    gear: true,
    exclusive: "thankyou",
    desc: "Black, dry, and warm to the touch though it stands in the rain. Carried, the roads treat you gently: travel trouble comes half as often.",
  },
  {
    id: "second_coin",
    name: "The Second Coin",
    kind: "Support",
    price: 55,
    gear: true,
    exclusive: "thankyou",
    desc: "Black iron, one face smooth, one face — no. Look again later. Carried, your allies' errands go right more often (+10%) and your Power gains grow. Mr. Thank-You would like it back someday. He said so politely.",
  },
  // ---- Round nine: Honors rewards. Earned, never sold — no stall,
  // stranger, or fence will ever stock these. ----
  {
    id: "harbor_medal",
    name: "Medal of the Crane Rows",
    kind: "Support",
    price: 30,
    gear: true,
    rewardOnly: true,
    desc: "Struck by the dock crews themselves, from a crane chain that held. It is not pretty and it is not for sale. Carried, your Reputation gains grow — the harbor reads it at a glance.",
  },
  {
    id: "gilded_abacus",
    name: "The Gilded Abacus",
    kind: "Support",
    price: 45,
    gear: true,
    rewardOnly: true,
    desc: "Bartholomew Harrow's own counting frame, retired with honors. The beads are gold because arithmetic, done well, is. Carried, fences and factors pay you 10% more.",
  },
  {
    id: "ferrymans_token",
    name: "The Crossing Token",
    kind: "Support",
    price: 35,
    gear: true,
    rewardOnly: true,
    desc: "A plain iron disc, cold in all weathers. Bram Tiller gives one, ever, to a Warden the river has decided about. Carried, your allies find their way home: their errands go right 10% more often.",
  },
  {
    id: "salt_key",
    name: "The Salt Key",
    kind: "Support",
    price: 25,
    gear: true,
    rewardOnly: true,
    desc: "It opens nothing in the Salt Cells — Tammas checked, over years. But the cells remember who carried it out, and trouble, somehow, costs 10% less while it hangs at your belt.",
  },
  {
    id: "grandmothers_recipe",
    name: "A Recipe in a Grandmother's Hand",
    kind: "Healing",
    price: 18,
    rewardOnly: true,
    desc: "Not written by your grandmother. By somebody's, in a hand that loved the reader in advance. Restores 40 Health, and something else the harbor doesn't have a stat for.",
    useText: "Cook from the recipe",
    use: { health: 40, karma: 3 },
  },
  // ---- Round twenty-five: the crafting bench's output. Made, never
  // bought; every one works through the ordinary item systems (use,
  // gift, pawn) exactly like bought goods. ----
  {
    id: "travelers_bundle",
    name: "Traveler's Bundle",
    kind: "Support",
    price: 16,
    craftOnly: true,
    desc: "A dock meal and fever-bark wrapped in oilcloth the Warden's own way: food that travels, medicine that keeps. Restores 14 Health and leaves you Well-fed.",
    useText: "Eat the bundle",
    use: { health: 14 },
    useBuff: "well_fed",
  },
  {
    id: "wardens_draught",
    name: "Warden's Draught",
    kind: "Healing",
    price: 24,
    craftOnly: true,
    desc: "A harbor tonic strengthened with a second bark steep, mixed at the Warden's own bench. Restores 50 Health and steadies the hand that drinks it.",
    useText: "Drink the draught",
    use: { health: 50 },
    useBuff: "tonic_steadied",
  },
  {
    id: "harbor_gift",
    name: "A Harbor Gift, Wrapped Properly",
    kind: "Goods",
    price: 70,
    craftOnly: true,
    desc: "Silk and bell-metal dressed up the way gifts are dressed when the giver means it. Worth coin to a fence — worth far more handed to the right person, in person, with the wrapping still on.",
  },
  // --- Round twenty-nine: the enchanter's bench — raw workings and
  // the stones that get encrusted into gear. Stocked at the Night
  // Market like any honest goods; the bench itself is in the
  // Gilded Eel's back room (see round29.ts). ---
  {
    id: "ember_shard",
    name: "Ember Shard",
    kind: "Goods",
    price: 20,
    desc: "A sliver of furnace-glass that holds heat for a day after the fire dies. The bench burns it into a weapon's edge — the ember working.",
  },
  {
    id: "tide_pearl",
    name: "Tide Pearl",
    kind: "Goods",
    price: 30,
    desc: "A gray pearl the divers bring up from the drowned steps. Cold in the hand, patient in the metal — the frost and shadow workings drink it.",
  },
  {
    id: "bell_silver",
    name: "Bell Silver",
    kind: "Goods",
    price: 45,
    desc: "Silver struck from the same pour as the harbor bell, blessed at the Temple before it is sold. The ward and tongue workings want it — and the Temple's blessing rides in it.",
  },
  {
    id: "rough_ruby",
    name: "Rough Ruby",
    kind: "Goods",
    price: 45,
    desc: "Uncut and honest about it. Encrusted into a weapon, it lends the edge a hungry +5% — if the setting holds.",
  },
  {
    id: "rough_sapphire",
    name: "Rough Sapphire",
    kind: "Goods",
    price: 45,
    desc: "The color of deep water at dusk. Encrusted into gear, it lends the wearer a patient +5% of armor.",
  },
  {
    id: "rough_emerald",
    name: "Rough Emerald",
    kind: "Goods",
    price: 50,
    desc: "Green as a factor's ink. Encrusted into gear, it lends the tongue +5% — people lean in before they know why.",
  },
  {
    id: "rough_opal",
    name: "Night Opal",
    kind: "Goods",
    price: 50,
    desc: "It does not catch light; it keeps it. Encrusted into gear, it lends the step +5% of stealth.",
  },
  {
    id: "rough_topaz",
    name: "Rough Topaz",
    kind: "Goods",
    price: 40,
    desc: "A gambler's stone, warm from other people's pockets. Encrusted into gear, it lends +4% of plain luck.",
  },
  // --- Round twenty-nine: the back room's other trade — contraband
  // in three tiers, sold only at the Eel (the `exclusive` mark keeps
  // it off Kasper's honest shelves) and fenced at a risk. ---
  {
    id: "contra_salt",
    exclusive: "eel",
    name: "Pale Salt (contraband, first tier)",
    kind: "Goods",
    price: 25,
    desc: "Untaxed salt in a false-bottomed sack. Small money, small sin — the Watch mostly fines it and keeps the sack.",
  },
  {
    id: "contra_silk",
    exclusive: "eel",
    name: "Veil Silk (contraband, second tier)",
    kind: "Goods",
    price: 60,
    desc: "Silk that crossed the harbor in a coffin, which is traditional. Real money, real attention if it is seen in daylight.",
  },
  {
    id: "contra_dust",
    exclusive: "eel",
    name: "Bell Dust (contraband, third tier)",
    kind: "Goods",
    price: 120,
    desc: "Ground bell-metal and worse, in a vial the size of a thumb. The fences fight over it and the Watch hangs people for less. Handle like a confession.",
  },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);

export function buyPrice(s: GameState, item: ItemDef): number {
  let price = Math.max(1, Math.round(item.price * (1 - modifiers(s).shopDiscount)));
  // A Guild that hates you freezes your credit: everything costs more.
  if (s.factions.guild <= 15) price = Math.round(price * 1.2);
  // Where you're standing bends the price: the market is keen, the
  // Ledger's row is proud, and the Temple sells its remedies kindly.
  const district = districtById(s.district);
  if (district) price = Math.round(price * (1 + district.buyMod));
  if (s.district === "temple" && item.kind === "Healing") {
    price = Math.round(price * 0.85);
  }
  // Kasper keeps the Night Market, and Kasper has feelings: fear of
  // the Warden makes him honest, contempt makes him expensive.
  price = Math.round(price * stancePriceFactor(s));
  return Math.max(1, price);
}

export function sellPrice(s: GameState, item: ItemDef): number {
  const district = districtById(s.district);
  const base = item.price * 0.6 * (1 + modifiers(s).sellBonus);
  const raw = Math.max(1, Math.round(base * (1 + (district?.sellMod ?? 0))));
  // Anti-arbitrage law: Kasper never buys back, same item, same
  // district, same day, for more than he just sold it for. The
  // round trip can break even at best — never profit.
  return Math.min(raw, buyPrice(s, item));
}

// ---------------- The clock, the streets, the factions ----------------

/** The Night Market keeps Kasper's hours: dusk and night only. */
export function marketOpen(s: GameState): boolean {
  return s.phase >= 2;
}

export function phaseName(s: GameState): string {
  return PHASE_NAMES[s.phase] ?? "Day";
}

// ---------------- Weather: the harbor's other temper ----------------

export interface WeatherDef {
  id: string;
  name: string;
  desc: string;
  travelMod: number; // added to travel-event risk
  eventMod: number; // added to random-event chance
  marketNote: string; // flavor at Kasper's stalls
}

export const WEATHERS: WeatherDef[] = [
  {
    id: "clear",
    name: "Clear",
    desc: "A clean sky over the harbor — gulls loud, water flat, every rope and debt visible.",
    travelMod: 0,
    eventMod: 0,
    marketNote: "Clear weather has the lanes full and the prices honest-ish.",
  },
  {
    id: "rain",
    name: "Rain",
    desc: "Harbor rain: straight down, all day, turning the crane rows to mud and every errand to a negotiation.",
    travelMod: 0.04,
    eventMod: 0.03,
    marketNote: "Rain drives everyone under canvas — the stalls are crowded, close, and listening.",
  },
  {
    id: "fog",
    name: "Fog",
    desc: "Sea-smoke so thick the bell tolls for ships that may not exist. Shapes pass at arm's length, unnamed.",
    travelMod: 0.07,
    eventMod: 0.02,
    marketNote: "Fog is a fence's holiday: half of what's sold tonight was lost by somebody this morning.",
  },
  {
    id: "storm",
    name: "Storm",
    desc: "A real harbor storm — the kind that re-arranges the shoreline and every plan made on it. Bram doesn't cross in this. Nobody crosses in this.",
    travelMod: 0.12,
    eventMod: 0.08,
    marketNote: "Storm prices: anything that floats, burns, or keeps the rain off costs what Kasper says it costs.",
  },
];

export function weatherDef(id: string | null | undefined): WeatherDef {
  return WEATHERS.find((w) => w.id === id) ?? WEATHERS[0]!;
}

/** Roll the day's weather at dawn. Storms are rare; Vesskar is a
 *  working harbor, not a melodrama — most days are merely wet. */
export function rollWeather(): string {
  const r = Math.random();
  if (r < 0.4) return "clear";
  if (r < 0.65) return "rain";
  if (r < 0.86) return "fog";
  return "storm";
}

// ---------------- Districts & travel ----------------

export interface DistrictDef {
  id: string;
  name: string;
  desc: string;
  buyMod: number; // fraction added to buy prices while standing here
  sellMod: number; // fraction added to sell prices while standing here
  danger: number; // added travel-event risk on the roads into here
  priceNote: string;
  dangerNote: string;
  faces: NpcId[]; // whose home ground this is
}

export const DISTRICTS: DistrictDef[] = [
  {
    id: "docks",
    name: "The Dockyards",
    desc: "Crane rows, grain decks, and the Warden's own post. Your ground — the crews know your step and mostly approve of it.",
    buyMod: 0,
    sellMod: 0,
    danger: 0.02,
    priceNote: "Dock prices, honest and plain.",
    dangerNote: "The safest streets in Vesskar — for you.",
    faces: ["tomas", "joren", "pip", "bram", "ana", "tammas"],
  },
  {
    id: "market",
    name: "The Market Quarter",
    desc: "Kasper's lantern-lit lanes and Nessa's Gull: everything for sale, including most of the truth, at negotiable prices.",
    buyMod: -0.05,
    sellMod: 0.05,
    danger: 0.08,
    priceNote: "Keen prices — buying runs 5% cheap, selling 5% dear.",
    dangerNote: "Pickpockets work these lanes like a trade.",
    faces: ["kasper", "nessa", "sella", "fen", "roan", "cato", "nadia", "sef"],
  },
  {
    id: "temple",
    name: "The Temple Quarter",
    desc: "The bell tower, Odessa's ropes, Anselm's infirmary and Ines' remedies. The quiet end of the city, where healing is a duty before it's a business.",
    buyMod: 0,
    sellMod: 0,
    danger: 0.01,
    priceNote: "Remedies and healing goods run 15% cheap here.",
    dangerNote: "Quiet streets. The Temple keeps its own peace.",
    faces: ["anselm", "odessa", "ines", "verity"],
  },
  {
    id: "ledger_row",
    name: "Counting-House Row",
    desc: "The Pale Ledger's side of town: no signs, lit windows, courteous men with long memories. Money moves here the way water moves downhill.",
    buyMod: 0.1,
    sellMod: 0.15,
    danger: 0.14,
    priceNote: "Proud prices to buy — but their fences pay 15% dear for goods.",
    dangerNote: "Collectors walk these streets. After dark, they walk them armed.",
    faces: ["vex", "corin", "sella", "harrow", "rook", "runa"],
  },
  {
    id: "veil",
    name: "The Veil Steps",
    desc: "The Widow Lace's ground: a stair of blind corners and good listening. Smugglers' shortcuts and worse bargains start here.",
    buyMod: 0.05,
    sellMod: 0,
    danger: 0.1,
    priceNote: "Everything costs a little more where nothing is labeled.",
    dangerNote: "Shortcuts, shadows, and people who were never there.",
    faces: ["lace", "mara", "ivo"],
  },
  {
    id: "drowned",
    name: "The Drowned Quarter",
    desc: "The harbor's drowned mirror: streets that are water at high tide and black mud at low, houses kept by families the council's minutes forgot to count. Mirela Quist reads the tide bell here, and the tide — not the Watch — decides who may pass.",
    buyMod: 0.05,
    sellMod: 0.05,
    danger: 0.12,
    priceNote: "Salvage prices — everything here was the harbor's before it was yours.",
    dangerNote: "The tide is the law here. At high water the streets swim, and not everything in them is drowning.",
    faces: ["mirela", "bram"],
  },
];

export function districtById(id: string | null): DistrictDef | undefined {
  return DISTRICTS.find((d) => d.id === id);
}

/** The chance the road itself has an opinion about your trip. */
export function travelRisk(s: GameState, dest: DistrictDef): number {
  let risk = 0.22 + dest.danger;
  if (s.phase === 3) risk += 0.08; // traveling into the night
  if (s.heat >= 50) risk += 0.08; // patrols are out, and looking
  risk += weatherDef(s.weather).travelMod; // fog hides knives; storms hide everything
  // Version 38: the printed tide and calendar percentages are the
  // rolled percentages — same numbers, added before the caps.
  risk += tideNow(s).travelPct / 100;
  risk += (calendarOn(s.day)?.travelPct ?? 0) / 100;
  if ((s.inventory["passengers_umbrella"] ?? 0) > 0) risk *= 0.5; // Mr. Thank-You's umbrella: the roads behave
  if (s.difficulty === "story") risk *= 0.7;
  if (s.difficulty === "hardcore") risk *= 1.15;
  return Math.min(0.6, risk);
}

// ---------------- Home: the Warden's own place ----------------

export interface BaseLevelDef {
  level: number;
  name: string;
  desc: string;
  cost: number; // gold to reach this level from the one below
}

export const BASE_LEVELS: BaseLevelDef[] = [
  {
    level: 0,
    name: "A borrowed room",
    desc: "A cot, a desk, and a door that doesn't lock, above the Warden's post. It's yours the way weather is yours.",
    cost: 0,
  },
  {
    level: 1,
    name: "A door that locks",
    desc: "Your own key, a real hearth, a chest with a hasp. Allies who gather here feel it: this is a household now, not a posting.",
    cost: 30,
  },
  {
    level: 2,
    name: "A proper post",
    desc: "A strongroom for the stash, a table that seats your people, and friends on every street who'd swear you were never home. Rest mends deeper; the Watch's interest cools faster.",
    cost: 60,
  },
  {
    level: 3,
    name: "The Warden's House",
    desc: "The harbor knows the address the way it knows the bell's. Thick walls, loyal doors, a household that runs itself. Raids break against it; rest here nearly raises the dead.",
    cost: 100,
  },
];

export function baseLevelDef(level: number): BaseLevelDef {
  return BASE_LEVELS[Math.min(3, Math.max(0, level))] ?? BASE_LEVELS[0]!;
}

/** How much a night's rest at home mends: the body's base rate, halved
 *  by cracked ribs, deepened by the Temple's favor and a real home. */
export function restHealAmount(s: GameState): number {
  const ribs = s.injuries.some((i) => i.id === "cracked_ribs");
  let heal = ribs ? 15 : 30;
  if (s.factions.temple >= 60) heal += 10;
  heal += s.base.level * 5;
  return heal;
}

/** Wanted heat cools as days pass and memories shorten — faster with a
 *  proper household muddying the Watch's picture of your habits. */
export function heatDecayPerDay(s: GameState): number {
  let decay = s.difficulty === "story" ? 12 : s.difficulty === "hardcore" ? 5 : 8;
  if (s.base.level >= 2) decay += 3;
  // The neutral road's quiet perk: no house spends its own patrols
  // hunting a Warden who belongs to no side. The book cools faster.
  if (s.path === "neutral") decay += 2;
  // An earned quiet (round nine): the acquitted Warden's book is kept
  // in a drafty room, and the pages curl.
  if (s.perks.includes("perk_quiet_roads")) decay += 2;
  return decay;
}

/** What it costs to make the Watch's book lose a few pages. */
export function bribeCost(s: GameState): number {
  return Math.max(10, Math.ceil(s.heat / 2));
}

/** Chance that life interrupts after a decision: higher at night, higher
 *  when a faction is low enough to be sharpening knives, higher when
 *  you're exhausted and careless — and higher when the Watch is actively
 *  looking for you. Difficulty scales the whole bargain fairly. */
export function eventChance(s: GameState): number {
  let chance = 0.3;
  if (s.phase === 3) chance += 0.1;
  if (Object.values(s.factions).some((v) => v <= 20)) chance += 0.1;
  if (s.fatigue >= 70) chance += 0.05;
  if (s.heat >= 50) chance += 0.08;
  chance += weatherDef(s.weather).eventMod; // bad weather makes a bold city bolder
  if (s.difficulty === "story") chance *= 0.65;
  if (s.difficulty === "hardcore") chance *= 1.2;
  return Math.min(0.62, chance);
}

/** Plain-language readout of what each faction's standing is doing for
 *  (or to) you right now — prices, access, and risk. */
export function factionPerks(s: GameState): { name: string; text: string }[] {
  const f = s.factions;
  return [
    {
      name: "The Merchant Guild",
      text:
        f.guild >= 70
          ? "Guild friends shave 5% off every price in the market."
          : f.guild <= 15
            ? "The Guild has frozen your credit — market prices run 20% high for you."
            : "The Guild trades with you at arm's length.",
    },
    {
      name: "The City Watch",
      text:
        f.watch <= 20
          ? "A hostile Watch means dark streets: trouble finds you more often."
          : f.watch >= 70
            ? "Watch lanterns double on your routes; the streets feel patrolled."
            : "The Watch follows your orders — mostly.",
    },
    {
      name: "The Dock Crews",
      text:
        f.docks <= 20
          ? "The crews are cold enough that trouble finds you more often."
          : f.docks >= 70
            ? "The cranes fly your colors; nothing moves on the water without you hearing of it."
            : "The crews work, and watch, and wait.",
    },
    {
      name: "The Pale Ledger",
      text:
        f.ledger >= 50
          ? "The Ledger respects you: its fences pay 10% more for your goods."
          : f.ledger <= 20
            ? "The Ledger is done being courteous. Collectors walk bolder after dark."
            : "The Ledger watches your account the way cats watch birds.",
    },
    {
      name: "The Bell Temple",
      text:
        f.temple >= 60
          ? "The Temple's healers favor you: healing works 5 stronger, and rest at the post mends you deeper."
          : f.temple <= 20
            ? "The Temple has noted your coldness; the chapel bell answers late."
            : "Anselm's soup is for everyone. So far, that includes you.",
    },
  ];
}

/** Where each soul of Vesskar can be found, by time of day:
 *  [Dawn, Day, Dusk, Night]. The city is a schedule, not a backdrop. */
export const WHEREABOUTS: Record<NpcId, readonly [string, string, string, string]> = {
  mara: ["checking the lantern barges in the mist", "on the water, running cargo", "at the Drowned Gull, holding court", "on the dark water — unlit, unhurried, gone"],
  isolde: ["inspecting the dawn watch change", "at the Watch house, drilling order into the day", "walking the harbor wall alone", "in her office, lamp lit, reading reports she doesn't trust"],
  tomas: ["on the crane rows before the crews", "among the cranes, where he's been for thirty years", "at the Gull, taking the crews' temperature", "home early — even weather sleeps"],
  sella: ["already in the counting-house, ahead of the sun", "in the Guild hall, smiling like a contract", "taking supper with people who owe her", "with the true ledgers, behind a locked door"],
  pip: ["scavenging the fish market's leavings", "running errands along the dock rows", "wherever the cooking smells are", "in the garret above the rope-walk, if sense prevails"],
  bram: ["poling the first crossing through the mist", "on the black ferry, one coin a passenger", "on the black ferry, telling the river its names", "on the black ferry. Bram does not keep hours; hours keep Bram"],
  odessa: ["oiling the bell ropes at first light", "in the tower, listening to the bronze", "ringing the dusk bell over the square", "asleep under the tower, one ear open"],
  kasper: ["sleeping off the market, somewhere unlisted", "buying what fell off other people's carts", "opening the Night Market stalls", "in his element — the Night Market at full lantern"],
  yara: ["running the dawn patrol", "at Isolde's right hand, wherever that is", "walking her old streets in uniform", "on night patrol — the Watch's fastest blade, in the dark"],
  anselm: ["saying the dawn office to an empty chapel", "in the infirmary, soup first, judgment never", "making rounds of the sick in the lower wards", "holding a dying hand, or ready to"],
  nessa: ["taking deliveries at the Gull's back door", "polishing glasses and collecting the day's first secrets", "the Gull fills; Nessa pours and listens", "the Gull at full roar — neutral ground, her ground"],
  joren: ["up on the crane tops, first as always", "running the crane rows with the young crews", "holding loud court at the Gull", "on the rooftops, talking about the day the docks stop asking"],
  ines: ["gathering river-herbs before the heat", "in her lower-wards shop, masked, treating whoever knocks", "compounding remedies by lamplight", "behind her door — unless the knocking sounds like dying"],
  vex: ["receiving the night's accounts", "in the counting-house with no sign", "taking his evening walk, courteous to all", "in the counting-house. The lamps burn all night. So does he"],
  corin: ["training alone in the dock pits", "wherever the Ledger's paper points him", "paying a courtesy call on someone behind on theirs", "collecting, politely, in the dark"],
  lace: ["nowhere anyone can confirm", "the Veil Steps, selling the morning's truths", "the Veil Steps, arranging the evening's", "everywhere the lamplight doesn't reach"],
  ana: ["walking Pip to the fish market before her shift", "on the rope-walk, hands moving faster than talk", "carrying supper up to the garret", "mending nets by the garret window, list open beside her"],
  fen: ["fronting bail at the Watch house steps, cheerfully", "at the cargo exchange, weighing other people's urgency", "at the Gull, buying information at retail", "in his back room, where the second set of books lives"],
  verity: ["saying the dawn office, then taking the cells their letters", "in the Salt Cells, hearing the men the harbor forgot", "arguing a sentence down in a courtroom doorway", "writing petitions by lamplight, in a hand like wire"],
  roan: ["posting the day's papers on the board at the Gull", "at the bounty board, paying out in bitten coins", "walking the warrens, checking his papers against the streets", "at the Gull, one ear on every conversation about money owed"],
  ivo: ["somewhere between the Steps and the river", "running Lace's morning messages, unseen", "listening on the Steps, knitting nothing", "in the fog, being a rumor with good shoes"],
  harrow: ["taking his constitutional, first part — factors set their clocks", "in the Guild hall, receiving the day like a tenant", "taking his constitutional, second part, slower", "at home above the Row, reading the harbor's accounts like a novel"],
  tammas: ["in the Salt Cells' yard, describing the garden to the new men", "in the yard, tending beans that mostly exist", "telling the escape archive to whoever earned a chapter", "in his cell, patient as geology"],
  rook: ["receiving the night's small accounts", "on the Row, being underestimated at a professional level", "visiting debtors with a smile that files paperwork", "in the counting-house, reading Vex's book — and writing her own"],
  cassian: ["leaving a house you were about to visit", "taking tea with someone whose life is about to change", "on the harbor steps, watching the water like a man reading proofs", "nowhere. Then, in the morning, several people report dreams about him"],
  mirela: ["at the tide bell before the first water moves", "in the Drowned Quarter, reading the waterline marks", "walking the Quarter's roofs and causeways at the slack", "in the drowned chapel, keeping the unnamed dead company"],
  cato: ["at the Harbor Board, chalking the day's first nails", "at the board, hearing complaints and judging them in the open", "at the Gull, one stool, watching the board's day come home", "at home above the rope-walk, mending the board's book by lamplight"],
  nadia: ["at the Pits, opening the ladder for the dawn bouts", "in the circle, chalk in hand, calling the day honest", "at the Gull, holding the fighters' court", "at the Pits, alone, sweeping the circle she will not let anyone else sweep"],
  sef: ["at the Gilded Hammer, appraising the night's first lot", "in the Market's back rooms, where provenance is argued", "at the block, warming the room with courtesy", "counting the night's take, alone, every coin named aloud"],
  runa: ["at the Registry, opening the great book before the clerks arrive", "in the Registry's hearing room, where the count is defended", "walking a district with the book, correcting it in person", "at the Registry, ruling tomorrow's pages in her exact hand"],
};

export function npcWhereabouts(npcId: NpcId, phase: number): string {
  const row = WHEREABOUTS[npcId];
  return row[Math.min(3, Math.max(0, phase))] ?? row[1];
}

/** Who grieves — and who blames you — when a character dies. */
export const CLOSE_TIES: Partial<Record<NpcId, NpcId[]>> = {
  tomas: ["joren", "nessa", "pip"],
  joren: ["tomas", "yara"],
  isolde: ["yara"],
  yara: ["isolde", "joren"],
  mara: ["pip", "kasper", "bram"],
  pip: ["mara", "tomas", "ines", "ana"],
  sella: ["kasper"],
  kasper: ["sella", "nessa", "mara"],
  nessa: ["tomas", "kasper", "anselm"],
  anselm: ["ines", "odessa", "nessa"],
  ines: ["anselm", "pip"],
  odessa: ["anselm", "bram"],
  bram: ["odessa", "mara"],
  vex: ["corin", "lace"],
  corin: ["vex"],
  lace: ["vex"],
  ana: ["pip", "tomas", "mara"],
  fen: ["kasper", "sella"],
  verity: ["anselm", "tammas"],
  roan: ["nessa"],
  ivo: ["lace"],
  harrow: ["sella"],
  tammas: ["verity", "tomas"],
  rook: ["vex", "corin"],
};

// ---------------- Codex & the story so far ----------------

/** How much of a character's truth the player has earned, 0–3:
 *  0 name & role · 1 personality · 2 the first half of their backstory ·
 *  3 the whole of it. The dead are fully known — death opens every file. */
export function codexStage(s: GameState, npcId: NpcId): 0 | 1 | 2 | 3 {
  if (s.dead.includes(npcId)) return 3;
  const v = Math.abs(s.relationships[npcId] ?? 0);
  const isAlly = s.allies.includes(npcId);
  if (v >= 60 || (isAlly && (s.loyalty[npcId] ?? 0) >= 55)) return 3;
  if (v >= 35 || isAlly) return 2;
  if (v >= 15) return 1;
  return 0;
}

/** The backstory portion a codex stage has unlocked. */
export function codexBackstory(info: { backstory: string }, stage: 0 | 1 | 2 | 3): string {
  if (stage >= 3) return info.backstory;
  if (stage < 2) return "";
  const sentences = info.backstory.match(/[^.!?]+[.!?]+/g) ?? [info.backstory];
  const half = Math.max(1, Math.ceil(sentences.length / 2));
  return sentences.slice(0, half).join(" ").trim();
}

/** "Your Story So Far" — a recap woven from the run's own chronicle,
 *  deaths, quests, and standing. Nothing here is invented; it's the
 *  record, read back in prose. */
export function storySoFar(s: GameState): string[] {
  const cls = classById(s.playerClass);
  const past = pastById(s.past);
  const out: string[] = [];
  out.push(
    `Day ${s.day} of ${s.wardenName ? `${s.wardenName}'s` : "your"} wardenship${cls ? `, walked as ${cls.name} — ${cls.epithet}` : ""}${past ? `, by one the harbor first knew as ${past.name.toLowerCase()} — ${past.epithet.toLowerCase()}` : ""}. ` +
      `${s.decisions} decisions deep, the harbor calls you ${s.karma >= 25 ? "merciful" : s.karma <= -25 ? "hard" : "pragmatic"}, ` +
      `your name ${s.reputation >= 55 ? "spoken warmly" : s.reputation <= 28 ? "spoken carefully, or not at all" : "still being decided"} from the crane rows to the counting-houses.`,
  );
  if (s.heat >= 25) {
    out.push(
      s.heat >= 50
        ? `And the Watch is looking for you in earnest — wanted level ${Math.round(s.heat)}, patrols briefed, stalls shuttering when you pass. Whatever the harbor thinks of you, the law has made up its mind.`
        : `The Watch has begun keeping a page on you — wanted level ${Math.round(s.heat)}. Not a hunt. Not yet. A page.`,
    );
  }
  const done = QUESTS.filter((q) => s.quests[q.id] === "done");
  const failed = QUESTS.filter((q) => s.quests[q.id] === "failed");
  if (done.length > 0 || failed.length > 0) {
    const parts: string[] = [];
    if (done.length > 0)
      parts.push(`tasks kept: ${done.map((q) => q.title).join("; ")}`);
    if (failed.length > 0)
      parts.push(`tasks the harbor settled without you: ${failed.map((q) => q.title).join("; ")}`);
    out.push(`The work of the post — ${parts.join(". And ")}.`);
  }
  if (s.deaths.length > 0) {
    out.push(
      `The memorial roll reads: ${s.deaths
        .map((d) => {
          const n = CAST.find((c) => c.id === d.npcId);
          return `${n?.name ?? d.npcId} (day ${d.day} — ${d.cause.toLowerCase()})`;
        })
        .join("; ")}. The city does not forget its dead, and neither does this page.`,
    );
  }
  const betrayals = s.flags.filter((f) => f.startsWith("betrayed_by_"));
  if (betrayals.length > 0) {
    out.push(
      `You have been sold before: ${betrayals
        .map((f) => CAST.find((c) => c.id === f.replace("betrayed_by_", ""))?.name ?? "an ally")
        .join(", ")} carried your business to the Pale Ledger. The harbor noticed. So did you.`,
    );
  }
  const alive = CAST.filter((c) => !s.dead.includes(c.id));
  const friend = alive.reduce<(typeof CAST)[number] | null>(
    (best, c) =>
      (s.relationships[c.id] ?? 0) > (best ? (s.relationships[best.id] ?? 0) : -Infinity)
        ? c
        : best,
    null,
  );
  const enemy = alive.reduce<(typeof CAST)[number] | null>(
    (worst, c) =>
      (s.relationships[c.id] ?? 0) < (worst ? (s.relationships[worst.id] ?? 0) : Infinity)
        ? c
        : worst,
    null,
  );
  const bits: string[] = [];
  if (friend && (s.relationships[friend.id] ?? 0) > 0)
    bits.push(`${friend.name.split(" ")[0]} stands closest to you (${s.relationships[friend.id]})`);
  if (enemy && (s.relationships[enemy.id] ?? 0) < 0)
    bits.push(`${enemy.name.split(" ")[0]} would smile at your funeral (${s.relationships[enemy.id]})`);
  if (s.allies.length > 0)
    bits.push(
      `your sworn allies are ${s.allies
        .map((a) => CAST.find((c) => c.id === a)?.name.split(" ")[0] ?? a)
        .join(" and ")}`,
    );
  if (bits.length > 0) out.push(`Where you stand: ${bits.join("; ")}.`);
  const recent = s.chronicle.slice(-3);
  if (recent.length > 0) {
    out.push(
      `Most recently: ${recent.map((e) => `${e.sceneTitle} — ${e.action}`).join("; ")}. The bell, as always, is listening for what comes next.`,
    );
  }
  return out;
}

// ---------------- People, feats, the rival, and home talk ----------------

/** Whose house each soul's bread is buttered by — shown on the People
 *  page. Some belong to no house, which in Vesskar is its own faction. */
export const NPC_FACTIONS: Partial<Record<NpcId, string>> = {
  mara: "The Lantern Fleet (her own)",
  isolde: "The City Watch",
  yara: "The City Watch",
  tomas: "The Dock Crews",
  joren: "The Dock Crews",
  pip: "The harbor itself",
  sella: "The Merchant Guild",
  kasper: "The Night Market (his own)",
  nessa: "The Drowned Gull — neutral ground",
  bram: "The river",
  odessa: "The Bell Temple",
  anselm: "The Bell Temple",
  ines: "The lower wards",
  vex: "The Pale Ledger",
  corin: "The Pale Ledger",
  lace: "No house — every house",
  ana: "The Dock Crews — and the garret",
  fen: "The Cargo Exchange (his own)",
  verity: "The Bell Temple — the cells' advocate",
  roan: "The Bounty Board (the Gull)",
  ivo: "The Veil Steps — Lace's own",
  harrow: "The Merchant Guild — its root",
  tammas: "The Salt Cells",
  rook: "The Pale Ledger — rising",
  mirela: "The Drowned Quarter — its own keeper",
  cato: "The Harbor Board (his own)",
  nadia: "The Pits (her own)",
  sef: "The night sales (his own)",
  runa: "The Registry — the count",
};

/** A one-line summary of an Effects block, for quest rewards and the
 *  like: "+20 gold · Reputation +6 · Nessa +15". */
export function rewardSummary(e: Effects): string {
  const parts: string[] = [];
  if (e.gold) parts.push(`${e.gold > 0 ? "+" : ""}${e.gold} gold`);
  if (e.reputation) parts.push(`Reputation ${e.reputation > 0 ? "+" : ""}${e.reputation}`);
  if (e.karma) parts.push(`Karma ${e.karma > 0 ? "+" : ""}${e.karma}`);
  if (e.power) parts.push(`Power ${e.power > 0 ? "+" : ""}${e.power}`);
  if (e.wealth) parts.push(`Wealth ${e.wealth > 0 ? "+" : ""}${e.wealth}`);
  if (e.health) parts.push(`Health ${e.health > 0 ? "+" : ""}${e.health}`);
  if (e.npcs) {
    for (const [id, d] of Object.entries(e.npcs)) {
      if (!d) continue;
      const n = CAST.find((c) => c.id === id);
      parts.push(`${n?.name.split(" ")[0] ?? id} ${d > 0 ? "+" : ""}${d}`);
    }
  }
  if (e.factions) {
    for (const [id, d] of Object.entries(e.factions)) {
      if (!d) continue;
      parts.push(`${FACTION_NAMES[id as FactionId].replace("The ", "")} ${d > 0 ? "+" : ""}${d}`);
    }
  }
  if (e.items) {
    for (const [id, d] of Object.entries(e.items)) {
      if (!d) continue;
      const it = itemById(id);
      parts.push(`${d > 0 ? "+" : "−"}${Math.abs(d)} ${it?.name ?? id}`);
    }
  }
  return parts.length > 0 ? parts.join(" · ") : "The harbor's gratitude";
}

/** What a market item actually does, in one plain line — heal amounts,
 *  buffs, cures, and what a weapon means on your hip. */
export function itemEffectSummary(item: ItemDef): string {
  const parts: string[] = [];
  if (item.food)
    parts.push(
      `Food (${item.food.tier} tier): answers ${item.food.fill} hunger when eaten${item.food.mood > 0 ? `, mood ${item.food.mood > 0 ? "+" : ""}${item.food.mood}` : ""}${item.food.spoilDays > 0 ? ` · keeps ${item.food.spoilDays} dawn${item.food.spoilDays === 1 ? "" : "s"}` : " · keeps indefinitely"}`,
    );
  if (item.use?.health) parts.push(`Restores ${item.use.health} Health when used`);
  if (item.use?.karma) parts.push(`Karma ${item.use.karma > 0 ? "+" : ""}${item.use.karma} when used`);
  if (item.curesInjury) parts.push("Treats your oldest lingering injury");
  if (item.useBuff === "well_fed")
    parts.push("Well-fed for 4 decisions: fatigue builds at half speed, +3 Health each");
  if (item.useBuff === "tonic_steadied")
    parts.push("Steadied for 3 decisions: trouble costs 20% less Health and gold");
  if (item.useBuff === "second_sight")
    parts.push("Second Sight for 6 decisions: trouble costs 25% less Health and gold");
  if (item.useBuff === "gilded_tongue")
    parts.push("Gilded Tongue for 6 decisions: prices bend your way, buying and selling");
  if (item.useBuff === "iron_blood")
    parts.push("Iron Blood for 5 decisions: every mend heals 10 more");
  if (item.use?.wealth) parts.push(`Wealth +${item.use.wealth} when used`);
  if (item.use?.power) parts.push(`Power +${item.use.power} when used`);
  if (item.use?.reputation) parts.push(`Reputation +${item.use.reputation} when used`);
  if (item.use?.gold) parts.push(`Spends as ${item.use.gold} gold, once`);
  if (item.allyBoost)
    parts.push(`Shared strength: using it also lifts every sworn ally (+${item.allyBoost} Loyalty and regard)`);
  if (item.id === "grave_salt") parts.push("Carried: trouble costs 15% less");
  if (item.id === "mended_coat") parts.push("Carried: trouble costs 20% less");
  if (item.id === "widows_veil") parts.push("Carried: Reputation gains grow");
  if (item.id === "button_of_state") parts.push("Carried: Reputation gains grow, twice over");
  if (item.id === "stormglass_eye") parts.push("Carried: Power gains grow");
  if (item.id === "drowned_lantern") parts.push("Carried: allies' errands go right 15% more often");
  if (item.id === "creditors_cord") parts.push("Carried: selling pays 20% more");
  if (item.id === "passengers_umbrella") parts.push("Carried: travel trouble comes half as often");
  if (item.id === "second_coin") parts.push("Carried: Power gains grow; allies' errands go right 10% more often");
  if (item.id === "harbor_medal") parts.push("Carried: Reputation gains grow");
  if (item.id === "gilded_abacus") parts.push("Carried: selling pays 10% more");
  if (item.id === "ferrymans_token") parts.push("Carried: allies' errands go right 10% more often");
  if (item.id === "salt_key") parts.push("Carried: trouble costs 10% less");
  if (item.exclusive === "eel") parts.push("Back-room goods — never on an honest shelf");
  else if (item.exclusive) parts.push("Sold by one of the harbor's five strangers — nowhere else, ever");
  if (item.rewardOnly) parts.push("Earned as an honor — never sold anywhere, by anyone");
  if (item.gear && item.kind === "Weapon")
    parts.push("Carried = armed: the night picks softer targets, and some doors only open to a Warden who looks ready");
  if (item.id === "lockpick_set")
    parts.push("Carried: opens options in the night that stay shut for honest folk");
  if (item.id === "ledger_charm") parts.push("Carried: 15% off at the stalls");
  if (item.id === "guild_ring")
    parts.push("Carried: Reputation gains grow, merchants shave 5%");
  if (item.kind === "Goods" && item.gear !== true && !item.food)
    parts.push("Trade goods: buy low in one district, sell dear in another");
  if (item.gear) parts.push("Gear — own it once, carry it always; stashing it shelves its strength");
  return parts.join(" · ");
}

// ---------------- Feats (achievements) ----------------

export interface FeatDef {
  id: string;
  name: string;
  desc: string;
  /** Run-based test, checked whenever a run is saved. Cross-ledger
   *  feats (ending counts) are judged at display time instead. */
  test?: (s: GameState) => boolean;
}

export const FEATS: FeatDef[] = [
  {
    id: "first_steps",
    name: "First Steps on the Crane Rows",
    desc: "Make your first decision as Warden.",
    test: (s) => s.decisions >= 1,
  },
  {
    id: "ten_days",
    name: "Ten Days of the Seal",
    desc: "Keep a Warden alive and ruling to day 10.",
    test: (s) => s.day >= 10,
  },
  {
    id: "full_house",
    name: "A Full House",
    desc: "Hold both ally slots at once — two souls sworn to your service.",
    test: (s) => s.allies.length >= 2,
  },
  {
    id: "foe_bound",
    name: "The Bound Foe",
    desc: "Bind a sworn enemy (regard −50 or worse) into your service as an ally.",
    test: (s) => s.flags.includes("bound_a_foe"),
  },
  {
    id: "betrayed_standing",
    name: "Sold, and Still Standing",
    desc: "Be betrayed by an ally to the Pale Ledger — and still be Warden after it.",
    test: (s) => s.flags.some((f) => f.startsWith("betrayed_by_")),
  },
  {
    id: "quest_keeper",
    name: "The Task-Keeper",
    desc: "Complete four of the harbor's tasks in a single run.",
    test: (s) =>
      Object.values(s.quests).filter((q) => q === "done").length >= 4,
  },
  {
    id: "deep_purse",
    name: "A Purse That Bites Back",
    desc: "Hold 120 gold at once.",
    test: (s) => s.gold >= 120,
  },
  {
    id: "hunted_standing",
    name: "Hunted, and Still Standing",
    desc: "Reach a Wanted level of 75 — Hunted — without the run ending.",
    test: (s) => s.heat >= 75,
  },
  {
    id: "house_proud",
    name: "The Warden's House",
    desc: "Raise your home to its fullest: a house the harbor knows by name.",
    test: (s) => s.base.level >= 3,
  },
  {
    id: "wide_wanderer",
    name: "Every Street of Vesskar",
    desc: "Stand in all five districts in a single run.",
    test: (s) => s.visited.length >= 5,
  },
  {
    id: "no_blood",
    name: "Clean Hands at the End",
    desc: "Finish a run with no one on its memorial roll.",
    // judged at the ending, in the finish handler
  },
  {
    id: "three_roads",
    name: "Three Roads Walked",
    desc: "Find three different endings across your ledgers.",
    // judged across ledgers at display time
  },
  {
    id: "banked",
    name: "Money That Sleeps Safe",
    desc: "Hold 100 gold in the Counting-House vault, where no mugger's hand can reach it.",
    test: (s) => s.bank.savings >= 100,
  },
  {
    id: "shadow_watcher",
    name: "Counting the Strings",
    desc: "Gather six hard facts about the man behind the villain.",
    test: (s) => s.shadow.clues.length >= 6,
  },
  {
    id: "even_handed",
    name: "The Even Hand",
    desc: "Walk the neutral road — courted by both sides, owned by neither.",
    test: (s) => s.path === "neutral",
  },
];

// ---------------- The rival: Sable Rook ----------------

/** Vex Halloran does not only wait. He invests. Sable Rook is the
 *  Ledger's rising hand — a climber whose road bends away from yours:
 *  the kinder you rule, the crueler she climbs; the harder you rule,
 *  the more she plays the beloved alternative the city could choose
 *  instead. Either way, she is being built to replace you. */
export const RIVAL = {
  name: "Sable Rook",
  title: "The Creditor's rising hand",
  intro:
    "Once a counting-house clerk who audited debtors the way other people read fortunes. Vex noticed her the way weather notices a roof. Now she collects for the Pale Ledger with a smile the lower wards are learning to fear — or to love, depending on which Warden they've been given to compare her to.",
};

export function rivalStance(s: GameState): { label: string; text: string } {
  if (s.karma >= 20) {
    return {
      label: "The Knife",
      text: "Your mercy is her market. Every widow you spare, Rook visits with the Ledger's arithmetic and a lesson about what kindness costs. The harbor is being taught that your soft heart is her sharpest tool.",
    };
  }
  if (s.karma <= -20) {
    return {
      label: "The Alternative",
      text: "Your hardness is her halo. Rook brings soup where your name brings fear, and pays small debts in public, smiling. The harbor is being taught it could have a kinder master — hers.",
    };
  }
  return {
    label: "The Climber",
    text: "You give her no easy story to sell, so she climbs the plain way: debt by debt, door by door, always one season behind your shadow and gaining.",
  };
}

// ---------------- Ally conversations (at home) ----------------

export interface TalkReply {
  label: string;
  response: string;
  effects: Effects;
}

export interface TalkStage {
  prompt: string;
  replies: TalkReply[];
}

/** Two real conversations per soul, taken at home, in quiet. They open
 *  the person's backstory in pieces — and what you say back moves
 *  Loyalty, the meter that decides whether they stay. */
export const ALLY_TALKS: Partial<Record<NpcId, TalkStage[]>> = {
  mara: [
    {
      prompt:
        "Mara turns her cup in slow circles. \"You know what my father smuggled, the winter they hanged him? Fever medicine. Guild-priced beyond reach, so he ran it at cost.\" She watches you over the rim. \"That's the whole family religion, Warden. What's yours?\"",
      replies: [
        {
          label: "\"Feed people first. Argue about the law after.\"",
          response:
            "Something in her face unlocks. \"Careful,\" she says. \"Keep talking like that and the fleet's yours on the nights it counts.\" She pours you the good measure, which for Mara is a sacrament.",
          effects: { loyalty: { mara: 8 }, npcs: { mara: 5 } },
        },
        {
          label: "\"The law. Somebody has to hold the line.\"",
          response:
            "\"Aye,\" she says, dry as ballast. \"He said something like that too — the factor who signed the rope order. Word for word, I think.\" The conversation survives. The warmth limps.",
          effects: { loyalty: { mara: -5 }, npcs: { mara: -3 } },
        },
        {
          label: "\"Honestly? I'm still working it out.\"",
          response:
            "She snorts — then, surprisingly, nods. \"Fourteen years I've run his boat and I'm still working mine out too. Maybe that's the religion.\" She knocks her cup against yours.",
          effects: { loyalty: { mara: 5 } },
        },
      ],
    },
    {
      prompt:
        "\"Ana — Pip's sister — asked me yesterday why I serve a Warden.\" Mara's voice goes flat in the way that means feeling. \"I told her: because this one hasn't made me lie to a kid yet. Don't make me start.\"",
      replies: [
        {
          label: "\"I won't. And if I ever ask — refuse me.\"",
          response:
            "\"Refuse the Warden. In writing, is it?\" But she's smiling into her cup, and the fleet's lanterns burn a little steadier on your side of the water from that night on.",
          effects: { loyalty: { mara: 10 }, npcs: { mara: 4 } },
        },
        {
          label: "\"You serve because it pays, Mara. Don't dress it up.\"",
          response:
            "The cup stops turning. \"Aye,\" she says at last. \"That it does.\" She finishes her drink standing, and the door is polite and cold behind her.",
          effects: { loyalty: { mara: -8 }, npcs: { mara: -5 } },
        },
      ],
    },
  ],
  isolde: [
    {
      prompt:
        "Isolde cleans a blade that is already clean. \"My father was hanged for a bribe he never took. I keep the rope.\" A beat. \"People think it's grief. It's a standard. Everything I do gets measured against that rope.\"",
      replies: [
        {
          label: "\"Then we'll keep the Watch worthy of it.\"",
          response:
            "\"We,\" she repeats, testing the word like a step on ice. It holds. \"See that we do, Warden.\" The blade goes away; something rarer stays in the room.",
          effects: { loyalty: { isolde: 8 }, npcs: { isolde: 5 } },
        },
        {
          label: "\"A clean Watch is a tool. I need tools that work.\"",
          response:
            "\"Tools,\" she says, and the temperature drops a degree. \"My father was not a tool. Remember that when you reach for me.\" She finishes the blade in silence.",
          effects: { loyalty: { isolde: -6 }, npcs: { isolde: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"The factor who framed him — I learned his name at nineteen.\" Isolde's voice is drill-field calm. \"He's old now. Comfortable. Some nights I plan it. Some nights I plan letting it go. I never know which woman I'll be by morning.\"",
      replies: [
        {
          label: "\"When you decide, you won't carry it alone.\"",
          response:
            "For a moment the commander is just a daughter, and the moment is enormous. \"No one has ever said that to me,\" she says quietly. \"Officers offer orders. You offered company.\"",
          effects: { loyalty: { isolde: 10 }, npcs: { isolde: 6 } },
        },
        {
          label: "\"Let it go. Vengeance is a debt that collects you.\"",
          response:
            "\"Pretty words. The Ledger's, I think.\" She stands. \"You keep your philosophy, Warden. I'll keep my rope.\" The door closes like a verdict.",
          effects: { loyalty: { isolde: -7 }, npcs: { isolde: -5 } },
        },
      ],
    },
  ],
  tomas: [
    {
      prompt:
        "Tomas reads names from a worn book — the dockers the Guild called expendable. \"Thirty years I've read these on Bell Day. My brother's in here. Two fingers I lost are not, but they attend anyway.\" He looks up. \"Why do I tell the Warden this?\"",
      replies: [
        {
          label: "\"Because the post should know the names too.\"",
          response:
            "\"Aye.\" He closes the book like a door gently shut. \"Read with me next Bell Day, if the harbor allows. The crews would see it. I would see it.\"",
          effects: { loyalty: { tomas: 8 }, npcs: { tomas: 5 } },
        },
        {
          label: "\"Sentiment doesn't lift cargo, Tomas.\"",
          response:
            "He nods slowly, the way cranes nod before they drop things. \"No, Warden. It only decides who the cargo gets lifted for.\" He takes his book home early.",
          effects: { loyalty: { tomas: -6 }, npcs: { tomas: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"Joren,\" Tomas says, and the name costs him. \"My grandson thinks I taught him patience and he improved it into fire. Some days I think the boy is the bill coming due for everything I didn't fix.\"",
      replies: [
        {
          label: "\"Then we fix it before the bill lands on him.\"",
          response:
            "\"We.\" The old man says it like a rope taking weight. \"You've a crane-man's way of offering, Warden. I'll hold you to it — gently, and forever.\"",
          effects: { loyalty: { tomas: 9 }, npcs: { tomas: 5 } },
        },
        {
          label: "\"If he burns the docks, I'll hang him myself.\"",
          response:
            "The silence afterward has thirty years in it. \"Aye,\" Tomas says at last. \"That's what the last Warden said about sparks. He's in the book too, in his way.\"",
          effects: { loyalty: { tomas: -9 }, npcs: { tomas: -6 } },
        },
      ],
    },
  ],
  sella: [
    {
      prompt:
        "\"I sold my first secret at nine,\" Sella says, delighted, refilling your cup unasked. \"My father's strongbox, contents thereof, traded for a tutor. The Guild raised me the way it raises interest. Tell me, Warden — what did your childhood cost, and who holds the note?\"",
      replies: [
        {
          label: "Tell her the truth about yours.",
          response:
            "She listens the way vaults listen. \"Oh, that's not for sale,\" she decides, almost tender. \"Some entries even I keep off the books. Remember that I can.\"",
          effects: { loyalty: { sella: 8 }, npcs: { sella: 4 } },
        },
        {
          label: "\"Everything about me is already priced, Sella.\"",
          response:
            "\"Then someone underpaid.\" She smiles like a closing door. \"Careless of them. Careless of you to say it where the market can hear.\"",
          effects: { loyalty: { sella: -5 }, npcs: { sella: -3 } },
        },
      ],
    },
    {
      prompt:
        "\"Do you know what I actually keep in the ledgers no one reads?\" Sella's amusement thins into something honest. \"Every powerful name in Vesskar, and what each is hiding. I am the harbor's memory, Warden. Memories get burned in wars. I think about that.\"",
      replies: [
        {
          label: "\"Then you're under my protection. In writing, if you like.\"",
          response:
            "\"In writing,\" she purrs. \"From a Warden. Do you know, I believe that's the first asset anyone's ever offered me at a loss.\" She keeps the cup this time — a trade, and both sides know it.",
          effects: { loyalty: { sella: 10 }, npcs: { sella: 5 } },
        },
        {
          label: "\"Memories that valuable should be shared with the post.\"",
          response:
            "\"Should,\" she agrees pleasantly, and the vault closes without a sound. \"What a lot of shoulds the seal comes with.\"",
          effects: { loyalty: { sella: -8 }, npcs: { sella: -5 } },
        },
      ],
    },
  ],
  pip: [
    {
      prompt:
        "Pip is turning a stolen spoon over and over. \"Ana says I shouldn't steal from your house 'cause you're the Warden. I said the Warden's house is the only one with enough spoons.\" A grin, testing. \"She made me bring it back. Sisters are the worst law there is.\"",
      replies: [
        {
          label: "Let Pip keep the spoon — and send one for Ana.",
          response:
            "The grin goes all the way through the kid. \"Two spoons! We're rich!\" Pip vanishes over your own fence, in your own service, happier than the harbor usually allows. Word travels: the Warden's spoons are safe to steal from, which means the Warden is safe, full stop.",
          effects: { loyalty: { pip: 10 }, npcs: { pip: 6 }, karma: 3 },
        },
        {
          label: "\"Steal from me again and it's the Watch, spoons or not.\"",
          response:
            "The spoon lands on the table like a small bell. \"Yes, Warden.\" Pip goes out the door — the door, not the fence — and something in the house is colder by exactly one kid.",
          effects: { loyalty: { pip: -8 }, npcs: { pip: -6 } },
        },
      ],
    },
    {
      prompt:
        "\"Mum used to sing when the ships came in,\" Pip says, very casual, to the middle distance. \"Ana hums it wrong. I don't tell her. If I tell her she'll stop, and then it's just me remembering it right, alone.\" A shrug too old for the shoulders. \"Anyway.\"",
      replies: [
        {
          label: "\"Hum it for me sometime. Then it won't be alone.\"",
          response:
            "Pip studies you like a lock. \"Maybe,\" the kid says, which from Pip is a sworn oath in three languages. The spoon-turning starts again, slower, almost a tune.",
          effects: { loyalty: { pip: 9 }, npcs: { pip: 5 } },
        },
        {
          label: "\"The past is ballast, Pip. Drop it and sail faster.\"",
          response:
            "\"Ballast keeps the boat from flipping, Warden.\" Pip says it to the spoon, flat and final, and the lesson you meant to teach comes back taught.",
          effects: { loyalty: { pip: -6 }, npcs: { pip: -4 } },
        },
      ],
    },
  ],
  bram: [
    {
      prompt:
        "Bram looks at the river the whole time he talks. \"Six generations poling that crossing. My father went out on it one night and the boat came back polite and empty.\" A slow shrug. \"The river keeps what it's owed. I just drive the boat.\"",
      replies: [
        {
          label: "\"Do you ever want to know what happened?\"",
          response:
            "\"Knowing's a fare too, Warden.\" The old ferryman almost smiles. \"You're the first to offer to pay it with me instead of for me. The boat rides easier for that.\"",
          effects: { loyalty: { bram: 8 }, npcs: { bram: 5 } },
        },
        {
          label: "\"A ferryman who asks nothing is a rare tool.\"",
          response:
            "\"Tool.\" He poles the word out into the dark. \"The river hears everything said in this house, you know. It repeats things, at crossings.\"",
          effects: { loyalty: { bram: -6 }, npcs: { bram: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"The black coins,\" Bram says, without preamble. \"Passengers leave them. One coin, no face, cold as the bottom. I've a jar of thirty years of them.\" He finally looks at you. \"When the jar's full, somebody's crossing is paid for a long way. I hope it isn't yours. I hope that professionally.\"",
      replies: [
        {
          label: "\"If it is, I'll pay my own fare, Bram.\"",
          response:
            "\"Aye. You would.\" He nods like a man setting a stone. \"That's why I told you, and not the last one. He tried to buy the jar.\"",
          effects: { loyalty: { bram: 10 }, npcs: { bram: 5 } },
        },
        {
          label: "\"Sell me the jar. Whatever's in it.\"",
          response:
            "The ferryman stands, unhurried, and the visit is over in the way winter is over a harbor. \"Some things in this city aren't cargo, Warden. I thought you were learning which.\"",
          effects: { loyalty: { bram: -9 }, npcs: { bram: -6 } },
        },
      ],
    },
  ],
  odessa: [
    {
      prompt:
        "Odessa rubs her deaf ear, an old habit. \"Sixteen, I was, when the bell took the hearing on this side. Fair trade, I tell people.\" She grins her graveyard grin. \"Between us? I'd have paid both ears. That bronze has a voice like God's own kettle.\"",
      replies: [
        {
          label: "\"The night it hummed by itself — I believe you.\"",
          response:
            "Her grin goes quiet and real. \"Two hundred years my family keeps that bell, and you're the first Warden to say it plain. The Rills remember who believes them, Warden. So does the bell, maybe.\"",
          effects: { loyalty: { odessa: 9 }, npcs: { odessa: 5 } },
        },
        {
          label: "\"Bells don't hum, Odessa. Men imagine things.\"",
          response:
            "\"Men imagine Warden being a permanent office too.\" She rises, deaf ear toward you, which everyone in the tower swears is a choice. \"Mind how you go, Warden. The stairs are dark and full of facts.\"",
          effects: { loyalty: { odessa: -7 }, npcs: { odessa: -5 } },
        },
      ],
    },
    {
      prompt:
        "\"The night the old Warden died, it hummed for an hour. Hours before the body.\" Odessa's voice drops. \"I never told the council what else I heard in it. A second note. Underneath. Like something answering from under the water.\"",
      replies: [
        {
          label: "\"If it hums again, send for me first. Whatever it costs.\"",
          response:
            "\"First,\" she agrees, and there's a keeper's oath in it. \"Before the council. Before the Temple. The bell and the Warden, like it used to be in my grandmother's time.\"",
          effects: { loyalty: { odessa: 10 }, npcs: { odessa: 6 } },
        },
        {
          label: "\"Keep that story from the streets. Fear is a tax I won't pay.\"",
          response:
            "\"Aye, keep the truth in a drawer, like the last one did with everything.\" She gathers her oil and rope. \"Worked out well for him, as I recall. We found him by the smell.\"",
          effects: { loyalty: { odessa: -8 }, npcs: { odessa: -5 } },
        },
      ],
    },
  ],
  kasper: [
    {
      prompt:
        "\"Confession,\" Kasper says, dealing the cups like cards. \"The ledger I forged — the one that ended my Guild career — erased Fever Winter widows' debts. Houses, Warden. I saved houses and lost a career, and I'd deal the same hand tomorrow.\" He watches you price that.",
      replies: [
        {
          label: "\"The market's safe under my seal, Kasper.\"",
          response:
            "\"Music.\" He deals you the full cup, a market sacrament. \"You know the Guild erased me for the one honest page I ever wrote? Serve a Warden who protects that page. Gladly.\"",
          effects: { loyalty: { kasper: 9 }, npcs: { kasper: 5 } },
        },
        {
          label: "\"A forger's a forger. Watch your hands around my books.\"",
          response:
            "\"Spotless advice.\" His smile stays; the warmth leaves the stall of him. \"I'll keep my hands where the Warden can see them. It's the ones you can't see you should budget for.\"",
          effects: { loyalty: { kasper: -6 }, npcs: { kasper: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"Half the Watch's evidence comes from my stalls. Half the Guild's too.\" Kasper leans in. \"You know what that makes me? The only honest man in Vesskar: I sell to everyone, so I belong to no one. The day I belong to someone, I start lying. Even to you. Especially to you.\"",
      replies: [
        {
          label: "\"Then stay everyone's. Just eat at my table.\"",
          response:
            "He laughs, genuinely startled. \"A Warden who doesn't try to own the market — do you know what that's worth? More than the market.\" He eats. The not-belonging stays, and so does he.",
          effects: { loyalty: { kasper: 10 }, npcs: { kasper: 5 } },
        },
        {
          label: "\"Everyone belongs to someone eventually. Choose well.\"",
          response:
            "\"Threats in my own kitchen. Bold.\" The cups gather themselves. \"I've been erased once, Warden. The second time, I choose the eraser. Remember you said that here.\"",
          effects: { loyalty: { kasper: -9 }, npcs: { kasper: -6 } },
        },
      ],
    },
  ],
  yara: [
    {
      prompt:
        "Yara reads every order twice — you've seen her do it. Tonight she says why. \"My brother runs with Joren's hotheads. Every dock order I carry out, I read once as an officer and once as a sister. One day those readings are going to fight. I think about which one wins.\"",
      replies: [
        {
          label: "\"If that day comes, bring it to me before it brings you down.\"",
          response:
            "Her shoulders drop a full inch. \"Isolde would give me an order. You gave me a door.\" She salutes — then, awkward and real, shakes your hand instead.",
          effects: { loyalty: { yara: 9 }, npcs: { yara: 5 } },
        },
        {
          label: "\"The uniform wins, Lieutenant. That's the whole answer.\"",
          response:
            "\"Yes, Warden.\" The salute is perfect and empty. \"It's always the answer, right up until the night it isn't. I'll let you know how it goes. From whichever side of the line I'm standing on.\"",
          effects: { loyalty: { yara: -7 }, npcs: { yara: -5 } },
        },
      ],
    },
    {
      prompt:
        "\"Isolde talked me out of a riot once, instead of charging in. Seventeen, I was, all fire.\" Yara smiles at the memory. \"She said: 'Anyone can be a wall, Yara. Be a door.' I joined the Watch to learn how she did that. Still learning.\"",
      replies: [
        {
          label: "\"She's lucky to have you guarding her blind side.\"",
          response:
            "\"We guard each other's. That's the whole Watch, on its good days.\" She says it like a creed she's choosing, and includes you in it with a look.",
          effects: { loyalty: { yara: 8 }, npcs: { yara: 4 } },
        },
        {
          label: "\"Sentiment. The Watch needs blades, not doors.\"",
          response:
            "\"Blades.\" She picks up her own, checks the edge, finds the conversation wanting. \"I'll remember the Warden's doctrine. So will my brother, probably. Word travels downhill.\"",
          effects: { loyalty: { yara: -6 }, npcs: { yara: -4 } },
        },
      ],
    },
  ],
  anselm: [
    {
      prompt:
        "Anselm's hands are steady around the soup ladle; they always are. \"I was a soldier once, in a war nobody here names. Came home with a head full of screaming. The chapel was the only quiet room in Vesskar.\" He serves you first, always first. \"Soup, then judgment never. That's the whole theology, Warden.\"",
      replies: [
        {
          label: "\"The harbor's lucky its quiet room has you in it.\"",
          response:
            "\"The harbor's lucky it has a Warden who eats in it.\" He sits, finally, and eats with you like a man whose prayers were just answered in a minor, sufficient key.",
          effects: { loyalty: { anselm: 8 }, npcs: { anselm: 5 } },
        },
        {
          label: "\"The Temple's loyalty matters to the post, Father. Remember it.\"",
          response:
            "The ladle pauses. \"I treat smuggler and watchman on adjacent cots, Warden. The day the post asks me to triage by loyalty, I'll remember this conversation. So will the cots.\"",
          effects: { loyalty: { anselm: -6 }, npcs: { anselm: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"Everyone confesses eventually, in the infirmary. Fever strips the varnish.\" Anselm's voice is gentle and terrible. \"I have heard the harbor's whole heart, Warden. If you ever need to know whether you're the man they say you are — ask me. I'll tell you true, and keep the telling sealed.\"",
      replies: [
        {
          label: "\"One day I will. And I'll hold you to 'true.'\"",
          response:
            "\"Then I'll pray for that day to be kind to both of us.\" He says it without flinching, and the offer settles into the house like a kept promise.",
          effects: { loyalty: { anselm: 10 }, npcs: { anselm: 5 } },
        },
        {
          label: "\"Confessions are leverage, Father. Don't waste them on seals.\"",
          response:
            "\"Sealed is the word, Warden. Sealed.\" He rises with the pot. \"Soup's done. So, I think, is something else.\" The infirmary's warmth goes out the door with him in a way the fire doesn't explain.",
          effects: { loyalty: { anselm: -9 }, npcs: { anselm: -6 } },
        },
      ],
    },
  ],
  nessa: [
    {
      prompt:
        "Nessa wipes a glass that doesn't need it. \"My husband borrowed from the Ledger to refit his boat. The boat came home. He didn't. Then the Ledger came for the Gull.\" Her smile is a locked door with light under it. \"I paid them in coin, information, and years. I never say in which proportions.\"",
      replies: [
        {
          label: "\"The Gull is neutral ground under my seal. Permanently.\"",
          response:
            "\"Permanently is a big word in this harbor.\" She pours the good bottle, the one without a label. \"Drink, Warden. Neutral ground just got a garrison, and for once I don't mind the uniform.\"",
          effects: { loyalty: { nessa: 9 }, npcs: { nessa: 5 } },
        },
        {
          label: "\"Information is the interesting proportion, Nessa.\"",
          response:
            "The glass stops mid-wipe. \"Is it.\" The Gull's warmth recedes like tide. \"Then you'll understand when the proportions at this table change too. Everything's priced here, Warden. Even that look.\"",
          effects: { loyalty: { nessa: -7 }, npcs: { nessa: -5 } },
        },
      ],
    },
    {
      prompt:
        "\"Everyone asks what I do with what I hear.\" Nessa sets down two cups, though you didn't order. \"The truth? Mostly I keep it. A secret kept is a debt everyone owes you forever. A secret spent is a coin — gone. I am a very rich woman, Warden, in the only currency that never devalues.\"",
      replies: [
        {
          label: "\"Keep mine too, then. All of them.\"",
          response:
            "She slides your cup across with something almost like respect. \"Already in the vault, Warden. You're poorer at secrets than you think and richer in them than you know. Drink.\"",
          effects: { loyalty: { nessa: 10 }, npcs: { nessa: 5 } },
        },
        {
          label: "\"A vault that full is a target, not a fortune.\"",
          response:
            "\"Everything's a target to a Warden with a hammer.\" She takes your cup back, still full — the Gull's coldest sentence. \"Mind the step out. It's where the last Warden's luck turned too.\"",
          effects: { loyalty: { nessa: -8 }, npcs: { nessa: -5 } },
        },
      ],
    },
  ],
  joren: [
    {
      prompt:
        "Joren comes down off your own roof beams like weather. \"Gran says I learned the wrong lesson from his stories. He taught 'never again' and I heard 'now.'\" The grin is Tomas' grin with all the patience burned off. \"Which of us is right, Warden? You've seen the docks.\"",
      replies: [
        {
          label: "\"You're both right. That's why it's dangerous.\"",
          response:
            "The grin falters into something younger and more honest. \"Gran says that too, damn him.\" Joren sits — actually sits — and eats like a person instead of a fuse, for one whole evening.",
          effects: { loyalty: { joren: 8 }, npcs: { joren: 5 } },
        },
        {
          label: "\"He is. Fire like yours gets boys hanged, Joren.\"",
          response:
            "\"Boys.\" He's up the beam and gone into the rafters' dark before the word settles. \"Tell Gran his Warden sends regards. He'll know what it cost.\"",
          effects: { loyalty: { joren: -8 }, npcs: { joren: -5 } },
        },
      ],
    },
    {
      prompt:
        "\"You want to know what the young crews actually want? Not charity. Not even the docks.\" Joren's voice drops, and for once there's no performance in it. \"We want one morning where the crane crews' kids eat before the Guild's ledgers do. That's the whole revolution, Warden. It's embarrassingly small.\"",
      replies: [
        {
          label: "\"Then let's make that morning happen. Quietly, and for good.\"",
          response:
            "\"Quietly.\" He laughs, startled into respect. \"Gran's way. The seal's way, maybe. All right, Warden — show me quiet that works, and I'll show you fire that waits.\"",
          effects: { loyalty: { joren: 10 }, npcs: { joren: 6 } },
        },
        {
          label: "\"Small revolutions get big funerals. Stand down.\"",
          response:
            "\"Stand down,\" he repeats, tasting the phrase like bad fish. \"The crews will love hearing the Warden's recipe: smaller dreams. I'll be sure to quote you exactly. I run messages, after all.\"",
          effects: { loyalty: { joren: -9 }, npcs: { joren: -6 } },
        },
      ],
    },
  ],
  ines: [
    {
      prompt:
        "Ines removes the mask indoors, for you — which the lower wards would tell you is a state occasion. \"The mask is so the fever can't recognize me,\" she says, deadpan. \"Also so the Guild can't. They've tried to buy me back four times. The offers get kinder as the wards get sicker. Funny arithmetic.\"",
      replies: [
        {
          label: "\"Your prices — 'what you have' — are the post's prices now. I'll back them.\"",
          response:
            "Something clinical in her face warms by a degree, which for Ines is a bonfire. \"Then the wards have a Warden and an apothecary. A dangerous combination, historically. For fevers.\"",
          effects: { loyalty: { ines: 9 }, npcs: { ines: 5 } },
        },
        {
          label: "\"The Guild's offers would make you rich, Ines. I would, in your place.\"",
          response:
            "The mask comes back up — unhurried, final. \"I know you would, Warden. The whole harbor is learning what you would do in everyone's place. It's why they knock on my door at night. Not yours.\"",
          effects: { loyalty: { ines: -8 }, npcs: { ines: -5 } },
        },
      ],
    },
    {
      prompt:
        "\"Fever Winter,\" Ines says. \"I watched factors triple medicine prices while children burned two streets away. I can compound anything, Warden. I cannot compound a reason that was good enough.\" Her hands are perfectly still. \"If it comes again — and it always comes again — where will the seal stand?\"",
      replies: [
        {
          label: "\"Between the factors and the fever. In the street, if I have to.\"",
          response:
            "\"In the street,\" she repeats, and files it somewhere behind the mask she isn't wearing. \"I'll hold you to it at the first cough, Warden. I hold everyone to it. It's my whole personality, apparently.\"",
          effects: { loyalty: { ines: 10 }, npcs: { ines: 6 } },
        },
        {
          label: "\"Prices are prices. Panic is worse than fever.\"",
          response:
            "\"I've buried panic, Warden. It weighs less than a child.\" She stands. \"Your remedies will be at market rate from now on. Both meanings.\"",
          effects: { loyalty: { ines: -9 }, npcs: { ines: -6 } },
        },
      ],
    },
  ],
  corin: [
    {
      prompt:
        "Corin turns his cup with a prize-fighter's ruined knuckles. \"Twenty-nine bouts I won. The thirtieth, the Ledger held my marker, so I lost it on purpose and broke something in myself that doesn't heal straight.\" He says it politely, which makes it worse. \"He offered me a choice after: be collected, or collect. You've guessed the rest.\"",
      replies: [
        {
          label: "\"What would it take to buy your marker back, Corin?\"",
          response:
            "The cup stops. For a second the Collector is a man at a crossroads he paved over years ago. \"No one's ever asked the price of me, Warden. Only the price of my work.\" He doesn't answer. He also doesn't leave.",
          effects: { loyalty: { corin: 9 }, npcs: { corin: 5 } },
        },
        {
          label: "\"A man who sells his fists sells anything. Noted.\"",
          response:
            "\"Noted,\" he agrees, with perfect, terrible courtesy. \"Everything is noted, Warden. That's the Ledger's whole religion. You've learned it faster than most.\"",
          effects: { loyalty: { corin: -6 }, npcs: { corin: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"My sister's school fees,\" Corin says, to the fire. \"Another port. She thinks I work the cranes. Every month I send what collecting pays, and she writes me letters about examinations.\" The politeness cracks, briefly, into a person. \"If the harbor ever turns on me, Warden — the letters. That's all I ask the record to show.\"",
      replies: [
        {
          label: "\"Then the record will show it. Whatever else it shows.\"",
          response:
            "\"You keep strange mercies, Warden.\" He inclines his head — not a servant's bow, a fighter's acknowledgment. \"Strange mercies get remembered in my trade. On both sides of the book.\"",
          effects: { loyalty: { corin: 10 }, npcs: { corin: 6 } },
        },
        {
          label: "\"Sentiment is a handle, Corin. Yours is showing.\"",
          response:
            "The crack seals over like ice on the harbor. \"Yes, Warden. Forgive the lapse.\" He rises, courteous as a closing door, and you understand you have been filed — not forgiven.",
          effects: { loyalty: { corin: -9 }, npcs: { corin: -6 } },
        },
      ],
    },
  ],
  lace: [
    {
      prompt:
        "Lace arranges three cups and drinks from none of them. \"Twenty years ago a Warden drowned at my steps, and his widow vanished into the city's blind spots.\" Her amusement is theatrical and three sentences deep. \"Everyone asks if I'm her. Nobody asks the better question: why the city needed her to exist.\"",
      replies: [
        {
          label: "\"Because Vesskar runs on what it can't say aloud.\"",
          response:
            "\"Oh, well done.\" Genuine delight, quickly hidden. \"Most Wardens answer with my name, which is a guess wearing a costume. You answered with the city. Those, I serve.\"",
          effects: { loyalty: { lace: 9 }, npcs: { lace: 5 } },
        },
        {
          label: "\"Are you her? Answer plainly, for once.\"",
          response:
            "\"Plainly.\" She tastes the word like a bad vintage. \"I never lie, Warden — it's my whole legend. I am simply not obliged to be findable in my answers. You've had your plain answer. It was the question.\" The visit ends in riddles and chill.",
          effects: { loyalty: { lace: -6 }, npcs: { lace: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"My one rule is famous: Lace never lies.\" She finally drinks — from a fourth cup you didn't see poured. \"Do you know why it works? Because everyone else does. My facts are the only solid ground in Vesskar, so all sides must come to my steps eventually. Even you. Even him.\" A nod toward Counting-House Row.",
      replies: [
        {
          label: "\"When I come to your steps, I'll pay full price. No Warden's discount.\"",
          response:
            "\"Full price.\" She laughs like a bell in fog. \"Oh, Warden. Do you know, you're the first to offer me the one bribe I accept: being treated as expensive. The steps are yours when you need them.\"",
          effects: { loyalty: { lace: 10 }, npcs: { lace: 5 } },
        },
        {
          label: "\"Ground that solid should belong to the post.\"",
          response:
            "\"Belong.\" The cups vanish into her sleeves like a trick ending. \"Wardens keep trying to own the ground they stand on. It's why the river keeps getting their furniture.\"",
          effects: { loyalty: { lace: -8 }, npcs: { lace: -5 } },
        },
      ],
    },
  ],
  vex: [
    {
      prompt:
        "Vex cannot be your ally — the Creditor does not serve. If he sits in your house at all, it is as a creditor visiting an account. \"Three Wardens I watched, bookkeeper to each. Mercy, law, fear — three flavors of the same failure.\" His courtesy is perfect and arctic. \"You are the fourth flavor, Warden. I am still deciding what to call you.\"",
      replies: [
        {
          label: "\"Call me the one who closes your book.\"",
          response:
            "\"They all say a version of that in the first season.\" He rises, unbothered, almost fond. \"I keep the sayings too. There's a page. Sleep well, Warden — accounts need their rest.\"",
          effects: { npcs: { vex: 3 }, power: 2 },
        },
        {
          label: "\"Call me a partner, Vex. There's a difference.\"",
          response:
            "\"Partner.\" He considers it the way he considers interest. \"How refreshing — the fourth flavor is honesty about appetite. We shall see what it compounds into.\"",
          effects: { npcs: { vex: 6 }, factions: { ledger: 3 } },
        },
      ],
    },
  ],
  ana: [
    {
      prompt:
        "Ana has brought mended nets to the post and stayed, uncharacteristically, after the business was done. \"Everyone asks about Pip,\" she says. \"Nobody asks what it costs to be the one who stays.\" She says it to the window, not to you. \"It costs the same as leaving. It just bills different.\"",
      replies: [
        {
          label: "\"Then let the post carry some of it. That's what it's for.\"",
          response:
            "She looks at you then — really looks, the way she reads rope for wear. \"People keep offering me charity like it's a gift and not a hook,\" she says. \"You're offering a shoulder. That's… different arithmetic.\" She almost smiles. Almost is a lot, from Ana.",
          effects: { loyalty: { ana: 8 }, npcs: { ana: 5 } },
        },
        {
          label: "\"You chose to stay, Ana. Nobody made you.\"",
          response:
            "\"Sixteen years old and a Warden thinks I chose the rope-walk.\" She gathers the nets with terrible gentleness. \"Thank you for the honesty, Warden. I'll return the favor someday.\" The door closes like a held breath.",
          effects: { loyalty: { ana: -7 }, npcs: { ana: -5 } },
        },
      ],
    },
    {
      prompt:
        "\"The list,\" Ana says, and produces it — a folded paper gone soft as cloth, names in copperplate. \"Every kindness since I was eleven. I've repaid forty-one.\" A pause. \"There's one name I keep moving to the bottom. Mara's. Because if I finish the list—\" She stops. \"Nothing. Forget it.\"",
      replies: [
        {
          label: "\"If you finish it, you'll have to decide who you are without it.\"",
          response:
            "Silence, the long kind. Then, quietly: \"Pip said you were smarter than you look. Pip says a lot of things.\" She folds the list away — but slower, like it weighs less than it did.",
          effects: { loyalty: { ana: 9 }, npcs: { ana: 4 } },
        },
        {
          label: "\"Debts are debts. Finish it and be free.\"",
          response:
            "\"Free.\" She says it like a word in a language she's studying. \"You sound like the Ledger with better manners, Warden.\" The nets, the list, and Ana are gone inside a minute.",
          effects: { loyalty: { ana: -6 }, npcs: { ana: -4 } },
        },
      ],
    },
  ],
  fen: [
    {
      prompt:
        "Fenwick has brought his brass scale to your table, uninvited, and is weighing your coins one by one like a man reading a letter. \"You know why I front bail, Warden? Everyone thinks it's the fee.\" He holds a coin to the light. \"It's the promise. A man on bail owes the future good behavior. I'm the future's landlord.\"",
      replies: [
        {
          label: "\"And when they skip, Fen? What do you collect then?\"",
          response:
            "\"Oh, I never collect, love. I refinance.\" His grin is all teeth and genuine affection. \"A skipped bail is just a bigger promise with worse manners. You're learning the trade. That worries me professionally.\"",
          effects: { loyalty: { fen: 7 }, npcs: { fen: 4 } },
        },
        {
          label: "\"You're a parasite with a scale, Fenwick.\"",
          response:
            "\"A parasite,\" Fen says, delighted, pocketing the scale, \"is just a trader whose customer is unwilling. I'll put you down as 'price-sensitive,' Warden. No hard feelings — hard feelings are unsecured debt.\" The door takes his laughter with him.",
          effects: { loyalty: { fen: -6 }, npcs: { fen: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"Serious question, between professionals.\" Fen turns the scale over — there's an inscription underneath, worn almost smooth. \"My mother's. She weighed bread in the Fever Winter and never once — not once, Warden — let the scale lie, even when lying would have fed us.\" He looks up. \"So. Is your seal like that? Or is it like mine?\"",
      replies: [
        {
          label: "\"Like hers. Whatever it costs.\"",
          response:
            "Fen is quiet a moment — a first, possibly a record. \"Then you'll be poor and right, and I'll be rich and nearby,\" he says at last, gently. \"That's the correct arrangement. It's how she would have wanted the harbor set up.\"",
          effects: { loyalty: { fen: 10 }, npcs: { fen: 5 } },
        },
        {
          label: "\"Like yours, Fen. Honest scales are a luxury.\"",
          response:
            "\"Ha!\" He slaps the table. \"There's the Warden the Row talks about.\" But the scale goes back in his pocket a touch faster than it came out, and something in the room has been priced and found light.",
          effects: { loyalty: { fen: -5 }, npcs: { fen: 2 } },
        },
      ],
    },
  ],
  verity: [
    {
      prompt:
        "Sister Verity has come from the cells with her prayer book and a list — not of the condemned, this time, but of the released. \"Three men you sentenced are out this month, Warden. Two are mending nets. One is mending.\" She looks at you steadily. \"I keep both lists. The second one is why I do the work. Which list do you keep?\"",
      replies: [
        {
          label: "\"I keep the record. Every verdict, good and bad, in my own hand.\"",
          response:
            "\"Then we are in the same trade, you and I.\" She almost smiles. \"The record is the beginning of mercy, Warden — nobody can be forgiven what nobody will write down. I'll pray for your pen.\"",
          effects: { loyalty: { verity: 8 }, npcs: { verity: 5 } },
        },
        {
          label: "\"I don't keep lists, Sister. I keep order.\"",
          response:
            "\"Order.\" She closes the book softly. \"The cells are full of men the harbor kept 'order' on, Warden. I will add your sentence to my prayers — the one you're serving, I mean. We are all serving one.\"",
          effects: { loyalty: { verity: -6 }, npcs: { verity: -4 } },
        },
      ],
    },
    {
      prompt:
        "\"Tammas asked after you,\" Verity says. \"Nineteen years, and he asked whether the new Warden reads the petitions or weighs them.\" She folds her hands. \"I told him the truth as I know it. I'd like to keep telling it. What shall I say next time, Warden?\"",
      replies: [
        {
          label: "\"Tell him I read them. And his is on the desk, not the scale.\"",
          response:
            "For the first time, Sister Verity's composure cracks — into something warmer and more dangerous: hope. \"I will tell him exactly that. And Warden — he will know if it's true. Nineteen years teaches a man the weight of paper.\"",
          effects: { loyalty: { verity: 9 }, npcs: { verity: 4, tammas: 4 } },
        },
        {
          label: "\"Tell him petitions are for the guilty with handwriting.\"",
          response:
            "\"I see.\" She rises, and the room is colder in a way that has nothing to do with the fire. \"Then I will tell him nothing, Warden. Silence is also a message, and the cells are fluent.\"",
          effects: { loyalty: { verity: -8 }, npcs: { verity: -5, tammas: -3 } },
        },
      ],
    },
  ],
  roan: [
    {
      prompt:
        "Roan has taken the corner stool — his stool, by the Gull's constitution — and is biting a coin out of habit, thinking. \"You know what the board really is, Warden? It's the harbor's confession. Every paper up there is somebody deciding a stranger's trouble is worth money to end.\" He turns the coin. \"What's your trouble worth, do you think? To end it.\"",
      replies: [
        {
          label: "\"More than I carry. That's why I pay my debts early.\"",
          response:
            "\"Hm.\" He bites the coin again, satisfied. \"That's the first honest answer I've had off a Warden in twenty years of board-keeping. Your name goes in the good column. It's a short column. The pen's older than you.\"",
          effects: { loyalty: { roan: 8 }, npcs: { roan: 5 } },
        },
        {
          label: "\"Post me and find out, Roan.\"",
          response:
            "A long look. \"Careful, Warden. Men have said that as a joke and heard it read back as a posting.\" He pockets the coin. \"Not by me. Not yet. But the board has a long memory and short manners.\"",
          effects: { loyalty: { roan: -5 }, npcs: { roan: -3 } },
        },
      ],
    },
    {
      prompt:
        "\"Took a bolt in the knee, far shore, bringing a man back alive who'd have been simpler dead.\" Roan says it to his ale. \"Everyone asks why alive. Alive, a man can pay, learn, bury his father, raise his kid right. Dead, he's just a story other men spend.\" He looks up. \"You bring yours back alive, Warden. I've noticed. So has the board.\"",
      replies: [
        {
          label: "\"Dead men can't make amends. I need amends more than examples.\"",
          response:
            "\"There it is.\" He raises the ale an inch — a toast, from Roan, is a treaty. \"The board's regard, Warden. It's not coin. It spends better.\"",
          effects: { loyalty: { roan: 9 }, npcs: { roan: 4 } },
        },
        {
          label: "\"Sometimes the example is the whole point, Roan.\"",
          response:
            "\"Aye. Sometimes.\" He sets the ale down unfinished — a thing regulars will talk about. \"I've posted those papers too. Just… count the cost right, Warden. It's never the man on the paper who pays the whole of it.\"",
          effects: { loyalty: { roan: -6 }, npcs: { roan: -3 } },
        },
      ],
    },
  ],
};

/** Round 21: a player can track up to five quests at once — their
 *  objectives, progress, and deadlines ride on the ledger card at the
 *  top of the screen. Three is the floor the design promises; five is
 *  the cap the card can hold without crowding out the story. */
export const MAX_TRACKED_QUESTS = 5;

/** Toggle one quest in or out of the tracked list. Returns the new
 *  list and whether the toggle was refused because the card is full. */
export function toggleTrackedQuestId(
  list: string[],
  id: string,
): { list: string[]; refused: boolean } {
  if (list.includes(id)) {
    return { list: list.filter((x) => x !== id), refused: false };
  }
  if (list.length >= MAX_TRACKED_QUESTS) return { list, refused: true };
  return { list: [...list, id], refused: false };
}

/** A one-line progress readout for an active quest: the def's own
 *  progress line when it has one, "ready" when it can be turned in,
 *  otherwise the plain objective. */
export function questProgressLine(s: GameState, q: QuestDef): string {
  if (q.completeWhen(s)) return "Done — turn it in to claim the reward.";
  if (q.progress) return q.progress(s);
  return q.objective;
}

export interface QuestDef {
  id: string;
  giver: NpcId;
  title: string;
  desc: string;
  objective: string;
  /** Optional live progress line for the quest log and ledger card
   *  (e.g. "Wealth 41 of 55"). Round 21. */
  progress?: (s: GameState) => string;
  availableWhen: (s: GameState) => boolean;
  completeWhen: (s: GameState) => boolean;
  reward: Effects;
  rewardText: string;
  /** Days after accepting before the world settles it without you. */
  deadlineDays?: number;
  failText?: string;
  failEffects?: Effects;
}

export const QUESTS: QuestDef[] = [
  {
    id: "q_full_bellies",
    giver: "nessa",
    title: "Full Bellies at the Gull",
    desc: "Nessa's tavern feeds dock families on credit every winter, and the credit is almost gone. If you open the grain stores to the poor districts, her kitchen can keep feeding them.",
    objective: "Open the grain stores (decided in the Chapter 1 grain scene).",
    availableWhen: () => true,
    completeWhen: (s) => hasFlag(s, "grain_opened"),
    reward: { gold: 20, reputation: 6, npcs: { nessa: 15, tomas: 6 } },
    rewardText: "Nessa pays in coin, gossip, and a standing table: 'The Gull eats when the wards eat, Warden.'",
  },
  {
    id: "q_medicine",
    giver: "ines",
    title: "Medicine for the Wards",
    desc: "Ines treats anyone who comes to her door, but her medicine stores are empty. Show the city that medicine here is for sick people, not just rich ones — starting with one dock kid.",
    objective: "Help Pip in the medicine-thief scene, and get your Karma to 15 or higher.",
    progress: (s) =>
      `Karma ${Math.max(0, s.karma)} of 15${hasFlag(s, "pip_helped") ? " · Pip helped ✓" : " · Pip not helped yet"}`,
    availableWhen: () => true,
    completeWhen: (s) => hasFlag(s, "pip_helped") && s.karma >= 15,
    reward: { gold: 10, items: { harbor_tonic: 1 }, npcs: { ines: 18, pip: 8 } },
    rewardText: "Ines presses a tonic into your hand. 'For the Warden who pays for medicine. The wards notice things like that. So do I.'",
    deadlineDays: 4,
    failText:
      "The fever did not wait while you made up your mind. It killed two more people on the grain deck. Ines Marlowe's door — the one that was open to everyone — stayed shut for a whole day. In the poor districts, that said everything.",
    failEffects: {
      health: -5,
      npcs: { ines: -12, pip: -6 },
      factions: { temple: -5 },
      worldNote: "The fever took two more on the grain deck while the Warden weighed kindness. The lower wards keep the count.",
    },
  },
  {
    id: "q_market_debts",
    giver: "kasper",
    title: "The Market's Debts",
    desc: "Kasper's stall-keepers owe the Pale Ledger more than they can pay, and Corin Ash has started showing up at their stalls in person. Build up your own funds until the Ledger has to take you seriously.",
    objective: "Raise your Wealth score to 55 or higher.",
    progress: (s) => `Wealth ${s.wealth} of 55`,
    availableWhen: () => true,
    completeWhen: (s) => s.wealth >= 55,
    reward: { gold: 25, npcs: { kasper: 15 }, factions: { docks: 5 } },
    rewardText: "Kasper quietly reroutes three stalls' debts through your post instead of the Ledger's. 'Safer creditor, Warden. Much safer.'",
    deadlineDays: 6,
    failText:
      "Corin Ash visited three stalls in one night, polite as always, and now every market debt runs through the Pale Ledger in full. Kasper pays his new creditor and will not meet your eye across the stalls.",
    failEffects: {
      gold: -15,
      npcs: { kasper: -10 },
      factions: { docks: -5, ledger: 5 },
      worldNote: "The Pale Ledger collected the Night Market's debts in full. The market pays a new creditor now, and curses the Warden's name while it counts.",
    },
  },
  {
    id: "q_breathing_room",
    giver: "corin",
    title: "Breathing Room",
    desc: "Corin Ash brings an offer: the Pale Ledger will pause its debt collections in the poor districts — no visits, no pressure — if your post earns the Ledger's respect. The offer lasts five days.",
    objective: "Raise your Pale Ledger standing to 40 within 5 days of taking this quest.",
    progress: (s) => `Pale Ledger standing ${s.factions.ledger} of 40`,
    availableWhen: () => true,
    completeWhen: (s) => s.factions.ledger >= 40,
    reward: { gold: 20, power: 4, npcs: { corin: 10, vex: 6 } },
    rewardText: "Corin delivers the Ledger's word in writing, which for the Ledger is a sacrament: collections in the lower wards are held. 'He respects an account that grows, Warden. Don't make him regret the arithmetic.'",
    deadlineDays: 5,
    failText:
      "The five days ran out, and the Ledger's patience ran out with them. Collections started again in the poor districts that same night, and three dock families were put out of their homes before morning.",
    failEffects: {
      gold: -20,
      npcs: { corin: -8, vex: -5 },
      factions: { docks: -6 },
      worldNote: "The Pale Ledger's deadline passed unanswered. Collections resumed in the lower wards — early, thorough, and blamed on the Warden's silence.",
    },
  },
  {
    id: "q_ring_bell",
    giver: "odessa",
    title: "Let It Ring True",
    desc: "Odessa has watched over a cracked, silent bell for years, and it weighs on her. Get the great bell fixed, hung back up, and rung again.",
    objective: "Get the great bell repaired and rung (decided in the Chapter 1 storm scene).",
    availableWhen: () => true,
    completeWhen: (s) => hasFlag(s, "bell_rung"),
    reward: { reputation: 8, npcs: { odessa: 20, anselm: 8 } },
    rewardText: "Odessa grips your forearm like a rope. 'Four generations, Warden. You hear it tonight, you hear all of us.'",
  },
  {
    id: "q_crews_respect",
    giver: "joren",
    title: "The Crews' Respect",
    desc: "Joren says the young dock crews don't want charity. They want proof that the Warden's post answers to the docks as much as it answers to the Guild.",
    objective: "Raise your Dock Crews standing to 70.",
    progress: (s) => `Dock Crews standing ${s.factions.docks} of 70`,
    availableWhen: () => true,
    completeWhen: (s) => s.factions.docks >= 70,
    reward: { power: 8, npcs: { joren: 18, tomas: 8 } },
    rewardText: "Joren salutes you from the crane top — the crews' salute, two fingers to the bell. It is not obedience. It is better: it is respect.",
  },
  {
    id: "q_clean_house",
    giver: "yara",
    title: "A Clean House",
    desc: "Yara has a list of watchmen who secretly take money from the Pale Ledger, and you are the only person she can take it to. Clean the corruption out of the Watch.",
    objective: "Purge the corrupt watchmen (decided in the Chapter 1 raid scene).",
    availableWhen: () => true,
    completeWhen: (s) => hasFlag(s, "watch_purged"),
    reward: { power: 6, npcs: { yara: 18, isolde: 8 }, factions: { watch: 6 } },
    rewardText: "Yara hands you the last name on her list, already crossed out. 'House is clean, Warden. First time in my life I can say it.'",
  },
  {
    id: "q_ferryman_due",
    giver: "bram",
    title: "The Ferryman's Due",
    desc: "Bram charges one coin per crossing and has not raised the price in thirty years. But someone keeps leaving black iron coins on his dock, and he wants you to know about it before it matters.",
    objective: "Take the black iron coin when it is offered (during your arrival). Bram will want to hear about it.",
    availableWhen: () => true,
    completeWhen: (s) => hasFlag(s, "black_coin"),
    reward: { gold: 15, npcs: { bram: 15 }, power: 4 },
    rewardText: "Bram turns the coin over once and gives it back. 'Keep it, Warden. Spend it slow. There's folks in this harbor paying other people's fares — and one man collecting them.'",
  },
  {
    id: "q_corin_sister",
    giver: "corin",
    title: "A Collector's Errand",
    desc: "Corin Ash asks you for a personal favor, nothing to do with the Ledger: deliver a bolt of good silk to a shipping agent on Counting-House Row. It is for his sister. He cannot be seen doing something kind — the Ledger would use it against him. You can.",
    objective: "Carry a Smuggled Silk Bolt to Counting-House Row while your Pale Ledger standing is 30 or higher, then turn the quest in.",
    progress: (s) =>
      `Ledger standing ${s.factions.ledger} of 30 · silk ${(s.inventory["smuggled_silk"] ?? 0) > 0 ? "carried ✓" : "not carried"} · you are ${s.district === "ledger_row" ? "on Counting-House Row ✓" : "not on Counting-House Row"}`,
    availableWhen: () => true,
    completeWhen: (s) =>
      s.district === "ledger_row" &&
      (s.inventory["smuggled_silk"] ?? 0) > 0 &&
      s.factions.ledger >= 30,
    reward: {
      gold: 18,
      power: 4,
      npcs: { corin: 16, vex: -4 },
      items: { smuggled_silk: -1 },
    },
    rewardText: "The factor takes the silk without a word, but Corin finds you at dusk. 'She'll write that her brother the crane-man sent it.' The courtesy cracks, just once. 'The crane-man thanks you, Warden.'",
  },
  {
    id: "q_lace_names",
    giver: "lace",
    title: "Three True Names",
    desc: "The Widow Lace collects something nobody else can: people, fully known. Learn three people's complete stories and she will treat you as a fellow professional.",
    objective: "Fully learn any three people's stories (Codex stage 3 — reached through deep trust, deep enmity, sworn service, or their death).",
    progress: (s) =>
      `${CAST.filter((c) => codexStage(s, c.id) >= 3).length} of 3 people fully known`,
    availableWhen: () => true,
    completeWhen: (s) =>
      CAST.filter((c) => codexStage(s, c.id) >= 3).length >= 3,
    reward: { gold: 25, power: 6, npcs: { lace: 18 } },
    rewardText: "Lace receives your three names like a sommelier receiving vintages. 'Fully known. How rare, how expensive.' She slides one of hers across in trade — a small one. It is still more than anyone else has ever gotten free.",
  },
  {
    id: "q_bram_crossings",
    giver: "bram",
    title: "Know Your Crossings",
    desc: "Bram says a Warden who only knows the post and the council hall is like a ferryman who only knows one side of the river. Walk the whole city — stand in every district — and learn what you actually rule.",
    objective: "Stand in all five districts: Dockyards, Market Quarter, Temple Quarter, Counting-House Row, and the Veil Steps.",
    progress: (s) => `${Math.min(5, s.visited.length)} of 5 districts visited`,
    availableWhen: () => true,
    completeWhen: (s) => s.visited.length >= 5,
    reward: { gold: 12, reputation: 5, npcs: { bram: 15 } },
    rewardText: "Bram poles you across at dusk and waves off the coin. 'You've stood on every bank of your own river, Warden. Most rulers never do. The crossing's free for them that know the water.'",
  },
  {
    id: "q_ana_list",
    giver: "ana",
    title: "The Garret List",
    desc: "Ana keeps a list of every kindness her family owes. The last line is the garret itself: the Ledger owns the building now, and the rent is a trap. Help Pip for real, and build your funds to 60 gold, and Ana will let you do the one thing nobody has ever done for her family — pay a debt she cannot repay herself.",
    objective: "Help Pip in the medicine-thief scene, and hold 60 gold at one time.",
    progress: (s) =>
      `Gold ${s.gold} of 60${hasFlag(s, "pip_helped") ? " · Pip helped ✓" : " · Pip not helped yet"}`,
    availableWhen: () => true,
    completeWhen: (s) => hasFlag(s, "pip_helped") && s.gold >= 60,
    reward: { gold: 10, items: { fever_bark: 1 }, npcs: { ana: 20, pip: 10 } },
    rewardText: "Ana reads the receipt twice, folds it into the list — not crossed off. Kept. 'You're not on the list, Warden,' she says, 'the list is for debts. You're on the other page.' She does not show you the other page. Pip, mouth full of bread, grins like sunrise.",
  },
  {
    id: "q_fen_cargo",
    giver: "fen",
    title: "Fen's Honest Cargo",
    desc: "Fenwick Aldo wants to know if you can actually trade, or only tax people who do. His terms are simple: work the cargo exchange — buy low, carry the goods, sell high — and complete three trades. 'Every ruler in this city is a merchant who lies about it,' he says. 'Show me an honest one.'",
    objective: "Complete 3 cargo trades at Fen's Cargo Exchange (buying or selling, any goods, any districts).",
    progress: (s) => `${Math.min(3, s.tradesMade)} of 3 cargo trades done`,
    availableWhen: () => true,
    completeWhen: (s) => s.tradesMade >= 3,
    reward: { gold: 20, npcs: { fen: 18, kasper: 6 } },
    rewardText: "Fen weighs your last coin on the little brass scale, nods at its honesty, and slides a fourth across — his own. 'An honest merchant in the Warden's post. The Guild will hate it. I intend to tell them slowly.'",
  },
  {
    id: "q_roan_board",
    giver: "roan",
    title: "The Board's Regard",
    desc: "Roan Ibarra's bounty board pays for the city's unpleasant jobs — and Roan judges everyone who takes them. Finish two board jobs and get paid for both, and your name goes in the column he keeps for people he would personally post bail for.",
    objective: "Finish 2 bounty-board jobs from the Honest Coin panel and get paid for them.",
    progress: (s) =>
      `${Math.min(2, s.flags.filter((f) => f.startsWith("bounty_paid_")).length)} of 2 board jobs paid`,
    availableWhen: () => true,
    completeWhen: (s) =>
      s.flags.filter((f) => f.startsWith("bounty_paid_")).length >= 2,
    reward: { gold: 15, power: 4, npcs: { roan: 18 } },
    rewardText: "Roan bites your payment coin out of old habit, then bites a second one — his own — and gives it to you. 'Board's regard,' he says. 'Spend it anywhere. It spends everywhere. That's the point of regard.'",
  },
];

// ---------------- Allies ----------------

export interface AllyMissionDef {
  id: string;
  name: string;
  desc: string;
  duration: number; // decisions until they return
  reward: Effects;
  fail: Effects;
  rewardText: string;
  failText: string;
  /** If the errand fails, the chance it fails fatally — the ally does not
   *  come home. Pip is always spared; the harbor protects its own weather
   *  vane, and so does this table. */
  risk: number;
}

export const ALLY_MISSIONS: AllyMissionDef[] = [
  {
    id: "m_mercy",
    name: "An errand of mercy",
    desc: "Carry food, medicine, and the Warden's word into the lower wards.",
    duration: 3,
    reward: { karma: 6, reputation: 5 },
    fail: { reputation: -3 },
    rewardText: "comes back muddy and grinning: the wards ate, and your name was blessed at three tables.",
    failText: "comes back empty-handed — the errand went wrong in ways nobody will quite explain.",
    risk: 0.05,
  },
  {
    id: "m_barges",
    name: "Work the night barges",
    desc: "Run cargo on the dark water and bring the Warden's share home.",
    duration: 3,
    reward: { gold: 22, wealth: 5 },
    fail: { gold: -8 },
    rewardText: "slips in before dawn with a strongbox and a smuggler's salute: the night water paid.",
    failText: "comes back with a torn sail and a thinner purse — the Watch was awake, or the river was hungry.",
    risk: 0.22,
  },
  {
    id: "m_whispers",
    name: "Gather whispers",
    desc: "Drink where the harbor talks and bring back what the Pale Ledger is planning.",
    duration: 3,
    reward: { power: 6, reputation: 3 },
    fail: { reputation: -3 },
    rewardText: "returns with names, dates, and one secret worth a small war: the Ledger's next move is yours to spoil.",
    failText: "returns with tavern noise and nothing solid — and the feeling of having been listened to, instead.",
    risk: 0.15,
  },
  {
    id: "m_guard",
    name: "Stand guard at the post",
    desc: "Hold the Warden's post and stores against thieves, collectors, and worse.",
    duration: 3,
    reward: { power: 5, factions: { watch: 4 } },
    fail: { wealth: -5 },
    rewardText: "held the post through two long nights; the stores are untouched and the street feels safer for it.",
    failText: "was drawn away by a decoy shout — and the stores are lighter for it. Somebody planned that.",
    risk: 0.25,
  },
];

export const allyMissionById = (id: string) => ALLY_MISSIONS.find((m) => m.id === id);

/** Friends serve gladly; sworn foes can be bound to serve — for a price.
 *  The dead serve no one. */
export function allyEligibility(s: GameState, npcId: NpcId): "friend" | "foe" | null {
  if (npcId === "vex") return null; // The Creditor does not serve.
  if (npcId === "tammas") return null; // The Salt Cells keep Tammas; he serves no one while the sentence stands.
  if (s.dead.includes(npcId)) return null;
  const v = s.relationships[npcId] ?? 0;
  if (v >= 30) return "friend";
  if (v <= -50) return "foe";
  return null;
}

// ---------------- Random events ----------------

export interface RandomEventChoice {
  id: string;
  label: string;
  detail?: string;
  tone: Tone;
  outcome: string;
  effects: Effects;
  visibleWhen?: (s: GameState) => boolean;
}

export interface RandomEvent {
  id: string;
  title: string;
  body: string[] | ((s: GameState) => string[]);
  canFire?: (s: GameState) => boolean;
  choices: RandomEventChoice[];
}

const lowestFoe = (s: GameState) => {
  let worst: { id: NpcId; v: number } | null = null;
  for (const c of CAST) {
    if (s.dead.includes(c.id)) continue;
    const v = s.relationships[c.id] ?? 0;
    if (c.id !== "vex" && (worst === null || v < worst.v)) worst = { id: c.id, v };
  }
  return worst;
};

export function lowestFoeId(s: GameState): NpcId | null {
  return lowestFoe(s)?.id ?? null;
}

export const RANDOM_EVENTS: RandomEvent[] = [
  {
    id: "ev_mugging",
    title: "A Knife in Lantern Alley",
    body: [
      "It happens the way it happens in every real city: a shortcut, a shadow, a voice that isn't asking. Two figures, one knife, and your purse between you and the long way home. Nobody planned this. That's what makes it dangerous.",
      "Details arrive the way they do in bad moments — too clearly, all at once. The knife is a fish-gutter, short and certain. The taller one's hands shake, which makes him the more dangerous of the two. The shorter keeps glancing at the alley's mouth like he's already rehearsing the running. Somewhere behind you a door closes, thoughtfully, the way doors do when a street decides not to be a witness.",
    ],
    choices: [
      {
        id: "mug_pay",
        label: "Hand over the coin",
        detail: "Purses are replaceable. Arteries are a longer conversation.",
        tone: "shrewd",
        outcome:
          "You count it out slow and they melt like they'd never existed. Behind you, somebody laughs in the dark — the city, amused at the Warden paying toll like everyone else.",
        effects: { gold: -16 },
      },
      {
        id: "mug_fight",
        label: "Fight them off",
        detail: "You came armed. Remind the alley why that's a bad bet.",
        tone: "bold",
        visibleWhen: (s) => isArmed(s),
        outcome:
          "Steel answers steel in three heartbeats. The knife clatters into the gutter and the night remembers your name with respect. You walk home slower, and entirely unbothered.",
        effects: { power: 6, health: -6, reputation: 4 },
      },
      {
        id: "mug_fight_bare",
        label: "Fight them off barehanded",
        detail: "No steel. Just you, and whatever that turns out to be worth.",
        tone: "bold",
        visibleWhen: (s) => !isArmed(s),
        outcome:
          "You win, technically — the way a man wins against a door. They run, but you bleed for the lesson: the harbor's nights are not impressed by titles. The cut on your leg goes deep, and it does not close clean.",
        effects: { power: 4, health: -22, gold: -8, injury: "gashed_leg" },
      },
      {
        id: "mug_talk",
        label: "Talk them down",
        detail: "\"You know whose purse that is. Think about tomorrow.\"",
        tone: "kind",
        outcome:
          "The knife wavers. Hunger wars with arithmetic, and arithmetic wins. They back away apologizing to your seal — and you find yourself hoping the harbor feeds them before it has to hang them.",
        effects: { karma: 5, reputation: 3 },
      },
    ],
  },
  {
    id: "ev_robbery",
    title: "The Post, Robbed",
    body: [
      "You wake to a runner pounding on your door: in the night, somebody came through the Warden's own stores like weather — locks picked clean, two strongboxes gone, and a single playing card left on your desk. The harbor will know by breakfast. What it concludes is up to you.",
    ],
    choices: [
      {
        id: "rob_hunt",
        label: "Hunt them publicly",
        detail: "Offer a bounty and let the whole city watch you mean it.",
        tone: "bold",
        outcome:
          "The bounty works the way bounties do: slowly, loudly, and well enough. Half the coin comes back, and every thief in Vesskar updates their map of which doors are expensive.",
        effects: { gold: -10, power: 7, reputation: 3 },
      },
      {
        id: "rob_quiet",
        label: "Handle it quietly",
        detail: "Use your own picks, your own channels. No announcement. No weakness shown.",
        tone: "shrewd",
        visibleWhen: (s) => (s.inventory["lockpick_set"] ?? 0) > 0,
        outcome:
          "Your picks read the scratches on your own locks like a letter: Kasper's make, sold to a crew that won't be selling anything for a while. The coin comes home without a word printed anywhere.",
        effects: { gold: 6, power: 5, npcs: { kasper: 6 } },
      },
      {
        id: "rob_absorb",
        label: "Absorb the loss",
        detail: "Say nothing. Replace the stores. Let the harbor wonder.",
        tone: "kind",
        outcome:
          "You cover it from your own purse and the story dies of starvation. Somewhere out there, a thief is telling friends the Warden's post is soft. Somewhere else, Nessa is telling them to try it twice.",
        effects: { wealth: -8, gold: -6 },
      },
    ],
  },
  {
    id: "ev_betrayal",
    title: "The Knife You Fed",
    body: (s) => {
      const foe = lowestFoe(s);
      const name = CAST.find((c) => c.id === foe?.id)?.name ?? "Someone you wronged";
      return [
        `It comes out in pieces, the way betrayals do: a copied key, a patrol schedule sold, your name spoken in the Pale Ledger's counting-house. The hand on all of it belongs to ${name} — someone this harbor watched you wrong, and who has been patient about it ever since.`,
        "They're in custody by noon, held by Yara's watchmen, waiting to learn what kind of story this becomes.",
      ];
    },
    canFire: (s) => (lowestFoe(s)?.v ?? 0) <= -35,
    choices: [
      {
        id: "bet_forgive",
        label: "Forgive them — publicly",
        detail: "Let them go, in front of witnesses. Mercy as a message.",
        tone: "kind",
        outcome:
          "The harbor doesn't know what to do with it, which is exactly the point. Word travels: the Warden's mercy is real, and so is the memory that made it necessary. The debt between you is not gone. It is, at last, acknowledged.",
        effects: { karma: 10, reputation: 5 },
      },
      {
        id: "bet_punish",
        label: "Make an example",
        detail: "The law for traitors is old, public, and final.",
        tone: "ruthless",
        outcome:
          "It's done by bell-time, and the harbor is quieter for a week. Nobody else sells your patrol schedules. Nobody tells you anything true for a while, either — fear keeps secrets better than loyalty does.",
        effects: { karma: -12, power: 8, reputation: -4 },
      },
      {
        id: "bet_turn",
        label: "Turn them — own the asset",
        detail: "A betrayer who owes you their life is the best spy you'll ever have.",
        tone: "shrewd",
        outcome:
          "They go back to the Ledger's counting-house with shaking hands and your instructions in their ear. Betrayal, it turns out, is a door that swings both ways — and now you hold the handle.",
        effects: { power: 7, karma: -4, flags: ["has_turned_asset"] },
      },
    ],
  },
  {
    id: "ev_collectors",
    title: "The Creditor Sends His Regards",
    body: [
      "Corin Ash is waiting in your office with two clerks and a courtesy so perfect it feels like a drawn blade. The Pale Ledger, he explains, has purchased the Warden's post's own operating debts — fuel, lamp oil, Watch wages — and Vex would like to discuss 'terms.' The whole harbor is watching through the keyhole.",
    ],
    choices: [
      {
        id: "col_pay",
        label: "Pay it off, every coin",
        detail: "Expensive. Final. The Ledger gets money and nothing else.",
        tone: "bold",
        outcome:
          "Corin counts it twice, bows once, and leaves with an empty satchel and visible disappointment. You are poorer and entirely your own. Somewhere, a page in a pale book gets a line through it — the first one, clerks whisper, in years.",
        effects: { gold: -30, power: 5, npcs: { vex: -5, corin: 4 } },
      },
      {
        id: "col_refuse",
        label: "Refuse, and throw them out",
        detail: "The Warden's post owes the Ledger nothing it didn't agree to.",
        tone: "ruthless",
        outcome:
          "The clerks scatter. Corin lingers a moment — almost respectfully. 'He'll add this to the book, Warden.' By nightfall, three dock families find their own debts called in early. The Ledger doesn't shout. It squeezes.",
        effects: { power: 6, karma: -4, npcs: { vex: -12, corin: -6 }, factions: { docks: -5 } },
      },
      {
        id: "col_rally",
        label: "Read the Ledger's letter aloud in the square",
        detail: "Sunlight as a weapon. Let the harbor hear what's being done to it.",
        tone: "kind",
        outcome:
          "You read it from the bell steps, every courteous threat in it, and the crowd's murmur turns the way tides turn. Corin watches his employer's best weapon — quiet — die in public. The Ledger will adapt. So, now, will the harbor.",
        effects: { reputation: 9, karma: 5, npcs: { vex: -8, nessa: 8 } },
      },
    ],
  },
  {
    id: "ev_fire",
    title: "Fire at the Night Market",
    body: [
      "The cry goes up at the second bell: a lamp over, a silk stall alight, and the Night Market's canvas lanes turning into a chimney. Kasper's people are hauling water; the Watch is three streets away; the wind is making decisions.",
    ],
    choices: [
      {
        id: "fire_rush",
        label: "Rush in yourself",
        detail: "Buckets, wet canvas, your own hands. Lead from inside the smoke.",
        tone: "bold",
        outcome:
          "You come out coughing black with a stall-keeper's child under one arm and the fire line holding behind you. The market keeps its heart. Soot in your lungs for a week — and not one person in the lower wards who hasn't heard. Something in your chest clicks when you breathe. Ribs.",
        effects: { health: -14, reputation: 9, karma: 6, npcs: { kasper: 12 }, injury: "cracked_ribs" },
      },
      {
        id: "fire_organize",
        label: "Organize the bucket line",
        detail: "Your voice, their hands. A Warden's real work.",
        tone: "kind",
        outcome:
          "Two hundred strangers become one machine because you stood on a crate and pointed. The market loses six stalls instead of sixty, and learns — the whole harbor learns — how fast it can move when you call it.",
        effects: { reputation: 7, power: 5, factions: { docks: 5 } },
      },
      {
        id: "fire_ledgers",
        label: "Save the debt ledgers first",
        detail: "While others fight the fire, you think about what burns best: paper that owns people.",
        tone: "shrewd",
        outcome:
          "You drag the Pale Ledger's local debt-chest out of the smoke yourself — and 'lose' a page of it in the confusion, the page with the widows' names. Forty families wake up owing nothing. The Ledger knows. The Ledger always knows. It just can't prove it.",
        effects: { karma: 8, gold: 8, npcs: { vex: -10, nessa: 10 }, flags: ["burned_debt_page"] },
      },
    ],
  },
  {
    id: "ev_wreck",
    title: "A Wreck on the Harbor Mouth",
    body: [
      "A grain ship has gone onto the rocks in the night tide, close enough to hear the crew shouting. Her cargo is washing toward the shore — and so, if the currents turn, are her sailors. Bram's ferry is already moving. Half the dock is running. The other half is watching you.",
    ],
    choices: [
      {
        id: "wreck_rescue",
        label: "Rescue first, cargo be damned",
        detail: "Ropes, boats, and your own arms in the water.",
        tone: "kind",
        outcome:
          "Eleven sailors come out of the black water and one doesn't, and you hold the captain while he counts. The grain is lost. The crews who watched you swim for strangers will tell that story for thirty years. Your shoulder, wrenched hauling a drowning man up the rocks, will tell its own story for a while.",
        effects: { health: -8, karma: 10, reputation: 8, npcs: { bram: 12, tomas: 8 }, injury: "wrenched_arm" },
      },
      {
        id: "wreck_salvage",
        label: "Salvage the cargo first",
        detail: "Grain feeds thousands. Sentiment feeds no one. That's the arithmetic.",
        tone: "shrewd",
        outcome:
          "Your crews work like demons and the stores fill — enough grain to matter all winter. The sailors mostly make it. Mostly. The word travels the dock rows in a tone you haven't heard aimed at you before.",
        effects: { gold: 18, wealth: 8, karma: -6, npcs: { tomas: -8 } },
      },
      {
        id: "wreck_claim",
        label: "Claim the wreck for the Warden's post",
        detail: "Harbor law: an unclaimed wreck is the Warden's. Claim it, all of it, loudly.",
        tone: "ruthless",
        outcome:
          "The law is the law, and the strongbox loves you for it. The crews work the wreck in silence, and a song starts going around the taverns — the Gull's new favorite — about a Warden who counts grain while men count fingers. Songs outlive seals.",
        effects: { gold: 26, power: 4, karma: -9, reputation: -5 },
      },
    ],
  },
  {
    id: "ev_plague",
    title: "Fever on the Grain Deck",
    body: [
      "Ines Marlowe arrives at your post with her mask on, which she only wears for the worst news: fever signs among the grain-deck crews, the same pattern as the Fever Winter. It could be nothing. It was 'nothing' last time, too, for exactly four days.",
    ],
    choices: [
      {
        id: "plague_burn",
        label: "Burn the suspect stores",
        detail: "Fire is the only argument fever respects. The city will eat shorter this winter.",
        tone: "bold",
        outcome:
          "The smoke stands over the harbor for a day, and the fever — this time — dies in it. Dock families curse the empty shelves and bless the Warden in the same breath, which Ines calls 'the correct dosage of both.'",
        effects: { wealth: -10, reputation: 4, npcs: { ines: 10 } },
      },
      {
        id: "plague_hire",
        label: "Put Ines on the Warden's payroll",
        detail: "Pay her properly, publicly, and let her run the response like a war.",
        tone: "kind",
        outcome:
          "Ines works the decks in her mask like a general in a plague year, and the fever breaks against her before it spreads. The Guild notes, sourly, that the Warden now employs the best apothecary in Vesskar. The lower wards noted it first, and warmer.",
        effects: { gold: -18, karma: 7, reputation: 6, npcs: { ines: 16, anselm: 6 } },
      },
      {
        id: "plague_ignore",
        label: "Wait and see",
        detail: "Fevers break on their own. Panic costs more than sickness. Usually.",
        tone: "shrewd",
        outcome:
          "This one breaks — mostly. A week of coughs on the grain deck, two funerals the chapel keeps quiet, and a city that watched its Warden gamble with other people's lungs and win. Winning doesn't make it forgotten. By week's end the cough has found you, too, and settled in like it pays rent.",
        effects: { health: -6, karma: -6, npcs: { ines: -12 }, factions: { docks: -6 }, injury: "harbor_fever" },
      },
    ],
  },
  {
    id: "ev_lost_child",
    title: "Lost at the Crane Rows",
    body: [
      "A girl of maybe six is standing in the middle of the crane rows at dusk, holding a wooden horse, crying the way children cry when they've decided nobody is coming. The crews are mid-load; the light is going; her home is somewhere in the warrens. It's not your job. That's rather the question, isn't it.",
    ],
    choices: [
      {
        id: "child_walk",
        label: "Walk her home yourself",
        detail: "Two hours of warren lanes, hand in yours, asking at doors.",
        tone: "kind",
        outcome:
          "Her mother opens the door already mid-scream of terror, which becomes another kind entirely. By the next morning the story has grown a second horse and a happy ending, and the warren lanes say your name the way they say family.",
        effects: { karma: 9, reputation: 5 },
      },
      {
        id: "child_watch",
        label: "Send her with a watchman",
        detail: "That's what the Watch is for. Yara picks the kindest face on patrol.",
        tone: "shrewd",
        outcome:
          "She's home within the hour, and the patrol report is one line long. Efficient. Correct. The kind of thing nobody tells stories about — which is its own kind of story, in the warrens.",
        effects: { reputation: 2, npcs: { yara: 5 } },
      },
      {
        id: "child_leave",
        label: "She'll be found. Walk on",
        detail: "Wardens who chase every small sorrow rule nothing by winter.",
        tone: "ruthless",
        outcome:
          "She is found — hours later, by a crane crew coming off shift, cold and hoarse. Tomas carries her home himself. Nobody says anything to you about it. That is the loudest part.",
        effects: { karma: -10, reputation: -5, npcs: { tomas: -10 } },
      },
    ],
  },
  {
    id: "ev_stranger",
    title: "The Hooded Offer",
    body: [
      "A hooded figure falls into step beside you on the Veil Steps — the Widow Lace's ground — and speaks without preamble: a purse of gold, heavy, no questions, in exchange for 'a small silence, later, when it is asked for.' Not a bribe, the figure says pleasantly. An investment.",
    ],
    choices: [
      {
        id: "str_accept",
        label: "Take the purse",
        detail: "Gold now. A silence, someday, for someone. You'll manage it.",
        tone: "shrewd",
        outcome:
          "The purse is real and the gold is good, and that night the black coin in your drawer feels heavier than it did. Some investments pay out in coin. Some collect in kind. You'll find out which this was — that's the arrangement.",
        effects: { gold: 30, karma: -5, flags: ["owes_a_silence"] },
      },
      {
        id: "str_refuse",
        label: "Refuse, and remember the voice",
        detail: "Walk on. Some purses are hooks with the barb filed friendly.",
        tone: "bold",
        outcome:
          "The figure laughs — warmly, like you'd passed a test you didn't know you were taking — and is gone between two lampposts. Lace's ground. Lace's rules. Somewhere, a price next to your name quietly changes.",
        effects: { reputation: 4, npcs: { lace: 8 } },
      },
      {
        id: "str_arrest",
        label: "Have them seized",
        detail: "Bribing the Warden in the open street ends in the Watch house.",
        tone: "ruthless",
        outcome:
          "Your watchmen take an empty hood and a dropped purse of painted lead — a decoy, a test, or a joke at your expense. The real figure watched from somewhere, learning exactly how you answer. Everyone in this city is always learning how you answer.",
        effects: { power: 3, karma: -3, npcs: { lace: -6 } },
      },
    ],
  },
  {
    id: "ev_shakedown",
    title: "Your Own Colors, Stealing",
    body: [
      "A Night Market stall-keeper asks — carefully, hat in hands — whether the Warden knows his own watchmen are collecting a 'lantern tax' on every stall, in the Warden's name, every Friday. Kasper confirms it with one raised eyebrow. Isolde doesn't know. Yet.",
      "The stall-keeper's name is Edda, she sells lamp oil and wicks, and she has kept the receipts the way her mother taught her: every Friday's coin written in pencil on the inside of her stall's shutter, dates and all, in case the world ever produced someone she could show them to. She has decided, at some risk, that the someone might be you. Her hand doesn't shake. Her voice does, once, on your title.",
    ],
    choices: [
      {
        id: "shake_purge",
        label: "Purge them, publicly",
        detail: "Names, charges, and the tax repaid from the Watch's own chest.",
        tone: "bold",
        outcome:
          "Isolde conducts the purge like a surgeon and the market breathes again. It costs the Watch pride and buys something rarer: a harbor that believes the uniform might mean what it says.",
        effects: { reputation: 7, power: 4, npcs: { isolde: 10, kasper: 8 }, factions: { watch: 5 } },
      },
      {
        id: "shake_cut",
        label: "Take your cut and keep them",
        detail: "A tax by any other name. Friday collections, now with your seal on them.",
        tone: "ruthless",
        outcome:
          "The gold flows uphill nicely. So does the word for what's happening, eventually, to every stall-keeper in the market. Kasper starts charging you a special price he calls 'the honesty adjustment.'",
        effects: { gold: 16, karma: -9, reputation: -4, npcs: { kasper: -8 } },
      },
      {
        id: "shake_look",
        label: "Look into it. Quietly. Eventually",
        detail: "Every institution has its damp corners. Priorities are priorities.",
        tone: "shrewd",
        outcome:
          "The tax continues, smaller, sneakier. The stall-keeper who asked you stops asking anyone anything. Some lessons the harbor teaches itself, and files under your name.",
        effects: { karma: -5, npcs: { yara: -8 } },
      },
    ],
  },
  {
    id: "ev_bell_omen",
    title: "The Bell Hums at Midnight",
    body: [
      "You wake at midnight to a sound like a struck wine glass heard through water: the great bell, humming, untouched, in a windless tower. Odessa is already on the steps when you arrive, in her nightdress, staring up like the bronze owes her an explanation. Half the square is filling with people who heard it in their sleep.",
    ],
    choices: [
      {
        id: "omen_climb",
        label: "Climb and inspect it with Odessa",
        detail: "Ropes, bronze, and whatever the night is trying to say.",
        tone: "bold",
        outcome:
          "Hairline crack, singing in the temperature change — a flaw in the metal two hundred years old, waking up. Odessa grips the rope and looks at you with something like gratitude and something like fear: 'It only does this before the big years, Warden.'",
        effects: { npcs: { odessa: 12 }, reputation: 3, flags: ["bell_hummed"] },
      },
      {
        id: "omen_ring",
        label: "Ring it once, on purpose",
        detail: "If the city is going to wake to the bell, let it wake to your hand on the rope.",
        tone: "kind",
        outcome:
          "One note, yours, rolled out over the rooftops — and the square below exhales like it had been holding its breath since the old Warden died. Whatever the omen meant, you have answered it in public, in bronze.",
        effects: { reputation: 7, karma: 3, npcs: { odessa: 6, anselm: 6 } },
      },
      {
        id: "omen_dismiss",
        label: "Send everyone home",
        detail: "Metal sings. Weather changes. Wardens sleep.",
        tone: "shrewd",
        outcome:
          "The crowd disperses, grumbling, and the bell falls silent — but the story doesn't. By morning it's grown teeth: the bell warned the city and the Warden rolled over. Superstition is just reputation that doesn't need facts.",
        effects: { reputation: -4, npcs: { odessa: -8 } },
      },
    ],
  },
  {
    id: "ev_night_ambush",
    title: "Lanterns Out",
    body: [
      "Night in Vesskar has a texture, and tonight it changes: the lanterns on your street go out one by one, in order, like a sentence being unspoken. Then the shapes step out of the dark — too many, too organized for muggers. Somebody with a ledger's patience has decided the Warden walks too freely after dark.",
    ],
    canFire: (s) =>
      s.phase === 3 && (s.factions.ledger <= 30 || hasFlag(s, "owes_a_silence")),
    choices: [
      {
        id: "amb_fight",
        label: "Stand and fight in the dark",
        detail: "Your street. Your seal. Let them learn the address.",
        tone: "bold",
        outcome:
          "It is ugly, close work in bad light, and you are still standing at the end of it — bleeding, breathing, and entirely unbowed. Two of them don't get up quickly. The message travels back to the counting-house in their limps: the Warden's street is not soft, even in the dark.",
        effects: { health: -18, power: 8, reputation: 4, npcs: { vex: -6, corin: 3 }, injury: "wrenched_arm" },
      },
      {
        id: "amb_run",
        label: "Run for the Watch house lights",
        detail: "Pride is a luxury. Lanterns and witnesses are a strategy.",
        tone: "shrewd",
        outcome:
          "You make the lit streets with your heart hammering and your dignity in tatters, and the shapes melt rather than chase a Warden into the Watch's lamps. By morning the story has grown: some say cowardice, some say sense. The Ledger notes only that you ran — and files it under 'pressure works.'",
        effects: { reputation: -4, power: -3, health: -4, npcs: { vex: 4 } },
      },
      {
        id: "amb_parley",
        label: "Call out terms into the dark",
        detail: "\"Name your price. Everyone in this city has one.\"",
        tone: "kind",
        outcome:
          "A voice — young, frightened under the bravado — names a number that is really just hunger wearing a mask. You pay it, and the shapes become boys again, scattering with coin and confusion. Somewhere a collector reports that the ambush 'dissolved.' Vex underlines something in his book.",
        effects: { gold: -18, karma: 6, npcs: { corin: -4 } },
      },
    ],
  },
  {
    id: "ev_bell_toll",
    title: "A Toll for Someone",
    body: [
      "The great bell tolls once in the deep of the night — not the humming omen, a true struck note, low and final. Odessa is already in the square when you reach it, counting heads by lantern-light. A toll like that, unplanned, means a death on the water or word of one. The harbor pours out of its doors in nightclothes, everyone looking for who isn't there.",
    ],
    canFire: (s) => s.phase === 3,
    choices: [
      {
        id: "toll_names",
        label: "Take the names with Odessa",
        detail: "Stand in the square until every crew is counted. All night, if it takes all night.",
        tone: "kind",
        outcome:
          "Crew by crew, barge by barge, the harbor counts itself home — one boat still out, riding the storm by lantern and luck, but alive. You are still standing there at the end of it, hoarse from calling names. The city files that away where it keeps the important things.",
        effects: { reputation: 7, karma: 5, fatigue: 15, npcs: { odessa: 10, bram: 6 } },
      },
      {
        id: "toll_pray",
        label: "Kneel with the Temple in the square",
        detail: "Anselm is leading prayers for the boat still out. Join, visibly.",
        tone: "kind",
        outcome:
          "You kneel on wet cobbles between a smuggler and a watchman while Anselm prays the boat home, and the Temple's regard for you warms like a lamp being trimmed. The boat makes the harbor mouth at dawn. Nobody sensible credits the prayer. Everybody remembers who prayed.",
        effects: { karma: 6, fatigue: 12, npcs: { anselm: 10 }, factions: { temple: 7 } },
      },
      {
        id: "toll_sleep",
        label: "Go back to bed",
        detail: "Bells toll. Boats sink or don't. Wardens need sleep more than symbolism.",
        tone: "ruthless",
        outcome:
          "The boat comes home without your help, and the square notices your absence the way it notices everything: permanently. By breakfast there's a version of the night where everyone stood together — and a shorter version, about the one door that stayed shut.",
        effects: { reputation: -5, npcs: { odessa: -8, anselm: -5 } },
      },
    ],
  },
  {
    id: "ev_watch_ambush",
    title: "The Watch Comes Collecting",
    body: [
      "It isn't an arrest — not quite, not yet. It's a full patrol across your street at a bad hour, Yara Flint at the front with a warrant she clearly hates holding, and Isolde's voice, level as a blade: the Warden will submit to a search of their person and post, 'by the law the Warden serves.' Your wanted level has stopped being gossip. It's paperwork now.",
    ],
    canFire: (s) => s.heat >= 55,
    choices: [
      {
        id: "watch_submit",
        label: "Submit to the search",
        detail: "Stand in your own street and let them pat down the law itself. Humiliating. Survived.",
        tone: "kind",
        outcome:
          "They find nothing they can use, and everyone watching knows they found nothing — which somehow makes it worse and better at once. The warrant is folded away. The page in the Watch's book gets thinner, but the harbor watched its Warden searched like a smuggler, and the harbor keeps that picture.",
        effects: { reputation: -4, power: -3, heat: -22 },
      },
      {
        id: "watch_bribe",
        label: "Lose some pages from their book",
        detail: "Warrants misfile themselves all the time in Vesskar. It just costs.",
        tone: "shrewd",
        visibleWhen: (s) => s.gold >= 25,
        outcome:
          "No money changes hands where anyone can see it. It rarely does, in a well-run bribe. By morning the warrant is a clerical error, the patrol has other orders, and Yara Flint looks at you across the square with the exact expression of a woman updating her private arithmetic about you.",
        effects: { gold: -25, karma: -3, heat: -30, npcs: { yara: -6 } },
      },
      {
        id: "watch_fight",
        label: "Refuse — and make them move you",
        detail: "The Warden answers to the bell, not to a patrol. Say it with your stance.",
        tone: "ruthless",
        outcome:
          "It is short, ugly, and witnessed by half the street: the Warden of Vesskar brawling with the Warden's own Watch in the lamplight. They back off — you're still the seal — but nobody un-sees it, and the Watch's book on you grows a new chapter with your name underlined twice.",
        effects: { health: -16, power: 6, reputation: -5, heat: 15, npcs: { isolde: -10, yara: -8 }, factions: { watch: -8 } },
      },
      {
        id: "watch_run",
        label: "Slip away down the rope-walk",
        detail: "You know this harbor's blind spots better than their patrol routes. Probably.",
        tone: "bold",
        outcome:
          "You make the dark between two warehouses with your heart slamming and a torn sleeve, and the patrol is left searching an empty street with great professionalism. Running from your own Watch is not a story that improves in the telling — but tonight, you're not in a cell, and that's the whole of the law that matters.",
        effects: { health: -5, reputation: -3, heat: -10 },
      },
    ],
  },
  {
    id: "ev_base_raid",
    title: "Your Own Door, Forced",
    body: (s) => [
      s.base.level >= 2
        ? "They came at your house in the deep of the night — professionals, by the tool-marks — and found your household awake, your doors loyal, and your strongroom unimpressed. What's left is the insult of the attempt, a splintered shutter, and a street full of witnesses deciding what it means that someone dared."
        : "You come home to your own door hanging open and the room turned over with professional thoroughness: mattress slit, desk emptied, the stash rifled by people who knew a Warden keeps more than coin. Word is already moving through the lower wards — somebody raided the Warden's home, and the harbor is waiting to see what the Warden does about being touchable.",
    ],
    canFire: (s) =>
      s.decisions >= 6 &&
      (s.reputation <= 28 ||
        Object.values(s.factions).some((v) => v <= 18) ||
        s.heat >= 55),
    choices: [
      {
        id: "raid_fight",
        label: "Catch them at it — fight",
        detail: "They're still inside. Your house, your ground, your hands.",
        tone: "bold",
        outcome:
          "It's close work in your own doorway and it ends with two of them down the stairs faster than they came up them, leaving blood, a dropped pry-bar, and one clear message delivered in the only language that sent them: this house answers back. What they grabbed on the way in is gone, though — raids are priced in, even failed ones.",
        effects: { health: -10, power: 5, reputation: 3 },
      },
      {
        id: "raid_pay",
        label: "Buy the street's silence and the names",
        detail: "Gold, spent loud in the right taverns, buys both quiet and information.",
        tone: "shrewd",
        outcome:
          "By the second night you have three names and the harbor has a different story: not 'the Warden was robbed,' but 'the Warden is hunting.' It cost you. It was worth it. Somewhere out there, three people are suddenly very interested in leaving Vesskar.",
        effects: { gold: -20, power: 4, npcs: { lace: 6, kasper: 4 } },
      },
      {
        id: "raid_endure",
        label: "Board the door and say nothing",
        detail: "Replace what's gone. Give the harbor nothing to repeat.",
        tone: "kind",
        outcome:
          "You sweep up your own splinters and hang a new door without a word to anyone, and the harbor — denied its story — invents worse ones. The stash is lighter and so is your purse. What isn't lighter is the list of people who now believe your house can be touched.",
        effects: { gold: -12, reputation: -4 },
      },
    ],
  },
  {
    id: "ev_old_life",
    title: "Your Old Life, Knocking",
    body: (s) => {
      switch (s.past) {
        case "ex_smuggler":
          return [
            "He finds you on the dock steps at dusk — Tam Rill, who ran the dark water beside you for six years, older now and desperate in a way he hides badly. One cargo, he says. One night. The Watch looks the other way for the Warden's oldest friend, or the Warden's oldest friend stops calling it friendship. 'You owe the water,' he says. 'We both know what the water charges.'",
          ];
        case "disgraced_watch":
          return [
            "She's waiting by the post door in a coat that used to be a uniform: Sera Voss, who stood patrol beside you the night everything ended — and who testified, carefully, in the version of that night that cost you the lantern. She's in trouble now, the real kind, and she's come to the only person in Vesskar she believes might help her anyway. 'I know what I did,' she says. 'I'm asking anyway.'",
          ];
        case "runaway_debtor":
          return [
            "The clerk is young, polite, and carrying a folder tied with pale string: your old marker, bought up and matured, the debt you ran from — presented now, in your own office, with the harbor's seal on the desk between you like a witness. 'The Creditor's courtesy,' the clerk says. 'He wanted you to see the figure before anyone else does.' The figure has grown teeth, exactly as promised.",
          ];
        case "guild_clerk":
          return [
            "The note arrives in Sella Vane's own hand, which means it matters: a small thing, she writes — a manifest from your clerk days, misfiled then, inconvenient now, that she would like quietly un-misfiled by the one person alive who knows where you put it. 'Old loyalties,' the note ends, 'are the only kind that compound.'",
          ];
        default:
          return [
            "A face from before the seal finds you in the street — from the life you lived before Vesskar handed you its law — and the past does what the past does in this city: it asks, politely, to be paid attention to, at the worst possible time.",
          ];
      }
    },
    canFire: (s) =>
      s.past !== null && s.decisions >= 3 && !hasFlag(s, "past_old_life"),
    choices: [
      {
        id: "old_help_smuggler",
        label: "One last run — look the other way",
        detail: "Old debts to old friends. The water remembers, and so will the Watch's book.",
        tone: "shrewd",
        visibleWhen: (s) => s.past === "ex_smuggler",
        outcome:
          "The cargo moves on a moonless night and nobody official sees anything, including you. Tam grips your arm at the dock steps like a drowning man who's decided to live. The harbor's old hands nod at you differently after — and somewhere, a page in a Watch notebook gets a new line in Isolde's hand.",
        effects: { gold: 14, heat: 8, npcs: { mara: 8 }, flags: ["past_old_life"] },
      },
      {
        id: "old_refuse_smuggler",
        label: "Refuse — those years are done",
        detail: "Clean hands. Heavy things to carry, clean hands.",
        tone: "bold",
        visibleWhen: (s) => s.past === "ex_smuggler",
        outcome:
          "Tam looks at you a long moment, then laughs once, without humor. 'The seal suits you,' he says, and goes to find a hungrier friend. You watch him go with the strangest grief — the old life doesn't send flowers when you bury it. It just stops writing.",
        effects: { reputation: 3, npcs: { mara: -5, isolde: 6 }, flags: ["past_old_life"] },
      },
      {
        id: "old_help_watch",
        label: "Help Sera — whatever it costs",
        detail: "She wronged you in the record. She's drowning in the real. You know which one you answer.",
        tone: "kind",
        visibleWhen: (s) => s.past === "disgraced_watch",
        outcome:
          "It takes coin, influence, and one hard conversation you'd rather have skipped — and Sera Voss walks out of her trouble into the rain, free. 'You were always the better watchman,' she says at the door. 'That's why they had to be rid of you. Took me this long to say it.' Yara, hearing the shape of it, updates something private about you.",
        effects: { gold: -12, karma: 8, npcs: { yara: 8 }, flags: ["past_old_life"] },
      },
      {
        id: "old_refuse_watch",
        label: "Turn her away",
        detail: "She chose her side of that night years ago. Let her live on it.",
        tone: "ruthless",
        visibleWhen: (s) => s.past === "disgraced_watch",
        outcome:
          "You say it plainly, at your own door, and watch it land. Sera nods like she'd rehearsed hearing it — maybe she had — and walks into whatever she was running from. Isolde hears of it within the day. Her expression, witnesses say, was complicated: approval, and something under it that wasn't.",
        effects: { karma: -6, power: 3, npcs: { isolde: 4, yara: -6 }, flags: ["past_old_life"] },
      },
      {
        id: "old_pay_debtor",
        label: "Pay the marker off — every coin",
        detail: "End it. Whatever it costs, end it, and take your name out of his book.",
        tone: "bold",
        visibleWhen: (s) => s.past === "runaway_debtor",
        outcome:
          "The clerk counts it twice, unties the pale string, and burns the marker in your own hearth at your instruction — the Ledger's sacrament, performed backwards. Somewhere across the city, Vex Halloran receives the ash in a folded note and is, for the first time in your acquaintance, genuinely surprised. Your name comes out of the book. The page stays blank. He will remember the blank page.",
        effects: { gold: -24, npcs: { vex: 6, corin: 4 }, factions: { ledger: 6 }, flags: ["past_old_life", "past_settled"] },
      },
      {
        id: "old_deny_debtor",
        label: "Deny it — the Warden owes nothing",
        detail: "Rank has its privileges. Shame has its interest rate.",
        tone: "ruthless",
        visibleWhen: (s) => s.past === "runaway_debtor",
        outcome:
          "The clerk bows and withdraws, and the marker goes back into the pale dark to keep growing. You have won the meeting. The debt has won everything else, the way debts do when they're refused a name. Corin Ash, passing your door that evening, touches two fingers to his brow — a collector's salute, and not a kind one.",
        effects: { heat: 5, npcs: { vex: -8, corin: -5 }, flags: ["past_old_life"] },
      },
      {
        id: "old_help_clerk",
        label: "Un-misfile it, quietly",
        detail: "One page, moved in the night, for an old teacher. The Guild's own kind of loyalty.",
        tone: "shrewd",
        visibleWhen: (s) => s.past === "guild_clerk",
        outcome:
          "It takes you eleven minutes — you filed it, after all, in a hand you still remember — and the manifest simply ceases to have ever been a problem. Sella's reply is a single line: 'Still my best student.' Kasper, who watches the counting-house doors the way sailors watch weather, notices something he decides not to ask about. Yet.",
        effects: { npcs: { sella: 12 }, factions: { guild: 5 }, flags: ["past_old_life"] },
      },
      {
        id: "old_refuse_clerk",
        label: "Refuse — the seal doesn't run errands",
        detail: "Old loyalties compound, she said. So do old leashes.",
        tone: "bold",
        visibleWhen: (s) => s.past === "guild_clerk",
        outcome:
          "Your refusal is courteous, written in the Guild's own hand — she'll appreciate the craft of it even as she files the insult. 'The student surpasses,' Sella tells the empty room, and means several things by it, as always. The manifest stays misfiled. So, now, does a certain amount of her goodwill.",
        effects: { reputation: 3, npcs: { sella: -10, kasper: 5 }, flags: ["past_old_life"] },
      },
    ],
  },
  {
    id: "ev_crane_fall",
    title: "The Load That Slipped",
    body: [
      "Dockyards, mid-morning: a crane cable sings, snaps, and a ton of grain sacks comes down where a crew was standing a breath before. Nobody is crushed — this time. The crews are already looking at the frayed cable, then at the Guild's inspector, then at you. A frayed cable is an accident. A frayed cable the Guild signed off is a sentence looking for its verb.",
    ],
    canFire: (s) => s.district === "docks",
    choices: [
      {
        id: "cf_investigate",
        label: "Order the cable kept and examined",
        detail: "Evidence first. The harbor watches how the Warden handles almost-death.",
        tone: "bold",
        outcome:
          "The cable's core is rotted through — old stock, newly painted. The inspector's signature is on the manifest, and the manifest is suddenly the most interesting document on the docks. Tomas closes his book of names with no new entry, and the crews work the rest of the day like people who were nearly in it.",
        effects: { reputation: 4, power: 3, npcs: { tomas: 8, joren: 5 }, factions: { docks: 5, guild: -4 } },
      },
      {
        id: "cf_pay",
        label: "Pay the crew a danger bonus from the post",
        detail: "Coin for the fright, no questions asked about the cable.",
        tone: "kind",
        outcome:
          "The bonus is taken with nods and no cheers. The cable is quietly replaced by nightfall — by the Guild, at the Guild's expense, with no report filed. Somewhere a lesson was purchased. You are not sure you were the one who bought it.",
        effects: { gold: -12, karma: 4, npcs: { tomas: 4 }, factions: { docks: 3 } },
      },
      {
        id: "cf_move_on",
        label: "Back to work — no one died",
        detail: "The harbor runs on loads lifted. Sentiment lifts none.",
        tone: "ruthless",
        outcome:
          "The crews go back up the cranes the way men mount horses that threw them: carefully, and keeping score. Joren says nothing at all, loudly, from the crane top, all day.",
        effects: { karma: -5, power: 2, npcs: { tomas: -7, joren: -8 }, factions: { docks: -5 } },
      },
    ],
  },
  {
    id: "ev_counterfeit",
    title: "Bad Coin in the Market",
    body: [
      "Market Quarter, dusk: a stall-keeper bites your change and goes pale. One of the coins the Warden just spent is false — light, warm, wrong. A small crowd forms the way crowds do around a fire in winter. Either the Warden's post is passing bad coin, or someone is salting the Warden's purse to make it look that way. Both stories are already walking.",
    ],
    canFire: (s) => s.district === "market",
    choices: [
      {
        id: "ct_make_good",
        label: "Make it good, double, in front of everyone",
        detail: "Pay the stall-keeper twice the coin's worth and let the crowd do the arithmetic.",
        tone: "kind",
        outcome:
          "You pay double and bite the false coin yourself, in public, and spit the taste out like a dockhand. The crowd loves it. Kasper, watching, quietly doubles his own inspection of every coin in his tills — the salting, whoever did it, just got expensive to repeat.",
        effects: { gold: -10, reputation: 6, karma: 3, npcs: { kasper: 7 } },
      },
      {
        id: "ct_trace",
        label: "Trace it — close the lane and ask hard questions",
        detail: "Somebody's mint is operating in your city. Find the hand that passed it to you.",
        tone: "bold",
        outcome:
          "Three stalls close, two runners run, and by midnight you have a name half-whispered and a lead that smells of Counting-House Row. The market resents the closed lane. The market also quietly respects a Warden who bites back.",
        effects: { power: 5, reputation: -2, npcs: { kasper: -4, lace: 4 }, heat: 2 },
      },
      {
        id: "ct_pocket",
        label: "Pocket it and move on",
        detail: "One bad coin. The harbor has bigger drownings.",
        tone: "shrewd",
        outcome:
          "You spend the evening normally, and the story spends it faster: by morning, three taverns have a version where the Warden pays in lead and laughs about it. Small coins, long shadows.",
        effects: { reputation: -5, wealth: -3 },
      },
    ],
  },
  {
    id: "ev_quiet_pilgrim",
    title: "The Pilgrim Who Asked for Quiet",
    body: [
      "Temple Quarter, dawn: an old pilgrim, soaked from the road and burning with fever, grips Anselm's sleeve outside the infirmary and asks — not for medicine — for the Warden. 'A confession,' she whispers, 'is just a debt told out loud. I want to die owing nothing, and the seal is the only witness whose silence I trust.'",
    ],
    canFire: (s) => s.district === "temple",
    choices: [
      {
        id: "qp_hear",
        label: "Hear her out, to the end",
        detail: "It costs an hour of your morning. It is clearly the whole of her estate.",
        tone: "kind",
        outcome:
          "What she confesses would have bought houses once. You take it the way Bram takes a fare: without comment, and forever. She dies before noon with her hand unclenched. Anselm looks at you afterward like a man revising a long-held estimate upward.",
        effects: { karma: 7, reputation: 3, fatigue: 6, npcs: { anselm: 9 }, factions: { temple: 5 } },
      },
      {
        id: "qp_priest",
        label: "Send her to Anselm — confession is his trade, not yours",
        detail: "The seal judges the living. The dying belong to the Temple.",
        tone: "shrewd",
        outcome:
          "Anselm takes her in without a flicker — soup first, judgment never, and her confession goes to the gods by the usual road. She dies held and heard. The wards notice whose door she asked for, though, and whose she got.",
        effects: { reputation: -2, npcs: { anselm: 3 }, factions: { temple: 2 } },
      },
      {
        id: "qp_record",
        label: "Have her confession written and sealed for the post",
        detail: "A dying woman's truths are evidence. Waste nothing.",
        tone: "ruthless",
        outcome:
          "She tells it to the clerk's pen instead of a person's ear, and something in the room goes out that no tonic relights. The sealed page may be worth a fortune someday. Anselm's face, as he closes her eyes, is worth remembering too — it's the face of a man updating a list.",
        effects: { power: 4, karma: -7, npcs: { anselm: -10 }, factions: { temple: -5 } },
      },
    ],
  },
  {
    id: "ev_ledger_audit",
    title: "A Courtesy Audit",
    body: [
      "Counting-House Row keeps its own hours, and tonight it keeps yours: two Ledger clerks, courteous as undertakers, present themselves with a request to 'reconcile' the Warden's post — your stores, your strongbox, your household accounts — against their books. Refusal is permitted. Refusal is also recorded. Everything on this street is recorded.",
    ],
    canFire: (s) => s.district === "ledger_row",
    choices: [
      {
        id: "la_open",
        label: "Open the books — you have nothing priced to hide",
        detail: "Let them count. Let them report exactly what they find.",
        tone: "bold",
        outcome:
          "They count for two hours and find a post run lean and honest, which visibly disappoints the junior clerk and interests the senior one enormously. Vex's people leave with perfect manners and a new problem: an account with no handle on it.",
        effects: { reputation: 4, power: 3, npcs: { vex: -3 }, factions: { ledger: -3 } },
      },
      {
        id: "la_refuse",
        label: "Refuse — the seal audits the Ledger, not the reverse",
        detail: "Send them back to their master with the sentence intact.",
        tone: "ruthless",
        outcome:
          "The clerks bow like a door closing. By morning, two of your creditors have been bought out by the Ledger and one supplier has developed sudden doubts. No threats were made. None were needed. The Row has answered your sentence with a paragraph.",
        effects: { gold: -12, power: 4, karma: -3, npcs: { vex: -6, corin: 3 }, factions: { ledger: -5 } },
      },
      {
        id: "la_feed",
        label: "Feed them, seat them, and let them see a household, not a vault",
        detail: "Hospitality as counter-intelligence: people who've eaten your bread report differently.",
        tone: "shrewd",
        outcome:
          "They eat. They are, disconcertingly, human about the soup. The report that reaches Vex speaks of a Warden whose house is warm, whose people are loyal, and whose books — glimpsed over dinner — are boring. Boring is the best armor this street sells, and you got it for the price of a meal.",
        effects: { gold: -6, karma: 3, npcs: { corin: 5, vex: 2 }, factions: { ledger: 3 } },
      },
    ],
  },
  {
    id: "ev_veil_whisper",
    title: "A Name on the Veil Steps",
    body: [
      "The Veil Steps earn their name tonight: fog on the stairs, and a runner of Lace's — face wrapped, voice borrowed — materializing at your elbow with an offer. 'A name, Warden. Free. The Widow's compliments.' Free information on these steps is the most expensive kind there is, and everyone in the fog knows it but you.",
    ],
    canFire: (s) => s.district === "veil",
    choices: [
      {
        id: "vw_take",
        label: "Take the name",
        detail: "Knowledge is knowledge. Debts can be priced later.",
        tone: "shrewd",
        outcome:
          "The name is real — a Watch sergeant selling patrol routes to the Ledger, yours to ruin whenever you choose. Lace's gift comes with no visible string. That's the string: you now owe the Widow a courtesy, and courtesies on these steps compound like interest.",
        effects: { power: 6, npcs: { lace: 6, isolde: 2 }, factions: { watch: 3 } },
      },
      {
        id: "vw_refuse",
        label: "Refuse — you don't buy fog",
        detail: "Walk past, up the steps, owing nothing to anyone on them.",
        tone: "bold",
        outcome:
          "The runner dissolves with something like respect. By week's end the story has improved you: the Warden who turned down free gold on the Veil Steps. Lace, informed, is heard to say that you are learning the price of things — which from her is nearly a compliment.",
        effects: { reputation: 4, npcs: { lace: 3 } },
      },
      {
        id: "vw_buy",
        label: "Pay for it — full price, no compliments accepted",
        detail: "Make it a transaction, not a favor. Favors are how this street eats.",
        tone: "kind",
        outcome:
          "Coin changes hands and the name is yours clean — a Ledger courier route, times and all, bought outright. The runner bows. Somewhere above you in the fog, the Widow recalculates: a Warden who insists on paying is a Warden who intends to stay unbought.",
        effects: { gold: -14, power: 6, npcs: { lace: 8 } },
      },
    ],
  },
  {
    id: "ev_rival_shadow",
    title: "The Other Climber",
    body: (s) => [
      s.karma >= 20
        ? "Her name reaches you the way weather does — from three directions at once. Sable Rook, the Pale Ledger's rising hand, has been visiting the widows your mercy spared, ledger open, voice gentle: 'The Warden's kindness is beautiful. Let me show you what it costs.' Two families have signed with her before your soup from the Gull even cooled. Vex is not only collecting the harbor, Warden. He is building your replacement — out of your own shadow."
        : s.karma <= -20
          ? "Her name reaches you the way weather does — from three directions at once. Sable Rook, the Pale Ledger's rising hand, has been seen in the lower wards paying small debts in public, smiling, remembering children's names. 'The Warden rules by fear,' she tells a crowd that does not contradict her. 'Debts can be kinder.' Vex is not only collecting the harbor, Warden. He is building your replacement — out of everything you're not."
          : "Her name reaches you the way weather does — from three directions at once. Sable Rook, the Pale Ledger's rising hand, has taken another counting-house, another street of small debts, another clerk who used to smile at your post. No drama, no threats — just a climb, steady as tide. Vex is not only collecting the harbor, Warden. He is building your replacement, one ordinary day at a time.",
    ],
    canFire: (s) => s.day >= 3 && !s.flags.includes("met_rook"),
    choices: [
      {
        id: "rs_watch",
        label: "Watch her. Learn her routes, her people, her price",
        detail: "A rival you understand is a rival half-beaten.",
        tone: "shrewd",
        outcome:
          "Your people come back with a map of her: the streets she's bought, the clerks she's turned, the one debt she services personally and never speaks of. Knowledge is a weapon that doesn't dull. She knows you're watching, of course. She wanted you to know.",
        effects: { power: 5, flags: ["met_rook"], npcs: { lace: 3 } },
      },
      {
        id: "rs_undercut",
        label: "Undercut her — forgive a street of small debts in public",
        detail: "Spend coin to steal her story before she finishes telling it.",
        tone: "kind",
        outcome:
          "You burn a page of small debts on the bell steps, names read aloud, ashes in the wind. The crowd's cheer is real. So is the hole in your coffers — and so, dockside wags say, is the look on Sable Rook's face when the ashes blew past her window. Round one, on points, to the Warden.",
        effects: { gold: -18, karma: 6, reputation: 6, flags: ["met_rook"], factions: { ledger: -4 } },
      },
      {
        id: "rs_warn",
        label: "Send her a message through Corin: climb elsewhere",
        detail: "A warning, delivered by the one man you both have to hear it from.",
        tone: "ruthless",
        outcome:
          "Corin delivers it with his perfect, terrible courtesy, and brings back her answer in the same wrapping: 'Tell the Warden: elsewhere is wherever they're not. I intend to be thorough.' The harbor hears about the exchange within the day. Both of your names grow teeth.",
        effects: { power: 4, karma: -4, flags: ["met_rook"], npcs: { corin: 4, vex: -3 }, heat: 2 },
      },
    ],
  },
  {
    id: "ev_rival_gift",
    title: "A Gift from the Rising Hand",
    body: [
      "A parcel arrives at your post with no note — or rather, with the most eloquent note possible: a debt-marker, one of yours, stamped PAID in the Pale Ledger's hand. Sable Rook has bought and forgiven a debt you owed, personally, publicly enough that the harbor will hear of it by dusk. A gift. A claim. A move in a game she is plainly playing to win.",
    ],
    canFire: (s) => s.flags.includes("met_rook") && s.rivalPower >= 45,
    choices: [
      {
        id: "rg_thank",
        label: "Thank her — publicly, graciously, on your own steps",
        detail: "Match the move with manners. Make the harbor watch you both be civilized.",
        tone: "shrewd",
        outcome:
          "Your thanks are delivered from the bell steps with a crowd for witnesses, gracious as a treaty. The harbor loves it — two powers, courtesies flying like knives in a knife-show. Rook's reply, when it comes, is a bow. The game continues. So does the audience.",
        effects: { reputation: 5, power: 3, npcs: { vex: 2 } },
      },
      {
        id: "rg_repay",
        label: "Repay it double — you owe the Ledger nothing, ever",
        detail: "Coin answers coin. Let the whole Row hear the strongbox shut.",
        tone: "bold",
        outcome:
          "Double payment, delivered by your own hand to the counting-house door, in daylight. The clerks are speechless — nobody repays the Ledger double; it implies the debt was small. Rook's gift comes back to her as an insult wrapped in gold, and the Row savors it for a week.",
        effects: { gold: -20, power: 6, reputation: 4, factions: { ledger: -3 } },
      },
      {
        id: "rg_burn",
        label: "Burn the marker and send back the ashes",
        detail: "Refuse the game entirely. Let her price that.",
        tone: "ruthless",
        outcome:
          "The ashes arrive at Counting-House Row in a Gull napkin. The message is unmistakable and the harbor repeats it with relish: the Warden doesn't play. Rook, by all reports, smiles when she hears — a real opponent, at last. Vex's book grows a new page with your name at the top.",
        effects: { karma: -5, power: 5, reputation: 3, npcs: { vex: -5 }, heat: 3 },
      },
    ],
  },
  {
    // A GAMBLE, framed as one: the outcome is rolled when the choice is
    // taken (see resolveEventChoice in App.tsx, choice id "cups_gamble").
    // The static effects below are the walk-away price of admission —
    // the roll replaces them entirely.
    id: "ev_cups",
    title: "The Man with Three Cups",
    body: [
      "He works the edge of the crowd with a board, three cups, and a dried pea — and patter like a liturgy. 'Round and round, Warden, the lady travels fast — ten gold says your eyes are faster.' A circle is already gathering. Everybody in it has an opinion about whether the Warden plays.",
    ],
    canFire: (s) => s.gold >= 10 && s.phase >= 1,
    choices: [
      {
        id: "cups_gamble",
        label: "⚄ Play the cups — 10 gold on your eyes",
        detail: "A pure gamble. He might be honest. He is almost certainly not. The crowd is watching either way.",
        tone: "bold",
        outcome: "The cups dance. You point. The harbor holds its breath…",
        effects: {},
      },
      {
        id: "cups_accuse",
        label: "Turn a cup over yourself and show the crowd his hands",
        detail: "No wager. Just proof, in public, of what his hands do while his mouth talks.",
        tone: "shrewd",
        outcome:
          "The pea is in his sleeve — it has always been in his sleeve; the cups are just theater with rent due. The crowd's laugh follows him out of the district. Honest gamblers send you drinks for a week; the other kind update their maps of where the Warden walks.",
        effects: { reputation: 5, power: 3, npcs: { kasper: 4 } },
      },
      {
        id: "cups_walk",
        label: "Walk on — the Warden doesn't gamble in the street",
        detail: "Dignity, intact. The patter follows you half a street anyway.",
        tone: "kind",
        outcome:
          "'The Warden doesn't play!' he calls after you, delighted, to the crowd. 'The Warden has SEEN things!' It gets a laugh. It is, annoyingly, also true.",
        effects: { reputation: 1 },
      },
    ],
  },
  {
    // A GAMBLE with the harbor's strangest stakes: a sealed wager,
    // rolled at resolution (choice id "wager_take" in App.tsx).
    id: "ev_strangers_wager",
    title: "The Stranger's Sealed Wager",
    body: [
      "The man has no face worth remembering, which is itself worth remembering. He sets a sealed envelope on your table like a card dealt face-down. 'Twenty gold inside, or a name inside, or nothing inside but a smell like low tide. Fifteen gold buys the envelope — or walk away and wonder, free of charge, forever.' He smiles like a door closing.",
    ],
    canFire: (s) => s.gold >= 15 && s.day >= 2,
    choices: [
      {
        id: "wager_take",
        label: "⚄ Buy the envelope — 15 gold, no refunds, no idea",
        detail: "A pure gamble. Gold, a name, or low tide. He will not say which, and his smile says he doesn't have to.",
        tone: "bold",
        outcome: "You break the seal in front of him. His smile doesn't move — it just waits to see which of you was right…",
        effects: {},
      },
      {
        id: "wager_refuse",
        label: "Slide it back — 'Keep your weather to yourself'",
        detail: "Wondering forever is a price too. Some pay it gladly.",
        tone: "shrewd",
        outcome:
          "He pockets the envelope with a bow so slight it might be a shrug. 'Most Wardens refuse,' he says. 'The ones who don't are more interesting at funerals.' He is gone before the sentence finishes settling.",
        effects: { power: 2 },
      },
    ],
  },
  // ---- The world recruits you: houses that judge the Warden worth
  // courting arrive with real offers and real prices. Declining
  // politely and declining rudely are different deeds, and the harbor
  // files them differently.
  {
    id: "ev_invite_guild",
    title: "An Invitation, Sealed in Blue",
    body: [
      "The envelope is Guild blue, the hand that delivers it is gloved, and the offer inside is not a request: a factor's retainer of 40 gold, the Guild's prices at your back, its doors open at hours when doors are shut — in exchange for your name on their roster and your weight, when asked, on their side of the scale. Sella's covering note is one line: 'We collect people the way we collect debts, Warden. Slower, and with better wine.'",
    ],
    canFire: (s) =>
      s.factions.guild >= 55 && !s.flags.includes("joined_guild") && !s.flags.includes("refused_guild"),
    choices: [
      {
        id: "invite_guild_accept",
        label: "Sign the roster — take the Guild's coin and colors",
        detail: "+40 gold, Guild +8. The Pale Ledger reads rosters too: Ledger −10, and obligations will come due.",
        tone: "shrewd",
        outcome:
          "Your name goes into the blue book in Sella's own hand, which she does not lend to just anyone. The retainer counts out heavy and clean. By dusk, two Ledger clerks have crossed the street to avoid you — membership, in Vesskar, is a uniform other people can see.",
        effects: { gold: 40, factions: { guild: 8, ledger: -10 }, flags: ["joined_guild"], worldNote: "The Warden wears Guild blue now. The harbor adjusts its arithmetic: some doors open before the knock; others lock at the sound of the step." },
      },
      {
        id: "invite_guild_polite",
        label: "Decline with thanks — and a bottle sent back",
        detail: "No coin, no colors, no grudge. The door stays a door.",
        tone: "kind",
        outcome:
          "You return the envelope unbroken with a bottle of the good ink-dark wine and a note that compliments the offer by refusing it well. Sella reads it twice. 'A Warden who can say no beautifully,' she tells her factor, 'is worth two who say yes cheap.' The Guild's regard rises anyway — respect is also a currency, and you just minted some.",
        effects: { factions: { guild: 4 }, npcs: { sella: 6 }, flags: ["refused_guild"], worldNote: "The Warden refused the Guild's roster — beautifully. Word of the refusal does the harbor's rounds like a good review." },
      },
      {
        id: "invite_guild_rude",
        label: "Send it back torn — 'I don't wear leashes'",
        detail: "The harbor will hear about it. That's rather the point, and rather the cost.",
        tone: "ruthless",
        outcome:
          "The torn envelope goes back by the same gloved hand, and by nightfall the story has grown claws in every counting-house in the Market. The Guild's regard curdles — but the crews who hate leashes repeat your line in the Gull word for word, and some doors that fear the Guild open to the Warden who insulted it.",
        effects: { factions: { guild: -8, docks: 5 }, npcs: { sella: -8 }, reputation: 3, flags: ["refused_guild"], worldNote: "The Warden tore up the Guild's invitation in public. Half the harbor calls it pride; the other half calls it a down payment." },
      },
    ],
  },
  {
    id: "ev_invite_ledger",
    title: "A Courtesy from the Creditor",
    body: [
      "There is no envelope. There is a chair pulled out for you in a counting-house that was empty a minute ago, a glass of something clear, and Vex Halloran being pleasant the way deep water is calm. 'You have a talent for being owed,' he says. 'Work the Ledger's side of the street and the owing runs the other way: protection, names before they're spoken, and my personal word that your file stays thin.' He lets the silence price the rest: the Temple and the Watch will not love it.",
    ],
    canFire: (s) =>
      s.karma <= -20 && !s.flags.includes("joined_ledger") && !s.flags.includes("refused_ledger"),
    choices: [
      {
        id: "invite_ledger_accept",
        label: "Take the Creditor's terms",
        detail: "Ledger +10, heat cools faster under his word. Temple −8, Watch −6 — and debts to Vex compound.",
        tone: "ruthless",
        outcome:
          "You drink. It tastes like nothing, which Vex watches you notice. 'Good,' he says. 'You've learned the flavor of my house.' By morning a Watch patrol that had your corner staked walks the other street instead, and Anselm's face at the Temple door does a thing you will remember on cold nights.",
        effects: { factions: { ledger: 10, temple: -8, watch: -6 }, heat: -10, npcs: { vex: 8 }, flags: ["joined_ledger"], worldNote: "The Warden drinks with the Creditor now. The harbor's honest people update their locks; its dishonest ones update their hopes." },
      },
      {
        id: "invite_ledger_polite",
        label: "Decline, carefully, in his own grammar",
        detail: "Refuse the house without refusing the man. Vex respects arithmetic he can audit.",
        tone: "shrewd",
        outcome:
          "'A debt I can't price is a debt I won't hold,' you say, and set the glass down untasted, precisely centered on its ring. Something in Vex's face does the smallest arithmetic and arrives at respect. 'Then we are both creditors,' he says, 'of each other's restraint.' The door he holds for you is, you understand, a real courtesy — and therefore a real debt of the other kind.",
        effects: { npcs: { vex: 5 }, factions: { ledger: 2 }, flags: ["refused_ledger"], worldNote: "The Warden declined the Creditor in the Creditor's own grammar. The story improves both their legends, which is why both let it live." },
      },
      {
        id: "invite_ledger_rude",
        label: "Pour his drink out on his own floor",
        detail: "He will not forget the sound it made. Neither will anyone he's told.",
        tone: "ruthless",
        outcome:
          "The clear liquid goes down in a slow thread onto the counting-house boards, and the room's temperature changes its mind about you. Vex doesn't rise. 'Waste,' he says mildly, 'is the one sin my house cannot forgive, Warden. We will speak of your account again — at length, and at interest.' The walk home feels longer than the street is.",
        effects: { npcs: { vex: -12 }, factions: { ledger: -8 }, heat: 5, flags: ["refused_ledger"], worldNote: "The Warden poured out the Creditor's drink on the Creditor's floor. The harbor is divided between awe and the strong urge to update its will." },
      },
    ],
  },
  {
    id: "ev_invite_temple",
    title: "The Bell Asks for Your Name",
    body: [
      "Anselm does the asking himself, in the Temple kitchen, over soup he serves with his own hands — which is the Temple's whole diplomacy in one gesture. 'The bell wants a Warden on its roster of friends,' he says. 'Not owned. Befriended. It pays in the coin we have: sanctuary, healing at cost, a word in any courtroom in the city. It asks in the coin we need: that the harbor see the Warden stand with the bell when standing is expensive.'",
    ],
    canFire: (s) =>
      s.karma >= 30 && !s.flags.includes("joined_temple") && !s.flags.includes("refused_temple"),
    choices: [
      {
        id: "invite_temple_accept",
        label: "Stand with the bell",
        detail: "Temple +8, sanctuary's surety in any storm. The Ledger reads rosters too: Ledger −6.",
        tone: "kind",
        outcome:
          "Anselm writes your name in the friends' book in a hand like carved stone, then ladles you more soup, because in his theology gratitude is a food group. By the week's end a Ledger collector crosses himself — wrong religion, right instinct — when your name comes up in his rounds.",
        effects: { factions: { temple: 8, ledger: -6 }, npcs: { anselm: 8, verity: 5 }, flags: ["joined_temple"], worldNote: "The Warden stands with the bell. The Temple's friends' book is short, old, and — the harbor knows — very hard to get struck from by anything but death." },
      },
      {
        id: "invite_temple_polite",
        label: "Thank him, and keep your name your own",
        detail: "The soup was real. So is the refusal. Both can be true, and Anselm knows it.",
        tone: "kind",
        outcome:
          "'My name's the only thing in this city that's wholly mine,' you say. 'I'm keeping it unlisted.' Anselm nods like a man refused by someone whose reasons he keeps in a labeled drawer. 'Then eat as a guest,' he says, 'which in this house is the same table.' The friendship survives the refusal — it was built to.",
        effects: { npcs: { anselm: 4 }, factions: { temple: 2 }, flags: ["refused_temple"], worldNote: "The Warden keeps their name unlisted, and the Temple respects the keeping. Some rosters are stronger for the names that declined them." },
      },
      {
        id: "invite_temple_rude",
        label: "'I don't kneel for bells' — and leave the soup",
        detail: "Anselm will grieve it more than he'll resent it. That is somehow worse.",
        tone: "ruthless",
        outcome:
          "The soup steams between you, untasted, while Anselm looks at you the way he looks at the harbor in a storm year — not angry, just sorry for what the weather does to boats. 'The bell rings for the drowned too,' he says quietly, 'whether or not they liked the sound.' You leave with the crews' respect for nerve and a cold place in your chest where the soup would have gone.",
        effects: { factions: { temple: -8, docks: 4 }, npcs: { anselm: -8 }, flags: ["refused_temple"], worldNote: "The Warden refused the bell with contempt. The Temple's answer is prayer, which in Anselm's hands has a way of reaching places sermons can't." },
      },
    ],
  },
];

// ---------------- Travel events: the road has opinions ----------------

export const TRAVEL_EVENTS: RandomEvent[] = [
  {
    id: "tv_pickpocket",
    title: "Light Fingers on the Road",
    body: [
      "Halfway across the city you feel it — the brush of a hand that isn't yours, gone before you turn. A kid, maybe fourteen, already three alleys away with the crowd closing behind them like water. Your purse is lighter. The street is watching what the Warden does about being robbed like everyone else.",
    ],
    choices: [
      {
        id: "tvp_chase",
        label: "Run them down",
        detail: "Through the lanes, over the carts. The harbor loves a chase.",
        tone: "bold",
        outcome:
          "You corner them in a rope-store yard, both of you breathing like bellows, and take back your purse and a look of pure professional outrage. You let them go with a warning and half the street applauds. Your shoulder disagrees with the whole performance.",
        effects: { health: -5, reputation: 4 },
      },
      {
        id: "tvp_letgo",
        label: "Let it go",
        detail: "Coin is coin. There are hungrier uses of a Warden's afternoon.",
        tone: "kind",
        outcome:
          "You straighten your coat and walk on, poorer, while the street quietly recalculates: either the Warden is merciful, or the Warden can afford it. In Vesskar both readings are a kind of power — the fragile kind.",
        effects: { gold: -10, karma: 3 },
      },
    ],
  },
  {
    id: "tv_toll",
    title: "An Unofficial Toll",
    body: [
      "Three men in old Watch coats — coats only, no lanterns, no authority you can name — have a barrow across the lane and a price for passage, 'for the keeping of the road.' It's a shakedown wearing your own colors' cast-offs, and a small crowd is pretending not to watch.",
    ],
    choices: [
      {
        id: "tvt_pay",
        label: "Pay the toll",
        detail: "Eight gold. Cheaper than a scene. More expensive than it looks.",
        tone: "shrewd",
        outcome:
          "They take it with bows so deep they're mockery, and the barrow rolls aside. Behind you, the crowd files the whole thing away: the Warden pays tolls now. Word like that travels faster than you do, and costs more.",
        effects: { gold: -8, reputation: -3 },
      },
      {
        id: "tvt_refuse",
        label: "Refuse — and walk through them",
        detail: "The seal goes where it likes in its own city. Let them test that.",
        tone: "bold",
        outcome:
          "It nearly goes wrong — hands go to belts — and then the oldest of them reads your face properly and hauls the barrow aside himself. 'Road's kept,' he mutters. You walk through the gap like a tide through a breach, and the crowd's version of this story will be better than the truth by nightfall.",
        effects: { power: 5, reputation: 3, health: -4 },
      },
      {
        id: "tvt_arrest",
        label: "Have them taken for impersonating the Watch",
        detail: "Your colors, stolen, are a crime you'll answer personally.",
        tone: "ruthless",
        outcome:
          "Your shout brings real lanterns at a run, and the three are in irons before the barrow stops rolling. Isolde will approve of the principle. The street approves of the show. Somewhere, though, three families just lost their earners to the Warden's pride in a uniform — and streets keep those accounts too.",
        effects: { power: 4, karma: -4, npcs: { isolde: 6 }, heat: -4 },
      },
    ],
  },
  {
    id: "tv_shortcut",
    title: "A Face at the Alley Mouth",
    body: [
      "Halfway there, a dock kid you half-recognize waves you toward an alley strung with washing: 'Short way, Warden. Everybody uses it.' It could be a kindness. It could be a shortcut in every sense. The main road is long, lamplit, and entirely without surprises, which is its own kind of price.",
    ],
    choices: [
      {
        id: "tvs_take",
        label: "Take the short way",
        detail: "Trust the kid, the laundry, and your own stride.",
        tone: "bold",
        outcome:
          "It is exactly what it promised: six minutes of dripping sheets and sure footing, out the other side with time in your pocket and a new piece of the city's true map in your head. The kid gets a coin and a reputation. So do you — the Warden who walks the warrens like he belongs there.",
        effects: { fatigue: -10, reputation: 2 },
      },
      {
        id: "tvs_main",
        label: "Keep to the lamplit road",
        detail: "Longer. Slower. Nobody's ambush, nobody's favor.",
        tone: "shrewd",
        outcome:
          "The main road delivers you exactly as advertised: late, lamplit, and un-robbed. Behind you the alley keeps its secrets. Prudence is never the story anyone tells — which is, on the whole, the point of it.",
        effects: { fatigue: 4 },
      },
    ],
  },
];

export const randomEventById = (id: string | null) =>
  RANDOM_EVENTS.find((e) => e.id === id) ??
  TRAVEL_EVENTS.find((e) => e.id === id) ??
  R7_EVENTS.find((e) => e.id === id);

/** Pick the next random event for this state, honoring conditions and a
 *  short cooldown so the same trouble doesn't strike twice in a row.
 *  Round-seven events (the quiet man's visits, the knife) ride in the
 *  same pool — rarer by their gates, never by a separate dice. */
export function pickRandomEvent(s: GameState): RandomEvent | null {
  const pool = [...RANDOM_EVENTS, ...R7_EVENTS].filter(
    (e) => !s.recentEvents.includes(e.id) && (!e.canFire || e.canFire(s)),
  );
  if (pool.length === 0) return null;
  // Round eleven: the harbor mood a run began under weights its early
  // deck — the troubles that were in the air at the Warden's coming
  // stay likelier while the run is young. Honest weighting, not a
  // script: a biased event simply holds two tickets in the draw.
  const bias = s.eventBias ?? [];
  if (bias.length > 0 && s.day <= 6) {
    const weights = pool.map((e) => (bias.includes(e.id) ? 2 : 1));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i]!;
      if (r < 0) return pool[i]!;
    }
  }
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

/** Pick a travel event for a trip, honoring the same cooldown. */
export function pickTravelEvent(s: GameState): RandomEvent | null {
  const pool = TRAVEL_EVENTS.filter((e) => !s.recentEvents.includes(e.id));
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}
