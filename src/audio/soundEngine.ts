import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import type { AudioPlayer } from 'expo-audio';
import type { AmbientSoundType, SoundAlertTone } from '../storage/preferencesStorage';

export type { AmbientSoundType };

type WebAudioWindow = Window & typeof globalThis & {
  webkitAudioContext?: typeof AudioContext;
};

// Audio context singleton for Web / PWA
let webAudioCtx: AudioContext | null = null;
let isSoundEnabled = true;
let lastTickTime = 0;
const TICK_THROTTLE_MS = 45;

export function setSoundEnabled(enabled: boolean): void {
  isSoundEnabled = enabled;
  if (!enabled) {
    stopAmbientSound();
  }
}


export function getSoundEnabled(): boolean {
  return isSoundEnabled;
}

// Sound assets for native audio playback
const SOUND_ASSETS: Record<
  | 'tick'
  | 'focusStart'
  | 'focusComplete'
  | 'focusCompleteCrystal'
  | 'focusCompleteAurora'
  | 'focusCompleteTibetan'
  | 'focusCompleteClarity'
  | 'focusCompleteMechanical'
  | 'breakComplete'
  | 'reset'
  | 'ambientBrown'
  | 'ambientRain'
  | 'ambientStorm'
  | 'ambientOcean',
  number
> = {
  tick: require('../../assets/sounds/tick.wav'),
  focusStart: require('../../assets/sounds/focus_start.wav'),
  focusComplete: require('../../assets/sounds/focus_complete_crystal.wav'),
  focusCompleteCrystal: require('../../assets/sounds/focus_complete_crystal.wav'),
  focusCompleteAurora: require('../../assets/sounds/focus_complete_aurora.wav'),
  focusCompleteTibetan: require('../../assets/sounds/focus_complete_tibetan.wav'),
  focusCompleteClarity: require('../../assets/sounds/focus_complete_clarity.wav'),
  focusCompleteMechanical: require('../../assets/sounds/focus_complete_mechanical.wav'),
  breakComplete: require('../../assets/sounds/break_complete.wav'),
  reset: require('../../assets/sounds/reset.wav'),
  ambientBrown: require('../../assets/sounds/ambient_brown.wav'),
  ambientRain: require('../../assets/sounds/ambient_rain.wav'),
  ambientStorm: require('../../assets/sounds/ambient_storm.wav'),
  ambientOcean: require('../../assets/sounds/ambient_ocean.wav'),
};


type SoundKey = keyof typeof SOUND_ASSETS;

/**
 * Per-asset playback trim. Every one-shot WAV is peak-normalised to -0.5 dBFS, so without a trim
 * a UI tick is as loud as the completion chime. Values equalise measured RMS: cues sit around
 * -17 dBFS, UI feedback far below, ambient beds around -24 dBFS.
 */
const NATIVE_VOLUME: Record<SoundKey, number> = {
  tick: 0.12,
  focusStart: 0.42,
  focusComplete: 0.85,
  focusCompleteCrystal: 0.85,
  focusCompleteAurora: 0.85,
  focusCompleteTibetan: 0.85,
  focusCompleteClarity: 0.85,
  focusCompleteMechanical: 0.85,
  breakComplete: 0.5,
  reset: 0.2,
  ambientBrown: 0.39,
  ambientRain: 0.53,
  ambientStorm: 0.75,
  ambientOcean: 0.74,
};

function getToneSoundKey(tone: SoundAlertTone): SoundKey {
  switch (tone) {
    case 'aurora':
      return 'focusCompleteAurora';
    case 'tibetan':
      return 'focusCompleteTibetan';
    case 'clarity':
      return 'focusCompleteClarity';
    case 'mechanical':
      return 'focusCompleteMechanical';
    case 'crystal':
    default:
      return 'focusCompleteCrystal';
  }
}

// Lazy native module loader to avoid crashing in unsupported environments
let expoAudioModule: typeof import('expo-audio') | null = null;

function getExpoAudio(): typeof import('expo-audio') | null {
  if (Platform.OS === 'web') {
    return null;
  }
  if (expoAudioModule) {
    return expoAudioModule;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    expoAudioModule = require('expo-audio') as typeof import('expo-audio');
    return expoAudioModule;
  } catch {
    return null;
  }
}

