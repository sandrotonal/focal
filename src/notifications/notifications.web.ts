const timers = new Map<string, ReturnType<typeof setTimeout>>();

function getNotificationApi(): typeof Notification | null {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return null;
  }

  return window.Notification;
}

export async function getNotificationPermissionStatus(): Promise<boolean> {
  const notificationApi = getNotificationApi();
  return Boolean(notificationApi && notificationApi.permission === 'granted');
}

export async function requestNotificationPermission() {
  const notificationApi = getNotificationApi();
  if (!notificationApi) {
    return false;
  }

  if (notificationApi.permission === 'granted') {
    return true;
  }

  return (await notificationApi.requestPermission()) === 'granted';
}

export function openNotificationSettings(): void {
  // No-op on web
}

export function startAndroidForegroundTimer(
  _endAtMs: number,
  _stageTitle: string,
  _finishTitle: string,
  _finishBody: string
): boolean {
  return false;
}

export function stopAndroidForegroundTimer(): void {
  // No-op on web
}

export async function scheduleFocusCompletion(
  seconds: number,
  title = 'Odak oturumu tamamlandı',
  body = 'Kısa bir nefes al. Hazırsan yeni bir oturum başlat.'
) {
  const notificationApi = getNotificationApi();
  if (!notificationApi || notificationApi.permission !== 'granted' || seconds <= 0) {
    return null;
  }

  const identifier = `focus-${Date.now()}`;
  const timer = setTimeout(() => {
    new notificationApi(title, {
      body,
    });
    timers.delete(identifier);
  }, seconds * 1000);
  timers.set(identifier, timer);
  return identifier;
}

export async function cancelFocusCompletion(identifier: string | null) {
  if (!identifier) {
    return;
  }

  const timer = timers.get(identifier);
  if (timer) {
    clearTimeout(timer);
    timers.delete(identifier);
  }
}

export async function showOngoingFocusNotification(
  _title: string,
  _body: string
): Promise<void> {
  // No-op on web; browser tab does not use native ongoing notifications
}

export async function dismissOngoingFocusNotification(
  _stopNativeService = false
): Promise<void> {
  // No-op on web
}

export async function syncDailyFocusReminders(
  _enabled: boolean,
  _hours: number[],
  _title: string,
  _body: string
): Promise<void> {
  // No-op on web; browser cannot schedule repeating OS background reminders
}
