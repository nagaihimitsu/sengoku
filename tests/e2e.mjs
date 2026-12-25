// Plays the real UI in Chromium: start -> assign -> attack -> battle -> reward -> rival turns -> save/load.
// Usage: npm run e2e [-- <screenshot dir>]
import { createRequire } from 'node:module';
import { createServer } from 'vite';
// Development server is used so failures point at source lines.
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
await server.warmupRequest('/src/main.tsx');
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const assert = (ok, what) => { if (!ok) throw new Error(`FAILED: ${what}`); console.log('ok -', what); };

async function run(name, viewport, touch) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const noOverflow = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways overflow on ${where}`);
  const btn = (t) => page.getByRole('button', { name: t });
  await page.goto(url);
  await page.waitForTimeout(500);
  await shot('1-title'); await noOverflow('title');
  await page.locator('[data-faction=blue]').click();
  await btn('青ノ国で始める').click();
  await page.waitForTimeout(700);
  await shot('2-map'); await noOverflow('map');

  // assignment: a stationed warrior must disappear from the attacking pool
  await btn(/^蒼海城/).dispatchEvent('click');
  await btn('守将を替える').click();
  await page.locator('.wrow', { hasText: '時雨' }).click();
  assert(await page.locator('.tpanel .guard b').textContent() === '時雨', `${name}: assigned warrior guards the capital`);
  await btn(/^石倉/).dispatchEvent('click');
  await shot('3-territory');
  await btn('攻め込む').click();
  assert(await page.locator('.wrow', { hasText: '時雨' }).count() === 0, `${name}: stationed warrior cannot join an attack`);
  await shot('4-party');
  await btn('戦を始める').click();
  await page.locator('.hc').first().waitFor();
  const idle = () => page.locator('.res .end:not([disabled]), .modal h2').first().waitFor({ timeout: 30000 });
  await idle();
  assert(await page.locator('.hc').count() === 5 && (await page.locator('.energy').textContent()).includes('3/3'), `${name}: battle opens with 5 cards and 3 energy`);
  await shot('5-battle'); await noOverflow('battle');
  await page.locator('.unit.ally .techbtn').first().click();
  if (await page.locator('.unit.enemy.aim').count()) await page.locator('.unit.enemy.aim .figure').first().click();
  await idle();
  assert(!(await page.locator('.manabox').textContent()).includes('100/'), `${name}: tapping a warrior spends mana`);

  let shots = 0;
  for (let i = 0; i < 250 && !(await page.locator('.modal h2').count()); i++) {
    const cap = page.locator('.capbtn');
    if (await cap.count()) { if (!shots++) await shot('6-capture'); await cap.first().click(); await idle(); continue; }
    const tech = page.locator('.techbtn:not([disabled])');
    const card = page.locator('.hc:has(.card.atk:not(.poor))').or(page.locator('.hc:has(.card:not(.poor))'));
    if (await tech.count()) await tech.first().click();
    else if (await card.count()) await card.first().click();
    else { await btn('番を終える').click(); await idle(); continue; }
    const aim = page.locator('.unit.aim .figure');
    if (await aim.count()) await aim.first().click();
    await idle();
  }
  await page.waitForTimeout(200);
  await shot('7-result');
  const title = await page.locator('.modal h2').textContent();
  assert(/制圧|失敗/.test(title), `${name}: battle reaches a result (${title})`);
  if (await page.locator('.pick').count()) {
    await page.locator('.pick').first().click(); await btn('この札を得る').click();
    assert((await btn(/^札/).textContent()).includes('11'), `${name}: reward card joins the deck`);
  } else await btn('進む').click();
  await btn(/^設定/).click(); await btn('記録する').click();

  await btn('ターン終了').click();
  await page.waitForTimeout(1200); await shot('8-rivals');
  await page.locator('.cmd .end:not([disabled]), .modal h2').first().waitFor({ timeout: 30000 });
  await shot('9-next');
  await page.reload(); await page.waitForTimeout(300);
  await btn(/^記録を読む/).click();
  assert((await page.locator('.me').textContent()).includes('第1ターン'), `${name}: manual save restores the recorded turn`);
  await btn(/^武将/).click(); await shot('10-roster'); await noOverflow('roster');
  assert(!errors.length, `${name}: no runtime errors ${errors.join(' | ')}`);
  await ctx.close();
}
try {
  await Promise.all([run('desktop', { width: 1280, height: 800 }, false), run('phone', { width: 390, height: 844 }, true)]);
} catch (e) { console.error(e.message); process.exitCode = 1; }
await browser.close(); await server.close();
