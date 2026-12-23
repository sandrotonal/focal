import type { LiveActivityFactory, Widget } from 'expo-widgets';

export interface FocalWidgetProps {
  todayMinutes: number;
  completedSessions: number;
  sessionMinutes: number;
  isRunning: boolean;
  stageLabel: string;
  remainingText: string;
  ctaLabel: string;
  theme: 'dark' | 'light';
}

export interface FocalLiveActivityProps {
  stageLabel: string;
  remainingText: string;
  isRunning: boolean;
  progress: number;
}

export function getFocalWidget(): Widget<FocalWidgetProps> | null {
  return null;
}

export function getFocalLiveActivityFactory(): LiveActivityFactory<FocalLiveActivityProps> | null {
  return null;
}
