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
  await btn(/^蒼嶺城/).click();
  await btn('守将を替える').click();
  await page.locator('.wrow', { hasText: '時雨' }).click();
  assert(await page.locator('.tpanel .guard p>b').textContent() === '時雨', `${name}: assigned warrior guards the capital`);
  await btn(/^橋詰/).click();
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
  await btn('募兵').last().click();
  assert(await page.locator('.over .modal').count() === 1, `${name}: recruiting opens in the middle of a battle`);
  await btn('閉じる').last().click();
  await page.locator('.unit.enemy .figure').first().click();
  assert(await page.locator('.foeinfo .tag.mv').count() >= 2, `${name}: tapping an enemy lists its moves`); await shot('5b-foe'); await btn('閉じる').last().click();
  await btn(/^山札/).click(); assert(await page.locator('.modal .card').count() >= 2 && await page.locator('.modal h2').textContent() !== '', `${name}: the draw pile can be inspected`); await shot('5c-pile'); await btn('閉じる').last().click();
  await btn(/^効果/).click(); await shot('5d-effects'); await noOverflow('effects'); await btn('閉じる').last().click();
  /** With a finger: touch, read, then use. With a mouse: click. */
  const hit = (l) => (touch ? l.tap() : l.click());
  const use = async () => { const go = page.locator('.peek .primary'); if (touch && await go.count()) await go.tap(); const aim = page.locator('.unit.aim .plate2'); if (await aim.count()) await hit(aim.first()); };
  await hit(page.locator('.unit.ally .techbtn').first());
  if (touch) { assert(await page.locator('.peek .ptext').count() === 1, `${name}: a touched technique is explained before it is used`); await shot('5e-tech'); assert((await page.locator('.manabox').textContent()).includes('100/'), `${name}: the first touch spends nothing`); }
  await use(); await idle();
  assert(!(await page.locator('.manabox').textContent()).includes('100/'), `${name}: tapping a warrior spends mana`);
  if (touch) await fingers();

  const over = async () => await page.locator('.modal h2').count() > 0 && !await page.locator('.choices.ask').count();
  let shots = 0, asked = 0;
  for (let i = 0; i < 300 && !await over(); i++) {
    if (await page.locator('.choices.ask').count()) { // a card asks for cards
      if (!asked++) await shot('6b-choice');
      for (const p of await page.locator('.choices.ask .pick').all()) { if (await page.locator('.modal footer .primary').isEnabled()) break; await hit(p); }
      await hit(page.locator('.modal footer .primary')); await idle(); continue;
    }
    const cap = page.locator('.capbtn');
    if (await cap.count()) { if (!shots++) await shot('6-capture'); await hit(cap.first()); await idle(); continue; }
    const tech = page.locator('.techbtn[aria-disabled=false]:not([disabled])'), card = page.locator('.hc:has(.card:not(.poor))');
    if (await tech.count()) await hit(tech.first());
    else if (await card.count()) await (touch ? card.first().tap({ position: { x: 12, y: 40 } }) : card.first().click());
    else { await hit(btn('番を終える')); await idle(); continue; }
    await use(); await idle();
  }
  /** What a finger does with the hand: leaf through it, put a card back, throw one at an enemy. */
  async function fingers() {
    const cdp = await ctx.newCDPSession(page), at = async (l) => { const q = await l.boundingBox(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; };
    const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
    const slide = async (from, to) => { await send('touchStart', from); for (let k = 1; k <= 8; k++) await send('touchMove', { x: from.x + ((to.x - from.x) * k) / 8, y: from.y + ((to.y - from.y) * k) / 8 }); };
    const cards = page.locator('.hc'), name1 = () => page.locator('.peek h3').textContent(), n = await cards.count();
    const a = await at(cards.nth(0)), z = await at(cards.nth(n - 1));
    await slide(a, z); await send('touchEnd');
    assert(await cards.nth(n - 1).evaluate((x) => x.classList.contains('on')) && (await name1()) === await cards.nth(n - 1).locator('.cname').textContent(), `${name}: sliding across the hand leafs through it`);
    assert(await cards.count() === n, `${name}: leafing uses nothing`); await shot('5f-peek');
    await page.locator('.peek .x').tap(); await page.waitForTimeout(150); assert(await page.locator('.peek').count() === 0, `${name}: a card can be put back`);
    const blow = page.locator('.hc[data-card^=naguru]').first(), foe = page.locator('.unit.enemy .plate2').nth(1);
    if (await blow.count()) {
      const uid = await blow.getAttribute('data-uid'), b = await blow.boundingBox();
      await slide({ x: b.x + 14, y: b.y + 60 }, await at(foe)); await shot('5g-drag');
      assert(await page.locator('.unit.hot').count() === 1, `${name}: the enemy under a dragged card lights up`);
      await send('touchEnd'); await page.waitForTimeout(100); await idle();
      assert(await page.locator(`.hc[data-uid="${uid}"]`).count() === 0, `${name}: a card thrown at an enemy is used`);
    }
    await cdp.detach();
  }
  await page.waitForTimeout(200);
  await shot('7-result');
  const title = await page.locator('.modal h2').textContent();
  assert(/制圧|失敗/.test(title), `${name}: battle reaches a result (${title})`);
  const leaveShop = async () => { if (await btn('店を出る').count()) await btn('店を出る').click(); }; // the merchant may come after any win
  if (await page.locator('.pick').count()) {
    await page.locator('.pick').first().click(); await btn('この札を得る').click(); await leaveShop();
    assert((await btn(/^札/).textContent()).includes('12'), `${name}: reward card joins the deck`);
  } else { await btn('進む').click(); await leaveShop(); }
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
/** Story of a place, then the merchant, from prepared saves so that nothing depends on luck. */
async function places(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), Shop = await server.ssrLoadModule('/src/engine/shop.ts');
  const s = G.newGame('blue', 7); s.money = 6000; s.sites.noticed = ['aomine'];
  const m = G.newGame('blue', 7); m.money = 6000; Shop.openShop(m, 'player');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const btn = (t) => page.getByRole('button', { name: t });
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  await open(s);
  assert(await page.locator('.emote').count() === 1, `${name}: a warrior signals a story`);
  await shot('11-emote');
  await btn(/^蒼嶺城.*逸話あり/).click();
  await shot('12-visit');
  await btn('訪れる').click();
  await wide('story'); await shot('13-story');
  await btn('募兵').last().click(); assert(await page.locator('.over .modal').count() === 1, `${name}: recruiting opens during a story`); await page.locator('.over footer .btn').first().click();
  await btn(/^先祖に札を供える/).click();
  await page.locator('.cardgrid .pick').first().click();
  await shot('14-remove');
  await btn('この札を手放す').click(); await shot('15-end');
  await btn('この地を後にする').click();
  await page.locator('.cmd .end:not([disabled]), .modal h2').first().waitFor({ timeout: 30000 });
  assert(!(await page.locator('.me').textContent()).includes('第1ターン') || await page.locator('.modal h2').count() === 1, `${name}: the visit spent the turn`);
  assert(await page.locator('.label.castle u.done').count() === 1, `${name}: the story is marked as finished`);
  const h = G.newGame('blue', 7);
  for (const [id, hp] of [['isogai', 12], ['shizuku', 30], ['kaidou', 41]]) h.warriors[id].hp = hp;
  await open(h);
  assert(await page.locator('.pawn .whp').count() === 1, `${name}: a wounded guard shows it on the map`);
  await btn(/^武将/).click(); await page.locator('.wrow', { hasText: '磯貝' }).click();
  assert((await page.locator('.hpline').textContent()).includes('12/81'), `${name}: the roster shows the current HP`);
  await wide('roster'); await shot('21-wounded'); await btn('閉じる').last().click();
  await page.locator('.pin.target').first().click(); await btn('攻め込む').click();
  assert(await page.locator('.modal .bad', { hasText: '磯貝' }).count() === 1, `${name}: the party screen warns about deep wounds`);
  await wide('party'); await shot('22-party'); await btn('戦を始める').click();
  await page.locator('.unit.ally').first().waitFor();
  assert((await page.locator('.unit.ally', { hasText: '磯貝' }).textContent()).includes('12/81'), `${name}: the battle starts with the wounds`);
  const t = G.newGame('blue', 7); // a conquered capital: three treasures and three cards
  Object.assign(t, { phase: 'result', result: { fought: true, won: true, kind: 'offense', territory: 'kinrei', ownerChanged: true, attacker: 'blue', exp: [], dead: [], captured: [], lostCaptured: [], eliminated: 'yellow', capitalBonus: true, cards: ['tezuma', 'dokuya', 'bunshin', 'houroku'], curses: ['onnen'], cardBlocked: false, relics: G.TREASURES.slice(0, 3), gold: 120 } });
  await open(t); await wide('spoils'); await page.locator('.treasures .ware').nth(1).click(); await page.locator('.pick').first().click(); await shot('27-treasure');
  await btn('札と宝を得る').click(); if (await btn('店を出る').count()) await btn('店を出る').click();
  assert(await page.locator('.relicbar .relicon').count() === 1, `${name}: the chosen treasure is kept`);
  await open(m);
  await wide('shop'); await shot('16-shop');
  await btn('募兵').last().click(); assert(await page.locator('.over .modal').count() === 1, `${name}: recruiting opens in the shop`); await page.locator('.over footer .btn').first().click();
  await page.locator('.ware.cards').first().click(); await btn(/を買う$/).click();
  assert(await page.locator('.price.sold').count() === 1, `${name}: a bought card is sold out`);
  assert(await page.locator('.ware.free .card.free').count() >= 2 && await page.locator('.ware.cards .card.ninja').count() === await page.locator('.ware.cards').count(), `${name}: colourless cards have a shelf of their own`);
  await page.locator('.ware.free').first().click(); await btn(/を買う$/).click();
  assert(await page.locator('.price.sold').count() === 2, `${name}: colourless cards can be bought`);
  await page.locator('.ware.purge').click(); await page.locator('.cardgrid .pick').first().click(); await btn(/^手放す/).click();
  await page.locator('.ware.relics').first().click(); await shot('17-bought'); await btn(/を買う$/).click();
  assert(await page.locator('.price.sold').count() === 4, `${name}: removal and relic are bought too`);
  await btn('店を出る').click();
  assert(await page.locator('.relicbar .relicon').count() === 1, `${name}: the relic is shown on the map`);
  await shot('18-relic');
  await btn('募兵').last().click();
  await wide('recruiting'); await shot('19-recruit');
  assert(await page.locator('.over .wrow', { hasText: '青ノ国の武士' }).count() === 1 && await page.locator('.over .wrow', { hasText: /赤ノ国|黄ノ国/ }).count() === 0, `${name}: only people of the own nation or of none answer the call`);
  const row = page.locator('.over .wrow', { hasText: '町人' });
  await row.click(); await btn(/^町人を雇う/).click();
  assert((await row.textContent()).includes('雇用中') && await page.locator('.over footer .btn.gold').isDisabled(), `${name}: the same person cannot be hired twice`);
  await page.locator('.over .wrow', { hasText: '野武士' }).click();
  await shot('20-hired');
  await page.locator('.over footer .btn').first().click();
  await btn(/^設定/).click(); await btn('図鑑').click();
  for (const [tab, n] of [['忍術', '23-cards'], ['無色', '23b-free'], ['状態札', '23c-status'], ['呪い札', '23d-curse'], ['家宝', '24-relics'], ['敵', '25-foes'], ['言葉', '26-words']]) { await page.locator('.tabs button', { hasText: tab }).first().click(); await wide(`the book: ${tab}`); await shot(n); }
  await btn('閉じる').last().click();
  await btn(/^武将/).click();
  assert(await page.locator('.wrow', { hasText: '町人' }).count() === 1, `${name}: the hired hand is in the roster`);
  assert(!errors.length, `${name}: no runtime errors in stories and shop ${errors.join(' | ')}`);
  await ctx.close();
}
try {
  await Promise.all([places('desktop', { width: 1280, height: 800 }, false), places('phone', { width: 390, height: 844 }, true), run('desktop', { width: 1280, height: 800 }, false), run('phone', { width: 390, height: 844 }, true)]);
} catch (e) { console.error(e.message); process.exitCode = 1; }
await browser.close(); await server.close();
