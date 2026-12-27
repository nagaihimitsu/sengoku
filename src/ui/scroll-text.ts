import { ARRIVALS } from '../data/campaign';
import { CARDS } from '../data/cards';
import { FACTIONS } from '../data/factions';
import { RANKS } from '../data/finale';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import { WARRIORS } from '../data/warriors';
import { heroes } from '../engine/annals';
import { territoriesOf } from '../engine/strategy';
import type { Annal, Deed, Fate, GameState, MajorId } from '../engine/types';

/** The scroll of a finished campaign: everything needed to tell it again, long after the campaign itself is gone (ui/scrolls.ts keeps them). */
export interface Scroll { id: string; player: MajorId; won: boolean; /** the sky had already torn open */ late: boolean; turns: number; lands: number; cards: number; annals: Annal[]; heroes: Array<{ id: string } & Deed>; /** when it was finished, in milliseconds */ kept: number }
export function rollUp(s: GameState, kept: number): Scroll {
  const won = s.phase === 'victory';
  return { id: `${s.born}:${s.turn}:${Number(won)}`, player: s.player, won, late: !!s.finale, turns: s.turn, lands: territoriesOf(s, s.player).length, cards: s.deck.length, annals: s.annals, heroes: heroes(s), kept };
}
/** One picture. `cast`: who is in it, by defId; the first stands in front. */
export interface Scene { k: 'start' | 'main' | 'small' | 'sky' | 'heroes' | 'end'; turn: number; title: string; text: string; at?: string; cast: Array<{ id: string; gone?: boolean; foe?: boolean }>; card?: string }

const DIGIT = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** Numbers as a scroll writes them, up to 9999. */
export function kanji(n: number): string {
  if (n < 1) return '零';
  let out = '';
  for (const [unit, name] of [[1000, '千'], [100, '百'], [10, '十'], [1, '']] as const) { const d = Math.floor(n / unit) % 10; if (d) out += (d > 1 || unit === 1 ? DIGIT[d] : '') + name; }
  return out;
}
const who = (id: string) => WARRIORS[id]?.name.split(' ')[0] ?? '名もなき者', land = (t: string | null | undefined) => (t && TERRITORIES[t] ? TERRITORIES[t].name : 'いずこか'), list = (l: string[]) => l.map(who).join('、');
const BARE = ['毒', '死相', '罠', '式神', '威圧', '一撃'];
/** "とどめは雫の「癒しの手」。" */
const blow = (f?: Fate, own = '') => (!f ? '' : f.how === '捕縛' ? `最後は${f.whose ? who(f.whose) : own}が生け捕りにした。` : `とどめは${f.whose ? `${who(f.whose)}の` : ''}${f.card ? '札' : ''}${BARE.includes(f.how) ? f.how : `「${f.how}」`}。`);

