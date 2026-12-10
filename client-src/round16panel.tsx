// Round sixteen panel: BRINGING THEM DOWN — the villain book.
// Every holder of the chair, beatable by four named routes with
// visible steps; the lieutenants with paths of their own; and the
// quiet man, beaten in his own register: verified proof.

import { useState, type ReactNode } from "react";
import { cassianDiscovered, quietRedact, type GameState } from "./game/types";
import { npcName, wardenProwess } from "./game/round12";
import { SHADOW_CLUES, clueById } from "./game/round8";
import {
LIEUTENANT_IDS,
bringToTrial,
buyLedgerDebt,
callInDebts,
caseEvidence,
caseTheChair,
chairHolder,
chairRoutes,
chairStrength,
checkLead,
gatherWitness,
holderTemperament,
lieutenantDown,
moveOnLieutenant,
proofScore,
raiseTheRot,
stealLedgerPage,
strikeTheChair,
trialThreshold,
turnContingency,
unmaskCassian,
verifyClue,
type R16Result,
} from "./game/round16";

type Act = (r: R16Result) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";
const btnDanger =
  "font-display min-h-9 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[var(--danger)] uppercase disabled:opacity-40";

function Section({ title, badge, children, when = true }: { title: string; badge?: string; children: ReactNode; when?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!when) return null;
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
          {badge ? <span className="ml-2 text-[var(--accent)] normal-case">{badge}</span> : ""}
        </span>
        <span aria-hidden>{open ? "▾" : "▸"}</span>
      </button>
      {open && <div className="border-t border-[var(--border)] px-3.5 py-3">{children}</div>}
    </section>
  );
}

