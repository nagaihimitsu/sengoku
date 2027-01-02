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
// Everything but the part about newcomers is played by somebody who needs no guide.
const newContext = browser.newContext.bind(browser);
browser.newContext = async ({ guided, ...o }) => { const c = await newContext(o); if (!guided) await c.addInitScript(() => { localStorage.getItem('sengoku.guide') ?? localStorage.setItem('sengoku.guide', '{"on":false,"seen":[]}'); }); return c; };
const assert = (ok, what) => { if (!ok) throw new Error(`FAILED: ${what}`); console.log('ok -', what); };

async function run(name, viewport, touch) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000);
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

  assert(await page.locator('.idlers button').count() === 3 && (await page.locator('.idlehead').textContent()).includes('待機3'), `${name}: the map shows who is free`);
  if (touch) await roam();
  // assignment: whoever defends or governs a place is not offered for a sortie, the relieved defender is
  await btn(/^蒼嶺城/).click();
  await btn('守将を替える').click();
  await page.locator('.wrow', { hasText: '時雨' }).click();
  assert(await page.locator('.holder .name b').first().textContent() === '時雨', `${name}: assigned warrior guards the capital`);
  await btn(/^武将/).click(); await page.locator('.sorter select').selectOption('hp');
  const hps = (await page.locator('.modal .wrow .whp b').allTextContents()).map((x) => parseInt(x)); assert(hps.length > 3 && hps.every((x, i) => !i || hps[i - 1] >= x), `${name}: the list can be sorted by HP (${hps})`); await page.locator('.modal>header .x').last().click();
  await btn(/^橋詰/).click();
  await shot('3-territory');
  await btn('攻め込む').click();
  let names = await page.locator('.modal .slot>b').allTextContents();
  assert(names.slice().sort().join() === ['海堂 龍臣', '磯貝 剛右衛門', '雫'].sort().join() && await page.locator('.modal .slot .whp').count() === 3, `${name}: only those without a post march (${names})`);
  const goes = page.locator('.muster footer .btn.danger'); for (const left of [2, 1, 0]) { await page.locator('.modal .wrow.on').first().click(); assert(await page.locator('.modal .slot:not(.vacant)').count() === left && await goes.isDisabled() === !left, `${name}: ${left} may march`); if (left === 1) await shot('3b-one'); }
  for (let i = 0; i < 3; i++) await page.locator('.modal .wrow:not(.on)').first().click(); names = await page.locator('.modal .slot>b').allTextContents(); assert(await page.locator('.modal .slot.vacant').count() === 0, `${name}: and all three again`);
  await page.locator('.slot:not(.leader)').first().click(); assert(await page.locator('.slot.leader>b').textContent() === names[1], `${name}: but who leads is still a choice`);
  const why = page.getByRole('button', { name: '決まりを見る' }); assert(await why.getAttribute('aria-expanded') === 'false' && await page.locator('.rules').count() === 0, `${name}: the rules wait behind a question mark`); await why.click(); assert((await page.locator('.rules').textContent()).includes('待機中の者だけ'), `${name}: and one touch shows them`); await why.click();
  await noOverflow('party'); await shot('4-party');
  await btn(/^(出陣する|戦を始める)/).click();
  await page.locator('.hc').first().waitFor();
  const idle = () => page.locator('.res .end:not([disabled]), .modal h2').first().waitFor({ timeout: 30000 });
  await idle();
  assert(await page.locator('.hc').count() === 5 && (await page.locator('.energy').textContent()).includes('3/3'), `${name}: battle opens with 5 cards and 3 energy`);
  await shot('5-battle'); await noOverflow('battle');
  assert(await btn('募兵').count() === 0, `${name}: nobody is hired in the middle of a battle`);
  await btn('撤退').click(); assert(await page.getByText('撤退する？').count() === 1 && await btn('募兵').count() === 0, `${name}: a question asks for its answer and nothing else`); await btn('戦いを続ける').click();
  await page.locator('.unit.enemy .figure').first().click();
  assert(await page.locator('.foeinfo .tag.mv').count() >= 1, `${name}: tapping an enemy lists its moves`); await shot('5b-foe'); await btn('閉じる').last().click();
  await btn(/^山札/).click(); assert(await page.locator('.modal .card').count() >= 2 && await page.locator('.modal h2').textContent() !== '', `${name}: the draw pile can be inspected`); await shot('5c-pile'); await btn('閉じる').last().click();
  await btn(/^効果/).click(); await shot('5d-effects'); await noOverflow('effects'); await btn('閉じる').last().click();
  /** With a finger: touch, read, then use. With a mouse: click. */
  const hit = (l) => (touch ? l.tap() : l.click());
  const use = async () => { const go = page.locator('.peek .primary'); if (touch && await go.count()) await go.tap(); const aim = page.locator('.unit.aim .plate2'); if (await aim.count()) await hit(aim.first()); };
  await hit(page.locator('.unit.ally .techbtn').first());
  if (touch) { assert(await page.locator('.peek .ptext').count() === 1, `${name}: a touched technique is explained before it is used`); await shot('5e-tech'); assert((await page.locator('.manabox').textContent()).includes('100/'), `${name}: the first touch spends nothing`); }
  await use(); await idle();
  assert(!(await page.locator('.manabox').textContent()).includes('100/'), `${name}: tapping a warrior spends mana`);
  assert((await page.locator('.unit.ally .techbtn').first().textContent()).includes('済'), `${name}: a technique that has been used says so`);
  if (touch) { await page.locator('.unit.ally .techbtn').first().tap({ force: true }); assert((await page.locator('.peek').textContent()).includes('もう使った'), `${name}: and tells why it cannot be used again`); await shot('5f-used'); }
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
  /** What a finger does with the map: push it sideways wherever it lands, let it glide on, and choose places only by tapping. */
  async function roam() {
    const cdp = await ctx.newCDPSession(page), send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
    const pos = () => page.locator('.world').evaluate((e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return { x: Math.round(m.e), y: Math.round(m.f), scroll: scrollY + document.scrollingElement.scrollTop }; });
    const push = async (from, dx, dy, end = true) => { await send('touchStart', from); for (let k = 1; k <= 10; k++) { await send('touchMove', { x: from.x + (dx * k) / 10, y: from.y + (dy * k) / 10 }); await page.waitForTimeout(12); } if (end) await send('touchEnd'); };
    const pin = page.locator('.pin').filter({ hasText: '' }), spots = (await pin.evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }))).filter((p) => p.x > viewport.width * 0.55 && p.x < viewport.width - 30 && p.y > 110 && p.y < viewport.height - 190);
    const from = spots[0], a = await pos();
    await push(from, -viewport.width * 0.45, 0); const b = await pos(); await page.waitForTimeout(500); const c = await pos();
    assert(Math.abs(b.x - a.x + viewport.width * 0.45) < 40 && c.scroll === 0, `${name}: a drag that starts on a place moves the map sideways (${a.x} -> ${b.x}) and nothing else`);
    assert(await page.locator('.tpanel').count() === 0, `${name}: a drag chooses nothing`);
    await push({ x: 60, y: viewport.height * 0.45 }, viewport.width * 0.5, 6); await page.waitForTimeout(500); const d = await pos();
    assert(d.x - c.x > viewport.width * 0.4, `${name}: and back the other way`);
    for (let i = 0; i < 9; i++) await push({ x: viewport.width - 40, y: viewport.height * 0.4 }, -viewport.width * 0.8, 0);
    await page.waitForTimeout(300); const e = await pos(), w = await page.locator('.world').evaluate((x) => x.getBoundingClientRect().right);
    assert(Math.abs(w - viewport.width) < 2, `${name}: the far edge of the map can be reached (${e.x})`);
    await page.locator('.zoom button').last().tap(); await page.waitForTimeout(500);
    const tap = await page.locator('.pin').evaluateAll((l) => l.map((x) => { const r = x.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, el: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.pin') === x }; }).filter((p) => p.el && p.y > 90 && p.x > 20 && p.x < innerWidth - 20).sort((p, q) => q.y - p.y)[0]);
    await send('touchStart', tap); await page.waitForTimeout(40); await send('touchMove', { x: tap.x + 5, y: tap.y + 3 }); await page.waitForTimeout(30); await send('touchEnd'); await page.waitForTimeout(500);
    assert(await page.locator('.tpanel').count() === 1, `${name}: a tap with a slightly restless finger still chooses the place`);
    const seen = await page.waitForFunction(() => { const c = document.querySelector('.pin.on').getBoundingClientRect(), p = document.querySelector('.tpanel').getBoundingClientRect(); return p.width < innerWidth * 0.8 || c.bottom <= p.top + 8; }, null, { timeout: 3000 }).then(() => true, () => false); // the map glides there
    assert(seen, `${name}: the chosen place stays in sight above its panel`);
    await page.locator('.tpanel .x').tap(); await cdp.detach(); await page.waitForTimeout(200);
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
  if (!await over()) await shot('7-endless'); assert(await over(), `${name}: the battle comes to an end`);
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
  await btn(/^記録を読む/).click(); await page.locator('.modal footer .btn.danger').click();
  assert((await page.locator('.me').textContent()).includes('第1ターン'), `${name}: manual save restores the recorded turn`);
  await btn(/^武将/).click(); await shot('10-roster'); await noOverflow('roster');
  assert(!errors.length, `${name}: no runtime errors ${errors.join(' | ')}`);
  await ctx.close();
}
/** Story of a place, then the merchant, from prepared saves so that nothing depends on luck. */
async function places(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), Shop = await server.ssrLoadModule('/src/engine/shop.ts');
  const s = G.newGame('blue', 7); s.money = 6000; G.assign(s, G.reserves(s, 'blue')[0].id, 'aomine', 'admin'); s.sites.noticed = ['aomine'];
  const m = G.newGame('blue', 7); m.money = 6000; Shop.openShop(m, 'player');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000);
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
  assert((await page.locator('.acts').getAttribute('aria-label')) === '行動 残り2／2' && (await page.locator('.me').textContent()).includes('第1ターン'), `${name}: the visit spent no action, and the turn goes on`);
  assert(await page.locator('.label.castle u.done').count() === 1, `${name}: the story is marked as finished`);
  const h = G.newGame('blue', 7);
  for (const [id, hp] of [['isogai', 12], ['shizuku', 30], ['kaidou', 41]]) h.warriors[id].hp = hp;
  await open(h);
  assert(await page.locator('.medal .whp').count() === 1, `${name}: a wounded guard shows it on the map`);
  await btn(/^武将/).click(); await page.locator('.wrow', { hasText: '磯貝' }).click();
  assert((await page.locator('.hpline').textContent()).includes('12/82'), `${name}: the roster shows the current HP`);
  await wide('roster'); await shot('21-wounded'); await btn('閉じる').last().click();
  await page.locator('.pin.target').first().click(); await btn('攻め込む').click();
  assert(await page.locator('.modal .bad', { hasText: '磯貝' }).count() === 1, `${name}: the party screen warns about deep wounds`);
  await wide('party'); await shot('22-party'); await btn(/^(出陣する|戦を始める)/).click();
  await page.locator('.unit.ally').first().waitFor();
  assert(/1\d\/82/.test(await page.locator('.unit.ally', { hasText: '磯貝' }).textContent()), `${name}: the battle starts with the wounds`);
  const t = G.newGame('blue', 7); // a conquered capital: three treasures and three cards
  Object.assign(t, { phase: 'result', result: { fought: true, won: true, kind: 'offense', territory: 'kinrei', ownerChanged: true, attacker: 'blue', exp: [], dead: [], captured: [], lostCaptured: [], eliminated: 'yellow', capitalBonus: true, admins: [], hands: [], cards: ['tezuma', 'dokuya', 'bunshin', 'hidaru'], curses: ['onnen'], cardBlocked: false, relics: G.TREASURES.slice(0, 3), gold: 120, items: [] } });
  await open(t); await wide('spoils'); await page.locator('.treasures .ware').nth(1).click(); await page.locator('.pick').first().click(); await shot('27-treasure');
  await btn('札と宝を得る').click(); if (await btn('店を出る').count()) await btn('店を出る').click();
  assert(await page.locator('.relicbar .relicon').count() === 1, `${name}: the chosen treasure is kept`);
  await open(m);
  await wide('shop'); await shot('16-shop');
  await page.locator('.recruitbtn').click(); assert(await page.locator('.over .modal').count() === 1, `${name}: recruiting opens in the shop`); await page.locator('.over footer .btn').first().click();
  await page.locator('.ware.cards').first().click(); const picked = await page.locator('.ware.on').count();
  await page.locator('.bagbar .btn').first().click(); assert(await page.locator('.bag .cardgrid .card, .bag .card').count() >= 3, `${name}: the shop shows the own deck`); await wide('the bag'); await shot('16b-bag');
  await page.locator('.bag .tabs button', { hasText: '家宝' }).click(); assert(await page.locator('.bag .relics, .bag .note, .bag li').count() >= 1, `${name}: the shop shows the own relics`);
  await page.locator('.bag .tabs button', { hasText: '武将' }).click(); await page.locator('.bag .wrow').first().click(); assert(await page.locator('.bag .abilities').count() === 1, `${name}: the shop shows what the own warriors can do`); await wide('the bag'); await shot('16c-bag');
  await btn('元の画面へ').click(); assert(picked === 1 && await page.locator('.ware.on').count() === 1, `${name}: the shop is as it was left`);
  await btn(/を買う$/).click();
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
  const row = page.locator('.over .wrow', { hasText: '町人' }), shelf = (t) => page.locator('.over .tabs button', { hasText: t }).click();
  await row.click(); await btn(/^町人を雇う/).click();
  const gold = page.locator('.over footer .btn.gold'); assert(await row.count() === 0 && await gold.isDisabled() && (await gold.textContent()).includes('雇用中'), `${name}: the same person cannot be hired twice`);
  await shelf('雇用中'); assert(await row.count() === 1, `${name}: and is among those in service`);
  await shelf('条件待ち'); await page.locator('.lands button', { hasText: '城' }).click(); assert(await page.locator('.over .wrow', { hasText: '青ノ国の武士' }).count() === 1 && await page.locator('.over .wrow', { hasText: /赤ノ国|黄ノ国/ }).count() === 0, `${name}: only people of the own nation or of none may ever answer the call`);
  await wide('those who wait'); await shot('20-hired');
  await btn(/^設定/).click(); await btn('図鑑').click();
  for (const [tab, n] of [['忍術', '23-cards'], ['無色', '23b-free'], ['状態札', '23c-status'], ['呪い札', '23d-curse'], ['家宝', '24-relics'], ['敵', '25-foes'], ['言葉', '26-words']]) { await page.locator('.tabs button', { hasText: tab }).first().click(); await wide(`the book: ${tab}`); await shot(n); }
  await btn('閉じる').last().click();
  await btn(/^武将/).click();
  assert(await page.locator('.wrow', { hasText: '町人' }).count() === 1, `${name}: the hired hand is in the roster`);
  assert(!errors.length, `${name}: no runtime errors in stories and shop ${errors.join(' | ')}`);
  await ctx.close();
}
/** The black nation's guns, the stages of the campaign and a lord who changes his form, from prepared saves. */
async function nations(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { TERRITORIES } = await server.ssrLoadModule('/src/data/territories.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage();
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const btn = (t) => page.getByRole('button', { name: t }), hit = (l) => (touch ? l.tap() : l.click());
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  const idle = () => page.locator('.res .end:not([disabled]), .modal h2').first().waitFor({ timeout: 30000 });
  /** Uses a card from the hand on the enemy of that name, if it needs one. */
  const play = async (id, foe) => {
    await hit(page.locator(`.hc[data-card=${id}]`).first());
    const go = page.locator('.peek .primary'), aim = page.locator('.unit.aim');
    if (await aim.count()) await hit((foe ? aim.filter({ hasText: foe }) : aim).first().locator('.plate2')); else if (touch && await go.count()) await go.tap();
    await idle();
  };
  const hand = (b, ids) => { b.hand = ids.map((id, i) => ({ uid: 800 + i, id })); };

  await page.goto(url); await page.waitForTimeout(300);
  assert(await page.locator('.flag').count() === 4 && await page.locator('.flag').evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().width))).size) === 1, `${name}: four nations to choose from, side by side`);
  await page.locator('[data-faction=black]').click(); await btn('黒ノ国で始める').click(); await page.waitForTimeout(600);
  assert((await page.locator('.me').textContent()).includes('黒ノ国') && await btn(/^天元城/).count() === 1, `${name}: the black nation starts from its castle in the middle`);
  await page.reload();

  const s = G.newGame('black', 7), t = G.targetsOf(s, 'black').find((x) => G.guardOf(s, x));
  G.startAttack(s, t, G.reserves(s, 'black').slice(0, 3).map((w) => w.id));
  hand(s.battle, ['tanegashima', 'kayakudutsu', 'kizutsu', 'tanegashima', 'taketaba']); Object.assign(s.battle, { ammo: 1, powder: 0, cannons: [], energy: 9 });
  await open(s);
  assert(await page.locator('.ammo .in').count() === 1 && await page.locator('.hc .cost-a').count() === 2, `${name}: rounds at hand and the rounds a card needs are shown`);
  await play('kayakudutsu'); assert(await page.locator('.gchip.powder').count() === 1, `${name}: loose powder is shown`);
  await play('tanegashima'); assert(await page.locator('.ammo .in').count() === 0 && await page.locator('.gchip.powder').count() === 0, `${name}: a shot spends the round and the powder`);
  assert(await page.locator('.hc[data-card=tanegashima] .poor').count() === 1 && await page.locator('.cost-a.out').count() >= 1, `${name}: without ammunition the gun card cannot be used, and says why`);
  await play('taketaba'); assert(await page.locator('.ammo .in').count() === 2, `${name}: loading fills the pouch`);
  await play('kizutsu'); assert(await page.locator('.cannons .soon').count() === 1, `${name}: a cannon stands ready and tells when it fires`); await wide('a battle of the black nation'); await shot('30-guns');
  await btn(/^効果/).click(); assert((await page.locator('.modal .effects').first().textContent()).includes('大筒'), `${name}: the effects explain rounds and cannons`); await btn('閉じる').last().click();
  await btn('番を終える').click(); await idle();
  assert(await page.locator('.cannons i').count() === 0 && await page.locator('.ammo .in').count() === 3, `${name}: the cannon has fired and a round was loaded with the new turn`);

  const n = G.newGame('blue', 7); n.progress = 9; n.turn = 9;
  await open(n);
  assert((await page.locator('.modal h2').textContent()) === '戦局が動いた' && (await page.locator('.stagehead').textContent()).includes('戦火拡大'), `${name}: a new stage of the campaign is announced`); await wide('the announcement'); await shot('31-stage');
  await btn('心得た').click(); assert(await page.locator('.modal h2').count() === 0, `${name}: the announcement comes once`);
  await page.locator('.stagebtn').click(); assert((await page.locator('.until').textContent()).includes('妖魔跳梁') && await page.locator('.road4 li').count() === 4, `${name}: the window about the campaign tells what comes next`); await wide('the campaign window'); await shot('32-campaign'); await btn('閉じる').last().click();
  await page.locator('.purse-btn').click(); assert(await page.locator('.spoils4 li').count() === 3, `${name}: the gains of all three rival capitals are listed`); await btn('閉じる').last().click();

  // Styles: read in the book, counted in the deck, and named on every card on offer.
  await page.goto(url); await page.waitForTimeout(300); await btn('図鑑').click(); await btn('気刃流').click();
  assert((await page.locator('.way').textContent()).includes('勝ち筋') && await page.locator('.modal .card').count() > 12, `${name}: the book explains a style and shows its cards`); await wide('the book of styles'); await shot('32-style');
  const y = G.newGame('red', 7); y.stageSeen = 1; y.deck.push('togi', 'kijin', 'kiyoroi', 'chishio'); await open(y); await btn(/^札/).first().click();
  const ways = page.locator('.ways button'); assert((await ways.first().textContent()).replace(/\s/g, '') === '気刃流4', `${name}: the deck tells which style it leans to (${await ways.first().textContent()})`);
  await hit(ways.first()); assert(await page.locator('.way').count() === 1, `${name}: and what that style is about`); await wide('the deck by style');
  Object.assign(y, { phase: 'result', result: { fought: true, won: true, kind: 'offense', territory: 'n19', ownerChanged: true, attacker: 'red', exp: [], dead: [], captured: [], lostCaptured: [], eliminated: null, capitalBonus: false, cards: ['noutou', 'renzan', 'gonosen'], admins: [], cardBlocked: false, relics: [], gold: 0, curses: [], items: [], hands: [] } });
  await open(y); assert((await page.locator('.fit').first().textContent()).includes('気刃流4枚'), `${name}: a card on offer says how far the deck has come on its way`); await wide('the reward');

  const l = G.newGame('red', 7); Object.assign(l, { progress: 20, turn: 18, stageSeen: 3 }); l.owner[TERRITORIES.tengen.adjacent[0]] = 'red';
  G.startAttack(l, 'tengen', G.reserves(l, 'red').slice(0, 3).map((w) => w.id));
  const b = l.battle; hand(b, ['nukiuchi', 'naguru_red', 'mamoru_red']); b.kenki = 1500;
  for (const u of b.units) if (u.side === 'enemy' && !u.leader) { u.hp = 0; u.state = 'down'; u.intent = null; }
  await open(l);
  const lord = page.locator('.unit.enemy', { hasText: '玄堂' });
  assert(await lord.locator('.hp q').count() === 1, `${name}: the point at which a lord changes is marked on his HP`);
  await hit(lord.locator('.figure')); assert((await page.locator('.tip.form').textContent()).includes('三段の備え'), `${name}: his details tell what comes`); await btn('閉じる').last().click();
  await play('naguru_red', '玄堂');
  const hp = (await lord.locator('.hp>span').textContent()).split('/').map(Number);
  assert(hp[0] === Math.ceil(hp[1] * 0.5), `${name}: a blow goes on into the next form, but however heavy never beyond it (${hp.join('/')})`);
  assert(await page.locator('.unit.enemy.up', { hasText: '砲手' }).count() === 2, `${name}: his gunners take the places of the fallen`); await wide('the battle with a lord'); await shot('33-lord');
  await hit(lord.locator('.figure')); assert((await page.locator('.foeinfo').textContent()).includes('大筒を据える'), `${name}: he now fights in the new form`);
  assert(!errors.length, `${name}: no runtime errors with guns, stages and lords ${errors.join(' | ')}`);
  await ctx.close();
}
/** Consumable items: used in battle, found, bought, thrown away and left behind, from prepared saves. */
async function items(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), Shop = await server.ssrLoadModule('/src/engine/shop.ts'), { TERRITORIES } = await server.ssrLoadModule('/src/data/territories.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage();
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const btn = (t) => page.getByRole('button', { name: t }), hit = (l) => (touch ? l.tap() : l.click());
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  const idle = () => page.locator('.res .end:not([disabled]), .modal h2').first().waitFor({ timeout: 30000 });
  const belt = page.locator('.belt [data-item]'), carried = page.locator('.carried .itemicon:not(.none)');

  const s = G.newGame('red', 7), t = G.targetsOf(s, 'red').find((x) => G.guardOf(s, x));
  s.items = ['hiya', 'kayakudama', 'katashiro']; G.startAttack(s, t, G.reserves(s, 'red').slice(0, 3).map((w) => w.id));
  for (const u of s.battle.units) { u.hp = u.maxHp = 200; u.block = 0; }
  Object.assign(s.battle, { energy: 0, mana: 10, hand: ['inazuma', 'renzan', 'naguru_red'].map((id, i) => ({ uid: 800 + i, id })) });
  await open(s);
  const hp = async () => (await page.locator('.unit.enemy .hp>span').allTextContents()).map((x) => Number(x.split('/')[0]));
  assert(await belt.count() === 3 && await page.evaluate(() => { const a = document.querySelector('.belt').getBoundingClientRect(); return [...document.querySelectorAll('.bhead .btn, .res .btn, .res .pilebtn')].every((e) => { const r = e.getBoundingClientRect(); return r.right <= a.left + 1 || r.left >= a.right - 1 || r.bottom <= a.top || r.top >= a.bottom; }); }), `${name}: the belt shows three items and covers no button`);
  await hit(belt.first()); assert((await page.locator('.peek').textContent()).includes('敵1体に14ダメージと裂傷6') && await page.locator('.unit.enemy .fore').count() === 3, `${name}: a touched item is explained, with what it would do`); await wide('the battle with an item'); await shot('40-item');
  await hit(belt.first()); assert(await page.locator('.peek').count() === 0 && await belt.count() === 3, `${name}: touching it again uses nothing`);
  await hit(belt.first()); await hit(page.locator('.unit.enemy.aim').first().locator('.plate2')); await idle();
  let now = await hp(); assert(now.filter((x) => x === 186).length === 1 && now.filter((x) => x === 200).length === 2, `${name}: the item strikes the one it is aimed at (${now})`);
  assert(await belt.count() === 2 && await page.locator('.belt .none').count() === 1 && await page.locator('.hc').count() === 3 && (await page.locator('.energy').textContent()).includes('0/'), `${name}: it is gone, while cards and energy are untouched`);
  await hit(belt.first()); await hit(page.locator('.peek .primary')); await idle();
  now = await hp(); assert(now.filter((x) => x === 186).length === 2 && now.filter((x) => x === 166 || x === 172).length === 1, `${name}: a bomb strikes all enemies (${now})`);
  await hit(belt.first()); await hit(page.locator('.peek .primary')); await page.locator('.pick').first().waitFor(); await hit(page.locator('.pick').first()); await hit(btn('決める')); await idle();
  assert(await belt.count() === 0 && await page.locator('.hc').count() === 5, `${name}: an item can ask for a card and then goes on`);
  await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); assert(await belt.count() === 0, `${name}: a used item stays used`);

  const o = G.newGame('blue', 7); o.items = ['hiya', 'reiseki', 'maruta', 'gunki'];
  await page.goto(url); await page.evaluate(() => localStorage.setItem('sengoku.settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('sengoku.settings') ?? '{}'), band: true }))); // the strip on the map lies open
  await open(o); assert(await page.locator('.overladen .ware').count() === 4 && await page.locator('.overladen footer .btn').isDisabled(), `${name}: with too many items one has to be left behind`); await wide('the full belt'); await shot('41-full');
  await page.locator('.overladen .ware').nth(1).click(); await btn('霊石を置いていく').click(); assert(await page.locator('.overladen').count() === 0 && await carried.count() === 3, `${name}: then the campaign goes on with three`);
  if (!touch) { // what lies under the relics and items comes out when the map is pulled down
    const top = () => page.locator('.world').evaluate((e) => e.getBoundingClientRect().top - e.parentElement.getBoundingClientRect().top), was = await top();
    await page.mouse.move(700, 300); await page.mouse.down(); await page.mouse.move(700, 420, { steps: 6 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(400);
    assert(was <= 0 && await top() > 30, `${name}: the map can be pulled out from under the relics and items`);
  }
  await page.locator('.band').click(); assert(await page.locator('.itemrow').count() === 3, `${name}: the map tells what is carried`); await wide('the list of items'); await btn('閉じる').last().click();

  const m = G.newGame('blue', 7); m.money = 9000; m.items = ['hiya', 'maruta']; Shop.openShop(m, 'player'); await open(m);
  assert(await page.locator('.ware.items').count() === 3, `${name}: the merchant has a shelf of items`);
  await page.locator('.ware.items').first().click(); await btn(/を買う$/).click(); await page.locator('.ware.items').nth(1).click(); await shot('42-shelf');
  assert(await btn('道具が持ちきれない').isDisabled(), `${name}: nothing is sold that cannot be carried`);
  await page.locator('.bagbar .btn', { hasText: '道具' }).click(); await btn('捨てる', { exact: true }).first().click(); await btn('本当に捨てる').click(); assert(await page.locator('.itemrow').count() === 2, `${name}: an item can be thrown away on the spot`); await wide('the bag of items');
  await btn('元の画面へ').click(); await btn(/を買う$/).click(); assert(await page.locator('.ware.items .price.sold').count() === 2, `${name}: and the new one bought`);

  let v, land;
  for (let i = 1; i < 60 && !v; i++) { const x = G.newGame('blue', i); land = G.targetsOf(x, 'blue').find((q) => G.guardOf(x, q)); delete x.warriors[G.guardOf(x, land).id]; const y = G.deserialize(G.serialize(x)); G.occupy(y, land); if (y.items.length > x.items.length) v = x; }
  await open(v); await page.getByRole('button', { name: new RegExp(`^${TERRITORIES[land].name}`) }).first().dispatchEvent('click'); await btn(/^占領する/).click(); await page.waitForTimeout(100);
  assert(await page.locator('.gained.item').count() === 1 && await carried.count() === 2, `${name}: vacant land sometimes holds an item`);
  const w = G.newGame('blue', 7), a = G.targetsOf(w, 'blue').find((x) => G.guardOf(w, x)); G.startAttack(w, a, G.reserves(w, 'blue').slice(0, 3).map((x) => x.id)); w.battle.units.slice(3).forEach((u) => { u.state = 'down'; u.hp = 0; }); w.battle.phase = 'won'; w.itemLuck = 1; G.finishBattle(w); w.merchant.wins = -9;
  await open(w); assert(await page.locator('.modal h2:not(.sr)', { hasText: '制圧' }).count() === 1 && (await page.locator('.modal>.body').textContent()).includes('道具を見つけた'), `${name}: the spoils of a battle list the item found`); await wide('the spoils with an item'); await shot('43-found');
  await btn('札を取らずに進む').click(); assert(await carried.count() === 2, `${name}: it goes onto the belt`);
  await page.goto(url); await btn('図鑑').click(); await page.locator('.tabs button', { hasText: '道具' }).click(); assert(await page.locator('.codexrelics .relicline').count() === 50, `${name}: the book lists every item`); await wide('the book of items'); await shot('44-book');
  assert(!errors.length, `${name}: no runtime errors with items ${errors.join(' | ')}`);
  await ctx.close();
}
/** Actions on the map, developing, the second story of a castle, a walk below ground, and who comes to a defence. */
/** Curses and firewood in the hand, and the two great foes who answer endless turns: the bell ends one in the middle, the heartbeat costs HP. */
async function embers(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(9000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), hit = (l) => (touch ? l.tap() : l.click()), shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways overflow in ${where}`);
  const idle = () => page.locator('.res .end:not([disabled])').first().waitFor({ timeout: 30000 }), names = async () => (await page.locator('.hand .hc').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label') ?? x.textContent))).join('/');
  const fight = (foe, hand, extra = {}) => {
    const s = G.newGame('yellow', 7), t = G.targetsOf(s, 'yellow').find((x) => G.guardOf(s, x)); s.stageSeen = 1; G.startAttack(s, t, G.reserves(s, 'yellow').slice(0, 3).map((w) => w.id));
    for (const u of s.battle.units) { u.hp = u.maxHp = 200; u.block = 0; u.mods = {}; u.intent &&= { type: 'move', move: 0, target: 0 }; if (u.side === 'enemy' && u.index > 3) u.state = 'down'; }
    Object.assign(s.battle.units[3], foe); Object.assign(s.battle, { energy: 9, mana: 50, draw: Array.from({ length: 12 }, (_, i) => ({ uid: 600 + i, id: 'reifu' })), discard: [], hand: hand.map((id, i) => ({ uid: 800 + i, id })) }, extra);
    return s;
  };
  const play = async (id) => { const c = page.locator(`.hc[data-uid="${id}"]`); await hit(c); if (touch) await hit(page.locator('.peek .primary')); };
  const uidOf = async () => page.evaluate(() => JSON.parse(localStorage.getItem('sengoku.save.auto')).battle), hp = async () => (await uidOf()).units.slice(0, 3).map((u) => u.hp);
  // the ward brings two curses to hand, the fire takes one, and at the twelfth card the bell rings
  await open(fight({ defId: 'd_meiou', name: '冥主・無明', phase: 2, tally: 10 }, ['kago', 'yakubarai', 'hyaku'], {})); const chip = page.locator('.trait', { hasText: '刻限' });
  assert((await chip.textContent()).trim() === '刻限 10/12', `${name}: the bell shows how far it has counted`); await wide('the hall of the bell');
  await play(800); await idle(); let b = await uidOf(); assert(b.hand.filter((c) => c.id === 't_tatari').length === 2 && (await chip.textContent()).trim() === '刻限 11/12', `${name}: the ward brings two curses to hand and the bell counts on (${await names()})`); await shot('90-curses');
  await play(801); await page.locator('.pick').first().waitFor(); await shot('91-fire'); await hit(page.locator('.pick', { hasText: '祟り' }).first()); await hit(btn('決める')); await page.locator('.round', { hasText: '第2合' }).waitFor({ timeout: 30000 }); await idle(); b = await uidOf();
  assert(b.turn === 2 && b.exhausted.some((c) => c.id === 't_tatari') && b.units[3].tally === 0 && (await chip.textContent()).trim() === '刻限 0/12', `${name}: the bell ends the turn in the middle of it and begins to count anew`);
  assert(await page.locator('.hand .hc').count() === b.hand.length && b.hand.length >= 5 && (await page.locator('.energy').textContent()).includes(`${b.energy}/`), `${name}: a fresh hand and new energy are there (${b.hand.length})`); await shot('92-bell');
  // the heartbeat of the last foe, and guards that burn for nothing
  await open(fight({ defId: 'tenma', name: '天魔' }, ['kataku', 'gomagi', 'reifu'], {})); assert((await page.locator('.trait', { hasText: '威圧' }).count()) === 1, `${name}: the last foe shows its awe`);
  await play(800); await idle(); assert((await hp()).join() === '199,199,199', `${name}: a card costs the whole party one HP (${await hp()})`);
  const was = (await uidOf()).energy; await play(801); await idle(); b = await uidOf(); assert(b.energy === was + 2 && b.exhausted.some((c) => c.id === 'gomagi'), `${name}: with the burning house a guard costs nothing, burns, and pays for it (${was} -> ${b.energy})`); await shot('93-awe');
  await page.locator(touch ? '.pilebtn.both' : '.pilebtn').first().click(); assert((await page.locator('.modal').textContent()).includes('何度でも切り直せる'), `${name}: the piles tell that there is no end to shuffling`); await btn('閉じる').last().click();
  assert(!errors.length, `${name}: no errors with fire and bells ${errors.join(' | ')}`);
  await ctx.close();
}
async function depths(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), D = await server.ssrLoadModule('/src/engine/dungeon.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const btn = (t) => page.getByRole('button', { name: t });
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  const left = () => page.locator('.acts').getAttribute('aria-label'), stored = async () => G.deserialize(await page.evaluate(() => localStorage.getItem('sengoku.save.auto')));
  const pin = async (t) => { await page.locator(`.pin[data-t=${t}]`).dispatchEvent('click'); await page.waitForTimeout(120); }; // it may lie under an open panel
  /** 骸城 is held, its first story told; `more` prepares the rest. */
  const held = (more = () => {}) => { const s = G.newGame('blue', 7); s.stageSeen = 1; G.conquer(s, 'mukuro', 'blue'); s.phase = 'player'; G.assign(s, G.reserves(s, 'blue')[0].id, 'mukuro', 'admin'); s.sites.done.push('mukuro'); more(s, s.dungeons.mukuro); return s; };
  const below = (more) => held((s, d) => { Object.assign(d, { found: true, floor: 2, stairs: true }); D.enterDungeon(s, 'mukuro', D.dungeonPool(s, 'mukuro').slice(0, 3).map((w) => w.id)); more(s, d, s.dungeon); });

  const worn = held((s) => { s.actions = 0; }); await open(worn); await pin(G.targetsOf(worn, 'blue').find((x) => G.guardOf(worn, x))); assert((await page.locator('.tpanel .whynot').textContent()).includes('行動が残っていない') && await page.locator('.tpanel footer .btn').count() === 0, `${name}: without actions the panel says why, and offers nothing`);
  await open(held((s, d) => { d.noticed = true; G.enlist(s, 'c_nouhei'); }));
  assert(await left() === '行動 残り2／2', `${name}: the map shows two actions`);
  await page.locator('.acts').click(); assert((await page.locator('.actsrc').textContent()).includes('本拠') && await page.locator('.actsrc p').count() === 4, `${name}: touching them tells what costs one and what adds one`); assert(await page.locator('.modal .effects li').count() === 2, `${name}: a sortie and a story are all that does`); await wide('the actions'); await shot('50-actions'); await btn('閉じる').last().click();
  await pin('mukuro'); assert((await page.locator('.modal h2:not(.sr)').textContent()).includes('もう一つの'), `${name}: a second story waits in the castle`); await btn(/^訪れる/).click();
  await wide('the second story'); await page.locator('.option').first().click();
  for (let i = 0; i < 4 && await page.locator('.option').count(); i++) await page.locator('.option').first().click();
  await shot('52-door'); await btn('この地を後にする').click();
  assert(await left() === '行動 残り2／2' && (await stored()).dungeons.mukuro.found, `${name}: it costs no action and opens the way down`);
  await pin('mukuro'); await page.locator('.cells .ready').click(); assert((await page.locator('.deepsite').textContent()).includes('黄泉下り'), `${name}: the castle shows the labyrinth`); await page.locator('.deepsite .btn').click();
  const go = page.locator('.modal footer .btn.primary, .modal footer .btn').last();
  assert(await page.locator('.modal .wrow.on').count() === 3 && await page.locator('.modal .wrow .whp').count() >= 3, `${name}: three are proposed, with the HP they have`); await wide('the party for the labyrinth'); await shot('53-party');
  await page.locator('.modal .wrow.on').first().click(); assert(await go.isEnabled(), `${name}: two may go down as well`); await page.locator('.modal .wrow:not(.on)').first().click(); await go.click(); await page.locator('.deep').waitFor();
  assert(await page.locator('.deep').count() === 1 && await page.locator('.pstrip>button:not(.btn), .pstrip>p').count() === 3 && await page.locator('.shaft li').count() === 7, `${name}: the party stands at the entrance, with five floors and the lord ahead`);
  await btn('地下1階へ降りる').click(); assert(!await btn('地上へ戻る').count(), `${name}: in the middle of a floor there is no way back`); await wide('the labyrinth'); await shot('54-walk');
  await page.locator('.deephead .q').click(); assert(/階段40%敵30%宝箱10%罠10%異変10%/.test((await page.locator('.odds5').textContent()).replace(/\s/g, '')), `${name}: the chances of a step can be read`); await btn('迷宮へ戻る').click();
  await btn('奥へ進む').click(); await page.waitForTimeout(250); assert((await stored()).dungeons.mukuro.trail.length === 1, `${name}: a step is written down the moment it is made`); await shot('55-step');

  await open(below((s, d, r) => { d.floor = 3; d.stairs = false; d.steps = 2; d.trail = [{ floor: 3, kind: 'enemy' }, { floor: 3, kind: 'trap' }]; r.stage = 'walk'; }));
  assert((await page.locator('.steps').textContent()).includes('必ず階段'), `${name}: after two encounters the stairs are announced`); await btn('奥へ進む').click(); await page.locator('.found.stairs').waitFor();
  assert(await btn('地下4階へ降りる').count() === 1 && await btn('地上へ戻る').count() === 1, `${name}: the stairs offer the way down and the way home`); await shot('56-stairs');
  await btn('地上へ戻る').click(); await wide('the return'); await btn('地図へ戻る').click(); assert(await left() === '行動 残り1／2' && (await stored()).dungeons.mukuro.floor === 3, `${name}: home again, and the staircase is remembered`);
  await pin('mukuro'); await page.locator('.cells .ready').click(); await page.locator('.deepsite .btn').click(); await go.click(); assert(await btn('地下4階へ降りる').count() === 1, `${name}: the next visit starts there`);

  await open(below((s, d, r) => { Object.assign(d, { floor: 3, stairs: false, steps: 1, open: { kind: 'enemy', pack: 0 } }); r.stage = 'foe'; }));
  assert(await page.locator('.horde button').count() === 3 && !await btn('地上へ戻る').count(), `${name}: the enemies are shown, and there is nothing but the fight`); await btn('迎え撃つ').click(); await page.locator('.hc').first().waitFor();
  assert(await page.locator('.noway').count() === 1 && !await btn('撤退').count(), `${name}: a battle below ground has no retreat`); await wide('a battle below ground'); await shot('57-fight');

  await open(below((s, d, r) => { Object.assign(d, { floor: 3, stairs: false, steps: 1, open: { kind: 'chest', mimic: false } }); r.stage = 'chest'; })); await btn('蓋を開ける').click();
  assert(await page.locator('.spoils .ware').count() === 2 && await page.locator('.spoils .pick').count() === 3, `${name}: a chest offers an item, a relic and three cards`); await wide('the chest'); await shot('58-chest');
  await page.locator('.spoils .pick').first().click(); await btn(/を持ち帰る$/).click(); await page.waitForTimeout(200); assert((await stored()).dungeon.haul.length === 1 && await btn('奥へ進む').count() === 1, `${name}: one thing is taken, and the walk goes on`);

  await open(below((s, d, r) => { Object.assign(d, { floor: 5, stairs: true, bossDown: true }); r.stage = 'boss'; D.fightInDungeon(s); s.battle.units.slice(3).forEach((u) => { u.state = 'down'; u.hp = 0; }); s.battle.phase = 'won'; d.bossDown = false; G.finishBattle(s); G.closeResult(s, null); s.promotions = []; }));
  assert(await page.locator('.hoard .card.legend').count() === 3 && await page.locator('.hoard .ware').count() === 1, `${name}: the lord leaves one relic or one of three legendary cards`); await wide('the hoard'); await shot('59-hoard');
  await page.locator('.hoard .ware').click(); await btn(/を持ち帰る$/).click(); await btn('地図へ戻る').click(); await pin('mukuro'); assert((await page.locator('.cells .done').textContent()).includes('完了'), `${name}: the overview calls it finished`); await page.locator('.cells .done').click(); assert(!await page.locator('.deepsite .btn:not([disabled])').count(), `${name}: a finished labyrinth cannot be entered again`);

  const w = G.newGame('blue', 7); w.stageSeen = 1; Object.assign(w, { phase: 'defenseSelect', built: { aomine: 1 }, pending: { attacker: 'red', territory: 'aomine', party: G.roster(w, 'red').slice(0, 3).map((x) => x.id) } });
  await open(w); const helpers = await page.locator('.modal .wrow').count(), near = G.reinforcements(w, 'aomine').length;
  assert(helpers === near && await page.locator('.neighbours .help').count() === near && (await page.locator('.modal>.body').textContent()).includes('防壁16'), `${name}: only the neighbours can come to a defence, and it shows where they stand`); await wide('a defence'); await shot('60-defence');
  await btn('守りの戦を始める').click(); await page.locator('.hc').first().waitFor(); assert((await page.locator('.unit.ally.leader, .unit.ally').first().textContent()).includes('海堂'), `${name}: whoever is stationed there leads`);
  assert(!errors.length, `${name}: no runtime errors below ground ${errors.join(' | ')}`);
  await ctx.close();
}
/** The music: silent before the first touch, then a piece for each scene, laid end to end. The sound itself is listened to. */
/** The three deployments, what administrators add to the defence and risk for it, and what an enemy place shows of its own. */
async function duties(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { recruitFamed, stepAi } = await server.ssrLoadModule('/src/engine/ai.ts'), { STAGES } = await server.ssrLoadModule('/src/data/campaign.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), pin = async (t) => { await page.locator(`.pin[data-t="${t}"]`).evaluate((x) => x.click()); await page.waitForTimeout(250); };
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => { localStorage.setItem('sengoku.settings', '{"tour":true}'); localStorage.setItem('sengoku.save.auto', t); }, G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('sengoku.save.auto'))), walls = async () => parseInt((await page.locator('.wallnum strong, .walls strong').first().textContent()).replace(/\D/g, '')) || 0;
  const row = (who) => page.locator('.modal .wrow', { hasText: who });
  // an administrator in the seat: more block, no HP, not on a sortie, and no second one beside them
  const s = G.newGame('blue', 7); s.stageSeen = 1; s.warriors.isogai.hp = 40; await open(s);
  await pin('aomine'); const before = await walls(); await btn('内政を任せる').click(); await row('雫').click(); assert(await row('磯貝').isDisabled() && (await page.locator('.seats').textContent()).includes('1/1人'), `${name}: the one seat is taken, and nobody else is offered it`);
  await row('雫').click(); await row('磯貝').click(); assert(await page.locator('.modal .wrow.on').count() === 1 && await row('雫').isDisabled(), `${name}: once it is given up, another can have it`); await wide('the administration'); await shot('80-govern'); await btn('閉じる').last().click();
  const gain = G.adminBlock(s.warriors.isogai); const after = await walls(); assert(after === before + gain, `${name}: they add ${gain} to the block of the place (${before} -> ${after})`);
  const now = (await saved()).warriors; assert(now.isogai.role === 'admin' && now.isogai.territory === 'aomine' && now.isogai.hp === 40, `${name}: and the post heals nobody`);
  await wide('the seat'); await shot('81-seat');
  // everything that matters at a glance: nothing to scroll, every row a finger wide, and the details one touch away
  const glance = await page.evaluate(() => { const b = document.querySelector('.tpanel .body'), m = document.querySelector('.field').getBoundingClientRect(), p = document.querySelector('.tpanel').getBoundingClientRect(); return { fits: b.scrollHeight <= b.clientHeight, share: p.height / m.height, low: Math.min(...[...document.querySelectorAll('.tpanel button')].map((x) => x.getBoundingClientRect().height)), cut: [...document.querySelectorAll('.glance b, .glance strong, .glance small')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent), text: b.textContent }; });
  assert(glance.fits && glance.share < 0.6 && glance.low >= 44 && !glance.cut.length, `${name}: a place fits its panel without scrolling, on ${Math.round(glance.share * 100)}% of the map, with buttons of ${Math.round(glance.low)} pixels ${glance.cut}`);
  for (const x of ['海堂 龍臣', 'Lv3', '名将', '76/76', '今の収入2,500', '磯貝 剛右衛門', '開発 0/3段', 'あと3ターン', '未発見']) assert(glance.text.replace(/\s+/g, ' ').includes(x), `${name}: at a glance: ${x}`);
  const lines = async () => Object.fromEntries((await page.locator('.account>div').evaluateAll((l) => l.map((x) => [x.querySelector('dt').textContent, parseInt(x.querySelector('dd').textContent.replace(/[^\d-]/g, ''))]))));
  await page.locator('.earn').click(); const sums = await lines(); assert(sums['土地の収入'] === 2500 && sums['内政・磯貝 剛右衛門 100%'] === 0 && sums['今の収入'] === 2500 && (await page.locator('.tpanel .body').textContent()).includes('守将の海堂は守りに専念し、収入には影響しない'), `${name}: the breakdown of the income adds up (${JSON.stringify(sums)})`); await wide('the income'); await shot('81b-income');
  for (const [tab, what] of [['守備', '.neighbours'], ['内政・開発', '.works'], ['逸話', '.site'], ['概要', '.glance']]) { await page.locator('.tpanel .tabs button', { hasText: tab }).click(); assert(await page.locator(`.tpanel ${what}`).count() === 1, `${name}: the panel turns to ${tab}`); await wide(tab); }
  await page.locator('.tpanel .x').click();
  assert(await page.locator('.gov').count() === 1 && (await page.locator('.idlehead').textContent()).includes('待機2'), `${name}: the map shows who governs and who is left`);
  const target = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x)); await pin(target); await btn(/^攻め込む/).click();
  assert((await page.locator('.modal .slot:not(.vacant)>b').allTextContents()).sort().join() === ['時雨', '雫'].sort().join() && await page.locator('.rules').count() === 1, `${name}: only those without a post can march, and with too few of them it is said why`); await btn('やめる').click(); await page.locator('.tpanel .x').click();
  // one of them back
  await page.locator('nav').getByRole('button', { name: /武将/ }).click(); await page.locator('.wrow', { hasText: '磯貝' }).first().click(); await btn('待機へ').click(); const back = (await saved()).warriors.isogai; assert(back.territory === null && back.hp === 40, `${name}: an administrator can be called back`);
  // only who governs a place changes what it brings in; who defends it never does
  const t = G.newGame('blue', 7); t.stageSeen = 1; G.assign(t, 'shizuku', 'aomine', 'admin'); await open(t); await pin('aomine'); await page.locator('.earn').click(); const rich = await lines(); assert(rich['内政・雫 115%'] === 375 && rich['今の収入'] === 2875, `${name}: a gifted administrator is worth their share (${JSON.stringify(rich)})`); await page.locator('.tpanel .x').click();
  // development goes by itself: the turn is ended, and that is all
  const v = G.newGame('blue', 7); v.stageSeen = 1; v.works.aomine = 2; await open(v); await pin('aomine'); const dev = page.locator('.cells .dev'), works = page.locator('.tpanel .works'), reads = async () => (await works.textContent()).replace(/\s+/g, '');
  assert((await dev.textContent()).includes('停止中'), `${name}: without an administrator the work rests`); await dev.click(); assert(/進み2\/3ターン.*あと1ターン.*止まっている/.test(await reads()) && await page.locator('.tpanel .body button').count() === 0, `${name}: what has been reached is kept, and there is no button to go on`); await wide('the works at rest');
  await btn('内政を任せる').click(); await row('磯貝').click(); assert((await page.locator('.modal .works').textContent()).includes('磯貝 剛右衛門が進めている'), `${name}: an administrator takes it up`); await wide('an administrator and the works'); await shot('85-works'); await btn('閉じる').last().click();
  assert(await page.locator('.acts').getAttribute('aria-label') === '行動 残り2／2' && !(await saved()).built.aomine, `${name}: at no cost, and nothing is given on the spot`); await page.locator('.tpanel .x').click();
  await btn(/^ターン終了/).click(); await page.locator('.report', { hasText: '蒼嶺城の開発が1段に' }).waitFor({ timeout: 30000 }); assert((await page.locator('.me').textContent()).includes('第2ターン'), `${name}: the new turn tells of the step`); await wide('the news'); await shot('86-step');
  await pin('aomine'); await btn('領地の詳細').click(); /* the finished step has found the story of the place, which is told of first */ assert(/開発 1\/3段.*あと3ターン/.test(await dev.textContent()) && (await saved()).built.aomine === 1, `${name}: and the count to the next one begins`); await dev.click(); assert(/1\/3段進み0\/3ターン次の段まであと3ターン.*基本収入\+200・防壁\+4/.test(await reads()), `${name}: with what it brings`); await page.locator('.tpanel .x').click();
  await page.locator('nav').getByRole('button', { name: '募兵' }).click(); assert(await page.locator('.hiring .wrow', { hasText: '青ノ国の武士' }).count() === 1, `${name}: a developed castle brings its warriors in`); await btn('閉じる').last().click();
  // an attack led by a general who has only just entered its service and is stationed nowhere yet
  const h = G.newGame('blue', 7), fresh = recruitFamed(h, 'black'); h.stageSeen = 1; Object.assign(h, { phase: 'defenseSelect', pending: { attacker: 'black', territory: 'aomine', party: [fresh.id] } }); await open(h);
  assert(fresh.territory === null && await page.locator('.broken').count() === 0 && await page.locator('.versus .foe .whp').count() === 1, `${name}: an attacker without a post of their own is shown with their HP`);
  // an attack: the defender commands, administrators are named and not offered
  const d = G.newGame('blue', 7); d.stageSeen = 1; G.assign(d, 'isogai', 'aomine', 'admin'); Object.assign(d, { phase: 'defenseSelect', pending: { attacker: 'red', territory: 'aomine', party: G.roster(d, 'red').slice(0, 3).map((w) => w.id) } }); await open(d);
  assert((await page.locator('.slot.leader').textContent()).includes('海堂') && await row('磯貝').count() === 0 && await row('時雨').count() === 0, `${name}: the defender of the place is in command, and neither administrators nor the undeployed are offered`);
  const shown = await walls(); assert(shown === G.wallsOf(d, 'aomine'), `${name}: the block is told beforehand (${shown})`); await wide('the defence'); await shot('82-defence');
  await btn('守りの戦を始める').click(); await page.locator('.hc').first().waitFor(); const war = (await saved()).battle; assert(war.units[0].warriorId === 'kaidou' && war.units.slice(0, 3).every((u) => u.block >= shown), `${name}: and every defender starts with it`);
  // a place with administrators and no defender falls without a battle
  const f = G.newGame('blue', 7); f.stageSeen = 1; G.assign(f, 'isogai', 'n4', 'admin'); G.assign(f, G.guardOf(f, 'n4').id, null); f.owner.n3 = 'red'; Object.assign(f, { turn: 9, settled: 'red', phase: 'ai', queue: ['red'] }); f.idle.red = 99;
  for (let i = 0; i < 90; i++) { f.rng += 7919; const x = structuredClone(f); if (stepAi(x).territory === 'n4' && x.result.dead.length + x.result.lostCaptured.length) { stepAi(f); break; } }
  await open(f); const told = await page.locator('.modal').textContent(); assert(told.includes('岩戸浜を失った') && told.includes('戦わずに落ちた') && /(捕らわれた|討死).*（内政）/.test(told), `${name}: it falls without a battle, and what became of its administrators is told`); await wide('the loss'); await shot('83-fallen');
  await btn('進む').click(); assert((await saved()).owner.n4 === 'red', `${name}: and it belongs to the enemy`);
  // what an enemy place shows: its defenders and its bonus, stronger later, and no word of administrators
  const seat = 'hinomiya', seen = [];
  for (const st of [STAGES[0], STAGES[3]]) {
    const e = G.newGame('blue', 7); e.stageSeen = 4; e.progress = st.from; await open(e); await pin(seat);
    const n = await walls(); assert(!(await page.locator('.glance').textContent()).includes('内政') && await page.locator('.three .face').count() === 3, `${name}: at a glance an enemy seat shows its three defenders, and no word of administrators`); await page.locator('.holder').click();
    const text = await page.locator('.tpanel').textContent(); assert(n === G.fortOf(e, seat) && n > 0 && await walls() === n && !await page.locator('.tpanel .office').count() && text.includes('誰が就いているかは') && await page.locator('.tpanel .lineup .foes>span').count() === 3, `${name}: an enemy seat shows its three defenders and its bonus (${n}), and nothing about administrators`); seen.push(n);
    await wide('the enemy seat'); await shot(`84-enemy-${st.id}`);
  }
  assert(seen[1] === seen[0], `${name}: a lord is as strong early as late (${seen})`);
  const keep = Object.keys(G.newGame('blue', 7).owner).find((x) => x !== seat && G.fortOf(G.newGame('blue', 7), x) > 0 && G.newGame('blue', 7).owner[x] === 'neutral'), later = [];
  for (const st of [STAGES[0], STAGES[3]]) { const e = G.newGame('blue', 7); e.stageSeen = 4; e.progress = st.from; await open(e); await pin(keep); later.push(await walls()); }
  assert(later[1] > later[0] && later[0] > 0, `${name}: the bonus of any other castle or landmark grows as the war goes on (${later})`);
  const plain = G.newGame('blue', 7); plain.stageSeen = 1; await open(plain); await pin(G.territoriesOf(plain, 'red').find((x) => x !== seat)); const none = await walls(); await page.locator('.holder').click(); assert(none === 0 && (await page.locator('.walls').textContent()).includes('なし'), `${name}: an ordinary place has none yet`);
  assert(!errors.length, `${name}: no errors or warnings with deployments ${errors.join(' | ')}`);
  await ctx.close();
}
/** Who can be hired and why not yet, thirty places, letting people go, and more captives than places. */
async function people(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { RECRUIT_IDS, WARRIORS } = await server.ssrLoadModule('/src/data/warriors.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), nav = (t) => page.locator('nav').getByRole('button', { name: t }).click(), row = (who) => page.locator('.modal .wrow', { hasText: who }), names = (q) => page.locator(`${q} .wrow .l1 b`).allTextContents();
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => { localStorage.setItem('sengoku.settings', '{"tour":true}'); localStorage.setItem('sengoku.save.auto', t); }, G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const saved = async () => G.deserialize(await page.evaluate(() => localStorage.getItem('sengoku.save.auto'))), mine = (s) => G.roster(s, 'blue').length, shelf = (t) => page.locator('.tabs button', { hasText: t }).click(), fits = (l) => l.every((x) => x.scrollWidth <= x.clientWidth + 1);
  const crowd = (n) => { const s = G.newGame('blue', 7), left = [...RECRUIT_IDS]; s.stageSeen = 4; s.money = 20000; while (mine(s) < n) { const id = left.shift(); if (!G.ownsKind(s, id)) G.enlist(s, id); } return s; };
  const win = (s, prey) => { const t = G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x)); G.startAttack(s, t, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); s.battle.units.filter((u) => u.side === 'enemy').forEach((u, i) => { u.state = 'down'; u.hp = 0; if (!prey[i]) return; Object.assign(s.warriors[prey[i]], { status: 'alive', territory: null }); u.warriorId = u.defId = prey[i]; u.state = 'captured'; u.hp = 5; }); s.battle.phase = 'won'; G.finishBattle(s); return s; };
  // the first day: three kinds, one of whom serves already; everybody else behind a lock with a reason
  const a = G.newGame('blue', 7); a.stageSeen = 1; a.money = 20000; await open(a); await nav('募兵');
  assert((await names('.hiring')).sort().join() === ['農兵', '町人'].sort().join(), `${name}: on the first day only the basic people answer`);
  await shelf('条件待ち'); let locked = 0; for (const b of await page.locator('.lands button').all()) { await b.click(); locked += await page.locator('.hiring .wrow.shut').count(); assert(await page.locator('.needs .way p').count() > 0 && await page.locator('.modal footer .btn.gold').isDisabled(), `${name}: ${(await b.textContent()).trim()}: the conditions are told, and nobody can be hired`); }
  assert(locked === G.recruitsOf('blue').length - 3, `${name}: all the others are shown as waiting (${locked})`); await page.locator('.lands button', { hasText: '街道' }).click(); assert(/街道を1つ領有する.*隣り合う地：.*0\/1/.test(await page.locator('.needs').textContent()), `${name}: a condition tells how far it is met and where to go`); await wide('the locked'); await shot('90-locked');
  // land opens a door, and the panel of the place says what it is
  const b = structuredClone(a), road = G.targetsOf(b, 'blue').find((x) => x === 'n19') ?? G.targetsOf(b, 'blue')[0]; G.conquer(b, road, 'blue'); b.phase = 'player'; await open(b); await nav('募兵'); assert((await names('.hiring')).includes('旅人'), `${name}: a place on the road brings travellers in`);
  await row('旅人').click(); assert(await page.locator('.needs.open').count() === 1, `${name}: with the condition they have met`); await btn(/^旅人を雇う/).click(); assert(mine(await saved()) === mine(b) + 1, `${name}: and they can be hired`); await btn('閉じる').last().click();
  await page.locator(`.pin[data-t="${road}"]`).evaluate((x) => x.click()); await page.waitForTimeout(250); await page.locator('.holder').click(); await shelf('土地'); assert((await page.locator('.ground').textContent()).includes('街道'), `${name}: the panel tells the kind of land`); await wide('the land');
  // thirty: no more hiring; somebody at a post is let go, then a named warrior
  const c = crowd(30); G.conquer(c, 'n19', 'blue'); c.phase = 'player'; const guard = G.guardOf(c, 'n4'); await open(c); await nav('募兵'); assert(await page.locator('.modal footer .btn.gold').isDisabled() && (await page.locator('.modal').textContent()).includes('30/30人'), `${name}: with thirty nobody more can be hired`); await wide('a full house'); await shot('91-full');
  await nav(/^武将/); const who = WARRIORS[guard.defId].name; await row(who).first().click(); await btn('暇を出す').click(); const ask = await page.locator('.farewell').textContent(); assert(ask.includes(who) && ask.includes('敵として') && ask.includes('守将がいなくなる'), `${name}: it is said what parting with a named warrior means`); assert(mine(await saved()) === 30, `${name}: and nothing happens before the second word`); await wide('a farewell'); await shot('92-farewell');
  await btn('やめる').click(); assert(await page.locator('.farewell').count() === 0, `${name}: one can think better of it`); await btn('暇を出す').click(); await page.locator('.modal footer .btn.danger').click();
  let now = await saved(); assert(mine(now) === 29 && !G.guardOf(now, 'n4') && now.warriors[guard.id].status === 'ronin' && guard.id in now.exiles, `${name}: the post is vacant, and the named warrior may come back as an enemy`);
  await nav('募兵'); await shelf('雇える'); await page.locator('.modal footer .btn.gold').click(); assert(mine(await saved()) === 30, `${name}: the free place can be filled again`);
  // one captive too many: the result stays until somebody has been chosen
  const d = win(crowd(30), ['akane']); await open(d); assert(await btn('進む').count() === 0 && await page.locator('.modal footer .btn').count() === 1 && await page.locator('.modal footer .btn').isDisabled(), `${name}: the result cannot be left with thirty-one`);
  const list = await names('.parting'), order = G.partingOrder(d).map((w) => WARRIORS[w.defId].name); assert(list.slice(0, 30).join() === order.join() && list[30] === '茜 御前', `${name}: everybody is listed, those for hire first and the named last`); assert(await page.locator('.parting .wrow:disabled').count() === 0, `${name}: and everybody can be chosen`); await wide('the choice'); await shot('93-choice');
  await page.keyboard.press('Escape'); assert(await page.locator('.parting').count() === 1, `${name}: there is no way around it`);
  await page.locator('.parting .part.named .wrow').first().click(); await row(order[0]).first().click(); assert(await page.locator('.parting .wrow.on').count() === 1, `${name}: the choice can be changed`); await page.locator('.modal footer .btn.danger').click();
  now = await saved(); assert(mine(now) === 30 && now.warriors.akane.status === 'captured' && !G.held(now).length, `${name}: one goes, the captive comes, and thirty it is`); assert((await page.locator('.notes').textContent()).includes('我が軍に加わった') && (await page.locator('.modal').last().textContent()).includes('札を1枚選べ'), `${name}: then the spoils`); await shot('94-settled');
  await btn('札を取らずに進む').click(); await page.waitForTimeout(200); assert((await saved()).phase !== 'result', `${name}: and the war goes on`);
  // three at once, one of them turned away
  const e = win(crowd(30), ['akane', 'tsubame', 'rasetsu']); await open(e); const pick = page.locator('.parting .wrow'); await pick.nth(0).click(); await pick.nth(2).click(); assert(await page.locator('.modal footer .btn.danger').isDisabled() && (await page.locator('.modal footer').textContent()).includes('あと1人'), `${name}: three captives need three places`);
  await row('羅刹丸').last().click(); assert(await pick.nth(1).isDisabled() && await page.locator('.modal footer .btn').evaluateAll(fits), `${name}: no more than needed`); await page.locator('.modal footer .btn.danger').click();
  now = await saved(); assert(mine(now) === 30 && now.warriors.akane.faction === 'blue' && now.warriors.tsubame.faction === 'blue' && now.warriors.rasetsu.status === 'ronin' && (await page.locator('.notes').textContent()).includes('召し抱えずに放した'), `${name}: two are taken in, and the third is free`);
  // somebody met in a story finds no place
  const h = crowd(30); G.enlist(h, 'y_kappa'); await open(h); assert(await page.locator('.parting').count() === 1 && await page.locator('.modal .x').count() === 0, `${name}: on the map the same question is asked`); await pick.first().click(); await page.locator('.modal footer .btn.danger').click(); await page.waitForTimeout(150); assert(await page.locator('.parting').count() === 0 && mine(await saved()) === 30, `${name}: and settled the same way`);
  assert(!errors.length, `${name}: no errors with people ${errors.join(' | ')}`);
  await ctx.close();
}
/** Warriors who were not paid, and a campaign taken out as text or a file and brought in again. */
async function basics(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { unpack } = await server.ssrLoadModule('/src/engine/archive.ts'), { WARRIORS } = await server.ssrLoadModule('/src/data/warriors.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), pin = async (t) => { await page.locator(`.pin[data-t="${t}"]`).evaluate((x) => x.click()); await page.waitForTimeout(250); };
  const shot = async (n) => { if (out) { await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${name}-${n}.png` }); } };
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body, .tpanel footer')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${name}: no sideways overflow in ${where}`);
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => { localStorage.setItem('sengoku.settings', '{"tour":true}'); localStorage.setItem('sengoku.save.auto', t); }, G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const saved = async () => G.deserialize(await page.evaluate(() => localStorage.getItem('sengoku.save.auto')));
  // salaries that cannot be paid: whoever costs most stays at home, and it is said everywhere
  const p = G.newGame('blue', 7); p.stageSeen = 4; for (const id of ['c_souhei', 'c_kiba', 'c_samuraidai', 'c_rounin']) G.enlist(p, id); p.money = 0; G.settleEconomy(p); assert(p.unpaid.length > 0, `${name}: (nobody is paid without an administrator)`);
  const who = p.unpaid.map((id) => p.warriors[id]).find((w) => !w.territory), called = WARRIORS[who.defId].name; await open(p);
  assert(await page.locator('.idlers .unpaid').count() > 0 && (await page.locator('.idlehead').textContent()).includes('拒否') && (await page.locator('.purse-btn').getAttribute('class')).includes('short'), `${name}: the map shows who refuses`); await shot('98-unpaid');
  await page.locator('.purse-btn').click(); assert(/出陣を拒んでいる/.test(await page.locator('.modal').textContent()) && await page.locator('.ledger .bad').count() === p.unpaid.length, `${name}: the accounts tell who and why`); await wide('the accounts'); await shot('99-accounts'); await btn('閉じる').last().click();
  await pin(G.targetsOf(p, 'blue').find((x) => G.guardOf(p, x))); await btn(/^攻め込む/).click(); assert(await page.locator('.modal .wrow', { hasText: called }).count() === 0, `${name}: and they are not offered for a sortie`); await btn('やめる').click();
  // out of the browser: as text, and as a file
  await btn(/^設定/).click(); await btn('書き出し・読み込み').click(); await page.waitForFunction(() => document.querySelector('.savetext')?.value.startsWith('TENKA')); await wide('the export'); await shot('9a-export');
  await btn('文字で写す').click(); await page.locator('.note.good').waitFor(); const text = await page.evaluate(() => navigator.clipboard.readText()); assert(JSON.stringify(await unpack(text)) === JSON.stringify(await saved()), `${name}: the copied text is the whole campaign (${text.length} characters)`);
  const got = page.waitForEvent('download'); await btn('ファイルに残す').click(); const file = await got; assert(/^tenka-fusatsu-blue-turn\d+\.txt$/.test(file.suggestedFilename()), `${name}: the file has a telling name (${file.suggestedFilename()})`); const path = await file.path();
  await page.getByLabel('写しておいた文字').fill('TENKA1.abc'); await page.locator('.note.bad[role=alert]').waitFor(); assert(await btn('この記録で続ける').count() === 0, `${name}: broken text is turned down`);
  // and in again: first told apart from what is there, and only taken at the second word
  const other = G.newGame('red', 9); other.stageSeen = 4; other.turn = 12; await open(other); await btn(/^設定/).click(); await btn('書き出し・読み込み').click(); await page.locator('input[type=file]').setInputFiles(path);
  await btn('この記録で続ける').waitFor(); assert((await page.locator('.modal').last().textContent()).includes('青ノ国・第1ターン') && (await page.locator('.modal .alarm').last().textContent()).includes('赤ノ国・第12ターン') && (await saved()).player === 'red', `${name}: it is told what comes and what goes, and nothing has happened yet`); await wide('the import'); await shot('9b-import');
  await btn('この記録で続ける').click(); await page.waitForTimeout(300); let now = await saved(); assert(now.player === 'blue' && JSON.stringify(now.unpaid) === JSON.stringify(p.unpaid) && (await page.locator('.me').textContent()).includes('第1ターン'), `${name}: the campaign goes on from the file`);
  // inside a page of claude.ai the page around it saves the file; where nobody answers there is still the text
  for (const kind of ['saves', 'declines', 'silent']) {
    const inner = await ctx.newPage(); inner.setDefaultTimeout(8000); inner.on('pageerror', (e) => errors.push(e.message));
    await inner.addInitScript((k) => { window.claude = { use: () => k === 'silent' ? new Promise(() => {}) : Promise.resolve({ save: async (f) => { if (k === 'declines') throw Object.assign(new Error('no'), { code: 'declined' }); window.got = f; } }) }; }, kind);
    await inner.goto(url); const b = (t) => inner.getByRole('button', { name: t }); await b(/^続きから/).click(); await b(/^設定/).click(); await b('書き出し・読み込み').click(); await b('文字で写す').waitFor(); await inner.waitForTimeout(200);
    if (kind === 'silent') assert(await b('ファイルに残す').count() === 0 && await b('文字で写す').isEnabled(), `${name}: hosted, without an answer: the text is offered alone`);
    else { await b('ファイルに残す').click(); const said = await inner.locator('.modal .note[role=status]').textContent(); assert(kind === 'saves' ? (await inner.evaluate(() => window.got)).filename.endsWith('.txt') && said.includes('書き出した') : said.includes('書き出しをやめた'), `${name}: hosted, and the viewer ${kind}: ${said}`); }
    await inner.close();
  }
  // a browser that has never seen the game
  await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload(); await btn('書き出した記録を読み込む').click(); await wide('the import on the title'); await shot('9c-title'); await page.getByLabel('写しておいた文字').fill(text.replace(/(.{60})/g, '$1\n')); await btn('この記録で続ける').click(); await page.locator('.purse-btn').waitFor(); assert((await saved()).player === 'blue', `${name}: also from the title, from pasted text with line breaks`);
  assert(!errors.length, `${name}: no errors or warnings with these ${errors.join(' | ')}`);
  await ctx.close();
}
async function tunes(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), D = await server.ssrLoadModule('/src/engine/dungeon.ts'), { PIECES } = await server.ssrLoadModule('/src/data/music.ts'), { secondsOf } = await server.ssrLoadModule('/src/ui/synth.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    const connect = AudioNode.prototype.connect, start = AudioBufferSourceNode.prototype.start; window.played = [];
    AudioNode.prototype.connect = function (to, ...x) {
      if (to instanceof AudioDestinationNode) { if (!window.ear) { window.ear = to.context.createAnalyser(); window.ear.fftSize = 32768; } connect.call(this, window.ear); }
      return connect.call(this, to, ...x);
    };
    AudioBufferSourceNode.prototype.start = function (t, ...x) { if (this.buffer.numberOfChannels === 2) window.played.push([t, this.buffer.duration]); return start.call(this, t, ...x); };
    window.loud = () => { if (!window.ear) return 0; const a = new Float32Array(32768); window.ear.getFloatTimeDomainData(a); return Math.sqrt(a.reduce((n, v) => n + v * v, 0) / a.length); };
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), loud = () => page.evaluate(() => window.loud()), piece = () => page.evaluate(() => document.documentElement.dataset.music ?? '');
  const plays = async (id, what) => { await page.waitForFunction((x) => (document.documentElement.dataset.music ?? '') === x, id, { timeout: 25000 }); await page.waitForFunction(() => window.loud() > 0.004, null, { timeout: 12000 }); assert(true, `${name}: ${what}`); };
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); };
  await page.goto(url); await page.waitForTimeout(600);
  assert(await piece() === '' && await page.evaluate(() => !window.ear), `${name}: no sound before the first touch`);
  await btn('設定').click(); await plays('title', 'the title has its music after a touch');
  const bgm = page.getByRole('switch', { name: /^BGM/ });
  assert((await bgm.textContent()).includes(PIECES.title.name), `${name}: the preferences name the piece`);
  await page.getByLabel('BGMの音量').fill('20'); await page.waitForTimeout(1200); const soft = await loud(); await page.getByLabel('BGMの音量').fill('100'); await page.waitForTimeout(1200); const full = await loud();
  assert(full > soft * 2 && full < 0.35, `${name}: the slider changes the loudness (${soft.toFixed(4)} -> ${full.toFixed(4)})`);
  await bgm.click(); await page.waitForFunction(() => window.loud() < 1e-4, null, { timeout: 12000 }); await page.waitForTimeout(500); assert(await loud() < 1e-4 && await piece() === '', `${name}: switched off, it is silent`);
  await page.reload(); await btn('設定').click(); await page.waitForTimeout(700); assert(await bgm.getAttribute('aria-checked') === 'false' && await piece() === '', `${name}: and stays so after a reload`);
  await bgm.click(); await plays('title', 'switched on, it comes back');
  // a map, then a labyrinth and a battle in it
  const s = G.newGame('red', 7); s.stageSeen = 1; await open(s); await plays('map_red', 'the map has the music of the nation');
  const d = G.newGame('blue', 7); d.stageSeen = 1; G.conquer(d, 'mukuro', 'blue'); d.phase = 'player'; G.assign(d, G.reserves(d, 'blue')[0].id, 'mukuro', 'admin'); d.sites.done.push('mukuro'); Object.assign(d.dungeons.mukuro, { found: true, floor: 2, stairs: true });
  D.enterDungeon(d, 'mukuro', D.dungeonPool(d, 'mukuro').slice(0, 3).map((w) => w.id)); Object.assign(d.dungeons.mukuro, { floor: 3, stairs: false, steps: 1, open: { kind: 'enemy', pack: 0 } }); d.dungeon.stage = 'foe';
  await open(d); await plays('deep_mukuro', 'the labyrinth has its own');
  await page.evaluate(() => { window.played.length = 0; }); await btn('迎え撃つ').click(); await plays('battle', 'a battle changes it');
  const X = secondsOf(PIECES.battle, 'X'); await page.waitForFunction(() => window.played.length >= 2, null, { timeout: 12000 }); const [a, b] = await page.evaluate(() => window.played);
  assert(Math.abs(b[0] - a[0] - X) < 1e-3 && a[1] > X, `${name}: the sections follow each other without a gap, the end of one ringing into the next`);
  await btn(/^効果/).click(); assert((await bgm.textContent()).includes(PIECES.battle.name), `${name}: it can be switched off in the middle of a battle`);
  const hide = (v) => page.evaluate((x) => { Object.defineProperty(document, 'hidden', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v), state = () => page.evaluate(() => window.ear.context.state);
  await hide(true); await page.waitForTimeout(300); assert(await state() === 'suspended', `${name}: out of sight it pauses`);
  await hide(false); await page.waitForTimeout(300); assert(await state() === 'running' && await piece() === 'battle', `${name}: and goes on when the page is back`);
  assert(!errors.length, `${name}: no errors or warnings with music ${errors.join(' | ')}`);
  await ctx.close();
}
/** The lord of a rival nation before and after an attempt, groups that give up by themselves, everybody posted at one touch, and the choice when the last rival has fallen. */
async function lords(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { FACTIONS } = await server.ssrLoadModule('/src/data/factions.ts'), { TERRITORIES, TERRITORY_IDS } = await server.ssrLoadModule('/src/data/territories.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), pin = async (t) => { await page.locator(`.pin[data-t="${t}"]`).evaluate((x) => x.click()); await page.waitForTimeout(250); }, shut = () => page.locator('.tpanel .x').click();
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); }, text = async (q) => (await page.locator(q).first().textContent()).replace(/\s+/g, '');
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  const fits = async (where) => assert(await page.evaluate(() => { const b = document.querySelector('.tpanel .body'); return b.scrollHeight <= b.clientHeight && [...b.querySelectorAll('button')].every((x) => x.getBoundingClientRect().height >= 40); }), `${name}: ${where} fits its panel without scrolling`);
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => { localStorage.setItem('sengoku.settings', '{"tour":true}'); localStorage.setItem('sengoku.save.auto', t); }, G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('sengoku.save.auto')));
  const give = (s, t, f) => { const g = G.guardOf(s, t); G.conquer(s, t, f); if (g && g.faction !== f) g.territory = null; }, seat = 'hinomiya', beside = TERRITORIES[seat].adjacent;
  const game = () => { const s = G.newGame('blue', 7); s.stageSeen = 4; s.merchant.wins = -99; for (const w of Object.values(s.warriors)) w.exp = -1e5; return s; };
  // the seat of a rival: a lord who is hard from the start
  const s = game(); give(s, beside[0], 'blue'); s.phase = 'player'; await open(s); await pin(seat);
  assert((await text('.lordnote')).startsWith('炎城の残りHP100%') && (await text('.lordnote')).includes('癒えずに残る') && await page.locator('.lordbar u').count() === G.formsOf(s, 'red') && await page.locator('.holder .hpbar, .holder .whp').count() === 0, `${name}: the seat shows its lord unhurt, and that wounds will stay: ${await text('.lordnote')}`); await fits('the seat of a rival'); await wide('the seat of a rival'); await shot('90-lord');
  await btn(/^攻め込む/).click(); assert((await text('.modal .lordnote')).includes('領地を広げ'), `${name}: the march says what makes it easier`); await wide('the march on a seat'); await shot('91-march'); await btn('やめる').click(); await shut();
  // an attempt that fails: what it got done stays
  G.startAttack(s, seat, G.sortiePool(s).slice(0, 3).map((w) => w.id)); { const b = s.battle; b.units[3].hp = Math.round(b.units[3].maxHp * 0.43); for (const u of b.units.slice(0, 3)) { u.hp = 0; u.state = 'down'; } b.phase = 'lost'; G.finishBattle(s); } await open(s);
  assert((await text('.modal .lordnote')).includes('残りHP43%') && (await text('.modal .lordnote')).includes('傷は癒えない') && await page.locator('.lordbar u.past').count() > 0, `${name}: the result says what a failed attempt has got done: ${await text('.modal .lordnote')}`); await wide('a failed attempt'); await shot('92-failed');
  for (let i = 0; i < 8 && await page.locator('.modal').count(); i++) { await page.locator('.modal footer .btn').last().click(); await page.waitForTimeout(350); }
  await pin(seat); assert((await text('.lordnote')).includes('43%') && (await text('.lordnote')).includes('続きから挑める'), `${name}: and the map as well: ${await text('.lordnote')}`); await fits('the seat of a hurt lord'); await shut();
  // a group that gives up by itself when the next turn begins
  const y = game(); y.respite = 9; for (const t of TERRITORY_IDS.filter((x) => TERRITORIES[x].kind === 'circle' && y.owner[x] === 'neutral').slice(0, 14)) give(y, t, 'blue'); for (const w of G.reserves(y, 'blue')) { w.level = 9; w.hp = G.maxHpOf(w); } y.phase = 'player';
  const [due] = G.dueToYield(y); await open(y); assert(!!due && await page.locator('.pin .sword.gives').count() === G.dueToYield(y).length, `${name}: the map marks who is about to give up`); await pin(due); assert((await text('.giveup')).includes('次のターンに、戦わずに降りそう'), `${name}: and the place says so`); await fits('a place about to give up'); await shot('93-giveup'); await shut();
  await btn(/^ターン終了/).click(); if (await page.locator('.modal').count()) await page.locator('.modal footer .btn').last().click(); await page.locator('.report', { hasText: '戦わずに降った' }).waitFor({ timeout: 30000 }); { const g = await saved(); assert(g.owner[due] === 'blue' && g.actions === y.actions, `${name}: the next turn begins with one place more and every action left`); } await shot('94-yielded');
  // everybody is posted at one touch, but for the lines that were struck out; nothing opens by itself when a nation falls
  const n = game(); for (const id of ['c_souhei', 'c_kiba', 'c_samuraidai', 'c_rounin']) G.enlist(n, id); give(n, seat, 'blue'); n.phase = 'player'; await open(n);
  await page.locator('.idleauto').click(); const all = await page.locator('.postlist button').count(); assert(all === G.suggestPosts(n).length && all > 2, `${name}: a proposal for everybody (${all})`); await wide('the proposal'); await shot('95-posts');
  await page.locator('.postlist button').first().click(); await btn(`${all - 1}人を配置する`).click(); const posted = Object.values((await saved()).warriors).filter((w) => w.faction === 'blue' && w.territory).length, had = Object.values(n.warriors).filter((w) => w.faction === 'blue' && w.territory).length; assert(posted === had + all - 1, `${name}: all but the one that was struck out are posted (${had} -> ${posted})`);
  // the last rival has fallen: the player says what comes next
  const u = game(); for (const f of ['red', 'yellow', 'black']) give(u, FACTIONS[f].capital, 'blue'); for (const f of ['red', 'yellow', 'black']) if (!u.eliminated.includes(f)) u.eliminated.push(f); u.phase = 'bossSelect'; u.news = []; await open(u);
  assert((await text('.summons')).includes('急ぐ理由はない') && await page.locator('.summons footer .btn').count() === 2 && await page.locator('.summons .x').count() === 0, `${name}: two ways to go on, and nothing decided yet`); await wide('the choice'); await shot('96-summons');
  await btn('残る地を平らげる').click(); assert((await saved()).phase === 'player' && await btn('天魔に挑む').count() === 1, `${name}: the rest of the country first; the lord of the heavens can be called from the map`); await shot('97-uniting');
  await btn('天魔に挑む').click(); await wide('the call'); await btn('まだ挑まない').click(); assert(!(await saved()).finale, `${name}: a call can be thought over`);
  const w = G.deserialize(JSON.stringify(await saved())); for (const t of TERRITORY_IDS) if (w.owner[t] !== 'blue') give(w, t, 'blue'); w.phase = 'player'; await open(w); assert((await text('.unitenews')).includes(`${TERRITORY_IDS.length}の地が一つに`), `${name}: a country that is one is told so`); await wide('the country is one'); await shot('98-united'); await btn('心得た').click(); assert(!(await page.locator('.modal').count()), `${name}: once`);
  await btn('天魔に挑む').click(); await page.locator('.summons').getByRole('button', { name: '天魔に挑む' }).click(); await page.locator('.ranks3').waitFor(); assert((await saved()).finale.teams === null, `${name}: and then the last battle is set up`);
  assert(!errors.length, `${name}: no errors or warnings around the lords ${errors.join(' | ')}`);
  await ctx.close();
}
/** A star of ill omen, and the three battles at the end. */
async function heavens(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { FACTIONS, MAJORS } = await server.ssrLoadModule('/src/data/factions.ts'), { TERRITORIES } = await server.ssrLoadModule('/src/data/territories.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), pin = async (t) => { await page.locator(`.pin[data-t="${t}"]`).evaluate((x) => x.click()); await page.waitForTimeout(250); }, shut = () => page.locator('.tpanel .x').click();
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); }, text = async (q) => (await page.locator(q).first().textContent()).replace(/\s+/g, '');
  const wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.modal>.body')].every((x) => x.scrollWidth <= x.clientWidth)), `${name}: no sideways overflow in ${where}`);
  const fits = async (where) => assert(await page.evaluate(() => { const b = document.querySelector('.tpanel .body'); return b.scrollHeight <= b.clientHeight; }), `${name}: ${where} fits without scrolling`);
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => { localStorage.setItem('sengoku.settings', '{"tour":true}'); localStorage.setItem('sengoku.save.auto', t); }, G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('sengoku.save.auto')));
  const give = (s, t, f) => { const g = G.guardOf(s, t); G.conquer(s, t, f); if (g && g.faction !== f) g.territory = null; }, game = () => { const s = G.newGame('blue', 7); s.stageSeen = 4; s.merchant.wins = -99; for (const w of Object.values(s.warriors)) w.exp = -1e5; return s; };
  const settle = (s, won) => { for (const u of s.battle.units) if ((u.side === 'enemy') === won) { u.hp = 0; u.state = 'down'; } s.battle.phase = won ? 'won' : 'lost'; G.finishBattle(s); };
  // a star has fallen: the news and the place
  const s = game(); s.progress = 6; s.turn = 6; const star = G.fallStar(s); s.phase = 'player'; await open(s);
  assert((await text('.starnews')).includes(TERRITORIES[star].name), `${name}: a fallen star is told`); await wide('the news of a star'); await shot('100-star'); await btn('地図で見る').click(); await page.waitForTimeout(500);
  assert((await text('.tpanel h2')) === TERRITORIES[star].name && (await text('.heavennote')).includes('星が消え') && !(await saved()).news.length, `${name}: and shown on the map`); await fits('the place of a star'); await shut();
  assert(await page.locator('.starsign').count() === 1, `${name}: the map marks stars`);
  await page.locator('.purse-btn').click(); assert(await page.locator('.starlist span').count() === 1, `${name}: the state of the realm lists them`); await wide('the realm'); await page.locator('.starlist').scrollIntoViewIfNeeded(); await shot('101-realm');
  // putting it out
  const p = game(); p.progress = 6; const at = G.fallStar(p); p.news = []; give(p, TERRITORIES[at].adjacent[0], 'blue'); p.phase = 'player'; G.startAttack(p, at, G.reserves(p, 'blue').slice(0, 3).map((w) => w.id)); settle(p, true); await open(p); assert((await text('.spoils .notes')).includes('凶星を消した'), `${name}: taking the place puts the star out`); await shot('103-putout');
  // the last battle: setting up
  const eve = () => { const l = game(); for (const id of ['c_souhei', 'c_kiba', 'c_samuraidai', 'c_rounin', 'c_yumi', 'c_ninja']) { try { G.enlist(l, id); } catch { /* not in this nation */ } } l.progress = 13; G.fallStar(l); for (const f of MAJORS) if (f !== 'blue') give(l, FACTIONS[f].capital, 'blue'); G.openFinale(l); return l; };
  const l = eve(); await open(l); assert(await page.locator('.ranks3 li').count() === 3 && await page.locator('.team').count() === 3 && await page.locator('.tslot:not(.vacant)').count() === Math.min(9, G.roster(l, 'blue').length), `${name}: three battles, and everybody has a place in one`); await wide('the last battle'); await shot('105-muster');
  const lead = G.suggestTeams(l)[2][0], row = page.locator('.finale .wrow', { hasText: '大将' }).first(); await page.locator('.whose button').first().click(); await page.locator('.finale .wrow').filter({ hasText: '三の陣' }).first().click();
  assert(await page.locator('.team').last().locator('.tslot.vacant').count() === 1, `${name}: a touch moves somebody from one party to another`); await btn('おまかせに戻す').click(); assert(await page.locator('.team').last().locator('.tslot.vacant').count() === 0 && !!lead && await row.count() === 1, `${name}: and the proposal comes back`);
  await btn('1ターン休む').click(); assert((await text('.modal:has(.danger) >> nth=-1')).includes('3か所を呑む'), `${name}: resting says what it costs`); await wide('resting'); await btn('やめる').click(); assert((await saved()).turn === l.turn, `${name}: and can be thought over`);
  await btn('地図を見る').click(); assert(await page.locator('.darksign').count() === 3 && await page.locator('.modal').count() === 0, `${name}: the map shows where the dark comes next`); await shot('106-dark'); await btn('総力戦へ戻る').click();
  await btn('1ターン休む').click(); await page.getByRole('button', { name: '休む', exact: true }).click(); await page.waitForTimeout(300); { const g = await saved(); assert(g.turn === l.turn + 1 && g.finale.swallowed.length === 3 && g.phase === 'bossSelect', `${name}: a turn of rest costs three places`); }
  await btn('この陣立てで挑む').click(); await btn('一の陣へ').click(); await page.locator('.battle .hand .card').first().waitFor(); await page.waitForTimeout(500); assert((await text('.where')).includes('一の陣') && (await text('.battle')).includes('日輪ノ将'), `${name}: the first battle begins`); await shot('107-first');
  // what follows a battle won, one lost, the last one lost and won, and the end of everything
  const m = eve(); G.beginFinale(m, G.suggestTeams(m)); G.fightFinale(m); settle(m, true); await open(m); assert((await text('.spoils')).includes('一の陣を破った'), `${name}: the first is won`); await btn(/進む$/).last().click(); await btn('二の陣へ').waitFor(); assert((await text('.ranks3 li.won')).includes('破った'), `${name}: and stays won`);
  const n = await saved(), u = G.deserialize(JSON.stringify(n)); G.fightFinale(u); settle(u, false); await open(u); assert((await text('.spoils')).includes('三の陣の後ろに控える'), `${name}: whoever wins against the player goes on to the third`); await btn(/進む$/).last().click(); await btn('三の陣へ').waitFor(); assert((await text('.ranks3')).includes('控え1人'), `${name}: and is announced there`); await wide('between the battles'); await shot('108-between');
  await btn('三の陣へ').click(); await page.locator('.battle .hand .card').first().waitFor(); await page.waitForTimeout(500); assert((await text('.where')).includes('控え1'), `${name}: the battle says that somebody waits`); await shot('109-tenma');
  const z = G.deserialize(JSON.stringify(await saved())); settle(z, false); await open(z); assert((await text('.spoils')).includes('天の闇が領地を呑む'), `${name}: the third is lost`); await btn(/進む$/).last().click(); await btn('この陣立てで挑む').waitFor(); assert(await page.locator('.team').count() === 2, `${name}: a battle that was won need not be fought again`);
  const v = G.deserialize(JSON.stringify(await saved())); G.beginFinale(v, G.suggestTeams(v)); v.finale.at = 2; G.fightFinale(v); settle(v, true); await open(v); await btn(/進む$/).last().click(); await page.locator('.win-end').waitFor(); assert((await text('.ending')).includes('天魔は去り'), `${name}: the lord of the heavens is beaten`);
  const e = eve(); e.finale.nights = 9; await open(e); await btn('1ターン休む').click(); assert((await text('.modal .alarm >> nth=-1')).includes('本拠まで呑まれる'), `${name}: the last warning`); await page.getByRole('button', { name: '休む', exact: true }).click(); await page.locator('.lose-end').waitFor(); assert((await text('.ending')).includes('天の闇に呑まれ'), `${name}: the dark is the end`); await shot('110-dark-end');
  assert(!errors.length, `${name}: no errors or warnings around the heavens ${errors.join(' | ')}`);
  await ctx.close();
}
/** The end of a campaign as a scroll, and the shelf it is kept on. */
async function ends(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { rollUp } = await server.ssrLoadModule('/src/ui/scroll-text.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), text = (s) => page.locator(s).first().textContent(), shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); }, wide = async (where) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways overflow on ${where}`);
  const s = G.newGame('blue', 5), by = ['shizuku', 'kaidou', 'isogai'], end = { how: '影縫い', by: 0, whose: 'shizuku' };
  Object.assign(s, { turn: 22, stageSeen: 4, deeds: { shizuku: { wins: 22, felled: 31, govern: 0 }, kaidou: { wins: 18, felled: 20, govern: 0 }, shigure: { wins: 2, felled: 1, govern: 40 } }, annals: [
    { turn: 3, k: 'join', who: 'gondou', at: 'n19' }, { turn: 7, k: 'seat', of: 'red', at: 'hinomiya', by, lord: 'enjou', end }, { turn: 9, k: 'fell', who: 'isogai', at: 'n19', by: 'kohaku' }, 
    { turn: 15, k: 'star', at: 'rai' }, { turn: 16, k: 'out', at: 'rai' }, { turn: 20, k: 'unite' }, { turn: 22, k: 'rank', n: 0, won: true, by, end }, { turn: 22, k: 'rank', n: 1, won: false, by: [], }, { turn: 22, k: 'rank', n: 2, won: true, by, end }] });
  await page.goto(url); assert(await btn('絵巻').count() === 0, `${name}: nobody is shown an empty shelf`);
  const won = rollUp({ ...s, phase: 'victory' }, Date.now()), lost = rollUp({ ...s, born: 7, turn: 9, phase: 'gameover', annals: s.annals.slice(0, 3) }, Date.now() - 9e7);
  await page.evaluate((l) => localStorage.setItem('sengoku.scrolls', l), JSON.stringify([won, { ...lost, id: 'torn', annals: [null] }, null, lost])); await page.reload(); await btn('絵巻').click();
  assert(await page.locator('.shelf button').count() === 2 && (await text('.shelf .won')).includes('天下泰平') && (await text('.shelf .lost')).includes('落城'), `${name}: the shelf keeps campaigns won and lost`); await wide('the shelf'); await shot('130-shelf');
  await page.locator('.shelf .won').click(); await page.locator('.maki').waitFor(); assert(await page.evaluate(() => { const m = document.querySelector('.maki').getBoundingClientRect(); return !!document.elementFromPoint(innerWidth / 2, m.top + m.height / 2)?.closest('.maki') && m.top >= 0 && m.bottom <= innerHeight; }), `${name}: the scroll lies on top of everything`); const at = () => page.evaluate(() => Math.abs(document.querySelector('.maki').scrollLeft)), size = await page.evaluate(() => { const e = document.querySelector('.maki'); return [e.scrollWidth, e.clientWidth, e.scrollHeight - e.clientHeight]; });
  assert(size[0] > size[1] * 2 && size[2] <= 1 && await at() < 2 && await btn(/戻す/).isDisabled(), `${name}: a scroll is far longer than the screen, never higher, and begins at its right end (${size})`); await wide('a scroll'); await shot('131-scroll');
  const said = await text('.maki'); for (const x of ['緋ノ宮、落つ', '磯貝、散る', '天下統一', '天魔、討たる', '功ある者', '天下泰平']) assert(said.includes(x), `${name}: the scroll tells of ${x}`);
  assert(await page.evaluate(() => [...document.querySelectorAll('.maki .words p,.maki h3,.maki .small p')].every((e) => { const r = e.getBoundingClientRect(), b = document.querySelector('.maki').getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom + 1; })), `${name}: no line of it is cut off`);
  let n = 0; for (; n < 60 && !(await btn(/先へ/).isDisabled()); n++) { const was = await at(); await btn(/先へ/).click(); await page.waitForTimeout(60); assert(await at() > was, `${name}: the button unrolls it`); if (n === 2 || n === 4) await shot(`132-scroll-${n}`); }
  assert(n > 1 && n < 60, `${name}: up to the end in ${n} steps`); await shot('133-scroll-end'); await btn('絵巻の棚へ').click(); await page.locator('.shelf .lost').click(); await page.locator('.lose-end .maki').waitFor(); assert((await text('.maki')).includes('蒼嶺城は陥ち'), `${name}: a lost campaign has one too`); await btn('絵巻の棚へ').click(); await btn('閉じる').click();
  // a campaign that ends while it is being played: the scroll takes the place of the old ending and is kept once
  const e = G.newGame('blue', 5); e.stageSeen = 1; for (const w of Object.values(e.warriors)) w.exp = -1e5; e.phase = 'defenseSelect'; e.pending = { attacker: 'red', territory: 'aomine', party: G.roster(e, 'red').slice(0, 3).map((x) => x.id) };
  G.startDefense(e, G.reinforcements(e, 'aomine').slice(0, 2).map((w) => w.id)); for (const u of e.battle.units) if (u.side === 'ally') Object.assign(u, { hp: 0, state: 'down' }); e.battle.phase = 'lost'; G.finishBattle(e);
  await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(e)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); await btn(/進む$/).last().click(); await page.locator('.lose-end .maki').waitFor(); assert((await text('.ending h1')) === '落城', `${name}: the fall of the own capital ends in a scroll`); await wide('the end'); await shot('134-fall');
  await btn('題字に戻る').click(); await btn('絵巻').click(); assert(await page.locator('.shelf button').count() === 3, `${name}: it is put on the shelf by itself`);
  assert(!errors.length, `${name}: no errors or warnings around the scrolls ${errors.join(' | ')}`); await ctx.close();
}
/** Somebody who has never played and does exactly what the guide says, nothing else, comes to the third turn. */
async function newcomer(name, viewport, touch) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', guided: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url); await page.locator('[data-faction=blue]').click(); await page.getByRole('button', { name: /で始める$/ }).click(); await page.locator('.nudge').waitFor();
  const told = [], alone = []; let was = '', idle = 0, last = null;
  const look = () => page.evaluate(() => { const h = document.querySelector('.nudge'), o = document.querySelector('.hoop'), r = o?.getBoundingClientRect(), k = h?.getBoundingClientRect(), g = JSON.parse(localStorage.getItem('sengoku.save.auto')); return { text: h?.querySelector('p').textContent ?? '', ok: !!h?.querySelector('.ok'), at: r && [r.left + r.width / 2, Math.min(innerHeight - 3, r.top + r.height / 2)], out: !!k && (k.left < 0 || k.top < 0 || k.right > innerWidth || k.bottom > innerHeight + 1), turn: g.turn, phase: g.phase, on: JSON.parse(localStorage.getItem('sengoku.guide')).on }; });
  /** Where nothing is said: the main button of an open window, or the next card in a battle that goes on. */
  const byHand = (n) => page.evaluate((k) => {
    const press = (e) => { if (!e) return null; e.click(); return e.textContent; }, free = '.battle:not(.busy) ', v = [...document.querySelectorAll('.veil')].at(-1); if (v) return press([...v.querySelectorAll('footer .btn')].filter((x) => !x.disabled).at(-1)) ?? press(v.querySelector('.x'));
    return press(document.querySelector(`${free}.stage.aiming .unit.aim .figure`)) ?? press(document.querySelector(`${free}.peek footer .btn.primary`)) ?? (k > 1 ? press(document.querySelector(`${free}.hc.can:has(.kind.attack)`) ?? document.querySelector(`${free}.hc.can`)) : null) ?? (k > 4 ? press(document.querySelector(`${free}.res .end:not([disabled])`) ?? document.querySelector('.cmd .btn.end:not([disabled])')) : null);
  }, n);
  for (let i = 0; i < 600; i++) {
    const s = await look(); last = s; if (!s.on) break;
    if (s.phase + s.turn !== was) { was = s.phase + s.turn; idle = 0; }
    if (s.text && !told.includes(s.text)) { told.push(s.text); assert(!s.out, `${name}: all of the hint is on the screen: ${s.text}`); if (out) await page.screenshot({ path: `${out}/${name}-140-guide-${told.length}.png` }); }
    if (s.ok) await page.evaluate(() => document.querySelector('.nudge .ok')?.click()); else if (s.at) { if (touch) await page.touchscreen.tap(...s.at); else await page.mouse.click(...s.at); if (s.text.includes('札を1枚もらえる')) await page.evaluate(() => document.querySelector('.spoils footer .btn.primary:not([disabled])')?.click()); } else { const did = await byHand(idle++); if (did) { alone.push(`${s.phase}: ${did}`); if (s.phase !== 'battle') idle = 0; } }
    await page.waitForTimeout(s.text ? 300 : 110); // nobody touches the same place twice within a blink
  }
  assert(last.turn >= 3 && !last.on && told.length >= 14, `${name}: the guide has led a newcomer to turn ${last.turn} with ${told.length} sentences, and has taken its leave (${last.phase}, ${last.text}, ${alone.slice(-3).join(' ')})`);
  assert(!alone.some((x) => x.startsWith('player') && !x.includes('ターン終了')), `${name}: on the map nothing had to be guessed but when to end the turn, which had been said before (${alone.filter((x) => !x.startsWith('battle')).join(', ')})`);
  // it does not come back by itself, but can be asked for, and sent away
  await page.reload(); await page.getByRole('button', { name: /^続きから/ }).click(); await page.waitForTimeout(600); assert(await page.locator('.nudge').count() === 0, `${name}: it does not come back by itself`);
  await page.locator('.cmd .tab').last().click(); const sw = page.getByRole('switch', { name: /最初の手引き/ }); assert(await sw.getAttribute('aria-checked') === 'false', `${name}: the preferences show that it is off`); await sw.click(); await page.getByRole('button', { name: '題字に戻る' }).click();
  await page.locator('[data-faction=black]').click(); await page.getByRole('button', { name: /で始める$/ }).click(); await page.locator('.modal footer .btn.danger').click(); await page.locator('.nudge').waitFor(); await page.locator('.nudge .quit').click(); await page.waitForTimeout(400); assert(await page.locator('.nudge').count() === 0, `${name}: once asked for it leads through a new campaign, and one touch ends it`);
  assert(!errors.length, `${name}: no errors or warnings under guidance ${errors.join(' | ')}`); await ctx.close();
}
/** What happens to a campaign that is about to be lost: by a new one, by a browser that does not store, by a save that cannot be read, by a screen that cannot be drawn. */
async function keeping(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), at = (turn) => { const s = G.newGame('blue', 7); s.turn = turn; s.stageSeen = 4; return G.serialize(s); }, errors = [];
  const visit = async (saves, before) => {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }); if (before) await ctx.addInitScript(before); const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url); if (saves) { await page.evaluate((o) => { for (const k in o) localStorage.setItem(`sengoku.save.${k}`, o[k]); }, saves); await page.reload(); } await page.waitForTimeout(300);
    return { page, btn: (t) => page.getByRole('button', { name: t }), turn: (k = 'auto') => page.evaluate((k) => JSON.parse(localStorage.getItem(`sengoku.save.${k}`))?.turn, k), said: (t) => page.getByText(t).count(), shot: async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); } };
  };
  const a = await visit({ auto: at(9), manual: at(4) }); await a.btn(/で始める$/).click(); assert(await a.said('今の旅路を手放す？') === 1 && await a.turn() === 9, `${name}: a new campaign asks before it takes the place of the one under way`); await a.shot('120-replace');
  await a.btn('やめる').click(); await a.btn(/^記録を読む/).click(); assert(await a.said('今の旅路を手放す？') === 1, `${name}: so does an older record`); await a.btn('先に書き出す').click(); await a.page.waitForFunction(() => document.querySelector('.savetext')?.value); assert((await a.page.locator('.savetext').first().inputValue()).length > 200, `${name}: the campaign can be taken out first`); await a.btn('閉じる').last().click();
  await a.page.locator('.modal footer .btn.danger').click(); await a.page.waitForTimeout(400); assert(await a.turn() === 4, `${name}: after the second word it is done`);
  await a.btn(/^設定/).click(); await a.btn('記録する').click(); await a.btn(/^設定/).click(); await a.btn(/^記録を読む/).click(); await a.page.waitForTimeout(200); assert(await a.said('今の旅路を手放す？') === 0, `${name}: nothing is asked when nothing would be lost`); await a.page.context().close();
  const b = await visit(null, () => { Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); }; }); await b.btn(/で始める$/).click(); await b.page.waitForTimeout(400); assert(await b.said('旅路を保存できない') === 1, `${name}: a browser that does not store is noticed`); await b.shot('121-unsaved');
  await b.btn('このまま続ける').click(); await b.btn(/^設定/).click(); assert(await b.said('旅路を保存できない') === 0 && await b.said('このブラウザに保存できていない') === 1, `${name}: it is said once, and stays readable in the preferences`); await b.page.context().close();
  const c = await visit({ auto: JSON.stringify({ ...JSON.parse(at(9)), version: 999 }) }); assert((await c.page.locator('.alarm').textContent()).includes('読み取れなかった') && await c.btn(/^続きから/).count() === 0, `${name}: a save that cannot be read is not passed over in silence`);
  await c.btn(/で始める$/).click(); await c.page.waitForTimeout(400); assert(await c.turn() === 1 && await c.turn('unread') === 9, `${name}: and is kept when a new campaign begins`); await c.page.context().close();
  const newer = (turn) => JSON.stringify({ ...JSON.parse(at(turn)), version: 999 }), e = await visit({ auto: newer(9), manual: newer(4) }); await e.btn(/で始める$/).click(); await e.btn(/^設定/).click(); await e.btn('記録する').click(); await e.page.waitForTimeout(200);
  assert(await e.turn('manual') === 1 && await e.turn('unread') === 9 && await e.turn('unread.2') === 4, `${name}: two saves that cannot be read are both kept`); await e.btn(/^設定/).click(); await e.btn(/書き出し/).click(); await e.page.waitForTimeout(200);
  assert(await e.page.getByLabel('読み取れなかった記録の文字').evaluateAll((l) => l.map((x) => JSON.parse(x.value).turn).join()) === '9,4', `${name}: and both can be taken out`); await e.shot('129-unread'); await e.page.context().close();
  // the autosave cannot be read, but the turn it belongs to had a beginning
  const m = await visit({ auto: at(9) }); await m.btn(/^続きから/).click(); await m.page.waitForTimeout(200); assert(await m.turn('turn') === 9, `${name}: the beginning of a turn is kept`);
  await m.page.evaluate((t) => { localStorage.setItem('sengoku.save.auto', t); }, newer(9)); await m.page.reload(); await m.page.waitForTimeout(300); assert((await m.btn(/^続きから/).textContent()).includes('第9ターンの始め') && (await m.page.locator('.alarm').textContent()).includes('始めからなら'), `${name}: and is offered when what came after it cannot be read`); await m.shot('130-early');
  await m.btn(/で始める$/).click(); assert(await m.said('今の旅路を手放す？') === 1, `${name}: it is not given up without a word either`); await m.btn('やめる').click(); await m.btn(/^続きから/).click(); await m.page.waitForTimeout(300);
  assert(await m.turn() === 9 && await m.turn('unread') === 9 && await m.page.evaluate(() => JSON.parse(localStorage.getItem('sengoku.save.auto')).version) === G.SAVE_VERSION, `${name}: the campaign goes on from there, and the save that could not be read is kept`); await m.page.context().close();
  const r = await visit({ auto: at(9) }); await r.btn(/^続きから/).click(); await r.page.waitForTimeout(200); await r.page.evaluate(() => { const put = Storage.prototype.setItem, most = localStorage.getItem('sengoku.save.auto').length * 2.5; Storage.prototype.setItem = function (k, v) { if (Object.keys(this).reduce((n, x) => n + (x === k ? 0 : this.getItem(x).length), v.length) > most) throw new Error('QuotaExceededError'); put.call(this, k, v); }; });
  const both = await r.turn('turn') === 9; await r.btn(/^設定/).click(); await r.btn('記録する').click(); await r.page.waitForTimeout(200); assert(both && await r.turn('manual') === 9 && await r.turn('turn') === undefined && await r.said('保存できな') === 0, `${name}: where there is little room, the saves themselves come first`); await r.page.context().close();
  // something breaks off half-way: the dice fail in the middle of it
  const fail = (page, times) => page.evaluate((n) => { const was = Math.imul; Math.imul = (...x) => { if (--n < 0) Math.imul = was; else throw new Error('forced'); return was(...x); }; }, times), phase = (v) => v.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sengoku.save.auto')); return `${s.phase} ${s.turn} ${s.queue.length} ${s.battle?.turn}`; });
  const war = G.newGame('blue', 7); war.stageSeen = 4; G.startAttack(war, G.targetsOf(war, 'blue').find((t) => G.guardOf(war, t)), G.reserves(war, 'blue').slice(0, 3).map((w) => w.id)); const before = G.serialize(war);
  const f = await visit({ auto: before }); await f.btn(/^続きから/).click(); await f.page.waitForTimeout(500); await fail(f.page, 1); await f.page.locator('.battle .end').first().click(); await f.page.locator('.broken').waitFor(); await f.shot('128-halted');
  assert(await f.said('この一手は進められなかった') === 1 && await f.page.evaluate(() => localStorage.getItem('sengoku.save.auto')) === before, `${name}: a move that breaks off is told, and nothing half-done is saved`);
  await f.btn('続ける').click(); await f.page.waitForTimeout(400); await f.page.locator('.battle .end').first().click(); await f.page.waitForTimeout(400); assert(await phase(f) === 'battle 1 0 2', `${name}: the battle goes on from the move before (${await phase(f)})`); await f.page.context().close();
  const wait = JSON.parse(at(9)); Object.assign(wait, { phase: 'ai', queue: ['red', 'neutral'] }); const h = await visit({ auto: JSON.stringify(wait) }); await fail(h.page, 1); await h.btn(/^続きから/).click(); await h.page.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('sengoku.save.auto')); return s.phase !== 'ai'; });
  assert(await h.page.locator('.broken').count() === 0 && /^(player 10|defenseSelect 9)/.test(await phase(h)), `${name}: a rival whose turn cannot be played is passed over, and the others go on (${await phase(h)})`); await h.page.context().close();
  const k = await visit({ auto: JSON.stringify({ ...wait, queue: [] }) }); await fail(k.page, 9); await k.btn(/^続きから/).click(); await k.page.locator('.broken').waitFor(); assert(await phase(k) === 'ai 9 0 undefined', `${name}: a new turn that cannot begin is told as well (${await phase(k)})`); await k.page.context().close(); errors.splice(0, errors.length, ...errors.filter((x) => !x.includes('forced')));
  const d = await visit({ auto: at(9) }); await d.page.evaluate(() => { Number.prototype.toLocaleString = () => { throw new Error('forced'); }; }); errors.length = 0; await d.btn(/^続きから/).click(); await d.page.locator('.broken').waitFor(); await d.shot('122-broken'); await d.btn('題字に戻る').click(); assert(await d.btn(/^続きから/).count() === 1 && await d.turn() === 9, `${name}: a screen that cannot be drawn leaves a way back, and the campaign`); await d.page.context().close();
  assert(!errors.length, `${name}: no errors around saves ${errors.join(' | ')}`);
}
/** What matters at a moment is on the screen at that moment. */
async function glance(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { FACTIONS } = await server.ssrLoadModule('/src/data/factions.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t) => page.getByRole('button', { name: t }), shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const game = () => { const s = G.newGame('blue', 7); s.stageSeen = 4; s.money = 9000; s.merchant.wins = -99; for (const w of G.reserves(s, 'blue')) { w.level = 5; w.hp = G.maxHpOf(w); } return s; }, march = (s, t) => { G.startAttack(s, t, G.reserves(s, 'blue').slice(0, 3).map((w) => w.id)); return s; };
  const win = (s) => { s.battle.units.filter((u) => u.side === 'enemy').forEach((u) => { u.state = 'down'; u.hp = 0; }); s.battle.phase = 'won'; G.finishBattle(s); return s; }, near = (s) => G.targetsOf(s, 'blue').find((x) => G.guardOf(s, x));
  const inside = (q) => page.locator(q).evaluateAll((l) => { const f = document.querySelector('.modal>footer').getBoundingClientRect().top; return l.length > 0 && l.slice(0, 2).every((x) => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.top + r.height * 0.6 <= f; }); }); // two of them stand side by side on a phone
  // the cards of a victory
  const s = game(); win(march(s, near(s))); await open(s); assert(await inside('.spoils .pick'), `${name}: the cards of a victory are in sight at once`); await shot('123-cards');
  // a whole nation falls: more to tell, and the way to the cards is the button below
  const c = game(), seat = FACTIONS.red.capital; c.owner[G.targetsOf(c, 'blue')[0]] = 'blue'; const next = (await server.ssrLoadModule('/src/data/territories.ts')).TERRITORIES[seat].adjacent[0]; const g = G.guardOf(c, next); if (g) g.territory = null; c.owner[next] = 'blue'; win(march(c, seat)); await open(c);
  const see = btn('札を見る'); if (await see.count()) { assert(await btn(/進む$/).count() === 0, `${name}: nobody goes on past cards they have not seen`); await see.click(); await page.waitForTimeout(500); } assert(await inside('.spoils .pick') && await btn(/進む$/).count() === 1, `${name}: after a capital the button below leads to the cards`);
  // everybody who has risen on one page
  const r = game(); r.promotions = G.reserves(r, 'blue').slice(0, 3).map((w) => ({ warriorId: w.id, from: 1, to: 5 })); for (const p of r.promotions.slice(0, 2)) r.warriors[p.warriorId].path = 0; await open(r); // the third still has to choose a path
  assert(await page.locator('.rising').count() === 1 && await page.locator('.riser').count() === 2, `${name}: two rises are told on one page`); await shot('124-rises'); await btn('進む').click(); await page.waitForTimeout(250);
  assert(await page.locator('.riser').count() === 0 && await page.locator('.rising .fork').count() === 2, `${name}: whoever has a choice has the page alone`); assert(await btn('道を選べ').isDisabled(), `${name}: with nothing chosen nothing can be decided`);
  await page.locator('.rising .fork').first().click(); await page.locator('.rising .fork').nth(1).click(); assert(await page.locator('.rising .fork.on').count() === 1 && G.deserialize(await page.evaluate(() => localStorage.getItem('sengoku.save.auto'))).promotions.length > 0, `${name}: a touch only points at a path, and another touch at the other one`); await shot('125-fork');
  await btn(/に決める$/).click(); await page.waitForTimeout(250);
  assert(await page.locator('.rising').count() === 0 && !G.deserialize(await page.evaluate(() => localStorage.getItem('sengoku.save.auto'))).promotions.length, `${name}: and told once`);
  await open(march(game(), near(game()))); await page.locator('.unit.enemy .figure').first().click(); assert(await page.locator('.foeinfo .tag.mv').first().isVisible() && await page.locator('.abilities.now').count() === 0, `${name}: nothing lies over the moves of an enemy`);
  assert(!errors.length, `${name}: no errors at a glance ${errors.join(' | ')}`); await ctx.close();
}
/** Little on the screen at first, the rest one touch away; and two windows of one campaign. */
async function tidy(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), { TERRITORIES } = await server.ssrLoadModule('/src/data/territories.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(40000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const btn = (t, p = page) => p.getByRole('button', { name: t }), nav = (t) => page.locator('nav').getByRole('button', { name: t }).click(), shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const saved = async () => G.deserialize(await page.evaluate(() => localStorage.getItem('sengoku.save.auto'))), open = async (save) => { await page.goto(url); await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(400); };
  const s = G.newGame('blue', 7); s.stageSeen = 4; s.relics = Object.keys((await server.ssrLoadModule('/src/data/relics.ts')).RELICS).slice(0, 8); s.items = ['hiya', 'maruta']; s.turn = 5; s.log = [5, 4, 3, 2].flatMap((turn) => [1, 2, 3].map((n) => ({ turn, text: `${turn}の${n}`, important: false })));
  await open(s);
  // the strip of relics and items
  const strip = page.locator('.carried'); if (touch) assert(await strip.count() === 0 && (await page.locator('.band.shut').textContent()) === '82', `${name}: on a phone one small button tells how much there is`);
  if (touch) await page.locator('.band').click(); assert(await strip.count() === 1 && await page.locator('.relicbar .relicon').count() === 6, `${name}: the strip lies open`); await shot('126-strip');
  await page.locator('.band').click(); assert(await page.locator('.modal .relicline').count() === 10 && await page.locator('.modal').evaluate((e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + 20)?.closest('.modal') === e; }), `${name}: a touch on it tells what everything does, in a window above everything else`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); assert(await page.evaluate(() => document.activeElement?.classList.contains('band')), `${name}: the keyboard is back where it was`);
  await btn('家宝と道具の帯をたたむ').click(); await page.reload(); await btn(/^続きから/).click(); await page.waitForTimeout(300); assert(await strip.count() === 0, `${name}: folded away it stays folded`);
  // long pages
  await nav(/^札/); assert(await page.evaluate(() => !!(document.querySelector('.modal .card').compareDocumentPosition(document.querySelector('.relicrow')) & 4)) && await page.locator('.modal .relicline').count() === 0, `${name}: in the deck the cards come first`); await page.locator('.relicrow button').nth(2).click(); assert(await page.locator('.modal .relicline').count() === 1, `${name}: a touched relic tells what it does`); await btn('閉じる').last().click();
  await nav('戦記'); assert(await page.locator('.modal .chapter').count() === 2 && await page.locator('.fold').count() === 2 && !(await page.getByText('3の1').isVisible()) && (await page.locator('.fold summary').first().textContent()).includes('3件'), `${name}: only the last two turns lie open`); await page.locator('.fold summary').first().click(); assert(await page.getByText('3の1').isVisible(), `${name}: an older turn opens at a touch`); await btn('閉じる').last().click();
  await nav('設定'); await btn(/^遊び方/).click(); const topics = await page.locator('.help .fold').count(); assert(await page.locator('.help .fold[open]').count() === 4 && topics > 15, `${name}: of ${topics} subjects four lie open`);
  await page.locator('.help .fold:not([open]) summary').first().click(); assert(await page.locator('.help .fold[open]').count() === 5, `${name}: the others open at a touch`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); assert(await page.evaluate(() => document.activeElement?.textContent.includes('遊び方')), `${name}: after a window in a window the keyboard is at the button that opened it`); await btn('閉じる').last().click();
  await page.locator('.purse-btn').click(); const lands = G.territoriesOf(s, 'blue').length; assert(await page.getByText(`${lands}か所`).count() === 1 && await page.locator('.ledger').first().locator('>div').count() === 1, `${name}: places without an administrator are one line`); await btn('閉じる').last().click();
  // what cannot be done is said, not offered
  const far = Object.keys(TERRITORIES).find((t) => s.owner[t] === 'red' && !G.targetsOf(s, 'blue').includes(t)); await page.locator(`.pin[data-t="${far}"]`).dispatchEvent('click'); assert(await page.locator('.tpanel .whynot').count() === 1 && await page.locator('.tpanel footer .btn').count() === 0 && !(await page.locator('.tpanel').textContent()).includes('±0'), `${name}: a place out of reach says so`); await shot('127-far');
  // the rivals wait while a window waits for the player
  const l = G.newGame('blue', 7); l.stageSeen = 4; G.endPlayerTurn(l); l.items = ['hiya', 'reiseki', 'maruta', 'gunki']; const queue = l.queue.length; await open(l); await page.waitForTimeout(2500); assert(l.phase === 'ai' && queue > 0 && (await saved()).queue.length === queue, `${name}: behind a question the rivals do not move`);
  await page.locator('.overladen .ware').first().click(); await page.locator('.overladen footer .btn').click(); await page.waitForTimeout(2500); assert((await saved()).queue.length < queue || (await saved()).phase !== 'ai', `${name}: once it is answered they go on`);
  // the same campaign in two windows
  const a = G.newGame('blue', 7); a.stageSeen = 4; await open(a); const two = await ctx.newPage(); two.setDefaultTimeout(8000); two.on('pageerror', (e) => errors.push(e.message)); await two.goto(url); await btn(/^続きから/, two).click(); await two.waitForTimeout(300);
  await two.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), (() => { const x = structuredClone(a); x.turn = 6; return G.serialize(x); })()); // the first window hears of it at once, the second wrote it itself
  await page.waitForTimeout(300); assert(await page.getByText('別の窓で進んでいる').count() === 1 && (await page.locator('.broken').textContent()).includes('第6ターン'), `${name}: a window that has fallen behind says so`); await shot('128-elsewhere');
  await btn('読み直して続ける').click(); await page.waitForTimeout(300); assert((await page.locator('.me').textContent()).includes('第6ターン') && (await saved()).turn === 6, `${name}: and goes on from what the other one did`);
  if (await two.locator('.btn.end').count()) await two.locator('.btn.end').dispatchEvent('click'); await two.waitForTimeout(300); assert((await saved()).turn === 6 && await two.getByText('別の窓で進んでいる').count() === 1, `${name}: nothing is written over by the window that is behind`);
  await btn('題字に戻る', two).click(); assert(await btn(/^続きから/, two).count() === 1, `${name}: the way out leads to the title`);
  assert(!errors.length, `${name}: no errors with folded lists and two windows ${errors.join(' | ')}`); await ctx.close();
}
/** What the look of an enemy tells, and what is said of one who leaves. */
async function looks(name, viewport, touch) {
  const G = await server.ssrLoadModule('/src/engine/strategy.ts'), A = await server.ssrLoadModule('/src/engine/ai.ts');
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(e.message));
  const idle = () => page.locator('.res .end:not([disabled]), .modal h2').first().waitFor({ timeout: 30000 });
  const meet = async (band) => {
    const s = G.newGame('red', 5), t = G.targetsOf(s, 'red').find((x) => s.owner[x] === 'neutral' && G.guardOf(s, x)); s.stageSeen = 1;
    for (const w of G.holders(s, t)) delete s.warriors[w.id]; A.spawnBand(s, band, t); A.foundGarrison(s, t);
    await page.goto(url); await page.evaluate((x) => { localStorage.setItem('sengoku.settings', '{"tour":true}'); localStorage.setItem('sengoku.save.auto', x); }, G.serialize(s)); await page.reload(); await page.getByRole('button', { name: /^続きから/ }).click(); await page.waitForTimeout(400);
    await page.locator(`.pin[data-t=${t}]`).dispatchEvent('click'); await page.getByRole('button', { name: /^攻め込む/ }).click(); await page.getByRole('button', { name: /^(出陣する|戦を始める)/ }).click();
  };
  await meet('kappa3'); await page.locator('.banner.sign', { hasText: '皿の水' }).waitFor(); assert(true, `${name}: a battle begins with a line about the look of the enemy`); await idle();
  const wet = await page.locator('.unit.enemy .sprite').first().getAttribute('src'); assert(await page.locator('.unit.dry').count() === 0, `${name}: the dishes are full`);
  await page.locator('.res .end').click(); await page.waitForTimeout(200); await idle();
  assert(await page.locator('.unit.dry').count() === 3 && await page.locator('.unit.enemy .sprite').first().getAttribute('src') !== wet && await page.locator('.unit.ally .hp>span').evaluateAll((l) => l.every((x) => { const [a, b] = x.textContent.split('/'); return a === b; })), `${name}: a turn without a blow is answered with a bow: the dishes are dry, nobody is hurt`);
  await meet('onibi3'); await idle(); assert(await page.locator('.firethread g').count() === 2, `${name}: fire runs between neighbours`);
  const xs = await page.locator('.unit.enemy').evaluateAll((l) => l.map((x) => x.getBoundingClientRect().left)); assert(xs[0] < xs[1] && xs[1] < xs[2], `${name}: and they stand in the order of the chain`);
  await meet('akaoni1'); await idle(); assert(await page.locator('.unit.tall').count() === 2 && await page.evaluate(() => { const h = (q) => document.querySelector(q).getBoundingClientRect().height; return h('.unit.enemy.s1 .sprite') > h('.unit.ally.s1 .sprite') * 1.05; }), `${name}: ogres are taller than people`);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways overflow beside ogres`);
  await meet('oihagi'); await idle(); await page.evaluate(() => { const g = JSON.parse(localStorage.getItem('sengoku.save.auto')); for (const i of [3, 4]) { g.battle.units[i].state = 'down'; g.battle.units[i].hp = 0; } g.battle.units[5].intent = { type: 'move', move: 2, target: 0 }; localStorage.setItem('sengoku.save.auto', JSON.stringify(g)); });
  await page.reload(); await page.getByRole('button', { name: /^続きから/ }).click(); await idle(); assert((await page.locator('.unit.enemy.s2 .intent').getAttribute('title')).includes('戦場から去る'), `${name}: who is about to leave says so`);
  await page.locator('.res .end').click(); await page.locator('.spoils').waitFor({ timeout: 30000 }); assert(/去った敵：1体/.test(await page.locator('.spoils .notes').textContent()) && (await page.locator('.spoils .card').count() === 3 || await page.getByRole('button', { name: '札を見る' }).count() === 1), `${name}: they are not counted as beaten, the cards are there all the same`);
  assert(!errors.length, `${name}: no errors with the looks of enemies ${errors.join(' | ')}`); await ctx.close();
}
try {
  const desk = { width: 1280, height: 800 }, small = { width: 390, height: 664 }, only = (process.env.ONLY ?? '').split(',').filter(Boolean); // ONLY=depths,items runs these parts alone
  await Promise.all([basics, tunes, duties, lords, heavens, people, depths, embers, items, nations, places, run, ends, newcomer, keeping, glance, tidy, looks].filter((f) => !only.length || only.includes(f.name)).flatMap((f) => [f('desktop', desk, false), f('phone', f === places || f === run ? { ...small, height: 844 } : small, true)]));
} catch (e) { console.error(e.message.startsWith('FAILED') ? e.message : e.stack); process.exitCode = 1; }
await browser.close(); await server.close();
