export type Language = 'tr' | 'en';

export interface TranslationSchema {
  common: {
    appName: string;
    minuteShort: string;
    secondShort: string;
    minutes: string;
    seconds: string;
    continue: string;
    start: string;
    skip: string;
    ready: string;
    active: string;
    inactive: string;
    silent: string;
  };
  drawer: {
    title: string;
    menu: {
      focusRhythm: string;
      soundHaptics: string;
      appearanceLanguage: string;
      activity: string;
    };
    sections: {
      focusDuration: string;
      focusSubtitle: string;
      customDuration: string;
      customPlaceholder: string;
      unitMinutes: string;
      unitSeconds: string;
      save: string;
      darkMode: string;
      lightMode: string;
      darkSubtitle: string;
      lightSubtitle: string;
      notificationsTitle: string;
      notificationsSubtitle: string;
      dailyReminderTitle: string;
      dailyReminderTimes: string;
      hapticsTitle: string;
      hapticsSubtitle: string;
      flipToFocusTitle: string;
      flipToFocusSubtitle: string;
      soundTitle: string;
      soundSubtitle: string;
      pomodoroTitle: string;
      pomodoroSubtitle: string;
      modeStandard: string;
      modePomodoro: string;
      autoAdvanceTitle: string;
      autoAdvanceSubtitle: string;
      soundAlertTone: string;
      soundAlertToneSubtitle: string;
      soundTones: {
        crystal: string;
        aurora: string;
        clarity: string;
        tibetan: string;
        mechanical: string;
      };
      soundToneSubtitles: {
        crystal: string;
        aurora: string;
        clarity: string;
        tibetan: string;
        mechanical: string;
      };
      ambientSoundTitle: string;
      ambientSoundSubtitle: string;
      ambientSounds: {
        none: string;
        brown: string;
        rain: string;
        storm: string;
        ocean: string;
      };
      ambientSoundSubtitles: {
        none: string;
        brown: string;
        rain: string;
        storm: string;
        ocean: string;
      };

      pomodoroPlan: {
        title: string;
        focusLabel: string;
        shortBreakLabel: string;
        longBreakLabel: string;
        cycleExplanation: (cycles: number, longBreakMinutes: number) => string;
        presetsTitle: string;
        presetStandard: string;
        presetDeep: string;
        presetSprint: string;
        shortBreakSelect: string;
        longBreakSelect: string;
      };
      languageTitle: string;
      languageSubtitle: string;
      keepAwakeTitle: string;
      keepAwakeSubtitle: string;
      resetStats: string;
      resetStatsConfirmTitle: string;
      resetStatsConfirmBody: string;
      cancel: string;
      confirm: string;
      permissionDeniedTitle: string;
      permissionDeniedBody: string;
      openSettings: string;
    };
    stats: {
      sessions: string;
      minutes: string;
    };
    aria: {
      themeSwitch: string;
      notificationsSwitch: string;
      dailyReminderSwitch: string;
      hapticsSwitch: string;
      flipToFocusSwitch: string;
      soundSwitch: string;
      pomodoroSwitch: string;
      pomodoroAutoAdvanceSwitch: string;
      soundToneSelect: string;
      languageSwitch: string;
    };
  };
  mainTimer: {
    focus: string;
    stageFocus: string;
    stageShortBreak: string;
    stageLongBreak: string;
    cycleBadge: (cycle: number, max?: number) => string;
    tapToToggle: string;
    skipBreak: string;
    sessionCompleted: string;
    sessionCompletedDesc: string;
    resetBadge: string;
    newSession: string;
    startBreak: string;
    tapToPauseBreak: string;
    tapToStartBreak: string;
    now: string;
    dismiss: string;
    ariaStart: string;
    ariaPause: string;
    ariaSkipBreak: string;
    ariaMenuOpen: string;
    ariaMenuClose: string;
    ariaNewSession: string;
    ariaReset: string;
    ariaHint: string;
  };
  onboarding: {
    skip: string;
    notNow: string;
    skipForNow: string;
    continue: string;
    start: string;
    allowNotifications: string;
    editorial: {
      nextAria: string;
      startAria: string;
      slides: [
        { headlineLines: [string, ...string[]]; manifesto: string },
        { headlineLines: [string, ...string[]]; manifesto: string },
        { headlineLines: [string, ...string[]]; manifesto: string },
      ];
    };
    slide1: {
      title: string;
      body: string;
    };
    slide2: {
      title: string;
      body: string;
      recommended: string;
      pomodoro: { label: string; subtitle: string };
      deepWork: { label: string; subtitle: string };
      flowState: { label: string; subtitle: string };
      ultraSprint: { label: string; subtitle: string };
    };
    slide3: {
      title: string;
      body: string;
      buttonEnable: string;
      enabledBadge: string;
      loading: string;
      benefit: string;
    };
    slide4: {
      title: string;
      body: string;
      summaryTitle: string;
      dailyCadence: string;
      sessionLabel: string;
      dailyGoalLabel: string;
      notifications: string;
      haptics: string;
      sound: string;
      statusActive: string;
      statusInactive: string;
      statusOn: string;
      statusOff: string;
    };
  };
  notifications: {
    title: string;
    body: string;
    breakTitle: string;
    breakBody: string;
    pomodoroShortBreakTitle: string;
    pomodoroShortBreakBody: string;
    pomodoroShortBreakBodyDynamic: (minutes: number) => string;
    pomodoroLongBreakTitle: string;
    pomodoroLongBreakBody: string;
    pomodoroLongBreakBodyDynamic: (minutes: number) => string;
    dailyTitle: string;
    dailyBody: string;
  };
}

