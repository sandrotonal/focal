import React from 'react';
import { Platform } from 'react-native';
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

function createFocalWidgetInstance(): Widget<FocalWidgetProps> | null {
  if (Platform.OS === 'web' || process.env.NODE_ENV === 'test') {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createWidget } = require('expo-widgets') as typeof import('expo-widgets');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Column, Row, Text, Spacer, Button } = require('@expo/ui') as typeof import('@expo/ui');

    return createWidget<FocalWidgetProps>('FocalFocusWidget', (props, env) => {
      'widget';

      if (env.widgetFamily === 'accessoryCircular') {
        return (
          <Column alignment="center" style={{ padding: 4 }}>
            <Text textStyle={{ fontSize: 13, fontWeight: '700' }}>
              {props.isRunning ? props.remainingText : `${props.sessionMinutes}m`}
            </Text>
          </Column>
        );
      }

      if (env.widgetFamily === 'accessoryInline') {
        return (
          <Text>
            {props.isRunning
              ? `FOCAL · ${props.remainingText}`
              : `FOCAL · ${props.todayMinutes}m`}
          </Text>
        );
      }

      if (env.widgetFamily === 'accessoryRectangular') {
        return (
          <Column alignment="start" spacing={2}>
            <Text textStyle={{ fontSize: 11, fontWeight: '700' }}>
              {`FOCAL · ${props.stageLabel}`}
            </Text>
            <Text textStyle={{ fontSize: 18, fontWeight: '600' }}>
              {props.isRunning ? props.remainingText : `${props.sessionMinutes}:00`}
            </Text>
          </Column>
        );
      }

      const isLight = props.theme === 'light' || env.colorScheme === 'light';
      const bg = isLight ? '#FFFFFF' : '#111215';
      const fg = isLight ? '#1D1D1F' : '#F5F5F7';
      const muted = isLight ? '#8E8E93' : '#8E909B';
      const accent = isLight ? '#007AFF' : '#0A84FF';

      return (
        <Column
          alignment="start"
          spacing={8}
          style={{
            backgroundColor: bg,
            padding: 14,
          }}
        >
          <Row alignment="center" spacing={6}>
            <Text textStyle={{ color: accent, fontSize: 11, fontWeight: '700' }}>
              FOCAL
            </Text>
            <Spacer />
            <Text textStyle={{ color: muted, fontSize: 11, fontWeight: '500' }}>
              {`${props.todayMinutes}m`}
            </Text>
          </Row>

          <Text textStyle={{ color: fg, fontSize: 24, fontWeight: '300' }}>
            {props.isRunning ? props.remainingText : `${props.sessionMinutes}:00`}
          </Text>

          <Text textStyle={{ color: muted, fontSize: 11, fontWeight: '500' }}>
            {props.stageLabel}
          </Text>

          <Spacer />

          <Button
            label={props.ctaLabel}
            variant="outlined"
            onPress={() => 'focal://toggle'}
          />
        </Column>
      );
    });
  } catch {
    return null;
  }
}

function createFocalLiveActivityFactory(): LiveActivityFactory<FocalLiveActivityProps> | null {
  if (Platform.OS !== 'ios' || process.env.NODE_ENV === 'test') {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createLiveActivity } = require('expo-widgets') as typeof import('expo-widgets');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Column, Row, Text, Spacer } = require('@expo/ui') as typeof import('@expo/ui');

    return createLiveActivity<FocalLiveActivityProps>('FocalLiveActivity', (props) => {
      'widget';
      return {
        banner: (
          <Row
            alignment="center"
            spacing={12}
            style={{ backgroundColor: '#111215', padding: 14 }}
          >
            <Column alignment="start" spacing={2}>
              <Text textStyle={{ color: '#0A84FF', fontSize: 11, fontWeight: '700' }}>
                {`FOCAL · ${props.stageLabel}`}
              </Text>
              <Text textStyle={{ color: '#F5F5F7', fontSize: 26, fontWeight: '300' }}>
                {props.remainingText}
              </Text>
            </Column>
            <Spacer />
            <Text textStyle={{ color: '#8E909B', fontSize: 12, fontWeight: '600' }}>
              {`${Math.round(props.progress * 100)}%`}
            </Text>
          </Row>
        ),
        compactLeading: (
          <Text textStyle={{ color: '#0A84FF', fontSize: 12, fontWeight: '700' }}>
            FOCAL
          </Text>
        ),
        compactTrailing: (
          <Text textStyle={{ color: '#F5F5F7', fontSize: 12, fontWeight: '600' }}>
            {props.remainingText}
          </Text>
        ),
        minimal: (
          <Text textStyle={{ color: '#0A84FF', fontSize: 11, fontWeight: '700' }}>
            {props.remainingText}
          </Text>
        ),
      };
    });
  } catch {
    return null;
  }
}

let cachedWidget: Widget<FocalWidgetProps> | null | undefined;
let cachedActivityFactory: LiveActivityFactory<FocalLiveActivityProps> | null | undefined;

export function getFocalWidget(): Widget<FocalWidgetProps> | null {
  if (cachedWidget === undefined) {
    cachedWidget = createFocalWidgetInstance();
  }
  return cachedWidget;
}

export function getFocalLiveActivityFactory(): LiveActivityFactory<FocalLiveActivityProps> | null {
  if (cachedActivityFactory === undefined) {
    cachedActivityFactory = createFocalLiveActivityFactory();
  }
  return cachedActivityFactory;
}
