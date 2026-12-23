import { buildWidgetProps, syncLiveActivity, syncWidgetSnapshot } from '../src/widgets/widgetService';

describe('widgetService', () => {
  test('builds localized widget props for idle focus state', () => {
    const trProps = buildWidgetProps({
      todayMinutes: 50,
      completedSessions: 2,
      sessionMinutes: 25,
      isRunning: false,
      timerMode: 'focus',
      remainingSeconds: 1500,
      progress: 0,
      language: 'tr',
    });

    expect(trProps).toEqual({
      todayMinutes: 50,
      completedSessions: 2,
      sessionMinutes: 25,
      isRunning: false,
      stageLabel: 'ODAK',
      remainingText: '25:00',
      ctaLabel: 'Başlat',
      theme: 'dark',
    });

    const enProps = buildWidgetProps({
      todayMinutes: 25,
      completedSessions: 1,
      sessionMinutes: 25,
      isRunning: true,
      timerMode: 'shortBreak',
      remainingSeconds: 185,
      progress: 0.38,
      language: 'en',
    });

    expect(enProps.stageLabel).toBe('SHORT BREAK');
    expect(enProps.remainingText).toBe('03:05');
    expect(enProps.ctaLabel).toBe('Pause');
  });

  test('clamps negative numbers safely and no-ops in test environment', () => {
    const props = buildWidgetProps({
      todayMinutes: -10,
      completedSessions: -2,
      sessionMinutes: 0,
      isRunning: false,
      timerMode: 'longBreak',
      remainingSeconds: -5,
      progress: 0,
      language: 'tr',
    });

    expect(props.todayMinutes).toBe(0);
    expect(props.completedSessions).toBe(0);
    expect(props.sessionMinutes).toBe(1);
    expect(props.remainingText).toBe('00:00');
    expect(props.stageLabel).toBe('UZUN MOLA');

    expect(() => {
      syncWidgetSnapshot({
        todayMinutes: 10,
        completedSessions: 1,
        sessionMinutes: 25,
        isRunning: true,
        timerMode: 'focus',
        remainingSeconds: 900,
        progress: 0.4,
        language: 'en',
      });
      syncLiveActivity({
        todayMinutes: 10,
        completedSessions: 1,
        sessionMinutes: 25,
        isRunning: true,
        timerMode: 'focus',
        remainingSeconds: 900,
        progress: 0.4,
        language: 'en',
      });
    }).not.toThrow();
  });
});
