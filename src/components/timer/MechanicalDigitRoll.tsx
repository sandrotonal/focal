import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const DRUM_TRAVEL = 24;
const OUT_DURATION = 210;

interface DigitSlotProps {
  char: string;
  color: string;
  fontSize: number;
  lineHeight: number;
  slotWidth: number;
  isDark: boolean;
  isRunning: boolean;
  reducedMotion: boolean;
}

const DigitSlot: React.FC<DigitSlotProps> = React.memo(function DigitSlot({
  char,
  color,
  fontSize,
  lineHeight,
  slotWidth,
  isDark,
  isRunning,
  reducedMotion,
}) {
  const [prevChar, setPrevChar] = useState<string | null>(null);
  const currentCharRef = useRef(char);

  const inY = useSharedValue(0);
  const inScale = useSharedValue(1);
  const inOpacity = useSharedValue(1);
  const outY = useSharedValue(0);
  const outScale = useSharedValue(1);
  const outOpacity = useSharedValue(0);
  const colonOpacity = useSharedValue(0.72);

  const isColon = char === ':';

  // Subtle living cadence on the colon separator while actively counting
  useEffect(() => {
    if (!isColon) return;
    if (isRunning && !reducedMotion) {
      colonOpacity.set(
        withRepeat(
          withSequence(
            withTiming(0.88, { duration: 480, easing: EASE_OUT }),
            withTiming(0.32, { duration: 520, easing: EASE_OUT })
          ),
          -1,
          false
        )
      );
    } else {
      cancelAnimation(colonOpacity);
      colonOpacity.set(withTiming(0.62, { duration: 200, easing: EASE_OUT }));
    }
    return () => cancelAnimation(colonOpacity);
  }, [colonOpacity, isColon, isRunning, reducedMotion]);

  // Cylindrical drum perspective roll when an individual digit changes
  useEffect(() => {
    if (char === currentCharRef.current) {
      return;
    }
    const outgoing = currentCharRef.current;
    currentCharRef.current = char;

    if (reducedMotion || char === ':' || outgoing === ':') {
      setPrevChar(null);
      inY.set(0);
      inScale.set(1);
      inOpacity.set(1);
      outOpacity.set(0);
      return;
    }

    setPrevChar(outgoing);

    // Incoming digit rolls up from lower drum curve with weighted mechanical spring
    inY.set(DRUM_TRAVEL);
    inScale.set(0.76);
    inOpacity.set(0);

    inY.set(withSpring(0, { duration: 310, dampingRatio: 0.84 }));
    inScale.set(withSpring(1, { duration: 310, dampingRatio: 0.84 }));
    inOpacity.set(withTiming(1, { duration: 200, easing: EASE_OUT }));

    // Outgoing digit curves up and away into the upper drum horizon
    outY.set(0);
    outScale.set(1);
    outOpacity.set(0.92);

    outY.set(withTiming(-DRUM_TRAVEL, { duration: OUT_DURATION, easing: EASE_OUT }));
    outScale.set(withTiming(0.76, { duration: OUT_DURATION, easing: EASE_OUT }));
    outOpacity.set(withTiming(0, { duration: OUT_DURATION - 30, easing: EASE_OUT }));
  }, [char, inOpacity, inScale, inY, outOpacity, outScale, outY, reducedMotion]);

  const incomingStyle = useAnimatedStyle(() => ({
    opacity: isColon ? colonOpacity.get() : inOpacity.get(),
    transform: [
      { translateY: isColon ? -3 : inY.get() },
      { scale: inScale.get() },
    ],
  }), [isColon]);

  const outgoingStyle = useAnimatedStyle(() => ({
    opacity: outOpacity.get(),
    transform: [{ translateY: outY.get() }, { scale: outScale.get() }],
  }));

  const fontWeight = isDark ? '300' : '400';

  return (
    <View
      style={[
        styles.slot,
        {
          width: isColon ? Math.round(slotWidth * 0.34) : slotWidth,
          height: lineHeight,
        },
      ]}
    >
      {prevChar !== null && !isColon ? (
        <Animated.Text
          pointerEvents="none"
          maxFontSizeMultiplier={1.15}
          style={[
            styles.digit,
            styles.outgoingDigit,
            {
              color,
              fontSize,
              lineHeight,
              fontWeight,
            },
            outgoingStyle,
          ]}
        >
          {prevChar}
        </Animated.Text>
      ) : null}

      <Animated.Text
        maxFontSizeMultiplier={1.15}
        style={[
          styles.digit,
          isColon && styles.colonDigit,
          {
            color,
            fontSize,
            lineHeight,
            fontWeight,
          },
          incomingStyle,
        ]}
      >
        {char}
      </Animated.Text>
    </View>
  );
});

export interface MechanicalDigitRollProps {
  text: string;
  color: string;
  isDark?: boolean;
  isRunning: boolean;
  reducedMotion: boolean;
}

export const MechanicalDigitRoll: React.FC<MechanicalDigitRollProps> = React.memo(
  function MechanicalDigitRoll({
    text,
    color,
    isDark = true,
    isRunning,
    reducedMotion,
  }) {
    const chars = text.split('');
    // Tight horological kerning so 00:01 reads as one sculpted watch display
    const isLong = chars.length >= 7;
    const isMedium = chars.length === 6;
    const fontSize = isLong ? 42 : isMedium ? 50 : 58;
    const lineHeight = Math.round(fontSize * 1.18);
    const slotWidth = Math.round(fontSize * 0.55);

    return (
      <View
        style={styles.row}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        {chars.map((char, idx) => (
          <DigitSlot
            key={`pos-${chars.length - 1 - idx}`}
            char={char}
            color={color}
            fontSize={fontSize}
            lineHeight={lineHeight}
            slotWidth={slotWidth}
            isDark={isDark}
            isRunning={isRunning}
            reducedMotion={reducedMotion}
          />
        ))}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  digit: {
    fontFamily: Platform.OS === 'ios' ? 'Helvetica Neue' : 'sans-serif-light',
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    includeFontPadding: false,
  },
  colonDigit: {
    transform: [{ translateY: -3 }],
  },
  outgoingDigit: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});

MechanicalDigitRoll.displayName = 'MechanicalDigitRoll';
