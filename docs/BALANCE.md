# Balance record

What was changed after the game was complete, why, and what it did. Newest first. The numbers come from the bot (`tests/bot.ts`), which plans one turn at a time; they show
tendencies, not what a person can do.

## Techniques again, and mana for every nation (December 2026)

**Enemies use their techniques as often as they like.** The rule "once in a battle" holds for the player's people only: it was made against healing without end, and nothing of that kind
exists on the other side, where the technique is what gives an enemy a character. They use it every fourth turn (`enemyTechniqueEvery`), not every third as before, because
techniques are twice as strong now. With every third turn the defence of a land in the second stage was won in 70 battles of 100, with every fourth in 81, with once in a battle in 83.

**Mana was thrown away.** It fills up to 100 and 50 come back each turn, while the three techniques take about 135 together, once. Only 14 of 371 cards cost any, none in red and black. In battles
against a lord four fifths of the mana won was lost over the brim. At the same time every nation had cards nobody wanted: stances and slow cards that cost the energy of a blow in the turn that needed it.

So those cards cost mana now, mostly instead of energy. 74 cards do, about one in five. Starting cards, treasures of a nation (極札) other than 天地開闢 and cards that were strong already are as before.

**Mana is small change, not a second wall.** The first version asked for 20 to 30 mana for one energy, on the ground that much of it was lost over the brim. That was a mistake the user saw at once: a hand
of seven with five cards at no energy, and one of them could be played. Mana that is lost over the brim is no fault to be mended. What counts is what a turn can hold, so the prices follow three rules now,
which a test in `tests/battle.test.ts` holds the pool to:

- A turn asks for 50 mana at the most, which is what a turn brings. No card costs more than 40.
- Four cards that cost mana ask for 20 to 30 together: 5 for an ordinary card, 10 for a strong one, 15 to 40 for the few rare ones that turn a battle.
- 天地開闢 asked for all 100 and could not be played beside anything; it costs 40.

護符壁, 霊気の迸り and the traits of that kind count every 5 mana spent instead of every 10, so that cheap cards feed them too. The techniques cost what they did (30 to 60, once in a battle each).
The bot wins a lord's battle two to four points more often than before mana cards, and a campaign eight points more often, mostly in the last battle; marching straight at the capitals is as hard as it was.

**What a deck goes round with costs no mana.** A cost in energy can be brought down to nothing and won back, a cost in mana cannot, except in yellow. One such card in the circle, and it stands
still when the mana is gone, even at 5 a card. Therefore no card that draws, makes or brings back cards, gives energy or grows with the cards of the turn costs mana, and no card that can be used again in the styles that live on
circles (修羅道, 乱刃, 飛刃, 身軽, 釣瓶撃ち). What was weak among those got a better effect at the old price. A test in `tests/content.test.ts` holds the pool to this. Stances of those styles may cost mana: they are paid once.

Three stances about techniques (以心伝心, 巫女の舞, 技の冴え) are in the first hand now (初手): with techniques used once, drawing them late made them worthless.

On a phone the price in mana was hidden as soon as the cards of a hand overlapped; it stands under the price in energy now, and turns red when there is not enough.

| Measured | before | after |
|---|---|---|
| Campaigns won, turns (100 and 140 campaigns) | 76 %, 19.9 | 84 %, 19.4 |
| Campaigns won when marching straight at the capitals (60 and 120) | 65 % | 64 % |
| Same battles, same people: first / second / third lord won at once | 35 / 42 / 40 % | 39 / 45 / 44 % |
| Defences of the player's land won | 70 % | 71 % |
| Changed cards, worth in random decks (0 = the average card) | −1.4 | −0.5 |
| Changed cards far below the rest (under −2.5) in random decks | 23 of 75 | 10 of 75 |
| Cards played per turn by three decks that go round (throwing, blood, thrusts) | 8.9 / 10.1 / 3.4 | 8.9 / 10.1 / 3.5 |

**赤ノ国**: cards that cost mana 0 → 14 of 83

| Card | Cost | Effect |
|---|---|---|
| 切り裂き | 1 | 敵1体に裂傷7 → 敵1体に6ダメージと裂傷6 |
| 正眼の構え | 1 → 0+5 | 味方1人に防壁8。剣気1を得る |
| 背中合わせ | 1 → 0+5 | 味方全員に防壁6 |
| 一喝 | 1 → 0+5 | 味方1人に反撃10と挑発1 |
| 燕返し | 1 | 敵1体にこの番の攻撃札の数×9ダメージ → 敵1体にこの番の攻撃札の数×10ダメージ |
| 連撃の構え | 1 → 0+5 | 同じ番に攻撃札3枚ごとに、味方全員に防壁7 → 同じ番に攻撃札3枚ごとに、味方全員に防壁9 |
| 攻防一体 | 1 → 0+5 | 攻撃札を使うたび、味方全員に防壁1 |
| 残心 | 1 → 0+5 | 気力2以上の札を使うたび、味方全員に防壁8 → 気力2以上の札を使うたび、味方全員に防壁10 |
| 気の鎧 | 1 → 0+5 | 剣気を得るたび、味方全員に防壁3 |
| 連環の型 | 1 → 0+5 | 同じ番に攻撃札3枚ごとに、札を1枚引く |
| 大業物 | 1 → 0+10 | 気力2以上の札の一撃のダメージ+12 |
| 後の先 | 1 → 0+10 | 敵全体に最も高い反撃と同じダメージ |
| 見切りの呼吸 | 1 → 0+5 | 敵の一撃に反撃するたび、次の番に引く札+1枚 |
| 返しの極意 | 1 → 0+5 | 味方全員の反撃を2倍にする |
| 意地 | 1 | 味方1人に大将の失ったHP×0.6の防壁 → 味方1人に大将の失ったHP×0.8の防壁 |
| 雪月花 | 1 → 0+10 | 同じ番に攻撃札3枚ごとに、敵全体に14ダメージ |
| 返り血 | 1 → 0+10 | 攻撃札が当たるたび、相手に裂傷1 |

