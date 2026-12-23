import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { playTickSound } from '../../audio/soundEngine';
import type { AppColors } from '../../theme/colors';

export type RhythmPreset = {
  id: string;
  name: string;
  focus: number;
  shortM: number;
  longM: number;
  ratio: string;
};

export type RhythmOptionWheelProps = {
  presets: RhythmPreset[];
  selectedPresetId: string;
  onSelect: (preset: RhythmPreset) => void;
  colors: AppColors;
  hapticsEnabled?: boolean;
  soundEnabled?: boolean;
};

const SLOT_WIDTH = 100;
const WHEEL_HEIGHT = 82;
const TICKS_PER_SLOT = 5;

function clampIndex(index: number, max: number): number {
  'worklet';
  return Math.max(0, Math.min(max, index));
}

function rubberBandOffset(offset: number, min: number, max: number): number {
  'worklet';
  if (offset < min) {
    const over = min - offset;
    return min - (over * 48) / (48 + over);
  }
  if (offset > max) {
    const over = offset - max;
    return max + (over * 48) / (48 + over);
  }
  return offset;
}

type DialStationProps = {
  preset: RhythmPreset;
  index: number;
  isSelected: boolean;
  trackOffset: SharedValue<number>;
  reducedMotion: boolean;
  colors: AppColors;
  onPress: (index: number) => void;
};

