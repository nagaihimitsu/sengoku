import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { CONFIRMED, PROVISIONAL as P } from '../../data/config';
import { STAGES } from '../../data/campaign';
import { CAPITAL_BONUS, FACTIONS, MAJORS } from '../../data/factions';
import { RUNGS } from '../../data/growth';
import { Icon, Modal, Tabs } from '../kit';
import type { IconName } from '../icons';
import { captureRule } from '../warriors';

type Tab = 'land' | 'battle' | 'people' | 'cards';
function T({ icon, title, children }: { icon: IconName; title: string; children: ComponentChildren }) { return <section><h3><Icon n={icon} />{title}</h3><p>{children}</p></section>; }
export function Help({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('land');
  return (
    <Modal title="遊び方" onClose={onClose} wide>
      <Tabs items={[['land', '国盗り'], ['battle', '合戦'], ['people', '武将'], ['cards', '札と宝']]} value={tab} onPick={setTab} />
      <div class="help" key={tab}>
        {tab === 'land' && <>
          <T icon="crown" title="目的">敵国の本拠を3つとも落とし、最後に降臨する天魔を討てば勝利。自国の本拠を失うと敗北。本拠を落とすと、その国の全領地が手に入る。国は四つ。中央の黒ノ国は一段手ごわいので、後に回すのもよい。</T>
          <T icon="land" title="国を動かす">地図の丸いマスと城、名所が領地で、道でつながった所が隣どうし。印の枠の色と字が持ち主を示す。交差した刀の印がある所へは攻め込める。守将のいない領地は、敵も味方も戦わずに奪われる。守将も、守る地の隣へなら出陣できる。無事に戻れば、また持ち場に着く。</T>
          <T icon="drum" title="行動">1ターンにできることは、はじめ{CONFIRMED.actions}つ。<b>出陣</b>、<b>逸話</b>（迷宮へ入る時も）、<b>開発</b>のどれも、1つにつき行動を1使う。どの順でも、同じことを続けてもよい。敵国の本拠を1つ落とすごとに{CONFIRMED.actionsPerCapital}増え、最大{CONFIRMED.actions + CONFIRMED.actionsPerCapital * 3}になる。使わなかった分は持ち越せない。残りは画面の上の「行動」でわかる。</T>
          <T icon="up" title="開発">自国の領地は{P.buildMax}段まで開ける。1段ごとに基本収入が{P.buildIncome}増え、その地を守る戦の始めの防壁が{P.buildBlock}増える。金はかからず、行動だけを使う。敵に奪われると1段荒れる。</T>
          <T icon="shield" title="攻めと守りの違い">自国が攻められると、その地の守将が大将となり、<b>隣り合う領地に守将として詰めている者</b>から{CONFIRMED.partySize - 1}人が駆けつける。離れた地の者や待機中の者は間に合わない。足りなければ足軽が補う。守る三人は地の利を得て、防壁{P.homeBlock}で戦を始める。敵の側は決まりが違い、どの地にもその地だけの守り手が3人いる。隣を攻めても減らないが、隣から加勢も来ない。</T>
          <T icon="home" title="空き地">誰のものでもなく守将もいない地は、隣り合っていれば行動を使わずに占領できる。敵国も同じように空き地を取っていく。</T>
          <T icon="motion" title="戦局の四段階">画面の上に今の段階が出ていて、触れると詳しく見られる。{STAGES.map((x) => x.name).join('、')}の順に進み、敵の兵と武将、野の妖、大名の戦い方が変わっていく。日が経ち、四国が領地を広げるほど進む。どの国を先に落としたかは関わらない。</T>
          <T icon="swords" title="敵国の動き">敵国も空き地や無の地を取り、兵を集め、互いに争い、自国にも攻めてくる。敵国どうしの戦では、武将が死ぬことも傷つくこともない。無の一味は、自国の守りの薄い地を狙ってくる。</T>
          <T icon="shrine" title="名所">滝や灯台、離れ島などの名所には手ごわい主がいる。押さえている間、自国の戦すべてに加護が働く。敵国が押さえれば敵に働く。</T>
          <T icon="bubble" title="逸話">城や名所、五重塔には、その地だけの逸話が眠る。領有して武将を置くと、時おり<b>！</b>の吹き出しで知らせてくる。武将に触れて訪れると、行動を1使う。逸話は1か所につき一度きり。地図の名札の<b>？</b>はまだ、<b>！</b>は訪問できる、<b>✓</b>は終わった印。</T>
          <T icon="stairs" title="もう一つの逸話">逸話の済んだ城に、なお武将を置き続けていると、まだ誰も知らないものに気づくことがある。どの城に何があるかは、行ってみるまで分からない。見つけた入口は消えず、名札に<b>迷</b>の印が付く。</T>
          <T icon="gold" title="金">収入は領地ごとに入り、守将の倍率で増減する。俸禄は武将ごとに毎ターン出ていく。画面の上の「金」に触れると、内訳と天下の形勢が見られる。</T>
        </>}
        {tab === 'battle' && <>
          <T icon="swords" title="流れ">3人で1つの札の束を使う。札は<b>気力</b>で使い、味方に触れると<b>霊力</b>で固有技を放つ。霊力は最大{CONFIRMED.manaMax}で、次の番に持ち越せる。敵の頭上には次の行動が出る。敵に触れると、動きの順と弱みがわかる。{P.furyFrom}合目からは敵が激昂し、一撃の重さが合ごとに{P.furyStep}ずつ増す。</T>
          <T icon="attack" title="ダメージは書いてある通り">「8ダメージ」の札は8を与える。武将に攻撃力や防御力はない。変わるのは、剣気や特性、家宝、構えなど、目に見える効果が働いた時だけ。変わった数字は札の上で色が付き、選んだ札には内訳が出る。倍率は<b>攻勢</b>が{P.powerMultiplier}倍、<b>弱体</b>が{P.weakMultiplier}倍、<b>破れ</b>が{P.vulnMultiplier}倍。</T>
          <T icon="gauge" title="会心">特性や大将技、家宝に会心をためる力があると、攻撃の札を使うたびにたまる。{P.critFull}になると、次の攻撃の札のダメージが{P.critMultiplier}倍になる。運には左右されない。</T>
          <T icon="deck" title="札の使い方（スマホ）">札に触れると、効果が大きく出る。指を横に滑らせると手札をめくれる。「使う」を押すか、同じ札にもう一度触れるか、上へ引き上げて放すと使う。相手を選ぶ札は、光っている敵や味方に触れるか、そこまで引いて放す。</T>
          <T icon="bag" title="道具">札とは別に{P.itemSlots}つまで持ち歩ける、使いきりの品。合戦画面の丸い絵がそれで、自分の番ならいつでも使える。気力も霊力も要らず、札を使った数にも入らない。使った道具は、負けても戻らない。旅商人、戦の戦利品、逸話、空き地の占領で手に入り、何があるかは図鑑で見られる。</T>
          <T icon="seal" title="捕縛">{captureRule}（HP1で100%、HP10で10%）。試せるのは1合に1度で、勝てば配下になる。</T>
          <T icon="heart" title="傷と休息">戦で減ったHPは、勝っても負けても次の戦に持ち越す。全員の番が終わるたびに、最大HPの{P.recoveryPct}%ずつ回復する。力尽きた者は討死することがあり、生き残ってもHPは1になる。敵の傷も残るので、立て続けに攻めるのも手。</T>
        </>}
        {tab === 'people' && <>
          <T icon="up" title="成長">戦うと経験を積み、大将は少し多く得る。レベルが上がると最大HPが増え、節目で力を得る。名将はLv{RUNGS.named.up}で特性が深まり、Lv{RUNGS.named.path}で<b>二つの道</b>から一つを選び、Lv{RUNGS.named.tech}で固有技が冴え、Lv{RUNGS.named.peak}で極意に至る。雇われの者はLv{RUNGS.plain.up}とLv{RUNGS.plain.tech}に節目がある。最大HPが増えても、減ったHPが満タンになるわけではない。</T>
          <T icon="star" title="特性と大将技"><b>特性</b>は、その者が立っている間、大将でなくても三人全員のために働く。<b>大将技</b>は大将のものだけが働く。組み合わせで戦い方が変わる。</T>
          <T icon="warriors" title="交代で戦う">一番強い者に頼りきると傷が癒えない。後れを取っている者は、最も高い味方との差1レベルにつき経験が{P.catchUpPct}%増える（最大{P.catchUpMax}%）。</T>
          <T icon="hire" title="募兵">「募兵」はどの画面からでも開ける。自国の者と、町人や浪人、野武士など、どの国にも属さない普通の人々を金で雇える。戦が進むほど、慣れた者が来る。同じ者を同時に雇えるのは1人まで。名のある武将は募兵には出ない。戦で捕縛して仲間にする。主を失った名将は、無の地に身を寄せることがある。</T>
        </>}
        {tab === 'cards' && <>
          <T icon="deck" title="札の流儀">国ごとに使う札が違う。赤ノ国は<b>剣術</b>、青ノ国は<b>忍術</b>、黄ノ国は<b>呪術</b>、黒ノ国は<b>砲術</b>。戦の褒美で増えるのは自国の札で、似た狙いの札を集めるほど強い。どの国でも使える<b>無色</b>の札は、旅商人や土地の逸話、城や名所を初めて落とした時の褒美で手に入る。戦や逸話で札が増えるのは1ターンに1枚まで。選ばずに進み、束を絞るのも手。</T>
          <T icon="stance" title="札の印"><b>攻</b>は攻撃、<b>守</b>は防御、<b>策</b>はその他の術、<b>構</b>はその戦の間ずっと続く構え。菱の数が珍しさを示す。</T>
          <T icon="curse" title="邪魔な札"><b>状態札</b>は敵が戦の最中に投げ込む札で、戦が終われば消える。<b>呪い札</b>は戦が終わっても束に残り、逸話の報いや死神の呪いで増える。旅商人の引き取りや、逸話で取り除ける。黄ノ国には、これらを力に変える札もある。</T>
          <T icon="shop" title="家宝と旅商人">家宝は最後まで効き続ける。無の城や名所を初めて攻め落とすと1つ、敵国の本拠を落とすと「天下の宝」を3つの中から1つ得る。天下の宝は強いが代償もある。戦に勝ったあと、旅商人が現れることもある。札と家宝を買い、いらない札を引き取ってもらえる。</T>
          <T icon="crown" title="本拠を落とした恩恵">国ごとに違う。{MAJORS.map((f) => `${FACTIONS[f].name}は「${CAPITAL_BONUS[f].name}」で、${CAPITAL_BONUS[f].text}`).join('。')}。どの国から落とすかで、伸びる力が変わる。</T>
          <T icon="flame" title="弾・火薬・大筒">黒ノ国の札の多くは<b>弾</b>を使う。{P.startAmmo}発で戦を始め、番ごとに{P.ammoPerTurn}発ずつ込め、{P.ammoMax}発まで持てる。<b>火薬</b>は次の一発を重くし、<b>大筒</b>は据えておくと後の番に自ら火を噴く。<b>爆発</b>はかわせないが、防壁で防げる。</T>
        </>}
      </div>
    </Modal>
  );
}
