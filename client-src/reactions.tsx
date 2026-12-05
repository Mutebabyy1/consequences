// Round twenty-three — one shared "who felt it, and why" list for
// solo AND multiplayer outcomes. Round twenty-two built this for the
// solo game; the creator's parity law says a fix in the game counts
// in multiplayer too, so the component lives here and both modes
// render the exact same rows: who liked what you did, who didn't,
// and the reason — their stake, the deed, and where they now stand.

import type { Reaction } from "./game/round22";
import { loadSettings } from "./settings";

export function ReactionList({
  reactions,
}: {
  reactions: Reaction[];
}) {
  if (reactions.length === 0) return null;
  // Round twenty-four accessibility: with the color-blind setting on,
  // liked/didn't is carried by shape and words as well as color —
  // ▲ for liked it, ▼ for didn't — so the meaning survives any eyes.
  const shapes = loadSettings().colorBlind;
  const liked = reactions.filter((r) => r.side === "liked");
  const disliked = reactions.filter((r) => r.side === "disliked");
  const group = (
    title: string,
    rows: Reaction[],
    color: string,
    mark: string,
  ) =>
    rows.length > 0 ? (
      <div className="mt-3">
        <p
          className="font-display text-[11px] font-bold tracking-widest uppercase"
          style={{ color }}
        >
          {shapes ? `${mark} ` : ""}
          {title}
        </p>
        <ul className="mt-1.5 space-y-2">
          {rows.map((r, i) => (
            <li
              key={`${r.name}-${i}`}
              className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
            >
              <p className="text-sm font-semibold">
                {shapes ? `${mark} ` : ""}
                {r.name}{" "}
                <span style={{ color }}>
                  {r.delta > 0 ? `+${r.delta}` : r.delta < 0 ? r.delta : "†"}
                </span>
              </p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                {r.why}
              </p>
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <div aria-label="Who felt it, and why">
      {group("Who liked it", liked, "var(--good)", "▲")}
      {group("Who didn't", disliked, "var(--danger)", "▼")}
    </div>
  );
}
