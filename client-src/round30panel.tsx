// Round thirty — the measure's panels:
//
//  - LevelPanel (Warden shelf): the level, the XP bar, what the
//    points came from, and the roads that earn more — study, a
//    mentor's yard, and the single-tree second chance.
//  - WantedPanel (City shelf): the Watch's book as a bar with named
//    tiers, per-district heat, the poster, and every honest road
//    back down, each with its price printed on the button.
//  - PrisonLifePanel (Salt Cells): the day's shape, the jobs, the
//    commissary, the cellmate, the yard, and the roads out — with
//    the attempt budget stated on the panel, not in fine print.
//  - FeelingBubbleView + RelationshipCard (People): how they feel
//    right now and why, and the relationship book — title, the
//    percentage that IS regard remapped, and what feeds it.
//  - JournalBook + FamilyTreePanel (the Library): the journal as a
//    book you flip, and the harbor's families in their own section.

import { useState } from "react";
import {
CAST,
type GameState,
type NpcId,
bornDayText,
} from "./game/types";
import { CLASSES, DISTRICTS } from "./game/systems";
import { Panel } from "./round24panel";
import {
COMMISSARY,
ESCAPE_ROUTES,
MENTORS,
MILESTONE_TITLES,
PRISON_JOBS,
PRISON_SCHEDULE,
WANTED_TIERS,
YARD_FACTIONS,
YARD_NAMES,
attemptEscape,
castNameOf,
knownTo,
bribeMagistrate,
bribeSergeant,
claimSanctuary,
effectiveHeat,
escapeBudget,
fakeDeath,
familyTreeData,
feelingBubble,
frameNpc,
goodWorks,
harborMoodBubble,
isLifer,
mentorCost,
negotiateFine,
plantStory,
prisonCellmate,
prisonChapel,
prisonCommissary,
prisonInformant,
prisonLetters,
prisonLibrary,
prisonMealHall,
prisonPit,
prisonRec,
prisonShower,
prisonTakeJob,
prisonVisitation,
prisonWorkJob,
relationshipBook,
respecBranch,
studyAction,
surrender,
synergyList,
toggleDisguise,
toggleLieLow,
trainAction,
wantedDecayText,
wantedTier,
xpToNext,
} from "./game/round30";
import { wardenLevel } from "./game/round12";

type Act = (r: { state: GameState; note: string }) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";

function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-alt)]" role="img" aria-label={`${Math.round(value)} of ${max}`}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color ?? "var(--accent)" }} />
    </div>
  );
}

// ---------------- The level ----------------