// Configure native audio session (e.g. silent mode playback & background continuity)
let isAudioModeConfigured = false;

async function ensureAudioMode(audio: typeof import('expo-audio')): Promise<void> {
  if (isAudioModeConfigured) return;
  try {
    await audio.setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      // The app declares no background audio capability (App Store 2.5.4); completion while
      // backgrounded is delivered by the scheduled local notification instead.
      shouldPlayInBackground: false,
    });
    isAudioModeConfigured = true;
  } catch {
    // Graceful fallback if unsupported
  }
}

// Cached native audio players for low-latency playback
const nativePlayerCache: Partial<Record<SoundKey, AudioPlayer>> = {};

// Dedicated round-robin player pool for rapid mechanical ticks to prevent buffer cut-off crackles
const TICK_POOL_SIZE = 4;
const tickPlayerPool: AudioPlayer[] = [];
let tickPoolIndex = 0;

function getTickPlayer(audio: typeof import('expo-audio')): AudioPlayer | null {
  if (tickPlayerPool.length < TICK_POOL_SIZE) {
    try {
      while (tickPlayerPool.length < TICK_POOL_SIZE) {
        const player = audio.createAudioPlayer(SOUND_ASSETS.tick);
        player.volume = NATIVE_VOLUME.tick;
        tickPlayerPool.push(player);
      }
    } catch {
      // Fallback if allocation fails
    }
  }
  if (tickPlayerPool.length === 0) return null;
  const player = tickPlayerPool[tickPoolIndex];
  tickPoolIndex = (tickPoolIndex + 1) % tickPlayerPool.length;
  return player;
}

function getOrCreatePlayer(audio: typeof import('expo-audio'), key: SoundKey): AudioPlayer | null {
  const cached = nativePlayerCache[key];
  if (cached) {
    return cached;
  }
  try {
    const player = audio.createAudioPlayer(SOUND_ASSETS[key]);
    player.volume = NATIVE_VOLUME[key];
    nativePlayerCache[key] = player;
    return player;
  } catch {
    return null;
  }
}

/**
 * Preload only critical-path native players (tick pool, focus start, break, reset, and active tone).
 * Secondary / preview tones are lazy-loaded on demand to preserve mobile decoder resources.
 */
export function preloadNativeSounds(activeTone: SoundAlertTone = 'crystal'): void {
  const audio = getExpoAudio();
  if (!audio) return;
  void ensureAudioMode(audio);
  getTickPlayer(audio);

  const criticalKeys: SoundKey[] = [
    'focusStart',
    'breakComplete',
    'reset',
    getToneSoundKey(activeTone),
  ];

  for (const key of criticalKeys) {
    getOrCreatePlayer(audio, key);
  }
}

/**
 * Lazy preload for previewing or switching to secondary alert tones
 */
export function preloadToneSound(tone: SoundAlertTone): void {
  const audio = getExpoAudio();
  if (!audio) return;
  void ensureAudioMode(audio);
  const key = getToneSoundKey(tone);
  getOrCreatePlayer(audio, key);
}

// Initial eager preload of core audio on mobile devices (bypassed in test environment)
if (Platform.OS !== 'web' && process.env.NODE_ENV !== 'test') {
  setTimeout(() => {
    preloadNativeSounds();
  }, 100);
}

function playNativeSound(key: SoundKey): void {
  const audio = getExpoAudio();
  if (!audio) return;

  try {
    void ensureAudioMode(audio);

    if (key === 'tick') {
      const player = getTickPlayer(audio);
      if (!player) return;
      try {
        if (player.currentTime > 0.03) {
          void player.seekTo(0).then(() => {
            player.play();
          }).catch(() => {
            player.play();
          });
          return;
        }
      } catch {
        // Safe seek
      }
      player.play();
      return;
    }

    const player = getOrCreatePlayer(audio, key);
    if (!player) return;

    try {
      if (player.currentTime > 0) {
        void player.seekTo(0).then(() => {
          player.play();
        }).catch(() => {
          player.play();
        });
        return;
      }
    } catch {
      // Seek may not be supported immediately
    }
    player.play();
  } catch {
    // Graceful fallback for native audio
  }
}