**青ノ国**: cards that cost mana 3 → 13 of 83

| Card | Cost | Effect |
|---|---|---|
| 隙を突く | 1 → 0 | 敵1体に破れ3 → 敵1体に破れ2 |
| 影縫い | 1 → 0+5 | 敵1体に8ダメージと封印1 |
| 韋駄天 | 1 | 味方全員に防壁4。札を1枚引く → 味方全員に防壁6。札を1枚引く |
| 暗器仕込み | 1 → 0+10 | 気力0の攻撃札の一撃のダメージ+4 |
| 幻術 | 1+30 → 1+10 | 敵1体に惑い1 |
| 罠師 | 1 → 0+5 | 仕掛ける罠+4 |
| 鎖鎌 | 1 → 0+5 | 敵1体に相手の悪い状態の種類×7ダメージ |
| 捨て鉢 | 1 | 敵全体にこの番に捨てた札の数×7ダメージ → 敵全体にこの番に捨てた札の数×8ダメージ |
| 流れ矢 | 1 → 0+5 | 札を捨てるたび、ランダムな敵に6ダメージ |
| 煙遁 | 1 | 味方全員に防壁6。捨てられると、味方全員に防壁4 → 味方全員に防壁8。捨てられると、味方全員に防壁5 |
| 空蝉の極意 | 1 → 0+5 | 味方が攻撃をかわすたび、次の番に引く札+1枚 |
| 受け身 | 1 → 0+5 | 札を捨てるたび、味方全員に防壁4 |
| 仕掛け直し | 1 → 0+10 | 敵全体の罠を2倍にする |
| 飛刃乱舞 | 1 | 敵1体にこの番に使った札の数×6ダメージ → 敵1体にこの番に使った札の数×7ダメージ |
| 急所見切り | 1 → 0+10 | 破れの敵に当てる一撃のダメージ+5 → 破れの敵に当てる一撃のダメージ+7 |
| 霞隠れ | 2+30 → 2+15 | 味方全員に身かわし1 |
| 影戻し | 1 → 0+10 | 捨札の気力0の札を、すべて手札に戻す → 捨札にある、気力も霊力も要らない札をすべて手札に戻す |
| 闇夜の同士討ち | 2+60 → 2+20 | 敵全体に惑い1 |

**黄ノ国**: cards that cost mana 10 → 19 of 84

| Card | Cost | Effect |
|---|---|---|
| 霊撃 | 0+20 → 0+10 | 敵1体に13ダメージ |
| お札投げ | 1 → 0+5 | 敵1体に7ダメージと死相6 |
| 結界 | 1 → 0+5 | 味方全員に防壁9 → 味方全員に防壁12 |
| 人魂 | 1 → 0+10 | 敵全体に4ダメージと死相4 → 敵全体に5ダメージと死相5 |
| 座敷童 | 1 | 味方1人に防壁8。霊力10を得る → 味方1人に防壁10。霊力20を得る |
| 写経 | 1 | 札を2枚引く。霊力10を得る → 札を2枚引く。霊力20を得る |
| 金縛り | 1 → 0+5 | 敵1体に弱体2と封印2 |
| 狐火の術 | 1+35 → 1+15 | ランダムな敵に7ダメージを5回 |
| 送り火 | 1 → 0+10 | 敵1体に12ダメージ。放棄されると、敵全体に12ダメージ |
| 言霊縛り | 0+10 → 0+5 | 敵全体に封印2 |
| 式神返し | 1 → 0+5 | 式神をすべて解き放つ → 式神をすべて解き放つ。式神をでたらめに1体呼ぶ |
| 護符壁 | 1 | 霊力10を使うたび、味方全員に防壁1 → 霊力5を使うたび、味方全員に防壁1 |
| 厄除けの注連縄 | 1 → 0+5 | 状態札か呪い札を引くたび、味方全員に防壁7 |
| 霊気の迸り | 1 | 霊力10を使うたび、ランダムな敵に3ダメージ → 霊力5を使うたび、ランダムな敵に2ダメージ |
| 巫女の舞 | 1 → 0+5 | 固有技を使うたび、敵全体に16ダメージ。初手 |
| 正夢 | 0+15 → 0+10 | 山札から札を1枚選び、手札に加える |
| 祟り神 | 1 → 0+10 | 敵が死相で倒れるたび、残りの敵全体に死相20 → 敵が死相で倒れるたび、残りの敵全体に死相30 |
| 呪術・領域切断 | 1+60 → 1+30 | 敵全体に32ダメージ |
| 神隠し | 1+40 → 1+20 | 敵1体に気絶1 |
| 百鬼夜行 | 1+40 → 1+20 | 敵全体に死相24 |
| 時止め | 1+70 → 1+30 | 敵全体に気絶1 |
| 神懸かり | 0+30 → 0+15 | 気力2を得る |
| 天地開闢 | 1+100 → 1+40 | 敵全体に52ダメージ |

