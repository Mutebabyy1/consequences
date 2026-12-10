// Round twenty panels: THE PRESS, UPGRADED (two papers, named
// reporters, developing stories, corrections, the letters page,
// classifieds, interviews, market shocks, the press book), WHO
// KNOWS (the quiet truth held per-person — visible only once the
// Warden has earned the name themselves), and THE AFTERMATH (free
// roam reshaped around the fate the Warden chose).
//
// THE NAME LAW holds here as everywhere: nothing in this file
// speaks the quiet man's name before cassianDiscovered(state).
// And a second silence, stricter: the aftermath's killed branch
// renders NOTHING until the discovery itself has fired in play.
// What is not known is not hinted. It is not even absent in an
// interesting shape. It is simply not on the page.

import { useState, type ReactNode } from "react";
import { cassianDiscovered, CAST, type GameState } from "./game/types";
import { npcName } from "./game/round12";
import { CHILD_YEAR_DAYS } from "./game/round7";
import { PATH_LABEL } from "./game/slain";
import {
KNOWLEDGE_FIGURES,
OUTLETS,
REPORTERS,
cassianFateOf,
gemDecide,
gemVisit,
giveInterview,
jailDismantle,
jailFeedFalse,
jailIntercept,
knowledgeOf,
plantRumor,
shareTruth,
uncoverPuppetTruth,
type R20Result,
} from "./game/round20";

type Act = (r: R20Result) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";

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

const KNOW_BADGE: Record<string, string> = {
  knows: "KNOWS",
  suspects: "SUSPECTS",
  ignorant: "knows nothing",
};

