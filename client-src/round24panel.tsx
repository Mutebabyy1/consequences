// Rounds twenty-four & twenty-five — the new panels:
//
//  - What's happening: the plain-words companion. Where you are,
//    what just happened, why, and what it means — always on the page.
//  - Sleep: five doors, priced and honest, in the Warden shelf.
//  - Ask around: three sensible next moves with reasons.
//  - The district map: the city at a glance; tap to travel.
//  - The money ledger: where the gold goes, day by day.
//  - The crafting bench, the faction council, date outings, the
//    harbor dog's deeper life.
//  - Records, grouped: a Reference panel with sub-tabs (How Vesskar
//    works · Endings found · The word about you), the Warden card,
//    and the whole story as a downloadable document.

import { useState, type ReactNode } from "react";
import {
CAST,
applyEffects,
type GameState,
} from "./game/types";
import { DISTRICTS, ITEMS } from "./game/systems";
import { REGULAR_ENDINGS } from "./game/story";
import { displayClass } from "./game/round5";
import { titleById } from "./game/round9";
import {
OUTINGS,
RECIPES,
SLEEP_SPOTS,
ambienceLine,
councilProposalFor,
councilRoom,
councilVote,
craftRecipe,
explainNow,
goOnOuting,
logMoney,
moneyDays,
recipeKnown,
sleepQuote,
askAround,
storyExportText,
visibleConnections,
wardenCardText,
} from "./game/round24";
import { feedbackExportText } from "./game/round26";

type Act = (r: { state: GameState; note: string }) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";

