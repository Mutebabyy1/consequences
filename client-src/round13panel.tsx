// Round thirteen panel: THE CHILDREN OF THE SLAIN.
//
// Every child who lost a parent to a named hand, the road they
// chose, and the accounts still open — penance to pay or refuse,
// houses to support, and, when cruelty has priced itself higher
// than blood, the inside door. Nothing here is a revenge timer:
// it is a book of individual decisions, readable at a glance.

import { useState, type ReactNode } from "react";
import type { GameState, SlainChildRecord } from "./game/types";
import { lineageAge } from "./game/slain";
import {
payPenance,
refusePenance,
releaseInsideAlly,
strikeThroughInsideDoor,
supportHouse,
type R13Result,
} from "./game/round13";

type Act = (r: R13Result) => void;

const PATH_FLAVOR: Record<SlainChildRecord["path"], string> = {
  undecided: "Too young, or too newly bereaved, for the harbor to know what this makes them. The decision comes with the years — and with how the killer behaves meanwhile.",
  hate: "The family hate, carried as identity: closed doors, cold schemes, faction pressure, a name spoken coldly at every table. No knife — something slower and wider.",
  revenge: "The knife road. When they are grown and ready, they will come for the killer themselves. Not weather — mail.",
  forgive: "Forgiven — truly, which the harbor trusts least and remembers longest.",
  turned: "Turned on the parent's own memory. The cruelty in that house spent this child's grief long before the killer arrived.",
};

function Row({ state, rec, act }: { state: GameState; rec: SlainChildRecord; act: Act }) {
  const entry = state.lineage.find((e) => e.id === rec.lineageId);
  const age = entry ? lineageAge(state, entry) : null;
  return (
    <li className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
      <p className="text-sm leading-relaxed">
        <strong>{rec.name}</strong>
        {age !== null ? <span className="text-[var(--dim)]"> · {age} years old</span> : null}
        <span className="text-[var(--dim)]">
          {" "}· child of {rec.parentName}
          {rec.parentAlive ? " (still living)" : ` — killed by ${rec.killer === "warden" ? "your hand" : rec.killer}`}
        </span>
      </p>
      <p className="mt-0.5 text-[13px] leading-relaxed">
        <em>{rec.path === "undecided" ? "Still deciding" : rec.path === "hate" ? "Carries the family hate" : rec.path === "revenge" ? "On the knife road" : rec.path === "turned" ? "Turned on the parent's memory" : "Has forgiven"}.</em>{" "}
        <span className="text-[var(--dim)]">{PATH_FLAVOR[rec.path]}</span>
      </p>
      {!rec.parentAlive && !rec.settled && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={state.gold < 15 || rec.lastSupportDay === state.day}
            onClick={() => act(supportHouse(state, rec.lineageId))}
            className="font-display min-h-8 rounded-lg border border-[var(--border)] px-2 py-1 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
          >
            Send support to the house — 15g
          </button>
          {rec.path === "forgive" && rec.penanceGold > 0 && !rec.penanceDone && (
            <>
              <button
                type="button"
                disabled={state.gold < rec.penanceGold}
                onClick={() => act(payPenance(state, rec.lineageId))}
                className="font-display min-h-8 rounded-lg border border-[var(--accent)] px-2 py-1 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
              >
                Pay the penance — {rec.penanceGold}g
              </button>
              <button
                type="button"
                onClick={() => act(refusePenance(state, rec.lineageId))}
                className="font-display min-h-8 rounded-lg border border-[var(--danger)] px-2 py-1 text-[10px] font-semibold tracking-widest uppercase"
              >
                Refuse it
              </button>
            </>
          )}
        </div>
      )}
      {rec.path === "forgive" && rec.penanceDone && (
        <p className="mt-0.5 text-[12px] text-[var(--good)]">The penance stands paid. The forgiveness is unencumbered.</p>
      )}
    </li>
  );
}

export function Round13Panel({ state, act }: { state: GameState; act: Act }): ReactNode {
  const [open, setOpen] = useState(false);
  const records = Object.values(state.r13.slain);
  const ally = state.r13.slain[state.r13.insideAlly];
  const orphans = records.filter((r) => !r.parentAlive);
  const turnedLiving = records.filter((r) => r.parentAlive && r.lineageId !== state.r13.insideAlly);
  if (records.length === 0 && !ally) return null;
  return (
    <section className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]" aria-label="The children of the slain">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="font-display flex min-h-11 w-full items-center justify-between px-3.5 py-2.5 text-left text-[13px] font-bold tracking-widest uppercase"
      >
        <span>
          The children of the slain — who chose what
          {ally ? " · a door stands open" : ""}
          {orphans.some((r) => r.path === "revenge" && !r.settled) ? " · a knife is coming" : ""}
        </span>
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="border-t border-[var(--border)] px-3.5 py-3">
          <p className="text-sm leading-relaxed">
            When a parent dies by a hand, the harbor used to assume the children
            inherited the grudge with the furniture. They don't. Each child
            decides — by their bond with that parent, by how that parent treated
            them, and by how the killer treats the house afterward — and the
            decision can change as the years argue. The family tree keeps every
            road on the record.
          </p>
          {ally && ally.parentAlive && (
            <div className="mt-3 rounded-lg border border-[var(--danger)] bg-[var(--bg)] p-3">
              <p className="text-sm leading-relaxed">
                <strong>The inside door stands open.</strong> {ally.name},{" "}
                {ally.parentName}'s own child, will unbar the house from inside —
                doors, hours, weaknesses — if you will do the ending. The cruelty
                in that house priced itself higher than blood. This is the
                child's choice, made with open eyes; what it costs them, the
                years will say.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => act(strikeThroughInsideDoor(state))}
                  className="font-display min-h-9 rounded-lg bg-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase"
                >
                  Strike through the inside door — {ally.parentName}
                </button>
                <button
                  type="button"
                  onClick={() => act(releaseInsideAlly(state))}
                  className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                >
                  Close it kindly — send the child safe away
                </button>
              </div>
            </div>
          )}
          {orphans.length > 0 && (
            <ul className="mt-3 space-y-2">
              {orphans.map((r) => (
                <Row key={r.lineageId} state={state} rec={r} act={act} />
              ))}
            </ul>
          )}
          {turnedLiving.length > 0 && (
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
              {turnedLiving.map((r) => `${r.name} has broken with ${r.parentName}'s house while the parent still lives — the harbor has noticed, and so has the parent.`).join(" ")}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