const DialStation: React.FC<DialStationProps> = React.memo(function DialStation({
  preset,
  index,
  isSelected,
  trackOffset,
  reducedMotion,
  colors,
  onPress,
}) {
  const animatedStationStyle = useAnimatedStyle(() => {
    const activeFloat = -trackOffset.value / SLOT_WIDTH;
    const distance = index - activeFloat;
    const absDistance = Math.abs(distance);

    const opacity = interpolate(absDistance, [0, 1, 2], [1, 0.42, 0.14], Extrapolation.CLAMP);

    if (reducedMotion) {
      return { opacity };
    }

    const scale = interpolate(absDistance, [0, 1, 2], [1, 0.85, 0.74], Extrapolation.CLAMP);
    const rotateY = interpolate(distance, [-1.5, 0, 1.5], [-26, 0, 26], Extrapolation.CLAMP);
    const translateY = interpolate(absDistance, [0, 1, 2], [0, 3, 6], Extrapolation.CLAMP);

    return {
      opacity,
      transform: [
        { perspective: 600 },
        { translateY },
        { rotateY: `${rotateY}deg` },
        { scale },
      ],
    };
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${preset.name} ${preset.ratio}`}
      onPress={() => onPress(index)}
      style={styles.stationSlot}
    >
      <Animated.View style={[styles.stationContent, animatedStationStyle]}>
        <Text
          style={[
            styles.stationRatio,
            {
              color: isSelected ? colors.primary : colors.secondary,
              fontWeight: isSelected ? '600' : '400',
            },
          ]}
          numberOfLines={1}
        >
          {preset.ratio}
        </Text>
        <Text
          style={[
            styles.stationName,
            {
              color: isSelected ? colors.accent : colors.muted,
              fontWeight: isSelected ? '600' : '500',
            },
          ]}
          numberOfLines={1}
        >
          {preset.name}
        </Text>
      </Animated.View>

      <View style={styles.tickRow} pointerEvents="none">
        {Array.from({ length: TICKS_PER_SLOT }).map((_, tIdx) => {
          const isCenterTick = tIdx === 2;
          return (
            <View
              key={tIdx}
              style={[
                styles.rulerTick,
                {
                  height: isCenterTick ? 9 : 4,
                  backgroundColor: isCenterTick
                    ? isSelected
                      ? colors.accent
                      : colors.secondary
                    : colors.hairline,
                  opacity: isCenterTick ? (isSelected ? 1 : 0.6) : 0.75,
                },
              ]}
            />
          );
        })}
      </View>
    </Pressable>
  );
});

export const RhythmOptionWheel: React.FC<RhythmOptionWheelProps> = React.memo(
  function RhythmOptionWheel({
    presets,
    selectedPresetId,
    onSelect,
    colors,
    hapticsEnabled = true,
    soundEnabled = true,
  }) {
    const reduceMotion = Boolean(useReducedMotion());
    const [containerWidth, setContainerWidth] = useState(0);

    const rawSelectedIndex = presets.findIndex((p) => p.id === selectedPresetId);
    const selectedIndex = rawSelectedIndex >= 0 ? rawSelectedIndex : 0;

    const maxIndex = Math.max(0, presets.length - 1);
    const trackOffset = useSharedValue(-selectedIndex * SLOT_WIDTH);
    const dragStartOffset = useSharedValue(-selectedIndex * SLOT_WIDTH);
    const liveDetentIndex = useSharedValue(selectedIndex);

    useEffect(() => {
      const target = -selectedIndex * SLOT_WIDTH;
      liveDetentIndex.value = selectedIndex;
      trackOffset.value = reduceMotion
        ? target
        : withSpring(target, { damping: 22, stiffness: 260, mass: 0.75 });
    }, [liveDetentIndex, reduceMotion, selectedIndex, trackOffset]);

    const emitDetentFeedback = useCallback(() => {
      if (hapticsEnabled && Platform.OS !== 'web') {
        void Haptics.selectionAsync().catch(() => {});
      }
      if (soundEnabled) {
        void playTickSound();
      }
    }, [hapticsEnabled, soundEnabled]);

    const commitSelection = useCallback(
      (index: number) => {
        const target = presets[index];
        if (target) {
          onSelect(target);
        }
      },
      [onSelect, presets]
    );

    const handleContainerLayout = useCallback(
      (event: LayoutChangeEvent) => {
        const nextWidth = event.nativeEvent.layout.width;
        if (nextWidth > 0 && nextWidth !== containerWidth) {
          setContainerWidth(nextWidth);
        }
      },
      [containerWidth]
    );

    const handleStationPress = useCallback(
      (index: number) => {
        const clamped = Math.max(0, Math.min(maxIndex, index));
        const targetOffset = -clamped * SLOT_WIDTH;
        liveDetentIndex.value = clamped;
        trackOffset.value = reduceMotion
          ? targetOffset
          : withSpring(targetOffset, { damping: 20, stiffness: 240, mass: 0.75 });
        if (clamped !== rawSelectedIndex) {
          emitDetentFeedback();
          commitSelection(clamped);
        }
      },
      [
        commitSelection,
        emitDetentFeedback,
        liveDetentIndex,
        maxIndex,
        rawSelectedIndex,
        reduceMotion,
        trackOffset,
      ]
    );

    const panGesture = useMemo(
      () =>
        Gesture.Pan()
          .activeOffsetX([-6, 6])
          .failOffsetY([-14, 14])
          .onStart(() => {
            dragStartOffset.value = trackOffset.value;
          })
          .onUpdate((event) => {
            const minOffset = -maxIndex * SLOT_WIDTH;
            const raw = dragStartOffset.value + event.translationX;
            trackOffset.value = rubberBandOffset(raw, minOffset, 0);

            const crossed = clampIndex(Math.round(-trackOffset.value / SLOT_WIDTH), maxIndex);
            if (crossed !== liveDetentIndex.value) {
              liveDetentIndex.value = crossed;
              runOnJS(emitDetentFeedback)();
            }
          })
          .onEnd((event) => {
            const projected = trackOffset.value + event.velocityX * 0.14;
            const targetIdx = clampIndex(Math.round(-projected / SLOT_WIDTH), maxIndex);
            const targetOffset = -targetIdx * SLOT_WIDTH;

            if (targetIdx !== liveDetentIndex.value) {
              liveDetentIndex.value = targetIdx;
              runOnJS(emitDetentFeedback)();
            }

            trackOffset.value = reduceMotion
              ? targetOffset
              : withSpring(targetOffset, {
                  damping: 20,
                  stiffness: 230,
                  mass: 0.75,
                  velocity: event.velocityX,
                });

            if (targetIdx !== rawSelectedIndex) {
              runOnJS(commitSelection)(targetIdx);
            }
          }),
      [
        commitSelection,
        dragStartOffset,
        emitDetentFeedback,
        liveDetentIndex,
        maxIndex,
        rawSelectedIndex,
        reduceMotion,
        trackOffset,
      ]
    );

    const trackAnimatedStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: trackOffset.value }],
    }));

    const sidePadding = containerWidth > SLOT_WIDTH ? (containerWidth - SLOT_WIDTH) / 2 : 0;

    return (
      <GestureDetector gesture={panGesture}>
        <View
          onLayout={handleContainerLayout}
          style={[styles.dialContainer, { borderBottomColor: colors.hairline }]}
        >
          <View
            pointerEvents="none"
            style={[styles.centerNeedle, { backgroundColor: colors.accent }]}
          />

          <Animated.View
            style={[
              styles.track,
              { paddingHorizontal: sidePadding, opacity: containerWidth > 0 ? 1 : 0 },
              trackAnimatedStyle,
            ]}
          >
            {presets.map((preset, index) => (
              <DialStation
                key={preset.id}
                preset={preset}
                index={index}
                isSelected={index === rawSelectedIndex}
                trackOffset={trackOffset}
                reducedMotion={reduceMotion}
                colors={colors}
                onPress={handleStationPress}
              />
            ))}
          </Animated.View>
        </View>
      </GestureDetector>
    );
  }
);

RhythmOptionWheel.displayName = 'RhythmOptionWheel';

const styles = StyleSheet.create({
  dialContainer: {
    height: WHEEL_HEIGHT,
    position: 'relative',
    marginTop: 12,
    borderBottomWidth: 1,
    overflow: 'hidden',
  },
  centerNeedle: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    marginLeft: -1,
    width: 2,
    height: 14,
    zIndex: 2,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    height: WHEEL_HEIGHT,
  },
  stationSlot: {
    width: SLOT_WIDTH,
    height: WHEEL_HEIGHT,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 6,
  },
  stationContent: {
    alignItems: 'center',
    gap: 3,
  },
  stationRatio: {
    fontFamily: 'System',
    fontSize: 17,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  stationName: {
    fontFamily: 'System',
    fontSize: 11,
    letterSpacing: 0.2,
  },
  tickRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: SLOT_WIDTH - 24,
    height: 10,
  },
  rulerTick: {
    width: 1,
    borderRadius: 0.5,
  },
});