export function cleanupAudioEngine(): void {
  lastTickTime = 0;
  for (const p of tickPlayerPool) {
    try {
      p.remove();
    } catch {
      // Graceful cleanup
    }
  }
  tickPlayerPool.length = 0;
  tickPoolIndex = 0;

  for (const fadeId of activeFades) {
    clearInterval(fadeId);
  }
  activeFades.clear();

  for (const key of Object.keys(nativePlayerCache) as SoundKey[]) {
    try {
      nativePlayerCache[key]?.remove();
    } catch {
      // Graceful cleanup
    }
    delete nativePlayerCache[key];
  }

  stopNativeAmbient(true);
  stopWebAmbient();
}

/* ---------------- Web Audio Synthesis ---------------- */

function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as WebAudioWindow;
  const AudioCtx = win.AudioContext || win.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!webAudioCtx) {
    webAudioCtx = new AudioCtx();
  }
  if (webAudioCtx.state === 'suspended') {
    void webAudioCtx.resume();
  }
  return webAudioCtx;
}

// Shared output stage for synthesised cues: fixed headroom plus a gentle compressor so stacked
// partials and overlapping chime tails can never clip, and every cue lands at a consistent level.
let webSfxBus: GainNode | null = null;

function getSfxBus(ctx: AudioContext): AudioNode {
  if (webSfxBus && webSfxBus.context === ctx) {
    return webSfxBus;
  }
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 12;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.2;

  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(compressor);
  compressor.connect(ctx.destination);
  webSfxBus = master;
  return master;
}

function playWebTick(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1850, ctx.currentTime);

    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.0065);

    osc.connect(gain);
    gain.connect(getSfxBus(ctx));

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.007);
  } catch {
    // Ignore audio autoplay restrictions
  }
}

function playWebFocusStart(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, now);
    osc.frequency.exponentialRampToValueAtTime(532, now + 0.6);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

    osc.connect(gain);
    gain.connect(getSfxBus(ctx));

    osc.start(now);
    osc.stop(now + 0.95);
  } catch {
    // safe fallback
  }
}

function playWebCrystal(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Ascending crystal-glass chime triad per Sound Design Brief: C#6, E6, G#6
    const notes = [
      { freq: 1108.73, subFreq: 554.37, shimmerFreq: 2217.46, time: now, gain: 0.13, duration: 1.45 },
      { freq: 1318.51, subFreq: 659.26, shimmerFreq: 2637.02, time: now + 0.15, gain: 0.14, duration: 1.35 },
      { freq: 1661.22, subFreq: 830.61, shimmerFreq: 3322.44, time: now + 0.32, gain: 0.15, duration: 1.18 },
    ];

    notes.forEach(({ freq, subFreq, shimmerFreq, time, gain: maxGain, duration }) => {
      const osc = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const oscShimmer = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      oscSub.type = 'sine';
      oscSub.frequency.setValueAtTime(subFreq, time);

      oscShimmer.type = 'sine';
      oscShimmer.frequency.setValueAtTime(shimmerFreq, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(maxGain, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(gain);
      oscSub.connect(gain);
      oscShimmer.connect(gain);
      gain.connect(getSfxBus(ctx));

      osc.start(time);
      oscSub.start(time);
      oscShimmer.start(time);

      osc.stop(time + duration);
      oscSub.stop(time + duration * 0.7);
      oscShimmer.stop(time + duration * 0.45);
    });
  } catch {
    // safe fallback
  }
}

function playWebAurora(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // D Major celestial harmony: D5 -> A5 -> F#6
    const notes = [
      { freq: 587.33, time: now, gain: 0.12, duration: 1.65 },
      { freq: 880.00, time: now + 0.18, gain: 0.13, duration: 1.48 },
      { freq: 1479.98, time: now + 0.38, gain: 0.15, duration: 1.30 },
    ];

    notes.forEach(({ freq, time, gain: maxGain, duration }) => {
      const osc = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      oscSub.type = 'sine';
      oscSub.frequency.setValueAtTime(freq * 0.5, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(maxGain, time + 0.028);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(gain);
      oscSub.connect(gain);
      gain.connect(getSfxBus(ctx));

      osc.start(time);
      oscSub.start(time);

      osc.stop(time + duration);
      oscSub.stop(time + duration * 0.8);
    });
  } catch {
    // safe fallback
  }
}

function playWebClarity(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Friendly Apple-style rosewood marimba triad: E5, G#5, B5
    const notes = [
      { freq: 659.25, time: now, gain: 0.16 },
      { freq: 830.61, time: now + 0.08, gain: 0.15 },
      { freq: 987.77, time: now + 0.16, gain: 0.14 },
    ];

    notes.forEach(({ freq, time, gain: maxGain }) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 3.92, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(maxGain, time + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.2);

      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(getSfxBus(ctx));

      osc.start(time);
      overtone.start(time);
      osc.stop(time + 1.25);
      overtone.stop(time + 0.4);
    });
  } catch {
    // safe fallback
  }
}