export function Round20Panels({ state, act, busy, group }: { state: GameState; act: Act; busy: boolean; group?: string }) {
  const s = state;
  const [carePick, setCarePick] = useState<string>("");
  const discovered = cassianDiscovered(s);
  const fate = s.freeMode ? cassianFateOf(s) : "";
  const openArcs = s.r20.arcs.filter((a) => a.closedDay === 0);
  const shock = s.r20.marketShock && s.day <= s.r20.marketShock.untilDay ? s.r20.marketShock : null;
  const boyAge = s.r20.gemFound
    ? Math.max(0, Math.floor((s.day - s.r20.gemBornDay) / CHILD_YEAR_DAYS))
    : 0;
  const boyRecord = s.r20.gemFound ? s.r13.slain[`gem-${s.r20.gemBornDay}`] : undefined;
  const livingGivers = CAST.filter((c) => !s.dead.includes(c.id) && c.id !== "cassian");

  return (
    <>
      <Section
        when={!group || group === "gov"}
        title="The Press — two papers, one harbor"
        badge={shock ? "the headlines are moving prices" : openArcs.length ? `${openArcs.length} stor${openArcs.length === 1 ? "y" : "ies"} developing` : undefined}
      >
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          {OUTLETS.crier.name}: {OUTLETS.crier.line} {OUTLETS.gazette.name}: {OUTLETS.gazette.line}{" "}
          Every story in the feed now carries its reporter's byline and a certainty tier —{" "}
          <strong>verified</strong> ink has been checked, a <strong>report</strong> is the paper's
          best account, and a <strong>rumor</strong> is a saying, printed as a saying. Rumors get
          planted in this harbor — by the government, by hands that are never named, and, if you
          choose, by you. When the checking catches up with wrong ink, the correction prints above
          the fold and names what it corrects.
        </p>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {REPORTERS.map((r) => (
            <div key={r.id} className="rounded-lg border border-[var(--border)] px-3 py-2">
              <p className="text-[13px] font-semibold">
                {r.name} <span className="font-normal text-[var(--dim)]">· {OUTLETS[r.outlet].name} · {r.beat}</span>
              </p>
              <p className="text-[12px] text-[var(--dim)]">
                Reliability {r.reliability}/100. {r.note}
              </p>
            </div>
          ))}
        </div>

        {shock && (
          <p className="mt-3 rounded-lg border border-[var(--accent)] px-3 py-2 text-[13px]">
            <strong>On the exchange:</strong> {shock.label} Prices hold the shock until day{" "}
            {shock.untilDay} — buy and sell at Fen's while the ink is hot, or wait for the harbor
            to calm.
          </p>
        )}

        {s.r20.interview && (
          <div className="mt-3 rounded-lg border border-[var(--border)] px-3 py-2">
            <p className="text-[13px] leading-relaxed">
              <strong>A reporter is waiting.</strong> The Crier wants the Warden's own words on:{" "}
              <em>{s.r20.interview.topic}</em>. What you say will be printed and priced by the
              whole harbor. So will a refusal.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} className={btnAccent} onClick={() => act(giveInterview(s, "defiant"))}>
                Answer, defiant
              </button>
              <button type="button" disabled={busy} className={btn} onClick={() => act(giveInterview(s, "humble"))}>
                Answer, humble
              </button>
              <button type="button" disabled={busy} className={btn} onClick={() => act(giveInterview(s, "deflect"))}>
                Deflect, beautifully
              </button>
              <button type="button" disabled={busy} className={btn} onClick={() => act(giveInterview(s, "silence"))}>
                Decline to comment
              </button>
            </div>
          </div>
        )}

        {openArcs.length > 0 && (
          <div className="mt-3">
            <p className="text-[13px] font-semibold">Developing stories</p>
            <ul className="mt-1 space-y-1.5">
              {openArcs.map((a) => (
                <li key={a.id} className="text-[13px] leading-relaxed">
                  <strong>{a.title}</strong>{" "}
                  <span className="text-[var(--dim)]">
                    · opened day {a.openedDay} · {a.stage === 0 ? "first report" : `follow-up ${a.stage} printed`}
                    {a.rumorBorn ? " · began as rumor" : ""}
                    {a.corrected ? " · corrected in print" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {s.r20.letters.length > 0 && (
          <div className="mt-3">
            <p className="text-[13px] font-semibold">The letters page — how the harbor read it</p>
            <ul className="mt-1 space-y-2">
              {[...s.r20.letters].slice(-3).reverse().map((l, i) => (
                <li key={`${l.day}-${i}`} className="border-l-2 border-[var(--border)] pl-3 text-[13px] leading-relaxed text-[var(--dim)]">
                  {l.text} <span className="whitespace-nowrap">· day {l.day}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {s.r20.classifieds.length > 0 && (
          <div className="mt-3">
            <p className="text-[13px] font-semibold">Classifieds &amp; notices</p>
            <ul className="mt-1 space-y-1">
              {s.r20.classifieds.map((c, i) => (
                <li key={`${c.day}-${i}`} className="text-[13px] leading-relaxed">
                  <span className="font-semibold uppercase text-[var(--dim)]">{c.kind} · </span>
                  {c.text}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[13px]">Plant a rumor of your own (10 gold):</span>
          <button type="button" disabled={busy} className={btn} onClick={() => act(plantRumor(s, "chair"))}>
            About the chair
          </button>
          <button type="button" disabled={busy} className={btn} onClick={() => act(plantRumor(s, "council"))}>
            About the Council
          </button>
          <button type="button" disabled={busy} className={btn} onClick={() => act(plantRumor(s, "rival"))}>
            About a rival
          </button>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
          Your public life, bound: <strong>{s.r20.pressBook.length}</strong>{" "}
          {s.r20.pressBook.length === 1 ? "story" : "stories"} about the Warden are kept in the
          press book (read it in the Codex). Corrections printed so far:{" "}
          <strong>{s.r20.rumorsDebunked}</strong> · rumors you have planted:{" "}
          <strong>{s.r20.rumorsPlanted}</strong> · interviews given:{" "}
          <strong>{s.r20.interviewsGiven}</strong> · refusals printed:{" "}
          <strong>{s.r20.refusalsPrinted}</strong>.
        </p>
      </Section>

      {discovered && (
        <Section when={!group || group === "quiet"} title="Who knows — the truth, held per-person" badge={`${KNOWLEDGE_FIGURES.filter((f) => knowledgeOf(s, f.id) === "knows").length} know`}>
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            The government has known from the beginning — that is the standstill's other half.
            Everyone else holds exactly the portion they have earned, been told, or been burned
            into suspecting, and their portion changes as the harbor teaches them. Read this
            page with the law printed on it: <strong>knowing is not immunity</strong>. He has
            maneuvered the knowing for nineteen years — officials, friends, the personally
            convinced — and the only defenses anyone has ever had are attention, clues, and
            paper. A soul marked KNOWS can still be played on any given matter. So can you.
          </p>
          {!s.r20.puppetKnown ? (
            <div className="mt-2">
              <p className="text-[13px] leading-relaxed">
                There is a deeper page under the chair's story — the deepest piece of the whole
                hunt. It opens only once his life is assembled.
              </p>
              <button type="button" disabled={busy} className={btnAccent} onClick={() => act(uncoverPuppetTruth(s))}>
                Read the chair's strings
              </button>
            </div>
          ) : (
            <p className="mt-2 text-[13px] leading-relaxed">
              <strong>The puppet truth is yours:</strong> the chair's holder was never the top of
              this story — moved, funded, and aimed, like everyone who falls into the quiet
              man's weather. Tell the chair itself, below, and a reign will re-read itself.
            </p>
          )}
          <ul className="mt-3 space-y-2.5">
            {KNOWLEDGE_FIGURES.map((f) => {
              const k = knowledgeOf(s, f.id);
              const isChair = !f.id.startsWith("official:") && s.villainId === f.id;
              return (
                <li key={f.id} className="border-b border-[var(--border)] pb-2 last:border-0">
                  <p className="text-sm">
                    <strong>{f.name}</strong>{" "}
                    <span className={k === "knows" ? "font-semibold text-[var(--accent)]" : "text-[var(--dim)]"}>
                      · {KNOW_BADGE[k]}
                    </span>
                    {isChair ? <span className="text-[var(--dim)]"> · holds the chair</span> : ""}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{f.note}</p>
                  {k !== "knows" && (
                    <button
                      type="button"
                      disabled={busy}
                      className={btn}
                      onClick={() => act(shareTruth(s, f.id))}
                    >
                      {isChair && s.r20.puppetKnown ? "Show the chair its strings" : `Carry the truth to ${f.name.split(" ")[0]}`}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {s.freeMode && fate === "jailed" && (
        <Section when={!group || group === "after"} title="The aftermath — a cell with a desk" badge={`network ${Math.round(s.r20.jailNet)}`}>
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            He is in the Salt Cells for the remainder of his life — and a life sentence, for a
            man like that, is a change of office, not an end of work. Information flows in and
            out: letters in laundry seams, calls carried by released men, clerks bought from
            accounts that do not exist. Every play has a fuse of two dawns. Intercept them, feed
            his channels beautiful falsehoods, or buy the network away thread by thread — or
            don't, and read what lands. This does not end. That was the sentence's fine print,
            and yours.
          </p>
          <p className="mt-2 text-sm">
            His network: <strong>{Math.round(s.r20.jailNet)}</strong>/100 · plays stopped:{" "}
            <strong>{s.r20.jailStopped}</strong> · plays landed: <strong>{s.r20.jailLanded}</strong>
            {s.r20.jailIsolated ? " · THE CELL IS ONLY A CELL NOW — the reach is gone for good." : ""}
          </p>
          {s.r20.jailPlots.length > 0 && (
            <ul className="mt-2 space-y-2">
              {s.r20.jailPlots.map((p) => (
                <li key={p.id} className="rounded-lg border border-[var(--border)] px-3 py-2">
                  <p className="text-[13px] leading-relaxed">
                    <strong className="uppercase">{p.kind}</strong>
                    {p.target ? <> · aimed at {npcName(p.target)}</> : ""} · lands at
                    dawn on day {p.dueDay + 1}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{p.text}</p>
                  <button type="button" disabled={busy} className={btnAccent} onClick={() => act(jailIntercept(s, p.id))}>
                    Intercept it
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={busy || s.r20.jailIsolated} className={btn} onClick={() => act(jailDismantle(s))}>
              Buy away a thread (20 gold)
            </button>
            <button type="button" disabled={busy || s.r20.jailIsolated} className={btn} onClick={() => act(jailFeedFalse(s))}>
              Feed his channels a falsehood
            </button>
          </div>
        </Section>
      )}

      {s.freeMode && fate === "free" && discovered && (
        <Section when={!group || group === "after"} title="The aftermath — the door you left open" badge={s.r20.returned ? "he is back" : "he is out there"}>
          <p className="text-[13px] leading-relaxed">
            {s.r20.returned
              ? "He came back — stronger, better funded, better hidden, educated by the season you gave him. His file stands open again where your ending had closed it, and the harbor is billing your mercy at his interest rates. What you do about him now is the rest of your life, the same as it ever was: paper, patience, and the doors that remain."
              : "He is alive, at large, and under no sentence this harbor can serve. Men like that do not retire, and freedom given to him is a loan he collects on his own schedule. He will return — stronger, better prepared, and entirely unsurprised to find you still here. When is his arithmetic, not yours. It always was."}
          </p>
        </Section>
      )}

      {s.freeMode && fate === "killed" && s.r20.gemFound && (
        <Section when={!group || group === "after"} title="The aftermath — the ferry house" badge={`${s.r20.gemName}, ${boyAge}`}>
          <p className="text-[13px] leading-relaxed">
            The harbor's best-kept secret is a person: <strong>{s.r20.gemName}</strong>, nine
            years old when his father died by your hand, hidden above the ferry landing by people
            who never gave the harbor their names. No one else knows — not the government that
            hunted his father, not the Ledger that served him, not one soul in any book but yours.
            He grows on the world's clock now, in the tree, under the same law as every child of
            the slain: what he becomes — hate, forgiveness, the knife, or something entirely his
            own — will be decided by his bond, his father's memory, and how the house that killed
            his father treats him in the years between.
          </p>
          {boyRecord && (
            <p className="mt-2 text-sm">
              His road, so far: <strong>{PATH_LABEL[boyRecord.path]}</strong> · treatment by your
              house: <strong>{boyRecord.treatment}</strong>
              {boyRecord.majority ? " · decided again, as an adult, in his own right" : " · the adult re-decision waits at sixteen"}
            </p>
          )}
          {!s.r20.gemChoice ? (
            <div className="mt-2 space-y-2">
              <p className="text-[13px]">The ferry-woman is dying. The boy needs a house. The choice is yours, and it is a treatment he will weigh for the rest of his life:</p>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" disabled={busy} className={btnAccent} onClick={() => act(gemDecide(s, "taken"))}>
                  Take him into your house
                </button>
                <button type="button" disabled={busy || !carePick} className={btn} onClick={() => act(gemDecide(s, "placed", carePick))}>
                  Place him with…
                </button>
                <select
                  aria-label="Choose who raises the boy"
                  value={carePick}
                  onChange={(e) => setCarePick(e.target.value)}
                  className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-[13px]"
                >
                  <option value="">choose a household…</option>
                  {livingGivers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button type="button" disabled={busy} className={btn} onClick={() => act(gemDecide(s, "left"))}>
                  Leave him at the ferry house
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[13px]">
                He is being raised{" "}
                {s.r20.gemChoice === "taken"
                  ? "in your own house, ward and heir in full standing"
                  : s.r20.gemChoice === "placed"
                    ? `in ${npcName(s.r20.gemCaregiver)}'s household`
                    : "at the ferry house, by the people who hid him"}
                . Visits so far: <strong>{s.r20.gemVisits}</strong>.
              </span>
              <button type="button" disabled={busy} className={btn} onClick={() => act(gemVisit(s))}>
                Visit him
              </button>
            </div>
          )}
        </Section>
      )}
    </>
  );
}
