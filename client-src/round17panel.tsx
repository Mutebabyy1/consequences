// Round seventeen panels: THE KEYSTONE — captivity & ransom, the
// Watch's doctrine and the wanted poster, the response ladders,
// the Government and the shadow inside it (officials, Registry,
// evidence locker, laboratory, theater, safehouse, press, the
// shadow missions, the Archive, the Exposure), and the quiet man
// entire: his trust economy, his claims ledger, his traced kills,
// and the two doors that end him.

import { useState, type ReactNode } from "react";
import { CAST, cassianDiscovered, publicName, type GameState } from "./game/types";
import { proofScore } from "./game/round16";
import {
CHARACTER_LADDER,
DOSSIERS,
GOV_HISTORY,
GOV_INTENTIONS,
JOURNALISTS,
OFFICIALS,
SHADOW_MISSIONS,
THEATER_ACTS,
alterRegistry,
archiveFateAct,
arrestCassianLife,
blackmailOfficial,
bribeOfficial,
bribePrinter,
burnRegistry,
confrontEscapee,
converseCassian,
cultivatePress,
destroyEvidence,
effectiveTerms,
exposeShadow,
heldEvidence,
hunterVerdict,
killCassian,
ladderFor,
ladderLabel,
leakToPress,
missionArchive,
missionConfession,
missionMargins,
missionQuietWard,
missionSecondBooks,
missionState,
mountRescue,
negotiateCapture,
officialState,
payRansom,
placeInSafehouse,
plantEvidence,
ransomName,
raidLab,
readRegistry,
refuseRansom,
shutDownLab,
stealResearch,
stealWatchFile,
supplyLab,
tearPosters,
theaterAct,
turnOfficial,
vigilAct,
watchDoctrineLine,
CASSIAN_SECRETS,
secretAvailable,
methodById,
type R17Result,
} from "./game/round17";

type Act = (r: R17Result) => void;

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

