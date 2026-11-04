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

fs.mkdirSync(path.join(__dirname, 'rec'), { recursive: true });
const browser = await chromium.launch({ executablePath });
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: path.join(__dirname, 'rec'), size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();

const sleep = ms => new Promise(r => setTimeout(r, ms));
const goto_view = async (label, wait = 7000) => {
  try { await page.mouse.click(24, 26); } catch {}
  await sleep(1200);
  try {
    await page.click(`text=${label}`, { timeout: 5000 });
  } catch { try { await page.click(`text=${label.replace(/^[^ ]+ /, '')}`, { timeout: 3000 }); } catch {} }
  await sleep(wait);
};

await page.goto('https://wolfcrmt.netlify.app', { waitUntil: 'networkidle' });
await sleep(1500);

// login
await page.fill('input[type="email"]', 'felipesoares@wolftech.com');
await page.fill('input[type="password"]', '261256');
await page.click('button[type="submit"], button:has-text("Entrar")');
await sleep(9000); // portal carrega

// entra no modulo CRM
try { await page.click('text=Acessar', { timeout: 6000 }); } catch { await page.click('text=CRM Wolf Tech', { timeout: 4000 }); }
await sleep(9000); // dashboard do CRM

// passeio pelas telas — ritmo da narração
await goto_view('Funil Comercial', 9000);
await goto_view('Base de Leads', 9000);
await goto_view('Academia de Vendas', 9000);
await goto_view('Automações', 8000);
await goto_view('Criar Automação', 8000);
await goto_view('Dashboard', 4000);

await context.close();
await browser.close();
console.log('gravacao ok:', fs.readdirSync(path.join(__dirname, 'rec')));
