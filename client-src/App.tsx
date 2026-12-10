import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { SafeAreaTopScrim, bytesToBase64 } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import { compactSaveData, healSaveRaw } from "./game/heal";
import type { Actions } from "../../server/src/actions";
import {
BUFFS,
CAST,
FACTION_NAMES,
INJURIES,
PHASE_NAMES,
addJournal,
applyEffects,
effectivePower,
hasFlag,
healthLabel,
initialState,
injuryPowerPenalty,
cassianDiscovered,
dedupeChronicle,
dedupeJournal,
dedupeNews,
dedupeNotices,
dedupeWorldNotes,
karmaLabel,
locationStatuses,
loyaltyLabel,
normalizeRun,
publicName,
quietRedact,
reconcileGoldStats,
recordGoldFlow,
relationshipLabel,
reputationLabel,
STARTING_REGARD,
STARTING_REGARD_WHY,
stanceOf,
type AppliedChange,
type Choice,
type CustomBuildDef,
type Difficulty,
type RecordEntry,
type Effects,
type EndingRecord,
type FactionId,
type GameState,
type IronTombstone,
type NpcId,
type PlayerDeathRecord,
type SaveData,
type Scene,
} from "./game/types";
import {
CHAPTERS,
REGULAR_ENDINGS,
SCENES,
SECRET_ENDING,
endingEpilogue,
resolveEnding,
} from "./game/story";
import {
ALLY_MISSIONS,
ALLY_TALKS,
BASE_LEVELS,
CLASSES,
CLOSE_TIES,
DISTRICTS,
ITEMS,
NPC_FACTIONS,
PASTS,
QUESTS,
RIVAL,
allyEligibility,
allyMissionById,
amplifyEffects,
baseLevelDef,
bribeCost,
buyPrice,
classById,
codexBackstory,
codexStage,
districtById,
eventChance,
factionPerks,
heatDecayPerDay,
itemById,
itemEffectSummary,
lowestFoeId,
mainObjective,
MAX_TRACKED_QUESTS,
questProgressLine,
toggleTrackedQuestId,
marketOpen,
modifiers,
npcWhereabouts,
pastById,
phaseName,
pickRandomEvent,
pickTravelEvent,
randomEventById,
restHealAmount,
rewardSummary,
rivalStance,
rollWeather,
sellPrice,
storySoFar,
travelRisk,
weatherDef,
type ClassDef,
type PastDef,
type RandomEventChoice,
type TalkReply,
} from "./game/systems";
import heroImg from "./assets/hero.webp";
import {
CUSTOM_PAST_ECHOES,
JUDGES,
LAWS,
bailFor,
LIFE_SENTENCE_DAYS,
buildStartEffects,
chargeFor,
crewContextLine,
crewStanding,
displayClass,
displayPast,
escapeChance,
judgeFor,
judgeTrial,
PRISON_ACTIONS,
type PleaId,
} from "./game/round5";
import {
DETAILS,
FACTION_WANTS,
GAMBLES, RANKS,
TRADE_GOODS,
WAR_TARGETS,
WORK_JOBS,
addressOf,
cargoPrice,
crewStrength,
cussLine,
factionContractPrice,
gambleLuck, merchantCanPay,
merchantCostText,
nextRank,
pickDetail,
presentMerchants,
rankOf,
recruitGate,
resolveWar,
rollGamble,
routeGoodId,
tradeGoodById,
type MerchantDef,
type MerchantStock
} from "./game/round6";
import {
GEN_HANDS,
PARENTING_ACTS,
TRADES,
ageStage,
beginPartnership,
businessValue,
childAge,
claimVillainSeat,
courtGenPartner,
currentVillain,
declarePath,
doParenting,
expandBusiness,
familyContext,
foundBusiness,
heirCandidates,
heirState,
hireStaff,
fireStaff,
nameChild,
partnerOptions,
processDawn7,
processVillain,
refuseVillainSeat,
sellBusiness,
setBusinessHand,
setFamilyName,
startFamily,
tradeById,
wedPartner,
worldStanding,
} from "./game/round7";
import {
CAST_AGES,
CRIMES,
GOOD_DEEDS,
HEISTS,
LANGUAGE_OPTIONS,
GENDERS,
HERITAGES,
ORIENTATIONS,
SKIN_TONES,
bankDeposit,
bankRepay,
bankTakeLoan,
bankWithdraw,
clueById,
confrontCassian,
confrontPartner,
doCrime,
doDeed,
giveToAlly,
heistCrew,
heistStrike,
hitPrice,
identityLine,
loanLimit,
placeHit,
processDawn8,
round8Context,
setWardenContingency,
startHeist,
trendingTopic,
} from "./game/round8";
import {
ACHIEVEMENTS,
SECRET_ACHIEVEMENT,
achievementById,
applyRunRewards,
cosmeticById,
earnedAchievements,
loreById,
perkById,
rewardsText,
runEarnedIds,
styledName,
titleById,
type AchievementDef
} from "./game/round9";
import {
FIGHT_CHOICE_IDS,
combatContextLine,
combatProfile,
heartContextLine,
violenceTaken,
} from "./game/round10";
import {
OPENINGS,
applyRunStart,
beginningLine,
cleanSeed,
detourExit,
openingContextLine,
pickOpening,
rollSeed,
} from "./game/round11";
import {
TUTORIAL_SECTIONS,
emergentEndingFor,
hallWardenLine,
markById,
dreamFor,
npcLevel,
wardenLevel,
processDawn12,
round12ContextLine,
shortInputHint,
tipFor,
} from "./game/round12";
import { Round12Panels } from "./round12panel";
import { processDawn13, round13ContextLine } from "./game/round13";
import { Round13Panel } from "./round13panel";
import {
inheritLineBook,
lineStatus,
namedHeirState,
processDawn14,
round14ContextLine,
} from "./game/round14";
import { Round14Panels } from "./round14panel";
import { processDawn15, round15ContextLine } from "./game/round15";
import { Round15Panels } from "./round15panel";
import { processDawn16, round16ContextLine } from "./game/round16";
import { Round16Panels } from "./round16panel";
import {
processDawn17,
SHADOW_MISSIONS,
missionState,
round17ContextLine,
standoff,
trialMannerModifier,
captiveNegotiate,
captiveEscape,
captivePayOwn,
captiveSendWord,
} from "./game/round17";
import { Round17Panels } from "./round17panel";
import { processDawn18, round18ContextLine } from "./game/round18";
import { Round18Panels } from "./round18panel";
import { processDawn20, round20ContextLine } from "./game/round20";
import { Round20Panels } from "./round20panel";
import { reactionsFromChanges, statChanges } from "./game/round22";
import { ReactionList } from "./reactions";
import {
logMoney,
sleepDawnEvent,
sleepQuote,
} from "./game/round24";
import {
AdvisorPanel,
CouncilPanel,
CraftingPanel,
DistrictMapPanel,
DogPanel,
MoneyPanel,
OutingsPanel,
ReferencePanel,
SleepPanel,
SubNav,
WardenCardPanel,
WhatsHappening,
} from "./round24panel";
import {
CreditLine,
FeedbackPanel,
FrontDoorStrip,
StoryReplayPanel,
WhatsNewPanel,
} from "./round26";
import { choiceStakeHints, freeformExamples, unseenUpdates } from "./game/round26";
import {
parseLetterIntent,
processDawn27,
round27ContextLine,
writeLetter,
} from "./game/round27";
import {
CaptureCardView,
Round27CityPanels,
Round27HomePanels,
Round27PeoplePanels,
} from "./round27panel";
import { processDawn29, round29ContextLine } from "./game/round29";
import { Round29Panels, SensesPanel } from "./round29panel";
import {
ESCAPE_ROUTES,
attemptEscape,
awardDeedXp,
effectiveHeat,
isLifer,
peopleGroups,
processDawn30,
releaseNote,
round30ContextLine,
wantedTier,
xpToNext,
} from "./game/round30";
import {
FamilyTreePanel,
FeelingBubbleView,
HarborMoodView,
JournalBook,
LevelPanel,
PrisonLifePanel,
RelationshipCard,
WantedPanel,
} from "./round30panel";
import {
activeCaseAgainstPlayer,
frameOffenseOf,
framedEvidenceHeat,
onPlayerTried,
processDawn31,
round31ContextLine,
sentenceText,
} from "./game/round31";
import { FramingPanel } from "./round31panel";
import {
bestFoodId,
eatFood as eatFood32,
hungerBand,
hungerTick,
ironEpitaph,
ironLoadBlock,
ironSummary,
ironWardenKey,
pickTravelEncounter,
processDawn32,
quickEat,
round32ContextLine,
stampFood,
travelEncounterChance,
} from "./game/round32";
import {
CompanionPeopleCard,
HearthPanel,
HungerMeterRow,
TravelEncounterCard,
} from "./round32panel";
import {
HELL_STAGES,
attemptStage,
buildRecap,
drownedAccess,
epithetById,
processDawn33,
refreshBoard,
refreshBounties,
round33ContextLine,
setMuted,
stageChance,
unreadInbox,
} from "./game/round33";
import { Round33Panels, Round33PanelsB } from "./round33panel";
import {
  afterlifeLine,
  angelSaveWarden,
  processDawn34,
  round34ContextLine,
} from "./game/round34";
import {
  ActivityPanel,
  AfterlifePanel,
  InboxPanel,
  NotesPanel,
  RumorsPanel,
} from "./round34panel";
import {
setAmbienceVolume,
startAmbience,
stopAmbience,
} from "./sound";
import {
UI_LANGUAGES,
eventFrequencyFactor,
loadSettings,
saveSettings,
uiText,
type GameSettings,
} from "./settings";
import { CustomBuildEditor, buildReady, emptyBuild } from "./buildforge";
import realmUndertideImg from "./assets/realm-undertide.webp";
import realmBrightImg from "./assets/realm-bright.webp";
import chapter1Img from "./assets/chapter1.webp";
import chapter2Img from "./assets/chapter2.webp";
import chapter3Img from "./assets/chapter3.webp";
import portraitMara from "./assets/portraits/portrait-mara.webp";
import portraitIsolde from "./assets/portraits/portrait-isolde.webp";
import portraitTomas from "./assets/portraits/portrait-tomas.webp";
import portraitSella from "./assets/portraits/portrait-sella.webp";
import portraitPip from "./assets/portraits/portrait-pip.webp";
import portraitBram from "./assets/portraits/portrait-bram.webp";
import portraitOdessa from "./assets/portraits/portrait-odessa.webp";
import portraitKasper from "./assets/portraits/portrait-kasper.webp";
import portraitYara from "./assets/portraits/portrait-yara.webp";
import portraitAnselm from "./assets/portraits/portrait-anselm.webp";
import portraitNessa from "./assets/portraits/portrait-nessa.webp";
import portraitJoren from "./assets/portraits/portrait-joren.webp";
import portraitInes from "./assets/portraits/portrait-ines.webp";
import portraitVex from "./assets/portraits/portrait-vex.webp";
import portraitCorin from "./assets/portraits/portrait-corin.webp";
import portraitLace from "./assets/portraits/portrait-lace.webp";
import portraitAna from "./assets/portraits/portrait-ana.webp";
import portraitFen from "./assets/portraits/portrait-fen.webp";
import portraitVerity from "./assets/portraits/portrait-verity.webp";
import portraitRoan from "./assets/portraits/portrait-roan.webp";
import portraitIvo from "./assets/portraits/portrait-ivo.webp";
import portraitHarrow from "./assets/portraits/portrait-harrow.webp";
import portraitTammas from "./assets/portraits/portrait-tammas.webp";
import portraitRook from "./assets/portraits/portrait-rook.webp";
import portraitCassian from "./assets/portraits/portrait-cassian.webp";
import districtDocksImg from "./assets/districts/district-docks.webp";
import districtMarketImg from "./assets/districts/district-market.webp";
import districtTempleImg from "./assets/districts/district-temple.webp";
import districtLedgerImg from "./assets/districts/district-ledger.webp";
import districtVeilImg from "./assets/districts/district-veil.webp";

/** Painted faces of the harbor souls — one consistent harbor style. */
const PORTRAITS: Partial<Record<NpcId, string>> = {
  mara: portraitMara,
  isolde: portraitIsolde,
  tomas: portraitTomas,
  sella: portraitSella,
  pip: portraitPip,
  bram: portraitBram,
  odessa: portraitOdessa,
  kasper: portraitKasper,
  yara: portraitYara,
  anselm: portraitAnselm,
  nessa: portraitNessa,
  joren: portraitJoren,
  ines: portraitInes,
  vex: portraitVex,
  corin: portraitCorin,
  lace: portraitLace,
  ana: portraitAna,
  fen: portraitFen,
  verity: portraitVerity,
  roan: portraitRoan,
  ivo: portraitIvo,
  harrow: portraitHarrow,
  tammas: portraitTammas,
  rook: portraitRook,
  cassian: portraitCassian,
};

/** A painted header for each district — travel should feel like going
 *  somewhere. */
const DISTRICT_IMAGES: Record<string, string> = {
  docks: districtDocksImg,
  market: districtMarketImg,
  temple: districtTempleImg,
  ledger_row: districtLedgerImg,
  veil: districtVeilImg,
};

const FIELDS = actionFields<typeof Actions>();

// Heavy side doors load only when opened. The campaign's first paint
// does not carry Creator, shared worlds, or the full Help text.
const CreatorMode = lazy(async () => ({
  default: (await import("./creator")).CreatorMode,
}));
const HelpScreen = lazy(async () => ({
  default: (await import("./help")).HelpScreen,
}));
const MultiplayerMode = lazy(async () => ({
  default: (await import("./multiplayer")).MultiplayerMode,
}));

function ModeLoading({ label }: { label: string }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-10 pb-16" role="status">
      <p className="font-display text-sm font-bold tracking-widest uppercase">{label}</p>
      <p className="mt-2 text-sm text-[var(--dim)]">Opening the door…</p>
    </div>
  );
}

/** The rotating examples live in this small component, so their
 *  seven-second tick re-renders one textarea — never the whole game. */
function FreeformTextarea({
  id,
  run,
  value,
  onChange,
}: {
  id: string;
  run: GameState | null;
  value: string;
  onChange: (value: string) => void;
}) {
  const [exampleIdx, setExampleIdx] = useState(0);
  const examples = useMemo(
    () => (run ? freeformExamples(run) : []),
    [run],
  );
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible")
        setExampleIdx((i) => i + 1);
    }, 7000);
    return () => clearInterval(t);
  }, []);
  return (
    <textarea
      id={id}
      {...FIELDS.resolveFreeform.playerAction}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={4}
      placeholder={
        examples[exampleIdx % Math.max(1, examples.length)] ??
        "I tell Sella, in front of everyone, that…"
      }
      className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px] leading-relaxed"
    />
  );
}

const CHAPTER_IMAGES: Record<number, string> = {
  1: chapter1Img,
  2: chapter2Img,
  3: chapter3Img,
};
const CHAPTER_STARTS = new Set(["arrival", "ledger", "plague_ship"]);

/** The campaign's three independent ledgers (server slots 1, 3, 4 —
 *  slot 2 belongs to Creator Mode free play). A ruthless run in one
 *  ledger never burns another. */
const CAMPAIGN_SLOTS = [1, 3, 4] as const;
const SLOT_LABELS: Record<number, string> = {
  1: "Ledger I",
  3: "Ledger II",
  4: "Ledger III",
};

type FreeformResult = ApiResponse<typeof api, "resolveFreeform">;

interface Outcome {
  text: string;
  changes: AppliedChange[];
  worldNote?: string;
  next: string;
  actionLabel: string;
  event?: boolean;
}

function sceneById(id: string): Scene | undefined {
  return SCENES.find((s) => s.id === id);
}

function bodyText(scene: Scene, state: GameState): string[] {
  return typeof scene.body === "function" ? scene.body(state) : scene.body;
}

function parseSave(raw: string | null, slot?: number): SaveData {
  const healed = healSaveRaw(raw);
  if (healed.codes.length > 0) {
    console.error(`[heal] ${healed.codes.join(",")}`);
  }
  if (!healed.quarantined) return healed.data;
  // The stored record doesn't read. It is quarantined on this
  // device and never overwritten by the empty shape; the device
  // backup, if it reads, stands in its place.
  if (slot !== undefined && raw) {
    try {
      localStorage.setItem(`vesskar_quarantine_${slot}_${Date.now()}`, raw);
      const backup = localStorage.getItem(`vesskar_backup_${slot}`);
      if (backup) {
        const fromBackup = healSaveRaw(backup);
        if (!fromBackup.quarantined) return fromBackup.data;
      }
    } catch { /* storage unavailable — the empty ledger stands */ }
  }
  return healed.data;
}

/** Achievements a run has earned, merged into a ledger's kept list. */
function mergeFeats(existing: string[], runState: GameState): string[] {
  return [...new Set([...existing, ...runEarnedIds(runState)])];
}

/** Portable save codes: a ledger in one copyable string, so a player
 *  can back a run up or carry it to another phone. */
const SAVE_CODE_PREFIX = "VESSKAR-SAVE-1.";

function encodeSaveCode(data: SaveData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return SAVE_CODE_PREFIX + bytesToBase64(bytes);
}

function decodeSaveCode(code: string): SaveData {
  const trimmed = code.trim();
  const b64 = trimmed.startsWith(SAVE_CODE_PREFIX)
    ? trimmed.slice(SAVE_CODE_PREFIX.length)
    : trimmed;
  const bin = atob(b64.replace(/\s+/g, ""));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const json = new TextDecoder().decode(bytes);
  const parsed: unknown = JSON.parse(json);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("That code doesn't hold a ledger.");
  }
  return parseSave(json);
}

const TONE_STYLES: Record<Choice["tone"], string> = {
  kind: "border-[var(--good)]",
  bold: "border-[var(--accent)]",
  ruthless: "border-[var(--danger)]",
  shrewd: "border-[var(--border)]",
};
const TONE_LABELS: Record<Choice["tone"], string> = {
  kind: "Kind",
  bold: "Bold",
  ruthless: "Ruthless",
  shrewd: "Shrewd",
};

function Meter({
  value,
  min,
  max,
  tone,
}: {
  value: number;
  min: number;
  max: number;
  tone: "accent" | "danger" | "good" | "dim";
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const color =
    tone === "danger"
      ? "var(--danger)"
      : tone === "good"
        ? "var(--good)"
        : tone === "accent"
          ? "var(--accent)"
          : "var(--dim)";
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-alt)]"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
    >
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

const StatBlock = memo(function StatBlock({ state }: { state: GameState }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        <div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
              Reputation
            </span>
            <span className="text-sm font-semibold">{state.reputation}</span>
          </div>
          <Meter value={state.reputation} min={0} max={100} tone="accent" />
          <p className="mt-0.5 text-xs text-[var(--dim)]">
            {reputationLabel(state.reputation)}
          </p>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
              Karma
            </span>
            <span className="text-sm font-semibold">
              {state.karma > 0 ? `+${state.karma}` : state.karma}
            </span>
          </div>
          <Meter
            value={state.karma}
            min={-100}
            max={100}
            tone={state.karma < -25 ? "danger" : state.karma > 25 ? "good" : "dim"}
          />
          <p className="mt-0.5 text-xs text-[var(--dim)]">
            {karmaLabel(state.karma)} · ruthless ↔ kind
          </p>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
              Power
            </span>
            <span className="text-sm font-semibold">{effectivePower(state)}</span>
          </div>
          <Meter value={effectivePower(state)} min={0} max={100} tone="accent" />
          <p className="mt-0.5 text-xs text-[var(--dim)]">
            {injuryPowerPenalty(state) > 0
              ? `Grip on the harbor — ${state.power} before your injuries (−${injuryPowerPenalty(state)})`
              : "Grip on the harbor"}
          </p>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
              Wealth
            </span>
            <span className="text-sm font-semibold">{state.wealth}</span>
          </div>
          <Meter value={state.wealth} min={0} max={100} tone="accent" />
          <p className="mt-0.5 text-xs text-[var(--dim)]">The Warden's coffers</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border)] pt-3">
        <div className="flex min-w-40 flex-1 items-center gap-3">
          <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
            Health
          </span>
          <div className="flex-1">
            <Meter
              value={state.health}
              min={0}
              max={100}
              tone={state.health < 30 ? "danger" : state.health < 60 ? "accent" : "good"}
            />
          </div>
          <span className="text-sm font-semibold">
            {state.health} · {healthLabel(state.health)}
          </span>
        </div>
        <p className="text-sm">
          <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
            Gold{" "}
          </span>
          <span className="font-semibold">{state.gold}</span>{" "}
          <span className="text-xs text-[var(--dim)]">coin in hand</span>
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border)] pt-3">
        <p className="text-sm">
          <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
            Day {state.day} ·{" "}
          </span>
          <span className="font-semibold">{PHASE_NAMES[state.phase]}</span>{" "}
          <span className="text-xs text-[var(--dim)]">
            {state.phase >= 2 ? "the Night Market is open" : "the Night Market opens at dusk"}
          </span>{" "}
          <span
            className="text-xs font-semibold text-[var(--accent)]"
            title={weatherDef(state.weather).desc}
          >
            · {weatherDef(state.weather).name} over the harbor
          </span>
        </p>
        <div className="flex min-w-36 flex-1 items-center gap-3">
          <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
            Fatigue
          </span>
          <div className="flex-1">
            <Meter
              value={state.fatigue}
              min={0}
              max={100}
              tone={state.fatigue >= 70 ? "danger" : state.fatigue >= 40 ? "accent" : "good"}
            />
          </div>
          <span className="text-sm font-semibold">
            {state.fatigue >= 70 ? "Exhausted" : state.fatigue >= 40 ? "Tired" : "Rested"}
          </span>
        </div>
        <HungerMeterRow state={state} />
        <div className="flex min-w-36 flex-1 items-center gap-3">
          <span className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
            Wanted
          </span>
          <div className="flex-1">
            <Meter
              value={state.heat}
              min={0}
              max={100}
              tone={state.heat >= 50 ? "danger" : state.heat >= 25 ? "accent" : "dim"}
            />
          </div>
          <span
            className="text-sm font-semibold"
            style={{ color: state.heat >= 50 ? "var(--danger)" : undefined }}
          >
            {wantedTier(effectiveHeat(state)).name}
            {state.heat > 0 ? ` · ${Math.round(state.heat)}` : ""}
          </span>
        </div>
      </div>
      <p className="mt-3 border-t border-[var(--border)] pt-2 text-[13px] leading-relaxed text-[var(--dim)]">
        {state.wardenName ? (
          <>
            Warden <strong className="text-[var(--text)]">{state.wardenName}</strong>
            {displayPast(state) ? ` · ${displayPast(state)!.name}` : ""} ·{" "}
          </>
        ) : (
          ""
        )}
        {(() => {
          const xp = xpToNext(state);
          return (
            <>
              Level <strong className="text-[var(--text)]">{xp.level}</strong> ·{" "}
              {xp.need - xp.into} XP to level {xp.level + 1} ·{" "}
            </>
          );
        })()}
        Standing in {districtById(state.district)?.name ?? "The Dockyards"} ·{" "}
        {state.difficulty === "story"
          ? "Story difficulty"
          : state.difficulty === "hardcore"
            ? "Hardcore — death is final"
            : "Normal difficulty"}
        {state.seed ? (
          <>
            {" "}· Harbor seed{" "}
            <span className="font-semibold text-[var(--text)]">{state.seed}</span>
          </>
        ) : (
          ""
        )}
      </p>
      {(state.injuries.length > 0 || state.buffs.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
          {state.injuries.map((inj) => (
            <span
              key={inj.id}
              className="rounded-full border border-[var(--danger)] px-3 py-1 text-xs font-semibold text-[var(--danger)]"
              title={INJURIES[inj.id]?.desc}
            >
              {INJURIES[inj.id]?.name ?? inj.id} · {inj.daysLeft} day{inj.daysLeft === 1 ? "" : "s"} to mend
            </span>
          ))}
          {state.buffs.map((b) => (
            <span
              key={b.id}
              className="rounded-full border border-[var(--good)] px-3 py-1 text-xs font-semibold text-[var(--good)]"
              title={BUFFS[b.id]?.desc}
            >
              {BUFFS[b.id]?.name ?? b.id} · {b.left} decision{b.left === 1 ? "" : "s"} left
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

const CastPanel = memo(function CastPanel({
  state,
  onToggleAlly,
  onRetaliate,
  full = false,
}: {
  state: GameState;
  onToggleAlly?: (npcId: NpcId) => void;
  onRetaliate?: (npcId: NpcId, mode: "ruin" | "hunt") => void;
  /** Title-screen showcase: every story open. In play, the codex rules. */
  full?: boolean;
}) {
  const [openStory, setOpenStory] = useState<string | null>(null);
  const [castQuery, setCastQuery] = useState("");
  const [castShown, setCastShown] = useState(12);
  const busy = new Set(state.allyMissions.map((m) => m.npcId));
  const filteredCast = useMemo(() => {
    const q = castQuery.trim().toLowerCase();
    return CAST.filter(
      (npc) =>
        (npc.id !== "cassian" || cassianDiscovered(state)) &&
        (q === "" ||
          `${npc.name} ${npc.role} ${npc.personality} ${npc.blurb}`
            .toLowerCase()
            .includes(q)),
    );
  }, [castQuery, state]);
  return (
    <div>
      <label className="sr-only" htmlFor="cast-search">
        Search the cast
      </label>
      <input
        id="cast-search"
        type="search"
        value={castQuery}
        onChange={(e) => { setCastQuery(e.target.value); setCastShown(12); }}
        placeholder="Search the cast — name, role, story…"
        className="mb-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
      />
    <ul className="space-y-4">
      {filteredCast.slice(0, castShown).map((npc) => {
        const v = state.relationships[npc.id] ?? 0;
        const isAlly = state.allies.includes(npc.id);
        const isDead = state.dead.includes(npc.id);
        const death = state.deaths.find((d) => d.npcId === npc.id);
        const eligibility = allyEligibility(state, npc.id);
        const stage = full ? 3 : codexStage(state, npc.id);
        const loyalty = state.loyalty[npc.id];
        const betrayed = hasFlag(state, `betrayed_by_${npc.id}`);
        const avenged = hasFlag(state, `avenged_${npc.id}`);
        return (
          <li key={npc.id} className={`flex gap-3 ${isDead ? "opacity-75" : ""}`}>
            {PORTRAITS[npc.id] ? (
              <img
                loading="lazy"
                decoding="async"
                src={PORTRAITS[npc.id]}
                alt={`Painted portrait of ${npc.name}`}
                className={`h-10 w-10 shrink-0 rounded-full object-cover ${isDead ? "grayscale" : ""}`}
              />
            ) : (
              <div
                className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: isDead ? "#4a4a4a" : npc.color }}
                aria-hidden
              >
                {isDead ? "†" : npc.initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <p className="font-semibold">
                  {npc.name}{" "}
                  <span className="text-xs font-normal text-[var(--dim)]">
                    · {npc.role}
                  </span>
                </p>
                {!isDead && (
                  <p
                    className="text-xs font-semibold"
                    style={{
                      color:
                        v <= -40
                          ? "var(--danger)"
                          : v >= 40
                            ? "var(--good)"
                            : "var(--dim)",
                    }}
                  >
                    {relationshipLabel(v)} ({v > 0 ? `+${v}` : v})
                  </p>
                )}
              </div>
              {isDead ? (
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                  † Dead — day {death?.day ?? "?"}. {death?.cause ?? "Gone."}{" "}
                  The harbor remembers, and so does the codex.
                </p>
              ) : (
                <>
                  {v === STARTING_REGARD[npc.id] && STARTING_REGARD_WHY[npc.id] && (
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)] italic">
                      {STARTING_REGARD_WHY[npc.id]}
                    </p>
                  )}
                  <Meter
                    value={v}
                    min={-100}
                    max={100}
                    tone={v <= -40 ? "danger" : v >= 40 ? "good" : "dim"}
                  />
                  {isAlly && loyalty !== undefined && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
                        Loyalty
                      </span>
                      <div className="flex-1">
                        <Meter
                          value={loyalty}
                          min={0}
                          max={100}
                          tone={loyalty < 30 ? "danger" : loyalty < 55 ? "accent" : "good"}
                        />
                      </div>
                      <span
                        className="text-[11px] font-semibold"
                        style={{
                          color: loyalty < 30 ? "var(--danger)" : "var(--dim)",
                        }}
                      >
                        {loyaltyLabel(loyalty)} ({Math.round(loyalty)})
                      </span>
                    </div>
                  )}
                  <p className="mt-1 text-xs text-[var(--dim)]">
                    <span className="font-display text-[10px] tracking-widest uppercase">
                      {phaseName(state)}:{" "}
                    </span>
                    {npcWhereabouts(npc.id, state.phase)}
                  </p>
                  {state.heat >= 50 && (npc.id === "isolde" || npc.id === "yara") && (
                    <p className="mt-1 text-xs leading-relaxed font-semibold text-[var(--danger)]">
                      {npc.id === "isolde"
                        ? "Your wanted level is a standing item in her morning briefing. She serves the law; the law is currently looking at you."
                        : "She's seen your description in the Watch's book. Whatever she owes you personally, the uniform is winning."}
                    </p>
                  )}
                  {state.heat >= 75 && npc.id === "kasper" && (
                    <p className="mt-1 text-xs leading-relaxed font-semibold text-[var(--danger)]">
                      His stalls shutter when you approach — you're too hot to sell to, and Kasper didn't survive this long by being brave.
                    </p>
                  )}
                </>
              )}
              {npc.villain && !isDead && (
                <p className="font-display mt-1 text-[10px] font-bold tracking-widest text-[var(--danger)] uppercase">
                  {npc.villain === "main"
                    ? "The Creditor — head of the Pale Ledger, the chair your main quest points at. What he is to you is decided by what you do."
                    : "An officer of the Pale Ledger — the debt syndicate. What they are to you is decided by what you do."}
                  {isAlly ? " · bound to your service" : ""}
                </p>
              )}
              {!npc.villain && isAlly && !isDead && (
                <p className="font-display mt-1 text-[10px] font-bold tracking-widest text-[var(--good)] uppercase">
                  Your ally{busy.has(npc.id) ? " · away on an errand" : ""}
                </p>
              )}
              {betrayed && !isDead && (
                <p className="font-display mt-1 text-[10px] font-bold tracking-widest text-[var(--danger)] uppercase">
                  ⚠ Sold you to the Pale Ledger{avenged ? " · answered" : ""}
                </p>
              )}
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                {npc.blurb}
              </p>
              {stage >= 1 ? (
                <p className="mt-1 text-xs leading-relaxed text-[var(--dim)] italic">
                  {npc.personality}
                </p>
              ) : (
                <p className="mt-1 text-xs leading-relaxed text-[var(--dim)] italic">
                  You haven't learned what makes them tick — yet. The codex
                  opens as your dealings with them deepen.
                </p>
              )}
              <div className="mt-1.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="font-display min-h-8 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase"
                  aria-expanded={openStory === npc.id}
                  onClick={() =>
                    setOpenStory((cur) => (cur === npc.id ? null : npc.id))
                  }
                >
                  {openStory === npc.id
                    ? "Hide their story"
                    : isDead
                      ? "Their story — the whole of it"
                      : stage >= 3
                        ? "Their story"
                        : stage === 2
                          ? "Their story — partly known"
                          : "Their story — locked"}
                </button>
                {onToggleAlly &&
                  !isDead &&
                  !isAlly &&
                  eligibility &&
                  state.allies.length < 2 && (
                    <button
                      type="button"
                      className="font-display min-h-8 rounded-lg border border-[var(--accent)] px-2.5 py-1 text-[10px] font-bold tracking-widest uppercase"
                      onClick={() => onToggleAlly(npc.id)}
                    >
                      {eligibility === "friend"
                        ? "Take as ally"
                        : "Bind this foe as ally"}
                    </button>
                  )}
                {onToggleAlly && isAlly && (
                  <button
                    type="button"
                    className="font-display min-h-8 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase"
                    onClick={() => onToggleAlly(npc.id)}
                  >
                    Release ally
                  </button>
                )}
                {onRetaliate && betrayed && !avenged && !isDead && (
                  <>
                    <button
                      type="button"
                      className="font-display min-h-8 rounded-lg border border-[var(--danger)] px-2.5 py-1 text-[10px] font-bold tracking-widest text-[var(--danger)] uppercase"
                      onClick={() => onRetaliate(npc.id, "ruin")}
                    >
                      Retaliate — ruin them
                    </button>
                    <button
                      type="button"
                      className="font-display min-h-8 rounded-lg bg-[var(--danger)] px-2.5 py-1 text-[10px] font-bold tracking-widest text-white uppercase"
                      onClick={() => onRetaliate(npc.id, "hunt")}
                    >
                      Retaliate — hunt them down
                    </button>
                  </>
                )}
              </div>
              {openStory === npc.id &&
                (stage >= 2 ? (
                  <p className="mt-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed">
                    {codexBackstory(npc, stage as 0 | 1 | 2 | 3)}
                    {stage === 2 && (
                      <span className="mt-1 block text-xs text-[var(--dim)] italic">
                        …there is more to them than this. Deepen the bond — or
                        the feud — and the codex will open the rest.
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="mt-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed text-[var(--dim)]">
                    Their story is still locked. Let your dealings with them
                    deepen — trust earned, hatred earned, an alliance sworn —
                    and the codex opens a page at a time.
                  </p>
                ))}
            </div>
          </li>
        );
      })}
    </ul>
      {filteredCast.length > castShown && (
        <button
          type="button"
          onClick={() => setCastShown((n) => n + 12)}
          className="font-display mt-3 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase"
        >
          Show more souls
        </button>
      )}
    </div>
  );
});

function CityPanel({ state }: { state: GameState }) {
  const locations = locationStatuses(state);
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {(Object.keys(FACTION_NAMES) as FactionId[]).map((f) => (
          <div key={f} className="flex items-center gap-3">
            <span className="w-32 shrink-0 text-sm">{FACTION_NAMES[f]}</span>
            <div className="flex-1">
              <Meter value={state.factions[f]} min={0} max={100} tone="accent" />
            </div>
            <span className="w-8 text-right text-sm font-semibold">
              {state.factions[f]}
            </span>
          </div>
        ))}
      </div>
      <ul className="space-y-1.5">
        {factionPerks(state).map((p) => (
          <li key={p.name} className="text-xs leading-relaxed text-[var(--dim)]">
            <strong className="text-[var(--text)]">{p.name}:</strong> {p.text}
          </li>
        ))}
      </ul>
      <p className="text-xs leading-relaxed text-[var(--dim)] italic">
        Houses keep rivals: rise fast with one and its enemies cool on you —
        the Guild against the crews, the Watch and the Temple against the
        Ledger.
      </p>
      <ul className="space-y-2">
        {locations.map((loc) => (
          <li
            key={loc.name}
            className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
          >
            <p className="font-display text-[11px] tracking-widest uppercase">
              {loc.name}
            </p>
            <p className="mt-0.5 text-sm leading-relaxed">{loc.status}</p>
          </li>
        ))}
      </ul>
      {state.worldNotes.length > 0 && (
        <div>
          <p className="font-display mb-1 text-[11px] tracking-widest text-[var(--dim)] uppercase">
            Word around the harbor
          </p>
          <ul className="space-y-1">
            {state.worldNotes.slice(0, 4).map((note, i) => (
              <li key={i} className="text-sm text-[var(--dim)] italic">
                “{note}”
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Round twenty-four: hold-to-confirm — for irreversible deeds when
 *  the player has switched the setting on. Press and hold for about
 *  a second; releasing early cancels. Keyboard: focus and hold
 *  Enter/Space the same way. */
function HoldButton({
  label,
  holdLabel,
  onConfirm,
  className,
}: {
  label: string;
  holdLabel: string;
  onConfirm: () => void;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const begin = () => {
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, 900);
  };
  const cancel = () => {
    setHolding(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      className={className}
      aria-label={`${label} — press and hold to confirm`}
      onPointerDown={begin}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) begin();
      }}
      onKeyUp={cancel}
      onBlur={cancel}
    >
      {holding ? holdLabel : label}
    </button>
  );
}

function Panel({
  title,
  children,
  defaultOpen = false,
  when = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  /** Round thirty-five: sub-shelf gating — off-shelf panels render nothing. */
  when?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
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

/** The plain stat chips — coin, karma, health, wounds — that ride
 *  beside the reaction list in outcomes and panel results alike. */
function StatChips({ changes }: { changes: AppliedChange[] }) {
  if (changes.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-2" aria-label="What changed">
      {changes.map((c, i) => (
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
  );
}

/** The shareable record of a finished run: one clean card with the
 *  Warden's name, road, and ending — made to be screenshotted and sent.
 *  It says what happened. It never says how any door was unlocked. */
function EndingCard({
  state,
  endingTitle,
  epithet,
  secret = false,
}: {
  state: GameState;
  endingTitle: string;
  epithet: string;
  secret?: boolean;
}) {
  const cls = displayClass(state);
  const past = displayPast(state);
  const alive = CAST.filter((c) => !state.dead.includes(c.id));
  const closestAlly =
    state.allies
      .map((id) => CAST.find((c) => c.id === id))
      .filter((c) => c !== undefined)
      .sort(
        (a, b) =>
          (state.relationships[b.id] ?? 0) - (state.relationships[a.id] ?? 0),
      )[0] ??
    alive.reduce<(typeof CAST)[number] | null>(
      (best, c) =>
        (state.relationships[c.id] ?? 0) >
        (best ? (state.relationships[best.id] ?? 0) : -Infinity)
          ? c
          : best,
      null,
    );
  const betrayers = state.flags
    .filter((f) => f.startsWith("betrayed_by_"))
    .map((f) => CAST.find((c) => c.id === f.replace("betrayed_by_", ""))?.name)
    .filter((n) => n !== undefined);
  return (
    <section
      aria-label="The record of this run"
      className="rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-5"
    >
      <p className="font-display text-center text-[10px] tracking-[0.35em] text-[var(--dim)] uppercase">
        Consequences · The Port City of Vesskar
      </p>
      <h2 className="font-display mt-3 text-center text-2xl font-bold sm:text-3xl">
        {state.r33?.hell.ghost ? "Ghost " : ""}
        {state.wardenName || "The Unnamed Warden"}
      </h2>
      {state.titleId && titleById(state.titleId) && (
        <p className="font-display mt-0.5 text-center text-sm tracking-widest text-[var(--accent)] uppercase">
          {titleById(state.titleId)!.style}
        </p>
      )}
      <p className="mt-1 text-center text-sm text-[var(--dim)]">
        {cls ? `${cls.name} — ${cls.epithet}` : "A Warden without a past life"}
        {past ? ` · once ${past.name.toLowerCase()}` : ""}
      </p>
      <div className="mx-auto mt-4 max-w-md border-y border-[var(--border)] py-3 text-center">
        <p className="font-display text-lg font-bold">{endingTitle}</p>
        <p className="text-sm text-[var(--accent)] italic">{epithet}</p>
      </div>
      <dl className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Days survived</dt>
          <dd className="font-semibold">{state.day}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Decisions</dt>
          <dd className="font-semibold">{state.decisions}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Difficulty</dt>
          <dd className="font-semibold capitalize">{state.difficulty}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Remembered as</dt>
          <dd className="font-semibold">
            {karmaLabel(state.karma)} · {reputationLabel(state.reputation)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Gold earned / spent</dt>
          <dd className="font-semibold">
            {state.stats.goldEarned} / {state.stats.goldSpent}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Helped / harmed</dt>
          <dd className="font-semibold">
            {state.stats.helped} / {state.stats.harmed}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Tasks kept / lost</dt>
          <dd className="font-semibold">
            {Object.values(state.quests).filter((q) => q === "done").length} /{" "}
            {Object.values(state.quests).filter((q) => q === "failed").length}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">Betrayals suffered</dt>
          <dd className="font-semibold">{state.stats.betrayals}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[var(--dim)]">The rival you made</dt>
          <dd className="font-semibold">
            {RIVAL.name} · influence {Math.round(state.rivalPower)}
          </dd>
        </div>
        {state.crewName && (
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--dim)]">Crew</dt>
            <dd className="font-semibold">
              <span
                aria-hidden
                className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--border)] align-middle text-[11px]"
                style={{
                  background: `linear-gradient(135deg, ${state.r12.groupColor} 0 55%, ${state.r12.groupColor2} 55% 100%)`,
                  color: "#f6efdd",
                  textShadow: "0 1px 2px rgba(0,0,0,0.7)",
                }}
              >
                {markById(state.r12.groupMark).glyph}
              </span>
              {state.crewName} ·{" "}
              {crewStanding({
                avgKarma: state.karma,
                avgReputation: state.reputation,
                deaths: state.deaths.length,
                maxHeat: state.heat,
              }).label}
              {state.r12.groupMotto ? (
                <span className="block text-[12px] font-normal text-[var(--dim)] italic">
                  “{state.r12.groupMotto}”
                </span>
              ) : null}
            </dd>
          </div>
        )}
        {state.record.length > 0 && (
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--dim)]">Criminal record</dt>
            <dd className="font-semibold">
              {state.record.length} {state.record.length === 1 ? "trial" : "trials"} stood
            </dd>
          </div>
        )}
      </dl>
      <div className="mx-auto mt-4 max-w-md space-y-1.5 text-sm leading-relaxed">
        <p>
          <span className="text-[var(--dim)]">Closest ally: </span>
          {closestAlly
            ? `${closestAlly.name} (${relationshipLabel(state.relationships[closestAlly.id] ?? 0)})`
            : "No one. The harbor kept its distance, or the Warden kept theirs."}
        </p>
        <p>
          <span className="text-[var(--dim)]">The fallen: </span>
          {state.deaths.length > 0
            ? state.deaths
                .map(
                  (d) =>
                    `${CAST.find((c) => c.id === d.npcId)?.name ?? d.npcId} (day ${d.day})`,
                )
                .join(" · ")
            : "No one died on this Warden's watch."}
        </p>
        <p>
          <span className="text-[var(--dim)]">Betrayals: </span>
          {betrayers.length > 0
            ? `Sold to the Pale Ledger by ${betrayers.join(", ")}.`
            : "No one sold this Warden. That, too, is a record."}
        </p>
        <p>
          <span className="text-[var(--dim)]">Rank & crew: </span>
          {rankOf(state).name}
          {state.clan.length > 0
            ? ` · ${state.clan.length} clan sworn`
            : " · no clan sworn"}
          {state.warsWon + state.warsLost > 0
            ? ` · wars ${state.warsWon} won, ${state.warsLost} lost`
            : ""}
          {state.control.length > 0
            ? ` · turf held: ${state.control.join(", ")}`
            : ""}
          {rankOf(state).level >= 5
            ? " · The harbor's last word on this Warden is the one it uses for its own: Boss."
            : ""}
        </p>
        {state.partnerId && (
          <p>
            <span className="text-[var(--dim)]">The life shared: </span>
            {state.partnerName}
            {state.married ? ", married before the bell" : ""}
            {state.children.length > 0
              ? ` · ${state.children.filter((c) => c.alive).length} living ${state.children.filter((c) => c.alive).length === 1 ? "child" : "children"}${state.children.reduce((n, c) => n + c.childrenCount, 0) > 0 ? `, ${state.children.reduce((n, c) => n + c.childrenCount, 0)} grandchildren` : ""} · generation ${state.generation} of the line`
              : " · no children"}
          </p>
        )}
        {state.businesses.length > 0 && (
          <p>
            <span className="text-[var(--dim)]">Concerns held: </span>
            {state.businesses
              .map((b) => `${b.name} (worth ${businessValue(b)}g)`)
              .join(" · ")}
          </p>
        )}
        <p>
          <span className="text-[var(--dim)]">The road & the chair: </span>
          {state.path
            ? `Walked the ${state.path === "good" ? "good" : "left-hand"} road`
            : "No road declared"}
          {" · "}
          {currentVillain(state).holder === "warden"
            ? "died — or ended — holding the Creditor's chair itself"
            : `the villain's chair passed through ${state.villainReigns.length} reign(s)`}
          {" · "}
          the harbor calls this Warden: {worldStanding(state).label}
        </p>
        <p>
          <span className="text-[var(--dim)]">Small details noticed: </span>
          {state.detailsFound.length} of {DETAILS.length} — the harbor keeps
          the rest of its secrets.
        </p>
      </div>
      {secret && (
        <p className="mt-4 text-center text-xs text-[var(--dim)] italic">
          Some endings are found, not explained. This card keeps the secret.
        </p>
      )}
      <p className="font-display mt-4 text-center text-[10px] tracking-[0.25em] text-[var(--dim)] uppercase">
        Screenshot this card — it's the record of the run
      </p>
    </section>
  );
}

/** The rival, made visible: her climb against yours, and the story
 *  she's selling the harbor about you. */
type PanelResult = { state: GameState; note: string };

/** Round seven — hearth and line: partnership, marriage, children
 *  named and raised, and the slow arithmetic of what they become. */
function FamilyPanel({
  state,
  act,
  actState,
}: {
  state: GameState;
  act: (r: PanelResult) => void;
  actState: (s: GameState) => void;
}) {
  const [childNames, setChildNames] = useState<Record<string, string>>({});
  const [familyNameDraft, setFamilyNameDraft] = useState("");
  const options = partnerOptions(state);
  const unnamed = state.children.filter((c) => c.alive && !c.name.trim());
  return (
    <div>
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        A Warden's life is not only the seal. Who you share it with, the
        children you name and raise — the harbor remembers all of it, and
        so, eventually, do they. Generation {state.generation} of the line
        {state.heirOf ? ` — this Warden succeeded ${state.heirOf}` : ""}.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="text-[13px] font-semibold" htmlFor="family-name-input">
          The family name
        </label>
        <input
          id="family-name-input"
          type="text"
          maxLength={32}
          placeholder={state.familyName || "Name the line…"}
          value={familyNameDraft}
          onChange={(e) => setFamilyNameDraft(e.target.value)}
          className="min-h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={() => {
            if (familyNameDraft.trim()) actState(setFamilyName(state, familyNameDraft));
          }}
          className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
        >
          Set the name
        </button>
        {state.familyName && (
          <span className="text-[13px] text-[var(--dim)]">
            The line is the house of {state.familyName}. Children keep it — or change it when they marry, their choice, the harbor way.
          </span>
        )}
      </div>

      {state.partnerId ? (
        <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3">
          <p className="text-[15px] font-semibold">
            {state.partnerName}
            <span className="ml-2 text-[13px] font-normal text-[var(--dim)]">
              {state.married ? "married before the bell" : "sharing your life"} · since day {state.partnerDay}
            </span>
          </p>
          {state.partnerStrayed && (
            <div className="mt-3 rounded-lg border-2 border-[var(--danger)] bg-[var(--surface)] p-3">
              <p className="text-sm leading-relaxed font-semibold">
                The house knows. {state.partnerName} has been unfaithful —
                the harbor knows, which means everyone knows, which means
                you govern this the way you govern everything: in the
                open, once, and permanently.
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                Three doors, the harbor way. Forgiveness is a debt
                restructured — everything continues, nothing at the old
                rate. Ending it divides the house and starts whatever
                comes next. The name is a tool: it can cut the giver, the
                carrier, or the hearer — and one name, if it is the name
                you half-suspect, means the straying was arranged, which
                is a different crime entirely.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => act(confrontPartner(state, "name"))}
                  className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
                >
                  Demand the name first
                </button>
                <button
                  type="button"
                  onClick={() => act(confrontPartner(state, "forgive"))}
                  className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
                >
                  Forgive — and keep the house
                </button>
                <button
                  type="button"
                  onClick={() => act(confrontPartner(state, "end"))}
                  className="font-display min-h-10 rounded-lg bg-[var(--danger)] px-4 py-2 text-[11px] font-bold tracking-widest text-white uppercase"
                >
                  End it — divide the house
                </button>
              </div>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {!state.married && (
              <button
                type="button"
                onClick={() => act(wedPartner(state))}
                className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
              >
                Marry before the bell — 15 gold
              </button>
            )}
            {!state.expecting ? (
              <button
                type="button"
                onClick={() => act(startFamily(state))}
                className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
              >
                Speak of a child
              </button>
            ) : (
              <span className="text-[13px] leading-relaxed text-[var(--dim)]">
                A child is on the way — the harbor counts roughly three days, the way this story tells time. What follows happens off the page; what it makes of all of you is the game.
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
            Share the Warden's life?
          </h3>
          <ul className="mt-2 space-y-2">
            {options.map((o) => (
              <li key={o.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-[15px] font-semibold">
                  {o.name} <span className="text-[13px] font-normal text-[var(--dim)]">— {o.role}</span>
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{o.blurb}</p>
                <p className="mt-1 text-[13px] leading-relaxed">{o.reason}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {o.eligible && (
                    <button
                      type="button"
                      onClick={() => act(beginPartnership(state, o.id))}
                      className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
                    >
                      Take up together
                    </button>
                  )}
                  {o.id.startsWith("gen:") && !o.eligible && (
                    // Round twenty-two: the button now shows its own
                    // progress — an evening spent today says so, and
                    // the second evening is named as the second.
                    (state.familyActs[`court_${o.id}`] ?? 0) >= state.day ? (
                      <button
                        type="button"
                        disabled
                        className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-50"
                      >
                        Evening spent — another day, another evening
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => act(courtGenPartner(state, o.id))}
                        className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
                      >
                        {hasFlag(state, `courted_${o.id}_1`)
                          ? "Spend another evening with them"
                          : "Spend time with them"}
                      </button>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {unnamed.length > 0 && (
        <div className="mt-4 rounded-lg border-2 border-[var(--accent)] p-3">
          <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
            A child waits for a name
          </h3>
          {unnamed.map((c) => (
            <div key={c.id} className="mt-2 flex flex-wrap items-center gap-2">
              <input
                type="text"
                maxLength={40}
                aria-label="Name your child"
                placeholder="Name your child…"
                value={childNames[c.id] ?? ""}
                onChange={(e) => setChildNames((m) => ({ ...m, [c.id]: e.target.value }))}
                className="min-h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => act(nameChild(state, c.id, childNames[c.id] ?? ""))}
                className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
              >
                Give the name
              </button>
            </div>
          ))}
          <p className="mt-1 text-[13px] text-[var(--dim)]">
            Already showing: {unnamed.map((c) => c.traits.join(", ")).join(" · ")} — a mix of both parents, and something entirely their own.
          </p>
        </div>
      )}

      {state.children.length > 0 && (
        <ul className="mt-4 space-y-2">
          {state.children.map((c) => {
            const age = childAge(state, c);
            return (
              <li key={c.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-[15px] font-semibold">
                  {c.name || "(unnamed)"}
                  {c.surname ? ` ${c.surname}` : ""}
                  <span className="ml-2 text-[13px] font-normal text-[var(--dim)]">
                    {c.alive
                      ? `${ageStage(age)}, ${age} — child of you and ${state.partnerName || "your partner"}${c.adopted ? " · came to the line through the foundling door, and wholly of it" : ""}`
                      : "† gone, and remembered"}
                  </span>
                </p>
                {c.alive && (
                  <>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                      Made of: {c.traits.join(", ")}. Regard for you: {Math.round(c.regard)} · Loyalty: {Math.round(c.loyalty)}
                      {c.turned === "protector" && " · Your sworn protector — they have decided what you are to them."}
                      {c.turned === "grudge" && " · Estranged, and hardening. The harbor calls children raised wrong 'weather'. Watch the sky."}
                      {c.turned === "settled" && !c.movedOut && " · Grown, and entirely content to live in your house forever."}
                      {c.movedOut && ` · Living their own life: ${c.occupation || "making their way"}.`}
                      {c.partnerName && ` Married to ${c.partnerName}.`}
                      {c.childrenCount > 0 && ` ${c.childrenCount} ${c.childrenCount === 1 ? "child" : "children"} of their own — your grandchildren.`}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {PARENTING_ACTS.filter((a) => age >= a.minAge && age <= a.maxAge).map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          title={a.detail}
                          onClick={() => act(doParenting(state, a.id, c.id))}
                          className="font-display min-h-10 rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-bold tracking-widest uppercase"
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-[13px] leading-relaxed text-[var(--dim)]">
        Children age on the harbor's clock, learn from what they witness,
        and become themselves — protectors, strangers, tenants for life,
        or worse. The full family tree — yours and the harbor's own
        families — is kept in the Codex.
      </p>
    </div>
  );
}

/** Round seven — the proprietor's ledger: concerns that earn at dawn,
 *  draw faction weather, and pass to heirs like everything else. */
function BusinessPanel({
  state,
  act,
  actState,
}: {
  state: GameState;
  act: (r: PanelResult) => void;
  actState: (s: GameState) => void;
}) {
  const [trade, setTrade] = useState(TRADES[0]!.id);
  const [district, setDistrict] = useState("docks");
  const [bizName, setBizName] = useState("");
  const tradeDef = tradeById(trade);
  return (
    <div>
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        Coin can sit in a strongbox, or it can work. A concern earns — or
        bleeds — at every dawn: premises, hands, pricing, quality, and
        the factions' weather. Found up to three; sell when the
        arithmetic says so; your children inherit what you don't.
      </p>
      {state.businesses.map((b) => (
        <div key={b.id} className="mt-3 rounded-lg border border-[var(--border)] p-3">
          <p className="text-[15px] font-semibold">
            {b.name}
            <span className="ml-2 text-[13px] font-normal text-[var(--dim)]">
              {tradeById(b.trade)?.name} · {districtById(b.district)?.name ?? b.district} · level {b.level} · name in the streets {Math.round(b.reputation)}
              {b.leanDays > 0 ? ` · ${b.leanDays} lean dawn${b.leanDays > 1 ? "s" : ""} running` : ""}
            </span>
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--dim)]">
            Staff: {b.staff.length ? b.staff.map((w) => (CAST.find((c) => c.id === w)?.name ?? w.replace(/^gen:/, ""))).join(", ") : "nobody — a concern without hands earns like it"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold tracking-wide uppercase">Prices</span>
            {(["low", "fair", "high"] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={b.price === p}
                onClick={() => actState(setBusinessHand(state, b.id, { price: p }))}
                className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase ${b.price === p ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
              >
                {p}
              </button>
            ))}
            <span className="ml-2 text-[12px] font-semibold tracking-wide uppercase">Goods</span>
            {(["rough", "honest", "fine"] as const).map((q) => (
              <button
                key={q}
                type="button"
                aria-pressed={b.quality === q}
                onClick={() => actState(setBusinessHand(state, b.id, { quality: q }))}
                className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase ${b.quality === q ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
              >
                {q}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {b.level < 3 && (
              <button
                type="button"
                onClick={() => act(expandBusiness(state, b.id))}
                className="font-display min-h-10 rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-bold tracking-widest uppercase"
              >
                Expand — {60 * b.level} gold
              </button>
            )}
            <button
              type="button"
              onClick={() => act(sellBusiness(state, b.id))}
              className="font-display min-h-10 rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-bold tracking-widest uppercase"
            >
              Sell — {businessValue(b)} gold
            </button>
            {b.staff.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => actState(fireStaff(state, b.id, w))}
                className="font-display min-h-10 rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-bold tracking-widest uppercase"
              >
                Let go: {CAST.find((c) => c.id === w)?.name.split(" ")[0] ?? w.replace(/^gen:/, "").split(" ")[0]}
              </button>
            ))}
          </div>
          {b.staff.length < 3 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {CAST.filter(
                (c) =>
                  !state.dead.includes(c.id) &&
                  (c.id !== "cassian" || cassianDiscovered(state)) &&
                  (state.relationships[c.id] ?? 0) >= 20 &&
                  !state.businesses.some((x) => x.staff.includes(c.id)),
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => act(hireStaff(state, b.id, c.id))}
                  className="font-display min-h-10 rounded-lg border border-dashed border-[var(--border)] px-3 py-2 text-[11px] font-bold tracking-widest uppercase"
                >
                  Hire {c.name.split(" ")[0]}
                </button>
              ))}
              {GEN_HANDS.filter((h) => !state.businesses.some((x) => x.staff.includes(h))).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => act(hireStaff(state, b.id, h))}
                  className="font-display min-h-10 rounded-lg border border-dashed border-[var(--border)] px-3 py-2 text-[11px] font-bold tracking-widest uppercase"
                >
                  Hire {h.replace(/^gen:/, "")} — 10 gold
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {state.businesses.length < 3 && (
        <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3">
          <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
            Found a concern — you hold {state.gold} gold
          </h3>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Choose a trade">
            {TRADES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={trade === t.id}
                onClick={() => setTrade(t.id)}
                className={`font-display min-h-10 rounded-lg px-3 py-2 text-[11px] font-bold tracking-widest uppercase ${trade === t.id ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
              >
                {t.name} — {t.cost}g
              </button>
            ))}
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{tradeDef?.blurb}</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Choose a district">
            {DISTRICTS.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-pressed={district === d.id}
                onClick={() => setDistrict(d.id)}
                className={`font-display min-h-10 rounded-lg px-3 py-2 text-[11px] font-bold tracking-widest uppercase ${district === d.id ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
              >
                {d.name}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="text"
              maxLength={40}
              aria-label="Name the business"
              placeholder={`Name it — or take "The Warden's ${tradeDef?.name ?? "Concern"}"`}
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              className="min-h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => act(foundBusiness(state, trade, district, bizName))}
              className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
            >
              Found it — {tradeDef?.cost ?? 0} gold
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Round seven — the deep game: the road you walk, the villain's
 *  chair and its successions, what the harbor finally calls you, and
 *  the quiet man underneath it all. */
function DeepGamePanel({
  state,
  act,
}: {
  state: GameState;
  act: (r: PanelResult) => void;
}) {
  const villain = currentVillain(state);
  const standing = worldStanding(state);
  const seatOpen = state.flags.includes("villain_seat_open");
  return (
    <div>
      <p className="text-sm leading-relaxed">
        <strong>What the harbor calls you:</strong> {standing.label}.{" "}
        <span className="text-[var(--dim)]">{standing.text}</span>
      </p>
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
          The road — good, evil, and the middle of the river
        </h3>
        <p className="mt-1 text-sm leading-relaxed">
          {state.path
            ? `You walk the ${state.path === "good" ? "good" : state.path === "evil" ? "left-hand" : "neutral"} road — ${state.pathDay ? `declared on day ${state.pathDay}` : "named by your deeds"}. The harbor holds you to it.`
            : "No road declared — yet. Deeds declare for you eventually: mercy enough and the harbor names you good; cruelty enough and it names you the other thing; a long, even balance and it names you its broker. In shared worlds, the good and evil roads are opposing duties, with bounties on the other side's heads — neutrals collect no bounty and pay none."}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => act(declarePath(state, "good"))}
            className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
          >
            Declare for the good
          </button>
          <button
            type="button"
            onClick={() => act(declarePath(state, "neutral"))}
            className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
          >
            Walk the middle of the river
          </button>
          <button
            type="button"
            onClick={() => act(declarePath(state, "evil"))}
            className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
          >
            Walk the left-hand road
          </button>
        </div>
      </div>
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
          The Creditor's chair — who the harbor's villain is
        </h3>
        {seatOpen ? (
          <>
            <p className="mt-1 text-sm leading-relaxed">
              The chair stands empty, and you killed its last holder. Every
              debtor in Vesskar is watching to see what the Warden does
              with a vacancy like that. Sit in it, and the Pale Ledger is
              yours — its book, its clerks, its fear. Leave it, and the
              Ledger's strongest hand takes it by morning.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => act(claimVillainSeat(state))}
                className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
              >
                Take the Creditor's chair
              </button>
              <button
                type="button"
                onClick={() => act(refuseVillainSeat(state))}
                className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
              >
                Leave the chair empty
              </button>
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm leading-relaxed">
            {villain.holder === "warden"
              ? "You sit in it. The Pale Ledger answers to the Warden now — the harbor's villain and its judge in one chair, and everyone repricing everything accordingly."
              : villain.holder
                ? `${villain.name} — ${villain.title}. The chair outlives its holders: kill them, and a killer skilled enough takes the role and reshapes it; kill them clumsily, and the Ledger simply promotes its strongest hand.`
                : "Empty — and the harbor trusts an empty chair even less than a filled one."}
          </p>
        )}
        {state.villainReigns.length > 0 && (
          <ul className="mt-2 space-y-1">
            {state.villainReigns.map((r, i) => (
              <li key={i} className="text-[13px] leading-relaxed text-[var(--dim)]">
                <strong className="text-[var(--text)]">{r.name}</strong> — {r.title} · day {r.fromDay}
                {r.toDay ? ` to day ${r.toDay}` : " — reigning"}. {r.how}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
          The quiet man
        </h3>
        {cassianDiscovered(state) ? (
          <p className="mt-1 text-sm leading-relaxed">
            Cassian Wren is neither friend nor foe, and the Ledger fears him
            for reasons it won't say. He manipulates the harbor — its people,
            its villains, its Wardens — toward goals no one has heard him
            state, which are said to be darker than the Creditor's ever were.
            The villain does not know he is being played. Most days, neither
            does anyone else.
            {state.cassianDeals > 0
              ? ` You have taken ${state.cassianDeals} of his favors. He keeps count too. His full story, such as anyone may know it, is in the Codex — in stages, like everything true about him.`
              : " You have taken none of his favors. Yet. His story, in stages, is in the Codex."}
          </p>
        ) : (
          <p className="mt-1 text-sm leading-relaxed">
            There is a quiet man in this harbor. He takes tea with the
            powerful and the ruined alike, is owed favors in every district,
            and is named in no book anyone has shown you — not in this one,
            because this book only keeps what has been proven, and nothing
            about him has been. Yet. The Ledger fears him for reasons it
            won't say; the villain does not know he is being played; most
            days, neither does anyone else. Who he is, and what he wants,
            is a question the facts — and only the facts — can answer.
            {state.cassianDeals > 0
              ? ` You have taken ${state.cassianDeals} of his favors. He keeps count too.`
              : ""}
          </p>
        )}
      </div>
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">
          The shadow file — the second story ({state.shadow.clues.length} fact{state.shadow.clues.length === 1 ? "" : "s"} gathered)
        </h3>
        <p className="mt-1 text-sm leading-relaxed">
          Beneath the villain's story runs another: someone is pulling the
          Creditor's strings, and the Creditor doesn't know. Facts surface
          as you live — in the harbor's paper, in its archives, in what
          kin hand to kin. Every fact here is real history, with dates and
          paper behind it, and every fact agrees with the others. Whether
          the quiet man is manipulating <em>you</em> is a question only
          the facts can answer. He would prefer you asked him.
        </p>
        {state.shadow.clues.length === 0 ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
            No facts gathered yet. They come to Wardens who take his
            favors and then check the pattern, who read the Crier's
            history columns, and who find their kin. Rumors are wind.
            Paper is evidence.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {state.shadow.clues.map((id) => {
              const clue = clueById(id);
              if (!clue) return null;
              return (
                <li key={id} className="rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                  <p className="text-sm font-semibold">{quietRedact(clue.title, state)}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{quietRedact(clue.text, state)}</p>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={state.shadow.confronted}
            onClick={() => act(confrontCassian(state))}
            className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
          >
            {state.shadow.confronted ? "The confrontation is behind you" : "Name it to his face"}
          </button>
          <span className="text-xs leading-relaxed text-[var(--dim)]">
            {state.shadow.confronted
              ? "Whatever it settled, it settled. The harbor keeps the result; so does he."
              : state.shadow.clues.length >= 8 && state.shadow.clues.includes("true_name")
                ? "You hold his true name and the paper that binds it. This can be won."
                : state.shadow.clues.length >= 5
                  ? "Five facts will make him listen. It takes eight — and his true name — to make him leave."
                  : "Five facts before he'll even listen. Fewer, and the weather closes over you."}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Round eight's living world, in panels: the Crier's news, the bank,
 *  undertakings honest and otherwise, dead men's schemes and live
 *  contracts, gifts, and the kin the harbor kept from you. */
function Round8Panels({
  state,
  act,
  section = "all",
}: {
  state: GameState;
  act: (r: PanelResult) => void;
  /** Round thirty-four: the Harbor Press lives on the News tab.
   *  "press" renders only the press; "rest" renders everything
   *  but the press; "all" is the round-eight shelf whole. */
  section?: "all" | "press" | "rest" | "bank" | "undertakings" | "schemes";
}) {
  const [bankAmt, setBankAmt] = useState("25");
  const [hitTarget, setHitTarget] = useState<string>("");
  const [contExecutor, setContExecutor] = useState<string>("");
  const [contKind, setContKind] = useState<"killer" | "evidence" | "bounty">("evidence");
  const [contSuspect, setContSuspect] = useState<string>("whoever");
  const [heistCrewPick, setHeistCrewPick] = useState<string[]>([]);
  const [giftItem, setGiftItem] = useState<Record<string, string>>({});
  const trend = trendingTopic(state);
  const bankAmount = Math.max(0, Math.floor(Number(bankAmt) || 0));
  const livingCast = CAST.filter((c) => !state.dead.includes(c.id));
  const ownContingency = state.contingencies.find((c) => c.owner === "warden" && !c.fired);
  const itemIds = Object.keys(state.inventory).filter((id) => (state.inventory[id] ?? 0) > 0);
  // Round thirty-five: the wider-city shelf shows one domain at a
  // time — the bank, the undertakings, or the schemes & kin.
  const showPress = section === "all" || section === "press";
  const showBank = section === "all" || section === "rest" || section === "bank";
  const showUndertakings = section === "all" || section === "rest" || section === "undertakings";
  const showSchemes = section === "all" || section === "rest" || section === "schemes";
  return (
    <>
      {showPress && (
      <Panel title="The Harbor Press — the Crier & the Gazette">
        <p className="mb-2 text-sm leading-relaxed text-[var(--dim)]">
          Two papers print Vesskar now: the independent Crier and the
          government's Gazette, covering the same deeds in different
          grammar. Every item carries its reporter's byline and its
          certainty — verified ink, a report, or a rumor printed as a
          rumor — and stories develop across days and are corrected
          in the open when the first ink was wrong. The slant moves
          the harbor: reputations, and the fear under them, rise and
          cool on ink.
          {trend
            ? ` Trending now: ${trend.label} (${trend.count} items, ${trend.tone === "plain" ? "evenly covered" : trend.tone === "for" ? "kindly covered" : "hostile coverage"}).`
            : " No subject is trending; the harbor is between obsessions."}
        </p>
        {state.news.length === 0 ? (
          <p className="text-sm leading-relaxed">
            Nothing in the feed yet. Live a little — the Crier prints
            deeds, not intentions, and its first edition of your
            Wardenship is being composed by your choices.
          </p>
        ) : (
          <ul className="space-y-3">
            {[...state.news].slice(-8).reverse().map((n, i) => (
              <li
                key={`${n.day}-${i}`}
                className={
                  n.special
                    ? "rounded-lg border border-[var(--accent)] px-3 py-2"
                    : n.tier === "rumor"
                      ? "border-b border-dashed border-[var(--border)] pb-2 last:border-0"
                      : "border-b border-[var(--border)] pb-2 last:border-0"
                }
              >
                <p className="text-sm font-semibold">
                  {n.headline}{" "}
                  <span className="text-xs font-normal text-[var(--dim)]">
                    · day {n.day}
                    {n.slant === "for" ? " · the kind ink" : n.slant === "against" ? " · the hostile ink" : ""}
                    {n.outlet === "gazette" ? " · the Gazette" : n.outlet === "crier" ? " · the Crier" : ""}
                    {n.tier === "rumor" ? " · RUMOR — unverified" : n.tier === "verified" ? " · verified" : ""}
                    {n.correctionOf ? ` · corrects: ${n.correctionOf}` : ""}
                  </span>
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{n.body}</p>
                {n.byline ? (
                  <p className="mt-0.5 text-xs italic text-[var(--dim)]">— {n.byline}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      )}
      {(showBank || showUndertakings || showSchemes) && (
      <>

      <Panel title="The Counting-House Bank — savings, loans, memory" when={showBank}>
        <p className="mb-2 text-sm leading-relaxed">
          In the vault: <strong>{state.bank.savings} gold</strong> — safe
          from muggers, raiders, and your own worst nights, earning a
          percent a dawn.
          {state.bank.loan > 0
            ? ` On the books against you: a loan of ${state.bank.loan} gold${state.bank.loanDueDay > 0 ? `, due day ${state.bank.loanDueDay}` : ""}, growing at three percent a dawn.`
            : " No loan stands against your name."}
          {state.bank.defaulted
            ? " A default is on your record — the bank's memory is the longest in Vesskar, and judges may read it."
            : ""}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[13px] font-semibold" htmlFor="bank-amount">
            Amount
          </label>
          <input
            id="bank-amount"
            type="number"
            min={0}
            max={100000}
            value={bankAmt}
            onChange={(e) => setBankAmt(e.target.value)}
            className="min-h-10 w-24 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => act(bankDeposit(state, bankAmount))}
            className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
          >
            Deposit
          </button>
          <button
            type="button"
            onClick={() => act(bankWithdraw(state, bankAmount))}
            className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase"
          >
            Withdraw
          </button>
          <button
            type="button"
            disabled={state.bank.loan > 0}
            onClick={() => act(bankTakeLoan(state, bankAmount))}
            className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
          >
            Borrow (limit {loanLimit(state)})
          </button>
          <button
            type="button"
            disabled={state.bank.loan <= 0}
            onClick={() => act(bankRepay(state))}
            className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
          >
            Repay the loan
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
          Carried gold can be stolen — in a mugging, a raid, a bad night.
          Banked gold cannot. But the bank's books are the bank's, and a
          judge with a question will find them very well kept.
        </p>
      </Panel>

      <Panel title="Undertakings — crimes, heists, and good works" when={showUndertakings}>
        <p className="mb-2 text-sm leading-relaxed text-[var(--dim)]">
          The freeform box above judges anything you type. These are the
          harbor's standing opportunities — the crimes it has priced and
          the goodness it remembers. Every one lands somewhere: heat,
          karma, the Crier, the courts.
        </p>
        <h3 className="font-display text-xs font-semibold tracking-widest uppercase">Work that pays in the dark</h3>
        <ul className="mt-2 space-y-2">
          {CRIMES.map((c) => {
            const last = state.undertakings[c.id] ?? -99;
            const cooling = state.day - last < c.cooldown;
            return (
              <li key={c.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm font-semibold">{c.name}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{c.detail}</p>
                <button
                  type="button"
                  disabled={cooling}
                  onClick={() => act(doCrime(state, c.id))}
                  className="font-display mt-2 min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                >
                  {cooling ? "The pattern is still warm" : `Do it — ${c.goldMin}–${c.goldMax} gold, heat +${c.heat}`}
                </button>
              </li>
            );
          })}
        </ul>
        <h3 className="font-display mt-4 text-xs font-semibold tracking-widest uppercase">A heist, built properly</h3>
        {!state.heist ? (
          <ul className="mt-2 space-y-2">
            {HEISTS.map((h) => (
              <li key={h.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm font-semibold">{h.name}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{h.detail}</p>
                <button
                  type="button"
                  onClick={() => act(startHeist(state, h.id))}
                  className="font-display mt-2 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                >
                  Case it — {h.goldMin}–{h.goldMax} gold if it sings
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-2 rounded-lg border border-[var(--border)] p-3">
            <p className="text-sm font-semibold">
              {HEISTS.find((h) => h.id === state.heist!.target)?.name} —{" "}
              {state.heist.stage === 0 ? "cased, awaiting a crew" : `crewed: ${state.heist.crew.map((id) => CAST.find((c) => c.id === id)?.name ?? id).join(", ")}`}
            </p>
            {state.heist.stage === 0 ? (
              <>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                  Cut in your sworn — allies or clan. Not today: a crew
                  named the day of the casing is a crew half-sold already.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[...state.allies, ...state.clan].map((id) => {
                    const picked = heistCrewPick.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => setHeistCrewPick(picked ? heistCrewPick.filter((x) => x !== id) : [...heistCrewPick, id])}
                        className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase ${picked ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
                      >
                        {CAST.find((c) => c.id === id)?.name ?? id}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={heistCrewPick.length < 1}
                  onClick={() => act(heistCrew(state, heistCrewPick))}
                  className="font-display mt-2 min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                >
                  Cut them in
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => act(heistStrike(state))}
                className="font-display mt-2 min-h-9 rounded-lg bg-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase"
              >
                Strike — tomorrow's rules observed, tonight it sings or it burns
              </button>
            )}
          </div>
        )}
        <h3 className="font-display mt-4 text-xs font-semibold tracking-widest uppercase">Work the harbor remembers kindly</h3>
        <ul className="mt-2 space-y-2">
          {GOOD_DEEDS.map((d) => {
            const last = state.undertakings[d.id] ?? -99;
            const cooling = state.day - last < d.cooldown;
            return (
              <li key={d.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm font-semibold">{d.name}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{d.detail}</p>
                <button
                  type="button"
                  disabled={cooling || state.gold < d.cost}
                  onClick={() => act(doDeed(state, d.id))}
                  className="font-display mt-2 min-h-9 rounded-lg border border-[var(--good)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                >
                  {cooling ? "Let it settle into memory" : state.gold < d.cost ? `Costs ${d.cost} gold` : `Do it — ${d.cost} gold`}
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="Insurance & contracts — dead men's schemes, live prices" when={showSchemes}>
        <p className="mb-2 text-sm leading-relaxed text-[var(--dim)]">
          The careful insure their deaths in advance: kill them, and
          their arrangements answer — a paid hand, a judge's packet, a
          bounty on the killer. Some of the harbor's marked have already
          done this. So can you, while you're alive to arrange it. And
          with reputation comes the other market: contracts, priced by
          skill, settled in the dark.
        </p>
        {ownContingency ? (
          <p className="text-sm leading-relaxed">
            Your insurance stands: a <strong>{ownContingency.kind}</strong>{" "}
            arrangement, held by {CAST.find((c) => c.id === ownContingency.executor)?.name ?? "your chosen hand"},
            aimed at {ownContingency.suspect === "whoever" ? "whoever kills you" : (CAST.find((c) => c.id === ownContingency.suspect)?.name ?? ownContingency.suspect)}.
            If you fall, it fires in your heir's world. The harbor has
            noticed the notary visits, and priced you accordingly.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Who holds your contingency"
                value={contExecutor}
                onChange={(e) => setContExecutor(e.target.value)}
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
              >
                <option value="">Executor — an ally or clan hand…</option>
                {[...state.allies, ...state.clan].map((id) => (
                  <option key={id} value={id}>{CAST.find((c) => c.id === id)?.name ?? id}</option>
                ))}
              </select>
              <select
                aria-label="Kind of contingency"
                value={contKind}
                onChange={(e) => setContKind(e.target.value as "killer" | "evidence" | "bounty")}
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
              >
                <option value="killer">A killer answers in kind (20 gold)</option>
                <option value="evidence">Evidence to a judge (12 gold)</option>
                <option value="bounty">A bounty on the killer (15 gold)</option>
              </select>
              <select
                aria-label="Who the contingency is aimed at"
                value={contSuspect}
                onChange={(e) => setContSuspect(e.target.value)}
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
              >
                <option value="whoever">Whoever kills me</option>
                {livingCast.map((c) => (
                  <option key={c.id} value={c.id}>If {publicName(state, c.id)} kills me</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={!contExecutor}
              onClick={() => act(setWardenContingency(state, contExecutor, contKind, contSuspect))}
              className="font-display min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
            >
              Arrange it — sealed, witnessed, remembered
            </button>
          </div>
        )}
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <h3 className="font-display text-xs font-semibold tracking-widest uppercase">Put out a contract</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
            Requires reputation 55 or a Boss's rank. Priced by the mark's
            skill. Settled over days, deniably — unless it surfaces, which
            it sometimes does, in the Watch's book and the Crier's ink.
            Contracts are also taken out on Wardens. You will not be
            shown those.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select
              aria-label="Contract target"
              value={hitTarget}
              onChange={(e) => setHitTarget(e.target.value)}
              className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
            >
              <option value="">Name a mark…</option>
              {livingCast.map((c) => (
                <option key={c.id} value={c.id}>{publicName(state, c.id)} — {hitPrice(state, c.id)} gold</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!hitTarget}
              onClick={() => hitTarget && act(placeHit(state, hitTarget))}
              className="font-display min-h-10 rounded-lg border border-[var(--danger)] px-4 py-2 text-[11px] font-bold tracking-widest uppercase disabled:opacity-40"
            >
              Speak the name once
            </button>
          </div>
          {state.hits.filter((h) => h.by === "warden").length > 0 && (
            <ul className="mt-2 space-y-1">
              {state.hits.filter((h) => h.by === "warden").map((h) => (
                <li key={h.id} className="text-[13px] leading-relaxed text-[var(--dim)]">
                  Outstanding: a contract on {publicName(state, h.target)}, placed day {h.placedDay} for {h.price} gold. The dark is working on it.
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>

      <Panel title="Gifts — the account that isn't arithmetic" when={showSchemes}>
        {state.allies.length === 0 ? (
          <p className="text-sm leading-relaxed">
            No allies sworn. Gifts in Vesskar flow along bonds — bind an
            ally first, then give like you mean it. And know this: allies
            with means and affection give back, unprompted. Stingy and
            resentful ones don't, which is also information.
          </p>
        ) : (
          <ul className="space-y-3">
            {state.allies.map((id) => {
              const npc = CAST.find((c) => c.id === id);
              return (
                <li key={id} className="rounded-lg border border-[var(--border)] p-3">
                  <p className="text-sm font-semibold">{npc?.name ?? id}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={state.gold < 10}
                      onClick={() => act(giveToAlly(state, id, { gold: 10 }))}
                      className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      Give 10 gold
                    </button>
                    <select
                      aria-label={`Item to give ${npc?.name ?? "ally"}`}
                      value={giftItem[id] ?? ""}
                      onChange={(e) => setGiftItem({ ...giftItem, [id]: e.target.value })}
                      className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm"
                    >
                      <option value="">From your stores…</option>
                      {itemIds.map((itemId) => (
                        <option key={itemId} value={itemId}>{itemId.replace(/_/g, " ")} (×{state.inventory[itemId]})</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!giftItem[id]}
                      onClick={() => giftItem[id] && act(giveToAlly(state, id, { itemId: giftItem[id] }))}
                      className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      Give it
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Years & kin — the branching family" when={showSchemes}>
        <p className="mb-2 text-sm leading-relaxed">
          You are <strong>{Math.floor(state.wardenAge)} years old</strong>.
          The harbor's clock gives everyone a year every two dawns, and
          no one — Warden, villain, or gutter child — more than 125 of
          them. Sickness negotiates; age simply collects.
        </p>
        {state.kin.length === 0 ? (
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            No kin discovered yet. The harbor's families branch like
            rivers, and some of its people are yours without knowing it —
            cousins, in-laws, unclaimed blood. They surface as you live:
            at a parish book, a will reading, a door that opens for a
            name. Some will bring claims. Some will bring worse. One or
            two will bring the truth about other things entirely.
          </p>
        ) : (
          <ul className="space-y-2">
            {state.kin.map((k) => (
              <li key={k.id} className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-sm font-semibold">
                  {k.name}{" "}
                  <span className="text-xs font-normal text-[var(--dim)]">
                    · {Math.floor(k.ageYears)} years old{k.alive ? "" : " · † gone"}
                    {k.inherited ? " · their estate came to you" : ""}
                  </span>
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                  {k.relation}. Found on day {k.foundDay}.
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      </>
      )}
    </>
  );
}

function RivalPanel({ state }: { state: GameState }) {
  const stance = rivalStance(state);
  return (
    <div>
      <div className="flex items-center gap-3">
        <div
          className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
          style={{ backgroundColor: "#5a4a6e" }}
          aria-hidden
        >
          SR
        </div>
        <div>
          <p className="font-semibold">
            {RIVAL.name}{" "}
            <span className="text-xs font-normal text-[var(--dim)]">
              · {RIVAL.title}
            </span>
          </p>
          <p className="font-display text-[10px] font-bold tracking-widest text-[var(--danger)] uppercase">
            ⚠ Working for Vex Halloran — being built to replace you
          </p>
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
        {RIVAL.intro}
      </p>
      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-3">
          <span className="w-28 shrink-0 text-xs text-[var(--dim)]">
            Her influence
          </span>
          <div className="flex-1">
            <Meter value={state.rivalPower} min={0} max={100} tone="danger" />
          </div>
          <span className="w-8 text-right text-sm font-semibold">
            {Math.round(state.rivalPower)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-28 shrink-0 text-xs text-[var(--dim)]">
            Your Power
          </span>
          <div className="flex-1">
            <Meter value={effectivePower(state)} min={0} max={100} tone="accent" />
          </div>
          <span className="w-8 text-right text-sm font-semibold">
            {effectivePower(state)}
          </span>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed">
        <strong>{stance.label}.</strong> {stance.text}
      </p>
      {state.rivalPower >= 70 && (
        <p className="mt-2 text-sm leading-relaxed font-semibold text-[var(--danger)]">
          She is close now — close enough that clerks hedge which name
          they say first. Whatever you mean to do about Sable Rook, the
          harbor suggests doing it soon.
        </p>
      )}
    </div>
  );
}

/** The People page: every soul on one screen — meters, houses,
 *  whereabouts, oaths — and the dead kept on their own roll below. */
function PeoplePanel({
  state,
  onRecruit,
  onTogglePin,
}: {
  state: GameState;
  onRecruit?: (npcId: NpcId) => void;
  onTogglePin?: (npcId: string) => void;
}) {
  // Round twenty-five: search and filters over the whole book of
  // people, and pins that float the souls you watch to the top.
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "allies" | "family" | "crew" | "dead">("all");
  // The name law: until the Warden's own investigation earns the
  // quiet man's name, he has no entry in the harbor's book of people.
  const visibleCast = CAST.filter((c) => c.id !== "cassian" || cassianDiscovered(state));
  const matches = (c: (typeof CAST)[number]) => {
    const q = query.trim().toLowerCase();
    if (
      q &&
      !`${c.name} ${c.role} ${c.personality} ${c.blurb} ${c.backstory}`
        .toLowerCase()
        .includes(q)
    )
      return false;
    if (filter === "allies") return state.allies.includes(c.id);
    if (filter === "family")
      return (
        state.partnerId === c.id ||
        state.children.some((k) => k.otherParent === c.id)
      );
    if (filter === "crew") return state.allies.includes(c.id);
    if (filter === "dead") return state.dead.includes(c.id);
    return true;
  };
  const pinRank = (c: (typeof CAST)[number]) =>
    state.r24.pinsPeople.includes(c.id) ? 0 : 1;
  const living = visibleCast
    .filter((c) => !state.dead.includes(c.id) && matches(c))
    .sort((a, b) => pinRank(a) - pinRank(b));
  // Round thirty: people stand grouped by relation and association
  // — household with the Warden, crew with the crew, houses with
  // their own, the unbound alone. Searching or filtering flattens
  // the book again, so anyone is findable in one step either way.
  const groupedView = query.trim() === "" && filter === "all";
  type PeopleRow =
    | { header: { id: string; title: string; note: string } }
    | { npc: (typeof CAST)[number] };
  const rows: PeopleRow[] = [];
  if (groupedView) {
    for (const g of peopleGroups(state)) {
      const members = g.members
        .map((id) => visibleCast.find((c) => c.id === id))
        .filter((c) => c && !state.dead.includes(c.id) && matches(c));
      if (members.length === 0) continue;
      rows.push({ header: g });
      members.forEach((npc) => rows.push({ npc: npc! }));
    }
  } else {
    living.forEach((npc) => rows.push({ npc }));
  }
  const dead = visibleCast.filter(
    (c) => state.dead.includes(c.id) && (filter === "all" || filter === "dead") && matches(c),
  );
  const busy = new Set(state.allyMissions.map((m) => m.npcId));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="people-search">
          Search people
        </label>
        <input
          id="people-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people — name, role, family…"
          className="min-w-44 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
        />
        {(
          [
            ["all", "Everyone"],
            ["allies", "Allies"],
            ["family", "Family"],
            ["crew", "Crew & clan"],
            ["dead", "The dead"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            aria-pressed={filter === id}
            className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase ${
              filter === id
                ? "bg-[var(--accent)] text-[#101216]"
                : "border border-[var(--border)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {(state.day >= 2 || hasFlag(state, "met_rook")) && (
        <section className="rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-4">
          <RivalPanel state={state} />
        </section>
      )}
      <ul className="space-y-4">
        {/* Round thirty-two: the companion stands with the
            household — the close circle — per the grouping rule.
            Not a cast row: the Warden's own, not the harbor's. */}
        {groupedView && state.r32.companion && (
          <>
            <li className="pt-2">
              <p className="font-display text-xs font-bold tracking-widest text-[var(--accent)] uppercase">
                Your household — the family you are building
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                Grouped with you: the ones your life is actually built around — and the one who walks beside you on the road.
              </p>
            </li>
            <CompanionPeopleCard state={state} />
          </>
        )}
        {rows.map((row) => {
          if ("header" in row) {
            return (
              <li key={`group-${row.header.id}`} className="pt-2">
                <p className="font-display text-xs font-bold tracking-widest text-[var(--accent)] uppercase">
                  {row.header.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{row.header.note}</p>
              </li>
            );
          }
          const npc = row.npc;
          const v = state.relationships[npc.id] ?? 0;
          const isAlly = state.allies.includes(npc.id);
          const loyalty = state.loyalty[npc.id];
          const portrait = PORTRAITS[npc.id];
          return (
            <li key={npc.id} className="flex gap-3">
              {portrait ? (
                <img
                  loading="lazy"
                  decoding="async"
                  src={portrait}
                  alt={`Painted portrait of ${npc.name}`}
                  className="h-14 w-14 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div
                  className="font-display flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
                  style={{ backgroundColor: npc.color }}
                  aria-hidden
                >
                  {npc.initials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <p className="font-semibold">
                    {npc.name}{" "}
                    <span className="text-xs font-normal text-[var(--dim)]">
                      · {npc.role} · level {npcLevel(state, npc.id)}
                    </span>
                  </p>
                  <p
                    className="text-xs font-semibold"
                    style={{
                      color:
                        v <= -40
                          ? "var(--danger)"
                          : v >= 40
                            ? "var(--good)"
                            : "var(--dim)",
                    }}
                  >
                    {relationshipLabel(v)} ({v > 0 ? `+${v}` : v})
                  </p>
                  {onTogglePin && (
                    <button
                      type="button"
                      onClick={() => onTogglePin(npc.id)}
                      aria-pressed={state.r24.pinsPeople.includes(npc.id)}
                      aria-label={
                        state.r24.pinsPeople.includes(npc.id)
                          ? `Unpin ${npc.name}`
                          : `Pin ${npc.name} to the top`
                      }
                      className="font-display min-h-8 rounded-lg border border-[var(--border)] px-2 py-1 text-[10px] font-semibold tracking-widest uppercase"
                    >
                      {state.r24.pinsPeople.includes(npc.id) ? "📌 Pinned" : "Pin"}
                    </button>
                  )}
                </div>
                <Meter
                  value={v}
                  min={-100}
                  max={100}
                  tone={v <= -40 ? "danger" : v >= 40 ? "good" : "dim"}
                />
                {isAlly && loyalty !== undefined && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
                      Loyalty
                    </span>
                    <div className="flex-1">
                      <Meter
                        value={loyalty}
                        min={0}
                        max={100}
                        tone={loyalty < 30 ? "danger" : loyalty < 55 ? "accent" : "good"}
                      />
                    </div>
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: loyalty < 30 ? "var(--danger)" : "var(--dim)" }}
                    >
                      {loyaltyLabel(loyalty)} ({Math.round(loyalty)})
                    </span>
                  </div>
                )}
                <p className="mt-1 text-xs text-[var(--dim)]">
                  <span className="font-display text-[10px] tracking-widest uppercase">
                    House:{" "}
                  </span>
                  {NPC_FACTIONS[npc.id] ?? "Their own"} ·{" "}
                  <span className="font-display text-[10px] tracking-widest uppercase">
                    {phaseName(state)}:{" "}
                  </span>
                  {npcWhereabouts(npc.id, state.phase)}
                </p>
                {(() => {
                  const st = stanceOf(state, npc.id);
                  // A save from before the aging years carries an empty
                  // age book until its first new dawn — until then, the
                  // cast stands at the ages the harbor has always known.
                  const age = state.castAges[npc.id] ?? CAST_AGES[npc.id];
                  return (
                    <p className="mt-1 text-xs leading-relaxed">
                      <span
                        className="font-display text-[10px] font-bold tracking-widest uppercase"
                        style={{
                          color:
                            st.kind === "hates" || st.kind === "fears_and_hates"
                              ? "var(--danger)"
                              : st.kind === "adores" || st.kind === "likes"
                                ? "var(--good)"
                                : st.kind === "fears"
                                  ? "var(--accent)"
                                  : "var(--dim)",
                        }}
                      >
                        {st.label}
                      </span>
                      {age !== undefined && npc.id !== "cassian" ? (
                        <span className="text-[var(--dim)]"> · {Math.floor(age)} years old</span>
                      ) : null}
                      {(state.relationships[npc.id] ?? 0) >= 40 ||
                      (state.respect[npc.id] ?? 0) >= 40 ? (
                        <span className="text-[var(--dim)]">
                          {" "}· level {npcLevel(state, npc.id)} —{" "}
                          {npcLevel(state, npc.id) >= 12
                            ? "a seasoned power in the harbor now; they did not stay who they were"
                            : npcLevel(state, npc.id) >= 7
                              ? "growing sharper with the seasons, as everyone here does"
                              : "still finding their weight in the world"}
                        </span>
                      ) : null}
                      <span className="block text-[var(--dim)]">{st.text}</span>
                    </p>
                  );
                })()}
                <FeelingBubbleView run={state} npcId={npc.id} />
                <RelationshipCard run={state} npcId={npc.id} />
                {onRecruit &&
                  (() => {
                    const gate = recruitGate(state, npc.id);
                    const inClan = state.clan.includes(npc.id);
                    if (inClan) {
                      return (
                        <p className="mt-1.5 text-xs">
                          <span className="font-display font-bold tracking-widest text-[var(--good)] uppercase">
                            ⚑ Crew — clan sworn
                          </span>
                        </p>
                      );
                    }
                    if (isAlly) return null;
                    return (
                      <div className="mt-1.5">
                        <p className="text-xs leading-relaxed text-[var(--dim)]">
                          <span className="font-display text-[10px] tracking-widest uppercase">
                            Recruit to crew:{" "}
                          </span>
                          {gate.reason}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRecruit(npc.id)}
                          className="font-display mt-1 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                        >
                          {gate.price > 0
                            ? `Swear them in — ${gate.price} gold signing gift`
                            : "Swear them into the crew"}
                        </button>
                      </div>
                    );
                  })()}
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                  {isAlly && (
                    <span className="font-display font-bold tracking-widest text-[var(--good)] uppercase">
                      Your ally{busy.has(npc.id) ? " · away on an errand" : ""}
                    </span>
                  )}
                  {npc.villain && (
                    <span className="font-display font-bold tracking-widest text-[var(--danger)] uppercase">
                      {npc.villain === "main"
                    ? "The Creditor — head of the Pale Ledger, the chair your main quest points at. What he is to you is decided by what you do."
                    : "An officer of the Pale Ledger — the debt syndicate. What they are to you is decided by what you do."}
                      {isAlly ? " · bound to your service" : ""}
                    </span>
                  )}
                  {hasFlag(state, `betrayed_by_${npc.id}`) && (
                    <span className="font-display font-bold tracking-widest text-[var(--danger)] uppercase">
                      ⚠ Sold you to the Pale Ledger
                    </span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {dead.length > 0 && (
        <section className="rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-4">
          <h3 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
            ⚰ The memorial roll — {dead.length} dead, and remembered
          </h3>
          <ul className="space-y-3">
            {dead.map((npc) => {
              const death = state.deaths.find((d) => d.npcId === npc.id);
              const portrait = PORTRAITS[npc.id];
              return (
                <li key={npc.id} className="flex gap-3 opacity-80">
                  {portrait ? (
                    <img
                      src={portrait}
                      alt={`Painted portrait of ${npc.name}`}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover grayscale"
                    />
                  ) : (
                    <div
                      className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
                      style={{ backgroundColor: "#4a4a4a" }}
                      aria-hidden
                    >
                      †
                    </div>
                  )}
                  <div>
                    <p className="font-semibold">
                      {npc.name}{" "}
                      <span className="text-xs font-normal text-[var(--dim)]">
                        · {npc.role}
                      </span>
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--dim)]">
                      † Dead — day {death?.day ?? "?"}. {death?.cause ?? "Gone."}{" "}
                      Their story is fully open in the codex now — death
                      opens every file.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      {afterlifeLine(state, npc.id)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The social blast radius of a death: the dead's close ties grieve, and
 *  when the death is on the Warden — an errand they were sent on, a rope
 *  the Warden cut — they blame, and their meters move like it. */
function applyDeathFallout(
  state: GameState,
  npcId: NpcId,
  blamed: boolean,
): GameState {
  const ties = (CLOSE_TIES[npcId] ?? []).filter(
    (t) => t !== npcId && !state.dead.includes(t),
  );
  if (ties.length === 0) return state;
  const npcs: Partial<Record<NpcId, number>> = {};
  for (const t of ties) npcs[t] = blamed ? -14 : -5;
  const victim = CAST.find((c) => c.id === npcId);
  const applied = applyEffects(state, {
    npcs,
    worldNote: blamed
      ? `${victim?.name ?? "One of the harbor's own"} is dead on the Warden's business. The people who loved them are doing arithmetic about whose fault that is.`
      : `${victim?.name ?? "One of the harbor's own"} is dead. The harbor is quieter today, in the way of held breath.`,
  });
  return applied.state;
}

/** Resolve anything time-based hanging off a state transition: allies
 *  returning from errands (with loyalty earned or spent, and the chance
 *  an errand is the last thing they ever do), and the body collecting
 *  its debts at 0 Health. On Hardcore there is no infirmary rescue:
 *  0 Health is the end of the run, and the caller buries the Warden. */
function settleState(state: GameState): {
  state: GameState;
  changes: AppliedChange[];
  permadeath?: boolean;
} {
  let s = state;
  let changes: AppliedChange[] = [];
  const due = s.allyMissions.filter((m) => m.dueDecision <= s.decisions);
  if (due.length > 0) {
    let cur: GameState = {
      ...s,
      allyMissions: s.allyMissions.filter((m) => m.dueDecision > s.decisions),
    };
    for (const m of due) {
      const def = allyMissionById(m.missionId);
      const npc = CAST.find((c) => c.id === m.npcId);
      if (!def || !npc) continue;
      if (cur.dead.includes(m.npcId)) continue;
      const rel = cur.relationships[m.npcId] ?? 0;
      const foe = rel <= -50;
      const chance = 0.55 + Math.abs(rel) / 200 + modifiers(cur).allyBonus;
      // Feelings, not just numbers: a bound foe who *hates* you sells
      // you at the first clean chance; one who fears you has learned
      // what selling you costs, and hesitates.
      const stance = stanceOf(cur, m.npcId).kind;
      const betrayChance =
        0.25 + (stance === "hates" || stance === "contempt" ? 0.1 : 0) - (stance === "fears" || stance === "fears_and_hates" ? 0.08 : 0);
      const betrayed = foe && Math.random() < betrayChance;
      const first = npc.name.split(" ")[0]!;
      let text: string;
      let eff: Effects;
      if (betrayed) {
        eff = {
          gold: -20,
          npcs: { [m.npcId]: -10 },
          loyalty: { [m.npcId]: -25 },
          worldNote: `${npc.name} vanished with Warden's coin. A bound foe's loyalty has an expiry date.`,
        };
        text = `${npc.name} never came back. The strongbox they carried is gone, and the Pale Ledger's clerks are suddenly smiling. A foe bound to service is still a foe.${rel <= -25 ? ` The note left on your door, in their hand, is shorter: ${cussLine(m.npcId)}` : ""}`;
      } else if (Math.random() < chance) {
        eff = { ...def.reward, loyalty: { [m.npcId]: 6 } };
        text = `${npc.name} ${def.rewardText}`;
      } else if (m.npcId !== "pip" && Math.random() < def.risk) {
        // The errand was the last thing they ever did. Death is permanent:
        // memorial, fallout, and a harbor that does the blame arithmetic.
        const deathText = `${npc.name} did not come back from ${def.name.toLowerCase()}. What came back was the news, and then — carried by Bram's ferry, because some fares even the Ledger won't touch — what was left of them. You sent them. The harbor knows you sent them.`;
        const killed = applyEffects(cur, {
          kill: m.npcId,
          killCause: `Died on your errand: ${def.name}`,
        });
        cur = applyDeathFallout(killed.state, m.npcId, true);
        cur = {
          ...cur,
          notices: [deathText, ...cur.notices].slice(0, 5),
          chronicle: [
            ...cur.chronicle,
            {
              chapter: sceneById(cur.sceneId)?.chapter ?? 1,
              sceneTitle: "† A death in your service",
              action: `${first} — ${def.name}`,
              outcome: deathText,
              freeform: false,
            },
          ],
        };
        changes = [...changes, ...killed.changes];
        continue;
      } else {
        eff = { ...def.fail, loyalty: { [m.npcId]: -8 } };
        text = `${npc.name} ${def.failText}`;
      }
      const applied = applyEffects(cur, eff);
      let settledState = applied.state;
      if (betrayed) {
        settledState = addJournal(
          {
            ...settledState,
            stats: {
              ...settledState.stats,
              betrayals: settledState.stats.betrayals + 1,
            },
          },
          "Sold by my own",
          `${npc.name} took my coin and my errand and sold both to the Pale Ledger. A bound foe's loyalty has an expiry date — mine should have been stamped on the binding. The harbor knows. Now so does this page.`,
        );
      }
      cur = {
        ...settledState,
        notices: [text, ...cur.notices].slice(0, 5),
        chronicle: [
          ...cur.chronicle,
          {
            chapter: sceneById(cur.sceneId)?.chapter ?? 1,
            sceneTitle: "An ally's errand",
            action: `${first} — ${def.name}`,
            outcome: text,
            freeform: false,
          },
        ],
      };
      changes = [...changes, ...applied.changes];
    }
    s = cur;
  }
  if (s.health > 0 && s.flags.includes("mortal_wound")) {
    // Hands reached them in time — Anselm's, a child's, a stranger's.
    // The mortal wound becomes merely a wound, and the story goes on.
    s = { ...s, flags: s.flags.filter((f) => f !== "mortal_wound") };
  }
  if (s.health <= 0) {
    // Round thirty-four: at the very brink, rarely — a printed 4%,
    // never twice inside a fortnight — a Guardian Angel may refuse
    // this death outright, for Hardcore and mortal wounds alike.
    // The angel does not unmake the years or an empty table:
    // natural and starved deaths are excluded in angelSaveWarden.
    const angel = angelSaveWarden(s, Math.random);
    if (angel) {
      s = {
        ...angel,
        notices: [
          "You were dying — that is the witnesses' word and yours — and then a warmth like a hand between the shoulder blades handed the life back. The Temple calls it a Guardian Angel. It will not come when called; it has never once come when called.",
          ...s.notices,
        ].slice(0, 5),
      };
    } else if (
      s.difficulty === "hardcore" ||
      s.flags.includes("mortal_wound") ||
      s.flags.includes("natural_death") ||
      s.flags.includes("starved_death") ||
      // Round thirty-two: the Iron bargain — for this Warden, on
      // any difficulty, a body spent to nothing is a death, not a
      // collapse. That was the whole of the oath.
      s.r32?.iron === true
    ) {
      // No collapse, no infirmary, no second dawn. The run is over and
      // the harbor starts telling the story in the past tense. A mortal
      // wound — an assassin's work, finished — collects the same price
      // on any difficulty: murder is murder.
      return { state: { ...s, health: 0 }, changes, permadeath: true };
    } else {
    const applied = applyEffects(s, {
      health: 45,
      wealth: -8,
      power: -5,
      worldNote:
        "The Warden collapsed in public and was carried to Anselm's infirmary. The harbor noticed. The harbor always notices.",
    });
    s = {
      ...applied.state,
      notices: [
        "Your body collected its debt: you collapsed and woke in Father Anselm's infirmary, days gone and the harbor whispering. Rest is not optional — it is only postponable.",
        ...s.notices,
      ].slice(0, 5),
    };
    changes = [...changes, ...applied.changes];
    }
  }
  return { state: s, changes };
}

/** One decision's worth of living: the clock advances a phase, fatigue
 *  builds, buffs burn down, allies' loyalty drifts with how you treat
 *  them (and breaks, at the bottom), and when the day turns over,
 *  injuries tick toward healing, the fever takes its cut, and quest
 *  deadlines the world won't wait on come due. */
function tickDecision(state: GameState): GameState {
  // The villain's chair settles the moment its holder dies — by any
  // hand, at any hour. Succession is not a dawn ceremony.
  let s: GameState = {
    ...processVillain(state),
    buffs: state.buffs.map((b) => ({ ...b })),
  };
  const changes: string[] = [];

  // Buffs burn down; a good meal quietly mends you as you go.
  const fed = s.buffs.some((b) => b.id === "well_fed");
  if (fed && s.health > 0) s = { ...s, health: Math.min(100, s.health + 3) };
  // Round thirty-two: appetite keeps the same pace as fatigue —
  // every decision is a few bites further from the last meal.
  s = hungerTick(s);
  s = {
    ...s,
    buffs: s.buffs
      .map((b) => ({ ...b, left: b.left - 1 }))
      .filter((b) => b.left > 0),
  };

  // Fatigue: nights cost more; a full belly halves the cost.
  const fatigueGain = (s.phase === 3 ? 14 : 8) * (fed ? 0.5 : 1);
  s = { ...s, fatigue: Math.min(100, s.fatigue + Math.round(fatigueGain)) };
  if (s.fatigue >= 70 && !s.flags.includes("warned_exhausted")) {
    s = { ...s, flags: [...s.flags, "warned_exhausted"] };
    changes.push(
      "You are running on fumes — exhaustion is blunting your reach (Power and Reputation gains halved) and making the streets likelier to bite. Rest at your post before the harbor notices you're slow.",
    );
  }

  // Loyalty drifts toward what the relationship earns, decision by
  // decision — and at the bottom, it breaks.
  for (const allyId of [...s.allies]) {
    if (s.dead.includes(allyId)) continue;
    const rel = s.relationships[allyId] ?? 0;
    const target = Math.max(0, Math.min(100, 50 + rel / 2));
    const cur = s.loyalty[allyId] ?? 50;
    const drift = cur < target ? Math.min(2, target - cur) : -Math.min(2, cur - target);
    const loyalty = Math.max(0, Math.min(100, cur + drift));
    s = { ...s, loyalty: { ...s.loyalty, [allyId]: loyalty } };
    const npc = CAST.find((c) => c.id === allyId);
    if (!npc) continue;
    if (loyalty <= 30 && loyalty > 10 && !s.flags.includes(`loyalty_warned_${allyId}`)) {
      s = { ...s, flags: [...s.flags, `loyalty_warned_${allyId}`] };
      changes.push(
        `${npc.name}'s loyalty is wavering (${Math.round(loyalty)}). Win them back — a shared feast, public honor, a gift freely given — or start counting what it costs when they go.`,
      );
    }
    if (loyalty <= 10) {
      const foeBound = rel <= -20;
      s = {
        ...s,
        allies: s.allies.filter((a) => a !== allyId),
        allyMissions: s.allyMissions.filter((m) => m.npcId !== allyId),
      };
      if (foeBound) {
        const sold = applyEffects(s, {
          gold: -25,
          power: -6,
          npcs: { vex: 8 },
          flags: [`betrayed_by_${allyId}`],
          worldNote: `${npc.name} sold the Warden's business to the Pale Ledger. Vex Halloran pays his informants in full and on time — everyone knows it now.`,
        });
        s = {
          ...sold.state,
          rankScore: Math.max(0, sold.state.rankScore - 10),
          stats: { ...sold.state.stats, betrayals: sold.state.stats.betrayals + 1 },
        };
        s = addJournal(
          s,
          "Sold by my own",
          `${npc.name} sold me to the Pale Ledger — my routes, my stores, my habits, priced and delivered. I bound them, I starved their loyalty, and the bill came due in the harbor's favorite currency. The chair at my table is empty. Let it stay empty a while, as a teacher.`,
        );
        changes.push(
          `${npc.name} is gone — and gone to Vex. Your routes, your stores, your habits: all of it is in the Pale Ledger's book now, sold by the ally you bound and starved of reasons to stay. The cast panel remembers traitors. So can you, when you're ready to answer it.${rel <= -25 ? ` Their parting words, delivered to the whole street: ${cussLine(allyId)}` : ""}`,
        );
      } else {
        const left = applyEffects(s, { npcs: { [allyId]: -10 } });
        s = left.state;
        changes.push(
          rel <= -25
            ? `${npc.name} has left your service — loudly. The whole post hears the verdict before the door closes: ${cussLine(allyId)} The harbor is already repeating it.`
            : `${npc.name} has left your service. No scene, no slammed door — just an empty chair at your post and the harbor quietly updating its opinion of how the Warden treats their own.`,
        );
      }
    }
  }

  // The clock turns.
  const nextPhase = (s.phase + 1) % 4;
  s = { ...s, phase: nextPhase };
  if (nextPhase !== 0) {
    if (changes.length > 0) {
      s = { ...s, notices: [...changes, ...s.notices].slice(0, 5) };
    }
    return s;
  }

  // A new day dawns.
  s = { ...s, day: s.day + 1, fatigue: Math.max(0, s.fatigue - 10) };
  // The sky rolls its own dice, and somewhere across the city, Sable
  // Rook climbs — faster when your road gives her a story to sell.
  s = { ...s, weather: rollWeather() };
  {
    const before = s.rivalPower;
    const growth = 2 + (s.karma >= 25 || s.karma <= -25 ? 1 : 0) + (s.day > 6 ? 1 : 0);
    const after = Math.min(100, before + growth);
    s = { ...s, rivalPower: after };
    if (before < 45 && after >= 45) {
      s = addJournal(
        s,
        "The other climber",
        "Rook's name is in two more counting-houses this week. Vex isn't just waiting for me to fail — he's training the Warden he'll install when I do. I write her name here so I stop pretending she's weather. She's a person. Persons can be beaten.",
      );
    }
    if (before < 70 && after >= 70) {
      s = addJournal(
        s,
        "Her name, before mine",
        "A stall-keeper said Rook's name today the way people used to say the Warden's — first, and to settle an argument. Seventy doors in this city would open for her now. I counted mine on the walk home and did not enjoy the arithmetic.",
      );
    }
  }
  // The crew's cut arrives with the dawn: rank pays, in coin, daily.
  {
    const rk = rankOf(s);
    if (rk.income > 0 && (s.clan.length > 0 || s.allies.length > 0)) {
      s = { ...s, gold: s.gold + rk.income };
      changes.push(
        `Dawn cut: ${rk.income} gold from the crew's quiet businesses — the ${rk.name}'s share, counted and left where you find it. Rank, in Vesskar, is a wage.`,
      );
    }
  }
  // Wanted heat cools overnight as patrols rotate and memories shorten —
  // unless it's already a hunt, which cools slower in every telling.
  // An Underboss's paperwork gets lost more often: +2 cooling.
  if (s.heat > 0) {
    const decay = heatDecayPerDay(s) + (rankOf(s).level >= 4 ? 2 : 0);
    const cooled = Math.max(0, s.heat - decay);
    if (cooled <= 0 && s.heat >= 25) {
      changes.push(
        "A new day, and the Watch's book on you has gone quiet — patrols have other orders, and your name is off the morning briefing. For now.",
      );
    }
    s = { ...s, heat: cooled };
  }
  for (const inj of [...s.injuries]) {
    if (inj.id === "harbor_fever" && s.health > 0) {
      s = { ...s, health: Math.max(1, s.health - 5) };
      changes.push("The harbor fever takes its dawn tithe: you wake weaker than you slept.");
    }
    const left = inj.daysLeft - 1;
    if (left <= 0) {
      s = { ...s, injuries: s.injuries.filter((i) => i.id !== inj.id) };
      changes.push(`Your ${INJURIES[inj.id]?.name.toLowerCase() ?? "wound"} has finally healed.`);
    } else {
      s = {
        ...s,
        injuries: s.injuries.map((i) => (i.id === inj.id ? { ...i, daysLeft: left } : i)),
      };
    }
  }
  // Deadlines: the world settles overdue business without you.
  for (const q of QUESTS) {
    if (s.quests[q.id] !== "active" || !q.deadlineDays) continue;
    const due = s.questDue[q.id];
    if (due === undefined || s.day <= due || q.completeWhen(s)) continue;
    const failed = applyEffects(s, q.failEffects ?? {});
    s = {
      ...failed.state,
      quests: { ...failed.state.quests, [q.id]: "failed" as const },
      notices: [q.failText ?? "", ...changes, ...failed.state.notices].filter(Boolean).slice(0, 5),
      chronicle: [
        ...failed.state.chronicle,
        {
          chapter: sceneById(failed.state.sceneId)?.chapter ?? 1,
          sceneTitle: "A deadline, missed",
          action: q.title,
          outcome: q.failText ?? "The world settled it without you.",
          freeform: false,
        },
      ],
    };
    changes.length = 0;
  }
  // Round seven settles at dawn: births and birthdays, children
  // becoming people, grandchildren, businesses earning or bleeding,
  // the road being named, rivals moving on the chair, grudges
  // collecting themselves, a quiet man's strings — and, when the
  // record demands it, a knife in the dark.
  try {
    const d7 = processDawn7(s);
    s = d7.state;
    changes.push(...d7.notes);
  } catch {
    console.error("[heal-dawn] processDawn7");
  }
  // Round eight settles at dawn: the living world — aging and
  // sickness, feelings drifting, the bank, the Crier, schemes and
  // contracts, straying hearts, found kin, and the shadow's slow
  // assembly.
  try {
    const d8 = processDawn8(s);
    s = d8.state;
    changes.push(...d8.notes);
  } catch {
    console.error("[heal-dawn] processDawn8");
  }
  // Round twelve settles last of all: the wide harbor — wards and
  // raids, the community's verdict, grudges and their arrangements,
  // hired knives and their reports, witnesses, sharks, hunters,
  // letters, dreams, the world's own weather, and life's own rare
  // sudden hand — has the final word of the night.
  try {
    const d12 = processDawn12(s);
    s = d12.state;
    changes.push(...d12.notes);
  } catch {
    console.error("[heal-dawn] processDawn12");
  }
  // Round thirteen: the children of the slain — their roads drift
  // with the killer's conduct, the chair's household grows, and a
  // cruel parent's child may open the inside door.
  try {
    const d13 = processDawn13(s);
    s = d13.state;
    changes.push(...d13.notes);
  } catch {
    console.error("[heal-dawn] processDawn13");
  }
  // Round fourteen settles last: free will on children (late broods
  // surfacing, lines ending and written down), insurance premiums
  // and the sly partner's arithmetic, NPC schemes under the same
  // law, the Watch's salary and its covers, loot taken and waiting,
  // and the campaign director's chapter bookkeeping.
  try {
    const d14 = processDawn14(s, Math.random, sceneById(s.sceneId)?.chapter ?? 1);
    s = d14.state;
    changes.push(...d14.notes);
  } catch {
    console.error("[heal-dawn] processDawn14");
  }
  // Round fifteen settles the everyday: hunger and hygiene, sleep
  // and seasons, small illnesses, rent, petty crime aimed at the
  // Warden, schooldays, rituals, and mood's slow weather.
  try {
    const d15 = processDawn15(s);
    s = d15.state;
    changes.push(...d15.notes);
  } catch {
    console.error("[heal-dawn] processDawn15");
  }
  // Round sixteen settles the villain book's weather: his planted
  // leads surface, and a growing case teaches the chair to hire
  // guard — costlier routes, never closed ones.
  try {
    const d16 = processDawn16(s);
    s = d16.state;
    changes.push(...d16.notes);
  } catch {
    console.error("[heal-dawn] processDawn16");
  }
  // Round seventeen settles the keystone last: the claims ledger
  // audits itself against the facts, the poster is reprinted, the
  // government decrees and frightens, captors' clocks run out,
  // the ladders climb one rung, and the quiet man — if he is
  // still weather — spends what he was told and, when his law
  // allows it, kills in his own clean handwriting.
  try {
    const d17 = processDawn17(s);
    s = d17.state;
    changes.push(...d17.notes);
  } catch {
    console.error("[heal-dawn] processDawn17");
  }
  // Round eighteen settles the reckoning after the keystone: the
  // machinery drifts the government's two karmas, governments fall
  // when the streets stop believing, a seated ruler's nature pulls
  // the reign, the harbor's own book is kept on its people, and —
  // once the investigation has earned the name — the known man
  // works his way back in the open.
  try {
    const d18 = processDawn18(s);
    s = d18.state;
    changes.push(...d18.notes);
  } catch {
    console.error("[heal-dawn] processDawn18");
  }
  // Round twenty settles last: the press works its dawn pass
  // (bylines, developing stories, corrections, letters, the
  // classifieds), the harbor learns the quiet truth by inches —
  // and is played anyway, knowing or not — and in free roam the
  // aftermath reshapes the world around the fate the Warden chose.
  try {
    const d20 = processDawn20(s);
    s = d20.state;
    changes.push(...d20.notes);
  } catch {
    console.error("[heal-dawn] processDawn20");
  }
  // Round twenty-seven settles last of all: the people, in person —
  // ambitions drifting and concluding on their own, arcs resolving
  // sideways when the Warden never came, the post moving and being
  // answered in the writers' own voices, leveraged secrets leaking,
  // Bell Day dawning and being remembered, and an apprentice's
  // errands, neglect, and one small mercy coming home.
  try {
    const d27 = processDawn27(s);
    s = d27.state;
    changes.push(...d27.notes);
  } catch {
    console.error("[heal-dawn] processDawn27");
  }
  // Round twenty-nine settles last of all: the book pays or keeps
  // in the open, percentages grow a tad on level-ups with the math
  // printed, markers sour toward the sharks, the marriage alliance
  // lands, tenants pay and feud, fevers and crises breathe, favors
  // repay themselves, and the harbor writes its interludes.
  try {
    const d29 = processDawn29(s);
    s = d29.state;
    changes.push(...d29.notes);
  } catch {
    console.error("[heal-dawn] processDawn29");
  }
  // Round thirty closes the dawn: rest pays its small wage, the
  // wanted book breathes (districts, posters, sanctuary, hunters,
  // a frame's seams), the Cells' missed meals collect, and the
  // relationship book takes its snapshots.
  try {
    const d30 = processDawn30(s, Math.random);
    s = d30.state;
    changes.push(...d30.notes);
  } catch {
    console.error("[heal-dawn] processDawn30");
  }
  // Round thirty-one settles after the measure: the framing book —
  // trials of the framed, investigations closing at their printed
  // pace, the framed digging, planted sentences served out, and
  // the harbor planting frames of its own, on the Warden and on
  // each other, by the same rules the Warden plants by.
  try {
    const d31 = processDawn31(s, Math.random);
    s = d31.state;
    changes.push(...d31.notes);
  } catch {
    console.error("[heal-dawn] processDawn31");
  }
  // Round thirty-two settles with the dawn: the larder's freshness,
  // the starving body's arithmetic, the food businesses' tables,
  // and the companion's hunger, loyalty, and roads out.
  try {
    const d32 = processDawn32(s, Math.random);
    s = d32.state;
    changes.push(...d32.notes);
  } catch {
    console.error("[heal-dawn] processDawn32");
  }
  // Round thirty-three wakes last: the tide turns, the boards
  // refresh, the calendar speaks, the inbox fills, the mill turns,
  // and the dead — occasionally — come back.
  try { s = processDawn33(s, Math.random); } catch { console.error("[heal-dawn] processDawn33"); }
  // Round thirty-four settles after even that: the afterlife book
  // sorts the fresh dead (an angel may refuse one first), the
  // Undertide's prisoners climb or suffer, the returned act on
  // their hauntings, and the Bright Shore sometimes leans down.
  try { s = processDawn34(s, Math.random); } catch { console.error("[heal-dawn] processDawn34"); }
  if (changes.length > 0) {
    s = { ...s, notices: [...changes, ...s.notices].slice(0, 5) };
  }
  return s;
}

const INJURY_POOL = ["wrenched_arm", "cracked_ribs", "gashed_leg", "harbor_fever"] as const;

/** A single sharp insult lands on Loyalty all at once: if one action
 *  drops an ally's relationship by 8 or more, their loyalty takes a
 *  10-point hit on top of the slow drift. */
function loyaltyShock(before: GameState, after: GameState): GameState {
  let s = after;
  for (const allyId of after.allies) {
    const delta = (after.relationships[allyId] ?? 0) - (before.relationships[allyId] ?? 0);
    if (delta <= -8) {
      s = {
        ...s,
        loyalty: {
          ...s.loyalty,
          [allyId]: Math.max(0, (s.loyalty[allyId] ?? 50) - 10),
        },
      };
    } else if (delta >= 8) {
      s = {
        ...s,
        loyalty: {
          ...s.loyalty,
          [allyId]: Math.min(100, (s.loyalty[allyId] ?? 50) + 5),
        },
      };
    }
  }
  return s;
}

/** A heavy hit leaves a mark: when a single blow costs 14+ Health, the
 *  body keeps a named injury out of it — until treated, rested out, or
 *  healed with time. */
function maybeInjure(state: GameState, healthBefore: number): GameState {
  const lost = healthBefore - state.health;
  if (lost < 14 || state.injuries.length >= 2) return state;
  const pool = INJURY_POOL.filter((id) => !state.injuries.some((i) => i.id === id));
  if (pool.length === 0) return state;
  const pick = pool[Math.floor(Math.random() * pool.length)]!;
  const applied = applyEffects(state, { injury: pick });
  return {
    ...applied.state,
    notices: [
      `That one left a mark: ${INJURIES[pick]!.name.toLowerCase()} — ${INJURIES[pick]!.desc} Treat it at the market (a surgeon's kit), rest it out, or give it days.`,
      ...applied.state.notices,
    ].slice(0, 5),
  };
}

/** Round thirty retired the every-third-decision point: skill
 *  points now come only from level-ups (one for an ordinary deed,
 *  two when the crossing deed was hard), and XP comes from what the
 *  deed actually changed. This toast is the ticker: every gain is
 *  named in the moment it lands. */
function xpToast(
  before: GameState,
  after: GameState,
): { text: string; tone: "good" | "bad" | "dim" } | null {
  const gained = (after.r30?.xp ?? 0) - (before.r30?.xp ?? 0);
  if (gained <= 0) return null;
  const last = after.r30?.xpLog[0];
  const crossed = wardenLevel(after) > wardenLevel(before);
  return {
    text: crossed
      ? `Level ${wardenLevel(after)} — ${last?.hard ? "a hard deed did it: +2 skill points" : "+1 skill point"} · +${gained} XP`
      : `+${gained} XP${last ? ` — ${last.label.toLowerCase()}` : ""}`,
    tone: crossed ? "good" : "dim",
  };
}

/** Turn a resolution's change list into the moments the player should
 *  *feel*: a death, a bond swinging hard enough to be remembered, a
 *  loyalty cracking, a wound that will linger. The chips show numbers;
 *  the toasts name what the numbers mean. */
function consequenceToasts(
  changes: AppliedChange[],
  reason?: string,
): { text: string; tone: "good" | "bad" | "dim" }[] {
  const because = reason ? ` — because ${reason}` : "";
  const out: { text: string; tone: "good" | "bad" | "dim" }[] = [];
  for (const c of changes) {
    if (c.label.startsWith("†")) {
      out.push({ text: `${c.label}. The harbor will remember${because}.`, tone: "bad" });
    } else if (c.label.includes("— loyalty")) {
      const name = c.label.split(" — ")[0]!;
      if (c.delta <= -8) {
        out.push({
          text: `⚠ ${name}'s loyalty is cracking${because}. Win them back — or count what it costs when they go.`,
          tone: "bad",
        });
      } else if (c.delta >= 8) {
        out.push({ text: `${name}'s loyalty deepens${because}.`, tone: "good" });
      }
    } else if (c.label.startsWith("Injured:")) {
      out.push({ text: `${c.label}${because} — that will linger until treated or rested out.`, tone: "bad" });
    } else if (
      Math.abs(c.delta) >= 10 &&
      CAST.some((n) => n.name.split(" ")[0] === c.label)
    ) {
      out.push({
        text: `${c.label} will remember this${because}.`,
        tone: c.delta > 0 ? "good" : "bad",
      });
    }
  }
  return out;
}

/** The law of Vesskar, written down: the six laws the Watch's book
 *  enforces, the three judges who bend them, and the Warden's own
 *  record. Shown on the game screen and inside the court itself. */
function LawPanel({ record }: { record: RecordEntry[] }) {
  return (
    <section
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
      aria-label="The law of Vesskar"
    >
      <h2 className="font-display text-sm font-bold tracking-widest uppercase">
        The law of Vesskar — and its judges
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
        Wanted heat is the law's memory of you. At 65 and above the Watch
        may take you at any hour: trial first — before the bench your own
        standings choose — then a fine, or days in the Salt Cells while
        the world moves on without you. Every verdict is written on your
        record, and your record walks into every later courtroom.
      </p>
      <ul className="mt-3 space-y-2">
        {LAWS.map((law) => (
          <li key={law.id} className="text-sm leading-relaxed">
            <strong>{law.name}.</strong> {law.text}{" "}
            <span className="text-[var(--dim)]">{law.penalty}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
        {JUDGES.map((j) => (
          <p key={j.id} className="text-sm leading-relaxed">
            <strong>{j.name}</strong>{" "}
            <span className="text-[var(--accent)] italic">{j.title}</span> —{" "}
            {j.personality}{" "}
            <span className="text-[var(--dim)]">{j.backstory}</span>
          </p>
        ))}
      </div>
      {record.length > 0 && (
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="font-display text-[11px] font-semibold tracking-widest uppercase">
            Your record — it follows you
          </p>
          <ul className="mt-1.5 space-y-1">
            {record.map((r, i) => (
              <li key={i} className="text-[13px] leading-relaxed text-[var(--dim)]">
                Day {r.day} — {r.text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** The settings panel — display & reading, gameplay, confirmations.
 *  One component, used by the title screen's Settings page; the same
 *  values also gate toasts, hints, event frequency, and the
 *  confirm-before-irreversible steps across the whole game. */
function SettingsPanel({
  settings,
  setSettings,
  view = "display",
}: {
  settings: GameSettings;
  setSettings: (fn: (s: GameSettings) => GameSettings) => void;
  view?: "display" | "gameplay" | "confirm" | "mutes";
}) {
  const toggle = (
    key:
      | "largeText" | "highContrast" | "hints" | "tips" | "toasts" | "confirm"
      | "reducedMotion" | "colorBlind" | "bigTargets" | "instantText"
      | "holdConfirm" | "explainer" | "sound",
    label: string,
    desc: string,
  ) => (
    <li key={key} className="flex items-start justify-between gap-4 py-2.5">
      <div>
        <p className="text-[15px] font-semibold">{label}</p>
        <p className="text-[13px] leading-relaxed text-[var(--dim)]">{desc}</p>
      </div>
      <button
        type="button"
        aria-pressed={settings[key]}
        aria-label={`${label}: ${settings[key] ? "on" : "off"}`}
        onClick={() => setSettings((s) => ({ ...s, [key]: !s[key] }))}
        className={`font-display min-h-10 shrink-0 rounded-lg px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
          settings[key]
            ? "bg-[var(--accent)] text-[#101216]"
            : "border border-[var(--border)]"
        }`}
      >
        {settings[key] ? "On" : "Off"}
      </button>
    </li>
  );
  return (
    <div className="mt-4 space-y-4">
      {view === "display" && (
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
          Display & reading
        </h2>
        <ul className="mt-1 divide-y divide-[var(--border)]">
          {toggle("highContrast", "High contrast", "Maximum separation between ink, paper, and signal colors, in both light and dark modes.")}
          {toggle("reducedMotion", "Reduced motion", "Nothing fades, rises, or slides — every change of screen is instant and still. For eyes and heads that prefer it that way.")}
          {toggle("instantText", "Instant text", "Story text appears all at once instead of rising in. Reading at your own speed, no waiting on the page.")}
          {toggle("bigTargets", "Bigger tap targets", "Every button grows to a full thumb's height (44px). For big hands, small screens, and one-handed play on a night bus.")}
          {toggle("colorBlind", "Shapes with the colors", "Who liked it / who didn't also carries ▲ and ▼ marks and the words themselves, so the meaning never rides on red-versus-green alone.")}
        </ul>
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="text-[15px] font-semibold">Text size</p>
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Scales the whole page. Standard is the harbor's own size;
            Large and Largest are for tired eyes at 3 a.m.
          </p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Text size">
            {(
              [
                { id: "normal", label: "Standard" },
                { id: "large", label: "Large" },
                { id: "xlarge", label: "Largest" },
              ] as { id: GameSettings["textSize"]; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={settings.textSize === opt.id}
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    textSize: opt.id,
                    largeText: opt.id !== "normal",
                  }))
                }
                className={`font-display min-h-10 rounded-lg px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
                  settings.textSize === opt.id
                    ? "bg-[var(--accent)] text-[#101216]"
                    : "border border-[var(--border)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="text-[15px] font-semibold">{uiText(settings.language, "language")}</p>
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            The game's framing — its doors, buttons, and labels — in your
            language. The harbor's story itself is written in the common
            tongue; in-world, people who share your Warden's languages
            will speak them, and the sense is always carried. Your
            Warden's own tongues are chosen at creation.
          </p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Interface language">
            {UI_LANGUAGES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={settings.language === opt.id}
                onClick={() => setSettings((s) => ({ ...s, language: opt.id }))}
                className={`font-display min-h-10 rounded-lg px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
                  settings.language === opt.id
                    ? "bg-[var(--accent)] text-[#101216]"
                    : "border border-[var(--border)]"
                }`}
              >
                {opt.name}
              </button>
            ))}
          </div>
        </div>
      </section>
      )}
      {view === "gameplay" && (
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
          Gameplay
        </h2>
        <ul className="mt-1 divide-y divide-[var(--border)]">
          {toggle("hints", "First-time hints", "Small orientation notes the first time a system appears. Veterans never see them either way.")}
          {toggle("tips", "Contextual tips", "A quiet line of guidance when the game notices you may be stuck — low health, high heat, unspent points, an unwarded base. Turn them off here if you'd rather find your own way; the tutorial stays in Settings either way.")}
          {toggle("toasts", "Consequences notes", "The brief on-screen lines when the world takes note — “Tomas will remember this.”")}
          {toggle("explainer", "“What's happening” panel", "The plain-words companion under your stats: where you are, what just happened, why, and what it means — for you and for the other side. Turn it off when you outgrow it.")}
        </ul>
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <ul className="divide-y divide-[var(--border)]">
            {toggle("sound", "Harbor ambience & music", "Water against the pilings and a soft bell, made live in your browser — no audio files. Off by default; only this switch ever starts it.")}
          </ul>
          {settings.sound && (
            <div className="mt-2">
              <label htmlFor="sound-volume" className="text-[13px] font-semibold">
                Ambience volume — {Math.round(settings.soundVolume * 100)}%
              </label>
              <input
                id="sound-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.soundVolume * 100)}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    soundVolume: Number(e.target.value) / 100,
                  }))
                }
                className="mt-1 w-full"
              />
            </div>
          )}
        </div>
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="text-[15px] font-semibold">How often trouble finds you</p>
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Random events — muggings, betrayals, small mercies — roll
            against this. It never touches authored story choices.
          </p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Event frequency">
            {(
              [
                { id: "calm", label: "Calm harbor" },
                { id: "standard", label: "Standard" },
                { id: "restless", label: "Restless city" },
              ] as { id: GameSettings["eventFrequency"]; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={settings.eventFrequency === opt.id}
                onClick={() => setSettings((s) => ({ ...s, eventFrequency: opt.id }))}
                className={`font-display min-h-10 rounded-lg px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
                  settings.eventFrequency === opt.id
                    ? "bg-[var(--accent)] text-[#101216]"
                    : "border border-[var(--border)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="text-[15px] font-semibold">Encounters on the road</p>
          <p className="text-[13px] leading-relaxed text-[var(--dim)]">
            Crossing between districts can deal you a moment of the
            road's own — a beggar, a patrol stop, a washed-up wreck.
            Normal is about one move in three; Rare is one in six;
            Off silences the road entirely. Honored in solo play and
            in shared worlds alike.
          </p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Travel encounter frequency">
            {(
              [
                { id: "off", label: "Off" },
                { id: "rare", label: "Rare" },
                { id: "normal", label: "Normal" },
              ] as { id: GameSettings["travelEncounters"]; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={settings.travelEncounters === opt.id}
                onClick={() => setSettings((s) => ({ ...s, travelEncounters: opt.id }))}
                className={`font-display min-h-10 rounded-lg px-4 py-2 text-[11px] font-bold tracking-widest uppercase ${
                  settings.travelEncounters === opt.id
                    ? "bg-[var(--accent)] text-[#101216]"
                    : "border border-[var(--border)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>
      )}
      {view === "confirm" && (
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
          Confirmations
        </h2>
        <ul className="mt-1 divide-y divide-[var(--border)]">
          {toggle("confirm", "Confirm before the irreversible", "Restarting a ledger and deleting created people ask twice before they happen. Turn this off and the first tap is the deed.")}
          {toggle("holdConfirm", "Hold to confirm", "On top of asking twice, the Restart button must be pressed and held for a full second before it can be confirmed. For pockets, buses, and tired thumbs.")}
        </ul>
      </section>
      )}
    </div>
  );
}

/** Round thirty (bug B1): the panel-result banner and the toast
 *  stack, shared by every screen that can produce them. They used
 *  to exist only inside the game screen's return — so on the People
 *  screen a blocked or successful panel action set state nobody
 *  rendered, and the tap looked dead. Any screen with panel actions
 *  now renders both layers. */
export interface PanelBanner {
  title: string;
  text: string;
  changes: AppliedChange[];
  actionLabel: string;
}

export function PanelResultOverlay({
  panelResult,
  run,
  onClose,
}: {
  panelResult: PanelBanner;
  run: GameState | null;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6"
      role="dialog"
      aria-label={panelResult.title}
    >
      <div className="rise-in mx-auto max-h-[62vh] max-w-2xl overflow-y-auto rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4 shadow-2xl">
        <p className="font-display text-[11px] tracking-[0.25em] text-[var(--accent)] uppercase">
          {panelResult.title}
        </p>
        <p className="mt-2 text-[15px] leading-relaxed">{panelResult.text}</p>
        <StatChips changes={statChanges(panelResult.changes)} />
        {run && (
          <ReactionList
            reactions={reactionsFromChanges(panelResult.changes, run, panelResult.actionLabel)}
          />
        )}
        {run && (
          <div className="mt-3">
            <CaptureCardView
              sceneTitle={panelResult.title}
              choice={panelResult.actionLabel}
              outcome={panelResult.text}
              state={run}
              clsName={displayClass(run)?.name ?? "Warden"}
              titleLine={titleById(run.titleId)?.style ?? ""}
            />
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className="font-display mt-4 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[var(--on-accent)] uppercase"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

export function ToastStack({
  toasts,
}: {
  toasts: { id: number; text: string; tone: "good" | "bad" | "dim" }[];
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 pb-safe"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <p
          key={t.id}
          className="rise-in max-w-md rounded-xl border-2 px-4 py-2.5 text-center text-sm font-semibold shadow-lg"
          style={{
            borderColor:
              t.tone === "bad" ? "var(--danger)" : t.tone === "good" ? "var(--good)" : "var(--accent)",
            backgroundColor: "var(--surface)",
            color: "var(--text)",
          }}
        >
          {t.text}
        </p>
      ))}
    </div>
  );
}

export function App() {
  const slot1Query = useQuery({
    queryKey: ["save", 1],
    queryFn: () => api.getSave({ slot: 1 }),
  });
  const slot3Query = useQuery({
    queryKey: ["save", 3],
    queryFn: () => api.getSave({ slot: 3 }),
  });
  const slot4Query = useQuery({
    queryKey: ["save", 4],
    queryFn: () => api.getSave({ slot: 4 }),
  });
  const [slots, setSlots] = useState<Record<number, SaveData> | null>(null);
  const [activeSlot, setActiveSlot] = useState<number>(1);
  const [screen, setScreen] = useState<"title" | "game" | "ending" | "creator" | "class" | "codex" | "setup" | "death" | "intro" | "recap" | "people" | "settings" | "multiplayer" | "honors" | "tutorial" | "help" | "library">("title");
  // Round thirty: the Library's three shelves — the journal book,
  // the family tree, the endings. One screen, three labeled rooms.
  const [libraryTab, setLibraryTab] = useState<"journal" | "tree" | "endings">("journal");
  const [settingsFrom, setSettingsFrom] = useState<"title" | "game">("title");
  const [helpFrom, setHelpFrom] = useState<"title" | "game" | "settings">("title");
  // Consequences toasts: the felt layer over the change chips.
  const [toasts, setToasts] = useState<
    { id: number; text: string; tone: "good" | "bad" | "dim" }[]
  >([]);
  const toastIdRef = useRef(0);
  // Reading, display & gameplay settings, kept per player on this
  // device (client/src/settings.ts owns the shape and persistence).
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [dismissedHints, setDismissedHints] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("vesskar_hints_dismissed");
      const p: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(p) ? p.filter((x): x is string => typeof x === "string") : [];
    } catch { return []; }
  });
  // Ally conversation state (at home).
  const [talkNpc, setTalkNpc] = useState<NpcId | null>(null);
  const [talkResponse, setTalkResponse] = useState<string | null>(null);
  // Save-code export/import state (title screen).
  const [codeSlot, setCodeSlot] = useState<number | null>(null);
  const [codeText, setCodeText] = useState("");
  const [codeMsg, setCodeMsg] = useState<string | null>(null);
  // Round thirty-two: the Iron grave's refusal, shown on the title
  // card whose Continue door was knocked on.
  const [ironMsg, setIronMsg] = useState<{ slot: number; text: string } | null>(null);
  const [freshRun, setFreshRun] = useState(true);
  const [setupName, setSetupName] = useState("");
  const [setupPast, setSetupPast] = useState<PastDef | null>(null);
  // A past written in the player's own words, plus the echo shape they
  // chose for it (who remembers them, and how).
  const [setupPastCustom, setSetupPastCustom] = useState<{ text: string; echo: string } | null>(null);
  const [buildDraft, setBuildDraft] = useState<CustomBuildDef>(() => emptyBuild());
  const [setupDifficulty, setSetupDifficulty] = useState<Difficulty>("normal");
  // Round thirty-two: the Iron bargain, chosen at creation with its
  // terms printed before anyone swears it.
  const [setupIron, setSetupIron] = useState(false);
  // Round eleven: the harbor seed for the new run. Blank = the harbor
  // rolls its own; a typed seed deals that exact beginning on purpose.
  const [setupSeed, setSetupSeed] = useState("");
  const [setupNgPlus, setSetupNgPlus] = useState("none");
  // Round thirty-three: the forge offers every opening by name, and
  // a Legacy Run when a finished Warden's seed waits in the ledger.
  const [setupOpeningId, setSetupOpeningId] = useState("");
  const [setupLegacy, setSetupLegacy] = useState(false);
  const [setupIdentity, setSetupIdentity] = useState<{
    skin: string;
    heritage: string;
    gender: string;
    genderCustom: string;
    orientation: string;
    languages: string[];
  }>({ skin: "", heritage: "", gender: "", genderCustom: "", orientation: "", languages: [] });
  const identityFromSetup = () => ({
    skin: setupIdentity.skin,
    heritage: setupIdentity.heritage,
    gender:
      setupIdentity.gender === "Another word of my own"
        ? setupIdentity.genderCustom.trim().slice(0, 40)
        : setupIdentity.gender,
    orientation: setupIdentity.orientation,
    languages: setupIdentity.languages,
  });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Round thirty-three: the fallen Warden's road through the
  // Undertide, held on the death screen while the stages are walked.
  const [hellFallen, setHellFallen] = useState<GameState | null>(null);
  const [hellNote, setHellNote] = useState("");
  // Round twenty-two: panel actions report HERE — a result card at
  // the player's thumb, at the bottom of the screen — instead of
  // only changing words at the top of a very long page. A story
  // outcome waiting on Continue no longer silences the panels: when
  // the outcome slot is busy, work, gambles, war, and courtship all
  // report through this banner and the world still turns.
  const [panelResult, setPanelResult] = useState<{
    title: string;
    text: string;
    changes: AppliedChange[];
    actionLabel: string;
  } | null>(null);
  // Round twenty-two: the world panels are shelved into labeled
  // groups; one shelf shows at a time so nobody scrolls the whole
  // harbor to find one door.
  const [panelTab, setPanelTab] = useState<
    | "warden"
    | "city"
    | "coin"
    | "people"
    | "systems"
    | "records"
    | "activity"
    | "news"
    | "inbox"
    | "notes"
  >("city");
  // Round thirty-five: EVERY shelf gets the round thirty-four
  // treatment — its own sub-shelf bar, one labeled section shown at
  // a time, so no tab is one long scroll. The Codex and Honors
  // screens carry the same pattern (codexSub / honorsFilter).
  const [wardenSub, setWardenSub] = useState<"home" | "hearth" | "rest" | "skills" | "law">("home");
  const [citySub, setCitySub] = useState<"quests" | "boards" | "venues" | "places" | "districts" | "danger">("quests");
  const [coinSub, setCoinSub] = useState<"market" | "cargo" | "eel" | "craft">("market");
  const [peopleSub, setPeopleSub] = useState<"person" | "arcs" | "letters" | "crew" | "family" | "afterlife">("person");
  const [systemsSub, setSystemsSub] = useState<"bank" | "undertakings" | "care" | "dark" | "life" | "campaign" | "wide">("bank");
  const [recordsSub, setRecordsSub] = useState<"reference" | "money" | "cast" | "story" | "feedback">("reference");
  const [codexSub, setCodexSub] = useState<"guide" | "story" | "people" | "dead" | "lore">("guide");
  // Version 38: honors open on the first category, never the whole
  // wall; "all" stays an explicit choice.
  const [honorsFilter, setHonorsFilter] = useState<string>("The Campaign");
  const [honorsShown, setHonorsShown] = useState(15);
  const [codexShown, setCodexShown] = useState(15);
  // Version 38 view-switching: title doors, setup steps, the class
  // picker, settings views, news views, campaign/wide sub-views.
  const [titleView, setTitleView] = useState<"play" | "learn" | "together" | "news" | "settings">("play");
  const [whatsNewTick, setWhatsNewTick] = useState(0);
  const [setupStep, setSetupStep] = useState<"name" | "past" | "terms" | "opening">("name");
  const [setupPastQuery, setSetupPastQuery] = useState("");
  const [setupPastShown, setSetupPastShown] = useState(4);
  const [classPick, setClassPick] = useState<string>("");
  const [classSkillsOpen, setClassSkillsOpen] = useState(false);
  const [settingsView, setSettingsView] = useState<"display" | "gameplay" | "confirm" | "mutes">("display");
  const [muteQuery, setMuteQuery] = useState("");
  const [newsSub, setNewsSub] = useState<"now" | "press" | "rumors">("now");
  const [campaignSub, setCampaignSub] = useState<"chair" | "quiet" | "gov" | "watch" | "after">("chair");
  const [wideSub, setWideSub] = useState<"informants" | "mentor" | "ferry" | "faces" | "undertide" | "storybook">("informants");
  const [deathText, setDeathText] = useState("");
  const [tutorialStep, setTutorialStep] = useState(0);
  const [freeText, setFreeText] = useState("");
  const [freeError, setFreeError] = useState<string | null>(null);
  // The type-anything placeholder rotates inside FreeformTextarea,
  // scoped to that component alone.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  // The court's last word, shown on the trial / Salt Cells screens.
  const [courtText, setCourtText] = useState<string | null>(null);
  const [crewNameDraft, setCrewNameDraft] = useState("");
  const [restartSlot, setRestartSlot] = useState<number>(1);
  const [endingId, setEndingId] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const mainRef = useRef<HTMLElement>(null);
  // Round twenty-four: saves you can see and touch — the Saves card
  // in the header, the leave-flush ref, and the search boxes for the
  // long lists (quest log, pack).
  const [showSaves, setShowSaves] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [questSearch, setQuestSearch] = useState("");
  const [invSearch, setInvSearch] = useState("");
  const latestSaveRef = useRef<{ slot: number; data: SaveData; serialized: string } | null>(null);
  const outcomeRestoredRef = useRef<string>("");
  // Round twenty-eight: one resolution per decision point. A story
  // choice, an event choice, or a typed act is resolved from a state
  // snapshot identified by its ledger, scene, and decision count;
  // if the same snapshot is ever handed to a resolver twice (a
  // double-dispatched tap is the known road), the second resolution
  // is refused, so the moment can only ever be recorded once. Every
  // real resolution advances the decision count, so the next
  // legitimate act always carries a fresh key.
  const resolutionLockRef = useRef<string>("");
  const saveSeqRef = useRef<Record<number, number>>({});
  const saveInFlightRef = useRef(false);
  const pendingSaveRef = useRef<Record<number, string>>({});
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<{ key: string; state: GameState; at: number } | null>(null);
  /** One physical tap, one deed: a double-dispatched click carries
   *  the same pre-tap state object, while the next legitimate tap
   *  carries the new state the first tap produced. */
  const claimTap = (key: string, state: GameState): boolean => {
    const now = Date.now();
    const last = lastTapRef.current;
    if (last && last.key === key && last.state === state && now - last.at < 500)
      return false;
    lastTapRef.current = { key, state, at: now };
    return true;
  };
  const claimResolution = (slot: number, s: GameState): boolean => {
    const key = `${slot}:${s.sceneId}:${s.decisions}`;
    if (resolutionLockRef.current === key) return false;
    resolutionLockRef.current = key;
    return true;
  };

  // Autosave on leave: closing the tab, switching apps, or logging
  // off re-writes the exact current state (the same write every
  // action already makes, flushed once more on the way out), plus a
  // device-local backup copy.
  useEffect(() => {
    const flush = () => {
      const ref = latestSaveRef.current;
      if (!ref) return;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      void api
        .saveGame({ slot: ref.slot, data: ref.serialized })
        .catch(() => undefined);
      try {
        localStorage.setItem(`vesskar_backup_${ref.slot}`, ref.serialized);
        localStorage.setItem("vesskar_last_seen", String(Date.now()));
      } catch { /* the server write above is the real one */ }
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);


  useEffect(() => {
    if (slot1Query.data && slot3Query.data && slot4Query.data && !loadedRef.current) {
      loadedRef.current = true;
      const loaded: Record<number, SaveData> = {
        1: parseSave(slot1Query.data.data, 1),
        3: parseSave(slot3Query.data.data, 3),
        4: parseSave(slot4Query.data.data, 4),
      };
      for (const n of CAMPAIGN_SLOTS) {
        saveSeqRef.current[n] = loaded[n]?.seq ?? 0;
      }
      setSlots(loaded);
      const firstRun = CAMPAIGN_SLOTS.find((n) => loaded[n]?.run);
      if (firstRun) setActiveSlot(firstRun);
      // A fallen Warden mid-Undertide survives the reload: the
      // death screen and the climb are restored exactly.
      const fallenSlot = CAMPAIGN_SLOTS.find(
        (n) => !loaded[n]?.run && loaded[n]?.fallenRun,
      );
      if (!firstRun && fallenSlot) {
        setActiveSlot(fallenSlot);
        setHellFallen(loaded[fallenSlot]?.fallenRun ?? null);
        setEndingId("permadeath");
        setScreen("death");
      }
    }
  }, [slot1Query.data, slot3Query.data, slot4Query.data]);

  // Settings apply to the whole page and persist per player on this
  // device.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("hc", settings.highContrast);
    // Round twenty-four: text size in steps (the old boolean is the
    // middle step), reduced motion, instant text, bigger targets.
    const zoom =
      settings.textSize === "xlarge"
        ? "1.3"
        : settings.textSize === "large" || settings.largeText
          ? "1.15"
          : null;
    if (zoom) root.style.setProperty("zoom", zoom);
    else root.style.removeProperty("zoom");
    root.classList.toggle("rm", settings.reducedMotion);
    root.classList.toggle("it", settings.instantText);
    root.classList.toggle("bt", settings.bigTargets);
    saveSettings(settings);
  }, [settings]);

  // Round thirty-four: when the WARDEN stands in the afterlife,
  // the realm takes the page — the whole theme and background
  // become the place they are in. A bright life (karma 25+, and
  // not bound by the Iron oath) rests on the Bright Shore; every
  // other fallen Warden is in the Undertide, and the theme
  // deepens as their stage count descends. The classes come off
  // the moment any road leads back — heir, new soul, or the
  // Ghost's return — and Vesskar's own theme returns untouched.
  const realmFallen =
    hellFallen ??
    (screen === "ending" && lastRunRef.current?.r33.hell.inHell
      ? lastRunRef.current
      : null);
  const realmKind: "undertide" | "bright" | null = realmFallen
    ? realmFallen.r32?.iron || realmFallen.karma < 25
      ? "undertide"
      : "bright"
    : null;
  const realmDepth = realmFallen
    ? Math.min(3, Math.floor(realmFallen.r33.hell.stage / 2))
    : 0;
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("realm-undertide", realmKind === "undertide");
    root.classList.toggle("realm-bright", realmKind === "bright");
    for (let i = 0; i < 4; i++)
      root.classList.toggle(
        `realm-depth-${i}`,
        realmKind === "undertide" && realmDepth === i,
      );
    document.body.style.backgroundImage = realmKind
      ? `url(${realmKind === "bright" ? realmBrightImg : realmUndertideImg})`
      : "";
  }, [realmKind, realmDepth]);

  // Round twenty-five: the harbor's ambience follows the sound
  // setting — started only by the player's own switch, stopped the
  // moment it goes off, volume live.
  useEffect(() => {
    if (settings.sound) startAmbience(settings.soundVolume);
    else stopAmbience();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.sound]);
  useEffect(() => {
    if (settings.sound) setAmbienceVolume(settings.soundVolume);
  }, [settings.soundVolume, settings.sound]);

  const pushToasts = (items: { text: string; tone: "good" | "bad" | "dim" }[]) => {
    if (!settings.toasts || items.length === 0) return;
    const fresh = items.slice(0, 3).map((t) => ({ ...t, id: ++toastIdRef.current }));
    setToasts((prev) => [...prev, ...fresh].slice(-3));
    for (const t of fresh) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((x) => x.id !== t.id));
      }, 5600);
    }
  };

  const dismissHint = (id: string) => {
    setDismissedHints((prev) => {
      const next = [...new Set([...prev, id])];
      try {
        localStorage.setItem("vesskar_hints_dismissed", JSON.stringify(next));
      } catch { /* hints simply re-offer next visit */ }
      return next;
    });
  };

  // Saves are serialized and coalesced: rapid taps collapse to the
  // newest state per ledger inside a short window, one write rides
  // at a time, and an older write can never land after a newer one
  // (the server also refuses a stale sequence outright). The local
  // state and device backup update immediately on every persist;
  // leaving/hiding flushes the newest serialized save at once.
  const drainSaves = () => {
    if (saveInFlightRef.current) return;
    const entry = Object.entries(pendingSaveRef.current)[0];
    if (!entry) return;
    const slot = Number(entry[0]);
    const serialized = entry[1];
    delete pendingSaveRef.current[slot];
    saveInFlightRef.current = true;
    api
      .saveGame({ slot, data: serialized })
      .then(() => setSaveError(null))
      .catch((e: unknown) =>
        setSaveError(
          e instanceof Error ? e.message : "Saving failed — your run is kept on this screen.",
        ),
      )
      .finally(() => {
        saveInFlightRef.current = false;
        drainSaves();
      });
  };
  const sendSave = (slot: number, serialized: string) => {
    pendingSaveRef.current[slot] = serialized;
    if (saveInFlightRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      drainSaves();
    }, 150);
  };

  const save: SaveData | null = slots
    ? (slots[activeSlot] ?? { run: null, endingsFound: [] })
    : null;

  const persist = (next: SaveData, slot: number = activeSlot) => {
    // Ledger-level records (gallery, run counts, feats) survive every
    // write unless the caller deliberately replaces them, and a live
    // run's feats are judged and kept on every save.
    const cur = slots?.[slot];
    const merged: SaveData = {
      run: next.run,
      endingsFound: next.endingsFound,
      playerDeaths: next.playerDeaths ?? cur?.playerDeaths ?? [],
      endingRecords: next.endingRecords ?? cur?.endingRecords ?? [],
      runsCompleted: next.runsCompleted ?? cur?.runsCompleted ?? 0,
      secretFound: next.secretFound ?? cur?.secretFound ?? false,
      feats: next.feats ?? cur?.feats ?? [],
      claimedFeats: next.claimedFeats ?? cur?.claimedFeats ?? [],
      honorTitles: next.honorTitles ?? cur?.honorTitles ?? [],
      lorePages: next.lorePages ?? cur?.lorePages ?? [],
      cosmetics: next.cosmetics ?? cur?.cosmetics ?? [],
      lastOpeningId: next.lastOpeningId ?? cur?.lastOpeningId,
      hallOfWardens: next.hallOfWardens ?? cur?.hallOfWardens ?? [],
      ironTombstones: next.ironTombstones ?? cur?.ironTombstones ?? [],
      hellRoads: next.hellRoads ?? cur?.hellRoads ?? {},
      legacySeed: next.legacySeed ?? cur?.legacySeed ?? null,
      fallenRun: next.fallenRun !== undefined ? next.fallenRun : (cur?.fallenRun ?? null),
      v: 1,
      seq: (saveSeqRef.current[slot] = (saveSeqRef.current[slot] ?? cur?.seq ?? 0) + 1),
    };
    if (merged.run) {
      // Round twenty-four: a notice never stacks on itself — the
      // same sentence twice in one card (the courtship line, four
      // times, in the creator's own video) collapses to one copy at
      // write time, and normalizeRun does it again on load for saves
      // written before this law.
      // Round twenty-eight: the same law covers the whole recording
      // layer — chronicle, journal, harbor word, and the Crier's
      // feed. One moment, one entry, at write time and on load.
      merged.run = reconcileGoldStats({
        ...merged.run,
        notices: dedupeNotices(merged.run.notices),
        chronicle: dedupeChronicle(merged.run.chronicle),
        journal: dedupeJournal(merged.run.journal),
        worldNotes: dedupeWorldNotes(merged.run.worldNotes),
        news: dedupeNews(merged.run.news),
      });
      const before = new Set(cur?.feats ?? []);
      merged.feats = mergeFeats(merged.feats ?? [], merged.run);
      // Round nine: the moment an honor is first earned is a moment —
      // a toast on the street and a page in the Warden's own journal,
      // with the reward waiting on the Honors screen until claimed.
      const fresh = (merged.feats ?? []).filter((f) => !before.has(f));
      if (fresh.length > 0 && slot === activeSlot) {
        for (const id of fresh) {
          const def = achievementById(id);
          if (!def) continue;
          merged.run = addJournal(
            merged.run,
            `Honor earned — ${def.name}`,
            `${def.desc} The harbor keeps its honors the way it keeps its debts: in writing, and with something owed. This one carries: ${rewardsText(def.rewards)}. It waits on the Honors page until I claim it.`,
          );
        }
        pushToasts(
          fresh
            .map((id) => achievementById(id))
            .filter((d): d is AchievementDef => !!d)
            .map((d) => ({
              text: `🏆 Honor earned — ${d.name}. Its reward waits on the Honors page.`,
              tone: "good" as const,
            })),
        );
      }
    }
    const compacted = compactSaveData(merged);
    setSlots((prev) => (prev ? { ...prev, [slot]: compacted } : prev));
    // Round twenty-four: the leave-flush and the last-seen stamp ride
    // on every write — closing the tab, switching apps, or logging
    // off re-saves exactly this state, and the recap can honestly say
    // when the Warden was last here.
    const serialized = JSON.stringify(compacted);
    latestSaveRef.current = { slot, data: compacted, serialized };
    try {
      localStorage.setItem("vesskar_last_seen", String(Date.now()));
      localStorage.setItem(`vesskar_backup_${slot}`, serialized);
      localStorage.setItem(
        `vesskar_saved_at_${slot}`,
        new Date().toLocaleString(),
      );
    } catch { /* private mode — autosave still rides the server write */ }
    sendSave(slot, serialized);
  };

  const persistRun = (runState: GameState) => {
    if (!save) return;
    persist({
      run: runState,
      endingsFound: save.endingsFound,
      playerDeaths: save.playerDeaths ?? [],
    });
  };

  /** Round-seven panel actions (family, business, the deep game):
   *  each returns the new state and the sentence the player should
   *  read — refusals included, since a gate explained is a gate
   *  respected. The note rides the notice stack like any consequence.
   *  Round twenty-two: it ALSO lands in the result banner at the
   *  player's thumb — a note that only appears at the top of a long
   *  page reads, to the hand that tapped, exactly like nothing
   *  happening at all. */
  const panelAct = (result: PanelResult) => {
    if (!run || !claimTap("panel", run)) return;
    // Round thirty: panel deeds pay XP too — for what actually
    // changed (a quest closed, coin taken in a lump), never for the
    // tap itself.
    const withXp = awardDeedXp(run, result.state, "panel");
    const xt = xpToast(run, withXp);
    if (xt) pushToasts([xt]);
    persistRun({
      ...withXp,
      notices: result.note
        ? [result.note, ...withXp.notices].slice(0, 5)
        : withXp.notices,
    });
    if (result.note) {
      setPanelResult({
        title: "The harbor answers",
        text: result.note,
        changes: [],
        actionLabel: "",
      });
    }
  };

  /** Round thirty-two: a panel deed that costs a pace of the day —
   *  a scavenging search. The clock turns exactly as it turns for a
   *  decision: fatigue, appetite, loyalty drift, and at the wrap, a
   *  full dawn with every book settled. Death, if the pace brings
   *  it, is collected the same way as anywhere else. */
  const timedPanelAct = (result: PanelResult) => {
    if (!run || !claimTap("timed-panel", run)) return;
    if (run.pendingEvent || run.arrestPending) {
      panelBlocked("Hunger & hearth");
      return;
    }
    const ticked = tickDecision(result.state);
    const settled = settleState(ticked);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    const withXp = awardDeedXp(run, settled.state, "panel");
    const xt = xpToast(run, withXp);
    if (xt) pushToasts([xt]);
    persistRun({
      ...withXp,
      notices: result.note
        ? [result.note, ...withXp.notices].slice(0, 5)
        : withXp.notices,
    });
    if (result.note) {
      setPanelResult({
        title: "The harbor answers",
        text: result.note,
        changes: [],
        actionLabel: "",
      });
    }
  };

  /** Round thirty-two: resolving a road encounter — a personal
   *  moment, settled on the Warden's own state alone. */
  const travelAct = (result: PanelResult) => {
    if (!run || !claimTap("travel-panel", run)) return;
    persistRun(result.state);
    if (result.note) {
      setPanelResult({
        title: "On the road",
        text: result.note,
        changes: [],
        actionLabel: "",
      });
    }
  };

  /** Round twenty-two: when the world itself — not a waiting story
   *  outcome — is what stops a panel action, say so where the tap
   *  landed instead of refusing in silence. */
  const panelBlocked = (title: string) => {
    if (!run) return;
    const why = run.sentence > 0
      ? "You are in the Salt Cells. The cells have their own screen, and their own doors — the harbor's panels open again when you walk out."
      : run.arrestPending
        ? "The Watch is waiting on you at the top of the page — a standoff first, then the bench. Settle that, and the harbor's doors open again."
        : "Life is happening at the top of the page — a moment that needs your answer before the harbor will turn. Settle it, and this door opens.";
    setPanelResult({ title, text: why, changes: [], actionLabel: "" });
  };

  /** Round nine — Honors. Every achievement across the ledgers,
   *  judged live; what this ledger has claimed is its own book.
   *  Claiming is one tap: gold, gear, and perks land in the living
   *  run of this ledger; styles, lore pages, and house-touches unlock
   *  into the ledger itself, for every Warden it will ever hold. */
  const allSaves: SaveData[] = slots
    ? CAMPAIGN_SLOTS.map((n) => slots[n]).filter(
        (s): s is SaveData => !!s,
      )
    : [];
  const earnedHonors = earnedAchievements(allSaves);
  const unclaimedHonors = [...earnedHonors].filter(
    (id) => !(save?.claimedFeats ?? []).includes(id),
  );

  const claimHonor = (def: AchievementDef) => {
    if (!save || (save.claimedFeats ?? []).includes(def.id)) return;
    const needsRun = def.rewards.some(
      (r) => r.kind === "gold" || r.kind === "item" || r.kind === "perk",
    );
    if (needsRun && !save.run) return;
    let titles = save.honorTitles ?? [];
    let lore = save.lorePages ?? [];
    let cosmetics = save.cosmetics ?? [];
    for (const r of def.rewards) {
      if (r.kind === "title") {
        titles = [...new Set([...titles, r.titleId])];
      } else if (r.kind === "lore") {
        lore = [...new Set([...lore, r.loreId])];
      } else if (r.kind === "cosmetic") {
        cosmetics = [...new Set([...cosmetics, r.cosmeticId])];
      }
    }
    let nextRun = save.run ? applyRunRewards(save.run, def.rewards) : save.run;
    if (nextRun) {
      nextRun = addJournal(
        nextRun,
        `Honor claimed — ${def.name}`,
        `I went and collected what the harbor owed me for it: ${rewardsText(def.rewards)}. Honors in Vesskar are not decorations. They are debts the city pays in public, so that everyone can watch it pay.`,
      );
    }
    persist({
      ...save,
      run: nextRun,
      feats: (save.feats ?? []).includes(def.id)
        ? save.feats
        : [...(save.feats ?? []), def.id],
      claimedFeats: [...(save.claimedFeats ?? []), def.id],
      honorTitles: titles,
      lorePages: lore,
      cosmetics,
    });
    pushToasts([
      { text: `Claimed — ${rewardsText(def.rewards)}.`, tone: "good" },
    ]);
  };

  const wearTitle = (titleId: string) => {
    if (!run) return;
    persistRun({ ...run, titleId: run.titleId === titleId ? "" : titleId });
  };

  const placeCosmetic = (cosmeticId: string) => {
    if (!run) return;
    persistRun({
      ...run,
      cosmeticId: run.cosmeticId === cosmeticId ? "" : cosmeticId,
    });
  };

  /** Round six: the harbor is full of small things. In the right kind
   *  of moment — a street decision, a trade, a rest, a day inside —
   *  the Warden may notice one of the 650. Recorded once, ever, and
   *  counted in the Codex; the unnoticed are never listed. */
  const withDetail = (
    state: GameState,
    where: "street" | "market" | "home" | "prison",
    chance: number,
  ): GameState => {
    if (Math.random() >= chance) return state;
    const d = pickDetail(state, where, Math.random());
    if (!d) return state;
    pushToasts([{ text: `✦ Noticed — a small thing, kept. (${state.detailsFound.length + 1} of 650)`, tone: "dim" }]);
    // Round thirty: every detail carries where it was noticed —
    // the context, the district, the light, the day — so the Codex
    // can say where a thing came from, not just that it exists.
    const whereWord =
      where === "street"
        ? "while travelling"
        : where === "market"
          ? "at the market"
          : where === "home"
            ? "at home"
            : "inside the Salt Cells";
    const source = `Noticed ${whereWord} — ${districtById(state.district)?.name ?? "the harbor"}, ${PHASE_NAMES[state.phase]?.toLowerCase() ?? "daylight"}, day ${state.day}.`;
    return {
      ...state,
      detailsFound: [...state.detailsFound, d.id],
      r30: {
        ...state.r30,
        detailSources: { ...state.r30.detailSources, [d.id]: source },
      },
      notices: [`✦ ${d.text}`, ...state.notices].slice(0, 5),
    };
  };

  /** Buy from one of the five strangers. Their prices are gold,
   *  promises, years, or trade — and every purchase marks the day:
   *  once they've appeared to you, they've appeared. */
  const buyFromMerchant = (m: MerchantDef, stock: MerchantStock) => {
    if (!run || !claimTap(`merchant:${m.id}:${stock.itemId}`, run)) return;
    if (run.pendingEvent) {
      panelBlocked(`✦ ${m.name}`);
      return;
    }
    const item = itemById(stock.itemId);
    if (!item || !merchantCanPay(m, stock, run)) return;
    let s: GameState = {
      ...run,
      merchantSeen: { ...run.merchantSeen, [m.id]: run.day },
      flags: run.flags.includes(`met_merchant_${m.id}`)
        ? run.flags
        : [...run.flags, `met_merchant_${m.id}`],
      inventory: {
        ...run.inventory,
        [stock.itemId]: (run.inventory[stock.itemId] ?? 0) + 1,
      },
    };
    let note = `${m.name} sells you the ${item.name}. ${m.farewell}`;
    if (stock.cost.kind === "gold") {
      s = recordGoldFlow({ ...s, gold: s.gold - item.price }, -item.price);
    } else if (stock.cost.kind === "health") {
      s = { ...s, health: Math.max(1, s.health - stock.cost.amount) };
      note = `You pay ${stock.cost.amount} Health — a year, roughly, gone somewhere behind your eyes. ${note}`;
    } else if (stock.cost.kind === "trade") {
      const inv = { ...s.inventory };
      const left = (inv[stock.cost.itemId] ?? 0) - stock.cost.qty;
      if (left <= 0) delete inv[stock.cost.itemId];
      else inv[stock.cost.itemId] = left;
      s = { ...s, inventory: inv };
    } else {
      // A favor: the promise is the price, and the harbor writes it down.
      s = {
        ...s,
        flags: [...s.flags, `owes_${m.id}`],
      };
      s = addJournal(
        s,
        `A promise, owed to ${m.name}`,
        `I bought the ${item.name} with a promise. ${m.name} did not write it down in front of me. That is the part I keep thinking about — somewhere, it is written down.`,
      );
      note = `No coin changes hands. The promise does, which in Vesskar is the heavier currency. ${note}`;
    }
    persistRun({ ...s, notices: [note, ...s.notices].slice(0, 5) });
    pushToasts([{ text: `${item.name} — yours. Sold nowhere else.`, tone: "good" }]);
    setPanelResult({
      title: `✦ ${m.name}`,
      text: note,
      changes: [],
      actionLabel: `Trade with ${m.name}`,
    });
  };

  const dismissMerchant = (m: MerchantDef) => {
    if (!run) return;
    persistRun({
      ...run,
      merchantSeen: { ...run.merchantSeen, [m.id]: run.day },
      notices: [`You let ${m.name} go untraded-with. ${m.farewell}`, ...run.notices].slice(0, 5),
    });
  };

  /** Cargo trade: buy or sell crates where you stand, at the price
   *  the district, the faction, and the day agree on. */
  const tradeCargo = (goodId: string, side: "buy" | "sell", qty: number) => {
    if (!run || !claimTap(`cargo:${goodId}:${side}:${qty}`, run)) return;
    if (run.pendingEvent) {
      panelBlocked("Fen's Cargo Exchange");
      return;
    }
    const good = tradeGoodById(goodId);
    if (!good) return;
    const price = cargoPrice(run, good, side);
    if (side === "buy") {
      const total = price * qty;
      if (run.gold < total) return;
      persistRun(logMoney(recordGoldFlow({
        ...run,
        gold: run.gold - total,
        cargo: { ...run.cargo, [goodId]: (run.cargo[goodId] ?? 0) + qty },
        tradesMade: run.tradesMade + 1,
        notices: [
          `Bought ${qty} × ${good.name} at ${price} gold the crate, here in ${districtById(run.district)?.name ?? "the harbor"}. ${good.blurb}`,
          ...run.notices,
        ].slice(0, 5),
      }, -total), "Trade", -total));
      pushToasts([{ text: `Bought ${qty} × ${good.name} — ${total} gold.`, tone: "dim" }]);
    } else {
      if ((run.cargo[goodId] ?? 0) < qty) return;
      const cargo = { ...run.cargo };
      const left = (cargo[goodId] ?? 0) - qty;
      if (left <= 0) delete cargo[goodId];
      else cargo[goodId] = left;
      persistRun(logMoney(recordGoldFlow({
        ...run,
        gold: run.gold + price * qty,
        cargo,
        tradesMade: run.tradesMade + 1,
        notices: [
          `Sold ${qty} × ${good.name} at ${price} gold the crate. The harbor's hunger is a kind of weather; a good trader dresses for it.`,
          ...run.notices,
        ].slice(0, 5),
      }, price * qty), "Trade", price * qty));
      pushToasts([{ text: `Sold ${qty} × ${good.name} — +${price * qty} gold.`, tone: "good" }]);
    }
  };

  /** Sell a crate straight to the faction that wants it: contract
   *  premium, and standing with the house. */
  const sellToFaction = (factionId: string) => {
    if (!run) return;
    if (run.pendingEvent) {
      panelBlocked("Fen's Cargo Exchange");
      return;
    }
    const want = FACTION_WANTS[factionId];
    if (!want) return;
    const good = tradeGoodById(want.goodId);
    if (!good || (run.cargo[good.id] ?? 0) < 1) return;
    const price = factionContractPrice(run, good);
    const cargo = { ...run.cargo };
    const left = (cargo[good.id] ?? 0) - 1;
    if (left <= 0) delete cargo[good.id];
    else cargo[good.id] = left;
    const applied = applyEffects(run, {
      gold: price,
      factions: { [factionId]: 2 } as Effects["factions"],
    });
    persistRun(logMoney({
      ...applied.state,
      cargo,
      tradesMade: run.tradesMade + 1,
      notices: [
        `${FACTION_NAMES[factionId as FactionId]} takes the ${good.name} at the contract price — ${price} gold, and the house remembers its friends.`,
        ...applied.state.notices,
      ].slice(0, 5),
    }, "Trade", price));
    setPanelResult({
      title: "A contract, honored",
      text: `${FACTION_NAMES[factionId as FactionId]} takes the ${good.name} at the contract price — ${price} gold, and the house remembers its friends.`,
      changes: applied.changes,
      actionLabel: `Sold ${good.name} to ${FACTION_NAMES[factionId as FactionId]}`,
    });
  };

  /** Honest coin: a phase of real work. The world turns while you
   *  sweat — fatigue, deadlines, loyalty, all of it ticks. */
  const doWork = (jobId: string) => {
    if (!run || !save) return;
    // Round twenty-two: a waiting story outcome no longer silences
    // the harbor's work — the job runs and reports in place. Only
    // the world itself (an interruption, an arrest, a sentence) can
    // stop it, and then it says why, out loud, at the tap.
    if (run.pendingEvent || run.arrestPending || run.sentence > 0) {
      panelBlocked("Honest coin — work that pays");
      return;
    }
    const job = WORK_JOBS.find((j) => j.id === jobId);
    if (!job || job.requires?.(run)) return;
    if (run.workDone[jobId] === run.day) return;
    let eff: Effects;
    let text: string;
    if (jobId === "dock_shift") {
      const pay = 9 + Math.floor(Math.random() * 5);
      eff = { gold: pay, fatigue: 10, factions: { docks: 1 }, npcs: { tomas: 1 } };
      text = `A full phase on the cranes: ${pay} gold, shoulders like rope, and Tomas' nod at the end of it — the crews' whole review, in one gesture.`;
    } else if (jobId === "guild_ledger") {
      eff = { gold: 13, wealth: 1, factions: { guild: 1 } };
      text = "The day-books balance, which in the Guild's religion is a sacrament. Sella's factor pays 13 gold and files your name under 'can count' — her highest surviving category.";
    } else if (jobId === "watch_patrol") {
      eff = { gold: 10, heat: -4, factions: { watch: 1 }, npcs: { yara: 1 } };
      text = "A paid patrol, lantern in hand: 10 gold, and the Watch's book on you thins by four pages of good behavior. Yara walks the hard street with you without being asked.";
    } else if (jobId === "temple_bell") {
      eff = { gold: 6, karma: 2, factions: { temple: 1 }, npcs: { anselm: 1 } };
      text = "Rope oil, soup ladles, cot linen: 6 gold and Anselm's thanks, which arrives with soup and is worth more than the coin in every way except spending.";
    } else if (jobId === "night_barge") {
      eff = { gold: 16, heat: 3, karma: -1, npcs: { mara: 2 } };
      text = "One unlit crossing, cargo that stayed unexamined, 16 gold counted out on a dark deck. Mara's salute as you step ashore: 'Clean hands, dirty water. Welcome to the fleet's arithmetic.'";
    } else if (jobId === "bounty_board") {
      const roll = Math.random();
      if (roll < 0.55) {
        eff = { gold: 18, power: 2, npcs: { roan: 3 }, flags: [`bounty_paid_${run.day}`] };
        text = "The paper pays: a debt-runner found, talked down, and walked to the Gull like a gentleman. Roan bites your 18 gold, nods once, and writes your name in the board's good column.";
      } else if (roll < 0.8) {
        eff = { gold: 6, npcs: { roan: 1 }, flags: [`bounty_paid_${run.day}`] };
        text = "A small paper, a smaller man, a short chase: 6 gold. Roan shrugs — 'The board pays what the paper's worth. You took the paper. That's the whole contract.'";
      } else {
        eff = { health: -10, npcs: { roan: 1 } };
        text = "The paper bites: the 'lost heirloom' had a temper, a brother, and a knife between them. You come back with a story, a bandage, and no gold. Roan crosses the paper off anyway — 'attempted' is a column too.";
      }
    } else {
      return;
    }
    // Round fifteen: workplaces remember. Standing at a job builds
    // with every shift (and cools weekly); two promotions per
    // workplace, each worth +2 gold a shift and a better class of
    // treatment — the texture of a working life.
    const workLevel = run.r15.workLevel[jobId] ?? 0;
    if (eff.gold && workLevel > 0) eff = { ...eff, gold: eff.gold + workLevel * 2 };
    const applied = applyEffects(run, eff);
    const newRep = Math.min(60, (run.r15.workRep[jobId] ?? 0) + 4);
    const newLevel = newRep >= 45 ? 2 : newRep >= 20 ? 1 : 0;
    const promoted = newLevel > workLevel;
    let s: GameState = {
      ...applied.state,
      r15: {
        ...applied.state.r15,
        workRep: { ...applied.state.r15.workRep, [jobId]: newRep },
        workLevel: { ...applied.state.r15.workLevel, [jobId]: newLevel },
      },
      ...(promoted
        ? {
            notices: [
              `Promotion at ${job.where}: the work knows your name now. Shifts here pay +${newLevel * 2} gold, and the treatment is a class better — reputations at a workplace are just relationships with a broom.`,
              ...applied.state.notices,
            ].slice(0, 5),
          }
        : {}),
      workDone: { ...run.workDone, [jobId]: run.day },
      decisions: applied.state.decisions + 1,
      chronicle: [
        ...applied.state.chronicle,
        {
          chapter: scene?.chapter ?? 1,
          sceneTitle: "Honest coin",
          action: job.name,
          outcome: text,
          freeform: false,
        },
      ],
    };
    s = awardDeedXp(run, s, "deed");
    const settled = settleState(s);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    const ticked = tickDecision(settled.state);
    const done = logMoney(withDetail(ticked, "street", 0.2), "Work", eff.gold ?? 0);
    persistRun(done);
    if (outcome) {
      // The story's page is still open above — the work is done and
      // the world has turned all the same. Report it at the player's
      // thumb; the story outcome keeps its page and its Continue.
      setPanelResult({
        title: "Honest coin",
        text:
          done.pendingEvent || done.arrestPending
            ? `${text} And something else is waiting for you at the top of the page.`
            : text,
        changes: applied.changes,
        actionLabel: job.name,
      });
      pushToasts(consequenceToasts(applied.changes, `you took the work: ${job.name}`));
    } else {
      setOutcome({
        text,
        changes: applied.changes,
        next: ticked.sceneId,
        actionLabel: job.name,
      });
      scrollTop();
    }
  };

  /** A framed gamble: stake first, then the roll — bent a little by
   *  the Warden's skills and luck, never guaranteed, always written
   *  into the chronicle like any other deed. */
  const playGamble = (gambleId: string) => {
    if (!run) return;
    // Round twenty-two: same law as honest work — a waiting story
    // outcome never silences the dice; only the world can, and it
    // says why at the tap.
    if (run.pendingEvent || run.arrestPending || run.sentence > 0) {
      panelBlocked("⚄ Take a chance");
      return;
    }
    const g = GAMBLES.find((x) => x.id === gambleId);
    if (!g || run.gamblesDone[gambleId] === run.day) return;
    if (run.gold < g.stake) return;
    const result = rollGamble(gambleId, run, Math.random());
    const staked: GameState = {
      ...run,
      gold: run.gold - g.stake,
      gamblesDone: { ...run.gamblesDone, [gambleId]: run.day },
    };
    const applied = applyEffects(staked, {
      ...result.effects,
      gold: (result.effects.gold ?? 0) + result.gold,
    });
    let s: GameState = {
      ...applied.state,
      chronicle: [
        ...applied.state.chronicle,
        {
          chapter: scene?.chapter ?? 1,
          sceneTitle: "⚄ A chance, taken",
          action: g.name,
          outcome: result.text,
          freeform: false,
        },
      ],
    };
    if (result.tier === "jackpot" || result.tier === "strange") {
      s = addJournal(
        s,
        `The ${g.name.toLowerCase()}, won`,
        `${result.text} Some nights the harbor pays its debts to the bold. I write it down so I'll believe it in the morning.`,
      );
      if (!s.flags.includes("gamble_jackpot")) {
        s = { ...s, flags: [...s.flags, "gamble_jackpot"] };
      }
    }
    persistRun(
      logMoney(s, "Chance", (result.effects.gold ?? 0) + result.gold - g.stake),
    );
    if (outcome) {
      // The story's page is still open above — the chance is taken
      // and written all the same. Report it at the player's thumb.
      setPanelResult({
        title: "⚄ A chance, taken",
        text: result.text,
        changes: applied.changes,
        actionLabel: g.name,
      });
    } else {
      setOutcome({
        text: result.text,
        changes: applied.changes,
        next: s.sceneId,
        actionLabel: g.name,
      });
      scrollTop();
    }
    pushToasts([
      {
        text:
          result.tier === "jackpot" || result.tier === "strange"
            ? "⚄ The harbor paid out. They'll talk about this one."
            : result.tier === "win"
              ? "⚄ A win. The harbor provides — this time."
              : result.tier === "disaster"
                ? "⚄ That was the bad kind of chance. It's in the chronicle now."
                : "⚄ The chance went the other way. It does that.",
        tone: result.tier === "jackpot" || result.tier === "win" || result.tier === "strange" ? "good" : "bad",
      },
    ]);
  };

  /** Bring a named soul into the wider crew — beyond the two active
   *  ally seats. Clan is depth: strength in war, names in the
   *  chronicle, bail posted by people who owe you their oath. */
  const recruitNpc = (npcId: NpcId) => {
    if (!run) return;
    if (run.pendingEvent || run.sentence > 0) {
      panelBlocked("Crew, rank & war");
      return;
    }
    const gate = recruitGate(run, npcId);
    const npc = CAST.find((c) => c.id === npcId);
    if (!gate.ok) {
      // Round thirty (bug B1): the gate's own reason, at the tap
      // point. A refusal that says nothing reads as a dead button.
      setPanelResult({
        title: "The oath can't be sworn — yet",
        text: gate.reason,
        changes: [],
        actionLabel: `Swear ${npc?.name ?? "them"} into the crew`,
      });
      return;
    }
    if (gate.price > 0 && run.gold < gate.price) {
      setPanelResult({
        title: "The oath has a price",
        text: `${npc?.name ?? "They"} will swear — for ${gate.price} gold, the harbor's price for a name not yet proven. You hold ${run.gold}. The oath waits; it does not discount.`,
        changes: [],
        actionLabel: `Swear ${npc?.name ?? "them"} into the crew`,
      });
      return;
    }
    const applied = applyEffects(run, {
      gold: gate.price > 0 ? -gate.price : 0,
      npcs: { [npcId]: 4 },
    });
    let s: GameState = {
      ...applied.state,
      clan: [...run.clan, npcId],
      rankScore: run.rankScore + 2,
    };
    s = addJournal(
      s,
      `${npc?.name ?? "A new oath"} joins the crew`,
      `${gate.reason} The oath is sworn the harbor way: hands visible, witnesses fed, the crew's name spoken aloud by someone else for the first time. A clan is not two chairs at a table. It is the whole room, eventually.`,
    );
    persistRun({
      ...s,
      notices: [
        `${npc?.name ?? "A new hand"} swears to ${run.crewName ? `the ${run.crewName}` : "your crew"} — clan, not ally: depth for war, weight for the name, another soul the harbor counts when it counts you.`,
        ...s.notices,
      ].slice(0, 5),
    });
    pushToasts([{ text: `${npc?.name ?? "A new hand"} joins the crew.`, tone: "good" }]);
    setPanelResult({
      title: "An oath, sworn",
      text: `${npc?.name ?? "A new hand"} swears to ${run.crewName ? `the ${run.crewName}` : "your crew"} — clan, not ally: depth for war, weight for the name, another soul the harbor counts when it counts you.`,
      changes: applied.changes,
      actionLabel: `Recruited ${npc?.name ?? "a new hand"}`,
    });
  };

  /** Declare open war on a house and fight for its turf. One war a
   *  day is all any crew can bleed for; the map remembers the rest. */
  const declareWar = (factionId: string) => {
    if (!run || !save) return;
    if (run.pendingEvent || run.arrestPending || run.sentence > 0) {
      panelBlocked("Crew, rank & war");
      return;
    }
    if (run.warDay === run.day) {
      setPanelResult({
        title: "One war a day",
        text: "Your crew has already bled for ground today. One war a day is all any crew can fight and remain a crew — the map keeps the rest for tomorrow.",
        changes: [],
        actionLabel: "Declare war",
      });
      return;
    }
    const target = WAR_TARGETS.find((t) => t.factionId === factionId);
    if (!target) return;
    const res = resolveWar(run, target, Math.random());
    const applied = applyEffects(run, {
      gold: res.gold,
      health: res.health,
      heat: res.heat,
      factions: { [factionId as FactionId]: res.factionDelta },
    });
    let s: GameState = {
      ...applied.state,
      warDay: run.day,
      warsWon: run.warsWon + (res.win ? 1 : 0),
      warsLost: run.warsLost + (res.win ? 0 : 1),
      rankScore: run.rankScore + (res.win ? 8 : 0),
      control: res.win
        ? [...new Set([...run.control, target.turf])]
        : run.control.filter((d) => d !== target.turf),
      decisions: applied.state.decisions + 1,
      chronicle: [
        ...applied.state.chronicle,
        {
          chapter: scene?.chapter ?? 1,
          sceneTitle: "⚔ Crew war",
          action: `War on ${target.name} for ${target.turfName}`,
          outcome: res.text,
          freeform: false,
        },
      ],
    };
    if (res.win) {
      s = addJournal(
        s,
        `Took ${target.turfName}`,
        `${res.text} Ground held is a sentence the harbor has to keep reading. I write it here plainer: we reached, and the reaching held.`,
      );
    }
    s = awardDeedXp(run, s, "deed");
    const settled = settleState(s);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    const ticked = tickDecision(settled.state);
    persistRun(ticked);
    if (outcome) {
      // The story's page is still open above — the war is fought and
      // the map redrawn all the same. Report it at the player's thumb.
      setPanelResult({
        title: "⚔ Crew war",
        text: res.text,
        changes: applied.changes,
        actionLabel: `War on ${target.name}`,
      });
    } else {
      setOutcome({
        text: res.text,
        changes: applied.changes,
        next: ticked.sceneId,
        actionLabel: `War on ${target.name}`,
      });
      scrollTop();
    }
    pushToasts([
      {
        text: res.win
          ? `⚔ ${target.turfName} flies your crew's colors now.`
          : `⚔ The war for ${target.turfName} is lost. The harbor watched.`,
        tone: res.win ? "good" : "bad",
      },
    ]);
  };

  const postBailSelf = () => {
    if (!run || run.sentence <= 0 || run.bail <= 0 || run.bailDenied) return;
    if (run.gold < run.bail) return;
    const paid = { ...run, gold: run.gold - run.bail };
    releaseOnBailFrom(paid, "self", 0,
      `You count out ${run.bail} gold into the court's strongbox — your own coin, held against your own good behavior. The gate opens. The book thins to heat 45: watched, not caged.`);
  };

  // releaseOnBail reads `run` — this variant takes the state explicitly
  // so a gold payment can land first.
  const releaseOnBailFrom = (base: GameState, by: string, debt: number, note: string) => {
    const byName =
      by === "self"
        ? "your own coin"
        : by === "fen"
          ? "Fenwick Aldo's fronted bond"
          : by === "temple"
            ? "the Bell Temple's surety"
            : `${CAST.find((c) => c.id === by)?.name ?? "an ally"}'s coin`;
    let s: GameState = {
      ...base,
      sentence: 0,
      heat: 45,
      onBail: true,
      bailBy: by,
      bailDebt: debt,
      record: [
        ...base.record,
        { day: base.day, text: `Released on bail of ${base.bail} gold, posted by ${byName}.` },
      ],
    };
    s = addJournal(
      s,
      "Out on bail",
      `The gate opened on somebody else's money: ${byName}. ${base.bail} gold stands between me and the cells, and the whole harbor knows whose it is. ${debt > 0 ? `I owe ${debt} gold for this door opening. Debts like that don't fade. They wait.` : "My own coin holds the door. If I run, it burns."}`,
    );
    persistRun({ ...s, notices: [note, ...s.notices].slice(0, 5) });
    setCourtText(note);
    scrollTop();
  };

  const postBailAlly = () => {
    if (!run || run.sentence <= 0 || run.bail <= 0 || run.bailDenied) return;
    const ally =
      run.allies
        .filter((a) => !run.dead.includes(a) && (run.loyalty[a] ?? 0) >= 35)
        .sort((a, b) => (run.loyalty[b] ?? 0) - (run.loyalty[a] ?? 0))[0] ??
      run.clan.filter(
        (a) => !run.dead.includes(a) && (run.relationships[a] ?? 0) >= 50,
      )[0];
    if (!ally) return;
    const npc = CAST.find((c) => c.id === ally);
    const applied = applyEffects(run, {
      npcs: { [ally]: 6 },
      loyalty: { [ally]: 5 },
      flags: [`bailed_by_${ally}`, "bailed_by_other"],
    });
    releaseOnBailFrom(
      applied.state,
      ally,
      run.bail,
      `${npc?.name ?? "Your ally"} posts your bail — ${run.bail} gold, counted out at the court clerk's window without a flicker, in front of witnesses. Owing them is now a fact of the harbor, like weather. Their loyalty deepens for having been trusted with it; yours is now a debt with a face.`,
    );
  };

  const postBailFen = () => {
    if (!run || run.sentence <= 0 || run.bail <= 0 || run.bailDenied) return;
    if (run.dead.includes("fen")) return;
    const fee = Math.ceil(run.bail * 0.15);
    const applied = applyEffects(run, {
      npcs: { fen: 2 },
      flags: ["owes_fen_bail", "bailed_by_other"],
    });
    releaseOnBailFrom(
      applied.state,
      "fen",
      run.bail + fee,
      `Fenwick Aldo weighs your situation on his little brass scale, pronounces it 'solvent,' and fronts the ${run.bail} gold before the clerk has finished the paperwork. His fee — ${fee} gold — rides on top of the debt. 'Pay when you can, Warden,' he says, in the tone of a man who has never once meant 'if.' You owe Fen ${run.bail + fee} gold.`,
    );
  };

  const postBailTemple = () => {
    if (!run || run.sentence <= 0 || run.bail <= 0 || run.bailDenied) return;
    if (run.factions.temple < 60) return;
    const applied = applyEffects(run, {
      factions: { temple: -6 },
      flags: ["bailed_by_other"],
    });
    releaseOnBailFrom(
      applied.state,
      "temple",
      run.bail,
      `Sister Verity argues your surety before the clerk in a voice like a closing door, and the Bell Temple posts your ${run.bail} gold — sanctuary's coin, spent on the Warden. The Temple's standing carries the cost; your debt to the Temple is now a matter of record and conscience both.`,
    );
  };

  /** Settle what you owe for the door opening. The harbor respects a
   *  paid debt nearly as much as it remembers an unpaid one. */
  const repayBail = () => {
    if (!run || !run.onBail || run.bailDebt <= 0 || run.gold < run.bailDebt) return;
    let s: GameState = {
      ...run,
      gold: run.gold - run.bailDebt,
      onBail: false,
      bailDebt: 0,
      bailBy: "",
      record: [
        ...run.record,
        { day: run.day, text: `Bail debt of ${run.bailDebt} gold repaid in full. The bond is discharged.` },
      ],
    };
    if (run.bailBy === "fen") {
      s = applyEffects(s, { npcs: { fen: 4 } }).state;
    } else if (run.bailBy === "temple") {
      s = applyEffects(s, { factions: { temple: 3 } }).state;
    } else if (run.bailBy && run.bailBy !== "self") {
      s = applyEffects(s, {
        npcs: { [run.bailBy as NpcId]: 4 },
        loyalty: { [run.bailBy as NpcId]: 3 },
      }).state;
    }
    persistRun({
      ...s,
      notices: [
        "The bail debt is paid — counted out, receipted, closed. Whoever fronted your freedom has their coin back, and the harbor files you under 'pays what they owe,' which is the closest thing Vesskar has to a sacrament.",
        ...s.notices,
      ].slice(0, 5),
    });
  };

  /** Run out on the bond: freedom now, priced in trust, heat, and the
   *  court's long memory. Whoever posted the money eats the loss. */
  const skipBail = () => {
    if (!run || !run.onBail) return;
    let s: GameState = {
      ...run,
      onBail: false,
      bailDebt: 0,
      rankScore: Math.max(0, run.rankScore - 15),
      heat: Math.max(run.heat, 85),
      sentence: 2 + Math.floor(run.bail / 40),
      flags: run.flags.includes("bail_skip") ? run.flags : [...run.flags, "bail_skip"],
      record: [
        ...run.record,
        { day: run.day, text: `Skipped out on bail of ${run.bail} gold. The bond is forfeit; the court will remember the shape of this.` },
      ],
    };
    let fallout = "Your own posted coin burns in the court's strongbox.";
    if (run.bailBy === "fen") {
      s = applyEffects(s, { npcs: { fen: -15 } }).state;
      fallout = "Fenwick Aldo eats the loss with a smile that will be quoted on the Row for a year — and your name enters his second set of books, the one with no numbers, only weather.";
    } else if (run.bailBy === "temple") {
      s = applyEffects(s, { factions: { temple: -8 }, npcs: { verity: -10 } }).state;
      fallout = "The Temple's surety burns. Sister Verity's next petition will not have your name in it — she will make sure the court knows why.";
    } else if (run.bailBy && run.bailBy !== "self") {
      const ally = run.bailBy as NpcId;
      s = applyEffects(s, { npcs: { [ally]: -18 }, loyalty: { [ally]: -15 } }).state;
      fallout = `${CAST.find((c) => c.id === ally)?.name ?? "Your ally"} loses every coin they posted for you — and learns, in public, exactly what the Warden's freedom was worth. ${cussLine(ally)}`;
    }
    s = addJournal(
      s,
      "Ran out on the bond",
      `I skipped. The money that bought my door is forfeit, the court has reissued the sentence with interest, and the harbor is updating its opinion of my word. ${fallout} Some doors only open once.`,
    );
    persistRun(s);
    setCourtText(
      `You run out on the bond. ${fallout} The court reissues your sentence — ${s.sentence} days — and the Watch's book opens to a fresh, hot page (heat ${Math.round(s.heat)}). When they catch you — and the harbor is very good at eventually — the bench will remember this shape.`,
    );
    scrollTop();
  };

  const run = save?.run ?? null;
  const scene = run ? sceneById(run.sceneId) : undefined;

  // Round thirty-two: the Iron grave guards EVERY door back into a
  // run — Continue on the title card, Load Ledger in the Saves card,
  // and the recap itself — not only the save-code restore. A copy of
  // an Iron Warden made into another ledger while they lived stays
  // shut after their death: the grave book is the union of every
  // ledger's stones on this device.
  const allIronGraves: IronTombstone[] = slots
    ? CAMPAIGN_SLOTS.flatMap((n) => slots[n]?.ironTombstones ?? [])
    : [];
  const ironBlockFor = (
    candidate: GameState | null | undefined,
  ): string | null =>
    candidate ? ironLoadBlock(allIronGraves, candidate) : null;

  // A result still waiting for its Continue tap is part of "exactly
  // where you left off": it is kept on the device and restored when
  // the same run, at the same decision count, comes back.
  useEffect(() => {
    try {
      if (outcome && run) {
        localStorage.setItem(
          `vesskar_outcome_${activeSlot}`,
          JSON.stringify({ decisions: run.decisions, outcome }),
        );
      } else if (!outcome) {
        localStorage.removeItem(`vesskar_outcome_${activeSlot}`);
      }
    } catch { /* outcome restore is a courtesy, never a dependency */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome]);
  useEffect(() => {
    // Restore only into an empty stage: a live outcome on screen is
    // never overwritten by the stored copy. (Written in the positive
    // form on purpose — nothing in this file "refuses while an
    // outcome is pending"; panels act, this effect restores.)
    if (run && !outcome) {
      const key = `${activeSlot}:${run.decisions}`;
      if (outcomeRestoredRef.current !== key) {
        outcomeRestoredRef.current = key;
        try {
          const raw = localStorage.getItem(`vesskar_outcome_${activeSlot}`);
          const parsed = raw
            ? (JSON.parse(raw) as { decisions?: number; outcome?: Outcome })
            : null;
          if (parsed && parsed.decisions === run.decisions && parsed.outcome) {
            setOutcome(parsed.outcome);
          }
        } catch { /* a stale or bent copy is simply ignored */ }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.decisions, activeSlot]);

  // Round twenty-eight: switching ledgers is a new decision point —
  // the resolution lock never follows the player across books.
  useEffect(() => {
    resolutionLockRef.current = "";
  }, [activeSlot]);

  // Round twenty-five: keyboard shortcuts on PC — numbers pick
  // choices, M home, Q quests shelf, Esc back/close. Never while
  // typing: the type-your-own box is always the player's.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      )
        return;
      if (screen === "game") {
        if (/^[1-9]$/.test(e.key)) {
          mainRef.current
            ?.querySelector<HTMLElement>(`[data-kbd="${e.key}"]`)
            ?.click();
        } else if (e.key === "m" || e.key === "M") {
          setScreen("title");
        } else if (e.key === "q" || e.key === "Q") {
          setPanelTab("city");
          mainRef.current?.scrollTo?.({ top: 0 });
        } else if (e.key === "Escape" && panelResult) {
          setPanelResult(null);
        }
      } else if (
        e.key === "Escape" &&
        run &&
        ["people", "codex", "honors", "settings", "tutorial", "help"].includes(
          screen,
        )
      ) {
        setScreen("game");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, panelResult, run]);
  const chapter = scene ? CHAPTERS[scene.chapter - 1] : undefined;
  const activeEvent = run ? randomEventById(run.pendingEvent) : undefined;

  const scrollTop = () => {
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };

  const startNewRun = (slotNum?: number) => {
    if (slotNum) setActiveSlot(slotNum);
    // A new Warden's first decision is a fresh decision point — the
    // round twenty-eight resolution lock starts clean with the run.
    resolutionLockRef.current = "";
    setFreshRun(true);
    setOutcome(null);
    setPanelResult(null);
    setEndingId(null);
    setConfirmRestart(false);
    setSetupName("");
    setSetupPast(null);
    setSetupPastCustom(null);
    setCourtText(null);
    setSetupDifficulty("normal");
    setSetupSeed("");
    // First-ever Wardens get the guided intro once. Anyone with a
    // finished run or a fallen Warden behind them is a veteran — the
    // harbor doesn't explain itself twice.
    let introSeen = true;
    try {
      introSeen = localStorage.getItem("vesskar_intro_seen") === "1";
    } catch { /* treat as seen */ }
    const anyHistory = slots
      ? CAMPAIGN_SLOTS.some(
          (n) =>
            (slots[n]?.endingsFound.length ?? 0) > 0 ||
            (slots[n]?.playerDeaths?.length ?? 0) > 0 ||
            (slots[n]?.runsCompleted ?? 0) > 0,
        )
      : false;
    setScreen(!introSeen && !anyHistory ? "intro" : "setup");
    scrollTop();
  };

  /** Round eleven: deal a fresh run its beginning. A typed harbor seed
   *  deals that exact shore on purpose; a blank one rolls fresh. This
   *  ledger's last opening is excluded from the roll — no two
   *  beginnings in a row, even by accident. Heir continuations never
   *  pass through here: a legacy keeps its own world. */
  const dealBeginning = (
    staged: GameState,
    classId: string | null,
  ): { state: GameState; openingId: string } => {
    const seed = cleanSeed(setupSeed) || rollSeed();
    const opening = setupOpeningId
      ? (OPENINGS.find((o) => o.id === setupOpeningId) ??
        pickOpening(seed, classId, staged.past, save?.lastOpeningId))
      : pickOpening(seed, classId, staged.past, save?.lastOpeningId);
    let state = applyRunStart(staged, seed, opening);
    // Round thirty-three: a Legacy Run. The descendant starts in a
    // harbor that remembers the line: the ancestor's name in the
    // press's memory, one heirloom in hand, the epithet spoken of
    // the blood, and a modest heat echo — printed at the forge
    // before anyone commits, never more than the page promised.
    if (setupLegacy && save?.legacySeed) {
      const seedLegacy = save.legacySeed;
      const heatEcho = seedLegacy.karma < 0 ? 10 : 4;
      state = {
        ...state,
        heat: Math.min(100, state.heat + heatEcho),
        reputation:
          seedLegacy.reputation >= 60
            ? Math.min(100, state.reputation + 4)
            : state.reputation,
        inventory: seedLegacy.heirloomId
          ? {
              ...state.inventory,
              [seedLegacy.heirloomId]:
                (state.inventory[seedLegacy.heirloomId] ?? 0) + 1,
            }
          : state.inventory,
        flags: [...state.flags, "legacy_run"],
        r33: {
          ...state.r33,
          legacy: {
            ancestors: [seedLegacy.name],
            heirloomId: seedLegacy.heirloomId,
            epithetEcho: seedLegacy.epithet,
            heatEcho,
          },
        },
      };
    }
    // New Game+ (round fourteen): after any finished run on this
    // device, the next Warden may carry one legacy modifier — the
    // harbor remembers its Wardens, and the remembering has a price
    // list, in both directions.
    if ((save?.runsCompleted ?? 0) > 0 && setupNgPlus !== "none") {
      if (setupNgPlus === "purse") state = { ...state, gold: state.gold + 30 };
      if (setupNgPlus === "scarred") state = { ...state, power: Math.min(100, state.power + 5), health: 90 };
      if (setupNgPlus === "known") state = { ...state, reputation: Math.min(100, state.reputation + 8) };
      if (setupNgPlus === "marked") state = { ...state, gold: state.gold + 40, heat: Math.min(100, state.heat + 15) };
      state = { ...state, flags: [...state.flags, `ngplus_${setupNgPlus}`] };
    }
    // Round thirty-three: the Wide Harbor's boards stand dealt from
    // the first morning — the opening's anchor posts the run's first
    // thread (refreshBoard's day-one rule), the contract wall fills,
    // and the bounty book opens, so a new Warden's harbor is already
    // at work before the first dawn turns.
    state = refreshBoard(state, Math.random);
    state = refreshBounties(state, Math.random);
    return { state, openingId: opening.id };
  };

  const pickClass = (cls: ClassDef) => {
    if (!save) return;
    if (freshRun || !run) {
      // A new Warden is built whole: name, past, difficulty, then the
      // class's strengths, then the past's old debts and friendships,
      // then the difficulty's opening bargain (Story starts richer,
      // Hardcore starts leaner — the economy keeps its side of the deal).
      let base = initialState();
      base = {
        ...base,
        wardenName: setupName.trim().slice(0, 40),
        past: setupPastCustom ? "custom" : (setupPast?.id ?? null),
        pastText: setupPastCustom ? setupPastCustom.text.trim().slice(0, 300) : "",
        difficulty: setupDifficulty,
        identity: identityFromSetup(),
        r32: { ...base.r32, iron: setupIron },
      };
      const { state: withClass } = applyEffects(base, cls.start);
      let staged: GameState = { ...withClass, playerClass: cls.id };
      if (setupPastCustom) {
        const echo = CUSTOM_PAST_ECHOES.find((e) => e.id === setupPastCustom.echo);
        if (echo) {
          const { state: withEcho } = applyEffects(staged, echo.start);
          staged = withEcho;
        }
      } else if (setupPast) {
        const { state: withPast } = applyEffects(staged, setupPast.start);
        staged = withPast;
      }
      if (setupDifficulty === "story") {
        staged = { ...staged, gold: staged.gold + 20 };
      } else if (setupDifficulty === "hardcore") {
        staged = { ...staged, gold: Math.max(0, staged.gold - 10) };
      }
      const dealt = dealBeginning(staged, cls.id);
      persist({
        run: dealt.state,
        endingsFound: save.endingsFound,
        playerDeaths: save.playerDeaths ?? [],
        lastOpeningId: dealt.openingId,
      });
    } else {
      const { state: withStart } = applyEffects(run, cls.start);
      persistRun({ ...withStart, playerClass: cls.id });
    }
    setScreen("game");
    scrollTop();
  };

  /** A build forged by the player instead of a preset class: the
   *  forge's point pool and caps (game/round5.ts) keep it honest —
   *  what it buys is exactly what a preset's strengths cost. */
  const pickCustomBuild = (build: CustomBuildDef) => {
    if (!save) return;
    if (buildReady(build)) return;
    if (freshRun || !run) {
      let base = initialState();
      base = {
        ...base,
        wardenName: setupName.trim().slice(0, 40),
        past: setupPastCustom ? "custom" : (setupPast?.id ?? null),
        pastText: setupPastCustom ? setupPastCustom.text.trim().slice(0, 300) : "",
        difficulty: setupDifficulty,
        identity: identityFromSetup(),
        r32: { ...base.r32, iron: setupIron },
      };
      const { state: withBuild } = applyEffects(base, buildStartEffects(build));
      let staged: GameState = {
        ...withBuild,
        playerClass: "custom",
        customBuild: build,
        skills: [...build.skills],
        skillPoints: 0,
      };
      if (setupPastCustom) {
        const echo = CUSTOM_PAST_ECHOES.find((e) => e.id === setupPastCustom.echo);
        if (echo) {
          const { state: withEcho } = applyEffects(staged, echo.start);
          staged = withEcho;
        }
      } else if (setupPast) {
        const { state: withPast } = applyEffects(staged, setupPast.start);
        staged = withPast;
      }
      if (setupDifficulty === "story") {
        staged = { ...staged, gold: staged.gold + 20 };
      } else if (setupDifficulty === "hardcore") {
        staged = { ...staged, gold: Math.max(0, staged.gold - 10) };
      }
      const dealt = dealBeginning(staged, "custom");
      persist({
        run: dealt.state,
        endingsFound: save.endingsFound,
        playerDeaths: save.playerDeaths ?? [],
        lastOpeningId: dealt.openingId,
      });
    } else {
      const { state: withStart } = applyEffects(run, buildStartEffects(build));
      persistRun({
        ...withStart,
        playerClass: "custom",
        customBuild: build,
        skills: [...new Set([...run.skills, ...build.skills])],
      });
    }
    setScreen("game");
    scrollTop();
  };

  /** Round thirty-three: what a finished run leaves in the ledger
   *  for the roads that come after — a Legacy seed for descendants,
   *  and (on death) the Undertide's own record of the fallen. */
  const legacySeedOf = (finalState: GameState) => ({
    name: finalState.wardenName || "The Unnamed Warden",
    classId: finalState.playerClass,
    epithet: epithetById(finalState.r33.epithet)?.name ?? "",
    heirloomId:
      Object.entries(finalState.inventory).find(([, q]) => q > 0)?.[0] ?? "",
    karma: finalState.karma,
    reputation: finalState.reputation,
    // A legacy of a legacy remembers both: the line's depth counts
    // every ancestor the run itself carried.
    generation: finalState.generation + finalState.r33.legacy.ancestors.length,
  });

  const finishRun = (finalState: GameState) => {
    if (!save) return;
    lastRunRef.current = finalState;
    const id = resolveEnding(finalState);
    const found =
      id !== "ferryman" && !save.endingsFound.includes(id)
        ? [...save.endingsFound, id]
        : save.endingsFound;
    // The gallery keeps the Warden who earned each ending, and when.
    // The hidden ending earns its record only now — in the moment it
    // is actually found. Before this moment it left no trace at all.
    const record: EndingRecord = {
      id,
      foundAt: new Date().toISOString(),
      wardenName: finalState.wardenName || "The Unnamed Warden",
      classId: finalState.playerClass,
      day: finalState.day,
      buildName: finalState.customBuild?.name,
    };
    persist({
      run: null,
      endingsFound: found,
      playerDeaths: save.playerDeaths ?? [],
      endingRecords: record
        ? [...(save.endingRecords ?? []).filter((r) => r.id !== id), record]
        : (save.endingRecords ?? []),
      // The Hall of Wardens gains a name: later runs on this device
      // will hear of this Warden — legend or warning, as earned.
      hallOfWardens: [
        ...(save.hallOfWardens ?? []),
        {
          name: finalState.wardenName || "The Unnamed Warden",
          classId: finalState.playerClass,
          endingId: id,
          day: finalState.day,
          karma: finalState.karma,
          reputation: finalState.reputation,
          line: hallWardenLine(id, finalState.karma, finalState.reputation, finalState.r20?.pressBook.length ?? 0),
        },
      ].slice(-24),
      runsCompleted: (save.runsCompleted ?? 0) + 1,
      // Round thirty-three: every ending leaves a Legacy seed — a
      // descendant can take up the line from the forge.
      legacySeed: legacySeedOf(finalState),
      secretFound: (save.secretFound ?? false) || id === "ferryman",
      feats:
        finalState.deaths.length === 0 &&
        !(save.feats ?? []).includes("no_blood")
          ? [...(save.feats ?? []), "no_blood"]
          : (save.feats ?? []),
    });
    setEndingId(id);
    setOutcome(null);
    setScreen("ending");
    scrollTop();
  };

  /** Hardcore's bargain, collected: the run ends here, the Warden's
   *  name goes on this ledger's memorial roll, and the slot is cleared
   *  for whoever the harbor chooses next. */
  const diePermanently = (finalState: GameState) => {
    if (!save) return;
    lastRunRef.current = finalState;
    // Round thirty-three: the dead arrive in the Undertide through
    // this same door. The fallen run is held for the death screen's
    // stages — its own record (karma, deeds, whispers bought in
    // life) is the braid the stages are judged by. An Iron Warden's
    // record is written too, but their road back is sealed.
    const fallen: GameState = {
      ...finalState,
      r33: {
        ...finalState.r33,
        hell: {
          ...finalState.r33.hell,
          stage: 0,
          attempts: 0,
          inHell: true,
          enteredDay: finalState.day,
          revengeTarget:
            finalState.villainId && finalState.villainId !== "warden"
              ? finalState.villainId
              : "",
        },
      },
    };
    setHellFallen(fallen);
    setHellNote("");
    const record: PlayerDeathRecord = {
      name: finalState.wardenName || "The Unnamed Warden",
      classId: finalState.playerClass,
      pastId: finalState.past,
      day: finalState.day,
      decisions: finalState.decisions,
      cause: finalState.flags.includes("starved_death")
        ? "Starved — the oldest death in the harbor, in a city full of food. The body spent itself at an empty table, and no infirmary argues with an empty table"
        : finalState.flags.includes("natural_death")
        ? `Died a natural death at ${Math.floor(finalState.wardenAge)} — old age or the fever, in their own bed. No difficulty setting argues with that collector`
        : finalState.flags.includes("partner_betrayal")
          ? "An 'accident' — arranged, the inquiry later showed, by the person who stood to collect on their life. The slyest knife in Vesskar is a signature on a policy"
          : finalState.flags.includes("mortal_wound")
          ? "Cut down in the dark — a grudge, collected. Murder permits no second dawn either"
          : "Fell to their wounds — Hardcore permits no second dawn",
      buildName: finalState.customBuild?.name,
      pastText: finalState.past === "custom" ? finalState.pastText : undefined,
    };
    persist({
      run: null,
      fallenRun: fallen,
      endingsFound: save.endingsFound,
      playerDeaths: [...(save.playerDeaths ?? []), record],
      hallOfWardens: [
        ...(save.hallOfWardens ?? []),
        {
          name: finalState.wardenName || "The Unnamed Warden",
          classId: finalState.playerClass,
          endingId: "permadeath",
          day: finalState.day,
          karma: finalState.karma,
          reputation: finalState.reputation,
          line: hallWardenLine("permadeath", finalState.karma, finalState.reputation, finalState.r20?.pressBook.length ?? 0),
        },
      ].slice(-24),
      runsCompleted: (save.runsCompleted ?? 0) + 1,
      // Round thirty-three: the Undertide's chronicle receives the
      // fallen — Iron and otherwise — and a Legacy seed is left for
      // the descendant who may take up the line.
      hellRoads: {
        ...(save.hellRoads ?? {}),
        [ironWardenKey(finalState)]: {
          name: finalState.wardenName || "The Unnamed Warden",
          classId: finalState.playerClass,
          stage: 0,
          karma: finalState.karma,
          day: finalState.day,
          iron: !!finalState.r32?.iron,
          returned: false,
        },
      },
      legacySeed: legacySeedOf(finalState),
      // Round thirty-two: an Iron Warden's death cuts the grave
      // into the ledger book. From this write on, no save of this
      // Warden from before the death — here or in any code — opens
      // again. The heir still inherits the world whole.
      ironTombstones: finalState.r32?.iron
        ? [
            ...(save.ironTombstones ?? []),
            {
              key: ironWardenKey(finalState),
              name: finalState.wardenName || "The Unnamed Warden",
              day: finalState.day,
              epitaph: ironEpitaph(finalState),
            },
          ].slice(-24)
        : (save.ironTombstones ?? []),
    });
    setEndingId("permadeath");
    setOutcome(null);
    setScreen("death");
    scrollTop();
  };

  /** The story is over; the life is not. From any ending, the Warden
   *  may keep living in Vesskar — no main mission, just family,
   *  business, factions, grudges, and time — in the same save. */
  const continueLiving = () => {
    const lr = lastRunRef.current;
    if (!lr || !save) return;
    persist({
      ...save,
      run: {
        ...normalizeRun(lr),
        freeMode: true,
        sceneId: "free_hub",
        pendingEvent: null,
        arrestPending: false,
      },
    });
    setEndingId(null);
    setOutcome(null);
    setScreen("game");
    scrollTop();
  };

  /** Death is not the end of a line. A grown child takes the seal in
   *  the same world — inheriting the family's standing, property,
   *  businesses, grudges, and the harbor's whole memory of their
   *  parent. The fallen Warden stays on the memorial roll. */
  const continueAsHeir = (childId: string) => {
    const lr = lastRunRef.current;
    if (!lr || !save) return;
    const heir = heirState(normalizeRun(lr), childId);
    if (!heir) return;
    resolutionLockRef.current = "";
    // The heir is a new person: their own answer on children, their
    // own policy (or none), their own Watch file. The world's book
    // carries; the personal book starts clean.
    persist({ ...save, run: inheritLineBook(heir), fallenRun: null });
    setHellFallen(null);
    setEndingId(null);
    setOutcome(null);
    setScreen("game");
    scrollTop();
  };

  /** Round fourteen: the will's named heir — no blood, all choice.
   *  When a Warden dies with no grown child but a will naming a
   *  living soul, that soul may take up the seal by paper: the
   *  property, the businesses, and the grudges transfer, and the
   *  bloodline's ending is recorded as what it is — an ending the
   *  Warden planned for, not an accident of the harbor. */
  const continueAsNamedHeir = (npcId: string) => {
    const lr = lastRunRef.current;
    if (!lr || !save) return;
    const heir = namedHeirState(normalizeRun(lr), npcId);
    if (!heir) return;
    resolutionLockRef.current = "";
    persist({ ...save, run: heir, fallenRun: null });
    setHellFallen(null);
    setEndingId(null);
    setOutcome(null);
    setScreen("game");
    scrollTop();
  };

  /** Round thirty-three: walk one of the Undertide's seven stages
   *  with the fallen Warden's own record. Progress is written to
   *  the ledger's hell-roads book as it is earned — the stages are
   *  the dead's own road, and no Iron oath is ever offered this
   *  door (the death screen seals it before this can be called). */
  /** Version 38: the typed box stands on the death screen too.
   *  Words spoken in the Undertide are never silently dropped:
   *  a climb is attempted, anything else is written into the
   *  fallen Warden's own chronicle and journal and answered. */
  const submitDeathText = () => {
    const text = deathText.trim();
    if (!text) return;
    const fallen = hellFallen ?? save?.fallenRun ?? null;
    const wantsClimb = /\b(climb|attempt|stage|ascend|rise|return|walk the|go up)\b/i.test(text);
    if (
      fallen &&
      wantsClimb &&
      !fallen.r32?.iron &&
      fallen.karma < 25 &&
      fallen.r33.hell.stage < 7
    ) {
      setDeathText("");
      attemptHellStage();
      return;
    }
    if (fallen && save) {
      const recorded: GameState = {
        ...fallen,
        chronicle: [
          ...fallen.chronicle,
          {
            chapter: 3,
            sceneTitle: "The Undertide",
            action: `“${text}”`,
            outcome: "Spoken in the drowned country, where the water keeps every word.",
            freeform: true,
          },
        ],
        journal: [
          ...fallen.journal,
          {
            day: fallen.day,
            title: "Words in the Undertide",
            text: `“${text}” — said on the far shore, and kept.`,
          },
        ],
      };
      setHellFallen(recorded);
      persist({ ...save, fallenRun: recorded });
    }
    setHellNote(
      fallen?.r32?.iron
        ? `“${text}” — the Iron oath seals the road back, but it does not seal your mouth. The drowned country heard you, and the chronicle keeps the words.`
        : `“${text}” — the water takes the words and gives back silence, which in the Undertide counts as an answer. They are written in your chronicle, where the dead keep what matters.`,
    );
    setDeathText("");
  };

  const attemptHellStage = () => {
    if (!hellFallen || !save) return;
    const res = attemptStage(hellFallen, Math.random);
    setHellFallen(res.state);
    setHellNote(res.note);
    persist({
      ...save,
      fallenRun: res.state,
      hellRoads: {
        ...(save.hellRoads ?? {}),
        [ironWardenKey(res.state)]: {
          name: res.state.wardenName || "The Unnamed Warden",
          classId: res.state.playerClass,
          stage: res.state.r33.hell.stage,
          karma: res.state.karma,
          day: res.state.day,
          iron: !!res.state.r32?.iron,
          returned: false,
        },
      },
    });
  };

  /** Round thirty-three: all seven stages stand passed — the soul
   *  returns to true life in the same world, as a Ghost: titled on
   *  the card and in every roster, with the harbor's dread to build
   *  and a killer to hunt, if revenge is what carried them. */
  const returnAsGhost = () => {
    const fallen = hellFallen;
    if (!fallen || !save) return;
    const ghostRun = normalizeRun({
      ...fallen,
      health: 60,
      freeMode: true,
      sceneId: "free_hub",
      pendingEvent: null,
      arrestPending: false,
      r33: {
        ...fallen.r33,
        hell: { ...fallen.r33.hell, stage: 7, inHell: false, ghost: true },
      },
    });
    persist({
      ...save,
      run: ghostRun,
      fallenRun: null,
      hellRoads: {
        ...(save.hellRoads ?? {}),
        [ironWardenKey(fallen)]: {
          name: fallen.wardenName || "The Unnamed Warden",
          classId: fallen.playerClass,
          stage: 7,
          karma: fallen.karma,
          day: fallen.day,
          iron: !!fallen.r32?.iron,
          returned: true,
        },
      },
    });
    setHellFallen(null);
    setHellNote("");
    setEndingId(null);
    setOutcome(null);
    setScreen("game");
    scrollTop();
  };

  const advance = (nextState: GameState, next: string, skipEventRoll = false) => {
    if (!save) return;
    if (next === "ENDING") {
      finishRun(nextState);
      return;
    }
    // Round eleven: the seeded chapter-one detour. A detour scene's
    // choices leave by DETOUR_EXIT, which rejoins the spine where the
    // detour was dealt; and the road into the spine bends through the
    // detour exactly once, when this run's seed dealt one. The spine
    // itself — Pip, Mara, the grain, the raid, the bell — never moves.
    if (next === "DETOUR_EXIT") {
      next = detourExit(nextState.detourSlot);
    } else if (
      nextState.detourId &&
      !nextState.flags.includes("detour_done") &&
      ((nextState.detourSlot === "early" && next === "grain_shortage") ||
        (nextState.detourSlot === "late" && next === "bell_storm"))
    ) {
      next = nextState.detourId;
    }
    let moved: GameState = { ...nextState, sceneId: next };
    // A chapter's turn earns a line in the Warden's own hand.
    if (CHAPTER_STARTS.has(next) && next !== "arrival") {
      const sc = sceneById(next);
      moved = addJournal(
        moved,
        `Chapter ${sc?.chapter ?? ""} — ${sc?.title ?? "A new page"}`,
        "The story turns a page whether I'm ready or not. Whatever I was in the chapters behind me, the harbor has finished deciding what to call it. What happens next gets written in a different ink — I've felt the pen change hands.",
      );
    }
    // The law keeps its own ledger: at real heat, the Watch stops
    // waiting for dawn. Arrest interrupts the story — trial first,
    // then fines or the Salt Cells — and the record follows you out.
    if (
      !moved.arrestPending &&
      moved.sentence === 0 &&
      moved.decisions >= 3 &&
      moved.day > moved.r30.sanctuaryUntil &&
      effectiveHeat(moved) >= 65 &&
      Math.random() <
        (effectiveHeat(moved) >= 90 ? 0.45 : effectiveHeat(moved) >= 75 ? 0.3 : 0.15)
    ) {
      moved = {
        ...moved,
        arrestPending: true,
        // Round seventeen: every arrest begins with the standoff —
        // the Watch comes to arrest, and how the Warden meets them
        // (quietly, fighting, or over the rooftops) is the Warden's
        // own choice, remembered by the bench.
        r17: { ...moved.r17, arrestManner: "pending" as const },
        journal: [
          ...moved.journal,
          {
            day: moved.day,
            title: "Taken",
            text: "The Watch came for me in the open, with witnesses and a warrant and my name spelled right. Whatever the harbor thinks of me, the law has its own arithmetic — and mine had run out of small numbers.",
          },
        ].slice(-40),
      };
    }
    if (
      !skipEventRoll &&
      !moved.pendingEvent &&
      !moved.arrestPending &&
      moved.decisions >= 2 &&
      Math.random() < eventChance(moved) * eventFrequencyFactor(settings.eventFrequency)
    ) {
      const ev = pickRandomEvent(moved);
      if (ev) {
        moved = {
          ...moved,
          pendingEvent: ev.id,
          recentEvents: [ev.id, ...moved.recentEvents].slice(0, 3),
        };
      }
    }
    moved = withDetail(moved, "street", 0.3);
    persist({
      run: moved,
      endingsFound: save.endingsFound,
      playerDeaths: save.playerDeaths ?? [],
    });
    setOutcome(null);
    setPanelResult(null);
    setFreeText("");
    setFreeError(null);
    scrollTop();
  };

  /** Stand trial before the bench the harbor's standings choose. The
   *  verdict lands on the Warden's record forever; the judge's standing
   *  ruling moves factions whether the Warden walks or not — judges
   *  matter in Vesskar even when you never see the inside of a cell. */
  const resolveTrial = (plea: PleaId) => {
    if (!run || !save) return;
    const judge = judgeFor(run);
    // Round seventeen: the manner of the Warden's coming is read
    // before the charge — compliance warms the bench's arithmetic,
    // resistance cools it. Judges remember.
    const manner = trialMannerModifier(run);
    const charge = chargeFor(run.heat, run.record.length);
    const verdict = judgeTrial({
      judge,
      plea,
      reputation: run.reputation,
      karma: run.karma,
      power: effectivePower(run),
      wealth: run.wealth,
      gold: run.gold,
      heat: Math.max(0, Math.min(100, run.heat + manner.heatAdjust + framedEvidenceHeat(run))),
      recordCount: run.record.length,
      factions: run.factions,
      roll: Math.random(),
    });
    const law = LAWS.find((l) => l.id === charge.lawId);
    let next: GameState = {
      ...run,
      arrestPending: false,
      r17: { ...run.r17, arrestManner: "" },
    };
    let verdictLine: string;
    // Taken again while out on bail: the bond is forfeit before the
    // new charge is even read — and whoever posted it eats the loss.
    let forfeitNote = "";
    if (run.onBail) {
      const poster =
        run.bailBy === "fen"
          ? "Fenwick Aldo"
          : run.bailBy === "temple"
            ? "the Bell Temple"
            : run.bailBy && run.bailBy !== "self"
              ? (CAST.find((c) => c.id === run.bailBy)?.name ?? "your ally")
              : "you";
      forfeitNote = `\n\nFirst, the matter of the bail: you were taken again while out on a bond of ${run.bail} gold posted by ${poster}. The bond is forfeit. ${poster === "you" ? "Your own coin burns." : `${poster} loses every coin of it — and the harbor watches what that does to the two of you.`} The bench notes the shape of it before the new charge is read.`;
      next = {
        ...next,
        onBail: false,
        bailBy: "",
        bailDebt: 0,
        flags: next.flags.includes("bail_skip")
          ? next.flags
          : [...next.flags, "bail_skip"],
        record: [
          ...next.record,
          {
            day: next.day,
            text: `Bail of ${run.bail} gold forfeited — taken again while out on ${poster === "you" ? "your own" : `${poster}'s`} bond.`,
          },
        ],
      };
      if (run.bailBy === "fen") {
        next = applyEffects(next, { npcs: { fen: -8 } }).state;
      } else if (run.bailBy === "temple") {
        next = applyEffects(next, { factions: { temple: -4 } }).state;
      } else if (run.bailBy && run.bailBy !== "self") {
        next = applyEffects(next, {
          npcs: { [run.bailBy as NpcId]: -10 },
          loyalty: { [run.bailBy as NpcId]: -8 },
        }).state;
      }
    }
    if (verdict.verdict === "acquitted") {
      // Restitution acquits, but the coin still moves (Version 38).
      const paid = Math.min(next.gold, verdict.fine);
      next = { ...next, gold: next.gold - paid, heat: 15, bail: 0, bailDenied: false };
      if (paid < verdict.fine) {
        next = { ...next, sentence: 1 };
        verdictLine = `acquitted on restitution of ${verdict.fine} gold (paid ${paid}) — the unpaid rest became a day in the Salt Cells`;
      } else {
        verdictLine =
          verdict.fine > 0
            ? `acquitted — restitution of ${verdict.fine} gold paid, the book closed`
            : "acquitted — the book closed";
      }
    } else if (verdict.verdict === "fined") {
      const paid = Math.min(next.gold, verdict.fine);
      next = { ...next, gold: next.gold - paid, heat: 30 };
      if (paid < verdict.fine) {
        next = { ...next, sentence: 1 };
        verdictLine = `fined ${verdict.fine} gold (paid ${paid}) — the unpaid rest became a day in the Salt Cells`;
      } else {
        next = { ...next, bail: 0, bailDenied: false };
        verdictLine = `fined ${verdict.fine} gold`;
      }
    } else {
      next = { ...next, sentence: verdict.days, schemes: 0 };
      verdictLine =
        verdict.days >= LIFE_SENTENCE_DAYS
          ? "sentenced to LIFE in the Salt Cells — no release date on the book"
          : `sentenced to ${verdict.days} days in the Salt Cells`;
      if (verdict.days >= LIFE_SENTENCE_DAYS) {
        next = {
          ...next,
          r30: { ...next.r30, lifeSentence: true },
        };
      }
    }
    // A sentence means a bail hearing happens in the same breath: the
    // bench sets the price of the door — or refuses it.
    let bailNote = "";
    if (next.sentence >= LIFE_SENTENCE_DAYS) {
      // No coin in the harbor bonds out a life sentence. The doors
      // that remain are the life inside — and the wall.
      next = { ...next, bail: 0, bailDenied: true };
      bailNote =
        "\n\nBail is not offered. There is no sum the court will name against a life sentence — the Salt Cells screen holds what remains: the life inside, served day by day, and the wall, which is always there for those who can find its seams.";
      verdictLine += " — bail not offered on a life sentence";
    } else if (next.sentence > 0) {
      const terms = bailFor({
        judge,
        lawId: charge.lawId,
        days: next.sentence,
        heat: run.heat,
        recordCount: run.record.length,
        karma: run.karma,
        skippedBefore: next.flags.includes("bail_skip"),
      });
      next = { ...next, bail: terms.amount, bailDenied: terms.denied };
      bailNote = `\n\n${terms.text}${terms.denied ? "" : " The Salt Cells screen holds your options — your own coin, an ally's, the Temple's surety, or Fenwick Aldo's fronted bond."}`;
      verdictLine += terms.denied ? " — bail denied" : ` — bail set at ${terms.amount} gold`;
    }
    next = {
      ...next,
      record: [
        ...next.record,
        {
          day: next.day,
          text: `Tried before ${judge.name} (${judge.title}) under ${law?.name ?? "the harbor's law"}: ${verdictLine}.`,
        },
      ],
    };
    // Round thirty-one: if this trial was a planted case come due,
    // the framing book settles with the verdict — a sentence means
    // the frame held (and can still be exposed from inside), an
    // acquittal collapses the plant, and a collapse under heavy
    // pressure blows back onto the framer at once.
    next = onPlayerTried(next, verdict.verdict, verdict.days);
    const ruled = applyEffects(next, judge.rulingEffects);
    next = addJournal(
      ruled.state,
      `Before ${judge.name}`,
      `${verdict.text} The court also ruled, for the whole harbor: ${judge.rulingText}`,
    );
    persistRun(next);
    setCourtText(`${manner.line ? `${manner.line}\n\n` : ""}${verdict.text}${forfeitNote}${bailNote}\n\nThe bench also rules: ${judge.rulingText}`);
    scrollTop();
  };

  /** Round seventeen — the standoff at the moment of arrest. The
   *  Watch comes to ARREST, per Commissioner Vale's doctrine; what
   *  happens next is the Warden's choice, and the bench will hear
   *  of it. A successful resistance or flight ends the arrest
   *  outright; compliance and capture alike lead inside, to the
   *  pleas — at different temperatures. */
  const resolveStandoff = (choice: "comply" | "resist" | "flee") => {
    if (!run || !save) return;
    const res = standoff(run, choice);
    let next = res.state;
    if (!next.arrestPending) {
      // Fought off or gone over the rooftops: the arrest is over,
      // the harbor has the story, and play resumes under the heat.
      next = {
        ...next,
        notices: [res.note, ...next.notices].slice(0, 5),
      };
      persistRun(next);
      setCourtText(null);
    } else {
      persistRun(next);
      setCourtText(res.note);
    }
    scrollTop();
  };

  /** Round seventeen — a day (or a door) inside a captivity. The
   *  Warden is held — for ransom, or as bait — and the room is
   *  playable: endure it while the world turns, talk, climb, pay,
   *  or wait on the people who love you. Mirrors the Salt Cells'
   *  contract exactly: every endured day runs the harbor a full
   *  dawn forward, clocks and all. */
  const captiveAct = (actionId: string) => {
    if (!run || !save || run.r17.capture?.who !== "warden") return;
    const cap = run.r17.capture;
    let next: GameState = { ...run };
    let text: string;
    if (actionId === "negotiate") {
      const res = captiveNegotiate(next);
      next = res.state;
      text = res.note;
      persistRun(next);
      setCourtText(text);
      scrollTop();
      return;
    }
    if (actionId === "pay") {
      const res = captivePayOwn(next);
      next = res.state;
      text = res.note;
      persistRun(next);
      setCourtText(text);
      scrollTop();
      return;
    }
    if (actionId === "word") {
      const res = captiveSendWord(next);
      next = res.state;
      text = res.note;
      persistRun(next);
      setCourtText(text);
      scrollTop();
      return;
    }
    if (actionId === "escape") {
      const res = captiveEscape(next);
      next = res.state;
      text = res.note;
      if (!next.r17.capture) {
        persistRun(next);
        setCourtText(text);
        scrollTop();
        return;
      }
      // A failed attempt still costs the day.
    } else if (actionId === "endure") {
      next = applyEffects(next, { health: 2, fatigue: 6 }).state;
      text =
        cap.kind === "bait"
          ? "You endure it the way bait endures: visibly, patiently, memorizing the room — every voice, every hour, every seam. Somewhere out there a trap is being finished. In here, so are you."
          : "You endure it like a creditor's guest: eat what's given, learn the room, count the guards' kindnesses and debts. Captors relax around a prisoner who seems settled. Seeming is a tool. So is the day they're giving you.";
    } else {
      return;
    }
    // A day inside: the world takes a whole dawn without you —
    // and the captor's clock is part of the world.
    let s: GameState = { ...next, phase: 3, fatigue: Math.min(100, next.fatigue + 8) };
    s = tickDecision(s);
    const settled = settleState(s);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    s = settled.state;
    if (!s.r17.capture) {
      text = `${text}\n\nAnd in the turning of that day, the captivity ended — the dawn's own arithmetic, written above. You are out, and the harbor has moved, and so has everything the room was holding back.`;
    }
    persistRun(withDetail(s, "prison", 0.5));
    setCourtText(text);
    scrollTop();
  };

  /** A day inside the Salt Cells — or a guard bribed, which passes no
   *  day. Every served day runs the world a full dawn forward without
   *  the Warden: deadlines, weather, the rival, all of it moves. */
  const prisonAct = (actionId: string) => {
    if (!run || !save || run.sentence <= 0) return;
    // Round thirty: the old road over the wall now runs through the
    // attempt budget like every other road — two tries, then a week.
    if (actionId === "escape") {
      const wall = ESCAPE_ROUTES.find((r) => r.id === "wall")!;
      prisonEscapeAct(attemptEscape(run, wall, Math.random, null));
      return;
    }
    let next: GameState = { ...run };
    let text: string;
    if (actionId === "quiet") {
      next = { ...next, health: Math.min(100, next.health + 3), r30: { ...next.r30, goodBehavior: next.r30.goodBehavior + 1 } };
      text = "You keep your head down and your hands visible, mend a little in the quiet, and let the day pass through you like weather. The guards note it — a good-behavior mark, and so, eventually, does the court.";
    } else if (actionId === "work") {
      next = { ...next, gold: next.gold + 4, r30: { ...next.r30, goodBehavior: next.r30.goodBehavior + 1 } };
      text = "Salt in your boots, salt in your lungs, 4 gold of redeemed scrip in your pocket at the end of it. The yard boss calls you 'Warden' without irony, which inside is a kind of rank — and the shift earns a good-behavior mark.";
    } else if (actionId === "tend") {
      const applied = applyEffects(next, { karma: 3, factions: { temple: 2 } });
      next = { ...applied.state, r30: { ...applied.state.r30, goodBehavior: applied.state.r30.goodBehavior + 1 } };
      text = "The fever ward has no healer, so it has you. By nightfall two men are breathing easier and the whole cell-block knows whose hands did it — and the court hears of it: a good-behavior mark.";
    } else if (actionId === "scheme") {
      next = { ...next, schemes: Math.min(5, next.schemes + 1) };
      text = `Old Tammas talks for an hour about a culvert, a tide, and a stone that sings hollow. You commit it all to memory. (${next.schemes} preparation${next.schemes === 1 ? "" : "s"} laid)`;
    } else if (actionId === "escape") {
      if (Math.random() < escapeChance(run.schemes, combatProfile(run).melee)) {
        next = {
          ...next,
          sentence: 0,
          schemes: 0,
          bail: 0,
          bailDenied: false,
          heat: 88,
          flags: next.flags.includes("escaped_cells")
            ? next.flags
            : [...next.flags, "escaped_cells"],
        };
        next = addJournal(next, "Over the wall", "The stone sang hollow and the culvert ran cold, and then there were stars. I am out, and I am the most wanted Warden in Vesskar, and both of those facts will follow me into every room from now on.");
        persistRun(next);
        setCourtText("The stone sings hollow. The culvert runs cold and black and then — air, stars, the harbor smelling like freedom and tar. You are out. You are also, now and formally, the most wanted Warden in Vesskar.");
        scrollTop();
        return;
      }
      next = {
        ...next,
        sentence: next.sentence + 1,
        schemes: 0,
        health: Math.max(1, next.health - violenceTaken(8, run.skills)),
      };
      text = "Boots on gravel where no boots should be. The wall is taller coming down under guard hands, and the sentence is a day longer for the view. The yard will dine on the story for a week.";
    } else if (actionId === "bribe") {
      if (run.gold < 20) return;
      next = { ...next, gold: next.gold - 20, sentence: Math.max(0, next.sentence - 1) };
      if (next.sentence === 0) {
        next = { ...next, heat: 35, bail: 0, bailDenied: false };
        persistRun(next);
        setCourtText("The gold passes through the bars at the right hour, and so — a day later, on paper that was always in order — do you. The gate shuts behind you like a full stop.");
      } else {
        persistRun(next);
        setCourtText("The gold passes through the bars at the right hour. By morning, one day of your sentence has been misfiled into somebody else's century.");
      }
      scrollTop();
      return;
    } else {
      return;
    }
    // A served day: the world takes a whole dawn without you.
    let s: GameState = { ...next, phase: 3, fatigue: Math.min(100, next.fatigue + 10) };
    s = tickDecision(s);
    const settled = settleState(s);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    // A failed escape's added day replaces the day just served — the
    // wall costs you the day AND the attempt.
    s = {
      ...settled.state,
      sentence:
        actionId === "escape"
          ? settled.state.sentence
          : Math.max(0, settled.state.sentence - 1),
    };
    if (s.sentence === 0) {
      s = {
        ...s,
        heat: 35,
        bail: 0,
        bailDenied: false,
        flags: s.flags.includes("served_time") ? s.flags : [...s.flags, "served_time"],
      };
      s = addJournal(s, "Released", "The gate, the light, the harbor going about its business as if I'd never left it. It did leave me, though — a sentence's worth of days I'll never get back, spent by a city that didn't wait.");
      text = `${text}\n\nAnd with that day served, the sentence is done. The gate opens onto a harbor that moved on without you — and a book thinned to heat 35, watched but not hunted. ${releaseNote(s, daysServedOf(s))}`;
    }
    persistRun(withDetail(s, "prison", 0.5));
    setCourtText(text);
    scrollTop();
  };

  /** Days served so far this sentence, read off the court's own
   *  record — the entry that opened the book on this stay. */
  const daysServedOf = (s: GameState): number => {
    const opener = [...s.record]
      .reverse()
      .find((r) => r.text.includes("Tried before") || r.text.includes("surrendered on a book"));
    return opener ? Math.max(1, s.day - opener.day + 1) : 1;
  };

  /** Round thirty: an escape attempt, from either the old road's
   *  button or the prison-life panel's roads. Success starts now —
   *  no dawn is served for a day that ends outside. Failure (or a
   *  stated refusal) is handled by the budget's own words; a real
   *  attempt costs the day, a refusal costs nothing. */
  const prisonEscapeAct = (result: PanelResult) => {
    if (!run) return;
    if (result.state === run) {
      // A refusal — the budget, the solitary box, a closed road.
      // The reason is the whole result; no day is charged for it.
      setCourtText(result.note);
      scrollTop();
      return;
    }
    const escapedNow = result.state.sentence === 0 && result.state.flags.includes("escaped_cells");
    if (escapedNow) {
      persistRun(result.state);
      setCourtText(result.note);
      scrollTop();
      return;
    }
    let s: GameState = { ...result.state, phase: 3, fatigue: Math.min(100, result.state.fatigue + 10) };
    s = tickDecision(s);
    const settled = settleState(s);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    persistRun(withDetail(settled.state, "prison", 0.3));
    setCourtText(result.note);
    scrollTop();
  };

  /** Round thirty: a day lived inside — jobs worked, meals eaten,
   *  letters written. The dawn passes, a day serves off (unless the
   *  sentence has no days to give), good behavior converts at three
   *  marks, and release, when it comes, says who waited. */
  const prisonLifeDay = (result: PanelResult) => {
    if (!run || run.sentence <= 0) return;
    if (result.state === run) {
      setCourtText(result.note);
      scrollTop();
      return;
    }
    let s: GameState = { ...result.state, phase: 3, fatigue: Math.min(100, result.state.fatigue + 10) };
    s = tickDecision(s);
    const settled = settleState(s);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    s = settled.state;
    let note = result.note;
    if (s.sentence > 0 && isLifer(s) && s.r30.goodBehavior >= 3) {
      // A life sentence has no days to give back — inside, the marks
      // convert to the only currency that spends: the Lifers' regard.
      s = {
        ...s,
        r30: {
          ...s.r30,
          goodBehavior: s.r30.goodBehavior - 3,
          yard: { ...s.r30.yard, lifers: Math.min(100, (s.r30.yard.lifers ?? 0) + 2) },
        },
      };
      note += "\n\nThree good-behavior marks — worthless against a life sentence's arithmetic, so the yard takes them instead: +2 standing with the Lifers. Inside, that is what time off means.";
    }
    if (s.sentence > 0 && !isLifer(s)) {
      s = { ...s, sentence: Math.max(0, s.sentence - 1) };
      if (s.sentence > 0 && s.r30.goodBehavior >= 3) {
        s = {
          ...s,
          sentence: s.sentence - 1,
          r30: { ...s.r30, goodBehavior: s.r30.goodBehavior - 3 },
        };
        note += "\n\nThree good-behavior marks trade in: a day comes off the sentence — the court's way of saying the quiet was noticed.";
      }
    }
    if (s.sentence === 0) {
      s = {
        ...s,
        heat: 35,
        bail: 0,
        bailDenied: false,
        flags: s.flags.includes("served_time") ? s.flags : [...s.flags, "served_time"],
      };
      s = addJournal(s, "Released", "The gate, the light, the harbor going about its business as if I'd never left it. It did leave me, though — a sentence's worth of days I'll never get back, spent by a city that didn't wait.");
      note += `\n\nAnd with that day served, the sentence is done. ${releaseNote(s, daysServedOf(s))}`;
    }
    persistRun(withDetail(s, "prison", 0.5));
    setCourtText(note);
    scrollTop();
  };

  const chooseOption = (choice: Choice) => {
    if (!run || !scene || !save) return;
    if (!claimResolution(activeSlot, run)) return;
    const amplified = amplifyEffects(run, choice.effects, "story");
    // A ruthless act done in the Warden's name, in public, is a witnessed
    // crime whether the law calls it one or not — the Watch's book grows.
    const withHeat: Effects =
      choice.tone === "ruthless"
        ? { ...amplified, heat: (amplified.heat ?? 0) + 5 }
        : amplified;
    // A death dealt by a story choice was dealt by the Warden's hand —
    // the kill web, and the villain's succession, run on attribution.
    const attributed: Effects =
      withHeat.kill && !withHeat.killBy
        ? { ...withHeat, killBy: "warden" }
        : withHeat;
    const { state: applied, changes } = applyEffects(run, attributed);
    let nextState: GameState = {
      ...applied,
      decisions: applied.decisions + 1,
      chronicle: [
        ...applied.chronicle,
        {
          chapter: scene.chapter,
          sceneTitle: scene.title,
          action: choice.label,
          outcome: choice.outcome,
          freeform: false,
        },
      ],
    };
    nextState = awardDeedXp(run, nextState, "story");
    nextState = loyaltyShock(run, nextState);
    nextState = maybeInjure(nextState, run.health);
    const settled = settleState(nextState);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    const ticked = tickDecision(settled.state);
    persist({
      run: ticked,
      endingsFound: save.endingsFound,
      playerDeaths: save.playerDeaths ?? [],
    });
    setOutcome({
      text: choice.outcome,
      changes: [...changes, ...settled.changes],
      worldNote: choice.effects.worldNote,
      next: choice.next,
      actionLabel: choice.label,
    });
    pushToasts(consequenceToasts([...changes, ...settled.changes], `you chose “${choice.label}”`));
    { const xt = xpToast(run, ticked); if (xt) pushToasts([xt]); }
    scrollTop();
  };

  const resolveEventChoice = (choice: RandomEventChoice) => {
    if (!run || !activeEvent || !save) return;
    if (!claimResolution(activeSlot, run)) return;
    // The two gamble events roll for real: the authored effects carry
    // only the stake; what the harbor does with it is decided here,
    // bent a little by the Warden's luck and never guaranteed.
    let choiceEffects = choice.effects;
    let choiceOutcome = choice.outcome;
    if (choice.id === "cups_gamble" || choice.id === "wager_take") {
      const luck = gambleLuck(run);
      const roll = Math.random();
      if (choice.id === "cups_gamble") {
        if (roll < 0.12 + luck) {
          choiceEffects = { ...choice.effects, gold: 45, reputation: 3 };
          choiceOutcome = "The ball is under the FIRST cup — where it started, where you said, loud enough for the whole pitch to hear. The sharp counts out forty-five gold with the expression of a man paying a tax to God, and the crowd's laugh follows you home like good weather. Net: +35 gold, and a story.";
        } else if (roll < 0.5 + luck) {
          choiceEffects = { ...choice.effects, gold: 22 };
          choiceOutcome = "Second cup. The ball sits there like it was waiting for you personally. Twenty-two gold changes hands; the sharp bows — a professional's respect, freely given and worth framing. Net: +12 gold.";
        } else if (roll < 0.85) {
          choiceEffects = { ...choice.effects };
          choiceOutcome = "Third cup, and under it: nothing but felt and the sharp's clean conscience. Your ten gold joins the harbor's general fund. He offers you the cups to inspect — they're honest cups. That's the worst part. They're honest cups.";
        } else {
          choiceEffects = { ...choice.effects, heat: 6, npcs: { corin: -4 } };
          choiceOutcome = "You call the cup — and the ball is palmed, gone, never there. You say so. He says worse. A crowd gathers the way crowds do when a Warden's temper becomes street theater, a Watch lantern swings toward the noise, and Corin — who was only passing — files the scene away under your name. Net: −10 gold, +6 heat, and an audience you didn't want.";
        }
      } else {
        if (roll < 0.34 + luck) {
          choiceEffects = { ...choice.effects, gold: 35 };
          choiceOutcome = "The note is real — Guild-sealed, water-marked, worth twenty gold at any factor's window in the city. The stranger watches you verify the seal with something like pride. 'Low tide provides,' he says, and is gone before the sentence finishes echoing. Net: +20 gold.";
        } else if (roll < 0.67) {
          choiceEffects = { ...choice.effects, power: 3, npcs: { lace: 8 } };
          choiceOutcome = "What he knows is a name: the fence who moved the Creditor's stolen tithe-chest, and the door she drinks behind. Information like that is a weapon with the safety off. The Widow Lace, when she hears how her name traveled, will have opinions. Net: −15 gold, +3 Power, and a door you didn't have this morning.";
        } else {
          choiceEffects = { ...choice.effects, karma: -2, reputation: -2 };
          choiceOutcome = "Low tide provides: a dead gull, a child's lost shoe, and the strong smell of everything the harbor throws away. The stranger is already gone — 'the tide provides' apparently includes an exit. Fifteen gold, spent on a lesson the docks teach free to anyone patient: some strangers are just weather with a hat. Net: −15 gold.";
        }
      }
    }
    let amplified = amplifyEffects(run, choiceEffects, "event");
    // A fight is a fight: combat training bends its outcome — wounds
    // turned aside by Toughness, weight added by Brawling or aim.
    if (FIGHT_CHOICE_IDS.has(choice.id)) {
      const combat = combatProfile(run);
      const trained =
        combat.tiers.brawl > 0 || combat.tiers.shot > 0 || combat.tiers.tough > 0;
      if (trained) {
        const next: Effects = { ...amplified };
        if (next.health && next.health < 0)
          next.health = -violenceTaken(-next.health, run.skills);
        const hand =
          choice.id === "mug_fight"
            ? Math.max(combat.tiers.brawl, combat.tiers.shot)
            : combat.tiers.brawl;
        if (next.power && next.power > 0 && hand > 0) next.power += hand;
        amplified = next;
        choiceOutcome = `${choiceOutcome} Your training shows in it — the harbor can tell the difference between a Warden who has practiced violence and one who is merely willing.`;
      }
    }
    const withHeat: Effects =
      choice.tone === "ruthless"
        ? { ...amplified, heat: (amplified.heat ?? 0) + 4 }
        : amplified;
    const attributed: Effects =
      withHeat.kill && !withHeat.killBy
        ? { ...withHeat, killBy: "warden" }
        : withHeat;
    const { state: applied, changes } = applyEffects(run, attributed);
    let nextState: GameState = {
      ...applied,
      pendingEvent: null,
      decisions: applied.decisions + 1,
      chronicle: [
        ...applied.chronicle,
        {
          chapter: scene?.chapter ?? 1,
          sceneTitle: `⚠ ${activeEvent.title}`,
          action: choice.label,
          outcome: choiceOutcome,
          freeform: false,
        },
      ],
    };
    // Making an example of a betrayer is exactly what it says: final.
    if (choice.id === "bet_punish") {
      const foeId = lowestFoeId(nextState);
      if (foeId && !nextState.dead.includes(foeId)) {
        const killed = applyEffects(nextState, {
          kill: foeId,
          killCause: "Executed for betraying the Warden",
          killBy: "warden",
        });
        nextState = applyDeathFallout(killed.state, foeId, true);
      }
    }
    // A raid on your home reaches the stash: whatever they grabbed on
    // the way through is gone — unless the house was built to answer
    // back (level 2+ turns a fighting retreat into a held door).
    if (activeEvent.id === "ev_base_raid" && choice.id !== "raid_pay") {
      const stashKeys = Object.keys(nextState.base.stash).filter(
        (k) => (nextState.base.stash[k] ?? 0) > 0,
      );
      const heldDoor = choice.id === "raid_fight" && nextState.base.level >= 2;
      if (stashKeys.length > 0 && !heldDoor) {
        const taken = stashKeys[0]!;
        const stash = { ...nextState.base.stash };
        const left = (stash[taken] ?? 0) - 1;
        if (left <= 0) delete stash[taken];
        else stash[taken] = left;
        const takenName = itemById(taken)?.name ?? "goods";
        nextState = {
          ...nextState,
          base: { ...nextState.base, stash },
          notices: [
            `The raiders got into the stash: your ${takenName.toLowerCase()} is gone. A home with more in it has more to lose — and more reason to build it stronger.`,
            ...nextState.notices,
          ].slice(0, 5),
        };
      }
    }
    nextState = awardDeedXp(run, nextState, "event");
    nextState = loyaltyShock(run, nextState);
    nextState = maybeInjure(nextState, run.health);
    const settled = settleState(nextState);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    const ticked = tickDecision(settled.state);
    persist({
      run: ticked,
      endingsFound: save.endingsFound,
      playerDeaths: save.playerDeaths ?? [],
    });
    setOutcome({
      text: choiceOutcome,
      changes: [...changes, ...settled.changes],
      worldNote: choiceEffects.worldNote,
      next: run.sceneId,
      actionLabel: choice.label,
      event: true,
    });
    pushToasts(consequenceToasts([...changes, ...settled.changes], `you chose “${choice.label}”`));
    { const xt = xpToast(run, ticked); if (xt) pushToasts([xt]); }
    scrollTop();
  };

  const freeformMutation = useMutation({
    mutationFn: async (args: {
      actionText: string;
      sceneSnapshot: Scene;
      stateSnapshot: GameState;
      // Version 36: the scene's clickable choices, when (and only
      // when) they are actually on the table at submit time — the
      // server matches a typed paraphrase against them before the
      // judge ever hears the action.
      choicesOnTable: Choice[];
      /** Version 38: typed while an outcome waits — the authored
       *  road onward (including "ENDING") survives the typed act. */
      pendingNext?: string;
    }) => {
      const paragraphs = bodyText(args.sceneSnapshot, args.stateSnapshot);
      const st = args.stateSnapshot;
      const context = [
        st.wardenName
          ? `The Warden's name is ${st.wardenName}. ${displayPast(st) ? `Before the seal they were known as a ${displayPast(st)!.name.toLowerCase()} — ${displayPast(st)!.epithet.toLowerCase()} — and the harbor remembers it, fondly or otherwise.` : ""}`
          : displayPast(st)
            ? `Before the seal, the Warden was known as a ${displayPast(st)!.name.toLowerCase()} — ${displayPast(st)!.epithet.toLowerCase()} — and the harbor remembers it.`
            : "",
        st.past === "custom" && st.pastText
          ? `The Warden's past, in their own words: "${st.pastText}" — people react to the shape of it: who owes them, who fears them, who trusts them. Honor the telling; do not contradict it.`
          : "",
        crewContextLine(
          st.crewName,
          crewStanding({
            avgKarma: st.karma,
            avgReputation: st.reputation,
            deaths: st.deaths.length,
            maxHeat: st.heat,
          }).label,
        ),
        st.titleId && titleById(st.titleId)
          ? `The harbor has earned this Warden a style and uses it in speech, with respect or with fear as the speaker feels it: folk address them as "${styledName(st)}" — name and style together, the way Vesskar files a person it has weighed. Use the style when characters speak to or about the Warden where it fits.`
          : "",
        st.record.length
          ? `The Warden has stood trial ${st.record.length} time(s) and carries a criminal record: ${st.record.map((r) => r.text).join(" ")} The law's memory is long; so is the harbor's.`
          : "",
        // Round twenty-four: the box is present in EVERY situation,
        // so the judge must know which situation it is judging.
        st.sentence > 0
          ? `RIGHT NOW the Warden is inside the Salt Cells, serving ${st.sentence} more day(s) of a sentence. Judge typed acts as a prisoner's acts: words to guards and lifers, small schemes, dignity kept or spent — the walls are real, and anything beyond them must work through the walls (a smuggled word, a bribed guard, a visitor), never by pretending the Warden is free.`
          : "",
        st.r17.capture?.who === "warden"
          ? `RIGHT NOW the Warden is being HELD CAPTIVE by ${st.r17.capture.captorName}, ${st.r17.capture.kind === "ransom" ? `for a ransom of ${st.r17.capture.ransom} gold` : "as bait"}, with the captor's clock running to day ${st.r17.capture.deadlineDay}. Judge typed acts as a captive's acts: talk, bargaining, watching the room, working a seam — the captor and the room are real, and the Warden's body is in it.`
          : "",
        st.arrestPending
          ? `RIGHT NOW the Warden is under arrest, before the bench. Judge typed acts as an accused person's acts in a courtroom: pleas, outbursts, evidence, silence — the judge, the charge, and the room all hear it, and the bench remembers tone as well as words.`
          : "",
        st.onBail
          ? `The Warden is OUT ON BAIL: a bond of ${st.bail} gold posted by ${st.bailBy === "self" ? "their own coin" : st.bailBy === "fen" ? "Fenwick Aldo, the fence" : st.bailBy === "temple" ? "the Bell Temple" : publicName(st, st.bailBy as NpcId)}${st.bailDebt > 0 ? `, and the Warden owes ${st.bailDebt} gold for it` : ""}. Bail debts are remembered — by the poster, by the court, and by anyone deciding whether the Warden's word is good.`
          : "",
        `Crew standing: the Warden's rank in their own crew is ${rankOf(st).name} — the harbor addresses them as ${addressOf(st)}.${st.clan.length ? ` Clan sworn beyond the active allies: ${st.clan.map((id) => publicName(st, id)).join(", ")}.` : " No wider clan sworn yet."}${st.control.length ? ` Turf the crew holds: ${st.control.join(", ")}.` : ""}${st.warsWon + st.warsLost > 0 ? ` Wars: ${st.warsWon} won, ${st.warsLost} lost.` : ""}${["guild", "ledger", "temple"].filter((f) => st.flags.includes(`joined_${f}`)).length ? ` The Warden has signed with: ${["guild", "ledger", "temple"].filter((f) => st.flags.includes(`joined_${f}`)).join(", ")} — houses react to a signed Warden accordingly.` : ""}`,
        st.flags.filter((f) => f.startsWith("owes_")).length
          ? `Outstanding promises owed to mysterious strangers: ${st.flags.filter((f) => f.startsWith("owes_")).join(", ")}. The strangers collect in their own time and coin.`
          : "",
        familyContext(st),
        round8Context(st),
        round12ContextLine(st),
        round13ContextLine(st),
        round14ContextLine(st),
        round15ContextLine(st),
        round16ContextLine(st),
        round17ContextLine(st),
        round18ContextLine(st),
        round20ContextLine(st),
        round27ContextLine(st),
        round29ContextLine(st),
        round30ContextLine(st),
        round31ContextLine(st),
        round32ContextLine(st),
        round33ContextLine(st),
        round34ContextLine(st),
        identityLine(st) ? `The Warden, in the flesh: ${identityLine(st)} — folk notice and speak to all of it, warmly or coldly as they are, but what the Warden DOES always outweighs what they are.` : "",
        openingContextLine(st),
        shortInputHint(
          args.actionText,
          args.sceneSnapshot.choices
            .filter((c) => !c.visibleWhen || c.visibleWhen(st))
            .map((c) => c.label),
          CAST.filter((c) => !st.dead.includes(c.id) && (c.id !== "cassian" || cassianDiscovered(st))).map(
            (c) => c.name.split(" ")[0]!,
          ),
        ),
        `This run is played on ${st.difficulty} difficulty${st.difficulty === "hardcore" ? " — if the Warden's Health reaches zero, they die permanently and the run ends" : ""}.`,
        `Weather over the harbor today: ${weatherDef(st.weather).name} — ${weatherDef(st.weather).desc}`,
        st.day >= 3
          ? `Sable Rook, the Pale Ledger's rising hand (influence about ${Math.round(st.rivalPower)}/100), is climbing against the Warden as Vex's chosen replacement — currently playing ${rivalStance(st).label.toLowerCase()}: ${rivalStance(st).text}`
          : "",
        `Day ${st.day}, ${phaseName(st)} (phase ${st.phase} of dawn/day/dusk/night). The Night Market is ${marketOpen(st) ? "open" : "closed until dusk"}. The Warden is standing in ${districtById(st.district)?.name ?? "the Dockyards"}; their home is ${baseLevelDef(st.base.level).name.toLowerCase()} above the post.`,
        `Wanted tier ${wantedTier(effectiveHeat(st)).name} — the Watch's book at ${Math.round(st.heat)}/100 (arrest at 65 effective). Tiers run Unremarked → Watched → Wanted → Hunted → Manhunt. Witnessed crimes and ruthless public acts raise it; days cool it, and the Wanted panel (City shelf) lists the real roads down: fines at thin books, bribes at three heights, sanctuary, disguise, good works, planted stories, surrender, framing, and — at the far end — a faked death.`,
        `Health ${st.health}/100, Fatigue ${st.fatigue}/100${st.fatigue >= 70 ? " (EXHAUSTED — attempts land weaker)" : ""}, effective Power ${effectivePower(st)} after injury penalties.`,
        combatContextLine(st),
        heartContextLine(st),
        st.injuries.length
          ? `Lingering injuries: ${st.injuries.map((i) => INJURIES[i.id]?.name ?? i.id).join(", ")}.`
          : "No lingering injuries.",
        st.dead.length
          ? `DEAD, permanently: ${st.dead.map((d) => CAST.find((c) => c.id === d)?.name ?? d).join(", ")}. They cannot act, speak, or be affected.`
          : "No one of note has died yet.",
        st.allies.length
          ? `Allies (max 2): ${st.allies.map((a) => `${CAST.find((c) => c.id === a)?.name ?? a} — loyalty ${Math.round(st.loyalty[a] ?? 50)}/100${(st.loyalty[a] ?? 50) < 30 ? " (WAVERING — may leave or betray)" : ""}`).join("; ")}.`
          : "No allies sworn.",
        st.deaths.length
          ? `Deaths the harbor remembers: ${st.deaths.map((d) => `${CAST.find((c) => c.id === d.npcId)?.name ?? d.npcId} — ${d.cause}`).join("; ")}.`
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      // The engine judges best with the authored story's flags all present;
      // freeform deed flags accumulate without bound, so send the most
      // recent ones after the authored set, capped to the request limit.
      const authoredFlags = st.flags.filter((f) => !f.startsWith("free_"));
      const deedFlags = st.flags.filter((f) => f.startsWith("free_"));
      const flagsToSend = [
        ...authoredFlags,
        ...deedFlags.slice(-Math.max(0, 200 - authoredFlags.length)),
      ].slice(0, 200);
      return await api.resolveFreeform({
        chapter: args.sceneSnapshot.chapter,
        sceneTitle: args.sceneSnapshot.title,
        // Round twelve: the options on the table ride along, so a
        // short reply — "the first one", "do it", "him" — resolves
        // against what the scene is actually offering, the way a
        // person at the table would hear it.
        sceneText: (
          paragraphs.join("\n\n") +
          "\n\nThe choices on the table right now, in order: " +
          args.sceneSnapshot.choices
            .filter(
              (c) =>
                !c.visibleWhen || c.visibleWhen(args.stateSnapshot),
            )
            .map((c, i) => `${i + 1}. ${c.label}`)
            .join("; ")
        ).slice(0, 3900),
        playerAction: args.actionText,
        choices: args.choicesOnTable.map((c) => ({
          id: c.id,
          label: c.label,
          detail: c.detail ?? "",
        })),
        context: context.slice(0, 3900),
        stats: {
          reputation: args.stateSnapshot.reputation,
          karma: args.stateSnapshot.karma,
          power: args.stateSnapshot.power,
          wealth: args.stateSnapshot.wealth,
        },
        relationships: CAST.map((c) => ({
          npc: c.id,
          name: args.stateSnapshot.dead.includes(c.id)
            ? `${publicName(args.stateSnapshot, c.id)} (DEAD)`
            : publicName(args.stateSnapshot, c.id),
          value: args.stateSnapshot.relationships[c.id] ?? 0,
        })),
        factions: (Object.keys(FACTION_NAMES) as FactionId[]).map((f) => ({
          faction: f,
          name: FACTION_NAMES[f],
          value: args.stateSnapshot.factions[f],
        })),
        flags: flagsToSend,
      });
    },
    onError: (e) =>
      setFreeError(
        e instanceof Error
          ? `The harbor didn't answer that one (${e.message}). Try again, or pick a choice above.`
          : "The harbor didn't answer that one. Try again, or pick a choice above.",
      ),
    onSuccess: (result: FreeformResult, args) => {
      // Version 36: the server recognized the typed words as one of
      // the scene's own choices (a clear paraphrase, matched before
      // the judge). Resolve it through the exact clicked-choice path
      // — authored outcome, authored effects, authored next scene,
      // ledger entry like any clicked choice — and nothing else.
      if (result.matchedChoiceId) {
        const choice = args.sceneSnapshot.choices.find(
          (c) =>
            c.id === result.matchedChoiceId &&
            (!c.visibleWhen || c.visibleWhen(args.stateSnapshot)),
        );
        if (!choice) {
          // A match that names no choice on the table consumes
          // nothing: the words stay in the box, the moment stays
          // unspent, and the Warden is told plainly.
          setFreeError(
            "The harbor heard you, but that move isn't on this table — nothing was spent. Reword it, or pick a choice above.",
          );
          return;
        }
        if (
          !run ||
          run.decisions !== args.stateSnapshot.decisions ||
          run.sceneId !== args.stateSnapshot.sceneId
        ) {
          setFreeError(
            "That moment has already been acted in — the harbor has moved on from where you stood when you typed it. Type your next move from where you stand now.",
          );
          return;
        }
        setFreeText("");
        chooseOption(choice);
        return;
      }
      if (!save) return;
      // One typed act, one resolution: a snapshot already resolved
      // (a double-submitted act, or a moment the Warden has already
      // acted in while the harbor was thinking) never records its
      // moment twice — and the player is told, never left with a
      // tap that silently did nothing.
      if (!claimResolution(activeSlot, args.stateSnapshot)) {
        setFreeError(
          "That moment has already been acted in — the harbor has moved on from where you stood when you typed it. Type your next move from where you stand now.",
        );
        return;
      }
      const npcs: Partial<Record<NpcId, number>> = {};
      for (const e of result.npcDeltas) npcs[e.npc as NpcId] = e.delta;
      const factions: Partial<Record<FactionId, number>> = {};
      for (const e of result.factionDeltas)
        factions[e.faction as FactionId] = e.delta;
      const effects: Effects = {
        karma: result.statDeltas.karma,
        reputation: result.statDeltas.reputation,
        power: result.statDeltas.power,
        wealth: result.statDeltas.wealth,
        npcs,
        factions,
        flags: result.newFlag ? [result.newFlag] : [],
        worldNote: result.worldNote || undefined,
        // A typed act the engine scores as deeply ruthless was still
        // done by the Warden, in the open — the Watch's book grows.
        heat: result.statDeltas.karma <= -12 ? 6 : undefined,
      };
      const { state: applied, changes } = applyEffects(
        args.stateSnapshot,
        amplifyEffects(args.stateSnapshot, effects, "story"),
      );
      let nextState: GameState = {
        ...applied,
        decisions: applied.decisions + 1,
        chronicle: [
          ...applied.chronicle,
          {
            chapter: args.sceneSnapshot.chapter,
            sceneTitle: args.sceneSnapshot.title,
            action: `“${args.actionText}”`,
            outcome: result.narration,
            freeform: true,
          },
        ],
      };
      nextState = awardDeedXp(args.stateSnapshot, nextState, "deed");
      nextState = loyaltyShock(args.stateSnapshot, nextState);
      const settled = settleState(nextState);
      if (settled.permadeath) {
        diePermanently(settled.state);
        return;
      }
      const ticked = tickDecision(settled.state);
      persist({
        run: ticked,
        endingsFound: save.endingsFound,
        playerDeaths: save.playerDeaths ?? [],
      });
      setOutcome({
        text: result.narration,
        changes: [...changes, ...settled.changes],
        worldNote: result.worldNote || undefined,
        next: args.pendingNext ?? args.sceneSnapshot.defaultNext,
        actionLabel: "Your own move",
      });
      pushToasts(
        consequenceToasts(
          [...changes, ...settled.changes],
          `of what you typed: “${args.actionText.length > 80 ? `${args.actionText.slice(0, 80)}…”` : args.actionText}”`,
        ),
      );
      { const xt = xpToast(args.stateSnapshot, ticked); if (xt) pushToasts([xt]); }
      setFreeText("");
      scrollTop();
    },
  });

  const submitFreeform = () => {
    if (!run || !scene || freeformMutation.isPending) return;
    const text = freeText.trim();
    if (!text) {
      setFreeError("Type what you do or say — anything at all. The harbor will answer.");
      return;
    }
    setFreeError(null);
    // Round twenty-seven: a letter written in the box goes to the
    // post, not the judge — composed, delivered on the world clock,
    // answered in the recipient's own voice, and kept both ways in
    // the Codex. The deed is still judged by time, like everything.
    const letterIntent = parseLetterIntent(text, run);
    if (letterIntent) {
      const sent = writeLetter(run, letterIntent.to, letterIntent.kind, text);
      panelAct(sent);
      setFreeText("");
      return;
    }
    // Version 36: preset matching applies only where the scene's
    // choices are actually on the table — the plain scene view, no
    // outcome waiting, no event interrupting, and none of the
    // situations (arrest, captivity, a sentence) that replace the
    // scene with their own screen. Everywhere else the typed box
    // sends no choices and the judge hears the action exactly as
    // before.
    const choicesOnTable =
      screen === "game" &&
      !outcome &&
      !activeEvent &&
      !run.arrestPending &&
      run.sentence <= 0 &&
      run.r17.capture?.who !== "warden"
        ? scene.choices.filter((c) => !c.visibleWhen || c.visibleWhen(run))
        : [];
    freeformMutation.mutate({
      actionText: text,
      sceneSnapshot: scene,
      stateSnapshot: run,
      choicesOnTable,
      pendingNext: outcome ? outcome.next : undefined,
    });
  };

  /** Round twenty-four: the type-your-own box is ONE component,
   *  rendered in every situation the game can put a Warden in —
   *  scenes, sudden events, the trial, the Salt Cells, captivity.
   *  No state removes it and nothing disables it; a typed act that
   *  cannot be done where you stand is answered in-world, with the
   *  reason, by the judge who now hears your situation in its brief. */
  const freeformBox = (idSuffix: string, flavor?: string) => (
    <div className="mt-6 rounded-xl border border-dashed border-[var(--accent)] bg-[var(--surface)] p-4">
      <label
        htmlFor={`freeform-input-${idSuffix}`}
        className="font-display text-xs font-semibold tracking-widest uppercase"
      >
        …or do / say anything at all
      </label>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {flavor ??
          "Bribe them. Confess. Set something on fire. Propose marriage. Type it — the harbor will judge the actual deed."}
      </p>
      <FreeformTextarea
        id={`freeform-input-${idSuffix}`}
        run={run}
        value={freeText}
        onChange={setFreeText}
      />
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
        The examples in the box are drawn from where you stand right
        now — your district, your heat, your people. Anything you type
        is kept in your chronicle and in the story replay, in your own
        words.
      </p>
      {freeError && (
        <p className="mt-2 text-sm text-[var(--danger)]" role="alert">
          {freeError}
        </p>
      )}
      <button
        type="button"
        disabled={freeformMutation.isPending}
        onClick={submitFreeform}
        className="font-display mt-3 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[var(--on-accent)] uppercase disabled:opacity-60"
      >
        {freeformMutation.isPending
          ? "The harbor holds its breath…"
          : "Do it — and live with it"}
      </button>
    </div>
  );

  /** On the state-driven screens (the trial, the Cells, captivity)
   *  the story's outcome page belongs to the main screen — so a
   *  typed deed's result is rendered here instead, reasons and all. */
  const specialOutcome =
    outcome && run ? (
      <section
        className="mt-5 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4"
        aria-label="What your words did"
      >
        <p className="font-display text-[11px] tracking-[0.25em] text-[var(--accent)] uppercase">
          You typed it · {outcome.actionLabel}
        </p>
        <div className="mt-2 space-y-3 text-[15px] leading-relaxed">
          {outcome.text
            .split(/\n{2,}|\n/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p, i) => (
              <p
                key={i}
                className="rise-in"
                style={{ animationDelay: `${Math.min(i * 0.18, 0.9)}s` }}
              >
                {p}
              </p>
            ))}
        </div>
        <StatChips changes={statChanges(outcome.changes)} />
        <ReactionList
          reactions={reactionsFromChanges(outcome.changes, run, outcome.actionLabel)}
        />
        {outcome.worldNote && (
          <p className="mt-3 border-l-2 border-[var(--accent)] pl-3 text-[14px] text-[var(--dim)] italic">
            In the city: {outcome.worldNote}
          </p>
        )}
        <button
          type="button"
          onClick={() => setOutcome(null)}
          className="font-display mt-4 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase"
        >
          Noted — back to it
        </button>
      </section>
    ) : null;

  // ---------------- Expansion handlers ----------------

  const toggleAlly = useCallback((npcId: NpcId) => {
    if (!run) return;
    if (run.allies.includes(npcId)) {
      const loyalty = { ...run.loyalty };
      delete loyalty[npcId];
      persistRun({
        ...run,
        allies: run.allies.filter((a) => a !== npcId),
        allyMissions: run.allyMissions.filter((m) => m.npcId !== npcId),
        loyalty,
      });
    } else if (run.allies.length < 2 && allyEligibility(run, npcId)) {
      // A friend swears gladly; a bound foe starts with a knife's worth
      // of trust and a price on yours.
      const kind = allyEligibility(run, npcId);
      const npc = CAST.find((c) => c.id === npcId);
      const sworn: GameState = {
        ...run,
        allies: [...run.allies, npcId],
        loyalty: { ...run.loyalty, [npcId]: kind === "foe" ? 30 : 65 },
        flags:
          kind === "foe" && !run.flags.includes("bound_a_foe")
            ? [...run.flags, "bound_a_foe"]
            : run.flags,
      };
      persistRun(
        addJournal(
          sworn,
          kind === "foe" ? "A foe, bound" : "An oath at my table",
          kind === "foe"
            ? `${npc?.name ?? "An enemy"} serves me now — bound, not won. The harbor thinks it's strength. Some nights I think it's a knife I've agreed to store in my own house. Loyalty 30, and falling or rising by how I treat what I've chained.`
            : `${npc?.name ?? "A friend"} has sworn to my service. Two chairs at my table are spoken for now, and the harbor noticed who took this one. Trust is a currency here. I've just spent some of mine being trusted back.`,
        ),
      );
      pushToasts([
        {
          text:
            kind === "foe"
              ? `${npc?.name ?? "A foe"} is bound to your service. Watch their loyalty — it starts at a knife's worth.`
              : `${npc?.name ?? "An ally"} has sworn to you.`,
          tone: kind === "foe" ? "dim" : "good",
        },
      ]);
    }
    // persistRun/pushToasts are recreated with these same inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, save, settings]);

  /** Win a wavering ally back — or pay the other price. Retaliation is
   *  handled from the cast panel when a betrayal flag exists. */
  const winBackAlly = (npcId: NpcId, kind: "feast" | "honor" | "gift") => {
    if (!run || !run.allies.includes(npcId)) return;
    const npc = CAST.find((c) => c.id === npcId);
    const first = npc?.name.split(" ")[0] ?? "They";
    if (kind === "feast") {
      const hasFeast = (run.inventory["gull_feast"] ?? 0) > 0;
      if (!hasFeast && run.gold < 12) return;
      const base: GameState = hasFeast
        ? { ...run, inventory: { ...run.inventory, gull_feast: (run.inventory["gull_feast"] ?? 1) - 1 } }
        : { ...run, gold: run.gold - 12 };
      const applied = applyEffects(base, { loyalty: { [npcId]: 18 } });
      persistRun({
        ...applied.state,
        notices: [
          `You sit ${first} down to a real meal and let them talk first. It costs you an evening and some coin, and buys back something coin alone never does.`,
          ...applied.state.notices,
        ].slice(0, 5),
      });
    } else if (kind === "honor") {
      if (run.reputation < 30) return;
      const applied = applyEffects(run, {
        reputation: -3,
        loyalty: { [npcId]: 12 },
      });
      persistRun({
        ...applied.state,
        notices: [
          `You name ${first}'s service from the bell steps, in front of the whole square. Public honor, publicly spent — and publicly remembered by the one it was spent on.`,
          ...applied.state.notices,
        ].slice(0, 5),
      });
    } else {
      if (run.gold < 15) return;
      const applied = applyEffects(run, {
        gold: -15,
        loyalty: { [npcId]: 14 },
      });
      persistRun({
        ...applied.state,
        notices: [
          `You press fifteen gold into ${first}'s hand — not wages, a gift, no errand attached. It lands the way gifts land when they're rare: heavily.`,
          ...applied.state.notices,
        ].slice(0, 5),
      });
    }
  };

  const retaliate = useCallback((npcId: NpcId, mode: "ruin" | "hunt") => {
    if (!run || !hasFlag(run, `betrayed_by_${npcId}`) || run.dead.includes(npcId)) return;
    const npc = CAST.find((c) => c.id === npcId);
    if (mode === "ruin") {
      const applied = applyEffects(run, {
        power: 6,
        karma: -6,
        npcs: { [npcId]: -100 },
        flags: [`avenged_${npcId}`],
        worldNote: `The Warden's answer to ${npc?.name ?? "a traitor"} arrived without a single blow: doors closed, credit vanished, name spoken only as a warning.`,
      });
      persistRun({
        ...applied.state,
        notices: [
          `You ruin ${npc?.name ?? "them"} the harbor way — no blood, just every door in Vesskar closing at once. They'll eat, barely, and everyone will know why.`,
          ...applied.state.notices,
        ].slice(0, 5),
      });
    } else {
      const killed = applyEffects(run, {
        karma: -10,
        power: 6,
        flags: [`avenged_${npcId}`],
        kill: npcId,
        killCause: "Hunted down for betraying the Warden",
        killBy: "warden",
      });
      const fallen = applyDeathFallout(killed.state, npcId, false);
      persistRun({
        ...fallen,
        notices: [
          `It takes nine days and three false trails, and then it is done in a rope-store loft, quickly. ${npc?.name ?? "The traitor"} sold the Warden once. The harbor has updated the price of trying it twice.`,
          ...fallen.notices,
        ].slice(0, 5),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, save]);

  /** Sleep until dawn at home: fatigue clears, the body mends (deeper
   *  with the Temple's favor and a real house around you), injuries tick
   *  toward healing — and the world's deadlines keep their own
   *  appointments while you sleep. Allies gathered under your roof wake
   *  a little more loyal for it. */
  const restUntilDawn = () => {
    if (!run) return;
    if (run.pendingEvent) {
      panelBlocked("Home");
      return;
    }
    const heal = restHealAmount(run);
    const applied = applyEffects(run, { health: heal });
    let s: GameState = {
      ...applied.state,
      fatigue: 0,
      phase: 3, // tickDecision rolls Night → Dawn and runs the new day
      flags: applied.state.flags.filter((f) => f !== "warned_exhausted"),
    };
    s = tickDecision(s);
    const settled = settleState(s);
    let rested: GameState = { ...settled.state, fatigue: 0 };
    if (run.base.level >= 1 && rested.allies.length > 0) {
      const busy = new Set(rested.allyMissions.map((m) => m.npcId));
      const loyalty = { ...rested.loyalty };
      for (const allyId of rested.allies) {
        if (busy.has(allyId) || rested.dead.includes(allyId)) continue;
        loyalty[allyId] = Math.min(100, (loyalty[allyId] ?? 50) + 3);
      }
      rested = { ...rested, loyalty };
    }
    const woken = withDetail(rested, "home", 0.5);
    persistRun(woken);
    // Round thirty (bug B3): resting ALWAYS reports — the fatigue
    // before → after, the health mended, the new day and phase, and
    // anything the dawn brought. A silent scroll read as a dead tap.
    const dawnBrought = woken.notices.filter((n) => !run.notices.includes(n)).slice(0, 2);
    setPanelResult({
      title: "☀ Dawn — you rested",
      text: `You sleep until dawn. Fatigue ${run.fatigue} → 0 — fully rested.${heal > 0 ? ` Health mended +${heal} (now ${woken.health}).` : ""} It is now dawn, day ${woken.day}.${dawnBrought.length > 0 ? ` While you slept: ${dawnBrought.join(" ")}` : ""}${outcome ? " The matter at the top of the page is still waiting for your answer." : ""}`,
      changes: [],
      actionLabel: "Rest until dawn",
    });
    if (!outcome) scrollTop();
  };

  /** Round twenty-four: SLEEP, the whole system — pick where to lay
   *  your head and the night answers accordingly. Every spot runs
   *  the same honest clock (the world dawns without you), but what
   *  you wake with — health, fatigue, purse, bonds — is the place's
   *  own arithmetic. Dreams ride the existing dream book. */
  const doSleep = (spotId: string) => {
    if (!run) return;
    if (run.pendingEvent) {
      panelBlocked("Sleep");
      return;
    }
    const quote = sleepQuote(run, spotId);
    if (!quote.available) {
      setPanelResult({
        title: "Sleep",
        text: quote.reason,
        changes: [],
        actionLabel: "Sleep",
      });
      return;
    }
    // Round thirty-two: you do not recover well starving. At the
    // Ravenous and Starving bands, sleep's healing is halved and
    // the dawn says so — eat first, then rest.
    const sleepBand = hungerBand(run);
    const starvedSleep = sleepBand.id === "ravenous" || sleepBand.id === "starving";
    const heal = Math.max(
      0,
      Math.floor((restHealAmount(run) + quote.healBonus) * (starvedSleep ? 0.5 : 1)),
    );
    let applied = applyEffects(run, {
      health: heal,
      gold: quote.cost > 0 ? -quote.cost : undefined,
    });
    let s: GameState = {
      ...applied.state,
      phase: 3, // tickDecision rolls Night → Dawn and runs the new day
      flags: applied.state.flags.filter((f) => f !== "warned_exhausted"),
    };
    s = tickDecision(s);
    const settled = settleState(s);
    if (settled.permadeath) {
      diePermanently(settled.state);
      return;
    }
    let slept: GameState = { ...settled.state, fatigue: quote.fatigueLeft };
    // The dawn event of the place you chose — theft in a doorway,
    // breakfast at the crew's table, a partner who noticed.
    const dawnEv = sleepDawnEvent(slept, spotId, Math.random);
    if (dawnEv.effects.gold || dawnEv.effects.health || dawnEv.effects.npcs) {
      slept = applyEffects(slept, dawnEv.effects).state;
      slept = { ...slept, fatigue: quote.fatigueLeft };
    }
    // Dreams come to sleepers — the harbor's own dream book, weighted
    // toward the deep places.
    const dream =
      quote.fatigueLeft <= 12 && Math.random() < 0.45
        ? dreamFor(slept, Math.random)
        : null;
    slept = {
      ...slept,
      r24: { ...slept.r24, lastSleepSpot: spotId, lastSleepDay: slept.day },
    };
    if (quote.cost > 0) slept = logMoney(slept, "Sleep", -quote.cost);
    const woken = withDetail(slept, "home", 0.4);
    persistRun(woken);
    const lines = [
      `You sleep at ${quote.spot.name.toLowerCase()} — ${quote.quality.toLowerCase()} sleep. The world kept its appointments; it is now dawn, day ${woken.day}. Rest: fatigue ${run.fatigue} → ${quote.fatigueLeft}${quote.fatigueLeft <= 12 ? " — deep, real rest" : quote.fatigueLeft <= 40 ? " — properly rested" : " — some rest, not enough"}.${heal > 0 ? ` Health mended +${heal} (now ${woken.health}).` : ""}`,
      dawnEv.note,
      starvedSleep
        ? `You slept ${sleepBand.name.toLowerCase()} and woke unmended — an empty body treats rest as a rumor (healing halved). Eat first, then sleep: the order matters, and the harbor's poor could have told you for free.`
        : "",
      dream ? `You dreamed: ${dream}` : "",
    ].filter(Boolean);
    if (outcome) {
      setPanelResult({
        title: "🌙 Dawn",
        text: lines.join(" "),
        changes: [],
        actionLabel: `Sleep — ${quote.spot.name}`,
      });
    } else {
      setPanelResult({
        title: "🌙 Dawn",
        text: lines.join(" "),
        changes: [],
        actionLabel: `Sleep — ${quote.spot.name}`,
      });
      scrollTop();
    }
  };

  /** Round twenty-five: wait until a chosen phase — the clock turns
   *  (fatigue, deadlines, the world's own business) but no dawn is
   *  forced on you and no healing is promised. Waiting is a deed. */
  const waitUntilPhase = (target: number) => {
    if (!run) return;
    if (run.pendingEvent) {
      panelBlocked("Wait");
      return;
    }
    if (run.phase === target) {
      // Round thirty (bug B3): already there is still an answer.
      setPanelResult({
        title: "⏳ No wait needed",
        text: `It is already ${PHASE_NAMES[target]?.toLowerCase() ?? "that hour"}, day ${run.day} — the harbor is standing in the light you asked for. Nothing to wait for; the day is yours from here.`,
        changes: [],
        actionLabel: "Wait",
      });
      return;
    }
    let s = run;
    let guard = 0;
    while (s.phase !== target && guard++ < 4) {
      s = tickDecision(s);
      const settled = settleState(s);
      if (settled.permadeath) {
        diePermanently(settled.state);
        return;
      }
      s = settled.state;
      if (s.pendingEvent) break;
    }
    persistRun(s);
    const happened = s.notices.filter((n) => !run.notices.includes(n)).slice(0, 2);
    setPanelResult({
      title: "⏳ You waited",
      text: `You waited — it is now ${PHASE_NAMES[s.phase] ?? "later"}, day ${s.day}. Fatigue ${run.fatigue} → ${s.fatigue}.${happened.length > 0 ? ` While you waited: ${happened.join(" ")}` : ""}${s.pendingEvent ? " And something has found you in the waiting — it waits at the top of the page." : ""}`,
      changes: [],
      actionLabel: "Wait",
    });
  };

  /** Cross the city: the trip itself takes a phase of the day, the
   *  world keeps turning while you walk — and the road sometimes has
   *  an opinion about the Warden traveling it. */
  const travelTo = (districtId: string) => {
    if (!run) return;
    if (run.pendingEvent) {
      panelBlocked("Vesskar — the districts");
      return;
    }
    const dest = districtById(districtId);
    if (!dest || run.district === districtId) return;
    // Round thirty-three: the Drowned Quarter keeps the tide's
    // hours. The gate is printed before the road is taken — at high
    // water the streets are a river, and only a licensed Ferryman's
    // boat (rank 2) crosses.
    if (districtId === "drowned") {
      const access = drownedAccess(run);
      if (!access.open) {
        persistRun({
          ...run,
          notices: [access.reason, ...run.notices].slice(0, 5),
        });
        return;
      }
    }
    let s: GameState = {
      ...run,
      district: districtId,
      visited: run.visited.includes(districtId)
        ? run.visited
        : [...run.visited, districtId],
    };
    s = tickDecision(s);
    const settled = settleState(s);
    s = settled.state;
    // Round twenty-five: a dog at your heel earns its keep — a loyal
    // dog traveling with you sometimes smells the road's opinion
    // before it lands, and the ambush walks past an warned Warden.
    const dogWarns =
      s.r24.dogWith &&
      s.r12.petKind === "dog" &&
      s.r12.petLoyalty >= 40 &&
      Math.random() < 0.35;
    if (!s.pendingEvent && Math.random() < travelRisk(s, dest)) {
      const ev = pickTravelEvent(s);
      if (ev && !dogWarns) {
        s = {
          ...s,
          pendingEvent: ev.id,
          recentEvents: [ev.id, ...s.recentEvents].slice(0, 3),
        };
      } else if (ev && dogWarns) {
        s = {
          ...s,
          notices: [
            `${s.r12.petName || "The dog"} stops dead two streets from ${dest.name}, hackles up, staring at a doorway that looks empty and isn't. You take the long way around, unhurried, and whatever was waiting in that doorway waits for somebody else. A dog's warning, believed, is a fight that never happens.`,
            ...s.notices,
          ].slice(0, 5),
        };
      }
    }
    // Round thirty-two: the road has its own deck. An encounter
    // deals only when no higher-priority moment is pending — no
    // event interrupting, no arrest waiting, no road moment already
    // open — and at the frequency the player's own setting names.
    if (
      !s.pendingEvent &&
      !s.arrestPending &&
      !s.r32.pendingTravel &&
      s.sentence <= 0
    ) {
      const chance = travelEncounterChance(settings.travelEncounters);
      if (chance > 0 && Math.random() < chance) {
        const enc = pickTravelEncounter(s);
        if (enc) {
          s = {
            ...s,
            r32: {
              ...s.r32,
              pendingTravel: enc.id,
              travelFrom: run.district,
              travelDest: districtId,
            },
          };
        }
      }
    }
    persistRun({
      ...withDetail(s, "street", 0.45),
      notices: [
        `You cross the city to ${dest.name}. ${dest.desc}`,
        ...s.notices,
      ].slice(0, 5),
    });
    if (outcome) {
      setPanelResult({
        title: "Across the city",
        text: s.pendingEvent
          ? `The road to ${dest.name} had an opinion — something is waiting for you at the top of the page.`
          : `You cross the city to ${dest.name}. ${dest.desc}`,
        changes: [],
        actionLabel: `Travel to ${dest.name}`,
      });
    } else {
      scrollTop();
    }
  };

  /** Pay the Watch's book to lose a few pages. Corrupt, effective, and
   *  exactly the kind of thing that works until it doesn't. */
  const bribeWatch = () => {
    if (!run || run.pendingEvent || run.heat <= 0) return;
    const cost = bribeCost(run);
    if (run.gold < cost) return;
    const applied = applyEffects(run, {
      gold: -cost,
      heat: -25,
      karma: -2,
      factions: { watch: -2 },
    });
    persistRun({
      ...applied.state,
      notices: [
        "No money changes hands where anyone can see it. It rarely does, in a well-run bribe. By morning, a few pages of the Watch's book on you have been misfiled into some other Warden's century.",
        ...applied.state.notices,
      ].slice(0, 5),
    });
  };

  /** Move one unit of a thing between your pack and the home stash. */
  const stashItem = (itemId: string) => {
    if (!run || (run.inventory[itemId] ?? 0) <= 0) return;
    const inventory = { ...run.inventory };
    const qty = (inventory[itemId] ?? 0) - 1;
    if (qty <= 0) delete inventory[itemId];
    else inventory[itemId] = qty;
    persistRun({
      ...run,
      inventory,
      base: {
        ...run.base,
        stash: {
          ...run.base.stash,
          [itemId]: (run.base.stash[itemId] ?? 0) + 1,
        },
      },
    });
  };

  const takeFromStash = (itemId: string) => {
    if (!run || (run.base.stash[itemId] ?? 0) <= 0) return;
    const stash = { ...run.base.stash };
    const qty = (stash[itemId] ?? 0) - 1;
    if (qty <= 0) delete stash[itemId];
    else stash[itemId] = qty;
    persistRun({
      ...run,
      base: { ...run.base, stash },
      inventory: {
        ...run.inventory,
        [itemId]: (run.inventory[itemId] ?? 0) + 1,
      },
    });
  };

  /** Build the borrowed room into a house, one gold-heavy step at a
   *  time. Each level is a real thing in the world: locks, walls, a
   *  household — and a harder target. */
  const upgradeBase = () => {
    if (!run || run.base.level >= 3) return;
    const next = BASE_LEVELS[run.base.level + 1];
    if (!next || run.gold < next.cost) return;
    persistRun({
      ...run,
      gold: run.gold - next.cost,
      base: { ...run.base, level: next.level },
      notices: [
        `The work takes days and every coin of it: ${next.name.toLowerCase()} now. ${next.desc}`,
        ...run.notices,
      ].slice(0, 5),
    });
  };

  const sendAlly = (npcId: NpcId, missionId: string) => {
    if (!run) return;
    const def = allyMissionById(missionId);
    if (!def) return;
    persistRun({
      ...run,
      allyMissions: [
        ...run.allyMissions.filter((m) => m.npcId !== npcId),
        { npcId, missionId, dueDecision: run.decisions + def.duration },
      ],
    });
  };

  const unlockSkill = (skillId: string) => {
    if (!run || run.skillPoints <= 0 || run.skills.includes(skillId)) return;
    // Round thirty: a capstone closes its twin. Learning one of the
    // two tier-10 roads ends the other — a real choice, stated on
    // both skills' text and enforced here, at the tap.
    const def = CLASSES.flatMap((c) => c.skills).find((sk) => sk.id === skillId);
    if (def?.excludes && run.skills.includes(def.excludes)) {
      setPanelResult({
        title: "That road is closed",
        text: "You chose the other capstone of this road, and a Warden's road forks only once at the top. The Respec panel (Warden shelf — Level & growth) can hand the whole road back if the choice itself was wrong.",
        changes: [],
        actionLabel: "Learn a skill",
      });
      return;
    }
    persistRun({
      ...run,
      skillPoints: run.skillPoints - 1,
      skills: [...run.skills, skillId],
    });
  };

  const buyItem = (itemId: string) => {
    if (!run || !claimTap(`buy:${itemId}`, run)) return;
    const item = itemById(itemId);
    if (!item) return;
    const price = buyPrice(run, item);
    if (run.gold < price) return;
    if (item.gear && (run.inventory[itemId] ?? 0) > 0) return;
    // Round thirty-two: bought food is stamped with its spoiling
    // dawn the moment it changes hands.
    persistRun(
      recordGoldFlow(
        stampFood(
          {
            ...run,
            gold: run.gold - price,
            inventory: { ...run.inventory, [itemId]: (run.inventory[itemId] ?? 0) + 1 },
          },
          itemId,
        ),
        -price,
      ),
    );
  };

  /** Round thirty-two: eating from the pack — the explicit action,
   *  beside the pack's own Use buttons. */
  const eatItem = (itemId: string) => {
    if (!run) return;
    const res = eatFood32(run, itemId);
    persistRun(res.state);
    setPanelResult({
      title: "🍲 A meal, eaten",
      text: res.note,
      changes: [],
      actionLabel: "Eat",
    });
  };

  const sellItem = (itemId: string) => {
    if (!run || !claimTap(`sell:${itemId}`, run)) return;
    const item = itemById(itemId);
    if (!item || (run.inventory[itemId] ?? 0) <= 0) return;
    const inventory = { ...run.inventory };
    const qty = (inventory[itemId] ?? 0) - 1;
    if (qty <= 0) delete inventory[itemId];
    else inventory[itemId] = qty;
    const price = sellPrice(run, item);
    persistRun(recordGoldFlow({ ...run, gold: run.gold + price, inventory }, price));
  };

  const useItem = (itemId: string) => {
    if (!run) return;
    const item = itemById(itemId);
    if (!item?.use || (run.inventory[itemId] ?? 0) <= 0) return;
    const useEffects: Effects = {
      ...item.use,
      items: { [itemId]: -1 },
    };
    if (item.use.health) {
      useEffects.health = item.use.health + modifiers(run).healBonus;
    }
    if (item.curesInjury) useEffects.cureInjury = true;
    if (item.useBuff) useEffects.buff = item.useBuff;
    const { state: applied } = applyEffects(run, useEffects);
    // The strangers' support goods feed the whole table: using one
    // lifts every sworn ally's loyalty and regard too.
    if (item.allyBoost && applied.allies.length > 0) {
      const boost: Effects = { npcs: {}, loyalty: {} };
      for (const allyId of applied.allies) {
        if (applied.dead.includes(allyId)) continue;
        boost.npcs![allyId] = item.allyBoost;
        boost.loyalty![allyId] = item.allyBoost;
      }
      const lifted = applyEffects(applied, boost);
      persistRun({
        ...lifted.state,
        notices: [
          `Shared strength: your sworn ${applied.allies.length === 1 ? "ally feels" : "allies feel"} it too (+${item.allyBoost} loyalty). Support, in Vesskar, is a thing you can hand someone.`,
          ...lifted.state.notices,
        ].slice(0, 5),
      });
      return;
    }
    persistRun(applied);
  };

  const acceptQuest = (questId: string) => {
    if (!run) return;
    const quest = QUESTS.find((q) => q.id === questId);
    persistRun({
      ...run,
      quests: { ...run.quests, [questId]: "active" },
      questDue: quest?.deadlineDays
        ? { ...run.questDue, [questId]: run.day + quest.deadlineDays }
        : run.questDue,
    });
  };

  const turnInQuest = (questId: string) => {
    if (!run) return;
    const quest = QUESTS.find((q) => q.id === questId);
    if (!quest || run.quests[questId] !== "active" || !quest.completeWhen(run)) return;
    const { state: applied } = applyEffects(run, quest.reward);
    const done: GameState = {
      ...applied,
      rankScore: applied.rankScore + 10,
      quests: { ...applied.quests, [questId]: "done" },
      trackedQuest: applied.trackedQuest === questId ? null : applied.trackedQuest,
      trackedQuests: applied.trackedQuests.filter((id) => id !== questId),
      notices: [quest.rewardText, ...applied.notices].slice(0, 5),
      chronicle: [
        ...applied.chronicle,
        {
          chapter: scene?.chapter ?? 1,
          sceneTitle: "A task completed",
          action: quest.title,
          outcome: quest.rewardText,
          freeform: false,
        },
      ],
    };
    persistRun(
      addJournal(
        done,
        `Task kept — ${quest.title}`,
        `Another promise the harbor watched me keep. ${quest.rewardText}`,
      ),
    );
    pushToasts([{ text: `Task kept: ${quest.title}.`, tone: "good" }]);
  };

  /** Track a quest on the ledger card — up to five at once (round 21),
   *  each with its objective, progress, and deadline riding at the top
   *  of the screen until it's done. */
  const toggleTrackedQuest = (questId: string) => {
    if (!run) return;
    const { list, refused } = toggleTrackedQuestId(run.trackedQuests, questId);
    if (refused) {
      pushToasts([
        {
          text: `You can track ${MAX_TRACKED_QUESTS} quests at once. Untrack one first — tap its Track button again.`,
          tone: "bad",
        },
      ]);
      return;
    }
    persistRun({
      ...run,
      trackedQuests: list,
      trackedQuest: list[0] ?? null,
    });
  };

  /** A real conversation at home: the ally talks, you answer, and the
   *  answer lands on Loyalty — the meter that decides if they stay.
   *  Two written exchanges per soul; after that, one quiet talk a day. */
  const talkReply = (npcId: NpcId, reply: TalkReply, stage: number) => {
    if (!run) return;
    const { state: applied } = applyEffects(run, reply.effects);
    persistRun({
      ...applied,
      talks: { ...applied.talks, [npcId]: stage + 1 },
    });
    setTalkResponse(reply.response);
  };

  const quietTalk = (npcId: NpcId) => {
    if (!run || run.lastTalkDay[npcId] === run.day) return;
    const npc = CAST.find((c) => c.id === npcId);
    const first = npc?.name.split(" ")[0] ?? "They";
    const { state: applied } = applyEffects(run, {
      loyalty: { [npcId]: 2 },
    });
    persistRun({
      ...applied,
      lastTalkDay: { ...applied.lastTalkDay, [npcId]: run.day },
    });
    setTalkResponse(
      `No business, no errands — just the end of a day under your own roof, and ${first} unhurried for once. Nothing is decided. Something is kept. (+2 Loyalty)`,
    );
  };

  const dismissNotices = () => {
    if (!run) return;
    persistRun({ ...run, notices: [] });
  };

  const visibleChoices = useMemo(() => {
    if (!scene || !run) return [];
    return scene.choices.filter((c) => !c.visibleWhen || c.visibleWhen(run));
  }, [scene, run]);

  const visibleEventChoices = useMemo(() => {
    if (!activeEvent || !run) return [];
    return activeEvent.choices.filter((c) => !c.visibleWhen || c.visibleWhen(run));
  }, [activeEvent, run]);

  if (slot1Query.isPending || slot3Query.isPending || slot4Query.isPending || !slots || !save) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <p className="font-display tracking-widest text-[var(--dim)] uppercase">
          The harbor is waking…
        </p>
      </div>
    );
  }

  // ---------------- Setup screen: name, past, difficulty ----------------
  if (screen === "setup") {
    const DIFFICULTIES: { id: Difficulty; name: string; desc: string }[] = [
      {
        id: "story",
        name: "Story",
        desc: "The harbor still remembers everything — but its teeth are blunter: trouble strikes less often and costs less when it lands, you start with 20 more gold, and the Watch's interest cools fast. For the tale, first.",
      },
      {
        id: "normal",
        name: "Normal",
        desc: "Vesskar as written. Trouble at its natural rate, prices at their natural cruelty, and a collapse at 0 Health that Anselm's infirmary — not a grave — answers.",
      },
      {
        id: "hardcore",
        name: "Hardcore",
        desc: "Trouble strikes oftener and lands harder, you start 10 gold poorer, the Watch forgets nothing — and if your Health reaches zero, the run ends. Permanently. Your name goes on the memorial roll of this ledger, and the seal passes on.",
      },
    ];
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <p className="font-display mt-4 text-center text-xs tracking-[0.3em] text-[var(--dim)] uppercase">
            {SLOT_LABELS[activeSlot]} · A new Warden
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            Who takes the seal?
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-center text-[15px] leading-relaxed text-[var(--dim)]">
            Class is what you can do. This is who you <em>are</em> — the name
            the harbor will curse or bless, the life you lived before the
            seal, and how sharp the city's teeth are allowed to be.
          </p>

          <div className="mt-5">
            <SubNav
              label="New Warden steps"
              value={setupStep}
              onChange={(id) => setSetupStep(id as typeof setupStep)}
              tabs={[
                ["name", "1 · Name & identity"],
                ["past", "2 · Your past"],
                ["terms", "3 · Difficulty & bargains"],
                ["opening", "4 · Seed & opening"],
              ]}
            />
          </div>

          {setupStep === "name" && (
          <>
          <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <label
              htmlFor="warden-name"
              className="font-display text-xs font-semibold tracking-widest uppercase"
            >
              Your Warden's name
            </label>
            <input
              id="warden-name"
              type="text"
              value={setupName}
              maxLength={40}
              onChange={(e) => setSetupName(e.target.value)}
              placeholder="e.g. Wren Halloway — or leave it blank"
              className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[16px]"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
              Leave it blank and the harbor will name you itself — it always
              does. Your name goes on the ending card and, on Hardcore, the
              memorial roll.
            </p>
          </section>

          <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
              The Warden, in the flesh — all of it yours to name
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Skin, blood, gender, heart, and tongues. The harbor sees all
              of it, speaks to all of it, and — being Vesskar — prices
              none of it above what you do. Every field is optional; an
              unchosen field is simply a door you haven't opened.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="id-skin" className="font-display text-[11px] font-semibold tracking-widest uppercase">Skin</label>
                <select
                  id="id-skin"
                  value={setupIdentity.skin}
                  onChange={(e) => setSetupIdentity({ ...setupIdentity, skin: e.target.value })}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
                >
                  <option value="">Unchosen</option>
                  {SKIN_TONES.map((t) => (<option key={t} value={t}>{t}</option>))}
                </select>
              </div>
              <div>
                <label htmlFor="id-heritage" className="font-display text-[11px] font-semibold tracking-widest uppercase">Heritage</label>
                <select
                  id="id-heritage"
                  value={setupIdentity.heritage}
                  onChange={(e) => setSetupIdentity({ ...setupIdentity, heritage: e.target.value })}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
                >
                  <option value="">Unchosen</option>
                  {HERITAGES.map((t) => (<option key={t} value={t}>{t}</option>))}
                </select>
              </div>
              <div>
                <label htmlFor="id-gender" className="font-display text-[11px] font-semibold tracking-widest uppercase">Gender</label>
                <select
                  id="id-gender"
                  value={setupIdentity.gender}
                  onChange={(e) => setSetupIdentity({ ...setupIdentity, gender: e.target.value })}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
                >
                  <option value="">Unchosen</option>
                  {GENDERS.map((t) => (<option key={t} value={t}>{t}</option>))}
                </select>
                {setupIdentity.gender === "Another word of my own" && (
                  <input
                    type="text"
                    aria-label="Your gender, in your own word"
                    maxLength={40}
                    value={setupIdentity.genderCustom}
                    onChange={(e) => setSetupIdentity({ ...setupIdentity, genderCustom: e.target.value })}
                    placeholder="Your word for it"
                    className="mt-2 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
                  />
                )}
              </div>
              <div>
                <label htmlFor="id-orientation" className="font-display text-[11px] font-semibold tracking-widest uppercase">Your heart answers to</label>
                <select
                  id="id-orientation"
                  value={setupIdentity.orientation}
                  onChange={(e) => setSetupIdentity({ ...setupIdentity, orientation: e.target.value })}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
                >
                  <option value="">Unchosen</option>
                  {ORIENTATIONS.map((t) => (<option key={t} value={t}>{t}</option>))}
                </select>
              </div>
            </div>
            <p className="font-display mt-3 text-[11px] font-semibold tracking-widest uppercase">
              Tongues besides the common one
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {LANGUAGE_OPTIONS.map((lang) => {
                const picked = setupIdentity.languages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={picked}
                    onClick={() =>
                      setSetupIdentity({
                        ...setupIdentity,
                        languages: picked
                          ? setupIdentity.languages.filter((l) => l !== lang)
                          : [...setupIdentity.languages, lang].slice(0, 6),
                      })
                    }
                    className={`min-h-10 rounded-lg px-3 py-2 text-[13px] font-semibold ${picked ? "bg-[var(--accent)] text-[#101216]" : "border border-[var(--border)]"}`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
              Harbor folk speak many tongues; sharing one opens doors the
              common speech keeps shut — and the engine that judges your
              words knows which ones are yours.
            </p>
          </section>

          </>
          )}

          {setupStep === "past" && (
          <>
          <h2 className="font-display mt-6 text-sm font-bold tracking-widest uppercase">
            Your past — the life the harbor already knows
          </h2>
          <label className="sr-only" htmlFor="past-search">Search pasts</label>
          <input
            id="past-search"
            type="search"
            value={setupPastQuery}
            onChange={(e) => { setSetupPastQuery(e.target.value); setSetupPastShown(4); }}
            placeholder="Search pasts…"
            className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[15px]"
          />
          <div className="mt-3 space-y-3">
            {PASTS.filter(
              (past) =>
                setupPastQuery.trim() === "" ||
                `${past.name} ${past.epithet} ${past.desc}`
                  .toLowerCase()
                  .includes(setupPastQuery.trim().toLowerCase()),
            ).slice(0, setupPastShown).map((past) => {
              const picked = setupPast?.id === past.id;
              return (
                <section
                  key={past.id}
                  className={`rounded-xl border-2 bg-[var(--surface)] p-4 ${
                    picked ? "border-[var(--accent)]" : "border-[var(--border)]"
                  }`}
                >
                  <h3 className="font-display text-lg font-bold">{past.name}</h3>
                  <p className="text-sm text-[var(--accent)] italic">{past.epithet}</p>
                  <p className="mt-2 text-[15px] leading-relaxed">{past.desc}</p>
                  <p className="font-display mt-3 text-[11px] font-semibold tracking-widest uppercase">
                    The harbor remembers · {past.startText}
                  </p>
                  <button
                    type="button"
                    aria-pressed={picked}
                    onClick={() => {
                      setSetupPast(past);
                      setSetupPastCustom(null);
                    }}
                    className={`font-display mt-3 min-h-11 w-full rounded-xl px-6 py-2.5 text-xs font-bold tracking-widest uppercase ${
                      picked
                        ? "bg-[var(--accent)] text-[#101216]"
                        : "border border-[var(--border)]"
                    }`}
                  >
                    {picked ? "This is who I was" : `I was ${past.name.toLowerCase()}…`}
                  </button>
                </section>
              );
            })}
          </div>

          {PASTS.filter(
            (past) =>
              setupPastQuery.trim() === "" ||
              `${past.name} ${past.epithet} ${past.desc}`
                .toLowerCase()
                .includes(setupPastQuery.trim().toLowerCase()),
          ).length > setupPastShown && (
            <button
              type="button"
              onClick={() => setSetupPastShown((n) => n + 4)}
              className="font-display mt-3 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase"
            >
              Show more pasts (
              {PASTS.filter(
                (past) =>
                  setupPastQuery.trim() === "" ||
                  `${past.name} ${past.epithet} ${past.desc}`
                    .toLowerCase()
                    .includes(setupPastQuery.trim().toLowerCase()),
              ).length - setupPastShown}{" "}
              more)
            </button>
          )}
          <section
            className={`mt-3 rounded-xl border-2 bg-[var(--surface)] p-4 ${
              setupPastCustom ? "border-[var(--accent)]" : "border-dashed border-[var(--border)]"
            }`}
          >
            <h3 className="font-display text-lg font-bold">Write your own past</h3>
            <p className="text-sm text-[var(--accent)] italic">None of these lives is yours? Then tell it yourself.</p>
            <p className="mt-2 text-[15px] leading-relaxed">
              Write the life you lived before the seal, in your own words.
              The harbor will speak it back to you, the freeform engine
              will hold it in mind when it judges what you do, and people
              will react to the <em>shape</em> of it — pick who remembers
              you, and how.
            </p>
            <label
              htmlFor="custom-past-text"
              className="font-display mt-3 block text-[11px] font-semibold tracking-widest uppercase"
            >
              Your past, in your words
            </label>
            <textarea
              id="custom-past-text"
              value={setupPastCustom?.text ?? ""}
              maxLength={300}
              rows={3}
              onChange={(e) =>
                setSetupPastCustom({
                  text: e.target.value,
                  echo: setupPastCustom?.echo ?? "trusted",
                })
              }
              placeholder="e.g. I ran messages for a smuggling ring out of Athens-by-the-sea and walked away the night it burned…"
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[16px] leading-relaxed"
            />
            <p className="font-display mt-3 text-[11px] font-semibold tracking-widest uppercase">
              How does the harbor remember you?
            </p>
            <div className="mt-2 space-y-2">
              {CUSTOM_PAST_ECHOES.map((echo) => {
                const picked = setupPastCustom?.echo === echo.id;
                return (
                  <button
                    key={echo.id}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => {
                      setSetupPastCustom({
                        text: setupPastCustom?.text ?? "",
                        echo: echo.id,
                      });
                      setSetupPast(null);
                    }}
                    className={`w-full rounded-lg border-2 px-3 py-2.5 text-left ${
                      picked ? "border-[var(--accent)]" : "border-[var(--border)]"
                    }`}
                  >
                    <span className="text-sm font-semibold">{echo.name}</span>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-[var(--dim)]">{echo.desc}</span>
                  </button>
                );
              })}
            </div>
            {setupPastCustom && setupPastCustom.text.trim().length < 10 && (
              <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
                A few more words — the harbor needs at least a sentence of
                you to remember. ({setupPastCustom.text.trim().length}/10)
              </p>
            )}
          </section>

          </>
          )}

          {setupStep === "terms" && (
          <>
          <h2 className="font-display mt-6 text-sm font-bold tracking-widest uppercase">
            How sharp are the city's teeth?
          </h2>
          <div className="mt-3 space-y-3">
            {DIFFICULTIES.map((d) => {
              const picked = setupDifficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => setSetupDifficulty(d.id)}
                  className={`w-full rounded-xl border-2 bg-[var(--surface)] p-4 text-left ${
                    picked ? "border-[var(--accent)]" : "border-[var(--border)]"
                  }`}
                >
                  <span className="font-display text-base font-bold">
                    {d.name}
                    {d.id === "hardcore" ? " — death is final" : ""}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-[var(--dim)]">
                    {d.desc}
                  </span>
                </button>
              );
            })}
          </div>


          {save?.legacySeed && (
            <section className={`mt-6 rounded-xl border-2 bg-[var(--surface)] p-4 ${setupLegacy ? "border-[var(--accent)]" : "border-[var(--border)]"}`}>
              <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
                🕯 A Legacy Run — the line goes on
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                {save.legacySeed.name}
                {save.legacySeed.epithet ? `, ${save.legacySeed.epithet},` : ""} is
                remembered in this harbor. Begin as their descendant and the world
                keeps the memory: the name in the press's archives, the bloodline's
                standing echoing in how the harbor first reads you
                {save.legacySeed.heirloomId
                  ? ", and one heirloom carried over in your pack"
                  : ""}
                . The echo is modest and it is printed here in full:{" "}
                <strong className="text-[var(--text)]">
                  {save.legacySeed.karma < 0 ? "+10" : "+4"} starting wanted heat
                </strong>{" "}
                (the line's debts are remembered too)
                {save.legacySeed.reputation >= 60
                  ? ", and +4 reputation from a name the harbor respected"
                  : ""}
                . Legacy Runs chain — a descendant of a descendant remembers both.
              </p>
              <button
                type="button"
                aria-pressed={setupLegacy}
                aria-label="Begin this Warden as a Legacy Run descendant"
                onClick={() => setSetupLegacy((v) => !v)}
                className={`font-display mt-3 min-h-11 w-full rounded-xl px-6 py-2.5 text-xs font-bold tracking-widest uppercase ${
                  setupLegacy
                    ? "bg-[var(--accent)] text-[#101216]"
                    : "border border-[var(--border)]"
                }`}
              >
                {setupLegacy
                  ? `🕯 Legacy Run — descendant of ${save.legacySeed.name}`
                  : "Begin as a fresh line instead"}
              </button>
            </section>
          )}

          <section className={`mt-6 rounded-xl border-2 bg-[var(--surface)] p-4 ${setupIron ? "border-[var(--danger)]" : "border-[var(--border)]"}`}>
            <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
              ⚔ The Iron Warden bargain — optional, and forever
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Swear it, and <strong className="text-[var(--text)]">death is final for this Warden</strong> — on any
              difficulty. When this Warden's body gives out, they die: no infirmary collapse, and{" "}
              <strong className="text-[var(--text)]">no save from before the death can ever be loaded again</strong> —
              not from this ledger, not from a save code; an exported Iron Warden stays Iron, and their
              grave stays shut. What does not end is the world: your heir inherits the chronicle, the
              house, the businesses, and the city's whole memory of the Warden who fell, exactly as the
              inheritance law already gives. And one more clause, in plain words: the Undertide — the
              drowned country where all the dead go — receives an Iron Warden into its chronicle, but
              the road back through its seven stages is sealed to the Iron oath. No Iron Warden returns.
              Normal Wardens are untouched by any of this. Read it twice.
              There is no unswearing it.
            </p>
            <button
              type="button"
              aria-pressed={setupIron}
              aria-label="Swear the Iron Warden bargain for this Warden"
              onClick={() => setSetupIron((v) => !v)}
              className={`font-display mt-3 min-h-11 w-full rounded-xl px-6 py-2.5 text-xs font-bold tracking-widest uppercase ${
                setupIron
                  ? "bg-[var(--danger)] text-white"
                  : "border border-[var(--border)]"
              }`}
            >
              {setupIron ? "⚔ Iron Warden — death is final" : "Swear the Iron bargain"}
            </button>
          </section>

          </>
          )}

          {setupStep === "opening" && (
          <>
          <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <label
              htmlFor="opening-picker"
              className="font-display text-xs font-semibold tracking-widest uppercase"
            >
              🌅 The opening — how this Warden's story begins
            </label>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Twenty-six beginnings stand in the forge, each anchored in the orbit
              of one of the harbor's own — a person, a place, a debt, a rumor —
              each with its own district, its own first thread, and its own weather.
              Every thread leads somewhere real. Choose one, or let the harbor choose.
            </p>
            <select
              id="opening-picker"
              value={setupOpeningId}
              onChange={(e) => setSetupOpeningId(e.target.value)}
              className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            >
              <option value="">Let the harbor choose</option>
              {OPENINGS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title} — {o.forgeLine ?? o.beganLine}
                </option>
              ))}
            </select>
          </section>

          <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <label
              htmlFor="harbor-seed"
              className="font-display text-xs font-semibold tracking-widest uppercase"
            >
              Harbor seed — optional
            </label>
            <input
              id="harbor-seed"
              type="text"
              value={setupSeed}
              maxLength={12}
              onChange={(e) => setSetupSeed(e.target.value)}
              placeholder="Leave blank — the harbor rolls its own"
              className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[16px] uppercase"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
              No two beginnings: the seed deals your arrival — which shore
              you land on, the harbor's mood, the weather, the hour, who's
              already having a week of it. Leave it blank and the harbor
              deals fresh (and never the same opening twice in a row on
              this ledger). Type a friend's seed to stand exactly where
              they stood.
            </p>
          </section>

          {(save?.runsCompleted ?? 0) > 0 && (
            <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
                New Game+ — a legacy from your finished runs
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                {save?.runsCompleted} {save?.runsCompleted === 1 ? "run" : "runs"} finished on this
                device. The harbor remembers its Wardens: carry one inheritance
                into this life — each with its price, because everything here has one.
              </p>
              <div className="mt-3 space-y-2">
                {[
                  { id: "none", label: "No legacy", desc: "A clean life, owed nothing, owing nothing." },
                  { id: "purse", label: "The Widow's Purse", desc: "+30 gold at the start — a prior Warden's leavings, left where the right hands would find them." },
                  { id: "scarred", label: "Scarred & Seasoned", desc: "+5 Power, but Health starts at 90: the body remembers what the name earned." },
                  { id: "known", label: "A Known Name", desc: "+8 Reputation — doors open a crack wider for a face the harbor half-remembers." },
                  { id: "marked", label: "The Marked Inheritance", desc: "+40 gold and +15 starting heat: money with a history, and the history has your new name in it." },
                ].map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={setupNgPlus === o.id}
                    onClick={() => setSetupNgPlus(o.id)}
                    className={`w-full rounded-lg border-2 px-3 py-2.5 text-left ${
                      setupNgPlus === o.id ? "border-[var(--accent)]" : "border-[var(--border)]"
                    }`}
                  >
                    <span className="text-sm font-semibold">{o.label}</span>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-[var(--dim)]">{o.desc}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          </>
          )}

          <div className="mt-6 flex gap-2">
            <button
              type="button"
              disabled={setupStep === "name"}
              onClick={() =>
                setSetupStep(
                  setupStep === "opening" ? "terms" : setupStep === "terms" ? "past" : "name",
                )
              }
              className="font-display min-h-11 flex-1 rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold tracking-widest uppercase disabled:opacity-40"
            >
              ← Back a step
            </button>
            <button
              type="button"
              disabled={setupStep === "opening"}
              onClick={() =>
                setSetupStep(
                  setupStep === "name" ? "past" : setupStep === "past" ? "terms" : "opening",
                )
              }
              className="font-display min-h-11 flex-1 rounded-xl border border-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest uppercase disabled:opacity-40"
            >
              Next step →
            </button>
          </div>

          <button
            type="button"
            disabled={!setupPast && !(setupPastCustom && setupPastCustom.text.trim().length >= 10)}
            onClick={() => setScreen("class")}
            className="font-display mt-6 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase disabled:opacity-50"
          >
            {setupPast || (setupPastCustom && setupPastCustom.text.trim().length >= 10)
              ? "Now — the life you made of it (your class)"
              : "Pick your past first"}
          </button>
          <button
            type="button"
            onClick={() => setScreen("title")}
            className="font-display mt-3 min-h-11 w-full rounded-xl border border-[var(--border)] px-6 py-2 text-xs font-semibold tracking-widest uppercase"
          >
            Not yet — back to the harbor
          </button>
        </main>
      </div>
    );
  }

  // ---------------- Class screen ----------------
  if (screen === "class") {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <p className="font-display mt-4 text-center text-xs tracking-[0.3em] text-[var(--dim)] uppercase">
            Before the seal
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            Who were you, before Vesskar?
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-center text-[15px] leading-relaxed text-[var(--dim)]">
            Your past is who you were. Your class is what you made of it —
            the craft you practiced until the harbor had a word for you. It
            sets your starting strengths and the skill tree you'll grow
            along.
          </p>
          <div className="mt-5">
            <SubNav
              label="Classes"
              value={classPick || CLASSES[0]?.id || ""}
              onChange={(id) => { setClassPick(id); setClassSkillsOpen(false); }}
              tabs={[
                ...CLASSES.map((c) => [c.id, c.name] as [string, string]),
                ["forge", "⚒ Forge your own"] as [string, string],
              ]}
            />
          </div>
          <div className="mt-4 space-y-4">
            {CLASSES.filter((cls) => cls.id === (classPick || CLASSES[0]?.id)).map((cls) => (
              <section
                key={cls.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="font-display text-xl font-bold">{cls.name}</h2>
                <p className="text-sm text-[var(--accent)] italic">{cls.epithet}</p>
                <p className="mt-2 text-[15px] leading-relaxed">{cls.desc}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                  {cls.backstory}
                </p>
                <p className="font-display mt-3 text-[11px] font-semibold tracking-widest uppercase">
                  Starts with · {cls.startText}
                </p>
                <button
                  type="button"
                  aria-expanded={classSkillsOpen}
                  onClick={() => setClassSkillsOpen((v) => !v)}
                  className="font-display mt-2 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                >
                  {classSkillsOpen ? "Hide the skill tree" : `See the skill tree (${cls.skills.length} skills)`}
                </button>
                {classSkillsOpen && (
                  <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
                    Skill tree: {cls.skills.map((s) => s.name).join(" · ")}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => pickClass(cls)}
                  className="font-display mt-3 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
                >
                  {freshRun ? `Begin as ${cls.name}` : `Become ${cls.name}`}
                </button>
              </section>
            ))}
            {classPick === "forge" && (
            <section className="rounded-xl border-2 border-dashed border-[var(--accent)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-xl font-bold">Forge your own build</h2>
              <p className="text-sm text-[var(--accent)] italic">None of the named paths is you? Then build the Warden who is.</p>
              <p className="mt-2 text-[15px] leading-relaxed">
                Name your own path, spend a fixed pool of points across
                the same strengths the presets draw from, and take up to
                two starting skills from any two schools of the existing
                trees. The pool and the caps are the presets' own
                arithmetic — a forged build stands beside them, never
                above them.
              </p>
              <div className="mt-3">
                <CustomBuildEditor value={buildDraft} onChange={setBuildDraft} />
              </div>
              <button
                type="button"
                disabled={buildReady(buildDraft) !== null}
                onClick={() => pickCustomBuild(buildDraft)}
                className="font-display mt-3 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase disabled:opacity-50"
              >
                {buildReady(buildDraft) === null
                  ? freshRun
                    ? `Begin as ${buildDraft.name.trim()}`
                    : `Become ${buildDraft.name.trim()}`
                  : "Name it, spend the pool, pick two schools"}
              </button>
              {buildReady(buildDraft) && (
                <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
                  {buildReady(buildDraft)}
                </p>
              )}
            </section>
            )}
          </div>
          <button
            type="button"
            onClick={() => setScreen(freshRun ? "setup" : run ? "game" : "title")}
            className="font-display mt-4 min-h-11 w-full rounded-xl border border-[var(--border)] px-6 py-2 text-xs font-semibold tracking-widest uppercase"
          >
            Not yet — back
          </button>
        </main>
      </div>
    );
  }

  // ---------------- Ending screen ----------------
  if (screen === "ending" && endingId) {
    const regular = REGULAR_ENDINGS.find((e) => e.id === endingId);
    const lastRun = lastRunRef.current;
    // Round twelve: the emergent ending. When the record lands on the
    // catch-all road but is genuinely near NONE of the authored
    // endings, the game composes the ending from the Warden's actual
    // book instead of forcing a shape that doesn't fit.
    const emergent =
      endingId === "divided" && lastRun ? emergentEndingFor(lastRun) : null;
    const title = emergent
      ? emergent.title
      : regular
        ? regular.title
        : "The Ferryman of Vesskar";
    const epithet = emergent
      ? emergent.tone === "good"
        ? "The Ending the Harbor Composed"
        : emergent.tone === "bad"
          ? "The Ending the Harbor Composed, in a Lower Key"
          : "The Ending the Harbor Composed, in Its Own Words"
      : regular
        ? regular.epithet
        : "The One Who Paid for Everyone";
    const lastClass = lastRun ? displayClass(lastRun) : undefined;
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <img
            loading="lazy"
            decoding="async"
            src={chapter3Img}
            alt="The bell tower above a storm-flooded square, crowds with torches below"
            className="mt-4 aspect-[16/8] w-full rounded-xl object-cover"
          />
          <p className="font-display mt-6 text-center text-xs tracking-[0.3em] text-[var(--dim)] uppercase">
            Your story ends
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold sm:text-4xl">
            {title}
          </h1>
          <p className="mt-1 text-center text-[var(--accent)] italic">
            {epithet}
          </p>
          {lastClass && (
            <p className="mt-1 text-center text-sm text-[var(--dim)]">
              You walked this road as {lastClass.name} — {lastClass.epithet}.
            </p>
          )}
          {lastRun && (
            <>
              <div className="mt-6 space-y-4 text-[17px] leading-relaxed">
                {(emergent
                  ? emergent.paragraphs
                  : endingEpilogue(endingId, lastRun)
                ).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {emergent && (
                <p className="mt-2 text-center text-[13px] text-[var(--dim)] italic">
                  No authored road fit this life, so Vesskar composed its
                  ending from the record itself — every sentence above is
                  true of this Warden&apos;s book.
                </p>
              )}
              <div className="mt-8">
                <EndingCard
                  state={lastRun}
                  endingTitle={title}
                  epithet={epithet}
                  secret={endingId === "ferryman"}
                />
              </div>
              <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                  The line — {lineStatus(lastRun).label.toLowerCase()}
                </h2>
                <p className="text-sm leading-relaxed">
                  {lineStatus(lastRun).extinct
                    ? lineStatus(lastRun).chosen
                      ? "This Warden's line ends with them — by their own free choice, made with the price in view: no heir of the blood, the heritage closed, the generational wealth passing out of the name by will or by auction. The harbor does not call it a tragedy. It calls it a life, complete, in the shape its owner chose."
                      : "This Warden's line ends with them: no child lives to carry the name, and what they built will pass out of the blood — by the will's routing, or scattered to creditors and the harbor. A dynasty was possible. This is the other shape a life takes."
                    : `${lineStatus(lastRun).livingChildren} ${lineStatus(lastRun).livingChildren === 1 ? "child" : "children"} of the line live${lineStatus(lastRun).livingGrandchildren > 0 ? `, and ${lineStatus(lastRun).livingGrandchildren} of the next generation after them` : ""} — the name goes on into rooms this Warden will never enter, which was always the point of a line.`}
                </p>
              </section>
              <section className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                  The Warden you were
                </h2>
                <StatBlock state={lastRun} />
                <ul className="mt-4 space-y-1.5">
                  {CAST.map((npc) => (
                    <li
                      key={npc.id}
                      className="flex items-baseline justify-between text-sm"
                    >
                      <span>
                        {publicName(lastRun, npc.id)}
                        {lastRun.dead.includes(npc.id) ? " †" : ""}
                      </span>
                      <span className="text-[var(--dim)]">
                        {lastRun.dead.includes(npc.id)
                          ? `Dead — day ${lastRun.deaths.find((d) => d.npcId === npc.id)?.day ?? "?"}`
                          : `${relationshipLabel(lastRun.relationships[npc.id] ?? 0)} (${
                              (lastRun.relationships[npc.id] ?? 0) > 0
                                ? `+${lastRun.relationships[npc.id]}`
                                : (lastRun.relationships[npc.id] ?? 0)
                            })`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
              {lastRun.deaths.length > 0 && (
                <section className="mt-4 rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-4">
                  <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                    ⚰ The memorial roll — who didn't see the ending
                  </h2>
                  <ul className="space-y-2">
                    {lastRun.deaths.map((d) => {
                      const npc = CAST.find((c) => c.id === d.npcId);
                      return (
                        <li key={d.npcId} className="text-sm leading-relaxed">
                          <strong>{npc ? publicName(lastRun, npc.id) : d.npcId}</strong> — day {d.day}.{" "}
                          {d.cause}. The bell tolled, and the story went on
                          without them — which is its own kind of consequence.
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                  The path you took · {lastRun.decisions} decisions
                </h2>
                <ol className="space-y-3">
                  {lastRun.chronicle.map((entry, i) => (
                    <li key={i} className="text-sm">
                      <p className="font-semibold">
                        <span className="text-[var(--dim)]">
                          Ch. {entry.chapter} — {entry.sceneTitle}:
                        </span>{" "}
                        {entry.action}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-[var(--dim)]">
                        {entry.outcome}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
          <div className="mt-8 flex flex-col gap-3">
            {lastRun && (
              <button
                type="button"
                onClick={() => continueLiving()}
                className="font-display min-h-12 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
              >
                Keep living in Vesskar — the free life
              </button>
            )}
            <p className="text-center text-[13px] leading-relaxed text-[var(--dim)]">
              The story is done, but the life doesn't have to be: keep this
              Warden, this family, these businesses and grudges, in an open
              harbor with no main mission — only the record, still being
              written, and what the harbor finally calls you.
            </p>
            <button
              type="button"
              onClick={() => startNewRun()}
              className="font-display min-h-12 rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
            >
              Play it differently
            </button>
            <button
              type="button"
              onClick={() => setScreen("title")}
              className="font-display min-h-12 rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
            >
              Back to the harbor
            </button>
          </div>
          <CreditLine className="mt-8" />
        </main>
      </div>
    );
  }

  // ---------------- Death screen: Hardcore's price ----------------
  if (screen === "death") {
    const lastRun = lastRunRef.current;
    const fallen = save.playerDeaths ?? [];
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <img
            loading="lazy"
            decoding="async"
            src={chapter3Img}
            alt="The bell tower above a storm-flooded square, crowds with torches below"
            className="mt-4 aspect-[16/8] w-full rounded-xl object-cover"
          />
          <p className="font-display mt-6 text-center text-xs tracking-[0.3em] text-[var(--danger)] uppercase">
            {lastRun?.r32?.iron ? "⚔ Iron Warden · No second dawn" : "Hardcore · No second dawn"}
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold sm:text-4xl">
            The Warden Falls
          </h1>
          <p className="mt-1 text-center text-[var(--accent)] italic">
            {lastRun?.wardenName
              ? `${lastRun.wardenName} — carried home on a door, day ${lastRun.day}`
              : `Carried home on a door, day ${lastRun?.day ?? "?"}`}
          </p>
          <div className="mt-6 space-y-4 text-[17px] leading-relaxed">
            <p>
              It ends the way Vesskar always said it could: not with a
              judgment or a bell, but with a body giving out under
              everything it was carrying. Anselm's people do what they can,
              which this time is a clean sheet and a closed door. Bram's
              ferry crosses at dusk with one passenger who pays no coin —
              some fares, it turns out, were prepaid in full.
            </p>
            <p>
              The council will argue about the seal by morning. The harbor
              argues about you for longer, in the way it argues about
              weather it survived.{" "}
              {lastRun?.flags.includes("natural_death")
                ? `No bargain was broken here: ${Math.floor(lastRun.wardenAge)} years is a full account by any harbor's arithmetic, and nature collects from Wardens exactly as it collects from stevedores. This run is over, this Warden is done, and the story does not rewind. What remains is the record — and the roll.`
                : "Hardcore keeps its bargain exactly: this run is over, this Warden is done, and the story does not rewind. What remains is the record — and the roll."}
            </p>
          </div>
          {lastRun && (
            <div className="mt-8">
              <EndingCard
                state={lastRun}
                endingTitle="The Warden Falls"
                epithet="Hardcore — death is final"
              />
            </div>
          )}
          {lastRun?.r32?.iron && (
            <section className="mt-4 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="End of the Iron Warden's run">
              <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                ⚔ End of the run — the Iron Warden's summary
              </h2>
              {(() => {
                const sum = ironSummary(lastRun);
                return (
                  <>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-[var(--dim)]">Days survived</dt>
                        <dd className="text-lg font-bold">{sum.days}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--dim)]">Level reached</dt>
                        <dd className="text-lg font-bold">{sum.level}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--dim)]">Decisions</dt>
                        <dd className="text-lg font-bold">{sum.decisions}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--dim)]">Chronicle entries</dt>
                        <dd className="text-lg font-bold">{sum.chronicleCount}</dd>
                      </div>
                    </dl>
                    <p className="mt-3 text-sm leading-relaxed">
                      <strong>How they died:</strong>{" "}
                      {lastRun.flags.includes("starved_death")
                        ? "Starved — the oldest death in the harbor, at an empty table."
                        : lastRun.flags.includes("natural_death")
                          ? `A natural death at ${Math.floor(lastRun.wardenAge)} — the years collected, as they collect from everyone.`
                          : lastRun.flags.includes("mortal_wound")
                            ? "Cut down in the dark — a grudge, collected."
                            : "Their body gave out under everything it was carrying."}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed">
                      <strong>Deeds the city remembers:</strong> {sum.deeds.join(" · ")}
                    </p>
                    <p className="mt-3 border-l-2 border-[var(--danger)] pl-3 text-[15px] leading-relaxed italic">
                      {sum.epitaph}
                    </p>
                    <p className="mt-3 text-[13px] leading-relaxed text-[var(--dim)]">
                      The bargain is kept: no save of this Warden from before this death will open again — the grave is cut into this ledger's book. The world below is not ended. The heir inherits it whole.
                    </p>
                  </>
                );
              })()}
            </section>
          )}
          {lastRun && (
            <section className="mt-4 rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] p-4" aria-label="The Undertide — the roads of the dead">
              <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                🌊 The Undertide — three roads for the dead
              </h2>
              {realmKind && (
                <p className="mb-2 rounded-lg border border-[var(--accent)] bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">
                  {realmKind === "bright"
                    ? "☀ You are on the Bright Shore now — and the world has changed around you to prove it: the light, the air, the very colors of the page are the Shore's. They stay while you rest here, and they lift only when the world's roads — the heir, the new soul — are taken up below."
                    : `🌊 You are in the Undertide now — the world has drowned around you: the light, the colors, the weight of the page are the drowned country's, and they deepen as you descend (${realmFallen?.r33.hell.stage ?? 0} of 7 stages passed). They lift only when a road leads you out — the Ghost's return, the heir, or a new soul.`}
                </p>
              )}
              <p className="text-sm leading-relaxed">
                The dead go down to the drowned country under the harbor — the same
                streets under black water, the same souls, a torment that does not
                sleep and does not soften, around the clock, for as long as the
                dead remain there. From that shore, three roads lead out, and the
                choice belongs to the dead one entirely: <strong>walk the seven
                stages</strong> and return to true life — as a Ghost, if revenge
                is what carried you, titled Ghost on your card for everyone to
                see; <strong>move on as your heir</strong>, through the
                inheritance law, below; or <strong>begin again</strong> as a new
                soul entirely.
              </p>
              <div className="mt-4 rounded-xl border border-dashed border-[var(--accent)] bg-[var(--surface)] p-4">
                <label htmlFor="death-freeform" className="font-display text-xs font-semibold tracking-widest uppercase">
                  …or speak / act in your own words
                </label>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  Even here. Say you climb, and the stage is attempted.
                  Say anything else, and the drowned country keeps it in
                  your chronicle — nothing typed here is dropped.
                </p>
                <textarea
                  id="death-freeform"
                  value={deathText}
                  onChange={(e) => setDeathText(e.target.value)}
                  rows={3}
                  placeholder="I climb. / Tell them I kept my word. / …"
                  className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px] leading-relaxed"
                />
                <button
                  type="button"
                  disabled={!deathText.trim()}
                  onClick={submitDeathText}
                  className="font-display mt-3 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[var(--on-accent)] uppercase disabled:opacity-50"
                >
                  Speak it in the Undertide
                </button>
                {hellNote && (
                  <p className="mt-3 text-sm leading-relaxed italic" role="status">{hellNote}</p>
                )}
              </div>
              {lastRun.r32?.iron ? (
                <p className="mt-3 text-sm leading-relaxed">
                  <strong>The Iron oath seals the first road.</strong>{" "}
                  {lastRun.wardenName || "This Warden"} has been received into
                  the Undertide's chronicle — the drowned country keeps the name,
                  the deeds, and the day, and the RETURNS column stays empty
                  beside them. The seven stages cannot raise an Iron Warden; the
                  oath was sworn in exactly those words, and the shore honors
                  oaths the way it honors debts: completely. The heir's road and
                  the new soul's road remain open below, as they always were.
                </p>
              ) : hellFallen && hellFallen.karma >= 25 ? (
                <div className="mt-3 rounded-lg border border-[var(--accent)] bg-[var(--surface-alt)] px-4 py-3">
                  <p className="text-sm leading-relaxed">
                    <strong>But this Warden does not go down.</strong> The book
                    of their life — karma {hellFallen.karma}, weighed in the
                    open — reads bright, and bright souls do not climb the
                    drowned stair. {hellFallen.wardenName || "This Warden"}{" "}
                    rests on the <strong>Bright Shore</strong>, the harbor's
                    paradise above the mists, and the blessed do not choose to
                    come back: paradise is not a door, and nobody who has seen
                    the morning there asks for the harbor's night again. The
                    seven stages are not theirs to walk.
                  </p>
                  <p className="mt-2 text-sm leading-relaxed">
                    What remains is what the blessed have always done:{" "}
                    <strong>guide</strong>. From the Shore, this Warden's
                    counsel may still reach the living — in dreams, in omens,
                    in the heir's hardest hour — and if a soul of their line
                    stands someday at the very edge of death, heaven may
                    reach down its rarest hand. The roads below — the heir,
                    the new soul — are how the WORLD goes on. The Warden
                    themselves is at rest, and the rest is earned.
                  </p>
                </div>
              ) : hellFallen ? (
                <div className="mt-3">
                  <ol className="space-y-1.5 text-sm">
                    {HELL_STAGES.map((st) => {
                      const passed = hellFallen.r33.hell.stage >= st.n;
                      const next = hellFallen.r33.hell.stage === st.n - 1;
                      return (
                        <li key={st.n} className={passed ? "text-[var(--good)]" : next ? "font-semibold" : "text-[var(--dim)]"}>
                          {passed ? "✓" : next ? "▸" : "·"} Stage {st.n} — {st.name}
                          {next ? ` — ${st.text}` : ""}
                        </li>
                      );
                    })}
                  </ol>
                  {hellFallen.r33.hell.stage < 7 ? (
                    <>
                      <p className="mt-3 text-sm leading-relaxed">
                        The next stage stands at{" "}
                        <strong>{stageChance(hellFallen).pct}%</strong> —{" "}
                        {stageChance(hellFallen).parts.join("; ")}. The odds are
                        printed because the drowned country, whatever else it is,
                        is honest: it keeps what fails, and it keeps its bargains.
                        The wicked face harder roads here; the record you made in
                        life is the road you walk in death.
                      </p>
                      <button
                        type="button"
                        onClick={attemptHellStage}
                        className="font-display mt-3 min-h-12 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
                      >
                        Attempt stage {hellFallen.r33.hell.stage + 1} —{" "}
                        {HELL_STAGES[hellFallen.r33.hell.stage]?.name} (
                        {stageChance(hellFallen).pct}%)
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="mt-3 text-sm leading-relaxed">
                        All seven stages stand passed. The road up is open. Return
                        to true life in this same world — titled{" "}
                        <strong>Ghost {hellFallen.wardenName || "Warden"}</strong>{" "}
                        on your card and in every roster, the harbor's dread to
                        build, and{" "}
                        {hellFallen.r33.hell.revengeTarget
                          ? "a killer to hunt, when the dread is deep enough to carry the hunt."
                          : "no single debt to collect — the life itself was the prize."}
                      </p>
                      <button
                        type="button"
                        onClick={returnAsGhost}
                        className="font-display mt-3 min-h-12 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
                      >
                        Return to life — as a Ghost
                      </button>
                    </>
                  )}
                </div>
              ) : null}
              {lastRun.r33.will && (
                <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
                  The will executes through the inheritance law:{" "}
                  {lastRun.r33.will.heirId
                    ? `the named heir takes the seal and ${lastRun.r33.will.goldPct}% of the gold, as written and sealed at the Registry.`
                    : `with no heir named, the estate passes to the Registry for the harbor's unclaimed, as written.`}
                  {lastRun.r33.will.note ? ` The Warden's note reads: “${lastRun.r33.will.note}”` : ""}
                </p>
              )}
            </section>
          )}
          <section className="mt-4 rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-4">
            <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
              ⚰ The memorial roll — {SLOT_LABELS[activeSlot]}
            </h2>
            <ul className="space-y-2">
              {fallen.map((d, i) => {
                const dCls = classById(d.classId);
                const dPast = pastById(d.pastId);
                return (
                  <li key={i} className="text-sm leading-relaxed">
                    <strong>† {d.name}</strong>
                    {d.buildName ? `, ${d.buildName}` : dCls ? `, ${dCls.name}` : ""}
                    {d.pastText
                      ? `, once "${d.pastText.length > 40 ? `${d.pastText.slice(0, 40)}…` : d.pastText}"`
                      : dPast
                        ? `, once ${dPast.name.toLowerCase()}`
                        : ""} — fell
                    on day {d.day}, {d.decisions} decisions in. {d.cause}.
                  </li>
                );
              })}
              {lastRun &&
                lastRun.deaths.map((d) => {
                  const npc = CAST.find((c) => c.id === d.npcId);
                  return (
                    <li key={d.npcId} className="text-sm leading-relaxed">
                      <strong>{npc?.name ?? d.npcId}</strong> — day {d.day}.{" "}
                      {d.cause}.
                    </li>
                  );
                })}
            </ul>
          </section>
          {lastRun && heirCandidates(lastRun).length > 0 && (
            <section className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                The line goes on — if you let it
              </h2>
              <p className="text-sm leading-relaxed">
                The Warden is dead. The family is not. A grown child can
                take the seal in this same world — inheriting the house,
                the businesses, the standing, and every grudge the harbor
                was keeping for their parent. The world will remember
                whose child they are. So will everyone who owed the
                fallen Warden money, or blood.
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {heirCandidates(lastRun).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => continueAsHeir(c.id)}
                    className="font-display min-h-12 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
                  >
                    Continue as {c.name} — generation {lastRun.generation + 1}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
                Or start a whole new legacy below — a new save, a new
                name, a harbor that owes you nothing and remembers less.
              </p>
            </section>
          )}
          {lastRun && lineStatus(lastRun).namedHeirId && (
            <section className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                The will names an heir — no blood, all choice
              </h2>
              <p className="text-sm leading-relaxed">
                No grown child of the line stands ready — but the fallen
                Warden's will names {lineStatus(lastRun).namedHeirName}, and
                the harbor honors a written wish the way it honors a loaded
                crossbow: carefully, and from the front. The seal, the
                property, the businesses, and every grudge can pass to them
                by paper. The bloodline ends with the Warden either way —
                that was always the price on the page — but the work does
                not have to.
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => continueAsNamedHeir(lineStatus(lastRun).namedHeirId)}
                  className="font-display min-h-12 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
                >
                  Continue as {lineStatus(lastRun).namedHeirName} — the named heir
                </button>
              </div>
            </section>
          )}
          {lastRun && lineStatus(lastRun).extinct && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                {lineStatus(lastRun).label} — the line ends here
              </h2>
              <p className="text-sm leading-relaxed">
                {lineStatus(lastRun).chosen
                  ? "This Warden chose a childless life, freely, with the price stated in their own journal: the bloodline, the heritage, and the generational wealth end with them. The harbor does not call it a tragedy and neither did they. It calls it an ending, chosen — and a chosen ending is a whole life, complete."
                  : "No child of this Warden's line lives, and no grandchild carries the name forward. The bloodline ends here: the heritage closes, and everything the Warden built passes out of the line. The harbor has a word for this, and the word is “over”."}{" "}
                There is no continue-as-your-child from an ended line. What
                remains is a new save — or the named heir above, if the will
                provided one.
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--dim)]">
                {lineStatus(lastRun).routing.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
                {lastRun.r14.policy && (
                  <li>
                    The {lastRun.r14.policy.tier === "bell" ? "Bell Covenant" : lastRun.r14.policy.tier === "counting" ? "Counting-House Policy" : "Harbor Policy"}{" "}
                    pays out to {lastRun.r14.policy.beneficiaryName}
                    {lastRun.r14.policy.beneficiary === "partner" && lastRun.r14.partnerCase.stage !== "proven"
                      ? " — who was gone from the harbor within the week, ahead of any inquiry. The desk pays fast. That was always the danger written into the contract."
                      : lastRun.r14.partnerCase.stage === "proven"
                        ? " — no. The fraud was proven, the policy is void, and the beneficiary is in the Salt Cells. The desk pays nothing on a staged death."
                        : " — the desk pays fast, and the harbor notes who suddenly has money."}
                  </li>
                )}
                <li>
                  The name itself enters the Hall of Wardens as a closed
                  book — a whole life, complete, with no next volume.
                </li>
              </ul>
            </section>
          )}
          <div className="mt-8 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => startNewRun(activeSlot)}
              className="font-display min-h-12 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
            >
              A new Warden takes the seal
            </button>
            <button
              type="button"
              onClick={() => setScreen("title")}
              className="font-display min-h-12 rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
            >
              Back to the harbor
            </button>
          </div>
          <CreditLine className="mt-8" />
        </main>
      </div>
    );
  }

  // ---------------- Codex ----------------
  if (screen === "honors") {
    const categories: string[] = [];
    for (const a of ACHIEVEMENTS) {
      if (!categories.includes(a.category)) categories.push(a.category);
    }
    const honorRow = (def: AchievementDef) => {
      const earned = earnedHonors.has(def.id);
      const claimed = (save?.claimedFeats ?? []).includes(def.id);
      const needsRun = def.rewards.some(
        (r) => r.kind === "gold" || r.kind === "item" || r.kind === "perk",
      );
      const canClaim = earned && !claimed && (!needsRun || !!save?.run);
      return (
        <li
          key={def.id}
          className="flex items-start justify-between gap-3 border-b border-[var(--border)] py-3 last:border-b-0"
        >
          <div className="min-w-0">
            <p
              className={`text-[15px] font-semibold ${earned ? "" : "text-[var(--dim)]"}`}
            >
              {"✦".repeat(def.tier)}{" "}
              {def.name}
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
              {def.desc}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed">
              <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
                Reward:{" "}
              </span>
              <span style={{ color: earned ? "var(--accent-strong)" : "var(--dim)" }}>
                {rewardsText(def.rewards)}
              </span>
            </p>
            {def.rewards
              .filter((r) => r.kind === "perk")
              .map((r) => (
                <p key={r.kind === "perk" ? r.perkId : ""} className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                  {r.kind === "perk" ? perkById(r.perkId)?.desc : ""}
                </p>
              ))}
          </div>
          <div className="shrink-0 pt-0.5">
            {claimed ? (
              <span className="font-display text-[10px] font-semibold tracking-widest text-[var(--good)] uppercase">
                Claimed ✓
              </span>
            ) : canClaim ? (
              <button
                type="button"
                onClick={() => claimHonor(def)}
                className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
                aria-label={`Claim the reward for ${def.name}`}
              >
                Claim
              </button>
            ) : earned ? (
              <span className="font-display text-[10px] tracking-widest text-[var(--accent)] uppercase">
                Needs a living Warden in this ledger
              </span>
            ) : (
              <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
                Unearned
              </span>
            )}
          </div>
        </li>
      );
    };
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <div className="flex items-center justify-between gap-3 py-3">
            <p className="font-display text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
              Honors — {SLOT_LABELS[activeSlot]}
            </p>
            <button
              type="button"
              onClick={() => setScreen(run ? "game" : "title")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              {run ? "Back to the story" : "Back to the harbor"}
            </button>
          </div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            What the harbor owes you
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--dim)]">
            Every deed below is something a Warden of yours has actually
            done — the game keeps the receipts, across every ledger. Each
            honor carries a real reward: coin, gear that exists nowhere
            else, a style the harbor will use when it speaks your name, a
            lasting edge, a page of the Codex, a touch for your house.
            {unclaimedHonors.length > 0
              ? ` ${unclaimedHonors.length} reward${unclaimedHonors.length === 1 ? " is" : "s are"} waiting to be claimed.`
              : " Nothing is waiting — everything earned here has been collected."}
          </p>
          <div className="mt-4">
            <SubNav
              label="Honors sections"
              value={honorsFilter}
              onChange={(id) => { setHonorsFilter(id); setHonorsShown(15); }}
              tabs={[
                ["all", `All honors · ${earnedHonors.size} of ${ACHIEVEMENTS.length} earned`],
                ["waiting", `🎁 Waiting to claim · ${unclaimedHonors.length}`],
                ...categories.map(
                  (c) =>
                    [
                      c,
                      `${c} · ${ACHIEVEMENTS.filter((a) => a.category === c && earnedHonors.has(a.id)).length}/${ACHIEVEMENTS.filter((a) => a.category === c).length}`,
                    ] as [string, string],
                ),
              ]}
            />
          </div>

          {honorsFilter === "all" && run && run.perks.length > 0 && (
            <section className="mt-5 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
                Edges in force — {styledName(run)}
              </h2>
              <ul className="mt-2 space-y-1.5">
                {run.perks.map((p) => (
                  <li key={p} className="text-sm leading-relaxed">
                    <strong>{perkById(p)?.name ?? p}.</strong>{" "}
                    <span className="text-[var(--dim)]">{perkById(p)?.desc}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {honorsFilter === "all" && (save?.honorTitles ?? []).length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
                Styles you may wear
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                One at a time. A worn style is how the harbor addresses
                your Warden — in speech, in rooms, in the record.
                {run ? "" : " Start or continue a run to wear one."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(save?.honorTitles ?? []).map((tid) => {
                  const worn = run?.titleId === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      disabled={!run}
                      onClick={() => wearTitle(tid)}
                      className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase disabled:opacity-40 ${
                        worn
                          ? "bg-[var(--accent)] font-bold text-[#101216]"
                          : "border border-[var(--border)]"
                      }`}
                      aria-pressed={worn}
                    >
                      {titleById(tid)?.style ?? tid}
                      {worn ? " — worn" : ""}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {honorsFilter === "all" && (save?.cosmetics ?? []).length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
                Touches for your house
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                One placed at a time, in the home above the post.
                {run ? "" : " Start or continue a run to place one."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(save?.cosmetics ?? []).map((cid) => {
                  const placed = run?.cosmeticId === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      disabled={!run}
                      onClick={() => placeCosmetic(cid)}
                      className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase disabled:opacity-40 ${
                        placed
                          ? "bg-[var(--accent)] font-bold text-[#101216]"
                          : "border border-[var(--border)]"
                      }`}
                      aria-pressed={placed}
                    >
                      {cosmeticById(cid)?.name ?? cid}
                      {placed ? " — placed" : ""}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {categories.map((cat) => {
            const inCatAll = ACHIEVEMENTS.filter((a) => a.category === cat);
            const secretHere =
              cat === SECRET_ACHIEVEMENT.category &&
              earnedHonors.has(SECRET_ACHIEVEMENT.id)
                ? [SECRET_ACHIEVEMENT]
                : [];
            // Round thirty-five: one category at a time, or only the
            // honors whose rewards are still waiting to be claimed.
            if (
              honorsFilter !== "all" &&
              honorsFilter !== "waiting" &&
              honorsFilter !== cat
            )
              return null;
            const claimedIds = save?.claimedFeats ?? [];
            const inCat =
              honorsFilter === "waiting"
                ? inCatAll.filter(
                    (a) => earnedHonors.has(a.id) && !claimedIds.includes(a.id),
                  )
                : inCatAll;
            const secretRows =
              honorsFilter === "waiting"
                ? secretHere.filter((a) => !claimedIds.includes(a.id))
                : secretHere;
            if (honorsFilter === "waiting" && inCat.length === 0 && secretRows.length === 0)
              return null;
            return (
              <section
                key={cat}
                className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
                  {cat} — {inCatAll.filter((a) => earnedHonors.has(a.id)).length + secretHere.length}/
                  {inCatAll.length + secretHere.length}
                </h2>
                <ul className="mt-1">
                  {inCat.slice(0, honorsShown).map(honorRow)}
                  {secretRows.map(honorRow)}
                </ul>
                {inCat.length > honorsShown && (
                  <button
                    type="button"
                    onClick={() => setHonorsShown((n) => n + 15)}
                    className="font-display mt-2 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase"
                  >
                    Show more ({inCat.length - honorsShown} more in {cat})
                  </button>
                )}
              </section>
            );
          })}
          {honorsFilter === "waiting" && unclaimedHonors.length === 0 && (
            <p className="mt-4 text-[15px] leading-relaxed text-[var(--dim)]">
              Nothing is waiting. Every reward your Wardens have earned
              has been claimed — the harbor's debts to you stand at zero.
            </p>
          )}

          <p className="mt-4 text-[13px] leading-relaxed text-[var(--dim)]">
            Lore pages claimed here are bound into your Codex. Shared
            worlds keep their own honors — a Warden's deeds in company
            are paid in company, from the world's own Honors list.
          </p>
        </main>
      </div>
    );
  }

  if (screen === "codex") {
    const codexState = run ?? initialState();
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <div className="flex items-center justify-between gap-3 py-3">
            <p className="font-display text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
              The Codex
            </p>
            <button
              type="button"
              onClick={() => setScreen(run ? "game" : "title")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              {run ? "Back to the story" : "Back to the harbor"}
            </button>
          </div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            What the harbor has taught you
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--dim)]">
            Every soul in Vesskar has a story. You earn them the way you earn
            everything here — by dealing with people until they can't stay
            strangers. Trust opens pages. So does hatred. So does an oath of
            service. Death opens the whole file at once, which is the
            harbor's bleakest joke.
          </p>
          <div className="mt-4">
            <SubNav
              label="Codex sections"
              value={codexSub}
              onChange={(id) => { setCodexSub(id as typeof codexSub); setCodexShown(15); }}
              tabs={[
                ["guide", "📖 The world guide"],
                ["story", "🧭 Your story & details"],
                ["people", `👥 The souls · ${CAST.filter((c) => c.id !== "cassian" || cassianDiscovered(codexState)).length}`],
                ["dead", `⚰ The dead · ${run?.deaths.length ?? 0}`],
                ["lore", "🏛 Hall, pages & the Library doors"],
              ]}
            />
          </div>

          {codexSub === "guide" && (
          <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
              The world guide — the words of Vesskar, in plain language
            </h2>
            <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
              New to the city? Start here. These are the terms the game uses
              most, explained the way a local would explain them to a friend.
            </p>
            <dl className="space-y-3">
              {[
                {
                  term: "Warden",
                  text: "The city's sworn keeper — part judge, part guard captain, and the person everyone brings their worst problems to. You play the Warden. You hold the seal, the badge that makes your orders law. You can open the grain stores in an emergency, order raids, settle disputes, and join the Watch yourself. You are not a king: the council gave you the seal, and the Watch can arrest you if your wanted level climbs.",
                },
                {
                  term: "Watchman / the Watch",
                  text: "The Watch is the city's police force, run by Commander Isolde Brandt. A watchman is one of its officers — the people in the lantern-light uniforms who patrol, guard, and arrest. The Watch arrests first and uses force only when forced. Some watchmen secretly take money from the Pale Ledger; finding out who is real work.",
                },
                {
                  term: "The Pale Ledger",
                  text: "The city's big debt company, based on Counting-House Row. It buys people's debts and then collects — with interest, pressure, and patience. Its collectors are polite. That is what makes them frightening.",
                },
                {
                  term: "The Karma Census (the Registry)",
                  text: "A secret government file that scores every citizen's karma. It was built by the first President to prevent crime. His son turned it into a tool for control, and a secret government inside the government now runs the city by it. Your own score exists. So does everyone's.",
                },
                {
                  term: "Heat",
                  text: "Your wanted level with the Watch, from 0 to 100. Seen crimes raise it. Time, distance, and bribes lower it. At high heat the Watch stops asking and starts hunting.",
                },
                {
                  term: "The five factions",
                  text: "The Guild (money and trade), the Watch (law), the Dock Crews (the workers), the Pale Ledger (debt), and the Bell Temple (faith and healing). Your standing with each one opens some doors and closes others — and rising with one can cost you with its rival.",
                },
                {
                  term: "Dawn",
                  text: "The start of a new day, and the game's heartbeat. At dawn the whole city settles its accounts: families grow, businesses earn or fail, grudges move, sentences tick down, and the news prints what you did.",
                },
                {
                  term: "The seal",
                  text: "The Warden's badge of office, handed over by the council when the old Warden died. Holding it is what makes your orders carry the force of law — and losing the city's trust is what makes it heavy.",
                },
              ].map((g) => (
                <div key={g.term}>
                  <dt className="text-sm font-semibold">{g.term}</dt>
                  <dd className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                    {g.text}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          )}

          {codexSub === "story" && run && (
            <section className="mt-6 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                Your story so far — {SLOT_LABELS[activeSlot]}, day {run.day}
              </h2>
              <div className="space-y-3 text-[15px] leading-relaxed">
                {beginningLine(run) && <p>{beginningLine(run)}</p>}
                {storySoFar(run).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          )}

          {codexSub === "story" && run && run.r20.pressBook.length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                The press book — your public life, {run.r20.pressBook.length}{" "}
                {run.r20.pressBook.length === 1 ? "story" : "stories"}
              </h2>
              <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
                Every story the papers ever printed about this Warden,
                bound in one place: the life the harbor believes you
                lived. It is not the same as the life. It is the one
                that gets remembered at your funeral — and read aloud,
                someday, in the Hall of Wardens.
              </p>
              <ul className="space-y-3">
                {[...run.r20.pressBook].slice(-12).reverse().map((n, i) => (
                  <li key={`${n.day}-${i}`} className="border-b border-[var(--border)] pb-2 last:border-0">
                    <p className="text-sm font-semibold">
                      {n.headline}{" "}
                      <span className="text-xs font-normal text-[var(--dim)]">
                        · day {n.day}
                        {n.outlet === "gazette" ? " · the Gazette" : n.outlet === "crier" ? " · the Crier" : ""}
                        {n.tier === "rumor" ? " · rumor" : ""}
                        {n.byline ? ` · ${n.byline}` : ""}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{n.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {codexSub === "story" && run && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                Small details noticed — {run.detailsFound.length} / {DETAILS.length}
              </h2>
              <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
                Vesskar hides six hundred and fifty small things in its
                streets, weather, hours, and people. The ones you've
                noticed are kept here. The rest are not listed — that's
                what makes them hidden.
              </p>
              {run.detailsFound.length === 0 ? (
                <p className="text-sm leading-relaxed text-[var(--dim)]">
                  Nothing yet. Walk the city, work it, rest in it, sit in
                  its cells — and keep your eyes open at the edges of
                  things.
                </p>
              ) : (
                <ul className="space-y-2">
                  {run.detailsFound.map((id) => {
                    const d = DETAILS.find((x) => x.id === id);
                    if (!d) return null;
                    return (
                      <li key={id} className="text-sm leading-relaxed">
                        ✦ {d.text}
                        <span className="block text-xs text-[var(--dim)]">
                          {run.r30.detailSources[id] ??
                            "Noticed before the harbor kept notes of where — the detail itself is the record."}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {codexSub === "lore" && (save?.hallOfWardens ?? []).length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                The Hall of Wardens — those who held the seal before
              </h2>
              <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
                Finished Wardens are not forgotten in Vesskar. Their names
                and deeds surface in talk, in news, and here — as legends,
                or as warnings, exactly as earned. New Wardens are told
                these stories on their first night.
              </p>
              <ul className="space-y-3">
                {[...(save?.hallOfWardens ?? [])].reverse().slice(0, codexShown).map((h, i) => (
                  <li key={`${h.name}-${h.day}-${i}`} className="border-b border-[var(--border)] pb-2 last:border-0">
                    <p className="text-sm font-semibold">
                      {h.name}{" "}
                      <span className="text-xs font-normal text-[var(--dim)]">
                        · held the seal {h.day} day(s) ·{" "}
                        {h.endingId === "permadeath"
                          ? "died in the holding"
                          : "their story reached its ending"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">{h.line}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {codexSub === "lore" && (save?.lorePages ?? []).length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                Pages earned — the harbor's deeper book
              </h2>
              <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
                Some pages of Vesskar are not found. They are paid — by
                honors, claimed on the Honors page. These are bound into
                this ledger for every Warden it will ever hold.
              </p>
              <div className="space-y-4">
                {(save?.lorePages ?? []).slice(0, codexShown).map((pid) => {
                  const page = loreById(pid);
                  if (!page) return null;
                  return (
                    <article key={pid}>
                      <p className="font-display text-[11px] tracking-widest text-[var(--accent)] uppercase">
                        {page.title}
                      </p>
                      <p className="mt-1 text-[15px] leading-relaxed">
                        {page.text}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {codexSub === "lore" && run && run.journal.length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                The Warden's journal — in your own hand
              </h2>
              <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
                {run.journal.length} page{run.journal.length === 1 ? "" : "s"} in the book — written
                automatically when the run crosses a line it can't uncross.
                It lives in the Library now, bound as a book you flip
                through, not a list you scroll.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLibraryTab("journal");
                  setScreen("library");
                }}
                className="font-display min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[var(--on-accent)] uppercase"
              >
                📖 Open the journal book
              </button>
            </section>
          )}

          {codexSub === "dead" && run && run.deaths.length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                ⚰ The memorial roll — {run.deaths.length} dead, and remembered
              </h2>
              <ul className="space-y-2">
                {run.deaths.slice(0, codexShown).map((d) => {
                  const npc = CAST.find((c) => c.id === d.npcId);
                  return (
                    <li key={d.npcId} className="text-sm leading-relaxed">
                      <strong>{npc?.name ?? d.npcId}</strong> — day {d.day}.{" "}
                      {d.cause}
                      {d.by
                        ? ` By ${d.by === "warden" ? "the Warden's own hand" : `${CAST.find((c) => c.id === d.by)?.name ?? d.by}'s hand`}.`
                        : "."}{" "}
                      <span className="text-[var(--dim)]">
                        {npc?.role ?? ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {codexSub === "dead" && (save.playerDeaths ?? []).length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                ⚰ Wardens who fell in {SLOT_LABELS[activeSlot]} — Hardcore's roll
              </h2>
              <ul className="space-y-2">
                {(save.playerDeaths ?? []).map((d, i) => {
                  const dCls = classById(d.classId);
                  const dPast = pastById(d.pastId);
                  return (
                    <li key={i} className="text-sm leading-relaxed">
                      <strong>† {d.name}</strong>
                      {d.buildName ? `, ${d.buildName}` : dCls ? `, ${dCls.name}` : ""}
                      {d.pastText
                        ? `, once "${d.pastText.length > 40 ? `${d.pastText.slice(0, 40)}…` : d.pastText}"`
                        : dPast
                          ? `, once ${dPast.name.toLowerCase()}`
                          : ""} —
                      fell on day {d.day}, {d.decisions} decisions in.{" "}
                      {d.cause}. The seal passed on; the name stays here.
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {codexSub === "lore" && run && (run.lineage.length > 0 || run.children.length > 0) && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                The family tree — who came from who
              </h2>
              <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
                Your line, generation by generation — and the harbor's own
                families beside it: the Reyes garret, the Halloran chair,
                the closed Grey line, the Temple's house, the Guild root,
                and the Kell line, as far as the record honestly goes. It
                lives in the Library now, in its own section.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLibraryTab("tree");
                  setScreen("library");
                }}
                className="font-display min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[var(--on-accent)] uppercase"
              >
                🌳 Open the family tree
              </button>
            </section>
          )}

          {codexSub === "people" && run && run.villainReigns.length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                The Creditor's chair — a history of the harbor's villain
              </h2>
              <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
                The main villain is a role before it is a person. Holders
                die — by the Warden's hand, by each other's — and the
                skilled killer, or the Ledger's strongest hand, takes the
                chair and reshapes it.
              </p>
              <ul className="space-y-2">
                {run.villainReigns.map((r, i) => (
                  <li key={i} className="text-sm leading-relaxed">
                    <strong>{r.name}</strong> — {r.title} · day {r.fromDay}
                    {r.toDay ? ` to day ${r.toDay}` : " — reigning now"}. {r.how}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {codexSub === "people" && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
              The souls of the harbor — as known in {run ? SLOT_LABELS[activeSlot] : "the harbor"}
            </h2>
            <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
              Pages unlock in stages: who they are, what makes them tick,
              half their story, then all of it.
            </p>
            <CastPanel state={codexState} />
          </section>
          )}

          {codexSub === "lore" && (
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
              Endings — across all ledgers
            </h2>
            <p className="mb-3 text-xs leading-relaxed text-[var(--dim)]">
              Every life this harbor can end with, and which of them your
              ledgers have found. The endings live in the Library now, in
              their own section — no more scrolling the whole codex to
              count them.
            </p>
            <button
              type="button"
              onClick={() => {
                setLibraryTab("endings");
                setScreen("library");
              }}
              className="font-display min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-bold tracking-widest text-[var(--on-accent)] uppercase"
            >
              ⚑ Open the endings
            </button>
          </section>
          )}

          {codexSub === "story" && !run && (
            <p className="mt-4 text-[15px] leading-relaxed text-[var(--dim)]">
              No Warden's story stands in this ledger yet. Take the seal,
              live a few days, and this section fills with the life as the
              harbor recorded it.
            </p>
          )}
          {codexSub === "dead" &&
            !(run && run.deaths.length > 0) &&
            (save.playerDeaths ?? []).length === 0 && (
              <p className="mt-4 text-[15px] leading-relaxed text-[var(--dim)]">
                Nobody in this ledger has died. The memorial roll is
                empty — the best state a roll can be in, and the one
                Vesskar works hardest to end.
              </p>
            )}
          {(codexSub === "dead" || codexSub === "lore") &&
            Math.max(
              run?.deaths.length ?? 0,
              (save.playerDeaths ?? []).length,
              (save?.hallOfWardens ?? []).length,
              (save?.lorePages ?? []).length,
            ) > codexShown && (
              <button
                type="button"
                onClick={() => setCodexShown((n) => n + 15)}
                className="font-display mt-4 min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase"
              >
                Show more
              </button>
            )}

        </main>
      </div>
    );
  }

  // ---------------- The Library (round thirty) ----------------
  // Three things that were long scrolls inside the Codex now stand
  // in their own rooms: the journal as a book, the family tree, and
  // the endings. Similar things grouped, labeled, two taps away.
  if (screen === "library") {
    const libState = run ?? initialState();
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <div className="flex items-center justify-between gap-3 py-3">
            <p className="font-display text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
              The Library
            </p>
            <button
              type="button"
              onClick={() => setScreen(run ? "game" : "title")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              {run ? "Back to the story" : "Back to the harbor"}
            </button>
          </div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            The books of this life
          </h1>
          <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Library sections">
            {(
              [
                ["journal", "📖 The Journal"],
                ["tree", "🌳 Family Tree"],
                ["endings", "⚑ Endings"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={libraryTab === id}
                onClick={() => setLibraryTab(id)}
                className={`font-display min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase ${
                  libraryTab === id
                    ? "bg-[var(--accent)] text-[#101216]"
                    : "border border-[var(--border)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            {libraryTab === "journal" && (
              <>
                <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                  The Warden's journal — in your own hand
                </h2>
                <JournalBook run={libState} />
              </>
            )}
            {libraryTab === "tree" && (
              <>
                <h2 className="font-display mb-1 text-xs font-semibold tracking-widest uppercase">
                  The family tree — who came from who
                </h2>
                <p className="mb-2 text-xs leading-relaxed text-[var(--dim)]">
                  The Warden's line, generation by generation — names kept,
                  names changed at marriage, names ended — and the harbor's
                  own families growing in the background of it.
                </p>
                <FamilyTreePanel run={libState} />
              </>
            )}
            {libraryTab === "endings" && (
              <>
                <h2 className="font-display mb-3 text-xs font-semibold tracking-widest uppercase">
                  Endings — across all ledgers
                </h2>
                <ul className="space-y-2">
                  {REGULAR_ENDINGS.map((e) => {
                    const found = CAMPAIGN_SLOTS.some((n) =>
                      (slots[n]?.endingsFound ?? []).includes(e.id),
                    );
                    return (
                      <li key={e.id} className="flex items-baseline justify-between gap-3">
                        <p className={`font-semibold ${found ? "" : "text-[var(--dim)]"}`}>
                          {found ? e.title : "? ? ?"}
                        </p>
                        <span
                          className="font-display shrink-0 text-[10px] tracking-widest uppercase"
                          style={{ color: found ? "var(--good)" : "var(--dim)" }}
                        >
                          {found ? "Found" : "Unfound"}
                        </span>
                      </li>
                    );
                  })}
                  {CAMPAIGN_SLOTS.some((n) => slots[n]?.secretFound) && (
                    <li className="flex items-baseline justify-between gap-3 border-t border-[var(--border)] pt-2">
                      <p className="font-semibold">{SECRET_ENDING.title}</p>
                      <span
                        className="font-display shrink-0 text-[10px] tracking-widest uppercase"
                        style={{ color: "var(--good)" }}
                      >
                        Found
                      </span>
                    </li>
                  )}
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
                  An ending is the receipt for a life — the harbor reads the
                  whole ledger back to you, and the postcards say where
                  everyone landed. Unfound endings stay unnamed here: the
                  harbor doesn't spoil its own book.
                </p>
              </>
            )}
          </section>
        </main>
      </div>
    );
  }

  // ---------------- Help (round fourteen) ----------------
  if (screen === "help") {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <Suspense fallback={<ModeLoading label="Help" />}>
          <HelpScreen onBack={() => setScreen(helpFrom)} />
        </Suspense>
      </div>
    );
  }

  // ---------------- Creator Mode ----------------
  if (screen === "creator") {
    return (
      <Suspense fallback={<ModeLoading label="Creator Mode" />}>
        <CreatorMode onBack={() => setScreen("title")} />
      </Suspense>
    );
  }

  // ---------------- Multiplayer (shared worlds) ----------------
  if (screen === "multiplayer") {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <Suspense fallback={<ModeLoading label="Shared worlds" />}>
          <MultiplayerMode onBack={() => setScreen("title")} />
        </Suspense>
      </div>
    );
  }

  // ---------------- Settings ----------------
  if (screen === "settings") {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <button
            type="button"
            onClick={() => setScreen(settingsFrom)}
            className="font-display mt-4 text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase"
          >
            ← Back {settingsFrom === "game" ? "to the harbor" : "to title"}
          </button>
          <h1 className="font-display mt-3 text-3xl font-bold">Settings</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--dim)]">
            Kept per player on this device, and they follow you across
            every ledger, every shared world, and Creator Mode.
          </p>
          <div className="mt-4">
            <SubNav
              label="Settings sections"
              value={settingsView}
              onChange={(id) => setSettingsView(id as typeof settingsView)}
              tabs={[
                ["display", "Display & reading"],
                ["gameplay", "Gameplay"],
                ["confirm", "Confirmations"],
                ["mutes", "Message mutes"],
              ]}
            />
          </div>
          <SettingsPanel settings={settings} setSettings={setSettings} view={settingsView} />
          {settingsView === "mutes" && !run && (
            <p className="mt-4 text-[15px] leading-relaxed text-[var(--dim)]">
              Message mutes belong to a living Warden's inbox. Start or
              continue a run, and every soul's switch will be here.
            </p>
          )}
          {settingsView === "mutes" && run && (
            <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
                📱 Message mutes — this Warden's inbox
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                A muted soul's texts stop arriving — in this run and in any
                shared world this Warden walks. The same switch lives in each
                thread in the Harbor inbox; either door works.
              </p>
              <label className="sr-only" htmlFor="mute-search">Search message mutes</label>
              <input
                id="mute-search"
                type="search"
                value={muteQuery}
                onChange={(e) => setMuteQuery(e.target.value)}
                placeholder="Search souls…"
                className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {CAST.filter(
                  (c) =>
                    !run.dead.includes(c.id) &&
                    (muteQuery.trim() === "" ||
                      publicName(run, c.id).toLowerCase().includes(muteQuery.trim().toLowerCase())),
                ).map((c) => {
                  const muted = run.r33.muted.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={muted}
                      onClick={() => persistRun(setMuted(run, c.id, !muted))}
                      className={`min-h-9 rounded-lg border px-3 py-1.5 text-sm ${muted ? "border-[var(--danger)] text-[var(--danger)]" : "border-[var(--border)]"}`}
                    >
                      {publicName(run, c.id)} {muted ? "· muted" : "· hearing"}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          {settingsView === "gameplay" && (
          <>
          <button
            type="button"
            onClick={() => setScreen("tutorial")}
            className="font-display mt-6 min-h-11 w-full rounded-lg border border-[var(--accent)] px-4 py-2.5 text-[12px] font-bold tracking-widest uppercase"
          >
            📖 How to play — the full tutorial
          </button>
          <button
            type="button"
            onClick={() => {
              setHelpFrom("settings");
              setScreen("help");
            }}
            className="font-display mt-3 min-h-11 w-full rounded-lg border border-[var(--border)] px-4 py-2.5 text-[12px] font-bold tracking-widest uppercase"
          >
            ❧ Help — every screen, every button, the goals
          </button>
          <p className="mt-2 text-center text-[13px] text-[var(--dim)]">
            Every system, where it lives, and what it does — written for a
            first-time Warden, replayable any time.
          </p>
          </>
          )}
        </main>
      </div>
    );
  }

  // ---------------- Tutorial (round twelve) ----------------
  if (screen === "tutorial") {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <button
            type="button"
            onClick={() => setScreen(run ? "game" : "title")}
            className="font-display mt-4 text-[11px] font-semibold tracking-widest text-[var(--dim)] uppercase"
          >
            ← Back {run ? "to the harbor" : "to title"}
          </button>
          <h1 className="font-display mt-3 text-3xl font-bold">
            How to play Consequences
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--dim)]">
            Everything a new Warden needs: what the game is, where every
            system lives, and what every number does. Skim it now, or come
            back whenever the harbor gets confusing — it will be here,
            under Settings, for the whole of your Wardenship.
          </p>
          <div className="mt-5">
            <SubNav
              label="Tutorial sections"
              value={String(Math.min(tutorialStep, TUTORIAL_SECTIONS.length - 1))}
              onChange={(id) => setTutorialStep(Number(id))}
              tabs={TUTORIAL_SECTIONS.map(
                (sec, i) => [String(i), `${i + 1}. ${sec.title}`] as [string, string],
              )}
            />
          </div>
          {(() => {
            const i = Math.min(tutorialStep, TUTORIAL_SECTIONS.length - 1);
            const sec = TUTORIAL_SECTIONS[i];
            if (!sec) return null;
            return (
              <section
                key={sec.id}
                className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="font-display text-sm font-semibold tracking-widest uppercase">
                  {i + 1} of {TUTORIAL_SECTIONS.length} · {sec.title}
                </h2>
                <div className="mt-2 space-y-2">
                  {sec.body.map((p, j) => (
                    <p key={j} className="text-[15px] leading-relaxed">
                      {p}
                    </p>
                  ))}
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => setTutorialStep(i - 1)}
                    className="font-display min-h-10 flex-1 rounded-lg border border-[var(--border)] px-4 py-2 text-[11px] font-semibold tracking-widest uppercase disabled:opacity-40"
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    disabled={i >= TUTORIAL_SECTIONS.length - 1}
                    onClick={() => setTutorialStep(i + 1)}
                    className="font-display min-h-10 flex-1 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[var(--on-accent)] uppercase disabled:opacity-40"
                  >
                    Next →
                  </button>
                </div>
              </section>
            );
          })()}
          <button
            type="button"
            onClick={() => setScreen(run ? "game" : "title")}
            className="font-display mt-6 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-[12px] font-bold tracking-widest text-[#101216] uppercase"
          >
            {run ? "Back to the harbor" : "To the harbor gate"}
          </button>
        </main>
      </div>
    );
  }

  // ---------------- Guided intro (first-ever run only) ----------------
  if (screen === "intro") {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <img
            src={heroImg}
            alt="The port city of Vesskar at dusk — cranes, barges, and the great bell tower over dark water"
            className="mt-4 aspect-[16/8] w-full rounded-xl object-cover"
          />
          <p className="font-display mt-6 text-center text-xs tracking-[0.3em] text-[var(--dim)] uppercase">
            Before your first seal is stamped
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            How Vesskar Works
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-center text-[15px] leading-relaxed text-[var(--dim)]">
            Sixty seconds of orientation, then the harbor is yours. This
            page shows once — the city assumes a Warden learns by living.
          </p>
          <div className="mt-6 space-y-3">
            {[
              {
                h: "Nothing is blocked — everything is answered",
                p: "Every scene offers choices, and every scene has a blank space to type your own move or words. Bribe, confess, confess to arson — the harbor judges the actual deed and remembers it. There is no 'you can't do that here.' There is only 'here is what happened because you did.'",
              },
              {
                h: "What is a Warden? That's you",
                p: "A Warden is the city's sworn keeper — part judge, part guard captain, the person everyone brings their worst problems to. You hold the Warden's seal, the badge that makes your orders law: you can open the grain stores in an emergency, order raids, and settle disputes. You are not a king — the council handed you the seal, the great houses watch you, and the Watch can arrest you like anyone else.",
              },
              {
                h: "The Watch — the city's police",
                p: "A watchman is an officer of the Watch, the police force in the lantern-light uniforms. Commander Isolde Brandt runs it. The Watch arrests first and fights only when forced — but if your wanted level (heat) climbs, they will come for you, seal or no seal. Some watchmen secretly take money from the Pale Ledger, the debt company that is buying up the city. You can also join the Watch yourself and work cases, even undercover.",
              },
              {
                h: "The meters are the city's memory",
                p: "Reputation, Karma, Power, Wealth, Health — plus a private score with every person you'll meet, and a standing with each of the five great houses (Guild, Watch, Dock Crews, Pale Ledger, Bell Temple). People you've wronged will act wronged. It adds up.",
              },
              {
                h: "Your body and the clock are real",
                p: "Wounds linger and weaken you until treated. Fatigue blunts you. Days turn as you decide: the Night Market opens at dusk, people keep their own hours, and errands and deadlines resolve with or without you.",
              },
              {
                h: "Two allies, no more — and loyalty is its own meter",
                p: "Win a friend or bind a foe, send them on errands, talk with them at home. An ally's loyalty is separate from their affection: starve it and they leave — or sell you to the main villain, Vex Halloran, who is patient, courteous, and collecting the whole city.",
              },
              {
                h: "Death is permanent, and so is your name",
                p: "People can die — on your errands, by your choices — and stay dead, on a memorial roll the codex keeps. On Hardcore difficulty, so can you. Name your Warden, pick their past, and choose how sharp the city's teeth are. Then live with all of it.",
              },
              {
                h: "Feelings, news, and the long game",
                p: "Every soul holds a felt stance toward you — love, respect, fear, contempt — that shifts as you behave and bends prices and betrayals. The harbor's news feed reports real deeds and makes people trend. Coin can be banked, borrowed, and defaulted on. Everyone ages; sickness and old age take their due. And beneath the villain's war, a quiet man is playing a second game entirely — his history is real, and it's yours to hunt.",
              },
              {
                h: "No two beginnings",
                p: "Every new Warden is dealt a different shore: the arrival, the harbor's mood, the weather and the hour, even which small trouble waits in the first week — all of it shaped by a harbor seed you'll find on your ledger card. Share the seed and a friend starts from your exact shore; leave it blank and the harbor deals fresh, never the same opening twice in a row.",
              },
            ].map((b) => (
              <section
                key={b.h}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="font-display text-sm font-bold tracking-widest uppercase">
                  {b.h}
                </h2>
                <p className="mt-1.5 text-[15px] leading-relaxed">{b.p}</p>
              </section>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem("vesskar_intro_seen", "1");
              } catch { /* the intro simply offers again next time */ }
              setScreen("setup");
              scrollTop();
            }}
            className="font-display mt-6 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
          >
            Understood — who takes the seal?
          </button>
          <button
            type="button"
            onClick={() => setScreen("title")}
            className="font-display mt-3 min-h-11 w-full rounded-xl border border-[var(--border)] px-6 py-2 text-xs font-semibold tracking-widest uppercase"
          >
            Back to the harbor
          </button>
        </main>
      </div>
    );
  }

  // Round thirty-two: the recap is the last door into a run — if the
  // Iron grave bars this Warden, the recap itself refuses, whatever
  // path led here.
  if (screen === "recap" && run && ironBlockFor(run)) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <h1 className="font-display mt-10 text-center text-3xl font-bold">
            ⚔ The grave stays shut
          </h1>
          <p className="mx-auto mt-4 max-w-md text-center text-[15px] leading-relaxed text-[var(--dim)]">
            {ironBlockFor(run)}
          </p>
          <button
            type="button"
            onClick={() => setScreen("title")}
            className="font-display mx-auto mt-6 block min-h-11 rounded-lg bg-[var(--accent)] px-5 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase"
          >
            Back to the ledgers
          </button>
        </main>
      </div>
    );
  }

  // ---------------- Previously on… (continue recap) ----------------
  if (screen === "recap" && run) {
    const wavering = run.allies.filter(
      (a) => (run.loyalty[a] ?? 50) < 35 && !run.dead.includes(a),
    );
    const activeQuests = QUESTS.filter((q) => run.quests[q.id] === "active");
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <p className="font-display mt-4 text-center text-xs tracking-[0.3em] text-[var(--dim)] uppercase">
            Previously, in {SLOT_LABELS[activeSlot]}
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            Where your story stands
          </h1>
          <p className="mt-2 text-center text-sm text-[var(--dim)]">
            Day {run.day}, {phaseName(run)} · {weatherDef(run.weather).name} over
            the harbor · standing in {districtById(run.district)?.name ?? "The Dockyards"}
          </p>
          {/* Round twenty-five: "while you were gone" — an honest
              memory-jogger. The world does NOT advance while you are
              away (no fake elapsed time); this simply says how long
              it has been in the real world and what was left open. */}
          {(() => {
            let gapH = 0;
            try {
              const last = Number(localStorage.getItem("vesskar_last_seen") ?? 0);
              if (last > 0) gapH = (Date.now() - last) / 3_600_000;
            } catch {
              gapH = 0;
            }
            if (gapH < 3) return null;
            const gapText =
              gapH < 24
                ? `${Math.floor(gapH)} hours`
                : `${Math.floor(gapH / 24)} day${Math.floor(gapH / 24) === 1 ? "" : "s"}`;
            const lastEntry = run.chronicle[run.chronicle.length - 1];
            return (
              <section
                className="mt-4 rounded-xl border border-dashed border-[var(--accent)] bg-[var(--surface)] p-4"
                aria-label="While you were gone"
              >
                <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                  🕯 While you were gone — {gapText}
                </h2>
                <p className="text-sm leading-relaxed">
                  Vesskar waited exactly where you left it — the harbor
                  does not live without its Warden, and no time has
                  passed here. This is only a memory-jogger: you left on
                  day {run.day}, {phaseName(run).toLowerCase()}, standing in{" "}
                  {districtById(run.district)?.name ?? "the Dockyards"}
                  {lastEntry
                    ? `, and the last thing you did was: ${lastEntry.action} — ${lastEntry.outcome}`
                    : ""}
                  .
                </p>
                {activeQuests.length > 0 && (
                  <p className="mt-2 text-sm leading-relaxed">
                    Still open:{" "}
                    {activeQuests
                      .map(
                        (q) =>
                          `${q.title}${run.questDue[q.id] !== undefined ? ` (due by end of day ${run.questDue[q.id]})` : ""}`,
                      )
                      .join("; ")}
                    .
                  </p>
                )}
                {run.fatigue >= 60 && (
                  <p className="mt-2 text-sm leading-relaxed">
                    You are running on fumes (fatigue {run.fatigue}) — the
                    🌙 Sleep button on your ledger card is the fastest way
                    back to yourself.
                  </p>
                )}
              </section>
            );
          })()}
          <section className="mt-6 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
            <div className="space-y-3 text-[15px] leading-relaxed">
              {beginningLine(run) && <p>{beginningLine(run)}</p>}
              {storySoFar(run).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
          {/* Round thirty-three: the Wide Harbor's own threads, as
              they stood when the ledger was last closed — contracts,
              bounties, stages, unread mail, and the harbor's name
              for you. */}
          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
              🌊 The Wide Harbor, as you left it
            </h2>
            <ul className="space-y-2">
              {buildRecap(run).map((line, i) => (
                <li key={i} className="text-sm leading-relaxed">
                  {line}
                </li>
              ))}
              {run.r34.warningText && run.day <= run.r34.warningUntilDay && (
                <li className="text-sm leading-relaxed">
                  ☀ <strong>A Bright warning stands flagged until day {run.r34.warningUntilDay}</strong> — {run.r34.guidanceFrom || "a soul of the Shore"} dreamed it: the Watch's book is open on your name. Cool it.
                </li>
              )}
              {run.r34.leadText && (
                <li className="text-sm leading-relaxed">
                  🔎 <strong>An afterlife lead stands marked</strong> (day {run.r34.leadDay}): {run.r34.leadText}
                </li>
              )}
            </ul>
          </section>
          {activeQuests.length > 0 && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                Open business
              </h2>
              <ul className="space-y-2">
                {activeQuests.map((q) => {
                  const due = run.questDue[q.id];
                  return (
                    <li key={q.id} className="text-sm leading-relaxed">
                      <strong>{q.title}</strong> — {q.objective}
                      {due !== undefined && (
                        <span
                          className="font-display ml-1 text-[10px] font-bold tracking-widest uppercase"
                          style={{
                            color: due - run.day <= 1 ? "var(--danger)" : "var(--accent)",
                          }}
                        >
                          · due by end of day {due} ({Math.max(0, due - run.day)} left)
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {(run.deaths.length > 0 || wavering.length > 0) && (
            <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="font-display mb-2 text-xs font-semibold tracking-widest uppercase">
                What weighs on it
              </h2>
              <ul className="space-y-1.5 text-sm leading-relaxed">
                {run.deaths.map((d) => (
                  <li key={d.npcId}>
                    † {CAST.find((c) => c.id === d.npcId)?.name ?? d.npcId} — dead
                    since day {d.day}. {d.cause}.
                  </li>
                ))}
                {wavering.map((a) => (
                  <li key={a} style={{ color: "var(--danger)" }}>
                    ⚠ {CAST.find((c) => c.id === a)?.name ?? a}'s loyalty is
                    wavering ({Math.round(run.loyalty[a] ?? 0)}) — win them
                    back soon, or price the betrayal.
                  </li>
                ))}
              </ul>
            </section>
          )}
          <button
            type="button"
            onClick={() => {
              setScreen("game");
              scrollTop();
            }}
            className="font-display mt-6 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
          >
            Resume the story
          </button>
          <button
            type="button"
            onClick={() => setScreen("title")}
            className="font-display mt-3 min-h-11 w-full rounded-xl border border-[var(--border)] px-6 py-2 text-xs font-semibold tracking-widest uppercase"
          >
            Back to the ledgers
          </button>
        </main>
      </div>
    );
  }

  // ---------------- People page ----------------
  if (screen === "people") {
    const peopleState = run ?? initialState();
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <div className="flex items-center justify-between gap-3 py-3">
            <p className="font-display text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
              The People of Vesskar
            </p>
            <button
              type="button"
              onClick={() => setScreen(run ? "game" : "title")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              {run ? "Back to the story" : "Back to the harbor"}
            </button>
          </div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            Every soul, one screen
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--dim)]">
            {run
              ? `As they stand with Warden ${run.wardenName || "—"} on day ${run.day}: who loves you, who serves you, whose loyalty is cracking, and who the harbor has already buried.`
              : "The souls of the harbor, and the one being built to replace the Warden. Start a run and this page becomes a record of your making."}
          </p>
          {run && (
            <div className="mt-4">
              <HarborMoodView run={run} />
            </div>
          )}
          <div className="mt-5">
            <PeoplePanel
              state={peopleState}
              onRecruit={run ? recruitNpc : undefined}
              onTogglePin={
                run
                  ? (npcId) =>
                      persistRun({
                        ...run,
                        r24: {
                          ...run.r24,
                          pinsPeople: run.r24.pinsPeople.includes(npcId)
                            ? run.r24.pinsPeople.filter((p) => p !== npcId)
                            : [...run.r24.pinsPeople, npcId],
                        },
                      })
                  : undefined
              }
            />
          </div>
        </main>
        {panelResult && (
          <PanelResultOverlay panelResult={panelResult} run={run} onClose={() => setPanelResult(null)} />
        )}
        <ToastStack toasts={toasts} />
      </div>
    );
  }

  // ---------------- Title screen ----------------
  if (screen === "title" || !run) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <div className="relative mt-4 overflow-hidden rounded-xl">
            <img
              src={heroImg}
              alt="The port city of Vesskar at dusk — cranes, barges, and the great bell tower over dark water"
              className="aspect-[16/10] w-full object-cover"
              fetchPriority="high"
              decoding="async"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-16">
              <h1 className="font-display text-3xl font-bold text-[#f3ead2] sm:text-4xl">
                Consequences
              </h1>
              <p className="mt-1 max-w-md text-sm leading-relaxed text-[#d8cfb8]">
                A story RPG of the port city of Vesskar. Nothing you choose is
                ever blocked — the harbor just remembers, and answers.
              </p>
            </div>
          </div>

          <FrontDoorStrip />

          <div className="mt-6">
            <SubNav
              label="Main menu sections"
              value={titleView}
              onChange={(id) => setTitleView(id as typeof titleView)}
              tabs={[
                ["play", "▶ Play"],
                ["learn", "❧ Learn"],
                ["together", "⚑ Together & Make"],
                [
                  "news",
                  unseenUpdates().length > 0
                    ? `🆕 What's new (${unseenUpdates().length})`
                    : "🆕 What's new",
                ],
                ["settings", "⚙ Settings"],
              ]}
            />
            <span className="sr-only" aria-live="polite">
              {whatsNewTick > 0 ? `${unseenUpdates().length} unseen updates` : ""}
            </span>
          </div>

          {titleView === "play" && (
          <>
          <h2 className="font-display mt-6 text-base font-bold tracking-widest uppercase">
            ▶ Play — continue, or take the seal
          </h2>
          <div className="mt-3 space-y-3">
            <p className="font-display text-xs font-semibold tracking-widest text-[var(--dim)] uppercase">
              The Warden's ledgers — three save slots
            </p>
            {CAMPAIGN_SLOTS.map((slotNum) => {
              const slotSave = slots[slotNum] ?? { run: null, endingsFound: [] };
              const slotRun = slotSave.run;
              const slotCls = slotRun ? displayClass(slotRun) : undefined;
              const slotScene = slotRun ? sceneById(slotRun.sceneId) : undefined;
              return (
                <section
                  key={slotNum}
                  className={`rounded-xl border bg-[var(--surface)] p-4 ${
                    slotNum === activeSlot
                      ? "border-[var(--accent)]"
                      : "border-[var(--border)]"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <h3 className="font-display text-sm font-bold tracking-widest uppercase">
                      {SLOT_LABELS[slotNum]}
                    </h3>
                    <span className="text-xs text-[var(--dim)]">
                      {slotSave.endingsFound.length} of {REGULAR_ENDINGS.length}{" "}
                      endings found in this ledger
                    </span>
                  </div>
                  {slotRun ? (
                    <>
                      <p className="mt-1.5 text-sm leading-relaxed">
                        {slotRun.wardenName ? (
                          <>
                            Warden <strong>{slotRun.wardenName}</strong> ·{" "}
                          </>
                        ) : (
                          ""
                        )}
                        {slotCls ? `${slotCls.name} · ` : ""}Day {slotRun.day},{" "}
                        {phaseName(slotRun)} · Chapter {slotScene?.chapter ?? 1} —{" "}
                        {slotScene?.title ?? "The Docks"} · {slotRun.decisions}{" "}
                        decisions ·{" "}
                        <span className="capitalize">{slotRun.difficulty}</span>
                        {slotRun.difficulty === "hardcore" ? " (death is final)" : ""}
                        {slotRun.deaths.length > 0
                          ? ` · ${slotRun.deaths.length} soul${slotRun.deaths.length === 1 ? "" : "s"} on the memorial roll`
                          : ""}
                        {(slotSave.playerDeaths ?? []).length > 0
                          ? ` · ${(slotSave.playerDeaths ?? []).length} Warden${(slotSave.playerDeaths ?? []).length === 1 ? "" : "s"} fallen here`
                          : ""}
                      </p>
                      {/* Round twenty-five: the snapshot line — where
                          this Warden stands, so ledgers tell apart at
                          a glance: district, gold, road, worn title. */}
                      <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                        Standing in{" "}
                        {districtById(slotRun.district)?.name ?? "the Dockyards"} ·{" "}
                        {slotRun.gold} gold in hand ·{" "}
                        {slotRun.path
                          ? `walking the ${slotRun.path} road`
                          : "no road chosen yet"}
                        {slotRun.titleId
                          ? ` · wearing the title “${titleById(slotRun.titleId)?.style ?? slotRun.titleId}”`
                          : ""}
                        {slotRun.r24?.lastSleepDay
                          ? ` · last slept day ${slotRun.r24.lastSleepDay}`
                          : ""}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const block = ironBlockFor(slotRun);
                            if (block) {
                              setIronMsg({ slot: slotNum, text: block });
                              return;
                            }
                            setIronMsg(null);
                            setActiveSlot(slotNum);
                            setScreen("recap");
                            scrollTop();
                          }}
                          className="font-display min-h-11 flex-1 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase"
                        >
                          {uiText(settings.language, "continueRun")}
                        </button>
                        {confirmRestart && restartSlot === slotNum ? (
                          <button
                            type="button"
                            onClick={() => startNewRun(slotNum)}
                            className="font-display min-h-11 flex-1 rounded-lg bg-[var(--danger)] px-4 py-2 text-xs font-bold tracking-widest text-white uppercase"
                          >
                            Confirm — burn this ledger
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (!settings.confirm) {
                                startNewRun(slotNum);
                                return;
                              }
                              setRestartSlot(slotNum);
                              setConfirmRestart(true);
                            }}
                            className="font-display min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold tracking-widest uppercase"
                          >
                            Start over here
                          </button>
                        )}
                      </div>
                      {ironMsg && ironMsg.slot === slotNum && (
                        <p className="mt-2 text-[13px] leading-relaxed text-[var(--danger)]" role="alert">
                          {ironMsg.text}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                        An empty ledger. A ruthless run can live here without
                        burning the Warden you're proud of.
                      </p>
                      <button
                        type="button"
                        onClick={() => startNewRun(slotNum)}
                        className="font-display mt-3 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase"
                      >
                        Take the seal in {SLOT_LABELS[slotNum]}
                      </button>
                    </>
                  )}
                  <div className="mt-3 border-t border-[var(--border)] pt-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCodeSlot(codeSlot === slotNum ? null : slotNum);
                          setCodeText(encodeSaveCode(slotSave));
                          setCodeMsg(null);
                        }}
                        className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                        aria-expanded={codeSlot === slotNum}
                      >
                        Save code — back up or move this ledger
                      </button>
                    </div>
                    {codeSlot === slotNum && (
                      <div className="mt-2">
                        <label
                          htmlFor={`save-code-${slotNum}`}
                          className="text-xs leading-relaxed text-[var(--dim)]"
                        >
                          This ledger as one code. Copy it somewhere safe to
                          back the run up, or paste a code here to restore a
                          ledger — on this phone or another. Restoring
                          replaces what's in {SLOT_LABELS[slotNum]}.
                        </label>
                        <textarea
                          id={`save-code-${slotNum}`}
                          value={codeText}
                          onChange={(e) => setCodeText(e.target.value)}
                          rows={4}
                          className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[11px] leading-relaxed break-all"
                        />
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(codeText);
                                setCodeMsg("Code copied. Keep it somewhere safe.");
                              } catch {
                                setCodeMsg(
                                  "Copying didn't work here — long-press the code and copy it by hand.",
                                );
                              }
                            }}
                            className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                          >
                            Copy the code
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                const restored = decodeSaveCode(codeText);
                                // Round thirty-two: the Iron grave is
                                // checked at the door a code walks in
                                // through — against every ledger's book
                                // on this device and the code's own.
                                if (restored.run) {
                                  const graves = [
                                    ...(restored.ironTombstones ?? []),
                                    ...CAMPAIGN_SLOTS.flatMap(
                                      (n) => slots?.[n]?.ironTombstones ?? [],
                                    ),
                                  ];
                                  const block = ironLoadBlock(graves, restored.run);
                                  if (block) {
                                    setCodeMsg(block);
                                    return;
                                  }
                                }
                                resolutionLockRef.current = "";
                                persist(restored, slotNum);
                                setActiveSlot(slotNum);
                                setCodeMsg(
                                  restored.run
                                    ? `Ledger restored — Warden ${restored.run.wardenName || "unnamed"}, day ${restored.run.day}. Continue from the slot above.`
                                    : "Ledger restored — an empty run with its endings and records intact.",
                                );
                              } catch {
                                setCodeMsg(
                                  "That code doesn't restore. Check it was copied whole, start to finish.",
                                );
                              }
                            }}
                            className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase"
                          >
                            Restore this ledger from the code
                          </button>
                        </div>
                        {codeMsg && (
                          <p className="mt-2 text-xs leading-relaxed" role="status">
                            {codeMsg}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          </>
          )}

          {titleView === "learn" && (
          <>
          <h2 className="font-display mt-6 text-base font-bold tracking-widest uppercase">
            ❧ Learn — how it all works
          </h2>
          <button
            type="button"
            onClick={() => setScreen("tutorial")}
            className="font-display mt-3 min-h-12 w-full rounded-xl border border-[var(--accent)] bg-[var(--surface)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
          >
            📖 How to play — the tutorial
          </button>

          <button
            type="button"
            onClick={() => {
              setHelpFrom("title");
              setScreen("help");
            }}
            className="font-display mt-3 min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
          >
            ❧ Help — every screen, every button, the goals of the game
          </button>

          <button
            type="button"
            onClick={() => setScreen("codex")}
            className="font-display mt-3 min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
          >
            {uiText(settings.language, "codex")} — the people & your story
          </button>

          <button
            type="button"
            onClick={() => setScreen("people")}
            className="font-display mt-3 min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
          >
            {uiText(settings.language, "people")} — every soul, one screen
          </button>

          </>
          )}

          {titleView === "settings" && (
          <>
          <h2 className="font-display mt-6 text-base font-bold tracking-widest uppercase">
            ⚙ Your copy of the game
          </h2>
          <button
            type="button"
            onClick={() => {
              setSettingsFrom("title");
              setScreen("settings");
            }}
            className="font-display mt-3 min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-semibold tracking-widest uppercase"
          >
            {uiText(settings.language, "settings")} — display, gameplay & confirmations
          </button>

          <div className="mt-3">
            <FeedbackPanel compact />
          </div>
          </>
          )}

          {titleView === "news" && (
            <div className="mt-6">
              <WhatsNewPanel onSeenChange={() => setWhatsNewTick((n) => n + 1)} />
            </div>
          )}

          {titleView === "together" && (
          <>
          <h2 className="font-display mt-6 text-base font-bold tracking-widest uppercase">
            ⚑ Together — one world, up to eight Wardens
          </h2>
          <section className="mt-3 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Wardens together — multiplayer
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed">
              Up to eight Wardens in one shared Vesskar, saved on the
              server between visits. Your own Warden, your own book with
              the Watch — but one city, one chronicle, and every deed
              signed with its author's name. Raise a world and hand out
              the join code, or step into one with a code of your own.
            </p>
            <button
              type="button"
              onClick={() => setScreen("multiplayer")}
              className="font-display mt-3 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
            >
              {uiText(settings.language, "sharedWorlds")} — play together
            </button>
          </section>

          <section className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-xs font-semibold tracking-widest uppercase">
              Honors — what your Wardens have done, and what it pays
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed">
              {earnedHonors.size} of {ACHIEVEMENTS.length} honors earned
              across your ledgers — every one carrying a real reward: coin,
              gear found nowhere else, a style for your name, a lasting
              edge, a page of lore, a touch for your house.
              {unclaimedHonors.length > 0
                ? ` ${unclaimedHonors.length} reward${unclaimedHonors.length === 1 ? " is" : "s are"} waiting in ${SLOT_LABELS[activeSlot]}.`
                : ""}
            </p>
            <button
              type="button"
              onClick={() => setScreen("honors")}
              className="font-display mt-3 min-h-12 w-full rounded-xl border border-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest uppercase"
              aria-label={
                unclaimedHonors.length > 0
                  ? `Open Honors — ${unclaimedHonors.length} rewards waiting`
                  : "Open Honors"
              }
            >
              Honors{unclaimedHonors.length > 0 ? ` — ${unclaimedHonors.length} waiting 🏆` : ""}
            </button>
          </section>

          <h2 className="font-display mt-8 text-base font-bold tracking-widest uppercase">
            ✎ Make — build people & worlds
          </h2>
          <div className="mt-3 rounded-xl border-2 border-dashed border-[var(--accent)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-sm font-bold tracking-widest uppercase">
              Creator Mode
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed">
              Don't just play a story — build the people and the world, then
              step inside it. Your characters act on the personalities you
              write, remember how you treat them, and everything you create
              saves.
            </p>
            <button
              type="button"
              onClick={() => setScreen("creator")}
              className="font-display mt-3 min-h-12 w-full rounded-xl border-2 border-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest uppercase"
            >
              Enter Creator Mode
            </button>
          </div>

          </>
          )}
          {saveError && (
            <p className="mt-4 text-sm text-[var(--danger)]" role="alert">
              {saveError}
            </p>
          )}
        </main>
      </div>
    );
  }

  // ---------------- Trial: arrest interrupts everything ----------------
  if (screen === "game" && run.arrestPending) {
    const judge = judgeFor(run);
    const charge = chargeFor(run.heat, run.record.length);
    const law = LAWS.find((l) => l.id === charge.lawId);
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <p className="font-display mt-4 text-center text-xs tracking-[0.3em] text-[var(--danger)] uppercase">
            ⚖ Taken by the Watch — day {run.day}
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            Before {judge.name}
          </h1>
          <p className="mt-1 text-center text-[var(--accent)] italic">
            {judge.title} · {judge.personality}
          </p>
          <p className="mx-auto mt-3 max-w-lg text-center text-[15px] leading-relaxed text-[var(--dim)]">
            {judge.backstory}
          </p>
          {courtText && (
            <section className="mt-5 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="What just happened">
              {courtText.split("\n\n").map((p, i) => (
                <p key={i} className="text-[15px] leading-relaxed [&+&]:mt-2">{p}</p>
              ))}
            </section>
          )}
          {run.r17.arrestManner === "pending" ? (
            <section className="mt-6 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="The arrest — how do you meet it">
              <p className="font-display text-xs font-bold tracking-widest uppercase">
                The arrest — they have come to take you, not to kill you
              </p>
              <p className="mt-2 text-[15px] leading-relaxed">
                Commissioner Vale's doctrine, framed on his wall: <em>arrest first</em>.
                The lanterns are up, the warrant is read, and the Watch's hands are —
                for this one held moment — empty. What happens next is, by the
                doctrine's own arithmetic, <strong>your</strong> choice. The bench
                will hear of it either way.
              </p>
              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={() => resolveStandoff("comply")}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
                >
                  <span className="text-[15px] font-semibold">Come quietly</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                    Hands where the light can see them. No blood, no theater — and the
                    bench keeps a warmer page for Wardens who come quietly: the charge
                    is read against a cooler book.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => resolveStandoff("resist")}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
                >
                  <span className="text-[15px] font-semibold">Resist them</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                    Your prowess against the cordon. Win, and you're gone — bloody,
                    hotter, and 'resisted' on your book forever. Lose, and you arrive
                    at the trial bleeding, with the report saying the Watch swung second.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => resolveStandoff("flee")}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
                >
                  <span className="text-[15px] font-semibold">Run for the rooftops</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                    Gone, if the gap is there: no trial today — instead heat at 88 and
                    the whole Watch hunting. Caught, and three words title your trial
                    page: fled, caught, resisted.
                  </span>
                </button>
              </div>
            </section>
          ) : (
          <section className="mt-6 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4">
            <p className="text-[15px] leading-relaxed">
              <strong>The charge:</strong> {charge.charge}
            </p>
            {(() => {
              const frameCase = activeCaseAgainstPlayer(run);
              if (!frameCase || frameCase.trialDay !== 0) return null;
              return (
                <p className="mt-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed">
                  <strong>The evidence is planted work.</strong> You know it the way you'd know
                  your own handwriting: this case — {frameOffenseOf(frameCase.offense)?.name.toLowerCase() ?? "the charge"} —
                  was built around you by {frameCase.framerName || frameCase.publicLabel}, and the bench will weigh
                  its workmanship (quality {frameCase.quality}) as if it were pages of the Watch's own book.
                  If it holds, the tariff is {sentenceText(frameCase.tariffDays)}. If it ever comes apart —
                  by your digging ({Math.floor(frameCase.dig)}/100) or the investigation's own pace — the
                  sentence changes hands to the framer, and your record is corrected in print.
                </p>
              );
            })()}
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
              Under {law?.name ?? "the harbor's law"} — {law?.penalty ?? ""} The
              bench weighs your reputation ({run.reputation}), your karma (
              {run.karma > 0 ? `+${run.karma}` : run.karma}), your standing
              with the {FACTION_NAMES[judge.house]} ({run.factions[judge.house]}),
              your record ({run.record.length}{" "}
              {run.record.length === 1 ? "entry" : "entries"}), and the heat
              of the Watch's book ({Math.round(run.heat)}). However it
              lands, {judge.name.split(" ")[0]} also rules for the whole
              harbor today — judges move factions even when the accused
              walks free.
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
              The bench can also reach your counting-house record:{" "}
              {run.bank.loan > 0
                ? `an open loan of ${Math.round(run.bank.loan)} gold${run.bank.defaulted ? " — and a DEFAULT already stamped on it, which the clerk has laid on the bench's desk" : ""}`
                : run.bank.defaulted
                  ? "a DEFAULT stamped on it from a loan you let die — the clerk has laid it on the bench's desk"
                  : `savings of ${Math.round(run.bank.savings)} gold standing to your name, which reads as a citizen with something to lose`}
              . Banked gold is safe from thieves; it is not safe from
              the law's arithmetic.
            </p>
            <div className="mt-4 space-y-2">
              {(
                [
                  { id: "mercy", label: "Throw yourself on the court's mercy", detail: "Honest and bare. Marlowe's bench warms to it; Halloway's barely notices." },
                  { id: "law", label: "Argue the law, point by point", detail: "Your Power and precision speak. Halloway respects a well-built argument." },
                  { id: "restitution", label: `Offer restitution — ${Math.max(15, Math.ceil(run.heat / 2))} gold`, detail: "Coin answers coin's charges. Vane's bench treats it as a fine paid early; every bench hears it." },
                  { id: "patrons", label: "Call your patrons to speak", detail: "Your strongest house stands up for you — and spends a little of its standing doing it." },
                ] as { id: PleaId; label: string; detail: string }[]
              ).map((plea) => (
                <button
                  key={plea.id}
                  type="button"
                  onClick={() => resolveTrial(plea.id)}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
                >
                  <span className="text-[15px] font-semibold">{plea.label}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">{plea.detail}</span>
                </button>
              ))}
            </div>
          </section>
          )}
          {specialOutcome}
          {freeformBox(
            "trial",
            "You are an accused person in a courtroom — and you can still speak for yourself, in your own words, at any length. Plea, evidence, accusation, silence performed loudly: the bench hears all of it, and remembers the tone.",
          )}
          {settings.explainer && <WhatsHappening state={run} />}
          <div className="mt-4">
            <LawPanel record={run.record} />
          </div>
        </main>
      </div>
    );
  }

  // ---------------- Captivity: held for ransom, or as bait ----------------
  if (screen === "game" && run.r17.capture?.who === "warden") {
    const cap = run.r17.capture;
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <p className="font-display mt-4 text-center text-xs tracking-[0.3em] text-[var(--danger)] uppercase">
            🪢 Taken — held by {cap.captorName}
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            {cap.kind === "ransom" ? `A price on the door: ${cap.ransom} gold` : "You are the bait"}
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-center text-[15px] leading-relaxed text-[var(--dim)]">
            {cap.kind === "ransom"
              ? `Defeat is a spectrum in Vesskar, and this is its middle: a held room, a professional captor, and a clock — their patience runs to day ${cap.deadlineDay}. Every day you endure runs the harbor a full dawn forward without you: quests expire, ladders climb, the quiet man keeps his appointments.`
              : `You are held as bait — set in a room with a view of a lane, to draw ${cap.baitFor || "your enemies"} into the open. The ambush hour is day ${cap.deadlineDay}. If it comes and goes with no rescue and no rival crew, the bait's usefulness is spent — and captors are creditors about spent things.`}
          </p>
          {courtText && (
            <section className="mt-5 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="What just happened">
              {courtText.split("\n\n").map((p, i) => (
                <p key={i} className="text-[15px] leading-relaxed [&+&]:mt-2">{p}</p>
              ))}
            </section>
          )}
          <p className="mt-4 text-center text-[13px] text-[var(--dim)]">
            Day {run.day} · the clock runs to day {cap.deadlineDay} · Health {run.health} · {run.gold} gold within reach
            {cap.negotiated ? " · word has gone out / terms already talked once" : ""}
          </p>
          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => captiveAct("endure")}
              className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
            >
              <span className="text-[15px] font-semibold">Endure a day</span>
              <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                Eat, learn the room, seem settled. The world turns a full dawn — and so
                does the captor's clock. If word went out and your crew's loyalty runs
                deep, dawn is when they come.
              </span>
            </button>
            <button
              type="button"
              disabled={cap.negotiated}
              onClick={() => captiveAct("negotiate")}
              className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
            >
              <span className="text-[15px] font-semibold">Negotiate with the captor</span>
              <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                Once. {cap.kind === "ransom" ? "Talk the price down with the harbor's own arithmetic." : "Talk the ambush into patience — two more days, bought with logistics."}{cap.negotiated ? " Already spent — captors count a second parley as fear." : ""}
              </span>
            </button>
            {cap.kind === "ransom" && (
              <button
                type="button"
                onClick={() => captiveAct("pay")}
                className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
              >
                <span className="text-[15px] font-semibold">Have the ransom brought — {cap.ransom} gold</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                  Your people bring it in a plain box, and you walk out upright.
                  {run.gold < cap.ransom ? ` You can reach ${run.gold} gold from this room — not enough. Send word instead.` : " Paying marks you a payer. The harbor prices love accordingly."}
                </span>
              </button>
            )}
            {cap.kind === "ransom" && (
              <button
                type="button"
                disabled={cap.negotiated}
                onClick={() => captiveAct("word")}
                className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
              >
                <span className="text-[15px] font-semibold">Send word to your people</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                  A word leaves in a boot, a loaf, a guard's sudden debt. If an ally's
                  loyalty runs at 50 or better, they will move heaven, earth, and your
                  strongbox by dawn.
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => captiveAct("escape")}
              className="w-full rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] px-4 py-3 text-left"
            >
              <span className="text-[15px] font-semibold">Try the seam — escape</span>
              <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                Your prowess against the held ground. Out is out — thinner, tireder,
                free. Caught costs blood, a day, and a day off the clock.
              </span>
            </button>
          </div>
          {specialOutcome}
          {freeformBox(
            "captive",
            "A captive can still talk, bargain, threaten, confess, work a seam, or study the room — in your own words. If it can't be done from inside this room, the harbor will tell you why from inside this room.",
          )}
          {settings.explainer && <WhatsHappening state={run} />}
        </main>
      </div>
    );
  }

  // ---------------- The Salt Cells ----------------
  if (screen === "game" && run.sentence > 0) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10">
          <p className="font-display mt-4 text-center text-xs tracking-[0.3em] text-[var(--dim)] uppercase">
            ⛓ The Salt Cells — day {run.day} of the world outside
          </p>
          <h1 className="font-display mt-2 text-center text-3xl font-bold">
            {isLifer(run)
              ? "Life — no release date"
              : `${run.sentence} ${run.sentence === 1 ? "day" : "days"} left`}
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-center text-[15px] leading-relaxed text-[var(--dim)]">
            Every day you serve runs the harbor a full dawn forward
            without you — quests expire, weather turns, Sable Rook climbs.
            Inside, a day is what you make of it.
          </p>
          {courtText && (
            <section className="mt-5 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="What just happened">
              {courtText.split("\n\n").map((p, i) => (
                <p key={i} className="text-[15px] leading-relaxed [&+&]:mt-2">{p}</p>
              ))}
            </section>
          )}
          <p className="mt-4 text-center text-[13px] text-[var(--dim)]">
            Escape chance right now: {Math.round((ESCAPE_ROUTES.find((r) => r.id === "wall")?.chance(run) ?? 0) * 100)}%
            {run.schemes > 0
              ? ` — ${run.schemes} preparation${run.schemes === 1 ? "" : "s"} laid with the lifers`
              : " — scheme with the lifers to raise it"}
            {" · "}Health {run.health} · {run.gold} gold
          </p>
          {run.bailDenied ? (
            <section className="mt-4 rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-4" aria-label="Bail denied">
              <p className="font-display text-xs font-bold tracking-widest uppercase">Bail — denied</p>
              <p className="mt-1 text-[15px] leading-relaxed">
                The bench refused bail outright: this charge, this record,
                this judge. No coin in the harbor opens this door early.
                The sentence is served, schemed out of, or escaped — those
                are the doors that remain.
              </p>
            </section>
          ) : run.bail > 0 ? (
            <section className="mt-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4" aria-label="Post bail">
              <p className="font-display text-xs font-bold tracking-widest uppercase">
                Bail — {run.bail} gold
              </p>
              <p className="mt-1 text-[15px] leading-relaxed">
                The court will hold the sentence, not your body, against{" "}
                {run.bail} gold of surety. Out on bail your heat stands at
                45 and your word is the collateral: get taken again, or run,
                and the bond burns — and whoever posted it eats the loss.
              </p>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  disabled={run.gold < run.bail}
                  onClick={postBailSelf}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
                >
                  <span className="text-[15px] font-semibold">
                    Post it yourself — {run.bail} gold
                    {run.gold < run.bail ? ` (you hold ${run.gold})` : ""}
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                    Your own coin in the court's strongbox. No debt to anyone
                    but the bench — and no one to disappoint but yourself if
                    you run.
                  </span>
                </button>
                {(() => {
                  const ally = run.allies
                    .filter((a) => !run.dead.includes(a) && (run.loyalty[a] ?? 0) >= 35)
                    .sort((a, b) => (run.loyalty[b] ?? 0) - (run.loyalty[a] ?? 0))[0];
                  const clanPoster = !ally
                    ? run.clan.filter((a) => !run.dead.includes(a) && (run.relationships[a] ?? 0) >= 50)[0]
                    : undefined;
                  const poster = ally ?? clanPoster;
                  if (!poster) return null;
                  const npc = CAST.find((c) => c.id === poster);
                  return (
                    <button
                      type="button"
                      onClick={postBailAlly}
                      className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
                    >
                      <span className="text-[15px] font-semibold">
                        Ask {npc?.name ?? "your ally"} to post it
                      </span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                        Their coin, your debt — {run.bail} gold owed to
                        someone who trusts you. Owing them is remembered, by
                        them and by the harbor.
                      </span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  disabled={run.dead.includes("fen")}
                  onClick={postBailFen}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
                >
                  <span className="text-[15px] font-semibold">
                    Fenwick Aldo fronts it — debt {run.bail + Math.ceil(run.bail * 0.15)} gold
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                    The fence's bond, at a fence's fee (15% on top). Fen
                    fronts bail the way he fronts everything: cheerfully,
                    and in writing somewhere.
                  </span>
                </button>
                <button
                  type="button"
                  disabled={run.factions.temple < 60}
                  onClick={postBailTemple}
                  className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
                >
                  <span className="text-[15px] font-semibold">
                    The Bell Temple posts sanctuary's surety
                    {run.factions.temple < 60 ? " (needs Temple standing 60)" : ""}
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                    Sister Verity's argument, the Temple's coin. The house's
                    standing carries the cost; your conscience carries the
                    debt.
                  </span>
                </button>
              </div>
            </section>
          ) : null}
          <div className="mt-4 space-y-2">
            {PRISON_ACTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                disabled={a.id === "bribe" && run.gold < 20}
                onClick={() => prisonAct(a.id)}
                className="w-full rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left disabled:opacity-50"
              >
                <span className="text-[15px] font-semibold">
                  {a.label}
                  {a.id === "bribe" && run.gold < 20 ? " (needs 20 gold)" : ""}
                </span>
                <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">{a.detail}</span>
              </button>
            ))}
          </div>
          <div className="mt-4">
            <PrisonLifePanel
              run={run}
              act={(r) => {
                persistRun(r.state);
                setCourtText(r.note);
                scrollTop();
              }}
              dayAct={prisonLifeDay}
              escapeAct={prisonEscapeAct}
            />
          </div>
          {specialOutcome}
          {freeformBox(
            "cells",
            "A prisoner can still type. Talk to the lifers, work a guard, start something, confess to the advocate, dig at the mortar with a spoon — the walls are real, and the harbor answers from inside them.",
          )}
          {settings.explainer && <WhatsHappening state={run} />}
          <div className="mt-4">
            <LawPanel record={run.record} />
          </div>
        </main>
      </div>
    );
  }

  // ---------------- Game screen ----------------
  if (!scene || !chapter) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
        <div className="text-center">
          <p className="leading-relaxed">This save's story can't be found.</p>
          <button
            type="button"
            onClick={() => startNewRun()}
            className="font-display mt-4 min-h-11 rounded-lg bg-[var(--accent)] px-5 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase"
          >
            Start a new run
          </button>
        </div>
      </div>
    );
  }

  const paragraphs = bodyText(scene, run);
  const cls = displayClass(run);
  const objective = run.freeMode
    ? {
        title: "The free life — no mission but the living of it",
        text: `The story is finished; the record isn't. The harbor currently calls you ${worldStanding(run).label}. Family, concerns, factions, grudges, and time — that's the whole of it now, and it's enough.`,
      }
    : mainObjective(run);
  const trackedList = run.trackedQuests.flatMap((id) => {
    const q = QUESTS.find((x) => x.id === id);
    return q && run.quests[q.id] === "active" ? [q] : [];
  });
  // First-time hints: gentle, once each, never for veterans. A player
  // with any finished run behind them has already learned the harbor.
  const veteran =
    CAMPAIGN_SLOTS.some(
      (n) => (slots[n]?.runsCompleted ?? 0) > 0 || (slots[n]?.feats ?? []).length >= 3,
    ) || dismissedHints.length >= 5;
  const hintCandidates: { id: string; text: string }[] = veteran
    ? []
    : [
        {
          id: "stats",
          text: "These meters are the city's memory. Every choice moves at least one — and the people attached to them act on what they remember.",
        },
        {
          id: "freeform",
          text: "See the dashed box under the choices? You can type ANY action or line of dialogue there. The harbor judges the actual deed — nothing is off the table, everything has a price.",
        },
        {
          id: "skills",
          text: "You have a skill point. Open 'Your Warden' below and learn a skill — they change prices, healing, ally luck, and how hard trouble lands.",
        },
        {
          id: "allies",
          text: "Someone in the cast below can now be taken as an ally (friend at +30 regard, or a foe bound at −50). You can hold two. Allies run errands — and keep a Loyalty meter of their own.",
        },
        {
          id: "market",
          text: "It's dusk or later — the Night Market panel below is open. Weapons make the night safer, tonics mend you, and goods bought cheap in one district sell dear in another.",
        },
      ];
  const hintVisible = (h: { id: string }) => {
    if (dismissedHints.includes(h.id)) return false;
    if (h.id === "stats") return run.decisions === 0;
    if (h.id === "freeform") return run.decisions <= 1;
    if (h.id === "skills") return run.skillPoints > 0 && run.decisions >= 3;
    if (h.id === "allies")
      return (
        run.allies.length === 0 &&
        CAST.some((c) => allyEligibility(run, c.id) !== null)
      );
    if (h.id === "market") return marketOpen(run) && run.decisions >= 2;
    return false;
  };
  const activeHint = settings.hints ? hintCandidates.find(hintVisible) : undefined;
  const eventParagraphs = activeEvent
    ? typeof activeEvent.body === "function"
      ? activeEvent.body(run)
      : activeEvent.body
    : [];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main ref={mainRef} className="mx-auto max-w-2xl px-4 pt-safe pb-10 lg:max-w-6xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
          <p className="font-display min-w-0 text-[11px] tracking-[0.25em] text-[var(--dim)] uppercase">
            {run.wardenName ? `Warden ${styledName(run)} · ` : ""}Ch. {chapter.n}{" "}
            — {chapter.title} · {SLOT_LABELS[activeSlot]} · Day {run.day},{" "}
            {phaseName(run)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setScreen("title")}
              aria-label="Menu — back to the home screen. Your game is saved."
              className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
            >
              ⌂ Menu
            </button>
            <button
              type="button"
              onClick={() => {
                setHelpFrom("game");
                setScreen("help");
              }}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              Help
            </button>
            <button
              type="button"
              onClick={() => setScreen("people")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              People
            </button>
            <button
              type="button"
              onClick={() => setScreen("codex")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              Codex
            </button>
            <button
              type="button"
              onClick={() => setScreen("library")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              Library
            </button>
            <button
              type="button"
              onClick={() => setScreen("honors")}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
              aria-label={
                unclaimedHonors.length > 0
                  ? `Honors — ${unclaimedHonors.length} rewards waiting`
                  : "Honors"
              }
            >
              Honors{unclaimedHonors.length > 0 ? ` 🏆 ${unclaimedHonors.length}` : ""}
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsFrom("game");
                setScreen("settings");
              }}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setShowSaves((v) => !v)}
              aria-expanded={showSaves}
              className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              💾 Saves
            </button>
            {settings.holdConfirm ? (
              <HoldButton
                label="Restart"
                holdLabel="Hold…"
                onConfirm={() => startNewRun()}
                className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
              />
            ) : confirmRestart ? (
              <button
                type="button"
                onClick={() => startNewRun()}
                className="font-display min-h-9 rounded-lg bg-[var(--danger)] px-3 py-1.5 text-[11px] font-bold tracking-widest text-white uppercase"
              >
                Confirm restart
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!settings.confirm) {
                    startNewRun();
                    return;
                  }
                  setConfirmRestart(true);
                }}
                className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
              >
                Restart
              </button>
            )}
          </div>
        </div>

        {/* Round twenty-four: the Saves card — manual save, copies,
            loads, and the autosave promise stated where players can
            see it. The game already writes every deed the moment it
            happens; this card makes that visible and gives the
            player the wheel for moving runs between ledgers. */}
        {showSaves && save && (
          <section
            className="mb-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4"
            aria-label="Save and load"
          >
            <p className="font-display text-xs font-semibold tracking-widest uppercase">
              💾 Saves — {SLOT_LABELS[activeSlot]}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
              Your game saves itself after every deed, and again the
              moment you leave or close the tab — you always return to
              exactly where you stood, pending outcome and all. Last
              written:{" "}
              {(() => {
                try {
                  const t = Number(localStorage.getItem(`vesskar_saved_at_${activeSlot}`) ?? 0);
                  return t > 0 ? new Date(t).toLocaleString() : "just now";
                } catch {
                  return "just now";
                }
              })()}
              .
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (run) persistRun(run);
                  setSaveNote(`Saved to ${SLOT_LABELS[activeSlot]} — day ${run?.day}${run ? `, ${phaseName(run)}` : ""}. The harbor holds it.`);
                }}
                className="font-display min-h-10 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase"
              >
                Save now
              </button>
              {CAMPAIGN_SLOTS.filter((n) => n !== activeSlot).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      if (!run || !save) return;
                      persist(save, n);
                      setSaveNote(
                        `This run was copied into ${SLOT_LABELS[n]}. Switch ledgers from the title screen to play it there — the original stays untouched here.`,
                      );
                    }}
                    className="font-display min-h-10 rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-semibold tracking-widest uppercase"
                  >
                    Copy to {SLOT_LABELS[n]}
                  </button>
                ))}
              {CAMPAIGN_SLOTS.filter((n) => n !== activeSlot).map((n) => (
                  <button
                    key={`load-${n}`}
                    type="button"
                    onClick={() => {
                      const block = ironBlockFor(slots?.[n]?.run);
                      if (block) {
                        setSaveNote(block);
                        return;
                      }
                      setActiveSlot(n);
                      setScreen("recap");
                    }}
                    className="font-display min-h-10 rounded-lg border border-dashed border-[var(--border)] px-3 py-2 text-[11px] font-semibold tracking-widest uppercase"
                  >
                    Load {SLOT_LABELS[n]}
                  </button>
                ))}
            </div>
            {saveNote && (
              <p className="mt-2 text-[13px] text-[var(--good)]" role="status">
                {saveNote}
              </p>
            )}
          </section>
        )}

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <StatBlock state={run} />
          <p className="mt-3 border-t border-[var(--border)] pt-2 text-[13px] leading-relaxed text-[var(--dim)]">
            <span className="font-display text-[11px] font-semibold tracking-widest uppercase">
              {objective.title}:{" "}
            </span>
            {objective.text}
          </p>
          {trackedList.length > 0 && (
            <div className="mt-2 border-t border-[var(--border)] pt-2">
              <p className="font-display text-[11px] font-semibold tracking-widest text-[var(--accent)] uppercase">
                📌 Tracked — {trackedList.length} of {MAX_TRACKED_QUESTS}
              </p>
              <ul className="mt-1.5 space-y-2">
                {trackedList.map((q) => (
                  <li key={q.id} className="text-[13px] leading-relaxed">
                    <span className="font-semibold">{q.title}:</span>{" "}
                    {questProgressLine(run, q)}
                    {run.questDue[q.id] !== undefined && (
                      <span
                        className="font-display ml-1 text-[10px] font-bold tracking-widest uppercase"
                        style={{
                          color:
                            run.questDue[q.id]! - run.day <= 1
                              ? "var(--danger)"
                              : "var(--accent)",
                        }}
                      >
                        · due by end of day {run.questDue[q.id]} (
                        {Math.max(0, run.questDue[q.id]! - run.day)} left)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {activeHint && (
            <div
              className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-dashed border-[var(--accent)] px-3 py-2"
              role="note"
            >
              <p className="text-[13px] leading-relaxed">
                <span className="font-display text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
                  First steps ·{" "}
                </span>
                {activeHint.text}
              </p>
              <button
                type="button"
                onClick={() => dismissHint(activeHint.id)}
                className="font-display min-h-8 shrink-0 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase"
                aria-label="Dismiss this hint"
              >
                Got it
              </button>
            </div>
          )}
          {!outcome && !activeEvent && (
            <button
              type="button"
              onClick={restUntilDawn}
              className="font-display mt-3 min-h-11 w-full rounded-lg border border-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest uppercase"
            >
              Rest at home until dawn — mend {restHealAmount(run)} Health, clear fatigue
            </button>
          )}
          {/* Round twenty-four/seven: Sleep is never buried — the
              full system (base, clan base, family, inn, rough) lives
              on the Warden shelf, and this button is lit whenever
              fatigue says you need it. Round twenty-five: waiting to
              a chosen phase sits beside it. */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPanelTab("warden")}
              className={`font-display min-h-11 rounded-lg px-4 py-2 text-xs font-bold tracking-widest uppercase ${
                run.fatigue >= 40
                  ? "bg-[var(--accent)] text-[#101216]"
                  : "border border-[var(--border)]"
              }`}
              aria-label={
                run.fatigue >= 40
                  ? `Sleep — you are tired, fatigue ${run.fatigue}. Opens the sleep choices.`
                  : "Sleep — opens the sleep choices: your base, your crew's base, family, an inn, or rough."
              }
            >
              🌙 Sleep{run.fatigue >= 40 ? ` — fatigue ${run.fatigue}` : ""}
            </button>
            <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
              Wait until:
            </span>
            {PHASE_NAMES.map((name, pi) =>
              pi === run.phase ? null : (
                <button
                  key={name}
                  type="button"
                  onClick={() => waitUntilPhase(pi)}
                  className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                >
                  {name}
                </button>
              ),
            )}
          </div>
        </section>

        {/* Round twenty-four: the plain-English explainer rides
            right under the ledger — what is happening, why, and what
            it means for you and for them. Toggle in Settings. */}
        {settings.explainer && <WhatsHappening state={run} />}

        {courtText && (
          <section
            className="mt-4 rounded-xl border-2 border-[var(--danger)] bg-[var(--surface)] p-4"
            aria-label="The court's word"
          >
            <p className="font-display text-[10px] font-bold tracking-[0.25em] text-[var(--danger)] uppercase">
              ⚖ The court's word
            </p>
            {courtText.split("\n\n").map((p, i) => (
              <p key={i} className="mt-2 text-[15px] leading-relaxed">{p}</p>
            ))}
            <button
              type="button"
              onClick={() => setCourtText(null)}
              className="font-display mt-3 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              So be it
            </button>
          </section>
        )}

        {settings.tips &&
          (() => {
            const tip = tipFor(run);
            if (!tip) return null;
            return (
              <section
                className="mt-4 rounded-xl border border-dashed border-[var(--accent)] bg-[var(--surface)] p-4"
                aria-label="A tip from the harbor"
              >
                <p className="text-sm leading-relaxed">
                  <strong className="font-display text-[11px] tracking-widest uppercase">
                    Tip ·{" "}
                  </strong>
                  {tip.text}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      persistRun({
                        ...run,
                        r12: {
                          ...run.r12,
                          tipsSeen: [...run.r12.tipsSeen, tip.id],
                        },
                      })
                    }
                    className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                  >
                    Got it
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen("tutorial")}
                    className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
                  >
                    Open the tutorial
                  </button>
                </div>
              </section>
            );
          })()}

        {run.notices.length > 0 && (
          <section
            className="mt-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4"
            aria-label="News from the harbor"
          >
            <div className="space-y-2">
              {run.notices.map((n, i) => (
                <p key={i} className="text-sm leading-relaxed">
                  {n}
                </p>
              ))}
            </div>
            <button
              type="button"
              onClick={dismissNotices}
              className="font-display mt-3 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold tracking-widest uppercase"
            >
              Noted
            </button>
          </section>
        )}

        {CHAPTER_STARTS.has(scene.id) && !activeEvent && (
          <img
            loading="lazy"
            decoding="async"
            src={CHAPTER_IMAGES[scene.chapter]}
            alt={`Chapter ${scene.chapter}: ${chapter.title}`}
            className="mt-4 aspect-[16/8] w-full rounded-xl object-cover"
          />
        )}

        {/* Round thirty-two: a road encounter waits above the
            scene — personal, interruptive only of the Warden's own
            road, and never stacked on a higher-priority moment. */}
        {!outcome && !activeEvent && run.r32.pendingTravel && (
          <TravelEncounterCard run={run} act={travelAct} />
        )}

        {/* Scene, random event, or outcome */}
        {outcome ? (
          <article key={`outcome-${run.decisions}`} className="rise-in mt-5">
            <p className="font-display text-[11px] tracking-[0.25em] text-[var(--accent)] uppercase">
              {outcome.event ? "It happened · " : "You chose · "}
              {outcome.actionLabel}
            </p>
            {/* Round twenty-six: the consequence lands in beats —
                what happened first (paragraph by paragraph), then
                what it moved, then who felt it and why, then the
                city's answer — instead of one undifferentiated dump. */}
            <div className="mt-3 space-y-4 text-[17px] leading-relaxed">
              {outcome.text
                .split(/\n{2,}|\n/)
                .map((p) => p.trim())
                .filter(Boolean)
                .map((p, i) => (
                  <p
                    key={i}
                    className="rise-in"
                    style={{ animationDelay: `${Math.min(i * 0.18, 0.9)}s` }}
                  >
                    {p}
                  </p>
                ))}
            </div>
            <StatChips changes={statChanges(outcome.changes)} />
            <ReactionList
              reactions={reactionsFromChanges(
                outcome.changes,
                run,
                outcome.actionLabel,
              )}
            />
            {outcome.worldNote && (
              <p className="mt-4 border-l-2 border-[var(--accent)] pl-3 text-[15px] text-[var(--dim)] italic">
                In the city: {outcome.worldNote}
              </p>
            )}
            {/* Round twenty-seven: any moment can be kept as a card —
                scene, choice, fallout, the Warden's name and titles.
                The card holds only what the player themselves saw. */}
            <div className="mt-4">
              <CaptureCardView
                sceneTitle={scene?.title ?? outcome.actionLabel}
                choice={outcome.actionLabel}
                outcome={outcome.text}
                state={run}
                clsName={displayClass(run)?.name ?? "Warden"}
                titleLine={titleById(run.titleId)?.style ?? ""}
              />
            </div>
            {freeformBox(
              "outcome",
              "Answer this moment in your own words before you continue — the harbor judges the deed, and the road onward stays the road you were on.",
            )}
            <button
              type="button"
              onClick={() => advance(run, outcome.next, outcome.event)}
              className="font-display mt-6 min-h-12 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-bold tracking-widest text-[#101216] uppercase"
            >
              {outcome.next === "ENDING" ? "Face the ending" : "Continue"}
            </button>
          </article>
        ) : activeEvent ? (
          <article key={activeEvent.id} className="rise-in mt-5">
            <p className="font-display text-[11px] tracking-[0.25em] text-[var(--danger)] uppercase">
              ⚠ Life happens
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
              {activeEvent.title}
            </h1>
            <div className="mt-3 space-y-4 text-[17px] leading-relaxed">
              {eventParagraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="mt-6 space-y-3">
              {visibleEventChoices.map((choice, ci) => (
                <button
                  key={choice.id}
                  type="button"
                  data-kbd={ci + 1}
                  onClick={() => resolveEventChoice(choice)}
                  className={`w-full rounded-xl border-2 bg-[var(--surface)] px-4 py-3.5 text-left transition-colors ${TONE_STYLES[choice.tone]}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[16px] font-semibold">
                      {choice.label}
                    </span>
                    <span className="font-display shrink-0 text-[10px] tracking-widest text-[var(--dim)] uppercase">
                      {TONE_LABELS[choice.tone]}
                    </span>
                  </span>
                  {choice.detail && (
                    <span className="mt-1 block text-sm leading-relaxed text-[var(--dim)]">
                      {choice.detail}
                    </span>
                  )}
                  {choiceStakeHints(choice).length > 0 && (
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {choiceStakeHints(choice).map((h) => (
                        <span
                          key={h}
                          className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] leading-relaxed text-[var(--dim)]"
                        >
                          {h}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {/* Even mid-interruption, the box is here: type your own
                answer to what's happening and the harbor judges it. */}
            {freeformBox(
              "event",
              "Life is happening TO you right now — it still answers to what you type. Shout, run, bargain, confess: the harbor judges the deed, then the moment finishes having its say.",
            )}
          </article>
        ) : (
          <article key={scene.id} className="rise-in mt-5">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              {scene.title}
            </h1>
            <div className="mt-3 space-y-4 text-[17px] leading-relaxed">
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <div className="mt-6 space-y-3">
              {visibleChoices.map((choice, ci) => (
                <button
                  key={choice.id}
                  type="button"
                  data-kbd={ci + 1}
                  onClick={() => chooseOption(choice)}
                  className={`w-full rounded-xl border-2 bg-[var(--surface)] px-4 py-3.5 text-left transition-colors ${TONE_STYLES[choice.tone]}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[16px] font-semibold">
                      {choice.label}
                    </span>
                    <span className="font-display shrink-0 text-[10px] tracking-widest text-[var(--dim)] uppercase">
                      {TONE_LABELS[choice.tone]}
                    </span>
                  </span>
                  {choice.detail && (
                    <span className="mt-1 block text-sm leading-relaxed text-[var(--dim)]">
                      {choice.detail}
                    </span>
                  )}
                  {choiceStakeHints(choice).length > 0 && (
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {choiceStakeHints(choice).map((h) => (
                        <span
                          key={h}
                          className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] leading-relaxed text-[var(--dim)]"
                        >
                          {h}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Freeform: the thing Status won't let you do — present
                in every situation, this one included. */}
            {freeformBox("scene")}
          </article>
        )}

        {/* World panels — shelved into labeled groups (round
            twenty-two): things that belong together sit together, one
            shelf shows at a time, and the shelf bar sticks while you
            scroll — so nobody hunts the whole harbor for one door.
            On PC-width screens each shelf still lays out two abreast. */}
        <nav
          aria-label="World panel shelves"
          className="sticky top-2 z-30 mt-8 flex gap-1.5 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5"
        >
          {(
            [
              ["city", "🏙 City & quests"],
              ["warden", "🛡 Warden & home"],
              ["coin", "🪙 Coin & trade"],
              ["people", "👥 People & power"],
              ["activity", "📜 Activity"],
              ["news", "🗞 News"],
              ["inbox", "✉ Inbox"],
              ["notes", "🗒 Notes"],
              ["systems", "🌆 The wider city"],
              ["records", "📖 Records"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={panelTab === id}
              onClick={() => setPanelTab(id)}
              className={`font-display min-h-10 shrink-0 rounded-lg px-3 py-2 text-[11px] font-bold tracking-widest whitespace-nowrap uppercase ${
                panelTab === id
                  ? "bg-[var(--accent)] text-[#101216]"
                  : "text-[var(--dim)]"
              }`}
            >
              {label}
              {id === "coin" && presentMerchants(run).length > 0 ? " ✦" : ""}
              {id === "inbox" && unreadInbox(run) > 0 ? ` (${unreadInbox(run)})` : ""}
              {id === "activity" && run.chronicle.length > 0 ? ` (${run.chronicle.length})` : ""}
            </button>
          ))}
        </nav>
        <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
          {panelTab === "warden" && (
            <>
          <SubNav
            span
            label="Warden & home sections"
            value={wardenSub}
            onChange={(id) => setWardenSub(id as typeof wardenSub)}
            tabs={[
              ["home", "🏠 Home"],
              ["hearth", "🍲 Table & hearth"],
              ["rest", "🌙 Rest & body"],
              ["skills", `🛡 Skills & path · ${run.skillPoints} pt${run.skillPoints === 1 ? "" : "s"}`],
              ["law", "⚖ Law & the Watch's book"],
            ]}
          />
          {wardenSub === "home" && <LevelPanel run={run} act={panelAct} />}
          {wardenSub === "home" && <Round27HomePanels state={run} act={panelAct} />}
          {wardenSub === "rest" && <SleepPanel state={run} onSleep={doSleep} />}
          <Panel title="🍲 Before you rest — eat" when={wardenSub === "rest"}>
            <p className="text-sm leading-relaxed">
              You do not recover well starving: at the Ravenous and
              Starving bands, sleep's healing is halved. Eat first,
              then rest — the order matters.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!bestFoodId(run)}
                onClick={() => panelAct(quickEat(run))}
                className="font-display min-h-9 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-40"
                aria-label="Quick-eat the best meal in your pack before resting"
              >
                Quick-eat{bestFoodId(run) ? ` · ${itemById(bestFoodId(run)!)?.name}` : " · nothing in the pack"}
              </button>
              <span className="text-xs text-[var(--dim)]">
                Now: {hungerBand(run).name} (hunger {Math.round(run.r15.hunger)}/100)
              </span>
            </div>
          </Panel>
          {wardenSub === "hearth" && <HearthPanel run={run} act={panelAct} actTimed={timedPanelAct} />}
          {wardenSub === "rest" && (
          <DogPanel
            state={run}
            act={(r) => {
              persistRun(r.state);
              setPanelResult({
                title: "🐕 The harbor dog",
                text: r.note,
                changes: [],
                actionLabel: "The harbor dog",
              });
            }}
            actState={(s) => persistRun(s)}
          />
          )}
          {wardenSub === "law" && <LawPanel record={run.record} />}
          <Panel
            when={wardenSub === "skills"}
            title={
              cls
                ? `Your Warden — ${cls.name} · ${run.skillPoints} skill point${run.skillPoints === 1 ? "" : "s"}`
                : "Your Warden — no path chosen"
            }
          >
            {cls ? (
              <div>
                <p className="text-sm leading-relaxed">
                  <strong>{cls.epithet}.</strong> {cls.desc}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                  {cls.backstory}
                </p>
                <p className="font-display mt-4 mb-2 text-[11px] tracking-widest text-[var(--dim)] uppercase">
                  Skill tree — points come from level-ups: 1 for an ordinary deed, 2 when the deed that crossed was hard. Every road now runs 8–10 tiers deep; at the top, some roads fork — one capstone closes the other.
                </p>
                <div className="space-y-4">
                  {[...new Set(cls.skills.map((s) => s.branch))].map((branch) => (
                    <div key={branch}>
                      <p className="font-display text-xs font-semibold tracking-widest uppercase">
                        {branch}
                      </p>
                      <ul className="mt-1.5 space-y-2">
                        {cls.skills
                          .filter((s) => s.branch === branch)
                          .map((skill) => {
                            const unlocked = run.skills.includes(skill.id);
                            const unlockedInBranch = cls.skills.filter(
                              (x) =>
                                x.branch === branch && run.skills.includes(x.id),
                            ).length;
                            const canUnlock =
                              !unlocked &&
                              run.skillPoints > 0 &&
                              unlockedInBranch >= skill.tier - 1;
                            return (
                              <li
                                key={skill.id}
                                className="flex items-start justify-between gap-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                              >
                                <div>
                                  <p className="text-sm font-semibold">
                                    {skill.name}{" "}
                                    <span className="text-xs font-normal text-[var(--dim)]">
                                      · Tier {skill.tier}
                                    </span>
                                  </p>
                                  <p className="text-xs leading-relaxed text-[var(--dim)]">
                                    {skill.desc}
                                  </p>
                                </div>
                                {unlocked ? (
                                  <span className="font-display shrink-0 text-[10px] font-bold tracking-widest text-[var(--good)] uppercase">
                                    Learned
                                  </span>
                                ) : skill.excludes && run.skills.includes(skill.excludes) ? (
                                  <span className="font-display shrink-0 text-[10px] font-bold tracking-widest text-[var(--dim)] uppercase">
                                    Closed — its twin was chosen
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!canUnlock}
                                    onClick={() => unlockSkill(skill.id)}
                                    className="font-display min-h-9 shrink-0 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                                  >
                                    Learn · 1 pt
                                  </button>
                                )}
                              </li>
                            );
                          })}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm leading-relaxed">
                  This Warden came to the seal without a past the harbor can
                  name — no class, no skill tree. Choose the life you lived
                  before the seal, and its strengths become yours.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFreshRun(false);
                    setScreen("class");
                  }}
                  className="font-display mt-3 min-h-11 w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold tracking-widest text-[#101216] uppercase"
                >
                  Choose your path
                </button>
              </div>
            )}

            {/* Combat training, stated plainly */}
            {(() => {
              const combat = combatProfile(run);
              const trained =
                combat.tiers.brawl > 0 || combat.tiers.shot > 0 || combat.tiers.tough > 0;
              if (!trained) return null;
              return (
                <div className="mt-5 border-t border-[var(--border)] pt-4">
                  <p className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
                    In a fight
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed">
                    Close work, your Power counts as <strong>{combat.melee}</strong>
                    {combat.tiers.shot > 0 && (
                      <> · settled by shot, as <strong>{combat.shot}</strong></>
                    )}
                    {combat.guard > 0 && (
                      <> · violence costs you <strong>{Math.round(combat.guard * 100)}% less</strong> Health</>
                    )}
                    .
                    {combat.disarm && " Blades leave hands around you — an assassin's attempt can fail outright."}
                    {combat.firstStrike && " You shoot first: +6 in a duel, and your crew fires first in a heist."}
                    {combat.intimidate && " You are hard to start on: assassins hesitate, duelists lose their nerve, war-hosts think twice."}
                  </p>
                </div>
              );
            })()}

            {/* Allies */}
            <div className="mt-5 border-t border-[var(--border)] pt-4">
              <p className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
                Allies — {run.allies.length} of 2
              </p>
              {run.allies.length >= 1 && (
                <div className="mt-2 rounded-lg border border-[var(--border)] px-3 py-2.5">
                  {run.crewName ? (
                    <>
                      <p className="text-sm">
                        Your crew sails as <strong>{run.crewName}</strong> —{" "}
                        {crewStanding({
                          avgKarma: run.karma,
                          avgReputation: run.reputation,
                          deaths: run.deaths.length,
                          maxHeat: run.heat,
                        }).label}{" "}
                        in the harbor's mouth.
                      </p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                        {crewStanding({
                          avgKarma: run.karma,
                          avgReputation: run.reputation,
                          deaths: run.deaths.length,
                          maxHeat: run.heat,
                        }).text}
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-[13px] leading-relaxed">
                        <span
                          aria-hidden
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border)] text-sm"
                          style={{
                            background: `linear-gradient(135deg, ${run.r12.groupColor} 0 55%, ${run.r12.groupColor2} 55% 100%)`,
                            color: "#f6efdd",
                            textShadow: "0 1px 2px rgba(0,0,0,0.7)",
                          }}
                        >
                          {markById(run.r12.groupMark).glyph}
                        </span>
                        <span className="text-[var(--dim)]">
                          Your colors and the {markById(run.r12.groupMark).name} fly
                          over the base — strike new ones in the Harbor Life
                          panel (colors, mark &amp; motto).
                        </span>
                      </p>
                    </>
                  ) : (
                    <p className="text-sm leading-relaxed">
                      You have a crew now — give it a name, and the harbor
                      will start judging the name by everything you do
                      under it.
                    </p>
                  )}
                  <div className="mt-2 flex gap-2">
                    <input
                      aria-label="Your crew's name"
                      value={crewNameDraft}
                      maxLength={40}
                      onChange={(e) => setCrewNameDraft(e.target.value)}
                      placeholder={run.crewName || "e.g. The Bell Street Irregulars"}
                      className="min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
                    />
                    <button
                      type="button"
                      disabled={!crewNameDraft.trim()}
                      onClick={() => {
                        const name = crewNameDraft.trim().slice(0, 40);
                        if (!name) return;
                        const firstNaming = !run.crewName;
                        let next: GameState = { ...run, crewName: name };
                        if (firstNaming) {
                          const loyalty = { ...next.loyalty };
                          for (const allyId of next.allies) {
                            loyalty[allyId] = Math.min(100, (loyalty[allyId] ?? 50) + 2);
                          }
                          next = { ...next, loyalty };
                          next = addJournal(next, "A name of our own", `We sail as ${name} now. A name is a promise the harbor holds you to — every deed from here cures into it, good or ill, and people will answer the name before they answer my face.`);
                        }
                        persistRun(next);
                        setCrewNameDraft("");
                      }}
                      className="font-display min-h-10 shrink-0 rounded-lg bg-[var(--accent)] px-4 py-2 text-[11px] font-bold tracking-widest text-[#101216] uppercase disabled:opacity-50"
                    >
                      {run.crewName ? "Rename" : "Name the crew"}
                    </button>
                  </div>
                </div>
              )}
              {run.allies.length === 0 ? (
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                  No allies yet. Win someone to real warmth — or break a foe
                  past hatred — and take them into your service from the cast
                  panel below. Allies can be sent out on errands: mercy,
                  smuggling, whispers, guard duty. But an ally keeps two
                  scores: how they feel about you, and whether they still
                  trust serving you. The second one is called Loyalty — and
                  it's the one that can break.
                </p>
              ) : (
                <ul className="mt-2 space-y-3">
                  {run.allies.map((npcId) => {
                    const npc = CAST.find((c) => c.id === npcId);
                    if (!npc) return null;
                    const mission = run.allyMissions.find(
                      (m) => m.npcId === npcId,
                    );
                    const missionDef = mission
                      ? allyMissionById(mission.missionId)
                      : undefined;
                    const loy = run.loyalty[npcId] ?? 50;
                    return (
                      <li
                        key={npcId}
                        className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                      >
                        <p className="text-sm font-semibold">
                          {npc.name}{" "}
                          <span className="text-xs font-normal text-[var(--dim)]">
                            · {relationshipLabel(run.relationships[npcId] ?? 0)}
                            {" · Loyalty "}
                            <span
                              style={{
                                color:
                                  loy < 30
                                    ? "var(--danger)"
                                    : loy < 55
                                      ? "var(--accent)"
                                      : "var(--good)",
                              }}
                            >
                              {loyaltyLabel(loy)} ({Math.round(loy)})
                            </span>
                          </span>
                        </p>
                        {mission ? (
                          <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                            Away: {missionDef?.name ?? "an errand"} — returns
                            in{" "}
                            {Math.max(0, mission.dueDecision - run.decisions)}{" "}
                            decision
                            {mission.dueDecision - run.decisions === 1 ? "" : "s"}.
                            {missionDef && missionDef.risk >= 0.3
                              ? " Dangerous work — the kind people don't always come back from."
                              : ""}
                          </p>
                        ) : (
                          <>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {ALLY_MISSIONS.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  title={m.desc}
                                  onClick={() => sendAlly(npcId, m.id)}
                                  className="font-display min-h-9 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                                >
                                  Send: {m.name}
                                </button>
                              ))}
                            </div>
                            {loy < 60 && (
                              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-2">
                                <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
                                  Win them back:
                                </span>
                                <button
                                  type="button"
                                  disabled={
                                    (run.inventory["gull_feast"] ?? 0) <= 0 &&
                                    run.gold < 12
                                  }
                                  onClick={() => winBackAlly(npcId, "feast")}
                                  className="font-display min-h-9 rounded-lg border border-[var(--good)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                                >
                                  Share a feast · {(run.inventory["gull_feast"] ?? 0) > 0 ? "your platter" : "12 gold"}
                                </button>
                                <button
                                  type="button"
                                  disabled={run.reputation < 30}
                                  onClick={() => winBackAlly(npcId, "honor")}
                                  className="font-display min-h-9 rounded-lg border border-[var(--good)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                                >
                                  Public honor · −3 Reputation
                                </button>
                                <button
                                  type="button"
                                  disabled={run.gold < 15}
                                  onClick={() => winBackAlly(npcId, "gift")}
                                  className="font-display min-h-9 rounded-lg border border-[var(--good)] px-2.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                                >
                                  Gift · 15 gold
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Panel>

          <Panel
            title={`The Watch's book — wanted: ${wantedTier(effectiveHeat(run)).name}${run.heat > 0 ? ` (${Math.round(run.heat)})` : ""}`}
          >
            <p className="text-sm leading-relaxed">
              {run.heat <= 0
                ? "No page, no patrol briefed, no stall-keeper warned. As far as the Watch's book is concerned, the Warden is the law — not a subject of it."
                : run.heat < 25
                  ? "A page exists. Witnessed ruthlessness and open crimes put it there; a quiet day takes some of it back. Nothing with your name on it stays unwritten in Vesskar."
                  : run.heat < 50
                    ? "Patrols have your description and orders to note your movements. Nothing urgent — yet. The book grows with every witnessed crime and cools with every clean dawn."
                    : run.heat < 75
                      ? "You are wanted in earnest: trouble finds you more often, Isolde's briefings lead with your name, and the Watch is one bad night from serving a warrant on the Warden."
                      : "Hunted. Stalls shutter when you approach — the Night Market will not trade with you at all — and a full patrol with a warrant is a matter of when, not if. Cool this down: time, distance, or gold in the right palms."}
            </p>
            <div className="mt-3">
              <Meter
                value={run.heat}
                min={0}
                max={100}
                tone={run.heat >= 50 ? "danger" : run.heat >= 25 ? "accent" : "dim"}
              />
              <p className="mt-1 text-xs text-[var(--dim)]">
                Cools by {heatDecayPerDay(run)} each dawn
                {run.base.level >= 2 ? " (your household muddies the picture)" : ""}.
                Ruthless public acts raise it; so do crimes the harbor can see.
              </p>
            </div>
            {run.heat > 0 && (
              <button
                type="button"
                disabled={!!run.pendingEvent || run.gold < bribeCost(run)}
                onClick={bribeWatch}
                className="font-display mt-3 min-h-11 w-full rounded-lg border border-[var(--danger)] px-4 py-2 text-xs font-bold tracking-widest uppercase disabled:opacity-40"
              >
                Bribe the book thin — {bribeCost(run)} gold · −25 wanted
                {run.gold < bribeCost(run) ? " (not enough gold)" : ""}
              </button>
            )}
            {run.onBail && (
              <div className="mt-3 rounded-lg border border-[var(--accent)] px-3 py-2">
                <p className="text-sm leading-relaxed">
                  <span className="font-semibold">Out on bail.</span> The bond
                  of {run.bail} gold was posted by{" "}
                  {run.bailBy === "self"
                    ? "your own coin"
                    : run.bailBy === "fen"
                      ? "Fenwick Aldo"
                      : run.bailBy === "temple"
                        ? "the Bell Temple"
                        : (CAST.find((c) => c.id === run.bailBy)?.name ?? "an ally")}
                  {run.bailDebt > 0
                    ? ` — you owe ${run.bailDebt} gold for the door it opened.`
                    : "."}{" "}
                  Get taken again and the bond burns; run, and it burns with
                  your name on it.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {run.bailDebt > 0 && (
                    <button
                      type="button"
                      disabled={run.gold < run.bailDebt}
                      onClick={repayBail}
                      className="font-display min-h-9 rounded-lg border border-[var(--good)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      Repay the bail debt — {run.bailDebt} gold
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={skipBail}
                    className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                  >
                    Skip out on the bond
                  </button>
                </div>
              </div>
            )}
          </Panel>

          {wardenSub === "home" && (run.day >= 2 || hasFlag(run, "met_rook")) && (
            <Panel title={`The other climber — ${RIVAL.name}`}>
              <RivalPanel state={run} />
            </Panel>
          )}

          <Panel title={`Home — ${baseLevelDef(run.base.level).name}`} when={wardenSub === "hearth"}>
            <p className="text-sm leading-relaxed">
              {baseLevelDef(run.base.level).desc}
            </p>
            {run.cosmeticId && cosmeticById(run.cosmeticId) && (
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--accent)] italic">
                {cosmeticById(run.cosmeticId)!.homeLine}
              </p>
            )}
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
              Rest here is free and mends {restHealAmount(run)} Health a
              night. Allies under your roof gather here between errands
              {run.base.level >= 1
                ? " — and a household feeds loyalty (+3 when you rest, for allies at home)."
                : "."}{" "}
              Make enough enemies — a hated name, a frozen faction, a high
              wanted level — and the harbor may try your door in the night.
              What's stashed here can be taken. What's built here answers
              back.
            </p>
            {run.allies.length > 0 && (
              <p className="mt-2 text-[13px] leading-relaxed">
                <span className="font-display text-[10px] tracking-widest text-[var(--dim)] uppercase">
                  Under this roof:{" "}
                </span>
                {run.allies
                  .map((a) => {
                    const n = CAST.find((c) => c.id === a);
                    const away = run.allyMissions.some((m) => m.npcId === a);
                    return `${n?.name.split(" ")[0] ?? a}${away ? " (away on an errand)" : ""}`;
                  })
                  .join(" · ")}
              </p>
            )}
            {run.allies.filter(
              (a) =>
                !run.dead.includes(a) &&
                !run.allyMissions.some((m) => m.npcId === a),
            ).length > 0 && (
              <div className="mt-3 border-t border-[var(--border)] pt-3">
                <p className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
                  Talk, while there's quiet
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                  Allies tell you who they are in pieces, at home, off the
                  record. What you say back lands on Loyalty — the meter
                  that decides whether they stay.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {run.allies
                    .filter(
                      (a) =>
                        !run.dead.includes(a) &&
                        !run.allyMissions.some((m) => m.npcId === a),
                    )
                    .map((a) => {
                      const n = CAST.find((c) => c.id === a);
                      const stages = ALLY_TALKS[a] ?? [];
                      const stage = run.talks[a] ?? 0;
                      return (
                        <button
                          key={a}
                          type="button"
                          aria-expanded={talkNpc === a}
                          onClick={() => {
                            setTalkNpc(talkNpc === a ? null : a);
                            setTalkResponse(null);
                          }}
                          className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                        >
                          Talk with {n?.name.split(" ")[0] ?? a}
                          {stage < stages.length
                            ? ` · ${stages.length - stage} untold`
                            : ""}
                        </button>
                      );
                    })}
                </div>
                {talkNpc &&
                  !run.dead.includes(talkNpc) &&
                  (() => {
                    const npc = CAST.find((c) => c.id === talkNpc);
                    const stages = ALLY_TALKS[talkNpc] ?? [];
                    const stage = run.talks[talkNpc] ?? 0;
                    const current = stages[stage];
                    const talkedToday = run.lastTalkDay[talkNpc] === run.day;
                    return (
                      <div className="mt-3 rounded-lg border border-[var(--accent)] bg-[var(--surface-alt)] px-3 py-3">
                        <p className="font-display text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
                          {npc?.name} — at home
                        </p>
                        {talkResponse ? (
                          <>
                            <p className="mt-2 text-[15px] leading-relaxed italic">
                              {talkResponse}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setTalkNpc(null);
                                setTalkResponse(null);
                              }}
                              className="font-display mt-3 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                            >
                              End the conversation
                            </button>
                          </>
                        ) : current ? (
                          <>
                            <p className="mt-2 text-[15px] leading-relaxed">
                              {current.prompt}
                            </p>
                            <div className="mt-3 space-y-2">
                              {current.replies.map((r) => (
                                <button
                                  key={r.label}
                                  type="button"
                                  onClick={() => talkReply(talkNpc, r, stage)}
                                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-left text-sm font-semibold"
                                >
                                  {r.label}
                                </button>
                              ))}
                            </div>
                          </>
                        ) : talkedToday ? (
                          <>
                            <p className="mt-2 text-[15px] leading-relaxed text-[var(--dim)]">
                              You've talked enough for one day — some things
                              keep better unhurried. Tomorrow, if the harbor
                              allows.
                            </p>
                            <button
                              type="button"
                              onClick={() => setTalkNpc(null)}
                              className="font-display mt-3 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                            >
                              Close
                            </button>
                          </>
                        ) : (
                          <>
                            <p className="mt-2 text-[15px] leading-relaxed">
                              The deep water's been sounded between you —
                              what's left is the ordinary gold of quiet
                              company, which spends slower and lasts longer.
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => quietTalk(talkNpc)}
                                className="font-display min-h-9 rounded-lg bg-[var(--good)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase"
                              >
                                Just talk a while · +2 Loyalty
                              </button>
                              <button
                                type="button"
                                onClick={() => setTalkNpc(null)}
                                className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                              >
                                Close
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}
              </div>
            )}
            {run.base.level < 3 &&
              (() => {
                const next = BASE_LEVELS[run.base.level + 1]!;
                return (
                  <div className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
                    <p className="text-sm font-semibold">
                      Next: {next.name}{" "}
                      <span className="text-xs font-normal text-[var(--dim)]">
                        · {next.cost} gold
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                      {next.desc}
                    </p>
                    <button
                      type="button"
                      disabled={run.gold < next.cost}
                      onClick={upgradeBase}
                      className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      Build it — {next.cost} gold
                      {run.gold < next.cost ? " (not enough)" : ""}
                    </button>
                  </div>
                );
              })()}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
                  The stash — safe at home
                </p>
                {Object.keys(run.base.stash).length === 0 ? (
                  <p className="mt-1.5 text-[13px] text-[var(--dim)]">
                    Nothing stored. Stash goods here to keep them off your
                    back — but stashed gear lends you none of its strength
                    until you carry it again.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1.5">
                    {Object.entries(run.base.stash).map(([id, qty]) => (
                      <li
                        key={id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-1.5"
                      >
                        <span className="text-sm">
                          {itemById(id)?.name ?? id} × {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => takeFromStash(id)}
                          className="font-display min-h-8 shrink-0 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase"
                        >
                          Take 1
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="font-display text-[11px] tracking-widest text-[var(--dim)] uppercase">
                  On your back — stash it
                </p>
                {Object.keys(run.inventory).length > 3 && (
                  <>
                    <label className="sr-only" htmlFor="inv-search">
                      Search your pack
                    </label>
                    <input
                      id="inv-search"
                      type="search"
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                      placeholder="Search your pack…"
                      className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-[14px]"
                    />
                  </>
                )}
                {Object.keys(run.inventory).length === 0 ? (
                  <p className="mt-1.5 text-[13px] text-[var(--dim)]">
                    Your pack is empty. The Night Market can fix that.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1.5">
                    {Object.entries(run.inventory)
                      .filter(
                        ([id]) =>
                          invSearch.trim() === "" ||
                          (itemById(id)?.name ?? id)
                            .toLowerCase()
                            .includes(invSearch.trim().toLowerCase()),
                      )
                      .map(([id, qty]) => {
                      const def = itemById(id);
                      return (
                        <li
                          key={id}
                          className="rounded-lg bg-[var(--surface-alt)] px-3 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm">
                              {def?.name ?? id} × {qty}
                            </span>
                            <span className="flex shrink-0 gap-1.5">
                              {def?.use && (
                                <button
                                  type="button"
                                  onClick={() => useItem(id)}
                                  className="font-display min-h-8 rounded-lg bg-[var(--good)] px-2.5 py-1 text-[10px] font-bold tracking-widest text-white uppercase"
                                >
                                  {def.useText ?? "Use"}
                                </button>
                              )}
                              {def?.food && (
                                <button
                                  type="button"
                                  onClick={() => eatItem(id)}
                                  className="font-display min-h-8 rounded-lg bg-[var(--good)] px-2.5 py-1 text-[10px] font-bold tracking-widest text-white uppercase"
                                  aria-label={`Eat ${def.name}`}
                                >
                                  Eat
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => stashItem(id)}
                                className="font-display min-h-8 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase"
                              >
                                Stash 1
                              </button>
                            </span>
                          </div>
                          {def && (
                            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--dim)]">
                              {itemEffectSummary(def)} — carried: its strength
                              is yours. Stashed: it waits, and lends nothing.
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </Panel>

            </>
          )}
          {panelTab === "city" && (
            <>
          <SubNav
            span
            label="City & quests sections"
            value={citySub}
            onChange={(id) => setCitySub(id as typeof citySub)}
            tabs={[
              ["quests", `📜 Quests & tasks · ${Object.values(run.quests).filter((q) => q === "active").length} active`],
              ["boards", "📌 Boards & bounties"],
              ["venues", "🎪 Pits, sales & Bell Day"],
              ["places", "🗺 Places & travel"],
              ["districts", "🏘 Districts & advice"],
              ["danger", `🚨 Wanted & framed · heat ${Math.round(run.heat)}`],
            ]}
          />
          {citySub === "danger" && <WantedPanel run={run} act={panelAct} />}
          {citySub === "danger" && <FramingPanel run={run} act={panelAct} />}
          {citySub === "venues" && <Round27CityPanels state={run} act={panelAct} />}
          {/* Round thirty-four: the senses strip is the News tab's
              city-state report now, and the inbox + rumor mill have
              their own tabs — the City shelf keeps the city's
              business only. */}
          {citySub === "places" && <Round33Panels state={run} act={panelAct} hideInbox hideRumors section="tide" />}
          {citySub === "boards" && <Round33Panels state={run} act={panelAct} hideInbox hideRumors section="boards" />}
          {citySub === "venues" && <Round33Panels state={run} act={panelAct} hideInbox hideRumors section="arena" />}
          {citySub === "places" && <DistrictMapPanel state={run} onTravel={travelTo} />}
          {citySub === "districts" && <AdvisorPanel state={run} />}
          <Panel title={`Vesskar — you are in ${districtById(run.district)?.name ?? "The Dockyards"}`} when={citySub === "districts"}>
            {DISTRICT_IMAGES[run.district] && (
              <img
                loading="lazy"
                decoding="async"
                src={DISTRICT_IMAGES[run.district]}
                alt={`${districtById(run.district)?.name ?? "This district"} — a painted view`}
                className="mb-3 aspect-[16/7] w-full rounded-lg object-cover"
              />
            )}
            <p className="mb-3 text-[13px] leading-relaxed text-[var(--dim)]">
              Six districts, six tempers. Where you stand bends prices and
              dangers; crossing the city takes a phase of the day off the
              clock, and the road sometimes has an opinion about the trip.
              Today the harbor wears {weatherDef(run.weather).name.toLowerCase()}:{" "}
              {weatherDef(run.weather).desc}
            </p>
            <ul className="space-y-2">
              {DISTRICTS.map((d) => {
                const here = run.district === d.id;
                return (
                  <li
                    key={d.id}
                    className={`rounded-lg px-3 py-2 ${
                      here
                        ? "border border-[var(--accent)] bg-[var(--surface-alt)]"
                        : "bg-[var(--surface-alt)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className="text-sm font-semibold">
                        {d.name}
                        {here ? (
                          <span className="font-display ml-2 text-[10px] font-bold tracking-widest text-[var(--accent)] uppercase">
                            You are here
                          </span>
                        ) : (
                          ""
                        )}
                      </p>
                      <p className="text-xs text-[var(--dim)]">{d.priceNote}</p>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                      {d.desc}
                    </p>
                    <p className="mt-1 text-xs text-[var(--dim)]">
                      <span className="font-display text-[10px] tracking-widest uppercase">
                        Faces:{" "}
                      </span>
                      {d.faces
                        .map((f) => {
                          const n = CAST.find((c) => c.id === f);
                          return run.dead.includes(f)
                            ? `${n?.name.split(" ")[0] ?? f} †`
                            : (n?.name.split(" ")[0] ?? f);
                        })
                        .join(" · ")}{" "}
                      — {d.dangerNote}
                    </p>
                    {!here && (
                      <button
                        type="button"
                        disabled={!!run.pendingEvent}
                        onClick={() => travelTo(d.id)}
                        className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                      >
                        Travel to {d.name} — the trip takes a phase
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>

          <div className="lg:col-span-2">
          <Panel title="Quest log — main quest, side quests & tasks" when={citySub === "quests"}>
            <h3 className="font-display text-[11px] font-bold tracking-widest text-[var(--accent)] uppercase">
              ⭐ Main quest
            </h3>
            <div className="mt-2 rounded-lg border border-[var(--accent)] px-3 py-2.5">
              <p className="text-sm font-semibold">{objective.title}</p>
              <p className="mt-1 text-[13px] leading-relaxed">{objective.text}</p>
            </div>
            {(Object.keys(run.r17.shadowMissions).length > 0 ||
              run.r17.registryFound ||
              run.r17.exposed ||
              run.r18.govFallen) && (
              <div className="mt-3">
                <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                  <strong className="text-[var(--text)]">The shadow missions</strong>{" "}
                  — the main road against the secret government. Work them in
                  the Keystone panel; this log keeps your place.
                </p>
                <ul className="mt-2 space-y-2">
                  {SHADOW_MISSIONS.map((m) => {
                    const st = missionState(run, m.id);
                    return (
                      <li
                        key={m.id}
                        className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                      >
                        <p className="text-sm font-semibold">
                          {st === "done" ? "✓ " : ""}
                          {m.title}
                          {st === "done" ? (
                            <span className="text-xs font-normal text-[var(--dim)]">
                              {" "}
                              · done
                            </span>
                          ) : null}
                        </p>
                        {st !== "done" && (
                          <>
                            <p className="mt-0.5 text-[13px] leading-relaxed">{m.brief}</p>
                            <p className="mt-1 text-xs text-[var(--dim)]">
                              <strong>Needs:</strong> {m.needs}
                            </p>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {(run.shadow.clues.length > 0 || run.r17.factsKnown.length > 0) && (
              <p className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-[13px] leading-relaxed">
                <strong>The hidden hand:</strong> you have found{" "}
                {run.shadow.clues.length} of 10 clues and proven{" "}
                {run.r17.factsKnown.length} fact
                {run.r17.factsKnown.length === 1 ? "" : "s"}. Someone is
                moving pieces behind the villain's chair. The Deep Game panel
                holds the hunt — clues, proof, and what they add up to.
              </p>
            )}

            <h3 className="font-display mt-5 text-[11px] font-bold tracking-widest text-[var(--accent)] uppercase">
              Side quests — given by the city's people
            </h3>
            <p className="mb-3 mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
              Take up to as many as you can carry. Track up to{" "}
              {MAX_TRACKED_QUESTS} at once — tracked quests ride on your
              ledger card at the top of the screen, with progress and
              deadlines. A quest with a deadline settles itself if you let
              it lapse, and the city remembers that too.
            </p>
            <label className="sr-only" htmlFor="quest-search">
              Search the quest log
            </label>
            <input
              id="quest-search"
              type="search"
              value={questSearch}
              onChange={(e) => setQuestSearch(e.target.value)}
              placeholder="Search quests — a name, a place, a word…"
              className="mb-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px]"
            />
            <ul className="space-y-3">
              {QUESTS.filter(
                (q) =>
                  questSearch.trim() === "" ||
                  `${q.title} ${q.desc} ${q.objective} ${CAST.find((c) => c.id === q.giver)?.name ?? ""}`
                    .toLowerCase()
                    .includes(questSearch.trim().toLowerCase()),
              ).map((q) => {
                const status = run.quests[q.id];
                const giver = CAST.find((c) => c.id === q.giver);
                if (status === "done") {
                  return (
                    <li
                      key={q.id}
                      className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 opacity-70"
                    >
                      <p className="text-sm font-semibold">
                        ✓ {q.title}{" "}
                        <span className="text-xs font-normal text-[var(--dim)]">
                          · for {giver?.name}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--dim)]">Done — and remembered.</p>
                    </li>
                  );
                }
                if (status === "failed") {
                  return (
                    <li
                      key={q.id}
                      className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 opacity-70"
                    >
                      <p className="text-sm font-semibold">
                        ✕ {q.title}{" "}
                        <span className="text-xs font-normal text-[var(--dim)]">
                          · for {giver?.name}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--dim)]">
                        The deadline passed and the world settled it without
                        you. That, too, is remembered.
                      </p>
                    </li>
                  );
                }
                if (status !== "active" && !q.availableWhen(run)) return null;
                const ready = status === "active" && q.completeWhen(run);
                const dueDay = run.questDue[q.id];
                return (
                  <li
                    key={q.id}
                    className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <p className="text-sm font-semibold">
                      {q.title}{" "}
                      <span className="text-xs font-normal text-[var(--dim)]">
                        · for {giver?.name}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed">{q.desc}</p>
                    <p className="mt-1 text-xs text-[var(--dim)]">
                      <strong>Objective:</strong> {q.objective}
                    </p>
                    <p className="mt-1 text-xs text-[var(--dim)]">
                      <strong>Reward:</strong> {rewardSummary(q.reward)}
                    </p>
                    {status === "active" && (
                      <p className="mt-1 text-xs font-semibold text-[var(--accent)]">
                        Progress: {questProgressLine(run, q)}
                      </p>
                    )}
                    {status === "active" && (
                      <button
                        type="button"
                        aria-pressed={run.trackedQuests.includes(q.id)}
                        onClick={() => toggleTrackedQuest(q.id)}
                        className={`font-display mt-2 min-h-8 rounded-lg px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase ${
                          run.trackedQuests.includes(q.id)
                            ? "bg-[var(--accent)] text-[#101216]"
                            : "border border-[var(--border)]"
                        }`}
                      >
                        {run.trackedQuests.includes(q.id)
                          ? `📌 Tracked (${run.trackedQuests.length} of ${MAX_TRACKED_QUESTS}) — tap to untrack`
                          : "📌 Track on ledger card"}
                      </button>
                    )}
                    {status === "active" && dueDay !== undefined && (
                      <p
                        className="font-display mt-1 text-[10px] font-bold tracking-widest uppercase"
                        style={{
                          color:
                            dueDay - run.day <= 1
                              ? "var(--danger)"
                              : "var(--accent)",
                        }}
                      >
                        ⏳ Due by end of day {dueDay} — {Math.max(0, dueDay - run.day)}{" "}
                        day{dueDay - run.day === 1 ? "" : "s"} left, then the
                        world settles it without you
                      </p>
                    )}
                    {status !== "active" && q.deadlineDays && (
                      <p className="font-display mt-1 text-[10px] tracking-widest text-[var(--dim)] uppercase">
                        ⏳ Once taken: {q.deadlineDays} days before it settles itself
                      </p>
                    )}
                    {status !== "active" ? (
                      <button
                        type="button"
                        onClick={() => acceptQuest(q.id)}
                        className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase"
                      >
                        Take the task
                      </button>
                    ) : ready ? (
                      <button
                        type="button"
                        onClick={() => turnInQuest(q.id)}
                        className="font-display mt-2 min-h-9 rounded-lg bg-[var(--good)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase"
                      >
                        Turn in — claim the reward
                      </button>
                    ) : (
                      <p className="font-display mt-2 text-[10px] tracking-widest text-[var(--dim)] uppercase">
                        In progress
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>

            <h3 className="font-display mt-5 text-[11px] font-bold tracking-widest text-[var(--accent)] uppercase">
              Tasks — jobs people brought to your door
            </h3>
            <p className="mb-3 mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
              Short jobs with a story and a price, offered by the city's
              people as you live your life. Accept, refuse, or settle them in
              the Harbor Tasks panel — how you settle one is remembered as
              clearly as whether you did.
            </p>
            {run.r12.tasks.length === 0 ? (
              <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                No tasks right now. Live your days — people bring work to a
                Warden who is out in the city.
              </p>
            ) : (
              <ul className="space-y-2">
                {run.r12.tasks.map((t) => (
                  <li
                    key={t.id}
                    className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <p className="text-sm font-semibold">
                      {t.title}{" "}
                      <span className="text-xs font-normal text-[var(--dim)]">
                        · from {CAST.find((c) => c.id === t.giver)?.name ?? "a stranger"} ·{" "}
                        {t.stage === "offered" ? "offered — waiting on your answer" : "accepted"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed">{t.story}</p>
                    <p className="mt-1 text-xs text-[var(--dim)]">
                      <strong>Reward:</strong> {t.rewardText} ·{" "}
                      <strong>Due:</strong> by dawn {t.dueDay + 1} (
                      {Math.max(0, t.dueDay + 1 - run.day)} day
                      {t.dueDay + 1 - run.day === 1 ? "" : "s"} left)
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          </div>
            </>
          )}
          {panelTab === "coin" && (
            <>
          <SubNav
            span
            label="Coin & trade sections"
            value={coinSub}
            onChange={(id) => setCoinSub(id as typeof coinSub)}
            tabs={[
              ["market", `🛒 The Night Market · ${run.gold}g${presentMerchants(run).length > 0 ? " · a stranger is in town ✦" : ""}`],
              ["cargo", "📦 Cargo & honest work"],
              ["eel", "🎰 The Gilded Eel"],
              ["craft", "🛠 Craft & chance"],
            ]}
          />
          {coinSub === "eel" && <Round29Panels state={run} act={panelAct} />}
          {coinSub === "craft" && (
          <CraftingPanel
            state={run}
            act={(r) => {
              persistRun(r.state);
              setPanelResult({
                title: "🛠 The bench",
                text: r.note,
                changes: [],
                actionLabel: "Crafting",
              });
            }}
          />
          )}
          <Panel title={`The Night Market — ${run.gold} gold`} when={coinSub === "market"}>
            {run.heat >= 75 ? (
              <p className="mb-3 rounded-lg border border-[var(--danger)] px-3 py-2 text-[13px] leading-relaxed">
                The stalls shutter as you approach — every one, in order,
                like a sentence being unspoken. You're too hot to trade
                with: Kasper won't risk his market for a Warden the Watch
                is hunting. Cool your wanted level down (days, distance, or
                a bribe from the Watch's book panel) and the lanterns will
                light for you again. You can still use what you carry.
              </p>
            ) : marketOpen(run) ? (
              <p className="mb-3 text-[13px] leading-relaxed text-[var(--dim)]">
                Kasper Venn's stalls are lit — it's {phaseName(run).toLowerCase()}{" "}
                in Vesskar. Buy weapons, remedies, and goods; sell what you
                carry. Prices bend for the skilled, the well-ringed, and the
                Guild's friends — and freeze hard for its enemies.{" "}
                {weatherDef(run.weather).marketNote}
              </p>
            ) : (
              <p className="mb-3 rounded-lg border border-[var(--accent)] px-3 py-2 text-[13px] leading-relaxed">
                The Night Market is shuttered — it's {phaseName(run).toLowerCase()}{" "}
                in Vesskar, and Kasper keeps dusk-and-dark hours. The stalls
                open at dusk. You can still use what you already carry.
              </p>
            )}
            <ul className="space-y-2">
              {ITEMS.filter((item) => !item.exclusive && !item.rewardOnly && !item.craftOnly).map((item) => {
                const owned = run.inventory[item.id] ?? 0;
                const price = buyPrice(run, item);
                return (
                  <li
                    key={item.id}
                    className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className="text-sm font-semibold">
                        {item.name}{" "}
                        <span className="text-xs font-normal text-[var(--dim)]">
                          · {item.kind}
                          {owned > 0 ? ` · you carry ${owned}` : ""}
                        </span>
                      </p>
                      <p className="text-sm font-semibold">{price} gold</p>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                      {item.desc}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[var(--accent)]">
                      {itemEffectSummary(item)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={
                          run.heat >= 75 ||
                          !marketOpen(run) ||
                          run.gold < price || (item.gear === true && owned > 0)
                        }
                        onClick={() => buyItem(item.id)}
                        className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                      >
                        {item.gear && owned > 0 ? "Owned" : run.heat >= 75 ? "Refused" : !marketOpen(run) ? "Closed" : "Buy"}
                      </button>
                      {owned > 0 && (
                        <button
                          type="button"
                          disabled={run.heat >= 75 || !marketOpen(run)}
                          onClick={() => sellItem(item.id)}
                          className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                        >
                          Sell · {sellPrice(run, item)} gold
                        </button>
                      )}
                      {owned > 0 && item.use && (
                        <button
                          type="button"
                          onClick={() => useItem(item.id)}
                          className="font-display min-h-9 rounded-lg bg-[var(--good)] px-3 py-1.5 text-[10px] font-bold tracking-widest text-white uppercase"
                        >
                          {item.useText ?? "Use"}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>

          {coinSub === "market" && presentMerchants(run).map((m) => {
            const metBefore = run.flags.includes(`met_merchant_${m.id}`);
            return (
              <Panel key={m.id} title={`✦ A stranger is in town — ${m.name}`}>
                <p className="mb-1 text-[13px] font-semibold text-[var(--accent)]">
                  {m.title}
                </p>
                {(metBefore ? [m.introAgain] : m.intro).map((line, i) => (
                  <p key={i} className="mb-2 text-sm leading-relaxed italic">
                    {line}
                  </p>
                ))}
                <p className="mb-3 text-[13px] leading-relaxed text-[var(--dim)]">
                  What {m.name.split(" ")[0]} sells is sold nowhere else in
                  Vesskar — not at Kasper's stalls, not at any fence's fair
                  price. When they go, the stock goes with them.
                </p>
                <ul className="space-y-2">
                  {m.stock.map((stock) => {
                    const item = itemById(stock.itemId);
                    if (!item) return null;
                    const owned = run.inventory[stock.itemId] ?? 0;
                    return (
                      <li
                        key={stock.itemId}
                        className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <p className="text-sm font-semibold">
                            {item.name}{" "}
                            <span className="text-xs font-normal text-[var(--dim)]">
                              · {item.kind}
                              {owned > 0 ? ` · you carry ${owned}` : ""}
                            </span>
                          </p>
                          <p className="text-sm font-semibold">
                            {merchantCostText(m, stock, run)}
                          </p>
                        </div>
                        <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                          {item.desc}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[var(--accent)]">
                          {itemEffectSummary(item)}
                        </p>
                        <button
                          type="button"
                          disabled={!merchantCanPay(m, stock, run)}
                          onClick={() => buyFromMerchant(m, stock)}
                          className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                        >
                          {item.gear && owned > 0 ? "Owned" : "Trade"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  onClick={() => dismissMerchant(m)}
                  className="font-display mt-3 min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                >
                  Let them go
                </button>
              </Panel>
            );
          })}

          <Panel title="Fen's Cargo Exchange — trade goods" when={coinSub === "cargo"}>
            <p className="mb-3 text-[13px] leading-relaxed text-[var(--dim)]">
              Fenwick Aldo's exchange deals in crates, not curios: buy where a
              good is cheap, haul it where it's dear, and let district,
              faction standing, and the day's prices argue over your margin.
              Today's marked route:{" "}
              <span className="font-semibold text-[var(--text)]">
                {tradeGoodById(routeGoodId(run.day))?.name ?? "—"}
              </span>{" "}
              sells hot in its dear district. You hold{" "}
              {Object.values(run.cargo).reduce((a, b) => a + b, 0)} crate(s)
              {run.tradesMade > 0 ? ` · ${run.tradesMade} trades made` : ""}.
            </p>
            <ul className="space-y-2">
              {TRADE_GOODS.map((good) => {
                const held = run.cargo[good.id] ?? 0;
                const buy = cargoPrice(run, good, "buy");
                const sell = cargoPrice(run, good, "sell");
                return (
                  <li
                    key={good.id}
                    className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className="text-sm font-semibold">
                        {good.name}{" "}
                        <span className="text-xs font-normal text-[var(--dim)]">
                          · cheap in {districtById(good.home)?.name ?? good.home},
                          dear in {districtById(good.rich)?.name ?? good.rich}
                          {held > 0 ? ` · you hold ${held}` : ""}
                        </span>
                      </p>
                      <p className="text-sm font-semibold">
                        {buy} / {sell} gold
                      </p>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                      {good.blurb}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={run.gold < buy}
                        onClick={() => tradeCargo(good.id, "buy", 1)}
                        className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                      >
                        Buy crate · {buy}
                      </button>
                      <button
                        type="button"
                        disabled={held < 1}
                        onClick={() => tradeCargo(good.id, "sell", 1)}
                        className="font-display min-h-9 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase disabled:opacity-40"
                      >
                        Sell crate · {sell}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 mb-1 text-[13px] font-semibold">
              Faction contracts — sell a crate straight to the house that
              wants it
            </p>
            <ul className="space-y-1.5">
              {(Object.keys(FACTION_WANTS) as FactionId[]).map((f) => {
                const want = FACTION_WANTS[f]!;
                const good = tradeGoodById(want.goodId);
                if (!good) return null;
                const held = run.cargo[good.id] ?? 0;
                return (
                  <li
                    key={f}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <p className="text-[13px] leading-relaxed">
                      <span className="font-semibold">{FACTION_NAMES[f]}</span>{" "}
                      wants {good.name} — {factionContractPrice(run, good)} gold
                      + standing{" "}
                      <span className="text-[var(--dim)]">
                        (you hold {held})
                      </span>
                    </p>
                    <button
                      type="button"
                      disabled={held < 1}
                      onClick={() => sellToFaction(f)}
                      className="font-display min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      Sell to {FACTION_NAMES[f]}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel title="Honest coin — work that pays" when={coinSub === "cargo"}>
            <p className="mb-3 text-[13px] leading-relaxed text-[var(--dim)]">
              The harbor pays for labor the way it pays for everything:
              daily, in coin, with opinions attached. Each job takes a phase
              of the day and can be worked once a day. Between wages, cargo
              margins, bounties, and tasks kept, a Warden who works the city
              never has to stay broke in it.
            </p>
            <ul className="space-y-2">
              {WORK_JOBS.map((job) => {
                const worked = run.workDone[job.id] === run.day;
                const blocked = job.requires?.(run) ?? null;
                return (
                  <li
                    key={job.id}
                    className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className="text-sm font-semibold">{job.name}</p>
                      <p className="text-sm font-semibold">{job.pay}</p>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                      {job.where} — {job.detail}
                      {(run.r15.workRep[job.id] ?? 0) > 0 &&
                        ` Standing here: ${Math.round(run.r15.workRep[job.id] ?? 0)}/60${(run.r15.workLevel[job.id] ?? 0) > 0 ? ` — promoted (rung ${run.r15.workLevel[job.id]}: shifts pay +${(run.r15.workLevel[job.id] ?? 0) * 2}g)` : " — promotions at 20 and 45, worth +2g a rung per shift"}.`}
                    </p>
                    {blocked && (
                      <p className="mt-1 text-xs text-[var(--danger)]">{blocked}</p>
                    )}
                    <button
                      type="button"
                      disabled={worked || blocked !== null}
                      onClick={() => doWork(job.id)}
                      className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      {worked ? "Worked today" : "Work it"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel title="⚄ Take a chance" when={coinSub === "craft"}>
            <p className="mb-3 text-[13px] leading-relaxed text-[var(--dim)]">
              Framed plainly, because the harbor respects a gambler who reads
              the frame: these are chances. The outcomes swing from jackpot
              to disaster, your skills and luck bend the odds a little —
              never to certainty — and every result goes in the chronicle
              like any other deed. Once a day, each.
            </p>
            <ul className="space-y-2">
              {GAMBLES.map((g) => {
                const played = run.gamblesDone[g.id] === run.day;
                return (
                  <li
                    key={g.id}
                    className="rounded-lg bg-[var(--surface-alt)] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className="text-sm font-semibold">{g.name}</p>
                      <p className="text-sm font-semibold">{g.stakeText}</p>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                      {g.where} — {g.detail}
                    </p>
                    <button
                      type="button"
                      disabled={played || run.gold < g.stake}
                      onClick={() => playGamble(g.id)}
                      className="font-display mt-2 min-h-9 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                    >
                      {played ? "Played today" : "Take the chance"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>

            </>
          )}
          {panelTab === "people" && (
            <>
          <SubNav
            span
            label="People & power sections"
            value={peopleSub}
            onChange={(id) => setPeopleSub(id as typeof peopleSub)}
            tabs={[
              ["person", "👥 A person, in person"],
              ["arcs", "🧵 Arcs"],
              ["letters", "✉ Letters & apprentice"],
              ["crew", `🏛 Crew & council · ${run.clan.length + run.allies.length} sworn`],
              ["family", "🏠 Family & concerns"],
              ["afterlife", `⚖ Afterlife & the deep game · ${run.deaths.length} dead`],
            ]}
          />
          {peopleSub === "afterlife" && <AfterlifePanel state={run} act={panelAct} />}
          {peopleSub === "person" && <Round27PeoplePanels state={run} act={panelAct} section="person" />}
          {peopleSub === "arcs" && <Round27PeoplePanels state={run} act={panelAct} section="arcs" />}
          {peopleSub === "letters" && <Round27PeoplePanels state={run} act={panelAct} section="letters" />}
          {peopleSub === "letters" && <Round27PeoplePanels state={run} act={panelAct} section="apprentice" />}
          {peopleSub === "crew" && (
          <CouncilPanel
            state={run}
            act={(r) => {
              persistRun(r.state);
              setPanelResult({
                title: "🗳 The council",
                text: r.note,
                changes: [],
                actionLabel: "Council",
              });
            }}
          />
          )}
          {peopleSub === "person" && (
          <OutingsPanel
            state={run}
            act={(r) => {
              persistRun(r.state);
              setPanelResult({
                title: "💐 An evening out",
                text: r.note,
                changes: [],
                actionLabel: "An evening out",
              });
            }}
          />
          )}
          <Panel title={`Crew, rank & war — ${rankOf(run).name}`} when={peopleSub === "crew"}>
            <p className="mb-2 text-sm leading-relaxed">
              The harbor addresses you as{" "}
              <span className="font-semibold">{addressOf(run)}</span>. Rank is
              earned in deeds — tasks kept (+10), wars won (+8), recruits
              sworn (+2) — and spent by betrayal and broken bonds.{" "}
              {nextRank(run)
                ? `Next: ${nextRank(run)!.name} at ${nextRank(run)!.need} (you hold ${run.rankScore}).`
                : "There is no rank above this one. The harbor has run out of titles."}
            </p>
            <ul className="mb-3 space-y-1">
              {RANKS.map((r) => (
                <li
                  key={r.level}
                  className={`rounded-lg px-3 py-1.5 text-[13px] leading-relaxed ${
                    rankOf(run).level === r.level
                      ? "bg-[var(--surface-alt)] font-semibold"
                      : "text-[var(--dim)]"
                  }`}
                >
                  {r.name} — {r.perk}
                </li>
              ))}
            </ul>
            <p className="mb-2 text-[13px] leading-relaxed text-[var(--dim)]">
              Clan sworn:{" "}
              {run.clan.length > 0
                ? run.clan
                    .map((id) => CAST.find((c) => c.id === id)?.name ?? id)
                    .join(", ")
                : "no one yet — recruit from the People page, where every soul's gate is written plain."}{" "}
              Crew strength in a clash: {crewStrength(run)}. Turf held:{" "}
              {run.control.length > 0
                ? run.control
                    .map((d) => districtById(d)?.name ?? d)
                    .join(", ")
                : "none"}{" "}
              · Wars: {run.warsWon} won, {run.warsLost} lost.
            </p>
            <p className="mb-2 text-[13px] font-semibold">
              {run.warDay === run.day
                ? "Your crew has bled today — one war a day is all it can pay for."
                : "Declare war (a phase's work; the house will be ready):"}
            </p>
            <div className="flex flex-wrap gap-2">
              {WAR_TARGETS.map((t) => (
                <button
                  key={t.factionId}
                  type="button"
                  disabled={run.warDay === run.day}
                  onClick={() => declareWar(t.factionId)}
                  className="font-display min-h-9 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase disabled:opacity-40"
                >
                  ⚔ {t.name} — for {t.turfName}
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Hearth & line — family" when={peopleSub === "family"}>
            <FamilyPanel state={run} act={panelAct} actState={persistRun} />
          </Panel>

          <Panel title="Concerns — the Warden, proprietor" when={peopleSub === "family"}>
            <BusinessPanel state={run} act={panelAct} actState={persistRun} />
          </Panel>

          <Panel title="The deep game — road, chair & the quiet man" when={peopleSub === "afterlife"}>
            <DeepGamePanel state={run} act={panelAct} />
          </Panel>
            </>
          )}
          {panelTab === "systems" && (
            <>
          {/* Round thirty-four: the Harbor Press lives on the News
              tab now — this shelf keeps the bank, the undertakings,
              the insurance, the gifts, and the kin. */}
          <SubNav
            span
            label="The wider city sections"
            value={systemsSub}
            onChange={(id) => setSystemsSub(id as typeof systemsSub)}
            tabs={[
              ["bank", "🪙 Bank & coin"],
              ["undertakings", "⚖ Undertakings, schemes & kin"],
              ["care", "🏥 Hospital & base"],
              ["dark", "🗡 Dark work & grudges"],
              ["life", "🌿 Tasks & everyday life"],
              ["campaign", "🏛 Campaign & the shadow"],
              ["wide", "🌆 The wide harbor"],
            ]}
          />
          {systemsSub === "bank" && <Round8Panels state={run} act={panelAct} section="bank" />}
          {systemsSub === "undertakings" && <Round8Panels state={run} act={panelAct} section="undertakings" />}
          {systemsSub === "undertakings" && <Round8Panels state={run} act={panelAct} section="schemes" />}
          {systemsSub === "care" && <Round12Panels state={run} act={panelAct} section="care" />}
          {systemsSub === "dark" && <Round12Panels state={run} act={panelAct} section="dark" />}
          {systemsSub === "life" && <Round12Panels state={run} act={panelAct} section="life" />}
          {systemsSub === "campaign" && (
            <SubNav
              span
              label="Campaign sections"
              value={campaignSub}
              onChange={(id) => setCampaignSub(id as typeof campaignSub)}
              tabs={[
                ["chair", "🪑 Chair & lieutenants"],
                ["quiet", "🤫 The quiet man"],
                ["gov", "🏛 Government & Registry"],
                ["watch", "🚨 Captivity & the Watch"],
                ["after", "🌅 Aftermath & campaign"],
              ]}
            />
          )}
          {systemsSub === "campaign" && campaignSub === "after" && <Round13Panel state={run} act={panelAct} />}
          {systemsSub === "campaign" && <Round14Panels state={run} act={panelAct} group={campaignSub} />}
          {systemsSub === "life" && <Round15Panels state={run} act={panelAct} />}
          {systemsSub === "campaign" && <Round16Panels state={run} act={panelAct} busy={false} group={campaignSub} />}
          {systemsSub === "campaign" && <Round17Panels state={run} act={panelAct} busy={false} group={campaignSub} />}
          {systemsSub === "campaign" && <Round18Panels state={run} act={panelAct} busy={false} group={campaignSub} />}
          {systemsSub === "campaign" && <Round20Panels state={run} act={panelAct} busy={false} group={campaignSub} />}
          {systemsSub === "wide" && (
            <SubNav
              span
              label="Wide harbor sections"
              value={wideSub}
              onChange={(id) => setWideSub(id as typeof wideSub)}
              tabs={[
                ["informants", "👂 Informants & safehouses"],
                ["mentor", "🌱 Mentorship & will"],
                ["ferry", "⛴ Ferryman"],
                ["faces", "🎭 Faces & bargains"],
                ["undertide", "🌊 Undertide & the returned"],
                ["storybook", "📰 Storybook"],
              ]}
            />
          )}
          {systemsSub === "wide" && <Round33PanelsB state={run} act={panelAct} section={wideSub} />}
            </>
          )}
          {panelTab === "records" && (
            <>
          <SubNav
            span
            label="Records sections"
            value={recordsSub}
            onChange={(id) => setRecordsSub(id as typeof recordsSub)}
            tabs={[
              ["reference", `📚 Reference & your card · ${(save?.endingsFound ?? []).length} endings found`],
              ["money", "🧾 Money & the record"],
              ["cast", "🎭 Cast & city"],
              ["story", "📖 Your story, replayed"],
              ["feedback", "✉ Tell the dev"],
            ]}
          />
          {recordsSub === "reference" && (
          <ReferencePanel
            state={run}
            endingsFound={save?.endingsFound ?? []}
          />
          )}
          {recordsSub === "money" && <MoneyPanel state={run} />}
          {recordsSub === "reference" && <WardenCardPanel state={run} />}
          <Panel title="The record of this Warden — run stats" when={recordsSub === "money"}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Decisions made</dt>
                <dd className="font-semibold">{run.decisions}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Days survived</dt>
                <dd className="font-semibold">{run.day}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Gold earned</dt>
                <dd className="font-semibold">{run.stats.goldEarned}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Gold spent</dt>
                <dd className="font-semibold">{run.stats.goldSpent}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">People helped</dt>
                <dd className="font-semibold">{run.stats.helped}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">People harmed</dt>
                <dd className="font-semibold">{run.stats.harmed}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Tasks completed</dt>
                <dd className="font-semibold">
                  {Object.values(run.quests).filter((q) => q === "done").length}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Tasks lost</dt>
                <dd className="font-semibold">
                  {Object.values(run.quests).filter((q) => q === "failed").length}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Betrayals suffered</dt>
                <dd className="font-semibold">{run.stats.betrayals}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--dim)]">Souls on the roll</dt>
                <dd className="font-semibold">{run.deaths.length}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
              Helped and harmed count the sharp turns — the moments a soul's
              regard for you swung hard because of something you did. The
              ending card carries this same record.
            </p>
          </Panel>
          <Panel title="The cast — who remembers what" when={recordsSub === "cast"}>
            <CastPanel state={run} onToggleAlly={toggleAlly} onRetaliate={retaliate} />
          </Panel>
          <Panel title="The city — factions & places" when={recordsSub === "cast"}>
            <CityPanel state={run} />
          </Panel>
          {recordsSub === "story" && <StoryReplayPanel state={run} />}
          {recordsSub === "feedback" && <FeedbackPanel compact />}
            </>
          )}
          {/* Round thirty-four: the four dedicated homes. Activity
              holds ONLY what happened; Notes holds only note-type
              records; News holds the press, the rumors, and the
              city right now; the Inbox holds messages and letters.
              Each is subdivided inside — no shelf is one scroll. */}
          {panelTab === "activity" && (
            <>
              <ActivityPanel state={run} />
            </>
          )}
          {panelTab === "news" && (
            <>
              <SubNav
                span
                label="News sections"
                value={newsSub}
                onChange={(id) => setNewsSub(id as typeof newsSub)}
                tabs={[
                  ["now", "🌆 City right now"],
                  ["press", "📰 Harbor Press"],
                  ["rumors", "🗣 Rumor mill"],
                ]}
              />
              {newsSub === "now" && <SensesPanel state={run} act={panelAct} />}
              {newsSub === "press" && <Round8Panels state={run} act={panelAct} section="press" />}
              {newsSub === "rumors" && <RumorsPanel state={run} />}
            </>
          )}
          {panelTab === "inbox" && (
            <>
              <InboxPanel state={run} act={panelAct} />
            </>
          )}
          {panelTab === "notes" && (
            <>
              <NotesPanel state={run} />
            </>
          )}
        </div>

        {hasFlag(run, "black_coin") && (
          <p className="mt-6 text-center text-xs text-[var(--dim)] italic">
            The black coin is cold in your pocket.
          </p>
        )}
        {saveError && (
          <p className="mt-4 text-sm text-[var(--danger)]" role="alert">
            {saveError}
          </p>
        )}
      </main>
      {panelResult && (
        <PanelResultOverlay panelResult={panelResult} run={run} onClose={() => setPanelResult(null)} />
      )}
      <ToastStack toasts={toasts} />
    </div>
  );
}

// Keeps the just-finished run available to the ending screen after the save
// slot itself has been cleared for the next playthrough.
const lastRunRef: { current: GameState | null } = { current: null };
