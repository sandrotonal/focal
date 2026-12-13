import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export interface UseFlipToFocusOptions {
  enabled: boolean;
  isRunning: boolean;
  onTriggerStart: () => void;
  debounceMs?: number;
}

export interface UseFlipToFocusResult {
  isFaceDown: boolean;
  isAvailable: boolean;
}

/**
 * Determines whether the 3-axis accelerometer vector matches a flat face-down placement on a desk.
 * X and Y represent horizontal tilt; Z represents gravitational pull perpendicular to screen.
 */
export function isDeviceFaceDown(x: number, y: number, z: number): boolean {
  return Math.abs(x) < 0.38 && Math.abs(y) < 0.38 && z > 0.72;
}

/**
 * Face-down hold tracking. Pure so the edge cases (re-arm after a finished session, debounce)
 * are unit-testable without a sensor.
 */
export interface FlipTrackerState {
  faceDownSince: number | null;
  armed: boolean;
}

export function advanceFlipTracker(
  state: FlipTrackerState,
  isFaceDown: boolean,
  isRunning: boolean,
  now: number,
  debounceMs: number
): { state: FlipTrackerState; shouldStart: boolean } {
  if (!isFaceDown) {
    // Lifting the phone re-arms the trigger.
    return { state: { faceDownSince: null, armed: true }, shouldStart: false };
  }
  if (isRunning || !state.armed) {
    return { state: { faceDownSince: null, armed: state.armed }, shouldStart: false };
  }
  if (state.faceDownSince === null) {
    return { state: { faceDownSince: now, armed: true }, shouldStart: false };
  }
  if (now - state.faceDownSince >= debounceMs) {
    return { state: { faceDownSince: null, armed: false }, shouldStart: true };
  }
  return { state, shouldStart: false };
}

/**
 * Custom hook detecting physical face-down placement of the device on a flat surface.
 * When enabled and timer is idle, holding phone face-down for debounceMs triggers a start callback with haptic feedback.
 * After a session ends the phone must be lifted once before it can trigger again, so a finished
 * session never silently restarts while the phone is still resting face-down.
 */
export function useFlipToFocus({
  enabled,
  isRunning,
  onTriggerStart,
  debounceMs = 1200,
}: UseFlipToFocusOptions): UseFlipToFocusResult {
  const [internalFaceDown, setInternalFaceDown] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);

  const trackerRef = useRef<FlipTrackerState>({ faceDownSince: null, armed: true });
  const isRunningRef = useRef(isRunning);
  const onTriggerStartRef = useRef(onTriggerStart);

  useEffect(() => {
    const wasRunning = isRunningRef.current;
    isRunningRef.current = isRunning;
    if (isRunning || wasRunning) {
      // Started, or a session just ended: the phone must be lifted before the next face-down start.
      trackerRef.current = { faceDownSince: null, armed: false };
    }
  }, [isRunning]);

  useEffect(() => {
    onTriggerStartRef.current = onTriggerStart;
  }, [onTriggerStart]);

  useEffect(() => {
    if (!enabled || Platform.OS === 'web') {
      trackerRef.current = { faceDownSince: null, armed: true };
      return;
    }

    let isMounted = true;
    let subscription: { remove: () => void } | null = null;

    async function initAccelerometer() {
      try {
        const { Accelerometer } = await import('expo-sensors');

        const available = await Accelerometer.isAvailableAsync();
        if (!isMounted) return;
        setIsAvailable(available);

        if (!available) return;

        Accelerometer.setUpdateInterval(300);

        subscription = Accelerometer.addListener(({ x, y, z }) => {
          if (!isMounted) return;

          const isFlatFaceDown = isDeviceFaceDown(x, y, z);
          setInternalFaceDown(isFlatFaceDown);

          const result = advanceFlipTracker(
            trackerRef.current,
            isFlatFaceDown,
            isRunningRef.current,
            Date.now(),
            debounceMs
          );
          trackerRef.current = result.state;

          if (result.shouldStart) {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            onTriggerStartRef.current();
          }
        });
      } catch {
        if (isMounted) {
          setIsAvailable(false);
        }
      }
    }

    void initAccelerometer();

    return () => {
      isMounted = false;
      if (subscription) {
        subscription.remove();
      }
    };
  }, [debounceMs, enabled]);

  const isFaceDown = enabled && !isRunning && internalFaceDown;

  return { isFaceDown, isAvailable };
}
