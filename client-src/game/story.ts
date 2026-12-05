// The authored story of Vesskar. Every scene offers kind, selfish, and
// ruthless roads; none is ever locked. Flags planted early are harvested
// chapters later — Pip's fate, Mara's smuggling, Sella's ledger, the bell.

import {
hasFlag,
type GameState,
type Scene,
} from "./types";
import { pastById } from "./systems";
import { displayPast } from "./round5";
import { businessValue, currentVillain } from "./round7";

/** The harbor knew you before the seal did — the arrival says so. A
 *  past written in the player's own words is spoken back in them. */
function pastArrivalLine(s: GameState): string {
  if (s.past === "custom") {
    return (
      displayPast(s)?.arrivalLine ??
      "The harbor has a story about you already. It intends to keep telling it."
    );
  }
  return (
    pastById(s.past ?? "")?.arrivalLine ??
    "The harbor has a story about you already. It intends to keep telling it."
  );
}

export const CHAPTERS: { n: number; title: string; sub: string }[] = [
  { n: 1, title: "The Docks", sub: "A new Warden takes the seal" },
  { n: 2, title: "The Ascent", sub: "Every favor has a price" },
  { n: 3, title: "The Reckoning", sub: "The harbor collects its debts" },
];

export const SCENES: Scene[] = [
  // ---------------- Chapter 1: The Docks ----------------
  {
    id: "arrival",
    chapter: 1,
    title: "The Seal Changes Hands",
    body: (s) => [
      "The old Warden of Vesskar is dead. He died on the job, with his debts unpaid. The city council — the Guild, the Watch, and the dock crews, all glaring at each other across one table — has handed his seal to you. You were nobody's first choice. You were the one person everyone could agree on.",
      ...(s.past ? [pastArrivalLine(s)] : []),
      "Below the council hall, the whole port has come out in the rain to see what you are. Crane crews. Barge workers. Watch lanterns. At the back, an old ferryman pushes through the crowd. His face is as weathered as old rope. He holds out a black iron coin, cold as river water. \"For the crossing, Warden,\" he says. \"Everyone pays. Sooner or later.\"",
    ],
    choices: [
      {
        id: "arrival_coin",
        label: "Take the black coin",
        detail: "Put it in your pocket without a word. The old man smiles like you just signed something.",
        tone: "shrewd",
        outcome:
          "The coin is heavier than iron should be. The ferryman is gone before you can ask his name — the crowd swears he was never there. The coin stays cold in your pocket all day.",
        effects: { flags: ["black_coin"], power: 2 },
        next: "pip_theft",
      },
      {
        id: "arrival_kind",
        label: "Greet the dock crews first",
        detail: "Shake Tomas Reyes' hand before any Guild boss gets one. Let the whole port see it.",
        tone: "kind",
        outcome:
          "Tomas' grip is rough from crane work, and careful. \"The old Warden never came down to the cranes,\" he says. \"You're the first.\" A murmur runs through the dock crowd like wind over water.",
        effects: {
          reputation: 6,
          karma: 5,
          npcs: { tomas: 12 },
          factions: { docks: 8 },
          worldNote: "Dock crews speak well of the new Warden — for now.",
        },
        next: "pip_theft",
      },
      {
        id: "arrival_hard",
        label: "Clear the square",
        detail: "Order the Watch to empty the square. Show authority first. Friends can come later — if ever.",
        tone: "ruthless",
        outcome:
          "Isolde's watchmen move through the crowd with their lanterns raised. The square empties in silence, and the silence follows you up the council steps. Fear is a kind of welcome. For some people, it is the only kind they offer twice.",
        effects: {
          power: 8,
          karma: -6,
          reputation: -4,
          npcs: { isolde: 8, tomas: -10 },
          factions: { watch: 6, docks: -8 },
          worldNote: "The square cleared at lantern-point. The docks remember being moved like cargo.",
        },
        next: "pip_theft",
      },
      {
        id: "arrival_coin_toss",
        label: "Scatter coin to the crowd",
        detail: "Spend from your own purse. Buy the port a good first impression of you.",
        tone: "bold",
        outcome:
          "Silver flies over the cobblestones and the crowd surges forward, laughing and scrambling, blessing your name in three languages. Sella Vane watches from the Guild steps, quietly doing the math behind her eyes.",
        effects: {
          wealth: -10,
          reputation: 8,
          karma: 3,
          npcs: { sella: -4, tomas: 5 },
          factions: { docks: 5 },
          worldNote: "The new Warden's silver is already legend on the dock rows — and already spent.",
        },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  // ---- Round eleven: the other beginnings. A run's seed deals one of
  // these shores (or the council square above) — different arrivals,
  // different first problems, different first people. Every road still
  // reaches the harbor's shared first test: a kid, a collar, a crowd.
  {
    id: "op_night_ferry",
    chapter: 1,
    title: "The Night Ferry",
    body: (s) => [
      "You come to Vesskar the way its secrets do: at night, by water, in fog thick enough to lean on. Bram Tiller poles the ferry in silence, and the council's letter — the one that makes you Warden — is getting damp in your coat. Halfway across, the fog gives you a gift it gives no one twice: a barge, unlit, riding low, sliding past close enough to touch.",
      "Aboard it, under a tarp, shapes that are not grain. And at the stern, a man you almost recognize from a harbor you almost remember — who sees your seal catch the lantern light, and goes very still. Then the fog takes the barge back, the way the river takes everything it isn't finished with.",
      ...(s.past ? [pastArrivalLine(s)] : []),
    ],
    choices: [
      {
        id: "ferry_memorize",
        label: "Memorize the barge",
        detail: "No lantern, no shout. Note the cut of her stern, her draft, her heading — and say nothing to anyone. Yet.",
        tone: "shrewd",
        outcome:
          "You count her lanterns — none — and her crew — four — and the way she rides: heavy in the stern, light in the bow, running for the upper crossings. Bram watches you not-watch her. \"You saw nothing, Warden,\" he says at last, with something like respect. \"Good. Nothing's expensive this year.\"",
        effects: {
          power: 4,
          npcs: { bram: 6, mara: 3 },
          flags: ["began_ferry", "ferry_manifest"],
          worldNote: "The new Warden came in on the night ferry and saw something in the fog. What it was, the river isn't saying.",
        },
        next: "pip_theft",
      },
      {
        id: "ferry_hail",
        label: "Hail her, loud",
        detail: "Lantern up, seal out, voice across the water. Let the unlit learn the new law has eyes.",
        tone: "bold",
        outcome:
          "Your voice goes out over black water and comes back alone. The barge doesn't answer, doesn't slow — just leans into the fog and is gone, and the fog closes like a door being polite. Bram poles on. \"Well,\" he says. \"Now they know you're awake.\" Whether that's a warning or a compliment takes the rest of the crossing to not decide.",
        effects: {
          reputation: 4,
          power: 2,
          npcs: { bram: 3, isolde: 4, mara: -4 },
          flags: ["began_ferry"],
          worldNote: "The new Warden hailed an unlit barge on their first crossing. The smugglers' harbor has started as it means to go on: awake.",
        },
        next: "pip_theft",
      },
      {
        id: "ferry_price",
        label: "Ask Bram what silence costs",
        detail: "The ferryman saw what you saw. In Vesskar, a witness is a door — find out which way it opens.",
        tone: "shrewd",
        outcome:
          "Bram doesn't look up from the pole. \"My silence is free, Warden. It's my memory that's dear.\" You settle it in coin and low talk, and by the far shore you know the barge's name, her captain's habits, and which counting-house insures her cargo. The ferryman pockets your silver and something else: the knowledge that the new Warden buys information. That will travel.",
        effects: {
          wealth: -6,
          power: 5,
          npcs: { bram: 8, kasper: 3 },
          flags: ["began_ferry", "ferry_manifest"],
          worldNote: "The ferryman's memory is for hire and the new Warden has already rented it. Word travels the crossings faster than boats.",
        },
        next: "pip_theft",
      },
      {
        id: "ferry_coin",
        label: "Ask about the black coin",
        detail: "Old ferrymen and their customs. Bram has poled this river for forty years — ask what the crossing really costs.",
        tone: "kind",
        outcome:
          "\"Everyone pays, sooner or late,\" Bram says, and something in his face closes like a hand. \"Kings pay in gold. Wardens pay in years.\" He won't say more, but he poles the rest of the way gentler, the way you'd carry something breakable. On the far shore he presses a black iron coin into your palm himself. \"For the crossing,\" he says. \"Yours is started.\"",
        effects: {
          karma: 4,
          npcs: { bram: 10 },
          flags: ["began_ferry", "black_coin"],
          worldNote: "The ferryman gave the new Warden the black coin personally, on the first crossing. The old ones on the dock rows have gone quiet about it.",
        },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_watch_house",
    chapter: 1,
    title: "The Lantern Handover",
    body: (s) => [
      "No square, no crowd, no rain of ceremony. Your seal changes hands inside the Watch house, under two hundred lit lanterns, because Commander Isolde Brandt believes a harbor should see its law where its law actually lives. She sets the seal on the scarred table between you like a drawn weapon being politely returned.",
      "\"The council picked you. The Watch will judge you,\" she says. \"That's not a threat, Warden. That's the job description.\" — and from the yard below comes the sound that will define your first hour: benches going over, a roar, the particular music of watchmen fighting dockhands in the one place both sides call home ground.",
      ...(s.past ? [pastArrivalLine(s)] : []),
    ],
    choices: [
      {
        id: "watch_yard_down",
        label: "Go down into the yard yourself",
        detail: "No orders from the balcony. Down the stairs, into the middle of it, seal in hand.",
        tone: "bold",
        outcome:
          "You walk into the yard the way you walk into weather, and the fighting — forty men, two grievances, one broken bench — slows around you the way a river slows around a stone. You don't shout. You pick up the bench, set it right, and sit on it. Somebody laughs, astonished, and then everybody is laughing, and the brawl becomes a story the Watch will tell about you for a year. Yara Flint, nursing a split lip, grins through it: \"Again, Warden. Do it again sometime.\"",
        effects: {
          power: 6,
          reputation: 5,
          npcs: { yara: 10, isolde: 4, tomas: 4 },
          flags: ["began_watch", "yard_story"],
          worldNote: "The new Warden ended their first brawl by sitting down in the middle of it. The Watch house has decided, provisionally, to be impressed.",
        },
        next: "pip_theft",
      },
      {
        id: "watch_yard_order",
        label: "Order the yard cleared from the balcony",
        detail: "Isolde is watching what kind of commander you'll be. Show her: a voice, a line, consequences.",
        tone: "ruthless",
        outcome:
          "Your voice comes down off the balcony like a dropped gate. Lanterns swing, the yard sorts itself into two sullen halves, and the ringleaders — one of each — are in irons before the echo's done. Isolde's expression doesn't change, which from Isolde is applause. \"Efficient,\" she says. Below, a dockhand spits, memorably, in the direction of your future.",
        effects: {
          power: 8,
          karma: -4,
          npcs: { isolde: 10, yara: -3, tomas: -8 },
          factions: { watch: 6, docks: -5 },
          flags: ["began_watch"],
          worldNote: "The new Warden's first order cleared the Watch yard at lantern-point. Order, the harbor notes. At a price it also notes.",
        },
        next: "pip_theft",
      },
      {
        id: "watch_yard_names",
        label: "Demand the names and the grievance",
        detail: "A brawl is a petition written in fists. Read it properly before you rule on it.",
        tone: "shrewd",
        outcome:
          "It takes an hour and tastes of blood and lamp oil, and at the end of it you know things no council briefing held: the dockhands were protesting a Watch toll nobody authorized, and the watchmen were collecting it because their pay is three weeks late — because the Guild is three weeks late paying the Watch. You file both facts away like knives. Isolde watches you work with the stillness of a woman recalculating.",
        effects: {
          power: 4,
          reputation: 3,
          npcs: { isolde: 6, yara: 5, sella: -3 },
          flags: ["began_watch", "watch_pay_late"],
          worldNote: "The new Warden read their first brawl like a ledger and found the Guild's fingerprints in it. Sella Vane has been informed. Sella Vane is thrilled.",
        },
        next: "pip_theft",
      },
      {
        id: "watch_yard_mercy",
        label: "Treat the hurt first",
        detail: "Split lips and a broken wrist down there. Law can wait ten minutes; bleeding can't.",
        tone: "kind",
        outcome:
          "You roll your sleeves in the Watch yard and set a dockhand's wrist while a watchman holds the lantern, and the yard — forty armed men an hour from a riot — goes quiet in the way of people watching something they didn't expect to respect. The dockhand, white-faced, manages: \"The old Warden never touched the likes of us.\" \"The old Warden,\" Yara says, \"is dead. Noted.\"",
        effects: {
          karma: 7,
          reputation: 4,
          npcs: { yara: 8, tomas: 8, isolde: -2 },
          flags: ["began_watch"],
          worldNote: "The new Warden's first act of office was setting a dockhand's wrist in the Watch yard. The dock rows have heard. Of course they've heard.",
        },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_debtors_dawn",
    chapter: 1,
    title: "The Creditor's Dawn",
    body: (s) => [
      "Your first dawn as Warden begins before the bell, with a knock that isn't a knock so much as an appointment keeping itself. On the post's steps, in the gray, stands a clerk of the Pale Ledger — young, clean, patient as weather — with a file under one arm and the harbor's whole opinion of you still unwritten behind him.",
      "\"Warden. A courtesy call, before your day fills.\" The file is not about the city. Even from the doorway you can see the quality of its attention: tabs, dates, a page of names in a hand too careful to be kind. \"The Ledger likes to know its neighbors. It finds neighbors go better... known.\"",
      ...(s.past ? [pastArrivalLine(s)] : []),
    ],
    choices: [
      {
        id: "debt_read",
        label: "Read the file, here, in front of him",
        detail: "Whatever it holds, you'll meet it standing up, in daylight, with the clerk as your witness.",
        tone: "bold",
        outcome:
          "The file is a genealogy of obligation: debts the harbor owes, debts it is owed, and a blank page at the back with — you understand slowly, the way cold arrives — room for a new name. You read every page. The clerk watches you read with professional admiration. \"Most people don't,\" he says. \"Most people are in it anyway.\" You hand it back heavier than it came.",
        effects: {
          power: 5,
          npcs: { corin: 5, vex: 2 },
          factions: { ledger: 3 },
          flags: ["began_debt", "read_the_file"],
          worldNote: "The new Warden read the Pale Ledger's courtesy file cover to cover on their first morning. The counting-house has upgraded its opinion from 'prey' to 'reader'.",
        },
        next: "pip_theft",
      },
      {
        id: "debt_refuse",
        label: "Refuse the courtesy",
        detail: "Politely, completely, and in a voice meant to be carried back word for word.",
        tone: "shrewd",
        outcome:
          "\"Tell the Creditor his neighbor declines to be known at a price,\" you say, \"and that the post's door is open to creditors at the same hours as to anyone — with a warrant or an appointment, not a dawn ambush.\" The clerk bows like a man filing something. Walking away, he is smiling. Refusals, too, are information, and the Ledger is never not collecting.",
        effects: {
          reputation: 4,
          karma: 2,
          npcs: { corin: -4, vex: -3 },
          factions: { ledger: -4 },
          flags: ["began_debt"],
          worldNote: "The Pale Ledger's dawn courtesy was declined at the Warden's door, in words chosen to travel. They have traveled.",
        },
        next: "pip_theft",
      },
      {
        id: "debt_hospitality",
        label: "Invite him in for tea",
        detail: "Feed the wolf information's opposite: your manners, your questions, your very ordinary morning.",
        tone: "kind",
        outcome:
          "Over tea the clerk — his name is Pell, he's nineteen, he has a mother's cough and a copyist's beautiful hand — tells you more about the Ledger's weather than any file: which houses are buying, which names are cheapening, which page Vex Halloran keeps in a drawer apart. He leaves fed, flustered, and disloyal by exactly one cup's worth. It is the best bargain you'll make all month, and the most dangerous one he will.",
        effects: {
          karma: 4,
          power: 3,
          npcs: { corin: 3, lace: 2 },
          flags: ["began_debt", "clerk_pell"],
          worldNote: "A Ledger clerk took tea at the Warden's post on the first morning and left looking thoughtful. Counting-House Row is wondering which of them that was bad for.",
        },
        next: "pip_theft",
      },
      {
        id: "debt_threat",
        label: "Name the law he is bending",
        detail: "Dawn visits to officers of the harbor have a name in the old statutes. Say it.",
        tone: "ruthless",
        outcome:
          "\"Witnessing a Warden before their first bell,\" you say. \"The old word is 'seasoning' — preparing a man for purchase. It's in the harbor code your master prices so carefully. Shall I have the Watch walk you home, clerk, so you arrive unseasoned?\" Pell goes the color of his own pages. The file leaves with him. So does the story, and stories about the new Warden's teeth are already growing in the telling.",
        effects: {
          power: 6,
          karma: -3,
          reputation: 2,
          npcs: { corin: -8, vex: -5 },
          factions: { ledger: -5 },
          flags: ["began_debt"],
          worldNote: "The new Warden cited harbor law at the Ledger's dawn clerk and sent him home escorted. The counting-house is recalculating what this Warden costs.",
        },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_market_fire",
    chapter: 1,
    title: "First Day, Burning",
    body: (s) => [
      "The smoke finds you before the council does. A stall is burning in the Market Quarter — oil, canvas, somebody's whole year going up in orange — and the quarter is doing what quarters do: a bucket line forming too slowly, a crowd forming too fast, and Kasper Venn standing in the road with his hands in his hair, watching his neighbor's livelihood burn and doing the arithmetic of whether it's about to be his.",
      "Somebody sees the seal. \"Warden!\" — and just like that, before you've signed anything, before you've sat anywhere, the fire is yours.",
      ...(s.past ? [pastArrivalLine(s)] : []),
    ],
    choices: [
      {
        id: "fire_bucket",
        label: "Take a place in the bucket line",
        detail: "First in the chain, seal and all. Let the quarter see the new law get its sleeves wet.",
        tone: "kind",
        outcome:
          "Forty minutes of buckets and your shoulders learn the quarter's names faster than any briefing: the oil-seller's widow who owns the stall, her boy passing buckets with his whole chest, Kasper — Kasper — appearing at your elbow with a second line organized out of nowhere, efficient as sin. The stall is lost. The two beside it aren't. The widow grips your wet sleeve: \"You carried water, Warden. The market remembers who carries water.\"",
        effects: {
          karma: 8,
          reputation: 6,
          npcs: { kasper: 8, tomas: 3 },
          factions: { guild: 3 },
          fatigue: 10,
          flags: ["began_fire"],
          worldNote: "The new Warden's first hour in office was spent in a bucket line, saving two stalls and losing one. The Market Quarter has opinions, and for once they're warm.",
        },
        next: "pip_theft",
      },
      {
        id: "fire_command",
        label: "Commandeer the quarter",
        detail: "Wells, roofs, firebreaks — pull down the two stalls in the fire's path and end it like a general.",
        tone: "ruthless",
        outcome:
          "It works the way amputation works. Hooks and axes, Kasper's own crew moving fastest once somebody finally gives an order worth obeying, and the fire dies in a lane of wreckage you made on purpose. The widow's stall is ash; her neighbor's, which you sacrificed, was insured with the Guild — she looks at the ruin of her year and then at you, doing arithmetic that will take her a long time to finish. The quarter is safe. The quarter knows what safety costs now, and who decides.",
        effects: {
          power: 8,
          karma: -5,
          reputation: -2,
          npcs: { kasper: 5, sella: 3 },
          flags: ["began_fire", "fire_lane"],
          worldNote: "The new Warden ended their first fire by pulling down two stalls to save the quarter. Efficient, the market says. It says it carefully.",
        },
        next: "pip_theft",
      },
      {
        id: "fire_ask",
        label: "Ask who set it — while it burns",
        detail: "Fires in the Market Quarter are messages more often than accidents. Read this one before the water washes it away.",
        tone: "shrewd",
        outcome:
          "Oil doesn't spill uphill. You walk the wet edge of the crowd with your eyes open and find it in pieces: a lamp placed, not dropped; a debt-collector's token nailed to the stall-post, still warm; three people who saw a clean young man in a copyist's apron walking away against the flow. You keep all of it, quietly, the way you keep a knife you may need later. The fire burns out. The message is yours now.",
        effects: {
          power: 5,
          npcs: { kasper: 4, corin: -3 },
          flags: ["began_fire", "fire_was_set"],
          worldNote: "The market fire was set — a collector's token nailed to the post — and the new Warden noticed before the water did. Somewhere, a clean young man is washing lamp oil off his hands.",
        },
        next: "pip_theft",
      },
      {
        id: "fire_pay",
        label: "Open the post's purse for the widow",
        detail: "Before the ashes cool: coin for timber, canvas, and stock. Let the quarter price your mercy early.",
        tone: "bold",
        outcome:
          "You count Guild-weight silver into the widow's ash-black hands in front of the whole smoking quarter, and the sound it makes is louder than the fire was. Kasper watches the way he watches weather arriving. \"Generous,\" he says. \"Or buying something. In this market, Warden, those are the same sentence with different weather.\" The widow doesn't care which it is. Her boy is already measuring for new canvas.",
        effects: {
          wealth: -8,
          gold: -10,
          karma: 6,
          reputation: 7,
          npcs: { kasper: 6, sella: -3 },
          factions: { guild: 2 },
          flags: ["began_fire"],
          worldNote: "The new Warden rebuilt a burned widow's stall out of the post's own purse before the ashes cooled. The Market Quarter is doing new arithmetic about the seal.",
        },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_bell_morning",
    chapter: 1,
    title: "The Bell Rings Wrong",
    body: (s) => [
      "The great bell of the Bell Temple rings your first morning in — and rings it wrong. Six strokes for the fifth hour, the last one cracked and trailing, and on the Temple steps below it a pilgrim is dying in a way that makes the sisters step back: gray as river clay, breathing like a man drinking the air, a pilgrim's staff still knotted in his fist and a destination written on his wrist in a hand that shakes even now.",
      "Father Anselm comes down the steps at a pace that costs him, looks at the dying man, then at you and the seal you haven't warmed yet. \"Warden,\" he says, \"the bell has been wrong for three mornings. I was beginning to think it was ringing for somebody. Come and see who.\"",
      ...(s.past ? [pastArrivalLine(s)] : []),
    ],
    choices: [
      {
        id: "bell_tend",
        label: "Tend him yourself",
        detail: "Kneel on the Temple steps. Whatever this sickness is, meet it at arm's length first.",
        tone: "kind",
        outcome:
          "His skin is cold in a way fever never manages, and his pulse is a rumor. You get water into him and his head supported, and for a moment his eyes open — find yours — and clear with a terror so specific it has an address. \"Not the water,\" he whispers. \"Tell them — not the upper water.\" Then the gray takes him back, breathing, not waking. Sister Verity, who has watched you work, says quietly: \"The bell chose its Warden well. Whether the Warden survives the choosing is the bell's other question.\"",
        effects: {
          karma: 7,
          npcs: { anselm: 10, verity: 8 },
          factions: { temple: 6 },
          flags: ["began_bell", "upper_water"],
          worldNote: "A pilgrim is dying of something gray on the Temple steps, whispering about the upper water. The new Warden knelt and listened. The Temple has noted both facts.",
        },
        next: "pip_theft",
      },
      {
        id: "bell_order",
        label: "Order the steps cleared and the well-house sealed",
        detail: "If this is plague, sentiment is a vector. Quarantine first, questions after.",
        tone: "ruthless",
        outcome:
          "The Watch cordons the steps inside the quarter-hour, and the Temple's morning crowd learns the new Warden's first public word is 'back'. Anselm doesn't argue — he has buried plague years and knows the shape of the arithmetic — but he looks at the sealed well-house a long time. \"You decide quickly, Warden,\" he says. \"Pray the bell is only wrong about the hour.\"",
        effects: {
          power: 6,
          karma: -4,
          npcs: { anselm: -3, isolde: 5 },
          factions: { temple: -3, watch: 3 },
          flags: ["began_bell", "upper_water"],
          worldNote: "The new Warden sealed the Temple well-house on their first morning over a gray, dying pilgrim. Half the quarter calls it sense. Half calls it the bell's omen coming true.",
        },
        next: "pip_theft",
      },
      {
        id: "bell_question",
        label: "Question the sisters about the bell",
        detail: "Three mornings wrong, Anselm said. Bells don't err. Bell-ringers do — or something is being announced.",
        tone: "shrewd",
        outcome:
          "Sister Verity answers before Anselm can be diplomatic: the bell's keeper is old Petter Lonn, forty years on the rope — and Petter has been abed with a fever for three mornings. The ringer these three mornings is a substitute, a quiet man nobody hired, who is gone by the time the echo is. And the strokes: six, for three mornings, at the fifth hour. \"Six strokes is the old harbor signal for a death in the counting-houses,\" Verity says. \"Somebody is tolling a death that hasn't happened. Or announcing one they've arranged.\"",
        effects: {
          power: 5,
          npcs: { verity: 10, anselm: 4 },
          flags: ["began_bell", "bell_substitute"],
          worldNote: "The Temple bell has been rung three mornings by a substitute nobody hired, tolling a counting-house death that hasn't happened yet. The new Warden is asking the right questions, says the Temple. Says it quietly.",
        },
        next: "pip_theft",
      },
      {
        id: "bell_pay",
        label: "Pay for his care from the post's purse",
        detail: "Temple infirmary, best cot, a sister at his side — and a watcher of your own at the door.",
        tone: "bold",
        outcome:
          "Coin moves him into the infirmary's best light with Verity's own hands on the case, and a quiet word buys you something the coin didn't name: the first report of anything he says, in fever or out of it, comes to you before it goes anywhere else. Anselm approves of the care and prices the watcher correctly. \"You spend like a man buying a witness, Warden,\" he says, not unkindly. \"I pray he lives to be one.\"",
        effects: {
          wealth: -5,
          gold: -8,
          karma: 4,
          npcs: { anselm: 7, verity: 6 },
          factions: { temple: 4 },
          flags: ["began_bell", "upper_water"],
          worldNote: "The dying pilgrim lies in the Temple infirmary at the Warden's expense, and everything he says will be carried to the post. The harbor is learning how this Warden spends.",
        },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  // ---- Round thirty-three: the Wide Harbor's beginnings. Twenty
  // more doors into Vesskar, each in the orbit of an established
  // soul. Every one of them leaves by a road that goes somewhere:
  // the spine of chapter one, a board job, a debt, a door. ----
  {
    id: "op_cranes_verdict",
    chapter: 1,
    title: "The Cranes' Verdict",
    body: [
      "They do not cheer on the crane rows. When the seal is read out, Tomas Reyes — thirty years on the cranes, two fingers short and every docker in Vesskar behind him — simply climbs down, wipes his hands, and reads the crews' verdict aloud like a weather report: \"We'll see.\" It is, the whole harbor understands, the warmest welcome the docks have ever given a Warden on the first morning.",
      "Then a grain hoist jams above the deck with a full load swinging, and every eye on the rows turns — not to the load. To you.",
    ],
    choices: [
      {
        id: "cranes_hands",
        label: "Take a rope yourself",
        detail: "Off with the coat, hands on the line with the crews. The seal can watch.",
        tone: "bold",
        outcome:
          "You haul with the crews until the load settles and the deck breathes again, and your hands blister in the honest places. Tomas looks at the blisters the way other men look at signatures. \"The last Warden sent a clerk,\" he says. \"You'll do.\"",
        effects: { power: 3, npcs: { tomas: 6 }, factions: { docks: 4 }, flags: ["began_cranes"] },
        next: "pip_theft",
      },
      {
        id: "cranes_order",
        label: "Direct the work from the deck",
        detail: "Voice up, crews placed, the jam cleared by command — the post's way.",
        tone: "shrewd",
        outcome:
          "Your orders are good ones — the right crew to the right rope, nobody under the load — and the jam clears in half the usual time. Tomas nods once, a foreman's nod. \"You know work when you see it,\" he grants. \"Most don't.\"",
        effects: { reputation: 3, npcs: { tomas: 4, joren: 3 }, flags: ["began_cranes"] },
        next: "pip_theft",
      },
      {
        id: "cranes_names",
        label: "Ask who was on the hoist, by name",
        detail: "Before blame, before anything: the names of the crew, and whether anyone is hurt.",
        tone: "kind",
        outcome:
          "Nobody is hurt, and the asking lands deeper than the saving would have. The crew chief answers for the rows: \"He asked their names first. Write that down somewhere.\" Tomas, who keeps exactly such a book, does.",
        effects: { karma: 3, npcs: { tomas: 5, ana: 2 }, flags: ["began_cranes"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_sellas_invitation",
    chapter: 1,
    title: "Breakfast with the Factor",
    body: [
      "Sella Vane's breakfast table overlooks the Guild warehouse, and the invitation — delivered before you had finished unpacking — was phrased the way she phrases everything: as a courtesy with a ledger inside it. The eggs are excellent. The tea is better. The view of every cargo that enters Vesskar legally is the actual meal.",
      "\"Let us not pretend, Warden,\" she says, pouring. \"The Guild will try to buy you by winter. Everyone does, of everyone; it's our love language. I merely wanted to be first — and to warn you that my offer, when it comes, will be the honest one. The others will lie about the price.\"",
    ],
    choices: [
      {
        id: "sella_accept",
        label: "Accept the warning, and the breakfast",
        detail: "Eat. Listen. Let the Guild's factor believe she has your measure.",
        tone: "shrewd",
        outcome:
          "You eat everything and commit to nothing, and Sella's smile widens by the exact width of professional respect. \"Oh, good,\" she says. \"A Warden who can sit at a table. The Row has been so bored.\" She walks you out past a warehouse door that opens, pointedly, as you pass.",
        effects: { gold: 6, npcs: { sella: 5 }, factions: { guild: 3 }, flags: ["began_sella"] },
        next: "pip_theft",
      },
      {
        id: "sella_decline",
        label: "Decline — politely, and on the record",
        detail: "The post does not breakfast with the houses it polices. Say so kindly.",
        tone: "bold",
        outcome:
          "\"A principle,\" Sella says, delighted, as the untouched plate is carried away. \"How refreshing. How expensive.\" She means both, and the whole Row hears of it by noon: the new Warden cannot be breakfasted. Prices on your name move in two directions at once.",
        effects: { reputation: 4, npcs: { sella: 2, isolde: 3 }, flags: ["began_sella"] },
        next: "pip_theft",
      },
      {
        id: "sella_counter",
        label: "Make a counter-offer of your own",
        detail: "Breakfast for breakfast: her table today, your post's table next week — your questions, your menu.",
        tone: "bold",
        outcome:
          "For one full second, Sella Vane is surprised, and it is worth more than the eggs. \"Counter-offer accepted,\" she says, \"and noted.\" She writes something in a small book, in a hand too small to read, and you understand you have just been entered in a ledger whose existence she has never admitted to anyone.",
        effects: { power: 3, npcs: { sella: 6 }, flags: ["began_sella", "sella_countered"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_kasper_first_light",
    chapter: 1,
    title: "First Light at Kasper's",
    body: [
      "The Night Market closes at dawn, which is when Kasper does his real business: the counting, the judging, and — this morning, apparently — the new Warden. He is waiting between the shuttered stalls with two cups of something hot and the air of a man who has already decided what you're worth and is curious whether you'll agree.",
      "\"First light prices, Warden,\" he says, handing you a cup. \"Before the lanterns, before the crowds. Everything in this market is cheaper before anyone's awake to want it. Including, historically, Wardens. Walk with me. Tell me what you'd pay for a quiet first month.\"",
    ],
    choices: [
      {
        id: "kasper_walk",
        label: "Walk the lanes with him",
        detail: "See the market as its keeper sees it: the real stock, the real prices, the real doors.",
        tone: "shrewd",
        outcome:
          "He shows you everything: which stalls are fronts, which are honest, which door the Watch pretends not to know about. It is an education money cannot usually buy, offered free — which, from Kasper, means it costs the most expensive thing there is: being known to have received it.",
        effects: { gold: 5, npcs: { kasper: 6 }, flags: ["began_kasper", "market_shown"] },
        next: "pip_theft",
      },
      {
        id: "kasper_nothing",
        label: "\"A quiet month isn't for sale. Neither am I.\"",
        detail: "Drink his coffee. Decline his premise. Keep the morning.",
        tone: "bold",
        outcome:
          "Kasper laughs — a real laugh, startled out of him. \"Oh, the Watch will hate you,\" he says happily. \"Commander Brandt keeps trying to buy quiet too, only she calls it order.\" He refuses payment for the coffee. \"First one's free,\" he says, \"is a lie merchants tell. Consider it an investment.\"",
        effects: { reputation: 3, npcs: { kasper: 4, isolde: 2 }, flags: ["began_kasper"] },
        next: "pip_theft",
      },
      {
        id: "kasper_price",
        label: "Ask what HE'D pay — for a fair market",
        detail: "Turn the question around: name the price of a Warden who keeps the lanes open and the tolls honest.",
        tone: "shrewd",
        outcome:
          "\"A fair market,\" Kasper repeats, tasting it like a coin. \"You'd be the first to offer one at cost.\" He names a number — not in gold: in warnings, in first refusals, in doors held open. You understand you have just been quoted the market's real currency, and it isn't money.",
        effects: { wealth: 3, npcs: { kasper: 7 }, flags: ["began_kasper", "kasper_currency"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_yaras_patrol",
    chapter: 1,
    title: "The Dawn Patrol",
    body: [
      "Lieutenant Yara Flint is waiting at the post door before the bell, lantern in hand, with the expression of a woman who has drawn the short straw and intends to make it educational. \"Commander says the new Warden walks a patrol before sitting in the chair. My patrol. My corners. Keep up, ask questions, touch nothing.\"",
      "The harbor she shows you is not the one on the council's maps. It is a harbor of owed favors, watched doors, and corners where the Watch's authority is a negotiation renewed nightly — and Yara Flint, it becomes clear, is the negotiator the whole arrangement stands on.",
    ],
    choices: [
      {
        id: "yara_learn",
        label: "Learn her corners, her way",
        detail: "Watch how authority actually works here: the greetings, the warnings, the debts called and forgiven.",
        tone: "shrewd",
        outcome:
          "By the third corner you understand: Yara's patrol is a web of small mercies and exact memories, and the harbor is quieter for it than any garrison could make it. \"Law's a tool,\" she says, reading your face. \"Most Wardens think it's a throne. You might last.\"",
        effects: { npcs: { yara: 7 }, factions: { watch: 3 }, flags: ["began_patrol"] },
        next: "pip_theft",
      },
      {
        id: "yara_order",
        label: "Note every lax corner for reform",
        detail: "The book says patrols run one way. The harbor will learn it.",
        tone: "bold",
        outcome:
          "Your list is accurate, thorough, and — Yara makes sure you understand — a list of the exact arrangements that keep three districts from open war with the Watch. \"Write it all down, Warden,\" she says evenly. \"Then come walk it again in a month and tell me which page you'd burn first.\"",
        effects: { power: 3, npcs: { yara: 2, isolde: 4 }, flags: ["began_patrol", "patrol_list"] },
        next: "pip_theft",
      },
      {
        id: "yara_mercy",
        label: "Back her call at the toll corner",
        detail: "When she waves a smuggler's widow through without the toll, stand behind the decision — publicly.",
        tone: "kind",
        outcome:
          "The widow goes through with her basket and her dignity, and the corner watches the new Warden choose a sergeant's judgment over the letter of the toll. Yara says nothing until the next street. Then: \"You just spent authority you haven't earned yet, on my say-so. I pay my debts, Warden. Remember that you own one.\"",
        effects: { karma: 3, npcs: { yara: 8 }, flags: ["began_patrol", "yara_debt"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_anselms_ward",
    chapter: 1,
    title: "The Infirmary's First Morning",
    body: [
      "The message from the Temple is not a summons; it is a request, in Anselm's own hand: an extra pair of hands at the infirmary before the bell, if the new Warden is the kind who answers those. The ward is full — fever season starting early in the lower wards — and the harbor's physician works the rows of cots like a man defusing the morning one patient at a time.",
      "\"Hold this basin. No — like you mean it.\" He does not look up from the stranger's stitches. \"Everyone who holds power in this city eventually holds it over a sickbed, Warden. I prefer to know early what their hands do when there's nothing to gain.\"",
    ],
    choices: [
      {
        id: "anselm_hands",
        label: "Work the whole round at his side",
        detail: "Basins, bandages, broth — the infirmary's full morning, no rank pulled.",
        tone: "kind",
        outcome:
          "Three hours later your sleeves are ruined and two fever patients are sleeping easy who weren't. Anselm finally looks at you properly. \"Your hands are steady and you don't flinch at the smell. The harbor will test the rest. The Temple's door is open to you — you've paid the usual fee, which is work.\"",
        effects: { karma: 4, npcs: { anselm: 7 }, factions: { temple: 3 }, flags: ["began_infirmary"] },
        next: "pip_theft",
      },
      {
        id: "anselm_fund",
        label: "Fund the ward instead — coin, publicly",
        detail: "The post's purse can do more than your hands. Let the quarter see it.",
        tone: "bold",
        outcome:
          "The donation is generous and announced, and the lower wards hear of it before the bell finishes. Anselm accepts it with a surgeon's economy: \"Coin buys bandages. It doesn't buy what I was testing for. Still—\" the ghost of a smile, \"—the bandages are real, and so is the fever. Come back when you want the other examination.\"",
        effects: { gold: -10, reputation: 4, npcs: { anselm: 4, ines: 3 }, flags: ["began_infirmary", "ward_funded"] },
        next: "pip_theft",
      },
      {
        id: "anselm_ask",
        label: "Ask him what the fever really is",
        detail: "Fever season starting early, in one district, all at once. Ask the physician what he's not printing.",
        tone: "shrewd",
        outcome:
          "Anselm's hands stop for exactly one stitch. \"Early, localized, and — in my private judgment — helped,\" he says at last. \"Someone is teaching the lower wards to be sick, Warden, or someone is profiting from their being so. I have no proof. I have a ward full of evidence. When you find which, you'll find my name already in your book.\"",
        effects: { power: 2, npcs: { anselm: 6 }, flags: ["began_infirmary", "fever_helped"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_nessas_house",
    chapter: 1,
    title: "A Table at the Drowned Gull",
    body: [
      "Nessa's Drowned Gull is the harbor's neutral ground — the one room where Watch, Ledger, Fleet, and Guild all drink under a rule older than the council: what is said at the Gull stays at the Gull. She seats you herself, at the corner table, in view of everyone, which you understand by the second drink is the entire point.",
      "\"New Wardens get one free education, love,\" Nessa says, \"and it's this table. By midnight you'll know what every house in Vesskar thinks the seal is for. By morning, every house will know what you did with the knowing. Sit. Drink slow. It's a curriculum.\"",
    ],
    choices: [
      {
        id: "nessa_listen",
        label: "Sit the whole evening and listen",
        detail: "The Gull's curriculum: who fears the seal, who wants it, who's already priced it.",
        tone: "shrewd",
        outcome:
          "You learn more in one evening than the council's briefing held in a month: which factor is skimming, which sergeant is for sale, which crew is one bad winter from the Ledger's hook. Nessa refills your cup exactly once. \"That's the education, Warden. The examination is the rest of your life.\"",
        effects: { power: 3, npcs: { nessa: 6 }, flags: ["began_gull", "gull_curriculum"] },
        next: "pip_theft",
      },
      {
        id: "nessa_declare",
        label: "Stand and declare the house rules — yours",
        detail: "Neutral ground stays neutral: no arrests from this room, no business of the post done drunk. Say it where all houses hear it.",
        tone: "bold",
        outcome:
          "The room goes quiet in the way of people memorizing. A Ledger man raises his cup first; a Watch sergeant matches him; the Fleet's table bangs approval on the wood. Nessa leans close as the noise returns. \"You've just made a law in my house and had it ratified by acclamation. Do you know how long that usually takes? Neither do I. It's never happened.\"",
        effects: { reputation: 5, npcs: { nessa: 5, isolde: 2, corin: 2 }, flags: ["began_gull", "gull_law"] },
        next: "pip_theft",
      },
      {
        id: "nessa_kind",
        label: "Ask after the house — and mean it",
        detail: "Who keeps neutral ground neutral? Ask Nessa what it costs her, and what the post can carry of it.",
        tone: "kind",
        outcome:
          "Nobody has ever asked her that on a first night; her pause says so. \"It costs me being everyone's friend and no one's, love. Every day, in full.\" She looks at you differently after. \"If the post ever wants to help carry it — the post can start by remembering my regulars are people, not evidence.\"",
        effects: { karma: 3, npcs: { nessa: 8 }, flags: ["began_gull", "nessa_cost"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_jorens_debt",
    chapter: 1,
    title: "The Stevedore's IOU",
    body: [
      "It is waiting in the post's strongbox, on top, where the council's clerk swears he did not put it: an IOU three years old, dock-crew paper, in a stevedore's careful hand. Joren Pike owes forty gold — to the Warden's post, which means, as of this morning, to you. Nobody remembers the loan. Two people, you will learn, remember it very differently.",
      "Joren himself arrives before you've finished reading — a mountain of a docker with his hat in both hands, not begging, exactly, but arranged in the shape of a man prepared to. \"Heard it surfaced,\" he says. \"Came to hear what it costs.\"",
    ],
    choices: [
      {
        id: "joren_collect",
        label: "Collect — the post's coin is the post's",
        detail: "Forty gold, on a schedule the crews can bear, but collected. The seal is not a charity.",
        tone: "bold",
        outcome:
          "You set terms a working man can actually meet — weekly, against his crane wages, no interest — and Joren signs with something almost like relief. \"Straight's straight,\" he says. \"The crews'll hear it was fair.\" They do. The word fair, on the docks, is a kind of currency too.",
        effects: { gold: 14, npcs: { joren: 3, tomas: 2 }, flags: ["began_iou", "iou_collecting"] },
        next: "pip_theft",
      },
      {
        id: "joren_burn",
        label: "Burn it, here, in front of him",
        detail: "Three-year-old paper, a working man's winter. The post can afford the gesture — once, memorably.",
        tone: "kind",
        outcome:
          "The paper catches, curls, and is gone, and Joren Pike stares at the ash like a man watching weather change. \"You don't know what that buys you on the rows, Warden.\" \"Enlighten me,\" you say. \"Everything,\" he says simply. \"It buys you everything, forever, once. Spend it well.\"",
        effects: { karma: 5, npcs: { joren: 9, tomas: 4 }, factions: { docks: 3 }, flags: ["began_iou", "iou_burned"] },
        next: "pip_theft",
      },
      {
        id: "joren_sell",
        label: "Ask who'd buy this debt — and why it's wanted",
        detail: "Paper nobody remembers, surfacing the morning the seal changes hands. Somebody put it there. Ask Joren who.",
        tone: "shrewd",
        outcome:
          "Joren goes very still. \"The Ledger offered me thirty for it last winter — for a debt owed to the POST, Warden. Ask yourself what the Pale Ledger wants with a paper claim on your strongbox's honesty.\" He leaves the question on the desk like a second IOU, and it is worth more than the first.",
        effects: { power: 3, npcs: { joren: 5 }, flags: ["began_iou", "iou_ledger_interest"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_ines_remedy",
    chapter: 1,
    title: "Ines' Remedy",
    body: [
      "She is waiting in the lower wards before you've even reached the post — Ines Marlowe, who doses half the harbor and answers to the Temple for none of it, with a wrapped bottle in her hand and a look that measures you the way she measures tinctures: exactly, and without sentiment.",
      "\"For a patient,\" she says, pressing it into your hand. \"Not you. Someone whose name doesn't go in books. You'll know them when the fever finds them — everyone will, that's the trouble. When it does: two drops, no more, and you tell NO ONE where it came from. Fail at any of that, Warden, and you'll learn what the lower wards think of the seal. Succeed, and you'll learn it too.\"",
    ],
    choices: [
      {
        id: "ines_sworn",
        label: "Swear it, and take the bottle",
        detail: "Two drops, no name, no questions — a lower-wards oath, taken seriously.",
        tone: "kind",
        outcome:
          "She studies you for the oath the way she'd study a pulse. \"You didn't ask who. You didn't ask why. Either you're the Warden the wards have been praying for or you're the best liar the council ever sent us.\" A beat. \"I'll know by winter. Take the bottle.\"",
        effects: { npcs: { ines: 8 }, karma: 3, flags: ["began_remedy", "ines_remedy_held"] },
        next: "pip_theft",
      },
      {
        id: "ines_name",
        label: "Ask the patient's name — the post protects better knowing",
        detail: "An unnamed patient is an unguarded one. Make the case, respectfully.",
        tone: "shrewd",
        outcome:
          "\"The post protects,\" Ines repeats, without warmth. \"The post also writes things down, Warden, and books get read by the wrong eyes on a schedule you don't control.\" She takes the bottle back — gently, which is worse. \"Come find me when you understand what a name costs down here. I'll keep it cold.\"",
        effects: { npcs: { ines: 3 }, power: 2, flags: ["began_remedy", "ines_refused_once"] },
        next: "pip_theft",
      },
      {
        id: "ines_price",
        label: "Ask what the remedy is worth — in the open",
        detail: "If it's priceless, say so. If it has a price, the post will pay it and owe nothing hidden.",
        tone: "bold",
        outcome:
          "Ines laughs once, genuinely surprised. \"Everything has a price with you seal-people. Fine. It's worth a life, Warden — that's the price, and the currency is that you carry it and keep your mouth shut.\" She presses the bottle on you anyway. \"Consider yourself invoiced.\"",
        effects: { npcs: { ines: 6 }, wealth: 2, flags: ["began_remedy", "ines_remedy_held"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_corins_errand",
    chapter: 1,
    title: "The Lieutenant's Errand",
    body: [
      "He is courteous the way deep water is calm. Corin Ash — the Creditor's lieutenant, the Pale Ledger's smiling hand — is waiting at the post with a parcel wrapped in oilcloth, an address on Counting-House Row, and the manner of a man delivering a wedding gift.",
      "\"A courtesy between houses, Warden. The parcel goes to the address; the address confirms receipt; you ask nothing, because there is nothing to ask — it is, I give you my word, exactly what it appears to be.\" He smiles. \"The Ledger pays fifteen gold for the courtesy. The Ledger always pays. That is rather our whole reputation.\"",
    ],
    choices: [
      {
        id: "corin_run",
        label: "Run the errand, exactly as asked",
        detail: "Fifteen gold, no questions, one delivered parcel. The Ledger's credit begins.",
        tone: "shrewd",
        outcome:
          "The address is a counting-house that officially does not exist; the confirmation is a nod from a man who does not look up. By evening the fifteen gold is in the post's purse and a second, smaller parcel of excellent tea is at your door, unmarked. The Ledger pays. The Ledger also, you understand perfectly, records.",
        effects: { gold: 15, npcs: { corin: 5 }, factions: { ledger: 3 }, flags: ["began_errand", "ledger_courtesy_done"] },
        next: "pip_theft",
      },
      {
        id: "corin_open",
        label: "Open the parcel first",
        detail: "The Warden's seal does not carry sealed cargo blind. Not even — especially not — for the Ledger.",
        tone: "bold",
        outcome:
          "Inside: a child's christening cup, silver, engraved with a name the Row will pay to forget, and a note in a dead man's hand. It is exactly what it appears to be — a debt being returned to a family that cannot be seen receiving it. Corin, informed by evening, is not angry. He is something worse: interested. \"The Warden reads the mail,\" he says. \"Noted, with respect.\"",
        effects: { power: 3, npcs: { corin: 1, sella: 3 }, flags: ["began_errand", "errand_opened"] },
        next: "pip_theft",
      },
      {
        id: "corin_refuse",
        label: "Refuse the courtesy, in full, in daylight",
        detail: "The post is not the Ledger's courier. Return the parcel and the offer together.",
        tone: "bold",
        outcome:
          "\"Of course,\" Corin says, entirely unoffended, and takes the parcel back with a small bow. \"The offer stands until it doesn't, Warden. They usually come back — not the Wardens. The offers.\" The Row hears of the refusal by dusk, and prices it, variously, as integrity, arrogance, and an opening bid.",
        effects: { reputation: 4, npcs: { corin: 2, isolde: 3 }, flags: ["began_errand", "errand_refused"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_laces_stair",
    chapter: 1,
    title: "The Widow's Stair",
    body: [
      "The Veil Steps climb between blind corners, and halfway up them, in a doorway that serves three addresses and answers to none, the Widow Lace is having tea. There are two cups. She has been expecting you with an accuracy that would be unsettling from anyone whose trade is not, precisely, unsettling people.",
      "\"Three true rumors and one warning, Warden, at no charge — which the wise will price correctly. The rumors: the Guild is short of grain and lying about it; a judge is about to become very interested in you; and someone in this city has already decided what your death will be worth. The warning—\" she pours, \"—is that I tell every new Warden this. Only the ones who ask which parts I invented get told.\"",
    ],
    choices: [
      {
        id: "lace_ask",
        label: "\"Which parts did you invent?\"",
        detail: "Ask the question her warning prices.",
        tone: "shrewd",
        outcome:
          "\"One word,\" Lace says, delighted. \"'Already.' The rest is merely early.\" She drinks. \"You'll do, Warden. The last one asked for the rumors in writing. He's a cautionary tale now — I tell him to the new ones, in the part of the conversation you haven't reached yet.\"",
        effects: { power: 3, npcs: { lace: 7 }, flags: ["began_lace", "lace_question_asked"] },
        next: "pip_theft",
      },
      {
        id: "lace_tea",
        label: "Drink the tea. Say nothing at all",
        detail: "Let the silence work. The Widow respects an audience that doesn't perform.",
        tone: "shrewd",
        outcome:
          "You drink the whole cup in companionable silence while the Steps carry their traffic around the doorway like water around a stone. At the end Lace nods, once, with something almost like respect. \"Most people fill the quiet with their secrets. You filled it with tea. The Steps will remember that, Warden. The Steps remember everything — that's rather their problem, and occasionally yours.\"",
        effects: { npcs: { lace: 8, ivo: 2 }, flags: ["began_lace", "lace_silence"] },
        next: "pip_theft",
      },
      {
        id: "lace_warn",
        label: "Warn her back: the Steps are the post's business now",
        detail: "Courteous, exact, and final: smuggling has a new Warden, and the widow's stair is on the map.",
        tone: "ruthless",
        outcome:
          "\"Oh, splendid,\" Lace says mildly, \"a threat before breakfast. The last Warden who threatened me on these steps is — well. You'd know his name from the memorial roll.\" She refills your cup anyway. \"I do hope you're cleverer than him, Warden. He was dreadfully sincere too.\"",
        effects: { reputation: 3, npcs: { lace: 2, mara: -2 }, flags: ["began_lace", "lace_warned"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_anas_list",
    chapter: 1,
    title: "Ana's List",
    body: [
      "She is sixteen, she has her sister's garret, her brother's nerve, and a list. Ana — Pip's elder sister, the harbor's youngest head of household — puts it on the post's desk without preamble: eleven names, all dock children, all one bad winter from the workhouse, the Ledger's charity hook, or the river.",
      "\"The post feeds the cranes and fines the smugglers and calls it a harbor,\" she says. \"These eleven aren't in anybody's book but mine. I'm not asking for coin, Warden. I'm asking you to keep a list. Winter's coming. When one of these names goes cold, I want the city to have to say so out loud.\"",
    ],
    choices: [
      {
        id: "ana_take",
        label: "Take the list — and copy it into the post's book",
        detail: "Eleven names, in the Warden's own hand, in the harbor's official record. Now they exist.",
        tone: "kind",
        outcome:
          "You copy every name in front of her, slowly, in your best hand. Ana watches the pen the whole time. \"That's it,\" she says at last, a little unsteady. \"That's all I ever wanted anybody to do. Pip says the last Warden laughed. Pip lies about a lot of things. He didn't lie about that.\"",
        effects: { karma: 4, npcs: { ana: 8, pip: 5 }, factions: { docks: 2 }, flags: ["began_list", "anas_list_kept"] },
        next: "pip_theft",
      },
      {
        id: "ana_fund",
        label: "Take the list — and put the post's coin behind it",
        detail: "A winter fund for eleven names, administered at the post, in the open.",
        tone: "bold",
        outcome:
          "\"Coin gets stolen,\" Ana says flatly. Then, because she is fair to a fault: \"But coin also gets spent on soup before it gets stolen, if the spending's quick.\" She adds a twelfth line to the list — a soup kitchen's address — in handwriting that is trying very hard not to shake.",
        effects: { gold: -12, karma: 3, npcs: { ana: 7, tomas: 3 }, flags: ["began_list", "anas_fund"] },
        next: "pip_theft",
      },
      {
        id: "ana_honest",
        label: "Be honest: the post can't promise. Offer work instead",
        detail: "No false comfort — errands, messenger work, the post's own small payroll for the older ones.",
        tone: "shrewd",
        outcome:
          "\"Work,\" Ana repeats, weighing it like a coin of unknown metal. \"Not charity. Work.\" She nods once, sharply. \"The older four can run messages by Friday. The young ones — keep the list anyway, Warden. A name in a book is a kind of work too. It works on the people who read it.\"",
        effects: { power: 2, npcs: { ana: 6, pip: 3 }, flags: ["began_list", "anas_errands"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_fens_manifest",
    chapter: 1,
    title: "Fen's First Manifest",
    body: [
      "Fenwick Aldo — Fen, of the Cargo Exchange, the harbor's most respectable fence — receives you in an office so clean it makes the Guild's look cluttered, and slides a manifest across the desk with the air of a man dealing you into a card game whose rules he is about to enjoy explaining.",
      "\"Tomorrow's Exchange book, Warden. Sixteen lines of cargo, honestly come by — except one. One line is a lie, and the lie is worth more than the other fifteen together. I am not going to tell you which. I am going to watch you find it, because a Warden who can read a manifest is a Warden I can do business with for years.\"",
    ],
    choices: [
      {
        id: "fen_find",
        label: "Read it here, now — and find the lie",
        detail: "Sixteen lines. Weights, values, routes. Somewhere in the arithmetic, a falsehood with a price on it.",
        tone: "shrewd",
        outcome:
          "It takes you four minutes: a consignment of lamp oil whose weight is right for the barrels and wrong for the oil, priced for a cargo it isn't carrying. Fen's smile arrives like a tide. \"The oil is wine, the wine is untaxed, and the difference is a fortune. And now, Warden—\" he takes the manifest back, \"—we both know what kind of reader you are.\"",
        effects: { power: 3, wealth: 3, npcs: { fen: 7 }, flags: ["began_manifest", "manifest_lie_found"] },
        next: "pip_theft",
      },
      {
        id: "fen_seize",
        label: "Seize the manifest as evidence",
        detail: "A confessed false line in a cargo book is the post's business. Take the book.",
        tone: "bold",
        outcome:
          "Fen hands it over without a flicker — which tells you, a moment too late, that the book you are seizing is the copy he keeps for seizing. \"Evidence,\" he agrees pleasantly. \"Frame it. The Exchange will note the post's diligence in tomorrow's prices.\" The real book, somewhere, closes softly.",
        effects: { reputation: 3, npcs: { fen: 3, sella: 2 }, flags: ["began_manifest", "manifest_seized"] },
        next: "pip_theft",
      },
      {
        id: "fen_price",
        label: "Ask what the lie pays — and tax it",
        detail: "The Exchange can keep its line. The post takes a Warden's percentage of the difference, in the open.",
        tone: "shrewd",
        outcome:
          "\"A tariff on fiction,\" Fen says, with the delight of a man meeting a new instrument. \"Officially appalling. Practically — the most honest arrangement this harbor has ever had.\" He writes a number down and slides it over, and it is, you note, a number the Guild would call theft and the Ledger would call Tuesday.",
        effects: { gold: 12, npcs: { fen: 6 }, factions: { guild: -2 }, flags: ["began_manifest", "fiction_taxed"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_veritys_cells",
    chapter: 1,
    title: "The Advocate's Round",
    body: [
      "Sister Verity Lorn walks the Salt Cells every dawn with a basket, a book of names, and a key the wardens pretend she doesn't have. This morning she has a second basket. \"You'll carry it,\" she informs the new Warden of Vesskar, in the tone of a woman who has buried three governors' worth of officials, \"and you'll learn the names. The cells run on names. Everything down here does.\"",
      "Forty-one prisoners. She knows every name, every charge, every lie inside every charge — and introduces you to the forgotten the way other people introduce honored guests: formally, and with the expectation that you will remember.",
    ],
    choices: [
      {
        id: "verity_learn",
        label: "Learn every name on the round",
        detail: "Forty-one names, forty-one files in your head. The advocate's curriculum, complete.",
        tone: "kind",
        outcome:
          "By the last tier your head is a registry and your heart is something more complicated. A lifer in the deep cells studies you through the bars. \"She made you learn us,\" Tammas Grey says. \"Nobody makes anybody learn us. Mark the day, Warden — we will.\"",
        effects: { karma: 3, npcs: { verity: 8, tammas: 4 }, factions: { temple: 3 }, flags: ["began_cells", "cells_names_known"] },
        next: "pip_theft",
      },
      {
        id: "verity_wrong",
        label: "Ask her which of them is innocent",
        detail: "An advocate knows. Ask for the name the harbor got wrong.",
        tone: "shrewd",
        outcome:
          "Verity stops walking. \"Four,\" she says. \"That I can prove to a standard a court would accept, which is not the standard that put them here. Eleven more that I believe. The difference between those numbers, Warden, is the size of your actual job.\" She resumes the round. The basket is somehow heavier.",
        effects: { power: 2, npcs: { verity: 6 }, flags: ["began_cells", "four_innocent"] },
        next: "pip_theft",
      },
      {
        id: "verity_order",
        label: "Inspect the cells as the post's authority",
        detail: "Registers, rations, discipline — the Warden's eye, by the book, in front of the guards.",
        tone: "bold",
        outcome:
          "The inspection is thorough and the guards are correct and the whole performance satisfies everyone except the prisoners, who watch you count spoons with the patience of people who have been counted before. Verity's voice, at the last tier, is mild as milk: \"Come back without the book sometime, Warden. They'll show you the other register. The one that matters.\"",
        effects: { reputation: 3, npcs: { verity: 3, isolde: 3 }, flags: ["began_cells", "cells_inspected"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_roans_board",
    chapter: 1,
    title: "The Bounty Board",
    body: [
      "Roan Ibarra keeps the bounty board at the Drowned Gull's yard wall — names, prices, and the harbor's honest opinion of what a person is worth when somebody wants them found. He is re-nailing the morning's notices when you arrive, and he does not stop working, which is itself a kind of interview.",
      "\"Read it, Warden. Everybody does, first morning. The trick isn't reading — it's that I watch which name you read twice.\" There are eleven names on the board. One of them, you notice with a chill you will think about later, is a name you know from the council's own briefing: a witness. The price on the witness is not for capture. The word used is 'quiet.'",
    ],
    choices: [
      {
        id: "roan_ask",
        label: "Ask Roan about the witness's price",
        detail: "Who posted it, who's hunting it, and what 'quiet' costs in this market.",
        tone: "shrewd",
        outcome:
          "\"Posted through a cut-out, paid in Guild coin, and I've had two inquiries from men whose names I'd burn before I'd say.\" Roan drives the last nail. \"I keep the board honest, Warden — I don't keep it kind. But I'll tell you free what I tell nobody: that one's a hunt dressed as a notice, and whoever takes it is the weapon, not the hunter.\"",
        effects: { power: 3, npcs: { roan: 7 }, flags: ["began_board", "witness_hunt_known"] },
        next: "pip_theft",
      },
      {
        id: "roan_strip",
        label: "Take the witness's notice down",
        detail: "The post does not leave a 'quiet' price hanging on a witness in a public yard. Board law or no board law.",
        tone: "bold",
        outcome:
          "The nail screeches. Roan watches the notice come down with the expression of a man re-pricing the weather. \"You've made an enemy of a cut-out, a payer, and possibly a house,\" he says. \"And a friend—\" he nods at the board, \"—of every honest name still hanging. The board notices, Warden. So does everybody who reads it.\"",
        effects: { reputation: 4, npcs: { roan: 5, fen: 2 }, heat: 2, flags: ["began_board", "notice_stripped"] },
        next: "pip_theft",
      },
      {
        id: "roan_work",
        label: "Take a small bounty yourself, openly",
        detail: "A bail-jumper, two districts over, priced fairly. Let the harbor watch its Warden work the board like anyone.",
        tone: "bold",
        outcome:
          "It takes you until dusk — the man is fast, frightened, and guilty of nothing worse than debt and panic — and you bring him in breathing, unbound, and astonished to be treated like a person. Roan pays the bounty across the bar of the Gull in front of witnesses. \"The Warden works the board,\" he announces, \"and brings them in ALIVE. Read it and adjust, all of you.\"",
        effects: { gold: 18, power: 2, npcs: { roan: 6 }, flags: ["began_board", "first_bounty_alive"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_ivos_message",
    chapter: 1,
    title: "The Runner's Message",
    body: [
      "He is seventeen, thin as a rumor, and already inside the post's door before the guard finishes announcing that nobody is there. Ivo — the Eel, the Widow Lace's runner — delivers messages the way other people deliver weather: from memory, exactly, and gone before you can answer the sky.",
      "\"From the Widow, word for word, and then I forget it in front of you, that's the service: 'The counting-house on Seal Street burns on Thursday, unless the Warden prefers it doesn't. The preference costs one favor, owed to the Steps, unnamed.'\" He blinks. \"Forgot it. Was there something?\"",
    ],
    choices: [
      {
        id: "ivo_pay",
        label: "Accept the bargain — a favor owed to the Steps",
        detail: "A counting-house stands, and the post owes the Veil one unnamed favor. The harbor's oldest currency.",
        tone: "shrewd",
        outcome:
          "Ivo's grin is quick and entirely untrustworthy. \"Done, then. She'll collect when it's interesting — she's patient that way. Oh, and Warden? The last seal-holder who owed the Steps a favor called it the best money he never spent, right up until the collection.\" He is gone before the guard turns around.",
        effects: { npcs: { ivo: 6, lace: 4 }, flags: ["began_message", "owes_lace_favor", "seal_street_saved"] },
        next: "pip_theft",
      },
      {
        id: "ivo_watch",
        label: "Refuse — and put the Watch on Seal Street Thursday",
        detail: "No favors owed. The post protects the Row with patrols, not bargains.",
        tone: "bold",
        outcome:
          "\"Suit yourself,\" Ivo says cheerfully. \"She said you'd maybe say that. She also said—\" he stops, grinning wider, \"—no. That part I'd have to charge for.\" Thursday comes; the Watch is visible on Seal Street; nothing burns; and everyone on the Row understands that the Warden refused the Widow and the street survived anyway, which was, you suspect much later, possibly the message.",
        effects: { reputation: 3, npcs: { ivo: 3, isolde: 3 }, factions: { watch: 2 }, flags: ["began_message", "seal_street_watched"] },
        next: "pip_theft",
      },
      {
        id: "ivo_double",
        label: "Ask what the message is worth to the counting-house",
        detail: "A warning is a commodity. Before owing favors, price the information in the open.",
        tone: "shrewd",
        outcome:
          "Ivo looks at you with new respect. \"You'd sell the Widow's warning to its target and let them bid on their own rescue. She said you might. She said—\" the grin again, \"—'the new one's either Guild or Ledger in their heart, and either way, they'll do.' The counting-house, for the record, would pay forty. Knowing that is free. Everything after costs.\"",
        effects: { wealth: 3, npcs: { ivo: 5, sella: 2 }, flags: ["began_message", "warning_priced"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_harrows_audit",
    chapter: 1,
    title: "The Patriarch's Audit",
    body: [
      "Bartholomew Harrow has been the Merchant Guild's root for longer than the council has existed, and his summons — for it is a summons, whatever the wording claims — brings you to a counting-house room with one chair for you, one for him, and the harbor's oldest ledger open between you like a third party to the conversation.",
      "\"Every Warden gets audited once, at the start, by me,\" he says. \"Not the seal. The person. The seal I can price from the doorway.\" His finger rests on a column of figures older than you are. \"Sit. Tell me what you owe, and to whom, and what you intend to be worth. Lie if you like. The book will know. The book always knows.\"",
    ],
    choices: [
      {
        id: "harrow_truth",
        label: "Tell him the whole truth",
        detail: "Debts, hopes, and the honest number. The patriarch respects one thing: a clean accounting.",
        tone: "shrewd",
        outcome:
          "You tell him everything, and the old man's pen moves in the ledger's margin — not figures: words. \"A Warden who audits themselves,\" he says at last. \"The Guild has buried four who couldn't. You'll have our credit, our prices, and our honest opinion, which is the rarest of the three. Spend them slower than you spend coin.\"",
        effects: { wealth: 4, npcs: { harrow: 6, sella: 3 }, factions: { guild: 4 }, flags: ["began_audit", "harrow_audited_clean"] },
        next: "pip_theft",
      },
      {
        id: "harrow_refuse",
        label: "Refuse the audit — the seal answers to the council",
        detail: "No house audits the Warden. Not even the oldest one. Say it standing.",
        tone: "bold",
        outcome:
          "\"The council,\" Harrow repeats, with the mildness of a man reading a dead language. He closes the ledger. \"Four Wardens have given me that answer. I keep their pages too — they're shorter.\" The door is held for you by a clerk who will not meet your eye, and the Row, by noon, has priced your independence at two different numbers depending on who's buying.",
        effects: { reputation: 4, power: 2, npcs: { harrow: 1 }, flags: ["began_audit", "audit_refused"] },
        next: "pip_theft",
      },
      {
        id: "harrow_counter",
        label: "Audit him back: open the Guild's book too",
        detail: "An audit is a door. Doors, in a counting-house, swing both ways — if the Warden pushes.",
        tone: "bold",
        outcome:
          "For three seconds the oldest man in Vesskar is silent, and then he laughs — a dry, delighted, dangerous sound. \"Twenty years since anyone tried that in this room.\" He turns the ledger around. Not all of it. Enough. \"A page for a page, Warden. That is the only honest rate there is. Remember who taught you it.\"",
        effects: { power: 4, npcs: { harrow: 7, sella: 2 }, flags: ["began_audit", "page_for_page"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_tammas_cell",
    chapter: 1,
    title: "The Lifer's Counsel",
    body: [
      "Tammas Grey has refused three pardons. The Salt Cells' deepest lifer — in for a killing forty years cold that half the harbor believes he did and the other half believes he confessed to for reasons of his own — has asked, through Sister Verity, to see the new Warden. The guards let you go down alone, which tells you whose authority actually runs the deep tier.",
      "\"Sit, Warden. No, there — where I can see the seal.\" His voice is a harbor voice, worn smooth as a step. \"I ask every new one of you the same question, and I've buried the answers with the askers. What is the seal FOR? Wrong answers get a short wardenship. Take your time. I've got forty years of it.\"",
    ],
    choices: [
      {
        id: "tammas_law",
        label: "\"Order. A city that keeps its bargains.\"",
        detail: "The law's answer, given straight to a man the law put in the dark.",
        tone: "bold",
        outcome:
          "\"Order,\" Tammas repeats. \"The last-but-three said that. Kept his bargains too — that's how he ended up keeping the Ledger's.\" He shrugs like a man adjusting a chain. \"Order's a tool, Warden. Men who worship tools get used by men who don't. Next Warden, I'll ask again.\"",
        effects: { power: 3, npcs: { tammas: 4, isolde: 2 }, flags: ["began_lifer", "tammas_answer_order"] },
        next: "pip_theft",
      },
      {
        id: "tammas_people",
        label: "\"People. The ones nobody else counts.\"",
        detail: "Ana's list, Verity's names, the harbor's forgotten — the seal as a counting of the uncounted.",
        tone: "kind",
        outcome:
          "The old man is quiet a long time. \"Huh,\" he says at last. \"Forty years, eleven Wardens, and you're the second to say people. The first one's the reason there's a bell in the yard — she had it hung so we'd hear the hours too.\" He leans toward the bars. \"Mind the judges, Warden. And mind the quiet ones who never come to court at all.\"",
        effects: { karma: 4, npcs: { tammas: 8, verity: 3 }, flags: ["began_lifer", "tammas_answer_people"] },
        next: "pip_theft",
      },
      {
        id: "tammas_honest",
        label: "\"I don't know yet. Ask me in a year.\"",
        detail: "The honest answer, from a Warden one day old, to a man with forty years to weigh it.",
        tone: "shrewd",
        outcome:
          "Tammas Grey laughs — really laughs, the sound rolling off the deep-tier stone like something from before the walls. \"Oh, you'll do. You'll do or you'll die interesting.\" He settles back. \"One year, Warden. I'll keep the appointment. Men down here keep the appointments the harbor forgets — it's the only calendar we've got.\"",
        effects: { reputation: 3, npcs: { tammas: 7 }, flags: ["began_lifer", "tammas_appointment"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_courteous_stranger",
    chapter: 1,
    title: "The Courteous Stranger",
    body: [
      "The letter is on the post's desk before the post has officially opened, in an envelope of paper so fine it feels like a held breath. No seal but yours is mentioned in it. No name signs it. The hand is small, exact, and — the clerk will tell you later, unsettled — completely unknown to anyone in the building, though the courier who brought it was 'ever so polite' and is now impossible to describe.",
      "\"Warden. You will be offered three kindnesses this year by people who cannot afford to give them, and one by a man who can afford anything. Accept the three. Count the cost of the fourth twice — once for what it buys, and once for what it makes of you. This is not a threat. It is, if you will permit it, a kindness of the affordable kind.\"",
    ],
    choices: [
      {
        id: "stranger_keep",
        label: "Keep the letter, locked, and say nothing",
        detail: "Some information is a door. Keep the key; watch who knocks.",
        tone: "shrewd",
        outcome:
          "You lock the letter in the post's deepest drawer and tell no one — not the clerk, not the Watch, not the mirror. By evening you have caught yourself, twice, counting kindnesses offered to you that day. There were two. The arithmetic of the third rides with you like a second shadow, and somewhere in the harbor, you suspect, a patient man is pleased with his investment.",
        effects: { power: 3, flags: ["began_stranger", "letter_kept"] },
        next: "pip_theft",
      },
      {
        id: "stranger_burn",
        label: "Burn it, unread twice over",
        detail: "Whatever game this is, the post does not play by post. Ash it and be done.",
        tone: "bold",
        outcome:
          "The fine paper burns blue at the edges, the way expensive things do. The clerk watches the ash settle. \"Hate to say it, Warden,\" he offers, \"but whoever wrote that'll know it burned. Paper that fine — there's a receipt somewhere. There's always a receipt.\" The harbor, outside, goes on being a harbor. Mostly.",
        effects: { reputation: 2, power: 2, flags: ["began_stranger", "letter_burned"] },
        next: "pip_theft",
      },
      {
        id: "stranger_trace",
        label: "Trace the courier, the paper, the hand",
        detail: "Paper this fine has a maker. Hands this exact have a history. Set the post to finding both.",
        tone: "shrewd",
        outcome:
          "The paper is harbor stock, sold in three shops, bought by half the Row. The courier is described eleven ways by eleven witnesses, none matching. The hand matches one document in the post's archive — a soup-kitchen donation list from the Fever Winter, nineteen years old, signed with initials that match nothing else on file. Your investigator closes the folder gently. \"Whoever they are, Warden, they've been practicing being nobody for a very long time.\"",
        effects: { power: 2, wealth: 2, flags: ["began_stranger", "letter_traced"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_mirelas_tide",
    chapter: 1,
    title: "The Tide-Reader's Price",
    body: [
      "The Drowned Quarter begins where the council's map politely fades, and it begins, this morning, with the tide bell — and with Mirela Quist, who rings it, reads it, and is, in every way that matters below the waterline, the law of the drowned streets. She looks the new Warden over the way she looks at weather coming: without flattery.",
      "\"Your seal's dry-land paper, Warden. Down here the tide is the seal, and it changes its mind twice a day on a schedule I keep. Forty families live below that waterline — the council's minutes say none. Walk my streets at the low water with me, and I'll tell you the Quarter's price for recognizing it exists.\"",
    ],
    choices: [
      {
        id: "mirela_walk",
        label: "Walk the low-water streets with her",
        detail: "Boots wet, seal in pocket — see the drowned city as its keeper keeps it.",
        tone: "kind",
        outcome:
          "Children in boats. Gardens on roofs. A chapel the tide uses twice a day, kept swept by grandmothers who treat the harbor itself as a rude tenant. \"The price,\" Mirela says at the last stair, \"is that we're in your book, Warden. Names, houses, all of it — counted. A city can't drown what it has counted. It has to look at the number while it does it.\"",
        effects: { karma: 3, npcs: { mirela: 8, bram: 2 }, flags: ["began_tide", "quarter_walked"] },
        next: "pip_theft",
      },
      {
        id: "mirela_count",
        label: "Promise the count — Registry paper, real names",
        detail: "Forty families, entered in the harbor's book by the Warden's own order. Recognition, in ink.",
        tone: "bold",
        outcome:
          "\"Paper sinks,\" Mirela says — but she says it slower than her refusals usually come. \"Still. Paper that sinks in the Registry's vault has a way of being remembered by the building.\" She tolls the bell once, a stroke the Quarter will be talking about by dusk: the new Warden has been priced, and paid the asking, in public.",
        effects: { reputation: 4, npcs: { mirela: 6, runa: 3 }, flags: ["began_tide", "quarter_count_promised"] },
        next: "pip_theft",
      },
      {
        id: "mirela_ask",
        label: "Ask what the tide is about to do — this week",
        detail: "Before politics: the water. A Warden who asks the tide first is a new kind of animal down here.",
        tone: "shrewd",
        outcome:
          "Mirela's whole posture changes — this is her liturgy and you have asked to hear it properly. \"Spring tide Thursday, high enough to take the lower market if the wind's wrong, and a storm behind it the Crier hasn't got yet.\" She watches you write it down. \"You wrote it down. Dry-land Wardens don't write the water down.\" A pause. \"I'll read for you again, Warden. Ask anytime.\"",
        effects: { power: 3, npcs: { mirela: 7 }, flags: ["began_tide", "tide_reading_first"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  {
    id: "op_catos_board",
    chapter: 1,
    title: "First Nail on the Board",
    body: [
      "The Harbor Board stands at the Harbor Post under an awning of patched sail: two walls of nailed paper — contracts, bounties, notices, work — and in front of it, holding a hammer out to you handle-first, Cato Brand, who lost a leg to a crane chain and built the harbor's trust into a business.",
      "\"Tradition, Warden. Every new seal nails the first contract of its first day, and the whole market watches which one you pick.\" The board is full: a smuggler's parcel, a widow's debt, a ferry to guard, a name to find. \"Pick honest, pick hard, or pick kind — but know that the board remembers, and so does every poster on it. Two percent of everything, forever, says I do.\"",
    ],
    choices: [
      {
        id: "cato_hard",
        label: "Nail the hardest contract — the ferry guard",
        detail: "Three nights guarding Bram's crossing against river pirates. The board's sternest paper.",
        tone: "bold",
        outcome:
          "The hammer rings off the awning poles and the market turns to look. Cato nods like a man whose accounts have balanced. \"The hard one, first day, in front of everyone. Bram Tiller's ferry gets the Warden's own guard, and every pirate on the river gets the news by dinner. That's not a contract, Warden. That's advertising — for both of us.\"",
        effects: { power: 3, npcs: { cato: 6, bram: 4 }, flags: ["began_board33", "first_nail_hard"] },
        next: "pip_theft",
      },
      {
        id: "cato_kind",
        label: "Nail the widow's debt collection — gently priced",
        detail: "A widow owed by a Guild factor. Small money, large meaning, and the factor knows the whole market is watching.",
        tone: "kind",
        outcome:
          "\"The kind one,\" Cato says, for the crowd as much as you. \"Mark it, all of you — the new seal's first nail is a widow's due against a Guild factor, at the honest rate.\" A factor's clerk in the crowd goes the color of old paper. Somewhere across the square, a debt that had planned to die of old age stands up and starts looking for its coat.",
        effects: { karma: 3, npcs: { cato: 7, sella: 2 }, flags: ["began_board33", "first_nail_kind"] },
        next: "pip_theft",
      },
      {
        id: "cato_read",
        label: "Read the whole board first — every nail of it",
        detail: "Before choosing, learn what the harbor is paying for. The board is a map of the city's real business.",
        tone: "shrewd",
        outcome:
          "You read for twenty minutes while Cato says nothing at all, which the market correctly reads as the loudest endorsement he gives. When you finally nail the smuggler's parcel — mid-priced, honestly risky, posted by a name you now recognize — he exhales. \"A reader,\" he says. \"The board's had judges, soldiers, and saints. It's never had a reader. This'll be interesting.\"",
        effects: { wealth: 3, npcs: { cato: 8 }, flags: ["began_board33", "board_read_whole"] },
        next: "pip_theft",
      },
    ],
    defaultNext: "pip_theft",
  },
  // ---- Round eleven: chapter one's detours. One of these may wait in
  // a run's first week (the seed decides, and where). Their choices
  // leave by DETOUR_EXIT, which the road resolves back to the spine.
  {
    id: "ch1_first_petition",
    chapter: 1,
    title: "The First Petition",
    body: [
      "She has been waiting at the post since before the bell — a crane-widow named Marta Venn, no kin to Kasper that either of them admits, with her husband's union card in one hand and three winters of unpaid widow's portion folded into the other. The Guild office sent her to three windows. The third window sent her to you.",
      "\"I'm not asking charity, Warden. I'm asking where a promise goes when the man who signed it outlives the man it was made to.\" The queue behind her — there is already a queue, there is always a queue — goes quiet in the way of people learning what the new law costs.",
    ],
    choices: [
      {
        id: "petition_pay",
        label: "Pay the portion from the post, and bill the Guild",
        detail: "Her paper is good. Make the Guild's debt your errand, not her funeral.",
        tone: "kind",
        outcome:
          "You pay her in full view of the queue and write the Guild a note in your own hand — the harbor's new hand — enclosing her husband's card. By dusk, two more widows and a one-legged ropemaker have found the post's door. Sella Vane's reply arrives within the day, correct to the last comma and cold enough to keep fish in. It includes a payment schedule. You have started something, and the queue knows it.",
        effects: {
          gold: -8,
          karma: 8,
          reputation: 5,
          npcs: { sella: -5, tomas: 5 },
          factions: { docks: 4, guild: -3 },
          flags: ["detour_done", "petition_paid"],
          worldNote: "The Warden paid a crane-widow's portion out of the post and billed the Guild for it. The queue at the post now starts before the bell.",
        },
        next: "DETOUR_EXIT",
      },
      {
        id: "petition_rule",
        label: "Rule for her, formally",
        detail: "No coin of yours — the law's. A written judgment, sealed, that the Guild must answer.",
        tone: "bold",
        outcome:
          "The judgment takes an hour to write properly and will take the Guild a season to wriggle out of — if it can. Marta reads it twice, folds it into the union card, and bows like a woman handed a weapon. \"Three windows sent me away with words,\" she says. \"You've sent me away with a document. There's a difference, and the difference is everything.\"",
        effects: {
          power: 4,
          reputation: 4,
          karma: 4,
          npcs: { sella: -4 },
          factions: { guild: -3 },
          flags: ["detour_done"],
          worldNote: "The Warden's first formal judgment ordered the Guild to honor a dead crane-man's widow. The Guild is reading it the way sailors read weather.",
        },
        next: "DETOUR_EXIT",
      },
      {
        id: "petition_dismiss",
        label: "Send her back to the Guild windows",
        detail: "The post is not a court of first resort for every unpaid paper in the harbor. Not yet. Not her.",
        tone: "ruthless",
        outcome:
          "She doesn't argue. Widows of the cranes learn early which fights have handles. She folds the portion-paper back into the union card with great care and goes down the post steps into the harbor's morning, and the queue watches her go, and then watches you. Nothing has happened. That is precisely what everyone will remember.",
        effects: {
          karma: -7,
          reputation: -4,
          npcs: { tomas: -6 },
          factions: { docks: -4 },
          flags: ["detour_done", "petition_refused"],
          worldNote: "The new Warden sent the crane-widow back to the Guild's windows unpaid. The queue at the post is shorter now. The harbor is not.",
        },
        next: "DETOUR_EXIT",
      },
    ],
    defaultNext: "DETOUR_EXIT",
  },
  {
    id: "ch1_toll_bridge",
    chapter: 1,
    title: "The Unofficial Toll",
    body: [
      "There is a footbridge on the Veil Steps where the lane narrows to one cart wide, and this week it has acquired furniture: a rope, a stool, and two large cousins of nobody you've met, collecting a 'crossing penny' from everyone too poor, too laden, or too tired to go the long way around. Joren Pike leans in a doorway nearby, watching it the way a man watches weather he didn't make and doesn't mind.",
      "An old woman with a basket of lamp oil is counting out her penny with hands that shake. The cousins are being polite. That's the worst part — the polish of a thing that expects to last.",
    ],
    choices: [
      {
        id: "toll_break",
        label: "Break the toll yourself",
        detail: "Cut the rope, return the pennies, and explain the harbor's tariff policy to the cousins personally.",
        tone: "bold",
        outcome:
          "The cousins are large but they are not stupid, and the seal is very new and very shiny, and nobody wants to be the first man in Vesskar to hit the Warden. The rope comes down. The pennies go back — you make them count them back, name by name, to the whole queue. Joren, from his doorway, applauds once, slowly, like a man at a funeral for somebody he owed money to.",
        effects: {
          power: 6,
          reputation: 5,
          karma: 3,
          npcs: { joren: -6, yara: 4 },
          flags: ["detour_done", "toll_broken"],
          worldNote: "The Warden cut down the Veil Steps' unofficial toll in person and made the collectors refund the queue. The Steps approve. The toll's owners are unidentified, and thinking.",
        },
        next: "DETOUR_EXIT",
      },
      {
        id: "toll_tax",
        label: "License it — and take the post's cut",
        detail: "A toll that exists can be taxed, recorded, and one day strangled with its own paperwork.",
        tone: "shrewd",
        outcome:
          "The cousins blink at the seal, the ledger page, the official receipt book. By the time you've written the license in triplicate they are — to their own visible horror — harbor contractors, with a tariff cap, a complaints process, and a Warden who now knows exactly whose rope it is. Joren laughs until he has to sit down. \"You didn't break it,\" he says. \"You adopted it. That's worse. That's so much worse.\"",
        effects: {
          wealth: 6,
          power: 3,
          karma: -3,
          npcs: { joren: 5, kasper: 4 },
          flags: ["detour_done", "toll_licensed"],
          worldNote: "The Veil Steps toll still stands — licensed now, capped, and paying the post a cut. Half the harbor calls it clever. The other half is checking whether their bridge qualifies.",
        },
        next: "DETOUR_EXIT",
      },
      {
        id: "toll_pay",
        label: "Pay the old woman's penny — and the queue's",
        detail: "Small coin, loud message: nobody taxes the poor for crossing their own city while you hold the seal.",
        tone: "kind",
        outcome:
          "You pay for the whole queue, one penny at a time, looking each cousin in the eye while you do it — the most expensive two minutes of their young enterprise, because a toll the Warden personally refunds in public is a toll collecting shame instead of money. The old woman blesses you in a dockside dialect so old the cousins cross themselves. The rope stays up. Whether it ever collects again is now a genuinely interesting question.",
        effects: {
          gold: -5,
          karma: 7,
          reputation: 5,
          npcs: { joren: -3, tomas: 4 },
          flags: ["detour_done"],
          worldNote: "The Warden publicly refunded the Veil toll penny by penny. The cousins kept the rope. The harbor kept the story. One of those will last longer.",
        },
        next: "DETOUR_EXIT",
      },
    ],
    defaultNext: "DETOUR_EXIT",
  },
  {
    id: "ch1_quiet_funeral",
    chapter: 1,
    title: "The Old Warden's Funeral",
    body: [
      "They are taking the old Warden out by water at dusk, the way the harbor buries its officers: a black barge, six lanterns, no priest the Guild would pay for and none the Temple would refuse. The council did not invite you. The council, in fact, scheduled it during your first week with the tact of people hoping the new seal and the old coffin never share a frame.",
      "Half the harbor will be on the banks, watching the barge — and watching to see whether the new Warden comes to bury the man whose debts, enemies, and unfinished business are now filed under your name.",
    ],
    choices: [
      {
        id: "funeral_pole",
        label: "Take a pole on the barge",
        detail: "The ferryman's crew is short a hand. It isn't, but Bram will make room — be seen carrying your predecessor out.",
        tone: "kind",
        outcome:
          "Bram moves a bargeman aside without a word and puts the pole in your hands, and you take the old Warden down the black water with your own shoulders while the banks watch in a silence you can hear the lanterns in. Halfway out, Bram says, to the river more than to you: \"He was a hard man and a fair one, in that order. See that you're the other way round.\" The harbor buries its own. Today, demonstrably, that includes you.",
        effects: {
          karma: 6,
          reputation: 6,
          npcs: { bram: 10, tomas: 5, anselm: 4 },
          flags: ["detour_done", "buried_predecessor"],
          worldNote: "The new Warden poled the old Warden's funeral barge personally. The dock rows have decided some things about the seal's new holder, and they are not unkind.",
        },
        next: "DETOUR_EXIT",
      },
      {
        id: "funeral_watch",
        label: "Attend in state, seal forward",
        detail: "Stand at the council's place on the bank, be counted, and let the harbor measure the succession in public.",
        tone: "bold",
        outcome:
          "You stand where the seal stands, between the Guild's black and the Watch's lanterns, and endure the harbor's oldest ceremony: being looked at by everyone who ever owed the dead man money, loyalty, or a grudge. Sella, beside you, murmurs the names of the mourners like a woman reading a balance sheet — which, you understand, is exactly what she is doing. You learn more in that hour than in any briefing: who weeps, who counts, who isn't there.",
        effects: {
          power: 4,
          reputation: 3,
          npcs: { sella: 5, isolde: 3 },
          flags: ["detour_done", "funeral_names"],
          worldNote: "The new Warden attended the old one's funeral in full state, and Sella Vane read them the mourners like a ledger. The succession, the harbor agrees, has been witnessed.",
        },
        next: "DETOUR_EXIT",
      },
      {
        id: "funeral_absent",
        label: "Stay at the post and work",
        detail: "The dead man's paperwork is burying the living. Let the harbor bury its own; you have a city to run.",
        tone: "ruthless",
        outcome:
          "The barge goes out without you, and the banks notice the shape of your absence the way you notice a missing tooth. By nightfall the story has grown its first barnacle: the new Warden wouldn't touch the old one's coffin — afraid of the debts, afraid of the comparison, afraid of the river. None of it is true. All of it is now, in the only sense Vesskar respects, said.",
        effects: {
          power: 2,
          karma: -5,
          reputation: -5,
          npcs: { bram: -8, anselm: -5, tomas: -4 },
          flags: ["detour_done", "funeral_absent"],
          worldNote: "The new Warden did not attend the old Warden's funeral. The harbor has noticed, and the harbor's noticing has a long half-life.",
        },
        next: "DETOUR_EXIT",
      },
    ],
    defaultNext: "DETOUR_EXIT",
  },
  {
    id: "pip_theft",
    chapter: 1,
    title: "The Medicine Thief",
    body: [
      "It happens before you have even sat down in the Warden's chair. A Guild warehouseman drags a kid out of the medicine stores by the collar. The kid is Pip, twelve years old, skinny and hungry, clutching fever-bark and poppy syrup. His sister is burning up with fever in a dockside attic room.",
      "Sella Vane arrives with her ledger already open. \"Guild law is simple, Warden. He stole from the stores. The punishment is public, so the lesson sticks.\" Isolde's watchmen hold the crowd back. Tomas says nothing at all — and from Tomas, silence is a speech. Everyone is watching to see what kind of law you are going to be.",
    ],
    choices: [
      {
        id: "pip_pay",
        label: "Pay for the medicine yourself",
        detail: "Count out your own silver, put the medicine in Pip's hands, and tell Sella the Guild owes these people better.",
        tone: "kind",
        outcome:
          "Pip bursts into tears and bolts for the garret with the medicine clutched like treasure. Tomas steadies the kid's shoulder as he passes. Sella closes her ledger very slowly, the way other people draw knives.",
        effects: {
          wealth: -8,
          karma: 14,
          reputation: 9,
          npcs: { pip: 25, tomas: 12, sella: -12, isolde: -3 },
          factions: { docks: 8, guild: -6 },
          flags: ["pip_helped"],
          worldNote: "Dockside families begin bringing their sick toward the Warden's post, expecting mercy there.",
        },
        next: "mara_offer",
      },
      {
        id: "pip_jail",
        label: "Hand Pip to the Watch",
        detail: "The law is the law. A cell, a hearing, and whatever the magistrate decides.",
        tone: "bold",
        outcome:
          "Pip doesn't cry. That is worse. The kid stares at you the whole way to the Watch house door, memorizing your face the way you memorize a debt. Tomas turns away. His sister's fever will do whatever it is going to do.",
        effects: {
          karma: -8,
          power: 5,
          reputation: -5,
          npcs: { pip: -30, tomas: -14, isolde: 10, sella: 6 },
          factions: { watch: 8, docks: -10 },
          flags: ["pip_jailed"],
          worldNote: "A child sits in the Watch cells for stealing medicine. The docks have gone very quiet.",
        },
        next: "mara_offer",
      },
      {
        id: "pip_punish",
        label: "Let Sella make the example",
        detail: "Guild law, publicly applied. You don't even have to watch. You watch.",
        tone: "ruthless",
        outcome:
          "It is quick, and it is public, and it is the kind of thing a city does not forget or forgive on any schedule. Pip doesn't scream. Pip looks at you — only at you — the whole time. You can see something close in the crowd's face, like a door shutting.",
        effects: {
          karma: -18,
          power: 7,
          wealth: 5,
          reputation: -9,
          npcs: { pip: -45, tomas: -22, sella: 12, mara: -8 },
          factions: { guild: 8, docks: -14 },
          flags: ["pip_punished"],
          worldNote: "They say the Warden watched. On the dock rows, children are now told: don't get caught, and don't expect mercy.",
        },
        next: "mara_offer",
      },
      {
        id: "pip_work",
        label: "Sentence Pip to work the stores",
        detail: "A season unloading Guild barges to pay the debt — under Tomas' eye, fed from the Warden's kitchen.",
        tone: "shrewd",
        outcome:
          "Sella hates it, which tells you it might be just. Pip gets meals, a cot, and Tomas' gruff schooling in knots and numbers. The kid works like someone paying off more than medicine.",
        effects: {
          karma: 8,
          reputation: 5,
          npcs: { pip: 15, tomas: 10, sella: -6, isolde: 4 },
          factions: { docks: 5 },
          flags: ["pip_helped", "pip_works"],
          worldNote: "The orphan from the medicine stores now eats at the Warden's kitchen and runs messages along the docks.",
        },
        next: "mara_offer",
      },
    ],
    defaultNext: "mara_offer",
  },
  {
    id: "mara_offer",
    chapter: 1,
    title: "The Lantern Fleet",
    body: (s) => [
      "Mara Quill finds you after dark. She is captain of the Lantern Fleet — the smuggling barges that run without lights and keep half of Vesskar fed when Guild prices get too high.",
      ...(s.past === "ex_smuggler"
        ? [
            "She looks you up and down and grins. \"Well. The runner becomes the law. I taught you those channels, Warden — every blind bend in the river you're about to police. This conversation is either the city's best joke or its worst warning sign, and I honestly can't tell which.\"",
          ]
        : []),
      "\"Simple arrangement, Warden. My boats don't exist. Your Watch looks at the moon on Tuesday nights. In return, the poor districts never starve, and there's a captain's share of the money with your name on it.\" She grins. \"The old Warden took the deal. Of course, the old Warden is dead, so make of that what you like.\"",
    ],
    choices: [
      {
        id: "mara_deal",
        label: "Take the deal",
        detail: "Unlit barges, full bellies, a quiet cut of the profits.",
        tone: "shrewd",
        outcome:
          "You shake on it in lantern-light. Within a week, bread prices in the lower wards fall and your strongbox grows heavier. Somewhere across the city, Isolde is reading tide tables with unusual attention.",
        effects: {
          wealth: 14,
          karma: 3,
          power: 4,
          npcs: { mara: 18, isolde: -5, tomas: 6 },
          factions: { docks: 6, watch: -4 },
          flags: ["mara_deal"],
          worldNote: "Unlit barges move on Tuesday nights. The lower wards eat. Nobody asks questions out loud.",
        },
        next: "grain_shortage",
      },
      {
        id: "mara_refuse",
        label: "Refuse, cleanly",
        detail: "No bribes, no blind eyes. Tell her to run lit and pay harbor dues like everyone else.",
        tone: "bold",
        outcome:
          "\"Clean hands,\" Mara says, almost admiring. \"Heavy things to carry, clean hands. You'll find out.\" She tips her hat to you like a duelist and goes. Isolde, hearing of it, sends a bottle of Watch-house brandy with no note. None is needed.",
        effects: {
          reputation: 5,
          karma: 5,
          power: 3,
          npcs: { mara: -12, isolde: 12 },
          factions: { watch: 6 },
          flags: ["mara_refused"],
          worldNote: "The Lantern Fleet runs lit and pays its dues — and its prices quietly climb.",
        },
        next: "grain_shortage",
      },
      {
        id: "mara_report",
        label: "Report her to Isolde",
        detail: "Smuggling is a crime. You were offered a bribe. Act like it.",
        tone: "ruthless",
        outcome:
          "The Watch raids two barges before the week is out. Mara isn't on either — Mara is never on the boat you raid — but her people are, and her money burns. Word travels the dock rows faster than fire: the new Warden sells people.",
        effects: {
          power: 8,
          karma: -8,
          reputation: -6,
          npcs: { mara: -30, isolde: 16, tomas: -10 },
          factions: { watch: 10, docks: -8 },
          flags: ["mara_betrayed"],
          worldNote: "Two Lantern barges burn at their moorings under Watch lanterns. The smugglers' captain was not aboard. She rarely is, when it matters.",
        },
        next: "grain_shortage",
      },
    ],
    defaultNext: "grain_shortage",
  },
  {
    id: "grain_shortage",
    chapter: 1,
    title: "Empty Bellies, Full Warehouses",
    body: [
      "River floods destroyed the autumn grain barges, and the poor districts are down to thin soup and pride. Tomas Reyes comes to your post with his cap in his hands — Tomas, who never begs — while Sella explains, in her sweet, reasonable voice, that the Guild's grain is under contract, insured, and absolutely not charity.",
      "\"People are eating rats, Warden,\" Tomas says. \"The Guild is eating interest.\" Sella's smile doesn't move. \"People are eating rats,\" she agrees, \"because rats are not under contract.\"",
    ],
    choices: [
      {
        id: "grain_open",
        label: "Order the grain stores opened",
        detail: "Seize the Guild's reserve under emergency law. Feed the wards tonight.",
        tone: "bold",
        outcome:
          "Watch lanterns on the warehouse doors, and grain moving by torchlight to a line of silent, hollow-cheeked families. The Guild's lawyers will bill you for a generation. The dock rows name three babies after you before the week is out.",
        effects: {
          karma: 12,
          reputation: 10,
          power: 2,
          npcs: { tomas: 20, sella: -20, isolde: -4 },
          factions: { docks: 14, guild: -14 },
          flags: ["grain_opened"],
          worldNote: "The Guild grain stores stand open under emergency law. The lower wards eat; the Guild hires lawyers.",
        },
        next: "watch_raid",
      },
      {
        id: "grain_buy",
        label: "Buy the grain at Guild price",
        detail: "Empty the Warden's treasury instead of breaking contracts. Expensive. Clean.",
        tone: "kind",
        outcome:
          "Sella counts the treasury's silver twice, happily, and the grain moves. Tomas wrings your hand in both of his. \"You paid the vultures,\" he says, \"but the kids eat. The kids eat, Warden.\" Your strongbox echoes when you close it.",
        effects: {
          wealth: -16,
          karma: 9,
          reputation: 6,
          npcs: { tomas: 14, sella: 10 },
          factions: { docks: 9 },
          flags: ["grain_opened", "grain_bought"],
          worldNote: "The Warden bought the lower wards' winter at Guild prices. The treasury is empty; the tables are not.",
        },
        next: "watch_raid",
      },
      {
        id: "grain_refuse",
        label: "Let the contracts stand",
        detail: "A Warden who breaks contracts breaks the harbor's credit. Hunger is tragic; default is fatal.",
        tone: "shrewd",
        outcome:
          "The Guild's contracts hold, and its credit stays strong. The poor districts keep a different kind of account. Tomas puts his cap back on very slowly, like a man closing a coffin lid, and the winter does what winters do to the hungry.",
        effects: {
          karma: -13,
          wealth: 8,
          reputation: -8,
          npcs: { tomas: -22, sella: 14, mara: -6 },
          factions: { guild: 10, docks: -13 },
          flags: ["grain_refused"],
          worldNote: "The contracts held. So did the hunger. Small graves are cheap in Vesskar this winter, and everyone knows whose they are.",
        },
        next: "watch_raid",
      },
      {
        id: "grain_burn",
        label: "Burn the Guild warehouse",
        detail: "If the Guild won't open the stores, the stores burn — and a monopoly burns with them. The harbor will eat from the ashes or not at all.",
        tone: "ruthless",
        outcome:
          "It takes one lantern and a wind off the river. The warehouse goes up like a second dawn, the wrong color. The streets fill — not with grief, but with buckets and sacks. Dock families haul spilled grain out of the smoke faster than the Watch can form a line. Sella watches from across the square with her hands folded, memorizing your face the way she memorizes a debt. \"Grain burns, Warden,\" she says at last. \"Ledgers don't.\"",
        effects: {
          karma: -11,
          power: 7,
          reputation: -4,
          heat: 6,
          npcs: { sella: -26, tomas: 4, isolde: -8 },
          factions: { guild: -18, docks: 6, watch: -4 },
          flags: ["warehouse_burned"],
          worldNote: "The Guild warehouse is a blackened shell over the square. The Guild's grain monopoly burned with it — and so did the Guild's patience.",
        },
        next: "watch_raid",
      },
      {
        id: "grain_tax",
        label: "Tax the Guild to fund relief",
        detail: "A harbor levy on every Guild contract, earmarked for bread. Legal. Pointed.",
        tone: "shrewd",
        outcome:
          "Sella's smile finally cracks — a levy is law, and law is the one weapon she respects and hates in equal measure. Bread reaches the wards with the Guild's own seal on the sacks, which Tomas finds funnier than any joke this year.",
        effects: {
          karma: 7,
          reputation: 5,
          power: 6,
          npcs: { tomas: 12, sella: -12 },
          factions: { docks: 8, guild: -8 },
          flags: ["grain_opened", "guild_taxed"],
          worldNote: "A new harbor levy feeds the lower wards — stamped, by law, with the Guild's own seal.",
        },
        next: "watch_raid",
      },
    ],
    defaultNext: "watch_raid",
  },
  {
    id: "watch_raid",
    chapter: 1,
    title: "Lanterns in the Tavern",
    body: (s) => [
      "The Gull & Anchor tavern runs an illegal still and, if Isolde's informants are right, also buys and sells stolen cargo. She doesn't ask your permission. As a courtesy, she tells you the Watch will raid the place at midnight.",
      hasFlag(s, "mara_deal")
        ? "What she doesn't say: one of Mara's couriers drinks there, and he knows about your deal. If the Watch arrests him, your Tuesday nights become evidence."
        : "Half the dock crews drink there. Tomas' nephew runs the bar. Whatever happens at midnight, the whole city will have an opinion by morning.",
    ],
    choices: [
      {
        id: "raid_join",
        label: "Join the raid yourself",
        detail: "Stand beside Isolde at the door. Let the harbor see the Warden enforce the law.",
        tone: "bold",
        outcome:
          "It's over in four minutes of splintered wood and shouting. Isolde fights like the law made flesh, and fighting beside her buys something no bribe can: her professional respect. The dock crews watch you help carry their nephew out, and that buys something too — of the other kind.",
        effects: {
          power: 8,
          reputation: -3,
          npcs: { isolde: 14, tomas: -12, mara: -6 },
          factions: { watch: 9, docks: -8 },
          worldNote: "The Warden personally led the Gull & Anchor raid. The Watch stands taller; the docks stand colder.",
        },
        next: "bell_storm",
      },
      {
        id: "raid_purge",
        label: "Turn the raid inward — arrest the bought watchmen",
        detail: "Yara has names: watchmen on the Pale Ledger's payroll. Midnight's confusion is cover. Take the rot out of the Watch house while the harbor watches the tavern.",
        tone: "bold",
        outcome:
          "While the harbor watches lanterns at the Gull & Anchor, Yara knocks on four other doors — with warrants, witnesses, and a voice that doesn't shake. By dawn, four watchmen sit in their own cells and the Ledger's payroll has four holes in it. Isolde reads the arrest book twice, then looks at you for a long moment. \"You used my raid as a broom,\" she says. \"…The house is cleaner. Don't make a habit of surprising me, Warden.\"",
        effects: {
          power: 6,
          reputation: 4,
          heat: 3,
          npcs: { yara: 18, isolde: 6, vex: -8 },
          factions: { watch: 8, ledger: -8 },
          flags: ["watch_purged"],
          worldNote: "Four bought watchmen woke in their own cells. The Watch house stands emptier — and straighter. The Pale Ledger is quietly hiring.",
        },
        next: "bell_storm",
      },
      {
        id: "raid_warn",
        label: "Quietly warn the tavern",
        detail: "A word in the right ear an hour before midnight. The Watch finds an empty, swept, innocent tavern.",
        tone: "shrewd",
        outcome:
          "Isolde kicks in the door of a tavern so clean it squeaks, finds grandmothers playing cards, and understands instantly. She says nothing. Her silence has a temperature. On the dock rows, though, your name is drunk to twice before closing.",
        effects: {
          karma: -3,
          reputation: 3,
          npcs: { isolde: -16, tomas: 12, mara: 10 },
          factions: { docks: 8, watch: -9 },
          flags: ["raid_warned"],
          worldNote: "The Watch raided an empty tavern full of card-playing grandmothers. Commander Brandt has begun keeping a private notebook.",
        },
        next: "bell_storm",
      },
      {
        id: "raid_stop",
        label: "Call the raid off",
        detail: "Order Isolde to stand down — publicly. The tavern pays a fine and a license instead.",
        tone: "kind",
        outcome:
          "You convert a raid into revenue and a commander into an enemy of your judgment, all before midnight. Isolde salutes with parade-ground precision. \"As the Warden commands,\" she says, in front of everyone, which is its own kind of knife.",
        effects: {
          wealth: 7,
          karma: 5,
          power: -5,
          npcs: { isolde: -18, tomas: 10 },
          factions: { watch: -10, docks: 7 },
          worldNote: "The Warden countermanded a Watch raid in public. The tavern pays license fees now. The Watch pays attention.",
        },
        next: "bell_storm",
      },
    ],
    defaultNext: "bell_storm",
  },
  {
    id: "bell_storm",
    chapter: 1,
    title: "The Cracked Bell",
    body: [
      "The winter storm saves the worst for last. A crane arm snaps, crashes through the bell tower's scaffolding, and hits the great bronze bell of Vesskar. For two hundred years that bell has rung for ship launches, weddings, fires, and court verdicts. Now it hangs over the square, cracked and silent.",
      "Fixing it will cost a fortune, and nobody has the money. Sella smiles and offers to pay the whole bill with Guild gold — if the Guild's mark gets carved next to the bell rope, forever. Tomas says the dock crews will riot if the Guild owns the bell. Isolde says a silent bell means the city cannot call its people together in an emergency, and that makes it a military problem.",
    ],
    choices: [
      {
        id: "bell_treasury",
        label: "Pay from the treasury and your purse",
        detail: "Mix public money with your own. The bell belongs to everyone because you made sure of it.",
        tone: "kind",
        outcome:
          "Foundry crews work on the tower for a month. When the bell is hung back up, Tomas' crews insist you pull the rope first. The sound rolls over the whole harbor — deeper than before, no longer cracked. It sounds like the city clearing its throat.",
        effects: {
          wealth: -12,
          reputation: 11,
          karma: 7,
          power: 4,
          npcs: { tomas: 10, sella: -5 },
          factions: { docks: 7, watch: 4 },
          flags: ["bell_rung"],
          worldNote: "The great bell hangs re-hung, paid for by the Warden. It has rung once in your tenure — for everyone.",
        },
        next: "ledger",
      },
      {
        id: "bell_guild",
        label: "Take Sella's gold",
        detail: "Let the Guild pay, and let them carve their mark. A bell that rings is better than a silent one.",
        tone: "shrewd",
        outcome:
          "The bell rings again within the month. But now, carved in bronze letters next to the rope, everyone can read who paid for the city's voice. Tomas reads the inscription out loud to his crews. He does not need to add a single word.",
        effects: {
          wealth: 8,
          reputation: -4,
          power: 2,
          npcs: { sella: 15, tomas: -12 },
          factions: { guild: 12, docks: -6 },
          flags: ["bell_guild"],
          worldNote: "Guild gold re-hung the bell. The Guild's mark is carved by the rope, where every ringer must read it.",
        },
        next: "ledger",
      },
      {
        id: "bell_sacrifice",
        label: "Ring it cracked, at the storm's height",
        detail: "Climb the tower in the next storm and ring the broken bell yourself, whatever it costs the tower — or you.",
        tone: "bold",
        outcome:
          "The cracked bell sounds wrong — a deep, wounded clang that carries to the far shore and sets every dog in Vesskar howling. But it carries. Ships out in the harbor answer with their own bells. You come down the tower stairs half-deaf, bleeding from one ear, and the square is full of people who watched you climb. The city talks about nothing else for a week.",
        effects: {
          power: 10,
          reputation: 9,
          karma: 2,
          npcs: { isolde: 8, tomas: 8, mara: 6 },
          flags: ["bell_rung", "rang_cracked_bell"],
          worldNote: "The Warden rang the cracked bell in a gale, half-deaf for a week after. Sailors have started calling it the Warden's Bell.",
        },
        next: "ledger",
      },
      {
        id: "bell_leave",
        label: "Leave it silent",
        detail: "A bell is a luxury. Spend nothing, owe nothing, and let the city learn to shout for itself.",
        tone: "ruthless",
        outcome:
          "The tower stands over the square, silent. Within a month the poor districts have built their own signal fires and drum posts — organized, Tomas points out quietly, entirely without you.",
        effects: {
          karma: -5,
          reputation: -7,
          power: -4,
          npcs: { tomas: -8, isolde: -8 },
          factions: { docks: -5, watch: -5 },
          worldNote: "The bell hangs silent. The wards now signal by drum and fire — a network the Warden does not control.",
        },
        next: "ledger",
      },
    ],
    defaultNext: "ledger",
  },
  // ---------------- Chapter 2: The Ascent ----------------
  {
    id: "ledger",
    chapter: 2,
    title: "Sella's Other Ledger",
    body: (s) => [
      "It arrives in a dead fisherman's effects, sold to your post by a widow who can't read: a second Guild ledger, in Sella Vane's own hand. Bribes. Names. Prices. Half the council. Two magistrates. The old Warden, three times, circled.",
      hasFlag(s, "grain_bought")
        ? "Your own name is in it too — the grain purchase, recorded with a note in the margin: 'Warden pays full price. Quaint. Watch this one.'"
        : "Your name is not in it. Yet. The last page is blank except for a heading, already written: 'The New Warden.'",
      ...(s.past === "guild_clerk"
        ? [
            "You know this hand. You were trained in it — your own early entries are in books like this one, neater than Sella's, which she never forgave. Reading her ledger is like reading a letter from the person who made you, addressed to everyone who owns you.",
          ]
        : s.past === "runaway_debtor"
          ? [
              "Your hands are not steady, and it's not the council's names doing it. Somewhere in a book like this one — a paler one, in a house with no sign — there is a page with your name at the top, older than the seal, still open. You can feel it from here, the way you feel weather in a bad knee.",
            ]
          : []),
      "Whoever holds this book holds the Guild by the throat. Sella doesn't know it's gone. Yet.",
      ...(hasFlag(s, "fire_was_set")
        ? [
            "And folded into the back cover, a thing that does not belong in a Guild book at all: a debt-collector's token, twin to the one nailed to a burned stall-post in the Market Quarter on your first day. The fire was a message. This book may be its second envelope.",
          ]
        : hasFlag(s, "read_the_file")
          ? [
              "You have seen the Pale Ledger's own courtesy file, and the hand that keeps it — and this book's careful hand is its mirror. Two ledgers, two houses, one harbor learning to keep its life in writing. You are starting to understand what Vesskar thinks a person is: whatever the books agree on.",
            ]
          : hasFlag(s, "bell_substitute")
            ? [
                "Sella's book is dated in the margins, and one entry stops your eye: a payment, three mornings past, for 'a ringer, one week, no questions' — charged to a counting-house account with no name. The bell that rang your first morning wrong is in this book. Which means the book was already open on you before you arrived.",
              ]
            : hasFlag(s, "ferry_manifest")
              ? [
                  "One page of the book is a manifest — an unlit barge's true cargo, priced in Sella's hand, from the night you crossed in fog and saw what you saw. You know the barge. You know her heading. And now you know who insured her, which in Vesskar is the same as knowing who owns her sins.",
                ]
              : hasFlag(s, "watch_pay_late")
                ? [
                    "Your brawl-day arithmetic is confirmed in Sella's own hand: the Watch's pay, three weeks late, held back as 'leverage, seasonal'. The fight in the yard on your first day was not an accident of tempers. It was a line item.",
                  ]
                : []),
    ],
    choices: [
      {
        id: "ledger_blackmail",
        label: "Keep it, and let Sella learn you have it",
        detail: "No demands. No threats. Just let her see it on your desk during your next meeting.",
        tone: "shrewd",
        outcome:
          "You watch her see it. You watch her understand. Sella Vane's smile stays exactly in place and her eyes do something else entirely. \"Warden,\" she says at last, \"I believe we are going to understand each other beautifully.\" The Guild's prices soften within the week. So does its respect.",
        effects: {
          power: 14,
          wealth: 8,
          karma: -6,
          npcs: { sella: -15 },
          factions: { guild: -5 },
          flags: ["ledger_kept"],
          worldNote: "Guild prices have mysteriously softened. Sella Vane has mysteriously stopped smiling in meetings.",
        },
        next: "feast",
      },
      {
        id: "ledger_burn",
        label: "Burn it in front of her",
        detail: "Summon Sella, feed the ledger to the fire page by page, and tell her the harbor starts clean.",
        tone: "bold",
        outcome:
          "She watches the names curl and blacken — magistrates, councilors, the dead Warden — and something in her face you have never seen there appears: genuine uncertainty. \"No one,\" she says slowly, \"has ever refused a weapon like that.\" She bows. Actually bows. \"The Guild will remember this, Warden. So will I.\"",
        effects: {
          reputation: 8,
          karma: 10,
          power: -4,
          npcs: { sella: 18, isolde: 8 },
          flags: ["ledger_burned"],
          worldNote: "Rumor says the Warden burned a book that could have bought the city. The Guild has begun, cautiously, to behave.",
        },
        next: "feast",
      },
      {
        id: "ledger_publish",
        label: "Publish every page",
        detail: "Post the ledger in the square. Let the harbor judge its judges.",
        tone: "ruthless",
        outcome:
          "Two magistrates flee the city by night barge. A councilor hangs himself in the Guild's own counting house. The square celebrates for a day and then, quietly, starts asking who else might be in a book somewhere. Sella survives it — Sella survives everything — but she survives it smaller, and she knows whose hand held the match.",
        effects: {
          reputation: 6,
          power: 6,
          karma: -4,
          npcs: { sella: -35, isolde: -6, tomas: 10 },
          factions: { guild: -18, docks: 8 },
          flags: ["ledger_published"],
          worldNote: "The ledger is posted in the square. Two magistrates have fled the city; the Guild's power is cracked like harbor ice.",
        },
        next: "feast",
      },
    ],
    defaultNext: "feast",
  },
  {
    id: "feast",
    chapter: 2,
    title: "The Guild Feast",
    body: [
      "The Guild's winter feast: forty courses, four hundred candles, and every powerful throat in Vesskar at one table. You are seated at the high end, which is either an honor or a measurement.",
      "Old Guildmaster Harrow, drunk on his own cellar, raises his cup and announces to the table that the harbor's new Warden is \"a dock rat the council scraped off a hull — but a trainable one.\" The table waits, forks paused, to see what you do with an insult served in public.",
    ],
    choices: [
      {
        id: "feast_grace",
        label: "Laugh, and toast him back",
        detail: "\"To Guildmaster Harrow — who scraped the hull and found the harbor's future underneath.\"",
        tone: "kind",
        outcome:
          "The table erupts. Harrow stares, then barks a laugh like a splitting beam and drinks to you twice. Sella murmurs, \"Well played,\" with the air of a woman revising a document. You have made power look easy, which is the most dangerous look there is.",
        effects: {
          reputation: 10,
          karma: 4,
          power: 5,
          npcs: { sella: 10 },
          factions: { guild: 8 },
          worldNote: "The Warden out-toasted Guildmaster Harrow at his own feast. The story is in every tavern by midnight.",
        },
        next: "pip_returns",
      },
      {
        id: "feast_humiliate",
        label: "Return the insult with interest",
        detail: "Stand. Thank the Guildmaster for his honesty — and itemize, aloud, the Guild's winter grain profits while the wards ate rats.",
        tone: "bold",
        outcome:
          "The silence has texture. Four hundred candles hear Harrow's cup stop halfway to his mouth. Tomas' people will dine on this story all winter; the Guild will dine on nothing you serve ever again. You have made an enemy with a long table and a longer memory.",
        effects: {
          reputation: 4,
          power: 7,
          karma: -2,
          npcs: { sella: -14, tomas: 14 },
          factions: { guild: -12, docks: 10 },
          flags: ["harrow_humiliated"],
          worldNote: "The Warden itemized the Guild's grain profits at the Guild's own feast. Guildmaster Harrow has not spoken in public since.",
        },
        next: "pip_returns",
      },
      {
        id: "feast_leave",
        label: "Walk out",
        detail: "Set down your cup, thank the Guild for its hospitality, and leave before the fish course. Let them chew on that.",
        tone: "ruthless",
        outcome:
          "Thirty paces down the lamplit street you hear it start — the roar of a table with a story it will tell for a year. Isolde, falling in beside you uninvited, says, \"Insubordinate. Wasteful.\" A pause. \"I would have paid money to see his face.\"",
        effects: {
          reputation: -3,
          power: 6,
          karma: -3,
          npcs: { isolde: 10, sella: -10, tomas: 6 },
          factions: { guild: -8 },
          worldNote: "The Warden walked out of the Guild feast before the fish course. Half the city calls it pride; half calls it the start of a war.",
        },
        next: "pip_returns",
      },
    ],
    defaultNext: "pip_returns",
  },
  {
    id: "pip_returns",
    chapter: 2,
    title: "What the Harbor Did to Pip",
    body: (s) => {
      if (hasFlag(s, "pip_punished")) {
        return [
          "You find the kid by the fish market, months later, and almost don't. The Guild's lesson left its marks, and the winter left others. Pip is thinner. Quieter. Working the gutters for a carter who pays in slaps.",
          "Pip sees you. The whole market sees Pip see you. The kid spits — carefully, deliberately — at the edge of your shadow, picks up the handles of the cart, and walks. A carter's boy. A message the whole harbor just read.",
        ];
      }
      if (hasFlag(s, "pip_jailed")) {
        return [
          "The magistrate kept Pip in the Watch cells eleven weeks — 'for the lesson' — and let the kid out into the winter with a cough and a record. The sister lived. Barely. She works the rope-walk now, and Pip runs with the gutter crews who steal for sport and hate for a hobby.",
          "Tonight your post receives a visitor: not Pip. Pip's sister, Ana, seventeen and furious in a way that has outgrown fear. \"He's running with Corv's boys now,\" she says. \"He's going to get killed being angry at you. I thought the great Warden should know what his law costs.\"",
        ];
      }
      if (hasFlag(s, "pip_works")) {
        return [
          "Pip has grown an inch and a reputation. The kid who unloads Guild barges under Tomas' eye now runs your messages along the dock rows — and hears everything, the way invisible people do.",
          "Tonight Pip arrives breathless and doesn't knock. \"Warden. The cellar under the Gull & Anchor — men with Watch coats that don't fit, talking about the procession on Bell Day. About you, and a rope, and the crowd doing the work. I counted nine.\" The kid's eyes are bright. \"I told you first. Before anyone.\"",
        ];
      }
      return [
        "The medicine saved the sister. You know because Pip — fed now, faster, everywhere on the docks at once — appears at your post tonight without knocking, which Tomas has apparently decided is the kid's right.",
        "\"Men in the Gull & Anchor cellar,\" Pip says. \"Watch coats that don't fit the men wearing them. Talking about Bell Day, and the procession, and a rope doing the crowd's work for it. Nine of them.\" A grin, gap-toothed. \"Figured the Warden who pays his debts should hear it first.\"",
      ];
    },
    choices: [
      {
        id: "pip_returns_reward",
        label: "Reward loyalty — take Pip on properly",
        detail: "A wage, a room at the post, schooling in letters. Make the kid yours in the good way.",
        tone: "kind",
        outcome:
          "Pip stares at the offered room key like it's a drawn knife, then takes it with both hands. Within a month, nothing moves on the dock rows that Pip doesn't hear about — and everything Pip hears, you hear. Tomas approves so hard he pretends not to.",
        effects: {
          wealth: -5,
          karma: 8,
          power: 6,
          npcs: { pip: 25, tomas: 8 },
          flags: ["pip_informant"],
        },
        visibleWhen: (s) => hasFlag(s, "pip_helped"),
        next: "assassination",
      },
      {
        id: "pip_returns_act",
        label: "Act on it — quietly double the Bell Day guard",
        detail: "No arrests, no noise. Just be ready, and let the plotters walk into a prepared street.",
        tone: "shrewd",
        outcome:
          "You pass the word to Isolde in a sealed note with no names attached. Her eyes narrow at the handwriting — she may know exactly whose it is — but the guard doubles, and Bell Day will find the rope-men facing lanterns, not a crowd.",
        effects: {
          power: 8,
          npcs: { isolde: 6 },
          flags: ["plot_warned"],
        },
        visibleWhen: (s) => hasFlag(s, "pip_helped"),
        next: "assassination",
      },
      {
        id: "pip_returns_amends",
        label: "Make amends, late and in full",
        detail: "A pardon in writing, the record burned, work and wages for both siblings — and an apology, in person, where the market can hear.",
        tone: "kind",
        outcome:
          "Ana accepts the pardon the way you accept weather. Pip, dragged along, won't look at you — until the apology, which you say standing in the fish-market mud like anyone else. The kid looks up then. Not forgiveness. But the beginning of arithmetic changing. The harbor notices that too: the Warden pays old debts.",
        effects: {
          wealth: -6,
          karma: 12,
          reputation: 7,
          npcs: { pip: 30, tomas: 10 },
          flags: ["pip_amends"],
        },
        visibleWhen: (s) => !hasFlag(s, "pip_helped"),
        next: "assassination",
      },
      {
        id: "pip_returns_nothing",
        label: "Do nothing",
        detail: "What's done is done. A Warden who apologizes for the law apologizes forever.",
        tone: "ruthless",
        outcome:
          "You file the visit under 'dock business' and sleep fine, mostly. On the dock rows, the story calcifies into the shape it will keep: the Warden was told, and the Warden shrugged. Corv's gutter crews gain three recruits that week.",
        effects: {
          karma: -8,
          reputation: -5,
          npcs: { pip: -15, tomas: -10 },
          flags: ["pip_ignored"],
        },
        visibleWhen: (s) => !hasFlag(s, "pip_helped"),
        next: "assassination",
      },
    ],
    defaultNext: "assassination",
  },
  {
    id: "assassination",
    chapter: 2,
    title: "Bell Day",
    body: (s) => [
      "Bell Day: the procession winds from the Bell Tower to the harbor steps, every faction in its colors, and you at the center of it in the Warden's grey — a target painted by tradition.",
      hasFlag(s, "plot_warned")
        ? "The rope-men come at the narrows by the fish market — and find Isolde's doubled guard waiting with lanterns already lit and pikes already leveled. It is not a fight. It is an arrest with an audience. The crowd cheers the Watch, cheers you, and somewhere in it a twelve-year-old grins like a lighthouse."
        : "The rope comes off a fish-market roof at the narrows — weighted, expert, meant for your neck. It misses by the width of Tomas' hand, because Tomas, walking the procession's edge as he has for thirty years, sees the shadow move and simply steps into you, hard. The crowd surges. By the time Isolde's people reach the roof, there is rope, a Guild-marked knife — and no one holding it.",
    ],
    choices: [
      {
        id: "bellday_investigate",
        label: "Investigate quietly, arrest no one yet",
        detail: "Follow the knife, the rope, and the money. Trade speed for certainty.",
        tone: "shrewd",
        outcome:
          "Isolde's notebook fills over the following weeks: names, payments, a counting-house clerk who talks. You will not catch everyone. You will catch the paymaster's trail — and it leads somewhere you will have to deal with before the year turns.",
        effects: {
          power: 8,
          karma: 3,
          npcs: { isolde: 10 },
          flags: ["plot_investigated"],
          worldNote: "The Bell Day plot is being unraveled thread by thread. Certain counting houses have gone very careful.",
        },
        next: "mara_debt",
      },
      {
        id: "bellday_purge",
        label: "Purge the dockside cells",
        detail: "Mass arrests. The gutter crews, the rope-men's kin, anyone Corv has ever fed. Make the price of plots unforgettable.",
        tone: "ruthless",
        outcome:
          "The Watch takes forty people in two nights. The plots stop — fear is an excellent policeman. So does the dock gossip, the friendly warnings, the flow of everything a Warden needs to hear. Tomas comes to your post and stands in the doorway and says, \"My nephew wasn't one of them. He is now.\" Then he goes, and doesn't slam the door, which is worse.",
        effects: {
          power: 13,
          karma: -16,
          reputation: -10,
          npcs: { tomas: -25, pip: -20, isolde: 5 },
          factions: { watch: 8, docks: -16 },
          flags: ["dockside_purged"],
          worldNote: "Forty arrests after Bell Day. The docks are silent, sullen, and done warning the Warden about anything.",
        },
        next: "mara_debt",
      },
      {
        id: "bellday_mercy",
        label: "Address the crowd from the harbor steps",
        detail: "No arrests. Stand where the rope fell and talk about grain, law, and who profits when the harbor bleeds.",
        tone: "kind",
        outcome:
          "It could go wrong. It nearly does — until Tomas, of all people, takes off his cap, and the front rows follow, and your voice finds the rhythm of crane-work and tide. You name no names. You promise bread priced honestly and law applied upward as well as down. The harbor roars. In the Guild box, Sella is applauding with an expression of pure professional appraisal.",
        effects: {
          reputation: 13,
          karma: 10,
          power: -3,
          npcs: { tomas: 15, sella: -5, isolde: -6 },
          factions: { docks: 12 },
          worldNote: "The Warden answered a rope with a speech. Ballads are already being written, which embarrasses everyone involved.",
        },
        next: "mara_debt",
      },
    ],
    defaultNext: "mara_debt",
  },
  {
    id: "mara_debt",
    chapter: 2,
    title: "The Loyalty Test",
    body: (s) => [
      "Isolde comes to you at dawn with a warrant already written: Mara Quill, smuggling, tax evasion, and — new ink — conspiracy in the Bell Day plot. The evidence is thin. The signature line is empty. It only needs yours.",
      hasFlag(s, "mara_deal")
        ? "\"I know about the Tuesdays, Warden,\" Isolde says, very quietly. \"I have always known. Sign, and the arrangement dies with her fleet. Refuse, and I will have to decide what you are.\""
        : "\"She's the rot in this harbor's hull,\" Isolde says. \"Give me the signature and I'll give you a clean port by spring.\" Outside, Mara's lanterns are lighting along the water, one by one, like a held breath.",
    ],
    choices: [
      {
        id: "mara_sign",
        label: "Sign the warrant",
        detail: "The law over the lantern-light. Let Isolde take Mara Quill.",
        tone: "bold",
        outcome:
          "They take her at her own mooring, and Mara — give her this — laughs when she sees your signature. \"Clean hands,\" she calls across the water, \"are heavy things, Warden!\" The Lantern Fleet scatters leaderless. Bread prices twitch upward within the week.",
        effects: {
          power: 10,
          karma: -8,
          reputation: -4,
          npcs: { mara: -45, isolde: 18, tomas: -12 },
          factions: { watch: 10, docks: -8 },
          flags: ["mara_arrested"],
          worldNote: "Mara Quill sits in the Watch house awaiting trial. The Lantern Fleet has scattered; bread is dearer in the lower wards.",
        },
        next: "election",
      },
      {
        id: "mara_refuse_sign",
        label: "Refuse, and tear it up",
        detail: "Thin evidence, thick politics. Not with your name on it.",
        tone: "kind",
        outcome:
          "Isolde watches the warrant halves fall. \"Then I know what you are,\" she says — and the terrible thing is, you can't tell if it's contempt or the beginning of respect wearing its armor. Mara, hearing of it by nightfall, sends a single lantern to your window. Lit. Just lit.",
        effects: {
          karma: 6,
          power: -4,
          npcs: { isolde: -14, mara: 20 },
          flags: ["mara_protected"],
          worldNote: "The Warden tore up Mara Quill's warrant. The Watch house and the Lantern Fleet are both recalculating.",
        },
        next: "election",
      },
      {
        id: "mara_use",
        label: "Sign it — then warn Mara yourself",
        detail: "Play both sides of the water. Isolde gets her signature; Mara gets an hour's head start. You get everyone's gratitude and no one's trust, eventually.",
        tone: "shrewd",
        outcome:
          "Mara is gone before the Watch reaches the mooring — boats, crews, ledgers, all of it, vanished like tide off sand. Isolde stands on the empty dock for a long time. That evening she requests a private meeting, and her voice is very calm, and calm from Isolde is a drawn weapon.",
        effects: {
          power: 5,
          karma: -10,
          reputation: -5,
          npcs: { isolde: -22, mara: 12 },
          flags: ["mara_warned", "double_game"],
          worldNote: "Mara Quill vanished an hour ahead of her own arrest. Commander Brandt is asking questions with a drawn-weapon calm.",
        },
        next: "election",
      },
    ],
    defaultNext: "election",
  },
  {
    id: "election",
    chapter: 2,
    title: "The Permanent Warden",
    body: [
      "The council votes at week's end: confirm you as Warden for a full seven-year term, or thank you and reopen the seal to — everyone understands — a Guild candidate with clean fingernails and priced opinions.",
      "The votes are counted in whispers: the Guild is split, the Watch is watching Isolde, and the dock crews' three votes sit in Tomas' pocket like stones. Everyone is buyable, persuadable, or threaten-able. The only question is which kind of Warden wins.",
    ],
    choices: [
      {
        id: "election_orate",
        label: "Win it in the open",
        detail: "Speak to the council and the square together. Lay out your record — all of it — and dare them to do better.",
        tone: "bold",
        outcome:
          "You speak for twenty minutes and hide nothing, which no one in that hall has ever done, and it lands like a bell toll. The vote is not close. Walking out, Sella falls into step beside you: \"A Warden the crowd chose. How inconvenient for everyone.\" She sounds almost pleased.",
        effects: {
          reputation: 10,
          power: 10,
          karma: 4,
          npcs: { tomas: 8, sella: 4 },
          flags: ["confirmed_openly"],
          worldNote: "The council confirmed the Warden by acclamation. Seven years. The harbor is watching a reign begin.",
        },
        next: "plague_ship",
      },
      {
        id: "election_bribe",
        label: "Buy the wavering votes",
        detail: "Harbor politics runs on silver. Spend it, and don't pretend otherwise.",
        tone: "shrewd",
        outcome:
          "Two councilors develop sudden convictions, purchasable ones. The term is yours by a comfortable margin, and everyone in the room knows the price except the crowd outside, who cheer anyway. Power kept is power kept. The taste is a separate matter, and it lingers.",
        effects: {
          wealth: -14,
          power: 12,
          karma: -8,
          reputation: -3,
          npcs: { sella: 8 },
          flags: ["confirmed_bought"],
          worldNote: "The Warden's seven-year term is confirmed. Certain councilors have new coats, new boats, and new opinions.",
        },
        next: "plague_ship",
      },
      {
        id: "election_threaten",
        label: "Remind them of the ledger",
        detail: "You don't even need to have kept it. You only need them unsure. (Or sure.)",
        tone: "ruthless",
        outcome:
          "You say one sentence in the antechamber, quietly, about books and handwriting. The vote is unanimous, which fools no one, and the hall empties fast, like a room after a drawn knife is put away. Seven years. Every one of them will be served cold.",
        effects: {
          power: 14,
          karma: -10,
          reputation: -6,
          npcs: { sella: -10, isolde: -8 },
          flags: ["confirmed_feared"],
          worldNote: "A unanimous vote, delivered in near-silence. The council has confirmed the Warden the way one confirms weather.",
        },
        visibleWhen: (s) =>
          hasFlag(s, "ledger_kept") || hasFlag(s, "ledger_published"),
        next: "plague_ship",
      },
      {
        id: "election_service",
        label: "Win the dock votes with service",
        detail: "Spend the week on the cranes and in the wards, working, listening. Let Tomas carry the stones out of his pocket himself.",
        tone: "kind",
        outcome:
          "You haul cable until your hands blister and eat garret broth with families who name their children at you. On vote day, Tomas rises first — before the Guild, before the Watch — and the room understands the stones have been thrown. The term is yours, and it smells of rope and salt.",
        effects: {
          reputation: 8,
          power: 7,
          karma: 9,
          npcs: { tomas: 16 },
          factions: { docks: 8 },
          flags: ["confirmed_openly"],
          worldNote: "The dock crews' votes confirmed the Warden, first and loudest. Seven years, carried in on calloused hands.",
        },
        visibleWhen: (s) =>
          !hasFlag(s, "ledger_kept") && !hasFlag(s, "ledger_published"),
        next: "plague_ship",
      },
    ],
    defaultNext: "plague_ship",
  },
  // ---------------- Chapter 3: The Reckoning ----------------
  {
    id: "plague_ship",
    chapter: 3,
    title: "The Fever Ship",
    body: [
      "She comes in on the dawn tide with a yellow flag and no one at the rails: the Merry Widow, out of the fever ports, her crew dead or dying — and her hold full of the two things Vesskar needs most and fears most. Fever-bark. Poppy syrup. A fortune in medicine, steeped in plague.",
      "Isolde wants her burned at anchor before the wind shifts. Sella wants the cargo — 'disinfected, Warden, the Guild has processes' — at Guild prices. Tomas says the lower wards are already coughing, and if that medicine burns, so does the city's poor half.",
    ],
    choices: [
      {
        id: "ship_burn",
        label: "Burn her at anchor",
        detail: "Fire arrows at first light. Medicine, plague, and all. Safety has a price; pay it in cargo, not people.",
        tone: "ruthless",
        outcome:
          "The Merry Widow burns like a second sunrise, and the harbor watches its medicine go up in black, sweet-smelling smoke. No plague takes hold in Vesskar. That winter, fevers take the garrets one by one instead, and everyone does the arithmetic, and some of them say it at your door.",
        effects: {
          karma: -10,
          power: 7,
          reputation: -6,
          npcs: { isolde: 14, tomas: -14, sella: -10, pip: -8 },
          factions: { watch: 8 },
          flags: ["ship_burned"],
          worldNote: "The fever ship burned at anchor. Vesskar stayed plague-free — and medicine-poor all winter.",
        },
        next: "reckoning",
      },
      {
        id: "ship_quarantine",
        label: "Quarantine her off the point",
        detail: "Anchor her beyond the breakwater. Volunteers only, rowing out medicine under your seal, at cost.",
        tone: "kind",
        outcome:
          "It is slow, dangerous, unglamorous work — and it works. The fever-bark reaches the garrets under guard, priced at cost, stamped with your seal. Two volunteer rowers die. Four hundred don't. The harbor learns the difference between a Warden and a weather vane.",
        effects: {
          karma: 13,
          reputation: 10,
          power: 3,
          wealth: -6,
          npcs: { tomas: 14, pip: 8, isolde: -4, sella: -6 },
          factions: { docks: 9 },
          flags: ["ship_quarantined"],
          worldNote: "Medicine from the fever ship reached the wards at cost, under the Warden's seal. Two rowers' names are carved on the post door.",
        },
        next: "reckoning",
      },
      {
        id: "ship_guild",
        label: "Give the cargo to the Guild",
        detail: "Their processes, their prices, their profit. Your signature, their risk. And a consideration for the Warden's office, naturally.",
        tone: "shrewd",
        outcome:
          "The Guild disinfects, prices, and sells — efficiently, legally, and at margins that make Sella hum while she works. The sick who can pay, recover. Your strongbox recovers beautifully. The ones who can't pay learn the harbor's oldest lesson again, and learn it with your name attached.",
        effects: {
          wealth: 18,
          karma: -9,
          reputation: -5,
          npcs: { sella: 16, tomas: -14, pip: -8 },
          factions: { guild: 10, docks: -8 },
          flags: ["ship_sold"],
          worldNote: "The Guild sold the fever ship's medicine at full margin. The Warden's office received a 'consideration'. Everyone knows. No one can prove it. Everyone knows.",
        },
        next: "reckoning",
      },
    ],
    defaultNext: "reckoning",
  },
  {
    id: "reckoning",
    chapter: 3,
    title: "Debts Come Due",
    body: (s) => {
      const rel = s.relationships;
      const worst = (Object.entries(rel) as [string, number][]).sort(
        (a, b) => a[1] - b[1],
      )[0]!;
      if (worst[0] === "mara" && worst[1] <= -25) {
        return [
          "The reckoning wears Mara Quill's face. The Lantern Fleet returns on a moonless night — not with cargo, but with every smuggler, debtor, and dockside knife that ever owed her, blockading the harbor mouth. Her terms arrive by gull: your resignation, the seal, and the Watch disarmed. Or the city starves in sight of full water.",
          "\"You made this harbor a place where loyalty is a sucker's bet, Warden,\" her letter ends. \"I'm just collecting what the place taught me.\"",
        ];
      }
      if (worst[0] === "sella" && worst[1] <= -25) {
        return [
          "The reckoning wears Sella Vane's handwriting. The Guild calls in every note it holds — council debts, Watch arrears, the Warden office's own paper — in a single morning. By noon your treasury is a legal fiction, your clerks are unpaid, and a Guild candidate is being measured for your chair.",
          "\"It isn't personal,\" Sella says, in your office, drinking your brandy. \"That's what makes it devastating. Shall we discuss terms?\"",
        ];
      }
      if (worst[0] === "isolde" && worst[1] <= -25) {
        return [
          "The reckoning wears Isolde Brandt's discipline. The Watch withdraws to its house at dawn — all of it, every lantern — and a printed notice appears on the post door: the Watch serves the law, and will resume when the harbor has a Warden it can lawfully obey. The city holds its breath. Crime doesn't.",
          "By nightfall there are fires in two wards and no one coming. Isolde is waiting, upright and sleepless, to see what you do when order is yours alone to keep.",
        ];
      }
      if (worst[0] === "tomas" && worst[1] <= -25) {
        return [
          "The reckoning wears Tomas Reyes' cap — set, for once, firmly on his head. The dock crews strike. All of them. Cranes still, barges rotting at mooring, the harbor's whole economy stopped by the simple refusal of ten thousand hands.",
          "Tomas delivers the terms himself, courteous as a priest: \"We carried this city on our backs for the old Warden. We buried our dead and paid your levies and ate your promises. The backs are done, Warden. Find another animal.\"",
        ];
      }
      if (worst[0] === "pip" && worst[1] <= -25) {
        return [
          "The reckoning is twelve years old. Corv's gutter crews — every orphan, runaway, and thrown-away kid in Vesskar, with Pip at their head and the harbor's whole under-city behind them — take the fish market at dawn and hold it, knives out, terms painted on a sail in letters three feet high:",
          "WARDEN: FEED US OR FIGHT US. The city laughs nervously. Then it stops laughing, because the children are not moving, and some of them are crying, and all of them are serious.",
        ];
      }
      return [
        "The reckoning, when it comes, comes from outside: a rival port's fleet in the roads and a storm behind it, and every faction in Vesskar looking up from its quarrels at the same gray horizon. Whatever you have built — or broken — is about to be weighed.",
        "Isolde, Mara, Sella, Tomas: all of them send word within the hour, in their own ways. What those words say depends entirely on what you have made of them.",
      ];
    },
    choices: [
      {
        id: "reckoning_negotiate",
        label: "Negotiate — give ground to save the whole",
        detail: "Concessions, amnesties, shared power. Buy the city's survival with pieces of your authority.",
        tone: "kind",
        outcome:
          "It takes three days of shouting in the council hall and costs you real power, permanently, in writing. It also works. The crisis breaks like a fever. You are less than you were — and the city is more, and several people who watched you trade your own authority for its life will never forget which you chose.",
        effects: {
          power: -8,
          karma: 11,
          reputation: 8,
          npcs: { tomas: 10, mara: 6, isolde: 6, sella: 4 },
          flags: ["reckoning_shared"],
          worldNote: "The Warden traded authority for the city's survival, in writing. The harbor has a new shape now — wider, messier, alive.",
        },
        next: "the_bell",
      },
      {
        id: "reckoning_crush",
        label: "Crush it, utterly",
        detail: "Whatever it is — blockade, strike, mutiny, children — break it so completely that no one tries again in your lifetime.",
        tone: "ruthless",
        outcome:
          "You break it. The methods are efficient and the results are permanent and the silence afterward is the loudest sound you have ever heard in Vesskar. Order returns, wearing your face. So does everything else, from now on, forever: every empty street, every lowered eye, every door that closes as you pass.",
        effects: {
          power: 16,
          karma: -18,
          reputation: -12,
          npcs: { tomas: -15, mara: -10, pip: -15, isolde: 4 },
          factions: { watch: 6, docks: -12 },
          flags: ["reckoning_crushed"],
          worldNote: "The crisis was crushed in days. The harbor is orderly, quiet, and very, very careful around its Warden.",
        },
        next: "the_bell",
      },
      {
        id: "reckoning_stand",
        label: "Stand in the open and face it yourself",
        detail: "No soldiers, no lawyers. Go down to where it's happening and answer for your own record, in person.",
        tone: "bold",
        outcome:
          "It is the stupidest and bravest thing available, and the harbor knows it. You stand in the market / on the dock / at the barricade and take the shouting, the lists, the names of the dead — all of it, without flinching or promising cheaply. It doesn't solve anything by itself. It changes what solving means. People who came to bury you start, unwillingly, to talk.",
        effects: {
          reputation: 12,
          karma: 8,
          power: -4,
          npcs: { tomas: 12, pip: 8, mara: 5 },
          flags: ["reckoning_faced"],
          worldNote: "The Warden faced the reckoning in person, unguarded, and answered for the record. The harbor is still arguing about what it saw.",
        },
        next: "the_bell",
      },
    ],
    defaultNext: "the_bell",
  },
  {
    id: "the_bell",
    chapter: 3,
    title: "The Ferryman",
    body: (s) => [
      "The night before the fleet-or-storm reaches Vesskar — the night everything you've built is weighed — the old ferryman is sitting in your office. You did not hear the door. He has the stillness of deep water.",
      "\"Last crossing's coming, one way or the other,\" he says. \"City like this, it drowns or it doesn't, and someone always pays the fare.\" He looks at you the way a scale looks at a weight.",
      hasFlag(s, "black_coin")
        ? "Then he sees the black coin — you've kept it all this time, cold against your skin — and for the first time, the old man looks surprised. \"You kept it. Most throw it in the harbor by the second week.\" He turns it over in his palm. \"A fare paid in advance. That's... rare, Warden. That buys a crossing nobody else gets offered.\""
        : "\"You never took my coin,\" he says, without reproach. \"Most don't. The fare gets paid anyway. It always gets paid anyway.\"",
    ],
    choices: [
      {
        id: "bell_offer_coin",
        label: "Offer him the coin — for the city, not yourself",
        detail: "\"Take it as Vesskar's fare. Every debt the harbor owes, every soul it's carrying. Let the city cross, whatever happens to me.\"",
        tone: "kind",
        outcome:
          "The ferryman weighs the coin a long time. Then he does something ferrymen in every story agree they never do: he closes your fingers back around it. \"Fare's not due yet, Warden. But it's marked paid — by you, for them. Remember that at the end.\" He is gone between one blink and the next, and the room smells of river water, and the bell — the cracked, silent bell — hums once, softly, all by itself.",
        effects: {
          karma: 10,
          reputation: 3,
          flags: ["fare_marked_paid"],
        },
        visibleWhen: (s) => hasFlag(s, "black_coin"),
        next: "siege",
      },
      {
        id: "bell_demand",
        label: "Demand answers",
        detail: "Who is he? What crossing? Pin the old ghost down with questions.",
        tone: "bold",
        outcome:
          "\"I'm the one who takes what the water's owed,\" he says, standing, unoffended, already somehow at the door. \"And you're the one deciding what it's owed, Warden. That's the whole of your job. It always was.\" The door closes on nobody. The office is empty. Your tea, which you did not pour, is steaming.",
        effects: { power: 3 },
        next: "siege",
      },
      {
        id: "bell_dismiss",
        label: "Throw him out",
        detail: "You don't rule by omens. Guards, door, done.",
        tone: "ruthless",
        outcome:
          "The guards find no one. Of course they find no one. Isolde, to her credit, doesn't ask. But that night every lantern on the harbor gutters at the same moment, for exactly three seconds, and comes back — and nobody in Vesskar sleeps well, including you.",
        effects: { karma: -4, power: 4 },
        next: "siege",
      },
    ],
    defaultNext: "siege",
  },
  {
    id: "siege",
    chapter: 3,
    title: "The Night of the Weighing",
    body: (s) => {
      const lines = [
        "Storm and fleet arrive together, the way bad news prefers. Waves over the sea wall, a rival port's sails in the roads demanding the harbor's submission, fires in the lower wards, and every soul in Vesskar looking toward the Warden's post to see what a year of your choices has actually built.",
        "Here is what answers:",
      ];
      const rel = s.relationships;
      lines.push(
        rel.mara >= 20
          ? "• Mara's Lantern Fleet, running lit for once, every lantern blazing — ferrying families off the flooded rows and harrying the rival fleet's boats like wolves."
          : rel.mara <= -30
            ? "• Nothing from the Lantern Fleet. The smugglers' water is dark and empty, and everyone knows why, and whose doing it was."
            : "• A handful of Mara's barges, doing the minimum, late.",
      );
      lines.push(
        rel.isolde >= 20
          ? "• Isolde's Watch in perfect order on the sea wall, holding the harbor steps like a drawn line — 'The Warden's city,' she tells them. 'Hold it.'"
          : rel.isolde <= -30
            ? "• A skeleton Watch. Isolde holds the Watch house and nothing else, and her report later will use the word 'uncommandable' about you, in writing."
            : "• The Watch, doing its duty, neither more nor less.",
      );
      lines.push(
        rel.tomas >= 20
          ? "• Ten thousand dock hands on the sandbag lines, singing the crane chant, with Tomas walking the rows like a general of grandfathers."
          : rel.tomas <= -30
            ? "• Thin lines on the sea wall. The dock crews save their own streets, pointedly, and let the water argue with the rest."
            : "• Dock crews on the sandbag lines, working, watching.",
      );
      if (hasFlag(s, "pip_informant")) {
        lines.push(
          "• And Pip — everywhere at once, a twelve-year-old dispatch service, carrying your orders through flooded alleys no adult could pass, appearing out of the rain with a grin: 'East wall's holding, Warden. You're welcome.'",
        );
      } else if (hasFlag(s, "pip_punished") || hasFlag(s, "pip_jailed")) {
        lines.push(
          "• And on the fish-market roof, watching the water take the lower rows where a certain garret stands — a kid you have reason to remember, who does not come down to help, and does not look away either.",
        );
      }
      return lines;
    },
    choices: [
      {
        id: "siege_lead",
        label: "Lead from the sea wall",
        detail: "Be where it's worst, all night, in the rain, with a rope in your hands like anyone else.",
        tone: "bold",
        outcome:
          "You are soaked, cut, half-drowned, and everywhere. By dawn the storm is spent, the rival fleet is beating home in tatters, and the harbor has a story about its Warden it will tell for fifty years — the details improve with every telling, and you let them.",
        effects: {
          reputation: 12,
          karma: 7,
          power: 6,
          npcs: { tomas: 8, isolde: 6 },
          flags: ["siege_led"],
          worldNote: "The Warden held the sea wall in person through the storm. The rival fleet withdrew at dawn. Vesskar stands.",
        },
        next: "judgment",
      },
      {
        id: "siege_command",
        label: "Command from the post",
        detail: "A Warden is a mind, not a sandbag. Run the defense like a chessboard and be everywhere at once on paper.",
        tone: "shrewd",
        outcome:
          "Your orders fly all night — crisp, correct, relentless. The wall holds, the fleet breaks, the fires die. It is a masterclass. It is also, the dock crews note over their cups, a warm dry night's work for the one who gave the orders. Both things are true. Both will be remembered.",
        effects: {
          power: 11,
          reputation: 3,
          karma: -2,
          npcs: { isolde: 8 },
          flags: ["siege_commanded"],
          worldNote: "A flawless defense, directed from the Warden's post. The harbor stands — and notes who stood where.",
        },
        next: "judgment",
      },
      {
        id: "siege_profit",
        label: "Secure the strongboxes first",
        detail: "Cities can be rebuilt; treasuries, once looted in chaos, cannot. Guard the gold, then the wall.",
        tone: "ruthless",
        outcome:
          "The treasury survives the night untouched, every coin counted and dry. So does most of the city, in the end — other people's hands held the wall. In the morning, your ledgers are perfect and your name is mud in three wards, and you decide, counting, which of those you can spend.",
        effects: {
          wealth: 15,
          power: 4,
          karma: -10,
          reputation: -9,
          npcs: { tomas: -12, sella: 8 },
          flags: ["siege_profited"],
          worldNote: "The treasury came through the storm without losing a coin. The lower wards came through it the other way.",
        },
        next: "judgment",
      },
    ],
    defaultNext: "judgment",
  },
  {
    id: "judgment",
    chapter: 3,
    title: "The Judgment of Vesskar",
    body: (s) => {
      if (hasFlag(s, "ledger_published") || hasFlag(s, "ledger_kept")) {
        return [
          "The conspiracy's paymaster is run to ground at last, and it is Sella Vane — the Bell Day rope bought with Guild money, to make a frightened council grateful for Guild protection. The proof is her own handwriting. The whole city knows by noon.",
          "She doesn't run. She sits in your office in her best coat, composed as a contract, and says: \"Everything I did, I did to keep this harbor solvent, which is more than mercy ever did. Sentence me, Warden. Do try to make it interesting.\"",
        ];
      }
      return [
        "The conspiracy's paymaster is run to ground at last: Guildmaster Harrow, who bought the Bell Day rope to stampede the council into Guild hands. The proof is a counting-house clerk, a marked knife, and a paper trail even Sella won't defend — she delivers it herself, with distaste, like a woman cutting off a gangrened finger to save the Guild's hand.",
        "Harrow sits in your office, old, rich, and unafraid. \"I built this harbor's credit when you were scraping hulls, Warden. Everything is owed to someone. Sentence me, and let's see what your mercy is worth in the market.\"",
      ];
    },
    choices: [
      {
        id: "judgment_mercy",
        label: "Exile, not death",
        detail: "Strip the title, seize the harbor assets, and put the traitor on a barge at dawn — alive, ruined, and gone.",
        tone: "kind",
        outcome:
          "The barge leaves on the morning tide with one passenger and no lanterns. Half the city calls it weakness. The other half — the half that has to live under your law — calls it the moment they understood it. Sella, watching from the Guild steps, inclines her head to you. Exactly once.",
        effects: {
          karma: 13,
          reputation: 7,
          power: 2,
          npcs: { sella: 6, isolde: -4, tomas: 6 },
          flags: ["judgment_mercy"],
          worldNote: "The traitor was exiled at dawn, stripped and ruined but alive. The harbor is arguing about whether mercy is strength. The argument itself is new.",
        },
        next: "final_choice",
      },
      {
        id: "judgment_execute",
        label: "Execution at the bell tower",
        detail: "Public, lawful, final. Let the cracked bell's replacement toll for it.",
        tone: "ruthless",
        outcome:
          "It is done at dawn, cleanly, before a silent crowd, and the new bell tolls once and the sound goes out over the water like a held note in a throat. No one cheers. That night, three taverns drink toasts they won't repeat sober, and Isolde sharpens something in her report you will never read. Order, of a kind, is absolute now.",
        effects: {
          power: 13,
          karma: -16,
          reputation: -6,
          npcs: { isolde: 6, tomas: -10, pip: -10 },
          flags: ["judgment_executed"],
          worldNote: "The traitor was executed at the bell tower at dawn. The harbor is quiet in a new way.",
        },
        next: "final_choice",
      },
      {
        id: "judgment_buy",
        label: "Take everything, quietly",
        detail: "No trial, no spectacle. The traitor signs over a fortune and disappears into a small house and a smaller life, your creature forever.",
        tone: "shrewd",
        outcome:
          "The signature takes four minutes. Your treasury doubles. A broken rich person waters plants in a walled garden and never speaks above a murmur again, and everyone who matters understands exactly what happened, and exactly what it costs to cross you — and what it pays.",
        effects: {
          wealth: 20,
          power: 9,
          karma: -11,
          reputation: -4,
          npcs: { sella: -8 },
          flags: ["judgment_bought"],
          worldNote: "No trial was ever held. A certain fortune changed hands quietly, and a certain person tends a walled garden now, and says nothing, ever.",
        },
        next: "final_choice",
      },
    ],
    defaultNext: "final_choice",
  },
  {
    id: "final_choice",
    chapter: 3,
    title: "The Last Crossing",
    body: (s) => [
      "It ends in the council hall. Rain taps the tall windows. The room smells of wet wool and lamp oil, and a hundred people are trying to breathe quietly. The storm is over. The traitor has been judged. The city is still standing — changed by your choices, in mercy and in mud.",
      s.deaths.length > 0
        ? `The High Seat stands at the head of the hall. Next to it, someone — you never learn who — has started a custom: one empty chair for every person this year took, each with a name card in careful handwriting. ${s.deaths.length} chair${s.deaths.length === 1 ? "" : "s"}. The hall pretends not to count them. Everyone counts them.`
        : "The High Seat stands at the head of the hall, carved from the keel of a wrecked ship — Vesskar's whole history in one piece of furniture: something that sank, rebuilt into a throne.",
      `The clerk reads the offer out loud, and his voice only shakes once: the High Seat of the harbor, yours forever, given to the Warden who ${s.karma >= 25 ? "fed this city, freed it, and stood between it and the Ledger's book" : s.karma <= -25 ? "broke its gangs, bent its great houses, and taught it the price of a closed door" : "kept it standing through the worst year in living memory"}. The factions watch from their benches. So does every person you fed, freed, bought, or betrayed. ${s.allies.length > 0 ? `Your sworn ${s.allies.length === 1 ? "ally stands" : "allies stand"} at your shoulder — close enough to be counted. That is the point of standing there.` : "You stand alone in the middle of it. The hall notices that, too."}`,
      "At the back, by the doors where the rain gets in, the old ferryman leans on his pole. Of course he is here. He is smiling the way he smiled on your first morning — like a man whose passenger has finally decided where they are going, and who knew the destination all along.",
      "The clerk sets the paper down. The hall goes quiet — the whole city holding one breath. One choice is left, Warden. Make it as yourself. It is the only way any of your choices ever counted.",
    ],
    choices: [
      {
        id: "final_seat",
        label: "Take the High Seat",
        detail: "Rule Vesskar outright. Whatever you have been this year, be it for good, at full power.",
        tone: "bold",
        outcome:
          "The seat is cold through your coat — keel-oak, salt still in it somewhere deep. You sit, and the hall rearranges itself around the fact the way water rearranges around a hull: benches turning a degree, voices finding their new volume, Sella already calculating in the new geometry, Isolde already writing it down. Nobody cheers; Vesskar doesn't cheer for weather, and that's what you've become — the thing the city will dress for, plan around, and blame, in that order, forever. The ferryman, at the back, touches two fingers to his brow like a man tipping his hat to a colleague. Then the doors take him, and the rain.",
        effects: { power: 8, flags: ["final_seat"] },
        next: "ENDING",
      },
      {
        id: "final_share",
        label: "Share power with a true council",
        detail: "Give the Guild, the Watch, the docks, and the districts real votes and real vetoes. Limit your own power on purpose.",
        tone: "kind",
        outcome:
          "You take the charter of the High Seat, read it once, and tear it — carefully, along the seal, so everyone can see you mean it — into five parts. One to the Guild. One to the Watch. One to the dock crews, one to the Temple, one to the districts. \"A city with one throat is a city that can be strangled,\" you say, into a silence so complete you can hear the rain. \"This one gets five.\" Isolde's pen stops — actually stops — then starts again, faster. You have tied your own hands in public, with rope you chose yourself. It is the most powerful thing anyone in that hall has ever seen a Warden do, and half of them will need years to understand why.",
        effects: { karma: 8, power: -5, reputation: 5, flags: ["final_shared"] },
        next: "ENDING",
      },
      {
        id: "final_walk",
        label: "Resign the seal and walk away",
        detail: "Leave the seal on the council table and walk down to the water with whatever you can carry.",
        tone: "shrewd",
        outcome:
          "You set the seal down on the council table, gently — it was heavier than it looked, and it is not yours anymore. The sound it makes is small. The silence after it is not. \"The city was never the chair,\" you say. \"Care about the chairs less.\" Then you walk: past the benches, past the factions recalculating in a panic, past the memorial chairs and the High Seat and the whole machine of being needed — and out into the rain, which does not care who rules Vesskar. Behind you, the hall erupts. Ahead of you: the water, whatever you can carry, and a life the size of one person again.",
        effects: { power: -10, flags: ["final_walked"] },
        next: "ENDING",
      },
      {
        id: "final_ferry",
        label: "Go down to the water, to the ferryman",
        detail: "There's one appointment left, and it was never in the council hall.",
        tone: "shrewd",
        outcome:
          "You walk past the council, down the harbor steps, to where the old man waits by his boat. He looks at the hall behind you — the light, the noise, the whole lit architecture of power — and then at you, and his smile does the thing it has been saving all year. 'Most of them sit down,' he says, conversational, like it's weather. 'In the chair. In the story. In the one name the city gives them.' He unties the rope with hands that have never once hurried. 'You kept your fare paid and your feet wet, Warden. Get in. There's a side of this harbor you've been governing all year without ever seeing it — and I've been keeping your seat.'",
        effects: { flags: ["final_ferry"] },
        visibleWhen: (s) => hasFlag(s, "fare_marked_paid"),
        next: "ENDING",
      },
    ],
    defaultNext: "ENDING",
  },
  // ---------------- The free life: after the story ----------------
  {
    id: "free_hub",
    chapter: 3,
    title: "The Life After the Story",
    body: (s) => {
      const v = currentVillain(s);
      return [
        "The story is over. The life isn't.",
        `Vesskar goes on around you: the bell, the tides, the markets, the grudges ripening in their barrels. ${s.partnerId ? `${s.partnerName} keeps the home fires and their own counsel.` : "Your house is your own."} ${s.businesses.length ? `Your concerns open their doors at dawn whether you're watching or not.` : ""} ${v.holder === "warden" ? "And on Counting-House Row, the Pale Ledger's clerks rise when you enter — yours now, all of it, for whatever that turns out to be worth." : v.holder ? `And somewhere in the city, ${v.name} — ${v.title} — is writing names in a book, possibly yours.` : "And the Creditor's chair stands empty, which the harbor trusts even less than a filled one."}`,
        "There is no mission now. There is breakfast, and family, and business, and the harbor's endless weather of other people's choices — and yours, which still land the way they always have: permanently. Live it.",
      ];
    },
    choices: [
      {
        id: "free_walk",
        label: "Walk your city",
        detail: "No errand. The harbor will provide one; it always does.",
        tone: "kind",
        outcome:
          "You walk without a seal's business for once — just a citizen of the place you governed, taking its weather. The harbor, finding you undefended by purpose, does what it does to everyone: it happens to you, a little.",
        effects: { fatigue: 4 },
        next: "free_hub",
      },
      {
        id: "free_people",
        label: "Sit with your people",
        detail: "Family, allies, old faces. The panels below are full of them.",
        tone: "kind",
        outcome:
          "An hour among your own people, with no agenda the Ledger could price. It does not advance anything. That is rather the point of it, and everyone at the table knows you know.",
        effects: { fatigue: -6 },
        next: "free_hub",
      },
      {
        id: "free_shadow",
        label: "Check the shadows",
        detail: "Old habits: count the exits, price the room, remember who owes.",
        tone: "shrewd",
        outcome:
          "You make your quiet round — doors, faces, the temperature of rooms — and come home with the harbor's current truth: who is rising, who is frightened, who has begun, lately, to avoid your street. Knowledge is the only tax you still collect.",
        effects: { power: 1, fatigue: 3 },
        next: "free_hub",
      },
    ],
    defaultNext: "free_hub",
  },
];

// ---------------- Endings ----------------

export interface Ending {
  id: string;
  title: string;
  epithet: string;
  galleryText: string;
}

export const REGULAR_ENDINGS: Ending[] = [
  {
    id: "beloved",
    title: "The Lantern of Vesskar",
    epithet: "Beloved Leader",
    galleryText: "Rule so the harbor lights its windows for you — and means it.",
  },
  {
    id: "tyrant",
    title: "The Iron Warden",
    epithet: "Feared Tyrant",
    galleryText: "Hold the harbor in a fist until the fist is all anyone remembers.",
  },
  {
    id: "reckoning",
    title: "The Whole Truth, in Daylight",
    epithet: "The Warden Who Settled It",
    galleryText: "Bring every hidden thing into the open — the scored city, the hand that scored it — and settle the harbor's fate with your own hand on the seal.",
  },
  {
    id: "exile",
    title: "Cast Out on the Tide",
    epithet: "Lone Exile",
    galleryText: "Lose the harbor entirely, and walk out of the story alone.",
  },
  {
    id: "divided",
    title: "A House Divided",
    epithet: "Loved by Few, Hated by Many",
    galleryText: "End with fierce friends, fiercer enemies, and a city split down the middle.",
  },
  {
    id: "dynasty",
    title: "The House That Remains",
    epithet: "Founder of a Line",
    galleryText: "Raise children into the harbor — grown, named, and carrying the line further than you can see.",
  },
  {
    id: "empire",
    title: "An Empire of One's Own",
    epithet: "Proprietor of Vesskar",
    galleryText: "Build concerns worth more than the seal — doors with your name over them, earning while you sleep.",
  },
  {
    id: "usurper",
    title: "The Creditor's Chair",
    epithet: "The New Main Villain",
    galleryText: "Kill the harbor's villain and take the chair instead of breaking it. The book is yours now.",
  },
  {
    id: "saint",
    title: "The Saint of the Harbor",
    epithet: "The Good Road, Walked Whole",
    galleryText: "Walk the good road all the way — mercy as policy, at full price, to the end.",
  },
  {
    id: "scourge",
    title: "The Most Vile Name",
    epithet: "The Left-Hand Road, Walked Whole",
    galleryText: "Walk the dark road all the way — and become the story the harbor tells to frighten itself.",
  },
];

/** The ending that is not on the record. This definition exists for
 *  one purpose only: once a player has actually found it, the gallery
 *  shows it like any other earned ending. Before that moment, nothing
 *  anywhere in the game renders it, counts it, or admits it exists. */
export const SECRET_ENDING: Ending = {
  id: "ferryman",
  title: "The Ferryman of Vesskar",
  epithet: "The One Who Paid for Everyone",
  galleryText: "Pay the harbor's whole fare — every grudge, every debt, every unpaid account — out of your own years, and step into the boat.",
};

/** Round eighteen — THE TRUE ENDING, designated in the engine and
 *  nowhere else. Of the ten endings the gallery keeps, exactly one
 *  is the harbor's whole story told whole: the government's truth
 *  exposed in daylight, the quiet man's true intentions known and
 *  answered, and the harbor's fate settled by the Warden's own hand
 *  — a government of the Warden's choosing standing where the
 *  shadow stood. No player-facing text names it as anything but
 *  what it is: an ending, like the other nine. */
export const TRUE_ENDING_ID = "reckoning";

export function trueEndingMet(s: GameState): boolean {
  return (
    s.r17.exposed === true &&
    s.r18.govFallen !== "" &&
    s.r18.regime !== null &&
    s.r18.intentionsKnown === true &&
    (s.r16.cassianDone !== "" || hasFlag(s, "shadow_unmasked"))
  );
}

export function resolveEnding(s: GameState): string {
  // The hidden road: a fare taken, marked paid for the whole city, and a
  // final walk down to the water. Nothing anywhere in the game names it.
  if (
    hasFlag(s, "black_coin") &&
    hasFlag(s, "fare_marked_paid") &&
    hasFlag(s, "final_ferry")
  ) {
    return "ferryman";
  }
  // The whole truth, settled by the Warden's hand — judged before
  // every lesser road, because it contains them all.
  if (trueEndingMet(s)) return TRUE_ENDING_ID;
  // Round seven: the endings the new systems grow. The chair, the
  // road, the line, the empire — each judged before the older roads,
  // because each is a more specific truth about this Warden.
  if (hasFlag(s, "villain_seat_claimed")) return "usurper";
  // The neutral road's weight: a broker the whole harbor trusts,
  // whose mercy and cruelty have weighed the same for a whole story,
  // ends as the beloved center the city turns around.
  if (
    s.path === "neutral" &&
    s.reputation >= 58 &&
    Math.abs(s.karma) <= 30
  )
    return "beloved";
  if (s.path === "good" && s.karma >= 70 && s.reputation >= 60) return "saint";
  if (
    s.path === "evil" &&
    s.karma <= -65 &&
    (s.power >= 50 || s.deaths.filter((d) => d.by === "warden").length >= 2)
  )
    return "scourge";
  {
    const grown = s.children.filter((c) => c.alive && c.ageYears >= 16);
    const grandchildren = s.children.reduce((n, c) => n + c.childrenCount, 0);
    if (grown.length >= 1 && (grandchildren >= 1 || grown.length >= 2))
      return "dynasty";
  }
  if (
    s.businesses.length >= 1 &&
    s.businesses.reduce((n, b) => n + businessValue(b), 0) >= 260 &&
    s.wealth >= 55
  )
    return "empire";
  if (hasFlag(s, "final_walked") && s.reputation < 45) return "exile";
  if (s.karma <= -40 && s.power >= 55) return "tyrant";
  if (s.reputation >= 62 && s.karma >= 22) return "beloved";
  // The gilded road — pure coin, nothing built — folds into the
  // empire it always was the anteroom of (round eighteen: the
  // gallery's tenth seat belongs to the whole truth now).
  if (s.wealth >= 68 && s.karma < 25) return "empire";
  const rels = Object.values(s.relationships);
  if (s.reputation <= 28 || rels.every((r) => r <= -5)) return "exile";
  return "divided";
}

export function endingEpilogue(id: string, s: GameState): string[] {
  const pipLine = hasFlag(s, "pip_helped")
    ? hasFlag(s, "pip_informant")
      ? "Pip runs the Warden's messages still — no. Pip runs the harbor's messages, and lets the Warden hear the important ones. The kid eats every day. Some debts get paid in full."
      : "Pip's sister recovered. The kid still runs the dock rows like a small weather system, and on the first of every month, without fail, a bundle of fever-bark arrives at your post with no note. You know. The kid knows you know."
    : hasFlag(s, "pip_amends")
      ? "Pip never did warm to you, not fully. But the pardon held, the work was real, and years later a ferryman on the dock run will tell you the kid speaks of you as 'the one who came back and paid.' In Vesskar, that is nearly a love song."
      : "Nobody has seen Pip in a year. The gutter crews say the kid went up the coast. Ana still works the rope-walk and still does not meet your eye — or anyone's who wears your colors. Some accounts stay open.",
  maraLine =
    s.relationships.mara >= 40
      ? "Mara Quill's lanterns still run the water — lit or unlit as the times require — and once a year a case of impossible wine arrives at your door with a chart of safe channels drawn on the crate, in her hand, marked: for the only honest thief in Vesskar."
      : s.relationships.mara <= -40
        ? "Mara Quill was never caught, in the end. Smugglers on the night water still toast 'the Warden' — in the tone you'd use for weather you survived. Her fleet keeps to the far shore of your story, permanently."
        : "Mara Quill runs her fleet and her grudges in equal measure, and speaks of you the way sailors speak of a reef: accurately, and with respect for the damage.",
  isoldeLine =
    s.relationships.isolde >= 40
      ? "Isolde Brandt's final report on your tenure is one line long, and the Watch has it framed: 'The Warden kept the law worth keeping.'"
      : s.relationships.isolde <= -40
        ? "Isolde Brandt resigned her commission rather than serve what you became, and trains harbor militia in a rival port. Her notebook, they say, is very thorough, and entirely about you."
        : "Isolde Brandt serves the harbor still, correctly, at exactly the temperature of the law.",
  sellaLine =
    s.relationships.sella >= 40
      ? "Sella Vane sends you the Guild's true accounts every winter, unasked, with one line of commentary: 'We understand each other.' It is the most honest relationship in the city."
      : s.relationships.sella <= -40
        ? "Sella Vane outlived your favor, as she outlives everything. The Guild's prices carry a small, permanent surcharge the factors call 'the Warden tax' — charged, with a smile, to you alone, forever."
        : "Sella Vane keeps the ledgers. The ledgers keep everything else.",
  tomasLine =
    s.relationships.tomas >= 40
      ? "Tomas Reyes named his newest grandchild after you, which in dock law is a treaty. The cranes fly your colors on Bell Day, every year, before anyone thinks to order it."
      : s.relationships.tomas <= -40
        ? "Tomas Reyes retired from the cranes the year you finished becoming yourself. Dock crews still tell his version of your story. It is not yours, and it is the one that will survive."
        : "Tomas Reyes works the cranes, greets you correctly, and saves his real voice for his own people.";

  const shared: Record<string, string[]> = {
    beloved: [
      "They light the harbor windows on Bell Day now — not by order, which is the entire point. A year of choosing people over ledgers has compounded like interest, and Vesskar, which trusts nothing, has decided to trust you.",
      "It will not always be easy, and you will not always be right. But when the bell rings — your bell, the one you paid for in silver and hearing — the city comes together without being summoned. That is the whole of the art. You have learned it.",
    ],
    tyrant: [
      "The harbor is quiet now. The harbor is orderly, and punctual, and afraid in a way that has soaked into the wood of it. Your orders are obeyed before they're finished being spoken. Your name is never said above a murmur, and never, ever with a joke in it.",
      "You hold Vesskar the way a fist holds water — completely, and at the cost of the thing itself. Somewhere under all that silence is the city you meant to protect. It is still there. It is waiting for your hand to open, or to tire.",
    ],
    reckoning: [
      "It ends — all of it, the whole braided story — in daylight. The Registry's doors stand open and its clerks work in rooms with windows now, scoring nothing they would not sign. The Ward's river door has a handle on both sides. The Council that fell was replaced by a government the harbor watched being chosen, by a hand it can name, under a bell it can hear. Nothing is hidden anymore, which is not the same as nothing being wrong: it is the difference between a harbor that is steered and a harbor that is steered *visibly*, by people who can be argued with, voted at, and — the harbor's oldest technology — remembered.",
      "And the quiet man: known. Not rumored, not weather — known, the way paper knows things, in a file any citizen may now read: the Founder's blood in him, his father's book in his hands, a lifetime of grief arranged into a system, and the one proof he hunted all his life — what really happened the night the Founder died — still unwritten, because everyone who could have written it chose silence and then died of it. Whatever you chose for him — the cell, the road, the bargain, the grave, the reckoning — you chose it with your eyes open and his whole truth on the table. He spent his whole life making sure no one ever could. You did it anyway. That is the sentence the harbor will carve, eventually, somewhere he would have hated and secretly approved of: *someone finally did the arithmetic.*",
      "What remains is the ordinary miracle: a city, un-scored and un-steered, arguing happily about everything in the open — grain prices, lantern taxes, whose child is sweet on whose, whether the new government's third decree was wise. It is loud. It is inefficient. It is, the bell-keeper writes in the margin of the new charter, the sound the harbor was always supposed to make.",
    ],
    exile: [
      "It ends the way it was always going to, once the harbor made up its mind: a boat, a bag, a gray morning, and a city that does not come down to the water to watch you go. Or comes — the worse version — to make sure.",
      "Vesskar keeps your seal and forgets your face with professional speed. But a story travels lighter than a person, and yours is already being told in the next port, in two versions, by people who weren't there. You have the rest of your life to decide which version to become.",
    ],
    divided: [
      "There is no single story of your Wardenship — there are five, told in five keys, in five taverns, and every one of them is true. Half the harbor would follow you into a fire. The other half is holding the torches. Both halves are certain.",
      "Perhaps that is the honest ending for anyone who actually decides things: not beloved, not hated — argued about, forever, in a city that is more alive for every argument. The bell rings over all of it, impartially, like weather.",
    ],
    dynasty: [
      "Wardens are replaced. Seals are recast, books are closed, chairs are filled by the next ambitious hand. But in a house above the harbor there are people with your eyes and your stubbornness arguing about boats and prices and each other — people who did not exist when you took the seal, and who will be arguing long after the seal is a museum piece.",
      "That is the ending nobody in Vesskar's power games knows how to price: not a reign, a line. Your children carry your name — or changed it, proudly, the harbor way — into rooms you will never enter, and their children after them. The Ledger keeps books on everyone. It has never once known what to do with a family.",
    ],
    empire: [
      "The seal was a job. The doors with your name over them are a fact. Your concerns open at dawn whether you rise or not — staff paid, stock moving, the harbor's money walking through your premises in a steady, taxable river — and the Guild, which once sent you a warning in a welcome basket, now sends its regards in the other order.",
      "Empires in Vesskar are not thrones; they are leases, loyalties, and ledgers of a kinder kind. Yours is young and entirely real. What it becomes — a house your children inherit, or a weight that inherits them — is the next story, and for once you get to be its author instead of its subject.",
    ],
    usurper: [
      "You killed the harbor's villain and then did the thing no hero in any of the harbor's stories ever does: you sat down in the chair. The counting-house lamps burn all night again. The clerks have learned your signature. Debtors who once locked their doors against Vex Halloran now lock them against a name they used to cheer.",
      "Perhaps you will run the Ledger mercifully. Perhaps the chair will run you — it has had thirty years of practice at shaping the person in it, and it is patient, and the book is open, and the ink, as ever, is other people's worst years. The harbor is watching to see which of you is the furniture.",
    ],
    saint: [
      "It is the most expensive road in Vesskar and you walked it whole: mercy as policy, debts forgiven at cost, the strong hand open even when closing it would have been easier, safer, and applauded. The Temple did not make you a saint — temples don't. The wards did, the dock rows did, in the only canonization the harbor recognizes: they say your name to their children as an instruction.",
      "There will be a statue eventually, and you would hate it, and that is rather the proof. The bell rings over a harbor that is measurably, stubbornly kinder than the one you were handed — and kindness, it turns out, compounds exactly like interest. You were the rate.",
    ],
    scourge: [
      "The harbor tells your story the way it tells the Drowning: as a warning with a date on it. Children are hushed with your name. Debtors, Watchmen, and priests — people who agree on nothing — agree on the shape of you, and cross the street in four different directions to avoid it.",
      "You wanted to be free of the harbor's judgment and you achieved the only true freedom it offers: you became its judgment, the standard against which every later cruelty will be measured and found, mostly, wanting. The chair, the book, the fear — all yours. The stories say the bell rang once, by itself, the night you finished becoming this. Odessa denies it. Odessa lies about that bell for no one.",
    ],
    ferryman: [
      "You hand the ferryman the black coin — the one he pressed on you your first morning, cold as river water, kept all this time through every hand the harbor tried to pry it loose with — and it is warm now. That is how you know the mark took: somewhere along the way, without ceremony, you paid the fare not for yourself but for all of them, and the coin has been keeping the receipt. You step into his boat as the council, the factions, and the whole loud city argue on the steps behind you about who rules Vesskar now. Let them. It is a better argument than the one they were having when you arrived, and it is theirs, which is the whole of the gift.",
      "\"Someone always pays the fare,\" the old man says, poling out into water that has gone suddenly, impossibly calm. \"Kings pay in gold. Wardens pay in years. You paid in advance, for everybody, without being asked — the grudges you settled that weren't yours, the debts you carried that no book assigned you, the names you cleared at your own expense. I keep the harbor's oldest account, Warden. It has never once balanced. It balances tonight.\" The far shore is not like the near one. The bell begins to ring behind you — for a launch, a wedding, a judgment, all at once — and every light in the harbor comes on like the city is waving.",
      "What crosses over isn't you, exactly. It's the debt. Every grudge, every ledger, every unpaid account the harbor was drowning under — ferried across and set down, finished. Vesskar wakes the next morning lighter than it has been in two hundred years, and argues happily about who deserves the credit for the rest of its history. No one agrees. No one needs to. A city that can argue about credit instead of survival is a city whose fare has been paid.",
      "The ferryman's post stands empty. There's a new one, though. Younger. Patient. Waiting by the water with a lantern, in case anyone needs to cross — and if you look the way the harbor will swear, afterward, that it looked, the new ferryman has a face you almost know: someone whose fare you once covered without thinking, come back to hold the pole for the next stranger. That is how the account stays balanced. Not by gold. By hand after hand, paying forward, forever. The water closes over the wake. The bell, your bell, rings the hour — and for the first time in the harbor's long memory, it rings it for nobody's judgment. Just the hour. Just the city, alive, and owing nothing.",
    ],
  };

  const base = shared[id] ?? shared["divided"]!;
  // The second story presses on every ending: a Warden who pieced the
  // shadow together carries that knowledge past the final page.
  const shadowLine = hasFlag(s, "shadow_unmasked")
    ? "And underneath the story the harbor will tell about you runs the other one, which only you can tell whole: the villain had a villain, and you named him — truly, in a room where records are kept — and watched the weather become a man. Cassian Wren still walks Vesskar. But he walks it findable now, and everyone who matters knows whose work that was. Some debts even he cannot restructure."
    : s.shadow && s.shadow.clues.length >= 6
      ? "And underneath the story the harbor will tell about you runs the other one, which you alone were piecing together at the end: the villain had a villain — a quiet man with his house's taught hand and the Founder's blood, pulling strings through a lifetime of paper. You never finished proving it. He knows. On quiet nights, so do you, and the not-knowing is its own kind of haunting: some of what you did, you did on strings."
      : null;
  return [...base, pipLine, maraLine, isoldeLine, sellaLine, tomasLine, ...(shadowLine ? [shadowLine] : [])];
}
