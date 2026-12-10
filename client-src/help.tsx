// The persistent Help section: what the game is, what the goal is,
// how to play, what every button and screen does, the three stories,
// and what to do when stuck — in plain words and short sentences,
// in the player's own language (the full text lives in help-i18n.ts,
// carried in every language the game offers). Reachable from the
// title screen, from Settings, and from the in-game header — always
// one tap away, never in the way. The language can be changed right
// here at the top of the page; the choice is the Settings choice.

import { useState, type ReactNode } from "react";
import { helpSections } from "./help-i18n";
import {
UI_LANGUAGES,
isRtlLanguage,
loadSettings,
saveSettings,
uiText,
type UiLanguage,
} from "./settings";

export const MP_FEATURES: { title: string; text: string }[] = [
  { title: "World lobby", text: "Every world you hold a seat in lists its day, its Wardens, its house rules, and its mood before you step in." },
  { title: "Dawn digests", text: "Returning to a world opens with a digest of what changed while you were gone — deaths, votes, wars, and honors, counted and named." },
  { title: "Chronicle filters", text: "Filter the shared chronicle by kind — deeds, deaths, votes, war, trade, talk — when a long-lived world gets dense." },
  { title: "Host rule presets", text: "At creation the host picks the world's law: Open Harbor (everything allowed), No Blood Between Wardens (duels and raids between players refused), or Hardcore Harbor (a faster reckoning clock)." },
  { title: "Shared map", text: "The world's districts and who holds them — war control, at a glance, for every Warden in the world." },
  { title: "Crew treasury", text: "A shared purse: any Warden deposits; the host and named officers withdraw. Every coin in or out is written in the chronicle." },
  { title: "Co-op missions", text: "Group events pool the whole crew's gold or effort against a deadline dawn — scaled for company, failed together or not at all." },
  { title: "World calendar", text: "The world's own calendar: the current day, feast days, the next group event, and the reckoning's distance." },
  { title: "Player shops", text: "List goods from your own bag at your own price in the world market; other Wardens buy, and the gold moves hand to hand — never minted." },
  { title: "Shared bounty board", text: "Cross-road duel bounties and the world's wanted pages are posted where every Warden can read them." },
  { title: "Duel spectating & betting", text: "Open duels take side bets from the other Wardens; the pot settles with the duel, in the open, in the chronicle." },
  { title: "Crew titles", text: "The host grants titles — Treasurer, Voice, Blade — shown on nameplates and honored by the treasury's permissions." },
  { title: "World export & import", text: "The host can export the whole world as a code and import it into a fresh world — the harbor, portable." },
  { title: "Performance trimming", text: "Chronicles, chat, and notes are trimmed to sane caps as worlds age, so old worlds stay fast." },
  { title: "Rejoin robustness", text: "Leave mid-event and return to exactly your seat, your state, and a digest of what you missed." },
  { title: "Roleplay nameplates", text: "Roster nameplates carry earned titles, roads, and Watch ranks; the chat keeps world and crew channels apart." },
  { title: "Offline fairness", text: "Absent Wardens rest safely: no punishment, small mending, sentences ticking down at dawns — life happens, the world is fair about it." },
  { title: "Live-world onboarding", text: "Joining a running world deals you a recap, a starter kit, and the standing invitation to be mentored by the crew." },
  { title: "World honors feed", text: "Honors earned in company are announced to the whole crew in the chronicle — glory, like everything else here, is shared." },
  { title: "Host health panel", text: "The host sees the world's vitals: seats, activity, deaths, treasury, and the size of the world's book — and the tools to keep it healthy." },
];

export function HelpScreen({ onBack }: { onBack: () => void }): ReactNode {
  const [lang, setLang] = useState<UiLanguage>(() => loadSettings().language);
  const [sectionId, setSectionId] = useState<string>("");
  const [query, setQuery] = useState("");
  const sections = helpSections(lang);
  const pick = (next: UiLanguage) => {
    setLang(next);
    saveSettings({ ...loadSettings(), language: next });
  };
  const q = query.trim().toLowerCase();
  const matches = q
    ? sections.filter((sec) =>
        `${sec.heading} ${sec.lines.join(" ")}`.toLowerCase().includes(q),
      )
    : sections;
  const active =
    matches.find((sec) => sec.id === sectionId) ?? matches[0] ?? null;
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16" dir={isRtlLanguage(lang) ? "rtl" : "ltr"}>
      <button
        type="button"
        onClick={onBack}
        className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
      >
        ← {uiText(lang, "back")}
      </button>

      <div className="mt-5">
        <label htmlFor="help-language" className="text-sm font-semibold">
          {uiText(lang, "language")}
        </label>
        <select
          id="help-language"
          value={lang}
          onChange={(e) => pick(e.target.value as UiLanguage)}
          className="mt-1.5 block w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base"
        >
          {UI_LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      <h1 className="font-display mt-6 text-3xl font-bold">
        {uiText(lang, "help")} — Vesskar
      </h1>

      <label className="sr-only" htmlFor="help-search">
        Search help
      </label>
      <input
        id="help-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search help…"
        className="mt-4 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base"
      />

      <div
        className="mt-3 flex flex-wrap gap-1.5"
        role="tablist"
        aria-label="Help sections"
      >
        {matches.map((sec) => (
          <button
            key={sec.id}
            type="button"
            role="tab"
            aria-selected={active?.id === sec.id}
            onClick={() => setSectionId(sec.id)}
            className={
              active?.id === sec.id
                ? "font-display min-h-9 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-bold tracking-widest text-[var(--on-accent)] uppercase"
                : "font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
            }
          >
            {sec.heading}
          </button>
        ))}
      </div>

      {active ? (
        <section key={active.id} aria-label={active.heading}>
          <h2 className="font-display mt-6 text-base font-bold tracking-widest uppercase">
            {active.heading}
          </h2>
          {active.lines.map((line, i) => (
            <p key={i} className="mt-2 text-[15px] leading-relaxed">
              {line}
            </p>
          ))}
        </section>
      ) : (
        <p className="mt-6 text-[15px] leading-relaxed text-[var(--dim)]">
          No help section matches that search. Try a shorter word.
        </p>
      )}

      <div className="mt-10">
        <button
          type="button"
          onClick={onBack}
          className="font-display min-h-11 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[var(--on-accent)] uppercase"
        >
          {uiText(lang, "back")}
        </button>
      </div>
    </div>
  );
}