export function Round17Panels({ state, act, busy, group }: { state: GameState; act: Act; busy: boolean; group?: string }) {
  const s = state;
  const cap = s.r17.capture;
  const terms = effectiveTerms(s);
  const hostiles = CAST.filter(
    (c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) <= -35,
  );
  const [plantTarget, setPlantTarget] = useState<string>("vex");

  return (
    <>
      <Section
        when={!group || group === "watch"}
        title="Taken — captivity, ransom & bait"
        badge={cap ? `${cap.whoName} is held` : ransomName(s)}
      >
        {cap ? (
          <>
            <p className="text-sm leading-relaxed">
              <strong>{cap.whoName}</strong> is held by <strong>{cap.captorName}</strong> —{" "}
              {cap.kind === "ransom"
                ? `for ransom: ${cap.ransom} gold, patience to day ${cap.deadlineDay}.`
                : `as BAIT, to draw ${cap.baitFor || "their enemies"} into the open. The ambush hour is day ${cap.deadlineDay}.`}
              {cap.escalated ? " The clock has already been extended once; it will not be extended kindly again." : ""}
            </p>
            {cap.who === "warden" ? (
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                Your own captivity is worked from inside the room — the harbor has put your
                story on hold until you endure, negotiate, escape, pay, or are got out.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {cap.kind === "ransom" && (
                  <>
                    <button type="button" disabled={busy} onClick={() => act(payRansom(s))} className={btnAccent}>
                      Pay the ransom · {cap.ransom}g
                    </button>
                    <button type="button" disabled={busy} onClick={() => act(refuseRansom(s))} className={btnDanger}>
                      Refuse it
                    </button>
                  </>
                )}
                <button type="button" disabled={busy} onClick={() => act(negotiateCapture(s))} className={btn}>
                  Negotiate
                </button>
                <button type="button" disabled={busy} onClick={() => act(mountRescue(s))} className={btnDanger}>
                  Mount the rescue
                </button>
              </div>
            )}
            <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
              Captors have goals and clocks. Paying marks you a payer; refusing builds the
              other name; a rescue is a contest against held ground; and a clock that runs
              out resolves itself — in the captor's arithmetic, not yours.
            </p>
          </>
        ) : (
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            No one is held — today. Defeat in Vesskar is a spectrum: death and the Salt Cells
            are only its ends. Between them, enemies take people: the villain holds hostages
            for ransom, or takes you — or yours — as bait for rival crews, and what happens
            at the ambush hour depends on what you've built. Your ransom name so far:{" "}
            {ransomName(s)}. Captures survived: {s.r17.capturesSurvived} · rescues mounted:{" "}
            {s.r17.rescuesDone} · escapes: {s.r17.escapesDone}.
          </p>
        )}
      </Section>

      <Section when={!group || group === "watch"} title="The Watch & the wanted poster" badge={`poster: ${terms.toUpperCase()} · ${s.r17.poster.reward}g`}>
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">{watchDoctrineLine(s)}</p>
        <p className="mt-2 text-sm leading-relaxed">
          Your poster reads <strong>{terms.toUpperCase()}</strong> — {s.r17.poster.reward} gold,
          printed day {s.r17.poster.postedDay || "—"}
          {s.r17.poster.softened > 0 ? `, softened ${s.r17.poster.softened} notch${s.r17.poster.softened > 1 ? "es" : ""} by a paid printer` : ""}.
          Bounty hunters obey it to the letter: under ALIVE, a beaten Warden is taken alive
          to the Salt Cells and never killed. Under DEAD, no one is careful.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => act(bribePrinter(s))} className={btn}>
            Bribe the printer · 30g
          </button>
          <button type="button" disabled={busy} onClick={() => act(tearPosters(s))} className={btn}>
            Tear down posters tonight
          </button>
          {s.r12.hunterLevel > 0 && (
            <button type="button" disabled={busy} onClick={() => act(hunterVerdict(s))} className={btnDanger}>
              The hunter closes in — face the poster's terms
            </button>
          )}
        </div>
        {s.r12.hunterLevel > 0 && (
          <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--dim)]">
            {s.r12.hunterName} is on your trail (pressure {s.r12.hunterLevel}). The trail can
            also be fought, fled, or bought in the harbor's older rooms — but when a hunter
            closes, it is the poster that decides how it ends.
          </p>
        )}
      </Section>

      <Section when={!group || group === "watch"} title="How they answer you — the ladders" badge={hostiles.length ? `${hostiles.length} climbing` : "no one at the bottom"}>
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          Every soul who hates you is on a ladder, and the ladder differs by kind. Plain folk
          weigh a hit, a revenge saved for its season, or the Watch's ear. CHARACTERS — the
          named and storied — reach for the knife before they ever reach for the law, by any
          method that makes it happen. And everyone on it is under the same law you are:
          timing, evidence, consequence. The reckless ones end up in cells for it.
        </p>
        {hostiles.length === 0 ? (
          <p className="mt-2 text-[13px] text-[var(--dim)]">No one stands at the ladder's bottom today. Regard is a garden; tend it or arm yourself — those are the same sentence, at different speeds.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {hostiles.map((c) => {
              const kind = ladderFor(s, c.id);
              const isChar = CHARACTER_LADDER.includes(c.id);
              return (
                <li key={c.id} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5 text-[13px] leading-relaxed">
                  <strong>{c.name}</strong> (regard {Math.round(s.relationships[c.id] ?? 0)}) — {ladderLabel(kind, isChar)}
                  {(s.r17.ladderDay[c.id] ?? 0) > 0 ? ` · last moved day ${s.r17.ladderDay[c.id]}` : ""}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section when={!group || group === "gov"} title="The Government of Vesskar" badge={`approval ${Math.round(s.r17.approval)}`}>
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          A real government: a Council, five ministries, a hero's public face — and, inside
          it, a shadow that scores every citizen in secret. Its history is written; its
          intentions are doubled. Everything in this harbor — the Ledger's protection, the
          judges' leashes, the Crier's slants, the Watch's patrols — hangs from this frame.
        </p>
        <details className="mt-2">
          <summary className="cursor-pointer text-[13px] font-semibold">The history, as the Archive keeps it</summary>
          {GOV_HISTORY.map((p, i) => (
            <p key={i} className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">{p}</p>
          ))}
        </details>
        <div className="mt-3 space-y-2">
          {GOV_INTENTIONS.map((pair, i) => (
            <div key={i} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
              <p className="text-[13px] leading-relaxed"><span className="text-[var(--dim)]">It says:</span> {pair.public}</p>
              <p className="mt-1 text-[13px] leading-relaxed"><span className="text-[var(--danger)]">It does:</span> {pair.true}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-sm">
          Public approval: <strong>{Math.round(s.r17.approval)}/100</strong>
          {s.r17.approval <= 20 ? " — at the bottom of this meter is martial law, and under that, the word nobody in the Council says aloud." : ""}
          {s.r17.martialLawUntil > s.day ? ` · MARTIAL LAW until day ${s.r17.martialLawUntil}.` : ""}
          {s.r17.exposed ? " · THE SHADOW STANDS EXPOSED." : ""}
        </p>
        {s.r17.decrees.length > 0 && (
          <ul className="mt-1.5 space-y-1">
            {s.r17.decrees.slice(-3).map((d, i) => (
              <li key={i} className="text-[12px] leading-relaxed text-[var(--dim)]">Day {d.day} — {d.text}</li>
            ))}
          </ul>
        )}
        <div className="mt-3 space-y-2.5">
          {OFFICIALS.map((o) => {
            const st = officialState(s, o.id);
            return (
              <div key={o.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="font-display text-[12px] font-bold tracking-widest uppercase">
                  {o.name} — {o.office}
                  {st.fate === "dead" ? <span className="ml-2 text-[var(--danger)]">dead</span> : st.turned ? <span className="ml-2 text-[var(--good)]">turned</span> : st.blackmailed ? <span className="ml-2 text-[var(--accent)]">blackmailed</span> : ""}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{o.face}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]"><em>Family:</em> {o.family}</p>
                <p className="mt-1 text-[13px] leading-relaxed"><em>Strength:</em> {o.strength}</p>
                <p className="mt-1 text-[13px] leading-relaxed"><em>Weakness:</em> {o.weakness}</p>
                {st.fate !== "dead" && (
                  <>
                    <p className="mt-1 text-[13px]">Stance toward you: <strong>{Math.round(st.stance)}</strong> (turning takes 30+, or a leash)</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <button type="button" disabled={busy} onClick={() => act(bribeOfficial(s, o.id))} className={btn}>
                        Bribe · 25g
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(blackmailOfficial(s, o.id))} className={btn}>
                        Blackmail (spends dirt)
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(turnOfficial(s, o.id))} className={btnAccent}>
                        Turn them
                      </button>
                      <button type="button" disabled={busy} onClick={() => act(placeInSafehouse(s, o.id))} className={btn}>
                        Safehouse · 15g
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-3">
          <p className="font-display text-[11px] font-bold tracking-widest uppercase">Government theater — the approval machinery</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {THEATER_ACTS.map((t) => (
              <button key={t.id} type="button" disabled={busy} onClick={() => act(theaterAct(s, t.id))} className={btn}>
                {t.name}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">
            Show trials, amnesties, medal ceremonies: the machine that manufactures the
            harbor's love. Stand in it, speak in it, or spoil it with evidence — each act,
            once per five days.
          </p>
        </div>
      </Section>

      <Section when={!group || group === "gov"} title="The Karma Registry & the evidence locker" badge={s.r17.registryBurned ? "your file: ash" : s.r17.registryFound ? `your score: ${Math.round(s.r17.registryScore)}` : "unfound"}>
        {!s.r17.registryFound ? (
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Somewhere in the Census Office there is a scored file with your name on it —
            every citizen has one; that is the shadow government's whole machine. Find yours
            through Mission I, below. Until then, you are being read by a book you cannot
            read back.
          </p>
        ) : (
          <>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              The shadow keeps a scored file on every citizen — deeds, debts, tempers,
              futures — and steers the harbor by it: who gets grain, whose judge is gentle,
              whose door the Watch knocks on. Your file is found. What you do with it is
              yours: read it, alter it, burn it.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(readRegistry(s))} className={btn}>
                Read your file
              </button>
              <button type="button" disabled={busy} onClick={() => act(alterRegistry(s))} className={btn}>
                Alter your score
              </button>
              <button type="button" disabled={busy} onClick={() => act(burnRegistry(s))} className={btnDanger}>
                Burn your file
              </button>
              <button type="button" disabled={busy} onClick={() => act(stealWatchFile(s))} className={btn}>
                Lift the Watch's file on you
              </button>
            </div>
          </>
        )}
        <p className="font-display mt-3 text-[11px] font-bold tracking-widest uppercase">The evidence locker — one pool, every case</p>
        {heldEvidence(s).length === 0 ? (
          <p className="mt-1 text-[13px] text-[var(--dim)]">Empty. Evidence is a physical thing in Vesskar: the shadow missions, the Ward, the Archive, and the Watch's own files fill this locker — and trials, frames, blackmail, leaks, and the great case all spend from it.</p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {heldEvidence(s).map((e) => (
              <li key={e.id} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5">
                <span className="text-[13px]">
                  <strong>{e.def?.title ?? e.id}</strong> <span className="text-[var(--dim)]">({e.def?.kind}){e.used ? " · spent" : ""}</span>
                </span>
                <span className="block text-[12px] leading-relaxed text-[var(--dim)]">{e.def?.line}</span>
                {!e.used && (
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    {e.def?.kind === "trial" && (
                      <>
                        <label className="text-[12px] text-[var(--dim)]">
                          Plant on{" "}
                          <select
                            aria-label="Choose who to plant evidence on"
                            value={plantTarget}
                            onChange={(ev) => setPlantTarget(ev.target.value)}
                            className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5 text-[12px]"
                          >
                            {CAST.filter((c) => !s.dead.includes(c.id)).map((c) => (
                              <option key={c.id} value={c.id}>{publicName(s, c.id)}</option>
                            ))}
                          </select>
                        </label>
                        <button type="button" disabled={busy} onClick={() => act(plantEvidence(s, e.id, plantTarget))} className={btn}>
                          Plant it
                        </button>
                      </>
                    )}
                    <button type="button" disabled={busy} onClick={() => act(destroyEvidence(s, e.id))} className={btn}>
                      Destroy it
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => act(placeInSafehouse(s, "witness"))} className={btn}>
            Put the chair-case witness in protection · 15g
          </button>
          {s.r17.safehouseFor && (
            <span className="text-[12px] leading-relaxed text-[var(--dim)]">
              In the safehouse now: {s.r17.safehouseFor === "witness" ? "your standing witness" : s.r17.safehouseFor} — beyond the reach of knives, cups, and quiet men.
            </span>
          )}
        </div>
      </Section>

      <Section when={!group || group === "gov"} title="The Quiet Ward — the laboratory" badge={s.r17.labShutDown ? "shut down" : s.r17.labFound ? "found" : "a rumor with a river door"}>
        {!s.r17.labFound ? (
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            The Ministry's fever hospital for the poor, behind the Bell Infirmary. Patients
            go in. The roster says they recover. Nobody has ever met one afterward. Mission
            II, below, is the finding of it.
          </p>
        ) : s.r17.labShutDown ? (
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Shut — chained by the Ministry's own order, the roster read into a record the
            shadow cannot re-score. The experiments stand proven. The government took the
            credit, of course. Theater is what it's for.
          </p>
        ) : (
          <>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              A laboratory wearing a hospital: Registry-selected patients, dosed and graded
              and hardened into weapons — faster, stronger, and hard, very hard, to kill.
              Raid it, steal its research, shut it down in the light — or, on the evil road,
              supply it, and meet your deliveries later in the lanes.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(raidLab(s))} className={btnDanger}>
                Raid the Ward
              </button>
              <button type="button" disabled={busy} onClick={() => act(stealResearch(s))} className={btn}>
                Steal the research
              </button>
              <button type="button" disabled={busy} onClick={() => act(shutDownLab(s))} className={btnAccent}>
                Shut it down in the light
              </button>
              <button type="button" disabled={busy} onClick={() => act(supplyLab(s))} className={btn}>
                Supply it · +60g, karma −10
              </button>
            </div>
          </>
        )}
        {s.r17.escapees.filter((e) => !e.dealt).length > 0 && (
          <div className="mt-3">
            <p className="font-display text-[11px] font-bold tracking-widest uppercase">Loose in the harbor</p>
            {s.r17.escapees.filter((e) => !e.dealt).map((e) => (
              <div key={e.id} className="mt-1.5 rounded-lg border border-[var(--danger)] bg-[var(--bg)] p-2.5">
                <p className="text-[13px] leading-relaxed">
                  <strong>{e.name}</strong> — loose since day {e.day}. A person the Ward
                  rebuilt: it takes two clean wins to finish one, and taken ALIVE it is the
                  loudest evidence in Vesskar. {e.wins > 0 ? `You've beaten it once.` : ""}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button type="button" disabled={busy} onClick={() => act(confrontEscapee(s, e.id, "capture"))} className={btnAccent}>
                    Take it alive
                  </button>
                  <button type="button" disabled={busy} onClick={() => act(confrontEscapee(s, e.id, "kill"))} className={btnDanger}>
                    Put it down
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {s.r17.escapees.filter((e) => e.dealt).length > 0 && (
          <p className="mt-2 text-[12px] leading-relaxed text-[var(--dim)]">
            Dealt with: {s.r17.escapees.filter((e) => e.dealt).map((e) => `${e.name} (${e.dealt})`).join(" · ")}
          </p>
        )}
      </Section>

      <Section when={!group || group === "gov"} title="The shadow missions — digging up the state" badge={s.r17.exposed ? "EXPOSED" : `${SHADOW_MISSIONS.filter((m) => missionState(s, m.id) === "done").length} of ${SHADOW_MISSIONS.length} dug`}>
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          The faint evidence was always there — a roster, a margin, a hand that doesn't
          change. Digging up the rest is a campaign: six missions that uncover the shadow
          government layer by layer, until the whole pattern can be printed in one morning.
        </p>
        {SHADOW_MISSIONS.map((m) => {
          const st = missionState(s, m.id);
          return (
            <div key={m.id} className="mt-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="font-display text-[12px] font-bold tracking-widest uppercase">
                {m.title}
                {st === "done" ? <span className="ml-2 text-[var(--good)]">— dug</span> : ""}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{m.brief}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">Needs: {m.needs}</p>
              {st !== "done" && (
                <div className="mt-1.5">
                  {m.id === "second_books" && (
                    <button type="button" disabled={busy} onClick={() => act(missionSecondBooks(s))} className={btnAccent}>Audit the Census Office</button>
                  )}
                  {m.id === "quiet_ward" && (
                    <button type="button" disabled={busy} onClick={() => act(missionQuietWard(s))} className={btnAccent}>Watch the river door a full night</button>
                  )}
                  {m.id === "margins" && (
                    <button type="button" disabled={busy} onClick={() => act(missionMargins(s))} className={btnAccent}>Assemble the leak cache</button>
                  )}
                  {m.id === "confession" && (
                    <button type="button" disabled={busy} onClick={() => act(missionConfession(s))} className={btnAccent}>Take the confession</button>
                  )}
                  {m.id === "archive" && (
                    <button type="button" disabled={busy} onClick={() => act(missionArchive(s))} className={btnAccent}>Steal from the Archive</button>
                  )}
                  {m.id === "exposure" && (
                    <button type="button" disabled={busy} onClick={() => act(exposeShadow(s))} className={btnAccent}>Print the Exposure</button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {missionState(s, "archive") === "done" && s.r17.archiveFate === "" && (
          <div className="mt-3 rounded-lg border border-[var(--accent)] bg-[var(--bg)] p-3">
            <p className="font-display text-[12px] font-bold tracking-widest uppercase">The Archive is yours — choose its fate</p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              The society's true history, in your hands. This choice carries ending weight:
              it recontextualizes everything — the Charter, the Registry, and the quiet man
              whose hand is in its margins.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(archiveFateAct(s, "published"))} className={btnAccent}>Publish it</button>
              <button type="button" disabled={busy} onClick={() => act(archiveFateAct(s, "wielded"))} className={btn}>Wield it</button>
              <button type="button" disabled={busy} onClick={() => act(archiveFateAct(s, "sold"))} className={btn}>Sell it · 150g</button>
              <button type="button" disabled={busy} onClick={() => act(archiveFateAct(s, "burned"))} className={btnDanger}>Burn it</button>
            </div>
          </div>
        )}
        {s.r17.archiveFate && (
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">The Archive's fate: <strong>{s.r17.archiveFate}</strong>. Some choices are doors that only open inward, once.</p>
        )}
      </Section>

      <Section when={!group || group === "gov"} title="The Crier's people" badge={s.r17.leaksGiven ? `${s.r17.leaksGiven} leak${s.r17.leaksGiven > 1 ? "s" : ""} printed` : "no leaks yet"}>
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          Journalists are people in the web: sources, allies, targets — and, in one case, a
          quiet man's unknowing mouthpiece of thirty years. Leaks spend evidence and move
          the government's approval. Choose your mouthpiece like a weapon.
        </p>
        {JOURNALISTS.map((j) => (
          <div key={j.id} className="mt-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="font-display text-[12px] font-bold tracking-widest uppercase">
              {j.name}
              {j.id === "dessa" && s.r17.govDay["dessa_dead"] === 1 ? <span className="ml-2 text-[var(--danger)]">dead</span> : ""}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{j.line}</p>
            <p className="mt-1 text-[13px]">Regard: <strong>{Math.round(s.r17.press[j.id] ?? 0)}</strong> (leaks print at 15+)</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(cultivatePress(s, j.id))} className={btn}>
                Cultivate · 10g
              </button>
              <button type="button" disabled={busy} onClick={() => act(leakToPress(s, j.id))} className={btnAccent}>
                Leak evidence to them
              </button>
              <button type="button" disabled={busy} onClick={() => act(placeInSafehouse(s, j.id))} className={btn}>
                Safehouse · 15g
              </button>
            </div>
          </div>
        ))}
      </Section>

      <Section
        when={!group || group === "quiet"}
        title="The quiet man — trust, claims & traces"
        badge={s.r16.cassianDone ? `dealt with: ${s.r16.cassianDone}` : `trust ${Math.round(s.r17.cassianTrust)} · proof ${proofScore(s)}`}
      >
        {s.r16.cassianDone ? (
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            Dealt with — {s.r16.cassianDone}. The weather over Vesskar is different now,
            permanently. What remains is the harbor learning to live in it.
          </p>
        ) : (
          <>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              {cassianDiscovered(s) ? "Cassian Wren's" : "The quiet man's"} gift is his mind, and his method is trust. He pays REAL truths
              for real secrets — and spends exactly what he was told, no more, no less, ever.
              Everyone trusts him: the harbor, the characters, the Watch itself. No one can
              tell when he is manipulating; that is his greatest trick, and this book does
              not cheapen it with tells. What it does is keep PAPER. His claims are recorded
              the day he makes them — and facts you prove later contradict them
              retroactively. That is how a real liar is caught.
            </p>
            <p className="mt-2 text-sm">
              His trust in you: <strong>{Math.round(s.r17.cassianTrust)}/100</strong> · secrets
              he holds: <strong>{s.r17.secretsTold.length}</strong>
              {s.r17.cassianSpends.length ? ` (${s.r17.cassianSpends.length} already spent)` : ""} ·
              claims on paper: <strong>{s.r17.claims.length}</strong> · contradicted:{" "}
              <strong>{s.r17.claims.filter((c) => c.contradicted).length}</strong> · his traced
              kills: <strong>{s.r17.cassianKills.length}</strong>
              {s.r17.patternSeen ? " · THE PATTERN IS A FACT" : ""}
            </p>
            <p className="font-display mt-3 text-[11px] font-bold tracking-widest uppercase">Take tea with him — a truth, priced in secrets</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(converseCassian(s, null))} className={btn}>
                Just listen
              </button>
              {CASSIAN_SECRETS.filter((sec) => !s.r17.secretsTold.includes(sec.id)).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  disabled={busy || !secretAvailable(s, sec.id)}
                  onClick={() => act(converseCassian(s, sec.id))}
                  className={btn}
                  title={sec.line}
                >
                  Tell him: {sec.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">
              A secret button is lit only when you truly hold that secret. What he does with
              them arrives later, deniably, in the harbor's ordinary weather — a reopened
              death, a doubled guard, a story told to the ally you'd save first.
            </p>
            {s.r17.claims.length > 0 && (
              <div className="mt-3">
                <p className="font-display text-[11px] font-bold tracking-widest uppercase">The claims ledger — his words, dated</p>
                <ul className="mt-1.5 space-y-1.5">
                  {s.r17.claims.map((c) => (
                    <li key={c.id} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5 text-[13px] leading-relaxed">
                      <span className="text-[var(--dim)]">Day {c.day} — </span>
                      {c.text}
                      {c.contradicted ? (
                        <span className="block font-semibold text-[var(--danger)]">CONTRADICTED — by proven fact, in his own earlier words. (+1 proof)</span>
                      ) : c.factId ? (
                        <span className="block text-[var(--dim)]">Unverified. The harbor may yet grade this paper.</span>
                      ) : (
                        <span className="block text-[var(--good)]">True — checked, and it held. He deals in truth. That is the mechanism.</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {s.r17.cassianKills.length > 0 && (
              <div className="mt-3">
                <p className="font-display text-[11px] font-bold tracking-widest uppercase">The traced kills — his craft, reconstructed</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">
                  He kills the way he does everything: inside the law of timing and evidence,
                  by accident, cup, turned hands, frames, cut-outs, hospital words, Watch
                  "mistakes" — and rarely, when your trust has mapped your life for him,
                  personally. Each method leaves the faintest trace of its kind. Three
                  traces that agree are a pattern, and a pattern is a fact.
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {s.r17.cassianKills.map((k, i) => (
                    <li key={i} className="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1.5 text-[13px] leading-relaxed">
                      Day {k.day} — <strong>{k.victimName}</strong>: {methodById(k.method)?.name ?? k.method}
                      {k.survived ? " (the attempt failed — and still left its trace)" : ""}.{" "}
                      <span className="text-[var(--dim)]">Trace: {methodById(k.method)?.traceLine ?? k.trace}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-3">
              <p className="font-display text-[11px] font-bold tracking-widest uppercase">Ending him — the balance, kept</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">
                Two doors, both real. The BLADE: find him first — see his pattern whole
                (three traced kills), or be trusted into his guard (trust 60+) — then strike
                a man whose only armor is never being where the knife expects. The LAW:
                proof 8, his true name verified, the pattern seen, and shadow evidence on
                the Commissioner's desk — and the Watch that trusts him will arrest him
                itself, for LIFE, because paper outranks trust. (The Villains panel keeps
                the third register: exposure, exile, or his bargain.)
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" disabled={busy} onClick={() => act(killCassian(s))} className={btnDanger}>
                  Kill him — if you can find him
                </button>
                <button type="button" disabled={busy} onClick={() => act(arrestCassianLife(s))} className={btnAccent}>
                  Arrest him for life — on paper
                </button>
              </div>
            </div>
          </>
        )}
      </Section>

      <Section when={!group || group === "quiet"} title="Strengths & weaknesses — the dossiers" badge="nobody is flat">
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">
          Every villain, hero, and anti-hero in this harbor carries both columns. The chair's
          holder bends the same way: a cruel holder's house is full of doors; a careful
          holder's books are their life, and books can be bought. The Lamplighter walks the
          Steps below the dossiers — a hero with cracks, and the cracks are load-bearing.
        </p>
        <div className="mt-2 space-y-2">
          {DOSSIERS.filter((d) => d.id !== "cassian" || cassianDiscovered(s)).map((d) => (
            <div key={d.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
              <p className="font-display text-[12px] font-bold tracking-widest uppercase">{d.name} <span className="ml-1 text-[var(--dim)] normal-case">· {d.kind}</span></p>
              <p className="mt-1 text-[13px] leading-relaxed"><em>Strengths:</em> {d.strengths}</p>
              <p className="mt-1 text-[13px] leading-relaxed"><em>Weaknesses:</em> {d.weaknesses}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
          <p className="font-display text-[12px] font-bold tracking-widest uppercase">
            The Lamplighter — the harbor's anti-hero
            {s.r17.vigilFate ? <span className="ml-2 text-[var(--accent)]">{s.r17.vigilFate}</span> : ""}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            He hunts the harbor's evil by lamplight and answers to a creed of one. His regard
            for you: {Math.round(s.r17.vigilRegard)}. Ally with him and the ladders climb
            slower — but a framed name, fed carefully, is a weapon anyone can aim, and his
            excesses are writing his own poster.
          </p>
          {!s.r17.vigilFate && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(vigilAct(s, "meet"))} className={btn}>Stand in his lamplight</button>
              <button type="button" disabled={busy} onClick={() => act(vigilAct(s, "ally"))} className={btnAccent}>Ally with him</button>
              <button type="button" disabled={busy} onClick={() => act(vigilAct(s, "arrest"))} className={btn}>Arrest him</button>
              <button type="button" disabled={busy} onClick={() => act(vigilAct(s, "kill"))} className={btnDanger}>Kill him</button>
            </div>
          )}
        </div>
      </Section>
    </>
  );
}
