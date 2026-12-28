# Styles (流派): the archetypes behind the card pools

Every nation has five styles. A style is a plan for a whole deck, and it is only counted as one when it has all of these: several ways to set
its mechanic going, cards that support it, something that grows during a long battle, a way to stay alive meanwhile, and more than one finish.
The data is in `src/data/styles.ts`; the game shows it on the cards, in the codex, in the deck and whenever a card is offered. `tests/styles.test.ts`
holds the pools to it: **no regular card of a nation is without a style**, no style depends on a single rare card, and each chain below is
played out with exact numbers.

A card keeps **one effect** (and at most one rider). What is complicated here are the combinations, not the cards.

## What the audit found

| Nation | Mechanic without support | Consequence |
|---|---|---|
| 赤 | Only two cards paid with the leader's HP, yet two stances waited for such payments (血潮, 修羅の道) | 剣気 from blood never added up |
| 赤 | 剣気 had no use in defence, and spending it lost everything | one big blow, then nothing |
| 赤 | 裂傷 always faded; 反撃 neither grew nor did anything against a foe that waited | both ended with the ordinary enemies |
| 赤 | Heavy blows had no cover for the turn they take, and no help with their cost | many heavy cards, no deck |
| 青 | 身かわし came almost only from cards that could be used once; few cards made use of it | evasion was a stopgap |
| 青 | Traps could only wait; discarding never gave energy back | both stalled against patient lords |
| 青 | Seven cards belonged to no plan at all | dead rewards |
| 黄 | Three payoffs for burdens, one card that brought them | the calamity deck could not start |
| 黄 | A payoff for 弱体, which hardly any card of the nation inflicts; spent mana struck nobody | unreachable effects |
| 黒 | One reward for explosions with few explosions; few reasons to hold ammunition | two half styles |
| 黒 | Powder counted one for one, and a single small shot took all of it | the marksman was slower than plain shots |
| all | **A lord who changed form shook off poison, death marks, wounds and traps, three times in the last stage** | every plan built on something patient lost to exactly the enemies it is meant for |
| all | What a great blow had left over was lost when a lord changed form | the same for every plan built on one stroke |
| all | Circles without an end (軽業 + 奇策 + 流れ矢; 早変わり + 隠れ蓑; 血路 + 血吸いの刃 + 修羅の道) | an infinite turn would have been the best plan of all |

## Rules that had to change, and why

Three rules outside the cards were touched. Everything else (energy, mana, hand, rewards) was as before; since then techniques work once in a battle and every nation has cards that cost mana ([balance record](BALANCE.md)).

