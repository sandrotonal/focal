import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'dark' | 'light';
export type Language = 'tr' | 'en';
export type DurationUnit = 'minutes' | 'seconds';
export type SoundAlertTone = 'crystal' | 'aurora' | 'clarity' | 'tibetan' | 'mechanical';
export type AmbientSoundType = 'none' | 'brown' | 'rain' | 'storm' | 'ocean';
export type PomodoroStage = 'focus' | 'shortBreak' | 'longBreak';


export type FocusPreferences = {
  sessionMinutes: number;
  sessionSeconds: number;
  durationUnit: DurationUnit;
  theme: ThemeMode;
  language: Language;
  notificationsEnabled: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderHours: number[];
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  onboardingCompleted: boolean;
  completedSessions: number;
  totalFocusMinutes: number;
  pomodoroEnabled: boolean;
  pomodoroAutoAdvance: boolean;
  pomodoroCycle: number;
  pomodoroFocusMinutes: number;
  pomodoroShortBreakMinutes: number;
  pomodoroLongBreakMinutes: number;
  soundAlertTone: SoundAlertTone;
  ambientSound: AmbientSoundType;
  flipToFocus: boolean;
  keepAwake: boolean;
  weeklyHistory: number[];
  weeklyHistoryStartDate?: string;
};

const STORAGE_KEY = 'focal.preferences';
const LEGACY_STORAGE_KEY = 'focus-engine.preferences';

const defaults: FocusPreferences = {
  sessionMinutes: 25,
  sessionSeconds: 30,
  durationUnit: 'minutes',
  theme: 'dark',
  language: 'tr',
  notificationsEnabled: false,
  dailyReminderEnabled: false,
  dailyReminderHours: [9, 14],
  hapticsEnabled: true,
  soundEnabled: true,
  onboardingCompleted: false,
  completedSessions: 0,
  totalFocusMinutes: 0,
  pomodoroEnabled: false,
  pomodoroAutoAdvance: false,
  pomodoroCycle: 1,
  pomodoroFocusMinutes: 25,
  pomodoroShortBreakMinutes: 5,
  pomodoroLongBreakMinutes: 15,
  soundAlertTone: 'crystal',
  ambientSound: 'none',
  flipToFocus: false,
  keepAwake: true,
  weeklyHistory: [0, 0, 0, 0, 0, 0, 0],
};

const memoryCache = new Map<string, string>();
let initPromise: Promise<FocusPreferences> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function cloneDefaults(): FocusPreferences {
  return {
    ...defaults,
    dailyReminderHours: [...defaults.dailyReminderHours],
    weeklyHistory: [...defaults.weeklyHistory],
  };
}

