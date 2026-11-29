/**
 * Demo audio generator — pure Node, no dependencies.
 * Produces short ambient loops (WAV, 22050 Hz, mono, 16-bit) used by the
 * dev/demo radio fallback stream and the show archive episodes.
 * Run: npm run gen:audio
 */
import fs from 'node:fs';
import path from 'node:path';

const RATE = 22050;

const TRACKS = [
  { file: 'track-night-drive.wav',  root: 110.0, chords: [[0, 3, 7, 10], [5, 8, 12, 15], [-2, 2, 5, 10], [3, 7, 10, 14]], seconds: 34, tone: 0.9 },
  { file: 'track-city-lights.wav',  root: 98.0,  chords: [[0, 4, 7, 11], [-3, 2, 7, 9], [0, 3, 8, 12], [-1, 4, 7, 14]], seconds: 30, tone: 0.75 },
  { file: 'track-purple-freq.wav',  root: 123.47, chords: [[0, 5, 7, 12], [2, 7, 9, 14], [-3, 4, 7, 11], [0, 7, 12, 16]], seconds: 36, tone: 0.6 },
  { file: 'track-polnoch.wav',      root: 87.31, chords: [[0, 3, 7], [-4, 3, 8], [-2, 5, 10], [1, 6, 10]], seconds: 32, tone: 0.5 },
  { file: 'track-low-orbit.wav',    root: 130.81, chords: [[0, 7, 14], [5, 12, 17], [-7, 5, 12], [2, 9, 16]], seconds: 38, tone: 0.42 },
];

function softSine(phase) {
  return Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.15 * Math.sin(3 * phase);
}

function renderTrack({ root, chords, seconds, tone }) {
  const n = Math.floor(RATE * seconds);
  const samples = new Float32Array(n);
  const barSamples = Math.floor(RATE * (seconds / chords.length));

  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const chordIdx = Math.floor(i / barSamples);
    const chord = chords[chordIdx % chords.length];
    const posInBar = (i % barSamples) / barSamples;

    // Slow LFO gives the pad a breathing motion
    const lfo = 0.72 + 0.28 * Math.sin(2 * Math.PI * 0.11 * t + chordIdx);
    let v = 0;
    for (const semitone of chord) {
      const f = root * Math.pow(2, semitone / 12);
      v += softSine(2 * Math.PI * f * t) / chord.length;
    }
    v *= lfo * tone;

    // Gentle sub pulse, like a distant kick
    const pulseHz = 55;
    const pulse = Math.max(0, Math.sin(2 * Math.PI * (pulseHz / 2) * t)) ** 6;
    v += pulse * 0.18 * Math.sin(2 * Math.PI * pulseHz * t);

    // Fade the bar edges to make the loop seamless-ish
    const edge = Math.min(1, posInBar * 8, (1 - posInBar) * 8);
    const globalEdge = Math.min(1, t * 2, (seconds - t) * 2);
    samples[i] = Math.tanh(v * 1.4) * 0.85 * Math.max(0.12, edge) * Math.min(1, Math.max(0, globalEdge));
  }
  return samples;
}

function writeWav(file, samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(s * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);        // PCM
  header.writeUInt16LE(1, 22);        // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([header, data]));
}

const outDir = path.resolve('storage');
const streamDir = path.join(outDir, 'stream');
const episodesDir = path.join(outDir, 'episodes');
// Committed copies: used by the website demo stream and by serverless
// deployments (Vercel) where ./storage does not exist.
const staticAudioDir = path.resolve('src/site/static/audio-demo');
fs.mkdirSync(streamDir, { recursive: true });
fs.mkdirSync(episodesDir, { recursive: true });
fs.mkdirSync(staticAudioDir, { recursive: true });

for (const spec of TRACKS) {
  const samples = renderTrack(spec);
  writeWav(path.join(streamDir, spec.file), samples);
  writeWav(path.join(episodesDir, spec.file), samples);
  writeWav(path.join(staticAudioDir, spec.file), samples);
  console.log(`✓ ${spec.file} (${spec.seconds}s, ${(samples.length / RATE).toFixed(1)}s audio)`);
}
console.log(`\nDemo audio ready: ${streamDir} + ${episodesDir} + ${staticAudioDir}`);
