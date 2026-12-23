import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import type { ThemeMode } from '../../storage/preferencesStorage';
import type { AppColors } from '../../theme/colors';

export type FocusModeValue = 'standard' | 'pomodoro';

export interface ModeSegmentedControlProps {
  value: FocusModeValue;
  standardLabel: string;
  pomodoroLabel: string;
  theme: ThemeMode;
  colors: AppColors;
  onChange: (mode: FocusModeValue) => void;
}

const TRACK_PADDING = 3;

export const ModeSegmentedControl: React.FC<ModeSegmentedControlProps> = React.memo(
  function ModeSegmentedControl({
    value,
    standardLabel,
    pomodoroLabel,
    theme,
    colors,
    onChange,
  }) {
    const reduceMotion = useReducedMotion();
    const [trackWidth, setTrackWidth] = useState(0);
    const activeIndex = value === 'pomodoro' ? 1 : 0;
    const thumbX = useSharedValue(0);

    const segmentWidth = trackWidth > TRACK_PADDING * 2 ? (trackWidth - TRACK_PADDING * 2) / 2 : 0;

    useEffect(() => {
      if (segmentWidth <= 0) return;
      const targetX = activeIndex * segmentWidth;
      if (reduceMotion) {
        thumbX.value = targetX;
      } else {
        thumbX.value = withSpring(targetX, {
          damping: 22,
          stiffness: 320,
          mass: 0.75,
        });
      }
    }, [activeIndex, reduceMotion, segmentWidth, thumbX]);

    const handleLayout = (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      if (nextWidth > 0 && nextWidth !== trackWidth) {
        setTrackWidth(nextWidth);
        const nextSegmentWidth = (nextWidth - TRACK_PADDING * 2) / 2;
        thumbX.value = activeIndex * nextSegmentWidth;
      }
    };

    const thumbAnimatedStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: thumbX.value }],
    }));

    const isDark = theme === 'dark';

    return (
      <View
        onLayout={handleLayout}
        accessibilityRole="tablist"
        style={[
          styles.track,
          {
            backgroundColor: isDark ? '#111215' : '#EFEFF4',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
          },
        ]}
      >
        {segmentWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                width: segmentWidth,
                backgroundColor: isDark ? '#25272E' : '#FFFFFF',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.06)',
              },
              !isDark && styles.thumbLightShadow,
              thumbAnimatedStyle,
            ]}
          />
        )}

        {(
          [
            { key: 'standard', label: standardLabel },
            { key: 'pomodoro', label: pomodoroLabel },
          ] as const
        ).map((item) => {
          const isActive = value === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              onPress={() => onChange(item.key)}
              style={({ pressed }) => [styles.segment, pressed && styles.segmentPressed]}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: isActive ? colors.primary : colors.secondary,
                    fontWeight: isActive ? '600' : '500',
                  },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
);

ModeSegmentedControl.displayName = 'ModeSegmentedControl';

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    position: 'relative',
    borderWidth: 1,
    borderRadius: 10,
    padding: TRACK_PADDING,
    minHeight: 44,
    alignItems: 'center',
  },
  thumb: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: 7.5,
    borderWidth: 1,
  },
  thumbLightShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segmentPressed: {
    opacity: 0.72,
  },
  segmentText: {
    fontFamily: 'System',
    fontSize: 13,
    letterSpacing: -0.15,
  },
});
