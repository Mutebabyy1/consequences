// Per-player settings, kept on this device in localStorage and shared by
// the campaign, Creator Mode, and the shared (multiplayer) worlds. Two
// families, as the harbor keeps them: general settings (how the game
// reads and feels) and game settings (how sharply the world plays).

export type EventFrequency = "calm" | "standard" | "restless";

/** The language of the game's own framing — menus, buttons, system
 *  messages, the Help section in full, and the quick-start lesson.
 *  The authored story itself (scenes, narration, the long tutorial)
 *  is written in the common tongue (English); in-world, folk who
 *  share your Warden's languages will use them, and the sense is
 *  always carried. The Settings page and the Help page both say this
 *  plainly, in the player's own language, so nothing is oversold. */
export type UiLanguage =
  | "en" | "es" | "fr" | "de" | "pt" | "it" | "nl"
  | "pl" | "ru" | "ja" | "ko" | "zh" | "ar" | "hi";

export const UI_LANGUAGES: { id: UiLanguage; name: string }[] = [
  { id: "en", name: "English" },
  { id: "es", name: "Español" },
  { id: "fr", name: "Français" },
  { id: "de", name: "Deutsch" },
  { id: "pt", name: "Português" },
  { id: "it", name: "Italiano" },
  { id: "nl", name: "Nederlands" },
  { id: "pl", name: "Polski" },
  { id: "ru", name: "Русский" },
  { id: "ja", name: "日本語" },
  { id: "ko", name: "한국어" },
  { id: "zh", name: "简体中文" },
  { id: "ar", name: "العربية" },
  { id: "hi", name: "हिन्दी" },
];

const UI_LANGUAGE_IDS = new Set<string>(UI_LANGUAGES.map((l) => l.id));

/** Arabic reads right-to-left; the Help page sets its direction from this. */
export function isRtlLanguage(lang: UiLanguage): boolean {
  return lang === "ar";
}

/** Round twenty-four: text size as steps, not a single switch. The
 *  legacy `largeText` boolean maps onto the "large" step. */
export type TextSize = "normal" | "large" | "xlarge";

export interface GameSettings {
  /** General — reading & display. */
  largeText: boolean;
  textSize: TextSize;
  highContrast: boolean;
  language: UiLanguage;
  /** Accessibility (round twenty-four) — each one wired to a real
   *  behavior in the page, and each one listed in Settings with what
   *  it actually does. */
  reducedMotion: boolean; // no rise/fade animations anywhere
  colorBlind: boolean; // reaction rows carry ▲/▼ shapes and words, not color alone
  bigTargets: boolean; // every tap target grows to a full thumb's height
  instantText: boolean; // story text appears at once, no fade-in
  holdConfirm: boolean; // irreversible buttons must be held, not just tapped
  explainer: boolean; // the plain-words "What's happening" companion
  sound: boolean; // WebAudio harbor ambience + bell motif (round twenty-five)
  soundVolume: number; // 0..1
  /** Game — how the world behaves around you. */
  hints: boolean; // first-time guidance hints in play
  tips: boolean; // contextual tips for lost or stuck players (round twelve)
  toasts: boolean; // consequence toasts ("X will remember this")
  confirm: boolean; // ask before irreversible acts (burn a ledger, delete a creation)
  eventFrequency: EventFrequency; // how often life interrupts
  /** Round thirty-two: how often the road itself speaks up when the
   *  Warden crosses the city — off, rare (about 1 in 6 moves), or
   *  normal (about 1 in 3). Honored in solo play and in shared
   *  worlds alike. */
  travelEncounters: "off" | "rare" | "normal";
}

export const DEFAULT_SETTINGS: GameSettings = {
  largeText: false,
  textSize: "normal",
  highContrast: false,
  language: "en",
  reducedMotion: false,
  colorBlind: false,
  bigTargets: false,
  instantText: false,
  holdConfirm: false,
  explainer: true,
  sound: false,
  soundVolume: 0.6,
  hints: true,
  tips: true,
  toasts: true,
  confirm: true,
  eventFrequency: "standard",
  travelEncounters: "normal",
};

