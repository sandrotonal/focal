import * as fs from 'fs';
import * as path from 'path';

const SAMPLE_RATE = 44100;

function writeMonoWav(filePath, samples, targetRms = 0.14) {
  // Smooth 6 ms fade-in and 25 ms fade-out to guarantee zero clicks/pops at boundaries
  const fadeIn = Math.min(samples.length, Math.floor(SAMPLE_RATE * 0.006));
  for (let i = 0; i < fadeIn; i++) {
    samples[i] *= i / fadeIn;
  }
  const fadeOut = Math.min(samples.length, Math.floor(SAMPLE_RATE * 0.025));
  for (let i = 0; i < fadeOut; i++) {
    const idx = samples.length - 1 - i;
    samples[idx] *= i / fadeOut;
  }

  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const rms = Math.sqrt(sumSq / samples.length) || 1;
  // Normalise to target RMS while leaving at least -1.5 dBFS headroom against clipping
  const gain = Math.min(targetRms / rms, 0.84 / (peak || 1));

  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] * gain));
    pcm[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }

  const dataSize = pcm.byteLength;
  const out = Buffer.alloc(44 + dataSize);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + dataSize, 4);
  out.write('WAVE', 8);
  out.write('fmt ', 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(SAMPLE_RATE, 24);
  out.writeUInt32LE(SAMPLE_RATE * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(dataSize, 40);
  Buffer.from(pcm.buffer).copy(out, 44);

  fs.writeFileSync(filePath, out);
  console.log(`Generated ${path.basename(filePath)} (${(samples.length / SAMPLE_RATE).toFixed(2)}s, ${out.length} bytes)`);
}

function addTone(buf, startSec, durationSec, partials, attackSec = 0.012) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durationSec * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= buf.length) break;
    const t = i / SAMPLE_RATE;
    const attack = t < attackSec ? t / attackSec : 1;
    let sum = 0;
    for (const p of partials) {
      sum += p.amp * Math.exp(-p.decay * t) * Math.sin(2 * Math.PI * p.freq * t);
    }
    buf[idx] += sum * attack;
  }
}

// 1. Crystal: C#6 - E6 - G#6 glassy harmonic triad with warm sub-octave & shimmer
function buildCrystal() {
  const buf = new Float32Array(Math.floor(SAMPLE_RATE * 1.9));
  const notes = [
    { f: 1108.73, t: 0.0, d: 1.5 },
    { f: 1318.51, t: 0.14, d: 1.45 },
    { f: 1661.22, t: 0.3, d: 1.55 },
  ];
  for (const n of notes) {
    addTone(
      buf,
      n.t,
      n.d,
      [
        { freq: n.f * 0.5, amp: 0.25, decay: 3.4 },
        { freq: n.f, amp: 0.65, decay: 2.6 },
        { freq: n.f * 2.0, amp: 0.22, decay: 4.8 },
        { freq: n.f * 3.01, amp: 0.07, decay: 7.2 },
      ],
      0.01
    );
  }
  return buf;
}

// 2. Aurora: D Major celestial swell (D5 -> A5 -> F#6) with gentle chorus detune
function buildAurora() {
  const buf = new Float32Array(Math.floor(SAMPLE_RATE * 2.1));
  const notes = [
    { f: 587.33, t: 0.0, d: 1.8 },
    { f: 880.0, t: 0.18, d: 1.75 },
    { f: 1479.98, t: 0.38, d: 1.65 },
  ];
  for (const n of notes) {
    addTone(
      buf,
      n.t,
      n.d,
      [
        { freq: n.f * 0.5, amp: 0.32, decay: 2.4 },
        { freq: n.f, amp: 0.55, decay: 2.1 },
        { freq: n.f * 1.003, amp: 0.28, decay: 2.3 },
        { freq: n.f * 2.0, amp: 0.12, decay: 3.8 },
      ],
      0.028
    );
  }
  return buf;
}

// 3. Clarity: Warm rosewood marimba triad (E5 -> G#5 -> B5) with wood overtone
function buildClarity() {
  const buf = new Float32Array(Math.floor(SAMPLE_RATE * 1.5));
  const notes = [
    { f: 659.25, t: 0.0, d: 1.2 },
    { f: 830.61, t: 0.085, d: 1.2 },
    { f: 987.77, t: 0.17, d: 1.28 },
  ];
  for (const n of notes) {
    addTone(
      buf,
      n.t,
      n.d,
      [
        { freq: n.f, amp: 0.72, decay: 3.6 },
        { freq: n.f * 2.0, amp: 0.14, decay: 6.5 },
        { freq: n.f * 3.98, amp: 0.16, decay: 14.0 },
      ],
      0.004
    );
  }
  return buf;
}

// 4. Tibetan: Deep meditative singing bowl (264Hz + 528Hz + 792Hz + beating overtone)
function buildTibetan() {
  const buf = new Float32Array(Math.floor(SAMPLE_RATE * 2.6));
  addTone(
    buf,
    0.0,
    2.55,
    [
      { freq: 264.0, amp: 0.42, decay: 1.4 },
      { freq: 528.0, amp: 0.56, decay: 1.6 },
      { freq: 529.6, amp: 0.24, decay: 1.7 },
      { freq: 792.0, amp: 0.14, decay: 2.5 },
      { freq: 1056.0, amp: 0.1, decay: 3.2 },
    ],
    0.022
  );
  return buf;
}

// 5. Mechanical: Crisp tactile escapement double-chime (precision watchmaker bell)
function buildMechanical() {
  const buf = new Float32Array(Math.floor(SAMPLE_RATE * 1.4));
  const strikes = [
    { f: 987.77, t: 0.0, d: 0.9 },
    { f: 1479.98, t: 0.11, d: 1.2 },
  ];
  for (const s of strikes) {
    addTone(
      buf,
      s.t,
      s.d,
      [
        { freq: s.f, amp: 0.65, decay: 4.5 },
        { freq: s.f * 2.41, amp: 0.22, decay: 11.0 },
        { freq: s.f * 4.12, amp: 0.09, decay: 22.0 },
      ],
      0.0025
    );
  }
  return buf;
}

const outDir = path.resolve(process.cwd(), 'assets/sounds');
writeMonoWav(path.join(outDir, 'focus_complete_crystal.wav'), buildCrystal(), 0.14);
writeMonoWav(path.join(outDir, 'focus_complete_aurora.wav'), buildAurora(), 0.14);
writeMonoWav(path.join(outDir, 'focus_complete_clarity.wav'), buildClarity(), 0.14);
writeMonoWav(path.join(outDir, 'focus_complete_tibetan.wav'), buildTibetan(), 0.14);
writeMonoWav(path.join(outDir, 'focus_complete_mechanical.wav'), buildMechanical(), 0.14);