/** Turns the events into pictures. Great ones get one each; smaller ones of the same kind that follow each other share one. */
export function scenesOf(s: Scroll): Scene[] {
  const f = FACTIONS[s.player], out: Scene[] = [{ k: 'start', turn: 1, title: '旗揚げ', at: f.capital!, cast: ARRIVALS[s.player].slice(0, 3).map((id) => ({ id })), text: `天下は四つに割れ、野には妖が満ちていた。${f.name}、${land(f.capital)}に旗を揚げる。` }];
  const l = s.annals;
  const lit = new Set(l.flatMap((a) => (a.k === 'out' ? [a.at] : [])));
  for (let i = 0; i < l.length; i++) {
    const a = l[i], add = (x: Partial<Scene> & Pick<Scene, 'title' | 'text'>) => out.push({ k: 'main', turn: a.turn, cast: [], ...x });
    if (a.k === 'seat') add({ title: `${land(a.at)}、落つ`, at: a.at, cast: [...(a.by ?? []).map((id) => ({ id })), ...(a.lord ? [{ id: a.lord, foe: true }] : [])], text: `${a.by?.length ? `${list(a.by)}が` : ''}${a.lord ? `${who(a.lord)}の守る` : ''}${land(a.at)}を攻め落とし、${FACTIONS[a.of].name}は滅びた。${blow(a.end)}` });
    else if (a.k === 'fell') add({ title: `${who(a.who)}、散る`, at: a.at ?? undefined, cast: [{ id: a.who, gone: true }], text: `${land(a.at)}${a.deep ? 'の地の底' : ''}で、${a.by ? `${who(a.by)}に討たれた。` : '敵の手にかかった。'}` });
    else if (a.k === 'deep') add({ title: '地の底', at: a.at, text: `${land(a.at)}の下、五階の闇を抜け、その主を討った。` });
    else if (a.k === 'join') {
      const all = [a.who]; while (l[i + 1]?.k === 'join') all.push((l[++i] as typeof a).who);
      add({ k: 'small', title: '集う者', cast: all.slice(-3).map((id) => ({ id })), text: `${list(all.slice(0, 5))}${all.length > 5 ? 'ら' : ''}、戦の末に旗の下へ。` });
    } else if (a.k === 'lost') add({ k: 'small', title: '奪われる', cast: [{ id: a.who, gone: true }], text: `${who(a.who)}、${land(a.at)}で敵に捕らわれる。` });
    else if (a.k === 'unite') add({ title: '天下統一', at: f.capital!, cast: ARRIVALS[s.player].slice(0, 1).map((id) => ({ id })), text: `${kanji(TERRITORY_IDS.length)}の地、残らず${f.name}の旗の下に入る。国の争いは、ここに終わった。` });
    else if (a.k === 'ruin') add({ k: 'small', title: '一国、消ゆ', cast: [{ id: ARRIVALS[a.of][0], gone: true }], text: `${FACTIONS[a.of].name}、${FACTIONS[a.by].name}に呑まれる。` });
    else if (a.k === 'star' && !lit.has(a.at)) add({ k: 'small', title: '凶星', text: `星が${land(a.at)}に落ち、燃え続けた。` });
    else if (a.k === 'out') {
      const all = [a.at]; while (l[i + 1]?.k === 'out') all.push((l[++i] as typeof a).at);
      add({ k: 'small', title: '星、消ゆ', text: `${all.map(land).join('、')}の天兵を討ち、凶星を消した。` });
    }
    else if (a.k === 'dark') add({ k: 'small', title: '天の闇', text: a.places.length ? `${land(a.places[0])}${a.places.length > 1 ? `など${kanji(a.places.length)}か所` : ''}が闇に呑まれた。` : '闇が迫る。' });
    else if (a.k === 'rank') {
      const last = a.n === 2, foes = RANKS[a.n].foes;
      add({ k: 'sky', title: last ? (a.won ? '天魔、討たる' : '天魔') : `${RANKS[a.n].name}`, cast: [...a.by.map((id) => ({ id, gone: !a.won })), { id: foes[0], foe: true }], card: last && a.won && a.end?.card && CARDS[a.end.card] ? a.end.card : undefined, text: `${a.by.length ? list(a.by) : '名もなき足軽たち'}、${who(foes[0])}に挑み、${a.won ? `これを破る。${blow(a.end)}` : '力尽きる。'}` });
    }
  }
  if (s.heroes.length) out.push({ k: 'heroes', turn: 0, title: '功ある者', text: '', cast: s.heroes.map((h) => ({ id: h.id })) });
  out.push({ k: 'end', turn: s.turns, title: endWord(s), cast: [], text: s.won ? `天魔は去り、${f.name}のもとに、戦乱の世は終わった。` : s.late ? `${land(f.capital)}まで天の闇に呑まれ、世は明けなかった。` : `${land(f.capital)}は陥ち、${f.name}は滅びた。` });
  return out;
}
export const endWord = (s: Pick<Scroll, 'won' | 'late'>) => (s.won ? '天下泰平' : s.late ? '常闇' : '落城');
export const deedWord = (d: Deed) => [d.wins && `${kanji(d.wins)}勝`, d.felled && `${kanji(d.felled)}人を討つ`, d.govern && `国を治めること${kanji(d.govern)}ターン`].filter(Boolean).slice(0, 2).join('、');
