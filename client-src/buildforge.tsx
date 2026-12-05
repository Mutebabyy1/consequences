// The forge: build-your-own Warden. Used by the campaign's class
// screen and by shared-world creation — anywhere a player would rather
// place their own strengths than take a preset life. The budget, caps,
// and skill costs live in game/round5.ts; this is only the workbench.

import { useState } from "react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import type { CustomBuildDef } from "./game/types";
import {
BUILD_BUDGET,
BUILD_SKILL_COST,
BUILD_STAT_CAPS,
allSkills,
buildPointsSpent,
buildStartText,
schoolKey,
} from "./game/round5";
import { CLASSES } from "./game/systems";

const FIELDS = actionFields<typeof Actions>();

export function emptyBuild(): CustomBuildDef {
  return {
    name: "",
    points: { power: 0, wealth: 0, reputation: 0, karma: 0, gold: 0 },
    skills: [],
    schools: [],
  };
}

const STAT_ROWS: {
  key: keyof CustomBuildDef["points"];
  label: string;
  note: string;
}[] = [
  { key: "power", label: "Power", note: "Your grip on the harbor" },
  { key: "wealth", label: "Wealth", note: "Your coffers, as standing" },
  { key: "reputation", label: "Reputation", note: "What the city thinks of you" },
  { key: "karma", label: "Karma", note: "The life you've actually led" },
  { key: "gold", label: "Gold in hand", note: "Each point is 5 spendable gold" },
];

export function CustomBuildEditor({
  value,
  onChange,
}: {
  value: CustomBuildDef;
  onChange: (b: CustomBuildDef) => void;
}) {
  const spent = buildPointsSpent(value);
  const left = BUILD_BUDGET - spent;
  const [error, setError] = useState<string | null>(null);

  const setPoint = (key: keyof CustomBuildDef["points"], next: number) => {
    const cap = BUILD_STAT_CAPS[key];
    const clamped = Math.max(0, Math.min(cap, next));
    const trial = { ...value, points: { ...value.points, [key]: clamped } };
    if (buildPointsSpent(trial) > BUILD_BUDGET) {
      setError("The forge's budget is spent — take a point back somewhere first.");
      return;
    }
    setError(null);
    onChange(trial);
  };

  const toggleSchool = (key: string) => {
    setError(null);
    if (value.schools.includes(key)) {
      // Leaving a school drops any starting skills bought from it.
      const dropped = allSkills()
        .filter(({ cls, skill }) => schoolKey(cls.id, skill.branch) === key)
        .map(({ skill }) => skill.id);
      onChange({
        ...value,
        schools: value.schools.filter((s) => s !== key),
        skills: value.skills.filter((id) => !dropped.includes(id)),
      });
    } else if (value.schools.length >= 2) {
      setError("A forged build grows from exactly two schools — unchoose one first.");
    } else {
      onChange({ ...value, schools: [...value.schools, key] });
    }
  };

  const toggleSkill = (id: string) => {
    setError(null);
    if (value.skills.includes(id)) {
      onChange({ ...value, skills: value.skills.filter((s) => s !== id) });
    } else if (value.skills.length >= 2) {
      setError("At most two starting skills — the forge sells no more, however deep the purse.");
    } else if (left < BUILD_SKILL_COST) {
      setError(`A starting skill costs ${BUILD_SKILL_COST} of the budget — free up points first.`);
    } else {
      onChange({ ...value, skills: [...value.skills, id] });
    }
  };

  const tier1InSchools = allSkills().filter(
    ({ cls, skill }) =>
      skill.tier === 1 && value.schools.includes(schoolKey(cls.id, skill.branch)),
  );

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="build-name"
          className="font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase"
        >
          Name your build — the harbor will call you by it
        </label>
        <input
          id="build-name"
          type="text"
          {...FIELDS.upsertCharacter.name}
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value.slice(0, 40) })}
          placeholder="e.g. The Bell-Ringer's Bastard, The Quiet Knife…"
          className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[16px]"
        />
      </div>

      <div>
        <p className="font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase">
          Place your strengths — {spent} of {BUILD_BUDGET} points spent, {left} left
        </p>
        <div className="mt-2 space-y-2">
          {STAT_ROWS.map((row) => {
            const v = value.points[row.key];
            const cap = BUILD_STAT_CAPS[row.key];
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {row.label}{" "}
                    <span className="text-xs font-normal text-[var(--dim)]">
                      · {row.note} · max +{row.key === "gold" ? cap * 5 : cap}
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Less ${row.label}`}
                    disabled={v <= 0}
                    onClick={() => setPoint(row.key, v - 1)}
                    className="font-display min-h-9 min-w-9 rounded-lg border border-[var(--border)] px-2 text-sm font-bold disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm font-bold">
                    +{row.key === "gold" ? v * 5 : v}
                  </span>
                  <button
                    type="button"
                    aria-label={`More ${row.label}`}
                    disabled={v >= cap || left <= 0}
                    onClick={() => setPoint(row.key, v + 1)}
                    className="font-display min-h-9 min-w-9 rounded-lg border border-[var(--border)] px-2 text-sm font-bold disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase">
          Choose two schools — your whole skill tree grows from these
        </p>
        <div className="mt-2 space-y-2">
          {CLASSES.map((cls) => {
            const branches = [...new Set(cls.skills.map((s) => s.branch))];
            return (
              <div key={cls.id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                <p className="text-xs font-semibold text-[var(--dim)]">
                  From {cls.name}:
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {branches.map((branch) => {
                    const key = schoolKey(cls.id, branch);
                    const on = value.schools.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleSchool(key)}
                        className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase ${
                          on
                            ? "bg-[var(--accent)] text-[#101216]"
                            : "border border-[var(--border)]"
                        }`}
                      >
                        {branch} school
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="font-display text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase">
          Starting skills — {BUILD_SKILL_COST} points each, at most two
        </p>
        {value.schools.length === 0 ? (
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            Choose your schools first — starting skills are bought from
            inside them.
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            {tier1InSchools.map(({ cls, skill }) => {
              const on = value.skills.includes(skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSkill(skill.id)}
                  className={`w-full rounded-lg border-2 px-3 py-2 text-left ${
                    on ? "border-[var(--accent)]" : "border-[var(--border)]"
                  }`}
                >
                  <span className="text-sm font-semibold">
                    {skill.name}{" "}
                    <span className="text-xs font-normal text-[var(--dim)]">
                      · {cls.name}'s {skill.branch} school
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--dim)]">
                    {skill.desc}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs leading-relaxed text-[var(--dim)]">
        The forge's bargain, plainly: presets carry a class passive and a
        full tree. A forged build places its own strengths and picks its
        own two schools — but starts with no skill points to spare, and
        no passive. Starts with: {buildStartText(value)}.
      </p>
    </div>
  );
}

/** Is this build complete enough to take into the world? */
export function buildReady(b: CustomBuildDef): string | null {
  if (!b.name.trim()) return "Name your build first — the harbor calls a Warden by something.";
  if (b.schools.length !== 2) return "Choose exactly two schools for your skill tree.";
  if (buildPointsSpent(b) > BUILD_BUDGET) return "Over the forge's budget — take something back.";
  return null;
}
