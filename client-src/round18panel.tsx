// Round eighteen panels: THE RECKONING BOOK — the government's
// two karmas and its fall (exposure, collapse, the law, the quiet
// vote), the Rule that follows (rule it yourself on karma, seat an
// ally, seat your own child — and watch what their nature makes of
// it), the Investigation (leads from the harbor's mouths — some of
// them lies — and the staged hunt for the quiet man's whole
// truth), and the world's own book on its people.
//
// THE NAME LAW: nothing in this file speaks the quiet man's name
// until cassianDiscovered(state) is true. Before that he is what
// the harbor calls him: a hand, a figure, weather.

import { useState, type ReactNode } from "react";
import { cassianDiscovered, type GameState } from "./game/types";
import { OFFICIALS, officialState } from "./game/round17";
import { npcName } from "./game/round12";
import {
CASSIAN_LIFE_STORY,
CASSIAN_TRUE_INTENTION,
accuseFromLead,
arrestOfficial,
assembleTheTruth,
attributeChain,
deposeRuler,
discardLead,
driftLabel,
exposeComeback,
finalReckoning,
followLead,
forceResignation,
govEventById,
govKarmaView,
huntStage,
installRuler,
intentionsMissing,
offerDeniableDoor,
officialsDownCount,
publishTrueKarma,
rageTargetName,
rescueTheTaken,
resolveGovEvent,
seekLead,
serveTheWrit,
setMachinery,
standstillActive,
theQuietVote,
turnedOfficialsCount,
verifyLead,
warnTheQuietMan,
type R18Result,
} from "./game/round18";

type Act = (r: R18Result) => void;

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

