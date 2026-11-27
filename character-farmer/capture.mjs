import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('captures');
await mkdir(outDir, { recursive: true });

const views = ['hero', 'front', 'orbit35', 'orbitNeg35', 'profile', 'rear', 'head', 'hands', 'hoeHand', 'canHand'];
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'new',
  args: ['--hide-scrollbars', '--no-sandbox'],
  defaultViewport: { width: 800, height: 1100, deviceScaleFactor: 1 },
});

try {
  for (const view of views) {
    const page = await browser.newPage();
    await page.setCacheEnabled(false);
    page.on('pageerror', (err) => console.error('pageerror', view, err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error('console', view, msg.text());
    });
    const url = `http://127.0.0.1:8765/preview/index.html?view=${view}&hud=0&t=${Date.now()}`;
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.waitForFunction('window.__IMG2THREEJS_READY__ === true', { timeout: 30000 });
    await page.evaluate((name) => window.__FARMBOY__.setCamera(name), view);
    await new Promise((r) => setTimeout(r, 800));
    const dest = path.join(outDir, `${view}.png`);
    await page.screenshot({ path: dest, type: 'png' });
    console.log('wrote', dest);
    await page.close();
  }
} finally {
  await browser.close();
}
