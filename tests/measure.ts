/** Balance measurements: `npx vite-node tests/measure.ts foes|sites|cards|decks`. Prints win rate and the party's remaining HP. */
import { CARDS, POOL, STARTING_DECK } from '../src/data/cards';
import { capitalParams } from '../src/data/config';
import { ENCOUNTERS, RETINUE } from '../src/data/encounters';
import { SITE_EVENTS } from '../src/data/sites';
import { BOSS_PARTY } from '../src/data/warriors';
import { createBattle, type UnitSeed } from '../src/engine/battle';
import { botBattle } from './bot';

const seed = (defId: string, level: number): UnitSeed => ({ warriorId: null, defId, level });
const PARTIES = [['kaidou', 'isogai', 'shigure'], ['enjou', 'gondou', 'akane'], ['kinjou', 'raizan', 'kohaku']];
export function trial(deck: string[], foes: string[], level: number, foeLevel: number, n: number, capitals = 0, kind: 'offense' | 'boss' = 'offense', land = {}, favour?: string) {
  let wins = 0, hp = 0, turns = 0, plays = 0;
  for (let i = 0; i < n; i++) {
    const rng = { rng: i * 7717 + 13 };
    const { battle: b } = createBattle({ kind, attacker: 'blue', defender: kind === 'boss' ? 'heaven' : 'neutral', territory: null, terrain: 'plain', deck, params: capitalParams(capitals), allies: PARTIES[i % 3].map((d) => seed(d, level)), enemies: foes.map((d) => seed(d, foeLevel)), land: { ally: land, enemy: {} } }, rng);
    plays += botBattle(b, rng, 60, favour).get(favour ?? '') ?? 0;
    wins += Number(b.phase === 'won'); turns += b.turn;
    const us = b.units.filter((u) => u.side === 'ally');
    hp += us.reduce((s, u) => s + (u.state === 'up' ? u.hp / u.maxHp : 0), 0) / 3;
  }
  return { win: Math.round((100 * wins) / n), hp: Math.round((100 * hp) / n), turns: (turns / n).toFixed(1), plays: plays / n };
}
const MID = [...STARTING_DECK.slice(2), 'renzan', 'oodate', 'gunryaku', 'kabutowari', 'dokuya', 'nagiharai'];
const row = (k: string, r: ReturnType<typeof trial>) => console.log(k.padEnd(14), 'win', String(r.win).padStart(3), 'hp', String(r.hp).padStart(3), 'turns', r.turns);
const mode = process.argv.at(-1);
if (mode === 'foes') {
  for (const e of ENCOUNTERS) row(`${e.tier} ${e.id}`, trial(e.tier === 1 ? STARTING_DECK : MID, e.foes, e.tier * 2, e.tier * 2 - 1, 45));
  for (const [id, two] of Object.entries(RETINUE)) row(`N ${id}`, trial(MID, [id, ...two], 4, 3, 45));
  row('boss', trial([...MID, 'kenbu', 'ranbu', 'tetsuheki', 'senken'], BOSS_PARTY, 13, 12, 45, 2, 'boss'));
}
if (mode === 'sites') { // fights inside stories, met by an even party in the middle of a campaign
  for (const e of SITE_EVENTS) for (const x of Object.values(e.nodes).flatMap((n) => n.options.flatMap((o) => o.outcomes.flatMap((q) => q.fx)))) if (x.t === 'fight') row(e.site, trial(MID, x.foes, 5, 4 + x.tier, 45));
}
if (mode === 'cards') {
  const foes = [['nobushi', 'nobushi', 'ashigaru'], ['taikouchi', 'teppoushu', 'tatemochi'], ['wanyudo', 'onibi', 'kooni']];
  // Each card replaces two plain blows. `plays` per battle is printed because a card that is never played measures nothing.
  const REST = [...MID]; REST.splice(REST.indexOf('naguru'), 1); REST.splice(REST.indexOf('naguru'), 1);
  const run = (id: string) => { const r = foes.map((f) => trial([...REST, id, id], f, 4, 5, 60, 0, 'offense', {}, id)); return { hp: r.reduce((n, x) => n + x.hp, 0) / 3, plays: r.reduce((n, x) => n + x.plays, 0) / 3 }; };
  const base = run('naguru');
  console.log('base 殴る', base.hp.toFixed(1), 'plays', base.plays.toFixed(1));
  const out = POOL.map((c) => ({ c, ...run(c.id) })).sort((a, b) => b.hp - a.hp);
  for (const { c, hp, plays } of out) console.log((hp - base.hp).toFixed(1).padStart(6), 'x' + plays.toFixed(1), c.rarity.slice(0, 4), c.school.slice(0, 5), c.name);
}
export const DECKS: Record<string, string[]> = {
  starter: STARTING_DECK,
  連撃: ['naguru', 'naguru', 'mamoru', 'mamoru', 'jingamae', 'inazuma', 'inazuma', 'renzan', 'renzan', 'rengeki', 'setsugekka', 'tsubame', 'gunryaku', 'hayauma', 'kiai', 'drawattack'],
  裂傷: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'kirisaki', 'kirisaki', 'keppuu', 'renzan', 'renzan', 'ranbu', 'kaerichi', 'eguri', 'teppou', 'gunryaku', 'drawattack', 'oodate'],
  毒: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'dokuya', 'dokuya', 'fukiya', 'dokugiri', 'dokuen', 'kodoku', 'dokubaze', 'mushibami', 'oodate', 'kawarimi', 'gunryaku', 'ikaku'],
  手裏剣: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'shuriken', 'shuriken', 'anki', 'inazuma', 'inazuma', 'rengeki', 'setsugekka', 'migawari', 'hayauma', 'kagemodoshi', 'gunryaku', 'kiai'],
  死相: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'juso', 'juso', 'ushi', 'ushi', 'hyakki', 'noroi', 'sasayaki', 'oodate', 'tetsuheki', 'gunryaku', 'kawarimi', 'reifu'],
  放棄: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'goma', 'kashou', 'hyaku', 'hyaku', 'houroku', 'houroku', 'kyuuhou', 'kemuri', 'reifu', 'shuriken', 'chigiri', 'saiki'],
  霊力: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'drawattack', 'ryouiki', 'kitsunebi', 'hyakki', 'reimyaku', 'meisou', 'reifu', 'misogi', 'ryumyaku', 'kotodama', 'gunryaku', 'oodate'],
  防壁: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'oodate', 'oodate', 'tetsuheki', 'tatezuki', 'tatezuki', 'ishigaki', 'roujou', 'hazama', 'shingari', 'gunryaku', 'sakamogi', 'nanori'],
  大技: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'kabutowari', 'kenbu', 'teppou', 'kunikuzushi', 'oowaza', 'gunshin', 'kiai', 'chigiri', 'shingan', 'gunryaku', 'oodate', 'hiya'],
  固有技: ['naguru', 'mamoru', 'mamoru', 'jingamae', 'sae', 'ishin', 'ryumyaku', 'meisou', 'reifu', 'misogi', 'nagiharai', 'kabutowari', 'gunryaku', 'oodate', 'toki', 'hiya'],
};
if (mode === 'decks') {
  const foes: Array<[string, string[]]> = [['数', ['nobushi', 'nobushi', 'ashigaru']], ['精鋭', ['taikouchi', 'teppoushu', 'tatemochi']], ['壁', ['nurikabe', 'shinigami', 'gaikotsu']], ['大物', ['ushioni', 'umibouzu', 'kogappa']], ['火', ['wanyudo', 'onmyoji', 'wanyudo']]];
  for (const [k, d] of Object.entries(DECKS)) {
    if (d.some((id) => !CARDS[id])) throw new Error(k);
    const r = foes.map(([n, f]) => ({ n, ...trial(d, f, 6, 6, 60) }));
    console.log(k.padEnd(8, '　'), r.map((x) => `${x.n} ${String(x.win).padStart(3)}%/${String(x.hp).padStart(3)} ${x.turns}`).join('  '));
  }
}
