import fs from 'fs';
import path from 'path';

const SAMPLE_RATE = 44100;

function createWavBuffer(samples) {
  const numChannels = 1;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = SAMPLE_RATE * blockAlign;
  const dataSize = samples.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  buffer.writeUInt16LE(1, 20);  // AudioFormat (1 for PCM)
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34); // BitsPerSample

  // data subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Write PCM samples
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    let s = Math.max(-1, Math.min(1, samples[i]));
    let int16 = s < 0 ? s * 0x8000 : s * 0x7FFF;
    buffer.writeInt16LE(Math.floor(int16), offset);
    offset += 2;
  }

  return buffer;
}

// Ensure assets/sfx directory
const sfxDir = path.resolve('assets/sfx');
if (!fs.existsSync(sfxDir)) {
  fs.mkdirSync(sfxDir, { recursive: true });
}

// 1. Whoosh fast
function genWhoosh(duration = 0.6, pitchMod = 1) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const progress = t / duration;
    // bandpass noise approximation
    const env = Math.sin(progress * Math.PI) ** 2;
    const noise = (Math.random() * 2 - 1);
    const sine = Math.sin(2 * Math.PI * (200 + 600 * Math.sin(progress * Math.PI) * pitchMod) * t);
    samples[i] = (noise * 0.4 + sine * 0.6) * env * 0.8;
  }
  return samples;
}

// 2. Heavy Impact / Slam
function genImpact(duration = 0.7) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 9);
    // pitch drop from 180Hz to 40Hz
    const freq = 45 + 150 * Math.exp(-t * 30);
    const sub = Math.sin(2 * Math.PI * freq * t);
    const click = (i < 300) ? (Math.random() * 2 - 1) * Math.exp(-t * 100) : 0;
    samples[i] = (sub * 0.85 + click * 0.35) * env;
  }
  return samples;
}

// 3. Glitch
function genGlitch(duration = 0.5) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  let freq = 800;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    if (i % 800 === 0) freq = 300 + Math.random() * 1800;
    const env = Math.exp(-t * 6);
    const square = Math.sign(Math.sin(2 * Math.PI * freq * t));
    const noise = (Math.random() * 2 - 1) * 0.3;
    samples[i] = (square * 0.5 + noise) * env * 0.7;
  }
  return samples;
}

// 4. Laser Zap
function genLaser(duration = 0.4) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 10);
    const freq = 120 + 2200 * Math.exp(-t * 22);
    samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.8;
  }
  return samples;
}

// 5. Tech UI Blip / Beep
function genBlip(freq = 1100, duration = 0.25) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 18);
    samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.6;
  }
  return samples;
}

// 6. Sub Drop
function genSubDrop(duration = 0.8) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 3.5);
    const freq = 35 + 90 * Math.exp(-t * 4);
    samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.9;
  }
  return samples;
}

// 7. Whip / Snap
function genSnap(duration = 0.3) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 35);
    const noise = (Math.random() * 2 - 1);
    const tone = Math.sin(2 * Math.PI * 1800 * t);
    samples[i] = (noise * 0.7 + tone * 0.3) * env * 0.85;
  }
  return samples;
}

// 8. Metallic Hit
function genMetal(duration = 0.6) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 7);
    const chime = (
      Math.sin(2 * Math.PI * 620 * t) +
      Math.sin(2 * Math.PI * 980 * t) * 0.7 +
      Math.sin(2 * Math.PI * 1450 * t) * 0.5 +
      Math.sin(2 * Math.PI * 2100 * t) * 0.3
    ) * 0.35;
    const click = (i < 200) ? (Math.random() * 2 - 1) * 0.5 : 0;
    samples[i] = (chime + click) * env * 0.8;
  }
  return samples;
}

// 9. Cyber Stutter
function genStutter(duration = 0.5) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const tremolo = Math.sin(2 * Math.PI * 25 * t) > 0 ? 1 : 0;
    const env = Math.exp(-t * 5);
    const wave = Math.sin(2 * Math.PI * 520 * t) * 0.6 + Math.sin(2 * Math.PI * 1040 * t) * 0.4;
    samples[i] = wave * tremolo * env * 0.7;
  }
  return samples;
}

// 10. Rising Cyber Sweep
function genRiser(duration = 0.7) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / duration) * 0.8;
    const freq = 150 + 900 * (t / duration) ** 2;
    samples[i] = Math.sin(2 * Math.PI * freq * t) * env;
  }
  return samples;
}

