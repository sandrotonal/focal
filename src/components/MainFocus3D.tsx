import React, { useEffect, useId, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import { MechanicalDigitRoll } from './timer/MechanicalDigitRoll';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_BREATHE = Easing.inOut(Easing.sin);

const DIAL_SIZE = 320;
const CENTER = DIAL_SIZE / 2;
const CORE_RADIUS = 92;
const PROGRESS_RADIUS = 99;
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RADIUS;
const RESET_PULL_THRESHOLD = 112;

/**
 * Generates a closed, ultra-smooth harmonic polar wave SVG path using Catmull-Rom -> cubic Bezier.
 * Produces authentic sculptural fluid lobes (Apple Siri / Watch Mindfulness style) rather than plain circles.
 */
function buildHarmonicWavePath(
  baseRadius: number,
  amp1: number,
  freq1: number,
  phase1: number,
  amp2: number,
  freq2: number,
  phase2: number,
  samples = 48
): string {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < samples; i++) {
    const theta = (i / samples) * Math.PI * 2;
    const r =
      baseRadius +
      amp1 * Math.sin(freq1 * theta + phase1) +
      amp2 * Math.cos(freq2 * theta + phase2);
    pts.push({
      x: CENTER + Math.cos(theta) * r,
      y: CENTER + Math.sin(theta) * r,
    });
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < samples; i++) {
    const p0 = pts[(i - 1 + samples) % samples];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % samples];
    const p3 = pts[(i + 2) % samples];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return `${d} Z`;
}

// 3 mathematically sculpted harmonic fluid ribbons (3-lobe, 4-lobe, and 5-lobe interference patterns)
const HARMONIC_WAVE_1 = buildHarmonicWavePath(128, 12.5, 3, 0.2, 4.5, 5, 1.1);
const HARMONIC_WAVE_2 = buildHarmonicWavePath(122, 10.5, 4, 1.4, 5.0, 2, 0.4);
const HARMONIC_WAVE_3 = buildHarmonicWavePath(116, 9.0, 5, 2.2, 4.0, 3, 0.7);
// Thin luminous silk contour ribbon orbiting inside the waves
const SILK_RIBBON_PATH = buildHarmonicWavePath(126, 13.0, 3, 0.8, 3.5, 6, 0.3);

interface AuraPalette {
  haloInner: string;
  haloMid: string;
  wave1Start: string;
  wave1End: string;
  wave1Stroke: string;
  wave2Start: string;
  wave2End: string;
  wave2Stroke: string;
  wave3Start: string;
  wave3End: string;
  silkStroke: string;
  coreFillCenter: string;
  coreFillEdge: string;
  coreBorder: string;
  coreSpecular: string;
  arcStart: string;
  arcMid: string;
  arcEnd: string;
  bloomOpacity: number;
  idleOpacity: number;
}

