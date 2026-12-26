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

  assert(await page.locator('.idlers button').count() === 3 && (await page.locator('.idlehead').textContent()).includes('待機3'), `${name}: the map shows who is free`);
  if (touch) await roam();
  // assignment: those who guard a place beside the target can still march, but nobody is offered twice
  await btn(/^蒼嶺城/).click();
  await btn('守将を替える').click();
  await page.locator('.wrow', { hasText: '時雨' }).click();
  assert(await page.locator('.tpanel .guard p>b').textContent() === '時雨', `${name}: assigned warrior guards the capital`);
  await btn(/^橋詰/).click();
  await shot('3-territory');
  await btn('攻め込む').click();
  const names = await page.locator('.modal .wrow .l1 b').allTextContents(), guard = page.locator('.modal .wrow:has(.d-post)');
  assert(new Set(names).size === names.length && !names.includes('時雨') && await guard.count() === 1 && (await guard.textContent()).includes('松風'), `${name}: the guard beside the target is offered once, marked as stationed; the one further back is not`);
  assert(!await page.locator('.leaving').count(), `${name}: those who are free are proposed first`);
  await page.locator('.sorter select').selectOption('hp');
  const hps = (await page.locator('.modal .wrow .whp b').allTextContents()).map((x) => parseInt(x)); assert(hps.every((x, i) => !i || hps[i - 1] >= x), `${name}: the list can be sorted by HP (${hps})`);
  await page.locator('.shows button', { hasText: '守備' }).click(); assert(await page.locator('.modal .wrow').count() === await page.locator('.modal .wrow .d-post').count(), `${name}: the list can be narrowed to those stationed`); await page.locator('.shows button', { hasText: '全員' }).click();
  await page.locator('.modal .wrow.on').first().click(); await guard.click();
  assert(await page.locator('.leaving').count() === 1, `${name}: choosing a guard tells which post they leave`);
  await noOverflow('party'); await shot('4-party');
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
    const seen = await page.evaluate(() => { const c = document.querySelector('.pin.on').getBoundingClientRect(), p = document.querySelector('.tpanel').getBoundingClientRect(); return p.width < innerWidth * 0.8 || c.bottom <= p.top + 8; });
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
  assert(await page.locator('.medal .whp').count() === 1, `${name}: a wounded guard shows it on the map`);
  await btn(/^武将/).click(); await page.locator('.wrow', { hasText: '磯貝' }).click();
  assert((await page.locator('.hpline').textContent()).includes('12/82'), `${name}: the roster shows the current HP`);
  await wide('roster'); await shot('21-wounded'); await btn('閉じる').last().click();
  await page.locator('.pin.target').first().click(); await btn('攻め込む').click();
  assert(await page.locator('.modal .bad', { hasText: '磯貝' }).count() === 1, `${name}: the party screen warns about deep wounds`);
  await wide('party'); await shot('22-party'); await btn('戦を始める').click();
  await page.locator('.unit.ally').first().waitFor();
  assert(/12\/\d+/.test(await page.locator('.unit.ally', { hasText: '磯貝' }).textContent()), `${name}: the battle starts with the wounds`);
  const t = G.newGame('blue', 7); // a conquered capital: three treasures and three cards
  Object.assign(t, { phase: 'result', result: { fought: true, won: true, kind: 'offense', territory: 'kinrei', ownerChanged: true, attacker: 'blue', exp: [], dead: [], captured: [], lostCaptured: [], eliminated: 'yellow', capitalBonus: true, returned: [], vacated: ['aomine'], cards: ['tezuma', 'dokuya', 'bunshin', 'houroku'], curses: ['onnen'], cardBlocked: false, relics: G.TREASURES.slice(0, 3), gold: 120 } });
  await open(t); await wide('spoils'); await page.locator('.treasures .ware').nth(1).click(); await page.locator('.pick').first().click(); await shot('27-treasure');
  await btn('札と宝を得る').click(); if (await btn('店を出る').count()) await btn('店を出る').click();
  assert(await page.locator('.relicbar .relicon').count() === 1, `${name}: the chosen treasure is kept`);
  await open(m);
  await wide('shop'); await shot('16-shop');
  await btn('募兵').last().click(); assert(await page.locator('.over .modal').count() === 1, `${name}: recruiting opens in the shop`); await page.locator('.over footer .btn').first().click();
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
  assert(await page.locator('.over .wrow', { hasText: '青ノ国の武士' }).count() === 1 && await page.locator('.over .wrow', { hasText: /赤ノ国|黄ノ国/ }).count() === 0, `${name}: only people of the own nation or of none answer the call`);
  const row = page.locator('.over .wrow', { hasText: '町人' });
  await row.click(); await btn(/^町人を雇う/).click();
  assert((await row.textContent()).includes('雇用中') && await page.locator('.over footer .btn.gold').isDisabled(), `${name}: the same person cannot be hired twice`);
  await page.locator('.over .wrow', { hasText: '野武士' }).click();
  await shot('20-hired');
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
  page.setDefaultTimeout(8000);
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

  const l = G.newGame('red', 7); Object.assign(l, { progress: 20, turn: 18, stageSeen: 3 }); l.owner[TERRITORIES.tengen.adjacent[0]] = 'red';
  G.startAttack(l, 'tengen', G.reserves(l, 'red').slice(0, 3).map((w) => w.id));
  const b = l.battle; hand(b, ['nukiuchi', 'naguru_red', 'mamoru_red']); b.kenki = 400;
  for (const u of b.units) if (u.side === 'enemy' && !u.leader) { u.hp = 0; u.state = 'down'; u.intent = null; }
  await open(l);
  const lord = page.locator('.unit.enemy', { hasText: '玄堂' });
  assert(await lord.locator('.hp q').count() === 1, `${name}: the point at which a lord changes is marked on his HP`);
  await hit(lord.locator('.figure')); assert((await page.locator('.tip.form').textContent()).includes('三段の備え'), `${name}: his details tell what comes`); await btn('閉じる').last().click();
  await play('naguru_red', '玄堂');
  const hp = (await lord.locator('.hp>span').textContent()).split('/').map(Number);
  assert(hp[0] === Math.ceil(hp[1] * 0.75), `${name}: no blow, however heavy, skips the change (${hp.join('/')})`);
  assert(await page.locator('.unit.enemy.up', { hasText: '砲手' }).count() === 2, `${name}: his gunners take the places of the fallen`); await wide('the battle with a lord'); await shot('33-lord');
  await hit(lord.locator('.figure')); assert((await page.locator('.foeinfo').textContent()).includes('一斉射'), `${name}: he now fights in the new form`);
  assert(!errors.length, `${name}: no runtime errors with guns, stages and lords ${errors.join(' | ')}`);
  await ctx.close();
}
try {
  await Promise.all([nations('desktop', { width: 1280, height: 800 }, false), nations('phone', { width: 390, height: 664 }, true), places('desktop', { width: 1280, height: 800 }, false), places('phone', { width: 390, height: 844 }, true), run('desktop', { width: 1280, height: 800 }, false), run('phone', { width: 390, height: 844 }, true)]);
} catch (e) { console.error(e.message); process.exitCode = 1; }
await browser.close(); await server.close();
