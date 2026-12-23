import { AppState, Linking, NativeModules, Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import type * as NotificationsType from 'expo-notifications';

const isExpoGoOnAndroid = Platform.OS === 'android' && isRunningInExpoGo();

let notificationsModule: typeof NotificationsType | null = null;
let channelsReadyPromise: Promise<void> = Promise.resolve();

interface FocalAndroidNativeModule {
  startForegroundTimer?: (
    endAtMs: number,
    stageTitle: string,
    finishTitle: string,
    finishBody: string
  ) => void;
  stopForegroundTimer?: () => void;
}

function getAndroidNativeTimerModule(): FocalAndroidNativeModule | null {
  if (Platform.OS !== 'android' || process.env.NODE_ENV === 'test') {
    return null;
  }
  return (NativeModules.FocalWidgetModule as FocalAndroidNativeModule | undefined) ?? null;
}

if (!isExpoGoOnAndroid) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    notificationsModule = require('expo-notifications') as typeof NotificationsType;

    notificationsModule.setNotificationHandler({
      // While the app is in the foreground the in-app banner and chime already announce completion,
      // so the system alert is suppressed to avoid a doubled banner and overlapping sounds.
      handleNotification: async () => {
        const isForeground = AppState.currentState === 'active';
        return {
          shouldShowBanner: !isForeground,
          shouldShowList: true,
          shouldPlaySound: !isForeground,
          shouldSetBadge: false,
        };
      },
    });

    if (Platform.OS === 'android') {
      const deviceLocale =
        typeof Intl !== 'undefined' && Intl.DateTimeFormat
          ? Intl.DateTimeFormat().resolvedOptions().locale?.toLowerCase()
          : '';
      const isTurkish = Boolean(deviceLocale?.startsWith('tr'));
      const mod = notificationsModule;

      channelsReadyPromise = Promise.all([
        mod.setNotificationChannelAsync('focus-completion', {
          name: isTurkish ? 'Odak Seansları' : 'Focus Sessions',
          description: isTurkish
            ? 'Tamamlanan odak ve mola seansları için bildirimler'
            : 'Notifications for completed focus and break sessions',
          importance: mod.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#0A84FF',
          sound: 'default',
        }),
        mod.setNotificationChannelAsync('focus-ongoing', {
          name: isTurkish ? 'Aktif Odak Durumu' : 'Active Focus Status',
          description: isTurkish
            ? 'Arka planda çalışan odak sayacı durumu'
            : 'Live focus timer status while running in background',
          // DEFAULT importance with null sound keeps the Focal icon visible in the status bar silently
          importance: mod.AndroidImportance.DEFAULT,
          enableVibrate: false,
          sound: null,
          showBadge: false,
        }),
      ])
        .then(() => undefined)
        .catch(() => undefined);
    }
  } catch (error) {
    console.warn('[FOCAL] expo-notifications initialization bypassed:', error);
    notificationsModule = null;
  }
}

export async function getNotificationPermissionStatus(): Promise<boolean> {
  if (!notificationsModule) {
    return false;
  }
  try {
    const current = await notificationsModule.getPermissionsAsync();
    return Boolean(
      current.granted ||
        current.ios?.status === notificationsModule.IosAuthorizationStatus.PROVISIONAL
    );
  } catch {
    return false;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!notificationsModule) {
    return false;
  }

  try {
    const current = await notificationsModule.getPermissionsAsync();
    if (
      current.granted ||
      current.ios?.status === notificationsModule.IosAuthorizationStatus.PROVISIONAL
    ) {
      return true;
    }

    const requested = await notificationsModule.requestPermissionsAsync();
    return Boolean(
      requested.granted ||
        requested.ios?.status === notificationsModule.IosAuthorizationStatus.PROVISIONAL
    );
  } catch {
    return false;
  }
}

export function openNotificationSettings(): void {
  try {
    void Linking.openSettings();
  } catch {
    // Graceful fallback if system settings cannot be opened
  }
}

