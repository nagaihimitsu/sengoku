import { useEffect, useState } from 'preact/hooks';
import { CARDS } from '../../data/cards';
import { expToNext } from '../../data/config';
import { DUNGEONS } from '../../data/dungeons';
import { CAPITAL_BONUS, FACTIONS } from '../../data/factions';
import { RANKS } from '../../data/finale';
import { growthHp, maxLevel } from '../../data/growth';
import { TERRITORIES } from '../../data/territories';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { BattleResult, GameState } from '../../engine/types';
import { CardChoice } from '../cards';
import { LordNote } from '../lord';
import { ItemLine } from '../items';
import { Bar, Btn, fmt, Head, Icon, Modal, useSeen } from '../kit';
import { RelicLine } from '../relics';
import { useParting } from '../parting';
import { calm } from '../settings';
import { sceneUrl } from '../art';
import { sfx } from '../sfx';
import { commit, gained } from '../store';
import { Face, HpBar, Sprite } from '../warriors';
import { useBelongings } from './belongings';

/** One warrior's experience: the bar runs to its new place, and a new level is stamped on. */
function Learned({ g, e, i }: { g: GameState; e: BattleResult['exp'][number]; i: number }) {
  const w = g.warriors[e.warriorId], top = w.level >= maxLevel(w.defId), end = top ? 1 : w.exp / expToNext(w.level);
  const [share, setShare] = useState(calm() ? end : e.levels ? 0 : Math.max(0, (w.exp - e.gained) / expToNext(w.level)));
  useEffect(() => { const t = setTimeout(() => setShare(end), 260 + i * 160); return () => clearTimeout(t); }, []);
  return (
    <div class={`learned ${e.levels ? 'rose' : ''}`} style={{ '--i': i }}>
      <Face id={w.defId} f={w.faction} size={52} />
      <div><p><b>{WARRIORS[w.defId].name}</b><em class="lv">Lv{e.level}</em></p>
        <Bar kind="exp" share={share}>{top ? '極めた' : `経験 +${e.gained}`}</Bar>
        {G.usable(w) && <HpBar w={w} />}
        {e.catchUp > 0 && !top && <small class="good">遅れを取り戻す +{e.catchUp}%</small>}</div>
      {e.levels > 0 && <span class="rise"><b>昇格</b><small>最大HP+{growthHp(w.defId) * e.levels}</small></span>}
    </div>
  );
}
export function Result({ g }: { g: GameState }) {
  const r = g.result!, [card, setCard] = useState<string | null>(null), [relic, setRelic] = useState<string | null>(null);
  const rank = r.kind === 'boss' ? g.finale!.at : null, choice = r.capitalBonus && r.relics.length > 0, offers = r.cards.length > 0 || choice;
  const name = (id: string) => WARRIORS[(g.warriors[id] ?? { defId: id.split('#')[0] }).defId].name + (r.admins.includes(id) ? '（内政）' : ''), away = r.admins.filter((id) => !r.dead.includes(id) && !r.lostCaptured.includes(id)), place = r.territory ? TERRITORIES[r.territory].name : '', deep = g.dungeon ? DUNGEONS[g.dungeon.site] : null, lord = g.dungeon?.stage === 'boss';
  const title = deep ? (r.won ? (lord ? `「${deep.name}」の主を討った！` : '道は開けた！') : '力尽きた…') : r.kind === 'event' ? (r.won ? `${place}で勝利！` : `${place}で敗れた…`) : rank !== null ? (rank === 2 ? (r.won ? '天魔、討伐！' : '天魔に敗れた…') : `${RANKS[rank].name}${r.won ? 'を破った！' : 'に敗れた…'}`) : r.won ? (r.kind === 'offense' ? `${place}を制圧！` : `${place}を守り抜いた！`) : r.kind === 'offense' ? '攻略失敗…' : `${place}を失った…`;
  const p = G.params(g), bag = useBelongings(g), part = useParting(g), full = G.mustPart(g), cards = useSeen(), fought = r.exp.filter((e) => g.warriors[e.warriorId]); // whoever was just let go is no longer there
  const slain = r.felled ?? [], held = r.fought && !r.won && r.territory && (r.kind === 'offense' || r.kind === 'defense') ? G.holders(g, r.territory).length : 0;
  const [joined, turned] = [true, false].map((x) => r.captured.filter((id) => !!g.warriors[id] && (g.warriors[id].faction === g.player && G.usable(g.warriors[id])) === x));
  useEffect(() => { if (r.exp.some((e) => e.levels)) { const t = setTimeout(() => sfx('level'), 500); return () => clearTimeout(t); } }, []);
  const done = (c: string | null, x: string | null = null) => {
    const spoils = choice ? [x].filter((id) => !!id) as string[] : r.relics;
    G.closeResult(g, c, x); commit();
    for (const id of spoils) gained('relic', id);
    for (const id of r.items) gained('item', id);
    if (c) gained('card', c);
  };
  const seal = r.kind === 'defense' ? (r.won ? '守' : '落') : r.won ? (r.kind === 'offense' ? '制圧' : '勝利') : '敗北';
  return (<>
    <Modal title={title} wide kind={`spoils ${r.won ? 'won' : 'lost'}`} foot={full ? part.foot : r.cards.length > 0 && !cards.seen ? <Btn kind="primary" icon="deck" snd="open" onClick={cards.show}>札を見る</Btn> : offers ? <><Btn onClick={() => done(null)}>{choice ? '何も取らずに進む' : '札を取らずに進む'}</Btn><Btn kind="primary" snd="stamp" disabled={!card && !relic} onClick={() => done(card, relic)}>{card && relic ? '札と宝を得る' : relic ? 'この宝を得る' : 'この札を得る'}</Btn></> : <Btn kind="primary" onClick={() => done(null)}>進む</Btn>}>
      <div class={`verdict ${r.won ? 'won' : 'lost'}`} aria-hidden="true" style={{ '--scene': `url("${sceneUrl(deep?.terrain ?? (r.territory ? TERRITORIES[r.territory].terrain : 'heaven'))}")` }}>
        {fought.map((e) => <Sprite key={e.warriorId} id={g.warriors[e.warriorId].defId} size={96} />)}<span class="stamp">{seal}</span>
      </div>
      {r.eliminated && r.won && <p class="fanfare" style={{ '--c': FACTIONS[r.eliminated].color, '--d': FACTIONS[r.eliminated].dark }}><b>{FACTIONS[r.eliminated].name}、滅亡！</b>その全領地が我が国のものとなった。</p>}
      {!r.won && r.kind === 'offense' && r.territory && G.seatOf(g, r.territory) && <LordNote g={g} t={r.territory} lost />}
      {deep && !r.won && <p class="note">一行は地上へ担ぎ出された。見つけた階段も、得た宝も、そのまま残る。</p>}
      <ul class="notes">
        {r.star && <li class="good"><Icon n="omen" /><span>天兵を討ち、<b>凶星を消した</b>{g.dungeons[r.territory!]?.door === g.turn && '。城の奥への入口が開いている'}</span></li>}
        {rank !== null && rank < 2 && <li class={r.won ? 'good' : 'bad'}><Icon n="swords" /><span>{r.won ? 'この陣は、もう戻らない。天魔に挑み直すことになっても、破れたまま' : `${WARRIORS[RANKS[rank].foes[0]].name}は傷を負ったまま、三の陣の後ろに控える`}</span></li>}
        {rank === 2 && !r.won && <li class="bad"><Icon n="skull" /><span>1ターンが過ぎ、天の闇が領地を呑む：{G.doomed(g).slice(0, 4).map((t) => TERRITORIES[t].name).join('、')}{G.doomed(g).length > 4 && `など${G.doomed(g).length}か所`}</span></li>}
        {joined.length > 0 && <li class="good"><Icon n="seal" /><span>捕縛：{joined.map(name).join('、')}　<small>我が軍に加わった</small></span></li>}
        {turned.length > 0 && <li class={full ? 'good' : ''}><Icon n="seal" /><span>捕縛：{turned.map(name).join('、')}　<small>{full ? '迎える場所がない' : '召し抱えずに放した'}</small></span></li>}
        {!!r.fled && <li><Icon n="wind" /><span>去った敵：{r.fled}体　<small>倒していないので、その分の経験と金は得られない</small></span></li>}
        {r.gold !== 0 && <li class={r.gold > 0 ? 'good' : 'bad'}><Icon n="gold" /><span>{r.gold > 0 ? `金${fmt(r.gold)}を得た` : `金${fmt(-r.gold)}を失った`}</span></li>}
        {!r.fought && !r.won && <li class="bad"><Icon n="castle" /><span>守将がおらず、戦わずに落ちた。内政の者は守りの戦には出られない</span></li>}
        {r.lostCaptured.length > 0 && <li class="bad"><Icon n="seal" /><span>敵に捕らわれた：{r.lostCaptured.map(name).join('、')}</span></li>}
        {r.dead.length > 0 && <li class="bad"><Icon n="skull" /><span>討死：{r.dead.map(name).join('、')}</span></li>}
        {slain.length > 0 && <li class="good"><Icon n="swords" /><span>討ち取った名将：{slain.map(name).join('、')}</span></li>}
        {held > 0 && <li><Icon n="castle" /><span>{place}に残る敵は<b>{held}人</b>。討ち取った者は、もう戻らない</span></li>}
        {away.length > 0 && <li><Icon n="run" /><span>難を逃れた：{away.map(name).join('、')}　<small>待機に戻った</small></span></li>}
        {r.curses.length > 0 && <li class="bad"><Icon n="curse" /><span>呪い札が束に加わった：{r.curses.map((id) => CARDS[id].name).join('、')}</span></li>}
      </ul>
      {full ? part.body : <>
      {choice && <><Head icon="star">天下の宝を1つ選べ</Head><div class="treasures">{r.relics.map((id) => <button type="button" key={id} class={`ware ${relic === id ? 'on' : ''}`} aria-pressed={relic === id} onClick={() => { sfx('click'); setRelic(relic === id ? null : id); }}><RelicLine id={id} /></button>)}</div></>}
      {r.cards.length > 0 && <><Head icon="deck">札を1枚選べ</Head><div ref={cards.ref}><CardChoice ids={r.cards} value={card} onPick={setCard} /></div>{bag.buttons}</>}
      {!choice && r.relics.length > 0 && <><Head icon="star">戦利品</Head><div class="reliclist">{r.relics.map((id) => <RelicLine key={id} id={id} />)}</div></>}
      {r.items.length > 0 && <><Head icon="bag" note={`持ち歩けるのは${G.itemSlots(g)}つまで・今${g.items.length}つ`}>道具を見つけた</Head><div class="reliclist">{r.items.map((id) => <ItemLine key={id} id={id} />)}</div></>}
      </>}
      {r.capitalBonus && r.eliminated && r.eliminated !== 'neutral' && <p class="fanfare bonus"><b>{CAPITAL_BONUS[r.eliminated].name}</b><strong>{CAPITAL_BONUS[r.eliminated].text}</strong><small>いまの自国</small><span><Icon n="flame" />気力 {p.energy}／合</span><span><Icon n="deck" />引く札 {p.draw}枚</span><span><Icon n="mana" />霊力回復 {p.manaRegen}／合</span></p>}
      {r.hands.length > 0 && !full && <p class="note hands"><Icon n="hire" />新たに募兵に応じる者：<b>{r.hands.map((id) => WARRIORS[id].name).join('、')}</b></p>}
      {fought.length > 0 && <div class="exps">{fought.map((e, i) => <Learned key={e.warriorId} g={g} e={e} i={i} />)}</div>}
    </Modal>{bag.sheet}
  </>);
}
