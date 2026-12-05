// Round twenty-seven — the people's panels:
//
//  - People & power: a person, in person — their voice (once truly
//    met), their daily rhythm (once learned), their stated ambition
//    and where it stands, and the secret they may one day trust you
//    with, with the three things a secret can be used for.
//  - The arcs board: the cast's own troubles, open on the world
//    clock — help, exploit, or watch the dawn settle them.
//  - Letters: write from the panel (or straight from the freeform
//    box), watch the post move, keep both sides in the Codex.
//  - The apprentice: Pip, taught by hand.
//  - Warden & home: hosting — your table, your guest list, their
//    reasons.
//  - City & quests: Bell Day, and the memory of every Bell Day.
//  - Scene capture: any moment, kept as a card — only ever what
//    the player themselves saw.

import { useState } from "react";
import {
CAST,
cassianDiscovered,
type GameState,
type NpcId,
} from "./game/types";
import { DISTRICTS } from "./game/systems";
import { Panel } from "./round24panel";
import {
AMBITIONS,
APPRENTICE_TASKS,
ARCS,
GATHERING_KINDS,
LETTER_KINDS,
SECRETS,
SECRET_TRUST,
ambitionStage,
arcBeatIndex,
arcOpen,
assignApprenticeTask,
bellBeat,
captureCardText,
earnSecret,
hostGathering,
learnRoutine,
nextBellDay,
resolveArcBeat,
routineLearned,
routineNow,
takeApprentice,
teachLesson,
useSecret,
voiceOf,
writeLetter,
} from "./game/round27";

type Act = (r: { state: GameState; note: string }) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";
const PHASES = ["Dawn", "Day", "Dusk", "Night"];
const districtName = (id: string): string =>
  DISTRICTS.find((d) => d.id === id)?.name ?? id;

function personKnown(s: GameState, id: NpcId): boolean {
  return voiceOf(s, id) !== null;
}

