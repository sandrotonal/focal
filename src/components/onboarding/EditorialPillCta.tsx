import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

interface EditorialPillCtaProps {
  onPress: () => void;
  accessibilityLabel: string;
  isFinalStep: boolean;
  isDark: boolean;
  accentColor: string;
  reducedMotion: boolean;
}

const SPRING_CONFIG = { damping: 18, stiffness: 360, mass: 0.7 };

export const EditorialPillCta: React.FC<EditorialPillCtaProps> = React.memo(
  ({
    onPress,
    accessibilityLabel,
    isFinalStep,
    isDark,
    accentColor,
    reducedMotion,
  }) => {
    const pressScale = useSharedValue(1);

    const handlePressIn = useCallback(() => {
      if (reducedMotion) return;
      pressScale.value = withSpring(0.94, SPRING_CONFIG);
    }, [pressScale, reducedMotion]);

    const handlePressOut = useCallback(() => {
      if (reducedMotion) return;
      pressScale.value = withSpring(1, SPRING_CONFIG);
    }, [pressScale, reducedMotion]);

    const animatedContainerStyle = useAnimatedStyle(() => ({
      transform: [{ scale: pressScale.value }],
    }));

    // High-contrast solid pill: white on dark canvas, obsidian ink on light canvas
    const pillBackground = isDark ? '#FFFFFF' : '#1D1D1F';
    const foregroundColor = isDark ? '#111215' : '#FFFFFF';
    const ringStrokeColor = isDark
      ? 'rgba(17, 18, 21, 0.22)'
      : 'rgba(255, 255, 255, 0.24)';
    const markFillColor = isFinalStep ? accentColor : foregroundColor;

    return (
      <Animated.View style={animatedContainerStyle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[styles.pill, { backgroundColor: pillBackground }]}
        >
          {/* Left Circular Emblem Cap (matches reference geometry) */}
          <View style={[styles.emblemCap, { borderColor: ringStrokeColor }]}>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 2.75C14.8 2.75 16.4 4.1 17.15 6.85C19.9 7.6 21.25 9.2 21.25 12C21.25 14.8 19.9 16.4 17.15 17.15C16.4 19.9 14.8 21.25 12 21.25C9.2 21.25 7.6 19.9 6.85 17.15C4.1 16.4 2.75 14.8 2.75 12C2.75 9.2 4.1 7.6 6.85 6.85C7.6 4.1 9.2 2.75 12 2.75Z"
                fill={markFillColor}
              />
              <Circle cx={12} cy={12} r={3.1} fill={pillBackground} />
            </Svg>
          </View>

          {/* Right Thin Editorial Arrow */}
          <View style={styles.arrowContainer}>
            <Svg width={36} height={20} viewBox="0 0 36 20" fill="none">
              <Path
                d="M2 10H32.5"
                stroke={foregroundColor}
                strokeWidth={1.75}
                strokeLinecap="round"
              />
              <Path
                d="M25.5 3.5L32.5 10L25.5 16.5"
                stroke={foregroundColor}
                strokeWidth={1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        </Pressable>
      </Animated.View>
    );
  }
);

const styles = StyleSheet.create({
  pill: {
    width: 148,
    height: 58,
    borderRadius: 29,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 4,
    paddingRight: 18,
  },
  emblemCap: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 8,
  },
});

EditorialPillCta.displayName = 'EditorialPillCta';
