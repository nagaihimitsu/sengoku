// Downloads the built game in Chromium, takes the server away and plays on; then a new version comes out.
// Usage: npm run e2e:offline [-- <screenshot dir>]
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2], dir = mkdtempSync(join(tmpdir(), 'sengoku-')), assert = (ok, what) => { if (!ok) throw new Error(`FAILED: ${what}`); console.log('ok -', what); };
cpSync(new URL('../dist', import.meta.url).pathname, dir, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
// In a folder of its own, like on GitHub Pages. `mode`: how the network behaves.
let mode = 'up', asked = [], spoil = null;
const server = createServer((q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]).replace(/^\/sengoku\//, '') || 'index.html';
  if (mode === 'down') { q.socket.destroy(); return; }
  if (mode === 'hangs') return;
  asked.push(path);
  if (path === spoil) { r.writeHead(200, { 'content-type': 'text/html' }).end('<h1>Wi-Fi login</h1>'); return; }
  try { const data = readFileSync(join(dir, path)); r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(data); } catch { r.writeHead(404).end(); }
});
await new Promise((go) => server.listen(0, '127.0.0.1', go));
const url = `http://127.0.0.1:${server.address().port}/sengoku/`, browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  await ctx.addInitScript(() => { localStorage.getItem('sengoku.guide') ?? localStorage.setItem('sengoku.guide', '{"on":false,"seen":[]}'); });
  page.setDefaultTimeout(10000); page.on('pageerror', (e) => errors.push(e.message));
  const btn = (t) => page.getByRole('button', { name: t }), shot = async (n) => { if (out) await page.screenshot({ path: `${out}/offline-${n}.png` }); };
  const cached = () => page.evaluate(async () => (await (await caches.open('sengoku-offline')).keys()).map((r) => r.url)), list = () => JSON.parse(readFileSync(join(dir, 'offline.json'), 'utf8'));
  await page.goto(url); await btn('ダウンロードして、通信なしで遊ぶ').waitFor(); await shot('1-title');
  assert(await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !r)) && !(await cached()).length, 'nothing is kept before it is asked for');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways overflow on the title');

  spoil = 'assets/' + list().files.map(([f]) => f).find((f) => f.includes('map-')).slice(7);
  await btn('ダウンロードして、通信なしで遊ぶ').click(); await page.getByText(/MB）/).waitFor(); await shot('2-window');
  await btn('ダウンロードする').click(); await page.getByRole('alert').waitFor(); await shot('3-failed');
  assert((await page.getByRole('alert').textContent()).includes('通信を確かめて') && !(await cached()).some((u) => u.endsWith('/sengoku/')), 'a login page in place of a file is not taken for the file');
  spoil = null; const before = (await cached()).length; asked = [];
  await btn('ダウンロードする').click(); await page.getByText('ダウンロード済み').waitFor(); await shot('4-ready');
  assert((await cached()).length === list().files.length + 2, 'everything on the list, the page and the list itself are kept');
  assert(before > 0 && asked.filter((f) => f.startsWith('assets/')).length <= list().files.length - before, 'the second attempt goes on where the first one stopped');
  await btn('閉じる').last().click(); assert(!await btn('ダウンロードして、通信なしで遊ぶ').count(), 'the offer goes once it is taken');

  mode = 'down'; const missed = []; page.on('requestfailed', (r) => missed.push(r.url()));
  // No HTTP cache: only what was downloaded on purpose may answer.
  const cdp = await ctx.newCDPSession(page); await cdp.send('Network.clearBrowserCache');
  await page.reload(); await btn('青ノ国で始める').click(); await btn(/^橋詰/).click(); await btn('攻め込む').click(); await btn(/^(出陣する|戦を始める)/).click(); await page.locator('.hc').first().waitFor(); await shot('5-battle');
  assert(await page.locator('.hc').count() === 5, 'without a network the game starts, up to a battle');
  assert(await page.evaluate(() => document.fonts.ready.then(() => [...document.fonts].some((f) => f.family.includes('Shippori') && f.status === 'loaded') && ![...document.fonts].some((f) => f.status === 'error'))), 'with its own typeface');
  assert(!missed.filter((u) => !u.endsWith('offline.json')).length, `and no file is missing (${missed})`);
  const late = await ctx.newPage(); await late.goto(`${url}index.html`); await late.getByRole('button', { name: /^続きから/ }).waitFor(); await late.close();
  assert(true, 'a new window opens too, with the campaign that was saved');
  mode = 'hangs'; const t = Date.now(); await page.reload({ waitUntil: 'commit' }); await btn(/^続きから/).waitFor(); assert(Date.now() - t < 8000, 'a network that never answers is not waited for');

  // a new version
  mode = 'up'; const l = list(), js = l.files.find(([f]) => /assets\/index-.*js$/.test(f)), old = js[0]; js[0] = 'assets/index-NEWER000.js'; l.version = 'newer';
  renameSync(join(dir, old), join(dir, js[0])); writeFileSync(join(dir, 'offline.json'), JSON.stringify(l)); writeFileSync(join(dir, 'index.html'), readFileSync(join(dir, 'index.html'), 'utf8').replace(old, js[0]));
  asked = []; await page.reload(); assert(await page.evaluate((f) => !!document.querySelector(`script[src$="${f}"]`), js[0]), 'a new version is played at once');
  const have = () => page.evaluate(async () => (await (await caches.match('./offline-state', { cacheName: 'sengoku-offline' }))?.json())?.version);
  for (let i = 0; i < 100 && await have() !== 'newer'; i++) await page.waitForTimeout(100);
  assert(asked.filter((f) => f.startsWith('assets/')).every((f) => f === js[0]) && asked.includes('index.html'), 'and downloaded on the quiet, only what is new');
  mode = 'down'; await page.reload(); await btn(/^続きから/).waitFor();
  assert(await page.evaluate((f) => !!document.querySelector(`script[src$="${f}"]`), js[0]), 'and is there without a network');
  for (let i = 0; i < 30 && (await cached()).some((u) => u.endsWith(old)); i++) await page.waitForTimeout(100);
  assert(!(await cached()).some((u) => u.endsWith(old)), 'what only the old version needed is gone');

  await btn('設定').click(); await page.getByText('ダウンロード済み').scrollIntoViewIfNeeded(); await shot('6-settings'); mode = 'up'; await btn(/^ダウンロードを消す/).click(); await btn('ダウンロードする').waitFor();
  assert(!(await page.evaluate(() => caches.keys())).includes('sengoku-offline') && await page.evaluate(() => !!localStorage.getItem('sengoku.save.auto')), 'it can be taken away, the campaign stays');
  await page.reload(); await btn(/^続きから/).waitFor(); assert(!errors.length, `no errors ${errors.join(' | ')}`);
} catch (e) { console.error(e.message.startsWith('FAILED') ? e.message : e.stack); process.exitCode = 1; }
await browser.close(); server.closeAllConnections(); server.close(); rmSync(dir, { recursive: true, force: true });
