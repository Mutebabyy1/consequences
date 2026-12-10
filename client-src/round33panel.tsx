// Round thirty-three — THE WIDE HARBOR panels.
//
// The harbor board (gigs & bounties), the unified inbox (texts and
// letters), the rumor mill, the Pits, the night sales, informants
// and safehouses, mentorship, the Ferryman's ladder, the will,
// the five new faces' arcs, the merchants' chains, the Undertide's
// living roads, and a Ghost's tools — all of it wired to the pure
// functions in game/round33.ts through the standard act() door.

import { useMemo, useState } from "react";
import { CAST, publicName, type GameState, type NpcId } from "./game/types";
import { DISTRICTS } from "./game/systems";
import { MERCHANTS, merchantPresent } from "./game/round6";
import {
  HELL_STAGES,
  INFORMANTS,
  PIT_FIGHTERS,
  MENTORS,
  APPRENTICES,
  MERCHANT_CHAINS,
  NEW_ARCS,
  QUICK_REPLIES,
  SAFEHOUSE_DAYS,
  SAFEHOUSE_RENT,
  advanceMerchantChain,
  arcBeatDone,
  bidOnLot,
  bountyChance,
  buildStorybook,
  buyTip,
  calendarOn,
  calendarUpcoming,
  displayName,
  drownedAccess,
  endMentorship,
  ferryRankDef,
  ferryShift,
  fightBout,
  ghostHaunt,
  ghostHuntKiller,
  huntBounty,
  markLetterRead,
  markThreadRead,
  npcName,
  pitChance,
  pitStandings,
  rentSafehouse,
  resolveNpcEvent,
  resolveWillContest,
  sacrificeForPassage,
  sendText,
  setMuted,
  setWill,
  startMentorship,
  stashGold,
  takeGig,
  tendMentorship,
  tideNow,
  tideTable,
  tideRitual,
  unreadInbox,
  unreadTexts,
  useMentorship,
  workGig,
  betrayGig,
  type R33Result,
} from "./game/round33";
import { Panel } from "./round24panel";

const btn =
  "rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm disabled:opacity-50";
const btnAccent =
  "rounded-lg border border-[var(--accent)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold text-[var(--accent-strong)] disabled:opacity-50";
const btnDanger =
  "rounded-lg border border-[var(--danger)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold text-[var(--danger)] disabled:opacity-50";
const inputCls =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm";
const rng = () => Math.random();

