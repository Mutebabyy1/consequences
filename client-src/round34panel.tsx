// Round thirty-four — THE ORGANIZED HARBOR + THE AFTERLIFE BOOK.
//
// The Warden's standing order, built: nothing lives in a long
// scroll any more. What happened in the game has ONE home
// (Activity). Note-type records have ONE home (Notes). News and
// rumors have ONE home (News). Messages and letters have ONE home
// (Inbox). And the dead have one book (the Afterlife) that says
// where every soul actually is.

import { useMemo, useState } from "react";
import type { GameState } from "./game/types";
import { DISTRICTS } from "./game/systems";
import { Panel } from "./round24panel";
import {
  QUICK_REPLIES,
  markLetterRead,
  markThreadRead,
  npcName,
  sendText,
  setMuted,
  unreadInbox,
  unreadTexts,
} from "./game/round33";
import {
  ANGEL_CHANCE,
  ANGEL_COOLDOWN_DAYS,
  afterlifeLine,
  askGhostWitness,
  purgeGhost,
  seekGuidance,
  soulMark,
  type R34Result,
} from "./game/round34";

type Act = (r: { state: GameState; note: string }) => void;

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[var(--on-accent)] uppercase disabled:opacity-40";
const lbl = "font-display text-[10px] font-bold tracking-widest text-[var(--dim)] uppercase";
const inputCls =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm";

// ============================================================
// ACTIVITY — strictly what has happened in the game: the
// chronicle of decisions and outcomes, grouped by chapter,
// paged, and nothing else.
// ============================================================

export function ActivityPanel({ state }: { state: GameState }) {
  const [chapter, setChapter] = useState<number>(0); // 0 = all
  const [shown, setShown] = useState(15);
  const [query, setQuery] = useState("");
  const entries = useMemo(() => {
    const all = [...state.chronicle].reverse();
    const q = query.trim().toLowerCase();
    return all.filter(
      (e) =>
        (chapter === 0 || e.chapter === chapter) &&
        (q === "" ||
          `${e.sceneTitle} ${e.action} ${e.outcome}`.toLowerCase().includes(q)),
    );
  }, [state.chronicle, chapter, query]);
  const chapters = useMemo(
    () => [...new Set(state.chronicle.map((e) => e.chapter))].sort((a, b) => a - b),
    [state.chronicle],
  );
  return (
    <Panel title={`📜 Activity — ${state.chronicle.length} recorded deeds`}>
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        Everything that has happened in this game, and nothing else: every
        decision, every outcome, in the order the harbor lived them. Newest
        first, grouped by chapter.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Activity chapters">
        <button type="button" role="tab" aria-selected={chapter === 0} className={chapter === 0 ? btnAccent : btn} onClick={() => { setChapter(0); setShown(15); }}>
          All chapters
        </button>
        {chapters.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={chapter === c} className={chapter === c ? btnAccent : btn} onClick={() => { setChapter(c); setShown(15); }}>
            Chapter {c}
          </button>
        ))}
      </div>
      {state.chronicle.length > 15 && (
        <>
          <label className="sr-only" htmlFor="activity-search">Search activity</label>
          <input
            id="activity-search"
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShown(15); }}
            placeholder="Search what happened…"
            className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
          />
        </>
      )}
      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--dim)]">{state.chronicle.length === 0 ? "Nothing recorded yet. The harbor is watching your first move." : "Nothing here matches that search."}</p>
      ) : (
        <>
          <ol className="mt-3 space-y-3">
            {entries.slice(0, shown).map((entry, i) => (
              <li key={i} className="border-b border-[var(--border)] pb-2 last:border-0">
                <p className="text-sm font-semibold">
                  <span className="text-[var(--dim)]">Ch. {entry.chapter} — {entry.sceneTitle}:</span> {entry.action}
                  {entry.freeform && (
                    <span className="font-display ml-2 text-[10px] tracking-widest text-[var(--accent)] uppercase">your own move</span>
                  )}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">{entry.outcome}</p>
              </li>
            ))}
          </ol>
          {entries.length > shown && (
            <button type="button" className={`${btn} mt-2`} onClick={() => setShown((n) => n + 15)}>
              Show more ({entries.length - shown} older deeds)
            </button>
          )}
        </>
      )}
    </Panel>
  );
}