export const translations: Record<Language, TranslationSchema> = {
  tr: {
    common: {
      appName: 'FOCAL',
      minuteShort: 'dk',
      secondShort: 'sn',
      minutes: 'Dakika',
      seconds: 'Saniye',
      continue: 'DEVAM ET',
      start: 'ODAKLANMAYA BAŞLA',
      skip: 'ATLA',
      ready: 'HAZIR',
      active: 'AÇIK',
      inactive: 'KAPALI',
      silent: 'SESSİZ',
    },
    drawer: {
      title: 'FOCAL',
      menu: {
        focusRhythm: 'Odak & Ritim',
        soundHaptics: 'Ses & Haptik',
        appearanceLanguage: 'Görünüm & Dil',
        activity: 'İstatistik',
      },
      sections: {
        focusDuration: 'Seans Süresi',
        focusSubtitle: 'Seçilen blok uzunluğu',
        customDuration: 'Özel Süre Belirle',
        customPlaceholder: 'Örn: 25',
        unitMinutes: 'Dakika',
        unitSeconds: 'Saniye',
        save: 'KAYDET',
        darkMode: 'Karanlık Mod',
        lightMode: 'Aydınlık Mod',
        darkSubtitle: 'OLED saf siyah arayüz',
        lightSubtitle: 'Yüksek kontrastlı aydınlık arayüz',
        notificationsTitle: 'Bitiş Bildirimi',
        notificationsSubtitle: 'Seans tamamlandığında sistem uyarısı',
        dailyReminderTitle: 'Günlük Hatırlatıcı',
        dailyReminderTimes: 'Hatırlatma Saatleri',
        hapticsTitle: 'Haptik Titreşim',
        hapticsSubtitle: 'Dokunsal fiziksel geri bildirim',
        flipToFocusTitle: 'Ters Çevir ve Başlat',
        flipToFocusSubtitle: 'Yüzüstü algılandığında sayacı başlatır',
        soundTitle: 'Akustik Efektler',
        soundSubtitle: 'Sistem ve odak tonları',
        pomodoroTitle: 'Pomodoro Ritmi',
        pomodoroSubtitle: '25 dk odak · 5 dk mola · 4 döngü',
        modeStandard: 'Serbest Odak',
        modePomodoro: 'Pomodoro',
        autoAdvanceTitle: 'Otomatik Geçiş',
        autoAdvanceSubtitle: 'Faz bitince sonraki otomatik başlar',
        soundAlertTone: 'Bitiş Tonu',
        soundAlertToneSubtitle: 'Rezonans karakteri',
        soundTones: {
          crystal: 'Kristal',
          aurora: 'Aurora',
          clarity: 'Berrak',
          tibetan: 'Zen',
          mechanical: 'Mekanik',
        },
        soundToneSubtitles: {
          crystal: 'Kristal tınısı',
          aurora: 'Eterik armoni',
          clarity: 'Ahşap akoru',
          tibetan: 'Meditasyon kasesi',
          mechanical: 'Mekanik darbe',
        },
        ambientSoundTitle: 'Odak Ambiyansı',
        ambientSoundSubtitle: 'Arka plan sesi',
        ambientSounds: {
          none: 'Kapalı',
          brown: 'Kahverengi Gürültü',
          rain: 'Yağmur',
          storm: 'Fırtına',
          ocean: 'Okyanus',
        },
        ambientSoundSubtitles: {
          none: 'Sessiz',
          brown: 'Derin frekans',
          rain: 'Doğal yağmur dokusu',
          storm: 'Gök gürültüsü ve sağanak',
          ocean: 'Dalgalar ve kıyı esintisi',
        },

        pomodoroPlan: {
          title: 'RİTİM PLANI',
          focusLabel: 'ODAK',
          shortBreakLabel: 'KISA MOLA',
          longBreakLabel: 'UZUN MOLA',
          cycleExplanation: (cycles: number, longBreakMinutes: number) =>
            `${cycles} odak seansı sonrası ${longBreakMinutes} dk uzun mola verilir`,
          presetsTitle: 'Hazır Ritimler',
          presetStandard: 'Standart',
          presetDeep: 'Derin',
          presetSprint: 'Sprint',
          shortBreakSelect: 'Kısa Mola',
          longBreakSelect: 'Uzun Mola',
        },
        languageTitle: 'Arayüz Dili',
        languageSubtitle: 'Türkçe (TR) / English (EN)',
        keepAwakeTitle: 'Ekranı Açık Tut',
        keepAwakeSubtitle: 'Odak sırasında ekran kapanmasın',
        resetStats: 'İstatistikleri Sıfırla',
        resetStatsConfirmTitle: 'İstatistikler Sıfırlansın mı?',
        resetStatsConfirmBody: 'Tamamlanan oturum ve haftalık odak verilerin silinecek.',
        cancel: 'Vazgeç',
        confirm: 'Sıfırla',
        permissionDeniedTitle: 'Bildirim İzni Kapalı',
        permissionDeniedBody: 'Seans bitiş uyarıları için Sistem Ayarları üzerinden Focal bildirimlerine izin ver.',
        openSettings: 'Ayarları Aç',
      },
      stats: {
        sessions: 'OTURUM',
        minutes: 'DAKİKA',
      },
      aria: {
        themeSwitch: 'Karanlık tema anahtarı',
        notificationsSwitch: 'Bitiş bildirimi anahtarı',
        dailyReminderSwitch: 'Günlük hatırlatıcı anahtarı',
        hapticsSwitch: 'Haptik titreşim anahtarı',
        flipToFocusSwitch: 'Ters çevir ve odaklan anahtarı',
        soundSwitch: 'Akustik ses efektleri anahtarı',
        pomodoroSwitch: 'Pomodoro ritmi anahtarı',
        pomodoroAutoAdvanceSwitch: 'Otomatik geçiş anahtarı',
        soundToneSelect: 'Uyarı tonu seçimi',
        languageSwitch: 'Arayüz dili değiştirme anahtarı',
      },
    },
    mainTimer: {
      focus: 'Odak',
      stageFocus: 'ODAK',
      stageShortBreak: 'KISA MOLA',
      stageLongBreak: 'UZUN MOLA',
      cycleBadge: (cycle: number, max: number = 4) => `DÖNGÜ ${cycle}/${max}`,
      tapToToggle: 'Dokunarak başlat / durdur',
      skipBreak: 'Molayı Geç',
      sessionCompleted: 'Seans tamamlandı',
      sessionCompletedDesc: 'Hedeflenen odak süresine ulaştın.',
      resetBadge: 'SIFIRLA',
      newSession: 'Yeni Seans',
      startBreak: 'Molayı Başlat',
      tapToPauseBreak: 'Molayı duraklatmak için dokun',
      tapToStartBreak: 'Molayı başlatmak için dokun',
      now: 'şimdi',
      dismiss: 'Kapat',
      ariaStart: 'Odaklanma sayacını başlat',
      ariaPause: 'Odaklanma sayacını duraklat',
      ariaSkipBreak: 'Molayı atla ve yeni seansa geç',
      ariaMenuOpen: 'Menüyü aç',
      ariaMenuClose: 'Menüyü kapat',
      ariaNewSession: 'Yeni oturum başlat',
      ariaReset: 'Sayacı sıfırla',
      ariaHint: 'Başlatmak veya duraklatmak için dokunun. Aşağı çekerek sıfırlayabilirsiniz.',
    },
    onboarding: {
      skip: 'Atla',
      notNow: 'Şimdi değil',
      skipForNow: 'Şimdi geç',
      continue: 'Devam et',
      start: 'Odaklan',
      allowNotifications: 'Bildirimlere izin ver',
      editorial: {
        nextAria: 'Sonraki sayfa',
        startAria: 'Odaklanmaya başla',
        slides: [
          {
            headlineLines: ['AKIŞA', 'GEÇ.'],
            manifesto: 'ÇEVRİMDIŞI. REKLAMSIZ.\nSADECE SEN VE ZAMAN.',
          },
          {
            headlineLines: ['SIFIR', 'GÜRÜLTÜ.'],
            manifesto: 'DİKKAT DAĞINIKLIĞI YOK.\nYALNIZCA SAF SESSİZLİK.',
          },
          {
            headlineLines: ['SAF', 'ODAK.'],
            manifesto: 'TEK SAYAÇ. TEK RİTİM.\nHER DAKİKA SENİN.',
          },
        ],
      },
      slide1: {
        title: 'Sadece Odak.',
        body: 'Sıfır gürültü. Saf zaman.',
      },
      slide2: {
        title: 'Ritmini Seç.',
        body: 'Tek dokunuşla seans süren.',
        recommended: 'Önerilen',
        pomodoro: { label: 'Sprint', subtitle: '15 dk' },
        deepWork: { label: 'Klasik', subtitle: '25 dk' },
        flowState: { label: 'Derin', subtitle: '45 dk' },
        ultraSprint: { label: 'Uzun', subtitle: '60 dk' },
      },
      slide3: {
        title: 'Akustik Alan.',
        body: 'Zihnini çevreleyen doğal ses.',
        buttonEnable: 'Bildirimlere izin ver',
        enabledBadge: 'Bildirimler Etkin',
        loading: 'İzin Bekleniyor...',
        benefit: 'Zamanlayıcı tamamlandığında tek bir sessiz uyarı alırsın.',
      },
      slide4: {
        title: 'Her şey hazır.',
        body: 'Kişisel odak planın oluşturuldu.',
        summaryTitle: 'Kişisel Odak Planı',
        dailyCadence: 'Günde 1 Seans',
        sessionLabel: 'SEANS',
        dailyGoalLabel: 'GÜNLÜK HEDEF',
        notifications: 'Bitiş Bildirimi',
        haptics: 'Titreşim',
        sound: 'Ses Efekti',
        statusActive: 'Açık',
        statusInactive: 'Kapalı',
        statusOn: 'Açık',
        statusOff: 'Kapalı',
      },
    },
    notifications: {
      title: 'Odak Seansı Tamamlandı',
      body: 'Hedeflenen odak süresine ulaştın. Zihnini dinlendirmek için kısa bir mola verebilirsin.',
      breakTitle: 'Mola Tamamlandı',
      breakBody: 'Zihnini tazeledin. Yeni odak seansına hazırsın.',
      pomodoroShortBreakTitle: 'Odak Seansı Tamamlandı',
      pomodoroShortBreakBody: 'Tebrikler! 5 dakikalık kısa dinlenme zamanı.',
      pomodoroShortBreakBodyDynamic: (minutes: number) => `Tebrikler! ${minutes} dakikalık kısa dinlenme zamanı.`,
      pomodoroLongBreakTitle: '4 Odak Seansı Tamamlandı',
      pomodoroLongBreakBody: 'Mükemmel disiplin! 15 dakikalık uzun mola zamanı.',
      pomodoroLongBreakBodyDynamic: (minutes: number) => `Mükemmel disiplin! ${minutes} dakikalık uzun mola zamanı.`,
      dailyTitle: 'FOCAL · Odak Zamanı',
      dailyBody: 'Zihnini toparlayıp derin bir odak seansına başlamaya hazır mısın?',
    },
  },
  en: {
    common: {
      appName: 'FOCAL',
      minuteShort: 'min',
      secondShort: 'sec',
      minutes: 'Minutes',
      seconds: 'Seconds',
      continue: 'CONTINUE',
      start: 'START FOCUS',
      skip: 'SKIP',
      ready: 'READY',
      active: 'ON',
      inactive: 'OFF',
      silent: 'SILENT',
    },
    drawer: {
      title: 'FOCAL',
      menu: {
        focusRhythm: 'Focus & Rhythm',
        soundHaptics: 'Sound & Haptics',
        appearanceLanguage: 'Appearance',
        activity: 'Activity',
      },
      sections: {
        focusDuration: 'Session Duration',
        focusSubtitle: 'Selected block duration',
        customDuration: 'Set Custom Duration',
        customPlaceholder: 'e.g. 25',
        unitMinutes: 'Minutes',
        unitSeconds: 'Seconds',
        save: 'SAVE',
        darkMode: 'Dark Mode',
        lightMode: 'Light Mode',
        darkSubtitle: 'OLED true black interface',
        lightSubtitle: 'High contrast light interface',
        notificationsTitle: 'Completion Alert',
        notificationsSubtitle: 'System alert when session ends',
        dailyReminderTitle: 'Daily Reminders',
        dailyReminderTimes: 'Reminder Times',
        hapticsTitle: 'Haptic Feedback',
        hapticsSubtitle: 'Tactile physical feedback',
        flipToFocusTitle: 'Flip to Start',
        flipToFocusSubtitle: 'Starts timer when placed face down',
        soundTitle: 'Acoustic Effects',
        soundSubtitle: 'System and focus tones',
        pomodoroTitle: 'Pomodoro Rhythm',
        pomodoroSubtitle: '25m focus · 5m break · 4 cycles',
        modeStandard: 'Standard',
        modePomodoro: 'Pomodoro',
        autoAdvanceTitle: 'Auto-Advance',
        autoAdvanceSubtitle: 'Start next phase automatically',
        soundAlertTone: 'Alert Tone',
        soundAlertToneSubtitle: 'Resonance character',
        soundTones: {
          crystal: 'Crystal',
          aurora: 'Aurora',
          clarity: 'Clarity',
          tibetan: 'Zen',
          mechanical: 'Mechanical',
        },
        soundToneSubtitles: {
          crystal: 'Crystal chime',
          aurora: 'Ethereal harmony',
          clarity: 'Rosewood triad',
          tibetan: 'Meditation bowl',
          mechanical: 'Chronometer impulse',
        },
        ambientSoundTitle: 'Focus Soundscape',
        ambientSoundSubtitle: 'Background sound',
        ambientSounds: {
          none: 'Off',
          brown: 'Brown Noise',
          rain: 'Rain',
          storm: 'Storm',
          ocean: 'Ocean',
        },
        ambientSoundSubtitles: {
          none: 'Silence',
          brown: 'Deep frequency',
          rain: 'Natural rainfall texture',
          storm: 'Thunder & downpour',
          ocean: 'Waves & distant birds',
        },

        pomodoroPlan: {
          title: 'RHYTHM PLAN',
          focusLabel: 'FOCUS',
          shortBreakLabel: 'SHORT BREAK',
          longBreakLabel: 'LONG BREAK',
          cycleExplanation: (cycles: number, longBreakMinutes: number) =>
            `${cycles} focus sessions followed by a ${longBreakMinutes}m long break`,
          presetsTitle: 'Rhythm Presets',
          presetStandard: 'Standard',
          presetDeep: 'Deep',
          presetSprint: 'Sprint',
          shortBreakSelect: 'Short Break',
          longBreakSelect: 'Long Break',
        },
        languageTitle: 'Interface Language',
        languageSubtitle: 'English (EN) / Türkçe (TR)',
        keepAwakeTitle: 'Keep Screen Awake',
        keepAwakeSubtitle: 'Prevent screen sleep during focus',
        resetStats: 'Reset Statistics',
        resetStatsConfirmTitle: 'Reset Statistics?',
        resetStatsConfirmBody: 'Your completed sessions and weekly focus chart will be cleared.',
        cancel: 'Cancel',
        confirm: 'Reset',
        permissionDeniedTitle: 'Notifications Disabled',
        permissionDeniedBody: 'Enable Focal notifications in System Settings to receive session alerts.',
        openSettings: 'Open Settings',
      },
      stats: {
        sessions: 'SESSIONS',
        minutes: 'MINUTES',
      },
      aria: {
        themeSwitch: 'Dark theme toggle',
        notificationsSwitch: 'Completion notification toggle',
        dailyReminderSwitch: 'Daily reminders toggle',
        hapticsSwitch: 'Haptic feedback toggle',
        flipToFocusSwitch: 'Flip to focus toggle',
        soundSwitch: 'Acoustic effects toggle',
        pomodoroSwitch: 'Pomodoro rhythm toggle',
        pomodoroAutoAdvanceSwitch: 'Auto-advance toggle',
        soundToneSelect: 'Alert tone selector',
        languageSwitch: 'Interface language toggle',
      },
    },
    mainTimer: {
      focus: 'Focus',
      stageFocus: 'FOCUS',
      stageShortBreak: 'SHORT BREAK',
      stageLongBreak: 'LONG BREAK',
      cycleBadge: (cycle: number, max: number = 4) => `CYCLE ${cycle}/${max}`,
      tapToToggle: 'Tap to start / pause',
      skipBreak: 'Skip Break',
      sessionCompleted: 'Session completed',
      sessionCompletedDesc: 'Target focus duration reached.',
      resetBadge: 'RESET',
      newSession: 'New Session',
      startBreak: 'Start Break',
      tapToPauseBreak: 'Tap to pause break',
      tapToStartBreak: 'Tap to start break',
      now: 'now',
      dismiss: 'Dismiss',
      ariaStart: 'Start focus timer',
      ariaPause: 'Pause focus timer',
      ariaSkipBreak: 'Skip break and proceed to next session',
      ariaMenuOpen: 'Open menu',
      ariaMenuClose: 'Close menu',
      ariaNewSession: 'Start new session',
      ariaReset: 'Reset timer',
      ariaHint: 'Tap to start or pause. Pull down to reset the session.',
    },
    onboarding: {
      skip: 'Skip',
      notNow: 'Not now',
      skipForNow: 'Skip for now',
      continue: 'Continue',
      start: 'Focus',
      allowNotifications: 'Allow notifications',
      editorial: {
        nextAria: 'Next slide',
        startAria: 'Start focusing',
        slides: [
          {
            headlineLines: ['ENTER', 'THE', 'FLOW.'],
            manifesto: 'OFFLINE. AD-FREE.\nJUST YOU AND THE CLOCK.',
          },
          {
            headlineLines: ['ZERO', 'NOISE.'],
            manifesto: 'NO FEEDS. NO CLUTTER.\nONLY PURE SILENCE.',
          },
          {
            headlineLines: ['PURE', 'FOCUS.'],
            manifesto: 'ONE TIMER. ONE RHYTHM.\nOWN EVERY MINUTE.',
          },
        ],
      },
      slide1: {
        title: 'Pure Focus.',
        body: 'Zero noise. Pure time.',
      },
      slide2: {
        title: 'Set Cadence.',
        body: 'One tap session length.',
        recommended: 'Recommended',
        pomodoro: { label: 'Sprint', subtitle: '15 min' },
        deepWork: { label: 'Classic', subtitle: '25 min' },
        flowState: { label: 'Deep', subtitle: '45 min' },
        ultraSprint: { label: 'Long', subtitle: '60 min' },
      },
      slide3: {
        title: 'Soundscape.',
        body: 'Natural acoustic ambience.',
        buttonEnable: 'Allow notifications',
        enabledBadge: 'Notifications Enabled',
        loading: 'Requesting Permission...',
        benefit: 'Get a gentle, quiet chime right when your focus timer finishes.',
      },
      slide4: {
        title: 'Everything is set.',
        body: 'Your personalized focus setup is ready.',
        summaryTitle: 'Your Focus Plan',
        dailyCadence: '1 Session Daily',
        sessionLabel: 'SESSION',
        dailyGoalLabel: 'DAILY GOAL',
        notifications: 'Completion Alert',
        haptics: 'Haptics',
        sound: 'Sound Effects',
        statusActive: 'On',
        statusInactive: 'Off',
        statusOn: 'On',
        statusOff: 'Off',
      },
    },
    notifications: {
      title: 'Focus Session Completed',
      body: 'Target focus duration reached. Take a short mindful break to recharge.',
      breakTitle: 'Break Completed',
      breakBody: 'Mind recharged. Ready for the next focus session.',
      pomodoroShortBreakTitle: 'Focus Session Completed',
      pomodoroShortBreakBody: 'Well done! Time for a 5-minute mindful break.',
      pomodoroShortBreakBodyDynamic: (minutes: number) => `Well done! Time for a ${minutes}-minute short rest.`,
      pomodoroLongBreakTitle: '4 Focus Sessions Completed',
      pomodoroLongBreakBody: 'Superb discipline! Time for a 15-minute long break.',
      pomodoroLongBreakBodyDynamic: (minutes: number) => `Outstanding discipline! Time for a ${minutes}-minute long break.`,
      dailyTitle: 'FOCAL · Time to Focus',
      dailyBody: 'Ready to clear distractions and start a deep focus session?',
    },
  },
};
