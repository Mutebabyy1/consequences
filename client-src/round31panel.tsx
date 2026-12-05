// Round thirty-one — the Framing panel (City shelf, beside the
// Wanted book): plant a case with the odds and the sentence
// printed before you commit; tend a live frame against the
// investigation's closing pace; defend yourself when the harbor's
// carpenters build one around you; and read the harbor's own
// frames — planted, convicted, exposed — as they settle.

import { useState } from "react";
import { CAST, type GameState, type NpcId } from "./game/types";
import { Panel } from "./round24panel";
import {
DEFEND_ACTIONS,
FRAME_METHODS,
TEND_ACTIONS,
activeCaseAgainstPlayer,
commitFrame,
defendFrame,
frameMethodOf,
frameOffenseOf,
frameOdds,
frameTargets,
frameableOffenses,
framerDisplay,
pressurePace,
sentenceText,
targetName,
tendFrame,
} from "./game/round31";

type Act = (r: { state: GameState; note: string }) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnDanger =
  "font-display min-h-9 rounded-lg bg-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase disabled:opacity-40";

function Bar({ value, max, color, label }: { value: number; max: number; color?: string; label: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-alt)]" role="img" aria-label={label}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color ?? "var(--accent)" }} />
    </div>
  );
}

const selectCls =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm";