// ============================================================
// NOTES — every note-type record in one labeled place: the
// notices the game marks "Noted", the world's standing notes,
// and the Warden's own journal pages.
// ============================================================

export function NotesPanel({ state }: { state: GameState }) {
  const [tab, setTab] = useState<"notices" | "world" | "journal">("notices");
  const [shown, setShown] = useState(15);
  const pick = (id: "notices" | "world" | "journal") => {
    setTab(id);
    setShown(15);
  };
  return (
    <Panel title="🗒 Notes">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Notes sections">
        {(
          [
            ["notices", `Notices (${state.notices.length})`],
            ["world", `The world, noted (${state.worldNotes.length})`],
            ["journal", `Journal (${state.journal.length})`],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? btnAccent : btn} onClick={() => pick(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-3">
        {tab === "notices" && (
          state.notices.length === 0 ? (
            <p className="text-sm text-[var(--dim)]">No notices waiting. Reports from allies, the road, and the world land here as they come in.</p>
          ) : (
            <>
              <ul className="space-y-2">
                {state.notices.slice(0, shown).map((n, i) => (
                  <li key={i} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">{n}</li>
                ))}
              </ul>
              {state.notices.length > shown && (
                <button type="button" className={`${btn} mt-2`} onClick={() => setShown((n) => n + 15)}>
                  Show more ({state.notices.length - shown} older notices)
                </button>
              )}
            </>
          )
        )}
        {tab === "world" && (
          state.worldNotes.length === 0 ? (
            <p className="text-sm text-[var(--dim)]">The world has noted nothing yet. What the city itself remembers about your deeds will be written here.</p>
          ) : (
            <>
              <ul className="space-y-2">
                {[...state.worldNotes].reverse().slice(0, shown).map((n, i) => (
                  <li key={i} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">{n}</li>
                ))}
              </ul>
              {state.worldNotes.length > shown && (
                <button type="button" className={`${btn} mt-2`} onClick={() => setShown((n) => n + 15)}>
                  Show more ({state.worldNotes.length - shown} older notes)
                </button>
              )}
            </>
          )
        )}
        {tab === "journal" && (
          state.journal.length === 0 ? (
            <p className="text-sm text-[var(--dim)]">No journal pages yet. The Warden writes when a line is crossed — a death, a betrayal, a chapter's turn. The full book also lives in the Library.</p>
          ) : (
            <ul className="space-y-3">
              {[...state.journal].reverse().slice(0, shown).map((j, i) => (
                <li key={i} className="border-b border-[var(--border)] pb-2 last:border-0">
                  <p className="text-sm font-semibold">{j.title} <span className="text-xs font-normal text-[var(--dim)]">· day {j.day}</span></p>
                  <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">{j.text}</p>
                </li>
              ))}
            </ul>
          )
        )}
        {tab === "journal" && state.journal.length > shown && (
          <button type="button" className={`${btn} mt-2`} onClick={() => setShown((n) => n + 15)}>
            Show more ({state.journal.length - shown} older pages)
          </button>
        )}
      </div>
    </Panel>
  );
}

// ============================================================
// NEWS — the rumor mill's half of the News tab (the Harbor Press
// and the city-right-now senses render beside it in App).
// ============================================================

export function RumorsPanel({ state }: { state: GameState }) {
  const r = state.r33;
  return (
    <Panel title="🗞 The Rumor Mill">
      {r.rumors.length === 0 && <p className="text-sm text-[var(--dim)]">The mill is quiet. It will not stay quiet; it is a mill.</p>}
      <div className="flex flex-col gap-1.5">
        {[...r.rumors].slice(-10).reverse().map((rum) => (
          <p key={rum.id} className="text-sm">
            “{rum.text}”{" "}
            <span className="text-[var(--dim)]">
              — heard in {DISTRICTS.find((d) => d.id === rum.district)?.name ?? rum.district}, day {rum.day}
              {rum.truth ? "" : " · the mill itself doubts this telling"}
            </span>
          </p>
        ))}
      </div>
    </Panel>
  );
}

// ============================================================
// INBOX — texts and letters, their own tab, out of the city
// panels. Same harbor courtesy caps, same threads, same mail.
// ============================================================

export function InboxPanel({ state, act }: { state: GameState; act: Act }) {
  const s = state;
  const r = s.r33;
  const [tab, setTab] = useState<"threads" | "letters">("threads");
  const [threadId, setThreadId] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [threadQuery, setThreadQuery] = useState("");
  const [lettersShown, setLettersShown] = useState(15);
  const actState = (st: GameState) => act({ state: st, note: "" });
  const unread = unreadInbox(s);
  const threads = useMemo(
    () =>
      Object.entries(r.threads)
        .map(([npcId, t]) => ({ npcId, ...t }))
        .sort((a, b) => b.messages.length - a.messages.length),
    [r.threads],
  );
  const activeThread = threads.find((t) => t.npcId === threadId) ?? threads[0];
  return (
    <Panel title={`✉ The Inbox${unread > 0 ? ` — ${unread} unread` : ""}`}>
      <div className="flex gap-2" role="tablist" aria-label="Inbox tabs">
        <button type="button" role="tab" aria-selected={tab === "threads"} className={tab === "threads" ? btnAccent : btn} onClick={() => setTab("threads")}>
          Messages{unreadTexts(s) > 0 ? ` (${unreadTexts(s)})` : ""}
        </button>
        <button type="button" role="tab" aria-selected={tab === "letters"} className={tab === "letters" ? btnAccent : btn} onClick={() => setTab("letters")}>
          Letters{r.letters.filter((l) => !l.read).length > 0 ? ` (${r.letters.filter((l) => !l.read).length})` : ""}
        </button>
      </div>
      {tab === "threads" && (
        <div className="mt-3">
          {threads.length === 0 && (
            <p className="text-sm text-[var(--dim)]">No messages yet. The harbor texts the way it does everything: when it has something to say. Deeds, stances, and dawns all write here eventually.</p>
          )}
          {threads.length > 0 && (
            <>
              {threads.length > 8 && (
                <>
                  <label className="sr-only" htmlFor="thread-search">Search conversations</label>
                  <input
                    id="thread-search"
                    type="search"
                    value={threadQuery}
                    onChange={(e) => setThreadQuery(e.target.value)}
                    placeholder="Search conversations…"
                    className="mb-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
                  />
                </>
              )}
              <div className="flex flex-wrap gap-2">
                {threads
                  .filter(
                    (t) =>
                      threadQuery.trim() === "" ||
                      npcName(t.npcId).toLowerCase().includes(threadQuery.trim().toLowerCase()),
                  )
                  .map((t) => (
                  <button key={t.npcId} type="button" className={activeThread?.npcId === t.npcId ? btnAccent : btn} onClick={() => { setThreadId(t.npcId); actState(markThreadRead(s, t.npcId)); }}>
                    {npcName(t.npcId)}{t.unread > 0 ? ` · ${t.unread} new` : ""}{r.muted.includes(t.npcId) ? " · muted" : ""}
                  </button>
                ))}
              </div>
              {activeThread && (
                <div className="mt-3 rounded-lg border border-[var(--border)] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{npcName(activeThread.npcId)}</p>
                    <button type="button" className={btn} onClick={() => actState(setMuted(s, activeThread.npcId, !r.muted.includes(activeThread.npcId)))}>
                      {r.muted.includes(activeThread.npcId) ? "Unmute this thread" : "Mute this thread"}
                    </button>
                  </div>
                  <div className="mt-2 flex max-h-72 flex-col gap-2 overflow-y-auto">
                    {activeThread.messages.map((m, i) => (
                      <div key={i} className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${m.from === "warden" ? "self-end bg-[var(--surface-alt)]" : "self-start border border-[var(--border)]"}`}>
                        <p>{m.body}</p>
                        <p className="mt-0.5 text-xs text-[var(--dim)]">Day {m.day} · {m.from === "warden" ? "you" : npcName(activeThread.npcId)}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {QUICK_REPLIES.map((q) => (
                      <button key={q.label} type="button" className={btn} onClick={() => act(sendText(s, activeThread.npcId, q.body))}>{q.label}</button>
                    ))}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input className={inputCls} value={draft} maxLength={300} onChange={(e) => setDraft(e.target.value)} placeholder={`Write to ${npcName(activeThread.npcId)} in your own words…`} aria-label={`Message to ${npcName(activeThread.npcId)}`} />
                    <button type="button" className={btnAccent} disabled={!draft.trim()} onClick={() => { act(sendText(s, activeThread.npcId, draft)); setDraft(""); }}>Send</button>
                  </div>
                  <p className="mt-1 text-xs text-[var(--dim)]">The harbor's courtesy, enforced: three messages per person per day, and no more — the same courtesy the harbor owes you. The count resets at dawn.</p>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {tab === "letters" && (
        <div className="mt-3 flex flex-col gap-2">
          {r.letters.length === 0 && <p className="text-sm text-[var(--dim)]">No letters at the base yet. Summons, threats, love letters, Registry notices, and warnings from the returned dead all arrive here, on paper, in ink.</p>}
          {[...r.letters].reverse().slice(0, lettersShown).map((l) => (
            <div key={l.id} className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-sm"><strong>{l.subject}</strong> — {l.fromName} · day {l.day}{l.read ? "" : " · UNREAD"}</p>
              <p className="mt-1 text-sm">{l.body}</p>
              {!l.read && <button type="button" className={`${btn} mt-1`} onClick={() => actState(markLetterRead(s, l.id))}>Mark read</button>}
            </div>
          ))}
          {r.letters.length > lettersShown && (
            <button type="button" className={`${btn} self-start`} onClick={() => setLettersShown((n) => n + 15)}>
              Show more ({r.letters.length - lettersShown} older letters)
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}

// ============================================================
// THE AFTERLIFE BOOK — where every dead soul actually is,
// grouped by shore, with the Ghosts' business (testimony,
// purging) and the Bright Shore's guidance in one place.
// ============================================================

export function AfterlifePanel({ state, act }: { state: GameState; act: Act }) {
  const [tab, setTab] = useState<"ghosts" | "bright" | "undertide" | "angel">("ghosts");
  const [confirmPurge, setConfirmPurge] = useState<string>("");
  const souls = Object.values(state.r34.souls);
  const ghosts = souls.filter((x) => x.place === "ghost");
  const bright = souls.filter((x) => x.place === "bright");
  const purgedSouls = souls.filter((x) => x.place === "purged");
  const below = souls.filter((x) => x.place === "undertide");
  const unsorted = state.deaths.filter((d) => !state.r34.souls[d.npcId]);
  const rng = () => Math.random();
  return (
    <Panel title="⚖ The Afterlife — the Bright Shore, the Undertide & the returned">
      <p className="text-sm leading-relaxed">
        Every dead soul in this telling, sorted into the truth of where they
        are. The good rest on the <strong>Bright Shore</strong> and do not come
        back — paradise is not a door — but they can guide. The rest are in
        the <strong>Undertide</strong>, where the wicked's stages are torment
        by design; only a soul that passes <strong>all seven stages</strong>{" "}
        returns, and only as a <strong>Ghost</strong>. A Ghost can be purged —
        and purging is <strong>forever</strong>: unmade, no second climb, no
        second ghost, nothing. Death is permanent; the Undertide road is the
        one second chance a soul gets, and a purge burns even that.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Afterlife sections">
        {(
          [
            ["ghosts", `👻 Ghosts abroad (${ghosts.length})`],
            ["bright", `☀ The Bright Shore (${bright.length})`],
            ["undertide", `🌊 The Undertide (${below.length})`],
            ["angel", `🕊 The Guardian Angel (${state.r34.angelSaves})`],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? btnAccent : btn} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-3">
        {tab === "ghosts" && (
          <div className="space-y-3">
            {ghosts.length === 0 && <p className="text-sm text-[var(--dim)]">No Ghost walks the harbor. The road back is seven stages long, and most souls are still climbing — or still suffering the climbing.</p>}
            {ghosts.map((g) => (
              <div key={g.npcId} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>Ghost {g.name}</strong> <span className="text-xs text-[var(--dim)]">· returned day {g.returnedDay} · died day {g.diedDay}</span></p>
                <p className="mt-1 text-sm leading-relaxed">{afterlifeLine(state, g.npcId)}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {g.mode === "witness" && (
                    <button type="button" className={btnAccent} onClick={() => act(askGhostWitness(state, g.npcId) as R34Result)}>
                      Hear their testimony
                    </button>
                  )}
                  {confirmPurge === g.npcId ? (
                    <>
                      <button type="button" className={btn} onClick={() => { setConfirmPurge(""); act(purgeGhost(state, g.npcId, rng)); }}>
                        Yes — unmake {g.name} forever ({Math.min(80, 55 + Math.floor((state.factions.temple ?? 0) / 5))}%)
                      </button>
                      <button type="button" className={btn} onClick={() => setConfirmPurge("")}>
                        No — let them be
                      </button>
                    </>
                  ) : (
                    <button type="button" className={btn} onClick={() => setConfirmPurge(g.npcId)}>
                      Purge them — FOREVER ({Math.min(80, 55 + Math.floor((state.factions.temple ?? 0) / 5))}%)
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--danger)]">
                  ⚠ Read this before you ever press that: a successful purge does NOT send a Ghost back down. It
                  <strong> unmakes them</strong> — gone forever, no Undertide, no second climb, no second ghost, no
                  angel, no guidance. It is the true end of that character, permanently, in this save. There is no
                  undo and nothing in heaven or below restores the purged.
                </p>
              </div>
            ))}
            {purgedSouls.length > 0 && (
              <div className="rounded-lg border border-[var(--border)] p-3">
                <p className={lbl}>☒ The purged — gone forever ({purgedSouls.length})</p>
                {purgedSouls.map((g) => (
                  <p key={g.npcId} className="mt-1 text-sm leading-relaxed">{afterlifeLine(state, g.npcId)}</p>
                ))}
              </div>
            )}
          </div>
        )}
        {tab === "bright" && (
          <div className="space-y-3">
            {bright.length === 0 && <p className="text-sm text-[var(--dim)]">No soul rests on the Bright Shore yet. The good dead of this telling are, so far, still living — the best kind of empty shore.</p>}
            {bright.map((g) => (
              <div key={g.npcId} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>{g.name}</strong> <span className="text-xs text-[var(--dim)]">· died day {g.diedDay}</span></p>
                <p className="mt-1 text-sm leading-relaxed">{afterlifeLine(state, g.npcId)}</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Their life, as the Shore reads it: {soulMark(g.npcId).why}.</p>
              </div>
            ))}
            {bright.length > 0 && (
              <div>
                <button type="button" className={btnAccent} disabled={state.r34.guidanceDay === state.day} onClick={() => act(seekGuidance(state, rng))}>
                  {state.r34.guidanceDay === state.day ? "Today's guidance is already dreamed" : "Seek the Shore's guidance (once a day)"}
                </button>
                {state.r34.guidanceText && (
                  <p className="mt-2 text-sm leading-relaxed italic">“{state.r34.guidanceText}”{state.r34.guidanceFrom ? ` — ${state.r34.guidanceFrom}` : ""}</p>
                )}
                {state.r34.warningText && state.day <= state.r34.warningUntilDay && (
                  <p className="mt-2 rounded-lg border border-[var(--danger)] px-3 py-2 text-sm leading-relaxed">
                    ⚠ <strong>A Bright warning stands flagged until day {state.r34.warningUntilDay}:</strong> the Watch's book is open on your name. It is in your notices and in the load recap until it passes — a real flag, not a mood.
                  </p>
                )}
                {state.r34.leadText && (
                  <p className="mt-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">
                    🔎 <strong>A marked lead</strong> (day {state.r34.leadDay}): {state.r34.leadText}
                  </p>
                )}
                {state.buffs.some((b) => b.id === "bright_blessing") && (
                  <p className="mt-2 text-sm leading-relaxed">
                    ☀ <strong>The Bright Blessing rides you</strong> — {state.buffs.find((b) => b.id === "bright_blessing")?.left} decisions left: trouble costs 15% less, and every mend finds +5 more of you.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
        {tab === "undertide" && (
          <div className="space-y-3">
            {below.length === 0 && unsorted.length === 0 && <p className="text-sm text-[var(--dim)]">The drowned country holds no soul from this telling. Yet.</p>}
            {below.map((g) => (
              <div key={g.npcId} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>{g.name}</strong> <span className="text-xs text-[var(--dim)]">· died day {g.diedDay} · {g.mark}</span></p>
                <div className="mt-1.5 flex gap-1" aria-label={`Stage ${g.stage} of 7 passed`}>
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <span key={n} className={`h-2 flex-1 rounded-full ${n <= g.stage ? "bg-[var(--accent)]" : "bg-[var(--surface-alt)]"}`} />
                  ))}
                </div>
                <p className="mt-1 text-sm leading-relaxed">{afterlifeLine(state, g.npcId)}</p>
              </div>
            ))}
            {unsorted.map((d) => (
              <p key={d.npcId} className="text-sm text-[var(--dim)]"><strong>{npcName(d.npcId)}</strong> — died day {d.day}; the book sorts them at the next dawn.</p>
            ))}
          </div>
        )}
        {tab === "angel" && (
          <div className="space-y-2">
            <p className="text-sm leading-relaxed">
              The Guardian Angel's arithmetic, printed honestly: when a living
              soul stands at the very edge of death, there is a{" "}
              <strong>{Math.round(ANGEL_CHANCE * 100)}%</strong> chance a good
              soul from the Bright Shore reaches down and pulls them back —
              and after any intervention, heaven is silent for at least{" "}
              {ANGEL_COOLDOWN_DAYS} dawns. It cannot be summoned, bought,
              earned, or planned around. It is a mercy, and mercies are not
              scheduled.
            </p>
            <p className="text-sm">
              Interventions in this telling: <strong>{state.r34.angelSaves}</strong>
              {state.r34.lastAngelDay > 0 ? ` · the last on day ${state.r34.lastAngelDay}` : " · none yet — which is the usual state of the world"}.
            </p>
            <p className="text-sm leading-relaxed">
              The angel is never anonymous: heaven sends <strong>a named soul of the
              Bright Shore</strong> — one of your own good dead — and the book records
              who reached down and who was saved.
              {state.r34.angelName
                ? ` Last intervention: ${state.r34.angelName} reached down for ${state.r34.angelFor}, day ${state.r34.lastAngelDay}.`
                : bright.length === 0
                  ? " Right now NO good soul rests on your Shore — so no hand can reach down yet. The first good soul to die and rest bright is the first angel this telling can ever know."
                  : ` Resting bright and able to be sent: ${bright.map((b) => b.name).join(", ")}.`}
            </p>
            <p className="text-sm text-[var(--dim)]">
              Ghost testimonies heard: {state.r34.witnessed} · Ghosts purged by
              your rite: {state.r34.purgedCount}. Every angel save and ghost
              return is written into Activity and printed in News as it happens.
            </p>
          </div>
        )}
      </div>
      <p className={`${lbl} mt-3`}>The dead in the People book carry this same record on the memorial roll.</p>
    </Panel>
  );
}