// 11. Camera Shutter Click
function genShutter(duration = 0.35) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    // double click at t=0 and t=0.1
    const t2 = t - 0.1;
    const env1 = Math.exp(-t * 50);
    const env2 = t2 > 0 ? Math.exp(-t2 * 45) : 0;
    const noise = (Math.random() * 2 - 1);
    const click1 = noise * env1;
    const click2 = noise * env2 * 1.2;
    samples[i] = (click1 + click2) * 0.7;
  }
  return samples;
}

// 12. Pop / Cork
function genPop(duration = 0.3) {
  const len = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 25);
    const freq = 400 + 800 * Math.exp(-t * 60);
    samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.75;
  }
  return samples;
}

// Save all SFX
const sfxList = [
  { name: 'whoosh1.wav', data: genWhoosh(0.6, 1) },
  { name: 'whoosh2.wav', data: genWhoosh(0.7, 0.6) },
  { name: 'impact1.wav', data: genImpact(0.7) },
  { name: 'impact2.wav', data: genImpact(0.8) },
  { name: 'glitch1.wav', data: genGlitch(0.5) },
  { name: 'laser1.wav', data: genLaser(0.4) },
  { name: 'blip1.wav', data: genBlip(1200, 0.25) },
  { name: 'blip2.wav', data: genBlip(880, 0.25) },
  { name: 'subdrop.wav', data: genSubDrop(0.8) },
  { name: 'snap1.wav', data: genSnap(0.3) },
  { name: 'metal1.wav', data: genMetal(0.6) },
  { name: 'stutter1.wav', data: genStutter(0.5) },
  { name: 'riser1.wav', data: genRiser(0.7) },
  { name: 'shutter1.wav', data: genShutter(0.35) },
  { name: 'pop1.wav', data: genPop(0.3) }
];

for (const sfx of sfxList) {
  fs.writeFileSync(path.join(sfxDir, sfx.name), createWavBuffer(sfx.data));
  console.log(`Generated ${sfx.name}`);
}

// Also generate a 60-second synchronized energetic electro beat track!
console.log('Generating 60s background rhythm track...');
const beatDuration = 60;
const beatLen = Math.floor(SAMPLE_RATE * beatDuration);
const beatSamples = new Float32Array(beatLen);
// 150 BPM => beat every 0.4 seconds.
// Every 0.8s (scene change) has a kick + accent!
for (let i = 0; i < beatLen; i++) {
  const t = i / SAMPLE_RATE;
  const beatTime = t % 0.4;
  const barTime = t % 1.6;
  
  // Kick on each 0.8s beat (scene transition)
  const isSceneBeat = (t % 0.8) < 0.25;
  let kick = 0;
  if (isSceneBeat) {
    const kt = t % 0.8;
    const kFreq = 48 + 110 * Math.exp(-kt * 35);
    kick = Math.sin(2 * Math.PI * kFreq * kt) * Math.exp(-kt * 8) * 0.4;
  }

  // Snare/Clap on offbeat (every 0.8s offset by 0.4s)
  let snare = 0;
  const st = (t + 0.4) % 0.8;
  if (st < 0.2) {
    const sNoise = (Math.random() * 2 - 1) * Math.exp(-st * 25);
    const sTone = Math.sin(2 * Math.PI * 220 * st) * Math.exp(-st * 30);
    snare = (sNoise * 0.6 + sTone * 0.4) * 0.25;
  }

  // Hi-hat ticking every 0.2s (16th notes / 8th notes)
  let hihat = 0;
  const ht = t % 0.2;
  if (ht < 0.05) {
    hihat = (Math.random() * 2 - 1) * Math.exp(-ht * 80) * 0.12;
  }

  // Subtle pulsing bass synth tone
  const bassFreq = 65 + ((Math.floor(t / 3.2) * 12) % 40);
  const bass = Math.sin(2 * Math.PI * bassFreq * t) * (0.15 * (Math.sin(2 * Math.PI * 2.5 * t) ** 2));

  beatSamples[i] = Math.max(-0.95, Math.min(0.95, kick + snare + hihat + bass));
}

fs.writeFileSync(path.join(sfxDir, 'beat60s.wav'), createWavBuffer(beatSamples));
console.log('Generated beat60s.wav (60 seconds energetic rhythm track)');
