// Round fourteen panels: LINES, THE DESK, THE WATCH, AND THE
// DIRECTOR. Free will on children (the Warden's own answer, the
// line's status, the extinctions the Crier has marked), the
// insurance desk and the quiet file on a partner's "accident", the
// Watch career and its covers, loot waiting to be repossessed, and
// the campaign director's book — briefings, optional objectives,
// finale preparations, the timeline, and the aftermath board.

import { useState, type ReactNode } from "react";
import type { GameState } from "./game/types";
import { SCENES } from "./game/story";
import { npcName } from "./game/round12";
import {
CHAPTER_OBJECTIVES,
COVER_FACTIONS,
INSURANCE_TIERS,
PREP_ACTIONS,
WATCH_RANKS,
burnCover,
buyInsurance,
cancelInsurance,
doPrep,
enlistWatch,
investigatePartner,
leaveCover,
lineStatus,
raidLoot,
resignWatch,
scoutLoot,
setWardenStance,
startCover,
watchDuty,
watchInvestigate,
chapterBriefing,
type R14Result,
} from "./game/round14";

const sceneById = (id: string) => SCENES.find((s) => s.id === id);

type Act = (r: R14Result) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";
const btnDanger =
  "font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";

function Section({
  title,
  badge,
  children,
  defaultOpen = false,
}: {
  title: string;
  badge?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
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

// ================= Lines & legacies =================

function LinesSection({ state, act }: { state: GameState; act: Act }) {
  const ls = lineStatus(state);
  const stance = state.r14.wardenStance;
  const livingKids = state.children.filter((c) => c.alive).length;
  return (
    <Section
      title="Lines & legacies — your answer, your line"
      badge={ls.extinct ? "the line ends with you" : "the line goes on"}
    >
      <p className="text-sm leading-relaxed">
        Children, in Vesskar, are a choice — yours, every NPC's, every character's.
        A soul may live years with none and then surface with a family, up to five
        to a line; or answer <em>never</em>, freely, and have it respected by
        everyone, forever. The price of <em>never</em> is stated once and never
        preached: the bloodline, the heritage, and the generational wealth end
        with the one who chose it. To each their own — the harbor keeps both
        halves of that bargain.
      </p>
      <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
        <p className="text-sm leading-relaxed">
          <strong>Your answer:</strong>{" "}
          {stance === "childless"
            ? "No children — settled freely, and final until you reopen it yourself."
            : stance === "open"
              ? "The door stands open — children may come to this house, early or late."
              : "Not yet settled. Life may ask, in its own time, or not at all."}
          {state.r14.stanceDay > 0 ? <span className="text-[var(--dim)]"> Set on day {state.r14.stanceDay}.</span> : null}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={stance === "open"} onClick={() => act(setWardenStance(state, "open"))} className={btn}>
            Keep the door open
          </button>
          <button type="button" disabled={stance === "childless"} onClick={() => act(setWardenStance(state, "childless"))} className={btn}>
            Choose a childless life
          </button>
          <button type="button" disabled={stance === "undecided"} onClick={() => act(setWardenStance(state, "undecided"))} className={btn}>
            Leave it unsettled
          </button>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
          {livingKids > 0
            ? `${livingKids} ${livingKids === 1 ? "child" : "children"} of your line live${ls.livingGrandchildren > 0 ? `, and ${ls.livingGrandchildren} ${ls.livingGrandchildren === 1 ? "grandchild" : "grandchildren"}` : ""}. ${ls.hasBloodHeir ? "A grown child can take the seal if you fall." : "None is grown yet — if you fell today, the seal would wait on their majority, or pass by your will."}`
            : ls.extinct
              ? "No child of your line lives. If you fall, there is no continue-as-your-child: a new save, or the named heir in your will — write one at the Harbor Life desk — takes the work up by paper, not blood."
              : "Your line continues in the tree, if not yet at your table."}
        </p>
      </div>
      <div className="mt-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
          If you fell tomorrow — where everything goes
        </h3>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--dim)]">
          {ls.routing.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
          <li>
            {ls.extinct
              ? `The name itself: ${ls.chosen ? "closed by your own choice, " : ""}entered in the Hall of Wardens as a closed book — a whole life, complete, with no next volume.`
              : "The name itself: carried forward by your descendants, into rooms you will never enter."}
          </li>
        </ul>
      </div>
      {state.r14.extinctions.length > 0 && (
        <div className="mt-3">
          <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
            Lines the Crier has marked ended
          </h3>
          <ul className="mt-1.5 space-y-1.5">
            {state.r14.extinctions.slice(-6).map((e, i) => (
              <li key={i} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-[13px] leading-relaxed">
                <strong>{e.name}</strong> <span className="text-[var(--dim)]">— day {e.day}{e.chosen ? " · ended by their own choice" : e.hadChildren ? " · the last of the line" : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

// ================= The insurance desk =================

function InsuranceSection({ state, act }: { state: GameState; act: Act }) {
  const [beneficiary, setBeneficiary] = useState("partner");
  const policy = state.r14.policy;
  const tier = policy ? INSURANCE_TIERS.find((t) => t.id === policy.tier) : undefined;
  const pc = state.r14.partnerCase;
  const beneficiaries: { id: string; label: string }[] = [
    ...(state.partnerId ? [{ id: "partner", label: `${state.partnerName} (your partner)` }] : []),
    ...(state.children.some((c) => c.alive) ? [{ id: "eldest-child", label: "Your eldest grown child" }] : []),
    { id: "temple", label: "The Bell Temple" },
    { id: "crew", label: "Your crew, divided" },
    { id: "estate", label: "Your estate & creditors" },
  ];
  return (
    <Section
      title="The insurance desk — and the quiet file"
      badge={pc.stage === "suspicion" || pc.stage === "investigating" ? "a question is open" : policy ? "a policy stands" : undefined}
    >
      <p className="text-sm leading-relaxed">
        Life insurance, the harbor way: name who collects if you die, pay the
        premium every dawn, and understand — the desk says it in writing — that
        a fortune waiting on your death is a motive with your name on it.
        Partners have staged "accidents" for less. Fraud is investigable,
        payouts are contestable, and getting caught means trial, prison, and
        ruin. The same rules insure you. The same rules hang anyone who abuses
        them, partner or stranger.
      </p>
      {policy && tier ? (
        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
          <p className="text-sm leading-relaxed">
            <strong>{tier.name}</strong> — {tier.payout} gold to {policy.beneficiaryName} if
            you die while it stands. Premium {tier.premium} gold a dawn, drawn at
            first light{policy.missedPremiums > 0 ? ` — ${policy.missedPremiums} missed; one more and it lapses` : ""}.
            Standing since day {policy.sinceDay}.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => act(cancelInsurance(state))} className={btnDanger}>
              Cancel the policy
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <label className="block text-[13px] font-semibold" htmlFor="r14-beneficiary">
            Who collects if the harbor takes you?
          </label>
          <select
            id="r14-beneficiary"
            value={beneficiary}
            onChange={(e) => setBeneficiary(e.target.value)}
            className="min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
          >
            {beneficiaries.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
          {INSURANCE_TIERS.map((t) => (
            <div key={t.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="text-sm leading-relaxed">
                <strong>{t.name}</strong> — pays {t.payout} gold · premium {t.premium}/dawn · {t.fee} gold to sign
              </p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{t.blurb}</p>
              <button
                type="button"
                disabled={state.gold < t.fee + t.premium}
                onClick={() => act(buyInsurance(state, t.id, beneficiary))}
                className={`${btnAccent} mt-2`}
              >
                Sign the {t.name} — {t.fee}g
              </button>
            </div>
          ))}
        </div>
      )}
      {(pc.stage === "suspicion" || pc.stage === "investigating" || pc.stage === "proven" || pc.stage === "cleared") && (
        <div className="mt-3 rounded-lg border-2 border-[var(--danger)] bg-[var(--bg)] p-3">
          <p className="text-sm leading-relaxed font-semibold">The quiet file: an "accident", examined.</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            {pc.stage === "suspicion" &&
              `On day ${pc.accidentDay} something at your own house nearly killed you, and it has not sat right since. Nothing is proven. Nothing is even alleged — yet. An inquiry costs 25 gold and two dawns, and the evidence, not anyone's hope, decides what it finds.`}
            {pc.stage === "investigating" &&
              `The inquiry is running — questions asked quietly, invoices compared, carpenters consulted. The verdict lands on day ${pc.verdictDay}. Whatever it says, it will be what the evidence says.`}
            {pc.stage === "proven" &&
              "Closed, the hard way: it was staged, the policy is void, and the person who priced you is facing trial, prison, and ruin. The harbor keeps the file as a warning to anyone doing arithmetic on a sleeping partner."}
            {pc.stage === "cleared" &&
              "Closed: an accident, honestly. The file is shut — but your partner knows the questions were asked, and some suspicions keep a small room in a house forever."}
          </p>
          {pc.stage === "suspicion" && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" disabled={state.gold < 25} onClick={() => act(investigatePartner(state))} className={btnAccent}>
                Open the inquiry — 25g
              </button>
              {state.r14.watch.enlisted && (
                <button type="button" disabled={state.r14.watch.dutyDay === state.day} onClick={() => act(watchInvestigate(state))} className={btn}>
                  Work it yourself, in uniform
                </button>
              )}
            </div>
          )}
          {pc.stage === "investigating" && state.r14.watch.enlisted && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" disabled={state.r14.watch.dutyDay === state.day} onClick={() => act(watchInvestigate(state))} className={btn}>
                Work the file today
              </button>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

// ================= The Watch =================

function WatchSection({ state, act }: { state: GameState; act: Act }) {
  const w = state.r14.watch;
  const rank = WATCH_RANKS[w.rank]!;
  const next = WATCH_RANKS[w.rank + 1];
  const cover = COVER_FACTIONS.find((c) => c.id === w.coverFaction);
  const jailed = Object.entries(state.r14.npcJailed).filter(([, until]) => until > state.day);
  return (
    <Section
      title="The Watch — serve the law, or live inside the lie"
      badge={w.enlisted ? rank.name : undefined}
    >
      <p className="text-sm leading-relaxed">
        A Warden can wear the Watch's seal too: enlist, work duties, close
        cases, make arrests, climb the ranks — and, from Sergeant up, live
        undercover inside a faction, gathering evidence dawn by dawn until
        you choose the moment to burn the cover. Covers blow. Files hold.
        The law you enforce is the same law that hunts you when your own
        page warms: nobody in Vesskar stands outside it.
      </p>
      {!w.enlisted ? (
        <div className="mt-3">
          <button type="button" onClick={() => act(enlistWatch(state))} className={btnAccent}>
            Enlist in the Watch
          </button>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
            The desk refuses the hunted (heat 40+), the serving, and the deemed-evil.
            Salary starts at {WATCH_RANKS[0].salary} gold a dawn and climbs with rank.
          </p>
        </div>
      ) : (
        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
          <p className="text-sm leading-relaxed">
            <strong>{rank.name}</strong> · salary {rank.salary}g a dawn · merit {w.merit}
            {next ? ` (${next.meritNeeded} for ${next.name})` : " — the top of the ladder"} ·{" "}
            {w.casesClosed} cases closed · {w.arrests} arrests · sworn day {w.enlistedDay}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={w.dutyDay === state.day} onClick={() => act(watchDuty(state))} className={btn}>
              Work today's duty
            </button>
            <button type="button" disabled={w.dutyDay === state.day} onClick={() => act(watchInvestigate(state))} className={btn}>
              Investigate
            </button>
            <button type="button" onClick={() => act(resignWatch(state))} className={btnDanger}>
              Resign the seal
            </button>
          </div>
          {cover ? (
            <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="text-sm leading-relaxed">
                <strong>Undercover:</strong> you are {w.coverName}, inside {cover.name},
                since day {w.coverSince}. The file holds {Math.round(w.coverEvidence)}/100
                of what a court needs. Every dawn inside fattens it — and thins the
                cover. Burn it at 50+ to land the arrests; walk out quietly any time.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" disabled={w.coverEvidence < 50} onClick={() => act(burnCover(state))} className={btnAccent}>
                  Burn the cover — make the arrests
                </button>
                <button type="button" onClick={() => act(leaveCover(state))} className={btn}>
                  Walk out quietly
                </button>
              </div>
            </div>
          ) : (
            w.rank >= 1 && (
              <div className="mt-3">
                <p className="text-[13px] font-semibold">Go undercover:</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {COVER_FACTIONS.map((f) => (
                    <button key={f.id} type="button" onClick={() => act(startCover(state, f.id))} className={btn}>
                      Inside {f.name}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      )}
      {jailed.length > 0 && (
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
          In the Salt Cells tonight: {jailed.map(([id, until]) => `${npcName(id)} (until day ${until})`).join(", ")}.
          The same law, served on everyone it catches.
        </p>
      )}
    </Section>
  );
}

// ================= Loot recovery =================

function LootSection({ state, act }: { state: GameState; act: Act }) {
  if (state.r14.loot.length === 0) return null;
  return (
    <Section title="What's yours, taken — repossess it" badge={`${state.r14.loot.length} waiting`}>
      <p className="text-sm leading-relaxed">
        What a killer or a robber took from your house was not spent and not
        destroyed: it sits in their base, house, hideout, or lair, kept together
        the way thieves keep things. Find the place, then take it back — by
        force, if force is what the door answers to.
      </p>
      <ul className="mt-3 space-y-2">
        {state.r14.loot.map((l) => (
          <li key={l.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="text-sm leading-relaxed">
              <strong>{l.gold} gold{l.itemName ? ` and your ${l.itemName}` : ""}</strong>
              <span className="text-[var(--dim)]">
                {" "}— taken by {l.holderName} on day {l.day}.
                {l.scouted ? ` It sits at ${l.place}, in ${l.district}.` : " The place is still unfound."}
              </span>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {!l.scouted ? (
                <button type="button" disabled={state.gold < 10} onClick={() => act(scoutLoot(state, l.id))} className={btn}>
                  Find the hideout — 10g
                </button>
              ) : (
                <button
                  type="button"
                  disabled={state.familyActs["loot_raid"] === state.day}
                  onClick={() => act(raidLoot(state, l.id))}
                  className={btnAccent}
                >
                  Raid it — take back what's yours
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ================= The Director's book =================

function DirectorSection({ state, act }: { state: GameState; act: Act }) {
  const chapter = sceneById(state.sceneId)?.chapter ?? 1;
  const byChapter = new Map<number, typeof state.chronicle>();
  for (const e of state.chronicle) {
    const list = byChapter.get(e.chapter) ?? [];
    list.push(e);
    byChapter.set(e.chapter, list);
  }
  const openThreads: string[] = [];
  if (state.freeMode) {
    for (const q of Object.entries(state.quests)) if (q[1] === "active") openThreads.push(`A quest still open: ${q[0].replace(/_/g, " ")}.`);
    for (const l of state.r14.loot) openThreads.push(`${l.gold} gold of yours still sits in ${l.holderName}'s hideout.`);
    for (const r of Object.values(state.r13.slain)) if (!r.settled && r.path === "forgive" && r.penanceGold > 0) openThreads.push(`${r.name}'s forgiveness still waits on its penance of ${r.penanceGold} gold.`);
    for (const [id, until] of Object.entries(state.r14.npcJailed)) if (until > state.day) openThreads.push(`${id} is in the Salt Cells until day ${until} — a window, if you have business that prefers them inside.`);
    if (state.r14.extinctions.length > 0) openThreads.push(`${state.r14.extinctions.length} ${state.r14.extinctions.length === 1 ? "line has" : "lines have"} ended in your time. The tree keeps the closed branches.`);
  }
  return (
    <Section title="The Director's book — campaign" badge={`chapter ${chapter}`}>
      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">The harbor remembers — chapter briefing</h3>
        <p className="mt-1.5 text-sm leading-relaxed">{chapterBriefing(state, chapter)}</p>
      </div>
      <div className="mt-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">Optional objectives</h3>
        <ul className="mt-1.5 space-y-1.5">
          {CHAPTER_OBJECTIVES.map((o) => {
            const isDone = state.r14.campaign.objectivesDone.includes(o.id);
            const isPast = chapter > o.chapter;
            return (
              <li key={o.id} className="text-[13px] leading-relaxed">
                <strong>{isDone ? "✓ " : isPast ? "✗ " : "· "}{o.label}</strong>{" "}
                <span className="text-[var(--dim)]">
                  (chapter {o.chapter}) {o.desc}
                  {isDone ? " Kept — and paid." : isPast ? " The chapter turned without it." : " Judged at the chapter turn."}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {chapter >= 3 && (
        <div className="mt-3">
          <h3 className="font-display text-xs font-semibold tracking-widest uppercase">Prepare for the ending</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            Each preparation once, each permanent. Endings land differently on prepared ground.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PREP_ACTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.detail}
                disabled={state.r14.campaign.prepDone.includes(p.id) || state.gold < p.gold}
                onClick={() => act(doPrep(state, p.id))}
                className={btn}
              >
                {p.label}{p.gold > 0 ? ` — ${p.gold}g` : ""}
              </button>
            ))}
          </div>
        </div>
      )}
      {state.freeMode && (
        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
          <h3 className="font-display text-xs font-semibold tracking-widest uppercase">The aftermath board — open threads</h3>
          {openThreads.length > 0 ? (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--dim)]">
              {openThreads.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
              Nothing open. The harbor is, for once, entirely settled — a condition it has never once maintained.
            </p>
          )}
        </div>
      )}
      <div className="mt-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">Your campaign, at a glance</h3>
        {[...byChapter.entries()].sort((a, b) => a[0] - b[0]).map(([ch, entries]) => (
          <div key={ch} className="mt-2">
            <p className="text-[13px] font-semibold">Chapter {ch} — {entries.length} {entries.length === 1 ? "turn" : "turns"} of the story</p>
            <ul className="mt-1 space-y-0.5">
              {entries.slice(-6).map((e, i) => (
                <li key={i} className="text-[12px] leading-relaxed text-[var(--dim)]">
                  <em>{e.sceneTitle}:</em> {e.action}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {state.chronicle.length === 0 && (
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">No turns yet. The timeline fills as you live.</p>
        )}
      </div>
    </Section>
  );
}

export function Round14Panels({ state, act, group }: { state: GameState; act: Act; group?: string }): ReactNode {
  const show = (g: string) => !group || group === g;
  return (
    <>
      {show("after") && <LinesSection state={state} act={act} />}
      {show("gov") && <InsuranceSection state={state} act={act} />}
      {show("watch") && <WatchSection state={state} act={act} />}
      {show("after") && <LootSection state={state} act={act} />}
      {show("after") && <DirectorSection state={state} act={act} />}
    </>
  );
}
