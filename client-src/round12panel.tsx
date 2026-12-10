// Round twelve panels — the wide harbor's working surfaces: the
// hospital, the raiding game, kill craft and hired knives, tasks
// brought to the door, grudges and their prices, the full crime book,
// and the sixteen smaller systems of Harbor Life. Every control here
// calls a round12.ts function and reports through the same panelAct
// pipeline as every other round: state in, state + note out.

import { useState, type ReactNode } from "react";
import { CAST, publicName, type GameState, type NpcId } from "./game/types";
import {
CRIME_BOOK,
GROUP_MARKS,
HOSPITAL_NAME,
KILL_METHODS,
PROTECTION_TIERS,
SCARS,
adoptAlias,
adoptPet,
apprenticeChild,
assassinPrice,
baseProtected,
blackmailNpc,
borrowShark,
buyProtection,
commitCrime,
communityVerdict,
dropAlias,
faceHunter,
festivalOn,
hireAssassin,
holdFuneral,
hospitalCost,
hospitalTreat,
killByMethod,
markById,
npcLevel,
npcName,
payBlackmail,
performFavor,
pitBet,
pitFight,
protectionDaysLeft,
raidBase,
raidTargets,
readLetter,
refuseBlackmail,
refuseFavor,
repayShark,
setGroupIdentity,
settleTask,
acceptTask,
refuseTask,
silencePlant,
willDeal,
writeWill,
} from "./game/round12";

type Act = (r: { state: GameState; note: string }) => void;

function R12Panel({ title, children, when = true }: { title: string; children: ReactNode; when?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!when) return null;
  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3 text-left"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="font-display text-xs font-semibold tracking-widest uppercase">
          {title}
        </span>
        <span aria-hidden className="text-[var(--dim)]">
          {open ? "−" : "+"}
        </span>
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  );
}

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40";
const btnDanger =
  "font-display min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40";