export function startAndroidForegroundTimer(
  endAtMs: number,
  stageTitle: string,
  finishTitle: string,
  finishBody: string
): boolean {
  try {
    const mod = getAndroidNativeTimerModule();
    if (mod?.startForegroundTimer) {
      mod.startForegroundTimer(endAtMs, stageTitle, finishTitle, finishBody);
      return true;
    }
  } catch {
    // Graceful fallback when running in Expo Go or without native service
  }
  return false;
}

export function stopAndroidForegroundTimer(): void {
  try {
    const mod = getAndroidNativeTimerModule();
    mod?.stopForegroundTimer?.();
  } catch {
    // Graceful fallback
  }
}

export async function scheduleFocusCompletion(
  seconds: number,
  title = 'Odak Seansı Tamamlandı',
  body = 'Derin çalışma turunu başarıyla tamamladın. Kısa bir mola verebilirsin.'
): Promise<string | null> {
  if (seconds <= 0 || !notificationsModule) {
    return null;
  }

  try {
    await channelsReadyPromise;
    const targetDate = new Date(Date.now() + Math.max(1, Math.round(seconds)) * 1000);
    return await notificationsModule.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: notificationsModule.AndroidNotificationPriority.MAX,
      },
      trigger: {
        type: notificationsModule.SchedulableTriggerInputTypes.DATE,
        date: targetDate,
        channelId: 'focus-completion',
      },
    });
  } catch {
    return null;
  }
}

export async function cancelFocusCompletion(identifier: string | null): Promise<void> {
  if (identifier && notificationsModule) {
    try {
      await notificationsModule.cancelScheduledNotificationAsync(identifier);
    } catch {
      // safe fallback
    }
  }
}

const ONGOING_NOTIFICATION_ID = 'focal-active-session';

export async function showOngoingFocusNotification(
  title: string,
  body: string
): Promise<void> {
  // On Android production builds, FocalTimerService owns the live Chronometer notification
  if (getAndroidNativeTimerModule()?.startForegroundTimer) {
    return;
  }
  if (!notificationsModule) {
    return;
  }

  try {
    await channelsReadyPromise;
    await notificationsModule.scheduleNotificationAsync({
      identifier: ONGOING_NOTIFICATION_ID,
      content: {
        title,
        body,
        sticky: Platform.OS === 'android',
        autoDismiss: false,
        sound: false,
        priority: notificationsModule.AndroidNotificationPriority.DEFAULT,
      },
      trigger:
        Platform.OS === 'android'
          ? {
              type: notificationsModule.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: 1,
              repeats: false,
              channelId: 'focus-ongoing',
            }
          : null,
    });
  } catch {
    // Graceful fallback when notification permission is not granted
  }
}

export async function dismissOngoingFocusNotification(
  stopNativeService = false
): Promise<void> {
  if (stopNativeService) {
    stopAndroidForegroundTimer();
  }
  if (!notificationsModule) {
    return;
  }

  try {
    await notificationsModule.cancelScheduledNotificationAsync(ONGOING_NOTIFICATION_ID);
  } catch {
    // safe fallback
  }

  try {
    await notificationsModule.dismissNotificationAsync(ONGOING_NOTIFICATION_ID);
  } catch {
    // safe fallback
  }
}

const DAILY_REMINDER_SLOTS = [9, 14, 20];
const getDailyReminderId = (hour: number) => `focal-daily-${hour}`;

export async function syncDailyFocusReminders(
  enabled: boolean,
  hours: number[],
  title: string,
  body: string
): Promise<void> {
  if (!notificationsModule) {
    return;
  }

  await channelsReadyPromise;

  for (const slot of DAILY_REMINDER_SLOTS) {
    try {
      await notificationsModule.cancelScheduledNotificationAsync(getDailyReminderId(slot));
    } catch {
      // safe fallback
    }
  }

  if (!enabled || hours.length === 0) {
    return;
  }

  for (const hour of hours) {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue;
    try {
      await notificationsModule.scheduleNotificationAsync({
        identifier: getDailyReminderId(hour),
        content: {
          title,
          body,
          sound: 'default',
          priority: notificationsModule.AndroidNotificationPriority.DEFAULT,
        },
        trigger: {
          type: notificationsModule.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute: 0,
          channelId: 'focus-completion',
        },
      });
    } catch {
      // Graceful fallback
    }
  }
}
