/** Balance measurements: `npx vite-node tests/measure.ts foes|sites|cards|items|decks|lords [red|blue|yellow|black]`, N=battles per row. Prints win rate and the party's remaining HP. */
import { CARDS, FREE_POOL, poolOf, SCHOOL_OF, startingDeck } from '../src/data/cards';
import { capitalParams } from '../src/data/config';
import { ENCOUNTERS, RETINUE } from '../src/data/encounters';
import { itemsFor } from '../src/data/items';
import { SITE_EVENTS } from '../src/data/sites';
import { MAJORS } from '../src/data/factions';
import { ARRIVALS, EDGE, LEVEL_EVERY, MUSTER, STAGES } from '../src/data/campaign';
import { maxLevel } from '../src/data/growth';
import { BOSS_PARTY, WARRIORS } from '../src/data/warriors';
import { createBattle, type UnitSeed } from '../src/engine/battle';
import type { MajorId } from '../src/engine/types';
import { botBattle } from './bot';

const seed = (defId: string, level: number): UnitSeed => ({ warriorId: null, defId, level });
// The same parties for every nation, so that the cards are compared and not the generals.
const PARTIES = [['kaidou', 'isogai', 'shigure'], ['enjou', 'gondou', 'akane'], ['kinjou', 'raizan', 'kohaku']];
const nationOf = (deck: string[]): MajorId => MAJORS.find((f) => deck.some((id) => CARDS[id].school === SCHOOL_OF[f])) ?? 'red';
export function trial(deck: string[], foes: string[], level: number, foeLevel: number, n: number, capitals: MajorId[] = [], kind: 'offense' | 'boss' = 'offense', land = {}, favour?: string, items: string[] = []) {
  const f = nationOf(deck);
  let wins = 0, hp = 0, turns = 0, plays = 0;
  for (let i = 0; i < n; i++) {
    const rng = { rng: i * 7717 + 13 };
    const { battle: b } = createBattle({ kind, attacker: 'blue', defender: kind === 'boss' ? 'heaven' : 'neutral', territory: null, terrain: 'plain', deck, params: capitalParams(capitals), school: SCHOOL_OF[f], purse: 5000, allies: PARTIES[i % 3].map((d) => seed(d, level)), enemies: foes.map((d) => seed(d, foeLevel)), items, land: { ally: land, enemy: {} } }, rng);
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
  black: [...startingDeck('black').slice(2), 'hayagou', 'sandan', 'chirashi', 'sazama', 'kizutsu', 'nukidama'],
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
  black: {
    初期: startingDeck('black'), 連射: deck('black', 'hayagou', 'tamagome', 'nirenju', 'sandan', 'tsurube', 'tsurube', 'hayagomegamae', 'sandangamae', 'choudan', 'souja', 'sazama', 'hiden'),
    狙撃: deck('black', 'nukidama', 'nukidama', 'sogeki', 'sogeki', 'yoroikudaki', 'senri', 'shikin', 'hayagou', 'joumon', 'hikiuchi', 'monomi', 'tekkou'),
    大筒: deck('black', 'kizutsu', 'kizutsu', 'oodutsu', 'oodutsu', 'kyuuhou_g', 'houdai', 'tenka', 'shinan', 'issei', 'houretsu', 'sazama', 'dorui'),
    爆発: deck('black', 'hourokuhiya', 'hourokuhiya', 'ishibiya', 'houroku', 'houroku', 'hidaru', 'hazeru', 'kayakuko', 'karyuu', 'hayagou', 'tamagome', 'shouen'),
    火薬: deck('black', 'kayakudutsu', 'kayakudutsu', 'chougou', 'bugyou', 'dorui', 'shikin', 'kakaezutsu', 'rakujou', 'tameshi', 'hayagou', 'tamagome', 'gouten'),
    守り: deck('black', 'taketabajin', 'tamabako', 'tamabako', 'sazama', 'sazama', 'hayagou', 'tamahiroi', 'tatenarabi', 'niramizutsu', 'niramizutsu', 'issaisouten', 'yamagatana'),
  },
};
const N = Number(process.env.N ?? 30);
if (mode === 'foes') for (const f of nations) {
  for (const e of ENCOUNTERS) row(`${f[0]} ${e.tier} ${e.id}`, trial(e.tier === 1 ? startingDeck(f) : e.tier < 4 ? MID[f] : DECKS[f][Object.keys(DECKS[f])[1]], e.foes, e.tier * 2, e.tier * 2 - 1, N, MAJORS.filter((x) => x !== f).slice(0, Math.max(0, e.tier - 2))));
  for (const [id, two] of Object.entries(RETINUE)) row(`${f[0]} N ${id}`, trial(MID[f], [id, ...two], 4, 3, N));
  row(`${f[0]} boss`, trial(DECKS[f][Object.keys(DECKS[f])[1]], BOSS_PARTY, 13, 12, N, MAJORS.filter((x) => x !== f), 'boss'));
}
if (mode === 'sites') for (const f of nations) { // fights inside stories, met by an even party in the middle of a campaign
  for (const e of SITE_EVENTS) for (const x of Object.values(e.nodes).flatMap((n) => n.options.flatMap((o) => o.outcomes.flatMap((q) => q.fx)))) if (x.t === 'fight') row(`${f[0]} ${e.site}`, trial(MID[f], x.foes, 5, 4 + x.tier, N));
}
if (mode === 'cards') for (const f of nations) {
  const foes = [['nobushi', 'nobushi', 'ashigaru'], ['taikouchi', 'teppoushu', 'tatemochi'], ['wanyudo', 'onibi', 'kooni']];
  // Each card replaces two plain blows. `plays` per battle is printed because a card that is never played measures nothing.
  const blow = `naguru_${f}`, rest = [...MID[f]];
  for (let i = 0; i < 2; i++) rest.splice(rest.indexOf(blow), 1);
  const run = (id: string) => { const r = foes.map((x) => trial([...rest, id, id], x, 4, 5, N, [], 'offense', {}, id)); return { hp: r.reduce((n, x) => n + x.hp, 0) / 3, plays: r.reduce((n, x) => n + x.plays, 0) / 3 }; };
  const base = run(blow);
  console.log(f, 'base 殴る', base.hp.toFixed(1), 'plays', base.plays.toFixed(1));
  const out = [...poolOf(SCHOOL_OF[f]), ...(f === 'red' ? FREE_POOL : [])].filter((c) => !process.env.ONLY || process.env.ONLY.split(',').includes(c.id)).map((c) => ({ c, ...run(c.id) })).sort((a, b) => b.hp - a.hp);
  for (const { c, hp, plays } of out) console.log((hp - base.hp).toFixed(1).padStart(6), 'x' + plays.toFixed(1), c.rarity.slice(0, 4), c.school, c.name);
}
if (mode === 'items') for (const f of nations) { // one item on the belt, against the same battles without it
  const foes = [['nobushi', 'nobushi', 'ashigaru'], ['taikouchi', 'teppoushu', 'tatemochi'], ['wanyudo', 'onibi', 'kooni']];
  const run = (items: string[]) => { const r = foes.map((x) => trial(MID[f], x, 4, 5, N, [], 'offense', {}, items[0], items)); return { hp: r.reduce((n, x) => n + x.hp, 0) / 3, plays: r.reduce((n, x) => n + x.plays, 0) / 3 }; };
  const base = run([]);
  console.log(f, 'without', base.hp.toFixed(1));
  for (const { x, hp, plays } of itemsFor(f).map((x) => ({ x, ...run([x.id]) })).sort((a, b) => b.hp - a.hp)) console.log((hp - base.hp).toFixed(1).padStart(6), 'x' + plays.toFixed(1), x.rarity.slice(0, 4), x.name);
}
if (mode === 'decks') {
  const foes: Array<[string, string[]]> = [['数', ['nobushi', 'nobushi', 'ashigaru']], ['精鋭', ['taikouchi', 'teppoushu', 'tatemochi']], ['壁', ['nurikabe', 'shinigami', 'gaikotsu']], ['大物', ['ushioni', 'umibouzu', 'kogappa']], ['火', ['wanyudo', 'onmyoji', 'wanyudo']]];
  for (const f of nations) for (const [k, d] of Object.entries(DECKS[f])) {
    if (d.some((id) => !CARDS[id])) throw new Error(k + d.filter((id) => !CARDS[id]));
    const r = foes.map(([n, x]) => ({ n, ...trial(d, x, 6, 6, N) }));
    console.log(f[0], k.padEnd(8, '　'), 'avg', Math.round(r.reduce((n, x) => n + x.hp, 0) / 5), r.map((x) => `${x.n} ${String(x.win).padStart(3)}%/${String(x.hp).padStart(3)} ${x.turns}`).join('  '));
  }
}
if (mode === 'lords') { // the seats of the nations at every stage, met by a party of the attacker's own people as they are around that time
  const OWN: Record<MajorId, string[]> = { red: ['gondou', 'rasetsu', 'tsubame'], blue: ['isogai', 'shigure', 'shizuku'], yellow: ['raizan', 'kohaku', 'tsubaki'], black: ['goroza', 'hibiki', 'izayoi'] };
  for (const st of STAGES) for (const lord of MAJORS) {
    const at = st.from + (st.id === 1 ? 4 : 5), edge = EDGE[lord], level = 1 + Math.floor(at / LEVEL_EVERY) + (edge?.level ?? 0);
    const mine = { 1: 3, 2: 5, 3: 8, 4: 9 }[st.id];
    const out = nations.filter((f) => f !== lord).map((f) => {
      const d = st.id === 1 ? [...startingDeck(f), ...MID[f].slice(-2)] : st.id === 2 ? MID[f] : DECKS[f][Object.keys(DECKS[f])[st.id - 1]];
      let win = 0, hp = 0, turns = 0;
      for (let i = 0; i < N; i++) {
        const rng = { rng: i * 7717 + 13 }, boss = WARRIORS[ARRIVALS[lord][0]];
        const { battle: b } = createBattle({ kind: 'offense', attacker: f, defender: lord, territory: null, terrain: 'plain', deck: d, school: SCHOOL_OF[f], purse: 5000, params: capitalParams(MAJORS.filter((x) => x !== f && x !== lord).slice(0, Math.max(0, st.id - 2))), allies: OWN[f].map((x) => seed(x, mine)),
          enemies: [{ ...seed(boss.id, Math.min(maxLevel(boss.id), boss.startLevel + level - 1 + st.lead)), bulk: st.bulk * (edge?.bulk ?? 1) }, ...MUSTER[lord][Math.min(4, st.id + (edge?.guard ?? 0)) as 1].guard.map((x) => seed(x, level))], stage: st.id }, rng);
        botBattle(b, rng); win += +(b.phase === 'won'); turns += b.turn; hp += b.units.slice(0, 3).reduce((q, u) => q + (u.state === 'up' ? u.hp / u.maxHp : 0), 0) / 3;
      }
      return `${f} ${String(Math.round(100 * win / N)).padStart(3)}% hp${String(Math.round(100 * hp / N)).padStart(3)} t${(turns / N).toFixed(1)}`;
    });
    console.log(st.id, lord.padEnd(7), out.join(' | '));
  }
}
