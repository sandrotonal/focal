import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PomodoroStage } from './preferencesStorage';

export type TimerState = {
  elapsed: number;
  isRunning: boolean;
  startedAt: number | null;
  scheduledNotificationId: string | null;
  timerMode?: PomodoroStage;
  pomodoroCycle?: number;
};

const STORAGE_KEY = 'focal.timer';
const LEGACY_STORAGE_KEY = 'focus-engine.timer';

const memoryCache = new Map<string, string>();
let initPromise: Promise<TimerState> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function initTimerStorage(): Promise<TimerState> {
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
      return loadTimerState();
    } catch {
      return loadTimerState();
    }
  })();

  return initPromise;
}

// Pre-populate memory cache from AsyncStorage on app launch
void initTimerStorage();

export function loadTimerState(): TimerState {
  const serialized = memoryCache.get(STORAGE_KEY) ?? memoryCache.get(LEGACY_STORAGE_KEY);

  if (!serialized) {
    return {
      elapsed: 0,
      isRunning: false,
      startedAt: null,
      scheduledNotificationId: null,
      timerMode: 'focus',
      pomodoroCycle: 1,
    };
  }

  try {
    const parsed = JSON.parse(serialized) as Partial<TimerState>;
    const safeElapsed =
      typeof parsed.elapsed === 'number' && Number.isFinite(parsed.elapsed)
        ? Math.max(0, Math.floor(parsed.elapsed))
        : 0;
    const safeStartedAt =
      typeof parsed.startedAt === 'number' && Number.isFinite(parsed.startedAt)
        ? parsed.startedAt
        : null;
    const safeCycle =
      typeof parsed.pomodoroCycle === 'number' && Number.isFinite(parsed.pomodoroCycle)
        ? Math.min(4, Math.max(1, Math.round(parsed.pomodoroCycle)))
        : 1;

    return {
      elapsed: safeElapsed,
      isRunning: parsed.isRunning === true,
      startedAt: safeStartedAt,
      scheduledNotificationId:
        typeof parsed.scheduledNotificationId === 'string'
          ? parsed.scheduledNotificationId
          : null,
      timerMode:
        parsed.timerMode === 'shortBreak' || parsed.timerMode === 'longBreak'
          ? parsed.timerMode
          : 'focus',
      pomodoroCycle: safeCycle,
    };
  } catch {
    return {
      elapsed: 0,
      isRunning: false,
      startedAt: null,
      scheduledNotificationId: null,
      timerMode: 'focus',
      pomodoroCycle: 1,
    };
  }
}

export function saveTimerState(state: TimerState): void {
  const serialized = JSON.stringify(state);
  memoryCache.set(STORAGE_KEY, serialized);

  // Atomic serialized write queue prevents rapid start/pause/reset calls from overwriting out of order
  writeQueue = writeQueue
    .then(async () => {
      try {
        await AsyncStorage.setItem(STORAGE_KEY, serialized);
      } catch {
        // Non-fatal storage error
      }
    })
    .catch(() => {});
}
