import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playTickSound } from '../../audio/soundEngine';
import { translations, type Language } from '../../i18n/translations';
import { EditorialPillCta } from './EditorialPillCta';
import { EditorialPosterSlide } from './EditorialPosterSlide';
import type { AppColors, FocusPreferences } from './types';

interface OnboardingScreenProps {
  colors: AppColors;
  initialLanguage: Language;
  onLanguageChange: (language: Language) => void;
  onComplete: (prefs: Partial<FocusPreferences>) => void;
}

interface SlideLayoutSpec {
  source: ImageSourcePropType;
  rightOffset: number;
  widthRatio: number;
  heightRatio: number;
  showWatermark?: boolean;
}

const SLIDE_ASSETS: readonly [SlideLayoutSpec, SlideLayoutSpec, SlideLayoutSpec] = [
  {
    source: require('../../../assets/onboarding/editorial_slide_1.png') as ImageSourcePropType,
    rightOffset: -14,
    widthRatio: 0.64,
    heightRatio: 0.68,
    showWatermark: true,
  },
  {
    source: require('../../../assets/onboarding/editorial_slide_2.png') as ImageSourcePropType,
    rightOffset: -30,
    widthRatio: 0.80,
    heightRatio: 0.64,
  },
  {
    source: require('../../../assets/onboarding/editorial_slide_3.png') as ImageSourcePropType,
    rightOffset: -20,
    widthRatio: 0.68,
    heightRatio: 0.68,
  },
];

const TOTAL_STEPS = SLIDE_ASSETS.length;

interface ManifestoLayerProps {
  index: number;
  isActive: boolean;
  width: number;
  scrollX: SharedValue<number>;
  text: string;
  color: string;
  reducedMotion: boolean;
}

const ManifestoLayer: React.FC<ManifestoLayerProps> = React.memo(
  ({ index, isActive, width, scrollX, text, color, reducedMotion }) => {
    const safeWidth = Math.max(width, 320);

    const animatedStyle = useAnimatedStyle(() => {
      const inputRange = [
        (index - 1) * safeWidth,
        index * safeWidth,
        (index + 1) * safeWidth,
      ];
      const opacity = interpolate(
        scrollX.value,
        inputRange,
        [0, 1, 0],
        Extrapolation.CLAMP
      );
      if (reducedMotion) {
        return { opacity };
      }
      const translateY = interpolate(
        scrollX.value,
        inputRange,
        [8, 0, -8],
        Extrapolation.CLAMP
      );
      return {
        opacity,
        transform: [{ translateY }],
      };
    }, [index, safeWidth, reducedMotion]);

    return (
      <Animated.View
        style={[styles.manifestoOverlay, animatedStyle]}
        pointerEvents="none"
        accessibilityElementsHidden={!isActive}
        importantForAccessibility={isActive ? 'yes' : 'no-hide-descendants'}
      >
        <Text
          numberOfLines={3}
          maxFontSizeMultiplier={1.2}
          style={[styles.manifestoText, { color }]}
        >
          {text}
        </Text>
      </Animated.View>
    );
  }
);

ManifestoLayer.displayName = 'ManifestoLayer';