function playWebTibetan(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Peaceful Zen meditation bell: 528Hz + 264Hz warm undertone
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(528, now);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(264, now);

    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(1056, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);

    osc1.connect(gain);
    osc2.connect(gain);
    osc3.connect(gain);
    gain.connect(getSfxBus(ctx));

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + 2.6);
    osc2.stop(now + 2.6);
    osc3.stop(now + 1.8);
  } catch {
    // safe fallback
  }
}

function playWebMechanical(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Crisp watchmaker escapement double-chime matching focus_complete_mechanical.wav
    const strikes = [
      { freq: 987.77, time: now, duration: 0.9, gain: 0.14 },
      { freq: 1479.98, time: now + 0.11, duration: 1.2, gain: 0.14 },
    ];

    strikes.forEach(({ freq, time, duration, gain: maxGain }) => {
      const osc = ctx.createOscillator();
      const partial = ctx.createOscillator();
      const gain = ctx.createGain();
      const partialGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      partial.type = 'sine';
      partial.frequency.setValueAtTime(freq * 2.41, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(maxGain, time + 0.0025);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      partialGain.gain.setValueAtTime(0.0001, time);
      partialGain.gain.linearRampToValueAtTime(maxGain * 0.34, time + 0.0025);
      partialGain.gain.exponentialRampToValueAtTime(0.0001, time + duration * 0.4);

      osc.connect(gain);
      partial.connect(partialGain);
      partialGain.connect(getSfxBus(ctx));
      gain.connect(getSfxBus(ctx));

      osc.start(time);
      partial.start(time);
      osc.stop(time + duration + 0.05);
      partial.stop(time + duration * 0.42);
    });
  } catch {
    // safe fallback
  }
}

function playWebBreakComplete(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Friendly 2-note marimba chime: C5 (523Hz) -> E5 (659Hz)
    const notes = [
      { freq: 523.25, time: now, gain: 0.15 },
      { freq: 659.25, time: now + 0.12, gain: 0.16 },
    ];

    notes.forEach(({ freq, time, gain: maxGain }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(maxGain, time + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.0);

      osc.connect(gain);
      gain.connect(getSfxBus(ctx));

      osc.start(time);
      osc.stop(time + 1.05);
    });
  } catch {
    // safe fallback
  }
}

function playWebReset(): void {
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.15);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(gain);
    gain.connect(getSfxBus(ctx));

    osc.start(now);
    osc.stop(now + 0.16);
  } catch {
    // safe fallback
  }
}

/* ---------------- Public Playback API ---------------- */

/**
 * Play a tiny mechanical tactile tick
 */
export function playTickSound(): void {
  if (!isSoundEnabled) return;
  const now = Date.now();
  if (now - lastTickTime < TICK_THROTTLE_MS) {
    return;
  }
  lastTickTime = now;
  if (Platform.OS === 'web') {
    playWebTick();
    return;
  }
  void playNativeSound('tick');
}

/**
 * Play focus start tone (Acoustic 528Hz Solfeggio clarity chime)
 */
export function playFocusStartSound(): void {
  if (!isSoundEnabled) return;
  if (Platform.OS === 'web') {
    playWebFocusStart();
    return;
  }
  void playNativeSound('focusStart');
}

/**
 * Play focus completion tone with customizable tone palette
 */
