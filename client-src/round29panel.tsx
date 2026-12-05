// Round twenty-nine — the Gilded Eel and the household, in panels.
// One grouped, labeled home for everything the round adds (item 7):
// the hall's tabs keep the tables, the book, the bench, the
// percentages, the household, and the master index together, each
// under its own name, so nothing new is ever hunted for.

import { useMemo, useState } from "react";
import { CAST, type GameState } from "./game/types";
import { DISTRICTS, ITEMS, itemById } from "./game/systems";
import { Panel } from "./round24panel";
import { ACHIEVEMENTS } from "./game/round9";
import {
CIRCUIT,
CONTRA_TIERS,
CREW_ROLES,
ENCHANTS,
ENCHANT_COST,
ENCHANT_CURSE,
ENCHANT_FAIL,
GEMS,
PCT_DEFS,
PCT_IDS,
PROPERTIES,
PROJECTS,
STAFF_DEFS,
answerLetter,
assignRole,
bookOdds,
buyContra,
buyProperty,
callFavor,
childTendencies,
civicAct,
civicToday,
cleanseItem,
circuitFight,
dealBouts,
deathTelling,
doFavor,
enchantItem,
enchantKnown,
fenceContra,
fundProject,
greetingEcho,
hallBoutWinChance,
hallBout,
hireStaff,
investigateParentDeath,
keepsakesOf,
ledgerTable,
makeHeirloom,
murmurLine,
nameOf,
negotiateFence,
npcPercentages,
parentDeathOf,
palmChip,
payMarker,
payMarkerWithGem,
pctParts,
placeBoutBet,
placeLongBet,
playCards,
playDice,
playWheel,
postcardsOf,
regularChallenge,
resolveCrisis,
resolveDrama,
sensesLine,
socketGem,
successionLine,
spreadRumor,
stripEnchant,
takeMarker,
takeOuting,
talkMarkerDown,
tendFever,
todaysRegular,
trainPct,
unsocketGem,
workRumor,
cardsOdds,
diceOdds,
wheelOdds,
type PctId,
} from "./game/round29";

type Act = (r: { state: GameState; note: string }) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";
const lbl = "font-display text-[10px] font-bold tracking-widest text-[var(--dim)] uppercase";
const input =
  "min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm";

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

/** The city right now — the senses strip (ideas 1, 2, 3, 7, 8, 10),
 *  mounted on the City shelf where the Warden actually stands. */
export function SensesPanel({ state, act }: { state: GameState; act: Act }) {
  const civic = civicToday(state);
  return (
    <Panel title="🌆 The city right now">
      <p className="text-sm leading-relaxed">{sensesLine(state)}</p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{greetingEcho(state)}</p>
      <p className="mt-2 text-sm leading-relaxed italic">“{murmurLine(state)}”</p>
      {civic && (
        <div className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
          <p className={lbl}>Today on the civic calendar</p>
          <p className="mt-1 text-sm font-semibold">{civic.name}</p>
          <p className="text-sm text-[var(--dim)]">{civic.desc}</p>
          <button type="button" className={`${btnAccent} mt-2`} onClick={() => act(civicAct(state))}>
            Keep the observance
          </button>
        </div>
      )}
    </Panel>
  );
}

const TABS = [
  ["tables", "🎲 The tables"],
  ["book", "📖 The book"],
  ["bench", "🔨 The bench"],
  ["pcts", "📊 Percentages"],
  ["house", "🏠 Household"],
  ["index", "🔎 Index"],
] as const;

export function Round29Panels({ state, act }: { state: GameState; act: Act }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("tables");
  return (
    <Panel title="🎰 The Gilded Eel — tables, book & bench">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="The Gilded Eel sections">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={tab === id ? btnAccent : btn}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-3">
        {tab === "tables" && <Tables state={state} act={act} />}
        {tab === "book" && <Book state={state} act={act} />}
        {tab === "bench" && <Bench state={state} act={act} />}
        {tab === "pcts" && <Percentages state={state} act={act} />}
        {tab === "house" && <Household state={state} act={act} />}
        {tab === "index" && <MasterIndex state={state} />}
      </div>
    </Panel>
  );
}

