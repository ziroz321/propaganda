import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const SAMPLE_RATE = 48000;
const DURATION = 15.0; // 15 seconds
const BPM = 120;
const BEAT_DURATION = 60 / BPM; // 0.5s

async function generateSoundtrack() {
  console.log('Synthesizing soundtrack with Web Audio API OfflineAudioContext...');

  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox']
  });

  const page = await browser.newPage();

  const wavBase64 = await page.evaluate(async ({ sampleRate, duration, beatDuration }) => {
    const totalSamples = Math.floor(sampleRate * duration);
    const ctx = new OfflineAudioContext(2, totalSamples, sampleRate);

    // Master bus
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.85, 0);
    // Slight soft limiter / compressor
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-3, 0);
    compressor.knee.setValueAtTime(10, 0);
    compressor.ratio.setValueAtTime(6, 0);
    compressor.attack.setValueAtTime(0.003, 0);
    compressor.release.setValueAtTime(0.1, 0);

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Helper: Soft clipping curve
    function makeDistortionCurve(k = 2) {
      const n_samples = 44100;
      const curve = new Float32Array(n_samples);
      const deg = Math.PI / 180;
      for (let i = 0; i < n_samples; ++i) {
        const x = (i * 2) / n_samples - 1;
        curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
      }
      return curve;
    }

    // --- 1. KICK DRUM ON EVERY BEAT (0 to 29 beats) ---
    for (let b = 0; b < 30; b++) {
      const t = b * beatDuration;
      if (t >= duration) break;

      // Pitch swept oscillator
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      // Exponential frequency drop from 160Hz down to 40Hz
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);

      // Amplitude envelope
      gain.gain.setValueAtTime(1.0, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      // Transient click
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(800, t);
      clickOsc.frequency.exponentialRampToValueAtTime(60, t + 0.02);
      clickGain.gain.setValueAtTime(0.6, t);
      clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

      clickOsc.connect(clickGain);
      clickGain.connect(masterGain);
      clickOsc.start(t);
      clickOsc.stop(t + 0.03);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(t);
      osc.stop(t + 0.3);
    }

    // --- 2. HI-HATS & KINETIC 16th TICKS ---
    // Noise buffer for hats
    const hatLen = Math.floor(sampleRate * 0.1);
    const hatBuffer = ctx.createBuffer(1, hatLen, sampleRate);
    const hatData = hatBuffer.getChannelData(0);
    for (let i = 0; i < hatLen; i++) {
      hatData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.015));
    }

    // Offbeat hats and 16th subdivisions
    for (let s = 0; s < 60; s++) {
      const t = s * (beatDuration / 2);
      if (t >= duration - 0.1) break;

      const hatSource = ctx.createBufferSource();
      hatSource.buffer = hatBuffer;

      const hatFilter = ctx.createBiquadFilter();
      hatFilter.type = 'highpass';
      hatFilter.frequency.setValueAtTime(7500, t);

      const hatGain = ctx.createGain();
      const isOffbeat = s % 2 === 1;
      const vol = isOffbeat ? 0.35 : 0.12;
      hatGain.gain.setValueAtTime(vol, t);
      hatGain.gain.exponentialRampToValueAtTime(0.001, t + (isOffbeat ? 0.08 : 0.03));

      hatSource.connect(hatFilter);
      hatFilter.connect(hatGain);
      hatGain.connect(masterGain);

      hatSource.start(t);
    }

    // --- 3. SCENE CHANGE HITS ---
    // Scene Hit times:
    // Beat 0: 0.0s (Genesis)
    // Beat 4: 2.0s (Kinetic Type)
    // Beat 8: 4.0s (Shape Morph)
    // Beat 12: 6.0s (Data / UI)
    // Beat 16: 8.0s (2D to 3D)
    // Beat 20: 10.0s (Monolith / Riser Start)
    // Beat 24: 12.0s (THE STRONGEST MOMENT - CLIMAX)
    // Beat 28: 14.0s (End Title)

    const sceneHits = [
      { time: 0.0, type: 'genesis', pitch: 180 },
      { time: 2.0, type: 'metal', pitch: 320 },
      { time: 4.0, type: 'morph', pitch: 440 },
      { time: 6.0, type: 'digital', pitch: 580 },
      { time: 8.0, type: 'sub_boom', pitch: 90 },
      { time: 10.0, type: 'riser_start', pitch: 220 },
      { time: 12.0, type: 'climax', pitch: 110 },
      { time: 14.0, type: 'lock', pitch: 520 },
    ];

    sceneHits.forEach(hit => {
      const t = hit.time;
      if (hit.type === 'climax') {
        // Massive layered Climax Drop at 12.0s
        // 1. Giant Sub Drop
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(140, t);
        sub.frequency.exponentialRampToValueAtTime(32, t + 0.8);
        subGain.gain.setValueAtTime(1.2, t);
        subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
        sub.connect(subGain);
        subGain.connect(masterGain);
        sub.start(t);
        sub.stop(t + 1.3);

        // 2. Metallic Crash / Chord Impact
        [220, 330, 440, 660, 880].forEach(f => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.6);
          g.gain.setValueAtTime(0.2, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);

          const filt = ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(3000, t);
          filt.frequency.exponentialRampToValueAtTime(400, t + 0.6);

          osc.connect(filt);
          filt.connect(g);
          g.connect(masterGain);
          osc.start(t);
          osc.stop(t + 0.8);
        });
      } else {
        // Punchy Scene Accent
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = hit.type === 'digital' ? 'square' : 'sawtooth';
        osc.frequency.setValueAtTime(hit.pitch, t);
        osc.frequency.exponentialRampToValueAtTime(hit.pitch * 0.4, t + 0.35);

        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(hit.pitch * 2, t);
        filt.Q.setValueAtTime(3, t);

        g.gain.setValueAtTime(0.45, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

        osc.connect(filt);
        filt.connect(g);
        g.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.45);
      }
    });

    // --- 4. RISER LEADING INTO THE CLIMAX (10.0s to 12.0s) ---
    // Dual detuned saw sweep with resonant filter opening & tempo-synced stutter
    const riserDur = 2.0;
    const riserStart = 10.0;
    const riserOsc1 = ctx.createOscillator();
    const riserOsc2 = ctx.createOscillator();
    const riserGain = ctx.createGain();
    const riserFilter = ctx.createBiquadFilter();

    riserOsc1.type = 'sawtooth';
    riserOsc2.type = 'sawtooth';
    riserOsc1.frequency.setValueAtTime(110, riserStart);
    riserOsc1.frequency.exponentialRampToValueAtTime(880, riserStart + riserDur);
    riserOsc2.frequency.setValueAtTime(111.5, riserStart);
    riserOsc2.frequency.exponentialRampToValueAtTime(892, riserStart + riserDur);

    riserFilter.type = 'lowpass';
    riserFilter.Q.setValueAtTime(8, riserStart);
    riserFilter.frequency.setValueAtTime(300, riserStart);
    riserFilter.frequency.exponentialRampToValueAtTime(12000, riserStart + riserDur);

    // Stutter gate
    const gateGain = ctx.createGain();
    gateGain.gain.setValueAtTime(0.05, riserStart);
    gateGain.gain.linearRampToValueAtTime(0.55, riserStart + riserDur);

    // Rapid rhythmic micro-chops
    const steps = 32;
    for (let i = 0; i < steps; i++) {
      const stepT = riserStart + (i / steps) * riserDur;
      const stepLen = (riserDur / steps);
      gateGain.gain.setValueAtTime(0.55 * ((i + 1) / steps), stepT);
      gateGain.gain.setValueAtTime(0.05, stepT + stepLen * 0.7);
    }

    riserOsc1.connect(riserFilter);
    riserOsc2.connect(riserFilter);
    riserFilter.connect(riserGain);
    riserGain.connect(gateGain);
    gateGain.connect(masterGain);

    riserOsc1.start(riserStart);
    riserOsc1.stop(riserStart + riserDur);
    riserOsc2.start(riserStart);
    riserOsc2.stop(riserStart + riserDur);

    // --- 5. MINIMALIST BASSLINE PULSES (syncopated sub drive) ---
    // 16th note rhythmic bass pulses
    const bassNotes = [
      40, 40, 50, 40,  40, 40, 60, 40,
      40, 40, 50, 40,  70, 60, 50, 40
    ];
    for (let b = 0; b < 60; b++) {
      const t = b * 0.25;
      if (t >= duration - 0.5) break;
      if (t >= 10.0 && t < 12.0) continue; // Clear room for the riser

      const note = bassNotes[b % bassNotes.length];
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(note, t);
      bGain.gain.setValueAtTime(0.4, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      bOsc.connect(bGain);
      bGain.connect(masterGain);
      bOsc.start(t);
      bOsc.stop(t + 0.2);
    }

    // Render audio
    const rendered = await ctx.startRendering();
    const ch0 = rendered.getChannelData(0);
    const ch1 = rendered.getChannelData(1);

    // Encode to 16-bit PCM WAV
    const numChannels = 2;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = totalSamples * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    function writeString(offset, str) {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true); // 16-bit
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < totalSamples; i++) {
      let s0 = Math.max(-1, Math.min(1, ch0[i]));
      let s1 = Math.max(-1, Math.min(1, ch1[i]));
      view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7FFF, true);
      offset += 2;
      view.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7FFF, true);
      offset += 2;
    }

    // Return as base64 string
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }, { sampleRate: SAMPLE_RATE, duration: DURATION, beatDuration: BEAT_DURATION });

  await browser.close();

  const outDir = path.resolve('assets/audio');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  const wavPath = path.join(outDir, 'soundtrack.wav');
  fs.writeFileSync(wavPath, Buffer.from(wavBase64, 'base64'));
  console.log(`Soundtrack generated successfully: ${wavPath} (${fs.statSync(wavPath).size} bytes)`);
}

generateSoundtrack().catch(err => {
  console.error('Audio generation failed:', err);
  process.exit(1);
});
