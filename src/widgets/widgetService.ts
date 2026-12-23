import { Linking, NativeModules, Platform } from 'react-native';
import type { LiveActivity } from 'expo-widgets';

import type { Language, PomodoroStage, ThemeMode } from '../storage/preferencesStorage';
import {
  getFocalLiveActivityFactory,
  getFocalWidget,
  type FocalLiveActivityProps,
  type FocalWidgetProps,
} from './FocalWidgets';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return [hours, minutes, seconds].map((u) => String(u).padStart(2, '0')).join(':');
  }
  return [minutes, seconds].map((u) => String(u).padStart(2, '0')).join(':');
}

export interface WidgetSyncInput {
  todayMinutes: number;
  completedSessions: number;
  sessionMinutes: number;
  isRunning: boolean;
  timerMode: PomodoroStage;
  remainingSeconds: number;
  progress: number;
  language: Language;
  theme?: ThemeMode;
  endAtMs?: number | null;
}

let activeLiveActivity: LiveActivity<FocalLiveActivityProps> | null = null;
let lastActivityUpdateMs = 0;

export function buildWidgetProps(input: WidgetSyncInput): FocalWidgetProps {
  const isTr = input.language === 'tr';
  const stageLabel =
    input.timerMode === 'shortBreak'
      ? isTr ? 'KISA MOLA' : 'SHORT BREAK'
      : input.timerMode === 'longBreak'
        ? isTr ? 'UZUN MOLA' : 'LONG BREAK'
        : isTr ? 'ODAK' : 'FOCUS';

  const ctaLabel = input.isRunning
    ? isTr ? 'Duraklat' : 'Pause'
    : isTr ? 'Başlat' : 'Start';

  return {
    todayMinutes: Math.max(0, Math.round(input.todayMinutes)),
    completedSessions: Math.max(0, Math.round(input.completedSessions)),
    sessionMinutes: Math.max(1, Math.round(input.sessionMinutes)),
    isRunning: input.isRunning,
    stageLabel,
    remainingText: formatClock(input.remainingSeconds),
    ctaLabel,
    theme: input.theme ?? 'dark',
  };
}

export function syncWidgetSnapshot(input: WidgetSyncInput): void {
  if (Platform.OS === 'web' || process.env.NODE_ENV === 'test') {
    return;
  }

  try {
    const props = buildWidgetProps(input);

    if (Platform.OS === 'android') {
      const mod = NativeModules.FocalWidgetModule as
        | {
            updateWidget?: (
              todayText: string,
              remainingText: string,
              stageLabel: string,
              ctaLabel: string,
              theme: string,
              isRunning: boolean,
              endAtMs: number
            ) => void;
          }
        | undefined;
      const unitSuffix = input.language === 'tr' ? 'dk' : 'm';
      const resolvedEndAtMs =
        input.isRunning && typeof input.endAtMs === 'number' && Number.isFinite(input.endAtMs)
          ? input.endAtMs
          : input.isRunning
            ? Date.now() + Math.max(0, input.remainingSeconds) * 1000
            : 0;
      mod?.updateWidget?.(
        `${props.todayMinutes} ${unitSuffix}`,
        props.remainingText,
        props.stageLabel,
        props.ctaLabel,
        props.theme,
        props.isRunning,
        resolvedEndAtMs
      );
      return;
    }

    const widget = getFocalWidget();
    if (!widget) return;
    widget.updateSnapshot(props);
  } catch {
    // Widgets require a native dev/production build; ignore cleanly in Expo Go
  }
}

export function syncLiveActivity(input: WidgetSyncInput): void {
  if (Platform.OS !== 'ios' || process.env.NODE_ENV === 'test') {
    return;
  }

  try {
    const factory = getFocalLiveActivityFactory();
    if (!factory) return;

    if (!input.isRunning) {
      void endLiveActivity();
      return;
    }

    const props: FocalLiveActivityProps = {
      stageLabel: buildWidgetProps(input).stageLabel,
      remainingText: formatClock(input.remainingSeconds),
      isRunning: true,
      progress: Math.min(1, Math.max(0, input.progress)),
    };

    const now = Date.now();
    if (!activeLiveActivity) {
      const existing = factory.getInstances()[0];
      if (existing) {
        activeLiveActivity = existing;
      } else {
        activeLiveActivity = factory.start(props, 'focal://open');
        lastActivityUpdateMs = now;
        return;
      }
    }

    // Throttle Live Activity IPC updates to once every 5s unless freshly started
    if (now - lastActivityUpdateMs >= 5000) {
      lastActivityUpdateMs = now;
      void activeLiveActivity.update(props).catch(() => {});
    }
  } catch {
    // Graceful fallback when ActivityKit is unavailable
  }
}

export async function endLiveActivity(): Promise<void> {
  if (Platform.OS !== 'ios' || process.env.NODE_ENV === 'test') {
    activeLiveActivity = null;
    return;
  }

  try {
    const activity = activeLiveActivity ?? getFocalLiveActivityFactory()?.getInstances()[0] ?? null;
    activeLiveActivity = null;
    lastActivityUpdateMs = 0;
    if (activity) {
      await activity.end('immediate');
    }
  } catch {
    activeLiveActivity = null;
  }
}

function isAuthorizedWidgetToggleUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'focal:') {
      return false;
    }
    const action = (parsed.hostname || parsed.pathname.replace(/^\/+/, '')).toLowerCase();
    return action === 'toggle' || action === 'start';
  } catch {
    return false;
  }
}

export function subscribeToWidgetActions(onToggle: () => void): () => void {
  const cleanups: (() => void)[] = [];

  try {
    const urlSub = Linking.addEventListener('url', ({ url }) => {
      if (isAuthorizedWidgetToggleUrl(url)) {
        onToggle();
      }
    });
    cleanups.push(() => urlSub.remove());

    void Linking.getInitialURL()
      .then((initialUrl) => {
        if (initialUrl && isAuthorizedWidgetToggleUrl(initialUrl)) {
          onToggle();
        }
      })
      .catch(() => {});
  } catch {
    // Safe fallback
  }

  if (Platform.OS !== 'web' && process.env.NODE_ENV !== 'test') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { addUserInteractionListener } = require('expo-widgets') as typeof import('expo-widgets');
      const sub = addUserInteractionListener((event) => {
        if (event.source === 'FocalFocusWidget') {
          onToggle();
        }
      });
      cleanups.push(() => sub.remove());
    } catch {
      // Safe fallback in Expo Go
    }
  }

  return () => {
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch {
        // Safe cleanup
      }
    }
  };
}