function StakeRow({ stake, setStake }: { stake: number; setStake: (n: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={lbl}>Stake</span>
      {[5, 10, 25, 50, 100].map((n) => (
        <button key={n} type="button" className={stake === n ? btnAccent : btn} onClick={() => setStake(n)}>
          {n}g
        </button>
      ))}
      <input
        aria-label="Custom stake in gold"
        type="number"
        min={0}
        max={100}
        value={stake}
        onChange={(e) => setStake(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
        className={`${input} w-20`}
      />
    </div>
  );
}

function OddsLine({ label, p, pay, edge, plain }: { label: string; p: number; pay: number; edge: number; plain: string }) {
  return (
    <p className="text-xs leading-relaxed text-[var(--dim)]">
      <strong className="text-[var(--text)]">{label}:</strong> true chance {pct(p)} · pays {pay} for 1 · house keeps {pct(edge)} over time. {plain}
    </p>
  );
}

function Tables({ state, act }: { state: GameState; act: Act }) {
  const [stake, setStake] = useState(10);
  const [gemId, setGemId] = useState("rough_ruby");
  const r = state.r29;
  const todayNet = state.r24.money.filter((m) => m.day === state.day && m.cat === "Gambling").reduce((n, m) => n + m.amt, 0);
  const heldGems = Object.keys(GEMS).filter((g) => (state.inventory[g] ?? 0) > 0);
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed">
        Kasper's back room, where the harbor's money changes temperature. Every game prints its true odds below —
        the house edge is real, and it is written on the wall. Your Luck stands at {pctParts(state, "luck").total}% and leans on every roll by a few points — never enough to beat the edge.
      </p>
      <StakeRow stake={stake} setStake={setStake} />
      <div>
        <p className={lbl}>Dice — call the throw</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => act(playDice(state, stake, "over"))}>Over seven</button>
          <button type="button" className={btn} onClick={() => act(playDice(state, stake, "seven"))}>Exactly seven</button>
          <button type="button" className={btn} onClick={() => act(playDice(state, stake, "under"))}>Under seven</button>
        </div>
        <OddsLine label="Over / under" {...diceOdds("over")} />
        <OddsLine label="Exactly seven" {...diceOdds("seven")} />
      </div>
      <div>
        <p className={lbl}>The bell wheel — thirteen pockets</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => act(playWheel(state, stake, "red"))}>Red</button>
          <button type="button" className={btn} onClick={() => act(playWheel(state, stake, "black"))}>Black</button>
          <button type="button" className={btn} onClick={() => act(playWheel(state, stake, "bell"))}>The bell pocket</button>
          {state.r27.bellPending && (
            <button type="button" className={btnAccent} onClick={() => act(playWheel(state, 0, "red"))}>
              Bell Day charity spin (free)
            </button>
          )}
        </div>
        <OddsLine label="Red / black" {...wheelOdds("red")} />
        <OddsLine label="Bell pocket" {...wheelOdds("bell")} />
      </div>
      <div>
        <p className={lbl}>Harbor cards — high card takes it, ties to the house</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => act(playCards(state, stake))}>Draw against the house</button>
        </div>
        <OddsLine label="Cards" {...cardsOdds()} />
      </div>
      <div>
        <p className={lbl}>The self-bout & the pit circuit (you are the fighter)</p>
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          The house prices your self-bout off your own percentages: you stand at {pct(hallBoutWinChance(state))} today. A win pays 1.9 for 1; a loss costs the stake and some Health.
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => act(hallBout(state, stake))}>Bet on yourself ({stake}g)</button>
          <button type="button" className={btnAccent} onClick={() => act(circuitFight(state))}>
            Fight the circuit — {(CIRCUIT[state.r29.circuitTier] ?? CIRCUIT[0])?.name} (10g entry)
          </button>
        </div>
        <p className="text-xs text-[var(--dim)]">Circuit record: {r.circuitWins} purse{r.circuitWins === 1 ? "" : "s"} taken · next rung {(CIRCUIT[state.r29.circuitTier] ?? CIRCUIT[0])?.name}.</p>
      </div>
      <div>
        <p className={lbl}>The Ledger's Table — once, for keeps</p>
        <p className="text-xs leading-relaxed text-[var(--dim)]">A 75-gold seat across from a Pale Ledger factor, at the institution's own game, in front of its own witnesses. Win or lose, it happens once.</p>
        <button type="button" className={btn} disabled={state.flags.includes("ledger_table_done")} onClick={() => act(ledgerTable(state))}>
          {state.flags.includes("ledger_table_done") ? "The table has happened" : "Take the seat (75g)"}
        </button>
      </div>
      <div>
        <p className={lbl}>Small doors</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => act(palmChip(state))}>Palm a chip (Stealth)</button>
          <button type="button" className={btn} onClick={() => act(regularChallenge(state))}>
            The courtesy game — {nameOf(todaysRegular(state))} (10g, even money)
          </button>
          <button type="button" className={btn} onClick={() => act(negotiateFence(state))}>Negotiate Fen's price (Speech)</button>
        </div>
      </div>
      <div>
        <p className={lbl}>The marker desk — the hall's credit, the sharks behind it</p>
        {r.hallDebt > 0 ? (
          <>
            <p className="text-sm">You owe the hall <strong>{r.hallDebt} gold</strong>, due day {r.hallDebtDue}. Past due, the hall adds 5 a day once — then sells the marker to the loansharks, whose book is worse.</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <button type="button" className={btnAccent} onClick={() => act(payMarker(state))}>Pay the marker ({r.hallDebt}g)</button>
              <button type="button" className={btn} onClick={() => act(talkMarkerDown(state))}>Talk it down (Speech)</button>
              <select aria-label="Stone to pay the marker with" value={gemId} onChange={(e) => setGemId(e.target.value)} className={input}>
                {heldGems.length === 0 && <option value="rough_ruby">No stones held</option>}
                {heldGems.map((g) => (
                  <option key={g} value={g}>{itemById(g)?.name} ({itemById(g)?.price}g)</option>
                ))}
              </select>
              <button type="button" className={btn} disabled={heldGems.length === 0} onClick={() => act(payMarkerWithGem(state, gemId))}>Pay with the stone</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-[var(--dim)]">An empty pocket with a good name can sign for 50 gold — 65 owed in four dawns. The bank is cheaper and slower; the sharks are faster and worse; the desk is honest about being neither.</p>
            <button type="button" className={btn} onClick={() => act(takeMarker(state))}>Sign a marker (50g now, 65 owed)</button>
          </>
        )}
      </div>
      <div>
        <p className={lbl}>The back room — contraband, three tiers</p>
        <div className="space-y-1.5">
          {CONTRA_TIERS.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="min-w-28 font-semibold">{t.name}</span>
              <span className="text-xs text-[var(--dim)]">buy {itemById(t.id)?.price}g · fence {t.fence}g · held: {state.inventory[t.id] ?? 0}</span>
              <button type="button" className={btn} onClick={() => act(buyContra(state, t.id))}>Buy</button>
              <button type="button" className={btn} disabled={(state.inventory[t.id] ?? 0) < 1} onClick={() => act(fenceContra(state, t.id))}>Fence it (Stealth)</button>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-[var(--dim)]">
        The hall's book on you: won {r.hallWon}g · lost {r.hallLost}g · biggest single payout {r.biggestWin}g · current streak {r.streak > 0 ? `${r.streak} win${r.streak === 1 ? "" : "s"}` : r.streak < 0 ? `${-r.streak} loss${r.streak === -1 ? "" : "es"}` : "none"} · today at the tables {todayNet >= 0 ? "+" : ""}{todayNet}g. Every coin of it stands in the money ledger under Gambling.
      </p>
    </div>
  );
}

