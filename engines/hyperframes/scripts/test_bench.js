import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--disable-gpu-vsync', '--disable-frame-rate-limit', '--no-sandbox']
  });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.setContent('<div style="width:1920px;height:1080px;background:#000;color:#fff;font-size:100px;display:flex;align-items:center;justify-content:center;">TEST</div>');
  const t0 = Date.now();
  for (let i = 0; i < 10; i++) {
    await page.screenshot({ type: 'png' });
  }
  const dt = Date.now() - t0;
  console.log(`10 screenshots took ${dt}ms (${dt/10}ms per frame)`);
  await browser.close();
})();
