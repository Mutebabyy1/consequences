// Round twenty-six — release polish surfaces:
//
//  - FrontDoorStrip: the ten-second sell on the title screen — what
//    you can do, the content note, the maker's name, the version.
//  - WhatsNewPanel: the version + what's-new note + the update
//    promise (your saves survive every update — that's a gate, not
//    a hope).
//  - FeedbackPanel: "Report a bug / tell the dev" for solo play —
//    stored on this device and appended to the story export.
//  - StoryReplayPanel: your run as a readable book — chapters in
//    order, your choices, your typed moves marked, what each one
//    changed (the chronicle, presented as the story it is).
//  - CreditLine: the maker's signature for ending & death screens.

import { useMemo, useState } from "react";
import type { GameState } from "./game/types";
import {
GAME_VERSION,
UPDATES,
loadSeenUpdates,
markUpdatesSeen,
addSoloFeedback,
loadSoloFeedback,
type SoloFeedback,
} from "./game/round26";
import { Panel } from "./round24panel";

const btn =
  "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40";
const btnAccent =
  "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40";

export function CreditLine({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-[13px] leading-relaxed text-[var(--dim)] ${className}`}>
      <span className="font-display font-semibold tracking-widest text-[var(--text)] uppercase">
        Consequences
      </span>{" "}
      — a game by <strong className="text-[var(--text)]">MuteBabyy</strong> ·
      Version {GAME_VERSION}
    </p>
  );
}

const CAN_DO = [
  "Work, trade & gamble",
  "Join a faction, climb to boss",
  "Stand trial — or join the Watch",
  "Run businesses & heists",
  "Marry, raise kids who grow up",
  "Type ANYTHING and the city answers",
  "8 Wardens, one shared world",
  "10 listed endings — plus one nobody lists",
];

export function FrontDoorStrip() {
  return (
    <div className="mt-4">
      <ul className="flex flex-wrap gap-1.5" aria-label="What you can do in this game">
        {CAN_DO.map((c) => (
          <li
            key={c}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] leading-relaxed"
          >
            {c}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] leading-relaxed text-[var(--dim)]">
        <strong className="text-[var(--text)]">18+ themes:</strong> violence,
        crime, debt, betrayal, prison — your choices can get dark, and the
        city remembers them. No choice is ever blocked; every choice is
        answered.
      </p>
      <CreditLine className="mt-2 text-left [&]:text-left" />
    </div>
  );
}

export function WhatsNewPanel({ onSeenChange }: { onSeenChange?: () => void }) {
  const [seen, setSeen] = useState<string[]>(() => loadSeenUpdates());
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveShown, setArchiveShown] = useState(3);
  const unseen = UPDATES.filter((u) => !seen.includes(u.id));
  const mark = (ids: string[]) => {
    setSeen(markUpdatesSeen(ids));
    onSeenChange?.();
  };
  const entry = (u: (typeof UPDATES)[number], withGotIt: boolean) => (
    <article key={u.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
      <p className="font-display text-[11px] font-bold tracking-widest uppercase">
        Version {u.version} · {u.date}
      </p>
      <h4 className="mt-1 text-[15px] font-semibold">{u.title}</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed">
        {u.lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      {withGotIt && (
        <button type="button" className={`${btnAccent} mt-2`} onClick={() => mark([u.id])}>
          Got it
        </button>
      )}
    </article>
  );
  return (
    <Panel title={`🆕 What's new — version ${GAME_VERSION}`}>
      <p className="text-sm leading-relaxed">
        Every update is tested against real saved games before it ships —
        if an update would break your Warden's save, the update doesn't
        go out. Your ledgers, your worlds, and your dead stay exactly
        where you left them.
      </p>
      {unseen.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed" role="status">
          You're all caught up — Version {GAME_VERSION}.
        </p>
      ) : (
        <>
          <div className="mt-3 space-y-3">{unseen.map((u) => entry(u, true))}</div>
          {unseen.length > 1 && (
            <button
              type="button"
              className={`${btn} mt-3`}
              onClick={() => mark(unseen.map((u) => u.id))}
            >
              Mark all seen
            </button>
          )}
        </>
      )}
      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <button
          type="button"
          className={btn}
          aria-expanded={archiveOpen}
          onClick={() => setArchiveOpen((v) => !v)}
        >
          {archiveOpen ? "Hide past updates" : `Past updates (${UPDATES.length})`}
        </button>
        {archiveOpen && (
          <>
            <div className="mt-3 space-y-3">
              {UPDATES.slice(0, archiveShown).map((u) => entry(u, false))}
            </div>
            {UPDATES.length > archiveShown && (
              <button
                type="button"
                className={`${btn} mt-2`}
                onClick={() => setArchiveShown((n) => n + 3)}
              >
                Show more past updates ({UPDATES.length - archiveShown} older)
              </button>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

export function FeedbackPanel({ compact = false }: { compact?: boolean }) {
  const [where, setWhere] = useState("");
  const [text, setText] = useState("");
  const [notes, setNotes] = useState<SoloFeedback[]>(() => loadSoloFeedback());
  const [sent, setSent] = useState(false);
  return (
    <Panel title="✉️ Report a bug / tell the dev">
      <p className="text-sm leading-relaxed">
        Found something broken, confusing, or just worth saying? Write
        it here. Solo notes stay on this device and ride along at the
        end of your story export (Records → “Download your story”), so
        they reach the dev with the run they describe.
      </p>
      <div className="mt-3 space-y-2">
        <div>
          <label
            htmlFor="feedback-where"
            className="text-xs font-semibold tracking-widest text-[var(--dim)] uppercase"
          >
            Where were you? (screen, panel, or moment)
          </label>
          <input
            id="feedback-where"
            value={where}
            onChange={(e) => setWhere(e.target.value.slice(0, 80))}
            placeholder="e.g. The Salt Cells, second day"
            className="mt-1 min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="feedback-text"
            className="text-xs font-semibold tracking-widest text-[var(--dim)] uppercase"
          >
            What happened?
          </label>
          <textarea
            id="feedback-text"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 1000))}
            rows={compact ? 3 : 4}
            placeholder="What you tapped, what you expected, what the game did instead…"
            className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm leading-relaxed"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!text.trim()}
            onClick={() => {
              setNotes(addSoloFeedback(where.trim(), text.trim()));
              setText("");
              setWhere("");
              setSent(true);
            }}
            className={btnAccent}
          >
            Save this note
          </button>
          {sent && (
            <span className="text-xs text-[var(--good)]" role="status">
              Saved — it will ride with your story export.
            </span>
          )}
          {notes.length > 0 && (
            <span className="text-xs text-[var(--dim)]">
              {notes.length} note{notes.length === 1 ? "" : "s"} saved on this device
            </span>
          )}
        </div>
      </div>
    </Panel>
  );
}

// ---------------- Story replay ----------------

type ReplayFilter = "all" | "choices" | "typed";

export function StoryReplayPanel({ state }: { state: GameState }) {
  const [filter, setFilter] = useState<ReplayFilter>("all");
  const [chapter, setChapter] = useState<number>(0); // 0 = all chapters
  const [query, setQuery] = useState("");
  const [shownCount, setShownCount] = useState(15);
  const chapters = useMemo(
    () => [...new Set(state.chronicle.map((e) => e.chapter))].sort((a, b) => a - b),
    [state.chronicle],
  );
  const typedCount = state.chronicle.filter((e) => e.freeform).length;
  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.chronicle.filter(
      (e) =>
        (chapter === 0 || e.chapter === chapter) &&
        (filter === "all" || (filter === "typed" ? e.freeform : !e.freeform)) &&
        (q === "" || `${e.sceneTitle} ${e.action} ${e.outcome}`.toLowerCase().includes(q)),
    );
  }, [state.chronicle, chapter, filter, query]);
  const visible = entries.slice(0, shownCount);
  const resetPage = () => setShownCount(15);
  return (
    <Panel title="📖 Your story, replayed — the book of this run">
      <p className="text-sm leading-relaxed">
        Every decision in order — what you chose, what you typed in your
        own words, and what it changed. One chapter at a time, or search
        the whole book.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Story chapters">
        <button type="button" role="tab" aria-selected={chapter === 0} className={chapter === 0 ? btnAccent : btn} onClick={() => { setChapter(0); resetPage(); }}>
          All chapters
        </button>
        {chapters.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={chapter === c} className={chapter === c ? btnAccent : btn} onClick={() => { setChapter(c); resetPage(); }}>
            Chapter {c}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Replay filter">
        {(
          [
            ["all", `Everything (${state.chronicle.length})`],
            ["choices", "Choices made"],
            ["typed", `In my own words (${typedCount})`],
          ] as [ReplayFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => { setFilter(id); resetPage(); }}
            className={filter === id ? btnAccent : btn}
          >
            {label}
          </button>
        ))}
      </div>
      {state.chronicle.length > 15 && (
        <>
          <label className="sr-only" htmlFor="story-search">Search your story</label>
          <input
            id="story-search"
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); resetPage(); }}
            placeholder="Search your story…"
            className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
          />
        </>
      )}
      {state.chronicle.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
          No pages yet. Make your first decision — kind, selfish,
          ruthless, or typed in your own words — and it lands here,
          word for word, forever.
        </p>
      ) : entries.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
          Nothing in this part of the book matches. Try another chapter or
          a shorter search.
        </p>
      ) : (
        <>
          <ol className="mt-3 space-y-3">
            {visible.map((entry, i) => (
              <li key={`${entry.chapter}-${i}`} className="text-sm">
                <p className="font-semibold">
                  <span className="text-[var(--dim)]">Ch. {entry.chapter} — {entry.sceneTitle}:</span>{" "}
                  {entry.action}
                  {entry.freeform && (
                    <span className="font-display ml-2 text-[10px] tracking-widest text-[var(--accent)] uppercase">
                      ✎ your own words
                    </span>
                  )}
                </p>
                <p className="mt-0.5 leading-relaxed text-[var(--dim)]">{entry.outcome}</p>
              </li>
            ))}
          </ol>
          {entries.length > shownCount && (
            <button type="button" className={`${btn} mt-2`} onClick={() => setShownCount((n) => n + 15)}>
              Show more ({entries.length - shownCount} more pages)
            </button>
          )}
        </>
      )}
    </Panel>
  );
}
