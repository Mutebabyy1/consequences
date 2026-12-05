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
GAME_VERSION_LABEL,
WHATS_NEW,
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

export function WhatsNewPanel() {
  return (
    <Panel title={`🆕 What's new — version ${GAME_VERSION}`}>
      <p className="text-sm leading-relaxed">
        <strong>{GAME_VERSION_LABEL}.</strong> The update promise, in
        writing: every update is tested against real saved games before
        it ships — if an update would break your Warden's save, the
        update doesn't go out. Your ledgers, your worlds, your dead
        stay exactly where you left them.
      </p>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
        {WHATS_NEW.map((n, i) => (
          <li key={i}>{n}</li>
        ))}
      </ul>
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
  const chapters = useMemo(() => {
    const byChapter = new Map<number, typeof state.chronicle>();
    for (const entry of state.chronicle) {
      const list = byChapter.get(entry.chapter) ?? [];
      list.push(entry);
      byChapter.set(entry.chapter, list);
    }
    return [...byChapter.entries()].sort((a, b) => a[0] - b[0]);
  }, [state.chronicle]);
  const typedCount = state.chronicle.filter((e) => e.freeform).length;
  const shown = (list: typeof state.chronicle) =>
    filter === "all"
      ? list
      : filter === "typed"
        ? list.filter((e) => e.freeform)
        : list.filter((e) => !e.freeform);
  return (
    <Panel title="📖 Your story, replayed — the book of this run">
      <p className="text-sm leading-relaxed">
        Every decision in order, chapter by chapter — what you chose,
        what you typed in your own words, and what it changed. Re-read
        it like the book it is; the ending you earn is written by
        exactly these pages.
      </p>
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
            onClick={() => setFilter(id)}
            className={
              filter === id
                ? "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase"
                : btn
            }
          >
            {label}
          </button>
        ))}
      </div>
      {state.chronicle.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
          No pages yet. Make your first decision — kind, selfish,
          ruthless, or typed in your own words — and it lands here,
          word for word, forever.
        </p>
      ) : (
        <div className="mt-3 space-y-5">
          {chapters.map(([chapter, entries]) => {
            const visible = shown(entries);
            if (visible.length === 0) return null;
            return (
              <section key={chapter} aria-label={`Chapter ${chapter}`}>
                <h4 className="font-display border-b border-[var(--border)] pb-1 text-xs font-bold tracking-[0.25em] text-[var(--accent)] uppercase">
                  Chapter {chapter}
                </h4>
                <ol className="mt-2 space-y-3">
                  {visible.map((entry, i) => (
                    <li key={i} className="text-sm">
                      <p className="font-semibold">
                        <span className="text-[var(--dim)]">{entry.sceneTitle}:</span>{" "}
                        {entry.action}
                        {entry.freeform && (
                          <span className="font-display ml-2 text-[10px] tracking-widest text-[var(--accent)] uppercase">
                            ✎ your own words
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-[var(--dim)]">
                        {entry.outcome}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