const KEY = "vesskar_settings";

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Record<string, unknown>>;
      const textSize: TextSize =
        p.textSize === "large" || p.textSize === "xlarge"
          ? p.textSize
          : p.largeText === true
            ? "large"
            : "normal";
      return {
        largeText: textSize !== "normal",
        textSize,
        highContrast: p.highContrast === true,
        reducedMotion: p.reducedMotion === true,
        colorBlind: p.colorBlind === true,
        bigTargets: p.bigTargets === true,
        instantText: p.instantText === true,
        holdConfirm: p.holdConfirm === true,
        explainer: p.explainer !== false,
        sound: p.sound === true,
        soundVolume:
          typeof p.soundVolume === "number"
            ? Math.min(1, Math.max(0, p.soundVolume))
            : 0.6,
        language:
          typeof p.language === "string" && UI_LANGUAGE_IDS.has(p.language)
            ? (p.language as UiLanguage)
            : "en",
        hints: p.hints !== false,
        tips: p.tips !== false,
        toasts: p.toasts !== false,
        confirm: p.confirm !== false,
        eventFrequency:
          p.eventFrequency === "calm" || p.eventFrequency === "restless"
            ? p.eventFrequency
            : "standard",
        travelEncounters:
          p.travelEncounters === "off" || p.travelEncounters === "rare"
            ? p.travelEncounters
            : "normal",
      };
    }
  } catch {
    /* private mode etc. — defaults apply */
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(s: GameSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* settings simply won't persist */
  }
}

/** How the event-frequency setting bends the world's appetite for
 *  interrupting the Warden's day. */
export function eventFrequencyFactor(f: EventFrequency): number {
  return f === "calm" ? 0.55 : f === "restless" ? 1.4 : 1;
}

/** The game's framing, in the player's language: the chrome around
 *  the story — title-screen doors, buttons, menus, system labels,
 *  and the settings page's own words. Every key is carried in every
 *  listed language; a key falls back to English only if a string has
 *  not been carried over yet. */