1. **A turn has no limit.** The draw pile is refilled from the discard pile as often as it runs dry, and nobody counts the cards. For a time a cap of
   three refills ended the circles above; it is gone, because finding one is a reward for building a deck. Balance comes from elsewhere: a circle takes
   several certain cards, a thin deck and a turn to begin, and [some foes answer it](#circles-and-who-answers-them).
2. **A change of form shakes off what hampers (弱体, 破れ, 気絶, 封印, 惑い), not what was laid on patiently (毒, 裂傷, 死相, 罠).** Before, a finished
   death-mark deck won 42 % of its battles against a late lord, afterwards 88 %; poison went from 63 % to 83 %. No card had been changed in between.
3. **What a blow has left over goes on into the next form.** It never reaches beyond that one, so no blow, however heavy, skips the fight: only the waste is gone.

## 赤ノ国 (red)

Swordsmanship. Everything is decided within reach of a blade: what is gathered, paid or endured goes into the next stroke. 79 cards.

### 気刃流 — Keen Edge

- **Core mechanic.** 剣気 (resolve): a number that is added to every blow of an attack card and stays until something spends it.
- **Key cards.** 研ぎ澄まし・気刃
- **Supporting cards.** 抜き打ち・太刀風・正眼の構え・薙ぎ払い・三連斬・二段斬り・踏み込み・雑念断ち・得物選び・気の鎧・血刀の誓い・血潮・剣鬼・明鏡止水・納刀・開眼・鞘の内・修羅道; colourless: 兵糧の備え・以心伝心・他流試合
- **Payoff cards.** 気刃嵐・二刀流・奥義継承・鬼面斬り・血時雨・五輪の太刀
- **Combat flow.** Gather with 研ぎ澄まし, 雑念断ち, 鞘の内 (behind a guard); meanwhile cards with several blows (三連斬, 二段斬り) profit from it several times. 気の鎧 turns every gain into block for the party, so gathering is also the defence.
- **Win condition.** 明鏡止水 doubles the store, 気刃 (one foe) or 気刃嵐 (all) spends it at 7 / 5 damage a point; 二刀流 makes the release happen twice. 納刀 keeps half, so the next release comes much sooner: that is what carries it through the forms of a lord.
- **Weaknesses.** Slow start; the turn after a release is weak.

### 修羅道 — Path of Blood

- **Core mechanic.** The leader’s HP as a currency. Seven cards pay with it, three of them common, from 諸刃の剣 (3 HP, 13 damage, no energy) to 血刀の誓い (4 HP, 7 剣気).
- **Key cards.** 血潮・捨て身
- **Supporting cards.** 諸刃の剣・血路・血の契り・血刀の誓い・血煙・意地・血吸いの刃・気の鎧・修羅の道・命の灯・修羅道・血桜; colourless: 殿軍・影武者・陣中食・印地打ち
- **Payoff cards.** 血の滾り・背水の一刀・死中の活・気刃・気刃嵐・血時雨
- **Combat flow.** 血潮 returns 剣気 for every wound, 修羅の道 returns energy, 血の滾り burns all foes. 血吸いの刃, 命の灯, 意地 (block from missing HP) and 気の鎧 make the price bearable; a payment that would fell the leader is refused.
- **Win condition.** Payments in one turn are chained: each gives energy for the next, area damage and 剣気. What has gathered goes into 気刃, what has been lost into 背水の一刀 (missing HP as damage) and 死中の活.
- **Weaknesses.** Wounds stay after the battle (persistent HP). Poison, death marks and area attacks finish a bleeding leader.

### 乱刃 — Flurry

- **Core mechanic.** Number of attack cards in one turn, and 裂傷 (every blow on a bleeding foe hurts more).
- **Key cards.** 三連斬・切り裂き・連撃の構え
- **Supporting cards.** 稲妻突き・片手突き・二段斬り・踏み込み・鍔迫り合い・血風・傷開き・早業・連環の型・返り血・無双・癒えぬ傷・開眼・鎧の隙・血桜; colourless: 火牛の計・戦評定・鬨の声・印地打ち
- **Payoff cards.** 傷口抉り・燕返し・畳みかけ・乱れ突き・雪月花・五輪の太刀
- **Combat flow.** Free thrusts and 早業 put six and more attacks into a turn. Every third attack gives block (連撃の構え), two cards (連環の型), energy (無双) and area damage (雪月花).
- **Win condition.** 返り血 deepens the wounds with every blow and 癒えぬ傷 stops them from closing: from then on each turn hits harder than the last. 乱れ突き, 燕返し and 畳みかけ close the turn, counting the attacks before them.
- **Weaknesses.** Foes that answer the third attack or shrug off light blows; thick block.

### 後の先 — Riposte

- **Core mechanic.** 反撃: whoever strikes the warrior is struck back.
- **Key cards.** 返し胴・武士道
- **Supporting cards.** 受け流し・正眼の構え・間合い・足払い・一喝・水月・見切りの呼吸・仁王立ち・意地・静中の動・円陣; colourless: 逆茂木・石垣固め・籠城・楯突き・殿軍
- **Payoff cards.** 後の先・返しの極意・不動心
- **Combat flow.** 一喝 and 仁王立ち draw the attacks on one warrior with block and riposte. 見切りの呼吸 pays a card for every blow answered.
- **Win condition.** 不動心 keeps ripostes from fading, 返しの極意 doubles them; the store then hits every attacker on every blow. 後の先 releases it at once on all foes, so a passive foe is no longer a hole in the plan.
- **Weaknesses.** Foes that poison, curse and mark instead of striking; long fights.

### 一刀必殺 — One Stroke

- **Core mechanic.** Cards that cost two energy or more.
- **Key cards.** 兜割り・大業物
- **Supporting cards.** 抜き打ち・間合い・峰打ち・得物選び・雑念断ち・仁王立ち・残心・初太刀・開眼・静中の動・鞘の内・鎧の隙; colourless: 軍神・兵糧の備え・破城槌・投石機・妙手・神鉄の大槌
- **Payoff cards.** 居合・一意専心・冴え太刀・二刀流・奥義・剣舞・奥義継承・鬼面斬り・一の太刀
- **Combat flow.** 間合い carries energy over, 初太刀 makes the first heavy card of a turn cheaper, 残心 gives 10 block to all for every heavy card: the turn that attacks is also the turn that defends.
- **Win condition.** 大業物 adds 12 to each heavy blow; 開眼 fills the gauge whose blow counts double, and 二刀流 repeats 奥義・剣舞 (46) or a grown 冴え太刀. What a blow has left over now goes on into a lord’s next form.
- **Weaknesses.** Many small foes, evasion, barriers that cap a single blow.

## 青ノ国 (blue)

Ninjutsu. Rarely the strongest single card, always one more: poison, blades from the sleeve, traps, dodges, cards thrown away on purpose. 79 cards.

### 毒殺 — Poison

- **Core mechanic.** 毒: hurts at the start of the foe’s turn, ignores block and armour.
- **Key cards.** 毒矢・蠱毒
- **Supporting cards.** 毒苦無・煙玉・毒玉・仕込み針・毒塗り・口寄せ・大蝦蟇・影分身・吹き針の雨・疫病・毒霧・毒煙幕・百地の秘伝・鏡写し・鳥兜・待ち伏せ; colourless: 秘策・鬨の声・先見の明・一味同心・威風堂々
- **Payoff cards.** 蝕み斬り・火遁の術・毒爆ぜ・刃時雨・蛇毒・八岐
- **Combat flow.** Lay it on with 毒矢, 毒霧, 毒塗り; smoke (弱体) and the toad’s block buy the turns it needs.
- **Win condition.** 蠱毒 doubles, 影分身 doubles the doubling, 毒爆ぜ lets it bite at once without fading. 疫病 carries the poison of a fallen guard to the lord, 鳥兜 makes every dose larger. It no longer falls off when a lord changes form.
- **Weaknesses.** Foes with 霊格 take half; sudden rushes early on.

### 飛刃 — Flying Blades

- **Core mechanic.** Cards without energy cost, above all 手裏剣 tokens.
- **Key cards.** 手裏剣の束・暗器仕込み
- **Supporting cards.** 忍び足・空蝉・仕込み針・韋駄天・手妻・乱破の策・毒塗り・身のこなし・兵糧丸・くノ一の舞・無尽の手裏剣・百地の秘伝・多重影分身・矢継ぎ早・神出鬼没・電光石火・忍び装束・千手観音の構え; colourless: 戦評定・急報・風林火山・印地打ち
- **Payoff cards.** 八方手裏剣・飛刃乱舞・影戻し・千本投げ・刃時雨・影の舞
- **Combat flow.** 手裏剣の束, 手妻 and 無尽の手裏剣 supply them; くノ一の舞 gives block and 百地の秘伝 poison for every card played.
- **Win condition.** 暗器仕込み adds 5 to each blade, 矢継ぎ早 returns energy for every third throw; 影戻し throws all of them again, and 飛刃乱舞 counts every card of the turn.
- **Weaknesses.** Foes that punish many cards; block and thorns.

### 霞渡り — Mist Walk

- **Core mechanic.** 身かわし: the next blow misses.
- **Key cards.** 変わり身・見切り
- **Supporting cards.** 空蝉・陽動・韋駄天・霞斬り・空蝉の極意・霞隠れ・朧月・霧隠れの術・多重影分身・水蜘蛛・朧月夜; colourless: 和睦・楯突き・以心伝心
- **Payoff cards.** 闇討ち・残影・暗殺
- **Combat flow.** 変わり身, 霞隠れ and 霧隠れの術 stack it, the latter anew every turn; 陽動 gathers the attacks where the evasion is. With 空蝉の極意 every dodge brings a card.
- **Win condition.** 見切り strikes back at each miss; 霞斬り attacks and evades in one, 残影 strikes for all the evasion that is standing, 暗殺 finishes.
- **Weaknesses.** Rapid fire strips it; explosions, poison and death marks cannot be dodged.

### 罠師 — Trapper

- **Core mechanic.** 罠: goes off when the foe attacks.
- **Key cards.** 撒菱・落とし穴・罠師
- **Supporting cards.** 忍び返し・影縫い・煙玉・幻術・からくり屋敷・煙遁・二重の罠・待ち伏せ; colourless: 逆茂木・買収・和睦・一味同心
- **Payoff cards.** 鎖鎌・仕掛け直し・起爆・闇夜の同士討ち
- **Combat flow.** Lay traps on all; 封印 forces a foe back to plain attacks, straight into them, 惑い turns foes on each other.
- **Win condition.** 仕掛け直し doubles, and the new 起爆 sets traps off on your own turn, so a foe that does not attack is no longer safe. With 二重の罠 half remains and the lord walks into it again next turn.
- **Weaknesses.** Slow against foes that bide their time; hard to concentrate.

### 身軽 — Light-footed

- **Core mechanic.** Discarding: cards that work when thrown away, and effects that count what was thrown away.
- **Key cards.** 軽業・流れ矢
- **Supporting cards.** 投げ捨て・早変わり・隠れ蓑・煙遁・奇策・受け身・早耳・影戻し・神出鬼没・電光石火; colourless: 軍議・急報・車懸かりの陣
- **Payoff cards.** 捨て鉢・影法師・千本投げ・捨て苦無
- **Combat flow.** 軽業, 早変わり and 投げ捨て throw; 奇策 returns energy, 隠れ蓑 a card, 煙遁 block, 捨て苦無 two cards. 受け身 makes each discard block for everyone.
- **Win condition.** 流れ矢 strikes for every discard; 千本投げ throws the whole hand and returns it as blades; 捨て鉢 (8 to all for each discard) and a free 影法師 end the turn.
- **Weaknesses.** Needs both halves, the throwers and the thrown.

## 黄ノ国 (yellow)

Curses. Works on things nobody else has: familiars, death marks, mana, the deck itself, and its own misfortune. 79 cards.

### 式神使い — Familiars

- **Core mechanic.** 式神: up to three sit beside the party and act at the end of every turn; one that is driven out acts strongly once more.
- **Key cards.** 水の式札・闇の式札・陰陽の気
- **Supporting cards.** 火の式札・風の式札・召鬼・百鬼招来・水鏡・十二神将・泰山府君・九尾の召喚・山彦・護法童子・禊の水・九字の印・式神王; colourless: 以心伝心・先見の明・威風堂々
- **Payoff cards.** 呼び水・式神返し・式神総攻め
- **Combat flow.** Fire and dark attack, water guards, wind brings 20 mana a turn: the seats are a budget to fill as the fight demands.
- **Win condition.** 陰陽の気 strengthens each, 十二神将 adds seats, 式神総攻め and 式神返し strike for the number present.
- **Weaknesses.** Slow to set up; familiars choose their targets at random.

### 死相見 — Death Marks

- **Core mechanic.** 死相: when the marks reach the remaining HP, the foe falls at the start of its turn.
- **Key cards.** 呪詛・呪い釘
- **Supporting cards.** 魂縛り・お札投げ・人魂・金縛り・丑の刻参り・深まる呪い・水鏡・狐の嫁入り・百鬼夜行・怨霊の囁き・魂鎮め・写経・正夢・言霊・山彦; colourless: 下剋上・秘策・威風堂々・冥府の門
- **Payoff cards.** 祟り目・呪い返し・呪殺・黄泉比良坂
- **Combat flow.** Marks from one side, plain damage from the other. 魂鎮め turns the deepest mark into block for all, 金縛り holds a lord back while the count runs.
- **Win condition.** 深まる呪い (now ×2 on one foe, reusable) and 呪い返し (×2 on all, once) bring any amount of HP into reach; 呪殺 clears what is left. Marks survive a change of form, so the same count goes on felling form after form.
- **Weaknesses.** 霊格 halves it, and the foe always acts once more.

### 霊力注ぎ — Mana

- **Core mechanic.** 霊力 as fuel for great cards and for the unique techniques.
- **Key cards.** 瞑想・霊撃
- **Supporting cards.** 魂縛り・霊符・供養・写経・護符壁・霊壁・正夢・神懸かり・霊気の迸り・時止め・神隠し・言霊・山彦・九字の印・天照の加護; colourless: 以心伝心・2ドロー＆攻撃
- **Payoff cards.** 狐火の術・巫女の舞・霊脈解放・龍脈の奔流・天地開闢
- **Combat flow.** 瞑想, 写経, 霊符 fill it; 霊撃 and the other cheap cards spend it at no cost in energy; 護符壁 turns spent mana into block, 霊壁 standing mana.
- **Win condition.** 霊気の迸り strikes for every 5 mana spent, 龍脈の奔流 (all foes) and the techniques (巫女の舞) spend it, 霊脈解放 empties what is left into one foe. 時止め and 神隠し answer a lord’s great move.
- **Weaknesses.** Foes that drain mana; weak hands until it flows.

### 護摩 — Burnt Offering

- **Core mechanic.** Firewood: misfortune is accepted for power now and burnt (放棄) for power later. Its old fault was that hardly anything was worth burning.
- **Key cards.** 厄払い・厄神の加護・護摩行・百物語
- **Supporting cards.** 禁呪・護摩木・身代わり人形・供養・煩悩焚き・霊符・結界・悪霊憑き・成仏・業火の契り・火宅・反魂・輪廻転生・禍津の契り・万灯会・荒神の炉; colourless: 清めの塩・陣中食・兵糧の備え
- **Payoff cards.** 送り火・火渡り・大祓・火生三昧・護摩焚き
- **Combat flow.** In five steps, each with several cards:
  1. *Gather wood.* 厄神の加護 (block 12 for all, two 祟り in hand), 禁呪 (13 to all, one), 悪霊憑き and, turn after turn, 業火の契り (one more energy, one more 祟り).
     Good wood does more in the fire than when played: 護摩木 gives 2 energy, 身代わり人形 block 8 to all, 送り火 12 to all foes.
  2. *Burn it.* 厄払い, 供養, 煩悩焚き, 火渡り, 大祓, 護摩焚き; under 火宅 every guard and scheme costs nothing and burns by being used.
  3. *Live off the fire.* 護摩行 turns every burnt card into block 4 for all, 成仏 into a card, 火生三昧 into 5 damage to all, 焚火の香炉 into block.
  4. *Tell the tale.* 百物語 strikes one foe for 12 per card burnt so far, itself not counted, and comes round again: 72 after six cards, 240 after twenty.
  5. *Feed it further.* 古木の枝 gives a random card of the nation for every card burnt, which is new wood; 苦痛の印 gives one more energy and two 負傷, wood as well.
- **Win condition.** 百物語, and nothing else in the pool grows like it. A finished deck burns about 22 cards in 7 turns. While it was being tuned, decks that had found it won 83 % against a late lord, decks without it 53 %.
- **Weaknesses.** Both halves are needed: 祟り without a fire clogs the hand and hurts, a fire without wood goes out. A sealed or discarded hand puts it out as well.

### 厄神 — Calamity

- **Core mechanic.** Burdens (states and curses) invited on purpose.
- **Key cards.** 禁呪・厄返し
- **Supporting cards.** 厄神の加護・厄払い・供養・魔縁・悪霊憑き・厄除けの注連縄・業火の契り・禍津の契り・護摩行・成仏・火生三昧・言霊・万灯会・荒神の炉; colourless: 清めの塩・軍議・先見の明
- **Payoff cards.** 疫病神・大祓
- **Combat flow.** 禁呪, 厄神の加護, 魔縁, 悪霊憑き are above their price and bring 祟り into the hand or the deck. Drawing one hurts all foes (疫病神) and guards the party (厄除けの注連縄).
- **Win condition.** 厄返し strikes all foes for every burden in the piles, 大祓 burns those in hand for 20 each, 禍津の契り makes them free cards that draw two. Clutter thrown in by foes becomes ammunition too.
- **Weaknesses.** Until the answers arrive the hand clogs and HP drains.

## 黒ノ国 (black)

Gunnery. Shares one belt of ammunition; the styles differ in what they do with it: fire it, load one great shot, not need it, spread it, or keep it. 78 cards.

### 釣瓶撃ち — Rapid Fire

- **Core mechanic.** Number of rounds fired.
- **Key cards.** 二連筒・三段の構え
- **Supporting cards.** 種子島・早合・山刀・物見櫓・試し撃ち・弾拾い・引き撃ち・砲術秘伝・控えの銃・弾薬庫・一斉装填・古筒解体・鉄砲頭の号令・鉄砲狭間・竹束の陣・車撃ち・持ち楯・撃ち直し・尽きぬ弾倉・百発百中; colourless: 兵糧の備え・鬨の声・車懸かりの陣
- **Payoff cards.** 三段撃ち・短筒・釣瓶撃ち・跳弾・掃射・早撃ち・撃ち尽くし・鉄砲三段・百雷・二の玉
- **Combat flow.** 早合, 物見櫓 and 控えの銃 keep the belt filled, 竹束の陣 makes loading a defence.
- **Win condition.** 跳弾 and 三段の構え add damage for every round; 撃ち尽くし and 百雷 empty the belt at once.
- **Weaknesses.** Nothing happens on an empty belt; barriers and thorns count per blow.

### 一発必中 — Marksman

- **Core mechanic.** 火薬 (powder): waits, and goes entirely into the next shot.
- **Key cards.** 火薬筒・火薬調合
- **Supporting cards.** 種子島・早合・物見櫓・土塁・鎧砕き・試し撃ち・引き撃ち・徹甲弾・火薬奉行・轟天雷・使い込んだ銃・伏せ火縄・持ち楯・撃ち直し・百発百中; colourless: 鬨の声・兵糧の備え・2ドロー＆攻撃
- **Payoff cards.** 至近弾・抱え大筒・狙撃・千里眼の銃・千貫筒・落城の一撃・国崩し・裂け目撃ち・二の玉・龍眼の一弾
- **Combat flow.** 火薬筒, 火薬調合 and 土塁 (which also guards) gather; nothing forces the shot, so the target and the turn are chosen.
- **Win condition.** 抱え大筒 and 国崩し count powder three times, 千貫筒 four times, 落城の一撃 twice, and it doubles on a wounded lord. With 徹甲弾 what a deadly shot has left over flies on to the strongest foe, so a guard in the way no longer wastes it. 轟天雷 costs the lord a turn.
- **Weaknesses.** Evasion and barriers waste the one great shot; crowds need more shots than it has.

### 大筒組 — Cannons

- **Core mechanic.** 大筒: set up now, fires at all foes later, without ammunition.
- **Key cards.** 木砲・大筒・砲術指南
- **Supporting cards.** 竹束・砲台・臼砲・土塁・硝煙・物見櫓・馬防柵・持ち楯; colourless: 殿軍・以心伝心・一味同心
- **Payoff cards.** 点火・天下砲・一斉砲撃・据え付け大筒・子母砲・神鳴りの巨砲
- **Combat flow.** 砲台 and 土塁 guard the wait, 物見櫓 finds the next gun.
- **Win condition.** 砲術指南 makes each heavier; 点火 and 一斉砲撃 release the whole battery in one turn; 据え付け大筒 fires every round by itself.
- **Weaknesses.** Always a turn late; block catches it.

### 焙烙火攻め — Fire Pots

- **Core mechanic.** Explosions: the neighbours of the target burn too.
- **Key cards.** 焙烙火矢・爆ぜ玉の工夫
- **Supporting cards.** 竹束・投げ焙烙・鎧砕き・硝煙・引き撃ち・早合・弾拾い・試し撃ち・火樽・焙烙仕込み・退き焙烙; colourless: 総崩れ・火牛の計
- **Payoff cards.** 石火矢・国崩し・火薬庫爆破・火龍の咆哮・裂け目撃ち・撃ち尽くし・早撃ち・二連筒
- **Combat flow.** 火樽 and 鎧砕き open the armour of all, then fire. The open armour makes the shots heavier, not the explosions.
- **Win condition.** 爆ぜ玉の工夫 adds 14 to every explosion, 焙烙仕込み makes every blow at a single foe explode, so cards with many blows burn the most; 火龍の咆哮 doubles on opened armour, for the lord who is left alone.
- **Weaknesses.** Once a single foe is left the explosions are wasted.

### 籠城 — Siege

- **Core mechanic.** Rounds that are held, not fired.
- **Key cards.** 鉄砲狭間・睨み筒・竹束の陣
- **Supporting cards.** 竹束・伏せ火縄・鉄の楯列・弾拾い・物見櫓・山刀・弾薬庫・一斉装填・万全の備え・鉄砲頭の号令・不落の城・馬防柵; colourless: 石垣固め・籠城・楯突き
- **Payoff cards.** 弾箱の陰・筒先の壁・撃ち尽くし・百雷・逆寄せ
- **Combat flow.** Loading guards (竹束の陣), a full belt guards again (弾箱の陰).
- **Win condition.** 睨み筒 and 筒先の壁 strike for every round held without using it; 弾薬庫 raises the limit; 百雷 ends it.
- **Weaknesses.** Clashes with every card that fires; long fights.

## What happened to the cards

Colourless cards were left as they are and are now assigned to the styles they help; of the legendary ones only 黄泉比良坂 changed (×3, since
呪い返し now reaches all foes).

| | 赤 | 青 | 黄 | 黒 |
|---|---|---|---|---|
| Cards after it, starters and legends included | 83 | 82 | 82 | 80 |
| Untouched | 49 | 48 | 51 | 52 |
| Same effect, other numbers | 16 | 23 | 20 | 21 |
| Another effect or a rider | 7 | 1 | 4 | 3 |
| New | 11 | 10 | 7 | 4 |
| Taken out | 7 | 7 | 4 | 3 |

This table and the lists below tell of the great revision of all four nations; [what came later](#the-second-fire) follows them.

**New.** 赤: 諸刃の剣, 血路, 血刀の誓い, 気の鎧, 連環の型, 見切りの呼吸, 返しの極意, 納刀, 血の滾り, 癒えぬ傷, 不動心. 青: 残影, 霞斬り, 空蝉の極意, 奇策, 受け身, 起爆, からくり屋敷,
飛刃乱舞, 霧隠れの術, 二重の罠. 黄: 禁呪, 魔縁, 火渡り, 厄除けの注連縄, 大祓, 霊気の迸り, 禍津の契り. 黒: 投げ焙烙, 焙烙仕込み, 千貫筒, 筒先の壁.

**Taken out.** Weaker twins of other cards and cards without a plan. 赤: 大上段, 首級, 武器落とし, 構え崩し, 撫で斬り, 辻風, 介錯. 青: 機を待つ, 不意打ち, 水遁の術, 再起の策, 潜伏, 忍犬の追跡, 懐刀.
黄: 星占い, 呼び戻し, 魂喰らい, 鬼門封じ. 黒: 分捕り玉, 城門破り, 種火. A saved game keeps its deck: each is exchanged for its heir (`HEIRS` in `src/engine/strategy.ts`).

**Given another task.**

| Card | Before | Now |
|---|---|---|
| 間合い | a little block, a card next turn | block 8, one energy next turn (一刀必殺) |
| 片手突き | 9 damage, double with a small hand | 3 damage twice for no energy (乱刃) |
| 一喝 | 弱体 on all | riposte 10 and the foes' attention (後の先) |
| 残心 | block for the attacks of this turn | block 10 to all for every heavy card (一刀必殺) |
| 血煙 | 6 to all, double on the bleeding | 12 to all for 4 HP (修羅道) |
| 後の先 | 10 damage, double after a wound | the highest riposte as damage to all (後の先) |
| 初太刀 | 26 damage | the first heavy card each turn costs one less (一刀必殺) |
| 暗殺 | double on the wounded | double while someone is evading (霞渡り) |
| 祟り目 | 2 energy, double on 弱体 | 1 energy, double on 死相 (死相見) |
| 深まる呪い | death marks that grow with use | doubles the marks of one foe (死相見) |
| 呪い返し | doubles them on one foe | on all foes (死相見) |
| 反魂 | returns a card given up | and it costs nothing this turn (護摩) |
| 抱え大筒, 国崩し | plain great shots | powder counts three times (一発必中) |
| 徹甲弾 | rounds ignore block | what a deadly shot has left over hits the strongest foe (一発必中) |

**Found more easily.** To common: 一喝, 変わり身, 闇討ち. To uncommon: 血吸いの刃, 武士道, くノ一の舞. Each is a foundation of its style and was too rare to build on.

### The second fire

護摩 was the weakest style when finished: it had ways to burn and nothing worth burning. The yellow pool was gone through again, and now holds 84 cards.

| Card | Before | Now |
|---|---|---|
| 厄神の加護 | new, common | block 12 to all, two 祟り to hand |
| 護摩木 | new, common | block 5 to all; burnt, it gives 2 energy |
| 煩悩焚き | new, uncommon | burn one card of your choice, draw 2 |
| 送り火 | new, uncommon | 12 to one foe; burnt, 12 to all |
| 業火の契り | new, rare | one more energy and one 祟り in hand each turn |
| 火宅 | new, rare | guards and schemes cost nothing and are used up |
| 百物語 | common, 4 per card burnt | uncommon, 10 per card burnt |
| 供養 | burns a random card | one of your choice |
| 禁呪 | 祟り into the discard pile | into the hand, where the fire is |
| 身代わり人形 | block 17, once | block 12, stays; burnt, block 8 to all |
| 護摩行, 火生三昧, 護摩焚き | 3, 4, 10 | 4, 5, 12 |
| 神水, 雨乞い, 神降ろし, 満願 | mana, and ways to spend it | taken out to make room; the rest of 霊力注ぎ does their work |

Relics: 古木の枝 (new, rare, for every nation) gives a random card of the nation for each card burnt. 苦痛の印 (one energy more, two 負傷 at the start of every battle) takes the
place of the treasure 髑髏の金盃, which did nearly the same with 怨念. The state card 手傷 is called 負傷 now.

## Circles, and who answers them

Several sets of cards go round without end, for example 軽業 + 奇策 + 流れ矢 in blue. They are allowed, and a test plays one until the enemy falls. Foes answer long turns in five ways,
each shown on the foe and explained when it is touched:

| Habit | What it asks |
|---|---|
| 見切り | From the sixth card of a turn on, every further one makes the foe stronger: stop in time, or finish it |
| 返し太刀 | Every third attack of a turn is answered: mix attacks with other cards |
| 障壁 | No blow does more than so much: many small ones |
| 刻限 (冥主・無明, last form) | Every twelfth card, counted over the turns, ends the turn at once and makes the foe stronger: count, and be guarded when the bell rings |
| 威圧 (天魔, the last battle) | Every card costs the whole party 1 HP, block stands in the way: guard first, or let every card count |
| 不屈 (every foe with several forms) | Cannot be stunned twice running: save the stun for the blow that matters |

## How they were measured

*The tables below are from before the heavier cards of save version 21 (38 cards out, 40 in). How the new pools compare with them stands in [BALANCE.md](BALANCE.md).*

`npx vite-node tests/styles.ts [style or nation …]` plays them. Every battle has a deck of its own, drafted at random the way rewards come
(three cards on offer, the one that fits best is taken), so a style is judged by what a player will really have and not by a dream deck.
No relics, no items, the same three parties of generals for every nation, and a player program that plans a whole turn ahead. 混成 is the
control: a deck that takes the rarest card every time and has no plan. The last column gives both a finished deck: the style with its core,
the control with as many cards of the same rarities.

Victories in percent. Against a lord two numbers: at the first attempt → within three. The party comes back rested, the lord still has every wound.

| | first weeks | first lord, rushed | wild 2 | first lord | second lord | wild 4 | third lord | last battle | finished deck, third lord |
|---|---|---|---|---|---|---|---|---|---|
| 赤 *混成* | 100 | 29 | 100 | 46 → 96 | 67 → 96 | 88 | 75 → 100 | 38 | 17 → 79 |
| 赤 気刃流 | 100 | 25 | 100 | 63 → 96 | 67 → 96 | 88 | 54 → 100 | 38 | 46 → 92 |
| 赤 修羅道 | 100 | 38 | 100 | 46 → 92 | 71 → 92 | 96 | 50 → 96 | 42 | 63 → 100 |
| 赤 乱刃 | 100 | 33 | 100 | 58 → 96 | 63 → 100 | 92 | 67 → 100 | 46 | 50 → 92 |
| 赤 後の先 | 100 | 21 | 100 | 42 → 79 | 46 → 88 | 88 | 33 → 92 | 29 | 29 → 88 |
| 赤 一刀必殺 | 100 | 29 | 100 | 38 → 92 | 58 → 96 | 96 | 38 → 96 | 38 | 17 → 83 |
| 青 *混成* | 100 | 8 | 100 | 17 → 83 | 63 → 83 | 88 | 46 → 88 | 63 | 17 → 71 |
| 青 毒殺 | 100 | 8 | 100 | 33 → 96 | 63 → 92 | 96 | 46 → 88 | 50 | 33 → 88 |
| 青 飛刃 | 100 | 4 | 100 | 8 → 79 | 38 → 83 | 88 | 29 → 75 | 33 | 21 → 63 |
| 青 霞渡り | 100 | 17 | 100 | 38 → 96 | 63 → 96 | 83 | 38 → 92 | 75 | 54 → 100 |
| 青 罠師 | 100 | 4 | 100 | 17 → 92 | 38 → 83 | 92 | 42 → 88 | 58 | 13 → 71 |
| 青 身軽 | 100 | 0 | 100 | 17 → 79 | 17 → 79 | 83 | 29 → 88 | 42 | 4 → 83 |
| 黄 *混成* | 100 | 25 | 100 | 46 → 79 | 33 → 83 | 88 | 38 → 79 | 63 | 17 → 50 |
| 黄 式神使い | 100 | 21 | 100 | 38 → 67 | 46 → 83 | 79 | 25 → 71 | 54 | 8 → 67 |
| 黄 死相見 | 100 | 29 | 100 | 42 → 88 | 46 → 92 | 96 | 33 → 88 | 46 | 46 → 92 |
| 黄 霊力注ぎ | 100 | 29 | 100 | 38 → 83 | 42 → 88 | 96 | 33 → 83 | 58 | 13 → 58 |
| 黄 護摩 | 100 | 21 | 100 | 29 → 83 | 54 → 92 | 88 | 38 → 92 | 67 | 67 → 96 |
| 黄 厄神 | 100 | 33 | 100 | 42 → 88 | 46 → 83 | 96 | 42 → 88 | 63 | 58 → 96 |
| 黒 *混成* | 100 | 13 | 100 | 25 → 96 | 25 → 100 | 96 | 21 → 88 | 46 | 0 → 71 |
| 黒 釣瓶撃ち | 100 | 17 | 100 | 25 → 88 | 29 → 100 | 96 | 21 → 92 | 33 | 4 → 79 |
| 黒 一発必中 | 100 | 25 | 100 | 21 → 100 | 33 → 100 | 96 | 17 → 88 | 29 | 0 → 63 |
| 黒 大筒組 | 100 | 25 | 100 | 25 → 100 | 42 → 100 | 92 | 13 → 88 | 42 | 0 → 79 |
| 黒 焙烙火攻め | 100 | 13 | 100 | 25 → 96 | 21 → 100 | 96 | 13 → 83 | 13 | 0 → 88 |
| 黒 籠城 | 100 | 17 | 100 | 17 → 96 | 38 → 100 | 92 | 13 → 92 | 33 | 8 → 83 |

Columns: the first weeks (4 cards added); the first lord at once (6 cards, level 3); wild parties of the second stage (9); the first, second and
third lord on the way a campaign usually takes (11, 16 and 20 cards, one and two capitals taken before); wild parties of the last stage (18);
the last of the three battles against the heavens (22), alone and with a rested party; and a finished deck (15 cards added) against a third lord
with only one capital taken.

Each cell holds 24 battles, so a difference of ten points is chance, and one of twenty can be. Read rows and columns, not single cells.

## What remains to be said

- **Early game.** Every style wins its first battles with four cards added; the starting deck carries them, not the style.
- **The lords and the last battle are the fights in doubt, as they are meant to be.** Wild parties lose to every deck, even in the last stage nine times in ten. The first attempt at a lord fails about six times in ten, and within three attempts nine in ten have done it. A rush at the first lord wins one battle in five.
- **The control deck is strong while a deck is still growing.** Rare cards are good on their own, and with cards as they come a style only keeps up with it. The styles pull away where a deck has come together: within three attempts 17 of 20 then beat a late lord more often than the control of their nation.
- **一発必中 and 飛刃 are the exceptions**: finished, they win no more often than the control. 一発必中 has one great shot a turn against three foes, and it asks for something the program cannot do: hold powder back for a later turn. 飛刃 plays many small cards, which some lords punish.
- **The four nations differ most at the first attempt.** Red breaks through soonest. Black almost never does with a finished deck, and catches up at the second and third attempt.
- **護摩 went from the last places to the first** (finished deck, against the lords of that time: 63 % before, 92 to 100 % after), and from a slow burn to seven turns. Among the finished decks of today it leads its nation, with 厄神 close behind. While the deck still grows it is no stronger than the others: it needs both wood and fire. Ten for each card is what carries it: with four, decks were no better for owning 百物語.
- **The two relics** in a finished 護摩 deck (192 battles each, victories / HP left in percent, before the lords were made stronger; read them against each other): none 92/50, 苦痛の印 88/50, 古木の枝 99/69, both 99/74. 苦痛の印 is worth more to 厄神 (100/57). 古木の枝 is the strongest relic this style can find, as it should be; elsewhere it does little.
- **霞渡り, 修羅道 and 護摩 are among the strongest when finished.** The program counts incoming damage perfectly and never wastes a dodge or a drop of blood; people do. 修羅道 also takes its wounds into the next battle, which these single battles do not show.
- **Endless turns** are possible and none of these decks needed one; the program does not look for them.
- **Whole campaigns** are measured elsewhere: see [Do the choices matter?](../README.md#do-the-choices-matter) in the README.
