// Round fifteen panels: EVERYDAY VESSKAR and THE WARDEN'S CRAFT.
// The life between the decisions — meals, baths, taverns, hobbies,
// temple days, schooling, permits, furnishings, a boat, a cat — and
// the grown-up class book: life skills, evolutions, synergies, and
// the one re-teaching.

import { useState, type ReactNode } from "react";
import type { GameState } from "./game/types";
import {
ENTERTAINMENTS,
EVOLUTIONS,
FURNISHINGS,
HOBBIES,
LIFE_SKILLS,
MEALS,
MINOR_ILLS,
PERMITS,
activeSynergies,
adoptCat,
attendEntertainment,
batheAndBarber,
buyBoatOrCart,
buyFurnishing,
buyLifeSkill,
buyPermit,
confession,
eatMeal,
evolutionEligible,
evolve,
laundryAndMend,
listenAtHubs,
paySchooling,
practiceHobby,
respec,
seasonOf,
takeUpHobby,
tavernNight,
templeCharity,
treatIllness,
type R15Result,
} from "./game/round15";

type Act = (r: R15Result) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";

function Section({ title, badge, children }: { title: string; badge?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]" aria-label={title}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="font-display flex min-h-11 w-full items-center justify-between px-3.5 py-2.5 text-left text-[13px] font-bold tracking-widest uppercase"
      >
        <span>
          {title}
          {badge ? ` · ${badge}` : ""}
        </span>
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      {open && <div className="border-t border-[var(--border)] px-3.5 py-3">{children}</div>}
    </section>
  );
}

function EverydaySection({ state, act }: { state: GameState; act: Act }) {
  const r = state.r15;
  const season = seasonOf(state.day);
  const ill = r.ill ? MINOR_ILLS[r.ill] : undefined;
  const moodWord = r.mood >= 50 ? "in rare good spirits" : r.mood >= 10 ? "steady" : r.mood >= -30 ? "worn thin" : r.mood >= -60 ? "low" : "at the floor";
  return (
    <Section title="Everyday Vesskar — the life between decisions" badge={season.name}>
      <p className="text-sm leading-relaxed">
        Mood <strong>{moodWord}</strong> ({Math.round(r.mood)}) · Hunger {Math.round(r.hunger)}/100 · Appearance{" "}
        {Math.round(r.appearance)}/100 · {season.name} over the harbor
        {ill ? ` · carrying ${ill.name} (${r.illDays} dawns left)` : ""}
        {r.drunk > 0 ? " · still drunk from last night" : ""}.
        The small print of a life: it bends prices, tempers, first impressions,
        and the weight of every room — quietly, daily, and for real.
      </p>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">The table</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {MEALS.map((m) => (
          <button key={m.id} type="button" title={m.detail} disabled={state.gold < m.gold} onClick={() => act(eatMeal(state, m.id))} className={btn}>
            {m.name} — {m.gold}g
          </button>
        ))}
      </div>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">The body, kept</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button type="button" disabled={state.gold < 3 || r.lastBathDay === state.day} onClick={() => act(batheAndBarber(state))} className={btn}>
          Baths & barber — 3g
        </button>
        <button type="button" disabled={state.gold < 2} onClick={() => act(laundryAndMend(state))} className={btn}>
          Laundry & mending — 2g
        </button>
        {ill && (
          <>
            <button type="button" disabled={state.gold < 5} onClick={() => act(treatIllness(state, "apothecary"))} className={btnAccent}>
              Ines' remedy for {ill.name} — 5g
            </button>
            <button type="button" onClick={() => act(treatIllness(state, "tough"))} className={btn}>
              Tough it out
            </button>
          </>
        )}
      </div>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">The evening</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button type="button" disabled={state.gold < 4} onClick={() => act(tavernNight(state))} className={btn}>
          A night at the Gull — 4g
        </button>
        {ENTERTAINMENTS.map((e) => (
          <button key={e.id} type="button" title={e.detail} disabled={state.gold < e.gold} onClick={() => act(attendEntertainment(state, e.id))} className={btn}>
            {e.name} — {e.gold}g
          </button>
        ))}
        <button type="button" disabled={r.gossipDay === state.day} onClick={() => act(listenAtHubs(state))} className={btn}>
          Listen at the hubs — baths, steps, porch
        </button>
      </div>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">Hobbies</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {HOBBIES.map((h) =>
          r.hobbies.includes(h.id) ? (
            <button key={h.id} type="button" title={h.detail} onClick={() => act(practiceHobby(state, h.id))} className={btn}>
              Practice: {h.name}
            </button>
          ) : (
            <button key={h.id} type="button" title={h.detail} disabled={state.gold < h.gold} onClick={() => act(takeUpHobby(state, h.id))} className={btn}>
              Take up: {h.name} — {h.gold}g
            </button>
          ),
        )}
      </div>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">Temple days & the household</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button type="button" disabled={r.charityDay === state.day} onClick={() => act(templeCharity(state))} className={btn}>
          A day of temple charity
        </button>
        <button type="button" disabled={r.confessionDay === state.day} onClick={() => act(confession(state))} className={btn}>
          Confession
        </button>
        <button type="button" onClick={() => act(paySchooling(state))} className={btn}>
          Pay the children's schooling
        </button>
        {!r.cat && (
          <button type="button" onClick={() => act(adoptCat(state))} className={btn}>
            Let the stray cat move in
          </button>
        )}
      </div>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">Paper, comfort & getting around</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {PERMITS.filter((p) => !r.permits.includes(p.id)).map((p) => (
          <button key={p.id} type="button" title={p.detail} disabled={state.gold < p.gold} onClick={() => act(buyPermit(state, p.id))} className={btn}>
            {p.name} — {p.gold}g
          </button>
        ))}
        {FURNISHINGS.filter((f) => !r.furnishings.includes(f.id)).map((f) => (
          <button key={f.id} type="button" title={f.detail} disabled={state.gold < f.gold || state.base.level === 0} onClick={() => act(buyFurnishing(state, f.id))} className={btn}>
            {f.name} — {f.gold}g
          </button>
        ))}
        {!r.boat && (
          <button type="button" disabled={state.gold < 80} onClick={() => act(buyBoatOrCart(state, "boat"))} className={btn}>
            Buy a boat — 80g
          </button>
        )}
        {!r.cart && (
          <button type="button" disabled={state.gold < 45} onClick={() => act(buyBoatOrCart(state, "cart"))} className={btn}>
            Buy a cart & mule — 45g
          </button>
        )}
      </div>
      {(r.permits.length > 0 || r.furnishings.length > 0 || r.boat || r.cart || r.cat) && (
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
          Held & housed: {[
            ...r.permits.map((p) => PERMITS.find((x) => x.id === p)?.name ?? p),
            ...r.furnishings.map((f) => FURNISHINGS.find((x) => x.id === f)?.name ?? f),
            ...(r.boat ? ["your boat"] : []),
            ...(r.cart ? ["your cart & mule"] : []),
            ...(r.cat ? ["the base cat"] : []),
          ].join(" · ")}.
        </p>
      )}
    </Section>
  );
}

