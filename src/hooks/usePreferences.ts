import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

import {
  AmbientSoundType,
  DurationUnit,
  FocusPreferences,
  Language,
  SoundAlertTone,
  ThemeMode,
  initPreferences,
  loadPreferences,
  savePreferences,
} from '../storage/preferencesStorage';
import {
  playTickSound,
  previewAmbientSound,
  previewToneSound,
  setSoundEnabled as setSoundEngineEnabled,
} from '../audio/soundEngine';
import {
  getNotificationPermissionStatus,
  openNotificationSettings,
  requestNotificationPermission,
  syncDailyFocusReminders,
} from '../notifications/notifications';
import { translations } from '../i18n/translations';
import { getMondayOfWeek } from '../utils/date';

function getInitialPreferences(): FocusPreferences {
  try {
    return loadPreferences();
  } catch {
    return {
      durationUnit: 'minutes',
      sessionMinutes: 25,
      sessionSeconds: 30,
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
  }
}

export function usePreferences() {
  const [initial] = useState(getInitialPreferences);
  const [isPreferencesLoaded, setIsPreferencesLoaded] = useState(Platform.OS === 'web');
  const [onboardingCompleted, setOnboardingCompleted] = useState(initial.onboardingCompleted);
  const [sessionMinutes, setSessionMinutes] = useState(initial.sessionMinutes ?? 25);
  const [sessionSeconds, setSessionSeconds] = useState(initial.sessionSeconds ?? 30);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>(initial.durationUnit ?? 'minutes');
  const [durationDraft, setDurationDraft] = useState(
    (initial.durationUnit ?? 'minutes') === 'seconds'
      ? String(initial.sessionSeconds ?? 30)
      : String(initial.sessionMinutes ?? 25)
  );
  const [theme, setTheme] = useState<ThemeMode>(initial.theme ?? 'dark');
  const [language, setLanguage] = useState<Language>(initial.language ?? 'tr');
  const [hapticsEnabled, setHapticsEnabled] = useState(initial.hapticsEnabled ?? true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(initial.notificationsEnabled ?? false);
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(initial.dailyReminderEnabled ?? false);
  const [dailyReminderHours, setDailyReminderHours] = useState<number[]>(
    initial.dailyReminderHours ?? [9, 14]
  );
  const [soundEnabled, setSoundEnabled] = useState(initial.soundEnabled ?? true);
  const [completedSessions, setCompletedSessions] = useState(initial.completedSessions ?? 0);
  const [totalFocusMinutes, setTotalFocusMinutes] = useState(initial.totalFocusMinutes ?? 0);
  const [pomodoroEnabled, setPomodoroEnabled] = useState(initial.pomodoroEnabled ?? false);
  const [pomodoroAutoAdvance, setPomodoroAutoAdvance] = useState(initial.pomodoroAutoAdvance ?? false);
  const [pomodoroCycle, setPomodoroCycle] = useState(initial.pomodoroCycle ?? 1);
  const [pomodoroFocusMinutes, setPomodoroFocusMinutesState] = useState(
    initial.pomodoroFocusMinutes ?? 25
  );
  const [pomodoroShortBreakMinutes, setPomodoroShortBreakMinutesState] = useState(
    initial.pomodoroShortBreakMinutes ?? 5
  );
  const [pomodoroLongBreakMinutes, setPomodoroLongBreakMinutesState] = useState(
    initial.pomodoroLongBreakMinutes ?? 15
  );
  const [soundAlertTone, setSoundAlertTone] = useState<SoundAlertTone>(initial.soundAlertTone ?? 'crystal');
  const [ambientSound, setAmbientSound] = useState<AmbientSoundType>(initial.ambientSound ?? 'none');
  const [flipToFocus, setFlipToFocus] = useState<boolean>(initial.flipToFocus ?? false);
  const [keepAwake, setKeepAwake] = useState<boolean>(initial.keepAwake ?? true);
  const [weeklyHistory, setWeeklyHistory] = useState<number[]>(
    initial.weeklyHistory ?? [0, 0, 0, 0, 0, 0, 0]
  );

  const latestPreferencesRef = useRef<FocusPreferences>({
    ...initial,
    sessionMinutes,
    sessionSeconds,
    durationUnit,
    theme,
    language,
    notificationsEnabled,
    dailyReminderEnabled,
    dailyReminderHours,
    hapticsEnabled,
    soundEnabled,
    onboardingCompleted,
    completedSessions,
    totalFocusMinutes,
    pomodoroEnabled,
    pomodoroAutoAdvance,
    pomodoroCycle,
    pomodoroFocusMinutes,
    pomodoroShortBreakMinutes,
    pomodoroLongBreakMinutes,
    soundAlertTone,
    ambientSound,
    flipToFocus,
    keepAwake,
    weeklyHistory,
  });

  // Ensure persistent storage is hydrated on app launch
  useEffect(() => {
    let isMounted = true;
    void initPreferences()
      .then((loaded) => {
        if (!isMounted) return;
        setOnboardingCompleted(loaded.onboardingCompleted);
        setSessionMinutes(loaded.sessionMinutes);
        setSessionSeconds(loaded.sessionSeconds);
        setDurationUnit(loaded.durationUnit);
        setDurationDraft(
          loaded.durationUnit === 'seconds'
            ? String(loaded.sessionSeconds)
            : String(loaded.sessionMinutes)
        );
        setTheme(loaded.theme);
        setLanguage(loaded.language);
        setHapticsEnabled(loaded.hapticsEnabled);
        setNotificationsEnabled(loaded.notificationsEnabled);
        setDailyReminderEnabled(loaded.dailyReminderEnabled ?? false);
        setDailyReminderHours(loaded.dailyReminderHours ?? [9, 14]);
        setSoundEnabled(loaded.soundEnabled);
        setCompletedSessions(loaded.completedSessions);
        setTotalFocusMinutes(loaded.totalFocusMinutes);
        setPomodoroEnabled(loaded.pomodoroEnabled);
        setPomodoroAutoAdvance(loaded.pomodoroAutoAdvance ?? false);
        setPomodoroCycle(loaded.pomodoroCycle);
        setPomodoroFocusMinutesState(loaded.pomodoroFocusMinutes ?? 25);
        setPomodoroShortBreakMinutesState(loaded.pomodoroShortBreakMinutes);
        setPomodoroLongBreakMinutesState(loaded.pomodoroLongBreakMinutes);
        setSoundAlertTone(loaded.soundAlertTone);
        setAmbientSound(loaded.ambientSound ?? 'none');
        setFlipToFocus(loaded.flipToFocus ?? false);
        setKeepAwake(loaded.keepAwake ?? true);

        const currentMonday = getMondayOfWeek();
        const isNewWeek = Boolean(loaded.weeklyHistoryStartDate && loaded.weeklyHistoryStartDate !== currentMonday);
        const resolvedHistory = isNewWeek ? [0, 0, 0, 0, 0, 0, 0] : (loaded.weeklyHistory ?? [0, 0, 0, 0, 0, 0, 0]);
        setWeeklyHistory(resolvedHistory);
        if (isNewWeek || !loaded.weeklyHistoryStartDate) {
          loaded.weeklyHistory = resolvedHistory;
          loaded.weeklyHistoryStartDate = currentMonday;
          savePreferences(loaded);
        }

        latestPreferencesRef.current = loaded;
        setIsPreferencesLoaded(true);
      })
      .catch(() => {
        if (isMounted) {
          setIsPreferencesLoaded(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const saveCurrentPreferences = useCallback((patch: Partial<FocusPreferences>) => {
    try {
      const updated: FocusPreferences = {
        ...latestPreferencesRef.current,
        ...patch,
      };
      latestPreferencesRef.current = updated;
      savePreferences(updated);
    } catch {
      // Graceful local storage fallback
    }
  }, []);

  useEffect(() => {
    setSoundEngineEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (!isPreferencesLoaded) return;
    const copy = translations[language].notifications;
    void syncDailyFocusReminders(
      notificationsEnabled && dailyReminderEnabled,
      dailyReminderHours,
      copy.dailyTitle,
      copy.dailyBody
    );
  }, [dailyReminderEnabled, dailyReminderHours, isPreferencesLoaded, language, notificationsEnabled]);

  const handleChangeDurationUnit = useCallback((unit: DurationUnit) => {
    setDurationUnit(unit);
    setDurationDraft(unit === 'seconds' ? String(sessionSeconds) : String(sessionMinutes));
    setPomodoroEnabled(false);
    saveCurrentPreferences({ durationUnit: unit, pomodoroEnabled: false });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences, sessionMinutes, sessionSeconds]);

  const handleThemeChange = useCallback((nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    saveCurrentPreferences({ theme: nextTheme });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences]);

  const handleToggleLanguage = useCallback(() => {
    const nextLang: Language = language === 'tr' ? 'en' : 'tr';
    setLanguage(nextLang);
    saveCurrentPreferences({ language: nextLang });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, language, saveCurrentPreferences]);

  const handleToggleDailyReminder = useCallback(() => {
    const nextVal = !dailyReminderEnabled;
    setDailyReminderEnabled(nextVal);
    saveCurrentPreferences({ dailyReminderEnabled: nextVal });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [dailyReminderEnabled, hapticsEnabled, saveCurrentPreferences]);

  const handleToggleDailyReminderHour = useCallback((hour: number) => {
    const exists = dailyReminderHours.includes(hour);
    const nextHours = exists
      ? dailyReminderHours.filter((h) => h !== hour)
      : [...dailyReminderHours, hour].sort((a, b) => a - b);
    const safeHours = nextHours.length > 0 ? nextHours : [hour];
    setDailyReminderHours(safeHours);
    saveCurrentPreferences({ dailyReminderHours: safeHours });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [dailyReminderHours, hapticsEnabled, saveCurrentPreferences]);

  const handleToggleHaptics = useCallback(() => {
    const nextHapticsEnabled = !hapticsEnabled;
    setHapticsEnabled(nextHapticsEnabled);
    saveCurrentPreferences({ hapticsEnabled: nextHapticsEnabled });
    if (nextHapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences]);

  const handleToggleSound = useCallback(() => {
    const nextSoundEnabled = !soundEnabled;
    setSoundEnabled(nextSoundEnabled);
    setSoundEngineEnabled(nextSoundEnabled);
    saveCurrentPreferences({ soundEnabled: nextSoundEnabled });
    if (nextSoundEnabled) {
      void playTickSound();
    }
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
  }, [hapticsEnabled, saveCurrentPreferences, soundEnabled]);

  const handleNotificationsToggle = useCallback(async (
    onPermissionGranted?: () => Promise<void>
  ) => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      setDailyReminderEnabled(false);
      saveCurrentPreferences({ notificationsEnabled: false, dailyReminderEnabled: false });
      if (hapticsEnabled) {
        void Haptics.selectionAsync();
      }
      void playTickSound();
      return false;
    }

    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();

    try {
      const granted = await requestNotificationPermission();
      if (granted) {
        setNotificationsEnabled(true);
        saveCurrentPreferences({ notificationsEnabled: true });
        if (onPermissionGranted) {
          await onPermissionGranted();
        }
        return true;
      }
      setNotificationsEnabled(false);
      saveCurrentPreferences({ notificationsEnabled: false });
      if (Platform.OS !== 'web') {
        const copy = translations[language].drawer.sections;
        Alert.alert(copy.permissionDeniedTitle, copy.permissionDeniedBody, [
          { text: copy.cancel, style: 'cancel' },
          { text: copy.openSettings, onPress: () => openNotificationSettings() },
        ]);
      }
      return false;
    } catch {
      setNotificationsEnabled(false);
      saveCurrentPreferences({ notificationsEnabled: false });
      return false;
    }
  }, [hapticsEnabled, language, notificationsEnabled, saveCurrentPreferences]);

  // Reconcile OS-level notification permission revocation when returning to foreground
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && latestPreferencesRef.current.notificationsEnabled) {
        void getNotificationPermissionStatus().then((granted) => {
          if (!granted) {
            setNotificationsEnabled(false);
            setDailyReminderEnabled(false);
            saveCurrentPreferences({ notificationsEnabled: false, dailyReminderEnabled: false });
          }
        });
      }
    });
    return () => sub.remove();
  }, [saveCurrentPreferences]);

  const selectPreset = useCallback((value: number) => {
    setPomodoroEnabled(false);
    if (durationUnit === 'seconds') {
      setSessionSeconds(value);
      setDurationDraft(String(value));
      saveCurrentPreferences({ sessionSeconds: value, pomodoroEnabled: false });
    } else {
      setSessionMinutes(value);
      setDurationDraft(String(value));
      saveCurrentPreferences({ sessionMinutes: value, pomodoroEnabled: false });
    }
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [durationUnit, hapticsEnabled, saveCurrentPreferences]);

  const commitDuration = useCallback(() => {
    const parsed = Number.parseInt(durationDraft, 10);
    if (!Number.isFinite(parsed)) {
      setDurationDraft(durationUnit === 'seconds' ? String(sessionSeconds) : String(sessionMinutes));
      return;
    }

    setPomodoroEnabled(false);
    if (durationUnit === 'seconds') {
      const clamped = Math.min(3600, Math.max(5, parsed));
      setSessionSeconds(clamped);
      setDurationDraft(String(clamped));
      saveCurrentPreferences({ sessionSeconds: clamped, pomodoroEnabled: false });
    } else {
      const clamped = Math.min(180, Math.max(1, parsed));
      setSessionMinutes(clamped);
      setDurationDraft(String(clamped));
      saveCurrentPreferences({ sessionMinutes: clamped, pomodoroEnabled: false });
    }
  }, [durationDraft, durationUnit, saveCurrentPreferences, sessionMinutes, sessionSeconds]);

  const handleDurationDraftChange = useCallback((value: string) => {
    setDurationDraft(value.replace(/[^0-9]/g, ''));
  }, []);

  const completeOnboarding = useCallback((prefs?: Partial<FocusPreferences>) => {
    setOnboardingCompleted(true);
    if (prefs) {
      if (prefs.language) {
        setLanguage(prefs.language);
      }
      if (prefs.sessionMinutes !== undefined) {
        setSessionMinutes(prefs.sessionMinutes);
        setDurationDraft(String(prefs.sessionMinutes));
      }
      if (prefs.ambientSound !== undefined) {
        setAmbientSound(prefs.ambientSound);
      }
      if (prefs.notificationsEnabled !== undefined) {
        setNotificationsEnabled(prefs.notificationsEnabled);
      }
      if (prefs.hapticsEnabled !== undefined) {
        setHapticsEnabled(prefs.hapticsEnabled);
      }
      if (prefs.soundEnabled !== undefined) {
        setSoundEnabled(prefs.soundEnabled);
        setSoundEngineEnabled(prefs.soundEnabled);
      }
      saveCurrentPreferences({ ...prefs, onboardingCompleted: true });
    } else {
      saveCurrentPreferences({ onboardingCompleted: true });
    }
  }, [saveCurrentPreferences]);

  const recordCompletedSession = useCallback((addedMinutes: number) => {
    // Read from the write-through ref so back-to-back completions can never compute from a stale render.
    const nextCompleted = (latestPreferencesRef.current.completedSessions ?? 0) + 1;
    const nextMinutes = (latestPreferencesRef.current.totalFocusMinutes ?? 0) + addedMinutes;

    const currentMonday = getMondayOfWeek();
    const day = new Date().getDay();
    const todayIndex = day === 0 ? 6 : day - 1; // Mon = 0, Sun = 6
    const isNewWeek = Boolean(
      latestPreferencesRef.current.weeklyHistoryStartDate &&
      latestPreferencesRef.current.weeklyHistoryStartDate !== currentMonday
    );
    const currentHistory = isNewWeek
      ? [0, 0, 0, 0, 0, 0, 0]
      : (latestPreferencesRef.current.weeklyHistory ?? [0, 0, 0, 0, 0, 0, 0]);
    const nextWeeklyHistory = [...currentHistory];
    nextWeeklyHistory[todayIndex] = (nextWeeklyHistory[todayIndex] ?? 0) + addedMinutes;

    setCompletedSessions(nextCompleted);
    setTotalFocusMinutes(nextMinutes);
    setWeeklyHistory(nextWeeklyHistory);
    saveCurrentPreferences({
      completedSessions: nextCompleted,
      totalFocusMinutes: nextMinutes,
      weeklyHistory: nextWeeklyHistory,
      weeklyHistoryStartDate: currentMonday,
    });
  }, [saveCurrentPreferences]);

  const handleTogglePomodoro = useCallback(() => {
    const nextPomodoro = !pomodoroEnabled;
    setPomodoroEnabled(nextPomodoro);
    saveCurrentPreferences({ pomodoroEnabled: nextPomodoro });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, pomodoroEnabled, saveCurrentPreferences]);

  const handleSetFocusMode = useCallback((mode: 'standard' | 'pomodoro') => {
    const nextPomodoro = mode === 'pomodoro';
    if (nextPomodoro === pomodoroEnabled) {
      return;
    }
    setPomodoroEnabled(nextPomodoro);
    saveCurrentPreferences({ pomodoroEnabled: nextPomodoro });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, pomodoroEnabled, saveCurrentPreferences]);

  const handleTogglePomodoroAutoAdvance = useCallback(() => {
    const nextVal = !pomodoroAutoAdvance;
    setPomodoroAutoAdvance(nextVal);
    saveCurrentPreferences({ pomodoroAutoAdvance: nextVal });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, pomodoroAutoAdvance, saveCurrentPreferences]);

  const handleSelectSoundTone = useCallback((tone: SoundAlertTone) => {
    setSoundAlertTone(tone);
    saveCurrentPreferences({ soundAlertTone: tone });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    previewToneSound(tone);
  }, [hapticsEnabled, saveCurrentPreferences]);

  const handleSetPomodoroCycle = useCallback((cycle: number) => {
    const clamped = Math.min(4, Math.max(1, Math.round(cycle)));
    setPomodoroCycle(clamped);
    saveCurrentPreferences({ pomodoroCycle: clamped });
  }, [saveCurrentPreferences]);

  const setPomodoroFocusMinutes = useCallback((m: number) => {
    const clamped = Math.max(1, Math.min(180, Math.round(m)));
    setPomodoroFocusMinutesState(clamped);
    saveCurrentPreferences({ pomodoroFocusMinutes: clamped });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences]);

  const setPomodoroShortBreakMinutes = useCallback((m: number) => {
    const clamped = Math.max(1, Math.min(60, Math.round(m)));
    setPomodoroShortBreakMinutesState(clamped);
    saveCurrentPreferences({ pomodoroShortBreakMinutes: clamped });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences]);

  const setPomodoroLongBreakMinutes = useCallback((m: number) => {
    const clamped = Math.max(1, Math.min(120, Math.round(m)));
    setPomodoroLongBreakMinutesState(clamped);
    saveCurrentPreferences({ pomodoroLongBreakMinutes: clamped });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences]);

  const setPomodoroPreset = useCallback((focusM: number, shortM: number, longM: number) => {
    setPomodoroFocusMinutesState(focusM);
    setPomodoroShortBreakMinutesState(shortM);
    setPomodoroLongBreakMinutesState(longM);
    saveCurrentPreferences({
      pomodoroFocusMinutes: focusM,
      pomodoroShortBreakMinutes: shortM,
      pomodoroLongBreakMinutes: longM,
    });
    if (hapticsEnabled) {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences]);

  const handleSelectAmbientSound = useCallback((ambient: AmbientSoundType, isTimerRunning = false) => {
    setAmbientSound(ambient);
    saveCurrentPreferences({ ambientSound: ambient });
    if (hapticsEnabled && Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
    void playTickSound();
    if (!isTimerRunning) {
      void previewAmbientSound(ambient);
    }
  }, [hapticsEnabled, saveCurrentPreferences]);

  const handleToggleFlipToFocus = useCallback(() => {
    const nextVal = !flipToFocus;
    setFlipToFocus(nextVal);
    saveCurrentPreferences({ flipToFocus: nextVal });
    if (hapticsEnabled && Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [flipToFocus, hapticsEnabled, saveCurrentPreferences]);

  const handleToggleKeepAwake = useCallback(() => {
    const nextVal = !keepAwake;
    setKeepAwake(nextVal);
    saveCurrentPreferences({ keepAwake: nextVal });
    if (hapticsEnabled && Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
    void playTickSound();
  }, [hapticsEnabled, keepAwake, saveCurrentPreferences]);

  const resetStatistics = useCallback(() => {
    const emptyWeek = [0, 0, 0, 0, 0, 0, 0];
    const currentMonday = getMondayOfWeek();
    setCompletedSessions(0);
    setTotalFocusMinutes(0);
    setWeeklyHistory(emptyWeek);
    saveCurrentPreferences({
      completedSessions: 0,
      totalFocusMinutes: 0,
      weeklyHistory: emptyWeek,
      weeklyHistoryStartDate: currentMonday,
    });
    if (hapticsEnabled && Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    void playTickSound();
  }, [hapticsEnabled, saveCurrentPreferences]);

  return {
    isPreferencesLoaded,
    onboardingCompleted,
    sessionMinutes,
    sessionSeconds,
    durationUnit,
    durationDraft,
    theme,
    language,
    hapticsEnabled,
    notificationsEnabled,
    dailyReminderEnabled,
    dailyReminderHours,
    soundEnabled,
    completedSessions,
    totalFocusMinutes,
    pomodoroEnabled,
    pomodoroAutoAdvance,
    pomodoroCycle,
    pomodoroFocusMinutes,
    pomodoroShortBreakMinutes,
    pomodoroLongBreakMinutes,
    soundAlertTone,
    ambientSound,
    flipToFocus,
    keepAwake,
    weeklyHistory,
    handleChangeDurationUnit,
    handleThemeChange,
    handleToggleLanguage,
    handleToggleHaptics,
    handleToggleSound,
    handleNotificationsToggle,
    handleToggleDailyReminder,
    handleToggleDailyReminderHour,
    handleTogglePomodoro,
    handleSetFocusMode,
    handleTogglePomodoroAutoAdvance,
    handleSelectSoundTone,
    handleSelectAmbientSound,
    handleToggleFlipToFocus,
    handleToggleKeepAwake,
    resetStatistics,
    setPomodoroCycle: handleSetPomodoroCycle,
    setPomodoroFocusMinutes,
    setPomodoroShortBreakMinutes,
    setPomodoroLongBreakMinutes,
    setPomodoroPreset,
    selectPreset,
    commitDuration,
    handleDurationDraftChange,
    completeOnboarding,
    recordCompletedSession,
  };
}
