import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

interface EditorialPosterSlideProps {
  index: number;
  width: number;
  height: number;
  topInset: number;
  bottomInset: number;
  scrollX: SharedValue<number>;
  reducedMotion: boolean;
  headlineLines: readonly string[];
  figureSource: ImageSourcePropType;
  figureRightOffset: number;
  figureWidthRatio: number;
  figureHeightRatio: number;
  textColor: string;
  watermarkColor: string;
  showWatermark?: boolean;
}

export const EditorialPosterSlide: React.FC<EditorialPosterSlideProps> = React.memo(
  ({
    index,
    width,
    height,
    topInset,
    bottomInset,
    scrollX,
    reducedMotion,
    headlineLines,
    figureSource,
    figureRightOffset,
    figureWidthRatio,
    figureHeightRatio,
    textColor,
    watermarkColor,
    showWatermark = false,
  }) => {
    const safeWidth = Math.max(width, 320);
    const safeHeight = Math.max(height, 360);
    const isCompactHeight = safeHeight < 520;

    // Responsive Swiss display scale: massive upper-left presence without clipping on compact or landscape viewports
    const maxChars = headlineLines.reduce(
      (max, line) => Math.max(max, line.length),
      5
    );
    const charScaleFactor = maxChars >= 8 ? 0.175 : 0.215;
    const headlineFontSize = Math.round(
      Math.max(
        isCompactHeight ? 34 : 50,
        Math.min(safeWidth * charScaleFactor, safeHeight * 0.105, 88)
      )
    );
    const headlineLineHeight = Math.round(headlineFontSize * 0.91);
    const headlineTracking = -Math.round(headlineFontSize * 0.035);

    const figureWidth = Math.round(
      Math.min(safeWidth * figureWidthRatio, 360)
    );
    const maxSafeFigureHeight = Math.max(200, safeHeight - (topInset + 96));
    const figureHeight = Math.round(
      Math.min(safeHeight * figureHeightRatio, maxSafeFigureHeight, 560)
    );
    const watermarkFontSize = Math.round(
      Math.max(36, Math.min(safeWidth * 0.135, 58))
    );
    const watermarkBottom = Math.round(
      Math.max(bottomInset + 104, safeHeight * 0.17)
    );

    const headlineAnimatedStyle = useAnimatedStyle(() => {
      if (reducedMotion || safeWidth <= 0) {
        return { opacity: 1, transform: [{ translateX: 0 }] };
      }
      const inputRange = [
        (index - 1) * safeWidth,
        index * safeWidth,
        (index + 1) * safeWidth,
      ];
      const translateX = interpolate(
        scrollX.value,
        inputRange,
        [-22, 0, 22],
        Extrapolation.CLAMP
      );
      const opacity = interpolate(
        scrollX.value,
        inputRange,
        [0.25, 1, 0.25],
        Extrapolation.CLAMP
      );
      return {
        opacity,
        transform: [{ translateX }],
      };
    }, [index, safeWidth, reducedMotion]);

    // Millimetric parallax: transparent figure glides at a distinct speed over the giant headline
    const figureAnimatedStyle = useAnimatedStyle(() => {
      if (reducedMotion || safeWidth <= 0) {
        return { opacity: 1, transform: [{ translateX: 0 }] };
      }
      const inputRange = [
        (index - 1) * safeWidth,
        index * safeWidth,
        (index + 1) * safeWidth,
      ];
      const translateX = interpolate(
        scrollX.value,
        inputRange,
        [safeWidth * 0.16, 0, -safeWidth * 0.16],
        Extrapolation.CLAMP
      );
      const opacity = interpolate(
        scrollX.value,
        inputRange,
        [0.45, 1, 0.45],
        Extrapolation.CLAMP
      );
      return {
        opacity,
        transform: [{ translateX }],
      };
    }, [index, safeWidth, reducedMotion]);

    return (
      <View style={[styles.slide, { width: safeWidth, height: safeHeight }]}>
        {/* Layer 1 (zIndex: 1): Massive Swiss Stacked Uppercase Headline */}
        <Animated.View
          style={[
            styles.headlineContainer,
            { top: topInset + 56 },
            headlineAnimatedStyle,
          ]}
          pointerEvents="none"
        >
          {headlineLines.map((line, lineIdx) => (
            <Text
              key={`${index}-${lineIdx}`}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
              maxFontSizeMultiplier={1.15}
              style={[
                styles.headlineLine,
                {
                  color: textColor,
                  fontSize: headlineFontSize,
                  lineHeight: headlineLineHeight,
                  letterSpacing: headlineTracking,
                },
              ]}
            >
              {line}
            </Text>
          ))}
        </Animated.View>

        {/* Optional Editorial Brand Anchor cleanly visible on lower-left (never clipped) */}
        {showWatermark && !isCompactHeight ? (
          <View
            style={[
              styles.watermarkContainer,
              { bottom: watermarkBottom },
            ]}
            pointerEvents="none"
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              maxFontSizeMultiplier={1.1}
              style={[
                styles.watermarkText,
                {
                  color: watermarkColor,
                  fontSize: watermarkFontSize,
                },
              ]}
            >
              Focal.
            </Text>
          </View>
        ) : null}

        {/* Layer 2 (zIndex: 2): Transparent Editorial Character Figure with Overlap & Edge Bleed */}
        <Animated.View
          style={[
            styles.figureLayer,
            {
              width: figureWidth,
              height: figureHeight,
              right: figureRightOffset,
              bottom: -8,
            },
            figureAnimatedStyle,
          ]}
          pointerEvents="none"
        >
          <Image
            source={figureSource}
            resizeMode="contain"
            style={styles.figureImage}
            fadeDuration={0}
          />
        </Animated.View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  slide: {
    position: 'relative',
    overflow: 'hidden',
  },
  headlineContainer: {
    position: 'absolute',
    left: 24,
    right: 24,
    zIndex: 1,
  },
  headlineLine: {
    fontWeight: '900',
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  watermarkContainer: {
    position: 'absolute',
    left: 24,
    zIndex: 3,
    alignItems: 'flex-start',
  },
  watermarkText: {
    fontWeight: '800',
    letterSpacing: -1.6,
    includeFontPadding: false,
  },
  figureLayer: {
    position: 'absolute',
    zIndex: 2,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
  },
  figureImage: {
    width: '100%',
    height: '100%',
  },
});

EditorialPosterSlide.displayName = 'EditorialPosterSlide';
