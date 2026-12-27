import { useState } from 'preact/hooks';
import { CONFIRMED } from '../../data/config';
import { FACTIONS } from '../../data/factions';
import { ladder } from '../../data/growth';
import { GROUND_IDS, GROUNDS, RECRUIT_RULES } from '../../data/recruits';
import { TERRITORIES } from '../../data/territories';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import { maxHpAt } from '../../engine/battle';
import * as G from '../../engine/strategy';
import type { GameState, Ground, Need } from '../../engine/types';
import { Btn, Count, fmt, Icon, Modal, Tabs } from '../kit';
import { sfx } from '../sfx';
import { commit, gained, showRecruit } from '../store';
import { Abilities, Face, Hero, Post, riderText, STEP } from '../warriors';

const landName = (on: Ground[]) => on.map((x) => GROUNDS[x].name).join('の');
const needText = (n: Need) => ('places' in n ? `${n.places.map((t) => TERRITORIES[t].name).join('と')}を領有する` : 'count' in n ? `${landName(n.on)}を${n.count}つ領有する` : n.built > 1 ? `${landName(n.on)}の開発を合わせて${n.built}段にする` : `${landName(n.on)}を1段開発する`);
/** The way that is nearest to being complete: what a small card in the list tells. */
function nearest(g: GameState, id: string): string {
  const ways = RECRUIT_RULES[id].ways.map((way) => way.map((n) => ({ n, ...G.needNow(g, n) }))), share = (w: typeof ways[number]) => w.reduce((k, x) => k + Math.min(1, x.have / x.want), 0) / w.length;
  const { n, have, want } = [...ways].sort((a, b) => share(b) - share(a))[0].filter((x) => x.have < x.want)[0];
  return `${'places' in n ? TERRITORIES[n.places.find((t) => g.owner[t] !== g.player)!].name : `${landName(n.on)}${'built' in n ? '開発' : ''}`} ${have}/${want}`;
}
/** Where the missing part of a condition is to be had soonest. */
function lead(g: GameState, n: Need): string {
  const reach = G.targetsOf(g, g.player), is = (t: string) => 'places' in n ? n.places.includes(t) : n.on.every((x) => TERRITORIES[t].grounds.includes(x));
  if ('built' in n) { // those being worked on first, the nearest to its next step at the head
    const all = G.territoriesOf(g, g.player).filter(is).map((t) => ({ t, ...G.worksOf(g, t) })).filter((x) => x.need).sort((a, b) => Number(b.going) - Number(a.going) || a.left - b.left).slice(0, 3);
    return all.length ? `内政で進む地：${all.map((x) => `${TERRITORIES[x.t].name}（${x.going ? `あと${x.left}ターン` : '内政の者なし'}）`).join('、')}` : '';
  }
  const list = reach.filter(is).slice(0, 3).map((t) => TERRITORIES[t].name);
  return list.length ? `隣り合う地：${list.join('、')}` : 'まだ隣り合っていない';
}
/** What has to be true before somebody answers the call, and how far the player has come. */
function Terms({ g, id }: { g: GameState; id: string }) {
  const { ways } = RECRUIT_RULES[id], open = G.handOpen(g, id);
  if (!ways.length) return null;
  return (
    <div class={`needs ${open ? 'open' : ''}`}>
      <h4><Icon n={open ? 'land' : 'lock'} />{open ? '募兵の条件を満たしている' : '募兵の条件'}</h4>
      {ways.map((way, i) => <div key={i} class="way">{i > 0 && <em>または</em>}{way.map((n, k) => { const { have, want } = G.needNow(g, n), met = have >= want; return <p key={k} class={met ? 'met' : ''}><i>{met ? '✓' : '・'}</i><span>{needText(n)}{!met && !open && <small>{lead(g, n)}</small>}</span><b>{Math.min(have, want)}/{want}</b></p>; })}</div>)}
    </div>
  );
}

type Shelf = 'open' | 'shut' | 'have';
/**
 * Ordinary people for hire: a section of the strategy screen, and a window over any other one, also in the middle of a battle. Those who
 * would come now, those the land does not bring in yet, sorted by the kind of land they come from, and those already in service.
 */
