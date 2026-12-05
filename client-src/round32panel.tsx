// Round thirty-two — Hunger & Hearth, on the Warden shelf beside
// Sleep and the harbor dog: the band and its printed price, the
// larder with its freshness clock, eating and feeding, the
// searchable city with its odds printed before anyone commits,
// the one companion and their felt stance, and Wick's slow road
// in. The travel-encounter card renders at the top of the game
// screen, where interruptions live; the Iron summary renders on
// the death screen, before the heir's handoff.

import { useState } from "react";
import type { GameState } from "./game/types";
import { Panel } from "./round24panel";
import { DISTRICTS, districtById, itemById } from "./game/systems";
import {
FOOD_ITEMS,
HUNGER_BANDS,
bestFoodId,
carriedFood,
companionFeeling,
dismissCompanion,
eatFood,
feedCompanion,
foodDaysLeft,
hungerBand,
hungerPenaltyPct,
quickEat,
recruitDog,
recruitKid,
resolveTravelChoice,
searchSpot,
shareWithKid,
spotFresh,
spotRisks,
spotsForDistrict,
travelEncounterById,
} from "./game/round32";

type Act = (r: { state: GameState; note: string }) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";
const btnGood =
  "font-display min-h-9 rounded-lg bg-[var(--good)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase disabled:opacity-40";

function Bar({ value, tone, label }: { value: number; tone: string; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-alt)]" role="img" aria-label={label}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: tone }} />
    </div>
  );
}

function spoilText(state: GameState, itemId: string): string {
  const left = foodDaysLeft(state, itemId);
  if (!Number.isFinite(left)) return "keeps indefinitely";
  if (left <= 0) return "spoils at dawn — eat it today";
  if (left === 1) return "keeps 1 more dawn";
  return `keeps ${left} more dawns`;
}

export function HungerMeterRow({ state }: { state: GameState }) {
  const band = hungerBand(state);
  const pct = hungerPenaltyPct(state);
  return (
    <div className="flex min-w-36 flex-1 items-center gap-3">
      <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
        Hunger
      </span>
      <div className="flex-1">
        <Bar
          value={state.r15.hunger}
          tone={band.id === "starving" || band.id === "ravenous" ? "var(--danger)" : band.id === "hungry" ? "var(--accent)" : "var(--good)"}
          label={`Hunger ${Math.round(state.r15.hunger)} of 100 — ${band.name}`}
        />
      </div>
      <span
        className="text-sm font-semibold"
        style={{ color: band.id === "starving" ? "var(--danger)" : undefined }}
      >
        {band.name}
        {pct > 0 ? ` · −${pct}% on hard rolls` : ""}
      </span>
    </div>
  );
}

