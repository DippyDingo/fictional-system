/**
 * Demo audio generator CLI — renders WAV loops to ./storage via src/synth.js.
 * The website itself does not need these files: /stream and /audio-demo
 * routes synthesize audio on the fly.
 * Run: npm run gen:audio
 */
import fs from 'node:fs';
import path from 'node:path';
import { TRACKS, renderDemoTrack } from '../src/synth.js';

const outDir = path.resolve('storage', 'stream');
fs.mkdirSync(outDir, { recursive: true });

for (const spec of TRACKS) {
  const wav = renderDemoTrack(spec.file);
  fs.writeFileSync(path.join(outDir, spec.file), wav);
  console.log(`✓ ${spec.file} (${spec.seconds}s audio, ${(wav.length / 1024).toFixed(0)} KB)`);
}
console.log(`\nDemo audio ready: ${outDir}`);