**黒ノ国**: cards that cost mana 0 → 14 of 80

| Card | Cost | Effect |
|---|---|---|
| 投げ焙烙 | 1 → 0+5 | 敵1体に8ダメージ。爆発で、ほかの敵にも5ダメージ |
| 鉄砲狭間 | 1 | 味方全員に防壁5。弾を1発込める → 味方全員に防壁7。弾を1発込める |
| 鉄の楯列 | 2 → 1+5 | 味方全員に防壁13 |
| 物見櫓 | 1 | 札を2枚引く。弾を1発込める → 札を2枚引く。弾を2発込める |
| 試し撃ち | 1 | 弾1発を使う。敵1体に11ダメージ。札を1枚引く → 弾1発を使う。敵1体に13ダメージ。札を1枚引く |
| 抱え大筒 | 2 → 1+10 | 弾2発を使う。敵1体に28ダメージ。火薬は2倍に効く |
| 早込めの構え | 1 → 0+5 | 合ごとに、弾を1発込める → 合ごとに、弾を2発込める |
| 竹束の陣 | 1 → 0+5 | 弾を込めるたび、味方全員に防壁4 → 弾を込めるたび、味方全員に防壁5 |
| 砲術秘伝 | 1 → 0+10 | 砲術の札の一撃のダメージ+2 |
| 砲術指南 | 1 → 0+10 | 据えた大筒のダメージ+6 |
| 控えの銃 | 1 → 0+5 | 番ごとに一度、弾を撃ち尽くすと弾を3発込める → 番ごとに一度、弾を撃ち尽くすと弾を4発込める |
| 夜なべの弾作り | 1 | 弾を2発込める。次の番に引く札+2枚 → 弾を3発込める。次の番に引く札+2枚 |
| 古筒解体 | 1 → 0 | 手札を1枚放棄する。弾を4発込める → 手札を1枚放棄する。弾を2発込める |
| 爆ぜ玉の工夫 | 1 → 0+10 | 札の爆発のダメージ+7 → 札の爆発のダメージ+10 |
| 一斉砲撃 | 1 → 0+10 | 据えた大筒をすべて、今すぐ放つ。ダメージ+8 |
| 徹甲弾 | 1 → 0+10 | 弾で倒した一撃の余りが、最もHPの多い敵に当たる |
| 焙烙仕込み | 1 → 0+10 | 弾を使って1体を撃つと、爆発でほかの敵にも7ダメージ |
| 千貫筒 | 2 → 1+15 | 弾2発を使う。敵1体に20ダメージ。火薬は3倍に効く |
| 火龍の咆哮 | 1 → 0+10 | 弾2発を使う。敵全体に11ダメージ。破れの相手には2倍 |

**無色**: cards that cost mana 1 → 14 of 41

| Card | Cost | Effect |
|---|---|---|
| 2ドロー＆攻撃 | 1+20 → 1+10 | 札を2枚引き、敵1体に11ダメージ |
| 空城の計 | 1 → 0+10 | 番ごとに一度、手札がなくなると札を2枚引く |
| 以心伝心 | 1 → 0+5 | 固有技を使うたび、味方全員に防壁10 → 固有技を使うたび、味方全員に防壁20。初手 |
| 技の冴え | 1 → 0+5 | 固有技を使うたび、札を2枚引く。初手 |
| 楯突き | 1 → 0+10 | 敵1体に最も厚い防壁と同じダメージ |
| 石垣固め | 1 → 0+5 | 味方1人の防壁を2倍にする |
| 殿軍 | 2 → 1+10 | 味方1人に防壁26 |
| 他流試合 | 1 → 0+5 | 他国の札3枚から1枚選ぶ。この番は気力0で使える |
| 破城槌 | 4 → 3+15 | 敵1体に64ダメージ |
| 籠城 | 1 → 0+10 | 合の始めに、防壁の50%が残る |
| 風林火山 | 2 → 1+10 | 攻撃札と固有技の一撃のダメージ+3 |
| 先見の明 | 1 → 0+15 | 合ごとに引く札+1枚 |
| 軍神 | 3 → 2+20 | 合ごとの気力+1 |
| 影武者 | 1 → 0+10 | 戦ごとに1回、倒れる味方がHP1で踏みとどまる |
