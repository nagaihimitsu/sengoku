import { FACTIONS, MAJORS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import * as G from '../engine/strategy';
import type { GameState } from '../engine/types';

/**
 * What a newcomer is told in the first three turns, one thing at a time and only when it can be done. The first step that has not been told,
 * whose moment has come and whose target is on the screen is the one that shows (guide.tsx). A step with `ok` is something to know and waits
 * for a press; any other is something to do and goes away by itself once it is done.
 */
export interface Step { id: string; /** what it points at: the first of these that is in sight */ at: string | ((g: GameState) => string); text: string | ((g: GameState) => string); when: (g: GameState) => boolean; ok?: boolean; /** not needed any more once this one has been told */ until?: string; /** where this is on the screen the place says it itself: only the ring is shown */ quiet?: string; /** a place on the map that can be brought into view if it is not */ place?: (g: GameState) => string }
const fight = (g: GameState) => g.phase === 'battle' && !!g.battle, free = (g: GameState) => g.phase === 'player' && !g.dungeon;
/** The neighbour that will put up the least resistance. */
export function easiest(g: GameState): string | null {
  const might = (t: string) => { const w = G.guardOf(g, t); return w ? w.level * 100 + G.maxHpOf(w) + (TERRITORIES[t].kind === 'circle' ? 0 : 1000) + (g.owner[t] === 'neutral' ? 0 : 500) : 0; };
  return G.targetsOf(g, g.player).filter((t) => G.guardOf(g, t)).sort((a, b) => might(a) - might(b))[0] ?? null;
}
/** The rival capital that lies nearest, counted in steps along the roads. */
export function nearestSeat(g: GameState): string {
  const seats = new Set(MAJORS.filter((f) => f !== g.player && !g.eliminated.includes(f)).map((f) => FACTIONS[f].capital!)), seen = new Set(G.territoriesOf(g, g.player));
  for (let edge = [...seen]; edge.length;) { const hit = edge.find((t) => seats.has(t)); if (hit) return hit; edge = edge.flatMap((t) => TERRITORIES[t].adjacent).filter((t) => !seen.has(t) && !!seen.add(t)); }
  return [...seats][0] ?? FACTIONS[g.player].capital!;
}
const name = (t: string | null) => (t ? TERRITORIES[t].name : '');
/** How a card is thrown depends on the screen: see `careful` in battle.tsx. */
const PEEK = '.battle:not(.busy) .peek footer .btn.primary';

export const STEPS: Step[] = [
  // ---------- in battle ----------
  { id: 'cap', at: '.battle:not(.busy) .capbtn', ok: true, when: fight, text: '弱った敵は<b>捕縛</b>できる。成功すれば、戦に勝った後で仲間になる。試せるのは、一つの番に一度。' },
  { id: 'intent', at: '.battle:not(.busy) .unit.enemy.up .intent', ok: true, when: (g) => fight(g) && g.battle!.turn === 1, text: '敵の頭の上は、<b>次にしてくること</b>。数字は、受けるダメージ。防壁を張れば、その分だけ防げる。' },
  { id: 'aim', quiet: '.peek .aimhint', at: '.battle:not(.busy) .stage.aiming .unit.aim', when: (g) => fight(g) && g.battle!.turn <= 2, text: '光っている相手に触れて、狙いを決める。' },
  { id: 'use', at: PEEK, when: (g) => fight(g) && g.battle!.turn === 1, text: 'この札のすることが、ここに書いてある。よければ<b>使う</b>。' },
  { id: 'tech', at: '.battle:not(.busy) .unit.ally.ready .techbtn', ok: true, when: (g) => fight(g) && g.battle!.turn <= 3, text: '<b>霊力</b>がたまったら、味方に触れると固有技を放てる。使えるのは一人一戦に一度。気力は減らない。' },
  { id: 'card', at: '.battle:not(.busy) .hc.can', when: (g) => fight(g) && g.battle!.turn === 1, text: '札に触れて使う。左上の数だけ<b>気力</b>が減る。気力は、次の番に元へ戻る。' },
  { id: 'end', at: '.battle:not(.busy) .res .end.call', when: (g) => fight(g) && g.battle!.turn <= 2, text: '使える札がなくなった。<b>番を終える</b>と、敵が動く。' },
  { id: 'round', at: '.battle:not(.busy) .energy', ok: true, when: (g) => fight(g) && g.battle!.turn === 2, text: '気力が戻り、新しい札が来た。敵の次の一手を見て、攻めるか守るかを選ぶ。戦はこの繰り返し。' },
  // ---------- after it, and before it ----------
  { id: 'spoils', at: '.spoils .choices', when: (g) => g.phase === 'result' && !!g.result?.won && g.result.cards.length > 0, text: '勝つと、札を1枚もらえる。札は皆で使う一つの束に入る。迷ったら、好きな絵で選んでよい。' },
  { id: 'defend', at: '.muster footer .btn.danger', when: (g) => g.phase === 'defenseSelect', text: '攻めてきた。その地の<b>守備の者が大将</b>になり、隣で守備に就く者が駆けつける。' },
  { id: 'march', at: '.muster footer .btn.danger', when: free, text: '左端が<b>大将</b>。大将技は、大将のものだけが働く。並びは触れて替えられる。よければ出陣。' },
  // ---------- the first turn ----------
  { id: 'attack', at: '.tpanel footer .btn.danger:not([disabled])', when: (g) => free(g) && g.turn <= 2, text: '守る者と、敵が初めに持つ防壁が見える。勝てそうなら<b>攻め込む</b>。' },
  { id: 'first', at: (g) => `.pin[data-t="${easiest(g)}"]`, place: (g) => easiest(g)!, when: (g) => free(g) && g.turn === 1 && g.actions === G.maxActions(g) && !!easiest(g), text: (g) => `交差した刀の印がある所へは、攻め込める。まずは守りの薄い<b>${name(easiest(g))}</b>に触れる。` },
  { id: 'acts', at: '.acts', ok: true, when: (g) => free(g) && g.turn === 1 && g.actions > 0 && g.actions < G.maxActions(g), text: '1ターンに<b>行動は二つ</b>。もう一度攻めてもよいし、傷が深ければ休んでもよい。行動を残してターンを終えるほど、傷はよく癒える。' },
  { id: 'posts', at: '.idleauto', ok: true, when: (g) => free(g) && g.turn <= 2 && g.actions < G.maxActions(g), text: '手の空いた者は、役に就ける。<b>守備</b>は攻められた時の大将、<b>内政</b>は金と開発を増やす。「おまかせ」で一度に決められる。' },
  { id: 'over', at: '.cmd .btn.end:not([disabled])', when: (g) => free(g) && g.turn === 1 && g.actions < G.maxActions(g), text: 'することが済んだら<b>ターン終了</b>。ほかの国も、同じように動く。' },
  // ---------- the second ----------
  { id: 'money', at: '.purse-btn', ok: true, when: (g) => free(g) && g.turn === 2, text: '金は領地から入り、武将の俸禄に出ていく。<b>内政</b>を任せた地ほど、よく入る。' },
  { id: 'hire', at: '.cmd .tab:nth-child(2)', ok: true, when: (g) => free(g) && g.turn === 2, text: '人が足りなければ<b>募兵</b>。持っている土地の顔ぶれで、応じる者が変わる。強い武将は、戦で捕らえる。' },
  { id: 'again', at: (g) => `.pin[data-t="${easiest(g)}"]`, place: (g) => easiest(g)!, ok: true, when: (g) => free(g) && g.turn === 2 && g.actions === G.maxActions(g) && !!easiest(g), text: '行動は、ターンごとに戻る。攻める先を選んで、また二つ動いてみる。土地が増えるほど、金も人も増えていく。' },
  { id: 'next', at: '.cmd .btn.end:not([disabled])', when: (g) => free(g) && g.turn === 2 && g.actions === 0, text: '行動を使い切った。<b>ターン終了</b>で、次のターンへ。' },
  // ---------- the third ----------
  { id: 'lord', at: '.lordnote', ok: true, when: (g) => free(g) && g.turn >= 3, text: '大名は<b>初めから手ごわい</b>。今のままでは、まず勝てない。領地を広げ、札と人をそろえてから挑む。敗れても、与えた傷は残る。' },
  { id: 'seat', at: (g) => `.pin[data-t="${nearestSeat(g)}"]`, place: nearestSeat, until: 'lord', when: (g) => free(g) && g.turn >= 3, text: (g) => `三つの国の<b>本拠</b>を落とすのが、天下への道。いちばん近いのは<b>${name(nearestSeat(g))}</b>。触れて、様子を見ておく。` },
];
/** Said last, wherever the player is on the map; with it the guide takes its leave. */
export const FAREWELL = 'ここからは、思いのままに。分からないことは、設定の<b>遊び方</b>に項目ごとにまとめてある。';