export function playFocusCompleteSound(tone: SoundAlertTone = 'crystal', force = false): void {
  if (!isSoundEnabled && !force) return;
  if (Platform.OS === 'web') {
    switch (tone) {
      case 'aurora':
        playWebAurora();
        break;
      case 'tibetan':
        playWebTibetan();
        break;
      case 'clarity':
        playWebClarity();
        break;
      case 'mechanical':
        playWebMechanical();
        break;
      case 'crystal':
      default:
        playWebCrystal();
        break;
    }
    return;
  }

  let key: SoundKey = 'focusCompleteCrystal';
  if (tone === 'aurora') key = 'focusCompleteAurora';
  else if (tone === 'tibetan') key = 'focusCompleteTibetan';
  else if (tone === 'clarity') key = 'focusCompleteClarity';
  else if (tone === 'mechanical') key = 'focusCompleteMechanical';
  else key = 'focusCompleteCrystal';

  void playNativeSound(key);
}

/**
 * Play break completion tone (Gentle two-tone ascending chime)
 */
export function playBreakCompleteSound(): void {
  if (!isSoundEnabled) return;
  if (Platform.OS === 'web') {
    playWebBreakComplete();
    return;
  }
  void playNativeSound('breakComplete');
}

/**
 * Play a preview of the selected alert tone for immediate feedback (bypasses mute)
 */
export function previewToneSound(tone: SoundAlertTone): void {
  playFocusCompleteSound(tone, true);
}

/**
 * Play reset sound (gentle downward swoosh)
 */
export function playResetSound(): void {
  if (!isSoundEnabled) return;
  if (Platform.OS === 'web') {
    playWebReset();
    return;
  }
  void playNativeSound('reset');
}

/* ---------------- Continuous Ambient Soundscapes ---------------- */

let webAmbientSource: AudioBufferSourceNode | null = null;
let webAmbientGain: GainNode | null = null;
let webAmbientType: AmbientSoundType = 'none';

const cachedAmbientBuffers: Partial<Record<AmbientSoundType, AudioBuffer>> = {};
const loadingAmbientPromises: Partial<Record<AmbientSoundType, Promise<AudioBuffer | null>>> = {};

async function loadRealAmbientBuffer(
  ctx: AudioContext,
  type: 'rain' | 'storm' | 'ocean'
): Promise<AudioBuffer | null> {
  const cached = cachedAmbientBuffers[type];
  if (cached) {
    return cached;
  }
  const pending = loadingAmbientPromises[type];
  if (pending) {
    return pending;
  }

  const assetKey: SoundKey =
    type === 'storm'
      ? 'ambientStorm'
      : type === 'ocean'
        ? 'ambientOcean'
        : 'ambientRain';

  const loadPromise = (async () => {
    try {
      const asset = Asset.fromModule(SOUND_ASSETS[assetKey]);
      await asset.downloadAsync();
      const uri = asset.uri || asset.localUri;
      if (!uri) throw new Error(`No URI for ${assetKey} asset`);
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      cachedAmbientBuffers[type] = audioBuffer;
      delete loadingAmbientPromises[type];
      return audioBuffer;
    } catch {
      delete loadingAmbientPromises[type];
      return null;
    }
  })();

  loadingAmbientPromises[type] = loadPromise;
  return loadPromise;
}

function createBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const bufferSize = ctx.sampleRate * 5;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0.0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.03 * white) / 1.025;
    data[i] = brown * 2.8;
  }
  return buffer;
}

/**
 * Natural organic rain fallback buffer (pure water wash, strictly zero frying/clicking transients)
 */
function createOrganicRainFallbackBuffer(ctx: AudioContext): AudioBuffer {
  const durationSeconds = 8.0;
  const bufferSize = Math.floor(ctx.sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Soft pink noise bed with gentle 1.2kHz lowpass characteristic (water sound)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + white * 0.5362) * 0.08;

    // Organic breathing wave modulation (0.18 Hz) simulating natural rain gusts
    const t = i / ctx.sampleRate;
    const swell = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.18 * t);
    data[i] = pink * swell;
  }

  // Seamless equal-power crossfade loop
  const crossfadeSamples = Math.floor(ctx.sampleRate * 0.8);
  for (let i = 0; i < crossfadeSamples; i++) {
    const progress = i / crossfadeSamples;
    const endIdx = bufferSize - crossfadeSamples + i;
    const blended = data[i] * progress + data[endIdx] * (1 - progress);
    data[i] = blended;
    data[endIdx] = blended;
  }

  return buffer;
}