export function Panel({
  title,
  children,
  when = true,
}: {
  title: string;
  children: ReactNode;
  /** Round thirty-five: sub-shelf gating — a panel whose shelf
   *  section is not selected renders nothing at all. */
  when?: boolean;
}) {
  if (!when) return null;
  return (
    <section
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
      aria-label={title}
    >
      <h3 className="font-display text-[13px] font-bold tracking-widest uppercase">
        {title}
      </h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/** Round thirty-five — the sub-shelf bar. Every shelf (tab) in the
 *  game carries one of these at its top: labeled sections, one
 *  shown at a time, so no shelf is ever one long scroll. Counts and
 *  badges ride in the labels the caller composes. */
export function SubNav({
  label,
  tabs,
  value,
  onChange,
  span = false,
}: {
  label: string;
  tabs: readonly (readonly [string, string])[];
  value: string;
  onChange: (id: string) => void;
  /** Inside the two-column panel grid, the bar spans both columns. */
  span?: boolean;
}) {
  return (
    <div
      className={`flex flex-wrap gap-1.5 ${span ? "lg:col-span-2" : ""}`}
      role="tablist"
      aria-label={label}
    >
      {tabs.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={value === id ? btnAccent : btn}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function downloadText(filename: string, text: string) {
  try {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    /* downloads blocked — the text is still on screen to copy */
  }
}

// ================= What's happening (24.2) =================

export function WhatsHappening({ state }: { state: GameState }) {
  const [open, setOpen] = useState(true);
  const ex = explainNow(state);
  return (
    <section
      className="mt-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4"
      aria-label="What's happening, in plain words"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="font-display flex min-h-8 w-full items-center justify-between text-left text-[11px] font-bold tracking-[0.25em] text-[var(--accent)] uppercase"
      >
        <span>🧭 What's happening — in plain words</span>
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-2 text-sm leading-relaxed">
          <p>{ex.where}</p>
          <p>{ex.happening}</p>
          <p className="text-[var(--dim)]">{ex.why}</p>
          <ul className="list-disc space-y-1 pl-5">
            {ex.means.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          <p className="border-l-2 border-[var(--border)] pl-3 text-[13px] text-[var(--dim)] italic">
            Around you: {ambienceLine(state)}
          </p>
          <p className="text-[13px] text-[var(--dim)]">
            Nobody in this city starts as your friend or your enemy. Every
            standing you see was earned by something you did — and the
            outcome of every action names who felt it, and why.
          </p>
        </div>
      )}
    </section>
  );
}

// ================= Sleep (24.7) =================

export function SleepPanel({
  state,
  onSleep,
}: {
  state: GameState;
  onSleep: (spotId: string) => void;
}) {
  return (
    <Panel title="🌙 Sleep — lay your head down">
      <p className="text-sm leading-relaxed">
        Sleep ends the day honestly: the clock runs to dawn, the world
        keeps its appointments, and you wake with what the place you
        chose gives you. Fatigue right now:{" "}
        <strong>{Math.round(state.fatigue)}/100</strong>
        {state.r24.lastSleepSpot
          ? ` · Last night: ${SLEEP_SPOTS.find((x) => x.id === state.r24.lastSleepSpot)?.name ?? state.r24.lastSleepSpot}, day ${state.r24.lastSleepDay}.`
          : ""}
      </p>
      <div className="mt-3 space-y-2.5">
        {SLEEP_SPOTS.map((spot) => {
          const q = sleepQuote(state, spot.id);
          return (
            <div
              key={spot.id}
              className="rounded-lg bg-[var(--surface-alt)] px-3 py-2.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">
                  {spot.name}{" "}
                  <span className="font-normal text-[var(--dim)]">
                    — {spot.where}
                  </span>
                </p>
                <span className="font-display text-[10px] font-bold tracking-widest uppercase">
                  Sleep: {q.quality}
                  {q.cost > 0 ? ` · ${q.cost} gold` : " · free"}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                {spot.detail}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed">{q.riskLine}</p>
              {q.available ? (
                <button
                  type="button"
                  onClick={() => onSleep(spot.id)}
                  className={`${btnAccent} mt-2`}
                  aria-label={`Sleep: ${spot.name}`}
                >
                  Sleep here until dawn
                </button>
              ) : (
                <p className="mt-2 text-[13px] leading-relaxed text-[var(--danger)]">
                  {q.reason}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ================= Ask around (25.2) =================

export function AdvisorPanel({ state }: { state: GameState }) {
  const tips = askAround(state);
  return (
    <Panel title="🧭 Ask around — what would the harbor do?">
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        Three sensible next moves, read off your actual situation —
        deadlines, body, purse, and people. Advice, not orders.
      </p>
      <ol className="mt-2 space-y-2">
        {tips.map((t, i) => (
          <li key={i} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
            <p className="text-sm font-semibold">
              {i + 1}. {t.move}
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
              {t.why}
            </p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

// ================= The district map (25.1) =================

export function DistrictMapPanel({
  state,
  onTravel,
  positions,
}: {
  state: GameState;
  onTravel: (districtId: string) => void;
  /** MP: warden name -> district id, for crew positions. */
  positions?: Record<string, string>;
}) {
  return (
    <Panel title="🗺 Vesskar — the map">
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        Five districts. Tap one to cross the city — the trip takes a
        phase of the day, and the road sometimes has an opinion.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {DISTRICTS.map((d) => {
          const here = state.district === d.id;
          const crewHere = positions
            ? Object.entries(positions)
                .filter(([, dist]) => dist === d.id)
                .map(([name]) => name)
            : [];
          return (
            <button
              key={d.id}
              type="button"
              disabled={here}
              onClick={() => onTravel(d.id)}
              aria-label={
                here
                  ? `${d.name} — you are here`
                  : `Travel to ${d.name}`
              }
              className={`rounded-lg border px-3 py-2.5 text-left disabled:opacity-100 ${
                here
                  ? "border-[var(--accent)] bg-[var(--surface-alt)]"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <span className="block text-sm font-semibold">{d.name}</span>
              <span className="mt-0.5 block text-[12px] leading-snug text-[var(--dim)]">
                {d.priceNote}
              </span>
              <span className="mt-0.5 block text-[12px] leading-snug text-[var(--dim)]">
                {d.dangerNote}
              </span>
              {here && (
                <span className="font-display mt-1 block text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
                  📍 You are here
                </span>
              )}
              {crewHere.length > 0 && (
                <span className="mt-1 block text-[12px] leading-snug">
                  Crew here: {crewHere.join(", ")}
                </span>
              )}
              {!here && (
                <span className="font-display mt-1 block text-[10px] font-semibold tracking-widest text-[var(--dim)] uppercase">
                  Tap to travel
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

// ================= The money ledger (25.5) =================

export function MoneyPanel({ state }: { state: GameState }) {
  const days = moneyDays(state);
  return (
    <Panel title="🧾 The money ledger — where the gold goes">
      <p className="text-sm leading-relaxed">
        Lifetime book: <strong>{state.stats.goldEarned}</strong> gold
        earned, <strong>{state.stats.goldSpent}</strong> spent,{" "}
        <strong>{state.gold}</strong> in your purse
        {state.bank.savings > 0
          ? `, ${Math.round(state.bank.savings)} banked`
          : ""}
        {state.bank.loan > 0
          ? `, ${Math.round(state.bank.loan)} owed to the counting-house`
          : ""}
        .
      </p>
      {days.length === 0 ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          The day-by-day book starts now: work, trades, gambles, bank
          movements, sleep, and council coin are written here as they
          happen, by kind.
        </p>
      ) : (
        <div className="mt-2 space-y-3">
          {days.map((d) => (
            <div key={d.day}>
              <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                Day {d.day} — in {d.inTotal} · out {d.outTotal} · net{" "}
                {d.inTotal - d.outTotal >= 0
                  ? `+${d.inTotal - d.outTotal}`
                  : d.inTotal - d.outTotal}
              </p>
              <ul className="mt-1 space-y-0.5">
                {d.byCat.map((c) => (
                  <li
                    key={c.cat}
                    className="flex justify-between gap-3 text-[13px]"
                  >
                    <span className="text-[var(--dim)]">{c.cat}</span>
                    <span className="font-semibold">
                      {c.amt > 0 ? `+${c.amt}` : c.amt} gold
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ================= The crafting bench (25.11) =================

export function CraftingPanel({
  state,
  act,
}: {
  state: GameState;
  act: Act;
}) {
  return (
    <Panel title="🛠 The crafting bench — make it yourself">
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        Goods combined by your own hands. A recipe shows itself once
        you're holding everything it takes — or once you've made it
        before. Made things work like bought things: use them, gift
        them, pawn them.
      </p>
      <div className="mt-2 space-y-2.5">
        {RECIPES.map((r) => {
          const known = recipeKnown(state, r);
          const gives = ITEMS.find((i) => i.id === r.gives);
          if (!known)
            return (
              <div
                key={r.id}
                className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
              >
                <p className="text-sm font-semibold text-[var(--dim)]">
                  Something can be made here…
                </p>
                <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                  Gather more kinds of harbor goods. When you're holding
                  everything a recipe takes, its shape comes clear.
                </p>
              </div>
            );
          const canMake = r.needs.every(
            (n) => (state.inventory[n.itemId] ?? 0) >= n.qty,
          );
          return (
            <div
              key={r.id}
              className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
            >
              <p className="text-sm font-semibold">
                {r.name} → {gives?.name ?? r.gives}
              </p>
              <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                Needs:{" "}
                {r.needs
                  .map((n) => {
                    const item = ITEMS.find((i) => i.id === n.itemId);
                    return `${n.qty} × ${item?.name ?? n.itemId} (you hold ${state.inventory[n.itemId] ?? 0})`;
                  })
                  .join(", ")}
                . {r.detail}
              </p>
              <button
                type="button"
                disabled={!canMake}
                onClick={() => act(craftRecipe(state, r.id))}
                className={`${btnAccent} mt-2`}
                aria-label={`Craft: ${r.name}`}
              >
                Make it
              </button>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ================= The faction council (25.14) =================

export function CouncilPanel({
  state,
  act,
}: {
  state: GameState;
  act: Act;
}) {
  const room = councilRoom(state);
  const proposal = councilProposalFor(state);
  const sat = state.r24.councilDay >= state.day;
  return (
    <Panel title="🏛 The council — your crew, in session">
      {room.length === 0 ? (
        <p className="text-sm leading-relaxed">
          A council needs a crew. Right now the room would be you and
          the chairs. Swear an ally, recruit clan, or hold turf — then
          your people sit, propose, and vote like any shared-world crew,
          and the outcomes land the same way.
        </p>
      ) : (
        <>
          <p className="text-sm leading-relaxed">
            In the room:{" "}
            {room
              .map((id) => CAST.find((c) => c.id === id)?.name ?? id)
              .join(", ")}
            . The room's mood — their loyalty and regard, averaged —
            decides. Your voice weighs; it does not rule.
          </p>
          {sat ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
              The council has sat today. Tomorrow the table is set again.
            </p>
          ) : (
            <div className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2.5">
              <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                On the table today
              </p>
              <p className="mt-1 text-sm font-semibold">{proposal.title}</p>
              <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                {proposal.detail}
                {proposal.cost > 0
                  ? ` Costs ${proposal.cost} gold from your purse.`
                  : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => act(councilVote(state, proposal.id, true))}
                  className={btnAccent}
                  aria-label={`Speak for the motion: ${proposal.title}`}
                >
                  Speak for it
                </button>
                <button
                  type="button"
                  onClick={() => act(councilVote(state, proposal.id, false))}
                  className={btn}
                  aria-label={`Speak against the motion: ${proposal.title}`}
                >
                  Speak against it
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

// ================= Date outings (25.13) =================

export function OutingsPanel({
  state,
  act,
}: {
  state: GameState;
  act: Act;
}) {
  const people = CAST.filter((c) => {
    if (state.dead.includes(c.id)) return false;
    if (c.id === "pip" || c.id === "tammas" || c.id === "cassian") return false;
    if (state.partnerId === c.id) return true;
    return (state.relationships[c.id] ?? 0) >= 30;
  });
  return (
    <Panel title="🌹 Take them out — real evenings">
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        Not generic time: a specific evening, with a price, answered by
        the person's own nature. What lands for a ferryman sinks for a
        factor — the note after tells you which, and why. Once per
        person per day.
      </p>
      {people.length === 0 ? (
        <p className="mt-2 text-sm leading-relaxed">
          Nobody's regard stands at 30 yet — evenings are earned before
          they're spent. Talk to people first; the harbor's hearts open
          in order.
        </p>
      ) : (
        <div className="mt-2 space-y-3">
          {people.map((npc) => (
            <div
              key={npc.id}
              className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
            >
              <p className="text-sm font-semibold">
                {npc.name}
                {state.partnerId === npc.id ? " — your partner" : ""}{" "}
                <span className="font-normal text-[var(--dim)]">
                  ({npc.role})
                </span>
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {OUTINGS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    disabled={state.gold < o.cost}
                    onClick={() => act(goOnOuting(state, npc.id, o.id))}
                    className={btn}
                    aria-label={`${o.name} with ${npc.name}${o.cost ? ` — ${o.cost} gold` : ""}`}
                  >
                    {o.name}
                    {o.cost > 0 ? ` · ${o.cost}g` : ""}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ================= The harbor dog, deepened (25.20) =================

export function DogPanel({
  state,
  act,
  actState,
}: {
  state: GameState;
  act: Act;
  actState: (s: GameState) => void;
}) {
  const [nameDraft, setNameDraft] = useState(state.r12.petName);
  if (!state.r12.petKind) {
    return (
      <Panel title="🐕 The harbor dog">
        <p className="text-sm leading-relaxed">
          No animal keeps your hearth yet. The Harbor Life panel (The
          wider city) holds the adoption — a dog there is a ward that
          loves you, and from here you can name it, feed it, and take
          it with you into the streets.
        </p>
      </Panel>
    );
  }
  const kind = state.r12.petKind;
  const name = state.r12.petName || (kind === "dog" ? "Biscuit" : "Ledger");
  const loyalty = Math.round(state.r12.petLoyalty);
  const fedToday = state.r24.dogFedDay >= state.day;
  return (
    <Panel title={`🐕 ${name} — your ${kind}`}>
      <p className="text-sm leading-relaxed">
        Loyalty <strong>{loyalty}/100</strong>
        {loyalty >= 70
          ? " — glued to your heel and proud of it."
          : loyalty >= 35
            ? " — fond, and keeping its own counsel, the way animals do."
            : " — thin. A neglected animal starts making other plans."}{" "}
        {state.r24.dogWith
          ? `${name} walks with you: a nose for trouble — pickpockets and ambushes get announced, sometimes in time.`
          : `${name} keeps the hearth: a barking ward on your door, and raiders think twice.`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={fedToday || state.gold < 2}
          onClick={() => {
            const applied = applyEffects(state, { gold: -2 });
            act({
              state: logMoney(
                {
                  ...applied.state,
                  r12: {
                    ...applied.state.r12,
                    petLoyalty: Math.min(100, applied.state.r12.petLoyalty + 8),
                  },
                  r24: { ...applied.state.r24, dogFedDay: state.day },
                },
                "Other",
                -2,
              ),
              note: fedToday
                ? `${name} has eaten today.`
                : `You feed ${name} properly — not scraps, a meal — and the meal is received the way animals receive certainties: completely. Loyalty rises, and so does the quality of the watch kept over you.`,
            });
          }}
          className={btn}
          aria-label={`Feed ${name} — 2 gold`}
        >
          {fedToday ? `Fed today` : `Feed ${name} · 2g`}
        </button>
        <button
          type="button"
          onClick={() =>
            actState({
              ...state,
              r24: { ...state.r24, dogWith: !state.r24.dogWith },
            })
          }
          className={btn}
          aria-pressed={state.r24.dogWith}
          aria-label={
            state.r24.dogWith
              ? `${name} stays at the hearth`
              : `Take ${name} with you`
          }
        >
          {state.r24.dogWith ? "Leave at the hearth" : "Take with you"}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label
          htmlFor="dog-name"
          className="text-[13px] font-semibold"
        >
          Name
        </label>
        <input
          id="dog-name"
          value={nameDraft}
          onChange={(e) => setNameDraft(e.target.value)}
          maxLength={30}
          className="min-h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={!nameDraft.trim() || nameDraft.trim() === name}
          onClick={() =>
            act({
              state: {
                ...state,
                r12: { ...state.r12, petName: nameDraft.trim().slice(0, 30) },
              },
              note: `${nameDraft.trim().slice(0, 30)} it is. The ${kind} answers to it within the day — animals learn their names the way the harbor learns yours: by what follows when it's called.`,
            })
          }
          className={btn}
          aria-label="Save the new name"
        >
          Rename
        </button>
      </div>
    </Panel>
  );
}

// ================= Records, grouped (24.9 + 25.16 + 25.8 + 25.9) =================

const GUIDE: { title: string; text: string }[] = [
  {
    title: "What a Warden is",
    text: "You hold the Warden's seal: part judge, part keeper of the harbor's peace. You can rule on disputes, walk any district, and be heard in any house — and every house is watching what you do with that. The seal opens doors. It does not make anyone love you, fear you, or obey you. That part is earned, choice by choice.",
  },
  {
    title: "The Watch, and watchmen",
    text: "The Watch is Vesskar's police: watchmen walk the districts, keep the wanted book (your heat), make arrests, and bring the accused before a judge. It is not clean and it is not rotten — it is people, some honest, some bought, all tired. You can bribe it, join it, fight it, or stay beneath its notice.",
  },
  {
    title: "The Pale Ledger and the Karma Census",
    text: "The Pale Ledger is the syndicate that owns the city's debts — the closest thing Vesskar has to a government of money. The Karma Census is the Registry that scores every soul's deeds. Whoever holds the score holds the city; that is the quiet war under everything you do.",
  },
  {
    title: "Heat, trials, and the Salt Cells",
    text: "Heat is the Watch's memory of your crimes. At 65 it can arrest you at any hour. Trials are judged by a named judge who weighs your reputation, your karma, your record, and your plea. Convictions mean fines or days in the Salt Cells, where the world keeps turning without you — and bail, schemes, and escape are all real doors.",
  },
  {
    title: "Friend, foe, and everything between",
    text: "Nobody starts as your friend or your enemy — every character begins undecided, and your choices move them. Regard, loyalty, respect, and dread are separate ledgers, and the outcome of every action tells you who moved and why. Allies are sworn at high regard; foes can be bound at deep hatred. Both can leave. Both can betray.",
  },
  {
    title: "Days, phases, and sleep",
    text: "Each day has four phases — dawn, day, dusk, night — and your choices advance the clock. Fatigue builds as you act and blunts everything you gain. Sleep (Warden & home shelf) ends the day at a place of your choosing: your room, your family's home, your crew's base, a paid room, or rough — each with its own safety, comfort, and dawn.",
  },
];

export function ReferencePanel({
  state,
  endingsFound,
}: {
  state: GameState;
  endingsFound: string[];
}) {
  const [tab, setTab] = useState<"guide" | "endings" | "word" | "web">("guide");
  const name = state.wardenName;
  const aboutYou = state.news.filter(
    (n) =>
      n.subject === "warden" ||
      (name && n.headline.includes(name)) ||
      n.headline.includes("Warden"),
  );
  const pressAbout = state.r20.pressBook;
  const connections = visibleConnections(state);
  const tabs = [
    ["guide", "How Vesskar works"],
    ["endings", `Endings found · ${endingsFound.length}`],
    ["word", "The word about you"],
    ["web", "Who knows whom"],
  ] as const;
  return (
    <Panel title="📚 Reference — the grouped shelf">
      <div
        className="flex flex-wrap gap-1.5"
        role="tablist"
        aria-label="Reference sections"
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase ${
              tab === id
                ? "bg-[var(--accent)] text-[#101216]"
                : "border border-[var(--border)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "guide" && (
        <div className="mt-3 space-y-3">
          {GUIDE.map((g) => (
            <div key={g.title}>
              <p className="text-sm font-semibold">{g.title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                {g.text}
              </p>
            </div>
          ))}
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            The full Help — every screen, every button, the three
            stories, the goals — lives under Help in the header, and the
            Codex keeps every person's story in the depth you've earned.
          </p>
        </div>
      )}
      {tab === "endings" && (
        <ul className="mt-3 space-y-2">
          {REGULAR_ENDINGS.map((e) => {
            const found = endingsFound.includes(e.id);
            return (
              <li
                key={e.id}
                className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
              >
                <p className="text-sm font-semibold">
                  {found ? "✓ " : ""}
                  {e.title}{" "}
                  <span className="font-normal text-[var(--dim)]">
                    — {e.epithet}
                  </span>
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                  {found
                    ? e.galleryText
                    : "Not found yet. Endings are earned by the life, not picked from a list."}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {tab === "word" && (
        <div className="mt-3 space-y-2">
          {aboutYou.length === 0 && pressAbout.length === 0 ? (
            <p className="text-sm leading-relaxed text-[var(--dim)]">
              The papers have not written you up yet, and the dock-talk
              hasn't settled on a version of you. That changes the first
              time you do something worth printing — for better or worse,
              usually both in the same week.
            </p>
          ) : (
            <>
              {[...pressAbout].reverse().slice(0, 8).map((n, i) => (
                <div key={`p${i}`} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                  <p className="text-sm font-semibold">{n.headline}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                    Day {n.day}
                    {n.byline ? ` · ${n.byline}` : ""} — {n.body}
                  </p>
                </div>
              ))}
              {[...aboutYou].reverse().slice(0, 6).map((n, i) => (
                <div key={`n${i}`} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                  <p className="text-sm font-semibold">{n.headline}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                    Day {n.day} — {n.body}
                  </p>
                </div>
              ))}
            </>
          )}
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Rumors print dashed in the Live News panel and are named as
            rumors; verified stories carry a reporter's byline. The
            harbor believes both, at different speeds.
          </p>
        </div>
      )}
      {tab === "web" && (
        <div className="mt-3 space-y-2">
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            How the cast connects to each other — blood, work, debt, and
            grudges that have nothing to do with you, until they do.
          </p>
          {connections.map((c, i) => {
            const a = CAST.find((x) => x.id === c.a);
            const b = CAST.find((x) => x.id === c.b);
            const deadNote =
              state.dead.includes(c.a) || state.dead.includes(c.b)
                ? " One of them is gone now; the connection is a memory the survivor carries."
                : "";
            return (
              <div key={i} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                <p className="text-sm font-semibold">
                  {a?.name ?? c.a} ↔ {b?.name ?? c.b}{" "}
                  <span className="font-normal text-[var(--dim)]">
                    · {c.kind}
                  </span>
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                  {c.note}
                  {deadNote}
                </p>
              </div>
            );
          })}
          {state.children.length > 0 && (
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              Your own line joins the web in the Family panel and the
              Codex tree — children, partners, and the harbor's families
              growing alongside yours.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

// ================= The Warden card & story export (25.8 / 25.9) =================

export function WardenCardPanel({ state }: { state: GameState }) {
  const cls = displayClass(state);
  const road =
    state.path === "good"
      ? "The good road"
      : state.path === "evil"
        ? "The dark road"
        : state.path === "neutral"
          ? "The middle road"
          : "No road declared";
  const card = wardenCardText(
    state,
    cls?.name ?? "Warden of Vesskar",
    state.titleId ? (titleById(state.titleId)?.style ?? "") : "",
    road,
  );
  const story = storyExportText(state, cls?.name ?? "Warden of Vesskar");
  const [copied, setCopied] = useState(false);
  return (
    <Panel title="🪪 Your Warden card — and your story">
      <pre className="overflow-x-auto rounded-lg bg-[var(--surface-alt)] px-3 py-2 font-mono text-[12px] leading-relaxed whitespace-pre-wrap">
        {card}
      </pre>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            try {
              void navigator.clipboard?.writeText(card);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
          className={btn}
          aria-label="Copy the Warden card as text"
        >
          {copied ? "Copied ✓" : "Copy the card"}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadText(
              `warden-${(state.wardenName || "unnamed").toLowerCase().replace(/\s+/g, "-")}-card.txt`,
              card,
            )
          }
          className={btn}
          aria-label="Download the Warden card as a text file"
        >
          Download the card
        </button>
        <button
          type="button"
          onClick={() =>
            downloadText(
              `warden-${(state.wardenName || "unnamed").toLowerCase().replace(/\s+/g, "-")}-story.txt`,
              story + feedbackExportText(),
            )
          }
          className={btnAccent}
          aria-label="Download your whole story so far as a text document"
        >
          📖 Download your story so far
        </button>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
        The card is built for posting — name, path, road, standing, the
        roll. The story download is the whole life: every decision in
        the chronicle, the memorial roll, the line, and pages from your
        journal, as one readable document.
      </p>
    </Panel>
  );
}