export function Round18Panels({ state, act, busy, group }: { state: GameState; act: Act; busy: boolean; group?: string }) {
  const s = state;
  const [allyPick, setAllyPick] = useState<string>("");
  const [childPick, setChildPick] = useState<string>("");
  const view = govKarmaView(s);
  const discovered = cassianDiscovered(s);
  const stage = huntStage(s);
  const reg = s.r18.regime;
  const fallen = s.r18.govFallen !== "";
  const grownChildren = s.children.filter((c) => c.alive && c.ageYears >= 16);
  const pendingEvent = reg?.pendingEvent ? govEventById(reg.pendingEvent) : undefined;
  const openLeads = s.r18.leads.filter((l) => l.status === "open" || l.status === "verified");

  return (
    <>
      <Section
        when={!group || group === "gov"}
        title="The government — two karmas"
        badge={fallen ? `fallen, by ${s.r18.govFallen}` : `public ${view.publicKarma}${view.trueKarma !== null ? ` · true ${view.trueKarma}` : ""}`}
      >
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          The government runs this society off karma — and holds the worst true karma in the
          harbor, second only to one man. It can afford to: it keeps the score. Registry clerks
          re-score its file, the Crier leans its headlines, amnesties wash the public page — so
          the Council's <strong>public</strong> number stays beloved whatever it does, while its{" "}
          <strong>true</strong> number is earned in the Ward, the steering, and the deals in the
          dark. The fakery is also the weakness: re-scoring requires bookkeeping, bookkeeping is
          paper, and paper can be held, printed, and served.
        </p>
        <p className="mt-2 text-sm">
          Public karma (manufactured): <strong>{view.publicKarma}</strong> · True karma:{" "}
          <strong>{view.trueKarma !== null ? view.trueKarma : "unknown — find the Registry"}</strong>
          {view.trueKarma !== null ? <> · the lie is <strong>{view.gap}</strong> points wide</> : ""}
          {" "}· karma paper held: <strong>{s.r18.karmaPaper}</strong>
          {" "}· machinery: <strong>{view.machineryWorking ? "running" : "broken"}</strong>
        </p>
        {!fallen && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} onClick={() => act(publishTrueKarma(s))} className={btnAccent}>
              Print the true number
            </button>
          </div>
        )}
        {!fallen ? (
          <div className="mt-3 space-y-2 text-[13px] leading-relaxed">
            <p>
              <strong>The fall — four roads, all real:</strong> (1) <em>Exposure</em> — complete the
              shadow missions and expose the government (the Keystone panel); in daylight its
              approval cannot hold. (2) <em>Collapse</em> — drive its approval to the floor (10 or
              under) and keep it there two dawns; the streets stop believing. (3) <em>The law</em> —
              remove every head of the state (dead, celled, resigned, or turned: {officialsDownCount(s)} of{" "}
              {OFFICIALS.length} so far), then serve the writ. (4) <em>The quiet vote</em> — turn
              three officials ({turnedOfficialsCount(s)} of 3) and let the house vote its own
              shadow out.
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(serveTheWrit(s))} className={btn}>
                Serve the writ (the law)
              </button>
              <button type="button" disabled={busy} onClick={() => act(theQuietVote(s))} className={btn}>
                Call the quiet vote (the coup)
              </button>
            </div>
            <ul className="space-y-1.5">
              {OFFICIALS.map((o) => {
                const st = officialState(s, o.id);
                return (
                  <li key={o.id} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5">
                    <span className="text-[13px]">
                      <strong>{o.name}</strong> — {o.office} ·{" "}
                      {st.fate ? `fate: ${st.fate}` : st.turned ? "turned against the shadow" : "standing"}
                      {st.blackmailed ? " · blackmailed" : ""}
                    </span>
                    {st.fate === "" && (
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        <button type="button" disabled={busy} onClick={() => act(arrestOfficial(s, o.id))} className={btn}>
                          Arrest on shadow paper
                        </button>
                        <button type="button" disabled={busy} onClick={() => act(forceResignation(s, o.id))} className={btn}>
                          Force resignation
                        </button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
            Fallen on day {s.r18.govFallenDay}, by {s.r18.govFallen}. The Registry's pen is on the
            table. What rules Vesskar next is decided below — by your hand, which is the entire
            difference between this government and the last one.
          </p>
        )}
      </Section>

      <Section
        when={!group || group === "gov"}
        title="The Rule — who governs Vesskar"
        badge={reg ? `${reg.rulerName} · drift ${Math.round(reg.drift)}` : fallen ? "the chair is empty" : "the old government stands"}
      >
        {!fallen ? (
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            The old government still stands. When it falls — and the panel above keeps the four
            roads — this is where the harbor's next government is seated: by you, in daylight,
            on karma, as every government here is. Choose the ruler knowing they are a person,
            not a policy: their nature will pull the reign every dawn, and a bad install becomes
            the harbor's next problem.
          </p>
        ) : !reg ? (
          <>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              The chair is empty and the interregnum prices the vacancy daily. Seat a ruler:
              yourself — still on karma, with the machinery's temptations now priced in YOUR
              name; a sworn ally — whose interests and intentions are their own; or your own
              grown child — your blood, their nature. There is no fourth option that is not also
              a choice.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(installRuler(s, "warden", "warden"))} className={btnAccent}>
                Rule it myself
              </button>
              <select
                aria-label="Choose an ally to seat"
                value={allyPick}
                onChange={(e) => setAllyPick(e.target.value)}
                className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
              >
                <option value="">Seat an ally…</option>
                {s.allies.filter((a) => !s.dead.includes(a)).map((a) => (
                  <option key={a} value={a}>{npcName(a)}</option>
                ))}
              </select>
              <button type="button" disabled={busy || !allyPick} onClick={() => act(installRuler(s, "ally", allyPick))} className={btn}>
                Seat this ally
              </button>
              <select
                aria-label="Choose a grown child to seat"
                value={childPick}
                onChange={(e) => setChildPick(e.target.value)}
                className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
              >
                <option value="">Seat my child…</option>
                {grownChildren.map((c) => (
                  <option key={c.id} value={c.id}>{c.name || "Unnamed"} (age {Math.floor(c.ageYears)})</option>
                ))}
              </select>
              <button type="button" disabled={busy || !childPick} onClick={() => act(installRuler(s, "child", childPick))} className={btn}>
                Seat this child
              </button>
            </div>
            {s.allies.length === 0 && grownChildren.length === 0 && (
              <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
                You have no sworn ally and no grown child — for now, the chair can only be yours,
                or empty. Both of those are also answers.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm">
              <strong>{reg.rulerName}</strong> rules —{" "}
              {reg.kind === "warden" ? "you, in your own name" : reg.kind === "ally" ? "your installed ally" : "your own child, seated by your hand"}{" "}
              since day {reg.sinceDay}. The reign: <strong>{driftLabel(reg.drift)}</strong> (drift{" "}
              {Math.round(reg.drift)}, pulled by a nature of {Math.round(reg.nature)}) · stability{" "}
              <strong>{Math.round(reg.stability)}</strong> · approval{" "}
              <strong>{Math.round(s.r17.approval)}</strong> · public karma{" "}
              <strong>{Math.round(reg.publicKarma)}</strong>
              {reg.kind === "warden" ? <> · your true karma: <strong>{Math.round(s.karma)}</strong></> : ""}
              {" "}· the machinery: <strong>{reg.useMachinery ? "RUNNING — the public number is managed" : "stopped — the public number is the true one"}</strong>
            </p>
            {reg.becameVillain && (
              <p className="mt-2 rounded-lg border border-[var(--danger)] px-2.5 py-1.5 text-[13px] leading-relaxed">
                The install has become the harbor's next villain. This is no longer your
                government; it is your problem, wearing a seal.
              </p>
            )}
            {reg.kind === "warden" && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" disabled={busy} onClick={() => act(setMachinery(s, !reg.useMachinery))} className={btn}>
                  {reg.useMachinery ? "Stop the machinery — rule as I am" : "Keep the machinery — manage my number"}
                </button>
              </div>
            )}
            {pendingEvent ? (
              <div className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                  A question of the reign — {pendingEvent.title}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed">{pendingEvent.text}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {pendingEvent.choices.map((c) => (
                    <button key={c.id} type="button" disabled={busy} onClick={() => act(resolveGovEvent(s, c.id))} className={btn}>
                      {c.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[12px] text-[var(--dim)]">Unanswered questions curdle in three dawns (stability −4).</p>
              </div>
            ) : (
              <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
                No question of state is waiting. The reign's crises keep office hours; the next
                arrives with a dawn.
              </p>
            )}
            {reg.kind !== "warden" && (
              <div className="mt-2">
                <button type="button" disabled={busy} onClick={() => act(deposeRuler(s))} className={btnDanger}>
                  Depose {reg.rulerName}
                </button>
              </div>
            )}
          </>
        )}
      </Section>

      <Section
        when={!group || group === "quiet"}
        title="The Investigation — leads & the hunt"
        badge={`stage ${stage} of 4 · ${openLeads.length} lead${openLeads.length === 1 ? "" : "s"} open`}
      >
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          The hunt is staged and every stage is paper: <strong>1.</strong> faint leads — the
          harbor's mouths offer them, and not all of them deserve you; <strong>2.</strong>{" "}
          verified evidence — clues checked at the Temple vault until they hold, and with
          them the standstill's shape: who holds the secrets, and why no one can move;{" "}
          <strong>3.</strong> a life story — the lineage truth, assembled from documents that
          agree: whose blood, whose machine, whose refusal; <strong>4.</strong> the intentions
          themselves — what he actually wants, real and specific and waiting at the end of the
          evidence, not behind luck. A lead's truth never changes once spoken. Verify
          before you accuse: a public accusation on a false lead is charged to the accuser's
          karma, in full, in public.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => act(seekLead(s))} className={btnAccent}>
            Work the harbor's mouths · 8g
          </button>
          <button type="button" disabled={busy} onClick={() => act(assembleTheTruth(s))} className={btn}>
            Assemble the whole truth (stage 4)
          </button>
        </div>
        {s.r18.leads.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {s.r18.leads.map((l) => (
              <li key={l.id} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5">
                <p className="text-[13px] leading-relaxed">
                  <span className="text-[var(--dim)]">Day {l.day} · {l.giverName} · on {l.topic === "government" ? "the government" : "the dark"} — </span>
                  {l.text}
                </p>
                <p className="text-[12px] text-[var(--dim)]">
                  {l.status === "discarded" || l.status === "followed" || l.status === "accused"
                    ? `Spent — ${l.status}.`
                    : l.truthKnown
                      ? `Verified: ${l.truth === "true" ? "TRUE — it holds at every checking" : l.truth === "mistaken" ? "MISTAKEN — honestly wrong; acting on it would have been your sin" : "PLANTED — built to send you wrong; seen through, it is proof (+1)"}.`
                      : "Unverified. It could be true, mistaken, or planted — in proportions nobody publishes."}
                </p>
                {(l.status === "open" || l.status === "verified") && (
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {!l.truthKnown && (
                      <button type="button" disabled={busy} onClick={() => act(verifyLead(s, l.id))} className={btn}>
                        Verify · 10g
                      </button>
                    )}
                    <button type="button" disabled={busy} onClick={() => act(followLead(s, l.id))} className={btn}>
                      Follow it quietly
                    </button>
                    <button type="button" disabled={busy} onClick={() => act(accuseFromLead(s, l.id))} className={btnDanger}>
                      Accuse publicly on it
                    </button>
                    <button type="button" disabled={busy} onClick={() => act(discardLead(s, l.id))} className={btn}>
                      Discard
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
          Book so far: {s.r18.leadsVerified} verified · {s.r18.leadsFollowed} true leads followed ·{" "}
          {s.r18.plantsSeen} plants seen through · {s.r18.accusationsMade} accusations made ·{" "}
          {s.r18.falseAccusations} false (each one charged to your karma, as the law requires).
        </p>
        {s.r18.lifeStoryKnown && (
          <div className="mt-3">
            <p className="font-display text-[11px] font-bold tracking-widest uppercase">
              Stage three — a life, in paper
            </p>
            {CASSIAN_LIFE_STORY.map((p, i) => (
              <p key={i} className="mt-1.5 text-[13px] leading-relaxed">{p}</p>
            ))}
          </div>
        )}
        {s.r18.intentionsKnown ? (
          <div className="mt-3">
            <p className="font-display text-[11px] font-bold tracking-widest uppercase">
              Stage four — the whole truth
            </p>
            {CASSIAN_TRUE_INTENTION.map((p, i) => (
              <p key={i} className="mt-1.5 text-[13px] leading-relaxed">{p}</p>
            ))}
          </div>
        ) : (
          s.r18.lifeStoryKnown && (
            <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
              The last stage still needs: {intentionsMissing(s).join("; ")}.
            </p>
          )
        )}
      </Section>

      {discovered ? (
        <Section
          when={!group || group === "quiet"}
        title="After the name — his way back"
          badge={`standing ${Math.round(s.r18.cassianStanding)} · public karma ${Math.round(s.r18.cassianPublicKarma)}`}
        >
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Discovery cost him what being known always costs: his standing crashed, the harbor's
            unexamined trust withdrew, and his public karma — a saint's number since he was
            seventeen — cratered. It did not finish him. A man played by his own rules claws back: scapegoats
            fed to the Crier, charity performed in good light, witnesses whose memories improve,
            frames built around the investigator. Every recovery play is made in the open now —
            and a play made in the open is evidence, and evidence can be burned in print. Let his
            standing recover and the harbor will not hold a reckoning against him; burn it down
            and, with the whole truth known, the standstill itself can be ended.
          </p>
          <p className="mt-2 text-sm">
            His standing: <strong>{Math.round(s.r18.cassianStanding)}/100</strong> · open plays
            made: <strong>{s.r18.openPlays}</strong> · recovery plays on record:{" "}
            <strong>{s.r18.comebackMoves.length}</strong> · plays you have burned:{" "}
            <strong>{s.r18.comebacksExposed}</strong>
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
            His karma is <strong>laundered</strong>: his deeds are done by other hands —
            proxies, debtors, the turned — so the book scores them, never him, and his number
            stays clean wherever the manipulation cannot be attributed.{" "}
            <strong>Attribution</strong> is the counter-weapon: prove one chain — his courtesy,
            his secret spent, his intermediary, the deed — and the deed re-files under his name
            and his karma falls by its full weight (−22). Chains you have proven:{" "}
            <strong>{s.r18.attributedChains}</strong>. He re-launders between your proofs;
            attribute faster than he launders.
          </p>
          {s.r18.rageMode === "kidnap" && s.r18.rageTarget ? (
            <p className="mt-2 text-sm text-[var(--danger)]">
              <strong>{rageTargetName(s)} is TAKEN</strong> — held somewhere quiet, the price
              of the name, first coin. Rescue them yourself, or close his file and his holders
              will let them go.
            </p>
          ) : s.r18.rageMode === "quiet" ? (
            <p className="mt-2 text-sm text-[var(--danger)]">
              He has gone <strong>completely quiet</strong> since the name surfaced. Men like
              him do not sulk. They accrue.
            </p>
          ) : s.r18.rageMode === "kill" ? (
            <p className="mt-2 text-sm text-[var(--danger)]">
              Since the name surfaced, something in his arithmetic has been spent and no
              receipt has been shown yet. <strong>Watch the people you love.</strong>
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} onClick={() => act(attributeChain(s))} className={btn}>
              Attribute a proven chain (−22 his karma)
            </button>
            {s.r18.rageMode === "kidnap" && s.r18.rageTarget && (
              <button type="button" disabled={busy} onClick={() => act(rescueTheTaken(s))} className={btnDanger}>
                Rescue {rageTargetName(s)}
              </button>
            )}
          </div>
          {s.r18.comebackMoves.length > 0 && (
            <ul className="mt-2 space-y-1">
              {s.r18.comebackMoves.map((m, i) => (
                <li key={i} className="text-[13px] text-[var(--dim)]">
                  Day {m.day} — a {m.kind} play, recorded.
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} onClick={() => act(exposeComeback(s))} className={btn}>
              Burn his latest play in print
            </button>
            <button type="button" disabled={busy} onClick={() => act(finalReckoning(s))} className={btnAccent}>
              The final reckoning — end the standstill
            </button>
          </div>
        </Section>
      ) : (
        <Section when={!group || group === "quiet"} title="The hand in the dark" badge={`the hunt: stage ${stage} of 4`}>
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Someone is pulling the villain's strings and holding the government's pen — the
            evidence for that much is real, and it is all anyone honestly has. There is no name
            in this book for them, because no name has been earned: not in the cast, not in the
            Codex, not in the Crier, not in this panel. Names in Vesskar are not given; they are
            assembled — from clues, verified paper, and a life story that agrees with itself.
            The Investigation panel above keeps the hunt. When the paper finally agrees, this
            section will change — and so will he.
          </p>
        </Section>
      )}

      <Section
        when={!group || group === "quiet"}
        title="The standstill"
        badge={
          s.flags.includes("standstill_resolved")
            ? "broken — and resolved"
            : s.flags.includes("standstill_broken")
              ? "broken — the door is moving"
              : standstillActive(s)
                ? "holding — nineteen years"
                : "over"
        }
      >
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          The harbor's oldest cold war, stated plainly. The man the government most wants
          dead — he knows what no one else alive knows, and dead men file no exposures — holds
          its deepest secrets entire: the one asset it cannot replace, the one witness it
          cannot afford. But his blood is the Founder's, his name stands on the
          founding paper, and a Founder's great-grandson found dead or disappeared would turn
          every curious eye in the harbor toward the one address that cannot afford curious
          eyes. So neither side moves in the open. He does not spend the file. They do not reach
          for him. Both sides quietly hunt for a deniable way to move first — and a Warden is
          exactly the kind of door both sides are looking for. The standstill is why he walks
          free, why the government's hands stay clean, and why your arrival mattered to people
          who had never met you.
        </p>
        <p className="mt-2 text-sm">
          State of it:{" "}
          <strong>
            {s.flags.includes("standstill_resolved")
              ? "broken, and the break has landed — the harbor's sky is a different shape now"
              : s.flags.includes("standstill_broken")
                ? "broken by your hand — the government's door moves within two dawns of the sale"
                : standstillActive(s)
                  ? "holding. Both sides are watching you be the possible door"
                  : "over — his file is closed, or the government that held the other side of it has fallen"}
          </strong>
          {s.flags.includes("standstill_warned") ? " · he has been warned — by you" : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => act(offerDeniableDoor(s))} className={btnDanger}>
            Broker the government's deniable door
          </button>
          {discovered && (
            <button type="button" disabled={busy} onClick={() => act(warnTheQuietMan(s))} className={btn}>
              Warn him the net is moving
            </button>
          )}
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
          Selling the door takes real paper on him — the Council does not buy from Wardens who
          are guessing. Warning him takes the name, and buys his trust at the price of the
          government's. Both choices are permanent. Both sides keep receipts.
        </p>
      </Section>

      <Section
        when={!group || group === "after"}
        title="The world's own book"
        badge={s.r18.deemedNpc.length ? `${s.r18.deemedNpc.length} deemed by the harbor` : "the law is universal"}
      >
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          The law of consequences was never only the Warden's. Every soul in this harbor is
          watched the way you are watched: their crimes raise their heat, their kills enter the
          web with their names on them, their cells and their kindnesses are remembered — and
          their karma and standing move on dawns you never touch, for reasons entirely their
          own. The world adapts to them exactly as it adapts to you.
        </p>
        {s.r18.deemedNpc.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {s.r18.deemedNpc.map((id) => (
              <li key={id} className="text-[13px]">
                <strong>{npcName(id)}</strong> — deemed evil by the harbor's own arithmetic
                (their karma: {Math.round(s.r18.npcKarma[id] ?? 0)} · standing{" "}
                {Math.round(s.r18.npcStanding[id] ?? 55)})
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13px] text-[var(--dim)]">
            No soul has yet been deemed by the harbor's own arithmetic. Given time, and the
            harbor being the harbor, that will change without any help from you.
          </p>
        )}
      </Section>
    </>
  );
}