function retireWebAmbient(
  ctx: AudioContext,
  source: AudioBufferSourceNode,
  gain: GainNode,
  fadeSeconds: number
): void {
  try {
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0.0001, now + fadeSeconds);
  } catch {
    // Safe fade
  }
  setTimeout(() => {
    try {
      source.stop();
      source.disconnect();
      gain.disconnect();
    } catch {
      // Safe stop
    }
  }, fadeSeconds * 1000 + 50);
}

const WEB_AMBIENT_GAIN: Record<AmbientSoundType, number> = {
  none: 0,
  brown: 0.22,
  rain: 0.17,
  storm: 0.25,
  ocean: 0.24,
};

function playWebAmbientBuffer(ctx: AudioContext, buffer: AudioBuffer, type: AmbientSoundType): void {
  try {
    if (webAmbientSource && webAmbientGain) {
      retireWebAmbient(ctx, webAmbientSource, webAmbientGain, 0.4);
    }
    webAmbientSource = null;
    webAmbientGain = null;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (type === 'brown') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, ctx.currentTime);
    } else if (type === 'storm') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3800, ctx.currentTime);
    } else {
      filter.type = 'lowpass';
      // Lowpass roll-off at 4500Hz prevents any harsh digital frequencies
      filter.frequency.setValueAtTime(4500, ctx.currentTime);
    }

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    const targetVolume = WEB_AMBIENT_GAIN[type];
    gain.gain.linearRampToValueAtTime(targetVolume, now + 1.2);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    webAmbientSource = source;
    webAmbientGain = gain;
    webAmbientType = type;
  } catch {
    // Safe web fallback
  }
}

function startWebAmbient(type: AmbientSoundType): void {
  if (type === 'none' || !isSoundEnabled) {
    stopWebAmbient();
    return;
  }
  try {
    const ctx = getWebAudioContext();
    if (!ctx) return;
    if (webAmbientSource && webAmbientType === type) return;
    stopWebAmbient();

    webAmbientType = type;

    if (type === 'brown') {
      const buffer = createBrownNoiseBuffer(ctx);
      playWebAmbientBuffer(ctx, buffer, 'brown');
    } else {
      const cached = cachedAmbientBuffers[type];
      if (cached) {
        playWebAmbientBuffer(ctx, cached, type);
      } else {
        const fallback =
          type === 'ocean'
            ? createBrownNoiseBuffer(ctx)
            : createOrganicRainFallbackBuffer(ctx);
        playWebAmbientBuffer(ctx, fallback, type);
        void loadRealAmbientBuffer(ctx, type).then((realBuffer) => {
          if (realBuffer && webAmbientType === type) {
            const currentCtx = getWebAudioContext();
            if (currentCtx) {
              playWebAmbientBuffer(currentCtx, realBuffer, type);
            }
          }
        });
      }
    }
  } catch {
    // Safe web fallback
  }
}

function stopWebAmbient(): void {
  try {
    if (!webAmbientGain || !webAmbientSource) {
      webAmbientSource = null;
      webAmbientGain = null;
      webAmbientType = 'none';
      return;
    }
    const ctx = getWebAudioContext();
    if (!ctx) return;
    retireWebAmbient(ctx, webAmbientSource, webAmbientGain, 0.8);
    webAmbientSource = null;
    webAmbientGain = null;
    webAmbientType = 'none';
  } catch {
    webAmbientSource = null;
    webAmbientGain = null;
    webAmbientType = 'none';
  }
}

let ambientPreviewToken = 0;
const AMBIENT_PREVIEW_MS = 2200;

let nativeAmbientPlayer: AudioPlayer | null = null;
let currentNativeAmbient: AmbientSoundType = 'none';

const AMBIENT_FADE_IN_MS = 700;
const AMBIENT_FADE_OUT_MS = 450;
const FADE_STEP_MS = 50;
const activeFades = new Set<ReturnType<typeof setInterval>>();

