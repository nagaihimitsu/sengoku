import { FACTIONS, MAJORS } from '../../data/factions';
import { Spoils } from './stage';
import { TERRITORIES } from '../../data/territories';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import * as G from '../../engine/strategy';
import type { FactionId, GameState, WarriorState } from '../../engine/types';
import { worksWord } from '../acts';
import { Stars } from '../heavens';
import { Crest, Facts, fmt, Fold, Head, Icon, Modal } from '../kit';
import { Face } from '../warriors';

/** Money, blessings and the balance of power. */
export function Realm({ g, onClose }: { g: GameState; onClose: () => void }) {
  const { income, salary } = G.forecast(g), net = income - salary, short = G.shortfall(g), names = (l: WarriorState[]) => l.map((w) => WARRIORS[w.defId].name).join('、'), refusing = G.roster(g, g.player).filter((w) => G.refuses(g, w)), lands = G.territoriesOf(g, g.player), ruled = lands.filter((t) => G.stewardOf(g, t)), rest = lands.filter((t) => !ruled.includes(t)), boons = lands.filter((t) => TERRITORIES[t].bonus);
  const all = Object.keys(TERRITORIES).length;
  return (
    <Modal title="国の様子" wide page onClose={onClose}>
      <Facts items={[['収入', `+${fmt(income)}`, 'pos'], ['俸禄', `-${fmt(salary)}`, 'neg'], ['差引／ターン', `${net > 0 ? '+' : ''}${fmt(net)}`, net < 0 ? 'neg' : 'pos']]} />
      {refusing.length > 0 && <p class="bad alarm"><Icon n="gold" /><span>俸禄を払いきれず、このターンは{names(refusing)}が出陣を拒んでいる。守備と内政の務めは続けている。</span></p>}
      {net < 0 && <p class="bad alarm"><Icon n="gold" /><span>{short > 0 ? <>次のターン、俸禄が{fmt(Math.ceil(short))}足りない。このままだと{names(G.goWithout(g, short))}が出陣を拒む。</> : <>金が減っている。このままだと、{Math.floor(g.money / -net) + 1}ターン後に俸禄が払えなくなる。</>}収入の倍率が高い者に内政を任せるか、領地を増やすか、誰かに暇を出そう。</span></p>}
      <Head icon="land">天下の形勢</Head>
      <div class="balance">{([g.player, ...MAJORS.filter((f) => f !== g.player), 'neutral'] as FactionId[]).map((f) => { const n = G.territoriesOf(g, f).length; return <div key={f} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }} class={g.eliminated.includes(f) ? 'gone' : ''}><Crest f={f} size={26} /><b>{FACTIONS[f].name}</b><i style={{ width: `${(n / all) * 100}%` }} /><span>{g.eliminated.includes(f) ? '滅亡' : `領地${n}・武将${G.roster(g, f).length}`}</span></div>; })}</div>
      <p class="note">落とした敵本拠 {g.conqueredCapitals.length}/{MAJORS.length - 1}。すべて落とすと、天魔との総力戦に挑める。残る地をすべて平らげてからでもよい。</p>
      {g.stars.length > 0 && <><Head icon="omen" note={`燃えている星 ${G.burning(g).length}`}>凶星</Head><Stars g={g} /></>}
      <Head icon="flame">本拠を落とした恩恵</Head><Spoils g={g} />
      {boons.length > 0 && <><Head icon="shrine">名所の加護</Head><ul class="effects">{boons.map((t) => <li key={t}><b>{TERRITORIES[t].name}</b>{describeLeader({ mods: TERRITORIES[t].bonus! })}</li>)}</ul></>}
      <Head icon="gold" note="基本収入 × 内政の者の倍率">領地の収入</Head>
      <div class="ledger">{ruled.map((t) => { const q = G.stewardOf(g, t)!, v = G.territoryIncome(g, t); return <div key={t}><Face id={q.defId} f={g.player} size={36} /><p><b>{TERRITORIES[t].name}</b><small>{WARRIORS[q.defId].name}　{`${G.baseIncome(g, t)}×${Math.round((v / G.baseIncome(g, t)) * 100)}%`}</small>{(G.builtUp(g, t) > 0 || G.worksOf(g, t).done > 0 || G.worksOf(g, t).going) && <small>{worksWord(g, t)}</small>}</p><strong class={v < 0 ? 'neg' : ''}>{fmt(v)}</strong></div>; })}
        {rest.length > 0 && <div><span class="face vacant" style={{ '--s': '36px' }}><Icon n="person" /></span><p><b>{ruled.length ? 'ほか' : ''}{rest.length}か所</b><small>内政の者がいない</small></p><strong><small>計</small>{fmt(rest.reduce((n, t) => n + G.territoryIncome(g, t), 0))}</strong></div>}</div>
      {(G.perk(g, 'incomePct') > 0 || G.perk(g, 'salaryPct') > 0) && <p class="note">合計には家宝の効果（収入+{G.perk(g, 'incomePct')}%、俸禄-{G.perk(g, 'salaryPct')}%）を含む。</p>}
      <Head icon="warriors">武将の俸禄</Head>
      <div class="ledger">{G.roster(g, g.player).sort((a, b) => WARRIORS[b.defId].salary - WARRIORS[a.defId].salary).map((w) => <div key={w.id}><Face id={w.defId} f={g.player} size={36} /><p><b>{WARRIORS[w.defId].name}</b><small>Lv{w.level}{G.refuses(g, w) && <b class="bad">　出陣拒否</b>}</small></p><strong>{fmt(WARRIORS[w.defId].salary)}</strong></div>)}</div>
    </Modal>
  );
}
/** How many turns lie open; those before them wait behind their headings. */
const OPEN = 2;
export function Chronicle({ g, onClose }: { g: GameState; onClose: () => void }) {
  const turns = [...new Set(g.log.map((l) => l.turn))], of = (n: number) => g.log.filter((l) => l.turn === n);
  const list = (n: number) => <ul class="log">{of(n).map((l, i) => <li key={i} class={l.important ? 'big' : ''} style={{ '--c': l.faction ? FACTIONS[l.faction].color : '#6b6a7c' }}>{l.faction && <Crest f={l.faction} size={20} />}<span>{l.text}</span></li>)}</ul>;
  return (
    <Modal title="戦記" wide page onClose={onClose}>
      {!turns.length && <p class="note">まだ何も起きていない。</p>}
      {turns.map((n, i) => (i < OPEN ? <section key={n} class="chapter"><Head>第{n}ターン</Head>{list(n)}</section> : <Fold key={n} title={`第${n}ターン`} note={`${of(n).length}件`}>{list(n)}</Fold>))}
    </Modal>
  );
}
