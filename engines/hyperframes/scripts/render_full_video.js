import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const WIDTH = 1920;
const HEIGHT = 1080;
const DURATION = 15.0; // seconds
const FPS = 60;
const SUBFRAMES_PER_FRAME = 3;
const TOTAL_SUBFRAMES = DURATION * FPS * SUBFRAMES_PER_FRAME; // 2700
const SUBFRAME_RATE = FPS * SUBFRAMES_PER_FRAME; // 180 fps
const NUM_WORKERS = 2; // Stable 2-worker configuration to avoid Chrome thread contention

async function renderFullShowreel() {
  const subframesDir = path.resolve('renders/subframes');
  if (!fs.existsSync(subframesDir)) {
    fs.mkdirSync(subframesDir, { recursive: true });
  }

  const audioPath = path.resolve('assets/audio/soundtrack.wav');
  if (!fs.existsSync(audioPath)) {
    throw new Error(`Soundtrack not found at ${audioPath}`);
  }

  console.log(`Starting subframe render:`);
  console.log(`- Duration: ${DURATION}s`);
  console.log(`- Final Frame Rate: ${FPS} fps (900 frames)`);
  console.log(`- Subframe Rate: ${SUBFRAME_RATE} fps (${TOTAL_SUBFRAMES} subframes)`);
  console.log(`- Motion Blur: 3-subframe tmix blend`);
  console.log(`- Workers: ${NUM_WORKERS} parallel browser pages`);

  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: [
      '--disable-gpu-vsync',
      '--disable-frame-rate-limit',
      '--no-sandbox',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding'
    ]
  });

  const htmlPath = 'file:///' + path.resolve('showreel.html').replace(/\\/g, '/');

  // Count existing frames
  let existing = 0;
  for (let s = 0; s < TOTAL_SUBFRAMES; s++) {
    const p = path.join(subframesDir, `frame_${String(s).padStart(5, '0')}.png`);
    if (fs.existsSync(p) && fs.statSync(p).size > 1000) existing++;
  }
  console.log(`Existing valid subframes on disk: ${existing}/${TOTAL_SUBFRAMES}`);

  // Create worker chunks
  const chunkSize = Math.ceil(TOTAL_SUBFRAMES / NUM_WORKERS);
  const workerRanges = [];
  for (let w = 0; w < NUM_WORKERS; w++) {
    const start = w * chunkSize;
    const end = Math.min(start + chunkSize, TOTAL_SUBFRAMES);
    if (start < end) {
      workerRanges.push({ id: w, start, end });
    }
  }

  let completedFrames = existing;
  const startTime = Date.now();

  const workerPromises = workerRanges.map(async ({ id, start, end }) => {
    const context = await browser.newContext({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1
    });
    context.setDefaultTimeout(0); // Disable all timeouts
    const page = await context.newPage();
    page.setDefaultTimeout(0);

    await page.goto(htmlPath);
    await page.evaluate(() => document.fonts.ready);

    for (let s = start; s < end; s++) {
      const frameFilename = `frame_${String(s).padStart(5, '0')}.png`;
      const framePath = path.join(subframesDir, frameFilename);

      // Skip already completed frames
      if (fs.existsSync(framePath) && fs.statSync(framePath).size > 1000) {
        continue;
      }

      const t = s / SUBFRAME_RATE;
      await page.evaluate((seekTime) => window.seek(seekTime), t);
      await page.screenshot({ path: framePath, type: 'png', timeout: 0 });

      completedFrames++;
      if (completedFrames % 100 === 0 || completedFrames === TOTAL_SUBFRAMES) {
        const elapsed = (Date.now() - startTime) / 1000;
        const fps = elapsed > 0 ? ((completedFrames - existing) / elapsed).toFixed(1) : '0';
        const remaining = fps > 0 ? ((TOTAL_SUBFRAMES - completedFrames) / fps).toFixed(0) : '...';
        console.log(`Progress: ${completedFrames}/${TOTAL_SUBFRAMES} subframes (${((completedFrames / TOTAL_SUBFRAMES) * 100).toFixed(1)}%) | ${fps} fps | ETA: ${remaining}s`);
      }
    }

    await context.close();
  });

  await Promise.all(workerPromises);
  await browser.close();

  console.log(`All ${TOTAL_SUBFRAMES} subframes verified!`);

  // FFMPEG BLENDING & ENCODING
  console.log('\nMuxing video with 3-subframe tmix motion blur & audio...');
  const outMp4Path = path.resolve('renders/showreel.mp4');
  if (fs.existsSync(outMp4Path)) {
    fs.unlinkSync(outMp4Path);
  }

  const inputPattern = path.join(subframesDir, 'frame_%05d.png').replace(/\\/g, '/');
  const safeAudioPath = audioPath.replace(/\\/g, '/');
  const safeOutPath = outMp4Path.replace(/\\/g, '/');

  const ffmpegCmd = `ffmpeg -y -framerate 180 -i "${inputPattern}" -i "${safeAudioPath}" -filter_complex "[0:v]tmix=frames=3:weights='1 1 1',select='eq(mod(n\\,3)\\,2)',setpts=N/(60*TB)[v]" -map "[v]" -map 1:a -c:v libx264 -crf 14 -preset medium -pix_fmt yuv420p -c:a aac -b:a 320k -shortest "${safeOutPath}"`;

  console.log('Executing ffmpeg encode...');
  execSync(ffmpegCmd, { stdio: 'inherit' });

  if (fs.existsSync(outMp4Path)) {
    const stat = fs.statSync(outMp4Path);
    console.log(`\n======================================================`);
    console.log(`SUCCESS! Final MP4 rendered: ${outMp4Path}`);
    console.log(`File size: ${(stat.size / (1024 * 1024)).toFixed(2)} MB`);
    console.log(`======================================================\n`);
  } else {
    throw new Error('ffmpeg failed to generate showreel.mp4');
  }
}

renderFullShowreel().catch(err => {
  console.error('Render process failed:', err);
  process.exit(1);
});