export function Round12Panels({
  state,
  act,
  section = "all",
}: {
  state: GameState;
  act: Act;
  /** Round thirty-five: the wider-city shelf shows one domain at a
   *  time — care (hospital & base), dark (kill craft, grudges, the
   *  crime book), life (tasks, harbor life, crew, the growing cast). */
  section?: "all" | "care" | "dark" | "life";
}) {
  const inSection = (g: "care" | "dark" | "life") => section === "all" || section === g;
  const [killTarget, setKillTarget] = useState<string>("");
  const [aliasDraft, setAliasDraft] = useState("");
  const [petNameDraft, setPetNameDraft] = useState("");
  const [mottoDraft, setMottoDraft] = useState<string | null>(null);
  const [heirDraft, setHeirDraft] = useState("");
  const [mentorDraft, setMentorDraft] = useState<Record<string, string>>({});
  const living = CAST.filter((c) => !state.dead.includes(c.id));
  const verdict = communityVerdict(state);
  const fest = festivalOn(state.day);
  const targets = raidTargets(state);
  const chosenKill = (killTarget || living[0]?.id || "") as NpcId;
  const a = state.r12.assassin;

  return (
    <>
      <R12Panel title={`The Bell Infirmary — the hospital`} when={inSection("care")}>
        <p className="mb-2 text-sm leading-relaxed">
          {HOSPITAL_NAME} treats <strong>everyone</strong> — the creed over
          its door reads EVERY LIFE, EVERY TIME, and karma is not asked at
          the desk. Villains are stitched with the same thread as Wardens.
          {state.r12.worldEvent === "plague"
            ? " With the plague in the wards, the house is the harbor's center — and straining: prices are up by half."
            : ""}
          {" "}You have been treated here {state.r12.hospitalVisits} time(s).
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => act(hospitalTreat(state, "dress"))}>
            Dressing &amp; physic ({hospitalCost(state, 8)}g, +22 Health)
          </button>
          <button type="button" className={btn} onClick={() => act(hospitalTreat(state, "surgery"))}>
            Surgery ({hospitalCost(state, 22)}g — set a break, close a wound)
          </button>
          <button type="button" className={btnDanger} onClick={() => act(hospitalTreat(state, "deathsdoor"))}>
            Death&apos;s door ({hospitalCost(state, 30)}g — be pulled back)
          </button>
          <button type="button" className={btn} onClick={() => act(hospitalTreat(state, "shift"))}>
            Work a surgeon&apos;s shift
          </button>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
          The harbor&apos;s wounded use this house too — rivals you left for
          dead have woken under its lamps, which is the creed working
          exactly as written, in both directions.
        </p>
      </R12Panel>

      <R12Panel title="Your base — wards, and the raiding game" when={inSection("care")}>
        <p className="mb-2 text-sm leading-relaxed">
          {baseProtected(state)
            ? `Your base is WARDED — ${protectionDaysLeft(state)} dawn(s) of protection left. Raiders mostly break their teeth on a warded door, and the Watch knocks politely, or not at all.`
            : "Your base is UNWARDED. Any crew, rival, or grudge in Vesskar can try your door — and the Watch needs no invitation at high heat."}{" "}
          Raids suffered: {state.r12.raidsSuffered} · Raids you have led:{" "}
          {state.r12.raidsDone}.
        </p>
        <p className="mb-1 text-[13px] font-semibold">
          Buy or renew a ward — coin and crates, for a stated number of dawns:
        </p>
        <div className="flex flex-wrap gap-2">
          {PROTECTION_TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={btn}
              onClick={() => act(buyProtection(state, t.id))}
              aria-label={`Buy ${t.name}: ${t.days} dawns for ${t.gold} gold${t.cargoCrates ? ` and ${t.cargoCrates} crates` : ""}`}
            >
              {t.name} — {t.days} dawns · {t.gold}g
              {t.cargoCrates ? ` + ${t.cargoCrates} crate(s)` : ""}
            </button>
          ))}
        </div>
        {PROTECTION_TIERS.map((t) => (
          <p key={t.id} className="mt-1 text-[12px] text-[var(--dim)]">
            <strong>{t.name}:</strong> {t.blurb}
          </p>
        ))}
        <p className="mb-1 mt-3 text-[13px] font-semibold">
          Raid them first — a soul&apos;s strongbox, stores, or operation
          (once per door per dawn; defenses grow with their level):
        </p>
        <ul className="space-y-1.5">
          {targets.map((t) => (
            <li key={t.npc} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-1.5 last:border-0">
              <span className="text-[13px]">
                <strong>{t.name}</strong>{" "}
                <span className="text-[var(--dim)]">
                  — {t.place} · defense ~{Math.round(t.defense)} · level {npcLevel(state, t.npc)}
                  {!willDeal(state, t.npc) && verdict === "evil" ? " · won't deal with the deemed-evil" : ""}
                </span>
              </span>
              <button type="button" className={btnDanger} onClick={() => act(raidBase(state, t.npc))}>
                Raid
              </button>
            </li>
          ))}
        </ul>
      </R12Panel>

      <R12Panel title="Kill craft — your hand, or a hired one" when={inSection("dark")}>
        <p className="mb-2 text-sm leading-relaxed">
          The harbor&apos;s grammar of killing, named so it can be chosen
          with open eyes. The freeform box takes any method you can type;
          these are the roads with known arithmetic. Pip is a child of the
          harbor — that door does not exist.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[13px] font-semibold" htmlFor="r12-kill-target">
            Target
          </label>
          <select
            id="r12-kill-target"
            value={chosenKill}
            onChange={(e) => setKillTarget(e.target.value)}
            className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
          >
            {living.map((c) => (
              <option key={c.id} value={c.id}>
                {publicName(state, c.id)} (level {npcLevel(state, c.id)})
              </option>
            ))}
          </select>
          <button
            type="button"
            className={btnDanger}
            disabled={!!a}
            onClick={() => act(hireAssassin(state, chosenKill))}
          >
            Hire an assassin ({assassinPrice(state, chosenKill)}g)
          </button>
        </div>
        {a && (
          <p className="mt-2 text-[13px] leading-relaxed">
            A knife is out: the contract on {npcName(a.target)} resolves by
            dawn {a.dueDay + 1}.
            {a.plant
              ? ` ⚠ The talk sat wrong — if that was an undercover Watch officer, his report is due by dawn ${state.r12.plantDeadline + 1}. `
              : ""}
          </p>
        )}
        {a?.plant && (
          <button type="button" className={btnDanger} onClick={() => act(silencePlant(state))}>
            Silence the plant before he reports
          </button>
        )}
        <div className="mt-2 grid gap-1.5">
          {KILL_METHODS.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-1.5 last:border-0">
              <span className="text-[13px]">
                <strong>{m.name}</strong>{" "}
                <span className="text-[var(--dim)]">
                  ({m.style === "wick" ? "close work" : m.style === "hitman" ? "professional" : m.style}) — {m.detail}
                </span>
              </span>
              <button type="button" className={btnDanger} onClick={() => act(killByMethod(state, chosenKill, m.id))}>
                Attempt
              </button>
            </div>
          ))}
        </div>
      </R12Panel>

      <R12Panel title="Tasks brought to your door" when={inSection("life")}>
        <p className="mb-2 text-sm leading-relaxed">
          The harbor&apos;s people bring their work to the Warden — petty
          errands to a high name&apos;s death, each with its story and its
          reward. How a task is settled is remembered as surely as whether.
        </p>
        {state.r12.tasks.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">
            No one is waiting just now. Work finds a Warden who is known —
            give it dawns, and keep your name in circulation.
          </p>
        ) : (
          <ul className="space-y-3">
            {state.r12.tasks.map((t) => (
              <li key={t.id} className="border-b border-[var(--border)] pb-2 last:border-0">
                <p className="text-sm font-semibold">
                  {t.title}{" "}
                  <span className="text-xs font-normal text-[var(--dim)]">
                    · from {npcName(t.giver)} · {t.kind} · by dawn {t.dueDay + 1} · reward {t.rewardText}
                  </span>
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{t.story}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {t.stage === "offered" && (
                    <button type="button" className={btn} onClick={() => act(acceptTask(state, t.id))}>
                      Take it on
                    </button>
                  )}
                  {t.stage === "active" && (
                    <>
                      <button type="button" className={btn} onClick={() => act(settleTask(state, t.id, "honest"))}>
                        Do it, honestly
                      </button>
                      <button type="button" className={btnDanger} onClick={() => act(settleTask(state, t.id, "betray"))}>
                        Sell it to its target
                      </button>
                    </>
                  )}
                  <button type="button" className={btn} onClick={() => act(refuseTask(state, t.id))}>
                    Refuse
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </R12Panel>

      <R12Panel title="Grudges, favors & ruin — the price of being forgiven" when={inSection("dark")}>
        <p className="mb-2 text-sm leading-relaxed">
          {verdict === "evil"
            ? "The harbor's verdict stands: you are deemed EVIL. Honest doors are closed; the dark still deal. Deeds can un-say it — slowly. "
            : verdict === "good"
              ? "The harbor's verdict: one of the good ones. Doors open before you knock. "
              : verdict === "feared"
                ? "The harbor's verdict: feared. Fear is a currency that spends well and saves badly. "
                : verdict === "trusted"
                  ? "The harbor's verdict: trusted. A rarer thing than loved, and more useful. "
                  : "The harbor hasn't settled its verdict on you. It is watching, the way it watches everyone, with a pencil. "}
          Karma {state.karma} — never locked: it moves with deeds in both
          directions, but trust re-earns at the harder rate.
        </p>
        {state.r12.favor ? (
          <div className="rounded-lg border border-[var(--border)] p-3">
            <p className="text-sm leading-relaxed">
              <strong>{npcName(state.r12.favor.npc)}</strong> will forgive —
              for a {state.r12.favor.kind} favor, by dawn{" "}
              {state.r12.favor.dueDay + 1}: {state.r12.favor.text}
              {state.r12.favor.gold > 0 ? ` (Costs ${state.r12.favor.gold} gold to perform.)` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => act(performFavor(state))}>
                Perform the favor
              </button>
              <button type="button" className={btnDanger} onClick={() => act(refuseFavor(state))}>
                Refuse it
              </button>
            </div>
            <p className="mt-1 text-[12px] text-[var(--dim)]">
              Refusal is answered on their schedule: some arrange ruin — a
              strayed spouse, a turned family, fake news in the Crier. It is
              a contest of their level and cunning against your standing,
              never a certainty.
            </p>
          </div>
        ) : (
          <p className="text-sm text-[var(--dim)]">
            No forgiveness favor is on the table. Grudges ripen at dawn;
            when one is ready to name its price, it will arrive here.
          </p>
        )}
        {state.r12.grudges.length > 0 && (
          <>
            <p className="mt-2 text-[13px] font-semibold">
              Grudges on the book:{" "}
              {state.r12.grudges.map((g) => `${npcName(g)} (level ${npcLevel(state, g)})`).join(", ")}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {state.r12.grudges.map((g) => (
                <button key={g} type="button" className={btnDanger} onClick={() => act(blackmailNpc(state, g))}>
                  Squeeze {npcName(g).split(" ")[0]} (blackmail)
                </button>
              ))}
            </div>
          </>
        )}
        {state.r12.blackmail && (
          <div className="mt-2 rounded-lg border border-[var(--danger)] p-3">
            <p className="text-sm leading-relaxed">
              <strong>{npcName(state.r12.blackmail.npc)}</strong> is squeezing
              you: {state.r12.blackmail.demand} gold by dawn{" "}
              {state.r12.blackmail.dueDay + 1}, or a private matter gets
              printed.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => act(payBlackmail(state))}>
                Pay the lease on silence
              </button>
              <button type="button" className={btnDanger} onClick={() => act(refuseBlackmail(state))}>
                Call it
              </button>
            </div>
          </div>
        )}
        {state.r12.ruinPlots.length > 0 && (
          <p className="mt-2 text-[13px] text-[var(--dim)]">
            Something is being arranged against you — {state.r12.ruinPlots.length}{" "}
            plot(s) on clocks you can&apos;t see. Standing, sworn allies, and a
            tended hearth are the defenses.
          </p>
        )}
      </R12Panel>

      <R12Panel title="The crime book — every page of it" when={inSection("dark")}>
        <p className="mb-2 text-sm leading-relaxed">
          Every real-life crime category, fitted to the harbor&apos;s trades.
          Free will is the whole point of Vesskar — and so is the justice
          system that answers it: witnesses, heat, trials, bail, the Cells.
          {fest ? ` Tonight's cover: ${fest.name} — crowds make witnesses scarcer.` : ""}
        </p>
        <ul className="space-y-1.5">
          {CRIME_BOOK.map((c) => {
            const last = state.undertakings[c.id] ?? -99;
            const cooling = state.day - last < c.cooldownDays;
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-1.5 last:border-0">
                <span className="text-[13px]">
                  <strong>{c.name}</strong>{" "}
                  <span className="text-[var(--dim)]">
                    ({c.category}) — {c.detail} Pays {c.gold > 0 ? `${c.gold}g` : c.gold < 0 ? `costs ${-c.gold}g` : "nothing"} · heat {c.heat >= 0 ? "+" : ""}{c.heat} · severity {c.severity}/5
                    {cooling ? " · cooling down" : ""}
                  </span>
                </span>
                <button type="button" className={btnDanger} disabled={cooling} onClick={() => act(commitCrime(state, c.id))}>
                  Commit
                </button>
              </li>
            );
          })}
        </ul>
      </R12Panel>

      <R12Panel title="Harbor life — the smaller systems" when={inSection("life")}>
        <div className="space-y-4">
          <div>
            <h3 className="text-[13px] font-semibold">A false name (disguise)</h3>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              {state.r12.aliasName && state.r12.aliasUntil >= state.day
                ? `You are walking as "${state.r12.aliasName}" through dawn ${state.r12.aliasUntil + 1}. Heat lands softer; witnesses describe a stranger. Recognition is always possible.`
                : "Walk under an alias for five dawns (12 gold): papers, a coat, a landlord who doesn't ask."}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={aliasDraft}
                onChange={(e) => setAliasDraft(e.target.value)}
                placeholder="The alias's name"
                aria-label="Alias name"
                maxLength={40}
                className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
              />
              <button type="button" className={btn} onClick={() => act(adoptAlias(state, aliasDraft))}>
                Adopt alias (12g)
              </button>
              {state.r12.aliasName && (
                <button type="button" className={btn} onClick={() => act(dropAlias(state))}>
                  Drop the alias
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="text-[13px] font-semibold">The loansharks</h3>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              {state.r12.sharkOwed > 0
                ? `You owe the sharks ${state.r12.sharkOwed} gold, patience ending dawn ${state.r12.sharkDue + 1}, escalation stage ${state.r12.sharkStage}. After that: interest, then collectors, then collection in kind.`
                : "Faster than the bank and worse in every other way: 40 or 80 gold now, half again owed in four dawns."}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <button type="button" className={btn} disabled={state.r12.sharkOwed > 0} onClick={() => act(borrowShark(state, 40))}>
                Borrow 40g (owe 60)
              </button>
              <button type="button" className={btn} disabled={state.r12.sharkOwed > 0} onClick={() => act(borrowShark(state, 80))}>
                Borrow 80g (owe 120)
              </button>
              <button type="button" className={btn} disabled={state.r12.sharkOwed <= 0} onClick={() => act(repayShark(state))}>
                Repay in full
              </button>
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="text-[13px] font-semibold">The fighting pits, under the Gull</h3>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              Fight for a purse, or bet on somebody else&apos;s anatomy. The
              Watch tolerates the pits precisely as much as it is paid to.
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <button type="button" className={btnDanger} onClick={() => act(pitFight(state))}>
                Fight in the pit
              </button>
              <button type="button" className={btn} onClick={() => act(pitBet(state, 15))}>
                Bet 15g on a fighter
              </button>
              <button type="button" className={btn} onClick={() => act(pitBet(state, 40))}>
                Bet 40g
              </button>
            </div>
          </div>

          {state.r12.hunterLevel > 0 && (
            <div className="border-t border-[var(--border)] pt-3">
              <h3 className="text-[13px] font-semibold">
                {state.r12.hunterName} is hunting you (pursuit {state.r12.hunterLevel}/3)
              </h3>
              <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                A professional with your name on a contract. Settle it, or
                cool your heat below 40 and let the contract lapse.
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <button type="button" className={btnDanger} onClick={() => act(faceHunter(state, "fight"))}>
                  Face them
                </button>
                <button type="button" className={btn} onClick={() => act(faceHunter(state, "flee"))}>
                  Run the false trails
                </button>
                <button type="button" className={btn} onClick={() => act(faceHunter(state, "bribe"))}>
                  Buy the trail cold ({30 + state.r12.hunterLevel * 25}g)
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="text-[13px] font-semibold">The hearth&apos;s animal</h3>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              {state.r12.petKind
                ? `${state.r12.petName} the ${state.r12.petKind} keeps your hearth — loyalty ${Math.round(state.r12.petLoyalty)}/100. A dog's alarm turns raiders; a tended animal steadies the house. Enemies have aimed at pets before. So has ruin.`
                : "Adopt a harbor dog or cat (8 gold). A base with an animal in it is a home — the harbor can tell, and so can raiders."}
            </p>
            {!state.r12.petKind && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={petNameDraft}
                  onChange={(e) => setPetNameDraft(e.target.value)}
                  placeholder="The animal's name"
                  aria-label="Pet name"
                  maxLength={30}
                  className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
                />
                <button type="button" className={btn} onClick={() => act(adoptPet(state, "dog", petNameDraft))}>
                  Adopt a dog (8g)
                </button>
                <button type="button" className={btn} onClick={() => act(adoptPet(state, "cat", petNameDraft))}>
                  Adopt a cat (8g)
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="text-[13px] font-semibold">Your will</h3>
            <p className="text-[13px] leading-relaxed text-[var(--dim)]">
              {state.r12.willHeir
                ? `Written and filed: your house, gold, and grudges pass to ${state.r12.willHeir === "temple" ? "the Bell Temple" : state.r12.willHeir === "crew" ? "your crew" : state.r12.willHeir.startsWith("child:") ? "your named child" : npcName(state.r12.willHeir)}. Disputed wills go before judges; forged ones are in the crime book.`
                : "Unwritten. If the harbor takes you suddenly, your house is divided by other people's arithmetic. Write it while your hand is steady."}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <select
                value={heirDraft}
                onChange={(e) => setHeirDraft(e.target.value)}
                aria-label="Will heir"
                className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
              >
                <option value="">Choose an heir…</option>
                <option value="temple">The Bell Temple</option>
                <option value="crew">My crew, to divide</option>
                {state.children.filter((c) => c.alive).map((c) => (
                  <option key={c.id} value={`child:${c.id}`}>
                    My child {c.name || "(unnamed)"}
                  </option>
                ))}
                {living.map((c) => (
                  <option key={c.id} value={c.id}>
                    {publicName(state, c.id)}
                  </option>
                ))}
              </select>
              <button type="button" className={btn} disabled={!heirDraft} onClick={() => act(writeWill(state, heirDraft))}>
                Write the will
              </button>
            </div>
          </div>

          {state.r12.funerals.length > 0 && (
            <div className="border-t border-[var(--border)] pt-3">
              <h3 className="text-[13px] font-semibold">Funerals waiting</h3>
              {state.r12.funerals.map((f) => (
                <div key={f} className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="text-[13px]">{npcName(f)}</span>
                  <button type="button" className={btn} onClick={() => act(holdFuneral(state, f, "attend"))}>
                    Attend, silently
                  </button>
                  <button type="button" className={btn} onClick={() => act(holdFuneral(state, f, "speak"))}>
                    Speak for them
                  </button>
                  <button type="button" className={btnDanger} onClick={() => act(holdFuneral(state, f, "scene"))}>
                    Make a scene
                  </button>
                </div>
              ))}
            </div>
          )}

          {state.r12.letters.length > 0 && (
            <div className="border-t border-[var(--border)] pt-3">
              <h3 className="text-[13px] font-semibold">Letters at the base</h3>
              <ul className="mt-1 space-y-1.5">
                {[...state.r12.letters].slice(-8).reverse().map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px]">
                      {l.read ? "" : "✉ "}
                      <strong>{l.from}</strong>{" "}
                      <span className="text-[var(--dim)]">— {l.subject} · day {l.day}</span>
                    </span>
                    <button type="button" className={btn} onClick={() => act(readLetter(state, l.id))}>
                      Read
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {state.children.some((c) => c.alive && c.ageYears >= 8 && c.ageYears < 16) && (
            <div className="border-t border-[var(--border)] pt-3">
              <h3 className="text-[13px] font-semibold">Apprenticeships</h3>
              {state.children
                .filter((c) => c.alive && c.ageYears >= 8 && c.ageYears < 16)
                .map((c) => (
                  <div key={c.id} className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-[13px]">
                      {c.name || "Your child"} ({Math.floor(c.ageYears)}){" "}
                      {state.r12.apprentice[c.id]
                        ? `— apprenticed to ${npcName(state.r12.apprentice[c.id]!)}`
                        : "— unplaced"}
                    </span>
                    <select
                      value={mentorDraft[c.id] ?? ""}
                      onChange={(e) => setMentorDraft((d) => ({ ...d, [c.id]: e.target.value }))}
                      aria-label={`Mentor for ${c.name || "your child"}`}
                      className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
                    >
                      <option value="">Choose a mentor…</option>
                      {living.map((m) => (
                        <option key={m.id} value={m.id}>
                          {publicName(state, m.id)} — {m.role}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={btn}
                      disabled={!mentorDraft[c.id]}
                      onClick={() => act(apprenticeChild(state, c.id, mentorDraft[c.id] as NpcId))}
                    >
                      Apprentice them
                    </button>
                  </div>
                ))}
            </div>
          )}

          {state.r12.scars.length > 0 && (
            <p className="border-t border-[var(--border)] pt-3 text-[13px] leading-relaxed text-[var(--dim)]">
              Your body&apos;s permanent book:{" "}
              {state.r12.scars.map((id) => SCARS.find((x) => x.id === id)?.name ?? id).join("; ")}.
              People read it before they read your face.
            </p>
          )}
        </div>
      </R12Panel>

      <R12Panel title="Your crew — colors, mark & motto" when={inSection("life")}>
        <p className="mb-2 text-sm leading-relaxed">
          {state.crewName
            ? `${state.crewName} flies ${markById(state.r12.groupMark).name} ${markById(state.r12.groupMark).glyph} in its colors — shown on your base door, the roster, the chronicle, and the card your story ends on.`
            : "Name your crew first (the crew section above, once an ally is sworn) — then strike its colors and mark here. NPC houses fly their own; yours should answer them."}
        </p>
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex h-14 w-14 items-center justify-center rounded-lg border border-[var(--border)] text-2xl"
            style={{
              background: `linear-gradient(135deg, ${state.r12.groupColor} 0 55%, ${state.r12.groupColor2} 55% 100%)`,
              color: "#f6efdd",
              textShadow: "0 1px 3px rgba(0,0,0,0.7)",
            }}
          >
            {markById(state.r12.groupMark).glyph}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[13px] font-semibold" htmlFor="r12-color1">
              First color
            </label>
            <input
              id="r12-color1"
              type="color"
              value={state.r12.groupColor}
              onChange={(e) => act(setGroupIdentity(state, { color: e.target.value }))}
              className="h-9 w-14 rounded border border-[var(--border)]"
            />
            <label className="text-[13px] font-semibold" htmlFor="r12-color2">
              Second color
            </label>
            <input
              id="r12-color2"
              type="color"
              value={state.r12.groupColor2}
              onChange={(e) => act(setGroupIdentity(state, { color2: e.target.value }))}
              className="h-9 w-14 rounded border border-[var(--border)]"
            />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Crew insignia">
          {GROUP_MARKS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={state.r12.groupMark === m.id}
              className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase ${
                state.r12.groupMark === m.id
                  ? "bg-[var(--accent)] text-[#101216]"
                  : "border border-[var(--border)]"
              }`}
              onClick={() => act(setGroupIdentity(state, { mark: m.id }))}
            >
              {m.glyph} {m.name.replace("The ", "")}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={mottoDraft ?? state.r12.groupMotto}
            onChange={(e) => setMottoDraft(e.target.value)}
            placeholder="The crew's motto — its words, flown under the mark"
            aria-label="Crew motto"
            maxLength={80}
            className="min-h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
          />
          <button
            type="button"
            className={btn}
            onClick={() => act(setGroupIdentity(state, { motto: mottoDraft ?? state.r12.groupMotto }))}
          >
            Set the motto
          </button>
        </div>
      </R12Panel>

      <R12Panel title="The cast, growing — harbor prowess" when={inSection("life")}>
        <p className="mb-2 text-sm leading-relaxed">
          Everyone in Vesskar levels: days survived, deeds done, chairs
          held, and hatreds nursed all compound. The driven climb fastest —
          which is why your own skill points are a budget, not a decoration.
        </p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {living
            .map((c) => ({ c, lvl: npcLevel(state, c.id) }))
            .sort((x, y) => y.lvl - x.lvl)
            .map(({ c, lvl }) => (
              <li key={c.id} className="flex items-center justify-between gap-2 text-[13px]">
                <span>
                  {publicName(state, c.id)}{" "}
                  <span className="text-[var(--dim)]">
                    {state.villainId === c.id ? "· holds the chair" : ""}{" "}
                    {(state.relationships[c.id] ?? 0) >= 40
                      ? `· prowess clear to a friend's eye`
                      : ""}
                  </span>
                </span>
                <span className="font-semibold">Lv {lvl}</span>
              </li>
            ))}
        </ul>
      </R12Panel>
    </>
  );
}