export function HearthPanel({
  run,
  act,
  actTimed,
}: {
  run: GameState;
  act: Act;
  actTimed: Act;
}) {
  const band = hungerBand(run);
  const pct = hungerPenaltyPct(run);
  const food = carriedFood(run);
  const best = bestFoodId(run);
  const comp = run.r32.companion;
  const here = spotsForDistrict(run.district);
  const [feedPick, setFeedPick] = useState<string>("");
  const [sharePick, setSharePick] = useState<string>("");
  const feedId = feedPick && (run.inventory[feedPick] ?? 0) > 0 ? feedPick : best ?? "";
  const shareId = sharePick && (run.inventory[sharePick] ?? 0) > 0 ? sharePick : best ?? "";

  return (
    <Panel title="🍲 Hunger & hearth — the table, the road, the one who walks with you">
      {/* ---- Needs ---- */}
      <div>
        <div className="flex items-center gap-3">
          <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">Hunger</span>
          <div className="flex-1">
            <Bar value={run.r15.hunger} tone={band.id === "starving" || band.id === "ravenous" ? "var(--danger)" : band.id === "hungry" ? "var(--accent)" : "var(--good)"} label={`Hunger ${Math.round(run.r15.hunger)} of 100`} />
          </div>
          <span className="text-sm font-semibold">{Math.round(run.r15.hunger)} · {band.name}</span>
        </div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
          {band.text}{" "}
          {pct > 0
            ? <>Hunger charges <strong className="text-[var(--text)]">−{pct}%</strong> on the rolls it touches — scavenging finds, road talk, hard climbs — and the charge is printed on the roll line wherever it lands.</>
            : "No charge on your rolls while you stay fed."}{" "}
          Hunger builds as the day is spent and at every dawn. Sustained Starving takes health at dawn and can kill — into the same death and heir the harbor gives every Warden.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Hunger bands">
          {HUNGER_BANDS.map((b) => (
            <span
              key={b.id}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${b.id === band.id ? "border-[var(--accent)] text-[var(--text)]" : "border-[var(--border)] text-[var(--dim)]"}`}
            >
              {b.name}{b.penaltyPct > 0 ? ` −${b.penaltyPct}%` : ""}
            </span>
          ))}
        </div>
      </div>

      {/* ---- The larder ---- */}
      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <p className="font-display text-[11px] font-semibold tracking-widest uppercase">The larder — food you carry</p>
        {food.length === 0 ? (
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
            Empty. Kasper's stalls stock the harbor's food at dusk and night; every district's leavings can be searched for more; a tavern or shipping concern of your own stocks this shelf by itself.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {food.map(({ item, qty }) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                <div>
                  <p className="text-sm font-semibold">
                    {item.name} × {qty}{" "}
                    <span className="text-xs font-normal text-[var(--dim)]">
                      · {item.food?.tier} tier · answers {item.food?.fill} hunger{item.food && item.food.mood > 0 ? ` · mood +${item.food.mood}` : ""}
                    </span>
                  </p>
                  <p className={`text-xs ${foodDaysLeft(run, item.id) <= 1 ? "font-semibold text-[var(--danger)]" : "text-[var(--dim)]"}`}>
                    Freshness: {spoilText(run, item.id)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => act(eatFood(run, item.id))}
                  className={btnGood}
                  aria-label={`Eat ${item.name}`}
                >
                  Eat
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!best}
            onClick={() => act(quickEat(run))}
            className={btnAccent}
            aria-label="Quick-eat the best meal in your pack"
          >
            Quick-eat{best ? ` · ${itemById(best)?.name}` : ""}
          </button>
          <span className="self-center text-xs text-[var(--dim)]">
            The same quick-eat rides beside the Sleep panel — eat first, then rest; a starving body does not mend in its sleep.
          </span>
        </div>
      </div>

      {/* ---- Scavenging ---- */}
      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <p className="font-display text-[11px] font-semibold tracking-widest uppercase">
          Searching {districtById(run.district)?.name ?? "this district"} — one search costs one pace of the day
        </p>
        <ul className="mt-2 space-y-2">
          {here.map((spot) => {
            const risks = spotRisks(run, spot);
            const fresh = spotFresh(run, spot.id);
            return (
              <li key={spot.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                <p className="text-sm font-semibold">{spot.name}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{spot.text}</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                  The odds, before you commit: find <strong className="text-[var(--text)]">{risks.findPct}%</strong>
                  {risks.hungerPct > 0 ? <> (hunger's −{risks.hungerPct}% already charged)</> : ""} · injury{" "}
                  <strong className="text-[var(--text)]">{risks.injuryPct}%</strong> · Watch attention{" "}
                  <strong className="text-[var(--text)]">{risks.watchPct}%</strong> (+6 heat) · ambush{" "}
                  <strong className="text-[var(--text)]">{risks.ambushPct}%</strong>
                  {comp?.kind === "dog" && run.r24.dogWith ? " (halved by your dog's warning)" : ""} · a small detail{" "}
                  <strong className="text-[var(--text)]">{risks.detailPct}%</strong>
                </p>
                <button
                  type="button"
                  disabled={!fresh}
                  onClick={() => actTimed(searchSpot(run, spot.id))}
                  className={btn}
                  aria-label={`Search ${spot.name}`}
                >
                  {fresh ? "Search · 1 pace" : "Picked over — the dawn resets it"}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
          Every district keeps its own places: {DISTRICTS.map((d) => `${d.name} (${spotsForDistrict(d.id).map((x) => x.name).join("; ")})`).join(" · ")}. Storm tides wash more onto the flats; winter is leaner everywhere. Places reset at dawn.
        </p>
      </div>

      {/* ---- The companion ---- */}
      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <p className="font-display text-[11px] font-semibold tracking-widest uppercase">The companion — one slot, one heart</p>
        {comp ? (
          <div className="mt-2">
            <p className="text-sm leading-relaxed">
              <strong>{comp.name}</strong>{" "}
              <span className="text-[var(--dim)]">
                · {comp.kind === "dog" ? "the harbor dog, walking with you" : "the stair-kid of the Veil Steps, walking with you"} · since day {comp.metDay}
              </span>
            </p>
            <div className="mt-2 flex items-center gap-3">
              <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">Feels</span>
              <div className="flex-1">
                <Bar value={comp.stance + 100} tone="var(--accent)" label={`${comp.name}'s stance ${Math.round(comp.stance)}`} />
              </div>
              <span className="text-sm font-semibold">{companionFeeling(comp.stance)}</span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed italic text-[var(--dim)]">
              …because {comp.lastWhy}.
            </p>
            <div className="mt-2 flex items-center gap-3">
              <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">Their hunger</span>
              <div className="flex-1">
                <Bar value={comp.hunger} tone={comp.hunger >= 70 ? "var(--danger)" : comp.hunger >= 45 ? "var(--accent)" : "var(--good)"} label={`${comp.name}'s hunger ${Math.round(comp.hunger)} of 100`} />
              </div>
              <span className="text-sm font-semibold">{Math.round(comp.hunger)}</span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              {comp.kind === "dog"
                ? "Their edge, in numbers: scavenging ambush risk is halved while the dog walks with you, and the detail chance on a search rises to 12% — a nose is a second pair of eyes."
                : "Their edge, in numbers: +10% on every scavenging find (Wick knows every heap and stair), and some dawns the street pays him in small coin and found food, which he shares."}{" "}
              Three dawns hungry and unfed, and they leave. Cruelty witnessed does the same slower arithmetic.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor="companion-feed" className="text-[13px] font-semibold">Feed {comp.name}</label>
              <select
                id="companion-feed"
                value={feedId}
                onChange={(e) => setFeedPick(e.target.value)}
                className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm"
              >
                {FOOD_ITEMS.filter((f) => (run.inventory[f.id] ?? 0) > 0).map((f) => (
                  <option key={f.id} value={f.id}>{f.name} × {run.inventory[f.id]}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!feedId}
                onClick={() => act(feedCompanion(run, feedId))}
                className={btnGood}
                aria-label={`Feed ${comp.name}`}
              >
                Feed from the larder
              </button>
              <button
                type="button"
                onClick={() => act(dismissCompanion(run))}
                className={btn}
                aria-label={`Part ways with ${comp.name}`}
              >
                Part ways
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-3">
            {run.r12.petKind === "dog" ? (
              <div>
                <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                  {run.r12.petName || "Your dog"} keeps your hearth. Take the dog walking in earnest and the companionship begins — their hunger joins your book, their nose joins your searches.
                </p>
                <button type="button" onClick={() => act(recruitDog(run))} className={btnAccent} aria-label="Take the dog as your companion">
                  Take {run.r12.petName || "the dog"} as your companion
                </button>
              </div>
            ) : (
              <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                No dog keeps your hearth yet — the Harbor Life panel holds the harbor's adoptions. A dog adopted there can be taken as your companion here.
              </p>
            )}
            <div className="border-t border-[var(--border)] pt-3">
              <p className="text-sm font-semibold">Wick — the stair-kid of the Veil Steps</p>
              {!run.r32.kidMet ? (
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                  Not met yet. He is met the way street kids are met: on the road, on his stair, on his terms. Travel between districts and the city will introduce you.
                </p>
              ) : run.r32.kidHelped < 2 ? (
                <>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                    Met, and being decided about. A street kid's trust is built in meals, not moments — share food with him ({run.r32.kidHelped} of 2 kindnesses remembered) and the ask becomes one he can answer. He is never bought; that is the whole of his law and most of yours.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label htmlFor="kid-share" className="text-[13px] font-semibold">Share with Wick</label>
                    <select
                      id="kid-share"
                      value={shareId}
                      onChange={(e) => setSharePick(e.target.value)}
                      className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm"
                    >
                      {FOOD_ITEMS.filter((f) => (run.inventory[f.id] ?? 0) > 0).map((f) => (
                        <option key={f.id} value={f.id}>{f.name} × {run.inventory[f.id]}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!shareId}
                      onClick={() => act(shareWithKid(run, shareId))}
                      className={btnGood}
                      aria-label="Share food with Wick"
                    >
                      Share a meal
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                    He has eaten at your side twice and watched you work between the meals. The ask can be made — and it is an ask. He chooses.
                  </p>
                  <button type="button" onClick={() => act(recruitKid(run))} className={btnAccent} aria-label="Ask Wick to walk with you">
                    Ask Wick to walk with you
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {run.r32.iron && (
          <p className="mt-3 border-t border-[var(--border)] pt-2 text-[13px] leading-relaxed text-[var(--dim)]">
            ⚔ This Warden swore the <strong className="text-[var(--text)]">Iron bargain</strong>: death, when it comes, is final for them — no earlier save of this Warden will open again. The heir still inherits the world whole.
          </p>
        )}
      </div>
    </Panel>
  );
}

/** The road's interruption, rendered where interruptions live:
 *  above the scene, personal, with its rolls printed. */
export function TravelEncounterCard({ run, act }: { run: GameState; act: Act }) {
  const enc = travelEncounterById(run.r32.pendingTravel);
  if (!enc) return null;
  const from = districtById(run.r32.travelFrom)?.name;
  const dest = districtById(run.r32.travelDest)?.name;
  return (
    <section aria-label="On the road" className="rise-in mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4">
      <p className="font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase">
        On the road{from && dest ? ` — ${from} → ${dest}` : ""}
      </p>
      <h2 className="font-display mt-1 text-xl font-bold">{enc.title}</h2>
      <p className="mt-2 text-[15px] leading-relaxed">{enc.body(run)}</p>
      <div className="mt-3 space-y-2">
        {enc.choices.map((c) => {
          const pct = c.rollPct?.(run);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => act(resolveTravelChoice(run, c.id))}
              className="block w-full rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-left"
              aria-label={c.label}
            >
              <span className="text-sm font-semibold">{c.label}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-[var(--dim)]">
                {c.detail}
                {pct !== undefined ? ` (${c.rollLabel ?? "Roll"}: ${pct}%)` : ""}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The companion's place in the People book: grouped with the
 *  household — the close circle — per the round-thirty rule. Not a
 *  cast row: a companion is not the harbor's people, they are the
 *  Warden's. */
export function CompanionPeopleCard({ state }: { state: GameState }) {
  const comp = state.r32.companion;
  if (!comp) return null;
  return (
    <li className="rounded-lg border border-[var(--accent)] bg-[var(--surface-alt)] px-3 py-2.5">
      <p className="text-sm font-semibold">
        {comp.name}{" "}
        <span className="text-xs font-normal text-[var(--dim)]">
          · your companion — {comp.kind === "dog" ? "the harbor dog" : "the stair-kid of the Veil Steps"} · walks with you since day {comp.metDay}
        </span>
      </p>
      <div className="mt-1.5 flex items-center gap-3">
        <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">Feels</span>
        <div className="flex-1">
          <Bar value={comp.stance + 100} tone="var(--accent)" label={`${comp.name}'s stance`} />
        </div>
        <span className="text-[13px] font-semibold">{companionFeeling(comp.stance)}</span>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed italic text-[var(--dim)]">…because {comp.lastWhy}.</p>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Their hunger: {Math.round(comp.hunger)}/100 — fed from your larder, in the Hearth panel.
      </p>
    </li>
  );
}
