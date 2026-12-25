// Phone screenshots of prepared states. args: out names to take (all when none)
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const want = process.argv.slice(2);
const server = await createServer({ root: '/home/user/sengoku', server: { port: 0 }, logLevel: 'error' }); await server.listen();
const url = server.resolvedUrls.local[0], G = await server.ssrLoadModule('/src/engine/strategy.ts'), Shop = await server.ssrLoadModule('/src/engine/shop.ts');
const browser = await chromium.launch();
const fight = (f, ids, mod) => { const s = G.newGame(f, 7); const t = G.targetsOf(s, f).find((x) => G.guardOf(s, x)); G.startAttack(s, t, G.reserves(s, f).slice(0, 3).map((w) => w.id)); const b = s.battle; b.hand = ids.map((id, i) => ({ uid: 800 + i, id })); mod?.(b, s); return s; };
const Fac = await server.ssrLoadModule('/src/data/factions.ts');
const Rel = await server.ssrLoadModule('/src/data/relics.ts'), SitesD = await server.ssrLoadModule('/src/data/sites.ts');
const made = (f, m) => { const s = G.newGame(f, 7); m(s); return s; }, own = (s, i) => G.reserves(s, s.player)[i];
const res = { fought: true, won: true, kind: 'offense', territory: 'n19', ownerChanged: true, attacker: 'red', exp: [], dead: [], captured: [], lostCaptured: [], eliminated: null, capitalBonus: false, cards: [], cardBlocked: false, relics: [], gold: 0, curses: [] };
const S = {
  title: [null], map: [G.newGame('blue', 7)],
  red: [fight('red', ['nukiuchi', 'naguru_red', 'mamoru_red', 'kijin', 'kabutowari'], (b) => { b.kenki = 5; b.units[4].status.bleed = 6; b.units[3].status.vuln = 2; b.units[3].status.weak = 1; b.units[1].block = 12; })],
  redpeek: [fight('red', ['nukiuchi', 'naguru_red', 'mamoru_red', 'kijin', 'kabutowari'], (b) => { b.kenki = 5; }), async (p) => { await p.locator('.hc').nth(4).tap(); }],
  redally: [fight('red', ['nukiuchi', 'naguru_red', 'ukenagashi', 'kijin', 'kabutowari']), async (p) => { await p.locator('.hc').nth(2).tap(); }],
  yellow: [fight('yellow', ['hishiki', 'tamashibari', 'kyuubi', 'ryouiki', 'mamoru_yellow', 'shoukan', 'mizushiki', 'hitodama', 'naguru_yellow'].filter((x) => x !== 'shoukan'), (b) => { b.shiki = ['fire', 'dark']; b.next.energy = -1; b.units[3].status.doom = 14; })],
  tech: [fight('yellow', ['hishiki', 'tamashibari', 'kyuubi', 'ryouiki', 'mamoru_yellow'], (b) => { b.shiki = ['fire', 'dark']; }), async (p) => { await p.locator('.unit.ally .figure').first().tap(); }],
  blue10: [fight('blue', ['dokukunai', 'shinobiashi', 'genjutsu', 'oogama', 'shuriken', 't_shuriken', 't_shuriken', 'karuwaza', 'youdou', 't_doro'])],
  choice: [fight('blue', ['karuwaza', 'shinobiashi', 'genjutsu', 'oogama', 'shuriken']), async (p) => { await p.locator('.hc').first().tap(); await p.locator('.peek .primary').tap(); await p.waitForTimeout(900); }],
  reward: [(() => { const s = G.newGame('red', 7); Object.assign(s, { phase: 'result', result: { fought: true, won: true, kind: 'offense', territory: 'n19', ownerChanged: true, attacker: 'red', exp: [], dead: [], captured: [], lostCaptured: [], eliminated: null, capitalBonus: false, cards: ['renzan', 'kabutowari', 'kijin', 'bakuchi'].filter((x) => x), cardBlocked: false, relics: [], gold: 0, curses: ['onnen'] } }); return s; })()],
  shop: [(() => { const s = G.newGame('yellow', 7); s.money = 6000; Shop.openShop(s, 'player'); return s; })()],
  deck: [G.newGame('blue', 7), async (p) => { await p.getByRole('button', { name: /^札/ }).tap(); }],
  party: [G.newGame('blue', 7), async (p) => { await p.locator('.pin.target').first().tap(); await p.waitForTimeout(100); }],
  party2: [G.newGame('blue', 7), async (p) => { await p.locator('.pin.target').first().tap(); await p.getByRole('button', { name: '攻め込む' }).tap(); }],
  recruit: [G.newGame('blue', 7), async (p) => { await p.getByRole('button', { name: '募兵' }).last().tap(); }],
  roster: [G.newGame('blue', 7), async (p) => { await p.getByRole('button', { name: /^武将/ }).tap(); }],
  levelup: [made('blue', (s) => { const w = own(s, 0); w.level = 3; w.exp = 0; s.promotions = [{ warriorId: w.id, from: 2, to: 3 }]; })],
  fork: [made('red', (s) => { const w = own(s, 0); w.level = 5; delete w.path; s.promotions = [{ warriorId: w.id, from: 4, to: 5 }]; })],
  won: [made('red', (s) => { const [a, b, c] = [0, 1, 2].map((i) => own(s, i)); a.level = 3; Object.assign(s, { phase: 'result', result: { ...res, exp: [{ warriorId: a.id, gained: 140, levels: 1, level: 3, catchUp: 0 }, { warriorId: b.id, gained: 90, levels: 0, level: 2, catchUp: 20 }, { warriorId: c.id, gained: 90, levels: 1, level: 2, catchUp: 0 }], captured: [G.guardOf(s, 'n19')?.id ?? a.id], cards: ['renzan', 'kabutowari', 'kijin'], gold: 200 } }); s.promotions = [{ warriorId: c.id, from: 1, to: 2 }]; })],
  capital: [made('red', (s) => Object.assign(s, { phase: 'result', result: { ...res, eliminated: 'blue', capitalBonus: true, cards: ['renzan', 'kabutowari', 'kijin'], relics: Object.values(Rel.RELICS).filter((r) => r.rarity === 'treasure').slice(0, 3).map((r) => r.id) } }))],
  lost: [made('red', (s) => { const [a, b, c] = [0, 1, 2].map((i) => own(s, i)); b.hp = 6; Object.assign(s, { phase: 'result', result: { ...res, won: false, ownerChanged: false, exp: [a, b].map((w) => ({ warriorId: w.id, gained: 40, levels: 0, level: w.level, catchUp: 0 })), dead: [c.id], captured: [] } }); })],
  defense: [made('blue', (s) => { s.phase = 'defenseSelect'; const t = Object.keys(s.owner).find((x) => s.owner[x] === 'blue' && G.guardOf(s, x)); s.pending = { attacker: 'red', territory: t, party: G.roster(s, 'red').slice(0, 3).map((w) => w.id) }; })],
  bossparty: [made('blue', (s) => { s.phase = 'bossSelect'; s.eliminated = ['red', 'yellow']; })],
  boss: [made('blue', (s) => { s.phase = 'bossSelect'; s.eliminated = ['red', 'yellow']; s.conqueredCapitals = ['red', 'yellow']; G.startBoss(s, G.roster(s, 'blue').slice(0, 3).map((w) => w.id)); })],
  visit: [made('blue', (s) => { const t = Object.keys(SitesD.SITES).find((x) => s.owner[x] === 'blue') ?? 'n03'; s.owner[t] = 'blue'; s.sites.done.push(t); s.attacked = true; s.money = 800; s.event = { site: t, node: 'start', stage: 'choose', text: '', notes: [], todo: [], cards: [] }; s.phase = 'event'; })],
  victory: [made('blue', (s) => { Object.assign(s, { phase: 'result', turn: 41, result: { ...res, kind: 'boss', territory: null, ownerChanged: false } }); }), async (p) => { await p.locator('.modal footer .btn').last().tap(); await p.waitForTimeout(300); }],
  gameover: [made('blue', (s) => { const c = Object.keys(s.owner).find((t) => t === Fac.FACTIONS.blue.capital); s.owner[c] = 'red'; Object.assign(s, { phase: 'result', turn: 12, result: { ...res, won: false, kind: 'defense', territory: c } }); }), async (p) => { await p.locator('.modal footer .btn').last().tap(); await p.waitForTimeout(300); }],
  settings: [G.newGame('blue', 7), async (p) => { await p.getByRole('button', { name: '設定' }).tap(); }],
  help: [null, async (p) => { await p.getByRole('button', { name: '遊び方' }).tap(); }],
  realm: [G.newGame('blue', 7), async (p) => { await p.locator('.purse-btn').tap(); }],
  chronicle: [G.newGame('blue', 7), async (p) => { await p.getByRole('button', { name: '戦記' }).tap(); }],
  detail: [made('blue', (s) => { const w = own(s, 0); w.level = 5; delete w.path; w.hp = 20; }), async (p) => { await p.getByRole('button', { name: /^武将/ }).tap(); await p.waitForTimeout(200); await p.locator('.wrow').nth(1).tap(); }],
  unitinfo: [fight('red', ['nukiuchi', 'naguru_red', 'mamoru_red', 'kijin', 'kabutowari']), async (p) => { await p.locator('.unit.enemy .figure').first().tap(); }],
  effects: [fight('red', ['nukiuchi', 'naguru_red', 'mamoru_red', 'kijin', 'kabutowari']), async (p) => { await p.getByRole('button', { name: /効果/ }).tap(); }],
  piles: [fight('red', ['nukiuchi', 'naguru_red', 'mamoru_red', 'kijin', 'kabutowari']), async (p) => { await p.locator('.pilebtn').first().tap(); }],
  shopbuy: [(() => { const s = G.newGame('yellow', 7); s.money = 6000; Shop.openShop(s, 'player'); return s; })(), async (p) => { await p.locator('.ware').nth(1).tap(); await p.locator('.modal>.body').evaluate((e) => e.scrollTo(0, 9999)); }],
  codex: [null, async (p) => { await p.getByRole('button', { name: '図鑑' }).tap(); }],
};
const jobs = Object.entries(S).filter(([k]) => !want.length || want.some((w) => w === k)).flatMap(([k, [save, go]]) => (process.env.SIZES ?? '390x664').split(' ').map((z) => async () => {
  const [width, height] = z.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 1000, deviceScaleFactor: 1, reducedMotion: 'reduce' }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(k, z, e.message)); page.setDefaultTimeout(9000);
  try {
    await page.goto(url);
    if (save) { await page.evaluate((t) => localStorage.setItem('sengoku.save.auto', t), G.serialize(save)); await page.reload(); await page.getByRole('button', { name: /^続きから/ }).tap(); }
    await page.waitForTimeout(500); if (go) await go(page); await page.waitForTimeout(250);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) console.log(k, z, 'wider than the screen', await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 6).map((e) => e.tagName + '.' + (e.className.baseVal ?? e.className)).join(' ')));
  } catch (e) { console.log(k, z, e.message.split('\n')[0]); }
  await page.screenshot({ path: `/tmp/claude-0/s/899636540422/scratchpad/shots/look-${k}-${z}.png` }); await ctx.close();
}));
await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close(); await server.close();