function Steps({ steps }: { steps: { label: string; done: boolean }[] }) {
  return (
    <ul className="mt-1.5 space-y-1">
      {steps.map((st, i) => (
        <li key={i} className="flex gap-2 text-[13px] leading-relaxed">
          <span aria-hidden className={st.done ? "text-[var(--good)]" : "text-[var(--dim)]"}>
            {st.done ? "✓" : "○"}
          </span>
          <span className={st.done ? "" : "text-[var(--dim)]"}>{st.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function Round16Panels({ state, act, busy, group }: { state: GameState; act: Act; busy: boolean; group?: string }) {
  const s = state;
  const holder = chairHolder(s);
  const temp = holderTemperament(s);
  const routes = chairRoutes(s);
  const holderIsWarden = holder.id === "warden" || !holder.id;
  const chairGone = s.flags.includes("chair_empty");
  const proof = proofScore(s);
  const nameVerified = s.r16.verifiedClues.includes("true_name");

  return (
    <>
      <Section
        when={!group || group === "chair"}
        title="Bringing them down — the chair"
        badge={holderIsWarden ? "the chair is yours" : chairGone ? "the chair stands empty" : `held by ${holder.name}`}
      >
        {holderIsWarden ? (
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            You hold the chair. There is no villain above you to bring
            down — only the harbor below, deciding what you are. The
            routes in this book now describe how it could be done to
            you, which the wise holder reads carefully.
          </p>
        ) : chairGone ? (
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            The chair stands empty — brought down by your hand, and no
            successor left standing. The campaign's main objective is
            answered. Vesskar is, for the first time in thirty years, a
            harbor with no Creditor in it.
          </p>
        ) : (
          <>
            <p className="text-sm leading-relaxed">
              <strong>{holder.name}</strong>, {holder.title}. Chair's
              strength {Math.round(chairStrength(s))} against your
              prowess {Math.round(wardenProwess(s))} — before casing,
              doors, and flanks are counted.
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{temp.label}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Four roads bring a chair down. All four are real, all four
              are priced in things you can earn, and burning one never
              closes the last: adaptation raises costs, it does not
              lock doors. Chairs brought down by your hand so far:{" "}
              {s.r16.chairFalls}.
            </p>

            {routes.map((r) => (
              <div key={r.id} className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="font-display text-[12px] font-bold tracking-widest uppercase">
                  {r.name}
                  {r.ready ? <span className="ml-2 text-[var(--good)]">— ready</span> : ""}
                </p>
                <Steps steps={r.steps} />
                <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--dim)]">{r.note}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {r.id === "blade" && (
                    <>
                      <button type="button" disabled={busy} onClick={() => act(caseTheChair(s))} className={btn}>
                        Case the house · 10g
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(strikeTheChair(s))} className={btnDanger}>
                        Strike the chair
                      </button>
                    </>
                  )}
                  {r.id === "law" && (
                    <>
                      <button type="button" disabled={busy} onClick={() => act(gatherWitness(s))} className={btn}>
                        Stand a witness ready · 15g
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(stealLedgerPage(s))} className={btn}>
                        Take a page of the book · 25g
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(turnContingency(s))} className={btn}>
                        Turn a contingency
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(bringToTrial(s))} className={btnAccent}>
                        Bring them to trial · case {caseEvidence(s)}/{trialThreshold(s)}
                      </button>
                    </>
                  )}
                  {r.id === "purse" && (
                    <>
                      <button type="button" disabled={busy} onClick={() => act(buyLedgerDebt(s))} className={btn}>
                        Buy a Ledger debt · 70g
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(callInDebts(s))} className={btnAccent}>
                        Call the debts in
                      </button>
                    </>
                  )}
                  {r.id === "rot" && (
                    <button type="button" disabled={busy} onClick={() => act(raiseTheRot(s))} className={btnAccent}>
                      Let the house fall
                    </button>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </Section>

      <Section when={!group || group === "chair"} title="The lieutenants — Corin Ash & the Widow Lace" badge="each one down weakens the chair">
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          The chair's flanks. Kill them, expose them, flip them, or
          ruin them — every one down strips +8 from the chair's
          strength, cracks the Ledger's standing, and opens the rot.
          Their own children, if the book has them, will choose their
          own roads about it afterward.
        </p>
        {LIEUTENANT_IDS.map((id) => {
          const down = lieutenantDown(s, id);
          return (
            <div key={id} className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="font-display text-[12px] font-bold tracking-widest uppercase">
                {npcName(id)}
                {down ? <span className="ml-2 text-[var(--good)]">— {down}</span> : ""}
              </p>
              {!down && (
                <>
                  <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                    {id === "corin"
                      ? "The chair's bookkeeper and quiet knife. His weakness is paper: everything he is, is written somewhere."
                      : "The chair's spymistress of widows and whispers. Her weakness is arithmetic: she has run the numbers on the chair's future more honestly than the chair has."}{" "}
                    Your regard with them: {Math.round(s.relationships[id] ?? 0)} (a flip
                    lands at 15+). The Watch's heat on them: {Math.round(s.r14.npcHeat[id] ?? 0)} (exposure
                    lands at 25+, or with a witness standing ready).
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button type="button" disabled={busy} onClick={() => act(moveOnLieutenant(s, id, "kill"))} className={btnDanger}>
                      Kill
                    </button>
                    <button type="button" disabled={busy} onClick={() => act(moveOnLieutenant(s, id, "expose"))} className={btn}>
                      Expose
                    </button>
                    <button type="button" disabled={busy} onClick={() => act(moveOnLieutenant(s, id, "flip"))} className={btn}>
                      Flip
                    </button>
                    <button type="button" disabled={busy} onClick={() => act(moveOnLieutenant(s, id, "ruin"))} className={btn}>
                      Ruin · 60g
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </Section>

      <Section
        when={!group || group === "quiet"}
        title={cassianDiscovered(s) ? "The quiet man — the case against Cassian Wren" : "The quiet man — the case against the hand in the dark"}
        badge={s.r16.cassianDone ? `dealt with: ${s.r16.cassianDone}` : `proof ${proof}`}
      >
        {s.r16.cassianDone ? (
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            Dealt with — {s.r16.cassianDone} — by verified paper and
            your own choice of ending. The weather over Vesskar is
            different now, permanently, and the harbor knows whose hand
            changed it.
          </p>
        ) : (
          <>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              He is not beaten with a blade. He is beaten with proof:
              clues from the Deep Game, verified one by one at the
              Temple vault (12 gold, one a dawn), until the file is
              heavier than his courtesy. He fights back in his own
              register — planted leads, forged paper, witnesses who owe
              him. A plant seen through is worth proof too: only a real
              pattern needs defending. Expose him at proof 8 with his
              true name verified. Drive him out at 6. Bargain at 4 — if
              your soul can afford his prices.
            </p>
            <p className="mt-2 text-sm">
              Proof: <strong>{proof}</strong> · verified facts {s.r16.verifiedClues.length} of{" "}
              {SHADOW_CLUES.length} · plants seen through {s.r16.counterproof}
              {nameVerified ? " · his true name stands verified" : ""}
            </p>
            {s.shadow.clues.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {s.shadow.clues.map((cid) => {
                  const verified = s.r16.verifiedClues.includes(cid);
                  return (
                    <li key={cid} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5">
                      <span className="text-[13px]">
                        {quietRedact(clueById(cid)?.title ?? cid, s)}
                        {verified ? <span className="text-[var(--good)]"> · verified</span> : ""}
                      </span>
                      {!verified && (
                        <button type="button" disabled={busy} onClick={() => act(verifyClue(s, cid))} className={btn}>
                          Verify · 12g
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {s.r16.falseLeads.length > 0 && (
              <div className="mt-3">
                <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                  Unverified tips — some of these are his
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {s.r16.falseLeads.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5">
                      <span className="text-[13px]">{l.title}</span>
                      <button type="button" disabled={busy} onClick={() => act(checkLead(s, l.id))} className={btn}>
                        Check it · 8g
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(unmaskCassian(s, "expose"))} className={btnAccent}>
                Expose him · proof 8 + his true name
              </button>
              <button type="button" disabled={busy} onClick={() => act(unmaskCassian(s, "drive"))} className={btn}>
                Drive him out · proof 6
              </button>
              <button type="button" disabled={busy} onClick={() => act(unmaskCassian(s, "bargain"))} className={btnDanger}>
                Strike his bargain · proof 4
              </button>
            </div>
          </>
        )}
      </Section>
    </>
  );
}