function CraftSection({ state, act }: { state: GameState; act: Act }) {
  const r = state.r15;
  const eligible = evolutionEligible(state);
  const current = EVOLUTIONS.find((e) => e.id === r.evolution);
  const synergies = activeSynergies(state);
  return (
    <Section title="The Warden's craft — life skills, evolutions, synergies" badge={current ? current.name : undefined}>
      <p className="text-sm leading-relaxed">
        The class trees made you formidable. This is the rest of the book: the
        life branch open to every class, the evolution a long life earns, the
        named synergies where crafts meet — and the one re-teaching, for the
        build that became a sentence. Skill points: <strong>{state.skillPoints}</strong>.
      </p>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">The life branch — 1 point each</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {LIFE_SKILLS.map((ls) => (
          <button
            key={ls.id}
            type="button"
            title={ls.detail}
            disabled={r.lifeSkills.includes(ls.id) || state.skillPoints < 1}
            onClick={() => act(buyLifeSkill(state, ls.id))}
            className={btn}
          >
            {r.lifeSkills.includes(ls.id) ? `✓ ${ls.name}` : ls.name}
          </button>
        ))}
      </div>
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">Evolution — a long life, mastered</h3>
      {current ? (
        <p className="mt-1.5 text-sm leading-relaxed">
          <strong>{current.name}.</strong> {current.detail} {current.capstone}
        </p>
      ) : eligible.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {eligible.map((e) => (
            <button key={e.id} type="button" title={`${e.detail} ${e.capstone}`} onClick={() => act(evolve(state, e.id))} className={btnAccent}>
              Evolve: {e.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
          Not yet earned: evolution asks 60+ decisions and two tier-3 skills.
          The harbor promotes slowly, and means it.
        </p>
      )}
      {synergies.length > 0 && (
        <>
          <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">Synergies riding with you</h3>
          <ul className="mt-1.5 space-y-1">
            {synergies.map((x) => (
              <li key={x.id} className="text-[13px] leading-relaxed">
                <strong>{x.name}</strong> — <span className="text-[var(--dim)]">{x.text}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="font-display mt-3 text-xs font-semibold tracking-widest uppercase">The re-teaching — once per life</h3>
      <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
        The Temple and the market can unmake a build: every learned skill and
        life skill returns as points, for 60 gold and a public −3 reputation.
        Forge-born starting skills stay. There is no second unmaking.
      </p>
      <div className="mt-1.5">
        <button type="button" disabled={r.respecUsed || state.gold < 60} onClick={() => act(respec(state))} className={btn}>
          {r.respecUsed ? "The re-teaching is spent" : "Undergo the re-teaching — 60g"}
        </button>
      </div>
    </Section>
  );
}

export function Round15Panels({ state, act }: { state: GameState; act: Act }): ReactNode {
  return (
    <>
      <EverydaySection state={state} act={act} />
      <CraftSection state={state} act={act} />
    </>
  );
}