function Book({ state, act }: { state: GameState; act: Act }) {
  const [stake, setStake] = useState(10);
  const bouts = state.r29.bouts.length > 0 ? state.r29.bouts : dealBouts(state);
  const fixer = Object.values(state.r29.roles).includes("fixer");
  const open = state.r29.book.filter((b) => b.status === "open");
  const settled = state.r29.book.filter((b) => b.status !== "open").slice(-6).reverse();
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed">
        The book takes positions on the harbor's own violence and politics, priced from the fighters' real prowess with the book's 8% kept inside the number
        {state.r20.marketShock && state.r20.marketShock.untilDay >= state.day ? " — and today the papers are screaming, so the margin runs wider (14%) until the shock passes" : ""}. Bets settle at dawn, in the open.
        {fixer ? " Your fixer reads fights exactly: the true chances are printed beside every price." : " A sworn fixer on your crew would print the true chances beside the prices."}
      </p>
      <StakeRow stake={stake} setStake={setStake} />
      <div className="space-y-2">
        {bouts.map((b, i) => {
          const na = b.aId ? npcPercentages(state, b.aId) : null;
          return (
            <div key={i} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
              <p className="text-sm font-semibold">{b.a} vs {b.b}</p>
              <p className="text-xs text-[var(--dim)]">
                {na ? `${b.a}: level ${na.level}, age ${na.age}, Weapon ${na.weapon}% / Armor ${na.armor}% — the same percentages price everyone (S3). ` : "Your own line, in the book — priced off their traits and their raising. "}
                {fixer ? `True chances: ${b.a} ${pct(b.pA)} · ${b.b} ${pct(1 - b.pA)}. ` : ""}Settles at dawn.
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" className={btn} onClick={() => act(placeBoutBet(state, i, "a", stake))}>Back {b.a} at {bookOdds(state, b.pA)}</button>
                <button type="button" className={btn} onClick={() => act(placeBoutBet(state, i, "b", stake))}>Back {b.b} at {bookOdds(state, 1 - b.pA)}</button>
              </div>
            </div>
          );
        })}
      </div>
      <div>
        <p className={lbl}>The long lines</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => act(placeLongBet(state, "chair", stake))}>The chair falls within 7 days — pays 3.0</button>
          <button type="button" className={btn} onClick={() => act(placeLongBet(state, "quiet", stake))}>No death in the harbor for 3 days — pays 4.2</button>
        </div>
        <p className="text-xs text-[var(--dim)]">In shared worlds, Wardens bet on each other's duels from the duel board — the book here is the harbor's own card, and the two never double-count a fight.</p>
      </div>
      {open.length > 0 && (
        <div>
          <p className={lbl}>Your open lines</p>
          <ul className="mt-1 space-y-1 text-sm">
            {open.map((b) => (
              <li key={b.id}>{b.label} — {b.stake}g on {b.pick} at {b.odds}, settles day {b.settleDay}.</li>
            ))}
          </ul>
        </div>
      )}
      {settled.length > 0 && (
        <div>
          <p className={lbl}>Settled, in the open</p>
          <ul className="mt-1 space-y-1 text-sm text-[var(--dim)]">
            {settled.map((b) => (
              <li key={b.id}>{b.label} — {b.note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Bench({ state, act }: { state: GameState; act: Act }) {
  const [school, setSchool] = useState("ember");
  const [gem, setGem] = useState("rough_ruby");
  const [holder, setHolder] = useState("");
  const gear = ITEMS.filter((i) => i.gear && (state.inventory[i.id] ?? 0) > 0);
  const grown = state.children.filter((c) => c.alive && c.ageYears >= 16);
  const def = ENCHANTS.find((e) => e.id === school) ?? ENCHANTS[0];
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed">
        The bench works steel the way the Temple works bells: slowly, in the open, with the failure rates printed on the wall.
        Tier two fails 15% of the time, tier three 25% — a failure eats the material and teaches the hand (+1 growth). A tier-three working turns cursed 12% of the time (tide workings 17%): its gift inverts until the Temple cleanses it for 20 gold.
        Temple-blessed workings are laid in bell silver; tide workings are older and leave the harbor's hook in you.
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={lbl}>Working</span>
        <select aria-label="Enchantment school" value={school} onChange={(e) => setSchool(e.target.value)} className={input}>
          {ENCHANTS.map((e) => (
            <option key={e.id} value={e.id} disabled={!enchantKnown(state, e.id)}>
              {e.name} (+{e.pct}){e.blessing ? " — Temple-blessed" : ""}{e.tide ? " — tide" : ""}{enchantKnown(state, e.id) ? "" : " — not yet learned"}
            </option>
          ))}
        </select>
        <span className="text-xs text-[var(--dim)]">
          {def ? `Drinks one ${itemById(def.material)?.name} (held: ${state.inventory[def.material] ?? 0}). Costs by tier: ${ENCHANT_COST[1] ?? 0}/${ENCHANT_COST[2] ?? 0}/${ENCHANT_COST[3] ?? 0} gold. Fail ${pct(ENCHANT_FAIL[2] ?? 0)} at II, ${pct(ENCHANT_FAIL[3] ?? 0)} at III; curse ${pct((ENCHANT_CURSE[3] ?? 0) + (def.tide ? 0.05 : 0))} at III.` : ""}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={lbl}>Stone</span>
        <select aria-label="Gem to encrust" value={gem} onChange={(e) => setGem(e.target.value)} className={input}>
          {Object.keys(GEMS).map((g) => (
            <option key={g} value={g}>{itemById(g)?.name} (+{GEMS[g]?.bonus}% {GEMS[g]?.pct}, held: {state.inventory[g] ?? 0})</option>
          ))}
        </select>
        <span className="text-xs text-[var(--dim)]">One stone per piece. Drawing a stone back out is a coin's toss — the other half of the time, it cracks.</span>
      </div>
      {gear.length === 0 && <p className="text-sm text-[var(--dim)]">You carry no gear to work. Weapons and gear come from Kasper's shelves at the Night Market — the bench works what is laid on it.</p>}
      <div className="space-y-2">
        {gear.map((item) => {
          const e = state.r29.enchants[item.id];
          const g = state.r29.gems[item.id];
          return (
            <div key={item.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
              <p className="text-sm font-semibold">
                {item.name}
                {e ? ` — ${ENCHANTS.find((x) => x.id === e.school)?.name} ${["", "I", "II", "III"][e.tier]}${e.cursed ? " (CURSED — the gift is inverted)" : ""}` : ""}
                {g ? ` · set with ${itemById(g)?.name}` : ""}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" className={btnAccent} onClick={() => act(enchantItem(state, item.id, school))}>
                  Lay the {def?.name} working{def && def.kind === "weapon" && item.kind !== "Weapon" ? " (weapons only)" : ""}
                </button>
                {e && <button type="button" className={btn} onClick={() => act(stripEnchant(state, item.id))}>Strip the working (15g)</button>}
                {e?.cursed && <button type="button" className={btn} onClick={() => act(cleanseItem(state, item.id))}>Cleanse at the Temple (20g)</button>}
                {!g && <button type="button" className={btn} onClick={() => act(socketGem(state, item.id, gem))}>Encrust the stone</button>}
                {g && <button type="button" className={btn} onClick={() => act(unsocketGem(state, item.id))}>Draw the stone (50% it cracks)</button>}
                {e && (
                  <>
                    <select aria-label={`Pass ${item.name} down to`} value={holder} onChange={(ev) => setHolder(ev.target.value)} className={input}>
                      <option value="">Pass it down to…</option>
                      {grown.map((c) => (
                        <option key={c.id} value={`child:${c.id}`}>{c.name} (your child, grown)</option>
                      ))}
                      <option value="pip">Pip (your apprentice)</option>
                    </select>
                    <button type="button" className={btn} disabled={!holder} onClick={() => act(makeHeirloom(state, item.id, holder))}>
                      Name it an heirloom (S8)
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {state.r29.heirloom && (
        <p className="text-sm leading-relaxed">
          <strong>The line's heirloom:</strong> {state.r29.heirloom.name}, held by {state.r29.heirloom.holder}. {state.r29.heirloom.history}
        </p>
      )}
    </div>
  );
}

function Percentages({ state, act }: { state: GameState; act: Act }) {
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed">
        True percentages — built from parts you can read, spent in rolls you can watch. When you level up, each grows by
        round((cap − current) × 5%): a tad, scaled to where it stands, so mastery creeps where beginnings leap. The math prints in the dawn notes when it lands.
      </p>
      {PCT_IDS.map((id) => {
        const parts = pctParts(state, id as PctId);
        const def = PCT_DEFS[id as PctId];
        const last = state.r29.trainedDay[id] ?? -99;
        const wait = 3 - (state.day - last);
        return (
          <div key={id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold">{def.name} — {parts.total}%</p>
              <button type="button" className={btn} disabled={wait > 0} onClick={() => act(trainPct(state, id as PctId))}>
                {wait > 0 ? `Drilled — back in ${wait}d` : `Drill with ${nameOf(def.mentor)} (${(state.relationships[def.mentor] ?? 0) >= 30 ? 8 : 12}g)`}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--dim)]">{def.blurb}</p>
            <p className="mt-1 text-xs text-[var(--dim)]">
              Base {parts.base} · gear {parts.gear >= 0 ? "+" : ""}{parts.gear} · training {parts.training >= 0 ? "+" : ""}{parts.training} · enchantment {parts.enchant >= 0 ? "+" : ""}{parts.enchant} · stone {parts.gem >= 0 ? "+" : ""}{parts.gem} · earned growth +{parts.growth}
              {parts.streak ? ` · hot hand +${parts.streak}` : ""}{parts.fatigue ? ` · fatigue ${parts.fatigue}` : ""} = <strong className="text-[var(--text)]">{parts.total}%</strong>. Mentor: {def.mentorCraft}
            </p>
          </div>
        );
      })}
      <p className="text-xs leading-relaxed text-[var(--dim)]">
        The same percentages price everyone: the book's fighters show theirs on the Book tab, and the freeform judge is told yours on every typed deed.
      </p>
    </div>
  );
}

function Household({ state, act }: { state: GameState; act: Act }) {
  const [npc, setNpc] = useState("tomas");
  const [topic, setTopic] = useState("");
  const r = state.r29;
  const living = CAST.filter((c) => !state.dead.includes(c.id) && c.id !== "cassian");
  const favorRows = Object.entries(r.favors).filter(([, v]) => v !== 0);
  const keepsakes = keepsakesOf(state);
  return (
    <div className="space-y-4">
      {r.crisis && (
        <div className="rounded-lg border border-[var(--danger)] px-3 py-2">
          <p className={lbl}>A crisis waits on your answer</p>
          <p className="mt-1 text-sm">A {r.crisis.kind} stands over {DISTRICTS.find((d) => d.id === r.crisis?.district)?.name ?? "a district"} since day {r.crisis.day}. Unanswered, it curdles.</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button type="button" className={btnAccent} onClick={() => act(resolveCrisis(state, "spend"))}>Answer with coin (60g)</button>
            <button type="button" className={btn} onClick={() => act(resolveCrisis(state, "organize"))}>Organize the district (Speech)</button>
            <button type="button" className={btn} onClick={() => act(resolveCrisis(state, "endure"))}>Let it run its course</button>
          </div>
        </div>
      )}
      {r.feverDistrict && state.day <= r.feverUntil && (
        <div className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
          <p className={lbl}>Fever work</p>
          <p className="mt-1 text-sm">The fever stands over {DISTRICTS.find((d) => d.id === r.feverDistrict)?.name} until day {r.feverUntil + 1}. Hands are wanted.</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button type="button" className={btn} onClick={() => act(tendFever(state, "serve"))}>Serve (karma, Temple)</button>
            <button type="button" className={btn} onClick={() => act(tendFever(state, "profit"))}>Profit (30g, karma −3)</button>
          </div>
        </div>
      )}
      {parentDeathOf(state) && (
        <div className="rounded-lg border border-[var(--border)] px-3 py-2">
          <p className={lbl}>The Warden before — {parentDeathOf(state)?.who}, died day {parentDeathOf(state)?.day}</p>
          <p className="mt-1 text-sm leading-relaxed">{parentDeathOf(state)?.believed}</p>
          {parentDeathOf(state)?.ballad && <p className="mt-1 text-sm italic">The death earned a ballad. They sing it at the Gull on bell nights, and the room goes quiet in the right places.</p>}
          {parentDeathOf(state)?.investigated && parentDeathOf(state)?.truth && (
            <p className="mt-1 text-sm leading-relaxed"><strong>The truth, dug up by your own asking:</strong> {parentDeathOf(state)?.truth}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <select aria-label="Who tells the story of the death" value={npc} onChange={(e) => setNpc(e.target.value)} className={input}>
              {living.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button type="button" className={btn} onClick={() => act(deathTelling(state, npc))}>Ask how they died</button>
            <button type="button" className={btn} onClick={() => act(investigateParentDeath(state))}>Investigate the official story (Speech)</button>
          </div>
          {successionLine(state, npc) && <p className="mt-1.5 text-sm leading-relaxed italic">“{successionLine(state, npc)}”</p>}
        </div>
      )}
      {r.deaths.length > 0 && (
        <div>
          <p className={lbl}>The death roll — the archive keeps them all</p>
          <div className="mt-1 space-y-1">
            {r.deaths.slice().reverse().map((d) => (
              <p key={`${d.whoId}-${d.day}`} className="text-sm"><strong>{d.who}</strong> <span className="text-xs text-[var(--dim)]">· day {d.day}{d.ballad ? " · a ballad" : ""}{d.truth && d.investigated ? " · the record stands corrected" : ""}</span><br /><span className="text-[var(--dim)]">{d.believed}</span></p>
            ))}
          </div>
        </div>
      )}
      <div>
        <p className={lbl}>Letters the world wrote you</p>
        {r.inbox.length === 0 && <p className="mt-1 text-sm text-[var(--dim)]">None yet. The harbor writes to Wardens it has opinions about — give it time and standing.</p>}
        <div className="mt-1 space-y-2">
          {r.inbox.slice().reverse().map((l) => (
            <div key={l.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
              <p className="text-sm"><strong>{nameOf(l.from)}</strong> <span className="text-xs text-[var(--dim)]">· day {l.day} · {l.kind}{l.answered ? ` · answered ${l.answered}` : ""}</span></p>
              <p className="text-sm leading-relaxed italic">“{l.text}”</p>
              {!l.answered && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button type="button" className={btn} onClick={() => act(answerLetter(state, l.id, "warm"))}>Answer warmly</button>
                  <button type="button" className={btn} onClick={() => act(answerLetter(state, l.id, "cold"))}>Answer coldly</button>
                  <button type="button" className={btn} onClick={() => act(answerLetter(state, l.id, "ignored"))}>Let it go unanswered</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className={lbl}>The favor book — the harbor's second currency</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <select aria-label="Whose favor" value={npc} onChange={(e) => setNpc(e.target.value)} className={input}>
            {living.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({(r.favors[c.id] ?? 0) > 0 ? `owes you ${r.favors[c.id]}` : (r.favors[c.id] ?? 0) < 0 ? `you owe ${-(r.favors[c.id] ?? 0)}` : "square"})</option>
            ))}
          </select>
          <button type="button" className={btn} onClick={() => act(doFavor(state, npc))}>Do a good turn (once a day)</button>
          <button type="button" className={btn} onClick={() => act(callFavor(state, npc, "coin"))}>Call it in: coin (2 favors)</button>
          <button type="button" className={btn} onClick={() => act(callFavor(state, npc, "cover"))}>Call it in: cover, −15 heat (2)</button>
          <button type="button" className={btn} onClick={() => act(callFavor(state, npc, "word"))}>Call it in: a good word (2)</button>
        </div>
        {favorRows.length > 0 && (
          <p className="mt-1 text-xs text-[var(--dim)]">Standing book: {favorRows.map(([id, v]) => `${nameOf(id)} ${v > 0 ? `owes you ${v}` : `is owed ${-v} by you`}`).join(" · ")}</p>
        )}
      </div>
      <div>
        <p className={lbl}>Crew roles — named work for the sworn</p>
        {state.allies.length === 0 && <p className="mt-1 text-sm text-[var(--dim)]">No sworn allies yet. Roles are assigned from the sworn — the People page carries the swearing.</p>}
        <div className="mt-1 space-y-1.5">
          {state.allies.map((a) => (
            <div key={a} className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="min-w-32 font-semibold">{nameOf(a)}</span>
              <span className="text-xs text-[var(--dim)]">{r.roles[a] ? `${CREW_ROLES[r.roles[a]]?.name} — ${CREW_ROLES[r.roles[a]]?.effect}` : "No role yet."}</span>
              {Object.keys(CREW_ROLES).map((role) => (
                <button key={role} type="button" className={r.roles[a] === role ? btnAccent : btn} onClick={() => act(assignRole(state, a, role))}>{CREW_ROLES[role]?.name}</button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className={lbl}>Companion outings — repeatable, on the day</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <select aria-label="Companion for the outing" value={npc} onChange={(e) => setNpc(e.target.value)} className={input}>
            {living.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button type="button" className={btn} onClick={() => act(takeOuting(state, npc, "fishing"))}>Fishing</button>
          <button type="button" className={btn} onClick={() => act(takeOuting(state, npc, "sparring"))}>Sparring</button>
          <button type="button" className={btn} onClick={() => act(takeOuting(state, npc, "drinking"))}>The drinking game</button>
        </div>
      </div>
      <div>
        <p className={lbl}>The property ladder & the household</p>
        <div className="mt-1 space-y-1.5">
          {PROPERTIES.map((p) => {
            const held = r.props[p.id];
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                <span className="min-w-40 font-semibold">{p.name}</span>
                {held ? (
                  <>
                    <span className="text-xs text-[var(--dim)]">{held.tenant ? `tenanted, ${p.rent}g a dawn` : "standing empty"}{held.drama ? " · TROUBLE WAITS" : ""}</span>
                    {held.drama > 0 && (
                      <>
                        <button type="button" className={btn} onClick={() => act(resolveDrama(state, p.id, "forgive"))}>Forgive the rent</button>
                        <button type="button" className={btn} onClick={() => act(resolveDrama(state, p.id, "evict"))}>Put them out</button>
                      </>
                    )}
                  </>
                ) : (
                  <button type="button" className={btn} onClick={() => act(buyProperty(state, p.id))}>Buy the deed ({p.price}g)</button>
                )}
              </div>
            );
          })}
          {STAFF_DEFS.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="min-w-40 font-semibold">{d.name}</span>
              <span className="text-xs text-[var(--dim)]">{r.staff.includes(d.id) ? `in service, ${d.wage}g a dawn` : d.effect}</span>
              {!r.staff.includes(d.id) && (
                <button type="button" className={btn} onClick={() => act(hireStaff(state, d.id))}>Engage (40g, needs base level 2)</button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className={lbl}>City projects — gold into stone, in the open</p>
        <div className="mt-1 space-y-1.5">
          {PROJECTS.map((p) => {
            const funded = r.projects[p.id] ?? 0;
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                <span className="min-w-40 font-semibold">{p.name}</span>
                <span className="text-xs text-[var(--dim)]">{funded >= p.cost ? `Finished — ${p.effect}.` : `${funded} of ${p.cost}g funded — ${p.effect}.`}</span>
                {funded < p.cost && (
                  <>
                    <button type="button" className={btn} onClick={() => act(fundProject(state, p.id, 25))}>Fund 25g</button>
                    <button type="button" className={btn} onClick={() => act(fundProject(state, p.id, 100))}>Fund 100g</button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <p className={lbl}>A planted word — the rumor pipeline</p>
        {r.rumor ? (
          <div className="mt-1">
            <p className="text-sm">“{r.rumor.topic}” — planted day {r.rumor.day}, {r.rumor.stage >= 1 ? "grown into work:" : "still traveling the harbor's mouths (about three dawns to grow)."}</p>
            {r.rumor.stage >= 1 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" className={btn} onClick={() => act(workRumor(state, "verify"))}>Verify it (steady coin)</button>
                <button type="button" className={btn} onClick={() => act(workRumor(state, "ride"))}>Ride it (Speech, or it rides you)</button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <input aria-label="The word to plant" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. the Guild's grain is short" className={`${input} min-w-52 flex-1`} maxLength={60} />
            <button type="button" className={btn} onClick={() => act(spreadRumor(state, topic))}>Plant the word (10g)</button>
          </div>
        )}
      </div>
      {state.children.length > 0 && (
        <div>
          <p className={lbl}>The children's tendencies (S6)</p>
          <ul className="mt-1 space-y-1 text-sm text-[var(--dim)]">
            {state.children.filter((c) => c.alive).map((c) => (
              <li key={c.id}>{childTendencies(state, c.id)}</li>
            ))}
          </ul>
        </div>
      )}
      {keepsakes.length > 0 && (
        <div>
          <p className={lbl}>The keepsake shelf — trophies of the record, with their stories</p>
          <ul className="mt-1 space-y-1.5">
            {keepsakes.map((k) => (
              <li key={k.name} className="text-sm"><strong>{k.name}.</strong> <span className="text-[var(--dim)]">{k.story}</span></li>
            ))}
          </ul>
        </div>
      )}
      {state.freeMode && (
        <div>
          <p className={lbl}>Postcards — where they are now (S9)</p>
          <ul className="mt-1 grid gap-1.5 sm:grid-cols-2">
            {postcardsOf(state).map((p) => (
              <li key={p.name} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm"><strong>{p.name}.</strong> <span className="text-[var(--dim)]">{p.line}</span></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** S10 — the master index: people, places, systems, honors, one
 *  search across everything the Codex knows. */
function MasterIndex({ state }: { state: GameState }) {
  const [q, setQ] = useState("");
  const entries = useMemo(() => {
    const out: { kind: string; name: string; line: string }[] = [];
    for (const c of CAST) {
      const dead = state.dead.includes(c.id);
      out.push({ kind: "Person", name: c.name, line: `${c.role} · ${dead ? "dead — the memorial keeps them" : `standing ${state.relationships[c.id] ?? 0} with you`} · find them in People & power.` });
    }
    for (const d of DISTRICTS) out.push({ kind: "Place", name: d.name, line: `${d.desc} Find it in City & quests.` });
    for (const p of PROJECTS) out.push({ kind: "System", name: p.name, line: `A city project — fund it from the Household tab. ${state.r29.projects[p.id] ?? 0} of ${p.cost}g funded.` });
    for (const e of ENCHANTS) out.push({ kind: "System", name: `${e.name} working`, line: `Enchantment for ${e.pct}, at the Bench. ${e.blessing ? "Temple-blessed." : ""}${e.tide ? "A tide working." : ""}` });
    for (const id of PCT_IDS) out.push({ kind: "System", name: `${PCT_DEFS[id].name} percentage`, line: `${PCT_DEFS[id].blurb} Yours stands at ${pctParts(state, id).total}%.` });
    for (const a of ACHIEVEMENTS) out.push({ kind: "Honor", name: a.name, line: `${a.desc} Claim it from the Honors screen when it is earned.` });
    out.push({ kind: "System", name: "The betting book", line: "Bouts, the chair line, and quiet days — priced honestly, settled at dawn. The Book tab, here in the Eel." });
    out.push({ kind: "System", name: "The marker desk", line: "The hall's credit: 50 now, 65 in four dawns, the sharks behind a default. The Tables tab." });
    out.push({ kind: "System", name: "Heirlooms", line: "An enchanted piece passed to a grown child or your apprentice takes a name and a history. The Bench tab." });
    return out;
  }, [state]);
  const shown = q.trim()
    ? entries.filter((e) => `${e.kind} ${e.name} ${e.line}`.toLowerCase().includes(q.trim().toLowerCase()))
    : entries;
  return (
    <div>
      <input
        aria-label="Search the master index"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search people, places, systems, honors…"
        className={`${input} w-full`}
      />
      <p className="mt-2 text-xs text-[var(--dim)]">{shown.length} of {entries.length} entries — one index across the whole Codex: people, places, systems, and honors, each with where it lives.</p>
      <ul className="mt-2 space-y-1.5">
        {shown.slice(0, 60).map((e, i) => (
          <li key={i} className="text-sm">
            <span className={lbl}>{e.kind}</span> <strong>{e.name}</strong> — <span className="text-[var(--dim)]">{e.line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
