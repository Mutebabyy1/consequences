// Creator Mode: build your own characters and worlds, then play inside
// them. Creations live in their own server tables; the free-play run lives
// in save slot 2 — both fully separate from the campaign.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, bytesToBase64 } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { karmaLabel, relationshipLabel, reputationLabel, type WardenIdentity } from "./game/types";
import { GENDERS, HERITAGES, LANGUAGE_OPTIONS, ORIENTATIONS, SKIN_TONES, identityLineOf } from "./game/round8";
import { freePlayStart, rollSeed } from "./game/round11";
import { loadSettings } from "./settings";
import { SubNav } from "./round24panel";

const EMPTY_IDENTITY: WardenIdentity = { skin: "", heritage: "", gender: "", orientation: "", languages: [] };

const FIELDS = actionFields<typeof Actions>();

type CustomCharacter = ApiResponse<
  typeof api,
  "listCharacters"
>["characters"][number];
type CustomWorld = ApiResponse<typeof api, "listWorlds">["worlds"][number];
type FreePlayResult = ApiResponse<typeof api, "resolveFreePlay">;

interface FreeCharSnap {
  id: number;
  name: string;
  role: string;
  personality: string;
  appearance: string;
  backstory: string;
  secret: string;
  /** Round eight: who they are in the flesh, as one line — the engine
   *  plays it the same way it plays their backstory. */
  identity?: string;
}

export interface FreePlayRun {
  worldId: number;
  worldTitle: string;
  setting: string;
  /** Round eleven: this story's seed and the opening beat it dealt —
   *  created worlds open differently every time too. Absent on
   *  stories begun before seeds. */
  seed?: string;
  beatId?: string;
  /** The world's own depth — era, tone, powers, dangers, conflict —
   *  composed at story start and handed to the engine every turn.
   *  Absent on runs started before the polish. */
  worldDetails?: string;
  stats: { reputation: number; karma: number; power: number; wealth: number };
  characters: FreeCharSnap[];
  relationships: Record<string, number>;
  narration: string;
  suggestions: string[];
  history: { action: string; narration: string; worldNote?: string }[];
  turn: number;
  over: boolean;
}

const CHAR_COLORS = [
  "#b4653a",
  "#5b7a99",
  "#7a8b4f",
  "#a5873c",
  "#4f8b7a",
  "#8b5b7a",
  "#546e7a",
  "#a34a44",
];
const colorFor = (id: number) =>
  CHAR_COLORS[Math.abs(id) % CHAR_COLORS.length]!;
const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase() || "?";

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

// ---------------- Creation codes: share & back up ----------------

/** A created character or world as one copyable code — so creations can
 *  be backed up or handed to another player, like the campaign's save
 *  codes. The prefix says which kind it is; the payload is the same
 *  fields the create/edit forms take. */
function encodeCreationCode(kind: "char" | "world", payload: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return `VESSKAR-${kind === "char" ? "CHAR" : "WORLD"}-1.` + bytesToBase64(bytes);
}

function decodeCreationCode(code: string): {
  kind: "char" | "world";
  data: Record<string, unknown>;
} {
  const trimmed = code.trim();
  const kind = trimmed.startsWith("VESSKAR-CHAR-1.")
    ? "char"
    : trimmed.startsWith("VESSKAR-WORLD-1.")
      ? "world"
      : null;
  if (!kind) throw new Error("That isn't a creation code.");
  const b64 = trimmed.slice(trimmed.indexOf(".") + 1).replace(/\s+/g, "");
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || typeof parsed !== "object") {
    throw new Error("That code doesn't hold a creation.");
  }
  return { kind, data: parsed as Record<string, unknown> };
}

const codeStr = (v: unknown, max: number): string =>
  typeof v === "string" ? v.slice(0, max) : "";

function Meter({
  value,
  min,
  max,
}: {
  value: number;
  min: number;
  max: number;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-alt)]"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
    >
      <div
        className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function FreeStats({ run }: { run: FreePlayRun }) {
  const s = run.stats;
  const items: { label: string; value: number; note: string; min: number; max: number }[] = [
    { label: "Reputation", value: s.reputation, note: reputationLabel(s.reputation), min: 0, max: 100 },
    { label: "Karma", value: s.karma, note: karmaLabel(s.karma), min: -100, max: 100 },
    { label: "Power", value: s.power, note: "Your grip here", min: 0, max: 100 },
    { label: "Wealth", value: s.wealth, note: "Your coffers", min: 0, max: 100 },
  ];
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {items.map((it) => (
        <div key={it.label}>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
              {it.label}
            </span>
            <span className="text-sm font-semibold">
              {it.value > 0 && it.min < 0 ? `+${it.value}` : it.value}
            </span>
          </div>
          <Meter value={it.value} min={it.min} max={it.max} />
          <p className="mt-0.5 text-xs text-[var(--dim)]">{it.note}</p>
        </div>
      ))}
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px] leading-relaxed";
const labelCls =
  "font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase";