function getAuraPalette(isDark: boolean, isBreak: boolean): AuraPalette {
  if (isBreak) {
    return isDark
      ? {
          haloInner: '#30D158',
          haloMid: '#0A84FF',
          wave1Start: '#30D158',
          wave1End: '#0A84FF',
          wave1Stroke: 'rgba(100, 210, 255, 0.45)',
          wave2Start: '#64D2FF',
          wave2End: '#30D158',
          wave2Stroke: 'rgba(48, 209, 88, 0.42)',
          wave3Start: '#5AC8FA',
          wave3End: '#32D74B',
          silkStroke: 'rgba(190, 255, 224, 0.55)',
          coreFillCenter: '#182120',
          coreFillEdge: '#101416',
          coreBorder: 'rgba(255, 255, 255, 0.16)',
          coreSpecular: 'rgba(255, 255, 255, 0.22)',
          arcStart: '#64D2FF',
          arcMid: '#30D158',
          arcEnd: '#5AC8FA',
          bloomOpacity: 0.84,
          idleOpacity: 0.34,
        }
      : {
          haloInner: '#34C759',
          haloMid: '#32ADE6',
          wave1Start: '#34C759',
          wave1End: '#007AFF',
          wave1Stroke: 'rgba(50, 173, 230, 0.48)',
          wave2Start: '#32ADE6',
          wave2End: '#34C759',
          wave2Stroke: 'rgba(52, 199, 89, 0.45)',
          wave3Start: '#5AC8FA',
          wave3End: '#30B0C7',
          silkStroke: 'rgba(0, 122, 255, 0.36)',
          coreFillCenter: '#FFFFFF',
          coreFillEdge: '#F2F6F5',
          coreBorder: 'rgba(29, 29, 31, 0.10)',
          coreSpecular: 'rgba(255, 255, 255, 0.95)',
          arcStart: '#32ADE6',
          arcMid: '#34C759',
          arcEnd: '#007AFF',
          bloomOpacity: 0.62,
          idleOpacity: 0.25,
        };
  }

  return isDark
    ? {
        haloInner: '#0A84FF',
        haloMid: '#5E5CE6',
        wave1Start: '#0A84FF',
        wave1End: '#5E5CE6',
        wave1Stroke: 'rgba(100, 210, 255, 0.52)',
        wave2Start: '#64D2FF',
        wave2End: '#BF5AF2',
        wave2Stroke: 'rgba(191, 90, 242, 0.42)',
        wave3Start: '#5E5CE6',
        wave3End: '#0A84FF',
        silkStroke: 'rgba(170, 224, 255, 0.58)',
        coreFillCenter: '#191C26',
        coreFillEdge: '#101217',
        coreBorder: 'rgba(255, 255, 255, 0.18)',
        coreSpecular: 'rgba(255, 255, 255, 0.24)',
        arcStart: '#64D2FF',
        arcMid: '#0A84FF',
        arcEnd: '#9A7BFF',
        bloomOpacity: 0.88,
        idleOpacity: 0.36,
      }
    : {
        haloInner: '#007AFF',
        haloMid: '#5856D6',
        wave1Start: '#007AFF',
        wave1End: '#5856D6',
        wave1Stroke: 'rgba(0, 122, 255, 0.48)',
        wave2Start: '#32ADE6',
        wave2End: '#AF52DE',
        wave2Stroke: 'rgba(88, 86, 214, 0.44)',
        wave3Start: '#5856D6',
        wave3End: '#007AFF',
        silkStroke: 'rgba(0, 98, 204, 0.42)',
        coreFillCenter: '#FFFFFF',
        coreFillEdge: '#F2F5FC',
        coreBorder: 'rgba(29, 29, 31, 0.10)',
        coreSpecular: 'rgba(255, 255, 255, 0.95)',
        arcStart: '#32ADE6',
        arcMid: '#007AFF',
        arcEnd: '#5856D6',
        bloomOpacity: 0.64,
        idleOpacity: 0.26,
      };
}

export type MainFocus3DProps = {
  isRunning: boolean;
  elapsedText: string;
  progress: number;
  accentColor: string;
  primaryColor: string;
  mutedColor: string;
  hairlineColor: string;
  surfaceColor?: string;
  translateY: SharedValue<number>;
  reducedMotion: boolean;
  stageLabel?: string;
  isBreak?: boolean;
};

