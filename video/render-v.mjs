import { pathToFileURL } from 'url';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const playwrightIndex = path.join(__dirname, '..', 'frontend', 'node_modules', 'playwright', 'index.mjs');
const { chromium } = await import(pathToFileURL(playwrightIndex).href);

const pwDir = `${process.env.LOCALAPPDATA}/ms-playwright`;
const shellDir = fs.readdirSync(pwDir).filter(d => d.startsWith('chromium_headless_shell')).sort().pop();
const executablePath = `${pwDir}/${shellDir}/chrome-headless-shell-win64/chrome-headless-shell.exe`;

fs.mkdirSync(path.join(__dirname, 'frames-v'), { recursive: true });
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto(pathToFileURL(path.join(__dirname, 'cenas-v.html')).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

for (let i = 1; i <= 8; i++) {
  const el = await page.$(`#c${i}`);
  await el.screenshot({ path: path.join(__dirname, 'frames-v', `c${String(i).padStart(2, '0')}.png`) });
  console.log(`c${String(i).padStart(2, '0')}.png`);
}
await browser.close();