export function Round27PeoplePanels({
  state,
  act,
  section = "all",
}: {
  state: GameState;
  act: Act;
  /** Round thirty-five: the People shelf shows one section at a
   *  time — the person in person, the cast's arcs, letters, or the
   *  apprentice. */
  section?: "all" | "person" | "arcs" | "letters" | "apprentice";
}) {
  const inSection = (g: "person" | "arcs" | "letters" | "apprentice") =>
    section === "all" || section === g;
  const [who, setWho] = useState<NpcId>("mara");
  const living = CAST.filter(
    (c) =>
      !state.dead.includes(c.id) &&
      (c.id !== "cassian" || cassianDiscovered(state)),
  );
  const npc = CAST.find((c) => c.id === who) ?? living[0]!;
  const voice = npc ? voiceOf(state, npc.id) : null;
  const ambition = npc ? AMBITIONS[npc.id] : undefined;
  const secret = npc ? SECRETS[npc.id] : undefined;
  const rel = npc ? (state.relationships[npc.id] ?? 0) : 0;
  const learned = npc ? routineLearned(state, npc.id) : false;
  const hereNow = npc ? routineNow(state, npc.id) : null;
  const [letterTo, setLetterTo] = useState<string>("sella");
  const [letterKind, setLetterKind] = useState<string>("word");
  const [letterWords, setLetterWords] = useState("");
  const ap = state.r27.apprentice;
  const hardCount = state.flags.filter((f) => f === "r27_lesson_hard").length;
  const openArcs = ARCS.filter((a) => arcOpen(state, a));
  const settledArcs = ARCS.filter((a) => state.r27.arcEnd[a.id]);

  return (
    <>
      <Panel title="🗣 A person, in person — voice, rhythm, ambition, trust" when={inSection("person")}>
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          Nobody in Vesskar arrives labeled. What follows is what you have
          actually learned about a soul by meeting them: how they talk, where
          their days go, what they want, and — at real trust — what they have
          never told anyone. Standing is earned; this is the ledger of the
          earning.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {living.map((c) => (
            <button
              key={c.id}
              type="button"
              className={npc?.id === c.id ? btnAccent : btn}
              onClick={() => setWho(c.id)}
            >
              {c.name.split(" ")[0]}
            </button>
          ))}
        </div>
        {npc && (
          <div className="mt-3 space-y-3">
            <p className="text-[15px] leading-relaxed">
              <strong>{npc.name}</strong> — {npc.role}. Regard:{" "}
              {Math.round(rel)}.
            </p>
            {voice ? (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3">
                <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                  How they talk
                </p>
                <p className="mt-1 text-sm leading-relaxed">{voice.rhythm}</p>
                <p className="mt-1 text-sm leading-relaxed">
                  <em>Register:</em> {voice.formality}
                </p>
                <p className="mt-1 text-sm leading-relaxed">
                  <em>Under stress:</em> {voice.tell}
                </p>
                <p className="mt-2 border-l-2 border-[var(--accent)] pl-3 text-sm italic leading-relaxed">
                  “{voice.lines[0]}”
                </p>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-[var(--dim)]">
                You haven't truly met {npc.name.split(" ")[0]} yet — a voice
                reveals itself in conversation, evenings, and shared trouble,
                not in a directory.
              </p>
            )}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3">
              <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                Their day, by the hour
              </p>
              {learned ? (
                <ul className="mt-1 space-y-1">
                  {[0, 1, 2, 3].map((i) => {
                    const r = npc ? routineNow({ ...state, phase: i }, npc.id) : null;
                    return (
                      <li key={i} className="text-sm leading-relaxed">
                        <strong>{PHASES[i]}:</strong>{" "}
                        {r ? `${districtName(r.district)} — ${r.doing}` : "—"}
                        {state.phase === i ? " (this hour)" : ""}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <>
                  <p className="mt-1 text-sm leading-relaxed">
                    You don't know their rhythm yet. Learn it, and visits,
                    gifts — and worse — can be planned against it, the way the
                    harbor plans against yours.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className={btn}
                      disabled={state.r27.routineAskDay >= state.day}
                      onClick={() => act(learnRoutine(state, npc.id, "ask"))}
                    >
                      {state.r27.routineAskDay >= state.day
                        ? "Asked around today"
                        : "Ask around about them (1/day)"}
                    </button>
                    {hereNow && hereNow.district === state.district && (
                      <button
                        type="button"
                        className={btn}
                        onClick={() => act(learnRoutine(state, npc.id, "meet"))}
                      >
                        They are here this hour — watch &amp; learn
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
            {ambition && personKnown(state, npc.id) && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3">
                <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                  What they want
                </p>
                <p className="mt-1 text-sm leading-relaxed">{ambition.goal}</p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                  {state.r27.ambitionEnd[npc.id] === "won"
                    ? `Settled — they got it. ${ambition.won}`
                    : state.r27.ambitionEnd[npc.id] === "lost"
                      ? `Settled — it closed. ${ambition.lost}`
                      : ambitionStage(
                          ambition,
                          state.r27.ambitions[npc.id] ?? 10,
                        )}
                </p>
              </div>
            )}
            {secret && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3">
                <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                  What they have never told anyone
                </p>
                {state.r27.secretsKnown.includes(npc.id) ? (
                  <>
                    <p className="mt-1 text-sm leading-relaxed">{secret.secret}</p>
                    {state.r27.secretsUsed[npc.id] ? (
                      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                        You have{" "}
                        {state.r27.secretsUsed[npc.id] === "comforted"
                          ? "held this kindly. Trust kept is trust compounded."
                          : state.r27.secretsUsed[npc.id] === "protected"
                            ? "buried this properly, at your own expense. It stays buried."
                            : "SPENT this — sold it for coin and fear. What remains between you is a debt they're deciding how to collect."}
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          className={btn}
                          onClick={() => act(useSecret(state, npc.id, "comforted"))}
                        >
                          Hold it kindly
                        </button>
                        <button
                          type="button"
                          className={btn}
                          disabled={state.gold < secret.protectCost}
                          onClick={() => act(useSecret(state, npc.id, "protected"))}
                        >
                          Bury it properly ({secret.protectCost} gold)
                        </button>
                        <button
                          type="button"
                          className={btn}
                          onClick={() => act(useSecret(state, npc.id, "leveraged"))}
                        >
                          Use it — leverage ({secret.leveragePay} gold)
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-sm leading-relaxed">
                      There is something — you can tell by the shape of the
                      silences. It opens at regard {SECRET_TRUST}; yours
                      stands at {Math.round(rel)}.
                    </p>
                    <button
                      type="button"
                      className={`mt-2 ${btn}`}
                      onClick={() => act(earnSecret(state, npc.id))}
                    >
                      Ask what they've never told anyone
                    </button>
                  </>
                )}
              </div>
            )}
            {npc && !secret && npc.id !== "cassian" && (
              <p className="text-sm leading-relaxed text-[var(--dim)]">
                {npc.id === "pip"
                  ? "Pip is twelve. Whatever he is carrying, it is a child's carrying, and this game does not make it merchandise."
                  : "If they keep a secret the harbor hasn't priced, it hasn't surfaced in your company yet."}
              </p>
            )}
          </div>
        )}
      </Panel>

      <Panel title="🧵 Their own troubles — the cast's arcs" when={inSection("arcs")}>
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          These are not your quests. They are other people's lives, moving on
          the world clock: help a beat and it costs you; exploit it and it
          pays you; leave a beat alone four days and the harbor settles it
          without you — sideways, usually, and the journal keeps what
          happened.
        </p>
        {openArcs.length === 0 && settledArcs.length === 0 && (
          <p className="mt-2 text-sm leading-relaxed">
            Nothing has surfaced yet. Live a few days — Vesskar's troubles
            introduce themselves on their own schedule.
          </p>
        )}
        <div className="mt-2 space-y-3">
          {openArcs.map((def) => {
            const beat = def.beats[arcBeatIndex(state, def)]!;
            return (
              <div
                key={def.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3"
              >
                <p className="font-display text-[12px] font-bold tracking-widest uppercase">
                  {def.title} — {CAST.find((c) => c.id === def.npc)?.name} ·
                  beat {arcBeatIndex(state, def) + 1} of 3
                </p>
                <p className="mt-1 text-sm leading-relaxed">{beat.text}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={btnAccent}
                    onClick={() => act(resolveArcBeat(state, def.id, "help"))}
                  >
                    {beat.helpLabel}
                    {beat.helpCost > 0 ? ` (${beat.helpCost} gold)` : ""}
                  </button>
                  <button
                    type="button"
                    className={btn}
                    onClick={() => act(resolveArcBeat(state, def.id, "exploit"))}
                  >
                    {beat.exploitLabel}
                  </button>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                  Or do nothing. In four days the harbor decides for you.
                </p>
              </div>
            );
          })}
          {settledArcs.map((def) => (
            <p key={def.id} className="text-sm leading-relaxed text-[var(--dim)]">
              <strong>{def.title}</strong> — settled{" "}
              {state.r27.arcEnd[def.id] === "helped"
                ? "with your help"
                : state.r27.arcEnd[def.id] === "exploited"
                  ? "at your profit"
                  : "without you"}
              . The Crier carried the ending; the journal keeps the road.
            </p>
          ))}
        </div>
      </Panel>

      <Panel title="✉️ Letters — yours and theirs" when={inSection("letters")}>
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          Write here, or straight from the freeform box under any scene —
          “write a letter to Sella: …”. The post moves at dawn; answers take
          a few days and come back in the writer's own voice. Both sides are
          kept. A threat in writing is evidence, and evidence travels.
        </p>
        <div className="mt-2 grid gap-2">
          <label className="text-xs font-semibold tracking-widest uppercase">
            To
            <select
              className="mt-1 block w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-sm"
              value={letterTo}
              onChange={(e) => setLetterTo(e.target.value)}
            >
              {living.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold tracking-widest uppercase">
            Kind
            <select
              className="mt-1 block w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-sm"
              value={letterKind}
              onChange={(e) => setLetterKind(e.target.value)}
            >
              {LETTER_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs leading-relaxed text-[var(--dim)]">
            {LETTER_KINDS.find((k) => k.id === letterKind)?.detail}
          </p>
          <label className="text-xs font-semibold tracking-widest uppercase">
            Your words
            <textarea
              className="mt-1 block w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-sm"
              rows={4}
              maxLength={600}
              value={letterWords}
              onChange={(e) => setLetterWords(e.target.value)}
              placeholder="Write it the way you'd say it at their door — because that's how they'll read it."
            />
          </label>
          <button
            type="button"
            className={btnAccent}
            disabled={letterWords.trim().length < 3}
            onClick={() => {
              act(writeLetter(state, letterTo, letterKind, letterWords));
              setLetterWords("");
            }}
          >
            Send with the dawn post
          </button>
        </div>
        <div className="mt-3 space-y-3">
          {state.r27.lettersOut.length === 0 && (
            <p className="text-sm leading-relaxed text-[var(--dim)]">
              No letters yet. The harbor's whole emotional economy runs on
              paper — be the first entry in your own book.
            </p>
          )}
          {[...state.r27.lettersOut].reverse().map((l) => (
            <div
              key={l.id}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3"
            >
              <p className="font-display text-[11px] font-bold tracking-widest uppercase">
                To {CAST.find((c) => c.id === l.to)?.name ?? l.to} ·{" "}
                {LETTER_KINDS.find((k) => k.id === l.kind)?.name ?? l.kind} ·
                day {l.day}
                {l.paid > 0 ? ` · it paid ${l.paid} gold` : ""}
              </p>
              <p className="mt-1 text-sm italic leading-relaxed">“{l.words}”</p>
              <p className="mt-1 text-sm leading-relaxed">
                {l.deliveredDay === 0
                  ? "In the post — it lands at dawn."
                  : l.reply
                    ? l.reply
                    : "Delivered. No answer yet — answers take a few days, and some letters are answered with silence."}
              </p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="🧒 The apprentice" when={inSection("apprentice")}>
        {ap ? (
          <div className="space-y-2">
            <p className="text-sm leading-relaxed">
              <strong>Pip</strong> — your apprentice since day {ap.startedDay}.{" "}
              {ap.lessons} lesson{ap.lessons === 1 ? "" : "s"} taught,{" "}
              {hardCount} of them hard.
              {ap.taskDue > 0
                ? ` Out on an errand until dawn.`
                : ""}{" "}
              {ap.road
                ? `His road has settled: ${ap.road === "surpassing" ? "he is surpassing his schooling — a colleague in the making" : ap.road === "bitter" ? "bitter — flawless work, no love in it" : "loyal — steady, and his own"}.`
                : "His road is still forming. How you teach is what it forms around."}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className={btn}
                disabled={ap.lastLessonDay >= state.day}
                onClick={() => act(teachLesson(state, "patient"))}
              >
                Teach a patient lesson
              </button>
              <button
                type="button"
                className={btn}
                disabled={ap.lastLessonDay >= state.day}
                onClick={() => act(teachLesson(state, "hard"))}
              >
                Teach a hard lesson
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {APPRENTICE_TASKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={btn}
                  disabled={ap.taskDue > 0}
                  onClick={() => act(assignApprenticeTask(state, t.id))}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-[var(--dim)]">
              {APPRENTICE_TASKS.map((t) => `${t.name}: ${t.detail}`).join(" · ")}
              {" "}An apprentice untended for a week ships out. Ana's condition
              stands: teach him something that keeps him alive.
            </p>
          </div>
        ) : state.r27.apprenticeEnd ? (
          <p className="text-sm leading-relaxed">
            The apprenticeship has ended —{" "}
            {state.r27.apprenticeEnd === "surpassing"
              ? "Pip surpassed his schooling and stands as crew, a colleague in the making. The harbor tells it as a story about teaching done right."
              : state.r27.apprenticeEnd === "bitter"
                ? "Pip learned the work and unlearned the teacher. The road closed hard, the way he was taught."
                : state.r27.apprenticeEnd === "gone"
                  ? "Pip shipped out, untended. The berth was real, the blessing was his sister's, and the lesson the harbor took was about promises."
                  : state.r27.apprenticeEnd === "sea"
                    ? "Pip came of age and took to the water, as dock orphans with skills do."
                    : "Pip stands as loyal crew — the road of a well-kept apprentice."}
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-sm leading-relaxed">
              Pip of the crane decks — twelve years old, feral, funny, and
              keeping a mental ledger of every kindness and cruelty, just like
              the city does. Take him as your apprentice and the ledger gets a
              teacher's column: lessons shape his road — he can surpass you,
              stand loyal, turn bitter under a hard school, or ship out
              untended. His sister's condition: teach him something that keeps
              him alive.
            </p>
            <button
              type="button"
              className={btnAccent}
              onClick={() => act(takeApprentice(state))}
            >
              Take Pip as your apprentice
            </button>
            <p className="text-xs leading-relaxed text-[var(--dim)]">
              He trusts actions, never words — the offer needs his regard at
              10 or better before he'll believe it's real.
            </p>
          </div>
        )}
      </Panel>
    </>
  );
}

export function Round27HomePanels({
  state,
  act,
}: {
  state: GameState;
  act: Act;
}) {
  const [kind, setKind] = useState<string>("dinner");
  const [guests, setGuests] = useState<string[]>([]);
  const eligible = CAST.filter(
    (c) =>
      !state.dead.includes(c.id) &&
      (c.id !== "cassian" || cassianDiscovered(state)),
  );
  const toggle = (id: string) =>
    setGuests((g) =>
      g.includes(id) ? g.filter((x) => x !== id) : [...g, id].slice(0, 6),
    );
  return (
    <Panel title="🍽 Your table — hosting">
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        A Warden's table is a court, a confessional, and a treaty at once.
        Pick the occasion and up to six guests; who comes, who refuses, and
        why is decided by the standing you have actually earned with each of
        them. Needs a real house (base level 1+), and three days between
        gatherings.
        {state.r27.gatherings > 0
          ? ` You have hosted ${state.r27.gatherings} gathering${state.r27.gatherings === 1 ? "" : "s"}.`
          : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {GATHERING_KINDS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={kind === g.id ? btnAccent : btn}
            onClick={() => setKind(g.id)}
          >
            {g.name}
            {g.cost > 0 ? ` · ${g.cost}g` : ""}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        {GATHERING_KINDS.find((g) => g.id === kind)?.detail}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {eligible.map((c) => (
          <button
            key={c.id}
            type="button"
            className={guests.includes(c.id) ? btnAccent : btn}
            onClick={() => toggle(c.id)}
            aria-pressed={guests.includes(c.id)}
          >
            {c.name.split(" ")[0]}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`mt-3 ${btnAccent}`}
        disabled={guests.length === 0}
        onClick={() => act(hostGathering(state, kind, guests))}
      >
        Set the table ({guests.length} invited)
      </button>
    </Panel>
  );
}

export function Round27CityPanels({
  state,
  act,
}: {
  state: GameState;
  act: Act;
}) {
  const pending = state.r27.bellPending;
  const beatsDone = state.r27.bellBeats;
  const beatBtn = (id: string, label: string, key = id) => (
    <button
      type="button"
      className={btn}
      disabled={beatsDone.includes(key)}
      onClick={() => act(bellBeat(state, id))}
    >
      {beatsDone.includes(key) ? `✓ ${label}` : label}
    </button>
  );
  return (
    <Panel title="🔔 Bell Day — the festival of the turning">
      {pending ? (
        <div className="space-y-2">
          <p className="text-sm leading-relaxed">
            <strong>Today.</strong> The whole cast in one street, the bell
            doing its annual arithmetic in public. Live the beats you choose
            — each once, none repeated — before tomorrow's dawn files the
            day into memory.
            {state.r27.bellYears.length > 0
              ? ` Last year: ${state.r27.bellYears[state.r27.bellYears.length - 1]!.note}`
              : ""}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {beatBtn("procession", "Walk the procession")}
            {beatBtn("ceremony", "Hear the bell name the year")}
            {beatBtn("market_work", "Work the festival market", "market")}
            {beatBtn("market_shadow", "Work the crowd instead", "market")}
            {beatBtn("scores_forgive", "Forgive a score in public", "scores")}
            {beatBtn("scores_collect", "Collect what's owed in public", "scores")}
            {beatBtn("family", "Spend the heart of it with your own")}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm leading-relaxed">
            Once a turning — day {nextBellDay(state)} is next — the
            procession assembles the whole city, the great bell names who it
            honors and who it shames, scores settle in public, and the day
            is remembered by name for a year. Plan like the harbor does:
            Bell Day is when private things become civic facts.
          </p>
          {state.r27.bellYears.map((y) => (
            <p key={y.year} className="text-sm leading-relaxed text-[var(--dim)]">
              {y.note}
            </p>
          ))}
        </div>
      )}
    </Panel>
  );
}

/** A moment, kept as a card. Shows only what the player themselves
 *  saw — the scene's name, their choice, the fallout they were
 *  shown. Copy puts the plain-text card on the clipboard; the box
 *  below is there if the clipboard refuses. */
export function CaptureCardView({
  sceneTitle,
  choice,
  outcome,
  state,
  clsName,
  titleLine,
}: {
  sceneTitle: string;
  choice: string;
  outcome: string;
  state: GameState;
  clsName: string;
  titleLine: string;
}) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const text = captureCardText({
    sceneTitle,
    choice,
    outcome,
    s: state,
    clsName,
    titleLine,
  });
  if (!open)
    return (
      <button type="button" className={btn} onClick={() => setOpen(true)}>
        📸 Capture this moment
      </button>
    );
  return (
    <div className="mt-2 rounded-xl border border-[var(--accent)] bg-[var(--surface-alt)] p-3">
      <p className="font-display text-[12px] font-bold tracking-widest uppercase">
        {sceneTitle}
      </p>
      <p className="mt-1 text-sm leading-relaxed">
        <strong>The choice:</strong> {choice || "—"}
      </p>
      <p className="mt-1 text-sm leading-relaxed">
        <strong>The fallout:</strong>{" "}
        {outcome.replace(/\s+/g, " ").slice(0, 420)}
        {outcome.length > 420 ? "…" : ""}
      </p>
      <p className="mt-1 text-xs text-[var(--dim)]">
        Warden {state.wardenName || "Unnamed"}
        {titleLine ? ` — ${titleLine}` : ""} · {clsName} · Day {state.day} ·
        the card holds only what you saw. Nothing hidden rides along.
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          className={btnAccent}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Copied ✓" : "Copy the card as text"}
        </button>
        <button type="button" className={btn} onClick={() => setOpen(false)}>
          Put it away
        </button>
      </div>
      <textarea
        className="mt-2 block w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-xs"
        rows={9}
        readOnly
        value={text}
        aria-label="The capture card as plain text"
      />
    </div>
  );
}