export function FramingPanel({ run, act }: { run: GameState; act: Act }) {
  const frameable = frameableOffenses(run);
  const targets = frameTargets(run);
  const readyOffenses = frameable.filter((f) => f.ready);
  const [offenseId, setOffenseId] = useState<string>(readyOffenses[0]?.offense.id ?? "");
  const [targetId, setTargetId] = useState<string>("");
  const [methodId, setMethodId] = useState<string>("plant");

  const offensePick = frameable.find((f) => f.offense.id === offenseId) ?? readyOffenses[0];
  const targetPick = targets.find((t) => t.id === targetId && !t.blocked) ?? targets.find((t) => !t.blocked);
  const method = frameMethodOf(methodId);
  const odds =
    offensePick?.ready && targetPick
      ? frameOdds(run, offensePick.offense.id, targetPick.id, methodId, offensePick.ready === "borrowed")
      : null;

  const mine = run.r31.cases.filter((c) => c.framer === "warden");
  const mineLive = mine.filter((c) => c.status === "open" || c.status === "convicted");
  const mineSettled = mine.filter((c) => c.status === "exposed" || c.status === "collapsed" || c.status === "served");
  const againstMe = activeCaseAgainstPlayer(run);
  const harbor = run.r31.cases.filter((c) => c.framer !== "warden" && c.target !== "warden");

  return (
    <Panel title="Framing — the planted page">
      <p className="text-[13px] leading-relaxed text-[var(--dim)]">
        A crime can be pinned on somebody who didn't do it — by you, or <em>on</em> you, or between the
        harbor's own souls, by the same rules and the same costs. A frame needs a real crime behind it,
        gold in the work, and a roll of your Speech, Stealth, and Luck. The framed face arrest, a trial
        with the planted evidence weighed, and the Salt Cells for the crime's own tariff. And the term of
        every bargain is printed before you sign it: <strong className="text-[var(--text)]">if a frame is
        exposed, the framer takes the sentence the framed person was going to get</strong> — plus a
        reputation wound, a wanted book on fire, and an exoneration printed where everyone reads.
      </p>

      {againstMe && (
        <section className="mt-4 rounded-lg border-2 border-[var(--danger)] bg-[var(--surface-alt)] px-3 py-2.5" aria-label="A case against you">
          <p className="font-display text-[11px] font-bold tracking-widest text-[var(--danger)] uppercase">
            ⚖ A case is being built against you
          </p>
          <p className="mt-1 text-sm leading-relaxed">
            <strong>{frameOffenseOf(againstMe.offense)?.name ?? againstMe.offense}</strong> — planted by{" "}
            {framerDisplay(againstMe)}, evidence quality {againstMe.quality}.
            {againstMe.status === "convicted"
              ? " The frame held at trial and you are serving its sentence — but the digging does not stop at the cell door, and the investigation keeps closing on your framer from outside too. If the frame breaks, you walk free and the sentence changes hands to them."
              : ` The Watch comes at dawn on day ${againstMe.trialDay || "—"}. If it holds, you face ${sentenceText(againstMe.tariffDays)}.`}
          </p>
          <div className="mt-2">
            <p className="text-[11px] text-[var(--dim)]">
              Your digging toward the truth: {Math.floor(againstMe.dig)}/100 — at 100 you can name the hand and expose it.
            </p>
            <Bar value={againstMe.dig} max={100} color="var(--good)" label={`Digging ${Math.floor(againstMe.dig)} of 100`} />
            <p className="mt-1.5 text-[11px] text-[var(--dim)]">
              The investigation also closes on your framer at about {pressurePace(run, againstMe)} points a dawn
              (pressure {Math.floor(againstMe.pressure)}/100) — time itself is one of your witnesses.
              Disguise, sanctuary, and lying low (the Wanted panel) can make the Watch miss its dawn.
            </p>
          </div>
          {againstMe.status === "open" && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {DEFEND_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={againstMe.defendDay === run.day || run.gold < a.gold}
                  title={a.text}
                  onClick={() => act(defendFrame(run, againstMe.id, a.id, Math.random))}
                  className={btn}
                >
                  {a.name}
                  {a.gold > 0 ? ` · ${a.gold}g` : ""}
                </button>
              ))}
            </div>
          )}
          {againstMe.status === "open" && (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] leading-relaxed text-[var(--dim)]">
              {DEFEND_ACTIONS.map((a) => (
                <li key={a.id}>
                  <strong className="text-[var(--text)]">{a.name}:</strong> {a.text}
                </li>
              ))}
            </ul>
          )}
          {againstMe.status === "convicted" && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {DEFEND_ACTIONS.filter((a) => a.id === "dig").map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={againstMe.defendDay === run.day}
                  title={a.text}
                  onClick={() => act(defendFrame(run, againstMe.id, a.id, Math.random))}
                  className={btn}
                >
                  {a.name} — from inside
                </button>
              ))}
            </div>
          )}
          {againstMe.defendDay === run.day && (
            <p className="mt-1.5 text-[11px] text-[var(--dim)]">You've worked your defense today — one defense a day; the harbor rations noise. Tomorrow, dig again.</p>
          )}
        </section>
      )}

      {mineLive.length > 0 && (
        <section className="mt-4" aria-label="Frames you have planted">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Frames you have planted</p>
          <ul className="mt-2 space-y-2.5">
            {mineLive.map((c) => {
              const pace = pressurePace(run, c);
              return (
                <li key={c.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2.5">
                  <p className="text-sm">
                    <strong>{targetName(run, c.target)}</strong> — {frameOffenseOf(c.offense)?.name ?? c.offense},{" "}
                    {c.status === "convicted"
                      ? `convicted, serving ${sentenceText(c.imposedDays)} (free at dawn on day ${c.releaseDay})`
                      : `awaiting the bench (trial at dawn on day ${c.trialDay})`}
                  </p>
                  <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] text-[var(--dim)]">Evidence quality {c.quality} — how well the plant holds together</p>
                      <Bar value={c.quality} max={100} color="var(--good)" label={`Evidence quality ${c.quality}`} />
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--danger)]">
                        Exposure pressure {Math.floor(c.pressure)}/100 — closing ≈{pace}/dawn
                        {pace > 0 ? `, roughly ${Math.max(1, Math.ceil((100 - c.pressure) / pace))} dawns at this pace` : ""}
                      </p>
                      <Bar value={c.pressure} max={100} color="var(--danger)" label={`Exposure pressure ${Math.floor(c.pressure)} of 100`} />
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--dim)]">
                    Loose ends {c.looseEnds} · alibi {c.alibi}
                    {c.intermediary ? " · runs through an intermediary (pace halved; the cut-out can talk)" : ""} ·{" "}
                    {targetName(run, c.target)}'s own digging: {Math.floor(c.dig)}/100.
                    If this is exposed, <strong className="text-[var(--text)]">you take {sentenceText(c.imposedDays > 0 ? c.imposedDays : c.tariffDays)}</strong> and your name pays in the open.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {TEND_ACTIONS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        disabled={c.tendDay === run.day || run.gold < a.gold || (a.id === "witness" && c.looseEnds <= 0) || (a.id === "intermediary" && c.intermediary)}
                        title={a.text}
                        onClick={() => act(tendFrame(run, c.id, a.id, Math.random))}
                        className={btn}
                      >
                        {a.name}
                        {a.gold > 0 ? ` · ${a.gold}g` : ""}
                      </button>
                    ))}
                  </div>
                  {c.tendDay === run.day && (
                    <p className="mt-1.5 text-[11px] text-[var(--dim)]">Tended today — one tending per case per day. Framing is patient work.</p>
                  )}
                </li>
              );
            })}
          </ul>
          <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] leading-relaxed text-[var(--dim)]">
            {TEND_ACTIONS.map((a) => (
              <li key={a.id}>
                <strong className="text-[var(--text)]">{a.name}:</strong> {a.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-4" aria-label="Plant a frame">
        <p className="font-display text-[11px] font-bold tracking-widest uppercase">Plant a frame</p>
        {run.sentence > 0 ? (
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">From inside the Salt Cells, your hands are counted at every bell. Frames are planted by free hands.</p>
        ) : readyOffenses.length === 0 ? (
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            No crime can be pinned yet. A frame needs a real crime behind it: do one of the harbor's crimes
            (the Undertakings, in the Deep Game) within the week, do a killing by your own hand, or grow a
            wanted book to heat 20+ and borrow its evidence. The harbor frames with what exists — it invents nothing.
          </p>
        ) : (
          <>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-[var(--dim)] uppercase">The crime</span>
                <select aria-label="The crime to pin" className={selectCls} value={offensePick?.offense.id ?? ""} onChange={(e) => setOffenseId(e.target.value)}>
                  {frameable.map((f) => (
                    <option key={f.offense.id} value={f.offense.id} disabled={!f.ready}>
                      {f.offense.name}
                      {f.ready === "borrowed" ? " (borrowed evidence)" : ""}
                      {!f.ready ? " — not available" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-[var(--dim)] uppercase">The framed</span>
                <select aria-label="Who to frame for this crime" className={selectCls} value={targetPick?.id ?? ""} onChange={(e) => setTargetId(e.target.value)}>
                  {targets.map((t) => (
                    <option key={t.id} value={t.id} disabled={!!t.blocked}>
                      {CAST.find((c) => c.id === t.id)?.name ?? t.id}
                      {t.blocked ? " — can't be framed" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-[var(--dim)] uppercase">The method</span>
                <select aria-label="The framing method" className={selectCls} value={methodId} onChange={(e) => setMethodId(e.target.value)}>
                  {FRAME_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.gold}g
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {offensePick && (
              <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
                {offensePick.reason} {offensePick.offense.detail}
              </p>
            )}
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">{method.text}</p>
            {(() => {
              const blockedReason = targetPick ? null : "Every soul in the harbor is beyond framing right now — dead, celled, your own, or already carrying a case.";
              return odds ? (
                <div className="mt-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5">
                  <p className="text-sm leading-relaxed">
                    The honest arithmetic: <strong>{Math.round(odds.chance * 100)}%</strong> the frame takes hold · evidence
                    quality <strong>{odds.quality}</strong> · the investigation will close at about{" "}
                    <strong>{odds.pace} points a dawn</strong>. If it holds, {targetName(run, targetPick!.id)} serves{" "}
                    <strong>{sentenceText(odds.tariffDays)}</strong> for your deed.{" "}
                    <strong className="text-[var(--danger)]">
                      If it is exposed, that sentence is yours instead — plus −18 reputation, −8 karma, and +30 heat.
                    </strong>{" "}
                    The cost is {method.gold} gold and −7 karma either way: the true ledger collects for attempts too.
                  </p>
                  <button
                    type="button"
                    disabled={run.gold < method.gold || run.arrestPending}
                    onClick={() =>
                      act(commitFrame(run, offensePick!.offense.id, targetPick!.id as NpcId, methodId, Math.random))
                    }
                    className={btnDanger + " mt-2.5"}
                  >
                    Plant it on {targetName(run, targetPick!.id)} · {method.gold}g
                  </button>
                  {run.gold < method.gold && (
                    <p className="mt-1.5 text-[11px] text-[var(--dim)]">You don't have the {method.gold} gold this method costs.</p>
                  )}
                  {run.arrestPending && (
                    <p className="mt-1.5 text-[11px] text-[var(--dim)]">Your own trial waits — there is no planting while the Watch is at your door.</p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-sm text-[var(--dim)]">{blockedReason}</p>
              );
            })()}
            <div className="mt-2">
              <p className="text-[11px] font-semibold text-[var(--dim)]">Why somebody can't be framed:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-relaxed text-[var(--dim)]">
                {targets.filter((t) => t.blocked).slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <strong className="text-[var(--text)]">{CAST.find((c) => c.id === t.id)?.name ?? t.id}:</strong> {t.blocked}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>

      {harbor.length > 0 && (
        <section className="mt-4" aria-label="The harbor's own frames">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">The harbor's own frames</p>
          <ul className="mt-2 space-y-1.5">
            {harbor.slice(-6).map((c) => (
              <li key={c.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">
                <strong>{targetName(run, c.target)}</strong> — {frameOffenseOf(c.offense)?.name ?? c.offense},{" "}
                {c.status === "open" && `planted by ${framerDisplay(c)}, awaiting the bench`}
                {c.status === "convicted" && `convicted on a plant by ${framerDisplay(c)} — serving ${sentenceText(c.imposedDays)}`}
                {c.status === "exposed" && `EXPOSED: ${framerDisplay(c)} planted it and took the sentence — ${sentenceText(c.imposedDays > 0 ? c.imposedDays : c.tariffDays)}`}
                {c.status === "collapsed" && "collapsed at trial — the bench found the seams"}
                {c.status === "served" && "served in full on a planted page"}
                <span className="text-[var(--dim)]"> · evidence {c.quality} · pressure {Math.floor(c.pressure)}/100 · digging {Math.floor(c.dig)}/100</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {mineSettled.length > 0 && (
        <section className="mt-4" aria-label="Your settled frames">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Your settled frames</p>
          <ul className="mt-2 space-y-1.5">
            {mineSettled.slice(-5).map((c) => (
              <li key={c.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">
                <strong>{targetName(run, c.target)}</strong> — {frameOffenseOf(c.offense)?.name ?? c.offense}:{" "}
                {c.status === "exposed" && `exposed — you took the sentence (${sentenceText(c.imposedDays > 0 ? c.imposedDays : c.tariffDays)}) and the name that came with it`}
                {c.status === "collapsed" && "collapsed at trial — the bench found the seams"}
                {c.status === "served" && `served in full by ${targetName(run, c.target)} — your deed, their days, every one of them`}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-4 text-[12px] leading-relaxed text-[var(--dim)]">
        The book so far: {run.r31.stats.planted} planted by you · {run.r31.stats.convicted} convicted ·{" "}
        {run.r31.stats.served} served in full · {run.r31.stats.exposed} of yours exposed · you have been
        framed {run.r31.stats.framed} time{run.r31.stats.framed === 1 ? "" : "s"} and exonerated{" "}
        {run.r31.stats.exonerated}. Nobody in Vesskar frames for free, and nobody frames forever.
      </p>
    </Panel>
  );
}
