import { useState } from 'preact/hooks';
import { FACTIONS } from '../../data/factions';
import { ladder } from '../../data/growth';
import { describeLeader } from '../../data/text';
import { WARRIORS } from '../../data/warriors';
import { maxHpAt } from '../../engine/battle';
import * as G from '../../engine/strategy';
import type { GameState } from '../../engine/types';
import { Btn, Count, fmt, Icon, Modal } from '../kit';
import { sfx } from '../sfx';
import { commit, gained, showRecruit } from '../store';
import { Abilities, Face, Hero, Post, riderText, STEP } from '../warriors';

/** Ordinary people for hire: a section of the strategy screen, and a window over any other one, also in the middle of a battle. */
export function Recruit({ g, page, onClose }: { g: GameState; page?: boolean; onClose?: () => void }) {
  const list = G.recruitsOf(g.player).sort((a, b) => G.recruitPrice(g, a) - G.recruitPrice(g, b));
  const [id, setId] = useState(() => list.find((x) => G.canRecruit(g, x)) ?? list[0]), [said, setSaid] = useState('');
  const d = WARRIORS[id], level = G.recruitLevel(g, id), price = G.recruitPrice(g, id), owned = G.ownsKind(g, id), { income, salary } = G.forecast(g);
  const close = onClose ?? (() => showRecruit(false)), left = income - salary - d.salary;
  const hire = () => { if (G.recruit(g, id)) { setSaid(`${d.name}が加わった。待機中の武将として、すぐ配置や出陣ができる。`); commit(); gained('warrior', id); } };
  return (
    <div class={`over ${page ? 'paged' : ''}`}>
      <Modal title="募兵" wide page={page} onClose={close} foot={<><span class="purse"><Icon n="gold" /><b><Count n={g.money} /></b></span>{!page && <Btn onClick={close}>閉じる</Btn>}<Btn kind="gold" icon="hire" disabled={!G.canRecruit(g, id)} snd="coin" onClick={hire}>{owned ? '雇用中' : g.money < price ? '金が足りない' : <>{d.name}を雇う<small class="nb">金{fmt(price)}</small></>}</Btn></>}>
        <div class="split hiring">
          <div class="wlist one">{list.map((x) => {
            const have = G.ownsKind(g, x), cost = G.recruitPrice(g, x), short = g.money < cost;
            return <button type="button" key={x} class={`wrow plain ${x === id ? 'on' : ''} ${have ? 'have' : ''}`} aria-pressed={x === id} onClick={() => { sfx('click'); setSaid(''); setId(x); }}>
              <Face id={x} f={g.player} /><span class="winfo"><span class="l1"><b>{WARRIORS[x].name}</b></span><small class="l3">Lv{G.recruitLevel(g, x)}　HP{maxHpAt(x, G.recruitLevel(g, x))}</small></span>
              <span class={`price ${have ? 'sold' : short ? 'short' : ''}`}>{have ? '雇用中' : `金${fmt(cost)}`}</span></button>;
          })}</div>
          <div class="wdetail" key={id}>
            <p class="note" role="status">{said || (g.phase === 'battle' ? '戦いの最中に雇った者は、次の戦から使える。' : `${FACTIONS[g.player].name}の者と、どの国にも属さない者を雇える。同じ者は1人まで。名将は雇えず、戦で捕縛して仲間にする。`)}</p>
            <Hero id={id} f={g.player} level={level}><p class="where"><Icon n="heart" />最大HP {maxHpAt(id, level)}</p></Hero>
            <Abilities id={id} level={level} />
            <Post id={id} />
            {!owned && <p class={`note ${left < 0 ? 'bad' : ''}`}>雇うと、毎ターンの差引は{left >= 0 ? '+' : ''}{fmt(left)}になる。</p>}
            {ladder(id).filter((r) => r.level > level).map((r) => <p key={r.level} class="note later"><Icon n="lock" />Lv{r.level}　{STEP[r.kind]}：{r.kind === 'tech' ? riderText(id, r) : r.traits.map((t) => describeLeader(t)).join('、')}</p>)}
          </div>
        </div>
      </Modal>
    </div>
  );
}