function fadePlayerVolume(
  player: AudioPlayer,
  from: number,
  to: number,
  durationMs: number,
  onDone?: () => void
): void {
  const steps = Math.max(1, Math.round(durationMs / FADE_STEP_MS));
  let step = 0;
  const fadeId = setInterval(() => {
    step += 1;
    try {
      player.volume = from + ((to - from) * step) / steps;
    } catch {
      step = steps;
    }
    if (step >= steps) {
      clearInterval(fadeId);
      activeFades.delete(fadeId);
      onDone?.();
    }
  }, FADE_STEP_MS);
  activeFades.add(fadeId);
}

function releasePlayer(player: AudioPlayer): void {
  try {
    player.pause();
    player.remove();
  } catch {
    // Player already released
  }
}

function getAmbientKey(type: AmbientSoundType): SoundKey {
  switch (type) {
    case 'rain':
      return 'ambientRain';
    case 'storm':
      return 'ambientStorm';
    case 'ocean':
      return 'ambientOcean';
    default:
      return 'ambientBrown';
  }
}

function startNativeAmbient(type: AmbientSoundType): void {
  if (type === 'none' || !isSoundEnabled) {
    stopNativeAmbient();
    return;
  }
  const audio = getExpoAudio();
  if (!audio) return;
  try {
    void ensureAudioMode(audio);
    if (nativeAmbientPlayer && currentNativeAmbient === type) {
      nativeAmbientPlayer.play();
      return;
    }
    stopNativeAmbient();

    const key = getAmbientKey(type);
    const player = audio.createAudioPlayer(SOUND_ASSETS[key]);
    player.loop = true;
    player.volume = 0;
    player.play();
    fadePlayerVolume(player, 0, NATIVE_VOLUME[key], AMBIENT_FADE_IN_MS);
    nativeAmbientPlayer = player;
    currentNativeAmbient = type;
  } catch {
    // Safe fallback
  }
}

function stopNativeAmbient(immediate = false): void {
  const player = nativeAmbientPlayer;
  nativeAmbientPlayer = null;
  currentNativeAmbient = 'none';
  if (!player) return;

  if (immediate) {
    releasePlayer(player);
    return;
  }

  let startVolume = 0;
  try {
    startVolume = player.volume;
  } catch {
    releasePlayer(player);
    return;
  }
  fadePlayerVolume(player, startVolume, 0, AMBIENT_FADE_OUT_MS, () => releasePlayer(player));
}

/**
 * Start seamless looping ambient focus soundscape with smooth fade-in
 */
export function startAmbientSound(type: AmbientSoundType): void {
  // Any explicit start/stop supersedes a pending preview auto-stop.
  ambientPreviewToken += 1;
  if (Platform.OS === 'web') {
    startWebAmbient(type);
  } else {
    startNativeAmbient(type);
  }
}

/**
 * Stop ambient soundscape with smooth fade-out
 */
export function stopAmbientSound(): void {
  ambientPreviewToken += 1;
  if (Platform.OS === 'web') {
    stopWebAmbient();
  } else {
    stopNativeAmbient();
  }
}

/**
 * Play a gentle 2-second preview of the chosen ambient soundscape
 */
export function previewAmbientSound(type: AmbientSoundType): void {
  if (type === 'none' || !isSoundEnabled) {
    stopAmbientSound();
    return;
  }
  startAmbientSound(type);
  const token = ambientPreviewToken;
  setTimeout(() => {
    // Skip when a session (or another preview) took over the ambient channel meanwhile.
    if (token === ambientPreviewToken) {
      stopAmbientSound();
    }
  }, AMBIENT_PREVIEW_MS);
}

/**
 * Preload ambient sound assets (both Web AudioBuffer and native player)
 */
export function preloadAmbientSounds(): void {
  if (Platform.OS === 'web') {
    const ctx = getWebAudioContext();
    if (ctx) {
      void loadRealAmbientBuffer(ctx, 'rain');
      void loadRealAmbientBuffer(ctx, 'storm');
      void loadRealAmbientBuffer(ctx, 'ocean');
    }
  } else {
    // Native ambient players are created on demand (rule 09: lazy allocation); only warm the session.
    const audio = getExpoAudio();
    if (!audio) return;
    void ensureAudioMode(audio);
  }
}



