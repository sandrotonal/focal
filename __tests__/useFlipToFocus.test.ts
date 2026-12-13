import { advanceFlipTracker, isDeviceFaceDown } from '../src/hooks/useFlipToFocus';

describe('isDeviceFaceDown', () => {
  it('returns true when phone is resting flat face down', () => {
    // Perfectly flat face down on table: x=0, y=0, z=0.98 (~1g)
    expect(isDeviceFaceDown(0, 0, 0.98)).toBe(true);
    // Slight tilt within acceptable threshold
    expect(isDeviceFaceDown(0.15, -0.2, 0.85)).toBe(true);
  });

  it('returns false when phone is face up', () => {
    // Flat face up on table: z is negative (-0.98g)
    expect(isDeviceFaceDown(0, 0, -0.98)).toBe(false);
  });

  it('returns false when phone is upright or tilted steeply', () => {
    // Held upright in hand: y ≈ 0.98, z ≈ 0
    expect(isDeviceFaceDown(0, 0.98, 0.1)).toBe(false);
    // Landscape tilt: x ≈ 0.85, z ≈ 0.3
    expect(isDeviceFaceDown(0.85, 0.1, 0.3)).toBe(false);
  });

  it('returns false when tilt exceeds stable threshold', () => {
    // Tilted too much on X axis (>0.38)
    expect(isDeviceFaceDown(0.45, 0.05, 0.8)).toBe(false);
    // Tilted too much on Y axis (>0.38)
    expect(isDeviceFaceDown(0.05, 0.45, 0.8)).toBe(false);
    // Z is below 0.72 threshold
    expect(isDeviceFaceDown(0.1, 0.1, 0.65)).toBe(false);
  });
});

describe('advanceFlipTracker', () => {
  const DEBOUNCE = 1200;
  const armed = { faceDownSince: null, armed: true };

  it('starts only after the face-down hold exceeds the debounce', () => {
    const first = advanceFlipTracker(armed, true, false, 1_000, DEBOUNCE);
    expect(first.shouldStart).toBe(false);
    expect(first.state.faceDownSince).toBe(1_000);

    const early = advanceFlipTracker(first.state, true, false, 2_000, DEBOUNCE);
    expect(early.shouldStart).toBe(false);

    const held = advanceFlipTracker(early.state, true, false, 2_300, DEBOUNCE);
    expect(held.shouldStart).toBe(true);
    expect(held.state.armed).toBe(false);
  });

  it('does not restart while still face-down after a session ends', () => {
    const afterSession = { faceDownSince: null, armed: false };
    const sample = advanceFlipTracker(afterSession, true, false, 50_000, DEBOUNCE);
    expect(sample.shouldStart).toBe(false);
    const later = advanceFlipTracker(sample.state, true, false, 90_000, DEBOUNCE);
    expect(later.shouldStart).toBe(false);
  });

  it('re-arms once the phone is lifted', () => {
    const lifted = advanceFlipTracker({ faceDownSince: null, armed: false }, false, false, 1_000, DEBOUNCE);
    expect(lifted.state.armed).toBe(true);
    const again = advanceFlipTracker(lifted.state, true, false, 2_000, DEBOUNCE);
    expect(again.state.faceDownSince).toBe(2_000);
  });

  it('resets the hold when lifted before the debounce elapses', () => {
    const started = advanceFlipTracker(armed, true, false, 1_000, DEBOUNCE);
    const lifted = advanceFlipTracker(started.state, false, false, 1_500, DEBOUNCE);
    expect(lifted.state.faceDownSince).toBeNull();
    const retry = advanceFlipTracker(lifted.state, true, false, 2_000, DEBOUNCE);
    expect(retry.shouldStart).toBe(false);
  });

  it('ignores face-down samples while the timer is running', () => {
    const running = advanceFlipTracker(armed, true, true, 1_000, DEBOUNCE);
    expect(running.shouldStart).toBe(false);
    expect(running.state.faceDownSince).toBeNull();
  });
});