import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

async function renderBeatFrames() {
  const outDir = path.resolve('renders/beat_frames');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  console.log('Launching Chrome to render 30 beat preview frames...');
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--disable-gpu-vsync', '--disable-frame-rate-limit', '--no-sandbox']
  });

  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 }
  });

  const htmlPath = 'file:///' + path.resolve('showreel.html').replace(/\\/g, '/');
  await page.goto(htmlPath);
  await page.evaluate(() => document.fonts.ready);

  console.log('Rendering frames at each 0.5s beat mark (30 beats total)...');
  for (let b = 0; b < 30; b++) {
    const t = b * 0.5;
    await page.evaluate((time) => window.seek(time), t);
    const filename = `beat_${String(b).padStart(2, '0')}_t${t.toFixed(1)}s.png`;
    const filePath = path.join(outDir, filename);
    await page.screenshot({ path: filePath, type: 'png' });
    console.log(`Rendered beat ${b} (t=${t.toFixed(2)}s) -> ${filename}`);
  }

  await browser.close();
  console.log('All 30 beat frames rendered successfully in renders/beat_frames');
}

renderBeatFrames().catch(err => {
  console.error('Beat frame render failed:', err);
  process.exit(1);
});