export const MainFocus3D: React.FC<MainFocus3DProps> = React.memo(function MainFocus3D({
  isRunning,
  elapsedText,
  progress,
  accentColor,
  primaryColor,
  mutedColor,
  surfaceColor = '#111215',
  translateY,
  reducedMotion,
  stageLabel,
  isBreak = false,
}) {
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const ids = useMemo(
    () => ({
      auraHalo: `${uid}-auraHalo`,
      waveGrad1: `${uid}-waveGrad1`,
      waveGrad2: `${uid}-waveGrad2`,
      waveGrad3: `${uid}-waveGrad3`,
      resetGlow: `${uid}-resetGlow`,
      coreSurface: `${uid}-coreSurface`,
      activeArcGrad: `${uid}-activeArcGrad`,
    }),
    [uid]
  );

  const clampedProgress = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));

  const isDark = useMemo(() => {
    const hex = surfaceColor.replace('#', '');
    if (hex.length !== 6) return true;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return r * 0.299 + g * 0.587 + b * 0.114 < 128;
  }, [surfaceColor]);

  const palette = useMemo(() => getAuraPalette(isDark, isBreak), [isDark, isBreak]);

  // Physical wave & core shared values (all GPU transform + opacity + SVG strokeDashoffset)
  const bloom = useSharedValue(isRunning ? 1 : 0);
  const breathA = useSharedValue(0);
  const breathB = useSharedValue(0);
  const beatImpulse = useSharedValue(0);
  const rot1 = useSharedValue(0);
  const rot2 = useSharedValue(90);
  const rot3 = useSharedValue(210);
  const rotSilk = useSharedValue(45);
  const rippleProgress = useSharedValue(0);
  const rippleOpacity = useSharedValue(0);
  const smoothProgress = useSharedValue(clampedProgress);

  const prevRunningRef = useRef(isRunning);
  const prevProgressRef = useRef(clampedProgress);
  const prevTextRef = useRef(elapsedText);

  // Subtle physical wave resonance on every second tick (gives tactile mechanical life!)
  useEffect(() => {
    if (elapsedText === prevTextRef.current) return;
    prevTextRef.current = elapsedText;
    if (!isRunning || reducedMotion) return;

    beatImpulse.set(
      withSequence(
        withTiming(1, { duration: 140, easing: EASE_OUT }),
        withTiming(0, { duration: 640, easing: EASE_OUT })
      )
    );
  }, [beatImpulse, elapsedText, isRunning, reducedMotion]);

  // Smooth session progress sweep around the luminous core
  useEffect(() => {
    const prev = prevProgressRef.current;
    prevProgressRef.current = clampedProgress;
    const isReset = clampedProgress === 0 || clampedProgress < prev - 0.02;

    if (reducedMotion) {
      cancelAnimation(smoothProgress);
      smoothProgress.set(clampedProgress);
      return;
    }

    if (isReset) {
      smoothProgress.set(withTiming(clampedProgress, { duration: 420, easing: EASE_OUT }));
    } else if (isRunning) {
      smoothProgress.set(withTiming(clampedProgress, { duration: 960, easing: Easing.linear }));
    } else {
      smoothProgress.set(withTiming(clampedProgress, { duration: 240, easing: EASE_OUT }));
    }
  }, [clampedProgress, isRunning, reducedMotion, smoothProgress]);

  // Living Harmonic Wave Bloom & Counter-Rotation Physics
  useEffect(() => {
    const wasRunning = prevRunningRef.current;
    prevRunningRef.current = isRunning;

    if (reducedMotion) {
      cancelAnimation(breathA);
      cancelAnimation(breathB);
      cancelAnimation(beatImpulse);
      cancelAnimation(rippleProgress);
      cancelAnimation(rippleOpacity);
      cancelAnimation(rot1);
      cancelAnimation(rot2);
      cancelAnimation(rot3);
      cancelAnimation(rotSilk);
      breathA.set(0);
      breathB.set(0);
      beatImpulse.set(0);
      rippleOpacity.set(0);
      bloom.set(withTiming(isRunning ? 1 : 0, { duration: 160, easing: EASE_OUT }));
      return;
    }

    if (isRunning) {
      // Weighted physical spring bloom on Start
      bloom.set(
        withSpring(1, {
          duration: 500,
          dampingRatio: 0.76,
        })
      );

      // Single crisp luminous energy wave on Start commit
      if (!wasRunning) {
        cancelAnimation(rippleProgress);
        cancelAnimation(rippleOpacity);
        rippleProgress.set(0);
        rippleOpacity.set(isDark ? 0.68 : 0.50);
        rippleProgress.set(withTiming(1, { duration: 700, easing: EASE_OUT }));
        rippleOpacity.set(withTiming(0, { duration: 700, easing: EASE_OUT }));
      }

      // Dual-frequency organic breathing (creates fluid non-repeating wave interference)
      breathA.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 2600, easing: EASE_BREATHE }),
            withTiming(0, { duration: 2600, easing: EASE_BREATHE })
          ),
          -1,
          false
        )
      );
      breathB.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 3500, easing: EASE_BREATHE }),
            withTiming(0, { duration: 3500, easing: EASE_BREATHE })
          ),
          -1,
          false
        )
      );

      // Harmonic counter-rotation from exact current angles (seamless resume!)
      const r1 = rot1.get() % 360;
      const r2 = rot2.get() % 360;
      const r3 = rot3.get() % 360;
      const rs = rotSilk.get() % 360;
      rot1.set(r1);
      rot2.set(r2);
      rot3.set(r3);
      rotSilk.set(rs);

      rot1.set(withRepeat(withTiming(r1 + 360, { duration: 9500, easing: Easing.linear }), -1, false));
      rot2.set(withRepeat(withTiming(r2 - 360, { duration: 14000, easing: Easing.linear }), -1, false));
      rot3.set(withRepeat(withTiming(r3 + 360, { duration: 19500, easing: Easing.linear }), -1, false));
      rotSilk.set(withRepeat(withTiming(rs - 360, { duration: 7500, easing: Easing.linear }), -1, false));
    } else {
      cancelAnimation(rot1);
      cancelAnimation(rot2);
      cancelAnimation(rot3);
      cancelAnimation(rotSilk);
      cancelAnimation(breathB);
      cancelAnimation(beatImpulse);
      beatImpulse.set(withTiming(0, { duration: 180, easing: EASE_OUT }));

      bloom.set(
        withSpring(0, {
          duration: 540,
          dampingRatio: 0.88,
        })
      );

      breathA.set(
        withRepeat(
          withSequence(
            withTiming(0.4, { duration: 3600, easing: EASE_BREATHE }),
            withTiming(0, { duration: 3600, easing: EASE_BREATHE })
          ),
          -1,
          false
        )
      );
      breathB.set(withTiming(0, { duration: 320, easing: EASE_OUT }));
    }
  }, [
    beatImpulse,
    bloom,
    breathA,
    breathB,
    isDark,
    isRunning,
    reducedMotion,
    rippleOpacity,
    rippleProgress,
    rot1,
    rot2,
    rot3,
    rotSilk,
  ]);

  useEffect(() => {
    return () => {
      cancelAnimation(bloom);
      cancelAnimation(breathA);
      cancelAnimation(breathB);
      cancelAnimation(beatImpulse);
      cancelAnimation(rot1);
      cancelAnimation(rot2);
      cancelAnimation(rot3);
      cancelAnimation(rotSilk);
      cancelAnimation(rippleProgress);
      cancelAnimation(rippleOpacity);
      cancelAnimation(smoothProgress);
    };
  }, [
    beatImpulse,
    bloom,
    breathA,
    breathB,
    rippleOpacity,
    rippleProgress,
    rot1,
    rot2,
    rot3,
    rotSilk,
    smoothProgress,
  ]);

  // Ambient deep radial halo reacting to breathing + gesture drag inertia
  const haloStyle = useAnimatedStyle(() => {
    const b = bloom.get();
    const br = breathA.get();
    const pull = Math.abs(translateY.get());
    const dragExpand = interpolate(pull, [0, RESET_PULL_THRESHOLD], [0, 0.06], Extrapolation.CLAMP);
    const scale = interpolate(b, [0, 1], [0.80, 1.0]) + br * 0.08 + dragExpand;
    const opacity = interpolate(b, [0, 1], [palette.idleOpacity, palette.bloomOpacity]) + br * 0.08;
    return {
      opacity: Math.min(1, opacity),
      transform: [{ scale }],
    };
  }, [palette.bloomOpacity, palette.idleOpacity]);

  // Wave 1 (3-lobe primary harmonic wave with subtle vertical drag inertia lag)
  const wave1Style = useAnimatedStyle(() => {
    const b = bloom.get();
    const br = breathA.get();
    const beat = beatImpulse.get();
    const lagY = -translateY.get() * 0.14;
    const scale = interpolate(b, [0, 1], [0.76, 0.98]) + br * 0.06 + beat * 0.018;
    const opacity = interpolate(b, [0, 1], [palette.idleOpacity * 0.85, palette.bloomOpacity * 0.86]);
    return {
      opacity,
      transform: [{ translateY: lagY }, { scale }, { rotate: `${rot1.get()}deg` }],
    };
  }, [palette.bloomOpacity, palette.idleOpacity]);

  // Wave 2 (4-lobe counter-rotating iridescent wave)
  const wave2Style = useAnimatedStyle(() => {
    const b = bloom.get();
    const br = breathB.get();
    const beat = beatImpulse.get();
    const lagY = -translateY.get() * 0.09;
    const scale = interpolate(b, [0, 1], [0.74, 0.95]) + br * 0.075 + beat * 0.026;
    const opacity = interpolate(b, [0, 1], [palette.idleOpacity * 0.65, palette.bloomOpacity * 0.74]);
    return {
      opacity,
      transform: [{ translateY: lagY }, { scale }, { rotate: `${rot2.get()}deg` }],
    };
  }, [palette.bloomOpacity, palette.idleOpacity]);

  // Wave 3 (5-lobe inner kinetic fluid core wave)
  const wave3Style = useAnimatedStyle(() => {
    const b = bloom.get();
    const br = (breathA.get() + breathB.get()) * 0.5;
    const beat = beatImpulse.get();
    const scale = interpolate(b, [0, 1], [0.72, 0.92]) + br * 0.055 + beat * 0.032;
    const opacity = interpolate(b, [0, 1], [palette.idleOpacity * 0.52, palette.bloomOpacity * 0.65]);
    return {
      opacity,
      transform: [{ scale }, { rotate: `${rot3.get()}deg` }],
    };
  }, [palette.bloomOpacity, palette.idleOpacity]);

  // Luminous Silk Contour Ribbon (razor-crisp physical edge gliding around the aura)
  const silkRibbonStyle = useAnimatedStyle(() => {
    const b = bloom.get();
    const beat = beatImpulse.get();
    const scale = interpolate(b, [0, 1], [0.78, 0.97]) + beat * 0.022;
    const opacity = interpolate(b, [0, 1], [0.12, 0.78]);
    return {
      opacity,
      transform: [{ scale }, { rotate: `${rotSilk.get()}deg` }],
    };
  });

  // One-shot expanding light ripple on Start
  const rippleStyle = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: 0 };
    const p = rippleProgress.get();
    return {
      opacity: rippleOpacity.get(),
      transform: [{ scale: interpolate(p, [0, 1], [0.82, 1.26]) }],
    };
  }, [reducedMotion]);

  // Crimson Reset Tension Glow when pulling down
  const resetGlowStyle = useAnimatedStyle(() => {
    const pull = Math.max(0, translateY.get());
    const opacity = interpolate(pull, [18, RESET_PULL_THRESHOLD], [0, 0.6], Extrapolation.CLAMP);
    const scale = interpolate(pull, [18, RESET_PULL_THRESHOLD], [0.92, 1.08], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ scale }],
    };
  });

  // Luminous session progress arc hugging the core orb
  const progressArcProps = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, smoothProgress.get()));
    return {
      strokeDashoffset: PROGRESS_CIRCUMFERENCE * (1 - p),
      strokeOpacity: p <= 0.001 ? 0 : 1,
    };
  });

  // Glowing starlight tip riding the leading head of the progress arc
  const progressTipStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, smoothProgress.get()));
    return {
      opacity: p <= 0.002 ? 0 : 1,
      transform: [{ rotate: `${p * 360}deg` }],
    };
  });

  // Core subtle presence lift
  const corePresenceStyle = useAnimatedStyle(() => {
    const b = bloom.get();
    const scale = reducedMotion ? 1 : interpolate(b, [0, 1], [0.975, 1.0]);
    return {
      transform: [{ scale }],
    };
  }, [reducedMotion]);

  return (
    <View style={styles.container}>
      {/* Layer 1: Deep Ambient Atmospheric Radial Halo */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, haloStyle]}>
        <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
          <Defs>
            <RadialGradient id={ids.auraHalo} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={palette.haloInner} stopOpacity="0.62" />
              <Stop offset="56%" stopColor={palette.haloMid} stopOpacity="0.24" />
              <Stop offset="84%" stopColor={palette.haloInner} stopOpacity="0.05" />
              <Stop offset="100%" stopColor={palette.haloInner} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={CENTER} cy={CENTER} r={158} fill={`url(#${ids.auraHalo})`} />
        </Svg>
      </Animated.View>

      {/* Layer 2A: Sculpted 3-Lobe Harmonic Fluid Wave */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wave1Style]}>
        <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
          <Defs>
            <LinearGradient id={ids.waveGrad1} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={palette.wave1Start} stopOpacity="0.62" />
              <Stop offset="100%" stopColor={palette.wave1End} stopOpacity="0.14" />
            </LinearGradient>
          </Defs>
          <Path
            d={HARMONIC_WAVE_1}
            fill={`url(#${ids.waveGrad1})`}
            stroke={palette.wave1Stroke}
            strokeWidth={1.25}
          />
        </Svg>
      </Animated.View>

      {/* Layer 2B: Counter-Rotating 4-Lobe Iridescent Fluid Wave */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wave2Style]}>
        <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
          <Defs>
            <LinearGradient id={ids.waveGrad2} x1="100%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={palette.wave2Start} stopOpacity="0.54" />
              <Stop offset="100%" stopColor={palette.wave2End} stopOpacity="0.12" />
            </LinearGradient>
          </Defs>
          <Path
            d={HARMONIC_WAVE_2}
            fill={`url(#${ids.waveGrad2})`}
            stroke={palette.wave2Stroke}
            strokeWidth={1.1}
          />
        </Svg>
      </Animated.View>

      {/* Layer 2C: Inner 5-Lobe Harmonic Shimmer Wave */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wave3Style]}>
        <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
          <Defs>
            <LinearGradient id={ids.waveGrad3} x1="50%" y1="0%" x2="50%" y2="100%">
              <Stop offset="0%" stopColor={palette.wave3Start} stopOpacity="0.46" />
              <Stop offset="100%" stopColor={palette.wave3End} stopOpacity="0.08" />
            </LinearGradient>
          </Defs>
          <Path d={HARMONIC_WAVE_3} fill={`url(#${ids.waveGrad3})`} />
        </Svg>
      </Animated.View>

      {/* Layer 2D: Crisp Luminous Silk Wave Ribbon (Apple Siri edge highlight) */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, silkRibbonStyle]}>
        <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
          <Path
            d={SILK_RIBBON_PATH}
            fill="none"
            stroke={palette.silkStroke}
            strokeWidth={1.35}
          />
        </Svg>
      </Animated.View>

      {/* One-Shot Luminous Energy Ripple on Start */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ignitionRipple,
          { borderColor: palette.arcStart },
          rippleStyle,
        ]}
      />

      {/* Crimson Reset Tension Glow (only visible while pulling down to reset) */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, resetGlowStyle]}>
        <Svg width={DIAL_SIZE} height={DIAL_SIZE} viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
          <Defs>
            <RadialGradient id={ids.resetGlow} cx="50%" cy="50%" r="50%">
              <Stop offset="55%" stopColor="#FF453A" stopOpacity="0.48" />
              <Stop offset="100%" stopColor="#FF453A" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={CENTER} cy={CENTER} r={148} fill={`url(#${ids.resetGlow})`} />
        </Svg>
      </Animated.View>

      {/* Layer 3: Sculpted Luminous Core Sphere + Gradient Progress Ring */}
      <Animated.View style={[styles.coreWrapper, corePresenceStyle]}>
        <Svg
          width={DIAL_SIZE}
          height={DIAL_SIZE}
          viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Defs>
            <RadialGradient id={ids.coreSurface} cx="36%" cy="28%" r="72%">
              <Stop offset="0%" stopColor={palette.coreFillCenter} stopOpacity="0.98" />
              <Stop offset="100%" stopColor={palette.coreFillEdge} stopOpacity="1" />
            </RadialGradient>
          </Defs>

          {/* Sculpted inner sphere with crisp specular rim */}
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={CORE_RADIUS}
            fill={`url(#${ids.coreSurface})`}
            stroke={palette.coreBorder}
            strokeWidth={1.25}
          />
          {/* Subtle top-left specular inner rim */}
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={CORE_RADIUS - 1.5}
            fill="none"
            stroke={palette.coreSpecular}
            strokeWidth={0.8}
            strokeDasharray={`${Math.round(Math.PI * CORE_RADIUS * 0.45)} ${Math.round(
              2 * Math.PI * CORE_RADIUS
            )}`}
            transform={`rotate(-145 ${CENTER} ${CENTER})`}
          />

          {/* Subtle progress track */}
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={PROGRESS_RADIUS}
            stroke={palette.coreBorder}
            strokeWidth={1.75}
            fill="none"
          />
        </Svg>

        {/* Smooth Gradient Progress Arc starting cleanly at 12 o'clock */}
        <Svg
          width={DIAL_SIZE}
          height={DIAL_SIZE}
          viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
          style={[StyleSheet.absoluteFill, styles.arcRotate]}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id={ids.activeArcGrad} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={palette.arcStart} />
              <Stop offset="50%" stopColor={palette.arcMid} />
              <Stop offset="100%" stopColor={palette.arcEnd} />
            </LinearGradient>
          </Defs>
          <AnimatedCircle
            cx={CENTER}
            cy={CENTER}
            r={PROGRESS_RADIUS}
            stroke={`url(#${ids.activeArcGrad})`}
            strokeWidth={3.25}
            strokeLinecap="round"
            strokeDasharray={PROGRESS_CIRCUMFERENCE}
            fill="none"
            animatedProps={progressArcProps}
          />
        </Svg>

        {/* Luminous Starlight Tip Riding the Progress Arc */}
        <Animated.View
          pointerEvents="none"
          style={[styles.orbitLayer, progressTipStyle]}
        >
          <View
            style={[
              styles.starlightHalo,
              { backgroundColor: `${palette.arcStart}55` },
            ]}
          />
          <View
            style={[
              styles.starlightDot,
              {
                backgroundColor: isDark ? '#FFFFFF' : palette.arcMid,
                borderColor: palette.arcStart,
              },
            ]}
          />
        </Animated.View>

        {/* Layer 4: Tightly Kerned 3D Drum Mechanical Digit Roll & Status Telemetry */}
        <View style={styles.content} pointerEvents="none">
          {stageLabel ? (
            <Text
              style={[
                styles.telemetryHeader,
                { color: isBreak ? accentColor : mutedColor },
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {stageLabel}
            </Text>
          ) : null}

          <MechanicalDigitRoll
            text={elapsedText}
            color={primaryColor}
            isDark={isDark}
            isRunning={isRunning}
            reducedMotion={reducedMotion}
          />
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coreWrapper: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arcRotate: {
    transform: [{ rotate: '-90deg' }],
  },
  ignitionRipple: {
    position: 'absolute',
    width: PROGRESS_RADIUS * 2,
    height: PROGRESS_RADIUS * 2,
    borderRadius: PROGRESS_RADIUS,
    borderWidth: 2,
  },
  orbitLayer: {
    position: 'absolute',
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    alignItems: 'center',
  },
  starlightHalo: {
    position: 'absolute',
    top: CENTER - PROGRESS_RADIUS - 8,
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  starlightDot: {
    position: 'absolute',
    top: CENTER - PROGRESS_RADIUS - 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    maxWidth: 170,
  },
  telemetryHeader: {
    fontFamily: 'System',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
});

MainFocus3D.displayName = 'MainFocus3D';
