import { CONFIRMED, PROVISIONAL as P } from '../../data/config';
import { DUNGEONS } from '../../data/dungeons';
import { CAPITAL_BONUS, FACTIONS } from '../../data/factions';
import { foeOf } from '../../data/foes';
import { SITES } from '../../data/sites';
import { TERRITORIES } from '../../data/territories';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import { entryCost, entryRefusal } from '../../engine/dungeon';
import * as Sites from '../../engine/sites';
import * as G from '../../engine/strategy';
import type { FactionId, GameState } from '../../engine/types';
import { ActTag, Neighbours, Pips } from '../acts';
import { sceneUrl } from '../art';
import { Btn, Chip, Crest, Facts, fmt, Icon, shortName } from '../kit';
import { Face, HpBar, Rank, Sprite } from '../warriors';

/** Everything about one place, with what can be done there at the lower edge. */
export function TerritoryPanel({ g, t, onClose, onAssign, onAttack, onVisit, onLook, onBuild, onDescend }: { g: GameState; t: string; onClose: () => void; onAssign: () => void; onAttack: () => void; onVisit: () => void; onLook: (t: string) => void; onBuild: () => void; onDescend: () => void }) {
  const d = TERRITORIES[t], f = g.owner[t], guard = G.guardOf(g, t), own = f === g.player, vacant = G.isVacant(g, t), free = G.canOccupy(g, t), can = free || G.canAttack(g, t), reach = G.targetsOf(g, g.player).includes(t), built = G.builtUp(g, t), refusal = G.actRefusal(g);
  return (
    <aside class="tpanel" key={t} style={{ '--c': FACTIONS[f].color, '--d': FACTIONS[f].dark }} aria-label={d.name}>
      <header style={{ '--scene': `url("${sceneUrl(d.terrain)}")` }}>
        <div><h2>{d.name}</h2><p><Chip f={f} />{d.capital && <span class="mark gold"><Icon n="crown" />本拠</span>}{d.kind === 'castle' && !d.capital && <span class="mark"><Icon n="castle" />城</span>}{d.kind === 'landmark' && <span class="mark gold"><Icon n="shrine" />名所</span>}</p></div>
        <button type="button" class="x" aria-label="閉じる" onClick={onClose}>×</button>
      </header>
      <div class="body">
        <div class="guard">
          {guard ? <><Face id={guard.defId} f={f} size={64} flip={!own} /><p><small>守将　Lv{guard.level}　<Rank id={guard.defId} /></small><b>{WARRIORS[guard.defId].name}</b><HpBar w={guard} /></p></>
            : <><span class="face vacant"><Icon n="person" /></span><p class="warn"><b>守将なし</b><small>{own ? '攻められると戦わずに奪われる' : vacant ? '誰のものでもない空き地。行動を使わずに占領できる' : '戦わずに占領できる（出陣として行動を1使う）'}</small></p></>}
        </div>
        {!own && guard && <Lineup ids={G.defenseParty(g, t).map((u) => u.defId)} name={G.bandOf(guard)?.name} tip={G.bandOf(guard)?.tip ?? foeOf(guard.defId).tip} lead={describeLeader(WARRIORS[guard.defId].leaderSkill, 'enemy')} />}
        {!own && guard && <p class="note">この地だけを守る三人。ほかの地を攻めても減らず、隣から加勢も来ない。</p>}
        <SiteNote g={g} t={t} onVisit={onVisit} onDescend={onDescend} />
        {d.bonus && <p class="boon"><b><Icon n="shrine" />名所の加護</b>{describeLeader({ mods: d.bonus })}<small>{own ? '自国の戦すべてで働いている' : '領有すると、自国の戦すべてで働く'}</small></p>}
        {d.capital && !own && f !== 'neutral' && !G.taken(g).includes(f) && <p class="boon"><b><Icon n="flame" />{CAPITAL_BONUS[f].name}</b>{CAPITAL_BONUS[f].text}<small>この本拠を落とすと、ずっと働く。{FACTIONS[f].name}の全領地も手に入る</small></p>}
        {own && <div class={`works ${built ? '' : 'bare'}`}><p><b><Icon n="up" />開発</b><Pips n={built} of={P.buildMax} /><small>{built ? `基本収入+${fmt(P.buildIncome * built)}・守りの戦の防壁+${P.buildBlock * built}（計${G.wallsOf(g, t)}）` : `まだ手つかず。守りの戦は防壁${G.wallsOf(g, t)}で始まる`}</small></p>
          {built < P.buildMax ? <Btn kind="sm" snd="stamp" disabled={!G.canBuild(g, t)} onClick={onBuild}>{refusal ?? <>開発する<ActTag /></>}</Btn> : <em>これ以上は開けない</em>}</div>}
        <Facts items={[['基本収入', fmt(G.baseIncome(g, t))], [own ? '今の収入' : '持ち主の収入', fmt(G.territoryIncome(g, t)), own && !guard ? 'neg' : '']]} />
        {own ? <div class="adj"><small>隣の地　攻められた時は、隣の守将から{CONFIRMED.partySize - 1}人まで駆けつける{G.reinforcements(g, t).length === 0 && <b class="bad">（今は誰も来られず、足軽が補う）</b>}</small><Neighbours g={g} t={t} onLook={onLook} /></div>
          : <div class="adj"><small>隣の地</small>{d.adjacent.map((a) => <button type="button" key={a} onClick={() => onLook(a)}><Crest f={g.owner[a]} size={18} />{TERRITORIES[a].name}</button>)}</div>}
      </div>
      <footer>{own ? <Btn kind="primary" icon="warriors" disabled={g.phase !== 'player'} onClick={onAssign}>{guard ? '守将を替える' : '守将を置く'}</Btn>
        : <Btn kind={free ? 'primary' : 'danger'} icon={free ? 'land' : can ? 'swords' : undefined} disabled={!can} onClick={onAttack}>{free ? <>占領する<ActTag n={0} /></> : can ? <>{guard ? '攻め込む' : '占領する'}<ActTag /></> : !reach ? '自領に隣接していない' : refusal}</Btn>}</footer>
    </aside>
  );
}
/** Who will be met, and one line of advice. */
export function Lineup({ ids, name, tip, lead, head }: { ids: string[]; name?: string; tip: string; lead?: string; head?: { f: FactionId; level: number } }) {
  return (
    <div class="lineup">
      <div class="foes">{ids.map((id, i) => <span key={i} class={i === 0 ? 'first' : ''}><Sprite id={id} size={i === 0 ? 64 : 52} flip /><small>{i === 0 && <i>将</i>}{shortName(WARRIORS[id].name)}{i === 0 && head ? ` Lv${head.level}` : ''}</small></span>)}</div>
      <p>{name && <b>{name}</b>}<span class="tipline"><Icon n="eye" />{tip}</span>{lead && lead !== '効果なし' && <small><i class="tag lead">大将技</i>{lead}</small>}</p>
    </div>
  );
}
/** Section about the story of a place: available, untold or finished. */
function SiteNote({ g, t, onVisit, onDescend }: { g: GameState; t: string; onVisit: () => void; onDescend: () => void }) {
  const st = Sites.siteStatus(g, t);
  if (st === 'none') return null;
  const guard = G.guardOf(g, t), deep = g.dungeons[t], refusal = G.actRefusal(g), told = <p class="site done"><b>✓ 逸話</b>「{SITES[t].title}」は、すでに終わった。</p>;
  if (st === 'done') return <>{told}{deep && (deep.rewarded ? <p class="site done"><b>✓ 迷宮</b>「{DUNGEONS[t].name}」は、最後まで踏破した。</p>
    : <p class="site"><b>…</b>この城には、まだ語られていないことがある気がする。{g.owner[t] === g.player && !guard ? '武将を置いておけば、いつか気づくかもしれない。' : guard && g.owner[t] === g.player ? `${WARRIORS[guard.defId].name}が、城の奥を気にかけている。` : ''}</p>)}</>;
  if (st === 'open') {
    const no = entryRefusal(g, t), rest = deep.stairs ? deep.floor : deep.floor - 1, d = DUNGEONS[t];
    return <div class="site deepsite" style={{ '--tint': d.tint, '--scene': `url("${sceneUrl(d.terrain)}")` }}><p><b>地下迷宮「{d.name}」</b><span>{rest ? `最後の階段：地下${rest}階「${d.floors[rest - 1].name}」` : '入口が開いている。まだ誰も降りていない'}</span></p><Pips n={rest} of={CONFIRMED.dungeonFloors} /><Btn kind="primary" icon="stairs" disabled={!!no} onClick={onDescend}>{no ?? <>迷宮へ降りる<ActTag n={entryCost(g, t)} /></>}</Btn></div>;
  }
  if (st === 'available') return <div class="site ready"><p><b>！ 逸話</b>{WARRIORS[guard!.defId].name}が{g.sites.done.includes(t) ? '、まだ誰も知らないこと' : '何か'}に気づいた。</p><Btn kind="primary" icon="bubble" disabled={!Sites.canVisit(g, t)} onClick={onVisit}>{refusal ?? <>訪れる<ActTag /></>}</Btn></div>;
  return <p class="site"><b>？ 逸話</b>{g.owner[t] !== g.player ? 'この地には言い伝えがある。領有して武将を置くと、何かに気づくことがある。' : guard ? `${WARRIORS[guard.defId].name}は、まだ何も見つけていない。` : '武将を置くと、何かに気づくことがある。'}</p>;
}