export function Recruit({ g, page, onClose }: { g: GameState; page?: boolean; onClose?: () => void }) {
  const all = G.recruitsOf(g.player).sort((a, b) => G.recruitPrice(g, a) - G.recruitPrice(g, b)), shelfOf = (x: string): Shelf => (G.ownsKind(g, x) ? 'have' : G.handOpen(g, x) ? 'open' : 'shut');
  const shelves: Record<Shelf, string[]> = { open: [], shut: [], have: [] }; for (const x of all) shelves[shelfOf(x)].push(x);
  const from = (x: Ground) => shelves.shut.filter((id) => RECRUIT_RULES[id].from === x), first = GROUND_IDS.filter((x) => from(x).length);
  const [shelf, setShelf] = useState<Shelf>(shelves.open.length ? 'open' : 'shut'), [ground, setGround] = useState<Ground>(first[0] ?? 'town'), [pick, setPick] = useState(''), [said, setSaid] = useState('');
  const at = first.includes(ground) ? ground : first[0], list = shelf === 'shut' ? (at ? from(at) : []) : shelves[shelf];
  const id = list.includes(pick) || (said && pick) ? pick : list.find((x) => G.canRecruit(g, x)) ?? list[0], close = onClose ?? (() => showRecruit(false)), count = CONFIRMED.maxWarriors - G.openPlaces(g);
  const d = WARRIORS[id], no = id ? G.recruitRefusal(g, id) : null, turn = (s: Shelf) => { setShelf(s); setPick(''); setSaid(''); };
  const hire = () => { if (G.recruit(g, id)) { setPick(id); setSaid(`${d.name}が加わった。待機中の武将として、すぐ配置や出陣ができる。`); commit(); gained('warrior', id); } };
  return (
    <div class={`over ${page ? 'paged' : ''}`}>
      <Modal title="募兵" wide page={page} onClose={close} sub={<span class={`headnote ${count >= CONFIRMED.maxWarriors ? 'full' : ''}`} title="召し抱えられる武将の数">{count}/{CONFIRMED.maxWarriors}人</span>}
        foot={<><span class="purse"><Icon n="gold" /><b><Count n={G.goldAtHand(g)} /></b></span>{!page && <Btn onClick={close}>閉じる</Btn>}{id && <Btn kind="gold" icon={no === 'locked' ? 'lock' : 'hire'} disabled={!G.canRecruit(g, id)} snd="coin" onClick={hire}>{no === 'owned' ? '雇用中' : no === 'locked' ? '条件が足りない' : no === 'full' ? '武将がいっぱい' : no === 'money' ? '金が足りない' : <>{d.name}を雇う<small class="nb">金{fmt(G.recruitPrice(g, id))}</small></>}</Btn>}</>}>
        <Tabs items={[['open', <>雇える<b>{shelves.open.length}</b></>], ['shut', <><Icon n="lock" />条件待ち<b>{shelves.shut.length}</b></>], ['have', <>雇用中<b>{shelves.have.length}</b></>]]} value={shelf} onPick={turn} />
        {count >= CONFIRMED.maxWarriors && shelf !== 'have' && <p class="alarm"><Icon n="warriors" /><span>武将は{CONFIRMED.maxWarriors}人まで。雇うには、先に「武将」の一覧で誰かに暇を出す。</span></p>}
        {shelf === 'shut' && at && <div class="lands" role="group" aria-label="土地柄">{first.map((x) => { const have = G.needNow(g, { on: [x], count: 1 }).have; return <button type="button" key={x} class={x === at ? 'on' : ''} aria-pressed={x === at} title={GROUNDS[x].note} onClick={() => { sfx('click'); setGround(x); setPick(''); }}><b>{GROUNDS[x].name}</b><small>{have}か所</small></button>; })}<p class="note">{GROUNDS[at].name}は、{GROUNDS[at].note}。今{G.needNow(g, { on: [at], count: 1 }).have}か所、開発は合わせて{G.needNow(g, { on: [at], built: 1 }).have}段。</p></div>}
        {!id ? <p class="note">{shelf === 'open' ? '今、募兵に応じる者は皆、雇っている。領地を広げ、内政で開発が進むと、新しい者が応じる。' : shelf === 'shut' ? '条件を待つ者は、もういない。' : 'まだ誰も雇っていない。'}</p> : <div class="split hiring">
          <div class="wlist one">{list.map((x) => {
            const s = shelfOf(x), cost = G.recruitPrice(g, x), level = G.recruitLevel(g, x);
            return <button type="button" key={x} class={`wrow plain ${x === id ? 'on' : ''} ${s}`} aria-pressed={x === id} onClick={() => { sfx('click'); setSaid(''); setPick(x); }}>
              <Face id={x} f={g.player} /><span class="winfo"><span class="l1"><b>{WARRIORS[x].name}</b></span><small class="l3">Lv{level}　HP{maxHpAt(x, level)}</small></span>
              {s === 'shut' ? <span class="price shut"><Icon n="lock" />{nearest(g, x)}</span> : <span class={`price ${s === 'have' ? 'sold' : G.goldAtHand(g) < cost ? 'short' : ''}`}>{s === 'have' ? '雇用中' : `金${fmt(cost)}`}</span>}</button>;
          })}</div>
          <Person key={id} g={g} id={id} said={said} />
        </div>}
      </Modal>
    </div>
  );
}
function Person({ g, id, said }: { g: GameState; id: string; said: string }) {
  const d = WARRIORS[id], level = G.recruitLevel(g, id), { income, salary } = G.forecast(g), left = income - salary - d.salary, open = G.handOpen(g, id);
  return (
    <div class="wdetail">
      {(said || g.phase === 'battle') && <p class="note" role="status">{said || '戦いの最中に雇った者は、次の戦から使える。'}</p>}
      {!open && <Terms g={g} id={id} />}
      <Hero id={id} f={g.player} level={level}><p class="where"><Icon n="heart" />最大HP {maxHpAt(id, level)}</p></Hero>
      <Abilities id={id} level={level} />
      <Post id={id} />
      {!G.ownsKind(g, id) && <p class={`note ${left < 0 ? 'bad' : ''}`}>雇うと、毎ターンの差引は{left >= 0 ? '+' : ''}{fmt(left)}になる。</p>}
      {open && <Terms g={g} id={id} />}
      {ladder(id).filter((r) => r.level > level).map((r) => <p key={r.level} class="note later"><Icon n="lock" />Lv{r.level}　{STEP[r.kind]}：{r.kind === 'tech' ? riderText(id, r) : r.traits.map((t) => describeLeader(t)).join('、')}</p>)}
      <p class="note">{FACTIONS[g.player].name}の者と、どの国にも属さない者を雇える。同じ者は1人まで。土地を失うと応じる者は減るが、雇った者は残る。名将は戦で捕縛して仲間にし、妖は逸話の中でだけ仲間になる。</p>
    </div>
  );
}