const UI_STRINGS: Record<string, Partial<Record<UiLanguage, string>>> = {
  newGame: {
    es: "Partida nueva", fr: "Nouvelle partie", de: "Neues Spiel", pt: "Novo jogo",
    it: "Nuova partita", nl: "Nieuw spel", pl: "Nowa gra", ru: "Новая игра",
    ja: "新しいゲーム", ko: "새 게임", zh: "新游戏", ar: "لعبة جديدة", hi: "नया खेल",
  },
  continueRun: {
    es: "Continuar la partida", fr: "Continuer la partie", de: "Spiel fortsetzen", pt: "Continuar o jogo",
    it: "Continua la partita", nl: "Spel hervatten", pl: "Kontynuuj grę", ru: "Продолжить игру",
    ja: "ゲームを続ける", ko: "게임 계속하기", zh: "继续游戏", ar: "متابعة اللعبة", hi: "खेल जारी रखें",
  },
  creatorMode: {
    es: "Modo Creador", fr: "Mode Créateur", de: "Schöpfermodus", pt: "Modo Criador",
    it: "Modalità Creatore", nl: "Maakmodus", pl: "Tryb twórcy", ru: "Режим творца",
    ja: "クリエイターモード", ko: "크리에이터 모드", zh: "创作者模式", ar: "وضع المبدع", hi: "निर्माता मोड",
  },
  sharedWorlds: {
    es: "Mundos compartidos", fr: "Mondes partagés", de: "Geteilte Welten", pt: "Mundos partilhados",
    it: "Mondi condivisi", nl: "Gedeelde werelden", pl: "Wspólne światy", ru: "Общие миры",
    ja: "共有ワールド", ko: "공유 월드", zh: "共享世界", ar: "عوالم مشتركة", hi: "साझा दुनिया",
  },
  codex: {
    es: "Códice", fr: "Le Codex", de: "Kodex", pt: "Códice",
    it: "Codice", nl: "De Codex", pl: "Kodeks", ru: "Кодекс",
    ja: "コーデックス", ko: "코덱스", zh: "法典", ar: "المخطوط", hi: "कोडेक्स",
  },
  settings: {
    es: "Ajustes", fr: "Réglages", de: "Einstellungen", pt: "Definições",
    it: "Impostazioni", nl: "Instellingen", pl: "Ustawienia", ru: "Настройки",
    ja: "設定", ko: "설정", zh: "设置", ar: "الإعدادات", hi: "सेटिंग्स",
  },
  people: {
    es: "Gente del puerto", fr: "Gens du port", de: "Leute des Hafens", pt: "Gente do porto",
    it: "Gente del porto", nl: "Mensen van de haven", pl: "Ludzie portu", ru: "Люди гавани",
    ja: "港の人々", ko: "항구 사람들", zh: "港湾居民", ar: "أهل الميناء", hi: "बंदरगाह के लोग",
  },
  back: {
    es: "Volver", fr: "Retour", de: "Zurück", pt: "Voltar",
    it: "Indietro", nl: "Terug", pl: "Wstecz", ru: "Назад",
    ja: "戻る", ko: "뒤로", zh: "返回", ar: "رجوع", hi: "वापस",
  },
  help: {
    es: "Ayuda", fr: "Aide", de: "Hilfe", pt: "Ajuda",
    it: "Aiuto", nl: "Hulp", pl: "Pomoc", ru: "Справка",
    ja: "ヘルプ", ko: "도움말", zh: "帮助", ar: "مساعدة", hi: "मदद",
  },
  honors: {
    es: "Honores", fr: "Honneurs", de: "Ehrungen", pt: "Honras",
    it: "Onori", nl: "Eerbewijzen", pl: "Odznaczenia", ru: "Награды",
    ja: "栄誉", ko: "명예", zh: "荣誉", ar: "الأوسمة", hi: "सम्मान",
  },
  tutorial: {
    es: "Tutorial guiado", fr: "Tutoriel", de: "Einführung", pt: "Tutorial guiado",
    it: "Tutorial guidato", nl: "Uitleg", pl: "Samouczek", ru: "Обучение",
    ja: "チュートリアル", ko: "튜토리얼", zh: "教程", ar: "البرنامج التعليمي", hi: "ट्यूटोरियल",
  },
  language: {
    es: "Idioma de la interfaz", fr: "Langue de l'interface", de: "Sprache der Oberfläche", pt: "Idioma da interface",
    it: "Lingua dell'interfaccia", nl: "Taal van de interface", pl: "Język interfejsu", ru: "Язык интерфейса",
    ja: "表示言語", ko: "인터페이스 언어", zh: "界面语言", ar: "لغة الواجهة", hi: "इंटरफ़ेस भाषा",
  },
  settingsIntro: {
    es: "Se guardan por jugador en este dispositivo y te siguen por cada libro, cada mundo compartido y el Modo Creador.",
    fr: "Conservés par joueur sur cet appareil, ils vous suivent dans chaque registre, chaque monde partagé et le Mode Créateur.",
    de: "Pro Spieler auf diesem Gerät gespeichert — sie folgen dir in jedes Buch, jede geteilte Welt und den Schöpfermodus.",
    pt: "Guardadas por jogador neste dispositivo e seguem-te por cada livro, cada mundo partilhado e o Modo Criador.",
    it: "Salvate per giocatore su questo dispositivo: ti seguono in ogni registro, in ogni mondo condiviso e nella Modalità Creatore.",
    nl: "Per speler bewaard op dit apparaat — ze volgen je in elk grootboek, elke gedeelde wereld en de Maakmodus.",
    pl: "Zapisywane dla każdego gracza na tym urządzeniu — towarzyszą ci w każdej księdze, każdym wspólnym świecie i Trybie twórcy.",
    ru: "Сохраняются для каждого игрока на этом устройстве и следуют за вами в каждую книгу, каждый общий мир и Режим творца.",
    ja: "このデバイスにプレイヤーごとに保存され、すべての台帳、共有ワールド、クリエイターモードに引き継がれます。",
    ko: "이 기기에 플레이어별로 저장되며, 모든 원장, 공유 월드, 크리에이터 모드에서 따라다닙니다.",
    zh: "按玩家保存在此设备上，跟随你进入每一本账簿、每一个共享世界和创作者模式。",
    ar: "تُحفظ لكل لاعب على هذا الجهاز، وترافقك في كل دفتر وكل عالم مشترك ووضع المبدع.",
    hi: "इस डिवाइस पर हर खिलाड़ी के लिए सहेजी जाती हैं, और हर खाते, हर साझा दुनिया और निर्माता मोड में आपके साथ रहती हैं।",
  },
};

const UI_ENGLISH: Record<string, string> = {
  newGame: "New game",
  continueRun: "Continue",
  creatorMode: "Creator Mode",
  sharedWorlds: "Shared worlds",
  codex: "Codex",
  settings: "Settings",
  people: "People",
  back: "Back",
  help: "Help",
  honors: "Honors",
  tutorial: "Tutorial",
  language: "Interface language",
  settingsIntro:
    "Kept per player on this device, and they follow you across every ledger, every shared world, and Creator Mode.",
};

export function uiText(lang: UiLanguage, key: string): string {
  if (lang === "en") return UI_ENGLISH[key] ?? key;
  return UI_STRINGS[key]?.[lang] ?? UI_ENGLISH[key] ?? key;
}

/** Every chrome key the dictionary carries — the audit walks this
 *  list against every language so a missing string cannot hide. */
export const UI_KEYS = Object.keys(UI_ENGLISH);