function parseAndValidatePreferences(serialized: string | null | undefined): FocusPreferences {
  if (!serialized) {
    return cloneDefaults();
  }

  try {
    const parsed = JSON.parse(serialized) as Partial<FocusPreferences>;
    const isFiniteNum = (v: unknown): v is number =>
      typeof v === 'number' && Number.isFinite(v);
    const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

    return {
      sessionMinutes: isFiniteNum(parsed.sessionMinutes)
        ? Math.min(180, Math.max(1, Math.round(parsed.sessionMinutes)))
        : defaults.sessionMinutes,
      sessionSeconds: isFiniteNum(parsed.sessionSeconds)
        ? Math.min(3600, Math.max(5, Math.round(parsed.sessionSeconds)))
        : defaults.sessionSeconds,
      durationUnit: parsed.durationUnit === 'seconds' ? 'seconds' : 'minutes',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      language: parsed.language === 'en' ? 'en' : 'tr',
      notificationsEnabled: parsed.notificationsEnabled === true,
      dailyReminderEnabled: parsed.dailyReminderEnabled === true,
      dailyReminderHours: Array.isArray(parsed.dailyReminderHours)
        ? parsed.dailyReminderHours
            .filter((h): h is number => typeof h === 'number' && Number.isInteger(h) && h >= 0 && h <= 23)
            .slice(0, 6)
        : defaults.dailyReminderHours,
      hapticsEnabled: parsed.hapticsEnabled !== false,
      soundEnabled: parsed.soundEnabled !== false,
      onboardingCompleted: parsed.onboardingCompleted === true,
      completedSessions: isFiniteNum(parsed.completedSessions)
        ? Math.max(0, Math.round(parsed.completedSessions))
        : 0,
      totalFocusMinutes: isFiniteNum(parsed.totalFocusMinutes)
        ? Math.max(0, Math.round(parsed.totalFocusMinutes))
        : 0,
      pomodoroEnabled: parsed.pomodoroEnabled === true,
      pomodoroAutoAdvance: parsed.pomodoroAutoAdvance === true,
      pomodoroCycle: isFiniteNum(parsed.pomodoroCycle)
        ? Math.min(4, Math.max(1, Math.round(parsed.pomodoroCycle)))
        : 1,
      pomodoroFocusMinutes: isFiniteNum(parsed.pomodoroFocusMinutes)
        ? Math.min(180, Math.max(1, Math.round(parsed.pomodoroFocusMinutes)))
        : isFiniteNum(parsed.sessionMinutes)
          ? Math.min(180, Math.max(1, Math.round(parsed.sessionMinutes)))
          : 25,
      pomodoroShortBreakMinutes: isFiniteNum(parsed.pomodoroShortBreakMinutes)
        ? Math.min(60, Math.max(1, Math.round(parsed.pomodoroShortBreakMinutes)))
        : 5,
      pomodoroLongBreakMinutes: isFiniteNum(parsed.pomodoroLongBreakMinutes)
        ? Math.min(120, Math.max(1, Math.round(parsed.pomodoroLongBreakMinutes)))
        : 15,
      soundAlertTone:
        parsed.soundAlertTone === 'crystal' ||
        parsed.soundAlertTone === 'aurora' ||
        parsed.soundAlertTone === 'clarity' ||
        parsed.soundAlertTone === 'tibetan' ||
        parsed.soundAlertTone === 'mechanical'
          ? parsed.soundAlertTone
          : defaults.soundAlertTone,
      ambientSound:
        parsed.ambientSound === 'brown' ||
        parsed.ambientSound === 'rain' ||
        parsed.ambientSound === 'storm' ||
        parsed.ambientSound === 'ocean'
          ? parsed.ambientSound
          : 'none',

      flipToFocus: parsed.flipToFocus === true,
      keepAwake: parsed.keepAwake !== false,
      weeklyHistory:
        Array.isArray(parsed.weeklyHistory) && parsed.weeklyHistory.length === 7
          ? parsed.weeklyHistory.map((val) =>
              typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0
            )
          : [0, 0, 0, 0, 0, 0, 0],
      weeklyHistoryStartDate:
        typeof parsed.weeklyHistoryStartDate === 'string' && ISO_DATE_RE.test(parsed.weeklyHistoryStartDate)
          ? parsed.weeklyHistoryStartDate
          : undefined,
    };
  } catch {
    return cloneDefaults();
  }
}

export function initPreferences(): Promise<FocusPreferences> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      const stores = await AsyncStorage.multiGet([STORAGE_KEY, LEGACY_STORAGE_KEY]);
      stores.forEach(([key, value]) => {
        if (value) {
          memoryCache.set(key, value);
        }
      });
      const serialized = memoryCache.get(STORAGE_KEY) ?? memoryCache.get(LEGACY_STORAGE_KEY);
      return parseAndValidatePreferences(serialized);
    } catch {
      return defaults;
    }
  })();

  return initPromise;
}

// Kick off early load in background
void initPreferences();

export function loadPreferences(): FocusPreferences {
  const serialized = memoryCache.get(STORAGE_KEY) ?? memoryCache.get(LEGACY_STORAGE_KEY);
  return parseAndValidatePreferences(serialized);
}

export function savePreferences(preferences: FocusPreferences): void {
  const serialized = JSON.stringify(preferences);
  memoryCache.set(STORAGE_KEY, serialized);

  // Serialize persistent async writes to prevent concurrent write tear
  writeQueue = writeQueue
    .then(async () => {
      await AsyncStorage.setItem(STORAGE_KEY, serialized);
    })
    .catch(() => {});
}