export function Round33Panels({
  state,
  act,
  hideInbox = false,
  hideRumors = false,
  section = "all",
}: {
  state: GameState;
  act: (r: R33Result) => void;
  /** Round thirty-four: the inbox and the rumor mill have their
   *  own tabs now (Inbox / News) — the City shelf can hide its
   *  copies so each thing lives in exactly one home. */
  hideInbox?: boolean;
  hideRumors?: boolean;
  /** Round thirty-five: the City shelf shows one section at a time —
   *  tide (the bell, the calendar, word that waits), boards (the
   *  harbor & bounty boards), arena (the Pits & the night sales). */
  section?: "all" | "tide" | "boards" | "arena";
}) {
  const inSection = (g: "tide" | "boards" | "arena") => section === "all" || section === g;
  const s = state;
  const r = s.r33;
  const [tab, setTab] = useState<"threads" | "letters">("threads");
  const [threadId, setThreadId] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [bids, setBids] = useState<Record<string, string>>({});
  const actState = (st: GameState) => act({ state: st, note: "" });

  const tide = tideNow(s);
  const table = tideTable(s.day);
  const cal = calendarOn(s.day);
  const upcoming = calendarUpcoming(s.day);
  const access = drownedAccess(s);
  const unread = unreadInbox(s);
  const threads = useMemo(
    () =>
      Object.entries(r.threads)
        .map(([npcId, t]) => ({ npcId, ...t }))
        .sort((a, b) => b.messages.length - a.messages.length),
    [r.threads],
  );
  const activeThread = threads.find((t) => t.npcId === threadId) ?? threads[0];
  const takenGig = r.gigs.find((g) => g.status === "taken");

  return (
    <div className="flex flex-col gap-4">
      {/* ——— The tide, the calendar, and what waits ——— */}
      <Panel title="The Tide Bell & the calendar" when={inSection("tide")}>
        <p className="text-sm">
          The tide stands at <strong>{tide.name}</strong> ({tide.text}). The Drowned Quarter:{" "}
          <strong>{access.open ? "its streets are open" : access.reason}</strong>.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {table.map((t) => (
            <div
              key={t.phase}
              className={`rounded-lg border px-2 py-1.5 ${t.phase === (s.phase === 0 ? "Dawn" : s.phase === 1 ? "Day" : s.phase === 2 ? "Dusk" : "Night") ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
            >
              <div className="font-semibold">{t.phase}</div>
              <div className="text-[var(--dim)]">{t.tide.name} — scavenging {t.tide.scavengePct >= 0 ? "+" : ""}{t.tide.scavengePct}%, travel {t.tide.travelPct >= 0 ? "+" : ""}{t.tide.travelPct}%</div>
            </div>
          ))}
        </div>
        {cal ? (
          <p className="mt-2 text-sm"><strong>{cal.name}</strong> is in force today. {cal.text}</p>
        ) : upcoming ? (
          <p className="mt-2 text-sm text-[var(--dim)]">Next on the harbor's calendar: {upcoming.def.name}, in {upcoming.inDays} day{upcoming.inDays === 1 ? "" : "s"}.</p>
        ) : null}
        {r.epithet && (
          <p className="mt-2 text-sm">The harbor calls you <strong>{displayName(s)}</strong> — {r.epithetDeed}.</p>
        )}
      </Panel>

      {/* ——— An event awaiting the Warden's answer (A5) ——— */}
      {r.pendingEvent && (
        <Panel title={`Word reaches the post: ${r.pendingEvent.title}`} when={inSection("tide")}>
          <p className="text-sm">{r.pendingEvent.body}</p>
          <p className="mt-1 text-sm text-[var(--dim)]">Brought by {r.pendingEvent.hostName}, day {r.pendingEvent.day}. All three answers are real answers, and all three are remembered.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnAccent} onClick={() => act(resolveNpcEvent(s, "join"))}>Stand with it</button>
            <button type="button" className={btn} onClick={() => act(resolveNpcEvent(s, "oppose"))}>Stand against it</button>
            <button type="button" className={btnDanger} onClick={() => act(resolveNpcEvent(s, "ignore"))}>Let it run (ignore)</button>
          </div>
        </Panel>
      )}

      {/* ——— The Harbor Board: gigs and bounties ——— */}
      <Panel title="The Harbor Board — contracts" when={inSection("boards")}>
        <p className="text-sm text-[var(--dim)]">
          Cato Brand keeps the board. Pay is honest, deadlines are in days, and the odds printed are the odds rolled. Posters remember: the board keeps a standing for every name that posts here (yours included — betrayal is chalked where everyone can read it).
        </p>
        {takenGig && (
          <div className="mt-2 rounded-lg border border-[var(--accent)] p-3">
            <p className="text-sm"><strong>In hand: {takenGig.title}</strong> — {takenGig.pay} gold from {takenGig.posterName}, due day {takenGig.deadlineDay}, worked in {DISTRICTS.find((d) => d.id === takenGig.district)?.name ?? takenGig.district}. Success stands at {takenGig.chance}% — the odds printed when the paper was posted, and the odds rolled.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={btnAccent} disabled={s.district !== takenGig.district} onClick={() => act(workGig(s, takenGig.id, rng))}>
                Work it here ({takenGig.chance}%)
              </button>
              <button type="button" className={btnDanger} onClick={() => act(betrayGig(s, takenGig.id))}>
                Betray it — fence the goods at 75%
              </button>
            </div>
            {s.district !== takenGig.district && <p className="mt-1 text-sm text-[var(--dim)]">Travel to the contract's district to work it.</p>}
          </div>
        )}
        <div className="mt-2 flex flex-col gap-2">
          {r.gigs.filter((g) => g.status === "open").map((g) => (
            <div key={g.id} className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-sm"><strong>{g.title}</strong> — {g.pay} gold · {g.posterName} · {DISTRICTS.find((d) => d.id === g.district)?.name ?? g.district} · due day {g.deadlineDay} · success {g.chance}%</p>
              <button type="button" className={btn} disabled={!!takenGig} onClick={() => act(takeGig(s, g.id))}>
                {takenGig ? "One contract in hand at a time" : "Take the contract"}
              </button>
            </div>
          ))}
          {r.gigs.filter((g) => g.status === "open").length === 0 && (
            <p className="text-sm text-[var(--dim)]">The board stands empty this morning. It refreshes at dawn — the harbor always has more work than Wardens.</p>
          )}
        </div>
      </Panel>

      <Panel title="The bounty board" when={inSection("boards")}>
        <p className="text-sm text-[var(--dim)]">
          Prices on heads, posted by houses, factions, and the board itself. Alive pays the bonus where stated. Some prices are frames wearing a bounty's coat — investigate before you hunt, if your conscience keeps office hours.
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {r.bounties.filter((b) => b.status === "open").map((b) => (
            <div key={b.id} className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-sm"><strong>{b.targetName}</strong> — {b.reward} gold{b.aliveBonus > 0 ? ` (+${b.aliveBonus} alive)` : ""} · posted by {b.posterName} · last seen in {DISTRICTS.find((d) => d.id === b.district)?.name ?? b.district}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                <button type="button" className={btnAccent} onClick={() => act(huntBounty(s, b.id, "alive", rng))}>Take them alive ({bountyChance(s, b, true)}%)</button>
                <button type="button" className={btn} onClick={() => act(huntBounty(s, b.id, "dead", rng))}>Take them dead ({bountyChance(s, b, false)}%)</button>
                <button type="button" className={btn} onClick={() => act(huntBounty(s, b.id, "investigate", rng))}>Investigate the price first</button>
              </div>
            </div>
          ))}
          {r.bounties.filter((b) => b.status === "open").length === 0 && (
            <p className="text-sm text-[var(--dim)]">No prices stand open. The board refreshes at dawn.</p>
          )}
        </div>
      </Panel>

      {/* ——— The unified inbox (A4 + C4) ——— */}
      {!hideInbox && (
      <Panel title={`The Inbox${unread > 0 ? ` — ${unread} unread` : ""}`}>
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
            {threads.length === 0 && <p className="text-sm text-[var(--dim)]">No messages yet. The harbor texts the way it does everything: when it has something to say. Deeds, stances, and dawns all write here eventually.</p>}
            {threads.length > 0 && (
              <>
                <div className="flex flex-wrap gap-2">
                  {threads.map((t) => (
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
                    <p className="mt-1 text-xs text-[var(--dim)]">The harbor's courtesy, enforced: {WARDEN_CAP_NOTE}</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        {tab === "letters" && (
          <div className="mt-3 flex flex-col gap-2">
            {r.letters.length === 0 && <p className="text-sm text-[var(--dim)]">No letters at the base yet. Summons, threats, love letters, Registry notices, and warnings from the returned dead all arrive here, on paper, in ink.</p>}
            {[...r.letters].reverse().map((l) => (
              <div key={l.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>{l.subject}</strong> — {l.fromName} · day {l.day}{l.read ? "" : " · UNREAD"}</p>
                <p className="mt-1 text-sm">{l.body}</p>
                {!l.read && <button type="button" className={btn} onClick={() => actState(markLetterRead(s, l.id))}>Mark read</button>}
              </div>
            ))}
          </div>
        )}
      </Panel>
      )}

      {/* ——— The rumor mill (C3) ——— */}
      {!hideRumors && (
      <Panel title="The rumor mill">
        {r.rumors.length === 0 && <p className="text-sm text-[var(--dim)]">The mill is quiet. It will not stay quiet; it is a mill.</p>}
        <div className="flex flex-col gap-1.5">
          {[...r.rumors].slice(-8).reverse().map((rum) => (
            <p key={rum.id} className="text-sm">“{rum.text}” <span className="text-[var(--dim)]">— heard in {DISTRICTS.find((d) => d.id === rum.district)?.name ?? rum.district}, day {rum.day}{rum.truth ? "" : " · the mill itself doubts this telling"}</span></p>
          ))}
        </div>
      </Panel>
      )}

      {/* ——— The Pits (C7) ——— */}
      <Panel title={`The Pits — Season ${r.pit.season}`} when={inSection("arena")}>
        <p className="text-sm text-[var(--dim)]">Nadia Ferro keeps the ladder. One bout a day; injuries are real and heal in days, not paragraphs. Rivals remember every bout in their grudges, and their texts say so.</p>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
          {pitStandings(s).map((row) => {
            const grudge = row.warden ? 0 : (r.pit.rivals.find((rv) => npcName(rv.npcId) === row.name)?.grudge ?? 0);
            return (
              <p key={row.name}><strong>{row.name}</strong> — {row.points} pts{grudge > 0 ? ` · grudge ${grudge}` : ""}</p>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {PIT_FIGHTERS.map((f) => (
            <button key={f.id} type="button" className={btn} disabled={r.pit.lastBoutDay === s.day || s.health <= 15 || s.dead.includes(f.id as NpcId)} onClick={() => act(fightBout(s, f.id, rng))}>
              Fight {f.name} ({pitChance(s, f.id)}%)
            </button>
          ))}
        </div>
        {r.pit.lastBoutDay === s.day && <p className="mt-1 text-sm text-[var(--dim)]">Today's bout is fought. The ladder rests until dawn.</p>}
        {s.health <= 15 && <p className="mt-1 text-sm text-[var(--dim)]">Too hurt to fight — the circle will not take a Warden who can barely stand. Heal first.</p>}
      </Panel>

      {/* ——— The night sales (C8) ——— */}
      <Panel title="The Gilded Hammer — night sales" when={inSection("arena")}>
        {r.lots.length === 0 && <p className="text-sm text-[var(--dim)]">No sale stands tonight. Sef Auric's hammer falls every seventh night from day 6 — the Gazette announces it, and the informants sell the lots' secrets before the room fills.</p>}
        {r.lots.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-[var(--dim)]">Tonight's lots. The room's deepest purse for each is printed as Sef's room reads it — a bid above it takes the lot. Some lots carry more than their descriptions; the warned ones are marked because an informant earned their fee.</p>
            {r.lots.map((lot) => (
              <div key={lot.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>{lot.name}</strong> — opens at {lot.startBid} gold · the room's purse reads about {lot.purse} gold{lot.warned ? " · ⚠ an informant has warned about this lot" : ""}</p>
                <p className="text-sm text-[var(--dim)]">{lot.desc}</p>
                <div className="mt-1 flex gap-2">
                  <input className={inputCls} inputMode="numeric" value={bids[lot.id] ?? ""} onChange={(e) => setBids({ ...bids, [lot.id]: e.target.value })} placeholder={`Beat ${lot.purse}`} aria-label={`Bid for ${lot.name}`} />
                  <button type="button" className={btnAccent} onClick={() => act(bidOnLot(s, lot.id, Math.floor(Number(bids[lot.id] ?? 0))))}>Bid</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

const WARDEN_CAP_NOTE = "three messages per person per day, and no more — the same courtesy the harbor owes you. The count resets at dawn.";

// ============================================================
// Part two: the quieter machinery — informants, safehouses,
// mentorship, the Ferryman's ladder, the will, the new faces,
// the merchants' chains, the living roads down, and a Ghost's
// own tools.
// ============================================================

export function Round33PanelsB({
  state,
  act,
  section,
}: {
  state: GameState;
  act: (r: R33Result) => void;
  section?: string;
}) {
  const inSection = (g: string) => !section || section === g;
  const s = state;
  const r = s.r33;
  const [stashAmt, setStashAmt] = useState<Record<string, string>>({});
  const [willHeir, setWillHeir] = useState(r.will?.heirId ?? "");
  const [willPct, setWillPct] = useState(String(r.will?.goldPct ?? 50));
  const [willNote, setWillNote] = useState(r.will?.note ?? "");
  const [sacrificeId, setSacrificeId] = useState("");
  const [hauntId, setHauntId] = useState("");
  const [storyOpen, setStoryOpen] = useState(false);
  const rank = ferryRankDef(r.ferry.rank);
  const killerDread = r.hell.revengeTarget ? (s.dread[r.hell.revengeTarget as NpcId] ?? 0) : 0;
  const ghostPct = r.hell.revengeTarget
    ? Math.min(75, Math.max(20, 30 + Math.floor(killerDread / 2) + r.hell.haunts))
    : 0;
  const tide = tideNow(s);
  const sacrificeCandidates = CAST.filter(
    (c) => !s.dead.includes(c.id) && (s.relationships[c.id] ?? 0) >= 30 && s.partnerId !== c.id,
  );

  const downloadStory = () => {
    const text = buildStorybook(s);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vesskar-chronicle-day-${s.day}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* ——— Informants (C9) ——— */}
      <Panel title="The informants" when={inSection("informants")}>
        <p className="text-sm text-[var(--dim)]">
          Paid ears in five districts. A tip is fresh four times in five — the fifth, it is stale, and the fee is kept either way; the odds are printed because the network's honor is its only capital. No informant sells what the harbor's deepest secret is. That shelf is empty, and it stays empty.
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {INFORMANTS.map((inf) => (
            <div key={inf.npcId} className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-sm"><strong>{npcName(inf.npcId)}</strong> — {DISTRICTS.find((d) => d.id === inf.district)?.name ?? inf.district} · {inf.cost} gold a tip{s.district !== inf.district ? " · travel there to buy" : ""}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {(["heat", "auction", "poster", "bounty", "hell"] as const).map((topic) => (
                  <button key={topic} type="button" className={btn} disabled={s.district !== inf.district || s.gold < inf.cost} onClick={() => act(buyTip(s, inf.npcId, topic, rng))}>
                    {topic === "heat" ? "My heat" : topic === "auction" ? "Tonight's lots" : topic === "poster" ? "A poster's name" : topic === "bounty" ? "The bounties' truth" : "A hell-whisper"} ({inf.cost}g)
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* ——— Safehouses (C10) ——— */}
      <Panel title="Safehouses" when={inSection("informants")}>
        <p className="text-sm text-[var(--dim)]">
          A rented roof cools wanted heat by 4 a day and keeps coin where events cannot reach it. Heat shelters exposure: the hotter you run, the faster the roof is noticed — and a noticed roof gets raided, with the stash impounded.
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {DISTRICTS.map((d) => {
            const house = r.safehouses[d.id];
            return (
              <div key={d.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>{d.name}</strong>{house ? ` — rented through day ${house.rentedUntil} · stash ${house.stashedGold} gold · exposure ${house.exposure}%` : ` — ${SAFEHOUSE_RENT} gold for ${SAFEHOUSE_DAYS} days`}</p>
                {house ? (
                  <div className="mt-1 flex gap-2">
                    <input className={inputCls} inputMode="numeric" value={stashAmt[d.id] ?? ""} onChange={(e) => setStashAmt({ ...stashAmt, [d.id]: e.target.value })} placeholder="Amount" aria-label={`Amount for the ${d.name} safehouse`} />
                    <button type="button" className={btn} onClick={() => act(stashGold(s, d.id, Math.floor(Number(stashAmt[d.id] ?? 0)), false))}>Stash</button>
                    <button type="button" className={btn} onClick={() => act(stashGold(s, d.id, Math.floor(Number(stashAmt[d.id] ?? 0)), true))}>Withdraw</button>
                  </div>
                ) : (
                  <button type="button" className={btn} disabled={s.gold < SAFEHOUSE_RENT} onClick={() => act(rentSafehouse(s, d.id))}>Rent ({SAFEHOUSE_RENT}g)</button>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      {/* ——— Mentorship (C11) ——— */}
      <Panel title="Mentorship" when={inSection("mentor")}>
        {r.mentor.npcId ? (
          <div>
            <p className="text-sm">
              {r.mentor.role === "mentor" ? `${npcName(r.mentor.npcId)} teaches you` : `You teach ${npcName(r.mentor.npcId)}`} — since day {r.mentor.sinceDay}, {r.mentor.shared} XP shared through the bond at 6 XP a tended day.{r.mentor.neglect > 0 ? ` Untended ${r.mentor.neglect} day${r.mentor.neglect === 1 ? "" : "s"} — bonds cool when they are not kept.` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={btnAccent} disabled={r.mentor.lastDay === s.day} onClick={() => act(tendMentorship(s))}>Tend the bond today (+6 XP)</button>
              <button type="button" className={btn} onClick={() => act(useMentorship(s))}>Draw on the bond (18g, regard −8)</button>
              <button type="button" className={btn} onClick={() => act(endMentorship(s, "honor"))}>End it in honor</button>
              <button type="button" className={btn} onClick={() => act(endMentorship(s, "drift"))}>Let it drift</button>
              <button type="button" className={btnDanger} onClick={() => act(endMentorship(s, "betray"))}>Betray it (30g, karma −8)</button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm text-[var(--dim)]">One bond at a time, in either direction: a master above you, or an apprentice below. Regard opens the conversation — mentors ask 25, apprentices 15.</p>
            <p className="mt-2 text-sm font-semibold">Learn from:</p>
            <div className="flex flex-wrap gap-2">
              {MENTORS.map((m) => (
                <button key={m.id} type="button" className={btn} disabled={(s.relationships[m.id as NpcId] ?? 0) < 25} onClick={() => act(startMentorship(s, m.id, "mentor"))}>
                  {npcName(m.id)} (regard {s.relationships[m.id as NpcId] ?? 0}/25)
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm font-semibold">Teach:</p>
            <div className="flex flex-wrap gap-2">
              {APPRENTICES.map((a) => (
                <button key={a.id} type="button" className={btn} disabled={(s.relationships[a.id as NpcId] ?? 0) < 15} onClick={() => act(startMentorship(s, a.id, "apprentice"))}>
                  {npcName(a.id)} (regard {s.relationships[a.id as NpcId] ?? 0}/15)
                </button>
              ))}
            </div>
          </div>
        )}
      </Panel>

      {/* ——— The Ferryman's ladder (B3) ——— */}
      <Panel title="The Ferryman's ladder" when={inSection("ferry")}>
        <p className="text-sm">
          Rank: <strong>{rank.name}</strong> · {r.ferry.crossings} crossings worked · {r.ferry.earned} gold earned on the water{r.ferry.smuggled > 0 ? ` · ${r.ferry.smuggled} unmanifested cargoes carried, a fact the river keeps` : ""}. A licensed Ferryman (rank 2) crosses to the Drowned Quarter at any water — the boat is the road.
        </p>
        <p className="mt-1 text-sm text-[var(--dim)]">A shift pays {rank.pay} gold plus the tide's own difficulty money (high water +4, low water +2). Worked from the Dockyards or the Drowned Quarter, one shift a day. Passengers talk on water. Some carry cargo that was never meant to be seen; the choice, when it comes, is the career's real curriculum.</p>
        <button type="button" className={btnAccent} disabled={(s.district !== "docks" && s.district !== "drowned") || r.ferry.lastShiftDay === s.day} onClick={() => act(ferryShift(s, rng))}>
          Work a crossing shift ({rank.pay + (tide.id === "high" ? 4 : tide.id === "low" ? 2 : 0)}g at this tide)
        </button>
        {(s.district !== "docks" && s.district !== "drowned") && <p className="mt-1 text-sm text-[var(--dim)]">The water is the workplace — travel to the Dockyards or the Drowned Quarter.</p>}
      </Panel>

      {/* ——— The will (C5) ——— */}
      <Panel title="The will, at the Registry" when={inSection("mentor")}>
        {r.will?.contested ? (
          <div>
            <p className="text-sm"><strong>Your will is contested</strong> by {r.will.claimant}. The heir named is {r.will.heirId ? npcName(r.will.heirId) : "the Registry"}, with {r.will.goldPct}% of your gold bequeathed. Defend it before a bench — reputation and the Registry's regard ride on the roll — or settle the claim for 25 gold.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className={btnAccent} onClick={() => act(resolveWillContest(s, "defend", rng))}>Defend the will</button>
              <button type="button" className={btn} disabled={s.gold < 25} onClick={() => act(resolveWillContest(s, "settle", rng))}>Settle (25g)</button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm text-[var(--dim)]">Name an heir, bequeath a share of your gold, and leave a note in your own words. The will executes through the inheritance law on your death. Wills can be contested — rival claimants, forged codicils — and a contested will is fought, not just filed.</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <label className="text-sm">Heir
                <select className={inputCls} value={willHeir} onChange={(e) => setWillHeir(e.target.value)} aria-label="Will heir">
                  <option value="">The Registry, for the unclaimed</option>
                  {CAST.filter((c) => !s.dead.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{publicName(s, c.id)}</option>)}
                </select>
              </label>
              <label className="text-sm">Gold bequeathed (%)
                <input className={inputCls} inputMode="numeric" value={willPct} onChange={(e) => setWillPct(e.target.value)} aria-label="Gold percentage bequeathed" />
              </label>
              <label className="text-sm">A note, in your words
                <input className={inputCls} value={willNote} maxLength={400} onChange={(e) => setWillNote(e.target.value)} aria-label="Will note" />
              </label>
            </div>
            <button type="button" className={btnAccent} onClick={() => act(setWill(s, willHeir, Number(willPct) || 0, willNote))}>
              {r.will ? "Amend the will" : "Write the will"}
            </button>
            {r.will && <p className="mt-1 text-sm">On file: {r.will.heirId ? npcName(r.will.heirId) : "the Registry"} inherits, {r.will.goldPct}% of gold.{r.will.note ? ` Your note: “${r.will.note}”` : ""}</p>}
          </div>
        )}
      </Panel>

      {/* ——— The five new faces and their arcs (A6) ——— */}
      <Panel title="Faces of the wide harbor" when={inSection("faces")}>
        <div className="flex flex-col gap-3">
          {(["mirela", "cato", "nadia", "sef", "runa"] as NpcId[]).map((id) => {
            const person = CAST.find((c) => c.id === id)!;
            const beats = NEW_ARCS.filter((a) => a.npcId === id);
            const next = beats.find((a) => !arcBeatDone(s, id, a.beat));
            return (
              <div key={id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>{person.name}</strong> — {person.role} · their regard stands at {s.relationships[id] ?? 0}, felt and earned, never assigned.</p>
                <p className="text-sm text-[var(--dim)]">{person.blurb}</p>
                {s.dead.includes(id) ? (
                  <p className="mt-1 text-sm">On the memorial roll. The Undertide keeps its own book of the harbor's dead — and its RETURNS column.</p>
                ) : next ? (
                  <div className="mt-1">
                    <p className="text-sm"><strong>{next.title}.</strong> {next.text}</p>
                    <button type="button" className={btnAccent} disabled={!next.ready(s)} onClick={() => act(next.act(s))}>
                      {next.ready(s) ? `Walk it: ${next.title}` : `Locked — ${next.why}`}
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-sm">Their arc stands complete — every beat walked, every consequence landed. The harbor is wider for them, and so are you.</p>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      {/* ——— The merchants' chains (C12) ——— */}
      <Panel title="The strangers' deepening bargains" when={inSection("faces")}>
        <div className="flex flex-col gap-2">
          {MERCHANTS.map((m) => {
            const chain = MERCHANT_CHAINS[m.id];
            if (!chain) return null;
            const stage = r.merchantChains[m.id] ?? 0;
            const present = merchantPresent(m, s);
            const beat = chain.beats[stage];
            return (
              <div key={m.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm"><strong>{chain.name}</strong> — beat {Math.min(stage + 1, chain.beats.length)} of {chain.beats.length}{stage >= chain.beats.length ? " · the bargain is complete" : ""}{present ? "" : " · the stranger is not here now"}</p>
                {beat && present && (
                  <>
                    <p className="text-sm text-[var(--dim)]">{beat.title}{beat.cost > 0 ? ` · ${beat.cost} gold` : ""}</p>
                    <button type="button" className={btnAccent} disabled={s.gold < beat.cost} onClick={() => act(advanceMerchantChain(s, m.id))}>Take this beat of the bargain</button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      {/* ——— The Undertide: the living roads down (A2) ——— */}
      <Panel title="The Undertide — the living roads down" when={inSection("undertide")}>
        <p className="text-sm">
          Under the harbor lies its drowned mirror: the same districts under black water, the same souls, an economy of torment that does not sleep and does not soften. The dead arrive there on the road every death travels. The living may look upon its shore exactly two ways, and both are printed here in full before any commitment.
        </p>
        <div className="mt-2 rounded-lg border border-[var(--border)] p-3">
          <p className="text-sm"><strong>The tide ritual.</strong> Worked at the drowned chapel at low water: 30 gold of candles, salt, and keeping, and 20 health from the living body that works it. It buys a standing on the shore and the shore's knowledge of your name. It brings no one back. Only the dead return, and only by the seven stages.</p>
          <button type="button" className={btnAccent} disabled={r.hell.visited || s.district !== "drowned" || tide.id !== "low" || s.gold < 30 || s.health <= 20} onClick={() => act(tideRitual(s))}>
            {r.hell.visited ? "The shore has had its one look from you" : "Work the tide ritual (30g, −20 health)"}
          </button>
          {!r.hell.visited && (s.district !== "drowned" || tide.id !== "low") && <p className="mt-1 text-sm text-[var(--dim)]">The rite needs the Drowned Quarter, at low water. The tide stands at {tide.name.toLowerCase()} now.</p>}
        </div>
        <div className="mt-2 rounded-lg border border-[var(--danger)] p-3">
          <p className="text-sm"><strong>The sacrifice of a member.</strong> The other road: give the tide a member of your own — family, friend, clan, or faction, with their regard for you at 30 or more. The cost, in full, before you commit: <strong>they die, permanently</strong>, by your hand and word, and arrive in the Undertide as all the dead do. Your karma falls by 20. And the sacrificed climb the stages too — if they return, they return as a Ghost, and their grudge will have your face. A spouse cannot be spent. There is no undoing this, in this world or the drowned one.</p>
          <div className="mt-2 flex gap-2">
            <select className={inputCls} value={sacrificeId} onChange={(e) => setSacrificeId(e.target.value)} aria-label="Member to sacrifice">
              <option value="">Choose a member…</option>
              {sacrificeCandidates.map((c) => <option key={c.id} value={c.id}>{publicName(s, c.id)} (regard {s.relationships[c.id] ?? 0})</option>)}
            </select>
            <button type="button" className={btnDanger} disabled={!sacrificeId} onClick={() => act(sacrificeForPassage(s, sacrificeId))}>Give them to the tide</button>
          </div>
          {sacrificeCandidates.length === 0 && <p className="mt-1 text-sm text-[var(--dim)]">No member stands close enough for the rite to name a price. The shore takes only real bonds — which is the most terrible thing about it.</p>}
        </div>
        <div className="mt-2">
          <p className="text-sm font-semibold">The seven stages, for the dead who climb:</p>
          <ol className="mt-1 list-decimal pl-5 text-sm">
            {HELL_STAGES.map((st) => <li key={st.n}><strong>{st.name}</strong> — base {st.base}%{st.wickedHarder ? " · the wicked face a harder road here" : ""}</li>)}
          </ol>
          <p className="mt-1 text-sm text-[var(--dim)]">Pass all seven and the soul returns to true life — as a Ghost, if revenge is what carried them: titled Ghost on their card and in every roster, able to haunt, confront, and hunt their killer with real teeth. Or the dead may move on — as their heir, through the inheritance law, or as a new soul entirely. The choice belongs to the dead, entirely. An Iron Warden's oath seals the road: Iron dead are received into the Undertide's chronicle, and the stages cannot raise them.</p>
        </div>
      </Panel>

      {/* ——— A Ghost's own tools (A2d) ——— */}
      {r.hell.ghost && (
        <Panel title="The Ghost's tools" when={inSection("undertide")}>
          <p className="text-sm">You are dead, and returned, and titled for it. Hauntings laid: {r.hell.haunts}.{r.hell.revengeTarget ? ` Your killer: ${npcName(r.hell.revengeTarget)}, whose dread of you stands at ${killerDread}. The hunt stands at ${ghostPct}% — dread-built, capped at 75%: a threat, walked patiently, never a certainty.` : " You returned for the life, not the debt — no killer stands named in your return."}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <select className={inputCls} value={hauntId} onChange={(e) => setHauntId(e.target.value)} aria-label="Soul to haunt">
              <option value="">Choose a soul to haunt…</option>
              {CAST.filter((c) => !s.dead.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{publicName(s, c.id)}</option>)}
            </select>
            <button type="button" className={btn} disabled={!hauntId || r.hell.lastHauntDay === s.day} onClick={() => act(ghostHaunt(s, hauntId))}>Haunt them tonight (+14 dread)</button>
            {r.hell.revengeTarget && !s.dead.includes(r.hell.revengeTarget as NpcId) && (
              <button type="button" className={btnDanger} disabled={r.hell.lastHuntDay === s.day} onClick={() => act(ghostHuntKiller(s, rng))}>Hunt your killer ({ghostPct}%)</button>
            )}
          </div>
        </Panel>
      )}

      {/* ——— NPC ghosts in the harbor ——— */}
      {r.npcGhosts.length > 0 && (
        <Panel title="The returned dead" when={inSection("undertide")}>
          {r.npcGhosts.map((g) => (
            <p key={g.npcId} className="text-sm"><strong>Ghost {g.name}</strong> — returned day {g.returnedDay}, entered in the Registry's RETURNS column.{g.grudge >= 50 ? " Their grudge has a name, and the harbor knows it is yours. Expect the haunting weather to find you." : " What they came back for, they have not said."}</p>
          ))}
        </Panel>
      )}

      {/* ——— The Storybook (C13) ——— */}
      <Panel title="The storybook — this run as a gazette chronicle" when={inSection("storybook")}>
        <p className="text-sm text-[var(--dim)]">The run, rendered as the Gazette would print it: chapters by era, the deeds, the headlines, the dead, the returns, the titles earned. Read it here, or take the file and keep it.</p>
        <div className="mt-2 flex gap-2">
          <button type="button" className={btn} onClick={() => setStoryOpen(!storyOpen)}>{storyOpen ? "Close the chronicle" : "Read the chronicle"}</button>
          <button type="button" className={btnAccent} onClick={downloadStory}>Download the chronicle (.txt)</button>
        </div>
        {storyOpen && <pre className="mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[var(--border)] p-3 text-sm">{buildStorybook(s)}</pre>}
      </Panel>
    </div>
  );
}