export const OnboardingScreen: React.FC<OnboardingScreenProps> = React.memo(
  ({ colors, initialLanguage, onLanguageChange, onComplete }) => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const reducedMotion = Boolean(useReducedMotion());
    const scrollRef = useRef<Animated.ScrollView>(null);

    const [step, setStep] = useState(0);
    const [language, setLanguage] = useState<Language>(initialLanguage);

    const scrollX = useSharedValue(0);
    const lastStepSV = useSharedValue(0);
    const t = translations[language];
    const editorialSlides = t.onboarding.editorial.slides;

    const isDark = useMemo(() => {
      const hex = colors.background.replace('#', '');
      if (hex.length !== 6) return true;
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return r * 0.299 + g * 0.587 + b * 0.114 < 128;
    }, [colors.background]);

    const watermarkColor = isDark
      ? 'rgba(245, 245, 247, 0.92)'
      : 'rgba(29, 29, 31, 0.90)';

    const triggerTick = useCallback(async () => {
      try {
        if (Platform.OS !== 'web') {
          await Haptics.selectionAsync();
        }
        await playTickSound();
      } catch {
        // Non-critical feedback error
      }
    }, []);

    const triggerStepChangeHaptic = useCallback(() => {
      if (Platform.OS === 'web') return;
      Haptics.selectionAsync().catch(() => {});
    }, []);

    const handleStepChange = useCallback(
      (nextStep: number) => {
        setStep((prev) => {
          if (prev === nextStep) return prev;
          triggerStepChangeHaptic();
          return nextStep;
        });
      },
      [triggerStepChangeHaptic]
    );

    const stepRef = useRef(step);
    stepRef.current = step;

    // Re-align scroll offset cleanly on rotation, foldable unfold, or split-screen resize
    useEffect(() => {
      if (width > 0 && stepRef.current > 0) {
        scrollRef.current?.scrollTo({
          x: stepRef.current * width,
          animated: false,
        });
      }
    }, [width]);

    const scrollHandler = useAnimatedScrollHandler({
      onScroll: (event) => {
        scrollX.value = event.contentOffset.x;
        if (width > 0) {
          const currentStep = Math.max(
            0,
            Math.min(TOTAL_STEPS - 1, Math.round(event.contentOffset.x / width))
          );
          if (currentStep !== lastStepSV.get()) {
            lastStepSV.set(currentStep);
            runOnJS(handleStepChange)(currentStep);
          }
        }
      },
    });

    const toggleLanguage = useCallback(() => {
      const nextLanguage: Language = language === 'tr' ? 'en' : 'tr';
      setLanguage(nextLanguage);
      onLanguageChange(nextLanguage);
      void triggerTick();
    }, [language, onLanguageChange, triggerTick]);

    const finish = useCallback(() => {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
      }
      onComplete({
        sessionMinutes: 25,
        notificationsEnabled: false,
        hapticsEnabled: true,
        soundEnabled: true,
        ambientSound: 'none',
        language,
      });
    }, [language, onComplete]);

    const handlePrimaryCtaPress = useCallback(() => {
      if (step < TOTAL_STEPS - 1) {
        const nextStep = step + 1;
        setStep(nextStep);
        scrollRef.current?.scrollTo({
          x: nextStep * width,
          animated: !reducedMotion,
        });
        void triggerTick();
        return;
      }
      finish();
    }, [step, width, reducedMotion, triggerTick, finish]);

    const ctaAccessibilityLabel =
      step === TOTAL_STEPS - 1
        ? t.onboarding.editorial.startAria
        : t.onboarding.editorial.nextAria;

    const topOffset = Math.max(insets.top + 12, 24);
    const bottomPadding = Math.max(insets.bottom + 22, 32);

    return (
      <View
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        {/* Minimal Safe-Area Header */}
        <View style={[styles.topBar, { top: topOffset }]}>
          <Text
            style={[styles.brandMark, { color: colors.primary }]}
            maxFontSizeMultiplier={1.15}
          >
            FOCAL.
          </Text>

          <View style={styles.topBarActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.drawer.aria.languageSwitch}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 6 }}
              onPress={toggleLanguage}
              style={({ pressed }) => [
                styles.topActionBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[styles.topActionLabel, { color: colors.secondary }]}
                maxFontSizeMultiplier={1.15}
              >
                {language.toUpperCase()}
              </Text>
            </Pressable>

            {step < TOTAL_STEPS - 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.onboarding.skip}
                hitSlop={{ top: 12, bottom: 12, left: 6, right: 8 }}
                onPress={finish}
                style={({ pressed }) => [
                  styles.topActionBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[styles.topActionLabel, { color: colors.secondary }]}
                  maxFontSizeMultiplier={1.15}
                >
                  {t.onboarding.skip.toUpperCase()}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Horizontal Editorial Poster Pager */}
        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={scrollHandler}
          style={styles.pager}
        >
          {editorialSlides.map((slideCopy, index) => {
            const asset = SLIDE_ASSETS[index];
            return (
              <EditorialPosterSlide
                key={index}
                index={index}
                width={width}
                height={height}
                topInset={topOffset}
                bottomInset={insets.bottom}
                scrollX={scrollX}
                reducedMotion={reducedMotion}
                headlineLines={slideCopy.headlineLines}
                figureSource={asset.source}
                figureRightOffset={asset.rightOffset}
                figureWidthRatio={asset.widthRatio}
                figureHeightRatio={asset.heightRatio}
                textColor={colors.primary}
                watermarkColor={watermarkColor}
                showWatermark={asset.showWatermark}
              />
            );
          })}
        </Animated.ScrollView>

        {/* Bottom Editorial Bar: Left Manifesto + Right Tactile Pill CTA (Zero Pagination Dots) */}
        <View
          style={[styles.bottomBar, { paddingBottom: bottomPadding }]}
          pointerEvents="box-none"
        >
          <View style={styles.manifestoSlot} pointerEvents="none">
            {editorialSlides.map((slideCopy, index) => (
              <ManifestoLayer
                key={`manifesto-${index}`}
                index={index}
                isActive={index === step}
                width={width}
                scrollX={scrollX}
                text={slideCopy.manifesto}
                color={colors.secondary}
                reducedMotion={reducedMotion}
              />
            ))}
          </View>

          <EditorialPillCta
            onPress={handlePrimaryCtaPress}
            accessibilityLabel={ctaAccessibilityLabel}
            isFinalStep={step === TOTAL_STEPS - 1}
            isDark={isDark}
            accentColor={colors.accent}
            reducedMotion={reducedMotion}
          />
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    left: 24,
    right: 24,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  brandMark: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  topActionBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topActionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  pager: {
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 16,
    zIndex: 20,
  },
  manifestoSlot: {
    flex: 1,
    minHeight: 54,
    justifyContent: 'flex-end',
    position: 'relative',
  },
  manifestoOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 4,
  },
  manifestoText: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 15,
    letterSpacing: 1.0,
    textTransform: 'uppercase',
  },
  pressed: {
    opacity: 0.55,
  },
});

OnboardingScreen.displayName = 'OnboardingScreen';
