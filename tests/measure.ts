/** Balance measurements: `npx vite-node tests/measure.ts foes|sites|cards|decks [red|blue|yellow]`, N=battles per row. Prints win rate and the party's remaining HP. */
import { CARDS, FREE_POOL, poolOf, SCHOOL_OF, startingDeck } from '../src/data/cards';
import { capitalParams } from '../src/data/config';
import { ENCOUNTERS, RETINUE } from '../src/data/encounters';
import { SITE_EVENTS } from '../src/data/sites';
import { MAJORS } from '../src/data/factions';
import { BOSS_PARTY } from '../src/data/warriors';
import { createBattle, type UnitSeed } from '../src/engine/battle';
import type { MajorId } from '../src/engine/types';
import { botBattle } from './bot';

const seed = (defId: string, level: number): UnitSeed => ({ warriorId: null, defId, level });
// The same parties for every nation, so that the cards are compared and not the generals.
const PARTIES = [['kaidou', 'isogai', 'shigure'], ['enjou', 'gondou', 'akane'], ['kinjou', 'raizan', 'kohaku']];
const nationOf = (deck: string[]): MajorId => MAJORS.find((f) => deck.some((id) => CARDS[id].school === SCHOOL_OF[f])) ?? 'red';
export function trial(deck: string[], foes: string[], level: number, foeLevel: number, n: number, capitals = 0, kind: 'offense' | 'boss' = 'offense', land = {}, favour?: string) {
  const f = nationOf(deck);
  let wins = 0, hp = 0, turns = 0, plays = 0;
  for (let i = 0; i < n; i++) {
    const rng = { rng: i * 7717 + 13 };
    const { battle: b } = createBattle({ kind, attacker: 'blue', defender: kind === 'boss' ? 'heaven' : 'neutral', territory: null, terrain: 'plain', deck, params: capitalParams(capitals), school: SCHOOL_OF[f], purse: 5000, allies: PARTIES[i % 3].map((d) => seed(d, level)), enemies: foes.map((d) => seed(d, foeLevel)), land: { ally: land, enemy: {} } }, rng);
    plays += botBattle(b, rng, 60, favour).get(favour ?? '') ?? 0;
    wins += Number(b.phase === 'won'); turns += b.turn;
    const us = b.units.filter((u) => u.side === 'ally');
    hp += us.reduce((s, u) => s + (u.state === 'up' ? u.hp / u.maxHp : 0), 0) / 3;
  }
  return { win: Math.round((100 * wins) / n), hp: Math.round((100 * hp) / n), turns: (turns / n).toFixed(1), plays: plays / n };
}
const MID: Record<MajorId, string[]> = {
  red: [...startingDeck('red').slice(2), 'renzan', 'nagiharai', 'senaka', 'seigan', 'kabutowari', 'togi'],
  blue: [...startingDeck('blue').slice(2), 'dokuya', 'shuriken', 'idaten', 'kagenui', 'happou', 'karuwaza'],
  yellow: [...startingDeck('yellow').slice(2), 'mizushiki', 'juso', 'ofuda', 'yakubarai', 'hitodama', 'shakyou'],
};
const row = (k: string, r: ReturnType<typeof trial>) => console.log(k.padEnd(14), 'win', String(r.win).padStart(3), 'hp', String(r.hp).padStart(3), 'turns', r.turns);
const [mode, who] = process.argv.slice(2).filter((x) => !x.endsWith('measure.ts')); // e.g. cards red
const nations = MAJORS.filter((f) => !who || f === who);
const deck = (f: MajorId, ...ids: string[]) => [`naguru_${f}`, `mamoru_${f}`, `mamoru_${f}`, ...startingDeck(f).slice(9), ...ids];
/** What decks built around one idea look like after a dozen rewards. */
export const DECKS: Record<MajorId, Record<string, string[]>> = {
  red: {
    初期: startingDeck('red'), 連撃: deck('red', 'inazuma', 'inazuma', 'renzan', 'nidan', 'fumikomi', 'rengeki', 'setsugekka', 'tsubame', 'musou', 'zanshin', 'ranbu', 'hayawaza'),
    剣気: deck('red', 'togi', 'togi', 'tachikaze', 'seigan', 'kiai', 'kijin', 'kijinran', 'kenki', 'meikyou', 'renzan', 'nidan', 'zatsunen'),
    裂傷: deck('red', 'kirisaki', 'kirisaki', 'keppuu', 'renzan', 'eguri', 'ranbu', 'kaerichi', 'chikemuri', 'kizuhiraki', 'nidan', 'samidare', 'senaka'),
    反撃: deck('red', 'kaeshidou', 'kaeshidou', 'suigetsu', 'suigetsu', 'bushidou', 'niou', 'senaka', 'gonosen', 'gonosen', 'tsubazeri', 'chidome', 'bukiotoshi'),
    捨身: deck('red', 'sutemi', 'sutemi', 'chigiri', 'chishio', 'shura', 'haisui', 'shichuu', 'gyakujou', 'iji', 'chisui', 'gonosen', 'chidome'),
    大技: deck('red', 'kabutowari', 'kabutowari', 'kenbu', 'oowaza', 'shingan', 'daijoudan', 'nitou', 'shukyuu', 'chigiri', 'senaka', 'niou', 'gunshin'),
  },
  blue: {
    初期: startingDeck('blue'), 毒: deck('blue', 'dokuya', 'dokuya', 'dokudama', 'fukibari', 'dokugiri', 'dokuen', 'kodoku', 'dokubaze', 'shikomibari', 'enton', 'idaten', 'densen'),
    手裏剣: deck('blue', 'shuriken', 'shuriken', 'anki', 'tezuma', 'tezuma', 'mujin', 'shikomibari', 'dokunuri', 'kagemodoshi', 'migawari', 'kunoichi', 'minokonashi'),
    回避: deck('blue', 'kawarimi', 'kawarimi', 'kasumi', 'mikiri', 'yamiuchi', 'yamiuchi', 'youdou', 'oborozuki', 'suiton', 'kagenui', 'happou', 'idaten'),
    罠: deck('blue', 'makibishi', 'makibishi', 'otoshiana', 'otoshiana', 'wanashi', 'shikakenaoshi', 'shinobigaeshi', 'genjutsu', 'yamiyo', 'suiton', 'enton', 'idaten'),
    捨て札: deck('blue', 'karuwaza', 'karuwaza', 'nagesute', 'kakushiba', 'kakushiba', 'kakuremino', 'nagareya', 'sutebachi', 'kageboushi', 'senbon', 'enton', 'hayagawari'),
    分身: deck('blue', 'bunshin', 'tajuu', 'oogama', 'katon', 'dokudama', 'dokugiri', 'suki', 'kyuusho', 'kyuusho', 'kyuushomikiri', 'ansatsu', 'enton'),
  },
  yellow: {
    初期: startingDeck('yellow'), 式神: deck('yellow', 'hishiki', 'mizushiki', 'kazeshiki', 'yamishiki', 'callonis', 'onmyou', 'shikizeme', 'shikigaeshi', 'juunishin', 'taizan', 'kyuubi', 'zashiki').map((x) => (x === 'callonis' ? 'shouki' : x)),
    死相: deck('yellow', 'juso', 'juso', 'ofuda', 'hitodama', 'ushi', 'ushimitsu', 'hyakki', 'noroi', 'sasayaki', 'tamashizume', 'jusatsu', 'kekkai'),
    霊力: deck('yellow', 'reidan', 'reidan', 'kitsunebi', 'ryouiki', 'reimyaku', 'meisou', 'misogi', 'reifu', 'ryumyaku', 'gofuuheki', 'mangan', 'reiheki'),
    放棄: deck('yellow', 'yakubarai', 'yakubarai', 'kuyou', 'hyaku', 'hyaku', 'goma', 'kashou', 'joubutsu', 'gomadaki', 'kekkai', 'reifu', 'hitogata'),
    厄: deck('yellow', 'akuryou', 'akuryou', 'yakugaeshi', 'yakugaeshi', 'yakujin', 'yakubarai', 'hoshiura', 'shakyou', 'kekkai', 'hitodama', 'onnen', 'zashiki'),
    固有技: deck('yellow', 'kamioroshi', 'kamioroshi', 'miko', 'ishin', 'ryumyaku', 'meisou', 'amagoi', 'zashiki', 'shakyou', 'hitodama', 'kekkai', 'kamigakari'),
  },
};
const N = Number(process.env.N ?? 30);
if (mode === 'foes') for (const f of nations) {
  for (const e of ENCOUNTERS) row(`${f[0]} ${e.tier} ${e.id}`, trial(e.tier === 1 ? startingDeck(f) : MID[f], e.foes, e.tier * 2, e.tier * 2 - 1, N));
  for (const [id, two] of Object.entries(RETINUE)) row(`${f[0]} N ${id}`, trial(MID[f], [id, ...two], 4, 3, N));
  row(`${f[0]} boss`, trial(DECKS[f][Object.keys(DECKS[f])[1]], BOSS_PARTY, 13, 12, N, 2, 'boss'));
}
if (mode === 'sites') for (const f of nations) { // fights inside stories, met by an even party in the middle of a campaign
  for (const e of SITE_EVENTS) for (const x of Object.values(e.nodes).flatMap((n) => n.options.flatMap((o) => o.outcomes.flatMap((q) => q.fx)))) if (x.t === 'fight') row(`${f[0]} ${e.site}`, trial(MID[f], x.foes, 5, 4 + x.tier, N));
}
if (mode === 'cards') for (const f of nations) {
  const foes = [['nobushi', 'nobushi', 'ashigaru'], ['taikouchi', 'teppoushu', 'tatemochi'], ['wanyudo', 'onibi', 'kooni']];
  // Each card replaces two plain blows. `plays` per battle is printed because a card that is never played measures nothing.
  const blow = `naguru_${f}`, rest = [...MID[f]];
  for (let i = 0; i < 2; i++) rest.splice(rest.indexOf(blow), 1);
  const run = (id: string) => { const r = foes.map((x) => trial([...rest, id, id], x, 4, 5, N, 0, 'offense', {}, id)); return { hp: r.reduce((n, x) => n + x.hp, 0) / 3, plays: r.reduce((n, x) => n + x.plays, 0) / 3 }; };
  const base = run(blow);
  console.log(f, 'base 殴る', base.hp.toFixed(1), 'plays', base.plays.toFixed(1));
  const out = [...poolOf(SCHOOL_OF[f]), ...(f === 'red' ? FREE_POOL : [])].filter((c) => !process.env.ONLY || process.env.ONLY.split(',').includes(c.id)).map((c) => ({ c, ...run(c.id) })).sort((a, b) => b.hp - a.hp);
  for (const { c, hp, plays } of out) console.log((hp - base.hp).toFixed(1).padStart(6), 'x' + plays.toFixed(1), c.rarity.slice(0, 4), c.school, c.name);
}
if (mode === 'decks') {
  const foes: Array<[string, string[]]> = [['数', ['nobushi', 'nobushi', 'ashigaru']], ['精鋭', ['taikouchi', 'teppoushu', 'tatemochi']], ['壁', ['nurikabe', 'shinigami', 'gaikotsu']], ['大物', ['ushioni', 'umibouzu', 'kogappa']], ['火', ['wanyudo', 'onmyoji', 'wanyudo']]];
  for (const f of nations) for (const [k, d] of Object.entries(DECKS[f])) {
    if (d.some((id) => !CARDS[id])) throw new Error(k + d.filter((id) => !CARDS[id]));
    const r = foes.map(([n, x]) => ({ n, ...trial(d, x, 6, 6, N) }));
    console.log(f[0], k.padEnd(8, '　'), 'avg', Math.round(r.reduce((n, x) => n + x.hp, 0) / 5), r.map((x) => `${x.n} ${String(x.win).padStart(3)}%/${String(x.hp).padStart(3)} ${x.turns}`).join('  '));
  }
}