function CharacterForm({
  initial,
  onDone,
}: {
  initial: CustomCharacter | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState(initial?.role ?? "");
  const [personality, setPersonality] = useState(initial?.personality ?? "");
  const [appearance, setAppearance] = useState(initial?.appearance ?? "");
  const [backstory, setBackstory] = useState(initial?.backstory ?? "");
  const [secret, setSecret] = useState(initial?.secret ?? "");
  const [identity, setIdentity] = useState<WardenIdentity>(initial?.identity ?? EMPTY_IDENTITY);
  const [genderCustom, setGenderCustom] = useState("");
  const [startRel, setStartRel] = useState(initial?.startRelationship ?? 0);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () =>
      await api.upsertCharacter({
        ...(initial ? { id: initial.id } : {}),
        name: name.trim(),
        role: role.trim(),
        personality: personality.trim(),
        appearance: appearance.trim(),
        backstory: backstory.trim(),
        secret: secret.trim(),
        identity: {
          ...identity,
          gender:
            identity.gender === "Another word of my own"
              ? genderCustom.trim().slice(0, 40) || identity.gender
              : identity.gender,
        },
        startRelationship: startRel,
      }),
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That character didn't save."),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["characters"] });
      onDone();
    },
  });

  const submit = () => {
    if (!name.trim()) {
      setError("Give your character a name first.");
      return;
    }
    if (!personality.trim()) {
      setError("Personality is what makes them react like themselves — write at least a line.");
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <div className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
      <h3 className="font-display text-sm font-bold tracking-widest uppercase">
        {initial ? `Edit ${initial.name}` : "New character"}
      </h3>
      <div className="mt-3 space-y-3">
        <div>
          <label htmlFor="char-name" className={labelCls}>Name</label>
          <input
            id="char-name"
            {...FIELDS.upsertCharacter.name}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Captain Zara Voss"
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="char-role" className={labelCls}>Role / title</label>
          <input
            id="char-role"
            {...FIELDS.upsertCharacter.role}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Smuggler queen of the lower decks"
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="char-personality" className={labelCls}>
            Personality — how they act, what they love, what they can't forgive
          </label>
          <textarea
            id="char-personality"
            {...FIELDS.upsertCharacter.personality}
            value={personality}
            onChange={(e) => setPersonality(e.target.value)}
            rows={4}
            placeholder="Proud, funny under pressure, loyal to a fault — but she never forgets a betrayal and collects debts with interest."
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="char-appearance" className={labelCls}>Appearance notes</label>
          <textarea
            id="char-appearance"
            {...FIELDS.upsertCharacter.appearance}
            value={appearance}
            onChange={(e) => setAppearance(e.target.value)}
            rows={2}
            placeholder="Tall, scar through one eyebrow, always wears a red coat two sizes too dramatic."
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="char-backstory" className={labelCls}>
            Backstory — where they came from, what made them
          </label>
          <textarea
            id="char-backstory"
            {...FIELDS.upsertCharacter.backstory}
            value={backstory}
            onChange={(e) => setBackstory(e.target.value)}
            rows={3}
            placeholder="Third child of a drowned ferryman; she bought her first boat with money she never explains and has been outrunning the harbor tax office ever since."
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="char-secret" className={labelCls}>
            Their secret — what they hide, and what it would cost them
          </label>
          <textarea
            id="char-secret"
            {...FIELDS.upsertCharacter.secret}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            rows={2}
            placeholder="She can read the old tide-script everyone thinks is decoration — and the night the lighthouse went dark, she was the one holding the lamp key."
            className={inputCls}
          />
          <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
            The story engine knows their backstory and secret and plays
            them true — secrets surface the way secrets do: slowly, and
            at the worst moment.
          </p>
        </div>
        <div>
          <p className={labelCls}>In the flesh — skin, blood, gender, heart, tongues (all optional)</p>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {(
              [
                { key: "skin", label: "Skin", options: SKIN_TONES },
                { key: "heritage", label: "Heritage", options: HERITAGES },
                { key: "gender", label: "Gender", options: GENDERS },
                { key: "orientation", label: "Their heart answers to", options: ORIENTATIONS },
              ] as { key: "skin" | "heritage" | "gender" | "orientation"; label: string; options: string[] }[]
            ).map((f) => (
              <div key={f.key}>
                <label htmlFor={`char-id-${f.key}`} className="text-xs font-semibold text-[var(--dim)]">{f.label}</label>
                <select
                  id={`char-id-${f.key}`}
                  value={identity[f.key]}
                  onChange={(e) => setIdentity({ ...identity, [f.key]: e.target.value })}
                  className="mt-0.5 min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
                >
                  <option value="">Unchosen</option>
                  {f.options.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
            ))}
          </div>
          {identity.gender === "Another word of my own" && (
            <input
              type="text"
              aria-label="Their gender, in your own word"
              maxLength={40}
              value={genderCustom}
              onChange={(e) => setGenderCustom(e.target.value)}
              placeholder="Your word for it"
              className={`${inputCls} mt-2`}
            />
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LANGUAGE_OPTIONS.map((lang) => {
              const picked = identity.languages.includes(lang);
              return (
                <button
                  key={lang}
                  type="button"
                  aria-pressed={picked}
                  onClick={() =>
                    setIdentity({
                      ...identity,
                      languages: picked
                        ? identity.languages.filter((l) => l !== lang)
                        : [...identity.languages, lang].slice(0, 6),
                    })
                  }
                  className={`min-h-9 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${picked ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
            The engine knows who they are and plays it true — shared
            tongues open doors; the world speaks to all of it.
          </p>
        </div>
        <div>
          <label htmlFor="char-startrel" className={labelCls}>
            Starting relationship with you: {startRel > 0 ? `+${startRel}` : startRel} (
            {relationshipLabel(startRel)})
          </label>
          <input
            id="char-startrel"
            type="range"
            {...FIELDS.upsertCharacter.startRelationship}
            value={startRel}
            onChange={(e) => setStartRel(Number(e.target.value))}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-[var(--dim)]">
            <span>−100 sworn enemy</span>
            <span>0 stranger</span>
            <span>+100 devoted</span>
          </div>
        </div>
        {error && (
          <p className="text-sm text-[var(--danger)]" role="alert">{error}</p>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={submit}
            disabled={mutation.isPending}
            className="font-display min-h-11 flex-1 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-60"
          >
            {mutation.isPending ? "Saving…" : initial ? "Save changes" : "Create character"}
          </button>
          <button
            type="button"
            onClick={onDone}
            className="font-display min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold tracking-widest uppercase"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function WorldForm({
  initial,
  onDone,
}: {
  initial: CustomWorld | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [setting, setSetting] = useState(initial?.setting ?? "");
  const [opening, setOpening] = useState(initial?.opening ?? "");
  const [era, setEra] = useState(initial?.era ?? "");
  const [tone, setTone] = useState(initial?.tone ?? "");
  const [powers, setPowers] = useState(initial?.powers ?? "");
  const [dangers, setDangers] = useState(initial?.dangers ?? "");
  const [conflict, setConflict] = useState(initial?.conflict ?? "");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () =>
      await api.upsertWorld({
        ...(initial ? { id: initial.id } : {}),
        title: title.trim(),
        setting: setting.trim(),
        opening: opening.trim(),
        era: era.trim(),
        tone: tone.trim(),
        powers: powers.trim(),
        dangers: dangers.trim(),
        conflict: conflict.trim(),
      }),
    onError: (e) =>
      setError(e instanceof Error ? e.message : "That world didn't save."),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["worlds"] });
      onDone();
    },
  });

  const submit = () => {
    if (!title.trim()) {
      setError("Give your world a title first.");
      return;
    }
    if (!setting.trim()) {
      setError("Describe the setting — where and when is this, and what matters there?");
      return;
    }
    if (!opening.trim()) {
      setError("Write the opening situation — the moment your story starts.");
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <div className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
      <h3 className="font-display text-sm font-bold tracking-widest uppercase">
        {initial ? `Edit ${initial.title}` : "New world"}
      </h3>
      <div className="mt-3 space-y-3">
        <div>
          <label htmlFor="world-title" className={labelCls}>Title</label>
          <input
            id="world-title"
            {...FIELDS.upsertWorld.title}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="The Ashen Court"
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="world-setting" className={labelCls}>
            Setting — the place, the rules, the tensions
          </label>
          <textarea
            id="world-setting"
            {...FIELDS.upsertWorld.setting}
            value={setting}
            onChange={(e) => setSetting(e.target.value)}
            rows={4}
            placeholder="A dying empire's capital where noble houses duel with poison and paperwork, magic is taxed, and the river guild controls all trade."
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="world-opening" className={labelCls}>
            Opening scene — where your story begins
          </label>
          <textarea
            id="world-opening"
            {...FIELDS.upsertWorld.opening}
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            rows={4}
            placeholder="You arrive at the palace gates with a forged invitation, one coin to your name, and a letter that could start a war — addressed to you."
            className={inputCls}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="world-era" className={labelCls}>Era — when this is</label>
            <input
              id="world-era"
              {...FIELDS.upsertWorld.era}
              value={era}
              onChange={(e) => setEra(e.target.value)}
              placeholder="The empire's long dusk, three centuries after the sea rose"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="world-tone" className={labelCls}>Tone — how it should feel</label>
            <input
              id="world-tone"
              {...FIELDS.upsertWorld.tone}
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="Grim, wry, candlelit — nobody here trusts a happy ending"
              className={inputCls}
            />
          </div>
        </div>
        <div>
          <label htmlFor="world-powers" className={labelCls}>
            Factions & powers — who holds the levers here
          </label>
          <textarea
            id="world-powers"
            {...FIELDS.upsertWorld.powers}
            value={powers}
            onChange={(e) => setPowers(e.target.value)}
            rows={3}
            placeholder="The River Guild (trade, coin, quiet knives), the Hollow Throne (a child emperor and a regent who answers to no one), the Bell Sisters (spies disguised as a choir)."
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="world-dangers" className={labelCls}>
            Dangers — what can hurt you in this world
          </label>
          <textarea
            id="world-dangers"
            {...FIELDS.upsertWorld.dangers}
            value={dangers}
            onChange={(e) => setDangers(e.target.value)}
            rows={3}
            placeholder="The tax inquisitors and their ledgers of names; the flood season; a dueling culture where an insult at breakfast is a funeral by supper."
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="world-conflict" className={labelCls}>
            The starting conflict — what's already going wrong
          </label>
          <textarea
            id="world-conflict"
            {...FIELDS.upsertWorld.conflict}
            value={conflict}
            onChange={(e) => setConflict(e.target.value)}
            rows={3}
            placeholder="The regent has moved to seize the Guild's river tolls; the Guild has quietly stopped feeding the palace; and someone has begun ringing the drowned bell at night."
            className={inputCls}
          />
          <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
            Era, tone, factions, dangers, and the conflict aren't
            decoration — the story engine holds all of it in mind every
            turn, and consequences grow out of your world's own soil.
          </p>
        </div>
        {error && (
          <p className="text-sm text-[var(--danger)]" role="alert">{error}</p>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={submit}
            disabled={mutation.isPending}
            className="font-display min-h-11 flex-1 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-60"
          >
            {mutation.isPending ? "Saving…" : initial ? "Save changes" : "Create world"}
          </button>
          <button
            type="button"
            onClick={onDone}
            className="font-display min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold tracking-widest uppercase"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function parseFreeRun(raw: string | null): FreePlayRun | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as FreePlayRun;
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      typeof parsed.worldTitle === "string" &&
      parsed.stats &&
      typeof parsed.stats === "object"
    ) {
      const num = (v: unknown, d: number, lo: number, hi: number) =>
        typeof v === "number" && Number.isFinite(v)
          ? Math.min(hi, Math.max(lo, v))
          : d;
      const stats = parsed.stats as unknown as Record<string, unknown>;
      return {
        ...parsed,
        stats: {
          reputation: num(stats.reputation, 50, 0, 100),
          karma: num(stats.karma, 0, -100, 100),
          power: num(stats.power, 20, 0, 100),
          wealth: num(stats.wealth, 30, 0, 100),
        },
        turn: Math.max(0, Math.floor(num(parsed.turn, 0, 0, 1_000_000))),
        over: parsed.over === true,
        narration: typeof parsed.narration === "string" ? parsed.narration : "",
        suggestions: Array.isArray(parsed.suggestions)
          ? parsed.suggestions.filter((x) => typeof x === "string").slice(0, 8)
          : [],
        characters: Array.isArray(parsed.characters)
          ? parsed.characters.filter(
              (c) => !!c && typeof c === "object" && typeof c.name === "string",
            )
          : [],
        history: Array.isArray(parsed.history)
          ? parsed.history
              .filter(
                (h) =>
                  !!h &&
                  typeof h === "object" &&
                  typeof h.action === "string" &&
                  typeof h.narration === "string",
              )
              .slice(-300)
          : [],
        relationships:
          parsed.relationships && typeof parsed.relationships === "object"
            ? Object.fromEntries(
                Object.entries(parsed.relationships).filter(
                  (e) => typeof e[1] === "number" && Number.isFinite(e[1]),
                ),
              )
            : {},
      } as FreePlayRun;
    }
  } catch {
    console.error("[heal] free-parse");
  }
  return null;
}

interface ChangeChip {
  label: string;
  delta: number;
}

export function CreatorMode({ onBack }: { onBack: () => void }) {
  const queryClient = useQueryClient();
  const charactersQuery = useQuery({
    queryKey: ["characters"],
    queryFn: () => api.listCharacters({}),
  });
  const worldsQuery = useQuery({
    queryKey: ["worlds"],
    queryFn: () => api.listWorlds({}),
  });
  const freeSaveQuery = useQuery({
    queryKey: ["save", 2],
    queryFn: () => api.getSave({ slot: 2 }),
  });

  const [view, setView] = useState<"hub" | "play">("hub");
  const [hubView, setHubView] = useState<"characters" | "worlds" | "import" | "free">("characters");
  const [hubQuery, setHubQuery] = useState("");
  const [hubShown, setHubShown] = useState(12);
  const [editingChar, setEditingChar] = useState<CustomCharacter | null>(null);
  const [showCharForm, setShowCharForm] = useState(false);
  const [editingWorld, setEditingWorld] = useState<CustomWorld | null>(null);
  const [showWorldForm, setShowWorldForm] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [selectedWorldId, setSelectedWorldId] = useState<number | null>(null);
  const [selectedChars, setSelectedChars] = useState<Set<number>>(new Set());
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerWorldsShown, setPickerWorldsShown] = useState(8);
  const [pickerCharsShown, setPickerCharsShown] = useState(16);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [shareFor, setShareFor] = useState<string | null>(null);
  const [shareText, setShareText] = useState("");
  const [importText, setImportText] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const [run, setRun] = useState<FreePlayRun | null>(null);
  const [runLoaded, setRunLoaded] = useState(false);
  const [freeText, setFreeText] = useState("");
  const [freeError, setFreeError] = useState<string | null>(null);
  const [lastChanges, setLastChanges] = useState<ChangeChip[]>([]);
  const [lastWorldNote, setLastWorldNote] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const characters = charactersQuery.data?.characters ?? [];
  const worlds = worldsQuery.data?.worlds ?? [];

  useEffect(() => {
    if (freeSaveQuery.data && !runLoaded) {
      setRunLoaded(true);
      setRun(parseFreeRun(freeSaveQuery.data.data));
    }
  }, [freeSaveQuery.data, runLoaded]);

  useEffect(() => {
    // Default the setup pickers once data arrives.
    if (selectedWorldId === null && worlds.length > 0) {
      setSelectedWorldId(worlds[0]!.id);
    }
    if (selectedChars.size === 0 && characters.length > 0) {
      // A story's cast caps at 8 — the engine takes at most eight people.
      setSelectedChars(new Set(characters.slice(0, 8).map((c) => c.id)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worlds.length, characters.length]);

  const persistRun = (next: FreePlayRun | null) => {
    setRun(next);
    if (next) {
      void api.saveGame({ slot: 2, data: JSON.stringify(next) });
    } else {
      void api.clearSave({ slot: 2 });
    }
  };

  const scrollTop = () => {
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };

  const importCharMutation = useMutation({
    mutationFn: async (args: {
      name: string;
      role: string;
      personality: string;
      appearance: string;
      backstory: string;
      secret: string;
      identity: WardenIdentity;
      startRelationship: number;
    }) => await api.upsertCharacter(args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["characters"] });
      setImportMsg("Character imported — they're in your Characters, ready to cast.");
      setImportText("");
    },
    onError: (e) =>
      setImportMsg(
        e instanceof Error ? `Import failed: ${e.message}` : "Import failed — try again.",
      ),
  });
  const importWorldMutation = useMutation({
    mutationFn: async (args: {
      title: string;
      setting: string;
      opening: string;
      era: string;
      tone: string;
      powers: string;
      dangers: string;
      conflict: string;
    }) => await api.upsertWorld(args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["worlds"] });
      setImportMsg("World imported — it's in your Worlds, ready to step into.");
      setImportText("");
    },
    onError: (e) =>
      setImportMsg(
        e instanceof Error ? `Import failed: ${e.message}` : "Import failed — try again.",
      ),
  });

  const importCreation = () => {
    try {
      const { kind, data } = decodeCreationCode(importText);
      if (kind === "char") {
        const name = codeStr(data.name, 80).trim();
        const personality = codeStr(data.personality, 1200).trim();
        if (!name || !personality) {
          setImportMsg("That character code is missing its name or personality — it can't be imported whole.");
          return;
        }
        const rel =
          typeof data.startRelationship === "number"
            ? Math.max(-100, Math.min(100, Math.round(data.startRelationship)))
            : 0;
        const rawId =
          data.identity && typeof data.identity === "object"
            ? (data.identity as Record<string, unknown>)
            : {};
        importCharMutation.mutate({
          name,
          role: codeStr(data.role, 120),
          personality,
          appearance: codeStr(data.appearance, 1200),
          backstory: codeStr(data.backstory, 1500),
          secret: codeStr(data.secret, 800),
          identity: {
            skin: codeStr(rawId.skin, 60),
            heritage: codeStr(rawId.heritage, 60),
            gender: codeStr(rawId.gender, 60),
            orientation: codeStr(rawId.orientation, 60),
            languages: Array.isArray(rawId.languages)
              ? rawId.languages.filter((l): l is string => typeof l === "string").map((l) => l.slice(0, 40)).slice(0, 6)
              : [],
          },
          startRelationship: rel,
        });
      } else {
        const title = codeStr(data.title, 120).trim();
        const setting = codeStr(data.setting, 2500).trim();
        const opening = codeStr(data.opening, 2500).trim();
        if (!title || !setting || !opening) {
          setImportMsg("That world code is missing its title, setting, or opening — it can't be imported whole.");
          return;
        }
        importWorldMutation.mutate({
          title,
          setting,
          opening,
          era: codeStr(data.era, 200),
          tone: codeStr(data.tone, 200),
          powers: codeStr(data.powers, 1500),
          dangers: codeStr(data.dangers, 1500),
          conflict: codeStr(data.conflict, 1500),
        });
      }
    } catch {
      setImportMsg("That code doesn't import. Check it was copied whole, start to finish.");
    }
  };

  const deleteCharMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteCharacter({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["characters"] });
      setConfirmDelete(null);
    },
  });
  const deleteWorldMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteWorld({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["worlds"] });
      setConfirmDelete(null);
    },
  });

  const startRun = () => {
    const world = worlds.find((w) => w.id === selectedWorldId);
    if (!world) {
      setSetupError("Pick a world first — or create one above.");
      return;
    }
    const chosen = characters.filter((c) => selectedChars.has(c.id));
    if (chosen.length === 0) {
      setSetupError("Bring at least one of your characters into the story.");
      return;
    }
    if (chosen.length > 8) {
      setSetupError("A story holds at most 8 characters — unpick a few and try again.");
      return;
    }
    setSetupError(null);
    const relationships: Record<string, number> = {};
    for (const c of chosen) relationships[String(c.id)] = c.startRelationship;
    // The world's own depth, composed once and carried into every turn.
    const worldDetails = [
      world.era ? `Era: ${world.era}` : "",
      world.tone ? `Tone: ${world.tone}` : "",
      world.powers ? `Factions & powers who hold the levers: ${world.powers}` : "",
      world.dangers ? `Dangers of this world: ${world.dangers}` : "",
      world.conflict ? `The starting conflict, already in motion: ${world.conflict}` : "",
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 3000);
    // Round eleven: deal this story its beginning — a fresh seed, an
    // opening beat the last story on this device didn't get, and first
    // steps that vary with it. The world's own opening still leads;
    // the beat is the weather it opens in.
    let lastBeat: string | null = null;
    try {
      lastBeat = localStorage.getItem("vesskar_free_last_beat");
    } catch { /* no memory of the last beat; any beat is a new one */ }
    const fpSeed = rollSeed();
    const fpStart = freePlayStart(fpSeed, world.title, lastBeat);
    try {
      localStorage.setItem("vesskar_free_last_beat", fpStart.beatId);
    } catch { /* the next story simply rolls again */ }
    persistRun({
      worldId: world.id,
      worldTitle: world.title,
      setting: world.setting,
      seed: fpSeed,
      beatId: fpStart.beatId,
      worldDetails: worldDetails || undefined,
      stats: { reputation: 50, karma: 0, power: 20, wealth: 30 },
      characters: chosen.map((c) => ({
        id: c.id,
        name: c.name,
        role: c.role,
        personality: c.personality,
        appearance: c.appearance,
        backstory: c.backstory ?? "",
        secret: c.secret ?? "",
        identity: c.identity
          ? [
              identityLineOf(c.identity, c.name),
              // The heart rides along: free play respects who a
              // character's heart answers to, exactly as the
              // campaign does — a refusal on those grounds is a
              // truth of the character, never a puzzle to solve.
              c.identity.orientation
                ? `Their heart answers to: ${c.identity.orientation}.`
                : "",
            ]
              .filter(Boolean)
              .join(" ") || undefined
          : undefined,
      })),
      relationships,
      narration: `${fpStart.beatText}\n\n${world.opening}`,
      suggestions: fpStart.suggestions,
      history: [],
      turn: 0,
      over: false,
    });
    setLastChanges([]);
    setLastWorldNote(null);
    setView("play");
    scrollTop();
  };

  const turnMutation = useMutation({
    mutationFn: async (args: { actionText: string; runSnapshot: FreePlayRun }) => {
      const r = args.runSnapshot;
      return await api.resolveFreePlay({
        worldTitle: r.worldTitle,
        setting: r.setting,
        worldDetails: r.worldDetails,
        narration: r.narration,
        recentHistory: r.history
          .slice(-4)
          .map((h) => `Player: ${h.action}\nStory: ${h.narration}`.slice(0, 2000)),
        playerAction: args.actionText,
        stats: r.stats,
        characters: r.characters.map((c) => ({
          id: c.id,
          name: c.name,
          role: c.role,
          personality: c.personality,
          appearance: c.appearance,
          backstory: c.backstory || undefined,
          secret: c.secret || undefined,
          identity: c.identity || undefined,
          relationship: r.relationships[String(c.id)] ?? 0,
        })),
      });
    },
    onError: (e) =>
      setFreeError(
        e instanceof Error
          ? `The story didn't answer that one (${e.message}). Try again.`
          : "The story didn't answer that one. Try again.",
      ),
    onSuccess: (result: FreePlayResult, args) => {
      const r = args.runSnapshot;
      const stats = {
        reputation: clamp(r.stats.reputation + result.statDeltas.reputation, 0, 100),
        karma: clamp(r.stats.karma + result.statDeltas.karma, -100, 100),
        power: clamp(r.stats.power + result.statDeltas.power, 0, 100),
        wealth: clamp(r.stats.wealth + result.statDeltas.wealth, 0, 100),
      };
      const relationships = { ...r.relationships };
      const chips: ChangeChip[] = [];
      const statChips: [string, number][] = [
        ["Reputation", result.statDeltas.reputation],
        ["Karma", result.statDeltas.karma],
        ["Power", result.statDeltas.power],
        ["Wealth", result.statDeltas.wealth],
      ];
      for (const [label, d] of statChips) if (d) chips.push({ label, delta: d });
      for (const e of result.charDeltas) {
        const key = String(e.id);
        relationships[key] = clamp((relationships[key] ?? 0) + e.delta, -100, 100);
        const ch = r.characters.find((c) => c.id === e.id);
        chips.push({ label: ch ? ch.name.split(" ")[0]! : "Character", delta: e.delta });
      }
      persistRun({
        ...r,
        stats,
        relationships,
        narration: result.narration,
        suggestions: result.suggestions,
        history: [
          ...r.history,
          {
            action: args.actionText,
            narration: result.narration,
            worldNote: result.worldNote || undefined,
          },
        ],
        turn: r.turn + 1,
      });
      setLastChanges(chips);
      setLastWorldNote(result.worldNote || null);
      setFreeText("");
      setFreeError(null);
      scrollTop();
    },
  });

  const takeTurn = (actionText: string) => {
    if (!run || run.over || turnMutation.isPending) return;
    const text = actionText.trim();
    if (!text) {
      setFreeError("Type what you do or say — anything. This world answers to you.");
      return;
    }
    setFreeError(null);
    turnMutation.mutate({ actionText: text, runSnapshot: run });
  };

  const endStory = () => {
    if (!run) return;
    persistRun({ ...run, over: true });
    scrollTop();
  };

  // ---------------- Free play: summary ----------------
  if (view === "play" && run && run.over) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <p className="font-display mt-6 text-center text-xs tracking-[0.3em] text-[var(--dim)] uppercase">
            Your story in
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            {run.worldTitle}
          </h1>
          <p className="mt-1 text-center text-[var(--dim)] italic">
            {run.turn} {run.turn === 1 ? "move" : "moves"} · the world remembers
            all of them
          </p>
          <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <FreeStats run={run} />
            <ul className="mt-4 space-y-1.5">
              {run.characters.map((c) => (
                <li key={c.id} className="flex items-baseline justify-between text-sm">
                  <span>{c.name}</span>
                  <span className="text-[var(--dim)]">
                    {relationshipLabel(run.relationships[String(c.id)] ?? 0)} (
                    {(run.relationships[String(c.id)] ?? 0) > 0
                      ? `+${run.relationships[String(c.id)] ?? 0}`
                      : (run.relationships[String(c.id)] ?? 0)}
                    )
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
              How it went
            </h2>
            <p className="text-[15px] leading-relaxed italic">{run.setting}</p>
            <ol className="mt-3 space-y-3">
              {run.history.map((h, i) => (
                <li key={i} className="text-sm">
                  <p className="font-semibold">You: {h.action}</p>
                  <p className="mt-0.5 leading-relaxed text-[var(--dim)]">{h.narration}</p>
                  {h.worldNote && (
                    <p className="mt-0.5 text-[var(--accent)] italic">
                      In the world: {h.worldNote}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
          <div className="mt-8 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                persistRun(null);
                setView("hub");
                scrollTop();
              }}
              className="font-display min-h-12 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
            >
              Start a new story
            </button>
            <button
              type="button"
              onClick={onBack}
              className="font-display min-h-12 rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
            >
              Back to the harbor
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ---------------- Free play: playing ----------------
  if (view === "play" && run) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <div className="flex items-center justify-between gap-3 py-3">
            <p className="font-display text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
              Free play · {run.worldTitle}
              {run.seed ? ` · seed ${run.seed}` : ""}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setView("hub")}
                className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
              >
                Creator
              </button>
              <button
                type="button"
                onClick={endStory}
                className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
              >
                End story
              </button>
            </div>
          </div>

          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <FreeStats run={run} />
          </section>

          <article className="rise-in mt-5" key={run.turn}>
            {run.turn === 0 && (
              <p className="text-[15px] leading-relaxed text-[var(--dim)] italic">
                {run.setting}
              </p>
            )}
            <div className="mt-2 space-y-4 text-[17px] leading-relaxed">
              <p>{run.narration}</p>
            </div>
            {lastChanges.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2" aria-label="What changed">
                {lastChanges.map((c, i) => (
                  <span
                    key={i}
                    className="rounded-full border px-3 py-1 text-xs font-semibold"
                    style={{
                      borderColor: c.delta < 0 ? "var(--danger)" : "var(--good)",
                      color: c.delta < 0 ? "var(--danger)" : "var(--good)",
                    }}
                  >
                    {c.label} {c.delta > 0 ? `+${c.delta}` : c.delta}
                  </span>
                ))}
              </div>
            )}
            {lastWorldNote && (
              <p className="mt-4 border-l-2 border-[var(--accent)] pl-3 text-[15px] text-[var(--dim)] italic">
                In the world: {lastWorldNote}
              </p>
            )}

            {run.suggestions.length > 0 && (
              <div className="mt-6 space-y-3">
                {run.suggestions.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={turnMutation.isPending}
                    onClick={() => takeTurn(s)}
                    className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-left text-[16px] font-semibold disabled:opacity-60"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-6 rounded-xl border border-dashed border-[var(--accent)] bg-[var(--surface)] p-4">
              <label htmlFor="freeplay-input" className="font-display text-xs font-semibold tracking-widest uppercase">
                …or do / say anything at all
              </label>
              <textarea
                id="freeplay-input"
                {...FIELDS.resolveFreePlay.playerAction}
                value={freeText}
                onChange={(e) => setFreeText(e.target.value)}
                rows={3}
                placeholder="Type your move — these people react exactly as you wrote them…"
                className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px] leading-relaxed"
              />
              {freeError && (
                <p className="mt-2 text-sm text-[var(--danger)]" role="alert">{freeError}</p>
              )}
              <button
                type="button"
                disabled={turnMutation.isPending}
                onClick={() => takeTurn(freeText)}
                className="font-display mt-3 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-60"
              >
                {turnMutation.isPending ? "The world holds its breath…" : "Do it — and live with it"}
              </button>
            </div>
          </article>

          <section className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
              The people here — and what they think of you now
            </h2>
            <ul className="space-y-3">
              {run.characters.map((c) => {
                const v = run.relationships[String(c.id)] ?? 0;
                return (
                  <li key={c.id} className="flex gap-3">
                    <div
                      className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: colorFor(c.id) }}
                      aria-hidden
                    >
                      {initialsFor(c.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                        <p className="font-semibold">
                          {c.name}{" "}
                          <span className="text-xs font-normal text-[var(--dim)]">· {c.role}</span>
                        </p>
                        <p className="text-xs font-semibold text-[var(--dim)]">
                          {relationshipLabel(v)} ({v > 0 ? `+${v}` : v})
                        </p>
                      </div>
                      <Meter value={v} min={-100} max={100} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {run.history.length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                The story so far · {run.history.length} {run.history.length === 1 ? "move" : "moves"}
              </h2>
              <ol className="space-y-3">
                {[...run.history].reverse().map((h, i) => (
                  <li key={i} className="text-sm">
                    <p className="font-semibold">You: {h.action}</p>
                    <p className="mt-0.5 leading-relaxed text-[var(--dim)]">{h.narration}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </main>
      </div>
    );
  }

  // ---------------- Hub ----------------
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
        <div className="flex items-center justify-between gap-3 py-3">
          <p className="font-display text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
            Creator Mode
          </p>
          <button
            type="button"
            onClick={onBack}
            className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
          >
            Harbor
          </button>
        </div>

        <h1 className="font-display text-3xl font-bold">Your people. Your worlds.</h1>
        <p className="mt-2 leading-relaxed text-[var(--dim)]">
          Build characters with real personalities and worlds with real stakes —
          then step inside and play. They react the way you wrote them, they
          remember how you treat them, and everything saves: your creations and
          your free-play story live here, separate from the campaign.
        </p>

        <div className="mt-5">
          <SubNav
            label="Creator sections"
            value={hubView}
            onChange={(id) => { setHubView(id as typeof hubView); setHubQuery(""); setHubShown(12); }}
            tabs={[
              ["characters", `👥 Characters · ${characters.length}`],
              ["worlds", `🌍 Worlds · ${worlds.length}`],
              ["import", "📥 Import"],
              ["free", "▶ Free play"],
            ]}
          />
        </div>

        {run && !run.over && (
          <div className="mt-5 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
            <p className="font-semibold">
              A story is waiting in {run.worldTitle} — {run.turn}{" "}
              {run.turn === 1 ? "move" : "moves"} in.
            </p>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setView("play");
                  scrollTop();
                }}
                className="font-display min-h-11 flex-1 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase"
              >
                Continue free play
              </button>
              <button
                type="button"
                onClick={() => persistRun(null)}
                className="font-display min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold tracking-widest uppercase"
              >
                Abandon it
              </button>
            </div>
          </div>
        )}

        {run && run.over && (
          <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="font-semibold">
              Your last story in {run.worldTitle} is finished — {run.turn}{" "}
              {run.turn === 1 ? "move" : "moves"}, all of them remembered.
            </p>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setView("play");
                  scrollTop();
                }}
                className="font-display min-h-11 flex-1 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase"
              >
                Read how it ended
              </button>
              <button
                type="button"
                onClick={() => persistRun(null)}
                className="font-display min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold tracking-widest uppercase"
              >
                Clear it
              </button>
            </div>
          </div>
        )}

        {/* Characters */}
        {hubView === "characters" && (
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Your characters · {characters.length}
            </h2>
            {!showCharForm && (
              <button
                type="button"
                onClick={() => {
                  setEditingChar(null);
                  setShowCharForm(true);
                }}
                className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
              >
                + New character
              </button>
            )}
          </div>
          {showCharForm && (
            <div className="mt-3">
              <CharacterForm
                initial={editingChar}
                onDone={() => {
                  setShowCharForm(false);
                  setEditingChar(null);
                }}
              />
            </div>
          )}
          {charactersQuery.isPending ? (
            <p className="mt-3 text-sm text-[var(--dim)]">Gathering your people…</p>
          ) : characters.length === 0 && !showCharForm ? (
            <p className="mt-3 rounded-xl border border-dashed border-[var(--border)] p-4 text-sm leading-relaxed text-[var(--dim)]">
              No characters yet. Create the first one — a rival, a mentor, a
              chaos gremlin, anyone — with a personality they'll actually act on.
            </p>
          ) : (
            <>
            {characters.length > 12 && (
              <>
                <label className="sr-only" htmlFor="creator-char-search">Search characters</label>
                <input id="creator-char-search" type="search" value={hubQuery} onChange={(e) => { setHubQuery(e.target.value); setHubShown(12); }} placeholder="Search characters…" className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[15px]" />
              </>
            )}
            <ul className="mt-3 space-y-3">
              {characters.filter((c) => hubQuery.trim() === "" || `${c.name} ${c.role} ${c.personality}`.toLowerCase().includes(hubQuery.trim().toLowerCase())).slice(0, hubShown).map((c) => (
                <li key={c.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex gap-3">
                    <div
                      className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: colorFor(c.id) }}
                      aria-hidden
                    >
                      {initialsFor(c.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {c.name}{" "}
                        {c.role && (
                          <span className="text-xs font-normal text-[var(--dim)]">· {c.role}</span>
                        )}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed">{c.personality}</p>
                      {c.appearance && (
                        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)] italic">
                          {c.appearance}
                        </p>
                      )}
                      {c.identity && identityLineOf(c.identity, c.name) && (
                        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                          <span className="font-display text-[10px] font-bold tracking-widest uppercase">In the flesh · </span>
                          {identityLineOf(c.identity, c.name)}
                        </p>
                      )}
                      {c.backstory && (
                        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                          <span className="font-display text-[10px] font-bold tracking-widest uppercase">Backstory · </span>
                          {c.backstory}
                        </p>
                      )}
                      {c.secret && (
                        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                          <span className="font-display text-[10px] font-bold tracking-widest uppercase">Secret · </span>
                          {c.secret}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-[var(--dim)]">
                        Starts at {c.startRelationship > 0 ? `+${c.startRelationship}` : c.startRelationship} —{" "}
                        {relationshipLabel(c.startRelationship)} toward you
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingChar(c);
                        setShowCharForm(true);
                        scrollTop();
                      }}
                      className="font-display min-h-9 flex-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-expanded={shareFor === `char-${c.id}`}
                      onClick={() => {
                        const key = `char-${c.id}`;
                        setShareFor(shareFor === key ? null : key);
                        setShareText(
                          encodeCreationCode("char", {
                            name: c.name,
                            role: c.role,
                            personality: c.personality,
                            appearance: c.appearance,
                            backstory: c.backstory,
                            secret: c.secret,
                            identity: c.identity ?? EMPTY_IDENTITY,
                            startRelationship: c.startRelationship,
                          }),
                        );
                      }}
                      className="font-display min-h-9 flex-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                    >
                      Share code
                    </button>
                    {confirmDelete === `char-${c.id}` ? (
                      <button
                        type="button"
                        onClick={() => deleteCharMutation.mutate(c.id)}
                        className="font-display min-h-9 flex-1 rounded-lg bg-[var(--danger)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-white uppercase"
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          // The player's Confirmations setting governs
                          // the irreversible, here as everywhere.
                          if (!loadSettings().confirm) {
                            deleteCharMutation.mutate(c.id);
                            return;
                          }
                          setConfirmDelete(`char-${c.id}`);
                        }}
                        className="font-display min-h-9 flex-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  {shareFor === `char-${c.id}` && (
                    <div className="mt-3">
                      <label
                        htmlFor={`char-code-${c.id}`}
                        className="text-xs leading-relaxed text-[var(--dim)]"
                      >
                        {c.name} as one code — copy it to back them up or hand
                        them to another player.
                      </label>
                      <textarea
                        id={`char-code-${c.id}`}
                        readOnly
                        value={shareText}
                        rows={3}
                        className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[11px] leading-relaxed break-all"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(shareText);
                            setImportMsg("Character code copied.");
                          } catch {
                            setImportMsg("Copying didn't work here — long-press the code and copy it by hand.");
                          }
                        }}
                        className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                      >
                        Copy the code
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {characters.length > hubShown && (
              <button type="button" onClick={() => setHubShown((n) => n + 12)} className="font-display mt-3 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase">Show more characters</button>
            )}
            </>
          )}
        </section>

        )}
        {/* Worlds */}
        {hubView === "worlds" && (
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Your worlds · {worlds.length}
            </h2>
            {!showWorldForm && (
              <button
                type="button"
                onClick={() => {
                  setEditingWorld(null);
                  setShowWorldForm(true);
                }}
                className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
              >
                + New world
              </button>
            )}
          </div>
          {showWorldForm && (
            <div className="mt-3">
              <WorldForm
                initial={editingWorld}
                onDone={() => {
                  setShowWorldForm(false);
                  setEditingWorld(null);
                }}
              />
            </div>
          )}
          {worldsQuery.isPending ? (
            <p className="mt-3 text-sm text-[var(--dim)]">Charting your worlds…</p>
          ) : worlds.length === 0 && !showWorldForm ? (
            <p className="mt-3 rounded-xl border border-dashed border-[var(--border)] p-4 text-sm leading-relaxed text-[var(--dim)]">
              No worlds yet. Build one — a court, a spaceship, a haunted small
              town — with a setting and an opening moment, and your characters
              can live in it.
            </p>
          ) : (
            <>
            {worlds.length > 12 && (
              <>
                <label className="sr-only" htmlFor="creator-world-search">Search worlds</label>
                <input id="creator-world-search" type="search" value={hubQuery} onChange={(e) => { setHubQuery(e.target.value); setHubShown(12); }} placeholder="Search worlds…" className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[15px]" />
              </>
            )}
            <ul className="mt-3 space-y-3">
              {worlds.filter((w) => hubQuery.trim() === "" || `${w.title} ${w.setting}`.toLowerCase().includes(hubQuery.trim().toLowerCase())).slice(0, hubShown).map((w) => (
                <li key={w.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-display font-bold">{w.title}</p>
                  {(w.era || w.tone) && (
                    <p className="mt-0.5 text-xs text-[var(--accent)] italic">
                      {[w.era, w.tone].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  <p className="mt-1 text-sm leading-relaxed">{w.setting}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--dim)] italic">
                    Opens: {w.opening}
                  </p>
                  {w.powers && (
                    <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                      <span className="font-display text-[10px] font-bold tracking-widest uppercase">Powers · </span>
                      {w.powers}
                    </p>
                  )}
                  {w.dangers && (
                    <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                      <span className="font-display text-[10px] font-bold tracking-widest uppercase">Dangers · </span>
                      {w.dangers}
                    </p>
                  )}
                  {w.conflict && (
                    <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                      <span className="font-display text-[10px] font-bold tracking-widest uppercase">Conflict · </span>
                      {w.conflict}
                    </p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWorld(w);
                        setShowWorldForm(true);
                        scrollTop();
                      }}
                      className="font-display min-h-9 flex-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-expanded={shareFor === `world-${w.id}`}
                      onClick={() => {
                        const key = `world-${w.id}`;
                        setShareFor(shareFor === key ? null : key);
                        setShareText(
                          encodeCreationCode("world", {
                            title: w.title,
                            setting: w.setting,
                            opening: w.opening,
                            era: w.era,
                            tone: w.tone,
                            powers: w.powers,
                            dangers: w.dangers,
                            conflict: w.conflict,
                          }),
                        );
                      }}
                      className="font-display min-h-9 flex-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                    >
                      Share code
                    </button>
                    {confirmDelete === `world-${w.id}` ? (
                      <button
                        type="button"
                        onClick={() => deleteWorldMutation.mutate(w.id)}
                        className="font-display min-h-9 flex-1 rounded-lg bg-[var(--danger)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-white uppercase"
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!loadSettings().confirm) {
                            deleteWorldMutation.mutate(w.id);
                            return;
                          }
                          setConfirmDelete(`world-${w.id}`);
                        }}
                        className="font-display min-h-9 flex-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  {shareFor === `world-${w.id}` && (
                    <div className="mt-3">
                      <label
                        htmlFor={`world-code-${w.id}`}
                        className="text-xs leading-relaxed text-[var(--dim)]"
                      >
                        {w.title} as one code — copy it to back the world up
                        or hand it to another player.
                      </label>
                      <textarea
                        id={`world-code-${w.id}`}
                        readOnly
                        value={shareText}
                        rows={3}
                        className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[11px] leading-relaxed break-all"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(shareText);
                            setImportMsg("World code copied.");
                          } catch {
                            setImportMsg("Copying didn't work here — long-press the code and copy it by hand.");
                          }
                        }}
                        className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                      >
                        Copy the code
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {worlds.length > hubShown && (
              <button type="button" onClick={() => setHubShown((n) => n + 12)} className="font-display mt-3 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase">Show more worlds</button>
            )}
            </>
          )}
        </section>

        )}
        {/* Creation codes: import */}
        {hubView === "import" && (
        <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            Import a creation code
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
            Every character and world has a Share code (on its card).
            Paste one here — yours from a backup, or another player's — and
            it joins your creations as a fresh copy. The code itself says
            whether it's a person or a place.
          </p>
          <label htmlFor="creation-import" className={`${labelCls} mt-3 block`}>
            Creation code
          </label>
          <textarea
            id="creation-import"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={3}
            placeholder="VESSKAR-CHAR-1.… or VESSKAR-WORLD-1.…"
            className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[11px] leading-relaxed break-all"
          />
          <button
            type="button"
            disabled={
              !importText.trim() ||
              importCharMutation.isPending ||
              importWorldMutation.isPending
            }
            onClick={importCreation}
            className="font-display mt-3 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase disabled:opacity-50"
          >
            {importCharMutation.isPending || importWorldMutation.isPending
              ? "Importing…"
              : "Import this creation"}
          </button>
          {importMsg && (
            <p className="mt-2 text-sm leading-relaxed" role="status">
              {importMsg}
            </p>
          )}
        </section>

        )}
        {/* Free play setup */}
        {hubView === "free" && (
        <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-display text-sm font-bold tracking-widest uppercase">
            Free play — step into a world
          </h2>
          {worlds.length === 0 || characters.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
              You need at least one world and one character to start. Create
              them in Characters and Worlds — it takes a minute, and they're yours forever.
            </p>
          ) : (
            <>
              <label htmlFor="free-picker-search" className={`${labelCls} mt-3 block`}>
                Search worlds and people
              </label>
              <input
                id="free-picker-search"
                type="search"
                value={pickerQuery}
                onChange={(e) => {
                  setPickerQuery(e.target.value);
                  setPickerWorldsShown(8);
                  setPickerCharsShown(16);
                }}
                placeholder="Name, role, or title…"
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px]"
              />
              <div className="mt-3">
                <p className={labelCls}>World</p>
                <div className="mt-1 space-y-2">
                  {worlds
                    .filter(
                      (w) =>
                        w.id === selectedWorldId ||
                        pickerQuery.trim() === "" ||
                        `${w.title} ${w.setting}`.toLowerCase().includes(pickerQuery.trim().toLowerCase()),
                    )
                    .sort((a, b) => Number(b.id === selectedWorldId) - Number(a.id === selectedWorldId))
                    .slice(0, pickerWorldsShown)
                    .map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setSelectedWorldId(w.id)}
                      aria-pressed={selectedWorldId === w.id}
                      className={`w-full rounded-lg border-2 px-3 py-2.5 text-left ${
                        selectedWorldId === w.id
                          ? "border-[var(--accent)]"
                          : "border-[var(--border)]"
                      }`}
                    >
                      <span className="font-semibold">{w.title}</span>
                    </button>
                    ))}
                </div>
                {worlds.filter(
                  (w) =>
                    w.id === selectedWorldId ||
                    pickerQuery.trim() === "" ||
                    `${w.title} ${w.setting}`.toLowerCase().includes(pickerQuery.trim().toLowerCase()),
                ).length > pickerWorldsShown && (
                  <button type="button" onClick={() => setPickerWorldsShown((n) => n + 8)} className="font-display mt-2 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase">
                    Show more worlds
                  </button>
                )}
              </div>
              <div className="mt-4">
                <p className={labelCls}>Who's in this story — up to 8 ({selectedChars.size} chosen)</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {characters
                    .filter(
                      (c) =>
                        selectedChars.has(c.id) ||
                        pickerQuery.trim() === "" ||
                        `${c.name} ${c.role}`.toLowerCase().includes(pickerQuery.trim().toLowerCase()),
                    )
                    .sort((a, b) => Number(selectedChars.has(b.id)) - Number(selectedChars.has(a.id)))
                    .slice(0, pickerCharsShown)
                    .map((c) => {
                    const on = selectedChars.has(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setSelectedChars((prev) => {
                            const next = new Set(prev);
                            if (next.has(c.id)) next.delete(c.id);
                            else if (next.size < 8) next.add(c.id);
                            return next;
                          })
                        }
                        className={`min-h-10 rounded-full border px-4 py-2 text-sm font-semibold ${
                          on
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[#101216]"
                            : "border-[var(--border)]"
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                    })}
                </div>
                {characters.filter(
                  (c) =>
                    selectedChars.has(c.id) ||
                    pickerQuery.trim() === "" ||
                    `${c.name} ${c.role}`.toLowerCase().includes(pickerQuery.trim().toLowerCase()),
                ).length > pickerCharsShown && (
                  <button type="button" onClick={() => setPickerCharsShown((n) => n + 16)} className="font-display mt-2 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase">
                    Show more people
                  </button>
                )}
              </div>
              {setupError && (
                <p className="mt-3 text-sm text-[var(--danger)]" role="alert">{setupError}</p>
              )}
              <button
                type="button"
                onClick={startRun}
                className="font-display mt-4 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
              >
                {run && !run.over ? "Start a new story (replaces current)" : "Begin the story"}
              </button>
            </>
          )}
        </section>
        )}
      </main>
    </div>
  );
}