export function LevelPanel({ run, act }: { run: GameState; act: Act }) {
  const { level, into, need } = xpToNext(run);
  const [respecBranchId, setRespecBranchId] = useState("");
  const milestone = [...(run.r30.milestones ?? [])].sort((a, b) => b - a)[0];
  const branches = [...new Set(CLASSES.flatMap((c) => c.skills).map((sk) => sk.branch))].filter(
    (branch) =>
      CLASSES.flatMap((c) => c.skills).some((sk) => sk.branch === branch && run.skills.includes(sk.id)),
  );
  const synergies = synergyList(run);
  return (
    <Panel title="Level & growth — the harbor's measure">
      <p className="text-[13px] leading-relaxed text-[var(--dim)]">
        Level <strong className="text-[var(--text)]">{level}</strong>
        {milestone && MILESTONE_TITLES[milestone] ? <> — <em>{MILESTONE_TITLES[milestone]}</em></> : null}
        {" "}· {run.r30.xp} XP earned in this life · <strong className="text-[var(--text)]">{need - into} XP to level {level + 1}</strong>
        {" "}· {run.skillPoints} skill point{run.skillPoints === 1 ? "" : "s"} in hand.
      </p>
      <div className="mt-2">
        <Bar value={into} max={need} />
        <p className="mt-1 text-[11px] text-[var(--dim)]">
          {into} / {need} XP — the road steepens as it climbs: each level costs more than the last (level {level + 1} will ask {Math.round(40 * Math.pow(level + 1, 1.5))}). Level-ups pay skill points: one for an ordinary deed, <strong className="text-[var(--text)]">two when the deed that crossed was hard</strong> — a quest closed, a kill, a heist, a trial won.
        </p>
      </div>
      {run.r30.xpLog.length > 0 && (
        <div className="mt-3">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Earned for — the recent lessons</p>
          <ul className="mt-1 space-y-0.5">
            {run.r30.xpLog.slice(0, 8).map((x, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-[var(--dim)]">Day {x.day} — {x.label}{x.hard ? " (a hard deed)" : ""}</span>
                <span className="font-semibold">+{x.amount} XP</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-[var(--dim)]">
            The same easy act pays less each time in a day — the harbor stops teaching the same lesson twice. Rest pays a little (+3 at dawn when you're not worn thin); hiding pays half.
          </p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => act(studyAction(run))}>
          Study at the Athenaeum — 4g, +XP
        </button>
      </div>
      <p className="font-display mt-4 text-[11px] font-bold tracking-widest uppercase">Train under a master</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {MENTORS.map((m) => {
          const name = castNameOf(m.npcId) ?? m.npcId;
          const locked = run.dead.includes(m.npcId) || !knownTo(run, m.npcId) || (run.relationships[m.npcId] ?? 0) < 10;
          return (
            <button
              key={m.npcId}
              type="button"
              className={btn}
              disabled={locked}
              title={locked ? `${name} won't train you yet — meet them and earn standing 10+` : `${name} — ${m.field}`}
              onClick={() => act(trainAction(run, m))}
            >
              {name} — {mentorCost(run, m)}g
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] text-[var(--dim)]">
        A master's day pays +16 XP. Masters charge half to a Warden who already walks part of their road (two or more skills in their field). Greyed masters haven't met you, are gone, or don't trust you enough yet — the reason is on the tap.
      </p>
      {synergies.some((x) => x.active) || synergies.length > 0 ? (
        <div className="mt-3">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Cross-tree synergies — depth in two roads</p>
          <ul className="mt-1 space-y-0.5">
            {synergies.map((x) => (
              <li key={x.name} className="text-[13px]">
                <span style={{ color: x.active ? "var(--good)" : "var(--dim)" }}>{x.active ? "●" : "○"}</span>{" "}
                <strong>{x.name}</strong> <span className="text-[var(--dim)]">— {x.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {branches.length > 0 && (
        <div className="mt-3">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Reconsider one road — the second chance</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <select
              aria-label="Road to hand back"
              className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[13px]"
              value={respecBranchId}
              onChange={(e) => setRespecBranchId(e.target.value)}
            >
              <option value="">Choose a road…</option>
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <button
              type="button"
              className={btn}
              disabled={!respecBranchId}
              onClick={() => {
                if (respecBranchId) act(respecBranch(run, respecBranchId));
              }}
            >
              Hand it back — 40g, half the points returned
            </button>
          </div>
          <p className="mt-1 text-[11px] text-[var(--dim)]">
            One road at a time. The other half of the points is the price of unlearning — stated here, not discovered later.
          </p>
        </div>
      )}
    </Panel>
  );
}

// ---------------- Wanted ----------------

export function WantedPanel({ run, act }: { run: GameState; act: Act }) {
  const eff = effectiveHeat(run);
  const tier = wantedTier(eff);
  const [frameTarget, setFrameTarget] = useState("");
  const frameCandidates = CAST.map((c) => c.id).filter((id) => {
    return !run.dead.includes(id) && knownTo(run, id) && !run.allies.includes(id) && !run.clan.includes(id) && run.partnerId !== id;
  });
  return (
    <Panel title="Wanted — the Watch's book on you">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-sm font-bold tracking-widest uppercase">{tier.name}</p>
        <p className="text-[13px] text-[var(--dim)]">
          Heat {run.heat}{eff !== run.heat ? ` · effectively ${eff}` : ""} · arrest at 65
        </p>
      </div>
      <div className="relative mt-2">
        <Bar value={eff} max={100} color={eff >= 60 ? "var(--danger)" : eff >= 30 ? "var(--accent)" : "var(--good)"} />
        <div className="mt-1 flex justify-between text-[10px] text-[var(--dim)]">
          {WANTED_TIERS.map((t) => (
            <span key={t.name} className={t.name === tier.name ? "font-bold text-[var(--text)]" : ""}>{t.name}</span>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">{tier.text}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">{wantedDecayText(run)}</p>
      <p className="mt-1 text-[12px] text-[var(--dim)]">
        Poster sharpness: {run.r30.poster}/100 — at Hunted and above, posters go up and sharpen daily; below Wanted, they weather away.
        {run.day <= run.r30.sanctuaryUntil ? ` Sanctuary holds the book at ${run.r30.sanctuaryHeat} until day ${run.r30.sanctuaryUntil}.` : ""}
        {run.r30.disguised ? " You are disguised — the description they work from is 15 points duller." : ""}
        {run.r30.lyingLow ? " You are lying low — cooling doubled, deed XP halved." : ""}
      </p>
      <div className="mt-3">
        <p className="font-display text-[11px] font-bold tracking-widest uppercase">The book, district by district</p>
        <ul className="mt-1 space-y-1">
          {DISTRICTS.map((d) => (
            <li key={d.id} className="flex items-center gap-2 text-[12px]">
              <span className="w-28 shrink-0 text-[var(--dim)]">{d.name}</span>
              <Bar value={run.r30.districtHeat[d.id] ?? 0} max={100} />
              <span className="w-8 text-right">{Math.round(run.r30.districtHeat[d.id] ?? 0)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="font-display mt-4 text-[11px] font-bold tracking-widest uppercase">Roads back down — every price printed</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => act(negotiateFine(run))}>
          Negotiate a fine — thin books only
        </button>
        <button type="button" className={btn} onClick={() => act(surrender(run))}>
          Surrender — shorter sentence, book cleared
        </button>
        <button type="button" className={btn} onClick={() => act(bribeSergeant(run, Math.random))}>
          Bribe a sergeant — {30 + run.heat}g, −40, risky
        </button>
        <button type="button" className={btn} onClick={() => act(bribeMagistrate(run, Math.random))}>
          Bribe a magistrate — {90 + run.heat}g, −65, riskier
        </button>
        <button type="button" className={btn} onClick={() => act(goodWorks(run))}>
          Good works at the soup line — 10g, −8, daily
        </button>
        <button type="button" className={btn} onClick={() => act(plantStory(run))}>
          Plant a press story — 15g, −10, blurs posters
        </button>
        <button type="button" className={btn} onClick={() => act(claimSanctuary(run))}>
          Claim Temple sanctuary — 3 days frozen
        </button>
        <button type="button" className={btn} onClick={() => act(toggleDisguise(run))}>
          {run.r30.disguised ? "Take the disguise off" : "Wear a disguise — 8g"}
        </button>
        <button type="button" className={btn} onClick={() => act(toggleLieLow(run))}>
          {run.r30.lyingLow ? "Stop lying low" : "Lie low — cool twice as fast"}
        </button>
        <button type="button" className={btnAccent} onClick={() => act(fakeDeath(run))}>
          Fake your death — 150g, the grave door
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          aria-label="Frame a name to shed wanted heat"
          className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[13px]"
          value={frameTarget}
          onChange={(e) => setFrameTarget(e.target.value)}
        >
          <option value="">Frame whom?…</option>
          {frameCandidates.map((id) => (
            <option key={id} value={id}>{castNameOf(id) ?? id}</option>
          ))}
        </select>
        <button
          type="button"
          className={btn}
          disabled={!frameTarget}
          onClick={() => {
            if (frameTarget) act(frameNpc(run, frameTarget as NpcId));
          }}
        >
          Plant the evidence — 20g, −15 heat, −8 karma
        </button>
      </div>
      <p className="mt-1 text-[11px] text-[var(--dim)]">
        A street bribe to a patrol (the Watch panel) handles small pages; sergeants and magistrates handle books. Framing moves your pages onto another name — the true ledger charges karma, and seams, when found, bring the pages home with interest. Every refusal on this panel says why, at the tap.
      </p>
    </Panel>
  );
}

// ---------------- Prison life ----------------

export function PrisonLifePanel({
  run,
  act,
  dayAct,
  escapeAct,
}: {
  run: GameState;
  act: Act;
  dayAct: Act;
  escapeAct: (r: { state: GameState; note: string }) => void;
}) {
  const [yardPick, setYardPick] = useState<(typeof YARD_FACTIONS)[number]>("lifers");
  const budget = escapeBudget(run);
  const lifer = isLifer(run);
  const helper = run.allies.find((id) => !run.dead.includes(id) && (run.loyalty[id] ?? 0) >= 50);
  return (
    <Panel title="Life inside — the Salt Cells, lived">
      <p className="text-[13px] leading-relaxed text-[var(--dim)]">
        {lifer ? "A life sentence: no release date, no bail, no good-behavior door. What remains is a life — work, standing, the yard, the long game — and the wall, which is always there." : `Serving ${run.sentence} day${run.sentence === 1 ? "" : "s"}. Good behavior: ${run.r30.goodBehavior} mark${run.r30.goodBehavior === 1 ? "" : "s"} — three trade for a day off, automatically, the day they're earned.`}
        {" "}Scrip: <strong className="text-[var(--text)]">{run.r30.scrip}</strong>
        {run.r30.jobId ? <> · Job: <strong className="text-[var(--text)]">{PRISON_JOBS.find((j) => j.id === run.r30.jobId)?.name}</strong></> : " · No job taken"}
        {run.day < run.r30.solitaryUntil ? <> · <strong style={{ color: "var(--danger)" }}>In solitary until day {run.r30.solitaryUntil}</strong></> : null}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {PRISON_SCHEDULE.map((row) => (
          <div key={row.name} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
            <p className="font-display text-[10px] font-bold tracking-widest uppercase">{row.time} — {row.name}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--dim)]">{row.text}</p>
          </div>
        ))}
      </div>
      <p className="font-display mt-4 text-[11px] font-bold tracking-widest uppercase">The work board — scrip is the inside's coin</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {PRISON_JOBS.map((j) => (
          <button key={j.id} type="button" className={btn} disabled={run.r30.jobId === j.id} onClick={() => act(prisonTakeJob(run, j.id))}>
            {j.name} — {j.pay} scrip/day
          </button>
        ))}
        <button type="button" className={btnAccent} onClick={() => dayAct(prisonWorkJob(run))}>
          Work your job (a day)
        </button>
      </div>
      <p className="font-display mt-4 text-[11px] font-bold tracking-widest uppercase">The day, spent your way — each fills the day</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => dayAct(prisonMealHall(run, yardPick, Math.random))}>
          Eat in the meal hall
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonShower(run, Math.random))}>
          Shower hour
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonRec(run, yardPick))}>
          Rec time in the yard
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonPit(run, Math.random))}>
          Fight in the pit
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonVisitation(run, Math.random))}>
          Visitation (every 3rd day)
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonLetters(run, Math.random))}>
          Write letters
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonChapel(run))}>
          Chapel hour
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonLibrary(run))}>
          The library — study (+XP)
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonCellmate(run))}>
          Talk with Bram-Eddic, your cellmate
        </button>
        <button type="button" className={btn} onClick={() => dayAct(prisonInformant(run))}>
          Sell word to the turnkeys — +6 scrip, at a price
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-[var(--dim)]">Sit with / spend rec with:</span>
        {YARD_FACTIONS.map((f) => (
          <button key={f} type="button" className={btn} aria-pressed={yardPick === f} onClick={() => setYardPick(f)}>
            {YARD_NAMES[f]} ({run.r30.yard[f]})
          </button>
        ))}
      </div>
      <p className="font-display mt-4 text-[11px] font-bold tracking-widest uppercase">The commissary window</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {COMMISSARY.map((c) => (
          <button key={c.id} type="button" className={btn} onClick={() => act(prisonCommissary(run, c.id))}>
            {c.name} — {c.cost} scrip
          </button>
        ))}
      </div>
      <p className="font-display mt-4 text-[11px] font-bold tracking-widest uppercase">
        The roads out — {budget.left} attempt{budget.left === 1 ? "" : "s"} left this week
      </p>
      {budget.lockedDays > 0 ? (
        <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--danger)" }}>
          Both tries are spent. The roads reopen on day {run.r30.escapeWindowStart + 7} — {budget.lockedDays} day{budget.lockedDays === 1 ? "" : "s"} of living the life inside first. Two attempts, then a week: the wall's law, stated plainly.
        </p>
      ) : (
        <p className="mt-1 text-[12px] text-[var(--dim)]">
          Two attempts a week, then a week with no road at all. Failure costs a day in solitary{!lifer ? ", a day added to the sentence," : ""} and −8 health — stated before you climb, not after. Success costs the harbor's full attention: heat 92 and hiding until it cools.
          {helper ? ` ${castNameOf(helper)} would risk the outside half of a road for you (+12% on any attempt, and their standing pays if it fails).` : ""}
        </p>
      )}
      <div className="mt-1.5 space-y-2">
        {ESCAPE_ROUTES.map((route) => {
          const closed = route.available(run);
          const pct = Math.round(route.chance(run) * 100);
          return (
            <div key={route.id} className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={btnAccent}
                disabled={budget.left <= 0}
                onClick={() => escapeAct(attemptEscape(run, route, Math.random, null))}
              >
                {route.name} — {pct}% by your measure
              </button>
              {helper && (
                <button
                  type="button"
                  className={btn}
                  disabled={budget.left <= 0}
                  onClick={() => escapeAct(attemptEscape(run, route, Math.random, helper))}
                >
                  With {castNameOf(helper)}'s help — {Math.min(85, pct + 12)}%
                </button>
              )}
              <span className="text-[12px] text-[var(--dim)]">
                Needs: {route.needs}.{closed ? ` ${closed}` : ""}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ---------------- Bubbles & the relationship book ----------------

export function FeelingBubbleView({ run, npcId }: { run: GameState; npcId: NpcId }) {
  const bubble = feelingBubble(run, npcId);
  if (!bubble) return null;
  return (
    <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
      <p className="text-[13px] leading-relaxed">
        <span aria-hidden="true">💭 </span>
        <strong>{bubble.feeling}</strong>
        <span className="text-[var(--dim)]"> — {bubble.why}{bubble.fading ? " (fading — no new fuel lately)" : ""}</span>
      </p>
      {bubble.quote && (
        <p className="mt-0.5 text-[12px] italic text-[var(--dim)]">In their own words: “{bubble.quote}”</p>
      )}
    </div>
  );
}

export function RelationshipCard({ run, npcId }: { run: GameState; npcId: NpcId }) {
  const book = relationshipBook(run, npcId);
  const [open, setOpen] = useState(false);
  if (!book) return null;
  return (
    <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-[11px] font-bold tracking-widest uppercase">
          Your relationship with them: {book.title}
        </p>
        <p className="font-display text-sm font-bold">{book.pct.toFixed(1)}%</p>
      </div>
      <div className="mt-1.5">
        <Bar value={book.pct} max={100} color={book.pct >= 50 ? "var(--good)" : book.pct >= 35 ? "var(--accent)" : "var(--danger)"} />
      </div>
      <p className="mt-1 text-[11px] text-[var(--dim)]">
        Warmth {book.regard > 0 ? `+${book.regard}` : book.regard} · Dread {book.dread} · Respect {book.respect}
        {book.loyalty !== null ? ` · Loyalty ${book.loyalty}` : ""}
        {book.kin ? ` · ${book.kin}` : ""} — the percentage is the warmth, remapped: −100 reads 0.0%, +100 reads 100.0%. No hidden numbers.
      </p>
      <button type="button" className="font-display mt-1 text-[10px] font-semibold tracking-widest text-[var(--accent)] uppercase" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? "Hide the ladder & the history" : "The title ladder & the recent shifts"}
      </button>
      {open && (
        <div className="mt-2">
          <ul className="space-y-0.5">
            {book.ladder.map((r) => (
              <li key={r.title} className="flex items-baseline justify-between gap-3 text-[12px]">
                <span className={r.current ? "font-bold" : "text-[var(--dim)]"}>{r.current ? "● " : "○ "}{r.title}</span>
                <span className="text-[var(--dim)]">{r.at}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-[var(--dim)]">Titles read warmth, dread, and respect together — the ladder shows the warmth spine; dread and respect bend it, as the numbers above show.</p>
          {book.trail.length > 0 && (
            <ul className="mt-2 space-y-0.5">
              {book.trail.map((t, i) => (
                <li key={i} className="text-[12px] text-[var(--dim)]">
                  Day {t.day} — standing {t.regard > 0 ? `+${t.regard}` : t.regard} · {t.why}
                </li>
              ))}
            </ul>
          )}
          {book.mendHint && <p className="mt-2 text-[12px] leading-relaxed">{book.mendHint}</p>}
        </div>
      )}
    </div>
  );
}

export function HarborMoodView({ run }: { run: GameState }) {
  const mood = harborMoodBubble(run);
  return (
    <p className="text-[13px] leading-relaxed">
      <span aria-hidden="true">💭 </span>
      <strong>{mood.feeling}.</strong> <span className="text-[var(--dim)]">{mood.why}</span>
    </p>
  );
}

// ---------------- The Library: journal book & family tree ----------------

export function JournalBook({ run }: { run: GameState }) {
  const pages = [...run.journal].reverse();
  const [page, setPage] = useState(0);
  if (pages.length === 0)
    return <p className="text-[14px] text-[var(--dim)]">No pages yet. The journal writes itself when the run crosses a line it can't uncross — the first page is coming.</p>;
  const clamped = Math.min(page, pages.length - 1);
  const entry = pages[clamped]!;
  return (
    <div>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
        <p className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
          Day {entry.day} — page {clamped + 1} of {pages.length}
        </p>
        <p className="font-display mt-2 text-lg font-bold">{entry.title}</p>
        <p className="mt-2 text-[15px] leading-relaxed italic">{entry.text}</p>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" className={btn} disabled={clamped <= 0} onClick={() => setPage(clamped - 1)}>
          ← Newer pages
        </button>
        <span className="text-[12px] text-[var(--dim)]">{pages.length} page{pages.length === 1 ? "" : "s"} in the book</span>
        <button type="button" className={btn} disabled={clamped >= pages.length - 1} onClick={() => setPage(clamped + 1)}>
          Older pages →
        </button>
      </div>
      <p className="mt-2 text-center text-[11px] text-[var(--dim)]">Newest first, the way a life is re-read. Written automatically at the crossings; private; unedited; yours.</p>
    </div>
  );
}

export function FamilyTreePanel({ run }: { run: GameState }) {
  const data = familyTreeData(run);
  const peakByGen = new Map(data.generations.map((g) => [g.gen, g.peak]));
  const gens = [...new Set([...run.lineage.map((l) => l.generation), run.generation])].sort((a, b) => a - b);
  return (
    <div>
      {run.r14.extinctions.length > 0 && (
        <div className="mb-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Closed branches — lines that ended</p>
          <ul className="mt-1.5 space-y-1">
            {run.r14.extinctions.map((e, i) => (
              <li key={i} className="text-[13px] leading-relaxed text-[var(--dim)]">
                <strong className="text-[var(--text)]">{e.name}</strong> — † day {e.day}.{" "}
                {e.chosen
                  ? "Ended by their own free choice: no children, by their word, and the line closed with them."
                  : e.hadChildren
                    ? "The last of the line: every child gone before, no grandchild to carry the name."
                    : "Died childless; the line ended there."}
              </li>
            ))}
          </ul>
        </div>
      )}
      {gens.map((gen) => (
        <div key={gen} className="mt-3">
          <p className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
            Generation {gen}
            {peakByGen.get(gen) ? ` — peak level in this generation: ${peakByGen.get(gen)}` : ""}
          </p>
          <ul className="mt-1 space-y-1.5">
            {run.lineage.filter((l) => l.generation === gen).map((l) => (
              <li key={l.id} className="text-sm leading-relaxed">
                <strong>{l.name}</strong>
                {l.parents ? ` — of ${l.parents}` : ""} · {bornDayText(l.bornDay)}
                {l.diedDay ? ` · † day ${l.diedDay}` : ""}
                <span className="text-[var(--dim)]"> {l.note}</span>
              </li>
            ))}
            {gen === run.generation && (
              <li className="text-sm leading-relaxed">
                <strong>{run.wardenName || "The Warden"}</strong> — holds the seal now · level {wardenLevel(run)}
                {run.partnerId ? ` · beside ${castNameOf(run.partnerId as NpcId) ?? "their partner"}` : ""}
              </li>
            )}
          </ul>
        </div>
      ))}
      <div className="mt-5 space-y-4">
        <p className="font-display text-xs font-bold tracking-widest uppercase">The harbor's families — the houses behind the names</p>
        {data.harborFamilies.map((f) => (
          <div key={f.title}>
            <p className="font-display text-[11px] font-bold tracking-widest text-[var(--accent)] uppercase">{f.title}</p>
            {f.lines.map((line, i) => (
              <p key={i} className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{line}</p>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
